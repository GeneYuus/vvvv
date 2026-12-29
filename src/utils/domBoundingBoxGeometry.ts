import type { Point2D } from './geometricSigilGeometry.ts';

export type DomElementBoxTier = 'panel' | 'control' | 'text';

export interface CornerChamferFacet {
  /** Center X of the 45-degree chamfer bevel segment */
  x: number;
  /** Center Y of the 45-degree chamfer bevel segment */
  y: number;
  /** Start vertex of the 45-degree chamfer segment */
  vStart: Point2D;
  /** End vertex of the 45-degree chamfer segment */
  vEnd: Point2D;
  /** Outward unit normal X */
  nx: number;
  /** Outward unit normal Y */
  ny: number;
  /** Normalized perimeter progress [0..1) at the center of this corner chamfer */
  progress: number;
}

export interface MeasuredDomElementBox {
  id: string;
  tier: DomElementBoxTier;
  x: number;
  y: number;
  width: number;
  height: number;
  chamfer: number;
  /**Deterministic phase seed [0..1) for subtle multi-card refractive variation */
  phaseSeed: number;
  /** 8-vertex closed straight-line 45-degree chamfered perimeter matching the exact primary border */
  perimeter: Point2D[];
  /** Normalized cumulative perimeter progress [0..1) for each of the 8 vertices */
  vertexProgress: number[];
  /** 4 corner-chamfer bevel facets (TL, TR, BR, BL) for travelling corner-facet refraction bursts */
  cornerFacets: CornerChamferFacet[];
  /** Exact Euclidean pixel length of the 8-vertex closed chamfered perimeter */
  perimeterLength: number;
  /** Closed SVG path string (`M ... L ... Z`) for the 8-vertex primary border */
  perimeterPath: string;
  /** Top-edge and bottom-edge straight-line chamfered border segments for specular rim highlights */
  rimSegments: Point2D[][];
  /**
   * Deprecated internal lattice array — permanently empty (`[]`) per architectural mandate
   * to eradicate all internal diagonal X-lattice lines and outline ONLY primary borders.
   */
  diagonalLattice: Point2D[][];
}

export interface LiveTrackedCardHandle {
  id: string;
  el: HTMLElement;
  tier: DomElementBoxTier;
  phaseSeed: number;
}

export interface BatchedScreenSpaceSvgPaths {
  viewportWidth: number;
  viewportHeight: number;
  panelFacetPolygonsSvg: string;
  controlFacetPolygonsSvg: string;
  textFacetPolygonsSvg: string;
  accentFacetPolygonsSvg: string;
  perimeterWireframeSvg: string;
  perimeterRimHighlightsSvg: string;
  /** Corner-chamfer bevel segments for high-intensity vertex refraction bursts */
  cornerFacetBurstsSvg: string;
  /** Strictly primary border perimeters only (zero diagonal X-lattice lines) */
  diagonalLatticeSvg: string;
  measuredCount: number;
  boxes: MeasuredDomElementBox[];
}

function computeClosedPolygonMetrics(pts: Point2D[]): {
  totalLength: number;
  vertexProgress: number[];
} {
  if (pts.length < 2) {
    return { totalLength: 0, vertexProgress: pts.map(() => 0) };
  }
  const segLengths: number[] = [];
  let total = 0;
  for (let i = 0; i < pts.length; i++) {
    const next = pts[(i + 1) % pts.length];
    const len = Math.hypot(next[0] - pts[i][0], next[1] - pts[i][1]);
    segLengths.push(len);
    total += len;
  }
  const safeTotal = Math.max(0.0001, total);
  const vertexProgress: number[] = [];
  let acc = 0;
  for (let i = 0; i < pts.length; i++) {
    vertexProgress.push(acc / safeTotal);
    acc += segLengths[i];
  }
  return {
    totalLength: Math.round(total * 10) / 10,
    vertexProgress,
  };
}

export function polygonToSvgPath(pts: Point2D[]): string {
  if (pts.length === 0) return '';
  let d = `M ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    d += ` L ${pts[i][0]} ${pts[i][1]}`;
  }
  return `${d} Z`;
}

function polylineToSvgPath(pts: Point2D[]): string {
  if (pts.length === 0) return '';
  let d = `M ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    d += ` L ${pts[i][0]} ${pts[i][1]}`;
  }
  return d;
}

function computeDeterministicSeed(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 1000) / 1000;
}

/**
 * Constructs a MeasuredDomElementBox with an exact 45-degree straight-line chamfered
 * primary border perimeter, 8-vertex progress map, 4 corner-chamfer facets, and ZERO
 * internal diagonal lattice lines.
 * Strictly straight lines (`M` and `L` segments only, zero curves or circular arcs).
 */
