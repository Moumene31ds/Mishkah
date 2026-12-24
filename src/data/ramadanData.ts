export type RamadanThemeId =
  | 'royal-gold'
  | 'emerald-lantern'
  | 'laylatul-qadr'
  | 'makkah-marble'
  | 'andalus-sapphire'
  | 'madinah-noor'
  | 'aqsa-amber'
  | 'fajr-velvet';

export interface RamadanThemePresetMeta {
  id: RamadanThemeId;
  nameAr: string;
  nameFr: string;
  nameEn: string;
  descAr: string;
  descFr: string;
  descEn: string;
  swatchPrimary: string;
  swatchSecondary: string;
  swatchBg: string;
  accentClass: string;
}

export const RAMADAN_THEME_PRESETS: readonly RamadanThemePresetMeta[] = [
  {
    id: 'royal-gold',
    nameAr: 'الذهب الملكي',
    nameFr: 'Or Royal',
    nameEn: 'Royal Gold',
    descAr: 'هالة كهرمانية دافئة بفوانيس ذهبية ولمعان نجوم السحر',
    descFr: 'Aura ambrée chaleureuse avec lanternes dorées et étoiles',
    descEn: 'Warm amber aura with golden lanterns and twinkling suhoor stars',
    swatchPrimary: '#fbbf24',
    swatchSecondary: '#f59e0b',
    swatchBg: '#1c1306',
    accentClass: 'from-amber-400 via-yellow-300 to-amber-500',
  },
  {
    id: 'emerald-lantern',
    nameAr: 'زمرد القبة',
    nameFr: 'Émeraude du Dôme',
    nameEn: 'Emerald Lantern',
    descAr: 'سكينة زمردية مستوحاة من قبة المسجد النبوي مع وهج ذهبي هادئ',
    descFr: 'Sérénité émeraude inspirée du dôme prophétique et reflets dorés',
    descEn: 'Nabawi dome emerald serenity paired with soft golden filigree',
    swatchPrimary: '#34d399',
    swatchSecondary: '#fbbf24',
    swatchBg: '#062018',
    accentClass: 'from-emerald-400 via-teal-300 to-amber-300',
  },
  {
    id: 'laylatul-qadr',
    nameAr: 'ليلة القدر',
    nameFr: 'Laylat Al-Qadr',
    nameEn: 'Laylatul Qadr',
    descAr: 'سماء نيلية روحانية تتلألأ فيها النجوم الفضية والذهبية للعشر الأواخر',
    descFr: 'Ciel indigo spirituel constellé d’étoiles d’or et d’argent',
    descEn: 'Deep celestial indigo sky glowing with silver-gold stardust',
    swatchPrimary: '#a78bfa',
    swatchSecondary: '#fcd34d',
    swatchBg: '#0f0a28',
    accentClass: 'from-indigo-400 via-violet-300 to-amber-200',
  },
  {
    id: 'makkah-marble',
    nameAr: 'رخام المسجد الحرام',
    nameFr: 'Marbre de La Mecque',
    nameEn: 'Makkah Marble',
    descAr: 'نقاء رخامي مضيء بحواف ذهبية مستوحاة من صحن المطاف المكي',
    descFr: 'Pureté de marbre lumineux rehaussée d’or du Haram',
    descEn: 'Luminous marble serenity edged with sacred Haram gold',
    swatchPrimary: '#fde68a',
    swatchSecondary: '#d4af37',
    swatchBg: '#1a1714',
    accentClass: 'from-amber-200 via-stone-200 to-amber-400',
  },
  {
    id: 'andalus-sapphire',
    nameAr: 'ياقوت الأندلس',
    nameFr: 'Saphir d’Andalousie',
    nameEn: 'Andalus Sapphire',
    descAr: 'أزرق ياقوتي أندلسي مع نقوش ذهبية مستوحاة من الزليج العريق',
    descFr: 'Bleu saphir andalou rehaussé de reflets dorés géométriques',
    descEn: 'Andalusian sapphire night accented with golden zellige glow',
    swatchPrimary: '#38bdf8',
    swatchSecondary: '#fbbf24',
    swatchBg: '#061529',
    accentClass: 'from-sky-400 via-cyan-300 to-amber-300',
  },
  {
    id: 'madinah-noor',
    nameAr: 'نور المدينة المنورة',
    nameFr: 'Lumière de Médine',
    nameEn: 'Madinah Noor',
    descAr: 'سكينة خضراء لؤلؤية مستوحاة من أروقة المسجد النبوي الشريف',
    descFr: 'Douceur émeraude et perle inspirée de la Mosquée du Prophète',
    descEn: 'Soft emerald and pearl luminescence inspired by Al-Masjid an-Nabawi',
    swatchPrimary: '#2dd4bf',
    swatchSecondary: '#fef08a',
    swatchBg: '#051f1c',
    accentClass: 'from-teal-300 via-emerald-300 to-amber-200',
  },
  {
    id: 'aqsa-amber',
    nameAr: 'عنبر الأقصى',
    nameFr: 'Ambre d’Al-Aqsa',
    nameEn: 'Aqsa Amber',
    descAr: 'بريق عنبري ذهبي مع لمسات فيروزية تحاكي قبة الصخرة المشرفة',
    descFr: 'Or ambré et turquoise inspirés du Dôme du Rocher',
    descEn: 'Golden amber glow woven with Dome of the Rock turquoise accents',
    swatchPrimary: '#f59e0b',
    swatchSecondary: '#22d3ee',
    swatchBg: '#1c1205',
    accentClass: 'from-amber-400 via-orange-300 to-cyan-300',
  },
  {
    id: 'fajr-velvet',
    nameAr: 'مخمل السحر',
    nameFr: 'Velours de l’Aube',
    nameEn: 'Fajr Velvet',
    descAr: 'شفق فجري مخملي يجمع بين البنفسجي الهادئ ودفء الوردي الذهبي',
    descFr: 'Crépuscule d’aube mêlant prune douce et reflets rose doré',
    descEn: 'Velvet pre-dawn horizon blending soft plum with warm rose-gold',
    swatchPrimary: '#f472b6',
    swatchSecondary: '#fcd34d',
    swatchBg: '#190b22',
    accentClass: 'from-pink-400 via-purple-300 to-amber-200',
  },
];

export interface RamadanChecklistItem {
  id: string;
  labelAr: string;
  labelFr: string;
  labelEn: string;
  points: number;
  emoji: string;
}

export const RAMADAN_DAILY_CHECKLIST_ITEMS: readonly RamadanChecklistItem[] = [
  {
    id: 'fasting',
    labelAr: 'إتمام صيام اليوم بإخلاص',
    labelFr: 'Jeûne du jour accompli',
    labelEn: 'Completed today’s fast',
    points: 20,
    emoji: '🌙',
  },
  {
    id: 'suhoor',
    labelAr: 'السحور ولو بجرعة ماء',
    labelFr: 'Suhoor béni pris',
    labelEn: 'Blessed Suhoor meal',
    points: 10,
    emoji: '🥣',
  },
  {
    id: 'fajr',
    labelAr: 'صلاة الفجر في وقتها',
    labelFr: 'Prière de Fajr à l’heure',
    labelEn: 'Fajr prayer on time',
    points: 15,
    emoji: '🌅',
  },
  {
    id: 'quran_juz',
    labelAr: 'ورد القرآن (جزء أو أكثر)',
    labelFr: 'Wird du Coran (1 Juz+)',
    labelEn: 'Quran Wird (1+ Juz)',
    points: 20,
    emoji: '📖',
  },
  {
    id: 'taraweeh',
    labelAr: 'صلاة التراويح',
    labelFr: 'Prière de Tarawih',
    labelEn: 'Taraweeh prayer',
    points: 15,
    emoji: '🕌',
  },
  {
    id: 'qiyam_witr',
    labelAr: 'القيام والوتر في جوف الليل',
    labelFr: 'Qiyam & Witr nocturne',
    labelEn: 'Night Qiyam & Witr',
    points: 15,
    emoji: '✨',
  },
  {
    id: 'sadaqah',
    labelAr: 'صدقة اليوم ولو بالقليل',
    labelFr: 'Aumône (Sadaqah) du jour',
    labelEn: 'Daily charity (Sadaqah)',
    points: 10,
    emoji: '🤲',
  },
  {
    id: 'iftar_feed',
    labelAr: 'تفطير صائم أو إدخال سرور',
    labelFr: 'Partager un Iftar',
    labelEn: 'Feed a fasting person',
    points: 10,
    emoji: '🌴',
  },
  {
    id: 'adhkar',
    labelAr: 'أذكار الصباح والمساء والدعاء',
    labelFr: 'Adhkar matin/soir & Duas',
    labelEn: 'Morning/evening Adhkar & Dua',
    points: 10,
    emoji: '📿',
  },
];

export interface RamadanJuzEntry {
  juz: number;
  nameAr: string;
  startSurahAr: string;
  startSurahEn: string;
  startPage: number;
}

export const RAMADAN_JUZ_LIST: readonly RamadanJuzEntry[] = [
  { juz: 1, nameAr: 'الم', startSurahAr: 'الفاتحة', startSurahEn: 'Al-Fatihah', startPage: 1 },
  { juz: 2, nameAr: 'سيقول', startSurahAr: 'البقرة', startSurahEn: 'Al-Baqarah', startPage: 22 },
  { juz: 3, nameAr: 'تلك الرسل', startSurahAr: 'البقرة', startSurahEn: 'Al-Baqarah', startPage: 42 },
  { juz: 4, nameAr: 'لن تنالوا', startSurahAr: 'آل عمران', startSurahEn: 'Ali Imran', startPage: 62 },
  { juz: 5, nameAr: 'والمحصنات', startSurahAr: 'النساء', startSurahEn: 'An-Nisa', startPage: 82 },
  { juz: 6, nameAr: 'لا يحب الله', startSurahAr: 'النساء', startSurahEn: 'An-Nisa', startPage: 102 },
  { juz: 7, nameAr: 'وإذا سمعوا', startSurahAr: 'المائدة', startSurahEn: 'Al-Ma’idah', startPage: 121 },
  { juz: 8, nameAr: 'ولو أننا', startSurahAr: 'الأنعام', startSurahEn: 'Al-An’am', startPage: 142 },
  { juz: 9, nameAr: 'قال الملأ', startSurahAr: 'الأعراف', startSurahEn: 'Al-A’raf', startPage: 162 },
  { juz: 10, nameAr: 'واعلموا', startSurahAr: 'الأنفال', startSurahEn: 'Al-Anfal', startPage: 182 },
  { juz: 11, nameAr: 'يعتذرون', startSurahAr: 'التوبة', startSurahEn: 'At-Tawbah', startPage: 201 },
  { juz: 12, nameAr: 'وما من دابة', startSurahAr: 'هود', startSurahEn: 'Hud', startPage: 222 },
  { juz: 13, nameAr: 'وما أبرئ', startSurahAr: 'يوسف', startSurahEn: 'Yusuf', startPage: 242 },
  { juz: 14, nameAr: 'ربما', startSurahAr: 'الحجر', startSurahEn: 'Al-Hijr', startPage: 262 },
  { juz: 15, nameAr: 'سبحان الذي', startSurahAr: 'الإسراء', startSurahEn: 'Al-Isra', startPage: 282 },
  { juz: 16, nameAr: 'قال ألم', startSurahAr: 'الكهف', startSurahEn: 'Al-Kahf', startPage: 302 },
  { juz: 17, nameAr: 'اقترب للناس', startSurahAr: 'الأنبياء', startSurahEn: 'Al-Anbiya', startPage: 322 },
  { juz: 18, nameAr: 'قد أفلح', startSurahAr: 'المؤمنون', startSurahEn: 'Al-Mu’minun', startPage: 342 },
  { juz: 19, nameAr: 'وقال الذين', startSurahAr: 'الفرقان', startSurahEn: 'Al-Furqan', startPage: 362 },
  { juz: 20, nameAr: 'أمن خلق', startSurahAr: 'النمل', startSurahEn: 'An-Naml', startPage: 382 },
  { juz: 21, nameAr: 'اتل ما أوحي', startSurahAr: 'العنكبوت', startSurahEn: 'Al-Ankabut', startPage: 402 },
  { juz: 22, nameAr: 'ومن يقنت', startSurahAr: 'الأحزاب', startSurahEn: 'Al-Ahzab', startPage: 422 },
  { juz: 23, nameAr: 'وما لي', startSurahAr: 'يس', startSurahEn: 'Ya-Sin', startPage: 442 },
  { juz: 24, nameAr: 'فمن أظلم', startSurahAr: 'الزمر', startSurahEn: 'Az-Zumar', startPage: 462 },
  { juz: 25, nameAr: 'إليه يرد', startSurahAr: 'فصلت', startSurahEn: 'Fussilat', startPage: 482 },
  { juz: 26, nameAr: 'حم', startSurahAr: 'الأحقاف', startSurahEn: 'Al-Ahqaf', startPage: 502 },
  { juz: 27, nameAr: 'قال فما خطبكم', startSurahAr: 'الذاريات', startSurahEn: 'Adh-Dhariyat', startPage: 522 },
  { juz: 28, nameAr: 'قد سمع الله', startSurahAr: 'المجادلة', startSurahEn: 'Al-Mujadila', startPage: 542 },
  { juz: 29, nameAr: 'تبارك الذي', startSurahAr: 'الملك', startSurahEn: 'Al-Mulk', startPage: 562 },
  { juz: 30, nameAr: 'عمّ', startSurahAr: 'النبأ', startSurahEn: 'An-Naba', startPage: 582 },
];

