/**
 * Modernized 5-Stroke Crystal Prism Silhouette Geometry (432x432 Coordinate Space, Pass 44)
 * - Central intersection nexus: N = (196, 196), Secondary right axis intersection: I_R = (290, 192)
 * - Stroke 1 (Lower stem + sleeker upper-right prism crown): B_TIP (184, 378) -> N (196, 196) -> T_L (214, 72) -> T_R (332, 62) -> M_R (356, 184)
 * - Stroke 2 (Continuous horizontal crossbar + left wing outer edge): M_R (356, 184) -> I_R (290, 192) -> N (196, 196) -> L_TOP (80, 198) -> L_BOT (114, 298)
 * - Stroke 3 (SW-to-NE diagonal through nexus to inner prism apex): L_BOT (114, 298) -> N (196, 196) -> A_R (302, 98)
 * - Stroke 4 (Near-vertical inner chord): A_R (302, 98) -> I_R (290, 192) -> R_BOT (284, 278)
 * - Stroke 5 (SE-to-NW diagonal through nexus to open upper-left ray): R_BOT (284, 278) -> N (196, 196) -> U_L (124, 134)
 */

export const SIGIL_PRISM_COORDS = {
  N: [196, 196],
  T_L: [214, 72],
  T_R: [332, 62],
  M_R: [356, 184],
  A_R: [302, 98],
  I_R: [290, 192],
  L_TOP: [80, 198],
  L_BOT: [114, 298],
  R_BOT: [284, 278],
  B_TIP: [184, 378],
  U_L: [124, 134],
} as const;

export const SIGIL_LOOP_FACET_PATH =
  'M 214 72 L 332 62 L 356 184 L 290 192 L 302 98 L 196 196 Z';

export const SIGIL_INNER_APEX_FACET_PATH =
  'M 196 196 L 302 98 L 290 192 Z';

export const SIGIL_LEFT_WING_FACET_PATH =
  'M 80 198 L 196 196 L 114 298 Z';

export const SIGIL_RIGHT_WING_FACET_PATH =
  'M 196 196 L 290 192 L 284 278 Z';

export const SIGIL_OPEN_RAYS_PATH =
  'M 196 196 L 124 134 M 196 196 L 184 378';

export const SIGIL_ALL_FACETS_PATH = `${SIGIL_LOOP_FACET_PATH} ${SIGIL_INNER_APEX_FACET_PATH} ${SIGIL_LEFT_WING_FACET_PATH} ${SIGIL_RIGHT_WING_FACET_PATH}`;

export const SIGIL_LINE_NETWORK_PATH =
  'M 184 378 L 196 196 L 214 72 L 332 62 L 356 184 L 290 192 L 196 196 L 80 198 L 114 298 L 196 196 L 302 98 L 290 192 L 284 278 L 196 196 L 124 134';

export const SIGIL_SPECULAR_RIBS_PATH =
  'M 214 72 L 332 62 M 80 198 L 196 196 L 290 192 L 356 184 M 114 298 L 196 196 L 302 98 M 124 134 L 196 196 L 284 278 M 214 72 L 196 196 L 184 378';

/**
 * Pre-parsed 432x432 numeric vertex arrays for zero-allocation 2D HTML5 Canvas
 * hardware-accelerated line & polygon drawing on Android APK (Skia GPU backend).
 */
export type Point2D = readonly [number, number];

export const SIGIL_LOOP_FACET_POINTS: readonly Point2D[] = [
  [214, 72],
  [332, 62],
  [356, 184],
  [290, 192],
  [302, 98],
  [196, 196],
] as const;

export const SIGIL_INNER_APEX_FACET_POINTS: readonly Point2D[] = [
  [196, 196],
  [302, 98],
  [290, 192],
] as const;

export const SIGIL_LEFT_WING_FACET_POINTS: readonly Point2D[] = [
  [80, 198],
  [196, 196],
  [114, 298],
] as const;

export const SIGIL_RIGHT_WING_FACET_POINTS: readonly Point2D[] = [
  [196, 196],
  [290, 192],
  [284, 278],
] as const;

export const SIGIL_CONTINUOUS_NETWORK_POINTS: readonly Point2D[] = [
  [184, 378],
  [196, 196],
  [214, 72],
  [332, 62],
  [356, 184],
  [290, 192],
  [196, 196],
  [80, 198],
  [114, 298],
  [196, 196],
  [302, 98],
  [290, 192],
  [284, 278],
  [196, 196],
  [124, 134],
] as const;

export const SIGIL_SPECULAR_RIB_POLYLINES: readonly (readonly Point2D[])[] = [
  [
    [214, 72],
    [332, 62],
  ],
  [
    [80, 198],
    [196, 196],
    [290, 192],
    [356, 184],
  ],
  [
    [114, 298],
    [196, 196],
    [302, 98],
  ],
  [
    [124, 134],
    [196, 196],
    [284, 278],
  ],
  [
    [214, 72],
    [196, 196],
    [184, 378],
  ],
] as const;

export const FRACTAL_OCTAGON_OUTER_POINTS: readonly Point2D[] = [
  [76, 34],
  [356, 34],
  [402, 80],
  [402, 352],
  [356, 398],
  [76, 398],
  [30, 352],
  [30, 80],
  [76, 34],
] as const;

export const FRACTAL_OCTAGON_INNER_POINTS: readonly Point2D[] = [
  [102, 60],
  [330, 60],
  [372, 102],
  [372, 330],
  [330, 372],
  [102, 372],
  [60, 330],
  [60, 102],
  [102, 60],
] as const;

