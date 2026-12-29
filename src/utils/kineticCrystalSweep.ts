/**
 * Pure Silhouette Fade-Shade-In Transition Engine & Shared VSync Animation Scheduler
 *
 * Replaces travelling perimeter border-trace highlights, corner blooms, and moving sheen sweeps
 * with a clean, understated Silhouette Fade-Shade-In transition (620ms, within 550ms–750ms,
 * cubic-bezier(0.22, 1, 0.36, 1)).
 *
 * - Plays strictly when entering a top-level navigation page (Stash, Catalog, Margins, Buyers,
 *   Payments, Archive, or Settings).
 * - Each card's full silhouette smoothly materializes out of the #030806 obsidian canvas—gently
 *   fading in its opacity while shading in its deep emerald-obsidian surface tone (#030806 ->
 *   resting translucent emerald glass shade) and its static, razor-sharp, laser-thin 3° crystal
 *   hairline border (0.65px solid #A9F2D5 / #E6FFF5) in one unified, effortless motion.
 * - Zero perimeter border-trace <canvas> overlays are injected or stroked onto cards, eliminating
 *   compositor overdraw and scrolling/input lag across Android APK, Windows Desktop EXE, and Web.
 */

export const LOCAL_TARGET_SELECTOR = [
  '.angular-collapsible-surface',
  '.volumetric-glass-card-emerald',
  '.volumetric-glass-card-amber',
  '.volumetric-liquid-glass-chamber',
  '.volumetric-liquid-glass-chamber-amber',
  '.fluent-mica-surface',
  '.m3-tonal-surface',
  '.faceted-card-chamfer',
  '.faceted-modal-surface',
  '.faceted-chamber-chamfer',
  '.tg-card-spring',
  '[data-silhouette-target="true"]',
  '[data-login-trace-target="true"]',
].join(', ');

/**
 * Pure Silhouette Fade-Shade-In Duration Constants (550ms–750ms window, locked at 620ms)
 */
export const SILHOUETTE_FADE_SHADE_MIN_DURATION_MS = 550;
export const SILHOUETTE_FADE_SHADE_MAX_DURATION_MS = 750;
export const SILHOUETTE_FADE_SHADE_DURATION_MS = 620;

// Preserved legacy symbol exports for compatibility across tests and callers
export const KINETIC_SWEEP_DURATION_MS = SILHOUETTE_FADE_SHADE_DURATION_MS;
export const ANDROID_KINETIC_SWEEP_DURATION_MS = SILHOUETTE_FADE_SHADE_DURATION_MS;
export const KINETIC_SWEEP_MIN_DURATION_MS = SILHOUETTE_FADE_SHADE_MIN_DURATION_MS;
export const KINETIC_SWEEP_MAX_DURATION_MS = SILHOUETTE_FADE_SHADE_MAX_DURATION_MS;
export const POST_LAYOUT_SETTLE_DELAY_MS = 16;

// Travelling border-trace ratios and peak alphas are zeroed out (border trace completely removed)
export const CONTINUOUS_RIBBON_RATIO = 0;
export const SPECULAR_CORE_RATIO = 0;
export const DIAGONAL_REFRACTIVE_VEIL_PEAK_ALPHA = 0;
export const CORNER_BLOOM_PEAK_ALPHA = 0;
export const CORNER_BLOOM_ARC_RADIUS_NORM = 0;
export const MAX_CLAMPED_FRAME_DELTA_MS = 33.333;
export const MAX_FRAME_DELTA_MS = MAX_CLAMPED_FRAME_DELTA_MS;
export const EDGE_SUBDIVISIONS = 64;
export const CORNER_QUAD_STEPS = 16;

export function clampMonotonicDeltaMs(nowMs: number, prevMs: number): number {
  const rawDelta = nowMs - prevMs;
  if (!Number.isFinite(rawDelta) || rawDelta <= 0) return 0;
  return Math.min(MAX_FRAME_DELTA_MS, rawDelta);
}

export interface RefreshFrameBudgetSpec {
  refreshRateHz: 60 | 90 | 120 | 144;
  frameBudgetMs: number;
  totalFramesForSweep: number;
}

/**
 * Maps display refresh rates (60Hz, 90Hz, 120Hz, 144Hz) to their exact hardware VSync
 * frame budget in milliseconds and total frame count for the transition window.
 */
