import type {
  CalculationMethodId,
  MadhabId,
  PrayerMinuteAdjustments,
  PrayerScheduleSnapshot,
} from '@/lib/prayerEngine';

export interface OfficialComparisonRow {
  key: 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
  mishkahTime: string; // HH:MM
  officialTime: string; // HH:MM
  diffMinutes: number; // official - mishkah
}

export interface OfficialVerificationReport {
  authorityName: string;
  aladhanMethodId: number;
  maxAbsDiffMinutes: number;
  isExactMatch: boolean;
  rows: OfficialComparisonRow[];
  suggestedAdjustments: PrayerMinuteAdjustments;
}

const ALADHAN_METHOD_MAP: Record<
  CalculationMethodId,
  { id: number; name: string; methodSettings?: string }
> = {
  MuslimWorldLeague: { id: 3, name: 'Muslim World League (MWL)' },
  UmmAlQura: { id: 4, name: 'Umm al-Qura University, Makkah' },
  Egyptian: { id: 5, name: 'Egyptian General Authority of Survey' },
  NorthAmerica: { id: 2, name: 'ISNA — North America' },
  Algerian: { id: 19, name: 'وزارة الشؤون الدينية والأوقاف — الجزائر (MARA)' },
  Moroccan: { id: 21, name: 'وزارة الأوقاف والشؤون الإسلامية — المغرب (Habous)' },
  Tunisian: { id: 18, name: 'وزارة الشؤون الدينية — تونس' },
  LibyaAwqaf: { id: 99, name: 'الهيئة العامة للأوقاف — ليبيا (18°/18°)', methodSettings: '18,null,18' },
  JordanAwqaf: { id: 23, name: 'وزارة الأوقاف والشؤون والمقدسات الإسلامية — الأردن' },
  FranceUOIF: { id: 12, name: 'Musulmans de France (UOIF 12°)' },
  FranceGMP: { id: 99, name: 'Grande Mosquée de Paris (18°/18°)', methodSettings: '18,null,18' },
  France15: { id: 2, name: 'France Standard 15°' },
  LondonUnified: { id: 99, name: 'London Unified (18°/17°)', methodSettings: '18,null,17' },
  GermanyIZM: { id: 99, name: 'IZM / Germany (18°/17°)', methodSettings: '18,null,17' },
  RussiaSAMR: { id: 14, name: 'Spiritual Administration of Muslims of Russia' },
  MoonsightingCommittee: { id: 15, name: 'Moonsighting Committee Worldwide' },
  Singapore: { id: 11, name: 'MUIS — Singapore' },
  IndonesiaKemenag: { id: 20, name: 'Kementerian Agama Republik Indonesia (Kemenag)' },
  MalaysiaJAKIM: { id: 17, name: 'JAKIM — Malaysia' },
  Karachi: { id: 1, name: 'University of Islamic Sciences, Karachi' },
  Kuwait: { id: 9, name: 'Ministry of Awqaf — Kuwait' },
  Qatar: { id: 10, name: 'Qatar Calendar House' },
  Dubai: { id: 16, name: 'IACAD — Dubai' },
  Turkey: { id: 13, name: 'Diyanet İşleri Başkanlığı — Turkey' },
  CustomAngles: { id: 99, name: 'Custom Angles Reference', methodSettings: '18,null,17' },
};

function parseHhMmToMinutes(str: string): number | null {
  const clean = str.trim().replace(/\s*\(.*\)$/, '');
  const parts = clean.split(':');
  if (parts.length < 2) return null;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return h * 60 + m;
}

/**
 * Queries the Open-Meteo digital elevation model (90m SRTM DEM, CORS-open, no API key)
 * when GPS hardware on desktop/mobile web omits altitude above sea level.
 */
export interface LocalBarometricConditions {
  pressureHpa: number;
  temperatureC: number;
  fetchedAt: number;
}

/**
 * Fetches live local barometric pressure (hPa) and air temperature (°C) from Open-Meteo
 * (free, CORS-open, no API key) to compute Bennett's exact atmospheric refraction for Sunrise/Maghrib.
 */
