import React from 'react';
import {
  SIGIL_LOOP_FACET_PATH,
  SIGIL_INNER_APEX_FACET_PATH,
  SIGIL_LEFT_WING_FACET_PATH,
  SIGIL_RIGHT_WING_FACET_PATH,
  SIGIL_LINE_NETWORK_PATH,
  SIGIL_SPECULAR_RIBS_PATH,
} from '../utils/geometricSigilGeometry.ts';

export {
  SIGIL_LOOP_FACET_PATH,
  SIGIL_INNER_APEX_FACET_PATH,
  SIGIL_LEFT_WING_FACET_PATH,
  SIGIL_RIGHT_WING_FACET_PATH,
  SIGIL_LINE_NETWORK_PATH,
  SIGIL_SPECULAR_RIBS_PATH,
};

export interface GeometricSigilLogoProps {
  className?: string;
  idPrefix?: string;
  specularSweep?: boolean;
}

/**
 * Outer-perimeter vertex & outside-angle Fresnel crest path (432x432 space).
 * Accentuates the outermost crystal vertices so outside angles are the brightest part:
 * - Upper crown & outer-right prism corner: (214, 72) -> (332, 62) -> (356, 184)
 * - Outer-left wing tip & lower-left apex: (80, 198) -> (114, 298)
 * - Outer-right lower wing apex: (290, 192) -> (284, 278)
 */
const SIGIL_OUTER_ANGLE_FRESNEL_CREST_PATH =
  'M 214 72 L 332 62 L 356 184 M 80 198 L 114 298 M 290 192 L 284 278';

/**
 * Modern Sleek Matte-Crystal 3D Frosted Geometric Sigil (Pass 44):
 * - Zero "R" emblem geometry or legacy naming
 * - Zero radial gradients, zero circular/drop shadows, and zero offset refraction clone clutter
 * - Shading is strictly confined inside the enclosed vector facet angles (`clipPath`)
 * - Medium-frosted translucent crystal facets (`35%–55%` opacity) with balanced background diffusion
 *   and pure ice-mint to frosted emerald (`#E6FFF5 -> #A9F2D5 -> sheer emerald`) directional vector-angle shading
 * - Delicate laser-thin frosted crystal ribs (`1.85px–2.8px`) + coaxial `4.2px` anti-aliased edge cushion
 */
