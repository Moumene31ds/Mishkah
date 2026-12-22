// Dual-Pass True Liquid Glass GLSL Shaders (iOS 27 Optical Standard)
// Pass 1: Circadian Bioluminescent Cosmos + Sacred Caustics + Majlis Light Orbs -> WebGLRenderTarget
// Pass 2A: Central Horizon Lens (Optical Refraction, Chromatic Dispersion, Physical Fluid Meniscus, Shockwaves, Fresnel)
// Pass 2B: Tracked UI Glass Cards & Dock (SDF Rounded-Bevel Optical Refraction over Pass 1 RenderTarget)

export const COSMOS_VERTEX_SHADER = /* glsl */ `
attribute vec2 position;
attribute vec2 uv;
varying vec2 vUv;

void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

export const COSMOS_FRAGMENT_SHADER = /* glsl */ `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

varying vec2 vUv;

uniform float uTime;
uniform vec2 uResolution;
uniform vec2 uTilt;
uniform float uSolarElevation; // normalized [-1.0, 1.0]
uniform float uLunarIllumination; // [0.0, 1.0]
uniform float uLightMode; // 0.0 = Night Cosmos, 1.0 = Luminous Daylight Pearl
uniform vec3 uColorDeep;
uniform vec3 uColorMid;
uniform vec3 uColorGlow;
uniform vec3 uColorAccent;

// Up to 12 live Majlis participant orbs: xy = normalized pos [0..1], z = radius, w = active (0 or 1)
uniform int uActiveOrbCount;
uniform vec4 uOrbs[12];
uniform vec3 uOrbColors[12];
uniform float uOrbMerge[12]; // 0 = orbiting, >0..1 = spiraling into central crescent
uniform float uCrescentPulse;

// Optional Custom Uploaded Image / Preset Backdrop (rendered into Pass 1 for full Pass 2 refraction)
uniform float uHasCustomBg;
uniform sampler2D uCustomBg;
uniform float uBgAspect;
uniform float uBgDim;
uniform float uBgBlur;
uniform float uBgAtmoMix;
uniform float uBgBrightness;
uniform float uBgContrast;
uniform float uBgSaturation;
uniform float uBgWarmth;
uniform float uBgVignette;
uniform vec2 uBgFocal;
uniform float uBgParallax;
uniform vec3 uBgScrimColor;

