'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Cloud,
  Compass,
  Crosshair,
  Globe,
  Hand,
  Image as ImageIcon,
  Loader2,
  Lock,
  MapPin,
  Moon,
  MoonStar,
  Navigation,
  Play,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Square,
  Sun,
  UserRound,
  Users,
  Volume2,
  WifiOff,
  X,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import type { AppLocale } from '@/data/translations';
import {
  signInWithGooglePro,
  type MishkahGoogleUser,
} from '@/lib/googleAuthEngine';
import {
  computePrayerSnapshot,
  formatClockAr,
} from '@/lib/prayerEngine';
import type { GeoLocationRecord } from '@/lib/locationEngine';
import { MUEZZINS } from '@/data/muezzins';
import { SACRED_BACKDROP_TEMPLATES } from '@/data/sacredBackdrops';
import { audioEngine } from '@/lib/audioEngine';
import {
  getTimeAwareGreeting,
  loadOnboardingProfile,
  ONBOARDING_STARTER_BACKDROPS,
  QUICK_ONBOARDING_CITIES,
  saveOnboardingProfile,
  SPIRITUAL_INTENTS,
  type SpiritualIntentId,
} from '@/lib/onboardingEngine';

export const ONBOARDING_STORAGE_KEY = 'mishkah_onboarding_completed_v1';
export const ONBOARDING_GUEST_KEY = 'mishkah_guest_mode_v1';

interface FirstRunOnboardingOverlayProps {
  themeMode: 'dark' | 'light';
  onSelectThemeMode: (mode: 'dark' | 'light') => void;
  googleUser: MishkahGoogleUser | null;
  onGoogleUserChanged: (user: MishkahGoogleUser | null) => void;
  onSyncNow?: () => Promise<{ ok: boolean; error?: string; syncedAt?: number }>;
  onComplete: (result: { mode: 'google' | 'guest' }) => void;
  // v7.14.0 Cinematic Welcome v2.0 Extensions (all optional for backward compatibility)
  isRamadanMode?: boolean;
  isReplayMode?: boolean;
  onCloseReplay?: () => void;
  location?: GeoLocationRecord;
  onSelectLocation?: (loc: GeoLocationRecord) => void;
  onRequestGps?: () => Promise<void> | void;
  isLocatingGps?: boolean;
  selectedBackdropId?: string;
  onSelectBackdrop?: (backdropId: string) => void;
  selectedMuezzinId?: string;
  onSelectMuezzin?: (muezzinId: string) => void;
}

type PillarId = 'lens' | 'quran' | 'worship' | 'qibla' | 'ramadan_ai';

const TOTAL_STEPS = 6;

function GoogleBrandIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 5.04c1.66 0 3.16.57 4.34 1.69l3.25-3.25C17.61 1.64 15.05.5 12 .5 7.31.5 3.26 3.19 1.29 7.11l3.78 2.93C5.96 7.14 8.73 5.04 12 5.04z"
      />
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.74-2.4 3.59l3.71 2.88c2.17-2 3.71-4.95 3.71-8.71z"
      />
      <path
        fill="#FBBC05"
        d="M5.07 14.04A7.01 7.01 0 0 1 4.7 12c0-.71.13-1.4.37-2.04L1.29 7.03A11.49 11.49 0 0 0 .5 12c0 1.86.45 3.62 1.29 5.17l3.28-3.13z"
      />
      <path
        fill="#34A853"
        d="M12 23.5c3.1 0 5.71-1.03 7.61-2.79l-3.71-2.88c-1.03.69-2.35 1.1-3.9 1.1-3.27 0-6.04-2.1-6.93-4.98l-3.78 2.93C3.26 20.81 7.31 23.5 12 23.5z"
      />
    </svg>
  );
}

function triggerSoftHaptic() {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(10);
    }
  } catch {
    // Ignore unsupported devices
  }
}

