'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  CalendarDays,
  CheckCircle2,
  Compass,
  MoonStar,
  Pause,
  Play,
  Sliders,
  Sparkles,
  Volume1,
  Volume2,
  Waves,
  X,
} from 'lucide-react';
import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import { getLocalizedMuezzin, isFajrOnlyMuezzinId, MUEZZINS, type MuezzinProfile } from '@/data/muezzins';
import { WORLD_CITIES } from '@/lib/locationEngine';
import { getLocalizedLocationDisplay } from '@/data/worldCitiesI18n';
import { useI18n } from '@/lib/i18n';
import { audioEngine, type AmbientSceneId } from '@/lib/audioEngine';
import { setSetting } from '@/lib/offlineStore';
import {
  CALCULATION_METHODS,
  computeSolarWindows,
  DEFAULT_PRAYER_ADJUSTMENTS,
  DEFAULT_PRECISION_CONFIG,
  formatClockAr,
  generateMonthlyPrayerSchedule,
  getLocalizedHighLatLabel,
  getLocalizedMethodLabel,
  getLocalizedPrayerName,
  HIGH_LATITUDE_RULES,
  type CalculationMethodId,
  type HighLatitudeRuleId,
  type MadhabId,
  type PolarResolutionId,
  type PrayerMinuteAdjustments,
  type PrayerPhase,
  type PrayerPrecisionConfig,
  type PrayerRoundingMode,
  type PrayerScheduleSnapshot,
  type ShafaqRuleId,
} from '@/lib/prayerEngine';
import {
  fetchLocalBarometricWeather,
  fetchTerrainElevationMeters,
  verifyScheduleAgainstOfficialReference,
  type OfficialVerificationReport,
} from '@/lib/prayerVerification';
import {
  requestAndSchedulePrayerNotifications,
  type NotificationSettings,
} from '@/lib/notifications';
import {
  ADHAN_ACOUSTIC_PRESETS,
  type AdhanAcousticPresetId,
} from '@/lib/adhanCeremonyEngine';
import type { FivePrayerKey } from '@/lib/offlineStore';

interface MuezzinModalProps {
  open: boolean;
  onClose: () => void;
  schedule: PrayerScheduleSnapshot;
  selectedMuezzinId: string;
  onSelectMuezzin: (id: string) => void;
  isFajrAdhan: boolean;
  onToggleFajrAdhan: () => void;
  preAdhanAlert: boolean;
  onTogglePreAdhanAlert: () => void;
  method: CalculationMethodId;
  onChangeMethod: (m: CalculationMethodId) => void;
  madhab: MadhabId;
  onChangeMadhab: (m: MadhabId) => void;
  highLatitudeRule?: HighLatitudeRuleId;
  onChangeHighLatitudeRule?: (r: HighLatitudeRuleId) => void;
  adjustments?: PrayerMinuteAdjustments;
  onChangeAdjustments?: (next: PrayerMinuteAdjustments) => void;
  precisionConfig?: PrayerPrecisionConfig;
  onChangePrecisionConfig?: (next: PrayerPrecisionConfig) => void;
  hijriOffsetDays?: number;
  onChangeHijriOffsetDays?: (days: number) => void;
  phaseOverride: PrayerPhase | null;
  onChangePhaseOverride: (p: PrayerPhase | null) => void;
  notificationSettings: NotificationSettings;
  onUpdateNotificationSettings: (next: NotificationSettings) => void;
  onOpenSmartAlerts?: () => void;
  onPreviewAdhanCeremony?: () => void;
}

const PHASE_KEYS: Array<PrayerPhase | 'auto'> = [
  'auto',
  'fajr',
  'dhuhr',
  'asr',
  'maghrib',
  'isha',
  'tahajjud',
];

