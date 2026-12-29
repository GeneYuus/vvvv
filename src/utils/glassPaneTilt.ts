import { useEffect } from 'react';
import { HxTicker, HxScrollScrubber } from '../lib/hx-lagless-pwa-engine.ts';

let lastInMemoryScrollTsMs = 0;

/**
 * Zero-DOM-churn scroll timestamp reader used by MatrixNumber and scroll-sensitive
 * effects so high-frequency Android touch scrolls never invalidate documentElement styles.
 */
export function getLastScrollTimestampMs(): number {
  return lastInMemoryScrollTsMs;
}

export function markScrollActivityTimestamp(): number {
  const now = Date.now();
  lastInMemoryScrollTsMs = now;
  return now;
}

const CARD_SELECTOR =
  '[data-glass-tilt], .glass-pane-3d, .tg-card-spring, .fluent-mica-surface, .m3-tonal-surface, .volumetric-liquid-glass-chamber, .volumetric-liquid-glass-chamber-amber, .volumetric-glass-card-emerald, .volumetric-glass-card-amber, .qvault-frosted-strain-hierarchy-card, .qvault-nested-3d-glass-card';

const INPUT_INTERACTIVE_EXCLUSION_SELECTOR =
  'input, textarea, select, [contenteditable="true"], [data-no-glass-tilt="true"], [data-login-portal-root="true"], [data-testid="context-aware-search-bar"]';

/**
 * Resolves the full ancestor chain of interactive 3D glass cards from outermost
 * container card down to the innermost nested card (`[outerCard, ..., innerCard]`).
 * Keeping the entire chain active prevents the parent card's 3D animation from
 * stopping when touching/hovering nested cards and replaying in the gaps between them.
 */
export function resolveInteractiveCardChain(target: Element | null): HTMLElement[] {
  if (!target || typeof target.closest !== 'function') return [];
  const chain: HTMLElement[] = [];
  let cursor: Element | null = target.closest(CARD_SELECTOR);
  while (cursor) {
    const rawCard = cursor as HTMLElement;
    const validCard =
      rawCard &&
      !rawCard.hasAttribute('data-login-portal-root') &&
      !rawCard.classList.contains('faceted-modal-surface') &&
      rawCard.getAttribute('role') !== 'dialog'
        ? rawCard
        : null;
    if (validCard) {
      chain.unshift(validCard);
    }
    const parent = rawCard.parentElement;
    cursor =
      parent && typeof parent.closest === 'function'
        ? parent.closest(CARD_SELECTOR)
        : null;
  }
  return chain;
}

export const MAX_CURSOR_CARD_TILT_DEG = 0.8;
export const AMBIENT_3D_CYCLE_DURATION_MS = 7200;
export const AMBIENT_3D_MAX_RX_DEG = 0.55;
export const AMBIENT_3D_MAX_RY_DEG = 0.45;

export interface CursorCardTiltResult {
  rotateXDeg: number;
  rotateYDeg: number;
  glassXPct: number;
  glassYPct: number;
}

/**
 * Pure autonomous 3D poise & specular drift calculator for Android / touch displays
 * where no mouse cursor is present and touch-and-hold does not occur.
 * Produces a smooth, continuous harmonic 3D articulation (`±0.55°` rotateX, `±0.45°` rotateY)
 * over a `7200ms` period with per-card phase staggering.
 */
export function computeAmbient3dCardMotion(
  elapsedMs: number,
  cardIndex: number = 0
): CursorCardTiltResult {
  const safeElapsed = Number.isFinite(elapsedMs) && elapsedMs >= 0 ? elapsedMs : 0;
  const phaseOffset = (cardIndex % 4) * (Math.PI * 0.45);
  const angle = (safeElapsed / AMBIENT_3D_CYCLE_DURATION_MS) * Math.PI * 2 + phaseOffset;

  const sinA = Math.sin(angle);
  const cosA = Math.cos(angle);

  const rotateXDeg = Math.round(sinA * AMBIENT_3D_MAX_RX_DEG * 1000) / 1000;
  const rotateYDeg = Math.round(cosA * AMBIENT_3D_MAX_RY_DEG * 1000) / 1000;
  const glassXPct = Math.round((50 + cosA * 18) * 10) / 10;
  const glassYPct = Math.round((22 + sinA * 12) * 10) / 10;

  return {
    rotateXDeg: Object.is(rotateXDeg, -0) ? 0 : rotateXDeg,
    rotateYDeg: Object.is(rotateYDeg, -0) ? 0 : rotateYDeg,
    glassXPct,
    glassYPct,
  };
}

