import ActivityKit
import CoreHaptics
import CoreLocation
import CoreSpotlight
import Foundation
import LocalAuthentication
import UIKit
import UserNotifications
import WebKit
import WidgetKit

/// Bridges iOS 18 / iOS 26 Native capabilities (Interactive Dynamic Island Live Activities, APNs Live Activity Push Tokens,
/// CoreLocation True-North Qibla Heading, CoreHaptics Crystal Engine, CoreSpotlight Indexing, Face ID / Touch ID,
/// Quick Actions, WidgetKit App Group Bi-Directional Sync, WakeLock & Privacy Shield) to window.MishkahNativeOS.
@MainActor
public final class MishkahIOSNativeBridge: NSObject, WKScriptMessageHandler, CLLocationManagerDelegate {

    public static let shared = MishkahIOSNativeBridge()
    private weak var webView: WKWebView?
    private var privacyBlurOverlay: UIVisualEffectView?
    private var screenSecureEnabled = false
    private var hapticEngine: CHHapticEngine?
    private var locationManager: CLLocationManager?
    private var liveActivityTokenTask: Task<Void, Never>?
    private var pushToStartTokenTask: Task<Void, Never>?

    public func attach(to webView: WKWebView) {
        self.webView = webView
        let controller = webView.configuration.userContentController
        controller.removeScriptMessageHandler(forName: "mishkahOS")
        controller.add(self, name: "mishkahOS")

        prepareCoreHaptics()
        indexSpotlightShortcuts()
        observePushToStartLiveActivityToken()

        let laCtx = LAContext()
        let bioSupported = laCtx.canEvaluatePolicy(.deviceOwnerAuthentication, error: nil)
        var dynamicIslandSupported = false
        if #available(iOS 16.2, *) {
            dynamicIslandSupported = ActivityAuthorizationInfo().areActivitiesEnabled
        }
        let headingSupported = CLLocationManager.headingAvailable()

        let ud = UserDefaults(suiteName: MishkahSharedStore.suiteName) ?? .standard
        let pendingSheet = (ud.string(forKey: "mishkah_pending_sheet") ?? "")
            .replacingOccurrences(of: "\\", with: "")
            .replacingOccurrences(of: "'", with: "")
            .replacingOccurrences(of: "\"", with: "")
        let pendingAction = (ud.string(forKey: "mishkah_pending_action") ?? "")
            .replacingOccurrences(of: "\\", with: "")
            .replacingOccurrences(of: "'", with: "")
            .replacingOccurrences(of: "\"", with: "")
        if !pendingSheet.isEmpty || !pendingAction.isEmpty {
            ud.removeObject(forKey: "mishkah_pending_sheet")
            ud.removeObject(forKey: "mishkah_pending_action")
        }

        let initialWidgetSyncJson = consumeWidgetActionsSnapshotJson()