export interface RamadanDailyDua {
  day: number;
  themeAr: string;
  themeEn: string;
  arabic: string;
  fr: string;
  en: string;
}

export const RAMADAN_30_DUAS: readonly RamadanDailyDua[] = [
  { day: 1, themeAr: 'الاستفتاح والقبول', themeEn: 'Opening & Acceptance', arabic: 'اللهم اجعل صيامنا فيه صيام الصائمين، وقيامنا فيه قيام القائمين، وتقبله منا يا أرحم الراحمين.', fr: 'Ô Allah, fais que notre jeûne et nos prières soient acceptés avec sincérité.', en: 'O Allah, make our fast and night prayers sincere and accepted by You.' },
  { day: 2, themeAr: 'القرب والرضا', themeEn: 'Closeness & Pleasure', arabic: 'اللهم قربنا فيه إلى مرضاتك، وجنبنا فيه من سخطك ونقماتك، ووفقنا فيه لطاعتك.', fr: 'Ô Allah, rapproche-nous de Ta satisfaction et éloigne-nous de Ton mécontentement.', en: 'O Allah, bring us closer to Your pleasure and protect us from Your displeasure.' },
  { day: 3, themeAr: 'الهدى والفهم', themeEn: 'Guidance & Wisdom', arabic: 'اللهم ارزقنا فيه الذهن والتنبيه، وباعدنا فيه من السفاهة والتمويه، وافتح لنا أبواب حكمتك.', fr: 'Ô Allah, accorde-nous la lucidité, la sagesse et la compréhension de Ta religion.', en: 'O Allah, grant us clarity, awareness, and open for us the doors of Your wisdom.' },
  { day: 4, themeAr: 'حلاوة الذكر', themeEn: 'Sweetness of Dhikr', arabic: 'اللهم قونا فيه على إقامة أمرك، وأذقنا فيه حلاوة ذكرك، وأوزعنا فيه لأداء شكرك.', fr: 'Ô Allah, fortifie-nous dans Ton obéissance et fais-nous goûter la douceur du dhikr.', en: 'O Allah, strengthen us in obeying You and let us taste the sweetness of remembering You.' },
  { day: 5, themeAr: 'المغفرة', themeEn: 'Forgiveness', arabic: 'اللهم اجعلنا فيه من المستغفرين، ومن عبادك الصالحين القانتين، ومن أوليائك المقربين.', fr: 'Ô Allah, compte-nous parmi ceux qui implorent le pardon et Tes serviteurs pieux.', en: 'O Allah, place us among those who seek forgiveness and among Your righteous servants.' },
  { day: 6, themeAr: 'الستر والعافية', themeEn: 'Protection & Wellbeing', arabic: 'اللهم استر عوراتنا وآمن روعاتنا، واعفُ عنا وعافنا في ديننا ودنيانا وآخرتنا.', fr: 'Ô Allah, couvre nos défauts, apaise nos craintes et accorde-nous le bien-être.', en: 'O Allah, conceal our faults, calm our fears, and grant us wellbeing in both worlds.' },
  { day: 7, themeAr: 'الثبات', themeEn: 'Steadfastness', arabic: 'اللهم يا مقلب القلوب ثبت قلوبنا على دينك، ووفقنا لقيام ليله وصيام نهاره إيماناً واحتساباً.', fr: 'Ô Allah, Celui qui tourne les cœurs, affermis nos cœurs sur Ta religion.', en: 'O Turner of hearts, keep our hearts firm upon Your religion and sincere devotion.' },
  { day: 8, themeAr: 'الرحمة الواسعة', themeEn: 'Vast Mercy', arabic: 'اللهم ارزقنا فيه رحمة الأيتام، وإطعام الطعام، وإفشاء السلام، وصحبة الكرام.', fr: 'Ô Allah, inspire-nous la miséricorde, le partage de la nourriture et la paix.', en: 'O Allah, grant us mercy toward orphans, generosity in feeding others, and spreading peace.' },
  { day: 9, themeAr: 'نصيب من الرحمة', themeEn: 'Portion of Mercy', arabic: 'اللهم اجعل لنا فيه نصيباً من رحمتك الواسعة، واهدنا فيه لبراهينك الساطعة.', fr: 'Ô Allah, accorde-nous une part abondante de Ta vaste miséricorde et Ta lumière.', en: 'O Allah, grant us a share of Your vast mercy and guide us by Your radiant proofs.' },
  { day: 10, themeAr: 'التوكل', themeEn: 'Reliance (Tawakkul)', arabic: 'اللهم اجعلنا فيه من المتوكلين عليك، والفائزين لديك، والمقربين إليك بإحسانك.', fr: 'Ô Allah, fais de nous des serviteurs confiants en Toi et victorieux par Ta grâce.', en: 'O Allah, make us among those who rely wholly upon You and attain Your nearness.' },
  { day: 11, themeAr: 'حب الإحسان', themeEn: 'Love of Goodness', arabic: 'اللهم حبّب إلينا فيه الإحسان، وكرّه إلينا فيه الفسوق والعصيان، يا غياث المستغيثين.', fr: 'Ô Allah, fais-nous aimer la bienfaisance et détester le péché et la désobéissance.', en: 'O Allah, make us love goodness and dislike transgression and disobedience.' },
  { day: 12, themeAr: 'القناعة والعفاف', themeEn: 'Contentment & Modesty', arabic: 'اللهم زينا فيه بالستر والعفاف، واسترنا فيه بلباس القنوع والكفاف، واحملنا على العدل والإنصاف.', fr: 'Ô Allah, pare-nous de pudeur, de contentement et d’équité dans toute chose.', en: 'O Allah, adorn us with dignity, contentment, and fairness in all our affairs.' },
  { day: 13, themeAr: 'طهارة القلب', themeEn: 'Purity of Heart', arabic: 'اللهم طهرنا فيه من الذنوب والأدران، وصبّرنا فيه على كائنات الأقدار، ووفقنا للتقى.', fr: 'Ô Allah, purifie nos cœurs de tout péché et accorde-nous la patience et la piété.', en: 'O Allah, purify our hearts from sins and grant us patience and righteousness.' },
  { day: 14, themeAr: 'تجاوز الزلات', themeEn: 'Overlooking Slips', arabic: 'اللهم لا تؤاخذنا فيه بالعثرات، وأقلنا فيه من الخطايا والهفوات، يا عزّ المسلمين.', fr: 'Ô Allah, ne nous tiens pas rigueur de nos faux pas et pardonne nos erreurs.', en: 'O Allah, do not hold us to account for our slips and pardon our shortcomings.' },
  { day: 15, themeAr: 'منتصف الشهر', themeEn: 'Mid-Ramadan Renewal', arabic: 'اللهم ارزقنا فيه طاعة الخاشعين، واشرح صدورنا بإنابة المخبتين، بأمانك يا أمان الخائفين.', fr: 'Ô Allah, accorde-nous l’humilité des dévots et apaise nos poitrines par Ta sérénité.', en: 'O Allah, grant us the devotion of the humble and open our hearts in sincere repentance.' },
  { day: 16, themeAr: 'صحبة الأخيار', themeEn: 'Righteous Company', arabic: 'اللهم وفقنا فيه لموافقة الأبرار، وجنبنا فيه مرافقة الأشرار، وآونا برحمتك إلى دار القرار.', fr: 'Ô Allah, associe-nous aux pieux et protège-nous des mauvaises compagnies.', en: 'O Allah, guide us to the company of the righteous and shelter us in Your mercy.' },
  { day: 17, themeAr: 'يوم الفرقان وبدر', themeEn: 'Day of Badr & Victory', arabic: 'اللهم اهدنا فيه لصالح الأعمال، واقضِ لنا فيه الحوائج والآمال، يا من لا يحتاج إلى التفسير والسؤال.', fr: 'Ô Allah, guide-nous vers les meilleures œuvres et exauce nos vœux sincères.', en: 'O Allah, guide us to righteous deeds and fulfill our noble hopes and needs.' },
  { day: 18, themeAr: 'نور الأسحار', themeEn: 'Light of Dawn', arabic: 'اللهم نبهنا فيه لبركات أسحاره، ونور قلوبنا بضياء أنواره، يا منور قلوب العارفين.', fr: 'Ô Allah, éveille-nous aux bénédictions de l’aube et illumine nos cœurs.', en: 'O Allah, awaken us to the blessings of dawn and illuminate our hearts with its light.' },
  { day: 19, themeAr: 'البركات والخيرات', themeEn: 'Abundant Blessings', arabic: 'اللهم وفر فيه حظنا من بركاته، وسهل سبيلنا إلى خيراته، ولا تحرمنا قبول حسناته.', fr: 'Ô Allah, multiplie notre part de ses bénédictions et facilite-nous le bien.', en: 'O Allah, increase our share of its blessings and smooth our path to good deeds.' },
  { day: 20, themeAr: 'دخول العشر الأواخر', themeEn: 'Entering the Last 10', arabic: 'اللهم افتح لنا فيه أبواب الجنان، وأغلق عنا أبواب النيران، ووفقنا لتلاوة القرآن.', fr: 'Ô Allah, ouvre-nous les portes du Paradis et facilite-nous la récitation du Coran.', en: 'O Allah, open for us the gates of Paradise and bless us with devotion to the Quran.' },
  { day: 21, themeAr: 'أولى الليالي الوترية', themeEn: 'First Odd Night', arabic: 'اللهم إنك عفو تحب العفو فاعفُ عنا، واكتب لنا نصيباً وافراً من قيام ليلة القدر.', fr: 'Ô Allah, Tu es Pardonneur et Tu aimes le pardon, pardonne-nous.', en: 'O Allah, You are Most Forgiving and love to forgive, so forgive us.' },
  { day: 22, themeAr: 'أبواب الفضل', themeEn: 'Gates of Grace', arabic: 'اللهم افتح لنا فيه أبواب فضلك، وأنزل علينا فيه بركاتك، ووفقنا لموجبات مرضاتك.', fr: 'Ô Allah, ouvre les portes de Ta grâce et fais descendre sur nous Tes bénédictions.', en: 'O Allah, open the doors of Your bounty and send down Your blessings upon us.' },
  { day: 23, themeAr: 'ليلة الوتر ٢٣', themeEn: 'Odd Night 23', arabic: 'اللهم اغسلنا فيه من الذنوب، وطهرنا فيه من العيوب، وامتحن قلوبنا بتقوى القلوب.', fr: 'Ô Allah, lave-nous de nos péchés et purifie nos cœurs de toute faiblesse.', en: 'O Allah, wash away our sins, purify our faults, and fill our hearts with taqwa.' },
  { day: 24, themeAr: 'الرضا والسكينة', themeEn: 'Serenity & Refuge', arabic: 'اللهم إنا نسألك فيه ما يرضيك، ونعوذ بك مما يؤذيك، والتوفيق فيه لأن نطيعك ولا نعصيك.', fr: 'Ô Allah, nous Te demandons ce qui Te plaît et cherchons refuge contre tout mal.', en: 'O Allah, we ask You for all that pleases You and seek refuge from what displeases You.' },
  { day: 25, themeAr: 'ليلة الوتر ٢٥', themeEn: 'Odd Night 25', arabic: 'اللهم اجعلنا فيه من عتقائك من النار، واكتب لنا السعادة والفلاح في الدنيا والدار الآخرة.', fr: 'Ô Allah, affranchis-nous du Feu et accorde-nous la réussite ici-bas et dans l’au-delà.', en: 'O Allah, free us from the Fire and grant us success in this life and the Hereafter.' },
  { day: 26, themeAr: 'العمل المشكور', themeEn: 'Accepted Efforts', arabic: 'اللهم اجعل سعينا فيه مشكوراً، وذنبنا فيه مغفوراً، وعملنا فيه مقبولاً، وعيبنا فيه مستوراً.', fr: 'Ô Allah, rends nos efforts récompensés, nos péchés pardonnés et nos œuvres acceptées.', en: 'O Allah, make our striving appreciated, our sins forgiven, and our deeds accepted.' },
  { day: 27, themeAr: 'ليلة القدر المرجوة', themeEn: 'Night of Power (27th)', arabic: 'اللهم إنك عفو كريم تحب العفو فاعفُ عنا، اللهم بلغنا ليلة القدر واكتبنا فيها من المقبولين.', fr: 'Ô Allah, Généreux et Pardonneur, accorde-nous la bénédiction de Laylat Al-Qadr.', en: 'O Allah, Most Forgiving and Generous, let us attain Laylatul Qadr and be accepted.' },
  { day: 28, themeAr: 'النوافل والوفاء', themeEn: 'Devotion & Fulfillment', arabic: 'اللهم وفر حظنا فيه من النوافل، وأكرمنا بإحضار المسائل، وقرّب وسيلتنا إليك يا رب العالمين.', fr: 'Ô Allah, augmente notre part dans les actes surérogatoires et rapproche-nous de Toi.', en: 'O Allah, bless our voluntary prayers and draw us closer to Your mercy.' },
  { day: 29, themeAr: 'ختام الرحمة', themeEn: 'Closing Mercy', arabic: 'اللهم غشّنا فيه بالرحمة، وارزقنا التوفيق والعصمة، وطهر قلوبنا من غياهب التهمة.', fr: 'Ô Allah, enveloppe-nous de Ta miséricorde et protège-nous de tout égarement.', en: 'O Allah, envelop us in Your mercy, protect us, and keep our hearts pure and serene.' },
  { day: 30, themeAr: 'وداع رمضان والقبول', themeEn: 'Farewell & Acceptance', arabic: 'اللهم اجعل صيامنا فيه بالشكر والقبول، وأعد علينا رمضان أعواماً عديدة وأزمنة مديدة في خير وعافية.', fr: 'Ô Allah, accepte notre jeûne et permets-nous de revivre de nombreux Ramadans bénis.', en: 'O Allah, accept our Ramadan with mercy and allow us to witness many more in health and faith.' },
];

