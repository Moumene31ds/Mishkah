'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Award,
  BookOpen,
  Coins,
  Eye,
  Flame,
  HandHeart,
  History,
  Plus,
  Scale,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import {
  calculateIslamicMirath,
  DEFAULT_MIRATH_INPUT,
  type MirathHeirsInput,
} from '@/lib/mirathEngine';
import {
  getLocalizedSeerahItem,
  SEERAH_TIMELINE,
  type SeerahEra,
} from '@/data/seerahTimeline';
import {
  DEFAULT_HABIT_PROFILE,
  DEFAULT_SADAQAH_LEDGER,
  getHabitLearningProfile,
  getHifzDeck,
  getKhatmahPlan,
  getRecentPrayerTrackerLogs,
  getRecentWorshipLogs,
  getSadaqahLedger,
  getTodayDateKey,
  inferGoldenSpiritualHour,
  saveSadaqahLedger,
  type DailyPrayerLogRecord,
  type FivePrayerKey,
  type HabitLearningProfile,
  type KhatmahPlanState,
  type SadaqahCategory,
  type SadaqahEntry,
  type SadaqahLedgerState,
  type StoredHifzCard,
  type WorshipDayLog,
} from '@/lib/offlineStore';
import { getLocalizedPrayerName } from '@/lib/prayerEngine';
import { generateSecureRandomId } from '@/lib/securityEngine';
import { audioEngine } from '@/lib/audioEngine';
import { formatLocalizedNumber, useI18n } from '@/lib/i18n';

export type InsightsLegacyTab = 'analytics' | 'seerah' | 'mirath' | 'sadaqah';

interface InsightsAndLegacyModalProps {
  open: boolean;
  initialTab?: InsightsLegacyTab;
  privacyBlurSensitive?: boolean;
  isDecoySession?: boolean;
  onClose: () => void;
  onOpenSurahInMushaf?: (surahId: number) => void;
}

const FIVE_PRAYERS: FivePrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

