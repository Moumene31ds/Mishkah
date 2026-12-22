'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Check,
  Copy,
  Crown,
  Edit3,
  HeartHandshake,
  Plus,
  Share2,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import { useLiquidGlass } from '@/components/LiquidGlassProvider';
import {
  generateMajlisRoomCode,
  isFirebaseConfigured,
  majlisService,
  sanitizeRoomCode,
  type JuzState,
  type MajlisParticipant,
  type MajlisRoom as MajlisRoomData,
} from '@/lib/firebaseMajlis';
import { audioEngine } from '@/lib/audioEngine';
import { getSetting, setSetting } from '@/lib/offlineStore';
import { shareInviteLink } from '@/lib/nativeBridge';
import { useI18n } from '@/lib/i18n';

interface MajlisRoomProps {
  open: boolean;
  onClose: () => void;
  initialRoomCode?: string | null;
  onOpenJuzInMushaf?: (juzNum: number) => void;
  googleDisplayName?: string | null;
}

interface SavedMajlisEntry {
  id: string;
  title: string;
  updatedAt: number;
}

type JuzFilterMode = 'all' | 'available' | 'reading' | 'completed' | 'mine';

const JUZ_QURAN_TITLES_AR: readonly string[] = [
  'الفاتحة • البقرة',
  'سيقول • البقرة',
  'تلك الرسل • آل عمران',
  'لن تنالوا • النساء',
  'والمحصنات • النساء',
  'لا يحب الله • المائدة',
  'وإذا سمعوا • الأنعام',
  'ولو أننا • الأعراف',
  'قال الملأ • الأنفال',
  'واعلموا • التوبة',
  'يعتذرون • هود',
  'وما من دابة • يوسف',
  'وما أبرئ • إبراهيم',
  'ربما • الحجر والنحل',
  'سبحان الذي • الإسراء والكهف',
  'قال ألم • مريم وطه',
  'اقترب للناس • الأنبياء والحج',
  'قد أفلح • المؤمنون والنور',
  'وقال الذين • الفرقان والشعراء',
  'أمن خلق • النمل والقصص',
  'اتل ما أوحي • العنكبوت والروم',
  'ومن يقنت • الأحزاب وسبأ',
  'وما لي • يس والصافات',
  'فمن أظلم • الزمر وغافر',
  'إليه يرد • فصلت والشورى',
  'حم • الأحقاف والفتح',
  'قال فما خطبكم • الذاريات والرحمن',
  'قد سمع الله • المجادلة والجمعة',
  'تبارك الذي • الملك ونوح',
  'عمّ يتساءلون • النبأ والناس',
];

const JUZ_QURAN_TITLES_LATIN: readonly string[] = [
  'Al-Fatihah • Al-Baqarah',
  'Sayaqul • Al-Baqarah',
  'Tilka ar-Rusul • Ali ‘Imran',
  'Lan Tanalu • An-Nisa',
  'Wal-Muhsanat • An-Nisa',
  'La Yuhibbullah • Al-Ma’idah',
  'Wa Idha Sami‘u • Al-An‘am',
  'Wa Law Annana • Al-A‘raf',
  'Qalal-Mala’u • Al-Anfal',
  'Wa‘lamu • At-Tawbah',
  'Ya‘tadhirun • Hud',
  'Wa Ma Min Dabbah • Yusuf',
  'Wa Ma Ubarri’u • Ibrahim',
  'Rubama • Al-Hijr & An-Nahl',
  'Subhanalladhi • Al-Isra & Al-Kahf',
  'Qala Alam • Maryam & Ta-Ha',
  'Iqtaraba • Al-Anbiya & Al-Hajj',
  'Qad Aflaha • Al-Mu’minun',
  'Wa Qalalladhina • Al-Furqan',
  'Amman Khalaqa • An-Naml',
  'Utlu Ma Uhiya • Al-‘Ankabut',
  'Wa Man Yaqnut • Al-Ahzab',
  'Wa Maliya • Ya-Sin',
  'Faman Azlamu • Az-Zumar',
  'Ilayhi Yuraddu • Fussilat',
  'Ha-Mim • Al-Ahqaf & Al-Fath',
  'Qala Fama Khatbukum • Ar-Rahman',
  'Qad Sami‘allah • Al-Mujadilah',
  'Tabarakalladhi • Al-Mulk',
  '‘Amma • An-Naba to An-Nas',
];

