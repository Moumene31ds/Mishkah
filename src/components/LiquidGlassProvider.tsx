'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  CIRCADIAN_PALETTES,
  type CircadianPalette,
} from '@/lib/prayerEngine';
import {
  detectDeviceGraphicsProfile,
  subscribeBatterySaver,
  type DeviceGraphicsProfile,
} from '@/lib/gpuProfile';
import {
  clearCustomBackgroundBlob,
  DEFAULT_CUSTOM_BG_CONFIG,
  getCustomBackgroundBlob,
  getCustomBackgroundConfig,
  getSetting,
  saveCustomBackgroundBlob,
  saveCustomBackgroundConfig,
  setSetting,
  type CustomBackgroundConfig,
} from '@/lib/offlineStore';
import { getSacredTemplateById, resolveAdaptiveTemplateMedia } from '@/data/sacredBackdrops';
import type { MajlisParticipant } from '@/lib/firebaseMajlis';

export type GlassLegibilityMode = 'clear' | 'tinted';

export interface RippleEvent {
  x: number; // local [0..1] on central lens
  y: number;
  createdAt: number; // performance.now() seconds
  strength: number;
}

export interface RegisteredPanel {
  id: string;
  el: HTMLElement;
  radiusPx: number;
  layerOrder: number;
  hover: number;
  opacity: number;
}

export interface TiltState {
  currentX: number;
  currentY: number;
  targetX: number;
  targetY: number;
}

export interface OrbVisualState {
  x: number;
  y: number;
  radius: number;
  active: boolean;
  color: [number, number, number];
  mergeProgress: number;
  merging: boolean;
}

interface LiquidGlassContextValue {
  glassMode: GlassLegibilityMode;
  toggleGlassMode: () => void;
  liteMode: boolean;
  toggleLiteMode: () => void;
  webglContextLost: boolean;
  setWebglContextLost: (lost: boolean) => void;
  gpuProfile: DeviceGraphicsProfile;
  palette: CircadianPalette;
  setAtmosphere: (opts: {
    palette: CircadianPalette;
    solarElevationDeg: number;
    lunarIlluminationPct: number;
    fluidLevel: number;
  }) => void;
  atmosphereRef: React.MutableRefObject<{
    palette: CircadianPalette;
    solarElevationNorm: number;
    lunarIlluminationNorm: number;
    fluidLevel: number;
  }>;
  tiltRef: React.MutableRefObject<TiltState>;
  ripplesRef: React.MutableRefObject<RippleEvent[]>;
  lensElRef: React.MutableRefObject<HTMLElement | null>;
  cachedLensBoundsRef: React.MutableRefObject<{
    left: number;
    top: number;
    width: number;
    height: number;
  } | null>;
  lensHoverRef: React.MutableRefObject<number>;
  panelsRef: React.MutableRefObject<Map<string, RegisteredPanel>>;
  panelsVersionRef: React.MutableRefObject<number>;
  orbsRef: React.MutableRefObject<OrbVisualState[]>;
  crescentPulseRef: React.MutableRefObject<number>;
  registerLensElement: (el: HTMLElement | null) => void;
  registerPanel: (id: string, el: HTMLElement, radiusPx: number, layerOrder: number) => void;
  unregisterPanel: (id: string) => void;
  setPanelHover: (id: string, hovered: boolean) => void;
  triggerShockwave: (clientX?: number, clientY?: number, strength?: number) => void;
  syncMajlisParticipants: (participants: MajlisParticipant[]) => void;
  triggerCrescentMerge: (hexColor?: string) => void;
  gyroSupported: boolean;
  gyroGranted: boolean;
  requestGyroPermission: () => Promise<boolean>;
  backgroundConfig: CustomBackgroundConfig;
  /** Live object URL (for untouched binary Blob) or orientation-adaptive preset URL */
  resolvedBackgroundUrl: string | null;
  viewportOrientation: 'portrait' | 'landscape';
  viewportSize: { width: number; height: number };
  uploadOriginalBackground: (file: File) => Promise<{
    width: number;
    height: number;
    byteSize: number;
    mimeType: string;
  }>;
  updateBackgroundConfig: (next: CustomBackgroundConfig) => void;
  resetBackgroundConfig: () => void;
  focusMode: boolean;
  toggleFocusMode: () => void;
}

