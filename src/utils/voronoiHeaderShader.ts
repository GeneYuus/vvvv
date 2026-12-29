/**
 * Native GPU-Accelerated Polar-to-Wave Voronoi Header Animation Engine & Shared Shader Source
 *
 * 1. Default Non-Settings Pages (`uMorphProgress = 0.0`):
 *    Implements the 37-seed 12-lobe polar starburst Voronoi distance field:
 *      d_polar,i = r_i * (1.0 + 0.8 * cos(12.0 * theta_i))
 *    with single-pass analytical gradient border anti-aliasing (#281000) and the 6-swatch Terracotta palette.
 *
 * 2. Settings Page Exclusive Spec (`uMorphProgress = 1.0`, morphing over 620ms cubic-bezier(0.22, 1, 0.36, 1)):
 *    Smoothly morphs the distance metric, seed weighting (32 active seeds), cell borders, and palette into
 *    the borderless radially modulated Sinusoidal Wave-Voronoi interference field:
 *      d_voronoi,i = d_euclid,i + 45 * sin(0.25 * d_euclid,i)
 *    with density-scaled wave constants (`uAmplitudePx = 45 * density * 0.80`, `uFrequencyPerPx = 0.25 / (density * 0.80)`),
 *    the exact 6-color Glacial/Marine palette (`#1D3B5E`, `#2C5C87`, `#647C8B`, `#4E8BA7`, `#8CC0D6`, `#D5EDF9`),
 *    `#0D2137` (`30%` alpha) legibility scrim, and premultiplied vertical fade (`uFadeStart = 0.50`).
 *
 * Cross-Platform Targets:
 * 1. Android AGSL RuntimeShader (API 33+ / Build.VERSION_CODES.TIRAMISU) + static gradient fallback (API 26-32)
 *    with Modifier.graphicsLayer { compositingStrategy = CompositingStrategy.Offscreen } + BlendMode.DstIn
 * 2. Desktop Compose Multiplatform Skia RuntimeEffect (CMP 1.11.0+ requires .asComposeShader() on makeShader())
 * 3. Web / Desktop WebView2 WebGL Fragment Shader & 2D Canvas Offscreen Fallback
 */

import { evaluateCubicBezier022_1_036_1 } from './kineticCrystalSweep.ts';

export const VORONOI_NUM_SEEDS = 37;
export const WAVE_VORONOI_NUM_SEEDS = 32;
export const VORONOI_DEFAULT_FADE_START = 0.5;
export const VORONOI_SEED_BASE_SPEED = 0.025;
export const VORONOI_SEED_DRIFT_DP_PER_SEC = 20;

export const WAVE_VORONOI_BASE_AMPLITUDE_PX = 45;
export const WAVE_VORONOI_BASE_FREQUENCY_PER_PX = 0.25;
export const WAVE_VORONOI_DEFAULT_SCALE = 0.8;
export const WAVE_VORONOI_SCRIM_ALPHA = 0.3;
export const VORONOI_SETTINGS_MORPH_DURATION_MS = 620;

export interface VoronoiRgbTuple {
  r: number;
  g: number;
  b: number;
  hex: string;
}

/**
 * Confirmed Exact 6-Swatch Terracotta, Ochre & Espresso Palette (Default Non-Settings Pages)
 */
export const VORONOI_TERRACOTTA_PALETTE: readonly VoronoiRgbTuple[] = [
  { r: 155, g: 85, b: 59, hex: '#9B553B' },   // Swatch 0: Terracotta Rust
  { r: 193, g: 123, b: 74, hex: '#C17B4A' },  // Swatch 1: Warm Copper Ochre
  { r: 160, g: 143, b: 119, hex: '#A08F77' }, // Swatch 2: Muted Taupe Stone
  { r: 101, g: 80, b: 67, hex: '#655043' },   // Swatch 3: Warm Umber
  { r: 60, g: 47, b: 40, hex: '#3C2F28' },    // Swatch 4: Deep Espresso
  { r: 211, g: 190, b: 149, hex: '#D3BE95' }, // Swatch 5: Warm Parchment Sand
] as const;

/**
 * Confirmed Exact 6-Color Glacial / Marine Palette (`i mod 6`) for the Settings Page Wave-Voronoi Spec
 */