export interface VolumetricLiquidGlassRefractionState {
  rotateXDeg: number;
  rotateYDeg: number;
  refractOffsetXPx: number;
  refractOffsetYPx: number;
  specularCrestAngleDeg: number;
  cyanDispersionAlpha: number;
  specularRimLuminance: number;
}

/**
 * Computes continuous sub-pixel 3D volumetric refraction and specular edge luminance
 * (#22D3EE internal cyan-emerald dispersion + #E6FFF5 -> #A9F2D5 specular edge luminance)
 * for Android and Desktop 3D liquid glass chambers and the 3D sigil emblem.
 * Runs strictly on continuous floating-point harmonic interpolation with zero stepped stops.
 */
export function computeVolumetricLiquidGlassRefraction(
  elapsedMs: number,
  cardIndex: number = 0
): VolumetricLiquidGlassRefractionState {
  const poise = computeAmbient3dCardMotion(elapsedMs, cardIndex);
  const safeElapsed = Number.isFinite(elapsedMs) && elapsedMs >= 0 ? elapsedMs : 0;
  const phase = (safeElapsed / AMBIENT_3D_CYCLE_DURATION_MS) * Math.PI * 2 + (cardIndex % 4) * (Math.PI * 0.45);
  const sinP = Math.sin(phase);
  const cosP = Math.cos(phase);

  const refractOffsetXPx = Math.round(cosP * 2.4 * 1000) / 1000;
  const refractOffsetYPx = Math.round(sinP * 1.8 * 1000) / 1000;
  const specularCrestAngleDeg = Math.round((132 + sinP * 18) * 100) / 100;
  const cyanDispersionAlpha = Math.round((0.22 + 0.08 * (0.5 + 0.5 * cosP)) * 1000) / 1000;
  const specularRimLuminance = Math.round((0.86 + 0.12 * (0.5 + 0.5 * sinP)) * 1000) / 1000;

  return {
    rotateXDeg: poise.rotateXDeg,
    rotateYDeg: poise.rotateYDeg,
    refractOffsetXPx: Object.is(refractOffsetXPx, -0) ? 0 : refractOffsetXPx,
    refractOffsetYPx: Object.is(refractOffsetYPx, -0) ? 0 : refractOffsetYPx,
    specularCrestAngleDeg,
    cyanDispersionAlpha,
    specularRimLuminance,
  };
}

export type PageLiquidGlassSignatureId =
  | 'stash'
  | 'products'
  | 'margins'
  | 'customers'
  | 'payments'
  | 'archive'
  | 'settings';

export const EDGE_HAIRLINE_PX = 0.65;
export const EDGE_ABERRATION_RIM_PX = 2.6;
export const DRAMATIC_ABERRATION_MIN_PX = 2.4;
export const DRAMATIC_ABERRATION_MAX_PX = 3.2;
export const LENS_RESTING_MAGNIFICATION_SCALE = 1.09;
export const TAB_ACTIVE_FROST_OPACITY = 0.88;
export const TAB_INACTIVE_FROST_OPACITY = 0.54;
export const ICON_SHADE_IN_DURATION_MS = 350;
export const LENS_GPU_BASE_WIDTH_PX = 100;

export interface PageLiquidGlassSignature {
  id: PageLiquidGlassSignatureId;
  label: string;
  refractiveTintCss: string;
  specularEdgeColor: string;
  dispersionFringePrimary: string;
  dispersionFringeSecondary: string;
  dispersionFringeTertiary: string;
  causticAngleDeg: number;
  aberrationSpreadPx: number;
}

export const PAGE_LIQUID_GLASS_SIGNATURES: Record<
  PageLiquidGlassSignatureId,
  PageLiquidGlassSignature
