import React, { useEffect, useMemo, useRef, useState } from 'react';
import { HxTicker } from '../lib/hx-lagless-pwa-engine.ts';
import { scrubEphemeralPlaintextExportBuffer } from '../utils/platform.ts';
import {
  generateArchitecturalSpiderWebGeometry,
  generateAutumnFallingLeavesCanopy,
  stepRealisticLeafAerodynamics,
  createInitialContinuousLeafFluidState,
  advanceContinuousLeafFluidState,
  sampleAtmosphericTurbulenceField,
  getBotanicalLeafMeshDescriptor,
  computePointerAirWakeImpulse,
  runLeafAerodynamicSimulationSuite,
  loadCanopyAtmosphericPreset,
  saveCanopyAtmosphericPreset,
  getCanopyAtmosphericPresetDescriptor,
  normalizeCanopyAtmosphericPreset,
  generateProceduralSnowflakeCrystal,
  generateProceduralSnowfallCanopy,
  createInitialSnowflakeFluidState,
  stepProceduralSnowflakeAerodynamics,
  computeSnowDaySledRunState,
  computeSnowflakeFrostRimGlint,
  stepSnowDaySledBoostState,
  inspectSnowflakeCrystalMicroscope,
  exportSnowflakeSpecimenCardSvg,
  findNearestFallingSnowflakeIndex,
  computeSnowDayAuroraCurtainState,
  computeUnderLoginSceneLayout,
  compareSnowflakeCrystalSpecimens,
  parseSnowflakeHexSeedInput,
  CANOPY_PRESET_CHANGED_EVENT,
  DEFAULT_CANOPY_ATMOSPHERIC_PRESET,
  type ArchitecturalWebGeometryData,
  type AutumnFallingLeafNode,
  type AutumnLeafSpecies,
  type AutumnLeafTone,
  type ContinuousLeafFluidState,
  type BotanicalLeafMeshDescriptor,
  type PointerAirWakeInput,
  type LeafSimulationSuiteReport,
  type CanopyAtmosphericPreset,
  type SnowflakeCrystalHabit,
  type ProceduralSnowflakeDescriptor,
  type ContinuousSnowflakeFluidState,
  type SnowDaySledRunState,
  type FrostRimGlintMetrics,
  type SnowDaySledBoostState,
  type SnowflakeMicroscopeInspectionReport,
  type SnowDayAuroraCurtainState,
  type UnderLoginSceneLayoutMetrics,
  type SnowflakeSpecimenComparisonSummary,
} from '../utils/apothecaryStore.ts';
import { VoronoiPageHeaderBanner } from './VoronoiPageHeaderBanner.tsx';

export {
  generateArchitecturalSpiderWebGeometry,
  generateAutumnFallingLeavesCanopy,
  stepRealisticLeafAerodynamics,
  createInitialContinuousLeafFluidState,
  advanceContinuousLeafFluidState,
  sampleAtmosphericTurbulenceField,
  getBotanicalLeafMeshDescriptor,
  computePointerAirWakeImpulse,
  runLeafAerodynamicSimulationSuite,
  loadCanopyAtmosphericPreset,
  saveCanopyAtmosphericPreset,
  getCanopyAtmosphericPresetDescriptor,
  normalizeCanopyAtmosphericPreset,
  generateProceduralSnowflakeCrystal,
  generateProceduralSnowfallCanopy,
  createInitialSnowflakeFluidState,
  stepProceduralSnowflakeAerodynamics,
  computeSnowDaySledRunState,
  computeSnowflakeFrostRimGlint,
  stepSnowDaySledBoostState,
  inspectSnowflakeCrystalMicroscope,
  exportSnowflakeSpecimenCardSvg,
  findNearestFallingSnowflakeIndex,
  computeSnowDayAuroraCurtainState,
  computeUnderLoginSceneLayout,
  compareSnowflakeCrystalSpecimens,
  parseSnowflakeHexSeedInput,
  DEFAULT_CANOPY_ATMOSPHERIC_PRESET,
  type ArchitecturalWebGeometryData,
  type AutumnFallingLeafNode,
  type ContinuousLeafFluidState,
  type BotanicalLeafMeshDescriptor,
  type PointerAirWakeInput,
  type LeafSimulationSuiteReport,
  type CanopyAtmosphericPreset,
  type FrostRimGlintMetrics,
  type SnowDaySledBoostState,
  type SnowflakeCrystalHabit,
  type ProceduralSnowflakeDescriptor,
  type ContinuousSnowflakeFluidState,
  type SnowDaySledRunState,
  type SnowDayAuroraCurtainState,
  type UnderLoginSceneLayoutMetrics,
  type SnowflakeSpecimenComparisonSummary,
};

interface SeasonalGeometricSpiderWebsProps {
  isOpening?: boolean;
  enabledOverride?: boolean;
  preset?: CanopyAtmosphericPreset;
}

/**
 * Renders anatomically faithful, organically curved (`128x128` cubic-Bezier) botanical leaf meshes
 * for Sugar Maple ('maple'), Maidenhair Ginkgo ('ginkgo'), and Scarlet Oak ('oak') with:
 * 1. Curved cubic-Bezier (`C`) blade lamina and tapered curved petiole stem
 * 2. 3D desiccated camber curl shadow & dynamic sunlit cuticle highlight (`[data-leaf-specular-facets="true"]`)
 * 3. Matte abaxial underside layer (`[data-leaf-abaxial-underside="true"]`) smoothly revealed during 3D flips
 * 4. Hierarchical primary and secondary vascular venation
 */
export const renderOrganicBotanicalLeafMesh = (
  species: AutumnLeafSpecies,
  baseGradUrl: string
) => {
  const desc = getBotanicalLeafMeshDescriptor(species);

  return (
    <>
      {/* Tapered Curved Petiole Stem (100% Opaque Woody Stem Fill) */}
      <path
        d={desc.petiolePathD}
        fill="#4A1E10"
        fillOpacity={1}
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Base Organic Cubic-Bezier Botanical Lamina (100% Opaque Solid Leaf Body) */}
      <path
        d={desc.laminaPathD}
        fill={baseGradUrl}
        fillOpacity={1}
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* 3D Camber Trough & Recessed Sinus Shadow Contour */}
      <path
        d={desc.abaxialShadowPathD}
        fill="url(#qvaultFacetShadowOverlay)"
        stroke="none"
      />
      {/* Mid-Lamina Warm Subsurface Diffusion */}
      <path
        d={desc.adaxialHighlightPathD}
        fill="url(#qvaultFacetMidToneOverlay)"
        stroke="none"
      />
      {/* Dynamic Sunlit Adaxial Cuticle Highlight (modulated by 3D normal vector n dot L) */}
      <g data-leaf-specular-facets="true" style={{ opacity: 0.72 }}>
        <path
          d={desc.adaxialHighlightPathD}
          fill="url(#qvaultFacetSunlitOverlay)"
          stroke="none"
        />
        {desc.marginSerrationPathD && (
          <path
            d={desc.marginSerrationPathD}
            stroke="#FFFDF2"
            strokeWidth="0.95"
            strokeLinecap="round"
            fill="none"
            opacity="0.52"
          />
        )}
      </g>
      {/* Dynamic Matte Abaxial Underside Layer (revealed smoothly when normalZ < 0 during 3D flips) */}
      <g data-leaf-abaxial-underside="true" style={{ opacity: 0 }}>
        <path
          d={desc.laminaPathD}
          fill="url(#qvaultAbaxialUndersideOverlay)"
          stroke="none"
        />
      </g>
      {/* Primary Vascular Midrib / Palmate / Dichotomous Trunks */}
      <path
        d={desc.primaryVeinPathD}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        opacity="0.88"
      />
      {/* Secondary Branching Lateral Venation */}
      <path
        d={desc.secondaryVeinPathD}
        strokeWidth="1.0"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        opacity="0.68"
      />
      {/* Fine Anastomosing Tertiary Venation Network */}
      {desc.tertiaryVeinPathD && (
        <path
          d={desc.tertiaryVeinPathD}
          data-leaf-tertiary-venation="true"
          strokeWidth="0.68"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
          opacity="0.46"
        />
      )}
    </>
  );
};

