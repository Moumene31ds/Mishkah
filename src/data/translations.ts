import {
  APP_LOCALES_META,
  EXTRA_UI_STRINGS,
  isRtlLocale,
  isSupportedLocale,
  pickLocaleText,
  type AppLocaleMeta,
} from '@/data/translationsExtra';

export type AppLocale = 'ar' | 'fr' | 'en' | 'tr' | 'id' | 'ur';
export { APP_LOCALES_META, isRtlLocale, isSupportedLocale, pickLocaleText };
export type { AppLocaleMeta };

export interface UIStrings {
  metaTitle: string;
  brandName: string;
  brandSubtitle: string;
  intlLocale: string;
  header: {
    locationAria: string;
    quickGpsAria: string;
    backdropLabel: string;
    backdropAria: string;
    focusLabel: string;
    focusAria: string;
    exitFocus: string;
    nightLabel: string;
    nightAria: string;
    ambientLabel: string;
    ambientAria: string;
    clearGlass: string;
    tintedGlass: string;
    glassToggleAria: string;
    liteMode: string;
    webglLive: string;
    liteToggleAria: string;
    langSwitchAria: string;
  };
  whisper: {
    lastThird: string;
    crescent: string;
    qibla: string;
    kaaba: string;
    km: string;
    offline: string;
    days: string;
  };
  lens: {
    ariaLabel: string;
    computing: string;
    remainingTo: string;
    showPrayerCountdown: string;
    todayTotal: string;
    tapToTasbih: string;
    rounds: string;
    roundUnit: string;
    switchPhraseTitle: string;
    resetTasbihAria: string;
    astronomicalLabel: string;
    resolving: string;
    tasbihPhrases: Array<{
      id: string;
      arabic: string;
      translation: string;
      target: number;
    }>;
  };
  audioPill: {
    adhanOf: string;
    quranRecitation: string;
    ambientActive: string;
    stop: string;
  };
  dock: {
    navAria: string;
    quran: string;
    reciter: string;
    qibla: string;
    majlis: string;
    companion: string;
    muezzin: string;
  };
  khushuTimer: {
    title: string;
    subtitle: string;
    start: string;
    pause: string;
    reset: string;
    completedToast: string;
    ambientToggle: string;
    breatheIn: string;
    breatheHold: string;
    breatheOut: string;
  };
  locationModal: {
    title: string;
    subtitle: string;
    closeAria: string;
    updateGpsBtn: string;
    locatingBtn: string;
    gpsAccuracyLabel: string;
    referenceAccuracy: string;
    coordsLabel: string;
    kaabaDistLabel: string;
    officialMethodLabel: string;
    timeZoneLabel: string;
    autoSyncLabel: string;
    currentMethodPrefix: string;
    manualToggle: string;
    show: string;
    hide: string;
    manualCityLabel: string;
    manualCityPlaceholder: string;
    manualLatLabel: string;
    manualLonLabel: string;
    manualApplyBtn: string;
    manualInvalidError: string;
    directoryTitle: string;
    citiesCountUnit: string;
    regionAll: string;
    regionMaghreb: string;
    regionGulf: string;
    regionGlobal: string;
    searchPlaceholder: string;
    noCityFound: string;
    stages: {
      checking_permission: string;
      acquiring_gps: string;
      refining_precision: string;
      reverse_geocoding: string;
      completed: string;
    };
    sources: {
      gps: string;
      network: string;
      preset: string;
      manual: string;
    };
    gpsErrorFallback: string;
  };
  muezzinModal: {
    title: string;
    subtitle: string;
    closeAria: string;
    stopAdhan: string;
    previewAdhan: string;
    playFull: string;
    previewShort: string;
    fajrAdhanTitle: string;
    fajrAdhanDesc: string;
    preAdhanTitle: string;
    preAdhanDesc: string;
    previewPreAdhanBtn: string;
    volumeLabel: string;
    ambientBreeze: string;
    ambientDrone: string;
    haramainMixerTitle: string;
    calcMethodLabel: string;
    madhabLabel: string;
    madhabJumhur: string;
    madhabHanafi: string;
    highLatLabel: string;
    hijriOffsetLabel: string;
    dayUnit: string;
    adjustmentsHint: string;
    resetAll: string;
    notificationsTitle: string;
    notificationsDesc: string;
    suhoorCheck: string;
    iftarCheck: string;
    athkarCheck: string;
    scheduleNowBtn: string;
    circadianTitle: string;
    solarAltLabel: string;
    weeklyTitlePrefix: string;
    dateCol: string;
    activeMuezzinTag: string;
    phases: {
      auto: string;
      fajr: string;
      dhuhr: string;
      asr: string;
      maghrib: string;
      isha: string;
      tahajjud: string;
    };
  };
  nightModal: {
    title: string;
    subtitle: string;
    closeAria: string;
    moonSectionTitle: string;
    waxingPhase: string;
    waningPhase: string;
    illuminationLabel: string;
    ageLabel: string;
    daysUnit: string;
    altitudeLabel: string;
    azimuthLabel: string;
    solarMoonArcTitle: string;
    duhaLabel: string;
    zawalLabel: string;
    nightVigilTitle: string;
    nightDuration: string;
    maghribStart: string;
    midnight: string;
    lastThird: string;
    fajrEnd: string;
    hoursUnit: string;
    awaitingSunset: string;
    firstThirdDesc: string;
    middleThirdDesc: string;
    lastThirdDesc: string;
    remainingToLastThird: string;
    nowIsLastThird: string;
    milestonesTitle: string;
    todayBadge: string;
    daysLeftSuffix: string;
  };
  qiblaModal: {
    title: string;
    subtitle: string;
    closeAria: string;
    alignedBadge: string;
    turnRight: string;
    turnLeft: string;
    kaabaLabel: string;
    liveCam: string;
    celestialDome: string;
    magneticActive: string;
    relativeActive: string;
    enableSensors: string;
    manualCalibrate: string;
    hilalPct: string;
    lunarAge: string;
    kaabaDistance: string;
    compassNote: string;
  };
  quranModal: {
    tabQuran: string;
    tabTajweed: string;
    tabKhatmah: string;
    closeAria: string;
    tajweedTitle: string;
    tajweedSubtitle: string;
    selectAyah: string;
    startReciting: string;
    stopAnalyze: string;
    analyzingBtn: string;
    liveTranscriptLabel: string;
    liveGuidanceLabel: string;
    accuracyLabel: string;
    ruleMastered: string;
    ruleGentle: string;
    khatmahTitle: string;
    khatmahSubtitle: string;
    pagesRead: string;
    readTodayBtn: string;
    missedDayBtn: string;
    recalculating: string;
    suggestedPace: string;
    pagesPerDay: string;
    athkarTitle: string;
    resetAthkar: string;
    repetitionLabel: string;
    completedCheck: string;
    verseTranslationLabel: string;
  };
  mushaf: {
    tabSurah: string;
    tabPage: string;
    tabJuz: string;
    tabSearch: string;
    tabBookmarks: string;
    styleCards: string;
    styleMushaf: string;
    searchSurahPlaceholder: string;
    searchTextPlaceholder: string;
    searchBtn: string;
    searching: string;
    noSearchHits: string;
    hifdhModeOn: string;
    hifdhModeOff: string;
    translationOn: string;
    translationOff: string;
    repeatOnce: string;
    repeat3x: string;
    repeat5x: string;
    continueFrom: string;
    versesCachedLabel: string;
    downloadFullBtn: string;
    downloadingBtn: string;
    downloadDoneBadge: string;
    playSurahBtn: string;
    stopPlayBtn: string;
    continuousLabel: string;
    fontSizeLabel: string;
    reciterLabel: string;
    tapWordHint: string;
    tapToReveal: string;
    loadingSurah: string;
    tadabburTitle: string;
    rootLabel: string;
    meaningLabel: string;
    tafsirLabel: string;
    ibnKathirLabel: string;
    asbabLabel: string;
    reflectionLabel: string;
    saveNoteBtn: string;
    savedNoteBadge: string;
    shareCardBtn: string;
    noBookmarks: string;
    meccan: string;
    medinan: string;
    versesUnit: string;
    pagePrefix: string;
    juzPrefix: string;
  };
  worshipModal: {
    title: string;
    subtitle: string;
    closeAria: string;
    streakLabel: string;
    daysUnit: string;
    tabSunnah: string;
    tabQada: string;
    tabZakat: string;
    tabJournal: string;
    tabAsma: string;
    todayProgress: string;
    heatmapTitle: string;
    heatmapSubtitle: string;
    customAdhkarTitle: string;
    customAdhkarPlaceholder: string;
    addBtn: string;
    qadaTitle: string;
    remainingFastDays: string;
    completedFastDays: string;
    fastedOneDay: string;
    blessedDaysTitle: string;
    zakatTitle: string;
    zakatSubtitle: string;
    currencyLabel: string;
    nisabStandardLabel: string;
    nisabGold: string;
    nisabSilver: string;
    goldPricePerGram: string;
    silverPricePerGram: string;
    cashSavingsLabel: string;
    goldGramsLabel: string;
    silverGramsLabel: string;
    investmentsLabel: string;
    debtsLabel: string;
    totalZakatableLabel: string;
    nisabThresholdLabel: string;
    zakatDueLabel: string;
    nisabReached: string;
    belowNisab: string;
    journalTitle: string;
    journalTitlePlaceholder: string;
    journalBodyPlaceholder: string;
    saveJournalBtn: string;
    emptyJournal: string;
    asmaTitle: string;
    asmaSearchPlaceholder: string;
    shareAsmaBtn: string;
    sharingBtn: string;
  };
  majlisModal: {
    title: string;
    subtitle: string;
    closeAria: string;
    roomCodeLabel: string;
    yourNameLabel: string;
    joinBtn: string;
    firebaseMode: string;
    localSyncMode: string;
    completedJuzLabel: string;
    orbsActiveLabel: string;
    tapJuzHint: string;
    juzPrefix: string;
    statusAvailable: string;
    statusReading: string;
    statusCompleted: string;
    khatmahCompleteMsg: string;
    juzCompleteMsg: string;
  };
  backdropModal: {
    title: string;
    subtitle: string;
    closeAria: string;
    modeCircadian: string;
    modePreset: string;
    modeImage: string;
    uploadTitle: string;
    uploadHint: string;
    uploadBtn: string;
    processing: string;
    invalidFile: string;
    curatedPresetsTitle: string;
    dimLabel: string;
    blurLabel: string;
    mixLabel: string;
    resetBtn: string;
  };
  shareCard: {
    ayahBadge: string;
    surahPrefix: string;
    ayahLabel: string;
    asmaTitlePrefix: string;
    asmaNumPrefix: string;
    watermark: string;
    subtitle: string;
  };
}