export function FirstRunOnboardingOverlay({
  themeMode,
  onSelectThemeMode,
  googleUser,
  onGoogleUserChanged,
  onSyncNow,
  onComplete,
  isRamadanMode = false,
  isReplayMode = false,
  onCloseReplay,
  location,
  onSelectLocation,
  onRequestGps,
  isLocatingGps = false,
  selectedBackdropId,
  onSelectBackdrop,
  selectedMuezzinId,
  onSelectMuezzin,
}: FirstRunOnboardingOverlayProps) {
  const { locale, dir, isRtl, setLocale, availableLocales, L } = useI18n();
  const isLight = themeMode === 'light';
  const isAr = locale === 'ar';
  const isFr = locale === 'fr';

  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);
  const [activePillar, setActivePillar] = useState<PillarId>(
    isRamadanMode ? 'ramadan_ai' : 'lens'
  );
  const [pillarTouched, setPillarTouched] = useState(false);
  const [miniTasbihCount, setMiniTasbihCount] = useState(0);
  const [miniTasbihPulse, setMiniTasbihPulse] = useState(false);

  // Personalization state (seeded from saved profile or current app state)
  const [selectedCityId, setSelectedCityId] = useState<string>(() => {
    const saved = loadOnboardingProfile();
    if (saved.preferredCityId) return saved.preferredCityId;
    if (location?.cityAr) {
      const match = QUICK_ONBOARDING_CITIES.find(
        (c) =>
          c.cityAr === location.cityAr ||
          (location.cityEn && c.cityEn.toLowerCase() === location.cityEn.toLowerCase())
      );
      if (match) return match.id;
    }
    return 'makkah';
  });
  const [localBackdropId, setLocalBackdropId] = useState<string>(
    selectedBackdropId || (isRamadanMode ? 'ramadan-lanterns' : 'kaaba-night')
  );
  const [selectedIntents, setSelectedIntents] = useState<SpiritualIntentId[]>(() => {
    const saved = loadOnboardingProfile();
    if (isRamadanMode && !saved.intents.includes('ramadan_prep')) {
      return [...saved.intents, 'ramadan_prep'];
    }
    return saved.intents;
  });
  const [dailyQuranPages, setDailyQuranPages] = useState<5 | 10 | 20>(
    () => loadOnboardingProfile().dailyQuranPages
  );
  const [localMuezzinId, setLocalMuezzinId] = useState<string>(
    selectedMuezzinId || 'ali-mulla'
  );
  const [previewingMuezzinId, setPreviewingMuezzinId] = useState<string | null>(null);

  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [exiting, setExiting] = useState(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const isSignedInGoogle = Boolean(googleUser && !googleUser.isAnonymous);

  // Sync controlled backdrop/muezzin when provided
  useEffect(() => {
    if (selectedBackdropId) setLocalBackdropId(selectedBackdropId);
  }, [selectedBackdropId]);

  useEffect(() => {
    if (selectedMuezzinId) setLocalMuezzinId(selectedMuezzinId);
  }, [selectedMuezzinId]);

  // Stop any Muezzin sample playback on unmount or leaving step 4
  const stopSampleAudio = useCallback(() => {
    try {
      audioEngine.stopAdhan();
    } catch {
      // ignore
    }
    setPreviewingMuezzinId(null);
  }, []);

  useEffect(() => {
    if (step !== 4 && previewingMuezzinId) {
      stopSampleAudio();
    }
  }, [step, previewingMuezzinId, stopSampleAudio]);

  useEffect(() => {
    return () => {
      try {
        audioEngine.stopAdhan();
      } catch {
        // ignore
      }
    };
  }, []);

  const goToStep = useCallback(
    (next: number) => {
      const clamped = Math.max(0, Math.min(TOTAL_STEPS - 1, next));
      if (clamped === step) return;
      triggerSoftHaptic();
      setDirection(clamped > step ? 1 : -1);
      setStep(clamped);
    },
    [step]
  );

  const handleNext = useCallback(() => {
    if (step < TOTAL_STEPS - 1) goToStep(step + 1);
  }, [step, goToStep]);

  const handlePrev = useCallback(() => {
    if (step > 0) goToStep(step - 1);
  }, [step, goToStep]);

  const persistProfile = useCallback(() => {
    saveOnboardingProfile({
      intents: selectedIntents,
      dailyQuranPages,
      preferredCityId: selectedCityId,
      preferredBackdropId: localBackdropId,
      preferredMuezzinId: localMuezzinId,
      completedAt: Date.now(),
    });
  }, [selectedIntents, dailyQuranPages, selectedCityId, localBackdropId, localMuezzinId]);

  const finishOnboarding = useCallback(
    (mode: 'google' | 'guest') => {
      if (exiting) return;
      triggerSoftHaptic();
      stopSampleAudio();
      persistProfile();
      setExiting(true);
      try {
        window.localStorage.setItem(ONBOARDING_STORAGE_KEY, '1');
        if (mode === 'guest') {
          window.localStorage.setItem(ONBOARDING_GUEST_KEY, '1');
        } else {
          window.localStorage.removeItem(ONBOARDING_GUEST_KEY);
        }
      } catch {
        // Ignore storage errors
      }
      window.setTimeout(() => {
        if (isReplayMode && onCloseReplay) {
          onCloseReplay();
        } else {
          onComplete({ mode });
        }
      }, 320);
    },
    [exiting, isReplayMode, onCloseReplay, onComplete, persistProfile, stopSampleAudio]
  );

  // Keyboard navigation + Escape in replay mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'Escape' && isReplayMode && onCloseReplay) {
        stopSampleAudio();
        onCloseReplay();
        return;
      }
      if (e.key === 'ArrowRight') {
        if (isRtl) handlePrev();
        else handleNext();
      } else if (e.key === 'ArrowLeft') {
        if (isRtl) handleNext();
        else handlePrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleNext, handlePrev, isReplayMode, isRtl, onCloseReplay, stopSampleAudio]);

  // Lock background scroll while onboarding is active
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  // Auto-cycle pillar preview gently on Step 1 until user interacts
  useEffect(() => {
    if (step !== 1 || pillarTouched) return;
    const order: PillarId[] = ['lens', 'quran', 'worship', 'qibla', 'ramadan_ai'];
    const id = window.setInterval(() => {
      setActivePillar((curr) => order[(order.indexOf(curr) + 1) % order.length]);
    }, 4500);
    return () => window.clearInterval(id);
  }, [step, pillarTouched]);

  const handleGoogleConnect = useCallback(async () => {
    if (authBusy) return;
    triggerSoftHaptic();
    setAuthBusy(true);
    setAuthError(null);
    try {
      const res = await signInWithGooglePro({ locale });
      if (res.ok && res.user) {
        onGoogleUserChanged(res.user);
        if (onSyncNow) {
          void onSyncNow().catch(() => {});
        }
      } else if (res.ok && res.redirectTriggered) {
        // Redirect flow in progress
      } else {
        setAuthError(
          res.errorMessage ||
            L({
              ar: 'تعذر ربط حساب جوجل حالياً. يمكنك المحاولة مجدداً أو المتابعة كزائر.',
              en: 'Could not link Google right now. You can retry or continue as a guest.',
              fr: 'Connexion Google impossible pour le moment. Réessayez ou continuez en invité.',
              tr: 'Şu anda Google bağlanamadı. Tekrar deneyebilir veya misafir olarak devam edebilirsiniz.',
              id: 'Tidak dapat menautkan Google saat ini. Coba lagi atau lanjutkan sebagai tamu.',
              ur: 'اس وقت گوگل اکاؤنٹ منسلک نہیں ہو سکا۔ دوبارہ کوشش کریں یا بطور مہمان جاری رکھیں۔',
            })
        );
      }
    } catch {
      setAuthError(
        L({
          ar: 'حدث خطأ غير متوقع أثناء الربط. يمكنك المتابعة كزائر والربط لاحقاً.',
          en: 'Unexpected error while signing in. You can continue as a guest and link later.',
          fr: 'Erreur inattendue. Vous pouvez continuer en invité et lier plus tard.',
          tr: 'Beklenmeyen bir hata oluştu. Misafir olarak devam edebilirsiniz.',
          id: 'Terjadi kesalahan tak terduga. Anda dapat melanjutkan sebagai tamu.',
          ur: 'غیر متوقع خرابی پیش آگئی۔ آپ بطور مہمان جاری رکھ سکتے ہیں۔',
        })
      );
    } finally {
      setAuthBusy(false);
    }
  }, [authBusy, locale, onGoogleUserChanged, onSyncNow, L]);

  // Curated starter backdrops from real templates
  const starterBackdrops = useMemo(() => {
    return ONBOARDING_STARTER_BACKDROPS.map((id) =>
      SACRED_BACKDROP_TEMPLATES.find((t) => t.id === id)
    ).filter((t): t is NonNullable<typeof t> => Boolean(t));
  }, []);

  const activeBackdropTemplate = useMemo(
    () =>
      SACRED_BACKDROP_TEMPLATES.find((t) => t.id === localBackdropId) ??
      starterBackdrops[0],
    [localBackdropId, starterBackdrops]
  );

  // Curated standard muezzins (never fajrOnly)
  const standardMuezzins = useMemo(
    () => MUEZZINS.filter((mu) => !mu.fajrOnly).slice(0, 6),
    []
  );
  const selectedMuezzinObj = useMemo(
    () =>
      standardMuezzins.find((mu) => mu.id === localMuezzinId) ??
      MUEZZINS.find((mu) => mu.id === localMuezzinId) ??
      standardMuezzins[0],
    [localMuezzinId, standardMuezzins]
  );

  const handleToggleMuezzinPreview = useCallback(
    async (muezzinId: string) => {
      triggerSoftHaptic();
      if (previewingMuezzinId === muezzinId) {
        stopSampleAudio();
        return;
      }
      const target = MUEZZINS.find((mu) => mu.id === muezzinId);
      if (!target) return;
      setLocalMuezzinId(muezzinId);
      onSelectMuezzin?.(muezzinId);
      setPreviewingMuezzinId(muezzinId);
      try {
        await audioEngine.playMuezzinPreview(target, false, false, {
          maxDurationMs: 12000,
          onEnded: () => setPreviewingMuezzinId((curr) => (curr === muezzinId ? null : curr)),
        });
      } catch {
        setPreviewingMuezzinId(null);
      }
    },
    [onSelectMuezzin, previewingMuezzinId, stopSampleAudio]
  );

  // Selected city & live prayer preview
  const selectedCityObj = useMemo(
    () =>
      QUICK_ONBOARDING_CITIES.find((c) => c.id === selectedCityId) ??
      QUICK_ONBOARDING_CITIES[0],
    [selectedCityId]
  );

  const liveCityCoords = useMemo(() => {
    if (location && selectedCityId === '__gps__') {
      return {
        latitude: location.latitude,
        longitude: location.longitude,
        timeZone: location.timeZone,
        cityLabel: isAr ? location.cityAr : isFr ? (location.cityFr || location.cityAr) : (location.cityEn || location.cityAr),
        countryLabel: isAr ? location.countryAr : isFr ? (location.countryFr || location.countryAr) : (location.countryEn || location.countryAr),
        method: location.recommendedMethod || selectedCityObj.method,
      };
    }
    return {
      latitude: selectedCityObj.latitude,
      longitude: selectedCityObj.longitude,
      timeZone: selectedCityObj.timeZone,
      cityLabel: isAr
        ? selectedCityObj.cityAr
        : isFr
          ? selectedCityObj.cityFr
          : selectedCityObj.cityEn,
      countryLabel: isAr ? selectedCityObj.countryAr : selectedCityObj.countryEn,
      method: selectedCityObj.method,
    };
  }, [isAr, isFr, location, selectedCityId, selectedCityObj]);

  const livePrayerSnapshot = useMemo(() => {
    try {
      return computePrayerSnapshot({
        latitude: liveCityCoords.latitude,
        longitude: liveCityCoords.longitude,
        timeZone: liveCityCoords.timeZone,
        cityAr: liveCityCoords.cityLabel,
        method: liveCityCoords.method,
        madhab: 'shafi',
        now: new Date(),
      });
    } catch {
      return null;
    }
  }, [liveCityCoords]);

  const timeGreeting = useMemo(
    () => getTimeAwareGreeting(new Date().getHours(), isRamadanMode),
    [isRamadanMode]
  );

  const pillars: Array<{
    id: PillarId;
    icon: React.ReactNode;
    title: string;
    subtitle: string;
    badge: string;
  }> = [
    {
      id: 'lens',
      icon: <Sparkles className="w-4 h-4" />,
      title: L({
        ar: 'العدسة السائلة والمواقيت',
        en: 'Liquid Lens & Prayer Times',
        fr: 'Lentille Liquide & Horaires',
        tr: 'Sıvı Mercek & Namaz Vakitleri',
        id: 'Lensa Cair & Jadwal Shalat',
        ur: 'مائع لینس اور اوقاتِ نماز',
      }),
      subtitle: L({
        ar: 'حسابات فلكية دقيقة لموقعك مع عدسة زجاجية حية تتبدل ألوانها مع حركة الشمس والقمر، وجرّب النقر عليها للتسبيح الآن.',
        en: 'Astronomical prayer times inside a live circadian liquid glass lens — tap the orb to try real Tasbih right now.',
        fr: 'Horaires astronomiques dans une lentille vivante — touchez l’orbe pour tester le Tasbih en direct.',
        tr: 'Konumunuza özel astronomik vakitler ve canlı sıvı cam mercek.',
        id: 'Jadwal shalat astronomis dalam lensa kaca cair interaktif.',
        ur: 'فلکی اوقاتِ نماز اور ایک لمس پر زندہ تسبیح۔',
      }),
      badge: L({
        ar: 'جرّب التسبيح الحي',
        en: 'Interactive Live Demo',
        fr: 'Démo interactive',
        tr: 'Canlı Demo',
        id: 'Demo Interaktif',
        ur: 'لائیو ڈیمو',
      }),
    },
    {
      id: 'quran',
      icon: <BookOpen className="w-4 h-4" />,
      title: L({
        ar: 'المصحف الذكي والتجويد',
        en: 'Smart Mushaf & Tajweed',
        fr: 'Mushaf Intelligent & Tajwid',
        tr: 'Akıllı Mushaf & Tecvid',
        id: 'Mushaf Pintar & Tajwid',
        ur: 'اسمارٹ مصحف اور تجوید',
      }),
      subtitle: L({
        ar: 'مصحف كامل بأحكام التجويد الملوّنة، التفسير الميسّر دون إنترنت، وتلاوات خاشعة لأشهر القراء مع متابعة الختمة.',
        en: 'Full Holy Quran with color-coded Tajweed, offline Tafsir Al-Muyassar, renowned reciters, and Khatmah tracking.',
        fr: 'Coran complet avec Tajwid coloré, Tafsir hors-ligne, récitateurs célèbres et suivi de Khatmah.',
        tr: 'Renkli tecvidli tam Kur’an, çevrimdışı tefsir ve hatim takibi.',
        id: 'Al-Qur’an lengkap dengan tajwid berwarna dan tafsir offline.',
        ur: 'رنگین تجوید کے ساتھ مکمل قرآن اور آف لائن تفسیر۔',
      }),
      badge: L({
        ar: '6,236 آية دون إنترنت',
        en: '6,236 Verses Offline',
        fr: '6 236 Versets Hors-ligne',
        tr: 'Çevrimdışı 6.236 Ayet',
        id: '6.236 Ayat Offline',
        ur: '6,236 آیات آف لائن',
      }),
    },
    {
      id: 'worship',
      icon: <Users className="w-4 h-4" />,
      title: L({
        ar: 'رفيق العبادة والأذكار',
        en: 'Worship & Adhkar Companion',
        fr: 'Compagnon d’Adoration',
        tr: 'İbadet ve Zikir Rehberi',
        id: 'Pendamping Ibadah & Dzikir',
        ur: 'رفیقِ عبادت اور اذکار',
      }),
      subtitle: L({
        ar: 'حصن المسلم، أذكار الصباح والمساء، ملاذ السكينة الصوتي، ومنصة الحفظ والمراجعة المتباعدة SM-2.',
        en: 'Hisn Al-Muslim, daily Adhkar, Sakinah sound sanctuary, and SM-2 spaced-repetition Hifz studio.',
        fr: 'Hisn Al-Muslim, Adhkar quotidiens, sanctuaire audio et studio de mémorisation SM-2.',
        tr: 'Günlük zikirler, huzur alanı ve akıllı ezber stüdyosu.',
        id: 'Hisnul Muslim, dzikir harian, dan studio hafalan cerdas.',
        ur: 'حصن المسلم، روزانہ کے اذکار اور اسمارٹ حفظ اسٹوڈیو۔',
      }),
      badge: L({
        ar: 'رفيقك اليومي المتكامل',
        en: 'Daily Spiritual Suite',
        fr: 'Suite Spirituelle',
        tr: 'Günlük Rehber',
        id: 'Panduan Harian',
        ur: 'روزمرہ روحانی ساتھی',
      }),
    },
    {
      id: 'qibla',
      icon: <Compass className="w-4 h-4" />,
      title: L({
        ar: 'القبلة الذكية والخصوصية',
        en: 'AR Qibla & Privacy Vault',
        fr: 'Qibla AR & Coffre Privé',
        tr: 'AR Kıble & Gizlilik Kasası',
        id: 'Kiblat AR & Brankas Privasi',
        ur: 'قبلہ نما اور پرائیویسی والٹ',
      }),
      subtitle: L({
        ar: 'بوصلة قبلة بالواقع المعزز وحساب المسافة لمكة المكرمة، مع قفل PIN وخزنة مشفّرة لحماية بياناتك بخصوصية تامة.',
        en: 'Augmented-reality Qibla compass with distance to Makkah, PIN lock & AES-256 encrypted privacy.',
        fr: 'Boussole Qibla AR, verrouillage PIN et chiffrement AES-256.',
        tr: 'AR kıble pusulası, PIN kilidi ve AES-256 gizlilik.',
        id: 'Kompas kiblat AR, kunci PIN, dan enkripsi AES-256.',
        ur: 'اے آر قبلہ کمپاس اور AES-256 رازداری۔',
      }),
      badge: L({
        ar: 'تشفير محلي آمن',
        en: 'Zero-Tracking Privacy',
        fr: 'Confidentialité Totale',
        tr: 'Sıfır İzleme',
        id: 'Privasi Penuh',
        ur: 'مکمل رازداری',
      }),
    },
    {
      id: 'ramadan_ai',
      icon: <MoonStar className="w-4 h-4" />,
      title: L({
        ar: 'استوديو رمضان والذكاء الروحي',
        en: 'Ramadan Studio & AI Companion',
        fr: 'Studio Ramadan & IA Spirituelle',
        tr: 'Ramazan Stüdyosu & YZ',
        id: 'Studio Ramadhan & AI',
        ur: 'رمضان اسٹوڈیو اور اے آئی',
      }),
      subtitle: L({
        ar: 'إمساكية 30 يوماً، رادار الثلث الأخير والاعتكاف، تحديات يومية، مسبحة الهلال، وبطاقات قصة إنجازك الرمضاني مع رفيق الذكاء.',
        en: '30-day Imsakiyah, last-third night radar, I’tikaf timer, daily challenges, crescent Tasbih & AI companion.',
        fr: 'Imsakiyah 30 jours, radar du dernier tiers de la nuit, défis quotidiens, Tasbih du croissant et compagnon IA.',
        tr: '30 günlük imsakiye, teheccüd radarı, günlük görevler ve yapay zeka rehberi.',
        id: 'Imsakiyah 30 hari, radar sepertiga malam, tantangan harian, dan AI.',
        ur: '30 روزہ امساکِیہ، آخری تہائی راڈار، روزانہ چیلنجز اور اے آئی ساتھی۔',
      }),
      badge: isRamadanMode
        ? L({
            ar: 'مفعّل الآن 🌙',
            en: 'Active Now 🌙',
            fr: 'Actif 🌙',
            tr: 'Aktif 🌙',
            id: 'Aktif 🌙',
            ur: 'فعال ہے 🌙',
          })
        : L({
            ar: 'جديد v7.14.0',
            en: 'New v7.14.0',
            fr: 'Nouveau v7.14.0',
            tr: 'Yeni v7.14.0',
            id: 'Baru v7.14.0',
            ur: 'نیا v7.14.0',
          }),
    },
  ];

  const handleToggleIntent = (id: SpiritualIntentId) => {
    triggerSoftHaptic();
    setSelectedIntents((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((x) => x !== id) : prev;
      }
      const next = [...prev, id];
      const meta = SPIRITUAL_INTENTS.find((it) => it.id === id);
      if (meta && meta.recommendedPages > dailyQuranPages) {
        setDailyQuranPages(meta.recommendedPages);
      }
      return next;
    });
  };

  const handlePickCity = (cityId: string) => {
    triggerSoftHaptic();
    setSelectedCityId(cityId);
    const preset = QUICK_ONBOARDING_CITIES.find((c) => c.id === cityId);
    if (preset && onSelectLocation) {
      onSelectLocation({
        latitude: preset.latitude,
        longitude: preset.longitude,
        cityAr: preset.cityAr,
        cityFr: preset.cityFr,
        cityEn: preset.cityEn,
        countryAr: preset.countryAr,
        countryEn: preset.countryEn,
        timeZone: preset.timeZone,
        recommendedMethod: preset.method,
        highLatRule: 'auto',
        source: 'manual',
        updatedAt: Date.now(),
      });
    }
  };

  const handlePickBackdrop = (id: string) => {
    triggerSoftHaptic();
    setLocalBackdropId(id);
    onSelectBackdrop?.(id);
  };

  // Visual palette adapted for Dark/Light and Ramadan Mode
  const bgStyle: React.CSSProperties = isLight
    ? {
        background: isRamadanMode
          ? 'radial-gradient(ellipse 90% 60% at 50% 0%, rgba(245, 158, 11, 0.30) 0%, rgba(16, 185, 129, 0.12) 45%, rgba(253, 250, 243, 0.94) 80%, #f5f0e6 100%)'
          : 'radial-gradient(ellipse 90% 60% at 50% 0%, rgba(251, 191, 36, 0.22) 0%, rgba(16, 185, 129, 0.08) 42%, rgba(241, 245, 249, 0.94) 78%, #eef3f9 100%)',
      }
    : {
        background: isRamadanMode
          ? 'radial-gradient(ellipse 88% 58% at 50% 0%, rgba(251, 191, 36, 0.28) 0%, rgba(139, 92, 246, 0.12) 44%, rgba(7, 10, 24, 0.90) 76%, #03050e 100%)'
          : 'radial-gradient(ellipse 85% 55% at 50% 0%, rgba(245, 158, 11, 0.20) 0%, rgba(16, 185, 129, 0.10) 38%, rgba(8, 13, 28, 0.92) 74%, #040711 100%)',
      };

  const cardSurface = isLight
    ? 'bg-white/78 backdrop-blur-xl border-slate-900/10 shadow-[0_14px_40px_rgba(15,23,42,0.08)]'
    : 'bg-slate-950/65 backdrop-blur-xl border-white/14 shadow-[0_18px_46px_rgba(0,0,0,0.45)]';
  const subtleCardSurface = isLight
    ? 'bg-white/62 border-slate-900/10 hover:bg-white/92 hover:border-amber-500/45'
    : 'bg-white/[0.045] border-white/12 hover:bg-white/[0.095] hover:border-amber-300/40';

  const headingText = isLight ? 'text-slate-900' : 'text-white';
  const bodyText = isLight ? 'text-slate-600' : 'text-white/75';
  const mutedText = isLight ? 'text-slate-500' : 'text-white/55';
  const accentText = isLight ? 'text-amber-700' : 'text-amber-300';

  const activePillarObj = pillars.find((p) => p.id === activePillar) || pillars[0];

  const slideVariants = {
    enter: (dirSign: number) => ({
      opacity: 0,
      x: dirSign * (isRtl ? -36 : 36),
      scale: 0.985,
    }),
    center: {
      opacity: 1,
      x: 0,
      scale: 1,
    },
    exit: (dirSign: number) => ({
      opacity: 0,
      x: dirSign * (isRtl ? 36 : -36),
      scale: 0.985,
    }),
  };

  const selectedLocaleMeta =
    availableLocales.find((l) => l.code === locale) ?? availableLocales[0];

  return (
    <div
      dir={dir}
      role="dialog"
      aria-modal="true"
      aria-label={L({
        ar: 'الترحيب وإعداد مِشكاة',
        en: 'Mishkah Welcome & Setup',
        fr: 'Bienvenue et configuration Mishkah',
        tr: 'Mişkat Hoş Geldiniz ve Kurulum',
        id: 'Selamat Datang & Pengaturan Mishkah',
        ur: 'مشکاۃ خوش آمدید اور ترتیب',
      })}
      style={bgStyle}
      className={`fixed inset-0 z-[110] flex flex-col overflow-hidden transition-all duration-500 ${
        exiting ? 'opacity-0 scale-[1.03] pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Live Backdrop Preview Behind Glass (shows chosen backdrop subtly on Step 3+) */}
      {activeBackdropTemplate && step >= 3 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 transition-opacity duration-700"
          style={{
            backgroundImage: `url(${activeBackdropTemplate.imageUrl})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            opacity: isLight ? 0.16 : 0.24,
            filter: 'blur(6px) saturate(1.15)',
          }}
        />
      )}

      {/* Subtle Celestial Ambient Orbs & Islamic Starlight Filigree */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <m.div
          animate={{
            scale: [1, 1.12, 1],
            opacity: isLight ? [0.35, 0.52, 0.35] : [0.24, 0.38, 0.24],
          }}
          transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -top-24 start-1/2 -translate-x-1/2 w-[440px] h-[440px] rounded-full blur-3xl"
          style={{
            background: isRamadanMode
              ? 'radial-gradient(circle, rgba(251,191,36,0.52) 0%, rgba(167,139,250,0.16) 55%, transparent 76%)'
              : isLight
                ? 'radial-gradient(circle, rgba(251,191,36,0.45) 0%, rgba(16,185,129,0.14) 55%, transparent 75%)'
                : 'radial-gradient(circle, rgba(245,158,11,0.42) 0%, rgba(56,189,248,0.14) 55%, transparent 75%)',
          }}
        />

        {/* Rotating subtle geometric rosette */}
        <div className="onboarding-rosette absolute -top-28 -end-28 w-72 h-72 rounded-full border border-amber-300/15" />

        {/* Delicate Ramadan hanging crescents when Ramadan Edition is active */}
        {isRamadanMode && (
          <>
            <div className="ramadan-shimmer-bar absolute inset-x-0 top-0 h-[2px] opacity-90" />
            <div className="absolute top-12 start-5 sm:start-10 opacity-75 ramadan-lantern-sway">
              <MoonStar className={`w-7 h-7 ${isLight ? 'text-amber-600' : 'text-amber-300'}`} />
            </div>
            <div className="absolute top-16 end-6 sm:end-12 opacity-65 ramadan-lantern-sway-alt">
              <Sparkles className={`w-6 h-6 ${isLight ? 'text-amber-600' : 'text-yellow-200'}`} />
            </div>
          </>
        )}

        {/* Islamic geometric 8-point star pattern */}
        <svg
          className={`absolute inset-0 w-full h-full ${isLight ? 'opacity-[0.04]' : 'opacity-[0.05]'}`}
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <pattern
              id="mishkah-onboarding-geom"
              width="72"
              height="72"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M36 4 L44 28 L68 36 L44 44 L36 68 L28 44 L4 36 L28 28 Z"
                fill="none"
                stroke={isLight ? '#0f172a' : '#fbbf24'}
                strokeWidth="0.7"
              />
              <circle
                cx="36"
                cy="36"
                r="6"
                fill="none"
                stroke={isLight ? '#059669' : '#38bdf8'}
                strokeWidth="0.6"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#mishkah-onboarding-geom)" />
        </svg>
      </div>

      {/* Top Header */}
      <header
        className="relative z-10 w-full max-w-3xl mx-auto px-4 sm:px-6 pt-3 pb-2 flex items-center justify-between gap-3 shrink-0"
        style={{ paddingTop: 'calc(var(--safe-top, 0px) + 12px)' }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/icons/mishkah-icon-192.png"
            alt="مِشكاة"
            width={34}
            height={34}
            className={`w-8 h-8 rounded-xl object-cover shadow-md ring-1 ${
              isLight ? 'ring-amber-500/40' : 'ring-amber-300/35'
            }`}
          />
          <div className="leading-tight min-w-0">
            <div className="flex items-center gap-1.5">
              <span className={`text-sm font-extrabold tracking-tight truncate ${headingText}`}>
                {L({ ar: 'مِشكاة', en: 'Mishkah', fr: 'Mishkah', tr: 'Mişkat', id: 'Mishkah', ur: 'مشکاۃ' })}
              </span>
              {isRamadanMode && (
                <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-300/35">
                  {L({ ar: 'رمضان', en: 'Ramadan', fr: 'Ramadan', tr: 'Ramazan', id: 'Ramadhan', ur: 'رمضان' })}
                </span>
              )}
            </div>
            <div className={`text-[10px] font-medium truncate ${mutedText}`}>
              {L({
                ar: `الخطوة ${step + 1} من ${TOTAL_STEPS}`,
                en: `Step ${step + 1} of ${TOTAL_STEPS}`,
                fr: `Étape ${step + 1} sur ${TOTAL_STEPS}`,
                tr: `Adım ${step + 1} / ${TOTAL_STEPS}`,
                id: `Langkah ${step + 1} dari ${TOTAL_STEPS}`,
                ur: `مرحلہ ${step + 1} از ${TOTAL_STEPS}`,
              })}
            </div>
          </div>
        </div>

        {/* Interactive Step Pills */}
        <div className="flex items-center gap-1.5" role="tablist" aria-label="Onboarding steps">
          {Array.from({ length: TOTAL_STEPS }).map((_, idx) => {
            const active = idx === step;
            const passed = idx < step;
            return (
              <button
                key={idx}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`Step ${idx + 1}`}
                onClick={() => goToStep(idx)}
                className={`h-2 rounded-full transition-all duration-300 ${
                  active
                    ? 'w-7 bg-gradient-to-r from-amber-400 to-emerald-400 shadow-[0_0_12px_rgba(251,191,36,0.55)]'
                    : passed
                      ? isLight
                        ? 'w-2.5 bg-emerald-500/75 hover:bg-emerald-500'
                        : 'w-2.5 bg-amber-300/70 hover:bg-amber-300'
                      : isLight
                        ? 'w-2 bg-slate-900/18 hover:bg-slate-900/35'
                        : 'w-2 bg-white/22 hover:bg-white/40'
                }`}
              />
            );
          })}
        </div>

        {/* Replay Close or Quick Skip */}
        <div className="flex items-center gap-1.5 shrink-0">
          {isReplayMode && onCloseReplay ? (
            <button
              type="button"
              onClick={() => {
                stopSampleAudio();
                onCloseReplay();
              }}
              aria-label={L({ ar: 'إغلاق الجولة', en: 'Close Tour', fr: 'Fermer', tr: 'Kapat', id: 'Tutup', ur: 'بند کریں' })}
              className={`w-8 h-8 rounded-full flex items-center justify-center border transition ${
                isLight
                  ? 'bg-white/80 border-slate-900/12 text-slate-700 hover:bg-white'
                  : 'bg-white/10 border-white/15 text-white hover:bg-white/20'
              }`}
            >
              <X className="w-4 h-4" />
            </button>
          ) : step < TOTAL_STEPS - 1 ? (
            <button
              type="button"
              onClick={() => goToStep(TOTAL_STEPS - 1)}
              className={`px-3 py-1.5 rounded-full text-[11px] font-bold transition border ${
                isLight
                  ? 'bg-white/75 border-slate-900/12 text-slate-700 hover:bg-white'
                  : 'bg-white/[0.08] border-white/15 text-white/85 hover:bg-white/16'
              }`}
            >
              {L({ ar: 'تخطي', en: 'Skip', fr: 'Passer', tr: 'Geç', id: 'Lewati', ur: 'چھوڑیں' })}
            </button>
          ) : (
            <div className="w-12" />
          )}
        </div>
      </header>

      {/* Main Scrollable Stage */}
      <main
        className="relative z-10 flex-1 overflow-y-auto px-4 sm:px-6 py-3 flex items-start sm:items-center justify-center"
        onTouchStart={(e) => {
          const t = e.touches[0];
          if (t) touchStartRef.current = { x: t.clientX, y: t.clientY };
        }}
        onTouchEnd={(e) => {
          const start = touchStartRef.current;
          touchStartRef.current = null;
          const t = e.changedTouches[0];
          if (!start || !t) return;
          const dx = t.clientX - start.x;
          const dy = t.clientY - start.y;
          if (Math.abs(dx) < 64 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
          const swipeForward = isRtl ? dx > 0 : dx < 0;
          if (swipeForward) handleNext();
          else handlePrev();
        }}
      >
        <div className="w-full max-w-3xl mx-auto my-auto pb-4">
          <AnimatePresence mode="wait" custom={direction}>
            {/* ==============================================================
                STEP 0: TIME/RAMADAN-AWARE WELCOME & LANGUAGE
            ============================================================== */}
            {step === 0 && (
              <m.section
                key="step-welcome-lang"
                custom={direction}
                variants={slideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-col items-center text-center"
              >
                {/* 3-Layer Luminous Emblem Halo */}
                <div className="relative mb-5 flex items-center justify-center">
                  <m.div
                    animate={{ rotate: 360 }}
                    transition={{ duration: 30, repeat: Infinity, ease: 'linear' }}
                    className={`w-32 h-32 rounded-full border border-dashed ${
                      isLight ? 'border-amber-500/45' : 'border-amber-300/35'
                    }`}
                  />
                  <m.div
                    animate={{ rotate: -360 }}
                    transition={{ duration: 42, repeat: Infinity, ease: 'linear' }}
                    className={`absolute w-24 h-24 rounded-full border ${
                      isRamadanMode
                        ? isLight
                          ? 'border-amber-500/50'
                          : 'border-amber-300/50'
                        : isLight
                          ? 'border-emerald-500/40'
                          : 'border-emerald-300/35'
                    }`}
                  />
                  <m.div
                    animate={{ scale: [1, 1.1, 1], opacity: [0.55, 0.9, 0.55] }}
                    transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
                    className="absolute w-24 h-24 rounded-full blur-xl"
                    style={{
                      background: isRamadanMode
                        ? 'radial-gradient(circle, rgba(251,191,36,0.6) 0%, rgba(167,139,250,0.28) 65%, transparent 100%)'
                        : 'radial-gradient(circle, rgba(251,191,36,0.5) 0%, rgba(16,185,129,0.22) 65%, transparent 100%)',
                    }}
                  />
                  <img
                    src="/icons/mishkah-icon-192.png"
                    alt="مِشكاة"
                    width={76}
                    height={76}
                    className={`absolute w-[76px] h-[76px] rounded-[24px] object-cover shadow-2xl ring-2 ${
                      isLight ? 'ring-amber-400/75' : 'ring-amber-300/50'
                    }`}
                  />
                </div>

                {/* Time / Ramadan Aware Greeting Pill */}
                <div
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-[11px] font-bold mb-3 border ${
                    isRamadanMode
                      ? isLight
                        ? 'bg-amber-500/18 border-amber-500/40 text-amber-900'
                        : 'bg-amber-400/20 border-amber-300/45 text-amber-100'
                      : isLight
                        ? 'bg-amber-500/12 border-amber-500/30 text-amber-800'
                        : 'bg-amber-400/15 border-amber-300/30 text-amber-200'
                  }`}
                >
                  {isRamadanMode ? (
                    <MoonStar className="w-3.5 h-3.5" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {L({
                      ar: timeGreeting.badgeAr,
                      en: timeGreeting.badgeEn,
                      fr: timeGreeting.badgeFr,
                      tr: timeGreeting.badgeEn,
                      id: timeGreeting.badgeEn,
                      ur: timeGreeting.badgeAr,
                    })}
                  </span>
                </div>

                <h1 className={`text-2xl sm:text-3xl font-extrabold tracking-tight mb-2 ${headingText}`}>
                  {L({
                    ar: timeGreeting.titleAr,
                    en: timeGreeting.titleEn,
                    fr: timeGreeting.titleFr,
                    tr: 'Mişkat’a Hoş Geldiniz',
                    id: 'Selamat Datang di Mishkah',
                    ur: 'مشکاۃ میں خوش آمدید',
                  })}
                </h1>
                <p className={`text-xs sm:text-sm max-w-lg leading-relaxed mb-5 ${bodyText}`}>
                  {L({
                    ar: 'رفيقك الروحي بتقنية الزجاج السائل: المواقيت الفلكية، المصحف التفاعلي، التجويد الذكي، وموسم رمضان المبارك. لنخصّص تجربتك في دقيقة واحدة.',
                    en: 'Your Liquid Glass spiritual companion for astronomical prayer times, interactive Quran, smart Tajweed, and Ramadan Mega Studio. Let’s personalize your sanctuary in one minute.',
                    fr: 'Votre compagnon spirituel en verre liquide : horaires astronomiques, Coran interactif, Tajwid et Studio Ramadan. Personnalisons votre expérience en une minute.',
                    tr: 'Astronomik namaz vakitleri, Kur’an ve tecvid için manevi rehberiniz. Bir dakikada kişiselleştirin.',
                    id: 'Pendamping spiritual Kaca Cair Anda. Mari sesuaikan pengalaman Anda dalam satu menit.',
                    ur: 'فلکی اوقاتِ نماز، قرآن اور تجوید کے لیے آپ کا روحانی رفیق۔ ایک منٹ میں اپنی ترتیب مکمل کریں۔',
                  })}
                </p>

                {/* Language Selection Grid */}
                <div className={`w-full rounded-3xl p-4 sm:p-5 border ${cardSurface}`}>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Globe className={isLight ? 'w-4 h-4 text-emerald-600' : 'w-4 h-4 text-amber-300'} />
                      <span className={`text-xs sm:text-sm font-extrabold ${headingText}`}>
                        {L({
                          ar: 'اختر لغة التطبيق',
                          en: 'Choose App Language',
                          fr: 'Choisissez la langue',
                          tr: 'Uygulama Dilini Seçin',
                          id: 'Pilih Bahasa Aplikasi',
                          ur: 'ایپ کی زبان منتخب کریں',
                        })}
                      </span>
                    </div>
                    <span className={`text-[10px] font-semibold ${mutedText}`}>
                      {availableLocales.length} {L({ ar: 'لغات', en: 'Languages', fr: 'Langues', tr: 'Dil', id: 'Bahasa', ur: 'زبانیں' })}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {availableLocales.map((item) => {
                      const selected = locale === item.code;
                      return (
                        <button
                          key={item.code}
                          type="button"
                          onClick={() => {
                            triggerSoftHaptic();
                            setLocale(item.code as AppLocale);
                          }}
                          className={`group relative rounded-2xl p-3 text-start border transition-all duration-200 ${
                            selected
                              ? isLight
                                ? 'bg-gradient-to-br from-amber-50 to-emerald-50 border-amber-500/70 shadow-md ring-1 ring-amber-400/50'
                                : 'bg-gradient-to-br from-amber-400/20 via-amber-300/10 to-emerald-400/15 border-amber-300/65 shadow-lg'
                              : subtleCardSurface
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span
                              className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full ${
                                selected
                                  ? isLight
                                    ? 'bg-amber-500/20 text-amber-900'
                                    : 'bg-amber-300/25 text-amber-100'
                                  : isLight
                                    ? 'bg-slate-900/5 text-slate-600'
                                    : 'bg-white/10 text-white/65'
                              }`}
                            >
                              {item.shortLabel}
                            </span>
                            {selected && (
                              <span className="w-5 h-5 rounded-full bg-gradient-to-br from-amber-400 to-emerald-500 text-slate-950 flex items-center justify-center shadow-sm">
                                <Check className="w-3 h-3 stroke-[3]" />
                              </span>
                            )}
                          </div>
                          <div className={`text-sm font-extrabold truncate ${headingText}`}>
                            {item.nativeName}
                          </div>
                          <div className={`text-[10px] truncate ${mutedText}`}>
                            {item.englishName}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </m.section>
            )}

            {/* ==============================================================
                STEP 1: INTERACTIVE 5-PILLAR LIVE TOUR
            ============================================================== */}
            {step === 1 && (
              <m.section
                key="step-showcase"
                custom={direction}
                variants={slideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-col gap-4"
              >
                <div className="text-center">
                  <div
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold mb-2 border ${
                      isLight
                        ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-800'
                        : 'bg-emerald-400/15 border-emerald-300/30 text-emerald-200'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>
                      {L({
                        ar: 'جولة تفاعلية حية — 5 أركان كبرى',
                        en: 'Interactive Live Tour — 5 Pillars',
                        fr: 'Visite Interactive — 5 Piliers',
                        tr: 'Etkileşimli Tanıtım — 5 Sütun',
                        id: 'Tur Interaktif — 5 Pilar',
                        ur: 'انٹرایکٹو تعارف — 5 ستون',
                      })}
                    </span>
                  </div>
                  <h2 className={`text-xl sm:text-2xl font-extrabold tracking-tight ${headingText}`}>
                    {L({
                      ar: 'اكتشف عالَم مِشكاة المتكامل',
                      en: 'Discover the World of Mishkah',
                      fr: 'Découvrez l’univers Mishkah',
                      tr: 'Mişkat Dünyasını Keşfedin',
                      id: 'Jelajahi Dunia Mishkah',
                      ur: 'مشکاۃ کی دنیا دریافت کریں',
                    })}
                  </h2>
                </div>

                {/* Live Interactive Preview Stage */}
                <div className={`rounded-3xl p-4 sm:p-5 border overflow-hidden relative ${cardSurface}`}>
                  <AnimatePresence mode="wait">
                    <m.div
                      key={activePillarObj.id}
                      initial={{ opacity: 0, y: 10, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -10, scale: 0.98 }}
                      transition={{ duration: 0.28 }}
                      className="flex flex-col sm:flex-row items-center gap-4 sm:gap-5"
                    >
                      <div className="relative w-full sm:w-52 h-40 rounded-2xl shrink-0 flex flex-col items-center justify-center overflow-hidden border bg-gradient-to-br from-[#070d1e] via-[#0c1630] to-[#060a16] border-white/15 text-white">
                        {activePillarObj.id === 'lens' && (
                          <button
                            type="button"
                            onClick={() => {
                              triggerSoftHaptic();
                              setPillarTouched(true);
                              setMiniTasbihCount((c) => c + 1);
                              setMiniTasbihPulse(true);
                              window.setTimeout(() => setMiniTasbihPulse(false), 320);
                            }}
                            aria-label={L({ ar: 'انقر للتسبيح التجريبي', en: 'Tap to test Tasbih', fr: 'Tester le Tasbih', tr: 'Tesbih Dene', id: 'Coba Tasbih', ur: 'تسبیح آزمائیں' })}
                            className="relative w-full h-full flex flex-col items-center justify-center active:scale-95 transition-transform"
                          >
                            <m.div
                              animate={{
                                rotate: 360,
                                scale: miniTasbihPulse ? 1.12 : 1,
                              }}
                              transition={{
                                rotate: { duration: 16, repeat: Infinity, ease: 'linear' },
                                scale: { duration: 0.2 },
                              }}
                              className="w-28 h-28 rounded-full border-2 border-amber-300/40 border-t-amber-300 border-r-emerald-300/70 shadow-[0_0_30px_rgba(251,191,36,0.32)]"
                            />
                            <div className="absolute flex flex-col items-center">
                              <span className="text-[9px] font-bold text-amber-200/90">
                                {L({ ar: 'سبحان الله وبحمده', en: 'SubhanAllah', fr: 'SubhanAllah', tr: 'SubhanAllah', id: 'SubhanAllah', ur: 'سبحان اللہ' })}
                              </span>
                              <span className="text-2xl font-mono font-black text-white tabular-nums">
                                {miniTasbihCount}
                              </span>
                              <span className="inline-flex items-center gap-1 text-[9px] text-emerald-300 font-bold">
                                <Hand className="w-3 h-3" />
                                {L({ ar: 'المسني للتسبيح', en: 'Tap me!', fr: 'Touchez-moi', tr: 'Dokun', id: 'Ketuk', ur: 'ٹیپ کریں' })}
                              </span>
                            </div>
                          </button>
                        )}

                        {activePillarObj.id === 'quran' && (
                          <div className="px-4 text-center flex flex-col items-center gap-2">
                            <span className="text-[9px] px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-200 border border-emerald-300/30 font-bold">
                              سورة النور • ٣٥
                            </span>
                            <p
                              className="text-lg leading-relaxed text-amber-50"
                              style={{ fontFamily: 'var(--font-amiri), serif' }}
                            >
                              ﴿ اللَّهُ <span className="text-amber-300">نُورُ</span> السَّمَاوَاتِ{' '}
                              <span className="text-emerald-300">وَالْأَرْضِ</span> ﴾
                            </p>
                            <div className="flex items-center gap-1">
                              {[10, 18, 13, 22, 15, 11, 17].map((h, i) => (
                                <m.span
                                  key={i}
                                  animate={{ height: [6, h, 8] }}
                                  transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.12 }}
                                  className="w-1 rounded-full bg-gradient-to-t from-emerald-400 to-amber-300"
                                  style={{ height: h }}
                                />
                              ))}
                            </div>
                          </div>
                        )}

                        {activePillarObj.id === 'worship' && (
                          <div className="relative w-full h-full flex flex-col items-center justify-center gap-2">
                            <div className="w-16 h-16 rounded-2xl border border-amber-300/40 bg-white/10 flex flex-col items-center justify-center shadow-lg">
                              <Users className="w-5 h-5 text-amber-300 mb-0.5" />
                              <span className="text-[10px] font-mono font-bold text-emerald-200">SM-2</span>
                            </div>
                            <span className="text-[10px] font-bold text-white/80">
                              {L({ ar: 'أذكار • حفظ • سكينة', en: 'Adhkar • Hifz • Sakinah', fr: 'Adhkar • Hifz • Sérénité', tr: 'Zikir • Hafızlık', id: 'Dzikir • Hafalan', ur: 'اذکار • حفظ • سکینہ' })}
                            </span>
                          </div>
                        )}

                        {activePillarObj.id === 'qibla' && (
                          <div className="relative flex flex-col items-center justify-center">
                            <div className="w-24 h-24 rounded-full border border-violet-300/35 bg-white/[0.04] flex items-center justify-center">
                              <m.div
                                animate={{ rotate: [-14, 6, -4, 0] }}
                                transition={{ duration: 3.5, repeat: Infinity, ease: 'easeInOut' }}
                                className="flex flex-col items-center"
                              >
                                <div className="w-0 h-0 border-l-[7px] border-l-transparent border-r-[7px] border-r-transparent border-b-[26px] border-b-amber-400 drop-shadow-[0_0_10px_rgba(251,191,36,0.75)]" />
                                <div className="w-2.5 h-2.5 rounded-full bg-white ring-2 ring-amber-300 -mt-1" />
                              </m.div>
                            </div>
                            <span className="mt-2 inline-flex items-center gap-1 text-[9px] font-bold text-emerald-300">
                              <ShieldCheck className="w-3 h-3" /> AES-256
                            </span>
                          </div>
                        )}

                        {activePillarObj.id === 'ramadan_ai' && (
                          <div className="relative w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-amber-950/60 via-slate-950 to-violet-950/60">
                            <MoonStar className="w-10 h-10 text-amber-300 ramadan-crescent-float" />
                            <span className="text-[11px] font-black text-amber-200">
                              {L({ ar: 'إمساكية • اعتكاف • تحديات', en: 'Imsakiyah • I’tikaf • Challenges', fr: 'Imsakiyah • I’tikaf • Défis', tr: 'İmsakiye • İtikaf', id: 'Imsakiyah • I’tikaf', ur: 'امساکِیہ • اعتکاف' })}
                            </span>
                            <span className="text-[9px] font-bold px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/35 text-amber-100">
                              14 {L({ ar: 'تبويباً + 8 ثيمات', en: 'Tabs + 8 Themes', fr: 'Onglets + 8 Thèmes', tr: 'Sekme + 8 Tema', id: 'Tab + 8 Tema', ur: 'ٹیبز + 8 تھیمز' })}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="flex-1 text-start">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold mb-2 ${
                            isLight ? 'bg-amber-500/15 text-amber-900' : 'bg-amber-400/18 text-amber-200'
                          }`}
                        >
                          {activePillarObj.icon}
                          {activePillarObj.badge}
                        </span>
                        <h3 className={`text-base sm:text-lg font-extrabold mb-1.5 ${headingText}`}>
                          {activePillarObj.title}
                        </h3>
                        <p className={`text-xs sm:text-[13px] leading-relaxed ${bodyText}`}>
                          {activePillarObj.subtitle}
                        </p>
                      </div>
                    </m.div>
                  </AnimatePresence>
                </div>

                {/* 5 Interactive Pillar Tabs */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {pillars.map((p) => {
                    const isSelected = p.id === activePillar;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          triggerSoftHaptic();
                          setPillarTouched(true);
                          setActivePillar(p.id);
                        }}
                        className={`rounded-2xl p-2.5 text-start border transition-all duration-200 flex flex-col gap-1.5 ${
                          isSelected
                            ? isLight
                              ? 'bg-gradient-to-br from-amber-50 to-emerald-50 border-amber-500/70 shadow-md'
                              : 'bg-gradient-to-br from-amber-400/20 to-emerald-400/15 border-amber-300/60 shadow-lg'
                            : subtleCardSurface
                        }`}
                      >
                        <div
                          className={`w-7 h-7 rounded-xl flex items-center justify-center ${
                            isSelected
                              ? 'bg-gradient-to-br from-amber-400 to-emerald-500 text-slate-950'
                              : isLight
                                ? 'bg-slate-900/5 text-slate-700'
                                : 'bg-white/10 text-amber-200'
                          }`}
                        >
                          {p.icon}
                        </div>
                        <span className={`text-[11px] font-extrabold leading-snug ${headingText}`}>
                          {p.title}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Quick Tips Strip */}
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { icon: <WifiOff className="w-3.5 h-3.5 text-sky-400" />, label: L({ ar: 'يعمل دون إنترنت', en: 'Offline-First', fr: 'Hors-ligne', tr: 'Çevrimdışı', id: 'Offline', ur: 'آف لائن' }) },
                    { icon: <Navigation className="w-3.5 h-3.5 text-emerald-400" />, label: L({ ar: 'تنقل سلس', en: 'Fluid Dock', fr: 'Navigation rapide', tr: 'Hızlı Geçiş', id: 'Navigasi Cepat', ur: 'تیز رسائی' }) },
                    { icon: <SlidersHorizontal className="w-3.5 h-3.5 text-violet-400" />, label: L({ ar: 'تخصيص كامل', en: 'Full Control', fr: 'Sur mesure', tr: 'Tam Kontrol', id: 'Kontrol Penuh', ur: 'مکمل کنٹرول' }) },
                  ].map((tip, i) => (
                    <div
                      key={i}
                      className={`rounded-2xl px-2.5 py-2 border flex items-center justify-center gap-1.5 text-[10.5px] font-bold ${cardSurface} ${headingText}`}
                    >
                      {tip.icon}
                      <span className="truncate">{tip.label}</span>
                    </div>
                  ))}
                </div>
              </m.section>
            )}

            {/* ==============================================================
                STEP 2: INSTANT LOCATION & LIVE PRAYER PREVIEW
            ============================================================== */}
            {step === 2 && (
              <m.section
                key="step-location"
                custom={direction}
                variants={slideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-col gap-3.5"
              >
                <div className="text-center">
                  <div
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold mb-2 border ${
                      isLight
                        ? 'bg-sky-500/12 border-sky-500/30 text-sky-800'
                        : 'bg-sky-400/15 border-sky-300/30 text-sky-200'
                    }`}
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    <span>
                      {L({
                        ar: 'مواقيت فلكية فورية',
                        en: 'Instant Astronomical Times',
                        fr: 'Horaires astronomiques instantanés',
                        tr: 'Anlık Astronomik Vakitler',
                        id: 'Jadwal Astronomis Instan',
                        ur: 'فوری فلکی اوقاتِ نماز',
                      })}
                    </span>
                  </div>
                  <h2 className={`text-xl sm:text-2xl font-extrabold tracking-tight mb-1 ${headingText}`}>
                    {L({
                      ar: 'اختر مدينتك أو فعّل موقعك التلقائي',
                      en: 'Choose Your City or Enable GPS',
                      fr: 'Choisissez votre ville ou activez le GPS',
                      tr: 'Şehrinizi Seçin veya GPS’i Açın',
                      id: 'Pilih Kota atau Aktifkan GPS',
                      ur: 'اپنا شہر منتخب کریں یا جی پی ایس فعال کریں',
                    })}
                  </h2>
                </div>

                {/* Live Prayer Times Preview Card */}
                {livePrayerSnapshot && (
                  <div className={`rounded-3xl p-4 border ${cardSurface}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <div className="flex items-center gap-2">
                        <span className="w-8 h-8 rounded-xl bg-amber-400/20 border border-amber-300/40 flex items-center justify-center text-amber-300">
                          <MapPin className="w-4 h-4" />
                        </span>
                        <div className="text-start">
                          <p className={`text-sm font-black ${headingText}`}>{liveCityCoords.cityLabel}</p>
                          <p className={`text-[10.5px] ${mutedText}`}>{liveCityCoords.countryLabel}</p>
                        </div>
                      </div>
                      <div className="text-end">
                        <p className={`text-[10px] font-bold ${mutedText}`}>
                          {L({ ar: 'الصلاة القادمة', en: 'Next Prayer', fr: 'Prochaine prière', tr: 'Sonraki Vakit', id: 'Shalat Berikutnya', ur: 'اگلی نماز' })}
                        </p>
                        <p className={`font-mono text-sm font-black tabular-nums ${accentText}`}>
                          {livePrayerSnapshot.nextPrayer.nameAr} • {livePrayerSnapshot.nextPrayer.formattedCountdown}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { label: L({ ar: 'الفجر', en: 'Fajr', fr: 'Fajr', tr: 'İmsak', id: 'Subuh', ur: 'فجر' }), time: livePrayerSnapshot.prayers.fajr },
                        { label: L({ ar: 'الظهر', en: 'Dhuhr', fr: 'Dhuhr', tr: 'Öğle', id: 'Dzuhur', ur: 'ظہر' }), time: livePrayerSnapshot.prayers.dhuhr },
                        { label: L({ ar: 'المغرب', en: 'Maghrib', fr: 'Maghrib', tr: 'Akşam', id: 'Maghrib', ur: 'مغرب' }), time: livePrayerSnapshot.prayers.maghrib },
                      ].map((row, idx) => (
                        <div
                          key={idx}
                          className={`rounded-2xl p-2.5 text-center border ${
                            isLight ? 'bg-slate-900/[0.03] border-slate-900/10' : 'bg-white/[0.05] border-white/10'
                          }`}
                        >
                          <p className={`text-[10px] font-bold ${mutedText}`}>{row.label}</p>
                          <p className={`font-mono text-sm font-black tabular-nums ${headingText}`}>
                            {formatClockAr(row.time, liveCityCoords.timeZone, false)}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* One-tap GPS Button */}
                {onRequestGps && (
                  <button
                    type="button"
                    disabled={isLocatingGps}
                    onClick={async () => {
                      triggerSoftHaptic();
                      setSelectedCityId('__gps__');
                      await onRequestGps();
                    }}
                    className={`w-full py-2.5 px-4 rounded-2xl border font-extrabold text-xs sm:text-sm transition flex items-center justify-center gap-2 ${
                      isLight
                        ? 'bg-emerald-50 border-emerald-500/40 text-emerald-900 hover:bg-emerald-100'
                        : 'bg-emerald-500/15 border-emerald-300/40 text-emerald-100 hover:bg-emerald-500/25'
                    }`}
                  >
                    {isLocatingGps ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Crosshair className="w-4 h-4" />
                    )}
                    <span>
                      {isLocatingGps
                        ? L({ ar: 'جارٍ تحديد موقعك…', en: 'Detecting location…', fr: 'Localisation…', tr: 'Konum alınıyor…', id: 'Mendeteksi lokasi…', ur: 'مقام معلوم ہو رہا ہے…' })
                        : L({ ar: 'تحديد موقعي تلقائياً (GPS)', en: 'Detect My Location (GPS)', fr: 'Détecter ma position (GPS)', tr: 'Konumumu Bul (GPS)', id: 'Deteksi Lokasi Saya (GPS)', ur: 'میرا مقام خودکار معلوم کریں' })}
                    </span>
                  </button>
                )}

                {/* 12 Quick Cities Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {QUICK_ONBOARDING_CITIES.map((city) => {
                    const active = selectedCityId === city.id;
                    return (
                      <button
                        key={city.id}
                        type="button"
                        onClick={() => handlePickCity(city.id)}
                        className={`rounded-2xl px-3 py-2.5 text-start border transition ${
                          active
                            ? isLight
                              ? 'bg-amber-50 border-amber-500/70 text-amber-950 shadow-sm ring-1 ring-amber-400/40'
                              : 'bg-amber-400/20 border-amber-300/65 text-amber-50 shadow-md'
                            : subtleCardSurface
                        }`}
                      >
                        <div className={`text-xs font-extrabold truncate ${active ? '' : headingText}`}>
                          {isAr ? city.cityAr : isFr ? city.cityFr : city.cityEn}
                        </div>
                        <div className={`text-[10px] truncate ${mutedText}`}>
                          {isAr ? city.countryAr : city.countryEn}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </m.section>
            )}

            {/* ==============================================================
                STEP 3: THEME MODE & SACRED BACKDROP STUDIO
            ============================================================== */}
            {step === 3 && (
              <m.section
                key="step-theme"
                custom={direction}
                variants={slideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-col gap-3.5"
              >
                <div className="text-center">
                  <div
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold mb-2 border ${
                      isLight
                        ? 'bg-amber-500/15 border-amber-500/35 text-amber-800'
                        : 'bg-indigo-400/15 border-indigo-300/30 text-indigo-200'
                    }`}
                  >
                    {isLight ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                    <span>
                      {L({
                        ar: 'استوديو المظهر والخلفية الحية',
                        en: 'Live Theme & Backdrop Studio',
                        fr: 'Studio Thème & Fond en direct',
                        tr: 'Canlı Tema ve Arka Plan',
                        id: 'Studio Tema & Latar Langsung',
                        ur: 'لائیو تھیم اور پس منظر',
                      })}
                    </span>
                  </div>
                  <h2 className={`text-xl sm:text-2xl font-extrabold tracking-tight ${headingText}`}>
                    {L({
                      ar: 'اختر مظهرك وخلفيتك المقدسة',
                      en: 'Choose Your Atmosphere & Backdrop',
                      fr: 'Choisissez votre mode et arrière-plan',
                      tr: 'Görünüm ve Arka Planınızı Seçin',
                      id: 'Pilih Tema & Latar Suci Anda',
                      ur: 'اپنا تھیم اور مقدس پس منظر منتخب کریں',
                    })}
                  </h2>
                </div>

                {/* Dark / Light Toggle Cards */}
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    aria-pressed={themeMode === 'dark'}
                    onClick={() => {
                      triggerSoftHaptic();
                      onSelectThemeMode('dark');
                    }}
                    className={`rounded-3xl p-3.5 text-start border transition-all duration-300 ${
                      themeMode === 'dark'
                        ? 'bg-gradient-to-br from-[#0b132b]/95 to-[#060a18]/95 border-amber-300/75 shadow-xl ring-2 ring-amber-300/35 text-white'
                        : subtleCardSurface
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="w-8 h-8 rounded-xl bg-indigo-500/20 border border-indigo-300/35 text-amber-300 flex items-center justify-center">
                        <Moon className="w-4 h-4" />
                      </span>
                      {themeMode === 'dark' && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black">
                          ✓
                        </span>
                      )}
                    </div>
                    <p className={`text-sm font-extrabold ${themeMode === 'dark' ? 'text-white' : headingText}`}>
                      {L({ ar: 'الوضع الداكن', en: 'Dark Mode', fr: 'Mode Sombre', tr: 'Karanlık Mod', id: 'Mode Gelap', ur: 'ڈارک موڈ' })}
                    </p>
                    <p className={`text-[10.5px] leading-snug mt-0.5 ${themeMode === 'dark' ? 'text-white/70' : mutedText}`}>
                      {L({ ar: 'هدوء سماوي مثالي لقيام الليل والقراءة', en: 'Serene celestial glow for night reading', fr: 'Idéal pour la lecture nocturne', tr: 'Gece okumaları için ideal', id: 'Nyaman untuk malam hari', ur: 'رات کی تلاوت کے لیے بہترین' })}
                    </p>
                  </button>

                  <button
                    type="button"
                    aria-pressed={themeMode === 'light'}
                    onClick={() => {
                      triggerSoftHaptic();
                      onSelectThemeMode('light');
                    }}
                    className={`rounded-3xl p-3.5 text-start border transition-all duration-300 ${
                      themeMode === 'light'
                        ? 'bg-white/95 border-emerald-500/75 shadow-xl ring-2 ring-emerald-400/35 text-slate-900'
                        : subtleCardSurface
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-600 flex items-center justify-center">
                        <Sun className="w-4 h-4" />
                      </span>
                      {themeMode === 'light' && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black">
                          ✓
                        </span>
                      )}
                    </div>
                    <p className={`text-sm font-extrabold ${headingText}`}>
                      {L({ ar: 'الوضع النهاري', en: 'Light Mode', fr: 'Mode Clair', tr: 'Aydınlık Mod', id: 'Mode Terang', ur: 'لائٹ موڈ' })}
                    </p>
                    <p className={`text-[10.5px] leading-snug mt-0.5 ${mutedText}`}>
                      {L({ ar: 'إشراقة لؤلؤية عالية التباين للنهار', en: 'Crisp alabaster clarity for daylight', fr: 'Clarté élevée en plein jour', tr: 'Gün ışığında berrak görünüm', id: 'Jernih di siang hari', ur: 'دن کی روشنی میں صاف نظر' })}
                    </p>
                  </button>
                </div>

                {/* Curated 6 Sacred Backdrops Picker */}
                <div className={`rounded-3xl p-3.5 border ${cardSurface}`}>
                  <div className="flex items-center gap-2 mb-2.5">
                    <ImageIcon className={`w-4 h-4 ${accentText}`} />
                    <span className={`text-xs font-extrabold ${headingText}`}>
                      {L({
                        ar: 'اختر خلفية البداية (معاينة فورية خلف الشاشة)',
                        en: 'Pick a Starter Backdrop (Live Preview)',
                        fr: 'Choisissez un fond de départ',
                        tr: 'Başlangıç Arka Planı Seçin',
                        id: 'Pilih Latar Awal',
                        ur: 'ابتدائی پس منظر منتخب کریں',
                      })}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {starterBackdrops.map((bg) => {
                      const active = localBackdropId === bg.id;
                      return (
                        <button
                          key={bg.id}
                          type="button"
                          onClick={() => handlePickBackdrop(bg.id)}
                          className={`group relative rounded-2xl overflow-hidden border transition-all h-20 ${
                            active
                              ? 'border-amber-400 ring-2 ring-amber-400/50 scale-[1.03]'
                              : isLight
                                ? 'border-slate-900/15 opacity-85 hover:opacity-100'
                                : 'border-white/15 opacity-80 hover:opacity-100'
                          }`}
                        >
                          <img
                            src={bg.imageUrl}
                            alt={isAr ? bg.titleAr : bg.titleEn}
                            className="w-full h-full object-cover"
                            loading="lazy"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent flex items-end p-1.5">
                            <span className="text-[9px] font-bold text-white leading-tight truncate w-full text-start">
                              {isAr ? bg.titleAr : isFr ? bg.titleFr : bg.titleEn}
                            </span>
                          </div>
                          {active && (
                            <span className="absolute top-1 end-1 w-4 h-4 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center">
                              <Check className="w-2.5 h-2.5 stroke-[3]" />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </m.section>
            )}

            {/* ==============================================================
                STEP 4: SPIRITUAL PROFILE & MUEZZIN TASTE-TEST
            ============================================================== */}
            {step === 4 && (
              <m.section
                key="step-profile"
                custom={direction}
                variants={slideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-col gap-3.5"
              >
                <div className="text-center">
                  <div
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold mb-2 border ${
                      isLight
                        ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-800'
                        : 'bg-emerald-400/15 border-emerald-300/30 text-emerald-200'
                    }`}
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>
                      {L({
                        ar: 'شخصيتك الروحية وصوت الأذان',
                        en: 'Spiritual Goals & Muezzin',
                        fr: 'Objectifs & Voix du Muezzin',
                        tr: 'Manevi Hedefler & Müezzin',
                        id: 'Target Ibadah & Muadzin',
                        ur: 'روحانی اہداف اور مؤذن',
                      })}
                    </span>
                  </div>
                  <h2 className={`text-xl sm:text-2xl font-extrabold tracking-tight ${headingText}`}>
                    {L({
                      ar: 'خصّص أهدافك اليومية ومؤذنك المفضّل',
                      en: 'Personalize Your Goals & Adhan Voice',
                      fr: 'Personnalisez vos objectifs et l’Adhan',
                      tr: 'Günlük Hedeflerinizi ve Müezzininizi Seçin',
                      id: 'Sesuaikan Tujuan & Suara Adzan',
                      ur: 'اپنے روزمرہ اہداف اور مؤذن منتخب کریں',
                    })}
                  </h2>
                </div>

                {/* Spiritual Intents (multi-select) */}
                <div className={`rounded-3xl p-3.5 border ${cardSurface}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                    <span className={`text-xs font-extrabold ${headingText}`}>
                      {L({ ar: 'ما هي أولوياتك الروحية؟', en: 'Your Spiritual Priorities', fr: 'Vos priorités', tr: 'Öncelikleriniz', id: 'Prioritas Anda', ur: 'آپ کی ترجیحات' })}
                    </span>
                    <div className="flex items-center gap-1">
                      <span className={`text-[10px] font-bold me-1 ${mutedText}`}>
                        {L({ ar: 'ورد القرآن:', en: 'Daily:', fr: 'Quotidien :', tr: 'Günlük:', id: 'Harian:', ur: 'روزانہ:' })}
                      </span>
                      {([5, 10, 20] as const).map((pages) => (
                        <button
                          key={pages}
                          type="button"
                          onClick={() => {
                            triggerSoftHaptic();
                            setDailyQuranPages(pages);
                          }}
                          className={`px-2 py-0.5 rounded-full text-[10px] font-black border transition ${
                            dailyQuranPages === pages
                              ? 'bg-amber-400 text-slate-950 border-amber-400'
                              : isLight
                                ? 'bg-slate-900/5 border-slate-900/10 text-slate-700'
                                : 'bg-white/10 border-white/15 text-white/75'
                          }`}
                        >
                          {pages} {L({ ar: 'ص', en: 'p', fr: 'p', tr: 's', id: 'h', ur: 'ص' })}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {SPIRITUAL_INTENTS.map((intent) => {
                      const active = selectedIntents.includes(intent.id);
                      return (
                        <button
                          key={intent.id}
                          type="button"
                          onClick={() => handleToggleIntent(intent.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl text-xs font-bold border transition ${
                            active
                              ? isLight
                                ? 'bg-emerald-50 border-emerald-500/60 text-emerald-900 shadow-sm'
                                : 'bg-emerald-400/20 border-emerald-300/60 text-emerald-100 shadow-md'
                              : subtleCardSurface
                          }`}
                        >
                          <span>{intent.emoji}</span>
                          <span>
                            {L({
                              ar: intent.titleAr,
                              en: intent.titleEn,
                              fr: intent.titleFr,
                              tr: intent.titleTr,
                              id: intent.titleId,
                              ur: intent.titleUr,
                            })}
                          </span>
                          {active && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Muezzin Taste-Test Grid */}
                <div className={`rounded-3xl p-3.5 border ${cardSurface}`}>
                  <div className="flex items-center justify-between mb-2.5">
                    <span className={`text-xs font-extrabold ${headingText}`}>
                      {L({
                        ar: 'اختر مؤذنك وجرّب الاستماع لعينة صوتية',
                        en: 'Choose & Sample a Muezzin Voice',
                        fr: 'Choisissez et écoutez un Muezzin',
                        tr: 'Müezzin Seçin ve Dinleyin',
                        id: 'Pilih & Dengarkan Muadzin',
                        ur: 'مؤذن منتخب کریں اور نمونہ سنیں',
                      })}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {standardMuezzins.map((mu) => {
                      const selected = localMuezzinId === mu.id;
                      const playing = previewingMuezzinId === mu.id;
                      return (
                        <div
                          key={mu.id}
                          onClick={() => {
                            triggerSoftHaptic();
                            setLocalMuezzinId(mu.id);
                            onSelectMuezzin?.(mu.id);
                          }}
                          className={`cursor-pointer rounded-2xl px-3 py-2.5 border flex items-center justify-between gap-2 transition ${
                            selected
                              ? isLight
                                ? 'bg-amber-50 border-amber-500/70'
                                : 'bg-amber-400/18 border-amber-300/60'
                              : subtleCardSurface
                          }`}
                        >
                          <div className="min-w-0 text-start">
                            <p className={`text-xs font-extrabold truncate ${headingText}`}>
                              {mu.nameAr}
                            </p>
                            <p className={`text-[10px] truncate ${mutedText}`}>
                              {mu.mosqueAr} • {mu.maqamAr}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleToggleMuezzinPreview(mu.id);
                            }}
                            aria-label={playing ? 'Stop preview' : 'Play preview'}
                            className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition ${
                              playing
                                ? 'bg-rose-500 text-white'
                                : 'bg-amber-400/25 hover:bg-amber-400/40 text-amber-300 border border-amber-300/40'
                            }`}
                          >
                            {playing ? (
                              <Square className="w-3 h-3 fill-current" />
                            ) : (
                              <Play className="w-3.5 h-3.5 fill-current ms-0.5" />
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </m.section>
            )}

            {/* ==============================================================
                STEP 5: ACCOUNT SYNC / GUEST + PERSONAL LAUNCH SUMMARY CARD
            ============================================================== */}
            {step === 5 && (
              <m.section
                key="step-account"
                custom={direction}
                variants={slideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-col gap-3.5"
              >
                <div className="text-center">
                  <div
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold mb-2 border ${
                      isLight
                        ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-800'
                        : 'bg-emerald-400/15 border-emerald-300/30 text-emerald-200'
                    }`}
                  >
                    <Cloud className="w-3.5 h-3.5" />
                    <span>
                      {L({
                        ar: 'جاهز للانطلاق',
                        en: 'Ready to Launch',
                        fr: 'Prêt à démarrer',
                        tr: 'Başlamaya Hazır',
                        id: 'Siap Memulai',
                        ur: 'آغاز کے لیے تیار',
                      })}
                    </span>
                  </div>
                  <h2 className={`text-xl sm:text-2xl font-extrabold tracking-tight mb-1 ${headingText}`}>
                    {L({
                      ar: 'ملخص رحلتك الروحية وحفظ الإعدادات',
                      en: 'Your Sanctuary Summary & Sync',
                      fr: 'Résumé de votre espace & Sync',
                      tr: 'Özet ve Hesap Eşitleme',
                      id: 'Ringkasan & Sinkronisasi',
                      ur: 'آپ کا خلاصہ اور اکاؤنٹ سنک',
                    })}
                  </h2>
                </div>

                {/* Personal Launch Summary Card */}
                <div className={`rounded-3xl p-4 border ${cardSurface}`}>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-start">
                    {[
                      { label: L({ ar: 'اللغة', en: 'Language', fr: 'Langue', tr: 'Dil', id: 'Bahasa', ur: 'زبان' }), val: selectedLocaleMeta?.nativeName || locale },
                      { label: L({ ar: 'المدينة', en: 'City', fr: 'Ville', tr: 'Şehir', id: 'Kota', ur: 'شہر' }), val: liveCityCoords.cityLabel },
                      { label: L({ ar: 'المظهر', en: 'Theme', fr: 'Thème', tr: 'Tema', id: 'Tema', ur: 'تھیم' }), val: isLight ? L({ ar: 'نهاري', en: 'Light', fr: 'Clair', tr: 'Açık', id: 'Terang', ur: 'لائٹ' }) : L({ ar: 'داكن', en: 'Dark', fr: 'Sombre', tr: 'Koyu', id: 'Gelap', ur: 'ڈارک' }) },
                      { label: L({ ar: 'ورد القرآن', en: 'Quran Goal', fr: 'Objectif', tr: 'Günlük', id: 'Target', ur: 'ورد' }), val: `${dailyQuranPages} ${L({ ar: 'صفحة/يوم', en: 'p/day', fr: 'p/j', tr: 's/gün', id: 'h/hari', ur: 'ص/دن' })}` },
                      { label: L({ ar: 'المؤذن', en: 'Muezzin', fr: 'Muezzin', tr: 'Müezzin', id: 'Muadzin', ur: 'مؤذن' }), val: selectedMuezzinObj?.nameAr?.replace('الشيخ ', '') || 'علي ملا' },
                    ].map((cell, i) => (
                      <div
                        key={i}
                        className={`rounded-2xl px-2.5 py-2 border ${
                          isLight ? 'bg-slate-900/[0.03] border-slate-900/10' : 'bg-white/[0.05] border-white/10'
                        }`}
                      >
                        <p className={`text-[9.5px] font-bold ${mutedText}`}>{cell.label}</p>
                        <p className={`text-[11px] font-extrabold truncate ${headingText}`}>{cell.val}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {isSignedInGoogle && googleUser ? (
                  <div className={`rounded-3xl p-5 border text-center ${cardSurface}`}>
                    <div className="flex flex-col items-center gap-3">
                      {googleUser.photoURL ? (
                        <img
                          src={googleUser.photoURL}
                          alt={googleUser.displayName}
                          width={64}
                          height={64}
                          className="w-16 h-16 rounded-full object-cover ring-2 ring-emerald-400 shadow-lg"
                        />
                      ) : (
                        <div className="w-16 h-16 rounded-full bg-gradient-to-br from-amber-400 to-emerald-500 text-slate-950 font-extrabold text-xl flex items-center justify-center ring-2 ring-emerald-300 shadow-lg">
                          {googleUser.displayName.slice(0, 1).toUpperCase()}
                        </div>
                      )}
                      <div>
                        <div className={`text-base font-extrabold ${headingText}`}>
                          {googleUser.displayName}
                        </div>
                        {googleUser.email && (
                          <div className={`text-xs font-mono ${mutedText}`}>{googleUser.email}</div>
                        )}
                      </div>
                      <div
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                          isLight ? 'bg-emerald-500/15 text-emerald-800' : 'bg-emerald-400/20 text-emerald-200'
                        }`}
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>
                          {L({ ar: 'تم ربط حسابك بنجاح', en: 'Account linked successfully', fr: 'Compte lié avec succès', tr: 'Hesap bağlandı', id: 'Akun terhubung', ur: 'اکاؤنٹ منسلک ہے' })}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => finishOnboarding('google')}
                        className="mt-1 w-full sm:w-auto px-8 py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-300 to-emerald-400 text-slate-950 font-extrabold text-sm shadow-xl hover:brightness-105 active:scale-[0.99] transition inline-flex items-center justify-center gap-2"
                      >
                        <Sparkles className="w-4 h-4" />
                        <span>
                          {isReplayMode
                            ? L({ ar: 'حفظ والعودة لمِشكاة', en: 'Save & Return', fr: 'Enregistrer', tr: 'Kaydet ve Dön', id: 'Simpan & Kembali', ur: 'محفوظ کریں' })
                            : L({ ar: 'ابدأ رحلتك في مِشكاة', en: 'Launch Mishkah', fr: 'Entrer dans Mishkah', tr: 'Mişkat’a Başla', id: 'Masuk ke Mishkah', ur: 'مشکاۃ شروع کریں' })}
                        </span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div
                      className={`rounded-3xl p-4 sm:p-5 border flex flex-col justify-between gap-3 text-start ${
                        isLight
                          ? 'bg-white/90 border-amber-500/45 shadow-lg'
                          : 'bg-gradient-to-br from-amber-400/12 via-white/[0.06] to-emerald-400/10 border-amber-300/40 shadow-xl'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="w-9 h-9 rounded-2xl bg-white shadow-md flex items-center justify-center">
                            <GoogleBrandIcon className="w-5 h-5" />
                          </span>
                          <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300">
                            {L({ ar: 'مُوصى به', en: 'Recommended', fr: 'Recommandé', tr: 'Önerilen', id: 'Disarankan', ur: 'تجویز کردہ' })}
                          </span>
                        </div>
                        <h3 className={`text-sm font-extrabold mb-1 ${headingText}`}>
                          {L({ ar: 'ربط حساب Google', en: 'Link Google Account', fr: 'Lier un compte Google', tr: 'Google Hesabını Bağla', id: 'Tautkan Akun Google', ur: 'گوگل اکاؤنٹ منسلک کریں' })}
                        </h3>
                        <p className={`text-[11.5px] leading-relaxed ${bodyText}`}>
                          {L({ ar: 'مزامنة الختمة والتسبيح والإعدادات بخزنة AES-256 عبر أجهزتك.', en: 'Sync Khatmah, Tasbih & settings safely across all your devices.', fr: 'Synchronisez Khatmah et réglages sur tous vos appareils.', tr: 'Tüm cihazlarda güvenli eşitleme.', id: 'Sinkronisasi aman antar perangkat.', ur: 'تمام آلات پر محفوظ ہم آہنگی۔' })}
                        </p>
                      </div>
                      <div className="space-y-2">
                        <button
                          type="button"
                          disabled={authBusy}
                          onClick={() => void handleGoogleConnect()}
                          className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-300 to-emerald-400 text-slate-950 font-extrabold text-xs sm:text-sm shadow-lg hover:brightness-105 disabled:opacity-65 transition flex items-center justify-center gap-2"
                        >
                          {authBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <GoogleBrandIcon className="w-4 h-4" />}
                          <span>{L({ ar: 'الربط بحساب Google الآن', en: 'Continue with Google', fr: 'Continuer avec Google', tr: 'Google ile Devam Et', id: 'Lanjutkan dengan Google', ur: 'گوگل کے ساتھ جاری رکھیں' })}</span>
                        </button>
                        {authError && (
                          <p role="alert" className="text-[11px] rounded-xl px-2.5 py-1.5 border bg-rose-500/15 border-rose-400/35 text-rose-200">
                            {authError}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className={`rounded-3xl p-4 sm:p-5 border flex flex-col justify-between gap-3 text-start ${cardSurface}`}>
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className={`w-9 h-9 rounded-2xl border flex items-center justify-center ${isLight ? 'bg-slate-900/5 border-slate-900/10 text-slate-700' : 'bg-white/10 border-white/15 text-sky-200'}`}>
                            <UserRound className="w-5 h-5" />
                          </span>
                          <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${isLight ? 'bg-slate-900/5 text-slate-600' : 'bg-white/10 text-white/70'}`}>
                            <Lock className="w-3 h-3" /> 100%
                          </span>
                        </div>
                        <h3 className={`text-sm font-extrabold mb-1 ${headingText}`}>
                          {L({ ar: 'المتابعة كزائر محلي', en: 'Continue as Guest', fr: 'Continuer en Invité', tr: 'Misafir Devam Et', id: 'Lanjut sebagai Tamu', ur: 'بطور مہمان جاری رکھیں' })}
                        </h3>
                        <p className={`text-[11.5px] leading-relaxed ${bodyText}`}>
                          {L({ ar: 'خصوصية محلية كاملة على جهازك بدون تسجيل، ويمكنك ربط حسابك لاحقاً في أي وقت.', en: 'Full local privacy with zero sign-in required. Link an account anytime later.', fr: 'Confidentialité locale totale sans inscription.', tr: 'Giriş yapmadan tam gizlilik.', id: 'Privasi lokal penuh tanpa login.', ur: 'مکمل مقامی رازداری کے ساتھ شروع کریں۔' })}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => finishOnboarding('guest')}
                        className={`w-full py-3 px-4 rounded-2xl font-extrabold text-xs sm:text-sm border transition flex items-center justify-center gap-2 ${
                          isLight
                            ? 'bg-slate-900 text-white border-slate-900 hover:bg-slate-800 shadow-md'
                            : 'bg-white/12 text-white border-white/25 hover:bg-white/20'
                        }`}
                      >
                        <Sparkles className="w-4 h-4" />
                        <span>
                          {isReplayMode
                            ? L({ ar: 'حفظ الإعدادات والإغلاق', en: 'Save & Close Tour', fr: 'Enregistrer et fermer', tr: 'Kaydet ve Kapat', id: 'Simpan & Tutup', ur: 'محفوظ کر کے بند کریں' })
                            : L({ ar: 'انطلق في مِشكاة كزائر', en: 'Launch Mishkah as Guest', fr: 'Entrer en Invité', tr: 'Misafir Olarak Başla', id: 'Masuk sebagai Tamu', ur: 'بطور مہمان شروع کریں' })}
                        </span>
                      </button>
                    </div>
                  </div>
                )}
              </m.section>
            )}
          </AnimatePresence>
        </div>
      </main>

      {/* Bottom Action Footer */}
      <footer
        className="relative z-10 w-full max-w-3xl mx-auto px-4 sm:px-6 pt-2 pb-4 flex items-center justify-between gap-3 shrink-0"
        style={{ paddingBottom: 'calc(var(--safe-bottom, 0px) + 16px)' }}
      >
        {step > 0 ? (
          <button
            type="button"
            onClick={handlePrev}
            className={`px-4 py-3 rounded-2xl text-xs sm:text-sm font-bold border transition inline-flex items-center gap-1.5 ${
              isLight
                ? 'bg-white/85 border-slate-900/12 text-slate-800 hover:bg-white'
                : 'bg-white/[0.08] border-white/15 text-white/85 hover:bg-white/15'
            }`}
          >
            {isRtl ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
            <span>{L({ ar: 'السابق', en: 'Back', fr: 'Retour', tr: 'Geri', id: 'Kembali', ur: 'واپس' })}</span>
          </button>
        ) : (
          <div className="w-20" />
        )}

        {step < TOTAL_STEPS - 1 ? (
          <button
            type="button"
            onClick={handleNext}
            className="flex-1 sm:flex-none sm:min-w-[210px] py-3 px-6 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-300 to-emerald-400 text-slate-950 font-extrabold text-xs sm:text-sm shadow-[0_10px_28px_rgba(245,158,11,0.30)] hover:brightness-105 active:scale-[0.99] transition inline-flex items-center justify-center gap-2"
          >
            <span>
              {step === 0
                ? L({ ar: 'ابدأ التخصيص والجولة', en: 'Start Tour & Setup', fr: 'Commencer', tr: 'Başla', id: 'Mulai Tur', ur: 'آغاز کریں' })
                : L({ ar: 'التالي', en: 'Continue', fr: 'Continuer', tr: 'Devam Et', id: 'Lanjutkan', ur: 'آگے بڑھیں' })}
            </span>
            {isRtl ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
          </button>
        ) : (
          <div className={`text-[11px] font-medium ${mutedText}`}>
            {L({
              ar: 'يمكنك إعادة هذه الجولة في أي وقت من قائمة الأدوات',
              en: 'Replay this tour anytime from Quick Tools',
              fr: 'Relancez cette visite depuis les outils rapides',
              tr: 'Bu turu istediğiniz zaman tekrarlayabilirsiniz',
              id: 'Ulangi tur ini kapan saja dari Alat Cepat',
              ur: 'یہ تعارف کسی بھی وقت دوبارہ دیکھ سکتے ہیں',
            })}
          </div>
        )}
      </footer>
    </div>
  );
}
