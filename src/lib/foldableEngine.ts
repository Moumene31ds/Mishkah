'use client';

import { useCallback, useEffect, useState } from 'react';
import { getSetting, setSetting } from '@/lib/offlineStore';

export type FoldablePosture = 'standard' | 'dual-book' | 'flex-tabletop' | 'cover-compact';
export type FoldableModePreference = 'auto' | FoldablePosture;

export interface FoldableHardwareMetrics {
  hardwareDetected: boolean;
  detectedReason:
    | 'viewport-segments-horizontal'
    | 'viewport-segments-vertical'
    | 'device-posture-folded'
    | 'android-foldable-metrics'
    | 'cover-screen-geometry'
    | 'unfolded-book-geometry'
    | 'standard';
  suggestedPosture: FoldablePosture;
  hingeOrientation: 'none' | 'vertical' | 'horizontal';
  hingeGapPx: number;
  segmentCount: number;
  viewportWidth: number;
  viewportHeight: number;
  isSamsungFoldableLikely: boolean;
  deviceFormFactorLabelAr: string;
  deviceFormFactorLabelEn: string;
  deviceFormFactorLabelFr: string;
}

const FOLDABLE_PREF_KEY = 'foldableModePreference';

interface DevicePostureLike {
  type?: 'continuous' | 'folded';
  addEventListener?: (type: string, cb: () => void) => void;
  removeEventListener?: (type: string, cb: () => void) => void;
}

interface ViewportSegmentRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

