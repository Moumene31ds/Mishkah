'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  APP_LOCALES_META,
  isRtlLocale,
  isSupportedLocale,
  pickLocaleText,
  UI_STRINGS,
  type AppLocale,
  type AppLocaleMeta,
  type UIStrings,
} from '@/data/translations';
import { getSetting, setSetting } from '@/lib/offlineStore';

interface I18nContextValue {
  locale: AppLocale;
  dir: 'rtl' | 'ltr';
  isRtl: boolean;
  setLocale: (next: AppLocale) => void;
  t: UIStrings;
  intlLocale: string;
  availableLocales: AppLocaleMeta[];
  L: (map: {
    ar: string;
    en: string;
    fr?: string;
    tr?: string;
    id?: string;
    ur?: string;
  }) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

const LOCALE_STORAGE_KEY = 'mishkah_app_locale';

function detectBrowserPreferredLocale(): AppLocale {
  if (typeof navigator === 'undefined') return 'ar';
  const candidates = [
    ...(Array.isArray(navigator.languages) ? navigator.languages : []),
    navigator.language,
  ].filter(Boolean);

  for (const raw of candidates) {
    const code = String(raw).toLowerCase().split('-')[0];
    if (isSupportedLocale(code)) {
      return code;
    }
  }
  return 'ar';
}

function syncAndroidPerAppLocale(next: AppLocale) {
  if (typeof window === 'undefined') return;
  try {
    const bridge = (
      window as unknown as {
        MishkahNativeOS?: { setAppLanguage?: (langTag: string) => void };
      }
    ).MishkahNativeOS;
    bridge?.setAppLanguage?.(next);
  } catch {
    // Ignore when running on web or unsupported OS
  }
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<AppLocale>(() => {
    if (typeof document !== 'undefined') {
      const htmlLang = document.documentElement.lang;
      if (isSupportedLocale(htmlLang)) return htmlLang;
    }
    return 'ar';
  });
  const userSelectedRef = useRef(false);

  const applyDomLocale = useCallback((next: AppLocale) => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = next;
      document.documentElement.dir = isRtlLocale(next) ? 'rtl' : 'ltr';
      document.title = UI_STRINGS[next].metaTitle;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    let initial: AppLocale = 'ar';
    let hasExplicitStored = false;
    if (typeof window !== 'undefined') {
      try {
        const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
        if (isSupportedLocale(stored)) {
          initial = stored;
          hasExplicitStored = true;
        } else {
          initial = detectBrowserPreferredLocale();
        }
      } catch {
        initial = detectBrowserPreferredLocale();
      }
    }
    if (!userSelectedRef.current) {
      setLocaleState((prev) => (prev === initial ? prev : initial));
      applyDomLocale(initial);
      syncAndroidPerAppLocale(initial);
    }

    void getSetting<AppLocale | null>('appLocale', null).then((saved) => {
      if (cancelled || userSelectedRef.current) return;
      if (isSupportedLocale(saved)) {
        setLocaleState((prev) => (prev === saved ? prev : saved));
        applyDomLocale(saved);
        if (saved !== initial) {
          syncAndroidPerAppLocale(saved);
        }
        try {
          window.localStorage.setItem(LOCALE_STORAGE_KEY, saved);
        } catch {
          // Ignore storage error
        }
      } else if (!hasExplicitStored) {
        setLocaleState((prev) => (prev === initial ? prev : initial));
        applyDomLocale(initial);
      }
    });

    const onRestored = (ev: Event) => {
      const next = (ev as CustomEvent<{ locale?: string }>).detail?.locale;
      if (isSupportedLocale(next)) {
        userSelectedRef.current = true;
        setLocaleState(next);
        applyDomLocale(next);
        syncAndroidPerAppLocale(next);
        try {
          window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
        } catch {
          // Ignore storage error
        }
      }
    };
    window.addEventListener('mishkah-locale-restored', onRestored);
    return () => {
      cancelled = true;
      window.removeEventListener('mishkah-locale-restored', onRestored);
    };
  }, [applyDomLocale]);

  const setLocale = useCallback(
    (next: AppLocale) => {
      if (!isSupportedLocale(next)) return;
      userSelectedRef.current = true;
      setLocaleState(next);
      applyDomLocale(next);
      syncAndroidPerAppLocale(next);
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
        } catch {
          // Ignore storage error
        }
      }
      void setSetting('appLocale', next);
    },
    [applyDomLocale]
  );

  const rtl = isRtlLocale(locale);
  const dir: 'rtl' | 'ltr' = rtl ? 'rtl' : 'ltr';

  const L = useCallback(
    (map: {
      ar: string;
      en: string;
      fr?: string;
      tr?: string;
      id?: string;
      ur?: string;
    }) => pickLocaleText(locale, map),
    [locale]
  );

  const ctxValue = useMemo<I18nContextValue>(
    () => ({
      locale,
      dir,
      isRtl: rtl,
      setLocale,
      t: UI_STRINGS[locale],
      intlLocale: UI_STRINGS[locale].intlLocale,
      availableLocales: APP_LOCALES_META,
      L,
    }),
    [locale, dir, rtl, setLocale, L]
  );

  return (
    <I18nContext.Provider value={ctxValue}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    return {
      locale: 'ar',
      dir: 'rtl',
      isRtl: true,
      setLocale: () => {},
      t: UI_STRINGS.ar,
      intlLocale: UI_STRINGS.ar.intlLocale,
      availableLocales: APP_LOCALES_META,
      L: (map) => map.ar,
    };
  }
  return ctx;
}

const NUMBER_FORMATTER_CACHE = new Map<string, Intl.NumberFormat>();

export function formatLocalizedNumber(
  value: number,
  locale: AppLocale
): string {
  const tag = UI_STRINGS[locale]?.intlLocale || 'ar-EG';
  try {
    let fmt = NUMBER_FORMATTER_CACHE.get(tag);
    if (!fmt) {
      fmt = new Intl.NumberFormat(tag);
      NUMBER_FORMATTER_CACHE.set(tag, fmt);
    }
    return fmt.format(value);
  } catch {
    return String(value);
  }
}
