'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Crosshair,
  Globe2,
  Loader2,
  MapPin,
  Navigation,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { LiquidGlassSurface } from './LiquidGlassSurface';
import {
  acquireHighPrecisionLocation,
  computeDistanceToKaabaKm,
  inferRegionalProfile,
  WORLD_CITIES,
  type GeoLocationRecord,
  type GpsProgressStage,
  type WorldCityPreset,
} from '@/lib/locationEngine';
import {
  CALCULATION_METHODS,
  getLocalizedMethodLabel,
  type CalculationMethodId,
} from '@/lib/prayerEngine';
import { formatLocalizedNumber, useI18n } from '@/lib/i18n';
import { normalizeArabicForSearch } from '@/lib/offlineStore';
import { audioEngine } from '@/lib/audioEngine';
import {
  getLocalizedCityPreset,
  getLocalizedLocationDisplay,
  WORLD_CITY_I18N,
} from '@/data/worldCitiesI18n';

interface LocationManagerModalProps {
  open: boolean;
  onClose: () => void;
  location: GeoLocationRecord;
  onApplyLocation: (nextLoc: GeoLocationRecord, applyRecommendedMethod: boolean) => void;
  autoSyncMethod: boolean;
  onToggleAutoSyncMethod: () => void;
  currentMethod: CalculationMethodId;
}

type RegionFilter = 'all' | 'maghreb' | 'gulf' | 'global';