export const VORONOI_WAVE_MARINE_PALETTE: readonly VoronoiRgbTuple[] = [
  { r: 29, g: 59, b: 94, hex: '#1D3B5E' },    // Swatch 0: Deep Abyssal Navy
  { r: 44, g: 92, b: 135, hex: '#2C5C87' },   // Swatch 1: Cobalt Marine Blue
  { r: 100, g: 124, b: 139, hex: '#647C8B' }, // Swatch 2: Cool Slate Grey-Blue
  { r: 78, g: 139, b: 167, hex: '#4E8BA7' },  // Swatch 3: Cerulean Steel Blue
  { r: 140, g: 192, b: 214, hex: '#8CC0D6' }, // Swatch 4: Glacial Sky Blue
  { r: 213, g: 237, b: 249, hex: '#D5EDF9' }, // Swatch 5: Pale Frost / Ice Mist
] as const;

export const VORONOI_BORDER_COLOR: VoronoiRgbTuple = {
  r: 40,
  g: 16,
  b: 0,
  hex: '#281000',
};

export const VORONOI_WAVE_MARINE_SCRIM_COLOR: VoronoiRgbTuple = {
  r: 13,
  g: 33,
  b: 55,
  hex: '#0D2137',
};

export function computeDensityScaledWaveVoronoiParams(
  density = 1.0,
  waveScale = WAVE_VORONOI_DEFAULT_SCALE
): {
  amplitudePx: number;
  frequencyPerPx: number;
} {
  const safeDensity = Math.max(0.5, Math.min(4.5, Number(density) || 1.0));
  const safeScale = Math.max(0.25, Math.min(2.5, Number(waveScale) || WAVE_VORONOI_DEFAULT_SCALE));
  const effectiveScale = safeDensity * safeScale;
  return {
    amplitudePx: Number((WAVE_VORONOI_BASE_AMPLITUDE_PX * effectiveScale).toFixed(4)),
    frequencyPerPx: Number((WAVE_VORONOI_BASE_FREQUENCY_PER_PX / effectiveScale).toFixed(6)),
  };
}

export interface VoronoiHighDpiBufferConfig {
  cssWidthPx: number;
  cssHeightPx: number;
  devicePixelRatio: number;
  isWebGl: boolean;
  isAndroid?: boolean;
  isFullscreenBackdrop?: boolean;
}

/**
 * Computes native device-pixel-ratio (DPR) backing buffer dimensions (`targetW`, `targetH`, `activeDensity`)
 * for Voronoi header banners and fullscreen unlock canopies so high-DPI Android displays (e.g. Pixel 9 Pro XL
 * at 2.75x–3.0x DPR) render razor-sharp anti-aliased Voronoi cells and sinusoidal waves without blocky upscaling.
 */
export function computeHighDpiVoronoiBufferDimensions(
  config: VoronoiHighDpiBufferConfig
): {
  targetW: number;
  targetH: number;
  activeDensity: number;
} {
  const rawDpr = Number(config.devicePixelRatio);
  const effectiveDpr = Math.max(
    1.25,
    Math.min(3.0, Number.isFinite(rawDpr) && rawDpr > 0 ? rawDpr : config.isAndroid ? 2.5 : 2.0)
  );
  const safeCssW = Math.max(
    180,
    Math.min(3840, Math.round(Number(config.cssWidthPx) || 640))
  );
  const defaultCssH = config.isFullscreenBackdrop ? 840 : 340;
  const safeCssH = Math.max(
    120,
    Math.min(2160, Math.round(Number(config.cssHeightPx) || defaultCssH))
  );

  if (config.isWebGl) {
    const maxW = 3840;
    const maxH = config.isFullscreenBackdrop ? 2400 : 1800;
    if (config.isFullscreenBackdrop && config.isAndroid) {
      const targetW = Math.max(64, Math.min(2400, Math.round(safeCssW * effectiveDpr)));
      const targetH = Math.max(64, Math.min(2400, Math.round(safeCssH * effectiveDpr)));
      return {
        targetW,
        targetH,
        activeDensity: Number(effectiveDpr.toFixed(2)),
      };
    }
    // Uniform aspect-locked scale: targetW / targetH === safeCssW / safeCssH (zero horizontal stretching)
    const uniformScale = Math.min(effectiveDpr, maxW / safeCssW, maxH / safeCssH);
    const targetW = Math.max(64, Math.round(safeCssW * uniformScale));
    const targetH = Math.max(64, Math.round(safeCssH * uniformScale));
    return {
      targetW,
      targetH,
      activeDensity: Number(uniformScale.toFixed(2)),
    };
  }

  // Uniform aspect-locked High-DPI Canvas2D software fallback
  const canvasScale = Math.max(1.0, Math.min(1.6, effectiveDpr * 0.65));
  const uniformCanvasScale = Math.min(
    0.55 * canvasScale,
    840 / safeCssW,
    640 / safeCssH
  );
  const targetW = Math.max(64, Math.round(safeCssW * uniformCanvasScale));
  const targetH = Math.max(36, Math.round(safeCssH * uniformCanvasScale));
  return {
    targetW,
    targetH,
    activeDensity: Number(canvasScale.toFixed(2)),
  };
}

