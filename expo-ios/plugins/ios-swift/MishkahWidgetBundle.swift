import SwiftUI
import WidgetKit

/// Entry point for the iOS Widget Extension Target (`MishkahWidgets`).
/// Automatically picks the iOS 18+ Live Activity (with Apple Watch Smart Stack support)
/// or falls back cleanly to iOS 16.2+ Live Activity with zero opaque return-type errors.
@main
struct MishkahWidgetBundle: WidgetBundle {
    var body: some Widget {
        MishkahPrayerHomeWidget()
        if #available(iOS 17.0, *) {
            MishkahInteractiveTasbihWidget()
        }
        if #available(iOS 16.0, *) {
            MishkahKhatmahRingWidget()
        }
        if #available(iOS 18.0, *) {
            MishkahPrayerLiveActivityV18()
            MishkahQiblaControlWidget()
            MishkahQuranControlWidget()
            MishkahStandByControlWidget()
            MishkahMosqueQuietControlToggle()
        } else if #available(iOS 16.2, *) {
            MishkahPrayerLiveActivity()
        }
    }
}
