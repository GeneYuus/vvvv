/**
 * cliffordTorusShaderLibrary.ts
 * ============================================================================
 * 4D Clifford Torus -> Stereographic Dupin Cyclide 3D Solid-Field Slicing Library
 * + Zero-Lag Mobile Static-Header Default & Per-Slot Customization Registry.
 *
 * Exact Mathematical Pipeline (2D Top-Frame Animation Dictated by Rotating Torus):
 *   1. Lift 2D tiled screen coordinates (u, v) = 2*pi * uvTiled onto the isometric
 *      unit Clifford Torus in 4D Euclidean space (S^3 subset R^4):
 *        p0(u, v) = (cos u, sin u, cos v, sin v) / sqrt(2)
 *   2. Apply a smooth 6-plane 4D rotation R4(t) in SO(4):
 *        p(u, v, t) = (X, Y, Z, W) = R4(t) * p0(u, v)
 *   3. Stereographically project p(u, v, t) from S^3 into R^3 (forming the
 *      turning-inside-out 3D Dupin cyclide torus surface q(u, v, t)):
 *        q(u, v, t) = (X, Y, Z) / (d - W),   d = 1.92
 *   4. Sample a static 3D procedural solid volume F(q) on the rotating 3D torus
 *      surface q and unwrap it directly onto the 2D (u, v) viewport:
 *      - 'torus_venn_mosaic'        (00:00-00:04): 3D sphere-and-plane XOR Venn parity
 *      - 'torus_solar_caustics'     (00:05-00:09): 3D domain-warped ridged multifractal
 *      - 'torus_chromatic_contours' (00:10-00:14): 3D cellular mitosis bullseye contours
 *      - 'torus_bauhaus_patchwork'  (00:15-00:19): 3D axis-aligned cubic voxel quilt
 *
 * Keeps existing 'voronoi_polar' and 'voronoi_wave' animations 100% intact:
 *   - Replaces 'voronoi_polar' on the Lock Screen when selected with the new
 *     4D Clifford Torus animation engine.
 *   - Defaults mobile/Android workspace headers to a zero-shader palette-matched
 *     static frosted gradient (`animateMobileHeaders: false`) to eliminate mount
 *     hitches and 120Hz touch-scroll GPU contention.
 *   - Provides non-sensitive per-tab customization across 'lock_screen',
 *     'home', 'products', 'detail', 'margins', 'buyers', and 'settings'.
 * ============================================================================
 */

import { evaluateCubicBezier022_1_036_1 } from './kineticCrystalSweep.ts';
import {
  VORONOI_NUM_SEEDS,
  VORONOI_TERRACOTTA_PALETTE,
  VORONOI_WAVE_MARINE_PALETTE,
  WAVE_VORONOI_DEFAULT_SCALE,
  computeDensityScaledWaveVoronoiParams,
  createVoronoiSeedState,
  stepVoronoiSeedState,
  type VoronoiSeedState,
} from './voronoiHeaderShader.ts';

export type CliffordTorusModeId =
  | 'torus_venn_mosaic'
  | 'torus_solar_caustics'
  | 'torus_chromatic_contours'
  | 'torus_bauhaus_patchwork';

export type LegacyVoronoiModeId = 'voronoi_polar' | 'voronoi_wave';

export type BackdropAnimationId = CliffordTorusModeId | LegacyVoronoiModeId | 'none';

export type CliffordPaletteId =
  | 'emerald_obsidian'
  | 'glacial_marine'
  | 'smoked_rose_emerald'
  | 'video_authentic';

export type AppBackdropSlot =
  | 'lock_screen'
  | 'home'
  | 'products'
  | 'detail'
  | 'margins'
  | 'buyers'
  | 'settings';

export interface SlotBackdropSetting {
  animation: BackdropAnimationId;
  palette: CliffordPaletteId;
  /** Rotation speed multiplier (0.25 .. 2.5, default 1.0) */
  speed: number;
  /** Torus (u, v) tile repeat density across min viewport axis (0.75 .. 5.0, default 1.35) */
  tileScale: number;
  /** Legibility scrim opacity (0.0 .. 0.75) */
  scrimAlpha: number;
}

export interface BackdropCustomizationConfig {
  version: 1;
  /** Clifford Torus mode substituted whenever 'voronoi_polar' is selected on the Lock Screen */
  lockScreenPolarReplacement: CliffordTorusModeId;
  /** False by default so mobile/Android workspace headers render a zero-lag static frosted gradient */
  animateMobileHeaders: boolean;
  slots: Record<AppBackdropSlot, SlotBackdropSetting>;
}

export interface CliffordModeDescriptor {
  id: BackdropAnimationId;
  label: string;
  shortLabel: string;
  engine: 'clifford_torus_4d' | 'voronoi_legacy' | 'none';
  modeIndex: number;
  defaultPalette: CliffordPaletteId;
}

export interface CliffordPaletteDescriptor {
  id: CliffordPaletteId;
  label: string;
  shortLabel: string;
  previewHex: readonly [string, string, string];
}

export const BACKDROP_ANIMATION_CATALOG: readonly CliffordModeDescriptor[] = [
  {
    id: 'torus_venn_mosaic',
    label: 'Clifford Venn Mosaic',
    shortLabel: 'Venn Mosaic',
    engine: 'clifford_torus_4d',
    modeIndex: 0,
    defaultPalette: 'emerald_obsidian',
  },
  {
    id: 'torus_solar_caustics',
    label: 'Clifford Caustic Turbulence',
    shortLabel: 'Caustic Flow',
    engine: 'clifford_torus_4d',
    modeIndex: 1,
    defaultPalette: 'emerald_obsidian',
  },
  {
    id: 'torus_chromatic_contours',
    label: 'Clifford Cellular Contours',
    shortLabel: 'Cell Contours',
    engine: 'clifford_torus_4d',
    modeIndex: 2,
    defaultPalette: 'glacial_marine',
  },
  {
    id: 'torus_bauhaus_patchwork',
    label: 'Clifford Voxel Patchwork',
    shortLabel: 'Wave Quilt',
    engine: 'clifford_torus_4d',
    modeIndex: 3,
    defaultPalette: 'smoked_rose_emerald',
  },
  {
    id: 'voronoi_polar',
    label: 'Polar Voronoi (Classic)',
    shortLabel: 'Polar Voronoi',
    engine: 'voronoi_legacy',
    modeIndex: -1,
    defaultPalette: 'emerald_obsidian',
  },
  {
    id: 'voronoi_wave',
    label: 'Wave Voronoi (Glacial)',
    shortLabel: 'Wave Voronoi',
    engine: 'voronoi_legacy',
    modeIndex: -2,
    defaultPalette: 'glacial_marine',
  },
  {
    id: 'none',
    label: 'Static Frosted Glass',
    shortLabel: 'Static',
    engine: 'none',
    modeIndex: -3,
    defaultPalette: 'emerald_obsidian',
  },
] as const;

export const CLIFFORD_PALETTE_OPTIONS: readonly CliffordPaletteDescriptor[] = [
  {
    id: 'emerald_obsidian',
    label: 'Frosted Emerald',
    shortLabel: 'Emerald',
    previewHex: ['#071711', '#10B981', '#A9F2D5'],
  },
  {
    id: 'glacial_marine',
    label: 'Glacial Marine',
    shortLabel: 'Marine',
    previewHex: ['#1D3B5E', '#4E8BA7', '#D5EDF9'],
  },
  {
    id: 'smoked_rose_emerald',
    label: 'Rose & Emerald',
    shortLabel: 'Rose',
    previewHex: ['#2E1724', '#10B981', '#FBD0E8'],
  },
  {
    id: 'video_authentic',
    label: 'Studio Chromatic',
    shortLabel: 'Chromatic',
    previewHex: ['#08245A', '#14C8A8', '#FFB85C'],
  },
] as const;

export const APP_BACKDROP_SLOTS: readonly { slot: AppBackdropSlot; label: string }[] = [
  { slot: 'lock_screen', label: 'Lock Screen' },
  { slot: 'home', label: 'Home' },
  { slot: 'products', label: 'Products' },
  { slot: 'margins', label: 'Margins' },
  { slot: 'buyers', label: 'Buyers' },
  { slot: 'settings', label: 'Settings' },
] as const;

/**
 * 8-swatch RGB palettes (normalized 0..1 floats, flattened 24 floats = 8 * vec3).
 * For Mode 2 ('torus_chromatic_contours'), indices 0..7 map radially from outer
 * background [0/7] -> rim [6] -> electric filament [1] -> dark moat [2] ->
 * inner ring [3] -> bright halo [4] -> nucleus [5].
 */
export const CLIFFORD_PALETTE_SWATCHES: Record<
  CliffordPaletteId,
  Record<CliffordTorusModeId, readonly [number, number, number][]>
> = {
  emerald_obsidian: {
    torus_venn_mosaic: [
      [0.027, 0.090, 0.067], // #071711 Smoked Obsidian
      [0.059, 0.239, 0.180], // #0F3D2E Deep Emerald
      [0.063, 0.725, 0.506], // #10B981 Prism Emerald
      [0.663, 0.949, 0.835], // #A9F2D5 Luminous Mint
      [0.176, 0.416, 0.369], // #2D6A5E Jade Slate
      [0.831, 0.894, 0.871], // #D4E4DE Silver Frost
      [0.106, 0.325, 0.255], // #1B5341 Moss Glass
      [0.016, 0.043, 0.031], // #040B08 Deep Abyss
    ],
    torus_solar_caustics: [
      [0.016, 0.043, 0.031],
      [0.035, 0.118, 0.086],
      [0.059, 0.255, 0.188],
      [0.075, 0.467, 0.341],
      [0.165, 0.690, 0.518],
      [0.490, 0.886, 0.745],
      [0.745, 0.969, 0.882],
      [0.925, 1.000, 0.969],
    ],
    torus_chromatic_contours: [
      [0.043, 0.149, 0.114], // [0] Outer Emerald Matrix
      [0.369, 0.890, 0.725], // [1] Mint-Cyan Filament
      [0.012, 0.039, 0.027], // [2] Deep Obsidian Moat
      [0.063, 0.482, 0.353], // [3] Inner Jade Ring
      [0.663, 0.949, 0.835], // [4] Luminous Mint Halo
      [0.918, 0.992, 0.965], // [5] Ice-Mint Nucleus
      [0.169, 0.408, 0.365], // [6] Outer Rim
      [0.067, 0.220, 0.169], // [7] Interstitial Shimmer
    ],
    torus_bauhaus_patchwork: [
      [0.035, 0.110, 0.082],
      [0.075, 0.255, 0.192],
      [0.149, 0.408, 0.337],
      [0.318, 0.635, 0.525],
      [0.663, 0.949, 0.835],
      [0.529, 0.659, 0.616],
      [0.212, 0.333, 0.294],
      [0.020, 0.055, 0.041],
    ],
  },
  glacial_marine: {
    torus_venn_mosaic: [
      [0.114, 0.231, 0.369], // #1D3B5E
      [0.173, 0.361, 0.529], // #2C5C87
      [0.392, 0.486, 0.545], // #647C8B
      [0.306, 0.545, 0.655], // #4E8BA7
      [0.549, 0.753, 0.839], // #8CC0D6
      [0.835, 0.929, 0.976], // #D5EDF9
      [0.224, 0.443, 0.600], // #397199
      [0.051, 0.129, 0.216], // #0D2137
    ],
    torus_solar_caustics: [
      [0.035, 0.090, 0.157],
      [0.078, 0.176, 0.298],
      [0.145, 0.314, 0.482],
      [0.247, 0.482, 0.631],
      [0.439, 0.682, 0.796],
      [0.682, 0.855, 0.933],
      [0.855, 0.949, 0.988],
      [0.957, 0.992, 1.000],
    ],
    torus_chromatic_contours: [
      [0.145, 0.298, 0.467], // [0] Outer Marine
      [0.549, 0.855, 0.961], // [1] Ice-Cyan Filament
      [0.039, 0.094, 0.165], // [2] Deep Trench Moat
      [0.235, 0.482, 0.667], // [3] Inner Cerulean
      [0.745, 0.929, 0.980], // [4] Glacial Halo
      [0.949, 0.992, 1.000], // [5] Polar Core
      [0.306, 0.545, 0.655], // [6] Outer Rim
      [0.196, 0.388, 0.569], // [7] Interstitial Wave
    ],
    torus_bauhaus_patchwork: [
      [0.082, 0.176, 0.286],
      [0.165, 0.329, 0.490],
      [0.306, 0.545, 0.655],
      [0.392, 0.486, 0.545],
      [0.549, 0.753, 0.839],
      [0.780, 0.882, 0.933],
      [0.235, 0.392, 0.510],
      [0.043, 0.102, 0.173],
    ],
  },
  smoked_rose_emerald: {
    torus_venn_mosaic: [
      [0.055, 0.027, 0.043],
      [0.180, 0.090, 0.141],
      [0.059, 0.239, 0.180],
      [0.663, 0.949, 0.835],
      [0.984, 0.812, 0.910],
      [0.376, 0.255, 0.341],
      [0.129, 0.349, 0.278],
      [0.024, 0.059, 0.047],
    ],
    torus_solar_caustics: [
      [0.039, 0.020, 0.031],
      [0.125, 0.055, 0.098],
      [0.259, 0.122, 0.200],
      [0.129, 0.376, 0.302],
      [0.443, 0.761, 0.651],
      [0.835, 0.722, 0.820],
      [0.984, 0.839, 0.918],
      [0.992, 0.953, 0.976],
    ],
    torus_chromatic_contours: [
      [0.220, 0.098, 0.176], // [0] Smoked Rose Matrix
      [0.663, 0.949, 0.835], // [1] Luminous Mint Filament
      [0.039, 0.020, 0.031], // [2] Obsidian Moat
      [0.482, 0.220, 0.376], // [3] Velvet Mauve Ring
      [0.984, 0.812, 0.910], // [4] Blush Pink Halo
      [0.949, 0.992, 0.973], // [5] Ice Pearl Core
      [0.118, 0.369, 0.286], // [6] Emerald Transition
      [0.310, 0.145, 0.247], // [7] Rose Shimmer
    ],
    torus_bauhaus_patchwork: [
      [0.078, 0.043, 0.063],
      [0.220, 0.118, 0.173],
      [0.071, 0.247, 0.188],
      [0.349, 0.569, 0.486],
      [0.835, 0.659, 0.761],
      [0.984, 0.855, 0.922],
      [0.459, 0.302, 0.396],
      [0.031, 0.047, 0.043],
    ],
  },
  video_authentic: {
    torus_venn_mosaic: [
      [0.031, 0.141, 0.353], // #08245A Deep Navy
      [0.078, 0.784, 0.659], // #14C8A8 Vibrant Teal
      [0.651, 0.957, 0.863], // #A6F4DC Soft Aqua Mint
      [0.549, 0.384, 1.000], // #8C62FF Electric Lavender
      [1.000, 0.365, 0.561], // #FF5D8F Coral Rose
      [1.000, 0.722, 0.361], // #FFB85C Warm Amber
      [0.220, 0.596, 0.925], // #3898EC Cerulean Blue
      [0.043, 0.298, 0.447], // #0B4C72 Deep Petrol
    ],
    torus_solar_caustics: [
      [0.067, 0.008, 0.004], // #110201 Abyss Umber
      [0.239, 0.039, 0.008], // #3D0A02 Dark Mahogany
      [0.490, 0.110, 0.027], // #7D1C07 Deep Rust
      [0.745, 0.255, 0.082], // #BE4115 Molten Copper
      [0.918, 0.478, 0.227], // #EA7A3A Amber Flame
      [0.988, 0.737, 0.498], // #FCBC7F Warm Apricot
      [1.000, 0.902, 0.776], // #FFE6C6 Cream Gold
      [1.000, 0.976, 0.933], // #FFF9EE Incandescent Core
    ],
    torus_chromatic_contours: [
      [0.839, 0.365, 0.722], // [0] #D65DB8 Vivid Orchid Background
      [0.533, 0.910, 0.949], // [1] #88E8F2 Electric Ice Cyan Filament
      [0.196, 0.047, 0.259], // [2] #320C42 Dark Plum Moat
      [0.580, 0.220, 0.761], // [3] #9438C2 Royal Violet Inner Ring
      [0.863, 0.941, 0.275], // [4] #DCF046 Acid Lime Halo
      [0.875, 0.973, 0.949], // [5] #DFF8F2 Pale Mint Nucleus
      [0.435, 0.686, 0.949], // [6] #6FAFF2 Periwinkle Outer Rim
      [0.945, 0.490, 0.808], // [7] #F17DCE Warm Pink Matrix
    ],
    torus_bauhaus_patchwork: [
      [0.157, 0.294, 0.341], // #284B57 Slate Petrol
      [0.490, 0.616, 0.522], // #7D9D85 Muted Sage
      [0.169, 0.227, 0.118], // #2B3A1E Forest Olive
      [0.898, 0.663, 0.322], // #E5A952 Warm Ochre
      [0.722, 0.365, 0.157], // #B85D28 Burnt Sienna
      [0.478, 0.110, 0.141], // #7A1C24 Oxblood Crimson
      [0.620, 0.165, 0.408], // #9E2A68 Berry Magenta
      [0.839, 0.831, 0.769], // #D6D4C4 Warm Stone
    ],
  },
};

