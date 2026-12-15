'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  detectFoldableHardwareMetrics,
  type FoldableHardwareMetrics,
} from '@/lib/foldableEngine';
import { getSetting, setSetting } from '@/lib/offlineStore';

export type ScreenProfileId =
  | 'tv'
  | 'desktop-wide'
  | 'tablet'
  | 'foldable-book'
  | 'foldable-flex'
  | 'foldable-cover'
  | 'mobile';

export type ScreenModePreference = 'auto' | ScreenProfileId;
export type InputModality = 'dpad-remote' | 'pointer-mouse' | 'touch' | 'hybrid';

export interface NativeScreenIntelligencePayload {
  isAndroidTv?: boolean;
  hasLeanback?: boolean;
  hasTouchscreen?: boolean;
  isSamsungDeX?: boolean;
  diagonalInches?: number;
  densityDpi?: number;
  screenWidthDp?: number;
  screenHeightDp?: number;
  smallestScreenWidthDp?: number;
  manufacturer?: string;
  model?: string;
}

export interface ScreenSignalSnapshot {
  viewportWidth: number;
  viewportHeight: number;
  screenWidth: number;
  screenHeight: number;
  devicePixelRatio: number;
  userAgent: string;
  pointerCoarse: boolean;
  pointerFine: boolean;
  pointerNone: boolean;
  anyPointerFine: boolean;
  hoverCapable: boolean;
  maxTouchPoints: number;
  hardwareConcurrency: number;
  recentRemoteInteraction: boolean;
  urlModeOverride: ScreenProfileId | null;
  nativeBridge: NativeScreenIntelligencePayload | null;
  foldable: FoldableHardwareMetrics;
}

export interface ScreenDesignTokens {
  density: '10ft-tv' | 'spacious' | 'balanced' | 'compact';
  overscanSafeMarginPct: number;
  navigationParadigm:
    | 'tv-rail-dpad'
    | 'desktop-wide-stage'
    | 'tablet-adaptive'
    | 'foldable-adaptive'
    | 'mobile-dock';
  recommendedGlassQuality: 'tv-cinematic' | 'full' | 'lite';
  enableSpatialNav: boolean;
  enableOledPixelShift: boolean;
  maxContentWidthClass: string;
}

export interface ScreenIntelligenceResult {
  detectedProfile: ScreenProfileId;
  activeProfile: ScreenProfileId;
  preference: ScreenModePreference;
  confidence: number; // 0..100
  tvScore: number;
  inputModality: InputModality;
  tvPlatformLabel: string | null;
  reasons: string[];
  designTokens: ScreenDesignTokens;
  viewportWidth: number;
  viewportHeight: number;
  aspectRatio: number;
  isTvMode: boolean;
  isDesktopWide: boolean;
  isTablet: boolean;
  isMobile: boolean;
  isFoldable: boolean;
  profileLabelAr: string;
  profileLabelEn: string;
  profileLabelFr: string;
}

const SCREEN_PREF_KEY = 'screenModePreference';
const SCREEN_EVENT_NAME = 'mishkah-screen-intelligence-change';

const VALID_PROFILES: readonly ScreenProfileId[] = [
  'tv',
  'desktop-wide',
  'tablet',
  'foldable-book',
  'foldable-flex',
  'foldable-cover',
  'mobile',
];

const TV_UA_PATTERNS: ReadonlyArray<{ re: RegExp; label: string; weight: number }> = [
  { re: /GoogleTV|Android\s*TV|AFT[A-Z0-9]+|Shield\s*Android\s*TV|MIBOX|MiTV|Chromecast/i, label: 'Android TV / Google TV', weight: 90 },
  { re: /Tizen|SMART-TV|SmartTV/i, label: 'Samsung Tizen Smart TV', weight: 90 },
  { re: /Web0S|WebOS|NetCast|LGE/i, label: 'LG webOS Smart TV', weight: 90 },
  { re: /BRAVIA|Philips|Hisense|VIDAA|Viera|Aquos|Vizio|Roku|AppleTV|tvOS/i, label: 'Smart TV OS', weight: 88 },
  { re: /PlayStation|Xbox|Nintendo|CrKey|HbbTV|CE-HTML|OPR\/.*TV/i, label: 'TV / Console Living Room', weight: 82 },
];

