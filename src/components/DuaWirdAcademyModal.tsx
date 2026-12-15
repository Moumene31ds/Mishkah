'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  Flame,
  GraduationCap,
  Heart,
  Palette,
  Plus,
  Search,
  Sparkles,
  Target,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import {
  DUA_MOODS,
  MOOD_DUAS,
  QUIZ_QUESTIONS,
  SPIRITUAL_CHALLENGES,
  TAJWEED_LESSONS,
  type CuratedDuaItem,
  type DuaMoodId,
  type QuizCategory,
} from '@/data/megaV7Data';
import {
  getAcademyRank,
  getTodayKey,
  loadAcademyProfile,
  loadChallengeProgress,
  loadFavoriteDuaIds,
  loadWirdState,
  saveAcademyProfile,
  saveChallengeProgress,
  saveFavoriteDuaIds,
  saveWirdState,
  type AcademyProfile,
  type ChallengeProgressMap,
  type WirdState,
} from '@/lib/v7Store';
import { audioEngine } from '@/lib/audioEngine';
import { useI18n } from '@/lib/i18n';

export type DuaWirdAcademyTab = 'duas' | 'wird' | 'tajweed' | 'quiz';

interface DuaWirdAcademyModalProps {
  open: boolean;
  initialTab?: DuaWirdAcademyTab;
  onClose: () => void;
  onOpenCardStudioWithText?: (text: string, source: string) => void;
}

