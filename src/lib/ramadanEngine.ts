'use client';

import {
  computePrayerSnapshot,
  formatClockAr,
  type CalculationMethodId,
  type HighLatitudeRuleId,
  type MadhabId,
  type PrayerMinuteAdjustments,
  type PrayerPrecisionConfig,
} from '@/lib/prayerEngine';
import {
  RAMADAN_CARD_TEMPLATES,
  RAMADAN_DAILY_CHECKLIST_ITEMS,
  type RamadanThemeId,
} from '@/data/ramadanData';

export type RamadanThemePreset = RamadanThemeId;
export type RamadanEffectsIntensity = 'full' | 'calm' | 'minimal';
export type RamadanHubTab =
  | 'today'
  | 'imsakiyah'
  | 'khatmah'
  | 'taraweeh'
  | 'qadr'
  | 'duas'
  | 'zakat'
  | 'cards';

export interface RamadanDayLog {
  completedItems: string[];
  taraweehRakahs: number;
  taraweehAtMosque: boolean;
  qiyamRakahs: number;
  witrRakahs: number;
  sadaqahNote?: string;
}

export interface RamadanKhatmahState {
  targetCount: 1 | 2 | 3;
  completedJuz: number[]; // 1..30
  extraPagesRead: number;
}

export interface RamadanZakatFitrState {
  membersCount: number;
  currencyCode: string;
  unitAmount: number;
  paid: boolean;
}

export interface RamadanMissedFastsState {
  missedDays: number;
  madeUpDays: number;
  fidyahDays: number;
}

export interface RamadanEditionState {
  themePreset: RamadanThemePreset;
  effectsIntensity: RamadanEffectsIntensity;
  imsakOffsetMinutes: number; // default 10 min before Fajr
  imsakiyahStartDateIso: string; // YYYY-MM-DD
  dayLogs: Record<number, RamadanDayLog>; // 1..30
  khatmah: RamadanKhatmahState;
  taraweehTarget: 8 | 11 | 20;
  qadrCounterTotal: number;
  qadrCounterTarget: 33 | 100 | 300 | 1000;
  qadrOddNightsDone: number[]; // e.g., [21, 23, 25, 27, 29]
  favDuaIds: string[];
  zakatFitr: RamadanZakatFitrState;
  missedFasts: RamadanMissedFastsState;
  sadaqahDays: number[]; // 1..30
  lastTenChecklistDone: string[];
}

export interface ImsakiyahDayRow {
  day: number;
  dateIso: string;
  weekdayLabel: string;
  imsakTime: string;
  fajrTime: string;
  sunriseTime: string;
  dhuhrTime: string;
  asrTime: string;
  maghribTime: string;
  ishaTime: string;
  fastingDurationMinutes: number;
  fastingDurationLabel: string;
  isOddLastTen: boolean;
}

export interface RamadanComputedStats {
  daysFasted: number;
  suhoorDays: number;
  sadaqahDaysCount: number;
  totalChecklistPoints: number;
  completedJuzCount: number;
  totalTaraweehRakahs: number;
  taraweehNights: number;
  qadrCounterTotal: number;
  unlockedBadgeIds: string[];
}

const STORAGE_KEY_RAMADAN_STATE = 'mishkah_ramadan_edition_v1';
const STORAGE_KEY_ADMIN_PREVIEW = 'mishkah_admin_ramadan_preview';

const CHECKLIST_POINTS_MAP = new Map(
  RAMADAN_DAILY_CHECKLIST_ITEMS.map((item) => [item.id, item.points])
);

function todayIsoLocal(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const DEFAULT_RAMADAN_STATE: RamadanEditionState = {
  themePreset: 'royal-gold',
  effectsIntensity: 'full',
  imsakOffsetMinutes: 10,
  imsakiyahStartDateIso: '',
  dayLogs: {},
  khatmah: {
    targetCount: 1,
    completedJuz: [],
    extraPagesRead: 0,
  },
  taraweehTarget: 11,
  qadrCounterTotal: 0,
  qadrCounterTarget: 100,
  qadrOddNightsDone: [],
  favDuaIds: [],
  zakatFitr: {
    membersCount: 4,
    currencyCode: 'DZD',
    unitAmount: 170,
    paid: false,
  },
  missedFasts: {
    missedDays: 0,
    madeUpDays: 0,
    fidyahDays: 0,
  },
  sadaqahDays: [],
  lastTenChecklistDone: [],
};

/**
 * Pure activation gate for the Massive Ramadan Edition.
 * Remains strictly DORMANT (false) when ramadanModeOverride is 'auto' or 'force_off',
 * unless an authenticated admin explicitly enables local preview mode.
 */
export function isRamadanEditionEnabled(
  ramadanModeOverride: 'auto' | 'force_on' | 'force_off' | undefined,
  isAdminUser: boolean,
  adminPreviewEnabled: boolean
): boolean {
  return ramadanModeOverride === 'force_on' || (Boolean(isAdminUser) && Boolean(adminPreviewEnabled));
}

export function getAdminRamadanPreview(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(STORAGE_KEY_ADMIN_PREVIEW) === '1';
  } catch {
    return false;
  }
}

