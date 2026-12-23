package app.mishkah.spiritual;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.service.notification.StatusBarNotification;
import androidx.core.app.NotificationCompat;
import java.lang.reflect.Method;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import org.json.JSONObject;

/**
 * Native Background Exact Prayer Alarm Receiver, Boot Re-Armer, Auto-DND Controller,
 * and Rich Actionable Notification Dispatcher for Mishkah v5.1.1.
 */
public class MishkahAlarmReceiver extends BroadcastReceiver {

    public static final String ACTION_EXACT_PRAYER_ALARM = "app.mishkah.spiritual.EXACT_PRAYER_ALARM";
    public static final String ACTION_QUICK_MOSQUE_DND = "app.mishkah.spiritual.QUICK_MOSQUE_DND";
    public static final String ACTION_RESTORE_DND = "app.mishkah.spiritual.RESTORE_DND";
    public static final String ACTION_WIDGET_ROLLOVER = "app.mishkah.spiritual.WIDGET_ROLLOVER";
    public static final String ACTION_SNOOZE_PRAYER_ALARM = "app.mishkah.spiritual.SNOOZE_PRAYER_ALARM";

    public static final String LIVE_CHANNEL_ID = "mishkah_live_prayer_updates";
    public static final int LIVE_NOTIFICATION_ID = 7700;
    private static final int ADHAN_NOTIFICATION_BASE = 8800;
    private static final int ALARM_REQUEST_BASE = 9100;
    private static final int DND_RESTORE_REQ_CODE = 9199;
    private static final int SNOOZE_REQ_CODE = 9210;

    public static int getPrayerCode(String prayerKey) {
        if (prayerKey == null) return ALARM_REQUEST_BASE;
        switch (prayerKey.toLowerCase(Locale.US)) {
            case "fajr":
                return ALARM_REQUEST_BASE + 1;
            case "sunrise":
            case "shuruq":
                return ALARM_REQUEST_BASE + 2;
            case "dhuhr":
                return ALARM_REQUEST_BASE + 3;
            case "asr":
                return ALARM_REQUEST_BASE + 4;
            case "maghrib":
                return ALARM_REQUEST_BASE + 5;
            case "isha":
                return ALARM_REQUEST_BASE + 6;
            default:
                return ALARM_REQUEST_BASE + Math.abs(prayerKey.hashCode() % 80);
        }
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        if (context == null || intent == null) return;
        String action = intent.getAction();
        if (action == null) return;

        if (
            Intent.ACTION_BOOT_COMPLETED.equals(action) ||
            Intent.ACTION_MY_PACKAGE_REPLACED.equals(action) ||
            Intent.ACTION_TIME_CHANGED.equals(action) ||
            Intent.ACTION_TIMEZONE_CHANGED.equals(action) ||
            (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S
                && AlarmManager.ACTION_SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED.equals(action))
        ) {
            rearmPersistedAlarms(context);
            MishkahPrayerWidgetProvider.refreshAllWidgets(context);
            syncLiveNotificationFromPrefs(context);
            return;
        }

        if (ACTION_WIDGET_ROLLOVER.equals(action)) {
            MishkahPrayerWidgetProvider.refreshAllWidgets(context);
            syncLiveNotificationFromPrefs(context);
            return;
        }

        if (ACTION_QUICK_MOSQUE_DND.equals(action)) {
            cancelActiveAdhanNotifications(context);
            activateTemporaryDnd(context, 25);
            return;
        }

        if (ACTION_RESTORE_DND.equals(action)) {
            restoreNormalDnd(context);
            return;
        }

        if (ACTION_SNOOZE_PRAYER_ALARM.equals(action)) {
            String prayerKey = intent.getStringExtra("prayerKey");
            String title = intent.getStringExtra("title");
            String body = intent.getStringExtra("body");
            String soundRaw = intent.getStringExtra("soundRaw");
            boolean useAlarmStream = intent.getBooleanExtra("useAlarmStream", false);
            String vibrationPattern = intent.getStringExtra("vibrationPattern");
            boolean galaxyWatchBridge = intent.getBooleanExtra("galaxyWatchBridge", true);
            int snoozeMins = intent.getIntExtra("snoozeMinutes", 5);
            if (snoozeMins < 1 || snoozeMins > 30) snoozeMins = 5;
            cancelActiveAdhanNotifications(context);
            scheduleSnoozeAlarm(
                context,
                prayerKey != null ? prayerKey : "prayer",
                snoozeMins,
                title,
                body,
                soundRaw,
                useAlarmStream,
                vibrationPattern,
                galaxyWatchBridge
            );
            return;
        }

        if (ACTION_EXACT_PRAYER_ALARM.equals(action)) {
            String prayerKey = intent.getStringExtra("prayerKey");
            String title = intent.getStringExtra("title");
            String body = intent.getStringExtra("body");
            String soundRaw = intent.getStringExtra("soundRaw");
            boolean autoDnd = intent.getBooleanExtra("autoDnd", false);
            boolean useAlarmStream = intent.getBooleanExtra("useAlarmStream", false);
            String vibrationPattern = intent.getStringExtra("vibrationPattern");
            boolean galaxyWatchBridge = intent.getBooleanExtra("galaxyWatchBridge", true);
            int snoozeMins = intent.getIntExtra("snoozeMinutes", 5);
            boolean fullScreenWake = intent.getBooleanExtra("fullScreenWake", true);

            MishkahPrayerWidgetProvider.refreshAllWidgets(context);
            syncLiveNotificationFromPrefs(context);

            SharedPreferences prefs = context.getSharedPreferences(
                MishkahPrayerWidgetProvider.PREFS_NAME,
                Context.MODE_PRIVATE
            );
            long mosqueQuietUntil = prefs.getLong("mosqueQuietUntilMs", 0L);
            boolean isMosqueQuiet = mosqueQuietUntil > System.currentTimeMillis();

            if ((autoDnd || prefs.getBoolean("autoPrayerDnd", false)) && !isMosqueQuiet) {
                activateTemporaryDnd(context, 20);
            }

            if (!isMosqueQuiet && !hasRecentPluginAdhanNotification(context)) {
                dispatchFallbackExactAdhanNotification(
                    context,
                    prayerKey != null ? prayerKey : "prayer",
                    title,
                    body,
                    soundRaw,
                    useAlarmStream,
                    vibrationPattern,
                    galaxyWatchBridge,
                    snoozeMins,
                    fullScreenWake
                );
            }
        }
    }