// Hash & smooth value noise
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 3; i++) {
    v += a * noise(p);
    p = rot * p * 2.04 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

// 8-fold Islamic geometric caustic interference field
float sacredCaustics(vec2 p, float t) {
  float acc = 0.0;
  for (int i = 0; i < 4; i++) {
    float ang = float(i) * 0.785398163 + t * 0.025;
    vec2 dir = vec2(cos(ang), sin(ang));
    float wave = sin(dot(p, dir) * 7.5 + sin(t * 0.45 + float(i) * 1.4));
    acc += abs(wave);
  }
  acc /= 4.0;
  return pow(1.0 - clamp(acc, 0.0, 1.0), 3.2);
}

void main() {
  vec2 aspect = vec2(uResolution.x / max(uResolution.y, 1.0), 1.0);
  vec2 uv = vUv;
  vec2 p = (uv - 0.5) * aspect;

  // Parallax drift driven by gyro / mouse tilt
  vec2 drift = uTilt * 0.045;
  vec2 pShift = p + drift;
  vec2 haloCenter = vec2(0.0, 0.06) + drift * 1.3;
  vec3 col = vec3(0.0);
  float coreGlow = 0.0;
  float outerAura = 0.0;

  // Skip full dark cosmos computation when Light Mode is completely opaque and no custom backdrop is active (~50% GPU savings)
  if (uLightMode < 0.995 && (uHasCustomBg < 0.5 || uBgAtmoMix > 0.001)) {
    // Base vertical atmospheric gradient
    float skyMix = smoothstep(-0.55, 0.65, pShift.y);
    col = mix(uColorDeep, uColorMid, skyMix * 0.82);

    // Flowing circadian bioluminescent nebula
    float n1 = fbm(pShift * 2.2 + vec2(uTime * 0.035, -uTime * 0.02));
    float n2 = fbm(pShift * 3.8 - vec2(uTime * 0.025, uTime * 0.03) + n1 * 0.9);
    float aurora = smoothstep(0.32, 0.82, n1 * 0.55 + n2 * 0.45);
    col += uColorGlow * aurora * 0.34;
    col += uColorAccent * pow(n2, 2.4) * 0.22;

    // Subtle sacred caustic shimmer behind the horizon lens
    float radialCenter = length(pShift - vec2(0.0, 0.05));
    float causticMask = exp(-radialCenter * 2.1);
    float caustics = sacredCaustics(pShift * 1.8 + n1 * 0.35, uTime);
    col += mix(uColorGlow, uColorAccent, 0.5) * caustics * causticMask * 0.26;

    // Solar / Lunar atmospheric halo centered behind the Horizon Lens
    float distHalo = length(p - haloCenter);
    float nightFactor = smoothstep(0.25, -0.35, uSolarElevation);
    float lunarBoost = mix(1.0, 0.85 + 0.30 * clamp(uLunarIllumination, 0.0, 1.0), nightFactor);
    coreGlow = exp(-distHalo * 3.4) * (0.48 + 0.12 * sin(uTime * 1.2) + uCrescentPulse * 0.45) * lunarBoost;
    outerAura = exp(-distHalo * 1.35) * 0.24 * lunarBoost;
    col += uColorGlow * coreGlow + uColorAccent * outerAura;

    // Delicate starfield during twilight / night / tahajjud
    float nightStrength = smoothstep(0.25, -0.35, uSolarElevation);
    if (nightStrength > 0.02) {
      vec2 starGrid = (p + drift * 0.4) * 42.0;
      vec2 cell = floor(starGrid);
      vec2 f = fract(starGrid) - 0.5;
      float rnd = hash21(cell);
      if (rnd > 0.945) {
        float twinkle = 0.55 + 0.45 * sin(uTime * (1.8 + rnd * 3.0) + rnd * 31.4);
        float star = smoothstep(0.18, 0.01, length(f)) * twinkle * nightStrength;
        col += mix(vec3(0.85, 0.92, 1.0), uColorGlow, 0.35) * star * 0.85;
      }
    }

    // Subtle edge vignette keeping depth focused toward center
    float vig = smoothstep(1.35, 0.35, length(p));
    col *= mix(0.68, 1.04, vig);
  }

  // If user selected a custom uploaded image or curated backdrop preset, blend into Pass 1
  // Aligned 1:1 with CSS object-cover so Pass 2 Liquid Glass refraction matches the full-resolution native backdrop seamlessly.
  if (uHasCustomBg > 0.5) {
    float screenAsp = uResolution.x / max(uResolution.y, 1.0);
    vec2 coverScale = vec2(1.0);
    if (screenAsp > uBgAspect) {
      coverScale.y = uBgAspect / max(screenAsp, 0.001);
    } else {
      coverScale.x = screenAsp / max(uBgAspect, 0.001);
    }
    vec2 focal = clamp(uBgFocal, vec2(0.0), vec2(1.0));
    vec2 baseUv = focal + (uv - focal) * coverScale;
    float pAmt = clamp(uBgParallax, 0.0, 1.0) * 0.032;
    if (pAmt > 0.0005) {
      baseUv = focal + (baseUv - focal) * (1.0 - pAmt * 2.2) + uTilt * pAmt;
    }
    float blurRad = uBgBlur * 0.013;

    vec3 imgCol;
    if (blurRad > 0.0005) {
      vec2 aspOff = vec2(blurRad / max(screenAsp, 0.5), blurRad) * coverScale;
      imgCol = texture2D(uCustomBg, clamp(baseUv, 0.001, 0.999)).rgb * 0.24;
      imgCol += texture2D(uCustomBg, clamp(baseUv + aspOff * vec2(1.0, 0.0), 0.001, 0.999)).rgb * 0.11;
      imgCol += texture2D(uCustomBg, clamp(baseUv + aspOff * vec2(-1.0, 0.0), 0.001, 0.999)).rgb * 0.11;
      imgCol += texture2D(uCustomBg, clamp(baseUv + aspOff * vec2(0.0, 1.0), 0.001, 0.999)).rgb * 0.11;
      imgCol += texture2D(uCustomBg, clamp(baseUv + aspOff * vec2(0.0, -1.0), 0.001, 0.999)).rgb * 0.11;
      imgCol += texture2D(uCustomBg, clamp(baseUv + aspOff * vec2(0.7, 0.7), 0.001, 0.999)).rgb * 0.08;
      imgCol += texture2D(uCustomBg, clamp(baseUv + aspOff * vec2(-0.7, 0.7), 0.001, 0.999)).rgb * 0.08;
      imgCol += texture2D(uCustomBg, clamp(baseUv + aspOff * vec2(0.7, -0.7), 0.001, 0.999)).rgb * 0.08;
      imgCol += texture2D(uCustomBg, clamp(baseUv + aspOff * vec2(-0.7, -0.7), 0.001, 0.999)).rgb * 0.08;
    } else {
      imgCol = texture2D(uCustomBg, clamp(baseUv, 0.0005, 0.9995)).rgb;
    }

    // Color grading pipeline (brightness, contrast, saturation, warmth)
    imgCol *= max(0.35, uBgBrightness);
    imgCol = (imgCol - 0.5) * max(0.5, uBgContrast) + 0.5;
    float luma = dot(imgCol, vec3(0.299, 0.587, 0.114));
    imgCol = mix(vec3(luma), imgCol, max(0.0, uBgSaturation));
    imgCol.r += uBgWarmth * 0.06;
    imgCol.g += uBgWarmth * 0.02;
    imgCol.b -= uBgWarmth * 0.06;
    imgCol = clamp(imgCol, 0.0, 1.0);

    // Scrim dimming overlay tinted to match user's chosen scrim tone (dark / light / emerald / gold / indigo)
    float dimFactor = clamp(uBgDim, 0.0, 0.85);
    imgCol = mix(imgCol, uBgScrimColor, dimFactor);

    // Cinematic edge vignette
    float vigAmt = clamp(uBgVignette, 0.0, 0.85);
    if (vigAmt > 0.005) {
      float edgeDist = smoothstep(0.32, 1.15, length(p));
      imgCol = mix(imgCol, uBgScrimColor * 0.45, edgeDist * vigAmt);
    }

    // Optional circadian atmosphere tint (0% mix = 100% true original photo colors)
    float atmoMix = clamp(uBgAtmoMix, 0.0, 0.9);
    if (atmoMix > 0.001) {
      vec3 atmoLayer = col;
      col = mix(imgCol, imgCol * 0.68 + atmoLayer * 0.72, atmoMix);
      col += (uColorGlow * (coreGlow * 0.22) + uColorAccent * (outerAura * 0.16)) * atmoMix;
    } else {
      col = imgCol;
    }
  }

  // Single unified pass for floating Majlis bioluminescent participant orbs (works over both Cosmos & Custom Bg)
  float orbGain = uHasCustomBg > 0.5 ? 0.8 : 1.0;
  for (int i = 0; i < 12; i++) {
    if (i >= uActiveOrbCount) break;
    vec4 orb = uOrbs[i];
    if (orb.w > 0.5) {
      float mergeT = clamp(uOrbMerge[i], 0.0, 1.0);
      vec2 orbPos = (orb.xy - 0.5) * aspect;
      if (mergeT > 0.001) {
        float angle = mergeT * 5.2;
        mat2 rot = mat2(cos(angle), -sin(angle), sin(angle), cos(angle));
        orbPos = mix(rot * orbPos, haloCenter, smoothstep(0.0, 1.0, mergeT));
      }
      float d = length(p - orbPos);
      float radius = max(orb.z, 0.012) * (1.0 - mergeT * 0.55);
      float orbCore = exp(-d / radius * 2.2);
      float orbHalo = exp(-d / (radius * 4.2) * 1.8) * 0.42;
      float shimmer = 0.85 + 0.15 * sin(uTime * 2.4 + float(i) * 1.7);
      col += uOrbColors[i] * (orbCore * 1.15 + orbHalo) * shimmer * orbGain;
    }
  }

  // Smoothly blend into Luminous Daylight Pearl atmosphere when Light Mode is active
  if (uLightMode > 0.005 && uHasCustomBg < 0.5) {
    float daySky = smoothstep(-0.6, 0.75, pShift.y);
    float dayN1 = fbm(pShift * 1.9 + vec2(uTime * 0.025, -uTime * 0.015));
    float dayN2 = fbm(pShift * 3.1 - vec2(uTime * 0.02, uTime * 0.022) + dayN1 * 0.7);
    vec3 pearlBase = mix(vec3(0.88, 0.92, 0.96), vec3(0.96, 0.98, 1.0), daySky);
    vec3 sageWash = vec3(0.76, 0.92, 0.87);
    vec3 warmGold = vec3(0.99, 0.93, 0.80);
    vec3 skyTint = vec3(0.82, 0.91, 0.99);
    float distH = length(p - haloCenter);
    vec3 dayCol = pearlBase;
    dayCol = mix(dayCol, sageWash, smoothstep(0.32, 0.86, dayN1) * 0.34);
    dayCol = mix(dayCol, skyTint, smoothstep(0.36, 0.90, dayN2) * 0.30);
    dayCol = mix(dayCol, warmGold, exp(-distH * 2.1) * 0.42);
    float dayCaustics = sacredCaustics(pShift * 1.6 + dayN1 * 0.25, uTime);
    dayCol += vec3(1.0, 0.99, 0.95) * dayCaustics * exp(-distH * 1.9) * 0.16;
    col = mix(col, dayCol, clamp(uLightMode, 0.0, 1.0));
  }

  gl_FragColor = vec4(col, 1.0);
}
`;

export const LENS_VERTEX_SHADER = /* glsl */ `
attribute vec2 position;
attribute vec2 uv;
varying vec2 vUv;
varying vec2 vScreenUv;

uniform vec2 uCenter; // screen normalized [0..1]
uniform vec2 uSize;   // half-extent in NDC/screen

void main() {
  vUv = uv;
  // Position quad centered at uCenter with uSize in [0..1] viewport space
  vec2 screenPos = uCenter + (uv - 0.5) * uSize;
  vScreenUv = screenPos;
  vec2 ndc = screenPos * 2.0 - 1.0;
  gl_Position = vec4(ndc, 0.0, 1.0);
}
`;

export const LENS_FRAGMENT_SHADER = /* glsl */ `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

varying vec2 vUv;
varying vec2 vScreenUv;

uniform sampler2D uBgTexture;
uniform float uTime;
uniform vec2 uResolution;
uniform vec2 uPixelSize;       // lens width, height in CSS pixels for 1:1 DOM squircle alignment
uniform float uRadiusPx;       // squircle corner radius in CSS pixels
uniform vec2 uTilt;            // gyro/pointer [-1..1]
uniform float uFluidLevel;     // [0..1] prayer/tasbih fluid fill
uniform float uTintedMode;     // 0.0 = Crystal Clear Liquid Glass, 1.0 = Smoked Sapphire Optical Glass
uniform float uLightMode;      // 0.0 = Dark Obsidian Optics, 1.0 = Pearl Daylight Optics
uniform float uChromatic;      // chromatic dispersion strength
uniform float uHover;          // hover/press energy
uniform vec3 uAccentColor;
uniform vec3 uFluidColor;

// Up to 4 active shockwave ripples: xy = local UV [0..1], z = age (s), w = strength
uniform vec4 uRipples[4];

// Exact rounded squircle SDF matching the DOM border-radius subpixel-for-subpixel
float sdSquircleBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}

