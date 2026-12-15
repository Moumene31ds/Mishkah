'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Calculator,
  CalendarHeart,
  Check,
  CheckCircle2,
  Flame,
  HeartHandshake,
  Plus,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import {
  ASMA_AL_HUSNA,
  DAILY_SUNNAH_ITEMS,
  getLocalizedAsma,
  getLocalizedSunnah,
} from '@/data/spiritualData';
import { generateAsmaShareCard } from '@/lib/shareCardGenerator';
import { shareArtworkDataUrl } from '@/lib/nativeBridge';
import {
  addCustomThikr,
  DEFAULT_ZAKAT_STATE,
  deleteCustomThikr,
  deleteTadabburBookmark,
  getCustomAdhkar,
  getDailyPrayerLog,
  getExcuseModeState,
  getHabitLearningProfile,
  getQadaFastingState,
  getQadaSalahState,
  getRecentPrayerTrackerLogs,
  getRecentWorshipLogs,
  getSavedTadabburs,
  getTodayDateKey,
  getWorshipDayLog,
  getZakatState,
  inferGoldenSpiritualHour,
  normalizeArabicForSearch,
  recordSpiritualActivityHour,
  saveExcuseModeState,
  saveQadaFastingState,
  saveQadaSalahState,
  saveTadabburBookmark,
  saveZakatState,
  setPrayerLogStatus,
  toggleSunnahForDay,
  type CustomThikr,
  type DailyPrayerLogRecord,
  type ExcuseModeState,
  type FivePrayerKey,
  type HabitLearningProfile,
  type PrayerCompletionState,
  type QadaFastingState,
  type QadaSalahState,
  type SavedTadabburRecord,
  type WorshipDayLog,
  type ZakatCalculatorState,
} from '@/lib/offlineStore';
import {
  getLocalizedHijriMonth,
  getLocalizedPrayerName,
  HIJRI_MONTHS_AR,
  safeToHijri,
} from '@/lib/prayerEngine';
import { audioEngine } from '@/lib/audioEngine';
import { formatLocalizedNumber, useI18n } from '@/lib/i18n';
import type { AppLocale } from '@/data/translations';

interface WorshipCompanionModalProps {
  open: boolean;
  onClose: () => void;
  initialTab?: CompanionTab;
  onCustomAdhkarChanged: (items: CustomThikr[]) => void;
  privacyBlurSensitive?: boolean;
  isDecoySession?: boolean;
  hijriOffsetDays?: number;
  onActivateTasbihPhrase?: (label: string, target: number) => void;
  isFastingToday?: boolean;
  onToggleFastingToday?: () => void;
  onTodayPrayerLogChanged?: (log: DailyPrayerLogRecord) => void;
}

function toVocativeAsma(index: number, nameAr: string): string {
  if (index === 1) return 'يا اللهُ';
  if (index === 84) return 'يا مَالِكَ الْمُلْكِ';
  if (index === 85) return 'يا ذَا الْجَلَالِ وَالْإِكْرَامِ';
  if (nameAr.startsWith('اللَّ')) return 'يا لَطِيفُ';
  const stem = nameAr.replace(/^ال\u0652?/, '').replace(/^(.)\u0651/, '$1');
  return `يا ${stem}`;
}

type CompanionTab = 'sunnah' | 'qada' | 'zakat' | 'journal' | 'asma';

interface UpcomingFastSuggestion {
  dateKey: string;
  gregLabel: string;
  hijriLabel: string;
  reason: string;
}

const FIVE_PRAYERS: FivePrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
const PRAYER_STATE_CYCLE: PrayerCompletionState[] = ['none', 'jamaah', 'ontime', 'qada'];

function toLocalDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function computeUpcomingBlessedFastingDays(
  locale: AppLocale,
  intlLocale: string,
  hijriOffsetDays = 0
): UpcomingFastSuggestion[] {
  const results: UpcomingFastSuggestion[] = [];
  const base = new Date();
  for (let offset = 0; offset < 38 && results.length < 4; offset++) {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + offset, 12, 0, 0);
    const weekday = d.getDay(); // 1 Mon, 4 Thu
    const hDate = new Date(d.getFullYear(), d.getMonth(), d.getDate() + hijriOffsetDays, 12, 0, 0);
    const h = safeToHijri(hDate.getFullYear(), hDate.getMonth() + 1, hDate.getDate());
    const reasons: string[] = [];

    const isForbiddenEid =
      (h.hm === 10 && h.hd === 1) || (h.hm === 12 && h.hd >= 10 && h.hd <= 13);

    if (h.hm !== 9 && !isForbiddenEid) {
      if (h.hd >= 13 && h.hd <= 15) {
        reasons.push(
          locale === 'fr' ? 'Jours Blancs' : locale === 'en' ? 'White Days' : 'الأيام البيض'
        );
      }
      if (weekday === 1) {
        reasons.push(
          locale === 'fr' ? 'Lundi (Sounnah)' : locale === 'en' ? 'Monday Sunnah' : 'سنة الإثنين'
        );
      }
      if (weekday === 4) {
        reasons.push(
          locale === 'fr' ? 'Jeudi (Sounnah)' : locale === 'en' ? 'Thursday Sunnah' : 'سنة الخميس'
        );
      }
      if (h.hm === 12 && h.hd === 9) {
        reasons.push(
          locale === 'fr' ? 'Jour de ‘Arafah' : locale === 'en' ? 'Day of Arafah' : 'يوم عرفة'
        );
      }
      if (h.hm === 1 && (h.hd === 9 || h.hd === 10)) {
        reasons.push(
          locale === 'fr' ? '‘Âchourâ' : locale === 'en' ? 'Ashura' : 'عاشوراء'
        );
      }
    }

    if (reasons.length > 0) {
      const monthName = getLocalizedHijriMonth(h.hm, locale, HIJRI_MONTHS_AR[h.hm - 1] || '');
      const gregLabel = new Intl.DateTimeFormat(intlLocale, {
        weekday: 'long',
        day: 'numeric',
        month: 'short',
      }).format(d);
      results.push({
        dateKey: toLocalDateKey(d),
        gregLabel,
        hijriLabel: `${h.hd} ${monthName}`,
        reason: reasons.join(' • '),
      });
    }
  }
  return results;
}

const CURRENCY_DEFAULTS: Record<
  ZakatCalculatorState['currency'],
  { symbol: string; goldPerGram: number; silverPerGram: number; fitrPerPerson: number }
> = {
  EUR: { symbol: '€', goldPerGram: 86, silverPerGram: 1.05, fitrPerPerson: 7 },
  USD: { symbol: '$', goldPerGram: 92, silverPerGram: 1.12, fitrPerPerson: 10 },
  SAR: { symbol: 'SAR', goldPerGram: 345, silverPerGram: 4.2, fitrPerPerson: 25 },
  DZD: { symbol: 'DZD', goldPerGram: 18500, silverPerGram: 210, fitrPerPerson: 150 },
  MAD: { symbol: 'MAD', goldPerGram: 920, silverPerGram: 11.5, fitrPerPerson: 20 },
  EGP: { symbol: 'EGP', goldPerGram: 4550, silverPerGram: 56, fitrPerPerson: 35 },
};

