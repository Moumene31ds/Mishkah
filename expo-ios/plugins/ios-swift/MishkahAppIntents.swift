import ActivityKit
import AppIntents
import Foundation
import WidgetKit

// MARK: - iOS 17 / 18 / 26 Siri, Apple Intelligence, Interactive Dynamic Island & Action Button App Intents

@available(iOS 16.0, *)
public struct NextPrayerSummaryIntent: AppIntent {
    public static let title: LocalizedStringResource = "الصلاة القادمة في مِشكاة"
    public static let description = IntentDescription("يعرض وقت الصلاة القادمة والمدينة الحالية من مِشكاة عبر Siri و Apple Intelligence.")
    public static let openAppWhenRun: Bool = false

    public init() {}

    public func perform() async throws -> some IntentResult & ProvidesDialog {
        let snap = MishkahSharedStore.load()
        return .result(
            dialog: "الصلاة القادمة في \(snap.city) هي \(snap.nextName) عند الساعة \(snap.nextTime)."
        )
    }
}

@available(iOS 17.0, *)
public struct IncrementTasbihWidgetIntent: LiveActivityIntent {
    public static let title: LocalizedStringResource = "تسبيحة من الجزيرة التفاعلية أو الودجت"
    public static let description = IntentDescription("يزيد عداد المسبحة مباشرة من Dynamic Island أو شاشة القفل دون فتح التطبيق.")
    public static let openAppWhenRun: Bool = false

    public init() {}

    public func perform() async throws -> some IntentResult {
        let ud = UserDefaults(suiteName: MishkahSharedStore.suiteName) ?? .standard
        let current = max(0, ud.integer(forKey: "mishkah_tasbihCount"))
        let next = min(9_999_999, current + 1)
        let pendingDelta = max(0, ud.integer(forKey: "mishkah_widget_tasbih_delta")) + 1
        ud.set(next, forKey: "mishkah_tasbihCount")
        ud.set(pendingDelta, forKey: "mishkah_widget_tasbih_delta")
        WidgetCenter.shared.reloadTimelines(ofKind: "MishkahInteractiveTasbihWidget")

        if #available(iOS 16.2, *) {
            for activity in Activity<MishkahPrayerAttributes>.activities {
                var updated = activity.content.state
                updated.tasbihCount = next
                await activity.update(ActivityContent(state: updated, staleDate: updated.nextDate))
            }
        }
        return .result()
    }
}

@available(iOS 17.0, *)
public struct LogCurrentPrayerLiveIntent: LiveActivityIntent {
    public static let title: LocalizedStringResource = "تسجيل الصلاة من Dynamic Island"
    public static let description = IntentDescription("يسجّل أداء الصلاة الحالية مباشرة من الجزيرة التفاعلية أو شاشة القفل.")
    public static let openAppWhenRun: Bool = false

    public init() {}

    public func perform() async throws -> some IntentResult {
        let ud = UserDefaults(suiteName: MishkahSharedStore.suiteName) ?? .standard
        ud.set(true, forKey: "mishkah_widget_logged_prayer")
        ud.set(Date().timeIntervalSince1970 * 1000.0, forKey: "mishkah_widget_logged_prayer_at_ms")
        WidgetCenter.shared.reloadTimelines(ofKind: "MishkahPrayerHomeWidget")

        if #available(iOS 16.2, *) {
            for activity in Activity<MishkahPrayerAttributes>.activities {
                var updated = activity.content.state
                updated.isPrayerLogged = true
                await activity.update(ActivityContent(state: updated, staleDate: updated.nextDate))
            }
        }
        return .result()
    }
}

@available(iOS 17.0, *)
public struct ResetTasbihWidgetIntent: AppIntent {
    public static let title: LocalizedStringResource = "تصفير مسبحة الودجت"
    public static let openAppWhenRun: Bool = false

    public init() {}

    public func perform() async throws -> some IntentResult {
        let ud = UserDefaults(suiteName: MishkahSharedStore.suiteName) ?? .standard
        ud.set(0, forKey: "mishkah_tasbihCount")
        ud.set(0, forKey: "mishkah_widget_tasbih_delta")
        ud.set(true, forKey: "mishkah_widget_tasbih_reset")
        WidgetCenter.shared.reloadTimelines(ofKind: "MishkahInteractiveTasbihWidget")
        return .result()
    }
}

@available(iOS 18.0, *)
public struct ToggleMosqueQuietControlIntent: SetValueIntent {
    public static let title: LocalizedStringResource = "وضع سكون المسجد في مِشكاة"
    public static let description = IntentDescription("يفعّل أو يوقف سكون المسجد لمدة ٣٠ دقيقة من مركز التحكم أو زر الإجراءات.")
    public static let openAppWhenRun: Bool = false

    @Parameter(title: "مفعّل")
    public var value: Bool

    public init() {
        self.value = false
    }

    public init(value: Bool) {
        self.value = value
    }

    public func perform() async throws -> some IntentResult {
        let ud = UserDefaults(suiteName: MishkahSharedStore.suiteName) ?? .standard
        let untilMs: Double = value ? (Date().timeIntervalSince1970 + 30 * 60) * 1000.0 : 0
        ud.set(untilMs, forKey: "mishkah_mosque_quiet_until_ms")
        ud.set(true, forKey: "mishkah_mosque_quiet_dirty")
        ControlCenter.shared.reloadControls(ofKind: "app.mishkah.control.mosqueQuiet")
        return .result()
    }
}