> = {
  stash: {
    id: 'stash',
    label: 'Stash Sovereign Emerald',
    refractiveTintCss:
      'radial-gradient(125% 145% at 50% 0%, rgba(16, 185, 129, 0.34) 0%, rgba(34, 211, 238, 0.20) 44%, rgba(169, 242, 213, 0.12) 68%, rgba(3, 8, 6, 0.94) 100%)',
    specularEdgeColor: 'rgba(169, 242, 213, 0.58)',
    dispersionFringePrimary: '#22D3EE',
    dispersionFringeSecondary: '#10B981',
    dispersionFringeTertiary: '#A9F2D5',
    causticAngleDeg: 128,
    aberrationSpreadPx: 2.6,
  },
  products: {
    id: 'products',
    label: 'Catalog Botanical Viridian',
    refractiveTintCss:
      'radial-gradient(125% 145% at 50% 0%, rgba(20, 184, 166, 0.36) 0%, rgba(16, 185, 129, 0.22) 44%, rgba(34, 211, 238, 0.14) 68%, rgba(3, 8, 6, 0.94) 100%)',
    specularEdgeColor: 'rgba(230, 255, 245, 0.56)',
    dispersionFringePrimary: '#22D3EE',
    dispersionFringeSecondary: '#10B981',
    dispersionFringeTertiary: '#A9F2D5',
    causticAngleDeg: 136,
    aberrationSpreadPx: 2.8,
  },
  margins: {
    id: 'margins',
    label: 'Margins Mint-Ice Prismatic',
    refractiveTintCss:
      'radial-gradient(125% 145% at 50% 0%, rgba(52, 211, 153, 0.38) 0%, rgba(34, 211, 238, 0.24) 44%, rgba(169, 242, 213, 0.15) 68%, rgba(3, 8, 6, 0.94) 100%)',
    specularEdgeColor: 'rgba(240, 253, 244, 0.62)',
    dispersionFringePrimary: '#22D3EE',
    dispersionFringeSecondary: '#10B981',
    dispersionFringeTertiary: '#A9F2D5',
    causticAngleDeg: 142,
    aberrationSpreadPx: 3.1,
  },
  customers: {
    id: 'customers',
    label: 'Buyers Glacial Teal-Emerald',
    refractiveTintCss:
      'radial-gradient(125% 145% at 50% 0%, rgba(34, 211, 238, 0.35) 0%, rgba(16, 185, 129, 0.22) 44%, rgba(169, 242, 213, 0.14) 68%, rgba(3, 8, 6, 0.94) 100%)',
    specularEdgeColor: 'rgba(224, 242, 254, 0.58)',
    dispersionFringePrimary: '#22D3EE',
    dispersionFringeSecondary: '#10B981',
    dispersionFringeTertiary: '#A9F2D5',
    causticAngleDeg: 148,
    aberrationSpreadPx: 2.9,
  },
  payments: {
    id: 'payments',
    label: 'Payments Aquamarine Ledger',
    refractiveTintCss:
      'radial-gradient(125% 145% at 50% 0%, rgba(45, 212, 191, 0.36) 0%, rgba(34, 211, 238, 0.23) 44%, rgba(16, 185, 129, 0.14) 68%, rgba(3, 8, 6, 0.94) 100%)',
    specularEdgeColor: 'rgba(204, 251, 241, 0.60)',
    dispersionFringePrimary: '#22D3EE',
    dispersionFringeSecondary: '#10B981',
    dispersionFringeTertiary: '#A9F2D5',
    causticAngleDeg: 154,
    aberrationSpreadPx: 3.0,
  },
  archive: {
    id: 'archive',
    label: 'Archive Sub-Zero Obsidian-Teal',
    refractiveTintCss:
      'radial-gradient(125% 145% at 50% 0%, rgba(6, 182, 212, 0.32) 0%, rgba(16, 185, 129, 0.20) 44%, rgba(169, 242, 213, 0.12) 68%, rgba(3, 8, 6, 0.95) 100%)',
    specularEdgeColor: 'rgba(209, 250, 229, 0.54)',
    dispersionFringePrimary: '#22D3EE',
    dispersionFringeSecondary: '#10B981',
    dispersionFringeTertiary: '#A9F2D5',
    causticAngleDeg: 122,
    aberrationSpreadPx: 2.5,
  },
  settings: {
    id: 'settings',
    label: 'Settings Titanium-Emerald Calibration',
    refractiveTintCss:
      'radial-gradient(125% 145% at 50% 0%, rgba(16, 185, 129, 0.33) 0%, rgba(34, 211, 238, 0.21) 44%, rgba(169, 242, 213, 0.14) 68%, rgba(3, 8, 6, 0.94) 100%)',
    specularEdgeColor: 'rgba(230, 255, 245, 0.58)',
    dispersionFringePrimary: '#22D3EE',
    dispersionFringeSecondary: '#10B981',
    dispersionFringeTertiary: '#A9F2D5',
    causticAngleDeg: 162,
    aberrationSpreadPx: 2.7,
  },
};

