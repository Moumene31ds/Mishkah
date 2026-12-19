import ActivityKit
import AppIntents
import SwiftUI
import WidgetKit

// MARK: - Safe Countdown Helper (Prevents fatal Range lowerBound > upperBound crashes)

public enum MishkahDateRangeHelper {
    public static func safeCountdownRange(to target: Date, now: Date = Date()) -> ClosedRange<Date> {
        let end = target > now ? target : now
        return now...end
    }
}

// MARK: - Shared ActivityAttributes for iOS 18 & iOS 26 Interactive Dynamic Island + Lock Screen + StandBy + watchOS Smart Stack

public struct MishkahPrayerAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        public var city: String
        public var hijri: String
        public var nextName: String
        public var nextTime: String
        public var nextDate: Date
        public var progress: Double
        public var tasbihCount: Int
        public var isPrayerLogged: Bool
        public var fastingLabel: String?
        public var recitingSurah: String?

        public init(
            city: String,
            hijri: String,
            nextName: String,
            nextTime: String,
            nextDate: Date,
            progress: Double,
            tasbihCount: Int = 0,
            isPrayerLogged: Bool = false,
            fastingLabel: String? = nil,
            recitingSurah: String? = nil
        ) {
            self.city = city
            self.hijri = hijri
            self.nextName = nextName
            self.nextTime = nextTime
            self.nextDate = nextDate
            self.progress = progress.isFinite ? min(1.0, max(0.0, progress)) : 0.0
            self.tasbihCount = max(0, tasbihCount)
            self.isPrayerLogged = isPrayerLogged
            self.fastingLabel = fastingLabel
            self.recitingSurah = recitingSurah
        }
    }

    public var appLabel: String

    public init(appLabel: String = "مِشكاة") {
        self.appLabel = appLabel
    }
}

@available(iOS 16.2, *)
private struct MishkahLiveCapsuleGlass: ViewModifier {
    let tint: Color

    func body(content: Content) -> some View {
        #if compiler(>=6.2)
        if #available(iOS 26.0, *) {
            content.glassEffect(.regular.interactive(), in: Capsule())
        } else {
            content.background(tint, in: Capsule())
        }
        #else
        content.background(tint, in: Capsule())
        #endif
    }
}

@available(iOS 16.2, *)
private struct MishkahLockScreenLiveActivityView: View {
    let context: ActivityViewContext<MishkahPrayerAttributes>

    private var safeProgress: Double {
        let p = context.state.progress
        return p.isFinite ? min(1.0, max(0.0, p)) : 0.0
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                Label(context.state.city, systemImage: "moon.stars.fill")
                    .font(.caption.bold())
                    .foregroundStyle(Color(red: 0.99, green: 0.90, blue: 0.54))
                if let fast = context.state.fastingLabel, !fast.isEmpty {
                    Text("· \(fast)")
                        .font(.caption2.bold())
                        .foregroundStyle(Color(red: 0.43, green: 0.91, blue: 0.72))
                }
                Spacer()
                Text(context.state.hijri)
                    .font(.caption2)
                    .foregroundStyle(.white.opacity(0.75))
            }

            HStack(alignment: .firstTextBaseline) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(context.state.nextName)
                        .font(.title3.bold())
                        .foregroundStyle(.white)
                    Text(context.state.nextTime)
                        .font(.subheadline.monospacedDigit().bold())
                        .foregroundStyle(Color(red: 0.99, green: 0.90, blue: 0.54))
                }
                Spacer()
                Text(timerInterval: MishkahDateRangeHelper.safeCountdownRange(to: context.state.nextDate), countsDown: true)
                    .font(.title2.monospacedDigit().bold())
                    .foregroundStyle(Color(red: 0.43, green: 0.91, blue: 0.72))
                    .multilineTextAlignment(.trailing)
            }

            if let surah = context.state.recitingSurah, !surah.isEmpty {
                Label(surah, systemImage: "waveform")
                    .font(.caption2.bold())
                    .foregroundStyle(Color(red: 0.43, green: 0.91, blue: 0.72))
                    .lineLimit(1)
            }

            ProgressView(value: safeProgress)
                .tint(Color(red: 0.90, green: 0.73, blue: 0.50))

            if #available(iOS 17.0, *) {
                HStack(spacing: 8) {
                    Button(intent: LogCurrentPrayerLiveIntent()) {
                        Label(
                            context.state.isPrayerLogged ? "مسجّلة ✓" : "صليتُ ✓",
                            systemImage: context.state.isPrayerLogged ? "checkmark.seal.fill" : "checkmark.circle"
                        )
                        .font(.caption2.bold())
                        .padding(.horizontal, 10)
                        .padding(.vertical, 5)
                        .modifier(MishkahLiveCapsuleGlass(tint: Color.green.opacity(0.24)))
                    }
                    .buttonStyle(.plain)
                    .widgetAccentable()

                    Button(intent: IncrementTasbihWidgetIntent()) {
                        Label("سبّح (\(context.state.tasbihCount))", systemImage: "sparkles")
                            .font(.caption2.bold())
                            .padding(.horizontal, 10)
                            .padding(.vertical, 5)
                            .modifier(MishkahLiveCapsuleGlass(tint: Color.yellow.opacity(0.20)))
                    }
                    .buttonStyle(.plain)
                    .widgetAccentable()

                    Spacer()
                }
                .foregroundStyle(.white)
            }
        }
        .padding(16)
        .activityBackgroundTint(Color(red: 0.03, green: 0.05, blue: 0.11).opacity(0.95))
        .activitySystemActionForegroundColor(.white)
        .widgetURL(URL(string: "mishkah://open?sheet=none"))
    }
}

