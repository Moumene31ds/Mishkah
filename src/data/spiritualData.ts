export interface DailySunnahItem {
  id: string;
  titleAr: string;
  virtueAr: string;
  timeHintAr: string;
}

export interface AsmaEntry {
  index: number;
  nameAr: string;
  meaningAr: string;
  reflectionAr: string;
}

export interface PresetBackgroundItem {
  id: string;
  titleAr: string;
  subtitleAr: string;
  dataUrl: string;
  recommendedDim: number;
}

export const DAILY_SUNNAH_ITEMS: DailySunnahItem[] = [
  {
    id: 'fajr-sunnah',
    titleAr: 'ركعتا سنة الفجر',
    virtueAr: 'خير من الدنيا وما فيها — يفتح بها المسلم يومه بالسكينة.',
    timeHintAr: 'قبل الفجر',
  },
  {
    id: 'sabah-athkar',
    titleAr: 'أذكار الصباح',
    virtueAr: 'حصن المؤمن ووقايته وطمأنينة قلبه حتى يمسي.',
    timeHintAr: 'بعد الفجر',
  },
  {
    id: 'duha-prayer',
    titleAr: 'صلاة الضحى (الأوابين)',
    virtueAr: 'تجزي عن ثلاثمائة وستين صدقة عن كل مفصل في البدن.',
    timeHintAr: 'الضحى',
  },
  {
    id: 'rawatib-12',
    titleAr: 'السنن الرواتب (١٢ ركعة)',
    virtueAr: 'من ثابر عليها بنى الله له بيتًا في الجنة.',
    timeHintAr: 'طوال اليوم',
  },
  {
    id: 'quran-wird',
    titleAr: 'الورد القرآني بالتدبر',
    virtueAr: 'قليل دائم يحيي القلب ويبارك في الوقت والعمر.',
    timeHintAr: 'أي وقت',
  },
  {
    id: 'masa-athkar',
    titleAr: 'أذكار المساء',
    virtueAr: 'أنس الليل وسلامة القلب من الهم والحزن.',
    timeHintAr: 'بعد العصر',
  },
  {
    id: 'witr-qiyam',
    titleAr: 'ركعات التهجد والوتر',
    virtueAr: 'شرف المؤمن ومناجاة الرحمن في الثلث الأخير من الليل.',
    timeHintAr: 'قبل الفجر',
  },
  {
    id: 'daily-charity',
    titleAr: 'صدقة أو جبر خاطر',
    virtueAr: 'الصدقة تطفئ غضب الرب وتشرح الصدر وتزكي المال.',
    timeHintAr: 'طوال اليوم',
  },
];