export function buildMeasuredBoxFromRect(
  x: number,
  y: number,
  width: number,
  height: number,
  tier: DomElementBoxTier,
  id = 'box',
  customPhaseSeed?: number
): MeasuredDomElementBox {
  const rx = Math.round(x * 10) / 10;
  const ry = Math.round(y * 10) / 10;
  const rw = Math.max(16, Math.round(width * 10) / 10);
  const rh = Math.max(12, Math.round(height * 10) / 10);

  const minSide = Math.min(rw, rh);
  // Subtle 2.0px-4.0px architectural corner bevel matching the 4px-6px CSS architectural micro-radius
  const maxChamfer = tier === 'panel' ? 4.0 : 2.8;
  const minChamfer = tier === 'panel' ? 2.2 : 2.0;
  const chamfer = Math.min(
    maxChamfer,
    Math.max(minChamfer, Math.round(minSide * 0.04 * 10) / 10)
  );

  const x0 = rx;
  const y0 = ry;
  const x1 = rx + rw;
  const y1 = ry + rh;
  const c = Math.min(chamfer, rw * 0.2, rh * 0.2);

  // 8-vertex refined architectural perimeter with soft 2px-4px corner bevels:
  // v0..v1: Top edge | v1..v2: Top-Right architectural bevel | v2..v3: Right edge | v3..v4: Bottom-Right architectural bevel
  // v4..v5: Bottom edge | v5..v6: Bottom-Left architectural bevel | v6..v7: Left edge | v7..v0: Top-Left architectural bevel
  const perimeter: Point2D[] = [
    [x0 + c, y0], // v0
    [x1 - c, y0], // v1
    [x1, y0 + c], // v2
    [x1, y1 - c], // v3
    [x1 - c, y1], // v4
    [x0 + c, y1], // v5
    [x0, y1 - c], // v6
    [x0, y0 + c], // v7
  ];

  // Softened architectural corner-bevel and top/bottom border segments (strictly on the perimeter, zero interior cross-lines)
  const rimSegments: Point2D[][] = [
    [
      [x0, y0 + c],
      [x0 + c, y0],
      [x1 - c, y0],
      [x1, y0 + c],
    ],
    [
      [x1, y1 - c],
      [x1 - c, y1],
      [x0 + c, y1],
      [x0, y1 - c],
    ],
  ];

  const { totalLength: perimeterLength, vertexProgress } =
    computeClosedPolygonMetrics(perimeter);
  const perimeterPath = polygonToSvgPath(perimeter);

  const invSqrt2 = 0.70710678;
  const cornerFacets: CornerChamferFacet[] = [
    // Top-Right architectural bevel (v1 -> v2)
    {
      x: (perimeter[1][0] + perimeter[2][0]) * 0.5,
      y: (perimeter[1][1] + perimeter[2][1]) * 0.5,
      vStart: perimeter[1],
      vEnd: perimeter[2],
      nx: invSqrt2,
      ny: -invSqrt2,
      progress: (vertexProgress[1] + vertexProgress[2]) * 0.5,
    },
    // Bottom-Right architectural bevel (v3 -> v4)
    {
      x: (perimeter[3][0] + perimeter[4][0]) * 0.5,
      y: (perimeter[3][1] + perimeter[4][1]) * 0.5,
      vStart: perimeter[3],
      vEnd: perimeter[4],
      nx: invSqrt2,
      ny: invSqrt2,
      progress: (vertexProgress[3] + vertexProgress[4]) * 0.5,
    },
    // Bottom-Left architectural bevel (v5 -> v6)
    {
      x: (perimeter[5][0] + perimeter[6][0]) * 0.5,
      y: (perimeter[5][1] + perimeter[6][1]) * 0.5,
      vStart: perimeter[5],
      vEnd: perimeter[6],
      nx: -invSqrt2,
      ny: invSqrt2,
      progress: (vertexProgress[5] + vertexProgress[6]) * 0.5,
    },
    // Top-Left architectural bevel (v7 -> v0)
    {
      x: (perimeter[7][0] + perimeter[0][0]) * 0.5,
      y: (perimeter[7][1] + perimeter[0][1]) * 0.5,
      vStart: perimeter[7],
      vEnd: perimeter[0],
      nx: -invSqrt2,
      ny: -invSqrt2,
      progress: (vertexProgress[7] + 1.0) * 0.5,
    },
  ];

  return {
    id,
    tier,
    x: rx,
    y: ry,
    width: rw,
    height: rh,
    chamfer: c,
    phaseSeed:
      customPhaseSeed !== undefined
        ? customPhaseSeed
        : computeDeterministicSeed(id),
    perimeter,
    vertexProgress,
    cornerFacets,
    perimeterLength,
    perimeterPath,
    rimSegments,
    diagonalLattice: [],
  };
}

/**
 * Strictly targets visible, bordered UI cards, collapsible panels, modals, and top-level
 * search/input controls. Bare `section` and `article` tags are intentionally excluded so
 * invisible layout wrappers never detach or hijack the border shimmer on Mobile APK.
 */
const PRIMARY_BORDER_CANDIDATE_SELECTOR = [
  '[data-silhouette-target="true"]',
  '[data-glass-tilt]',
  '.volumetric-liquid-glass-chamber',
  '.faceted-card-chamfer',
  '.faceted-modal-surface',
  '.angular-collapsible-surface',
  '.faceted-chamber-chamfer',
  '.fluent-mica-surface',
  '.m3-tonal-surface',
  '.fluent-dialog-surface',
  '.faceted-search-box',
  '.compact-liquid-search-pill',
  'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="file"])',
  'select',
  'textarea',
  '[role="searchbox"]',
].join(', ');

const INNER_CARD_SELECTOR = [
  '[data-silhouette-target="true"]',
  '[data-glass-tilt]',
  '.faceted-card-chamfer',
  '.angular-collapsible-surface',
  '.faceted-chamber-chamfer',
].join(', ');

function classifyPrimaryElementTier(el: Element): DomElementBoxTier | null {
  if (el.getAttribute('data-silhouette-ignore') === 'true') {
    return null;
  }

  const explicitTier = el.getAttribute('data-silhouette-tier');
  if (explicitTier === 'control' || explicitTier === 'panel' || explicitTier === 'text') {
    return explicitTier;
  }

  const tag = el.tagName.toLowerCase();

  if (
    tag === 'input' ||
    tag === 'select' ||
    tag === 'textarea' ||
    tag === 'button' ||
    tag === 'a' ||
    el.getAttribute('role') === 'searchbox' ||
    el.classList.contains('faceted-search-box') ||
    el.classList.contains('compact-liquid-search-pill')
  ) {
    return 'control';
  }

  if (
    el.getAttribute('data-silhouette-target') === 'true' ||
    el.hasAttribute('data-glass-tilt') ||
    el.classList.contains('volumetric-liquid-glass-chamber') ||
    el.classList.contains('faceted-card-chamfer') ||
    el.classList.contains('faceted-modal-surface') ||
    el.classList.contains('angular-collapsible-surface') ||
    el.classList.contains('faceted-chamber-chamfer') ||
    el.classList.contains('fluent-mica-surface') ||
    el.classList.contains('m3-tonal-surface') ||
    el.classList.contains('fluent-dialog-surface')
  ) {
    return 'panel';
  }

  return null;
}

