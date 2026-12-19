'use client';

import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import { m } from 'framer-motion';
import { Delete, Fingerprint, Lock, ShieldCheck } from 'lucide-react';
import { useFocusTrap } from '@/lib/useFocusTrap';
import {
  appendSecurityAuditEvent,
  computePinLockoutDurationMs,
  verifySaltedPinHash,
  type MishkahSecurityConfig,
} from '@/lib/securityEngine';
import {
  verifyBiometricUnlock,
  type MishkahOSConfig,
} from '@/lib/osFeaturesEngine';
import { audioEngine } from '@/lib/audioEngine';
import { useI18n } from '@/lib/i18n';
import { useIsLightMode } from '@/lib/motionSystem';

interface PinLockOverlayProps {
  config: MishkahSecurityConfig;
  osConfig?: MishkahOSConfig;
  onUnlocked: (opts?: { decoy?: boolean }) => void;
  onFailedAttempt: (nextFailed: number, nextLockoutUntilMs: number) => void;
  onEmergencyWipe?: () => void;
  onResetForgottenPin?: () => void;
}

const KEYPAD_DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'] as const;

export const PinLockOverlay = memo(function PinLockOverlay({
  config,
  osConfig,
  onUnlocked,
  onFailedAttempt,
  onEmergencyWipe,
  onResetForgottenPin,
}: PinLockOverlayProps) {
  const { locale } = useI18n();
  const isLight = useIsLightMode();
  const isAr = locale === 'ar' || locale === 'ur';
  const isFr = locale === 'fr';
  const L = useCallback(
    (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en),
    [isAr, isFr]
  );
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useFocusTrap(dialogRef, true);

  const [pin, setPin] = useState('');
  const [checking, setChecking] = useState(false);
  const [biometricBusy, setBiometricBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmResetVault, setConfirmResetVault] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const bioAutoTriggeredRef = useRef(false);
  const targetPinLen = config.decoyModeEnabled ? 6 : (config.pinLength ?? 6);
  const autoSubmitLen = config.decoyModeEnabled ? 0 : (config.pinLength ?? 0);

  const lockoutRemainingSec = Math.max(
    0,
    Math.ceil((config.lockoutUntilMs - nowMs) / 1000)
  );
  const isLockedOut = lockoutRemainingSec > 0;

  const biometricReady = Boolean(osConfig?.biometricUnlockEnabled);

  const handleBiometricUnlock = useCallback(async () => {
    if (!biometricReady || biometricBusy || checking || isLockedOut) return;
    setBiometricBusy(true);
    setErrorMsg(null);
    try {
      const res = await verifyBiometricUnlock({
        title: L('فتح درع مِشكاة', 'Déverrouiller Mishkah', 'Unlock Mishkah'),
        subtitle: L(
          'تحقّق بالبصمة أو الوجه للدخول الآمن',
          'Utilisez Face ID ou votre empreinte',
          'Verify with Face ID or Biometrics'
        ),
        credentialIdB64: osConfig?.webAuthnCredentialIdB64,
      });
      if (res.ok) {
        audioEngine.playCrystalDroplet(4, true);
        void appendSecurityAuditEvent('biometric_verified', 'Hardware biometric unlock');
        onUnlocked({ decoy: false });
      }
    } finally {
      setBiometricBusy(false);
    }
  }, [biometricReady, biometricBusy, checking, isLockedOut, L, osConfig?.webAuthnCredentialIdB64, onUnlocked]);

  useEffect(() => {
    if (!biometricReady || isLockedOut || bioAutoTriggeredRef.current) return;
    bioAutoTriggeredRef.current = true;
    const t = window.setTimeout(() => {
      void handleBiometricUnlock();
    }, 260);
    return () => window.clearTimeout(t);
  }, [biometricReady, isLockedOut, handleBiometricUnlock]);

  useEffect(() => {
    if (!isLockedOut) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => clearInterval(id);
  }, [isLockedOut]);

  const handleSubmit = useCallback(
    async (candidate: string) => {
      if (checking || isLockedOut || !config.pinSaltB64 || !config.pinHashB64) return;
      setChecking(true);
      setErrorMsg(null);
      try {
        const validPrimary = await verifySaltedPinHash(
          candidate,
          config.pinSaltB64,
          config.pinHashB64
        );
        if (validPrimary) {
          audioEngine.playCrystalDroplet(4, true);
          setPin('');
          void appendSecurityAuditEvent('pin_unlocked', 'Primary salted PBKDF2 match');
          onUnlocked({ decoy: false });
          return;
        }

        if (
          config.decoyModeEnabled &&
          config.decoyPinSaltB64 &&
          config.decoyPinHashB64
        ) {
          const validDecoy = await verifySaltedPinHash(
            candidate,
            config.decoyPinSaltB64,
            config.decoyPinHashB64
          );
          if (validDecoy) {
            audioEngine.playCrystalDroplet(4, true);
            setPin('');
            void appendSecurityAuditEvent('decoy_unlocked', 'Sanctuary decoy session activated');
            onUnlocked({ decoy: true });
            return;
          }
        }

        const nextFailed = (config.failedAttempts || 0) + 1;
        if (config.wipeAfterMaxAttempts > 0 && nextFailed >= config.wipeAfterMaxAttempts && onEmergencyWipe) {
          setPin('');
          void appendSecurityAuditEvent(
            'emergency_wipe',
            `Exceeded max threshold (${nextFailed}/${config.wipeAfterMaxAttempts})`
          );
          onEmergencyWipe();
          return;
        }

        const durationMs = computePinLockoutDurationMs(nextFailed);
        const nowTs = Date.now();
        const lockoutMs = durationMs > 0 ? nowTs + durationMs : 0;
        const waitSec = Math.ceil(durationMs / 1000);
        setNowMs(nowTs);
        void appendSecurityAuditEvent(
          lockoutMs > 0 ? 'lockout_triggered' : 'pin_failed',
          lockoutMs > 0
            ? `Attempt #${nextFailed}, lockout ${waitSec}s`
            : `Attempt #${nextFailed}`
        );
        onFailedAttempt(nextFailed, lockoutMs);
        setPin('');
        const maxDisplay = config.wipeAfterMaxAttempts > 0 ? config.wipeAfterMaxAttempts : 5;
        const wipeNote =
          config.wipeAfterMaxAttempts > 0
            ? L(
                ` · تبقّى ${Math.max(0, config.wipeAfterMaxAttempts - nextFailed)} قبل المسح`,
                ` · ${Math.max(0, config.wipeAfterMaxAttempts - nextFailed)} avant effacement`,
                ` · ${Math.max(0, config.wipeAfterMaxAttempts - nextFailed)} left before wipe`
              )
            : '';
        setErrorMsg(
          lockoutMs > 0
            ? L(
                `تم تجاوز عدد المحاولات — يرجى الانتظار ${waitSec} ثانية للحماية.${wipeNote}`,
                `Trop de tentatives — patientez ${waitSec} secondes.${wipeNote}`,
                `Too many attempts — wait ${waitSec} seconds for protection.${wipeNote}`
              )
            : L(
                `الرمز غير صحيح (${nextFailed}/${maxDisplay})${wipeNote}`,
                `Code incorrect (${nextFailed}/${maxDisplay})${wipeNote}`,
                `Incorrect PIN (${nextFailed}/${maxDisplay})${wipeNote}`
              )
        );
      } finally {
        setChecking(false);
      }
    },
    [
      checking,
      isLockedOut,
      config.pinSaltB64,
      config.pinHashB64,
      config.decoyModeEnabled,
      config.decoyPinSaltB64,
      config.decoyPinHashB64,
      config.failedAttempts,
      config.wipeAfterMaxAttempts,
      onUnlocked,
      onFailedAttempt,
      onEmergencyWipe,
      L,
    ]
  );

  const handleDigit = useCallback(
    (d: string) => {
      if (checking || isLockedOut) return;
      audioEngine.playCrystalDroplet(1, true);
      if (d === 'del') {
        setPin((prev) => prev.slice(0, -1));
        setErrorMsg(null);
        return;
      }
      setPin((prev) => (prev.length >= targetPinLen ? prev : prev + d));
      setErrorMsg(null);
    },
    [checking, isLockedOut, targetPinLen]
  );

  useEffect(() => {
    if (!autoSubmitLen || checking || isLockedOut) return;
    if (pin.length !== autoSubmitLen) return;
    const tId = window.setTimeout(() => {
      void handleSubmit(pin);
    }, 80);
    return () => window.clearTimeout(tId);
  }, [pin, autoSubmitLen, checking, isLockedOut, handleSubmit]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (checking || isLockedOut) return;
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        handleDigit(e.key);
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        handleDigit('del');
      } else if (e.key === 'Enter' && pin.length >= 4) {
        e.preventDefault();
        void handleSubmit(pin);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [checking, isLockedOut, pin, handleDigit, handleSubmit]);

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={L('قفل الأمان والخصوصية', 'Verrouillage de sécurité', 'Privacy PIN Lock')}
      className={`mishkah-surface-adaptive fixed inset-0 z-[130] overflow-y-auto flex items-start sm:items-center justify-center p-4 backdrop-blur-xl safe-area-shell ${
        isLight ? 'bg-slate-100/92 text-slate-900' : 'bg-slate-950/95 text-white'
      }`}
    >
      <m.div
        initial={{ opacity: 0, scale: 0.94, y: 18 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 320, damping: 28 }}
        className={`my-auto w-full max-w-xs rounded-[32px] border p-5 sm:p-6 text-center space-y-4 sm:space-y-5 shadow-2xl ${
          isLight
            ? 'bg-white/92 border-slate-200/90 shadow-[0_24px_60px_rgba(15,23,42,0.14)]'
            : 'bg-white/[0.06] border-white/15'
        }`}
      >
        <div className="flex flex-col items-center gap-2">
          <div className="w-14 h-14 rounded-3xl bg-emerald-400/20 border border-emerald-300/40 flex items-center justify-center text-emerald-200 shadow-lg">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="text-base font-extrabold text-white">
            {L('درع خصوصية مِشكاة', 'Coffre de confidentialité Mishkah', 'Mishkah Privacy Shield')}
          </h2>
          <p className="text-xs text-white/65">
            {isLockedOut
              ? L(
                  `الحماية نشطة — أعد المحاولة خلال ${lockoutRemainingSec} ث`,
                  `Protection active — réessayez dans ${lockoutRemainingSec}s`,
                  `Cooldown active — retry in ${lockoutRemainingSec}s`
                )
              : L(
                  'أدخل رمز الأمان (٤–٦ أرقام) لفتح التطبيق',
                  'Saisissez votre code PIN (4–6 chiffres)',
                  'Enter your 4–6 digit security PIN'
                )}
          </p>
        </div>

        {/* PIN Dots */}
        <div className="flex items-center justify-center gap-2.5 py-1" dir="ltr">
          {Array.from({ length: targetPinLen }, (_, idx) => idx).map((idx) => (
            <span
              key={idx}
              className={`w-3.5 h-3.5 rounded-full border transition-all ${
                idx < pin.length
                  ? 'bg-amber-300 border-amber-100 scale-110 shadow-[0_0_12px_rgba(252,211,77,0.7)]'
                  : 'bg-white/10 border-white/25'
              }`}
            />
          ))}
        </div>

        {errorMsg && <p className="text-xs font-semibold text-rose-300">{errorMsg}</p>}

        {/* Numeric Keypad */}
        <div className="grid grid-cols-3 gap-2.5" dir="ltr">
          {KEYPAD_DIGITS.map((item, idx) => {
            if (!item) return <div key={idx} />;
            if (item === 'del') {
              return (
                <button
                  key="del"
                  type="button"
                  disabled={checking || isLockedOut}
                  onClick={() => handleDigit('del')}
                  aria-label={L('مسح رقم', 'Effacer', 'Delete digit')}
                  className="h-14 rounded-2xl bg-white/8 hover:bg-white/15 active:scale-95 border border-white/15 flex items-center justify-center text-white/80 transition touch-manipulation disabled:opacity-40"
                >
                  <Delete className="w-5 h-5" />
                </button>
              );
            }
            return (
              <button
                key={item}
                type="button"
                disabled={checking || isLockedOut}
                onClick={() => handleDigit(item)}
                className="h-14 rounded-2xl bg-white/10 hover:bg-white/20 active:scale-95 border border-white/15 font-mono text-xl font-bold text-white transition touch-manipulation disabled:opacity-40"
              >
                {item}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            disabled={checking || isLockedOut || pin.length < 4}
            onClick={() => void handleSubmit(pin)}
            className="w-full py-3 min-h-[46px] rounded-2xl bg-emerald-500/30 hover:bg-emerald-500/40 disabled:opacity-40 active:scale-98 border border-emerald-300/45 text-xs font-extrabold text-emerald-50 inline-flex items-center justify-center gap-2 transition touch-manipulation"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>
              {checking
                ? L('جارٍ التحقق المشفّر...', 'Vérification...', 'Verifying...')
                : L('فتح القفل', 'Déverrouiller', 'Unlock')}
            </span>
          </button>

          {biometricReady && (
            <button
              type="button"
              disabled={biometricBusy || isLockedOut}
              onClick={() => void handleBiometricUnlock()}
              className="w-full py-2.5 min-h-[44px] rounded-2xl bg-amber-400/18 hover:bg-amber-400/28 disabled:opacity-40 active:scale-98 border border-amber-300/40 text-xs font-bold text-amber-100 inline-flex items-center justify-center gap-2 transition touch-manipulation"
            >
              <Fingerprint className="w-4 h-4 text-amber-200" />
              <span>
                {biometricBusy
                  ? L('بانتظار البصمة / Face ID...', 'Attente biométrique...', 'Waiting for Biometrics...')
                  : L('فتح بالبصمة / Face ID', 'Déverrouiller par Face ID / Empreinte', 'Unlock with Face ID / Fingerprint')}
              </span>
            </button>
          )}

          {onResetForgottenPin && (
            <div className="pt-1">
              {!confirmResetVault ? (
                <button
                  type="button"
                  disabled={isLockedOut}
                  onClick={() => setConfirmResetVault(true)}
                  className="text-xs text-white/75 hover:text-white disabled:opacity-35 underline underline-offset-4 transition py-1"
                >
                  {L('نسيت رمز القفل؟', 'Code PIN oublié ?', 'Forgot PIN?')}
                </button>
              ) : (
                <div className="p-2.5 rounded-2xl bg-rose-500/15 border border-rose-300/35 space-y-2 text-[11px]">
                  <p className="text-rose-100">
                    {L(
                      'حمايةً لخصوصيتك: إعادة الضبط ستمسح جميع البيانات المحلية وتسجّل الخروج من حسابك قبل فتح التطبيق.',
                      'Pour votre sécurité, la réinitialisation effacera toutes les données locales et déconnectera votre compte.',
                      'For your security, resetting wipes all local data & signs out your account before unlocking.'
                    )}
                  </p>
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      disabled={isLockedOut}
                      onClick={() => {
                        setConfirmResetVault(false);
                        onResetForgottenPin();
                      }}
                      className="px-3 py-1 rounded-full bg-rose-500/35 hover:bg-rose-500/50 disabled:opacity-40 border border-rose-300/50 font-bold text-white"
                    >
                      {L('تأكيد المسح الكامل والفتح', 'Confirmer', 'Confirm Full Wipe')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmResetVault(false)}
                      className="px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white/80"
                    >
                      {L('إلغاء', 'Annuler', 'Cancel')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </m.div>
    </div>
  );
});
