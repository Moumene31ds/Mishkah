import SwiftUI
import WatchKit
import WidgetKit

// MARK: - watchOS 10 / 11 Companion App & Watch Face Complications for Apple Watch

#if os(watchOS)
public struct MishkahWatchAppView: View {
    @AppStorage("mishkah_tasbihCount", store: UserDefaults(suiteName: "group.app.mishkah.spiritual"))
    private var tasbihCount: Int = 0

    @State private var crownValue: Double = 0

    private var snap: MishkahSharedStore.Snapshot {
        MishkahSharedStore.load()
    }

    public init() {}

    public var body: some View {
        TabView {
            // Page 1: Live Prayer Countdown on Wrist
            VStack(spacing: 6) {
                Text(snap.city)
                    .font(.caption2.bold())
                    .foregroundStyle(Color(red: 0.99, green: 0.90, blue: 0.54))

                Text(snap.nextName)
                    .font(.title3.bold())
                    .foregroundStyle(.white)

                Text(snap.nextTime)
                    .font(.headline.monospacedDigit())
                    .foregroundStyle(Color(red: 0.99, green: 0.90, blue: 0.54))

                Text(timerInterval: Date()...max(Date(), snap.nextDate), countsDown: true)
                    .font(.footnote.monospacedDigit().bold())
                    .foregroundStyle(Color(red: 0.43, green: 0.91, blue: 0.72))
            }
            .padding()
            .containerBackground(Color(red: 0.03, green: 0.05, blue: 0.11).gradient, for: .tabView)

            // Page 2: Digital Crown & Tap Haptic Wrist Tasbih
            VStack(spacing: 8) {
                Text("مسبحة المعصم")
                    .font(.caption2)
                    .foregroundStyle(.white.opacity(0.75))

                Button {
                    incrementBead()
                } label: {
                    Text("\(tasbihCount)")
                        .font(.system(size: 34, weight: .black, design: .monospaced))
                        .foregroundStyle(Color(red: 0.99, green: 0.90, blue: 0.54))
                        .frame(maxWidth: .infinity, minHeight: 68)
                }
                .buttonStyle(.borderedProminent)
                .tint(Color(red: 0.08, green: 0.18, blue: 0.24))

                Button("تصفير", role: .destructive) {
                    tasbihCount = 0
                    WKInterfaceDevice.current().play(.click)
                }
                .font(.caption2)
            }
            .focusable(true)
            .digitalCrownRotation(
                $crownValue,
                from: 0,
                through: 10000,
                by: 1,
                sensitivity: .medium,
                isContinuous: true
            )
            .onChange(of: Int(crownValue)) { _, _ in
                incrementBead()
            }
            .containerBackground(Color(red: 0.03, green: 0.07, blue: 0.10).gradient, for: .tabView)
        }
        .tabViewStyle(.verticalPage)
    }

    private func incrementBead() {
        tasbihCount += 1
        if tasbihCount % 33 == 0 {
            WKInterfaceDevice.current().play(.success)
        } else {
            WKInterfaceDevice.current().play(.click)
        }
    }
}

public struct MishkahWatchComplication: Widget {
    public let kind = "MishkahWatchComplication"

    public init() {}

    public var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: MishkahPrayerProvider()) { entry in
            MishkahPrayerWidgetView(entry: entry)
        }
        .configurationDisplayName("مواقيت مِشكاة للساعة")
        .description("الصلاة القادمة والعد التنازلي على واجهة Apple Watch")
        .supportedFamilies([.accessoryCircular, .accessoryRectangular, .accessoryInline])
    }
}
#endif