/**
 * Evaluates the 620ms cubic-bezier(0.22, 1, 0.36, 1) algorithmic morph progress (`0.0 <-> 1.0`)
 * when transitioning into or out of the Settings page.
 */
export function computeSettingsWaveMorphProgress(
  fromMorph: number,
  toMorph: number,
  elapsedMs: number,
  durationMs = VORONOI_SETTINGS_MORPH_DURATION_MS
): number {
  const safeDuration = Math.max(1, durationMs);
  const t = Math.max(0, Math.min(1, elapsedMs / safeDuration));
  const eased = evaluateCubicBezier022_1_036_1(t);
  const interpolated = fromMorph + (toMorph - fromMorph) * eased;
  return Number(Math.max(0, Math.min(1, interpolated)).toFixed(5));
}

/**
 * Reference Standalone AGSL / SkSL Shader for the Pure Settings Wave-Voronoi Spec (`WAVE_VORONOI_SETTINGS_HEADER_SKSL`).
 * Implements `d_voronoi = r + uAmplitudePx * sin(uFrequencyPerPx * r)` across 32 seeds with the 6-color Glacial/Marine palette.
 */
export const WAVE_VORONOI_SETTINGS_HEADER_SKSL = `
const int NUM_SEEDS = 32;

uniform float2 uResolution;
uniform float uAmplitudePx;
uniform float uFrequencyPerPx;
uniform float uScrimAlpha;
uniform float uFadeStart;
uniform float2 uSeeds[32];

half3 getWavePaletteColor(int idx) {
    if (idx == 0) { return half3(0.114, 0.231, 0.369); } // #1D3B5E
    if (idx == 1) { return half3(0.173, 0.361, 0.529); } // #2C5C87
    if (idx == 2) { return half3(0.392, 0.486, 0.545); } // #647C8B
    if (idx == 3) { return half3(0.306, 0.545, 0.655); } // #4E8BA7
    if (idx == 4) { return half3(0.549, 0.753, 0.839); } // #8CC0D6
    return half3(0.835, 0.929, 0.976);                 // #D5EDF9
}

half4 main(float2 fragCoord) {
    float minDist = 1e9;
    half3 bestColor = half3(0.114, 0.231, 0.369);

    for (int i = 0; i < NUM_SEEDS; ++i) {
        float r = distance(fragCoord, uSeeds[i]);
        float d = r + uAmplitudePx * sin(uFrequencyPerPx * r);

        if (d < minDist) {
            minDist = d;
            int colorId = i - (i / 6) * 6;
            bestColor = getWavePaletteColor(colorId);
        }
    }

    half3 scrimRgb = half3(0.051, 0.129, 0.216); // #0D2137 legibility tint
    half3 tintedRgb = mix(bestColor, scrimRgb, half(uScrimAlpha));

    float yNorm = clamp(fragCoord.y / max(uResolution.y, 1.0), 0.0, 1.0);
    float fadeAlpha = 1.0 - smoothstep(uFadeStart, 1.0, yNorm);
    half a = half(fadeAlpha);

    return half4(tintedRgb * a, a);
}
`.trim();

/**
 * Shared AGSL (Android API 33+) & SkSL (Desktop Skia) Unified Morphing Header Shader Source.
 * Smoothly morphs (`uMorphProgress: 0.0 -> 1.0`) from the 37-seed 12-lobe Polar-Voronoi starburst
 * into the Settings page's 32-seed borderless Sinusoidal Wave-Voronoi interference field.
 */