export interface AncestorSnapshotEntry {
  hiddenOrCollapsed: boolean;
  clipsX: boolean;
  clipsY: boolean;
  clipRect: DOMRect | null;
}

export type AncestorSnapshotCache = WeakMap<HTMLElement, AncestorSnapshotEntry>;

function inspectAncestorElement(
  curr: HTMLElement,
  cache?: AncestorSnapshotCache
): AncestorSnapshotEntry {
  if (cache) {
    const cached = cache.get(curr);
    if (cached) return cached;
  }

  let hiddenOrCollapsed = false;
  let clipsX = false;
  let clipsY = false;
  let clipRect: DOMRect | null = null;

  if (
    curr.getAttribute('aria-hidden') === 'true' ||
    curr.getAttribute('data-expanded') === 'false' ||
    curr.getAttribute('data-search-overlay-open') === 'true' ||
    curr.getAttribute('data-silhouette-ignore') === 'true' ||
    (curr.getAttribute('data-collapsible-body') === 'true' &&
      curr.getAttribute('data-collapsed') === 'true')
  ) {
    hiddenOrCollapsed = true;
  } else if (
    typeof window !== 'undefined' &&
    typeof window.getComputedStyle === 'function'
  ) {
    const style = window.getComputedStyle(curr);
    if (style.display === 'none' || style.visibility === 'hidden') {
      hiddenOrCollapsed = true;
    } else {
      const isPageTransitionWrapper =
        curr.classList.contains('animate-pageForward') ||
        curr.classList.contains('animate-pageBackward') ||
        curr.classList.contains('animate-mobilePageForward') ||
        curr.classList.contains('animate-mobilePageBackward') ||
        curr.classList.contains('element-silhouette-shade-in') ||
        curr.classList.contains('animate-glassStep3d') ||
        curr.classList.contains('animate-glassStep3dBackward') ||
        curr.classList.contains('animate-portalIrisEnter') ||
        curr.classList.contains('animate-fadeIn') ||
        curr.classList.contains('animate-slideUpFade') ||
        curr.getAttribute('data-login-portal-root') === 'true' ||
        curr.getAttribute('data-silhouette-keep-frame') === 'true';
      if (!isPageTransitionWrapper && parseFloat(style.opacity || '1') <= 0.02) {
        hiddenOrCollapsed = true;
      } else {
        const ov = style.overflow;
        const ovX = style.overflowX;
        const ovY = style.overflowY;
        clipsX =
          ov === 'hidden' ||
          ov === 'clip' ||
          ov === 'auto' ||
          ov === 'scroll' ||
          ovX === 'hidden' ||
          ovX === 'clip' ||
          ovX === 'auto' ||
          ovX === 'scroll';
        clipsY =
          ov === 'hidden' ||
          ov === 'clip' ||
          ovY === 'hidden' ||
          ovY === 'clip' ||
          ovY === 'auto' ||
          ovY === 'scroll' ||
          style.gridTemplateRows === '0px';

        if (clipsX || clipsY) {
          clipRect = curr.getBoundingClientRect();
          if (clipRect.width < 4 || clipRect.height < 4) {
            hiddenOrCollapsed = true;
          }
        }
      }
    }
  }

  const entry: AncestorSnapshotEntry = {
    hiddenOrCollapsed,
    clipsX,
    clipsY,
    clipRect,
  };
  if (cache) {
    cache.set(curr, entry);
  }
  return entry;
}

/**
 * Verifies that `el` is genuinely visible to the user and is NOT nested inside a collapsed
 * `AngularCollapsibleSection` (`data-collapsed="true"`), zero-opacity container, or zero-height
 * `grid-rows-[0fr]` / `overflow-hidden` wrapper.
 * Uses an optional `AncestorSnapshotCache` so shared ancestors are inspected at most once per pass.
 */
export function isElementVisiblyRendered(
  el: HTMLElement,
  stopRoot: Element | null = null,
  cache?: AncestorSnapshotCache
): boolean {
  if (
    el.classList.contains('sr-only') ||
    el.getAttribute('aria-hidden') === 'true' ||
    el.getAttribute('data-expanded') === 'false' ||
    el.getAttribute('data-silhouette-ignore') === 'true'
  ) {
    return false;
  }

  let curr: HTMLElement | null = el;
  while (curr && curr !== stopRoot && curr !== document.body) {
    // Any descendant inside a collapsed AngularCollapsibleSection must be skipped
    if (curr !== el && curr.getAttribute('data-collapsed') === 'true') {
      return false;
    }

    const info = inspectAncestorElement(curr, cache);
    if (info.hiddenOrCollapsed) {
      return false;
    }

    curr = curr.parentElement;
  }
  return true;
}

/**
 * Computes the effective visible screen-space bounding rectangle of `el` by intersecting its
 * `getBoundingClientRect()` with all scrollable or clipping (`overflow: hidden | clip | auto | scroll`)
 * ancestor containers. Returns `null` if the element is clipped below minimum visible dimensions.
 */