export function flattenPaletteSwatches(
  paletteId: CliffordPaletteId,
  modeId: CliffordTorusModeId,
  outBuffer?: Float32Array
): Float32Array {
  const target = outBuffer && outBuffer.length >= 24 ? outBuffer : new Float32Array(24);
  const swatches =
    CLIFFORD_PALETTE_SWATCHES[paletteId]?.[modeId] ??
    CLIFFORD_PALETTE_SWATCHES.emerald_obsidian.torus_venn_mosaic;
  for (let i = 0; i < 8; i++) {
    const rgb = swatches[i] ?? swatches[0];
    target[i * 3] = rgb[0];
    target[i * 3 + 1] = rgb[1];
    target[i * 3 + 2] = rgb[2];
  }
  return target;
}

function rgbFloatToCssRgba(
  rgb: readonly [number, number, number],
  scrimAlpha: number,
  alpha: number
): string {
  const sa = Math.max(0, Math.min(0.85, scrimAlpha));
  const r = Math.round((rgb[0] * (1 - sa) + 0.016 * sa) * 255);
  const g = Math.round((rgb[1] * (1 - sa) + 0.043 * sa) * 255);
  const b = Math.round((rgb[2] * (1 - sa) + 0.031 * sa) * 255);
  return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
}

/**
 * Generates a zero-GPU-shader static frosted CSS gradient matched to the active
 * slot's palette and mode. Used as:
 *   1. The default zero-lag workspace header backdrop on mobile & Android (`animateMobileHeaders === false`)
 *   2. The instant Frame-0 paint surface while desktop WebGL shaders link asynchronously in the background
 *   3. The 'none' (`Static Frosted Glass`) backdrop mode on all platforms.
 */
export function buildStaticFrostedBackdropCssGradient(
  paletteId: CliffordPaletteId,
  animationId: BackdropAnimationId,
  fadeStartFraction = 0.5,
  scrimAlpha = 0.3
): string {
  const effectivePalette: CliffordPaletteId =
    animationId === 'voronoi_wave' && paletteId === 'emerald_obsidian'
      ? 'glacial_marine'
      : paletteId;
  const referenceMode: CliffordTorusModeId = isCliffordTorusMode(animationId)
    ? animationId
    : 'torus_venn_mosaic';
  const swatches =
    CLIFFORD_PALETTE_SWATCHES[effectivePalette]?.[referenceMode] ??
    CLIFFORD_PALETTE_SWATCHES.emerald_obsidian.torus_venn_mosaic;

  const cDeep = rgbFloatToCssRgba(swatches[0], scrimAlpha + 0.12, 0.94);
  const cMidA = rgbFloatToCssRgba(swatches[1], scrimAlpha + 0.08, 0.86);
  const cAccent = rgbFloatToCssRgba(swatches[2], scrimAlpha + 0.18, 0.56);
  const cFrost = rgbFloatToCssRgba(swatches[3], scrimAlpha + 0.28, 0.34);

  if (fadeStartFraction >= 0.99) {
    return `radial-gradient(120% 90% at 18% 12%, ${cFrost} 0%, transparent 62%), radial-gradient(110% 85% at 84% 22%, ${cAccent} 0%, transparent 64%), linear-gradient(155deg, ${cMidA} 0%, ${cDeep} 58%, #030806 100%)`;
  }

  const fadeStartPct = Math.round(Math.max(20, Math.min(82, fadeStartFraction * 100)));
  const midFadePct = Math.min(94, Math.round(fadeStartPct + (96 - fadeStartPct) * 0.55));

  return [
    `linear-gradient(180deg, rgba(3, 8, 6, 0.06) 0%, rgba(3, 8, 6, 0.34) ${fadeStartPct}%, rgba(3, 8, 6, 0.82) ${midFadePct}%, #030806 96%, #030806 100%)`,
    `radial-gradient(95% 110% at 16% 0%, ${cFrost} 0%, transparent 66%)`,
    `radial-gradient(85% 95% at 82% 8%, ${cAccent} 0%, transparent 68%)`,
    `linear-gradient(112deg, ${cDeep} 0%, ${cMidA} 52%, ${cDeep} 100%)`,
  ].join(', ');
}

// ============================================================================
// PER-TAB & LOCK-SCREEN CUSTOMIZATION REGISTRY (NON-SENSITIVE UI PREFERENCES)
// ============================================================================

export const TAB_BACKDROP_STORAGE_KEY = 'rh_tab_backdrop_config_v1';
export const BACKDROP_CONFIG_CHANGED_EVENT = 'rh-backdrop-config-changed';

export function createDefaultBackdropCustomizationConfig(): BackdropCustomizationConfig {
  return {
    version: 1,
    lockScreenPolarReplacement: 'torus_venn_mosaic',
    animateMobileHeaders: false,
    slots: {
      lock_screen: {
        animation: 'torus_venn_mosaic',
        palette: 'emerald_obsidian',
        speed: 1.0,
        tileScale: 1.35,
        scrimAlpha: 0.34,
      },
      home: {
        animation: 'voronoi_polar',
        palette: 'emerald_obsidian',
        speed: 1.0,
        tileScale: 1.45,
        scrimAlpha: 0.24,
      },
      products: {
        animation: 'torus_bauhaus_patchwork',
        palette: 'emerald_obsidian',
        speed: 0.9,
        tileScale: 1.4,
        scrimAlpha: 0.28,
      },
      detail: {
        animation: 'torus_bauhaus_patchwork',
        palette: 'emerald_obsidian',
        speed: 0.9,
        tileScale: 1.4,
        scrimAlpha: 0.28,
      },
      margins: {
        animation: 'torus_chromatic_contours',
        palette: 'emerald_obsidian',
        speed: 0.9,
        tileScale: 1.35,
        scrimAlpha: 0.30,
      },
      buyers: {
        animation: 'voronoi_polar',
        palette: 'emerald_obsidian',
        speed: 1.0,
        tileScale: 1.45,
        scrimAlpha: 0.26,
      },
      settings: {
        animation: 'voronoi_wave',
        palette: 'glacial_marine',
        speed: 1.0,
        tileScale: 1.4,
        scrimAlpha: 0.30,
      },
    },
  };
}

const VALID_ANIMATION_IDS = new Set<BackdropAnimationId>([
  'torus_venn_mosaic',
  'torus_solar_caustics',
  'torus_chromatic_contours',
  'torus_bauhaus_patchwork',
  'voronoi_polar',
  'voronoi_wave',
  'none',
]);

const VALID_PALETTE_IDS = new Set<CliffordPaletteId>([
  'emerald_obsidian',
  'glacial_marine',
  'smoked_rose_emerald',
  'video_authentic',
]);

const VALID_TORUS_MODES = new Set<CliffordTorusModeId>([
  'torus_venn_mosaic',
  'torus_solar_caustics',
  'torus_chromatic_contours',
  'torus_bauhaus_patchwork',
]);

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? val : fallback;
  return Math.min(max, Math.max(min, n));
}

export function isCliffordTorusMode(id: string): id is CliffordTorusModeId {
  return VALID_TORUS_MODES.has(id as CliffordTorusModeId);
}

export function loadBackdropCustomizationConfig(
  storage?: Pick<Storage, 'getItem'> | null
): BackdropCustomizationConfig {
  const defaults = createDefaultBackdropCustomizationConfig();
  const store =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined' && window.localStorage
        ? window.localStorage
        : null;
  if (!store) return defaults;

  try {
    const raw = store.getItem(TAB_BACKDROP_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<BackdropCustomizationConfig>;
    if (!parsed || typeof parsed !== 'object') return defaults;

    const replacement = VALID_TORUS_MODES.has(
      parsed.lockScreenPolarReplacement as CliffordTorusModeId
    )
      ? (parsed.lockScreenPolarReplacement as CliffordTorusModeId)
      : defaults.lockScreenPolarReplacement;

    const animateMobileHeaders =
      typeof parsed.animateMobileHeaders === 'boolean'
        ? parsed.animateMobileHeaders
        : defaults.animateMobileHeaders;

    const nextSlots = { ...defaults.slots };
    for (const { slot } of APP_BACKDROP_SLOTS) {
      const candidate = parsed.slots?.[slot];
      if (!candidate || typeof candidate !== 'object') continue;
      const fallback = defaults.slots[slot];
      nextSlots[slot] = {
        animation: VALID_ANIMATION_IDS.has(candidate.animation)
          ? candidate.animation
          : fallback.animation,
        palette: VALID_PALETTE_IDS.has(candidate.palette) ? candidate.palette : fallback.palette,
        speed: clampNum(candidate.speed, 0.25, 2.5, fallback.speed),
        tileScale: clampNum(candidate.tileScale, 0.75, 5.0, fallback.tileScale),
        scrimAlpha: clampNum(candidate.scrimAlpha, 0.0, 0.75, fallback.scrimAlpha),
      };
    }
    nextSlots.detail = { ...nextSlots.products };

    return {
      version: 1,
      lockScreenPolarReplacement: replacement,
      animateMobileHeaders,
      slots: nextSlots,
    };
  } catch {
    return defaults;
  }
}

export function saveBackdropCustomizationConfig(
  config: BackdropCustomizationConfig,
  storage?: Pick<Storage, 'setItem'> | null
): void {
  const store =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined' && window.localStorage
        ? window.localStorage
        : null;
  if (!store) return;
  try {
    store.setItem(TAB_BACKDROP_STORAGE_KEY, JSON.stringify(config));
    if (storage === undefined && typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(BACKDROP_CONFIG_CHANGED_EVENT, {
          detail: { config },
        })
      );
    }
  } catch {
    // Ignore quota or sandboxed storage restrictions cleanly
  }
}

export function resetBackdropCustomizationConfig(
  storage?: Pick<Storage, 'setItem'> | null
): BackdropCustomizationConfig {
  const fresh = createDefaultBackdropCustomizationConfig();
  saveBackdropCustomizationConfig(fresh, storage);
  return fresh;
}

export function setMobileAnimatedHeadersEnabled(
  config: BackdropCustomizationConfig,
  enabled: boolean
): BackdropCustomizationConfig {
  return {
    ...config,
    animateMobileHeaders: Boolean(enabled),
  };
}

export function updateSlotBackdropSetting(
  config: BackdropCustomizationConfig,
  slot: AppBackdropSlot,
  patch: Partial<SlotBackdropSetting>
): BackdropCustomizationConfig {
  const targetSlot: AppBackdropSlot = slot === 'detail' ? 'products' : slot;
  const current = config.slots[targetSlot];
  const updated: SlotBackdropSetting = {
    animation:
      patch.animation && VALID_ANIMATION_IDS.has(patch.animation)
        ? patch.animation
        : current.animation,
    palette:
      patch.palette && VALID_PALETTE_IDS.has(patch.palette) ? patch.palette : current.palette,
    speed: patch.speed !== undefined ? clampNum(patch.speed, 0.25, 2.5, current.speed) : current.speed,
    tileScale:
      patch.tileScale !== undefined
        ? clampNum(patch.tileScale, 0.75, 5.0, current.tileScale)
        : current.tileScale,
    scrimAlpha:
      patch.scrimAlpha !== undefined
        ? clampNum(patch.scrimAlpha, 0.0, 0.75, current.scrimAlpha)
        : current.scrimAlpha,
  };

  const nextSlots: Record<AppBackdropSlot, SlotBackdropSetting> = {
    ...config.slots,
    [targetSlot]: updated,
  };
  if (targetSlot === 'products') {
    nextSlots.detail = { ...updated };
  }

  return {
    ...config,
    lockScreenPolarReplacement:
      targetSlot === 'lock_screen' && isCliffordTorusMode(updated.animation)
        ? updated.animation
        : config.lockScreenPolarReplacement,
    slots: nextSlots,
  };
}

export interface ResolvedSlotBackdrop extends SlotBackdropSetting {
  modeIndex: number;
  usesCliffordTorusEngine: boolean;
  usesLegacyVoronoiEngine: boolean;
  renderStaticFrostedGradient: boolean;
  pauseWhenMorphSettled: boolean;
  staticCssGradient: string;
}

export function mapWorkspacePageToBackdropSlot(
  activePage: 'stash' | 'products' | 'margins' | 'customers' | 'settings' | string,
  activeView?: 'dashboard' | 'detail' | string
): AppBackdropSlot {
  if (activeView === 'detail') return 'products';
  switch (activePage) {
    case 'stash':
    case 'home':
      return 'home';
    case 'products':
      return 'products';
    case 'margins':
      return 'margins';
    case 'customers':
    case 'buyers':
      return 'buyers';
    case 'settings':
      return 'settings';
    default:
      return 'home';
  }
}

/**
 * Resolves the effective animation for any slot ('lock_screen' or workspace tab):
 * - When 'lock_screen' receives legacyPreset === 'voronoi_polar' (or its slot is set to
 *   'voronoi_polar'), it automatically substitutes `config.lockScreenPolarReplacement`
 *   (the 4D Clifford Torus animation) while keeping Polar & Wave Voronoi intact for
 *   workspace tabs.
 * - On mobile/Android workspace headers (`options.isMobileViewport === true` and
 *   `slot !== 'lock_screen'`):
 *     - When `options.mobileHeaderMode === 'morph-and-rest'` (active banner host default),
 *       mounts the unified mathematical shader (`renderStaticFrostedGradient = false`) and
 *       sets `pauseWhenMorphSettled = !config.animateMobileHeaders` so switching pages plays
 *       the smooth 580ms mathematical morph and then parks rAF at 0.0ms idle/scroll cost.
 *     - When `options.mobileHeaderMode` is omitted or `'static'`, preserves legacy
 *       `renderStaticFrostedGradient = true` when `!config.animateMobileHeaders`.
 */
export function resolveEffectiveSlotBackdrop(
  slot: AppBackdropSlot,
  config: BackdropCustomizationConfig,
  legacyLockPresetOverride?: string,
  options?: {
    isMobileViewport?: boolean;
    fadeStartFraction?: number;
    mobileHeaderMode?: 'static' | 'morph-and-rest' | 'continuous';
  }
): ResolvedSlotBackdrop {
  const defaults = createDefaultBackdropCustomizationConfig();
  const canonicalSlot: AppBackdropSlot = slot === 'detail' ? 'products' : slot;
  const base = config.slots[canonicalSlot] ?? defaults.slots[canonicalSlot];
  let effectiveAnimation = base.animation;

  if (canonicalSlot === 'lock_screen') {
    if (legacyLockPresetOverride && isCliffordTorusMode(legacyLockPresetOverride)) {
      effectiveAnimation = legacyLockPresetOverride;
    } else if (legacyLockPresetOverride === 'voronoi_wave') {
      effectiveAnimation = 'voronoi_wave';
    } else if (legacyLockPresetOverride === 'none' || base.animation === 'none') {
      effectiveAnimation = 'none';
    } else if (
      legacyLockPresetOverride === 'voronoi_polar' ||
      effectiveAnimation === 'voronoi_polar'
    ) {
      effectiveAnimation = config.lockScreenPolarReplacement;
    }
  }

  const descriptor =
    BACKDROP_ANIMATION_CATALOG.find((item) => item.id === effectiveAnimation) ??
    BACKDROP_ANIMATION_CATALOG[0];

  const isMobileWorkspaceSlot =
    slot !== 'lock_screen' && Boolean(options?.isMobileViewport);
  const mobileMode = options?.mobileHeaderMode ?? 'static';

  const isMobileStaticHeader =
    isMobileWorkspaceSlot &&
    !config.animateMobileHeaders &&
    mobileMode === 'static';

  const renderStaticFrostedGradient =
    descriptor.engine === 'none' || isMobileStaticHeader;

  const pauseWhenMorphSettled =
    !renderStaticFrostedGradient &&
    isMobileWorkspaceSlot &&
    !config.animateMobileHeaders &&
    mobileMode === 'morph-and-rest';

  const fadeStart =
    options?.fadeStartFraction ?? (slot === 'lock_screen' ? 1.0 : 0.5);

  return {
    ...base,
    animation: effectiveAnimation,
    modeIndex: descriptor.modeIndex,
    usesCliffordTorusEngine:
      !renderStaticFrostedGradient && descriptor.engine === 'clifford_torus_4d',
    usesLegacyVoronoiEngine:
      !renderStaticFrostedGradient && descriptor.engine === 'voronoi_legacy',
    renderStaticFrostedGradient,
    pauseWhenMorphSettled,
    staticCssGradient: buildStaticFrostedBackdropCssGradient(
      base.palette,
      effectiveAnimation,
      fadeStart,
      base.scrimAlpha
    ),
  };
}