function buildLast84DateKeys(): string[] {
  const out: string[] = [];
  const base = new Date();
  for (let i = 83; i >= 0; i--) {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() - i, 12, 0, 0);
    out.push(
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`
    );
  }
  return out;
}

export const InsightsAndLegacyModal = React.memo(function InsightsAndLegacyModal({
  open,
  initialTab = 'analytics',
  privacyBlurSensitive = false,
  isDecoySession = false,
  onClose,
  onOpenSurahInMushaf,
}: InsightsAndLegacyModalProps) {
  const { locale } = useI18n();
  const isAr = locale === 'ar';
  const isFr = locale === 'fr';
  const L = useCallback(
    (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en),
    [isAr, isFr]
  );

  const [tab, setTab] = useState<InsightsLegacyTab>(initialTab);
  const [revealSensitive, setRevealSensitive] = useState(false);

  // Analytics state
  const [prayerLogs, setPrayerLogs] = useState<DailyPrayerLogRecord[]>([]);
  const [worshipLogs, setWorshipLogs] = useState<WorshipDayLog[]>([]);
  const [khatmah, setKhatmah] = useState<KhatmahPlanState | null>(null);
  const [hifzDeck, setHifzDeck] = useState<StoredHifzCard[]>([]);
  const [habitProfile, setHabitProfile] = useState<HabitLearningProfile>(DEFAULT_HABIT_PROFILE);

  // Seerah state
  const [seerahFilter, setSeerahFilter] = useState<'all' | SeerahEra>('all');

  // Mirath state
  const [mirathInput, setMirathInput] = useState<MirathHeirsInput>(DEFAULT_MIRATH_INPUT);

  // Sadaqah state
  const [sadaqah, setSadaqah] = useState<SadaqahLedgerState>(DEFAULT_SADAQAH_LEDGER);
  const [newAmount, setNewAmount] = useState<string>('10');
  const [newCategory, setNewCategory] = useState<SadaqahCategory>('water_food');
  const [isNonMonetary, setIsNonMonetary] = useState(false);
  const [newIntention, setNewIntention] = useState('');

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (!open) return;
    setRevealSensitive(false);
    void Promise.all([
      getRecentPrayerTrackerLogs(90),
      getRecentWorshipLogs(90),
      getKhatmahPlan(),
      getHifzDeck(),
      getHabitLearningProfile(),
      getSadaqahLedger(),
    ]).then(([pLogs, wLogs, kPlan, hDeck, hProf, sLedger]) => {
      setPrayerLogs(pLogs);
      setWorshipLogs(wLogs);
      setKhatmah(kPlan);
      setHifzDeck(hDeck);
      setHabitProfile(hProf);
      setSadaqah(sLedger);
    });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const [monthlyGoalDraft, setMonthlyGoalDraft] = useState<string>('');
  const hasOpenedRef = useRef(open);
  if (open) hasOpenedRef.current = true;

  // Compute 84-day heatmap & Istiqamah analytics
  const analyticsData = useMemo(() => {
    const dateKeys = buildLast84DateKeys();
    const pMap = new Map(prayerLogs.map((r) => [r.dateKey, r]));
    const wMap = new Map(worshipLogs.map((r) => [r.dateKey, r]));
    const qSet = new Set(khatmah?.completedLogDates || []);
    const sSet = new Set(sadaqah.entries.map((e) => e.dateKey));

    let totalPrayedCount = 0;
    let jamaahCount = 0;
    let totalTasbih = 0;
    let activeDays = 0;
    let loggedPrayerDaysIn84 = 0;
    const perPrayerCompleted: Record<FivePrayerKey, number> = {
      fajr: 0,
      dhuhr: 0,
      asr: 0,
      maghrib: 0,
      isha: 0,
    };

    const heatmap = dateKeys.map((dk) => {
      let score = 0;
      const pRow = pMap.get(dk);
      if (pRow) {
        let dayHasPrayer = false;
        for (const pk of FIVE_PRAYERS) {
          const st = pRow.prayers[pk];
          if (st !== 'none') {
            dayHasPrayer = true;
            totalPrayedCount += 1;
            perPrayerCompleted[pk] += 1;
            score += st === 'jamaah' ? 2 : 1.5;
            if (st === 'jamaah') jamaahCount += 1;
          }
        }
        if (dayHasPrayer) loggedPrayerDaysIn84 += 1;
      }
      const wRow = wMap.get(dk);
      if (wRow) {
        totalTasbih += wRow.tasbihTotal || 0;
        score += Math.min(3, (wRow.completedIds?.length || 0) * 0.7);
        if ((wRow.tasbihTotal || 0) >= 33) score += 1.5;
      }
      if (qSet.has(dk)) score += 2;
      if (sSet.has(dk)) score += 2;
      if (score > 0) activeDays += 1;

      const level: 0 | 1 | 2 | 3 | 4 =
        score <= 0 ? 0 : score < 3 ? 1 : score < 6 ? 2 : score < 9 ? 3 : 4;
      return { dateKey: dk, score, level };
    });

    const recent14 = heatmap.slice(-14);
    const avgRecentScore =
      recent14.reduce((acc, c) => acc + Math.min(10, c.score), 0) / 14;
    const istiqamahPct = Math.min(100, Math.round(avgRecentScore * 10));
    const jamaahPct =
      totalPrayedCount > 0 ? Math.round((jamaahCount / totalPrayedCount) * 100) : 0;
    const goldenHour = inferGoldenSpiritualHour(habitProfile);

    const badges = [
      {
        id: 'fajr-guardian',
        unlocked: perPrayerCompleted.fajr >= 3,
        emoji: '🌅',
        ar: 'حارس الفجر',
        fr: 'Gardien du Fajr',
        en: 'Fajr Guardian',
      },
      {
        id: 'quran-companion',
        unlocked: (khatmah?.completedPages || 0) >= 5 || qSet.size >= 2,
        emoji: '📖',
        ar: 'أهل القرآن',
        fr: 'Compagnon du Coran',
        en: 'Quran Companion',
      },
      {
        id: 'dhikr-crystal',
        unlocked: totalTasbih >= 100,
        emoji: '📿',
        ar: 'الذاكر لله',
        fr: 'Cœur en Dhikr',
        en: 'Devoted in Dhikr',
      },
      {
        id: 'hifz-scholar',
        unlocked: hifzDeck.length >= 1,
        emoji: '🧠',
        ar: 'حافظ الوحي',
        fr: 'Gardien du Hifz',
        en: 'Hifz Memorizer',
      },
      {
        id: 'generous-hand',
        unlocked: sadaqah.entries.length >= 1,
        emoji: '🌱',
        ar: 'يد العطاء',
        fr: 'Main Généreuse',
        en: 'Generous Hand',
      },
      {
        id: 'istiqamah-star',
        unlocked: activeDays >= 7,
        emoji: '⭐',
        ar: 'نجم الاستقامة',
        fr: 'Étoile de Constance',
        en: 'Istiqamah Star',
      },
    ];

    return {
      heatmap,
      istiqamahPct,
      jamaahPct,
      totalPrayedCount,
      totalTasbih,
      activeDays,
      perPrayerCompleted,
      loggedPrayerDays: Math.max(1, loggedPrayerDaysIn84),
      goldenHour,
      badges,
    };
  }, [prayerLogs, worshipLogs, khatmah, sadaqah.entries, habitProfile, hifzDeck]);

  const mirathResult = useMemo(
    () => calculateIslamicMirath(mirathInput, locale),
    [mirathInput, locale]
  );

  const currentMonthPrefix = getTodayDateKey().slice(0, 7); // YYYY-MM
  const monthlySadaqahTotal = useMemo(
    () =>
      sadaqah.entries
        .filter((e) => !e.isNonMonetary && e.dateKey.startsWith(currentMonthPrefix))
        .reduce((acc, e) => acc + (e.amount || 0), 0),
    [sadaqah.entries, currentMonthPrefix]
  );

  if (!open && !hasOpenedRef.current) return null;

  const shouldBlurMoney = isDecoySession || (privacyBlurSensitive && !revealSensitive);

  const handleAddSadaqah = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = isNonMonetary ? 0 : Math.max(0, Number(newAmount) || 0);
    if (!isNonMonetary && numeric <= 0) return;

    const entry: SadaqahEntry = {
      id: generateSecureRandomId('sdq', 6),
      dateKey: getTodayDateKey(),
      category: newCategory,
      amount: numeric,
      isNonMonetary,
      intentionNote:
        newIntention.trim() ||
        L('صدقة خالصة لوجه الله الكريم', 'Aumône sincère pour Allah', 'Sincere charity for Allah'),
      createdAt: Date.now(),
    };

    const next: SadaqahLedgerState = {
      ...sadaqah,
      entries: [entry, ...sadaqah.entries],
    };
    setSadaqah(next);
    await saveSadaqahLedger(next);
    setNewIntention('');
    audioEngine.playCrystalDroplet(5, true);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      hidden={!open}
      aria-hidden={!open}
      aria-label={L('لوحة البصيرة والسيرة والمواريث', 'Analyses, Sîrah & Héritage', 'Insights, Seerah & Mirath')}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className={`${open ? 'flex' : 'hidden'} fixed inset-0 z-40 items-end sm:items-center justify-center sm:p-5 mishkah-modal-backdrop`}
    >
      <div className="w-full sm:max-w-4xl mobile-sheet-frame flex flex-col mishkah-sheet-enter">
        <LiquidGlassSurface
          radiusPx={28}
          layerOrder={3}
          className="flex flex-col max-h-full min-h-0 overflow-hidden rounded-t-[28px] rounded-b-none sm:rounded-[32px]"
        >
          <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0">
            <span className="w-10 h-1 rounded-full bg-white/25" />
          </div>

          {/* Header & Tabs */}
          <div className="flex items-center justify-between gap-2 px-3.5 sm:px-5 py-3 sm:py-4 border-b border-white/15 shrink-0">
            <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar py-0.5 min-w-0">
              {(
                [
                  {
                    id: 'analytics' as InsightsLegacyTab,
                    icon: <Activity className="w-4 h-4 shrink-0" />,
                    ar: 'لوحة البصيرة',
                    fr: 'Analyses & Heatmap',
                    en: 'Spiritual Heatmap',
                  },
                  {
                    id: 'seerah' as InsightsLegacyTab,
                    icon: <History className="w-4 h-4 shrink-0" />,
                    ar: 'السيرة النبوية',
                    fr: 'Sîrah Chronologie',
                    en: 'Seerah Timeline',
                  },
                  {
                    id: 'mirath' as InsightsLegacyTab,
                    icon: <Scale className="w-4 h-4 shrink-0" />,
                    ar: 'حاسبة المواريث',
                    fr: 'Héritage (Mirath)',
                    en: 'Mirath Calculator',
                  },
                  {
                    id: 'sadaqah' as InsightsLegacyTab,
                    icon: <HandHeart className="w-4 h-4 shrink-0" />,
                    ar: 'سجل الصدقات',
                    fr: 'Journal Sadaqah',
                    en: 'Sadaqah Ledger',
                  },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`shrink-0 inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 min-h-[40px] rounded-2xl text-xs font-bold border active:scale-95 transition touch-manipulation ${
                    tab === item.id
                      ? 'bg-amber-400/25 border-amber-300/50 text-amber-100'
                      : 'bg-white/5 border-white/10 text-white/75 hover:bg-white/10'
                  }`}
                >
                  {item.icon}
                  <span>{L(item.ar, item.fr, item.en)}</span>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={L('إغلاق', 'Fermer', 'Close')}
              className="p-2.5 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full bg-white/10 hover:bg-white/20 active:scale-95 text-white/85 shrink-0 transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto mobile-sheet-scroll overscroll-contain p-4 sm:p-6 mobile-modal-scroll-pad space-y-4">
            {/* TAB 1: SPIRITUAL ANALYTICS, 84-DAY HEATMAP & BADGES */}
            {tab === 'analytics' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="p-3.5 rounded-2xl bg-emerald-500/12 border border-emerald-300/35">
                    <div className="text-[11px] text-emerald-100/80">
                      {L('مؤشر الاستقامة', 'Indice Istiqamah', 'Istiqamah Score')}
                    </div>
                    <div className="text-2xl font-extrabold text-emerald-200 mt-1">
                      {formatLocalizedNumber(analyticsData.istiqamahPct, locale)}%
                    </div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-amber-500/12 border border-amber-300/35">
                    <div className="text-[11px] text-amber-100/80">
                      {L('نسبة صلاة الجماعة', 'Ratio Jama‘ah', 'Jama‘ah Ratio')}
                    </div>
                    <div className="text-2xl font-extrabold text-amber-200 mt-1">
                      {formatLocalizedNumber(analyticsData.jamaahPct, locale)}%
                    </div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-sky-500/12 border border-sky-300/35">
                    <div className="text-[11px] text-sky-100/80">
                      {L('تسابيح مسجلة', 'Total Tasbih', 'Logged Tasbih')}
                    </div>
                    <div className="text-2xl font-extrabold text-sky-200 mt-1">
                      {formatLocalizedNumber(analyticsData.totalTasbih, locale)}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-violet-500/12 border border-violet-300/35">
                    <div className="text-[11px] text-violet-100/80">
                      {L('ساعتك الروحية الذهبية', 'Heure spirituelle d’or', 'Golden Spiritual Hour')}
                    </div>
                    <div dir="ltr" className="text-xl font-mono font-extrabold text-violet-200 mt-1">
                      {String(analyticsData.goldenHour).padStart(2, '0')}:00
                    </div>
                  </div>
                </div>

                {/* 84-Day (12-Week) Crystal Spiritual Heatmap */}
                <div className="p-4 rounded-3xl bg-slate-950/60 border border-white/12 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-extrabold text-white">
                      <Flame className="w-4 h-4 text-amber-300" />
                      <span>
                        {L(
                          'خريطة النور الحرارية (آخر ٨٤ يوماً — صلاة، قرآن، ذكر، صدقة)',
                          'Carte thermique spirituelle sur 84 jours',
                          '84-Day Spiritual Consistency Heatmap'
                        )}
                      </span>
                    </div>
                    <span className="text-[11px] text-emerald-200 font-bold">
                      {formatLocalizedNumber(analyticsData.activeDays, locale)}{' '}
                      {L('يوماً مضيئاً', 'jours actifs', 'illuminated days')}
                    </span>
                  </div>

                  <div className="grid grid-cols-12 sm:grid-cols-28 gap-1.5" dir="ltr">
                    {analyticsData.heatmap.map((cell) => {
                      const cls =
                        cell.level === 4
                          ? 'bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.55)] border-emerald-200'
                          : cell.level === 3
                            ? 'bg-emerald-500/75 border-emerald-300/60'
                            : cell.level === 2
                              ? 'bg-emerald-500/45 border-emerald-300/40'
                              : cell.level === 1
                                ? 'bg-amber-400/30 border-amber-300/35'
                                : 'bg-white/[0.05] border-white/10';
                      return (
                        <div
                          key={cell.dateKey}
                          title={`${cell.dateKey} • ${Math.round(cell.score)} pts`}
                          className={`aspect-square rounded-md border transition ${cls}`}
                        />
                      );
                    })}
                  </div>
                </div>

                {/* Prayer-by-Prayer Punctuality Breakdown */}
                <div className="p-4 rounded-3xl bg-white/[0.04] border border-white/12 space-y-3">
                  <h4 className="text-xs font-extrabold text-white/90">
                    {L(
                      'توازن المحافظة على الصلوات الخمس',
                      'Équilibre de ponctualité des 5 prières',
                      'Five Daily Prayers Balance'
                    )}
                  </h4>
                  <div className="space-y-2">
                    {FIVE_PRAYERS.map((pk) => {
                      const pct = Math.min(
                        100,
                        Math.round(
                          (analyticsData.perPrayerCompleted[pk] /
                            analyticsData.loggedPrayerDays) *
                            100
                        )
                      );
                      return (
                        <div key={pk} className="flex items-center gap-3 text-xs">
                          <span className="w-16 font-bold text-white/85 shrink-0">
                            {getLocalizedPrayerName(pk, locale)}
                          </span>
                          <div className="flex-1 h-2.5 rounded-full bg-black/40 overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-emerald-400 to-amber-300 rounded-full transition-all duration-300"
                              style={{ width: `${pct === 0 ? 0 : Math.max(4, pct)}%` }}
                            />
                          </div>
                          <span dir="ltr" className="w-10 text-end font-mono text-amber-200">
                            {pct}%
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Spiritual Badges */}
                <div className="space-y-2">
                  <h4 className="text-xs font-extrabold text-amber-200 flex items-center gap-1.5">
                    <Award className="w-4 h-4" />
                    <span>
                      {L(
                        'أوسمة النور والمثابرة',
                        'Médailles de Lumière & Constance',
                        'Spiritual Milestones & Badges'
                      )}
                    </span>
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {analyticsData.badges.map((b) => (
                      <div
                        key={b.id}
                        className={`p-3 rounded-2xl border flex items-center gap-2.5 transition ${
                          b.unlocked
                            ? 'bg-emerald-500/15 border-emerald-300/45 text-white'
                            : 'bg-white/[0.03] border-white/10 text-white/45 grayscale'
                        }`}
                      >
                        <span className="text-xl">{b.emoji}</span>
                        <div>
                          <div className="text-xs font-extrabold">
                            {L(b.ar, b.fr, b.en)}
                          </div>
                          <div className="text-[10px]">
                            {b.unlocked
                              ? L('مُحقق ✓', 'Débloqué ✓', 'Unlocked ✓')
                              : L('قيد الإنجاز', 'En cours', 'In Progress')}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: INTERACTIVE SEERAH TIMELINE */}
            {tab === 'seerah' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm sm:text-base font-extrabold text-white">
                      {L(
                        'الخط الزمني التفاعلي للسيرة النبوية الشريفة',
                        'Chronologie Interactive de la Sîrah Prophétique',
                        'Interactive Prophetic Seerah Timeline'
                      )}
                    </h3>
                    <p className="text-[11px] text-white/70">
                      {L(
                        'أهم المحطات المفصلية في مكة والمدينة مع الدروس العملية وربطها بالسور القرآنية.',
                        'Grandes étapes mecquoises et médinoises avec leçons spirituelles et sourates liées.',
                        'Pivotal Meccan & Medinan milestones paired with life lessons and related Surahs.'
                      )}
                    </p>
                  </div>

                  <div className="inline-flex rounded-xl bg-black/35 p-1 border border-white/10">
                    {(
                      [
                        { id: 'all', ar: 'كل العهود', fr: 'Tout', en: 'All Eras' },
                        { id: 'makkah', ar: 'العهد المكي', fr: 'Mecquois', en: 'Meccan' },
                        { id: 'madinah', ar: 'العهد المدني', fr: 'Médinois', en: 'Medinan' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setSeerahFilter(f.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                          seerahFilter === f.id
                            ? 'bg-amber-400/25 text-amber-100 border border-amber-300/45'
                            : 'text-white/70 hover:text-white'
                        }`}
                      >
                        {L(f.ar, f.fr, f.en)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="relative space-y-3 ps-4 border-s-2 border-amber-300/30">
                  {SEERAH_TIMELINE.filter(
                    (m) => seerahFilter === 'all' || m.era === seerahFilter
                  ).map((m) => {
                    const loc = getLocalizedSeerahItem(m, locale);
                    return (
                      <div
                        key={m.id}
                        className="relative p-4 rounded-3xl bg-white/[0.05] border border-white/12 space-y-2.5"
                      >
                        <span
                          className={`w-3 h-3 rounded-full absolute -start-[23px] top-5 border-2 border-slate-950 ${
                            m.era === 'makkah' ? 'bg-amber-300' : 'bg-emerald-300'
                          }`}
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                              m.era === 'makkah'
                                ? 'bg-amber-400/15 border-amber-300/35 text-amber-200'
                                : 'bg-emerald-400/15 border-emerald-300/35 text-emerald-200'
                            }`}
                          >
                            {loc.year} • {loc.location}
                          </span>

                          {m.relatedSurahId && onOpenSurahInMushaf && (
                            <button
                              type="button"
                              onClick={() => onOpenSurahInMushaf(m.relatedSurahId!)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-bold text-amber-100 transition"
                            >
                              <BookOpen className="w-3 h-3" />
                              <span>
                                {L(
                                  `سورة رقم ${m.relatedSurahId}`,
                                  `Sourate ${m.relatedSurahId}`,
                                  `Surah #${m.relatedSurahId}`
                                )}
                              </span>
                            </button>
                          )}
                        </div>

                        <h4 className="text-sm sm:text-base font-extrabold text-white">
                          {loc.title}
                        </h4>
                        <p className="text-xs text-white/80 leading-relaxed">{loc.summary}</p>
                        <div className="p-2.5 rounded-2xl bg-emerald-500/10 border border-emerald-300/25 text-xs text-emerald-100">
                          <Sparkles className="w-3.5 h-3.5 inline me-1 text-emerald-300" />
                          <strong>{L('العبرة التربوية: ', 'Leçon : ', 'Key Lesson: ')}</strong>
                          {loc.lesson}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 3: ISLAMIC INHERITANCE (MIRATH / FARA'ID) CALCULATOR */}
            {tab === 'mirath' && (
              <div className="space-y-4">
                <div className="p-4 rounded-3xl bg-slate-950/60 border border-amber-300/30 space-y-3.5">
                  <div>
                    <h3 className="text-sm sm:text-base font-extrabold text-amber-100">
                      {L(
                        'حاسبة الفرائض والمواريث الشرعية الدقيقة',
                        'Calculateur de Succession Islamique (Al-Fara’id)',
                        'Islamic Inheritance (Fara’id / Mirath) Calculator'
                      )}
                    </h3>
                    <p className="text-[11px] text-white/65">
                      {L(
                        'تحسب الحقوق المتعلقة بالتركة (الديون والوصية ≤ الثلث)، الفروض، التعصيب، الحجب، العَوْل، والرَّدّ، والعُمَريّتين.',
                        'Prend en compte dettes, legs (≤ 1/3), parts fixes, Ta‘sib, Hajb, ‘Awl, Radd et Al-‘Umariyyatan.',
                        'Handles debts, bequest cap (≤ 1/3), Quranic shares, Ta‘sib, Hajb, ‘Awl, Radd & Al-‘Umariyyatan.'
                      )}
                    </p>
                  </div>

                  {/* Financial Inputs */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                    <label className="space-y-1">
                      <span className="text-white/75 font-bold">
                        {L('إجمالي التركة', 'Actif brut', 'Gross Estate')}
                      </span>
                      <input
                        type="number"
                        min={0}
                        value={mirathInput.grossEstate}
                        onChange={(e) =>
                          setMirathInput((p) => ({
                            ...p,
                            grossEstate: Math.max(0, Number(e.target.value) || 0),
                          }))
                        }
                        className="w-full rounded-xl bg-slate-900 border border-white/20 px-3 py-2 font-mono text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-white/75 font-bold">
                        {L('تجهيز الجنازة', 'Frais funéraires', 'Funeral Cost')}
                      </span>
                      <input
                        type="number"
                        min={0}
                        value={mirathInput.funeralCost}
                        onChange={(e) =>
                          setMirathInput((p) => ({
                            ...p,
                            funeralCost: Math.max(0, Number(e.target.value) || 0),
                          }))
                        }
                        className="w-full rounded-xl bg-slate-900 border border-white/20 px-3 py-2 font-mono text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-white/75 font-bold">
                        {L('الديون الثابتة', 'Dettes dues', 'Debts')}
                      </span>
                      <input
                        type="number"
                        min={0}
                        value={mirathInput.debts}
                        onChange={(e) =>
                          setMirathInput((p) => ({
                            ...p,
                            debts: Math.max(0, Number(e.target.value) || 0),
                          }))
                        }
                        className="w-full rounded-xl bg-slate-900 border border-white/20 px-3 py-2 font-mono text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-white/75 font-bold">
                        {L('الوصية لغير وارث', 'Legs (≤ 1/3)', 'Bequest (≤ 1/3)')}
                      </span>
                      <input
                        type="number"
                        min={0}
                        value={mirathInput.bequest}
                        onChange={(e) =>
                          setMirathInput((p) => ({
                            ...p,
                            bequest: Math.max(0, Number(e.target.value) || 0),
                          }))
                        }
                        className="w-full rounded-xl bg-slate-900 border border-white/20 px-3 py-2 font-mono text-white"
                      />
                    </label>
                  </div>

                  {/* Heirs Selection */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs pt-1">
                    <div className="p-2.5 rounded-2xl bg-white/5 border border-white/10 space-y-1.5">
                      <div className="font-bold text-white/80">
                        {L('جنس المتوفى', 'Défunt(e)', 'Deceased')}
                      </div>
                      <div className="grid grid-cols-2 gap-1">
                        {(['male', 'female'] as const).map((g) => (
                          <button
                            key={g}
                            type="button"
                            onClick={() =>
                              setMirathInput((p) => ({
                                ...p,
                                deceasedGender: g,
                                spouseCount: g === 'female' ? Math.min(1, p.spouseCount) : p.spouseCount,
                              }))
                            }
                            className={`py-1 rounded-lg font-bold ${
                              mirathInput.deceasedGender === g
                                ? 'bg-amber-400/25 text-amber-100 border border-amber-300/45'
                                : 'bg-black/30 text-white/65'
                            }`}
                          >
                            {g === 'male' ? L('ذكر', 'Homme', 'Male') : L('أنثى', 'Femme', 'Female')}
                          </button>
                        ))}
                      </div>
                    </div>

                    <label className="p-2.5 rounded-2xl bg-white/5 border border-white/10 space-y-1.5">
                      <span className="font-bold text-white/80 block">
                        {mirathInput.deceasedGender === 'female'
                          ? L('الزوج (٠ أو ١)', 'Époux (0-1)', 'Husband (0-1)')
                          : L('عدد الزوجات (٠-٤)', 'Épouses (0-4)', 'Wives (0-4)')}
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={mirathInput.deceasedGender === 'female' ? 1 : 4}
                        value={mirathInput.spouseCount}
                        onChange={(e) =>
                          setMirathInput((p) => ({
                            ...p,
                            spouseCount: Number(e.target.value) || 0,
                          }))
                        }
                        className="w-full rounded-lg bg-slate-900 border border-white/15 px-2.5 py-1 font-mono text-white"
                      />
                    </label>

                    <div className="p-2.5 rounded-2xl bg-white/5 border border-white/10 flex flex-col justify-between">
                      <span className="font-bold text-white/80">
                        {L('الوالدان الأحياء', 'Parents en vie', 'Surviving Parents')}
                      </span>
                      <div className="flex gap-1.5 mt-1">
                        <button
                          type="button"
                          onClick={() =>
                            setMirathInput((p) => ({ ...p, fatherAlive: !p.fatherAlive }))
                          }
                          className={`flex-1 py-1 rounded-lg font-bold border ${
                            mirathInput.fatherAlive
                              ? 'bg-emerald-500/25 border-emerald-300/50 text-emerald-100'
                              : 'bg-black/30 border-white/10 text-white/55'
                          }`}
                        >
                          {L('الأب', 'Père', 'Father')}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setMirathInput((p) => ({ ...p, motherAlive: !p.motherAlive }))
                          }
                          className={`flex-1 py-1 rounded-lg font-bold border ${
                            mirathInput.motherAlive
                              ? 'bg-emerald-500/25 border-emerald-300/50 text-emerald-100'
                              : 'bg-black/30 border-white/10 text-white/55'
                          }`}
                        >
                          {L('الأم', 'Mère', 'Mother')}
                        </button>
                      </div>
                    </div>

                    <div className="p-2.5 rounded-2xl bg-white/5 border border-white/10 grid grid-cols-2 gap-1.5">
                      <label>
                        <span className="text-[10px] text-white/70 block">
                          {L('الأبناء', 'Fils', 'Sons')}
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={20}
                          value={mirathInput.sonsCount}
                          onChange={(e) =>
                            setMirathInput((p) => ({
                              ...p,
                              sonsCount: Math.max(0, Number(e.target.value) || 0),
                            }))
                          }
                          className="w-full rounded-lg bg-slate-900 border border-white/15 px-2 py-1 font-mono text-white"
                        />
                      </label>
                      <label>
                        <span className="text-[10px] text-white/70 block">
                          {L('البنات', 'Filles', 'Daughters')}
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={20}
                          value={mirathInput.daughtersCount}
                          onChange={(e) =>
                            setMirathInput((p) => ({
                              ...p,
                              daughtersCount: Math.max(0, Number(e.target.value) || 0),
                            }))
                          }
                          className="w-full rounded-lg bg-slate-900 border border-white/15 px-2 py-1 font-mono text-white"
                        />
                      </label>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <label className="flex items-center justify-between p-2.5 rounded-2xl bg-white/5 border border-white/10">
                      <span className="font-bold text-white/80">
                        {L('الإخوة الأشقاء', 'Frères germains', 'Full Brothers')}
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={20}
                        value={mirathInput.fullBrothersCount}
                        onChange={(e) =>
                          setMirathInput((p) => ({
                            ...p,
                            fullBrothersCount: Math.max(0, Number(e.target.value) || 0),
                          }))
                        }
                        className="w-16 rounded-lg bg-slate-900 border border-white/15 px-2 py-1 font-mono text-center text-white"
                      />
                    </label>
                    <label className="flex items-center justify-between p-2.5 rounded-2xl bg-white/5 border border-white/10">
                      <span className="font-bold text-white/80">
                        {L('الأخوات الشقيقات', 'Sœurs germaines', 'Full Sisters')}
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={20}
                        value={mirathInput.fullSistersCount}
                        onChange={(e) =>
                          setMirathInput((p) => ({
                            ...p,
                            fullSistersCount: Math.max(0, Number(e.target.value) || 0),
                          }))
                        }
                        className="w-16 rounded-lg bg-slate-900 border border-white/15 px-2 py-1 font-mono text-center text-white"
                      />
                    </label>
                  </div>
                </div>

                {/* Mirath Output Breakdown */}
                <div className="p-4 rounded-3xl bg-emerald-950/35 border border-emerald-300/35 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="px-3 py-1 rounded-full bg-amber-400/20 border border-amber-300/45 text-xs font-extrabold text-amber-100">
                      {mirathResult.caseClassification}
                    </span>
                    <span className="text-xs font-bold text-emerald-200">
                      {L('صافي التركة القابلة للقسمة:', 'Succession nette :', 'Net Distributable Estate:')}{' '}
                      <strong className="font-mono text-sm text-white">
                        {formatLocalizedNumber(mirathResult.netDistributableEstate, locale)}
                      </strong>
                    </span>
                  </div>

                  {mirathResult.bequestWasCapped && (
                    <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-300/35 text-[11px] text-amber-100">
                      {L(
                        `تنبيه فقهي: تم تخفيض الوصية تلقائياً إلى الحد الأقصى الشرعي (الثلث = ${mirathResult.appliedBequest}).`,
                        `Note : Le legs a été plafonné au tiers légal (${mirathResult.appliedBequest}).`,
                        `Scholarly Note: Bequest was automatically capped at the legal 1/3 limit (${mirathResult.appliedBequest}).`
                      )}
                    </div>
                  )}

                  <div className="space-y-2">
                    {mirathResult.shares.map((row) => (
                      <div
                        key={row.id}
                        className="p-3 rounded-2xl bg-black/35 border border-white/12 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div className="space-y-0.5">
                          <div className="text-xs sm:text-sm font-extrabold text-white">
                            {row.heirTitle}{' '}
                            <span className="text-amber-200 font-semibold text-xs">
                              — {row.shareTypeLabel}
                            </span>
                          </div>
                          <div className="text-[11px] text-white/65">{row.explanation}</div>
                        </div>

                        <div className="text-end shrink-0">
                          <div className="text-sm font-mono font-extrabold text-emerald-200">
                            {formatLocalizedNumber(row.totalAmount, locale)}{' '}
                            <span className="text-[11px] text-white/70">({row.percentage}%)</span>
                          </div>
                          {row.count > 1 && (
                            <div className="text-[10px] font-mono text-amber-200">
                              {L('للفرد الواحد:', 'Par personne :', 'Per person:')}{' '}
                              {formatLocalizedNumber(row.perPersonAmount, locale)}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {mirathResult.blockedHeirs.length > 0 && (
                    <div className="pt-2 border-t border-white/10 space-y-1">
                      <div className="text-[11px] font-bold text-white/70">
                        {L('المحجوبون شرعاً:', 'Héritiers exclus (Hajb) :', 'Excluded Heirs (Hajb):')}
                      </div>
                      {mirathResult.blockedHeirs.map((b, i) => (
                        <div key={i} className="text-[11px] text-white/60">
                          • <strong>{b.heirTitle}:</strong> {b.reason}
                        </div>
                      ))}
                    </div>
                  )}

                  <p className="text-[10px] text-white/50 pt-1">
                    {L(
                      'ملاحظة: هذه الحاسبة إرشادية للمسائل القياسية؛ يُرجع للمحاكم الشرعية المختصة في حالات المناسخات والوصايا الواجبة.',
                      'Outil éducatif de référence ; veuillez consulter une juridiction compétente pour l’homologation officielle.',
                      'Educational Fara’id reference tool; consult a qualified Islamic court/scholar for formal estate execution.'
                    )}
                  </p>
                </div>
              </div>
            )}

            {/* TAB 4: SADAQAH & WAQF IMPACT LEDGER */}
            {tab === 'sadaqah' && (
              <div className="space-y-4">
                <div className="p-4 rounded-3xl bg-gradient-to-r from-emerald-950/60 to-amber-950/40 border border-emerald-300/35 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm sm:text-base font-extrabold text-white">
                        {L(
                          'دفتر الصدقات والأوقاف والأثر الطيب',
                          'Registre Privé de Sadaqah & Waqf',
                          'Private Sadaqah & Waqf Impact Ledger'
                        )}
                      </h3>
                      <p className="text-[11px] text-white/70">
                        {L(
                          'محفوظ محلياً على جهازك فقط — وثّق صدقاتك المالية والمعنوية واستحضر نية البركة.',
                          'Stocké uniquement en local sur votre appareil pour suivre votre objectif mensuel.',
                          '100% private on-device ledger tracking monetary & non-monetary acts of charity.'
                        )}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {privacyBlurSensitive && !isDecoySession && (
                        <button
                          type="button"
                          onClick={() => setRevealSensitive((v) => !v)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 text-[11px] font-bold text-amber-200"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>{revealSensitive ? L('إخفاء', 'Masquer', 'Hide') : L('إظهار', 'Révéler', 'Reveal')}</span>
                        </button>
                      )}
                      <select
                        value={sadaqah.currency}
                        onChange={async (e) => {
                          const next = {
                            ...sadaqah,
                            currency: e.target.value as SadaqahLedgerState['currency'],
                          };
                          setSadaqah(next);
                          await saveSadaqahLedger(next);
                        }}
                        className="rounded-xl bg-slate-950/85 border border-white/20 px-2.5 py-1 text-xs font-bold text-amber-100"
                      >
                        {(['EUR', 'USD', 'SAR', 'DZD', 'MAD', 'EGP'] as const).map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Monthly Goal Progress */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-white/80 font-bold">
                        {L('عطاء هذا الشهر:', 'Dons ce mois-ci :', 'This Month’s Giving:')}
                      </span>
                      <div
                        className={`font-mono font-extrabold text-emerald-200 ${
                          shouldBlurMoney ? 'blur-sm select-none' : ''
                        }`}
                      >
                        {formatLocalizedNumber(monthlySadaqahTotal, locale)} /{' '}
                        <input
                          type="number"
                          min={1}
                          value={sadaqah.monthlyGoal}
                          onChange={async (e) => {
                            const next = {
                              ...sadaqah,
                              monthlyGoal: Math.max(1, Number(e.target.value) || 100),
                            };
                            setSadaqah(next);
                            await saveSadaqahLedger(next);
                          }}
                          className="w-16 bg-black/35 border border-white/15 rounded px-1.5 py-0.5 text-center text-amber-200"
                        />{' '}
                        {sadaqah.currency}
                      </div>
                    </div>
                    <div className="h-2 rounded-full bg-black/40 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-emerald-400 to-amber-300 transition-all duration-300"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.round(
                              (monthlySadaqahTotal / Math.max(1, sadaqah.monthlyGoal)) * 100
                            )
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>

                {/* Add Sadaqah Form */}
                <form
                  onSubmit={(e) => void handleAddSadaqah(e)}
                  className="p-4 rounded-3xl bg-white/[0.04] border border-white/12 space-y-3"
                >
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'water_food', ar: '💧 سقيا وإطعام', fr: '💧 Eau & Repas', en: '💧 Water & Food' },
                        { id: 'orphan_family', ar: '🤲 كفالة وأسرة', fr: '🤲 Famille & Orphelin', en: '🤲 Family & Orphan' },
                        { id: 'mosque_waqf', ar: '🕌 مسجد ووقف', fr: '🕌 Mosquée & Waqf', en: '🕌 Mosque & Waqf' },
                        { id: 'knowledge', ar: '📚 علم ومصاحف', fr: '📚 Savoir & Mushaf', en: '📚 Knowledge' },
                        { id: 'kindness', ar: '🌿 معروف غير مالي', fr: '🌿 Acte de bonté', en: '🌿 Act of Kindness' },
                      ] as const
                    ).map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setNewCategory(cat.id);
                          setIsNonMonetary(cat.id === 'kindness');
                        }}
                        className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition ${
                          newCategory === cat.id
                            ? 'bg-emerald-500/25 border-emerald-300/50 text-emerald-100'
                            : 'bg-black/25 border-white/10 text-white/70 hover:bg-white/10'
                        }`}
                      >
                        {L(cat.ar, cat.fr, cat.en)}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    {!isNonMonetary && (
                      <div className="relative sm:w-36">
                        <Coins className="w-3.5 h-3.5 text-amber-300 absolute top-1/2 -translate-y-1/2 start-3" />
                        <input
                          type="number"
                          min={0.5}
                          step="any"
                          value={newAmount}
                          onChange={(e) => setNewAmount(e.target.value)}
                          className="w-full rounded-2xl bg-slate-950/85 border border-white/20 ps-8 pe-3 py-2.5 text-xs font-mono text-white"
                        />
                      </div>
                    )}
                    <input
                      type="text"
                      value={newIntention}
                      onChange={(e) => setNewIntention(e.target.value)}
                      placeholder={L(
                        'نية الصدقة (مثال: عن والديّ، شفاء مريض، شكر نعمة...)',
                        'Intention (ex. pour mes parents, gratitude...)',
                        'Intention note (e.g., for parents, gratitude, healing...)'
                      )}
                      className="flex-1 rounded-2xl bg-slate-950/85 border border-white/20 px-3.5 py-2.5 text-xs text-white placeholder:text-white/40"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl bg-emerald-500/30 hover:bg-emerald-500/40 border border-emerald-300/50 text-xs font-extrabold text-emerald-50 transition"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{L('توثيق', 'Ajouter', 'Log')}</span>
                    </button>
                  </div>
                </form>

                {/* Entries List */}
                <div className="space-y-2 max-h-[240px] overflow-y-auto pr-1">
                  {!isDecoySession && sadaqah.entries.map((entry) => (
                    <div
                      key={entry.id}
                      className="p-3 rounded-2xl bg-black/30 border border-white/10 flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="text-xs font-bold text-white">{entry.intentionNote}</div>
                        <div className="text-[10px] text-white/55">{entry.dateKey}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-xs font-mono font-extrabold text-amber-200 ${
                            shouldBlurMoney && !entry.isNonMonetary ? 'blur-sm select-none' : ''
                          }`}
                        >
                          {entry.isNonMonetary
                            ? L('صدقة معنوية 🌿', 'Acte de bonté 🌿', 'Kindness 🌿')
                            : `${formatLocalizedNumber(entry.amount, locale)} ${sadaqah.currency}`}
                        </span>
                        <button
                          type="button"
                          onClick={async () => {
                            const next = {
                              ...sadaqah,
                              entries: sadaqah.entries.filter((x) => x.id !== entry.id),
                            };
                            setSadaqah(next);
                            await saveSadaqahLedger(next);
                          }}
                          aria-label="Delete"
                          className="p-1.5 rounded-lg bg-white/5 hover:bg-rose-500/25 text-white/60 hover:text-rose-200"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </LiquidGlassSurface>
      </div>
    </div>
  );
});