const LiquidGlassContext = createContext<LiquidGlassContextValue | null>(null);

export interface LiquidGlassSurfaceSlice {
  glassMode: GlassLegibilityMode;
  liteMode: boolean;
  webglContextLost: boolean;
  registerPanel: (id: string, el: HTMLElement, radiusPx: number, layerOrder: number) => void;
  unregisterPanel: (id: string) => void;
  setPanelHover: (id: string, hovered: boolean) => void;
}

const LiquidGlassSurfaceContext = createContext<LiquidGlassSurfaceSlice | null>(null);

function inferImageMimeType(file: File): string {
  if (file.type && file.type.startsWith('image/')) return file.type;
  const lower = (file.name || '').toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.avif')) return 'image/avif';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.bmp')) return 'image/bmp';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  if (lower.endsWith('.heic')) return 'image/heic';
  if (lower.endsWith('.heif')) return 'image/heif';
  return 'image/jpeg';
}

function measureImageDimensionsFromUrl(
  objectUrl: string
): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = async () => {
      try {
        if (typeof img.decode === 'function') {
          await img.decode().catch(() => {});
        }
      } catch {
        // Proceed with loaded natural dimensions
      }
      const width = img.naturalWidth || img.width;
      const height = img.naturalHeight || img.height;
      if (width > 0 && height > 0) {
        resolve({ width, height });
      } else {
        reject(new Error('Invalid image dimensions'));
      }
    };
    img.onerror = () => reject(new Error('Invalid or unsupported image file'));
    img.src = objectUrl;
  });
}