export const ASMA_AL_HUSNA: AsmaEntry[] = [
  { index: 1, nameAr: 'اللَّهُ', meaningAr: 'الإله الحق المعبود وحده لا شريك له، الجامع لكل صفات الجلال والجمال والكمال.', reflectionAr: 'اللهم يا الله املأ قلوبنا بمحبتك وتعظيمك والأُنس بذكرك في كل حين.' },
  { index: 2, nameAr: 'الرَّحْمَٰنُ', meaningAr: 'ذو الرحمة الشاملة لجميع الخلائق في الدنيا.', reflectionAr: 'اللهم عاملنا برحمتك الواسعة التي وسعت كل شيء.' },
  { index: 3, nameAr: 'الرَّحِيمُ', meaningAr: 'الموصل رحمته الخاصة بعباده المؤمنين.', reflectionAr: 'نسألك رحمةً تهدي بها قلوبنا وتجمع بها شملنا.' },
  { index: 4, nameAr: 'الْمَلِكُ', meaningAr: 'المتصرف في ملكه كيف يشاء بلا شريك ولا منازع.', reflectionAr: 'اللهم مالك الملك ارزقنا الرضا بحكمك واليقين بقدرتك.' },
  { index: 5, nameAr: 'الْقُدُّوسُ', meaningAr: 'المنزّه عن كل عيب ونقص، الموصوف بكل كمال.', reflectionAr: 'طهّر اللهم قلوبنا من كل شائبة وأخلص نياتنا لك.' },
  { index: 6, nameAr: 'السَّلَامُ', meaningAr: 'المنزّه عن كل نقص ومصدر كل أمن وسلام.', reflectionAr: 'اللهم أنت السلام ومنك السلام فحيّنا ربنا بالسلام.' },
  { index: 7, nameAr: 'الْمُؤْمِنُ', meaningAr: 'الذي يؤمّن عباده من الخوف ويصدق وعده للمؤمنين.', reflectionAr: 'آمن اللهم روعاتنا واستر عوراتنا وبث السكينة في بيوتنا.' },
  { index: 8, nameAr: 'الْمُهَيْمِنُ', meaningAr: 'الرقيب الحافظ المطلع على خفايا الصدور وأعمال الخلق.', reflectionAr: 'اجعلنا اللهم ممن يراقبك في السر والعلن بخشوع ومحبة.' },
  { index: 9, nameAr: 'الْعَزِيزُ', meaningAr: 'القوي الغالب الذي لا يُقهر ولا يُغلب.', reflectionAr: 'أعزّنا اللهم بطاعتك ولا تذلّنا بمعصيتك.' },
  { index: 10, nameAr: 'الْجَبَّارُ', meaningAr: 'الذي يجبر القلوب المنكسرة ويصلح شأن الضعفاء.', reflectionAr: 'اجبر اللهم كسر قلوبنا جبرًا يتعجب منه أهل السماوات والأرض.' },
  { index: 11, nameAr: 'الْمُتَكَبِّرُ', meaningAr: 'المتعالي عن صفات الخلق، ذو العظمة والكبرياء وحده.', reflectionAr: 'ارزقنا التواضع لك ولعبادك ونقِّ قلوبنا من الكبر.' },
  { index: 12, nameAr: 'الْخَالِقُ', meaningAr: 'المبدع للكون كله على غير مثال سابق.', reflectionAr: 'سبحانك خلقتنا فأحسنت صورنا فأحسن اللهم أخلاقنا.' },
  { index: 13, nameAr: 'الْبَارِئُ', meaningAr: 'الذي أوجد الخلائق وميّزها بقدرته وحكمته.', reflectionAr: 'لك الحمد على بديع صنعك ولطف تدبيرك في حياتنا.' },
  { index: 14, nameAr: 'الْمُصَوِّرُ', meaningAr: 'الذي أعطى كل مخلوق صورته وهيئته بحكمة بالغة.', reflectionAr: 'اللهم كما حسّنت خلقنا فحسّن أفعالنا وخواطرنا.' },
  { index: 15, nameAr: 'الْغَفَّارُ', meaningAr: 'كثير المغفرة الذي يعفو عن المذنبين كلما تابوا.', reflectionAr: 'يا غفّار الذنوب اغفر لنا ولوالدينا وللمؤمنين.' },
  { index: 16, nameAr: 'الْقَهَّارُ', meaningAr: 'الذي خضعت لجبروته الرقاب وذلّت له جميع المخلوقات.', reflectionAr: 'اقهر اللهم أنفسنا الأمارة بالسوء ووفقها لطاعتك.' },
  { index: 17, nameAr: 'الْوَهَّابُ', meaningAr: 'المعطي بلا عوض، كثير الهبات والنعم المتوالية.', reflectionAr: 'ربنا لا تزغ قلوبنا وهب لنا من لدنك رحمة إنك أنت الوهاب.' },
  { index: 18, nameAr: 'الرَّزَّاقُ', meaningAr: 'المتكفّل بأرزاق القلوب والأرواح والأبدان بلا انقطاع.', reflectionAr: 'ارزقنا اللهم رزقًا حلالاً طيبًا مباركًا وقناعة تغنينا.' },
  { index: 19, nameAr: 'الْفَتَّاحُ', meaningAr: 'الذي يفتح أبواب الرزق والهداية والفرج المغلقة.', reflectionAr: 'افتح اللهم لنا أبواب رحمتك وفضلك وتوفيقك.' },
  { index: 20, nameAr: 'الْعَلِيمُ', meaningAr: 'الذي أحاط علمه بالظواهر والبواطن والماضي والمستقبل.', reflectionAr: 'علّمنا ما ينفعنا وانفعنا بما علّمتنا وزدنا علماً.' },
  { index: 21, nameAr: 'الْقَابِضُ', meaningAr: 'الذي يقبض الأرزاق والأرواح بحكمته وعدله.', reflectionAr: 'ارزقنا الرضا عند الشدة والضيق واليقين بحكمتك.' },
  { index: 22, nameAr: 'الْبَاسِطُ', meaningAr: 'الذي يبسط الرزق والرحمة والانشراح لمن يشاء.', reflectionAr: 'ابسط اللهم لنا في الرزق الحلال واشرح صدورنا.' },
  { index: 23, nameAr: 'الْخَافِضُ', meaningAr: 'الذي يخفض الظالمين والمتكبرين بعدله.', reflectionAr: 'أعذنا اللهم من الظلم والبغي واحفظنا بالعدل.' },
  { index: 24, nameAr: 'الرَّافِعُ', meaningAr: 'الذي يرفع درجات المؤمنين والعلماء وأهل القرآن.', reflectionAr: 'ارفع درجاتنا بالقرآن والإيمان والتقوى.' },
  { index: 25, nameAr: 'الْمُعِزُّ', meaningAr: 'الذي يهب العزة والكرامة لمن يشاء من عباده.', reflectionAr: 'اللهم أعزّ الإسلام والمسلمين وارفع شأن أهل الخير.' },
  { index: 26, nameAr: 'الْمُذِلُّ', meaningAr: 'الذي يذل من طغى وتجبر وخالف أمره.', reflectionAr: 'نعوذ بك اللهم من ذل المعصية وشماتة الأعداء.' },
  { index: 27, nameAr: 'السَّمِيعُ', meaningAr: 'الذي يسمع همس الداعي في ظلمات الليل وسرّ القلب.', reflectionAr: 'إنك سميع الدعاء — تقبّل مناجاتنا في السحر.' },
  { index: 28, nameAr: 'الْبَصِيرُ', meaningAr: 'الذي يرى خفايا الصدور ولا يخفى عليه أثر دمعة ولا دعوة.', reflectionAr: 'بصّرنا اللهم بعيوبنا وأصلح لنا سرائرنا.' },
  { index: 29, nameAr: 'الْحَكَمُ', meaningAr: 'الذي يفصل بين العباد بالحق ولا معقّب لحكمه.', reflectionAr: 'رضينا بحكمك وقضائك يا أحكم الحاكمين.' },
  { index: 30, nameAr: 'الْعَدْلُ', meaningAr: 'المنزّه عن الظلم، القائم بالقسط في كل شؤونه.', reflectionAr: 'وفقنا للعدل والإنصاف في القول والعمل.' },
  { index: 31, nameAr: 'اللَّطِيفُ', meaningAr: 'العالم بدقائق الأمور، يرفق بعباده من حيث لا يشعرون.', reflectionAr: 'يا لطيفًا بعباده، الطف بنا في تيسير كل عسير.' },
  { index: 32, nameAr: 'الْخَبِيرُ', meaningAr: 'العالم ببواطن الأشياء ودقائق السرائر.', reflectionAr: 'أصلح اللهم سرائرنا فإنك بها خبير بصير.' },
  { index: 33, nameAr: 'الْحَلِيمُ', meaningAr: 'الذي لا يعاجل عباده بالعقوبة مع قدرته ويفتح لهم باب التوبة.', reflectionAr: 'يا حليم عاملنا بحلمك وسترك وتجاوز عن تقصيرنا.' },
  { index: 34, nameAr: 'الْعَظِيمُ', meaningAr: 'البالغ أقصى مراتب العظمة والجلال في ذاته وصفاته.', reflectionAr: 'سبحان الله وبحمده، سبحان الله العظيم.' },
  { index: 35, nameAr: 'الْغَفُورُ', meaningAr: 'الساتر للذنوب، المتجاوز عن زلات التائبين مهما عظمت.', reflectionAr: 'يا غفور اغفر لنا ذنوبنا كلها دقها وجلها.' },
  { index: 36, nameAr: 'الشَّكُورُ', meaningAr: 'الذي يشكر القليل من الطاعات ويثيب عليه بالكثير.', reflectionAr: 'تقبّل اللهم منا قليل العمل وبارك فيه برحمتك.' },
  { index: 37, nameAr: 'الْعَلِيُّ', meaningAr: 'المتعالي فوق خلقه بذاته وقدره وقهره.', reflectionAr: 'ارفع هممنا لمعالي الأمور وحب الآخرة.' },
  { index: 38, nameAr: 'الْكَبِيرُ', meaningAr: 'الأكبر من كل شيء جلالاً وقدراً وسلطاناً.', reflectionAr: 'الله أكبر كبيراً والحمد لله كثيراً.' },
  { index: 39, nameAr: 'الْحَفِيظُ', meaningAr: 'الذي يحفظ عباده وأعمالهم والكون كله بقدرته.', reflectionAr: 'احفظنا اللهم وأهلنا من كل سوء بحفظك التام.' },
  { index: 40, nameAr: 'الْمُقِيتُ', meaningAr: 'الحفيظ المقتدر الموصل للأقوات إلى كل مخلوق.', reflectionAr: 'بارك لنا في أقواتنا وأرزاقنا وصحتنا.' },
  { index: 41, nameAr: 'الْحَسِيبُ', meaningAr: 'الكافي لعبده المتوكل عليه في كل أمور دينه ودنياه.', reflectionAr: 'حسبنا الله ونعم الوكيل في كل ما أهمّنا.' },
  { index: 42, nameAr: 'الْجَلِيلُ', meaningAr: 'المتصف بنعوت الجلال والكبرياء والكمال.', reflectionAr: 'املأ قلوبنا بإجلالك وتعظيم شعائرك.' },
  { index: 43, nameAr: 'الْكَرِيمُ', meaningAr: 'الكثير الخير والعطاء الذي لا ينفد فضله ولا يرد سائله.', reflectionAr: 'أكرمنا اللهم بالعفو والعافية والقبول في الدارين.' },
  { index: 44, nameAr: 'الرَّقِيبُ', meaningAr: 'الحافظ الذي لا يغفل عن شيء مما خلق.', reflectionAr: 'ارزقنا الإحسان أن نعبدك كأننا نراك.' },
  { index: 45, nameAr: 'الْمُجِيبُ', meaningAr: 'الذي يجيب المضطر إذا دعاه ويكشف السوء.', reflectionAr: 'نسألك إجابةً تثلج الصدر وجبرًا يليق بكرمك.' },
  { index: 46, nameAr: 'الْوَاسِعُ', meaningAr: 'الذي وسع علمه ومغفرته ورزقه ورحمته كل شيء.', reflectionAr: 'وسّع لنا في أرزاقنا وصدورنا ومنازلنا في الجنة.' },
  { index: 47, nameAr: 'الْحَكِيمُ', meaningAr: 'الذي يضع كل شيء في موضعه الأتم بعلم وعدل.', reflectionAr: 'اللهم هب لنا حكمةً وبصيرةً ورضًا بتدبيرك.' },
  { index: 48, nameAr: 'الْوَدُودُ', meaningAr: 'المحب لعباده الصالحين والمحبوب في قلوب أوليائه.', reflectionAr: 'اللهم ارزقنا حبك وحب من يحبك وحب عمل يقربنا إلى حبك.' },
  { index: 49, nameAr: 'الْمَجِيدُ', meaningAr: 'واسع الكرم والشرف والعظمة في أفعاله.', reflectionAr: 'أكرمنا اللهم بمجد الطاعة ورفعة الإيمان.' },
  { index: 50, nameAr: 'الْبَاعِثُ', meaningAr: 'الذي يبعث الموتى يوم القيامة ويبعث الرسل.', reflectionAr: 'ابعثنا اللهم آمنين مطمئنين يوم الفزع الأكبر.' },
  { index: 51, nameAr: 'الشَّهِيدُ', meaningAr: 'الحاضر المطلع الذي لا يغيب عنه شيء في الكون.', reflectionAr: 'اشهد اللهم أننا نحبك ونحب رسولك ﷺ.' },
  { index: 52, nameAr: 'الْحَقُّ', meaningAr: 'الثابت وجوده وكماله، وقوله ووعده حق لا يتبدل.', reflectionAr: 'أرنا الحق حقاً وارزقنا اتباعه والباطل باطلاً وارزقنا اجتنابه.' },
  { index: 53, nameAr: 'الْوَكِيلُ', meaningAr: 'القائم بأمور عباده الموكول إليه تدبير مصالحهم.', reflectionAr: 'فوّضنا أمرنا إليك وأحسنا الظن بتدبيرك.' },
  { index: 54, nameAr: 'الْقَوِيُّ', meaningAr: 'تام القوة والقدرة الذي لا يلحقه عجز ولا ضعف.', reflectionAr: 'قوِّ اللهم ضعفنا وأعنّا على طاعتك وذكرك.' },
  { index: 55, nameAr: 'الْمَتِينُ', meaningAr: 'شديد القوة الذي لا تنقطع قدرته ولا تنالها مشقة.', reflectionAr: 'ثبّت إيماننا بقوة ويقين لا يتزعزع.' },
  { index: 56, nameAr: 'الْوَلِيُّ', meaningAr: 'الناصر والمحب والمتولي لأمور عباده الصالحين.', reflectionAr: 'تولّنا اللهم فيمن توليت وكن لنا ولياً ونصيراً.' },
  { index: 57, nameAr: 'الْحَمِيدُ', meaningAr: 'المستحق لكل حمد وثناء في السراء والضراء.', reflectionAr: 'لك الحمد كله ولك الشكر كله على كل حال.' },
  { index: 58, nameAr: 'الْمُحْصِي', meaningAr: 'الذي أحاط علمه بعدد كل شيء ومقداره بدقة.', reflectionAr: 'تجاوز عن تقصيرنا وضاعف حسناتنا بفضلك.' },
  { index: 59, nameAr: 'الْمُبْدِئُ', meaningAr: 'الذي بدأ خلق الأشياء من العدم بقدرته.', reflectionAr: 'افتح لنا بدايات خير وبركة في كل يوم.' },
  { index: 60, nameAr: 'الْمُعِيدُ', meaningAr: 'الذي يعيد الخلق بعد فنائهم للحساب والجزاء.', reflectionAr: 'أعد علينا مواسم الخير ونحن في عافية ورضا.' },
  { index: 61, nameAr: 'الْمُحْيِي', meaningAr: 'واهب الحياة للأبدان والقلوب والأرض الميتة.', reflectionAr: 'أحيِ قلوبنا بالقرآن والإيمان بعد غفلتها.' },
  { index: 62, nameAr: 'الْمُمِيتُ', meaningAr: 'الذي يقبض الأرواح بأجله المحتوم.', reflectionAr: 'اختم لنا بخاتمة السعادة والشهادة عند لقائك.' },
  { index: 63, nameAr: 'الْحَيُّ', meaningAr: 'ذو الحياة الكاملة الأزلية والأبدية التي لا يعتريها فناء.', reflectionAr: 'أحيِ قلوبنا بذكرك وطاعتك واللجوء إليك.' },
  { index: 64, nameAr: 'الْقَيُّومُ', meaningAr: 'القائم بنفسه المقيم لغيره، لا يغفل ولا ينام سبحانه.', reflectionAr: 'برحمتك نستغيث أصلح لنا شأننا كله ولا تكلنا لأنفسنا.' },
  { index: 65, nameAr: 'الْوَاجِدُ', meaningAr: 'الغني التام الذي لا يعوزه شيء ولا يفتقر لأحد.', reflectionAr: 'أغنِ قلوبنا بك عمّن سواك.' },
  { index: 66, nameAr: 'الْمَاجِدُ', meaningAr: 'ذو الشرف الواسع والإحسان المتتابع.', reflectionAr: 'امنحنا من فضلك الواسع وكرمك الجزيل.' },
  { index: 67, nameAr: 'الْوَاحِدُ', meaningAr: 'المنفرد بالألوهية والربوبية والكمال لا شريك له.', reflectionAr: 'اجعل همّنا واحداً وهو رضاك والدار الآخرة.' },
  { index: 68, nameAr: 'الصَّمَدُ', meaningAr: 'المقصود في الحوائج كلها، الذي تصمد إليه الخلائق.', reflectionAr: 'إليك قصدنا ومنك نرجو الفرج والفتح القريب.' },
  { index: 69, nameAr: 'الْقَادِرُ', meaningAr: 'المتمكن من فعل ما يشاء بلا مانع.', reflectionAr: 'قدّر لنا الخير حيث كان ثم رضّنا به.' },
  { index: 70, nameAr: 'الْمُقْتَدِرُ', meaningAr: 'تام القدرة البالغ غاية الإحكام في تدبيره.', reflectionAr: 'يسّر بقدرتك كل عسير وفرّج كل كرب.' },
  { index: 71, nameAr: 'الْمُقَدِّمُ', meaningAr: 'الذي يقدّم من يشاء من خلقه في الفضل والرتبة بحكمة.', reflectionAr: 'قدّمنا اللهم في صفوف الصالحين والسابقين بالخيرات.' },
  { index: 72, nameAr: 'الْمُؤَخِّرُ', meaningAr: 'الذي يؤخر ما يشاء بحكمته البالغة وميزانه العادل.', reflectionAr: 'اغفر لنا ما قدّمنا وما أخّرنا وما أسررنا وما أعلنّا.' },
  { index: 73, nameAr: 'الْأَوَّلُ', meaningAr: 'السابق لكل شيء بلا بداية، فليس قبله شيء.', reflectionAr: 'أنت الأول فليس قبلك شيء — لك البدء ولك المآل.' },
  { index: 74, nameAr: 'الْآخِرُ', meaningAr: 'الباقي بعد فناء كل شيء بلا نهاية.', reflectionAr: 'أنت الآخر فليس بعدك شيء — ارزقنا حسن العاقبة.' },
  { index: 75, nameAr: 'الظَّاهِرُ', meaningAr: 'العالي فوق كل شيء بآياته وبراهينه الساطعة.', reflectionAr: 'أنت الظاهر فليس فوقك شيء — نوّر بصائرنا بآياتك.' },
  { index: 76, nameAr: 'الْبَاطِنُ', meaningAr: 'القريب المحيط بكل خفيّ، فلا شيء دونه.', reflectionAr: 'أنت الباطن فليس دونك شيء — طهّر بواطننا.' },
  { index: 77, nameAr: 'الْوَالِي', meaningAr: 'المالك المتصرف في الكون بتدبير مستمر.', reflectionAr: 'دبّر لنا أمرنا فإننا لا نحسن التدبير.' },
  { index: 78, nameAr: 'الْمُتَعَالِي', meaningAr: 'المرتفع بجلاله عن كل وصف لا يليق بكماله.', reflectionAr: 'سبحانك وتعاليت عما لا يليق بجلالك.' },
  { index: 79, nameAr: 'الْبَرُّ', meaningAr: 'العطوف المحسن على عباده، واسع البر والإحسان.', reflectionAr: 'أعنا اللهم على برّ والدينا والإحسان لخلقك.' },
  { index: 80, nameAr: 'التَّوَّابُ', meaningAr: 'الذي يوفق عباده للتوبة ويفرح بأوبتهم ويقبلها.', reflectionAr: 'تب علينا توبةً نصوحًا تطهر بها قلوبنا.' },
  { index: 81, nameAr: 'الْمُنْتَقِمُ', meaningAr: 'الذي يأخذ الحق للمظلوم من الظالم بعدله.', reflectionAr: 'انصر اللهم المظلومين واكفنا شر كل ذي شر.' },
  { index: 82, nameAr: 'الْعَفُوُّ', meaningAr: 'الذي يمحو السيئات ويتجاوز عن الذنب حتى كأنه لم يكن.', reflectionAr: 'اللهم إنك عفو تحب العفو فاعف عنا.' },
  { index: 83, nameAr: 'الرَّؤُوفُ', meaningAr: 'الشديد الرحمة واللطف والرفق بعباده المؤمنين.', reflectionAr: 'يا رؤوف بالقلوب، أسبغ علينا لطفك في كل أمر.' },
  { index: 84, nameAr: 'مَالِكُ الْمُلْكِ', meaningAr: 'المتصرف المطلق في ملك السماوات والأرض.', reflectionAr: 'تؤتي الملك من تشاء — ارزقنا ملك القناعة والتقوى.' },
  { index: 85, nameAr: 'ذُو الْجَلَالِ وَالْإِكْرَامِ', meaningAr: 'صاحب العظمة التي يُهاب بها والإكرام الذي يُرجى به.', reflectionAr: 'يا ذا الجلال والإكرام أكرِمنا بالجنة والنظر لوجهك.' },
  { index: 86, nameAr: 'الْمُقْسِطُ', meaningAr: 'العادل في حكمه المنتصف للمظلومين.', reflectionAr: 'اجعلنا من المقسطين الذين تحبهم وترضى عنهم.' },
  { index: 87, nameAr: 'الْجَامِعُ', meaningAr: 'الذي يجمع الخلائق يوم القيامة ويجمع القلوب على الحق.', reflectionAr: 'اجمع شملنا على طاعتك واجمعنا بأحبتنا في الفردوس.' },
  { index: 88, nameAr: 'الْغَنِيُّ', meaningAr: 'المستغني بذاته عن جميع خلقه والمعطي بلا حدود.', reflectionAr: 'أغننا بحلالك عن حرامك وبفضلك عمن سواك.' },
  { index: 89, nameAr: 'الْمُغْنِي', meaningAr: 'الذي يغني عباده بفضله ويرفع عنهم الحاجة.', reflectionAr: 'أغننا اللهم بغناك الواسع وكفنا عن سؤال الخلق.' },
  { index: 90, nameAr: 'الْمَانِعُ', meaningAr: 'الذي يمنع السوء والضرر عن أوليائه بحكمته.', reflectionAr: 'اللهم لا مانع لما أعطيت ولا معطي لما منعت.' },
  { index: 91, nameAr: 'الضَّارُّ', meaningAr: 'الذي يقدّر الابتلاء والضرر بحكمة واختبار لا يملكه غيره.', reflectionAr: 'اكشف عنّا كل ضرّ وارزقنا العافية التامة.' },
  { index: 92, nameAr: 'النَّافِعُ', meaningAr: 'الذي يقدّر النفع والخير والبركة لمن يشاء.', reflectionAr: 'انفعنا اللهم وانفع بنا واجعلنا مباركين أينما كنا.' },
  { index: 93, nameAr: 'النُّورُ', meaningAr: 'الهادي بنوره في الظلمات ومنوّر السماوات والأرض وقلوب المؤمنين.', reflectionAr: 'اجعل اللهم في قلوبنا نورًا وفي أبصارنا وأسماعنا نورًا.' },
  { index: 94, nameAr: 'الْهَادِي', meaningAr: 'الذي يهدي القلوب إلى صراطه المستقيم ونور الإيمان.', reflectionAr: 'اهدنا الصراط المستقيم وثبّت قلوبنا على دينك.' },
  { index: 95, nameAr: 'الْبَدِيعُ', meaningAr: 'مبدع السماوات والأرض على غير مثال سابق.', reflectionAr: 'سبحانك يا بديع السماوات والأرض — ألهمنا الإحسان.' },
  { index: 96, nameAr: 'الْبَاقِي', meaningAr: 'الدائم وجوده أبدًا بلا زوال ولا فناء، يفنى كل ما سواه ويبقى وجهه الكريم.', reflectionAr: 'علّق اللهم قلوبنا بالباقيات الصالحات وبما يبقى عندك.' },
  { index: 97, nameAr: 'الْوَارِثُ', meaningAr: 'الباقي بعد فناء الخلق أجمعين، الذي ترجع إليه الأملاك والمواريث كلها.', reflectionAr: 'ربِّ لا تذرني فردًا وأنت خير الوارثين — بارك لنا فيما رزقتنا.' },
  { index: 98, nameAr: 'الرَّشِيدُ', meaningAr: 'المرشد لأوليائه بحكمته البالغة، الذي تصيب أفعاله عين الحكمة والصواب.', reflectionAr: 'هيّئ لنا اللهم من أمرنا رشدًا واجعل عواقب أمورنا إلى خير.' },
  { index: 99, nameAr: 'الصَّبُورُ', meaningAr: 'الذي لا يضطرب ولا يعجل، يمهل عباده برحمة وحكمة.', reflectionAr: 'أفرغ علينا اللهم صبرًا جميلًا وتوفنا مسلمين.' },
];