// Analytical SDF gradient (1x eval instead of 5x finite-difference calls per pixel)
vec2 sdSquircleGrad(vec2 p, vec2 b, float r) {
  vec2 s = vec2(p.x < 0.0 ? -1.0 : 1.0, p.y < 0.0 ? -1.0 : 1.0);
  vec2 q = abs(p) - b + r;
  vec2 mq = max(q, 0.0);
  float mqLen = length(mq);
  vec2 g = (mqLen > 1e-4)
    ? (mq / mqLen)
    : (q.x > q.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0));
  return s * g;
}

void main() {
  vec2 safePx = max(uPixelSize, vec2(120.0));
  vec2 localPx = (vUv - 0.5) * safePx;
  vec2 halfBox = safePx * 0.5 - vec2(2.0);
  float minHalf = min(halfBox.x, halfBox.y);
  float r = min(max(uRadiusPx, 24.0), minHalf);
  float pxDist = sdSquircleBox(localPx, halfBox, r);

  // Detect circular orb geometry cleanly for enhanced spherical glass optics
  float isOrb = smoothstep(minHalf * 0.84, minHalf * 0.99, r) * smoothstep(6.0, 0.0, abs(halfBox.x - halfBox.y));

  // Normalized coordinates [-1..1] for dome & liquid simulation
  vec2 p = (vUv - 0.5) * 2.0;

  // Soft outer optical drop aura + razor-sharp anti-aliased edge clip
  float outerGlow = exp(-max(pxDist, 0.0) * 0.095) * (0.24 + isOrb * 0.10);
  float alpha = smoothstep(1.35, -1.35, pxDist);
  if (alpha < 0.002 && outerGlow < 0.004) {
    gl_FragColor = vec4(0.0);
    return;
  }

  // Analytical bevel gradient along the outer curved crystal lip
  vec2 bevelGrad = sdSquircleGrad(localPx, halfBox, r);

  float bevelWidth = mix(30.0, 38.0, isOrb);
  float bevelFactor = smoothstep(-bevelWidth, -0.5, pxDist);
  // Secondary internal caustic glass wall bounce inside thick circular rim
  float innerWall = exp(-pow((pxDist + 9.5) * 0.28, 2.0)) * (0.45 + isOrb * 0.45);

  // Convex spherical dome curvature + pronounced thick-lip optical bevel
  float r2 = clamp(dot(p, p), 0.0, 1.35);
  float domeZ = sqrt(max(0.09, 1.0 - r2 * mix(0.48, 0.62, isOrb)));
  vec2 domeXY = p * mix(0.24, 0.34, isOrb) + bevelGrad * bevelFactor * mix(1.12, 1.28, isOrb);
  vec3 normal = normalize(vec3(domeXY, domeZ));

  // Physical water shockwave displacement & analytical normal perturbation
  float waveSum = 0.0;
  vec2 waveGrad = vec2(0.0);
  for (int i = 0; i < 4; i++) {
    vec4 rp = uRipples[i];
    if (rp.w > 0.001 && rp.z < 2.8) {
      vec2 dVec = vUv - rp.xy;
      float d = length(dVec) + 0.0001;
      float t = rp.z;
      float front = t * 0.64;
      float band = exp(-pow((d - front) * 9.0, 2.0));
      float decay = exp(-t * 1.4) * exp(-d * 1.5);
      float phase = (d - front) * 40.0;
      float wAmp = sin(phase) * band * decay * rp.w;
      float dwdr = cos(phase) * 40.0 * band * decay * rp.w;
      waveSum += wAmp;
      waveGrad += (dVec / d) * dwdr * 0.056;
    }
  }
  normal = normalize(vec3(normal.xy + waveGrad + uTilt * 0.16, normal.z));

  // True Liquid Glass Snell Refraction + Convex Dome Magnification + Edge Prism Dispersion
  vec2 texelAspect = vec2(uResolution.y / max(uResolution.x, 1.0), 1.0);
  vec2 convexZoom = -p * mix(0.022, 0.036, isOrb) * (1.0 - bevelFactor * 0.65);
  float refractStrength = (0.045 + bevelFactor * 0.11 + innerWall * 0.02 + uHover * 0.018);
  vec2 baseOffset = (-normal.xy * refractStrength + convexZoom) * texelAspect;

  // Chromatic prism dispersion concentrates strongly along the curved Liquid Glass rim
  float disp = uChromatic * (0.30 + bevelFactor * 2.45 + innerWall * 0.75 + abs(waveSum) * 2.1);
  vec2 uvR = clamp(vScreenUv + baseOffset * (1.0 - disp * 0.58), 0.002, 0.998);
  vec2 uvG = clamp(vScreenUv + baseOffset, 0.002, 0.998);
  vec2 uvB = clamp(vScreenUv + baseOffset * (1.0 + disp * 0.58), 0.002, 0.998);

  vec3 refracted;
  refracted.r = texture2D(uBgTexture, uvR).r;
  refracted.g = texture2D(uBgTexture, uvG).g;
  refracted.b = texture2D(uBgTexture, uvB).b;

  // Optical clarity boost: crisp micro-saturation without frosting blur
  float bgLuma = dot(refracted, vec3(0.299, 0.587, 0.114));
  vec3 saturatedRefract = mix(vec3(bgLuma), refracted, 1.22);

  // Internal liquid meniscus simulation (responds to gyro tilt + gentle harmonic slosh; fills 100% cleanly on tasbih completion)
  float fillNorm = clamp(uFluidLevel, 0.0, 1.0);
  float sloshAmp = 1.0 - smoothstep(0.92, 1.0, fillNorm);
  float tiltSlope = uTilt.x * 0.25 * sloshAmp;
  float slosh = (sin(p.x * 4.6 + uTime * 2.1 + uTilt.x * 2.5) * 0.019
              + cos(p.x * 7.2 - uTime * 1.6) * 0.009) * sloshAmp;
  float targetY = mix(-0.98, 1.15, fillNorm);
  float liquidDist = (p.y + p.x * tiltSlope + slosh) - targetY;
  float liquidMask = smoothstep(0.035, -0.035, liquidDist);
  float meniscusLine = exp(-abs(liquidDist) * 38.0) * 0.84 * sloshAmp;
  float fullFillGlow = smoothstep(0.95, 1.0, fillNorm);

  // Translucent liquid volume tint & internal caustic shimmer (remains crystal clear!)
  vec3 liquidCol = mix(saturatedRefract * 0.88, uFluidColor, 0.30 + fullFillGlow * 0.14);
  float internalCaustic = 0.5 + 0.5 * sin(p.x * 7.5 + p.y * 5.5 + uTime * 1.4);
  liquidCol += uAccentColor * (internalCaustic * 0.095 + fullFillGlow * 0.12);

  vec3 glassBody = mix(saturatedRefract, liquidCol, liquidMask * (0.64 + fullFillGlow * 0.16));
  glassBody += mix(uAccentColor, vec3(1.0), 0.58) * meniscusLine * 0.56;

  // Luminance-Adaptive Optical Depth: keeps pure crystal clarity on dark cosmos,
  // while gracefully shifting to luminous pearl glass in Light Mode!
  float lm = clamp(uLightMode, 0.0, 1.0);
  float brightShield = smoothstep(0.32, 0.85, bgLuma) * (1.0 - bevelFactor * 0.7) * (1.0 - lm);
  glassBody = mix(glassBody, glassBody * 0.60 + vec3(0.02, 0.035, 0.075) * 0.25, brightShield * 0.55);

  // Light Mode Pearl Glass Veil (keeps refracted colors crisp behind high-contrast dark slate ink)
  vec3 lightPearlBody = mix(glassBody, vec3(0.96, 0.98, 1.0), 0.44);
  glassBody = mix(glassBody, lightPearlBody, lm);

  // Clear vs Smoked Tinted Liquid Glass mode (dark obsidian in Dark Mode, frosted alabaster in Light Mode)
  vec3 tintedDark = mix(glassBody * 0.64, vec3(0.025, 0.045, 0.095), 0.36);
  vec3 tintedLight = mix(glassBody, vec3(0.98, 0.99, 1.0), 0.64);
  vec3 tintedOptical = mix(tintedDark, tintedLight, lm);
  glassBody = mix(glassBody, tintedOptical, clamp(uTintedMode, 0.0, 1.0));

  // Total-Internal-Reflection Fresnel & Dual Specular Caustic Arcs
  vec3 viewDir = vec3(0.0, 0.0, 1.0);
  float fresnel = pow(1.0 - clamp(dot(normal, viewDir), 0.0, 1.0), 3.4);

  vec3 lightDir1 = normalize(vec3(-0.55 + uTilt.x * 0.72, 0.78 - uTilt.y * 0.48, 0.82));
  vec3 lightDir2 = normalize(vec3(0.62 - uTilt.x * 0.45, -0.68, 0.62));
  vec3 half1 = normalize(lightDir1 + viewDir);
  vec3 half2 = normalize(lightDir2 + viewDir);
  float spec1 = pow(max(dot(normal, half1), 0.0), 68.0);
  float spec2 = pow(max(dot(normal, half2), 0.0), 28.0);

  // Animated orbital rainbow-caustic shimmer hugging the crystal bevel
  float rimAngle = atan(bevelGrad.y, bevelGrad.x);
  float orbitalSweep = 0.5 + 0.5 * cos(rimAngle * 2.0 - uTime * 0.55 + uTilt.x * 1.4);

  // Curved top-left specular crescent reflection inside the glass dome
  float topCrescent = smoothstep(0.55, 0.96, p.y - p.x * 0.35 + uTilt.y * 0.15) * (1.0 - bevelFactor * 0.35);

  // Razor-crisp optical rim + rainbow prism edge glint + secondary inner caustic wall
  float rimLine = smoothstep(2.6, 0.0, abs(pxDist + 1.2));
  vec3 prismRim = vec3(
    0.82 + 0.18 * sin(rimAngle * 2.0 + uTime * 0.65),
    0.92 + 0.08 * sin(rimAngle * 2.0 + 2.1 + uTime * 0.4),
    1.0
  );

  vec3 specularColor = mix(vec3(1.0), uAccentColor, 0.24);
  glassBody += specularColor * (fresnel * 0.68 + spec1 * 0.92 + spec2 * 0.36);
  glassBody += vec3(1.0) * topCrescent * 0.12;
  glassBody += prismRim * (rimLine * (0.64 + uTintedMode * 0.18) + innerWall * orbitalSweep * 0.24);

  // Luminous ripple crest specular highlight
  glassBody += specularColor * max(waveSum, 0.0) * 0.68;

  // Composite with soft outer caustic aura
  vec3 finalColor = mix(uAccentColor * 0.78, glassBody, alpha);
  float finalAlpha = clamp(alpha + outerGlow * (1.0 - alpha), 0.0, 1.0);

  gl_FragColor = vec4(finalColor, finalAlpha);
}
`;

export const UI_GLASS_VERTEX_SHADER = /* glsl */ `
attribute vec2 position;
attribute vec2 uv;
varying vec2 vLocalUv;
varying vec2 vScreenUv;