export const WorshipCompanionModal = React.memo(function WorshipCompanionModal({
  open,
  onClose,
  initialTab,
  onCustomAdhkarChanged,
  privacyBlurSensitive = false,
  isDecoySession = false,
  hijriOffsetDays = 0,
  onActivateTasbihPhrase,
  isFastingToday = false,
  onToggleFastingToday,
  onTodayPrayerLogChanged,
}: WorshipCompanionModalProps) {
  const { locale, t, intlLocale } = useI18n();
  const isAr = locale === 'ar';
  const isFr = locale === 'fr';
  const L = (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en);

  const [tab, setTab] = useState<CompanionTab>(initialTab || 'sunnah');
  const [revealPrivate, setRevealPrivate] = useState(false);
  const [qadaPlanYears, setQadaPlanYears] = useState<number>(1);
  const [qadaPlanYearsDraft, setQadaPlanYearsDraft] = useState<string>('1');
  const [qadaDailyMakeup, setQadaDailyMakeup] = useState<number>(2);
  const [selectedPrayerDateKey, setSelectedPrayerDateKey] = useState<string>(() =>
    getTodayDateKey()
  );
  const [prayerDayLoading, setPrayerDayLoading] = useState<boolean>(false);
  const dayLoadSeqRef = useRef(0);
  const [recentPrayerLogs, setRecentPrayerLogs] = useState<DailyPrayerLogRecord[]>([]);
  const [habitProfile, setHabitProfile] = useState<HabitLearningProfile | null>(null);
  const [todayLog, setTodayLog] = useState<WorshipDayLog>({
    dateKey: '',
    completedIds: [],
    tasbihTotal: 0,
    updatedAt: 0,
  });
  const [prayerLog, setPrayerLog] = useState<DailyPrayerLogRecord>({
    dateKey: '',
    prayers: { fajr: 'none', dhuhr: 'none', asr: 'none', maghrib: 'none', isha: 'none' },
    updatedAt: 0,
  });
  const [recentLogs, setRecentLogs] = useState<WorshipDayLog[]>([]);
  const [qada, setQada] = useState<QadaFastingState>({
    remainingDays: 0,
    completedDays: 0,
    historyDates: [],
  });
  const [qadaSalah, setQadaSalah] = useState<QadaSalahState>({
    fajr: 0,
    dhuhr: 0,
    asr: 0,
    maghrib: 0,
    isha: 0,
    witr: 0,
    completedTotal: 0,
  });
  const [excuseMode, setExcuseMode] = useState<ExcuseModeState>({
    active: false,
    dates: [],
  });
  const [zakat, setZakat] = useState<ZakatCalculatorState>(DEFAULT_ZAKAT_STATE);
  const [zakatDraft, setZakatDraft] = useState<Partial<Record<keyof ZakatCalculatorState, string>>>(
    {}
  );
  const [fitrMembers, setFitrMembers] = useState<number>(1);
  const [savedTadabbur, setSavedTadabbur] = useState<SavedTadabburRecord[]>([]);
  const [customAdhkar, setCustomAdhkar] = useState<CustomThikr[]>([]);

  // Form states
  const [newDhikrLabel, setNewDhikrLabel] = useState('');
  const [newDhikrTargetInput, setNewDhikrTargetInput] = useState('33');
  const [newJournalTitle, setNewJournalTitle] = useState('');
  const [newJournalBody, setNewJournalBody] = useState('');
  const [asmaSearchQuery, setAsmaSearchQuery] = useState('');
  const [sharingAsmaIdx, setSharingAsmaIdx] = useState<number | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (open && initialTab) {
      setTab(initialTab);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    const todayKey = getTodayDateKey();
    dayLoadSeqRef.current += 1;
    setSelectedPrayerDateKey(todayKey);
    setPrayerDayLoading(false);
    setZakatDraft({});
    void recordSpiritualActivityHour();
    setRevealPrivate(false);
    Promise.all([
      getWorshipDayLog(),
      getDailyPrayerLog(todayKey),
      getRecentWorshipLogs(365),
      getRecentPrayerTrackerLogs(365),
      getHabitLearningProfile(),
      getQadaFastingState(),
      getQadaSalahState(),
      getExcuseModeState(),
      getZakatState(),
      getSavedTadabburs(),
      getCustomAdhkar(),
    ]).then(([log, pLog, logs, pLogs365, habit, qState, qSalahState, exState, zState, bookmarks, adhkar]) => {
      if (!active) return;
      setTodayLog(log);
      setPrayerLog(pLog);
      setRecentLogs(logs);
      setRecentPrayerLogs(pLogs365);
      setHabitProfile(habit);
      setQada(qState);
      setQadaSalah(qSalahState);
      setExcuseMode(exState);
      setZakat(zState);
      setSavedTadabbur(bookmarks);
      setCustomAdhkar(adhkar);
    });
    return () => {
      active = false;
    };
  }, [open]);

  const sevenDayOptions = useMemo(() => {
    if (!open) return [];
    const base = new Date();
    return Array.from({ length: 7 }, (_, idx) => {
      const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() - idx, 12, 0, 0);
      const dateKey = toLocalDateKey(d);
      const label =
        idx === 0
          ? L('اليوم', 'Auj.', 'Today')
          : idx === 1
            ? L('أمس', 'Hier', 'Yesterday')
            : new Intl.DateTimeFormat(intlLocale, {
                weekday: 'short',
                day: 'numeric',
              }).format(d);
      return { dateKey, label };
    });
  }, [open, locale, intlLocale]);

  const blessedDays = useMemo(() => {
    if (!open) return [];
    return computeUpcomingBlessedFastingDays(locale, intlLocale, hijriOffsetDays);
  }, [open, locale, intlLocale, hijriOffsetDays]);

  const heatmapDays = useMemo(() => {
    const byKey = new Map(recentLogs.map((l) => [l.dateKey, l]));
    const prayerByKey = new Map(recentPrayerLogs.map((l) => [l.dateKey, l]));
    const days: Array<{
      dateKey: string;
      label: string;
      score: number;
      count: number;
      prayersDone: number;
      tasbih: number;
    }> = [];
    const base = new Date();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() - i, 12, 0, 0);
      const key = toLocalDateKey(d);
      const entry = byKey.get(key);
      const pEntry = prayerByKey.get(key);
      const count = entry?.completedIds.length ?? 0;
      const prayersDone = pEntry
        ? FIVE_PRAYERS.filter((pk) => pEntry.prayers[pk] !== 'none').length
        : 0;
      const tasbih = entry?.tasbihTotal ?? 0;
      const rawPoints = count + Math.ceil(prayersDone * 0.8) + (tasbih >= 33 ? 1 : 0);
      const score = Math.min(4, Math.ceil(rawPoints / 2.5));
      const label = new Intl.DateTimeFormat(intlLocale, { day: 'numeric', month: 'numeric' }).format(d);
      days.push({ dateKey: key, label, score, count: count + prayersDone, prayersDone, tasbih });
    }
    return days;
  }, [recentLogs, recentPrayerLogs, intlLocale]);

  const streakDays = useMemo(() => {
    const activeSet = new Set(
      recentLogs.filter((l) => l.completedIds.length > 0 || l.tasbihTotal > 0).map((l) => l.dateKey)
    );
    const prayerActiveSet = new Set(
      recentPrayerLogs
        .filter((l) => Object.values(l.prayers).some((st) => st !== 'none'))
        .map((l) => l.dateKey)
    );
    const excuseSet = new Set(excuseMode.dates);
    let streak = 0;
    const base = new Date();
    for (let i = 0; i < 365; i++) {
      const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() - i, 12, 0, 0);
      const key = toLocalDateKey(d);
      if (
        activeSet.has(key) ||
        prayerActiveSet.has(key) ||
        excuseSet.has(key) ||
        (i === 0 && excuseMode.active)
      ) {
        streak += 1;
      } else if (i > 0) {
        break;
      }
    }
    return streak;
  }, [recentLogs, recentPrayerLogs, excuseMode]);

  const filteredAsma = useMemo(() => {
    const q = asmaSearchQuery.trim();
    if (!q) return ASMA_AL_HUSNA;
    const qNorm = normalizeArabicForSearch(q);
    const qLower = q.toLowerCase();
    return ASMA_AL_HUSNA.filter((item) => {
      const loc = getLocalizedAsma(item, locale);
      return (
        String(item.index) === q ||
        normalizeArabicForSearch(item.nameAr).includes(qNorm) ||
        normalizeArabicForSearch(item.meaningAr).includes(qNorm) ||
        loc.translit.toLowerCase().includes(qLower) ||
        loc.meaning.toLowerCase().includes(qLower)
      );
    });
  }, [asmaSearchQuery, locale]);

  const spiritualAnalytics = useMemo(() => {
    const base = new Date();
    const cutoffDate = new Date(base.getFullYear(), base.getMonth(), base.getDate() - 29, 12, 0, 0);
    const cutoffKey = toLocalDateKey(cutoffDate);
    const prayerLogs30 = recentPrayerLogs.filter((l) => l.dateKey >= cutoffKey);
    const worshipLogs30 = recentLogs.filter((l) => l.dateKey >= cutoffKey);

    let jamaahCount = 0;
    let ontimeCount = 0;
    let qadaCount = 0;
    const perPrayerScore: Record<FivePrayerKey, number> = {
      fajr: 0,
      dhuhr: 0,
      asr: 0,
      maghrib: 0,
      isha: 0,
    };
    const daysRecorded = Math.max(1, prayerLogs30.length);
    for (const day of prayerLogs30) {
      for (const pk of FIVE_PRAYERS) {
        const st = day.prayers[pk];
        if (st === 'jamaah') {
          jamaahCount += 1;
          perPrayerScore[pk] += 1;
        } else if (st === 'ontime') {
          ontimeCount += 1;
          perPrayerScore[pk] += 1;
        } else if (st === 'qada') {
          qadaCount += 1;
        }
      }
    }
    const totalLogged = jamaahCount + ontimeCount + qadaCount;
    const punctualityPct =
      totalLogged > 0 ? Math.round(((jamaahCount + ontimeCount) / totalLogged) * 100) : 0;
    const jamaahPct = totalLogged > 0 ? Math.round((jamaahCount / totalLogged) * 100) : 0;
    const totalTasbih30 = worshipLogs30.reduce((acc, l) => acc + (l.tasbihTotal || 0), 0);
    const goldenHour = habitProfile ? inferGoldenSpiritualHour(habitProfile) : 20;

    return {
      jamaahCount,
      ontimeCount,
      qadaCount,
      totalLogged,
      punctualityPct,
      jamaahPct,
      daysRecorded,
      perPrayerScore,
      totalTasbih30,
      goldenHour,
    };
  }, [recentPrayerLogs, recentLogs, habitProfile]);

  const maskPrivate = isDecoySession || (privacyBlurSensitive && !revealPrivate);

  const hasOpenedRef = useRef(open);
  if (open) hasOpenedRef.current = true;
  if (!open && !hasOpenedRef.current) return null;

  const sunnahPct = Math.round(
    (todayLog.completedIds.length / DAILY_SUNNAH_ITEMS.length) * 100
  );
  const completedPrayersCount = FIVE_PRAYERS.filter((k) => prayerLog.prayers[k] !== 'none').length;

  const handleSelectPrayerDay = async (dateKey: string) => {
    const seq = ++dayLoadSeqRef.current;
    setSelectedPrayerDateKey(dateKey);
    setPrayerDayLoading(true);
    try {
      const logForDay = await getDailyPrayerLog(dateKey);
      if (seq !== dayLoadSeqRef.current) return;
      setPrayerLog(logForDay);
    } finally {
      if (seq === dayLoadSeqRef.current) {
        setPrayerDayLoading(false);
      }
    }
  };

  const handleCyclePrayer = async (key: FivePrayerKey) => {
    const targetDate = selectedPrayerDateKey || getTodayDateKey();
    if (prayerDayLoading || (prayerLog.dateKey && prayerLog.dateKey !== targetDate)) {
      return;
    }
    const seqAtStart = dayLoadSeqRef.current;
    const current = prayerLog.prayers[key] || 'none';
    const nextIdx = (PRAYER_STATE_CYCLE.indexOf(current) + 1) % PRAYER_STATE_CYCLE.length;
    const nextState = PRAYER_STATE_CYCLE[nextIdx];
    audioEngine.playCrystalDroplet(nextIdx + 1, true);
    const updated = await setPrayerLogStatus(key, nextState, targetDate);
    if (seqAtStart === dayLoadSeqRef.current) {
      setPrayerLog(updated);
    }
    if (targetDate === getTodayDateKey()) {
      onTodayPrayerLogChanged?.(updated);
    }
    void getRecentPrayerTrackerLogs(365).then(setRecentPrayerLogs);
    void recordSpiritualActivityHour();
  };

  const handleToggleSunnah = async (id: string) => {
    audioEngine.playCrystalDroplet(2, true);
    const updated = await toggleSunnahForDay(id);
    setTodayLog(updated);
    const logs = await getRecentWorshipLogs(365);
    setRecentLogs(logs);
  };

  const handleUpdateQada = (next: QadaFastingState) => {
    setQada(next);
    void saveQadaFastingState(next);
  };

  const handleUpdateQadaSalah = (next: QadaSalahState) => {
    setQadaSalah(next);
    void saveQadaSalahState(next);
  };

  const handleToggleExcuseMode = () => {
    audioEngine.playCrystalDroplet(2, true);
    const nextActive = !excuseMode.active;
    const todayKey = getTodayDateKey();
    const dates = nextActive
      ? Array.from(new Set([...excuseMode.dates, todayKey])).slice(-120)
      : excuseMode.dates.filter((d) => d !== todayKey);
    const nextState: ExcuseModeState = {
      active: nextActive,
      dates,
      activeSinceDateKey: nextActive ? todayKey : undefined,
    };
    setExcuseMode(nextState);
    void saveExcuseModeState(nextState);
  };

  const handleUpdateZakat = (patch: Partial<ZakatCalculatorState>) => {
    const next = { ...zakat, ...patch };
    setZakat(next);
    void saveZakatState(next);
  };

  const handleAddCustomDhikr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDhikrLabel.trim()) return;
    const targetNum = Math.min(10000, Math.max(1, Number(newDhikrTargetInput) || 33));
    audioEngine.playCrystalDroplet(3, true);
    await addCustomThikr(newDhikrLabel, targetNum);
    const list = await getCustomAdhkar();
    setCustomAdhkar(list);
    onCustomAdhkarChanged(list);
    setNewDhikrLabel('');
    setNewDhikrTargetInput('33');
  };

  const handleDeleteCustomDhikr = async (id: string) => {
    await deleteCustomThikr(id);
    const list = await getCustomAdhkar();
    setCustomAdhkar(list);
    onCustomAdhkarChanged(list);
  };

  const handleAddJournalNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newJournalBody.trim()) return;
    audioEngine.playCrystalDroplet(4, true);
    const rec: SavedTadabburRecord = {
      id: `note-${Date.now()}`,
      verseKey: L('خاطرة إيمانية', 'Note spirituelle', 'Spiritual Note'),
      root: newJournalTitle.trim() || L('مناجاة ودعاء', 'Dou‘a & réflexion', 'Dua & Reflection'),
      meaningAr: newJournalBody.trim(),
      tafsirMuyassar: L(
        'مذكرة قلبية محفوظة في زادك الروحي أوفلاين.',
        'Réflexion personnelle sauvegardée hors ligne.',
        'Personal reflection stored privately offline.'
      ),
      asbabAlNuzul: getTodayDateKey(),
      personalNoteAr: newJournalBody.trim(),
      savedAt: Date.now(),
    };
    await saveTadabburBookmark(rec);
    const all = await getSavedTadabburs();
    setSavedTadabbur(all);
    setNewJournalTitle('');
    setNewJournalBody('');
  };

  const handleDeleteBookmark = async (id: string) => {
    await deleteTadabburBookmark(id);
    setSavedTadabbur((prev) => prev.filter((item) => item.id !== id));
  };

  // Zakat calculation (85g Gold or 595g Silver Nisab, 2.5% annual rate)
  const goldVal = Math.max(0, zakat.goldGrams) * Math.max(0, zakat.goldPricePerGram);
  const silverVal = Math.max(0, zakat.silverGrams) * Math.max(0, zakat.silverPricePerGram);
  const grossWealth =
    Math.max(0, zakat.cashSavings) + goldVal + silverVal + Math.max(0, zakat.investments);
  const netZakatable = Math.max(0, grossWealth - Math.max(0, zakat.debts));
  const nisabThreshold =
    zakat.nisabBasis === 'gold'
      ? 85 * Math.max(0, zakat.goldPricePerGram)
      : 595 * Math.max(0, zakat.silverPricePerGram);
  const isNisabReached = nisabThreshold > 0 && netZakatable >= nisabThreshold;
  const zakatDue = isNisabReached ? netZakatable * 0.025 : 0;
  const currMeta = CURRENCY_DEFAULTS[zakat.currency];

  const prayerStateMeta = (s: PrayerCompletionState) => {
    if (s === 'jamaah') {
      return {
        label: L('جماعة ✓', 'En groupe ✓', 'Jamaah ✓'),
        cls: 'bg-emerald-500/25 border-emerald-300/55 text-emerald-100',
      };
    }
    if (s === 'ontime') {
      return {
        label: L('في وقتها ✓', 'À l’heure ✓', 'On Time ✓'),
        cls: 'bg-sky-500/25 border-sky-300/50 text-sky-100',
      };
    }
    if (s === 'qada') {
      return {
        label: L('قضاء', 'Rattrapée', 'Qada'),
        cls: 'bg-amber-500/20 border-amber-300/45 text-amber-100',
      };
    }
    return {
      label: L('لم تُسجّل', 'À noter', 'Tap'),
      cls: 'bg-white/5 border-white/15 text-white/65 hover:bg-white/10',
    };
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      hidden={!open}
      aria-hidden={!open}
      aria-label={t.worshipModal.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className={`${open ? 'flex' : 'hidden'} fixed inset-0 z-40 items-end sm:items-center justify-center sm:p-6 mishkah-modal-backdrop`}
    >
      <div className="w-full sm:max-w-3xl mobile-sheet-frame flex flex-col mishkah-sheet-enter">
        <LiquidGlassSurface
          radiusPx={28}
          layerOrder={3}
          className="flex flex-col max-h-full min-h-0 overflow-hidden rounded-t-[28px] rounded-b-none sm:rounded-[32px]"
        >
          {/* Mobile Bottom-Sheet Drag Pill */}
          <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0">
            <span className="w-10 h-1 rounded-full bg-white/25" />
          </div>

          {/* Header */}
          <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3.5 sm:py-4 border-b border-white/15 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-2xl bg-rose-400/20 border border-rose-300/35 flex items-center justify-center text-rose-100 shrink-0">
                <HeartHandshake className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-lg font-bold text-white leading-snug">
                  {t.worshipModal.title}
                </h2>
                <p className="text-[11px] sm:text-xs text-white/75 leading-snug mt-0.5">
                  {t.worshipModal.subtitle}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.worshipModal.closeAria}
              className="w-10 h-10 shrink-0 rounded-full bg-white/10 hover:bg-white/20 active:scale-95 flex items-center justify-center text-white/80 hover:text-white transition touch-manipulation"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Tab Strip (5 Active Tabs — Single-row Horizontal Scroll on Phones) */}
          <div className="px-4 sm:px-5 pt-2.5 pb-2.5 flex flex-nowrap sm:flex-wrap overflow-x-auto no-scrollbar gap-1.5 border-b border-white/10 shrink-0">
            {[
              { id: 'sunnah', label: t.worshipModal.tabSunnah, icon: <Flame className="w-3.5 h-3.5" /> },
              { id: 'qada', label: t.worshipModal.tabQada, icon: <CalendarHeart className="w-3.5 h-3.5" /> },
              { id: 'zakat', label: t.worshipModal.tabZakat, icon: <Calculator className="w-3.5 h-3.5" /> },
              { id: 'journal', label: t.worshipModal.tabJournal, icon: <Bookmark className="w-3.5 h-3.5" /> },
              { id: 'asma', label: `${t.worshipModal.tabAsma} (${formatLocalizedNumber(ASMA_AL_HUSNA.length, locale)})`, icon: <Sparkles className="w-3.5 h-3.5" /> },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as CompanionTab)}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-full text-xs font-semibold active:scale-95 transition touch-manipulation ${
                  tab === item.id
                    ? 'bg-amber-400/25 border border-amber-300/45 text-amber-100'
                    : 'bg-white/5 border border-white/15 text-white/75 hover:bg-white/15'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </div>

          {/* Tab Contents */}
          <div className="overflow-y-auto mobile-sheet-scroll min-h-0 px-4 sm:px-5 py-4 space-y-4 mobile-sheet-bottom-pad">
            {tab === 'sunnah' && (
              <>
                {/* 5-Prayer Daily & 7-Day Retroactive Consistency Tracker */}
                <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-300/25 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-emerald-100">
                      <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                      <span>
                        {L(
                          'سجل الصلوات الخمس (اليوم وآخر ٧ أيام — يُوقف تنبيه الإنقاذ تلقائياً)',
                          'Suivi des 5 prières (7 jours — coupe le rappel de secours)',
                          '5 Daily Prayers Tracker (7-day history — auto-cancels rescue alert)'
                        )}
                      </span>
                    </div>
                    <span className="font-mono text-xs font-bold text-emerald-200" dir="ltr">
                      {completedPrayersCount} / 5
                    </span>
                  </div>

                  {/* 7-Day Retroactive Date Selector Strip */}
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                    {sevenDayOptions.map((opt) => {
                      const activeDay = selectedPrayerDateKey === opt.dateKey;
                      return (
                        <button
                          key={opt.dateKey}
                          type="button"
                          onClick={() => void handleSelectPrayerDay(opt.dateKey)}
                          className={`shrink-0 px-2.5 py-1 rounded-full text-[10px] font-bold border transition touch-manipulation ${
                            activeDay
                              ? 'bg-emerald-400/30 border-emerald-200/60 text-white'
                              : 'bg-black/25 border-white/10 text-white/65 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-2 min-[380px]:grid-cols-3 sm:grid-cols-5 gap-1.5">
                    {FIVE_PRAYERS.map((pk) => {
                      const st = prayerLog.prayers[pk] || 'none';
                      const meta = prayerStateMeta(st);
                      return (
                        <button
                          key={pk}
                          type="button"
                          disabled={prayerDayLoading}
                          onClick={() => void handleCyclePrayer(pk)}
                          className={`p-2.5 min-h-[54px] rounded-xl border text-center active:scale-95 transition flex flex-col items-center justify-center gap-1 touch-manipulation disabled:opacity-50 ${meta.cls}`}
                        >
                          <span className="text-xs font-bold">
                            {getLocalizedPrayerName(pk, locale)}
                          </span>
                          <span className="text-[10px] leading-tight opacity-90">{meta.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[10px] text-white/55">
                    {L(
                      'انقر لتبديل الحالة: جماعة ← في وقتها ← قضاء ← غير مسجلة',
                      'Touchez pour alterner : En groupe → À l’heure → Rattrapée → Vide',
                      'Tap to cycle: Jamaah → On Time → Qada → Unlogged'
                    )}
                  </p>
                </div>

                {/* KPI Strip */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="p-3.5 rounded-2xl bg-white/5 border border-white/15">
                    <div className="text-[11px] text-white/65">{t.worshipModal.todayProgress}</div>
                    <div className="mt-1 flex items-baseline gap-2">
                      <span className="font-mono text-2xl font-bold text-emerald-300" dir="ltr">
                        {sunnahPct}%
                      </span>
                      <span className="text-xs text-white/70">
                        ({todayLog.completedIds.length} / {DAILY_SUNNAH_ITEMS.length})
                      </span>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-white/5 border border-white/15">
                    <div className="text-[11px] text-white/65">{t.worshipModal.streakLabel}</div>
                    <div className="mt-1 font-mono text-2xl font-bold text-amber-200">
                      {formatLocalizedNumber(streakDays, locale)} {t.worshipModal.daysUnit}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-white/5 border border-white/15">
                    <div className="text-[11px] text-white/65">{t.lens.todayTotal}</div>
                    <div className="mt-1 font-mono text-2xl font-bold text-sky-200" dir="ltr">
                      {formatLocalizedNumber(todayLog.tasbihTotal, locale)}
                    </div>
                  </div>
                </div>

                <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${isAr ? 'bg-gradient-to-l' : 'bg-gradient-to-r'} from-emerald-300 via-amber-300 to-sky-300 transition-all duration-500`}
                    style={{ width: `${Math.max(4, sunnahPct)}%` }}
                  />
                </div>

                {/* 14-Day Worship Consistency Heatmap */}
                <div className="p-3.5 rounded-2xl bg-white/5 border border-white/15 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-white/90">{t.worshipModal.heatmapTitle}</div>
                      <div className="text-[10px] text-white/60">{t.worshipModal.heatmapSubtitle}</div>
                    </div>
                    <div className="flex items-center gap-1 text-[9px] text-white/55">
                      <span>{L('أقل', 'Moins', 'Less')}</span>
                      {[0, 1, 2, 3, 4].map((lvl) => (
                        <span
                          key={lvl}
                          className={`w-2.5 h-2.5 rounded-sm ${
                            lvl === 0
                              ? 'bg-white/10'
                              : lvl === 1
                                ? 'bg-emerald-500/25'
                                : lvl === 2
                                  ? 'bg-emerald-500/45'
                                  : lvl === 3
                                    ? 'bg-emerald-400/70'
                                    : 'bg-amber-300'
                          }`}
                        />
                      ))}
                      <span>{L('أكثر', 'Plus', 'More')}</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-7 sm:grid-cols-14 gap-1.5">
                    {heatmapDays.map((day) => (
                      <div
                        key={day.dateKey}
                        title={`${day.dateKey}: ${day.count} / ${DAILY_SUNNAH_ITEMS.length + 5} • ${day.tasbih} tasbih`}
                        className={`p-1.5 rounded-lg border text-center transition ${
                          day.score === 0
                            ? 'bg-white/5 border-white/10 text-white/45'
                            : day.score === 1
                              ? 'bg-emerald-500/20 border-emerald-400/25 text-emerald-100'
                              : day.score === 2
                                ? 'bg-emerald-500/35 border-emerald-300/40 text-emerald-50'
                                : day.score === 3
                                  ? 'bg-emerald-400/55 border-emerald-200/55 text-slate-950 font-bold'
                                  : 'bg-amber-300/80 border-amber-100 text-slate-950 font-bold'
                        }`}
                      >
                        <div className="font-mono text-[9px]" dir="ltr">{day.label}</div>
                        <div className="font-mono text-[10px] mt-0.5" dir="ltr">{day.count}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 30-Day Deep Spiritual Intelligence & Prayer Punctuality Analytics */}
                <div className="p-3.5 rounded-2xl bg-indigo-500/10 border border-indigo-300/25 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-100">
                      <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                      <span>
                        {L(
                          'التحليلات الروحانية العميقة (آخر ٣٠ يوماً)',
                          'Analytique Spirituelle (30 jours)',
                          '30-Day Deep Spiritual Intelligence'
                        )}
                      </span>
                    </div>
                    <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-amber-200" dir="ltr">
                      {L('الساعة الذهبية:', 'Heure d’or :', 'Golden Hour:')} {String(spiritualAnalytics.goldenHour).padStart(2, '0')}:00
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="p-2 rounded-xl bg-black/25 border border-white/10">
                      <div className="text-[10px] text-white/60">{L('الانضباط بالوقت', 'Ponctualité', 'On-Time Rate')}</div>
                      <div className="font-mono text-base font-extrabold text-emerald-300" dir="ltr">
                        {spiritualAnalytics.punctualityPct}%
                      </div>
                    </div>
                    <div className="p-2 rounded-xl bg-black/25 border border-white/10">
                      <div className="text-[10px] text-white/60">{L('نسبة الجماعة', 'En groupe', 'Jamaah Rate')}</div>
                      <div className="font-mono text-base font-extrabold text-amber-200" dir="ltr">
                        {spiritualAnalytics.jamaahPct}%
                      </div>
                    </div>
                    <div className="p-2 rounded-xl bg-black/25 border border-white/10">
                      <div className="text-[10px] text-white/60">{L('تسبيح ٣٠ يوماً', 'Tasbih 30j', '30d Tasbih')}</div>
                      <div className="font-mono text-base font-extrabold text-sky-200" dir="ltr">
                        {formatLocalizedNumber(spiritualAnalytics.totalTasbih30, locale)}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-5 gap-1.5">
                    {FIVE_PRAYERS.map((pk) => {
                      const pct = Math.min(
                        100,
                        Math.round(
                          (spiritualAnalytics.perPrayerScore[pk] / spiritualAnalytics.daysRecorded) * 100
                        )
                      );
                      return (
                        <div key={pk} className="space-y-1 text-center">
                          <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-amber-300"
                              style={{ width: `${Math.max(6, pct)}%` }}
                            />
                          </div>
                          <div className="text-[10px] text-white/75 truncate">
                            {getLocalizedPrayerName(pk, locale)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Daily Sunnah Checklist */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {DAILY_SUNNAH_ITEMS.map((item) => {
                    const done = todayLog.completedIds.includes(item.id);
                    const locItem = getLocalizedSunnah(item, locale);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => void handleToggleSunnah(item.id)}
                        className={`p-3.5 rounded-2xl border text-start transition flex items-start gap-3 ${
                          done
                            ? 'bg-emerald-500/20 border-emerald-300/45 text-white'
                            : 'bg-white/5 border-white/15 text-white/85 hover:bg-white/10'
                        }`}
                      >
                        <div
                          className={`mt-0.5 w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition ${
                            done
                              ? 'bg-emerald-400 border-emerald-200 text-slate-950'
                              : 'border-white/30 bg-white/5'
                          }`}
                        >
                          {done && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold">{locItem.title}</span>
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-white/75 shrink-0">
                              {locItem.timeHint}
                            </span>
                          </div>
                          <p className="text-[11px] text-white/70 mt-1 leading-relaxed">
                            {locItem.virtue}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {tab === 'qada' && (
              <>
                {onToggleFastingToday && (
                  <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-300/30 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-emerald-100">
                        {L(
                          'وضع الصائم اليوم (تطوع أو قضاء)',
                          'Mode Jeûneur aujourd’hui (Sounnah / Qadâ’)',
                          'Fasting Mode Today (Voluntary or Qada)'
                        )}
                      </div>
                      <p className="text-[11px] text-white/70 mt-0.5">
                        {L(
                          'يُفعّل عدّاد الإفطار والإمساك على العدسة الرئيسية طوال يوم صيامك',
                          'Active le compte à rebours de l’Iftar sur la lentille principale',
                          'Activates live Iftar & Suhoor countdown on the Home Lens'
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={isFastingToday}
                      onClick={() => {
                        audioEngine.playCrystalDroplet(3, true);
                        onToggleFastingToday();
                      }}
                      className={`px-3.5 py-2 rounded-xl border text-xs font-bold transition shrink-0 ${
                        isFastingToday
                          ? 'bg-emerald-500/35 border-emerald-300/60 text-emerald-50'
                          : 'bg-white/10 border-white/20 text-white/80 hover:bg-white/15'
                      }`}
                    >
                      {isFastingToday
                        ? L('أنا صائم اليوم ✓', 'En jeûne ✓', 'Fasting Today ✓')
                        : L('تفعيل صيام اليوم', 'Activer', 'Start Fast Today')}
                    </button>
                  </div>
                )}

                <div className="p-4 rounded-2xl bg-amber-400/10 border border-amber-300/30 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold text-amber-100">
                        {t.worshipModal.qadaTitle}
                      </h3>
                      <p className="text-xs text-white/75 mt-0.5">
                        {L(
                          'سجّل الأيام التي عليك واقضها على مهل في الأيام الفاضلة',
                          'Suivez vos jours à rattraper et profitez des jours bénis',
                          'Track missed fasts calmly and complete them on blessed Sunnah days'
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (qada.remainingDays <= 0) return;
                        audioEngine.playCrystalDroplet(4, true);
                        const todayKey = getTodayDateKey();
                        handleUpdateQada({
                          remainingDays: Math.max(0, qada.remainingDays - 1),
                          completedDays: qada.completedDays + 1,
                          historyDates: [...qada.historyDates, todayKey].slice(-60),
                        });
                      }}
                      disabled={qada.remainingDays <= 0}
                      className="px-3.5 py-2 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/35 disabled:opacity-40 border border-emerald-300/45 text-xs font-bold text-emerald-50 transition"
                    >
                      ✓ {t.worshipModal.fastedOneDay}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 rounded-2xl bg-slate-950/35 border border-white/10 flex items-center justify-between">
                      <div>
                        <div className="text-[11px] text-white/65">
                          {t.worshipModal.remainingFastDays}
                        </div>
                        <div className="font-mono text-2xl font-bold text-amber-200 mt-0.5">
                          {qada.remainingDays}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateQada({
                              ...qada,
                              remainingDays: Math.max(0, qada.remainingDays - 1),
                            })
                          }
                          aria-label="-"
                          className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 active:scale-90 text-base font-bold text-white touch-manipulation"
                        >
                          −
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateQada({
                              ...qada,
                              remainingDays: qada.remainingDays + 1,
                            })
                          }
                          aria-label="+"
                          className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 active:scale-90 text-base font-bold text-white touch-manipulation"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <div className="p-3 rounded-2xl bg-slate-950/35 border border-white/10">
                      <div className="text-[11px] text-white/65">
                        {t.worshipModal.completedFastDays}
                      </div>
                      <div className="font-mono text-2xl font-bold text-emerald-300 mt-0.5">
                        {qada.completedDays}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Excuse Mode (preserves streak without logging missed days as broken) */}
                <div className="p-4 rounded-2xl bg-rose-400/10 border border-rose-300/25 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-sm font-bold text-rose-100">
                      <ShieldCheck className="w-4 h-4 text-rose-300 shrink-0" />
                      <span>
                        {L(
                          'وضع العذر الشرعي — يحفظ سلسلة المواظبة',
                          'Mode d’exemption légale — préserve la série',
                          'Excuse Mode — preserves worship streak'
                        )}
                      </span>
                    </div>
                    <p className="text-xs text-white/75 mt-0.5">
                      {L(
                        'يُحتسب اليوم ضمن سلسلتك المباركة دون التأثير على سجل الصلوات والصيام',
                        'Maintient votre série quotidienne pendant les jours d’exemption',
                        'Counts today toward your streak during exempt days without breaking continuity'
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={excuseMode.active}
                    onClick={handleToggleExcuseMode}
                    className={`px-3.5 py-2 rounded-xl border text-xs font-bold transition shrink-0 ${
                      excuseMode.active
                        ? 'bg-rose-500/35 border-rose-300/60 text-rose-50'
                        : 'bg-white/10 border-white/20 text-white/80 hover:bg-white/15'
                    }`}
                  >
                    {excuseMode.active
                      ? L('مُفعّل اليوم ✓', 'Activé ✓', 'Active Today ✓')
                      : L('تفعيل لليوم', 'Activer', 'Enable Today')}
                  </button>
                </div>

                {/* Qada Salah Tracker */}
                <div className="p-4 rounded-2xl bg-sky-400/10 border border-sky-300/25 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-sky-100">
                        {L('قضاء الصلوات الفائتة', 'Rattrapage des prières (Qadâ’)', 'Missed Prayers Qada')}
                      </h3>
                      <p className="text-xs text-white/70 mt-0.5">
                        {L(
                          'تابع ما بقي من الصلوات الفائتة وسجّل قضاء كل صلاة بهدوء',
                          'Suivez vos prières à rattraper et cochez-les progressivement',
                          'Track remaining missed prayers and log each completed make-up prayer'
                        )}
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-300/35 text-[11px] font-bold text-emerald-100">
                      {L('المقضيّة:', 'Rattrapées :', 'Completed:')}{' '}
                      <span className="font-mono" dir="ltr">
                        {formatLocalizedNumber(qadaSalah.completedTotal, locale)}
                      </span>
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha', 'witr'] as const).map((pKey) => {
                      const remaining = qadaSalah[pKey];
                      const pLabel =
                        pKey === 'witr' ? L('الوتر', 'Witr', 'Witr') : getLocalizedPrayerName(pKey, locale);
                      return (
                        <div
                          key={pKey}
                          className="p-2.5 rounded-2xl bg-slate-950/35 border border-white/10 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-bold text-white/90">{pLabel}</span>
                            <span className="font-mono text-base font-bold text-sky-200" dir="ltr">
                              {remaining}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-1">
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateQadaSalah({
                                    ...qadaSalah,
                                    [pKey]: Math.max(0, remaining - 1),
                                  })
                                }
                                aria-label={`- ${pLabel}`}
                                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold text-white"
                              >
                                −
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateQadaSalah({
                                    ...qadaSalah,
                                    [pKey]: remaining + 1,
                                  })
                                }
                                aria-label={`+ ${pLabel}`}
                                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold text-white"
                              >
                                +
                              </button>
                            </div>
                            <button
                              type="button"
                              disabled={remaining <= 0}
                              onClick={() => {
                                if (remaining <= 0) return;
                                audioEngine.playCrystalDroplet(3, true);
                                handleUpdateQadaSalah({
                                  ...qadaSalah,
                                  [pKey]: Math.max(0, remaining - 1),
                                  completedTotal: qadaSalah.completedTotal + 1,
                                });
                              }}
                              className="px-2 py-1.5 rounded-lg bg-emerald-500/25 hover:bg-emerald-500/35 disabled:opacity-35 border border-emerald-300/35 text-[10px] font-bold text-emerald-100 transition"
                            >
                              ✓ {L('قُضيت', 'Faite', 'Done')}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Smart Lifetime Qada Plan Calculator */}
                  <div className="p-3 rounded-2xl bg-black/30 border border-white/15 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-sky-100">
                        {L('حاسبة خطة القضاء السريعة', 'Calculateur intelligent Qadâ’', 'Smart Qada Makeup Planner')}
                      </span>
                      <span className="text-[11px] text-amber-200 font-semibold">
                        {L(
                          `الإتمام خلال ≈ ${formatLocalizedNumber(
                            Math.max(1, Math.ceil((qadaPlanYears * 365) / Math.max(1, qadaDailyMakeup))),
                            locale
                          )} يوماً`,
                          `Terminé dans ≈ ${Math.max(1, Math.ceil((qadaPlanYears * 365) / Math.max(1, qadaDailyMakeup)))} jours`,
                          `Finish in ≈ ${Math.max(1, Math.ceil((qadaPlanYears * 365) / Math.max(1, qadaDailyMakeup)))} days`
                        )}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                      <label className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-white/5 border border-white/10">
                        <span className="text-white/80">{L('سنوات فائتة:', 'Années :', 'Missed yrs:')}</span>
                        <input
                          type="number"
                          min={0.5}
                          max={40}
                          step={0.5}
                          value={qadaPlanYearsDraft}
                          onChange={(e) => {
                            const raw = e.target.value;
                            setQadaPlanYearsDraft(raw);
                            const parsed = Number(raw);
                            if (raw.trim() !== '' && Number.isFinite(parsed) && parsed >= 0.5) {
                              setQadaPlanYears(Math.min(40, parsed));
                            }
                          }}
                          onBlur={() => {
                            const parsed = Number(qadaPlanYearsDraft);
                            const clamped =
                              Number.isFinite(parsed) && parsed >= 0.5
                                ? Math.min(40, parsed)
                                : 0.5;
                            setQadaPlanYears(clamped);
                            setQadaPlanYearsDraft(String(clamped));
                          }}
                          className="w-16 rounded-lg bg-slate-900 border border-white/20 px-2 py-1 text-center font-mono text-white"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-white/5 border border-white/10">
                        <span className="text-white/80">{L('قضاء مع كل يوم:', 'Rattrap./jour :', 'Days/day:')}</span>
                        <select
                          value={qadaDailyMakeup}
                          onChange={(e) => setQadaDailyMakeup(Math.max(1, Number(e.target.value) || 2))}
                          className="rounded-lg bg-slate-900 border border-white/20 px-2 py-1 font-mono text-white"
                        >
                          <option value={1}>1×</option>
                          <option value={2}>2×</option>
                          <option value={3}>3×</option>
                          <option value={5}>5×</option>
                        </select>
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          const totalPerPrayer = Math.round(qadaPlanYears * 365);
                          audioEngine.playCrystalDroplet(4, true);
                          handleUpdateQadaSalah({
                            ...qadaSalah,
                            fajr: totalPerPrayer,
                            dhuhr: totalPerPrayer,
                            asr: totalPerPrayer,
                            maghrib: totalPerPrayer,
                            isha: totalPerPrayer,
                            witr: totalPerPrayer,
                          });
                        }}
                        className="px-3 py-1.5 rounded-xl bg-sky-500/25 hover:bg-sky-500/35 border border-sky-300/45 text-xs font-bold text-sky-50 transition touch-manipulation"
                      >
                        {L('تطبيق على العداد', 'Appliquer au compteur', 'Apply to Counters')}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-white/85">
                    {t.worshipModal.blessedDaysTitle}
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {blessedDays.map((day) => (
                      <div
                        key={day.dateKey}
                        className="p-3 rounded-2xl bg-white/5 border border-white/15 flex items-center justify-between gap-2"
                      >
                        <div>
                          <div className="text-xs font-bold text-white">{day.gregLabel}</div>
                          <div className="text-[11px] text-amber-200 mt-0.5">{day.reason}</div>
                        </div>
                        <span className="text-[11px] px-2.5 py-1 rounded-full bg-white/10 text-white/85 shrink-0">
                          {day.hijriLabel}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}

            {tab === 'zakat' && (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-300/30 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-emerald-100">
                        {t.worshipModal.zakatTitle}
                      </h3>
                      <p className="text-xs text-white/70">{t.worshipModal.zakatSubtitle}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <select
                        aria-label={t.worshipModal.currencyLabel}
                        value={zakat.currency}
                        onChange={(e) => {
                          const cur = e.target.value as ZakatCalculatorState['currency'];
                          const d = CURRENCY_DEFAULTS[cur];
                          setZakatDraft((prev) => {
                            const next = { ...prev };
                            delete next.goldPricePerGram;
                            delete next.silverPricePerGram;
                            return next;
                          });
                          handleUpdateZakat({
                            currency: cur,
                            goldPricePerGram: d.goldPerGram,
                            silverPricePerGram: d.silverPerGram,
                          });
                        }}
                        className="rounded-xl bg-slate-900/80 border border-white/20 px-2.5 py-1.5 text-xs font-bold text-white"
                      >
                        {(['DZD', 'EUR', 'USD', 'SAR', 'MAD', 'EGP'] as const).map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>

                      <div className="inline-flex rounded-xl bg-black/30 border border-white/15 p-0.5 text-[11px]">
                        <button
                          type="button"
                          onClick={() => handleUpdateZakat({ nisabBasis: 'gold' })}
                          className={`px-2.5 py-1 rounded-lg font-bold transition ${
                            zakat.nisabBasis === 'gold'
                              ? 'bg-amber-400/30 text-amber-100'
                              : 'text-white/65 hover:text-white'
                          }`}
                        >
                          {t.worshipModal.nisabGold}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleUpdateZakat({ nisabBasis: 'silver' })}
                          className={`px-2.5 py-1 rounded-lg font-bold transition ${
                            zakat.nisabBasis === 'silver'
                              ? 'bg-sky-400/30 text-sky-100'
                              : 'text-white/65 hover:text-white'
                          }`}
                        >
                          {t.worshipModal.nisabSilver}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Output Summary Banner */}
                  {privacyBlurSensitive && !isDecoySession && (
                    <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-amber-400/15 border border-amber-300/30 text-[11px] text-amber-100">
                      <span>
                        {L('درع الخصوصية البصرية مفعّل لحماية أرقامك المالية.', 'Bouclier de confidentialité actif.', 'Privacy Blur Shield active for financial figures.')}
                      </span>
                      <button
                        type="button"
                        onClick={() => setRevealPrivate((v) => !v)}
                        className="px-2.5 py-0.5 rounded-full bg-white/15 hover:bg-white/25 font-bold text-white shrink-0"
                      >
                        {revealPrivate ? L('إخفاء', 'Masquer', 'Hide') : L('إظهار مؤقت', 'Révéler', 'Reveal')}
                      </button>
                    </div>
                  )}

                  <div className={`grid grid-cols-1 sm:grid-cols-3 gap-2.5 transition ${maskPrivate ? 'blur-md select-none' : ''}`}>
                    <div className="p-3 rounded-2xl bg-slate-950/45 border border-white/10">
                      <div className="text-[10px] text-white/60">
                        {t.worshipModal.totalZakatableLabel}
                      </div>
                      <div className="font-mono text-base font-bold text-white mt-1" dir="ltr">
                        {formatLocalizedNumber(Math.round(netZakatable), locale)} {currMeta.symbol}
                      </div>
                    </div>
                    <div className="p-3 rounded-2xl bg-slate-950/45 border border-white/10">
                      <div className="text-[10px] text-white/60">
                        {t.worshipModal.nisabThresholdLabel}
                      </div>
                      <div className="font-mono text-base font-bold text-amber-200 mt-1" dir="ltr">
                        {formatLocalizedNumber(Math.round(nisabThreshold), locale)} {currMeta.symbol}
                      </div>
                    </div>
                    <div
                      className={`p-3 rounded-2xl border ${
                        isNisabReached
                          ? 'bg-emerald-500/25 border-emerald-300/50'
                          : 'bg-white/5 border-white/15'
                      }`}
                    >
                      <div className="text-[10px] text-white/75">{t.worshipModal.zakatDueLabel}</div>
                      <div className="font-mono text-lg font-extrabold text-emerald-200 mt-0.5" dir="ltr">
                        {formatLocalizedNumber(Number(zakatDue.toFixed(2)), locale)} {currMeta.symbol}
                      </div>
                    </div>
                  </div>

                  <div
                    className={`text-xs font-semibold px-3 py-2 rounded-xl border ${
                      isNisabReached
                        ? 'bg-emerald-500/15 border-emerald-300/35 text-emerald-100'
                        : 'bg-white/5 border-white/10 text-white/75'
                    }`}
                  >
                    {isNisabReached ? `✓ ${t.worshipModal.nisabReached}` : t.worshipModal.belowNisab}
                  </div>
                </div>

                {/* Input Fields (protected by Privacy Blur Shield when active) */}
                <div
                  className={`grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-white/5 border border-white/15 transition ${
                    maskPrivate ? 'blur-md select-none pointer-events-none' : ''
                  }`}
                >
                  {[
                    {
                      key: 'cashSavings' as const,
                      label: `${t.worshipModal.cashSavingsLabel} (${currMeta.symbol})`,
                    },
                    {
                      key: 'investments' as const,
                      label: `${t.worshipModal.investmentsLabel} (${currMeta.symbol})`,
                    },
                    { key: 'goldGrams' as const, label: t.worshipModal.goldGramsLabel },
                    { key: 'silverGrams' as const, label: t.worshipModal.silverGramsLabel },
                    {
                      key: 'goldPricePerGram' as const,
                      label: `${t.worshipModal.goldPricePerGram} (${currMeta.symbol})`,
                    },
                    {
                      key: 'silverPricePerGram' as const,
                      label: `${t.worshipModal.silverPricePerGram} (${currMeta.symbol})`,
                    },
                    {
                      key: 'debts' as const,
                      label: `${t.worshipModal.debtsLabel} (${currMeta.symbol})`,
                    },
                  ].map((field) => {
                    const draftVal = zakatDraft[field.key];
                    const shownVal = draftVal !== undefined ? draftVal : String(zakat[field.key]);
                    return (
                      <label key={field.key} className="space-y-1 block">
                        <span className="text-[11px] text-white/75">{field.label}</span>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          dir="ltr"
                          value={shownVal}
                          onChange={(e) => {
                            const raw = e.target.value;
                            setZakatDraft((prev) => ({ ...prev, [field.key]: raw }));
                            if (raw.trim() !== '') {
                              const num = Number(raw);
                              if (Number.isFinite(num)) {
                                handleUpdateZakat({ [field.key]: Math.max(0, num) });
                              }
                            }
                          }}
                          onBlur={() => {
                            const raw = zakatDraft[field.key];
                            if (raw !== undefined) {
                              const num = Number(raw);
                              handleUpdateZakat({
                                [field.key]: Number.isFinite(num) ? Math.max(0, num) : 0,
                              });
                              setZakatDraft((prev) => {
                                const next = { ...prev };
                                delete next[field.key];
                                return next;
                              });
                            }
                          }}
                          className="w-full rounded-xl bg-slate-900/75 border border-white/15 px-3 py-2 font-mono text-xs text-white focus:outline-none focus:border-emerald-300"
                        />
                      </label>
                    );
                  })}
                </div>

                {/* Zakat al-Fitr Quick Household Estimator */}
                <div className="p-3.5 rounded-2xl bg-amber-400/10 border border-amber-300/25 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-amber-300" />
                    <div>
                      <div className="text-xs font-bold text-amber-100">
                        {L('حاسبة زكاة الفطر للأسرة', 'Estimation Zakat al-Fitr (Foyer)', 'Zakat al-Fitr Household Estimate')}
                      </div>
                      <div className="text-[10px] text-white/65">
                        {L(
                          `تقدير مرجعي (${currMeta.fitrPerPerson} ${currMeta.symbol} للفرد — راجع مقدار صاع بلدك)`,
                          `Estimation indicative (${currMeta.fitrPerPerson} ${currMeta.symbol}/pers. — selon votre pays)`,
                          `Reference estimate (${currMeta.fitrPerPerson} ${currMeta.symbol}/person — verify local rate)`
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setFitrMembers((n) => Math.max(1, n - 1))}
                      className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 active:scale-90 text-white font-bold touch-manipulation"
                    >
                      −
                    </button>
                    <span className="font-mono text-xs text-white px-1" dir="ltr">
                      {fitrMembers}×
                    </span>
                    <button
                      type="button"
                      onClick={() => setFitrMembers((n) => Math.min(30, n + 1))}
                      className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 active:scale-90 text-white font-bold touch-manipulation"
                    >
                      +
                    </button>
                    <span
                      className={`font-mono text-sm font-bold text-amber-200 ps-2 transition ${
                        maskPrivate ? 'blur-sm select-none' : ''
                      }`}
                      dir="ltr"
                    >
                      {formatLocalizedNumber(fitrMembers * currMeta.fitrPerPerson, locale)}{' '}
                      {currMeta.symbol}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {tab === 'journal' && (
              <>
                {/* Custom Dhikr Creator for the Central Lens */}
                <form
                  onSubmit={handleAddCustomDhikr}
                  className="p-4 rounded-2xl bg-white/5 border border-white/15 space-y-2.5"
                >
                  <div className="text-xs font-bold text-emerald-200">
                    {t.worshipModal.customAdhkarTitle}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <input
                      type="text"
                      value={newDhikrLabel}
                      onChange={(e) => setNewDhikrLabel(e.target.value)}
                      placeholder={t.worshipModal.customAdhkarPlaceholder}
                      className="sm:col-span-7 rounded-xl bg-slate-900/75 border border-white/15 px-3 py-2 text-xs text-white placeholder:text-white/45 focus:outline-none focus:border-amber-300"
                    />
                    <input
                      type="number"
                      min={1}
                      max={10000}
                      value={newDhikrTargetInput}
                      onChange={(e) => setNewDhikrTargetInput(e.target.value)}
                      onBlur={() => {
                        const num = Number(newDhikrTargetInput);
                        if (!Number.isFinite(num) || num < 1) {
                          setNewDhikrTargetInput('33');
                        } else {
                          setNewDhikrTargetInput(String(Math.min(10000, Math.round(num))));
                        }
                      }}
                      className="sm:col-span-2 rounded-xl bg-slate-900/75 border border-white/15 px-3 py-2 font-mono text-xs text-white text-center"
                    />
                    <button
                      type="submit"
                      className="sm:col-span-3 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-300/40 px-3 py-2 text-xs font-bold text-emerald-100 transition"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{t.worshipModal.addBtn}</span>
                    </button>
                  </div>

                  {customAdhkar.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {customAdhkar.map((c) => (
                        <span
                          key={c.id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-300/30 text-[11px] text-emerald-100"
                        >
                          <span>{c.label}</span>
                          <span className="font-mono text-[10px] opacity-80">({c.target})</span>
                          <button
                            type="button"
                            onClick={() => void handleDeleteCustomDhikr(c.id)}
                            aria-label={`${L('حذف', 'Supprimer', 'Delete')} ${c.label}`}
                            className="text-white/60 hover:text-rose-300"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </form>

                {/* Personal Reflection / Dua Note Composer */}
                <form
                  onSubmit={handleAddJournalNote}
                  className="p-4 rounded-2xl bg-white/5 border border-white/15 space-y-2.5"
                >
                  <div className="text-xs font-bold text-amber-200">
                    {t.worshipModal.journalTitle}
                  </div>
                  <input
                    type="text"
                    value={newJournalTitle}
                    onChange={(e) => setNewJournalTitle(e.target.value)}
                    placeholder={t.worshipModal.journalTitlePlaceholder}
                    className="w-full rounded-xl bg-slate-900/75 border border-white/15 px-3 py-2 text-xs text-white placeholder:text-white/45 focus:outline-none focus:border-amber-300"
                  />
                  <textarea
                    rows={2}
                    value={newJournalBody}
                    onChange={(e) => setNewJournalBody(e.target.value)}
                    placeholder={t.worshipModal.journalBodyPlaceholder}
                    className="w-full rounded-xl bg-slate-900/75 border border-white/15 px-3 py-2 text-xs text-white placeholder:text-white/45 focus:outline-none focus:border-amber-300"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400/25 hover:bg-amber-400/35 border border-amber-300/40 px-3.5 py-1.5 text-xs font-bold text-amber-100 transition"
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                    <span>{t.worshipModal.saveJournalBtn}</span>
                  </button>
                </form>

                {/* Saved Tadabbur Bookmarks & Personal Reflections */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-bold text-white/85">
                      {t.worshipModal.tabJournal} ({isDecoySession ? 0 : savedTadabbur.length})
                    </h4>
                    {privacyBlurSensitive && !isDecoySession && (
                      <button
                        type="button"
                        onClick={() => setRevealPrivate((v) => !v)}
                        className="px-2.5 py-0.5 rounded-full bg-amber-400/15 hover:bg-amber-400/25 border border-amber-300/35 text-[11px] font-bold text-amber-100"
                      >
                        {revealPrivate ? L('إخفاء الخواطر', 'Masquer', 'Hide Notes') : L('إظهار مؤقت', 'Révéler', 'Reveal')}
                      </button>
                    )}
                  </div>
                  {isDecoySession || savedTadabbur.length === 0 ? (
                    <div className="p-4 rounded-2xl bg-white/5 border border-white/10 text-xs text-white/65 text-center">
                      {t.worshipModal.emptyJournal}
                    </div>
                  ) : (
                    savedTadabbur.map((entry) => (
                      <div
                        key={entry.id}
                        className="p-3.5 rounded-2xl bg-white/5 border border-white/15 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className={`flex items-center gap-2 transition ${maskPrivate ? 'blur-sm select-none' : ''}`}>
                            <span className="font-quran text-sm font-bold text-amber-200">
                              {entry.wordText || entry.root}
                            </span>
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-white/75">
                              {entry.verseKey}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleDeleteBookmark(entry.id)}
                            aria-label={L('حذف', 'Supprimer', 'Delete')}
                            className="p-1 text-white/55 hover:text-rose-300 transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <p className={`text-xs text-white/90 leading-relaxed transition ${maskPrivate ? 'blur-sm select-none' : ''}`}>
                          {entry.meaningAr}
                        </p>
                        <p className={`text-[11px] text-white/65 leading-relaxed transition ${maskPrivate ? 'blur-sm select-none' : ''}`}>
                          {entry.tafsirMuyassar}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </>
            )}

            {tab === 'asma' && (
              <div className="space-y-3">
                {/* Instant 99 Names Search */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-white/50 absolute start-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={asmaSearchQuery}
                    onChange={(e) => setAsmaSearchQuery(e.target.value)}
                    placeholder={t.worshipModal.asmaSearchPlaceholder}
                    className="w-full rounded-xl bg-white/5 border border-white/15 ps-9 pe-3 py-2 text-xs text-white placeholder:text-white/45 focus:outline-none focus:border-amber-300/60"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {filteredAsma.map((item) => {
                    const locAsma = getLocalizedAsma(item, locale);
                    const vocativeLabel = toVocativeAsma(item.index, item.nameAr);
                    return (
                      <div
                        key={item.index}
                        style={{ contentVisibility: 'auto', containIntrinsicSize: '0 116px' }}
                        className="p-4 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/15 text-start transition space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <button
                            type="button"
                            onClick={() => audioEngine.playCrystalDroplet(item.index, true)}
                            className="text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/70 rounded-lg"
                          >
                            <span className="font-quran text-xl font-bold text-amber-200">
                              {locAsma.name}
                            </span>
                            {!isAr && locAsma.translit && (
                              <span className="ms-2 text-xs font-semibold text-white/75">
                                {locAsma.translit}
                              </span>
                            )}
                          </button>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {onActivateTasbihPhrase && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  audioEngine.playCrystalDroplet(item.index, true);
                                  onActivateTasbihPhrase(vocativeLabel, 33);
                                  onClose();
                                }}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-400/20 hover:bg-emerald-400/35 border border-emerald-300/35 text-[10px] font-bold text-emerald-100 transition"
                              >
                                <Sparkles className="w-3 h-3" />
                                <span>{L('سبّح به', 'Tasbih', 'Invoke')}</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={async (e) => {
                                e.stopPropagation();
                                setSharingAsmaIdx(item.index);
                                try {
                                  const dataUrl = await generateAsmaShareCard({
                                    index: item.index,
                                    nameAr: locAsma.name,
                                    meaningAr: locAsma.meaning,
                                    reflectionAr: locAsma.reflection,
                                    locale,
                                  });
                                  await shareArtworkDataUrl({
                                    dataUrl,
                                    fileName: `mishkah-asma-${item.index}.png`,
                                    title: `${locAsma.name} — ${t.worshipModal.asmaTitle}`,
                                    text: `${locAsma.name}: ${locAsma.meaning}`,
                                  });
                                } finally {
                                  setSharingAsmaIdx(null);
                                }
                              }}
                              aria-label={`${t.worshipModal.shareAsmaBtn} ${locAsma.name}`}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/15 hover:bg-amber-400/30 border border-amber-300/30 text-[10px] font-bold text-amber-100 transition"
                            >
                              <Share2 className="w-3 h-3" />
                              <span>
                                {sharingAsmaIdx === item.index
                                  ? t.worshipModal.sharingBtn
                                  : t.worshipModal.shareAsmaBtn}
                              </span>
                            </button>
                            <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-white/70">
                              #{item.index}
                            </span>
                          </div>
                        </div>
                        <p className="text-xs text-white/85 leading-relaxed">{locAsma.meaning}</p>
                        <p className="text-[11px] text-emerald-200/90 leading-relaxed pt-0.5">
                          {locAsma.reflection}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </LiquidGlassSurface>
      </div>
    </div>
  );
});
