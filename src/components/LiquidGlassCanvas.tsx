'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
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

const MAX_UI_PANELS = 14;

/**
 * Prepares an in-memory WebGL-safe texture source ONLY if the user's original image exceeds
 * the mobile GPU's hardware MAX_TEXTURE_SIZE limit (e.g. 50MP/8K photos on a 4096px GPU).
 * The user's stored original file and visible native <img> backdrop remain 100% untouched.
 */
async function createGpuSafeTextureSource(
  img: HTMLImageElement,
  maxTexSize: number
): Promise<HTMLImageElement | ImageBitmap> {
  const natW = img.naturalWidth || img.width;
  const natH = img.naturalHeight || img.height;
  if (natW <= maxTexSize && natH <= maxTexSize) {
    return img;
  }
  if (typeof createImageBitmap === 'function') {
    const scale = maxTexSize / Math.max(natW, natH);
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

function createPipelineResources() {
  const placeholderBgTex = new THREE.DataTexture(new Uint8Array([8, 12, 24, 255]), 1, 1);
  placeholderBgTex.colorSpace = THREE.NoColorSpace;
  placeholderBgTex.needsUpdate = true;

  const bgRenderTarget = new THREE.WebGLRenderTarget(2, 2, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    depthBuffer: false,
    stencilBuffer: false,
  });

  const bgScene = new THREE.Scene();
  const bgCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const bgMaterial = new THREE.ShaderMaterial({
    vertexShader: COSMOS_VERTEX_SHADER,
    fragmentShader: COSMOS_FRAGMENT_SHADER,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uResolution: { value: new THREE.Vector2(1280, 720) },
      uTilt: { value: new THREE.Vector2(0, 0) },
      uSolarElevation: { value: -0.2 },
      uLunarIllumination: { value: 0.4 },
      uColorDeep: { value: new THREE.Vector3(0.02, 0.03, 0.08) },
      uColorMid: { value: new THREE.Vector3(0.08, 0.14, 0.3) },
      uColorGlow: { value: new THREE.Vector3(0.45, 0.6, 0.96) },
      uColorAccent: { value: new THREE.Vector3(0.32, 0.82, 0.72) },
      uActiveOrbCount: { value: 4 },
      uOrbs: { value: Array.from({ length: 12 }, () => new THREE.Vector4(0.5, 0.5, 0.03, 0)) },
      uOrbColors: { value: Array.from({ length: 12 }, () => new THREE.Vector3(0.95, 0.78, 0.4)) },
      uOrbMerge: { value: new Array(12).fill(0) },
      uCrescentPulse: { value: 0 },
      uHasCustomBg: { value: 0 },
      uCustomBg: { value: placeholderBgTex },
      uBgAspect: { value: 16 / 9 },
      uBgDim: { value: 0 },
      uBgBlur: { value: 0 },
      uBgAtmoMix: { value: 0 },
    },
  });
  const bgQuadGeom = new THREE.PlaneGeometry(2, 2);
  const quad = new THREE.Mesh(bgQuadGeom, bgMaterial);
  bgScene.add(quad);

  const backdropMaterial = new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      uniform sampler2D uBgTexture;
      void main() {
        gl_FragColor = texture2D(uBgTexture, vUv);
      }
    `,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uBgTexture: { value: null },
    },
  });

  const lensMaterial = new THREE.ShaderMaterial({
    vertexShader: LENS_VERTEX_SHADER,
    fragmentShader: LENS_FRAGMENT_SHADER,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uBgTexture: { value: null },
      uTime: { value: 0 },
      uResolution: { value: new THREE.Vector2(1280, 720) },
      uPixelSize: { value: new THREE.Vector2(320, 320) },
      uRadiusPx: { value: 48 },
      uCenter: { value: new THREE.Vector2(0.5, 0.58) },
      uSize: { value: new THREE.Vector2(0.28, 0.42) },
      uTilt: { value: new THREE.Vector2(0, 0) },
      uFluidLevel: { value: 0.45 },
      uTintedMode: { value: 0 },
      uChromatic: { value: 0.55 },
      uHover: { value: 0 },
      uAccentColor: { value: new THREE.Vector3(0.55, 0.72, 0.98) },
      uFluidColor: { value: new THREE.Vector3(0.25, 0.45, 0.85) },
      uRipples: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0.5, 0.5, 10, 0)) },
    },
  });

  const panelPool = Array.from({ length: MAX_UI_PANELS }, () => {
    return new THREE.ShaderMaterial({
      vertexShader: UI_GLASS_VERTEX_SHADER,
      fragmentShader: UI_GLASS_FRAGMENT_SHADER,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uBgTexture: { value: null },
        uResolution: { value: new THREE.Vector2(1280, 720) },
        uCenter: { value: new THREE.Vector2(0.5, 0.5) },
        uSize: { value: new THREE.Vector2(0, 0) },
        uPixelSize: { value: new THREE.Vector2(100, 100) },
        uRadiusPx: { value: 24 },
        uTilt: { value: new THREE.Vector2(0, 0) },
        uTintedMode: { value: 0 },
        uHover: { value: 0 },
        uAccentColor: { value: new THREE.Vector3(0.6, 0.75, 0.98) },
        uOpacity: { value: 0 },
      },
    });
  });

  return {
    placeholderBgTex,
    bgRenderTarget,
    bgScene,
    bgCamera,
    bgMaterial,
    bgQuadGeom,
    backdropMaterial,
    lensMaterial,
    panelPool,
    disposed: false,
  };
}

function DualPassRefractionPipeline({ modalOpen = false }: { modalOpen?: boolean }) {
  const { gl, size, viewport } = useThree();
  const {
    glassMode,
    gpuProfile,
    setWebglContextLost,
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
    backgroundConfig,
    resolvedBackgroundUrl,
  } = useLiquidGlass();

  const [res, setRes] = useState(() => createPipelineResources());
  const {
    placeholderBgTex,
    bgRenderTarget,
    bgScene,
    bgCamera,
    bgMaterial,
    backdropMaterial,
    lensMaterial,
    panelPool,
  } = res;

  // StrictMode-safe GPU resource lifecycle: recreate if previously disposed on dev remount
  useEffect(() => {
    if (res.disposed) {
      setRes(createPipelineResources());
      return;
    }
    return () => {
      res.disposed = true;
      res.placeholderBgTex.dispose();
      res.bgRenderTarget.dispose();
      res.bgMaterial.dispose();
      res.bgQuadGeom.dispose();
      res.backdropMaterial.dispose();
      res.lensMaterial.dispose();
      res.panelPool.forEach((m) => m.dispose());
    };
  }, [res]);

  const customTexRef = useRef<THREE.Texture | null>(null);
  const customBitmapRef = useRef<ImageBitmap | null>(null);
  const customAspectRef = useRef(16 / 9);
  const backdropMeshRef = useRef<THREE.Mesh | null>(null);
  const lensMeshRef = useRef<THREE.Mesh | null>(null);

  useEffect(() => {
    gl.setClearColor(0x000000, 0);
  }, [gl]);

  // Attach WebGL context loss/restore directly to gl.domElement so it is never missed
  useEffect(() => {
    const dom = gl.domElement;
    if (!dom) return;
    const onLost = (ev: Event) => {
      ev.preventDefault();
      setWebglContextLost(true);
    };
    const onRestored = () => {
      pass1RenderedOnceRef.current = false;
      if (customTexRef.current) {
        customTexRef.current.needsUpdate = true;
      }
      setWebglContextLost(false);
    };
    dom.addEventListener('webglcontextlost', onLost, false);
    dom.addEventListener('webglcontextrestored', onRestored, false);
    return () => {
      dom.removeEventListener('webglcontextlost', onLost, false);
      dom.removeEventListener('webglcontextrestored', onRestored, false);
    };
  }, [gl, setWebglContextLost]);

  // Dispose custom backdrop texture on component unmount
  useEffect(() => {
    return () => {
      if (customTexRef.current) {
        customTexRef.current.dispose();
        customTexRef.current = null;
      }
      if (customBitmapRef.current) {
        try {
          customBitmapRef.current.close();
        } catch {
          // Ignore
        }
        customBitmapRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    const clearPrevious = () => {
      if (customTexRef.current) {
        customTexRef.current.dispose();
        customTexRef.current = null;
      }
      if (customBitmapRef.current) {
        try {
          customBitmapRef.current.close();
        } catch {
          // Ignore
        }
        customBitmapRef.current = null;
      }
    };

    if (backgroundConfig.mode === 'circadian' || !resolvedBackgroundUrl) {
      clearPrevious();
      return;
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = async () => {
      if (cancelled) return;
      try {
        if (typeof img.decode === 'function') {
          await img.decode().catch(() => {});
        }
        if (cancelled) return;

        const maxTexSize = Math.max(2048, gl.capabilities.maxTextureSize || 4096);
        const source = await createGpuSafeTextureSource(img, maxTexSize);
        if (cancelled) {
          if (typeof ImageBitmap !== 'undefined' && source instanceof ImageBitmap) {
            source.close();
          }
          return;
        }

        // Swap smoothly only after the new texture is decoded (prevents black flicker)
        clearPrevious();
        if (typeof ImageBitmap !== 'undefined' && source instanceof ImageBitmap) {
          customBitmapRef.current = source;
        }

        const tex = new THREE.Texture(source);
        tex.colorSpace = THREE.NoColorSpace;
        tex.generateMipmaps = gl.capabilities.isWebGL2;
        tex.minFilter = gl.capabilities.isWebGL2
          ? THREE.LinearMipmapLinearFilter
          : THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.anisotropy = Math.min(gl.capabilities.getMaxAnisotropy() || 1, 8);
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.needsUpdate = true;

        customTexRef.current = tex;
        customAspectRef.current =
          img.naturalWidth > 0 && img.naturalHeight > 0
            ? img.naturalWidth / img.naturalHeight
            : backgroundConfig.aspect || 16 / 9;
        pass1RenderedOnceRef.current = false;
      } catch {
        // Fallback gracefully; native <img> layer continues displaying the full original image
      }
    };
    img.src = resolvedBackgroundUrl;

    return () => {
      cancelled = true;
    };
  }, [backgroundConfig.mode, resolvedBackgroundUrl, backgroundConfig.aspect, gl]);

  const dpr = viewport.dpr || gl.getPixelRatio();
  // Adaptive Pass-1 offscreen refraction FBO scale: crisp soft refraction with ~40% lower GPU fillrate
  const fboScale = gpuProfile.gpuTier === 'high' ? 0.44 : 0.34;
  const rtWidth = Math.max(2, Math.floor(size.width * dpr * fboScale));
  const rtHeight = Math.max(2, Math.floor(size.height * dpr * fboScale));

  useEffect(() => {
    if (!res.disposed) {
      bgRenderTarget.setSize(rtWidth, rtHeight);
      pass1RenderedOnceRef.current = false;
    }
  }, [res, bgRenderTarget, rtWidth, rtHeight]);

  const panelMeshRefs = useRef<Array<THREE.Mesh | null>>([]);
  const tintedSmoothRef = useRef(0);
  const fluidSmoothRef = useRef(0.45);
  const colorDeepSmooth = useRef(new THREE.Vector3(0.02, 0.03, 0.08));
  const colorMidSmooth = useRef(new THREE.Vector3(0.08, 0.14, 0.3));
  const colorGlowSmooth = useRef(new THREE.Vector3(0.45, 0.6, 0.96));
  const colorAccentSmooth = useRef(new THREE.Vector3(0.32, 0.82, 0.72));
  const fluidColorSmooth = useRef(new THREE.Vector3(0.25, 0.45, 0.85));
  const tmpTargetDeep = useRef(new THREE.Vector3());
  const tmpTargetMid = useRef(new THREE.Vector3());
  const tmpTargetGlow = useRef(new THREE.Vector3());
  const tmpTargetAccent = useRef(new THREE.Vector3());
  const tmpTargetFluid = useRef(new THREE.Vector3());
  const rectFrameCounterRef = useRef(0);
  const layoutDirtyUntilRef = useRef(0);
  const scrollingUntilRef = useRef(0);
  const lastDomMeasureMsRef = useRef(0);
  const lastFrameMsRef = useRef(0);
  const activeInteractionUntilRef = useRef(0);
  const pass1RenderedOnceRef = useRef(false);
  const lastPanelsVersionRef = useRef(-1);
  const sortedPanelsRef = useRef<RegisteredPanel[]>([]);
  const cachedLensRectRef = useRef<{ left: number; top: number; width: number; height: number; radiusPx: number } | null>(null);
  const cachedPanelRectsRef = useRef<Map<string, { left: number; top: number; width: number; height: number }>>(new Map());

  // Immediately resync glass rects on scroll/resize without causing 120Hz layout thrashing
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const markLayoutDirty = () => {
      const now = performance.now();
      layoutDirtyUntilRef.current = now + 400;
      activeInteractionUntilRef.current = now + 900;
    };
    const markScrolling = () => {
      const now = performance.now();
      scrollingUntilRef.current = now + 180;
      layoutDirtyUntilRef.current = now + 350;
    };
    const markTouchActive = () => {
      activeInteractionUntilRef.current = performance.now() + 900;
    };
    let resizeObs: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && typeof document !== 'undefined' && document.body) {
      resizeObs = new ResizeObserver(markLayoutDirty);
      resizeObs.observe(document.body);
    }
    window.addEventListener('scroll', markScrolling, { passive: true, capture: true });
    window.addEventListener('resize', markLayoutDirty, { passive: true });
    window.addEventListener('orientationchange', markLayoutDirty, { passive: true });
    window.addEventListener('mishkah-foldable-change', markLayoutDirty, { passive: true });
    window.addEventListener('pointerdown', markTouchActive, { passive: true });
    window.visualViewport?.addEventListener('resize', markLayoutDirty, { passive: true });
    window.visualViewport?.addEventListener('scroll', markScrolling, { passive: true });
    return () => {
      resizeObs?.disconnect();
      window.removeEventListener('scroll', markScrolling, true);
      window.removeEventListener('resize', markLayoutDirty);
      window.removeEventListener('orientationchange', markLayoutDirty);
      window.removeEventListener('mishkah-foldable-change', markLayoutDirty);
      window.removeEventListener('pointerdown', markTouchActive);
      window.visualViewport?.removeEventListener('resize', markLayoutDirty);
      window.visualViewport?.removeEventListener('scroll', markScrolling);
    };
  }, []);

  useFrame((state, delta) => {
    // Save mobile battery when app is backgrounded
    if (typeof document !== 'undefined' && document.hidden) return;

    const nowMs = performance.now();
    const nowSec = nowMs * 0.001;

    // When a modal sheet is open, pause background WebGL work
    if (modalOpen && nowMs >= layoutDirtyUntilRef.current && rectFrameCounterRef.current % 4 !== 0) {
      rectFrameCounterRef.current += 1;
      return;
    }

    const tilt = tiltRef.current;
    const hasActiveRipples = ripplesRef.current.some((rp) => nowSec - rp.createdAt < 2.6);
    const hasTiltDelta =
      Math.abs(tilt.targetX - tilt.currentX) + Math.abs(tilt.targetY - tilt.currentY) > 0.008;
    const isScrolling = nowMs < scrollingUntilRef.current;
    const isActivelyAnimating =
      !pass1RenderedOnceRef.current ||
      nowMs < activeInteractionUntilRef.current ||
      nowMs < layoutDirtyUntilRef.current ||
      hasActiveRipples ||
      hasTiltDelta ||
      crescentPulseRef.current > 0.01;

    // Smart FPS pacing: 60fps cap when active, 24fps when idle (prevents 120Hz mobile GPU burn!)
    const minFrameGapMs = isActivelyAnimating ? 16 : 41;
    const elapsedSinceLastMs = lastFrameMsRef.current > 0 ? nowMs - lastFrameMsRef.current : 16;
    if (pass1RenderedOnceRef.current && elapsedSinceLastMs < minFrameGapMs) {
      return;
    }
    lastFrameMsRef.current = nowMs;

    const dt = Math.min(0.1, Math.max(0.001, elapsedSinceLastMs * 0.001 || delta));
    const t = state.clock.elapsedTime % 3600;

    // 1. Lerp gyro/pointer tilt damping
    const damp = 1 - Math.exp(-8.5 * dt);
    tilt.currentX += (tilt.targetX - tilt.currentX) * damp;
    tilt.currentY += (tilt.targetY - tilt.currentY) * damp;

    // 2. Smooth circadian bioluminescent palette interpolation (zero per-frame heap allocations)
    const atmo = atmosphereRef.current;
    const pLerp = 1 - Math.exp(-2.4 * dt);
    tmpTargetDeep.current.set(atmo.palette.colorDeep[0], atmo.palette.colorDeep[1], atmo.palette.colorDeep[2]);
    tmpTargetMid.current.set(atmo.palette.colorMid[0], atmo.palette.colorMid[1], atmo.palette.colorMid[2]);
    tmpTargetGlow.current.set(atmo.palette.colorGlow[0], atmo.palette.colorGlow[1], atmo.palette.colorGlow[2]);
    tmpTargetAccent.current.set(atmo.palette.colorAccent[0], atmo.palette.colorAccent[1], atmo.palette.colorAccent[2]);
    tmpTargetFluid.current.set(atmo.palette.fluidColor[0], atmo.palette.fluidColor[1], atmo.palette.fluidColor[2]);

    colorDeepSmooth.current.lerp(tmpTargetDeep.current, pLerp);
    colorMidSmooth.current.lerp(tmpTargetMid.current, pLerp);
    colorGlowSmooth.current.lerp(tmpTargetGlow.current, pLerp);
    colorAccentSmooth.current.lerp(tmpTargetAccent.current, pLerp);
    fluidColorSmooth.current.lerp(tmpTargetFluid.current, pLerp);

    const targetTinted = glassMode === 'tinted' ? 1 : 0;
    tintedSmoothRef.current += (targetTinted - tintedSmoothRef.current) * (1 - Math.exp(-8 * dt));
    fluidSmoothRef.current += (atmo.fluidLevel - fluidSmoothRef.current) * (1 - Math.exp(-5 * dt));

    // 3. Animate Majlis participant orbs & crescent merge
    crescentPulseRef.current = Math.max(0, crescentPulseRef.current - dt * 0.65);
    const orbUniforms = bgMaterial.uniforms.uOrbs.value as THREE.Vector4[];
    const orbColors = bgMaterial.uniforms.uOrbColors.value as THREE.Vector3[];
    const orbMerge = bgMaterial.uniforms.uOrbMerge.value as number[];

    let maxActiveOrbIdx = 0;
    const orbs = orbsRef.current;
    for (let idx = 0; idx < orbs.length; idx++) {
      const orb = orbs[idx];
      if (orb.merging) {
        orb.mergeProgress = Math.min(1, orb.mergeProgress + dt * 0.55);
        if (orb.mergeProgress >= 1) {
          orb.merging = false;
          orb.mergeProgress = 0;
        }
      }
      if (orb.active) {
        maxActiveOrbIdx = idx + 1;
        const driftX = Math.sin(t * 0.4 + idx * 1.3) * 0.018;
        const driftY = Math.cos(t * 0.32 + idx * 1.9) * 0.014;
        orbUniforms[idx].set(orb.x + driftX, orb.y + driftY, orb.radius, 1);
      } else {
        orbUniforms[idx].set(orb.x, orb.y, orb.radius, 0);
      }
      orbColors[idx].set(orb.color[0], orb.color[1], orb.color[2]);
      orbMerge[idx] = orb.mergeProgress;
    }
    bgMaterial.uniforms.uActiveOrbCount.value = maxActiveOrbIdx;

    // Update Pass 1 uniforms & render offscreen WebGLRenderTarget (powers Pass 2A/2B optical refraction)
    bgMaterial.uniforms.uTime.value = t;
    bgMaterial.uniforms.uResolution.value.set(size.width, size.height);
    bgMaterial.uniforms.uTilt.value.set(tilt.currentX, tilt.currentY);
    bgMaterial.uniforms.uSolarElevation.value = atmo.solarElevationNorm;
    bgMaterial.uniforms.uLunarIllumination.value = atmo.lunarIlluminationNorm;
    bgMaterial.uniforms.uColorDeep.value.copy(colorDeepSmooth.current);
    bgMaterial.uniforms.uColorMid.value.copy(colorMidSmooth.current);
    bgMaterial.uniforms.uColorGlow.value.copy(colorGlowSmooth.current);
    bgMaterial.uniforms.uColorAccent.value.copy(colorAccentSmooth.current);
    bgMaterial.uniforms.uCrescentPulse.value = crescentPulseRef.current;

    const hasCustomBgActive =
      backgroundConfig.mode !== 'circadian' && Boolean(resolvedBackgroundUrl);
    const hasCustomTex = hasCustomBgActive && customTexRef.current !== null;
    bgMaterial.uniforms.uHasCustomBg.value = hasCustomTex ? 1 : 0;
    bgMaterial.uniforms.uCustomBg.value = hasCustomTex
      ? customTexRef.current
      : placeholderBgTex;
    bgMaterial.uniforms.uBgAspect.value = customAspectRef.current;
    bgMaterial.uniforms.uBgDim.value = backgroundConfig.dim;
    bgMaterial.uniforms.uBgBlur.value = backgroundConfig.blur;
    bgMaterial.uniforms.uBgAtmoMix.value = backgroundConfig.atmosphereMix;

    const idleStride = gpuProfile.gpuTier === 'high' ? 3 : 4;

    // During active touch scrolling, reuse cached Pass-1 FBO so 100% of GPU headroom goes to silky scrolling!
    if (
      !pass1RenderedOnceRef.current ||
      (!isScrolling && (isActivelyAnimating || rectFrameCounterRef.current % idleStride === 0))
    ) {
      gl.setRenderTarget(bgRenderTarget);
      gl.render(bgScene, bgCamera);
      gl.setRenderTarget(null);
      pass1RenderedOnceRef.current = true;
    }

    // When a custom/preset image is active, hide the Pass 1 fullscreen blit so the native full-DPR
    // hardware-composited <img> layer underneath displays at 100% true original resolution and color accuracy,
    // while Pass 2A & Pass 2B Liquid Glass panels still refract Pass 1 live on top!
    if (backdropMeshRef.current) {
      backdropMeshRef.current.visible = !hasCustomBgActive;
    }
    backdropMaterial.uniforms.uBgTexture.value = bgRenderTarget.texture;

    // 4. Update Pass 2A Central Horizon Lens uniforms from DOM slot
    lensMaterial.uniforms.uBgTexture.value = bgRenderTarget.texture;
    lensMaterial.uniforms.uTime.value = t;
    lensMaterial.uniforms.uResolution.value.set(size.width, size.height);
    lensMaterial.uniforms.uTilt.value.set(tilt.currentX, tilt.currentY);
    lensMaterial.uniforms.uFluidLevel.value = fluidSmoothRef.current;
    lensMaterial.uniforms.uTintedMode.value = tintedSmoothRef.current;
    lensMaterial.uniforms.uHover.value = lensHoverRef.current;
    lensMaterial.uniforms.uAccentColor.value.copy(colorGlowSmooth.current);
    lensMaterial.uniforms.uFluidColor.value.copy(fluidColorSmooth.current);

    const curPanelsVer = panelsVersionRef.current;
    if (curPanelsVer !== lastPanelsVersionRef.current) {
      lastPanelsVersionRef.current = curPanelsVer;
      // Measure cleanly during modal/drawer transitions & rebuild cached sorted panel array once
      layoutDirtyUntilRef.current = nowMs + 400;
      sortedPanelsRef.current = Array.from(panelsRef.current.values())
        .sort((a, b) => b.layerOrder - a.layerOrder)
        .slice(0, MAX_UI_PANELS)
        .sort((a, b) => a.layerOrder - b.layerOrder);
      for (const cachedId of Array.from(cachedPanelRectsRef.current.keys())) {
        if (!panelsRef.current.has(cachedId)) {
          cachedPanelRectsRef.current.delete(cachedId);
        }
      }
    }

    // Throttle DOM getBoundingClientRect() reads to max 30Hz during layout shifts (zero layout thrashing!)
    const domReadIntervalMs = nowMs < layoutDirtyUntilRef.current ? 33 : 2500;
    const shouldMeasureDom = nowMs - lastDomMeasureMsRef.current >= domReadIntervalMs;
    if (shouldMeasureDom) {
      lastDomMeasureMsRef.current = nowMs;
    }
    rectFrameCounterRef.current += 1;

    if (lensElRef.current) {
      if (shouldMeasureDom || !cachedLensRectRef.current) {
        const r = lensElRef.current.getBoundingClientRect();
        const maxHalf = Math.min(r.width, r.height) * 0.5;
        cachedLensRectRef.current = {
          left: r.left,
          top: r.top,
          width: r.width,
          height: r.height,
          radiusPx: Math.max(24, maxHalf),
        };
        cachedLensBoundsRef.current = {
          left: r.left,
          top: r.top,
          width: r.width,
          height: r.height,
        };
      }
      const rect = cachedLensRectRef.current;
      if (rect && rect.width > 10 && rect.height > 10) {
        if (lensMeshRef.current) lensMeshRef.current.visible = true;
        const cx = (rect.left + rect.width * 0.5) / Math.max(size.width, 1);
        const cy = 1.0 - (rect.top + rect.height * 0.5) / Math.max(size.height, 1);
        const sx = rect.width / Math.max(size.width, 1);
        const sy = rect.height / Math.max(size.height, 1);
        lensMaterial.uniforms.uCenter.value.set(cx, cy);
        lensMaterial.uniforms.uSize.value.set(sx, sy);
        lensMaterial.uniforms.uPixelSize.value.set(rect.width, rect.height);
        lensMaterial.uniforms.uRadiusPx.value = rect.radiusPx;
      } else if (lensMeshRef.current) {
        lensMeshRef.current.visible = false;
      }
    } else if (lensMeshRef.current) {
      lensMeshRef.current.visible = false;
    }

    const rippleUniforms = lensMaterial.uniforms.uRipples.value as THREE.Vector4[];
    for (let i = 0; i < 4; i++) {
      const rp = ripplesRef.current[i];
      if (rp) {
        rippleUniforms[i].set(rp.x, rp.y, Math.max(0, nowSec - rp.createdAt), rp.strength);
      } else {
        rippleUniforms[i].set(0.5, 0.5, 10, 0);
      }
    }

    // 5. Update Pass 2B Surrounding UI Glass Cards & Dock (zero per-frame array/sort allocations)
    const registered = sortedPanelsRef.current;

    for (let i = 0; i < MAX_UI_PANELS; i++) {
      const mat = panelPool[i];
      const mesh = panelMeshRefs.current[i];
      const panel = registered[i];

      if (!panel || !mesh) {
        mat.uniforms.uOpacity.value = 0;
        if (mesh) mesh.visible = false;
        continue;
      }

      let rect = cachedPanelRectsRef.current.get(panel.id);
      if (shouldMeasureDom || !rect) {
        const r = panel.el.getBoundingClientRect();
        rect = { left: r.left, top: r.top, width: r.width, height: r.height };
        cachedPanelRectsRef.current.set(panel.id, rect);
      }
      if (rect.width < 4 || rect.height < 4) {
        mat.uniforms.uOpacity.value = 0;
        mesh.visible = false;
        continue;
      }

      mesh.visible = true;
      mesh.renderOrder = 10 + panel.layerOrder;
      const cx = (rect.left + rect.width * 0.5) / Math.max(size.width, 1);
      const cy = 1.0 - (rect.top + rect.height * 0.5) / Math.max(size.height, 1);
      const sx = rect.width / Math.max(size.width, 1);
      const sy = rect.height / Math.max(size.height, 1);

      mat.uniforms.uBgTexture.value = bgRenderTarget.texture;
      mat.uniforms.uResolution.value.set(size.width, size.height);
      mat.uniforms.uCenter.value.set(cx, cy);
      mat.uniforms.uSize.value.set(sx, sy);
      mat.uniforms.uPixelSize.value.set(rect.width, rect.height);
      mat.uniforms.uRadiusPx.value = panel.radiusPx;
      mat.uniforms.uTilt.value.set(tilt.currentX, tilt.currentY);
      mat.uniforms.uTintedMode.value = tintedSmoothRef.current;
      mat.uniforms.uHover.value = panel.hover;
      mat.uniforms.uAccentColor.value.copy(colorGlowSmooth.current);
      mat.uniforms.uOpacity.value = panel.opacity;
    }
  });

  return (
    <>
      {/* Fullscreen background blit from Pass 1 (hidden when native full-resolution photo backdrop is active) */}
      <mesh ref={backdropMeshRef} renderOrder={0} frustumCulled={false}>
        <planeGeometry args={[2, 2]} />
        <primitive object={backdropMaterial} attach="material" />
      </mesh>

      {/* Tracked UI Glass Cards & Dock Panels */}
      {panelPool.map((mat, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            panelMeshRefs.current[idx] = el;
          }}
          renderOrder={10}
          frustumCulled={false}
          visible={false}
        >
          <planeGeometry args={[1, 1]} />
          <primitive object={mat} attach="material" />
        </mesh>
      ))}

      {/* Central Horizon Lens */}
      <mesh ref={lensMeshRef} renderOrder={5} frustumCulled={false}>
        <planeGeometry args={[1, 1]} />
        <primitive object={lensMaterial} attach="material" />
      </mesh>
    </>
  );
}

export function LiquidGlassCanvas({
  paused = false,
  modalOpen = false,
}: {
  paused?: boolean;
  modalOpen?: boolean;
} = {}) {
  const {
    liteMode,
    webglContextLost,
    gpuProfile,
    palette,
    backgroundConfig,
    resolvedBackgroundUrl,
  } = useLiquidGlass();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const [r1, g1, b1] = palette.colorDeep.map((v) => Math.round(v * 255));
  const [r2, g2, b2] = palette.colorMid.map((v) => Math.round(v * 255));
  const [r3, g3, b3] = palette.colorGlow.map((v) => Math.round(v * 255));

  const circadianGradient = `
    radial-gradient(circle at 50% 34%, rgba(${r3}, ${g3}, ${b3}, 0.32) 0%, transparent 58%),
    radial-gradient(circle at 20% 80%, rgba(${r2}, ${g2}, ${b2}, 0.48) 0%, transparent 62%),
    linear-gradient(170deg, rgb(${r2}, ${g2}, ${b2}) 0%, rgb(${r1}, ${g1}, ${b1}) 78%)
  `;

  const showNativePhotoBackdrop =
    mounted && backgroundConfig.mode !== 'circadian' && Boolean(resolvedBackgroundUrl);

  const blurPx =
    backgroundConfig.blur > 0 ? Number((backgroundConfig.blur * 16).toFixed(1)) : 0;

  // Always render the native full-hardware-resolution photo layer when a custom image or preset is active.
  // In WebGL mode, the transparent <Canvas> composites Pass 2 optical glass refraction directly over this razor-sharp photo!
  const nativeBackdropLayer = (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden"
      style={{
        background: circadianGradient,
      }}
    >
      {showNativePhotoBackdrop && resolvedBackgroundUrl && (
        <>
          <img
            src={resolvedBackgroundUrl}
            alt=""
            decoding="async"
            fetchPriority="high"
            className="w-full h-full object-cover select-none"
            style={
              blurPx > 0
                ? {
                    filter: `blur(${blurPx}px)`,
                    transform: `scale(${(1 + backgroundConfig.blur * 0.06).toFixed(3)})`,
                  }
                : undefined
            }
          />
          {backgroundConfig.dim > 0.005 && (
            <div
              className="absolute inset-0 transition-opacity duration-300"
              style={{
                backgroundColor: `rgba(5, 7, 14, ${Math.min(0.8, Math.max(0, backgroundConfig.dim))})`,
              }}
            />
          )}
          {backgroundConfig.atmosphereMix > 0.005 && (
            <div
              className="absolute inset-0 transition-opacity duration-500 mix-blend-screen"
              style={{
                background: circadianGradient,
                opacity: Math.min(0.75, backgroundConfig.atmosphereMix * 0.72),
              }}
            />
          )}
        </>
      )}
    </div>
  );

  if (!mounted || liteMode) {
    return nativeBackdropLayer;
  }

  return (
    <>
      {(showNativePhotoBackdrop || webglContextLost) && nativeBackdropLayer}
      <div
        aria-hidden="true"
        className={`fixed inset-0 z-0 pointer-events-none ${webglContextLost ? 'opacity-0' : ''}`}
      >
        <Canvas
          orthographic
          frameloop={paused || modalOpen || webglContextLost ? 'never' : 'always'}
          camera={{ position: [0, 0, 1], zoom: 1, near: 0, far: 10 }}
          dpr={gpuProfile.recommendedDpr}
          gl={{
            antialias: false,
            alpha: true,
            depth: false,
            stencil: false,
            preserveDrawingBuffer: false,
            powerPreference: 'default',
          }}
          onCreated={({ gl }) => {
            gl.setClearColor(0x000000, 0);
          }}
        >
          <DualPassRefractionPipeline modalOpen={modalOpen} />
        </Canvas>
      </div>
    </>
  );
}