// Alias retained for backward compatibility with existing module imports
export const renderPolygonalBotanicalLeafMesh = renderOrganicBotanicalLeafMesh;

/**
 * Renders an individually synthesized 6-fold (`D6` dihedral symmetry) ice crystal SVG mesh
 * from a `ProceduralSnowflakeDescriptor` so no two snowflakes share the same silhouette.
 */
export const renderProceduralSnowflakeCrystalSvg = (
  flake: ProceduralSnowflakeDescriptor
) => {
  return (
    <>
      <path
        data-snowflake-inner-plate="true"
        d={flake.innerPlatePathD}
        fill="url(#qvaultSnowflakeCoreGrad)"
        fillOpacity={0.44}
        stroke="#D8F3FF"
        strokeWidth="1.05"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        data-snowflake-internal-ribs="true"
        d={flake.internalRibsPathD}
        fill="none"
        stroke="#B8E8FF"
        strokeWidth="0.92"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.78"
      />
      <path
        data-snowflake-primary-arms="true"
        d={flake.armPathD}
        fill="none"
        stroke="#F4FBFF"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        data-snowflake-sub-branches="true"
        d={flake.subBranchPathD}
        fill="none"
        stroke="#C9EEFF"
        strokeWidth="1.18"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        data-snowflake-specular-glint="true"
        d={flake.facetHighlightPathD}
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="1.05"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.9"
      />
    </>
  );
};

const resolveToneGradientUrl = (tone: AutumnLeafTone): string => {
  if (tone === 'russet') return 'url(#qvaultAutumnRussetGrad)';
  if (tone === 'champagne') return 'url(#qvaultAutumnChampagneGrad)';
  return 'url(#qvaultAutumnBronzeGrad)';
};

/**
 * Unified Seasonal Login Canopy supporting:
 * 1. `golden_hour`: Anatomically realistic, organically curved falling botanical leaves
 * 2. `rain` ("Snow"): Procedural 6-Fold (`D6`) Dendritic Snowfall Generator where no two snowflakes
 *    look or fall the same way (and mutate their crystal geometry on every wrap-around pass)
 * 3. `frost` ("Snow Day"): Layered winter sledding hill with a looping animated child sledding down
 *    on a wooden toboggan (with runner snow spray and fluttering scarf) amidst live procedural snowfall
 * 4. `voronoi_polar` / `voronoi_wave`: Fullscreen GPU/Canvas Voronoi shaders
 */
export const SeasonalGeometricSpiderWebs: React.FC<
  SeasonalGeometricSpiderWebsProps
