# دليل بناء تطبيق مِشكاة الأصلي لـ iOS 18 & iOS 26 & watchOS 11 (`v5.3.0`)

يحتوي هذا المجلد على جميع الامتدادات الأصلية الجاهزة بـ **Swift 6** لدعم أحدث مزايا iOS 17 / 18 / 26 وساعة Apple Watch:
- **Dynamic Island + Live Activities + StandBy**: عبر [MishkahPrayerLiveActivity.swift](./MishkahPrayerLiveActivity.swift)
- **Interactive Home & Lock Screen Tasbih Widget + Khatmah Ring + Control Center Controls (iOS 18/26)**: عبر [MishkahControlCenterWidgets.swift](./MishkahControlCenterWidgets.swift)
- **Siri & Apple Intelligence App Intents + iPhone Action Button + StandBy Intent**: عبر [MishkahAppIntents.swift](./MishkahAppIntents.swift)
- **CoreHaptics Crystal Engine + CoreSpotlight Indexing + Face ID / Touch ID + WakeLock + App Group Sync**: عبر [MishkahIOSBridgePlugin.swift](./MishkahIOSBridgePlugin.swift)
- **Apple Watch Companion App & Watch Face Complications (`watchOS 10 / 11` + Digital Crown Haptic Tasbih)**: عبر [MishkahWatchExtension.swift](./MishkahWatchExtension.swift)

## خطوات التفعيل على جهاز macOS مع Xcode 16+:
1. تثبيت حزمة Capacitor iOS ومزامنة الويب:
   ```bash
   npm install @capacitor/ios
   npm run build:capacitor
   npx cap add ios
   npx cap sync ios
   ```
2. فتح المشروع في Xcode (`npx cap open ios`) وتفعيل **App Groups** (`group.app.mishkah.spiritual`) لكل من تطبيق `App` وامتداد `WidgetExtension` و`WatchApp`.
3. إضافة `MishkahIOSBridgePlugin.swift` و`MishkahAppIntents.swift` إلى Target `App` واستدعاء `MishkahIOSNativeBridge.shared.attach(to: bridge!.webView!)` داخل `CAPBridgeViewController`، ثم دمج مفاتيح [Info.plist.additions.xml](./Info.plist.additions.xml).
4. إنشاء **Widget Extension** جديد (مع تفعيل **Include Live Activity** و**Include Control**) وإضافة `MishkahPrayerLiveActivity.swift` و`MishkahControlCenterWidgets.swift` و`MishkahAppIntents.swift` إليه وتسجيل `MishkahPrayerHomeWidget` و`MishkahInteractiveTasbihWidget` و`MishkahKhatmahRingWidget` و`MishkahStandByControlWidget` في `WidgetBundle`.
5. لساعة آبل، أنشئ Target من نوع **watchOS App** وأضف [MishkahWatchExtension.swift](./MishkahWatchExtension.swift) و[MishkahControlCenterWidgets.swift](./MishkahControlCenterWidgets.swift).
