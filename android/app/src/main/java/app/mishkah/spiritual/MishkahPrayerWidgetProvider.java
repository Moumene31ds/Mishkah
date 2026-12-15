package app.mishkah.spiritual;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.SystemClock;
import android.view.View;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Royal 4x2 Liquid-Glass Prayer Dashboard Widget for Android Home Screen & Lock Screen.
 * Features hardware Chronometer countdown, dynamic horizon progress bar, 5-column illuminated
 * prayer grid, quick-launch Mushaf/Qibla/Athkar chips, and autonomous multi-day rollover.
 */
public class MishkahPrayerWidgetProvider extends AppWidgetProvider {

    public static final String PREFS_NAME = "mishkah_os_widget";

    private static final int[] BOX_IDS = {
        R.id.widget_p0_box,
        R.id.widget_p1_box,
        R.id.widget_p2_box,
        R.id.widget_p3_box,
        R.id.widget_p4_box
    };

    private static final int[] NAME_IDS = {
        R.id.widget_p0_name,
        R.id.widget_p1_name,
        R.id.widget_p2_name,
        R.id.widget_p3_name,
        R.id.widget_p4_name
    };

    private static final int[] TIME_IDS = {
        R.id.widget_p0_time,
        R.id.widget_p1_time,
        R.id.widget_p2_time,
        R.id.widget_p3_time,
        R.id.widget_p4_time
    };

    public static final class ActivePrayerState {
        public final String city;
        public final String hijri;
        public final String nextLabel;
        public final String nextName;
        public final String nextTime;
        public final String strip;
        public final long nextEpochMs;
        public final long prevEpochMs;
        public final int progressPermille;
        public final int activeIndex;
        public final String[] fiveNames;
        public final String[] fiveTimes;
        public final String locale;

        public ActivePrayerState(
            String city,
            String hijri,
            String nextLabel,
            String nextName,
            String nextTime,
            String strip,
            long nextEpochMs,
            long prevEpochMs,
            int progressPermille,
            int activeIndex,
            String[] fiveNames,
            String[] fiveTimes,
            String locale
        ) {
            this.city = city;
            this.hijri = hijri;
            this.nextLabel = nextLabel;
            this.nextName = nextName;
            this.nextTime = nextTime;
            this.strip = strip;
            this.nextEpochMs = nextEpochMs;
            this.prevEpochMs = prevEpochMs;
            this.progressPermille = progressPermille;
            this.activeIndex = activeIndex;
            this.fiveNames = fiveNames;
            this.fiveTimes = fiveTimes;
            this.locale = locale;
        }
    }

    private static int computeLiveProgress(long nowMs, long prevMs, long nextMs, int fallbackPermille) {
        if (nextMs > nowMs && prevMs > 0L && nextMs > prevMs) {
            long span = nextMs - prevMs;
            long elapsed = Math.max(0L, nowMs - prevMs);
            int p = (int) ((elapsed * 1000L) / span);
            return Math.max(35, Math.min(985, p));
        }
        return Math.max(35, Math.min(985, fallbackPermille));
    }

    private static void parseFivePrayersJson(
        String rawJson,
        String[] outNames,
        String[] outTimes
    ) {
        if (rawJson == null || rawJson.isEmpty()) return;
        try {
            JSONArray arr = new JSONArray(rawJson);
            int limit = Math.min(5, arr.length());
            for (int i = 0; i < limit; i++) {
                JSONObject obj = arr.optJSONObject(i);
                if (obj == null) continue;
                outNames[i] = obj.optString("name", outNames[i]);
                outTimes[i] = obj.optString("time", outTimes[i]);
            }
        } catch (Throwable ignored) {
            // Keep defaults
        }
    }