export async function fetchLocalBarometricWeather(
  latitude: number,
  longitude: number
): Promise<LocalBarometricConditions | null> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 3500);
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(
      latitude.toFixed(4)
    )}&longitude=${encodeURIComponent(
      longitude.toFixed(4)
    )}&current=temperature_2m,surface_pressure`;
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      current?: { temperature_2m?: number; surface_pressure?: number };
    };
    const p = json?.current?.surface_pressure;
    const t = json?.current?.temperature_2m;
    if (typeof p === 'number' && typeof t === 'number' && Number.isFinite(p) && Number.isFinite(t)) {
      return {
        pressureHpa: Math.round(p),
        temperatureC: Math.round(t * 10) / 10,
        fetchedAt: Date.now(),
      };
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchTerrainElevationMeters(
  latitude: number,
  longitude: number
): Promise<number | null> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 3500);
  try {
    const url = `https://api.open-meteo.com/v1/elevation?latitude=${encodeURIComponent(
      latitude.toFixed(4)
    )}&longitude=${encodeURIComponent(longitude.toFixed(4))}`;
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) return null;
    const json = (await res.json()) as { elevation?: number[] };
    const elev = json?.elevation?.[0];
    return typeof elev === 'number' && Number.isFinite(elev) ? Math.round(elev) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Compares Mishkah's local astronomical prayer schedule against the live AlAdhan Official Ministry
 * reference endpoint for the exact same coordinates, date, method, and madhab.
 */
export async function verifyScheduleAgainstOfficialReference(params: {
  schedule: PrayerScheduleSnapshot;
  madhab: MadhabId;
}): Promise<OfficialVerificationReport | null> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return null;

  const { schedule, madhab } = params;
  const mapping = ALADHAN_METHOD_MAP[schedule.method] || ALADHAN_METHOD_MAP.MuslimWorldLeague;
  const now = new Date(schedule.timestamp);

  const school = madhab === 'hanafi' ? 1 : 0;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 5000);

  try {
    if (!Number.isFinite(now.getTime())) return null;
    // Format DD-MM-YYYY in target city's timezone (safely inside try/catch)
    let dParts: Intl.DateTimeFormatPart[];
    try {
      dParts = new Intl.DateTimeFormat('en-GB', {
        timeZone: schedule.coordinates.timeZone,
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }).formatToParts(now);
    } catch {
      dParts = new Intl.DateTimeFormat('en-GB', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }).formatToParts(now);
    }
    const dd = dParts.find((p) => p.type === 'day')?.value || '01';
    const mm = dParts.find((p) => p.type === 'month')?.value || '01';
    const yyyy = dParts.find((p) => p.type === 'year')?.value || '2026';

    const tzParam = schedule.coordinates.timeZone
      ? `&timezonestring=${encodeURIComponent(schedule.coordinates.timeZone)}`
      : '';
    // Pass actual CustomAngles instead of hardcoded 18,null,17
    const effectiveMethodSettings =
      schedule.method === 'CustomAngles'
        ? `${schedule.precisionConfig?.customFajrAngle ?? 18},null,${schedule.precisionConfig?.customIshaAngle ?? 17}`
        : mapping.methodSettings;
    const settingsParam = effectiveMethodSettings
      ? `&methodSettings=${encodeURIComponent(effectiveMethodSettings)}`
      : '';
    // Pass latitudeAdjustmentMethod so high-latitude summer comparisons do not produce false 10-30m diffs
    const latAdjCode =
      Math.abs(schedule.coordinates.latitude) >= 48
        ? schedule.highLatitudeRule === 'seventhOfTheNight'
          ? 2
          : schedule.highLatitudeRule === 'twilightAngle'
            ? 3
            : 1
        : 0;
    const latAdjParam = latAdjCode > 0 ? `&latitudeAdjustmentMethod=${latAdjCode}` : '';
    const url = `https://api.aladhan.com/v1/timings/${dd}-${mm}-${yyyy}?latitude=${encodeURIComponent(
      schedule.coordinates.latitude.toFixed(5)
    )}&longitude=${encodeURIComponent(
      schedule.coordinates.longitude.toFixed(5)
    )}&method=${mapping.id}&school=${school}${tzParam}${settingsParam}${latAdjParam}`;

    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      data?: {
        timings?: Record<string, string>;
      };
    };
    const timings = json?.data?.timings;
    if (!timings) return null;

    const keys: Array<{
      key: OfficialComparisonRow['key'];
      apiField: string;
    }> = [
      { key: 'fajr', apiField: 'Fajr' },
      { key: 'sunrise', apiField: 'Sunrise' },
      { key: 'dhuhr', apiField: 'Dhuhr' },
      { key: 'asr', apiField: 'Asr' },
      { key: 'maghrib', apiField: 'Maghrib' },
      { key: 'isha', apiField: 'Isha' },
    ];

    const rows: OfficialComparisonRow[] = [];
    let maxAbsDiff = 0;
    let parsedCount = 0;
    const suggestedAdjustments: PrayerMinuteAdjustments = {
      ...schedule.adjustments,
    };

    for (const item of keys) {
      const entry = schedule.entries.find((e) => e.key === item.key);
      const mishkahHhMm = entry ? entry.formattedTime.slice(0, 5) : '--:--';
      const rawOfficial = String(timings[item.apiField] || '').replace(/\s*\(.*\)$/, '').trim();

      const mMin = parseHhMmToMinutes(mishkahHhMm);
      const oMin = parseHhMmToMinutes(rawOfficial);
      let diff = 0;
      if (mMin !== null && oMin !== null) {
        parsedCount += 1;
        diff = oMin - mMin;
        if (diff > 720) diff -= 1440;
        if (diff < -720) diff += 1440;
      }
      maxAbsDiff = Math.max(maxAbsDiff, Math.abs(diff));
      const nextAdj = (schedule.adjustments[item.key] || 0) + diff;
      suggestedAdjustments[item.key] = Math.max(-30, Math.min(30, nextAdj));

      rows.push({
        key: item.key,
        mishkahTime: mishkahHhMm,
        officialTime: rawOfficial || '--:--',
        diffMinutes: diff,
      });
    }

    if (parsedCount < 6) {
      return null;
    }

    return {
      authorityName: mapping.name,
      aladhanMethodId: mapping.id,
      maxAbsDiffMinutes: maxAbsDiff,
      isExactMatch: maxAbsDiff <= 1,
      rows,
      suggestedAdjustments,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
