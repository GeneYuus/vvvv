import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  VORONOI_DEFAULT_FADE_START,
  VORONOI_SETTINGS_MORPH_DURATION_MS,
  computeHighDpiVoronoiBufferDimensions,
  computeSettingsWaveMorphProgress,
  createVoronoiSeedState,
} from '../utils/voronoiHeaderShader.ts';
import { HxTicker } from '../lib/hx-lagless-pwa-engine.ts';
import {
  BACKDROP_CONFIG_CHANGED_EVENT,
  MATH_BACKDROP_MORPH_DURATION_MS,
  loadBackdropCustomizationConfig,
  mountCliffordTorusSurface,
  resolveEffectiveSlotBackdrop,
  type ActiveBackdropEngineKind,
  type AppBackdropSlot,
  type BackdropCustomizationConfig,
  type CliffordTorusSurfaceController,
} from '../utils/cliffordTorusShaderLibrary.ts';

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export type VoronoiHeaderVariant = 'polar-terracotta' | 'settings-wave-marine';

interface VoronoiPageHeaderBannerProps {
  children?: React.ReactNode;
  className?: string;
  fadeStartFraction?: number;
  legacyLockPresetOverride?: string;
  paused?: boolean;
  deferShaderMount?: boolean;
  persistentBackdropOnly?: boolean;
  seedOffset?: number;
  slot?: AppBackdropSlot;
  testId?: string;
  variant?: VoronoiHeaderVariant;
}

const WEBGL_FIXED_BUFFER_WIDTH = 640;
const WEBGL_FIXED_BUFFER_HEIGHT = 260;
const WEBGL_DESKTOP_MAX_BUFFER_WIDTH = 768;
const WEBGL_DESKTOP_MAX_BUFFER_HEIGHT = 380;

const sharedVoronoiSeedState = createVoronoiSeedState(42);

function detectMobileOrAndroidBackdropViewport(): boolean {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return false;
  }
  const docEl = document.documentElement;
  if (
    docEl?.classList.contains('theme-android-m3') ||
    docEl?.classList.contains('is-android-apk') ||
    document.body?.classList.contains('theme-android-m3')
  ) {
    return true;
  }
  const vw = window.innerWidth || docEl?.clientWidth || 0;
  return vw > 0 && vw < 768;
}

/**
 * Full-Bleed Top-of-Window Page Header & Lock-Screen Unified Mathematical Canopy Host:
 * - Runs all 4 Clifford Torus stereographic Dupin cyclide solid-field modes
 *   ('torus_venn_mosaic', 'torus_solar_caustics', 'torus_chromatic_contours', 'torus_bauhaus_patchwork')
 *   and both Classic Polar-Voronoi ('voronoi_polar') & Glacial Wave-Voronoi ('voronoi_wave') modes
 *   inside ONE permanent GPU shader on ONE persistent canvas (`580ms` `cubic-bezier(0.22, 1, 0.36, 1)`
 *   scalar-field & coordinate-metric morph, zero CSS opacity crossfades, zero RGB output blending).
 * - Renders a zero-shader Static Frosted Glass palette layer ('none' or mobile workspace headers by default).
 * - Delegated foreground page headers inside the workspace stage unmount duplicate backdrop layers
 *   and skip forced synchronous DOM reflows (`offsetHeight` / `getComputedStyle`).
 */