export const GeometricSigilLogo: React.FC<GeometricSigilLogoProps> = ({
  className = 'w-8 h-8',
  idPrefix = 'vault-sigil',
}) => {
  const sigilGeometryClipId = `${idPrefix}-sigil-geometry-clip`;
  const diffuseGlassSlabGradId = `${idPrefix}-diffuse-liquid-glass-slab`;
  const diffuseInternalSheenGradId = `${idPrefix}-diffuse-internal-sheen`;
  const refractionCausticGradId = diffuseInternalSheenGradId;
  const outerLoopGradId = `${idPrefix}-loop-facet`;
  const innerApexGradId = `${idPrefix}-apex-facet`;
  const leftWingGradId = `${idPrefix}-left-wing-facet`;
  const rightWingGradId = `${idPrefix}-right-wing-facet`;
  const rimGlowGradId = `${idPrefix}-fresnel-rim`;
  const laserTraceGradId = `${idPrefix}-laser-trace`;
  const outerAngleCrestGradId = `${idPrefix}-outer-angle-crest`;

  return (
    <svg
      viewBox="-12 -12 456 456"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      data-gpu-dpi-supersampled="zoom-independent-vector-msaa"
      data-sigil-viewbox="padded-456-uncut"
      data-sigil-glass-mode="clipped-diffuse-liquid-glass-no-outer-banding"
      data-sigil-lighting-hierarchy="outer-angles-brightest-inner-angles-recessed"
      data-sigil-schema="classic-3d-frosted-emerald-geometric-sigil"
      data-sigil-frost-profile="ethereal-medium-frosted-crystal-35-55-delicate-ribs"
      data-sigil-rib-profile="laser-thin-2px-to-3.5px-frosted-crystal"
      data-sigil-facet-translucency="medium-frosted-35-to-55-opacity"
      data-sigil-edge-cushion="coaxial-2px-to-4.5px-antialiased"
      data-sigil-modern-prism="sleek-matte-crystal-v44"
      className={`${className} select-none overflow-visible`}
      aria-hidden="true"
      shapeRendering="geometricPrecision"
      textRendering="geometricPrecision"
      imageRendering="optimizeQuality"
    >
      <defs>
        {/* Exact Sigil Vector Facet Clip Boundary — Shading Exists Strictly Inside Vector Angles */}
        <clipPath id={sigilGeometryClipId}>
          <path d={SIGIL_LOOP_FACET_PATH} />
          <path d={SIGIL_INNER_APEX_FACET_PATH} />
          <path d={SIGIL_LEFT_WING_FACET_PATH} />
          <path d={SIGIL_RIGHT_WING_FACET_PATH} />
        </clipPath>

        {/* Sheer Frosted Ice-Mint Diffusion Under-Layer (Strictly Clipped Inside Vector Angles) */}
        <linearGradient id={diffuseGlassSlabGradId} x1="12%" y1="6%" x2="88%" y2="94%">
          <stop offset="0%" stopColor="#E6FFF5" stopOpacity="0.16" />
          <stop offset="48%" stopColor="#A9F2D5" stopOpacity="0.11" />
          <stop offset="100%" stopColor="#10B981" stopOpacity="0.14" />
        </linearGradient>

        {/* Frosted Internal Transmittance Sheen (Pure Linear Axial Diffusion, Zero Radial Rings) */}
        <linearGradient id={refractionCausticGradId} x1="6%" y1="8%" x2="94%" y2="92%">
          <stop offset="0%" stopColor="#E6FFF5" stopOpacity="0.28" />
          <stop offset="40%" stopColor="#A9F2D5" stopOpacity="0.20" />
          <stop offset="76%" stopColor="#6EE7B7" stopOpacity="0.15" />
          <stop offset="100%" stopColor="#10B981" stopOpacity="0.14" />
        </linearGradient>

        {/* 1. Outer Loop Vector Facet (Brightest at Outer Crown (336, 66) -> Sheer Emerald at Inner Nexus (196, 196)) */}
        <linearGradient
          id={outerLoopGradId}
          gradientUnits="userSpaceOnUse"
          x1="336"
          y1="66"
          x2="196"
          y2="196"
        >
          <stop offset="0%" stopColor="#E6FFF5" stopOpacity="0.52" />
          <stop offset="48%" stopColor="#A9F2D5" stopOpacity="0.42" />
          <stop offset="100%" stopColor="#10B981" stopOpacity="0.35" />
        </linearGradient>

        {/* 2. Inner Apex Vector Facet (Brightest at Upper-Right Apex (302, 98) -> Sheer Emerald at Inner Nexus (196, 196)) */}
        <linearGradient
          id={innerApexGradId}
          gradientUnits="userSpaceOnUse"
          x1="302"
          y1="98"
          x2="196"
          y2="196"
        >
          <stop offset="0%" stopColor="#E6FFF5" stopOpacity="0.55" />
          <stop offset="50%" stopColor="#A9F2D5" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#34D399" stopOpacity="0.38" />
        </linearGradient>

        {/* 3. Left Wing Vector Facet (Brightest at Outer Left Vertex (88, 248) -> Sheer Emerald at Inner Nexus (196, 196)) */}
        <linearGradient
          id={leftWingGradId}
          gradientUnits="userSpaceOnUse"
          x1="88"
          y1="248"
          x2="196"
          y2="196"
        >
          <stop offset="0%" stopColor="#E6FFF5" stopOpacity="0.50" />
          <stop offset="50%" stopColor="#A9F2D5" stopOpacity="0.41" />
          <stop offset="100%" stopColor="#10B981" stopOpacity="0.35" />
        </linearGradient>

        {/* 4. Right Wing Vector Facet (Brightest at Outer Lower-Right Vertex (284, 278) -> Sheer Emerald at Inner Nexus (196, 196)) */}
        <linearGradient
          id={rightWingGradId}
          gradientUnits="userSpaceOnUse"
          x1="284"
          y1="278"
          x2="196"
          y2="196"
        >
          <stop offset="0%" stopColor="#E6FFF5" stopOpacity="0.48" />
          <stop offset="50%" stopColor="#A9F2D5" stopOpacity="0.40" />
          <stop offset="100%" stopColor="#10B981" stopOpacity="0.35" />
        </linearGradient>

        {/* Delicate 3D Frosted Crystal Rib Fresnel Gradient (Opaque Uniform Emerald-Mint Across Crossings) */}
        <linearGradient id={rimGlowGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#A9F2D5" stopOpacity="1" />
          <stop offset="48%" stopColor="#6EE7B7" stopOpacity="1" />
          <stop offset="82%" stopColor="#34D399" stopOpacity="1" />
          <stop offset="100%" stopColor="#A9F2D5" stopOpacity="1" />
        </linearGradient>

        {/* Laser-Thin Coaxial Emerald Core Trace (#A9F2D5 -> #6EE7B7, Zero White Crossing Glare) */}
        <linearGradient id={laserTraceGradId} x1="0%" y1="0%" x2="90%" y2="90%">
          <stop offset="0%" stopColor="#A9F2D5" stopOpacity="0.92" />
          <stop offset="50%" stopColor="#6EE7B7" stopOpacity="0.84" />
          <stop offset="100%" stopColor="#A9F2D5" stopOpacity="0.90" />
        </linearGradient>

        {/* Outside-Angle Emerald Specular Fresnel Crest */}
        <linearGradient id={outerAngleCrestGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#A9F2D5" stopOpacity="0.90" />
          <stop offset="50%" stopColor="#6EE7B7" stopOpacity="0.82" />
          <stop offset="100%" stopColor="#A9F2D5" stopOpacity="0.86" />
        </linearGradient>
      </defs>

      {/* Plane -1: Vector-Angle-Clipped Sheer Matte Frosted Volume (Zero Offset Clone Clutter) */}
      <g
        data-testid="sigil-clipped-diffuse-liquid-glass"
        clipPath={`url(#${sigilGeometryClipId})`}
      >
        <rect
          x="-12"
          y="-12"
          width="456"
          height="456"
          fill={`url(#${diffuseGlassSlabGradId})`}
        />

        <polygon
          points="24,0 286,0 432,292 432,432 148,432 0,164"
          fill={`url(#${refractionCausticGradId})`}
        />
      </g>

      {/* Plane 0: Medium-Frosted Translucent Crystal Facets (35%–55% Opacity, Zero Internal Seam Double-Strokes) */}
      <path
        d={SIGIL_LOOP_FACET_PATH}
        fill={`url(#${outerLoopGradId})`}
      />
      <path
        data-testid="sigil-inner-angle-recess-cavity"
        d={SIGIL_INNER_APEX_FACET_PATH}
        fill={`url(#${innerApexGradId})`}
      />
      <path
        d={SIGIL_LEFT_WING_FACET_PATH}
        fill={`url(#${leftWingGradId})`}
      />
      <path
        d={SIGIL_RIGHT_WING_FACET_PATH}
        fill={`url(#${rightWingGradId})`}
      />

      {/* Plane +0.5: Soft Anti-Aliased Frosted Edge Feather Cushion (4.5px Coaxial Sub-Pixel Anti-Aliasing Envelope) */}
      <path
        data-testid="sigil-antialiased-edge-cushion"
        d={SIGIL_LINE_NETWORK_PATH}
        fill="none"
        stroke="#6EE7B7"
        strokeOpacity="0.34"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Plane +1: Delicate 5-Stroke Laser-Thin Frosted Emerald Wireframe Ribs (3.2px, Coaxial Zero Offset) */}
      <path
        d={SIGIL_LINE_NETWORK_PATH}
        fill="none"
        stroke={`url(#${rimGlowGradId})`}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Plane +2: Coaxial Emerald Core Luminance Ribs (2.0px, Strictly Coaxial Through I_R=(290,192)) */}
      <path
        data-testid="sigil-specular-edge-luminance"
        d={SIGIL_SPECULAR_RIBS_PATH}
        fill="none"
        stroke={`url(#${laserTraceGradId})`}
        strokeWidth="2.0"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Plane +3: Outside-Angle Emerald Specular Fresnel Crest (2.4px, Coaxial Zero Sub-Pixel Shift) */}
      <path
        data-testid="sigil-outer-angle-fresnel-crest"
        d={SIGIL_OUTER_ANGLE_FRESNEL_CREST_PATH}
        fill="none"
        stroke={`url(#${outerAngleCrestGradId})`}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Plane +4: Crisp Precision Central Nexus Anchor Diamond at N=(196, 196) */}
      <path
        data-testid="sigil-nexus-precision-diamond"
        d="M 196 191.5 L 200.5 196 L 196 200.5 L 191.5 196 Z"
        fill="#A9F2D5"
        fillOpacity="0.88"
      />
    </svg>
  );
};