> = ({ isOpening = false, preset }) => {
  const [persistedPreset, setPersistedPreset] =
    useState<CanopyAtmosphericPreset>(() => loadCanopyAtmosphericPreset());
  const activePreset: CanopyAtmosphericPreset = preset || persistedPreset;
  const presetDesc = useMemo(
    () => getCanopyAtmosphericPresetDescriptor(activePreset),
    [activePreset]
  );
  const presetDescRef = useRef(presetDesc);
  presetDescRef.current = presetDesc;
  const activePresetRef = useRef<CanopyAtmosphericPreset>(activePreset);
  activePresetRef.current = activePreset;

  const isWinterSnowPreset =
    activePreset === 'rain' || activePreset === 'frost';
  const activeCanopyFamily: 'voronoi' | 'snow' | 'leaves' =
    presetDesc.kind === 'voronoi'
      ? 'voronoi'
      : isWinterSnowPreset
        ? 'snow'
        : 'leaves';
  const activeCanopyFamilyRef = useRef<'voronoi' | 'snow' | 'leaves'>(
    activeCanopyFamily
  );
  activeCanopyFamilyRef.current = activeCanopyFamily;

  useEffect(() => {
    if (activeCanopyFamily !== 'snow' && typeof document !== 'undefined') {
      const rootStyle = document.documentElement.style;
      rootStyle.setProperty('--qvault-frost-rim-opacity', '0');
      rootStyle.setProperty('--qvault-frost-proximity', '0');
    }
  }, [activeCanopyFamily]);

  useEffect(() => {
    const onPresetChange = (ev: Event) => {
      const detail = (ev as CustomEvent<{ preset?: CanopyAtmosphericPreset }>)
        ?.detail;
      if (detail?.preset) {
        setPersistedPreset(detail.preset);
      } else {
        setPersistedPreset(loadCanopyAtmosphericPreset());
      }
    };
    window.addEventListener(CANOPY_PRESET_CHANGED_EVENT, onPresetChange);
    return () => {
      window.removeEventListener(CANOPY_PRESET_CHANGED_EVENT, onPresetChange);
    };
  }, []);

  const autumnLeaves = useMemo(() => generateAutumnFallingLeavesCanopy(18), []);
  const initialSnowflakes = useMemo(
    () => generateProceduralSnowfallCanopy(22, 0x51f09a3d),
    []
  );
  const snowFlakesRef = useRef<ProceduralSnowflakeDescriptor[]>(
    initialSnowflakes.map((f) => ({ ...f }))
  );

  const leafDomRefs = useRef<Array<HTMLDivElement | null>>([]);
  const specularGroupRefs = useRef<Array<SVGGElement | null>>([]);
  const abaxialGroupRefs = useRef<Array<SVGGElement | null>>([]);
  const fluidStatesRef = useRef<ContinuousLeafFluidState[]>([]);

  const snowDomRefs = useRef<Array<HTMLDivElement | null>>([]);
  const snowInnerPlateRefs = useRef<Array<SVGPathElement | null>>([]);
  const snowInternalRibsRefs = useRef<Array<SVGPathElement | null>>([]);
  const snowArmPathRefs = useRef<Array<SVGPathElement | null>>([]);
  const snowSubBranchRefs = useRef<Array<SVGPathElement | null>>([]);
  const snowGlintRefs = useRef<Array<SVGPathElement | null>>([]);
  const snowFluidStatesRef = useRef<ContinuousSnowflakeFluidState[]>([]);
  const lastSnowGlintOpacityRef = useRef<number[]>([]);
  const lastLeafSpecOpacityRef = useRef<number[]>([]);
  const lastLeafAbaxialOpacityRef = useRef<number[]>([]);

  const [microscopeOpen, setMicroscopeOpen] = useState<boolean>(false);
  const [inspectedFlakeIdx, setInspectedFlakeIdx] = useState<number>(0);
  const [pinnedCompareFlakeIdx, setPinnedCompareFlakeIdx] = useState<
    number | null
  >(null);
  const [customHexSeedInput, setCustomHexSeedInput] = useState<string>('');
  const [specimenTransitionState, setSpecimenTransitionState] = useState<
    'settled' | 'gliding'
  >('settled');
  const [autoGlideEnabled, setAutoGlideEnabled] = useState<boolean>(false);
  const [copiedSpecimenSvg, setCopiedSpecimenSvg] = useState<boolean>(false);
  const transitionTimerRef = useRef<number>(0);

  const [sceneLayout, setSceneLayout] = useState<UnderLoginSceneLayoutMetrics>(
    () => {
      if (typeof window === 'undefined') {
        return computeUnderLoginSceneLayout(1440, 900, 522, false);
      }
      const vw = Math.max(320, window.innerWidth || 1440);
      const vh = Math.max(320, window.innerHeight || 900);
      const isMobile =
        vw < 768 ||
        (typeof navigator !== 'undefined' &&
          /Android|Mobile/i.test(navigator.userAgent || ''));
      return computeUnderLoginSceneLayout(vw, vh, Math.round(vh * 0.58), isMobile);
    }
  );
  const sceneLayoutRef = useRef<UnderLoginSceneLayoutMetrics>(sceneLayout);
  sceneLayoutRef.current = sceneLayout;

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }
    const measureUnderLoginClearance = () => {
      const vw = Math.max(320, window.innerWidth || 1440);
      const vh = Math.max(320, window.innerHeight || 900);
      const unlockEl =
        document.querySelector('[data-testid="login-unlock-submit-btn"]') ||
        document.querySelector('[data-testid="login-pin-unlock-submit-btn"]') ||
        document.querySelector('[data-testid="login-input-perimeter-box"]');
      let unlockBottomPx = Math.round(vh * 0.58);
      if (unlockEl) {
        const rect = unlockEl.getBoundingClientRect();
        if (rect.bottom > 80 && rect.bottom < vh - 20) {
          unlockBottomPx = Math.round(rect.bottom);
        }
      }
      const isMobile =
        vw < 768 ||
        (typeof navigator !== 'undefined' &&
          /Android|Mobile/i.test(navigator.userAgent || ''));
      const nextMetrics = computeUnderLoginSceneLayout(
        vw,
        vh,
        unlockBottomPx,
        isMobile
      );
      setSceneLayout((prev) => {
        if (
          prev.hillTopPx === nextMetrics.hillTopPx &&
          prev.hillHeightPx === nextMetrics.hillHeightPx &&
          prev.microscopeScale === nextMetrics.microscopeScale &&
          prev.recommendedSnowflakeCount ===
            nextMetrics.recommendedSnowflakeCount
        ) {
          return prev;
        }
        return nextMetrics;
      });
    };

    measureUnderLoginClearance();
    const initialTimer = window.setTimeout(measureUnderLoginClearance, 60);
    window.addEventListener('resize', measureUnderLoginClearance, {
      passive: true,
    });

    let resizeObs: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObs = new ResizeObserver(() => {
        measureUnderLoginClearance();
      });
      const authChamber = document.querySelector(
        '[data-testid="locked-geometry-auth-chamber"]'
      );
      const perimeterBox = document.querySelector(
        '[data-testid="login-input-perimeter-box"]'
      );
      if (authChamber) resizeObs.observe(authChamber);
      if (perimeterBox) resizeObs.observe(perimeterBox);
    }

    return () => {
      window.clearTimeout(initialTimer);
      window.removeEventListener('resize', measureUnderLoginClearance);
      resizeObs?.disconnect();
    };
  }, [activePreset]);

  const glideToCrystalIndex = (nextIdx: number) => {
    const total = Math.max(1, initialSnowflakes.length);
    const normalized = ((nextIdx % total) + total) % total;
    if (transitionTimerRef.current) {
      window.clearTimeout(transitionTimerRef.current);
    }
    setSpecimenTransitionState('gliding');
    transitionTimerRef.current = window.setTimeout(() => {
      setInspectedFlakeIdx(normalized);
      setSpecimenTransitionState('settled');
      transitionTimerRef.current = 0;
    }, 115);
  };

  const applyCustomHexSeedToActiveCrystal = (
    rawInput: string,
    targetIdx: number
  ) => {
    const parsed = parseSnowflakeHexSeedInput(rawInput, targetIdx);
    const synthesized = generateProceduralSnowflakeCrystal(
      targetIdx,
      parsed.seedUnsigned
    );
    snowFlakesRef.current[targetIdx] = synthesized;
    const el = snowDomRefs.current[targetIdx];
    if (el) {
      el.setAttribute('data-snowflake-habit', synthesized.habit);
      el.setAttribute('data-descent-regime', synthesized.descentRegime);
      el.setAttribute(
        'data-nakaya-layers',
        String(synthesized.nakayaLayers.length)
      );
      el.setAttribute(
        'data-snowflake-geometry-sig',
        synthesized.geometrySignature
      );
      el.setAttribute('data-snowflake-seed', String(synthesized.seed));
    }
    snowInnerPlateRefs.current[targetIdx]?.setAttribute(
      'd',
      synthesized.innerPlatePathD
    );
    snowInternalRibsRefs.current[targetIdx]?.setAttribute(
      'd',
      synthesized.internalRibsPathD
    );
    snowArmPathRefs.current[targetIdx]?.setAttribute('d', synthesized.armPathD);
    snowSubBranchRefs.current[targetIdx]?.setAttribute(
      'd',
      synthesized.subBranchPathD
    );
    snowGlintRefs.current[targetIdx]?.setAttribute(
      'd',
      synthesized.facetHighlightPathD
    );
    setCustomHexSeedInput(parsed.seedHex);
    glideToCrystalIndex(targetIdx);
  };

  useEffect(() => {
    if (!microscopeOpen || !autoGlideEnabled || !isWinterSnowPreset) return;
    const intervalId = window.setInterval(() => {
      glideToCrystalIndex(inspectedFlakeIdx + 1);
    }, 3600);
    return () => window.clearInterval(intervalId);
  }, [microscopeOpen, autoGlideEnabled, isWinterSnowPreset, inspectedFlakeIdx]);

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current) {
        window.clearTimeout(transitionTimerRef.current);
      }
    };
  }, []);

  const pointerWakeRef = useRef<PointerAirWakeInput & { lastSampleMs: number }>({
    pointerXPct: 50,
    pointerYVh: 50,
    pointerVxPxPerSec: 0,
    pointerVyVhPerSec: 0,
    strength: 0,
    lastSampleMs: 0,
  });

  const isOpeningRef = useRef<boolean>(isOpening);
  isOpeningRef.current = isOpening;
  const leafRafIdRef = useRef<number>(0);
  const resumeParticleLoopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    isOpeningRef.current = isOpening;
    if (isOpening && leafRafIdRef.current) {
      window.cancelAnimationFrame(leafRafIdRef.current);
      leafRafIdRef.current = 0;
    } else if (!isOpening) {
      resumeParticleLoopRef.current?.();
    }
  }, [isOpening]);

  useEffect(() => {
    if (activeCanopyFamily === 'leaves') {
      for (let i = 0; i < autumnLeaves.length; i++) {
        const el = leafDomRefs.current[i];
        const st = fluidStatesRef.current[i];
        if (el && st) {
          el.style.left = `${st.spawnXPct}%`;
          el.style.transform = `translate3d(${st.xPx}px, ${st.yVh}vh, ${st.zPx}px) rotateZ(${st.yawDeg}deg) rotateX(${st.pitchDeg}deg) rotateY(${st.rollDeg}deg) scaleY(${st.bladeCurlScale})`;
        }
      }
    }
    if (activeCanopyFamily === 'snow') {
      for (let i = 0; i < initialSnowflakes.length; i++) {
        const el = snowDomRefs.current[i];
        const st = snowFluidStatesRef.current[i];
        if (el && st) {
          el.style.left = `${st.spawnXPct}%`;
          el.style.transform = `translate3d(${st.xPx}px, ${st.yVh}vh, ${st.zPx}px) rotateZ(${st.yawDeg}deg) rotateX(${st.pitchDeg}deg) rotateY(${st.rollDeg}deg) scaleY(${(st.bladeCurlScale ?? 0.96).toFixed(3)})`;
        }
      }
    }
    if (activeCanopyFamily === 'snow' || activeCanopyFamily === 'leaves') {
      resumeParticleLoopRef.current?.();
    } else if (leafRafIdRef.current) {
      window.cancelAnimationFrame(leafRafIdRef.current);
      leafRafIdRef.current = 0;
    }
  }, [activeCanopyFamily, autumnLeaves, initialSnowflakes]);

  useEffect(() => {
    fluidStatesRef.current = autumnLeaves.map((leaf, idx) =>
      createInitialContinuousLeafFluidState(leaf, idx)
    );
    snowFlakesRef.current = initialSnowflakes.map((f) => ({ ...f }));
    snowFluidStatesRef.current = initialSnowflakes.map((flake, idx) =>
      createInitialSnowflakeFluidState(flake, idx)
    );
    lastSnowGlintOpacityRef.current = new Array(initialSnowflakes.length).fill(
      -1
    );
    lastLeafSpecOpacityRef.current = new Array(autumnLeaves.length).fill(-1);
    lastLeafAbaxialOpacityRef.current = new Array(autumnLeaves.length).fill(-1);

    // Apply initial stratified positions immediately on mount
    for (let i = 0; i < autumnLeaves.length; i++) {
      const el = leafDomRefs.current[i];
      const st = fluidStatesRef.current[i];
      if (el && st) {
        el.style.left = `${st.spawnXPct}%`;
        el.style.transform = `translate3d(${st.xPx}px, ${st.yVh}vh, ${st.zPx}px) rotateZ(${st.yawDeg}deg) rotateX(${st.pitchDeg}deg) rotateY(${st.rollDeg}deg) scaleY(${st.bladeCurlScale})`;
      }
    }

    for (let i = 0; i < initialSnowflakes.length; i++) {
      const el = snowDomRefs.current[i];
      const st = snowFluidStatesRef.current[i];
      if (el && st) {
        el.style.left = `${st.spawnXPct}%`;
        el.style.transform = `translate3d(${st.xPx}px, ${st.yVh}vh, ${st.zPx}px) rotateZ(${st.yawDeg}deg) rotateX(${st.pitchDeg}deg) rotateY(${st.rollDeg}deg) scaleY(${(st.bladeCurlScale ?? 0.96).toFixed(3)})`;
      }
    }

    const updatePointerWakeFromClientCoords = (
      clientX: number,
      clientY: number,
      nowMs: number
    ) => {
      const vw = Math.max(320, window.innerWidth || 1440);
      const vh = Math.max(320, window.innerHeight || 900);
      const nextXPct = (clientX / vw) * 100;
      const nextYVh = (clientY / vh) * 100;
      const wake = pointerWakeRef.current;
      const dtSec = Math.max(0.008, Math.min(0.25, (nowMs - wake.lastSampleMs) / 1000));

      if (wake.lastSampleMs > 0 && nowMs - wake.lastSampleMs < 240) {
        const dxPx = ((nextXPct - wake.pointerXPct) / 100) * vw;
        const dyVh = nextYVh - wake.pointerYVh;
        wake.pointerVxPxPerSec =
          wake.pointerVxPxPerSec * 0.45 + (dxPx / dtSec) * 0.55;
        wake.pointerVyVhPerSec =
          wake.pointerVyVhPerSec * 0.45 + (dyVh / dtSec) * 0.55;
        wake.strength = Math.min(
          1,
          Math.max(
            wake.strength,
            Math.hypot(wake.pointerVxPxPerSec / 180, wake.pointerVyVhPerSec / 14)
          )
        );
      } else {
        wake.pointerVxPxPerSec = 0;
        wake.pointerVyVhPerSec = 0;
        wake.strength = 0.22;
      }

      wake.pointerXPct = nextXPct;
      wake.pointerYVh = nextYVh;
      wake.lastSampleMs = nowMs;
    };

    const onPointerMove = (ev: PointerEvent) => {
      updatePointerWakeFromClientCoords(ev.clientX, ev.clientY, performance.now());
    };

    const onTouchMove = (ev: TouchEvent) => {
      const touch = ev.touches?.[0];
      if (touch) {
        updatePointerWakeFromClientCoords(
          touch.clientX,
          touch.clientY,
          performance.now()
        );
      }
    };

    const onCanopyClickToInspect = (ev: MouseEvent) => {
      if (isOpeningRef.current || !sceneLayoutRef.current.showCrystalMicroscope) return;
      const currentPresetId = activePresetRef.current;
      if (currentPresetId !== 'rain' && currentPresetId !== 'frost') return;
      const target = ev.target as HTMLElement | null;
      if (
        target &&
        target.closest(
          'button, input, textarea, select, a, [data-testid="login-input-perimeter-box"], [data-testid="snowflake-microscope-inspector-root"]'
        )
      ) {
        return;
      }
      const vw = Math.max(320, window.innerWidth || 1440);
      const vh = Math.max(320, window.innerHeight || 900);
      const clickXPct = (ev.clientX / vw) * 100;
      const clickYVh = (ev.clientY / vh) * 100;
      const activeSnowBudget = Math.min(
        snowFlakesRef.current.length,
        sceneLayoutRef.current.recommendedSnowflakeCount
      );
      const hitIdx = findNearestFallingSnowflakeIndex(
        clickXPct,
        clickYVh,
        snowFlakesRef.current.slice(0, activeSnowBudget),
        snowFluidStatesRef.current.slice(0, activeSnowBudget),
        vw,
        14
      );
      if (hitIdx >= 0) {
        setMicroscopeOpen(true);
        glideToCrystalIndex(hitIdx);
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('click', onCanopyClickToInspect, { passive: true });

    let rafId = 0;
    let pauseTimerId = 0;
    let lastTimestampMs: number | null = null;
    let lastFrostCssSyncMs = 0;
    let elapsedSec = 0;

    const stepFrame = (nowMs: number) => {
      if (isOpeningRef.current) {
        leafRafIdRef.current = 0;
        rafId = 0;
        return;
      }
      if (
        activeCanopyFamilyRef.current !== 'snow' &&
        activeCanopyFamilyRef.current !== 'leaves'
      ) {
        leafRafIdRef.current = 0;
        rafId = 0;
        lastTimestampMs = null;
        return;
      }
      if (
        typeof document !== 'undefined' &&
        (document.visibilityState === 'hidden' ||
          document.documentElement?.getAttribute('data-motion-active') ===
            'true')
      ) {
        lastTimestampMs = null;
        pauseTimerId = window.setTimeout(() => {
          pauseTimerId = 0;
          if (
            !isOpeningRef.current &&
            (activeCanopyFamilyRef.current === 'snow' ||
              activeCanopyFamilyRef.current === 'leaves')
          ) {
            rafId = window.requestAnimationFrame(stepFrame);
            leafRafIdRef.current = rafId;
          }
        }, 250);
        return;
      }

      if (HxTicker.isTouchScrollYielding()) {
        // Hold last rendered canopy frame seamlessly in place with zero DOM style/attribute mutations during touch drags
        lastTimestampMs = null;
        rafId = window.requestAnimationFrame(stepFrame);
        leafRafIdRef.current = rafId;
        return;
      }

      if (lastTimestampMs === null) {
        lastTimestampMs = nowMs;
      }
      const rawDtSec = Math.max(
        0.001,
        Math.min(0.05, (nowMs - lastTimestampMs) / 1000)
      );
      lastTimestampMs = nowMs;
      elapsedSec += rawDtSec;

      // Exponentially decay pointer air-wake strength when the cursor/finger comes to rest
      const wake = pointerWakeRef.current;
      if (wake.strength > 0.002) {
        const decay = Math.exp(-rawDtSec * 2.8);
        wake.strength *= decay;
        wake.pointerVxPxPerSec *= decay;
        wake.pointerVyVhPerSec *= decay;
      } else {
        wake.strength = 0;
      }

      const activeWake = wake.strength > 0.005 ? wake : null;
      const currentPreset = presetDescRef.current;
      const currentPresetId = activePresetRef.current;
      const effectiveDtSec = Math.min(
        0.05,
        rawDtSec * currentPreset.terminalVelocityMultiplier
      );

      if (activeCanopyFamilyRef.current === 'snow') {
        const snowStates = snowFluidStatesRef.current;
        const snowFlakes = snowFlakesRef.current;
        const activeSnowCount = Math.min(
          snowFlakes.length,
          sceneLayoutRef.current.recommendedSnowflakeCount
        );
        for (let i = 0; i < activeSnowCount; i++) {
          const prevPass = snowStates[i].passIndex;
          const { nextState, mutatedFlake } = stepProceduralSnowflakeAerodynamics(
            snowStates[i],
            snowFlakes[i],
            effectiveDtSec,
            elapsedSec * currentPreset.windMultiplier,
            activeWake
          );
          snowStates[i] = nextState;

          const el = snowDomRefs.current[i];
          if (mutatedFlake) {
            snowFlakes[i] = mutatedFlake;
            if (el) {
              el.setAttribute('data-snowflake-habit', mutatedFlake.habit);
              el.setAttribute(
                'data-descent-regime',
                mutatedFlake.descentRegime
              );
              el.setAttribute(
                'data-nakaya-layers',
                String(mutatedFlake.nakayaLayers.length)
              );
              el.setAttribute(
                'data-snowflake-geometry-sig',
                mutatedFlake.geometrySignature
              );
              el.setAttribute('data-snowflake-seed', String(mutatedFlake.seed));
            }
            snowInnerPlateRefs.current[i]?.setAttribute(
              'd',
              mutatedFlake.innerPlatePathD
            );
            snowInternalRibsRefs.current[i]?.setAttribute(
              'd',
              mutatedFlake.internalRibsPathD
            );
            snowArmPathRefs.current[i]?.setAttribute(
              'd',
              mutatedFlake.armPathD
            );
            snowSubBranchRefs.current[i]?.setAttribute(
              'd',
              mutatedFlake.subBranchPathD
            );
            snowGlintRefs.current[i]?.setAttribute(
              'd',
              mutatedFlake.facetHighlightPathD
            );
          }

          if (el) {
            if (nextState.passIndex !== prevPass) {
              el.style.left = `${nextState.spawnXPct}%`;
            }
            el.style.transform = `translate3d(${nextState.xPx.toFixed(2)}px, ${nextState.yVh.toFixed(2)}vh, ${nextState.zPx.toFixed(1)}px) rotateZ(${nextState.yawDeg.toFixed(1)}deg) rotateX(${nextState.pitchDeg.toFixed(1)}deg) rotateY(${nextState.rollDeg.toFixed(1)}deg) scaleY(${(nextState.bladeCurlScale ?? 0.96).toFixed(3)})`;
          }
          const glintEl = snowGlintRefs.current[i];
          if (glintEl) {
            const prevGlint = lastSnowGlintOpacityRef.current[i] ?? -1;
            if (Math.abs(nextState.glintIntensity - prevGlint) > 0.015) {
              lastSnowGlintOpacityRef.current[i] = nextState.glintIntensity;
              glintEl.style.opacity = String(nextState.glintIntensity.toFixed(3));
            }
          }
        }

        // Throttle root CSS custom property updates (~8Hz / 120ms) strictly on non-compact desktop pointers (zero root DOM churn on Android/touch)
        if (
          (currentPresetId === 'rain' || currentPresetId === 'frost') &&
          !sceneLayoutRef.current.isCompactViewport &&
          !HxTicker.isTouchScrollYielding() &&
          typeof document !== 'undefined' &&
          nowMs - lastFrostCssSyncMs >= 120
        ) {
          lastFrostCssSyncMs = nowMs;
          const frostRimGlint = computeSnowflakeFrostRimGlint(
            snowStates.slice(0, activeSnowCount)
          );
          const rootStyle = document.documentElement.style;
          const nextRimOpacity = String(frostRimGlint.rimOpacity);
          if (rootStyle.getPropertyValue('--qvault-frost-rim-opacity') !== nextRimOpacity) {
            rootStyle.setProperty('--qvault-frost-rim-opacity', nextRimOpacity);
            rootStyle.setProperty(
              '--qvault-frost-glint-x',
              `${frostRimGlint.glintCenterXPct}%`
            );
            rootStyle.setProperty(
              '--qvault-frost-proximity',
              String(frostRimGlint.activeFlakeProximity)
            );
          }
        }
      }

      if (activeCanopyFamilyRef.current === 'leaves') {
        const states = fluidStatesRef.current;
        const activeLeafCount = Math.min(
          autumnLeaves.length,
          sceneLayoutRef.current.recommendedLeafCount
        );
        for (let i = 0; i < activeLeafCount; i++) {
          const prevPass = states[i].passIndex;
          const nextState = advanceContinuousLeafFluidState(
            states[i],
            autumnLeaves[i],
            effectiveDtSec,
            elapsedSec * currentPreset.windMultiplier,
            activeWake
          );
          states[i] = nextState;

          const el = leafDomRefs.current[i];
          if (el) {
            if (nextState.passIndex !== prevPass) {
              el.style.left = `${nextState.spawnXPct}%`;
            }
            el.style.transform = `translate3d(${nextState.xPx}px, ${nextState.yVh}vh, ${nextState.zPx}px) rotateZ(${nextState.yawDeg}deg) rotateX(${nextState.pitchDeg}deg) rotateY(${nextState.rollDeg}deg) scaleY(${nextState.bladeCurlScale})`;
          }

          const specEl = specularGroupRefs.current[i];
          if (specEl) {
            const boostedSpec = Math.min(
              1,
              nextState.specularFacetIntensity *
                currentPreset.specularCuticleBoost
            );
            const prevSpec = lastLeafSpecOpacityRef.current[i] ?? -1;
            if (Math.abs(boostedSpec - prevSpec) > 0.015) {
              lastLeafSpecOpacityRef.current[i] = boostedSpec;
              specEl.style.opacity = String(boostedSpec.toFixed(3));
            }
          }

          const abaxialEl = abaxialGroupRefs.current[i];
          if (abaxialEl) {
            const prevAbaxial = lastLeafAbaxialOpacityRef.current[i] ?? -1;
            if (Math.abs(nextState.abaxialUndersideMix - prevAbaxial) > 0.015) {
              lastLeafAbaxialOpacityRef.current[i] =
                nextState.abaxialUndersideMix;
              abaxialEl.style.opacity = String(
                nextState.abaxialUndersideMix.toFixed(3)
              );
            }
          }
        }
      }

      if (
        !isOpeningRef.current &&
        (activeCanopyFamilyRef.current === 'snow' ||
          activeCanopyFamilyRef.current === 'leaves')
      ) {
        rafId = window.requestAnimationFrame(stepFrame);
        leafRafIdRef.current = rafId;
      } else {
        rafId = 0;
        leafRafIdRef.current = 0;
      }
    };

    const ensureLoopRunning = () => {
      if (
        !isOpeningRef.current &&
        !rafId &&
        !pauseTimerId &&
        (activeCanopyFamilyRef.current === 'snow' ||
          activeCanopyFamilyRef.current === 'leaves')
      ) {
        lastTimestampMs = null;
        rafId = window.requestAnimationFrame(stepFrame);
        leafRafIdRef.current = rafId;
      }
    };
    resumeParticleLoopRef.current = ensureLoopRunning;

    ensureLoopRunning();
    return () => {
      resumeParticleLoopRef.current = null;
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('click', onCanopyClickToInspect);
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
      if (pauseTimerId) {
        window.clearTimeout(pauseTimerId);
      }
      leafRafIdRef.current = 0;
    };
  }, [autumnLeaves, initialSnowflakes]);

  return (
    <div
      aria-hidden="true"
      data-testid="fall-thanksgiving-falling-leaves-canopy"
      data-canopy-preset={activePreset}
      data-canopy-preset-label={presetDesc.label}
      data-seasonal-theme="unified-fall-thanksgiving-always-on"
      data-winter-canopy-mode={
        isWinterSnowPreset
          ? 'procedural-6fold-dendritic-snowfall'
          : 'golden-hour-autumn-leaves'
      }
      data-leaf-physics="pesavento-wang-polygonal-aerodynamics"
      data-leaf-morphology="organic-cubic-bezier-3d-curl-venation"
      data-fluid-solver="continuous-6dof-curl-wind-ode"
      data-rk4-solver="rk4-andersen-pesavento-wang"
      data-pointer-air-wake="passive-gaussian-vortex-wake"
      data-spatial-decorrelation="halton-2d-poisson-repulsion"
      data-touch-scroll-yield-gate="hold-last-frame"
      className="fixed inset-0 pointer-events-none select-none overflow-hidden z-0"
      style={{
        perspective: '1200px',
        contain: 'layout style paint',
        opacity: isOpening ? 0 : 1,
        transition: 'opacity 360ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
    >
      {/* Band-Free Atmospheric Layer (Zero Radial Halo Behind Login Logo) */}
      <div
        data-testid="canopy-atmospheric-preset-overlay"
        data-preset-mode={activePreset}
        data-no-radial-halo="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background: 'none',
        }}
      />
      {activeCanopyFamily === 'voronoi' && (
        <div
          data-testid="unlock-voronoi-shader-backdrop"
          data-voronoi-preset={activePreset}
          data-canopy-switch-mode="math-morph-shaders-clean-swap-particles"
          className="absolute inset-0 pointer-events-none overflow-hidden"
        >
          <VoronoiPageHeaderBanner
            testId="unlock-voronoi-fullscreen-banner"
            slot="lock_screen"
            legacyLockPresetOverride={activePreset}
            variant={presetDesc.voronoiVariant || 'polar-terracotta'}
            fadeStartFraction={1.0}
            paused={isOpening}
            persistentBackdropOnly={true}
            className="!m-0 !p-0 !w-full !h-full !min-h-screen !max-w-none absolute inset-0"
          />
          <div
            data-testid="unlock-voronoi-legibility-scrim"
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                activePreset === 'voronoi_polar'
                  ? 'rgba(3, 8, 6, 0.34)'
                  : 'rgba(3, 8, 6, 0.56)',
            }}
          />
        </div>
      )}
      {/* Shared SVG Gradient Defs & Dual-Sided Adaxial/Abaxial 3D Curl Overlays */}
      <svg
        width="0"
        height="0"
        className="absolute pointer-events-none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="qvaultAutumnRussetGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#D6623E" stopOpacity="1" />
            <stop offset="32%" stopColor="#B84A30" stopOpacity="1" />
            <stop offset="68%" stopColor="#8A2F1B" stopOpacity="1" />
            <stop offset="100%" stopColor="#52170C" stopOpacity="1" />
          </linearGradient>
          <linearGradient id="qvaultAutumnChampagneGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#EAD18C" stopOpacity="1" />
            <stop offset="36%" stopColor="#D8BA74" stopOpacity="1" />
            <stop offset="70%" stopColor="#B3863E" stopOpacity="1" />
            <stop offset="100%" stopColor="#734A19" stopOpacity="1" />
          </linearGradient>
          <linearGradient id="qvaultAutumnBronzeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#D99145" stopOpacity="1" />
            <stop offset="35%" stopColor="#C47B38" stopOpacity="1" />
            <stop offset="70%" stopColor="#944126" stopOpacity="1" />
            <stop offset="100%" stopColor="#582111" stopOpacity="1" />
          </linearGradient>
          {/* 3D Camber & Cuticle Illumination Overlays */}
          <linearGradient id="qvaultFacetSunlitOverlay" x1="0%" y1="0%" x2="85%" y2="85%">
            <stop offset="0%" stopColor="#FFFDF2" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#F3E5AB" stopOpacity="0.10" />
          </linearGradient>
          <linearGradient id="qvaultFacetMidToneOverlay" x1="15%" y1="0%" x2="85%" y2="100%">
            <stop offset="0%" stopColor="#E6D296" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#8A3320" stopOpacity="0.15" />
          </linearGradient>
          <linearGradient id="qvaultFacetShadowOverlay" x1="0%" y1="15%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#2A0E08" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#090403" stopOpacity="0.48" />
          </linearGradient>
          <linearGradient id="qvaultAbaxialUndersideOverlay" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#8C6B56" stopOpacity="1" />
            <stop offset="100%" stopColor="#4A382D" stopOpacity="1" />
          </linearGradient>
          {/* Procedural Snowflake Crystalline Core Gradient */}
          <radialGradient id="qvaultSnowflakeCoreGrad" cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="58%" stopColor="#D4F1FF" stopOpacity="0.54" />
            <stop offset="100%" stopColor="#8DD4F8" stopOpacity="0.14" />
          </radialGradient>
        </defs>
      </svg>

      {/* Procedural 6-Fold Dendritic Snowfall Canopy (clean zero-ghost instant swap when preset === 'rain' [Snow]) */}
      {activeCanopyFamily === 'snow' && (
        <div
          data-testid="procedural-snowfall-canopy"
          data-snow-theme="snow-dendritic-canopy"
          data-snowflake-size-profile="delicate-10px-to-22px"
          data-snowflake-fall-profile="natural-steady-non-stalling"
          data-snowflake-count={initialSnowflakes.length}
          data-active-particle-budget={sceneLayout.recommendedSnowflakeCount}
          data-canopy-switch-mode="clean-instant-particle-swap"
          className="absolute inset-0 pointer-events-none overflow-hidden"
          style={{
            transformStyle: 'preserve-3d',
          }}
        >
        {initialSnowflakes.map((flake, idx) => (
          <div
            key={flake.id}
            ref={(node) => {
              snowDomRefs.current[idx] = node;
              if (node) {
                snowInnerPlateRefs.current[idx] = node.querySelector(
                  '[data-snowflake-inner-plate="true"]'
                );
                snowInternalRibsRefs.current[idx] = node.querySelector(
                  '[data-snowflake-internal-ribs="true"]'
                );
                snowArmPathRefs.current[idx] = node.querySelector(
                  '[data-snowflake-primary-arms="true"]'
                );
                snowSubBranchRefs.current[idx] = node.querySelector(
                  '[data-snowflake-sub-branches="true"]'
                );
                snowGlintRefs.current[idx] = node.querySelector(
                  '[data-snowflake-specular-glint="true"]'
                );
              }
            }}
            data-testid={`procedural-snowflake-${flake.id}`}
            data-snowflake-habit={flake.habit}
            data-descent-regime={flake.descentRegime}
            data-nakaya-layers={flake.nakayaLayers.length}
            data-snowflake-depth={flake.depthLayer}
            data-snowflake-seed={flake.seed}
            data-snowflake-geometry-sig={flake.geometrySignature}
            data-snowflake-physics-sig={flake.physicsSignature}
            data-click-to-inspect="true"
            onClick={(e) => {
              e.stopPropagation();
              setMicroscopeOpen(true);
              glideToCrystalIndex(idx);
            }}
            className="absolute top-[-8%] pointer-events-auto cursor-pointer"
            style={{
              left: `${flake.startXPct}%`,
              width: `${flake.sizePx}px`,
              height: `${flake.sizePx}px`,
              opacity: flake.opacity,
              display:
                idx < sceneLayout.recommendedSnowflakeCount ? undefined : 'none',
            }}
          >
            <svg
              viewBox="0 0 128 128"
              shapeRendering="geometricPrecision"
              data-vector-dpi="native-dpr-geometric-precision"
              className="w-full h-full pointer-events-none overflow-visible"
            >
              {renderProceduralSnowflakeCrystalSvg(flake)}
            </svg>
          </div>
        ))}
        </div>
      )}

      {/* Interactive Snowflake Microscope Inspector (Full 100% Scale on Desktop, Removed on Android) */}
      {isWinterSnowPreset && !isOpening && sceneLayout.showCrystalMicroscope && (() => {
        const totalFlakes = Math.max(
          1,
          Math.min(
            snowFlakesRef.current.length,
            sceneLayout.recommendedSnowflakeCount
          )
        );
        const normalizedIdx =
          ((inspectedFlakeIdx % totalFlakes) + totalFlakes) % totalFlakes;
        const activeFlake =
          snowFlakesRef.current[normalizedIdx] || initialSnowflakes[0];
        const activeFluidState =
          snowFluidStatesRef.current[normalizedIdx] || null;
        const report = inspectSnowflakeCrystalMicroscope(
          activeFlake,
          activeFluidState
        );
        const pinnedFlake =
          pinnedCompareFlakeIdx !== null
            ? snowFlakesRef.current[pinnedCompareFlakeIdx] ||
              initialSnowflakes[0]
            : null;
        const comparisonSummary = pinnedFlake
          ? compareSnowflakeCrystalSpecimens(
              activeFlake,
              pinnedFlake,
              activeFluidState
            )
          : null;
        return (
          <div
            data-testid="snowflake-microscope-inspector-root"
            data-under-login-scaled="true"
            data-desktop-only-microscope="true"
            data-microscope-scale={sceneLayout.microscopeScale}
            className="fixed bottom-3.5 left-3.5 z-10 pointer-events-auto flex flex-col items-start gap-1.5"
            style={{
              transform: `scale(${sceneLayout.microscopeScale})`,
              transformOrigin: 'bottom left',
            }}
          >
            {microscopeOpen && (
              <div
                data-testid="snowflake-microscope-inspector-card"
                data-inspected-flake-id={report.flakeId}
                data-transition-state={specimenTransitionState}
                className="qvault-microscope-inspector-card w-[304px] rounded-[6px] border border-[#a9f2d5]/35 bg-[#030d09]/92 p-3 text-[#e6fff5] space-y-2"
              >
                <div className="flex items-center justify-between gap-2 border-b border-[#a9f2d5]/15 pb-1.5">
                  <div className="min-w-0">
                    <span className="block font-mono text-[9px] uppercase tracking-wider text-[#a9f2d5] tabular-nums">
                      Nakaya Microscope · #{normalizedIdx + 1}/{totalFlakes} ·{' '}
                      {report.seedHex}
                    </span>
                    <strong className="block text-[11.5px] font-bold text-white truncate">
                      {report.habitLabel}
                    </strong>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      data-testid="snowflake-microscope-pin-compare-btn"
                      aria-pressed={pinnedCompareFlakeIdx === normalizedIdx}
                      onClick={() =>
                        setPinnedCompareFlakeIdx((prev) =>
                          prev === normalizedIdx ? null : normalizedIdx
                        )
                      }
                      title="Pin specimen for side-by-side aerodynamic comparison"
                      className={`px-1.5 py-0.5 rounded border font-mono text-[9px] font-bold cursor-pointer transition ${
                        pinnedCompareFlakeIdx !== null
                          ? 'border-[#6ee7b7]/55 bg-[#6ee7b7]/20 text-[#e6fff5]'
                          : 'border-[#a9f2d5]/30 bg-[#a9f2d5]/10 hover:bg-[#a9f2d5]/22 text-[#a9f2d5]'
                      }`}
                    >
                      {pinnedCompareFlakeIdx !== null ? 'Pinned' : 'Pin'}
                    </button>
                    <button
                      type="button"
                      data-testid="snowflake-microscope-prev-btn"
                      onClick={() => glideToCrystalIndex(inspectedFlakeIdx - 1)}
                      title="Previous Crystal Specimen"
                      className="px-1.5 py-0.5 rounded border border-[#a9f2d5]/30 bg-[#a9f2d5]/10 hover:bg-[#a9f2d5]/22 font-mono text-[10px] font-bold text-[#a9f2d5] cursor-pointer transition"
                    >
                      ‹
                    </button>
                    <button
                      type="button"
                      data-testid="snowflake-microscope-next-btn"
                      onClick={() => glideToCrystalIndex(inspectedFlakeIdx + 1)}
                      title="Next Crystal Specimen"
                      className="px-2 py-0.5 rounded border border-[#a9f2d5]/30 bg-[#a9f2d5]/12 hover:bg-[#a9f2d5]/22 font-mono text-[9.5px] font-bold text-[#a9f2d5] cursor-pointer transition"
                    >
                      Next ›
                    </button>
                  </div>
                </div>

                {/* Smoothly Gliding Optical Specimen & Aerodynamic FSI Telemetry Stage */}
                <div
                  data-testid="snowflake-microscope-specimen-stage"
                  data-transition-state={specimenTransitionState}
                  className="qvault-microscope-specimen-stage space-y-2"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-14 h-14 shrink-0 rounded-[5px] border border-[#bae6fd]/30 bg-[#020806] flex items-center justify-center p-1.5 shadow-inner">
                      <svg
                        viewBox="0 0 128 128"
                        className="w-full h-full overflow-visible"
                      >
                        {renderProceduralSnowflakeCrystalSvg(activeFlake)}
                      </svg>
                    </div>
                    <div className="min-w-0 flex-1 font-mono text-[9.5px] space-y-1 text-[#d8f8ea]/90 tabular-nums">
                      <div className="truncate">
                        Regime:{' '}
                        <span className="text-[#bae6fd] font-bold">
                          {report.descentRegimeLabel}
                        </span>
                      </div>
                      <div className="text-[#a9f2d5]/90">
                        Glide: {report.terminalVelocityText} ·{' '}
                        {report.swayPeriodSecText}
                      </div>
                      <div>
                        Re={report.reynoldsNumberRe} · I*=
                        {report.dimensionlessInertiaIStar}
                      </div>
                      <div>
                        St={report.stokesNumberSt} · Φ={report.porosityRatio} ·
                        Γ={report.circulationGamma}
                      </div>
                    </div>
                  </div>

                  {/* Multi-Crystal Comparison Split-Stage (Pass 24 LEDGER-P24-01) */}
                  {comparisonSummary && pinnedFlake && (
                    <div
                      data-testid="snowflake-microscope-comparison-strip"
                      data-pinned-flake-id={comparisonSummary.pinnedFlakeId}
                      className="rounded-[5px] border border-[#6ee7b7]/30 bg-[#04150e]/85 p-1.5 font-mono text-[8.5px] tabular-nums space-y-1"
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <div className="w-7 h-7 shrink-0 rounded border border-[#bae6fd]/25 bg-[#020806] p-0.5">
                            <svg
                              viewBox="0 0 128 128"
                              className="w-full h-full overflow-visible"
                            >
                              {renderProceduralSnowflakeCrystalSvg(pinnedFlake)}
                            </svg>
                          </div>
                          <div className="min-w-0">
                            <div className="text-[#a9f2d5] font-bold truncate">
                              vs {comparisonSummary.pinnedHabitLabel}
                            </div>
                            <div className="text-[#d8f8ea]/75 truncate">
                              {comparisonSummary.pinnedSeedHex} ·{' '}
                              {comparisonSummary.regimeContrastText}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setPinnedCompareFlakeIdx(null)}
                          className="px-1 py-0.5 rounded text-[#a9f2d5]/80 hover:text-white cursor-pointer"
                          title="Clear pinned specimen"
                        >
                          ×
                        </button>
                      </div>
                      <div className="grid grid-cols-4 gap-1 pt-0.5 border-t border-[#a9f2d5]/15 text-[8px] text-[#bae6fd]">
                        <span>{comparisonSummary.reynoldsDeltaText}</span>
                        <span>{comparisonSummary.inertiaDeltaText}</span>
                        <span>{comparisonSummary.porosityDeltaText}</span>
                        <span>{comparisonSummary.velocityDeltaText}</span>
                      </div>
                    </div>
                  )}

                  {/* Animated Fluid Telemetry Bars (Smooth Width Interpolation on Crystal Change) */}
                  <div
                    data-testid="snowflake-microscope-telemetry-bars"
                    className="grid grid-cols-2 gap-x-2.5 gap-y-1.5 pt-0.5 font-mono text-[8.5px] tabular-nums"
                  >
                    <div>
                      <div className="flex justify-between text-[#d8f8ea]/80 mb-0.5">
                        <span>Reynolds Re</span>
                        <span className="text-[#bae6fd]">
                          {report.reynoldsNumberRe}
                        </span>
                      </div>
                      <div className="h-1 w-full rounded-full bg-[#092219] overflow-hidden">
                        <div
                          className="qvault-microscope-metric-bar-fill h-full rounded-full bg-[#7dd3fc]"
                          style={{ width: `${report.reynoldsBarPct}%` }}
                        />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-[#d8f8ea]/80 mb-0.5">
                        <span>Porosity Φ</span>
                        <span className="text-[#a9f2d5]">
                          {report.porosityRatio}
                        </span>
                      </div>
                      <div className="h-1 w-full rounded-full bg-[#092219] overflow-hidden">
                        <div
                          className="qvault-microscope-metric-bar-fill h-full rounded-full bg-[#6ee7b7]"
                          style={{ width: `${report.porosityBarPct}%` }}
                        />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-[#d8f8ea]/80 mb-0.5">
                        <span>Inertia I*</span>
                        <span className="text-[#bae6fd]">
                          {report.dimensionlessInertiaIStar}
                        </span>
                      </div>
                      <div className="h-1 w-full rounded-full bg-[#092219] overflow-hidden">
                        <div
                          className="qvault-microscope-metric-bar-fill h-full rounded-full bg-[#38bdf8]"
                          style={{ width: `${report.inertiaBarPct}%` }}
                        />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-[#d8f8ea]/80 mb-0.5">
                        <span>Circulation Γ</span>
                        <span className="text-[#a9f2d5]">
                          {report.circulationGamma}
                        </span>
                      </div>
                      <div className="h-1 w-full rounded-full bg-[#092219] overflow-hidden">
                        <div
                          className="qvault-microscope-metric-bar-fill h-full rounded-full bg-[#34d399]"
                          style={{ width: `${report.circulationBarPct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div
                    data-testid="snowflake-microscope-nakaya-layers"
                    className="space-y-1 pt-1.5 border-t border-[#a9f2d5]/15 font-mono text-[9px] tabular-nums"
                  >
                    {report.nakayaStrataSummary.map((layer) => (
                      <div
                        key={layer.layerNumber}
                        className="flex items-center justify-between gap-1 text-[#d8f8ea]/85"
                      >
                        <span className="text-[#a9f2d5]">
                          Stratum {layer.layerNumber}: {layer.temperatureText}
                        </span>
                        <span>{layer.supersaturationText}</span>
                        <span className="text-[#bae6fd] capitalize">
                          {layer.regimeLabel}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Deterministic Hex Seed Input for Custom Crystal Replay (Pass 24 LEDGER-P24-02) */}
                  <div className="flex items-center gap-1.5 pt-1.5 border-t border-[#a9f2d5]/15 font-mono text-[8.5px]">
                    <span className="text-[#a9f2d5]/85 shrink-0">Seed:</span>
                    <input
                      type="text"
                      data-testid="snowflake-microscope-seed-input"
                      value={customHexSeedInput}
                      onChange={(e) => setCustomHexSeedInput(e.target.value)}
                      placeholder={report.seedHex}
                      aria-label="Custom Snowflake Hex Seed"
                      className="min-w-0 flex-1 rounded border border-[#a9f2d5]/25 bg-[#020806] px-1.5 py-0.5 font-mono text-[8.5px] text-[#e6fff5] placeholder-[#a9f2d5]/40 focus:border-[#bae6fd] focus:outline-none"
                    />
                    <button
                      type="button"
                      data-testid="snowflake-microscope-seed-apply-btn"
                      onClick={() =>
                        applyCustomHexSeedToActiveCrystal(
                          customHexSeedInput || report.seedHex,
                          normalizedIdx
                        )
                      }
                      className="px-1.5 py-0.5 rounded border border-[#bae6fd]/35 bg-[#bae6fd]/12 hover:bg-[#bae6fd]/22 font-mono text-[8.5px] font-bold text-[#e0f2fe] cursor-pointer transition shrink-0"
                    >
                      Synthesize
                    </button>
                  </div>
                </div>

                {/* Footer Controls: Auto-Glide Toggle, Aurora Ribbon Toggle & Exportable SVG Specimen Card (LEDGER-P22-01 & LEDGER-P23-02) */}
                <div className="flex items-center justify-between gap-1.5 pt-1.5 border-t border-[#a9f2d5]/15">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      data-testid="snowflake-microscope-autoglide-btn"
                      aria-pressed={autoGlideEnabled}
                      onClick={() => setAutoGlideEnabled((prev) => !prev)}
                      className={`px-2 py-0.5 rounded border font-mono text-[9px] font-semibold cursor-pointer transition ${
                        autoGlideEnabled
                          ? 'border-[#bae6fd]/50 bg-[#bae6fd]/18 text-[#e0f2fe]'
                          : 'border-[#a9f2d5]/25 bg-[#061811]/70 text-[#d8f8ea]/75 hover:text-white'
                      }`}
                    >
                      {autoGlideEnabled ? 'Auto-Glide: ON' : 'Auto-Glide'}
                    </button>
                  </div>
                  <button
                    type="button"
                    data-testid="snowflake-microscope-export-svg-btn"
                    onClick={async () => {
                      const svgMarkup = exportSnowflakeSpecimenCardSvg(
                        activeFlake,
                        activeFluidState
                      );
                      const svgBytes =
                        typeof TextEncoder !== 'undefined'
                          ? new TextEncoder().encode(svgMarkup)
                          : null;
                      try {
                        if (
                          typeof navigator !== 'undefined' &&
                          navigator.clipboard?.writeText
                        ) {
                          await navigator.clipboard
                            .writeText(svgMarkup)
                            .catch(() => {});
                        }
                      } finally {
                        scrubEphemeralPlaintextExportBuffer(svgBytes);
                      }
                      setCopiedSpecimenSvg(true);
                      window.setTimeout(() => setCopiedSpecimenSvg(false), 1600);
                    }}
                    className="px-2 py-0.5 rounded border border-[#a9f2d5]/30 bg-[#a9f2d5]/12 hover:bg-[#a9f2d5]/22 font-mono text-[9px] font-bold text-[#a9f2d5] cursor-pointer transition"
                  >
                    {copiedSpecimenSvg
                      ? 'Copied Specimen SVG'
                      : 'Copy Specimen SVG'}
                  </button>
                </div>
              </div>
            )}

            <button
              type="button"
              data-testid="snowflake-microscope-inspector-trigger"
              aria-expanded={microscopeOpen}
              onClick={() => setMicroscopeOpen((prev) => !prev)}
              className="px-2.5 py-1 rounded-[5px] border border-[#a9f2d5]/30 bg-[#030d09]/80 hover:bg-[#061811]/90 font-mono text-[10px] font-semibold text-[#d8f8ea]/85 hover:text-white inline-flex items-center gap-1.5 cursor-pointer transition"
              title="Inspect live Nakaya crystal morphology & aerodynamic FSI regime"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#bae6fd]" />
              <span>
                {microscopeOpen
                  ? 'Close Crystal Microscope'
                  : 'Crystal Microscope'}
              </span>
            </button>
          </div>
        );
      })()}

      {/* Hardware-Accelerated Multi-Depth Falling Organic Autumn Leaves (clean zero-ghost instant swap) */}
      {activeCanopyFamily === 'leaves' && (
        <div
          data-testid="seasonal-geometric-spider-webs"
          data-active-particle-budget={sceneLayout.recommendedLeafCount}
          data-canopy-switch-mode="clean-instant-particle-swap"
          className="absolute inset-0 pointer-events-none overflow-hidden"
          style={{
            transformStyle: 'preserve-3d',
          }}
        >
          {autumnLeaves.map((leaf, idx) => {
            const gradId = resolveToneGradientUrl(leaf.tone);
            const depthAnimClass =
              leaf.depthLayer === 'far'
                ? 'qvault-autumn-falling-leaf-far'
                : leaf.depthLayer === 'mid'
                  ? 'qvault-autumn-falling-leaf-mid'
                  : 'qvault-autumn-falling-leaf-near';

            return (
              <div
                key={leaf.id}
                ref={(node) => {
                  leafDomRefs.current[idx] = node;
                  if (node) {
                    specularGroupRefs.current[idx] = node.querySelector(
                      '[data-leaf-specular-facets="true"]'
                    );
                    abaxialGroupRefs.current[idx] = node.querySelector(
                      '[data-leaf-abaxial-underside="true"]'
                    );
                  }
                }}
                data-testid={`autumn-falling-leaf-${leaf.id}`}
                data-leaf-species={leaf.species}
                data-leaf-depth={leaf.depthLayer}
                data-leaf-tone={leaf.tone}
                data-leaf-regime={leaf.flightRegime}
                data-leaf-facets={leaf.polygonFacetCount}
                data-leaf-wing-loading={leaf.wingLoadingFactor}
                data-physics-mode="realtime-fluid-ode"
                className={`qvault-autumn-falling-leaf ${depthAnimClass} absolute top-[-8%] pointer-events-none`}
                style={
                  {
                    left: `${leaf.startXPct}%`,
                    width: `${leaf.sizePx}px`,
                    height: `${leaf.sizePx}px`,
                    opacity: 1,
                    display:
                      idx < sceneLayout.recommendedLeafCount
                        ? undefined
                        : 'none',
                    '--leaf-sway-px': `${leaf.horizontalSwayPx}px`,
                    '--leaf-spiral-px': `${leaf.secondarySpiralPx}px`,
                    '--leaf-z-px': `${leaf.zDepthPx}px`,
                    '--leaf-rot-start': `${leaf.initialRotateDeg}deg`,
                    '--leaf-tilt-deg': `${leaf.tumbleTiltDeg}deg`,
                    '--leaf-bank-deg': `${leaf.bankRollDeg}deg`,
                  } as React.CSSProperties
                }
              >
                <svg
                  viewBox="0 0 128 128"
                  shapeRendering="geometricPrecision"
                  data-vector-dpi="native-dpr-geometric-precision"
                  fill={gradId}
                  stroke={leaf.veinColorHex}
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="w-full h-full pointer-events-none overflow-visible"
                >
                  {renderOrganicBotanicalLeafMesh(leaf.species, gradId)}
                </svg>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

