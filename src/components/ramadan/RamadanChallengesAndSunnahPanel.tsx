'use client';

import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Shuffle,
  Sparkles,
  Trophy,
  UtensilsCrossed,
} from 'lucide-react';
import {
  RAMADAN_30_CHALLENGES,
  RAMADAN_SUNNAH_NUTRITION,
  type RamadanNutritionCategory,
} from '@/data/ramadanData';
import type { RamadanEditionState } from '@/lib/ramadanEngine';
import { audioEngine } from '@/lib/audioEngine';
import { formatLocalizedNumber, useI18n } from '@/lib/i18n';
import { useIsLightMode } from '@/lib/motionSystem';

interface RamadanChallengesAndSunnahPanelProps {
  ramadanState: RamadanEditionState;
  currentDay: number;
  onUpdateRamadanState: (updater: (prev: RamadanEditionState) => RamadanEditionState) => void;
}

export const RamadanChallengesAndSunnahPanel = React.memo(
  function RamadanChallengesAndSunnahPanel({
    ramadanState,
    currentDay,
    onUpdateRamadanState,
  }: RamadanChallengesAndSunnahPanelProps) {
    const { locale } = useI18n();
    const isLight = useIsLightMode();
    const isAr = locale === 'ar';
    const isFr = locale === 'fr';
    const L = (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en);

    const safeToday = Math.max(1, Math.min(30, currentDay || 1));
    const [selectedDay, setSelectedDay] = useState<number>(safeToday);
    const [nutritionFilter, setNutritionFilter] = useState<'all' | RamadanNutritionCategory>('all');
    const [bonusIdx, setBonusIdx] = useState<number | null>(null);

    const completedSet = useMemo(
      () => new Set(ramadanState.completedChallengeDays || []),
      [ramadanState.completedChallengeDays]
    );

    const activeChallenge =
      RAMADAN_30_CHALLENGES.find((c) => c.day === selectedDay) ?? RAMADAN_30_CHALLENGES[0];
    const isSelectedDone = completedSet.has(activeChallenge.day);

    const bonusChallenge =
      bonusIdx !== null ? RAMADAN_30_CHALLENGES[bonusIdx % RAMADAN_30_CHALLENGES.length] : null;

    const totalXpEarned = useMemo(
      () =>
        RAMADAN_30_CHALLENGES.filter((c) => completedSet.has(c.day)).reduce(
          (sum, c) => sum + c.xp,
          0
        ),
      [completedSet]
    );

    const filteredNutrition = useMemo(
      () =>
        nutritionFilter === 'all'
          ? RAMADAN_SUNNAH_NUTRITION
          : RAMADAN_SUNNAH_NUTRITION.filter((tip) => tip.category === nutritionFilter),
      [nutritionFilter]
    );

    const handleToggleDay = (day: number) => {
      audioEngine.playSoftUiTap(true);
      onUpdateRamadanState((prev) => {
        const list = prev.completedChallengeDays || [];
        const exists = list.includes(day);
        const next = exists
          ? list.filter((d) => d !== day)
          : [...list, day].sort((a, b) => a - b);
        return { ...prev, completedChallengeDays: next };
      });
    };

    const handleShuffleDeed = () => {
      audioEngine.playSoftUiTap(true);
      const pending = RAMADAN_30_CHALLENGES.map((c, idx) => ({ c, idx })).filter(
        ({ c }) => !completedSet.has(c.day)
      );
      if (pending.length === 0) {
        setBonusIdx(Math.floor(Math.random() * RAMADAN_30_CHALLENGES.length));
        return;
      }
      const picked = pending[Math.floor(Math.random() * pending.length)];
      setBonusIdx(picked.idx);
    };

    const cardCls = isLight
      ? 'bg-white/90 border-slate-900/10 shadow-sm text-slate-900'
      : 'bg-white/[0.045] border-white/12 text-white';
    const mutedCls = isLight ? 'text-slate-600' : 'text-white/70';
    const accentText = isLight ? 'text-amber-700' : 'text-amber-300';
    const progressPct = Math.round((completedSet.size / 30) * 100);

    return (
      <div className="space-y-4">
        {/* Progress Header */}
        <div className={`rounded-3xl p-4 sm:p-5 border ${cardCls}`}>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2.5">
              <span className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-400/25 to-emerald-400/20 border border-amber-300/40 flex items-center justify-center">
                <Trophy className={`w-5 h-5 ${accentText}`} />
              </span>
              <div>
                <h3 className="text-sm sm:text-base font-black">
                  {L('تحديات رمضان الـ 30', 'Les 30 Défis de Ramadan', '30-Day Ramadan Challenges')}
                </h3>
                <p className={`text-xs ${mutedCls}`}>
                  {L(
                    `أنجزت ${formatLocalizedNumber(completedSet.size, 'ar')} من 30 تحدياً • ${formatLocalizedNumber(totalXpEarned, 'ar')} نقطة XP`,
                    `${completedSet.size}/30 défis réussis • ${totalXpEarned} XP`,
                    `${completedSet.size}/30 challenges completed • ${totalXpEarned} XP`
                  )}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleShuffleDeed}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-extrabold border transition ${
                isLight
                  ? 'bg-amber-50 hover:bg-amber-100 border-amber-500/40 text-amber-900'
                  : 'bg-amber-400/15 hover:bg-amber-400/25 border-amber-300/40 text-amber-100'
              }`}
            >
              <Shuffle className="w-3.5 h-3.5" />
              {L('اسحب عمل خير', 'Tirer une bonne action', 'Shuffle Good Deed')}
            </button>
          </div>

          <div className="h-2 w-full rounded-full bg-slate-500/20 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-400 via-yellow-300 to-emerald-400 transition-all duration-500"
              style={{ width: `${Math.max(2, progressPct)}%` }}
            />
          </div>
        </div>

        {/* Optional Random Bonus Deed Card */}
        {bonusChallenge && (
          <div
            className={`rounded-2xl p-3.5 border flex flex-wrap items-center justify-between gap-3 ${
              isLight
                ? 'bg-emerald-50 border-emerald-500/35 text-emerald-950'
                : 'bg-emerald-500/12 border-emerald-300/35 text-emerald-50'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <span className="text-2xl shrink-0">{bonusChallenge.emoji}</span>
              <div className="min-w-0">
                <p className="text-[10px] font-black uppercase opacity-80">
                  {L(`مقترح عشوائي • يوم ${bonusChallenge.day}`, `Suggestion • Jour ${bonusChallenge.day}`, `Suggested • Day ${bonusChallenge.day}`)}
                </p>
                <p className="text-xs sm:text-sm font-extrabold truncate">
                  {L(bonusChallenge.titleAr, bonusChallenge.titleFr, bonusChallenge.titleEn)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleToggleDay(bonusChallenge.day)}
              className="px-3 py-1.5 rounded-full bg-emerald-500 text-slate-950 text-[11px] font-black hover:brightness-105 transition"
            >
              {completedSet.has(bonusChallenge.day)
                ? L('منجز ✓', 'Fait ✓', 'Done ✓')
                : L('أتممته +XP', 'Valider', 'Complete')}
            </button>
          </div>
        )}

        {/* Active Selected Day Challenge Hero */}
        <div
          className={`rounded-3xl p-4 sm:p-5 border relative overflow-hidden ${
            isSelectedDone
              ? isLight
                ? 'bg-gradient-to-br from-emerald-50 via-white to-amber-50/70 border-emerald-500/50 text-slate-900'
                : 'bg-gradient-to-br from-emerald-950/55 via-slate-950/80 to-amber-950/35 border-emerald-400/45 text-white'
              : cardCls
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <span className="text-3xl sm:text-4xl shrink-0">{activeChallenge.emoji}</span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span
                    className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                      isLight
                        ? 'bg-amber-500/15 border-amber-500/35 text-amber-900'
                        : 'bg-amber-400/20 border-amber-300/40 text-amber-100'
                    }`}
                  >
                    {L(
                      `تحدي اليوم ${formatLocalizedNumber(activeChallenge.day, 'ar')}`,
                      `Défi du Jour ${activeChallenge.day}`,
                      `Day ${activeChallenge.day} Challenge`
                    )}
                  </span>
                  <span className="text-[10px] font-black text-emerald-500 inline-flex items-center gap-0.5">
                    <Sparkles className="w-3 h-3" /> +{activeChallenge.xp} XP
                  </span>
                </div>
                <h4 className="text-base sm:text-lg font-black mb-1">
                  {L(activeChallenge.titleAr, activeChallenge.titleFr, activeChallenge.titleEn)}
                </h4>
                <p className={`text-xs sm:text-sm leading-relaxed ${mutedCls}`}>
                  {L(activeChallenge.descAr, activeChallenge.descFr, activeChallenge.descEn)}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleToggleDay(activeChallenge.day)}
              className={`px-5 py-2.5 rounded-2xl text-xs sm:text-sm font-black transition inline-flex items-center gap-2 shrink-0 ${
                isSelectedDone
                  ? 'bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/25'
                  : 'bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 shadow-lg shadow-amber-500/25 hover:brightness-105'
              }`}
            >
              {isSelectedDone ? <CheckCircle2 className="w-4 h-4" /> : <Check className="w-4 h-4" />}
              {isSelectedDone
                ? L('تم الإنجاز ✓', 'Accompli ✓', 'Completed ✓')
                : L('إتمام التحدي', 'Valider ce défi', 'Mark Complete')}
            </button>
          </div>
        </div>

        {/* 30-Day Grid */}
        <div className={`rounded-3xl p-4 border ${cardCls}`}>
          <p className="text-xs font-extrabold mb-3">
            {L('خريطة التحديات لـ 30 يوماً (اختر أي يوم)', 'Calendrier des 30 défis', '30-Day Challenge Grid')}
          </p>
          <div className="grid grid-cols-6 sm:grid-cols-10 gap-1.5">
            {RAMADAN_30_CHALLENGES.map((item) => {
              const done = completedSet.has(item.day);
              const active = selectedDay === item.day;
              return (
                <button
                  key={item.day}
                  type="button"
                  onClick={() => {
                    audioEngine.playSoftUiTap(false);
                    setSelectedDay(item.day);
                  }}
                  className={`aspect-square rounded-xl border text-xs font-black flex flex-col items-center justify-center transition ${
                    done
                      ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-500'
                      : active
                        ? 'bg-amber-400/25 border-amber-400 text-amber-400 ring-2 ring-amber-400/40'
                        : isLight
                          ? 'bg-slate-900/[0.03] border-slate-900/10 text-slate-700 hover:bg-slate-900/[0.08]'
                          : 'bg-white/[0.04] border-white/10 text-white/75 hover:bg-white/[0.1]'
                  }`}
                >
                  <span className="font-mono text-[11px]">{item.day}</span>
                  <span className="text-[10px] leading-none mt-0.5">{done ? '✓' : item.emoji}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Sunnah Nutrition & Energy Planner */}
        <div className={`rounded-3xl p-4 sm:p-5 border space-y-3 ${cardCls}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <UtensilsCrossed className={`w-4 h-4 ${accentText}`} />
              <h4 className="text-sm font-black">
                {L('التغذية النبوية للسحور والإفطار', 'Nutrition Prophétique', 'Sunnah Suhoor & Iftar Guide')}
              </h4>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: L('الكل', 'Tout', 'All') },
                  { id: 'iftar', label: L('الإفطار', 'Iftar', 'Iftar') },
                  { id: 'suhoor', label: L('السحور', 'Suhoor', 'Suhoor') },
                  { id: 'energy', label: L('الطاقة', 'Énergie', 'Energy') },
                ] as const
              ).map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setNutritionFilter(chip.id)}
                  className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold border transition ${
                    nutritionFilter === chip.id
                      ? 'bg-amber-400 text-slate-950 border-amber-400'
                      : isLight
                        ? 'bg-slate-900/5 border-slate-900/10 text-slate-700'
                        : 'bg-white/[0.06] border-white/12 text-white/75'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {filteredNutrition.map((tip) => (
              <div
                key={tip.id}
                className={`rounded-2xl p-3 border flex items-start gap-2.5 ${
                  isLight ? 'bg-amber-50/50 border-amber-500/20' : 'bg-white/[0.03] border-white/10'
                }`}
              >
                <span className="text-xl shrink-0">{tip.emoji}</span>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold mb-0.5">
                    {L(tip.titleAr, tip.titleFr, tip.titleEn)}
                  </p>
                  <p className={`text-[11px] leading-relaxed ${mutedCls}`}>
                    {L(tip.bodyAr, tip.bodyFr, tip.bodyEn)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }
);