export interface RamadanEssentialDua {
  id: string;
  titleAr: string;
  titleFr: string;
  titleEn: string;
  arabic: string;
  fr: string;
  en: string;
  sourceAr: string;
}

export const RAMADAN_ESSENTIAL_DUAS: readonly RamadanEssentialDua[] = [
  {
    id: 'iftar',
    titleAr: 'دعاء الإفطار المأثور',
    titleFr: 'Dua de rupture du jeûne (Iftar)',
    titleEn: 'Authentic Iftar Dua',
    arabic: 'ذَهَبَ الظَّمَأُ وَابْتَلَّتِ الْعُرُوقُ، وَثَبَتَ الْأَجْرُ إِنْ شَاءَ اللَّهُ.',
    fr: 'La soif est partie, les veines sont abreuvées et la récompense est assurée si Allah le veut.',
    en: 'The thirst is gone, the veins are moistened, and the reward is confirmed, if Allah wills.',
    sourceAr: 'رواه أبو داود وحسّنه الألباني',
  },
  {
    id: 'qadr',
    titleAr: 'دعاء ليلة القدر',
    titleFr: 'Dua de Laylat Al-Qadr',
    titleEn: 'Laylatul Qadr Dua',
    arabic: 'اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي.',
    fr: 'Ô Allah, Tu es Pardonneur et Tu aimes le pardon, pardonne-moi.',
    en: 'O Allah, You are Most Forgiving and You love to forgive, so forgive me.',
    sourceAr: 'رواه الترمذي وابن ماجه وصححه الألباني',
  },
  {
    id: 'suhoor',
    titleAr: 'دعاء السحور والنية',
    titleFr: 'Rappel du Suhoor',
    titleEn: 'Suhoor Remembrance',
    arabic: 'اللهم بارك لنا في سحورنا، وأعنّا على الصيام والقيام وغض البصر وحفظ اللسان.',
    fr: 'Ô Allah, bénis notre Suhoor et aide-nous à jeûner et prier avec sincérité.',
    en: 'O Allah, bless our Suhoor and help us fast, pray, and guard our hearts and tongues.',
    sourceAr: 'دعاء مأثور المعنى (النية محلها القلب)',
  },
  {
    id: 'hilal',
    titleAr: 'دعاء رؤية الهلال',
    titleFr: 'Dua à la vue du croissant',
    titleEn: 'Sighting the Crescent Dua',
    arabic: 'اللَّهُمَّ أَهِلَّهُ عَلَيْنَا بِالْيُمْنِ وَالْإِيمَانِ، وَالسَّلَامَةِ وَالْإِسْلَامِ، رَبِّي وَرَبُّكَ اللَّهُ.',
    fr: 'Ô Allah, fais apparaître ce croissant avec bénédiction, foi, paix et soumission.',
    en: 'O Allah, bring this crescent over us with blessing, faith, safety, and Islam. My Lord and your Lord is Allah.',
    sourceAr: 'رواه الترمذي وأحمد',
  },
  {
    id: 'qunoot',
    titleAr: 'دعاء القنوت في الوتر والتراويح',
    titleFr: 'Dua Al-Qunoot (Witr)',
    titleEn: 'Qunoot Supplication (Witr)',
    arabic: 'اللَّهُمَّ اهْدِنِي فِيمَنْ هَدَيْتَ، وَعَافِنِي فِيمَنْ عَافَيْتَ، وَتَوَلَّنِي فِيمَنْ تَوَلَّيْتَ، وَبَارِكْ لِي فِيمَا أَعْطَيْتَ، وَقِنِي شَرَّ مَا قَضَيْتَ.',
    fr: 'Ô Allah, guide-moi parmi ceux que Tu as guidés, préserve-moi parmi ceux que Tu as préservés...',
    en: 'O Allah, guide me among those You have guided, grant me wellbeing among those You have healed, and bless what You have given.',
    sourceAr: 'رواه أبو داود والترمذي والنسائي',
  },
];

export interface LaylatulQadrStage {
  id: string;
  timeAr: string;
  timeEn: string;
  titleAr: string;
  titleFr: string;
  titleEn: string;
  actionAr: string;
  actionFr: string;
  actionEn: string;
}

export const LAYLATUL_QADR_SCHEDULE: readonly LaylatulQadrStage[] = [
  { id: 'maghrib', timeAr: 'المغرب', timeEn: 'Maghrib', titleAr: 'تجديد النية والإفطار اليسير', titleFr: 'Intention & Iftar léger', titleEn: 'Renew Intention & Light Iftar', actionAr: 'إفطار معتدل، صلاة المغرب جماعة، وأذكار المساء.', actionFr: 'Iftar modéré, prière du Maghrib et Adhkar du soir.', actionEn: 'Break fast lightly, pray Maghrib, and read evening Adhkar.' },
  { id: 'isha', timeAr: 'العشاء', timeEn: 'Isha', titleAr: 'صلاة العشاء والتراويح بخشوع', titleFr: 'Isha & Tarawih recueillis', titleEn: 'Isha & Mindful Taraweeh', actionAr: 'لا تُفرّط في العشاء جماعة فقد قال ﷺ كأنما قام نصف الليل.', actionFr: 'Prier Isha en congrégation équivaut à la moitié de la nuit.', actionEn: 'Praying Isha in congregation counts as half the night in worship.' },
  { id: 'quran', timeAr: 'منتصف الليل', timeEn: 'Mid-Night', titleAr: 'مجلس تلاوة وتدبّر', titleFr: 'Récitation & méditation', titleEn: 'Quran Recitation & Tadabbur', actionAr: 'قراءة أجزاء هادئة مع تدبّر آيات الرحمة والمغفرة.', actionFr: 'Lisez paisiblement en méditant les versets de miséricorde.', actionEn: 'Recite calmly and reflect on verses of mercy and forgiveness.' },
  { id: 'charity', timeAr: 'قبل الثلث الأخير', timeEn: 'Pre-Tahajjud', titleAr: 'صدقة سرية وذكر خاشع', titleFr: 'Sadaqah discrète & Dhikr', titleEn: 'Hidden Charity & Dhikr', actionAr: 'تصدّق ولو بدينار أو رسالة طيبة لعلّها توافق ألف شهر.', actionFr: 'Une aumône cette nuit peut valoir mieux que mille mois.', actionEn: 'Give secret charity; it may fall on a night better than 1,000 months.' },
  { id: 'tahajjud', timeAr: 'الثلث الأخير', timeEn: 'Last Third', titleAr: 'القيام ودعاء «اللهم إنك عفو»', titleFr: 'Qiyam & invocation sincère', titleEn: 'Tahajjud & Heartfelt Dua', actionAr: 'إطالة السجود والدعاء لنفسك وأهلك والأمة الإسلامية.', actionFr: 'Prolongez la prosternation et multipliez les invocations.', actionEn: 'Lengthen sujood and pour out heartfelt dua for yourself and the Ummah.' },
  { id: 'suhoor', timeAr: 'الأسحار - الفجر', timeEn: 'Dawn - Fajr', titleAr: 'الاستغفار بالأسحار وصلاة الفجر', titleFr: 'Istighfar à l’aube & Fajr', titleEn: 'Dawn Istighfar & Fajr', actionAr: '«وبالأسحار هم يستغفرون» ثم السحور وصلاة الفجر في وقتها.', actionFr: 'Demandez pardon avant l’aube puis accomplissez le Fajr.', actionEn: 'Seek forgiveness at dawn, have Suhoor, and pray Fajr on time.' },
];

