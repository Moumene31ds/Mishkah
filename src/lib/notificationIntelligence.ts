export type AlertDeliveryAction = 'deliver' | 'downgrade_vibrate' | 'suppress';
export type AlertEscalationMode = 'instant' | 'gentle_ramp' | 'fajr_persistent';

export interface AlertPolicyInput {
  category: string;
  prayerKey?: string;
  isWithinQuietHours: boolean;
  quietAllowFajr: boolean;
  mosqueQuietActive: boolean;
  pauseNonObligatoryActive: boolean;
  antiFatigueEnabled: boolean;
  ignoredCount?: number;
  baseEscalationMode?: AlertEscalationMode;
}

export interface AlertDeliveryDecision {
  action: AlertDeliveryAction;
  reason: string;
  recommendedEscalation: AlertEscalationMode;
}

export interface TimelineAlertLite {
  fireAt: Date;
  category: string;
  prayerKey?: string;
  title: string;
  soundMode?: string;
}

export interface NotificationSettingsLite {
  enabled: boolean;
  quietHoursEnabled: boolean;
  quietStartHour: number;
  quietEndHour: number;
  quietAllowFajr: boolean;
  perPrayer: Record<
    'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha',
    { enabled: boolean; mode: string }
  >;
}

export interface ScheduleHealthConflict {
  code: string;
  message: string;
  severity: 'info' | 'warn';
}

export interface NotificationScheduleHealth {
  nextAlertInMinutes: number | null;
  nextAlertTitle: string | null;
  alertsNext24h: number;
  obligatoryCount24h: number;
  sunnahCount24h: number;
  conflicts: ScheduleHealthConflict[];
  healthGrade: 'excellent' | 'good' | 'needs_tuning';
}

const OBLIGATORY_CATEGORIES = new Set(['adhan', 'snooze']);

/**
 * Evaluates whether a smart alert should be delivered normally, downgraded to vibration,
 * or suppressed based on Mosque Quiet, Quiet Hours, Pause Non-Obligatory, and Anti-Fatigue rules.
 */
export function evaluateAlertDeliveryPolicy(input: AlertPolicyInput): AlertDeliveryDecision {
  const isObligatory = OBLIGATORY_CATEGORIES.has(input.category);
  const isFajr = input.prayerKey === 'fajr';
  const baseEscalation: AlertEscalationMode =
    isFajr && input.category === 'adhan'
      ? 'fajr_persistent'
      : input.baseEscalationMode || 'gentle_ramp';

  if (input.mosqueQuietActive) {
    return {
      action: isObligatory ? 'downgrade_vibrate' : 'suppress',
      reason: 'mosque_quiet_active',
      recommendedEscalation: 'gentle_ramp',
    };
  }

  if (input.pauseNonObligatoryActive && !isObligatory) {
    return {
      action: 'suppress',
      reason: 'non_obligatory_paused',
      recommendedEscalation: baseEscalation,
    };
  }

  if (input.isWithinQuietHours) {
    if (isObligatory && isFajr && input.quietAllowFajr) {
      return {
        action: 'deliver',
        reason: 'quiet_hours_fajr_bypass',
        recommendedEscalation: 'fajr_persistent',
      };
    }
    if (isObligatory) {
      return {
        action: 'downgrade_vibrate',
        reason: 'quiet_hours_obligatory_vibrate',
        recommendedEscalation: 'gentle_ramp',
      };
    }
    return {
      action: 'suppress',
      reason: 'quiet_hours_suppressed',
      recommendedEscalation: baseEscalation,
    };
  }

  if (
    input.antiFatigueEnabled &&
    !isObligatory &&
    typeof input.ignoredCount === 'number' &&
    input.ignoredCount >= 4
  ) {
    return {
      action: 'downgrade_vibrate',
      reason: 'anti_fatigue_backoff',
      recommendedEscalation: 'gentle_ramp',
    };
  }

  return {
    action: 'deliver',
    reason: 'policy_clear',
    recommendedEscalation: baseEscalation,
  };
}

/**
 * Analyzes the upcoming alert timeline for density, clustering, quiet-hour conflicts,
 * and disabled obligatory prayers.
 */
