# 4D Clifford Torus Seamless Animation Library (`clifford-torus-shader-library.md`)

> **Google AI Studio Drop-In Upload Bundle**: Contains the mathematical specification, the WebGL2 + 2D Canvas TypeScript module (`src/utils/cliffordTorusShaderLibrary.ts`), the Native Kotlin Android API 33+ AGSL `RuntimeShader` module (`CliffordTorusShaders.kt`), and the Lock-Screen + Per-Tab Customization wiring while keeping existing Polar & Wave Voronoi shaders 100% intact.

## 1. How the Rotating Torus Dictates the 2D Top-Frame Animations

Each 2D seamless animation in the top half of the reference video is the unwrapped $(u, v)$ surface texture of a **4D Clifford Torus rotating in $\\text{SO}(4)$ and stereographically projected into $\\mathbb{R}^3$ (a Dupin Cyclide)** as it slices through a static 3D procedural volume:

1. **Isometric Lift to the 4D Clifford Torus ($S^3 \\subset \\mathbb{R}^4$)**:
   Map 2D tiled screen coordinates $(u, v) = 2\\pi \\cdot \\text{uvTiled}$ onto $S^3$:
   `p0(u, v) = (cos u, sin u, cos v, sin v) / sqrt(2)`
   Because `cos` and `sin` are strictly $2\\pi$-periodic and isometric along both axes, every tile boundary in $X$ and $Y$ is mathematically seamless with zero inner-hole pinching.
2. **6-Plane $\\text{SO}(4)$ Rotation & Stereographic 3D Dupin Cyclide Projection**:
   Rotate `p0` in 4D (`p = R4(t) * p0 = (X, Y, Z, W)`) and stereographically project into $\\mathbb{R}^3$:
   `q(u, v, t) = (X, Y, Z) / (1.92 - W)`
   As `W` oscillates during 4D rotation, the 3D Dupin cyclide turns gracefully inside-out and sweeps across multi-scale slices of $\\mathbb{R}^3$ without ever translating linearly.
3. **3D Solid Volume Slicing (`F(q)` Unwrapped to the 2D Frame)**:
   * **`torus_venn_mosaic` (`00:00–00:04`)**: Slices a 3D lattice of orthogonal sine-planes and dual-offset periodic spheres using nearest-boundary XOR bit-flip parity and 1px screen-space derivative anti-aliasing.
   * **`torus_solar_caustics` (`00:05–00:09`)**: Slices a 3D domain-warped ridged multifractal turbulence volume.
   * **`torus_chromatic_contours` (`00:10–00:14`)**: Slices a smooth log-sum-exp 3D cellular Worley potential mapped through 7 concentric bullseye contour rings (nucleus, bright halo, inner ring, dark moat, cyan filament, outer rim, matrix).
   * **`torus_bauhaus_patchwork` (`00:15–00:19`)**: Slices an axis-aligned 3D cubic voxel grid (`floor(q * scale)`), turning flat 3D cube faces into interlocking curvilinear quilt blocks.

## 2. Lock-Screen Polar Voronoi Replacement & Per-Tab Customization Behavior

* **Voronoi Preserved Intact**: `voronoi_polar` and `voronoi_wave` remain untouched in `BACKDROP_ANIMATION_CATALOG` for any workspace tab (`home`, `products`, `detail`, `margins`, `buyers`, `settings`).
* **Automatic Lock-Screen Substitution**: Calling `resolveEffectiveSlotBackdrop('lock_screen', config, legacyLockPreset)` automatically upgrades `voronoi_polar` on the Lock Screen to `config.lockScreenPolarReplacement` (defaulting to `torus_venn_mosaic` or whichever Clifford Torus animation the user selects), while rendering full-bleed (`fadeStartFraction = 1.0`).
* **Simple Per-Tab Assignment**: Call `updateSlotBackdropSetting(config, slot, { animation, palette, speed, tileScale })` and `saveBackdropCustomizationConfig(config)` (persisted under `rh_tab_backdrop_config_v1` with strictly non-sensitive enum/numeric settings) and pass `fadeStartFraction = 0.50` + `shouldYieldFrame: () => HxTicker.isTouchScrollYielding()` on tab headers.

## 3. TypeScript Module (`src/utils/cliffordTorusShaderLibrary.ts`)