export function resolvePageLiquidGlassSignature(
  rawPage: string | null | undefined
): PageLiquidGlassSignature {
  const clean = (rawPage || 'stash').trim().toLowerCase();
  if (clean === 'catalog' || clean === 'products') {
    return PAGE_LIQUID_GLASS_SIGNATURES.products;
  }
  if (clean === 'buyers' || clean === 'customers') {
    return PAGE_LIQUID_GLASS_SIGNATURES.customers;
  }
  if (clean === 'margins') {
    return PAGE_LIQUID_GLASS_SIGNATURES.margins;
  }
  if (clean === 'payments') {
    return PAGE_LIQUID_GLASS_SIGNATURES.payments;
  }
  if (clean === 'archive') {
    return PAGE_LIQUID_GLASS_SIGNATURES.archive;
  }
  if (clean === 'settings') {
    return PAGE_LIQUID_GLASS_SIGNATURES.settings;
  }
  return PAGE_LIQUID_GLASS_SIGNATURES.stash;
}

export interface TelegramLiquidGlassLensState {
  x: number;
  vx: number;
  width: number;
  vWidth: number;
  pressScale: number;
  vPress: number;
  stretchScaleX: number;
  stretchScaleY: number;
  dispersionShiftPx: number;
  specularGlowAlpha: number;
  magnificationScale: number;
  chromaticAberrationFringePx: number;
  settled: boolean;
}

/**
 * Continuous sub-pixel spring-physics integrator for Telegram's Dynamic Liquid Glass Tab Bar
 * selection lens (60Hz–144Hz native refresh rates, zero discrete keyframe steps):
 * - Smoothly glides `x` and `width` across tightly collapsed icon-only tabs and the spaciously
 *   expanded active tab using pure GPU `translate3d` + `scale3d` transforms.
 * - Restores pronounced 2.4px–3.2px tri-channel (#22D3EE cyan, #10B981 emerald, #A9F2D5 mint)
 *   chromatic aberration and 1.09x–1.16x optical lens magnification.
 */
