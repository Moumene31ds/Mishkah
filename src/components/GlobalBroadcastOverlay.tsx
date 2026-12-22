'use client';

import React, { useEffect, useState } from 'react';
import {
  Bell,
  Check,
  ExternalLink,
  Flame,
  Gift,
  Info,
  Megaphone,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import {
  evaluateBroadcastVisibility,
  sanitizeExternalHttpUrl,
  type BroadcastIconType,
  type BroadcastSeverity,
  type GlobalAdminConfig,
  type TargetLocale,
  type TargetPlatform,
} from '@/lib/adminEngine';
import { useI18n } from '@/lib/i18n';
import { useIsLightMode } from '@/lib/motionSystem';

const DISMISSED_STORAGE_KEY = 'mishkah_dismissed_broadcast_ids_v1';

interface GlobalBroadcastOverlayProps {
  config: GlobalAdminConfig;
  isAdminUser: boolean;
  isAuthenticated: boolean;
  isAnonymous?: boolean;
  platform: TargetPlatform;
  isPinScreenVisible?: boolean;
  onOpenSheet?: (sheetId: string) => void;
  previewMode?: boolean;
  sessionResetKey?: number;
}

const SEVERITY_STYLES: Record<
  BroadcastSeverity,
  {
    container: string;
    iconColor: string;
    badge: string;
    cta: string;
  }
> = {
  info: {
    container: 'bg-slate-950/92 border-sky-400/45 text-sky-50',
    iconColor: 'text-sky-300',
    badge: 'bg-sky-500/20 border-sky-400/40 text-sky-200',
    cta: 'bg-sky-400 text-slate-950 hover:bg-sky-300',
  },
  warning: {
    container: 'bg-amber-950/92 border-amber-400/50 text-amber-50',
    iconColor: 'text-amber-300',
    badge: 'bg-amber-500/25 border-amber-400/45 text-amber-100',
    cta: 'bg-amber-400 text-slate-950 hover:bg-amber-300',
  },
  critical: {
    container: 'bg-rose-950/92 border-rose-400/55 text-rose-50',
    iconColor: 'text-rose-300',
    badge: 'bg-rose-500/25 border-rose-400/45 text-rose-100',
    cta: 'bg-rose-400 text-slate-950 hover:bg-rose-300',
  },
  success: {
    container: 'bg-emerald-950/92 border-emerald-400/50 text-emerald-50',
    iconColor: 'text-emerald-300',
    badge: 'bg-emerald-500/25 border-emerald-400/45 text-emerald-100',
    cta: 'bg-emerald-400 text-slate-950 hover:bg-emerald-300',
  },
  celebration: {
    container: 'bg-gradient-to-br from-amber-950/95 via-slate-950/95 to-emerald-950/95 border-amber-300/60 text-amber-50',
    iconColor: 'text-amber-300',
    badge: 'bg-amber-400/25 border-amber-300/50 text-amber-200',
    cta: 'bg-gradient-to-r from-amber-300 to-emerald-300 text-slate-950 hover:brightness-110',
  },
};

function renderBroadcastIcon(icon: BroadcastIconType, className: string) {
  switch (icon) {
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'bell':
      return <Bell className={className} />;
    case 'gift':
      return <Gift className={className} />;
    case 'shield':
      return <ShieldAlert className={className} />;
    case 'flame':
      return <Flame className={className} />;
    case 'info':
      return <Info className={className} />;
    case 'megaphone':
    default:
      return <Megaphone className={className} />;
  }
}

export const GlobalBroadcastOverlay = React.memo(function GlobalBroadcastOverlay({
  config,
  isAdminUser,
  isAuthenticated,
  isAnonymous,
  platform,
  isPinScreenVisible = false,
  onOpenSheet,
  previewMode = false,
  sessionResetKey = 0,
}: GlobalBroadcastOverlayProps) {
  const { locale } = useI18n();
  const isLight = useIsLightMode();
  const isAr = locale === 'ar' || locale === 'ur';
  const isFr = locale === 'fr';
  const L = (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en);

  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [sessionDismissed, setSessionDismissed] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const currentId = config.broadcastId || 'default-broadcast';

  useEffect(() => {
    setSessionDismissed(false);
    if (sessionResetKey > 0 && !previewMode && typeof window !== 'undefined') {
      setDismissedIds((prev) => {
        if (!prev.includes(currentId)) return prev;
        const next = prev.filter((id) => id !== currentId);
        try {
          window.localStorage.setItem(DISMISSED_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    }
  }, [sessionResetKey, currentId, config.updatedAt, previewMode]);

  useEffect(() => {
    if (previewMode || (!config.broadcastStartAt && !config.broadcastExpiresAt)) return;
    const id = window.setInterval(() => setNowTick(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, [previewMode, config.broadcastStartAt, config.broadcastExpiresAt]);

  useEffect(() => {
    if (previewMode || typeof window === 'undefined') return;
    try {
      const raw = window.localStorage.getItem(DISMISSED_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setDismissedIds(parsed.map(String));
      }
    } catch {
      // ignore storage errors
    }
  }, [previewMode]);

  const isAlreadyDismissed = !previewMode && (sessionDismissed || dismissedIds.includes(currentId));

  const isVisibleByPolicy =
    previewMode ||
    (!isPinScreenVisible &&
      !isAlreadyDismissed &&
      evaluateBroadcastVisibility(config, {
        isAdmin: isAdminUser,
        isAuthenticated,
        isAnonymous,
        platform,
        locale: (locale as TargetLocale) || 'ar',
        now: nowTick,
      }));

  if (!isVisibleByPolicy) return null;

  const title = isAr
    ? config.broadcastTitleAr || config.broadcastTitle
    : isFr
      ? config.broadcastTitleFr || config.broadcastTitleEn || config.broadcastTitle
      : config.broadcastTitleEn || config.broadcastTitle;

  const body = isAr
    ? config.broadcastBodyAr || config.broadcastBody
    : isFr
      ? config.broadcastBodyFr || config.broadcastBodyEn || config.broadcastBody
      : config.broadcastBodyEn || config.broadcastBody;

  const ctaLabel = isAr
    ? config.broadcastCtaLabelAr || config.broadcastCtaLabelEn
    : isFr
      ? config.broadcastCtaLabelFr || config.broadcastCtaLabelEn || config.broadcastCtaLabelAr
      : config.broadcastCtaLabelEn || config.broadcastCtaLabelAr;

  if (!title && !body) return null;

  const sevStyle = SEVERITY_STYLES[config.broadcastSeverity || 'info'] || SEVERITY_STYLES.info;
  const styleMode = config.broadcastStyle || 'floating_banner';
  // Never allow modal_card to lock the user permanently without a dismiss or acknowledge action
  const canDismiss = config.broadcastDismissible !== false || (styleMode === 'modal_card' && !config.broadcastRequireAcknowledge);

  const handleDismiss = () => {
    if (previewMode) return;
    setSessionDismissed(true);
    if (typeof window !== 'undefined') {
      try {
        const next = Array.from(new Set([...dismissedIds, currentId])).slice(-30);
        setDismissedIds(next);
        window.localStorage.setItem(DISMISSED_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
    }
  };

  const safeCtaUrl =
    config.broadcastCtaAction === 'external_url'
      ? sanitizeExternalHttpUrl(config.broadcastCtaTarget)
      : '';

  const handleCtaClick = () => {
    if (previewMode) return;
    if (config.broadcastCtaAction === 'external_url' && safeCtaUrl) {
      window.open(safeCtaUrl, '_blank', 'noopener,noreferrer');
    } else if (config.broadcastCtaAction === 'open_sheet' && config.broadcastCtaTarget && onOpenSheet) {
      onOpenSheet(config.broadcastCtaTarget);
      if (canDismiss) handleDismiss();
    }
  };

  const hasCta = Boolean(
    ctaLabel &&
      config.broadcastCtaAction &&
      config.broadcastCtaAction !== 'none' &&
      (config.broadcastCtaAction === 'external_url' ? safeCtaUrl : config.broadcastCtaTarget)
  );

  const cardContent = (
    <div
      className={`mishkah-surface-adaptive mishkah-liquid-card mishkah-liquid-spec relative pointer-events-auto w-full border shadow-2xl ${
        isLight
          ? 'bg-white/94 border-slate-200/90 text-slate-900 shadow-[0_20px_50px_rgba(15,23,42,0.16)]'
          : sevStyle.container
      } ${
        styleMode === 'modal_card'
          ? 'max-w-md rounded-3xl p-5 space-y-4'
          : styleMode === 'top_ticker'
            ? 'rounded-none sm:rounded-2xl max-w-4xl px-4 py-2.5 flex items-center justify-between gap-3'
            : 'max-w-xl rounded-2xl px-4 py-3 flex items-start justify-between gap-3'
      }`}
    >
      <div className={`flex items-start gap-3 min-w-0 ${styleMode === 'modal_card' ? 'flex-col items-center text-center' : ''}`}>
        <div
          className={`shrink-0 flex items-center justify-center rounded-xl bg-white/10 border border-white/15 ${
            styleMode === 'modal_card' ? 'w-12 h-12' : 'w-8 h-8 mt-0.5'
          }`}
        >
          {renderBroadcastIcon(
            config.broadcastIcon || 'megaphone',
            `${styleMode === 'modal_card' ? 'w-6 h-6' : 'w-4 h-4'} ${sevStyle.iconColor}`
          )}
        </div>
        <div className="min-w-0 space-y-1 flex-1">
          <div className={`flex flex-wrap items-center gap-2 ${styleMode === 'modal_card' ? 'justify-center' : ''}`}>
            {config.broadcastBadgeText && (
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${sevStyle.badge}`}>
                {config.broadcastBadgeText}
              </span>
            )}
            {title && (
              <p className={`${styleMode === 'modal_card' ? 'text-base' : 'text-xs'} font-black leading-snug`}>
                {title}
              </p>
            )}
          </div>
          {body && (
            <p className={`${styleMode === 'modal_card' ? 'text-xs' : 'text-[11px]'} opacity-90 leading-relaxed whitespace-pre-line`}>
              {body}
            </p>
          )}
          {hasCta && styleMode !== 'top_ticker' && (
            <div className={`pt-1.5 flex flex-wrap gap-2 ${styleMode === 'modal_card' ? 'justify-center' : ''}`}>
              <button
                type="button"
                onClick={handleCtaClick}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-[11px] font-black transition ${sevStyle.cta}`}
              >
                {ctaLabel}
                {config.broadcastCtaAction === 'external_url' && <ExternalLink className="w-3 h-3" />}
              </button>
              {config.broadcastRequireAcknowledge && (
                <button
                  type="button"
                  onClick={handleDismiss}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-bold transition"
                >
                  <Check className="w-3 h-3" />
                  {L('قرأت وفهمت', 'Compris', 'Acknowledge')}
                </button>
              )}
            </div>
          )}
          {!hasCta && config.broadcastRequireAcknowledge && styleMode !== 'top_ticker' && (
            <div className={`pt-1.5 ${styleMode === 'modal_card' ? 'flex justify-center' : ''}`}>
              <button
                type="button"
                onClick={handleDismiss}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-bold transition"
              >
                <Check className="w-3 h-3" />
                {L('قرأت وفهمت', 'Compris', 'Acknowledge')}
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {hasCta && styleMode === 'top_ticker' && (
          <button
            type="button"
            onClick={handleCtaClick}
            className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-[11px] font-black transition ${sevStyle.cta}`}
          >
            {ctaLabel}
          </button>
        )}
        {styleMode === 'top_ticker' && config.broadcastRequireAcknowledge && (
          <button
            type="button"
            onClick={handleDismiss}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-[10px] font-bold transition"
          >
            <Check className="w-3 h-3" />
            {L('تأكيد', 'OK', 'Ack')}
          </button>
        )}
        {canDismiss && !config.broadcastRequireAcknowledge && (
          <button
            type="button"
            onClick={handleDismiss}
            className={
              styleMode === 'modal_card'
                ? 'absolute top-3 end-3 p-1.5 rounded-full bg-white/10 hover:bg-white/20 transition'
                : 'p-1 rounded-full hover:bg-white/10 transition shrink-0'
            }
            aria-label={L('إغلاق', 'Fermer', 'Dismiss')}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );

  if (previewMode) {
    return <div className="w-full flex justify-center">{cardContent}</div>;
  }

  if (styleMode === 'modal_card') {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title || L('إشعار عام', 'Annonce', 'Broadcast')}
        className="fixed inset-0 z-[80] bg-black/72 flex items-center justify-center p-4 safe-area-shell"
      >
        {cardContent}
      </div>
    );
  }

  if (styleMode === 'bottom_toast') {
    return (
      <div className="fixed bottom-24 inset-x-0 z-[80] flex justify-center px-3 pointer-events-none">
        {cardContent}
      </div>
    );
  }

  if (styleMode === 'top_ticker') {
    return (
      <div className="fixed mobile-top-fixed inset-x-0 z-[80] flex justify-center sm:px-3 pointer-events-none">
        {cardContent}
      </div>
    );
  }

  // Default: floating_banner
  return (
    <div
      style={{ top: 'calc(var(--safe-top) + 3.5rem)' }}
      className="fixed inset-x-0 z-[80] flex justify-center px-3 pointer-events-none"
    >
      {cardContent}
    </div>
  );
});