export interface RamadanFiqhCard {
  id: string;
  emoji: string;
  titleAr: string;
  titleFr: string;
  titleEn: string;
  bodyAr: string;
  bodyFr: string;
  bodyEn: string;
}

export const RAMADAN_FIQH_SUNNAH_CARDS: readonly RamadanFiqhCard[] = [
  { id: 'suhoor_blessing', emoji: '🥣', titleAr: 'بركة السحور', titleFr: 'Bénédiction du Suhoor', titleEn: 'Blessing of Suhoor', bodyAr: 'قال ﷺ: «تسحّروا فإن في السحور بركة» — ويستحب تأخيره إلى قبيل الفجر ولو بجرعة ماء.', bodyFr: 'Prenez le Suhoor car il contient une bénédiction ; il est recommandé de le retarder.', bodyEn: 'The Prophet ﷺ encouraged Suhoor for its blessing, delayed close to Fajr.' },
  { id: 'hasten_iftar', emoji: '🌴', titleAr: 'تعجيل الفطر', titleFr: 'Hâter l’Iftar', titleEn: 'Hastening the Iftar', bodyAr: 'السنة تعجيل الإفطار فور تحقق غروب الشمس على رطب أو تمر أو ماء قبل صلاة المغرب.', bodyFr: 'Rompez le jeûne dès le coucher du soleil avec des dattes ou de l’eau.', bodyEn: 'It is Sunnah to break fast promptly at sunset with dates or water.' },
  { id: 'non_breakers', emoji: '💧', titleAr: 'لا تُفسد الصيام', titleFr: 'Ce qui ne rompt pas le jeûne', titleEn: 'Non-Breakers of Fast', bodyAr: 'الأكل أو الشرب ناسياً، السواك، قطرة العين والأذن، واستعمال معجون الأسنان مع الاحتراز من البلع.', bodyFr: 'Manger par oubli, le siwak, les gouttes oculaires et se brosser les dents sans avaler.', bodyEn: 'Eating/drinking forgetfully, miswak, eye drops, and toothpaste without swallowing.' },
  { id: 'travel_sick', emoji: '🧳', titleAr: 'رخصة المريض والمسافر', titleFr: 'Dispense maladie/voyage', titleEn: 'Traveler & Sick Exemption', bodyAr: 'أباح الله للمريض والمسافر الفطر مع قضاء الأيام بعد رمضان، وتُطعم عن العجز الدائم فدية مسكين.', bodyFr: 'Le malade et le voyageur peuvent reporter le jeûne et rattraper les jours plus tard.', bodyEn: 'Travelers and the ill may break fast and make up days later; permanent inability pays Fidyah.' },
  { id: 'odd_nights', emoji: '✨', titleAr: 'تحرّي العشر الأواخر', titleFr: 'Les 10 dernières nuits', titleEn: 'Last 10 Odd Nights', bodyAr: 'تُلتمس ليلة القدر في الليالي الوترية من العشر الأواخر (٢١، ٢٣، ٢٥، ٢٧، ٢٩) وهي خير من ألف شهر.', bodyFr: 'Recherchez Laylat Al-Qadr dans les nuits impaires : 21, 23, 25, 27 et 29.', bodyEn: 'Seek Laylatul Qadr in the odd nights (21, 23, 25, 27, 29), better than 1,000 months.' },
  { id: 'itikaf', emoji: '🕌', titleAr: 'سنة الاعتكاف', titleFr: 'Sunnah de l’I’tikaf', titleEn: 'Sunnah of I’tikaf', bodyAr: 'كان النبي ﷺ يعتكف العشر الأواخر من رمضان تفرغاً للعبادة والذكر والتلاوة وإحياء الليل.', bodyFr: 'Le Prophète ﷺ faisait l’I’tikaf durant les dix derniers jours pour se consacrer à Allah.', bodyEn: 'The Prophet ﷺ observed I’tikaf during the last 10 nights for focused worship.' },
  { id: 'zakat_fitr', emoji: '🌾', titleAr: 'وقت زكاة الفطر', titleFr: 'Moment de Zakat Al-Fitr', titleEn: 'Timing of Zakat al-Fitr', bodyAr: 'تجب صاعاً من طعام عن كل مسلم؛ أفضل وقتها قبل صلاة العيد، وتجوز قبل العيد بيوم أو يومين.', bodyFr: 'À verser idéalement avant la prière de l’Aïd, possible un ou deux jours avant.', bodyEn: 'Obligatory for each Muslim; best paid before Eid prayer, allowed 1–2 days earlier.' },
  { id: 'shawwal', emoji: '🌙', titleAr: 'ستّ من شوال', titleFr: 'Les 6 jours de Shawwal', titleEn: 'Six Days of Shawwal', bodyAr: '«من صام رمضان ثم أتبعه ستاً من شوال كان كصيام الدهر» — يُبدأ بها بعد يوم عيد الفطر.', bodyFr: 'Jeûner 6 jours de Shawwal après Ramadan équivaut à jeûner toute l’année.', bodyEn: 'Fasting Ramadan followed by 6 days of Shawwal equals fasting the entire year.' },
];

export interface RamadanBadgeMeta {
  id: string;
  emoji: string;
  titleAr: string;
  titleFr: string;
  titleEn: string;
  descAr: string;
  descFr: string;
  descEn: string;
}

export const RAMADAN_BADGES: readonly RamadanBadgeMeta[] = [
  { id: 'first_fast', emoji: '🌅', titleAr: 'بداية مباركة', titleFr: 'Début Béni', titleEn: 'Blessed Start', descAr: 'تسجيل أول يوم صيام', descFr: 'Premier jour de jeûne', descEn: 'Log your first fasted day' },
  { id: 'suhoor_keeper', emoji: '🥣', titleAr: 'صاحب السحور', titleFr: 'Gardien du Suhoor', titleEn: 'Suhoor Keeper', descAr: 'تسجيل 5 وجبات سحور', descFr: '5 Suhoors enregistrés', descEn: 'Log 5 blessed Suhoors' },
  { id: 'quran_7', emoji: '📖', titleAr: 'أنيس القرآن', titleFr: 'Ami du Coran', titleEn: 'Quran Companion', descAr: 'إتمام 7 أجزاء أو أكثر', descFr: '7 Juz complétés', descEn: 'Complete 7+ Juz' },
  { id: 'khatmah_master', emoji: '👑', titleAr: 'فارس الختمة', titleFr: 'Maître de Khatmah', titleEn: 'Khatmah Master', descAr: 'إتمام 30 جزءاً كاملة', descFr: '30 Juz complétés', descEn: 'Complete all 30 Juz' },
  { id: 'taraweeh_knight', emoji: '🕌', titleAr: 'قائم التراويح', titleFr: 'Fidèle du Tarawih', titleEn: 'Taraweeh Knight', descAr: 'إتمام 40 ركعة تراويح', descFr: '40 Rak’ahs accomplies', descEn: 'Log 40+ Taraweeh rak’ahs' },
  { id: 'qadr_seeker', emoji: '✨', titleAr: 'طالب ليلة القدر', titleFr: 'Chercheur d’Al-Qadr', titleEn: 'Qadr Seeker', descAr: '100 تسبيحة «اللهم إنك عفو»', descFr: '100 invocations d’Al-Qadr', descEn: '100× Laylatul Qadr dua' },
  { id: 'sadaqah_giver', emoji: '🤲', titleAr: 'اليد المعطاءة', titleFr: 'Main Généreuse', titleEn: 'Generous Hand', descAr: 'التصدّق في 5 أيام مختلفة', descFr: '5 jours de Sadaqah', descEn: 'Give charity on 5 days' },
  { id: 'ramadan_champion', emoji: '🌙', titleAr: 'همة رمضان العالية', titleFr: 'Champion de Ramadan', titleEn: 'Ramadan Champion', descAr: 'تحقيق 500+ نقطة عبادة', descFr: '500+ points de dévotion', descEn: 'Earn 500+ worship points' },
  { id: 'streak_7', emoji: '🔥', titleAr: 'ثبات الأسبوع', titleFr: 'Série de 7 jours', titleEn: '7-Day Streak', descAr: 'صيام 7 أيام متتالية', descFr: '7 jours de jeûne consécutifs', descEn: 'Fast 7 consecutive days' },
  { id: 'hydration_master', emoji: '💧', titleAr: 'صيام صحي', titleFr: 'Hydratation Exemplaire', titleEn: 'Healthy Fasting', descAr: '8 أكواب ماء أو أكثر في 5 أيام', descFr: '8+ verres d’eau sur 5 jours', descEn: 'Log 8+ water cups on 5 days' },
  { id: 'reflection_scribe', emoji: '✍️', titleAr: 'مدوّن الخواطر', titleFr: 'Journaliste Spirituel', titleEn: 'Reflection Scribe', descAr: 'كتابة 5 خواطر وتدبرات إيمانية', descFr: '5 réflexions spirituelles écrites', descEn: 'Write 5 spiritual reflections' },
  { id: 'shawwal_planner', emoji: '🌟', titleAr: 'متبع الست من شوال', titleFr: '6 jours de Chawwal', titleEn: 'Shawwal Keeper', descAr: 'إتمام صيام الست من شوال', descFr: 'Accomplir les 6 jours de Chawwal', descEn: 'Complete the 6 days of Shawwal' },
  { id: 'challenge_hero', emoji: '🏆', titleAr: 'بطل التحديات الرمضانية', titleFr: 'Héros des Défis', titleEn: 'Challenge Hero', descAr: 'إتمام 10 تحديات إيمانية يومية', descFr: 'Compléter 10 défis quotidiens', descEn: 'Complete 10 daily Ramadan challenges' },
  { id: 'itikaf_guardian', emoji: '🕯️', titleAr: 'حارس الاعتكاف والسحر', titleFr: 'Gardien d’I’tikaf', titleEn: 'I’tikaf Guardian', descAr: 'إتمام 4 محطات اعتكاف أو 30 دقيقة خشوع', descFr: '4 étapes d’I’tikaf ou 30 min de recueillement', descEn: 'Complete 4 I’tikaf blocks or 30 Khushu’ mins' },
  { id: 'tasbih_crescent', emoji: '📿', titleAr: 'ذاكر الهلال', titleFr: 'Cœur en Zikr', titleEn: 'Crescent Remembrancer', descAr: 'إتمام 500 تسبيحة في مسبحة الهلال', descFr: '500 rappels au Tasbih du Croissant', descEn: 'Reach 500 counts in Crescent Tasbih' },
];

export interface RamadanCardTemplate {
  id:
    | 'golden_lantern'
    | 'haram_crescent'
    | 'laylatul_qadr'
    | 'eid_mubarak'
    | 'makkah_gold'
    | 'andalus_night';
  nameAr: string;
  nameFr: string;
  nameEn: string;
  bgStart: string;
  bgMid: string;
  bgEnd: string;
  accent: string;
  textColor: string;
}

