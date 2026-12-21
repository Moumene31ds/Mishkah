'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Compass, ExternalLink, Moon, Navigation, X } from 'lucide-react';
import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import { useLiquidGlass } from '@/components/LiquidGlassProvider';
import { audioEngine } from '@/lib/audioEngine';
import {
  estimateMagneticDeclinationDeg,
  getLocalizedMoonPhaseName,
  type PrayerScheduleSnapshot,
} from '@/lib/prayerEngine';
import { computeDistanceToKaabaKm } from '@/lib/locationEngine';
import {
  startNativeQiblaSensor,
  stopNativeQiblaSensor,
} from '@/lib/osFeaturesEngine';
import { formatLocalizedNumber, useI18n } from '@/lib/i18n';

interface ARQiblaCompassProps {
  open: boolean;
  onClose: () => void;
  schedule: PrayerScheduleSnapshot;
}

function normalizeAngleDelta(target: number, current: number): number {
  return ((target - current + 540) % 360) - 180;
}

/**
 * Computes tilt-compensated compass heading (0..360° clockwise from North)
 * from W3C DeviceOrientation Euler angles (alpha, beta, gamma) so holding the phone
 * upright for AR camera viewing doesn't suffer 180° gimbal flip!
 */
function computeTiltCompensatedHeading(
  alphaDeg: number,
  betaDeg: number,
  gammaDeg: number,
  screenAngleDeg: number
): number {
  const rad = Math.PI / 180;
  const a = alphaDeg * rad;
  const b = betaDeg * rad;
  const g = gammaDeg * rad;

  const cA = Math.cos(a);
  const sA = Math.sin(a);
  const cB = Math.cos(b);
  const sB = Math.sin(b);
  const cG = Math.cos(g);
  const sG = Math.sin(g);

  const flatHeading = (360 - alphaDeg + screenAngleDeg + 360) % 360;
  // Restrict upright back-camera projection strictly to forward tilt (betaDeg > 25°)
  // so tilting slightly backward never triggers a 180° gimbal flip!
  if (betaDeg <= 25) {
    return flatHeading;
  }

  // Upright back-camera normal (-Z_device) projected onto horizontal ENU plane.
  // -Z_device is perpendicular to the screen so it is already invariant to portrait/landscape rotation (no + screenAngleDeg!).
  const vx = -cA * sG - sA * sB * cG;
  const vy = -sA * sG + cA * sB * cG;
  const uprightHeading = (((Math.atan2(vx, vy) * 180) / Math.PI) + 360) % 360;
  if (betaDeg >= 55) {
    return uprightHeading;
  }

  // Smooth circular blend across 25°..55° forward tilt so there is zero jump
  const t = (betaDeg - 25) / 30;
  const fRad = flatHeading * rad;
  const uRad = uprightHeading * rad;
  const bx = (1 - t) * Math.sin(fRad) + t * Math.sin(uRad);
  const by = (1 - t) * Math.cos(fRad) + t * Math.cos(uRad);
  return (((Math.atan2(bx, by) * 180) / Math.PI) + 360) % 360;
}

