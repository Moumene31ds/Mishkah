'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  Download,
  Heart,
  Image as ImageIcon,
  Minus,
  MoonStar,
  PenLine,
  Plus,
  RotateCcw,
  ScrollText,
  Search,
  Share2,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import { RamadanAnalyticsAndHeatmapPanel } from '@/components/ramadan/RamadanAnalyticsAndHeatmapPanel';
import { RamadanJournalAndHydrationPanel } from '@/components/ramadan/RamadanJournalAndHydrationPanel';
import { RamadanEidAndSunnahPanel } from '@/components/ramadan/RamadanEidAndSunnahPanel';
import { audioEngine } from '@/lib/audioEngine';
import { useI18n, formatLocalizedNumber } from '@/lib/i18n';
import { useIsLightMode } from '@/lib/motionSystem';
import {
  type CalculationMethodId,
  type HighLatitudeRuleId,
  type MadhabId,
  type PrayerMinuteAdjustments,
  type PrayerPrecisionConfig,
  type PrayerScheduleSnapshot,
} from '@/lib/prayerEngine';
import {
  LAYLATUL_QADR_SCHEDULE,
  RAMADAN_30_DUAS,
  RAMADAN_BADGES,
  RAMADAN_CARD_GREETINGS,
  RAMADAN_CARD_TEMPLATES,
  RAMADAN_DAILY_CHECKLIST_ITEMS,
  RAMADAN_ESSENTIAL_DUAS,
  RAMADAN_FIQH_SUNNAH_CARDS,
  RAMADAN_JUZ_LIST,
  RAMADAN_THEME_PRESETS,
  ZAKAT_FITR_CURRENCIES,
} from '@/data/ramadanData';
import {
  computeKhatmahPacingPlan,
  computeRamadanImsakiyah30Days,
  computeRamadanStats,
  computeZakatFitrTotal,
  generateImsakiyahCsv,
  generateImsakiyahIcs,
  renderImsakiyahPosterDataUrl,
  renderRamadanGreetingCardDataUrl,
  type RamadanDayLog,
  type RamadanEditionState,
  type RamadanEffectsIntensity,
  type RamadanHubTab,
  type RamadanThemePreset,
} from '@/lib/ramadanEngine';

interface RamadanMegaHubModalProps {
  open: boolean;
  onClose: () => void;
  initialTab?: RamadanHubTab;
  schedule: PrayerScheduleSnapshot;
  location: {
    latitude: number;
    longitude: number;
    altitudeMeters?: number | null;
    cityAr: string;
    timeZone?: string;
  };
  method: CalculationMethodId;
  madhab: MadhabId;
  highLatitudeRule: HighLatitudeRuleId;
  prayerAdjustments?: Partial<PrayerMinuteAdjustments>;
  precisionConfig?: Partial<PrayerPrecisionConfig>;
  ramadanState: RamadanEditionState;
  onUpdateRamadanState: (updater: (prev: RamadanEditionState) => RamadanEditionState) => void;
  onOpenQuran: () => void;
  isAdminPreviewOnly?: boolean;
  onPreviewIftarMoment?: () => void;
}

const DEFAULT_DAY_LOG: RamadanDayLog = {
  completedItems: [],
  taraweehRakahs: 0,
  taraweehAtMosque: true,
  qiyamRakahs: 0,
  witrRakahs: 0,
};

const LAST_TEN_CHECKLIST = [
  { id: 'itikaf', labelAr: 'الاعتكاف أو المكوث بالمسجد', labelFr: 'I’tikaf / présence à la mosquée', labelEn: 'I’tikaf or extended mosque stay' },
  { id: 'qadr_dua', labelAr: 'الإكثار من «اللهم إنك عفو...»', labelFr: 'Multiplier le dua d’Al-Qadr', labelEn: 'Repeat Laylatul Qadr dua often' },
  { id: 'charity_10', labelAr: 'صدقة جارية في الليالي العشر', labelFr: 'Sadaqah durant les 10 nuits', labelEn: 'Give charity during all 10 nights' },
  { id: 'parents_dua', labelAr: 'الدعاء للوالدين والأهل والأمة', labelFr: 'Invoquer pour ses parents & la Oummah', labelEn: 'Make heartfelt dua for family & Ummah' },
  { id: 'social_detox', labelAr: 'تخفيف الهاتف والتركيز على الخشوع', labelFr: 'Réduire les écrans pour la sérénité', labelEn: 'Reduce distractions for deep khushu' },
];