    private static boolean isAdhanNotificationChannel(StatusBarNotification sbn) {
        if (sbn == null || sbn.getId() == LIVE_NOTIFICATION_ID) return false;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Notification notif = sbn.getNotification();
            String channelId = notif != null ? notif.getChannelId() : null;
            return channelId != null
                && (channelId.startsWith("mishkah_adhan_") || channelId.startsWith("mishkah_exact_"));
        }
        int id = sbn.getId();
        return id >= ADHAN_NOTIFICATION_BASE && id <= ADHAN_NOTIFICATION_BASE + 90;
    }

    private static boolean hasRecentPluginAdhanNotification(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return false;
        try {
            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return false;
            StatusBarNotification[] active = nm.getActiveNotifications();
            if (active == null) return false;
            long now = System.currentTimeMillis();
            for (StatusBarNotification sbn : active) {
                if (!isAdhanNotificationChannel(sbn)) continue;
                if (Math.abs(now - sbn.getPostTime()) <= 65_000L) {
                    return true;
                }
            }
        } catch (Throwable ignored) {
            // Safe fallback
        }
        return false;
    }

    private static void cancelActiveAdhanNotifications(Context context) {
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        for (int i = 0; i <= 10; i++) {
            nm.cancel(ADHAN_NOTIFICATION_BASE + i);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            try {
                StatusBarNotification[] active = nm.getActiveNotifications();
                if (active != null) {
                    for (StatusBarNotification sbn : active) {
                        if (isAdhanNotificationChannel(sbn)) {
                            nm.cancel(sbn.getId());
                        }
                    }
                }
            } catch (Throwable ignored) {
                // Ignore
            }
        }
    }

    private static void activateTemporaryDnd(Context context, int minutes) {
        long untilMs = System.currentTimeMillis() + (minutes * 60_000L);
        SharedPreferences prefs = context.getSharedPreferences(
            MishkahPrayerWidgetProvider.PREFS_NAME,
            Context.MODE_PRIVATE
        );
        prefs.edit().putLong("mosqueQuietUntilMs", untilMs).apply();

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            try {
                NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm != null && nm.isNotificationPolicyAccessGranted()) {
                    SharedPreferences dndPrefs = context.getSharedPreferences(
                        MainActivity.DND_PREFS_NAME,
                        Context.MODE_PRIVATE
                    );
                    if (!dndPrefs.getBoolean(MainActivity.KEY_DND_ACTIVE, false)) {
                        int currentFilter = nm.getCurrentInterruptionFilter();
                        dndPrefs.edit()
                            .putInt(MainActivity.KEY_PREVIOUS_DND_FILTER, currentFilter)
                            .putBoolean(MainActivity.KEY_DND_ACTIVE, true)
                            .apply();
                    }
                    nm.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_PRIORITY);
                }
            } catch (Throwable ignored) {
                // Ignore if DND access was revoked
            }
        }

        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am != null) {
            Intent restoreIntent = new Intent(context, MishkahAlarmReceiver.class);
            restoreIntent.setAction(ACTION_RESTORE_DND);
            MainActivity.markInternalTrustedIntent(context, restoreIntent);
            PendingIntent pi = PendingIntent.getBroadcast(
                context,
                DND_RESTORE_REQ_CODE,
                restoreIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !am.canScheduleExactAlarms()) {
                    am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, untilMs, pi);
                } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, untilMs, pi);
                } else {
                    am.setExact(AlarmManager.RTC_WAKEUP, untilMs, pi);
                }
            } catch (Throwable ignored) {
                try {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, untilMs, pi);
                    } else {
                        am.set(AlarmManager.RTC_WAKEUP, untilMs, pi);
                    }
                } catch (Throwable ignored2) {
                    // Safe fallback
                }
            }
        }
    }

    private static void restoreNormalDnd(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(
            MishkahPrayerWidgetProvider.PREFS_NAME,
            Context.MODE_PRIVATE
        );
        prefs.edit().putLong("mosqueQuietUntilMs", 0L).apply();
        SharedPreferences dndPrefs = context.getSharedPreferences(
            MainActivity.DND_PREFS_NAME,
            Context.MODE_PRIVATE
        );
        int previousFilter = dndPrefs.getInt(
            MainActivity.KEY_PREVIOUS_DND_FILTER,
            NotificationManager.INTERRUPTION_FILTER_ALL
        );
        dndPrefs.edit().putBoolean(MainActivity.KEY_DND_ACTIVE, false).apply();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            try {
                NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm != null && nm.isNotificationPolicyAccessGranted()) {
                    nm.setInterruptionFilter(previousFilter);
                }
            } catch (Throwable ignored) {
                // Safe fallback
            }
        }
    }

    private static long[] resolveNativeVibrationPattern(String mode) {
        if ("none".equals(mode)) {
            return new long[0];
        }
        if ("heartbeat_soft".equals(mode)) {
            return new long[]{0L, 120L, 90L, 180L, 320L, 120L, 90L, 180L};
        }
        if ("double_tap".equals(mode)) {
            return new long[]{0L, 90L, 80L, 140L};
        }
        if ("gentle_wave".equals(mode)) {
            return new long[]{0L, 60L, 120L, 90L, 120L, 120L};
        }
        return new long[]{0L, 180L, 110L, 180L, 260L, 280L};
    }

    private static void scheduleSnoozeAlarm(
        Context context,
        String prayerKey,
        int minutes,
        String rawTitle,
        String rawBody,
        String rawSound,
        boolean useAlarmStream,
        String vibrationPattern,
        boolean galaxyWatchBridge
    ) {
        try {
            AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            long triggerMs = System.currentTimeMillis() + (minutes * 60_000L);
            Intent i = new Intent(context, MishkahAlarmReceiver.class);
            i.setAction(ACTION_EXACT_PRAYER_ALARM);
            i.putExtra("prayerKey", prayerKey);
            i.putExtra("title", (rawTitle != null && !rawTitle.isEmpty()) ? ("⏰ " + rawTitle) : "⏰ تذكير الصلاة — مِشكاة");
            i.putExtra("body", rawBody != null ? rawBody : "");
            i.putExtra("soundRaw", rawSound != null ? rawSound : "");
            i.putExtra("autoDnd", false);
            i.putExtra("useAlarmStream", useAlarmStream);
            i.putExtra("vibrationPattern", vibrationPattern != null ? vibrationPattern : "double_tap");
            i.putExtra("galaxyWatchBridge", galaxyWatchBridge);

            PendingIntent pi = PendingIntent.getBroadcast(
                context,
                SNOOZE_REQ_CODE,
                i,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !am.canScheduleExactAlarms()) {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerMs, pi);
            } else {
                PendingIntent showIntent = MishkahPrayerWidgetProvider.buildDeepLinkPendingIntent(
                    context,
                    SNOOZE_REQ_CODE + 200,
                    "mishkah://open?action=prayer_entered&prayer=" + prayerKey
                );
                AlarmManager.AlarmClockInfo info =
                    new AlarmManager.AlarmClockInfo(triggerMs, showIntent);
                am.setAlarmClock(info, pi);
            }
        } catch (Throwable ignored) {
            // Safe fallback
        }
    }

    private static void dispatchFallbackExactAdhanNotification(
        Context context,
        String prayerKey,
        String rawTitle,
        String rawBody,
        String rawSoundName,
        boolean useAlarmStream,
        String vibrationPattern,
        boolean galaxyWatchBridge,
        int snoozeMinutes,
        boolean fullScreenWake
    ) {
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        SharedPreferences prefs = context.getSharedPreferences(
            MishkahPrayerWidgetProvider.PREFS_NAME,
            Context.MODE_PRIVATE
        );
        String locale = prefs.getString("locale", "ar");
        boolean isFr = "fr".equals(locale);
        boolean isEn = "en".equals(locale);
        boolean isTr = "tr".equals(locale);
        boolean isId = "id".equals(locale);
        boolean isUr = "ur".equals(locale);
        int safeSnooze = (snoozeMinutes >= 1 && snoozeMinutes <= 30) ? snoozeMinutes : 5;
        long[] vibPattern = resolveNativeVibrationPattern(vibrationPattern);
        boolean enableVib = vibPattern.length > 0;

        Uri soundUri;
        String baseChannelId;
        if (rawSoundName != null && rawSoundName.startsWith("content://")) {
            soundUri = Uri.parse(rawSoundName);
            baseChannelId = "mishkah_exact_uri_" + Math.abs(rawSoundName.hashCode() % 1000000);
        } else if ("device_default".equals(rawSoundName)) {
            soundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
            baseChannelId = "mishkah_exact_default_tone";
        } else {
            String cleanSound = (rawSoundName != null && !rawSoundName.isEmpty())
                ? rawSoundName.replace(".mp3", "").replace(".wav", "").replaceAll("[^a-z0-9_]", "")
                : ("fajr".equalsIgnoreCase(prayerKey) ? "adhan_fajr" : "adhan_ali_mulla");
            if (!"fajr".equalsIgnoreCase(prayerKey)
                && ("adhan_fajr".equals(cleanSound) || "adhan_malek_chebae".equals(cleanSound))) {
                cleanSound = "adhan_ali_mulla";
            }
            int resId = context.getResources().getIdentifier(cleanSound, "raw", context.getPackageName());
            if (resId == 0) {
                cleanSound = "adhan_ali_mulla";
                resId = context.getResources().getIdentifier(cleanSound, "raw", context.getPackageName());
            }
            soundUri = resId != 0
                ? Uri.parse("android.resource://" + context.getPackageName() + "/" + resId)
                : RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
            baseChannelId = "mishkah_exact_guard_" + cleanSound;
        }
        String vibKey = (vibrationPattern != null && !vibrationPattern.isEmpty())
            ? vibrationPattern.replaceAll("[^a-zA-Z0-9_]", "")
            : "adhan_cadence";
        String channelId = (useAlarmStream ? (baseChannelId + "_alarm") : baseChannelId)
            + "_v" + Math.abs(vibKey.hashCode() % 10000);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            try {
                List<NotificationChannel> allChannels = nm.getNotificationChannels();
                if (allChannels != null) {
                    List<String> staleExactIds = new ArrayList<>();
                    for (NotificationChannel existing : allChannels) {
                        if (existing != null && existing.getId() != null
                            && existing.getId().startsWith("mishkah_exact_")) {
                            staleExactIds.add(existing.getId());
                        }
                    }
                    if (staleExactIds.size() > 20) {
                        int excess = staleExactIds.size() - 18;
                        for (String staleId : staleExactIds) {
                            if (excess <= 0) break;
                            if (!channelId.equals(staleId)) {
                                nm.deleteNotificationChannel(staleId);
                                excess--;
                            }
                        }
                    }
                }
            } catch (Throwable ignored) {
                // Safe fallback if OEM blocks channel enumeration
            }

            NotificationChannel ch = new NotificationChannel(
                channelId,
                isFr ? "Adhan Exact Mishkah" : isEn ? "Mishkah Exact Adhan" : "أذان مِشكاة الدقيق",
                NotificationManager.IMPORTANCE_HIGH
            );
            ch.enableLights(true);
            ch.setLightColor(Color.parseColor("#E6B980"));
            ch.enableVibration(enableVib);
            if (enableVib) {
                ch.setVibrationPattern(vibPattern);
            }
            ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            ch.setBypassDnd(useAlarmStream);
            if (soundUri != null) {
                AudioAttributes attrs = new AudioAttributes.Builder()
                    .setUsage(useAlarmStream ? AudioAttributes.USAGE_ALARM : AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build();
                ch.setSound(soundUri, attrs);
            }
            nm.createNotificationChannel(ch);
        }

        String title = (rawTitle != null && !rawTitle.isEmpty())
            ? rawTitle
            : (isFr ? "Heure de la prière — Mishkah" : isEn ? "Prayer Time Entered — Mishkah" : "حان الآن موعد الصلاة — مِشكاة");
        String body = (rawBody != null && !rawBody.isEmpty())
            ? rawBody
            : (isFr ? "Venez à la prière, venez à la félicité." : isEn ? "Hasten to prayer, hasten to peace." : "حيّ على الصلاة • حيّ على الفلاح");

        int notifId = ADHAN_NOTIFICATION_BASE + (getPrayerCode(prayerKey) - ALARM_REQUEST_BASE);
        int actionReqBase = notifId * 10;

        PendingIntent openPi = MishkahPrayerWidgetProvider.buildDeepLinkPendingIntent(
            context,
            actionReqBase + 1,
            "mishkah://open?action=prayer_entered&prayer=" + prayerKey
        );
        PendingIntent prayedPi = MishkahPrayerWidgetProvider.buildDeepLinkPendingIntent(
            context,
            actionReqBase + 2,
            "mishkah://open?action=mark_prayed&prayer=" + prayerKey
        );
        PendingIntent athkarPi = MishkahPrayerWidgetProvider.buildDeepLinkPendingIntent(
            context,
            actionReqBase + 3,
            "mishkah://open?action=open_athkar&athkar=afterPrayer"
        );

        Intent quietIntent = new Intent(context, MishkahAlarmReceiver.class);
        quietIntent.setAction(ACTION_QUICK_MOSQUE_DND);
        MainActivity.markInternalTrustedIntent(context, quietIntent);
        PendingIntent quietPi = PendingIntent.getBroadcast(
            context,
            actionReqBase + 4,
            quietIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Intent snoozeIntent = new Intent(context, MishkahAlarmReceiver.class);
        snoozeIntent.setAction(ACTION_SNOOZE_PRAYER_ALARM);
        MainActivity.markInternalTrustedIntent(context, snoozeIntent);
        snoozeIntent.putExtra("prayerKey", prayerKey);
        snoozeIntent.putExtra("title", title);
        snoozeIntent.putExtra("body", body);
        snoozeIntent.putExtra("soundRaw", rawSoundName != null ? rawSoundName : "");
        snoozeIntent.putExtra("useAlarmStream", useAlarmStream);
        snoozeIntent.putExtra("vibrationPattern", vibrationPattern != null ? vibrationPattern : "double_tap");
        snoozeIntent.putExtra("galaxyWatchBridge", galaxyWatchBridge);
        snoozeIntent.putExtra("snoozeMinutes", safeSnooze);
        PendingIntent snoozePi = PendingIntent.getBroadcast(
            context,
            actionReqBase + 5,
            snoozeIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        String prayedLbl = isFr ? "Priée ✓" : isEn ? "Prayed ✓" : isTr ? "Kıldım ✓" : isId ? "Sholat ✓" : isUr ? "ادا کی ✓" : "صليتُ ✓";
        String snoozeLbl = isFr ? ("+" + safeSnooze + " min") : isEn ? ("Snooze " + safeSnooze + "m") : isTr ? ("Ertele " + safeSnooze + "dk") : isId ? ("Tunda " + safeSnooze + "m") : isUr ? (safeSnooze + " منٹ بعد") : ("غفوة " + safeSnooze + "د");
        String athkarLbl = isFr ? "Athkar" : isEn ? "Athkar" : isTr ? "Zikirler" : isId ? "Dzikir" : isUr ? "اذکار" : "أذكار الصلاة";
        String quietLbl = isFr ? "Mosquée 25m" : isEn ? "Quiet 25m" : isTr ? "Cami 25dk" : isId ? "Masjid 25m" : isUr ? "مسجد 25م" : "كتم ٢٥د";

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, channelId)
            .setSmallIcon(R.drawable.ic_stat_mishkah)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setColor(Color.parseColor("#E6B980"))
            .setLights(Color.parseColor("#E6B980"), 700, 1200)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setGroup("mishkah_prayers_group")
            .setAutoCancel(true)
            .setContentIntent(openPi)
            .addAction(0, prayedLbl, prayedPi)
            .addAction(0, snoozeLbl, snoozePi)
            .addAction(0, quietLbl, quietPi);

        if (fullScreenWake) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE || nm.canUseFullScreenIntent()) {
                builder.setFullScreenIntent(openPi, true);
            }
        }

        if (enableVib && Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            builder.setVibrate(vibPattern);
        }

        if (galaxyWatchBridge) {
            NotificationCompat.WearableExtender wearableExtender = new NotificationCompat.WearableExtender()
                .addAction(new NotificationCompat.Action(0, prayedLbl, prayedPi))
                .addAction(new NotificationCompat.Action(0, snoozeLbl, snoozePi))
                .addAction(new NotificationCompat.Action(0, athkarLbl, athkarPi))
                .addAction(new NotificationCompat.Action(0, quietLbl, quietPi));
            builder.extend(wearableExtender);
        }

        if (soundUri != null && Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            builder.setSound(soundUri);
        }

        try {
            nm.notify(notifId, builder.build());
        } catch (SecurityException ignored) {
            // POST_NOTIFICATIONS not granted
        }
    }

    public static boolean scheduleAndPersistExactAlarm(
        Context context,
        String prayerKey,
        long triggerEpochMs,
        String soundRaw,
        String title,
        String body,
        boolean autoDnd
    ) {
        return scheduleAndPersistExactAlarmPro(
            context,
            prayerKey,
            triggerEpochMs,
            soundRaw,
            title,
            body,
            autoDnd,
            false,
            "adhan_cadence",
            true
        );
    }

    public static boolean scheduleAndPersistExactAlarmPro(
        Context context,
        String prayerKey,
        long triggerEpochMs,
        String soundRaw,
        String title,
        String body,
        boolean autoDnd,
        boolean useAlarmStream,
        String vibrationPattern,
        boolean galaxyWatchBridge
    ) {
        return scheduleAndPersistExactAlarmUltra(
            context,
            prayerKey,
            triggerEpochMs,
            soundRaw,
            title,
            body,
            autoDnd,
            useAlarmStream,
            vibrationPattern,
            galaxyWatchBridge,
            5,
            true
        );
    }

    public static boolean scheduleAndPersistExactAlarmUltra(
        Context context,
        String prayerKey,
        long triggerEpochMs,
        String soundRaw,
        String title,
        String body,
        boolean autoDnd,
        boolean useAlarmStream,
        String vibrationPattern,
        boolean galaxyWatchBridge,
        int snoozeMinutes,
        boolean fullScreenWake
    ) {
        if (triggerEpochMs <= System.currentTimeMillis()) return false;
        String cleanKey = (prayerKey != null && !prayerKey.isEmpty())
            ? prayerKey.replaceAll("[^a-zA-Z0-9_-]", "")
            : "prayer";
        int safeSnooze = (snoozeMinutes >= 1 && snoozeMinutes <= 30) ? snoozeMinutes : 5;

        SharedPreferences prefs = context.getSharedPreferences(
            MishkahPrayerWidgetProvider.PREFS_NAME,
            Context.MODE_PRIVATE
        );
        try {
            String rawMap = prefs.getString("exactAlarmsJson", "{}");
            JSONObject map = new JSONObject(rawMap);
            JSONObject entry = new JSONObject();
            entry.put("epochMs", triggerEpochMs);
            entry.put("soundRaw", soundRaw != null ? soundRaw : "");
            entry.put("title", title != null ? title : "");
            entry.put("body", body != null ? body : "");
            entry.put("autoDnd", autoDnd);
            entry.put("useAlarmStream", useAlarmStream);
            entry.put("vibrationPattern", vibrationPattern != null ? vibrationPattern : "adhan_cadence");
            entry.put("galaxyWatchBridge", galaxyWatchBridge);
            entry.put("snoozeMinutes", safeSnooze);
            entry.put("fullScreenWake", fullScreenWake);
            map.put(cleanKey, entry);
            prefs.edit().putString("exactAlarmsJson", map.toString()).apply();
        } catch (Throwable ignored) {
            // Ignore persistence error
        }

        return armAlarmManagerForPrayer(
            context,
            cleanKey,
            triggerEpochMs,
            soundRaw,
            title,
            body,
            autoDnd,
            useAlarmStream,
            vibrationPattern,
            galaxyWatchBridge,
            safeSnooze,
            fullScreenWake
        );
    }

    private static boolean armAlarmManagerForPrayer(
        Context context,
        String cleanKey,
        long triggerEpochMs,
        String soundRaw,
        String title,
        String body,
        boolean autoDnd,
        boolean useAlarmStream,
        String vibrationPattern,
        boolean galaxyWatchBridge,
        int snoozeMinutes,
        boolean fullScreenWake
    ) {
        try {
            AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return false;

            int reqCode = getPrayerCode(cleanKey);
            Intent broadcastIntent = new Intent(context, MishkahAlarmReceiver.class);
            broadcastIntent.setAction(ACTION_EXACT_PRAYER_ALARM);
            MainActivity.markInternalTrustedIntent(context, broadcastIntent);
            broadcastIntent.putExtra("prayerKey", cleanKey);
            broadcastIntent.putExtra("soundRaw", soundRaw != null ? soundRaw : "");
            broadcastIntent.putExtra("title", title != null ? title : "");
            broadcastIntent.putExtra("body", body != null ? body : "");
            broadcastIntent.putExtra("autoDnd", autoDnd);
            broadcastIntent.putExtra("useAlarmStream", useAlarmStream);
            broadcastIntent.putExtra("vibrationPattern", vibrationPattern != null ? vibrationPattern : "adhan_cadence");
            broadcastIntent.putExtra("galaxyWatchBridge", galaxyWatchBridge);
            broadcastIntent.putExtra("snoozeMinutes", snoozeMinutes);
            broadcastIntent.putExtra("fullScreenWake", fullScreenWake);

            PendingIntent operation = PendingIntent.getBroadcast(
                context,
                reqCode,
                broadcastIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !am.canScheduleExactAlarms()) {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerEpochMs, operation);
                return true;
            }

            PendingIntent showIntent = MishkahPrayerWidgetProvider.buildDeepLinkPendingIntent(
                context,
                reqCode + 200,
                "mishkah://open?action=prayer_entered&prayer=" + cleanKey
            );

            AlarmManager.AlarmClockInfo info =
                new AlarmManager.AlarmClockInfo(triggerEpochMs, showIntent);
            am.setAlarmClock(info, operation);
            return true;
        } catch (Throwable ignored) {
            return false;
        }
    }

    public static void cancelPersistedPrayerAlarm(Context context, String prayerKey) {
        String cleanKey = (prayerKey != null && !prayerKey.isEmpty())
            ? prayerKey.replaceAll("[^a-zA-Z0-9_-]", "")
            : "prayer";

        SharedPreferences prefs = context.getSharedPreferences(
            MishkahPrayerWidgetProvider.PREFS_NAME,
            Context.MODE_PRIVATE
        );
        try {
            String rawMap = prefs.getString("exactAlarmsJson", "{}");
            JSONObject map = new JSONObject(rawMap);
            map.remove(cleanKey);
            prefs.edit().putString("exactAlarmsJson", map.toString()).apply();
        } catch (Throwable ignored) {
            // Ignore
        }

        try {
            AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            int reqCode = getPrayerCode(cleanKey);
            Intent broadcastIntent = new Intent(context, MishkahAlarmReceiver.class);
            broadcastIntent.setAction(ACTION_EXACT_PRAYER_ALARM);
            PendingIntent operation = PendingIntent.getBroadcast(
                context,
                reqCode,
                broadcastIntent,
                PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE
            );
            if (operation != null) {
                am.cancel(operation);
                operation.cancel();
            }
        } catch (Throwable ignored) {
            // Ignore
        }
    }

    public static void rearmPersistedAlarms(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(
            MishkahPrayerWidgetProvider.PREFS_NAME,
            Context.MODE_PRIVATE
        );
        try {
            String rawMap = prefs.getString("exactAlarmsJson", "{}");
            JSONObject map = new JSONObject(rawMap);
            long now = System.currentTimeMillis();
            List<String> expiredKeys = new ArrayList<>();
            Iterator<String> keys = map.keys();
            while (keys.hasNext()) {
                String k = keys.next();
                JSONObject entry = map.optJSONObject(k);
                if (entry == null) {
                    expiredKeys.add(k);
                    continue;
                }
                long ep = entry.optLong("epochMs", 0L);
                if (ep > now) {
                    armAlarmManagerForPrayer(
                        context,
                        k,
                        ep,
                        entry.optString("soundRaw", ""),
                        entry.optString("title", ""),
                        entry.optString("body", ""),
                        entry.optBoolean("autoDnd", false),
                        entry.optBoolean("useAlarmStream", false),
                        entry.optString("vibrationPattern", "adhan_cadence"),
                        entry.optBoolean("galaxyWatchBridge", true),
                        entry.optInt("snoozeMinutes", 5),
                        entry.optBoolean("fullScreenWake", true)
                    );
                } else {
                    expiredKeys.add(k);
                }
            }
            if (!expiredKeys.isEmpty()) {
                for (String expired : expiredKeys) {
                    map.remove(expired);
                }
                prefs.edit().putString("exactAlarmsJson", map.toString()).apply();
            }
        } catch (Throwable ignored) {
            // Ignore
        }
    }

    public static void ensureLiveNotificationChannel(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        NotificationChannel channel = new NotificationChannel(
            LIVE_CHANNEL_ID,
            context.getString(R.string.live_channel_name),
            NotificationManager.IMPORTANCE_LOW
        );
        channel.setDescription(context.getString(R.string.live_channel_desc));
        channel.setShowBadge(false);
        channel.enableVibration(false);
        channel.setSound(null, null);
        channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(channel);
    }

    public static void syncLiveNotificationFromPrefs(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(
            MishkahPrayerWidgetProvider.PREFS_NAME,
            Context.MODE_PRIVATE
        );
        if (!prefs.getBoolean("liveUpdateEnabled", false)) return;
        MishkahPrayerWidgetProvider.ActivePrayerState state =
            MishkahPrayerWidgetProvider.resolveActivePrayer(prefs);
        if (state.nextEpochMs <= 0L) return;
        String shortChip = state.nextName + " " + state.nextTime;
        postLivePrayerNotification(
            context,
            state.city,
            state.nextName,
            state.nextTime,
            state.hijri,
            state.strip,
            shortChip,
            state.nextEpochMs,
            state.progressPermille,
            state.locale
        );
    }

    public static void postLivePrayerNotification(
        Context context,
        String city,
        String nextName,
        String nextTime,
        String hijri,
        String strip,
        String shortChip,
        long nextEpochMs,
        int progressPermille,
        String locale
    ) {
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        ensureLiveNotificationChannel(context);

        boolean isFr = "fr".equals(locale);
        boolean isEn = "en".equals(locale);

        PendingIntent contentIntent = MishkahPrayerWidgetProvider.buildDeepLinkPendingIntent(
            context,
            7701,
            null
        );
        PendingIntent quranPi = MishkahPrayerWidgetProvider.buildDeepLinkPendingIntent(
            context,
            7702,
            "mishkah://open?sheet=quran"
        );
        PendingIntent qiblaPi = MishkahPrayerWidgetProvider.buildDeepLinkPendingIntent(
            context,
            7703,
            "mishkah://open?sheet=qibla"
        );

        Intent quietIntent = new Intent(context, MishkahAlarmReceiver.class);
        quietIntent.setAction(ACTION_QUICK_MOSQUE_DND);
        MainActivity.markInternalTrustedIntent(context, quietIntent);
        PendingIntent quietPi = PendingIntent.getBroadcast(
            context,
            7704,
            quietIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        String title = nextName + " · " + nextTime;
        String subLine = city + (hijri == null || hijri.isEmpty() ? "" : " — " + hijri);
        String expanded = (strip != null && !strip.isEmpty())
            ? (subLine + "\n" + strip)
            : subLine;
        int clampedProgress = Math.max(0, Math.min(1000, progressPermille));

        Notification notification;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Notification.Builder builder = new Notification.Builder(context, LIVE_CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_stat_mishkah)
                .setContentTitle(title)
                .setContentText(subLine)
                .setStyle(new Notification.BigTextStyle().bigText(expanded))
                .setColor(Color.parseColor("#E6B980"))
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setContentIntent(contentIntent)
                .setCategory(Notification.CATEGORY_PROGRESS)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setProgress(1000, clampedProgress, false)
                .addAction(
                    new Notification.Action.Builder(
                        null,
                        isFr ? "Coran" : isEn ? "Quran" : "المصحف",
                        quranPi
                    ).build()
                )
                .addAction(
                    new Notification.Action.Builder(
                        null,
                        isFr ? "Qibla" : isEn ? "Qibla" : "القبلة",
                        qiblaPi
                    ).build()
                )
                .addAction(
                    new Notification.Action.Builder(
                        null,
                        isFr ? "Mosquée 25m" : isEn ? "Quiet 25m" : "كتم ٢٥د",
                        quietPi
                    ).build()
                );

            if (nextEpochMs > System.currentTimeMillis()) {
                builder.setWhen(nextEpochMs)
                    .setShowWhen(true)
                    .setUsesChronometer(true)
                    .setChronometerCountDown(true);
            }

            Bundle extras = new Bundle();
            if (Build.VERSION.SDK_INT >= 36) {
                extras.putBoolean("android.requestPromotedOngoing", true);
                try {
                    Method setShortChip = builder.getClass()
                        .getMethod("setShortCriticalText", String.class);
                    if (shortChip != null && !shortChip.isEmpty()) {
                        setShortChip.invoke(builder, shortChip);
                    }
                } catch (Throwable ignored) {
                    // Fallback gracefully on builds without setShortCriticalText
                }
            }
            builder.addExtras(extras);
            notification = builder.build();
        } else {
            NotificationCompat.Builder compat = new NotificationCompat.Builder(context, LIVE_CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_stat_mishkah)
                .setContentTitle(title)
                .setContentText(subLine)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(expanded))
                .setColor(Color.parseColor("#E6B980"))
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setContentIntent(contentIntent)
                .setProgress(1000, clampedProgress, false)
                .addAction(0, isFr ? "Coran" : isEn ? "Quran" : "المصحف", quranPi)
                .addAction(0, isFr ? "Qibla" : isEn ? "Qibla" : "القبلة", qiblaPi)
                .addAction(0, isFr ? "Mosquée 25m" : isEn ? "Quiet 25m" : "كتم ٢٥د", quietPi);
            notification = compat.build();
        }

        try {
            nm.notify(LIVE_NOTIFICATION_ID, notification);
        } catch (SecurityException ignored) {
            // POST_NOTIFICATIONS permission not yet granted
        }
    }
}
