'use client';

import React, { useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, RotateCcw, Sparkles, Volume2, VolumeX, Waves } from 'lucide-react';
import {
  SOUNDSCAPE_PRESETS,
  sakinahAudioEngine,
  type SoundscapePreset,
} from '@/lib/sakinahAudioEngine';
import { SEEDED_ATHKAR, type ThikrCategory } from '@/data/athkar';
import { audioEngine } from '@/lib/audioEngine';
import { formatLocalizedNumber, useI18n } from '@/lib/i18n';

const TV_ATHKAR_TABS: ReadonlyArray<{ id: ThikrCategory; ar: string; fr: string; en: string }> = [
  { id: 'morning', ar: 'أذكار الصباح', fr: 'Matin', en: 'Morning Adhkar' },
  { id: 'evening', ar: 'أذكار المساء', fr: 'Soir', en: 'Evening Adhkar' },
  { id: 'sleep', ar: 'أذكار النوم', fr: 'Sommeil', en: 'Sleep Adhkar' },
  { id: 'afterPrayer', ar: 'بعد الصلاة', fr: 'Après prière', en: 'After Prayer' },
];

export const TVSakinahTheater = React.memo(function TVSakinahTheater() {
  const { locale } = useI18n();
  const isAr = locale === 'ar';
  const isFr = locale === 'fr';
  const L = (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en);

  const [category, setCategory] = useState<ThikrCategory>('morning');
  const [idx, setIdx] = useState(0);
  const [count, setCount] = useState(0);
  const [activePresetId, setActivePresetId] = useState<string | null>(null);

  const items = useMemo(
    () => SEEDED_ATHKAR.filter((item) => item.category === category),
    [category]
  );

  const current = items[idx] ?? items[0];
  const target = current?.targetCount ?? 1;
  const done = count >= target;

  const handleSelectCategory = (cat: ThikrCategory) => {
    setCategory(cat);
    setIdx(0);
    setCount(0);
  };

  const handleIncrement = () => {
    audioEngine.playSoftUiTap(false);
    if (count + 1 >= target) {
      if (idx + 1 < items.length) {
        setIdx((p) => p + 1);
        setCount(0);
      } else {
        setCount(target);
      }
    } else {
      setCount((c) => c + 1);
    }
  };

  const handleApplyPreset = (preset: SoundscapePreset) => {
    if (activePresetId === preset.id) {
      sakinahAudioEngine.stop();
      setActivePresetId(null);
    } else {
      sakinahAudioEngine.applyPreset(preset);
      setActivePresetId(preset.id);
    }
  };

  return (
    <div className="grid grid-cols-12 gap-5 h-full items-stretch">
      {/* Left/Start 8 cols: Remote-Friendly Adhkar Reader */}
      <div className="col-span-12 lg:col-span-8 rounded-[34px] border border-sky-300/20 bg-white/[0.06] backdrop-blur-2xl p-7 flex flex-col justify-between shadow-[0_24px_80px_rgba(0,0,0,0.45)]">
        {/* Category Pills */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {TV_ATHKAR_TABS.map((tab) => {
              const active = category === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-tv-focusable="true"
                  onClick={() => handleSelectCategory(tab.id)}
                  className={`mishkah-tv-focusable px-4 py-2.5 rounded-2xl border text-sm font-bold ${
                    active
                      ? 'bg-sky-400/25 border-sky-300/65 text-white'
                      : 'bg-white/[0.05] border-white/12 text-white/75'
                  }`}
                >
                  {L(tab.ar, tab.fr, tab.en)}
                </button>
              );
            })}
          </div>
          <span className="text-sm font-bold text-white/60">
            {formatLocalizedNumber(idx + 1, locale)} / {formatLocalizedNumber(Math.max(1, items.length), locale)}
          </span>
        </div>

        {/* Giant Thikr Text */}
        <div className="my-6 flex-1 flex flex-col items-center justify-center text-center px-4">
          {current && (
            <>
              <p
                dir="rtl"
                className="font-quran text-[clamp(1.65rem,3vw,2.9rem)] leading-[1.95] text-white max-w-4xl"
              >
                {current.arabicText}
              </p>
              {current.virtue && (
                <p className="mt-4 text-base lg:text-lg text-sky-200/80 max-w-3xl">
                  {current.virtue}
                </p>
              )}
            </>
          )}
        </div>

        {/* Remote OK Counter Controls */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-white/10">
          <button
            type="button"
            data-tv-focusable="true"
            onClick={() => {
              setIdx((p) => Math.max(0, p - 1));
              setCount(0);
            }}
            className="mishkah-tv-focusable px-5 py-3.5 rounded-2xl bg-white/[0.08] border border-white/15 text-white font-bold inline-flex items-center gap-2"
          >
            <ChevronRight className="w-5 h-5" />
            <span>{L('السابق', 'Précédent', 'Previous')}</span>
          </button>

          <button
            type="button"
            data-tv-focusable="true"
            data-tv-autofocus="true"
            onClick={handleIncrement}
            className={`mishkah-tv-focusable px-9 py-4 rounded-2xl font-black text-xl inline-flex items-center gap-3 shadow-lg ${
              done
                ? 'bg-emerald-400 text-slate-950'
                : 'bg-gradient-to-r from-sky-400 to-emerald-300 text-slate-950'
            }`}
          >
            {done ? <Check className="w-6 h-6" /> : <Sparkles className="w-6 h-6" />}
            <span>
              {L('اضغط OK للتسبيح', 'Appuyez OK', 'Press OK to Count')} (
              {formatLocalizedNumber(count, locale)} / {formatLocalizedNumber(target, locale)})
            </span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              data-tv-focusable="true"
              onClick={() => setCount(0)}
              className="mishkah-tv-focusable p-3.5 rounded-2xl bg-white/[0.08] border border-white/15 text-white/80"
              aria-label={L('تصفير', 'Réinitialiser', 'Reset')}
            >
              <RotateCcw className="w-5 h-5" />
            </button>
            <button
              type="button"
              data-tv-focusable="true"
              onClick={() => {
                setIdx((p) => Math.min(items.length - 1, p + 1));
                setCount(0);
              }}
              className="mishkah-tv-focusable px-5 py-3.5 rounded-2xl bg-white/[0.08] border border-white/15 text-white font-bold inline-flex items-center gap-2"
            >
              <span>{L('التالي', 'Suivant', 'Next')}</span>
              <ChevronLeft className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Right/End 4 cols: Sakinah Procedural Ambient Soundscapes */}
      <div className="col-span-12 lg:col-span-4 rounded-[34px] border border-white/15 bg-white/[0.05] backdrop-blur-2xl p-6 flex flex-col justify-between gap-4">
        <div>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5 text-xl font-black text-white">
              <Waves className="w-6 h-6 text-emerald-300" />
              <span>{L('أجواء السكينة', 'Ambiances Sakinah', 'Sakinah Soundscapes')}</span>
            </div>
            {activePresetId && (
              <button
                type="button"
                data-tv-focusable="true"
                onClick={() => {
                  sakinahAudioEngine.stop();
                  setActivePresetId(null);
                }}
                className="mishkah-tv-focusable p-2.5 rounded-xl bg-rose-500/20 border border-rose-300/40 text-rose-100"
                aria-label={L('كتم', 'Muet', 'Mute')}
              >
                <VolumeX className="w-5 h-5" />
              </button>
            )}
          </div>

          <div className="flex flex-col gap-3">
            {SOUNDSCAPE_PRESETS.map((preset) => {
              const isPlaying = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  data-tv-focusable="true"
                  onClick={() => handleApplyPreset(preset)}
                  className={`mishkah-tv-focusable rounded-2xl p-4 border text-start flex items-center justify-between gap-3 ${
                    isPlaying
                      ? 'bg-emerald-400/20 border-emerald-300/60 text-white'
                      : 'bg-white/[0.04] border-white/12 text-white/85'
                  }`}
                >
                  <div>
                    <div className="text-base font-black">
                      {L(preset.ar, preset.fr, preset.en)}
                    </div>
                    <div className="text-xs text-white/55 mt-0.5">
                      {isPlaying
                        ? L('يعمل الآن بهدوء…', 'En lecture…', 'Playing softly…')
                        : L('اضغط للتشغيل الفوري دون إنترنت', 'Audio hors-ligne', 'Offline procedural audio')}
                    </div>
                  </div>
                  <Volume2
                    className={`w-5 h-5 shrink-0 ${
                      isPlaying ? 'text-emerald-300 animate-pulse' : 'text-white/40'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/30 p-4 text-xs text-white/65 leading-relaxed">
          {L(
            'تُنتَج أصوات السكينة محلياً عبر معالج Web Audio بدون استهلاك إنترنت لتبقى شاشة المنزل هادئة ومطمئنة طوال اليوم.',
            'Les ambiances sont synthétisées localement hors-ligne pour un salon paisible 24h/24.',
            'Soundscapes are synthesized 100% offline via Web Audio for peaceful 24/7 living room ambiance.'
          )}
        </div>
      </div>
    </div>
  );
});
