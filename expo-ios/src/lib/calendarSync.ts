import * as Calendar from 'expo-calendar';
import { Platform } from 'react-native';
import {
  formatClock,
  generateMonthlyTimetable,
  getPrayerName,
  type PrayerKey,
} from './prayerService';
import type { MishkahSettings } from './storage';

const CALENDAR_TITLE = 'مِشكاة — مواقيت الصلاة';

async function getOrCreateMishkahCalendarId(): Promise<string> {
  const calendars = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
  const existing = calendars.find((c) => c.title === CALENDAR_TITLE);
  if (existing) return existing.id;

  const defaultSource =
    Platform.OS === 'ios'
      ? (await Calendar.getDefaultCalendarAsync()).source
      : { isLocalAccount: true, name: CALENDAR_TITLE, type: Calendar.SourceType.LOCAL };

  return Calendar.createCalendarAsync({
    title: CALENDAR_TITLE,
    color: '#E6B980',
    entityType: Calendar.EntityTypes.EVENT,
    sourceId: defaultSource.id,
    source: defaultSource,
    name: 'mishkah-prayers',
    ownerAccount: 'personal',
    accessLevel: Calendar.CalendarAccessLevel.OWNER,
  });
}

export async function syncPrayersToAppleCalendar(
  settings: MishkahSettings,
  days: 7 | 14 | 30 = 14
): Promise<{ ok: boolean; count: number; message: string }> {
  if (Platform.OS === 'web') {
    return { ok: false, count: 0, message: 'متاح على أجهزة iOS الفعلية فقط.' };
  }

  const { status } = await Calendar.requestCalendarPermissionsAsync();
  if (status !== 'granted') {
    return {
      ok: false,
      count: 0,
      message: 'يرجى السماح بالوصول إلى تقويم آبل من الإعدادات.',
    };
  }

  try {
    const calendarId = await getOrCreateMishkahCalendarId();
    const start = new Date();
    const end = new Date(start.getTime() + (days + 1) * 86_400_000);

    // Clear previous upcoming Mishkah events in this dedicated calendar to prevent duplicates
    const existingEvents = await Calendar.getEventsAsync([calendarId], start, end);
    for (const ev of existingEvents) {
      await Calendar.deleteEventAsync(ev.id).catch(() => {});
    }

    const rows = generateMonthlyTimetable({
      latitude: settings.location.latitude,
      longitude: settings.location.longitude,
      method: settings.method,
      madhab: settings.madhab,
      highLatitudeRule: settings.highLatitudeRule,
      adjustments: settings.adjustments,
      hijriOffsetDays: settings.hijriOffsetDays,
      days,
    });

    const prayerKeys: PrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
    let count = 0;

    for (const row of rows) {
      for (const pk of prayerKeys) {
        const startDate = row[pk];
        if (startDate.getTime() <= Date.now()) continue;
        const endDate = new Date(startDate.getTime() + 20 * 60_000);
        const name = getPrayerName(pk, settings.locale);
        const clock = formatClock(startDate, settings.location.timeZone);
        const alarms: Calendar.Alarm[] = [{ relativeOffset: 0 }];
        if (settings.preAlertMinutes > 0) {
          alarms.push({ relativeOffset: -settings.preAlertMinutes });
        }

        await Calendar.createEventAsync(calendarId, {
          title: `🕌 ${name} (${clock})`,
          startDate,
          endDate,
          location: settings.location.cityAr,
          notes: `مواقيت مِشكاة — ${settings.location.cityAr}`,
          alarms,
        });
        count += 1;
      }

      if (settings.notifyLastThird && row.lastThird.getTime() > Date.now()) {
        await Calendar.createEventAsync(calendarId, {
          title: '✨ الثلث الأخير من الليل — قيام وسحر',
          startDate: row.lastThird,
          endDate: new Date(row.lastThird.getTime() + 15 * 60_000),
          location: settings.location.cityAr,
          alarms: [{ relativeOffset: 0 }],
        });
        count += 1;
      }

      if (settings.notifyFridayKahf && row.weekday === 5) {
        const kahf = new Date(row.dhuhr.getTime() - 60 * 60_000);
        if (kahf.getTime() > Date.now()) {
          await Calendar.createEventAsync(calendarId, {
            title: '📖 نور الجمعة — سورة الكهف',
            startDate: kahf,
            endDate: new Date(kahf.getTime() + 25 * 60_000),
            alarms: [{ relativeOffset: 0 }],
          });
          count += 1;
        }
      }
    }

    return {
      ok: true,
      count,
      message: `تمت مزامنة ${count} تنبيهاً في تقويم آبل بنجاح ✓`,
    };
  } catch (err) {
    return {
      ok: false,
      count: 0,
      message: err instanceof Error ? err.message : 'تعذرت مزامنة التقويم.',
    };
  }
}