// ============================================================================
// CPU 4D CLIFFORD TORUS -> STEREOGRAPHIC R^3 DUPIN CYCLIDE KERNEL (FALLBACK/TEST)
// ============================================================================

const TAU = Math.PI * 2;
const INV_SQRT2 = Math.SQRT1_2;
const STEREO_POLE_D = 1.92;

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Vec4 {
  x: number;
  y: number;
  z: number;
  w: number;
}

export function liftToCliffordTorus4D(uNorm: number, vNorm: number): Vec4 {
  const u = uNorm * TAU;
  const v = vNorm * TAU;
  return {
    x: Math.cos(u) * INV_SQRT2,
    y: Math.sin(u) * INV_SQRT2,
    z: Math.cos(v) * INV_SQRT2,
    w: Math.sin(v) * INV_SQRT2,
  };
}

export function rotateCliffordPoint4D(p: Vec4, timeSec: number): Vec4 {
  const a1 = timeSec * 0.44;
  const a2 = timeSec * 0.31;
  const a3 = timeSec * 0.23;

  const c1 = Math.cos(a1);
  const s1 = Math.sin(a1);
  const c2 = Math.cos(a2);
  const s2 = Math.sin(a2);
  const c3 = Math.cos(a3);
  const s3 = Math.sin(a3);

  const x1 = p.x * c1 - p.w * s1;
  const w1 = p.x * s1 + p.w * c1;
  const y1 = p.y * c2 - p.z * s2;
  const z1 = p.y * s2 + p.z * c2;

  const x2 = x1 * c3 - y1 * s3;
  const y2 = x1 * s3 + y1 * c3;
  const z2 = z1 * c1 - w1 * s1;
  const w2 = z1 * s1 + w1 * c1;

  const c4 = Math.cos(a2 * 0.75);
  const s4 = Math.sin(a2 * 0.75);
  return {
    x: x2,
    y: y2 * c4 - w2 * s4,
    z: z2,
    w: y2 * s4 + w2 * c4,
  };
}

export function projectCliffordToDupin3D(p4: Vec4): Vec3 {
  const inv = 1.0 / Math.max(0.5, STEREO_POLE_D - p4.w);
  return {
    x: p4.x * inv,
    y: p4.y * inv,
    z: p4.z * inv,
  };
}

function fractCpu(x: number): number {
  return x - Math.floor(x);
}

function smoothstepCpu(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0 || 1e-6)));
  return t * t * (3 - 2 * t);
}

function hashVoxel3DCpu(ix: number, iy: number, iz: number): number {
  const h = Math.sin(ix * 127.1 + iy * 311.7 + iz * 74.7) * 43758.5453;
  return fractCpu(h);
}

function harmonicNoise3DCpu(q: Vec3): number {
  const n1 = Math.sin(q.x * 2.3 + Math.cos(q.y * 2.1 + q.z * 1.9));
  const n2 = Math.cos(q.y * 2.5 - Math.sin(q.z * 2.2 - q.x * 1.8));
  const n3 = Math.sin(q.z * 2.1 + Math.cos(q.x * 2.4 - q.y * 2.0));
  return (n1 + n2 + n3) / 3;
}

export function sampleCliffordTorusColorCpu(
  uNorm: number,
  vNorm: number,
  timeSec: number,
  mode: CliffordTorusModeId,
  palette: CliffordPaletteId
): [number, number, number] {
  const swatches = CLIFFORD_PALETTE_SWATCHES[palette][mode];
  const q = projectCliffordToDupin3D(
    rotateCliffordPoint4D(liftToCliffordTorus4D(uNorm, vNorm), timeSec)
  );

  if (mode === 'torus_venn_mosaic') {
    const s = 1.55;
    const gx = q.x * s;
    const gy = q.y * s;
    const gz = q.z * s;
    const b0 = Math.sin(gx * Math.PI) >= 0 ? 1 : 0;
    const b1 = Math.sin(gy * Math.PI) >= 0 ? 2 : 0;
    const b2 = Math.sin(gz * Math.PI) >= 0 ? 4 : 0;
    const b3 = Math.cos(gx * TAU) + Math.cos(gy * TAU) + Math.cos(gz * TAU) + 0.35 >= 0 ? 3 : 0;
    const b4 =
      Math.cos((gx + 0.5) * TAU) + Math.cos((gy + 0.5) * TAU) + Math.cos((gz + 0.5) * TAU) + 0.55 >=
      0
        ? 6
        : 0;
    const idx = (b0 ^ b1 ^ b2 ^ b3 ^ b4) & 7;
    return [...swatches[idx]] as [number, number, number];
  }

  if (mode === 'torus_solar_caustics') {
    const wx = harmonicNoise3DCpu({ x: q.x * 1.55, y: q.y * 1.55, z: q.z * 1.55 });
    const wy = harmonicNoise3DCpu({ x: q.y * 1.55 + 1.9, y: q.z * 1.55 - 1.1, z: q.x * 1.55 + 0.7 });
    const wz = harmonicNoise3DCpu({ x: q.z * 1.55 - 1.4, y: q.x * 1.55 + 2.2, z: q.y * 1.55 - 0.8 });
    const wq: Vec3 = { x: q.x * 1.95 + wx * 0.75, y: q.y * 1.95 + wy * 0.75, z: q.z * 1.95 + wz * 0.75 };
    const r1 = 1 - Math.abs(harmonicNoise3DCpu(wq));
    const r2 = 1 - Math.abs(harmonicNoise3DCpu({ x: wq.x * 2.05, y: wq.y * 2.05, z: wq.z * 2.05 }));
    const heat = Math.max(0, Math.min(0.999, Math.pow(r1 * 0.62 + r2 * 0.38, 1.4)));
    const scaled = heat * 7;
    const i0 = Math.floor(scaled);
    const i1 = Math.min(7, i0 + 1);
    const f = smoothstepCpu(0, 1, scaled - i0);
    return [
      swatches[i0][0] * (1 - f) + swatches[i1][0] * f,
      swatches[i0][1] * (1 - f) + swatches[i1][1] * f,
      swatches[i0][2] * (1 - f) + swatches[i1][2] * f,
    ];
  }

  if (mode === 'torus_chromatic_contours') {
    const s = 2.15;
    const gx = q.x * s;
    const gy = q.y * s;
    const gz = q.z * s;
    const bx = Math.floor(gx);
    const by = Math.floor(gy);
    const bz = Math.floor(gz);
    let accum = 0;
    const kSmooth = 6.4;
    for (let dz = -1; dz <= 1; dz++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const cx = bx + dx + 0.18 + 0.64 * hashVoxel3DCpu(bx + dx, by + dy, bz + dz);
          const cy = by + dy + 0.18 + 0.64 * hashVoxel3DCpu(by + dy, bz + dz, bx + dx);
          const cz = bz + dz + 0.18 + 0.64 * hashVoxel3DCpu(bz + dz, bx + dx, by + dy);
          accum += Math.exp(-kSmooth * Math.hypot(gx - cx, gy - cy, gz - cz));
        }
      }
    }
    const d = Math.max(0, Math.min(1, (-Math.log(Math.max(accum, 1e-6)) / kSmooth) * 1.48));
    if (d < 0.20) return [...swatches[5]] as [number, number, number];
    if (d < 0.30) return [...swatches[4]] as [number, number, number];
    if (d < 0.38) return [...swatches[3]] as [number, number, number];
    if (d < 0.50) return [...swatches[2]] as [number, number, number];
    if (d < 0.62) return [...swatches[1]] as [number, number, number];
    return [...swatches[0]] as [number, number, number];
  }

  const vScale = 1.72;
  const vx = Math.floor(q.x * vScale);
  const vy = Math.floor(q.y * vScale);
  const vz = Math.floor(q.z * vScale);
  const idx = Math.floor(hashVoxel3DCpu(vx, vy, vz) * 8) % 8;
  return [...swatches[idx]] as [number, number, number];
}

// ============================================================================
// WEBGL2 (#version 300 es) FULLSCREEN-TRIANGLE SHADER PIPELINE
// ============================================================================

export const CLIFFORD_TORUS_WEBGL2_VERT = `#version 300 es
precision highp float;
out vec2 vUv;
void main() {
  vec2 pos = vec2(
    (gl_VertexID == 1) ? 3.0 : -1.0,
    (gl_VertexID == 2) ? 3.0 : -1.0
  );
  vUv = 0.5 * (pos + 1.0);
  gl_Position = vec4(pos, 0.0, 1.0);
}
`;

export const BACKDROP_ENGINE_CROSS_DISSOLVE_MS = 220;
export const MATH_BACKDROP_MORPH_DURATION_MS = 580;

export type ActiveMathematicalModeId = CliffordTorusModeId | LegacyVoronoiModeId;
export type UnifiedMathModeIndex = 0 | 1 | 2 | 3 | 4 | 5;

export type ActiveBackdropEngineKind =
  | 'static-frosted-glass'
  | 'clifford-torus-4d'
  | 'voronoi-legacy';

export function animationIdToUnifiedModeIndex(
  animationId: BackdropAnimationId
): UnifiedMathModeIndex {
  switch (animationId) {
    case 'torus_venn_mosaic':
      return 0;
    case 'torus_solar_caustics':
      return 1;
    case 'torus_chromatic_contours':
      return 2;
    case 'torus_bauhaus_patchwork':
      return 3;
    case 'voronoi_polar':
      return 4;
    case 'voronoi_wave':
      return 5;
    case 'none':
    default:
      return 0;
  }
}

function writeSixColorVoronoiRampTo8Stops(
  sixColors: readonly (readonly [number, number, number])[],
  out: Float32Array
): Float32Array {
  // Maps the 6 Voronoi cell colors onto [0, 1, 3, 4, 6, 7] with smooth midpoints at [2, 5]
  // so sampleRamp8({0/7, 1/7, 3/7, 4/7, 6/7, 7/7}) hits all 6 swatches 100% identically
  // while spanning the full [0, 1] scalar domain during cross-mode mathematical morphs.
  const c0 = sixColors[0];
  const c1 = sixColors[1];
  const c2 = sixColors[2];
  const c3 = sixColors[3];
  const c4 = sixColors[4];
  const c5 = sixColors[5];
  const stops: readonly (readonly [number, number, number])[] = [
    c0,
    c1,
    [(c1[0] + c2[0]) * 0.5, (c1[1] + c2[1]) * 0.5, (c1[2] + c2[2]) * 0.5],
    c2,
    c3,
    [(c3[0] + c4[0]) * 0.5, (c3[1] + c4[1]) * 0.5, (c3[2] + c4[2]) * 0.5],
    c4,
    c5,
  ];
  for (let i = 0; i < 8; i++) {
    out[i * 3] = stops[i][0];
    out[i * 3 + 1] = stops[i][1];
    out[i * 3 + 2] = stops[i][2];
  }
  return out;
}

const CANONICAL_POLAR_TERRACOTTA_6: readonly [number, number, number][] =
  VORONOI_TERRACOTTA_PALETTE.map((c) => [
    Number((c.r / 255).toFixed(4)),
    Number((c.g / 255).toFixed(4)),
    Number((c.b / 255).toFixed(4)),
  ]);

const CANONICAL_WAVE_MARINE_6: readonly [number, number, number][] =
  VORONOI_WAVE_MARINE_PALETTE.map((c) => [
    Number((c.r / 255).toFixed(4)),
    Number((c.g / 255).toFixed(4)),
    Number((c.b / 255).toFixed(4)),
  ]);

/**
 * Resolves a normalized 8-stop RGB ramp (`Float32Array(24)`) in natural scalar potential order `0..1`
 * for any of the 6 unified mathematical modes (`0..5`) so `sampleRamp8(Phi)` evaluates color in a
 * single pass with zero RGB blending between modes.
 */
export function resolveUnified8StopPalette(
  paletteId: CliffordPaletteId,
  animationId: BackdropAnimationId,
  outBuffer?: Float32Array
): Float32Array {
  const target = outBuffer && outBuffer.length >= 24 ? outBuffer : new Float32Array(24);

  if (animationId === 'torus_chromatic_contours') {
    const raw =
      CLIFFORD_PALETTE_SWATCHES[paletteId]?.torus_chromatic_contours ??
      CLIFFORD_PALETTE_SWATCHES.emerald_obsidian.torus_chromatic_contours;
    // Monotonic center-to-outer bullseye ring order: [5, 4, 3, 2, 1, 6, 0, 7]
    const orderedIdx = [5, 4, 3, 2, 1, 6, 0, 7];
    for (let i = 0; i < 8; i++) {
      const rgb = raw[orderedIdx[i]];
      target[i * 3] = rgb[0];
      target[i * 3 + 1] = rgb[1];
      target[i * 3 + 2] = rgb[2];
    }
    return target;
  }

  if (animationId === 'voronoi_polar') {
    if (paletteId === 'emerald_obsidian') {
      return writeSixColorVoronoiRampTo8Stops(CANONICAL_POLAR_TERRACOTTA_6, target);
    }
    const custom =
      CLIFFORD_PALETTE_SWATCHES[paletteId]?.torus_venn_mosaic ??
      CLIFFORD_PALETTE_SWATCHES.emerald_obsidian.torus_venn_mosaic;
    return writeSixColorVoronoiRampTo8Stops(custom.slice(0, 6), target);
  }

  if (animationId === 'voronoi_wave') {
    if (paletteId === 'glacial_marine' || paletteId === 'emerald_obsidian') {
      return writeSixColorVoronoiRampTo8Stops(CANONICAL_WAVE_MARINE_6, target);
    }
    const custom =
      CLIFFORD_PALETTE_SWATCHES[paletteId]?.torus_venn_mosaic ??
      CLIFFORD_PALETTE_SWATCHES.glacial_marine.torus_venn_mosaic;
    return writeSixColorVoronoiRampTo8Stops(custom.slice(0, 6), target);
  }

  const modeForRamp: CliffordTorusModeId = isCliffordTorusMode(animationId)
    ? animationId
    : 'torus_venn_mosaic';
  return flattenPaletteSwatches(paletteId, modeForRamp, target);
}

function resolveCanonicalScrimParams(
  animationId: BackdropAnimationId,
  rawScrimAlpha: number
): { scrimAlpha: number; scrimColor: [number, number, number] } {
  const clamped = clampNum(rawScrimAlpha, 0.0, 0.85, 0.30);
  if (animationId === 'voronoi_polar') {
    // Classic Polar Voronoi relies primarily on the outer vertical legibility scrim so warm terracotta stays vivid
    return {
      scrimAlpha: Math.max(0.0, clamped - 0.22),
      scrimColor: [0.016, 0.043, 0.031],
    };
  }
  if (animationId === 'voronoi_wave') {
    return {
      scrimAlpha: clamped,
      scrimColor: [0.051, 0.129, 0.216], // #0D2137 legibility tint
    };
  }
  return {
    scrimAlpha: clamped,
    scrimColor: [0.016, 0.043, 0.031], // #040B08 obsidian tint
  };
}