```ts
/**
 * cliffordTorusShaderLibrary.ts
 * ============================================================================
 * 4D Clifford Torus -> Stereographic Dupin Cyclide 3D Solid-Field Slicing Library
 * + Per-Tab & Lock-Screen Customization Registry for QVault.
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
 *   - Provides simple non-sensitive per-tab customization across 'lock_screen',
 *     'home', 'products', 'detail', 'margins', 'buyers', and 'settings'.
 * ============================================================================
 */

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
    shortLabel: 'Off',
    engine: 'none',
    modeIndex: -3,
    defaultPalette: 'emerald_obsidian',
  },
] as const;

export const APP_BACKDROP_SLOTS: readonly { slot: AppBackdropSlot; label: string }[] = [
  { slot: 'lock_screen', label: 'Lock Screen' },
  { slot: 'home', label: 'Home' },
  { slot: 'products', label: 'Products' },
  { slot: 'detail', label: 'Product Detail' },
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

// ============================================================================
// PER-TAB & LOCK-SCREEN CUSTOMIZATION REGISTRY (NON-SENSITIVE UI PREFERENCES)
// ============================================================================

export const TAB_BACKDROP_STORAGE_KEY = 'rh_tab_backdrop_config_v1';

export function createDefaultBackdropCustomizationConfig(): BackdropCustomizationConfig {
  return {
    version: 1,
    lockScreenPolarReplacement: 'torus_venn_mosaic',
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
        animation: 'torus_solar_caustics',
        palette: 'emerald_obsidian',
        speed: 0.85,
        tileScale: 1.35,
        scrimAlpha: 0.30,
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

    return {
      version: 1,
      lockScreenPolarReplacement: replacement,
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
  } catch {
    // Ignore quota or sandboxed storage restrictions cleanly
  }
}

export function updateSlotBackdropSetting(
  config: BackdropCustomizationConfig,
  slot: AppBackdropSlot,
  patch: Partial<SlotBackdropSetting>
): BackdropCustomizationConfig {
  const current = config.slots[slot];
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

  return {
    ...config,
    lockScreenPolarReplacement:
      slot === 'lock_screen' && isCliffordTorusMode(updated.animation)
        ? updated.animation
        : config.lockScreenPolarReplacement,
    slots: {
      ...config.slots,
      [slot]: updated,
    },
  };
}

/**
 * Resolves the effective animation for any slot ('lock_screen' or workspace tab).
 * When 'lock_screen' receives legacyPreset === 'voronoi_polar' (or its slot is set to
 * 'voronoi_polar'), it automatically substitutes `config.lockScreenPolarReplacement`
 * (the 4D Clifford Torus animation) while keeping Polar & Wave Voronoi intact for
 * any workspace tab where the user selects them.
 */
export function resolveEffectiveSlotBackdrop(
  slot: AppBackdropSlot,
  config: BackdropCustomizationConfig,
  legacyLockPresetOverride?: string
): SlotBackdropSetting & { modeIndex: number; usesCliffordTorusEngine: boolean } {
  const base = config.slots[slot] ?? createDefaultBackdropCustomizationConfig().slots[slot];
  let effectiveAnimation = base.animation;

  if (slot === 'lock_screen') {
    if (legacyLockPresetOverride && isCliffordTorusMode(legacyLockPresetOverride)) {
      effectiveAnimation = legacyLockPresetOverride;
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

  return {
    ...base,
    animation: effectiveAnimation,
    modeIndex: descriptor.modeIndex,
    usesCliffordTorusEngine: descriptor.engine === 'clifford_torus_4d',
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

export const CLIFFORD_TORUS_WEBGL2_FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform vec2 uResolution;
uniform float uTime;
uniform int uMode;          // 0: Venn Mosaic, 1: Solar Caustics, 2: Chromatic Contours, 3: Bauhaus Patchwork
uniform float uTileScale;   // Default ~1.35
uniform float uFadeStart;   // 1.0 = full-bleed lock screen; 0.50 = top-header vertical fade
uniform float uScrimAlpha;  // Dark legibility scrim blend (0.0 .. 0.75)
uniform vec3 uScrimColor;   // Default vec3(0.016, 0.043, 0.031) (#040B08)
uniform vec3 uPalette[8];   // 8 RGB swatches in 0..1

const float PI = 3.14159265359;
const float TAU = 6.28318530718;
const float INV_SQRT2 = 0.70710678118;
const float STEREO_D = 1.92;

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

// Stereographic projection from 4D S^3 Clifford Torus -> 3D Dupin Cyclide coordinates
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
  for (int i = 0; i < 5; i++) {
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
  for (int i = 0; i < 5; i++) {
    float r = 1.0 - abs(noise3D(p));
    r = r * r * weight;
    weight = clamp(r * 1.75, 0.20, 1.0);
    sum += r * amp;
    p = rot * p * 2.08 + vec3(-1.3, 2.1, -0.8);
    amp *= 0.48;
  }
  return clamp(sum, 0.0, 1.0);
}

vec3 sampleRamp8(float t) {
  float x = clamp(t, 0.0, 0.9999) * 7.0;
  int i0 = int(floor(x));
  int i1 = min(7, i0 + 1);
  float f = smoothstep(0.0, 1.0, fract(x));
  return mix(uPalette[i0], uPalette[i1], f);
}

// Mode 0 (00:00-00:04): Exact Nearest-Boundary XOR Bit-Flip Venn Parity Mosaic
vec3 evalVennMosaic3D(vec3 q) {
  vec3 g = q * 1.55;
  float s0 = sin(g.x * PI);
  float s1 = sin(g.y * PI);
  float s2 = sin(g.z * PI);
  float s3 = (cos(g.x * TAU) + cos(g.y * TAU) + cos(g.z * TAU)) + 0.35;
  float s4 = (cos((g.x + 0.5) * TAU) + cos((g.y + 0.5) * TAU) + cos((g.z + 0.5) * TAU)) + 0.55;

  int id = 0;
  if (s0 >= 0.0) id = id ^ 1;
  if (s1 >= 0.0) id = id ^ 2;
  if (s2 >= 0.0) id = id ^ 4;
  if (s3 >= 0.0) id = id ^ 3;
  if (s4 >= 0.0) id = id ^ 6;

  float d0 = abs(s0) / max(fwidth(s0), 1e-4);
  float d1 = abs(s1) / max(fwidth(s1), 1e-4);
  float d2 = abs(s2) / max(fwidth(s2), 1e-4);
  float d3 = abs(s3) / max(fwidth(s3), 1e-4);
  float d4 = abs(s4) / max(fwidth(s4), 1e-4);

  float minPx = d0;
  int flipMask = 1;
  if (d1 < minPx) { minPx = d1; flipMask = 2; }
  if (d2 < minPx) { minPx = d2; flipMask = 4; }
  if (d3 < minPx) { minPx = d3; flipMask = 3; }
  if (d4 < minPx) { minPx = d4; flipMask = 6; }

  int neighborId = (id ^ flipMask) & 7;
  vec3 colSelf = uPalette[id & 7];
  vec3 colOther = uPalette[neighborId];
  return mix(colOther, colSelf, smoothstep(0.0, 1.0, minPx * 0.5 + 0.5));
}

// Mode 1 (00:05-00:09): 3D Domain-Warped Ridged Multifractal Caustics Sliced by Torus
vec3 evalSolarCaustics3D(vec3 q) {
  vec3 s = q * 2.05;
  vec3 warp = vec3(
    fbm3D(s),
    fbm3D(s + vec3(3.1, -1.7, 2.4)),
    fbm3D(s + vec3(-2.6, 2.9, -1.3))
  );
  float ridge = ridgedFbm3D(s * 1.35 + warp * 0.95);
  float billow = 0.5 + 0.5 * fbm3D(s * 2.60 - warp * 0.60);
  float lum = clamp(pow(ridge * 0.84 + billow * 0.24, 1.28), 0.0, 1.0);
  return sampleRamp8(lum);
}

// Mode 2 (00:10-00:14): Smooth 3D Cellular Mitosis & Concentric Bullseye Iso-Contours
vec3 evalChromaticContours3D(vec3 q) {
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

  vec3 col = uPalette[5];
  col = mix(col, uPalette[4], smoothstep(0.14, 0.21, d));
  col = mix(col, uPalette[3], smoothstep(0.23, 0.30, d));
  col = mix(col, uPalette[2], smoothstep(0.31, 0.38, d));
  col = mix(col, uPalette[1], smoothstep(0.45, 0.52, d));
  col = mix(col, uPalette[6], smoothstep(0.56, 0.63, d));
  vec3 matrixBg = mix(uPalette[0], uPalette[7], 0.5 + 0.5 * sin(x.x * 1.7 - x.z * 1.5));
  col = mix(col, matrixBg, smoothstep(0.64, 0.74, d));
  return col;
}

// Mode 3 (00:15-00:19): 3D Axis-Aligned Cubic Voxel Quilt Sliced by Dupin Cyclide
vec3 swatchForVoxel(vec3 cell) {
  float parity = mod(cell.x + cell.y * 2.0 + cell.z * 3.0, 4.0);
  float h = floor(hash31(cell) * 2.0);
  int idx = int(mod(parity * 2.0 + h, 8.0));
  return uPalette[idx];
}

vec3 evalBauhausPatchwork3D(vec3 q) {
  vec3 g = q * 1.72;
  vec3 cell = floor(g);
  vec3 f = fract(g);
  vec3 fw = max(fwidth(g), vec3(1e-4));

  vec3 dLow = f / fw;
  vec3 dHigh = (vec3(1.0) - f) / fw;

  float minPx = dLow.x;
  vec3 neighborStep = vec3(-1.0, 0.0, 0.0);
  if (dHigh.x < minPx) { minPx = dHigh.x; neighborStep = vec3(1.0, 0.0, 0.0); }
  if (dLow.y < minPx)  { minPx = dLow.y;  neighborStep = vec3(0.0, -1.0, 0.0); }
  if (dHigh.y < minPx) { minPx = dHigh.y; neighborStep = vec3(0.0, 1.0, 0.0); }
  if (dLow.z < minPx)  { minPx = dLow.z;  neighborStep = vec3(0.0, 0.0, -1.0); }
  if (dHigh.z < minPx) { minPx = dHigh.z; neighborStep = vec3(0.0, 0.0, 1.0); }

  vec3 colSelf = swatchForVoxel(cell);
  vec3 colNeighbor = swatchForVoxel(cell + neighborStep);
  vec3 patchCol = mix(colNeighbor, colSelf, smoothstep(0.0, 1.0, minPx * 0.5 + 0.5));
  float seam = smoothstep(0.0, 1.15, minPx);
  return patchCol * (0.90 + 0.10 * seam);
}

void main() {
  float minDim = max(min(uResolution.x, uResolution.y), 1.0);
  vec2 topUv = vec2(vUv.x, 1.0 - vUv.y);
  vec2 uvTiled = ((gl_FragCoord.xy - 0.5 * uResolution) / minDim) * uTileScale;

  vec3 q = projectToDupin3D(rotateSO4(liftCliffordTorus(uvTiled), uTime));

  vec3 col;
  if (uMode == 0) {
    col = evalVennMosaic3D(q);
  } else if (uMode == 1) {
    col = evalSolarCaustics3D(q);
  } else if (uMode == 2) {
    col = evalChromaticContours3D(q);
  } else {
    col = evalBauhausPatchwork3D(q);
  }

  col = mix(col, uScrimColor, clamp(uScrimAlpha, 0.0, 0.85));

  float alpha = 1.0;
  if (uFadeStart < 0.999) {
    float fadeT = clamp((topUv.y - uFadeStart) / max(1.0 - uFadeStart, 1e-4), 0.0, 1.0);
    float dither = (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
    alpha = clamp(1.0 - smoothstep(0.0, 1.0, fadeT) + dither, 0.0, 1.0);
  }

  fragColor = vec4(col * alpha, alpha);
}
`;