export const RAMADAN_CARD_TEMPLATES: readonly RamadanCardTemplate[] = [
  {
    id: 'golden_lantern',
    nameAr: 'فانوس الذهب الملكي',
    nameFr: 'Lanterne Or Royal',
    nameEn: 'Royal Gold Lantern',
    bgStart: '#1f1505',
    bgMid: '#3a2408',
    bgEnd: '#0f0a03',
    accent: '#fbbf24',
    textColor: '#fef3c7',
  },
  {
    id: 'haram_crescent',
    nameAr: 'هلال الروضة الزمردي',
    nameFr: 'Croissant Émeraude',
    nameEn: 'Emerald Crescent',
    bgStart: '#041f18',
    bgMid: '#0b3d2e',
    bgEnd: '#03120e',
    accent: '#6ee7b7',
    textColor: '#ecfdf5',
  },
  {
    id: 'laylatul_qadr',
    nameAr: 'نور ليلة القدر',
    nameFr: 'Nuit d’Al-Qadr',
    nameEn: 'Laylatul Qadr Glow',
    bgStart: '#0a0720',
    bgMid: '#1e164a',
    bgEnd: '#050412',
    accent: '#fcd34d',
    textColor: '#f5f3ff',
  },
  {
    id: 'eid_mubarak',
    nameAr: 'بهجة العيد المبارك',
    nameFr: 'Joie de l’Aïd',
    nameEn: 'Eid Celebration',
    bgStart: '#081b2d',
    bgMid: '#0f3654',
    bgEnd: '#050f1a',
    accent: '#fde68a',
    textColor: '#f0f9ff',
  },
  {
    id: 'makkah_gold',
    nameAr: 'هيبة مكة المكرمة',
    nameFr: 'Majesté de La Mecque',
    nameEn: 'Makkah Gold',
    bgStart: '#181410',
    bgMid: '#30261b',
    bgEnd: '#0d0a08',
    accent: '#fde68a',
    textColor: '#fffbeb',
  },
  {
    id: 'andalus_night',
    nameAr: 'ليالي الأندلس الياقوتية',
    nameFr: 'Nuit d’Andalousie',
    nameEn: 'Andalus Sapphire',
    bgStart: '#061529',
    bgMid: '#12325a',
    bgEnd: '#030b16',
    accent: '#7dd3fc',
    textColor: '#f0f9ff',
  },
];

export const RAMADAN_CARD_GREETINGS: readonly string[] = [
  'رمضان كريم ومبارك، تقبّل الله طاعاتكم',
  'مبارك عليكم الشهر، أعاده الله عليكم بالخير والبركات',
  'أهلاً رمضان — شهر القرآن والرحمة والمغفرة',
  'تقبّل الله منا ومنكم الصيام والقيام وصالح الأعمال',
  'عيد فطر مبارك، كل عام وأنتم إلى الله أقرب',
];

export interface ZakatFitrCurrencyOption {
  code: string;
  labelAr: string;
  labelEn: string;
  defaultUnit: number;
}

export const ZAKAT_FITR_CURRENCIES: readonly ZakatFitrCurrencyOption[] = [
  { code: 'DZD', labelAr: 'دينار جزائري (DZD)', labelEn: 'Algerian Dinar (DZD)', defaultUnit: 170 },
  { code: 'SAR', labelAr: 'ريال سعودي (SAR)', labelEn: 'Saudi Riyal (SAR)', defaultUnit: 25 },
  { code: 'AED', labelAr: 'درهم إماراتي (AED)', labelEn: 'UAE Dirham (AED)', defaultUnit: 25 },
  { code: 'EGP', labelAr: 'جنيه مصري (EGP)', labelEn: 'Egyptian Pound (EGP)', defaultUnit: 40 },
  { code: 'MAD', labelAr: 'درهم مغربي (MAD)', labelEn: 'Moroccan Dirham (MAD)', defaultUnit: 20 },
  { code: 'TND', labelAr: 'دينار تونسي (TND)', labelEn: 'Tunisian Dinar (TND)', defaultUnit: 10 },
  { code: 'EUR', labelAr: 'يورو (EUR)', labelEn: 'Euro (EUR)', defaultUnit: 7 },
  { code: 'USD', labelAr: 'دولار أمريكي (USD)', labelEn: 'US Dollar (USD)', defaultUnit: 10 },
  { code: 'GBP', labelAr: 'جنيه إسترليني (GBP)', labelEn: 'British Pound (GBP)', defaultUnit: 5 },
];

export type RamadanFastingPhaseId =
  | 'suhoor'
  | 'morning'
  | 'midday_clarity'
  | 'golden_pre_iftar'
  | 'iftar_gratitude'
  | 'night_qiyam';

export interface RamadanFastingPhaseMeta {
  id: RamadanFastingPhaseId;
  emoji: string;
  titleAr: string;
  titleFr: string;
  titleEn: string;
  bodyAr: string;
  bodyFr: string;
  bodyEn: string;
  sunnahAr: string;
  sunnahFr: string;
  sunnahEn: string;
}

export const RAMADAN_FASTING_PHASES: readonly RamadanFastingPhaseMeta[] = [
  {
    id: 'suhoor',
    emoji: '🥣',
    titleAr: 'بركة السحور والأسحار',
    titleFr: 'Bénédiction du Suhoor',
    titleEn: 'Blessed Suhoor & Dawn',
    bodyAr: 'يستقبل الجسد وقود الصيام ويستعد القلب لليوم بالنية الصادقة والاستغفار بالأسحار.',
    bodyFr: 'Le corps reçoit l’énergie du jeûne et le cœur se prépare avec sincérité.',
    bodyEn: 'Your body stores steady fuel while your heart awakens with dawn istighfar.',
    sunnahAr: 'أخّر السحور وتناول تمرات وماءً مع استغفار قبيل الفجر.',
    sunnahFr: 'Retardez le Suhoor avec des dattes, de l’eau et l’istighfar.',
    sunnahEn: 'Delay Suhoor, drink water, eat dates, and seek forgiveness before Fajr.',
  },
  {
    id: 'morning',
    emoji: '🌅',
    titleAr: 'بداية الصيام والانشراح',
    titleFr: 'Début du Jeûne & Clarté',
    titleEn: 'Early Fast & Freshness',
    bodyAr: 'ينخفض مستوى الأنسولين تدريجياً وتبدأ الطاقة الهادئة وصفاء الذهن في التبلور.',
    bodyFr: 'La glycémie se stabilise et une énergie calme et lucide s’installe.',
    bodyEn: 'Blood sugar stabilizes as calm focus and fresh spiritual energy rise.',
    sunnahAr: 'حافظ على أذكار الصباح وورد القرآن الصباحي بهدوء.',
    sunnahFr: 'Récitez les Adhkar du matin et votre portion de Coran.',
    sunnahEn: 'Recite morning Adhkar and begin your calm Quran portion.',
  },
  {
    id: 'midday_clarity',
    emoji: '☀️',
    titleAr: 'السكينة والتجديد الخلوي',
    titleFr: 'Sérénité & Renouvellement',
    titleEn: 'Midday Renewal & Sabr',
    bodyAr: 'يتكيّف الجسد مع الصيام ويستثمر مخزون الطاقة، وتتعاظم معاني الصبر والانضباط.',
    bodyFr: 'Le corps s’adapte au jeûne et puise dans ses réserves avec sérénité.',
    bodyEn: 'Your body shifts smoothly into reserve fuel, nurturing patience and clarity.',
    sunnahAr: 'أكثر من التسبيح، وحافظ على هدوء اللسان، ونم قيلولة خفيفة إن أمكن.',
    sunnahFr: 'Multipliez le dhikr, préservez votre langue et accordez-vous un bref repos.',
    sunnahEn: 'Keep your tongue moist with dhikr, stay gentle, and take a short rest if able.',
  },
  {
    id: 'golden_pre_iftar',
    emoji: '🌇',
    titleAr: 'الساعة الذهبية قبل الإفطار',
    titleFr: 'L’Heure Dorée avant l’Iftar',
    titleEn: 'Golden Pre-Iftar Hour',
    bodyAr: 'أعظم ساعات استجابة الدعاء؛ للصائم عند فطره دعوة لا تُرد بإذن الله.',
    bodyFr: 'Un moment privilégié où l’invocation du jeûneur est exaucée.',
    bodyEn: 'One of the most blessed windows for answered supplication before breaking fast.',
    sunnahAr: 'تفرّغ للدعاء لنفسك وأهلك والأمة وهيّئ التمر والماء للإفطار.',
    sunnahFr: 'Consacrez ce temps aux invocations et préparez dattes et eau.',
    sunnahEn: 'Pause distractions for heartfelt dua and prepare dates and water.',
  },
  {
    id: 'iftar_gratitude',
    emoji: '🌴',
    titleAr: 'لحظة الإفطار والشكر',
    titleFr: 'Moment d’Iftar & Gratitude',
    titleEn: 'Iftar & Gratitude',
    bodyAr: '«ذهب الظمأ وابتلت العروق وثبت الأجر إن شاء الله» — فرحة الصائم الأولى.',
    bodyFr: 'La soif s’apaise et la récompense est inscrite, première joie du jeûneur.',
    bodyEn: 'Thirst fades and reward is confirmed — the fasting believer’s first joy.',
    sunnahAr: 'أفطر على رطب أو تمر أو ماء، وصلِّ المغرب قبل التوسّع في الطعام.',
    sunnahFr: 'Rompez avec des dattes ou de l’eau puis priez le Maghrib.',
    sunnahEn: 'Break fast with dates or water, pray Maghrib, then dine moderately.',
  },
  {
    id: 'night_qiyam',
    emoji: '✨',
    titleAr: 'ليالي القرآن والتراويح والقيام',
    titleFr: 'Nuits de Coran & Qiyam',
    titleEn: 'Nights of Quran & Qiyam',
    bodyAr: 'وقت الترطيب المتوازن والصفاء الليلي بين التراويح والقرآن ومناجاة الثلث الأخير.',
    bodyFr: 'Temps d’hydratation douce, de Tarawih, de Coran et de prière nocturne.',
    bodyEn: 'Time to rehydrate steadily and embrace Taraweeh, Quran, and late-night prayer.',
    sunnahAr: 'اشرب الماء على دفعات متباعدة، واجدد النية لصيام الغد.',
    sunnahFr: 'Hydratez-vous progressivement et renouvelez l’intention pour demain.',
    sunnahEn: 'Sip water steadily across the evening and renew your intention for tomorrow.',
  },
];

export interface RamadanSpiritualRankMeta {
  level: number;
  minPoints: number;
  emoji: string;
  titleAr: string;
  titleFr: string;
  titleEn: string;
}

export const RAMADAN_SPIRITUAL_RANKS: readonly RamadanSpiritualRankMeta[] = [
  { level: 1, minPoints: 0, emoji: '🌱', titleAr: 'بذرة خير', titleFr: 'Graine de Bien', titleEn: 'Seed of Goodness' },
  { level: 2, minPoints: 100, emoji: '🌙', titleAr: 'طالب بركة', titleFr: 'Chercheur de Grâce', titleEn: 'Seeker of Grace' },
  { level: 3, minPoints: 250, emoji: '🕯️', titleAr: 'سراج الليل', titleFr: 'Lanterne Nocturne', titleEn: 'Night Lantern' },
  { level: 4, minPoints: 500, emoji: '📖', titleAr: 'أنيس القرآن', titleFr: 'Compagnon du Coran', titleEn: 'Quran Companion' },
  { level: 5, minPoints: 850, emoji: '🕌', titleAr: 'قائم السحر', titleFr: 'Veilleur de l’Aube', titleEn: 'Dawn Worshipper' },
  { level: 6, minPoints: 1300, emoji: '✨', titleAr: 'مناجي الأسحار', titleFr: 'Âme Lumineuse', titleEn: 'Radiant Soul' },
  { level: 7, minPoints: 1900, emoji: '🌟', titleAr: 'همة العشر الأواخر', titleFr: 'Étoile des 10 Nuits', titleEn: 'Last-Ten Star' },
  { level: 8, minPoints: 2600, emoji: '👑', titleAr: 'نور رمضان', titleFr: 'Lumière de Ramadan', titleEn: 'Light of Ramadan' },
];

