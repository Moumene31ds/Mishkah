'use client';

import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  COSMOS_FRAGMENT_SHADER,
  COSMOS_VERTEX_SHADER,
  LENS_FRAGMENT_SHADER,
  LENS_VERTEX_SHADER,
  UI_GLASS_FRAGMENT_SHADER,
  UI_GLASS_VERTEX_SHADER,
} from '@/shaders/liquidGlass';
import {
  useLiquidGlass,
  type RegisteredPanel,
} from '@/components/LiquidGlassProvider';
import {
  getBackdropFallbackChain,
  getSacredTemplateById,
  resolveScrimColorRgb,
} from '@/data/sacredBackdrops';

const MAX_UI_PANELS = 14;
const MAX_CUSTOM_BG_DIM = 2048; // Sharp UHD refraction texture for 4K sacred backdrops

const BACKDROP_VERTEX_SHADER = /* glsl */ `
attribute vec2 position;
attribute vec2 uv;
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const BACKDROP_FRAGMENT_SHADER = /* glsl */ `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vUv;
uniform sampler2D uBgTexture;
void main() {
  gl_FragColor = texture2D(uBgTexture, vUv);
}
`;

function compileShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createProgram(
  gl: WebGL2RenderingContext,
  vsSource: string,
  fsSource: string
): WebGLProgram | null {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSource);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSource);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }
  const prog = gl.createProgram();
  if (!prog) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.bindAttribLocation(prog, 0, 'position');
  gl.bindAttribLocation(prog, 1, 'uv');
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteProgram(prog);
    return null;
  }
  return prog;
}

async function createDownscaledTextureSource(
  img: HTMLImageElement,
  maxDim: number
): Promise<HTMLImageElement | ImageBitmap> {
  const natW = img.naturalWidth || img.width;
  const natH = img.naturalHeight || img.height;
  if (natW <= maxDim && natH <= maxDim) return img;
  if (typeof createImageBitmap === 'function') {
    const scale = maxDim / Math.max(natW, natH);
    const targetW = Math.max(1, Math.floor(natW * scale));
    const targetH = Math.max(1, Math.floor(natH * scale));
    return createImageBitmap(img, {
      resizeWidth: targetW,
      resizeHeight: targetH,
      resizeQuality: 'high',
    });
  }
  return img;
}

function createTexture(gl: WebGL2RenderingContext): WebGLTexture | null {
  const tex = gl.createTexture();
  if (!tex) return null;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return tex;
}

/**
 * Zero-dependency Dual-Pass WebGL2 Optical Refraction Canvas.
 * Replaces three.js (875KB) + @react-three/fiber (391KB) with a 1-VBO native WebGL2 pipeline:
 * - True 0 FPS pause when hidden, modalOpen, or paused
 * - True 24 FPS idle pacing (skips gl.drawArrays completely between frames)
 * - Downscaled <=1024px custom wallpaper texture (saves ~80MB VRAM)
 */
export const LiquidGlassCanvas = memo(function LiquidGlassCanvas({
  paused = false,
  modalOpen = false,
}: {
  paused?: boolean;
  modalOpen?: boolean;
} = {}) {
  const {
    liteMode,
    webglContextLost,
    setWebglContextLost,
    gpuProfile,
    palette,
    glassMode,
    backgroundConfig,
    resolvedBackgroundUrl,
    atmosphereRef,
    tiltRef,
    lensHoverRef,
    ripplesRef,
    crescentPulseRef,
    lensElRef,
    panelsRef,
    panelsVersionRef,
  } = useLiquidGlass();

  const [mounted, setMounted] = useState(false);
  const [isLightTheme, setIsLightTheme] = useState(false);
  const [fallbackIndex, setFallbackIndex] = useState(0);
  const isLightThemeRef = useRef(false);
  const kickLoopRef = useRef<(() => void) | null>(null);
  const clearCanvasRef = useRef<(() => void) | null>(null);
  const clearRafRef = useRef<number | null>(null);
  const [contextRestoreEpoch, setContextRestoreEpoch] = useState(0);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const check = () => {
      const nextLight =
        document.documentElement.getAttribute('data-theme') === 'light' ||
        document.documentElement.classList.contains('mishkah-light');
      isLightThemeRef.current = nextLight;
      setIsLightTheme(nextLight);
      kickLoopRef.current?.();
    };
    check();
    const observer = new MutationObserver(check);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'class'],
    });
    return () => observer.disconnect();
  }, []);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Keep latest reactive props in refs so the single WebGL2 lifecycle never tears down on prop updates
  const latestRef = useRef({
    paused,
    modalOpen,
    palette,
    glassMode,
    backgroundConfig,
    resolvedBackgroundUrl,
    gpuProfile,
  });
  latestRef.current = {
    paused,
    modalOpen,
    palette,
    glassMode,
    backgroundConfig,
    resolvedBackgroundUrl,
    gpuProfile,
  };

  useEffect(() => {
    setFallbackIndex(0);
  }, [resolvedBackgroundUrl, backgroundConfig.presetId]);

  const activeTemplate = useMemo(
    () => (backgroundConfig.mode === 'preset' ? getSacredTemplateById(backgroundConfig.presetId) : undefined),
    [backgroundConfig.mode, backgroundConfig.presetId]
  );

  const fallbackChain = useMemo(
    () => getBackdropFallbackChain(activeTemplate, resolvedBackgroundUrl),
    [activeTemplate, resolvedBackgroundUrl]
  );

  const displayBackgroundUrl = fallbackChain[fallbackIndex] ?? resolvedBackgroundUrl;

  // Custom background texture state
  const customBgMetaRef = useRef<{
    ready: boolean;
    aspect: number;
    pendingUpload: HTMLImageElement | ImageBitmap | null;
    dirty: boolean;
  }>({ ready: false, aspect: 16 / 9, pendingUpload: null, dirty: false });

  useEffect(() => {
    setMounted(true);
  }, []);

  // Load & downscale custom background image when URL changes
  useEffect(() => {
    if (!mounted || liteMode) return;
    const effectiveUrl = displayBackgroundUrl;
    if (backgroundConfig.mode === 'circadian' || !effectiveUrl) {
      if (customBgMetaRef.current.pendingUpload && 'close' in customBgMetaRef.current.pendingUpload) {
        try {
          (customBgMetaRef.current.pendingUpload as ImageBitmap).close();
        } catch {
          // ignore
        }
      }
      customBgMetaRef.current = { ready: false, aspect: 16 / 9, pendingUpload: null, dirty: true };
      kickLoopRef.current?.();
      return;
    }

    let cancelled = false;
    const currentFallbackIndex = fallbackIndex;
    const img = new Image();
    if (/^https?:\/\//i.test(effectiveUrl)) {
      img.crossOrigin = 'anonymous';
    }
    img.decoding = 'async';
    img.onload = () => {
      if (cancelled) return;
      const aspect = (img.naturalWidth || 16) / Math.max(1, img.naturalHeight || 9);
      void createDownscaledTextureSource(img, MAX_CUSTOM_BG_DIM)
        .then((src) => {
          if (cancelled) {
            if ('close' in src) {
              try {
                (src as ImageBitmap).close();
              } catch {
                // ignore
              }
            }
            return;
          }
          customBgMetaRef.current = {
            ready: true,
            aspect,
            pendingUpload: src,
            dirty: true,
          };
          kickLoopRef.current?.();
        })
        .catch(() => {
          if (cancelled) return;
          customBgMetaRef.current = {
            ready: true,
            aspect,
            pendingUpload: img,
            dirty: true,
          };
          kickLoopRef.current?.();
        });
    };
    img.onerror = () => {
      if (cancelled) return;
      customBgMetaRef.current = { ready: false, aspect: 16 / 9, pendingUpload: null, dirty: true };
      setFallbackIndex((i) => (i === currentFallbackIndex && i + 1 < fallbackChain.length ? i + 1 : i));
    };
    img.src = effectiveUrl;

    return () => {
      cancelled = true;
    };
  }, [mounted, liteMode, backgroundConfig.mode, displayBackgroundUrl, fallbackIndex, fallbackChain.length]);

  // Trigger immediate RAF resume whenever paused/modalOpen toggles, and clear canvas to transparent
  // immediately when a wallpaper is active behind a modal so the live photo shows without occlusion.
  useEffect(() => {
    if (backgroundConfig.mode !== 'circadian' && resolvedBackgroundUrl && modalOpen) {
      clearCanvasRef.current?.();
    }
    if (!paused && !modalOpen) {
      kickLoopRef.current?.();
    }
  }, [paused, modalOpen, backgroundConfig.mode, resolvedBackgroundUrl]);

  // Core WebGL2 Dual-Pass Renderer Lifecycle
  // Note: webglContextLost is intentionally NOT a dependency so webglcontextrestored remains attached for recovery!
  useEffect(() => {
    if (!mounted || liteMode) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext('webgl2', {
      antialias: false,
      alpha: true,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: false,
      powerPreference: 'default',
    });

    if (!gl) {
      setWebglContextLost(true);
      return;
    }

    const cosmosProg = createProgram(gl, COSMOS_VERTEX_SHADER, COSMOS_FRAGMENT_SHADER);
    const backdropProg = createProgram(gl, BACKDROP_VERTEX_SHADER, BACKDROP_FRAGMENT_SHADER);
    const lensProg = createProgram(gl, LENS_VERTEX_SHADER, LENS_FRAGMENT_SHADER);
    const uiGlassProg = createProgram(gl, UI_GLASS_VERTEX_SHADER, UI_GLASS_FRAGMENT_SHADER);

    if (!cosmosProg || !backdropProg || !lensProg || !uiGlassProg) {
      if (cosmosProg) gl.deleteProgram(cosmosProg);
      if (backdropProg) gl.deleteProgram(backdropProg);
      if (lensProg) gl.deleteProgram(lensProg);
      if (uiGlassProg) gl.deleteProgram(uiGlassProg);
      setWebglContextLost(true);
      return;
    }

    // Single shared fullscreen quad VBO (interleaved xy + uv) for ALL passes
    const quadVbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadVbo);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([
        -1, -1, 0, 0,
         1, -1, 1, 0,
        -1,  1, 0, 1,
         1,  1, 1, 1,
      ]),
      gl.STATIC_DRAW
    );

    const bindQuadAttribs = () => {
      gl.bindBuffer(gl.ARRAY_BUFFER, quadVbo);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8);
    };

    // Pass-1 FBO + Texture
    const fbo = gl.createFramebuffer();
    const fboTex = createTexture(gl);
    const customTex = createTexture(gl);
    if (!fbo || !fboTex || !customTex) {
      if (fbo) gl.deleteFramebuffer(fbo);
      if (fboTex) gl.deleteTexture(fboTex);
      if (customTex) gl.deleteTexture(customTex);
      if (quadVbo) gl.deleteBuffer(quadVbo);
      gl.deleteProgram(cosmosProg);
      gl.deleteProgram(backdropProg);
      gl.deleteProgram(lensProg);
      gl.deleteProgram(uiGlassProg);
      setWebglContextLost(true);
      return;
    }

    // 1x1 placeholder in customTex
    gl.bindTexture(gl.TEXTURE_2D, customTex);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([8, 12, 24, 255])
    );

    // Cache uniform locations once
    const uCosmos = {
      uTime: gl.getUniformLocation(cosmosProg, 'uTime'),
      uResolution: gl.getUniformLocation(cosmosProg, 'uResolution'),
      uTilt: gl.getUniformLocation(cosmosProg, 'uTilt'),
      uSolarElevation: gl.getUniformLocation(cosmosProg, 'uSolarElevation'),
      uLunarIllumination: gl.getUniformLocation(cosmosProg, 'uLunarIllumination'),
      uLightMode: gl.getUniformLocation(cosmosProg, 'uLightMode'),
      uColorDeep: gl.getUniformLocation(cosmosProg, 'uColorDeep'),
      uColorMid: gl.getUniformLocation(cosmosProg, 'uColorMid'),
      uColorGlow: gl.getUniformLocation(cosmosProg, 'uColorGlow'),
      uColorAccent: gl.getUniformLocation(cosmosProg, 'uColorAccent'),
      uCrescentPulse: gl.getUniformLocation(cosmosProg, 'uCrescentPulse'),
      uHasCustomBg: gl.getUniformLocation(cosmosProg, 'uHasCustomBg'),
      uCustomBg: gl.getUniformLocation(cosmosProg, 'uCustomBg'),
      uBgAspect: gl.getUniformLocation(cosmosProg, 'uBgAspect'),
      uBgDim: gl.getUniformLocation(cosmosProg, 'uBgDim'),
      uBgBlur: gl.getUniformLocation(cosmosProg, 'uBgBlur'),
      uBgAtmoMix: gl.getUniformLocation(cosmosProg, 'uBgAtmoMix'),
      uBgBrightness: gl.getUniformLocation(cosmosProg, 'uBgBrightness'),
      uBgContrast: gl.getUniformLocation(cosmosProg, 'uBgContrast'),
      uBgSaturation: gl.getUniformLocation(cosmosProg, 'uBgSaturation'),
      uBgWarmth: gl.getUniformLocation(cosmosProg, 'uBgWarmth'),
      uBgVignette: gl.getUniformLocation(cosmosProg, 'uBgVignette'),
      uBgFocal: gl.getUniformLocation(cosmosProg, 'uBgFocal'),
      uBgParallax: gl.getUniformLocation(cosmosProg, 'uBgParallax'),
      uBgScrimColor: gl.getUniformLocation(cosmosProg, 'uBgScrimColor'),
    };

    const uBackdrop = {
      uBgTexture: gl.getUniformLocation(backdropProg, 'uBgTexture'),
    };

    const uLens = {
      uCenter: gl.getUniformLocation(lensProg, 'uCenter'),
      uSize: gl.getUniformLocation(lensProg, 'uSize'),
      uBgTexture: gl.getUniformLocation(lensProg, 'uBgTexture'),
      uTime: gl.getUniformLocation(lensProg, 'uTime'),
      uResolution: gl.getUniformLocation(lensProg, 'uResolution'),
      uPixelSize: gl.getUniformLocation(lensProg, 'uPixelSize'),
      uRadiusPx: gl.getUniformLocation(lensProg, 'uRadiusPx'),
      uTilt: gl.getUniformLocation(lensProg, 'uTilt'),
      uFluidLevel: gl.getUniformLocation(lensProg, 'uFluidLevel'),
      uTintedMode: gl.getUniformLocation(lensProg, 'uTintedMode'),
      uLightMode: gl.getUniformLocation(lensProg, 'uLightMode'),
      uChromatic: gl.getUniformLocation(lensProg, 'uChromatic'),
      uHover: gl.getUniformLocation(lensProg, 'uHover'),
      uAccentColor: gl.getUniformLocation(lensProg, 'uAccentColor'),
      uFluidColor: gl.getUniformLocation(lensProg, 'uFluidColor'),
      uRipples: gl.getUniformLocation(lensProg, 'uRipples'),
    };

    const uUi = {
      uCenter: gl.getUniformLocation(uiGlassProg, 'uCenter'),
      uSize: gl.getUniformLocation(uiGlassProg, 'uSize'),
      uBgTexture: gl.getUniformLocation(uiGlassProg, 'uBgTexture'),
      uResolution: gl.getUniformLocation(uiGlassProg, 'uResolution'),
      uPixelSize: gl.getUniformLocation(uiGlassProg, 'uPixelSize'),
      uRadiusPx: gl.getUniformLocation(uiGlassProg, 'uRadiusPx'),
      uTilt: gl.getUniformLocation(uiGlassProg, 'uTilt'),
      uTintedMode: gl.getUniformLocation(uiGlassProg, 'uTintedMode'),
      uLightMode: gl.getUniformLocation(uiGlassProg, 'uLightMode'),
      uHover: gl.getUniformLocation(uiGlassProg, 'uHover'),
      uAccentColor: gl.getUniformLocation(uiGlassProg, 'uAccentColor'),
      uOpacity: gl.getUniformLocation(uiGlassProg, 'uOpacity'),
    };

    // Reusable scratch typed arrays (zero per-frame GC allocations)
    const ripplesArr = new Float32Array(4 * 4);
    const sortedPanels: RegisteredPanel[] = [];

    let fboW = 0;
    let fboH = 0;
    let canvasW = 0;
    let canvasH = 0;
    let fboInitialized = false;
    let rafId: number | null = null;
    let disposed = false;
    let lastDrawMs = 0;
    let lastClockMs = performance.now();
    let elapsedSec = 0;
    let smoothedTinted = latestRef.current.glassMode === 'tinted' ? 1 : 0;
    let smoothedFluid = atmosphereRef.current.fluidLevel;
    let smoothedHover = 0;
    let smoothedLight =
      typeof document !== 'undefined' &&
      (document.documentElement.getAttribute('data-theme') === 'light' ||
        document.documentElement.classList.contains('mishkah-light'))
        ? 1
        : 0;

    const resize = () => {
      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);
      const maxDpr = latestRef.current.gpuProfile.recommendedDpr[1] || 1.25;
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      const nextCW = Math.max(1, Math.floor(vw * dpr));
      const nextCH = Math.max(1, Math.floor(vh * dpr));

      if (nextCW !== canvasW || nextCH !== canvasH) {
        canvasW = nextCW;
        canvasH = nextCH;
        canvas.width = canvasW;
        canvas.height = canvasH;
      }

      const fboScale = latestRef.current.gpuProfile.gpuTier === 'high' ? 0.42 : 0.34;
      const nextFW = Math.max(2, Math.floor(canvasW * fboScale));
      const nextFH = Math.max(2, Math.floor(canvasH * fboScale));
      if (nextFW !== fboW || nextFH !== fboH) {
        fboW = nextFW;
        fboH = nextFH;
        fboInitialized = false;
        gl.bindTexture(gl.TEXTURE_2D, fboTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, fboW, fboH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fboTex, 0);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }
    };

    resize();

    let contextLostFlag = false;
    let cachedLensRect: {
      left: number;
      top: number;
      width: number;
      height: number;
      inScroller: boolean;
    } | null = null;
    const cachedPanelRects = new WeakMap<
      HTMLElement,
      {
        left: number;
        top: number;
        right: number;
        bottom: number;
        width: number;
        height: number;
        inScroller: boolean;
      }
    >();
    let scrollEl = document.querySelector('.app-scroll-content') as HTMLElement | null;
    let baselineScrollTop = scrollEl ? scrollEl.scrollTop : 0;
    let currentScrollTop = baselineScrollTop;
    let scrollSettleTimer: number | null = null;
    let rectsDirty = true;
    let lastScrollMs = -1000;
    let lastFboDrawMs = 0;
    let lastPanelsVersion = -1;
    const markRectsDirty = () => {
      rectsDirty = true;
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLostFlag = true;
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      setWebglContextLost(true);
    };
    const onContextRestored = () => {
      contextLostFlag = false;
      setWebglContextLost(false);
      setContextRestoreEpoch((n) => n + 1);
    };
    canvas.addEventListener('webglcontextlost', onContextLost, false);
    canvas.addEventListener('webglcontextrestored', onContextRestored, false);

    const drawFrame = (nowMs: number) => {
      rafId = null;
      if (disposed || contextLostFlag) return;

      const { paused: isPaused, modalOpen: isModal, palette: pal, glassMode: gm, backgroundConfig: bgCfg } =
        latestRef.current;

      // TRUE 0-FPS pause: do not even schedule RAF while hidden, paused, or covered by modal
      if (document.hidden || isPaused || isModal) {
        return;
      }

      if (panelsVersionRef.current !== lastPanelsVersion) {
        lastPanelsVersion = panelsVersionRef.current;
        rectsDirty = true;
      }

      // Smoothly interpolate tilt & check interactivity for adaptive 24fps vs native vsync pacing
      const tilt = tiltRef.current;
      const hasTiltDelta =
        Math.abs(tilt.targetX - tilt.currentX) > 0.02 || Math.abs(tilt.targetY - tilt.currentY) > 0.02;
      const hasActiveRipple = ripplesRef.current.length > 0;
      const targetLight = isLightThemeRef.current ? 1 : 0;
      const isScrolling = nowMs - lastScrollMs < 200;
      const isInteractive =
        isScrolling ||
        rectsDirty ||
        hasActiveRipple ||
        hasTiltDelta ||
        lensHoverRef.current > 0.05 ||
        crescentPulseRef.current > 0.02 ||
        Math.abs(targetLight - smoothedLight) > 0.01;
      const minGapMs = isInteractive ? 0 : 42; // native vsync interactive/scroll, 24fps idle

      if (lastDrawMs > 0 && nowMs - lastDrawMs < minGapMs) {
        rafId = window.requestAnimationFrame(drawFrame);
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastClockMs) / 1000));
      lastClockMs = nowMs;
      lastDrawMs = nowMs;
      elapsedSec += dt;

      // Upload pending downscaled custom wallpaper texture if dirty
      let customBgUploaded = false;
      if (customBgMetaRef.current.dirty) {
        customBgMetaRef.current.dirty = false;
        customBgUploaded = true;
        const src = customBgMetaRef.current.pendingUpload;
        if (src) {
          try {
            gl.bindTexture(gl.TEXTURE_2D, customTex);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
          } catch {
            customBgMetaRef.current.ready = false;
          }
          if ('close' in src) {
            try {
              (src as ImageBitmap).close();
            } catch {
              // ignore
            }
          }
          customBgMetaRef.current.pendingUpload = null;
        }
      }

      // Physics smoothing
      tilt.currentX += (tilt.targetX - tilt.currentX) * Math.min(1, dt * 6);
      tilt.currentY += (tilt.targetY - tilt.currentY) * Math.min(1, dt * 6);
      const targetTinted = gm === 'tinted' ? 1 : 0;
      smoothedTinted += (targetTinted - smoothedTinted) * Math.min(1, dt * 7);
      smoothedFluid += (atmosphereRef.current.fluidLevel - smoothedFluid) * Math.min(1, dt * 6);
      smoothedHover += (lensHoverRef.current - smoothedHover) * Math.min(1, dt * 8);
      smoothedLight += (targetLight - smoothedLight) * Math.min(1, dt * 5.5);
      if (crescentPulseRef.current > 0.001) {
        crescentPulseRef.current = Math.max(0, crescentPulseRef.current - dt * 0.75);
      }

      // Advance & pack shockwave ripples
      const nowSec = nowMs / 1000;
      const activeRipples = ripplesRef.current;
      for (let i = activeRipples.length - 1; i >= 0; i -= 1) {
        if (nowSec - activeRipples[i].createdAt > 2.8) activeRipples.splice(i, 1);
      }
      ripplesArr.fill(0);
      for (let i = 0; i < Math.min(4, activeRipples.length); i += 1) {
        const rp = activeRipples[i];
        ripplesArr[i * 4] = rp.x;
        ripplesArr[i * 4 + 1] = rp.y;
        ripplesArr[i * 4 + 2] = Math.max(0, nowSec - rp.createdAt);
        ripplesArr[i * 4 + 3] = rp.strength;
      }

      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);
      const hasWallpaperSelected =
        bgCfg.mode !== 'circadian' && Boolean(latestRef.current.resolvedBackgroundUrl);
      const hasCustomBg = hasWallpaperSelected && customBgMetaRef.current.ready;

      bindQuadAttribs();

      // ==================== PASS 1: COSMOS / BACKDROP -> FBO ====================
      const needFboRedraw =
        !fboInitialized ||
        customBgUploaded ||
        (!isScrolling &&
          (hasTiltDelta ||
            crescentPulseRef.current > 0.02 ||
            Math.abs(targetLight - smoothedLight) > 0.01 ||
            nowMs - lastFboDrawMs >= 33));
      if (needFboRedraw) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.viewport(0, 0, fboW, fboH);
        gl.disable(gl.BLEND);
        gl.useProgram(cosmosProg);

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, customTex);
        gl.uniform1i(uCosmos.uCustomBg, 0);
        gl.uniform1f(uCosmos.uTime, elapsedSec);
        gl.uniform2f(uCosmos.uResolution, vw, vh);
        gl.uniform2f(uCosmos.uTilt, tilt.currentX, tilt.currentY);
        gl.uniform1f(uCosmos.uSolarElevation, atmosphereRef.current.solarElevationNorm);
        gl.uniform1f(uCosmos.uLunarIllumination, atmosphereRef.current.lunarIlluminationNorm);
        gl.uniform1f(uCosmos.uLightMode, smoothedLight);
        gl.uniform3fv(uCosmos.uColorDeep, pal.colorDeep);
        gl.uniform3fv(uCosmos.uColorMid, pal.colorMid);
        gl.uniform3fv(uCosmos.uColorGlow, pal.colorGlow);
        gl.uniform3fv(uCosmos.uColorAccent, pal.colorAccent);
        gl.uniform1f(uCosmos.uCrescentPulse, crescentPulseRef.current);
        gl.uniform1f(uCosmos.uHasCustomBg, hasCustomBg ? 1 : 0);
        gl.uniform1f(uCosmos.uBgAspect, customBgMetaRef.current.aspect);
        gl.uniform1f(uCosmos.uBgDim, bgCfg.dim);
        gl.uniform1f(uCosmos.uBgBlur, bgCfg.blur);
        gl.uniform1f(uCosmos.uBgAtmoMix, bgCfg.atmosphereMix);
        gl.uniform1f(uCosmos.uBgBrightness, bgCfg.brightness ?? 1);
        gl.uniform1f(uCosmos.uBgContrast, bgCfg.contrast ?? 1);
        gl.uniform1f(uCosmos.uBgSaturation, bgCfg.saturation ?? 1);
        gl.uniform1f(uCosmos.uBgWarmth, bgCfg.warmth ?? 0);
        gl.uniform1f(uCosmos.uBgVignette, bgCfg.vignette ?? 0.18);
        gl.uniform2f(uCosmos.uBgFocal, (bgCfg.focalX ?? 50) / 100, 1 - (bgCfg.focalY ?? 50) / 100);
        gl.uniform1f(uCosmos.uBgParallax, bgCfg.parallaxStrength ?? 0.35);
        const scrimRgb = resolveScrimColorRgb(bgCfg.scrimTone, smoothedLight > 0.5);
        gl.uniform3f(uCosmos.uBgScrimColor, scrimRgb[0] / 255, scrimRgb[1] / 255, scrimRgb[2] / 255);

        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        fboInitialized = true;
        lastFboDrawMs = nowMs;
      }

      // ==================== PASS 2: SCREEN COMPOSITE ====================
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvasW, canvasH);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, fboTex);

      // Pass 2.0: Blit circadian cosmos ONLY when no custom/preset wallpaper is selected.
      // This guarantees the native high-res DOM wallpaper is NEVER occluded while loading or on texture error!
      if (!hasWallpaperSelected) {
        gl.disable(gl.BLEND);
        gl.useProgram(backdropProg);
        gl.uniform1i(uBackdrop.uBgTexture, 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

      // Refresh cached DOM rects only when layout changed or scroll settled (zero forced layout during scroll)
      if (rectsDirty) {
        rectsDirty = false;
        if (!scrollEl || !scrollEl.isConnected) {
          scrollEl = document.querySelector('.app-scroll-content') as HTMLElement | null;
        }
        baselineScrollTop = scrollEl ? scrollEl.scrollTop : 0;
        currentScrollTop = baselineScrollTop;
        const lEl = lensElRef.current;
        if (lEl && lEl.isConnected) {
          const r = lEl.getBoundingClientRect();
          cachedLensRect = {
            left: r.left,
            top: r.top,
            width: r.width,
            height: r.height,
            inScroller: Boolean(scrollEl && scrollEl.contains(lEl)),
          };
        } else {
          cachedLensRect = null;
        }
        panelsRef.current.forEach((p) => {
          if (p.el && p.el.isConnected) {
            const r = p.el.getBoundingClientRect();
            cachedPanelRects.set(p.el, {
              left: r.left,
              top: r.top,
              right: r.right,
              bottom: r.bottom,
              width: r.width,
              height: r.height,
              inScroller: Boolean(scrollEl && scrollEl.contains(p.el)),
            });
          }
        });
      }

      const scrollDeltaY = currentScrollTop - baselineScrollTop;

      // Pass 2A: Central Optical Liquid Glass Lens
      const lensEl = lensElRef.current;
      if (lensEl) {
        let rect = cachedLensRect;
        if (!rect) {
          const r = lensEl.getBoundingClientRect();
          rect = {
            left: r.left,
            top: r.top,
            width: r.width,
            height: r.height,
            inScroller: Boolean(scrollEl && scrollEl.contains(lensEl)),
          };
          cachedLensRect = rect;
        }
        const lensTop = rect.inScroller ? rect.top - scrollDeltaY : rect.top;
        if (rect.width > 10 && rect.height > 10) {
          const cx = (rect.left + rect.width * 0.5) / vw;
          const cy = 1 - (lensTop + rect.height * 0.5) / vh;
          const sx = rect.width / vw;
          const sy = rect.height / vh;
          gl.useProgram(lensProg);
          gl.uniform1i(uLens.uBgTexture, 0);
          gl.uniform2f(uLens.uCenter, cx, cy);
          gl.uniform2f(uLens.uSize, sx, sy);
          gl.uniform1f(uLens.uTime, elapsedSec);
          gl.uniform2f(uLens.uResolution, vw, vh);
          gl.uniform2f(uLens.uPixelSize, rect.width, rect.height);
          gl.uniform1f(uLens.uRadiusPx, Math.min(rect.width, rect.height) * 0.5);
          gl.uniform2f(uLens.uTilt, tilt.currentX, tilt.currentY);
          gl.uniform1f(uLens.uFluidLevel, smoothedFluid);
          gl.uniform1f(uLens.uTintedMode, smoothedTinted);
          gl.uniform1f(uLens.uLightMode, smoothedLight);
          gl.uniform1f(uLens.uChromatic, 0.36);
          gl.uniform1f(uLens.uHover, smoothedHover);
          gl.uniform3fv(uLens.uAccentColor, pal.colorAccent);
          gl.uniform3fv(uLens.uFluidColor, pal.colorGlow);
          gl.uniform4fv(uLens.uRipples, ripplesArr);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
      }

      // Pass 2B: Tracked UI Glass Panels (up to 14, single shared VBO)
      sortedPanels.length = 0;
      panelsRef.current.forEach((p) => {
        if (p.el && p.el.isConnected) sortedPanels.push(p);
      });
      if (sortedPanels.length > 0) {
        if (sortedPanels.length > 1) {
          sortedPanels.sort((a, b) => a.layerOrder - b.layerOrder);
        }
        gl.useProgram(uiGlassProg);
        gl.uniform1i(uUi.uBgTexture, 0);
        gl.uniform2f(uUi.uResolution, vw, vh);
        gl.uniform2f(uUi.uTilt, tilt.currentX, tilt.currentY);
        gl.uniform1f(uUi.uTintedMode, smoothedTinted);
        gl.uniform1f(uUi.uLightMode, smoothedLight);
        gl.uniform3fv(uUi.uAccentColor, pal.colorAccent);

        const count = Math.min(MAX_UI_PANELS, sortedPanels.length);
        for (let i = 0; i < count; i += 1) {
          const panel = sortedPanels[i];
          let rect = cachedPanelRects.get(panel.el);
          if (!rect) {
            const r = panel.el.getBoundingClientRect();
            rect = {
              left: r.left,
              top: r.top,
              right: r.right,
              bottom: r.bottom,
              width: r.width,
              height: r.height,
              inScroller: Boolean(scrollEl && scrollEl.contains(panel.el)),
            };
            cachedPanelRects.set(panel.el, rect);
          }
          const panelTop = rect.inScroller ? rect.top - scrollDeltaY : rect.top;
          const panelBottom = rect.inScroller ? rect.bottom - scrollDeltaY : rect.bottom;
          if (
            rect.width < 8 ||
            rect.height < 8 ||
            panelBottom < 0 ||
            panelTop > vh ||
            rect.right < 0 ||
            rect.left > vw
          ) {
            continue;
          }
          const cx = (rect.left + rect.width * 0.5) / vw;
          const cy = 1 - (panelTop + rect.height * 0.5) / vh;
          gl.uniform2f(uUi.uCenter, cx, cy);
          gl.uniform2f(uUi.uSize, rect.width / vw, rect.height / vh);
          gl.uniform2f(uUi.uPixelSize, rect.width, rect.height);
          gl.uniform1f(uUi.uRadiusPx, panel.radiusPx);
          gl.uniform1f(uUi.uHover, panel.hover);
          gl.uniform1f(uUi.uOpacity, panel.opacity);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
      }

      rafId = window.requestAnimationFrame(drawFrame);
    };

    const kickLoop = () => {
      if (disposed || contextLostFlag || rafId !== null) return;
      const { paused: isPaused, modalOpen: isModal } = latestRef.current;
      if (document.hidden || isPaused || isModal) return;
      lastClockMs = performance.now();
      rafId = window.requestAnimationFrame(drawFrame);
    };
    const clearCanvas = () => {
      if (disposed || contextLostFlag) return;
      if (clearRafRef.current !== null) {
        window.cancelAnimationFrame(clearRafRef.current);
      }
      clearRafRef.current = window.requestAnimationFrame(() => {
        clearRafRef.current = null;
        if (disposed || contextLostFlag) return;
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, canvasW, canvasH);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
      });
    };
    clearCanvasRef.current = clearCanvas;
    kickLoopRef.current = kickLoop;

    const onVisibility = () => {
      if (document.hidden) {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
      } else {
        markRectsDirty();
        kickLoop();
      }
    };

    const onResize = () => {
      resize();
      markRectsDirty();
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(markRectsDirty) : null;
    if (resizeObserver && document.body) {
      resizeObserver.observe(document.body);
    }

    const onScroll = () => {
      if (!scrollEl || !scrollEl.isConnected) {
        scrollEl = document.querySelector('.app-scroll-content') as HTMLElement | null;
      }
      if (scrollEl) {
        currentScrollTop = scrollEl.scrollTop;
      } else {
        rectsDirty = true;
      }
      lastScrollMs = performance.now();
      kickLoop();
      if (scrollSettleTimer !== null) {
        window.clearTimeout(scrollSettleTimer);
      }
      scrollSettleTimer = window.setTimeout(() => {
        scrollSettleTimer = null;
        rectsDirty = true;
        kickLoop();
      }, 160);
    };

    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true, capture: true });
    document.addEventListener('visibilitychange', onVisibility);
    kickLoop();

    return () => {
      disposed = true;
      kickLoopRef.current = null;
      clearCanvasRef.current = null;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (clearRafRef.current !== null) {
        window.cancelAnimationFrame(clearRafRef.current);
        clearRafRef.current = null;
      }
      if (scrollSettleTimer !== null) {
        window.clearTimeout(scrollSettleTimer);
        scrollSettleTimer = null;
      }
      resizeObserver?.disconnect();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onScroll, { capture: true } as EventListenerOptions);
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      gl.deleteFramebuffer(fbo);
      gl.deleteTexture(fboTex);
      gl.deleteTexture(customTex);
      gl.deleteBuffer(quadVbo);
      gl.deleteProgram(cosmosProg);
      gl.deleteProgram(backdropProg);
      gl.deleteProgram(lensProg);
      gl.deleteProgram(uiGlassProg);
    };
  }, [
    mounted,
    liteMode,
    contextRestoreEpoch,
    setWebglContextLost,
    atmosphereRef,
    tiltRef,
    lensHoverRef,
    ripplesRef,
    crescentPulseRef,
    lensElRef,
    panelsRef,
    panelsVersionRef,
  ]);

  const circadianGradient = useMemo(() => {
    if (isLightTheme) {
      return `
        radial-gradient(circle at 18% 12%, rgba(251, 191, 36, 0.22) 0%, transparent 48%),
        radial-gradient(circle at 84% 18%, rgba(16, 185, 129, 0.20) 0%, transparent 50%),
        radial-gradient(circle at 50% 82%, rgba(56, 189, 248, 0.18) 0%, transparent 56%),
        linear-gradient(168deg, #f8fafc 0%, #eef4f8 52%, #e6eef5 100%)
      `;
    }
    const [r1, g1, b1] = palette.colorDeep.map((v) => Math.round(v * 255));
    const [r2, g2, b2] = palette.colorMid.map((v) => Math.round(v * 255));
    const [r3, g3, b3] = palette.colorGlow.map((v) => Math.round(v * 255));
    return `
      radial-gradient(circle at 50% 34%, rgba(${r3}, ${g3}, ${b3}, 0.32) 0%, transparent 58%),
      radial-gradient(circle at 20% 80%, rgba(${r2}, ${g2}, ${b2}, 0.48) 0%, transparent 62%),
      linear-gradient(170deg, rgb(${r2}, ${g2}, ${b2}) 0%, rgb(${r1}, ${g1}, ${b1}) 78%)
    `;
  }, [isLightTheme, palette.colorDeep, palette.colorMid, palette.colorGlow]);

  const showNativePhotoBackdrop =
    mounted && backgroundConfig.mode !== 'circadian' && Boolean(displayBackgroundUrl);

  const blurPx =
    backgroundConfig.blur > 0 ? Number((backgroundConfig.blur * 16).toFixed(1)) : 0;
  const brightnessVal = backgroundConfig.brightness ?? 1;
  const contrastVal = backgroundConfig.contrast ?? 1;
  const saturationVal = backgroundConfig.saturation ?? 1;
  const warmthVal = backgroundConfig.warmth ?? 0;
  const vignetteVal = backgroundConfig.vignette ?? 0.18;
  const focalX = backgroundConfig.focalX ?? 50;
  const focalY = backgroundConfig.focalY ?? 50;
  const fitMode = backgroundConfig.fitMode ?? 'smart';
  const animatedOverlay = backgroundConfig.animatedOverlay ?? 'none';
  const scrimRgb = resolveScrimColorRgb(backgroundConfig.scrimTone, isLightTheme);

  const filterParts: string[] = [];
  if (blurPx > 0) filterParts.push(`blur(${blurPx}px)`);
  if (Math.abs(brightnessVal - 1) > 0.01) filterParts.push(`brightness(${brightnessVal.toFixed(2)})`);
  if (Math.abs(contrastVal - 1) > 0.01) filterParts.push(`contrast(${contrastVal.toFixed(2)})`);
  if (Math.abs(saturationVal - 1) > 0.01) filterParts.push(`saturate(${saturationVal.toFixed(2)})`);
  if (warmthVal > 0.02) filterParts.push(`sepia(${(warmthVal * 0.28).toFixed(2)})`);
  if (warmthVal < -0.02) filterParts.push(`hue-rotate(${(warmthVal * 18).toFixed(1)}deg)`);
  const imageFilter = filterParts.length > 0 ? filterParts.join(' ') : undefined;
  const scaleAmt = (1 + backgroundConfig.blur * 0.06 + (backgroundConfig.kenBurns ? 0.04 : 0)).toFixed(3);

  const nativeBackdropLayer = (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden transform-gpu"
      style={{ background: circadianGradient, contain: 'strict' }}
    >
      {showNativePhotoBackdrop && displayBackgroundUrl && (
        <>
          <img
            src={displayBackgroundUrl}
            alt=""
            decoding="async"
            fetchPriority="high"
            onError={() => {
              setFallbackIndex((i) => (i === fallbackIndex && i + 1 < fallbackChain.length ? i + 1 : i));
            }}
            className={`absolute inset-0 w-full h-full block select-none transition-[filter,object-position] duration-300 ${
              fitMode === 'contain' ? 'object-contain' : 'object-cover'
            } ${backgroundConfig.kenBurns ? 'mishkah-ken-burns' : ''}`}
            style={{
              filter: imageFilter,
              objectPosition: `${focalX}% ${focalY}%`,
              transform: !backgroundConfig.kenBurns && Number(scaleAmt) > 1.001 ? `scale(${scaleAmt})` : undefined,
            }}
          />
          {backgroundConfig.dim > 0.005 && (
            <div
              className="absolute inset-0 transition-colors duration-300"
              style={{
                backgroundColor: `rgba(${scrimRgb[0]}, ${scrimRgb[1]}, ${scrimRgb[2]}, ${Math.min(0.84, Math.max(0, backgroundConfig.dim))})`,
              }}
            />
          )}
          {vignetteVal > 0.01 && (
            <div
              className="absolute inset-0 transition-opacity duration-300"
              style={{
                background: `radial-gradient(ellipse at ${focalX}% ${focalY}%, transparent 32%, rgba(${Math.round(scrimRgb[0] * 0.45)}, ${Math.round(scrimRgb[1] * 0.45)}, ${Math.round(scrimRgb[2] * 0.45)}, ${Math.min(0.82, vignetteVal)}) 100%)`,
              }}
            />
          )}
          {backgroundConfig.atmosphereMix > 0.005 && (
            <div
              className={`absolute inset-0 transition-opacity duration-500 ${
                isLightTheme ? 'mix-blend-soft-light' : 'mix-blend-screen'
              }`}
              style={{
                background: circadianGradient,
                opacity: Math.min(0.75, backgroundConfig.atmosphereMix * 0.72),
              }}
            />
          )}
        </>
      )}

      {/* Subtle GPU-Composited Animated Spiritual Overlays */}
      {showNativePhotoBackdrop && animatedOverlay === 'stars' && (
        <div className="absolute inset-0 mishkah-overlay-stars opacity-75" />
      )}
      {showNativePhotoBackdrop && animatedOverlay === 'gold-dust' && (
        <div className="absolute inset-0 mishkah-overlay-gold-dust opacity-70" />
      )}
      {showNativePhotoBackdrop && animatedOverlay === 'aurora' && (
        <div className="absolute inset-0 mishkah-overlay-aurora opacity-65" />
      )}
      {showNativePhotoBackdrop && animatedOverlay === 'light-rays' && (
        <div className="absolute inset-0 mishkah-overlay-rays opacity-55" />
      )}
    </div>
  );

  if (!mounted || liteMode) {
    return nativeBackdropLayer;
  }

  return (
    <>
      {(showNativePhotoBackdrop || webglContextLost) && nativeBackdropLayer}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className={`fixed inset-0 w-full h-full z-[1] pointer-events-none transform-gpu ${
          webglContextLost || (modalOpen && showNativePhotoBackdrop) ? 'opacity-0' : ''
        }`}
      />
    </>
  );
});