function hexToRgb01(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [0.95, 0.78, 0.42];
  const n = parseInt(clean, 16);
  if (Number.isNaN(n)) return [0.95, 0.78, 0.42];
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export function LiquidGlassProvider({ children }: { children: React.ReactNode }) {
  const [glassMode, setGlassMode] = useState<GlassLegibilityMode>('clear');
  const [liteMode, setLiteMode] = useState(false);
  const [webglContextLost, setWebglContextLost] = useState(false);
  const manualLiteOverrideRef = useRef<boolean | null>(null);
  const gyroGrantedRef = useRef(false);
  const [palette, setPalette] = useState<CircadianPalette>(CIRCADIAN_PALETTES.isha);
  const [gyroSupported, setGyroSupported] = useState(false);
  const [gyroGranted, setGyroGranted] = useState(false);
  const [backgroundConfig, setBackgroundConfig] = useState<CustomBackgroundConfig>(
    DEFAULT_CUSTOM_BG_CONFIG
  );
  const [resolvedBackgroundUrl, setResolvedBackgroundUrl] = useState<string | null>(null);
  const [viewportSize, setViewportSize] = useState<{ width: number; height: number }>({
    width: 1280,
    height: 800,
  });
  const activeObjectUrlRef = useRef<string | null>(null);
  const bgRevisionRef = useRef(0);
  const revokeTimersRef = useRef<Map<ReturnType<typeof setTimeout>, string>>(new Map());
  const webgl2SupportedRef = useRef(true);
  const [focusMode, setFocusMode] = useState(false);
  const [gpuProfile, setGpuProfile] = useState<DeviceGraphicsProfile>({
    webgl2Supported: true,
    gpuTier: 'high',
    recommendedDpr: [1, 1.5],
    shouldForceLiteMode: false,
    batteryLevel: null,
    batteryCharging: null,
    rendererName: 'detecting',
  });

  const atmosphereRef = useRef({
    palette: CIRCADIAN_PALETTES.isha,
    solarElevationNorm: -0.25,
    lunarIlluminationNorm: 0.35,
    fluidLevel: 0.45,
  });

  const tiltRef = useRef<TiltState>({
    currentX: 0,
    currentY: 0,
    targetX: 0,
    targetY: 0,
  });

  const ripplesRef = useRef<RippleEvent[]>([]);
  const lensElRef = useRef<HTMLElement | null>(null);
  const cachedLensBoundsRef = useRef<{
    left: number;
    top: number;
    width: number;
    height: number;
  } | null>(null);
  const lensHoverRef = useRef(0);
  const panelsRef = useRef<Map<string, RegisteredPanel>>(new Map());
  const panelsVersionRef = useRef(0);
  const crescentPulseRef = useRef(0);

  // Pre-seed serene ambient bioluminescent orbs behind the horizon lens
  const orbsRef = useRef<OrbVisualState[]>(
    Array.from({ length: 12 }, (_, idx) => {
      const angle = (idx / 6) * Math.PI * 2;
      const active = idx < 4;
      return {
        x: 0.5 + Math.cos(angle) * (0.22 + (idx % 3) * 0.06),
        y: 0.54 + Math.sin(angle) * 0.16,
        radius: 0.032 + (idx % 3) * 0.008,
        active,
        color:
          idx === 0
            ? [0.21, 0.83, 0.6]
            : idx === 1
            ? [0.98, 0.75, 0.15]
            : idx === 2
            ? [0.65, 0.55, 0.98]
            : [0.38, 0.65, 0.98],
        mergeProgress: 0,
        merging: false,
      };
    })
  );

  const swapActiveObjectUrl = useCallback((nextObjectUrl: string | null) => {
    const prev = activeObjectUrlRef.current;
    activeObjectUrlRef.current = nextObjectUrl;
    setResolvedBackgroundUrl(nextObjectUrl);
    if (prev && prev !== nextObjectUrl && prev.startsWith('blob:')) {
      // Delay revocation slightly so in-flight WebGL/DOM swaps never hit a revoked blob URL
      const timer = globalThis.setTimeout(() => {
        revokeTimersRef.current.delete(timer);
        try {
          URL.revokeObjectURL(prev);
        } catch {
          // Ignore
        }
      }, 1500);
      revokeTimersRef.current.set(timer, prev);
    }
  }, []);

  // Restore user preferences + detect GPU & Battery status
  useEffect(() => {
    let active = true;
    const hydrationRev = bgRevisionRef.current;
    getSetting<GlassLegibilityMode>('glassMode', 'clear').then((saved) => {
      if (active) setGlassMode(saved);
    });
    void (async () => {
      const savedBg = await getCustomBackgroundConfig();
      if (!active || !savedBg || bgRevisionRef.current !== hydrationRev) return;

      if (savedBg.mode === 'image' && savedBg.hasOriginalBlob) {
        const blob = await getCustomBackgroundBlob();
        if (!active || bgRevisionRef.current !== hydrationRev) return;
        if (blob) {
          const objUrl = URL.createObjectURL(blob);
          swapActiveObjectUrl(objUrl);
          setBackgroundConfig(savedBg);
          return;
        }
        // Fallback if blob was evicted by OS storage cleanup
        if (savedBg.imageDataUrl) {
          swapActiveObjectUrl(savedBg.imageDataUrl);
          setBackgroundConfig(savedBg);
        } else {
          setBackgroundConfig(DEFAULT_CUSTOM_BG_CONFIG);
        }
        return;
      }

      setBackgroundConfig(savedBg);
      swapActiveObjectUrl(savedBg.mode === 'circadian' ? null : savedBg.imageDataUrl);
    })();

    detectDeviceGraphicsProfile().then((profile) => {
      if (!active) return;
      webgl2SupportedRef.current = profile.webgl2Supported;
      setGpuProfile(profile);
      if (profile.shouldForceLiteMode) {
        setLiteMode(true);
      }
    });

    const unsubBattery = subscribeBatterySaver((isLowBattery, level) => {
      if (!active) return;
      setGpuProfile((prev) => ({
        ...prev,
        batteryLevel: level,
        shouldForceLiteMode: !prev.webgl2Supported || isLowBattery,
      }));
      if (manualLiteOverrideRef.current === null) {
        setLiteMode(!webgl2SupportedRef.current || isLowBattery);
      }
    });

    if (typeof window !== 'undefined' && 'DeviceOrientationEvent' in window) {
      setGyroSupported(true);
    }

    const timersMap = revokeTimersRef.current;
    return () => {
      active = false;
      unsubBattery();
      timersMap.forEach((url, timer) => {
        globalThis.clearTimeout(timer);
        try {
          URL.revokeObjectURL(url);
        } catch {
          // Ignore
        }
      });
      timersMap.clear();
      if (activeObjectUrlRef.current?.startsWith('blob:')) {
        try {
          URL.revokeObjectURL(activeObjectUrlRef.current);
        } catch {
          // Ignore
        }
        activeObjectUrlRef.current = null;
      }
    };
  }, [swapActiveObjectUrl]);

  // Smooth desktop pointer tracking + live viewport size/orientation tracking
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncViewport = () => {
      setViewportSize((prev) =>
        prev.width === window.innerWidth && prev.height === window.innerHeight
          ? prev
          : { width: window.innerWidth, height: window.innerHeight }
      );
    };
    syncViewport();
    let resizeTimer: ReturnType<typeof setTimeout> | null = null;
    const onResize = () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(syncViewport, 120);
    };
    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('orientationchange', onResize, { passive: true });
    return () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  const viewportOrientation: 'portrait' | 'landscape' =
    viewportSize.width / Math.max(1, viewportSize.height) < 0.85 ? 'portrait' : 'landscape';

  const effectiveBackgroundUrl = useMemo<string | null>(() => {
    if (backgroundConfig.mode === 'circadian') return null;
    if (backgroundConfig.mode === 'preset') {
      const tpl = getSacredTemplateById(backgroundConfig.presetId);
      if (tpl) {
        return resolveAdaptiveTemplateMedia(
          tpl,
          viewportSize.width,
          viewportSize.height,
          backgroundConfig.autoAdaptScreen ?? true
        ).url;
      }
      return resolvedBackgroundUrl ?? backgroundConfig.imageDataUrl;
    }
    return resolvedBackgroundUrl;
  }, [backgroundConfig.mode, backgroundConfig.presetId, backgroundConfig.autoAdaptScreen, backgroundConfig.imageDataUrl, resolvedBackgroundUrl, viewportSize.width, viewportSize.height]);

  // Smooth desktop pointer tracking (strictly ignore touch drags so mobile scrolling never jerks tilt)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const nx = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 2;
      const ny = (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * 2;
      tiltRef.current.targetX = Math.max(-1, Math.min(1, nx));
      tiltRef.current.targetY = Math.max(-1, Math.min(1, -ny));
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', onPointerMove);
  }, []);

  // DeviceOrientation gyroscope tracking — disabled when liteMode is active or tab is hidden!
  useEffect(() => {
    if (typeof window === 'undefined' || !gyroSupported || liteMode) return;
    const onOrientation = (ev: DeviceOrientationEvent) => {
      if (document.hidden || ev.gamma === null || ev.beta === null) return;
      if (!gyroGrantedRef.current) {
        gyroGrantedRef.current = true;
        setGyroGranted(true);
      }
      const gx = Math.max(-1, Math.min(1, ev.gamma / 35));
      const gy = Math.max(-1, Math.min(1, (ev.beta - 45) / 35));
      // Ignore tiny sensor jitter (<0.02) so idle WebGL pacing stays active
      if (
        Math.abs(gx - tiltRef.current.targetX) > 0.02 ||
        Math.abs(gy - tiltRef.current.targetY) > 0.02
      ) {
        tiltRef.current.targetX = gx;
        tiltRef.current.targetY = gy;
      }
    };
    window.addEventListener('deviceorientation', onOrientation, { passive: true });
    return () => window.removeEventListener('deviceorientation', onOrientation);
  }, [gyroSupported, liteMode]);

  const requestGyroPermission = useCallback(async () => {
    if (typeof window === 'undefined') return false;
    const DevOrient = window.DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (DevOrient && typeof DevOrient.requestPermission === 'function') {
      try {
        const res = await DevOrient.requestPermission();
        const ok = res === 'granted';
        gyroGrantedRef.current = ok;
        setGyroGranted(ok);
        return ok;
      } catch {
        return false;
      }
    }
    gyroGrantedRef.current = true;
    setGyroGranted(true);
    return true;
  }, []);

  const toggleGlassMode = useCallback(() => {
    setGlassMode((prev) => {
      const next = prev === 'clear' ? 'tinted' : 'clear';
      void setSetting('glassMode', next);
      return next;
    });
  }, []);

  const toggleLiteMode = useCallback(() => {
    setLiteMode((prev) => {
      const next = !prev;
      manualLiteOverrideRef.current = next;
      return next;
    });
  }, []);

  const uploadOriginalBackground = useCallback(
    async (file: File) => {
      // Block SVG (XSS vector) and enforce 25 MB upload cap
      const lowerName = (file.name || '').toLowerCase();
      const mimeType = inferImageMimeType(file);
      if (mimeType === 'image/svg+xml' || lowerName.endsWith('.svg')) {
        throw new Error('SVG backgrounds are not allowed for security reasons');
      }
      if (file.size > 25 * 1024 * 1024) {
        throw new Error('Background image exceeds 25 MB limit');
      }

      const myRev = ++bgRevisionRef.current;
      // Read exact bit-for-bit original bytes (ZERO compression, ZERO resizing, ZERO canvas re-encoding).
      // Copying into an owned Blob also protects against Android WebView content:// URI revocation.
      const buffer = await file.arrayBuffer();
      const rawBlob = new Blob([buffer], { type: mimeType });
      const objectUrl = URL.createObjectURL(rawBlob);

      let dims: { width: number; height: number };
      try {
        dims = await measureImageDimensionsFromUrl(objectUrl);
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        throw err;
      }

      if (bgRevisionRef.current !== myRev) {
        URL.revokeObjectURL(objectUrl);
        return {
          width: dims.width,
          height: dims.height,
          byteSize: rawBlob.size,
          mimeType,
        };
      }

      const persisted = await saveCustomBackgroundBlob(rawBlob);
      const nextConfig: CustomBackgroundConfig = {
        ...DEFAULT_CUSTOM_BG_CONFIG,
        mode: 'image',
        presetId: undefined,
        imageDataUrl: null,
        hasOriginalBlob: persisted,
        originalWidth: dims.width,
        originalHeight: dims.height,
        originalByteSize: rawBlob.size,
        originalMimeType: mimeType,
        originalFileName: file.name || 'wallpaper',
        aspect: dims.width / Math.max(dims.height, 1),
        // Preserve 100% true-to-original visual clarity by default (user can optionally adjust sliders)
        dim: 0,
        blur: 0,
        atmosphereMix: 0,
        brightness: 1,
        contrast: 1,
        saturation: 1,
        warmth: 0,
        vignette: 0,
        scrimTone: 'auto',
        colorPreset: 'original',
        fitMode: 'cover',
        autoAdaptScreen: true,
        focalX: 50,
        focalY: 50,
        parallaxStrength: 0.25,
        kenBurns: false,
        animatedOverlay: 'none',
        autoDayNightPair: false,
        slideshowEnabled: false,
      };

      swapActiveObjectUrl(objectUrl);
      setBackgroundConfig(nextConfig);
      if (persisted) {
        void saveCustomBackgroundConfig(nextConfig);
      }

      return {
        width: dims.width,
        height: dims.height,
        byteSize: rawBlob.size,
        mimeType,
      };
    },
    [swapActiveObjectUrl]
  );

  const updateBackgroundConfig = useCallback(
    (next: CustomBackgroundConfig) => {
      bgRevisionRef.current += 1;
      if (next.mode === 'circadian') {
        swapActiveObjectUrl(null);
        void clearCustomBackgroundBlob();
      } else if (next.mode === 'preset') {
        swapActiveObjectUrl(next.imageDataUrl);
        void clearCustomBackgroundBlob();
      } else if (next.mode === 'image' && !next.hasOriginalBlob && next.imageDataUrl) {
        swapActiveObjectUrl(next.imageDataUrl);
      }
      setBackgroundConfig(next);
      void saveCustomBackgroundConfig(next);
    },
    [swapActiveObjectUrl]
  );

  const resetBackgroundConfig = useCallback(() => {
    bgRevisionRef.current += 1;
    swapActiveObjectUrl(null);
    setBackgroundConfig(DEFAULT_CUSTOM_BG_CONFIG);
    void clearCustomBackgroundBlob();
    void saveCustomBackgroundConfig(DEFAULT_CUSTOM_BG_CONFIG);
  }, [swapActiveObjectUrl]);

  // Automatic Sacred Day/Night Pair Sync with Theme Mode (Dark <-> Light)
  useEffect(() => {
    if (typeof document === 'undefined' || !backgroundConfig.autoDayNightPair) return;
    if (backgroundConfig.mode === 'image') return;

    const applyPairedTheme = () => {
      const isLightNow =
        document.documentElement.getAttribute('data-theme') === 'light' ||
        document.documentElement.classList.contains('mishkah-light');
      const targetId = isLightNow
        ? backgroundConfig.pairedLightPresetId
        : backgroundConfig.pairedDarkPresetId;
      if (!targetId || targetId === backgroundConfig.presetId) return;
      const tpl = getSacredTemplateById(targetId);
      if (!tpl) return;
      updateBackgroundConfig({
        ...backgroundConfig,
        mode: 'preset',
        presetId: tpl.id,
        imageDataUrl: tpl.imageUrl,
        hasOriginalBlob: false,
        aspect: tpl.aspect,
        dim: tpl.recommendedDim,
        blur: tpl.recommendedBlur,
        atmosphereMix: tpl.recommendedAtmoMix,
        scrimTone: 'auto',
      });
    };

    applyPairedTheme();
    const observer = new MutationObserver(applyPairedTheme);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'class'],
    });
    return () => observer.disconnect();
  }, [backgroundConfig, updateBackgroundConfig]);

  // Automatic Sacred Sites Slideshow Rotation
  useEffect(() => {
    if (!backgroundConfig.slideshowEnabled) return;
    const pool = backgroundConfig.slideshowPresetIds?.filter(Boolean) ?? [];
    if (pool.length < 2) return;
    const intervalMs = Math.max(30, Math.min(600, backgroundConfig.slideshowIntervalSec ?? 120)) * 1000;

    const timer = window.setInterval(() => {
      if (document.hidden) return;
      const currIdx = pool.indexOf(backgroundConfig.presetId || '');
      const nextId = pool[(currIdx + 1) % pool.length];
      const tpl = getSacredTemplateById(nextId);
      if (!tpl) return;
      updateBackgroundConfig({
        ...backgroundConfig,
        mode: 'preset',
        presetId: tpl.id,
        imageDataUrl: tpl.imageUrl,
        hasOriginalBlob: false,
        aspect: tpl.aspect,
        dim: tpl.recommendedDim,
        blur: tpl.recommendedBlur,
        atmosphereMix: tpl.recommendedAtmoMix,
      });
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [backgroundConfig, updateBackgroundConfig]);

  const toggleFocusMode = useCallback(() => {
    setFocusMode((prev) => !prev);
  }, []);

  const setAtmosphere = useCallback(
    (opts: {
      palette: CircadianPalette;
      solarElevationDeg: number;
      lunarIlluminationPct: number;
      fluidLevel: number;
    }) => {
      setPalette((prev) => (prev.phase === opts.palette.phase ? prev : opts.palette));
      atmosphereRef.current = {
        palette: opts.palette,
        solarElevationNorm: Math.max(-1, Math.min(1, opts.solarElevationDeg / 45)),
        lunarIlluminationNorm: Math.max(0, Math.min(1, opts.lunarIlluminationPct / 100)),
        fluidLevel: Math.max(0.0, Math.min(1.0, opts.fluidLevel)),
      };
    },
    []
  );

  const registerLensElement = useCallback((el: HTMLElement | null) => {
    lensElRef.current = el;
    if (!el) {
      cachedLensBoundsRef.current = null;
    }
  }, []);

  const registerPanel = useCallback(
    (id: string, el: HTMLElement, radiusPx: number, layerOrder: number) => {
      panelsRef.current.set(id, {
        id,
        el,
        radiusPx,
        layerOrder,
        hover: 0,
        opacity: 1,
      });
      panelsVersionRef.current += 1;
    },
    []
  );

  const unregisterPanel = useCallback((id: string) => {
    if (panelsRef.current.delete(id)) {
      panelsVersionRef.current += 1;
    }
  }, []);

  const setPanelHover = useCallback((id: string, hovered: boolean) => {
    const p = panelsRef.current.get(id);
    if (p) p.hover = hovered ? 1 : 0;
  }, []);

  // Invalidate cached lens bounds whenever viewport resizes, rotates, or scrolls
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const invalidate = () => {
      cachedLensBoundsRef.current = null;
    };
    window.addEventListener('resize', invalidate, { passive: true });
    window.addEventListener('orientationchange', invalidate, { passive: true });
    window.addEventListener('scroll', invalidate, { passive: true, capture: true });
    return () => {
      window.removeEventListener('resize', invalidate);
      window.removeEventListener('orientationchange', invalidate);
      window.removeEventListener('scroll', invalidate, { capture: true } as EventListenerOptions);
    };
  }, []);

  const triggerShockwave = useCallback(
    (clientX?: number, clientY?: number, strength = 1.0) => {
      let x = 0.5;
      let y = 0.5;
      if (
        typeof clientX === 'number' &&
        typeof clientY === 'number' &&
        (cachedLensBoundsRef.current || lensElRef.current)
      ) {
        let rect = cachedLensBoundsRef.current;
        if (!rect && lensElRef.current) {
          const r = lensElRef.current.getBoundingClientRect();
          rect = { left: r.left, top: r.top, width: r.width, height: r.height };
          cachedLensBoundsRef.current = rect;
        }
        if (rect && rect.width > 0 && rect.height > 0) {
          x = Math.max(0.05, Math.min(0.95, (clientX - rect.left) / rect.width));
          y = Math.max(0.05, Math.min(0.95, 1 - (clientY - rect.top) / rect.height));
        }
      }
      const nowSec = typeof performance !== 'undefined' ? performance.now() * 0.001 : 0;
      const next = [...ripplesRef.current, { x, y, createdAt: nowSec, strength }];
      ripplesRef.current = next.slice(-4);
    },
    []
  );

  const syncMajlisParticipants = useCallback((participants: MajlisParticipant[]) => {
    const activeOnline = participants.filter((p) => p.isOnline).slice(0, 12);
    orbsRef.current = orbsRef.current.map((existing, idx) => {
      const p = activeOnline[idx];
      if (!p) {
        return { ...existing, active: false, merging: false, mergeProgress: 0 };
      }
      const angle = (idx / Math.max(activeOnline.length, 1)) * Math.PI * 2 + 0.3;
      const distX = 0.22 + (idx % 3) * 0.065;
      const distY = 0.14 + (idx % 2) * 0.06;
      return {
        x: 0.5 + Math.cos(angle) * distX,
        y: 0.54 + Math.sin(angle) * distY,
        radius: 0.03 + Math.min(p.completedJuzCount, 5) * 0.004,
        active: true,
        color: hexToRgb01(p.orbColor),
        mergeProgress: existing.merging ? existing.mergeProgress : 0,
        merging: existing.merging,
      };
    });
  }, []);

  const triggerCrescentMerge = useCallback((hexColor?: string) => {
    crescentPulseRef.current = 1.0;
    const list = orbsRef.current;
    const targetIdx = list.findIndex((o) => o.active && !o.merging);
    const idx = targetIdx >= 0 ? targetIdx : 0;
    list[idx] = {
      ...list[idx],
      active: true,
      merging: true,
      mergeProgress: 0.01,
      ...(hexColor ? { color: hexToRgb01(hexColor) } : {}),
    };
    triggerShockwave(undefined, undefined, 1.35);
  }, [triggerShockwave]);

  const value = useMemo<LiquidGlassContextValue>(
    () => ({
      glassMode,
      toggleGlassMode,
      liteMode,
      toggleLiteMode,
      webglContextLost,
      setWebglContextLost,
      gpuProfile,
      palette,
      setAtmosphere,
      atmosphereRef,
      tiltRef,
      ripplesRef,
      lensElRef,
      cachedLensBoundsRef,
      lensHoverRef,
      panelsRef,
      panelsVersionRef,
      orbsRef,
      crescentPulseRef,
      registerLensElement,
      registerPanel,
      unregisterPanel,
      setPanelHover,
      triggerShockwave,
      syncMajlisParticipants,
      triggerCrescentMerge,
      gyroSupported,
      gyroGranted,
      requestGyroPermission,
      backgroundConfig,
      resolvedBackgroundUrl: effectiveBackgroundUrl,
      viewportOrientation,
      viewportSize,
      uploadOriginalBackground,
      updateBackgroundConfig,
      resetBackgroundConfig,
      focusMode,
      toggleFocusMode,
    }),
    [
      glassMode,
      toggleGlassMode,
      liteMode,
      toggleLiteMode,
      webglContextLost,
      gpuProfile,
      palette,
      setAtmosphere,
      registerLensElement,
      registerPanel,
      unregisterPanel,
      setPanelHover,
      triggerShockwave,
      syncMajlisParticipants,
      triggerCrescentMerge,
      gyroSupported,
      gyroGranted,
      requestGyroPermission,
      backgroundConfig,
      effectiveBackgroundUrl,
      viewportOrientation,
      viewportSize,
      uploadOriginalBackground,
      updateBackgroundConfig,
      resetBackgroundConfig,
      focusMode,
      toggleFocusMode,
    ]
  );

  const surfaceSlice = useMemo<LiquidGlassSurfaceSlice>(
    () => ({
      glassMode,
      liteMode,
      webglContextLost,
      registerPanel,
      unregisterPanel,
      setPanelHover,
    }),
    [glassMode, liteMode, webglContextLost, registerPanel, unregisterPanel, setPanelHover]
  );

  return (
    <LiquidGlassSurfaceContext.Provider value={surfaceSlice}>
      <LiquidGlassContext.Provider value={value}>
        {children}
      </LiquidGlassContext.Provider>
    </LiquidGlassSurfaceContext.Provider>
  );
}

export function useLiquidGlassSurface(): LiquidGlassSurfaceSlice {
  const ctx = useContext(LiquidGlassSurfaceContext);
  if (!ctx) {
    throw new Error('useLiquidGlassSurface must be used within LiquidGlassProvider');
  }
  return ctx;
}

export function useLiquidGlass() {
  const ctx = useContext(LiquidGlassContext);
  if (!ctx) {
    throw new Error('useLiquidGlass must be used within LiquidGlassProvider');
  }
  return ctx;
}