export interface RamadanEidChecklistItem {
  id: string;
  emoji: string;
  labelAr: string;
  labelFr: string;
  labelEn: string;
}

export const RAMADAN_EID_CHECKLIST: readonly RamadanEidChecklistItem[] = [
  { id: 'zakat_before_eid', emoji: '🌾', labelAr: 'إخراج زكاة الفطر قبل صلاة العيد', labelFr: 'Verser Zakat Al-Fitr avant la prière', labelEn: 'Pay Zakat al-Fitr before Eid prayer' },
  { id: 'ghusl_eid', emoji: '💧', labelAr: 'الاغتسال والتطيب ولبس أحسن الثياب', labelFr: 'Ghusl, parfum et beaux habits', labelEn: 'Ghusl, perfume & finest attire' },
  { id: 'eat_odd_dates', emoji: '🌴', labelAr: 'أكل تمرات وتراً قبل الخروج للصلاة', labelFr: 'Manger un nombre impair de dattes', labelEn: 'Eat an odd number of dates before prayer' },
  { id: 'takbeerat', emoji: '🔊', labelAr: 'التكبير في الطريق إلى المصلى', labelFr: 'Réciter les Takbeerat en chemin', labelEn: 'Recite Takbeerat on the way to prayer' },
  { id: 'eid_prayer', emoji: '🕌', labelAr: 'شهود صلاة العيد والخطبة', labelFr: 'Accomplir la prière de l’Aïd', labelEn: 'Attend Eid prayer & khutbah' },
  { id: 'change_route', emoji: '🚶', labelAr: 'مخالفة الطريق عند العودة من المصلى', labelFr: 'Emprunter un autre chemin au retour', labelEn: 'Take a different route returning home' },
  { id: 'silat_rahim', emoji: '🤝', labelAr: 'صلة الرحم والتهنئة «تقبل الله منا ومنكم»', labelFr: 'Visiter les proches & féliciter', labelEn: 'Connect with family & share greetings' },
];

export const RAMADAN_EID_TAKBEERAT = {
  arabic:
    'اللَّهُ أَكْبَرُ، اللَّهُ أَكْبَرُ، اللَّهُ أَكْبَرُ، لَا إِلَهَ إِلَّا اللَّهُ، اللَّهُ أَكْبَرُ، اللَّهُ أَكْبَرُ، وَلِلَّهِ الْحَمْدُ.',
  transliteration:
    'Allahu Akbar, Allahu Akbar, Allahu Akbar, La ilaha illallah, Allahu Akbar, Allahu Akbar, wa lillahil-hamd.',
  fr: 'Allah est le Plus Grand (×3), il n’y a de divinité qu’Allah, Allah est le Plus Grand (×2), et à Allah appartient la louange.',
  en: 'Allah is the Greatest (×3), there is no god worthy of worship except Allah, Allah is the Greatest (×2), and to Allah belongs all praise.',
} as const;

export type RamadanSadaqahCategoryId =
  | 'iftar'
  | 'poor'
  | 'mosque'
  | 'family'
  | 'waqf'
  | 'other';

export interface RamadanSadaqahCategoryMeta {
  id: RamadanSadaqahCategoryId;
  emoji: string;
  labelAr: string;
  labelFr: string;
  labelEn: string;
}

export const RAMADAN_SADAQAH_CATEGORIES: readonly RamadanSadaqahCategoryMeta[] = [
  { id: 'iftar', emoji: '🌴', labelAr: 'إفطار صائم', labelFr: 'Repas Iftar', labelEn: 'Iftar Meal' },
  { id: 'poor', emoji: '🤲', labelAr: 'الفقراء والمساكين', labelFr: 'Nécessiteux', labelEn: 'Poor & Needy' },
  { id: 'mosque', emoji: '🕌', labelAr: 'عمارة المسجد', labelFr: 'Mosquée', labelEn: 'Mosque Care' },
  { id: 'family', emoji: '❤️', labelAr: 'الأهل والأرحام', labelFr: 'Famille & Proches', labelEn: 'Family Support' },
  { id: 'waqf', emoji: '💧', labelAr: 'سقيا أو وقف', labelFr: 'Eau & Waqf', labelEn: 'Water / Waqf' },
  { id: 'other', emoji: '✨', labelAr: 'عمل خير آخر', labelFr: 'Autre don', labelEn: 'Other Charity' },
];

export interface RamadanHydrationTip {
  id: string;
  emoji: string;
  tipAr: string;
  tipFr: string;
  tipEn: string;
}

export const RAMADAN_HYDRATION_TIPS: readonly RamadanHydrationTip[] = [
  { id: 'pace', emoji: '⏱️', tipAr: 'وزّع 8 أكواب ماء بين الإفطار والسحور بدل شربها دفعة واحدة.', tipFr: 'Répartissez 8 verres entre l’Iftar et le Suhoor.', tipEn: 'Spread 8 cups steadily between Iftar and Suhoor instead of all at once.' },
  { id: 'dates_water', emoji: '🌴', tipAr: 'ابدأ بكوب ماء فاتر وتمرة لتنشيط الامتصاص بلطف.', tipFr: 'Commencez par un verre d’eau tiède et une datte.', tipEn: 'Open with room-temperature water and dates for gentle hydration.' },
  { id: 'caffeine', emoji: '☕', tipAr: 'قلّل القهوة والمشروبات المالحة قبل السحور لتفادي العطش نهاراً.', tipFr: 'Limitez café et sel au Suhoor pour éviter la soif.', tipEn: 'Ease back on caffeine and salty foods at Suhoor to stay hydrated longer.' },
  { id: 'fruits', emoji: '🍉', tipAr: 'أضف خضراً وفواكه غنية بالماء كالبطيخ والخيار واللبن.', tipFr: 'Privilégiez concombre, pastèque et yaourt.', tipEn: 'Include water-rich foods like cucumber, melon, and yogurt.' },
];

// ============================================================================
// v7.14.0 Massive Ramadan Mega Edition Datasets
// ============================================================================

export type RamadanChallengeCategory =
  | 'worship'
  | 'charity'
  | 'family'
  | 'quran'
  | 'character';

export interface RamadanChallengeItem {
  day: number;
  category: RamadanChallengeCategory;
  emoji: string;
  xp: number;
  titleAr: string;
  titleFr: string;
  titleEn: string;
  descAr: string;
  descFr: string;
  descEn: string;
}