export function getDesignTokensForProfile(
  profile: ScreenProfileId,
  hardwareConcurrency = 4
): ScreenDesignTokens {
  switch (profile) {
    case 'tv':
      return {
        density: '10ft-tv',
        overscanSafeMarginPct: 4,
        navigationParadigm: 'tv-rail-dpad',
        recommendedGlassQuality: hardwareConcurrency <= 4 ? 'lite' : 'tv-cinematic',
        enableSpatialNav: true,
        enableOledPixelShift: true,
        maxContentWidthClass: 'max-w-none',
      };
    case 'desktop-wide':
      return {
        density: 'spacious',
        overscanSafeMarginPct: 0,
        navigationParadigm: 'desktop-wide-stage',
        recommendedGlassQuality: 'full',
        enableSpatialNav: false,
        enableOledPixelShift: false,
        maxContentWidthClass: 'max-w-7xl',
      };
    case 'tablet':
      return {
        density: 'balanced',
        overscanSafeMarginPct: 0,
        navigationParadigm: 'tablet-adaptive',
        recommendedGlassQuality: 'full',
        enableSpatialNav: false,
        enableOledPixelShift: false,
        maxContentWidthClass: 'max-w-5xl',
      };
    case 'foldable-book':
      return {
        density: 'balanced',
        overscanSafeMarginPct: 0,
        navigationParadigm: 'foldable-adaptive',
        recommendedGlassQuality: 'full',
        enableSpatialNav: false,
        enableOledPixelShift: false,
        maxContentWidthClass: 'max-w-6xl',
      };
    case 'foldable-flex':
      return {
        density: 'balanced',
        overscanSafeMarginPct: 0,
        navigationParadigm: 'foldable-adaptive',
        recommendedGlassQuality: 'full',
        enableSpatialNav: false,
        enableOledPixelShift: false,
        maxContentWidthClass: 'max-w-5xl',
      };
    case 'foldable-cover':
      return {
        density: 'compact',
        overscanSafeMarginPct: 0,
        navigationParadigm: 'foldable-adaptive',
        recommendedGlassQuality: 'lite',
        enableSpatialNav: false,
        enableOledPixelShift: false,
        maxContentWidthClass: 'max-w-md',
      };
    case 'mobile':
    default:
      return {
        density: 'compact',
        overscanSafeMarginPct: 0,
        navigationParadigm: 'mobile-dock',
        recommendedGlassQuality: 'full',
        enableSpatialNav: false,
        enableOledPixelShift: false,
        maxContentWidthClass: 'max-w-5xl',
      };
  }
}

export function getProfileLabels(profile: ScreenProfileId): {
  ar: string;
  en: string;
  fr: string;
} {
  switch (profile) {
    case 'tv':
      return {
        ar: 'تلفزيون ذكي (نسخة السينما 10-Foot)',
        en: 'Smart TV (10-Foot Cinema Edition)',
        fr: 'Smart TV (Édition Cinéma 10-Foot)',
      };
    case 'desktop-wide':
      return {
        ar: 'شاشة مكتبية عريضة / DeX',
        en: 'Wide Desktop / DeX Display',
        fr: 'Écran Bureau Large / DeX',
      };
    case 'tablet':
      return {
        ar: 'جهاز لوحي (Tablet)',
        en: 'Tablet Adaptive Display',
        fr: 'Tablette Adaptative',
      };
    case 'foldable-book':
      return {
        ar: 'شاشة قابلة للطي (وضع الكتاب)',
        en: 'Foldable Dual-Book',
        fr: 'Pliable Double-Écran',
      };
    case 'foldable-flex':
      return {
        ar: 'شاشة قابلة للطي (وضع الطاولة 90°)',
        en: 'Foldable Flex Tabletop',
        fr: 'Pliable Mode Flex 90°',
      };
    case 'foldable-cover':
      return {
        ar: 'شاشة الغلاف المدمجة',
        en: 'Compact Cover Display',
        fr: 'Écran Externe Compact',
      };
    case 'mobile':
    default:
      return {
        ar: 'هاتف ذكي',
        en: 'Smartphone Display',
        fr: 'Smartphone',
      };
  }
}

/**
 * Pure, deterministic 7-layer weighted screen classifier.
 * Easily unit-testable across TV, Desktop, Tablet, Foldable, and Mobile hardware profiles.
 */