export function resolveTargetRefreshFrameBudgetMs(
  detectedRefreshRateHz?: number,
  durationMs: number = SILHOUETTE_FADE_SHADE_DURATION_MS
): RefreshFrameBudgetSpec {
  const rawHz =
    typeof detectedRefreshRateHz === 'number' && Number.isFinite(detectedRefreshRateHz)
      ? detectedRefreshRateHz
      : 60;
  const refreshRateHz: 60 | 90 | 120 | 144 =
    rawHz >= 132 ? 144 : rawHz >= 105 ? 120 : rawHz >= 75 ? 90 : 60;
  const frameBudgetMs = Number((1000 / refreshRateHz).toFixed(4));
  const clampedDuration = Math.max(
    SILHOUETTE_FADE_SHADE_MIN_DURATION_MS,
    Math.min(SILHOUETTE_FADE_SHADE_MAX_DURATION_MS, durationMs)
  );
  const totalFramesForSweep = Math.max(
    1,
    Math.round(clampedDuration / (1000 / refreshRateHz))
  );
  return {
    refreshRateHz,
    frameBudgetMs,
    totalFramesForSweep,
  };
}

/**
 * Evaluates cubic-bezier(0.22, 1.0, 0.36, 1.0) at normalized time `x` in [0, 1]
 * using Newton-Raphson root finding on the parametric X(t) curve.
 */
export function evaluateCubicBezier022_1_036_1(x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;

  const x1 = 0.22;
  const y1 = 1.0;
  const x2 = 0.36;
  const y2 = 1.0;

  const sampleCurveX = (t: number): number => {
    const inv = 1 - t;
    return (
      3 * inv * inv * t * x1 +
      3 * inv * t * t * x2 +
      t * t * t
    );
  };

  const sampleCurveDerivativeX = (t: number): number => {
    const inv = 1 - t;
    return (
      3 * inv * inv * x1 +
      6 * inv * t * (x2 - x1) +
      3 * t * t * (1 - x2)
    );
  };

  const sampleCurveY = (t: number): number => {
    const inv = 1 - t;
    return (
      3 * inv * inv * t * y1 +
      3 * inv * t * t * y2 +
      t * t * t
    );
  };

  let t = x;
  for (let i = 0; i < 6; i++) {
    const currentX = sampleCurveX(t) - x;
    if (Math.abs(currentX) < 1e-6) break;
    const derivative = sampleCurveDerivativeX(t);
    if (Math.abs(derivative) < 1e-6) break;
    t -= currentX / derivative;
    if (t < 0) t = 0;
    if (t > 1) t = 1;
  }

  return Math.max(0, Math.min(1, sampleCurveY(t)));
}

export const evaluateCubicBezier016_1_030_1 = evaluateCubicBezier022_1_036_1;

/**
 * Smooth alpha envelope helper (emerges over [0, 0.15], cruises over [0.15, 0.72], dissolves over [0.72, 1.00]).
 */
export function evaluateKineticSweepAlphaEnvelope(progress: number): number {
  if (!Number.isFinite(progress) || progress <= 0 || progress >= 0.9995) {
    return 0;
  }
  if (progress < 0.15) {
    const u = progress / 0.15;
    return 0.5 - 0.5 * Math.cos(Math.PI * u);
  }
  if (progress <= 0.72) {
    return 1;
  }
  const v = (progress - 0.72) / 0.28;
  return 0.5 + 0.5 * Math.cos(Math.PI * Math.min(1, v));
}

/**
 * C2-continuous liquid glide evaluator for normalized time `t` in [0, 1].
 */
export function evaluateSmoothLiquidGlide(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const cosineEase = 0.5 - 0.5 * Math.cos(Math.PI * t);
  return 0.22 * t + 0.78 * cosineEase;
}

/**
 * Continuous sub-pixel progress evaluator.
 */
export function evaluateContinuousSubpixelSweepProgress(
  elapsedMs: number,
  durationMs: number = SILHOUETTE_FADE_SHADE_DURATION_MS
): number {
  const safeDuration = Math.max(1, durationMs);
  const linearT = Math.max(0, Math.min(1, elapsedMs / safeDuration));
  return evaluateSmoothLiquidGlide(linearT);
}

export interface SilhouetteFadeShadeState {
  /** Normalized eased progress in [0, 1] */
  progress: number;
  /** Card silhouette opacity materializing from 0 -> 1 */
  opacity: number;
  /** Surface shade interpolation from #030806 (0) -> resting emerald-obsidian glass shade (1) */
  shadeMix: number;
  /** Static 3° crystal hairline border alpha from 0.04 -> 0.24 */
  hairlineAlpha: number;
}

/**
 * Pure evaluator for the 620ms (550ms–750ms) Silhouette Fade-Shade-In transition.
 * Materializes each card's full silhouette out of the #030806 obsidian canvas:
 * - Fades opacity smoothly from 0 -> 1
 * - Shades surface tone from #030806 -> resting translucent emerald-obsidian shade
 * - Shades the static 0.65px 3° crystal hairline border from 0.04 -> 0.24 resting luminance
 */
