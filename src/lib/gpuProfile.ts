export type GpuTier = 'high' | 'medium' | 'lite';

export interface DeviceGraphicsProfile {
  webgl2Supported: boolean;
  gpuTier: GpuTier;
  recommendedDpr: [number, number];
  shouldForceLiteMode: boolean;
  batteryLevel: number | null;
  batteryCharging: boolean | null;
  rendererName: string;
}

interface BatteryManagerLike {
  level: number;
  charging: boolean;
  addEventListener: (type: string, listener: () => void) => void;
  removeEventListener: (type: string, listener: () => void) => void;
}

export async function detectDeviceGraphicsProfile(): Promise<DeviceGraphicsProfile> {
  if (typeof window === 'undefined') {
    return {
      webgl2Supported: true,
      gpuTier: 'high',
      recommendedDpr: [1, 2],
      shouldForceLiteMode: false,
      batteryLevel: null,
      batteryCharging: null,
      rendererName: 'ssr',
    };
  }

  let webgl2Supported = typeof WebGL2RenderingContext !== 'undefined';
  let rendererName = webgl2Supported ? 'WebGL2' : 'none';
  let maxTextureSize = 4096;

  // Lightweight one-shot capability probe (reads real renderer & max texture size, then releases context immediately)
  if (webgl2Supported && typeof document !== 'undefined') {
    try {
      const probeCanvas = document.createElement('canvas');
      probeCanvas.width = 1;
      probeCanvas.height = 1;
      const probeGl = probeCanvas.getContext('webgl2', {
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: 'default',
      });
      if (!probeGl) {
        webgl2Supported = false;
        rendererName = 'none';
      } else {
        const sizeParam = probeGl.getParameter(probeGl.MAX_TEXTURE_SIZE);
        if (typeof sizeParam === 'number' && Number.isFinite(sizeParam) && sizeParam > 0) {
          maxTextureSize = sizeParam;
        }
        const dbg = probeGl.getExtension('WEBGL_debug_renderer_info');
        if (dbg) {
          const unmasked = probeGl.getParameter(dbg.UNMASKED_RENDERER_WEBGL);
          if (typeof unmasked === 'string' && unmasked.trim()) {
            rendererName = unmasked.trim();
          }
        }
        probeGl.getExtension('WEBGL_lose_context')?.loseContext();
      }
    } catch {
      // Keep feature-detected fallback
    }
  }

  // Non-blocking battery check (150ms fast cap instead of 1000ms startup stall)
  let batteryLevel: number | null = null;
  let batteryCharging: boolean | null = null;
  try {
    const nav = navigator as Navigator & {
      getBattery?: () => Promise<BatteryManagerLike>;
    };
    if (typeof nav.getBattery === 'function') {
      const bat = await Promise.race<BatteryManagerLike | null>([
        nav.getBattery(),
        new Promise<null>((resolve) => {
          globalThis.setTimeout(() => resolve(null), 150);
        }),
      ]);
      if (bat) {
        batteryLevel = bat.level;
        batteryCharging = bat.charging;
      }
    }
  } catch {
    // Battery API unavailable on iOS/Firefox
  }

  const lowBattery =
    batteryLevel !== null && batteryLevel <= 0.15 && batteryCharging === false;
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const cores = navigator.hardwareConcurrency || 4;
  const softwareRenderer = /swiftshader|llvmpipe|software|mesa offscreen/i.test(rendererName);
  const isAppleGpu =
    /apple/i.test(rendererName) ||
    (typeof navigator !== 'undefined' && /iPhone|iPad|Macintosh/i.test(navigator.userAgent || ''));

  let gpuTier: GpuTier = 'high';
  if (!webgl2Supported || softwareRenderer || lowBattery) {
    gpuTier = 'lite';
  } else if (
    (!isAppleGpu && cores <= 4) ||
    maxTextureSize < 4096 ||
    (batteryLevel !== null && batteryLevel <= 0.3 && !batteryCharging)
  ) {
    gpuTier = 'medium';
  }

  const isSmartTvUa =
    typeof navigator !== 'undefined' &&
    /GoogleTV|Android\s*TV|Tizen|Web0S|WebOS|BRAVIA|AFT[A-Z0-9]+|SMART-TV|SmartTV|VIDAA|AppleTV/i.test(
      navigator.userAgent || ''
    );
  const isMobileViewport =
    window.innerWidth < 768 || window.matchMedia?.('(pointer: coarse)').matches;
  const recommendedDpr: [number, number] =
    isSmartTvUa
      ? [1, 1]
      : gpuTier === 'high' && !reducedMotion
        ? isMobileViewport
          ? [1, 1.25]
          : [1, 1.5]
        : [1, 1];

  return {
    webgl2Supported,
    gpuTier,
    recommendedDpr,
    shouldForceLiteMode: !webgl2Supported || lowBattery || softwareRenderer,
    batteryLevel,
    batteryCharging,
    rendererName,
  };
}

export function subscribeBatterySaver(
  onLowBatteryChange: (isLowBattery: boolean, level: number) => void
): () => void {
  if (typeof navigator === 'undefined') return () => {};
  const nav = navigator as Navigator & {
    getBattery?: () => Promise<BatteryManagerLike>;
  };
  if (typeof nav.getBattery !== 'function') return () => {};

  let battery: BatteryManagerLike | null = null;
  let cancelled = false;
  let lastLow: boolean | null = null;
  let lastLevelPct: number | null = null;

  const evaluate = () => {
    if (!battery || cancelled) return;
    const isLow = battery.level <= 0.15 && !battery.charging;
    const levelPct = Math.round(battery.level * 100);
    if (isLow === lastLow && levelPct === lastLevelPct) return;
    lastLow = isLow;
    lastLevelPct = levelPct;
    onLowBatteryChange(isLow, battery.level);
  };

  nav
    .getBattery()
    .then((b) => {
      if (cancelled) return;
      battery = b;
      evaluate();
      b.addEventListener('levelchange', evaluate);
      b.addEventListener('chargingchange', evaluate);
    })
    .catch(() => {});

  return () => {
    cancelled = true;
    if (battery) {
      battery.removeEventListener('levelchange', evaluate);
      battery.removeEventListener('chargingchange', evaluate);
    }
  };
}