    public static ActivePrayerState resolveActivePrayer(SharedPreferences prefs) {
        String city = prefs.getString("city", "مِشكاة");
        String hijri = prefs.getString("hijri", "");
        String nextLabel = prefs.getString("nextLabel", "الصلاة القادمة");
        String nextName = prefs.getString("nextName", "--");
        String nextTime = prefs.getString("nextTime", "--:--");
        String strip = prefs.getString("strip", "افتح مِشكاة لمزامنة المواقيت");
        String locale = prefs.getString("locale", "ar");
        long nextEpochMs = prefs.getLong("nextEpochMs", 0L);
        long prevEpochMs = prefs.getLong("prevEpochMs", 0L);
        int storedPermille = prefs.getInt("progressPermille", 320);
        int activeIndex = prefs.getInt("activeIndex", -1);

        String[] fiveNames = new String[] { "", "", "", "", "" };
        String[] fiveTimes = new String[] { "", "", "", "", "" };
        parseFivePrayersJson(prefs.getString("fivePrayersJson", ""), fiveNames, fiveTimes);

        long nowMs = System.currentTimeMillis();
        if (nextEpochMs > nowMs) {
            int liveProgress = computeLiveProgress(nowMs, prevEpochMs, nextEpochMs, storedPermille);
            return new ActivePrayerState(
                city,
                hijri,
                nextLabel,
                nextName,
                nextTime,
                strip,
                nextEpochMs,
                prevEpochMs,
                liveProgress,
                activeIndex,
                fiveNames,
                fiveTimes,
                locale
            );
        }

        String upcomingJson = prefs.getString("upcomingJson", "");
        if (!upcomingJson.isEmpty()) {
            try {
                JSONArray arr = new JSONArray(upcomingJson);
                long rollingPrev = nextEpochMs > 0L ? nextEpochMs : prevEpochMs;
                for (int i = 0; i < arr.length(); i++) {
                    JSONObject item = arr.optJSONObject(i);
                    if (item == null) continue;
                    long ep = item.optLong("epochMs", 0L);
                    if (ep > nowMs) {
                        String uName = item.optString("name", nextName);
                        String uTime = item.optString("time", nextTime);
                        String uHijri = item.optString("hijri", hijri);
                        String uStrip = item.optString("strip", strip);
                        int uIdx = item.optInt("fiveIndex", -1);
                        JSONArray uFive = item.optJSONArray("fivePrayers");
                        if (uFive != null && uFive.length() >= 5) {
                            parseFivePrayersJson(uFive.toString(), fiveNames, fiveTimes);
                        }
                        long effPrev = item.optLong("prevEpochMs", rollingPrev);
                        int liveProgress = computeLiveProgress(nowMs, effPrev, ep, 120);
                        return new ActivePrayerState(
                            city,
                            uHijri.isEmpty() ? hijri : uHijri,
                            nextLabel,
                            uName,
                            uTime,
                            uStrip.isEmpty() ? strip : uStrip,
                            ep,
                            effPrev,
                            liveProgress,
                            uIdx,
                            fiveNames,
                            fiveTimes,
                            locale
                        );
                    }
                    rollingPrev = ep;
                }
            } catch (Throwable ignored) {
                // Fallback below
            }
        }

        return new ActivePrayerState(
            city,
            hijri,
            nextLabel,
            nextName,
            nextTime,
            strip,
            0L,
            0L,
            0,
            activeIndex,
            fiveNames,
            fiveTimes,
            locale
        );
    }