export function evaluateSilhouetteFadeShadeProgress(
  elapsedMs: number,
  durationMs: number = SILHOUETTE_FADE_SHADE_DURATION_MS
): SilhouetteFadeShadeState {
  const clampedDuration = Math.max(
    SILHOUETTE_FADE_SHADE_MIN_DURATION_MS,
    Math.min(SILHOUETTE_FADE_SHADE_MAX_DURATION_MS, durationMs)
  );
  const linearT = Math.max(0, Math.min(1, elapsedMs / clampedDuration));
  const eased = evaluateCubicBezier022_1_036_1(linearT);
  const opacity = Number(eased.toFixed(4));
  const shadeMix = Number(eased.toFixed(4));
  const hairlineAlpha = Number((0.04 + 0.20 * eased).toFixed(4));
  return {
    progress: opacity,
    opacity,
    shadeMix,
    hairlineAlpha,
  };
}

// Legacy compatibility stubs (border trace and corner bloom are disabled: always return 0)
export const FEATHER_SLICE_COUNT = 28;
export const CONTINUOUS_SUBPIXEL_WAKE_SLICES = 28;
export const FEATHER_SLICE_COLORS: readonly string[] = Array.from(
  { length: FEATHER_SLICE_COUNT },
  () => 'rgba(169,242,213,0)'
);
export const FEATHER_SLICE_ALPHAS: readonly number[] = Array.from(
  { length: FEATHER_SLICE_COUNT },
  () => 0
);

export function evaluateCornerBloomIntensity(
  _headNormPos: number,
  _cornerNormPos: number
): number {
  return 0;
}

export interface DiagonalVeilBandSpec {
  centerNorm: number;
  bandHalfWidthNorm: number;
  veilAlpha: number;
}

export function evaluateDiagonalRefractiveVeilBand(
  phase: number,
  _envelopeAlpha: number
): DiagonalVeilBandSpec {
  return {
    centerNorm: Math.max(0, Math.min(1, phase)),
    bandHalfWidthNorm: 0,
    veilAlpha: 0,
  };
}

export interface CrystalCantSpec {
  cantPx: number;
  filletPx: number;
}

/**
 * Computes pure 3° crystal corner radius geometry with strictly zero beveling and zero chamfering.
 */
export function computeCrystalCantAndFillet(
  width: number,
  height: number,
  style?: CSSStyleDeclaration | null
): CrystalCantSpec {
  const minDim = Math.max(8, Math.min(width, height));
  const parsedRadius = style ? parseFloat(style.borderTopLeftRadius || '3') : 3;
  const safeRadius = Number.isFinite(parsedRadius) && parsedRadius > 0 ? parsedRadius : 3;
  const cantPx = Math.min(3, Math.max(1.5, Math.min(safeRadius, minDim * 0.12)));
  return { cantPx, filletPx: 1.5 };
}

export interface PrecomputedTargetContour {
  hostElement: HTMLElement;
  localWidth: number;
  localHeight: number;
  cantPx: number;
  filletPx: number;
}

export interface PrecomputedKineticSweepCache {
  entries: PrecomputedTargetContour[];
  durationMs: number;
}

export interface BuildSweepCacheOptions {
  maxTargets?: number;
  durationMs?: number;
}

/**
 * Queries top-level page cards and applies the clean 620ms Silhouette Fade-Shade-In class
 * (`qvault-card-silhouette-fade-shade`) without attaching any <canvas> border-trace elements.
 */
export function buildPrecomputedKineticSweepCache(
  options?: BuildSweepCacheOptions
): PrecomputedKineticSweepCache {
  if (typeof document === 'undefined') {
    return { entries: [], durationMs: SILHOUETTE_FADE_SHADE_DURATION_MS };
  }

  // Ensure any stale legacy border-trace canvas elements are removed from the DOM
  const legacyCanvases = document.querySelectorAll('canvas[data-local-perimeter-trace="true"]');
  for (let i = 0; i < legacyCanvases.length; i++) {
    legacyCanvases[i].parentElement?.removeChild(legacyCanvases[i]);
  }

  const maxTargets = options?.maxTargets ?? 24;
  const durationMs = Math.max(
    SILHOUETTE_FADE_SHADE_MIN_DURATION_MS,
    Math.min(
      SILHOUETTE_FADE_SHADE_MAX_DURATION_MS,
      options?.durationMs ?? SILHOUETTE_FADE_SHADE_DURATION_MS
    )
  );

  const stage = document.querySelector('[data-testid="workspace-page-transition-stage"]');
  if (stage && stage.getAttribute('data-nested-return') === 'true') {
    return { entries: [], durationMs };
  }

  const rawNodes = document.querySelectorAll(LOCAL_TARGET_SELECTOR);
  const entries: PrecomputedTargetContour[] = [];

  for (let i = 0; i < rawNodes.length && entries.length < maxTargets; i++) {
    const el = rawNodes[i] as HTMLElement;
    if (!el || el.getAttribute('data-no-perimeter-trace') === 'true') continue;
    el.classList.add('qvault-card-silhouette-fade-shade');
    entries.push({
      hostElement: el,
      localWidth: 0,
      localHeight: 0,
      cantPx: 3,
      filletPx: 1.5,
    });
  }

  return { entries, durationMs };
}