export const RAMADAN_30_CHALLENGES: readonly RamadanChallengeItem[] = [
  { day: 1, category: 'worship', emoji: '🌙', xp: 40, titleAr: 'نية خالصة لرمضان', titleFr: 'Intention sincère', titleEn: 'Pure Ramadan Intention', descAr: 'جدّد نيتك اليوم واكتب 3 أهداف روحية تريد تحقيقها هذا الشهر.', descFr: 'Renouvelez votre intention et écrivez 3 objectifs spirituels.', descEn: 'Renew your intention and write 3 spiritual goals for this month.' },
  { day: 2, category: 'quran', emoji: '📖', xp: 35, titleAr: 'صفحة بتدبّر', titleFr: 'Une page méditée', titleEn: 'Reflective Page', descAr: 'اقرأ صفحة من القرآن الكريم مع قراءة تفسيرها الميسّر بهدوء.', descFr: 'Lisez une page du Coran avec son tafsir simplifié.', descEn: 'Read one Quran page alongside its simple Tafsir reflection.' },
  { day: 3, category: 'family', emoji: '📞', xp: 35, titleAr: 'صلة رحم مبكرة', titleFr: 'Lien familial', titleEn: 'Reach Out to Kin', descAr: 'اتصل بأحد أقاربك واسأل عن حاله وبارك له بالشهر الفضيل.', descFr: 'Appelez un proche pour prendre de ses nouvelles et le féliciter.', descEn: 'Call a relative today, check on them, and share warm wishes.' },
  { day: 4, category: 'charity', emoji: '💧', xp: 40, titleAr: 'سقيا أو إطعام', titleFr: 'Offrir à boire ou manger', titleEn: 'Share Water or Food', descAr: 'تصدّق بوجبة إفطار أو عبوات ماء لصائم أو عامل محتاج.', descFr: 'Offrez de l’eau ou un repas d’Iftar à une personne dans le besoin.', descEn: 'Gift water or an Iftar meal to a fasting person or worker.' },
  { day: 5, category: 'character', emoji: '🤍', xp: 35, titleAr: 'يوم بلا شكوى', titleFr: 'Journée sans plainte', titleEn: 'Complaint-Free Day', descAr: 'استبدل كل شكوى أو تذمر اليوم بالحمد لله والاستغفار.', descFr: 'Remplacez chaque plainte aujourd’hui par la gratitude.', descEn: 'Replace every complaint today with gratitude and Istighfar.' },
  { day: 6, category: 'worship', emoji: '🕌', xp: 45, titleAr: 'التبكير للصلاة', titleFr: 'Arriver tôt à la prière', titleEn: 'Early to Prayer', descAr: 'استعد للوضوء والصلاة قبل الأذان بخمس دقائق على الأقل.', descFr: 'Préparez-vous pour la prière au moins 5 minutes avant l’Adhan.', descEn: 'Perform wudu and prepare at least 5 minutes before Adhan.' },
  { day: 7, category: 'quran', emoji: '🎧', xp: 30, titleAr: 'سماع سورة كاملة', titleFr: 'Écouter une sourate', titleEn: 'Full Surah Listening', descAr: 'استمع إلى سورة الرحمن أو يس كاملة بخشوع دون تشتيت.', descFr: 'Écoutez une sourate entière avec présence du cœur.', descEn: 'Listen attentively to an entire Surah without distractions.' },
  { day: 8, category: 'character', emoji: '🤫', xp: 40, titleAr: 'صيام اللسان', titleFr: 'Jeûne de la langue', titleEn: 'Guard Your Tongue', descAr: 'تجنّب الغيبة والجدال واللغو، وأكثر من الكلمة الطيبة.', descFr: 'Évitez médisance et débats ; multipliez les paroles douces.', descEn: 'Avoid gossip and arguments; speak only kindly all day.' },
  { day: 9, category: 'charity', emoji: '🎁', xp: 45, titleAr: 'صدقة السر', titleFr: 'Aumône secrète', titleEn: 'Secret Charity', descAr: 'أخرج صدقة لا يعلم بها أحد غير الله، ولو كانت يسيرة.', descFr: 'Donnez une aumône discrète que seul Allah connaît.', descEn: 'Give a quiet charity today known only to Allah.' },
  { day: 10, category: 'family', emoji: '🍽️', xp: 40, titleAr: 'المساعدة في الإفطار', titleFr: 'Aider pour l’Iftar', titleEn: 'Help Prepare Iftar', descAr: 'ساعد أهلك في إعداد الإفطار أو ترتيب المائدة بابتسامة.', descFr: 'Aidez votre famille à préparer ou ranger l’Iftar avec le sourire.', descEn: 'Help your family prepare or clear Iftar with a smile.' },
  { day: 11, category: 'worship', emoji: '🌅', xp: 45, titleAr: 'صلاة الضحى', titleFr: 'Prière d’Ad-Duha', titleEn: 'Duha Prayer', descAr: 'صلّ ركعتي الضحى لتؤدي صدقة جميع مفاصل جسمك.', descFr: 'Accomplissez deux rak’ahs de Duha comme aumône quotidienne.', descEn: 'Pray two rak’ahs of Duha as charity for every joint.' },
  { day: 12, category: 'character', emoji: '🕊️', xp: 50, titleAr: 'العفو والصفح', titleFr: 'Pardonner sincèrement', titleEn: 'Forgive Someone', descAr: 'اعفُ في قلبك عمّن أساء إليك رجاء عفو الله في رمضان.', descFr: 'Pardonnez dans votre cœur à quelqu’un en espérant le pardon d’Allah.', descEn: 'Forgive someone sincerely in your heart seeking Allah’s pardon.' },
  { day: 13, category: 'quran', emoji: '🌟', xp: 40, titleAr: 'حفظ 3 آيات', titleFr: 'Mémoriser 3 versets', titleEn: 'Memorize 3 Ayahs', descAr: 'احفظ 3 آيات من سورة قصيرة أو من أواخر سورة البقرة.', descFr: 'Mémorisez 3 versets d’une sourate que vous aimez.', descEn: 'Memorize 3 verses and recite them in your evening prayer.' },
  { day: 14, category: 'charity', emoji: '👕', xp: 45, titleAr: 'فرز ما لا تحتاجه', titleFr: 'Trier pour donner', titleEn: 'Declutter to Give', descAr: 'اجمع ملابس أو أغراضاً صالحة لتتصدق بها لمن يفرح بها.', descFr: 'Rassemblez des vêtements ou objets utiles à offrir.', descEn: 'Gather clean clothes or items to donate before Eid.' },
  { day: 15, category: 'worship', emoji: '📿', xp: 45, titleAr: 'ألف صلاة على النبي ﷺ', titleFr: 'Salawat en abondance', titleEn: 'Abundant Salawat', descAr: 'أكثر اليوم من الصلاة الإبراهيمية أو «اللهم صل وسلم على نبينا محمد».', descFr: 'Multipliez les prières sur le Prophète ﷺ aujourd’hui.', descEn: 'Send abundant Salawat upon the Prophet ﷺ throughout the day.' },
  { day: 16, category: 'family', emoji: '💌', xp: 35, titleAr: 'رسالة امتنان', titleFr: 'Message de gratitude', titleEn: 'Gratitude Note', descAr: 'أرسل رسالة شكر وتقدير لوالديك أو معلم أو صديق وفيّ.', descFr: 'Envoyez un message de reconnaissance à un parent ou ami.', descEn: 'Send a heartfelt thank-you message to a parent, mentor, or friend.' },
  { day: 17, category: 'quran', emoji: '🌙', xp: 45, titleAr: 'تدبّر سورة القدر', titleFr: 'Méditer Sourate Al-Qadr', titleEn: 'Reflect on Surah Al-Qadr', descAr: 'اقرأ سورة القدر واستعد بقلبك للعشر الأواخر المباركة.', descFr: 'Méditez Sourate Al-Qadr en préparant les 10 dernières nuits.', descEn: 'Read Surah Al-Qadr and prepare your heart for the Last Ten.' },
  { day: 18, category: 'character', emoji: '📵', xp: 45, titleAr: 'ساعة بلا هاتف', titleFr: '1h sans écran', titleEn: 'One Screen-Free Hour', descAr: 'اترك الهاتف ساعة كاملة للقرآن والذكر والجلوس مع الأهل.', descFr: 'Coupez les écrans 1h pour le Coran, le zikr et la famille.', descEn: 'Spend one full hour away from screens for Quran and family.' },
  { day: 19, category: 'charity', emoji: '🪙', xp: 45, titleAr: 'خطة زكاة الفطر', titleFr: 'Planifier Zakat Al-Fitr', titleEn: 'Plan Zakat al-Fitr', descAr: 'احسب زكاة الفطر لعائلتك وحدد الجهة الموثوقة لإخراجها.', descFr: 'Calculez Zakat Al-Fitr de votre foyer et préparez son versement.', descEn: 'Calculate your family’s Zakat al-Fitr and plan timely payment.' },
  { day: 20, category: 'worship', emoji: '✨', xp: 55, titleAr: 'شدّ المئزر للعشر', titleFr: 'Entrer dans les 10 nuits', titleEn: 'Enter the Last Ten', descAr: 'رتّب غرفتك وجدول ليلك لاستقبال أعظم عشر ليالٍ في السنة.', descFr: 'Organisez votre soirée pour accueillir les 10 nuits sacrées.', descEn: 'Clear your schedule and prepare wholeheartedly for the Last Ten.' },
  { day: 21, category: 'worship', emoji: '🌌', xp: 60, titleAr: 'قيام الليلة الوترية 21', titleFr: 'Nuit impaire 21', titleEn: 'Odd Night 21 Qiyam', descAr: 'تحرّ ليلة القدر بالدعاء الجامع «اللهم إنك عفو تحب العفو فاعف عنا».', descFr: 'Veillez la 21e nuit avec l’invocation d’Al-Qadr.', descEn: 'Revive night 21 with Qiyam and the Laylatul Qadr supplication.' },
  { day: 22, category: 'charity', emoji: '🍞', xp: 50, titleAr: 'هدية للمحتاجين', titleFr: 'Don des 10 nuits', titleEn: 'Last-Ten Charity', descAr: 'تصدّق ولو بدينار أو درهم واحد في كل ليلة من العشر الأواخر.', descFr: 'Donnez même une petite somme chaque nuit des 10 dernières.', descEn: 'Give even a small daily charity so it lands on Laylatul Qadr.' },
  { day: 23, category: 'worship', emoji: '🌌', xp: 60, titleAr: 'قيام الليلة الوترية 23', titleFr: 'Nuit impaire 23', titleEn: 'Odd Night 23 Qiyam', descAr: 'خصّص 20 دقيقة مناجاة في الثلث الأخير من الليل.', descFr: 'Consacrez 20 minutes de prière dans le dernier tiers de la nuit.', descEn: 'Dedicate 20 quiet minutes of Dua in the last third of the night.' },
  { day: 24, category: 'quran', emoji: '📖', xp: 50, titleAr: 'مراجعة الختمة', titleFr: 'Point sur la Khatmah', titleEn: 'Khatmah Sprint', descAr: 'أكمل ما فاتك من الأجزاء أو ساعد قريباً على إتمام ورده.', descFr: 'Rattrapez votre retard de lecture ou encouragez un proche.', descEn: 'Catch up on your remaining Juz or encourage a family member.' },
  { day: 25, category: 'worship', emoji: '🌌', xp: 60, titleAr: 'قيام الليلة الوترية 25', titleFr: 'Nuit impaire 25', titleEn: 'Odd Night 25 Qiyam', descAr: 'اطلب المغفرة لك ولوالديك وللمسلمين جميعاً بالأسحار.', descFr: 'Demandez pardon pour vous, vos parents et toute la communauté.', descEn: 'Seek forgiveness for yourself, your parents, and the Ummah.' },
  { day: 26, category: 'family', emoji: '🎉', xp: 40, titleAr: 'إدخال السرور للعيد', titleFr: 'Préparer la joie de l’Aïd', titleEn: 'Spread Eid Joy', descAr: 'فكّر في هدية بسيطة تُفرح طفلاً أو جاراَ بقدوم العيد.', descFr: 'Préparez un petit cadeau qui réjouira un enfant ou un voisin.', descEn: 'Prepare a small gift to bring Eid joy to a child or neighbor.' },
  { day: 27, category: 'worship', emoji: '👑', xp: 75, titleAr: 'ليلة السابع والعشرين', titleFr: 'La 27e nuit bénie', titleEn: 'Blessed 27th Night', descAr: 'اجتهد في القيام والتلاوة والاستغفار وصدقة هذه الليلة المباركة.', descFr: 'Redoublez d’efforts en prière, lecture, zikr et aumône cette nuit.', descEn: 'Pour your heart into Qiyam, Quran, charity, and Dua tonight.' },
  { day: 28, category: 'character', emoji: '🤲', xp: 50, titleAr: 'قائمة أدعية خالصة', titleFr: 'Liste d’invocations', titleEn: 'Final Dua List', descAr: 'راجع قائمة أدعيتك في اليوميات وألحّ بها قبل غروب الشمس.', descFr: 'Relisez vos invocations personnelles avant le coucher du soleil.', descEn: 'Revisit your Dua journal and supplicate sincerely before Maghrib.' },
  { day: 29, category: 'worship', emoji: '🌌', xp: 60, titleAr: 'ختام الليالي الوترية 29', titleFr: 'Dernière nuit impaire 29', titleEn: 'Odd Night 29 Vigil', descAr: 'اسأل الله القبول وحسن الختام والثبات بعد رمضان.', descFr: 'Demandez à Allah l’acceptation et la constance après Ramadan.', descEn: 'Ask Allah for acceptance of your deeds and steadfastness after.' },
  { day: 30, category: 'family', emoji: '🌟', xp: 50, titleAr: 'شكر النعمة والتكبير', titleFr: 'Gratitude & Takbeerat', titleEn: 'Gratitude & Eid Takbeer', descAr: 'احمد الله على بلوغ تمام الشهر وأخرج زكاة الفطر وخطّط لست شوال.', descFr: 'Remerciez Allah, versez Zakat Al-Fitr et planifiez Shawwal.', descEn: 'Thank Allah for completing Ramadan and plan your 6 Shawwal days.' },
];

export interface RamadanItikafBlock {
  id: string;
  emoji: string;
  timeHintAr: string;
  timeHintFr: string;
  timeHintEn: string;
  durationMin: number;
  titleAr: string;
  titleFr: string;
  titleEn: string;
  descAr: string;
  descFr: string;
  descEn: string;
}

