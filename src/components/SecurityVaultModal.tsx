'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BellRing,
  CheckCircle2,
  ClipboardCheck,
  Cpu,
  Download,
  Eye,
  EyeOff,
  FileKey2,
  Fingerprint,
  HardDrive,
  History,
  KeyRound,
  LayoutGrid,
  Lock,
  Palette,
  Settings2,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import { useLiquidGlass } from '@/components/LiquidGlassProvider';
import {
  appendSecurityAuditEvent,
  applyAndroidScreenSecurity,
  clearSecurityAuditLog,
  computePinLockoutDurationMs,
  computeSecurityPosture,
  createSaltedPinHash,
  decryptBackupPayload,
  encryptBackupPayload,
  getSecurityAuditLog,
  isEncryptedBackupEnvelope,
  verifySaltedPinHash,
  verifySecurityAuditChain,
  type MishkahSecurityConfig,
  type SecurityAuditEntry,
} from '@/lib/securityEngine';
import { APP_VERSION } from '@/lib/appVersion';
import {
  DEFAULT_OS_CONFIG,
  detectOSCapabilities,
  enrollBiometricUnlock,
  openNativeSystemSettings,
  requestPinCompactNativeWidget,
  requestPinNativeWidget,
  stopOSLiveUpdates,
  type MishkahOSConfig,
  type OSCapabilitiesSnapshot,
} from '@/lib/osFeaturesEngine';
import {
  exportMishkahBackup,
  getOfflineStorageDiagnostics,
  importMishkahBackup,
  optimizeOfflineCaches,
  type OfflineStorageDiagnostics,
} from '@/lib/offlineStore';
import {
  getCustomGeminiApiKey,
  hydrateCustomGeminiApiKey,
  setCustomGeminiApiKeyEncrypted,
} from '@/lib/aiCompanion';
import { isCapacitorNative, shareOrSaveTextFile } from '@/lib/nativeBridge';
import { audioEngine } from '@/lib/audioEngine';
import { getPrivacyPolicy } from '@/data/privacyPolicy';
import { formatLocalizedNumber, useI18n } from '@/lib/i18n';

interface SecurityVaultModalProps {
  open: boolean;
  onClose: () => void;
  securityConfig: MishkahSecurityConfig;
  onUpdateSecurityConfig: (next: MishkahSecurityConfig) => void;
  osConfig?: MishkahOSConfig;
  onUpdateOSConfig?: (next: MishkahOSConfig) => void;
  onLockNow: () => void;
  onBackupRestored?: () => void;
  onOpenIOSSafariStudio?: () => void;
  isDecoySession?: boolean;
}

type VaultTab = 'os_features' | 'security' | 'crypto_backup' | 'performance';