export function getEffectiveVisibleRect(
  el: HTMLElement,
  stopRoot: Element | null = null,
  cache?: AncestorSnapshotCache
): {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
} | null {
  const raw = el.getBoundingClientRect();
  if (raw.width < 4 || raw.height < 4) return null;

  let left = raw.left;
  let top = raw.top;
  let right = raw.right;
  let bottom = raw.bottom;

  if (
    typeof window !== 'undefined' &&
    typeof window.getComputedStyle === 'function'
  ) {
    let curr: HTMLElement | null = el.parentElement;
    while (
      curr &&
      curr !== stopRoot &&
      curr !== document.body &&
      curr !== document.documentElement
    ) {
      if (curr.getAttribute('data-collapsed') === 'true') {
        return null;
      }
      const info = inspectAncestorElement(curr, cache);
      if (info.hiddenOrCollapsed) {
        return null;
      }

      if ((info.clipsX || info.clipsY) && info.clipRect) {
        const clipRect = info.clipRect;
        if (info.clipsY) {
          top = Math.max(top, clipRect.top);
          bottom = Math.min(bottom, clipRect.bottom);
        }
        if (info.clipsX) {
          left = Math.max(left, clipRect.left);
          right = Math.min(right, clipRect.right);
        }
        if (right - left < 16 || bottom - top < 12) {
          return null;
        }
      }
      curr = curr.parentElement;
    }
  }

  const width = right - left;
  const height = bottom - top;
  if (width < 16 || height < 12) return null;

  return { left, top, right, bottom, width, height };
}

/**
 * Discovers live HTMLElement handles for visible, bordered UI cards and top-level controls
 * within the transitioning scope so their exact bounding boxes can be sampled per phase.
 */
export function discoverVisibleCardHandles(
  overlayEl: HTMLElement | null,
  maxBoxes = 32,
  existingCache?: AncestorSnapshotCache
): LiveTrackedCardHandle[] {
  if (!overlayEl || typeof window === 'undefined') {
    return [];
  }

  const cache: AncestorSnapshotCache = existingCache || new WeakMap();
  const scopeRoot = overlayEl.parentElement || document.body;
  const candidates = scopeRoot.querySelectorAll(PRIMARY_BORDER_CANDIDATE_SELECTOR);
  const handles: LiveTrackedCardHandle[] = [];

  // Include scopeRoot itself if it is a primary modal, login portal frame, or card surface
  if (
    scopeRoot instanceof HTMLElement &&
    scopeRoot.getAttribute('data-silhouette-ignore') !== 'true' &&
    (scopeRoot.classList.contains('faceted-modal-surface') ||
      scopeRoot.classList.contains('fluent-dialog-surface') ||
      scopeRoot.getAttribute('data-silhouette-keep-frame') === 'true' ||
      scopeRoot.hasAttribute('data-glass-tilt'))
  ) {
    handles.push({
      id: 'root-panel',
      el: scopeRoot,
      tier: 'panel',
      phaseSeed: computeDeterministicSeed('root-panel'),
    });
  }

  for (let i = 0; i < candidates.length; i++) {
    const el = candidates[i];
    if (!(el instanceof HTMLElement)) continue;
    if (overlayEl.contains(el)) continue;

    // Skip bare inputs that live inside an already-bordered .faceted-search-box container
    // or tiny inline numeric inputs inside headers/tables
    if (
      (el.tagName === 'INPUT' || el.getAttribute('role') === 'searchbox') &&
      (el.closest('.faceted-search-box, .compact-liquid-search-pill') ||
        el.id === 'ledger-default-commission-pct')
    ) {
      continue;
    }

    // Skip emptyfractal sculpture icons so we only outline structural cards and controls
    if (el.getAttribute('data-testid') === 'empty-fractal-glass-sculpture') {
      continue;
    }

    const tier = classifyPrimaryElementTier(el);
    if (!tier) continue;

    if (!isElementVisiblyRendered(el, scopeRoot, cache)) continue;

    // If this element is a broad wrapper surface (.m3-tonal-surface / .fluent-mica-surface)
    // that wraps multiple distinct inner product/customer cards, let the visibly rendered inner cards
    // be outlined directly unless the container explicitly opts in via data-silhouette-keep-frame="true".
    if (
      tier === 'panel' &&
      el.getAttribute('data-silhouette-keep-frame') !== 'true' &&
      !el.classList.contains('faceted-card-chamfer') &&
      !el.classList.contains('angular-collapsible-surface') &&
      el.getAttribute('data-silhouette-target') !== 'true'
    ) {
      const innerCandidates = el.querySelectorAll(INNER_CARD_SELECTOR);
      let visibleInnerCount = 0;
      for (let k = 0; k < innerCandidates.length; k++) {
        const innerEl = innerCandidates[k];
        if (
          innerEl instanceof HTMLElement &&
          isElementVisiblyRendered(innerEl, el, cache)
        ) {
          visibleInnerCount++;
          if (visibleInnerCount >= 2) break;
        }
      }
      if (visibleInnerCount >= 2) {
        continue;
      }
    }

    const id = `live-card-${handles.length}`;
    handles.push({
      id,
      el,
      tier,
      phaseSeed: computeDeterministicSeed(`${id}-${el.tagName}-${i}`),
    });

    if (handles.length >= maxBoxes) break;
  }

  return handles;
}

/**
 * Samples live `getBoundingClientRect()` coordinates from discovered card handles using a shared
 * `AncestorSnapshotCache`, intersecting with ancestor scroll/clip bounds and rejecting any element
 * inside a collapsed accordion so Mobile APK Margins cards never float in thin air.
 */