export function classifyScreenSignals(
  signals: ScreenSignalSnapshot,
  preference: ScreenModePreference = 'auto'
): ScreenIntelligenceResult {
  const w = Math.max(1, signals.viewportWidth);
  const h = Math.max(1, signals.viewportHeight);
  const aspect = Number((w / h).toFixed(2));
  const reasons: string[] = [];

  let tvScore = 0;
  let tvPlatformLabel: string | null = null;

  // Layer 1: Native Android Hardware Bridge
  if (signals.nativeBridge?.isAndroidTv || signals.nativeBridge?.hasLeanback) {
    tvScore += 100;
    tvPlatformLabel = 'Android TV / Google TV (Native)';
    reasons.push('native-android-tv-leanback');
  }
  if (
    signals.nativeBridge &&
    signals.nativeBridge.hasTouchscreen === false &&
    !signals.nativeBridge.isSamsungDeX
  ) {
    tvScore += 35;
    reasons.push('native-no-touchscreen');
  }
  if (
    typeof signals.nativeBridge?.diagonalInches === 'number' &&
    signals.nativeBridge.diagonalInches >= 28 &&
    !signals.nativeBridge.isSamsungDeX
  ) {
    tvScore += 45;
    reasons.push(`native-large-diagonal-${Math.round(signals.nativeBridge.diagonalInches)}in`);
  }

  // Layer 2: Smart TV OS & Browser User-Agent signatures
  for (const sig of TV_UA_PATTERNS) {
    if (sig.re.test(signals.userAgent)) {
      tvScore += sig.weight;
      if (!tvPlatformLabel) tvPlatformLabel = sig.label;
      reasons.push(`ua-signature:${sig.label}`);
      break;
    }
  }

  // Layer 3: Input Modality & Remote Control Telemetry
  const isNoPointerNoTouch =
    signals.pointerNone && !signals.anyPointerFine && signals.maxTouchPoints === 0;
  if (isNoPointerNoTouch && w >= 960) {
    tvScore += 55;
    reasons.push('input-dpad-only-no-pointer');
  }

  if (signals.recentRemoteInteraction && w >= 960 && aspect >= 1.45) {
    tvScore += 40;
    reasons.push('live-remote-key-telemetry');
  }

  // Layer 4: 10-Foot Living Room Geometry (16:9 / 4K / HD TV viewport without touch)
  const isClassicTvAspect = aspect >= 1.65 && aspect <= 1.9;
  const isTvResolution =
    (w >= 1280 && h >= 720) || (signals.screenWidth >= 1920 && signals.screenHeight >= 1080);
  if (
    isClassicTvAspect &&
    isTvResolution &&
    signals.maxTouchPoints === 0 &&
    !signals.hoverCapable &&
    !signals.pointerFine
  ) {
    tvScore += 35;
    reasons.push('geometry-10ft-widescreen-no-hover');
  }

  // Determine input modality
  let inputModality: InputModality = 'touch';
  if (tvScore >= 60 || signals.recentRemoteInteraction || isNoPointerNoTouch) {
    inputModality = 'dpad-remote';
  } else if (signals.pointerFine && signals.maxTouchPoints > 0) {
    inputModality = 'hybrid';
  } else if (signals.pointerFine || signals.hoverCapable) {
    inputModality = 'pointer-mouse';
  } else {
    inputModality = 'touch';
  }

  // Layer 5 & 6: Hierarchical Classification with Confidence Score
  let detectedProfile: ScreenProfileId = 'mobile';
  let confidence = 86;

  if (signals.urlModeOverride) {
    detectedProfile = signals.urlModeOverride;
    confidence = 100;
    reasons.push(`url-override:${signals.urlModeOverride}`);
  } else if (tvScore >= 60) {
    detectedProfile = 'tv';
    confidence = Math.min(99, Math.max(72, tvScore));
  } else if (signals.nativeBridge?.isSamsungDeX) {
    detectedProfile = 'desktop-wide';
    confidence = 96;
    reasons.push('native-samsung-dex');
  } else if (
    signals.foldable.hardwareDetected &&
    signals.foldable.suggestedPosture !== 'standard'
  ) {
    if (signals.foldable.suggestedPosture === 'dual-book') {
      detectedProfile = 'foldable-book';
    } else if (signals.foldable.suggestedPosture === 'flex-tabletop') {
      detectedProfile = 'foldable-flex';
    } else {
      detectedProfile = 'foldable-cover';
    }
    confidence = 94;
    reasons.push(`foldable:${signals.foldable.detectedReason}`);
  } else if (w >= 1200 && (signals.pointerFine || signals.hoverCapable || signals.maxTouchPoints === 0)) {
    detectedProfile = 'desktop-wide';
    confidence = w >= 1440 ? 95 : 88;
    reasons.push(`desktop-viewport:${w}x${h}`);
  } else if (
    (w >= 768 && w < 1200) ||
    (/iPad|Tablet|SM-T|SM-X|Pixel Tablet/i.test(signals.userAgent) && w >= 680) ||
    (signals.maxTouchPoints > 1 && Math.min(w, h) >= 680)
  ) {
    detectedProfile = 'tablet';
    confidence = 90;
    reasons.push(`tablet-geometry:${w}x${h}`);
  } else if (signals.foldable.suggestedPosture === 'cover-compact') {
    detectedProfile = 'foldable-cover';
    confidence = 84;
    reasons.push('foldable:cover-compact');
  } else {
    detectedProfile = 'mobile';
    confidence = w <= 520 ? 96 : 82;
    reasons.push(`mobile-viewport:${w}x${h}`);
  }

  const activeProfile: ScreenProfileId =
    preference === 'auto' ? detectedProfile : preference;

  if (preference !== 'auto') {
    reasons.push(`user-manual-override:${preference}`);
  }

  const labels = getProfileLabels(activeProfile);
  const designTokens = getDesignTokensForProfile(
    activeProfile,
    signals.hardwareConcurrency
  );

  return {
    detectedProfile,
    activeProfile,
    preference,
    confidence,
    tvScore,
    inputModality: activeProfile === 'tv' ? 'dpad-remote' : inputModality,
    tvPlatformLabel,
    reasons,
    designTokens,
    viewportWidth: w,
    viewportHeight: h,
    aspectRatio: aspect,
    isTvMode: activeProfile === 'tv',
    isDesktopWide: activeProfile === 'desktop-wide',
    isTablet: activeProfile === 'tablet',
    isMobile: activeProfile === 'mobile',
    isFoldable:
      activeProfile === 'foldable-book' ||
      activeProfile === 'foldable-flex' ||
      activeProfile === 'foldable-cover',
    profileLabelAr: labels.ar,
    profileLabelEn: labels.en,
    profileLabelFr: labels.fr,
  };
}

