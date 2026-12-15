'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  CloudDownload,
  CloudUpload,
  Copy,
  Crown,
  KeyRound,
  Laptop,
  Loader2,
  Lock,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import { useI18n } from '@/lib/i18n';
import {
  deleteCloudProfileAndSignOut,
  fetchCloudUserProfile,
  getAndroidSha1Fingerprint,
  getConfiguredGoogleWebClientId,
  restoreEncryptedVaultFromCloud,
  saveCustomGoogleWebClientId,
  signInWithGooglePro,
  signOutGooglePro,
  uploadEncryptedVaultToCloud,
  type CloudUserProfileDoc,
  type MishkahGoogleUser,
  type SyncedDeviceRecord,
} from '@/lib/googleAuthEngine';
import { isCapacitorNative, getNativePlatform } from '@/lib/nativeBridge';

interface GoogleAccountModalProps {
  open: boolean;
  onClose: () => void;
  googleUser: MishkahGoogleUser | null;
  onUserChanged: (user: MishkahGoogleUser | null) => void;
  onSyncNow: () => Promise<{ ok: boolean; error?: string; syncedAt?: number }>;
  onApplyCloudPreferences?: (profile: CloudUserProfileDoc) => void;
  onVaultRestored?: () => void;
  lastSyncedAtMs?: number | null;
  isAdminUser?: boolean;
  onOpenAdminCenter?: () => void;
}