export const FRACTAL_DIAMOND_POINTS: readonly Point2D[] = [
  [216, 34],
  [402, 216],
  [216, 398],
  [30, 216],
  [216, 34],
] as const;

export const FRACTAL_AXIS_CHORDS: readonly (readonly Point2D[])[] = [
  [
    [30, 80],
    [196, 196],
    [402, 80],
  ],
  [
    [30, 352],
    [196, 196],
    [402, 352],
  ],
  [
    [76, 34],
    [196, 196],
    [290, 192],
    [356, 398],
  ],
  [
    [356, 34],
    [290, 192],
    [76, 398],
  ],
] as const;

export const FRACTAL_RADIAL_FACET_POLYGONS: readonly (readonly Point2D[])[] = [
  [
    [76, 34],
    [216, 34],
    [196, 196],
    [30, 80],
  ],
  [
    [216, 34],
    [356, 34],
    [402, 80],
    [290, 192],
    [196, 196],
  ],
  [
    [30, 80],
    [196, 196],
    [30, 216],
  ],
  [
    [402, 80],
    [402, 216],
    [290, 192],
  ],
  [
    [30, 216],
    [196, 196],
    [76, 398],
    [30, 352],
  ],
  [
    [290, 192],
    [402, 216],
    [402, 352],
    [356, 398],
  ],
] as const;

/**
 * Projects a 432x432 coordinate point at a given 3D Z-plane (`zPx`) and tilt (`rotXDeg`, `rotYDeg`)
 * into 2D canvas space using perspective division, enabling hardware-accelerated 3D multi-plane
 * rendering inside a single 2D HTML5 Canvas without DOM `preserve-3d` overhead.
 */
export function project432Point3D(
  pt: Point2D,
  zPx: number,
  rotXDeg: number,
  rotYDeg: number,
  planeScale: number,
  canvasCenterX: number,
  canvasCenterY: number,
  unitScale: number
): [number, number] {
  const dx = (pt[0] - 216) * planeScale;
  const dy = (pt[1] - 216) * planeScale;
  const radX = (rotXDeg * Math.PI) / 180;
  const radY = (rotYDeg * Math.PI) / 180;

  const cosX = Math.cos(radX);
  const sinX = Math.sin(radX);
  const cosY = Math.cos(radY);
  const sinY = Math.sin(radY);

  // Rotate around X then Y
  const y1 = dy * cosX - zPx * sinX;
  const z1 = dy * sinX + zPx * cosX;
  const x2 = dx * cosY + z1 * sinY;
  const z2 = -dx * sinY + z1 * cosY;

  const fov = 960;
  const perspective = fov / Math.max(180, fov - z2);

  return [
    canvasCenterX + x2 * perspective * unitScale,
    canvasCenterY + y1 * perspective * unitScale,
  ];
}

/**
 * Draws a progressively traced straight-line polyline (`progress` in 0..1) on a 2D Canvas context
 * with sharp miter joins and square caps (strictly straight lines, zero circular arcs).
 */
export function drawProgressivePolyline3D(
  ctx: CanvasRenderingContext2D,
  points: readonly Point2D[],
  progress: number,
  zPx: number,
  rotXDeg: number,
  rotYDeg: number,
  planeScale: number,
  cx: number,
  cy: number,
  unitScale: number,
  closePolygon = false
): void {
  const clamped = Math.max(0, Math.min(1, progress));
  if (clamped <= 0.001 || points.length < 2) return;

  const projected: [number, number][] = points.map((p) =>
    project432Point3D(p, zPx, rotXDeg, rotYDeg, planeScale, cx, cy, unitScale)
  );
  if (closePolygon && projected.length > 2) {
    projected.push(projected[0]);
  }

  let totalLen = 0;
  const segLens: number[] = [];
  for (let i = 0; i < projected.length - 1; i++) {
    const seg = Math.hypot(
      projected[i + 1][0] - projected[i][0],
      projected[i + 1][1] - projected[i][1]
    );
    segLens.push(seg);
    totalLen += seg;
  }

  if (totalLen <= 0.01) return;
  let targetDist = totalLen * clamped;

  ctx.beginPath();
  ctx.moveTo(projected[0][0], projected[0][1]);

  for (let i = 0; i < segLens.length; i++) {
    const seg = segLens[i];
    const p0 = projected[i];
    const p1 = projected[i + 1];
    if (targetDist >= seg) {
      ctx.lineTo(p1[0], p1[1]);
      targetDist -= seg;
    } else {
      if (targetDist > 0) {
        const t = targetDist / Math.max(0.0001, seg);
        ctx.lineTo(p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t);
      }
      break;
    }
  }
  ctx.stroke();
}

/**
 * Traces a closed polygon path onto the 2D Canvas context (for filling or clipping).
 */
export function tracePolygonPath3D(
  ctx: CanvasRenderingContext2D,
  points: readonly Point2D[],
  zPx: number,
  rotXDeg: number,
  rotYDeg: number,
  planeScale: number,
  cx: number,
  cy: number,
  unitScale: number,
  beginNewPath = true
): void {
  if (points.length < 3) return;
  if (beginNewPath) {
    ctx.beginPath();
  }
  const first = project432Point3D(
    points[0],
    zPx,
    rotXDeg,
    rotYDeg,
    planeScale,
    cx,
    cy,
    unitScale
  );
  ctx.moveTo(first[0], first[1]);
  for (let i = 1; i < points.length; i++) {
    const pt = project432Point3D(
      points[i],
      zPx,
      rotXDeg,
      rotYDeg,
      planeScale,
      cx,
      cy,
      unitScale
    );
    ctx.lineTo(pt[0], pt[1]);
  }
  ctx.closePath();
}