    public static PendingIntent buildDeepLinkPendingIntent(
        Context context,
        int requestCode,
        String deepLinkUri
    ) {
        Intent intent = new Intent(context, MainActivity.class);
        if (deepLinkUri != null && !deepLinkUri.isEmpty()) {
            intent.setAction(Intent.ACTION_VIEW);
            intent.setData(Uri.parse(deepLinkUri));
        }
        MainActivity.markInternalTrustedIntent(context, intent);
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(
            context,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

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
            refreshAllWidgets(context);
        }
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            updateSingleWidget(context, appWidgetManager, appWidgetId);
        }
        scheduleNextPrayerRefresh(context);
    }

    public static void refreshAllWidgets(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        if (manager == null) return;

        int[] fullIds = manager.getAppWidgetIds(
            new ComponentName(context, MishkahPrayerWidgetProvider.class)
        );
        if (fullIds != null && fullIds.length > 0) {
            for (int id : fullIds) {
                updateSingleWidget(context, manager, id);
            }
        }

        MishkahCompactWidgetProvider.refreshCompactWidgets(context, manager);

        if ((fullIds != null && fullIds.length > 0) || MishkahCompactWidgetProvider.hasInstances(context, manager)) {
            scheduleNextPrayerRefresh(context);
        }
    }

    public static void scheduleNextPrayerRefresh(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        ActivePrayerState state = resolveActivePrayer(prefs);
        if (state.nextEpochMs <= System.currentTimeMillis()) return;

        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;

        Intent updateIntent = new Intent(context, MishkahAlarmReceiver.class);
        updateIntent.setAction(MishkahAlarmReceiver.ACTION_WIDGET_ROLLOVER);
        PendingIntent pi = PendingIntent.getBroadcast(
            context,
            405,
            updateIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        long triggerAt = state.nextEpochMs + 1500L;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !am.canScheduleExactAlarms()) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pi);
                } else {
                    am.set(AlarmManager.RTC_WAKEUP, triggerAt, pi);
                }
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pi);
            } else {
                am.setExact(AlarmManager.RTC_WAKEUP, triggerAt, pi);
            }
        } catch (Throwable ignored) {
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pi);
                } else {
                    am.set(AlarmManager.RTC_WAKEUP, triggerAt, pi);
                }
            } catch (Throwable ignored2) {
                // Safe fallback
            }
        }
    }

    private static void updateSingleWidget(
        Context context,
        AppWidgetManager manager,
        int appWidgetId
    ) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        ActivePrayerState state = resolveActivePrayer(prefs);

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_mishkah_prayer);
        views.setTextViewText(R.id.widget_city, state.city);
        views.setTextViewText(R.id.widget_hijri, state.hijri);
        views.setTextViewText(R.id.widget_next_label, state.nextLabel);
        views.setTextViewText(R.id.widget_next_name, state.nextName);
        views.setTextViewText(R.id.widget_next_time, state.nextTime);
        views.setProgressBar(R.id.widget_horizon_bar, 1000, state.progressPermille, false);

        String loc = state.locale != null ? state.locale : "ar";
        String quranLbl;
        String qiblaLbl;
        String athkarLbl;
        switch (loc) {
            case "fr":
                quranLbl = "Coran";
                qiblaLbl = "Qibla";
                athkarLbl = "Athkar";
                break;
            case "en":
                quranLbl = "Quran";
                qiblaLbl = "Qibla";
                athkarLbl = "Athkar";
                break;
            case "tr":
                quranLbl = "Kur'an";
                qiblaLbl = "Kıble";
                athkarLbl = "Zikir";
                break;
            case "id":
                quranLbl = "Al-Qur'an";
                qiblaLbl = "Kiblat";
                athkarLbl = "Dzikir";
                break;
            case "ur":
                quranLbl = "قرآن";
                qiblaLbl = "قبلہ";
                athkarLbl = "اذکار";
                break;
            default:
                quranLbl = "المصحف";
                qiblaLbl = "القبلة";
                athkarLbl = "الأذكار";
                break;
        }
        views.setTextViewText(R.id.widget_btn_quran, quranLbl);
        views.setTextViewText(R.id.widget_btn_qibla, qiblaLbl);
        views.setTextViewText(R.id.widget_btn_athkar, athkarLbl);

        boolean hasFiveGrid = !state.fiveTimes[0].isEmpty();
        if (hasFiveGrid) {
            views.setViewVisibility(R.id.widget_five_grid, View.VISIBLE);
            views.setViewVisibility(R.id.widget_schedule_strip, View.GONE);
            for (int i = 0; i < 5; i++) {
                boolean isActive = (i == state.activeIndex) ||
                    (state.activeIndex < 0 && !state.nextName.isEmpty() && state.nextName.equals(state.fiveNames[i]));
                views.setInt(
                    BOX_IDS[i],
                    "setBackgroundResource",
                    isActive ? R.drawable.widget_prayer_cell_active_bg : R.drawable.widget_prayer_cell_bg
                );
                views.setTextViewText(NAME_IDS[i], state.fiveNames[i]);
                views.setTextViewText(TIME_IDS[i], state.fiveTimes[i]);
                views.setTextColor(NAME_IDS[i], isActive ? Color.parseColor("#FFFDE68A") : Color.parseColor("#B8FFFFFF"));
                views.setTextColor(TIME_IDS[i], isActive ? Color.parseColor("#FFFDE68A") : Color.parseColor("#FFFFFFFF"));
            }
        } else {
            views.setViewVisibility(R.id.widget_five_grid, View.GONE);
            views.setViewVisibility(R.id.widget_schedule_strip, View.VISIBLE);
            views.setTextViewText(R.id.widget_schedule_strip, state.strip);
        }

        long nowMs = System.currentTimeMillis();
        long remainingMs = Math.max(0L, state.nextEpochMs - nowMs);
        if (state.nextEpochMs > nowMs) {
            long base = SystemClock.elapsedRealtime() + remainingMs;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                views.setChronometerCountDown(R.id.widget_countdown, true);
            }
            views.setChronometer(R.id.widget_countdown, base, "%s", true);
        } else {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                views.setChronometerCountDown(R.id.widget_countdown, false);
            }
            views.setChronometer(R.id.widget_countdown, SystemClock.elapsedRealtime(), "--:--", false);
        }

        views.setOnClickPendingIntent(
            R.id.widget_root,
            buildDeepLinkPendingIntent(context, 401, null)
        );
        views.setOnClickPendingIntent(
            R.id.widget_btn_quran,
            buildDeepLinkPendingIntent(context, 411, "mishkah://open?sheet=quran")
        );
        views.setOnClickPendingIntent(
            R.id.widget_btn_qibla,
            buildDeepLinkPendingIntent(context, 412, "mishkah://open?sheet=qibla")
        );
        views.setOnClickPendingIntent(
            R.id.widget_btn_athkar,
            buildDeepLinkPendingIntent(context, 413, "mishkah://open?action=open_athkar")
        );

        manager.updateAppWidget(appWidgetId, views);
    }
}