export const MuezzinModal = React.memo(function MuezzinModal({
  open,
  onClose,
  schedule,
  selectedMuezzinId,
  onSelectMuezzin,
  isFajrAdhan,
  onToggleFajrAdhan,
  preAdhanAlert,
  onTogglePreAdhanAlert,
  method,
  onChangeMethod,
  madhab,
  onChangeMadhab,
  highLatitudeRule = 'auto',
  onChangeHighLatitudeRule,
  adjustments = DEFAULT_PRAYER_ADJUSTMENTS,
  onChangeAdjustments,
  precisionConfig = DEFAULT_PRECISION_CONFIG,
  onChangePrecisionConfig,
  hijriOffsetDays = 0,
  onChangeHijriOffsetDays,
  phaseOverride,
  onChangePhaseOverride,
  notificationSettings,
  onUpdateNotificationSettings,
  onOpenSmartAlerts,
  onPreviewAdhanCeremony,
}: MuezzinModalProps) {
  const { locale, t, intlLocale } = useI18n();
  const [audioState, setAudioState] = useState(audioEngine.getState());
  const [ambientMix, setAmbientMix] = useState(() => audioEngine.getAmbientMix());
  const [playbackNotice, setPlaybackNotice] = useState<string | null>(null);
  const [notifFeedback, setNotifFeedback] = useState<string | null>(null);
  const [fullLengthAdhan, setFullLengthAdhan] = useState(false);
  const [verifyingOfficial, setVerifyingOfficial] = useState(false);
  const [officialReport, setOfficialReport] = useState<OfficialVerificationReport | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [fetchingElev, setFetchingElev] = useState(false);
  const [fetchingBaro, setFetchingBaro] = useState(false);
  const [schedulingNotif, setSchedulingNotif] = useState(false);
  const [precisionDraft, setPrecisionDraft] = useState<{
    fajrAngle?: string;
    ishaAngle?: string;
    elevation?: string;
    pressure?: string;
    temp?: string;
  }>({});

  const precisionConfigRef = useRef(precisionConfig);
  precisionConfigRef.current = precisionConfig;
  const verifyReqRef = useRef(0);
  const elevReqRef = useRef(0);
  const baroReqRef = useRef(0);

  const solarWindows = useMemo(
    () => computeSolarWindows(new Date(schedule.timestamp), schedule.prayers),
    [schedule.timestamp, schedule.prayers]
  );

  useEffect(() => {
    if (!open) return;
    setAudioState(audioEngine.getState());
    setAmbientMix(audioEngine.getAmbientMix());
    setPrecisionDraft({});
    return audioEngine.subscribe(() => {
      const next = audioEngine.getState();
      setAudioState((prev) => {
        if (
          prev.isAdhanPlaying === next.isAdhanPlaying &&
          prev.currentMuezzinId === next.currentMuezzinId &&
          prev.adhanVolume === next.adhanVolume &&
          Math.abs(prev.adhanCurrentTime - next.adhanCurrentTime) < 0.2 &&
          prev.adhanDuration === next.adhanDuration &&
          prev.adhanSourceKind === next.adhanSourceKind &&
          prev.isAmbientRunning === next.isAmbientRunning &&
          prev.ambientScene === next.ambientScene
        ) {
          return prev;
        }
        return next;
      });
    });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  // Memoize 7-day astronomical table (previously recomputed 30 days synchronously on every 1-second tick!)
  const weeklyRows = useMemo(() => {
    if (!open) return [];
    return generateMonthlyPrayerSchedule(
      schedule.coordinates.latitude,
      schedule.coordinates.longitude,
      method,
      madhab,
      new Date(),
      {
        timeZone: schedule.coordinates.timeZone,
        highLatitudeRule,
        adjustments,
        hijriOffsetDays,
        altitudeMeters: schedule.coordinates.altitudeMeters,
        precisionConfig,
        days: 7,
      }
    );
  }, [
    open,
    schedule.coordinates.latitude,
    schedule.coordinates.longitude,
    schedule.coordinates.timeZone,
    schedule.coordinates.altitudeMeters,
    method,
    madhab,
    highLatitudeRule,
    adjustments,
    hijriOffsetDays,
    precisionConfig,
  ]);

  const hasOpenedRef = useRef(open);
  if (open) hasOpenedRef.current = true;
  if (!open && !hasOpenedRef.current) return null;

  const formatAudioSec = (sec: number) => {
    if (!Number.isFinite(sec) || sec <= 0) return '00:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handlePlayMuezzin = async (m: MuezzinProfile) => {
    if (!m.fajrOnly) {
      onSelectMuezzin(m.id);
    }
    if (audioState.isAdhanPlaying && audioState.currentMuezzinId === m.id) {
      audioEngine.stopAdhan();
      setPlaybackNotice(null);
      return;
    }
    const locM = getLocalizedMuezzin(m, locale);
    // Always play the selected Muezzin's own authentic track (never hijack with shared fajrLocalUrl!)
    const mode = await audioEngine.playMuezzinPreview(m, false, fullLengthAdhan);
    if (mode === 'local') {
      const prefix =
        locale === 'fr'
          ? 'Lecture locale hors ligne'
          : locale === 'en'
            ? 'Verified offline local track'
            : 'تشغيل محلي موثق (يعمل أوفلاين)';
      setPlaybackNotice(`${prefix}: ${locM.name}`);
    } else if (mode === 'stream') {
      const prefix =
        locale === 'fr'
          ? 'Flux audio direct'
          : locale === 'en'
            ? 'Live audio stream'
            : 'تشغيل مباشر عبر البث';
      setPlaybackNotice(`${prefix}: ${locM.name}`);
    } else {
      setPlaybackNotice(`${locM.maqam} (${locM.name})`);
    }
  };

  const handleScheduleNotifications = async () => {
    if (schedulingNotif) return;
    setSchedulingNotif(true);
    try {
      const nextSettings: NotificationSettings = {
        ...notificationSettings,
        enabled: !notificationSettings.enabled,
        muezzinId: selectedMuezzinId,
      };
      onUpdateNotificationSettings(nextSettings);
      const res = await requestAndSchedulePrayerNotifications(schedule, nextSettings, locale);
      setNotifFeedback(res.messageAr);
    } finally {
      setSchedulingNotif(false);
    }
  };

  const localizedScheduleCity = getLocalizedLocationDisplay(
    {
      ...schedule.coordinates,
      countryAr: '',
      timeZone: schedule.coordinates.timeZone || 'UTC',
      recommendedMethod: method,
      highLatRule: highLatitudeRule,
      source: 'preset',
      updatedAt: 0,
    },
    WORLD_CITIES,
    locale
  ).cityName;

  return (
    <div
      role="dialog"
      aria-modal="true"
      hidden={!open}
      aria-hidden={!open}
      aria-label={t.muezzinModal.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className={`${open ? 'flex' : 'hidden'} fixed inset-0 z-40 items-end sm:items-center justify-center sm:p-6 mishkah-modal-backdrop`}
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

          {/* Sheet Header */}
          <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3.5 sm:py-4 border-b border-white/15 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-2xl bg-amber-400/15 border border-amber-300/30 flex items-center justify-center text-amber-200 shrink-0">
                <Volume2 className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-lg font-bold text-white leading-snug">
                  {t.muezzinModal.title}
                </h2>
                <p className="text-[11px] sm:text-xs text-white/75 leading-snug mt-0.5">
                  {t.muezzinModal.subtitle}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.muezzinModal.closeAria}
              className="w-10 h-10 shrink-0 rounded-full bg-white/10 hover:bg-white/20 active:scale-95 flex items-center justify-center text-white/80 hover:text-white transition touch-manipulation"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="overflow-y-auto mobile-sheet-scroll min-h-0 px-4 sm:px-5 py-4 space-y-5 mobile-sheet-bottom-pad">
            {/* Haramain Spatial Soundscape & Fajr/Pre-Adhan Toggles */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => audioEngine.toggleSpatialSoundscape()}
                className={`flex items-center justify-between px-3.5 py-3 rounded-2xl border text-start transition ${
                  audioState.isAmbientRunning
                    ? 'bg-emerald-400/20 border-emerald-300/45 text-emerald-100'
                    : 'bg-white/5 border-white/15 text-white/80 hover:bg-white/10'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Waves className="w-4 h-4 shrink-0" />
                  <div>
                    <div className="text-xs font-bold">{t.header.ambientLabel}</div>
                    <div className="text-[10px] opacity-75">
                      {audioState.isAmbientRunning ? t.audioPill.ambientActive : t.muezzinModal.ambientBreeze}
                    </div>
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={onToggleFajrAdhan}
                className={`flex items-center justify-between px-3.5 py-3 rounded-2xl border text-start transition ${
                  isFajrAdhan
                    ? 'bg-indigo-400/25 border-indigo-300/45 text-indigo-100'
                    : 'bg-white/5 border-white/15 text-white/80 hover:bg-white/10'
                }`}
              >
                <div className="flex items-center gap-2">
                  <MoonStar className="w-4 h-4 shrink-0" />
                  <div>
                    <div className="text-xs font-bold">{t.muezzinModal.fajrAdhanTitle}</div>
                    <div className="text-[10px] opacity-75">{t.muezzinModal.fajrAdhanDesc}</div>
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  onTogglePreAdhanAlert();
                  if (!preAdhanAlert) audioEngine.playPreAdhanAlert();
                }}
                className={`flex items-center justify-between px-3.5 py-3 rounded-2xl border text-start transition ${
                  preAdhanAlert
                    ? 'bg-amber-400/20 border-amber-300/45 text-amber-100'
                    : 'bg-white/5 border-white/15 text-white/80 hover:bg-white/10'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <div>
                    <div className="text-xs font-bold">{t.muezzinModal.preAdhanTitle}</div>
                    <div className="text-[10px] opacity-75">{t.muezzinModal.preAdhanDesc}</div>
                  </div>
                </div>
              </button>
            </div>

            {/* Haramain & Nature Acoustic Spatial Mixer + Pre-Adhan Chime Test */}
            <div className="px-3.5 py-3 rounded-2xl bg-white/5 border border-white/10 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-white/80">
                  {t.muezzinModal.haramainMixerTitle}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => audioEngine.toggleSpatialSoundscape()}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[10px] font-bold transition ${
                      audioState.isAmbientRunning
                        ? 'bg-emerald-500/25 border-emerald-300/45 text-emerald-100'
                        : 'bg-white/10 hover:bg-white/20 border-white/20 text-white/85'
                    }`}
                  >
                    <Waves className="w-3 h-3" />
                    <span>
                      {audioState.isAmbientRunning
                        ? locale === 'fr'
                          ? 'Arrêter l’ambiance'
                          : locale === 'en'
                            ? 'Stop Soundscape'
                            : 'إيقاف المشهد الصوتي'
                        : locale === 'fr'
                          ? 'Lancer l’ambiance'
                          : locale === 'en'
                            ? 'Play Soundscape'
                            : 'تشغيل المشهد الصوتي'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => audioEngine.playPreAdhanAlert()}
                    className="px-2.5 py-1 rounded-full bg-amber-400/15 hover:bg-amber-400/25 border border-amber-300/35 text-[10px] font-bold text-amber-100 transition"
                  >
                    {t.muezzinModal.previewPreAdhanBtn}
                  </button>
                </div>
              </div>

              {/* 4 Procedural DSP Soundscape Presets */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {(
                  [
                    {
                      id: 'haramain' as AmbientSceneId,
                      emoji: '🕋',
                      ar: 'نسيم الحرمين',
                      fr: 'Brise Haramain',
                      en: 'Haramain Breeze',
                    },
                    {
                      id: 'rain' as AmbientSceneId,
                      emoji: '🌧️',
                      ar: 'مطر السكينة',
                      fr: 'Pluie Paisible',
                      en: 'Sakina Rain',
                    },
                    {
                      id: 'fajr' as AmbientSceneId,
                      emoji: '🌅',
                      ar: 'ندى الفجر',
                      fr: 'Rosée de l’Aube',
                      en: 'Fajr Dew',
                    },
                    {
                      id: 'desert' as AmbientSceneId,
                      emoji: '🌌',
                      ar: 'صحراء التهجد',
                      fr: 'Nuit Étoilée',
                      en: 'Tahajjud Night',
                    },
                  ] as const
                ).map((sc) => {
                  const active = (audioState.ambientScene || 'haramain') === sc.id;
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => {
                        audioEngine.setAmbientScene(sc.id, true);
                        void setSetting('ambientScene', sc.id);
                      }}
                      className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1.5 transition ${
                        active
                          ? 'bg-emerald-500/20 border-emerald-300/45 text-emerald-100'
                          : 'bg-black/25 border-white/10 text-white/75 hover:bg-white/10'
                      }`}
                    >
                      <span>{sc.emoji}</span>
                      <span className="truncate">
                        {locale === 'fr' ? sc.fr : locale === 'en' ? sc.en : sc.ar}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
                <label className="flex items-center gap-2 text-white/75">
                  <span className="shrink-0 w-24 truncate">{t.muezzinModal.ambientBreeze}</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(ambientMix.breeze * 100)}
                    onChange={(e) => {
                      const val = Number(e.target.value) / 100;
                      const nextMix = { ...ambientMix, breeze: val };
                      setAmbientMix(nextMix);
                      audioEngine.setAmbientMix({ breeze: val });
                      void setSetting('ambientMix', nextMix);
                    }}
                    className="flex-1 accent-emerald-300"
                  />
                  <span dir="ltr" className="font-mono w-8 text-end text-emerald-200">
                    {Math.round(ambientMix.breeze * 100)}%
                  </span>
                </label>
                <label className="flex items-center gap-2 text-white/75">
                  <span className="shrink-0 w-24 truncate">{t.muezzinModal.ambientDrone}</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(ambientMix.drone * 100)}
                    onChange={(e) => {
                      const val = Number(e.target.value) / 100;
                      const nextMix = { ...ambientMix, drone: val };
                      setAmbientMix(nextMix);
                      audioEngine.setAmbientMix({ drone: val });
                      void setSetting('ambientMix', nextMix);
                    }}
                    className="flex-1 accent-amber-300"
                  />
                  <span dir="ltr" className="font-mono w-8 text-end text-amber-200">
                    {Math.round(ambientMix.drone * 100)}%
                  </span>
                </label>
              </div>
            </div>

            {(playbackNotice || audioState.isAdhanPlaying) && (
              <div className="px-3.5 py-3 rounded-2xl bg-amber-400/15 border border-amber-300/30 text-xs text-amber-100 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">
                    {playbackNotice || t.audioPill.adhanOf}
                  </span>
                  <div className="flex items-center gap-3 shrink-0">
                    {audioState.adhanDuration > 0 && (
                      <span dir="ltr" className="font-mono text-[11px] text-amber-200/90">
                        {formatAudioSec(audioState.adhanCurrentTime)} /{' '}
                        {formatAudioSec(audioState.adhanDuration)}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        audioEngine.stopAdhan();
                        setPlaybackNotice(null);
                      }}
                      className="text-amber-200 underline text-[11px]"
                    >
                      {t.audioPill.stop}
                    </button>
                  </div>
                </div>
                {audioState.adhanDuration > 0 && (
                  <div className="h-1.5 w-full rounded-full bg-black/25 overflow-hidden">
                    <div
                      className="h-full bg-amber-300 transition-all duration-200"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round((audioState.adhanCurrentTime / audioState.adhanDuration) * 100)
                        )}%`,
                      }}
                    />
                  </div>
                )}
              </div>
            )}

            {/* Volume & Full/Preview Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl bg-white/5 border border-white/10">
              <div className="flex items-center gap-2 flex-1 min-w-[180px]">
                <Volume1 className="w-4 h-4 text-amber-300 shrink-0" />
                <span className="text-[11px] text-white/75 shrink-0">{t.muezzinModal.volumeLabel}</span>
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={Math.round(audioState.adhanVolume * 100)}
                  onChange={(e) => {
                    const vol = Number(e.target.value) / 100;
                    audioEngine.setAdhanVolume(vol);
                    void setSetting('adhanVolume', vol);
                  }}
                  aria-label={t.muezzinModal.volumeLabel}
                  className="flex-1 accent-amber-300"
                />
                <span dir="ltr" className="font-mono text-[11px] text-white/70 w-8 text-end">
                  {Math.round(audioState.adhanVolume * 100)}%
                </span>
              </div>

              <button
                type="button"
                onClick={() => setFullLengthAdhan((v) => !v)}
                className={`px-3 py-1 rounded-full text-[11px] font-bold border transition ${
                  fullLengthAdhan
                    ? 'bg-emerald-400/20 border-emerald-300/45 text-emerald-100'
                    : 'bg-white/10 border-white/15 text-white/80'
                }`}
              >
                {fullLengthAdhan ? t.muezzinModal.playFull : t.muezzinModal.previewShort}
              </button>

              {onPreviewAdhanCeremony && (
                <button
                  type="button"
                  onClick={onPreviewAdhanCeremony}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/45 text-amber-100 transition"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {locale === 'fr'
                      ? 'Aperçu Cérémonie'
                      : locale === 'en'
                        ? 'Preview Ceremony'
                        : 'معاينة طقوس الأذان'}
                  </span>
                </button>
              )}
            </div>

            {/* Adhan Acoustic Profile Selector */}
            <div className="p-3.5 rounded-2xl bg-white/5 border border-white/15 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold text-amber-100 inline-flex items-center gap-1.5">
                  <Waves className="w-3.5 h-3.5 text-amber-300" />
                  <span>
                    {locale === 'fr'
                      ? 'Profil acoustique de l’Adhan'
                      : locale === 'en'
                        ? 'Adhan Acoustic Profile'
                        : 'الطابع الصوتي للأذان والتدرّج'}
                  </span>
                </div>
                <span className="text-[10px] text-white/55 font-mono">
                  {audioState.adhanAcousticPreset || 'natural'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {ADHAN_ACOUSTIC_PRESETS.map((preset) => {
                  const active = (audioState.adhanAcousticPreset || 'natural') === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => audioEngine.setAdhanAcousticPreset(preset.id as AdhanAcousticPresetId)}
                      className={`p-2.5 rounded-xl border text-start transition ${
                        active
                          ? 'bg-amber-400/20 border-amber-300/50 text-amber-50'
                          : 'bg-white/[0.04] border-white/10 text-white/75 hover:bg-white/10'
                      }`}
                    >
                      <div className="text-[11px] font-bold">
                        {locale === 'fr' ? preset.labelFr : locale === 'en' ? preset.labelEn : preset.labelAr}
                      </div>
                      <div className="text-[10px] opacity-70 mt-0.5 line-clamp-1">
                        {locale === 'fr' ? preset.descFr : locale === 'en' ? preset.descEn : preset.descAr}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Per-Prayer Muezzin Assignment Matrix */}
            <div className="p-3.5 rounded-2xl bg-white/5 border border-white/15 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold text-white">
                  {locale === 'fr'
                    ? 'Assigner le muezzin par prière'
                    : locale === 'en'
                      ? 'Assign Selected Muezzin per Prayer'
                      : 'تخصيص مؤذن مستقل لكل صلاة'}
                </div>
                <span className="text-[10px] text-amber-200/80">
                  {getLocalizedMuezzin(
                    MUEZZINS.find((m) => m.id === selectedMuezzinId) || MUEZZINS[0],
                    locale
                  ).name}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as FivePrayerKey[]).map((pk) => {
                  const assignedId = notificationSettings.perPrayer[pk]?.customMuezzinId;
                  const isAssignedHere = assignedId === selectedMuezzinId;
                  const isBlockedFajrOnly =
                    isFajrOnlyMuezzinId(selectedMuezzinId) && pk !== 'fajr';
                  const assignedMeta = assignedId
                    ? MUEZZINS.find((m) => m.id === assignedId)
                    : null;
                  return (
                    <button
                      key={pk}
                      type="button"
                      disabled={isBlockedFajrOnly}
                      onClick={() => {
                        if (isBlockedFajrOnly) return;
                        const nextCustom = isAssignedHere ? undefined : selectedMuezzinId;
                        onUpdateNotificationSettings({
                          ...notificationSettings,
                          perPrayer: {
                            ...notificationSettings.perPrayer,
                            [pk]: {
                              ...notificationSettings.perPrayer[pk],
                              customMuezzinId: nextCustom,
                            },
                          },
                        });
                      }}
                      className={`p-2 rounded-xl border text-center transition disabled:opacity-40 disabled:cursor-not-allowed ${
                        isAssignedHere
                          ? 'bg-emerald-400/20 border-emerald-300/50 text-emerald-100'
                          : assignedId
                            ? 'bg-amber-400/10 border-amber-300/30 text-amber-100'
                            : 'bg-white/[0.04] border-white/10 text-white/75 hover:bg-white/10'
                      }`}
                    >
                      <div className="text-[10px] font-bold">{getLocalizedPrayerName(pk, locale)}</div>
                      <div className="text-[9px] opacity-70 truncate mt-0.5">
                        {assignedMeta
                          ? getLocalizedMuezzin(assignedMeta, locale).name.split(' ')[0]
                          : locale === 'fr'
                            ? 'Défaut'
                            : locale === 'en'
                              ? 'Default'
                              : 'عام'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Muezzin Profiles List */}
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="text-xs font-bold text-white/75">
                  {t.muezzinModal.activeMuezzinTag}
                </h3>
                <span className="inline-flex items-center gap-1 text-[10px] text-emerald-300">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>Offline MP3 ({MUEZZINS.length})</span>
                </span>
              </div>
              <div className="space-y-2">
                {MUEZZINS.map((m) => {
                  const isSelected = m.fajrOnly ? Boolean(isFajrAdhan) : m.id === selectedMuezzinId;
                  const isPlaying =
                    audioState.isAdhanPlaying && audioState.currentMuezzinId === m.id;
                  const locM = getLocalizedMuezzin(m, locale);
                  return (
                    <div
                      key={m.id}
                      className={`flex items-center justify-between gap-2 rounded-2xl border transition ${
                        isSelected
                          ? m.fajrOnly
                            ? 'bg-indigo-400/20 border-indigo-300/45'
                            : 'bg-white/15 border-amber-300/45'
                          : 'bg-white/5 border-white/10 hover:bg-white/10'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (m.fajrOnly) {
                            if (!isFajrAdhan) {
                              onToggleFajrAdhan();
                            } else {
                              onSelectMuezzin(m.id);
                            }
                          } else {
                            onSelectMuezzin(m.id);
                          }
                        }}
                        aria-pressed={isSelected}
                        className="min-w-0 flex-1 p-3.5 text-start cursor-pointer rounded-s-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/70"
                      >
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-white">{locM.name}</span>
                          {m.fajrOnly && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/25 border border-indigo-300/40 text-indigo-100 font-bold">
                              {locale === 'fr'
                                ? 'Fajr uniquement'
                                : locale === 'en'
                                  ? 'Fajr Only'
                                  : 'لصلاة الفجر فقط'}
                            </span>
                          )}
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-white/80">
                            {locM.maqam}
                          </span>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-300/25 text-emerald-200">
                            MP3
                          </span>
                        </div>
                        <div className="text-xs text-white/70 mt-0.5">{locM.mosque}</div>
                        <p className="text-[11px] text-white/55 mt-1 line-clamp-1">
                          {locM.description}
                        </p>
                      </button>

                      <div className="pe-3.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handlePlayMuezzin(m)}
                          aria-label={isPlaying ? `${t.muezzinModal.stopAdhan} ${locM.name}` : `${t.muezzinModal.previewAdhan} ${locM.name}`}
                          className={`shrink-0 w-10 h-10 rounded-full flex items-center justify-center border transition ${
                            isPlaying
                              ? 'bg-amber-400 text-slate-950 border-amber-200'
                              : 'bg-white/10 hover:bg-white/20 text-white border-white/20'
                          }`}
                        >
                          {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Native Capacitor & Smart Pulse Notifications Scheduler */}
            <div className="p-4 rounded-2xl bg-white/5 border border-white/15 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Bell className="w-4 h-4 text-emerald-300 shrink-0" />
                  <div>
                    <div className="text-xs font-bold text-white">
                      {t.muezzinModal.notificationsTitle}
                    </div>
                    <div className="text-[11px] text-white/65">
                      {t.muezzinModal.notificationsDesc}
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={schedulingNotif}
                    onClick={() => void handleScheduleNotifications()}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition disabled:opacity-50 ${
                      notificationSettings.enabled
                        ? 'bg-emerald-400/25 border-emerald-300/45 text-emerald-100'
                        : 'bg-white/10 border-white/20 text-white hover:bg-white/20'
                    }`}
                  >
                    {notificationSettings.enabled
                      ? locale === 'fr'
                        ? 'Actif (Cliquer pour couper)'
                        : locale === 'en'
                          ? 'Armed ✓ (Tap to Pause)'
                          : 'مفعّل لـ ٧ أيام ✓ (إيقاف)'
                      : t.muezzinModal.scheduleNowBtn}
                  </button>
                  {onOpenSmartAlerts && (
                    <button
                      type="button"
                      onClick={onOpenSmartAlerts}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-xs font-bold text-amber-100 transition"
                    >
                      <Sliders className="w-3.5 h-3.5" />
                      <span>
                        {locale === 'fr'
                          ? 'Studio Smart Alertes'
                          : locale === 'en'
                            ? 'Smart Alerts Studio'
                            : 'استوديو نبض مِشكاة الذكي'}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {/* Granular quick toggles (now properly wired!) */}
              <div className="flex flex-wrap gap-2 text-[11px]">
                <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-white/85 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={notificationSettings.suhoorAlert}
                    onChange={(e) =>
                      onUpdateNotificationSettings({
                        ...notificationSettings,
                        suhoorAlert: e.target.checked,
                      })
                    }
                    className="accent-emerald-400"
                  />
                  <span>{t.muezzinModal.suhoorCheck}</span>
                </label>
                <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-white/85 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={notificationSettings.iftarAlert}
                    onChange={(e) =>
                      onUpdateNotificationSettings({
                        ...notificationSettings,
                        iftarAlert: e.target.checked,
                      })
                    }
                    className="accent-emerald-400"
                  />
                  <span>{t.muezzinModal.iftarCheck}</span>
                </label>
                <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-white/85 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={notificationSettings.athkarAlert}
                    onChange={(e) =>
                      onUpdateNotificationSettings({
                        ...notificationSettings,
                        athkarAlert: e.target.checked,
                      })
                    }
                    className="accent-emerald-400"
                  />
                  <span>{t.muezzinModal.athkarCheck}</span>
                </label>
              </div>

              {notifFeedback && (
                <p className="text-[11px] text-emerald-200/90 bg-emerald-500/10 rounded-xl px-3 py-1.5 border border-emerald-400/20">
                  {notifFeedback}
                </p>
              )}
            </div>

            {/* Calculation Method, Madhab & Circadian Phase Simulation */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-2">
                <label className="flex items-center gap-1.5 text-xs font-bold text-white/85">
                  <Compass className="w-3.5 h-3.5 text-amber-300" />
                  <span>{t.muezzinModal.calcMethodLabel}</span>
                </label>
                <select
                  value={method}
                  onChange={(e) => {
                    onChangeMethod(e.target.value as CalculationMethodId);
                    setOfficialReport(null);
                  }}
                  className="w-full rounded-xl bg-slate-900/90 border border-white/20 px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-300"
                >
                  {CALCULATION_METHODS.map((item) => (
                    <option key={item.id} value={item.id} className="bg-slate-900 text-white">
                      {getLocalizedMethodLabel(item.id, locale, item.labelAr)}
                    </option>
                  ))}
                </select>

                {method === 'CustomAngles' && onChangePrecisionConfig && (
                  <div className="grid grid-cols-2 gap-2 pt-1.5 text-[11px]">
                    <label className="space-y-1">
                      <span className="text-amber-200 font-bold block">
                        {locale === 'fr' ? 'Angle Fajr (°)' : locale === 'en' ? 'Fajr Angle (°)' : 'زاوية الفجر (°)'}
                      </span>
                      <input
                        type="number"
                        step="0.1"
                        min={9}
                        max={24}
                        value={precisionDraft.fajrAngle ?? String(precisionConfig.customFajrAngle)}
                        onChange={(e) => {
                          const raw = e.target.value;
                          setPrecisionDraft((d) => ({ ...d, fajrAngle: raw }));
                          const parsed = Number(raw);
                          if (raw.trim() !== '' && Number.isFinite(parsed) && parsed >= 9 && parsed <= 24) {
                            onChangePrecisionConfig({
                              ...precisionConfigRef.current,
                              customFajrAngle: parsed,
                            });
                          }
                        }}
                        onBlur={() => setPrecisionDraft((d) => ({ ...d, fajrAngle: undefined }))}
                        className="w-full rounded-lg bg-slate-950 border border-white/20 px-2.5 py-1 font-mono text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-amber-200 font-bold block">
                        {locale === 'fr' ? 'Angle Isha (°)' : locale === 'en' ? 'Isha Angle (°)' : 'زاوية العشاء (°)'}
                      </span>
                      <input
                        type="number"
                        step="0.1"
                        min={9}
                        max={24}
                        value={precisionDraft.ishaAngle ?? String(precisionConfig.customIshaAngle)}
                        onChange={(e) => {
                          const raw = e.target.value;
                          setPrecisionDraft((d) => ({ ...d, ishaAngle: raw }));
                          const parsed = Number(raw);
                          if (raw.trim() !== '' && Number.isFinite(parsed) && parsed >= 9 && parsed <= 24) {
                            onChangePrecisionConfig({
                              ...precisionConfigRef.current,
                              customIshaAngle: parsed,
                            });
                          }
                        }}
                        onBlur={() => setPrecisionDraft((d) => ({ ...d, ishaAngle: undefined }))}
                        className="w-full rounded-lg bg-slate-950 border border-white/20 px-2.5 py-1 font-mono text-white"
                      />
                    </label>
                  </div>
                )}
              </div>

              <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-2">
                <span className="block text-xs font-bold text-white/85">
                  {t.muezzinModal.madhabLabel}
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onChangeMadhab('shafi')}
                    className={`py-2 px-2 rounded-xl text-xs font-semibold border transition ${
                      madhab === 'shafi'
                        ? 'bg-amber-400/20 border-amber-300/45 text-amber-100'
                        : 'bg-white/5 border-white/10 text-white/70'
                    }`}
                  >
                    {t.muezzinModal.madhabJumhur}
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeMadhab('hanafi')}
                    className={`py-2 px-2 rounded-xl text-xs font-semibold border transition ${
                      madhab === 'hanafi'
                        ? 'bg-amber-400/20 border-amber-300/45 text-amber-100'
                        : 'bg-white/5 border-white/10 text-white/70'
                    }`}
                  >
                    {t.muezzinModal.madhabHanafi}
                  </button>
                </div>
              </div>
            </div>

            {/* Ultra-Precision Astronomical Lab & Live Official Ministry Verification */}
            {onChangePrecisionConfig && (
              <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-950/50 via-slate-900/70 to-amber-950/35 border border-emerald-300/35 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs sm:text-sm font-extrabold text-emerald-100 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                      <span>
                        {locale === 'fr'
                          ? 'Laboratoire de Précision Astronomique & Conformité Officielle'
                          : locale === 'en'
                            ? 'Ultra-Precision Astronomical & Official Ministry Lab'
                            : 'مختبر الدقة الفلكية الفائقة والمطابقة الوزارية الرسمية'}
                      </span>
                    </div>
                    {schedule.astronomyDiagnostics && (
                      <div dir="ltr" className="text-[10px] font-mono text-white/70 mt-0.5">
                        Lat {schedule.coordinates.latitude.toFixed(4)}° • Lon{' '}
                        {schedule.coordinates.longitude.toFixed(4)}° • Fajr{' '}
                        {schedule.astronomyDiagnostics.fajrAngle}° / Isha{' '}
                        {schedule.astronomyDiagnostics.ishaAngleLabel} • EoT{' '}
                        {schedule.astronomyDiagnostics.equationOfTimeMin > 0 ? '+' : ''}
                        {schedule.astronomyDiagnostics.equationOfTimeMin}m • Decl{' '}
                        {schedule.astronomyDiagnostics.solarDeclinationDeg}°
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={verifyingOfficial}
                    onClick={async () => {
                      const reqId = ++verifyReqRef.current;
                      setVerifyingOfficial(true);
                      setVerifyError(null);
                      try {
                        const rep = await verifyScheduleAgainstOfficialReference({
                          schedule,
                          madhab,
                        });
                        if (reqId !== verifyReqRef.current) return;
                        if (rep) {
                          setOfficialReport(rep);
                        } else {
                          setVerifyError(
                            locale === 'fr'
                              ? 'Vérifiez la connexion Internet pour comparer avec le serveur officiel.'
                              : locale === 'en'
                                ? 'Connect to the internet to run live reference comparison.'
                                : 'تأكد من الاتصال بالإنترنت لإجراء الفحص الحي مع المرصد المرجعي.'
                          );
                        }
                      } catch {
                        if (reqId !== verifyReqRef.current) return;
                        setVerifyError(
                          locale === 'fr'
                            ? 'Vérifiez la connexion Internet pour comparer avec le serveur officiel.'
                            : locale === 'en'
                              ? 'Connect to the internet to run live reference comparison.'
                              : 'تأكد من الاتصال بالإنترنت لإجراء الفحص الحي مع المرصد المرجعي.'
                        );
                      } finally {
                        if (reqId === verifyReqRef.current) setVerifyingOfficial(false);
                      }
                    }}
                    className="px-3 py-1.5 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/45 text-[11px] font-extrabold text-amber-100 transition"
                  >
                    {verifyingOfficial
                      ? locale === 'fr'
                        ? 'Vérification...'
                        : locale === 'en'
                          ? 'Checking...'
                          : 'يفحص الرزنامة...'
                      : locale === 'fr'
                        ? 'Comparer au calendrier officiel'
                        : locale === 'en'
                          ? 'Verify Official Calendar'
                          : 'فحص المطابقة مع المرصد الرسمي'}
                  </button>
                </div>

                {/* 3 Precision Rounding Modes */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                  {(
                    [
                      {
                        id: 'official' as PrayerRoundingMode,
                        ar: 'الرزنامة الرسمية للدولة',
                        fr: 'Calendrier Officiel',
                        en: 'Official Calendar Rounding',
                      },
                      {
                        id: 'sharia_precaution' as PrayerRoundingMode,
                        ar: 'احتياط شرعي يقيني (جبر الثواني)',
                        fr: 'Précaution Sharia (Plafond)',
                        en: 'Sharia Precautionary Safe',
                      },
                      {
                        id: 'exact_seconds' as PrayerRoundingMode,
                        ar: 'دقة فلكية بالثانية (HH:MM:SS)',
                        fr: 'Seconde Exacte (HH:MM:SS)',
                        en: 'Exact Seconds (HH:MM:SS)',
                      },
                    ] as const
                  ).map((rm) => {
                    const active = precisionConfig.roundingMode === rm.id;
                    return (
                      <button
                        key={rm.id}
                        type="button"
                        onClick={() =>
                          onChangePrecisionConfig({
                            ...precisionConfig,
                            roundingMode: rm.id,
                          })
                        }
                        className={`px-3 py-2 rounded-xl border text-[11px] font-bold transition ${
                          active
                            ? 'bg-emerald-500/25 border-emerald-300/55 text-emerald-50'
                            : 'bg-black/30 border-white/10 text-white/75 hover:bg-white/10'
                        }`}
                      >
                        {locale === 'fr' ? rm.fr : locale === 'en' ? rm.en : rm.ar}
                      </button>
                    );
                  })}
                </div>

                {/* Topographic Elevation Dip Toggle & DEM Fetcher */}
                <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-black/30 border border-white/10 text-[11px]">
                  <label className="inline-flex items-center gap-2 text-white/85 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={precisionConfig.useElevationDip}
                      onChange={(e) =>
                        onChangePrecisionConfig({
                          ...precisionConfig,
                          useElevationDip: e.target.checked,
                        })
                      }
                      className="accent-emerald-400"
                    />
                    <span>
                      {locale === 'fr'
                        ? 'Correction d’altitude topographique (montagnes / tours)'
                        : locale === 'en'
                          ? 'Topographic Elevation Horizon Dip (mountains / high-rise)'
                          : 'تصحيح انخفاض الأفق بالارتفاع عن سطح البحر (للمناطق الجبلية المرتفعة)'}
                    </span>
                  </label>

                  {precisionConfig.useElevationDip && (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={0}
                        max={5500}
                        placeholder={String(schedule.astronomyDiagnostics?.elevationMeters ?? 0)}
                        value={
                          precisionDraft.elevation ??
                          String(
                            precisionConfig.customElevationMeters ??
                              schedule.astronomyDiagnostics?.elevationMeters ??
                              0
                          )
                        }
                        onChange={(e) => {
                          const raw = e.target.value;
                          setPrecisionDraft((d) => ({ ...d, elevation: raw }));
                          const parsed = Number(raw);
                          if (raw.trim() !== '' && Number.isFinite(parsed)) {
                            onChangePrecisionConfig({
                              ...precisionConfigRef.current,
                              customElevationMeters: Math.max(0, Math.min(5500, parsed)),
                            });
                          }
                        }}
                        onBlur={() => setPrecisionDraft((d) => ({ ...d, elevation: undefined }))}
                        className="w-20 rounded-lg bg-slate-950 border border-white/20 px-2 py-1 font-mono text-center text-amber-200"
                      />
                      <span className="text-white/65">m</span>
                      <button
                        type="button"
                        disabled={fetchingElev}
                        onClick={async () => {
                          const reqId = ++elevReqRef.current;
                          setFetchingElev(true);
                          try {
                            const dem = await fetchTerrainElevationMeters(
                              schedule.coordinates.latitude,
                              schedule.coordinates.longitude
                            );
                            if (reqId !== elevReqRef.current) return;
                            if (dem !== null) {
                              setPrecisionDraft((d) => ({ ...d, elevation: undefined }));
                              onChangePrecisionConfig({
                                ...precisionConfigRef.current,
                                customElevationMeters: dem,
                              });
                            }
                          } finally {
                            if (reqId === elevReqRef.current) setFetchingElev(false);
                          }
                        }}
                        className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[10px] font-bold text-emerald-200"
                      >
                        {fetchingElev
                          ? '...'
                          : locale === 'fr'
                            ? 'Auto DEM'
                            : locale === 'en'
                              ? 'Auto DEM'
                              : 'قياس الارتفاع آلياً'}
                      </button>
                      {(schedule.astronomyDiagnostics?.elevationShiftSec ?? 0) !== 0 && (
                        <span className="text-emerald-300 font-mono" dir="ltr">
                          {schedule.astronomyDiagnostics!.elevationShiftSec > 0 ? '+' : ''}
                          {schedule.astronomyDiagnostics?.elevationShiftSec}s
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* v6.4 Bennett Atmospheric Refraction (Pressure & Temperature) */}
                <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-black/30 border border-white/10 text-[11px]">
                  <label className="inline-flex items-center gap-2 text-white/85 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(precisionConfig.useAtmosphericRefraction)}
                      onChange={(e) =>
                        onChangePrecisionConfig({
                          ...precisionConfig,
                          useAtmosphericRefraction: e.target.checked,
                        })
                      }
                      className="accent-sky-400"
                    />
                    <span>
                      {locale === 'fr'
                        ? 'Réfraction atmosphérique (pression & température locales)'
                        : locale === 'en'
                          ? 'Atmospheric Refraction (local barometric pressure & temp)'
                          : locale === 'tr'
                            ? 'Atmosferik Kırılma Düzeltmesi (Basınç & Sıcaklık)'
                            : locale === 'id'
                              ? 'Refraksi Atmosfer (Tekanan & Suhu Lokal)'
                              : locale === 'ur'
                                ? 'فضائی انعطاف (مقامی دباؤ اور درجہ حرارت)'
                                : 'تصحيح الانكسار الجوي الفلكي (الضغط الجوي والحرارة المحلية)'}
                    </span>
                  </label>

                  {precisionConfig.useAtmosphericRefraction && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <input
                        type="number"
                        min={650}
                        max={1080}
                        value={precisionDraft.pressure ?? String(precisionConfig.pressureHpa ?? 1010)}
                        onChange={(e) => {
                          const raw = e.target.value;
                          setPrecisionDraft((d) => ({ ...d, pressure: raw }));
                          const parsed = Number(raw);
                          if (raw.trim() !== '' && Number.isFinite(parsed) && parsed >= 650 && parsed <= 1080) {
                            onChangePrecisionConfig({
                              ...precisionConfigRef.current,
                              pressureHpa: parsed,
                            });
                          }
                        }}
                        onBlur={() => setPrecisionDraft((d) => ({ ...d, pressure: undefined }))}
                        className="w-16 rounded-lg bg-slate-950 border border-white/20 px-1.5 py-1 font-mono text-center text-sky-200"
                      />
                      <span className="text-white/60 text-[10px]">hPa</span>
                      <input
                        type="number"
                        min={-40}
                        max={60}
                        value={precisionDraft.temp ?? String(precisionConfig.temperatureC ?? 15)}
                        onChange={(e) => {
                          const raw = e.target.value;
                          setPrecisionDraft((d) => ({ ...d, temp: raw }));
                          const parsed = Number(raw);
                          if (raw.trim() !== '' && Number.isFinite(parsed) && parsed >= -40 && parsed <= 60) {
                            onChangePrecisionConfig({
                              ...precisionConfigRef.current,
                              temperatureC: parsed,
                            });
                          }
                        }}
                        onBlur={() => setPrecisionDraft((d) => ({ ...d, temp: undefined }))}
                        className="w-14 rounded-lg bg-slate-950 border border-white/20 px-1.5 py-1 font-mono text-center text-amber-200"
                      />
                      <span className="text-white/60 text-[10px]">°C</span>
                      <button
                        type="button"
                        disabled={fetchingBaro}
                        onClick={async () => {
                          const reqId = ++baroReqRef.current;
                          setFetchingBaro(true);
                          try {
                            const baro = await fetchLocalBarometricWeather(
                              schedule.coordinates.latitude,
                              schedule.coordinates.longitude
                            );
                            if (reqId !== baroReqRef.current) return;
                            if (baro) {
                              setPrecisionDraft((d) => ({
                                ...d,
                                pressure: undefined,
                                temp: undefined,
                              }));
                              onChangePrecisionConfig({
                                ...precisionConfigRef.current,
                                pressureHpa: baro.pressureHpa,
                                temperatureC: baro.temperatureC,
                              });
                            }
                          } finally {
                            if (reqId === baroReqRef.current) setFetchingBaro(false);
                          }
                        }}
                        className="px-2 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-300/30 text-[10px] font-bold text-sky-200"
                      >
                        {fetchingBaro ? '...' : locale === 'ar' ? 'مزامنة الطقس آلياً' : 'Auto Sync'}
                      </button>
                      {schedule.astronomyDiagnostics?.atmosphericRefractionArcmin && (
                        <span className="text-sky-300 font-mono text-[10px]" dir="ltr">
                          {schedule.astronomyDiagnostics.atmosphericRefractionArcmin}&apos;
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* v6.4 Shafaq (Twilight) & Polar Circle Resolution */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                  <div className="p-2.5 rounded-xl bg-black/30 border border-white/10">
                    <div className="text-white/70 font-semibold mb-1.5">
                      {locale === 'ar' ? 'قاعدة الشفق (العشاء)' : 'Shafaq (Twilight Rule)'}
                    </div>
                    <select
                      value={precisionConfig.shafaqRule ?? 'general'}
                      onChange={(e) =>
                        onChangePrecisionConfig({
                          ...precisionConfig,
                          shafaqRule: e.target.value as ShafaqRuleId,
                        })
                      }
                      className="w-full rounded-lg bg-slate-950 border border-white/20 px-2 py-1.5 text-white text-[11px]"
                    >
                      <option value="general">{locale === 'ar' ? 'عام (افتراضي فلكي)' : 'General (Standard)'}</option>
                      <option value="ahmer">{locale === 'ar' ? 'الشفق الأحمر (الجمهور)' : 'Ahmer (Red Twilight)'}</option>
                      <option value="abyad">{locale === 'ar' ? 'الشفق الأبيض (أبو حنيفة)' : 'Abyad (White Twilight)'}</option>
                    </select>
                  </div>

                  <div className="p-2.5 rounded-xl bg-black/30 border border-white/10">
                    <div className="text-white/70 font-semibold mb-1.5">
                      {locale === 'ar' ? 'معالجة الدوائر القطبية' : 'Polar Circle Resolution'}
                    </div>
                    <select
                      value={precisionConfig.polarResolution ?? 'aqrabBalad'}
                      onChange={(e) =>
                        onChangePrecisionConfig({
                          ...precisionConfig,
                          polarResolution: e.target.value as PolarResolutionId,
                        })
                      }
                      className="w-full rounded-lg bg-slate-950 border border-white/20 px-2 py-1.5 text-white text-[11px]"
                    >
                      <option value="aqrabBalad">{locale === 'ar' ? 'أقرب بلد معتدل (Aqrab Balad)' : 'Nearest Latitude (Aqrab Balad)'}</option>
                      <option value="aqrabYaum">{locale === 'ar' ? 'أقرب يوم معتدل (Aqrab Yaum)' : 'Nearest Normal Day (Aqrab Yaum)'}</option>
                      <option value="unresolved">{locale === 'ar' ? 'فلكي بحت دون تقدير' : 'Unresolved (Strict)'}</option>
                    </select>
                  </div>
                </div>

                {/* v6.4 Forbidden Prayer Windows (Makruh) & Duha / Imsak Precision Strip */}
                <div className="p-2.5 rounded-xl bg-black/35 border border-amber-300/20 text-[10.5px] space-y-1.5">
                  <div className="flex items-center justify-between text-amber-200 font-bold">
                    <span>
                      {locale === 'ar'
                        ? 'النوافذ الشرعية الدقيقة (الإمساك · الضحى · أوقات النهي)'
                        : 'Precision Sharia Windows (Imsak · Duha · Prohibited)'}
                    </span>
                    {schedule.astronomyDiagnostics?.qiblaMagneticDeclinationDeg !== undefined && (
                      <span className="font-mono text-white/65" dir="ltr">
                        MagDecl {schedule.astronomyDiagnostics.qiblaMagneticDeclinationDeg > 0 ? '+' : ''}
                        {schedule.astronomyDiagnostics.qiblaMagneticDeclinationDeg}°
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 font-mono">
                    <div className="px-2 py-1 rounded-lg bg-white/5 border border-white/10">
                      <div className="text-[9px] text-white/60 font-sans">
                        {locale === 'ar' ? 'الإمساك الاحتياطي' : 'Imsak'}
                      </div>
                      <div className="text-amber-200 font-bold">
                        {formatClockAr(new Date(schedule.prayers.fajr.getTime() - 10 * 60_000), schedule.coordinates.timeZone)}
                      </div>
                    </div>
                    <div className="px-2 py-1 rounded-lg bg-white/5 border border-white/10">
                      <div className="text-[9px] text-white/60 font-sans">
                        {locale === 'ar' ? 'بداية الضحى' : 'Duha Start'}
                      </div>
                      <div className="text-emerald-200 font-bold">
                        {formatClockAr(solarWindows.duhaStart, schedule.coordinates.timeZone)}
                      </div>
                    </div>
                    <div className="px-2 py-1 rounded-lg bg-white/5 border border-white/10">
                      <div className="text-[9px] text-white/60 font-sans">
                        {locale === 'ar' ? 'نهي الاستواء (الزوال)' : 'Zawal Prohib.'}
                      </div>
                      <div className="text-rose-200 font-bold">
                        {formatClockAr(solarWindows.zawalStart, schedule.coordinates.timeZone)}–{formatClockAr(solarWindows.zawalEnd, schedule.coordinates.timeZone)}
                      </div>
                    </div>
                    <div className="px-2 py-1 rounded-lg bg-white/5 border border-white/10">
                      <div className="text-[9px] text-white/60 font-sans">
                        {locale === 'ar' ? 'نهي ما قبل الغروب' : 'Pre-Sunset'}
                      </div>
                      <div className="text-rose-200 font-bold">
                        {formatClockAr(solarWindows.preMaghribProhibitedStart, schedule.coordinates.timeZone)}–{formatClockAr(schedule.prayers.maghrib, schedule.coordinates.timeZone)}
                      </div>
                    </div>
                  </div>
                </div>

                {verifyError && (
                  <div className="text-[11px] text-amber-200">{verifyError}</div>
                )}

                {officialReport && (
                  <div className="p-3 rounded-2xl bg-black/45 border border-emerald-300/30 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-extrabold text-emerald-200">
                        {officialReport.isExactMatch
                          ? locale === 'fr'
                            ? `✓ Concordance officielle vérifiée (${officialReport.authorityName})`
                            : locale === 'en'
                              ? `✓ Verified Match (${officialReport.authorityName})`
                              : `✓ متطابق مع المرجع الرسمي (${officialReport.authorityName})`
                          : `${officialReport.authorityName}`}
                      </span>

                      {officialReport.maxAbsDiffMinutes > 0 && onChangeAdjustments && (
                        <button
                          type="button"
                          onClick={() => {
                            onChangeAdjustments(officialReport.suggestedAdjustments);
                            setOfficialReport(null);
                          }}
                          className="px-2.5 py-1 rounded-full bg-amber-400/25 hover:bg-amber-400/35 border border-amber-300/50 text-[10px] font-extrabold text-amber-50"
                        >
                          {locale === 'fr'
                            ? 'Synchroniser exactement (0 min)'
                            : locale === 'en'
                              ? 'Auto-Align to Exact Minute'
                              : 'مطابقة الفوارق للدقيقة الصفرية تلقائياً'}
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 text-center">
                      {officialReport.rows.map((r) => (
                        <div
                          key={r.key}
                          className="p-2 rounded-xl bg-white/[0.04] border border-white/10 space-y-0.5"
                        >
                          <div className="text-[10px] font-bold text-white/75">
                            {getLocalizedPrayerName(r.key, locale)}
                          </div>
                          <div dir="ltr" className="text-xs font-mono font-bold text-white">
                            {r.mishkahTime}
                          </div>
                          <div dir="ltr" className="text-[10px] font-mono text-emerald-300">
                            {r.diffMinutes === 0
                              ? '✓ 0m'
                              : `${r.officialTime} (${r.diffMinutes > 0 ? `+${r.diffMinutes}` : r.diffMinutes}m)`}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* High Latitude Rules, Hijri Lunar Sighting Offset & Prayer Minute Adjustments */}
            <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <span className="block text-xs font-bold text-white/85 mb-1.5">
                    {t.muezzinModal.highLatLabel}
                  </span>
                  <select
                    value={highLatitudeRule}
                    onChange={(e) =>
                      onChangeHighLatitudeRule?.(e.target.value as HighLatitudeRuleId)
                    }
                    className="w-full rounded-xl bg-slate-900/90 border border-white/20 px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-300"
                  >
                    {HIGH_LATITUDE_RULES.map((r) => (
                      <option key={r.id} value={r.id} className="bg-slate-900 text-white">
                        {getLocalizedHighLatLabel(r.id, locale, r.labelAr)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <span className="block text-xs font-bold text-white/85 mb-1.5">
                    {t.muezzinModal.hijriOffsetLabel}
                  </span>
                  <div className="flex items-center justify-between rounded-xl bg-slate-900/75 border border-white/15 px-2.5 py-1.5">
                    <button
                      type="button"
                      aria-label={`- ${t.muezzinModal.hijriOffsetLabel}`}
                      onClick={() =>
                        onChangeHijriOffsetDays?.(Math.max(-2, hijriOffsetDays - 1))
                      }
                      className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 active:scale-90 text-sm font-bold text-white touch-manipulation"
                    >
                      −
                    </button>
                    <span className="text-xs font-mono text-amber-200" dir="ltr">
                      {hijriOffsetDays > 0 ? `+${hijriOffsetDays}` : hijriOffsetDays} {t.muezzinModal.dayUnit}
                    </span>
                    <button
                      type="button"
                      aria-label={`+ ${t.muezzinModal.hijriOffsetLabel}`}
                      onClick={() =>
                        onChangeHijriOffsetDays?.(Math.min(2, hijriOffsetDays + 1))
                      }
                      className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 active:scale-90 text-sm font-bold text-white touch-manipulation"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              {onChangeAdjustments && (
                <div className="pt-2 border-t border-white/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-white/75">
                      {t.muezzinModal.adjustmentsHint}
                    </span>
                    <button
                      type="button"
                      onClick={() => onChangeAdjustments(DEFAULT_PRAYER_ADJUSTMENTS)}
                      className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 hover:bg-white/20 text-white/75"
                    >
                      {t.muezzinModal.resetAll}
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                    {(['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const).map((key) => {
                      const val = adjustments[key] ?? 0;
                      const pName = getLocalizedPrayerName(key, locale);
                      return (
                        <div
                          key={key}
                          className="rounded-xl bg-black/25 border border-white/10 p-2 text-center"
                        >
                          <div className="text-[11px] text-white/70 font-semibold">{pName}</div>
                          <div className="flex items-center justify-between gap-1 mt-1.5">
                            <button
                              type="button"
                              aria-label={`- ${pName}`}
                              onClick={() =>
                                onChangeAdjustments({
                                  ...adjustments,
                                  [key]: Math.max(-15, val - 1),
                                })
                              }
                              className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 active:scale-90 text-sm font-bold text-white touch-manipulation"
                            >
                              −
                            </button>
                            <span className="font-mono text-xs text-amber-200" dir="ltr">
                              {val > 0 ? `+${val}` : val}
                            </span>
                            <button
                              type="button"
                              aria-label={`+ ${pName}`}
                              onClick={() =>
                                onChangeAdjustments({
                                  ...adjustments,
                                  [key]: Math.min(15, val + 1),
                                })
                              }
                              className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 active:scale-90 text-sm font-bold text-white touch-manipulation"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Circadian Bioluminescence Phase Previewer */}
            <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white/85">
                  {t.muezzinModal.circadianTitle}
                </span>
                <span className="text-[11px] font-mono text-white/60" dir="ltr">
                  {t.muezzinModal.solarAltLabel}: {schedule.solarElevationDeg.toFixed(1)}°
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {PHASE_KEYS.map((phaseKey) => {
                  const active =
                    (phaseKey === 'auto' && phaseOverride === null) ||
                    phaseOverride === phaseKey;
                  return (
                    <button
                      key={phaseKey}
                      type="button"
                      onClick={() =>
                        onChangePhaseOverride(phaseKey === 'auto' ? null : phaseKey)
                      }
                      className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition ${
                        active
                          ? 'bg-white/25 border-white/45 text-white'
                          : 'bg-white/5 border-white/10 text-white/70 hover:bg-white/10'
                      }`}
                    >
                      {t.muezzinModal.phases[phaseKey]}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 7-Day Upcoming Astronomical Timetable Preview */}
            <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-200">
                <CalendarDays className="w-4 h-4" />
                <span>{t.muezzinModal.weeklyTitlePrefix} — {localizedScheduleCity}</span>
              </div>
              <div className="overflow-x-auto -mx-1 px-1">
                <table className="w-full min-w-[440px] text-[11px] text-center border-collapse whitespace-nowrap">
                  <thead>
                    <tr className="text-white/60 border-b border-white/10">
                      <th className="py-1.5 text-start font-semibold">{t.muezzinModal.dateCol}</th>
                      <th className="py-1.5 font-semibold">{getLocalizedPrayerName('fajr', locale)}</th>
                      <th className="py-1.5 font-semibold">{getLocalizedPrayerName('sunrise', locale)}</th>
                      <th className="py-1.5 font-semibold">{getLocalizedPrayerName('dhuhr', locale)}</th>
                      <th className="py-1.5 font-semibold">{getLocalizedPrayerName('asr', locale)}</th>
                      <th className="py-1.5 font-semibold">{getLocalizedPrayerName('maghrib', locale)}</th>
                      <th className="py-1.5 font-semibold">{getLocalizedPrayerName('isha', locale)}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {weeklyRows.map((row) => (
                        <tr
                          key={row.dateKey}
                          className="border-b border-white/5 text-white/85 font-mono"
                        >
                          <td className="py-1.5 text-start font-sans text-white/80">
                            {new Intl.DateTimeFormat(intlLocale, {
                              weekday: 'short',
                              day: 'numeric',
                              month: 'short',
                              timeZone: schedule.coordinates.timeZone || undefined,
                            }).format(new Date(row.dhuhr))}
                          </td>
                          <td className="py-1.5">{formatClockAr(new Date(row.fajr), schedule.coordinates.timeZone)}</td>
                          <td className="py-1.5">{formatClockAr(new Date(row.sunrise), schedule.coordinates.timeZone)}</td>
                          <td className="py-1.5">{formatClockAr(new Date(row.dhuhr), schedule.coordinates.timeZone)}</td>
                          <td className="py-1.5">{formatClockAr(new Date(row.asr), schedule.coordinates.timeZone)}</td>
                          <td className="py-1.5 text-amber-200">{formatClockAr(new Date(row.maghrib), schedule.coordinates.timeZone)}</td>
                          <td className="py-1.5">{formatClockAr(new Date(row.isha), schedule.coordinates.timeZone)}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </LiquidGlassSurface>
      </div>
    </div>
  );
});