export function sampleLiveCardBoxes(
  handles: LiveTrackedCardHandle[],
  overlayEl: HTMLElement | null,
  existingCache?: AncestorSnapshotCache
): {
  viewportWidth: number;
  viewportHeight: number;
  boxes: MeasuredDomElementBox[];
} {
  const fallbackWidth =
    typeof window !== 'undefined' ? Math.max(320, window.innerWidth) : 1200;
  const fallbackHeight =
    typeof window !== 'undefined' ? Math.max(480, window.innerHeight) : 760;

  if (!overlayEl || typeof window === 'undefined') {
    return {
      viewportWidth: fallbackWidth,
      viewportHeight: fallbackHeight,
      boxes: buildFallbackBoxes(fallbackWidth, fallbackHeight),
    };
  }

  const cache: AncestorSnapshotCache = existingCache || new WeakMap();
  const scopeRoot = overlayEl.parentElement || document.body;
  const overlayRect = overlayEl.getBoundingClientRect();
  const viewportWidth = Math.max(
    200,
    Math.round(overlayRect.width || fallbackWidth)
  );
  const viewportHeight = Math.max(
    160,
    Math.round(overlayRect.height || fallbackHeight)
  );

  const boxes: MeasuredDomElementBox[] = [];

  for (let i = 0; i < handles.length; i++) {
    const h = handles[i];
    if (!h.el.isConnected) continue;
    if (!isElementVisiblyRendered(h.el, scopeRoot, cache)) continue;

    const visibleRect = getEffectiveVisibleRect(h.el, scopeRoot, cache);
    if (!visibleRect) continue;

    const minW = h.tier === 'panel' ? 44 : 36;
    const minH = h.tier === 'panel' ? 28 : 24;
    if (visibleRect.width < minW || visibleRect.height < minH) continue;

    // Inset outer root-panel perimeter by 1px so its SVG/Canvas border trace stays crisp within overflow-hidden bounds
    const isRootPanel = h.id === 'root-panel' || h.el === scopeRoot;
    const rawRelX = visibleRect.left - overlayRect.left;
    const rawRelY = visibleRect.top - overlayRect.top;
    const relX = isRootPanel ? Math.max(1, rawRelX + 1) : rawRelX;
    const relY = isRootPanel ? Math.max(1, rawRelY + 1) : rawRelY;
    const effW = isRootPanel ? Math.max(minW, visibleRect.width - 2) : visibleRect.width;
    const effH = isRootPanel ? Math.max(minH, visibleRect.height - 2) : visibleRect.height;

    // Cull cards completely outside the visible viewport (with 16px margin)
    if (
      relX + effW < -16 ||
      relY + effH < -16 ||
      relX > viewportWidth + 16 ||
      relY > viewportHeight + 16
    ) {
      continue;
    }

    // Deduplicate near-identical overlapping rects (e.g. nested wrapper + inner card with identical bounds)
    let isDuplicate = false;
    for (let j = boxes.length - 1; j >= Math.max(0, boxes.length - 16); j--) {
      const existing = boxes[j];
      if (
        Math.abs(existing.x - relX) <= 5 &&
        Math.abs(existing.y - relY) <= 5 &&
        Math.abs(existing.width - effW) <= 8 &&
        Math.abs(existing.height - effH) <= 8
      ) {
        isDuplicate = true;
        break;
      }
    }
    if (isDuplicate) continue;

    boxes.push(
      buildMeasuredBoxFromRect(
        relX,
        relY,
        effW,
        effH,
        h.tier,
        h.id,
        h.phaseSeed
      )
    );
  }

  return {
    viewportWidth,
    viewportHeight,
    boxes,
  };
}

/**
 * Dynamically scans the incoming DOM container relative to `overlayEl` in a single memoized pass,
 * measuring the live screen-space bounding boxes of primary structural surfaces and top-level controls.
 */
export function scanIncomingDomElementBoxes(
  overlayEl: HTMLElement | null
): {
  viewportWidth: number;
  viewportHeight: number;
  boxes: MeasuredDomElementBox[];
} {
  const sharedCache: AncestorSnapshotCache = new WeakMap();
  const handles = discoverVisibleCardHandles(overlayEl, 32, sharedCache);
  return sampleLiveCardBoxes(handles, overlayEl, sharedCache);
}

function buildFallbackBoxes(
  viewportWidth: number,
  viewportHeight: number
): MeasuredDomElementBox[] {
  const padX = Math.round(viewportWidth * 0.04);
  const padY = Math.round(viewportHeight * 0.04);
  const innerW = Math.max(120, viewportWidth - padX * 2);
  const headerH = Math.min(56, Math.max(38, Math.round(viewportHeight * 0.09)));

  const boxes: MeasuredDomElementBox[] = [
    buildMeasuredBoxFromRect(padX, padY, innerW, headerH, 'panel', 'fallback-header'),
    buildMeasuredBoxFromRect(
      padX,
      padY + headerH + 12,
      innerW,
      40,
      'control',
      'fallback-search-input'
    ),
  ];

  const topY = padY + headerH + 64;
  const availH = Math.max(120, viewportHeight - topY - padY);
  const cols = viewportWidth >= 768 ? 3 : 1;
  const gap = 14;
  const colW = Math.max(80, Math.floor((innerW - gap * (cols - 1)) / cols));
  const cardH = Math.min(220, Math.max(84, Math.floor(availH * 0.48)));

  for (let c = 0; c < cols; c++) {
    const cx = padX + c * (colW + gap);
    boxes.push(
      buildMeasuredBoxFromRect(cx, topY, colW, cardH, 'panel', `fallback-card-${c}`)
    );
  }

  return boxes;
}