export interface UnifiedBackdropMathMorphState {
  weightsCurrent: Float32Array;
  weightsFrom: Float32Array;
  weightsTarget: Float32Array;
  paletteCurrent: Float32Array;
  paletteFrom: Float32Array;
  paletteTarget: Float32Array;
  tileScaleCurrent: number;
  tileScaleFrom: number;
  tileScaleTarget: number;
  scrimAlphaCurrent: number;
  scrimAlphaFrom: number;
  scrimAlphaTarget: number;
  scrimColorCurrent: [number, number, number];
  scrimColorFrom: [number, number, number];
  scrimColorTarget: [number, number, number];
  targetAnimation: ActiveMathematicalModeId;
  targetPalette: CliffordPaletteId;
  morphStartTimeMs: number;
  morphProgress: number;
}

export function createUnifiedBackdropMathMorphState(init: {
  animation: BackdropAnimationId;
  palette: CliffordPaletteId;
  tileScale: number;
  scrimAlpha: number;
  scrimColorRgb?: readonly [number, number, number];
  nowMs?: number;
}): UnifiedBackdropMathMorphState {
  const effectiveAnim: ActiveMathematicalModeId =
    init.animation === 'none' ? 'torus_venn_mosaic' : init.animation;
  const idx = animationIdToUnifiedModeIndex(effectiveAnim);
  const weightsCurrent = new Float32Array(6);
  const weightsFrom = new Float32Array(6);
  const weightsTarget = new Float32Array(6);
  weightsCurrent[idx] = 1.0;
  weightsFrom[idx] = 1.0;
  weightsTarget[idx] = 1.0;

  const paletteCurrent = resolveUnified8StopPalette(init.palette, effectiveAnim);
  const paletteFrom = new Float32Array(paletteCurrent);
  const paletteTarget = new Float32Array(paletteCurrent);

  const safeTile = clampNum(init.tileScale, 0.75, 5.0, 1.35);
  const scrimDefaults = resolveCanonicalScrimParams(effectiveAnim, init.scrimAlpha);
  const scrimColor: [number, number, number] = init.scrimColorRgb
    ? [init.scrimColorRgb[0], init.scrimColorRgb[1], init.scrimColorRgb[2]]
    : scrimDefaults.scrimColor;

  return {
    weightsCurrent,
    weightsFrom,
    weightsTarget,
    paletteCurrent,
    paletteFrom,
    paletteTarget,
    tileScaleCurrent: safeTile,
    tileScaleFrom: safeTile,
    tileScaleTarget: safeTile,
    scrimAlphaCurrent: scrimDefaults.scrimAlpha,
    scrimAlphaFrom: scrimDefaults.scrimAlpha,
    scrimAlphaTarget: scrimDefaults.scrimAlpha,
    scrimColorCurrent: [...scrimColor],
    scrimColorFrom: [...scrimColor],
    scrimColorTarget: [...scrimColor],
    targetAnimation: effectiveAnim,
    targetPalette: init.palette,
    morphStartTimeMs: init.nowMs ?? 0,
    morphProgress: 1.0,
  };
}

/**
 * Smoothly retargets the 6-mode barycentric mathematical morph state from its instantaneous
 * in-flight weights and parameters (`C^0` continuous under rapid tab/theme clicking).
 */
export function retargetUnifiedBackdropMathMorphState(
  state: UnifiedBackdropMathMorphState,
  next: {
    animation: BackdropAnimationId;
    palette: CliffordPaletteId;
    tileScale: number;
    scrimAlpha: number;
    scrimColorRgb?: readonly [number, number, number];
    nowMs: number;
    /** When true (Android/mobile), commits target weights, palette, scale, and scrim in 0ms on Frame 0 */
    instantSnap?: boolean;
  }
): boolean {
  const nextAnim: ActiveMathematicalModeId =
    next.animation === 'none' ? state.targetAnimation : next.animation;
  const nextPalette = VALID_PALETTE_IDS.has(next.palette) ? next.palette : state.targetPalette;
  const nextTile = clampNum(next.tileScale, 0.75, 5.0, state.tileScaleTarget);
  const nextScrim = resolveCanonicalScrimParams(nextAnim, next.scrimAlpha);
  const nextScrimCol: [number, number, number] = next.scrimColorRgb
    ? [next.scrimColorRgb[0], next.scrimColorRgb[1], next.scrimColorRgb[2]]
    : nextScrim.scrimColor;

  const sameAnim = nextAnim === state.targetAnimation;
  const samePalette = nextPalette === state.targetPalette;
  const sameTile = Math.abs(nextTile - state.tileScaleTarget) < 1e-4;
  const sameScrim = Math.abs(nextScrim.scrimAlpha - state.scrimAlphaTarget) < 1e-4;
  if (sameAnim && samePalette && sameTile && sameScrim) {
    if (next.instantSnap && state.morphProgress < 1.0) {
      state.weightsFrom.set(state.weightsTarget);
      state.weightsCurrent.set(state.weightsTarget);
      state.paletteFrom.set(state.paletteTarget);
      state.paletteCurrent.set(state.paletteTarget);
      state.tileScaleFrom = state.tileScaleTarget;
      state.tileScaleCurrent = state.tileScaleTarget;
      state.scrimAlphaFrom = state.scrimAlphaTarget;
      state.scrimAlphaCurrent = state.scrimAlphaTarget;
      state.scrimColorFrom = [...state.scrimColorTarget];
      state.scrimColorCurrent = [...state.scrimColorTarget];
      state.morphProgress = 1.0;
      return true;
    }
    return false;
  }

  if (next.instantSnap) {
    state.weightsTarget.fill(0);
    state.weightsTarget[animationIdToUnifiedModeIndex(nextAnim)] = 1.0;
    state.weightsFrom.set(state.weightsTarget);
    state.weightsCurrent.set(state.weightsTarget);

    resolveUnified8StopPalette(nextPalette, nextAnim, state.paletteTarget);
    state.paletteFrom.set(state.paletteTarget);
    state.paletteCurrent.set(state.paletteTarget);

    state.tileScaleFrom = nextTile;
    state.tileScaleCurrent = nextTile;
    state.tileScaleTarget = nextTile;

    state.scrimAlphaFrom = nextScrim.scrimAlpha;
    state.scrimAlphaCurrent = nextScrim.scrimAlpha;
    state.scrimAlphaTarget = nextScrim.scrimAlpha;

    state.scrimColorFrom = [...nextScrimCol];
    state.scrimColorCurrent = [...nextScrimCol];
    state.scrimColorTarget = nextScrimCol;

    state.targetAnimation = nextAnim;
    state.targetPalette = nextPalette;
    state.morphStartTimeMs = next.nowMs;
    state.morphProgress = 1.0;
    return true;
  }

  state.weightsFrom.set(state.weightsCurrent);
  state.weightsTarget.fill(0);
  state.weightsTarget[animationIdToUnifiedModeIndex(nextAnim)] = 1.0;

  state.paletteFrom.set(state.paletteCurrent);
  resolveUnified8StopPalette(nextPalette, nextAnim, state.paletteTarget);

  state.tileScaleFrom = state.tileScaleCurrent;
  state.tileScaleTarget = nextTile;

  state.scrimAlphaFrom = state.scrimAlphaCurrent;
  state.scrimAlphaTarget = nextScrim.scrimAlpha;

  state.scrimColorFrom = [...state.scrimColorCurrent];
  state.scrimColorTarget = nextScrimCol;

  state.targetAnimation = nextAnim;
  state.targetPalette = nextPalette;
  state.morphStartTimeMs = next.nowMs;
  state.morphProgress = 0.0;
  return true;
}

/**
 * Advances the 6-mode barycentric mathematical morph state along the 580ms
 * `cubic-bezier(0.22, 1, 0.36, 1)` ease-out curve while strictly preserving
 * simplex partition-of-unity (`sum(weightsCurrent) === 1.0`, `w_k >= 0`).
 * When `durationMs <= 0` (Android instant switch), snaps synchronously to `1.0`.
 */
export function stepUnifiedBackdropMathMorphState(
  state: UnifiedBackdropMathMorphState,
  nowMs: number,
  durationMs = MATH_BACKDROP_MORPH_DURATION_MS
): number {
  if (state.morphProgress >= 1.0) {
    return 1.0;
  }
  const rawT =
    durationMs <= 0
      ? 1.0
      : Math.max(0, Math.min(1, (nowMs - state.morphStartTimeMs) / Math.max(1, durationMs)));
  if (rawT >= 1.0) {
    state.weightsCurrent.set(state.weightsTarget);
    state.paletteCurrent.set(state.paletteTarget);
    state.tileScaleCurrent = state.tileScaleTarget;
    state.scrimAlphaCurrent = state.scrimAlphaTarget;
    state.scrimColorCurrent = [...state.scrimColorTarget];
    state.morphProgress = 1.0;
    return 1.0;
  }

  const eased = evaluateCubicBezier022_1_036_1(rawT);
  let weightSum = 0;
  for (let i = 0; i < 6; i++) {
    const w = Math.max(
      0,
      state.weightsFrom[i] + (state.weightsTarget[i] - state.weightsFrom[i]) * eased
    );
    state.weightsCurrent[i] = w;
    weightSum += w;
  }
  if (weightSum > 1e-6) {
    const invSum = 1.0 / weightSum;
    for (let i = 0; i < 6; i++) {
      state.weightsCurrent[i] *= invSum;
    }
  } else {
    state.weightsCurrent.set(state.weightsTarget);
  }

  for (let j = 0; j < 24; j++) {
    state.paletteCurrent[j] =
      state.paletteFrom[j] + (state.paletteTarget[j] - state.paletteFrom[j]) * eased;
  }
  state.tileScaleCurrent =
    state.tileScaleFrom + (state.tileScaleTarget - state.tileScaleFrom) * eased;
  state.scrimAlphaCurrent =
    state.scrimAlphaFrom + (state.scrimAlphaTarget - state.scrimAlphaFrom) * eased;
  for (let c = 0; c < 3; c++) {
    state.scrimColorCurrent[c] =
      state.scrimColorFrom[c] + (state.scrimColorTarget[c] - state.scrimColorFrom[c]) * eased;
  }

  state.morphProgress = Number(eased.toFixed(5));
  return state.morphProgress;
}

export interface IsotropicBackdropBufferInput {
  cssWidthPx: number;
  cssHeightPx: number;
  devicePixelRatio: number;
  isFullscreenBackdrop: boolean;
  isCompactMobile?: boolean;
}

export interface IsotropicBackdropBufferResult {
  width: number;
  height: number;
  appliedScale: number;
  cssAspectRatio: number;
  bufferAspectRatio: number;
}

/**
 * Computes uniform aspect-locked framebuffer dimensions (`width / height === cssWidthPx / cssHeightPx`)
 * so wide page headers, ultrawide monitors, portrait mobile screens, and 80%–150% zoomed viewports
 * never stretch circles, bullseyes, or cubic voxels horizontally.
 */
export function computeIsotropicCliffordBufferDimensions(
  input: IsotropicBackdropBufferInput
): IsotropicBackdropBufferResult {
  const safeCssW = Math.max(1, Number(input.cssWidthPx) || 640);
  const safeCssH = Math.max(
    1,
    Number(input.cssHeightPx) || (input.isFullscreenBackdrop ? 840 : 340)
  );
  const compactMobile = Boolean(input.isCompactMobile);
  const minDpr = compactMobile ? 1.0 : 1.25;
  const maxDpr = compactMobile ? 1.75 : 2.5;
  const rawDpr = Number(input.devicePixelRatio);
  const targetDpr = Math.min(
    maxDpr,
    Math.max(minDpr, Number.isFinite(rawDpr) && rawDpr > 0 ? rawDpr : minDpr)
  );
  const maxW = input.isFullscreenBackdrop
    ? compactMobile
      ? 1080
      : 3840
    : compactMobile
      ? 960
      : 3840;
  const maxH = input.isFullscreenBackdrop
    ? compactMobile
      ? 1600
      : 2160
    : compactMobile
      ? 540
      : 1080;

  const appliedScale = Math.min(targetDpr, maxW / safeCssW, maxH / safeCssH);
  const width = Math.max(2, Math.round(safeCssW * appliedScale));
  const height = Math.max(2, Math.round(safeCssH * appliedScale));
  return {
    width,
    height,
    appliedScale: Number(appliedScale.toFixed(4)),
    cssAspectRatio: safeCssW / safeCssH,
    bufferAspectRatio: width / height,
  };
}

export interface IsotropicCliffordFramingResult {
  /** Optical center X in top-down pixel coordinates */
  centerTopXPx: number;
  /** Optical center Y in top-down pixel coordinates */
  centerTopYPx: number;
  /** Optical center Y in bottom-up WebGL gl_FragCoord coordinates */
  centerGlYPx: number;
  /** Shared scalar divisor applied identically to X and Y for strict 1:1 isotropy */
  isoRefDimPx: number;
  /** Effective zoom factor (`tileScale / isoRefDimPx`) identical on X and Y */
  uvPerPixel: number;
}

/**
 * Computes the shared scalar UV divisor (`isoRefDimPx`) and optical origin so X and Y share
 * an identical scale (`du/dx === dv/dy`, true 1:1 circular/cubic isotropy) with balanced zoomout:
 * - Full-bleed Lock Screen (`fadeStart >= 0.999`): centered at `(0.5 * W, 0.5 * H)` with balanced multi-cell zoomout.
 * - Workspace Header Ribbon (`fadeStart < 0.999`): anchored at `0.32 * H` from top (inside the visible upper band
 *   above the `0.50 * H` dissolve horizon) with geometric-mean span calibration.
 */
export function computeIsotropicCliffordFraming(
  widthPx: number,
  heightPx: number,
  fadeStartFraction: number,
  tileScale = 1.35
): IsotropicCliffordFramingResult {
  const w = Math.max(1, Number(widthPx) || 1);
  const h = Math.max(1, Number(heightPx) || 1);
  const safeTile = clampNum(tileScale, 0.75, 5.0, 1.35);
  const minDim = Math.min(w, h);
  const maxDim = Math.max(w, h);

  if (fadeStartFraction >= 0.999) {
    const isoRefDimPx = Math.max(
      1,
      (minDim + 0.22 * (maxDim - minDim)) * 0.72
    );
    return {
      centerTopXPx: 0.5 * w,
      centerTopYPx: 0.5 * h,
      centerGlYPx: 0.5 * h,
      isoRefDimPx,
      uvPerPixel: safeTile / isoRefDimPx,
    };
  }

  const geomSpan = Math.sqrt(w * h);
  const lowBound = h * 0.72;
  const highBound = Math.max(lowBound, w * 0.48);
  const isoRefDimPx = Math.max(
    1,
    Math.min(highBound, Math.max(lowBound, geomSpan * 0.42))
  );
  return {
    centerTopXPx: 0.5 * w,
    centerTopYPx: 0.32 * h,
    centerGlYPx: 0.68 * h,
    isoRefDimPx,
    uvPerPixel: safeTile / isoRefDimPx,
  };
}

export interface BackdropEngineTransitionPlan {
  incomingEngine: ActiveBackdropEngineKind;
  outgoingEngine: ActiveBackdropEngineKind | null;
  incomingOpacity: number;
  outgoingOpacity: number;
  shouldUnmountOutgoing: boolean;
}

/**
 * Legacy transition helper retained for backward module compatibility.
 */
export function computeBackdropEngineTransitionPlan(
  previousEngine: ActiveBackdropEngineKind,
  nextEngine: ActiveBackdropEngineKind,
  elapsedMs: number,
  durationMs = BACKDROP_ENGINE_CROSS_DISSOLVE_MS
): BackdropEngineTransitionPlan {
  if (previousEngine === nextEngine) {
    return {
      incomingEngine: nextEngine,
      outgoingEngine: null,
      incomingOpacity: 1,
      outgoingOpacity: 0,
      shouldUnmountOutgoing: true,
    };
  }
  const safeDuration = Math.max(1, durationMs);
  const t = Math.max(0, Math.min(1, elapsedMs / safeDuration));
  const eased = 1 - Math.pow(1 - t, 3);
  const settled = elapsedMs >= safeDuration;
  return {
    incomingEngine: nextEngine,
    outgoingEngine: settled ? null : previousEngine,
    incomingOpacity: Number(eased.toFixed(4)),
    outgoingOpacity: settled ? 0 : Number((1 - eased).toFixed(4)),
    shouldUnmountOutgoing: settled,
  };
}