/**
 * Updates the Silhouette Fade-Shade-In progress CSS custom properties if needed;
 * draws zero border-trace strokes and allocates zero canvas contexts.
 */
export function renderKineticSweepFrameZeroAlloc(
  cache: PrecomputedKineticSweepCache,
  elapsedMs: number
): void {
  if (!cache || cache.entries.length === 0) return;
  const state = evaluateSilhouetteFadeShadeProgress(elapsedMs, cache.durationMs);
  if (state.progress >= 1) {
    for (let i = 0; i < cache.entries.length; i++) {
      cache.entries[i].hostElement.classList.remove('qvault-card-silhouette-fade-shade');
    }
  }
}

export function clearPrecomputedKineticSweepCache(
  cache: PrecomputedKineticSweepCache | null
): void {
  if (!cache) return;
  for (let i = 0; i < cache.entries.length; i++) {
    cache.entries[i].hostElement.classList.remove('qvault-card-silhouette-fade-shade');
  }
}

export function detachPrecomputedKineticSweepCache(
  cache: PrecomputedKineticSweepCache | null
): void {
  if (!cache) return;
  for (let i = 0; i < cache.entries.length; i++) {
    cache.entries[i].hostElement.classList.remove('qvault-card-silhouette-fade-shade');
  }
  cache.entries.length = 0;
}

// ============================================================================
// Unified HxTicker VSync Animation Scheduler & HxLagless Engine Integration
// ============================================================================
import {
  HxTicker,
  damp,
  detectHxCapabilities,
  HxScrollScrubber,
  HxWebGL2Surface,
  FRACTAL_GLASS_FRAG,
  OPAL_AURORA_FLOW_FRAG,
  BAYER_DITHER_WIPE_FRAG,
  evaluateBayer8x8DitherThreshold,
  HxFluidDotsEngine,
  segmentIntersectsRect,
  runWidthLockedScramble,
  animateCounterScaleX,
} from '../lib/hx-lagless-pwa-engine.ts';

export {
  HxTicker,
  damp,
  detectHxCapabilities,
  HxScrollScrubber,
  HxWebGL2Surface,
  FRACTAL_GLASS_FRAG,
  OPAL_AURORA_FLOW_FRAG,
  BAYER_DITHER_WIPE_FRAG,
  evaluateBayer8x8DitherThreshold,
  HxFluidDotsEngine,
  segmentIntersectsRect,
  runWidthLockedScramble,
  animateCounterScaleX,
};

type MatrixTickCallback = (now: number) => boolean;

const activeMatrixCallbacks = new Set<MatrixTickCallback>();
let sharedMatrixUnsub: (() => void) | null = null;

function stepSharedMatrixScheduler(timeSec: number): void {
  if (activeMatrixCallbacks.size === 0) {
    if (sharedMatrixUnsub) {
      sharedMatrixUnsub();
      sharedMatrixUnsub = null;
    }
    return;
  }

  const nowMs = timeSec * 1000;
  const callbacks = Array.from(activeMatrixCallbacks);
  for (let i = 0; i < callbacks.length; i++) {
    const keepRunning = callbacks[i](nowMs);
    if (!keepRunning) {
      activeMatrixCallbacks.delete(callbacks[i]);
    }
  }

  if (activeMatrixCallbacks.size === 0 && sharedMatrixUnsub) {
    sharedMatrixUnsub();
    sharedMatrixUnsub = null;
  }
}

export function registerSharedMatrixAnimation(cb: MatrixTickCallback): () => void {
  activeMatrixCallbacks.add(cb);
  if (sharedMatrixUnsub === null && typeof window !== 'undefined') {
    sharedMatrixUnsub = HxTicker.add(stepSharedMatrixScheduler, 10);
  }
  return () => {
    activeMatrixCallbacks.delete(cb);
    if (activeMatrixCallbacks.size === 0 && sharedMatrixUnsub !== null) {
      sharedMatrixUnsub();
      sharedMatrixUnsub = null;
    }
  };
}