uniform vec2 uCenter; // viewport center [0..1], y from bottom
uniform vec2 uSize;   // viewport size [0..1]

void main() {
  vLocalUv = uv;
  vec2 screenPos = uCenter + (uv - 0.5) * uSize;
  vScreenUv = screenPos;
  vec2 ndc = screenPos * 2.0 - 1.0;
  gl_Position = vec4(ndc, 0.0, 1.0);
}
`;

export const UI_GLASS_FRAGMENT_SHADER = /* glsl */ `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

varying vec2 vLocalUv;
varying vec2 vScreenUv;

uniform sampler2D uBgTexture;
uniform vec2 uResolution;
uniform vec2 uPixelSize;    // card width, height in CSS pixels
uniform float uRadiusPx;    // corner radius in CSS pixels
uniform vec2 uTilt;
uniform float uTintedMode;  // 0.0 Clear .. 1.0 Tinted
uniform float uLightMode;   // 0.0 Dark .. 1.0 Light Pearl
uniform float uHover;
uniform vec3 uAccentColor;
uniform float uOpacity;

float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}

vec2 sdRoundBoxGrad(vec2 p, vec2 b, float r) {
  vec2 s = vec2(p.x < 0.0 ? -1.0 : 1.0, p.y < 0.0 ? -1.0 : 1.0);
  vec2 q = abs(p) - b + r;
  vec2 mq = max(q, 0.0);
  float mqLen = length(mq);
  vec2 g = (mqLen > 1e-4)
    ? (mq / mqLen)
    : (q.x > q.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0));
  return s * g;
}