export const VORONOI_HEADER_SKSL = `
const int NUM_SEEDS = 37;

uniform float2 uResolution;
uniform float uDensity;
uniform float uFadeStart;
uniform float uMorphProgress;
uniform float uAmplitudePx;
uniform float uFrequencyPerPx;
uniform float uScrimAlpha;
uniform float2 uSeeds[37];

half3 getPaletteColor(int idx) {
    if (idx == 0) { return half3(0.608, 0.333, 0.231); } // #9B553B
    if (idx == 1) { return half3(0.757, 0.482, 0.290); } // #C17B4A
    if (idx == 2) { return half3(0.627, 0.561, 0.467); } // #A08F77
    if (idx == 3) { return half3(0.396, 0.314, 0.263); } // #655043
    if (idx == 4) { return half3(0.235, 0.184, 0.157); } // #3C2F28
    return half3(0.827, 0.745, 0.584);                 // #D3BE95
}

half3 getWavePaletteColor(int idx) {
    if (idx == 0) { return half3(0.114, 0.231, 0.369); } // #1D3B5E
    if (idx == 1) { return half3(0.173, 0.361, 0.529); } // #2C5C87
    if (idx == 2) { return half3(0.392, 0.486, 0.545); } // #647C8B
    if (idx == 3) { return half3(0.306, 0.545, 0.655); } // #4E8BA7
    if (idx == 4) { return half3(0.549, 0.753, 0.839); } // #8CC0D6
    return half3(0.835, 0.929, 0.976);                 // #D5EDF9
}

half4 main(float2 fragCoord) {
    float d1 = 1e9;
    float d2 = 1e9;
    float2 grad1 = float2(0.0, 0.0);
    float2 grad2 = float2(0.0, 0.0);
    half3 bestColor = half3(0.0, 0.0, 0.0);
    half3 secondColor = half3(0.0, 0.0, 0.0);
    float m = clamp(uMorphProgress, 0.0, 1.0);
    float safeDensity = max(uDensity, 1.0);
    float hubR0 = 2.5 * safeDensity;
    float hubR1 = 14.0 * safeDensity;
    float hubSpan = max(hubR1 - hubR0, 1e-4);

    for (int i = 0; i < NUM_SEEDS; ++i) {
        float2 delta = fragCoord - uSeeds[i];
        float r = max(length(delta), 0.0001);
        float theta = atan(delta.y, delta.x);

        float twelveTheta = 12.0 * theta;
        float cos12 = cos(twelveTheta);
        float sin12 = sin(twelveTheta);
        float hubT = clamp((r - hubR0) / hubSpan, 0.0, 1.0);
        float hubFade = hubT * hubT * (3.0 - 2.0 * hubT);
        float dHubFadeDr = (r > hubR0 && r < hubR1) ? (6.0 * hubT * (1.0 - hubT) / hubSpan) : 0.0;
        float w = 1.0 + 0.8 * hubFade * cos12;
        float dPolar = r * w;
        float dWave = r + uAmplitudePx * sin(uFrequencyPerPx * r);
        float seedPenalty = (i >= 32) ? (m * 4000.0) : 0.0;
        float d = mix(dPolar, dWave, m) + seedPenalty;

        float2 rHat = delta / r;
        float2 thetaHat = float2(-delta.y, delta.x) / r;
        float dPolarDr = w + r * 0.8 * dHubFadeDr * cos12;
        float2 gPolar = dPolarDr * rHat - (9.6 * hubFade) * sin12 * thetaHat;
        float2 gWave = (1.0 + uAmplitudePx * uFrequencyPerPx * cos(uFrequencyPerPx * r)) * rHat;
        float2 g = mix(gPolar, gWave, m);

        int colorId = i - (i / 6) * 6;
        half3 seedCol = mix(getPaletteColor(colorId), getWavePaletteColor(colorId), half(m));

        if (d < d1) {
            d2 = d1;
            grad2 = grad1;
            secondColor = bestColor;
            d1 = d;
            grad1 = g;
            bestColor = seedCol;
        } else if (d < d2) {
            d2 = d;
            grad2 = g;
            secondColor = seedCol;
        }
    }

    float edgeDistPx = (d2 - d1) / max(length(grad2 - grad1), mix(0.45, 1.0, m));
    float cellBlend = 0.5 + 0.5 * smoothstep(0.0, 1.15 * safeDensity, edgeDistPx);
    half3 aaCellColor = mix(secondColor, bestColor, half(cellBlend));
    float polarEdgeMask = smoothstep(0.55 * safeDensity, 1.65 * safeDensity, edgeDistPx);
    float edgeMask = mix(polarEdgeMask, 1.0, m);

    half3 borderColor = half3(0.157, 0.063, 0.000); // #281000
    half3 cellRgb = mix(borderColor, aaCellColor, half(edgeMask));
    half3 scrimRgb = half3(0.051, 0.129, 0.216);   // #0D2137
    half3 tintedRgb = mix(cellRgb, scrimRgb, half(uScrimAlpha * m));

    float yNorm = clamp(fragCoord.y / max(uResolution.y, 1.0), 0.0, 1.0);
    float rawFade = (uFadeStart >= 0.999) ? 1.0 : (1.0 - smoothstep(uFadeStart, 1.0, yNorm));
    float dither = (fract(sin(dot(fragCoord, float2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
    float fadeAlpha = clamp(rawFade + dither, 0.0, 1.0);
    half a = half(fadeAlpha);
    half3 ditheredRgb = clamp(tintedRgb + half3(dither), half3(0.0), half3(1.0));

    return half4(ditheredRgb * a, a);
}
`.trim();