export const DuaWirdAcademyModal = React.memo(function DuaWirdAcademyModal({
  open,
  initialTab = 'duas',
  onClose,
  onOpenCardStudioWithText,
}: DuaWirdAcademyModalProps) {
  const { locale, dir } = useI18n();
  const isAr = locale === 'ar';
  const isFr = locale === 'fr';
  const L = useCallback(
    (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en),
    [isAr, isFr]
  );

  const [tab, setTab] = useState<DuaWirdAcademyTab>(initialTab);
  const [selectedMood, setSelectedMood] = useState<DuaMoodId | 'all' | 'fav'>('all');
  const [duaQuery, setDuaQuery] = useState('');
  const [favDuas, setFavDuas] = useState<string[]>([]);
  const [duaCounters, setDuaCounters] = useState<Record<string, number>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Wird & Challenges
  const [wirdState, setWirdState] = useState<WirdState>(() => loadWirdState());
  const [newTaskText, setNewTaskText] = useState('');
  const [challenges, setChallenges] = useState<ChallengeProgressMap>(() =>
    loadChallengeProgress()
  );

  // Tajweed & Quiz
  const [academy, setAcademy] = useState<AcademyProfile>(() => loadAcademyProfile());
  const [quizCategory, setQuizCategory] = useState<QuizCategory>('all');
  const [quizIndex, setQuizIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [currentStreak, setCurrentStreak] = useState(0);

  const todayKey = getTodayKey();

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setFavDuas(loadFavoriteDuaIds());
      setWirdState(loadWirdState());
      setChallenges(loadChallengeProgress());
      setAcademy(loadAcademyProfile());
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const filteredDuas = useMemo(() => {
    const q = duaQuery.trim().toLowerCase();
    return MOOD_DUAS.filter((d) => {
      if (selectedMood === 'fav' && !favDuas.includes(d.id)) return false;
      if (selectedMood !== 'all' && selectedMood !== 'fav' && d.mood !== selectedMood) {
        return false;
      }
      if (!q) return true;
      return (
        d.arabic.toLowerCase().includes(q) ||
        d.meaningAr.toLowerCase().includes(q) ||
        d.meaningEn.toLowerCase().includes(q) ||
        d.sourceAr.toLowerCase().includes(q)
      );
    });
  }, [selectedMood, duaQuery, favDuas]);

  const quizPool = useMemo(() => {
    if (quizCategory === 'all') return QUIZ_QUESTIONS;
    return QUIZ_QUESTIONS.filter((q) => q.category === quizCategory);
  }, [quizCategory]);

  const activeQuestion = quizPool[quizIndex % Math.max(1, quizPool.length)];

  if (!open) return null;

  const todayCompleted = wirdState.completionsByDate[todayKey] || [];
  const wirdPct =
    wirdState.tasks.length > 0
      ? Math.round((todayCompleted.length / wirdState.tasks.length) * 100)
      : 0;
  const rank = getAcademyRank(academy.xp);

  const toggleFavDua = (id: string) => {
    audioEngine.playSoftUiTap(false);
    const next = favDuas.includes(id)
      ? favDuas.filter((x) => x !== id)
      : [...favDuas, id];
    setFavDuas(next);
    saveFavoriteDuaIds(next);
  };

  const handleCopyDua = (dua: CuratedDuaItem) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(`${dua.arabic}\n— ${dua.sourceAr}`);
    }
    setCopiedId(dua.id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const toggleWirdTask = (taskId: string) => {
    audioEngine.playSoftUiTap(false);
    const prev = wirdState.completionsByDate[todayKey] || [];
    const nextDay = prev.includes(taskId)
      ? prev.filter((id) => id !== taskId)
      : [...prev, taskId];
    const updated = saveWirdState({
      ...wirdState,
      completionsByDate: {
        ...wirdState.completionsByDate,
        [todayKey]: nextDay,
      },
    });
    setWirdState(updated);
  };

  const addCustomWirdTask = () => {
    const clean = newTaskText.trim();
    if (!clean) return;
    const updated = saveWirdState({
      ...wirdState,
      tasks: [
        ...wirdState.tasks,
        {
          id: `custom-${Date.now()}`,
          labelAr: clean,
          labelEn: clean,
          slot: 'day',
        },
      ],
    });
    setWirdState(updated);
    setNewTaskText('');
  };

  const removeWirdTask = (taskId: string) => {
    const updated = saveWirdState({
      ...wirdState,
      tasks: wirdState.tasks.filter((t) => t.id !== taskId),
    });
    setWirdState(updated);
  };

  const toggleChallengeToday = (challengeId: string) => {
    audioEngine.playSoftUiTap(false);
    const existing = challenges[challengeId] || {
      startedAt: todayKey,
      checkedDates: [],
    };
    const hasToday = existing.checkedDates.includes(todayKey);
    const nextDates = hasToday
      ? existing.checkedDates.filter((d) => d !== todayKey)
      : [...existing.checkedDates, todayKey];
    const nextMap: ChallengeProgressMap = {
      ...challenges,
      [challengeId]: { ...existing, checkedDates: nextDates },
    };
    setChallenges(nextMap);
    saveChallengeProgress(nextMap);
  };

  const toggleMasteredLesson = (lessonId: string) => {
    audioEngine.playSoftUiTap(false);
    const exists = academy.masteredLessons.includes(lessonId);
    const nextLessons = exists
      ? academy.masteredLessons.filter((id) => id !== lessonId)
      : [...academy.masteredLessons, lessonId];
    const nextProfile: AcademyProfile = {
      ...academy,
      masteredLessons: nextLessons,
      xp: exists ? Math.max(0, academy.xp - 25) : academy.xp + 25,
    };
    setAcademy(nextProfile);
    saveAcademyProfile(nextProfile);
  };

  const handleQuizAnswer = (optionIdx: number) => {
    if (selectedAnswer !== null || !activeQuestion) return;
    audioEngine.playSoftUiTap(false);
    setSelectedAnswer(optionIdx);
    const isCorrect = optionIdx === activeQuestion.correctIndex;
    const nextStreak = isCorrect ? currentStreak + 1 : 0;
    setCurrentStreak(nextStreak);
    const nextProfile: AcademyProfile = {
      ...academy,
      xp: academy.xp + (isCorrect ? 30 : 5),
      totalAnswered: academy.totalAnswered + 1,
      totalCorrect: academy.totalCorrect + (isCorrect ? 1 : 0),
      bestStreak: Math.max(academy.bestStreak, nextStreak),
    };
    setAcademy(nextProfile);
    saveAcademyProfile(nextProfile);
  };

  return (
    <div
      dir={dir}
      role="dialog"
      aria-modal="true"
      aria-label={L('موسوعة الأدعية والورد وأكاديمية التجويد', 'Duas, Wird & Académie Tajweed', 'Dua Vault, Smart Wird & Tajweed Academy')}
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center mishkah-modal-backdrop safe-modal-inset p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <LiquidGlassSurface
        layerOrder={3}
        radiusPx={28}
        className="w-full max-w-3xl mobile-sheet-frame mishkah-sheet-enter flex flex-col overflow-hidden rounded-t-[28px] sm:rounded-[28px] text-white"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-400/30 to-emerald-500/30 border border-amber-300/30 flex items-center justify-center">
              <GraduationCap className="w-5 h-5 text-amber-200" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold">
                {L(
                  'موسوعة الأدعية • الورد اليومي • أكاديمية التجويد',
                  'Duas • Wird Quotidien • Académie Tajweed',
                  'Dua Vault • Smart Wird • Tajweed Academy'
                )}
              </h2>
              <p className="text-xs text-white/60">
                {L(
                  `المستوى: ${rank.ar} (${academy.xp} XP) • سلسلة الورد: ${wirdState.streakDays} يوم`,
                  `Rang : ${rank.en} (${academy.xp} XP)`,
                  `Rank: ${rank.en} (${academy.xp} XP) • Wird Streak: ${wirdState.streakDays}d`
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"
            aria-label={L('إغلاق', 'Fermer', 'Close')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-4 gap-1.5 px-4 pt-3 pb-2 border-b border-white/10">
          {[
            { id: 'duas' as const, icon: Heart, ar: 'الأدعية', fr: 'Duas', en: 'Duas' },
            { id: 'wird' as const, icon: Target, ar: 'الورد والتحدي', fr: 'Wird', en: 'Wird & 40d' },
            { id: 'tajweed' as const, icon: BookOpen, ar: 'التجويد', fr: 'Tajweed', en: 'Tajweed' },
            { id: 'quiz' as const, icon: Trophy, ar: 'الاختبارات', fr: 'Quiz', en: 'Quiz' },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  audioEngine.playSoftUiTap(false);
                  setTab(item.id);
                }}
                className={`flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-2xl text-xs sm:text-sm font-semibold transition ${
                  active
                    ? 'bg-amber-400/25 border border-amber-300/45 text-amber-100'
                    : 'bg-white/5 border border-transparent text-white/65 hover:bg-white/10'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{L(item.ar, item.fr, item.en)}</span>
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto mobile-sheet-scroll mobile-modal-scroll-pad p-4 sm:p-5 space-y-4">
          {tab === 'duas' && (
            <>
              {/* Search */}
              <div className="relative">
                <Search className="w-4 h-4 text-white/50 absolute top-1/2 -translate-y-1/2 start-3.5" />
                <input
                  type="text"
                  value={duaQuery}
                  onChange={(e) => setDuaQuery(e.target.value)}
                  placeholder={L(
                    'ابحث عن دعاء أو حالة (هم، رزق، شفاء، استخارة...)',
                    'Rechercher une invocation...',
                    'Search any dua or feeling...'
                  )}
                  className="w-full rounded-2xl bg-white/8 border border-white/12 py-2.5 ps-10 pe-4 text-sm text-white placeholder:text-white/45 focus:outline-none focus:border-amber-300/50"
                />
              </div>

              {/* Mood Pills */}
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedMood('all')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                    selectedMood === 'all'
                      ? 'bg-amber-400/25 border-amber-300/50 text-amber-100'
                      : 'bg-white/5 border-white/10 text-white/70'
                  }`}
                >
                  {L('الكل', 'Tous', 'All')} ({MOOD_DUAS.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedMood('fav')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                    selectedMood === 'fav'
                      ? 'bg-rose-500/25 border-rose-300/50 text-rose-100'
                      : 'bg-white/5 border-white/10 text-white/70'
                  }`}
                >
                  ❤️ {L('المفضلة', 'Favoris', 'Saved')} ({favDuas.length})
                </button>
                {DUA_MOODS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMood(m.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                      selectedMood === m.id
                        ? 'bg-emerald-500/25 border-emerald-300/50 text-emerald-100'
                        : 'bg-white/5 border-white/10 text-white/70 hover:bg-white/10'
                    }`}
                  >
                    {m.emoji} {L(m.ar, m.fr, m.en)}
                  </button>
                ))}
              </div>

              {/* Dua Cards */}
              <div className="space-y-3">
                {filteredDuas.map((dua) => {
                  const count = duaCounters[dua.id] || 0;
                  const done = count >= dua.repeat;
                  const isFav = favDuas.includes(dua.id);
                  return (
                    <div
                      key={dua.id}
                      className="rounded-3xl bg-white/7 border border-white/12 p-4 space-y-3"
                    >
                      <div className="text-lg sm:text-xl font-bold leading-loose text-amber-100 text-right" dir="rtl">
                        {dua.arabic}
                      </div>
                      <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
                        {L(dua.meaningAr, dua.meaningFr, dua.meaningEn)}
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                        <span className="text-[11px] text-emerald-200/80 font-medium">
                          {isAr ? dua.sourceAr : dua.sourceEn}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              audioEngine.playSoftUiTap(false);
                              setDuaCounters((prev) => ({
                                ...prev,
                                [dua.id]: (prev[dua.id] || 0) + 1,
                              }));
                            }}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                              done
                                ? 'bg-emerald-500/30 border-emerald-300/50 text-emerald-100'
                                : 'bg-white/10 border-white/15 text-white hover:bg-white/15'
                            }`}
                          >
                            {done ? '✓ ' : ''}
                            {count} / {dua.repeat}
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleFavDua(dua.id)}
                            className={`p-2 rounded-xl border transition ${
                              isFav
                                ? 'bg-rose-500/25 border-rose-300/50 text-rose-200'
                                : 'bg-white/8 border-white/10 text-white/70'
                            }`}
                            aria-label="Favorite"
                          >
                            <Heart className="w-3.5 h-3.5" fill={isFav ? 'currentColor' : 'none'} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopyDua(dua)}
                            className="p-2 rounded-xl bg-white/8 border border-white/10 text-white/75 hover:bg-white/15"
                            aria-label="Copy"
                          >
                            {copiedId === dua.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-300" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                          {onOpenCardStudioWithText && (
                            <button
                              type="button"
                              onClick={() =>
                                onOpenCardStudioWithText(dua.arabic, dua.sourceAr)
                              }
                              className="px-2.5 py-1.5 rounded-xl bg-amber-400/20 border border-amber-300/40 text-amber-100 text-xs font-semibold flex items-center gap-1"
                            >
                              <Palette className="w-3.5 h-3.5" />
                              {L('بطاقة', 'Carte', 'Card')}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {tab === 'wird' && (
            <div className="space-y-5">
              {/* Daily Wird Progress Header */}
              <div className="rounded-3xl bg-gradient-to-br from-emerald-500/20 via-teal-500/10 to-transparent border border-emerald-300/30 p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-bold text-white flex items-center gap-2">
                    <Flame className="w-4 h-4 text-amber-300" />
                    {L('جدول وِردك اليومي', 'Votre Wird Quotidien', 'Your Daily Wird')}
                  </div>
                  <div className="text-xs text-white/70 mt-1">
                    {L(
                      `أنجزت ${todayCompleted.length} من ${wirdState.tasks.length} اليوم • سلسلة ${wirdState.streakDays} يوم`,
                      `${todayCompleted.length}/${wirdState.tasks.length} aujourd'hui`,
                      `Completed ${todayCompleted.length}/${wirdState.tasks.length} today • ${wirdState.streakDays}d streak`
                    )}
                  </div>
                </div>
                <div className="w-16 h-16 rounded-full border-4 border-emerald-400/40 bg-emerald-500/20 flex items-center justify-center font-mono font-bold text-lg text-emerald-100 shrink-0">
                  {wirdPct}%
                </div>
              </div>

              {/* Wird Checklist */}
              <div className="space-y-2">
                {wirdState.tasks.map((task) => {
                  const checked = todayCompleted.includes(task.id);
                  return (
                    <div
                      key={task.id}
                      className={`flex items-center justify-between gap-2 p-3 rounded-2xl border transition ${
                        checked
                          ? 'bg-emerald-500/15 border-emerald-300/35'
                          : 'bg-white/6 border-white/10'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleWirdTask(task.id)}
                        className="flex-1 flex items-center gap-3 text-start"
                      >
                        <CheckCircle2
                          className={`w-5 h-5 shrink-0 ${
                            checked ? 'text-emerald-300' : 'text-white/30'
                          }`}
                        />
                        <span
                          className={`text-sm font-medium ${
                            checked ? 'line-through text-white/60' : 'text-white'
                          }`}
                        >
                          {isAr ? task.labelAr : task.labelEn}
                        </span>
                      </button>
                      {task.id.startsWith('custom-') && (
                        <button
                          type="button"
                          onClick={() => removeWirdTask(task.id)}
                          className="p-1.5 rounded-lg text-white/40 hover:text-rose-300"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Add Custom Wird Item */}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newTaskText}
                  onChange={(e) => setNewTaskText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') addCustomWirdTask();
                  }}
                  placeholder={L('أضف وِرداً مخصصاً ليومك...', 'Ajouter une tâche...', 'Add a custom daily wird...')}
                  className="flex-1 rounded-2xl bg-white/8 border border-white/15 px-4 py-2.5 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-emerald-300/50"
                />
                <button
                  type="button"
                  onClick={addCustomWirdTask}
                  className="px-4 py-2.5 rounded-2xl bg-emerald-400 text-slate-950 font-bold text-sm flex items-center gap-1"
                >
                  <Plus className="w-4 h-4" />
                  {L('إضافة', 'Ajouter', 'Add')}
                </button>
              </div>

              {/* 40-Day Challenges */}
              <div className="pt-2 space-y-3">
                <div className="text-sm font-bold flex items-center gap-2 text-amber-200">
                  <Sparkles className="w-4 h-4" />
                  {L('تحديات الثبات الإيماني (21 / 30 / 40 يوماً)', 'Défis spirituels', 'Spiritual Transformation Challenges')}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {SPIRITUAL_CHALLENGES.map((ch) => {
                    const prog = challenges[ch.id];
                    const doneDays = prog?.checkedDates.length || 0;
                    const checkedToday = prog?.checkedDates.includes(todayKey) || false;
                    const pct = Math.min(100, Math.round((doneDays / ch.days) * 100));
                    return (
                      <div
                        key={ch.id}
                        className="rounded-3xl bg-white/7 border border-white/12 p-4 flex flex-col justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xl">{ch.emoji}</span>
                            <span className="text-xs font-mono text-amber-200">
                              {doneDays} / {ch.days} {L('يوم', 'j', 'd')}
                            </span>
                          </div>
                          <div className="text-sm font-bold mt-2">
                            {L(ch.ar, ch.fr, ch.en)}
                          </div>
                          <p className="text-xs text-white/65 mt-1">
                            {isAr ? ch.descAr : ch.descEn}
                          </p>
                        </div>

                        <div className="space-y-2">
                          <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                            <div
                              className={`h-full rounded-full bg-gradient-to-r ${ch.accent} transition-all`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleChallengeToday(ch.id)}
                            className={`w-full py-2 rounded-xl text-xs font-bold border transition ${
                              checkedToday
                                ? 'bg-emerald-500/30 border-emerald-300/50 text-emerald-100'
                                : 'bg-white/10 border-white/15 text-white hover:bg-white/15'
                            }`}
                          >
                            {checkedToday
                              ? L('✓ تم تسجيل إنجاز اليوم', '✓ Validé aujourd’hui', '✓ Checked In Today')
                              : L('سجّل إنجاز اليوم +1', 'Valider aujourd’hui +1', 'Check In Today +1')}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'tajweed' && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-white/7 border border-white/12 p-3.5 flex items-center justify-between">
                <div className="text-xs sm:text-sm font-semibold">
                  {L(
                    `الدروس المتقَنة: ${academy.masteredLessons.length} من ${TAJWEED_LESSONS.length}`,
                    `Leçons maîtrisées : ${academy.masteredLessons.length}/${TAJWEED_LESSONS.length}`,
                    `Mastered Lessons: ${academy.masteredLessons.length}/${TAJWEED_LESSONS.length}`
                  )}
                </div>
                <span className="text-xs text-amber-200 font-bold">+25 XP / {L('درس', 'leçon', 'lesson')}</span>
              </div>

              <div className="space-y-3">
                {TAJWEED_LESSONS.map((lesson) => {
                  const mastered = academy.masteredLessons.includes(lesson.id);
                  return (
                    <div
                      key={lesson.id}
                      className="rounded-3xl bg-white/7 border border-white/12 p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[11px] text-white/55">{lesson.categoryAr}</span>
                          <h3 className="text-base font-bold text-white">
                            {isAr ? lesson.titleAr : lesson.titleEn}
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleMasteredLesson(lesson.id)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                            mastered
                              ? 'bg-emerald-500/30 border-emerald-300/50 text-emerald-100'
                              : 'bg-white/10 border-white/15 text-white/80 hover:bg-white/15'
                          }`}
                        >
                          {mastered
                            ? L('✓ متقَن', '✓ Maîtrisé', '✓ Mastered')
                            : L('أتممت الفهم', 'Valider', 'Mark Mastered')}
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {lesson.letters.map((ch) => (
                          <span
                            key={ch}
                            className={`px-2.5 py-1 rounded-lg text-sm font-bold border ${lesson.color}`}
                          >
                            {ch}
                          </span>
                        ))}
                      </div>

                      <p className="text-xs sm:text-sm text-white/80 leading-relaxed">
                        {isAr ? lesson.ruleAr : lesson.ruleEn}
                      </p>

                      <div className="rounded-2xl bg-black/30 border border-white/10 p-3 flex flex-wrap items-center justify-between gap-2">
                        <div className="text-lg font-bold text-amber-200" dir="rtl">
                          {lesson.exampleArabic}
                        </div>
                        <span className="text-[11px] text-white/55">{lesson.exampleSurahAr}</span>
                      </div>

                      <div className="text-xs text-cyan-200/85">
                        💡 {lesson.tipAr}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'quiz' && activeQuestion && (
            <div className="space-y-4">
              {/* Rank & Stats Banner */}
              <div className="rounded-3xl bg-gradient-to-r from-amber-500/20 via-purple-500/15 to-emerald-500/20 border border-amber-300/30 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Award className="w-8 h-8 text-amber-300" />
                  <div>
                    <div className="text-sm font-bold text-amber-100">
                      {isAr ? rank.ar : rank.en}
                    </div>
                    <div className="text-xs text-white/70">
                      {academy.xp} XP • {L('أعلى سلسلة', 'Meilleure série', 'Best streak')}: {academy.bestStreak}
                    </div>
                  </div>
                </div>
                <div className="text-xs font-mono bg-white/10 px-3 py-1.5 rounded-xl">
                  🔥 {L('السلسلة الحالية', 'Série', 'Streak')}: {currentStreak}
                </div>
              </div>

              {/* Category Filter */}
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'all' as const, ar: 'شامل', en: 'All' },
                  { id: 'ayah' as const, ar: 'أكمل الآية والقرآن', en: 'Quran & Ayah' },
                  { id: 'tajweed' as const, ar: 'التجويد', en: 'Tajweed' },
                  { id: 'seerah' as const, ar: 'السيرة النبوية', en: 'Seerah' },
                  { id: 'asma' as const, ar: 'أسماء الله الحسنى', en: 'Asma Al-Husna' },
                ].map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setQuizCategory(cat.id);
                      setQuizIndex(0);
                      setSelectedAnswer(null);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                      quizCategory === cat.id
                        ? 'bg-amber-400/25 border-amber-300/50 text-amber-100'
                        : 'bg-white/5 border-white/10 text-white/70'
                    }`}
                  >
                    {isAr ? cat.ar : cat.en}
                  </button>
                ))}
              </div>

              {/* Question Card */}
              <div className="rounded-3xl bg-white/8 border border-white/15 p-5 space-y-4">
                <div className="text-xs text-white/50 font-mono">
                  {L('سؤال', 'Question', 'Question')} {(quizIndex % quizPool.length) + 1} / {quizPool.length}
                </div>
                <h3 className="text-lg sm:text-xl font-bold leading-relaxed text-white">
                  {isAr ? activeQuestion.questionAr : activeQuestion.questionEn}
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(isAr ? activeQuestion.optionsAr : activeQuestion.optionsEn).map(
                    (opt, idx) => {
                      const answered = selectedAnswer !== null;
                      const isCorrect = idx === activeQuestion.correctIndex;
                      const isChosen = idx === selectedAnswer;
                      let style = 'bg-white/8 border-white/15 hover:bg-white/15 text-white';
                      if (answered) {
                        if (isCorrect) {
                          style = 'bg-emerald-500/30 border-emerald-300 text-emerald-100';
                        } else if (isChosen) {
                          style = 'bg-rose-500/30 border-rose-300 text-rose-100';
                        } else {
                          style = 'bg-white/5 border-white/10 text-white/45';
                        }
                      }
                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={answered}
                          onClick={() => handleQuizAnswer(idx)}
                          className={`p-3.5 rounded-2xl border text-start text-sm font-semibold transition ${style}`}
                        >
                          {opt}
                        </button>
                      );
                    }
                  )}
                </div>

                {selectedAnswer !== null && (
                  <div className="rounded-2xl bg-black/30 border border-white/12 p-4 space-y-3">
                    <div className="text-xs sm:text-sm text-amber-100 leading-relaxed">
                      ✨ {isAr ? activeQuestion.explanationAr : activeQuestion.explanationEn}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedAnswer(null);
                        setQuizIndex((i) => i + 1);
                      }}
                      className="px-5 py-2.5 rounded-xl bg-amber-400 text-slate-950 font-bold text-xs sm:text-sm"
                    >
                      {L('السؤال التالي ←', 'Question suivante →', 'Next Question →')}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </LiquidGlassSurface>
    </div>
  );
});