export const VoronoiPageHeaderBanner: React.FC<VoronoiPageHeaderBannerProps> = ({
  children,
  className = '',
  fadeStartFraction = VORONOI_DEFAULT_FADE_START,
  legacyLockPresetOverride,
  paused = false,
  deferShaderMount = false,
  persistentBackdropOnly = false,
  seedOffset = 42,
  slot,
  testId = 'voronoi-page-header-banner',
  variant = 'polar-terracotta',
}) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const cliffordCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cliffordControllerRef = useRef<CliffordTorusSurfaceController | null>(null);
  const pausedRef = useRef<boolean>(paused);
  pausedRef.current = paused;

  const [backdropConfig, setBackdropConfig] = useState<BackdropCustomizationConfig>(() =>
    loadBackdropCustomizationConfig()
  );
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    detectMobileOrAndroidBackdropViewport()
  );
  const [isDelegatedStageChild, setIsDelegatedStageChild] = useState<boolean>(() => {
    if (persistentBackdropOnly || testId === 'unlock-voronoi-fullscreen-banner') {
      return false;
    }
    if (typeof document !== 'undefined') {
      return Boolean(document.querySelector('main[data-workspace-scroll-container="true"]'));
    }
    return false;
  });
  const [shaderFirstFrameReady, setShaderFirstFrameReady] = useState<boolean>(false);

  const effectiveSlot: AppBackdropSlot =
    slot ??
    (testId === 'unlock-voronoi-fullscreen-banner'
      ? 'lock_screen'
      : variant === 'settings-wave-marine'
        ? 'settings'
        : 'home');

  const resolvedBackdrop = useMemo(
    () =>
      resolveEffectiveSlotBackdrop(
        effectiveSlot,
        backdropConfig,
        legacyLockPresetOverride,
        {
          isMobileViewport,
          fadeStartFraction,
          mobileHeaderMode: 'static',
        }
      ),
    [
      effectiveSlot,
      backdropConfig,
      legacyLockPresetOverride,
      isMobileViewport,
      fadeStartFraction,
    ]
  );

  const activeEngineTag: ActiveBackdropEngineKind = resolvedBackdrop.renderStaticFrostedGradient
    ? 'static-frosted-glass'
    : resolvedBackdrop.usesCliffordTorusEngine
      ? 'clifford-torus-4d'
      : 'voronoi-legacy';

  const mobileHeaderLifecycleTag = resolvedBackdrop.renderStaticFrostedGradient
    ? 'static-frosted'
    : resolvedBackdrop.pauseWhenMorphSettled
      ? 'morph-580ms-then-rest'
      : 'continuous-live';

  const shouldHostBackdropSurface = persistentBackdropOnly || !isDelegatedStageChild;
  const shouldHostUnifiedMathShader =
    shouldHostBackdropSurface &&
    !resolvedBackdrop.renderStaticFrostedGradient &&
    !deferShaderMount;

  const targetMorph =
    resolvedBackdrop.animation === 'voronoi_wave' ||
    (!slot && variant === 'settings-wave-marine' && resolvedBackdrop.usesLegacyVoronoiEngine)
      ? 1.0
      : 0.0;

  const morphStateRef = useRef<{
    current: number;
    from: number;
    to: number;
    startTimeMs: number;
  }>({
    current: targetMorph,
    from: targetMorph,
    to: targetMorph,
    startTimeMs: typeof performance !== 'undefined' ? performance.now() : 0,
  });
  void seedOffset;
  void WEBGL_FIXED_BUFFER_WIDTH;
  void WEBGL_FIXED_BUFFER_HEIGHT;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleConfigChange = (evt: Event) => {
      const customEvt = evt as CustomEvent<{ config?: BackdropCustomizationConfig }>;
      setBackdropConfig(customEvt.detail?.config ?? loadBackdropCustomizationConfig());
    };
    const handleViewportModeSync = () => {
      const detected = detectMobileOrAndroidBackdropViewport();
      setIsMobileViewport((prev) => (prev === detected ? prev : detected));
    };
    window.addEventListener(BACKDROP_CONFIG_CHANGED_EVENT, handleConfigChange);
    window.addEventListener('resize', handleViewportModeSync, { passive: true });
    return () => {
      window.removeEventListener(BACKDROP_CONFIG_CHANGED_EVENT, handleConfigChange);
      window.removeEventListener('resize', handleViewportModeSync);
    };
  }, []);

  useEffect(() => {
    const now = typeof performance !== 'undefined' ? performance.now() : 0;
    const ms = morphStateRef.current;
    if (Math.abs(ms.to - targetMorph) > 1e-4) {
      ms.current = computeSettingsWaveMorphProgress(
        ms.from,
        ms.to,
        Math.max(0, now - ms.startTimeMs),
        VORONOI_SETTINGS_MORPH_DURATION_MS
      );
      ms.from = ms.current;
      ms.to = targetMorph;
      ms.startTimeMs = now;
      if (rootRef.current) {
        rootRef.current.setAttribute(
          'data-voronoi-algorithm',
          targetMorph >= 0.5 ? 'settings-wave-voronoi' : 'polar-starburst-voronoi'
        );
      }
    }
  }, [targetMorph]);

  // Synchronously lock --voronoi-top-offset and --voronoi-viewport-w on persistent stage hosts only.
  // Delegated foreground page headers bail out before reading offsetHeight or getComputedStyle
  // so tab mounts and Product Detail opens incur zero forced synchronous DOM reflows.
  useIsomorphicLayoutEffect(() => {
    const rootEl = rootRef.current;
    if (!rootEl || typeof document === 'undefined') return;

    const hasDesktopSidebar = Boolean(
      document.querySelector('[data-testid="desktop-left-vertical-sidebar"]')
    );
    const navHeader = document.querySelector(
      'header[data-voronoi-top-bleed="true"]'
    ) as HTMLElement | null;

    const isDelegatedToPersistentStage = (): boolean => {
      if (persistentBackdropOnly || typeof rootEl.closest !== 'function') {
        return false;
      }
      const mainStage = rootEl.closest('main[data-workspace-scroll-container="true"]');
      if (!mainStage) return false;
      return Boolean(mainStage.querySelector('[data-persistent-voronoi-stage="true"]') || mainStage);
    };

    if (isDelegatedToPersistentStage()) {
      rootEl.setAttribute(
        'data-desktop-sidebar-layout',
        hasDesktopSidebar && !navHeader ? 'true' : 'false'
      );
      rootEl.setAttribute('data-voronoi-delegated', 'true');
      setIsDelegatedStageChild(true);
      return;
    }

    setIsDelegatedStageChild(false);

    const isAndroidFastPath = (): boolean => detectMobileOrAndroidBackdropViewport();

    const syncViewportAndBufferDimensions = (): void => {
      const androidFast = isAndroidFastPath();
      const docEl = document.documentElement;
      const viewportCssW = Math.max(
        typeof window !== 'undefined'
          ? window.innerWidth || docEl?.clientWidth || 0
          : 0,
        androidFast ? 320 : 640
      );
      const currentNavHeader = document.querySelector(
        'header[data-voronoi-top-bleed="true"]'
      ) as HTMLElement | null;
      const currentHasSidebar = Boolean(
        document.querySelector('[data-testid="desktop-left-vertical-sidebar"]')
      );
      const navHeight = currentNavHeader
        ? Math.max(56, currentNavHeader.offsetHeight)
        : currentHasSidebar
          ? 0
          : 92;
      const mainStage = rootEl.closest(
        'main[data-workspace-scroll-container="true"]'
      ) as HTMLElement | null;
      let mainPadTop = 24;
      if (mainStage && typeof window !== 'undefined' && window.getComputedStyle) {
        const parsedPt = parseFloat(
          window.getComputedStyle(mainStage).paddingTop || '24'
        );
        if (Number.isFinite(parsedPt) && parsedPt >= 0) {
          mainPadTop = parsedPt;
        }
      }
      const topPullPx = Math.round(navHeight + mainPadTop + 2);
      rootEl.style.setProperty('--voronoi-nav-offset', `${Math.round(navHeight)}px`);
      rootEl.style.setProperty('--voronoi-top-offset', `${topPullPx}px`);
      rootEl.style.setProperty('--voronoi-viewport-w', `${viewportCssW}px`);
      rootEl.setAttribute(
        'data-desktop-sidebar-layout',
        currentHasSidebar && !currentNavHeader ? 'true' : 'false'
      );
      if (mainStage) {
        mainStage.style.setProperty('--voronoi-nav-offset', `${Math.round(navHeight)}px`);
        mainStage.style.setProperty('--voronoi-top-offset', `${topPullPx}px`);
        mainStage.style.setProperty('--voronoi-viewport-w', `${viewportCssW}px`);
      }

      const isFullscreenBackdrop =
        testId === 'unlock-voronoi-fullscreen-banner' || fadeStartFraction >= 0.99;
      const measuredCssW = rootEl.clientWidth > 0 ? rootEl.clientWidth : viewportCssW;
      const measuredCssH =
        rootEl.clientHeight > 0
          ? rootEl.clientHeight
          : Math.min(WEBGL_DESKTOP_MAX_BUFFER_WIDTH, WEBGL_DESKTOP_MAX_BUFFER_HEIGHT);
      const nativeDpr =
        typeof window !== 'undefined' && window.devicePixelRatio
          ? window.devicePixelRatio
          : androidFast
            ? 2.5
            : 2.0;
      computeHighDpiVoronoiBufferDimensions({
        cssWidthPx: measuredCssW,
        cssHeightPx: measuredCssH,
        devicePixelRatio: nativeDpr,
        isWebGl: true,
        isAndroid: androidFast,
        isFullscreenBackdrop,
      });
    };

    syncViewportAndBufferDimensions();

    let resizeRaf = 0;
    const scheduleViewportSync = () => {
      if (typeof window === 'undefined') return;
      if (resizeRaf) window.cancelAnimationFrame(resizeRaf);
      resizeRaf = window.requestAnimationFrame(() => {
        resizeRaf = 0;
        syncViewportAndBufferDimensions();
      });
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('resize', scheduleViewportSync, { passive: true });
    }
    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        scheduleViewportSync();
      });
      resizeObserver.observe(rootEl);
    }

    return () => {
      if (resizeRaf && typeof window !== 'undefined') {
        window.cancelAnimationFrame(resizeRaf);
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('resize', scheduleViewportSync);
      }
      resizeObserver?.disconnect();
    };
  }, [fadeStartFraction, persistentBackdropOnly, testId]);

  // Single Persistent Unified 6-Mode Mathematical GPU Surface Lifecycle
  // Stays mounted across ALL Clifford Torus & Polar/Wave Voronoi page/theme switches —
  // morphing coordinate metrics and scalar potentials smoothly over 580ms with zero canvas swaps!
  useEffect(() => {
    if (!shouldHostUnifiedMathShader) {
      if (cliffordControllerRef.current) {
        cliffordControllerRef.current.destroy();
        cliffordControllerRef.current = null;
      }
      setShaderFirstFrameReady(false);
      return;
    }

    const cliffordCanvas = cliffordCanvasRef.current;
    const rootEl = rootRef.current;
    if (!cliffordCanvas) return;

    const isAndroidFastPath = (): boolean => detectMobileOrAndroidBackdropViewport();

    const checkAncestorTabActive = (): boolean => {
      if (persistentBackdropOnly) return true;
      if (!rootEl || typeof rootEl.closest !== 'function') return true;
      const tabPanel = rootEl.closest('[data-tab-active]');
      if (!tabPanel) return true;
      return tabPanel.getAttribute('data-tab-active') !== 'false';
    };

    const shouldYieldShaderFrame = (): boolean => {
      if (isAndroidFastPath() && HxTicker.isTouchScrollYielding()) {
        return true;
      }
      return HxTicker.isTouchScrollYielding();
    };

    let lastMorphAttr = rootEl?.getAttribute('data-voronoi-morph-progress') || '';
    const handleMorphProgress = (voronoiWaveWeight: number) => {
      if (!rootEl || HxTicker.isTouchScrollYielding()) return;
      const nextMorphAttr =
        voronoiWaveWeight <= 0.001
          ? '0.000'
          : voronoiWaveWeight >= 0.999
            ? '1.000'
            : lastMorphAttr || voronoiWaveWeight.toFixed(3);
      if (nextMorphAttr !== lastMorphAttr) {
        lastMorphAttr = nextMorphAttr;
        rootEl.setAttribute('data-voronoi-morph-progress', nextMorphAttr);
      }
    };

    const controller = mountCliffordTorusSurface({
      canvas: cliffordCanvas,
      animation: resolvedBackdrop.animation,
      palette: resolvedBackdrop.palette,
      speed: resolvedBackdrop.speed,
      tileScale: resolvedBackdrop.tileScale,
      fadeStartFraction,
      scrimAlpha: resolvedBackdrop.scrimAlpha,
      seedState: sharedVoronoiSeedState,
      deferCompileToIdle: false,
      pauseWhenMorphSettled: resolvedBackdrop.pauseWhenMorphSettled,
      instantRetarget: isMobileViewport,
      shouldYieldFrame: shouldYieldShaderFrame,
      onFirstGpuFrame: () => setShaderFirstFrameReady(true),
      onMorphProgress: handleMorphProgress,
    });
    cliffordControllerRef.current = controller;

    let isDocHidden = typeof document !== 'undefined' ? document.hidden : false;
    let isTabActive = checkAncestorTabActive();
    let isIntersecting = true;

    const syncPausedState = () => {
      controller.setPaused(
        pausedRef.current || isDocHidden || !isTabActive || !isIntersecting
      );
    };
    syncPausedState();

    const handleVisibility = () => {
      isDocHidden = typeof document !== 'undefined' ? document.hidden : false;
      syncPausedState();
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibility);
    }

    let tabObserver: MutationObserver | null = null;
    if (
      typeof MutationObserver !== 'undefined' &&
      rootEl &&
      typeof rootEl.closest === 'function'
    ) {
      const tabPanel = rootEl.closest('[data-tab-active]');
      if (tabPanel) {
        tabObserver = new MutationObserver(() => {
          isTabActive = tabPanel.getAttribute('data-tab-active') !== 'false';
          syncPausedState();
        });
        tabObserver.observe(tabPanel, {
          attributes: true,
          attributeFilter: ['data-tab-active', 'class'],
        });
      }
    }

    let io: IntersectionObserver | null = null;
    const skipIntersectionObserver =
      persistentBackdropOnly || testId === 'unlock-voronoi-fullscreen-banner';
    if (!skipIntersectionObserver && typeof IntersectionObserver !== 'undefined' && rootEl) {
      const scrollViewportRoot =
        typeof rootEl.closest === 'function'
          ? rootEl.closest('.qvault-native-fluid-viewport')
          : null;
      io = new IntersectionObserver(
        (entries) => {
          for (let i = 0; i < entries.length; i++) {
            isIntersecting = entries[i].isIntersecting;
          }
          syncPausedState();
        },
        { root: scrollViewportRoot, threshold: 0 }
      );
      io.observe(rootEl);
    }

    return () => {
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibility);
      }
      tabObserver?.disconnect();
      io?.disconnect();
      controller.destroy();
      if (cliffordControllerRef.current === controller) {
        cliffordControllerRef.current = null;
      }
      setShaderFirstFrameReady(false);
    };
    // Intentionally mounted ONCE while `shouldHostUnifiedMathShader` is true;
    // all animation/palette/scale/scrim changes morph smoothly inside `updateConfig` below!
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMobileViewport, persistentBackdropOnly, shouldHostUnifiedMathShader]);

  // Retarget the unified 6-mode mathematical field (`580ms` smooth morph on Desktop; `0ms` instant switch on Android/mobile)
  useEffect(() => {
    const controller = cliffordControllerRef.current;
    if (!controller || !shouldHostUnifiedMathShader) return;
    controller.updateConfig({
      animation: resolvedBackdrop.animation,
      palette: resolvedBackdrop.palette,
      speed: resolvedBackdrop.speed,
      tileScale: resolvedBackdrop.tileScale,
      fadeStartFraction,
      scrimAlpha: resolvedBackdrop.scrimAlpha,
      pauseWhenMorphSettled: resolvedBackdrop.pauseWhenMorphSettled,
      instantRetarget: isMobileViewport,
    });
  }, [
    fadeStartFraction,
    isMobileViewport,
    resolvedBackdrop.animation,
    resolvedBackdrop.palette,
    resolvedBackdrop.pauseWhenMorphSettled,
    resolvedBackdrop.scrimAlpha,
    resolvedBackdrop.speed,
    resolvedBackdrop.tileScale,
    shouldHostUnifiedMathShader,
  ]);

  useEffect(() => {
    pausedRef.current = paused;
    const controller = cliffordControllerRef.current;
    if (!controller) return;
    const isDocHidden = typeof document !== 'undefined' ? document.hidden : false;
    controller.setPaused(paused || isDocHidden);
  }, [paused]);

  return (
    <div
      ref={rootRef}
      data-testid={testId}
      data-voronoi-header="true"
      data-voronoi-variant={variant}
      data-backdrop-slot={effectiveSlot}
      data-backdrop-engine={activeEngineTag}
      data-backdrop-animation={resolvedBackdrop.animation}
      data-backdrop-palette={resolvedBackdrop.palette}
      data-backdrop-morph-mode="unified-single-shader-math-morph"
      data-backdrop-morph-ms={isMobileViewport ? 0 : MATH_BACKDROP_MORPH_DURATION_MS}
      data-android-instant-switch={isMobileViewport ? 'true' : 'false'}
      data-mobile-header-lifecycle={mobileHeaderLifecycleTag}
      data-voronoi-algorithm={
        targetMorph >= 0.5 ? 'settings-wave-voronoi' : 'polar-starburst-voronoi'
      }
      data-voronoi-morph-progress={targetMorph.toFixed(3)}
      data-persistent-voronoi-stage={persistentBackdropOnly ? 'true' : undefined}
      data-voronoi-fullbleed="top-0-100vw"
      data-voronoi-band-height="upper-third-36vh"
      aria-hidden={persistentBackdropOnly ? 'true' : undefined}
      className={`${
        persistentBackdropOnly
          ? 'qvault-persistent-stage-voronoi-backdrop pointer-events-none'
          : 'qvault-page-header-horizon'
      } qvault-voronoi-header-banner relative ${
        persistentBackdropOnly ? 'overflow-hidden' : 'overflow-visible'
      } ${className}`}
    >
      {shouldHostBackdropSurface && (
        <>
          {/* Frame-0 Zero-Shader Static Frosted Palette Layer (Default on Mobile/Android Workspace Headers) */}
          <div
            data-testid="backdrop-static-frosted-layer"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{ background: resolvedBackdrop.staticCssGradient }}
          />

          {/* Permanent Single-Shader Mathematical Field Canvas (All 4 Clifford Torus + Polar/Wave Voronoi Modes; Zero CSS Opacity Crossfade) */}
          {shouldHostUnifiedMathShader && (
            <canvas
              ref={cliffordCanvasRef}
              data-testid="clifford-torus-backdrop-canvas"
              data-voronoi-dpi="native-dpr"
              aria-hidden="true"
              className="qvault-voronoi-header-canvas pointer-events-none absolute inset-0 block w-full h-full"
              style={{
                opacity: shaderFirstFrameReady ? 1 : 0,
              }}
            />
          )}

          {/* Subtle Frosted Legibility Scrim Behind Navbar & Foreground Page Titles */}
          <div
            data-testid="voronoi-header-legibility-scrim"
            aria-hidden="true"
            className="qvault-voronoi-legibility-scrim pointer-events-none absolute inset-0"
          />
        </>
      )}

      {/* Foreground Page Title & Complementary Frosted Action Controls (Slides Directionally With Navbar Tab Direction) */}
      {!persistentBackdropOnly && (
        <div
          data-voronoi-header-text="directional-slide"
          className="qvault-voronoi-header-inner fluent-dpi-container max-w-7xl mx-auto px-4 sm:px-5 relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 w-full"
        >
          {children}
        </div>
      )}
    </div>
  );
};