export const ARQiblaCompass = React.memo(function ARQiblaCompass({ open, onClose, schedule }: ARQiblaCompassProps) {
  const { locale, t } = useI18n();
  const isAr = locale === 'ar';
  const isFr = locale === 'fr';
  const L = (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [viewMode, setViewMode] = useState<'dial' | 'ar'>('dial');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  // Start deliberately off-axis so we NEVER falsely chime "aligned" before sensors lock!
  const [heading, setHeading] = useState<number>(() =>
    Math.round((schedule.qiblaBearing + 135) % 360)
  );
  const [pitchDeg, setPitchDeg] = useState<number>(15);
  const [hasLiveSensor, setHasLiveSensor] = useState(false);
  const [manualMoved, setManualMoved] = useState(false);
  const [manualOverride, setManualOverride] = useState(false);
  const [applyDeclination, setApplyDeclination] = useState(true);
  const [sensorKind, setSensorKind] = useState<'none' | 'absolute' | 'relative'>('none');
  const [nativeCompassActive, setNativeCompassActive] = useState(false);
  const [iosTrueNorthActive, setIosTrueNorthActive] = useState(false);
  const [sensorLowAccuracy, setSensorLowAccuracy] = useState(false);
  const { gyroGranted, requestGyroPermission } = useLiquidGlass();
  const lastAlignedRef = useRef(false);
  const hasAbsoluteCompassRef = useRef(false);
  const smoothedHeadingRef = useRef<number | null>(null);
  const manualOverrideRef = useRef(manualOverride);
  const applyDeclinationRef = useRef(applyDeclination);
  const celestialDomeLabelRef = useRef(t.qiblaModal.celestialDome);
  const [dialRotationDeg, setDialRotationDeg] = useState<number>(() =>
    -Math.round((schedule.qiblaBearing + 135) % 360)
  );

  useEffect(() => {
    manualOverrideRef.current = manualOverride;
  }, [manualOverride]);

  useEffect(() => {
    applyDeclinationRef.current = applyDeclination;
  }, [applyDeclination]);

  useEffect(() => {
    celestialDomeLabelRef.current = t.qiblaModal.celestialDome;
  }, [t.qiblaModal.celestialDome]);

  // Accumulate shortest-arc rotation so crossing 359° -> 0° never spins 359° backwards
  useEffect(() => {
    setDialRotationDeg((prev) => {
      const target = -heading;
      const currentMod = ((prev % 360) + 360) % 360;
      const targetMod = ((target % 360) + 360) % 360;
      const delta = normalizeAngleDelta(targetMod, currentMod);
      return prev + delta;
    });
  }, [heading]);

  const magneticDeclinationDeg = useMemo(
    () =>
      estimateMagneticDeclinationDeg(
        schedule.coordinates.latitude,
        schedule.coordinates.longitude
      ),
    [schedule.coordinates.latitude, schedule.coordinates.longitude]
  );

  const kaabaDistanceKm = useMemo(
    () =>
      computeDistanceToKaabaKm(
        schedule.coordinates.latitude,
        schedule.coordinates.longitude
      ),
    [schedule.coordinates.latitude, schedule.coordinates.longitude]
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  // Start rear camera stream ONLY when user activates Live AR Camera mode (`viewMode === 'ar'`)
  useEffect(() => {
    if (!open || viewMode !== 'ar') {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((tr) => tr.stop());
        streamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
      setCameraActive(false);
      return;
    }
    let cancelled = false;

    const startCam = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(celestialDomeLabelRef.current);
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        if (cancelled) {
          stream.getTracks().forEach((tr) => tr.stop());
          if (videoRef.current) videoRef.current.srcObject = null;
          return;
        }
        setCameraActive(true);
        setCameraError(null);
      } catch {
        if (!cancelled) {
          setCameraActive(false);
          setCameraError(celestialDomeLabelRef.current);
        }
      }
    };

    void startCam();

    return () => {
      cancelled = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((tr) => tr.stop());
        streamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
      setCameraActive(false);
    };
  }, [open, viewMode]);

  // Listen to native Android hardware Qibla fusion + W3C absolute magnetic compass heading & pitch
  useEffect(() => {
    if (!open || typeof window === 'undefined') return;
    hasAbsoluteCompassRef.current = false;
    smoothedHeadingRef.current = null;
    lastAlignedRef.current = false;
    setSensorKind('none');
    setNativeCompassActive(false);
    setIosTrueNorthActive(false);
    setSensorLowAccuracy(false);
    setHasLiveSensor(false);
    setManualMoved(false);
    setHeading(Math.round((schedule.qiblaBearing + 135) % 360));

    let usingNativeHardware = false;
    const startedNative = startNativeQiblaSensor(
      schedule.coordinates.latitude,
      schedule.coordinates.longitude,
      0
    );

    const onNativeCompass = (ev: Event) => {
      const detail = (
        ev as CustomEvent<{
          azimuth?: number;
          pitch?: number;
          roll?: number;
          accuracy?: number;
        }>
      ).detail;
      if (!detail || typeof detail.azimuth !== 'number' || Number.isNaN(detail.azimuth)) {
        return;
      }
      usingNativeHardware = true;
      setNativeCompassActive(true);
      setSensorLowAccuracy(typeof detail.accuracy === 'number' && detail.accuracy <= 1);
      hasAbsoluteCompassRef.current = true;
      if (!manualOverrideRef.current) {
        // MainActivity.java GeomagneticField / iOS CLLocationManager already outputs True North azimuth
        setHeading(Math.round((detail.azimuth + 360) % 360));
        setHasLiveSensor(true);
        setSensorKind('absolute');
      }
      if (typeof detail.pitch === 'number' && !Number.isNaN(detail.pitch)) {
        setPitchDeg(Math.max(-35, Math.min(75, Math.round(-detail.pitch))));
      }
    };

    const processOrientation = (
      ev: DeviceOrientationEvent,
      fromAbsoluteListener: boolean
    ) => {
      if (usingNativeHardware) return;
      const iosHeading = (
        ev as DeviceOrientationEvent & { webkitCompassHeading?: number }
      ).webkitCompassHeading;
      const iosAccuracy = (
        ev as DeviceOrientationEvent & { webkitCompassAccuracy?: number }
      ).webkitCompassAccuracy;
      if (typeof iosAccuracy === 'number') {
        setSensorLowAccuracy(iosAccuracy < 0 || iosAccuracy > 24);
        // Reject uncalibrated / invalid iOS compass readings
        if (iosAccuracy < 0) return;
      }
      const evAbsolute =
        fromAbsoluteListener ||
        Boolean((ev as DeviceOrientationEvent & { absolute?: boolean }).absolute) ||
        typeof iosHeading === 'number';

      if (hasAbsoluteCompassRef.current && !evAbsolute) {
        return;
      }
      if (evAbsolute) {
        hasAbsoluteCompassRef.current = true;
      }

      const screenAngle =
        typeof window.screen?.orientation?.angle === 'number'
          ? window.screen.orientation.angle
          : 0;

      const isIosCompass = typeof iosHeading === 'number' && !Number.isNaN(iosHeading);
      let rawDeg: number | null = null;
      if (isIosCompass) {
        // iOS webkitCompassHeading already accounts for True North when Location Services are active
        setIosTrueNorthActive(true);
        rawDeg = (iosHeading + screenAngle + 360) % 360;
      } else if (typeof ev.alpha === 'number' && !Number.isNaN(ev.alpha)) {
        const beta = typeof ev.beta === 'number' && !Number.isNaN(ev.beta) ? ev.beta : 0;
        const gamma = typeof ev.gamma === 'number' && !Number.isNaN(ev.gamma) ? ev.gamma : 0;
        rawDeg = computeTiltCompensatedHeading(ev.alpha, beta, gamma, screenAngle);
      }

      if (rawDeg !== null && !manualOverrideRef.current) {
        const declAdj =
          applyDeclinationRef.current && evAbsolute && !isIosCompass ? magneticDeclinationDeg : 0;
        const adjustedDeg = (rawDeg + declAdj + 360) % 360;
        const rawRad = (adjustedDeg * Math.PI) / 180;
        let nextHeading = adjustedDeg;
        if (smoothedHeadingRef.current !== null) {
          const prevRad = (smoothedHeadingRef.current * Math.PI) / 180;
          const sx = 0.72 * Math.sin(prevRad) + 0.28 * Math.sin(rawRad);
          const sy = 0.72 * Math.cos(prevRad) + 0.28 * Math.cos(rawRad);
          nextHeading = ((Math.atan2(sx, sy) * 180) / Math.PI + 360) % 360;
        }
        smoothedHeadingRef.current = nextHeading;
        setHeading(Math.round(nextHeading));
        setHasLiveSensor(true);
        setSensorKind(evAbsolute ? 'absolute' : 'relative');
      }

      if (typeof ev.beta === 'number' && !Number.isNaN(ev.beta)) {
        setPitchDeg(Math.max(-35, Math.min(75, Math.round(90 - ev.beta))));
      }
    };

    const onAbsolute = (ev: Event) =>
      processOrientation(ev as DeviceOrientationEvent, true);
    const onRelative = (ev: DeviceOrientationEvent) =>
      processOrientation(ev, false);

    if (startedNative) {
      window.addEventListener('mishkah-compass-update', onNativeCompass);
    }
    window.addEventListener('deviceorientationabsolute', onAbsolute, true);
    window.addEventListener('deviceorientation', onRelative, true);

    return () => {
      if (startedNative) {
        window.removeEventListener('mishkah-compass-update', onNativeCompass);
        stopNativeQiblaSensor();
      }
      window.removeEventListener('deviceorientationabsolute', onAbsolute, true);
      window.removeEventListener('deviceorientation', onRelative, true);
    };
  }, [
    open,
    schedule.qiblaBearing,
    schedule.coordinates.latitude,
    schedule.coordinates.longitude,
    magneticDeclinationDeg,
    gyroGranted,
  ]);

  const qiblaDelta = normalizeAngleDelta(schedule.qiblaBearing, heading);
  const canConfirmAlignment = hasLiveSensor || manualMoved;
  const isAligned = canConfirmAlignment && Math.abs(qiblaDelta) <= 5;
  const moonDelta = normalizeAngleDelta(schedule.moon.azimuthDeg, heading);

  // Subtle haptic confirmation ONLY when real sensor or user manual interaction aligns with Makkah
  useEffect(() => {
    if (!open || !canConfirmAlignment) return;
    if (isAligned && !lastAlignedRef.current) {
      audioEngine.playCrystalDroplet(4, true);
    }
    lastAlignedRef.current = isAligned;
  }, [isAligned, open, canConfirmAlignment]);

  const hasOpenedRef = useRef(open);
  if (open) hasOpenedRef.current = true;
  if (!open && !hasOpenedRef.current) return null;

  const qiblaOffsetPct = Math.max(-44, Math.min(44, (qiblaDelta / 60) * 44));
  const moonOffsetPct = Math.max(-44, Math.min(44, (moonDelta / 65) * 44));
  const moonYOffsetPct = Math.max(
    -34,
    Math.min(34, ((pitchDeg - schedule.moon.altitudeDeg) / 50) * 34)
  );
  const localizedMoonPhase = getLocalizedMoonPhaseName(
    schedule.moon.lunarAgeDays,
    locale,
    schedule.moon.phaseNameAr
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      hidden={!open}
      aria-hidden={!open}
      aria-label={t.qiblaModal.title}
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

          <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3.5 sm:py-4 border-b border-white/15 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-2xl bg-emerald-400/15 border border-emerald-300/30 flex items-center justify-center text-emerald-200 shrink-0">
                <Compass className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-bold text-white leading-snug">
                  {t.qiblaModal.title}
                </h2>
                <p className="text-[11px] sm:text-xs text-white/75 leading-snug mt-0.5">
                  {t.qiblaModal.subtitle}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.qiblaModal.closeAria}
              className="w-10 h-10 shrink-0 rounded-full bg-white/10 hover:bg-white/20 active:scale-95 flex items-center justify-center text-white/80 hover:text-white transition touch-manipulation"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-3.5 sm:p-5 space-y-3.5 overflow-y-auto mobile-sheet-scroll min-h-0 mobile-sheet-bottom-pad">
            {/* Mode Switcher: 2D Sacred Compass Rose vs 3D Live Camera AR */}
            {typeof window !== 'undefined' &&
              typeof (
                window.DeviceOrientationEvent as unknown as {
                  requestPermission?: () => Promise<string>;
                }
              )?.requestPermission === 'function' &&
              !gyroGranted &&
              !hasLiveSensor && (
                <div className="p-3 rounded-2xl bg-gradient-to-r from-amber-500/20 via-emerald-500/15 to-amber-500/20 border border-amber-300/45 flex flex-wrap items-center justify-between gap-2.5">
                  <div className="text-xs text-amber-100 leading-relaxed flex-1 min-w-[200px]">
                    <span className="font-extrabold block">
                      {L(
                        'تفعيل بوصلة الآيفون المغناطيسية (True North)',
                        'Activer la boussole magnétique iPhone (Vrai Nord)',
                        'Enable iPhone True North Compass'
                      )}
                    </span>
                    <span className="text-[11px] text-white/75">
                      {L(
                        'يطلب متصفح Safari على iOS لمسة مباشرة للسماح بحساس الاتجاه نحو الكعبة المشرفة.',
                        'Safari iOS requiert une autorisation tactile pour accéder au capteur de direction.',
                        'iOS Safari requires a one-tap permission to stream live True North compass heading.'
                      )}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void requestGyroPermission()}
                    className="px-4 py-2 min-h-[40px] rounded-xl bg-amber-400/30 hover:bg-amber-400/40 active:scale-95 border border-amber-200/60 text-xs font-extrabold text-amber-50 shadow-lg transition touch-manipulation shrink-0 inline-flex items-center gap-1.5"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    <span>{L('تفعيل البوصلة الآن', 'Autoriser', 'Allow Compass')}</span>
                  </button>
                </div>
              )}
            <div className="flex items-center justify-center gap-1.5 p-1 rounded-2xl bg-black/30 border border-white/15">
              <button
                type="button"
                onClick={() => setViewMode('dial')}
                className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition touch-manipulation ${
                  viewMode === 'dial'
                    ? 'bg-emerald-500/25 border border-emerald-300/45 text-emerald-100 shadow-sm'
                    : 'text-white/70 hover:text-white border border-transparent'
                }`}
              >
                <Compass className="w-3.5 h-3.5" />
                <span>{L('البوصلة الذهبية ٢D', 'Boussole sacrée 2D', '2D Sacred Compass')}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('ar')}
                className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition touch-manipulation ${
                  viewMode === 'ar'
                    ? 'bg-amber-400/25 border border-amber-300/45 text-amber-100 shadow-sm'
                    : 'text-white/70 hover:text-white border border-transparent'
                }`}
              >
                <Camera className="w-3.5 h-3.5" />
                <span>{L('الواقع المعزز بالكاميرا AR', 'Réalité Augmentée AR', 'Live Camera AR')}</span>
              </button>
            </div>

            {viewMode === 'dial' ? (
              /* 2D Sacred Golden Compass Dial (Instant, Zero Camera Permission, Works Indoors & Dark Rooms) */
              <div
                data-keep-white="true"
                className="relative h-[min(42dvh,300px)] min-h-[245px] sm:h-[340px] rounded-3xl overflow-hidden border border-white/20 bg-gradient-to-b from-slate-950 via-emerald-950/35 to-slate-950 flex flex-col items-center justify-center p-4"
              >
                {/* Top fixed Lubber Line pointer */}
                <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center">
                  <div
                    className={`w-0 h-0 border-l-[7px] border-l-transparent border-r-[7px] border-r-transparent border-b-[11px] ${
                      isAligned ? 'border-b-emerald-300' : 'border-b-amber-300'
                    }`}
                  />
                </div>

                {/* Rotating Compass Rose */}
                <div
                  className={`relative w-52 h-52 sm:w-60 sm:h-60 rounded-full border-2 transition-transform duration-150 flex items-center justify-center ${
                    isAligned
                      ? 'border-emerald-300/80 bg-emerald-500/10 shadow-[0_0_50px_rgba(52,211,153,0.45)]'
                      : 'border-white/20 bg-white/[0.04] shadow-[0_0_30px_rgba(0,0,0,0.5)]'
                  }`}
                  style={{ transform: `rotate(${dialRotationDeg}deg)` }}
                >
                  <span className="absolute top-2 left-1/2 -translate-x-1/2 text-[11px] font-extrabold text-rose-300">
                    N
                  </span>
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-white/60">
                    E
                  </span>
                  <span className="absolute bottom-2 left-1/2 -translate-x-1/2 text-[10px] font-bold text-white/60">
                    S
                  </span>
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-white/60">
                    W
                  </span>

                  {/* Qibla Golden Needle at exact qiblaBearing */}
                  <div
                    className="absolute inset-0 flex items-start justify-center pointer-events-none"
                    style={{ transform: `rotate(${schedule.qiblaBearing}deg)` }}
                  >
                    <div className="mt-5 flex flex-col items-center">
                      <div
                        className={`w-8 h-8 rounded-xl flex items-center justify-center border shadow-lg ${
                          isAligned
                            ? 'bg-emerald-500/40 border-emerald-200 scale-110'
                            : 'bg-amber-400/30 border-amber-200'
                        }`}
                      >
                        <div className="w-4 h-4 rounded-[3px] bg-slate-950 border border-amber-300 relative overflow-hidden">
                          <div className="absolute inset-x-0 top-1 h-0.5 bg-amber-400" />
                        </div>
                      </div>
                      <div
                        className={`w-0.5 h-16 ${
                          isAligned
                            ? 'bg-gradient-to-b from-emerald-300 to-transparent'
                            : 'bg-gradient-to-b from-amber-300 to-transparent'
                        }`}
                      />
                    </div>
                  </div>

                  {/* Center Hub Readout (counter-rotated so text stays upright!) */}
                  <div
                    className="w-24 h-24 rounded-full bg-slate-950/85 border border-white/20 flex flex-col items-center justify-center text-center px-2"
                    style={{ transform: `rotate(${-dialRotationDeg}deg)` }}
                  >
                    <span className="font-mono text-base font-extrabold text-amber-200" dir="ltr">
                      {schedule.qiblaBearing}°
                    </span>
                    <span className="text-[10px] font-bold text-white/80 leading-tight mt-0.5">
                      {isAligned
                        ? t.qiblaModal.alignedBadge
                        : qiblaDelta > 0
                          ? `↻ ${Math.abs(Math.round(qiblaDelta))}°`
                          : `↺ ${Math.abs(Math.round(qiblaDelta))}°`}
                    </span>
                  </div>
                </div>

                {/* Bottom Sensor Status Strip */}
                <div className="absolute bottom-2.5 inset-x-3 flex items-center justify-between gap-2 text-[10px]">
                  <span dir="ltr" className="font-mono px-2.5 py-1 rounded-full bg-black/50 border border-white/15 text-amber-200">
                    Head {heading}° • Δ {Math.abs(Math.round(qiblaDelta))}°
                  </span>
                  {sensorKind === 'absolute' ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-300/35 text-emerald-100 font-semibold">
                      <Navigation className="w-3 h-3" />
                      <span>{t.qiblaModal.magneticActive}</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void requestGyroPermission()}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 text-white font-semibold transition touch-manipulation"
                    >
                      <Navigation className="w-3 h-3" />
                      <span>{hasLiveSensor ? t.qiblaModal.relativeActive : t.qiblaModal.enableSensors}</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              /* Live Camera / Cosmic AR Viewport */
              <div
                data-keep-white="true"
                className="relative h-[min(40dvh,290px)] min-h-[230px] sm:h-[360px] rounded-3xl overflow-hidden border border-white/20 bg-gradient-to-b from-slate-900 via-indigo-950/80 to-slate-950"
              >
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-500 ${
                    cameraActive ? 'opacity-80' : 'opacity-0'
                  }`}
                />

                {/* Translucent AR Horizon Grid & Reticle */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    backgroundImage:
                      'radial-gradient(circle at 50% 50%, rgba(255,255,255,0.06) 1px, transparent 1px)',
                    backgroundSize: '28px 28px',
                  }}
                />

                {/* Hilal (Crescent Moon) Astronomical Marker (compositor-friendly, zero backdrop-blur over live video) */}
                <div
                  className="absolute will-change-transform pointer-events-none flex flex-col items-center"
                  style={{
                    left: `${50 + moonOffsetPct}%`,
                    top: `${32 + moonYOffsetPct}%`,
                    transform: 'translate3d(-50%, -50%, 0)',
                  }}
                >
                  <div className="w-12 h-12 rounded-full bg-indigo-950/75 border border-indigo-200/45 flex items-center justify-center shadow-[0_0_24px_rgba(165,180,252,0.4)]">
                    <Moon className="w-5 h-5 text-amber-100" />
                  </div>
                  <span className="mt-1 px-2 py-0.5 rounded-full bg-black/65 text-[10px] text-indigo-100 border border-white/15 whitespace-nowrap">
                    {t.whisper.crescent} ({schedule.moon.illuminationPct}%)
                  </span>
                </div>

                {/* 3D Kaaba / Qibla Target Indicator (compositor-friendly, zero backdrop-blur over live video) */}
                <div
                  className="absolute top-1/2 will-change-transform pointer-events-none flex flex-col items-center"
                  style={{
                    left: `${50 + qiblaOffsetPct}%`,
                    transform: 'translate3d(-50%, -50%, 0)',
                  }}
                >
                  <div
                    className={`w-20 h-20 rounded-3xl flex flex-col items-center justify-center border-2 transition-transform duration-200 ${
                      isAligned
                        ? 'bg-emerald-950/80 border-emerald-300 shadow-[0_0_40px_rgba(52,211,153,0.6)] scale-110'
                        : 'bg-amber-950/75 border-amber-300/60 shadow-[0_0_26px_rgba(251,191,36,0.35)]'
                    }`}
                  >
                    <div className="w-7 h-7 rounded-md bg-slate-950 border border-amber-300 relative overflow-hidden">
                      <div className="absolute inset-x-0 top-1.5 h-1 bg-amber-400" />
                    </div>
                    <span className="mt-1.5 text-[11px] font-bold text-white">
                      {t.qiblaModal.kaabaLabel}
                    </span>
                  </div>
                  <span className="mt-2 px-2.5 py-0.5 rounded-full bg-black/55 border border-white/20 text-[11px] font-bold text-white whitespace-nowrap">
                    {isAligned
                      ? t.qiblaModal.alignedBadge
                      : qiblaDelta > 0
                        ? `${t.qiblaModal.turnRight} ${Math.abs(Math.round(qiblaDelta))}°`
                        : `${t.qiblaModal.turnLeft} ${Math.abs(Math.round(qiblaDelta))}°`}
                  </span>
                </div>

                {/* Top Telemetry Pill */}
                <div className="absolute top-2.5 inset-x-2.5 flex flex-wrap items-center justify-between gap-1.5 text-[10px] sm:text-[11px]">
                  <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-black/50 border border-white/15 text-white/90">
                    <Camera className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                    <span>{cameraActive ? t.qiblaModal.liveCam : t.qiblaModal.celestialDome}</span>
                  </span>
                  <span
                    dir="ltr"
                    className="font-mono px-2.5 sm:px-3 py-1 rounded-full bg-black/50 border border-white/15 text-amber-200"
                  >
                    Qibla {schedule.qiblaBearing}° • Head {heading}°
                  </span>
                </div>

                {/* Sensor Calibration Hint */}
                <div className="absolute bottom-3 inset-x-3 flex flex-wrap items-center justify-between gap-2">
                  {cameraError && (
                    <span className="text-[10px] px-2.5 py-1 rounded-full bg-black/45 text-white/75 border border-white/10">
                      {cameraError}
                    </span>
                  )}
                  {sensorKind === 'absolute' ? (
                    <span className="ms-auto inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-300/35 text-[11px] font-semibold text-emerald-100">
                      <Navigation className="w-3.5 h-3.5" />
                      <span>{t.qiblaModal.magneticActive}</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void requestGyroPermission()}
                      className="ms-auto inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 text-[11px] font-semibold text-white transition touch-manipulation"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      <span>
                        {hasLiveSensor ? t.qiblaModal.relativeActive : t.qiblaModal.enableSensors}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Sensor Hardware Calibration Notice */}
            {sensorLowAccuracy && (
              <div className="px-3 py-2 rounded-2xl bg-amber-500/15 border border-amber-300/35 text-[11px] text-amber-100 text-center">
                {L(
                  'دقة البوصلة المغناطيسية منخفضة — حرّك الهاتف على شكل رقم ∞ لمعايرة الحساس.',
                  'Précision magnétique faible — déplacez le téléphone en forme de ∞ pour calibrer.',
                  'Low magnetic accuracy — wave phone in a figure-8 (∞) to calibrate compass sensor.'
                )}
              </div>
            )}

            {/* True North Declination Correction & Satellite Fallback Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-white/5 border border-white/15 text-[11px]">
              <label className="inline-flex items-center gap-2 text-white/85 cursor-pointer">
                <input
                  type="checkbox"
                  checked={nativeCompassActive || iosTrueNorthActive ? true : applyDeclination}
                  disabled={nativeCompassActive || iosTrueNorthActive}
                  onChange={(e) => setApplyDeclination(e.target.checked)}
                  className="accent-emerald-400"
                />
                <span>
                  {nativeCompassActive
                    ? L('اندماج مستشعر الدوران الأصلي (True North)', 'Fusion boussole matérielle (True North)', 'Native Hardware Compass Fusion')
                    : L('تصحيح الشمال الجغرافي الحقيقي', 'Correction Nord géographique', 'True North Declination')}
                  <span className="font-mono text-amber-200 ms-1.5" dir="ltr">
                    ({magneticDeclinationDeg >= 0 ? '+' : ''}
                    {magneticDeclinationDeg}°)
                  </span>
                </span>
              </label>

              <a
                href={`https://www.google.com/maps/dir/?api=1&origin=${schedule.coordinates.latitude},${schedule.coordinates.longitude}&destination=21.422487,39.826206`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-500/15 hover:bg-sky-500/25 border border-sky-300/30 text-sky-100 font-semibold transition"
              >
                <ExternalLink className="w-3 h-3" />
                <span>
                  {L('مرجع الخريطة (عند تشويش المعادن)', 'Repère carte (interférence)', 'Map Fallback')}
                </span>
              </a>
            </div>

            {/* Desktop / Manual Compass Calibration Slider */}
            <div className="p-3.5 rounded-2xl bg-white/5 border border-white/15 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-white/85 font-semibold">{t.qiblaModal.manualCalibrate}</span>
                <div className="flex items-center gap-2">
                  {manualOverride && (
                    <button
                      type="button"
                      onClick={() => setManualOverride(false)}
                      className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-300/35 text-[10px] font-bold text-emerald-100 hover:bg-emerald-500/30 transition"
                    >
                      {L('العودة للحساس التلقائي', 'Capteur auto', 'Auto Sensor')}
                    </button>
                  )}
                  <span className="font-mono text-amber-200" dir="ltr">
                    {heading}°
                  </span>
                </div>
              </div>
              <input
                type="range"
                min={0}
                max={359}
                value={heading}
                onChange={(e) => {
                  setManualMoved(true);
                  setManualOverride(true);
                  setHeading(Number(e.target.value));
                }}
                aria-label={t.qiblaModal.manualCalibrate}
                className="w-full accent-amber-300"
              />
              <p className="text-[10px] text-white/55">{t.qiblaModal.compassNote}</p>
            </div>

            {/* Astronomical Hilal & Kaaba Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
              <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
                <div className="text-[10px] text-white/60">{t.qiblaModal.kaabaDistance}</div>
                <div className="font-mono text-xs font-bold text-amber-100 mt-1" dir="ltr">
                  {formatLocalizedNumber(kaabaDistanceKm, locale)} {t.whisper.km}
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
                <div className="text-[10px] text-white/60">{t.qiblaModal.hilalPct}</div>
                <div className="font-mono text-xs font-bold text-white mt-1" dir="ltr">
                  {schedule.moon.illuminationPct}% • {localizedMoonPhase}
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
                <div className="text-[10px] text-white/60">{t.qiblaModal.lunarAge}</div>
                <div className="font-mono text-xs font-bold text-white mt-1" dir="ltr">
                  {schedule.moon.lunarAgeDays} d
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
                <div className="text-[10px] text-white/60">{t.nightModal.azimuthLabel}</div>
                <div className="font-mono text-xs font-bold text-emerald-200 mt-1" dir="ltr">
                  {schedule.moon.azimuthDeg}° / {schedule.moon.altitudeDeg}°
                </div>
              </div>
            </div>
          </div>
        </LiquidGlassSurface>
      </div>
    </div>
  );
});