/**
 * WebGL Fragment Shader (GLSL ES 1.00) with continuous 620ms algorithmic & palette morph
 * between the 37-seed Polar-Voronoi starburst (`uMorphProgress = 0.0`) and the Settings page
 * 32-seed borderless Sinusoidal Wave-Voronoi interference field (`uMorphProgress = 1.0`).
 */
export const VORONOI_HEADER_WEBGL_FRAG = `
precision highp float;

const int NUM_SEEDS = 37;

uniform vec2 uResolution;
uniform float uDensity;
uniform float uFadeStart;
uniform float uMorphProgress;
uniform float uAmplitudePx;
uniform float uFrequencyPerPx;
uniform float uScrimAlpha;
uniform vec2 uSeeds[37];

vec3 getPaletteColor(int idx) {
    if (idx == 0) { return vec3(0.608, 0.333, 0.231); }
    if (idx == 1) { return vec3(0.757, 0.482, 0.290); }
    if (idx == 2) { return vec3(0.627, 0.561, 0.467); }
    if (idx == 3) { return vec3(0.396, 0.314, 0.263); }
    if (idx == 4) { return vec3(0.235, 0.184, 0.157); }
    return vec3(0.827, 0.745, 0.584);
}

vec3 getWavePaletteColor(int idx) {
    if (idx == 0) { return vec3(0.114, 0.231, 0.369); } // #1D3B5E
    if (idx == 1) { return vec3(0.173, 0.361, 0.529); } // #2C5C87
    if (idx == 2) { return vec3(0.392, 0.486, 0.545); } // #647C8B
    if (idx == 3) { return vec3(0.306, 0.545, 0.655); } // #4E8BA7
    if (idx == 4) { return vec3(0.549, 0.753, 0.839); } // #8CC0D6
    return vec3(0.835, 0.929, 0.976);                 // #D5EDF9
}

void main() {
    vec2 fragCoord = vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y);
    float d1 = 1e9;
    float d2 = 1e9;
    vec2 grad1 = vec2(0.0, 0.0);
    vec2 grad2 = vec2(0.0, 0.0);
    vec3 bestColor = vec3(0.0, 0.0, 0.0);
    vec3 secondColor = vec3(0.0, 0.0, 0.0);
    float m = clamp(uMorphProgress, 0.0, 1.0);
    float safeDensity = max(uDensity, 1.0);
    float hubR0 = 2.5 * safeDensity;
    float hubR1 = 14.0 * safeDensity;
    float hubSpan = max(hubR1 - hubR0, 1e-4);

    for (int i = 0; i < NUM_SEEDS; ++i) {
        vec2 delta = fragCoord - uSeeds[i];
        float r = max(length(delta), 0.0001);
        float theta = atan(delta.y, delta.x);

        float twelveTheta = 12.0 * theta;
        float cos12 = cos(twelveTheta);
        float sin12 = sin(twelveTheta);
        float hubT = clamp((r - hubR0) / hubSpan, 0.0, 1.0);
        float hubFade = hubT * hubT * (3.0 - 2.0 * hubT);
        float dHubFadeDr = (r > hubR0 && r < hubR1) ? (6.0 * hubT * (1.0 - hubT) / hubSpan) : 0.0;
        float w = 1.0 + 0.8 * hubFade * cos12;
        float dPolar = r * w;
        float dWave = r + uAmplitudePx * sin(uFrequencyPerPx * r);
        float seedPenalty = (i >= 32) ? (m * 4000.0) : 0.0;
        float d = mix(dPolar, dWave, m) + seedPenalty;

        vec2 rHat = delta / r;
        vec2 thetaHat = vec2(-delta.y, delta.x) / r;
        float dPolarDr = w + r * 0.8 * dHubFadeDr * cos12;
        vec2 gPolar = dPolarDr * rHat - (9.6 * hubFade) * sin12 * thetaHat;
        vec2 gWave = (1.0 + uAmplitudePx * uFrequencyPerPx * cos(uFrequencyPerPx * r)) * rHat;
        vec2 g = mix(gPolar, gWave, m);

        int colorId = i - (i / 6) * 6;
        vec3 seedCol = mix(getPaletteColor(colorId), getWavePaletteColor(colorId), m);

        if (d < d1) {
            d2 = d1;
            grad2 = grad1;
            secondColor = bestColor;
            d1 = d;
            grad1 = g;
            bestColor = seedCol;
        } else if (d < d2) {
            d2 = d;
            grad2 = g;
            secondColor = seedCol;
        }
    }

    float edgeDistPx = (d2 - d1) / max(length(grad2 - grad1), mix(0.45, 1.0, m));
    float cellBlend = 0.5 + 0.5 * smoothstep(0.0, 1.15 * safeDensity, edgeDistPx);
    vec3 aaCellColor = mix(secondColor, bestColor, cellBlend);
    float polarEdgeMask = smoothstep(0.55 * safeDensity, 1.65 * safeDensity, edgeDistPx);
    float edgeMask = mix(polarEdgeMask, 1.0, m);

    vec3 borderColor = vec3(0.157, 0.063, 0.000);
    vec3 cellRgb = mix(borderColor, aaCellColor, edgeMask);
    vec3 scrimRgb = vec3(0.051, 0.129, 0.216); // #0D2137
    vec3 tintedRgb = mix(cellRgb, scrimRgb, uScrimAlpha * m);

    float yNorm = clamp(fragCoord.y / max(uResolution.y, 1.0), 0.0, 1.0);
    float rawFade = (uFadeStart >= 0.999) ? 1.0 : (1.0 - smoothstep(uFadeStart, 1.0, yNorm));
    float dither = (fract(sin(dot(fragCoord, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
    float fadeAlpha = clamp(rawFade + dither, 0.0, 1.0);
    vec3 ditheredRgb = clamp(tintedRgb + vec3(dither), 0.0, 1.0);

    gl_FragColor = vec4(ditheredRgb * fadeAlpha, fadeAlpha);
}
`.trim();