function softXorCpu(a: number, b: number): number {
  return a + b - 2 * a * b;
}

function linStepCpu(edge0: number, edge1: number, x: number): number {
  return Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-5, edge1 - edge0)));
}

function sampleRamp8Cpu(paletteFlat: Float32Array, t: number): [number, number, number] {
  const x = Math.max(0, Math.min(0.9999, t)) * 7.0;
  const i0 = Math.floor(x);
  const i1 = Math.min(7, i0 + 1);
  const f = smoothstepCpu(0, 1, x - i0);
  const b0 = i0 * 3;
  const b1 = i1 * 3;
  return [
    paletteFlat[b0] * (1 - f) + paletteFlat[b1] * f,
    paletteFlat[b0 + 1] * (1 - f) + paletteFlat[b1 + 1] * f,
    paletteFlat[b0 + 2] * (1 - f) + paletteFlat[b1 + 2] * f,
  ];
}

const VORONOI_6_TO_8_RAMP_PHI = [0.0, 1.0 / 7.0, 3.0 / 7.0, 4.0 / 7.0, 6.0 / 7.0, 1.0] as const;

/**
 * Evaluates the unified 6-mode mathematical scalar potential & cross-domain metric warp on CPU
 * (used by 2D software fallback and deterministic mathematical morph verification tests).
 * Color is sampled ONCE from `sampleRamp8Cpu(morphState.paletteCurrent, unifiedPhi)` — zero RGB pixel blending.
 */
export function evaluateUnifiedBackdropMathPixelCpu(params: {
  xPx: number;
  yPx: number;
  widthPx: number;
  heightPx: number;
  timeSec: number;
  fadeStartFraction: number;
  density: number;
  morphState: UnifiedBackdropMathMorphState;
  pixelSeeds: Float32Array;
}): { r: number; g: number; b: number; alpha: number; unifiedPhi: number } {
  const {
    xPx,
    yPx,
    widthPx,
    heightPx,
    timeSec,
    fadeStartFraction,
    density,
    morphState,
    pixelSeeds,
  } = params;
  const w = Math.max(1, widthPx);
  const h = Math.max(1, heightPx);
  const weights = morphState.weightsCurrent;
  const w0 = weights[0];
  const w1 = weights[1];
  const w2 = weights[2];
  const w3 = weights[3];
  const w4 = weights[4];
  const w5 = weights[5];
  const wTorus = w0 + w1 + w2 + w3;
  const wVor = w4 + w5;
  const kappa = Math.max(0, Math.min(1, 4.0 * wTorus * wVor));

  const framing = computeIsotropicCliffordFraming(
    w,
    h,
    fadeStartFraction,
    morphState.tileScaleCurrent
  );
  const uTiled = (xPx - framing.centerTopXPx) * framing.uvPerPixel;
  const vTiled = (framing.centerTopYPx - yPx) * framing.uvPerPixel;
  const q0: Vec3 =
    wTorus > 0.0005
      ? projectCliffordToDupin3D(
          rotateCliffordPoint4D(liftToCliffordTorus4D(uTiled, vTiled), timeSec)
        )
      : { x: 0, y: 0, z: 0 };

  let vorPhi = 0;
  let vorRgb: [number, number, number] = [0, 0, 0];
  let polarBorderAmt = 0;
  let vorDispX = 0;
  let vorDispY = 0;
  let vorDispZ = 0;

  if (wVor > 0.0005) {
    const mWave = w5 / Math.max(wVor, 1e-4);
    const safeDensity = Math.max(density, 1.0);
    const waveScale =
      WAVE_VORONOI_DEFAULT_SCALE /
      Math.max(0.5, Math.min(4.0, morphState.tileScaleCurrent || 1.0));
    const waveParams = computeDensityScaledWaveVoronoiParams(safeDensity, waveScale);
    const vorX = xPx + kappa * 0.28 * framing.isoRefDimPx * q0.x;
    const vorY = yPx + kappa * 0.28 * framing.isoRefDimPx * q0.y;

    let d1 = 1e9;
    let d2 = 1e9;
    let g1x = 0;
    let g1y = 0;
    let g2x = 0;
    let g2y = 0;
    let psi1 = 0;
    let psi2 = 0;

    const hubR0 = 2.5 * safeDensity;
    const hubR1 = 14.0 * safeDensity;
    const hubSpan = Math.max(hubR1 - hubR0, 1e-4);

    for (let i = 0; i < VORONOI_NUM_SEEDS; i++) {
      const dx = vorX - pixelSeeds[i * 2];
      const dy = vorY - pixelSeeds[i * 2 + 1];
      const r = Math.max(Math.hypot(dx, dy), 1e-4);
      const theta = Math.atan2(dy, dx);
      const twelveTheta = 12.0 * theta;
      const cos12 = Math.cos(twelveTheta);
      const sin12 = Math.sin(twelveTheta);
      const hubT = Math.max(0, Math.min(1, (r - hubR0) / hubSpan));
      const hubFade = hubT * hubT * (3.0 - 2.0 * hubT);
      const dHubFadeDr = r > hubR0 && r < hubR1 ? (6.0 * hubT * (1.0 - hubT)) / hubSpan : 0.0;
      const lobe = 1.0 + 0.8 * hubFade * cos12;
      const dPolar = r * lobe;
      const dWave = r + waveParams.amplitudePx * Math.sin(waveParams.frequencyPerPx * r);
      const penalty = i >= 32 ? mWave * 4000.0 : 0.0;
      const d = dPolar + (dWave - dPolar) * mWave + penalty;

      const rHatX = dx / r;
      const rHatY = dy / r;
      const tHatX = -dy / r;
      const tHatY = dx / r;
      const dPolarDr = lobe + r * 0.8 * dHubFadeDr * cos12;
      const gpX = dPolarDr * rHatX - 9.6 * hubFade * sin12 * tHatX;
      const gpY = dPolarDr * rHatY - 9.6 * hubFade * sin12 * tHatY;
      const gwFactor =
        1.0 +
        waveParams.amplitudePx *
          waveParams.frequencyPerPx *
          Math.cos(waveParams.frequencyPerPx * r);
      const gx = gpX + (gwFactor * rHatX - gpX) * mWave;
      const gy = gpY + (gwFactor * rHatY - gpY) * mWave;

      if (d < d1) {
        d2 = d1;
        g2x = g1x;
        g2y = g1y;
        psi2 = psi1;
        d1 = d;
        g1x = gx;
        g1y = gy;
        psi1 = VORONOI_6_TO_8_RAMP_PHI[i % 6];
      } else if (d < d2) {
        d2 = d;
        g2x = gx;
        g2y = gy;
        psi2 = VORONOI_6_TO_8_RAMP_PHI[i % 6];
      }
    }

    const gradDiffMin = 0.45 + 0.55 * mWave;
    const edgeDistPx = (d2 - d1) / Math.max(Math.hypot(g2x - g1x, g2y - g1y), gradDiffMin);
    const aaWidthPx = 1.15 * safeDensity;
    const cellBlend = 0.5 + 0.5 * smoothstepCpu(0, aaWidthPx, edgeDistPx);
    const col1 = sampleRamp8Cpu(morphState.paletteCurrent, psi1);
    const col2 = sampleRamp8Cpu(morphState.paletteCurrent, psi2);
    vorRgb = [
      col2[0] + (col1[0] - col2[0]) * cellBlend,
      col2[1] + (col1[1] - col2[1]) * cellBlend,
      col2[2] + (col1[2] - col2[2]) * cellBlend,
    ];
    vorPhi = Math.max(
      0,
      Math.min(
        1,
        psi2 +
          (psi1 - psi2) * cellBlend +
          kappa * 0.10 * Math.sin(d1 / Math.max(0.09 * framing.isoRefDimPx, 1.0))
      )
    );
    const polarEdgeMask = smoothstepCpu(0.55 * safeDensity, 1.65 * safeDensity, edgeDistPx);
    polarBorderAmt = (1.0 - polarEdgeMask) * w4;

    const gLen = Math.max(Math.hypot(g1x, g1y), 1.0);
    vorDispX = g1x / gLen;
    vorDispY = g1y / gLen;
    vorDispZ =
      Math.max(0, Math.min(1, edgeDistPx / Math.max(0.18 * framing.isoRefDimPx, 1.0))) - 0.5;
  }

  const q: Vec3 = {
    x: q0.x + kappa * 0.24 * vorDispX,
    y: q0.y + kappa * 0.24 * vorDispY,
    z: q0.z + kappa * 0.24 * vorDispZ,
  };

  const swatchRgbAt = (idx: number): [number, number, number] => {
    const safeIdx = Math.max(0, Math.min(7, idx | 0));
    const base = safeIdx * 3;
    return [
      morphState.paletteCurrent[base],
      morphState.paletteCurrent[base + 1],
      morphState.paletteCurrent[base + 2],
    ];
  };

  let phi0 = 0;
  let col0: [number, number, number] = [0, 0, 0];
  if (w0 > 0.0005) {
    const gx = q.x * 1.55;
    const gy = q.y * 1.55;
    const gz = q.z * 1.55;
    const s0 = Math.sin(gx * Math.PI);
    const s1 = Math.sin(gy * Math.PI);
    const s2 = Math.sin(gz * Math.PI);
    const s3 = Math.cos(gx * TAU) + Math.cos(gy * TAU) + Math.cos(gz * TAU) + 0.35;
    const s4 =
      Math.cos((gx + 0.5) * TAU) +
      Math.cos((gy + 0.5) * TAU) +
      Math.cos((gz + 0.5) * TAU) +
      0.55;
    const slopeWidth = 0.85 * (1 - w0 * w0 * w0) + 0.025 * (w0 * w0 * w0);
    const u0 = Math.max(0, Math.min(1, 0.5 + (0.5 * s0) / slopeWidth));
    const u1 = Math.max(0, Math.min(1, 0.5 + (0.5 * s1) / slopeWidth));
    const u2 = Math.max(0, Math.min(1, 0.5 + (0.5 * s2) / slopeWidth));
    const u3 = Math.max(0, Math.min(1, 0.5 + (0.5 * s3) / slopeWidth));
    const u4 = Math.max(0, Math.min(1, 0.5 + (0.5 * s4) / slopeWidth));
    const bit0 = softXorCpu(u0, u3);
    const bit1 = softXorCpu(softXorCpu(u1, u3), u4);
    const bit2 = softXorCpu(u2, u4);
    phi0 = (bit0 + 2.0 * bit1 + 4.0 * bit2) / 7.0;

    // Direct RGB multilinear categorical blend across the 8 Venn swatches (zero false-color ramp sweep)
    const p0 = [1 - bit0, bit0];
    const p1 = [1 - bit1, bit1];
    const p2 = [1 - bit2, bit2];
    let r0 = 0;
    let g0 = 0;
    let b0 = 0;
    for (let k = 0; k < 8; k++) {
      const wt = p0[k & 1] * p1[(k >> 1) & 1] * p2[(k >> 2) & 1];
      const sw = swatchRgbAt(k);
      r0 += sw[0] * wt;
      g0 += sw[1] * wt;
      b0 += sw[2] * wt;
    }
    col0 = [r0, g0, b0];
  }

  let phi1 = 0;
  let col1: [number, number, number] = [0, 0, 0];
  if (w1 > 0.0005) {
    const wx = harmonicNoise3DCpu({ x: q.x * 1.55, y: q.y * 1.55, z: q.z * 1.55 });
    const wy = harmonicNoise3DCpu({
      x: q.y * 1.55 + 1.9,
      y: q.z * 1.55 - 1.1,
      z: q.x * 1.55 + 0.7,
    });
    const wz = harmonicNoise3DCpu({
      x: q.z * 1.55 - 1.4,
      y: q.x * 1.55 + 2.2,
      z: q.y * 1.55 - 0.8,
    });
    const wq: Vec3 = {
      x: q.x * 1.95 + wx * 0.75,
      y: q.y * 1.95 + wy * 0.75,
      z: q.z * 1.95 + wz * 0.75,
    };
    const r1 = 1 - Math.abs(harmonicNoise3DCpu(wq));
    const r2 =
      1 - Math.abs(harmonicNoise3DCpu({ x: wq.x * 2.05, y: wq.y * 2.05, z: wq.z * 2.05 }));
    phi1 = Math.max(0, Math.min(1, Math.pow(r1 * 0.62 + r2 * 0.38, 1.4)));
    col1 = sampleRamp8Cpu(morphState.paletteCurrent, phi1);
  }

  let phi2 = 0;
  let col2: [number, number, number] = [0, 0, 0];
  if (w2 > 0.0005) {
    const gx = q.x * 2.15;
    const gy = q.y * 2.15;
    const gz = q.z * 2.15;
    const bx = Math.floor(gx);
    const by = Math.floor(gy);
    const bz = Math.floor(gz);
    let accum = 0;
    const kSmooth = 6.4;
    for (let dz = -1; dz <= 1; dz++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const cx = bx + dx + 0.18 + 0.64 * hashVoxel3DCpu(bx + dx, by + dy, bz + dz);
          const cy = by + dy + 0.18 + 0.64 * hashVoxel3DCpu(by + dy, bz + dz, bx + dx);
          const cz = bz + dz + 0.18 + 0.64 * hashVoxel3DCpu(bz + dz, bx + dx, by + dy);
          accum += Math.exp(-kSmooth * Math.hypot(gx - cx, gy - cy, gz - cz));
        }
      }
    }
    const waveUnd =
      0.035 * (Math.sin(gx * 2.2) * Math.cos(gy * 2.2) + Math.sin(gy * 2.2) * Math.cos(gz * 2.2));
    const d = Math.max(
      0,
      Math.min(1, (-Math.log(Math.max(accum, 1e-6)) / kSmooth + waveUnd) * 1.48)
    );
    const matrixOsc = 0.5 + 0.5 * Math.sin(gx * 1.7 - gz * 1.5);
    phi2 =
      (linStepCpu(0.14, 0.21, d) +
        linStepCpu(0.23, 0.30, d) +
        linStepCpu(0.31, 0.38, d) +
        linStepCpu(0.45, 0.52, d) +
        linStepCpu(0.56, 0.63, d) +
        (1.0 + matrixOsc * linStepCpu(0.70, 0.78, d)) * linStepCpu(0.64, 0.74, d)) /
      7.0;
    col2 = sampleRamp8Cpu(morphState.paletteCurrent, phi2);
  }

  let phi3 = 0;
  let col3: [number, number, number] = [0, 0, 0];
  if (w3 > 0.0005) {
    const gx = q.x * 1.72 - 0.5;
    const gy = q.y * 1.72 - 0.5;
    const gz = q.z * 1.72 - 0.5;
    const cx = Math.floor(gx);
    const cy = Math.floor(gy);
    const cz = Math.floor(gz);
    const fx = fractCpu(gx);
    const fy = fractCpu(gy);
    const fz = fractCpu(gz);
    const hw = 0.48 * (1 - w3 * w3 * w3) + 0.025 * (w3 * w3 * w3);
    const ux = smoothstepCpu(0.5 - hw, 0.5 + hw, fx);
    const uy = smoothstepCpu(0.5 - hw, 0.5 + hw, fy);
    const uz = smoothstepCpu(0.5 - hw, 0.5 + hw, fz);
    const voxIdx = (ix: number, iy: number, iz: number) => {
      const parity = (((ix + iy * 2 + iz * 3) % 4) + 4) % 4;
      const hBit = Math.floor(hashVoxel3DCpu(ix, iy, iz) * 2.0);
      return (parity * 2 + hBit) % 8;
    };
    const i000 = voxIdx(cx, cy, cz);
    const i100 = voxIdx(cx + 1, cy, cz);
    const i010 = voxIdx(cx, cy + 1, cz);
    const i110 = voxIdx(cx + 1, cy + 1, cz);
    const i001 = voxIdx(cx, cy, cz + 1);
    const i101 = voxIdx(cx + 1, cy, cz + 1);
    const i011 = voxIdx(cx, cy + 1, cz + 1);
    const i111 = voxIdx(cx + 1, cy + 1, cz + 1);
    const c00 = (i000 / 7) * (1 - ux) + (i100 / 7) * ux;
    const c10 = (i010 / 7) * (1 - ux) + (i110 / 7) * ux;
    const c01 = (i001 / 7) * (1 - ux) + (i101 / 7) * ux;
    const c11 = (i011 / 7) * (1 - ux) + (i111 / 7) * ux;
    phi3 = (c00 * (1 - uy) + c10 * uy) * (1 - uz) + (c01 * (1 - uy) + c11 * uy) * uz;

    // Direct RGB trilinear blend across the 8 voxel corners (zero false-color ramp lines, zero dark seam lines)
    const s000 = swatchRgbAt(i000);
    const s100 = swatchRgbAt(i100);
    const s010 = swatchRgbAt(i010);
    const s110 = swatchRgbAt(i110);
    const s001 = swatchRgbAt(i001);
    const s101 = swatchRgbAt(i101);
    const s011 = swatchRgbAt(i011);
    const s111 = swatchRgbAt(i111);
    const lerpChannel = (ch: 0 | 1 | 2) => {
      const a00 = s000[ch] * (1 - ux) + s100[ch] * ux;
      const a10 = s010[ch] * (1 - ux) + s110[ch] * ux;
      const a01 = s001[ch] * (1 - ux) + s101[ch] * ux;
      const a11 = s011[ch] * (1 - ux) + s111[ch] * ux;
      return (a00 * (1 - uy) + a10 * uy) * (1 - uz) + (a01 * (1 - uy) + a11 * uy) * uz;
    };
    col3 = [lerpChannel(0), lerpChannel(1), lerpChannel(2)];
  }

  const unifiedPhi = Math.max(
    0,
    Math.min(1, w0 * phi0 + w1 * phi1 + w2 * phi2 + w3 * phi3 + wVor * vorPhi)
  );
  let r = w0 * col0[0] + w1 * col1[0] + w2 * col2[0] + w3 * col3[0] + wVor * vorRgb[0];
  let g = w0 * col0[1] + w1 * col1[1] + w2 * col2[1] + w3 * col3[1] + wVor * vorRgb[1];
  let b = w0 * col0[2] + w1 * col1[2] + w2 * col2[2] + w3 * col3[2] + wVor * vorRgb[2];

  if (polarBorderAmt > 0.0005) {
    const ba = Math.max(0, Math.min(1, polarBorderAmt));
    r = r * (1 - ba) + 0.157 * ba;
    g = g * (1 - ba) + 0.063 * ba;
    b = b * (1 - ba) + 0.0 * ba;
  }

  const sa = Math.max(0, Math.min(0.85, morphState.scrimAlphaCurrent));
  const sc = morphState.scrimColorCurrent;
  r = r * (1 - sa) + sc[0] * sa;
  g = g * (1 - sa) + sc[1] * sa;
  b = b * (1 - sa) + sc[2] * sa;

  let alpha = 1.0;
  if (fadeStartFraction < 0.999) {
    const yNorm = yPx / h;
    const fadeT = Math.max(
      0,
      Math.min(1, (yNorm - fadeStartFraction) / Math.max(1e-4, 1 - fadeStartFraction))
    );
    alpha = 1 - smoothstepCpu(0, 1, fadeT);
  }

  return {
    r: Math.round(Math.max(0, Math.min(1, r)) * 255),
    g: Math.round(Math.max(0, Math.min(1, g)) * 255),
    b: Math.round(Math.max(0, Math.min(1, b)) * 255),
    alpha,
    unifiedPhi,
  };
}

