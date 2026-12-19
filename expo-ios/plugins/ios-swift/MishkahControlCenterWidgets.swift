import AppIntents
import SwiftUI
import WidgetKit

// MARK: - Shared App Group Store (configure group.app.mishkah.spiritual in Xcode Signing & Capabilities)

public enum MishkahSharedStore {
    public static let suiteName = "group.app.mishkah.spiritual"

    public struct Snapshot {
        public let city: String
        public let hijri: String
        public let nextName: String
        public let nextTime: String
        public let strip: String
        public let nextDate: Date
        public let tasbihCount: Int
        public let khatmahPage: Int
        public let mosqueQuietActive: Bool
    }

    public static func load() -> Snapshot {
        let ud = UserDefaults(suiteName: suiteName) ?? .standard
        let rawEpochMs = ud.double(forKey: "mishkah_nextEpochMs")
        let epochSec = (rawEpochMs.isFinite && rawEpochMs > 0) ? (rawEpochMs / 1000.0) : 0
        let rawQuietMs = ud.double(forKey: "mishkah_mosque_quiet_until_ms")
        let quietUntilSec = (rawQuietMs.isFinite && rawQuietMs > 0) ? (rawQuietMs / 1000.0) : 0
        let safePage = min(604, max(1, ud.integer(forKey: "mishkah_khatmahPage")))

        return Snapshot(
            city: ud.string(forKey: "mishkah_city") ?? "مِشكاة",
            hijri: ud.string(forKey: "mishkah_hijri") ?? "",
            nextName: ud.string(forKey: "mishkah_nextName") ?? "--",
            nextTime: ud.string(forKey: "mishkah_nextTime") ?? "--:--",
            strip: ud.string(forKey: "mishkah_strip") ?? "",
            nextDate: epochSec > 0 ? Date(timeIntervalSince1970: epochSec) : Date().addingTimeInterval(3600),
            tasbihCount: max(0, ud.integer(forKey: "mishkah_tasbihCount")),
            khatmahPage: safePage,
            mosqueQuietActive: quietUntilSec > Date().timeIntervalSince1970
        )
    }

    public static func safeCountdownRange(to target: Date, now: Date = Date()) -> ClosedRange<Date> {
        let end = target > now ? target : now
        return now...end
    }
}

// MARK: - 1. iOS 18 / 26 Home Screen, Lock Screen & StandBy Prayer Widget

struct MishkahPrayerEntry: TimelineEntry {
    let date: Date
    let snapshot: MishkahSharedStore.Snapshot
}

struct MishkahPrayerProvider: TimelineProvider {
    func placeholder(in context: Context) -> MishkahPrayerEntry {
        MishkahPrayerEntry(date: Date(), snapshot: MishkahSharedStore.load())
    }

    func getSnapshot(in context: Context, completion: @escaping (MishkahPrayerEntry) -> Void) {
        completion(MishkahPrayerEntry(date: Date(), snapshot: MishkahSharedStore.load()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<MishkahPrayerEntry>) -> Void) {
        let now = Date()
        let snap = MishkahSharedStore.load()
        let entry = MishkahPrayerEntry(date: now, snapshot: snap)

        // Refresh immediately after the upcoming prayer enters (instead of waiting 15+ min past it!)
        let refresh: Date
        if snap.nextDate > now {
            refresh = min(now.addingTimeInterval(3600), snap.nextDate.addingTimeInterval(5))
        } else {
            refresh = now.addingTimeInterval(900)
        }
        completion(Timeline(entries: [entry], policy: .after(refresh)))
    }
}

struct MishkahPrayerWidgetView: View {
    @Environment(\.widgetFamily) private var family
    @Environment(\.widgetRenderingMode) private var renderingMode
    let entry: MishkahPrayerEntry

    private var isFullColor: Bool {
        renderingMode == .fullColor
    }

    private var countdownRange: ClosedRange<Date> {
        MishkahSharedStore.safeCountdownRange(to: entry.snapshot.nextDate, now: entry.date)
    }

