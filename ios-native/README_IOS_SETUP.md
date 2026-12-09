# دليل بناء تطبيق مِشكاة الأصلي لـ iOS 18 & iOS 26 & watchOS 11 (`v7.0.0`)

يحتوي هذا المجلد على جميع الامتدادات والأصول الأصلية الجاهزة بـ **Swift 6** لدعم أحدث مزايا وتصميم iOS 17 / 18 / 26 وساعة Apple Watch:
- **Dynamic Island + Live Activities + StandBy + iOS 26 Liquid Glass**: عبر [MishkahPrayerLiveActivity.swift](./MishkahPrayerLiveActivity.swift)
- **Interactive Home & Lock Screen Tasbih Widget + Khatmah Ring + Tinted/Clear Mode + Control Center Controls (iOS 18/26)**: عبر [MishkahControlCenterWidgets.swift](./MishkahControlCenterWidgets.swift)
- **Siri & Apple Intelligence App Intents + iPhone Action Button + StandBy Intent**: عبر [MishkahAppIntents.swift](./MishkahAppIntents.swift)
- **Full Native Bridge (CoreHaptics + CoreSpotlight + Face ID / Touch ID + Sign in with Apple + Interactive Notification Actions + Safe Area & Dynamic Type Sync + Native Edge-Swipe Back + Share/Backup Sheets + NWPathMonitor + App Group Sync)**: عبر [MishkahIOSBridgePlugin.swift](./MishkahIOSBridgePlugin.swift)
- **Apple Watch Companion App & Watch Face Complications (`watchOS 10 / 11` + Digital Crown Haptic Tasbih)**: عبر [MishkahWatchExtension.swift](./MishkahWatchExtension.swift)
- **iOS 18 / 26 Adaptive AppIcon (Default / Dark / Tinted)**: جاهزة في [AppIcon.appiconset/](./AppIcon.appiconset/Contents.json)

## خطوات التفعيل على جهاز macOS مع Xcode 16+:
1. تثبيت حزمة Capacitor iOS، تحويل ملفات الأذان إلى `.caf`، ومزامنة الويب:
   ```bash
   npm install @capacitor/ios
   node scripts/prepare-ios-audio.mjs
   npm run build:capacitor
   npx cap add ios
   npx cap sync ios
   ```
2. فتح المشروع في Xcode (`npx cap open ios`) وتفعيل القدرات التالية (Signing & Capabilities):
   - **App Groups** (`group.app.mishkah.spiritual`) لكل من `App` و`WidgetExtension` و`WatchApp`.
   - **Sign in with Apple** و**Time Sensitive Notifications** و**Push Notifications** لـ `App`.
3. استبدال `ios/App/App/Assets.xcassets/AppIcon.appiconset` بمجلد [AppIcon.appiconset/](./AppIcon.appiconset/) وإضافة ملفات الصوت من `ios-native/sounds/*.caf` إلى Bundle target `App`.
4. إضافة `MishkahIOSBridgePlugin.swift` و`MishkahAppIntents.swift` إلى Target `App` واستدعاء `MishkahIOSNativeBridge.shared.attach(to: bridge!.webView!)` داخل `CAPBridgeViewController`، ثم دمج مفاتيح [Info.plist.additions.xml](./Info.plist.additions.xml).
5. إنشاء **Widget Extension** جديد (مع تفعيل **Include Live Activity** و**Include Control**) وإضافة `MishkahPrayerLiveActivity.swift` و`MishkahControlCenterWidgets.swift` و`MishkahAppIntents.swift` إليه وتسجيل `MishkahPrayerHomeWidget` و`MishkahInteractiveTasbihWidget` و`MishkahKhatmahRingWidget` و`MishkahStandByControlWidget` في `WidgetBundle`.
6. لساعة آبل، أنشئ Target من نوع **watchOS App** وأضف [MishkahWatchExtension.swift](./MishkahWatchExtension.swift) و[MishkahControlCenterWidgets.swift](./MishkahControlCenterWidgets.swift).
