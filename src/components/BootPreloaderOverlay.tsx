'use client';

import React, { useEffect, useState } from 'react';
import type { BootProgressSnapshot, BootStageId } from '@/lib/bootPreloader';

interface BootPreloaderOverlayProps {
  snapshot: BootProgressSnapshot;
  exiting: boolean;
  locale: string;
  dir: 'rtl' | 'ltr';
  onSkip: () => void;
}

function getStageLabel(stage: BootStageId, locale: string): string {
  const isFr = locale === 'fr';
  const isUr = locale === 'ur';
  const isEn = locale !== 'ar' && !isUr && !isFr;

  switch (stage) {
    case 'init':
      return isFr
        ? 'Initialisation du moteur Mishkah…'
        : isUr
          ? 'مشکاۃ انجن شروع ہو رہا ہے…'
          : isEn
            ? 'Initializing Mishkah Engine…'
            : 'جارٍ تشغيل محرّك مِشكاة…';
    case 'fonts':
      return isFr
        ? 'Préparation des polices et de l’interface…'
        : isUr
          ? 'فونٹس اور انٹرفیس تیار ہو رہا ہے…'
          : isEn
            ? 'Preparing typography & interface…'
            : 'تجهيز الخطوط والواجهة…';
    case 'storage':
      return isFr
        ? 'Connexion au cache local et aux horaires…'
        : isUr
          ? 'آف لائن ڈیٹا اور اوقاتِ نماز لوڈ ہو رہے ہیں…'
          : isEn
            ? 'Warming offline cache & prayer schedule…'
            : 'تهيئة الذاكرة المحلية والمواقيت…';
    case 'quran':
      return isFr
        ? 'Indexation du Saint Coran (6 236 versets)…'
        : isUr
          ? 'قرآن مجید کی فہرست سازی (6,236 آیات)…'
          : isEn
            ? 'Indexing Holy Quran (6,236 verses)…'
            : 'فهرسة المصحف الشريف (6,236 آية)…';
    case 'modules':
      return isFr
        ? 'Préchargement des écrans essentiels…'
        : isUr
          ? 'بنیادی اسکرینز لوڈ ہو رہی ہیں…'
          : isEn
            ? 'Preloading core screens for 0ms navigation…'
            : 'تحميل الشاشات الأساسية لتنقل فوري…';
    case 'tafsir':
      return isFr
        ? 'Préparation du Tafsir Al-Muyassar…'
        : isUr
          ? 'تفسیر المیسر تیار ہو رہی ہے…'
          : isEn
            ? 'Warming offline Tafsir Al-Muyassar…'
            : 'تجهيز التفسير الميسّر محليًا…';
    case 'ready':
      return isFr
        ? 'Prêt ! Bienvenue sur Mishkah'
        : isUr
          ? 'تیار ہے! مشکاۃ میں خوش آمدید'
          : isEn
            ? 'Ready! Welcome to Mishkah'
            : 'جاهز للدخول الفوري';
  }
}