/**
 * Builds an extruded miter-ribbon triangle mesh (`Float32Array`) around the 8-vertex chamfered
 * perimeter of every measured card for the Mobile APK WebGL2 Prismatic 3-Layer Liquid-Glass Rim Shader.
 *
 * Each vertex has 6 floats:
 * `[posX, posY, perimProgress, crossOffset, cornerFacetFactor, phaseSeed]`
 * - `crossOffset`: `-1.0` (inner rim edge) to `+1.0` (outer rim edge), `0.0` = exact sub-pixel card border
 * - `cornerFacetFactor`: `1.0` at the 8 chamfer corner vertices and 45-degree bevels, `0.0` at edge midpoints
 */
export function buildLiquidGlassRibbonVertices(
  boxes: MeasuredDomElementBox[],
  ribbonHalfWidthPx = 2.6
): Float32Array {
  // Each of the 8 segments around a closed 8-vertex polygon is subdivided at its midpoint
  // so `cornerFacetFactor` is 1.0 at the 8 chamfer vertices and 0.0 at the 4 straight edge midpoints.
  // 8 segments * 2 sub-segments = 16 quads = 32 triangles = 96 vertices per box * 6 floats = 576 floats/box.
  const floatsPerVertex = 6;
  const subSegmentsPerBox = 16;
  const verticesPerSubSeg = 6;
  const totalFloats =
    boxes.length * subSegmentsPerBox * verticesPerSubSeg * floatsPerVertex;
  const data = new Float32Array(totalFloats);
  let offset = 0;

  // Outward unit normals for the 8 segments of the softened architectural octagon:
  // seg 0: Top (0, -1), seg 1: TR (+s, -s), seg 2: Right (1, 0), seg 3: BR (+s, +s)
  // seg 4: Bottom (0, 1), seg 5: BL (-s, +s), seg 6: Left (-1, 0), seg 7: TL (-s, -s)
  const s = 0.70710678;
  const segNormals: Point2D[] = [
    [0, -1],
    [s, -s],
    [1, 0],
    [s, s],
    [0, 1],
    [-s, s],
    [-1, 0],
    [-s, -s],
  ];

  // Miter outward normals at each of the 8 vertices v0..v7 (normalized average of adjacent segment normals)
  const vertexMiterNormals: Point2D[] = [];
  for (let i = 0; i < 8; i++) {
    const prevN = segNormals[(i + 7) % 8];
    const currN = segNormals[i];
    const mx = prevN[0] + currN[0];
    const my = prevN[1] + currN[1];
    const len = Math.hypot(mx, my) || 1;
    // Scale miter slightly (1.08) to preserve constant perpendicular ribbon thickness at 22.5° bevel turns
    vertexMiterNormals.push([(mx / len) * 1.08, (my / len) * 1.08]);
  }

  const pushVert = (
    x: number,
    y: number,
    p: number,
    cross: number,
    corner: number,
    seed: number
  ) => {
    data[offset++] = x;
    data[offset++] = y;
    data[offset++] = p;
    data[offset++] = cross;
    data[offset++] = corner;
    data[offset++] = seed;
  };

  const emitQuad = (
    ax: number,
    ay: number,
    anx: number,
    any: number,
    ap: number,
    ac: number,
    bx: number,
    by: number,
    bnx: number,
    bny: number,
    bp: number,
    bc: number,
    hw: number,
    seed: number
  ) => {
    const aInX = ax - anx * hw;
    const aInY = ay - any * hw;
    const aOutX = ax + anx * hw;
    const aOutY = ay + any * hw;

    const bInX = bx - bnx * hw;
    const bInY = by - bny * hw;
    const bOutX = bx + bnx * hw;
    const bOutY = by + bny * hw;

    // Triangle 1: aIn -> aOut -> bOut
    pushVert(aInX, aInY, ap, -1.0, ac, seed);
    pushVert(aOutX, aOutY, ap, 1.0, ac, seed);
    pushVert(bOutX, bOutY, bp, 1.0, bc, seed);

    // Triangle 2: aIn -> bOut -> bIn
    pushVert(aInX, aInY, ap, -1.0, ac, seed);
    pushVert(bOutX, bOutY, bp, 1.0, bc, seed);
    pushVert(bInX, bInY, bp, -1.0, bc, seed);
  };

  for (let b = 0; b < boxes.length; b++) {
    const box = boxes[b];
    const pts = box.perimeter;
    const vProg = box.vertexProgress;
    const hw = box.tier === 'panel' ? ribbonHalfWidthPx : ribbonHalfWidthPx * 0.85;
    const seed = box.phaseSeed;

    for (let i = 0; i < 8; i++) {
      const nextI = (i + 1) % 8;
      const p0 = pts[i];
      const p1 = pts[nextI];
      const n0 = vertexMiterNormals[i];
      const n1 = vertexMiterNormals[nextI];
      const segN = segNormals[i];

      const prog0 = vProg[i];
      const prog1 = nextI === 0 ? 1.0 : vProg[nextI];
      const midX = (p0[0] + p1[0]) * 0.5;
      const midY = (p0[1] + p1[1]) * 0.5;
      const midProg = (prog0 + prog1) * 0.5;

      // Odd segments (1: TR, 3: BR, 5: BL, 7: TL) are the 45-degree corner chamfer bevels!
      const isCornerChamferSeg = i % 2 === 1;
      const midCornerFactor = isCornerChamferSeg ? 1.0 : 0.0;

      // Sub-segment A: vertex i -> midpoint
      emitQuad(
        p0[0],
        p0[1],
        n0[0],
        n0[1],
        prog0,
        1.0, // Every chamfer vertex has cornerFactor = 1.0
        midX,
        midY,
        segN[0],
        segN[1],
        midProg,
        midCornerFactor,
        hw,
        seed
      );

      // Sub-segment B: midpoint -> vertex nextI
      emitQuad(
        midX,
        midY,
        segN[0],
        segN[1],
        midProg,
        midCornerFactor,
        p1[0],
        p1[1],
        n1[0],
        n1[1],
        prog1,
        1.0,
        hw,
        seed
      );
    }
  }

  return data.subarray(0, offset);
}

