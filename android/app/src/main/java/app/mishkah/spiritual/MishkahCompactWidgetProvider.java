package app.mishkah.spiritual;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.SystemClock;
import android.widget.RemoteViews;

/**
 * Compact 2x1 Liquid-Glass Horizon Capsule Widget for Android Home Screen & Lock Screen.
 * Delivers an ultra-sleek pill showing City/Hijri, Next Prayer & Time, hardware Chronometer
 * countdown, live horizon progress bar, and 1-tap Mushaf & Qibla deep-link actions.
 */
public class MishkahCompactWidgetProvider extends AppWidgetProvider {

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        String action = intent != null ? intent.getAction() : null;
        if (
            Intent.ACTION_BOOT_COMPLETED.equals(action) ||
            Intent.ACTION_TIME_CHANGED.equals(action) ||
            Intent.ACTION_TIMEZONE_CHANGED.equals(action) ||
            Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)
        ) {
            MishkahPrayerWidgetProvider.refreshAllWidgets(context);
        }
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            updateCompactWidget(context, appWidgetManager, appWidgetId);
        }
        MishkahPrayerWidgetProvider.scheduleNextPrayerRefresh(context);
    }

    public static boolean hasInstances(Context context, AppWidgetManager manager) {
        if (manager == null) return false;
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, MishkahCompactWidgetProvider.class));
        return ids != null && ids.length > 0;
    }

    public static void refreshCompactWidgets(Context context, AppWidgetManager manager) {
        if (manager == null) return;
        int[] ids = manager.getAppWidgetIds(
            new ComponentName(context, MishkahCompactWidgetProvider.class)
        );
        if (ids != null && ids.length > 0) {
            for (int id : ids) {
                updateCompactWidget(context, manager, id);
            }
        }
    }

    private static void updateCompactWidget(
        Context context,
        AppWidgetManager manager,
        int appWidgetId
    ) {
        SharedPreferences prefs = context.getSharedPreferences(
            MishkahPrayerWidgetProvider.PREFS_NAME,
            Context.MODE_PRIVATE
        );
        MishkahPrayerWidgetProvider.ActivePrayerState state =
            MishkahPrayerWidgetProvider.resolveActivePrayer(prefs);

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_mishkah_compact);
        String header = state.hijri.isEmpty()
            ? state.city
            : (state.city + " • " + state.hijri);
        views.setTextViewText(R.id.compact_city_hijri, header);
        views.setTextViewText(R.id.compact_next_name, state.nextName);
        views.setTextViewText(R.id.compact_next_time, state.nextTime);
        views.setProgressBar(R.id.compact_progress, 1000, state.progressPermille, false);

        String loc = state.locale != null ? state.locale : "ar";
        String quranLbl;
        String qiblaLbl;
        switch (loc) {
            case "fr":
                quranLbl = "Coran";
                qiblaLbl = "Qibla";
                break;
            case "en":
                quranLbl = "Quran";
                qiblaLbl = "Qibla";
                break;
            case "tr":
                quranLbl = "Kur'an";
                qiblaLbl = "Kıble";
                break;
            case "id":
                quranLbl = "Qur'an";
                qiblaLbl = "Kiblat";
                break;
            case "ur":
                quranLbl = "قرآن";
                qiblaLbl = "قبلہ";
                break;
            default:
                quranLbl = "قرآن";
                qiblaLbl = "قبلة";
                break;
        }
        views.setTextViewText(R.id.compact_btn_quran, quranLbl);
        views.setTextViewText(R.id.compact_btn_qibla, qiblaLbl);

        long nowMs = System.currentTimeMillis();
        long remainingMs = Math.max(0L, state.nextEpochMs - nowMs);
        if (state.nextEpochMs > nowMs) {
            long base = SystemClock.elapsedRealtime() + remainingMs;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                views.setChronometerCountDown(R.id.compact_countdown, true);
            }
            views.setChronometer(R.id.compact_countdown, base, "%s", true);
        } else {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                views.setChronometerCountDown(R.id.compact_countdown, false);
            }
            views.setChronometer(R.id.compact_countdown, SystemClock.elapsedRealtime(), "--:--", false);
        }

        views.setOnClickPendingIntent(
            R.id.compact_root,
            MishkahPrayerWidgetProvider.buildDeepLinkPendingIntent(context, 451, null)
        );
        views.setOnClickPendingIntent(
            R.id.compact_btn_quran,
            MishkahPrayerWidgetProvider.buildDeepLinkPendingIntent(context, 452, "mishkah://open?sheet=quran")
        );
        views.setOnClickPendingIntent(
            R.id.compact_btn_qibla,
            MishkahPrayerWidgetProvider.buildDeepLinkPendingIntent(context, 453, "mishkah://open?sheet=qibla")
        );

        manager.updateAppWidget(appWidgetId, views);
    }
}