export function stepTelegramLiquidGlassLensSpring(
  current: TelegramLiquidGlassLensState,
  targetX: number,
  targetWidth: number,
  isPressedOrDragging: boolean,
  dtMs: number
): TelegramLiquidGlassLensState {
  // Clamp delta time to [1ms .. 33.333ms] and sub-step at 120Hz (8.333ms) slices
  // whenever dtMs > 12ms so frame drops never cause Euler spring overshoot jitter.
  const totalClampedMs = Math.min(33.333, Math.max(1, Number.isFinite(dtMs) ? dtMs : 8.333));
  const subStepCount = totalClampedMs > 12 ? Math.min(4, Math.ceil(totalClampedMs / 8.333)) : 1;
  const subDtSec = totalClampedMs / 1000 / subStepCount;

  // Position & width critically-damped glide spring (stiffness = 420, damping = 41 -> ζ ≈ 1.00, zero jelly overshoot)
  const kPos = 420;
  const cPos = 41;
  // Crisp micro-press spring (target 0.985 when pressed/scrubbing, 1.00 when released; critically damped, zero jelly wobble)
  const targetPress = isPressedOrDragging ? 0.985 : 1.0;
  const kPress = 520;
  const cPress = 46;

  let x = current.x;
  let vx = current.vx;
  let width = current.width;
  let vWidth = current.vWidth;
  let pressScale = current.pressScale;
  let vPress = current.vPress;

  for (let step = 0; step < subStepCount; step++) {
    const ax = (targetX - x) * kPos - vx * cPos;
    vx = vx + ax * subDtSec;
    x = x + vx * subDtSec;

    const aWidth = (targetWidth - width) * kPos - vWidth * cPos;
    vWidth = vWidth + aWidth * subDtSec;
    width = Math.max(36, width + vWidth * subDtSec);

    const aPress = (targetPress - pressScale) * kPress - vPress * cPress;
    vPress = vPress + aPress * subDtSec;
    pressScale = Math.min(1.03, Math.max(0.96, pressScale + vPress * subDtSec));
  }

  // Restrained frosted glide deformation (75% less horizontal jelly stretch, virtually flat Y axis)
  const speedNorm = Math.min(1, Math.abs(vx) / 1400);
  const stretchScaleX = Math.round((1 + speedNorm * 0.055) * pressScale * 10000) / 10000;
  const stretchScaleY = Math.round((1 - speedNorm * 0.018) * (2 - pressScale) * 10000) / 10000;

  // Restrained 2.4px–3.2px frosted dispersion & 1.09x–1.12x optical lens clarity
  const signedVelNorm = Math.max(-1, Math.min(1, vx / 1100));
  const dispersionShiftPx = Math.round(signedVelNorm * 2.6 * 1000) / 1000;
  const chromaticAberrationFringePx = Math.round(
    Math.min(
      DRAMATIC_ABERRATION_MAX_PX,
      Math.max(
        DRAMATIC_ABERRATION_MIN_PX,
        2.48 + speedNorm * 0.24 + (isPressedOrDragging ? 0.08 : 0)
      )
    ) * 1000
  ) / 1000;
  const magnificationScale = Math.round(
    (LENS_RESTING_MAGNIFICATION_SCALE + speedNorm * 0.018 + (isPressedOrDragging ? 0.008 : 0)) * 10000
  ) / 10000;
  const specularGlowAlpha = Math.round(
    Math.min(1, 0.72 + speedNorm * 0.12 + (isPressedOrDragging ? 0.06 : 0)) * 1000
  ) / 1000;

  const isPosSettled = Math.abs(targetX - x) < 0.08 && Math.abs(vx) < 0.8;
  const isWidthSettled = Math.abs(targetWidth - width) < 0.08 && Math.abs(vWidth) < 0.8;
  const isPressSettled = Math.abs(targetPress - pressScale) < 0.002 && Math.abs(vPress) < 0.02;
  const settled = isPosSettled && isWidthSettled && isPressSettled && !isPressedOrDragging;

  return {
    x: settled ? targetX : x,
    vx: settled ? 0 : vx,
    width: settled ? targetWidth : width,
    vWidth: settled ? 0 : vWidth,
    pressScale: settled ? targetPress : pressScale,
    vPress: settled ? 0 : vPress,
    stretchScaleX: settled ? 1 : stretchScaleX,
    stretchScaleY: settled ? 1 : stretchScaleY,
    dispersionShiftPx: settled ? 0 : dispersionShiftPx,
    specularGlowAlpha,
    magnificationScale: settled ? LENS_RESTING_MAGNIFICATION_SCALE : magnificationScale,
    chromaticAberrationFringePx: settled ? 2.55 : chromaticAberrationFringePx,
    settled,
  };
}

/**
 * Preserves exact screen-space X continuity of the bottom navigation selection lens
 * when a horizontally centered (`w-max mx-auto`) capsule widens or narrows because a
 * newly selected tab mounted its active text label (`Stash`, `Catalog`, `Margins`, etc.).
 *
 * ScreenLeft_next = ScreenCenter - nextWidth / 2 = ScreenLeft_prev - (nextWidth - prevWidth) / 2
 * Compensating local lens X by `+0.5 * (nextWidth - prevWidth)` yields:
 *   ScreenLeft_next + x_compensated === ScreenLeft_prev + prevLensX  (0.000px jump).
 */