export const CLIFFORD_TORUS_WEBGL2_FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform vec2 uResolution;
uniform float uTime;
uniform float uModeWeights[6]; // [0..3]: 4D Clifford Torus modes, [4]: Polar Voronoi, [5]: Wave Voronoi
uniform float uTileScale;
uniform float uFadeStart;
uniform float uScrimAlpha;
uniform vec3 uScrimColor;
uniform vec3 uPalette[8];
uniform float uDensity;
uniform float uAmplitudePx;
uniform float uFrequencyPerPx;
uniform vec2 uSeeds[37];

const float PI = 3.14159265359;
const float TAU = 6.28318530718;
const float INV_SQRT2 = 0.70710678118;
const float STEREO_D = 1.92;
const int NUM_SEEDS = 37;

vec4 liftCliffordTorus(vec2 uvTiled) {
  vec2 ang = uvTiled * TAU;
  return vec4(cos(ang.x), sin(ang.x), cos(ang.y), sin(ang.y)) * INV_SQRT2;
}

vec4 rotateSO4(vec4 p, float t) {
  float a1 = t * 0.44;
  float a2 = t * 0.31;
  float a3 = t * 0.23;
  float c1 = cos(a1), s1 = sin(a1);
  float c2 = cos(a2), s2 = sin(a2);
  float c3 = cos(a3), s3 = sin(a3);

  vec4 q1 = vec4(
    p.x * c1 - p.w * s1,
    p.y * c2 - p.z * s2,
    p.y * s2 + p.z * c2,
    p.x * s1 + p.w * c1
  );
  vec4 q2 = vec4(
    q1.x * c3 - q1.y * s3,
    q1.x * s3 + q1.y * c3,
    q1.z * c1 - q1.w * s1,
    q1.z * s1 + q1.w * c1
  );
  float a4 = a2 * 0.75;
  float c4 = cos(a4), s4 = sin(a4);
  return vec4(
    q2.x,
    q2.y * c4 - q2.w * s4,
    q2.z,
    q2.y * s4 + q2.w * c4
  );
}

vec3 projectToDupin3D(vec4 p4) {
  return p4.xyz / max(STEREO_D - p4.w, 0.50);
}

float hash31(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}

vec3 hash33(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}

float noise3D(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  vec3 u = f * f * (3.0 - 2.0 * f);

  float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
  float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash31(i + vec3(1.0, 1.0, 1.0));

  float nx00 = mix(n000, n100, u.x);
  float nx10 = mix(n010, n110, u.x);
  float nx01 = mix(n001, n101, u.x);
  float nx11 = mix(n011, n111, u.x);

  return mix(mix(nx00, nx10, u.y), mix(nx01, nx11, u.y), u.z) * 2.0 - 1.0;
}

float fbm3D(vec3 p) {
  float sum = 0.0;
  float amp = 0.52;
  mat3 rot = mat3(
     0.80,  0.48, -0.36,
    -0.48,  0.87,  0.11,
     0.36,  0.08,  0.93
  );
  for (int i = 0; i < 4; i++) {
    sum += amp * noise3D(p);
    p = rot * p * 2.03 + vec3(1.7, -2.3, 0.9);
    amp *= 0.50;
  }
  return sum;
}

float ridgedFbm3D(vec3 p) {
  float sum = 0.0;
  float amp = 0.56;
  float weight = 1.0;
  mat3 rot = mat3(
     0.80, -0.48,  0.36,
     0.48,  0.87,  0.11,
    -0.36,  0.08,  0.93
  );
  for (int i = 0; i < 4; i++) {
    float r = 1.0 - abs(noise3D(p));
    r = r * r * weight;
    weight = clamp(r * 1.75, 0.20, 1.0);
    sum += r * amp;
    p = rot * p * 2.08 + vec3(-1.3, 2.1, -0.8);
    amp *= 0.48;
  }
  return clamp(sum, 0.0, 1.0);
}

float softXor(float a, float b) {
  return a + b - 2.0 * a * b;
}

float linStep(float a, float b, float x) {
  return clamp((x - a) / max(b - a, 1e-5), 0.0, 1.0);
}

float voronoiColorPhi(int seedIdx) {
  int c = seedIdx - (seedIdx / 6) * 6;
  if (c == 0) return 0.0;
  if (c == 1) return 1.0 / 7.0;
  if (c == 2) return 3.0 / 7.0;
  if (c == 3) return 4.0 / 7.0;
  if (c == 4) return 6.0 / 7.0;
  return 1.0;
}

vec3 getPaletteSwatch(int idx) {
  if (idx <= 0) return uPalette[0];
  if (idx == 1) return uPalette[1];
  if (idx == 2) return uPalette[2];
  if (idx == 3) return uPalette[3];
  if (idx == 4) return uPalette[4];
  if (idx == 5) return uPalette[5];
  if (idx == 6) return uPalette[6];
  return uPalette[7];
}

vec3 voronoiSeedColor(int seedIdx) {
  int c = seedIdx - (seedIdx / 6) * 6;
  if (c == 0) return uPalette[0];
  if (c == 1) return uPalette[1];
  if (c == 2) return uPalette[3];
  if (c == 3) return uPalette[4];
  if (c == 4) return uPalette[6];
  return uPalette[7];
}

vec3 voxelColor(vec3 cell) {
  float parity = mod(cell.x + cell.y * 2.0 + cell.z * 3.0, 4.0);
  float h = floor(hash31(cell) * 2.0);
  int idx = int(mod(parity * 2.0 + h, 8.0));
  return getPaletteSwatch(idx);
}

vec3 sampleRamp8(float t) {
  float x = clamp(t, 0.0, 0.99999) * 7.0;
  int i0 = int(floor(x));
  int i1 = min(7, i0 + 1);
  float f = smoothstep(0.0, 1.0, fract(x));
  return mix(getPaletteSwatch(i0), getPaletteSwatch(i1), f);
}

// Mode 0: Variable-Steepness Soft-XOR 5-Plane Venn Parity Direct-RGB Evaluator
// Blends directly across neighboring swatches in RGB (zero false-color ramp sweep lines)
vec3 evalVennColor3D(vec3 q, vec3 qGradMag, float w0) {
  vec3 g = q * 1.55;
  vec3 gStep = max(qGradMag * 1.55, vec3(1e-4));
  float s0 = sin(g.x * PI);
  float s1 = sin(g.y * PI);
  float s2 = sin(g.z * PI);
  float s3 = (cos(g.x * TAU) + cos(g.y * TAU) + cos(g.z * TAU)) + 0.35;
  float s4 = (cos((g.x + 0.5) * TAU) + cos((g.y + 0.5) * TAU) + cos((g.z + 0.5) * TAU)) + 0.55;

  float fw0 = max(max(abs(cos(g.x * PI)) * PI * gStep.x, fwidth(s0) * 1.25), 1e-3);
  float fw1 = max(max(abs(cos(g.y * PI)) * PI * gStep.y, fwidth(s1) * 1.25), 1e-3);
  float fw2 = max(max(abs(cos(g.z * PI)) * PI * gStep.z, fwidth(s2) * 1.25), 1e-3);
  float fw3 = max(max(TAU * (abs(sin(g.x * TAU)) * gStep.x + abs(sin(g.y * TAU)) * gStep.y + abs(sin(g.z * TAU)) * gStep.z), fwidth(s3) * 1.25), 1e-3);
  float fw4 = max(max(TAU * (abs(sin((g.x + 0.5) * TAU)) * gStep.x + abs(sin((g.y + 0.5) * TAU)) * gStep.y + abs(sin((g.z + 0.5) * TAU)) * gStep.z), fwidth(s4) * 1.25), 1e-3);

  float sharp = w0 * w0 * w0;
  float u0 = clamp(0.5 + 0.5 * s0 / mix(0.85, fw0 * 0.90, sharp), 0.0, 1.0);
  float u1 = clamp(0.5 + 0.5 * s1 / mix(0.85, fw1 * 0.90, sharp), 0.0, 1.0);
  float u2 = clamp(0.5 + 0.5 * s2 / mix(0.85, fw2 * 0.90, sharp), 0.0, 1.0);
  float u3 = clamp(0.5 + 0.5 * s3 / mix(0.85, fw3 * 0.90, sharp), 0.0, 1.0);
  float u4 = clamp(0.5 + 0.5 * s4 / mix(0.85, fw4 * 0.90, sharp), 0.0, 1.0);

  float bit0 = softXor(u0, u3);
  float bit1 = softXor(softXor(u1, u3), u4);
  float bit2 = softXor(u2, u4);

  vec3 c00 = mix(uPalette[0], uPalette[1], bit0);
  vec3 c10 = mix(uPalette[2], uPalette[3], bit0);
  vec3 c01 = mix(uPalette[4], uPalette[5], bit0);
  vec3 c11 = mix(uPalette[6], uPalette[7], bit0);
  return mix(mix(c00, c10, bit1), mix(c01, c11, bit1), bit2);
}

// Mode 1: 3D Domain-Warped Ridged Multifractal Scalar Potential
float evalSolarCausticsPotential3D(vec3 q) {
  vec3 s = q * 2.05;
  vec3 warp = vec3(
    fbm3D(s),
    fbm3D(s + vec3(3.1, -1.7, 2.4)),
    fbm3D(s + vec3(-2.6, 2.9, -1.3))
  );
  float ridge = ridgedFbm3D(s * 1.35 + warp * 0.95);
  float billow = 0.5 + 0.5 * fbm3D(s * 2.60 - warp * 0.60);
  return clamp(pow(ridge * 0.84 + billow * 0.24, 1.28), 0.0, 1.0);
}

// Mode 2: 3D Smooth-Min Cellular Mitosis Concentric Bullseye Scalar Potential
float evalChromaticContoursPotential3D(vec3 q) {
  vec3 x = q * 2.15;
  vec3 baseCell = floor(x);
  vec3 fracPos = fract(x);

  float kSmooth = 6.4;
  float accumExp = 0.0;
  for (int dz = -1; dz <= 1; dz++) {
    for (int dy = -1; dy <= 1; dy++) {
      for (int dx = -1; dx <= 1; dx++) {
        vec3 offset = vec3(float(dx), float(dy), float(dz));
        vec3 jitter = 0.18 + 0.64 * hash33(baseCell + offset);
        vec3 diff = offset + jitter - fracPos;
        accumExp += exp(-kSmooth * length(diff));
      }
    }
  }
  float smoothDist = -log(max(accumExp, 1e-6)) / kSmooth;
  float waveUndulation = 0.035 * (sin(x.x * 2.2) * cos(x.y * 2.2) + sin(x.y * 2.2) * cos(x.z * 2.2));
  float d = clamp((smoothDist + waveUndulation) * 1.48, 0.0, 1.0);
  float dfw = clamp(fwidth(d) * 1.35, 0.006, 0.045);
  float matrixOsc = 0.5 + 0.5 * sin(x.x * 1.7 - x.z * 1.5);

  float ringStep =
    linStep(0.14 - dfw, 0.21 + dfw, d) +
    linStep(0.23 - dfw, 0.30 + dfw, d) +
    linStep(0.31 - dfw, 0.38 + dfw, d) +
    linStep(0.45 - dfw, 0.52 + dfw, d) +
    linStep(0.56 - dfw, 0.63 + dfw, d) +
    (1.0 + matrixOsc * linStep(0.70 - dfw, 0.78 + dfw, d)) * linStep(0.64 - dfw, 0.74 + dfw, d);
  return clamp(ringStep / 7.0, 0.0, 1.0);
}

// Mode 3: Variable-Steepness Trilinear 3D Cubic Voxel Lattice Direct-RGB Color
// Blends directly across neighboring voxel RGB swatches with zero dark seam lines
vec3 evalBauhausColor3D(vec3 q, vec3 qGradMag, float w3) {
  vec3 gs = q * 1.72 - 0.5;
  vec3 c0 = floor(gs);
  vec3 fs = fract(gs);
  vec3 fw = max(max(qGradMag * 1.72, fwidth(gs) * 1.20), vec3(1e-3));

  float sharp = w3 * w3 * w3;
  vec3 hw = clamp(mix(vec3(0.48), fw * 0.80, sharp), vec3(1e-3), vec3(0.49));
  vec3 u = smoothstep(vec3(0.5) - hw, vec3(0.5) + hw, fs);

  vec3 c000 = voxelColor(c0 + vec3(0.0, 0.0, 0.0));
  vec3 c100 = voxelColor(c0 + vec3(1.0, 0.0, 0.0));
  vec3 c010 = voxelColor(c0 + vec3(0.0, 1.0, 0.0));
  vec3 c110 = voxelColor(c0 + vec3(1.0, 1.0, 0.0));
  vec3 c001 = voxelColor(c0 + vec3(0.0, 0.0, 1.0));
  vec3 c101 = voxelColor(c0 + vec3(1.0, 0.0, 1.0));
  vec3 c011 = voxelColor(c0 + vec3(0.0, 1.0, 1.0));
  vec3 c111 = voxelColor(c0 + vec3(1.0, 1.0, 1.0));

  vec3 cx00 = mix(c000, c100, u.x);
  vec3 cx10 = mix(c010, c110, u.x);
  vec3 cx01 = mix(c001, c101, u.x);
  vec3 cx11 = mix(c011, c111, u.x);
  return mix(mix(cx00, cx10, u.y), mix(cx01, cx11, u.y), u.z);
}