        let bootstrapJS = """
        window.__mishkahPendingIOSDeepLinkJson = '{"sheet":"\(pendingSheet)","action":"\(pendingAction)"}';
        window.__mishkahPendingIOSWidgetSyncJson = '\(initialWidgetSyncJson)';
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
              supportsPinWidget: false,
              supportsPerAppLanguage: true,
              supportsScreenCaptureDetection: true,
              supportsQuickTile: true,
              supportsEdgeToEdge: true,
              supportsPredictiveBack: false,
              supportsMaterialYouIcon: false,
              isLargeScreenOrFoldable: \(UIDevice.current.userInterfaceIdiom == .pad ? "true" : "false")
            });
          },
          getSafeAreaInsetsJson: function() {
            return JSON.stringify(window.__mishkahIOSSafeInsets || { top: 0, right: 0, bottom: 0, left: 0 });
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
    }

    private func consumeWidgetActionsSnapshotJson() -> String {
        let ud = UserDefaults(suiteName: MishkahSharedStore.suiteName) ?? .standard
        let delta = ud.integer(forKey: "mishkah_widget_tasbih_delta")
        let logged = ud.bool(forKey: "mishkah_widget_logged_prayer")
        let quietUntil = ud.double(forKey: "mishkah_mosque_quiet_until_ms")

        if delta == 0 && !logged && quietUntil <= 0 {
            return ""
        }
        ud.set(0, forKey: "mishkah_widget_tasbih_delta")
        ud.set(false, forKey: "mishkah_widget_logged_prayer")

        var payload: [String: Any] = [:]
        if delta > 0 { payload["tasbihDelta"] = delta }
        if logged { payload["loggedPrayerNow"] = true }
        if quietUntil > 0 { payload["mosqueQuietUntilMs"] = Int64(quietUntil) }

        guard let data = try? JSONSerialization.data(withJSONObject: payload),
              let str = String(data: data, encoding: .utf8) else {
            return ""
        }
        return str.replacingOccurrences(of: "'", with: "")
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

    private func prepareCoreHaptics() {
        guard CHHapticEngine.capabilitiesForHardware().supportsHaptics else { return }
        hapticEngine = try? CHHapticEngine()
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

    /// Indexes key Surahs & Spiritual destinations in iOS System Spotlight Search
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
            mgr.startUpdatingHeading()
        }
    }

    private func stopTrueNorthCompass() {
        locationManager?.stopUpdatingHeading()
    }

    nonisolated public func locationManager(_ manager: CLLocationManager, didUpdateHeading newHeading: CLHeading) {
        let heading = newHeading.trueHeading >= 0 ? newHeading.trueHeading : newHeading.magneticHeading
        let isTrueNorth = newHeading.trueHeading >= 0
        let lowAcc = newHeading.headingAccuracy < 0 || newHeading.headingAccuracy > 25
        Task { @MainActor [weak self] in
            let js = "window.dispatchEvent(new CustomEvent('mishkah-compass-update', { detail: { heading: \(heading), trueNorth: \(isTrueNorth ? "true" : "false"), lowAccuracy: \(lowAcc ? "true" : "false") } }));"
            self?.webView?.evaluateJavaScript(js, completionHandler: nil)
        }
    }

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

        let syncJson = consumeWidgetActionsSnapshotJson()
        if !syncJson.isEmpty {
            let js = "window.__mishkahPendingIOSWidgetSyncJson = '\(syncJson)'; window.dispatchEvent(new CustomEvent('mishkah-ios-widget-sync'));"
            webView?.evaluateJavaScript(js, completionHandler: nil)
        }
    }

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
        case "setScreenSecure":
            screenSecureEnabled = (body["enabled"] as? Bool) ?? false
        case "openSettings":
            if let url = URL(string: UIApplication.openSettingsURLString) {
                UIApplication.shared.open(url)
            }
        case "scheduleTimeSensitivePrayer":
            let prayerKey = dict["prayerKey"] as? String ?? "prayer"
            let epochMs = (dict["triggerEpochMs"] as? NSNumber)?.doubleValue ?? 0
            let title = dict["title"] as? String ?? "مِشكاة"
            let body = dict["body"] as? String ?? ""
            let soundRaw = dict["soundRaw"] as? String ?? ""
            scheduleTimeSensitivePrayerNotification(
                prayerKey: prayerKey,
                triggerEpochMs: epochMs,
                title: title,
                body: body,
                soundRaw: soundRaw
            )
        case "cancelPrayerNotification":
            let prayerKey = dict["prayerKey"] as? String ?? "prayer"
            UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: ["mishkah_prayer_\(prayerKey)"])
        default:
            break
        }
    }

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
        center.setNotificationCategories([category])

        let content = UNMutableNotificationContent()
        content.title = title
        content.body = body
        content.categoryIdentifier = "MISHKAH_PRAYER_ACTIONS"
        content.threadIdentifier = "mishkah_prayers_thread"
        if #available(iOS 15.0, *) {
            content.interruptionLevel = .timeSensitive
            content.relevanceScore = 1.0
        }
        if !soundRaw.isEmpty && !soundRaw.hasPrefix("content://") && soundRaw != "device_default" {
            content.sound = UNNotificationSound(named: UNNotificationSoundName("\(soundRaw).caf"))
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

        let state = MishkahPrayerAttributes.ContentState(
            city: city,
            hijri: hijri,
            nextName: nextName,
            nextTime: nextTime,
            nextDate: Date(timeIntervalSince1970: nextEpochMs / 1000.0),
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

    private func authenticateFaceOrTouchID(requestId: String, reason: String) {
        let context = LAContext()
        var error: NSError?
        guard context.canEvaluatePolicy(.deviceOwnerAuthentication, error: &error) else {
            resolveBiometric(requestId: requestId, success: false, error: error?.localizedDescription ?? "unavailable")
            return
        }

        context.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: reason) { [weak self] ok, authError in
            self?.resolveBiometric(
                requestId: requestId,
                success: ok,
                error: authError?.localizedDescription ?? ""
            )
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
}