export function setAdminRamadanPreview(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (enabled) {
      window.localStorage.setItem(STORAGE_KEY_ADMIN_PREVIEW, '1');
    } else {
      window.localStorage.removeItem(STORAGE_KEY_ADMIN_PREVIEW);
    }
  } catch {
    // ignore storage quota / privacy mode errors
  }
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

export function loadRamadanState(): RamadanEditionState {
  if (typeof window === 'undefined') {
    return {
      ...DEFAULT_RAMADAN_STATE,
      imsakiyahStartDateIso: todayIsoLocal(),
    };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_RAMADAN_STATE);
    if (!raw) {
      return {
        ...DEFAULT_RAMADAN_STATE,
        imsakiyahStartDateIso: todayIsoLocal(),
      };
    }
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainObject(parsed)) {
      return {
        ...DEFAULT_RAMADAN_STATE,
        imsakiyahStartDateIso: todayIsoLocal(),
      };
    }
    const themePreset: RamadanThemePreset =
      parsed.themePreset === 'emerald-lantern' ||
      parsed.themePreset === 'laylatul-qadr' ||
      parsed.themePreset === 'royal-gold'
        ? parsed.themePreset
        : 'royal-gold';
    const effectsIntensity: RamadanEffectsIntensity =
      parsed.effectsIntensity === 'calm' ||
      parsed.effectsIntensity === 'minimal' ||
      parsed.effectsIntensity === 'full'
        ? parsed.effectsIntensity
        : 'full';
    const taraweehTarget: 8 | 11 | 20 =
      parsed.taraweehTarget === 8 || parsed.taraweehTarget === 20
        ? parsed.taraweehTarget
        : 11;
    const qadrCounterTarget: 33 | 100 | 300 | 1000 =
      parsed.qadrCounterTarget === 33 ||
      parsed.qadrCounterTarget === 300 ||
      parsed.qadrCounterTarget === 1000
        ? parsed.qadrCounterTarget
        : 100;

    const khatmahRaw = isPlainObject(parsed.khatmah) ? parsed.khatmah : {};
    const targetCount: 1 | 2 | 3 =
      khatmahRaw.targetCount === 2 || khatmahRaw.targetCount === 3 ? khatmahRaw.targetCount : 1;

    const zakatRaw = isPlainObject(parsed.zakatFitr) ? parsed.zakatFitr : {};
    const missedRaw = isPlainObject(parsed.missedFasts) ? parsed.missedFasts : {};

    return {
      themePreset,
      effectsIntensity,
      imsakOffsetMinutes: Math.max(
        5,
        Math.min(20, Number(parsed.imsakOffsetMinutes) || DEFAULT_RAMADAN_STATE.imsakOffsetMinutes)
      ),
      imsakiyahStartDateIso:
        typeof parsed.imsakiyahStartDateIso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.imsakiyahStartDateIso)
          ? parsed.imsakiyahStartDateIso
          : todayIsoLocal(),
      dayLogs: isPlainObject(parsed.dayLogs) ? (parsed.dayLogs as Record<number, RamadanDayLog>) : {},
      khatmah: {
        targetCount,
        completedJuz: Array.isArray(khatmahRaw.completedJuz)
          ? Array.from(
              new Set(
                khatmahRaw.completedJuz
                  .map((n) => Number(n))
                  .filter((n) => Number.isInteger(n) && n >= 1 && n <= 30)
              )
            ).sort((a, b) => a - b)
          : [],
        extraPagesRead: Math.max(0, Math.min(604, Number(khatmahRaw.extraPagesRead) || 0)),
      },
      taraweehTarget,
      qadrCounterTotal: Math.max(0, Number(parsed.qadrCounterTotal) || 0),
      qadrCounterTarget,
      qadrOddNightsDone: Array.isArray(parsed.qadrOddNightsDone)
        ? parsed.qadrOddNightsDone
            .map((n) => Number(n))
            .filter((n) => [21, 23, 25, 27, 29].includes(n))
        : [],
      favDuaIds: Array.isArray(parsed.favDuaIds)
        ? parsed.favDuaIds.filter((id): id is string => typeof id === 'string')
        : [],
      zakatFitr: {
        membersCount: Math.max(1, Math.min(50, Number(zakatRaw.membersCount) || 4)),
        currencyCode:
          typeof zakatRaw.currencyCode === 'string' && zakatRaw.currencyCode.length <= 6
            ? zakatRaw.currencyCode
            : 'DZD',
        unitAmount: Math.max(0, Number(zakatRaw.unitAmount) || 0),
        paid: Boolean(zakatRaw.paid),
      },
      missedFasts: {
        missedDays: Math.max(0, Math.min(60, Number(missedRaw.missedDays) || 0)),
        madeUpDays: Math.max(0, Math.min(60, Number(missedRaw.madeUpDays) || 0)),
        fidyahDays: Math.max(0, Math.min(60, Number(missedRaw.fidyahDays) || 0)),
      },
      sadaqahDays: Array.isArray(parsed.sadaqahDays)
        ? Array.from(
            new Set(
              parsed.sadaqahDays
                .map((n) => Number(n))
                .filter((n) => Number.isInteger(n) && n >= 1 && n <= 30)
            )
          ).sort((a, b) => a - b)
        : [],
      lastTenChecklistDone: Array.isArray(parsed.lastTenChecklistDone)
        ? parsed.lastTenChecklistDone.filter((id): id is string => typeof id === 'string')
        : [],
    };
  } catch {
    return {
      ...DEFAULT_RAMADAN_STATE,
      imsakiyahStartDateIso: todayIsoLocal(),
    };
  }
}