/**
 * Reference Desktop Skia (Compose Multiplatform 1.11.0+) Shader Bridge Snippet
 * Enforces .asComposeShader() on RuntimeShaderBuilder(effect).makeShader() and
 * CompositingStrategy.Offscreen + BlendMode.DstIn vertical dissolve.
 */
export const DESKTOP_SKIA_COMPOSE_SHADER_BRIDGE = `
// Compose Multiplatform 1.11.0+ Desktop Skia RuntimeEffect Bridge:
// import androidx.compose.ui.graphics.asComposeShader
// import androidx.compose.ui.graphics.CompositingStrategy
// import androidx.compose.ui.graphics.BlendMode
// import org.jetbrains.skia.RuntimeEffect
// import org.jetbrains.skia.RuntimeShaderBuilder
//
// val runtimeEffect = remember { RuntimeEffect.makeForShader(VORONOI_HEADER_SKSL) }
// val shaderBuilder = remember(runtimeEffect) { RuntimeShaderBuilder(runtimeEffect) }
// val waveEffect = remember { RuntimeEffect.makeForShader(WAVE_VORONOI_SETTINGS_HEADER_SKSL) }
// val brush = ShaderBrush(shaderBuilder.makeShader().asComposeShader())
`.trim();

export interface VoronoiSeedState {
  positionsNorm: Float32Array; // length 74 (x0, y0, x1, y1, ...)
  velocitiesNorm: Float32Array; // length 74 (vx0, vy0, vx1, vy1, ...)
  pixelPositions: Float32Array; // length 74
}

/**
 * Deterministic Mulberry32 PRNG seeded with 42 so seed motion is reproducible across platforms.
 */
function createDeterministicPrng(seed = 42): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createVoronoiSeedState(seed = 42): VoronoiSeedState {
  const rand = createDeterministicPrng(seed);
  const positionsNorm = new Float32Array(VORONOI_NUM_SEEDS * 2);
  const velocitiesNorm = new Float32Array(VORONOI_NUM_SEEDS * 2);
  const pixelPositions = new Float32Array(VORONOI_NUM_SEEDS * 2);

  for (let i = 0; i < VORONOI_NUM_SEEDS; i++) {
    const idx = i * 2;
    positionsNorm[idx] = 0.04 + rand() * 0.92;
    positionsNorm[idx + 1] = 0.06 + rand() * 0.88;
    const angle = rand() * Math.PI * 2;
    const speed = VORONOI_SEED_BASE_SPEED * (0.65 + rand() * 0.7);
    velocitiesNorm[idx] = Math.cos(angle) * speed;
    velocitiesNorm[idx + 1] = Math.sin(angle) * speed;
  }

  return {
    positionsNorm,
    velocitiesNorm,
    pixelPositions,
  };
}