@available(iOS 16.0, *)
public struct ResumeLastQuranAyahIntent: AppIntent {
    public static let title: LocalizedStringResource = "استئناف آخر تلاوة قرآنية"
    public static let description = IntentDescription("يفتح مِشكاة ويستأنف التلاوة الصوتية من آخر آية توقفت عندها (مثالي لزر الإجراءات Action Button).")
    public static let openAppWhenRun: Bool = true

    public init() {}

    public func perform() async throws -> some IntentResult {
        let ud = UserDefaults(suiteName: MishkahSharedStore.suiteName) ?? .standard
        ud.set("play-last-ayah", forKey: "mishkah_pending_action")
        ud.set("quran", forKey: "mishkah_pending_sheet")
        return .result()
    }
}

@available(iOS 16.0, *)
public struct OpenMishkahQuranIntent: AppIntent {
    public static let title: LocalizedStringResource = "فتح المصحف في مِشكاة"
    public static let openAppWhenRun: Bool = true

    public init() {}

    public func perform() async throws -> some IntentResult {
        let ud = UserDefaults(suiteName: MishkahSharedStore.suiteName) ?? .standard
        ud.set("quran", forKey: "mishkah_pending_sheet")
        return .result()
    }
}

@available(iOS 16.0, *)
public struct OpenMishkahQiblaIntent: AppIntent {
    public static let title: LocalizedStringResource = "فتح بوصلة القبلة في مِشكاة"
    public static let openAppWhenRun: Bool = true

    public init() {}

    public func perform() async throws -> some IntentResult {
        let ud = UserDefaults(suiteName: MishkahSharedStore.suiteName) ?? .standard
        ud.set("qibla", forKey: "mishkah_pending_sheet")
        return .result()
    }
}

@available(iOS 16.0, *)
public struct OpenMishkahStandByIntent: AppIntent {
    public static let title: LocalizedStringResource = "وضع الاستعداد الليلي StandBy"
    public static let description = IntentDescription("يفتح شاشة الاستعداد الليلي بالطيف الأحمر لعدّاد الفجر ومسبحة السحر.")
    public static let openAppWhenRun: Bool = true

    public init() {}

    public func perform() async throws -> some IntentResult {
        let ud = UserDefaults(suiteName: MishkahSharedStore.suiteName) ?? .standard
        ud.set("standby", forKey: "mishkah_pending_sheet")
        return .result()
    }
}

@available(iOS 16.0, *)
public struct OpenMishkahAthkarIntent: AppIntent {
    public static let title: LocalizedStringResource = "فتح الأذكار في مِشكاة"
    public static let description = IntentDescription("يفتح أذكار الصباح والمساء والمسبحة التفاعلية مباشرة.")
    public static let openAppWhenRun: Bool = true

    public init() {}

    public func perform() async throws -> some IntentResult {
        let ud = UserDefaults(suiteName: MishkahSharedStore.suiteName) ?? .standard
        ud.set("worship", forKey: "mishkah_pending_sheet")
        return .result()
    }
}

@available(iOS 16.0, *)
public struct OpenMishkahMajlisIntent: AppIntent {
    public static let title: LocalizedStringResource = "فتح مجلس الختمة في مِشكاة"
    public static let openAppWhenRun: Bool = true

    public init() {}

    public func perform() async throws -> some IntentResult {
        let ud = UserDefaults(suiteName: MishkahSharedStore.suiteName) ?? .standard
        ud.set("majlis", forKey: "mishkah_pending_sheet")
        return .result()
    }
}

@available(iOS 16.0, *)
public struct MishkahAppShortcuts: AppShortcutsProvider {
    public static var appShortcuts: [AppShortcut] {
        AppShortcut(
            intent: NextPrayerSummaryIntent(),
            phrases: [
                "متى الصلاة القادمة في \(.applicationName)",
                "Next prayer in \(.applicationName)",
                "Prochaine prière dans \(.applicationName)"
            ],
            shortTitle: "الصلاة القادمة",
            systemImageName: "moon.stars.fill"
        )
        AppShortcut(
            intent: ResumeLastQuranAyahIntent(),
            phrases: [
                "أكمل تلاوة القرآن في \(.applicationName)",
                "Resume Quran in \(.applicationName)"
            ],
            shortTitle: "استئناف التلاوة",
            systemImageName: "play.circle.fill"
        )
        AppShortcut(
            intent: OpenMishkahQuranIntent(),
            phrases: [
                "افتح المصحف في \(.applicationName)",
                "Open Quran in \(.applicationName)"
            ],
            shortTitle: "المصحف الشريف",
            systemImageName: "book.closed.fill"
        )
        AppShortcut(
            intent: OpenMishkahQiblaIntent(),
            phrases: [
                "افتح القبلة في \(.applicationName)",
                "Open Qibla in \(.applicationName)"
            ],
            shortTitle: "بوصلة القبلة",
            systemImageName: "safari.fill"
        )
        AppShortcut(
            intent: OpenMishkahAthkarIntent(),
            phrases: [
                "افتح الأذكار في \(.applicationName)",
                "Open Athkar in \(.applicationName)"
            ],
            shortTitle: "الأذكار والمسبحة",
            systemImageName: "sparkles"
        )
        AppShortcut(
            intent: OpenMishkahStandByIntent(),
            phrases: [
                "شغل وضع الاستعداد الليلي في \(.applicationName)",
                "Start StandBy mode in \(.applicationName)"
            ],
            shortTitle: "استعداد ليلي",
            systemImageName: "bed.double.fill"
        )
        AppShortcut(
            intent: OpenMishkahMajlisIntent(),
            phrases: [
                "افتح مجلس الختمة في \(.applicationName)",
                "Open Khatmah Majlis in \(.applicationName)"
            ],
            shortTitle: "مجلس الختمة",
            systemImageName: "person.3.fill"
        )
    }
}