export interface AngularSigilKeyIconProps {
  className?: string;
  idPrefix?: string;
}

/**
 * Minimalist Unfilled Line-Traced Angular Key Icon (#E6FFF5 primary laser stroke
 * with subtle #A9F2D5 inner bow trace and zero interior fill).
 */
export const AngularSigilKeyIcon: React.FC<AngularSigilKeyIconProps> = ({
  className = 'w-6 h-6',
}) => {
  return (
    <svg
      viewBox="0 0 120 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      data-testid="angular-sigil-key-icon"
      className={`${className} select-none overflow-visible`}
      aria-hidden="true"
      shapeRendering="geometricPrecision"
    >
      {/* Outer Angular Hexagon Key Bow — Traced Line Only, Zero Fill */}
      <path
        d="M 12 32 L 21 15 L 39 15 L 48 32 L 39 49 L 21 49 Z"
        fill="none"
        stroke="#E6FFF5"
        strokeWidth="1.6"
        strokeLinejoin="miter"
      />

      {/* Inner Hollow Hexagon Bow Aperture — Subtle #A9F2D5 Luminance, Zero Fill */}
      <path
        d="M 20.5 32 L 25.25 23 L 34.75 23 L 39.5 32 L 34.75 41 L 25.25 41 Z"
        fill="none"
        stroke="#A9F2D5"
        strokeOpacity="0.88"
        strokeWidth="1.2"
        strokeLinejoin="miter"
      />

      {/* Clean Straight Key Shaft & Two-Tooth Key Bit — Traced Lines Only, Zero Fill */}
      <path
        d="M 48 32 L 108 32 L 108 45 L 100 45 L 100 32 M 85 32 L 85 42 L 77 42 L 77 32"
        fill="none"
        stroke="#E6FFF5"
        strokeWidth="1.6"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
    </svg>
  );
};