// ============================================================================
// ZERO-GC WEBGL2 + 2D CANVAS FALLBACK SURFACE CONTROLLER
// ============================================================================

export interface CliffordTorusSurfaceOptions {
  canvas: HTMLCanvasElement;
  mode?: CliffordTorusModeId;
  palette?: CliffordPaletteId;
  speed?: number;
  tileScale?: number;
  /** 1.0 for full-bleed Lock Screen; 0.50 for top tab header banners */
  fadeStartFraction?: number;
  scrimAlpha?: number;
  scrimColorRgb?: readonly [number, number, number];
  /** Optional Pass 31 Touch-Scroll Yield Gate hook (`HxTicker.isTouchScrollYielding`) */
  shouldYieldFrame?: () => boolean;
}

export interface CliffordTorusSurfaceController {
  updateConfig(patch: Partial<Omit<CliffordTorusSurfaceOptions, 'canvas'>>): void;
  renderNow(timestampMs?: number): void;
  setPaused(paused: boolean): void;
  destroy(): void;
}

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

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  source: string
): WebGLShader | null {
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

export function mountCliffordTorusSurface(
  initialOptions: CliffordTorusSurfaceOptions
): CliffordTorusSurfaceController {
  const { canvas } = initialOptions;
  let mode: CliffordTorusModeId = initialOptions.mode ?? 'torus_venn_mosaic';
  let palette: CliffordPaletteId = initialOptions.palette ?? 'emerald_obsidian';
  let speed = clampNum(initialOptions.speed, 0.25, 2.5, 1.0);
  let tileScale = clampNum(initialOptions.tileScale, 0.75, 5.0, 1.35);
  let fadeStart = clampNum(initialOptions.fadeStartFraction, 0.0, 1.0, 1.0);
  let scrimAlpha = clampNum(initialOptions.scrimAlpha, 0.0, 0.85, 0.30);
  let scrimColor: readonly [number, number, number] =
    initialOptions.scrimColorRgb ?? [0.016, 0.043, 0.031];
  let shouldYield = initialOptions.shouldYieldFrame;

  const paletteFlat = new Float32Array(24);
  flattenPaletteSwatches(palette, mode, paletteFlat);

  let destroyed = false;
  let paused = false;
  let rafId = 0;
  let accumTimeSec = 0;
  let lastFrameMs = -1;

  let gl: WebGL2RenderingContext | null = null;
  let program: WebGLProgram | null = null;
  let vao: WebGLVertexArrayObject | null = null;
  let uResolutionLoc: WebGLUniformLocation | null = null;
  let uTimeLoc: WebGLUniformLocation | null = null;
  let uModeLoc: WebGLUniformLocation | null = null;
  let uTileScaleLoc: WebGLUniformLocation | null = null;
  let uFadeStartLoc: WebGLUniformLocation | null = null;
  let uScrimAlphaLoc: WebGLUniformLocation | null = null;
  let uScrimColorLoc: WebGLUniformLocation | null = null;
  let uPaletteLoc: WebGLUniformLocation | null = null;

  try {
    const candidateGl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: true,
      powerPreference: 'low-power',
    });
    if (candidateGl && !isSoftwareWebGlRenderer(candidateGl)) {
      const vs = compileShader(candidateGl, candidateGl.VERTEX_SHADER, CLIFFORD_TORUS_WEBGL2_VERT);
      const fs = compileShader(
        candidateGl,
        candidateGl.FRAGMENT_SHADER,
        CLIFFORD_TORUS_WEBGL2_FRAG
      );
      if (vs && fs) {
        const prog = candidateGl.createProgram();
        if (prog) {
          candidateGl.attachShader(prog, vs);
          candidateGl.attachShader(prog, fs);
          candidateGl.linkProgram(prog);
          candidateGl.deleteShader(vs);
          candidateGl.deleteShader(fs);
          if (candidateGl.getProgramParameter(prog, candidateGl.LINK_STATUS)) {
            gl = candidateGl;
            program = prog;
            vao = candidateGl.createVertexArray();
            uResolutionLoc = candidateGl.getUniformLocation(prog, 'uResolution');
            uTimeLoc = candidateGl.getUniformLocation(prog, 'uTime');
            uModeLoc = candidateGl.getUniformLocation(prog, 'uMode');
            uTileScaleLoc = candidateGl.getUniformLocation(prog, 'uTileScale');
            uFadeStartLoc = candidateGl.getUniformLocation(prog, 'uFadeStart');
            uScrimAlphaLoc = candidateGl.getUniformLocation(prog, 'uScrimAlpha');
            uScrimColorLoc = candidateGl.getUniformLocation(prog, 'uScrimColor');
            uPaletteLoc = candidateGl.getUniformLocation(prog, 'uPalette[0]');
          }
        }
      }
    }
  } catch {
    gl = null;
  }

  let ctx2d: CanvasRenderingContext2D | null = null;
  let fallbackImageData: ImageData | null = null;

  function modeToIndex(m: CliffordTorusModeId): number {
    switch (m) {
      case 'torus_venn_mosaic':
        return 0;
      case 'torus_solar_caustics':
        return 1;
      case 'torus_chromatic_contours':
        return 2;
      case 'torus_bauhaus_patchwork':
        return 3;
    }
  }

  function syncCanvasSize(maxDpr: number): { width: number; height: number } {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, maxDpr);
    const w = Math.max(1, Math.round((rect.width || canvas.width || 320) * dpr));
    const h = Math.max(1, Math.round((rect.height || canvas.height || 180) * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    return { width: w, height: h };
  }

  function drawFrame(nowMs: number): void {
    if (destroyed) return;
    if (lastFrameMs < 0) lastFrameMs = nowMs;
    const dtSec = Math.min(0.05, Math.max(0, (nowMs - lastFrameMs) * 0.001));
    lastFrameMs = nowMs;
    accumTimeSec += dtSec * speed;

    if (gl && program) {
      const { width, height } = syncCanvasSize(1.75);
      gl.viewport(0, 0, width, height);
      gl.useProgram(program);
      if (vao) gl.bindVertexArray(vao);
      gl.uniform2f(uResolutionLoc, width, height);
      gl.uniform1f(uTimeLoc, accumTimeSec);
      gl.uniform1i(uModeLoc, modeToIndex(mode));
      gl.uniform1f(uTileScaleLoc, tileScale);
      gl.uniform1f(uFadeStartLoc, fadeStart);
      gl.uniform1f(uScrimAlphaLoc, scrimAlpha);
      gl.uniform3f(uScrimColorLoc, scrimColor[0], scrimColor[1], scrimColor[2]);
      gl.uniform3fv(uPaletteLoc, paletteFlat);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return;
    }

    if (!ctx2d) {
      ctx2d = canvas.getContext('2d');
    }
    if (!ctx2d) return;

    const fw = 96;
    const fh = 64;
    if (canvas.width !== fw || canvas.height !== fh) {
      canvas.width = fw;
      canvas.height = fh;
      fallbackImageData = null;
    }
    if (!fallbackImageData) {
      fallbackImageData = ctx2d.createImageData(fw, fh);
    }
    const data = fallbackImageData.data;
    const minDim = Math.min(fw, fh);
    let ptr = 0;
    for (let y = 0; y < fh; y++) {
      const yNorm = y / fh;
      let alpha = 1.0;
      if (fadeStart < 0.999) {
        const fadeT = Math.max(0, Math.min(1, (yNorm - fadeStart) / Math.max(1e-4, 1 - fadeStart)));
        alpha = 1 - smoothstepCpu(0, 1, fadeT);
      }
      for (let x = 0; x < fw; x++) {
        const uTiled = ((x - 0.5 * fw) / minDim) * tileScale;
        const vTiled = ((y - 0.5 * fh) / minDim) * tileScale;
        const rgb = sampleCliffordTorusColorCpu(uTiled, vTiled, accumTimeSec, mode, palette);
        const r = rgb[0] * (1 - scrimAlpha) + scrimColor[0] * scrimAlpha;
        const g = rgb[1] * (1 - scrimAlpha) + scrimColor[1] * scrimAlpha;
        const b = rgb[2] * (1 - scrimAlpha) + scrimColor[2] * scrimAlpha;
        data[ptr++] = Math.round(r * 255);
        data[ptr++] = Math.round(g * 255);
        data[ptr++] = Math.round(b * 255);
        data[ptr++] = Math.round(alpha * 255);
      }
    }
    ctx2d.putImageData(fallbackImageData, 0, 0);
  }

  function tick(nowMs: number): void {
    if (destroyed || paused) return;
    if (!shouldYield || !shouldYield()) {
      drawFrame(nowMs);
    } else {
      lastFrameMs = nowMs;
    }
    if (typeof requestAnimationFrame === 'function') {
      rafId = requestAnimationFrame(tick);
    }
  }

  if (typeof requestAnimationFrame === 'function') {
    rafId = requestAnimationFrame(tick);
  }

  return {
    updateConfig(patch) {
      let paletteChanged = false;
      if (patch.mode && isCliffordTorusMode(patch.mode) && patch.mode !== mode) {
        mode = patch.mode;
        paletteChanged = true;
      }
      if (patch.palette && VALID_PALETTE_IDS.has(patch.palette) && patch.palette !== palette) {
        palette = patch.palette;
        paletteChanged = true;
      }
      if (paletteChanged) {
        flattenPaletteSwatches(palette, mode, paletteFlat);
      }
      if (patch.speed !== undefined) speed = clampNum(patch.speed, 0.25, 2.5, speed);
      if (patch.tileScale !== undefined) tileScale = clampNum(patch.tileScale, 0.75, 5.0, tileScale);
      if (patch.fadeStartFraction !== undefined) {
        fadeStart = clampNum(patch.fadeStartFraction, 0.0, 1.0, fadeStart);
      }
      if (patch.scrimAlpha !== undefined) {
        scrimAlpha = clampNum(patch.scrimAlpha, 0.0, 0.85, scrimAlpha);
      }
      if (patch.scrimColorRgb) scrimColor = patch.scrimColorRgb;
      if (patch.shouldYieldFrame !== undefined) shouldYield = patch.shouldYieldFrame;
    },
    renderNow(timestampMs) {
      drawFrame(timestampMs ?? (typeof performance !== 'undefined' ? performance.now() : 0));
    },
    setPaused(nextPaused) {
      if (paused === nextPaused) return;
      paused = nextPaused;
      if (paused) {
        if (rafId && typeof cancelAnimationFrame === 'function') {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else {
        lastFrameMs = -1;
        if (typeof requestAnimationFrame === 'function') {
          rafId = requestAnimationFrame(tick);
        }
      }
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      if (rafId && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (gl) {
        if (vao) gl.deleteVertexArray(vao);
        if (program) gl.deleteProgram(program);
        try {
          gl.getExtension('WEBGL_lose_context')?.loseContext();
        } catch {
          // Ignore context-loss cleanup errors
        }
        gl = null;
      }
    },
  };
}
```

## 4. Native Kotlin Android AGSL Module (`CliffordTorusShaders.kt`)

```kotlin
package com.rescriptinghouse.apothecary.ui

import android.graphics.RuntimeShader
import android.os.Build
import androidx.compose.animation.core.withInfiniteAnimationFrameMillis
import androidx.compose.foundation.Canvas
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ShaderBrush
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.floor
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * CliffordTorusShaders.kt
 * ============================================================================
 * Native Kotlin Android API 33+ AGSL (`RuntimeShader`) + API 26-32 Canvas Fallback
 * for the 4D Clifford Torus -> Stereographic 3D Dupin Cyclide Solid-Field Slicing
 * Animation Library, plus Per-Tab & Lock-Screen Customization Models.
 *
 * Synchronized 1:1 with `cliffordTorusShaderLibrary.ts`:
 *   - Mode 0 (`torus_venn_mosaic`): Nearest-boundary XOR bit-flip Venn parity mosaic
 *   - Mode 1 (`torus_solar_caustics`): 3D domain-warped ridged multifractal caustics
 *   - Mode 2 (`torus_chromatic_contours`): 3D cellular mitosis concentric bullseyes
 *   - Mode 3 (`torus_bauhaus_patchwork`): 3D axis-aligned cubic voxel quilt
 *   - Keeps Polar Voronoi & Wave Voronoi 100% intact while replacing `voronoi_polar`
 *     on the Lock Screen when selected and supporting per-tab customization.
 * ============================================================================
 */

enum class BackdropAnimationMode(
    val storageId: String,
    val displayLabel: String,
    val agslModeIndex: Int,
    val usesCliffordEngine: Boolean
) {
    TORUS_VENN_MOSAIC("torus_venn_mosaic", "Venn Mosaic", 0, true),
    TORUS_SOLAR_CAUSTICS("torus_solar_caustics", "Caustic Flow", 1, true),
    TORUS_CHROMATIC_CONTOURS("torus_chromatic_contours", "Cell Contours", 2, true),
    TORUS_BAUHAUS_PATCHWORK("torus_bauhaus_patchwork", "Wave Quilt", 3, true),
    VORONOI_POLAR("voronoi_polar", "Polar Voronoi", -1, false),
    VORONOI_WAVE("voronoi_wave", "Wave Voronoi", -2, false),
    NONE("none", "Off", -3, false);

    companion object {
        fun fromId(id: String?): BackdropAnimationMode =
            entries.firstOrNull { it.storageId == id } ?: TORUS_VENN_MOSAIC

        fun resolveForSlot(
            slot: AppBackdropSlotKey,
            selected: BackdropAnimationMode,
            lockPolarReplacement: BackdropAnimationMode = TORUS_VENN_MOSAIC
        ): BackdropAnimationMode {
            if (slot == AppBackdropSlotKey.LOCK_SCREEN && selected == VORONOI_POLAR) {
                return if (lockPolarReplacement.usesCliffordEngine) lockPolarReplacement else TORUS_VENN_MOSAIC
            }
            return selected
        }
    }
}

enum class CliffordPalettePreset(val storageId: String, val displayLabel: String) {
    EMERALD_OBSIDIAN("emerald_obsidian", "Frosted Emerald"),
    GLACIAL_MARINE("glacial_marine", "Glacial Marine"),
    SMOKED_ROSE_EMERALD("smoked_rose_emerald", "Rose & Emerald"),
    VIDEO_AUTHENTIC("video_authentic", "Studio Chromatic");

    companion object {
        fun fromId(id: String?): CliffordPalettePreset =
            entries.firstOrNull { it.storageId == id } ?: EMERALD_OBSIDIAN
    }
}

enum class AppBackdropSlotKey(val storageId: String, val displayLabel: String) {
    LOCK_SCREEN("lock_screen", "Lock Screen"),
    HOME("home", "Home"),
    PRODUCTS("products", "Products"),
    DETAIL("detail", "Product Detail"),
    MARGINS("margins", "Margins"),
    BUYERS("buyers", "Buyers"),
    SETTINGS("settings", "Settings")
}

data class SlotBackdropConfig(
    val animation: BackdropAnimationMode,
    val palette: CliffordPalettePreset = CliffordPalettePreset.EMERALD_OBSIDIAN,
    val speed: Float = 1.0f,
    val tileScale: Float = 1.35f,
    val scrimAlpha: Float = 0.30f
)

object CliffordPaletteTable {
    fun swatchesFor(
        palette: CliffordPalettePreset,
        mode: BackdropAnimationMode
    ): FloatArray {
        val rows: Array<FloatArray> = when (palette) {
            CliffordPalettePreset.EMERALD_OBSIDIAN -> when (mode) {
                BackdropAnimationMode.TORUS_CHROMATIC_CONTOURS -> arrayOf(
                    floatArrayOf(0.043f, 0.149f, 0.114f),
                    floatArrayOf(0.369f, 0.890f, 0.725f),
                    floatArrayOf(0.012f, 0.039f, 0.027f),
                    floatArrayOf(0.063f, 0.482f, 0.353f),
                    floatArrayOf(0.663f, 0.949f, 0.835f),
                    floatArrayOf(0.918f, 0.992f, 0.965f),
                    floatArrayOf(0.169f, 0.408f, 0.365f),
                    floatArrayOf(0.067f, 0.220f, 0.169f)
                )
                else -> arrayOf(
                    floatArrayOf(0.027f, 0.090f, 0.067f),
                    floatArrayOf(0.059f, 0.239f, 0.180f),
                    floatArrayOf(0.063f, 0.725f, 0.506f),
                    floatArrayOf(0.663f, 0.949f, 0.835f),
                    floatArrayOf(0.176f, 0.416f, 0.369f),
                    floatArrayOf(0.831f, 0.894f, 0.871f),
                    floatArrayOf(0.106f, 0.325f, 0.255f),
                    floatArrayOf(0.016f, 0.043f, 0.031f)
                )
            }
            CliffordPalettePreset.GLACIAL_MARINE -> when (mode) {
                BackdropAnimationMode.TORUS_CHROMATIC_CONTOURS -> arrayOf(
                    floatArrayOf(0.145f, 0.298f, 0.467f),
                    floatArrayOf(0.549f, 0.855f, 0.961f),
                    floatArrayOf(0.039f, 0.094f, 0.165f),
                    floatArrayOf(0.235f, 0.482f, 0.667f),
                    floatArrayOf(0.745f, 0.929f, 0.980f),
                    floatArrayOf(0.949f, 0.992f, 1.000f),
                    floatArrayOf(0.306f, 0.545f, 0.655f),
                    floatArrayOf(0.196f, 0.388f, 0.569f)
                )
                else -> arrayOf(
                    floatArrayOf(0.114f, 0.231f, 0.369f),
                    floatArrayOf(0.173f, 0.361f, 0.529f),
                    floatArrayOf(0.392f, 0.486f, 0.545f),
                    floatArrayOf(0.306f, 0.545f, 0.655f),
                    floatArrayOf(0.549f, 0.753f, 0.839f),
                    floatArrayOf(0.835f, 0.929f, 0.976f),
                    floatArrayOf(0.224f, 0.443f, 0.600f),
                    floatArrayOf(0.051f, 0.129f, 0.216f)
                )
            }
            CliffordPalettePreset.SMOKED_ROSE_EMERALD -> when (mode) {
                BackdropAnimationMode.TORUS_CHROMATIC_CONTOURS -> arrayOf(
                    floatArrayOf(0.220f, 0.098f, 0.176f),
                    floatArrayOf(0.663f, 0.949f, 0.835f),
                    floatArrayOf(0.039f, 0.020f, 0.031f),
                    floatArrayOf(0.482f, 0.220f, 0.376f),
                    floatArrayOf(0.984f, 0.812f, 0.910f),
                    floatArrayOf(0.949f, 0.992f, 0.973f),
                    floatArrayOf(0.118f, 0.369f, 0.286f),
                    floatArrayOf(0.310f, 0.145f, 0.247f)
                )
                else -> arrayOf(
                    floatArrayOf(0.055f, 0.027f, 0.043f),
                    floatArrayOf(0.180f, 0.090f, 0.141f),
                    floatArrayOf(0.059f, 0.239f, 0.180f),
                    floatArrayOf(0.663f, 0.949f, 0.835f),
                    floatArrayOf(0.984f, 0.812f, 0.910f),
                    floatArrayOf(0.376f, 0.255f, 0.341f),
                    floatArrayOf(0.129f, 0.349f, 0.278f),
                    floatArrayOf(0.024f, 0.059f, 0.047f)
                )
            }
            CliffordPalettePreset.VIDEO_AUTHENTIC -> when (mode) {
                BackdropAnimationMode.TORUS_SOLAR_CAUSTICS -> arrayOf(
                    floatArrayOf(0.067f, 0.008f, 0.004f),
                    floatArrayOf(0.239f, 0.039f, 0.008f),
                    floatArrayOf(0.490f, 0.110f, 0.027f),
                    floatArrayOf(0.745f, 0.255f, 0.082f),
                    floatArrayOf(0.918f, 0.478f, 0.227f),
                    floatArrayOf(0.988f, 0.737f, 0.498f),
                    floatArrayOf(1.000f, 0.902f, 0.776f),
                    floatArrayOf(1.000f, 0.976f, 0.933f)
                )
                BackdropAnimationMode.TORUS_CHROMATIC_CONTOURS -> arrayOf(
                    floatArrayOf(0.839f, 0.365f, 0.722f),
                    floatArrayOf(0.533f, 0.910f, 0.949f),
                    floatArrayOf(0.196f, 0.047f, 0.259f),
                    floatArrayOf(0.580f, 0.220f, 0.761f),
                    floatArrayOf(0.863f, 0.941f, 0.275f),
                    floatArrayOf(0.875f, 0.973f, 0.949f),
                    floatArrayOf(0.435f, 0.686f, 0.949f),
                    floatArrayOf(0.945f, 0.490f, 0.808f)
                )
                BackdropAnimationMode.TORUS_BAUHAUS_PATCHWORK -> arrayOf(
                    floatArrayOf(0.157f, 0.294f, 0.341f),
                    floatArrayOf(0.490f, 0.616f, 0.522f),
                    floatArrayOf(0.169f, 0.227f, 0.118f),
                    floatArrayOf(0.898f, 0.663f, 0.322f),
                    floatArrayOf(0.722f, 0.365f, 0.157f),
                    floatArrayOf(0.478f, 0.110f, 0.141f),
                    floatArrayOf(0.620f, 0.165f, 0.408f),
                    floatArrayOf(0.839f, 0.831f, 0.769f)
                )
                else -> arrayOf(
                    floatArrayOf(0.031f, 0.141f, 0.353f),
                    floatArrayOf(0.078f, 0.784f, 0.659f),
                    floatArrayOf(0.651f, 0.957f, 0.863f),
                    floatArrayOf(0.549f, 0.384f, 1.000f),
                    floatArrayOf(1.000f, 0.365f, 0.561f),
                    floatArrayOf(1.000f, 0.722f, 0.361f),
                    floatArrayOf(0.220f, 0.596f, 0.925f),
                    floatArrayOf(0.043f, 0.298f, 0.447f)
                )
            }
        }
        val flat = FloatArray(24)
        for (i in 0 until 8) {
            flat[i * 3] = rows[i][0]
            flat[i * 3 + 1] = rows[i][1]
            flat[i * 3 + 2] = rows[i][2]
        }
        return flat
    }
}

const val CLIFFORD_TORUS_AGSL_SHADER = """
uniform float2 uResolution;
uniform float uTime;
uniform int uMode;
uniform float uTileScale;
uniform float uFadeStart;
uniform float uScrimAlpha;
uniform float3 uScrimColor;
uniform float3 uC0;
uniform float3 uC1;
uniform float3 uC2;
uniform float3 uC3;
uniform float3 uC4;
uniform float3 uC5;
uniform float3 uC6;
uniform float3 uC7;

const float PI = 3.14159265359;
const float TAU = 6.28318530718;
const float INV_SQRT2 = 0.70710678118;
const float STEREO_D = 1.92;

float3 getSwatch(int idx) {
    if (idx == 0) return uC0;
    if (idx == 1) return uC1;
    if (idx == 2) return uC2;
    if (idx == 3) return uC3;
    if (idx == 4) return uC4;
    if (idx == 5) return uC5;
    if (idx == 6) return uC6;
    return uC7;
}

int xorBit3(int a, int b) {
    int r = 0;
    if (((a / 1) % 2) != ((b / 1) % 2)) r += 1;
    if (((a / 2) % 2) != ((b / 2) % 2)) r += 2;
    if (((a / 4) % 2) != ((b / 4) % 2)) r += 4;
    return r;
}

float4 liftClifford(float2 uvTiled) {
    float2 ang = uvTiled * TAU;
    return float4(cos(ang.x), sin(ang.x), cos(ang.y), sin(ang.y)) * INV_SQRT2;
}

float4 rotateSO4(float4 p, float t) {
    float a1 = t * 0.44;
    float a2 = t * 0.31;
    float a3 = t * 0.23;
    float c1 = cos(a1), s1 = sin(a1);
    float c2 = cos(a2), s2 = sin(a2);
    float c3 = cos(a3), s3 = sin(a3);

    float4 q1 = float4(
        p.x * c1 - p.w * s1,
        p.y * c2 - p.z * s2,
        p.y * s2 + p.z * c2,
        p.x * s1 + p.w * c1
    );
    float4 q2 = float4(
        q1.x * c3 - q1.y * s3,
        q1.x * s3 + q1.y * c3,
        q1.z * c1 - q1.w * s1,
        q1.z * s1 + q1.w * c1
    );
    float a4 = a2 * 0.75;
    float c4 = cos(a4), s4 = sin(a4);
    return float4(
        q2.x,
        q2.y * c4 - q2.w * s4,
        q2.z,
        q2.y * s4 + q2.w * c4
    );
}

float3 projectToDupin3D(float4 p4) {
    return p4.xyz / max(STEREO_D - p4.w, 0.50);
}

float hash31(float3 p) {
    p = fract(p * float3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.x + p.y) * p.z);
}

float3 hash33(float3 p) {
    p = fract(p * float3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.xxy + p.yxx) * p.zyx);
}

float noise3D(float3 x) {
    float3 i = floor(x);
    float3 f = fract(x);
    float3 u = f * f * (3.0 - 2.0 * f);

    float n000 = hash31(i + float3(0.0, 0.0, 0.0));
    float n100 = hash31(i + float3(1.0, 0.0, 0.0));
    float n010 = hash31(i + float3(0.0, 1.0, 0.0));
    float n110 = hash31(i + float3(1.0, 1.0, 0.0));
    float n001 = hash31(i + float3(0.0, 0.0, 1.0));
    float n101 = hash31(i + float3(1.0, 0.0, 1.0));
    float n011 = hash31(i + float3(0.0, 1.0, 1.0));
    float n111 = hash31(i + float3(1.0, 1.0, 1.0));

    float nx00 = mix(n000, n100, u.x);
    float nx10 = mix(n010, n110, u.x);
    float nx01 = mix(n001, n101, u.x);
    float nx11 = mix(n011, n111, u.x);

    return mix(mix(nx00, nx10, u.y), mix(nx01, nx11, u.y), u.z) * 2.0 - 1.0;
}

float fbm3D(float3 p) {
    float sum = 0.0;
    float amp = 0.52;
    for (int i = 0; i < 4; i++) {
        sum += amp * noise3D(p);
        p = float3(
             0.80 * p.x + 0.48 * p.y - 0.36 * p.z,
            -0.48 * p.x + 0.87 * p.y + 0.11 * p.z,
             0.36 * p.x + 0.08 * p.y + 0.93 * p.z
        ) * 2.03 + float3(1.7, -2.3, 0.9);
        amp *= 0.50;
    }
    return sum;
}

float ridgedFbm3D(float3 p) {
    float sum = 0.0;
    float amp = 0.56;
    float weight = 1.0;
    for (int i = 0; i < 4; i++) {
        float r = 1.0 - abs(noise3D(p));
        r = r * r * weight;
        weight = clamp(r * 1.75, 0.20, 1.0);
        sum += r * amp;
        p = float3(
             0.80 * p.x - 0.48 * p.y + 0.36 * p.z,
             0.48 * p.x + 0.87 * p.y + 0.11 * p.z,
            -0.36 * p.x + 0.08 * p.y + 0.93 * p.z
        ) * 2.08 + float3(-1.3, 2.1, -0.8);
        amp *= 0.48;
    }
    return clamp(sum, 0.0, 1.0);
}

float3 sampleRamp8(float t) {
    float x = clamp(t, 0.0, 0.9999) * 7.0;
    int i0 = int(floor(x));
    int i1 = min(7, i0 + 1);
    float f = smoothstep(0.0, 1.0, fract(x));
    return mix(getSwatch(i0), getSwatch(i1), f);
}

float3 swatchForVoxel(float3 cell) {
    float parity = mod(cell.x + cell.y * 2.0 + cell.z * 3.0, 4.0);
    float h = floor(hash31(cell) * 2.0);
    int idx = int(mod(parity * 2.0 + h, 8.0));
    return getSwatch(idx);
}

half4 main(float2 fragCoord) {
    float minDim = max(min(uResolution.x, uResolution.y), 1.0);
    float2 uvTiled = ((fragCoord - 0.5 * uResolution) / minDim) * uTileScale;
    float2 uvStepX = (((fragCoord + float2(1.0, 0.0)) - 0.5 * uResolution) / minDim) * uTileScale;
    float2 uvStepY = (((fragCoord + float2(0.0, 1.0)) - 0.5 * uResolution) / minDim) * uTileScale;

    float3 q = projectToDupin3D(rotateSO4(liftClifford(uvTiled), uTime));
    float3 qDx = projectToDupin3D(rotateSO4(liftClifford(uvStepX), uTime)) - q;
    float3 qDy = projectToDupin3D(rotateSO4(liftClifford(uvStepY), uTime)) - q;

    float3 col;
    if (uMode == 0) {
        float3 g = q * 1.55;
        float3 gStep = max(abs(qDx * 1.55) + abs(qDy * 1.55), float3(1e-4));
        float s0 = sin(g.x * PI);
        float s1 = sin(g.y * PI);
        float s2 = sin(g.z * PI);
        float s3 = (cos(g.x * TAU) + cos(g.y * TAU) + cos(g.z * TAU)) + 0.35;
        float s4 = (cos((g.x + 0.5) * TAU) + cos((g.y + 0.5) * TAU) + cos((g.z + 0.5) * TAU)) + 0.55;

        int id = 0;
        if (s0 >= 0.0) id = xorBit3(id, 1);
        if (s1 >= 0.0) id = xorBit3(id, 2);
        if (s2 >= 0.0) id = xorBit3(id, 4);
        if (s3 >= 0.0) id = xorBit3(id, 3);
        if (s4 >= 0.0) id = xorBit3(id, 6);

        float fw0 = max(abs(cos(g.x * PI)) * PI * gStep.x, 1e-4);
        float fw1 = max(abs(cos(g.y * PI)) * PI * gStep.y, 1e-4);
        float fw2 = max(abs(cos(g.z * PI)) * PI * gStep.z, 1e-4);
        float fw3 = max(TAU * (abs(sin(g.x * TAU)) * gStep.x + abs(sin(g.y * TAU)) * gStep.y + abs(sin(g.z * TAU)) * gStep.z), 1e-4);
        float fw4 = max(TAU * (abs(sin((g.x + 0.5) * TAU)) * gStep.x + abs(sin((g.y + 0.5) * TAU)) * gStep.y + abs(sin((g.z + 0.5) * TAU)) * gStep.z), 1e-4);

        float minPx = abs(s0) / fw0;
        int flipMask = 1;
        float d1 = abs(s1) / fw1;
        float d2 = abs(s2) / fw2;
        float d3 = abs(s3) / fw3;
        float d4 = abs(s4) / fw4;
        if (d1 < minPx) { minPx = d1; flipMask = 2; }
        if (d2 < minPx) { minPx = d2; flipMask = 4; }
        if (d3 < minPx) { minPx = d3; flipMask = 3; }
        if (d4 < minPx) { minPx = d4; flipMask = 6; }

        int neighborId = xorBit3(id, flipMask);
        col = mix(getSwatch(neighborId), getSwatch(id), smoothstep(0.0, 1.0, minPx * 0.5 + 0.5));
    } else if (uMode == 1) {
        float3 s = q * 2.05;
        float3 warp = float3(
            fbm3D(s),
            fbm3D(s + float3(3.1, -1.7, 2.4)),
            fbm3D(s + float3(-2.6, 2.9, -1.3))
        );
        float ridge = ridgedFbm3D(s * 1.35 + warp * 0.95);
        float billow = 0.5 + 0.5 * fbm3D(s * 2.60 - warp * 0.60);
        col = sampleRamp8(clamp(pow(ridge * 0.84 + billow * 0.24, 1.28), 0.0, 1.0));
    } else if (uMode == 2) {
        float3 x = q * 2.15;
        float3 baseCell = floor(x);
        float3 fracPos = fract(x);
        float kSmooth = 6.4;
        float accumExp = 0.0;
        for (int dz = -1; dz <= 1; dz++) {
            for (int dy = -1; dy <= 1; dy++) {
                for (int dx = -1; dx <= 1; dx++) {
                    float3 offset = float3(float(dx), float(dy), float(dz));
                    float3 jitter = 0.18 + 0.64 * hash33(baseCell + offset);
                    float3 diff = offset + jitter - fracPos;
                    accumExp += exp(-kSmooth * length(diff));
                }
            }
        }
        float smoothDist = -log(max(accumExp, 1e-6)) / kSmooth;
        float waveUndulation = 0.035 * (sin(x.x * 2.2) * cos(x.y * 2.2) + sin(x.y * 2.2) * cos(x.z * 2.2));
        float d = clamp((smoothDist + waveUndulation) * 1.48, 0.0, 1.0);

        col = uC5;
        col = mix(col, uC4, smoothstep(0.14, 0.21, d));
        col = mix(col, uC3, smoothstep(0.23, 0.30, d));
        col = mix(col, uC2, smoothstep(0.31, 0.38, d));
        col = mix(col, uC1, smoothstep(0.45, 0.52, d));
        col = mix(col, uC6, smoothstep(0.56, 0.63, d));
        float3 matrixBg = mix(uC0, uC7, 0.5 + 0.5 * sin(x.x * 1.7 - x.z * 1.5));
        col = mix(col, matrixBg, smoothstep(0.64, 0.74, d));
    } else {
        float3 g = q * 1.72;
        float3 cell = floor(g);
        float3 f = fract(g);
        float3 fw = max(abs(qDx * 1.72) + abs(qDy * 1.72), float3(1e-4));

        float3 dLow = f / fw;
        float3 dHigh = (float3(1.0) - f) / fw;

        float minPx = dLow.x;
        float3 neighborStep = float3(-1.0, 0.0, 0.0);
        if (dHigh.x < minPx) { minPx = dHigh.x; neighborStep = float3(1.0, 0.0, 0.0); }
        if (dLow.y < minPx)  { minPx = dLow.y;  neighborStep = float3(0.0, -1.0, 0.0); }
        if (dHigh.y < minPx) { minPx = dHigh.y; neighborStep = float3(0.0, 1.0, 0.0); }
        if (dLow.z < minPx)  { minPx = dLow.z;  neighborStep = float3(0.0, 0.0, -1.0); }
        if (dHigh.z < minPx) { minPx = dHigh.z; neighborStep = float3(0.0, 0.0, 1.0); }

        float3 colSelf = swatchForVoxel(cell);
        float3 colNeighbor = swatchForVoxel(cell + neighborStep);
        float3 patchCol = mix(colNeighbor, colSelf, smoothstep(0.0, 1.0, minPx * 0.5 + 0.5));
        col = patchCol * (0.90 + 0.10 * smoothstep(0.0, 1.15, minPx));
    }

    col = mix(col, uScrimColor, clamp(uScrimAlpha, 0.0, 0.85));

    float alpha = 1.0;
    if (uFadeStart < 0.999) {
        float yNorm = fragCoord.y / max(uResolution.y, 1.0);
        float fadeT = clamp((yNorm - uFadeStart) / max(1.0 - uFadeStart, 1e-4), 0.0, 1.0);
        float dither = (fract(sin(dot(fragCoord, float2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
        alpha = clamp(1.0 - smoothstep(0.0, 1.0, fadeT) + dither, 0.0, 1.0);
    }

    return half4(half3(col * alpha), half(alpha));
}
"""

@Composable
fun CliffordTorusBackdropSurface(
    config: SlotBackdropConfig,
    fullBleedBackdrop: Boolean,
    isTouchScrollYielding: Boolean = false,
    modifier: Modifier = Modifier
) {
    if (!config.animation.usesCliffordEngine) return

    var timeSec by remember { mutableFloatStateOf(0f) }

    LaunchedEffect(config.speed, isTouchScrollYielding) {
        if (isTouchScrollYielding) return@LaunchedEffect
        var lastMs = -1L
        while (true) {
            withInfiniteAnimationFrameMillis { nowMs ->
                if (lastMs >= 0L) {
                    val dt = ((nowMs - lastMs).coerceIn(0L, 50L) / 1000f)
                    timeSec += dt * config.speed
                }
                lastMs = nowMs
            }
        }
    }

    val swatches = remember(config.palette, config.animation) {
        CliffordPaletteTable.swatchesFor(config.palette, config.animation)
    }

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        val runtimeShader = remember { RuntimeShader(CLIFFORD_TORUS_AGSL_SHADER) }
        val brush = remember(runtimeShader) { ShaderBrush(runtimeShader) }

        Canvas(modifier = modifier) {
            runtimeShader.setFloatUniform("uResolution", size.width, size.height)
            runtimeShader.setFloatUniform("uTime", timeSec)
            runtimeShader.setIntUniform("uMode", config.animation.agslModeIndex)
            runtimeShader.setFloatUniform("uTileScale", config.tileScale)
            runtimeShader.setFloatUniform("uFadeStart", if (fullBleedBackdrop) 1.0f else 0.50f)
            runtimeShader.setFloatUniform("uScrimAlpha", config.scrimAlpha)
            runtimeShader.setFloatUniform("uScrimColor", 0.016f, 0.043f, 0.031f)
            for (i in 0 until 8) {
                runtimeShader.setFloatUniform(
                    "uC$i",
                    swatches[i * 3],
                    swatches[i * 3 + 1],
                    swatches[i * 3 + 2]
                )
            }
            drawRect(brush = brush, size = size)
        }
    } else {
        // API 26-32 Coarse Grid Canvas Fallback
        Canvas(modifier = modifier) {
            val cols = 20
            val rows = 14
            val cellW = size.width / cols
            val cellH = size.height / rows
            val minDim = min(size.width, size.height).coerceAtLeast(1f)
            val invSqrt2 = (1.0 / sqrt(2.0)).toFloat()
            val fadeStart = if (fullBleedBackdrop) 1.0f else 0.50f

            for (ry in 0 until rows) {
                val cy = (ry + 0.5f) * cellH
                val yNorm = cy / size.height.coerceAtLeast(1f)
                val alpha = if (fadeStart < 0.999f) {
                    (1f - ((yNorm - fadeStart) / (1f - fadeStart)).coerceIn(0f, 1f))
                } else 1f
                for (cxIdx in 0 until cols) {
                    val cx = (cxIdx + 0.5f) * cellW
                    val uAng = (((cx - 0.5f * size.width) / minDim) * config.tileScale * 2.0 * PI).toFloat()
                    val vAng = (((cy - 0.5f * size.height) / minDim) * config.tileScale * 2.0 * PI).toFloat()
                    val a1 = timeSec * 0.44f
                    val px = (cos(uAng) * cos(a1) - sin(vAng) * sin(a1)) * invSqrt2
                    val py = (sin(uAng) * cos(a1 * 0.7f)) * invSqrt2
                    val pz = (cos(vAng) * cos(a1) + cos(uAng) * sin(a1)) * invSqrt2
                    val pw = (sin(vAng) * cos(a1) + cos(uAng) * sin(a1)) * invSqrt2
                    val invD = 1f / max(0.50f, 1.92f - pw)
                    val qx = px * invD * 1.55f
                    val qy = py * invD * 1.55f
                    val qz = pz * invD * 1.55f
                    val ix = floor(qx).toInt()
                    val iy = floor(qy).toInt()
                    val iz = floor(qz).toInt()
                    val sp = if (hypot(qx - ix - 0.5f, qz - iz - 0.5f) < 0.56f) 3 else 0
                    val idx = (((ix * 3 + iy * 5 + iz * 7 + sp) % 8) + 8) % 8
                    val sr = swatches[idx * 3] * (1f - config.scrimAlpha) + 0.016f * config.scrimAlpha
                    val sg = swatches[idx * 3 + 1] * (1f - config.scrimAlpha) + 0.043f * config.scrimAlpha
                    val sb = swatches[idx * 3 + 2] * (1f - config.scrimAlpha) + 0.031f * config.scrimAlpha
                    drawRect(
                        color = Color(sr, sg, sb, alpha),
                        topLeft = Offset(cxIdx * cellW, ry * cellH),
                        size = Size(cellW + 1f, cellH + 1f)
                    )
                }
            }
        }
    }
}
```