export function stepVoronoiSeedState(
  state: VoronoiSeedState,
  dtSeconds: number,
  widthPx: number,
  heightPx: number
): Float32Array {
  const safeDt = Math.max(0, Math.min(dtSeconds, 0.05));
  const w = Math.max(1, widthPx);
  const h = Math.max(1, heightPx);
  // Normalize horizontal velocity by aspect ratio on wide headers so horizontal and vertical
  // drift have equal physical speed (~20 dp/sec) on both portrait phones and wide Desktop panes
  const aspectNormX = Math.min(1, Math.max(0.18, (h * 3.2) / w));
  const pos = state.positionsNorm;
  const vel = state.velocitiesNorm;
  const pix = state.pixelPositions;

  for (let i = 0; i < VORONOI_NUM_SEEDS; i++) {
    const idx = i * 2;
    let nx = pos[idx] + vel[idx] * aspectNormX * safeDt;
    let ny = pos[idx + 1] + vel[idx + 1] * safeDt;

    if (nx < 0.02) {
      nx = 0.02 + (0.02 - nx);
      vel[idx] = Math.abs(vel[idx]);
    } else if (nx > 0.98) {
      nx = 0.98 - (nx - 0.98);
      vel[idx] = -Math.abs(vel[idx]);
    }

    if (ny < 0.02) {
      ny = 0.02 + (0.02 - ny);
      vel[idx + 1] = Math.abs(vel[idx + 1]);
    } else if (ny > 0.98) {
      ny = 0.98 - (ny - 0.98);
      vel[idx + 1] = -Math.abs(vel[idx + 1]);
    }

    pos[idx] = nx;
    pos[idx + 1] = ny;
    pix[idx] = nx * w;
    pix[idx + 1] = ny * h;
  }

  return pix;
}

function smoothstepScalar(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(edge1 - edge0, 1e-6)));
  return t * t * (3 - 2 * t);
}

/**
 * Pure TypeScript reference & 2D Canvas evaluator for the Polar-to-Wave Voronoi distance field,
 * supporting continuous algorithmic morphing (`morphProgress: 0.0 .. 1.0`) between the 37-seed
 * 12-lobe Polar-Voronoi starburst (`0.0`) and the Settings page 32-seed borderless Sinusoidal
 * Wave-Voronoi interference field (`1.0`).
 */