export function analyzeNotificationScheduleHealth(
  timeline: TimelineAlertLite[],
  settings: NotificationSettingsLite,
  locale: 'ar' | 'fr' | 'en' | 'tr' | 'id' | 'ur' = 'ar',
  nowMs: number = Date.now()
): NotificationScheduleHealth {
  const isAr = locale === 'ar' || locale === 'ur';
  const isFr = locale === 'fr';
  const L = (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en);

  const upcoming = timeline
    .filter((a) => a.fireAt && a.fireAt.getTime() > nowMs)
    .sort((a, b) => a.fireAt.getTime() - b.fireAt.getTime());

  const cutoff24h = nowMs + 24 * 3600_000;
  const next24h = upcoming.filter((a) => a.fireAt.getTime() <= cutoff24h);

  const nextAlert = upcoming[0] || null;
  const nextAlertInMinutes = nextAlert
    ? Math.max(1, Math.round((nextAlert.fireAt.getTime() - nowMs) / 60_000))
    : null;

  let obligatoryCount24h = 0;
  let sunnahCount24h = 0;
  for (const a of next24h) {
    if (OBLIGATORY_CATEGORIES.has(a.category)) {
      obligatoryCount24h += 1;
    } else {
      sunnahCount24h += 1;
    }
  }

  const conflicts: ScheduleHealthConflict[] = [];

  if (!settings.enabled) {
    conflicts.push({
      code: 'master_disabled',
      severity: 'warn',
      message: L(
        'التنبيهات العامة متوقفة حالياً — فعّلها لتعمل المواعيد في الخلفية.',
        'Les alertes principales sont désactivées.',
        'Master notifications are currently paused.'
      ),
    });
  }

  const disabledPrayers = (['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const).filter(
    (k) => !settings.perPrayer[k]?.enabled
  );
  if (disabledPrayers.length > 0) {
    conflicts.push({
      code: 'disabled_obligatory',
      severity: 'warn',
      message: L(
        `هناك ${disabledPrayers.length} صلاة/صلوات مفروضة معطّل تنبيهها.`,
        `${disabledPrayers.length} prière(s) obligatoire(s) sont désactivées.`,
        `${disabledPrayers.length} obligatory prayer alert(s) are disabled.`
      ),
    });
  }

  if (settings.quietHoursEnabled && !settings.quietAllowFajr) {
    conflicts.push({
      code: 'quiet_blocks_fajr',
      severity: 'warn',
      message: L(
        'ساعات الهدوء مفعّلة بدون استثناء الفجر — قد يُكتم أذان الفجر.',
        'Les heures calmes peuvent masquer l’alerte du Fajr.',
        'Quiet hours do not allow Fajr bypass — Fajr may be softened.'
      ),
    });
  }

  // Detect clustered alerts firing within 4 minutes of each other in next 24h
  let clusterCount = 0;
  for (let i = 1; i < next24h.length; i++) {
    const gapMs = next24h[i].fireAt.getTime() - next24h[i - 1].fireAt.getTime();
    if (gapMs >= 0 && gapMs <= 4 * 60_000) {
      clusterCount += 1;
    }
  }
  if (clusterCount > 0) {
    conflicts.push({
      code: 'dense_cluster',
      severity: 'info',
      message: L(
        `تم رصد ${clusterCount} تقارب زمني (أقل من ٤ دقائق) بين تنبيهين خلال ٢٤ ساعة.`,
        `${clusterCount} alerte(s) très rapprochée(s) (< 4 min) sur 24 h.`,
        `${clusterCount} closely clustered alert pair(s) (< 4 min) in next 24h.`
      ),
    });
  }

  if (next24h.length > 22) {
    conflicts.push({
      code: 'high_density',
      severity: 'info',
      message: L(
        `كثافة التنبيهات مرتفعة (${next24h.length} خلال ٢٤ ساعة) — يُنصح بتفعيل تقليل الإجهاد.`,
        `Densité élevée (${next24h.length} alertes / 24 h).`,
        `High alert density (${next24h.length} in next 24h) — consider reducing optional reminders.`
      ),
    });
  }

  const warnCount = conflicts.filter((c) => c.severity === 'warn').length;
  const infoCount = conflicts.filter((c) => c.severity === 'info').length;
  const healthGrade: NotificationScheduleHealth['healthGrade'] =
    warnCount > 0 ? 'needs_tuning' : infoCount > 1 ? 'good' : 'excellent';

  return {
    nextAlertInMinutes,
    nextAlertTitle: nextAlert ? nextAlert.title : null,
    alertsNext24h: next24h.length,
    obligatoryCount24h,
    sunnahCount24h,
    conflicts,
    healthGrade,
  };
}