/**
 * Compiles measured DOM bounding boxes into batched 1:1 screen-space ultra-thin primary border
 * SVG path strings for Desktop `.EXE` hardware-accelerated SVG rendering.
 * Zero internal diagonal lattice lines; outlines ONLY primary borders and 45-degree corner facets.
 */
export function buildBatchedSvgPathsFromMeasuredBoxes(
  viewportWidth: number,
  viewportHeight: number,
  boxes: MeasuredDomElementBox[]
): BatchedScreenSpaceSvgPaths {
  const panelBorders: string[] = [];
  const controlBorders: string[] = [];
  const secondaryPanelBorders: string[] = [];
  const accentBorders: string[] = [];
  const perimeters: string[] = [];
  const rimHighlights: string[] = [];
  const cornerBursts: string[] = [];

  for (let i = 0; i < boxes.length; i++) {
    const box = boxes[i];
    const polyPath = box.perimeterPath;
    perimeters.push(polyPath);

    if (box.tier === 'panel') {
      if (i % 2 === 0) {
        panelBorders.push(polyPath);
      } else {
        secondaryPanelBorders.push(polyPath);
      }
    } else if (box.tier === 'control') {
      if (i % 2 === 0) {
        controlBorders.push(polyPath);
      } else {
        accentBorders.push(polyPath);
      }
    } else {
      secondaryPanelBorders.push(polyPath);
    }

    for (let j = 0; j < box.rimSegments.length; j++) {
      rimHighlights.push(polylineToSvgPath(box.rimSegments[j]));
    }

    for (let k = 0; k < box.cornerFacets.length; k++) {
      const cf = box.cornerFacets[k];
      cornerBursts.push(
        `M ${cf.vStart[0]} ${cf.vStart[1]} L ${cf.vEnd[0]} ${cf.vEnd[1]}`
      );
    }
  }

  const combinedPerimeters = perimeters.join(' ');
  const combinedRims = rimHighlights.join(' ') || combinedPerimeters;
  const combinedCornerBursts = cornerBursts.join(' ') || combinedRims;

  return {
    viewportWidth,
    viewportHeight,
    panelFacetPolygonsSvg: panelBorders.join(' ') || combinedPerimeters,
    controlFacetPolygonsSvg: controlBorders.join(' ') || combinedPerimeters,
    textFacetPolygonsSvg: secondaryPanelBorders.join(' ') || combinedPerimeters,
    accentFacetPolygonsSvg:
      accentBorders.join(' ') || controlBorders.join(' ') || combinedPerimeters,
    perimeterWireframeSvg: combinedPerimeters,
    perimeterRimHighlightsSvg: combinedRims,
    cornerFacetBurstsSvg: combinedCornerBursts,
    diagonalLatticeSvg: combinedRims,
    measuredCount: boxes.length,
    boxes,
  };
}

/**
 * Renders the Prismatic 3-Layer Emerald Liquid-Glass Rim + Travelling Corner-Facet Refraction Bursts
 * onto a 2D Canvas context for both Desktop EXE and Mobile APK 2D fallback:
 *  - Layer 1: Volumetric Emerald Sub-Surface Rim Halo (`#059669` / `#10b981`)
 *  - Layer 2: Prismatic Chromatic Liquid-Glass Bevel Core (`#38bdf8` -> `#10b981` -> `#a9f2d5` -> `#f3e5ab`)
 *  - Layer 3: Specular Diamond Filament (`#ffffff`) + Travelling 45-degree Corner-Facet Refraction Bursts
 */