function getNativeScreenIntelligence(): NativeScreenIntelligencePayload | null {
  if (typeof window === 'undefined') return null;
  try {
    const bridge = (
      window as unknown as {
        MishkahNativeOS?: {
          getScreenIntelligenceJson?: () => string;
          getCapabilitiesJson?: () => string;
          setKeepScreenOn?: (enabled: boolean) => void;
        };
      }
    ).MishkahNativeOS;

    const raw = bridge?.getScreenIntelligenceJson?.();
    if (raw && raw.trim().startsWith('{')) {
      return JSON.parse(raw) as NativeScreenIntelligencePayload;
    }

    const capRaw = bridge?.getCapabilitiesJson?.();
    if (capRaw && capRaw.trim().startsWith('{')) {
      const cap = JSON.parse(capRaw) as Record<string, unknown>;
      return {
        isSamsungDeX: Boolean(cap.isSamsungDeX),
        manufacturer: typeof cap.manufacturer === 'string' ? cap.manufacturer : undefined,
        model: typeof cap.model === 'string' ? cap.model : undefined,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function setNativeKeepScreenOn(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    const bridge = (
      window as unknown as {
        MishkahNativeOS?: { setKeepScreenOn?: (flag: boolean) => void };
      }
    ).MishkahNativeOS;
    bridge?.setKeepScreenOn?.(enabled);
  } catch {
    // Ignore on web/non-supported platforms
  }
}

function parseUrlModeOverride(): ScreenProfileId | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const mode = (params.get('mode') || params.get('screen') || '').trim().toLowerCase();
    if (mode === 'smarttv' || mode === 'smart-tv' || mode === 'tv') return 'tv';
    if (mode === 'desktop' || mode === 'desktop-wide') return 'desktop-wide';
    if (VALID_PROFILES.includes(mode as ScreenProfileId)) {
      return mode as ScreenProfileId;
    }
    return null;
  } catch {
    return null;
  }
}

export function collectLiveScreenSignals(
  recentRemoteInteraction = false
): ScreenSignalSnapshot {
  if (typeof window === 'undefined') {
    return {
      viewportWidth: 390,
      viewportHeight: 844,
      screenWidth: 390,
      screenHeight: 844,
      devicePixelRatio: 2,
      userAgent: '',
      pointerCoarse: true,
      pointerFine: false,
      pointerNone: false,
      anyPointerFine: false,
      hoverCapable: false,
      maxTouchPoints: 5,
      hardwareConcurrency: 4,
      recentRemoteInteraction: false,
      urlModeOverride: null,
      nativeBridge: null,
      foldable: detectFoldableHardwareMetrics(),
    };
  }

  return {
    viewportWidth: window.innerWidth || 390,
    viewportHeight: window.innerHeight || 844,
    screenWidth: window.screen?.width || window.innerWidth || 390,
    screenHeight: window.screen?.height || window.innerHeight || 844,
    devicePixelRatio: window.devicePixelRatio || 1,
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent || '' : '',
    pointerCoarse: Boolean(window.matchMedia?.('(pointer: coarse)').matches),
    pointerFine: Boolean(window.matchMedia?.('(pointer: fine)').matches),
    pointerNone: Boolean(window.matchMedia?.('(pointer: none)').matches),
    anyPointerFine: Boolean(window.matchMedia?.('(any-pointer: fine)').matches),
    hoverCapable: Boolean(window.matchMedia?.('(hover: hover)').matches),
    maxTouchPoints: typeof navigator !== 'undefined' ? navigator.maxTouchPoints || 0 : 0,
    hardwareConcurrency:
      typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4,
    recentRemoteInteraction,
    urlModeOverride: parseUrlModeOverride(),
    nativeBridge: getNativeScreenIntelligence(),
    foldable: detectFoldableHardwareMetrics(),
  };
}

const SSR_DEFAULT_RESULT: ScreenIntelligenceResult = classifyScreenSignals(
  {
    viewportWidth: 390,
    viewportHeight: 844,
    screenWidth: 390,
    screenHeight: 844,
    devicePixelRatio: 2,
    userAgent: '',
    pointerCoarse: true,
    pointerFine: false,
    pointerNone: false,
    anyPointerFine: false,
    hoverCapable: false,
    maxTouchPoints: 5,
    hardwareConcurrency: 4,
    recentRemoteInteraction: false,
    urlModeOverride: null,
    nativeBridge: null,
    foldable: detectFoldableHardwareMetrics(),
  },
  'auto'
);

const TV_REMOTE_ONLY_KEYS = new Set([
  'MediaPlayPause',
  'MediaTrackNext',
  'MediaTrackPrevious',
  'ChannelUp',
  'ChannelDown',
  'GoBack',
  'XF86Back',
  'ColorF0Red',
  'ColorF1Green',
  'ColorF2Yellow',
  'ColorF3Blue',
]);

export function useScreenIntelligence() {
  const [preference, setPreferenceState] = useState<ScreenModePreference>('auto');
  const [remoteSeen, setRemoteSeen] = useState(false);
  const [result, setResult] = useState<ScreenIntelligenceResult>(SSR_DEFAULT_RESULT);

  useEffect(() => {
    let active = true;
    let currentPref: ScreenModePreference = 'auto';
    let hasRemoteKey = false;

    const recompute = () => {
      if (!active) return;
      const signals = collectLiveScreenSignals(hasRemoteKey);
      const next = classifyScreenSignals(signals, currentPref);
      setResult(next);

      if (typeof document !== 'undefined') {
        document.documentElement.setAttribute('data-screen-profile', next.activeProfile);
        document.documentElement.setAttribute('data-input-mode', next.inputModality);
      }
    };

    void getSetting<ScreenModePreference>(SCREEN_PREF_KEY, 'auto').then((saved) => {
      if (!active) return;
      if (saved === 'auto' || VALID_PROFILES.includes(saved as ScreenProfileId)) {
        currentPref = saved;
        setPreferenceState(saved);
      }
      recompute();
    });

    recompute();

    const onResize = () => recompute();
    const onCustomChange = (ev: Event) => {
      const detail = (ev as CustomEvent<{ preference?: ScreenModePreference }>).detail;
      if (detail?.preference) {
        currentPref = detail.preference;
        setPreferenceState(detail.preference);
      }
      recompute();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (TV_REMOTE_ONLY_KEYS.has(e.key) && !hasRemoteKey) {
        hasRemoteKey = true;
        setRemoteSeen(true);
        recompute();
      }
    };

    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('orientationchange', onResize, { passive: true });
    window.addEventListener(SCREEN_EVENT_NAME, onCustomChange);
    window.addEventListener('keydown', onKeyDown, { passive: true });

    return () => {
      active = false;
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      window.removeEventListener(SCREEN_EVENT_NAME, onCustomChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const setPreference = useCallback((next: ScreenModePreference) => {
    setPreferenceState(next);
    void setSetting(SCREEN_PREF_KEY, next);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(SCREEN_EVENT_NAME, { detail: { preference: next } })
      );
    }
  }, []);

  const toggleTvMode = useCallback(() => {
    const next: ScreenModePreference = result.isTvMode ? 'auto' : 'tv';
    setPreference(next);
  }, [result.isTvMode, setPreference]);

  return {
    ...result,
    preference,
    remoteSeen,
    setPreference,
    toggleTvMode,
  };
}
