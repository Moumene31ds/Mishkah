'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Cloud,
  Compass,
  Globe,
  Hand,
  Loader2,
  Lock,
  Moon,
  Navigation,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  UserRound,
  Users,
  WifiOff,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import type { AppLocale } from '@/data/translations';
import {
  signInWithGooglePro,
  type MishkahGoogleUser,
} from '@/lib/googleAuthEngine';

export const ONBOARDING_STORAGE_KEY = 'mishkah_onboarding_completed_v1';
export const ONBOARDING_GUEST_KEY = 'mishkah_guest_mode_v1';

interface FirstRunOnboardingOverlayProps {
  themeMode: 'dark' | 'light';
  onSelectThemeMode: (mode: 'dark' | 'light') => void;
  googleUser: MishkahGoogleUser | null;
  onGoogleUserChanged: (user: MishkahGoogleUser | null) => void;
  onSyncNow?: () => Promise<{ ok: boolean; error?: string; syncedAt?: number }>;
  onComplete: (result: { mode: 'google' | 'guest' }) => void;
}

type PillarId = 'lens' | 'quran' | 'majlis' | 'qibla';

const TOTAL_STEPS = 5;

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
}: FirstRunOnboardingOverlayProps) {
  const { locale, dir, isRtl, setLocale, availableLocales, L } = useI18n();
  const isLight = themeMode === 'light';

  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);
  const [activePillar, setActivePillar] = useState<PillarId>('lens');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [exiting, setExiting] = useState(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const isSignedInGoogle = Boolean(googleUser && !googleUser.isAnonymous);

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
    if (step < TOTAL_STEPS - 1) {
      goToStep(step + 1);
    }
  }, [step, goToStep]);

  const handlePrev = useCallback(() => {
    if (step > 0) {
      goToStep(step - 1);
    }
  }, [step, goToStep]);

  const finishOnboarding = useCallback(
    (mode: 'google' | 'guest') => {
      if (exiting) return;
      triggerSoftHaptic();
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
        onComplete({ mode });
      }, 360);
    },
    [exiting, onComplete]
  );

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

  // Lock background scroll while onboarding is active
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  // Auto-cycle pillar preview gently on Step 1 until user interacts
  const [pillarTouched, setPillarTouched] = useState(false);
  useEffect(() => {
    if (step !== 1 || pillarTouched) return;
    const order: PillarId[] = ['lens', 'quran', 'majlis', 'qibla'];
    const id = window.setInterval(() => {
      setActivePillar((curr) => {
        const idx = order.indexOf(curr);
        return order[(idx + 1) % order.length];
      });
    }, 4200);
    return () => window.clearInterval(id);
  }, [step, pillarTouched]);

  const pillars: Array<{
    id: PillarId;
    icon: React.ReactNode;
    accent: string;
    title: string;
    subtitle: string;
    badge: string;
  }> = [
    {
      id: 'lens',
      icon: <Sparkles className="w-4 h-4" />,
      accent: 'amber',
      title: L({
        ar: 'العدسة السائلة والمواقيت',
        en: 'Liquid Lens & Prayer Times',
        fr: 'Lentille Liquide & Horaires',
        tr: 'Sıvı Mercek & Namaz Vakitleri',
        id: 'Lensa Cair & Jadwal Shalat',
        ur: 'مائع لینس اور اوقاتِ نماز',
      }),
      subtitle: L({
        ar: 'حسابات فلكية دقيقة لموقعك مع عدسة زجاجية حية تتبدل ألوانها مع حركة الشمس والقمر، وتسبيح فوري بلمسة.',
        en: 'Astronomical prayer times tuned to your location inside a live circadian liquid glass lens with one-tap Tasbih.',
        fr: 'Horaires astronomiques précis dans une lentille en verre liquide qui suit le ciel, avec Tasbih tactile.',
        tr: 'Konumunuza özel astronomik vakitler, gökyüzüyle değişen canlı sıvı cam mercek ve tek dokunuşla tesbih.',
        id: 'Jadwal shalat astronomis akurat dalam lensa kaca cair yang mengikuti langit, plus tasbih satu sentuhan.',
        ur: 'آپ کے مقام کے عین مطابق فلکی اوقاتِ نماز، آسمان کے ساتھ رنگ بدلتا لینس اور ایک لمس پر تسبیح۔',
      }),
      badge: L({
        ar: 'مواقيت فلكية 100%',
        en: 'Astronomical Precision',
        fr: 'Précision Astronomique',
        tr: 'Astronomik Hassasiyet',
        id: 'Akurasi Astronomis',
        ur: 'فلکیاتی درستگی',
      }),
    },
    {
      id: 'quran',
      icon: <BookOpen className="w-4 h-4" />,
      accent: 'emerald',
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
        tr: 'Renkli tecvidli tam Kur’an, çevrimdışı tefsir, seçkin kariler ve hatim takibi.',
        id: 'Al-Qur’an lengkap dengan tajwid berwarna, tafsir offline, qari pilihan, dan pelacak khatam.',
        ur: 'رنگین تجوید کے ساتھ مکمل قرآن، آف لائن تفسیر المیسر، نامور قراء اور ختمِ قرآن ٹریکنگ۔',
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
      id: 'majlis',
      icon: <Users className="w-4 h-4" />,
      accent: 'sky',
      title: L({
        ar: 'مجالس الختمة والعبادة',
        en: 'Live Majlis & Companion',
        fr: 'Majlis & Compagnon',
        tr: 'Canlı Hatim & İbadet',
        id: 'Majelis Khatam & Ibadah',
        ur: 'مجالسِ ختم اور عبادت',
      }),
      subtitle: L({
        ar: 'انضم لحلقات ختمة حية مع الأهل والأصدقاء في غرفة نورانية واحدة، مع حصن المسلم، الأذكار، ومنصة الحفظ.',
        en: 'Join live Khatmah circles with family and friends in a luminous room, plus Adhkar, Duas, and Hifz studio.',
        fr: 'Rejoignez des cercles de Khatmah en direct avec vos proches, plus Adhkar, invocations et mémorisation.',
        tr: 'Ailenizle canlı hatim halkalarına katılın; zikirler, dualar ve ezber stüdyosu hep yanınızda.',
        id: 'Gabung lingkaran khatam langsung bersama keluarga, lengkap dengan dzikir, doa, dan studio hafalan.',
        ur: 'اہلِ خانہ کے ساتھ لائیو ختمِ قرآن محافل میں شامل ہوں، اذکار، دعائیں اور حفظ اسٹوڈیو کے ساتھ۔',
      }),
      badge: L({
        ar: 'ختمات جماعية حية',
        en: 'Live Shared Circles',
        fr: 'Cercles en Direct',
        tr: 'Canlı Halkalar',
        id: 'Lingkaran Langsung',
        ur: 'لائیو اجتماعی ختم',
      }),
    },
    {
      id: 'qibla',
      icon: <Compass className="w-4 h-4" />,
      accent: 'violet',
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
        en: 'Augmented-reality Qibla compass with distance to Makkah, paired with PIN lock & AES-256 encrypted privacy.',
        fr: 'Boussole Qibla en réalité augmentée, verrouillage PIN et chiffrement AES-256 pour une confidentialité totale.',
        tr: 'Artırılmış gerçeklik kıble pusulası, PIN kilidi ve AES-256 şifreli tam gizlilik.',
        id: 'Kompas kiblat AR dengan jarak ke Makkah, kunci PIN, dan enkripsi privasi AES-256.',
        ur: 'اے آر قبلہ کمپاس، مکہ مکرمہ تک فاصلہ، پن لاک اور AES-256 خفیہ کاری کے ساتھ مکمل رازداری۔',
      }),
      badge: L({
        ar: 'تشفير محلي آمن',
        en: 'Zero-Tracking Privacy',
        fr: 'Confidentialité Totale',
        tr: 'Sıfır İzleme Gizliliği',
        id: 'Privasi Tanpa Pelacakan',
        ur: 'مکمل رازداری',
      }),
    },
  ];

  const quickGuideItems = [
    {
      num: '01',
      icon: <Hand className="w-4 h-4 text-amber-400" />,
      title: L({
        ar: 'المس العدسة السائلة للتسبيح',
        en: 'Tap the Liquid Lens for Tasbih',
        fr: 'Touchez la lentille pour le Tasbih',
        tr: 'Tesbih için Sıvı Merceğe Dokun',
        id: 'Ketuk Lensa Cair untuk Tasbih',
        ur: 'تسبیح کے لیے مائع لینس پر ٹیپ کریں',
      }),
      desc: L({
        ar: 'كل لمسة على الدائرة الوسطى تحسب تسبيحة مع موجات ضوئية واهتزاز لطيف، ويمكنك تبديل الذكر بنقرة.',
        en: 'Each tap on the center glass orb counts a Tasbih with fluid ripples & subtle haptics.',
        fr: 'Chaque toucher compte un Tasbih avec ondes lumineuses et retour haptique doux.',
        tr: 'Orta cam küreye her dokunuş, ışık dalgaları ve nazik titreşimle tesbih sayar.',
        id: 'Setiap ketukan menghitung tasbih dengan riak cahaya lembut dan getaran halus.',
        ur: 'مرکزی شیشے پر ہر لمس خوبصورت روشنی کی لہر اور ہلکی کمپن کے ساتھ تسبیح شمار کرتا ہے۔',
      }),
    },
    {
      num: '02',
      icon: <Navigation className="w-4 h-4 text-emerald-400" />,
      title: L({
        ar: 'تنقّل فوري من الشريط السفلي',
        en: 'Instant Navigation via Bottom Dock',
        fr: 'Navigation rapide en bas d’écran',
        tr: 'Alt Çubuktan Anında Geçiş',
        id: 'Navigasi Instan di Bilah Bawah',
        ur: 'نیچے بار سے فوری رسائی',
      }),
      desc: L({
        ar: 'تنقّل بسرعة فائقة بين الرئيسية، المصحف الشريف، بوصلة القبلة، مجالس الختمة، ورفيق العبادة.',
        en: 'Switch effortlessly between Home, Holy Quran, Qibla Compass, Majlis circles, and Worship tools.',
        fr: 'Passez instantanément entre Accueil, Coran, Qibla, Majlis et Compagnon d’adoration.',
        tr: 'Ana Ekran, Kur’an, Kıble, Hatim Meclisi ve İbadet araçları arasında anında geçin.',
        id: 'Beralih cepat antara Beranda, Al-Qur’an, Kiblat, Majelis, dan Panduan Ibadah.',
        ur: 'ہوم، قرآن مجید، قبلہ، مجالس اور عبادت کے ٹولز کے درمیان لمحوں میں منتقل ہوں۔',
      }),
    },
    {
      num: '03',
      icon: <WifiOff className="w-4 h-4 text-sky-400" />,
      title: L({
        ar: 'رفيقك حتى بدون إنترنت',
        en: 'Built Offline-First',
        fr: 'Fonctionne 100 % Hors-ligne',
        tr: 'İnternetsiz Tam Çalışma',
        id: 'Bekerja Penuh Tanpa Internet',
        ur: 'انٹرنیٹ کے بغیر مکمل سہولت',
      }),
      desc: L({
        ar: 'المصحف، التفسير الميسّر، الأذكار، وحساب المواقيت الفلكية مخزّنة محلياً لتبقى معك في السفر والمسجد.',
        en: 'Mushaf, Tafsir, Adhkar, and astronomical prayer schedules stay ready offline anywhere you travel.',
        fr: 'Coran, Tafsir, Adhkar et horaires restent accessibles sans connexion partout où vous allez.',
        tr: 'Mushaf, tefsir, zikirler ve namaz vakitleri yolculukta bile çevrimdışı hazırdır.',
        id: 'Al-Qur’an, tafsir, dzikir, dan jadwal shalat selalu siap meski tanpa koneksi.',
        ur: 'قرآن، تفسیر، اذکار اور اوقاتِ نماز سفر اور مسجد میں بھی بغیر انٹرنیٹ دستیاب رہتے ہیں۔',
      }),
    },
    {
      num: '04',
      icon: <SlidersHorizontal className="w-4 h-4 text-violet-400" />,
      title: L({
        ar: 'تخصيص شامل من الشريط العلوي',
        en: 'Personalize from the Top Bar',
        fr: 'Personnalisez depuis la barre haute',
        tr: 'Üst Çubuktan Kişiselleştirin',
        id: 'Sesuaikan dari Bilah Atas',
        ur: 'اوپری بار سے مکمل ترتیبات',
      }),
      desc: L({
        ar: 'غيّر الخلفيات السماوية، صوت المؤذن، التنبيهات الذكية، الوضع الداكن أو النهاري، وحسابك في أي وقت.',
        en: 'Customize sky backdrops, Muezzin voice, smart Adhan alerts, dark/light theme, and account anytime.',
        fr: 'Modifiez l’arrière-plan, la voix du Muezzin, les alertes Adhan, le thème et votre compte à tout moment.',
        tr: 'Arka planı, müezzin sesini, akıllı ezan uyarılarını, temayı ve hesabınızı dilediğiniz an değiştirin.',
        id: 'Ubah latar langit, suara muadzin, notifikasi adzan, tema, dan akun kapan saja.',
        ur: 'پس منظر، مؤذن کی آواز، اذان الرٹس، تھیم اور اکاؤنٹ کسی بھی وقت تبدیل کریں۔',
      }),
    },
  ];

  // Dynamic visual palette for Dark vs Light mode
  const bgStyle: React.CSSProperties = isLight
    ? {
        background:
          'radial-gradient(ellipse 90% 60% at 50% 0%, rgba(251, 191, 36, 0.22) 0%, rgba(16, 185, 129, 0.08) 42%, rgba(241, 245, 249, 0.98) 78%, #eef3f9 100%)',
      }
    : {
        background:
          'radial-gradient(ellipse 85% 55% at 50% 0%, rgba(245, 158, 11, 0.20) 0%, rgba(16, 185, 129, 0.10) 38%, rgba(8, 13, 28, 0.98) 74%, #040711 100%)',
      };

  const cardSurface = isLight
    ? 'bg-white/75 border-slate-900/10 shadow-[0_14px_40px_rgba(15,23,42,0.08)] backdrop-blur-xl'
    : 'bg-white/[0.06] border-white/15 shadow-[0_18px_48px_rgba(0,0,0,0.45)] backdrop-blur-xl';

  const subtleCardSurface = isLight
    ? 'bg-white/60 border-slate-900/10 hover:bg-white/90 hover:border-amber-500/40'
    : 'bg-white/[0.04] border-white/10 hover:bg-white/[0.09] hover:border-amber-300/35';

  const headingText = isLight ? 'text-slate-900' : 'text-white';
  const bodyText = isLight ? 'text-slate-600' : 'text-white/75';
  const mutedText = isLight ? 'text-slate-500' : 'text-white/55';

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

  return (
    <div
      dir={dir}
      role="dialog"
      aria-modal="true"
      aria-label={L({
        ar: 'الترحيب وإعداد مِشكاة لأول مرة',
        en: 'Mishkah First-Run Welcome & Setup',
        fr: 'Bienvenue et configuration Mishkah',
        tr: 'Mişkat Hoş Geldiniz ve Kurulum',
        id: 'Selamat Datang & Pengaturan Mishkah',
        ur: 'مشکاۃ خوش آمدید اور ابتدائی ترتیب',
      })}
      style={bgStyle}
      className={`fixed inset-0 z-[110] flex flex-col overflow-hidden transition-all duration-500 ${
        exiting ? 'opacity-0 scale-[1.03] pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Subtle Celestial Ambient Orbs & Islamic Starlight Filigree */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        {/* Ambient golden lantern orb */}
        <m.div
          animate={{
            scale: [1, 1.12, 1],
            opacity: isLight ? [0.35, 0.52, 0.35] : [0.22, 0.36, 0.22],
          }}
          transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -top-24 start-1/2 -translate-x-1/2 w-[420px] h-[420px] rounded-full blur-3xl"
          style={{
            background: isLight
              ? 'radial-gradient(circle, rgba(251,191,36,0.45) 0%, rgba(16,185,129,0.14) 55%, transparent 75%)'
              : 'radial-gradient(circle, rgba(245,158,11,0.42) 0%, rgba(56,189,248,0.14) 55%, transparent 75%)',
          }}
        />
        {/* Bottom emerald/sky aurora orb */}
        <m.div
          animate={{
            scale: [1, 1.15, 1],
            x: [0, 18, 0],
          }}
          transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -bottom-32 -end-20 w-[340px] h-[340px] rounded-full blur-3xl"
          style={{
            background: isLight
              ? 'radial-gradient(circle, rgba(16,185,129,0.22) 0%, rgba(56,189,248,0.12) 60%, transparent 78%)'
              : 'radial-gradient(circle, rgba(16,185,129,0.24) 0%, rgba(99,102,241,0.16) 60%, transparent 78%)',
          }}
        />
        {/* Delicate Islamic geometric 8-point star pattern overlay */}
        <svg
          className={`absolute inset-0 w-full h-full ${isLight ? 'opacity-[0.045]' : 'opacity-[0.05]'}`}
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

      {/* Top Header: Brand + Progress Pills + Quick Skip to Setup */}
      <header
        className="relative z-10 w-full max-w-2xl mx-auto px-4 sm:px-6 pt-4 pb-2 flex items-center justify-between gap-3 shrink-0"
        style={{ paddingTop: 'calc(var(--safe-top, 0px) + 14px)' }}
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
            <div className={`text-sm font-extrabold tracking-tight truncate ${headingText}`}>
              {L({
                ar: 'مِشكاة',
                en: 'Mishkah',
                fr: 'Mishkah',
                tr: 'Mişkat',
                id: 'Mishkah',
                ur: 'مشکاۃ',
              })}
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
                        ? 'w-2.5 bg-emerald-500/70 hover:bg-emerald-500'
                        : 'w-2.5 bg-amber-300/65 hover:bg-amber-300'
                      : isLight
                        ? 'w-2 bg-slate-900/15 hover:bg-slate-900/30'
                        : 'w-2 bg-white/20 hover:bg-white/35'
                }`}
              />
            );
          })}
        </div>

        {/* Skip straight to Theme/Account setup */}
        {step < 3 ? (
          <button
            type="button"
            onClick={() => goToStep(3)}
            className={`px-3 py-1.5 rounded-full text-[11px] font-bold transition border shrink-0 ${
              isLight
                ? 'bg-white/70 border-slate-900/10 text-slate-700 hover:bg-white'
                : 'bg-white/[0.07] border-white/15 text-white/80 hover:bg-white/15 hover:text-white'
            }`}
          >
            {L({
              ar: 'تخطي',
              en: 'Skip',
              fr: 'Passer',
              tr: 'Geç',
              id: 'Lewati',
              ur: 'چھوڑیں',
            })}
          </button>
        ) : (
          <div className="w-12 shrink-0" />
        )}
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
          if (swipeForward) {
            handleNext();
          } else {
            handlePrev();
          }
        }}
      >
        <div className="w-full max-w-2xl mx-auto my-auto">
          <AnimatePresence mode="wait" custom={direction}>
            {/* ==============================================================
                STEP 0: WELCOME & LANGUAGE SELECTION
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
                {/* Luminous Emblem Halo */}
                <div className="relative mb-5 flex items-center justify-center">
                  <m.div
                    animate={{ rotate: 360 }}
                    transition={{ duration: 28, repeat: Infinity, ease: 'linear' }}
                    className={`w-28 h-28 rounded-full border border-dashed ${
                      isLight ? 'border-amber-500/45' : 'border-amber-300/35'
                    }`}
                  />
                  <m.div
                    animate={{ scale: [1, 1.08, 1], opacity: [0.55, 0.85, 0.55] }}
                    transition={{ duration: 3.8, repeat: Infinity, ease: 'easeInOut' }}
                    className="absolute w-24 h-24 rounded-full blur-xl"
                    style={{
                      background:
                        'radial-gradient(circle, rgba(251,191,36,0.5) 0%, rgba(16,185,129,0.22) 65%, transparent 100%)',
                    }}
                  />
                  <img
                    src="/icons/mishkah-icon-192.png"
                    alt="مِشكاة"
                    width={78}
                    height={78}
                    className={`absolute w-[78px] h-[78px] rounded-[24px] object-cover shadow-2xl ring-2 ${
                      isLight ? 'ring-amber-400/70' : 'ring-amber-300/45'
                    }`}
                  />
                </div>

                {/* Radiant Greeting Pill */}
                <div
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold mb-3 border ${
                    isLight
                      ? 'bg-amber-500/12 border-amber-500/30 text-amber-800'
                      : 'bg-amber-400/15 border-amber-300/30 text-amber-200'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {L({
                      ar: 'نورٌ على نور — التشغيل الأول',
                      en: 'Light Upon Light — First Launch',
                      fr: 'Lumière sur Lumière — Premier Lancement',
                      tr: 'Nur Üstüne Nur — İlk Başlatma',
                      id: 'Cahaya di Atas Cahaya — Mulai Pertama',
                      ur: 'نورٌ علیٰ نور — پہلا آغاز',
                    })}
                  </span>
                </div>

                <h1 className={`text-2xl sm:text-3xl font-extrabold tracking-tight mb-2 ${headingText}`}>
                  {L({
                    ar: 'أهلاً بك في مِشكاة',
                    en: 'Welcome to Mishkah',
                    fr: 'Bienvenue dans Mishkah',
                    tr: 'Mişkat’a Hoş Geldiniz',
                    id: 'Selamat Datang di Mishkah',
                    ur: 'مشکاۃ میں خوش آمدید',
                  })}
                </h1>
                <p className={`text-xs sm:text-sm max-w-md leading-relaxed mb-6 ${bodyText}`}>
                  {L({
                    ar: 'رفيقك الروحي بتقنية الزجاج السائل: المواقيت الفلكية، المصحف التفاعلي، التجويد الذكي، ومجالس الختمة. اختر لغتك المفضلة لنبدأ الرحلة.',
                    en: 'Your Liquid Glass spiritual companion for astronomical prayer times, interactive Quran, smart Tajweed, and live Khatmah circles. Choose your language to begin.',
                    fr: 'Votre compagnon spirituel en verre liquide : horaires astronomiques, Coran interactif, Tajwid et cercles de Khatmah. Choisissez votre langue pour commencer.',
                    tr: 'Astronomik namaz vakitleri, etkileşimli Kur’an, akıllı tecvid ve canlı hatim halkaları için manevi rehberiniz. Başlamak için dilinizi seçin.',
                    id: 'Pendamping spiritual Kaca Cair Anda untuk jadwal shalat astronomis, Al-Qur’an interaktif, tajwid cerdas, dan majelis khatam. Pilih bahasa Anda.',
                    ur: 'فلکی اوقاتِ نماز، انٹرایکٹو قرآن، اسمارٹ تجوید اور لائیو ختمِ قرآن کے لیے آپ کا روحانی رفیق۔ آغاز کے لیے اپنی زبان منتخب کریں۔',
                  })}
                </p>

                {/* Language Selection Grid */}
                <div className={`w-full rounded-3xl p-4 sm:p-5 border ${cardSurface}`}>
                  <div className="flex items-center justify-between mb-3.5">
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
                      {availableLocales.length}{' '}
                      {L({
                        ar: 'لغات',
                        en: 'Languages',
                        fr: 'Langues',
                        tr: 'Dil',
                        id: 'Bahasa',
                        ur: 'زبانیں',
                      })}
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
                                ? 'bg-gradient-to-br from-amber-50 to-emerald-50 border-amber-500/70 shadow-[0_6px_22px_rgba(245,158,11,0.18)] ring-1 ring-amber-400/50'
                                : 'bg-gradient-to-br from-amber-400/20 via-amber-300/10 to-emerald-400/15 border-amber-300/65 shadow-[0_8px_26px_rgba(245,158,11,0.22)]'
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
                STEP 1: INTRODUCTORY APP SHOWCASE (4 INTERACTIVE PILLARS)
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
                        ar: 'جولة تعريفية تفاعلية',
                        en: 'Interactive App Tour',
                        fr: 'Visite Interactive',
                        tr: 'Etkileşimli Tanıtım',
                        id: 'Tur Aplikasi Interaktif',
                        ur: 'انٹرایکٹو تعارف',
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

                {/* Animated Live Visual Stage */}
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
                      {/* Miniature Interactive Visual Preview */}
                      <div
                        className={`relative w-full sm:w-48 h-36 sm:h-40 rounded-2xl shrink-0 flex flex-col items-center justify-center overflow-hidden border ${
                          isLight
                            ? 'bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 border-slate-900/15 text-white'
                            : 'bg-gradient-to-br from-[#070d1e] via-[#0c1630] to-[#060a16] border-white/15 text-white'
                        }`}
                      >
                        {activePillarObj.id === 'lens' && (
                          <>
                            <m.div
                              animate={{ rotate: 360 }}
                              transition={{ duration: 16, repeat: Infinity, ease: 'linear' }}
                              className="w-24 h-24 rounded-full border-2 border-amber-300/40 border-t-amber-300 border-r-emerald-300/70 flex items-center justify-center shadow-[0_0_30px_rgba(251,191,36,0.28)]"
                            />
                            <div className="absolute flex flex-col items-center">
                              <span className="text-[9px] font-bold text-amber-200/90">
                                {L({ ar: 'صلاة المغرب', en: 'Maghrib', fr: 'Maghrib', tr: 'Akşam', id: 'Maghrib', ur: 'مغرب' })}
                              </span>
                              <span className="text-lg font-mono font-extrabold tracking-tight text-white tabular-nums">
                                01:42:18
                              </span>
                              <span className="text-[9px] text-emerald-300 font-semibold">
                                {L({ ar: 'المس للتسبيح', en: 'Tap Tasbih', fr: 'Tasbih', tr: 'Tesbih', id: 'Tasbih', ur: 'تسبیح' })}
                              </span>
                            </div>
                          </>
                        )}

                        {activePillarObj.id === 'quran' && (
                          <div className="px-4 text-center flex flex-col items-center gap-2">
                            <span className="text-[9px] px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-200 border border-emerald-300/30 font-bold">
                              سورة النور • ٣٥
                            </span>
                            <p
                              className="text-base sm:text-lg leading-relaxed text-amber-50"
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
                                  transition={{
                                    duration: 1.2,
                                    repeat: Infinity,
                                    delay: i * 0.12,
                                  }}
                                  className="w-1 rounded-full bg-gradient-to-t from-emerald-400 to-amber-300"
                                  style={{ height: h }}
                                />
                              ))}
                            </div>
                          </div>
                        )}

                        {activePillarObj.id === 'majlis' && (
                          <div className="relative w-full h-full flex items-center justify-center">
                            {[
                              { cx: -38, cy: -22, color: '#34d399', delay: 0 },
                              { cx: 40, cy: -18, color: '#fbbf24', delay: 0.4 },
                              { cx: -32, cy: 26, color: '#38bdf8', delay: 0.8 },
                              { cx: 36, cy: 24, color: '#a78bfa', delay: 1.2 },
                            ].map((orb, idx) => (
                              <m.div
                                key={idx}
                                animate={{
                                  y: [orb.cy - 4, orb.cy + 4, orb.cy - 4],
                                  scale: [0.95, 1.1, 0.95],
                                }}
                                transition={{
                                  duration: 3,
                                  repeat: Infinity,
                                  delay: orb.delay,
                                }}
                                className="absolute w-6 h-6 rounded-full blur-[1px]"
                                style={{
                                  left: `calc(50% + ${orb.cx}px - 12px)`,
                                  top: `calc(50% + ${orb.cy}px - 12px)`,
                                  background: `radial-gradient(circle, ${orb.color} 0%, transparent 72%)`,
                                }}
                              />
                            ))}
                            <div className="relative z-10 w-16 h-16 rounded-2xl bg-white/10 border border-amber-300/40 backdrop-blur-md flex flex-col items-center justify-center shadow-lg">
                              <Users className="w-5 h-5 text-amber-300 mb-0.5" />
                              <span className="text-[10px] font-mono font-bold text-emerald-200">
                                18 / 30
                              </span>
                            </div>
                          </div>
                        )}

                        {activePillarObj.id === 'qibla' && (
                          <div className="relative flex flex-col items-center justify-center">
                            <div className="w-24 h-24 rounded-full border border-violet-300/35 bg-white/[0.04] flex items-center justify-center relative">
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
                      </div>

                      {/* Pillar Details */}
                      <div className="flex-1 text-start">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold mb-2 ${
                            isLight
                              ? 'bg-amber-500/15 text-amber-900'
                              : 'bg-amber-400/18 text-amber-200'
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

                {/* 4 Interactive Pillar Tabs */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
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
                        className={`rounded-2xl p-3 text-start border transition-all duration-200 flex flex-col gap-1.5 ${
                          isSelected
                            ? isLight
                              ? 'bg-gradient-to-br from-amber-50 to-emerald-50 border-amber-500/70 shadow-md'
                              : 'bg-gradient-to-br from-amber-400/20 to-emerald-400/15 border-amber-300/60 shadow-lg'
                            : subtleCardSurface
                        }`}
                      >
                        <div
                          className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                            isSelected
                              ? 'bg-gradient-to-br from-amber-400 to-emerald-500 text-slate-950'
                              : isLight
                                ? 'bg-slate-900/5 text-slate-700'
                                : 'bg-white/10 text-amber-200'
                          }`}
                        >
                          {p.icon}
                        </div>
                        <span className={`text-[11.5px] font-extrabold leading-snug ${headingText}`}>
                          {p.title}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </m.section>
            )}

            {/* ==============================================================
                STEP 2: EDUCATIONAL QUICK GUIDE
            ============================================================== */}
            {step === 2 && (
              <m.section
                key="step-guide"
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
                        ? 'bg-sky-500/12 border-sky-500/30 text-sky-800'
                        : 'bg-sky-400/15 border-sky-300/30 text-sky-200'
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>
                      {L({
                        ar: 'دليل تعليمي سريع',
                        en: 'Quick Educational Guide',
                        fr: 'Guide Rapide',
                        tr: 'Hızlı Kullanım Rehberi',
                        id: 'Panduan Cepat',
                        ur: 'مختصر رہنمائی',
                      })}
                    </span>
                  </div>
                  <h2 className={`text-xl sm:text-2xl font-extrabold tracking-tight ${headingText}`}>
                    {L({
                      ar: 'كيف تستفيد من مِشكاة من اللحظة الأولى؟',
                      en: 'How to Get the Most Out of Mishkah',
                      fr: 'Comment profiter pleinement de Mishkah ?',
                      tr: 'Mişkat’tan İlk Andan İtibaren Nasıl Yararlanırsınız?',
                      id: 'Cara Memaksimalkan Mishkah Sejak Awal',
                      ur: 'پہلے لمحے سے مشکاۃ کا بہترین استعمال کیسے کریں؟',
                    })}
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {quickGuideItems.map((item, idx) => (
                    <m.div
                      key={item.num}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.07, duration: 0.3 }}
                      className={`rounded-2xl p-4 border text-start flex flex-col gap-2 ${cardSurface}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center border ${
                            isLight
                              ? 'bg-slate-900/[0.04] border-slate-900/10'
                              : 'bg-white/[0.07] border-white/15'
                          }`}
                        >
                          {item.icon}
                        </div>
                        <span
                          className={`text-[11px] font-mono font-extrabold px-2 py-0.5 rounded-full ${
                            isLight
                              ? 'bg-slate-900/5 text-slate-500'
                              : 'bg-white/10 text-white/55'
                          }`}
                        >
                          {item.num}
                        </span>
                      </div>
                      <h3 className={`text-sm font-extrabold ${headingText}`}>{item.title}</h3>
                      <p className={`text-xs leading-relaxed ${bodyText}`}>{item.desc}</p>
                    </m.div>
                  ))}
                </div>
              </m.section>
            )}

            {/* ==============================================================
                STEP 3: THEME MODE SELECTION (DARK OR LIGHT — LIVE PREVIEW!)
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
                className="flex flex-col gap-4"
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
                        ar: 'معاينة فورية للمظهر',
                        en: 'Live Atmosphere Preview',
                        fr: 'Aperçu en Direct',
                        tr: 'Canlı Tema Önizlemesi',
                        id: 'Pratinjau Tema Langsung',
                        ur: 'لائیو تھیم پیش منظر',
                      })}
                    </span>
                  </div>
                  <h2 className={`text-xl sm:text-2xl font-extrabold tracking-tight mb-1 ${headingText}`}>
                    {L({
                      ar: 'اختر نمط المظهر المفضل لديك',
                      en: 'Choose Your Visual Atmosphere',
                      fr: 'Choisissez votre mode d’affichage',
                      tr: 'Görünüm Modunuzu Seçin',
                      id: 'Pilih Mode Tampilan Anda',
                      ur: 'اپنا پسندیدہ تھیم منتخب کریں',
                    })}
                  </h2>
                  <p className={`text-xs sm:text-sm ${bodyText}`}>
                    {L({
                      ar: 'جرّب التبديل بين الوضع الداكن والنهاري الآن، ويمكنك تغييره لاحقاً في أي لحظة.',
                      en: 'Tap either card to feel the live atmosphere immediately. You can switch anytime later.',
                      fr: 'Touchez une carte pour tester l’ambiance immédiatement. Modifiable à tout moment.',
                      tr: 'Canlı atmosferi hemen deneyimlemek için bir kart seçin. Dilediğiniz zaman değiştirebilirsiniz.',
                      id: 'Ketuk salah satu kartu untuk melihat perubahan langsung. Dapat diubah kapan saja.',
                      ur: 'فوری اثر دیکھنے کے لیے کسی بھی کارڈ پر ٹیپ کریں۔ آپ بعد میں کبھی بھی تبدیل کر سکتے ہیں۔',
                    })}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {/* DARK MODE CARD */}
                  <button
                    type="button"
                    aria-pressed={themeMode === 'dark'}
                    onClick={() => {
                      triggerSoftHaptic();
                      onSelectThemeMode('dark');
                    }}
                    className={`group relative rounded-3xl p-4 text-start border transition-all duration-300 ${
                      themeMode === 'dark'
                        ? 'bg-gradient-to-br from-[#0b132b]/95 to-[#060a18]/95 border-amber-300/75 shadow-[0_14px_40px_rgba(245,158,11,0.24)] ring-2 ring-amber-300/35'
                        : isLight
                          ? 'bg-white/75 border-slate-900/12 hover:border-indigo-400/60 shadow-md'
                          : 'bg-white/[0.04] border-white/15 hover:border-white/30'
                    }`}
                  >
                    {/* Miniature Dark App UI Preview */}
                    <div className="w-full h-32 rounded-2xl mb-3.5 p-3 relative overflow-hidden bg-gradient-to-br from-[#050914] via-[#0e1730] to-[#081020] border border-white/15 flex flex-col justify-between">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-200 text-[9px] font-bold">
                          <Moon className="w-2.5 h-2.5" />
                          {L({ ar: 'ليلي', en: 'Dark', fr: 'Sombre', tr: 'Karanlık', id: 'Gelap', ur: 'ڈارک' })}
                        </span>
                        <div className="flex gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-300/80" />
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-300/70" />
                        </div>
                      </div>
                      <div className="flex items-center justify-center">
                        <div className="w-14 h-14 rounded-full border border-amber-300/50 bg-amber-400/10 flex flex-col items-center justify-center shadow-[0_0_24px_rgba(251,191,36,0.3)]">
                          <span className="text-[11px] font-mono font-bold text-amber-100">04:18</span>
                          <span className="text-[8px] text-white/60">الفجر</span>
                        </div>
                      </div>
                      <div className="h-2.5 rounded-full bg-white/10 border border-white/10 w-3/4 mx-auto" />
                    </div>

                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="flex items-center gap-2">
                        <span className="w-8 h-8 rounded-xl bg-indigo-500/20 border border-indigo-300/35 text-amber-300 flex items-center justify-center">
                          <Moon className="w-4 h-4" />
                        </span>
                        <span
                          className={`text-base font-extrabold ${
                            themeMode === 'dark' ? 'text-white' : headingText
                          }`}
                        >
                          {L({
                            ar: 'الوضع الداكن',
                            en: 'Dark Mode',
                            fr: 'Mode Sombre',
                            tr: 'Karanlık Mod',
                            id: 'Mode Gelap',
                            ur: 'ڈارک موڈ',
                          })}
                        </span>
                      </div>
                      {themeMode === 'dark' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-extrabold">
                          <Check className="w-3 h-3 stroke-[3]" />
                          {L({ ar: 'مُختار', en: 'Active', fr: 'Actif', tr: 'Seçili', id: 'Aktif', ur: 'منتخب' })}
                        </span>
                      )}
                    </div>
                    <p
                      className={`text-xs leading-relaxed ${
                        themeMode === 'dark' ? 'text-white/75' : bodyText
                      }`}
                    >
                      {L({
                        ar: 'عمق سماوي هادئ مع وهج ذهبي دافئ، مريح للعين في قيام الليل والقراءة الطويلة وموفّر للبطارية.',
                        en: 'Deep celestial indigo with warm golden lantern glow — easy on the eyes for night reading & OLED screens.',
                        fr: 'Indigo céleste profond avec lueur dorée, idéal pour la lecture nocturne et le confort visuel.',
                        tr: 'Sıcak altın parıltılı derin gökyüzü tonları; gece okumaları ve göz konforu için ideal.',
                        id: 'Indigo langit mendalam dengan cahaya emas hangat — nyaman untuk membaca malam hari.',
                        ur: 'سنہری روشنی کے ساتھ گہرا پرسکون رنگ، رات کی تلاوت اور آنکھوں کے آرام کے لیے بہترین۔',
                      })}
                    </p>
                  </button>

                  {/* LIGHT MODE CARD */}
                  <button
                    type="button"
                    aria-pressed={themeMode === 'light'}
                    onClick={() => {
                      triggerSoftHaptic();
                      onSelectThemeMode('light');
                    }}
                    className={`group relative rounded-3xl p-4 text-start border transition-all duration-300 ${
                      themeMode === 'light'
                        ? 'bg-white/95 border-emerald-500/75 shadow-[0_14px_40px_rgba(16,185,129,0.20)] ring-2 ring-emerald-400/35'
                        : 'bg-white/[0.06] border-white/15 hover:border-amber-200/45'
                    }`}
                  >
                    {/* Miniature Light App UI Preview */}
                    <div className="w-full h-32 rounded-2xl mb-3.5 p-3 relative overflow-hidden bg-gradient-to-br from-[#fffbeb] via-[#f8fafc] to-[#ecfdf5] border border-slate-900/12 flex flex-col justify-between">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-900 text-[9px] font-bold">
                          <Sun className="w-2.5 h-2.5" />
                          {L({ ar: 'نهاري', en: 'Light', fr: 'Clair', tr: 'Aydınlık', id: 'Terang', ur: 'لائٹ' })}
                        </span>
                        <div className="flex gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        </div>
                      </div>
                      <div className="flex items-center justify-center">
                        <div className="w-14 h-14 rounded-full border border-emerald-500/45 bg-white/90 flex flex-col items-center justify-center shadow-[0_6px_18px_rgba(16,185,129,0.18)]">
                          <span className="text-[11px] font-mono font-bold text-slate-900">12:34</span>
                          <span className="text-[8px] text-emerald-700 font-bold">الظهر</span>
                        </div>
                      </div>
                      <div className="h-2.5 rounded-full bg-slate-900/10 border border-slate-900/10 w-3/4 mx-auto" />
                    </div>

                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-8 h-8 rounded-xl border flex items-center justify-center ${
                            themeMode === 'light'
                              ? 'bg-amber-500/15 border-amber-500/35 text-amber-600'
                              : 'bg-amber-400/20 border-amber-300/35 text-amber-200'
                          }`}
                        >
                          <Sun className="w-4 h-4" />
                        </span>
                        <span className={`text-base font-extrabold ${headingText}`}>
                          {L({
                            ar: 'الوضع النهاري',
                            en: 'Light Mode',
                            fr: 'Mode Clair',
                            tr: 'Aydınlık Mod',
                            id: 'Mode Terang',
                            ur: 'لائٹ موڈ',
                          })}
                        </span>
                      </div>
                      {themeMode === 'light' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold">
                          <Check className="w-3 h-3 stroke-[3]" />
                          {L({ ar: 'مُختار', en: 'Active', fr: 'Actif', tr: 'Seçili', id: 'Aktif', ur: 'منتخب' })}
                        </span>
                      )}
                    </div>
                    <p className={`text-xs leading-relaxed ${bodyText}`}>
                      {L({
                        ar: 'إشراقة نهارية صافية بتباين عالٍ وزجاج لؤلؤي نقي، مثالي للقراءة الواضحة تحت ضوء النهار.',
                        en: 'Crisp alabaster clarity with soft pearl glass and high contrast — effortless readability in daylight.',
                        fr: 'Clarté lumineuse, verre nacré et contraste élevé pour une lecture parfaite en plein jour.',
                        tr: 'Yüksek kontrastlı berrak inci cam görünümü; gün ışığında üstün okunabilirlik sunar.',
                        id: 'Kejernihan siang hari dengan kaca mutiara dan kontras tinggi yang nyaman dibaca.',
                        ur: 'صاف شفاف روشنی اور بہترین کنٹراسٹ، دن کے وقت واضح مطالعے کے لیے شاندار۔',
                      })}
                    </p>
                  </button>
                </div>
              </m.section>
            )}

            {/* ==============================================================
                STEP 4: ACCOUNT LINKING OR CONTINUE AS GUEST
            ============================================================== */}
            {step === 4 && (
              <m.section
                key="step-account"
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
                    <Cloud className="w-3.5 h-3.5" />
                    <span>
                      {L({
                        ar: 'الخطوة الأخيرة',
                        en: 'Final Step',
                        fr: 'Dernière Étape',
                        tr: 'Son Adım',
                        id: 'Langkah Terakhir',
                        ur: 'آخری مرحلہ',
                      })}
                    </span>
                  </div>
                  <h2 className={`text-xl sm:text-2xl font-extrabold tracking-tight mb-1 ${headingText}`}>
                    {L({
                      ar: 'اربط حسابك أو تابع كزائر',
                      en: 'Link Your Account or Continue as Guest',
                      fr: 'Liez votre compte ou continuez en invité',
                      tr: 'Hesabınızı Bağlayın veya Misafir Devam Edin',
                      id: 'Tautkan Akun atau Lanjut sebagai Tamu',
                      ur: 'اپنا اکاؤنٹ منسلک کریں یا بطور مہمان جاری رکھیں',
                    })}
                  </h2>
                  <p className={`text-xs sm:text-sm max-w-md mx-auto ${bodyText}`}>
                    {L({
                      ar: 'احفظ ختمتك وتسبيحك وإعداداتك عبر أجهزتك بأمان، أو ابدأ مباشرة كزائر بخصوصية محلية كاملة.',
                      en: 'Sync your Khatmah, Tasbih, and settings safely across devices — or start right away as a private local guest.',
                      fr: 'Synchronisez votre Khatmah et vos réglages sur tous vos appareils, ou démarrez librement en invité.',
                      tr: 'Hatim, tesbih ve ayarlarınızı cihazlarınız arasında senkronize edin veya hemen misafir olarak başlayın.',
                      id: 'Sinkronkan khatam, tasbih, dan pengaturan antar perangkat — atau mulai langsung sebagai tamu.',
                      ur: 'اپنا ختمِ قرآن، تسبیح اور ترتیبات تمام آلات میں محفوظ رکھیں، یا مکمل رازداری کے ساتھ بطور مہمان شروع کریں۔',
                    })}
                  </p>
                </div>

                {isSignedInGoogle && googleUser ? (
                  /* CONNECTED ACCOUNT CELEBRATION CARD */
                  <div className={`rounded-3xl p-5 sm:p-6 border text-center ${cardSurface}`}>
                    <div className="flex flex-col items-center gap-3">
                      <div className="relative">
                        {googleUser.photoURL ? (
                          <img
                            src={googleUser.photoURL}
                            alt={googleUser.displayName}
                            width={68}
                            height={68}
                            className="w-16 h-16 rounded-full object-cover ring-2 ring-emerald-400 shadow-lg"
                          />
                        ) : (
                          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-amber-400 to-emerald-500 text-slate-950 font-extrabold text-xl flex items-center justify-center ring-2 ring-emerald-300 shadow-lg">
                            {googleUser.displayName.slice(0, 1).toUpperCase()}
                          </div>
                        )}
                        <span className="absolute -bottom-1 -end-1 w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center ring-2 ring-white">
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </span>
                      </div>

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
                          isLight
                            ? 'bg-emerald-500/15 text-emerald-800'
                            : 'bg-emerald-400/20 text-emerald-200'
                        }`}
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>
                          {L({
                            ar: 'تم ربط حسابك بنجاح — جاهز للمزامنة السحابية',
                            en: 'Account linked — ready for cloud sync',
                            fr: 'Compte lié — synchronisation prête',
                            tr: 'Hesabınız bağlandı — bulut senkronizasyonu hazır',
                            id: 'Akun terhubung — siap sinkronisasi cloud',
                            ur: 'اکاؤنٹ کامیابی سے منسلک ہو گیا',
                          })}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => finishOnboarding('google')}
                        className="mt-2 w-full sm:w-auto px-8 py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-300 to-emerald-400 text-slate-950 font-extrabold text-sm shadow-[0_12px_32px_rgba(245,158,11,0.32)] hover:brightness-105 active:scale-[0.99] transition inline-flex items-center justify-center gap-2"
                      >
                        <Sparkles className="w-4 h-4" />
                        <span>
                          {L({
                            ar: 'ابدأ رحلتك في مِشكاة',
                            en: 'Enter Mishkah',
                            fr: 'Entrer dans Mishkah',
                            tr: 'Mişkat’a Başla',
                            id: 'Masuk ke Mishkah',
                            ur: 'مشکاۃ شروع کریں',
                          })}
                        </span>
                      </button>
                    </div>
                  </div>
                ) : (
                  /* TWO-PATH ACCOUNT CHOICE */
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {/* PATH 1: LINK GOOGLE ACCOUNT */}
                    <div
                      className={`rounded-3xl p-5 border flex flex-col justify-between gap-4 text-start ${
                        isLight
                          ? 'bg-white/90 border-amber-500/45 shadow-[0_14px_38px_rgba(245,158,11,0.12)]'
                          : 'bg-gradient-to-br from-amber-400/12 via-white/[0.06] to-emerald-400/10 border-amber-300/40 shadow-[0_18px_46px_rgba(0,0,0,0.45)]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-3">
                          <span className="w-10 h-10 rounded-2xl bg-white shadow-md flex items-center justify-center">
                            <GoogleBrandIcon className="w-5 h-5" />
                          </span>
                          <span
                            className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${
                              isLight
                                ? 'bg-amber-500/15 text-amber-800'
                                : 'bg-amber-300/20 text-amber-200'
                            }`}
                          >
                            {L({
                              ar: 'مُوصى به',
                              en: 'Recommended',
                              fr: 'Recommandé',
                              tr: 'Önerilen',
                              id: 'Disarankan',
                              ur: 'تجویز کردہ',
                            })}
                          </span>
                        </div>
                        <h3 className={`text-base font-extrabold mb-2 ${headingText}`}>
                          {L({
                            ar: 'ربط حساب Google',
                            en: 'Link Google Account',
                            fr: 'Lier un compte Google',
                            tr: 'Google Hesabını Bağla',
                            id: 'Tautkan Akun Google',
                            ur: 'گوگل اکاؤنٹ منسلک کریں',
                          })}
                        </h3>
                        <ul className={`space-y-1.5 text-xs ${bodyText}`}>
                          <li className="flex items-start gap-2">
                            <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                            <span>
                              {L({
                                ar: 'مزامنة الختمة والتسبيح والإعدادات بين أجهزتك',
                                en: 'Sync Khatmah, Tasbih & preferences across devices',
                                fr: 'Synchronisez Khatmah, Tasbih et réglages',
                                tr: 'Hatim, tesbih ve ayarları cihazlar arası eşitleyin',
                                id: 'Sinkronkan khatam, tasbih & pengaturan',
                                ur: 'تمام آلات پر ختم اور تسبیح کی ہم آہنگی',
                              })}
                            </span>
                          </li>
                          <li className="flex items-start gap-2">
                            <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                            <span>
                              {L({
                                ar: 'خزنة نسخ احتياطي مشفّرة (AES-256)',
                                en: 'AES-256 encrypted cloud backup vault',
                                fr: 'Coffre de sauvegarde chiffré AES-256',
                                tr: 'AES-256 şifreli bulut yedekleme kasası',
                                id: 'Brankas cadangan cloud terenkripsi AES-256',
                                ur: 'AES-256 خفیہ کلاؤڈ بیک اپ',
                              })}
                            </span>
                          </li>
                          <li className="flex items-start gap-2">
                            <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                            <span>
                              {L({
                                ar: 'هوية جاهزة لمجالس الختمة الجماعية',
                                en: 'Seamless identity in live Majlis circles',
                                fr: 'Identité prête pour les cercles Majlis',
                                tr: 'Canlı hatim meclisleri için hazır kimlik',
                                id: 'Identitas siap pakai di majelis khatam',
                                ur: 'لائیو مجالسِ ختم کے لیے شناخت',
                              })}
                            </span>
                          </li>
                        </ul>
                      </div>

                      <div className="space-y-2">
                        <button
                          type="button"
                          disabled={authBusy}
                          onClick={() => void handleGoogleConnect()}
                          className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-300 to-emerald-400 text-slate-950 font-extrabold text-xs sm:text-sm shadow-[0_10px_28px_rgba(245,158,11,0.28)] hover:brightness-105 active:scale-[0.99] disabled:opacity-65 transition flex items-center justify-center gap-2"
                        >
                          {authBusy ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <GoogleBrandIcon className="w-4 h-4" />
                          )}
                          <span>
                            {authBusy
                              ? L({
                                  ar: 'جارٍ الربط…',
                                  en: 'Connecting…',
                                  fr: 'Connexion…',
                                  tr: 'Bağlanıyor…',
                                  id: 'Menghubungkan…',
                                  ur: 'منسلک ہو رہا ہے…',
                                })
                              : L({
                                  ar: 'الربط بحساب Google الآن',
                                  en: 'Continue with Google',
                                  fr: 'Continuer avec Google',
                                  tr: 'Google ile Devam Et',
                                  id: 'Lanjutkan dengan Google',
                                  ur: 'گوگل کے ساتھ جاری رکھیں',
                                })}
                          </span>
                        </button>

                        {authError && (
                          <p
                            role="alert"
                            className={`text-[11px] leading-snug rounded-xl px-2.5 py-1.5 border ${
                              isLight
                                ? 'bg-rose-50 border-rose-200 text-rose-700'
                                : 'bg-rose-500/15 border-rose-300/30 text-rose-200'
                            }`}
                          >
                            {authError}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* PATH 2: CONTINUE AS GUEST */}
                    <div
                      className={`rounded-3xl p-5 border flex flex-col justify-between gap-4 text-start ${cardSurface}`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-3">
                          <span
                            className={`w-10 h-10 rounded-2xl border flex items-center justify-center ${
                              isLight
                                ? 'bg-slate-900/[0.04] border-slate-900/10 text-slate-700'
                                : 'bg-white/10 border-white/15 text-sky-200'
                            }`}
                          >
                            <UserRound className="w-5 h-5" />
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                              isLight
                                ? 'bg-slate-900/5 text-slate-600'
                                : 'bg-white/10 text-white/70'
                            }`}
                          >
                            <Lock className="w-3 h-3" />
                            {L({
                              ar: 'محلي 100%',
                              en: '100% Local',
                              fr: '100 % Local',
                              tr: '%100 Yerel',
                              id: '100% Lokal',
                              ur: '100% مقامی',
                            })}
                          </span>
                        </div>
                        <h3 className={`text-base font-extrabold mb-2 ${headingText}`}>
                          {L({
                            ar: 'المتابعة كزائر',
                            en: 'Continue as Guest',
                            fr: 'Continuer en Invité',
                            tr: 'Misafir Olarak Devam Et',
                            id: 'Lanjutkan sebagai Tamu',
                            ur: 'بطور مہمان جاری رکھیں',
                          })}
                        </h3>
                        <p className={`text-xs leading-relaxed ${bodyText}`}>
                          {L({
                            ar: 'استمتع بجميع مزايا مِشكاة — المواقيت، المصحف، التجويد، الأذكار، والقبلة — فوراً دون تسجيل. تُحفظ بياناتك محلياً على جهازك ويمكنك ربط حسابك لاحقاً في أي وقت.',
                            en: 'Enjoy all core Mishkah features immediately without signing in. Your data stays private on this device and you can link an account anytime later.',
                            fr: 'Profitez immédiatement de toutes les fonctions essentielles sans compte. Vos données restent privées sur votre appareil.',
                            tr: 'Giriş yapmadan tüm temel Mişkat özelliklerini hemen kullanın. Verileriniz cihazınızda güvenle kalır.',
                            id: 'Nikmati semua fitur utama Mishkah langsung tanpa masuk. Data tetap tersimpan pribadi di perangkat Anda.',
                            ur: 'بغیر لاگ ان کیے مشکاۃ کی تمام بنیادی سہولیات فوری استعمال کریں۔ آپ کا ڈیٹا صرف آپ کے آلے پر محفوظ رہے گا۔',
                          })}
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
                        <UserRound className="w-4 h-4" />
                        <span>
                          {L({
                            ar: 'الدخول كزائر الآن',
                            en: 'Enter as Guest Now',
                            fr: 'Entrer en Invité',
                            tr: 'Şimdi Misafir Girişi Yap',
                            id: 'Masuk sebagai Tamu',
                            ur: 'بطور مہمان داخل ہوں',
                          })}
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
        className="relative z-10 w-full max-w-2xl mx-auto px-4 sm:px-6 pt-2 pb-4 flex items-center justify-between gap-3 shrink-0"
        style={{ paddingBottom: 'calc(var(--safe-bottom, 0px) + 16px)' }}
      >
        {step > 0 ? (
          <button
            type="button"
            onClick={handlePrev}
            className={`px-4 py-3 rounded-2xl text-xs sm:text-sm font-bold border transition inline-flex items-center gap-1.5 ${
              isLight
                ? 'bg-white/80 border-slate-900/12 text-slate-800 hover:bg-white'
                : 'bg-white/[0.08] border-white/15 text-white/85 hover:bg-white/15'
            }`}
          >
            {isRtl ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
            <span>
              {L({
                ar: 'السابق',
                en: 'Back',
                fr: 'Retour',
                tr: 'Geri',
                id: 'Kembali',
                ur: 'واپس',
              })}
            </span>
          </button>
        ) : (
          <div className="w-20" />
        )}

        {step < TOTAL_STEPS - 1 ? (
          <button
            type="button"
            onClick={handleNext}
            className="flex-1 sm:flex-none sm:min-w-[200px] py-3 px-6 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-300 to-emerald-400 text-slate-950 font-extrabold text-xs sm:text-sm shadow-[0_10px_28px_rgba(245,158,11,0.30)] hover:brightness-105 active:scale-[0.99] transition inline-flex items-center justify-center gap-2"
          >
            <span>
              {step === 0
                ? L({
                    ar: 'ابدأ الجولة التعريفية',
                    en: 'Start the Tour',
                    fr: 'Commencer la Visite',
                    tr: 'Tanıtıma Başla',
                    id: 'Mulai Tur',
                    ur: 'تعارف شروع کریں',
                  })
                : L({
                    ar: 'التالي',
                    en: 'Continue',
                    fr: 'Continuer',
                    tr: 'Devam Et',
                    id: 'Lanjutkan',
                    ur: 'آگے بڑھیں',
                  })}
            </span>
            {isRtl ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
          </button>
        ) : (
          <div className={`text-[11px] font-medium ${mutedText}`}>
            {L({
              ar: 'يمكنك تعديل كل هذه الخيارات لاحقاً من الإعدادات',
              en: 'All choices can be changed anytime in settings',
              fr: 'Modifiable à tout moment dans les réglages',
              tr: 'Tüm seçimler ayarlardan her zaman değiştirilebilir',
              id: 'Semua pilihan dapat diubah kapan saja di pengaturan',
              ur: 'تمام ترتیبات بعد میں کسی بھی وقت بدلی جا سکتی ہیں',
            })}
          </div>
        )}
      </footer>
    </div>
  );
}