export function saveRamadanState(state: RamadanEditionState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY_RAMADAN_STATE, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export function computeZakatFitrTotal(membersCount: number, unitAmount: number): number {
  const safeMembers = Math.max(0, Number.isFinite(membersCount) ? membersCount : 0);
  const safeUnit = Math.max(0, Number.isFinite(unitAmount) ? unitAmount : 0);
  return Math.round(safeMembers * safeUnit * 100) / 100;
}

export function computeRamadanStats(state: RamadanEditionState): RamadanComputedStats {
  let daysFasted = 0;
  let suhoorDays = 0;
  let totalChecklistPoints = 0;
  let totalTaraweehRakahs = 0;
  let taraweehNights = 0;
  const sadaqahSet = new Set<number>(state.sadaqahDays || []);

  for (let day = 1; day <= 30; day += 1) {
    const log = state.dayLogs?.[day];
    if (!log) continue;
    const completed = Array.isArray(log.completedItems) ? log.completedItems : [];
    if (completed.includes('fasting')) daysFasted += 1;
    if (completed.includes('suhoor')) suhoorDays += 1;
    if (completed.includes('sadaqah')) sadaqahSet.add(day);
    for (const id of completed) {
      totalChecklistPoints += CHECKLIST_POINTS_MAP.get(id) ?? 0;
    }
    const rakahs = Math.max(0, Number(log.taraweehRakahs) || 0);
    if (rakahs > 0) {
      totalTaraweehRakahs += rakahs;
      taraweehNights += 1;
    }
  }

  const completedJuzCount = Array.isArray(state.khatmah?.completedJuz)
    ? state.khatmah.completedJuz.length
    : 0;
  const sadaqahDaysCount = sadaqahSet.size;
  const qadrCounterTotal = Math.max(0, Number(state.qadrCounterTotal) || 0);

  const unlockedBadgeIds: string[] = [];
  if (daysFasted >= 1) unlockedBadgeIds.push('first_fast');
  if (suhoorDays >= 5) unlockedBadgeIds.push('suhoor_keeper');
  if (completedJuzCount >= 7) unlockedBadgeIds.push('quran_7');
  if (completedJuzCount >= 30) unlockedBadgeIds.push('khatmah_master');
  if (totalTaraweehRakahs >= 40) unlockedBadgeIds.push('taraweeh_knight');
  if (qadrCounterTotal >= 100) unlockedBadgeIds.push('qadr_seeker');
  if (sadaqahDaysCount >= 5) unlockedBadgeIds.push('sadaqah_giver');
  if (totalChecklistPoints >= 500) unlockedBadgeIds.push('ramadan_champion');

  return {
    daysFasted,
    suhoorDays,
    sadaqahDaysCount,
    totalChecklistPoints,
    completedJuzCount,
    totalTaraweehRakahs,
    taraweehNights,
    qadrCounterTotal,
    unlockedBadgeIds,
  };
}

export function computeRamadanImsakiyah30Days(params: {
  startDate: Date;
  latitude: number;
  longitude: number;
  altitudeMeters?: number | null;
  cityAr: string;
  timeZone?: string;
  method: CalculationMethodId;
  madhab: MadhabId;
  highLatitudeRule: HighLatitudeRuleId;
  adjustments?: Partial<PrayerMinuteAdjustments>;
  precisionConfig?: Partial<PrayerPrecisionConfig>;
  imsakOffsetMinutes?: number;
  locale?: string;
}): ImsakiyahDayRow[] {
  const rows: ImsakiyahDayRow[] = [];
  const offsetMin = Math.max(5, Math.min(20, params.imsakOffsetMinutes ?? 10));
  const loc = params.locale === 'fr' ? 'fr-FR' : params.locale === 'en' ? 'en-US' : 'ar';

  const baseYear = params.startDate.getFullYear();
  const baseMonth = params.startDate.getMonth();
  const baseDay = params.startDate.getDate();

  for (let i = 0; i < 30; i += 1) {
    const dayDate = new Date(baseYear, baseMonth, baseDay + i, 12, 0, 0, 0);
    const snap = computePrayerSnapshot({
      now: dayDate,
      latitude: params.latitude,
      longitude: params.longitude,
      altitudeMeters: params.altitudeMeters,
      cityAr: params.cityAr,
      timeZone: params.timeZone,
      method: params.method,
      madhab: params.madhab,
      highLatitudeRule: params.highLatitudeRule,
      adjustments: params.adjustments,
      precisionConfig: params.precisionConfig,
      customFastingActive: true,
    });

    const imsakDate = new Date(snap.prayers.fajr.getTime() - offsetMin * 60_000);
    const fastingMs = Math.max(0, snap.prayers.maghrib.getTime() - snap.prayers.fajr.getTime());
    const fastingDurationMinutes = Math.round(fastingMs / 60_000);
    const hrs = Math.floor(fastingDurationMinutes / 60);
    const mins = fastingDurationMinutes % 60;
    const dayNumber = i + 1;

    let weekdayLabel = '';
    try {
      weekdayLabel = new Intl.DateTimeFormat(loc, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      }).format(dayDate);
    } catch {
      weekdayLabel = todayIsoLocal(dayDate);
    }

    rows.push({
      day: dayNumber,
      dateIso: todayIsoLocal(dayDate),
      weekdayLabel,
      imsakTime: formatClockAr(imsakDate, params.timeZone, false),
      fajrTime: formatClockAr(snap.prayers.fajr, params.timeZone, false),
      sunriseTime: formatClockAr(snap.prayers.sunrise, params.timeZone, false),
      dhuhrTime: formatClockAr(snap.prayers.dhuhr, params.timeZone, false),
      asrTime: formatClockAr(snap.prayers.asr, params.timeZone, false),
      maghribTime: formatClockAr(snap.prayers.maghrib, params.timeZone, false),
      ishaTime: formatClockAr(snap.prayers.isha, params.timeZone, false),
      fastingDurationMinutes,
      fastingDurationLabel: `${hrs}h ${String(mins).padStart(2, '0')}m`,
      isOddLastTen: dayNumber >= 21 && dayNumber % 2 === 1,
    });
  }

  return rows;
}

