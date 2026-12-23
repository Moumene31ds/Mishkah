'use client';

import React, { useMemo, useState } from 'react';
import {
  Droplets,
  Minus,
  PenLine,
  Plus,
  RotateCcw,
  Star,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { audioEngine } from '@/lib/audioEngine';
import { formatLocalizedNumber, useI18n } from '@/lib/i18n';
import { useIsLightMode } from '@/lib/motionSystem';
import type { PrayerScheduleSnapshot } from '@/lib/prayerEngine';
import {
  RAMADAN_FASTING_PHASES,
  RAMADAN_HYDRATION_TIPS,
} from '@/data/ramadanData';
import {
  computeFastingJourneyPhase,
  type RamadanDayReflection,
  type RamadanEditionState,
  type RamadanFamilyMember,
  type RamadanReflectionMood,
} from '@/lib/ramadanEngine';

interface RamadanJournalAndHydrationPanelProps {
  schedule: PrayerScheduleSnapshot;
  ramadanState: RamadanEditionState;
  onUpdateRamadanState: (updater: (prev: RamadanEditionState) => RamadanEditionState) => void;
  selectedDay: number;
  onSelectDay: (day: number) => void;
}

const EMPTY_REFLECTION: RamadanDayReflection = {
  mood: 'serene',
  gratitude: '',
  duaList: '',
  lesson: '',
};

const MOODS: Array<{ id: RamadanReflectionMood; emoji: string; ar: string; fr: string; en: string }> = [
  { id: 'serene', emoji: '🕊️', ar: 'مطمئن', fr: 'Serein', en: 'Serene' },
  { id: 'grateful', emoji: '🤲', ar: 'ممتنّ', fr: 'Reconnaissant', en: 'Grateful' },
  { id: 'hopeful', emoji: '🌟', ar: 'متفائل', fr: 'Plein d’espoir', en: 'Hopeful' },
  { id: 'striving', emoji: '💪', ar: 'مجاهد لنفسه', fr: 'Persévérant', en: 'Striving' },
];

export const RamadanJournalAndHydrationPanel = React.memo(function RamadanJournalAndHydrationPanel({
  schedule,
  ramadanState,
  onUpdateRamadanState,
  selectedDay,
  onSelectDay,
}: RamadanJournalAndHydrationPanelProps) {
  const { locale } = useI18n();
  const isLight = useIsLightMode();
  const isAr = locale === 'ar';
  const isFr = locale === 'fr';
  const L = (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en);

  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberRole, setNewMemberRole] = useState<RamadanFamilyMember['role']>('child');

  const phaseInfo = useMemo(
    () =>
      computeFastingJourneyPhase({
        isFastingWindow: schedule.ramadanFasting.isFastingWindow,
        fajrMs: schedule.prayers.fajr.getTime(),
        maghribMs: schedule.prayers.maghrib.getTime(),
        nowMs: schedule.timestamp,
      }),
    [schedule.ramadanFasting.isFastingWindow, schedule.prayers.fajr, schedule.prayers.maghrib, schedule.timestamp]
  );

  const phaseMeta =
    RAMADAN_FASTING_PHASES.find((p) => p.id === phaseInfo.phaseId) ?? RAMADAN_FASTING_PHASES[0];

  const cupsToday = ramadanState.hydrationByDay?.[selectedDay] ?? 0;
  const reflection: RamadanDayReflection =
    ramadanState.reflectionsByDay?.[selectedDay] ?? EMPTY_REFLECTION;

  const cardSurface = isLight
    ? 'bg-white/90 border-amber-600/20 text-slate-900 shadow-sm'
    : 'bg-white/[0.04] border-white/10 text-white';
  const mutedText = isLight ? 'text-slate-600' : 'text-white/65';
  const accentText = isLight ? 'text-amber-800' : 'text-amber-300';
  const skyText = isLight ? 'text-sky-700' : 'text-sky-400';
  const ghostBtnCls = isLight
    ? 'border-slate-300 bg-white/85 hover:bg-slate-100 text-slate-800'
    : 'border-white/15 bg-white/[0.06] hover:bg-white/15 text-white';
  const pillActiveCls = isLight
    ? 'bg-amber-500/20 border-amber-600/50 text-amber-950 shadow-sm'
    : 'bg-amber-400/25 border-amber-300/60 text-amber-100';
  const pillInactiveCls = isLight
    ? 'border-slate-300 bg-white/75 text-slate-700 hover:bg-amber-50 hover:border-amber-400/60'
    : 'border-white/15 text-white/75 hover:bg-white/10 hover:text-white';
  const inputCls = isLight
    ? 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400'
    : 'bg-slate-950/75 border-white/15 text-white placeholder:text-white/40';

  const setHydration = (nextCups: number) => {
    audioEngine.playSoftUiTap(false);
    const clamped = Math.max(0, Math.min(12, nextCups));
    onUpdateRamadanState((prev) => ({
      ...prev,
      hydrationByDay: {
        ...prev.hydrationByDay,
        [selectedDay]: clamped,
      },
    }));
  };

  const patchReflection = (patch: Partial<RamadanDayReflection>) => {
    onUpdateRamadanState((prev) => {
      const existing = prev.reflectionsByDay?.[selectedDay] ?? EMPTY_REFLECTION;
      return {
        ...prev,
        reflectionsByDay: {
          ...prev.reflectionsByDay,
          [selectedDay]: { ...existing, ...patch },
        },
      };
    });
  };

  const addFamilyMember = () => {
    const name = newMemberName.trim();
    if (!name) return;
    audioEngine.playSoftUiTap(false);
    const member: RamadanFamilyMember = {
      id: `fam_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name,
      role: newMemberRole,
      fastedDays: [],
      juzCompleted: 0,
      stars: 0,
    };
    onUpdateRamadanState((prev) => ({
      ...prev,
      familyMembers: [...(prev.familyMembers || []), member],
    }));
    setNewMemberName('');
  };

  const updateFamilyMember = (id: string, fn: (m: RamadanFamilyMember) => RamadanFamilyMember) => {
    audioEngine.playSoftUiTap(false);
    onUpdateRamadanState((prev) => ({
      ...prev,
      familyMembers: (prev.familyMembers || []).map((m) => (m.id === id ? fn(m) : m)),
    }));
  };

  const removeFamilyMember = (id: string) => {
    audioEngine.playSoftUiTap(false);
    onUpdateRamadanState((prev) => ({
      ...prev,
      familyMembers: (prev.familyMembers || []).filter((m) => m.id !== id),
    }));
  };

  const roleLabel = (role: RamadanFamilyMember['role']) => {
    if (role === 'parent') return L('والد/ة', 'Parent', 'Parent');
    if (role === 'spouse') return L('زوج/ة', 'Conjoint', 'Spouse');
    if (role === 'child') return L('بطل صغير', 'Enfant', 'Kid');
    return L('عضو', 'Membre', 'Member');
  };

  return (
    <div className="space-y-4">
      {/* Live Biological & Spiritual Fasting Phase */}
      <div className={`rounded-2xl p-4 border space-y-2.5 ${cardSurface}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="text-3xl">{phaseMeta.emoji}</span>
            <div>
              <p className={`text-[10px] font-bold uppercase ${mutedText}`}>
                {L('المرحلة الروحية والحيوية الآن', 'Phase Biologique & Spirituelle', 'Live Fasting & Spiritual Phase')}
              </p>
              <h3 className={`text-sm sm:text-base font-black ${accentText}`}>
                {L(phaseMeta.titleAr, phaseMeta.titleFr, phaseMeta.titleEn)}
              </h3>
            </div>
          </div>
          {schedule.ramadanFasting.isFastingWindow && (
            <span className="px-2.5 py-1 rounded-full bg-amber-400/20 border border-amber-300/45 font-mono text-xs font-black">
              {phaseInfo.progressPct}%
            </span>
          )}
        </div>
        <p className={`text-xs leading-relaxed ${mutedText}`}>
          {L(phaseMeta.bodyAr, phaseMeta.bodyFr, phaseMeta.bodyEn)}
        </p>
        <p
          className={`text-xs font-bold px-3 py-2 rounded-xl border ${
            isLight
              ? 'bg-emerald-50 border-emerald-400/40 text-emerald-900'
              : 'bg-emerald-500/12 border-emerald-400/30 text-emerald-100'
          }`}
        >
          🌿 {L(phaseMeta.sunnahAr, phaseMeta.sunnahFr, phaseMeta.sunnahEn)}
        </p>
      </div>

      {/* Day Selector */}
      <div className="flex items-center justify-between gap-2">
        <span className={`text-xs font-black ${mutedText}`}>
          {L(
            `سجل اليوم ${formatLocalizedNumber(selectedDay, 'ar')} من رمضان`,
            `Journal du Jour ${selectedDay}`,
            `Ramadan Day ${selectedDay} Log`
          )}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onSelectDay(Math.max(1, selectedDay - 1))}
            className={`p-1.5 rounded-lg border transition ${ghostBtnCls}`}
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <select
            value={selectedDay}
            onChange={(e) => onSelectDay(Number(e.target.value))}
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
            onClick={() => onSelectDay(Math.min(30, selectedDay + 1))}
            className={`p-1.5 rounded-lg border transition ${ghostBtnCls}`}
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 8-Cup Hydration Tracker */}
      <div className={`rounded-2xl p-4 border space-y-3 ${cardSurface}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-black flex items-center gap-2">
            <Droplets className={`w-4 h-4 ${skyText}`} />
            {L('متتبع الترطيب والماء (8 أكواب)', 'Suivi Hydratation (8 verres)', '8-Cup Hydration Tracker')}
          </h3>
          <div className="flex items-center gap-1.5">
            <span className={`font-mono text-sm font-black ${skyText}`}>{cupsToday}/8</span>
            <button
              type="button"
              onClick={() => setHydration(cupsToday - 1)}
              className={`p-1.5 rounded-lg border transition ${ghostBtnCls}`}
              aria-label="-1"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setHydration(cupsToday + 1)}
              className={`px-2.5 py-1 rounded-lg border text-xs font-black transition ${
                isLight
                  ? 'bg-sky-500/15 hover:bg-sky-500/25 border-sky-500/45 text-sky-900'
                  : 'bg-sky-500/25 hover:bg-sky-500/35 border-sky-400/45 text-sky-100'
              }`}
            >
              +1
            </button>
            <button
              type="button"
              onClick={() => setHydration(0)}
              className={`p-1.5 rounded-lg border transition ${
                isLight
                  ? 'border-slate-300 bg-white hover:bg-rose-50 text-slate-700 hover:text-rose-700'
                  : 'border-white/15 hover:bg-rose-500/20 text-white'
              }`}
              aria-label={L('تصفير', 'Réinitialiser', 'Reset')}
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
          {Array.from({ length: 8 }, (_, idx) => idx + 1).map((cup) => {
            const filled = cupsToday >= cup;
            return (
              <button
                key={cup}
                type="button"
                onClick={() => setHydration(filled && cupsToday === cup ? cup - 1 : cup)}
                className={`py-2.5 rounded-xl border text-center transition font-mono text-xs font-bold ${
                  filled
                    ? isLight
                      ? 'bg-sky-500/20 border-sky-500/55 text-sky-950 shadow-sm'
                      : 'bg-sky-500/30 border-sky-300/60 text-sky-100 shadow'
                    : isLight
                      ? 'bg-slate-100 border-slate-300/70 text-slate-500'
                      : 'bg-white/[0.03] border-white/10 text-white/40'
                }`}
              >
                <span className="block text-base">{filled ? '💧' : '○'}</span>
                {cup}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {RAMADAN_HYDRATION_TIPS.map((t) => (
            <p key={t.id} className={`text-[11px] rounded-xl px-2.5 py-1.5 border ${isLight ? 'bg-sky-50 border-sky-200/70' : 'bg-white/[0.03] border-white/10'}`}>
              {t.emoji} {L(t.tipAr, t.tipFr, t.tipEn)}
            </p>
          ))}
        </div>
      </div>

      {/* 30-Day Spiritual Journal & Private Dua Vault */}
      <div className={`rounded-2xl p-4 border space-y-3 ${cardSurface}`}>
        <h3 className="text-sm font-black flex items-center gap-2">
          <PenLine className={`w-4 h-4 ${accentText}`} />
          {L('دفتر الخواطر والدعاء الخاص', 'Journal Spirituel & Invocations', 'Spiritual Journal & Personal Dua Vault')}
        </h3>

        <div className="flex flex-wrap gap-1.5">
          {MOODS.map((m) => {
            const active = reflection.mood === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  audioEngine.playSoftUiTap(false);
                  patchReflection({ mood: m.id });
                }}
                className={`px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                  active ? pillActiveCls : pillInactiveCls
                }`}
              >
                {m.emoji} {L(m.ar, m.fr, m.en)}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
          <label className="space-y-1">
            <span className={`font-bold ${mutedText}`}>{L('نعمة أشكر الله عليها اليوم', 'Gratitude du jour', 'Today’s Gratitude')}</span>
            <textarea
              rows={3}
              value={reflection.gratitude}
              onChange={(e) => patchReflection({ gratitude: e.target.value })}
              placeholder={L('اكتب نعمة أو لحظة شكر...', 'Une bénédiction...', 'A blessing to thank Allah for...')}
              className={`w-full rounded-xl border p-2.5 ${inputCls}`}
            />
          </label>
          <label className="space-y-1">
            <span className={`font-bold ${mutedText}`}>{L('خزنة أدعيتي الخاصة (تحفظ محلياً)', 'Mes invocations privées', 'Private Dua List')}</span>
            <textarea
              rows={3}
              value={reflection.duaList}
              onChange={(e) => patchReflection({ duaList: e.target.value })}
              placeholder={L('أدعو لنفسي وأهلي بـ...', 'Mes demandes sincères...', 'Heartfelt duas for this day...')}
              className={`w-full rounded-xl border p-2.5 ${inputCls}`}
            />
          </label>
          <label className="space-y-1">
            <span className={`font-bold ${mutedText}`}>{L('آية أو فائدة أثّرت فيّ اليوم', 'Leçon coranique du jour', 'Daily Quran Reflection')}</span>
            <textarea
              rows={3}
              value={reflection.lesson}
              onChange={(e) => patchReflection({ lesson: e.target.value })}
              placeholder={L('تدبّر آية أو درس إيماني...', 'Un verset marquant...', 'A verse or insight that moved you...')}
              className={`w-full rounded-xl border p-2.5 ${inputCls}`}
            />
          </label>
        </div>
      </div>

      {/* Family & Kids Ramadan Star Board */}
      <div className={`rounded-2xl p-4 border space-y-3 ${cardSurface}`}>
        <h3 className="text-sm font-black flex items-center gap-2">
          <Users className={`w-4 h-4 ${accentText}`} />
          {L('لوحة نجوم العائلة والأطفال', 'Tableau Étoiles Famille & Enfants', 'Family & Kids Ramadan Star Board')}
        </h3>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <input
            type="text"
            value={newMemberName}
            onChange={(e) => setNewMemberName(e.target.value)}
            placeholder={L('اسم فرد العائلة أو الطفل...', 'Nom...', 'Family member name...')}
            className={`flex-1 min-w-[160px] rounded-xl border px-3 py-2 ${inputCls}`}
          />
          <select
            value={newMemberRole}
            onChange={(e) => setNewMemberRole(e.target.value as RamadanFamilyMember['role'])}
            className={`rounded-xl border px-3 py-2 font-bold ${inputCls}`}
          >
            <option value="child">{L('بطل صغير', 'Enfant', 'Child')}</option>
            <option value="spouse">{L('زوج/ة', 'Conjoint', 'Spouse')}</option>
            <option value="parent">{L('والد/ة', 'Parent', 'Parent')}</option>
            <option value="other">{L('عضو', 'Membre', 'Other')}</option>
          </select>
          <button
            type="button"
            onClick={addFamilyMember}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border font-black transition ${pillActiveCls}`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            {L('إضافة', 'Ajouter', 'Add')}
          </button>
        </div>

        {(ramadanState.familyMembers || []).length === 0 ? (
          <p className={`text-xs text-center py-4 opacity-70 ${mutedText}`}>
            {L(
              'أضف أفراد عائلتك أو أطفالك لتشجيعهم بنجوم الصيام والقرآن اليومية ✨',
              'Ajoutez vos proches pour encourager leur jeûne avec des étoiles ✨',
              'Add family members or kids to motivate them with daily stars ✨'
            )}
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {(ramadanState.familyMembers || []).map((m) => {
              const fastedSelected = m.fastedDays.includes(selectedDay);
              return (
                <div
                  key={m.id}
                  className={`rounded-2xl p-3 border space-y-2 ${isLight ? 'bg-amber-50/60 border-amber-500/25' : 'bg-slate-950/40 border-white/10'}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-black">{m.name}</p>
                      <p className={`text-[10px] font-bold ${mutedText}`}>
                        {roleLabel(m.role)} • {m.fastedDays.length} {L('صيام', 'j', 'd')} • {m.juzCompleted} {L('جزء', 'Juz', 'Juz')}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/45 font-mono text-xs font-black">
                        ⭐ {m.stars}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeFamilyMember(m.id)}
                        className="p-1.5 rounded-lg opacity-60 hover:opacity-100 hover:bg-rose-500/20"
                        aria-label={L('حذف', 'Supprimer', 'Remove')}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={() =>
                        updateFamilyMember(m.id, (cur) => ({
                          ...cur,
                          fastedDays: fastedSelected
                            ? cur.fastedDays.filter((d) => d !== selectedDay)
                            : [...cur.fastedDays, selectedDay].sort((a, b) => a - b),
                        }))
                      }
                      className={`px-2.5 py-1 rounded-full border transition ${
                        fastedSelected
                          ? isLight
                            ? 'bg-emerald-500/15 border-emerald-600/45 text-emerald-900'
                            : 'bg-emerald-500/25 border-emerald-400/50 text-emerald-100'
                          : pillInactiveCls
                      }`}
                    >
                      {fastedSelected ? L(`صام ي${selectedDay} ✓`, `Jeûné J${selectedDay} ✓`, `Fasted D${selectedDay} ✓`) : L(`صيام ي${selectedDay}`, `Jeûner J${selectedDay}`, `Fast D${selectedDay}`)}
                    </button>
                    <button
                      type="button"
                      onClick={() => updateFamilyMember(m.id, (cur) => ({ ...cur, stars: cur.stars + 1 }))}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border transition ${pillActiveCls}`}
                    >
                      <Star className="w-3 h-3" /> +1
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateFamilyMember(m.id, (cur) => ({
                          ...cur,
                          juzCompleted: Math.min(30, cur.juzCompleted + 1),
                        }))
                      }
                      className={`px-2.5 py-1 rounded-full border transition ${
                        isLight
                          ? 'bg-sky-500/15 border-sky-500/40 text-sky-900'
                          : 'bg-sky-500/20 border-sky-400/40 text-sky-100'
                      }`}
                    >
                      📖 +1 {L('جزء', 'Juz', 'Juz')}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
});