export function GoogleMarkIcon({ className = 'w-4 h-4' }: { className?: string }) {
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

export const GoogleAccountModal = React.memo(function GoogleAccountModal({
  open,
  onClose,
  googleUser,
  onUserChanged,
  onSyncNow,
  onApplyCloudPreferences,
  onVaultRestored,
  lastSyncedAtMs = null,
  isAdminUser = false,
  onOpenAdminCenter,
}: GoogleAccountModalProps) {
  const { locale } = useI18n();
  const isAr = locale === 'ar';
  const isFr = locale === 'fr';
  const L = (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en);

  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [cloudProfile, setCloudProfile] = useState<CloudUserProfileDoc | null>(null);
  const [devices, setDevices] = useState<SyncedDeviceRecord[]>([]);
  const [vaultPassphrase, setVaultPassphrase] = useState('');
  const [vaultBusy, setVaultBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [showAndroidSetup, setShowAndroidSetup] = useState(false);
  const [webClientIdInput, setWebClientIdInput] = useState('');
  const [sha1Hex, setSha1Hex] = useState('');

  const isAndroidNative = isCapacitorNative() && getNativePlatform() === 'android';

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    setConfirmDelete(false);
    void getConfiguredGoogleWebClientId().then(setWebClientIdInput);
    if (isAndroidNative) {
      setSha1Hex(getAndroidSha1Fingerprint());
    }
    if (googleUser) {
      void fetchCloudUserProfile().then((res) => {
        setCloudProfile(res.profile);
        setDevices(res.devices);
      });
    } else {
      setCloudProfile(null);
      setDevices([]);
    }
  }, [open, googleUser, isAndroidNative]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const hasOpenedRef = useRef(open);
  if (open) hasOpenedRef.current = true;
  if (!open && !hasOpenedRef.current) return null;

  const handleSignIn = async (forcePicker = false) => {
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await signInWithGooglePro({ locale, forceAccountPicker: forcePicker });
      if (res.redirectTriggered) {
        setStatusMsg(L('جارٍ التحويل إلى بوابة Google الآمنة...', 'Redirection Google en cours...', 'Redirecting to Google Auth...'));
        return;
      }
      if (!res.ok || !res.user) {
        setErrorMsg(res.errorMessage || L('تعذر تسجيل الدخول.', 'Échec de connexion.', 'Sign-in failed.'));
        if (
          res.errorCode === 'missing_web_client_id' ||
          res.errorCode === 'api_error_10' ||
          res.errorCode === 'developer_error'
        ) {
          setShowAndroidSetup(true);
        }
        return;
      }
      onUserChanged(res.user);
      setStatusMsg(
        res.linkedFromGuest
          ? L(
              'تم ربط حسابك السحابي بنجاح مع الحفاظ على مجالس ختمتك ✓',
              'Compte Google lié avec préservation de vos sessions Majlis ✓',
              'Google account linked cleanly with your Majlis progress preserved ✓'
            )
          : L(
              `أهلاً بك ${res.user.displayName} — جارٍ مزامنة ملفك السحابي ✓`,
              `Bienvenue ${res.user.displayName} — synchronisation en cours ✓`,
              `Welcome ${res.user.displayName} — syncing cloud profile ✓`
            )
      );
      const syncRes = await onSyncNow();
      if (syncRes.ok) {
        const refreshed = await fetchCloudUserProfile();
        setCloudProfile(refreshed.profile);
        setDevices(refreshed.devices);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleManualSync = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await onSyncNow();
      if (res.ok) {
        const refreshed = await fetchCloudUserProfile();
        setCloudProfile(refreshed.profile);
        setDevices(refreshed.devices);
        setStatusMsg(
          L(
            'تمت مزامنة الإعدادات والختمة والتسبيح والأجهزة بنجاح ✓',
            'Préférences, Khatmah, Tasbih et appareils synchronisés ✓',
            'Preferences, Khatmah, Tasbih & devices synced cleanly ✓'
          )
        );
      } else {
        setErrorMsg(res.error || L('تعذرت المزامنة حالياً.', 'Échec de synchronisation.', 'Sync failed.'));
      }
    } finally {
      setBusy(false);
    }
  };

  const handlePullCloudPrefs = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const refreshed = await fetchCloudUserProfile();
      setCloudProfile(refreshed.profile);
      setDevices(refreshed.devices);
      if (refreshed.profile) {
        onApplyCloudPreferences?.(refreshed.profile);
        setStatusMsg(
          L(
            'تم تطبيق تفضيلاتك المحفوظة من السحابة بنجاح ✓',
            'Préférences cloud restaurées avec succès ✓',
            'Applied your saved cloud preferences cleanly ✓'
          )
        );
      } else {
        setErrorMsg(L('لا توجد بيانات سحابية محفوظة بعد.', 'Aucune donnée cloud trouvée.', 'No cloud profile data found yet.'));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleUploadEncryptedVault = async () => {
    if (vaultPassphrase.length < 6) {
      setErrorMsg(
        L(
          'أدخل كلمة مرور من ٦ أحرف على الأقل لتشفير الخزنة السحابية.',
          'Mot de passe de 6 caractères minimum requis.',
          'Enter at least a 6-character passphrase to encrypt your cloud vault.'
        )
      );
      return;
    }
    setVaultBusy(true);
    setErrorMsg(null);
    try {
      const res = await uploadEncryptedVaultToCloud(vaultPassphrase);
      if (res.ok) {
        setVaultPassphrase('');
        const refreshed = await fetchCloudUserProfile();
        setCloudProfile(refreshed.profile);
        setStatusMsg(
          L(
            `تم تشفير ورفع نسختك الكاملة (AES-GCM-256 · ${Math.max(1, Math.round((res.byteSize || 0) / 1024))} KB) ✓`,
            `Coffre AES-GCM-256 téléversé (${Math.max(1, Math.round((res.byteSize || 0) / 1024))} KB) ✓`,
            `Encrypted & uploaded full vault (AES-GCM-256 · ${Math.max(1, Math.round((res.byteSize || 0) / 1024))} KB) ✓`
          )
        );
      } else {
        setErrorMsg(res.error || L('فشل رفع الخزنة المشفرة.', 'Échec du téléversement.', 'Vault upload failed.'));
      }
    } finally {
      setVaultBusy(false);
    }
  };

  const handleRestoreEncryptedVault = async () => {
    if (vaultPassphrase.length < 6) {
      setErrorMsg(
        L(
          'أدخل كلمة مرور فك التشفير لاستعادة بياناتك.',
          'Entrez votre phrase de déchiffrement.',
          'Enter your vault decryption passphrase.'
        )
      );
      return;
    }
    if (
      typeof window !== 'undefined' &&
      !window.confirm(
        L(
          'استعادة الخزنة السحابية ستستبدل بياناتك المحلية الحالية. هل تريد المتابعة؟',
          'La restauration du coffre cloud remplacera vos données locales actuelles. Continuer ?',
          'Restoring your cloud vault will overwrite local data on this device. Continue?'
        )
      )
    ) {
      return;
    }
    setVaultBusy(true);
    setErrorMsg(null);
    try {
      const res = await restoreEncryptedVaultFromCloud(vaultPassphrase);
      if (res.ok) {
        setVaultPassphrase('');
        onVaultRestored?.();
        setStatusMsg(
          L(
            `تم فك تشفير واستعادة ${res.restoredCount} سجلاً من سحابتك بنجاح ✓`,
            `${res.restoredCount} éléments restaurés depuis le coffre cloud ✓`,
            `Decrypted & restored ${res.restoredCount} records from your cloud vault ✓`
          )
        );
      } else {
        setErrorMsg(
          L(
            'كلمة المرور غير صحيحة أو لا توجد نسخة مشفرة.',
            'Phrase incorrecte ou aucun coffre trouvé.',
            'Incorrect passphrase or no encrypted cloud vault found.'
          )
        );
      }
    } finally {
      setVaultBusy(false);
    }
  };

  const handleSignOut = async () => {
    setBusy(true);
    try {
      await signOutGooglePro();
      onUserChanged(null);
      setStatusMsg(
        L(
          'تم تسجيل الخروج مع بقاء جميع بياناتك المحلية محفوظة على جهازك.',
          'Déconnecté — vos données locales restent intactes.',
          'Signed out cleanly. All local worship data remains safe on device.'
        )
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteCloud = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await deleteCloudProfileAndSignOut(locale);
      if (res.ok) {
        onUserChanged(null);
        setCloudProfile(null);
        setDevices([]);
        setConfirmDelete(false);
        setStatusMsg(
          L(
            'تم مسح الملف السحابي وفك الارتباط بنجاح.',
            'Profil cloud supprimé et compte déconnecté.',
            'Cloud profile erased and account unlinked cleanly.'
          )
        );
      } else {
        setErrorMsg(res.error || L('تعذر حذف السحابة.', 'Suppression échouée.', 'Could not delete cloud account.'));
      }
    } finally {
      setBusy(false);
    }
  };

  const renderDeviceIcon = (platform: SyncedDeviceRecord['platform']) => {
    if (platform === 'foldable') return <Tablet className="w-4 h-4 text-amber-300 shrink-0" />;
    if (platform === 'android' || platform === 'ios')
      return <Smartphone className="w-4 h-4 text-emerald-300 shrink-0" />;
    return <Laptop className="w-4 h-4 text-sky-300 shrink-0" />;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      hidden={!open}
      aria-hidden={!open}
      aria-label={L('حساب Google والمزامنة السحابية', 'Compte Google & Sync Cloud', 'Google Account & Cloud Sync')}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className={`${open ? 'flex' : 'hidden'} fixed inset-0 z-40 items-end sm:items-center justify-center sm:p-5 mishkah-modal-backdrop`}
    >
      <div className="w-full sm:max-w-2xl mobile-sheet-frame flex flex-col mishkah-sheet-enter">
        <LiquidGlassSurface
          radiusPx={28}
          layerOrder={3}
          className="flex flex-col max-h-full min-h-0 overflow-hidden rounded-t-[28px] rounded-b-none sm:rounded-[32px]"
        >
          {/* Mobile Drag Pill */}
          <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0">
            <span className="w-10 h-1 rounded-full bg-white/25" />
          </div>

          {/* Header */}
          <div className="flex items-center justify-between gap-2.5 px-4 sm:px-5 py-3.5 sm:py-4 border-b border-white/15 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-white/95 border border-white/50 flex items-center justify-center shrink-0 shadow-md">
                <GoogleMarkIcon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-lg font-extrabold text-white leading-snug">
                  {L('حساب Google والمزامنة السحابية الآمنة', 'Compte Google & Synchronisation Cloud', 'Google Account & Secure Cloud Sync')}
                </h2>
                <p className="text-[11px] sm:text-xs text-white/75 leading-snug mt-0.5">
                  {L(
                    'مزامنة الختمة والصلوات والأجهزة القابلة للطي وخزنة مشفّرة بمعيار AES-256',
                    'Synchronisation Khatmah, appareils pliables et coffre chiffré AES-256',
                    'Cross-device Khatmah & Foldables sync + Zero-Knowledge AES-256 Cloud Vault'
                  )}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={L('إغلاق', 'Fermer', 'Close')}
              className="w-10 h-10 shrink-0 rounded-full bg-white/10 hover:bg-white/20 active:scale-95 flex items-center justify-center text-white/80 hover:text-white transition touch-manipulation"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body */}
          <div className="overflow-y-auto mobile-sheet-scroll min-h-0 px-4 sm:px-5 py-4 space-y-4 mobile-sheet-bottom-pad">
            {statusMsg && (
              <div className="p-3 rounded-2xl bg-emerald-500/20 border border-emerald-300/40 text-xs font-semibold text-emerald-100 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-300" />
                <span>{statusMsg}</span>
              </div>
            )}

            {errorMsg && (
              <div className="p-3 rounded-2xl bg-rose-500/20 border border-rose-300/40 text-xs font-semibold text-rose-100">
                {errorMsg}
              </div>
            )}

            {!googleUser ? (
              <div className="space-y-4">
                {/* Hero Sign-In Card */}
                <div className="p-5 rounded-3xl bg-gradient-to-br from-slate-900/90 via-indigo-950/60 to-amber-950/35 border border-white/20 text-center space-y-4">
                  <div className="mx-auto w-14 h-14 rounded-3xl bg-white shadow-xl flex items-center justify-center">
                    <GoogleMarkIcon className="w-8 h-8" />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-base sm:text-lg font-extrabold text-white">
                      {L(
                        'اربط رفيقك الروحي بحساب Google في ثانية واحدة',
                        'Connectez votre sanctuaire avec Google',
                        'Elevate Mishkah with Enterprise Google Sign-In'
                      )}
                    </h3>
                    <p className="text-xs text-white/75 max-w-md mx-auto leading-relaxed">
                      {L(
                        'احفظ ختمتك، أذكارك، إعدادات الإشعارات المخصّصة، وهويتك الموثّقة في مجالس الختمة مع تشفير سحابي اختياري لا يطّلع عليه أحد سواك.',
                        'Sauvegardez votre Khatmah, vos préférences et votre identité Majlis avec chiffrement zéro-connaissance.',
                        'Sync your Khatmah, Prayer tracker, Samsung/iPhone alerts, and verified Majlis identity seamlessly across devices.'
                      )}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSignIn(false)}
                    className="mx-auto inline-flex items-center justify-center gap-2.5 px-6 py-3 min-h-[48px] rounded-2xl bg-white hover:bg-slate-100 active:scale-[0.98] text-slate-900 font-extrabold text-sm shadow-[0_10px_30px_rgba(255,255,255,0.22)] transition touch-manipulation disabled:opacity-60"
                  >
                    {busy ? (
                      <Loader2 className="w-4 h-4 animate-spin text-slate-700" />
                    ) : (
                      <GoogleMarkIcon className="w-5 h-5" />
                    )}
                    <span>
                      {L('المتابعة عبر حساب Google', 'Continuer avec Google', 'Continue with Google')}
                    </span>
                  </button>
                </div>

                {/* Feature Pillars Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <div className="p-3.5 rounded-2xl bg-white/5 border border-white/15 space-y-1">
                    <div className="font-bold text-amber-200 flex items-center gap-1.5">
                      <Cloud className="w-4 h-4 shrink-0" />
                      <span>{L('مزامنة متعددة الأجهزة والطي', 'Multi-appareils & Pliables', 'Cross-Device & Foldable Sync')}</span>
                    </div>
                    <p className="text-[11px] text-white/70 leading-relaxed">
                      {L(
                        'انتقل بين Galaxy Z Fold أو Z Flip والآيفون والمتصفح بنفس الختمة والمواقيت.',
                        'Passez sans coupure du Z Fold à l’iPhone et au navigateur.',
                        'Move fluidly between Galaxy Foldables, iPhone, and Desktop Web.'
                      )}
                    </p>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-white/5 border border-white/15 space-y-1">
                    <div className="font-bold text-emerald-200 flex items-center gap-1.5">
                      <Users className="w-4 h-4 shrink-0" />
                      <span>{L('هوية موثقة في مجالس الختمة', 'Identité vérifiée au Majlis', 'Verified Majlis Khatmah Identity')}</span>
                    </div>
                    <p className="text-[11px] text-white/70 leading-relaxed">
                      {L(
                        'يربط حسابك السحابي مباشرة باسمك وصورتك ويحفظ استضافتك لمجالس الختمة.',
                        'Préserve votre rôle d’hôte et votre progression dans les cercles Majlis.',
                        'Links guest Majlis progress automatically and preserves room host ownership.'
                      )}
                    </p>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-white/5 border border-white/15 space-y-1 sm:col-span-2">
                    <div className="font-bold text-sky-200 flex items-center gap-1.5">
                      <Lock className="w-4 h-4 shrink-0" />
                      <span>{L('خزنة سحابية مشفرة صفرية المعرفة (AES-GCM-256)', 'Coffre Cloud chiffré AES-GCM-256', 'Zero-Knowledge AES-GCM-256 Cloud Vault')}</span>
                    </div>
                    <p className="text-[11px] text-white/70 leading-relaxed">
                      {L(
                        'تُشفَّر بياناتك الحساسة على جهازك قبل الرفع بكلمة مرورك الخاصة، فلا يقرؤها خادم ولا طرف ثالث.',
                        'Vos données sont chiffrées localement par PBKDF2 + AES-GCM-256 avant tout envoi.',
                        'Sensitive journals and Zakat records are encrypted locally with PBKDF2 + AES-GCM-256 before cloud upload.'
                      )}
                    </p>
                  </div>
                </div>

                {/* Native Android / Firebase Diagnostic & Client ID Config */}
                <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/15 space-y-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setShowAndroidSetup((v) => !v)}
                    className="w-full flex items-center justify-between text-white/80 font-bold"
                  >
                    <span className="flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5 text-amber-300" />
                      <span>
                        {L(
                          'إعدادات OAuth متقدمة (Android Credential Manager / Web Client ID)',
                          'Configuration avancée OAuth Android / Web Client ID',
                          'Advanced OAuth Config (Android Credential Manager / Client ID)'
                        )}
                      </span>
                    </span>
                    <span>{showAndroidSetup ? '▴' : '▾'}</span>
                  </button>

                  {showAndroidSetup && (
                    <div className="space-y-2.5 pt-2 border-t border-white/10">
                      <div className="space-y-1">
                        <label className="text-[11px] text-white/75 block">
                          {L('Google OAuth Web Client ID:', 'Google OAuth Web Client ID :', 'Google OAuth Web Client ID:')}
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            dir="ltr"
                            value={webClientIdInput}
                            onChange={(e) => setWebClientIdInput(e.target.value)}
                            placeholder="1234567890-xxxxx.apps.googleusercontent.com"
                            className="flex-1 min-w-0 rounded-xl bg-black/40 border border-white/20 px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-amber-300"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              void saveCustomGoogleWebClientId(webClientIdInput);
                              setStatusMsg(L('تم حفظ Web Client ID بنجاح ✓', 'Web Client ID enregistré ✓', 'Saved Web Client ID ✓'));
                            }}
                            className="px-3 py-2 rounded-xl bg-emerald-500/25 border border-emerald-300/45 text-xs font-bold text-emerald-100 shrink-0"
                          >
                            {L('حفظ', 'Sauver', 'Save')}
                          </button>
                        </div>
                      </div>

                      {sha1Hex && (
                        <div className="p-2.5 rounded-xl bg-black/40 border border-white/15 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-[10px] text-amber-200 font-bold">
                              {L('بصمة التطبيق SHA-1 (لإضافتها في Firebase Console):', 'Empreinte SHA-1 APK :', 'APK SHA-1 Fingerprint (Firebase Console):')}
                            </div>
                            <div dir="ltr" className="font-mono text-[10px] text-white/85 truncate">
                              {sha1Hex}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard?.writeText(sha1Hex);
                              setStatusMsg(L('تم نسخ بصمة SHA-1 ✓', 'SHA-1 copié ✓', 'SHA-1 copied ✓'));
                            }}
                            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white shrink-0"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Exclusive Sovereign Admin Command Center Card (Visible ONLY to verified signed-in Admins) */}
                {isAdminUser && onOpenAdminCenter && (
                  <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/20 via-emerald-500/15 to-cyan-500/10 border border-amber-300/45 flex flex-wrap items-center justify-between gap-3 shadow-[0_8px_28px_rgba(251,191,36,0.16)]">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-300/50 flex items-center justify-center shrink-0">
                        <Crown className="w-5 h-5 text-amber-300" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-black text-amber-100">
                          {L('مركز القيادة الأعلى (Admin Command Center)', 'Centre de Commandement Admin', 'Sovereign Admin Command Center')}
                        </p>
                        <p className="text-[11px] text-white/70 truncate">
                          {L('صلاحيات المشرف الأعلى مفعّلة وموثقة تشفيرياً', 'Privilèges Super Admin vérifiés', 'Zero-Trust Super Admin privileges active')}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenAdminCenter();
                      }}
                      className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-emerald-400 text-slate-950 font-black text-xs hover:brightness-110 transition shrink-0"
                    >
                      {L('فتح اللوحة', 'Ouvrir', 'Open Center')}
                    </button>
                  </div>
                )}

                {/* Connected Google User Card */}
                <div className="p-4 rounded-3xl bg-gradient-to-br from-emerald-950/55 via-slate-900/75 to-sky-950/45 border border-emerald-300/35 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {googleUser.photoURL ? (
                      <img
                        src={googleUser.photoURL}
                        alt={googleUser.displayName}
                        referrerPolicy="no-referrer"
                        className="w-13 h-13 rounded-full border-2 border-emerald-300/70 object-cover shrink-0 shadow-lg"
                      />
                    ) : (
                      <div className="w-13 h-13 rounded-full bg-amber-400/25 border-2 border-amber-300/60 flex items-center justify-center text-lg font-extrabold text-amber-100 shrink-0">
                        {googleUser.displayName.slice(0, 1).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h3 className="text-sm sm:text-base font-extrabold text-white truncate">
                          {googleUser.displayName}
                        </h3>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-300/45 text-[10px] font-bold text-emerald-100">
                          <ShieldCheck className="w-3 h-3" />
                          <span>{L('موثّق Google', 'Vérifié Google', 'Google Verified')}</span>
                        </span>
                      </div>
                      <p dir="ltr" className="text-xs text-white/75 truncate">
                        {googleUser.email}
                      </p>
                      <p className="text-[10px] text-emerald-200/80 mt-0.5">
                        {lastSyncedAtMs
                          ? L(
                              `آخر مزامنة: ${new Date(lastSyncedAtMs).toLocaleTimeString('ar-EG')}`,
                              `Dernière sync : ${new Date(lastSyncedAtMs).toLocaleTimeString('fr-FR')}`,
                              `Last synced: ${new Date(lastSyncedAtMs).toLocaleTimeString('en-US')}`
                            )
                          : L('جاهز للمزامنة السحابية الفورية', 'Prêt pour la synchronisation cloud', 'Ready for instant cloud sync')}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSignIn(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold text-white transition"
                    >
                      <GoogleMarkIcon className="w-3.5 h-3.5" />
                      <span>{L('تبديل الحساب', 'Changer', 'Switch Account')}</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSignOut()}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-300/40 text-xs font-bold text-rose-100 transition"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>{L('خروج', 'Déconnexion', 'Sign Out')}</span>
                    </button>
                  </div>
                </div>

                {/* Live Cloud Sync Actions */}
                <div className="p-4 rounded-2xl bg-white/5 border border-white/15 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-extrabold text-amber-100">
                      <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                      <span>{L('المزامنة السحابية للعبادة والتفضيلات', 'Synchronisation Cloud Spirituelle', 'Spiritual Cloud Sync')}</span>
                    </div>
                    {cloudProfile?.spiritualStats && (
                      <span className="text-[10.5px] font-mono text-emerald-200">
                        {L(
                          `الختمة ص ${cloudProfile.spiritualStats.khatmahPage ?? 1} · تسبيح ${cloudProfile.spiritualStats.totalTasbih ?? 0}`,
                          `Khatmah p.${cloudProfile.spiritualStats.khatmahPage ?? 1} · Tasbih ${cloudProfile.spiritualStats.totalTasbih ?? 0}`,
                          `Khatmah p.${cloudProfile.spiritualStats.khatmahPage ?? 1} · Tasbih ${cloudProfile.spiritualStats.totalTasbih ?? 0}`
                        )}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleManualSync()}
                      className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-300/45 text-xs font-extrabold text-emerald-50 transition"
                    >
                      {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                      <span>{L('رفع ومزامنة الآن', 'Synchroniser maintenant', 'Sync This Device Now')}</span>
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handlePullCloudPrefs()}
                      className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-300/40 text-xs font-extrabold text-sky-100 transition"
                    >
                      <CloudDownload className="w-4 h-4" />
                      <span>{L('استيراد تفضيلاتي من السحابة', 'Restaurer préférences', 'Pull Cloud Preferences')}</span>
                    </button>
                  </div>
                </div>

                {/* Zero-Knowledge Encrypted Cloud Vault */}
                <div className="p-4 rounded-2xl bg-gradient-to-br from-indigo-950/50 via-slate-900/70 to-emerald-950/40 border border-indigo-300/35 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-extrabold text-indigo-100">
                      <Lock className="w-4 h-4 text-indigo-300 shrink-0" />
                      <span>{L('الخزنة السحابية المشفرة (AES-GCM-256)', 'Coffre Cloud Chiffré AES-256', 'Zero-Knowledge Encrypted Cloud Vault')}</span>
                    </div>
                    {cloudProfile?.encryptedVault?.updatedAt && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/25 border border-indigo-300/40 text-indigo-100">
                        {L('محفوظة ✓', 'Sauvegardé ✓', 'Vault Stored ✓')}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-white/70 leading-relaxed">
                    {L(
                      'تُشفّر كامل بياناتك المحلية (المحفوظات، دفتر التدبر، خطة الختمة، سجل الصلوات، إعدادات الإشعارات) بمفتاحك السري قبل رفعها إلى Google Cloud.',
                      'Chiffre toutes vos données localement avant sauvegarde dans le cloud.',
                      'Encrypts your entire Mishkah database locally before storing in your private Firestore vault.'
                    )}
                  </p>
                  <input
                    type="password"
                    value={vaultPassphrase}
                    onChange={(e) => setVaultPassphrase(e.target.value)}
                    placeholder={L('أدخل كلمة مرور تشفير الخزنة (٦+ أحرف)...', 'Phrase secrète (6+ caractères)...', 'Vault encryption passphrase (6+ chars)...')}
                    className="w-full rounded-xl bg-black/45 border border-white/20 px-3 py-2 text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-indigo-300"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={vaultBusy}
                      onClick={() => void handleUploadEncryptedVault()}
                      className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-500/25 hover:bg-indigo-500/35 border border-indigo-300/45 text-xs font-bold text-indigo-100 transition"
                    >
                      <CloudUpload className="w-4 h-4" />
                      <span>{L('تشفير ورفع النسخة للسحابة', 'Chiffrer & Envoyer', 'Encrypt & Upload Vault')}</span>
                    </button>
                    <button
                      type="button"
                      disabled={vaultBusy}
                      onClick={() => void handleRestoreEncryptedVault()}
                      className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-300/40 text-xs font-bold text-amber-100 transition"
                    >
                      <CloudDownload className="w-4 h-4" />
                      <span>{L('فك التشفير والاستعادة من السحابة', 'Déchiffrer & Restaurer', 'Decrypt & Restore Vault')}</span>
                    </button>
                  </div>
                </div>

                {/* Synced Devices List */}
                <div className="p-4 rounded-2xl bg-white/5 border border-white/15 space-y-2.5">
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Smartphone className="w-4 h-4 text-emerald-300" />
                    <span>
                      {L(
                        `الأجهزة المتصلة بهذا الحساب (${devices.length})`,
                        `Appareils synchronisés (${devices.length})`,
                        `Synced Devices on This Account (${devices.length})`
                      )}
                    </span>
                  </div>
                  {devices.length === 0 ? (
                    <p className="text-[11px] text-white/60">
                      {L('انقر «رفع ومزامنة الآن» لتسجيل هذا الجهاز.', 'Cliquez sur Synchroniser pour enregistrer cet appareil.', 'Click Sync Now to register this device.')}
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {devices.map((dev) => (
                        <div
                          key={dev.deviceId}
                          className="px-3 py-2 rounded-xl bg-black/30 border border-white/10 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {renderDeviceIcon(dev.platform)}
                            <div className="min-w-0">
                              <div className="font-bold text-white truncate">{dev.label}</div>
                              <div className="text-[10px] text-white/60">
                                {dev.isFoldable ? L('جهاز قابل للطي · ', 'Appareil pliable · ', 'Foldable · ') : ''}
                                {dev.posture || dev.platform}
                              </div>
                            </div>
                          </div>
                          <span className="text-[10px] font-mono text-white/60 shrink-0">
                            {new Date(dev.lastSeen).toLocaleDateString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Danger Zone: Delete Cloud Profile */}
                <div className="p-3.5 rounded-2xl bg-rose-950/25 border border-rose-300/25 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[11px] text-rose-100/80">
                    {L(
                      'حذف بيانات السحابة وفك ربط حساب Google نهائياً.',
                      'Supprimer définitivement le profil cloud.',
                      'Permanently erase cloud profile & unlink Google.'
                    )}
                  </div>
                  {!confirmDelete ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-300/40 text-xs font-bold text-rose-100"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{L('حذف السحابة', 'Supprimer Cloud', 'Delete Cloud')}</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleDeleteCloud()}
                        className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold"
                      >
                        {L('تأكيد الحذف النهائي', 'Confirmer', 'Confirm Delete')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="px-2.5 py-1.5 rounded-xl bg-white/10 text-xs text-white"
                      >
                        {L('إلغاء', 'Annuler', 'Cancel')}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </LiquidGlassSurface>
      </div>
    </div>
  );
});