    var body: some View {
        switch family {
        case .accessoryInline:
            Text("\(entry.snapshot.nextName) · \(entry.snapshot.nextTime)")
                .containerBackground(for: .widget) { Color.clear }
                .widgetURL(URL(string: "mishkah://open?sheet=none"))
        case .accessoryCircular:
            VStack(spacing: 1) {
                Image(systemName: "moon.stars.fill")
                    .font(.caption2)
                    .widgetAccentable()
                Text(entry.snapshot.nextTime)
                    .font(.caption2.monospacedDigit().bold())
            }
            .containerBackground(for: .widget) { Color.clear }
            .widgetURL(URL(string: "mishkah://open?sheet=none"))
        case .accessoryRectangular:
            VStack(alignment: .leading, spacing: 2) {
                Text(entry.snapshot.nextName)
                    .font(.headline.bold())
                    .widgetAccentable()
                Text(entry.snapshot.nextTime)
                    .font(.caption.monospacedDigit())
                Text(timerInterval: countdownRange, countsDown: true)
                    .font(.caption2.monospacedDigit())
                    .widgetAccentable()
            }
            .containerBackground(for: .widget) { Color.clear }
            .widgetURL(URL(string: "mishkah://open?sheet=none"))
        default:
            VStack(alignment: .leading, spacing: 8) {
                HStack {
                    Text(entry.snapshot.city)
                        .font(.caption.bold())
                        .foregroundStyle(isFullColor ? Color(red: 0.99, green: 0.90, blue: 0.54) : .primary)
                        .widgetAccentable()
                    Spacer()
                    Text(entry.snapshot.hijri)
                        .font(.caption2)
                        .foregroundStyle(isFullColor ? .white.opacity(0.75) : .secondary)
                        .lineLimit(1)
                }

                Spacer()

                HStack(alignment: .bottom) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(entry.snapshot.nextName)
                            .font(.title3.bold())
                            .foregroundStyle(isFullColor ? .white : .primary)
                        Text(entry.snapshot.nextTime)
                            .font(.subheadline.monospacedDigit().bold())
                            .foregroundStyle(isFullColor ? Color(red: 0.99, green: 0.90, blue: 0.54) : .primary)
                            .widgetAccentable()
                    }
                    Spacer()
                    Text(timerInterval: countdownRange, countsDown: true)
                        .font(.subheadline.monospacedDigit().bold())
                        .foregroundStyle(isFullColor ? Color(red: 0.43, green: 0.91, blue: 0.72) : .primary)
                        .widgetAccentable()
                        .multilineTextAlignment(.trailing)
                }

                if !entry.snapshot.strip.isEmpty {
                    Text(entry.snapshot.strip)
                        .font(.system(size: 9, weight: .medium, design: .monospaced))
                        .foregroundStyle(isFullColor ? .white.opacity(0.75) : .secondary)
                        .lineLimit(1)
                }
            }
            .padding(14)
            .containerBackground(for: .widget) {
                if isFullColor {
                    LinearGradient(
                        colors: [
                            Color(red: 0.06, green: 0.11, blue: 0.22),
                            Color(red: 0.02, green: 0.03, blue: 0.06),
                        ],
                        startPoint: .topLeading,
                        endPoint: .bottomTrailing
                    )
                } else {
                    Color.clear
                }
            }
            .widgetURL(URL(string: "mishkah://open?sheet=none"))
        }
    }
}

public struct MishkahPrayerHomeWidget: Widget {
    public let kind = "MishkahPrayerHomeWidget"

    public init() {}

    public var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: MishkahPrayerProvider()) { entry in
            MishkahPrayerWidgetView(entry: entry)
        }
        .configurationDisplayName("مواقيت مِشكاة")
        .description("العدّ التنازلي الحي للصلاة القادمة والتاريخ الهجري")
        .supportedFamilies([
            .systemSmall,
            .systemMedium,
            .accessoryInline,
            .accessoryCircular,
            .accessoryRectangular,
        ])
    }
}

// MARK: - 2. iOS 17+ Interactive Home & Lock Screen Tasbih Bead Widget (No App Launch Needed!)

@available(iOS 17.0, *)
private struct MishkahGlassButtonSurface: ViewModifier {
    let isFullColor: Bool