export const RAMADAN_ITIKAF_TIMELINE: readonly RamadanItikafBlock[] = [
  { id: 'isha_adhkar', emoji: '🕌', timeHintAr: 'بعد العشاء', timeHintFr: 'Après Isha', timeHintEn: 'After Isha', durationMin: 15, titleAr: 'العشاء وأذكار ما بعد الصلاة', titleFr: 'Isha & Adhkar', titleEn: 'Isha & Post-Prayer Adhkar', descAr: 'استقبال الليل بطمأنينة وتجديد نية القيام والاعتكاف.', descFr: 'Accueillir la nuit avec sérénité et renouveler l’intention.', descEn: 'Enter the night calmly and renew your intention for Qiyam.' },
  { id: 'taraweeh_block', emoji: '✨', timeHintAr: 'الليل المبكر', timeHintFr: 'Début de nuit', timeHintEn: 'Early Night', durationMin: 45, titleAr: 'صلاة التراويح بخشوع', titleFr: 'Tarawih avec présence', titleEn: 'Focused Taraweeh', descAr: 'إطالة الركوع والسجود وتدبّر آيات الإمام.', descFr: 'Prolonger les inclinaisons et méditer la récitation.', descEn: 'Unrushed bowing and prostration while reflecting on verses.' },
  { id: 'quran_block', emoji: '📖', timeHintAr: 'منتصف الليل الأول', timeHintFr: 'Milieu de soirée', timeHintEn: 'Mid-Evening', durationMin: 30, titleAr: 'خلوة التلاوة والتدبر', titleFr: 'Retraite coranique', titleEn: 'Quran Reflection Session', descAr: 'قراءة ورد مخصص من المصحف دون مقاطعات أو هاتف.', descFr: 'Lecture calme sans notifications ni interruptions.', descEn: 'Quiet Mushaf reading away from notifications and distractions.' },
  { id: 'rest_block', emoji: '🌿', timeHintAr: 'استراحة قصيرة', timeHintFr: 'Pause réparatrice', timeHintEn: 'Restful Break', durationMin: 30, titleAr: 'راحة وتجديد النشاط', titleFr: 'Repos & hydratation', titleEn: 'Hydrate & Recharge', descAr: 'قليل من الماء أو قسط من الراحة لتستعيد نشاطك للثلث الأخير.', descFr: 'Un peu d’eau et de repos avant le dernier tiers.', descEn: 'Drink water and rest gently to recharge for the last third.' },
  { id: 'tahajjud_block', emoji: '🌌', timeHintAr: 'الثلث الأخير', timeHintFr: 'Dernier tiers', timeHintEn: 'Last Third', durationMin: 45, titleAr: 'التهجد وطول السجود', titleFr: 'Tahajjud & prosternation', titleEn: 'Tahajjud & Deep Sujood', descAr: 'أشرف ساعات المناجاة حين يتنزّل ربنا جلّ جلاله.', descFr: 'L’heure privilégiée de la prière nocturne et des invocations.', descEn: 'The most sacred hour for quiet prayer and heartfelt Dua.' },
  { id: 'sahar_istighfar', emoji: '📿', timeHintAr: 'وقت السحر', timeHintFr: 'Heure du Sahar', timeHintEn: 'Pre-Dawn Sahar', durationMin: 15, titleAr: 'الاستغفار بالأسحار', titleFr: 'Istighfar à l’aube', titleEn: 'Sahar Istighfar', descAr: '«وَبِالْأَسْحَارِ هُمْ يَسْتَغْفِرُونَ» — 100 استغفار ودعاء ليلة القدر.', descFr: '100 demandes de pardon et l’invocation d’Al-Qadr.', descEn: '100× Istighfar and Laylatul Qadr supplications before Suhoor.' },
  { id: 'suhoor_block', emoji: '🥣', timeHintAr: 'قبل الفجر', timeHintFr: 'Avant Fajr', timeHintEn: 'Before Fajr', durationMin: 20, titleAr: 'السحور المبارك والماء', titleFr: 'Suhoor béni & eau', titleEn: 'Blessed Suhoor & Water', descAr: 'تأخير السحور اقتداءً بالسنة مع شرب الماء بهدوء.', descFr: 'Retarder le Suhoor selon la Sunnah et bien s’hydrater.', descEn: 'Delay Suhoor per the Sunnah with calm hydration.' },
  { id: 'fajr_ishraq', emoji: '🌅', timeHintAr: 'الفجر → الشروق', timeHintFr: 'Fajr → Lever du soleil', timeHintEn: 'Fajr → Sunrise', durationMin: 20, titleAr: 'الفجر وأذكار الصباح والشروق', titleFr: 'Fajr, Adhkar & Ishraq', titleEn: 'Fajr, Morning Adhkar & Ishraq', descAr: 'ختام الليلة بأذكار الصباح وصلاة ركعتين بعد الشروق.', descFr: 'Clôturer avec les Adhkar du matin et 2 rak’ahs après le lever.', descEn: 'Seal the night with morning Adhkar and 2 Ishraq rak’ahs.' },
];

export type RamadanNutritionCategory = 'suhoor' | 'iftar' | 'energy';

export interface RamadanNutritionTip {
  id: string;
  category: RamadanNutritionCategory;
  emoji: string;
  titleAr: string;
  titleFr: string;
  titleEn: string;
  bodyAr: string;
  bodyFr: string;
  bodyEn: string;
}

export const RAMADAN_SUNNAH_NUTRITION: readonly RamadanNutritionTip[] = [
  { id: 'sunnah_dates', category: 'iftar', emoji: '🌴', titleAr: 'البدء بالتمر والماء', titleFr: 'Dattes et eau', titleEn: 'Break Fast with Dates & Water', bodyAr: 'اقتداءً بالنبي ﷺ؛ تمنح التمرات سكريات طبيعية سريعة ولطيفة على المعدة.', bodyFr: 'Selon la Sunnah, les dattes apportent une énergie douce et rapide.', bodyEn: 'Following the Sunnah, dates provide gentle natural glucose after fasting.' },
  { id: 'pause_maghrib', category: 'iftar', emoji: '🕌', titleAr: 'فاصل صلاة المغرب', titleFr: 'Pause prière du Maghrib', titleEn: 'Pause for Maghrib Prayer', bodyAr: 'أفطر على التمر والماء والشوربة الخفيفة ثم صلِّ المغرب لتهيئة الهضم.', bodyFr: 'Mangez léger puis priez le Maghrib pour préparer la digestion.', bodyEn: 'Have dates, water, and warm soup, pray Maghrib, then dine calmly.' },
  { id: 'light_soup', category: 'iftar', emoji: '🥣', titleAr: 'شوربة دافئة وخفيفة', titleFr: 'Soupe chaude et légère', titleEn: 'Warm Nourishing Soup', bodyAr: 'تُعوّض السوائل والأملاح وتمنع الثقل والخمول عند صلاة التراويح.', bodyFr: 'Réhydrate doucement et évite la lourdeur avant le Tarawih.', bodyEn: 'Restores warmth and electrolytes without sluggishness before Taraweeh.' },
  { id: 'slow_carbs', category: 'suhoor', emoji: '🌾', titleAr: 'كربوهيدرات بطيئة الامتصاص', titleFr: 'Glucides lents au Suhoor', titleEn: 'Slow-Release Suhoor Carbs', bodyAr: 'الشوفان، الخبز الكامل، والبقوليات تحافظ على طاقتك وثباتك لساعات طويلة.', bodyFr: 'Avoine, pain complet et légumineuses assurent une énergie durable.', bodyEn: 'Oats, whole grains, and legumes deliver steady energy through the day.' },
  { id: 'protein_suhoor', category: 'suhoor', emoji: '🥚', titleAr: 'بروتين ودهون صحية', titleFr: 'Protéines & bons lipides', titleEn: 'Balanced Protein & Fats', bodyAr: 'البيض، الزبادي اليوناني، والمكسرات النيئة تُطيل الشعور بالشبع.', bodyFr: 'Œufs, yaourt et noix prolongent naturellement la satiété.', bodyEn: 'Eggs, yogurt, and raw nuts keep hunger steady and minds focused.' },
  { id: 'delay_suhoor', category: 'suhoor', emoji: '⏰', titleAr: 'تأخير السحور سنة مباركة', titleFr: 'Retarder le Suhoor', titleEn: 'Delay Suhoor (Sunnah)', bodyAr: '«لا تزال أمتي بخير ما عجّلوا الفطر وأخّروا السحور» — يقوّي بدنك للعبادة.', bodyFr: 'Retarder le Suhoor optimise l’hydratation et suit la Sunnah.', bodyEn: 'Delaying Suhoor near Fajr follows the Sunnah and sustains hydration.' },
  { id: 'avoid_salt', category: 'energy', emoji: '🧂', titleAr: 'تقليل الملح والمقليات', titleFr: 'Limiter sel et fritures', titleEn: 'Minimize Excess Salt & Sugar', bodyAr: 'الأطعمة شديدة الملوحة والحلاوة تزيد العطش والهبوط منتصف النهار.', bodyFr: 'Le sel et le sucre excessifs provoquent soif et fatigue.', bodyEn: 'Salty and overly sugary dishes trigger midday thirst and energy crashes.' },
  { id: 'power_nap', category: 'energy', emoji: '😴', titleAr: 'قيلولة قصيرة (20 دقيقة)', titleFr: 'Sieste courte (20 min)', titleEn: 'Qaylulah Power Nap', bodyAr: 'قيلولة خفيفة بعد الظهر تجدّد التركيز وتعينك على قيام الليل والتراويح.', bodyFr: 'Une micro-sieste après Dhuhr recharge l’énergie pour la nuit.', bodyEn: 'A brief 20-minute Qaylulah nap restores alertness for Taraweeh and Qiyam.' },
];

export interface RamadanTasbihPreset {
  id: string;
  defaultTarget: 33 | 100 | 300;
  arabic: string;
  transliteration: string;
  fr: string;
  en: string;
}

export const RAMADAN_TASBIH_PRESETS: readonly RamadanTasbihPreset[] = [
  {
    id: 'qadr_dua',
    defaultTarget: 100,
    arabic: 'اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي',
    transliteration: 'Allahumma innaka ‘Afuwwun tuhibbul-‘afwa fa‘fu ‘anni',
    fr: 'Ô Allah, Tu es Pardonneur et Tu aimes pardonner, alors pardonne-moi.',
    en: 'O Allah, You are Pardoning and love to pardon, so pardon me.',
  },
  {
    id: 'sahar_istighfar',
    defaultTarget: 100,
    arabic: 'أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ وَأَتُوبُ إِلَيْهِ',
    transliteration: 'Astaghfirullah al-‘Azim wa atubu ilayh',
    fr: 'Je demande pardon à Allah le Tout-Puissant et je me repens vers Lui.',
    en: 'I seek forgiveness from Allah the Almighty and repent to Him.',
  },
  {
    id: 'baqiyat',
    defaultTarget: 33,
    arabic: 'سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ',
    transliteration: 'SubhanAllah, walhamdulillah, wa la ilaha illallah, wallahu Akbar',
    fr: 'Gloire à Allah, louange à Allah, nul dieu qu’Allah, Allah est le Plus Grand.',
    en: 'Glory be to Allah, all praise is due to Allah, none is worthy of worship but Allah, Allah is Greatest.',
  },
  {
    id: 'salawat',
    defaultTarget: 100,
    arabic: 'اللَّهُمَّ صَلِّ وَسَلِّمْ وَبَارِكْ عَلَى نَبِيِّنَا مُحَمَّدٍ',
    transliteration: 'Allahumma salli wa sallim wa barik ‘ala nabiyyina Muhammad',
    fr: 'Ô Allah, accorde prières, paix et bénédictions à notre Prophète Muhammad.',
    en: 'O Allah, send peace, salutations, and blessings upon our Prophet Muhammad.',
  },
  {
    id: 'tawheed',
    defaultTarget: 100,
    arabic: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ',
    transliteration: 'La ilaha illallahu wahdahu la sharika lah, lahul-mulku wa lahul-hamdu wa huwa ‘ala kulli shay’in qadir',
    fr: 'Nul dieu qu’Allah Seul sans associé ; à Lui la royauté et la louange.',
    en: 'None has the right to be worshipped but Allah alone, with no partner; to Him belong sovereignty and praise.',
  },
  {
    id: 'eid_takbeer',
    defaultTarget: 33,
    arabic: 'اللَّهُ أَكْبَرُ كَبِيرًا، وَالْحَمْدُ لِلَّهِ كَثِيرًا، وَسُبْحَانَ اللَّهِ بُكْرَةً وَأَصِيلًا',
    transliteration: 'Allahu Akbaru kabira, walhamdulillahi kathira, wa subhanAllahi bukratan wa asila',
    fr: 'Allah est infiniment Grand, louange abondante à Allah, gloire à Lui matin et soir.',
    en: 'Allah is Great in majesty, abundant praise be to Allah, glory to Him morning and evening.',
  },
];
