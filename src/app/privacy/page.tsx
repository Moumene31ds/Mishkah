'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Globe2, Moon, ShieldCheck, Sun } from 'lucide-react';
import { getPrivacyPolicy } from '@/data/privacyPolicy';
import type { AppLocale } from '@/data/translations';
import { runThemeTransition } from '@/lib/motionSystem';

function getLocaleDir(locale: AppLocale): 'rtl' | 'ltr' {
  return locale === 'ar' || locale === 'ur' ? 'rtl' : 'ltr';
}

export default function PrivacyPolicyPage() {
  const [locale, setLocale] = useState<AppLocale>('ar');
  const [themeMode, setThemeMode] = useState<'dark' | 'light'>('dark');

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('mishkah_app_locale');
      if (
        saved === 'fr' ||
        saved === 'en' ||
        saved === 'ar' ||
        saved === 'tr' ||
        saved === 'id' ||
        saved === 'ur'
      ) {
        setLocale(saved);
        document.documentElement.lang = saved;
        document.documentElement.dir = getLocaleDir(saved);
      }
      const th = window.localStorage.getItem('mishkah_theme_mode');
      if (th === 'light' || th === 'dark') {
        setThemeMode(th);
        document.documentElement.setAttribute('data-theme', th);
        document.documentElement.classList.toggle('mishkah-light', th === 'light');
        document.documentElement.style.colorScheme = th;
      }
    } catch {
      // Ignore storage access restriction
    }
  }, []);

  const toggleTheme = (e: React.MouseEvent<HTMLButtonElement>) => {
    const next = themeMode === 'dark' ? 'light' : 'dark';
    runThemeTransition(
      () => {
        setThemeMode(next);
        document.documentElement.setAttribute('data-theme', next);
        document.documentElement.classList.toggle('mishkah-light', next === 'light');
        document.documentElement.style.colorScheme = next;
        try {
          window.localStorage.setItem('mishkah_theme_mode', next);
        } catch {
          // ignore
        }
      },
      { x: e.clientX, y: e.clientY }
    );
  };

  const isLight = themeMode === 'light';

  const handleSelectLocale = (next: AppLocale) => {
    setLocale(next);
    document.documentElement.lang = next;
    document.documentElement.dir = getLocaleDir(next);
    try {
      window.localStorage.setItem('mishkah_app_locale', next);
    } catch {
      // Ignore storage restriction in private browsing
    }
  };

  const doc = getPrivacyPolicy(locale);
  const dir = getLocaleDir(locale);
  const BackIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;

  return (
    <main
      dir={dir}
      className={`min-h-[100dvh] safe-area-shell px-4 py-8 sm:py-12 transition-colors duration-300 ${
        isLight
          ? 'bg-gradient-to-b from-[#f8fafc] via-[#f1f5f9] to-[#e8eff6] text-slate-900'
          : 'bg-gradient-to-b from-[#060913] via-[#0a1124] to-[#060811] text-white'
      }`}
    >
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full border text-xs font-bold transition ${
              isLight
                ? 'bg-white/85 hover:bg-white border-slate-200 text-slate-800 shadow-sm'
                : 'bg-white/10 hover:bg-white/15 border-white/20 text-white'
            }`}
          >
            <BackIcon className={`w-4 h-4 ${isLight ? 'text-emerald-600' : 'text-amber-300'}`} />
            <span>{doc.backLabel}</span>
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isLight ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
              className={`inline-flex items-center justify-center w-9 h-9 rounded-full border transition ${
                isLight
                  ? 'bg-white/90 hover:bg-white border-slate-200 text-amber-600 shadow-sm'
                  : 'bg-white/10 hover:bg-white/15 border-white/15 text-amber-300'
              }`}
            >
              {isLight ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            <div
              className={`inline-flex items-center gap-1 p-1 rounded-full border ${
                isLight
                  ? 'bg-white/90 border-slate-200 shadow-sm'
                  : 'bg-white/10 border-white/15'
              }`}
            >
              <Globe2 className={`w-3.5 h-3.5 mx-1.5 ${isLight ? 'text-emerald-600' : 'text-emerald-300'}`} />
              {(['ar', 'fr', 'en'] as const).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => handleSelectLocale(lang)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition ${
                    locale === lang
                      ? isLight
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'bg-emerald-400/25 text-emerald-100 border border-emerald-300/40'
                      : isLight
                        ? 'text-slate-600 hover:text-slate-900'
                        : 'text-white/70 hover:text-white'
                  }`}
                >
                  {lang.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        </div>

        <header
          className={`rounded-3xl border backdrop-blur-xl p-6 sm:p-8 space-y-3 ${
            isLight
              ? 'bg-white/90 border-slate-200/80 shadow-[0_18px_44px_rgba(15,23,42,0.08)]'
              : 'bg-white/[0.06] border-white/15 shadow-2xl'
          }`}
        >
          <div
            className={`inline-flex items-center gap-2 px-3 py-1 rounded-full border text-[11px] font-bold ${
              isLight
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-emerald-500/20 border-emerald-300/40 text-emerald-100'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{doc.badgeText}</span>
          </div>
          <h1
            className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${
              isLight ? 'text-slate-900' : 'text-amber-100'
            }`}
          >
            {doc.title}
          </h1>
          <p className={`text-sm leading-relaxed ${isLight ? 'text-slate-600' : 'text-white/80'}`}>
            {doc.subtitle}
          </p>
          <p className={`text-xs ${isLight ? 'text-slate-500' : 'text-white/55'}`}>{doc.effectiveDate}</p>
        </header>

        <div className="space-y-4">
          {doc.sections.map((section) => (
            <section
              key={section.id}
              className={`rounded-3xl border p-5 sm:p-6 space-y-3 transition-shadow ${
                isLight
                  ? 'bg-white/85 border-slate-200/80 shadow-sm hover:shadow-md'
                  : 'bg-white/[0.045] border-white/12'
              }`}
            >
              <h2 className={`text-base sm:text-lg font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                {section.title}
              </h2>
              <p className={`text-xs sm:text-sm leading-relaxed ${isLight ? 'text-slate-700' : 'text-white/80'}`}>
                {section.body}
              </p>
              {section.bullets && section.bullets.length > 0 && (
                <ul
                  className={`space-y-2 pt-1 text-xs sm:text-[13px] leading-relaxed list-disc ps-5 ${
                    isLight ? 'text-slate-600' : 'text-white/75'
                  }`}
                >
                  {section.bullets.map((bullet, idx) => (
                    <li key={idx}>{bullet}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