    func body(content: Content) -> some View {
        #if compiler(>=6.2)
        if #available(iOS 26.0, *) {
            content.glassEffect(.regular.interactive(), in: RoundedRectangle(cornerRadius: 16))
        } else {
            content.background(
                isFullColor ? Color.white.opacity(0.08) : Color.primary.opacity(0.08),
                in: RoundedRectangle(cornerRadius: 16)
            )
        }
        #else
        content.background(
            isFullColor ? Color.white.opacity(0.08) : Color.primary.opacity(0.08),
            in: RoundedRectangle(cornerRadius: 16)
        )
        #endif
    }
}

@available(iOS 17.0, *)
struct MishkahTasbihWidgetView: View {
    @Environment(\.widgetFamily) private var family
    @Environment(\.widgetRenderingMode) private var renderingMode
    let entry: MishkahPrayerEntry

    private var isFullColor: Bool {
        renderingMode == .fullColor
    }

    var body: some View {
        switch family {
        case .accessoryCircular:
            Button(intent: IncrementTasbihWidgetIntent()) {
                VStack(spacing: 1) {
                    Image(systemName: "sparkles")
                        .font(.caption2)
                        .widgetAccentable()
                    Text("\(entry.snapshot.tasbihCount)")
                        .font(.caption.monospacedDigit().bold())
                }
            }
            .buttonStyle(.plain)
            .containerBackground(for: .widget) { Color.clear }
            .widgetURL(URL(string: "mishkah://open?sheet=none"))
        default:
            VStack(spacing: 8) {
                HStack {
                    Label("مسبحة مِشكاة", systemImage: "sparkles")
                        .font(.caption2.bold())
                        .foregroundStyle(isFullColor ? Color(red: 0.99, green: 0.90, blue: 0.54) : .primary)
                        .widgetAccentable()
                    Spacer()
                    Button(intent: ResetTasbihWidgetIntent()) {
                        Image(systemName: "arrow.counterclockwise")
                            .font(.caption2)
                            .foregroundStyle(isFullColor ? .white.opacity(0.65) : .secondary)
                    }
                    .buttonStyle(.plain)
                }

                Button(intent: IncrementTasbihWidgetIntent()) {
                    VStack(spacing: 2) {
                        Text("\(entry.snapshot.tasbihCount)")
                            .font(.system(size: 32, weight: .black, design: .monospaced))
                            .foregroundStyle(isFullColor ? .white : .primary)
                            .widgetAccentable()
                        Text("سبحان الله · المس للعد")
                            .font(.system(size: 10, weight: .semibold))
                            .foregroundStyle(isFullColor ? Color(red: 0.43, green: 0.91, blue: 0.72) : .secondary)
                    }
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .modifier(MishkahGlassButtonSurface(isFullColor: isFullColor))
                }
                .buttonStyle(.plain)
            }
            .padding(12)
            .containerBackground(for: .widget) {
                if isFullColor {
                    LinearGradient(
                        colors: [
                            Color(red: 0.05, green: 0.12, blue: 0.18),
                            Color(red: 0.02, green: 0.03, blue: 0.06),
                        ],
                        startPoint: .top,
                        endPoint: .bottom
                    )
                } else {
                    Color.clear
                }
            }
            .widgetURL(URL(string: "mishkah://open?sheet=none"))
        }
    }
}

@available(iOS 17.0, *)
public struct MishkahInteractiveTasbihWidget: Widget {
    public let kind = "MishkahInteractiveTasbihWidget"

    public init() {}

    public var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: MishkahPrayerProvider()) { entry in
            MishkahTasbihWidgetView(entry: entry)
        }
        .configurationDisplayName("مسبحة مِشكاة التفاعلية")
        .description("سبّح مباشرة من شاشتك الرئيسية أو شاشة القفل بلمسة واحدة")
        .supportedFamilies([.systemSmall, .accessoryCircular])
    }
}

// MARK: - 3. Khatmah Progress Ring Widget (Lock Screen & Home Screen)