export function drawSinglePassPerimeterShimmerBeam(
  ctx: CanvasRenderingContext2D,
  box: MeasuredDomElementBox,
  beamProgress: number,
  overlayAlpha: number,
  shimmerGradient?: CanvasGradient | string
): void {
  const pts = box.perimeter;
  if (pts.length < 3 || overlayAlpha <= 0.005) return;

  const totalLen = Math.max(24, box.perimeterLength);
  const clamped = Math.max(0, Math.min(1, beamProgress));
  const phase = (clamped + box.phaseSeed * 0.16) % 1;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.closePath();

  // Base ultra-thin structural emerald glass rim (0.8px)
  ctx.setLineDash([]);
  ctx.lineWidth = box.tier === 'panel' ? 0.85 : 0.75;
  ctx.strokeStyle =
    box.tier === 'panel'
      ? `rgba(16, 185, 129, ${(0.32 * overlayAlpha).toFixed(3)})`
      : `rgba(169, 242, 213, ${(0.36 * overlayAlpha).toFixed(3)})`;
  ctx.stroke();

  // Dynamic per-card prismatic gradient angled along the travelling wavefront
  const angle = (phase * Math.PI * 2) + 0.65;
  const cx = box.x + box.width * 0.5;
  const cy = box.y + box.height * 0.5;
  const r = Math.max(box.width, box.height) * 0.6;
  const prismaticGrad =
    typeof shimmerGradient === 'object' && shimmerGradient !== null
      ? shimmerGradient
      : ctx.createLinearGradient(
          cx - Math.cos(angle) * r,
          cy - Math.sin(angle) * r,
          cx + Math.cos(angle) * r,
          cy + Math.sin(angle) * r
        );

  if (typeof shimmerGradient !== 'object' || shimmerGradient === null) {
    (prismaticGrad as CanvasGradient).addColorStop(0, 'rgba(56, 189, 248, 0.92)');
    (prismaticGrad as CanvasGradient).addColorStop(0.28, 'rgba(16, 185, 129, 0.98)');
    (prismaticGrad as CanvasGradient).addColorStop(0.62, 'rgba(169, 242, 213, 1.0)');
    (prismaticGrad as CanvasGradient).addColorStop(1, 'rgba(243, 229, 171, 0.96)');
  }

  const primaryBeamLen = Math.max(48, Math.min(280, totalLen * 0.36));
  const secondaryBeamLen = Math.max(28, Math.min(160, totalLen * 0.18));
  const gap1 = Math.max(16, (totalLen - primaryBeamLen - secondaryBeamLen) * 0.5);
  const travelDistance = totalLen + primaryBeamLen;
  const dashOffset = totalLen - clamped * travelDistance;

  // LAYER 1: Intensified Volumetric Emerald Sub-Surface Caustic Rim Halo
  ctx.setLineDash([primaryBeamLen * 1.18, gap1, secondaryBeamLen * 1.1, totalLen]);
  ctx.lineDashOffset = dashOffset;
  ctx.lineWidth = box.tier === 'panel' ? 3.4 : 2.7;
  ctx.strokeStyle = `rgba(16, 185, 129, ${(0.48 * overlayAlpha).toFixed(3)})`;
  ctx.stroke();

  // LAYER 2: Prismatic Chromatic Liquid-Glass Bevel Core (High-Refraction Fresnel Dispersion)
  ctx.setLineDash([primaryBeamLen, gap1, secondaryBeamLen, totalLen]);
  ctx.lineDashOffset = dashOffset;
  ctx.lineWidth = box.tier === 'panel' ? 1.55 : 1.3;
  ctx.strokeStyle = prismaticGrad;
  ctx.globalAlpha = overlayAlpha;
  ctx.stroke();

  // LAYER 3A: Ultra-Crisp Specular Diamond Filament at Wavefront Head
  const headFilamentLen = Math.max(26, primaryBeamLen * 0.46);
  ctx.setLineDash([headFilamentLen, totalLen]);
  ctx.lineDashOffset = dashOffset - primaryBeamLen * 0.54;
  ctx.lineWidth = 0.95;
  ctx.strokeStyle = `rgba(255, 255, 255, ${(0.98 * overlayAlpha).toFixed(3)})`;
  ctx.stroke();

  // LAYER 3B: Travelling 90-Degree Architectural Corner-Wing Refraction Bursts
  ctx.setLineDash([]);
  const waveHeadNorm = clamped;
  const waveSecondaryNorm = (clamped * 1.15 + 0.5) % 1;

  for (let cIdx = 0; cIdx < box.cornerFacets.length; cIdx++) {
    const cf = box.cornerFacets[cIdx];
    const d1 = Math.abs(((waveHeadNorm - cf.progress + 1.5) % 1) - 0.5);
    const d2 = Math.abs(((waveSecondaryNorm - cf.progress + 1.5) % 1) - 0.5);
    const proximity = Math.max(
      Math.max(0, 1 - d1 / 0.24),
      Math.max(0, 1 - d2 / 0.2) * 0.82
    );
    const burstIntensity = Math.pow(proximity, 1.35) * overlayAlpha;
    if (burstIntensity <= 0.03) continue;

    // Highlight the orthogonal 90-degree corner wing segment with sharp miter geometry
    ctx.beginPath();
    ctx.moveTo(cf.vStart[0], cf.vStart[1]);
    ctx.lineTo(cf.vEnd[0], cf.vEnd[1]);
    ctx.lineWidth = 2.1;
    ctx.strokeStyle = `rgba(169, 242, 213, ${(0.94 * burstIntensity).toFixed(3)})`;
    ctx.stroke();

    ctx.lineWidth = 1.0;
    ctx.strokeStyle = `rgba(255, 255, 255, ${(0.99 * burstIntensity).toFixed(3)})`;
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Draws a progressive straight-line 2D polyline in screen-space pixel coordinates
 * at ultra-thin hairline width (`<= 1px`).
 */
export function drawScreenSpaceProgressivePolyline(
  ctx: CanvasRenderingContext2D,
  points: Point2D[],
  progress: number,
  closed = false
): void {
  const clamped = Math.max(0, Math.min(1, progress));
  if (clamped <= 0.002 || points.length < 2) return;

  const pts = closed ? [...points, points[0]] : points;
  let totalLen = 0;
  const segLens: number[] = [];

  for (let i = 0; i < pts.length - 1; i++) {
    const dx = pts[i + 1][0] - pts[i][0];
    const dy = pts[i + 1][1] - pts[i][1];
    const len = Math.hypot(dx, dy);
    segLens.push(len);
    totalLen += len;
  }

  if (totalLen <= 0.1) return;
  let remaining = totalLen * clamped;

  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);

  for (let i = 0; i < segLens.length; i++) {
    const segLen = segLens[i];
    if (remaining >= segLen) {
      ctx.lineTo(pts[i + 1][0], pts[i + 1][1]);
      remaining -= segLen;
    } else if (remaining > 0) {
      const r = remaining / Math.max(0.0001, segLen);
      ctx.lineTo(
        pts[i][0] + (pts[i + 1][0] - pts[i][0]) * r,
        pts[i][1] + (pts[i + 1][1] - pts[i][1]) * r
      );
      break;
    } else {
      break;
    }
  }
  ctx.stroke();
}

/**
 * Traces a closed straight-line screen-space polygon onto a 2D Canvas context.
 */
export function traceScreenSpacePolygon(
  ctx: CanvasRenderingContext2D,
  points: Point2D[]
): void {
  if (points.length < 3) return;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i][0], points[i][1]);
  }
  ctx.closePath();
}