export const LocationManagerModal: React.FC<LocationManagerModalProps> = React.memo(({
  open,
  onClose,
  location,
  onApplyLocation,
  autoSyncMethod,
  onToggleAutoSyncMethod,
  currentMethod,
}) => {
  const { locale, t } = useI18n();
  const [searchQuery, setSearchQuery] = useState('');
  const [regionFilter, setRegionFilter] = useState<RegionFilter>('all');
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsStage, setGpsStage] = useState<GpsProgressStage | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [showManual, setShowManual] = useState(false);
  const [manualLat, setManualLat] = useState(String(location.latitude));
  const [manualLon, setManualLon] = useState(String(location.longitude));
  const localizedActive = useMemo(
    () => getLocalizedLocationDisplay(location, WORLD_CITIES, locale),
    [location, locale]
  );
  const [manualCity, setManualCity] = useState(localizedActive.cityName);

  useEffect(() => {
    setManualLat(String(location.latitude));
    setManualLon(String(location.longitude));
    setManualCity(localizedActive.cityName);
  }, [location.latitude, location.longitude, localizedActive.cityName]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const kaabaKm = useMemo(
    () => computeDistanceToKaabaKm(location.latitude, location.longitude),
    [location.latitude, location.longitude]
  );

  const recommendedLabel = useMemo(() => {
    const ar = CALCULATION_METHODS.find((m) => m.id === location.recommendedMethod)?.labelAr;
    return getLocalizedMethodLabel(location.recommendedMethod, locale, ar);
  }, [location.recommendedMethod, locale]);

  const currentMethodLabel = useMemo(() => {
    const ar = CALCULATION_METHODS.find((m) => m.id === currentMethod)?.labelAr;
    return getLocalizedMethodLabel(currentMethod, locale, ar);
  }, [currentMethod, locale]);

  const filteredCities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return WORLD_CITIES.filter((c) => {
      if (regionFilter === 'maghreb') {
        const isMaghreb = ['الجزائر', 'المغرب', 'تونس', 'ليبيا', 'موريتانيا'].includes(c.countryAr);
        if (!isMaghreb) return false;
      } else if (regionFilter === 'gulf') {
        const isGulfLevant = [
          'السعودية',
          'الإمارات',
          'قطر',
          'الكويت',
          'البحرين',
          'عُمان',
          'عمان',
          'اليمن',
          'مصر',
          'فلسطين',
          'الأردن',
          'لبنان',
          'سوريا',
          'العراق',
        ].includes(c.countryAr);
        if (!isGulfLevant) return false;
      } else if (regionFilter === 'global') {
        const isLocal = [
          'الجزائر',
          'المغرب',
          'تونس',
          'ليبيا',
          'موريتانيا',
          'السعودية',
          'الإمارات',
          'قطر',
          'الكويت',
          'البحرين',
          'عُمان',
          'عمان',
          'اليمن',
          'مصر',
          'فلسطين',
          'الأردن',
          'لبنان',
          'سوريا',
          'العراق',
        ].includes(c.countryAr);
        if (isLocal) return false;
      }

      if (!q) return true;
      const qNorm = normalizeArabicForSearch(searchQuery);
      const i18nEntry = WORLD_CITY_I18N[c.id];
      return (
        normalizeArabicForSearch(c.cityAr).includes(qNorm) ||
        normalizeArabicForSearch(c.countryAr).includes(qNorm) ||
        c.id.toLowerCase().includes(q) ||
        (i18nEntry?.cityFr.toLowerCase().includes(q) ?? false) ||
        (i18nEntry?.countryFr.toLowerCase().includes(q) ?? false) ||
        (i18nEntry?.cityEn.toLowerCase().includes(q) ?? false) ||
        (i18nEntry?.countryEn.toLowerCase().includes(q) ?? false)
      );
    });
  }, [searchQuery, regionFilter]);

  const handleDetectGps = async () => {
    setGpsLoading(true);
    setGpsError(null);
    setGpsStage('checking_permission');
    try {
      const nextLoc = await acquireHighPrecisionLocation((stage) => {
        setGpsStage(stage);
      }, locale);
      setManualLat(String(nextLoc.latitude));
      setManualLon(String(nextLoc.longitude));
      const locDisp = getLocalizedLocationDisplay(nextLoc, WORLD_CITIES, locale);
      setManualCity(locDisp.cityName);
      audioEngine.playCrystalDroplet(4, true);
      onApplyLocation(nextLoc, autoSyncMethod);
    } catch (err) {
      setGpsError(
        err instanceof Error && err.message.trim()
          ? err.message
          : t.locationModal.gpsErrorFallback
      );
    } finally {
      setGpsLoading(false);
    }
  };

  const handleSelectPreset = (city: WorldCityPreset) => {
    const profile = inferRegionalProfile(city.latitude, city.longitude);
    const i18nEntry = WORLD_CITY_I18N[city.id];
    const nextLoc: GeoLocationRecord = {
      cityAr: city.cityAr,
      countryAr: city.countryAr,
      cityFr: i18nEntry?.cityFr ?? profile.cityFr,
      countryFr: i18nEntry?.countryFr ?? profile.countryFr,
      cityEn: i18nEntry?.cityEn ?? profile.cityEn,
      countryEn: i18nEntry?.countryEn ?? profile.countryEn,
      latitude: city.latitude,
      longitude: city.longitude,
      timeZone: city.timeZone,
      recommendedMethod: city.recommendedMethod,
      highLatRule: profile.highLatRule,
      source: 'preset',
      updatedAt: Date.now(),
    };
    setManualLat(String(city.latitude));
    setManualLon(String(city.longitude));
    setManualCity(getLocalizedCityPreset(city, locale).cityName);
    audioEngine.playCrystalDroplet(3, true);
    onApplyLocation(nextLoc, autoSyncMethod);
    onClose();
  };

  const handleApplyManual = (e: React.FormEvent) => {
    e.preventDefault();
    const latTrim = manualLat.trim();
    const lonTrim = manualLon.trim();
    const lat = latTrim === '' ? Number.NaN : Number(latTrim);
    const lon = lonTrim === '' ? Number.NaN : Number(lonTrim);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -85 || lat > 85 || lon < -180 || lon > 180) {
      setGpsError(t.locationModal.manualInvalidError);
      return;
    }
    setGpsError(null);
    const profile = inferRegionalProfile(lat, lon);
    const entered = manualCity.trim();
    const nextLoc: GeoLocationRecord = {
      cityAr: entered || profile.cityAr,
      countryAr: profile.countryAr,
      cityFr: entered || profile.cityFr,
      countryFr: profile.countryFr,
      cityEn: entered || profile.cityEn,
      countryEn: profile.countryEn,
      latitude: Number(lat.toFixed(5)),
      longitude: Number(lon.toFixed(5)),
      timeZone: profile.timeZone,
      recommendedMethod: profile.recommendedMethod,
      highLatRule: profile.highLatRule,
      source: 'manual',
      updatedAt: Date.now(),
    };
    onApplyLocation(nextLoc, autoSyncMethod);
    setShowManual(false);
  };

  const hasOpenedRef = useRef(open);
  if (open) hasOpenedRef.current = true;
  if (!open && !hasOpenedRef.current) return null;

  return (
      <div
        role="dialog"
        aria-modal="true"
        hidden={!open}
        aria-hidden={!open}
        aria-label={t.locationModal.title}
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
            <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3.5 sm:py-4 border-b border-white/15 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-2xl bg-emerald-400/20 border border-emerald-300/35 flex items-center justify-center text-emerald-100 shrink-0">
                  <MapPin className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm sm:text-lg font-bold text-white leading-snug">
                    {t.locationModal.title}
                  </h2>
                  <p className="text-[11px] sm:text-xs text-white/75 leading-snug mt-0.5">
                    {t.locationModal.subtitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={t.locationModal.closeAria}
                className="w-10 h-10 shrink-0 rounded-full bg-white/10 hover:bg-white/20 active:scale-95 flex items-center justify-center text-white/80 transition touch-manipulation"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-4 sm:p-5 overflow-y-auto mobile-sheet-scroll min-h-0 space-y-4 mobile-sheet-bottom-pad">
              {/* Active Telemetry Card */}
              <div className="rounded-2xl bg-white/10 border border-white/20 p-3.5 sm:p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-base sm:text-lg font-bold text-white">
                        {localizedActive.cityName}
                      </span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-400/20 border border-emerald-300/35 text-emerald-100">
                        {t.locationModal.sources[location.source]}
                      </span>
                    </div>
                    <p className="text-xs text-white/70 mt-0.5">
                      {localizedActive.countryName} · {t.locationModal.timeZoneLabel}:{' '}
                      <span className="font-mono text-amber-200">{location.timeZone}</span>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleDetectGps}
                    disabled={gpsLoading}
                    className="inline-flex items-center gap-2 rounded-full bg-gradient-to-l from-emerald-500/80 to-teal-500/80 hover:from-emerald-400 hover:to-teal-400 disabled:opacity-60 border border-emerald-200/40 px-3.5 py-2 text-xs font-bold text-white shadow-lg transition touch-manipulation"
                  >
                    {gpsLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Crosshair className="w-4 h-4" />
                    )}
                    <span>{gpsLoading ? t.locationModal.locatingBtn : t.locationModal.updateGpsBtn}</span>
                  </button>
                </div>

                {/* Telemetry Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                  <div className="rounded-xl bg-black/25 border border-white/10 p-2">
                    <span className="text-[10px] text-white/55 block">{t.locationModal.coordsLabel}</span>
                    <span className="text-[11px] font-mono text-white/95" dir="ltr">
                      {location.latitude.toFixed(4)}, {location.longitude.toFixed(4)}
                    </span>
                  </div>
                  <div className="rounded-xl bg-black/25 border border-white/10 p-2">
                    <span className="text-[10px] text-white/55 block">{t.locationModal.gpsAccuracyLabel}</span>
                    <span className="text-xs font-mono text-emerald-200">
                      {typeof location.accuracyMeters === 'number'
                        ? `±${location.accuracyMeters} m`
                        : t.locationModal.referenceAccuracy}
                    </span>
                  </div>
                  <div className="rounded-xl bg-black/25 border border-white/10 p-2">
                    <span className="text-[10px] text-white/55 block">{t.locationModal.kaabaDistLabel}</span>
                    <span className="text-xs font-mono text-amber-200">
                      {formatLocalizedNumber(kaabaKm, locale)} {t.whisper.km}
                    </span>
                  </div>
                  <div className="rounded-xl bg-black/25 border border-white/10 p-2">
                    <span className="text-[10px] text-white/55 block">{t.locationModal.officialMethodLabel}</span>
                    <span className="text-[11px] font-semibold text-sky-200 line-clamp-1">
                      {recommendedLabel}
                    </span>
                  </div>
                </div>

                {/* Progress / Error / Sync toggle */}
                {gpsLoading && gpsStage && (
                  <div className="flex items-center gap-2 rounded-xl bg-emerald-500/15 border border-emerald-300/30 px-3 py-2 text-xs text-emerald-100">
                    <Sparkles className="w-3.5 h-3.5 shrink-0 animate-pulse" />
                    <span>{t.locationModal.stages[gpsStage]}</span>
                  </div>
                )}

                {gpsError && (
                  <div className="rounded-xl bg-rose-500/20 border border-rose-300/40 px-3 py-2 text-xs text-rose-100">
                    {gpsError}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/10">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={autoSyncMethod}
                    onClick={onToggleAutoSyncMethod}
                    className="inline-flex items-center gap-2 text-xs text-white/85 hover:text-white touch-manipulation"
                  >
                    <span
                      dir="ltr"
                      className={`w-8 h-4.5 rounded-full p-0.5 transition flex items-center ${
                        autoSyncMethod
                          ? 'bg-emerald-400/75 justify-end'
                          : 'bg-white/20 justify-start'
                      }`}
                    >
                      <span className="w-3.5 h-3.5 rounded-full bg-white shadow" />
                    </span>
                    <span>{t.locationModal.autoSyncLabel}</span>
                  </button>
                  <span className="text-[11px] text-white/55">
                    {t.locationModal.currentMethodPrefix.replace(/:$/, '')}: <strong className="text-amber-200">{currentMethodLabel}</strong>
                  </span>
                </div>
              </div>

              {/* Manual Coordinates Toggle & Form */}
              <div className="rounded-2xl bg-white/8 border border-white/15 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowManual((v) => !v)}
                  className="w-full flex items-center justify-between px-4 py-2.5 text-xs font-semibold text-white/85 hover:bg-white/5 transition touch-manipulation"
                >
                  <span className="inline-flex items-center gap-2">
                    <Navigation className="w-3.5 h-3.5 text-sky-300" />
                    {t.locationModal.manualToggle}
                  </span>
                  <span className="text-white/55">{showManual ? t.locationModal.hide : t.locationModal.show}</span>
                </button>

                {showManual && (
                  <form onSubmit={handleApplyManual} className="p-3.5 border-t border-white/10 space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <div>
                        <label className="text-[10px] text-white/65 block mb-1">{t.locationModal.manualCityLabel}</label>
                        <input
                          type="text"
                          value={manualCity}
                          onChange={(e) => setManualCity(e.target.value)}
                          placeholder={t.locationModal.manualCityPlaceholder}
                          className="w-full rounded-xl bg-slate-900/80 border border-white/20 px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-300"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-white/65 block mb-1">{t.locationModal.manualLatLabel}</label>
                        <input
                          type="number"
                          step="any"
                          dir="ltr"
                          value={manualLat}
                          onChange={(e) => setManualLat(e.target.value)}
                          className="w-full rounded-xl bg-slate-900/80 border border-white/20 px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-emerald-300"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-white/65 block mb-1">{t.locationModal.manualLonLabel}</label>
                        <input
                          type="number"
                          step="any"
                          dir="ltr"
                          value={manualLon}
                          onChange={(e) => setManualLon(e.target.value)}
                          className="w-full rounded-xl bg-slate-900/80 border border-white/20 px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-emerald-300"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        className="rounded-full bg-emerald-400/25 hover:bg-emerald-400/35 border border-emerald-300/40 px-4 py-1.5 text-xs font-bold text-emerald-100 transition touch-manipulation"
                      >
                        {t.locationModal.manualApplyBtn}
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Offline Searchable World Gazetteer */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-white/80 inline-flex items-center gap-1.5">
                    <Globe2 className="w-3.5 h-3.5 text-amber-200" />
                    {t.locationModal.directoryTitle.replace(/\($/, '')} · {WORLD_CITIES.length} {t.locationModal.citiesCountUnit.replace(/\)$/, '')}
                  </span>
                  <div className="flex items-center gap-1 flex-wrap">
                    {(
                      [
                        { id: 'all', label: t.locationModal.regionAll },
                        { id: 'maghreb', label: t.locationModal.regionMaghreb },
                        { id: 'gulf', label: t.locationModal.regionGulf },
                        { id: 'global', label: t.locationModal.regionGlobal },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setRegionFilter(tab.id)}
                        className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition touch-manipulation ${
                          regionFilter === tab.id
                            ? 'bg-amber-400/25 border border-amber-300/45 text-amber-100'
                            : 'bg-white/8 border border-white/12 text-white/70 hover:bg-white/14'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Search Input */}
                <div className="relative">
                  <Search className="w-4 h-4 text-white/50 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t.locationModal.searchPlaceholder}
                    className="w-full rounded-2xl bg-black/30 border border-white/20 ps-9 pe-3 py-2.5 text-xs text-white placeholder:text-white/45 focus:outline-none focus:border-amber-300"
                  />
                </div>

                {/* Cities Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:max-h-64 sm:overflow-y-auto pe-0.5">
                  {filteredCities.map((city) => {
                    const isSelected =
                      Math.abs(city.latitude - location.latitude) < 0.04 &&
                      Math.abs(city.longitude - location.longitude) < 0.04;
                    const cityDisp = getLocalizedCityPreset(city, locale);
                    return (
                      <button
                        key={city.id}
                        type="button"
                        onClick={() => handleSelectPreset(city)}
                        style={{ contentVisibility: 'auto', containIntrinsicSize: '0 54px' }}
                        className={`flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 border text-start transition touch-manipulation ${
                          isSelected
                            ? 'bg-emerald-400/20 border-emerald-300/50 text-white'
                            : 'bg-white/8 border-white/12 text-white/85 hover:bg-white/15'
                        }`}
                      >
                        <div>
                          <div className="text-xs font-bold flex items-center gap-1.5">
                            <span>{cityDisp.cityName}</span>
                            {isSelected && (
                              <Compass className="w-3 h-3 text-emerald-300 shrink-0" />
                            )}
                          </div>
                          <div className="text-[11px] text-white/60">
                            {cityDisp.countryName} ·{' '}
                            <span className="font-mono text-[10px]">{city.timeZone}</span>
                          </div>
                        </div>
                        <span className="text-[10px] font-mono text-amber-200/80 shrink-0">
                          {formatLocalizedNumber(computeDistanceToKaabaKm(city.latitude, city.longitude), locale)} {t.whisper.km}
                        </span>
                      </button>
                    );
                  })}

                  {filteredCities.length === 0 && (
                    <div className="col-span-full text-center py-6 text-xs text-white/55">
                      {t.locationModal.noCityFound}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </LiquidGlassSurface>
        </div>
      </div>
  );
});
LocationManagerModal.displayName = 'LocationManagerModal';