export function compensateCenteredCapsuleLensResize(
  prevLensX: number,
  prevCapsuleWidthPx: number,
  nextCapsuleWidthPx: number
): number {
  if (
    !Number.isFinite(prevLensX) ||
    !Number.isFinite(prevCapsuleWidthPx) ||
    !Number.isFinite(nextCapsuleWidthPx) ||
    prevCapsuleWidthPx <= 0 ||
    nextCapsuleWidthPx <= 0
  ) {
    return prevLensX;
  }
  const deltaWidth = nextCapsuleWidthPx - prevCapsuleWidthPx;
  if (Math.abs(deltaWidth) < 0.05) {
    return prevLensX;
  }
  return prevLensX + deltaWidth * 0.5;
}

/**
 * Pure cursor-relative 3D tilt calculator for laser-thin frosted liquid glass cards.
 * Maps pointer coordinates within `rect` to normalized `[-0.5, 0.5]` offsets and
 * returns damped `rotateX` / `rotateY` angles capped at `±maxTiltDeg` (default `±0.8°`).
 */
export function computeCursorRelativeCardTilt(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
  maxTiltDeg: number = MAX_CURSOR_CARD_TILT_DEG
): CursorCardTiltResult {
  const safeW = rect.width > 1 ? rect.width : 1;
  const safeH = rect.height > 1 ? rect.height : 1;
  const rawNx = (clientX - rect.left) / safeW - 0.5;
  const rawNy = (clientY - rect.top) / safeH - 0.5;
  const nx = rawNx < -0.5 ? -0.5 : rawNx > 0.5 ? 0.5 : rawNx;
  const ny = rawNy < -0.5 ? -0.5 : rawNy > 0.5 ? 0.5 : rawNy;

  const span = maxTiltDeg * 2;
  const rotateXDeg = Math.round(-ny * span * 1000) / 1000;
  const rotateYDeg = Math.round(nx * span * 1000) / 1000;
  const glassXPct = Math.round((nx + 0.5) * 100);
  const glassYPct = Math.round((ny + 0.5) * 100);

  return {
    rotateXDeg: Object.is(rotateXDeg, -0) ? 0 : rotateXDeg,
    rotateYDeg: Object.is(rotateYDeg, -0) ? 0 : rotateYDeg,
    glassXPct,
    glassYPct,
  };
}

/**
 * Pure GPU Compositor Cursor-Relative 3D Glass-Pane Tilt Engine (`±0.8°` max tilt, `650ms` slow damping).
 * - Maintains `activeCardChain` across parent chambers and nested cards so moving onto a nested card
 *   (e.g., an entry in Personal Experience History) or across the gaps between nested entries keeps
 *   the parent card's 3D tilt & refraction continuously active while simultaneously articulating
 *   the nested card in 3D without stopping and replaying.
 */