@available(iOS 16.0, *)
struct MishkahKhatmahWidgetView: View {
    let entry: MishkahPrayerEntry
    private var ratio: Double {
        min(1.0, max(0.0, Double(entry.snapshot.khatmahPage) / 604.0))
    }

    var body: some View {
        Gauge(value: ratio) {
            Image(systemName: "book.closed.fill")
                .widgetAccentable()
        } currentValueLabel: {
            Text("\(Int(ratio * 100))%")
                .font(.caption2.monospacedDigit().bold())
                .widgetAccentable()
        }
        .gaugeStyle(.accessoryCircular)
        .containerBackground(for: .widget) { Color.clear }
        .widgetURL(URL(string: "mishkah://open?sheet=quran"))
    }
}

@available(iOS 16.0, *)
public struct MishkahKhatmahRingWidget: Widget {
    public let kind = "MishkahKhatmahRingWidget"

    public init() {}

    public var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: MishkahPrayerProvider()) { entry in
            MishkahKhatmahWidgetView(entry: entry)
        }
        .configurationDisplayName("حلقة الختمة القرآنية")
        .description("متابعة نسبة إنجاز ختمة المصحف الشريف على شاشة القفل")
        .supportedFamilies([.accessoryCircular])
    }
}

// MARK: - 4. iOS 18 & iOS 26 Control Center Controls (ControlWidget)

@available(iOS 18.0, *)
public struct MishkahQiblaControlWidget: ControlWidget {
    public init() {}

    public var body: some ControlWidgetConfiguration {
        StaticControlConfiguration(kind: "app.mishkah.control.qibla") {
            ControlWidgetButton(action: OpenMishkahQiblaIntent()) {
                Label("قبلة مِشكاة", systemImage: "safari.fill")
            }
        }
        .displayName("بوصلة القبلة AR")
        .description("فتح عدسة القبلة والهلال مباشرة من مركز التحكم")
    }
}

@available(iOS 18.0, *)
public struct MishkahQuranControlWidget: ControlWidget {
    public init() {}

    public var body: some ControlWidgetConfiguration {
        StaticControlConfiguration(kind: "app.mishkah.control.quran") {
            ControlWidgetButton(action: OpenMishkahQuranIntent()) {
                Label("مصحف مِشكاة", systemImage: "book.closed.fill")
            }
        }
        .displayName("المصحف الشريف")
        .description("متابعة الورد والمصحف فوراً من مركز التحكم أو شاشة القفل")
    }
}

@available(iOS 18.0, *)
public struct MishkahStandByControlWidget: ControlWidget {
    public init() {}

    public var body: some ControlWidgetConfiguration {
        StaticControlConfiguration(kind: "app.mishkah.control.standby") {
            ControlWidgetButton(action: OpenMishkahStandByIntent()) {
                Label("استعداد مِشكاة", systemImage: "bed.double.fill")
            }
        }
        .displayName("وضع الاستعداد الليلي")
        .description("تشغيل شاشة السرير الليلية بالطيف الأحمر المريح للعين")
    }
}

@available(iOS 18.0, *)
public struct MishkahMosqueQuietValueProvider: ControlValueProvider {
    public var previewValue: Bool { false }

    public func currentValue() async throws -> Bool {
        MishkahSharedStore.load().mosqueQuietActive
    }
}

@available(iOS 18.0, *)
public struct MishkahMosqueQuietControlToggle: ControlWidget {
    public init() {}

    public var body: some ControlWidgetConfiguration {
        StaticControlConfiguration(
            kind: "app.mishkah.control.mosqueQuiet",
            provider: MishkahMosqueQuietValueProvider()
        ) { isQuiet in
            ControlWidgetToggle(
                "سكون المسجد",
                isOn: isQuiet,
                action: ToggleMosqueQuietControlIntent()
            ) { active in
                Label(
                    active ? "سكون المسجد مفعّل" : "سكون المسجد",
                    systemImage: active ? "bell.slash.fill" : "bell.fill"
                )
            }
        }
        .displayName("سكون المسجد (٣٠د)")
        .description("تفعيل الصمت التلقائي في المسجد لمدة ٣٠ دقيقة بلمسة واحدة من مركز التحكم")
    }
}
