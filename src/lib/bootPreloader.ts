'use client';

import {
  getBundledQuranIndex,
  prewarmOfflineDatabase,
  prewarmTafsirData,
} from '@/lib/offlineStore';

export type BootHardwareTier = 'ultra' | 'balanced' | 'lite';

export type BootStageId =
  | 'init'
  | 'fonts'
  | 'storage'
  | 'quran'
  | 'modules'
  | 'tafsir'
  | 'ready';

export interface BootProgressSnapshot {
  progress: number; // 0..100
  stage: BootStageId;
  tier: BootHardwareTier;
  completedTasks: number;
  totalTasks: number;
  elapsedMs: number;
}

export interface BootModuleTask {
  id: string;
  priority: 'core' | 'enhanced' | 'background';
  weight: number;
  run: () => Promise<unknown>;
}

interface NavigatorHardwareHints extends Navigator {
  deviceMemory?: number;
  connection?: {
    saveData?: boolean;
    effectiveType?: string;
  };
}

export const MAX_BOOT_WAIT_MS = 3800;

/**
 * Inspects device RAM, CPU threads, and network Save-Data preferences to select
 * an optimal preloading strategy without over-allocating memory on low-end phones.
 */
export function detectBootHardwareTier(): BootHardwareTier {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return 'balanced';
  }
  const nav = navigator as NavigatorHardwareHints;
  const saveData = Boolean(nav.connection?.saveData);
  const effectiveType = nav.connection?.effectiveType ?? '';
  const deviceMemory = typeof nav.deviceMemory === 'number' ? nav.deviceMemory : 4;
  const cores = typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : 4;

  if (
    saveData ||
    effectiveType === 'slow-2g' ||
    effectiveType === '2g' ||
    deviceMemory <= 2 ||
    cores <= 2
  ) {
    return 'lite';
  }

  if (deviceMemory >= 6 || cores >= 6) {
    return 'ultra';
  }

  return 'balanced';
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    let settled = false;
    const timer = globalThis.setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(null);
      }
    }, ms);
    promise
      .then((val) => {
        if (!settled) {
          settled = true;
          globalThis.clearTimeout(timer);
          resolve(val);
        }
      })
      .catch(() => {
        if (!settled) {
          settled = true;
          globalThis.clearTimeout(timer);
          resolve(null);
        }
      });
  });
}

async function waitForFontsReady(): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  try {
    await withTimeout(document.fonts.ready, 1200);
  } catch {
    // Ignore font readiness errors
  }
}

export interface RunBootPreloadOptions {
  moduleTasks: BootModuleTask[];
  onProgress: (snapshot: BootProgressSnapshot) => void;
  signal?: AbortSignal;
}

/**
 * Tier-1 Smart Boot Preloader:
 * Prewarms fonts, IndexedDB, chunked Quran index (6,236 verses), and core JS chunks
 * before entering the main workspace so navigation is instantaneous (0ms).
 */