function svgToDataUrl(svg: string): string {
  // Encode cleanly using encodeURIComponent so SSR + Browser produce exact deterministic SVG data URLs
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

export const PRESET_BACKGROUNDS: PresetBackgroundItem[] = [
  {
    id: 'makkah-dawn',
    titleAr: 'فجر الحرمين',
    subtitleAr: 'نور الفجر البنفسجي المذهّب مع أقواس ومآذن',
    recommendedDim: 0.14,
    dataUrl: svgToDataUrl(`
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
    titleAr: 'ليالي المسجد النبوي',
    subtitleAr: 'زمرد هادئ وهلال ذهبي تحت سماء السكينة',
    recommendedDim: 0.12,
    dataUrl: svgToDataUrl(`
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
    titleAr: 'غروب القصور الأندلسية',
    subtitleAr: 'دفء العنبر والعقيق مع هندسة إسلامية متناغمة',
    recommendedDim: 0.16,
    dataUrl: svgToDataUrl(`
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
    titleAr: 'سماء التهجد والسديم',
    subtitleAr: 'نيلي عميق مع هالة شفقية روحانية',
    recommendedDim: 0.1,
    dataUrl: svgToDataUrl(`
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

import type { AppLocale } from '@/data/translations';

const SUNNAH_I18N: Record<
  string,
  {
    fr: { title: string; virtue: string; timeHint: string };
    en: { title: string; virtue: string; timeHint: string };
  }
> = {
  'fajr-sunnah': {
    fr: { title: '2 Rak‘at de Souna du Fajr', virtue: 'Meilleures que ce bas monde et ce qu’il renferme.', timeHint: 'Avant Fajr' },
    en: { title: '2 Sunnah Rak‘ahs of Fajr', virtue: 'Better than the entire world and whatever it contains.', timeHint: 'Before Fajr' },
  },
  'sabah-athkar': {
    fr: { title: 'Invocations du matin (Athkar)', virtue: 'Bouclier du croyant et sérénité jusqu’au soir.', timeHint: 'Après Fajr' },
    en: { title: 'Morning Athkar', virtue: 'Shield and heart tranquility until evening.', timeHint: 'After Fajr' },
  },
  'duha-prayer': {
    fr: { title: 'Prière de Douha (Al-Awwâbîn)', virtue: 'Équivaut à 360 aumônes pour chaque articulation.', timeHint: 'Matinée' },
    en: { title: 'Salat al-Duha', virtue: 'Fulfils charity on behalf of all 360 joints.', timeHint: 'Forenoon' },
  },
  'rawatib-12': {
    fr: { title: '12 Rak‘at Rawâtib', virtue: 'Une demeure construite au Paradis pour qui y veille.', timeHint: 'Toute la journée' },
    en: { title: '12 Sunnah Rawatib Rak‘ahs', virtue: 'A house built in Paradise for whoever observes them daily.', timeHint: 'All Day' },
  },
  'quran-wird': {
    fr: { title: 'Lecture quotidienne méditée (Wird)', virtue: 'Une lecture régulière illumine et bénit le temps.', timeHint: 'Tout moment' },
    en: { title: 'Daily Reflective Quran Wird', virtue: 'Consistent reflection revives the heart and blesses time.', timeHint: 'Anytime' },
  },
  'masa-athkar': {
    fr: { title: 'Invocations du soir', virtue: 'Paix intérieure face aux épreuves et inquiétudes.', timeHint: 'Après Asr' },
    en: { title: 'Evening Athkar', virtue: 'Serenity and sanctuary for the heart at nightfall.', timeHint: 'After Asr' },
  },
  'witr-qiyam': {
    fr: { title: 'Prière nocturne (Tahajjoud & Witr)', virtue: 'Honneur du croyant au dernier tiers de la nuit.', timeHint: 'Dernier tiers' },
    en: { title: 'Tahajjud & Witr Prayer', virtue: 'Honor of the believer in the tranquil Last Third of night.', timeHint: 'Before Fajr' },
  },
  'daily-charity': {
    fr: { title: 'Aumône ou bonne parole (Sadaqah)', virtue: 'Apaise l’âme, purifie les biens et réjouit autrui.', timeHint: 'Toute la journée' },
    en: { title: 'Daily Charity or Kindness', virtue: 'Purifies wealth and brings comfort to another soul.', timeHint: 'All Day' },
  },
};

const ASMA_I18N: Record<
  number,
  { translit: string; fr: { meaning: string; reflection: string }; en: { meaning: string; reflection: string } }
> = {
  1: { translit: 'Allâh', fr: { meaning: 'Le Seul Dieu véritable digne d’adoration, réunissant toute perfection et majesté.', reflection: 'Ô Allah, emplis nos cœurs de Ton amour, de Ta révérence et de la sérénité de Ton souvenir.' }, en: { meaning: 'The One True God worthy of all worship, encompassing every perfection and majesty.', reflection: 'O Allah, fill our hearts with Your love, awe, and the tranquility of remembering You.' } },
  2: { translit: 'Ar-Rahmân', fr: { meaning: 'Le Tout Miséricordieux envers toute la création.', reflection: 'Enveloppe-nous, Seigneur, de Ta miséricorde infinie.' }, en: { meaning: 'The Entirely Merciful to all creation.', reflection: 'O Allah, encompass us in Your boundless mercy.' } },
  3: { translit: 'Ar-Rahîm', fr: { meaning: 'Le Très Miséricordieux envers les croyants.', reflection: 'Accorde-nous une miséricorde qui guide et apaise nos cœurs.' }, en: { meaning: 'The Especially Merciful to the believers.', reflection: 'Bestow mercy that guides and unites our hearts.' } },
  4: { translit: 'Al-Malik', fr: { meaning: 'Le Souverain absolu de l’univers.', reflection: 'Accorde-nous la sérénité face à Ton décret souverain.' }, en: { meaning: 'The Absolute Sovereign King.', reflection: 'Grant us contentment with Your wise sovereignty.' } },
  5: { translit: 'Al-Qouddoûs', fr: { meaning: 'Le Très Saint, exempt de toute imperfection.', reflection: 'Purifie nos cœurs et nos intentions pour Toi seul.' }, en: { meaning: 'The Most Sacred and Pure.', reflection: 'Purify our hearts from every blemish.' } },
  6: { translit: 'As-Salâm', fr: { meaning: 'La Source de toute Paix et perfection.', reflection: 'Ô Allah, Tu es la Paix, accorde-nous la paix véritable.' }, en: { meaning: 'The Source of Peace and Perfection.', reflection: 'O Allah, You are Peace; greet us with peace.' } },
  7: { translit: 'Al-Mou’min', fr: { meaning: 'Le Garant de la sécurité et de la foi.', reflection: 'Apaise nos craintes et accorde paix à nos foyers.' }, en: { meaning: 'The Granter of Security.', reflection: 'Calm our fears and fill our homes with peace.' } },
  8: { translit: 'Al-Mouhaymin', fr: { meaning: 'Le Gardien suprême qui veille sur toute chose.', reflection: 'Aide-nous à T’adorer avec conscience en secret et en public.' }, en: { meaning: 'The Ever-Watchful Guardian.', reflection: 'Grant us mindfulness of You in private and public.' } },
  9: { translit: 'Al-‘Azîz', fr: { meaning: 'Le Tout-Puissant et Invincible.', reflection: 'Honore-nous par Ton obéissance et préserve notre dignité.' }, en: { meaning: 'The Almighty, Invincible.', reflection: 'Honor us through obedience to You.' } },
  10: { translit: 'Al-Jabbâr', fr: { meaning: 'Celui qui panse les cœurs brisés.', reflection: 'Panse nos cœurs d’une consolation merveilleuse.' }, en: { meaning: 'The Restorer of Broken Hearts.', reflection: 'Mend our hearts with wondrous healing.' } },
  11: { translit: 'Al-Moutakabbir', fr: { meaning: 'Le Suprême en grandeur et majesté.', reflection: 'Accorde-nous l’humilité véritable devant Ta grandeur.' }, en: { meaning: 'The Supreme in Majesty.', reflection: 'Purify our hearts from pride and grant humility.' } },
  12: { translit: 'Al-Khâliq', fr: { meaning: 'Le Créateur de toute existence à partir du néant.', reflection: 'Tu as embelli notre création, embellis aussi notre caractère.' }, en: { meaning: 'The Creator of all existence.', reflection: 'Just as You perfected our form, perfect our character.' } },
  13: { translit: 'Al-Bâri’', fr: { meaning: 'Le Producteur harmonieux des créatures.', reflection: 'Louange à Toi pour la perfection de Ta création.' }, en: { meaning: 'The Originator of Creation.', reflection: 'All praise to You for Your wondrous creation.' } },
  14: { translit: 'Al-Mousawwir', fr: { meaning: 'Le Façonneur qui donne forme avec sagesse.', reflection: 'Embellis nos actes, nos paroles et nos cœurs.' }, en: { meaning: 'The Fashioner of Forms.', reflection: 'Beautify our deeds, thoughts, and hearts.' } },
  15: { translit: 'Al-Ghaffâr', fr: { meaning: 'Le Grand Pardonneur qui pardonne sans cesse.', reflection: 'Pardonne-nous, à nos parents et à tous les croyants.' }, en: { meaning: 'The Repeatedly Forgiving.', reflection: 'Forgive us, our parents, and all believers.' } },
  16: { translit: 'Al-Qahhâr', fr: { meaning: 'Le Dominateur suprême devant qui tout s’incline.', reflection: 'Aide-nous à maîtriser nos passions pour Te plaire.' }, en: { meaning: 'The All-Prevailing Subduer.', reflection: 'Help us overcome our lower desires in devotion.' } },
  17: { translit: 'Al-Wahhâb', fr: { meaning: 'Le Donateur généreux sans contrepartie.', reflection: 'Ne laisse pas nos cœurs dévier et accorde-nous Ta miséricorde.' }, en: { meaning: 'The Supreme Bestower.', reflection: 'Bestow upon us mercy from Yourself, O Bestower.' } },
  18: { translit: 'Ar-Razzâq', fr: { meaning: 'Le Pourvoyeur de toute subsistance matérielle et spirituelle.', reflection: 'Accorde-nous une subsistance licite, bénie et la sérénité.' }, en: { meaning: 'The Sustainer and Provider.', reflection: 'Grant us pure, blessed provision and contentment.' } },
  19: { translit: 'Al-Fattâh', fr: { meaning: 'Celui qui ouvre les portes du bien et du secours.', reflection: 'Ouvre devant nous les portes de Ta grâce et réussite.' }, en: { meaning: 'The Opener of every closed door of mercy.', reflection: 'Open for us doors of Your mercy and guidance.' } },
  20: { translit: 'Al-‘Alîm', fr: { meaning: 'L’Omniscient qui connaît le visible et l’invisible.', reflection: 'Enseigne-nous ce qui nous est utile et augmente notre savoir.' }, en: { meaning: 'The All-Knowing.', reflection: 'Teach us what benefits us and increase us in knowledge.' } },
  21: { translit: 'Al-Qâbid', fr: { meaning: 'Celui qui retient avec sagesse et mesure.', reflection: 'Accorde-nous constance et confiance dans les épreuves.' }, en: { meaning: 'The Withholder in Wisdom.', reflection: 'Grant us steadfastness and trust in times of trial.' } },
  22: { translit: 'Al-Bâsit', fr: { meaning: 'Celui qui étend la subsistance et la sérénité.', reflection: 'Élargis nos poitrines et bénis notre subsistance.' }, en: { meaning: 'The Expander of Provision.', reflection: 'Expand our hearts and bless our sustenance.' } },
  23: { translit: 'Al-Khâfid', fr: { meaning: 'Celui qui abaisse les injustes par Sa justice.', reflection: 'Préserve-nous de toute injustice envers autrui.' }, en: { meaning: 'The Abaser of Tyranny.', reflection: 'Protect us from ever committing injustice.' } },
  24: { translit: 'Ar-Râfi‘', fr: { meaning: 'Celui qui élève les croyants et les gens du Coran.', reflection: 'Élève nos degrés par le Coran et la piété.' }, en: { meaning: 'The Exalter of Ranks.', reflection: 'Elevate our ranks through the Quran and righteousness.' } },
  25: { translit: 'Al-Mou‘izz', fr: { meaning: 'Celui qui confère honneur et noblesse.', reflection: 'Accorde dignité et élévation aux gens du bien.' }, en: { meaning: 'The Bestower of Honor.', reflection: 'Grant dignity and strength to people of goodness.' } },
  26: { translit: 'Al-Moudhill', fr: { meaning: 'Celui qui humilie l’orgueil et l’oppression.', reflection: 'Protège-nous de l’humiliation de la désobéissance.' }, en: { meaning: 'The Humiliator of Arrogance.', reflection: 'Shield us from the disgrace of disobedience.' } },
  27: { translit: 'As-Samî‘', fr: { meaning: 'L’Audient qui saisit tout murmure nocturne.', reflection: 'Tu entends la prière — agrée nos invocations à l’aube.' }, en: { meaning: 'The All-Hearing.', reflection: 'Hear our quiet whispers in the stillness of night.' } },
  28: { translit: 'Al-Basîr', fr: { meaning: 'Celui qui voit même la larme secrète.', reflection: 'Éclaire notre conscience et purifie nos intentions.' }, en: { meaning: 'The All-Seeing.', reflection: 'Grant us insight and purify our inner intentions.' } },
  29: { translit: 'Al-Hakam', fr: { meaning: 'L’Arbitre suprême au jugement irrévocable.', reflection: 'Nous agréons Ton jugement avec foi et apaisement.' }, en: { meaning: 'The Impartial Judge.', reflection: 'We accept Your decree with trust and serenity.' } },
  30: { translit: 'Al-‘Adl', fr: { meaning: 'Le Parfaitement Juste.', reflection: 'Guide-nous vers l’équité dans chaque parole et acte.' }, en: { meaning: 'The Utterly Just.', reflection: 'Guide us to fairness in every word and deed.' } },
  31: { translit: 'Al-Latîf', fr: { meaning: 'Le Subtil et Bienveillant dans l’imperceptible.', reflection: 'Sois bienveillant envers nous dans chaque épreuve.' }, en: { meaning: 'The Subtle One, infinitely gentle.', reflection: 'Be gentle with us in easing every difficulty.' } },
  32: { translit: 'Al-Khabîr', fr: { meaning: 'Le Parfaitement Informé des réalités subtiles.', reflection: 'Réforme nos secrets intérieurs que Tu connais parfaitement.' }, en: { meaning: 'The All-Aware.', reflection: 'Purify our hidden thoughts which You fully know.' } },
  33: { translit: 'Al-Halîm', fr: { meaning: 'L’Indulgent qui laisse temps au repentir.', reflection: 'Traite-nous par Ton indulgence et couvre nos fautes.' }, en: { meaning: 'The Forbearing.', reflection: 'Treat us with Your gentleness and pardon our slips.' } },
  34: { translit: 'Al-‘Adhîm', fr: { meaning: 'L’Immense en gloire et perfection.', reflection: 'SoubhânAllâhi wa bihamdihi, SoubhânAllâhi l-‘Adhîm.' }, en: { meaning: 'The Magnificent.', reflection: 'Glory be to Allah the Magnificent and praise be to Him.' } },
  35: { translit: 'Al-Ghafoûr', fr: { meaning: 'Celui qui pardonne et couvre les fautes.', reflection: 'Pardonne-nous tous nos manquements, petits et grands.' }, en: { meaning: 'The All-Forgiving.', reflection: 'Forgive all our shortcomings, subtle and evident.' } },
  36: { translit: 'Ach-Chakoûr', fr: { meaning: 'Le Très Reconnaissant qui multiplie les actes sincères.', reflection: 'Accepte nos modestes efforts par Ta grande générosité.' }, en: { meaning: 'The Most Appreciative.', reflection: 'Accept and multiply our small sincere deeds.' } },
  37: { translit: 'Al-‘Aliyy', fr: { meaning: 'Le Très-Haut au-dessus de toute création.', reflection: 'Élève nos aspirations vers les nobles objectifs.' }, en: { meaning: 'The Most High.', reflection: 'Raise our ambitions toward what pleases You.' } },
  38: { translit: 'Al-Kabîr', fr: { meaning: 'Le Très Grand au-delà de toute mesure.', reflection: 'Allâhou Akbar kabîran wal-hamdou lillâhi kathîran.' }, en: { meaning: 'The Most Great.', reflection: 'Allah is Greatest beyond compare, abundant praise to Him.' } },
  39: { translit: 'Al-Hafîdh', fr: { meaning: 'Le Préservateur de toute chose.', reflection: 'Protège-nous ainsi que nos familles par Ta sauvegarde.' }, en: { meaning: 'The Preserver.', reflection: 'Guard us and our loved ones under Your protection.' } },
  40: { translit: 'Al-Mouqît', fr: { meaning: 'Le Nourricier qui pourvoit à chaque être.', reflection: 'Bénis notre nourriture, notre force et notre santé.' }, en: { meaning: 'The Sustainer and Maintainer.', reflection: 'Bless our nourishment, vitality, and well-being.' } },
  41: { translit: 'Al-Hasîb', fr: { meaning: 'Celui qui suffit pleinement au serviteur confiant.', reflection: 'Allah nous suffit, Il est notre meilleur protecteur.' }, en: { meaning: 'The Reckoner Who Suffices.', reflection: 'Sufficient for us is Allah in all our affairs.' } },
  42: { translit: 'Al-Jalîl', fr: { meaning: 'Le Majestueux paré de toute gloire.', reflection: 'Emplis nos cœurs de révérence envers Tes signes.' }, en: { meaning: 'The Majestic.', reflection: 'Fill our hearts with awe and reverence for You.' } },
  43: { translit: 'Al-Karîm', fr: { meaning: 'Le Très Généreux dont les dons sont sans limites.', reflection: 'Comble-nous de pardon et de bien-être ici-bas et au-delà.' }, en: { meaning: 'The Most Generous.', reflection: 'Honor us with pardon, wellness, and acceptance.' } },
  44: { translit: 'Ar-Raqîb', fr: { meaning: 'Le Vigilant qui ne néglige rien.', reflection: 'Accorde-nous l’Ihsân : T’adorer comme si nous Te voyions.' }, en: { meaning: 'The Watchful Observer.', reflection: 'Bless us with Ihsan — worshiping as if we see You.' } },
  45: { translit: 'Al-Moujîb', fr: { meaning: 'Celui qui exauce l’appel de l’éprouvé.', reflection: 'Accorde-nous une réponse apaisante digne de Ta grâce.' }, en: { meaning: 'The Responsive Answerer.', reflection: 'Answer us with comfort worthy of Your generosity.' } },
  46: { translit: 'Al-Wâsi‘', fr: { meaning: 'L’Immense dont la grâce englobe toute chose.', reflection: 'Élargis nos poitrines, notre subsistance et notre Paradis.' }, en: { meaning: 'The All-Encompassing.', reflection: 'Expand our chests, sustenance, and share in Paradise.' } },
  47: { translit: 'Al-Hakîm', fr: { meaning: 'Le Parfaitement Sage en toute chose.', reflection: 'Accorde-nous discernement et acceptation sereine.' }, en: { meaning: 'The All-Wise.', reflection: 'Bless us with wisdom and serene trust in Your plan.' } },
  48: { translit: 'Al-Wadoûd', fr: { meaning: 'Le Tout Aimant et digne d’amour.', reflection: 'Nourris nos cœurs de Ton amour et de ce qui mène à Toi.' }, en: { meaning: 'The Most Loving.', reflection: 'Grant us Your love and love for every deed nearing You.' } },
  49: { translit: 'Al-Majîd', fr: { meaning: 'Le Glorieux, noble et infiniment généreux.', reflection: 'Honore-nous par la noblesse de la foi.' }, en: { meaning: 'The Most Glorious.', reflection: 'Honor us with the nobility of sincere faith.' } },
  50: { translit: 'Al-Bâ‘ith', fr: { meaning: 'Celui qui ressuscite et envoie les messagers.', reflection: 'Ressuscite-nous en sécurité au Jour du Rassemblement.' }, en: { meaning: 'The Resurrector.', reflection: 'Raise us in peace and security on the Day of Rising.' } },
  51: { translit: 'Ach-Chahîd', fr: { meaning: 'Le Témoin universel de tout événement.', reflection: 'Sois témoin de notre amour sincère pour Toi.' }, en: { meaning: 'The Universal Witness.', reflection: 'Bear witness to our sincere love and devotion to You.' } },
  52: { translit: 'Al-Haqq', fr: { meaning: 'La Vérité absolue dont la promesse est vraie.', reflection: 'Montre-nous le vrai et aide-nous à le suivre.' }, en: { meaning: 'The Absolute Truth.', reflection: 'Show us truth as truth and grant us strength to follow it.' } },
  53: { translit: 'Al-Wakîl', fr: { meaning: 'Le Gérant fiable à qui l’on s’en remet totalement.', reflection: 'Nous Te confions nos affaires avec belle espérance.' }, en: { meaning: 'The Disposer of Affairs.', reflection: 'We entrust every matter to Your wise care.' } },
  54: { translit: 'Al-Qawiyy', fr: { meaning: 'Le Fort dont la puissance est sans limite.', reflection: 'Fortifie notre faiblesse dans Ton adoration.' }, en: { meaning: 'The All-Strong.', reflection: 'Strengthen our weakness in remembering and obeying You.' } },
  55: { translit: 'Al-Matîn', fr: { meaning: 'Le Très Ferme et Inébranlable.', reflection: 'Affermis notre certitude d’une foi inébranlable.' }, en: { meaning: 'The Steadfast and Firm.', reflection: 'Anchor our hearts with unshakable certainty.' } },
  56: { translit: 'Al-Waliyy', fr: { meaning: 'L’Allié protecteur des croyants.', reflection: 'Sois notre Allié, Protecteur et Guide en chaque instant.' }, en: { meaning: 'The Protecting Friend.', reflection: 'Take charge of our affairs as our Protector and Ally.' } },
  57: { translit: 'Al-Hamîd', fr: { meaning: 'Le Digne de toute louange en toute circonstance.', reflection: 'À Toi toute louange dans l’aisance comme dans l’épreuve.' }, en: { meaning: 'The Praiseworthy.', reflection: 'All praise belongs to You in every condition.' } },
  58: { translit: 'Al-Mouhsî', fr: { meaning: 'Celui qui dénombre toute chose avec exactitude.', reflection: 'Multiplie nos bonnes actions et efface nos manquements.' }, en: { meaning: 'The Accounter of All.', reflection: 'Multiply our good deeds and pardon our flaws.' } },
  59: { translit: 'Al-Moubdi’', fr: { meaning: 'L’Initiateur de toute création.', reflection: 'Accorde-nous des commencements bénis chaque matin.' }, en: { meaning: 'The Originator.', reflection: 'Grant us blessed beginnings in every new day.' } },
  60: { translit: 'Al-Mou‘îd', fr: { meaning: 'Celui qui restaure et renouvelle la création.', reflection: 'Fais-nous revivre les saisons bénies en paix et santé.' }, en: { meaning: 'The Restorer.', reflection: 'Return blessed seasons to us in wellness and grace.' } },
  61: { translit: 'Al-Mouhyî', fr: { meaning: 'Celui qui donne vie aux corps et aux cœurs.', reflection: 'Vivifie nos cœurs par le Coran et Ton souvenir.' }, en: { meaning: 'The Giver of Life.', reflection: 'Revive our hearts through the Quran and remembrance.' } },
  62: { translit: 'Al-Moumît', fr: { meaning: 'Celui qui décrète le terme de toute vie.', reflection: 'Accorde-nous une belle fin et la rencontre heureuse.' }, en: { meaning: 'The Bringer of Death.', reflection: 'Grant us a righteous ending and joyful meeting with You.' } },
  63: { translit: 'Al-Hayy', fr: { meaning: 'Le Vivant éternel.', reflection: 'Vivifie nos cœurs par Ton souvenir et Ta lumière.' }, en: { meaning: 'The Ever-Living.', reflection: 'Bring our hearts to life through remembrance of You.' } },
  64: { translit: 'Al-Qayyoûm', fr: { meaning: 'L’Immuable qui soutient tout l’univers.', reflection: 'Par Ta miséricorde nous implorons secours — réforme notre état.' }, en: { meaning: 'The Sustainer of All Existence.', reflection: 'Rectify all our affairs and never leave us to ourselves.' } },
  65: { translit: 'Al-Wâjid', fr: { meaning: 'L’Opulent qui possède tout sans manque.', reflection: 'Rends nos cœurs riches par Toi seul.' }, en: { meaning: 'The Perceiver, Self-Sufficient.', reflection: 'Enrich our hearts with contentment in You alone.' } },
  66: { translit: 'Al-Mâjid', fr: { meaning: 'Le Noble à la générosité immense.', reflection: 'Comble-nous de Ta bonté et de Ta grâce.' }, en: { meaning: 'The Illustrious.', reflection: 'Shower us with Your vast generosity and nobility.' } },
  67: { translit: 'Al-Wâhid', fr: { meaning: 'L’Unique sans associé ni égal.', reflection: 'Unifie nos soucis autour de Ta satisfaction.' }, en: { meaning: 'The One.', reflection: 'Unite our purpose around seeking Your pleasure.' } },
  68: { translit: 'As-Samad', fr: { meaning: 'Le Refuge absolu vers qui tous se tournent.', reflection: 'Vers Toi seul nous tendons — accorde délivrance et paix.' }, en: { meaning: 'The Eternal Refuge.', reflection: 'To You alone we turn for swift relief and light.' } },
  69: { translit: 'Al-Qâdir', fr: { meaning: 'Le Capable de toute chose.', reflection: 'Décrète-nous le bien où qu’il soit et satisfais-nous-en.' }, en: { meaning: 'The All-Capable.', reflection: 'Decree good for us wherever it lies and make us pleased.' } },
  70: { translit: 'Al-Mouqtadir', fr: { meaning: 'Le Tout-Puissant dans l’exécution parfaite.', reflection: 'Facilite par Ta puissance toute difficulté.' }, en: { meaning: 'The Omnipotent Determiner.', reflection: 'Ease every hardship by Your limitless capability.' } },
  71: { translit: 'Al-Mouqaddim', fr: { meaning: 'Celui qui avance qui Il veut par sagesse.', reflection: 'Place-nous parmi les devanciers dans le bien.' }, en: { meaning: 'The Expediter.', reflection: 'Place us among those foremost in righteous deeds.' } },
  72: { translit: 'Al-Mou’akhkhir', fr: { meaning: 'Celui qui retarde toute chose selon Sa sagesse.', reflection: 'Pardonne nos fautes passées et futures.' }, en: { meaning: 'The Delayer in Wisdom.', reflection: 'Forgive what we have sent forth and left behind.' } },
  73: { translit: 'Al-Awwal', fr: { meaning: 'Le Premier sans commencement.', reflection: 'Rien ne Te précède ; à Toi tout commencement.' }, en: { meaning: 'The First.', reflection: 'Nothing precedes You; to You belongs every beginning.' } },
  74: { translit: 'Al-Âkhir', fr: { meaning: 'Le Dernier, Éternel après toute chose.', reflection: 'Accorde-nous la meilleure issue dans les deux mondes.' }, en: { meaning: 'The Last.', reflection: 'Nothing remains after You; grant us a noble outcome.' } },
  75: { translit: 'Adh-Dhâhir', fr: { meaning: 'L’Apparent par Ses signes manifestes et Sa transcendance.', reflection: 'Illumine notre discernement par Tes signes.' }, en: { meaning: 'The Manifest.', reflection: 'Illuminate our insight through Your radiant signs.' } },
  76: { translit: 'Al-Bâtin', fr: { meaning: 'Le Caché, plus proche que tout secret.', reflection: 'Purifie notre être intérieur autant que nos actes.' }, en: { meaning: 'The Hidden, Ever-Intimate.', reflection: 'Purify our inner selves as well as our outward deeds.' } },
  77: { translit: 'Al-Wâlî', fr: { meaning: 'Le Gouverneur bienveillant de l’univers.', reflection: 'Gère nos affaires car Tu es le meilleur Gestionnaire.' }, en: { meaning: 'The Sole Governor.', reflection: 'Manage all our affairs with Your perfect care.' } },
  78: { translit: 'Al-Mouta‘âlî', fr: { meaning: 'Le Suprêmement Élevé au-dessus de toute comparaison.', reflection: 'Gloire à Toi, infiniment au-dessus de toute limite.' }, en: { meaning: 'The Most Exalted.', reflection: 'Exalted are You far beyond every limitation.' } },
  79: { translit: 'Al-Barr', fr: { meaning: 'La Source de toute bonté et piété.', reflection: 'Aide-nous à honorer nos parents et répandre le bien.' }, en: { meaning: 'The Source of All Goodness.', reflection: 'Help us honor parents and excel in kindness.' } },
  80: { translit: 'At-Tawwâb', fr: { meaning: 'Celui qui accueille avec joie le repentir.', reflection: 'Accorde-nous un repentir sincère qui purifie l’âme.' }, en: { meaning: 'The Accepter of Repentance.', reflection: 'Accept from us sincere, purifying repentance.' } },
  81: { translit: 'Al-Mountaqim', fr: { meaning: 'Le Justicier qui défend l’opprimé.', reflection: 'Secours les opprimés et protège-nous de tout mal.' }, en: { meaning: 'The Avenger of the Oppressed.', reflection: 'Vindicate the oppressed and shield us from harm.' } },
  82: { translit: 'Al-‘Afouww', fr: { meaning: 'L’Effaceur des péchés qui pardonne pleinement.', reflection: 'Ô Allah, Tu aimes pardonner ; efface nos fautes.' }, en: { meaning: 'The Pardoner Who Erases Sins.', reflection: 'O Allah, You love to pardon, so pardon us.' } },
  83: { translit: 'Ar-Ra’oûf', fr: { meaning: 'Le Compatissant à la tendresse immense.', reflection: 'Enveloppe chaque étape de notre vie de Ta douceur.' }, en: { meaning: 'The Most Compassionate.', reflection: 'Pour Your tender compassion over all our affairs.' } },
  84: { translit: 'Mâlik al-Moulk', fr: { meaning: 'Le Possesseur absolu de la Royauté.', reflection: 'Accorde-nous la richesse de la piété et du contentement.' }, en: { meaning: 'Owner of All Sovereignty.', reflection: 'Grant us the true kingdom of contentment and Taqwa.' } },
  85: { translit: 'Dhou l-Jalâli wal-Ikrâm', fr: { meaning: 'Le Détenteur de Majesté et de Générosité.', reflection: 'Honore-nous du Paradis et de Ta satisfaction.' }, en: { meaning: 'Lord of Majesty and Bounty.', reflection: 'Honor us with Paradise and Your eternal pleasure.' } },
  86: { translit: 'Al-Mouqsit', fr: { meaning: 'L’Équitable qui rend justice à chacun.', reflection: 'Fais de nous des personnes justes que Tu aimes.' }, en: { meaning: 'The Equitable.', reflection: 'Make us among the fair and just whom You love.' } },
  87: { translit: 'Al-Jâmi‘', fr: { meaning: 'Le Rassembleur des cœurs et des créatures.', reflection: 'Unis nos familles dans le bien et rassemble-nous au Paradis.' }, en: { meaning: 'The Gatherer.', reflection: 'Unite our loved ones in goodness and gather us in Jannah.' } },
  88: { translit: 'Al-Ghaniyy', fr: { meaning: 'Le Suffisant à Soi-même, Riche sans limite.', reflection: 'Suffis-nous par le licite plutôt que l’illicite.' }, en: { meaning: 'The Self-Sufficient.', reflection: 'Enrich us with what is lawful by Your grace alone.' } },
  89: { translit: 'Al-Moughnî', fr: { meaning: 'Celui qui enrichit et comble Ses serviteurs.', reflection: 'Comble-nous par Ta grâce afin de ne dépendre que de Toi.' }, en: { meaning: 'The Enricher.', reflection: 'Enrich us by Your bounty so we depend on none but You.' } },
  90: { translit: 'Al-Mâni‘', fr: { meaning: 'Le Protecteur qui empêche le mal d’atteindre Ses élus.', reflection: 'Nul ne peut retenir ce que Tu donnes ni donner ce que Tu retiens.' }, en: { meaning: 'The Preventer of Harm.', reflection: 'None can withhold what You grant or grant what You withhold.' } },
  91: { translit: 'Ad-Dârr', fr: { meaning: 'Celui qui seul décrète l’épreuve avec sagesse.', reflection: 'Éloigne de nous tout mal et accorde-nous pleine santé.' }, en: { meaning: 'The Decrier of Trials in Wisdom.', reflection: 'Remove every affliction and grant us lasting wellness.' } },
  92: { translit: 'An-Nâfi‘', fr: { meaning: 'La Source de tout bienfait et profit.', reflection: 'Rends-nous utiles et bénis où que nous soyons.' }, en: { meaning: 'The Benefactor.', reflection: 'Make us sources of benefit and blessing wherever we go.' } },
  93: { translit: 'An-Noûr', fr: { meaning: 'La Lumière des cieux, de la terre et des cœurs.', reflection: 'Place la lumière dans nos cœurs, regards et pas.' }, en: { meaning: 'The Light of the Heavens and Earth.', reflection: 'Place light within our hearts, sight, and path.' } },
  94: { translit: 'Al-Hâdî', fr: { meaning: 'Le Guide vers la droiture et la foi.', reflection: 'Guide-nous vers le droit chemin et affermis nos cœurs.' }, en: { meaning: 'The Guide.', reflection: 'Guide us to the straight path and keep us steadfast.' } },
  95: { translit: 'Al-Badî‘', fr: { meaning: 'Le Créateur incomparable des cieux et de la terre.', reflection: 'Inspire-nous l’excellence et la beauté dans nos œuvres.' }, en: { meaning: 'The Incomparable Originator.', reflection: 'Inspire us with excellence and beauty in all deeds.' } },
  96: { translit: 'Al-Bâqî', fr: { meaning: 'L’Éternel qui demeure à jamais sans jamais disparaître.', reflection: 'Attache nos cœurs aux œuvres durables auprès de Toi.' }, en: { meaning: 'The Everlasting', reflection: 'Attach our hearts to everlasting righteous deeds with You.' } },
  97: { translit: 'Al-Wârith', fr: { meaning: 'L’Héritier suprême à qui revient toute la création après sa fin.', reflection: 'Bénis ce que Tu nous as confié et guide nos pas vers Ton agréement.' }, en: { meaning: 'The Eternal Inheritor', reflection: 'Bless all that You entrust to us until all returns to You.' } },
  98: { translit: 'Ar-Rachîd', fr: { meaning: 'Le Guide suprême vers la rectitude et la sagesse parfaite.', reflection: 'Accorde-nous la droiture et la justesse dans toutes nos décisions.' }, en: { meaning: 'The Guide to Right Conduct', reflection: 'Grant us wisdom, clarity, and rectitude in every decision.' } },
  99: { translit: 'As-Saboûr', fr: { meaning: 'Le Patient qui ne précipite rien.', reflection: 'Déverse sur nos âmes une belle et noble patience.' }, en: { meaning: 'The Patient.', reflection: 'Pour beautiful patience upon our hearts.' } },
};

const PRESET_BG_I18N: Record<string, { fr: { title: string; subtitle: string }; en: { title: string; subtitle: string } }> = {
  'makkah-dawn': {
    fr: { title: 'Aube des deux Sanctuaires', subtitle: 'Aurore dorée-violette avec coupoles et minarets' },
    en: { title: 'Haramain Dawn Horizon', subtitle: 'Violet-gold dawn sky over sacred arches & minarets' },
  },
  'madinah-night': {
    fr: { title: 'Nuits de Médine', subtitle: 'Émeraude paisible et croissant doré sous la nuit' },
    en: { title: 'Madinah Nights', subtitle: 'Serene emerald glow & golden crescent twilight' },
  },
  'andalus-sunset': {
    fr: { title: 'Crépuscule d’Andalousie', subtitle: 'Chaleur d’ambre et géométrie islamique harmonieuse' },
    en: { title: 'Andalusian Sunset', subtitle: 'Warm amber sunset with sacred geometric harmony' },
  },
  'emerald-qadr': {
    fr: { title: 'Ciel du Tahajjoud', subtitle: 'Indigo profond et aurore émeraude spirituelle' },
    en: { title: 'Tahajjud Nebula', subtitle: 'Deep cosmic indigo & emerald auroral glow' },
  },
};

export function getLocalizedSunnah(item: DailySunnahItem, locale: AppLocale) {
  if (locale === 'ar') return { title: item.titleAr, virtue: item.virtueAr, timeHint: item.timeHintAr };
  const key: 'fr' | 'en' = locale === 'fr' ? 'fr' : 'en';
  return SUNNAH_I18N[item.id]?.[key] ?? { title: item.titleAr, virtue: item.virtueAr, timeHint: item.timeHintAr };
}

export function getLocalizedAsma(item: AsmaEntry, locale: AppLocale) {
  const entry = ASMA_I18N[item.index];
  if (locale === 'ar' || !entry) {
    return {
      name: item.nameAr,
      translit: entry?.translit || '',
      meaning: item.meaningAr,
      reflection: item.reflectionAr,
    };
  }
  const key: 'fr' | 'en' = locale === 'fr' ? 'fr' : 'en';
  return {
    name: item.nameAr,
    translit: entry.translit,
    meaning: entry[key].meaning,
    reflection: entry[key].reflection,
  };
}

export function getLocalizedPresetBg(item: PresetBackgroundItem, locale: AppLocale) {
  if (locale === 'ar') return { title: item.titleAr, subtitle: item.subtitleAr };
  const key: 'fr' | 'en' = locale === 'fr' ? 'fr' : 'en';
  return PRESET_BG_I18N[item.id]?.[key] ?? { title: item.titleAr, subtitle: item.subtitleAr };
}