function formatBytes(bytes: number | null): string {
  if (bytes === null || bytes < 0) return '--';
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export const SecurityVaultModal = React.memo(function SecurityVaultModal({
  open,
  onClose,
  securityConfig,
  onUpdateSecurityConfig,
  osConfig = DEFAULT_OS_CONFIG,
  onUpdateOSConfig,
  onLockNow,
  onBackupRestored,
  onOpenIOSSafariStudio,
  isDecoySession = false,
}: SecurityVaultModalProps) {
  const { locale } = useI18n();
  const isAr = locale === 'ar';
  const isFr = locale === 'fr';
  const L = (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en);

  const { gpuProfile, liteMode, toggleLiteMode } = useLiquidGlass();
  const [tab, setTab] = useState<VaultTab>('os_features');

  // Modern Android 15/16 & iOS 18/26 Capabilities State
  const [osCaps, setOsCaps] = useState<OSCapabilitiesSnapshot | null>(null);
  const [osStatusMsg, setOsStatusMsg] = useState<string | null>(null);
  const [bioEnrolling, setBioEnrolling] = useState(false);

  // PIN Setup state
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinMsg, setPinMsg] = useState<string | null>(null);
  const [savingPin, setSavingPin] = useState(false);

  // Encrypted Backup state
  const [backupPassphrase, setBackupPassphrase] = useState('');
  const [restorePassphrase, setRestorePassphrase] = useState('');
  const [pendingEncryptedRaw, setPendingEncryptedRaw] = useState<string | null>(null);
  const [cryptoBusy, setCryptoBusy] = useState(false);
  const [backupStatus, setBackupStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Performance Telemetry state
  const [fps, setFps] = useState<number>(60);
  const [storageDiag, setStorageDiag] = useState<OfflineStorageDiagnostics | null>(null);
  const [cacheNotice, setCacheNotice] = useState<string | null>(null);
  const [showFullPrivacy, setShowFullPrivacy] = useState(false);

  // Advanced Security Suite state (Audit Chain, Duress PIN, Sealed API Key Vault)
  const [auditEntries, setAuditEntries] = useState<SecurityAuditEntry[]>([]);
  const [auditChainStatus, setAuditChainStatus] = useState<{
    valid: boolean;
    brokenIndex: number;
    total: number;
  }>({ valid: true, brokenIndex: -1, total: 0 });
  const [decoyPinInput, setDecoyPinInput] = useState('');
  const [decoyPinMsg, setDecoyPinMsg] = useState<string | null>(null);
  const [sealedKeyInput, setSealedKeyInput] = useState('');
  const [hasSealedKey, setHasSealedKey] = useState(false);
  const [sealedKeyMsg, setSealedKeyMsg] = useState<string | null>(null);

  const refreshAuditChain = async () => {
    const [logs, verify] = await Promise.all([
      getSecurityAuditLog(),
      verifySecurityAuditChain(),
    ]);
    setAuditEntries(logs.slice().reverse());
    setAuditChainStatus(verify);
  };

  useEffect(() => {
    if (!open) {
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
      setBackupPassphrase('');
      setRestorePassphrase('');
      setPendingEncryptedRaw(null);
      setDecoyPinInput('');
      setSealedKeyInput('');
      return;
    }
    void detectOSCapabilities().then(setOsCaps);
    void refreshAuditChain();
    void hydrateCustomGeminiApiKey().then((k) => {
      setHasSealedKey(k.length > 10 || getCustomGeminiApiKey().length > 10);
    });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || tab !== 'performance') return;
    void getOfflineStorageDiagnostics().then(setStorageDiag);

    let frames = 0;
    let lastCheck = performance.now();
    let rafId = 0;
    const measure = (now: number) => {
      frames += 1;
      if (now - lastCheck >= 700) {
        const measured = Math.round((frames * 1000) / (now - lastCheck));
        setFps(Math.min(120, Math.max(1, measured)));
        frames = 0;
        lastCheck = now;
      }
      rafId = requestAnimationFrame(measure);
    };
    rafId = requestAnimationFrame(measure);
    return () => cancelAnimationFrame(rafId);
  }, [open, tab]);

  const hasOpenedRef = useRef(open);
  if (open) hasOpenedRef.current = true;
  if (!open && !hasOpenedRef.current) return null;

  const isNative = isCapacitorNative();

  const verifyCurrentPinIfEnabled = async (): Promise<boolean> => {
    if (isDecoySession) {
      setPinMsg(
        L(
          'هذا الإجراء غير متاح في جلسة التمويه.',
          'Action indisponible dans cette session.',
          'This action is unavailable in this session.'
        )
      );
      return false;
    }
    if (!securityConfig.pinEnabled || !securityConfig.pinSaltB64 || !securityConfig.pinHashB64) {
      return true;
    }
    if (securityConfig.lockoutUntilMs > Date.now()) {
      const waitSec = Math.max(1, Math.ceil((securityConfig.lockoutUntilMs - Date.now()) / 1000));
      setPinMsg(
        L(
          `الحماية نشطة — أعد المحاولة خلال ${waitSec} ثانية.`,
          `Protection active — réessayez dans ${waitSec}s.`,
          `Cooldown active — retry in ${waitSec}s.`
        )
      );
      return false;
    }
    if (!/^\d{4,6}$/.test(currentPin)) {
      setPinMsg(
        L(
          'أدخل الرمز السري الحالي أولاً للتحقق قبل تعديل إعدادات الأمان.',
          'Saisissez d’abord le code PIN actuel pour confirmer.',
          'Enter your current PIN first to modify security settings.'
        )
      );
      return false;
    }
    const ok = await verifySaltedPinHash(
      currentPin,
      securityConfig.pinSaltB64,
      securityConfig.pinHashB64
    );
    if (!ok) {
      const nextFailed = (securityConfig.failedAttempts || 0) + 1;
      const durationMs = computePinLockoutDurationMs(nextFailed);
      const nextLockout = durationMs > 0 ? Date.now() + durationMs : 0;
      onUpdateSecurityConfig({
        ...securityConfig,
        failedAttempts: nextFailed,
        lockoutUntilMs: nextLockout,
      });
      void appendSecurityAuditEvent(
        nextLockout > 0 ? 'lockout_triggered' : 'pin_failed',
        `Vault settings verify failed (#${nextFailed})`
      );
      setPinMsg(
        nextLockout > 0
          ? L(
              `تم تجاوز عدد المحاولات — انتظر ${Math.ceil(durationMs / 1000)} ثانية.`,
              `Trop de tentatives — patientez ${Math.ceil(durationMs / 1000)}s.`,
              `Too many attempts — wait ${Math.ceil(durationMs / 1000)}s.`
            )
          : L(
              'الرمز السري الحالي غير صحيح.',
              'Le code PIN actuel est incorrect.',
              'Current PIN is incorrect.'
            )
      );
      return false;
    }
    if (securityConfig.failedAttempts > 0 || securityConfig.lockoutUntilMs > 0) {
      onUpdateSecurityConfig({
        ...securityConfig,
        failedAttempts: 0,
        lockoutUntilMs: 0,
      });
    }
    return true;
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4,6}$/.test(newPin)) {
      setPinMsg(
        L(
          'يرجى إدخال رمز مكوّن من ٤ إلى ٦ أرقام فقط.',
          'Saisissez un code de 4 à 6 chiffres.',
          'Please enter a 4 to 6 digit numeric PIN.'
        )
      );
      return;
    }
    if (newPin !== confirmPin) {
      setPinMsg(
        L(
          'الرمزان غير متطابقين — أعد التحقق.',
          'Les deux codes ne correspondent pas.',
          'PIN confirmation does not match.'
        )
      );
      return;
    }
    setSavingPin(true);
    setPinMsg(null);
    try {
      const verified = await verifyCurrentPinIfEnabled();
      if (!verified) return;

      const { saltB64, hashB64 } = await createSaltedPinHash(newPin);
      onUpdateSecurityConfig({
        ...securityConfig,
        pinEnabled: true,
        pinSaltB64: saltB64,
        pinHashB64: hashB64,
        pinLength: (newPin.length >= 4 && newPin.length <= 6 ? newPin.length : 4) as 4 | 5 | 6,
        failedAttempts: 0,
        lockoutUntilMs: 0,
      });
      audioEngine.playCrystalDroplet(4, true);
      void appendSecurityAuditEvent('pin_enabled', `${newPin.length}-digit PBKDF2 PIN configured`).then(() => {
        void refreshAuditChain();
      });
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
      setPinMsg(
        L(
          'تم تفعيل قفل الأمان بنجاح (مشفّر بخوارزمية PBKDF2-SHA256) ✓',
          'Code PIN activé avec hachage PBKDF2-SHA256 ✓',
          'Security PIN enabled (salted PBKDF2-SHA256 hash) ✓'
        )
      );
    } catch {
      setPinMsg(L('تعذّر حفظ الرمز.', 'Échec de l’enregistrement.', 'Could not save PIN.'));
    } finally {
      setSavingPin(false);
    }
  };

  const handleSaveDecoyPin = async () => {
    if (isDecoySession) return;
    if (!securityConfig.pinEnabled) {
      setDecoyPinMsg(
        L(
          'فعّل الرمز الرئيسي أولاً قبل إعداد رمز الطوارئ التمويهي.',
          'Activez d’abord le PIN principal.',
          'Enable primary PIN first.'
        )
      );
      return;
    }
    const verified = await verifyCurrentPinIfEnabled();
    if (!verified) {
      setDecoyPinMsg(
        L(
          'أدخل الرمز السري الحالي أولاً في حقل القفل أعلاه للتحقق.',
          'Saisissez d’abord votre PIN actuel ci-dessus pour confirmer.',
          'Enter your current PIN above first to confirm.'
        )
      );
      return;
    }
    if (!/^\d{4,6}$/.test(decoyPinInput)) {
      setDecoyPinMsg(
        L('أدخل ٤ إلى ٦ أرقام لرمز الطوارئ.', '4 à 6 chiffres requis.', '4–6 digits required.')
      );
      return;
    }
    if (securityConfig.pinSaltB64 && securityConfig.pinHashB64) {
      const sameAsPrimary = await verifySaltedPinHash(
        decoyPinInput,
        securityConfig.pinSaltB64,
        securityConfig.pinHashB64
      );
      if (sameAsPrimary) {
        setDecoyPinMsg(
          L(
            'يجب أن يختلف رمز الطوارئ عن الرمز السري الرئيسي!',
            'Le PIN de contrainte doit être différent du PIN principal.',
            'Duress PIN must differ from primary PIN!'
          )
        );
        return;
      }
    }
    const { saltB64, hashB64 } = await createSaltedPinHash(decoyPinInput);
    onUpdateSecurityConfig({
      ...securityConfig,
      decoyModeEnabled: true,
      decoyPinSaltB64: saltB64,
      decoyPinHashB64: hashB64,
    });
    setDecoyPinInput('');
    await appendSecurityAuditEvent('decoy_configured', 'Duress sanctuary PIN armed');
    await refreshAuditChain();
    setDecoyPinMsg(
      L(
        'تم تفعيل رمز الطوارئ التمويهي — يفتح واجهة نظيفة تخفي دفترك الخاص ومبالغ الزكاة ✓',
        'PIN de contrainte activé — masque journal privé et Zakat ✓',
        'Duress Decoy PIN armed — masks private notes & wealth on coerce unlock ✓'
      )
    );
  };

  const handleDisablePin = async () => {
    setSavingPin(true);
    setPinMsg(null);
    try {
      const verified = await verifyCurrentPinIfEnabled();
      if (!verified) return;
      onUpdateSecurityConfig({
        ...securityConfig,
        pinEnabled: false,
        pinSaltB64: null,
        pinHashB64: null,
        decoyModeEnabled: false,
        decoyPinSaltB64: null,
        decoyPinHashB64: null,
        failedAttempts: 0,
        lockoutUntilMs: 0,
      });
      await appendSecurityAuditEvent('pin_disabled', 'PIN lock disabled after verify');
      await refreshAuditChain();
      setCurrentPin('');
      setPinMsg(L('تم إيقاف قفل الرمز السري.', 'Verrouillage PIN désactivé.', 'PIN lock disabled.'));
    } finally {
      setSavingPin(false);
    }
  };

  const handleExportEncryptedBackup = async () => {
    if (isDecoySession) {
      setBackupStatus(
        L(
          'تصدير النسخة الاحتياطية غير متاح في هذه الجلسة.',
          'Export indisponible dans cette session.',
          'Backup export is unavailable in this session.'
        )
      );
      return;
    }
    if (backupPassphrase.trim().length < 6) {
      setBackupStatus(
        L(
          'أدخل كلمة مرور قوية من ٦ أحرف على الأقل لتشفير نسختك بـ AES-256-GCM.',
          'Entrez un mot de passe d’au moins 6 caractères pour chiffrer en AES-256-GCM.',
          'Enter a passphrase of at least 6 characters for AES-256-GCM encryption.'
        )
      );
      return;
    }
    setCryptoBusy(true);
    setBackupStatus(null);
    try {
      const rawJson = await exportMishkahBackup();
      const encryptedEnvelope = await encryptBackupPayload(rawJson, backupPassphrase);
      const fileName = `mishkah-vault-${new Date().toISOString().slice(0, 10)}.mishkah.enc.json`;
      const outcome = await shareOrSaveTextFile({
        content: encryptedEnvelope,
        fileName,
        mimeType: 'application/json',
        title: L('خزنة مِشكاة المشفّرة (AES-256)', 'Coffre chiffré Mishkah (AES-256)', 'Mishkah AES-256 Encrypted Vault'),
      });
      if (outcome === 'cancelled') {
        setBackupStatus(
          L('تم إلغاء مشاركة النسخة المشفّرة.', 'Export annulé.', 'Encrypted export cancelled.')
        );
        return;
      }
      audioEngine.playCrystalDroplet(4, true);
      void appendSecurityAuditEvent('backup_exported', 'AES-256-GCM Vault Backup Exported').then(() => {
        void refreshAuditChain();
      });
      setBackupPassphrase('');
      setBackupStatus(
        L(
          'تم تشفير وتصدير نسختك الاحتياطية بخوارزمية AES-256-GCM بنجاح ✓',
          'Sauvegarde chiffrée AES-256-GCM exportée avec succès ✓',
          'Encrypted AES-256-GCM backup exported securely ✓'
        )
      );
    } catch {
      setBackupStatus(
        L('تعذّر تشفير النسخة الاحتياطية.', 'Échec du chiffrement.', 'Encryption failed.')
      );
    } finally {
      setCryptoBusy(false);
    }
  };

  const handleSelectRestoreFile = async (file?: File | null) => {
    if (!file) return;
    if (isDecoySession) {
      setBackupStatus(
        L(
          'استعادة النسخة الاحتياطية غير متاحة في هذه الجلسة.',
          'Restauration indisponible dans cette session.',
          'Backup restore is unavailable in this session.'
        )
      );
      return;
    }
    setBackupStatus(null);
    try {
      const txt = await file.text();
      if (isEncryptedBackupEnvelope(txt)) {
        setPendingEncryptedRaw(txt);
        setBackupStatus(
          L(
            'تم التعرف على ملف مشفّر (AES-256-GCM) — أدخل كلمة المرور لفك التشفير والاستعادة.',
            'Fichier chiffré AES-256-GCM détecté — saisissez le mot de passe.',
            'AES-256-GCM encrypted vault detected — enter your passphrase to decrypt.'
          )
        );
      } else {
        setPendingEncryptedRaw(null);
        const verified = await verifyCurrentPinIfEnabled();
        if (!verified) {
          setBackupStatus(
            L(
              'أدخل الرمز السري الحالي أولاً قبل استعادة نسخة غير مشفّرة.',
              'Saisissez votre PIN actuel avant de restaurer une sauvegarde non chiffrée.',
              'Verify your current PIN first before restoring an unencrypted backup.'
            )
          );
          return;
        }
        const confirmed = window.confirm(
          L(
            'هذا الملف غير مشفّر وسيستبدل بياناتك المحلية الحالية. هل تريد المتابعة؟',
            'Ce fichier n’est pas chiffré et remplacera vos données locales. Continuer ?',
            'This backup file is unencrypted and will overwrite your local data. Continue?'
          )
        );
        if (!confirmed) return;
        const res = await importMishkahBackup(txt);
        if (res.ok) {
          audioEngine.playCrystalDroplet(4, true);
          setBackupStatus(
            L(
              `تمت استعادة ${res.restoredCount} سجلاً بعد الفحص الأمني الكامل ✓`,
              `${res.restoredCount} éléments vérifiés et restaurés ✓`,
              `Verified and restored ${res.restoredCount} records ✓`
            )
          );
          onBackupRestored?.();
        } else {
          setBackupStatus(
            L('ملف النسخة غير صالح أو تالف.', 'Fichier invalide ou corrompu.', 'Invalid or corrupted backup file.')
          );
        }
      }
    } catch {
      setBackupStatus(L('تعذّرت قراءة الملف.', 'Lecture échouée.', 'Could not read file.'));
    }
  };

  const handleDecryptAndRestore = async () => {
    if (!pendingEncryptedRaw || !restorePassphrase.trim()) return;
    setCryptoBusy(true);
    setBackupStatus(null);
    try {
      const plainJson = await decryptBackupPayload(pendingEncryptedRaw, restorePassphrase);
      const res = await importMishkahBackup(plainJson);
      if (res.ok) {
        audioEngine.playCrystalDroplet(4, true);
        void appendSecurityAuditEvent('backup_imported', `${res.restoredCount} encrypted records restored`).then(() => {
          void refreshAuditChain();
        });
        setPendingEncryptedRaw(null);
        setRestorePassphrase('');
        setBackupStatus(
          L(
            `تم فك التشفير واستعادة ${res.restoredCount} سجلاً بنجاح ومصادقة السلامة ✓`,
            `Déchiffré et restauré (${res.restoredCount} éléments) avec intégrité vérifiée ✓`,
            `Decrypted & restored ${res.restoredCount} records with verified integrity ✓`
          )
        );
        onBackupRestored?.();
      } else {
        setBackupStatus(L('محتوى النسخة غير صالح.', 'Contenu invalide.', 'Invalid decrypted payload.'));
      }
    } catch {
      setBackupStatus(
        L(
          'كلمة المرور غير صحيحة أو تم العبث بملف النسخة المشفّرة!',
          'Mot de passe incorrect ou fichier altéré !',
          'Incorrect passphrase or tampered encrypted vault!'
        )
      );
    } finally {
      setCryptoBusy(false);
    }
  };

  const handleOptimizeCache = async () => {
    const res = await optimizeOfflineCaches();
    const freshDiag = await getOfflineStorageDiagnostics();
    setStorageDiag(freshDiag);
    audioEngine.playCrystalDroplet(3, true);
    setCacheNotice(
      L(
        `تم تحسين الذاكرة المؤقتة بأمان (تنظيف ${res.clearedItems} عنصر زائد دون مساس ببياناتك) ✓`,
        `Cache optimisé en toute sécurité (${res.clearedItems} éléments nettoyés) ✓`,
        `Cache optimized safely (${res.clearedItems} stale entries trimmed) ✓`
      )
    );
  };

  const updateOS = (patch: Partial<MishkahOSConfig>) => {
    const next = { ...osConfig, ...patch };
    onUpdateOSConfig?.(next);
  };

  const handleToggleBiometric = async () => {
    if (bioEnrolling || isDecoySession) return;
    setOsStatusMsg(null);
    if (osConfig.biometricUnlockEnabled) {
      const verified = await verifyCurrentPinIfEnabled();
      if (!verified) {
        setOsStatusMsg(
          L(
            'أدخل الرمز السري الحالي في تبويب الأمان قبل تعطيل البصمة.',
            'Vérifiez votre code PIN actuel avant de désactiver la biométrie.',
            'Verify your current PIN in the Security tab before disabling biometrics.'
          )
        );
        return;
      }
      updateOS({ biometricUnlockEnabled: false, webAuthnCredentialIdB64: null });
      setOsStatusMsg(
        L(
          'تم إيقاف الفتح بالبصمة / Face ID.',
          'Déverrouillage biométrique désactivé.',
          'Biometric unlock disabled.'
        )
      );
      return;
    }
    setBioEnrolling(true);
    try {
      const res = await enrollBiometricUnlock({
        title: L('تفعيل البصمة / Face ID لمِشكاة', 'Activer Face ID / Empreinte', 'Enable Biometric Unlock'),
        subtitle: L(
          'تحقّق من هويتك لربط خزنة مِشكاة بأمان العتاد',
          'Vérifiez votre identité pour activer le verrouillage matériel',
          'Verify identity to bind Mishkah Vault to device biometrics'
        ),
      });
      if (res.ok) {
        audioEngine.playCrystalDroplet(4, true);
        updateOS({
          biometricUnlockEnabled: true,
          webAuthnCredentialIdB64: res.credentialIdB64 ?? osConfig.webAuthnCredentialIdB64,
        });
        setOsStatusMsg(
          L(
            'تم تفعيل الفتح بالبصمة / Face ID بنجاح ✓ (يعمل تلقائياً عند تفعيل رمز PIN)',
            'Face ID / Empreinte activé avec succès ✓ (actif avec le code PIN)',
            'Biometric unlock enabled ✓ (active whenever Security PIN is enabled)'
          )
        );
      } else {
        setOsStatusMsg(
          L(
            'تعذّر التحقق البيومتري أو تم إلغاؤه — تأكد من إعداد بصمة/وجه في إعدادات جهازك.',
            'Échec ou annulation biométrique — vérifiez les réglages de votre appareil.',
            'Biometric enrollment cancelled or unavailable on this device.'
          )
        );
      }
    } finally {
      setBioEnrolling(false);
    }
  };

  const handlePinWidget = () => {
    const ok = requestPinNativeWidget();
    audioEngine.playCrystalDroplet(3, true);
    setOsStatusMsg(
      ok
        ? L(
            'تم إرسال طلب إضافة لوحة المواقيت الملكية (4×2) للشاشة الرئيسية ✓',
            'Demande d’ajout du widget royal (4×2) envoyée ✓',
            'Royal 4×2 Prayer Dashboard pin dialog triggered ✓'
          )
        : L(
            'يمكنك إضافة ويدجت مِشكاة بالضغط المطوّل على الشاشة الرئيسية ← الأدوات (Widgets) ← مِشكاة.',
            'Appuyez longuement sur l’écran d’accueil → Widgets → Mishkah.',
            'Long-press your Home Screen → Widgets → Mishkah Prayer Widget.'
          )
    );
  };

  const handlePinCompactWidget = () => {
    const ok = requestPinCompactNativeWidget();
    audioEngine.playCrystalDroplet(4, true);
    setOsStatusMsg(
      ok
        ? L(
            'تم إرسال طلب إضافة كبسولة الأفق السريعة (2×1) للشاشة الرئيسية ✓',
            'Demande d’ajout du widget compact (2×1) envoyée ✓',
            'Compact 2×1 Horizon Capsule pin dialog triggered ✓'
          )
        : L(
            'يمكنك إضافة كبسولة 2×1 بالضغط المطوّل على الشاشة الرئيسية ← الأدوات (Widgets) ← كبسولة الأفق 2×1.',
            'Appuyez longuement sur l’écran d’accueil → Widgets → Mishkah 2×1.',
            'Long-press your Home Screen → Widgets → Mishkah 2×1 Capsule.'
          )
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      hidden={!open}
      aria-hidden={!open}
      aria-label={L('درع الأمان والأداء الفائق', 'Bouclier Sécurité & Performance', 'Security & Performance Vault')}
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
          {/* Mobile Bottom-Sheet Drag Pill */}
          <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0">
            <span className="w-10 h-1 rounded-full bg-white/25" />
          </div>

          {/* Header */}
          <div className="flex items-center justify-between gap-2.5 px-4 sm:px-5 py-3.5 sm:py-4 border-b border-white/15 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-2xl bg-emerald-400/20 border border-emerald-300/40 flex items-center justify-center text-emerald-100 shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-lg font-extrabold text-white leading-snug">
                  {L('مركز الأمان والخصوصية والأداء', 'Centre Sécurité, Privé & Vitesse', 'Security, Privacy & Speed Vault')}
                </h2>
                <p className="text-[11px] sm:text-xs text-white/75 leading-snug mt-0.5">
                  {L(
                    'تشفير AES-256-GCM · قفل PBKDF2 · سجل تدقيق SHA-256 · حماية متقدمة للبيانات',
                    'Chiffrement AES-256-GCM · PIN PBKDF2 · Journal SHA-256 · Haute Sécurité',
                    'AES-256-GCM Vault · PBKDF2 PIN · SHA-256 Audit Chain · Advanced Defense'
                  )}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={L('إغلاق', 'Fermer', 'Close')}
              className="w-10 h-10 shrink-0 rounded-full bg-white/10 hover:bg-white/20 active:scale-95 flex items-center justify-center text-white/80 transition touch-manipulation"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Tabs */}
          <div className="px-4 sm:px-5 py-2.5 flex flex-nowrap sm:flex-wrap overflow-x-auto no-scrollbar gap-1.5 border-b border-white/10 shrink-0">
            {(
              [
                { id: 'os_features', label: L('مزايا Android و iOS', 'Android & iOS', 'Android & iOS'), icon: Smartphone },
                { id: 'security', label: L('درع الأمان والخصوصية', 'Sécurité & PIN', 'Privacy & PIN'), icon: Shield },
                { id: 'crypto_backup', label: L('خزنة النسخ المشفّر', 'Backup AES-256', 'AES-256 Backup'), icon: KeyRound },
                { id: 'performance', label: L('الأداء السريع والذاكرة', 'Performance & Cache', 'Speed & Cache'), icon: Activity },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-full text-xs font-bold border active:scale-95 transition touch-manipulation ${
                    tab === item.id
                      ? 'bg-emerald-400/25 border-emerald-300/45 text-emerald-100'
                      : 'bg-white/5 border-white/15 text-white/75 hover:bg-white/15'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Body */}
          <div className="overflow-y-auto mobile-sheet-scroll min-h-0 px-4 sm:px-5 py-4 space-y-4 mobile-sheet-bottom-pad">
            {/* TAB 0: Modern Android 15/16 & iOS 18/26 Capabilities Hub */}
            {tab === 'os_features' && (
              <div className="space-y-4">
                {/* Detected OS Banner + Live Capabilities Matrix */}
                <div className="p-4 rounded-2xl bg-gradient-to-br from-sky-500/12 via-emerald-500/10 to-amber-500/10 border border-white/15 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-sky-400/20 border border-sky-300/40 flex items-center justify-center text-sky-200">
                        <Smartphone className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-extrabold text-white">
                          {osCaps?.osVersionLabel || L('جارٍ فحص قدرات النظام...', 'Détection du système...', 'Detecting OS...')}
                        </div>
                        <div className="text-[11px] text-white/65">
                          {L(
                            'دعم متكامل لأحدث مزايا Android 15/16 و iOS 18/26',
                            'Prise en charge complète Android 15/16 & iOS 18/26',
                            'Full support for Android 15/16 & iOS 18/26 APIs'
                          )}
                        </div>
                      </div>
                    </div>
                    {osCaps?.isNativeApp && (
                      <button
                        type="button"
                        onClick={() => openNativeSystemSettings()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-[11px] font-bold text-white/90 transition touch-manipulation"
                      >
                        <Settings2 className="w-3.5 h-3.5 text-amber-200" />
                        <span>{L('إعدادات النظام', 'Réglages OS', 'OS Settings')}</span>
                      </button>
                    )}
                  </div>

                  {/* Live Capabilities Chips */}
                  <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
                    <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-300/35 text-emerald-100">
                      {L('Edge-to-Edge زجاجي كامل', 'Edge-to-Edge natif', 'Edge-to-Edge UI')} ✓
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-amber-400/20 border border-amber-300/35 text-amber-100">
                      {L('تحكم شاشة القفل و Dynamic Island', 'Lock Screen & MediaSession', 'Lock Screen Media')} ✓
                    </span>
                    {osCaps?.supportsMaterialYouIcon && (
                      <span className="px-2.5 py-1 rounded-full bg-sky-400/20 border border-sky-300/35 text-sky-100">
                        Material You Icon ✓
                      </span>
                    )}
                    {osCaps?.supportsPredictiveBack && (
                      <span className="px-2.5 py-1 rounded-full bg-indigo-400/20 border border-indigo-300/35 text-indigo-100">
                        Predictive Back ✓
                      </span>
                    )}
                    {osCaps?.supportsPerAppLanguage && (
                      <span className="px-2.5 py-1 rounded-full bg-teal-400/20 border border-teal-300/35 text-teal-100">
                        Per-App Language ✓
                      </span>
                    )}
                    {osCaps?.supportsDisplayP3 && (
                      <span className="px-2.5 py-1 rounded-full bg-fuchsia-400/20 border border-fuchsia-300/35 text-fuchsia-100">
                        Display-P3 HDR ✓
                      </span>
                    )}
                    {osCaps?.isFoldableOrLargeScreen && (
                      <span className="px-2.5 py-1 rounded-full bg-emerald-400/20 border border-emerald-300/35 text-emerald-100">
                        Foldable / Large Screen ✓
                      </span>
                    )}
                  </div>
                </div>

                {/* 1. Android 16 Live Updates / iOS Dynamic Island Countdown */}
                <div className="p-4 rounded-2xl bg-white/5 border border-white/15 flex items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-amber-400/15 border border-amber-300/30 flex items-center justify-center text-amber-200 shrink-0 mt-0.5">
                      <BellRing className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white">
                        {L(
                          'التحديث الحي للصلاة (Android 16 Live Updates / Dynamic Island)',
                          'Suivi en direct (Android 16 Live Updates / Dynamic Island)',
                          'Live Prayer Countdown (Android 16 Live Updates / Dynamic Island)'
                        )}
                      </div>
                      <p className="text-[11px] text-white/65 leading-relaxed mt-0.5">
                        {L(
                          'إشعار عدّ تنازلي حي متجدد بشريط التقدم في شريط الحالة وشاشة القفل لمتابعة الصلاة القادمة دون فتح التطبيق.',
                          'Notification chronomètre en direct sur l’écran de verrouillage et la barre d’état.',
                          'Pinned ongoing prayer chronometer with live progress on Lock Screen & Status Bar.'
                        )}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={osConfig.liveUpdateEnabled}
                    onClick={() => {
                      const next = !osConfig.liveUpdateEnabled;
                      updateOS({ liveUpdateEnabled: next });
                      if (!next) stopOSLiveUpdates();
                      audioEngine.playCrystalDroplet(2, true);
                    }}
                    className={`px-3.5 py-2 min-h-[38px] rounded-xl text-xs font-bold border transition shrink-0 touch-manipulation ${
                      osConfig.liveUpdateEnabled
                        ? 'bg-emerald-500/30 border-emerald-300/50 text-emerald-100'
                        : 'bg-white/10 border-white/15 text-white/75'
                    }`}
                  >
                    {osConfig.liveUpdateEnabled ? L('مفعّل', 'Actif', 'ON') : L('تفعيل', 'Activer', 'OFF')}
                  </button>
                </div>

                {/* 2. Native Home Screen & Lock Screen Widgets (4x2 Royal + 2x1 Compact Capsule) */}
                <div className="p-4 rounded-2xl bg-white/5 border border-white/15 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div className="w-9 h-9 rounded-xl bg-emerald-400/15 border border-emerald-300/30 flex items-center justify-center text-emerald-200 shrink-0 mt-0.5">
                      <LayoutGrid className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white">
                        {L(
                          'ويدجتا المواقيت الزجاجية (4×2 الملكية + 2×1 كبسولة الأفق)',
                          'Widgets Verre Liquide (4×2 Royal + 2×1 Compact)',
                          'Liquid Glass Widgets (4×2 Dashboard + 2×1 Capsule)'
                        )}
                      </div>
                      <p className="text-[11px] text-white/65 leading-relaxed mt-0.5">
                        {L(
                          'لوحة 4×2 متكاملة بجدول الصلوات الخمس المُضاء واختصارات المصحف والقبلة + كبسولة 2×1 خرافية مدمجة بشريط الأفق الحي وبلاطة الإعدادات السريعة.',
                          'Tableau 4×2 complet des 5 prières illuminées + capsule 2×1 ultra-compacte avec barre d’horizon et Chronometer natif.',
                          'Full 4×2 5-prayer illuminated dashboard + sleek 2×1 horizon capsule with live hardware Chronometer & quick chips.'
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handlePinCompactWidget}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-amber-400/25 hover:bg-amber-400/35 border border-amber-300/45 text-xs font-bold text-amber-100 transition touch-manipulation"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{L('تثبيت كبسولة 2×1', 'Widget 2×1', 'Pin 2×1 Capsule')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handlePinWidget}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-300/40 text-xs font-bold text-emerald-100 transition touch-manipulation"
                    >
                      <LayoutGrid className="w-3.5 h-3.5" />
                      <span>{L('تثبيت لوحة 4×2', 'Widget 4×2', 'Pin 4×2 Board')}</span>
                    </button>
                  </div>
                </div>

                {/* 3. Hardware Biometric Unlock (Android BiometricPrompt / iOS Face ID & Touch ID) */}
                <div className="p-4 rounded-2xl bg-white/5 border border-white/15 flex items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-indigo-400/15 border border-indigo-300/30 flex items-center justify-center text-indigo-200 shrink-0 mt-0.5">
                      <Fingerprint className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white">
                        {L(
                          'فتح القفل بالبصمة / Face ID / Touch ID',
                          'Déverrouillage Empreinte / Face ID',
                          'Fingerprint / Face ID Biometric Unlock'
                        )}
                      </div>
                      <p className="text-[11px] text-white/65 leading-relaxed mt-0.5">
                        {L(
                          'يستخدم BiometricPrompt الأصلي على أندرويد وFace ID / WebAuthn على iOS لفتح درع الخصوصية بلمسة واحدة.',
                          'Utilise BiometricPrompt sur Android et Face ID / WebAuthn sur iOS.',
                          'Hardware BiometricPrompt on Android and Face ID / Touch ID on iOS.'
                        )}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={bioEnrolling}
                    onClick={() => void handleToggleBiometric()}
                    className={`px-3.5 py-2 min-h-[38px] rounded-xl text-xs font-bold border transition shrink-0 touch-manipulation disabled:opacity-50 ${
                      osConfig.biometricUnlockEnabled
                        ? 'bg-emerald-500/30 border-emerald-300/50 text-emerald-100'
                        : 'bg-white/10 border-white/15 text-white/75'
                    }`}
                  >
                    {bioEnrolling
                      ? '...'
                      : osConfig.biometricUnlockEnabled
                        ? L('مفعّل', 'Actif', 'ON')
                        : L('ربط البصمة', 'Activer', 'Enable')}
                  </button>
                </div>

                {/* 4. Circadian Dynamic Theme Bar, App Icon Badge & Screen Capture Alert */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-2xl bg-white/5 border border-white/15 flex items-center justify-between gap-2.5">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white flex items-center gap-1.5">
                        <Palette className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                        <span className="truncate">
                          {L('تناغم شريط النظام الحي', 'Barre système adaptative', 'Dynamic Theme Bar')}
                        </span>
                      </div>
                      <p className="text-[10px] text-white/60 mt-0.5">
                        {L(
                          'يتلوّن شريط iOS Safari وأندرويد مع ألوان وقت الصلاة.',
                          'Teinte la barre Safari iOS & Android selon la prière.',
                          'Matches iOS/Android chrome to live prayer sky.'
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => updateOS({ dynamicThemeColorEnabled: !osConfig.dynamicThemeColorEnabled })}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border shrink-0 ${
                        osConfig.dynamicThemeColorEnabled
                          ? 'bg-emerald-500/25 border-emerald-300/45 text-emerald-100'
                          : 'bg-white/10 border-white/15 text-white/65'
                      }`}
                    >
                      {osConfig.dynamicThemeColorEnabled ? 'ON' : 'OFF'}
                    </button>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-white/5 border border-white/15 flex flex-col justify-between gap-2.5">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white flex items-center gap-1.5">
                        <Shield className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                        <span className="truncate">
                          {L('تنبيه لقطة الشاشة وشارة الأيقونة', 'Alerte capture & Badge', 'Capture Alert & App Badge')}
                        </span>
                      </div>
                      <p className="text-[10px] text-white/60 mt-0.5">
                        {L(
                          'تحكّم مستقل بكشف لقطة الشاشة (Android 14–16) وشارة الصلوات (PWA).',
                          'Contrôle séparé pour la détection de capture et le badge d’icône.',
                          'Independent toggles for Screenshot Alert & App Icon Badge.'
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() =>
                          updateOS({ screenCaptureAlertEnabled: !osConfig.screenCaptureAlertEnabled })
                        }
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border ${
                          osConfig.screenCaptureAlertEnabled
                            ? 'bg-emerald-500/25 border-emerald-300/45 text-emerald-100'
                            : 'bg-white/10 border-white/15 text-white/65'
                        }`}
                      >
                        {L('لقطة الشاشة', 'Capture', 'Capture')}: {osConfig.screenCaptureAlertEnabled ? 'ON' : 'OFF'}
                      </button>
                      <button
                        type="button"
                        onClick={() => updateOS({ appBadgeEnabled: !osConfig.appBadgeEnabled })}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border ${
                          osConfig.appBadgeEnabled
                            ? 'bg-emerald-500/25 border-emerald-300/45 text-emerald-100'
                            : 'bg-white/10 border-white/15 text-white/65'
                        }`}
                      >
                        {L('شارة الأيقونة', 'Badge', 'Badge')}: {osConfig.appBadgeEnabled ? 'ON' : 'OFF'}
                      </button>
                    </div>
                  </div>
                </div>

                {/* iOS 18 / 26 Native Companion Ready Note */}
                <div className="p-3.5 rounded-2xl bg-black/25 border border-white/10 text-[11px] text-white/75 leading-relaxed space-y-1">
                  <div className="font-bold text-amber-200 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>
                      {L(
                        'جاهزية كاملة لـ iOS 18 / 26 (Dynamic Island · Control Center · Siri App Intents)',
                        'Prêt pour iOS 18 / 26 (Dynamic Island · Centre de contrôle · Siri Intents)',
                        'iOS 18 / 26 Ready (Dynamic Island · Control Center · Siri App Intents)'
                      )}
                    </span>
                  </div>
                  <p className="text-white/65">
                    {L(
                      'على iPhone/iPad: أضف مِشكاة للشاشة الرئيسية من Safari (مشاركة ← إضافة إلى الشاشة الرئيسية) لتجربة كاملة بملء الشاشة، Face ID، أزرار شاشة القفل، وDisplay-P3. وحزمة Swift 6 الأصلية جاهزة داخل مجلد ios-native لبناء Dynamic Island وControl Center وSiri عبر Xcode.',
                      'Sur iPhone/iPad : ajoutez Mishkah à l’écran d’accueil depuis Safari pour Face ID, plein écran et Lock Screen. Les extensions natives Swift 6 (Dynamic Island, Control Center, Siri) sont incluses dans ios-native/.',
                      'On iPhone/iPad: Add to Home Screen in Safari for full-screen Liquid Glass, Face ID, Lock Screen Media & Display-P3. Native Swift 6 Dynamic Island, Control Center & Siri extensions are bundled in ios-native/ for Xcode.'
                    )}
                  </p>
                  {onOpenIOSSafariStudio && (
                    <div className="pt-1.5">
                      <button
                        type="button"
                        onClick={onOpenIOSSafariStudio}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/45 text-xs font-bold text-amber-100 transition touch-manipulation"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>
                          {L(
                            'فتح استوديو iOS و Safari المتكامل',
                            'Ouvrir le Studio iOS & Safari',
                            'Open iOS & Safari Companion Studio'
                          )}
                        </span>
                      </button>
                    </div>
                  )}
                </div>

                {osStatusMsg && (
                  <p className="text-xs font-semibold text-emerald-200 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{osStatusMsg}</span>
                  </p>
                )}
              </div>
            )}

            {tab === 'security' && (() => {
              const posture = computeSecurityPosture(securityConfig, {
                biometricEnabled: Boolean(osConfig?.biometricUnlockEnabled),
                chainValid: auditChainStatus.valid,
                hasSealedApiKey: hasSealedKey,
                isNativeAndroid: Boolean(isNative && osCaps?.platform === 'android'),
              });
              return (
              <>
                {/* Dynamic Security Posture Score Card */}
                {!isDecoySession && (
                  <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-950/60 via-slate-900/75 to-sky-950/50 border border-emerald-300/35 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="w-11 h-11 rounded-2xl bg-emerald-400/20 border border-emerald-300/45 flex flex-col items-center justify-center shrink-0">
                          <span className="font-mono text-sm font-black text-emerald-100" dir="ltr">
                            {posture.grade}
                          </span>
                        </div>
                        <div>
                          <div className="text-xs sm:text-sm font-extrabold text-white">
                            {L('مؤشر الجاهزية الأمنية', 'Indice de Sécurité Avancée', 'Advanced Security Posture')}
                          </div>
                          <div className="text-[11px] text-white/75">
                            {L(
                              `التقييم الحي: ${formatLocalizedNumber(posture.score, locale)}٪ حماية متكاملة`,
                              `Score en direct : ${posture.score}% de protection`,
                              `Live Hardening Score: ${posture.score}% protected`
                            )}
                          </div>
                        </div>
                      </div>
                      <span
                        dir="ltr"
                        className="px-3 py-1 rounded-full bg-emerald-400/20 border border-emerald-300/45 font-mono text-xs font-extrabold text-emerald-100"
                      >
                        {posture.score}/100
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-black/40 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          posture.score >= 85
                            ? 'bg-gradient-to-r from-emerald-400 to-amber-300'
                            : posture.score >= 60
                              ? 'bg-amber-400'
                              : 'bg-rose-400'
                        }`}
                        style={{ width: `${posture.score}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Active Hardening Status Strip */}
                <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-300/30 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-100">
                    <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                    <span>
                      {L(
                        'طبقات الحماية المدمجة نشطة على مستوى النظام والتطبيق',
                        'Défense en profondeur active au niveau OS & Application',
                        'Defense-in-Depth Hardening Active'
                      )}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
                    {[
                      `Mishkah v${APP_VERSION} Security Core`,
                      'AES-256-GCM',
                      'PBKDF2-SHA256',
                      'SHA-256 Audit Chain',
                      'COOP/CORP + CSP',
                      'Zero-Trackers',
                      'Prototype-Guard',
                    ].map((badge) => (
                      <span
                        key={badge}
                        className="px-2 py-0.5 rounded-full bg-emerald-400/15 border border-emerald-300/30 text-emerald-100"
                      >
                        ✓ {badge}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Privacy Blur & Android FLAG_SECURE Toggles */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      audioEngine.playCrystalDroplet(2, true);
                      onUpdateSecurityConfig({
                        ...securityConfig,
                        privacyBlurSensitive: !securityConfig.privacyBlurSensitive,
                      });
                    }}
                    className={`p-3.5 rounded-2xl border text-start transition flex items-start justify-between gap-2.5 touch-manipulation ${
                      securityConfig.privacyBlurSensitive
                        ? 'bg-amber-400/20 border-amber-300/45 text-white'
                        : 'bg-white/5 border-white/15 text-white/80 hover:bg-white/10'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="text-xs font-bold flex items-center gap-1.5">
                        <EyeOff className="w-3.5 h-3.5 text-amber-300" />
                        <span>{L('تمويه البيانات الحساسة', 'Masquer données sensibles', 'Privacy Blur Shield')}</span>
                      </div>
                      <p className="text-[11px] opacity-75 leading-relaxed">
                        {L(
                          'إخفاء مبالغ الزكاة والمدخرات وخواطر دفتر المناجاة الشخصية بصرياً عند التصفح أمام الآخرين.',
                          'Floute vos montants de Zakat et notes personnelles en public.',
                          'Visually blurs Zakat wealth amounts & personal Dua notes in public.'
                        )}
                      </p>
                    </div>
                    <span
                      dir="ltr"
                      className={`w-9 h-5 rounded-full p-0.5 shrink-0 mt-0.5 transition flex items-center ${
                        securityConfig.privacyBlurSensitive
                          ? 'bg-amber-400 justify-end'
                          : 'bg-white/20 justify-start'
                      }`}
                    >
                      <span className="w-4 h-4 rounded-full bg-white shadow" />
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const nextVal = !securityConfig.androidFlagSecure;
                      applyAndroidScreenSecurity(nextVal);
                      audioEngine.playCrystalDroplet(3, true);
                      onUpdateSecurityConfig({
                        ...securityConfig,
                        androidFlagSecure: nextVal,
                      });
                    }}
                    className={`p-3.5 rounded-2xl border text-start transition flex items-start justify-between gap-2.5 touch-manipulation ${
                      securityConfig.androidFlagSecure
                        ? 'bg-emerald-500/20 border-emerald-300/45 text-white'
                        : 'bg-white/5 border-white/15 text-white/80 hover:bg-white/10'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="text-xs font-bold flex items-center gap-1.5">
                        <Shield className="w-3.5 h-3.5 text-emerald-300" />
                        <span>{L('منع لقطات الشاشة (Android)', 'Anti-Capture (Android)', 'Anti-Screenshot Shield')}</span>
                      </div>
                      <p className="text-[11px] opacity-75 leading-relaxed">
                        {isNative
                          ? L(
                              'يفعّل Android FLAG_SECURE لمنع تصوير الشاشة وإخفاء المعاينة في التطبيقات الحديثة.',
                              'Active Android FLAG_SECURE contre les captures et aperçus récents.',
                              'Activates native Android FLAG_SECURE blocking captures & recent previews.'
                            )
                          : L(
                              'جاهز ويعمل تلقائياً عند تشغيل تطبيق Android APK (FLAG_SECURE).',
                              'S’active nativement dans l’application Android APK (FLAG_SECURE).',
                              'Activates natively inside the Android APK build (FLAG_SECURE).'
                            )}
                      </p>
                    </div>
                    <span
                      dir="ltr"
                      className={`w-9 h-5 rounded-full p-0.5 shrink-0 mt-0.5 transition flex items-center ${
                        securityConfig.androidFlagSecure
                          ? 'bg-emerald-400 justify-end'
                          : 'bg-white/20 justify-start'
                      }`}
                    >
                      <span className="w-4 h-4 rounded-full bg-white shadow" />
                    </span>
                  </button>
                </div>

                {/* Salted PBKDF2 PIN Lock Section */}
                <form
                  onSubmit={handleSavePin}
                  className="p-4 rounded-2xl bg-white/5 border border-white/15 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Lock className="w-4 h-4 text-amber-300" />
                      <div>
                        <div className="text-xs font-bold text-white">
                          {L('قفل التطبيق برمز سري مشفّر (PIN)', 'Verrouillage par code PIN chiffré', 'Salted PBKDF2 App PIN Lock')}
                        </div>
                        <div className="text-[11px] text-white/60">
                          {securityConfig.pinEnabled
                            ? L('القفل مفعّل — الرمز محفوظ كبصمة مشفّرة فقط', 'PIN actif (jamais stocké en clair)', 'Active — stored strictly as salted cryptographic hash')
                            : L('احمِ عبادتك ودفترك وحسابات الزكاة برمز ٤–٦ أرقام', 'Protégez vos données avec un code de 4–6 chiffres', 'Protect journal, Qada & Zakat with a 4–6 digit PIN')}
                        </div>
                      </div>
                    </div>

                    {securityConfig.pinEnabled && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onLockNow();
                          }}
                          className="px-3 py-1.5 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-[11px] font-bold text-amber-100 transition"
                        >
                          {L('اقفل الآن', 'Verrouiller', 'Lock Now')}
                        </button>
                        <button
                          type="button"
                          disabled={savingPin}
                          onClick={() => void handleDisablePin()}
                          className="px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 disabled:opacity-45 border border-rose-300/35 text-[11px] font-bold text-rose-100 transition"
                        >
                          {L('إلغاء القفل', 'Désactiver', 'Disable')}
                        </button>
                      </div>
                    )}
                  </div>

                  {securityConfig.pinEnabled && (
                    <input
                      type="password"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={6}
                      value={currentPin}
                      onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder={L(
                        'الرمز السري الحالي (مطلوب للتعديل أو الإلغاء)',
                        'Code PIN actuel (requis pour modifier/désactiver)',
                        'Current PIN (required to update or disable)'
                      )}
                      className="w-full rounded-xl bg-slate-900/80 border border-amber-300/35 px-3 py-2.5 text-xs font-mono text-white placeholder:text-white/45 focus:outline-none focus:border-amber-300"
                    />
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="password"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={6}
                      value={newPin}
                      onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder={L('رمز جديد (٤ إلى ٦ أرقام)', 'Nouveau PIN (4–6 chiffres)', 'New PIN (4–6 digits)')}
                      className="w-full rounded-xl bg-slate-900/80 border border-white/15 px-3 py-2.5 text-xs font-mono text-white placeholder:text-white/40 focus:outline-none focus:border-emerald-300"
                    />
                    <input
                      type="password"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={6}
                      value={confirmPin}
                      onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder={L('تأكيد الرمز السري', 'Confirmer le PIN', 'Confirm PIN')}
                      className="w-full rounded-xl bg-slate-900/80 border border-white/15 px-3 py-2.5 text-xs font-mono text-white placeholder:text-white/40 focus:outline-none focus:border-emerald-300"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-2 text-xs text-white/75">
                      <span>{L('القفل التلقائي:', 'Verrouillage auto : ', 'Auto-lock:')}</span>
                      <select
                        value={securityConfig.autoLockMinutes}
                        onChange={(e) =>
                          onUpdateSecurityConfig({
                            ...securityConfig,
                            autoLockMinutes: Number(e.target.value) as MishkahSecurityConfig['autoLockMinutes'],
                          })
                        }
                        className="rounded-xl bg-slate-900/85 border border-white/20 px-2.5 py-1.5 text-xs text-white"
                      >
                        <option value={0}>{L('فوراً عند الخروج', 'Immédiat', 'Immediate on Hide')}</option>
                        <option value={1}>{L('بعد دقيقة', '1 min', 'After 1 min')}</option>
                        <option value={5}>{L('بعد ٥ دقائق', '5 min', 'After 5 min')}</option>
                        <option value={15}>{L('بعد ١٥ دقيقة', '15 min', 'After 15 min')}</option>
                        <option value={-1}>{L('عند الإقلاع فقط', 'Au démarrage', 'On Launch Only')}</option>
                      </select>
                    </label>

                    <button
                      type="submit"
                      disabled={savingPin || newPin.length < 4}
                      className="px-4 py-2 min-h-[40px] rounded-xl bg-emerald-500/25 hover:bg-emerald-500/35 disabled:opacity-45 border border-emerald-300/45 text-xs font-bold text-emerald-50 transition touch-manipulation"
                    >
                      {securityConfig.pinEnabled
                        ? L('تحديث الرمز السري', 'Mettre à jour le PIN', 'Update PIN')
                        : L('تفعيل القفل المشفّر', 'Activer le PIN', 'Enable PIN Lock')}
                    </button>
                  </div>

                  {pinMsg && <p className="text-xs text-emerald-200">{pinMsg}</p>}

                  {/* Advanced Auto-Lock Timing, Window-Blur Veil, Wipe Threshold & Clipboard Auto-Wipe */}
                  <div className="pt-3 border-t border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <label className="flex flex-col gap-1">
                      <span className="text-[11px] font-semibold text-white/80">
                        {L('قفل الخمول داخل التطبيق:', 'Verrouillage d’inactivité :', 'Foreground Idle Lock:')}
                      </span>
                      <select
                        value={securityConfig.foregroundIdleMinutes}
                        onChange={(e) =>
                          onUpdateSecurityConfig({
                            ...securityConfig,
                            foregroundIdleMinutes: Number(e.target.value) as MishkahSecurityConfig['foregroundIdleMinutes'],
                          })
                        }
                        className="rounded-xl bg-slate-900/90 border border-white/20 px-2.5 py-2 text-xs text-white"
                      >
                        <option value={0}>{L('معطّل', 'Désactivé', 'Disabled')}</option>
                        <option value={1}>{L('بعد دقيقة سكون', '1 min d’inactivité', 'After 1m idle')}</option>
                        <option value={3}>{L('بعد ٣ دقائق', '3 min d’inactivité', 'After 3m idle')}</option>
                        <option value={5}>{L('بعد ٥ دقائق (موصى به)', '5 min (recommandé)', 'After 5m (recommended)')}</option>
                        <option value={15}>{L('بعد ١٥ دقيقة', '15 min', 'After 15m')}</option>
                      </select>
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="text-[11px] font-semibold text-white/80">
                        {L('مسح الحافظة التلقائي:', 'Effacement auto presse-papiers :', 'Clipboard Auto-Wipe:')}
                      </span>
                      <select
                        value={securityConfig.clipboardAutoClearSec}
                        onChange={(e) =>
                          onUpdateSecurityConfig({
                            ...securityConfig,
                            clipboardAutoClearSec: Number(e.target.value) as MishkahSecurityConfig['clipboardAutoClearSec'],
                          })
                        }
                        className="rounded-xl bg-slate-900/90 border border-white/20 px-2.5 py-2 text-xs text-white"
                      >
                        <option value={0}>{L('معطّل', 'Désactivé', 'Disabled')}</option>
                        <option value={15}>{L('بعد ١٥ ثانية', '15 secondes', 'After 15s')}</option>
                        <option value={30}>{L('بعد ٣٠ ثانية (موصى به)', '30s (recommandé)', 'After 30s (recommended)')}</option>
                        <option value={60}>{L('بعد ٦٠ ثانية', '60 secondes', 'After 60s')}</option>
                      </select>
                    </label>

                    {!isDecoySession && (
                      <label className="flex flex-col gap-1">
                        <span className="text-[11px] font-semibold text-amber-200 flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3 shrink-0" />
                          <span>{L('المسح التلقائي عند الاختراق:', 'Effacement anti-intrusion :', 'Auto-Wipe on Brute Force:')}</span>
                        </span>
                        <select
                          value={securityConfig.wipeAfterMaxAttempts}
                          onChange={async (e) => {
                            const nextVal = Number(e.target.value) as MishkahSecurityConfig['wipeAfterMaxAttempts'];
                            const verified = await verifyCurrentPinIfEnabled();
                            if (!verified) return;
                            onUpdateSecurityConfig({
                              ...securityConfig,
                              wipeAfterMaxAttempts: nextVal,
                            });
                          }}
                          className="rounded-xl bg-slate-900/90 border border-amber-300/30 px-2.5 py-2 text-xs text-white"
                        >
                          <option value={0}>{L('معطّل (تجميد فقط)', 'Désactivé (blocage seul)', 'Disabled (Lockout only)')}</option>
                          <option value={5}>{L('مسح البيانات بعد ٥ أخطاء', 'Effacer après 5 échecs', 'Wipe after 5 failures')}</option>
                          <option value={8}>{L('مسح البيانات بعد ٨ أخطاء', 'Effacer après 8 échecs', 'Wipe after 8 failures')}</option>
                          <option value={10}>{L('مسح البيانات بعد ١٠ أخطاء', 'Effacer après 10 échecs', 'Wipe after 10 failures')}</option>
                        </select>
                      </label>
                    )}

                    <div className="flex items-end">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSecurityConfig({
                            ...securityConfig,
                            blurOnWindowBlur: !securityConfig.blurOnWindowBlur,
                          })
                        }
                        className={`w-full px-3 py-2 min-h-[38px] rounded-xl border text-xs font-bold flex items-center justify-between gap-2 transition ${
                          securityConfig.blurOnWindowBlur
                            ? 'bg-sky-500/20 border-sky-300/45 text-sky-100'
                            : 'bg-white/5 border-white/15 text-white/80 hover:bg-white/10'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <Eye className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                          <span>{L('ستار الخصوصية الفوري للنافذة', 'Voile auto perte focus', 'Window-Blur Veil')}</span>
                        </span>
                        <span className="font-mono text-[10px]">
                          {securityConfig.blurOnWindowBlur ? 'ON' : 'OFF'}
                        </span>
                      </button>
                    </div>
                  </div>
                </form>

                {/* Duress / Decoy PIN & Sealed AES-256 API Key Vault (Hidden cleanly in Decoy Mode!) */}
                {!isDecoySession && (
                  <>
                    <div className="p-4 rounded-2xl bg-violet-500/10 border border-violet-300/30 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <ShieldAlert className="w-4 h-4 text-violet-300 shrink-0" />
                          <div>
                            <div className="text-xs font-bold text-white">
                              {L('رمز الطوارئ التمويهي (Duress / Decoy PIN)', 'Code PIN de contrainte (Mode Leurre)', 'Duress Decoy Sanctuary PIN')}
                            </div>
                            <div className="text-[11px] text-white/70">
                              {L(
                                'رمز ثانوي يفتح التطبيق بواجهة عامة نظيفة تُخفي دفترك الخاص وأرصدة الزكاة ومفاتيحك دون إثارة أي انتباه.',
                                'Un code secondaire ouvre une session propre masquant vos notes privées, Zakat et secrets.',
                                'Secondary PIN unlocks a clean sanctuary concealing personal notes, Zakat wealth & secrets.'
                              )}
                            </div>
                          </div>
                        </div>
                        {securityConfig.decoyModeEnabled && (
                          <button
                            type="button"
                            onClick={async () => {
                              const verified = await verifyCurrentPinIfEnabled();
                              if (!verified) {
                                setDecoyPinMsg(
                                  L(
                                    'أدخل الرمز السري الحالي أولاً لتعطيل رمز التمويه.',
                                    'Saisissez votre PIN actuel pour désactiver le mode leurre.',
                                    'Enter your current PIN first to disable Duress PIN.'
                                  )
                                );
                                return;
                              }
                              onUpdateSecurityConfig({
                                ...securityConfig,
                                decoyModeEnabled: false,
                                decoyPinSaltB64: null,
                                decoyPinHashB64: null,
                              });
                            }}
                            className="px-2.5 py-1 rounded-full bg-rose-500/20 border border-rose-300/35 text-[10px] font-bold text-rose-100 shrink-0"
                          >
                            {L('تعطيل', 'Désactiver', 'Disable')}
                          </button>
                        )}
                      </div>

                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="password"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          maxLength={6}
                          value={decoyPinInput}
                          onChange={(e) => setDecoyPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder={L('رمز طوارئ مختلف (٤–٦ أرقام)', 'PIN factice (4–6 chiffres)', 'Separate duress PIN (4–6 digits)')}
                          className="flex-1 rounded-xl bg-slate-900/85 border border-white/20 px-3 py-2 text-xs font-mono text-white placeholder:text-white/45 focus:outline-none focus:border-violet-300"
                        />
                        <button
                          type="button"
                          onClick={() => void handleSaveDecoyPin()}
                          className="px-4 py-2 min-h-[40px] rounded-xl bg-violet-500/30 hover:bg-violet-500/40 border border-violet-300/45 text-xs font-bold text-violet-50 transition"
                        >
                          {securityConfig.decoyModeEnabled
                            ? L('تحديث رمز الطوارئ', 'Mettre à jour', 'Update Duress PIN')
                            : L('تفعيل وضع التمويه', 'Activer mode leurre', 'Arm Duress PIN')}
                        </button>
                      </div>
                      {decoyPinMsg && <p className="text-xs text-violet-100">{decoyPinMsg}</p>}
                    </div>

                    {/* AES-256-GCM Sealed API Key Vault */}
                    <div className="p-4 rounded-2xl bg-white/5 border border-white/15 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <FileKey2 className="w-4 h-4 text-amber-300 shrink-0" />
                          <div>
                            <div className="text-xs font-bold text-white">
                              {L('خزنة مفتاح Gemini API المشفّر (AES-256-GCM)', 'Coffre Clé API Gemini (AES-256-GCM)', 'AES-256-GCM Sealed Gemini Key Vault')}
                            </div>
                            <div className="text-[11px] text-white/70">
                              {hasSealedKey
                                ? L('مفتاحك الخاص محفوظ ومشفّر بتغليف AES-256-GCM داخل IndexedDB ✓', 'Clé chiffrée en AES-256-GCM dans IndexedDB ✓', 'Custom key sealed with AES-256-GCM inside IndexedDB ✓')
                                : L('يُشفَّر مفتاحك قبل الحفظ بدلاً من بقائه مكشوفاً في التخزين العادي.', 'Chiffre votre clé localement au repos sans stockage en clair.', 'Encrypts your custom Gemini key at rest instead of plaintext storage.')}
                            </div>
                          </div>
                        </div>
                        {hasSealedKey && (
                          <button
                            type="button"
                            onClick={async () => {
                              const verified = await verifyCurrentPinIfEnabled();
                              if (!verified) return;
                              if (
                                !window.confirm(
                                  L(
                                    'هل تريد مسح مفتاح Gemini API المشفّر؟',
                                    'Effacer la clé API Gemini chiffrée ?',
                                    'Wipe the sealed Gemini API key?'
                                  )
                                )
                              ) {
                                return;
                              }
                              await setCustomGeminiApiKeyEncrypted('');
                              setHasSealedKey(false);
                              setSealedKeyMsg(L('تم مسح المفتاح المشفّر ✓', 'Clé effacée ✓', 'Sealed key wiped ✓'));
                              void refreshAuditChain();
                            }}
                            className="px-2.5 py-1 rounded-full bg-rose-500/20 border border-rose-300/35 text-[10px] font-bold text-rose-100"
                          >
                            {L('مسح المفتاح', 'Effacer', 'Wipe Key')}
                          </button>
                        )}
                      </div>

                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="password"
                          value={sealedKeyInput}
                          onChange={(e) => setSealedKeyInput(e.target.value)}
                          placeholder="AIza..."
                          dir="ltr"
                          className="flex-1 rounded-xl bg-slate-900/85 border border-white/20 px-3 py-2 text-xs font-mono text-white placeholder:text-white/40 focus:outline-none focus:border-amber-300"
                        />
                        <button
                          type="button"
                          disabled={sealedKeyInput.trim().length < 12}
                          onClick={() => {
                            const val = sealedKeyInput.trim();
                            void setCustomGeminiApiKeyEncrypted(val).then(() => {
                              setSealedKeyInput('');
                              setHasSealedKey(true);
                              setSealedKeyMsg(
                                L(
                                  'تم تشفير المفتاح وحفظه بخوارزمية AES-256-GCM ✓',
                                  'Clé scellée en AES-256-GCM ✓',
                                  'Key sealed with AES-256-GCM ✓'
                                )
                              );
                              void refreshAuditChain();
                            });
                          }}
                          className="px-4 py-2 min-h-[40px] rounded-xl bg-amber-400/25 hover:bg-amber-400/35 disabled:opacity-45 border border-amber-300/45 text-xs font-bold text-amber-50 transition"
                        >
                          {L('تشفير وحفظ', 'Sceller la clé', 'Seal Key')}
                        </button>
                      </div>
                      {sealedKeyMsg && <p className="text-xs text-emerald-200">{sealedKeyMsg}</p>}
                    </div>

                    {/* Tamper-Evident SHA-256 Audit Log Chain */}
                    <div className="p-4 rounded-2xl bg-black/30 border border-white/15 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <History className="w-4 h-4 text-emerald-300 shrink-0" />
                          <div>
                            <div className="text-xs font-bold text-white flex items-center gap-1.5">
                              <span>{L('سجل التدقيق الأمني المتسلسل (SHA-256 Chain)', 'Journal d’audit cryptographique SHA-256', 'SHA-256 Hash-Chained Audit Log')}</span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[9px] font-mono border ${
                                  auditChainStatus.valid
                                    ? 'bg-emerald-500/20 border-emerald-300/40 text-emerald-100'
                                    : 'bg-rose-500/25 border-rose-300/50 text-rose-100'
                                }`}
                              >
                                {auditChainStatus.valid
                                  ? L('سلسلة سليمة ✓', 'Chaîne intacte ✓', 'Chain Valid ✓')
                                  : L('تحذير: كسر بالسلسلة!', 'Chaîne altérée !', 'Tamper Alert!')}
                              </span>
                            </div>
                            <div className="text-[10.5px] text-white/65">
                              {L(
                                'كل حدث أمني مرتبط تشفيرياً بسابقه لاكتشاف أي تلاعب بالسجل.',
                                'Chaque événement est chaîné cryptographiquement au précédent.',
                                'Each security event links cryptographically to detect log tampering.'
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void refreshAuditChain()}
                            className="px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-[10px] font-bold text-white"
                          >
                            <ClipboardCheck className="w-3 h-3 inline me-1" />
                            {L('فحص السلامة', 'Vérifier', 'Verify')}
                          </button>
                          {auditEntries.length > 0 && (
                            <button
                              type="button"
                              onClick={async () => {
                                const verified = await verifyCurrentPinIfEnabled();
                                if (!verified) return;
                                if (
                                  !window.confirm(
                                    L(
                                      'هل تريد تصفير سجل التدقيق الأمني بالكامل؟',
                                      'Réinitialiser tout le journal d’audit ?',
                                      'Reset the entire security audit log?'
                                    )
                                  )
                                ) {
                                  return;
                                }
                                await clearSecurityAuditLog();
                                void refreshAuditChain();
                              }}
                              className="px-2.5 py-1 rounded-full bg-rose-500/20 hover:bg-rose-500/30 border border-rose-300/35 text-[10px] font-bold text-rose-100"
                            >
                              {L('تصفير السجل', 'Réinitialiser', 'Reset Log')}
                            </button>
                          )}
                        </div>
                      </div>

                      {auditEntries.length === 0 ? (
                        <p className="text-[11px] text-white/60">
                          {L('لا توجد أحداث مسجّلة بعد — تُوثَّق عمليات القفل والتشفير تلقائياً هنا.', 'Aucun événement enregistré.', 'No security events logged yet.')}
                        </p>
                      ) : (
                        <div className="max-h-44 overflow-y-auto space-y-1.5 pe-1">
                          {auditEntries.slice(0, 20).map((entry) => (
                            <div
                              key={entry.id}
                              className="p-2 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-between gap-2 text-[10.5px]"
                            >
                              <div className="min-w-0">
                                <div className="font-mono font-bold text-amber-200">{entry.action}</div>
                                <div className="text-white/75 truncate">{entry.detail || '--'}</div>
                              </div>
                              <div className="text-end shrink-0 font-mono text-[9.5px] text-white/60" dir="ltr">
                                <div>{new Date(entry.ts).toLocaleTimeString()}</div>
                                <div className="text-emerald-300/80">#{entry.entryHash.slice(0, 10)}</div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                )}

                {/* Privacy & Permissions Transparency Disclosure */}
                <div className="p-3.5 rounded-2xl bg-black/25 border border-white/10 text-[11px] text-white/75 leading-relaxed space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-bold text-emerald-200 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {L(
                          'ميثاق الخصوصية وشفافية الصلاحيات (محلي 100% بلا تتبع)',
                          'Charte de confidentialité & transparence des permissions',
                          'Privacy Charter & Permissions Transparency (Zero-Tracking)'
                        )}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setShowFullPrivacy((v) => !v)}
                        className="px-2.5 py-1 rounded-full bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-300/35 text-[10px] font-bold text-emerald-100 transition"
                      >
                        {showFullPrivacy
                          ? L('إخفاء التفاصيل', 'Masquer', 'Hide')
                          : L('سياسة الخصوصية الكاملة', 'Politique complète', 'Full Privacy Policy')}
                      </button>
                      {!isNative && (
                        <a
                          href="/privacy"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-[10px] font-bold text-white/85 transition"
                        >
                          {L('صفحة الويب ↗', 'Page web ↗', 'Web Page ↗')}
                        </a>
                      )}
                    </div>
                  </div>
                  <p>
                    {L(
                      'تُحفظ عباداتك وملاحظاتك وحسابات الزكاة محلياً على جهازك فقط. تُستخدم الكاميرا محلياً داخل الجهاز لبوصلة القبلة الواقعية دون تسجيل أو رفع أي صور، وتُقرَّب إحداثيات الموقع عند جلب اسم المدينة لحماية خصوصية عنوانك الدقيق.',
                      'Vos journaux, prières et calculs de Zakat restent stockés localement sur votre appareil. La caméra sert uniquement en local pour la boussole Qibla AR, et la position GPS est arrondie pour protéger votre adresse exacte.',
                      'Your worship logs, journal, and Zakat data remain strictly on your device. Camera frames stay local for AR Qibla alignment, and GPS coordinates are coarsened before city lookup.'
                    )}
                  </p>
                  {showFullPrivacy && (
                    <div className="pt-2 border-t border-white/10 space-y-2.5 text-[11px] text-white/80">
                      {getPrivacyPolicy(locale).sections.map((sec) => (
                        <div key={sec.id} className="space-y-1">
                          <div className="font-bold text-amber-200">{sec.title}</div>
                          <p className="text-white/75">{sec.body}</p>
                          {sec.bullets && (
                            <ul className="list-disc ps-4 space-y-1 text-white/70">
                              {sec.bullets.map((b, i) => (
                                <li key={i}>{b}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                </>
              );
            })()}

            {tab === 'crypto_backup' && (
              <div className="space-y-4">
                {/* AES-256-GCM Encrypted Export */}
                <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-300/30 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-100">
                    <KeyRound className="w-4 h-4 text-emerald-300" />
                    <span>
                      {L(
                        'تصدير نسخة احتياطية مشفّرة عسكرياً (AES-256-GCM + PBKDF2 250K)',
                        'Export chiffré de bout en bout (AES-256-GCM + PBKDF2 250K)',
                        'Zero-Knowledge Encrypted Backup (AES-256-GCM + PBKDF2 250K)'
                      )}
                    </span>
                  </div>
                  <p className="text-[11px] text-white/75 leading-relaxed">
                    {L(
                      'تُشفَّر بياناتك (الختمة، دفتر المناجاة، المحفوظات، الزكاة، سجل الصلوات، القضاء، والتنبيهات) محلياً على جهازك قبل خروجها — لا يمكن لأحد قراءتها بدون كلمة مرورك.',
                      'Vos données sont chiffrées localement sur votre appareil avant export — illisibles sans votre mot de passe.',
                      'Your Khatmah, journal, bookmarks, Zakat, prayer logs & alerts are authenticated-encrypted on-device before export.'
                    )}
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="password"
                      value={backupPassphrase}
                      onChange={(e) => setBackupPassphrase(e.target.value)}
                      placeholder={L('كلمة مرور التشفير (٦+ أحرف)...', 'Mot de passe (6+ caractères)...', 'Encryption passphrase (6+ chars)...')}
                      className="flex-1 rounded-xl bg-slate-900/85 border border-white/20 px-3 py-2.5 text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-emerald-300"
                    />
                    <button
                      type="button"
                      disabled={cryptoBusy}
                      onClick={() => void handleExportEncryptedBackup()}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-xl bg-emerald-500/30 hover:bg-emerald-500/40 disabled:opacity-50 border border-emerald-300/45 text-xs font-bold text-emerald-50 transition touch-manipulation"
                    >
                      <Download className="w-4 h-4" />
                      <span>{L('تشفير وتصدير الآن', 'Chiffrer & Exporter', 'Encrypt & Export')}</span>
                    </button>
                  </div>
                </div>

                {/* Encrypted or Legacy Restore */}
                <div className="p-4 rounded-2xl bg-white/5 border border-white/15 space-y-3">
                  <div className="text-xs font-bold text-white flex items-center gap-2">
                    <Upload className="w-4 h-4 text-amber-300" />
                    <span>
                      {L(
                        'استعادة آمنة من ملف مشفّر (.enc.json) أو نسخة قياسية',
                        'Restauration sécurisée (.enc.json ou JSON standard)',
                        'Verified Restore (.mishkah.enc.json or Legacy JSON)'
                      )}
                    </span>
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json,.json"
                    className="hidden"
                    onChange={(e) => {
                      void handleSelectRestoreFile(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold text-white transition touch-manipulation"
                  >
                    <Upload className="w-4 h-4" />
                    <span>{L('اختيار ملف النسخة الاحتياطية', 'Sélectionner un fichier', 'Choose Backup File')}</span>
                  </button>

                  {pendingEncryptedRaw && (
                    <div className="p-3 rounded-xl bg-amber-400/10 border border-amber-300/35 space-y-2">
                      <div className="text-xs font-bold text-amber-100">
                        {L('أدخل كلمة المرور لفك تشفير الملف:', 'Mot de passe de déchiffrement :', 'Enter passphrase to decrypt vault:')}
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="password"
                          value={restorePassphrase}
                          onChange={(e) => setRestorePassphrase(e.target.value)}
                          placeholder="••••••••"
                          className="flex-1 rounded-xl bg-slate-900/85 border border-white/20 px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-300"
                        />
                        <button
                          type="button"
                          disabled={cryptoBusy || !restorePassphrase.trim()}
                          onClick={() => void handleDecryptAndRestore()}
                          className="px-4 py-2 min-h-[42px] rounded-xl bg-amber-400/25 hover:bg-amber-400/35 border border-amber-300/45 text-xs font-bold text-amber-50 transition touch-manipulation"
                        >
                          {L('فك التشفير والاستعادة', 'Déchiffrer & Restaurer', 'Decrypt & Restore')}
                        </button>
                      </div>
                    </div>
                  )}

                  {backupStatus && (
                    <p className="text-xs text-emerald-200 bg-black/25 border border-white/10 rounded-xl px-3 py-2">
                      {backupStatus}
                    </p>
                  )}
                </div>
              </div>
            )}

            {tab === 'performance' && (
              <div className="space-y-4">
                {/* Live Telemetry Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                  <div className="p-3 rounded-2xl bg-emerald-500/12 border border-emerald-300/30">
                    <div className="text-[10px] text-white/65">{L('معدل الإطارات الحي', 'FPS en direct', 'Live Frame Rate')}</div>
                    <div className="font-mono text-xl font-extrabold text-emerald-200 mt-0.5" dir="ltr">
                      {fps} FPS
                    </div>
                  </div>
                  <div className="p-3 rounded-2xl bg-white/5 border border-white/15">
                    <div className="text-[10px] text-white/65">{L('طبقة المعالج الرسومي', 'Niveau GPU', 'GPU Tier')}</div>
                    <div className="font-mono text-sm font-bold text-amber-200 mt-1 uppercase">
                      {gpuProfile.gpuTier}
                    </div>
                  </div>
                  <div className="p-3 rounded-2xl bg-white/5 border border-white/15">
                    <div className="text-[10px] text-white/65">{L('المساحة المستخدمة', 'Stockage utilisé', 'Storage Used')}</div>
                    <div className="font-mono text-sm font-bold text-sky-200 mt-1" dir="ltr">
                      {formatBytes(storageDiag?.usageBytes ?? null)}
                    </div>
                  </div>
                  <div className="p-3 rounded-2xl bg-white/5 border border-white/15">
                    <div className="text-[10px] text-white/65">{L('الأيام الفلكية أوفلاين', 'Jours hors-ligne', 'Offline Days')}</div>
                    <div className="font-mono text-sm font-bold text-white mt-1" dir="ltr">
                      {storageDiag?.prayerDaysCached ?? 0} d
                    </div>
                  </div>
                </div>

                {/* Rendering Engine Turbo Control */}
                <div className="p-4 rounded-2xl bg-white/5 border border-white/15 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Cpu className="w-5 h-5 text-amber-300 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white">
                        {liteMode
                          ? L('وضع السرعة الفائقة وتوفير البطارية (CSS GPU) نشط', 'Mode Ultra-Rapide (CSS GPU) actif', 'Ultra-Fast Battery Saver (CSS GPU) Active')
                          : L('محرك الزجاج السائل البصري (WebGL2) نشط', 'Moteur Verre Liquide (WebGL2) actif', 'True Liquid Glass WebGL2 Engine Active')}
                      </div>
                      <div className="text-[10px] text-white/55 truncate">
                        {gpuProfile.rendererName}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={toggleLiteMode}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-xs font-bold text-amber-100 transition touch-manipulation"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>
                      {liteMode
                        ? L('تفعيل WebGL2 الحي', 'Activer WebGL2', 'Switch to WebGL2')
                        : L('تفعيل الوضع الخفيف الفائق', 'Mode Ultra-Rapide', 'Switch to Ultra-Fast Lite')}
                    </span>
                  </button>
                </div>

                {/* Offline IndexedDB Breakdown & Cache Optimizer */}
                <div className="p-4 rounded-2xl bg-white/5 border border-white/15 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-white">
                      <HardDrive className="w-4 h-4 text-sky-300" />
                      <span>{L('تخزين أوفلاين الذكي (IndexedDB)', 'Base locale hors-ligne (IndexedDB)', 'Offline Engine Diagnostics')}</span>
                    </div>
                    <span className="text-[10px] font-mono text-white/55" dir="ltr">
                      {storageDiag?.quotaBytes ? `Quota: ${formatBytes(storageDiag.quotaBytes)}` : ''}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                    <div className="p-2.5 rounded-xl bg-black/25 border border-white/10">
                      <div className="text-white/55">{L('الآيات المثبّتة', 'Versets', 'Verses')}</div>
                      <div className="font-mono font-bold text-emerald-200 mt-0.5">
                        {storageDiag?.versesCount ?? 0}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-black/25 border border-white/10">
                      <div className="text-white/55">{L('التدبّر المخزّن', 'Tadabbur', 'Tadabbur')}</div>
                      <div className="font-mono font-bold text-amber-200 mt-0.5">
                        {storageDiag?.tafsirCachedCount ?? 0}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-black/25 border border-white/10">
                      <div className="text-white/55">{L('سجلات العبادة', 'Journaux', 'Logs')}</div>
                      <div className="font-mono font-bold text-sky-200 mt-0.5">
                        {(storageDiag?.worshipDaysCount ?? 0) + (storageDiag?.journalEntriesCount ?? 0)}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] text-white/60 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                      <span>
                        {L(
                          'التحميل الكسول للوحدات (Code Splitting) والبحث الفوري مفعّلان تلقائياً.',
                          'Chargement paresseux (Code Splitting) et indexation paresseuse actifs.',
                          'Dynamic Code Splitting & Lazy Search Indexing active.'
                        )}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleOptimizeCache()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold text-white transition touch-manipulation"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-amber-300" />
                      <span>{L('تنظيف ذكي للذاكرة المؤقتة', 'Optimiser le cache', 'Smart Cache Trim')}</span>
                    </button>
                  </div>

                  {cacheNotice && <p className="text-xs text-emerald-200">{cacheNotice}</p>}
                </div>
              </div>
            )}
          </div>
        </LiquidGlassSurface>
      </div>
    </div>
  );
});