export function renderRamadanGreetingCardDataUrl(options: {
  templateId: string;
  greetingAr: string;
  subtitle: string;
  senderName: string;
  recipientName: string;
}): string | null {
  if (typeof document === 'undefined') return null;
  const template =
    RAMADAN_CARD_TEMPLATES.find((t) => t.id === options.templateId) ?? RAMADAN_CARD_TEMPLATES[0];

  const size = 1080;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Background rich gradient
  const grad = ctx.createRadialGradient(size * 0.5, size * 0.25, 40, size * 0.5, size * 0.5, size * 0.85);
  grad.addColorStop(0, template.bgMid);
  grad.addColorStop(0.55, template.bgStart);
  grad.addColorStop(1, template.bgEnd);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle decorative stars
  ctx.save();
  for (let i = 0; i < 42; i += 1) {
    const x = ((i * 197 + 73) % (size - 120)) + 60;
    const y = ((i * 131 + 41) % (size * 0.65)) + 40;
    const r = (i % 3) + 1.2;
    ctx.fillStyle = i % 4 === 0 ? template.accent : 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Double geometric golden border
  ctx.strokeStyle = template.accent;
  ctx.globalAlpha = 0.72;
  ctx.lineWidth = 4;
  ctx.strokeRect(48, 48, size - 96, size - 96);
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 2;
  ctx.strokeRect(66, 66, size - 132, size - 132);
  ctx.globalAlpha = 1;

  // Corner diamonds
  const corners: Array<[number, number]> = [
    [48, 48],
    [size - 48, 48],
    [48, size - 48],
    [size - 48, size - 48],
  ];
  for (const [cx, cy] of corners) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = template.accent;
    ctx.fillRect(-10, -10, 20, 20);
    ctx.restore();
  }

  // Soft glow halo behind crescent
  const halo = ctx.createRadialGradient(size / 2, 270, 20, size / 2, 270, 210);
  halo.addColorStop(0, `${template.accent}44`);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(size / 2, 270, 210, 0, Math.PI * 2);
  ctx.fill();

  // Crescent Moon
  ctx.save();
  ctx.fillStyle = template.accent;
  ctx.beginPath();
  ctx.arc(size / 2, 270, 88, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = template.bgMid;
  ctx.beginPath();
  ctx.arc(size / 2 + 28, 250, 74, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Side hanging lantern silhouettes
  const drawLantern = (lx: number, ly: number, scale: number) => {
    ctx.save();
    ctx.strokeStyle = `${template.accent}88`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(lx, 48);
    ctx.lineTo(lx, ly);
    ctx.stroke();
    ctx.translate(lx, ly);
    ctx.scale(scale, scale);
    ctx.fillStyle = template.accent;
    ctx.beginPath();
    ctx.moveTo(-18, 12);
    ctx.quadraticCurveTo(0, -12, 18, 12);
    ctx.lineTo(24, 56);
    ctx.lineTo(-24, 56);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff9db';
    ctx.globalAlpha = 0.78;
    ctx.fillRect(-10, 20, 20, 28);
    ctx.restore();
  };
  drawLantern(190, 155, 1.05);
  drawLantern(size - 190, 175, 0.92);

  // Typography
  ctx.textAlign = 'center';
  ctx.direction = 'rtl';

  // Recipient line
  const recipient = options.recipientName.trim();
  if (recipient) {
    ctx.fillStyle = template.accent;
    ctx.font = '700 34px Cairo, Amiri, sans-serif';
    ctx.fillText(`إلى: ${recipient}`, size / 2, 460);
  }

  // Main Arabic Greeting (word-wrapped)
  ctx.fillStyle = template.textColor;
  ctx.font = '700 58px Amiri, Cairo, serif';
  const words = (options.greetingAr || 'رمضان كريم').trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > size - 200) {
      if (current) lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);

  const lineHeight = 84;
  const startY = recipient ? 560 : 535;
  lines.slice(0, 4).forEach((line, idx) => {
    ctx.fillText(line, size / 2, startY + idx * lineHeight);
  });

  // Subtitle / Dua
  if (options.subtitle.trim()) {
    ctx.fillStyle = `${template.textColor}cc`;
    ctx.font = '600 30px Cairo, sans-serif';
    ctx.fillText(options.subtitle.trim(), size / 2, 825);
  }

  // Divider line
  ctx.strokeStyle = `${template.accent}66`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(size * 0.3, 885);
  ctx.lineTo(size * 0.7, 885);
  ctx.stroke();

  // Sender & Brand footer
  const sender = options.senderName.trim();
  ctx.fillStyle = template.accent;
  ctx.font = '700 30px Cairo, sans-serif';
  ctx.fillText(sender ? `مع أطيب الدعوات — ${sender}` : 'مع أطيب الدعوات والبركات', size / 2, 938);

  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '600 22px Cairo, sans-serif';
  ctx.fillText('مِشكاة • رفيقك الروحي', size / 2, 990);

  return canvas.toDataURL('image/png');
}