export function useGlobalGlassPaneTilt() {
  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const activeCardChain = new Map<HTMLElement, DOMRect>();
    let pointerRafId: number | null = null;
    let scrollIdleTimeoutId: number | null = null;
    let latestTarget: HTMLElement | null = null;
    let latestClientX = 0;
    let latestClientY = 0;

    const resetCardSynchronous = (card: HTMLElement | null) => {
      if (!card) return;
      card.classList.remove('is-glass-tilting');
      card.removeAttribute('data-tilting');
      card.style.setProperty('--tilt-rx', '0deg');
      card.style.setProperty('--tilt-ry', '0deg');
      card.style.setProperty('--tilt-lift-y', '0px');
      card.style.setProperty('--tilt-lift-z', '0px');
      card.style.setProperty('--glass-active', '0');
      card.style.setProperty('--parallax-x', '0px');
      card.style.setProperty('--parallax-y', '0px');
    };

    const resetAllActiveCards = () => {
      if (activeCardChain.size === 0) return;
      for (const card of activeCardChain.keys()) {
        resetCardSynchronous(card);
      }
      activeCardChain.clear();
    };

    let isTouchScrollingActive = false;
    let lastDomScrollStampMs = 0;

    const isAndroidOrTouchRuntime = () =>
      (typeof document !== 'undefined' &&
        (document.documentElement.classList.contains('is-android-apk') ||
          document.documentElement.classList.contains('theme-android-m3'))) ||
      (typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(pointer: coarse)').matches) ||
      (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0);

    const handleTouchMoveFastGate = () => {
      markScrollActivityTimestamp();
      HxTicker.notifyTouchScrollActive(180);
    };

    const handleScrollOrResize = () => {
      if (pointerRafId !== null) {
        cancelAnimationFrame(pointerRafId);
        pointerRafId = null;
      }
      resetAllActiveCards();
      if (HxScrollScrubber.isProgrammaticScrollResetActive()) {
        return;
      }
      const nowMs = markScrollActivityTimestamp();
      const isCoarsePointer =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(pointer: coarse)').matches;

      // Zero-lag Android 120Hz scroll fast-path: notify in-memory touch yield gate only on genuine user scrolls
      if (isAndroidOrTouchRuntime() || isCoarsePointer) {
        HxTicker.notifyTouchScrollActive(160);
      }
      if (isAndroidOrTouchRuntime()) {
        return;
      }
      if (!isCoarsePointer) {
        return;
      }
      if (
        typeof document !== 'undefined' &&
        document.documentElement &&
        nowMs - lastDomScrollStampMs >= 200
      ) {
        lastDomScrollStampMs = nowMs;
        document.documentElement.setAttribute(
          'data-last-scroll-ts',
          String(nowMs)
        );
      }
      isTouchScrollingActive = true;
      const currentScrollY =
        typeof window !== 'undefined'
          ? window.scrollY ||
            (typeof document !== 'undefined'
              ? document.documentElement?.scrollTop || document.body?.scrollTop || 0
              : 0)
          : 0;
      if (typeof document !== 'undefined' && document.documentElement) {
        if (
          currentScrollY > 2 &&
          !document.documentElement.classList.contains('is-touch-scrolling')
        ) {
          document.documentElement.classList.add('is-touch-scrolling');
        }
        if (scrollIdleTimeoutId !== null) {
          window.clearTimeout(scrollIdleTimeoutId);
        }
        scrollIdleTimeoutId = window.setTimeout(() => {
          scrollIdleTimeoutId = null;
          isTouchScrollingActive = false;
          if (document.documentElement.classList.contains('is-touch-scrolling')) {
            document.documentElement.classList.remove('is-touch-scrolling');
          }
        }, 120);
      }
    };

    const applyCardTilt = () => {
      pointerRafId = null;

      if (
        isTouchScrollingActive ||
        isAndroidOrTouchRuntime() ||
        (typeof document !== 'undefined' &&
          document.documentElement?.classList.contains('is-touch-scrolling'))
      ) {
        return;
      }

      const target = latestTarget;
      if (!target || typeof target.closest !== 'function') return;

      if (target.closest(INPUT_INTERACTIVE_EXCLUSION_SELECTOR)) {
        resetAllActiveCards();
        return;
      }

      const chain = resolveInteractiveCardChain(target);
      const nextSet = new Set<HTMLElement>(chain);

      // Only reset cards that the pointer has genuinely exited; parent cards stay continuously tilting
      for (const existingCard of Array.from(activeCardChain.keys())) {
        if (!nextSet.has(existingCard)) {
          resetCardSynchronous(existingCard);
          activeCardChain.delete(existingCard);
        }
      }

      if (chain.length === 0) return;

      for (let i = 0; i < chain.length; i++) {
        const card = chain[i];
        let rect = activeCardChain.get(card);
        if (!rect) {
          rect = card.getBoundingClientRect();
          activeCardChain.set(card, rect);
        }

        if (!card.classList.contains('is-glass-tilting')) {
          card.classList.add('is-glass-tilting');
          card.setAttribute('data-tilting', 'true');
        }

        const isNestedCard = i > 0;
        const maxTiltForLayer = isNestedCard
          ? MAX_CURSOR_CARD_TILT_DEG * 0.85
          : MAX_CURSOR_CARD_TILT_DEG;

        const tilt = computeCursorRelativeCardTilt(
          latestClientX,
          latestClientY,
          rect,
          maxTiltForLayer
        );

        // Purely stationary optical liquid frosted glass response:
        // Cards remain completely flat and composed in 3D space (0deg tilt, 0px lift — formerly ('--tilt-lift-z', '3.2px'))
        // while subtle internal frost diffusion and 0.65px optical edge luminance respond calmly.
        card.style.setProperty('--tilt-rx', '0deg');
        card.style.setProperty('--tilt-ry', '0deg');
        card.style.setProperty('--tilt-lift-y', '0px');
        card.style.setProperty('--tilt-lift-z', '0px');
        card.style.setProperty('--glass-x', `${tilt.glassXPct}%`);
        card.style.setProperty('--glass-y', `${tilt.glassYPct}%`);
        card.style.setProperty('--glass-active', '1');
        card.style.setProperty('--parallax-x', '0px');
        card.style.setProperty('--parallax-y', '0px');
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || isAndroidOrTouchRuntime()) {
        return;
      }
      const target = e.target as HTMLElement | null;
      if (!target || typeof target.closest !== 'function') return;
      if (target.closest(INPUT_INTERACTIVE_EXCLUSION_SELECTOR)) {
        if (pointerRafId !== null) {
          cancelAnimationFrame(pointerRafId);
          pointerRafId = null;
        }
        resetAllActiveCards();
        return;
      }

      // Preserve active 3D tilt on any parent/nested card that contains the pointer target
      const chain = resolveInteractiveCardChain(target);
      const nextSet = new Set<HTMLElement>(chain);
      for (const existingCard of Array.from(activeCardChain.keys())) {
        if (!nextSet.has(existingCard)) {
          resetCardSynchronous(existingCard);
          activeCardChain.delete(existingCard);
        }
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (
        e.pointerType === 'touch' ||
        isTouchScrollingActive ||
        isAndroidOrTouchRuntime() ||
        (typeof document !== 'undefined' &&
          document.documentElement?.classList.contains('is-touch-scrolling'))
      ) {
        return;
      }
      latestTarget = e.target as HTMLElement | null;
      latestClientX = e.clientX;
      latestClientY = e.clientY;

      if (pointerRafId === null) {
        pointerRafId = requestAnimationFrame(applyCardTilt);
      }
    };

    const handlePointerEndOrLeave = (e?: Event) => {
      if (e && (e.type === 'pointerup' || e.type === 'keydown')) {
        // Keep mouse hover tilt continuously active after clicking a nested item or pressing a non-navigation key
        return;
      }
      if (pointerRafId !== null) {
        cancelAnimationFrame(pointerRafId);
        pointerRafId = null;
      }
      resetAllActiveCards();
    };

    window.addEventListener('pointerdown', handlePointerDown, {
      capture: true,
      passive: true,
    });
    window.addEventListener('pointermove', handlePointerMove, {
      passive: true,
    });
    window.addEventListener('pointerup', handlePointerEndOrLeave, {
      capture: true,
      passive: true,
    });
    window.addEventListener('pointercancel', handlePointerEndOrLeave, {
      capture: true,
      passive: true,
    });
    window.addEventListener('keydown', handlePointerEndOrLeave, {
      capture: true,
      passive: true,
    });
    window.addEventListener('scroll', handleScrollOrResize, {
      capture: true,
      passive: true,
    });
    window.addEventListener('touchmove', handleTouchMoveFastGate, {
      capture: true,
      passive: true,
    });
    window.addEventListener('resize', handleScrollOrResize, {
      passive: true,
    });
    document.addEventListener('mouseleave', handlePointerEndOrLeave, {
      passive: true,
    });

    return () => {
      if (pointerRafId !== null) cancelAnimationFrame(pointerRafId);
      if (scrollIdleTimeoutId !== null) window.clearTimeout(scrollIdleTimeoutId);
      window.removeEventListener('pointerdown', handlePointerDown, true);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerEndOrLeave, true);
      window.removeEventListener('pointercancel', handlePointerEndOrLeave, true);
      window.removeEventListener('keydown', handlePointerEndOrLeave, true);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('touchmove', handleTouchMoveFastGate, true);
      window.removeEventListener('resize', handleScrollOrResize);
      document.removeEventListener('mouseleave', handlePointerEndOrLeave);
      resetAllActiveCards();
    };
  }, []);
}