export async function runSmartBootPreload({
  moduleTasks,
  onProgress,
  signal,
}: RunBootPreloadOptions): Promise<BootHardwareTier> {
  const startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const tier = detectBootHardwareTier();

  // Select which module chunks belong to blocking Tier-1 boot based on hardware tier
  const tier1Modules = moduleTasks.filter((t) => {
    if (tier === 'lite') return t.priority === 'core' && t.weight >= 10;
    if (tier === 'balanced') return t.priority === 'core';
    return t.priority === 'core' || t.priority === 'enhanced';
  });

  interface InternalStep {
    stage: BootStageId;
    weight: number;
    run: () => Promise<unknown>;
  }

  const steps: InternalStep[] = [
    {
      stage: 'fonts',
      weight: 10,
      run: () => waitForFontsReady(),
    },
    {
      stage: 'storage',
      weight: 12,
      run: () => withTimeout(prewarmOfflineDatabase(), 1200),
    },
    {
      stage: 'quran',
      weight: 28,
      run: () => withTimeout(getBundledQuranIndex(), 2600),
    },
    ...tier1Modules.map((mod) => ({
      stage: 'modules' as BootStageId,
      weight: mod.weight,
      run: () => withTimeout(mod.run(), 2400),
    })),
  ];

  // On high-end devices, also warm Tafsir Al-Muyassar (2.4 MB) during Tier-1 boot
  if (tier === 'ultra') {
    steps.push({
      stage: 'tafsir',
      weight: 14,
      run: () => withTimeout(prewarmTafsirData(), 2000),
    });
  }

  const totalWeight = steps.reduce((sum, s) => sum + s.weight, 0) || 1;
  let completedWeight = 0;
  let completedTasks = 0;
  let currentStage: BootStageId = 'init';
  let finished = false;
  let maxEmittedProgress = 0;

  const emit = (forceProgress?: number, forceStage?: BootStageId) => {
    if (signal?.aborted) return;
    if (finished && forceStage !== 'ready') return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const rawPct =
      typeof forceProgress === 'number'
        ? forceProgress
        : Math.min(98, Math.round((completedWeight / totalWeight) * 100));
    const monotonicPct = Math.max(maxEmittedProgress, rawPct);
    maxEmittedProgress = monotonicPct;
    onProgress({
      progress: monotonicPct,
      stage: forceStage ?? currentStage,
      tier,
      completedTasks,
      totalTasks: steps.length,
      elapsedMs: Math.round(now - startedAt),
    });
  };

  emit(4, 'init');

  // Concurrency limit tuned to device tier so main thread stays 60 FPS
  const concurrency = tier === 'ultra' ? 4 : tier === 'balanced' ? 3 : 2;
  let cursor = 0;

  const runQueue = async () => {
    const workers = Array.from({ length: Math.min(concurrency, steps.length) }, async () => {
      while (cursor < steps.length && !finished && !signal?.aborted) {
        const idx = cursor;
        cursor += 1;
        const step = steps[idx];
        currentStage = step.stage;
        emit();
        try {
          await step.run();
        } catch {
          // Never fail boot on a single optional resource
        }
        if (finished || signal?.aborted) break;
        completedWeight += step.weight;
        completedTasks += 1;
        emit();
      }
    });
    await Promise.all(workers);
  };

  // Enforce hard upper bound so the user is NEVER stuck on the preloader
  await withTimeout(runQueue(), MAX_BOOT_WAIT_MS);
  finished = true;

  if (!signal?.aborted) {
    emit(100, 'ready');
  }

  return tier;
}

/**
 * Tier-2 Silent Background Hydration:
 * After the user enters the app, quietly warms Tafsir + secondary modal chunks
 * during browser idle time without causing scroll or touch jank.
 */
export function scheduleBackgroundHydration(
  remainingTasks: Array<() => Promise<unknown>>,
  tier: BootHardwareTier
): () => void {
  if (typeof window === 'undefined') return () => {};
  if (tier === 'lite') {
    // Respect Save-Data / low-RAM devices: only warm Tafsir lazily when requested
    return () => {};
  }

  // Always include idempotent prewarmTafsirData() so if Tier-1 timed out on ultra, it still warms
  const queue: Array<() => Promise<unknown>> = [
    () => prewarmTafsirData(),
    ...remainingTasks,
  ];

  let cancelled = false;
  let timeoutId: number | null = null;
  let idleId: number | null = null;

  type IdleWindow = Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    cancelIdleCallback?: (id: number) => void;
  };
  const win = window as IdleWindow;

  const runNext = (index: number) => {
    if (cancelled || index >= queue.length) return;

    const execute = () => {
      if (cancelled) return;
      if (typeof document !== 'undefined' && document.hidden) {
        timeoutId = window.setTimeout(() => runNext(index), 2000);
        return;
      }
      Promise.resolve()
        .then(() => queue[index]())
        .catch(() => {
          // Ignore background prewarm failures
        })
        .finally(() => {
          if (!cancelled) {
            timeoutId = window.setTimeout(() => runNext(index + 1), 260);
          }
        });
    };

    if (typeof win.requestIdleCallback === 'function') {
      idleId = win.requestIdleCallback(execute, { timeout: 3500 });
    } else {
      timeoutId = window.setTimeout(execute, 320);
    }
  };

  // Start silently 1.2s after entry so initial animations stay untouched
  timeoutId = window.setTimeout(() => runNext(0), 1200);

  return () => {
    cancelled = true;
    if (timeoutId !== null) window.clearTimeout(timeoutId);
    if (idleId !== null && typeof win.cancelIdleCallback === 'function') {
      win.cancelIdleCallback(idleId);
    }
  };
}
