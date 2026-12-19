import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import {
  formatClock,
  generateMonthlyTimetable,
  getPrayerName,
  type PrayerKey,
} from './prayerService';
import type { MishkahSettings } from './storage';

export const PRAYER_CATEGORY_ID = 'MISHKAH_PRAYER_ACTIONS';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function ensureNotificationPermissions(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const { status: existing } = await Notifications.getPermissionsAsync();
  let finalStatus = existing;
  if (existing !== 'granted') {
    const req = await Notifications.requestPermissionsAsync({
      ios: {
        allowAlert: true,
        allowBadge: true,
        allowSound: true,
        allowCriticalAlerts: false,
        allowDisplayInCarPlay: true,
      },
    });
    finalStatus = req.status;
  }
  if (finalStatus !== 'granted') return false;

  await Notifications.setNotificationCategoryAsync(PRAYER_CATEGORY_ID, [
    {
      identifier: 'MARK_PRAYED',
      buttonTitle: 'صليتُ ✓',
      options: { opensAppToForeground: false },
    },
    {
      identifier: 'SNOOZE_5M',
      buttonTitle: 'غفوة 5د',
      options: { opensAppToForeground: false },
    },
    {
      identifier: 'MOSQUE_QUIET',
      buttonTitle: 'سكون المسجد',
      options: { opensAppToForeground: false },
    },
  ]);

  return true;
}

/**
 * Schedules up to 60 upcoming iOS Time-Sensitive prayer & spiritual notifications
 * (respecting Apple's strict 64-pending-local-notification cap on iOS!).
 */
export async function reschedulePrayerNotifications(settings: MishkahSettings): Promise<number> {
  if (Platform.OS === 'web') return 0;
  if (!settings.notificationsEnabled) {
    await Notifications.cancelAllScheduledNotificationsAsync();
    return 0;
  }

  const granted = await ensureNotificationPermissions();
  if (!granted) return 0;

  await Notifications.cancelAllScheduledNotificationsAsync();

  const rows = generateMonthlyTimetable({
    latitude: settings.location.latitude,
    longitude: settings.location.longitude,
    method: settings.method,
    madhab: settings.madhab,
    highLatitudeRule: settings.highLatitudeRule,
    adjustments: settings.adjustments,
    hijriOffsetDays: settings.hijriOffsetDays,
    days: 10,
  });

  const nowMs = Date.now();
  const MAX_IOS_NOTIFS = 58; // Safety margin under Apple's 64 limit
  let scheduled = 0;

  const isAr = settings.locale === 'ar';
  const keys: PrayerKey[] = [
    'fajr',
    ...(settings.notifySunrise ? (['sunrise'] as PrayerKey[]) : []),
    'dhuhr',
    'asr',
    'maghrib',
    'isha',
  ];

  const queue: Array<{ date: Date; title: string; body: string; prayerKey?: PrayerKey }> = [];

  for (const row of rows) {
    for (const pk of keys) {
      const fireDate = row[pk];
      if (fireDate.getTime() <= nowMs + 10_000) continue;
      const pName = getPrayerName(pk, settings.locale);
      const clock = formatClock(fireDate, settings.location.timeZone);
      queue.push({
        date: fireDate,
        prayerKey: pk,
        title:
          pk === 'sunrise'
            ? isAr
              ? `☀️ الشروق — ${settings.location.cityAr}`
              : `☀️ Sunrise — ${settings.location.cityEn}`
            : isAr
              ? `🕌 حان وقت صلاة ${pName} (${clock})`
              : `🕌 Time for ${pName} (${clock})`,
        body: isAr
          ? `${settings.location.cityAr} · افتح مِشكاة لتسجيل الصلاة والأذكار.`
          : `${settings.location.cityEn} · Open Mishkah to log your prayer & Athkar.`,
      });

      if (settings.preAlertMinutes > 0 && pk !== 'sunrise') {
        const preDate = new Date(fireDate.getTime() - settings.preAlertMinutes * 60_000);
        if (preDate.getTime() > nowMs + 15_000) {
          queue.push({
            date: preDate,
            title: isAr
              ? `اقتربت صلاة ${pName} (${settings.preAlertMinutes}د)`
              : `${pName} in ${settings.preAlertMinutes} min`,
            body: isAr
              ? `استعد للوضوء والسكينة قبل أذان ${pName}.`
              : `Prepare for Wudu and prayer before ${pName}.`,
          });
        }
      }
    }

    if (settings.notifyLastThird && row.lastThird.getTime() > nowMs + 30_000) {
      queue.push({
        date: row.lastThird,
        title: isAr ? '✨ الثلث الأخير من الليل' : '✨ Last Third of the Night',
        body: isAr
          ? 'وقت النزول الإلهي والاستغفار بالأسحار — قيام الليل نور.'
          : 'Blessed time for Tahajjud prayer and Istighfar.',
      });
    }

    if (settings.notifyFridayKahf && row.weekday === 5) {
      const kahfDate = new Date(row.dhuhr.getTime() - 60 * 60_000);
      if (kahfDate.getTime() > nowMs + 30_000) {
        queue.push({
          date: kahfDate,
          title: isAr ? '📖 نور الجمعة — سورة الكهف' : '📖 Jumu’ah — Surah Al-Kahf',
          body: isAr
            ? 'لا تنس قراءة سورة الكهف والإكثار من الصلاة على النبي ﷺ.'
            : 'Remember to read Surah Al-Kahf and send Salawat upon the Prophet ﷺ.',
        });
      }
    }

    if (settings.notifyAdhkar) {
      const morning = new Date(row.fajr.getTime() + 15 * 60_000);
      if (morning.getTime() > nowMs + 30_000) {
        queue.push({
          date: morning,
          title: isAr ? '🌤️ أذكار الصباح' : '🌤️ Morning Athkar',
          body: isAr ? 'حصّن يومك بأذكار الصباح المأثورة.' : 'Begin your day with morning remembrance.',
        });
      }
      const evening = new Date(row.asr.getTime() + 20 * 60_000);
      if (evening.getTime() > nowMs + 30_000) {
        queue.push({
          date: evening,
          title: isAr ? '🌆 أذكار المساء' : '🌆 Evening Athkar',
          body: isAr ? 'اطمئن بذكر الله في أذكار المساء.' : 'Find tranquility with evening remembrance.',
        });
      }
    }
  }

  queue.sort((a, b) => a.date.getTime() - b.date.getTime());

  for (const item of queue.slice(0, MAX_IOS_NOTIFS)) {
    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: item.title,
          body: item.body,
          sound: 'default',
          categoryIdentifier: item.prayerKey ? PRAYER_CATEGORY_ID : undefined,
          data: item.prayerKey ? { prayerKey: item.prayerKey } : {},
          interruptionLevel: item.prayerKey ? 'timeSensitive' : 'active',
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: item.date,
        },
      });
      scheduled += 1;
    } catch {
      // Skip individual failures gracefully
    }
  }

  return scheduled;
}
