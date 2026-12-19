# مِشكاة iOS — نسخة Expo SDK 58 الأصلية (`expo-ios/` · `v7.4.0`)

تم بناء هذا المجلد كتطبيق **Expo SDK 58 (React Native 0.88 + React 19.3)** مستقل تماماً لتطوير وبناء نسخة **iOS (iPhone & iPad)** من **مِشكاة** باعتماد **التصميم الزجاجي السائل الرسمي من iOS عبر Expo** (**`expo-glass-effect`** + **`expo-router/native-tabs`**).

## المزايا المضمّنة
- **التصميم الزجاجي السائل الرسمي (`expo-glass-effect` + `NativeTabs`)**:
  - مكوّن **`GlassCard`** يستخدم `GlassView` الرسمي (`isInteractive`, `glassEffectStyle: "regular" | "clear"`) مع تحقق `isLiquidGlassAvailable() && isGlassEffectAPIAvailable()` وتراجع تلقائي سلس إلى `expo-blur` على الأنظمة الأقدم وAndroid والويب.
  - مكوّن **`GlassPillContainer`** يستخدم `GlassContainer` الرسمي لدمج الأزرار والحبوب المتجاورة فيزيائياً.
  - شريط تنقّل سفلي أصلي **`NativeTabs`** (`expo-router/native-tabs`) بأيقونات **SF Symbols** وتأثير Liquid Glass التلقائي من `UITabBarController` مع `minimizeBehavior="onScrollDown"`.
- **الرئيسية بألوان فلكية ديناميكية**: حلقة عدّاد دائرية حيّة لكل ثانية، الجزيرة التفاعلية داخل التطبيق (`FloatingIslandBanner`)، سجل الصلوات اليومية (5/5)، مؤشر طور القمر وإضاءته، الثلث الأخير ومنتصف الليل، ومناسبات رمضان/الأيام البيض/الجمعة.
- **المصحف الشريف 100% أوفلاين**: 114 سورة كاملة من `quran-uthmani.json`، التجويد الملون بالرسم العثماني (غنة / إخفاء وإقلاب / قلقلة / مد)، التفسير الميسر لكل آية (`tafsir-muyassar.json`)، مشغّل تلاوة صوتية بـ **`expo-audio`** مع تبديل القرّاء، البحث الذكي، المفضلة، متابعة الختمة، النسخ والمشاركة.
- **بوصلة القبلة الحية (`expo-sensors`)**: تنعيم زاوي (Low-Pass Shortest-Arc Smoothing) لمنع اهتزاز الإبرة، اهتزاز Taptic تلقائي عند محاذاة الكعبة المشرفة (±5°)، والمسافة بالكيلومتر، وتحديث GPS الفوري.
- **الأذكار والمسبحة التفاعلية + أسماء الله الحسنى**: سبحة بنبضات Taptic Engine، أهداف 33/99/100/مفتوح، أذكار الصباح/المساء/بعد الصلاة/النوم/رمضان/جوامع الدعاء مع عدّاد لكل ذكر، ومعرض أسماء الله الحسنى.
- **أدوات وإعدادات iOS المتقدمة**:
  - وضع **StandBy** الليلي (طيف أحمر / ذهبي / زمردي) مع WakeLock (`expo-keep-awake`) ومسبحة بجانب السرير.
  - **وضع سكون المسجد** (30 دقيقة) من الجزيرة التفاعلية والصفحة الرئيسية.
  - **حاسبة الزكاة الشرعية** (النصاب بالذهب، السيولة، الديون).
  - **إمساكية 30 يومًا** حسب المدينة وطريقة الحساب والمذهب.
  - **محطات السيرة النبوية**.
  - **مزامنة تقويم آبل الأصلي (`expo-calendar`)** دون تكرار أحداث.
  - **إشعارات Time-Sensitive (`expo-notifications`)** مع إجراءات تفاعلية (`صليتُ ✓`، `غفوة 5د`، `سكون المسجد`) مع مراعاة حد آبل الأقصى (64 إشعارًا مجدولًا).
  - **قفل الخزنة بـ Face ID / Touch ID (`expo-local-authentication`)**.
  - **تسجيل الدخول عبر Apple (`expo-apple-authentication`)** مع حفظ الجلسة بـ `expo-secure-store`.
  - **تصدير نسخة احتياطية JSON (`expo-file-system` + `expo-sharing`)**.
- **Expo Config Plugin مخصص (`plugins/withMishkahIOS.js`)**:
  - يفعّل App Groups (`group.app.mishkah.spiritual`)، `Time Sensitive Notifications`، و`Sign in with Apple`.
  - يفعّل **120Hz ProMotion** (`CADisableMinimumFrameDurationOnPhone`)، و**Live Activities**، و**اختصارات الشاشة الرئيسية**.
  - ينسخ جميع ملفات **Swift 6** المصحّحة (`Dynamic Island`، `Interactive Widgets`، `Control Center`، `App Intents`، `Apple Watch`) وأصوات الأذان `.caf` إلى مشروع iOS عند تشغيل `prebuild`.

## خطوات التشغيل والبناء من Linux عبر EAS Build

```bash
cd expo-ios

# 1. مزامنة بيانات المصحف والتفسير والأيقونات وملفات Swift من المشروع الرئيسي
npm run sync:assets

# 2. تثبيت الحزم ومطابقة الإصدارات مع Expo SDK 58
npm install
npx expo install --fix
npx expo-doctor

# 3. التشغيل للتجربة السريعة عبر Expo Go أو محاكي iOS
npx expo start --clear

# 4. بناء ملف IPA سحابيًا (من Linux مباشرة بدون جهاز Mac!)
npx eas-cli@latest login
npx eas-cli@latest init
npm run build:ios:preview     # لتوزيع داخلي / تجربة على iPhone
npm run build:ios:prod        # لرفعه إلى TestFlight / App Store
npm run submit:ios            # إرسال تلقائي لـ App Store Connect
```

## ملاحظة حول أصوات الأذان `.caf` وامتدادات Swift 6
- لتحويل ملفات الأذان إلى صيغة `.caf` المتوافقة مع حد آبل (≤ 29.2 ثانية)، شغّل من جذر المشروع:
  ```bash
  node scripts/prepare-ios-audio.mjs
  cd expo-ios && npm run sync:assets
  ```
- عند تنفيذ `npx expo prebuild --platform ios`، ستجد ملفات Swift 6 الجاهزة (بما فيها **`MishkahWidgetBundle.swift`**) داخل مجلد `ios/MishkahExtensionsStaging/` جاهزة للإضافة إلى **Widget Extension Target** و**watchOS Target** في Xcode.