export const UI_STRINGS: Record<AppLocale, UIStrings> = {
  ar: {
    metaTitle: 'مِشكاة | الرفيق الروحي بتقنية الزجاج السائل',
    brandName: 'مِشكاة',
    brandSubtitle: 'الزجاج السائل',
    intlLocale: 'ar-EG',
    header: {
      locationAria: 'إدارة الموقع الجغرافي',
      quickGpsAria: 'تحديث الموقع السريع عبر GPS',
      backdropLabel: 'الخلفية',
      backdropAria: 'تخصيص الخلفية ورفع صورة',
      focusLabel: 'خشوع',
      focusAria: 'تفعيل وضع الخشوع',
      exitFocus: 'إنهاء وضع الخشوع',
      nightLabel: 'فلك الليل',
      nightAria: 'فلك الليل ورصد الهلال والمناسبات',
      ambientLabel: 'سكينة الحرمين',
      ambientAria: 'تشغيل أو إيقاف الصوت الفضائي للحرمين',
      clearGlass: 'زجاج شفاف',
      tintedGlass: 'زجاج معتم',
      glassToggleAria: 'تبديل وضوح الزجاج بين الشفاف والمعتم',
      liteMode: 'الوضع الموفر',
      webglLive: 'WebGL حي',
      liteToggleAria: 'تبديل وضع توفير البطارية والأداء',
      langSwitchAria: 'تبديل لغة التطبيق',
    },
    whisper: {
      lastThird: 'الثلث الأخير',
      crescent: 'الهلال',
      qibla: 'القبلة',
      kaaba: 'الكعبة',
      km: 'كم',
      offline: 'أوفلاين',
      days: 'يوماً',
    },
    lens: {
      ariaLabel: 'عدسة الأفق التفاعلية والتسبيح — انقر للتسبيح وتوليد موجة مائية',
      computing: 'جاري حساب المواقيت',
      remainingTo: 'المتبقي لصلاة',
      showPrayerCountdown: 'عرض موعد',
      todayTotal: 'اليوم',
      tapToTasbih: 'انقر العدسة للتسبيح',
      rounds: 'الشوط',
      roundUnit: 'دورة',
      switchPhraseTitle: 'انقر لتبديل صيغة الذكر',
      resetTasbihAria: 'تصفير العداد',
      astronomicalLabel: 'مِشكاة الفلكية',
      resolving: 'جاري الرصد الفلكي...',
      tasbihPhrases: [
        { id: 'subhan', arabic: 'سبحان الله', translation: 'سبحان الله وبحمده', target: 33 },
        { id: 'hamd', arabic: 'الحمد لله', translation: 'الحمد لله رب العالمين', target: 33 },
        { id: 'akbar', arabic: 'الله أكبر', translation: 'الله أكبر كبيراً', target: 34 },
        { id: 'istighfar', arabic: 'أستغفر الله العظيم', translation: 'أستغفر الله وأتوب إليه', target: 100 },
        { id: 'afw', arabic: 'اللهم إنك عفو تحب العفو فاعف عنا', translation: 'دعاء ليلة القدر والعفو', target: 33 },
      ],
    },
    audioPill: {
      adhanOf: 'أذان',
      quranRecitation: 'تلاوة قرآنية',
      ambientActive: 'سكينة الحرمين نشطة',
      stop: 'إيقاف',
    },
    dock: {
      navAria: 'التنقل الرئيسي',
      quran: 'المصحف',
      reciter: 'المقرئ',
      qibla: 'القبلة AR',
      majlis: 'المجلس',
      companion: 'زادي',
      muezzin: 'المؤذن',
    },
    khushuTimer: {
      title: 'مؤقت جلسة الخشوع والقيام',
      subtitle: 'تنفس هادئ مع أزيز ندي وتنبيه كريستالي عند الختام',
      start: 'بدء الجلسة',
      pause: 'إيقاف مؤقت',
      reset: 'إعادة',
      completedToast: 'تقبّل الله طاعتك — أتممت جلسة الخشوع بنور وسكينة.',
      ambientToggle: 'سكينة الصوت',
      breatheIn: 'شهيق هادئ مع الذكر...',
      breatheHold: 'سكون القلب...',
      breatheOut: 'زفير مطمئن...',
    },
    locationModal: {
      title: 'استوديو تحديد الموقع الفلكي',
      subtitle: 'دقة GPS متعددة القراءات · كشف المنطقة الزمنية والحساب الرسمي',
      closeAria: 'إغلاق استوديو الموقع',
      updateGpsBtn: 'تحديث عبر GPS الدقيق',
      locatingBtn: 'جارٍ الرصد...',
      gpsAccuracyLabel: 'دقة الرصد',
      referenceAccuracy: 'مرجعي معتمد',
      coordsLabel: 'الإحداثيات',
      kaabaDistLabel: 'البُعد عن الكعبة',
      officialMethodLabel: 'الهيئة المعتمدة',
      timeZoneLabel: 'المنطقة الزمنية',
      autoSyncLabel: 'ضبط هيئة حساب المواقيت تلقائياً حسب الدولة',
      currentMethodPrefix: 'الحالي:',
      manualToggle: 'إدخال إحداثيات مخصّصة يدوياً (خط العرض / خط الطول)',
      show: 'فتح',
      hide: 'إخفاء',
      manualCityLabel: 'اسم المدينة / المكان',
      manualCityPlaceholder: 'مثال: البليدة',
      manualLatLabel: 'خط العرض (Latitude)',
      manualLonLabel: 'خط الطول (Longitude)',
      manualApplyBtn: 'اعتماد الإحداثيات وحساب المنطقة الزمنية',
      manualInvalidError: 'يرجى إدخال خط عرض صحيح (-85 إلى 85) وخط طول صحيح (-180 إلى 180).',
      directoryTitle: 'دليل المدن المعتمد (يعمل بدون إنترنت',
      citiesCountUnit: 'مدينة)',
      regionAll: 'الكل',
      regionMaghreb: 'الجزائر والمغرب',
      regionGulf: 'الحرمين والمشرق',
      regionGlobal: 'مدن عالمية',
      searchPlaceholder: 'ابحث عن مدينتك أو بلدك (مثال: الجزائر، وهران، مكة، باريس، لندن...)',
      noCityFound: 'لم يُعثر على مدينة مطابقة؛ يمكنك استخدام تحديد الموقع بـ GPS أو الإدخال اليدوي أعلاه.',
      stages: {
        checking_permission: 'جارٍ التحقق من صلاحيات الموقع...',
        acquiring_gps: 'جارٍ الاتصال بأقمار GPS عالية الدقة...',
        refining_precision: 'تحسين الدقة المكانية للموقع...',
        reverse_geocoding: 'التعرف على اسم المدينة والمنطقة الزمنية...',
        completed: 'تم تثبيت الموقع بدقة!',
      },
      sources: {
        gps: 'GPS فائق الدقة',
        network: 'مُحدّد عبر الشبكة',
        preset: 'دليل المدن المعتمد',
        manual: 'إحداثيات مخصّصة',
      },
      gpsErrorFallback: 'تعذر الوصول إلى حساس GPS؛ تأكد من تفعيل الموقع أو اختر مدينتك من الدليل.',
    },
    muezzinModal: {
      title: 'استوديو المؤذنين والتنبيهات الفلكية',
      subtitle: 'تسجيلات أصلية مع محرك التوليد التوافقي الأوفلاين واختيار الهيئة الفقهية',
      closeAria: 'إغلاق استوديو المؤذن',
      stopAdhan: 'إيقاف الأذان',
      previewAdhan: 'معاينة الأذان',
      playFull: 'تشغيل كامل',
      previewShort: 'معاينة ٣٠ ث',
      fajrAdhanTitle: 'أذان الفجر المخصوص',
      fajrAdhanDesc: 'تفعيل نداء «الصلاة خير من النوم» لصلاة الفجر.',
      preAdhanTitle: 'التنبيه اللطيف قبل الأذان بـ ١٥ دقيقة',
      preAdhanDesc: 'رنين كريستالي هادئ قبل أذان الظهر والعصر والعشاء للاستعداد.',
      previewPreAdhanBtn: 'تجربة الرنين',
      volumeLabel: 'مستوى الصوت',
      haramainMixerTitle: 'مازج صوتيات سكينة الحرمين الهادئة',
      ambientBreeze: 'نسيم الحرم',
      ambientDrone: 'الرنين الروحاني',
      calcMethodLabel: 'هيئة الحساب الفلكية',
      madhabLabel: 'المذهب الفقهي لصلاة العصر',
      madhabJumhur: 'الجمهور (شافعي/مالكي)',
      madhabHanafi: 'الحنفي',
      highLatLabel: 'خطوط العرض العليا (أوروبا والشمال)',
      hijriOffsetLabel: 'تصحيح رؤية الهلال الهجري',
      dayUnit: 'يوم',
      adjustmentsHint: 'التمكين وضبط الدقائق (±١٥ د لمطابقة تقويم المسجد المحلي)',
      resetAll: 'تصفير الكل',
      notificationsTitle: 'منبّهات الأذان والأذكار المجدولة على الجهاز',
      notificationsDesc: 'جدولة دقيقة للأذان والسحور والإفطار وأذكار الصباح والمساء على النظام.',
      suhoorCheck: 'تنبيه السحور (-٣٠ د)',
      iftarCheck: 'تنبيه الإفطار (-١٥ د)',
      athkarCheck: 'أذكار الصباح والمساء',
      scheduleNowBtn: 'تفعيل وجدولة الآن',
      circadianTitle: 'معاينة الإضاءة الحيوية الساعية (Circadian Bioluminescence)',
      solarAltLabel: 'ارتفاع الشمس',
      weeklyTitlePrefix: 'جدول مواقيت الأسبوع القادم —',
      dateCol: 'التاريخ',
      activeMuezzinTag: 'المعتمد حالياً',
      phases: {
        auto: 'تلقائي حسب الشمس',
        fajr: 'شفق الفجر',
        dhuhr: 'صفاء الظهر',
        asr: 'دفء العصر',
        maghrib: 'وهج المغرب',
        isha: 'سكون العشاء',
        tahajjud: 'الثلث الأخير',
      },
    },
    nightModal: {
      title: 'فلك الليل ومواسم الطاعة',
      subtitle: 'رصد الهلال، أنصاب وأثلاث الليل، أوقات الضحى والزوال، والمناسبات الهجرية',
      closeAria: 'إغلاق فلك الليل',
      moonSectionTitle: 'القبة القمرية ورصد الهلال الفلكي',
      waxingPhase: 'هلال متزايد',
      waningPhase: 'هلال متناقص',
      illuminationLabel: 'نسبة الإضاءة',
      ageLabel: 'عمر القمر',
      daysUnit: 'يوم',
      altitudeLabel: 'الارتفاع عن الأفق',
      azimuthLabel: 'السمت (Azimuth)',
      solarMoonArcTitle: 'الشمس والضحى والزوال الشرعي',
      duhaLabel: 'وقت صلاة الضحى',
      zawalLabel: 'وقت الزوال (نهي قبل الظهر)',
      nightVigilTitle: 'حاسبة أثلاث الليل وقيام السحر',
      nightDuration: 'طول الليل',
      maghribStart: 'دخول الليل (المغرب)',
      midnight: 'منتصف الليل الشرعي',
      lastThird: 'الثلث الأخير (السحر)',
      fajrEnd: 'أذان الفجر الصادق',
      hoursUnit: 'ساعة',
      awaitingSunset: 'ننتظر غروب الشمس لبداية قيام الليل',
      firstThirdDesc: 'الثلث الأول من الليل (أول القيام والوتر للمعجل)',
      middleThirdDesc: 'الثلث الأوسط من الليل (قيام الليل وتلاوة ورد السحر)',
      lastThirdDesc: 'الثلث الأخير من الليل — وقت السحر والتنزّل الإلهي',
      remainingToLastThird: 'متبقٍّ على دخول الثلث الأخير:',
      nowIsLastThird: 'أنت الآن في الثلث الأخير المبارك — وقت السحر والاستغفار',
      milestonesTitle: 'العد التنازلي للمواسم المباركة',
      todayBadge: 'اليوم!',
      daysLeftSuffix: 'يوماً متبقياً',
    },
    qiblaModal: {
      title: 'عدسة القبلة والهلال بالواقع المعزز',
      subtitle: 'محاذاة الكعبة المشرفة وموقع القمر الفلكي مع الكاميرا أو القبة السماوية',
      closeAria: 'إغلاق عدسة القبلة',
      alignedBadge: 'اتجاه القبلة مطابق تماماً ✓',
      turnRight: 'استدر يميناً',
      turnLeft: 'استدر يساراً',
      kaabaLabel: 'الكعبة',
      liveCam: 'عدسة الكاميرا الحية',
      celestialDome: 'القبة الفلكية',
      magneticActive: 'بوصلة مغناطيسية دقيقة ✓',
      relativeActive: 'حساس نسبي — حرّك الهاتف ∞',
      enableSensors: 'تفعيل حساسات الاتجاه',
      manualCalibrate: 'معايرة / محاكاة اتجاه البوصلة',
      hilalPct: 'إضاءة الهلال',
      lunarAge: 'عمر القمر',
      kaabaDistance: 'البُعد عن الكعبة',
      compassNote: 'حرّك الهاتف على شكل ∞ بعيداً عن المعادن لرفع دقة المغناطيسية.',
    },
    quranModal: {
      tabQuran: 'المصحف الذكي والتدبر',
      tabTajweed: 'المقرئ الذكي (تجويد)',
      tabKhatmah: 'الختمة والأذكار',
      closeAria: 'إغلاق نافذة المصحف',
      tajweedTitle: 'تلاوة الآيات بالتفاعل الصوتي الحي',
      tajweedSubtitle: 'اقرأ بصوتك وشاهد الموجة المائية الفورية مع توجيه التجويد',
      selectAyah: 'اختر الآية للتدريب:',
      startReciting: 'ابدأ التلاوة بالمايكروفون',
      stopAnalyze: 'إيقاف وتحليل التلاوة',
      analyzingBtn: 'جارٍ تحليل أحكام التجويد...',
      liveTranscriptLabel: 'النص الملتقط حيّاً:',
      liveGuidanceLabel: 'التوجيه التجويدي الفوري:',
      accuracyLabel: 'دقة التلاوة',
      ruleMastered: 'متقن',
      ruleGentle: 'لفتة لطيفة',
      khatmahTitle: 'مخطّط الختمة التكيفي المرن',
      khatmahSubtitle: 'يحسب وردك اليومي ويوزع الصفحات الفائتة بسكينة ورفق دون توبيخ',
      pagesRead: 'الصفحات المقروءة',
      readTodayBtn: 'أتممت قراءة اليوم (+ورد)',
      missedDayBtn: 'إعادة توزيع الفائت برفق',
      recalculating: 'جارٍ إعادة جدولة الختمة...',
      suggestedPace: 'الورد اليومي المقترح',
      pagesPerDay: 'صفحة / يوم',
      athkarTitle: 'حصن المسلم والأذكار المأثورة',
      resetAthkar: 'تصفير الأذكار',
      repetitionLabel: 'التكرار',
      completedCheck: 'تم ✓',
      verseTranslationLabel: 'الترجمة الموثوقة:',
    },
    mushaf: {
      tabSurah: 'السور',
      tabPage: 'الصفحة',
      tabJuz: 'الجزء',
      tabSearch: 'البحث',
      tabBookmarks: 'المفضلة',
      styleCards: 'بطاقات وتدبر',
      styleMushaf: 'مصحف متواصل',
      searchSurahPlaceholder: 'ابحث باسم السورة...',
      searchTextPlaceholder: 'ابحث في كلمات القرآن الكريم...',
      searchBtn: 'بحث',
      searching: 'يبحث...',
      noSearchHits: 'لا توجد نتائج مطابقة في الآيات المحمّلة حالياً.',
      hifdhModeOn: 'وضع الحفظ مفعّل',
      hifdhModeOff: 'اختبار الحفظ',
      translationOn: 'إخفاء الترجمة',
      translationOff: 'ترجمة المعاني',
      repeatOnce: '١×',
      repeat3x: '٣×',
      repeat5x: '٥×',
      continueFrom: 'متابعة من آخر قراءة:',
      versesCachedLabel: 'آية محفوظة أوفلاين',
      downloadFullBtn: 'تحميل المصحف كاملاً أوفلاين',
      downloadingBtn: 'جارٍ الحفظ...',
      downloadDoneBadge: 'المصحف محفوظ 100% أوفلاين ✓',
      playSurahBtn: 'تشغيل السورة',
      stopPlayBtn: 'إيقاف التلاوة',
      continuousLabel: 'تلاوة متواصلة',
      fontSizeLabel: 'حجم الخط',
      reciterLabel: 'القارئ',
      tapWordHint: 'انقر أي كلمة قرآنية لعرض الجذر والتفسير أو انقر الآية لتكرارها وحفظها',
      tapToReveal: 'انقر للكشف (وضع الحفظ)',
      loadingSurah: 'جارٍ تحميل الآيات بالرسم العثماني...',
      tadabburTitle: 'بطاقة التدبر واللطائف',
      rootLabel: 'الجذر اللغوي',
      meaningLabel: 'المعنى الدقيق',
      tafsirLabel: 'التفسير الميسّر',
      ibnKathirLabel: 'خلاصة ابن كثير',
      asbabLabel: 'أسباب النزول والسياق',
      reflectionLabel: 'لطيفة روحية',
      saveNoteBtn: 'حفظ في دفتر التدبر',
      savedNoteBadge: 'تم الحفظ في دفتر التدبر ✓',
      shareCardBtn: 'بطاقة نور للمشاركة',
      noBookmarks: 'لم تقم بحفظ علامات مرجعية بعد — اضغط أيقونة العلامة على أي آية.',
      meccan: 'مكية',
      medinan: 'مدنية',
      versesUnit: 'آية',
      pagePrefix: 'صفحة',
      juzPrefix: 'الجزء',
    },
    worshipModal: {
      title: 'زادي الروحي وميزان الإيمان',
      subtitle: 'السنن، صيام النوافل والقضاء، حاسبة الزكاة، الأسماء الحسنى وخريطة الطاعة',
      closeAria: 'إغلاق زادي الروحي',
      streakLabel: 'سلسلة المداومة',
      daysUnit: 'أيام',
      tabSunnah: 'السنن والأوراد',
      tabQada: 'الصيام والنوافل',
      tabZakat: 'حاسبة الزكاة',
      tabJournal: 'دفتر المناجاة',
      tabAsma: 'الأسماء الحسنى',
      todayProgress: 'إنجاز سنن اليوم',
      heatmapTitle: 'خريطة المداومة الحرارية (آخر ١٤ يوماً)',
      heatmapSubtitle: 'كل مربع يعكس إشراق عبادتك وأذكارك اليومية',
      customAdhkarTitle: 'أذكارك الخاصة في العدسة الرئيسية',
      customAdhkarPlaceholder: 'أضف ذكراً مخصصاً (مثل: الصلاة الإبراهيمية)...',
      addBtn: 'إضافة',
      qadaTitle: 'متابعة صيام القضاء الفائت',
      remainingFastDays: 'الأيام المتبقية للقضاء',
      completedFastDays: 'أيام مقضية بتوفيق الله',
      fastedOneDay: 'سجّل صيام يوم اليوم ✓',
      blessedDaysTitle: 'أيام الصيام المستحبة القادمة',
      zakatTitle: 'حاسبة الزكاة الشرعية والنصاب',
      zakatSubtitle: 'احسب نصاب مالك والذهب والفضة والأصول التجارية بدقة ٢.٥٪ أوفلاين',
      currencyLabel: 'العملة',
      nisabStandardLabel: 'معيار النصاب الشرعي',
      nisabGold: 'ذهب (٨٥ غ)',
      nisabSilver: 'فضة (٥٩٥ غ — الأحظ للفقراء)',
      goldPricePerGram: 'سعر غرام الذهب ٢٤ق',
      silverPricePerGram: 'سعر غرام الفضة',
      cashSavingsLabel: 'السيولة والمدخرات النقدية',
      goldGramsLabel: 'وزن الذهب المدّخر (غرام)',
      silverGramsLabel: 'وزن الفضة المدّخرة (غرام)',
      investmentsLabel: 'عروض التجارة والأسهم',
      debtsLabel: 'الديون الحالة الواجب خصمها',
      totalZakatableLabel: 'الوعاء الزكوي الصافي',
      nisabThresholdLabel: 'مقدار النصاب الحالي',
      zakatDueLabel: 'الزكاة الواجبة (٢.٥٪)',
      nisabReached: 'بلغ مالك النصاب وحال عليه الحول — تجب الزكاة ✓',
      belowNisab: 'الوعاء الزكوي دون النصاب حالياً — الصدقة مستحبة',
      journalTitle: 'مذكرة قلبية ومناجاة محفوظة',
      journalTitlePlaceholder: 'عنوان الخاطرة أو الدعاء...',
      journalBodyPlaceholder: 'اكتب مناجاتك أو خواطرك مع كتاب الله...',
      saveJournalBtn: 'حفظ في الدفتر الآمن',
      emptyJournal: 'دفترك هادئ — ابدأ بتدوين أول خاطرة تدبّر أو دعاء.',
      asmaTitle: 'تأملات في أسماء الله الحسنى',
      asmaSearchPlaceholder: 'ابحث في الأسماء الحسنى أو معانيها...',
      shareAsmaBtn: 'مشاركة بطاقة نور',
      sharingBtn: 'جارٍ التصميم...',
    },
    majlisModal: {
      title: 'مجلس الختمة الجماعية الحي',
      subtitle: 'تظهر أرواح المشاركين كأجرام نورانية خلف الزجاج وتلتحم بالهلال عند إتمام الجزء',
      closeAria: 'إغلاق مجلس الختمة',
      roomCodeLabel: 'رمز المجلس',
      yourNameLabel: 'اسمك المبارك',
      joinBtn: 'انضمام للمجلس',
      firebaseMode: 'مزامنة سحابية حية (Firebase)',
      localSyncMode: 'مزامنة محلية متفاعلة بين النوافذ',
      completedJuzLabel: 'الأجزاء المكتملة',
      orbsActiveLabel: 'أرواح حاضرة في المجلس',
      tapJuzHint: 'اضغط الجزء للتبديل: متاح ← قيد التلاوة ← مكتمل (ويلتحم نورك بالهلال)',
      juzPrefix: 'الجزء',
      statusAvailable: 'متاح',
      statusReading: 'يُقرأ الآن',
      statusCompleted: 'مكتمل ✓',
      khatmahCompleteMsg: 'تقبّل الله! اكتملت الختمة في المجلس وارتفع نورها إلى الهلال.',
      juzCompleteMsg: 'أتممتَ الجزء — التحم نورك بالهلال المركزي خلف العدسة.',
    },
    backdropModal: {
      title: 'تخصيص المشهد والزجاج الحي',
      subtitle: 'ارفع صورتك الشخصية أو اختر مشهداً إسلامياً تحت انكسار الزجاج السائل',
      closeAria: 'إغلاق مخصّص الخلفية',
      modeCircadian: 'السماء الحية (WebGL)',
      modePreset: 'مشاهد إسلامية',
      modeImage: 'صورة مرفوعة',
      uploadTitle: 'اسحب صورةً هنا أو اضغط للرفع',
      uploadHint: 'تُرفع الصورة وتُحفظ محلياً بجودتها الحقيقية الكاملة دون أي ضغط أو تقليص للأبعاد',
      uploadBtn: 'اختيار صورة من الجهاز',
      processing: 'جارٍ تجهيز الصورة...',
      invalidFile: 'يرجى اختيار ملف صورة صالح (JPG, PNG, WebP).',
      curatedPresetsTitle: 'لوحات فنية منتقاة جاهزة أوفلاين',
      dimLabel: 'التعتيم المريح للنص',
      blurLabel: 'ضبابية العمق',
      mixLabel: 'امتزاج الإضاءة الفلكية',
      resetBtn: 'استعادة المشهد الكوني الافتراضي',
    },
    shareCard: {
      ayahBadge: 'بطاقة نور قرآنية • مِشكاة',
      surahPrefix: 'سورة',
      ayahLabel: 'آية',
      asmaTitlePrefix: 'من أسماء الله الحسنى',
      asmaNumPrefix: 'الاسم',
      watermark: 'مِشكاة | الرفيق الروحي',
      subtitle: 'الزجاج السائل البصري',
    },
  },

  fr: {
    metaTitle: 'Mishkah | Compagnon Spirituel Liquid Glass',
    brandName: 'Mishkah',
    brandSubtitle: 'Verre Liquide',
    intlLocale: 'fr-FR',
    header: {
      locationAria: 'Gérer la position géographique',
      quickGpsAria: 'Actualiser par GPS haute précision',
      backdropLabel: 'Fond',
      backdropAria: 'Personnaliser le fond et importer une image',
      focusLabel: 'Recueillement',
      focusAria: 'Activer le mode Recueillement',
      exitFocus: 'Quitter le recueillement',
      nightLabel: 'Ciel Nocturne',
      nightAria: 'Astronomie nocturne, Hilal et fêtes islamiques',
      ambientLabel: 'Haramain',
      ambientAria: 'Activer ou couper l’ambiance sonore Haramain',
      clearGlass: 'Verre clair',
      tintedGlass: 'Verre teinté',
      glassToggleAria: 'Basculer la lisibilité entre Verre clair et teinté',
      liteMode: 'Mode Éco',
      webglLive: 'WebGL Actif',
      liteToggleAria: 'Basculer le mode économie d’énergie',
      langSwitchAria: 'Changer la langue de l’application',
    },
    whisper: {
      lastThird: 'Dernier tiers',
      crescent: 'Croissant',
      qibla: 'Qibla',
      kaaba: 'Kaaba',
      km: 'km',
      offline: 'Hors ligne',
      days: 'j',
    },
    lens: {
      ariaLabel: 'Lentille optique interactive et Tasbih — touchez pour méditer',
      computing: 'Calcul astronomique...',
      remainingTo: 'Prochaine prière :',
      showPrayerCountdown: 'Voir',
      todayTotal: 'Aujourd’hui',
      tapToTasbih: 'Touchez la lentille pour le Dhikr',
      rounds: 'Cycle',
      roundUnit: 'tours',
      switchPhraseTitle: 'Changer de formule de Dhikr',
      resetTasbihAria: 'Réinitialiser le compteur',
      astronomicalLabel: 'Astronomie Mishkah',
      resolving: 'Observation céleste...',
      tasbihPhrases: [
        { id: 'subhan', arabic: 'سبحان الله', translation: 'SoubhânAllah — Gloire à Allah', target: 33 },
        { id: 'hamd', arabic: 'الحمد لله', translation: 'Al-Hamdou lillâh — Louange à Allah', target: 33 },
        { id: 'akbar', arabic: 'الله أكبر', translation: 'Allâhou Akbar — Allah est le Plus Grand', target: 34 },
        { id: 'istighfar', arabic: 'أستغفر الله العظيم', translation: 'AstaghfirouLlâh — Pardon d’Allah', target: 100 },
        { id: 'afw', arabic: 'اللهم إنك عفو تحب العفو فاعف عنا', translation: 'Ô Allah, Tu es Indulgent, pardonne-nous', target: 33 },
      ],
    },
    audioPill: {
      adhanOf: 'Adhan :',
      quranRecitation: 'Récitation du Coran',
      ambientActive: 'Ambiance Haramain active',
      stop: 'Arrêter',
    },
    dock: {
      navAria: 'Navigation principale',
      quran: 'Coran',
      reciter: 'Récitation',
      qibla: 'Qibla AR',
      majlis: 'Majlis',
      companion: 'Piété',
      muezzin: 'Muezzin',
    },
    khushuTimer: {
      title: 'Chronomètre de Recueillement & Qiyam',
      subtitle: 'Respiration apaisée avec carillon cristallin et ambiance Haramain',
      start: 'Démarrer',
      pause: 'Pause',
      reset: 'Réinit.',
      completedToast: 'Qu’Allah accepte votre recueillement et illumine votre cœur.',
      ambientToggle: 'Son apaisant',
      breatheIn: 'Inspirez doucement avec le Dhikr...',
      breatheHold: 'Sérénité du cœur...',
      breatheOut: 'Expirez paisiblement...',
    },
    locationModal: {
      title: 'Studio de Géolocalisation Astronomique',
      subtitle: 'GPS multi-échantillons · Fuseau horaire IANA et méthode officielle',
      closeAria: 'Fermer le studio de localisation',
      updateGpsBtn: 'Verrouillage GPS Précis',
      locatingBtn: 'Localisation...',
      gpsAccuracyLabel: 'Précision GPS',
      referenceAccuracy: 'Référentiel vérifié',
      coordsLabel: 'Coordonnées',
      kaabaDistLabel: 'Distance Kaaba',
      officialMethodLabel: 'Méthode officielle',
      timeZoneLabel: 'Fuseau horaire',
      autoSyncLabel: 'Adapter automatiquement la méthode de calcul au pays',
      currentMethodPrefix: 'Actuelle :',
      manualToggle: 'Saisir manuellement les coordonnées (Latitude / Longitude)',
      show: 'Ouvrir',
      hide: 'Masquer',
      manualCityLabel: 'Nom de la ville / lieu',
      manualCityPlaceholder: 'Ex : Lyon, Alger',
      manualLatLabel: 'Latitude',
      manualLonLabel: 'Longitude',
      manualApplyBtn: 'Appliquer et détecter le fuseau horaire',
      manualInvalidError: 'Veuillez saisir une latitude (-85 à 85) et longitude (-180 à 180) valides.',
      directoryTitle: 'Répertoire officiel hors ligne (',
      citiesCountUnit: 'villes)',
      regionAll: 'Tout',
      regionMaghreb: 'Algérie & Maghreb',
      regionGulf: 'Haramain & Orient',
      regionGlobal: 'Monde',
      searchPlaceholder: 'Rechercher votre ville ou pays (ex : Alger, Paris, Bruxelles, Montréal...)',
      noCityFound: 'Aucune ville correspondante — utilisez le GPS ou la saisie manuelle ci-dessus.',
      stages: {
        checking_permission: 'Vérification des autorisations...',
        acquiring_gps: 'Connexion aux satellites GPS haute précision...',
        refining_precision: 'Affinage de la précision spatiale...',
        reverse_geocoding: 'Identification de la ville et du fuseau...',
        completed: 'Position verrouillée avec précision !',
      },
      sources: {
        gps: 'GPS Haute Précision',
        network: 'Réseau local',
        preset: 'Répertoire certifié',
        manual: 'Coordonnées manuelles',
      },
      gpsErrorFallback: 'Signal GPS inaccessible — autorisez la localisation ou choisissez votre ville.',
    },
    muezzinModal: {
      title: 'Studio des Muezzins & Précision des Horaires',
      subtitle: 'Voix authentiques, synthèse harmonique hors ligne et paramètres jurisprudentiels',
      closeAria: 'Fermer le studio des muezzins',
      stopAdhan: 'Arrêter l’Adhan',
      previewAdhan: 'Écouter l’Adhan',
      playFull: 'Adhan complet',
      previewShort: 'Aperçu 30s',
      fajrAdhanTitle: 'Adhan spécifique du Fajr',
      fajrAdhanDesc: 'Activer « As-Salâtou Khayroun mina n-Nawm » à l’aube.',
      preAdhanTitle: 'Rappel doux 15 min avant l’Adhan',
      preAdhanDesc: 'Carillon cristallin 15 min avant Dhuhr, Asr et Isha.',
      previewPreAdhanBtn: 'Tester le carillon',
      volumeLabel: 'Volume sonore',
      haramainMixerTitle: 'Mixeur acoustique Haramain',
      ambientBreeze: 'Brise nocturne',
      ambientDrone: 'Harmonique douce',
      calcMethodLabel: 'Méthode de calcul astronomique',
      madhabLabel: 'École juridique pour l’Asr',
      madhabJumhur: 'Majorité (Chafi‘i / Maliki)',
      madhabHanafi: 'Hanafite',
      highLatLabel: 'Hautes latitudes (Europe / Nord)',
      hijriOffsetLabel: 'Ajustement du croissant lunaire (Hijri)',
      dayUnit: 'jour(s)',
      adjustmentsHint: 'Ajustements fins (±15 min par prière selon votre mosquée)',
      resetAll: 'Réinitialiser',
      notificationsTitle: 'Alertes Adhan & Invocation programmées',
      notificationsDesc: 'Notifications exactes pour les 5 prières, Sahour, Iftar et Athkar.',
      suhoorCheck: 'Rappel Sahour (-30 min)',
      iftarCheck: 'Rappel Iftar (-15 min)',
      athkarCheck: 'Athkar Matin & Soir',
      scheduleNowBtn: 'Activer et programmer',
      circadianTitle: 'Aperçu de la bioluminescence solaire (Circadian)',
      solarAltLabel: 'Altitude solaire',
      weeklyTitlePrefix: 'Calendrier de la semaine —',
      dateCol: 'Date',
      activeMuezzinTag: 'Sélectionné',
      phases: {
        auto: 'Auto selon le soleil',
        fajr: 'Aube (Fajr)',
        dhuhr: 'Zénith (Dhuhr)',
        asr: 'Après-midi (Asr)',
        maghrib: 'Crépuscule (Maghrib)',
        isha: 'Nuit (Icha)',
        tahajjud: 'Dernier tiers',
      },
    },
    nightModal: {
      title: 'Observatoire Nocturne & Saisons Sacrées',
      subtitle: 'Croissant lunaire, tiers de la nuit, Douha, Zawal et calendrier hégirien',
      closeAria: 'Fermer l’observatoire nocturne',
      moonSectionTitle: 'Dôme lunaire & observation astronomique du Hilal',
      waxingPhase: 'Lune croissante',
      waningPhase: 'Lune décroissante',
      illuminationLabel: 'Illumination',
      ageLabel: 'Âge lunaire',
      daysUnit: 'jours',
      altitudeLabel: 'Hauteur',
      azimuthLabel: 'Azimut',
      solarMoonArcTitle: 'Fenêtres solaires : Douha & Zawal',
      duhaLabel: 'Prière de Douha',
      zawalLabel: 'Zawal (déconseillé avant Dhuhr)',
      nightVigilTitle: 'Calculateur des tiers de la nuit (Qiyam)',
      nightDuration: 'Durée de la nuit',
      maghribStart: 'Entrée de nuit (Maghrib)',
      midnight: 'Milieu légal de la nuit',
      lastThird: 'Dernier tiers (Sahar)',
      fajrEnd: 'Aube véridique (Fajr)',
      hoursUnit: 'heures',
      awaitingSunset: 'En attente du Maghrib pour le début de la nuit',
      firstThirdDesc: 'Premier tiers de la nuit (Veillée et Witr)',
      middleThirdDesc: 'Tiers médian de la nuit (Méditation & Qiyam)',
      lastThirdDesc: 'Dernier tiers béni — Heure de l’Istighfar et des invocations exaucées',
      remainingToLastThird: 'Temps restant avant le dernier tiers :',
      nowIsLastThird: 'Vous êtes actuellement dans le dernier tiers béni de la nuit',
      milestonesTitle: 'Compte à rebours des saisons bénies',
      todayBadge: 'Aujourd’hui !',
      daysLeftSuffix: 'jours restants',
    },
    qiblaModal: {
      title: 'Boussole Qibla & Hilal en Réalité Augmentée',
      subtitle: 'Alignement précis vers la Sainte Kaaba et suivi du croissant lunaire',
      closeAria: 'Fermer la boussole Qibla',
      alignedBadge: 'Direction de la Qibla alignée ✓',
      turnRight: 'Tournez à droite',
      turnLeft: 'Tournez à gauche',
      kaabaLabel: 'Kaaba',
      liveCam: 'Caméra AR active',
      celestialDome: 'Dôme céleste',
      magneticActive: 'Boussole magnétique précise ✓',
      relativeActive: 'Capteur relatif — faites un ∞',
      enableSensors: 'Activer les capteurs',
      manualCalibrate: 'Calibrer / simuler l’orientation',
      hilalPct: 'Éclairage Hilal',
      lunarAge: 'Âge du croissant',
      kaabaDistance: 'Distance à La Mecque',
      compassNote: 'Effectuez un mouvement en 8 (∞) loin des aimants pour affiner le compas.',
    },
    quranModal: {
      tabQuran: 'Coran & Méditation',
      tabTajweed: 'Coach Tajwid IA',
      tabKhatmah: 'Khatmah & Athkar',
      closeAria: 'Fermer le Saint Coran',
      tajweedTitle: 'Récitation interactive avec onde liquide',
      tajweedSubtitle: 'Récitez à voix haute et recevez un retour bienveillant de Tajwid',
      selectAyah: 'Choisir un verset à pratiquer :',
      startReciting: 'Démarrer le microphone',
      stopAnalyze: 'Arrêter & Analyser',
      analyzingBtn: 'Analyse Tajwid en cours...',
      liveTranscriptLabel: 'Transcription vocale :',
      liveGuidanceLabel: 'Conseil Tajwid en direct :',
      accuracyLabel: 'Précision',
      ruleMastered: 'Maîtrisé',
      ruleGentle: 'Conseil doux',
      khatmahTitle: 'Planificateur de Khatmah Adaptatif',
      khatmahSubtitle: 'Calcule votre objectif quotidien et rééquilibre les jours manqués avec douceur',
      pagesRead: 'Pages lues',
      readTodayBtn: 'Valider la lecture du jour',
      missedDayBtn: 'Rééquilibrer en douceur',
      recalculating: 'Recalcul en cours...',
      suggestedPace: 'Rythme conseillé',
      pagesPerDay: 'pages / jour',
      athkarTitle: 'La Citadelle du Musulman (Athkar)',
      resetAthkar: 'Réinitialiser',
      repetitionLabel: 'Répétitions',
      completedCheck: 'Accompli ✓',
      verseTranslationLabel: 'Traduction (M. Hamidullah) :',
    },
    mushaf: {
      tabSurah: 'Sourates',
      tabPage: 'Page',
      tabJuz: 'Juz’',
      tabSearch: 'Recherche',
      tabBookmarks: 'Favoris',
      styleCards: 'Cartes & Sens',
      styleMushaf: 'Vue Moushaf',
      searchSurahPlaceholder: 'Chercher une sourate...',
      searchTextPlaceholder: 'Rechercher un mot dans le Coran...',
      searchBtn: 'Chercher',
      searching: 'Recherche...',
      noSearchHits: 'Aucun résultat correspondant dans les sourates chargées.',
      hifdhModeOn: 'Mode Hifdh actif',
      hifdhModeOff: 'Test de mémorisation',
      translationOn: 'Masquer trad. FR',
      translationOff: 'Traduction FR',
      repeatOnce: '1×',
      repeat3x: '3×',
      repeat5x: '5×',
      continueFrom: 'Reprendre la lecture :',
      versesCachedLabel: 'versets en cache hors ligne',
      downloadFullBtn: 'Télécharger tout le Coran hors ligne',
      downloadingBtn: 'Téléchargement...',
      downloadDoneBadge: 'Coran complet prêt hors ligne 100% ✓',
      playSurahBtn: 'Écouter la sourate',
      stopPlayBtn: 'Arrêter l’audio',
      continuousLabel: 'Enchaîner',
      fontSizeLabel: 'Taille',
      reciterLabel: 'Récitateur',
      tapWordHint: 'Touchez un mot arabe pour le Tafsir/racine ou le verset pour le répéter',
      tapToReveal: 'Touchez pour révéler le verset (Hifdh)',
      loadingSurah: 'Chargement du texte coranique Othmâni...',
      tadabburTitle: 'Méditation & Exégèse (Tadabbur)',
      rootLabel: 'Racine arabe',
      meaningLabel: 'Sens précis',
      tafsirLabel: 'Tafsir Al-Mouyassar',
      ibnKathirLabel: 'Synthèse Ibn Kathir',
      asbabLabel: 'Contexte de révélation',
      reflectionLabel: 'Lumière spirituelle',
      saveNoteBtn: 'Enregistrer la réflexion',
      savedNoteBadge: 'Enregistré dans votre carnet ✓',
      shareCardBtn: 'Carte calligraphique Nûr',
      noBookmarks: 'Aucun favori enregistré pour l’instant.',
      meccan: 'Mecquoise',
      medinan: 'Médinoise',
      versesUnit: 'versets',
      pagePrefix: 'Page',
      juzPrefix: 'Juz’',
    },
    worshipModal: {
      title: 'Mon Viatique Spirituel & Zakat',
      subtitle: 'Sounan, jeûne surérogatoire, Calculateur de Zakat, Noms d’Allah & assiduité',
      closeAria: 'Fermer Mon Viatique',
      streakLabel: 'Série continue',
      daysUnit: 'jours',
      tabSunnah: 'Sounan & Dhikr',
      tabQada: 'Jeûne & Rattrapage',
      tabZakat: 'Calculateur Zakat',
      tabJournal: 'Carnet de Piété',
      tabAsma: 'Noms d’Allah',
      todayProgress: 'Accomplissement du jour',
      heatmapTitle: 'Calendrier de constance (14 derniers jours)',
      heatmapSubtitle: 'Chaque case reflète l’assiduité de vos prières et invocations',
      customAdhkarTitle: 'Vos invocations sur la lentille principale',
      customAdhkarPlaceholder: 'Ajouter un dhikr personnel...',
      addBtn: 'Ajouter',
      qadaTitle: 'Suivi du jeûne de rattrapage (Qadâ)',
      remainingFastDays: 'Jours restants à rattraper',
      completedFastDays: 'Jours accomplis',
      fastedOneDay: 'Valider un jour jeûné ✓',
      blessedDaysTitle: 'Prochains jours recommandés pour jeûner',
      zakatTitle: 'Calculateur de Zakat & Seuil du Nisab',
      zakatSubtitle: 'Calcul précis hors ligne (2,5 %) selon le Nisab de l’or (85 g) ou l’argent (595 g)',
      currencyLabel: 'Devise',
      nisabStandardLabel: 'Référentiel du Nisab',
      nisabGold: 'Or (85 g)',
      nisabSilver: 'Argent (595 g — recommandé)',
      goldPricePerGram: 'Prix or 24k / g',
      silverPricePerGram: 'Prix argent / g',
      cashSavingsLabel: 'Épargne & Liquidités',
      goldGramsLabel: 'Or thésaurisé (grammes)',
      silverGramsLabel: 'Argent thésaurisé (grammes)',
      investmentsLabel: 'Biens commerciaux & Actions',
      debtsLabel: 'Dettes exigibles à déduire',
      totalZakatableLabel: 'Assiette nette soumise',
      nisabThresholdLabel: 'Seuil du Nisab actuel',
      zakatDueLabel: 'Zakat due (2,5 %)',
      nisabReached: 'Le seuil du Nisab est atteint — Zakat obligatoire après 1 an lunaire ✓',
      belowNisab: 'En dessous du Nisab — l’aumône volontaire (Sadaqah) reste bénie',
      journalTitle: 'Pensées de foi & invocations personnelles',
      journalTitlePlaceholder: 'Titre de votre méditation...',
      journalBodyPlaceholder: 'Écrivez vos invocations ou réflexions sur un verset...',
      saveJournalBtn: 'Enregistrer hors ligne',
      emptyJournal: 'Votre carnet est prêt pour accueillir votre première méditation.',
      asmaTitle: 'Méditation sur les Beaux Noms d’Allah',
      asmaSearchPlaceholder: 'Rechercher un Nom d’Allah ou sa signification...',
      shareAsmaBtn: 'Partager la carte Nûr',
      sharingBtn: 'Création...',
    },
    majlisModal: {
      title: 'Majlis — Khatmah Collective en Direct',
      subtitle: 'Les membres brillent comme des orbes lumineux derrière le verre et fusionnent avec le croissant',
      closeAria: 'Fermer le Majlis',
      roomCodeLabel: 'Code du salon',
      yourNameLabel: 'Votre prénom',
      joinBtn: 'Rejoindre',
      firebaseMode: 'Synchronisation Cloud en direct (Firebase)',
      localSyncMode: 'Synchronisation locale temps réel',
      completedJuzLabel: 'Juz’ complétés',
      orbsActiveLabel: 'Âmes présentes',
      tapJuzHint: 'Touchez un Juz’ : Disponible → En cours → Complété',
      juzPrefix: 'Juz’',
      statusAvailable: 'Disponible',
      statusReading: 'En lecture',
      statusCompleted: 'Terminé ✓',
      khatmahCompleteMsg: 'Qu’Allah accepte ! Khatmah collective accomplie et élevée vers le croissant.',
      juzCompleteMsg: 'Juz’ achevé — votre lumière a rejoint le croissant central.',
    },
    backdropModal: {
      title: 'Personnalisation de l’Arrière-Plan',
      subtitle: 'Importez votre photo ou choisissez un panorama sacré sous réfraction optique',
      closeAria: 'Fermer la personnalisation',
      modeCircadian: 'Ciel WebGL',
      modePreset: 'Thèmes sacrés',
      modeImage: 'Photo perso',
      uploadTitle: 'Déposez une image ici ou touchez pour choisir',
      uploadHint: 'Importée et enregistrée hors ligne en qualité originale 100% sans aucune compression',
      uploadBtn: 'Choisir une photo',
      processing: 'Traitement...',
      invalidFile: 'Veuillez sélectionner une image valide (JPG, PNG, WebP).',
      curatedPresetsTitle: 'Panoramas spirituels disponibles hors ligne',
      dimLabel: 'Assombrissement de lisibilité',
      blurLabel: 'Flou de profondeur',
      mixLabel: 'Lueur astronomique solaire',
      resetBtn: 'Rétablir le ciel cosmique par défaut',
    },
    shareCard: {
      ayahBadge: 'Carte Nûr • Mishkah',
      surahPrefix: 'Sourate',
      ayahLabel: 'Verset',
      asmaTitlePrefix: 'Les Plus Beaux Noms d’Allah',
      asmaNumPrefix: 'Nom n°',
      watermark: 'Mishkah | Compagnon Spirituel',
      subtitle: 'Verre Liquide Optique',
    },
  },

  en: {
    metaTitle: 'Mishkah | Liquid Glass Spiritual Companion',
    brandName: 'Mishkah',
    brandSubtitle: 'Liquid Glass',
    intlLocale: 'en-US',
    header: {
      locationAria: 'Manage geographic location',
      quickGpsAria: 'Quick high-precision GPS update',
      backdropLabel: 'Backdrop',
      backdropAria: 'Customize backdrop & upload image',
      focusLabel: 'Khushu',
      focusAria: 'Enable Khushu Focus Mode',
      exitFocus: 'Exit Khushu Mode',
      nightLabel: 'Night Sky',
      nightAria: 'Night observatory, Hilal moon & Islamic calendar',
      ambientLabel: 'Haramain',
      ambientAria: 'Toggle Haramain spatial soundscape',
      clearGlass: 'Clear Glass',
      tintedGlass: 'Tinted Glass',
      glassToggleAria: 'Toggle glass legibility between Clear and Tinted',
      liteMode: 'Eco Mode',
      webglLive: 'Live WebGL',
      liteToggleAria: 'Toggle GPU battery saver mode',
      langSwitchAria: 'Switch application language',
    },
    whisper: {
      lastThird: 'Last Third',
      crescent: 'Crescent',
      qibla: 'Qibla',
      kaaba: 'Kaaba',
      km: 'km',
      offline: 'Offline',
      days: 'd',
    },
    lens: {
      ariaLabel: 'Interactive Optical Horizon Lens & Tasbih — tap to count Dhikr',
      computing: 'Calculating prayer times...',
      remainingTo: 'Until',
      showPrayerCountdown: 'Show',
      todayTotal: 'Today',
      tapToTasbih: 'Tap lens to glorify Allah',
      rounds: 'Round',
      roundUnit: 'laps',
      switchPhraseTitle: 'Tap to switch Dhikr phrase',
      resetTasbihAria: 'Reset counter',
      astronomicalLabel: 'Mishkah Astronomy',
      resolving: 'Observing horizon...',
      tasbihPhrases: [
        { id: 'subhan', arabic: 'سبحان الله', translation: 'SubhanAllah — Glory be to Allah', target: 33 },
        { id: 'hamd', arabic: 'الحمد لله', translation: 'Alhamdulillah — Praise be to Allah', target: 33 },
        { id: 'akbar', arabic: 'الله أكبر', translation: 'Allahu Akbar — Allah is the Greatest', target: 34 },
        { id: 'istighfar', arabic: 'أستغفر الله العظيم', translation: 'Astaghfirullah — Seek Allah’s Forgiveness', target: 100 },
        { id: 'afw', arabic: 'اللهم إنك عفو تحب العفو فاعف عنا', translation: 'O Allah, You are Pardoning, pardon us', target: 33 },
      ],
    },
    audioPill: {
      adhanOf: 'Adhan:',
      quranRecitation: 'Quran Recitation',
      ambientActive: 'Haramain Ambience Active',
      stop: 'Stop',
    },
    dock: {
      navAria: 'Main Navigation',
      quran: 'Quran',
      reciter: 'Tajweed',
      qibla: 'AR Qibla',
      majlis: 'Majlis',
      companion: 'Worship',
      muezzin: 'Muezzin',
    },
    khushuTimer: {
      title: 'Khushu & Qiyam Meditation Timer',
      subtitle: 'Calm breathing cadence with crystal bell chime & Haramain ambience',
      start: 'Start Session',
      pause: 'Pause',
      reset: 'Reset',
      completedToast: 'May Allah accept your devotion and fill your heart with serenity.',
      ambientToggle: 'Ambient Sound',
      breatheIn: 'Breathe in gently with Dhikr...',
      breatheHold: 'Stillness of heart...',
      breatheOut: 'Exhale peacefully...',
    },
    locationModal: {
      title: 'Astronomical Location Studio',
      subtitle: 'Multi-fix GPS lock · IANA timezone detection & official Fiqh method',
      closeAria: 'Close location studio',
      updateGpsBtn: 'High-Precision GPS Lock',
      locatingBtn: 'Locking GPS...',
      gpsAccuracyLabel: 'GPS Accuracy',
      referenceAccuracy: 'Verified Preset',
      coordsLabel: 'Coordinates',
      kaabaDistLabel: 'To Kaaba',
      officialMethodLabel: 'Official Method',
      timeZoneLabel: 'Time Zone',
      autoSyncLabel: 'Automatically sync prayer method by country',
      currentMethodPrefix: 'Active:',
      manualToggle: 'Enter manual coordinates (Latitude / Longitude)',
      show: 'Open',
      hide: 'Hide',
      manualCityLabel: 'City / Location Name',
      manualCityPlaceholder: 'e.g. London, Algiers',
      manualLatLabel: 'Latitude',
      manualLonLabel: 'Longitude',
      manualApplyBtn: 'Apply Coordinates & Resolve Timezone',
      manualInvalidError: 'Please enter valid latitude (-85 to 85) and longitude (-180 to 180).',
      directoryTitle: 'Verified Offline Gazetteer (',
      citiesCountUnit: 'cities)',
      regionAll: 'All',
      regionMaghreb: 'Algeria & Maghreb',
      regionGulf: 'Haramain & East',
      regionGlobal: 'Global',
      searchPlaceholder: 'Search city or country (e.g. Makkah, Algiers, London, Paris, NYC...)',
      noCityFound: 'No matching city found — use GPS lock or manual coordinates above.',
      stages: {
        checking_permission: 'Checking location permissions...',
        acquiring_gps: 'Connecting to high-precision GPS satellites...',
        refining_precision: 'Refining spatial fix accuracy...',
        reverse_geocoding: 'Resolving city name & timezone...',
        completed: 'High-precision location locked!',
      },
      sources: {
        gps: 'High-Precision GPS',
        network: 'Network Approximate',
        preset: 'Verified Gazetteer',
        manual: 'Custom Coordinates',
      },
      gpsErrorFallback: 'GPS signal unavailable — enable location permission or pick a city below.',
    },
    muezzinModal: {
      title: 'Muezzin & Prayer Precision Studio',
      subtitle: 'Authentic voices, offline harmonic synthesizer & Fiqh configuration',
      closeAria: 'Close Muezzin Studio',
      stopAdhan: 'Stop Adhan',
      previewAdhan: 'Preview Adhan',
      playFull: 'Full Adhan',
      previewShort: '30s Preview',
      fajrAdhanTitle: 'Dedicated Fajr Adhan',
      fajrAdhanDesc: 'Enable "As-Salatu Khayrun Minan-Nawm" for dawn prayer.',
      preAdhanTitle: 'Gentle 15-min Pre-Adhan Chime',
      preAdhanDesc: 'Soft crystal chime 15 minutes before Dhuhr, Asr & Isha.',
      previewPreAdhanBtn: 'Test Chime',
      volumeLabel: 'Master Volume',
      haramainMixerTitle: 'Haramain Spatial Acoustic Mixer',
      ambientBreeze: 'Night Breeze',
      ambientDrone: 'Warm Harmonic',
      calcMethodLabel: 'Calculation Authority',
      madhabLabel: 'Asr Juristic Method (Madhab)',
      madhabJumhur: 'Standard (Shafi‘i / Maliki)',
      madhabHanafi: 'Hanafi',
      highLatLabel: 'High Latitude Rule (Europe / North)',
      hijriOffsetLabel: 'Hijri Moon-Sighting Adjustment',
      dayUnit: 'day(s)',
      adjustmentsHint: 'Fine-tune minutes (±15m per prayer to match local masjid)',
      resetAll: 'Reset All',
      notificationsTitle: 'Scheduled Native Prayer & Athkar Alerts',
      notificationsDesc: 'Exact alerts for 5 daily prayers, Suhoor, Iftar & Morning/Evening Athkar.',
      suhoorCheck: 'Suhoor Alert (-30m)',
      iftarCheck: 'Iftar Alert (-15m)',
      athkarCheck: 'Morning & Evening Athkar',
      scheduleNowBtn: 'Schedule Alerts Now',
      circadianTitle: 'Circadian Bioluminescence Phase Preview',
      solarAltLabel: 'Solar Alt',
      weeklyTitlePrefix: '7-Day Prayer Timetable —',
      dateCol: 'Date',
      activeMuezzinTag: 'Active Voice',
      phases: {
        auto: 'Auto by Sun',
        fajr: 'Fajr Dawn',
        dhuhr: 'Dhuhr Clarity',
        asr: 'Asr Warmth',
        maghrib: 'Maghrib Amber',
        isha: 'Isha Indigo',
        tahajjud: 'Last Third',
      },
    },
    nightModal: {
      title: 'Night Observatory & Sacred Seasons',
      subtitle: 'Crescent astronomy, Night thirds, Duha & Zawal windows, and Hijri calendar',
      closeAria: 'Close Night Observatory',
      moonSectionTitle: 'Lunar Dome & Crescent Moon Telemetry',
      waxingPhase: 'Waxing Crescent',
      waningPhase: 'Waning Moon',
      illuminationLabel: 'Illumination',
      ageLabel: 'Lunar Age',
      daysUnit: 'days',
      altitudeLabel: 'Altitude',
      azimuthLabel: 'Azimuth',
      solarMoonArcTitle: 'Solar Windows: Duha & Zawal',
      duhaLabel: 'Salat al-Duha Window',
      zawalLabel: 'Zawal (Forbidden Noon Peak)',
      nightVigilTitle: 'Night Thirds & Tahajjud Calculator',
      nightDuration: 'Night Length',
      maghribStart: 'Night Begins (Maghrib)',
      midnight: 'Islamic Midnight',
      lastThird: 'Last Third (Suhoor)',
      fajrEnd: 'True Dawn (Fajr)',
      hoursUnit: 'hrs',
      awaitingSunset: 'Awaiting sunset (Maghrib) to begin night vigil',
      firstThirdDesc: 'First Third of the Night (Early Qiyam & Witr)',
      middleThirdDesc: 'Middle Third of the Night (Vigil & Quran recitation)',
      lastThirdDesc: 'Last Third of the Night — Time of Acceptance & Istighfar',
      remainingToLastThird: 'Time until Last Third begins:',
      nowIsLastThird: 'You are in the Blessed Last Third — time for Dua & Istighfar',
      milestonesTitle: 'Upcoming Sacred Islamic Seasons',
      todayBadge: 'Today!',
      daysLeftSuffix: 'days left',
    },
    qiblaModal: {
      title: 'AR Qibla & Crescent Lens',
      subtitle: 'Live Kaaba alignment & astronomical Hilal direction with camera or sky dome',
      closeAria: 'Close AR Qibla Lens',
      alignedBadge: 'Aligned with the Qibla ✓',
      turnRight: 'Turn Right',
      turnLeft: 'Turn Left',
      kaabaLabel: 'Kaaba',
      liveCam: 'Live AR Camera',
      celestialDome: 'Celestial Dome',
      magneticActive: 'True Magnetic Compass ✓',
      relativeActive: 'Relative Sensor — Move in ∞',
      enableSensors: 'Enable Orientation Sensors',
      manualCalibrate: 'Calibrate / Simulate Compass Bearing',
      hilalPct: 'Crescent Light',
      lunarAge: 'Moon Age',
      kaabaDistance: 'Distance to Kaaba',
      compassNote: 'Move your phone in a figure-8 (∞) away from metal to calibrate magnetic North.',
    },
    quranModal: {
      tabQuran: 'Smart Mushaf',
      tabTajweed: 'Live AI Tajweed',
      tabKhatmah: 'Khatmah & Athkar',
      closeAria: 'Close Quran Companion',
      tajweedTitle: 'Live Interactive Voice Tajweed Studio',
      tajweedSubtitle: 'Recite aloud to animate the liquid glass waveform & get gentle coaching',
      selectAyah: 'Select Ayah to practice:',
      startReciting: 'Start Microphone Recitation',
      stopAnalyze: 'Stop & Analyze Recitation',
      analyzingBtn: 'Analyzing Tajweed rules...',
      liveTranscriptLabel: 'Live Transcript:',
      liveGuidanceLabel: 'Real-Time Tajweed Coaching:',
      accuracyLabel: 'Accuracy',
      ruleMastered: 'Mastered',
      ruleGentle: 'Gentle Tip',
      khatmahTitle: 'Compassionate Adaptive Khatmah Planner',
      khatmahSubtitle: 'Dynamically balances daily pages without guilt or harsh warnings',
      pagesRead: 'Pages Completed',
      readTodayBtn: 'Mark Today’s Reading (+Wird)',
      missedDayBtn: 'Rebalance Missed Days Gently',
      recalculating: 'Recalculating schedule...',
      suggestedPace: 'Suggested Daily Pace',
      pagesPerDay: 'pages / day',
      athkarTitle: 'Fortress of the Muslim (Daily Athkar)',
      resetAthkar: 'Reset Athkar',
      repetitionLabel: 'Count',
      completedCheck: 'Done ✓',
      verseTranslationLabel: 'Translation (Saheeh Int.):',
    },
    mushaf: {
      tabSurah: 'Surahs',
      tabPage: 'Page',
      tabJuz: 'Juz',
      tabSearch: 'Search',
      tabBookmarks: 'Bookmarks',
      styleCards: 'Study & Meaning',
      styleMushaf: 'Mushaf View',
      searchSurahPlaceholder: 'Search Surah...',
      searchTextPlaceholder: 'Search words across the Holy Quran...',
      searchBtn: 'Search',
      searching: 'Searching...',
      noSearchHits: 'No matching verses found in cached Surahs.',
      hifdhModeOn: 'Hifdh Blur Active',
      hifdhModeOff: 'Hifdh Quiz Mode',
      translationOn: 'Hide Translation',
      translationOff: 'Show EN Trans.',
      repeatOnce: '1×',
      repeat3x: '3×',
      repeat5x: '5×',
      continueFrom: 'Resume reading:',
      versesCachedLabel: 'verses cached offline',
      downloadFullBtn: 'Download Full Quran Offline',
      downloadingBtn: 'Saving offline...',
      downloadDoneBadge: 'Full Quran Saved 100% Offline ✓',
      playSurahBtn: 'Play Surah',
      stopPlayBtn: 'Stop Audio',
      continuousLabel: 'Continuous Play',
      fontSizeLabel: 'Font Size',
      reciterLabel: 'Reciter',
      tapWordHint: 'Tap any Arabic word for Root & Tafsir, or tap a verse to repeat/reveal',
      tapToReveal: 'Tap to reveal hidden Ayah (Hifdh)',
      loadingSurah: 'Loading Uthmani script verses...',
      tadabburTitle: 'Word-by-Word Tadabbur & Tafsir',
      rootLabel: 'Linguistic Root',
      meaningLabel: 'Concise Meaning',
      tafsirLabel: 'Tafsir Al-Muyassar',
      ibnKathirLabel: 'Ibn Kathir Summary',
      asbabLabel: 'Asbab al-Nuzul & Context',
      reflectionLabel: 'Spiritual Reflection',
      saveNoteBtn: 'Save to Journal',
      savedNoteBadge: 'Saved in Spiritual Journal ✓',
      shareCardBtn: 'Share Nûr Card',
      noBookmarks: 'No bookmarked verses yet — tap the bookmark icon on any Ayah.',
      meccan: 'Meccan',
      medinan: 'Medinan',
      versesUnit: 'verses',
      pagePrefix: 'Page',
      juzPrefix: 'Juz',
    },
    worshipModal: {
      title: 'Worship Companion & Zakat',
      subtitle: 'Daily Sunnahs, Fasting tracker, Zakat Calculator, Names of Allah & Heatmap',
      closeAria: 'Close Worship Companion',
      streakLabel: 'Active Streak',
      daysUnit: 'days',
      tabSunnah: 'Daily Sunnah',
      tabQada: 'Fasting & Qada',
      tabZakat: 'Zakat Calculator',
      tabJournal: 'Faith Journal',
      tabAsma: 'Names of Allah',
      todayProgress: 'Today’s Sunnah Progress',
      heatmapTitle: '14-Day Devotion Heatmap',
      heatmapSubtitle: 'Each radiant cell reflects your daily worship and Dhikr consistency',
      customAdhkarTitle: 'Custom Lens Tasbih Phrases',
      customAdhkarPlaceholder: 'Add custom Dhikr phrase...',
      addBtn: 'Add',
      qadaTitle: 'Missed Fasts (Qada) Tracker',
      remainingFastDays: 'Remaining Days',
      completedFastDays: 'Completed Days',
      fastedOneDay: 'Log 1 Fasted Day ✓',
      blessedDaysTitle: 'Upcoming Sunnah Fasting Days',
      zakatTitle: 'Islamic Zakat & Nisab Calculator',
      zakatSubtitle: 'Precise offline calculation (2.5%) against Gold (85g) or Silver (595g) Nisab',
      currencyLabel: 'Currency',
      nisabStandardLabel: 'Nisab Benchmark',
      nisabGold: 'Gold (85g)',
      nisabSilver: 'Silver (595g — Recommended)',
      goldPricePerGram: '24k Gold Price / g',
      silverPricePerGram: 'Silver Price / g',
      cashSavingsLabel: 'Cash & Bank Savings',
      goldGramsLabel: 'Gold Holdings (grams)',
      silverGramsLabel: 'Silver Holdings (grams)',
      investmentsLabel: 'Trade Goods & Investments',
      debtsLabel: 'Short-Term Deductible Debts',
      totalZakatableLabel: 'Net Zakatable Wealth',
      nisabThresholdLabel: 'Current Nisab Threshold',
      zakatDueLabel: 'Annual Zakat Due (2.5%)',
      nisabReached: 'Your wealth meets the Nisab threshold — 2.5% Zakat due after 1 lunar year ✓',
      belowNisab: 'Below Nisab threshold — voluntary Sadaqah remains blessed',
      journalTitle: 'Saved Contemplations & Personal Duas',
      journalTitlePlaceholder: 'Reflection title...',
      journalBodyPlaceholder: 'Write a personal Dua or Quran reflection...',
      saveJournalBtn: 'Save Offline',
      emptyJournal: 'Your spiritual journal is empty — record your first reflection above.',
      asmaTitle: 'Contemplations on the Beautiful Names of Allah',
      asmaSearchPlaceholder: 'Search Names of Allah or meanings...',
      shareAsmaBtn: 'Share Nûr Card',
      sharingBtn: 'Designing...',
    },
    majlisModal: {
      title: 'Live Group Khatmah ("Majlis")',
      subtitle: 'Participants glow as bioluminescent orbs behind the glass & merge upon completion',
      closeAria: 'Close Majlis Room',
      roomCodeLabel: 'Room Code',
      yourNameLabel: 'Your Name',
      joinBtn: 'Join Room',
      firebaseMode: 'Live Cloud Sync (Firebase)',
      localSyncMode: 'Live Local Multi-Tab Sync',
      completedJuzLabel: 'Completed Juz',
      orbsActiveLabel: 'Active Orbs in Majlis',
      tapJuzHint: 'Tap any Juz to cycle: Available → Reading → Completed',
      juzPrefix: 'Juz',
      statusAvailable: 'Available',
      statusReading: 'Reading',
      statusCompleted: 'Completed ✓',
      khatmahCompleteMsg: 'MashaAllah! Full Group Khatmah completed — light merged into the Crescent!',
      juzCompleteMsg: 'Juz completed — your luminous orb merged with the central Crescent.',
    },
    backdropModal: {
      title: 'Live Scene & Glass Backdrop Studio',
      subtitle: 'Upload a personal photo or pick a serene theme refracted behind Liquid Glass',
      closeAria: 'Close Backdrop Studio',
      modeCircadian: 'Live WebGL Sky',
      modePreset: 'Sacred Themes',
      modeImage: 'Custom Photo',
      uploadTitle: 'Drop an image here or tap to upload',
      uploadHint: 'Saved offline at 100% original resolution and quality with zero compression',
      uploadBtn: 'Select Photo from Device',
      processing: 'Processing image...',
      invalidFile: 'Please select a valid image file (JPG, PNG, WebP).',
      curatedPresetsTitle: 'Built-in Offline Artistic Backdrops',
      dimLabel: 'Legibility Dimming',
      blurLabel: 'Optical Depth Blur',
      mixLabel: 'Circadian Atmosphere Tint',
      resetBtn: 'Restore Default Cosmic Sky',
    },
    shareCard: {
      ayahBadge: 'Nûr Quran Card • Mishkah',
      surahPrefix: 'Surah',
      ayahLabel: 'Ayah',
      asmaTitlePrefix: 'Names of Allah',
      asmaNumPrefix: 'Name',
      watermark: 'Mishkah | Spiritual Companion',
      subtitle: 'True Liquid Glass',
    },
  },
  ...EXTRA_UI_STRINGS,
};