export function BootPreloaderOverlay({
  snapshot,
  exiting,
  locale,
  dir,
  onSkip,
}: BootPreloaderOverlayProps) {
  const [showSkip, setShowSkip] = useState(false);
  const [isLight, setIsLight] = useState(false);

  useEffect(() => {
    try {
      setIsLight(
        document.documentElement.getAttribute('data-theme') === 'light' ||
          document.documentElement.classList.contains('mishkah-light')
      );
    } catch {
      // ignore
    }
    const timer = window.setTimeout(() => setShowSkip(true), 1800);
    return () => window.clearTimeout(timer);
  }, []);

  const isFr = locale === 'fr';
  const isUr = locale === 'ur';
  const isEn = locale !== 'ar' && !isUr && !isFr;
  const stageText = getStageLabel(snapshot.stage, locale);
  const pct = Math.max(0, Math.min(100, snapshot.progress));

  return (
    <div
      dir={dir}
      className={`fixed inset-0 z-[140] safe-area-shell overflow-y-auto flex flex-col items-center justify-center px-6 transition-opacity duration-300 ease-out ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{
        background: isLight
          ? 'radial-gradient(circle at 50% 35%, rgba(16, 185, 129, 0.14) 0%, rgba(248, 250, 252, 0.98) 54%, #edf2f7 100%)'
          : 'radial-gradient(circle at 50% 35%, rgba(245, 158, 11, 0.14) 0%, rgba(10, 15, 30, 0.98) 52%, #05070e 100%)',
      }}
    >
      <div className="w-full max-w-xs flex flex-col items-center text-center">
        {/* Mishkah Emblem */}
        <div className="relative mb-6 flex items-center justify-center mishkah-float-slow">
          <div
            className="absolute -inset-2 rounded-3xl opacity-55 mishkah-breathe-halo"
            style={{
              background: isLight
                ? 'radial-gradient(circle, rgba(16,185,129,0.34) 0%, rgba(245,158,11,0.18) 65%, transparent 100%)'
                : 'radial-gradient(circle, rgba(251,191,36,0.45) 0%, rgba(56,189,248,0.18) 65%, transparent 100%)',
            }}
          />
          <img
            src="/icons/mishkah-icon-192.png"
            alt="مِشكاة"
            width={76}
            height={76}
            className={`relative w-[76px] h-[76px] rounded-[22px] shadow-2xl object-cover ${
              isLight ? 'ring-1 ring-emerald-500/25' : 'ring-1 ring-amber-300/25'
            }`}
          />
        </div>

        {/* Title (uses <p> instead of duplicate <h1>) */}
        <p className={`text-xl font-bold tracking-tight mb-1 ${isLight ? 'text-slate-900' : 'text-white'}`}>
          {isUr ? 'مشکاۃ' : isFr || isEn ? 'Mishkah' : 'مِشكاة'}
        </p>
        <p role="status" aria-live="polite" className={`text-xs mb-6 min-h-[18px] ${isLight ? 'text-slate-600' : 'text-white/75'}`}>
          {stageText}
        </p>

        {/* Smooth GPU-accelerated Progress Bar (compositor scaleX) */}
        <div className={`w-full h-1.5 rounded-full overflow-hidden ring-1 mishkah-scan-line ${isLight ? 'bg-slate-200 ring-slate-300/70' : 'bg-white/10 ring-white/10'}`}>
          <div
            className="h-full w-full rounded-full origin-left transition-transform duration-200 ease-out will-change-transform"
            style={{
              transform: `scaleX(${pct / 100})`,
              background: isLight
                ? 'linear-gradient(90deg, #059669 0%, #10b981 55%, #d97706 100%)'
                : 'linear-gradient(90deg, rgba(245,158,11,0.95) 0%, rgba(251,191,36,1) 60%, rgba(56,189,248,0.95) 100%)',
            }}
          />
        </div>

        {/* Percentage & Tier indicator */}
        <div className={`w-full flex items-center justify-between mt-2.5 text-[11px] font-mono ${isLight ? 'text-slate-600' : 'text-white/70'}`}>
          <span>
            {snapshot.tier === 'ultra'
              ? isFr
                ? 'Mode Ultra'
                : isEn
                  ? 'Ultra Preload'
                  : 'تهيئة فائقة'
              : snapshot.tier === 'lite'
                ? isFr
                  ? 'Mode Léger'
                  : isEn
                    ? 'Lite Preload'
                    : 'تهيئة خفيفة'
                : isFr
                  ? 'Mode Rapide'
                  : isEn
                    ? 'Smart Preload'
                    : 'تهيئة ذكية'}
          </span>
          <span className={`tabular-nums font-bold ${isLight ? 'text-emerald-700' : 'text-amber-200/80'}`}>{pct}%</span>
        </div>

        {/* Optional Skip button if taking longer than 1.8s */}
        {showSkip && !exiting && (
          <button
            type="button"
            onClick={onSkip}
            className={`mt-6 px-4 py-1.5 rounded-full text-xs font-medium ring-1 transition ${
              isLight
                ? 'text-slate-700 bg-white/85 hover:bg-white ring-slate-300 shadow-sm'
                : 'text-white/75 bg-white/10 hover:bg-white/15 ring-white/15'
            }`}
          >
            {isFr ? 'Entrer maintenant' : isEn ? 'Enter now' : 'دخول فوري'}
          </button>
        )}
      </div>
    </div>
  );
}
