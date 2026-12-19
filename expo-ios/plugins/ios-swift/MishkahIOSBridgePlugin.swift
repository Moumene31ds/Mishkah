import ActivityKit
import AudioToolbox
import AuthenticationServices
import AVFoundation
import CoreHaptics
import CoreLocation
import CoreSpotlight
import CryptoKit
import Foundation
import LocalAuthentication
import Network
import UIKit
import UserNotifications
import WebKit
import WidgetKit

/// Bridges iOS 18 / iOS 26 Native capabilities (Interactive Dynamic Island Live Activities, APNs Live Activity Push Tokens,
/// CoreLocation True-North Qibla Heading, CoreHaptics Crystal Engine, CoreSpotlight Indexing, Face ID / Touch ID,
/// Sign in with Apple, Interactive Notification Actions, Native Share/Export Sheets, Safe-Area & Dynamic Type Sync,
/// Native Edge-Swipe Back, NWPathMonitor Reachability, Quick Actions, WidgetKit App Group Sync, WakeLock & Privacy Shield)
/// to window.MishkahNativeOS.
@MainActor
public final class MishkahIOSNativeBridge: NSObject,
    WKScriptMessageHandler,
    CLLocationManagerDelegate,
    UNUserNotificationCenterDelegate,
    ASAuthorizationControllerDelegate,
    ASAuthorizationControllerPresentationContextProviding,
    UIGestureRecognizerDelegate
{
    public static let shared = MishkahIOSNativeBridge()

    private weak var webView: WKWebView?
    private var privacyBlurOverlay: UIVisualEffectView?
    private var screenSecureEnabled = false
    private var hapticEngine: CHHapticEngine?
    private var locationManager: CLLocationManager?
    private var liveActivityTokenTask: Task<Void, Never>?
    private var pushToStartTokenTask: Task<Void, Never>?
    private var audioPreviewPlayer: AVAudioPlayer?
    private var pathMonitor: NWPathMonitor?
    private var isNetworkReachable: Bool = true
    private var edgeBackRecognizer: UIScreenEdgePanGestureRecognizer?
    private var currentAppLangTag: String = "ar"

    // Pending Sign in with Apple request state
    private var pendingAppleAuthRequestId: String?
    private var pendingAppleAuthNonce: String?

    public func attach(to webView: WKWebView) {
        self.webView = webView
        let controller = webView.configuration.userContentController
        controller.removeScriptMessageHandler(forName: "mishkahOS")
        controller.add(self, name: "mishkahOS")

        UNUserNotificationCenter.current().delegate = self

        prepareCoreHaptics()
        indexSpotlightShortcuts()
        observePushToStartLiveActivityToken()
        startNetworkReachabilityMonitor()
        installEdgeBackGesture(on: webView)

        let laCtx = LAContext()
        let bioSupported = laCtx.canEvaluatePolicy(.deviceOwnerAuthentication, error: nil)
        var dynamicIslandSupported = false
        if #available(iOS 16.2, *) {
            dynamicIslandSupported = ActivityAuthorizationInfo().areActivitiesEnabled
        }
        let headingSupported = CLLocationManager.headingAvailable()
        let appVersion = Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "7.0.0"
        let buildNumber = Int(Bundle.main.infoDictionary?["CFBundleVersion"] as? String ?? "700") ?? 700
        let initialInsetsJson = currentSafeAreaInsetsJson()
        let initialTextScale = currentDynamicTypeScale()

        let ud = UserDefaults(suiteName: MishkahSharedStore.suiteName) ?? .standard
        currentAppLangTag = ud.string(forKey: "mishkah_app_locale") ?? "ar"
        let pendingSheet = ud.string(forKey: "mishkah_pending_sheet") ?? ""
        let pendingAction = ud.string(forKey: "mishkah_pending_action") ?? ""
        if !pendingSheet.isEmpty || !pendingAction.isEmpty {
            ud.removeObject(forKey: "mishkah_pending_sheet")
            ud.removeObject(forKey: "mishkah_pending_action")
        }

        let initialWidgetSyncLiteral = jsonStringLiteral(consumeWidgetActionsSnapshotJson())
        let initialDeepLinkLiteral = jsonStringLiteral(encodeJsonObject(["sheet": pendingSheet, "action": pendingAction]))

        let bootstrapJS = """
        window.__mishkahPendingIOSDeepLinkJson = \(initialDeepLinkLiteral);
        window.__mishkahPendingIOSWidgetSyncJson = \(initialWidgetSyncLiteral);
        window.__mishkahIOSSafeInsets = \(initialInsetsJson);
        window.__mishkahIOSOnline = \(isNetworkReachable ? "true" : "false");
        try {
          document.documentElement.style.setProperty('--ios-text-scale', '\(String(format: "%.2f", initialTextScale))');
        } catch (e) {}
        window.MishkahNativeOS = {
          getCapabilitiesJson: function() {
            return JSON.stringify({
              platform: 'ios',
              release: '\(UIDevice.current.systemVersion)',
              supportsLiveUpdates: \(dynamicIslandSupported ? "true" : "false"),
              supportsDynamicIsland: \(dynamicIslandSupported ? "true" : "false"),
              supportsOngoingCountdown: true,
              supportsBiometrics: \(bioSupported ? "true" : "false"),
              supportsNativeCompass: \(headingSupported ? "true" : "false"),
              supportsExactAlarms: true,
              supportsPinWidget: false,
              supportsPerAppLanguage: true,
              supportsScreenCaptureDetection: true,
              supportsQuickTile: true,
              supportsEdgeToEdge: true,
              supportsPredictiveBack: true,
              supportsMaterialYouIcon: false,
              supportsSignInWithApple: true,
              isLargeScreenOrFoldable: \(UIDevice.current.userInterfaceIdiom == .pad ? "true" : "false"),
              model: '\(sanitizeJSString(UIDevice.current.model))'
            });
          },
          getAppVersionInfoJson: function() {
            return JSON.stringify({
              versionName: '\(sanitizeJSString(appVersion))',
              versionCode: \(buildNumber),
              packageName: '\(sanitizeJSString(Bundle.main.bundleIdentifier ?? "app.mishkah.spiritual"))',
              platform: 'ios'
            });
          },
          getSafeAreaInsetsJson: function() {
            return JSON.stringify(window.__mishkahIOSSafeInsets || { top: 0, right: 0, bottom: 0, left: 0 });
          },
          isOnline: function() {
            return window.__mishkahIOSOnline !== false;
          },
          canScheduleExactAlarms: function() {
            return true;
          },
          triggerHaptic: function(pattern) {
            window.webkit.messageHandlers.mishkahOS.postMessage({ action: 'haptic', pattern: String(pattern || 'tick') });
          },
          setWakeLock: function(enabled) {
            window.webkit.messageHandlers.mishkahOS.postMessage({ action: 'wakeLock', enabled: !!enabled });
          },
          setKeepScreenOn: function(enabled) {
            window.webkit.messageHandlers.mishkahOS.postMessage({ action: 'wakeLock', enabled: !!enabled });
          },
          setAppLanguage: function(langTag) {
            window.webkit.messageHandlers.mishkahOS.postMessage({ action: 'setAppLanguage', langTag: String(langTag || 'ar') });
          },
          setStatusBarLightIcons: function(lightIcons) {
            window.webkit.messageHandlers.mishkahOS.postMessage({ action: 'setStatusBarLightIcons', lightIcons: !!lightIcons });
          },
          updateLivePrayerState: function(json) {
            window.webkit.messageHandlers.mishkahOS.postMessage({ action: 'updateLivePrayer', payload: json });
          },
          scheduleExactPrayerAlarmUltra: function(prayerKey, triggerEpochMs, soundRaw, title, body, autoDnd, useAlarmStream, vibrationPattern, galaxyWatchBridge, snoozeMinutes, fullScreenWake) {
            window.webkit.messageHandlers.mishkahOS.postMessage({
              action: 'scheduleTimeSensitivePrayer',
              prayerKey: String(prayerKey || 'prayer'),
              triggerEpochMs: Number(triggerEpochMs || 0),
              soundRaw: String(soundRaw || ''),
              title: String(title || ''),
              body: String(body || ''),
              timeSensitive: true,
              snoozeMinutes: Number(snoozeMinutes || 5)
            });
            return true;
          },
          cancelPrayerAlarm: function(prayerKey) {
            window.webkit.messageHandlers.mishkahOS.postMessage({
              action: 'cancelPrayerNotification',
              prayerKey: String(prayerKey || 'prayer')
            });
          },
          stopLiveUpdateNotification: function() {
            window.webkit.messageHandlers.mishkahOS.postMessage({ action: 'stopLiveActivity' });
          },
          startQiblaSensor: function(lat, lon, alt) {
            window.webkit.messageHandlers.mishkahOS.postMessage({ action: 'startCompass', lat: lat, lon: lon, alt: alt });
            return \(headingSupported ? "true" : "false");
          },
          stopQiblaSensor: function() {
            window.webkit.messageHandlers.mishkahOS.postMessage({ action: 'stopCompass' });
          },
          updateDynamicShortcuts: function(nextPrayerTitle, lastSurahName, lastSurahNumber) {
            window.webkit.messageHandlers.mishkahOS.postMessage({
              action: 'updateShortcuts',
              nextPrayerTitle: String(nextPrayerTitle || ''),
              lastSurahName: String(lastSurahName || ''),
              lastSurahNumber: Number(lastSurahNumber || 0)
            });
          },
          authenticateBiometric: function(requestId, title, subtitle) {
            window.webkit.messageHandlers.mishkahOS.postMessage({
              action: 'biometric',
              requestId: requestId,
              title: title,
              subtitle: subtitle
            });
          },
          signInWithApple: function(requestId) {
            window.webkit.messageHandlers.mishkahOS.postMessage({
              action: 'signInWithApple',
              requestId: String(requestId || '')
            });
          },
          signInWithGoogle: function(requestId, webClientId, forceAccountPicker) {
            window.webkit.messageHandlers.mishkahOS.postMessage({
              action: 'signInWithGoogle',
              requestId: String(requestId || ''),
              webClientId: String(webClientId || ''),
              forceAccountPicker: !!forceAccountPicker
            });
          },
          signOutGoogleNative: function() {
            window.webkit.messageHandlers.mishkahOS.postMessage({ action: 'signOutGoogleNative' });
          },
          exportJsonBackup: function(jsonContent, fileName) {
            window.webkit.messageHandlers.mishkahOS.postMessage({
              action: 'exportJsonBackup',
              jsonContent: String(jsonContent || ''),
              fileName: String(fileName || 'mishkah-backup.json')
            });
            return true;
          },
          shareImageBase64: function(base64Png, fileName, title, text) {
            window.webkit.messageHandlers.mishkahOS.postMessage({
              action: 'shareImageBase64',
              base64Png: String(base64Png || ''),
              fileName: String(fileName || 'mishkah-card.png'),
              title: String(title || 'مِشكاة'),
              text: String(text || '')
            });
            return true;
          },
          previewSystemRingtone: function(soundSpec) {
            window.webkit.messageHandlers.mishkahOS.postMessage({
              action: 'previewRingtone',
              soundSpec: String(soundSpec || '')
            });
          },
          stopSystemRingtone: function() {
            window.webkit.messageHandlers.mishkahOS.postMessage({ action: 'stopRingtone' });
          },
          consumePendingDeepLinkJson: function() {
            var val = window.__mishkahPendingIOSDeepLinkJson || '';
            window.__mishkahPendingIOSDeepLinkJson = '';
            return val;
          },
          consumePendingDeepLink: function() {
            return '';
          },
          consumeWidgetActionsJson: function() {
            var val = window.__mishkahPendingIOSWidgetSyncJson || '';
            window.__mishkahPendingIOSWidgetSyncJson = '';
            return val;
          },
          openSystemAppSettings: function() {
            window.webkit.messageHandlers.mishkahOS.postMessage({ action: 'openSettings' });
          }
        };
        window.MishkahNativeSecurity = {
          setScreenSecure: function(enabled) {
            window.webkit.messageHandlers.mishkahOS.postMessage({ action: 'setScreenSecure', enabled: !!enabled });
          }
        };
        """
        let script = WKUserScript(source: bootstrapJS, injectionTime: .atDocumentStart, forMainFrameOnly: true)
        controller.addUserScript(script)

        NotificationCenter.default.removeObserver(self)

        NotificationCenter.default.addObserver(
            self,
            selector: #selector(handleScreenshotTaken),
            name: UIApplication.userDidTakeScreenshotNotification,
            object: nil
        )
        NotificationCenter.default.addObserver(
            self,
            selector: #selector(handleAppWillResignActive),
            name: UIApplication.willResignActiveNotification,
            object: nil
        )
        NotificationCenter.default.addObserver(
            self,
            selector: #selector(handleAppDidBecomeActive),
            name: UIApplication.didBecomeActiveNotification,
            object: nil
        )
        NotificationCenter.default.addObserver(
            self,
            selector: #selector(handleOrientationOrMetricsChange),
            name: UIDevice.orientationDidChangeNotification,
            object: nil
        )
        NotificationCenter.default.addObserver(
            self,
            selector: #selector(handleContentSizeCategoryChange),
            name: UIContentSizeCategory.didChangeNotification,
            object: nil
        )

        // Sync initial safe area & Dynamic Type once view hierarchy attaches
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.15) { [weak self] in
            self?.syncSafeAreaInsetsToJS()
            self?.syncDynamicTypeToJS()
        }
    }

    // MARK: - Safe Area Insets, Dynamic Type & Reachability

    private func currentSafeAreaInsetsJson() -> String {
        let insets = activeKeyWindow()?.safeAreaInsets ?? webView?.safeAreaInsets ?? .zero
        return String(
            format: "{\"top\":%.1f,\"right\":%.1f,\"bottom\":%.1f,\"left\":%.1f}",
            insets.top,
            insets.right,
            insets.bottom,
            insets.left
        )
    }

    public func syncSafeAreaInsetsToJS() {
        let json = currentSafeAreaInsetsJson()
        let js = """
        window.__mishkahIOSSafeInsets = \(json);
        window.dispatchEvent(new CustomEvent('mishkah-ios-safe-insets', { detail: \(json) }));
        """
        webView?.evaluateJavaScript(js, completionHandler: nil)
    }

    private func currentDynamicTypeScale() -> Double {
        let category = UIApplication.shared.preferredContentSizeCategory
        switch category {
        case .extraSmall: return 0.88
        case .small: return 0.93
        case .medium: return 0.97
        case .large: return 1.00
        case .extraLarge: return 1.06
        case .extraExtraLarge: return 1.12
        case .extraExtraExtraLarge: return 1.18
        case .accessibilityMedium: return 1.22
        case .accessibilityLarge, .accessibilityExtraLarge, .accessibilityExtraExtraLarge, .accessibilityExtraExtraExtraLarge:
            return 1.28
        default:
            return 1.00
        }
    }

    private func syncDynamicTypeToJS() {
        let scale = currentDynamicTypeScale()
        let formatted = String(format: "%.2f", scale)
        let js = """
        document.documentElement.style.setProperty('--ios-text-scale', '\(formatted)');
        window.dispatchEvent(new CustomEvent('mishkah-ios-dynamic-type', { detail: { scale: \(formatted) } }));
        """
        webView?.evaluateJavaScript(js, completionHandler: nil)
    }

    private func startNetworkReachabilityMonitor() {
        pathMonitor?.cancel()
        let monitor = NWPathMonitor()
        monitor.pathUpdateHandler = { [weak self] path in
            let online = path.status == .satisfied
            Task { @MainActor [weak self] in
                guard let self else { return }
                self.isNetworkReachable = online
                let js = "window.__mishkahIOSOnline = \(online ? "true" : "false");"
                self.webView?.evaluateJavaScript(js, completionHandler: nil)
            }
        }
        monitor.start(queue: DispatchQueue(label: "app.mishkah.network.monitor"))
        pathMonitor = monitor
    }

    // MARK: - Native Interactive Edge-Swipe Back Gesture

    private func installEdgeBackGesture(on webView: WKWebView) {
        if let existing = edgeBackRecognizer {
            webView.removeGestureRecognizer(existing)
        }
        let gesture = UIScreenEdgePanGestureRecognizer(target: self, action: #selector(handleEdgeBackPan(_:)))
        let isRTL = currentAppLangTag.hasPrefix("ar") || currentAppLangTag.hasPrefix("ur")
        gesture.edges = isRTL ? .right : .left
        gesture.delegate = self
        webView.addGestureRecognizer(gesture)
        edgeBackRecognizer = gesture
    }

    @objc private func handleEdgeBackPan(_ gesture: UIScreenEdgePanGestureRecognizer) {
        guard gesture.state == .ended else { return }
        let translation = gesture.translation(in: gesture.view)
        let velocity = gesture.velocity(in: gesture.view)
        let isRTL = gesture.edges == .right
        let dx = isRTL ? -translation.x : translation.x
        let vx = isRTL ? -velocity.x : velocity.x
        if dx > 56 || vx > 420 {
            playCrystalCoreHaptic(patternName: "tick")
            webView?.evaluateJavaScript(
                "window.dispatchEvent(new CustomEvent('mishkah-ios-edge-back'));",
                completionHandler: nil
            )
        }
    }

    public func gestureRecognizer(
        _ gestureRecognizer: UIGestureRecognizer,
        shouldRecognizeSimultaneouslyWith otherGestureRecognizer: UIGestureRecognizer
    ) -> Bool {
        // Avoid interfering with horizontal carousels or other edge gestures; allow vertical scrolling alongside
        if let pan = otherGestureRecognizer as? UIPanGestureRecognizer {
            let v = pan.velocity(in: pan.view)
            return abs(v.y) > abs(v.x)
        }
        return false
    }

    // MARK: - Widget Actions Sync & Live Activity Tokens

    private func consumeWidgetActionsSnapshotJson() -> String {
        let ud = UserDefaults(suiteName: MishkahSharedStore.suiteName) ?? .standard
        let delta = max(0, ud.integer(forKey: "mishkah_widget_tasbih_delta"))
        let tasbihReset = ud.bool(forKey: "mishkah_widget_tasbih_reset")
        let logged = ud.bool(forKey: "mishkah_widget_logged_prayer")
        let quietDirty = ud.bool(forKey: "mishkah_mosque_quiet_dirty")
        let quietUntil = ud.double(forKey: "mishkah_mosque_quiet_until_ms")

        if delta == 0 && !tasbihReset && !logged && !quietDirty {
            return ""
        }
        ud.set(0, forKey: "mishkah_widget_tasbih_delta")
        ud.set(false, forKey: "mishkah_widget_tasbih_reset")
        ud.set(false, forKey: "mishkah_widget_logged_prayer")
        ud.set(false, forKey: "mishkah_mosque_quiet_dirty")

        var payload: [String: Any] = [:]
        if tasbihReset {
            payload["tasbihCount"] = 0
        } else if delta > 0 {
            payload["tasbihDelta"] = delta
        }
        if logged { payload["loggedPrayerNow"] = true }
        if quietDirty {
            payload["mosqueQuietUntilMs"] = quietUntil.isFinite && quietUntil > 0 ? Int64(quietUntil) : 0
        }

        return encodeJsonObject(payload)
    }

    private func observePushToStartLiveActivityToken() {
        if #available(iOS 17.2, *) {
            pushToStartTokenTask?.cancel()
            pushToStartTokenTask = Task { [weak self] in
                for await tokenData in Activity<MishkahPrayerAttributes>.pushToStartTokenUpdates {
                    let hex = tokenData.map { String(format: "%02x", $0) }.joined()
                    await MainActor.run {
                        self?.emitLiveActivityTokenToJS(kind: "pushToStart", tokenHex: hex)
                    }
                }
            }
        }
    }

    @available(iOS 16.2, *)
    private func observeActivityUpdateToken(_ activity: Activity<MishkahPrayerAttributes>) {
        liveActivityTokenTask?.cancel()
        liveActivityTokenTask = Task { [weak self] in
            for await tokenData in activity.pushTokenUpdates {
                let hex = tokenData.map { String(format: "%02x", $0) }.joined()
                await MainActor.run {
                    self?.emitLiveActivityTokenToJS(kind: "update", tokenHex: hex)
                }
            }
        }
    }

    private func emitLiveActivityTokenToJS(kind: String, tokenHex: String) {
        let js = "window.dispatchEvent(new CustomEvent('mishkah-ios-live-activity-token', { detail: { kind: '\(kind)', token: '\(tokenHex)' } }));"
        webView?.evaluateJavaScript(js, completionHandler: nil)
    }

    // MARK: - CoreHaptics Crystal Engine

    private func prepareCoreHaptics() {
        guard CHHapticEngine.capabilitiesForHardware().supportsHaptics else { return }
        let engine = try? CHHapticEngine()
        engine?.resetHandler = { [weak self] in
            Task { @MainActor [weak self] in
                try? self?.hapticEngine?.start()
            }
        }
        engine?.stoppedHandler = { [weak self] reason in
            if reason == .audioSessionInterrupt || reason == .applicationSuspended || reason == .idleTimeout {
                Task { @MainActor [weak self] in
                    try? self?.hapticEngine?.start()
                }
            }
        }
        hapticEngine = engine
        try? hapticEngine?.start()
    }

    private func playCrystalCoreHaptic(patternName: String) {
        guard CHHapticEngine.capabilitiesForHardware().supportsHaptics else {
            let gen = UIImpactFeedbackGenerator(style: patternName == "heavy" ? .medium : .light)
            gen.impactOccurred()
            return
        }
        try? hapticEngine?.start()
        var events: [CHHapticEvent] = []
        if patternName == "milestone" {
            let notes: [(TimeInterval, Float, Float)] = [
                (0.0, 0.65, 0.85),
                (0.08, 0.80, 0.90),
                (0.18, 1.00, 0.95)
            ]
            for (t, intensity, sharpness) in notes {
                events.append(
                    CHHapticEvent(
                        eventType: .hapticTransient,
                        parameters: [
                            CHHapticEventParameter(parameterID: .hapticIntensity, value: intensity),
                            CHHapticEventParameter(parameterID: .hapticSharpness, value: sharpness)
                        ],
                        relativeTime: t
                    )
                )
            }
        } else {
            let intensity: Float = patternName == "heavy" ? 0.82 : 0.52
            events.append(
                CHHapticEvent(
                    eventType: .hapticTransient,
                    parameters: [
                        CHHapticEventParameter(parameterID: .hapticIntensity, value: intensity),
                        CHHapticEventParameter(parameterID: .hapticSharpness, value: 0.88)
                    ],
                    relativeTime: 0
                )
            )
        }
        if let pattern = try? CHHapticPattern(events: events, parameters: []),
           let player = try? hapticEngine?.makePlayer(with: pattern) {
            try? player.start(atTime: 0)
        }
    }

    // MARK: - CoreSpotlight Indexing

    private func indexSpotlightShortcuts() {
        let entries: [(id: String, title: String, desc: String, keywords: [String])] = [
            ("mishkah://open?sheet=quran&surah=18", "سورة الكهف — مصحف مِشكاة", "قراءة واستماع وتدبر سورة الكهف بالتجويد الملون", ["الكهف", "قرآن", "الجمعة", "Kahf"]),
            ("mishkah://open?sheet=quran&surah=67", "سورة الملك — ورد النوم", "قراءة سورة الملك قبل النوم بالرسم العثماني", ["الملك", "نوم", "تبارك", "Mulk"]),
            ("mishkah://open?sheet=quran&surah=36", "سورة يس — مصحف مِشكاة", "تلاوة وتفسير سورة يس أوفلاين", ["يس", "قرآن", "Yaseen"]),
            ("mishkah://open?sheet=qibla", "بوصلة القبلة AR — مِشكاة", "اتجاه الكعبة المشرفة بالواقع المعزز والشمال الحقيقي", ["القبلة", "الكعبة", "Qibla"]),
            ("mishkah://open?sheet=standby", "وضع الاستعداد الليلي StandBy — مِشكاة", "ساعة السرير الليلية بالطيف الأحمر لعدّاد الفجر والمسبحة", ["StandBy", "الفجر", "مسبحة"])
        ]

        let items = entries.map { item -> CSSearchableItem in
            let attr = CSSearchableItemAttributeSet(contentType: .text)
            attr.title = item.title
            attr.contentDescription = item.desc
            attr.keywords = item.keywords
            return CSSearchableItem(uniqueIdentifier: item.id, domainIdentifier: "app.mishkah.spiritual", attributeSet: attr)
        }
        CSSearchableIndex.default().indexSearchableItems(items, completionHandler: nil)
    }

    // MARK: - CoreLocation True-North Qibla Heading Sensor

    private func startTrueNorthCompass() {
        guard CLLocationManager.headingAvailable() else { return }
        if locationManager == nil {
            let mgr = CLLocationManager()
            mgr.delegate = self
            mgr.headingFilter = 1.0
            locationManager = mgr
        }
        if let mgr = locationManager {
            if mgr.authorizationStatus == .notDetermined {
                mgr.requestWhenInUseAuthorization()
            }
            mgr.startUpdatingLocation()
            mgr.startUpdatingHeading()
        }
    }

    private func stopTrueNorthCompass() {
        locationManager?.stopUpdatingHeading()
        locationManager?.stopUpdatingLocation()
    }

    nonisolated public func locationManager(_ manager: CLLocationManager, didUpdateHeading newHeading: CLHeading) {
        // Ignore uncalibrated/invalid heading updates (-1) that cause wild Qibla rotation
        guard newHeading.headingAccuracy >= 0 else { return }
        let heading = newHeading.trueHeading >= 0 ? newHeading.trueHeading : newHeading.magneticHeading
        let isTrueNorth = newHeading.trueHeading >= 0
        let accuracy = newHeading.headingAccuracy
        Task { @MainActor [weak self] in
            let js = "window.dispatchEvent(new CustomEvent('mishkah-compass-update', { detail: { azimuth: \(heading), accuracy: \(accuracy), trueNorth: \(isTrueNorth ? "true" : "false") } }));"
            self?.webView?.evaluateJavaScript(js, completionHandler: nil)
        }
    }

    // MARK: - Dynamic Home Screen Shortcuts

    private func applyDynamicHomeShortcuts(nextPrayer: String, lastSurah: String, surahNum: Int) {
        var items: [UIApplicationShortcutItem] = [
            UIApplicationShortcutItem(
                type: "app.mishkah.qibla",
                localizedTitle: "بوصلة القبلة AR",
                localizedSubtitle: nextPrayer,
                icon: UIApplicationShortcutIcon(systemImageName: "safari.fill"),
                userInfo: ["sheet": "qibla" as NSSecureCoding]
            ),
            UIApplicationShortcutItem(
                type: "app.mishkah.standby",
                localizedTitle: "الاستعداد الليلي StandBy",
                localizedSubtitle: "طيف أحمر · مسبحة السحر",
                icon: UIApplicationShortcutIcon(systemImageName: "bed.double.fill"),
                userInfo: ["sheet": "standby" as NSSecureCoding]
            )
        ]
        if surahNum > 0 && !lastSurah.isEmpty {
            items.insert(
                UIApplicationShortcutItem(
                    type: "app.mishkah.quran",
                    localizedTitle: "متابعة \(lastSurah)",
                    localizedSubtitle: "المصحف الشريف",
                    icon: UIApplicationShortcutIcon(systemImageName: "book.closed.fill"),
                    userInfo: ["sheet": "quran" as NSSecureCoding, "surah": NSNumber(value: surahNum)]
                ),
                at: 0
            )
        }
        UIApplication.shared.shortcutItems = items
    }

    // MARK: - Lifecycle & Privacy Shield Observers

    @objc private func handleScreenshotTaken() {
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(
                "window.dispatchEvent(new CustomEvent('mishkah-screen-capture'));",
                completionHandler: nil
            )
        }
    }

    @objc private func handleAppWillResignActive() {
        guard screenSecureEnabled, let window = webView?.window else { return }
        if privacyBlurOverlay == nil {
            let blur = UIVisualEffectView(effect: UIBlurEffect(style: .systemUltraThinMaterialDark))
            blur.frame = window.bounds
            blur.autoresizingMask = [.flexibleWidth, .flexibleHeight]
            window.addSubview(blur)
            privacyBlurOverlay = blur
        }
    }

    @objc private func handleAppDidBecomeActive() {
        privacyBlurOverlay?.removeFromSuperview()
        privacyBlurOverlay = nil
        syncSafeAreaInsetsToJS()
        syncDynamicTypeToJS()

        let ud = UserDefaults(suiteName: MishkahSharedStore.suiteName) ?? .standard
        let pendingSheet = ud.string(forKey: "mishkah_pending_sheet") ?? ""
        let pendingAction = ud.string(forKey: "mishkah_pending_action") ?? ""
        if !pendingSheet.isEmpty || !pendingAction.isEmpty {
            ud.removeObject(forKey: "mishkah_pending_sheet")
            ud.removeObject(forKey: "mishkah_pending_action")
            let deepLiteral = jsonStringLiteral(encodeJsonObject(["sheet": pendingSheet, "action": pendingAction]))
            let deepJS = "window.__mishkahPendingIOSDeepLinkJson = \(deepLiteral); window.dispatchEvent(new CustomEvent('mishkah-native-deeplink', { detail: { sheet: \(jsonStringLiteral(pendingSheet)), action: \(jsonStringLiteral(pendingAction)) } }));"
            webView?.evaluateJavaScript(deepJS, completionHandler: nil)
        }

        let syncJson = consumeWidgetActionsSnapshotJson()
        if !syncJson.isEmpty {
            let js = "window.__mishkahPendingIOSWidgetSyncJson = \(jsonStringLiteral(syncJson)); window.dispatchEvent(new CustomEvent('mishkah-ios-widget-sync'));"
            webView?.evaluateJavaScript(js, completionHandler: nil)
        }
    }

    @objc private func handleOrientationOrMetricsChange() {
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.12) { [weak self] in
            self?.syncSafeAreaInsetsToJS()
        }
    }

    @objc private func handleContentSizeCategoryChange() {
        syncDynamicTypeToJS()
    }

    // MARK: - WKScriptMessageHandler Dispatch

    public func userContentController(
        _ userContentController: WKUserContentController,
        didReceive message: WKScriptMessage
    ) {
        guard let body = message.body as? [String: Any],
              let action = body["action"] as? String else { return }

        switch action {
        case "haptic":
            let pattern = body["pattern"] as? String ?? "tick"
            playCrystalCoreHaptic(patternName: pattern)
        case "wakeLock":
            UIApplication.shared.isIdleTimerDisabled = (body["enabled"] as? Bool) ?? false
        case "setAppLanguage":
            let langTag = body["langTag"] as? String ?? "ar"
            currentAppLangTag = langTag
            let ud = UserDefaults(suiteName: MishkahSharedStore.suiteName) ?? .standard
            ud.set(langTag, forKey: "mishkah_app_locale")
            UserDefaults.standard.set([langTag], forKey: "AppleLanguages")
            WidgetCenter.shared.reloadAllTimelines()
            if let webView {
                installEdgeBackGesture(on: webView)
            }
        case "setStatusBarLightIcons":
            let lightIcons = (body["lightIcons"] as? Bool) ?? true
            NotificationCenter.default.post(
                name: Notification.Name("MishkahStatusBarStyleChanged"),
                object: nil,
                userInfo: ["lightIcons": lightIcons]
            )
        case "updateLivePrayer":
            if let json = body["payload"] as? String {
                handleUpdateLivePrayer(json)
            }
        case "stopLiveActivity":
            stopAllLiveActivities()
        case "startCompass":
            startTrueNorthCompass()
        case "stopCompass":
            stopTrueNorthCompass()
        case "updateShortcuts":
            let np = body["nextPrayerTitle"] as? String ?? ""
            let ls = body["lastSurahName"] as? String ?? ""
            let sn = body["lastSurahNumber"] as? Int ?? 0
            applyDynamicHomeShortcuts(nextPrayer: np, lastSurah: ls, surahNum: sn)
        case "biometric":
            let requestId = body["requestId"] as? String ?? ""
            let subtitle = body["subtitle"] as? String ?? "فتح درع خصوصية مِشكاة"
            authenticateFaceOrTouchID(requestId: requestId, reason: subtitle)
        case "signInWithApple":
            let requestId = body["requestId"] as? String ?? ""
            startSignInWithApple(requestId: requestId)
        case "signInWithGoogle":
            let requestId = body["requestId"] as? String ?? ""
            let webClientId = body["webClientId"] as? String ?? ""
            let forcePicker = (body["forceAccountPicker"] as? Bool) ?? false
            NotificationCenter.default.post(
                name: Notification.Name("MishkahIOSGoogleSignInRequested"),
                object: nil,
                userInfo: [
                    "requestId": requestId,
                    "webClientId": webClientId,
                    "forceAccountPicker": forcePicker
                ]
            )
        case "signOutGoogleNative":
            NotificationCenter.default.post(
                name: Notification.Name("MishkahIOSGoogleSignOutRequested"),
                object: nil
            )
        case "exportJsonBackup":
            let jsonContent = body["jsonContent"] as? String ?? ""
            let fileName = body["fileName"] as? String ?? "mishkah-backup.json"
            presentJsonBackupShareSheet(jsonContent: jsonContent, fileName: fileName)
        case "shareImageBase64":
            let base64Png = body["base64Png"] as? String ?? ""
            let fileName = body["fileName"] as? String ?? "mishkah-card.png"
            let text = body["text"] as? String ?? ""
            presentBase64ImageShareSheet(base64Png: base64Png, fileName: fileName, text: text)
        case "previewRingtone":
            let soundSpec = body["soundSpec"] as? String ?? ""
            previewBundledSound(soundSpec: soundSpec)
        case "stopRingtone":
            stopBundledSoundPreview()
        case "setScreenSecure":
            screenSecureEnabled = (body["enabled"] as? Bool) ?? false
        case "openSettings":
            if let url = URL(string: UIApplication.openSettingsURLString) {
                UIApplication.shared.open(url)
            }
        case "scheduleTimeSensitivePrayer":
            let prayerKey = body["prayerKey"] as? String ?? "prayer"
            let epochMs = (body["triggerEpochMs"] as? NSNumber)?.doubleValue ?? 0
            let title = body["title"] as? String ?? "مِشكاة"
            let notifBody = body["body"] as? String ?? ""
            let soundRaw = body["soundRaw"] as? String ?? ""
            scheduleTimeSensitivePrayerNotification(
                prayerKey: prayerKey,
                triggerEpochMs: epochMs,
                title: title,
                body: notifBody,
                soundRaw: soundRaw
            )
        case "cancelPrayerNotification":
            let prayerKey = body["prayerKey"] as? String ?? "prayer"
            UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: ["mishkah_prayer_\(prayerKey)"])
        default:
            break
        }
    }

    // MARK: - Time-Sensitive Prayer Notifications & Interactive Action Delegate

    private func scheduleTimeSensitivePrayerNotification(
        prayerKey: String,
        triggerEpochMs: Double,
        title: String,
        body: String,
        soundRaw: String
    ) {
        let interval = (triggerEpochMs / 1000.0) - Date().timeIntervalSince1970
        guard interval > 2 else { return }

        let center = UNUserNotificationCenter.current()
        let prayedAction = UNNotificationAction(identifier: "MARK_PRAYED", title: "صليتُ ✓", options: [])
        let snoozeAction = UNNotificationAction(identifier: "SNOOZE_5M", title: "غفوة 5د", options: [])
        let quietAction = UNNotificationAction(identifier: "MOSQUE_QUIET", title: "سكون المسجد", options: [])
        let category = UNNotificationCategory(
            identifier: "MISHKAH_PRAYER_ACTIONS",
            actions: [prayedAction, snoozeAction, quietAction],
            intentIdentifiers: [],
            options: [.customDismissAction]
        )
        // Merge with existing categories instead of overwriting Expo/Capacitor categories
        center.getNotificationCategories { existing in
            var merged = existing.filter { $0.identifier != "MISHKAH_PRAYER_ACTIONS" }
            merged.insert(category)
            center.setNotificationCategories(merged)
        }

        let content = UNMutableNotificationContent()
        content.title = title
        content.body = body
        content.categoryIdentifier = "MISHKAH_PRAYER_ACTIONS"
        content.threadIdentifier = "mishkah_prayers_thread"
        content.userInfo = [
            "prayerKey": prayerKey,
            "soundRaw": soundRaw
        ]
        if #available(iOS 15.0, *) {
            content.interruptionLevel = .timeSensitive
            content.relevanceScore = 1.0
        }
        if !soundRaw.isEmpty && !soundRaw.hasPrefix("content://") && soundRaw != "device_default" {
            let cleanName = soundRaw.replacingOccurrences(of: ".caf", with: "")
            if Bundle.main.url(forResource: cleanName, withExtension: "caf") != nil {
                content.sound = UNNotificationSound(named: UNNotificationSoundName("\(cleanName).caf"))
            } else {
                content.sound = .default
            }
        } else {
            content.sound = .default
        }

        let trigger = UNTimeIntervalNotificationTrigger(timeInterval: interval, repeats: false)
        let request = UNNotificationRequest(
            identifier: "mishkah_prayer_\(prayerKey)",
            content: content,
            trigger: trigger
        )
        center.add(request, withCompletionHandler: nil)
    }

    nonisolated public func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        willPresent notification: UNNotification
    ) async -> UNNotificationPresentationOptions {
        [.banner, .sound, .list]
    }

    nonisolated public func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        didReceive response: UNNotificationResponse
    ) async {
        let actionId = response.actionIdentifier
        let userInfo = response.notification.request.content.userInfo
        let prayerKey = userInfo["prayerKey"] as? String ?? "prayer"
        let soundRaw = userInfo["soundRaw"] as? String ?? ""
        let originalTitle = response.notification.request.content.title
        let originalBody = response.notification.request.content.body

        await MainActor.run {
            let ud = UserDefaults(suiteName: MishkahSharedStore.suiteName) ?? .standard
            switch actionId {
            case "MARK_PRAYED":
                ud.set(true, forKey: "mishkah_widget_logged_prayer")
                WidgetCenter.shared.reloadAllTimelines()
            case "MOSQUE_QUIET":
                let untilMs = (Date().timeIntervalSince1970 + 30 * 60) * 1000
                ud.set(untilMs, forKey: "mishkah_mosque_quiet_until_ms")
                ud.set(true, forKey: "mishkah_mosque_quiet_dirty")
                WidgetCenter.shared.reloadAllTimelines()
            case "SNOOZE_5M":
                let baseKey = prayerKey.replacingOccurrences(of: "_snooze", with: "")
                let snoozeEpochMs = (Date().timeIntervalSince1970 + 5 * 60) * 1000
                self.scheduleTimeSensitivePrayerNotification(
                    prayerKey: "\(baseKey)_snooze",
                    triggerEpochMs: snoozeEpochMs,
                    title: originalTitle,
                    body: originalBody,
                    soundRaw: soundRaw
                )
            default:
                break
            }

            let syncJson = self.consumeWidgetActionsSnapshotJson()
            if !syncJson.isEmpty {
                let js = "window.__mishkahPendingIOSWidgetSyncJson = \(self.jsonStringLiteral(syncJson)); window.dispatchEvent(new CustomEvent('mishkah-ios-widget-sync'));"
                self.webView?.evaluateJavaScript(js, completionHandler: nil)
            }
        }
    }

    // MARK: - Live Activity Updates

    private func handleUpdateLivePrayer(_ json: String) {
        guard let data = json.data(using: .utf8),
              let dict = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { return }

        let city = dict["city"] as? String ?? "مِشكاة"
        let hijri = dict["hijri"] as? String ?? ""
        let nextName = dict["nextName"] as? String ?? "--"
        let nextTime = dict["nextTime"] as? String ?? "--:--"
        let strip = dict["strip"] as? String ?? ""
        let nextEpochMs = (dict["nextEpochMs"] as? NSNumber)?.doubleValue ?? 0
        let progress = Double((dict["progressPermille"] as? Int) ?? 0) / 1000.0
        let liveEnabled = (dict["liveUpdateEnabled"] as? Bool) ?? true
        let tasbihCount = (dict["tasbihCount"] as? Int) ?? 0
        let isPrayerLogged = (dict["isPrayerLogged"] as? Bool) ?? false
        let fastingLabel = dict["fastingLabel"] as? String
        let recitingSurah = dict["recitingSurah"] as? String

        let ud = UserDefaults(suiteName: MishkahSharedStore.suiteName) ?? .standard
        ud.set(city, forKey: "mishkah_city")
        ud.set(hijri, forKey: "mishkah_hijri")
        ud.set(nextName, forKey: "mishkah_nextName")
        ud.set(nextTime, forKey: "mishkah_nextTime")
        ud.set(strip, forKey: "mishkah_strip")
        ud.set(nextEpochMs, forKey: "mishkah_nextEpochMs")
        ud.set(tasbihCount, forKey: "mishkah_tasbihCount")
        if let khatmahPage = dict["khatmahPage"] as? Int {
            ud.set(khatmahPage, forKey: "mishkah_khatmahPage")
        }
        WidgetCenter.shared.reloadAllTimelines()

        guard #available(iOS 16.2, *) else { return }
        if !liveEnabled {
            stopAllLiveActivities()
            return
        }

        guard nextEpochMs.isFinite && nextEpochMs > 0 else { return }
        let safeNextDate = Date(timeIntervalSince1970: nextEpochMs / 1000.0)
        let state = MishkahPrayerAttributes.ContentState(
            city: city,
            hijri: hijri,
            nextName: nextName,
            nextTime: nextTime,
            nextDate: safeNextDate,
            progress: progress,
            tasbihCount: tasbihCount,
            isPrayerLogged: isPrayerLogged,
            fastingLabel: fastingLabel,
            recitingSurah: recitingSurah
        )

        Task {
            if let existing = Activity<MishkahPrayerAttributes>.activities.first {
                await existing.update(ActivityContent(state: state, staleDate: state.nextDate))
            } else if ActivityAuthorizationInfo().areActivitiesEnabled {
                let attrs = MishkahPrayerAttributes(appLabel: "مِشكاة")
                if let created = try? Activity<MishkahPrayerAttributes>.request(
                    attributes: attrs,
                    content: ActivityContent(state: state, staleDate: state.nextDate),
                    pushType: .token
                ) {
                    self.observeActivityUpdateToken(created)
                }
            }
        }
    }

    private func stopAllLiveActivities() {
        guard #available(iOS 16.2, *) else { return }
        liveActivityTokenTask?.cancel()
        Task {
            for activity in Activity<MishkahPrayerAttributes>.activities {
                await activity.end(nil, dismissalPolicy: .immediate)
            }
        }
    }

    // MARK: - Native Share & Backup Export Sheets

    private func presentJsonBackupShareSheet(jsonContent: String, fileName: String) {
        let safeName = fileName.hasSuffix(".json") ? fileName : "\(fileName).json"
        let tempURL = FileManager.default.temporaryDirectory.appendingPathComponent(safeName)
        do {
            try jsonContent.write(to: tempURL, atomically: true, encoding: .utf8)
            presentActivitySheet(items: [tempURL])
        } catch {
            // Fallback to sharing raw text if temp write fails
            presentActivitySheet(items: [jsonContent])
        }
    }

    private func presentBase64ImageShareSheet(base64Png: String, fileName: String, text: String) {
        let clean = base64Png.components(separatedBy: ",").last ?? base64Png
        guard let data = Data(base64Encoded: clean, options: .ignoreUnknownCharacters) else { return }
        var items: [Any] = []
        if let image = UIImage(data: data) {
            items.append(image)
        } else {
            let tempURL = FileManager.default.temporaryDirectory.appendingPathComponent(fileName)
            try? data.write(to: tempURL)
            items.append(tempURL)
        }
        if !text.isEmpty {
            items.append(text)
        }
        presentActivitySheet(items: items)
    }

    private func presentActivitySheet(items: [Any]) {
        guard let presenter = topMostViewController() else { return }
        let sheet = UIActivityViewController(activityItems: items, applicationActivities: nil)
        if let popover = sheet.popoverPresentationController {
            popover.sourceView = presenter.view
            popover.sourceRect = CGRect(
                x: presenter.view.bounds.midX,
                y: presenter.view.bounds.midY,
                width: 1,
                height: 1
            )
            popover.permittedArrowDirections = []
        }
        presenter.present(sheet, animated: true)
    }

    // MARK: - Native Audio Preview

    private func previewBundledSound(soundSpec: String) {
        stopBundledSoundPreview()
        let baseName = soundSpec
            .replacingOccurrences(of: ".caf", with: "")
            .replacingOccurrences(of: ".mp3", with: "")
            .replacingOccurrences(of: ".wav", with: "")
        let extensions = ["caf", "mp3", "wav"]
        for ext in extensions {
            if let url = Bundle.main.url(forResource: baseName, withExtension: ext) {
                do {
                    try AVAudioSession.sharedInstance().setCategory(.playback, mode: .default)
                    try AVAudioSession.sharedInstance().setActive(true)
                    let player = try AVAudioPlayer(contentsOf: url)
                    player.play()
                    audioPreviewPlayer = player
                    return
                } catch {
                    break
                }
            }
        }
        AudioServicesPlaySystemSound(1007)
    }

    private func stopBundledSoundPreview() {
        audioPreviewPlayer?.stop()
        audioPreviewPlayer = nil
    }

    // MARK: - Sign in with Apple (App Store Guideline 4.8 Compliance)

    private func startSignInWithApple(requestId: String) {
        let rawNonce = randomNonceString()
        pendingAppleAuthRequestId = requestId
        pendingAppleAuthNonce = rawNonce

        let provider = ASAuthorizationAppleIDProvider()
        let request = provider.createRequest()
        request.requestedScopes = [.fullName, .email]
        request.nonce = sha256Hex(rawNonce)

        let controller = ASAuthorizationController(authorizationRequests: [request])
        controller.delegate = self
        controller.presentationContextProvider = self
        controller.performRequests()
    }

    public func presentationAnchor(for controller: ASAuthorizationController) -> ASPresentationAnchor {
        activeKeyWindow() ?? UIWindow()
    }

    public func authorizationController(
        controller: ASAuthorizationController,
        didCompleteWithAuthorization authorization: ASAuthorization
    ) {
        guard let requestId = pendingAppleAuthRequestId else { return }
        let rawNonce = pendingAppleAuthNonce ?? ""
        pendingAppleAuthRequestId = nil
        pendingAppleAuthNonce = nil

        guard let credential = authorization.credential as? ASAuthorizationAppleIDCredential,
              let tokenData = credential.identityToken,
              let idToken = String(data: tokenData, encoding: .utf8) else {
            resolveAppleAuth(requestId: requestId, payload: ["ok": false, "error": "missing_identity_token"])
            return
        }

        let formatter = PersonNameComponentsFormatter()
        let displayName = credential.fullName.map { formatter.string(from: $0).trimmingCharacters(in: .whitespacesAndNewlines) } ?? ""
        resolveAppleAuth(
            requestId: requestId,
            payload: [
                "ok": true,
                "idToken": idToken,
                "rawNonce": rawNonce,
                "email": credential.email ?? "",
                "displayName": displayName,
                "user": credential.user
            ]
        )
    }

    public func authorizationController(
        controller: ASAuthorizationController,
        didCompleteWithError error: Error
    ) {
        guard let requestId = pendingAppleAuthRequestId else { return }
        pendingAppleAuthRequestId = nil
        pendingAppleAuthNonce = nil
        resolveAppleAuth(requestId: requestId, payload: ["ok": false, "error": error.localizedDescription])
    }

    private func resolveAppleAuth(requestId: String, payload: [String: Any]) {
        var full = payload
        full["requestId"] = requestId
        guard let data = try? JSONSerialization.data(withJSONObject: full),
              let json = String(data: data, encoding: .utf8) else { return }
        let js = "(function(p){window.__mishkahAppleAuthResult && window.__mishkahAppleAuthResult(p);})(\(json));"
        webView?.evaluateJavaScript(js, completionHandler: nil)
    }

    private func randomNonceString(length: Int = 32) -> String {
        let charset = Array("0123456789ABCDEFGHIJKLMNOPQRSTUVXYZabcdefghijklmnopqrstuvwxyz-._")
        var result = ""
        result.reserveCapacity(length)
        var remaining = length
        while remaining > 0 {
            var randoms = [UInt8](repeating: 0, count: 16)
            let status = SecRandomCopyBytes(kSecRandomDefault, randoms.count, &randoms)
            guard status == errSecSuccess else { break }
            for byte in randoms where remaining > 0 {
                if Int(byte) < charset.count {
                    result.append(charset[Int(byte)])
                    remaining -= 1
                }
            }
        }
        return result
    }

    private func sha256Hex(_ input: String) -> String {
        let hashed = SHA256.hash(data: Data(input.utf8))
        return hashed.compactMap { String(format: "%02x", $0) }.joined()
    }

    // MARK: - Biometrics (Face ID / Touch ID)

    private func authenticateFaceOrTouchID(requestId: String, reason: String) {
        let context = LAContext()
        var error: NSError?
        guard context.canEvaluatePolicy(.deviceOwnerAuthentication, error: &error) else {
            resolveBiometric(requestId: requestId, success: false, error: error?.localizedDescription ?? "unavailable")
            return
        }

        context.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: reason) { [weak self] ok, authError in
            let errText = authError?.localizedDescription ?? ""
            Task { @MainActor [weak self] in
                self?.resolveBiometric(
                    requestId: requestId,
                    success: ok,
                    error: errText
                )
            }
        }
    }

    private func resolveBiometric(requestId: String, success: Bool, error: String) {
        DispatchQueue.main.async { [weak self] in
            let reqData = (try? JSONSerialization.data(withJSONObject: [requestId, error])) ?? Data("[\"\",\"\"]".utf8)
            let pairJson = String(data: reqData, encoding: .utf8) ?? "[\"\",\"\"]"
            let js = "(function(p){window.__mishkahBiometricResult && window.__mishkahBiometricResult(p[0],\(success ? "true" : "false"),p[1]);})(\(pairJson));"
            self?.webView?.evaluateJavaScript(js, completionHandler: nil)
        }
    }

    // MARK: - Helpers

    private func encodeJsonObject(_ dict: [String: Any]) -> String {
        guard let data = try? JSONSerialization.data(withJSONObject: dict),
              let str = String(data: data, encoding: .utf8) else {
            return "{}"
        }
        return str
    }

    private func jsonStringLiteral(_ input: String) -> String {
        guard let data = try? JSONSerialization.data(withJSONObject: [input]),
              let arr = String(data: data, encoding: .utf8),
              arr.count >= 2 else {
            return "\"\""
        }
        return String(arr.dropFirst().dropLast())
    }

    private func sanitizeJSString(_ input: String) -> String {
        input
            .replacingOccurrences(of: "\\", with: "")
            .replacingOccurrences(of: "'", with: "")
            .replacingOccurrences(of: "\"", with: "")
            .replacingOccurrences(of: "\r", with: " ")
            .replacingOccurrences(of: "\n", with: " ")
            .replacingOccurrences(of: "\u{2028}", with: " ")
            .replacingOccurrences(of: "\u{2029}", with: " ")
    }

    public func detach() {
        liveActivityTokenTask?.cancel()
        pushToStartTokenTask?.cancel()
        pathMonitor?.cancel()
        stopTrueNorthCompass()
        stopBundledSoundPreview()
        NotificationCenter.default.removeObserver(self)
    }

    private func activeKeyWindow() -> UIWindow? {
        UIApplication.shared.connectedScenes
            .compactMap { $0 as? UIWindowScene }
            .flatMap { $0.windows }
            .first { $0.isKeyWindow }
    }

    private func topMostViewController() -> UIViewController? {
        var vc = activeKeyWindow()?.rootViewController
        while let presented = vc?.presentedViewController {
            vc = presented
        }
        return vc
    }
}