export const MajlisRoom = React.memo(function MajlisRoom({
  open,
  onClose,
  initialRoomCode = null,
  onOpenJuzInMushaf,
  googleDisplayName = null,
}: MajlisRoomProps) {
  const { locale, t } = useI18n();
  const isAr = locale === 'ar' || locale === 'ur';
  const isFr = locale === 'fr';
  const L = (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en);

  const defaultRoom = initialRoomCode ? sanitizeRoomCode(initialRoomCode) : 'RAMADAN-1448';
  const defaultName =
    googleDisplayName?.trim() || L('القارئ المنيب', 'Lecteur du Majlis', 'Majlis Reader');

  const [sessionHydrated, setSessionHydrated] = useState(false);
  const [roomCode, setRoomCode] = useState(defaultRoom);
  const [userName, setUserName] = useState(defaultName);
  const [committedName, setCommittedName] = useState(defaultName);
  const [nameEdited, setNameEdited] = useState(false);
  const [joinedRoomId, setJoinedRoomId] = useState<string>(defaultRoom);
  const [pendingRoomTitle, setPendingRoomTitle] = useState<string>('');

  const [savedRooms, setSavedRooms] = useState<SavedMajlisEntry[]>([]);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newRoomTitle, setNewRoomTitle] = useState('');
  const [newRoomCode, setNewRoomCode] = useState(() => generateMajlisRoomCode('NOOR'));

  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');

  const [filterMode, setFilterMode] = useState<JuzFilterMode>('all');
  const [showKhatmahDua, setShowKhatmahDua] = useState(false);
  const [confirmReopenJuz, setConfirmReopenJuz] = useState<number | null>(null);

  const [mode, setMode] = useState<'firebase' | 'local-sync'>('local-sync');
  const [room, setRoom] = useState<MajlisRoomData | null>(null);
  const [participants, setParticipants] = useState<MajlisParticipant[]>([]);
  const [celebrationMsg, setCelebrationMsg] = useState<string | null>(null);
  const [warningMsg, setWarningMsg] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [myUid, setMyUid] = useState<string>(() => majlisService.getCurrentUid());
  const lastSavedRoomKeyRef = useRef<string>('');
  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  const scheduleTimeout = (fn: () => void, ms: number) => {
    const t = globalThis.setTimeout(() => {
      timersRef.current.delete(t);
      fn();
    }, ms);
    timersRef.current.add(t);
  };

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((t) => globalThis.clearTimeout(t));
      timers.clear();
    };
  }, []);

  const { syncMajlisParticipants, triggerCrescentMerge } = useLiquidGlass();

  // 1. Hydrate saved session & rooms BEFORE joining to prevent initial double-join race
  useEffect(() => {
    let active = true;
    Promise.all([
      getSetting<{ roomId?: string; userName?: string } | null>('majlisLastSession', null),
      getSetting<SavedMajlisEntry[]>('majlisSavedRooms', []),
    ])
      .then(([saved, roomsList]) => {
        if (!active) return;
        if (Array.isArray(roomsList)) {
          setSavedRooms(roomsList);
        }
        if (initialRoomCode) {
          const cleaned = sanitizeRoomCode(initialRoomCode);
          setRoomCode(cleaned);
          setJoinedRoomId(cleaned);
        } else if (saved?.roomId) {
          const cleaned = sanitizeRoomCode(saved.roomId);
          setRoomCode(cleaned);
          setJoinedRoomId(cleaned);
        }
        if (saved?.userName && saved.userName.trim()) {
          setNameEdited(true);
          setUserName(saved.userName);
          setCommittedName(saved.userName);
        }
        setSessionHydrated(true);
      })
      .catch(() => {
        if (active) setSessionHydrated(true);
      });
    return () => {
      active = false;
    };
  }, [initialRoomCode]);

  useEffect(() => {
    if (!nameEdited) {
      setUserName(defaultName);
      setCommittedName(defaultName);
    }
  }, [defaultName, nameEdited]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const rememberRoomInHistory = (id: string, title: string) => {
    setSavedRooms((prev) => {
      const filtered = prev.filter((item) => item.id !== id);
      const next = [{ id, title, updatedAt: Date.now() }, ...filtered].slice(0, 6);
      void setSetting('majlisSavedRooms', next);
      return next;
    });
  };

  // 2. Join & subscribe cleanly once hydrated
  useEffect(() => {
    if (!open || !sessionHydrated) return;
    let active = true;
    let unsub: (() => void) | null = null;

    majlisService
      .joinRoom(joinedRoomId, committedName, pendingRoomTitle || undefined)
      .then((res) => {
        if (!active) {
          void majlisService.leaveCurrentRoom();
          return;
        }
        setMyUid(majlisService.getCurrentUid());
        setMode(res.mode);
        if (pendingRoomTitle) setPendingRoomTitle('');
        unsub = majlisService.subscribeRoom(res.roomId, res.mode, (nextRoom, nextParts) => {
          if (!active) return;
          setMyUid(majlisService.getCurrentUid());
          setRoom(nextRoom);
          setParticipants(nextParts);
          syncMajlisParticipants(nextParts);
          const resolvedTitle = nextRoom.title || `مجلس ${nextRoom.id}`;
          const roomKey = `${nextRoom.id}::${resolvedTitle}`;
          if (lastSavedRoomKeyRef.current !== roomKey) {
            lastSavedRoomKeyRef.current = roomKey;
            rememberRoomInHistory(nextRoom.id, resolvedTitle);
          }
        });
      })
      .catch(() => {
        // Fallback silently on network failure
      });

    return () => {
      active = false;
      unsub?.();
      void majlisService.leaveCurrentRoom();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, sessionHydrated, joinedRoomId, committedName, syncMajlisParticipants]);

  const isHost = Boolean(room && room.hostId === myUid);

  const stats = useMemo(() => {
    let completed = 0;
    let reading = 0;
    const myReading: number[] = [];
    let myCompletedInCycle = 0;

    for (let i = 1; i <= 30; i++) {
      const entry = room?.juzStatus?.[String(i)];
      const st = entry?.status || 'available';
      if (st === 'completed') {
        completed += 1;
        if (entry?.ownerId === myUid) myCompletedInCycle += 1;
      } else if (st === 'reading') {
        reading += 1;
        if (entry?.ownerId === myUid) myReading.push(i);
      }
    }
    const available = 30 - completed - reading;
    const percent = Math.round((completed / 30) * 100);
    return { completed, reading, available, percent, myReading, myCompletedInCycle };
  }, [room, myUid]);

  const sortedParticipants = useMemo(() => {
    return [...participants].sort((a, b) => {
      if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
      return (b.completedJuzCount || 0) - (a.completedJuzCount || 0);
    });
  }, [participants]);

  const hasOpenedRef = useRef(open);
  useEffect(() => {
    if (open) hasOpenedRef.current = true;
  }, [open]);
  if (!open && !hasOpenedRef.current) return null;

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeRoomCode(roomCode);
    const trimmedName = userName.trim().slice(0, 32) || defaultName;
    setRoomCode(cleaned);
    setJoinedRoomId(cleaned);
    setUserName(trimmedName);
    setCommittedName(trimmedName);
    setNameEdited(true);
    setFilterMode('all');
    void setSetting('majlisLastSession', { roomId: cleaned, userName: trimmedName });
  };

  const handleCreateNewMajlis = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedCode = sanitizeRoomCode(newRoomCode);
    const trimmedName = userName.trim().slice(0, 32) || defaultName;
    const cleanTitle =
      newRoomTitle.trim().slice(0, 70) ||
      L(`مجلس ${cleanedCode}`, `Majlis ${cleanedCode}`, `Majlis ${cleanedCode}`);

    setPendingRoomTitle(cleanTitle);
    setRoomCode(cleanedCode);
    setJoinedRoomId(cleanedCode);
    setUserName(trimmedName);
    setCommittedName(trimmedName);
    setNameEdited(true);
    setShowCreateForm(false);
    setNewRoomTitle('');
    setNewRoomCode(generateMajlisRoomCode('NOOR'));
    setFilterMode('all');
    audioEngine.playCrystalDroplet(3, true);
    void setSetting('majlisLastSession', { roomId: cleanedCode, userName: trimmedName });
  };

  const handleSaveHostTitle = async () => {
    if (!room || !titleDraft.trim()) {
      setEditingTitle(false);
      return;
    }
    const ok = await majlisService.updateRoomTitle(room.id, titleDraft.trim(), mode);
    if (ok) {
      rememberRoomInHistory(room.id, titleDraft.trim());
      audioEngine.playCrystalDroplet(2, true);
    }
    setEditingTitle(false);
  };

  const handleCopyRoomCodeOnly = async () => {
    try {
      await navigator.clipboard.writeText(joinedRoomId);
      setCopiedCode(true);
      scheduleTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Ignore if clipboard blocked
    }
  };

  const handleCopyInvite = async () => {
    if (typeof window === 'undefined') return;
    const rawOrigin = window.location.origin;
    const isLocalCapacitor =
      rawOrigin === 'https://localhost' ||
      rawOrigin === 'capacitor://localhost' ||
      rawOrigin.startsWith('http://localhost');
    const configuredBase = (
      process.env.NEXT_PUBLIC_WEB_APP_URL ||
      process.env.NEXT_PUBLIC_API_BASE_URL ||
      ''
    )
      .trim()
      .replace(/\/+$/, '');
    const shareBase = isLocalCapacitor ? configuredBase : rawOrigin;
    const url = shareBase
      ? `${shareBase}/?sheet=majlis&room=${encodeURIComponent(joinedRoomId)}`
      : `mishkah://open?sheet=majlis&room=${encodeURIComponent(joinedRoomId)}`;

    const roomTitle = room?.title || joinedRoomId;
    const outcome = await shareInviteLink({
      title: `${roomTitle} — ${joinedRoomId}`,
      text: L(
        `ندعوك لمشاركتنا الأجر في «${roomTitle}» لختم القرآن الكريم عبر تطبيق مِشكاة • رمز المجلس: ${joinedRoomId}`,
        `Rejoignez notre cercle Khatmah « ${roomTitle} » sur Mishkah • Code : ${joinedRoomId}`,
        `Join our Khatmah circle “${roomTitle}” on Mishkah • Room code: ${joinedRoomId}`
      ),
      url,
    });
    if (outcome !== 'failed' && outcome !== 'cancelled') {
      setCopiedLink(true);
      scheduleTimeout(() => setCopiedLink(false), 2400);
    }
  };

  const handleToggleJuz = async (juzNum: number, forceState?: JuzState) => {
    if (!room) return;
    const current = room.juzStatus?.[String(juzNum)]?.status || 'available';
    if (!forceState && current === 'completed' && confirmReopenJuz !== juzNum) {
      setConfirmReopenJuz(juzNum);
      setWarningMsg(
        L(
          `الجزء ${juzNum} مكتمل ✓ — اضغط عليه مرة ثانية إذا أردت إعادة فتحه للقراءة.`,
          `Le Juz ${juzNum} est terminé ✓ — appuyez à nouveau pour le rouvrir.`,
          `Juz ${juzNum} is completed ✓ — tap again if you wish to reopen it.`
        )
      );
      scheduleTimeout(() => {
        setConfirmReopenJuz((curr) => (curr === juzNum ? null : curr));
        setWarningMsg(null);
      }, 3600);
      return;
    }
    setConfirmReopenJuz(null);
    const next: JuzState =
      forceState ||
      (current === 'available'
        ? 'reading'
        : current === 'reading'
          ? 'completed'
          : 'available');

    const res = await majlisService.updateJuzStatus(room.id, juzNum, next, mode);

    if (res.rejectedByReadingLimit) {
      setWarningMsg(
        L(
          'لديك ٣ أجزاء قيد القراءة حالياً — أتمّ أحدها أولاً لإتاحة الأجزاء لبقية المشاركين.',
          'Vous avez déjà 3 Juz en cours de lecture — terminez-en un d’abord.',
          'You already have 3 Juz in progress — complete one first so others can join.'
        )
      );
      scheduleTimeout(() => setWarningMsg(null), 4000);
      return;
    }

    if (res.rejectedByOwnership) {
      setWarningMsg(
        L(
          `الجزء ${juzNum} محجوز حالياً لمشارك آخر — اختر جزءاً متاحاً حفاظاً على انتظام الختمة.`,
          `Le Juz ${juzNum} est réservé par un autre participant — choisissez un Juz disponible.`,
          `Juz ${juzNum} is currently claimed by another participant — please choose an available Juz.`
        )
      );
      scheduleTimeout(() => setWarningMsg(null), 3800);
      return;
    }

    if (res.syncFailed) {
      setWarningMsg(
        L(
          'تعذّرت مزامنة التحديث عبر الشبكة — تأكد من اتصالك بالإنترنت ثم أعد المحاولة.',
          'Échec de la synchronisation réseau — vérifiez votre connexion.',
          'Could not sync change — please check your connection and retry.'
        )
      );
      scheduleTimeout(() => setWarningMsg(null), 3800);
      return;
    }

    if (next === 'completed') {
      audioEngine.playCrystalDroplet(juzNum, true);
      const myColor = participants.find((p) => p.uid === myUid)?.orbColor || '#fbbf24';
      triggerCrescentMerge(myColor);
      if (res.completedKhatmah) {
        setShowKhatmahDua(true);
      }
      setCelebrationMsg(
        res.completedKhatmah
          ? t.majlisModal.khatmahCompleteMsg
          : `${t.majlisModal.juzPrefix} ${juzNum} — ${t.majlisModal.juzCompleteMsg}`
      );
      scheduleTimeout(() => setCelebrationMsg(null), 5000);
    } else {
      audioEngine.playCrystalDroplet(1, true);
    }
  };

  // Radial ring math (r=30 -> circumference ~ 188.5)
  const ringCircumference = 2 * Math.PI * 30;
  const ringDashOffset = ringCircumference * (1 - stats.completed / 30);

  return (
    <div
      role="dialog"
      aria-modal="true"
      hidden={!open}
      aria-hidden={!open}
      aria-label={t.majlisModal.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className={`${open ? 'flex' : 'hidden'} fixed inset-0 z-40 items-end sm:items-center justify-center sm:p-5 mishkah-modal-backdrop`}
    >
      <div className="w-full sm:max-w-4xl mobile-sheet-frame flex flex-col mishkah-sheet-enter">
        <LiquidGlassSurface
          radiusPx={28}
          layerOrder={3}
          className="flex flex-col max-h-full min-h-0 overflow-hidden rounded-t-[28px] rounded-b-none sm:rounded-[32px]"
        >
          {/* Mobile Bottom-Sheet Drag Pill */}
          <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0">
            <span className="w-10 h-1 rounded-full bg-white/25" />
          </div>

          {/* Top Bar */}
          <div className="flex items-center justify-between gap-2 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-white/15 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-400/25 via-emerald-400/15 to-indigo-500/25 border border-amber-300/40 flex items-center justify-center text-amber-100 shrink-0 shadow-lg">
                <Users className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h2 className="text-sm sm:text-lg font-extrabold text-white leading-snug">
                    {t.majlisModal.title}
                  </h2>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${
                      mode === 'firebase' && isFirebaseConfigured()
                        ? 'bg-emerald-500/20 border-emerald-300/40 text-emerald-100'
                        : 'bg-sky-500/20 border-sky-300/35 text-sky-100'
                    }`}
                  >
                    {mode === 'firebase' && isFirebaseConfigured()
                      ? L('مزامنة سحابية حية ●', 'Cloud en direct ●', 'Live Cloud ●')
                      : L('مجلس محلي فوري', 'Sync locale', 'Instant Local')}
                  </span>
                </div>
                <p className="text-[11px] sm:text-xs text-white/75 leading-snug mt-0.5">
                  {t.majlisModal.subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowKhatmahDua((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-full border text-[11px] font-bold transition touch-manipulation ${
                  showKhatmahDua
                    ? 'bg-amber-400/25 border-amber-300/50 text-amber-100'
                    : 'bg-white/8 hover:bg-white/15 border-white/15 text-amber-100/90'
                }`}
              >
                <HeartHandshake className="w-3.5 h-3.5 text-amber-300" />
                <span className="hidden sm:inline">{L('دعاء الختم', 'Dou‘a Khatmah', 'Khatmah Dua')}</span>
              </button>

              <button
                type="button"
                onClick={() => void handleCopyInvite()}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[38px] rounded-full bg-emerald-500/20 hover:bg-emerald-500/30 active:scale-95 border border-emerald-300/40 text-[11px] font-bold text-emerald-100 transition touch-manipulation"
              >
                {copiedLink ? (
                  <Check className="w-3.5 h-3.5 text-emerald-300" />
                ) : (
                  <Share2 className="w-3.5 h-3.5 text-emerald-200" />
                )}
                <span className="hidden sm:inline">
                  {copiedLink
                    ? L('تم النسخ والمشاركة ✓', 'Partagé ✓', 'Shared ✓')
                    : L('دعوة للمجلس', 'Inviter', 'Invite')}
                </span>
              </button>

              <button
                type="button"
                onClick={onClose}
                aria-label={t.majlisModal.closeAria}
                className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 active:scale-95 flex items-center justify-center text-white/80 hover:text-white transition touch-manipulation"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="overflow-y-auto mobile-sheet-scroll min-h-0 px-4 sm:px-6 py-4 space-y-4 mobile-sheet-bottom-pad">
            {/* Saved Rooms Quick Switcher + "+ New Majlis" Button */}
            <div className="flex items-center justify-between gap-2 overflow-x-auto no-scrollbar pb-0.5">
              <div className="flex items-center gap-1.5 shrink-0">
                {savedRooms.map((sr) => {
                  const isCurrent = sr.id === joinedRoomId;
                  return (
                    <button
                      key={sr.id}
                      type="button"
                      onClick={() => {
                        setRoomCode(sr.id);
                        setJoinedRoomId(sr.id);
                        setShowCreateForm(false);
                        void setSetting('majlisLastSession', {
                          roomId: sr.id,
                          userName: committedName,
                        });
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold border transition shrink-0 ${
                        isCurrent
                          ? 'bg-amber-400/25 border-amber-300/50 text-amber-100 shadow-sm'
                          : 'bg-white/5 hover:bg-white/12 border-white/12 text-white/75'
                      }`}
                    >
                      <span className="truncate max-w-[140px]">{sr.title}</span>
                      <span dir="ltr" className="font-mono text-[9px] opacity-70">
                        {sr.id}
                      </span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  setNewRoomCode(generateMajlisRoomCode('NOOR'));
                  setShowCreateForm((v) => !v);
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-400/20 hover:bg-emerald-400/30 border border-emerald-300/45 text-[11px] font-bold text-emerald-100 shrink-0 transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{L('إنشاء مجلس جديد', 'Nouveau Majlis', 'New Majlis')}</span>
              </button>
            </div>

            {/* Expandable 1-Click Create New Clean Majlis Card */}
            {showCreateForm && (
              <form
                onSubmit={handleCreateNewMajlis}
                className="p-4 rounded-3xl bg-gradient-to-br from-emerald-950/60 via-slate-900/80 to-amber-950/40 border border-emerald-300/40 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-emerald-100 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-300" />
                    <span>
                      {L(
                        'تأسيس مجلس ختمة جديد (يبدأ صافياً 0 / 30 باسمك كمضيف)',
                        'Créer un nouveau cercle Khatmah vierge (0 / 30)',
                        'Create a Fresh Khatmah Majlis (Starts Clean at 0 / 30)'
                      )}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowCreateForm(false)}
                    className="text-[11px] text-white/60 hover:text-white"
                  >
                    {L('إلغاء', 'Annuler', 'Cancel')}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <div className="sm:col-span-5">
                    <label className="block text-[10px] text-white/65 mb-1">
                      {L('اسم المجلس (مثال: ختمة الوالدين / العائلة)', 'Titre du Majlis', 'Majlis Title')}
                    </label>
                    <input
                      type="text"
                      value={newRoomTitle}
                      onChange={(e) => setNewRoomTitle(e.target.value)}
                      placeholder={L('مجلس ختمة العائلة المبارك', 'Khatmah en famille', 'Family Khatmah Circle')}
                      maxLength={70}
                      className="w-full rounded-xl bg-slate-950/80 border border-white/20 px-3 py-2 text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-emerald-300"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="block text-[10px] text-white/65 mb-1">
                      {L('رمز الدعوة الفريد', 'Code unique', 'Invite Room Code')}
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={newRoomCode}
                      onChange={(e) => setNewRoomCode(e.target.value.toUpperCase())}
                      maxLength={24}
                      className="w-full rounded-xl bg-slate-950/80 border border-white/20 px-3 py-2 font-mono text-xs text-amber-200 focus:outline-none focus:border-amber-300"
                    />
                  </div>
                  <div className="sm:col-span-3 flex items-end">
                    <button
                      type="submit"
                      className="w-full py-2 px-3 rounded-xl bg-emerald-500/30 hover:bg-emerald-500/40 border border-emerald-300/50 text-xs font-extrabold text-white transition"
                    >
                      {L('تأسيس ودخول الآن', 'Créer & Entrer', 'Create & Join')}
                    </button>
                  </div>
                </div>
              </form>
            )}

            {/* Royal Hero Dashboard: Radial Progress Ring + Room Identity + 4 KPI Cards */}
            <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-br from-indigo-950/55 via-slate-900/75 to-amber-950/35 border border-white/15 space-y-4 shadow-xl">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  {/* Animated Radial Progress SVG */}
                  <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
                    <svg className="w-20 h-20 -rotate-90" viewBox="0 0 72 72">
                      <circle
                        cx="36"
                        cy="36"
                        r="30"
                        fill="none"
                        stroke="rgba(255,255,255,0.10)"
                        strokeWidth="6"
                      />
                      <circle
                        cx="36"
                        cy="36"
                        r="30"
                        fill="none"
                        stroke="url(#majlisGoldEmerald)"
                        strokeWidth="6"
                        strokeLinecap="round"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={ringDashOffset}
                        className="transition-all duration-700 ease-out"
                      />
                      <defs>
                        <linearGradient id="majlisGoldEmerald" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#34d399" />
                          <stop offset="100%" stopColor="#fde68a" />
                        </linearGradient>
                      </defs>
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                      <span dir="ltr" className="font-mono text-sm font-extrabold text-amber-100">
                        {stats.percent}%
                      </span>
                      <span dir="ltr" className="font-mono text-[9px] text-white/65">
                        {stats.completed}/30
                      </span>
                    </div>
                  </div>

                  {/* Room Title + Code Badge + Host Controls */}
                  <div className="min-w-0 space-y-1.5 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-[10px] font-extrabold text-amber-100">
                        {L(
                          `الختمة المباركة #${room?.khatmahCycle ?? 1}`,
                          `Cycle Khatmah #${room?.khatmahCycle ?? 1}`,
                          `Khatmah Cycle #${room?.khatmahCycle ?? 1}`
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopyRoomCodeOnly()}
                        dir="ltr"
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-black/35 hover:bg-black/55 border border-white/15 font-mono text-[10px] text-emerald-200 transition"
                      >
                        <span>{joinedRoomId}</span>
                        {copiedCode ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3 opacity-75" />}
                      </button>
                    </div>

                    {editingTitle && isHost ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={titleDraft}
                          onChange={(e) => setTitleDraft(e.target.value)}
                          maxLength={70}
                          className="rounded-xl bg-slate-950/90 border border-amber-300/50 px-2.5 py-1 text-xs text-white focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => void handleSaveHostTitle()}
                          className="px-2.5 py-1 rounded-xl bg-emerald-500/30 border border-emerald-300/45 text-[11px] font-bold text-emerald-100"
                        >
                          {L('حفظ', 'OK', 'Save')}
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <h3 className="text-base sm:text-xl font-extrabold text-white truncate">
                          {room?.title || `مجلس ${joinedRoomId}`}
                        </h3>
                        {isHost && (
                          <button
                            type="button"
                            onClick={() => {
                              setTitleDraft(room?.title || '');
                              setEditingTitle(true);
                            }}
                            aria-label={L('تعديل اسم المجلس', 'Renommer', 'Rename Majlis')}
                            className="p-1 rounded-lg bg-white/10 hover:bg-white/20 text-amber-200 transition"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}

                    <div className="text-[11px] text-white/65 flex items-center gap-1.5">
                      <Crown className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      <span className="truncate">
                        {L('مضيف المجلس:', 'Hôte :', 'Host:')} {room?.hostName || committedName}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 4 KPI Stat Boxes */}
                <div className="grid grid-cols-4 sm:grid-cols-2 gap-2 shrink-0">
                  <div className="px-3 py-2 rounded-2xl bg-emerald-500/12 border border-emerald-300/25 text-center">
                    <div className="font-mono text-sm font-extrabold text-emerald-200">{stats.completed}</div>
                    <div className="text-[10px] text-white/65">{L('مكتمل', 'Terminé', 'Done')}</div>
                  </div>
                  <div className="px-3 py-2 rounded-2xl bg-amber-400/12 border border-amber-300/25 text-center">
                    <div className="font-mono text-sm font-extrabold text-amber-200">{stats.reading}</div>
                    <div className="text-[10px] text-white/65">{L('يُتلى الآن', 'En cours', 'Reading')}</div>
                  </div>
                  <div className="px-3 py-2 rounded-2xl bg-white/5 border border-white/12 text-center">
                    <div className="font-mono text-sm font-extrabold text-white">{stats.available}</div>
                    <div className="text-[10px] text-white/65">{L('متاح', 'Libre', 'Open')}</div>
                  </div>
                  <div className="px-3 py-2 rounded-2xl bg-indigo-500/15 border border-indigo-300/30 text-center">
                    <div className="font-mono text-sm font-extrabold text-indigo-200">
                      {stats.myCompletedInCycle}
                    </div>
                    <div className="text-[10px] text-white/65">{L('إنجازك', 'Vos Juz', 'Yours')}</div>
                  </div>
                </div>
              </div>

              {/* Compact Join Another Room / Update Reader Name Bar */}
              <form
                onSubmit={handleJoinSubmit}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-3 border-t border-white/10"
              >
                <div className="sm:col-span-5">
                  <input
                    type="text"
                    value={userName}
                    onChange={(e) => {
                      setNameEdited(true);
                      setUserName(e.target.value);
                    }}
                    placeholder={t.majlisModal.yourNameLabel}
                    maxLength={32}
                    className="w-full rounded-xl bg-slate-950/70 border border-white/15 px-3 py-2 text-xs text-white placeholder:text-white/45 focus:outline-none focus:border-amber-300"
                  />
                </div>
                <div className="sm:col-span-4">
                  <input
                    type="text"
                    dir="ltr"
                    value={roomCode}
                    onChange={(e) => setRoomCode(e.target.value)}
                    placeholder={t.majlisModal.roomCodeLabel}
                    maxLength={24}
                    className="w-full rounded-xl bg-slate-950/70 border border-white/15 px-3 py-2 font-mono text-xs text-amber-100 placeholder:text-white/45 focus:outline-none focus:border-amber-300"
                  />
                </div>
                <div className="sm:col-span-3">
                  <button
                    type="submit"
                    className="w-full py-2 px-3 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-xs font-bold text-amber-100 transition"
                  >
                    {t.majlisModal.joinBtn}
                  </button>
                </div>
              </form>
            </div>

            {/* Feedback Alerts */}
            {celebrationMsg && (
              <div className="p-3.5 rounded-2xl bg-amber-400/20 border border-amber-300/45 text-xs font-bold text-amber-100 flex items-center gap-2">
                <Sparkles className="w-4 h-4 shrink-0 text-amber-300" />
                <span>{celebrationMsg}</span>
              </div>
            )}

            {warningMsg && (
              <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-300/40 text-xs font-semibold text-rose-100">
                {warningMsg}
              </div>
            )}

            {/* Khatmah Completion Prophetic/Scholarly Dua Card */}
            {showKhatmahDua && (
              <div className="p-5 rounded-3xl bg-gradient-to-br from-amber-950/55 via-slate-900/85 to-emerald-950/50 border border-amber-300/40 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-amber-200 flex items-center gap-1.5">
                    <Award className="w-4 h-4" />
                    <span>
                      {L(
                        'دعاء ختم القرآن الكريم الجامع للمجلس',
                        'Invocation de clôture du Noble Coran (Dou‘a al-Khatm)',
                        'Sacred Supplication upon Completing the Qur’an'
                      )}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowKhatmahDua(false)}
                    className="text-[11px] text-white/65 hover:text-white"
                  >
                    {L('إغلاق', 'Fermer', 'Close')}
                  </button>
                </div>
                <p
                  dir="rtl"
                  className="font-quran text-base sm:text-lg leading-loose text-amber-50/95 bg-black/25 rounded-2xl p-4 border border-white/10"
                >
                  اللَّهُمَّ ارْحَمْنَا بِالْقُرْآنِ وَاجْعَلْهُ لَنَا إِمَامًا وَنُورًا وَهُدًى وَرَحْمَةً، اللَّهُمَّ ذَكِّرْنَا مِنْهُ مَا نُسِّينَا وَعَلِّمْنَا مِنْهُ مَا جَهِلْنَا، وَارْزُقْنَا تِلَاوَتَهُ آنَاءَ اللَّيْلِ وَأَطْرَافَ النَّهَارِ، وَاجْعَلْهُ لَنَا حُجَّةً يَا رَبَّ الْعَالَمِينَ، اللَّهُمَّ اجْمَعْ قُلُوبَ أَهْلِ هَذَا الْمَجْلِسِ عَلَى طَاعَتِكَ وَتَقَبَّلْ خَتْمَتَهُمْ بِقَبُولٍ حَسَنٍ.
                </p>
              </div>
            )}

            {/* All Active Claimed Juz by Current User (Supports up to 3 active Juz!) */}
            {stats.myReading.length > 0 && (
              <div className="p-3.5 rounded-2xl bg-emerald-500/12 border border-emerald-300/35 space-y-2">
                <div className="text-xs font-extrabold text-emerald-100">
                  {L(
                    `أجزاؤك المحجوزة قيد التلاوة الآن (${stats.myReading.length}/3):`,
                    `Vos Juz actuellement en lecture (${stats.myReading.length}/3) :`,
                    `Your Active Claimed Juz (${stats.myReading.length}/3):`
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {stats.myReading.map((jNum) => (
                    <div
                      key={jNum}
                      className="flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-black/30 border border-emerald-300/30"
                    >
                      <span className="text-xs font-bold text-white">
                        {t.majlisModal.juzPrefix} {jNum}
                      </span>
                      {onOpenJuzInMushaf && (
                        <button
                          type="button"
                          onClick={() => onOpenJuzInMushaf(jNum)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-400/25 hover:bg-amber-400/35 border border-amber-300/45 text-[11px] font-bold text-amber-100 transition"
                        >
                          <BookOpen className="w-3 h-3" />
                          <span>{L('اقرأ في المصحف', 'Mushaf', 'Read')}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleToggleJuz(jNum, 'completed')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/30 hover:bg-emerald-500/45 border border-emerald-300/45 text-[11px] font-bold text-emerald-50 transition"
                      >
                        <Check className="w-3 h-3" />
                        <span>{L('أتممته ✓', 'Terminé ✓', 'Complete ✓')}</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Contributors Honor Roll */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-white/85 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-amber-300" />
                  <span>
                    {t.majlisModal.orbsActiveLabel} (
                    {participants.filter((p) => p.isOnline).length || participants.length})
                  </span>
                </span>
                <span className="text-[11px] text-white/55">
                  {L('مرتبون حسب الحضور والإنجاز', 'Triés par présence & Juz lus', 'Sorted by live presence & Juz completed')}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {sortedParticipants.map((p) => {
                  const isMe = p.uid === myUid;
                  const isRoomOwner = room?.hostId === p.uid;
                  return (
                    <div
                      key={p.uid}
                      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs text-white transition ${
                        isMe
                          ? 'bg-amber-400/15 border-amber-300/45'
                          : p.isOnline
                            ? 'bg-white/10 border-white/15'
                            : 'bg-white/5 border-white/10 opacity-60'
                      }`}
                    >
                      <span
                        className={`w-2.5 h-2.5 rounded-full shrink-0 ${p.isOnline ? 'animate-pulse' : ''}`}
                        style={{
                          backgroundColor: p.orbColor,
                          boxShadow: p.isOnline ? `0 0 12px ${p.orbColor}` : 'none',
                        }}
                      />
                      <span className="font-bold truncate max-w-[120px]">{p.name}</span>
                      {isRoomOwner && <Crown className="w-3 h-3 text-amber-300 shrink-0" />}
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-black/30 text-emerald-200 font-mono">
                        {p.completedJuzCount > 0
                          ? `✓${p.completedJuzCount}`
                          : `${t.majlisModal.juzPrefix} ${p.currentJuz}`}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Filter Pills + 30 Juz Distribution Grid */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: L('الكل (30)', 'Tous (30)', 'All (30)') },
                      { id: 'available', label: `${L('متاح', 'Libre', 'Available')} (${stats.available})` },
                      { id: 'reading', label: `${L('يُتلى', 'En cours', 'Reading')} (${stats.reading})` },
                      { id: 'completed', label: `${L('مكتمل', 'Terminé', 'Completed')} (${stats.completed})` },
                      { id: 'mine', label: L('أجزائي', 'Mes Juz', 'My Juz') },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFilterMode(f.id)}
                      className={`px-3 py-1 rounded-full text-[11px] font-bold border transition ${
                        filterMode === f.id
                          ? 'bg-amber-400/25 border-amber-300/50 text-amber-100'
                          : 'bg-white/5 hover:bg-white/10 border-white/12 text-white/70'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <span className="text-[11px] text-white/55">{t.majlisModal.tapJuzHint}</span>
              </div>

              {(() => {
                const visibleJuz = Array.from({ length: 30 }, (_, idx) => {
                  const juzNum = idx + 1;
                  const entry = room?.juzStatus?.[String(juzNum)];
                  const status = entry?.status || 'available';
                  const isMine = entry?.ownerId === myUid && status !== 'available';
                  return { idx, juzNum, entry, status, isMine };
                }).filter(({ status, isMine }) => {
                  if (filterMode === 'available') return status === 'available';
                  if (filterMode === 'reading') return status === 'reading';
                  if (filterMode === 'completed') return status === 'completed';
                  if (filterMode === 'mine') return isMine;
                  return true;
                });

                if (visibleJuz.length === 0) {
                  return (
                    <div className="p-6 rounded-2xl bg-white/[0.04] border border-white/10 text-center space-y-2">
                      <p className="text-xs text-white/70">
                        {L(
                          'لا توجد أجزاء مطابقة لهذا التصنيف حالياً.',
                          'Aucun Juz ne correspond à ce filtre pour le moment.',
                          'No Juz match this filter right now.'
                        )}
                      </p>
                      <button
                        type="button"
                        onClick={() => setFilterMode('all')}
                        className="px-3 py-1 rounded-full bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-[11px] font-bold text-amber-100 transition"
                      >
                        {L('عرض جميع الأجزاء (30)', 'Afficher les 30 Juz', 'Show All 30 Juz')}
                      </button>
                    </div>
                  );
                }

                return (
                  <div className="grid grid-cols-2 sm:grid-cols-5 md:grid-cols-6 gap-2.5">
                    {visibleJuz.map(({ idx, juzNum, entry, status, isMine }) => {
                      const juzTitle = isAr
                        ? JUZ_QURAN_TITLES_AR[idx]
                        : JUZ_QURAN_TITLES_LATIN[idx];

                      return (
                        <div
                          key={juzNum}
                          className={`relative rounded-2xl border transition flex flex-col justify-between min-h-[88px] ${
                            status === 'completed'
                              ? 'bg-emerald-500/20 border-emerald-300/45 text-emerald-50'
                              : status === 'reading'
                                ? isMine
                                  ? 'bg-amber-400/25 border-amber-300/60 text-amber-50 shadow-[0_0_20px_rgba(251,191,36,0.14)]'
                                  : 'bg-amber-400/15 border-amber-300/35 text-amber-50'
                                : 'bg-white/[0.045] border-white/12 text-white/85 hover:bg-white/10'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => void handleToggleJuz(juzNum)}
                            className="w-full flex-1 p-2.5 text-start flex flex-col justify-between cursor-pointer rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/80"
                          >
                            <div className="flex items-center justify-between w-full gap-1 pe-6">
                              <span className="font-mono text-xs font-extrabold">
                                {t.majlisModal.juzPrefix} {juzNum}
                              </span>
                              {status === 'completed' && (
                                <Check className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                              )}
                              {status === 'reading' && (
                                <span
                                  className="w-2 h-2 rounded-full animate-ping shrink-0"
                                  style={{ backgroundColor: entry?.orbColor || '#fbbf24' }}
                                />
                              )}
                            </div>

                            <div className="text-[10px] text-white/65 line-clamp-1 my-1">
                              {juzTitle}
                            </div>

                            <div className="flex items-center gap-1 text-[10px] font-semibold truncate">
                              {status !== 'available' && entry?.orbColor && (
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: entry.orbColor }}
                                />
                              )}
                              <span className="truncate opacity-90">
                                {status === 'available'
                                  ? t.majlisModal.statusAvailable
                                  : status === 'reading'
                                    ? entry?.ownerName || t.majlisModal.statusReading
                                    : entry?.ownerName || t.majlisModal.statusCompleted}
                              </span>
                            </div>
                          </button>

                          {onOpenJuzInMushaf && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenJuzInMushaf(juzNum);
                              }}
                              title={L(`افتح الجزء ${juzNum} في المصحف`, `Ouvrir Juz ${juzNum}`, `Open Juz ${juzNum}`)}
                              aria-label={L(`افتح الجزء ${juzNum} في المصحف`, `Ouvrir Juz ${juzNum}`, `Open Juz ${juzNum}`)}
                              className="absolute top-2 end-2 w-6 h-6 rounded-lg bg-black/35 hover:bg-amber-400/30 border border-white/15 flex items-center justify-center text-amber-200/90 transition"
                            >
                              <BookOpen className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          </div>
        </LiquidGlassSurface>
      </div>
    </div>
  );
});