void main() {
  float w = max(uResolution.x, 1.0);
  float h = max(uResolution.y, 1.0);
  float minDim = min(w, h);
  float maxDim = max(w, h);
  vec2 topUv = vec2(vUv.x, 1.0 - vUv.y);
  vec2 topFragCoord = vec2(gl_FragCoord.x, h - gl_FragCoord.y);

  float isoRefDim;
  vec2 opticalCenterGl;
  if (uFadeStart >= 0.999) {
    isoRefDim = max(1.0, mix(minDim, maxDim, 0.22) * 0.72);
    opticalCenterGl = 0.5 * vec2(w, h);
  } else {
    float geomSpan = sqrt(w * h);
    float lowBound = h * 0.72;
    float highBound = max(lowBound, w * 0.48);
    isoRefDim = max(1.0, clamp(geomSpan * 0.42, lowBound, highBound));
    opticalCenterGl = vec2(0.5 * w, 0.68 * h);
  }

  float w0 = uModeWeights[0];
  float w1 = uModeWeights[1];
  float w2 = uModeWeights[2];
  float w3 = uModeWeights[3];
  float w4 = uModeWeights[4];
  float w5 = uModeWeights[5];
  float wTorus = w0 + w1 + w2 + w3;
  float wVor = w4 + w5;
  float kappa = clamp(4.0 * wTorus * wVor, 0.0, 1.0);

  vec2 uvTiled = ((gl_FragCoord.xy - opticalCenterGl) / isoRefDim) * uTileScale;
  vec2 uvStepX = (((gl_FragCoord.xy + vec2(1.0, 0.0)) - opticalCenterGl) / isoRefDim) * uTileScale;
  vec2 uvStepY = (((gl_FragCoord.xy + vec2(0.0, 1.0)) - opticalCenterGl) / isoRefDim) * uTileScale;

  vec3 q0 = vec3(0.0);
  vec3 qGradMag = vec3(1e-3);
  if (wTorus > 0.0005) {
    q0 = projectToDupin3D(rotateSO4(liftCliffordTorus(uvTiled), uTime));
    vec3 qDx = projectToDupin3D(rotateSO4(liftCliffordTorus(uvStepX), uTime)) - q0;
    vec3 qDy = projectToDupin3D(rotateSO4(liftCliffordTorus(uvStepY), uTime)) - q0;
    qGradMag = abs(qDx) + abs(qDy);
  }

  vec3 vorRgb = vec3(0.0);
  float polarBorderAmt = 0.0;
  vec3 vorDisp = vec3(0.0);

  if (wVor > 0.0005) {
    float mWave = w5 / max(wVor, 1e-4);
    float safeDensity = max(uDensity, 1.0);
    vec2 vorCoord = topFragCoord + (kappa * 0.28 * isoRefDim) * q0.xy;
    float d1 = 1e9;
    float d2 = 1e9;
    vec2 grad1 = vec2(0.0);
    vec2 grad2 = vec2(0.0);
    int bestSeed = 0;
    int secondSeed = 0;

    float hubR0 = 2.5 * safeDensity;
    float hubR1 = 14.0 * safeDensity;
    float hubSpan = max(hubR1 - hubR0, 1e-4);

    for (int i = 0; i < NUM_SEEDS; ++i) {
      vec2 delta = vorCoord - uSeeds[i];
      float r = max(length(delta), 0.0001);
      float theta = atan(delta.y, delta.x);
      float twelveTheta = 12.0 * theta;
      float cos12 = cos(twelveTheta);
      float sin12 = sin(twelveTheta);
      float hubT = clamp((r - hubR0) / hubSpan, 0.0, 1.0);
      float hubFade = hubT * hubT * (3.0 - 2.0 * hubT);
      float dHubFadeDr = (r > hubR0 && r < hubR1) ? (6.0 * hubT * (1.0 - hubT) / hubSpan) : 0.0;
      float lobe = 1.0 + 0.8 * hubFade * cos12;
      float dPolar = r * lobe;
      float dWave = r + uAmplitudePx * sin(uFrequencyPerPx * r);
      float seedPenalty = (i >= 32) ? (mWave * 4000.0) : 0.0;
      float d = mix(dPolar, dWave, mWave) + seedPenalty;

      vec2 rHat = delta / r;
      vec2 thetaHat = vec2(-delta.y, delta.x) / r;
      float dPolarDr = lobe + r * 0.8 * dHubFadeDr * cos12;
      vec2 gPolar = dPolarDr * rHat - (9.6 * hubFade) * sin12 * thetaHat;
      vec2 gWave = (1.0 + uAmplitudePx * uFrequencyPerPx * cos(uFrequencyPerPx * r)) * rHat;
      vec2 g = mix(gPolar, gWave, mWave);

      if (d < d1) {
        d2 = d1;
        grad2 = grad1;
        secondSeed = bestSeed;
        d1 = d;
        grad1 = g;
        bestSeed = i;
      } else if (d < d2) {
        d2 = d;
        grad2 = g;
        secondSeed = i;
      }
    }

    // Pure analytical edge distance without screen-space derivative spikes on 2nd-order interior bisectors
    float gradDiffMin = mix(0.45, 1.0, mWave);
    float edgeDistPx = (d2 - d1) / max(length(grad2 - grad1), gradDiffMin);
    float aaWidthPx = 1.15 * safeDensity;
    float cellBlend = 0.5 + 0.5 * smoothstep(0.0, aaWidthPx, edgeDistPx);
    vec3 vorCol1 = voronoiSeedColor(bestSeed);
    vec3 vorCol2 = voronoiSeedColor(secondSeed);
    vorRgb = mix(vorCol2, vorCol1, cellBlend);

    // #281000 border strictly on Polar Voronoi (w4) only; Wave Voronoi (w5) stays 100% borderless
    float polarEdgeMask = smoothstep(0.55 * safeDensity, 1.65 * safeDensity, edgeDistPx);
    polarBorderAmt = (1.0 - polarEdgeMask) * w4;
    vorDisp = vec3(
      grad1 / max(length(grad1), 1.0),
      clamp(edgeDistPx / max(0.18 * isoRefDim, 1.0), 0.0, 1.0) - 0.5
    );
  }

  vec3 q = q0 + (kappa * 0.24) * vorDisp;

  vec3 col0 = (w0 > 0.0005) ? evalVennColor3D(q, qGradMag, w0) : vec3(0.0);
  vec3 col1 = (w1 > 0.0005) ? sampleRamp8(evalSolarCausticsPotential3D(q)) : vec3(0.0);
  vec3 col2 = (w2 > 0.0005) ? sampleRamp8(evalChromaticContoursPotential3D(q)) : vec3(0.0);
  vec3 col3 = (w3 > 0.0005) ? evalBauhausColor3D(q, qGradMag, w3) : vec3(0.0);

  // Direct-RGB clean compositing per active mathematical field (zero false-color ramp sweep lines)
  vec3 col = w0 * col0 + w1 * col1 + w2 * col2 + w3 * col3 + wVor * vorRgb;
  col = mix(col, vec3(0.157, 0.063, 0.000), clamp(polarBorderAmt, 0.0, 1.0));
  col = mix(col, uScrimColor, clamp(uScrimAlpha, 0.0, 0.85));

  float dither = (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
  float alpha = 1.0;
  if (uFadeStart < 0.999) {
    float fadeT = clamp((topUv.y - uFadeStart) / max(1.0 - uFadeStart, 1e-4), 0.0, 1.0);
    alpha = clamp(1.0 - smoothstep(0.0, 1.0, fadeT) + dither, 0.0, 1.0);
  }
  col = clamp(col + vec3(dither), 0.0, 1.0);

  fragColor = vec4(col * alpha, alpha);
}
`;

// ============================================================================
// ZERO-GC, SINGLE-CANVAS UNIFIED MATHEMATICAL SURFACE CONTROLLER
// ============================================================================

export interface CliffordTorusSurfaceOptions {
  canvas: HTMLCanvasElement;
  /** Unified animation ID across all 4 Clifford Torus modes and both Polar/Wave Voronoi modes */
  animation?: BackdropAnimationId;
  /** Backward-compatible Clifford Torus mode alias */
  mode?: CliffordTorusModeId;
  palette?: CliffordPaletteId;
  speed?: number;
  tileScale?: number;
  /** 1.0 for full-bleed Lock Screen; 0.50 for top tab header banners */
  fadeStartFraction?: number;
  scrimAlpha?: number;
  scrimColorRgb?: readonly [number, number, number];
  /** Shared deterministic 37-seed Voronoi state */
  seedState?: VoronoiSeedState;
  /** Optional Pass 31 Touch-Scroll Yield Gate hook (`HxTicker.isTouchScrollYielding`) */
  shouldYieldFrame?: () => boolean;
  /** Defer GPU context & shader compilation off the critical React mount frame */
  deferCompileToIdle?: boolean;
  /**
   * When true, runs across the mathematical morph on page/theme switch,
   * then automatically parks rAF at 0.0ms CPU/GPU cost once settled.
   */
  pauseWhenMorphSettled?: boolean;
  /**
   * When true (Android/mobile), retargets mode weights, palette ramp, tile scale,
   * and scrim in 0ms on Frame 0 with zero multi-frame math morph deformation.
   */
  instantRetarget?: boolean;
  /** Invoked once the first GPU-rendered frame is presented */
  onFirstGpuFrame?: () => void;
  /** Invoked when Voronoi wave morph weight updates (`0.0` Polar .. `1.0` Wave) */
  onMorphProgress?: (voronoiWaveWeight: number) => void;
}

export interface CliffordTorusSurfaceController {
  updateConfig(patch: Partial<Omit<CliffordTorusSurfaceOptions, 'canvas'>>): void;
  renderNow(timestampMs?: number): void;
  setPaused(paused: boolean): void;
  isAutoResting(): boolean;
  destroy(): void;
}

const COMPLETION_STATUS_KHR = 0x91b1;
const seedLastSteppedTimeWeakMap = new WeakMap<VoronoiSeedState, number>();

function isSoftwareWebGlRenderer(gl: WebGL2RenderingContext): boolean {
  try {
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (!dbg) return false;
    const renderer = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
    return /SwiftShader|Software|llvmpipe|Microsoft Basic Render/i.test(renderer);
  } catch {
    return false;
  }
}

export function mountCliffordTorusSurface(
  initialOptions: CliffordTorusSurfaceOptions
): CliffordTorusSurfaceController {
  const { canvas } = initialOptions;
  const initialAnim: BackdropAnimationId =
    initialOptions.animation ?? initialOptions.mode ?? 'torus_venn_mosaic';
  const initialPalette: CliffordPaletteId = initialOptions.palette ?? 'emerald_obsidian';
  let speed = clampNum(initialOptions.speed, 0.25, 2.5, 1.0);
  let fadeStart = clampNum(initialOptions.fadeStartFraction, 0.0, 1.0, 1.0);
  let customScrimColor = initialOptions.scrimColorRgb;
  let shouldYield = initialOptions.shouldYieldFrame;
  let onFirstGpuFrame = initialOptions.onFirstGpuFrame;
  let onMorphProgress = initialOptions.onMorphProgress;
  let pauseWhenMorphSettled = Boolean(initialOptions.pauseWhenMorphSettled);
  let instantRetarget = Boolean(initialOptions.instantRetarget);
  const deferCompile = Boolean(initialOptions.deferCompileToIdle);
  const voronoiSeeds: VoronoiSeedState = initialOptions.seedState ?? createVoronoiSeedState(42);

  const morphState = createUnifiedBackdropMathMorphState({
    animation: initialAnim,
    palette: initialPalette,
    tileScale: initialOptions.tileScale ?? 1.35,
    scrimAlpha: initialOptions.scrimAlpha ?? 0.30,
    scrimColorRgb: customScrimColor,
    nowMs: typeof performance !== 'undefined' ? performance.now() : 0,
  });

  let destroyed = false;
  let paused = false;
  let rafId = 0;
  let idleHandle = 0;
  let idleUsingTimeout = false;
  let accumTimeSec = 0;
  let lastFrameMs = -1;
  let firstGpuFrameNotified = false;
  let settledFramePresented = false;

  // Cached CSS dimensions updated strictly via ResizeObserver (zero per-frame getBoundingClientRect!)
  let observerMeasuredOnce = false;
  let cachedCssW =
    canvas.clientWidth ||
    (typeof window !== 'undefined' ? window.innerWidth : 0) ||
    canvas.width ||
    640;
  let cachedCssH =
    canvas.clientHeight ||
    (fadeStart >= 0.99 && typeof window !== 'undefined' ? window.innerHeight : 340) ||
    canvas.height ||
    340;

  let resizeObserver: ResizeObserver | null = null;
  if (typeof ResizeObserver !== 'undefined') {
    try {
      resizeObserver = new ResizeObserver((entries) => {
        for (let i = 0; i < entries.length; i++) {
          const cr = entries[i].contentRect;
          if (cr.width > 0 && cr.height > 0) {
            cachedCssW = cr.width;
            cachedCssH = cr.height;
            observerMeasuredOnce = true;
          }
        }
      });
      resizeObserver.observe(canvas);
    } catch {
      resizeObserver = null;
    }
  }

  let gl: WebGL2RenderingContext | null = null;
  let pendingVs: WebGLShader | null = null;
  let pendingFs: WebGLShader | null = null;
  let pendingProg: WebGLProgram | null = null;
  let hasParallelCompileExt = false;
  let gpuPipelineState: 'uninitialized' | 'compiling' | 'ready' | 'fallback2d' =
    'uninitialized';

  let program: WebGLProgram | null = null;
  let vao: WebGLVertexArrayObject | null = null;
  let uResolutionLoc: WebGLUniformLocation | null = null;
  let uTimeLoc: WebGLUniformLocation | null = null;
  let uModeWeightsLoc: WebGLUniformLocation | null = null;
  let uTileScaleLoc: WebGLUniformLocation | null = null;
  let uFadeStartLoc: WebGLUniformLocation | null = null;
  let uScrimAlphaLoc: WebGLUniformLocation | null = null;
  let uScrimColorLoc: WebGLUniformLocation | null = null;
  let uPaletteLoc: WebGLUniformLocation | null = null;
  let uDensityLoc: WebGLUniformLocation | null = null;
  let uAmplitudePxLoc: WebGLUniformLocation | null = null;
  let uFrequencyPerPxLoc: WebGLUniformLocation | null = null;
  let uSeedsLoc: WebGLUniformLocation | null = null;

  let ctx2d: CanvasRenderingContext2D | null = null;
  let fallbackImageData: ImageData | null = null;

  function beginGpuCompilation(forceSyncLink: boolean): void {
    if (destroyed || gpuPipelineState !== 'uninitialized') return;
    try {
      const candidateGl = canvas.getContext('webgl2', {
        alpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        premultipliedAlpha: true,
        powerPreference: 'low-power',
      });
      if (!candidateGl || isSoftwareWebGlRenderer(candidateGl)) {
        gpuPipelineState = 'fallback2d';
        return;
      }
      gl = candidateGl;
      hasParallelCompileExt = Boolean(
        !forceSyncLink && candidateGl.getExtension('KHR_parallel_shader_compile')
      );
      const vs = candidateGl.createShader(candidateGl.VERTEX_SHADER);
      const fs = candidateGl.createShader(candidateGl.FRAGMENT_SHADER);
      const prog = candidateGl.createProgram();
      if (!vs || !fs || !prog) {
        if (vs) candidateGl.deleteShader(vs);
        if (fs) candidateGl.deleteShader(fs);
        if (prog) candidateGl.deleteProgram(prog);
        gpuPipelineState = 'fallback2d';
        return;
      }
      candidateGl.shaderSource(vs, CLIFFORD_TORUS_WEBGL2_VERT);
      candidateGl.compileShader(vs);
      candidateGl.shaderSource(fs, CLIFFORD_TORUS_WEBGL2_FRAG);
      candidateGl.compileShader(fs);
      candidateGl.attachShader(prog, vs);
      candidateGl.attachShader(prog, fs);
      candidateGl.linkProgram(prog);

      pendingVs = vs;
      pendingFs = fs;
      pendingProg = prog;
      gpuPipelineState = 'compiling';

      if (forceSyncLink || !hasParallelCompileExt) {
        finalizeGpuLinkIfReady(true);
      }
    } catch {
      gl = null;
      gpuPipelineState = 'fallback2d';
    }
  }

  function finalizeGpuLinkIfReady(blocking: boolean): boolean {
    if (gpuPipelineState === 'ready') return true;
    if (gpuPipelineState !== 'compiling' || !gl || !pendingProg || !pendingVs || !pendingFs) {
      return false;
    }
    if (!blocking && hasParallelCompileExt) {
      const done = Boolean(gl.getProgramParameter(pendingProg, COMPLETION_STATUS_KHR));
      if (!done) return false;
    }
    const vsOk = Boolean(gl.getShaderParameter(pendingVs, gl.COMPILE_STATUS));
    const fsOk = Boolean(gl.getShaderParameter(pendingFs, gl.COMPILE_STATUS));
    const linkOk = vsOk && fsOk && Boolean(gl.getProgramParameter(pendingProg, gl.LINK_STATUS));
    gl.deleteShader(pendingVs);
    gl.deleteShader(pendingFs);
    pendingVs = null;
    pendingFs = null;

    if (!linkOk) {
      gl.deleteProgram(pendingProg);
      pendingProg = null;
      gl = null;
      gpuPipelineState = 'fallback2d';
      return false;
    }

    program = pendingProg;
    pendingProg = null;
    vao = gl.createVertexArray();
    uResolutionLoc = gl.getUniformLocation(program, 'uResolution');
    uTimeLoc = gl.getUniformLocation(program, 'uTime');
    uModeWeightsLoc =
      gl.getUniformLocation(program, 'uModeWeights[0]') ??
      gl.getUniformLocation(program, 'uModeWeights');
    uTileScaleLoc = gl.getUniformLocation(program, 'uTileScale');
    uFadeStartLoc = gl.getUniformLocation(program, 'uFadeStart');
    uScrimAlphaLoc = gl.getUniformLocation(program, 'uScrimAlpha');
    uScrimColorLoc = gl.getUniformLocation(program, 'uScrimColor');
    uPaletteLoc =
      gl.getUniformLocation(program, 'uPalette[0]') ??
      gl.getUniformLocation(program, 'uPalette');
    uDensityLoc = gl.getUniformLocation(program, 'uDensity');
    uAmplitudePxLoc = gl.getUniformLocation(program, 'uAmplitudePx');
    uFrequencyPerPxLoc = gl.getUniformLocation(program, 'uFrequencyPerPx');
    uSeedsLoc =
      gl.getUniformLocation(program, 'uSeeds[0]') ??
      gl.getUniformLocation(program, 'uSeeds');
    gpuPipelineState = 'ready';
    return true;
  }

  function resolveLiveCssSize(): { cssW: number; cssH: number } {
    if (!observerMeasuredOnce) {
      const cw = canvas.clientWidth;
      const ch = canvas.clientHeight;
      if (cw > 0) cachedCssW = cw;
      if (ch > 0) cachedCssH = ch;
    }
    return {
      cssW: Math.max(1, cachedCssW || 640),
      cssH: Math.max(1, cachedCssH || (fadeStart >= 0.99 ? 840 : 340)),
    };
  }

  function syncCanvasSize(): { width: number; height: number; appliedScale: number } {
    const { cssW, cssH } = resolveLiveCssSize();
    const isCompactMobile =
      typeof window !== 'undefined' && (window.innerWidth || cssW) < 768;
    const rawDpr =
      typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const iso = computeIsotropicCliffordBufferDimensions({
      cssWidthPx: cssW,
      cssHeightPx: cssH,
      devicePixelRatio: rawDpr,
      isFullscreenBackdrop: fadeStart >= 0.99,
      isCompactMobile,
    });
    if (canvas.width !== iso.width || canvas.height !== iso.height) {
      canvas.width = iso.width;
      canvas.height = iso.height;
    }
    return { width: iso.width, height: iso.height, appliedScale: iso.appliedScale };
  }

  function stepSeedsForSurface(
    nowMs: number,
    localDtSec: number,
    widthPx: number,
    heightPx: number
  ): Float32Array {
    const lastSeedMs = seedLastSteppedTimeWeakMap.get(voronoiSeeds) ?? -1;
    let dtSeeds = 0;
    if (!paused) {
      if (lastSeedMs < 0) {
        dtSeeds = localDtSec * speed;
        seedLastSteppedTimeWeakMap.set(voronoiSeeds, nowMs);
      } else if (nowMs - lastSeedMs >= 2) {
        dtSeeds = Math.min(0.05, Math.max(0, (nowMs - lastSeedMs) * 0.001)) * speed;
        seedLastSteppedTimeWeakMap.set(voronoiSeeds, nowMs);
      }
    }
    return stepVoronoiSeedState(voronoiSeeds, dtSeeds, widthPx, heightPx);
  }

  function drawFrame(nowMs: number, forceSyncInit = false): void {
    if (destroyed) return;
    if (lastFrameMs < 0) lastFrameMs = nowMs;
    const dtSec = Math.min(0.05, Math.max(0, (nowMs - lastFrameMs) * 0.001));
    lastFrameMs = nowMs;
    accumTimeSec += dtSec * speed;

    stepUnifiedBackdropMathMorphState(
      morphState,
      nowMs,
      instantRetarget ? 0 : MATH_BACKDROP_MORPH_DURATION_MS
    );
    onMorphProgress?.(morphState.weightsCurrent[5]);

    if (gpuPipelineState === 'uninitialized') {
      if (forceSyncInit || !deferCompile) {
        beginGpuCompilation(forceSyncInit);
      } else {
        return;
      }
    }

    if (gpuPipelineState === 'compiling') {
      if (!finalizeGpuLinkIfReady(forceSyncInit)) {
        return;
      }
    }

    const wVor = morphState.weightsCurrent[4] + morphState.weightsCurrent[5];

    if (gpuPipelineState === 'ready' && gl && program) {
      const { width, height, appliedScale } = syncCanvasSize();
      gl.viewport(0, 0, width, height);
      gl.useProgram(program);
      if (vao) gl.bindVertexArray(vao);

      gl.uniform2f(uResolutionLoc, width, height);
      gl.uniform1f(uTimeLoc, accumTimeSec);
      gl.uniform1fv(uModeWeightsLoc, morphState.weightsCurrent);
      gl.uniform1f(uTileScaleLoc, morphState.tileScaleCurrent);
      gl.uniform1f(uFadeStartLoc, fadeStart);
      gl.uniform1f(uScrimAlphaLoc, morphState.scrimAlphaCurrent);
      gl.uniform3f(
        uScrimColorLoc,
        morphState.scrimColorCurrent[0],
        morphState.scrimColorCurrent[1],
        morphState.scrimColorCurrent[2]
      );
      gl.uniform3fv(uPaletteLoc, morphState.paletteCurrent);
      gl.uniform1f(uDensityLoc, appliedScale);

      if (wVor > 0.0005) {
        const waveScale =
          WAVE_VORONOI_DEFAULT_SCALE /
          Math.max(0.5, Math.min(4.0, morphState.tileScaleCurrent || 1.0));
        const waveParams = computeDensityScaledWaveVoronoiParams(appliedScale, waveScale);
        const pixelSeeds = stepSeedsForSurface(nowMs, dtSec, width, height);
        gl.uniform1f(uAmplitudePxLoc, waveParams.amplitudePx);
        gl.uniform1f(uFrequencyPerPxLoc, waveParams.frequencyPerPx);
        gl.uniform2fv(uSeedsLoc, pixelSeeds);
      }

      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (morphState.morphProgress >= 1.0 - 1e-5) {
        settledFramePresented = true;
      }
      if (!firstGpuFrameNotified) {
        firstGpuFrameNotified = true;
        onFirstGpuFrame?.();
      }
      return;
    }

    if (!ctx2d) {
      ctx2d = canvas.getContext('2d');
    }
    if (!ctx2d) return;

    const { cssW, cssH } = resolveLiveCssSize();
    const fbScale = Math.min(108 / cssW, 72 / cssH);
    const fw = Math.max(24, Math.round(cssW * fbScale));
    const fh = Math.max(16, Math.round(cssH * fbScale));
    if (canvas.width !== fw || canvas.height !== fh) {
      canvas.width = fw;
      canvas.height = fh;
      fallbackImageData = null;
    }
    if (!fallbackImageData) {
      fallbackImageData = ctx2d.createImageData(fw, fh);
    }
    const pixelSeeds =
      wVor > 0.0005 ? stepSeedsForSurface(nowMs, dtSec, fw, fh) : voronoiSeeds.pixelPositions;
    const data = fallbackImageData.data;
    let ptr = 0;
    for (let y = 0; y < fh; y++) {
      for (let x = 0; x < fw; x++) {
        const px = evaluateUnifiedBackdropMathPixelCpu({
          xPx: x,
          yPx: y,
          widthPx: fw,
          heightPx: fh,
          timeSec: accumTimeSec,
          fadeStartFraction: fadeStart,
          density: 1.0,
          morphState,
          pixelSeeds,
        });
        data[ptr++] = px.r;
        data[ptr++] = px.g;
        data[ptr++] = px.b;
        data[ptr++] = Math.round(px.alpha * 255);
      }
    }
    ctx2d.putImageData(fallbackImageData, 0, 0);
    if (morphState.morphProgress >= 1.0 - 1e-5) {
      settledFramePresented = true;
    }
    if (!firstGpuFrameNotified) {
      firstGpuFrameNotified = true;
      onFirstGpuFrame?.();
    }
  }

  function isMorphSettledForAutoRest(): boolean {
    return (
      pauseWhenMorphSettled &&
      morphState.morphProgress >= 1.0 - 1e-5 &&
      settledFramePresented
    );
  }

  function tick(nowMs: number): void {
    rafId = 0;
    if (destroyed || paused) return;
    if (!shouldYield || !shouldYield()) {
      drawFrame(nowMs, false);
    } else {
      lastFrameMs = nowMs;
      stepUnifiedBackdropMathMorphState(
        morphState,
        nowMs,
        instantRetarget ? 0 : MATH_BACKDROP_MORPH_DURATION_MS
      );
      settledFramePresented = false;
    }
    if (
      !destroyed &&
      !paused &&
      !isMorphSettledForAutoRest() &&
      typeof requestAnimationFrame === 'function'
    ) {
      rafId = requestAnimationFrame(tick);
    }
  }

  function scheduleWarmupAndStart(): void {
    if (destroyed) return;
    const startAfterWarmup = () => {
      idleHandle = 0;
      if (destroyed) return;
      beginGpuCompilation(false);
      if (!paused && !rafId && typeof requestAnimationFrame === 'function') {
        rafId = requestAnimationFrame(tick);
      }
    };

    if (deferCompile && typeof window !== 'undefined') {
      const winWithIdle = window as Window & {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      };
      if (typeof winWithIdle.requestIdleCallback === 'function') {
        idleUsingTimeout = false;
        idleHandle = winWithIdle.requestIdleCallback(startAfterWarmup, { timeout: 32 });
        return;
      }
      idleUsingTimeout = true;
      idleHandle = window.setTimeout(startAfterWarmup, 12);
      return;
    }

    beginGpuCompilation(false);
    if (!paused && typeof requestAnimationFrame === 'function') {
      rafId = requestAnimationFrame(tick);
    }
  }

  scheduleWarmupAndStart();

  return {
    updateConfig(patch) {
      if (patch.speed !== undefined) speed = clampNum(patch.speed, 0.25, 2.5, speed);
      const prevFadeStart = fadeStart;
      if (patch.fadeStartFraction !== undefined) {
        fadeStart = clampNum(patch.fadeStartFraction, 0.0, 1.0, fadeStart);
      }
      if (patch.scrimColorRgb !== undefined) customScrimColor = patch.scrimColorRgb;
      if (patch.shouldYieldFrame !== undefined) shouldYield = patch.shouldYieldFrame;
      if (patch.onFirstGpuFrame !== undefined) onFirstGpuFrame = patch.onFirstGpuFrame;
      if (patch.onMorphProgress !== undefined) onMorphProgress = patch.onMorphProgress;
      if (patch.pauseWhenMorphSettled !== undefined) {
        pauseWhenMorphSettled = Boolean(patch.pauseWhenMorphSettled);
      }
      if (patch.instantRetarget !== undefined) {
        instantRetarget = Boolean(patch.instantRetarget);
      }

      const nextAnim: BackdropAnimationId =
        patch.animation !== undefined
          ? patch.animation
          : patch.mode !== undefined
            ? patch.mode
            : morphState.targetAnimation;
      const nextPalette: CliffordPaletteId = patch.palette ?? morphState.targetPalette;
      const nextTile = patch.tileScale ?? morphState.tileScaleTarget;
      const nextScrim = patch.scrimAlpha ?? morphState.scrimAlphaTarget;
      const nowMs = typeof performance !== 'undefined' ? performance.now() : 0;

      const didRetarget = retargetUnifiedBackdropMathMorphState(morphState, {
        animation: nextAnim,
        palette: nextPalette,
        tileScale: nextTile,
        scrimAlpha: nextScrim,
        scrimColorRgb: customScrimColor,
        nowMs,
        instantSnap: instantRetarget,
      });

      if (didRetarget || Math.abs(fadeStart - prevFadeStart) > 1e-4) {
        settledFramePresented = false;
      }

      if (!destroyed && !paused && !isMorphSettledForAutoRest()) {
        if (gpuPipelineState === 'uninitialized') {
          beginGpuCompilation(false);
        }
        if (!rafId && typeof requestAnimationFrame === 'function') {
          lastFrameMs = -1;
          rafId = requestAnimationFrame(tick);
        }
      }
    },
    renderNow(timestampMs) {
      drawFrame(timestampMs ?? (typeof performance !== 'undefined' ? performance.now() : 0), true);
    },
    setPaused(nextPaused) {
      if (paused === nextPaused) return;
      paused = nextPaused;
      if (paused) {
        if (rafId && typeof cancelAnimationFrame === 'function') {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (!isMorphSettledForAutoRest()) {
        lastFrameMs = -1;
        if (gpuPipelineState === 'uninitialized') {
          beginGpuCompilation(false);
        }
        if (!rafId && typeof requestAnimationFrame === 'function') {
          rafId = requestAnimationFrame(tick);
        }
      }
    },
    isAutoResting() {
      return !destroyed && !paused && rafId === 0 && isMorphSettledForAutoRest();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      if (idleHandle && typeof window !== 'undefined') {
        const winWithIdle = window as Window & {
          cancelIdleCallback?: (id: number) => void;
        };
        if (!idleUsingTimeout && typeof winWithIdle.cancelIdleCallback === 'function') {
          winWithIdle.cancelIdleCallback(idleHandle);
        } else {
          window.clearTimeout(idleHandle);
        }
        idleHandle = 0;
      }
      if (rafId && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (resizeObserver) {
        resizeObserver.disconnect();
        resizeObserver = null;
      }
      if (gl) {
        try {
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT);
        } catch {
          // Ignore clear errors during teardown
        }
        if (pendingVs) gl.deleteShader(pendingVs);
        if (pendingFs) gl.deleteShader(pendingFs);
        if (pendingProg) gl.deleteProgram(pendingProg);
        if (vao) gl.deleteVertexArray(vao);
        if (program) gl.deleteProgram(program);
        try {
          gl.getExtension('WEBGL_lose_context')?.loseContext();
        } catch {
          // Ignore context-loss cleanup errors
        }
        gl = null;
      }
      if (ctx2d) {
        try {
          ctx2d.clearRect(0, 0, canvas.width, canvas.height);
        } catch {
          // Ignore 2D clear errors
        }
        ctx2d = null;
        fallbackImageData = null;
      }
      canvas.width = 0;
      canvas.height = 0;
    },
  };
}