void main() {
  vec2 localPx = (vLocalUv - 0.5) * uPixelSize;
  vec2 halfBox = uPixelSize * 0.5 - vec2(1.0);
  float r = min(uRadiusPx, min(halfBox.x, halfBox.y));
  float d = sdRoundBox(localPx, halfBox, r);

  float alpha = smoothstep(0.9, -0.9, d) * uOpacity;
  if (alpha < 0.004) {
    gl_FragColor = vec4(0.0);
    return;
  }

  // Analytical SDF gradient for bevel edge normal (1x eval instead of 5x)
  vec2 grad = sdRoundBoxGrad(localPx, halfBox, r);

  float bevelWidth = 18.0;
  float bevel = smoothstep(-bevelWidth, -0.5, d);
  vec3 normal = normalize(vec3(grad * bevel * 0.85 + uTilt * 0.08, 1.0));

  // Optical refraction + chromatic dispersion along card bevel
  vec2 texelAspect = vec2(uResolution.y / max(uResolution.x, 1.0), 1.0);
  vec2 offset = -normal.xy * (0.012 + bevel * 0.026) * texelAspect;
  float disp = 0.28 + bevel * 0.85;

  vec3 refracted;
  refracted.r = texture2D(uBgTexture, clamp(vScreenUv + offset * (1.0 - disp * 0.45), 0.002, 0.998)).r;
  refracted.g = texture2D(uBgTexture, clamp(vScreenUv + offset, 0.002, 0.998)).g;
  refracted.b = texture2D(uBgTexture, clamp(vScreenUv + offset * (1.0 + disp * 0.45), 0.002, 0.998)).b;

  // Clear vs Tinted legibility adaptation (fully dual-mode: Dark Obsidian & Light Pearl)
  float lm = clamp(uLightMode, 0.0, 1.0);
  vec3 clearDark = refracted * 1.08 + vec3(0.03, 0.04, 0.07);
  vec3 tintedDark = mix(refracted * 0.42, vec3(0.03, 0.045, 0.095), 0.56);
  vec3 clearLight = mix(refracted * 1.04, vec3(0.97, 0.985, 1.0), 0.58);
  vec3 tintedLight = mix(refracted, vec3(0.985, 0.99, 1.0), 0.78);
  vec3 clearGlass = mix(clearDark, clearLight, lm);
  vec3 tintedGlass = mix(tintedDark, tintedLight, lm);
  vec3 col = mix(clearGlass, tintedGlass, clamp(uTintedMode, 0.0, 1.0));

  // Directional Fresnel edge specular responding to gyro/mouse
  vec3 lightDir = normalize(vec3(-0.4 + uTilt.x * 0.7, 0.8 - uTilt.y * 0.5, 0.75));
  float spec = pow(max(dot(normal, lightDir), 0.0), 14.0);
  float edgeHairline = smoothstep(-2.4, -0.3, d);

  col += mix(vec3(1.0), uAccentColor, 0.25) * (bevel * 0.14 + spec * 0.18 + uHover * 0.08);
  col += vec3(1.0, 0.98, 0.94) * edgeHairline * (0.28 + uTintedMode * 0.16);

  gl_FragColor = vec4(col, alpha);
}
`;