export const RamadanMegaHubModal = React.memo(function RamadanMegaHubModal({
  open,
  onClose,
  initialTab = 'today',
  schedule,
  location,
  method,
  madhab,
  highLatitudeRule,
  prayerAdjustments,
  precisionConfig,
  ramadanState,
  onUpdateRamadanState,
  onOpenQuran,
  isAdminPreviewOnly = false,
  onPreviewIftarMoment,
}: RamadanMegaHubModalProps) {
  const { locale, dir } = useI18n();
  const isLight = useIsLightMode();
  const isAr = locale === 'ar';
  const isFr = locale === 'fr';
  const L = (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en);

  const defaultDay =
    schedule.hijri.month === 9 ? Math.max(1, Math.min(30, schedule.hijri.day)) : 1;

  const [activeTab, setActiveTab] = useState<RamadanHubTab>(initialTab);
  const [selectedDay, setSelectedDay] = useState<number>(defaultDay);
  const [duaSearch, setDuaSearch] = useState('');
  const [duaSubView, setDuaSubView] = useState<'daily' | 'essential' | 'fiqh'>('daily');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Greeting Card Studio state
  const [cardTemplateId, setCardTemplateId] = useState<string>(RAMADAN_CARD_TEMPLATES[0].id);
  const [cardGreeting, setCardGreeting] = useState<string>(RAMADAN_CARD_GREETINGS[0]);
  const [cardSubtitle, setCardSubtitle] = useState<string>(
    'تقبّل الله منا ومنكم الصيام والقيام وصالح الأعمال'
  );
  const [cardRecipient, setCardRecipient] = useState('');
  const [cardSender, setCardSender] = useState('');
  const [cardAspect, setCardAspect] = useState<'square' | 'story'>('square');
  const [cardPreviewUrl, setCardPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const stats = useMemo(() => computeRamadanStats(ramadanState), [ramadanState]);

  const selectedDayLog: RamadanDayLog = useMemo(
    () => ramadanState.dayLogs?.[selectedDay] ?? DEFAULT_DAY_LOG,
    [ramadanState.dayLogs, selectedDay]
  );

  // Compute 30-day Imsakiyah lazily only when tab is opened
  const imsakiyahRows = useMemo(() => {
    if (!open || activeTab !== 'imsakiyah') return [];
    const iso = ramadanState.imsakiyahStartDateIso;
    const parts = iso && /^\d{4}-\d{2}-\d{2}$/.test(iso)
      ? iso.split('-').map(Number)
      : null;
    const startDate = parts
      ? new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0)
      : new Date();
    return computeRamadanImsakiyah30Days({
      startDate,
      latitude: location.latitude,
      longitude: location.longitude,
      altitudeMeters: location.altitudeMeters,
      cityAr: location.cityAr,
      timeZone: location.timeZone,
      method,
      madhab,
      highLatitudeRule,
      adjustments: prayerAdjustments,
      precisionConfig,
      imsakOffsetMinutes: ramadanState.imsakOffsetMinutes,
      locale,
    });
  }, [
    open,
    activeTab,
    ramadanState.imsakiyahStartDateIso,
    ramadanState.imsakOffsetMinutes,
    location.latitude,
    location.longitude,
    location.altitudeMeters,
    location.cityAr,
    location.timeZone,
    method,
    madhab,
    highLatitudeRule,
    prayerAdjustments,
    precisionConfig,
    locale,
  ]);

  // Render live Canvas greeting card only when Cards tab is open
  useEffect(() => {
    if (!open || activeTab !== 'cards') return;
    const url = renderRamadanGreetingCardDataUrl({
      templateId: cardTemplateId,
      greetingAr: cardGreeting,
      subtitle: cardSubtitle,
      senderName: cardSender,
      recipientName: cardRecipient,
      aspectRatio: cardAspect,
    });
    setCardPreviewUrl(url);
  }, [open, activeTab, cardTemplateId, cardGreeting, cardSubtitle, cardSender, cardRecipient, cardAspect]);

  const filteredDailyDuas = useMemo(() => {
    const q = duaSearch.trim().toLowerCase();
    if (!q) return RAMADAN_30_DUAS;
    return RAMADAN_30_DUAS.filter(
      (d) =>
        d.arabic.toLowerCase().includes(q) ||
        d.themeAr.toLowerCase().includes(q) ||
        d.themeEn.toLowerCase().includes(q) ||
        d.en.toLowerCase().includes(q) ||
        d.fr.toLowerCase().includes(q) ||
        String(d.day) === q
    );
  }, [duaSearch]);

  if (!open) return null;

  const copyText = (text: string, key: string) => {
    audioEngine.playSoftUiTap(false);
    try {
      void navigator.clipboard?.writeText(text);
    } catch {
      // ignore
    }
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
  };

  const toggleDayChecklistItem = (itemId: string) => {
    audioEngine.playSoftUiTap(false);
    onUpdateRamadanState((prev) => {
      const existing = prev.dayLogs?.[selectedDay] ?? { ...DEFAULT_DAY_LOG };
      const has = existing.completedItems.includes(itemId);
      const nextItems = has
        ? existing.completedItems.filter((id) => id !== itemId)
        : [...existing.completedItems, itemId];
      const nextSadaqahDays =
        itemId === 'sadaqah'
          ? has
            ? (prev.sadaqahDays || []).filter((d) => d !== selectedDay)
            : Array.from(new Set([...(prev.sadaqahDays || []), selectedDay])).sort((a, b) => a - b)
          : prev.sadaqahDays || [];
      return {
        ...prev,
        sadaqahDays: nextSadaqahDays,
        dayLogs: {
          ...prev.dayLogs,
          [selectedDay]: { ...existing, completedItems: nextItems },
        },
      };
    });
  };

  const updateDayPrayerLog = (patch: Partial<RamadanDayLog>) => {
    audioEngine.playSoftUiTap(false);
    onUpdateRamadanState((prev) => {
      const existing = prev.dayLogs?.[selectedDay] ?? { ...DEFAULT_DAY_LOG };
      return {
        ...prev,
        dayLogs: {
          ...prev.dayLogs,
          [selectedDay]: { ...existing, ...patch },
        },
      };
    });
  };

  const toggleJuz = (juz: number) => {
    audioEngine.playSoftUiTap(false);
    onUpdateRamadanState((prev) => {
      const exists = prev.khatmah.completedJuz.includes(juz);
      const next = exists
        ? prev.khatmah.completedJuz.filter((j) => j !== juz)
        : [...prev.khatmah.completedJuz, juz].sort((a, b) => a - b);
      return {
        ...prev,
        khatmah: { ...prev.khatmah, completedJuz: next },
      };
    });
  };

  const toggleOddNight = (night: number) => {
    audioEngine.playSoftUiTap(false);
    onUpdateRamadanState((prev) => {
      const has = prev.qadrOddNightsDone.includes(night);
      return {
        ...prev,
        qadrOddNightsDone: has
          ? prev.qadrOddNightsDone.filter((n) => n !== night)
          : [...prev.qadrOddNightsDone, night].sort((a, b) => a - b),
      };
    });
  };

  const toggleFavDua = (id: string) => {
    audioEngine.playSoftUiTap(false);
    onUpdateRamadanState((prev) => {
      const has = prev.favDuaIds.includes(id);
      return {
        ...prev,
        favDuaIds: has ? prev.favDuaIds.filter((x) => x !== id) : [...prev.favDuaIds, id],
      };
    });
  };

  const toggleSadaqahDay = (day: number) => {
    audioEngine.playSoftUiTap(false);
    onUpdateRamadanState((prev) => {
      const has = (prev.sadaqahDays || []).includes(day);
      const next = has
        ? prev.sadaqahDays.filter((d) => d !== day)
        : [...prev.sadaqahDays, day].sort((a, b) => a - b);
      return { ...prev, sadaqahDays: next };
    });
  };

  const handleCopyImsakiyah = () => {
    const header = `${L('إمساكية رمضان (30 يوماً)', 'Imsakiyah Ramadan (30 jours)', 'Ramadan 30-Day Imsakiyah')} — ${location.cityAr}\n`;
    const lines = imsakiyahRows.map(
      (r) =>
        `${L('يوم', 'J', 'D')}${r.day} (${r.dateIso}): ${L('إمساك', 'Imsak', 'Imsak')} ${r.imsakTime} | ${L('فجر', 'Fajr', 'Fajr')} ${r.fajrTime} | ${L('مغرب', 'Maghrib', 'Maghrib')} ${r.maghribTime} | ${r.fastingDurationLabel}`
    );
    copyText(header + lines.join('\n'), 'imsakiyah');
  };

  const handleDownloadImsakiyahCsv = () => {
    if (!imsakiyahRows.length) return;
    audioEngine.playSoftUiTap(false);
    const csv = generateImsakiyahCsv(imsakiyahRows, location.cityAr);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mishkah-imsakiyah-${ramadanState.imsakiyahStartDateIso || 'ramadan'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadImsakiyahIcs = () => {
    if (!imsakiyahRows.length) return;
    audioEngine.playSoftUiTap(false);
    const ics = generateImsakiyahIcs(imsakiyahRows, location.cityAr);
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mishkah-imsakiyah-${ramadanState.imsakiyahStartDateIso || 'ramadan'}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadImsakiyahPoster = () => {
    if (!imsakiyahRows.length) return;
    audioEngine.playSoftUiTap(false);
    const dataUrl = renderImsakiyahPosterDataUrl(
      imsakiyahRows,
      location.cityAr,
      ramadanState.themePreset
    );
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `mishkah-imsakiyah-poster-${ramadanState.imsakiyahStartDateIso || 'ramadan'}.png`;
    a.click();
  };

  const handleDownloadCard = () => {
    if (!cardPreviewUrl) return;
    audioEngine.playSoftUiTap(false);
    const a = document.createElement('a');
    a.href = cardPreviewUrl;
    a.download = `mishkah-ramadan-card-${cardTemplateId}.png`;
    a.click();
  };

  const handleShareCard = async () => {
    if (!cardPreviewUrl) return;
    try {
      const blob = await (await fetch(cardPreviewUrl)).blob();
      const file = new File([blob], 'mishkah-ramadan-card.png', { type: 'image/png' });
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: 'بطاقة تهنئة رمضانية — مِشكاة',
          text: cardGreeting,
        });
        return;
      }
    } catch {
      // fall back to download
    }
    handleDownloadCard();
  };

  const zakatTotal = computeZakatFitrTotal(
    ramadanState.zakatFitr.membersCount,
    ramadanState.zakatFitr.unitAmount
  );

  const pagesPerPrayer = Math.round(((604 * ramadanState.khatmah.targetCount) / 30) / 5);
  const khatmahPacing = useMemo(
    () => computeKhatmahPacingPlan(ramadanState.khatmah, selectedDay),
    [ramadanState.khatmah, selectedDay]
  );
  const khatmahPct = Math.round((stats.completedJuzCount / 30) * 100);
  const qadrCycle = ramadanState.qadrCounterTotal % ramadanState.qadrCounterTarget;
  const qadrProgressPct = Math.round(
    (qadrCycle / Math.max(1, ramadanState.qadrCounterTarget)) * 100
  );

  const cardSurface = isLight
    ? 'bg-white/75 border-amber-600/20 text-slate-900'
    : 'bg-white/[0.04] border-white/10 text-white';
  const mutedText = isLight ? 'text-slate-600' : 'text-white/65';
  const accentText = isLight ? 'text-amber-800' : 'text-amber-300';
  const inputCls = isLight
    ? 'bg-white/90 border-slate-300 text-slate-900'
    : 'bg-slate-950/75 border-white/15 text-white';

  const TABS: Array<{ id: RamadanHubTab; label: string; Icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'today', label: L('اليوم والعبادة', 'Aujourd’hui', 'Today'), Icon: Sun },
    { id: 'imsakiyah', label: L('الإمساكية 30 يوم', 'Imsakiyah', 'Imsakiyah'), Icon: CalendarDays },
    { id: 'khatmah', label: L('الختمة الكبرى', 'Khatmah', 'Khatmah'), Icon: BookOpen },
    { id: 'taraweeh', label: L('التراويح والقيام', 'Tarawih', 'Taraweeh'), Icon: MoonStar },
    { id: 'qadr', label: L('العشر وليلة القدر', 'Al-Qadr', 'Laylatul Qadr'), Icon: Sparkles },
    { id: 'journal', label: L('اليوميات والماء والعائلة', 'Journal & Famille', 'Journal & Water'), Icon: PenLine },
    { id: 'analytics', label: L('التحليلات والنسخ', 'Analyses & Backup', 'Analytics'), Icon: BarChart3 },
    { id: 'duas', label: L('الأدعية والفقه', 'Duas & Fiqh', 'Duas & Fiqh'), Icon: ScrollText },
    { id: 'zakat', label: L('الزكاة والقضاء', 'Zakat & Qada', 'Zakat & Qada'), Icon: Coins },
    { id: 'eid', label: L('الصدقات والعيد وشوال', 'Sadaqah & Aïd', 'Eid & Shawwal'), Icon: Heart },
    { id: 'cards', label: L('البطاقات والأوسمة', 'Cartes & Badges', 'Cards & Badges'), Icon: ImageIcon },
  ];

  return (
    <div
      dir={dir}
      role="dialog"
      aria-modal="true"
      aria-label={L('استوديو نسخة رمضان الكبرى', 'Studio Édition Ramadan', 'Ramadan Mega Edition Studio')}
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center mishkah-modal-backdrop safe-modal-inset p-2 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <LiquidGlassSurface
        radiusPx={28}
        layerOrder={3}
        className="w-full max-w-5xl mobile-sheet-frame flex flex-col overflow-hidden border ramadan-gold-border shadow-2xl"
      >
        {/* Top Shimmer */}
        <div className="ramadan-shimmer-bar h-[2px] w-full shrink-0" />

        {/* Header */}
        <div
          className={`px-4 sm:px-6 py-3.5 border-b flex items-center justify-between gap-3 shrink-0 ${
            isLight ? 'border-amber-600/15 bg-amber-50/70' : 'border-white/10 bg-slate-950/55'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-400/30 to-yellow-600/20 border border-amber-300/45 flex items-center justify-center shrink-0">
              <MoonStar className={`w-5 h-5 ${accentText}`} />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-black truncate">
                  {L('استوديو نسخة رمضان الكبرى', 'Studio Édition Ramadan', 'Ramadan Mega Studio')}
                </h2>
                {isAdminPreviewOnly && (
                  <span className="px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/40 text-[10px] font-bold text-rose-200">
                    {L('معاينة المدير فقط', 'Aperçu Admin', 'Admin Preview')}
                  </span>
                )}
              </div>
              <p className={`text-[11px] font-medium truncate ${mutedText}`}>
                {L(
                  `${stats.daysFasted} يوم صيام • ${stats.completedJuzCount}/30 جزء • ${stats.totalTaraweehRakahs} ركعة • ${stats.totalChecklistPoints} نقطة`,
                  `${stats.daysFasted} j jeûnés • ${stats.completedJuzCount}/30 Juz • ${stats.totalTaraweehRakahs} rak’ahs • ${stats.totalChecklistPoints} pts`,
                  `${stats.daysFasted} fasts • ${stats.completedJuzCount}/30 Juz • ${stats.totalTaraweehRakahs} rak’ahs • ${stats.totalChecklistPoints} pts`
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={L('إغلاق', 'Fermer', 'Close')}
            className={`w-9 h-9 rounded-full flex items-center justify-center border transition shrink-0 ${
              isLight
                ? 'bg-white/80 hover:bg-white border-slate-300 text-slate-800'
                : 'bg-white/10 hover:bg-white/20 border-white/15 text-white'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 8-Tab Navigation Strip */}
        <div
          className={`px-3 sm:px-5 py-2.5 border-b overflow-x-auto flex items-center gap-1.5 shrink-0 ${
            isLight ? 'border-amber-600/15 bg-white/60' : 'border-white/10 bg-slate-950/35'
          }`}
        >
          {TABS.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  audioEngine.playSoftUiTap(false);
                  setActiveTab(id);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold whitespace-nowrap border transition shrink-0 ${
                  active
                    ? 'bg-gradient-to-r from-amber-500/30 to-yellow-400/20 border-amber-300/60 shadow'
                    : isLight
                      ? 'bg-transparent hover:bg-amber-500/10 border-transparent text-slate-700'
                      : 'bg-transparent hover:bg-white/10 border-transparent text-white/70'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto mobile-sheet-scroll mobile-sheet-bottom-pad py-4 space-y-4">
          {/* ============ TAB 1: TODAY & WORSHIP ============ */}
          {activeTab === 'today' && (
            <div className="space-y-4">
              {/* Top KPI Summary */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {[
                  { label: L('أيام الصيام', 'Jours jeûnés', 'Days Fasted'), val: `${stats.daysFasted}/30`, emoji: '🌙' },
                  { label: L('أجزاء الختمة', 'Juz complétés', 'Juz Read'), val: `${stats.completedJuzCount}/30`, emoji: '📖' },
                  { label: L('ركعات التراويح', 'Rak’ahs Tarawih', 'Taraweeh Rak’ahs'), val: String(stats.totalTaraweehRakahs), emoji: '🕌' },
                  { label: L('نقاط الهمة', 'Points dévotion', 'Worship Points'), val: String(stats.totalChecklistPoints), emoji: '⭐' },
                ].map((kpi) => (
                  <div key={kpi.label} className={`rounded-2xl p-3 border text-center ${cardSurface}`}>
                    <p className="text-lg">{kpi.emoji}</p>
                    <p className={`font-mono text-lg font-black ${accentText}`}>{kpi.val}</p>
                    <p className={`text-[10px] font-bold ${mutedText}`}>{kpi.label}</p>
                  </div>
                ))}
              </div>

              {/* Day Selector & 9-item Daily Checklist */}
              <div className={`rounded-2xl p-4 border space-y-3 ${cardSurface}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-black">
                    {L(
                      `جدول عبادة يوم ${formatLocalizedNumber(selectedDay, 'ar')} من رمضان`,
                      `Programme du Jour ${selectedDay}`,
                      `Day ${selectedDay} Worship Checklist`
                    )}
                  </h3>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSelectedDay((d) => Math.max(1, d - 1))}
                      className="p-1.5 rounded-lg border border-white/15 hover:bg-white/10"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <select
                      value={selectedDay}
                      onChange={(e) => setSelectedDay(Number(e.target.value))}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${inputCls}`}
                    >
                      {Array.from({ length: 30 }, (_, i) => i + 1).map((d) => (
                        <option key={d} value={d}>
                          {L(`اليوم ${d}`, `Jour ${d}`, `Day ${d}`)}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setSelectedDay((d) => Math.min(30, d + 1))}
                      className="p-1.5 rounded-lg border border-white/15 hover:bg-white/10"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {RAMADAN_DAILY_CHECKLIST_ITEMS.map((item) => {
                    const checked = selectedDayLog.completedItems.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleDayChecklistItem(item.id)}
                        className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border text-start transition ${
                          checked
                            ? 'bg-emerald-500/20 border-emerald-400/45 text-emerald-100'
                            : isLight
                              ? 'bg-white/70 border-slate-200 hover:border-amber-400/50 text-slate-800'
                              : 'bg-white/[0.03] border-white/10 hover:border-amber-300/35 text-white/85'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-base shrink-0">{item.emoji}</span>
                          <span className={`text-xs font-bold truncate ${checked && isLight ? 'text-emerald-900' : ''}`}>
                            {L(item.labelAr, item.labelFr, item.labelEn)}
                          </span>
                        </div>
                        <span className="inline-flex items-center gap-1 shrink-0">
                          <span className="text-[10px] font-mono opacity-70">+{item.points}</span>
                          {checked ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                          ) : (
                            <span className="w-4 h-4 rounded-full border border-current opacity-35" />
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 30-Day Completion Heatmap */}
              <div className={`rounded-2xl p-4 border space-y-2.5 ${cardSurface}`}>
                <h3 className="text-sm font-black">
                  {L('خريطة التزام الشهر (30 يوماً)', 'Carte de constance (30 jours)', '30-Day Worship Heatmap')}
                </h3>
                <div className="grid grid-cols-6 sm:grid-cols-10 gap-1.5">
                  {Array.from({ length: 30 }, (_, i) => i + 1).map((day) => {
                    const count = ramadanState.dayLogs?.[day]?.completedItems?.length ?? 0;
                    const isSelected = day === selectedDay;
                    const intensityCls =
                      count === 0
                        ? isLight ? 'bg-slate-200/70' : 'bg-white/[0.05]'
                        : count <= 3
                          ? 'bg-amber-500/30 border-amber-400/40'
                          : count <= 6
                            ? 'bg-amber-400/55 border-amber-300/60'
                            : 'bg-emerald-500/55 border-emerald-300/70';
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => setSelectedDay(day)}
                        className={`rounded-xl py-2 px-1 border text-center transition ${intensityCls} ${
                          isSelected ? 'ring-2 ring-amber-300 scale-[1.03]' : 'border-white/10'
                        }`}
                      >
                        <p className="font-mono text-xs font-black">{day}</p>
                        <p className="text-[9px] opacity-80">{count}/9</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Ramadan Theme & Visual Effects Intensity */}
              <div className={`rounded-2xl p-4 border space-y-3 ${cardSurface}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-black">
                    {L('ثيم وتأثيرات رمضان البصرية', 'Thème & Effets Visuels Ramadan', 'Ramadan Theme & Effects')}
                  </h3>
                  <div className="flex items-center gap-1.5">
                    {(
                      [
                        ['full', L('كامل', 'Complet', 'Full')],
                        ['calm', L('هادئ', 'Calme', 'Calm')],
                        ['minimal', L('بسيط', 'Minimal', 'Minimal')],
                      ] as Array<[RamadanEffectsIntensity, string]>
                    ).map(([level, label]) => (
                      <button
                        key={level}
                        type="button"
                        onClick={() => {
                          audioEngine.playSoftUiTap(false);
                          onUpdateRamadanState((prev) => ({ ...prev, effectsIntensity: level }));
                        }}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
                          ramadanState.effectsIntensity === level
                            ? 'bg-amber-400/25 border-amber-300/60'
                            : 'border-white/15 opacity-70 hover:opacity-100'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {RAMADAN_THEME_PRESETS.map((preset) => {
                    const active = ramadanState.themePreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          audioEngine.playSoftUiTap(false);
                          onUpdateRamadanState((prev) => ({
                            ...prev,
                            themePreset: preset.id as RamadanThemePreset,
                          }));
                        }}
                        className={`p-3 rounded-2xl border text-start transition ${
                          active ? 'border-amber-300/75 ring-2 ring-amber-400/40' : 'border-white/10 hover:border-white/25'
                        }`}
                        style={{ backgroundColor: `${preset.swatchBg}cc` }}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span className="text-xs font-black text-white">
                            {L(preset.nameAr, preset.nameFr, preset.nameEn)}
                          </span>
                          <span className="flex items-center gap-1">
                            <span className="w-3 h-3 rounded-full" style={{ backgroundColor: preset.swatchPrimary }} />
                            <span className="w-3 h-3 rounded-full" style={{ backgroundColor: preset.swatchSecondary }} />
                          </span>
                        </div>
                        <p className="text-[10px] text-white/70 leading-relaxed">
                          {L(preset.descAr, preset.descFr, preset.descEn)}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {/* Golden Pre-Iftar Moment Settings */}
                <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`font-bold ${mutedText}`}>
                      {L('تنبيه الساعة الذهبية قبل الإفطار:', 'Alerte pré-Iftar:', 'Pre-Iftar Alert:')}
                    </span>
                    {([5, 10, 15, 30] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          audioEngine.playSoftUiTap(false);
                          onUpdateRamadanState((prev) => ({ ...prev, preIftarAlertMinutes: m }));
                        }}
                        className={`px-2.5 py-1 rounded-full font-mono font-bold border transition ${
                          ramadanState.preIftarAlertMinutes === m
                            ? 'bg-amber-400/25 border-amber-300/60'
                            : 'border-white/15 opacity-70 hover:opacity-100'
                        }`}
                      >
                        -{m} {L('د', 'min', 'm')}
                      </button>
                    ))}
                  </div>
                  {onPreviewIftarMoment && (
                    <button
                      type="button"
                      onClick={() => {
                        audioEngine.playSoftUiTap(false);
                        onPreviewIftarMoment();
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/45 font-bold"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      {L('معاينة لحظة الإفطار', 'Aperçu Iftar', 'Preview Iftar Moment')}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ============ TAB 2: 30-DAY IMSAKIYAH ============ */}
          {activeTab === 'imsakiyah' && (
            <div className="space-y-3">
              <div className={`rounded-2xl p-4 border flex flex-wrap items-center justify-between gap-3 ${cardSurface}`}>
                <div>
                  <h3 className="text-sm font-black">
                    {L(
                      `إمساكية 30 يوماً الفلكية — ${location.cityAr}`,
                      `Imsakiyah Astronomique (30 jours) — ${location.cityAr}`,
                      `30-Day Astronomical Imsakiyah — ${location.cityAr}`
                    )}
                  </h3>
                  <p className={`text-[11px] ${mutedText}`}>
                    {L(
                      `وقت الإمساك قبل الفجر بـ ${ramadanState.imsakOffsetMinutes} دقائق • الليالي الوترية مميّزة بالذهبي`,
                      `Imsak ${ramadanState.imsakOffsetMinutes} min avant Fajr • Nuits impaires surlignées`,
                      `Imsak set ${ramadanState.imsakOffsetMinutes} min before Fajr • Odd nights highlighted`
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <label className="flex items-center gap-1.5">
                    <span className={mutedText}>{L('بداية الشهر:', 'Début:', 'Start:')}</span>
                    <input
                      type="date"
                      value={ramadanState.imsakiyahStartDateIso}
                      onChange={(e) =>
                        onUpdateRamadanState((prev) => ({
                          ...prev,
                          imsakiyahStartDateIso: e.target.value,
                        }))
                      }
                      className={`rounded-lg border px-2 py-1 text-xs font-mono ${inputCls}`}
                    />
                  </label>
                  <select
                    value={ramadanState.imsakOffsetMinutes}
                    onChange={(e) =>
                      onUpdateRamadanState((prev) => ({
                        ...prev,
                        imsakOffsetMinutes: Number(e.target.value),
                      }))
                    }
                    className={`rounded-lg border px-2 py-1 text-xs font-bold ${inputCls}`}
                  >
                    {[5, 10, 15, 20].map((m) => (
                      <option key={m} value={m}>
                        -{m} {L('د', 'min', 'min')}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleCopyImsakiyah}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-xs font-bold"
                  >
                    {copiedKey === 'imsakiyah' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedKey === 'imsakiyah'
                      ? L('تم النسخ', 'Copié', 'Copied')
                      : L('نسخ', 'Copier', 'Copy')}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadImsakiyahCsv}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold"
                  >
                    <Download className="w-3.5 h-3.5" />
                    CSV
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadImsakiyahIcs}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-xs font-bold"
                  >
                    <CalendarDays className="w-3.5 h-3.5" />
                    {L('تقويم .ics', 'Calendrier .ics', 'Calendar .ics')}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadImsakiyahPoster}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-gradient-to-r from-amber-500/30 to-yellow-400/25 hover:brightness-110 border border-amber-300/50 text-xs font-bold"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    {L('ملصق HD', 'Affiche PNG', 'HD Poster')}
                  </button>
                </div>
              </div>

              <div className={`rounded-2xl border overflow-x-auto ${cardSurface}`}>
                <table className="w-full text-[11px] sm:text-xs text-center whitespace-nowrap">
                  <thead className={isLight ? 'bg-amber-100/70' : 'bg-slate-950/65'}>
                    <tr className="font-black">
                      <th className="py-2.5 px-2">{L('اليوم', 'Jour', 'Day')}</th>
                      <th className="py-2.5 px-2">{L('التاريخ', 'Date', 'Date')}</th>
                      <th className="py-2.5 px-2 text-amber-400">{L('الإمساك', 'Imsak', 'Imsak')}</th>
                      <th className="py-2.5 px-2">{L('الفجر', 'Fajr', 'Fajr')}</th>
                      <th className="py-2.5 px-2 hidden sm:table-cell">{L('الشروق', 'Lever', 'Sunrise')}</th>
                      <th className="py-2.5 px-2 hidden md:table-cell">{L('الظهر', 'Dhuhr', 'Dhuhr')}</th>
                      <th className="py-2.5 px-2 hidden md:table-cell">{L('العصر', 'Asr', 'Asr')}</th>
                      <th className="py-2.5 px-2 text-emerald-400">{L('المغرب / الإفطار', 'Iftar', 'Iftar')}</th>
                      <th className="py-2.5 px-2">{L('العشاء', 'Isha', 'Isha')}</th>
                      <th className="py-2.5 px-2">{L('مدة الصيام', 'Durée', 'Duration')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {imsakiyahRows.map((row) => (
                      <tr
                        key={row.day}
                        className={`border-t ${
                          isLight ? 'border-slate-200/70' : 'border-white/5'
                        } ${
                          row.isOddLastTen
                            ? isLight
                              ? 'bg-amber-100/60 font-bold'
                              : 'bg-amber-400/10 font-bold'
                            : ''
                        }`}
                      >
                        <td className="py-2 px-2 font-mono font-black">
                          {row.day} {row.isOddLastTen ? '✨' : ''}
                        </td>
                        <td className={`py-2 px-2 ${mutedText}`}>{row.weekdayLabel}</td>
                        <td className="py-2 px-2 font-mono font-bold text-amber-400">{row.imsakTime}</td>
                        <td className="py-2 px-2 font-mono">{row.fajrTime}</td>
                        <td className="py-2 px-2 font-mono hidden sm:table-cell opacity-75">{row.sunriseTime}</td>
                        <td className="py-2 px-2 font-mono hidden md:table-cell opacity-75">{row.dhuhrTime}</td>
                        <td className="py-2 px-2 font-mono hidden md:table-cell opacity-75">{row.asrTime}</td>
                        <td className="py-2 px-2 font-mono font-black text-emerald-400">{row.maghribTime}</td>
                        <td className="py-2 px-2 font-mono">{row.ishaTime}</td>
                        <td className="py-2 px-2 font-mono opacity-85">{row.fastingDurationLabel}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ============ TAB 3: KHATMAH PLANNER (30 JUZ) ============ */}
          {activeTab === 'khatmah' && (
            <div className="space-y-4">
              <div className={`rounded-2xl p-4 border space-y-3 ${cardSurface}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-black">
                      {L('مخطط الختمة الرمضانية الكبرى', 'Planificateur de Khatmah', 'Grand Ramadan Khatmah Planner')}
                    </h3>
                    <p className={`text-xs ${mutedText}`}>
                      {L(
                        `الهدف: ${ramadanState.khatmah.targetCount} ختمة • المطلوب يومياً: ${pagesPerPrayer} صفحات بعد كل صلاة مكتوبة`,
                        `Objectif : ${ramadanState.khatmah.targetCount} Khatmah • ~${pagesPerPrayer} pages après chaque prière`,
                        `Goal: ${ramadanState.khatmah.targetCount}× Khatmah • ~${pagesPerPrayer} pages after each prayer`
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {([1, 2, 3] as const).map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => {
                          audioEngine.playSoftUiTap(false);
                          onUpdateRamadanState((prev) => ({
                            ...prev,
                            khatmah: { ...prev.khatmah, targetCount: cnt },
                          }));
                        }}
                        className={`px-3 py-1 rounded-full text-xs font-black border transition ${
                          ramadanState.khatmah.targetCount === cnt
                            ? 'bg-amber-400/25 border-amber-300/60'
                            : 'border-white/15 opacity-70 hover:opacity-100'
                        }`}
                      >
                        {cnt}×
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenQuran();
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-400/45 text-xs font-black"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      {L('فتح المصحف', 'Ouvrir Coran', 'Open Mushaf')}
                    </button>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs font-bold mb-1">
                    <span>{L('التقدم الإجمالي', 'Progression globale', 'Overall Progress')}</span>
                    <span className={`font-mono ${accentText}`}>{stats.completedJuzCount}/30 ({khatmahPct}%)</span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-500 via-yellow-300 to-emerald-400 transition-all duration-500"
                      style={{ width: `${khatmahPct}%` }}
                    />
                  </div>
                </div>

                {/* Adaptive Smart Pacing Card */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-center">
                  <div className={`rounded-xl p-2.5 border ${isLight ? 'bg-amber-50/75 border-amber-500/20' : 'bg-slate-950/45 border-white/10'}`}>
                    <p className={`text-[10px] font-bold ${mutedText}`}>{L('المطلوب يومياً الآن', 'Pages / jour', 'Needed / Day')}</p>
                    <p className={`font-mono text-base font-black ${accentText}`}>{khatmahPacing.pagesPerDayNeeded}</p>
                  </div>
                  <div className={`rounded-xl p-2.5 border ${isLight ? 'bg-amber-50/75 border-amber-500/20' : 'bg-slate-950/45 border-white/10'}`}>
                    <p className={`text-[10px] font-bold ${mutedText}`}>{L('بعد كل صلاة', 'Par prière', 'Per Prayer')}</p>
                    <p className="font-mono text-base font-black text-emerald-400">{khatmahPacing.pagesPerPrayerNeeded}</p>
                  </div>
                  <div className={`rounded-xl p-2.5 border ${isLight ? 'bg-amber-50/75 border-amber-500/20' : 'bg-slate-950/45 border-white/10'}`}>
                    <p className={`text-[10px] font-bold ${mutedText}`}>{L('حالة الوتيرة', 'Statut', 'Pace Status')}</p>
                    <p
                      className={`text-xs font-black mt-0.5 ${
                        khatmahPacing.status === 'ahead'
                          ? 'text-emerald-400'
                          : khatmahPacing.status === 'behind'
                            ? 'text-rose-400'
                            : 'text-amber-300'
                      }`}
                    >
                      {khatmahPacing.status === 'ahead'
                        ? L(`متقدم +${khatmahPacing.deltaPages} ص`, `En avance +${khatmahPacing.deltaPages}`, `Ahead +${khatmahPacing.deltaPages}`)
                        : khatmahPacing.status === 'behind'
                          ? L(`متأخر ${khatmahPacing.deltaPages} ص`, `En retard ${khatmahPacing.deltaPages}`, `Behind ${khatmahPacing.deltaPages}`)
                          : L('على المسار ✓', 'À jour ✓', 'On Track ✓')}
                    </p>
                  </div>
                  <div className={`rounded-xl p-2.5 border ${isLight ? 'bg-amber-50/75 border-amber-500/20' : 'bg-slate-950/45 border-white/10'}`}>
                    <p className={`text-[10px] font-bold ${mutedText}`}>{L('توقّع الختم', 'Fin estimée', 'Est. Finish')}</p>
                    <p className="font-mono text-sm font-black">
                      {L(`يوم ${khatmahPacing.projectedCompletionDay}`, `J${khatmahPacing.projectedCompletionDay}`, `Day ${khatmahPacing.projectedCompletionDay}`)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
                {RAMADAN_JUZ_LIST.map((j) => {
                  const done = ramadanState.khatmah.completedJuz.includes(j.juz);
                  return (
                    <button
                      key={j.juz}
                      type="button"
                      onClick={() => toggleJuz(j.juz)}
                      className={`p-2.5 rounded-2xl border text-start transition ${
                        done
                          ? 'bg-emerald-500/22 border-emerald-400/50'
                          : cardSurface
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <span className="font-mono text-xs font-black">
                          {L(`جزء ${j.juz}`, `Juz ${j.juz}`, `Juz ${j.juz}`)}
                        </span>
                        {done && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
                      </div>
                      <p className="text-xs font-bold truncate">{j.nameAr}</p>
                      <p className={`text-[10px] truncate ${mutedText}`}>
                        {isAr ? j.startSurahAr : j.startSurahEn} • {L(`ص ${j.startPage}`, `p.${j.startPage}`, `p.${j.startPage}`)}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ============ TAB 4: TARAWEH & QIYAM TRACKER ============ */}
          {activeTab === 'taraweeh' && (
            <div className="space-y-4">
              <div className={`rounded-2xl p-4 border space-y-4 ${cardSurface}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-black">
                      {L(
                        `متتبع التراويح والقيام — الليلة ${selectedDay}`,
                        `Suivi Tarawih & Qiyam — Nuit ${selectedDay}`,
                        `Taraweeh & Qiyam Tracker — Night ${selectedDay}`
                      )}
                    </h3>
                    <p className={`text-xs ${mutedText}`}>
                      {L(
                        `إجمالي الشهر: ${stats.totalTaraweehRakahs} ركعة في ${stats.taraweehNights} ليلة`,
                        `Total du mois : ${stats.totalTaraweehRakahs} rak’ahs sur ${stats.taraweehNights} nuits`,
                        `Monthly total: ${stats.totalTaraweehRakahs} rak’ahs across ${stats.taraweehNights} nights`
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className={`text-[11px] font-bold ${mutedText}`}>{L('الهدف:', 'Cible:', 'Target:')}</span>
                    {([8, 11, 20] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => {
                          audioEngine.playSoftUiTap(false);
                          onUpdateRamadanState((prev) => ({ ...prev, taraweehTarget: t }));
                        }}
                        className={`px-2.5 py-1 rounded-full text-xs font-mono font-bold border ${
                          ramadanState.taraweehTarget === t
                            ? 'bg-amber-400/25 border-amber-300/60'
                            : 'border-white/15 opacity-70'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Live Interactive Rak'ah Counter */}
                <div className="flex flex-col items-center justify-center py-4 gap-3 rounded-2xl bg-slate-950/35 border border-amber-300/20">
                  <p className={`text-xs font-bold ${mutedText}`}>
                    {L('اضغط لإضافة ركعتين (تسليمة واحدة)', 'Touchez pour ajouter 2 rak’ahs', 'Tap to add 2 rak’ahs')}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      updateDayPrayerLog({
                        taraweehRakahs: Math.min(40, selectedDayLog.taraweehRakahs + 2),
                      })
                    }
                    className="w-32 h-32 rounded-full bg-gradient-to-br from-amber-400/30 via-yellow-500/20 to-amber-600/30 border-2 border-amber-300/65 flex flex-col items-center justify-center shadow-xl active:scale-95 transition"
                  >
                    <span className="font-mono text-4xl font-black tabular-nums">
                      {selectedDayLog.taraweehRakahs}
                    </span>
                    <span className="text-[11px] font-bold opacity-80">
                      / {ramadanState.taraweehTarget} {L('ركعة', 'rak’ahs', 'rak’ahs')}
                    </span>
                  </button>

                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        updateDayPrayerLog({
                          taraweehRakahs: Math.max(0, selectedDayLog.taraweehRakahs - 2),
                        })
                      }
                      className="px-3 py-1.5 rounded-full border border-white/15 text-xs font-bold hover:bg-white/10"
                    >
                      -2
                    </button>
                    <button
                      type="button"
                      onClick={() => updateDayPrayerLog({ taraweehRakahs: ramadanState.taraweehTarget })}
                      className="px-3 py-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-xs font-bold"
                    >
                      {L(`إتمام ${ramadanState.taraweehTarget}`, `Compléter ${ramadanState.taraweehTarget}`, `Complete ${ramadanState.taraweehTarget}`)}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateDayPrayerLog({ taraweehAtMosque: !selectedDayLog.taraweehAtMosque })
                      }
                      className="px-3 py-1.5 rounded-full bg-amber-400/15 border border-amber-300/35 text-xs font-bold"
                    >
                      {selectedDayLog.taraweehAtMosque
                        ? L('🕌 في المسجد', '🕌 Mosquée', '🕌 At Mosque')
                        : L('🏠 في البيت', '🏠 Maison', '🏠 At Home')}
                    </button>
                    <button
                      type="button"
                      onClick={() => updateDayPrayerLog({ taraweehRakahs: 0 })}
                      className="p-1.5 rounded-full border border-white/15 hover:bg-rose-500/20"
                      aria-label={L('تصفير', 'Réinitialiser', 'Reset')}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* 30-Night Mini Grid */}
              <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
                {Array.from({ length: 30 }, (_, i) => i + 1).map((night) => {
                  const rakahs = ramadanState.dayLogs?.[night]?.taraweehRakahs ?? 0;
                  return (
                    <button
                      key={night}
                      type="button"
                      onClick={() => setSelectedDay(night)}
                      className={`rounded-xl py-2 border text-center transition ${
                        rakahs > 0
                          ? 'bg-amber-400/25 border-amber-300/50'
                          : cardSurface
                      } ${night === selectedDay ? 'ring-2 ring-amber-300' : ''}`}
                    >
                      <p className="text-[10px] opacity-75">{L(`ل${night}`, `N${night}`, `N${night}`)}</p>
                      <p className="font-mono text-xs font-black">{rakahs}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ============ TAB 5: LAST 10 NIGHTS & LAYLATUL QADR ============ */}
          {activeTab === 'qadr' && (
            <div className="space-y-4">
              {/* Odd Nights Spotlight */}
              <div className={`rounded-2xl p-4 border space-y-3 ${cardSurface}`}>
                <h3 className="text-sm font-black flex items-center gap-2">
                  <Sparkles className={`w-4 h-4 ${accentText}`} />
                  {L('الليالي الوترية في العشر الأواخر', 'Les Nuits Impaires (Al-Qadr)', 'Last 10 Odd Nights Spotlight')}
                </h3>
                <div className="grid grid-cols-5 gap-2">
                  {[21, 23, 25, 27, 29].map((night) => {
                    const done = ramadanState.qadrOddNightsDone.includes(night);
                    return (
                      <button
                        key={night}
                        type="button"
                        onClick={() => toggleOddNight(night)}
                        className={`rounded-2xl p-3 border text-center transition ${
                          done
                            ? 'bg-gradient-to-b from-violet-500/35 to-amber-400/25 border-amber-300/60 shadow-lg'
                            : isLight
                              ? 'bg-white/70 border-slate-200'
                              : 'bg-white/[0.04] border-white/10'
                        }`}
                      >
                        <p className="text-lg">{night === 27 ? '👑' : done ? '✨' : '🌙'}</p>
                        <p className="font-mono text-sm font-black">{night}</p>
                        <p className="text-[10px] opacity-75">
                          {done ? L('أُحييت', 'Faite', 'Done') : L('اضغط', 'Noter', 'Log')}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Interactive Laylatul Qadr Dua Counter */}
              <div className={`rounded-2xl p-5 border text-center space-y-3 ${cardSurface}`}>
                <p className="font-quran text-xl sm:text-2xl font-bold leading-relaxed">
                  «اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي»
                </p>
                <div className="flex items-center justify-center gap-1.5">
                  {([33, 100, 300, 1000] as const).map((tgt) => (
                    <button
                      key={tgt}
                      type="button"
                      onClick={() =>
                        onUpdateRamadanState((prev) => ({ ...prev, qadrCounterTarget: tgt }))
                      }
                      className={`px-2.5 py-1 rounded-full text-xs font-mono font-bold border ${
                        ramadanState.qadrCounterTarget === tgt
                          ? 'bg-violet-500/30 border-amber-300/55'
                          : 'border-white/15 opacity-70'
                      }`}
                    >
                      {tgt}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playSoftUiTap(false);
                    onUpdateRamadanState((prev) => ({
                      ...prev,
                      qadrCounterTotal: prev.qadrCounterTotal + 1,
                    }));
                  }}
                  className="mx-auto w-36 h-36 rounded-full bg-gradient-to-br from-violet-500/30 via-indigo-500/25 to-amber-400/25 border-2 border-amber-300/60 flex flex-col items-center justify-center shadow-2xl active:scale-95 transition"
                >
                  <span className="font-mono text-4xl font-black tabular-nums">
                    {ramadanState.qadrCounterTotal}
                  </span>
                  <span className="text-[11px] font-bold opacity-80">
                    {L('اضغط للذكر', 'Touchez', 'Tap to recite')}
                  </span>
                </button>
                <div className="max-w-xs mx-auto h-1.5 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-violet-400 to-amber-300 transition-all"
                    style={{ width: `${qadrProgressPct}%` }}
                  />
                </div>
              </div>

              {/* 6-Stage Night Blueprint */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {LAYLATUL_QADR_SCHEDULE.map((st) => (
                  <div key={st.id} className={`rounded-2xl p-3.5 border space-y-1 ${cardSurface}`}>
                    <span className={`text-[10px] font-black uppercase ${accentText}`}>
                      {isAr ? st.timeAr : st.timeEn}
                    </span>
                    <h4 className="text-xs font-black">{L(st.titleAr, st.titleFr, st.titleEn)}</h4>
                    <p className={`text-[11px] leading-relaxed ${mutedText}`}>
                      {L(st.actionAr, st.actionFr, st.actionEn)}
                    </p>
                  </div>
                ))}
              </div>

              {/* Last 10 Checklist */}
              <div className={`rounded-2xl p-4 border space-y-2 ${cardSurface}`}>
                <h4 className="text-xs font-black">
                  {L('سنن وعبادات العشر الأواخر', 'Actions des 10 dernières nuits', 'Last 10 Nights Checklist')}
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {LAST_TEN_CHECKLIST.map((item) => {
                    const done = ramadanState.lastTenChecklistDone.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          audioEngine.playSoftUiTap(false);
                          onUpdateRamadanState((prev) => ({
                            ...prev,
                            lastTenChecklistDone: done
                              ? prev.lastTenChecklistDone.filter((x) => x !== item.id)
                              : [...prev.lastTenChecklistDone, item.id],
                          }));
                        }}
                        className={`flex items-center justify-between px-3 py-2 rounded-xl border text-xs font-bold ${
                          done ? 'bg-emerald-500/20 border-emerald-400/45' : 'border-white/10'
                        }`}
                      >
                        <span>{L(item.labelAr, item.labelFr, item.labelEn)}</span>
                        {done && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ============ TAB 6: 30 DUAS, ESSENTIAL & FIQH ============ */}
          {activeTab === 'duas' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {(
                    [
                      ['daily', L('أدعية الأيام الـ30', '30 Duas', '30 Daily Duas')],
                      ['essential', L('المأثورة (إفطار/سحور/قدر)', 'Essentiels', 'Essential Duas')],
                      ['fiqh', L('فقه وسنن الصيام', 'Fiqh & Sunnah', 'Fiqh & Sunnah')],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setDuaSubView(id)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold border ${
                        duaSubView === id
                          ? 'bg-amber-400/25 border-amber-300/60'
                          : 'border-white/15 opacity-75'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {duaSubView === 'daily' && (
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute top-1/2 -translate-y-1/2 start-2.5 opacity-55" />
                    <input
                      type="text"
                      value={duaSearch}
                      onChange={(e) => setDuaSearch(e.target.value)}
                      placeholder={L('بحث برقم اليوم أو الموضوع...', 'Rechercher...', 'Search day or topic...')}
                      className={`rounded-full border ps-8 pe-3 py-1.5 text-xs ${inputCls}`}
                    />
                  </div>
                )}
              </div>

              {duaSubView === 'daily' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {filteredDailyDuas.map((dua) => {
                    const key = `d-${dua.day}`;
                    const fav = ramadanState.favDuaIds.includes(key);
                    return (
                      <div key={key} className={`rounded-2xl p-3.5 border space-y-2 ${cardSurface}`}>
                        <div className="flex items-center justify-between gap-2">
                          <span className={`text-xs font-black ${accentText}`}>
                            {L(`اليوم ${dua.day} — ${dua.themeAr}`, `Jour ${dua.day} — ${dua.themeEn}`, `Day ${dua.day} — ${dua.themeEn}`)}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => toggleFavDua(key)}
                              className="p-1.5 rounded-lg hover:bg-white/10"
                              aria-label="Favorite"
                            >
                              <Heart className={`w-3.5 h-3.5 ${fav ? 'fill-rose-400 text-rose-400' : 'opacity-60'}`} />
                            </button>
                            <button
                              type="button"
                              onClick={() => copyText(dua.arabic, key)}
                              className="p-1.5 rounded-lg hover:bg-white/10"
                              aria-label="Copy"
                            >
                              {copiedKey === key ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 opacity-60" />}
                            </button>
                          </div>
                        </div>
                        <p className="font-quran text-base leading-relaxed">{dua.arabic}</p>
                        {!isAr && (
                          <p className={`text-[11px] leading-relaxed ${mutedText}`}>
                            {isFr ? dua.fr : dua.en}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {duaSubView === 'essential' && (
                <div className="space-y-2.5">
                  {RAMADAN_ESSENTIAL_DUAS.map((dua) => (
                    <div key={dua.id} className={`rounded-2xl p-4 border space-y-2 ${cardSurface}`}>
                      <div className="flex items-center justify-between gap-2">
                        <h4 className={`text-sm font-black ${accentText}`}>
                          {L(dua.titleAr, dua.titleFr, dua.titleEn)}
                        </h4>
                        <button
                          type="button"
                          onClick={() => copyText(dua.arabic, dua.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-white/15 text-[11px] font-bold hover:bg-white/10"
                        >
                          {copiedKey === dua.id ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                          {L('نسخ', 'Copier', 'Copy')}
                        </button>
                      </div>
                      <p className="font-quran text-xl leading-loose">{dua.arabic}</p>
                      <p className={`text-xs ${mutedText}`}>{isFr ? dua.fr : dua.en}</p>
                      <p className="text-[10px] opacity-60">{dua.sourceAr}</p>
                    </div>
                  ))}
                </div>
              )}

              {duaSubView === 'fiqh' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {RAMADAN_FIQH_SUNNAH_CARDS.map((card) => (
                    <div key={card.id} className={`rounded-2xl p-4 border space-y-1.5 ${cardSurface}`}>
                      <h4 className="text-sm font-black flex items-center gap-2">
                        <span>{card.emoji}</span>
                        <span>{L(card.titleAr, card.titleFr, card.titleEn)}</span>
                      </h4>
                      <p className={`text-xs leading-relaxed ${mutedText}`}>
                        {L(card.bodyAr, card.bodyFr, card.bodyEn)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ============ TAB 7: ZAKAT AL-FITR, QADA & SADAQAH ============ */}
          {activeTab === 'zakat' && (
            <div className="space-y-4">
              {/* Zakat al-Fitr Calculator */}
              <div className={`rounded-2xl p-4 border space-y-3.5 ${cardSurface}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-black">
                    {L('حاسبة زكاة الفطر للعائلة', 'Calculateur Zakat Al-Fitr', 'Zakat al-Fitr Family Calculator')}
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateRamadanState((prev) => ({
                        ...prev,
                        zakatFitr: { ...prev.zakatFitr, paid: !prev.zakatFitr.paid },
                      }))
                    }
                    className={`px-3 py-1 rounded-full text-xs font-bold border ${
                      ramadanState.zakatFitr.paid
                        ? 'bg-emerald-500/25 border-emerald-400/50 text-emerald-200'
                        : 'border-white/15 opacity-80'
                    }`}
                  >
                    {ramadanState.zakatFitr.paid
                      ? L('✓ تم الإخراج', '✓ Payée', '✓ Paid')
                      : L('تحديد كمُخرَجة', 'Marquer payée', 'Mark Paid')}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <label className="space-y-1">
                    <span className={mutedText}>{L('عدد أفراد الأسرة', 'Nombre de personnes', 'Family Members')}</span>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={ramadanState.zakatFitr.membersCount}
                      onChange={(e) =>
                        onUpdateRamadanState((prev) => ({
                          ...prev,
                          zakatFitr: {
                            ...prev.zakatFitr,
                            membersCount: Math.max(1, Math.min(50, Number(e.target.value) || 1)),
                          },
                        }))
                      }
                      className={`w-full rounded-xl border px-3 py-2 font-mono ${inputCls}`}
                    />
                  </label>
                  <label className="space-y-1">
                    <span className={mutedText}>{L('العملة', 'Devise', 'Currency')}</span>
                    <select
                      value={ramadanState.zakatFitr.currencyCode}
                      onChange={(e) => {
                        const found = ZAKAT_FITR_CURRENCIES.find((c) => c.code === e.target.value);
                        onUpdateRamadanState((prev) => ({
                          ...prev,
                          zakatFitr: {
                            ...prev.zakatFitr,
                            currencyCode: e.target.value,
                            unitAmount: found?.defaultUnit ?? prev.zakatFitr.unitAmount,
                          },
                        }));
                      }}
                      className={`w-full rounded-xl border px-3 py-2 ${inputCls}`}
                    >
                      {ZAKAT_FITR_CURRENCIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {isAr ? c.labelAr : c.labelEn}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className={mutedText}>{L('قيمة الفرد الواحد (صاع)', 'Montant par personne', 'Amount per Person')}</span>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      value={ramadanState.zakatFitr.unitAmount}
                      onChange={(e) =>
                        onUpdateRamadanState((prev) => ({
                          ...prev,
                          zakatFitr: {
                            ...prev.zakatFitr,
                            unitAmount: Math.max(0, Number(e.target.value) || 0),
                          },
                        }))
                      }
                      className={`w-full rounded-xl border px-3 py-2 font-mono ${inputCls}`}
                    />
                  </label>
                </div>

                <div className="rounded-2xl p-3.5 bg-gradient-to-r from-amber-500/20 to-emerald-500/15 border border-amber-300/35 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold">
                    {L('الإجمالي المستحق لزكاة الفطر', 'Total Zakat Al-Fitr', 'Total Zakat al-Fitr Due')}
                  </span>
                  <span className="font-mono text-2xl font-black">
                    {zakatTotal} {ramadanState.zakatFitr.currencyCode}
                  </span>
                </div>
              </div>

              {/* Missed Fasts (Qada') & Fidyah Tracker */}
              <div className={`rounded-2xl p-4 border space-y-3 ${cardSurface}`}>
                <h3 className="text-sm font-black">
                  {L('متتبع أيام القضاء والفدية', 'Suivi des jours à rattraper (Qada)', 'Missed Fasts (Qada) & Fidyah')}
                </h3>
                <div className="grid grid-cols-3 gap-2.5 text-center text-xs">
                  {(
                    [
                      ['missedDays', L('أيام فاتت', 'Manqués', 'Missed')],
                      ['madeUpDays', L('تم قضاؤها', 'Rattrapés', 'Made Up')],
                      ['fidyahDays', L('أيام الفدية', 'Fidyah', 'Fidyah Days')],
                    ] as const
                  ).map(([field, label]) => (
                    <div key={field} className="rounded-2xl p-3 border border-white/10 space-y-2">
                      <p className={`font-bold ${mutedText}`}>{label}</p>
                      <p className="font-mono text-xl font-black">{ramadanState.missedFasts[field]}</p>
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateRamadanState((prev) => ({
                              ...prev,
                              missedFasts: {
                                ...prev.missedFasts,
                                [field]: Math.max(0, prev.missedFasts[field] - 1),
                              },
                            }))
                          }
                          className="p-1 rounded-lg border border-white/15 hover:bg-white/10"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateRamadanState((prev) => ({
                              ...prev,
                              missedFasts: {
                                ...prev.missedFasts,
                                [field]: Math.min(60, prev.missedFasts[field] + 1),
                              },
                            }))
                          }
                          className="p-1 rounded-lg border border-white/15 hover:bg-white/10"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                <p className={`text-xs font-bold ${accentText}`}>
                  {L(
                    `المتبقي للقضاء: ${Math.max(0, ramadanState.missedFasts.missedDays - ramadanState.missedFasts.madeUpDays)} يوم`,
                    `Restants à rattraper : ${Math.max(0, ramadanState.missedFasts.missedDays - ramadanState.missedFasts.madeUpDays)} jours`,
                    `Remaining to make up: ${Math.max(0, ramadanState.missedFasts.missedDays - ramadanState.missedFasts.madeUpDays)} days`
                  )}
                </p>
              </div>

              {/* 30-Day Sadaqah Tracker */}
              <div className={`rounded-2xl p-4 border space-y-2.5 ${cardSurface}`}>
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-black">
                    {L('سجل الصدقة اليومية (30 يوماً)', 'Journal de Sadaqah (30 jours)', '30-Day Charity Log')}
                  </h3>
                  <span className={`font-mono text-xs font-bold ${accentText}`}>
                    {stats.sadaqahDaysCount}/30
                  </span>
                </div>
                <div className="grid grid-cols-6 sm:grid-cols-10 gap-1.5">
                  {Array.from({ length: 30 }, (_, i) => i + 1).map((day) => {
                    const done = (ramadanState.sadaqahDays || []).includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => toggleSadaqahDay(day)}
                        className={`rounded-xl py-2 border text-xs font-mono font-bold transition ${
                          done
                            ? 'bg-emerald-500/30 border-emerald-400/55 text-emerald-100'
                            : 'border-white/10 opacity-70 hover:opacity-100'
                        }`}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ============ TAB 5.5: JOURNAL, HYDRATION & FAMILY ============ */}
          {activeTab === 'journal' && (
            <RamadanJournalAndHydrationPanel
              schedule={schedule}
              ramadanState={ramadanState}
              onUpdateRamadanState={onUpdateRamadanState}
              selectedDay={selectedDay}
              onSelectDay={setSelectedDay}
            />
          )}

          {/* ============ TAB 5.6: ANALYTICS, HEATMAP & BACKUP ============ */}
          {activeTab === 'analytics' && (
            <RamadanAnalyticsAndHeatmapPanel
              ramadanState={ramadanState}
              onUpdateRamadanState={onUpdateRamadanState}
              selectedDay={selectedDay}
              onSelectDay={setSelectedDay}
            />
          )}

          {/* ============ TAB 7.5: SADAQAH LEDGER, EID & SHAWWAL ============ */}
          {activeTab === 'eid' && (
            <RamadanEidAndSunnahPanel
              ramadanState={ramadanState}
              onUpdateRamadanState={onUpdateRamadanState}
              selectedDay={selectedDay}
            />
          )}

          {/* ============ TAB 8: GREETING CARDS & BADGES ============ */}
          {activeTab === 'cards' && (
            <div className="space-y-4">
              {/* Greeting Card Generator */}
              <div className={`rounded-2xl p-4 border grid grid-cols-1 lg:grid-cols-12 gap-4 ${cardSurface}`}>
                <div className="lg:col-span-6 space-y-3 text-xs">
                  <h3 className="text-sm font-black">
                    {L('مصمم بطاقات التهنئة الرمضانية', 'Créateur de Cartes Ramadan', 'Ramadan Greeting Card Studio')}
                  </h3>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {RAMADAN_CARD_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => setCardTemplateId(tpl.id)}
                        className={`p-2 rounded-xl border text-start transition ${
                          cardTemplateId === tpl.id
                            ? 'border-amber-300/75 ring-2 ring-amber-400/35'
                            : 'border-white/10 opacity-80'
                        }`}
                        style={{ backgroundColor: `${tpl.bgMid}cc` }}
                      >
                        <span className="font-bold text-white block truncate">
                          {L(tpl.nameAr, tpl.nameFr, tpl.nameEn)}
                        </span>
                      </button>
                    ))}
                  </div>

                  {/* Aspect Ratio Toggle: Square vs Story */}
                  <div className="flex items-center gap-2">
                    <span className={mutedText}>{L('المقاس:', 'Format:', 'Size:')}</span>
                    <button
                      type="button"
                      onClick={() => setCardAspect('square')}
                      className={`px-3 py-1 rounded-full border font-bold text-[11px] ${
                        cardAspect === 'square'
                          ? 'bg-amber-400/25 border-amber-300/60'
                          : 'border-white/15 opacity-70'
                      }`}
                    >
                      1:1 (1080×1080)
                    </button>
                    <button
                      type="button"
                      onClick={() => setCardAspect('story')}
                      className={`px-3 py-1 rounded-full border font-bold text-[11px] ${
                        cardAspect === 'story'
                          ? 'bg-amber-400/25 border-amber-300/60'
                          : 'border-white/15 opacity-70'
                      }`}
                    >
                      9:16 Story (1080×1920)
                    </button>
                  </div>

                  <label className="block space-y-1">
                    <span className={mutedText}>{L('عبارة التهنئة', 'Message', 'Greeting')}</span>
                    <select
                      value={cardGreeting}
                      onChange={(e) => setCardGreeting(e.target.value)}
                      className={`w-full rounded-xl border px-3 py-2 ${inputCls}`}
                    >
                      {RAMADAN_CARD_GREETINGS.map((g) => (
                        <option key={g} value={g}>{g}</option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className={mutedText}>{L('دعاء أو سطر إضافي', 'Sous-titre', 'Subtitle / Dua')}</span>
                    <input
                      type="text"
                      value={cardSubtitle}
                      onChange={(e) => setCardSubtitle(e.target.value)}
                      className={`w-full rounded-xl border px-3 py-2 ${inputCls}`}
                    />
                  </label>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className={mutedText}>{L('إلى (المستلم)', 'Destinataire', 'To')}</span>
                      <input
                        type="text"
                        value={cardRecipient}
                        onChange={(e) => setCardRecipient(e.target.value)}
                        placeholder={L('العائلة الكريمة...', 'Famille...', 'Dear family...')}
                        className={`w-full rounded-xl border px-3 py-2 ${inputCls}`}
                      />
                    </label>
                    <label className="space-y-1">
                      <span className={mutedText}>{L('من (المرسل)', 'Expéditeur', 'From')}</span>
                      <input
                        type="text"
                        value={cardSender}
                        onChange={(e) => setCardSender(e.target.value)}
                        placeholder={L('اسمك...', 'Votre nom...', 'Your name...')}
                        className={`w-full rounded-xl border px-3 py-2 ${inputCls}`}
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleDownloadCard}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-black"
                    >
                      <Download className="w-4 h-4" />
                      {cardAspect === 'story'
                        ? L('تحميل PNG (1080×1920)', 'Télécharger Story PNG', 'Download Story PNG')
                        : L('تحميل PNG (1080×1080)', 'Télécharger PNG', 'Download PNG')}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleShareCard()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 font-bold"
                    >
                      <Share2 className="w-4 h-4" />
                      {L('مشاركة البطاقة', 'Partager', 'Share')}
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-6 flex items-center justify-center">
                  {cardPreviewUrl ? (
                    <img
                      src={cardPreviewUrl}
                      alt={L('معاينة بطاقة رمضان', 'Aperçu carte Ramadan', 'Ramadan greeting card preview')}
                      className={`rounded-2xl border border-amber-300/35 shadow-2xl object-cover ${
                        cardAspect === 'story' ? 'w-[220px] aspect-[9/16]' : 'w-full max-w-[340px] aspect-square'
                      }`}
                    />
                  ) : (
                    <div className="w-full max-w-[340px] aspect-square rounded-2xl border border-white/10 flex items-center justify-center text-xs opacity-60">
                      {L('جاري تجهيز المعاينة...', 'Génération...', 'Rendering preview...')}
                    </div>
                  )}
                </div>
              </div>

              {/* 8 Ramadan Badges Showcase */}
              <div className={`rounded-2xl p-4 border space-y-3 ${cardSurface}`}>
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-black flex items-center gap-2">
                    <Award className={`w-4 h-4 ${accentText}`} />
                    {L('أوسمة وإنجازات رمضان', 'Badges de Ramadan', 'Ramadan Achievement Badges')}
                  </h3>
                  <span className={`font-mono text-xs font-bold ${accentText}`}>
                    {stats.unlockedBadgeIds.length}/{RAMADAN_BADGES.length}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {RAMADAN_BADGES.map((badge) => {
                    const unlocked = stats.unlockedBadgeIds.includes(badge.id);
                    return (
                      <div
                        key={badge.id}
                        className={`rounded-2xl p-3 border text-center space-y-1 transition ${
                          unlocked
                            ? 'bg-amber-400/18 border-amber-300/55 shadow'
                            : 'border-white/10 opacity-50 grayscale'
                        }`}
                      >
                        <p className="text-2xl">{badge.emoji}</p>
                        <p className="text-xs font-black">{L(badge.titleAr, badge.titleFr, badge.titleEn)}</p>
                        <p className={`text-[10px] ${mutedText}`}>
                          {L(badge.descAr, badge.descFr, badge.descEn)}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </LiquidGlassSurface>
    </div>
  );
});