export function evaluatePolarVoronoiPixel(
  fragX: number,
  fragY: number,
  widthPx: number,
  heightPx: number,
  density: number,
  fadeStartFraction: number,
  pixelSeeds: Float32Array,
  morphProgress = 0
): {
  r: number;
  g: number;
  b: number;
  alpha: number;
  edgeDistPx: number;
  edgeMask: number;
  winningColorIndex: number;
  morphProgress: number;
} {
  const m = Math.max(0, Math.min(1, Number(morphProgress) || 0));
  const { amplitudePx, frequencyPerPx } = computeDensityScaledWaveVoronoiParams(
    density,
    WAVE_VORONOI_DEFAULT_SCALE
  );

  let d1 = 1e9;
  let d2 = 1e9;
  let grad1X = 0;
  let grad1Y = 0;
  let grad2X = 0;
  let grad2Y = 0;
  let winningColorIndex = 0;
  let secondColorIndex = 0;

  const safeDen = Math.max(density, 1.0);
  const hubR0 = 2.5 * safeDen;
  const hubR1 = 14.0 * safeDen;
  const hubSpan = Math.max(hubR1 - hubR0, 1e-4);

  for (let i = 0; i < VORONOI_NUM_SEEDS; i++) {
    const idx = i * 2;
    const dx = fragX - pixelSeeds[idx];
    const dy = fragY - pixelSeeds[idx + 1];
    const r = Math.max(Math.hypot(dx, dy), 0.0001);
    const theta = Math.atan2(dy, dx);

    const twelveTheta = 12.0 * theta;
    const cos12 = Math.cos(twelveTheta);
    const sin12 = Math.sin(twelveTheta);
    const hubT = Math.max(0, Math.min(1, (r - hubR0) / hubSpan));
    const hubFade = hubT * hubT * (3.0 - 2.0 * hubT);
    const dHubFadeDr = r > hubR0 && r < hubR1 ? (6.0 * hubT * (1.0 - hubT)) / hubSpan : 0.0;
    const w = 1.0 + 0.8 * hubFade * cos12;
    const dPolar = r * w;
    const dWave = r + amplitudePx * Math.sin(frequencyPerPx * r);
    const seedPenalty = i >= WAVE_VORONOI_NUM_SEEDS ? m * 4000.0 : 0.0;
    const d = dPolar * (1 - m) + dWave * m + seedPenalty;

    const rHatX = dx / r;
    const rHatY = dy / r;
    const thetaHatX = -dy / r;
    const thetaHatY = dx / r;
    const dPolarDr = w + r * 0.8 * dHubFadeDr * cos12;
    const sin12Term = 9.6 * hubFade * sin12;
    const gPolarX = dPolarDr * rHatX - sin12Term * thetaHatX;
    const gPolarY = dPolarDr * rHatY - sin12Term * thetaHatY;
    const waveSlope = 1.0 + amplitudePx * frequencyPerPx * Math.cos(frequencyPerPx * r);
    const gWaveX = waveSlope * rHatX;
    const gWaveY = waveSlope * rHatY;
    const gx = gPolarX * (1 - m) + gWaveX * m;
    const gy = gPolarY * (1 - m) + gWaveY * m;

    if (d < d1) {
      d2 = d1;
      grad2X = grad1X;
      grad2Y = grad1Y;
      secondColorIndex = winningColorIndex;
      d1 = d;
      grad1X = gx;
      grad1Y = gy;
      winningColorIndex = i % 6;
    } else if (d < d2) {
      d2 = d;
      grad2X = gx;
      grad2Y = gy;
      secondColorIndex = i % 6;
    }
  }

  const gradDiffMin = 0.45 + 0.55 * m;
  const gradDiffLen = Math.max(Math.hypot(grad2X - grad1X, grad2Y - grad1Y), gradDiffMin);
  const edgeDistPx = (d2 - d1) / gradDiffLen;
  const cellBlend = 0.5 + 0.5 * smoothstepScalar(0, 1.15 * safeDen, edgeDistPx);
  const polarEdgeMask = smoothstepScalar(0.55 * safeDen, 1.65 * safeDen, edgeDistPx);
  const edgeMask = polarEdgeMask * (1 - m) + 1.0 * m;

  const terraSwatch1 =
    VORONOI_TERRACOTTA_PALETTE[winningColorIndex] || VORONOI_TERRACOTTA_PALETTE[0];
  const waveSwatch1 =
    VORONOI_WAVE_MARINE_PALETTE[winningColorIndex] || VORONOI_WAVE_MARINE_PALETTE[0];
  const terraSwatch2 =
    VORONOI_TERRACOTTA_PALETTE[secondColorIndex] || VORONOI_TERRACOTTA_PALETTE[0];
  const waveSwatch2 =
    VORONOI_WAVE_MARINE_PALETTE[secondColorIndex] || VORONOI_WAVE_MARINE_PALETTE[0];

  const sw1R = terraSwatch1.r * (1 - m) + waveSwatch1.r * m;
  const sw1G = terraSwatch1.g * (1 - m) + waveSwatch1.g * m;
  const sw1B = terraSwatch1.b * (1 - m) + waveSwatch1.b * m;
  const sw2R = terraSwatch2.r * (1 - m) + waveSwatch2.r * m;
  const sw2G = terraSwatch2.g * (1 - m) + waveSwatch2.g * m;
  const sw2B = terraSwatch2.b * (1 - m) + waveSwatch2.b * m;

  const swatchR = sw2R + (sw1R - sw2R) * cellBlend;
  const swatchG = sw2G + (sw1G - sw2G) * cellBlend;
  const swatchB = sw2B + (sw1B - sw2B) * cellBlend;

  const cellR = VORONOI_BORDER_COLOR.r + (swatchR - VORONOI_BORDER_COLOR.r) * edgeMask;
  const cellG = VORONOI_BORDER_COLOR.g + (swatchG - VORONOI_BORDER_COLOR.g) * edgeMask;
  const cellB = VORONOI_BORDER_COLOR.b + (swatchB - VORONOI_BORDER_COLOR.b) * edgeMask;

  const scrimMix = WAVE_VORONOI_SCRIM_ALPHA * m;
  const tintedR = cellR * (1 - scrimMix) + VORONOI_WAVE_MARINE_SCRIM_COLOR.r * scrimMix;
  const tintedG = cellG * (1 - scrimMix) + VORONOI_WAVE_MARINE_SCRIM_COLOR.g * scrimMix;
  const tintedB = cellB * (1 - scrimMix) + VORONOI_WAVE_MARINE_SCRIM_COLOR.b * scrimMix;

  const yNorm = Math.max(0, Math.min(1, fragY / Math.max(heightPx, 1)));
  const fadeAlpha = 1.0 - smoothstepScalar(fadeStartFraction, 1.0, yNorm);

  return {
    r: Math.round(tintedR),
    g: Math.round(tintedG),
    b: Math.round(tintedB),
    alpha: fadeAlpha,
    edgeDistPx,
    edgeMask,
    winningColorIndex,
    morphProgress: m,
  };
}