@available(iOS 16.2, *)
private func buildMishkahActivityConfiguration() -> ActivityConfiguration<MishkahPrayerAttributes> {
    ActivityConfiguration(for: MishkahPrayerAttributes.self) { context in
        MishkahLockScreenLiveActivityView(context: context)
    } dynamicIsland: { context in
        let safeProgress = context.state.progress.isFinite ? min(1.0, max(0.0, context.state.progress)) : 0.0
        let countdownRange = MishkahDateRangeHelper.safeCountdownRange(to: context.state.nextDate)

        return DynamicIsland {
            DynamicIslandExpandedRegion(.leading) {
                VStack(alignment: .leading, spacing: 2) {
                    HStack(spacing: 4) {
                        Image(systemName: "moon.stars.fill")
                            .foregroundStyle(Color(red: 0.99, green: 0.90, blue: 0.54))
                        Text(context.state.nextName)
                            .font(.headline.bold())
                            .foregroundStyle(.white)
                    }
                    Text(context.state.city)
                        .font(.caption2)
                        .foregroundStyle(.white.opacity(0.7))
                        .lineLimit(1)
                }
            }
            DynamicIslandExpandedRegion(.trailing) {
                VStack(alignment: .trailing, spacing: 2) {
                    Text(context.state.nextTime)
                        .font(.headline.monospacedDigit().bold())
                        .foregroundStyle(Color(red: 0.99, green: 0.90, blue: 0.54))
                    Text(timerInterval: countdownRange, countsDown: true)
                        .font(.caption.monospacedDigit().bold())
                        .foregroundStyle(Color(red: 0.43, green: 0.91, blue: 0.72))
                }
            }
            DynamicIslandExpandedRegion(.bottom) {
                VStack(spacing: 8) {
                    ProgressView(value: safeProgress)
                        .tint(Color(red: 0.90, green: 0.73, blue: 0.50))

                    if #available(iOS 17.0, *) {
                        HStack(spacing: 8) {
                            Button(intent: LogCurrentPrayerLiveIntent()) {
                                Label(
                                    context.state.isPrayerLogged ? "مسجّلة ✓" : "صليتُ ✓",
                                    systemImage: "checkmark.circle.fill"
                                )
                                .font(.caption2.bold())
                                .padding(.horizontal, 10)
                                .padding(.vertical, 5)
                                .background(Color.green.opacity(0.25), in: Capsule())
                            }
                            .buttonStyle(.plain)

                            Button(intent: IncrementTasbihWidgetIntent()) {
                                Label("سبّح +١ (\(context.state.tasbihCount))", systemImage: "sparkles")
                                    .font(.caption2.bold())
                                    .padding(.horizontal, 10)
                                    .padding(.vertical, 5)
                                    .background(Color.yellow.opacity(0.22), in: Capsule())
                            }
                            .buttonStyle(.plain)

                            Spacer()

                            Link(destination: URL(string: "mishkah://open?sheet=qibla")!) {
                                Image(systemName: "safari.fill")
                                    .font(.caption.bold())
                                    .padding(6)
                                    .background(.white.opacity(0.14), in: Circle())
                            }
                        }
                        .foregroundStyle(.white)
                    } else {
                        Text(context.state.hijri)
                            .font(.caption2)
                            .foregroundStyle(.white.opacity(0.75))
                    }
                }
            }
        } compactLeading: {
            HStack(spacing: 4) {
                Image(systemName: context.state.recitingSurah != nil ? "waveform" : "moon.stars.fill")
                    .foregroundStyle(Color(red: 0.99, green: 0.90, blue: 0.54))
                Text(context.state.fastingLabel ?? context.state.nextName)
                    .font(.caption2.bold())
                    .lineLimit(1)
            }
        } compactTrailing: {
            Text(timerInterval: countdownRange, countsDown: true)
                .font(.caption2.monospacedDigit().bold())
                .foregroundStyle(Color(red: 0.43, green: 0.91, blue: 0.72))
                .frame(maxWidth: 56)
        } minimal: {
            ProgressView(value: safeProgress) {
                Image(systemName: "moon.stars.fill")
                    .foregroundStyle(Color(red: 0.99, green: 0.90, blue: 0.54))
            }
            .progressViewStyle(.circular)
            .tint(Color(red: 0.43, green: 0.91, blue: 0.72))
        }
        .keylineTint(Color(red: 0.90, green: 0.73, blue: 0.50))
        .widgetURL(URL(string: "mishkah://open?sheet=none"))
    }
}

/// iOS 16.2–17.x Live Activity (no opaque return-type mismatch)
@available(iOS 16.2, *)
public struct MishkahPrayerLiveActivity: Widget {
    public init() {}

    public var body: some WidgetConfiguration {
        buildMishkahActivityConfiguration()
    }
}

/// iOS 18+ Live Activity with watchOS Smart Stack supplemental activity families
@available(iOS 18.0, *)
public struct MishkahPrayerLiveActivityV18: Widget {
    public init() {}

    public var body: some WidgetConfiguration {
        buildMishkahActivityConfiguration()
            .supplementalActivityFamilies([.small, .medium])
    }
}