function getNativeFoldableMetrics(): Partial<{
  isFoldableSize: boolean;
  isBookLayout: boolean;
  isCoverCompact: boolean;
  isInMultiWindow: boolean;
  screenWidthDp: number;
  screenHeightDp: number;
  smallestScreenWidthDp: number;
  manufacturer: string;
  model: string;
}> | null {
  if (typeof window === 'undefined') return null;
  try {
    const bridge = (
      window as unknown as {
        MishkahNativeOS?: { getFoldableMetricsJson?: () => string };
      }
    ).MishkahNativeOS;
    const raw = bridge?.getFoldableMetricsJson?.();
    if (!raw || !raw.trim().startsWith('{')) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

const STANDARD_FOLDABLE_METRICS: FoldableHardwareMetrics = {
  hardwareDetected: false,
  detectedReason: 'standard',
  suggestedPosture: 'standard',
  hingeOrientation: 'none',
  hingeGapPx: 0,
  segmentCount: 1,
  viewportWidth: 390,
  viewportHeight: 844,
  isSamsungFoldableLikely: false,
  deviceFormFactorLabelAr: 'هاتف قياسي',
  deviceFormFactorLabelEn: 'Standard Screen',
  deviceFormFactorLabelFr: 'Écran standard',
};

export function detectFoldableHardwareMetrics(): FoldableHardwareMetrics {
  if (typeof window === 'undefined') {
    return STANDARD_FOLDABLE_METRICS;
  }

  const w = window.innerWidth || 390;
  const h = window.innerHeight || 844;
  const aspect = w / Math.max(h, 1);
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const nativeMeta = getNativeFoldableMetrics();

  const isSamsung = /SM-F9|SM-F7|Samsung|Galaxy/i.test(
    `${ua} ${nativeMeta?.manufacturer || ''} ${nativeMeta?.model || ''}`
  );
  const isFoldModelUa = /SM-F9|SM-F7|Fold|Flip|Pixel Fold|CPH2551|PHN110|Surface Duo/i.test(
    `${ua} ${nativeMeta?.model || ''}`
  );

  // 1. Check CSS Viewport Segments Media Queries (Chrome/Samsung Internet/Android WebView Foldables)
  const hasHorizSegments = Boolean(
    window.matchMedia?.('(horizontal-viewport-segments: 2)').matches
  );
  const hasVertSegments = Boolean(
    window.matchMedia?.('(vertical-viewport-segments: 2)').matches
  );

  // 2. Check VisualViewport.segments (Foldables API)
  const vvSegments = (
    window.visualViewport as unknown as { segments?: ViewportSegmentRect[] | null } | undefined
  )?.segments;
  let hingeGapPx = 0;
  let segmentCount = 1;
  if (Array.isArray(vvSegments) && vvSegments.length >= 2) {
    segmentCount = vvSegments.length;
    const [s0, s1] = vvSegments;
    if (s1.left > s0.left + s0.width - 2) {
      hingeGapPx = Math.max(0, Math.round(s1.left - (s0.left + s0.width)));
    } else if (s1.top > s0.top + s0.height - 2) {
      hingeGapPx = Math.max(0, Math.round(s1.top - (s0.top + s0.height)));
    }
  }

  // 3. Check W3C Device Posture API (navigator.devicePosture)
  const devicePosture =
    typeof navigator !== 'undefined'
      ? (navigator as unknown as { devicePosture?: DevicePostureLike })?.devicePosture
      : undefined;
  const isPostureFolded = devicePosture?.type === 'folded';

  // Check horizontal segments BEFORE generic isPostureFolded so Galaxy Z Fold / Pixel Fold
  // book posture (vertical hinge, 2 horizontal segments) is classified as dual-book.
  if (hasHorizSegments) {
    return {
      hardwareDetected: true,
      detectedReason: 'viewport-segments-horizontal',
      suggestedPosture: 'dual-book',
      hingeOrientation: 'vertical',
      hingeGapPx: Math.max(hingeGapPx, 18),
      segmentCount: Math.max(segmentCount, 2),
      viewportWidth: w,
      viewportHeight: h,
      isSamsungFoldableLikely: isSamsung || isFoldModelUa,
      deviceFormFactorLabelAr: 'شاشة الكتاب المزدوجة (مفتوح)',
      deviceFormFactorLabelEn: 'Unfolded Dual-Book Display',
      deviceFormFactorLabelFr: 'Écran Livre Pliable (Ouvert)',
    };
  }

  if (hasVertSegments || isPostureFolded) {
    return {
      hardwareDetected: true,
      detectedReason: hasVertSegments ? 'viewport-segments-vertical' : 'device-posture-folded',
      suggestedPosture: 'flex-tabletop',
      hingeOrientation: 'horizontal',
      hingeGapPx: Math.max(hingeGapPx, 16),
      segmentCount: Math.max(segmentCount, 2),
      viewportWidth: w,
      viewportHeight: h,
      isSamsungFoldableLikely: isSamsung || isFoldModelUa,
      deviceFormFactorLabelAr: 'وضع الطاولة المرن (Flex 90°)',
      deviceFormFactorLabelEn: 'Flex Tabletop Mode (90°)',
      deviceFormFactorLabelFr: 'Mode Flex 90° (Plié)',
    };
  }

  // 4. Galaxy Z Flip FlexWindow / Z Fold narrow Cover Display geometry
  const isTinySquareCover = Math.max(w, h) <= 460 && Math.min(w, h) >= 240;
  const isNarrowFoldCover = w <= 368 && h >= 650 && aspect < 0.49;
  if (isTinySquareCover || isNarrowFoldCover || nativeMeta?.isCoverCompact) {
    return {
      hardwareDetected: isTinySquareCover || isFoldModelUa || Boolean(nativeMeta?.isCoverCompact),
      detectedReason: 'cover-screen-geometry',
      suggestedPosture: 'cover-compact',
      hingeOrientation: 'none',
      hingeGapPx: 0,
      segmentCount: 1,
      viewportWidth: w,
      viewportHeight: h,
      isSamsungFoldableLikely: isSamsung || isFoldModelUa,
      deviceFormFactorLabelAr: isTinySquareCover
        ? 'شاشة الغلاف الخارجية (Z Flip / Cover)'
        : 'شاشة الغلاف النحيفة (Cover)',
      deviceFormFactorLabelEn: isTinySquareCover
        ? 'Compact Cover Screen (FlexWindow)'
        : 'Slim Fold Cover Screen',
      deviceFormFactorLabelFr: 'Écran Externe Compact (Cover)',
    };
  }

  // 5. Unfolded Z Fold / Pixel Fold / Tablet squarish inner display
  const isUnfoldedSquareCanvas =
    w >= 580 && h >= 540 && ((aspect >= 0.72 && aspect <= 1.48) || Boolean(nativeMeta?.isBookLayout));
  if (isUnfoldedSquareCanvas || (nativeMeta?.isFoldableSize && w >= 580)) {
    const hardwareDetected = isFoldModelUa || Boolean(nativeMeta?.isFoldableSize);
    return {
      hardwareDetected,
      detectedReason: nativeMeta?.isFoldableSize
        ? 'android-foldable-metrics'
        : 'unfolded-book-geometry',
      suggestedPosture: 'dual-book',
      hingeOrientation: hardwareDetected ? 'vertical' : 'none',
      hingeGapPx: hardwareDetected ? 16 : 0,
      segmentCount: 2,
      viewportWidth: w,
      viewportHeight: h,
      isSamsungFoldableLikely: isSamsung || isFoldModelUa,
      deviceFormFactorLabelAr: 'نسخة الشاشة المزدوجة (Fold Unfolded)',
      deviceFormFactorLabelEn: 'Foldable Dual-Pane Edition',
      deviceFormFactorLabelFr: 'Édition Pliable Double-Écran',
    };
  }

  return {
    hardwareDetected: isFoldModelUa,
    detectedReason: 'standard',
    suggestedPosture: 'standard',
    hingeOrientation: 'none',
    hingeGapPx: 0,
    segmentCount: 1,
    viewportWidth: w,
    viewportHeight: h,
    isSamsungFoldableLikely: isSamsung || isFoldModelUa,
    deviceFormFactorLabelAr: 'عرض الهاتف القياسي',
    deviceFormFactorLabelEn: 'Standard Display',
    deviceFormFactorLabelFr: 'Affichage standard',
  };
}

export function useFoldableState() {
  const [preference, setPreferenceState] = useState<FoldableModePreference>('auto');
  // Start with SSR-safe constant to avoid React 19 hydration mismatches
  const [metrics, setMetrics] = useState<FoldableHardwareMetrics>(STANDARD_FOLDABLE_METRICS);

  useEffect(() => {
    let active = true;
    void getSetting<FoldableModePreference>(FOLDABLE_PREF_KEY, 'auto').then((saved) => {
      if (active && saved) setPreferenceState(saved);
    });

    const refresh = (ev?: Event) => {
      const detail = (ev as CustomEvent<{ preference?: FoldableModePreference }> | undefined)?.detail;
      if (detail?.preference) {
        setPreferenceState(detail.preference);
      }
      setMetrics(detectFoldableHardwareMetrics());
    };
    refresh();

    window.addEventListener('resize', refresh, { passive: true });
    window.addEventListener('orientationchange', refresh, { passive: true });
    window.addEventListener('mishkah-foldable-change', refresh, { passive: true });
    window.visualViewport?.addEventListener('resize', refresh, { passive: true });

    const mqHoriz = window.matchMedia?.('(horizontal-viewport-segments: 2)');
    const mqVert = window.matchMedia?.('(vertical-viewport-segments: 2)');
    mqHoriz?.addEventListener?.('change', refresh);
    mqVert?.addEventListener?.('change', refresh);

    const posture =
      typeof navigator !== 'undefined'
        ? (navigator as unknown as { devicePosture?: DevicePostureLike })?.devicePosture
        : undefined;
    posture?.addEventListener?.('change', refresh);

    return () => {
      active = false;
      window.removeEventListener('resize', refresh);
      window.removeEventListener('orientationchange', refresh);
      window.removeEventListener('mishkah-foldable-change', refresh);
      window.visualViewport?.removeEventListener('resize', refresh);
      mqHoriz?.removeEventListener?.('change', refresh);
      mqVert?.removeEventListener?.('change', refresh);
      posture?.removeEventListener?.('change', refresh);
    };
  }, []);

  const setPreference = useCallback((next: FoldableModePreference) => {
    setPreferenceState(next);
    void setSetting(FOLDABLE_PREF_KEY, next);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('mishkah-foldable-change', { detail: { preference: next } })
      );
    }
  }, []);

  const activePosture: FoldablePosture =
    preference === 'auto' ? metrics.suggestedPosture : preference;

  return {
    preference,
    setPreference,
    activePosture,
    metrics,
    isDualBook: activePosture === 'dual-book',
    isFlexTabletop: activePosture === 'flex-tabletop',
    isCoverCompact: activePosture === 'cover-compact',
  };
}
