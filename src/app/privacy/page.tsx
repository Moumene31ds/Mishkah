'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Globe2, ShieldCheck } from 'lucide-react';
import { getPrivacyPolicy } from '@/data/privacyPolicy';
import type { AppLocale } from '@/data/translations';

function getLocaleDir(locale: AppLocale): 'rtl' | 'ltr' {
  return locale === 'ar' || locale === 'ur' ? 'rtl' : 'ltr';
}

export default function PrivacyPolicyPage() {
  const [locale, setLocale] = useState<AppLocale>('ar');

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
    } catch {
      // Ignore storage access restriction
    }
  }, []);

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
      className="min-h-[100dvh] safe-area-shell bg-gradient-to-b from-[#060913] via-[#0a1124] to-[#060811] text-white px-4 py-8 sm:py-12"
    >
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white/10 hover:bg-white/15 border border-white/20 text-xs font-bold text-white transition"
          >
            <BackIcon className="w-4 h-4 text-amber-300" />
            <span>{doc.backLabel}</span>
          </Link>

          <div className="inline-flex items-center gap-1 p-1 rounded-full bg-white/10 border border-white/15">
            <Globe2 className="w-3.5 h-3.5 text-emerald-300 mx-1.5" />
            {(['ar', 'fr', 'en'] as const).map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => handleSelectLocale(lang)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition ${
                  locale === lang
                    ? 'bg-emerald-400/25 text-emerald-100 border border-emerald-300/40'
                    : 'text-white/70 hover:text-white'
                }`}
              >
                {lang.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        <header className="rounded-3xl bg-white/[0.06] border border-white/15 backdrop-blur-xl p-6 sm:p-8 space-y-3 shadow-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-300/40 text-emerald-100 text-[11px] font-bold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{doc.badgeText}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-amber-100">
            {doc.title}
          </h1>
          <p className="text-sm text-white/80 leading-relaxed">{doc.subtitle}</p>
          <p className="text-xs text-white/55">{doc.effectiveDate}</p>
        </header>

        <div className="space-y-4">
          {doc.sections.map((section) => (
            <section
              key={section.id}
              className="rounded-3xl bg-white/[0.045] border border-white/12 p-5 sm:p-6 space-y-3"
            >
              <h2 className="text-base sm:text-lg font-bold text-white">{section.title}</h2>
              <p className="text-xs sm:text-sm text-white/80 leading-relaxed">{section.body}</p>
              {section.bullets && section.bullets.length > 0 && (
                <ul className="space-y-2 pt-1 text-xs sm:text-[13px] text-white/75 leading-relaxed list-disc ps-5">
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
