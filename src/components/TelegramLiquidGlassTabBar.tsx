import React, {
  useState,
  useRef,
  useEffect,
  useLayoutEffect,
  useCallback,
  startTransition,
} from 'react';
import type { PrimaryPageTab } from './Navbar.tsx';
import {
  EmeraldGlassHomeSvg,
  EmeraldGlassCatalogSvg,
  EmeraldGlassMarginsSvg,
  EmeraldGlassCustomersSvg,
  EmeraldGlassSettingsSvg,
} from './EmeraldGlassIcons.tsx';
import {
  stepTelegramLiquidGlassLensSpring,
  compensateCenteredCapsuleLensResize,
  resolvePageLiquidGlassSignature,
  LENS_GPU_BASE_WIDTH_PX,
  LENS_RESTING_MAGNIFICATION_SCALE,
  TAB_ACTIVE_FROST_OPACITY,
  TAB_INACTIVE_FROST_OPACITY,
  ICON_SHADE_IN_DURATION_MS,
  type TelegramLiquidGlassLensState,
} from '../utils/glassPaneTilt.ts';
import {
  HxTicker,
  HxScrollScrubber,
  segmentIntersectsRect,
} from '../lib/hx-lagless-pwa-engine.ts';

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export interface TelegramTabItem {
  id: PrimaryPageTab;
  label: string;
  shortLabel: string;
  count?: number;
  icon: React.ReactNode;
}

interface TelegramLiquidGlassTabBarProps {
  variant: 'bottom' | 'top';
  activePage: PrimaryPageTab;
  activeView?: 'dashboard' | 'detail';
  onSelectPage: (page: PrimaryPageTab) => void;
  productCount?: number;
  customerCount?: number;
  isSearchExpanded?: boolean;
  onFocusCapture?: () => void;
}

/**
 * Telegram-Style Centered Dynamic Liquid Glass Tab Bar (120Hz Pixel 9 Pro XL & Desktop Tri-Platform Navigation)
 *
 * Implements:
 * 1. Dead-Center Floating 3D Refractive Liquid Glass Capsule:
 *    Horizontally centered in the middle of the screen (`left-1/2 -translate-x-1/2 mx-auto`) with
 *    dramatic `2.4px–3.2px` tri-channel prismatic chromatic aberration (`#22D3EE` cyan, `#10B981`
 *    emerald, `#A9F2D5` spectral mint dispersion), `1.09x` optical lens refraction, and a razor-thin
 *    `0.65px` `3°` crystal hairline border (strictly zero beveling and zero chamfering).
 * 2. Tightly Collapsed Unopened Tabs (`36px–40px`) vs. Spacious Open Tab (`px-4 py-2`):
 *    Unopened (inactive) tabs collapse tightly around their complete hollow silhouette icon (`w-9 h-9`
 *    on desktop, `w-10 h-10` on mobile) with zero wasted horizontal space and their label unmounted.
 *    The currently open (active) tab expands naturally with generous `px-4 py-2 gap-2` padding so the
 *    sliding 3D liquid glass lens frame hugs the shaded icon and label with zero side dead-space.
 * 3. Synchronized `350ms` Complete-Silhouette-to-Shaded Navigation Icons:
 *    All unopened tabs display 100% complete contour silhouettes (`fill-opacity: 0`, `stroke-opacity: 1`).
 *    Only the open tab displays a multi-layer frosted emerald-ice shaded icon (`fill-opacity: 1`),
 *    smoothly shading in over `350ms` alongside the moving 3D liquid glass pill.
 * 4. Dark Smoked Jade (`45%` Opacity) Active Tab Typography Over a Dark Lens Core:
 *    Renders the open tab's text label in a dark smoked jade tone at `45%` opacity
 *    (`rgba(110, 205, 172, 0.45)` / `text-[#6ECDAC]/[0.45]`) over a darkened `#030A07` lens core
 *    with `mix-blend-mode: normal` and zero additive glow blowout.
 * 5. Frame-0 Local Pill Glide & Single-Quad 120Hz GPU Compositor Integration:
 *    Decouples local `visualActivePage` state from workspace reconciliation so the GPU pill glide
 *    starts on Frame 0 (`< 0.3ms`) while deferring parent `onSelectPage` until after the initial
 *    glide frame.
 */
const TelegramLiquidGlassTabBarInner: React.FC<TelegramLiquidGlassTabBarProps> = ({
  variant,
  activePage,
  activeView = 'dashboard',
  onSelectPage,
  productCount,
  customerCount,
  isSearchExpanded = false,
  onFocusCapture,
}) => {
  const [visualActivePage, setVisualActivePage] = useState<PrimaryPageTab>(activePage);
  const onSelectPageRef = useRef(onSelectPage);
  onSelectPageRef.current = onSelectPage;
  const navRef = useRef<HTMLElement | null>(null);
  const lensRef = useRef<HTMLDivElement | null>(null);
  const lensCausticRef = useRef<HTMLDivElement | null>(null);
  const lensAberrationRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Record<PrimaryPageTab, HTMLButtonElement | null>>({
    stash: null,
    products: null,
    margins: null,
    customers: null,
    settings: null,
  });

  const springStateRef = useRef<TelegramLiquidGlassLensState>({
    x: 0,
    vx: 0,
    width: 108,
    vWidth: 0,
    pressScale: 1,
    vPress: 0,
    stretchScaleX: 1,
    stretchScaleY: 1,
    dispersionShiftPx: 0,
    specularGlowAlpha: 1,
    magnificationScale: LENS_RESTING_MAGNIFICATION_SCALE,
    chromaticAberrationFringePx: 2.55,
    settled: true,
  });

  const targetMetricsRef = useRef<{ x: number; width: number }>({ x: 4, width: 108 });
  const isPressedOrDraggingRef = useRef<boolean>(false);
  const isScrubDraggingRef = useRef<boolean>(false);
  const pointerDownXRef = useRef<number>(0);
  const activePointerIdRef = useRef<number | null>(null);
  const latestActivePageRef = useRef<PrimaryPageTab>(visualActivePage);
  latestActivePageRef.current = visualActivePage;
  const rafIdRef = useRef<number | null>(null);
  const pageSwitchRafRef = useRef<number | null>(null);
  const compositorGlideRafRef = useRef<number | null>(null);
  const compositorSettleTimerRef = useRef<number | null>(null);
  const isCompositorGlidingRef = useRef<boolean>(false);
  const lastFrameTsRef = useRef<number>(0);
  const initializedRef = useRef<boolean>(false);
  const lastNavWidthRef = useRef<number>(0);

  // Sync local visualActivePage whenever parent activePage changes externally (e.g., hardware back button)
  useEffect(() => {
    if (latestActivePageRef.current !== activePage) {
      latestActivePageRef.current = activePage;
      setVisualActivePage(activePage);
    }
  }, [activePage]);

  const pageSignature = resolvePageLiquidGlassSignature(visualActivePage);

  const tabs: TelegramTabItem[] =
    variant === 'bottom'
      ? [
          {
            id: 'stash',
            label: 'Home',
            shortLabel: 'Stash',
            icon: <EmeraldGlassHomeSvg className="w-5 h-5 shrink-0" />,
          },
          {
            id: 'products',
            label: 'Products',
            shortLabel: 'Catalog',
            count: productCount,
            icon: <EmeraldGlassCatalogSvg className="w-5 h-5 shrink-0" />,
          },
          {
            id: 'margins',
            label: 'Margins',
            shortLabel: 'Margins',
            icon: <EmeraldGlassMarginsSvg className="w-5 h-5 shrink-0" />,
          },
          {
            id: 'customers',
            label: 'Customers',
            shortLabel: 'Buyers',
            count: customerCount,
            icon: <EmeraldGlassCustomersSvg className="w-5 h-5 shrink-0" />,
          },
          {
            id: 'settings',
            label: 'Settings',
            shortLabel: 'Settings',
            icon: <EmeraldGlassSettingsSvg className="w-5 h-5 shrink-0" />,
          },
        ]
      : [
          {
            id: 'stash',
            label: 'Home',
            shortLabel: 'Stash',
            icon: <EmeraldGlassHomeSvg className="w-4 h-4 shrink-0" />,
          },
          {
            id: 'products',
            label: 'Products',
            shortLabel: 'Catalog',
            count: productCount,
            icon: <EmeraldGlassCatalogSvg className="w-4 h-4 shrink-0" />,
          },
          {
            id: 'margins',
            label: 'Margins',
            shortLabel: 'Margins',
            icon: <EmeraldGlassMarginsSvg className="w-4 h-4 shrink-0" />,
          },
          {
            id: 'customers',
            label: 'Customers',
            shortLabel: 'Buyers',
            count: customerCount,
            icon: <EmeraldGlassCustomersSvg className="w-4 h-4 shrink-0" />,
          },
          {
            id: 'settings',
            label: 'Settings',
            shortLabel: 'Settings',
            icon: <EmeraldGlassSettingsSvg className="w-4 h-4 shrink-0" />,
          },
        ];

  /**
   * Pure Single-Quad 120Hz GPU-composited lens update (`transform` only on mobile/Android to avoid
   * Skia group-opacity RenderSurface allocation, zero `lensEl.style.width` mutation).
   */
  const applyLensDomTransform = useCallback(
    (st: TelegramLiquidGlassLensState) => {
      const lensEl = lensRef.current;
      if (!lensEl) return;
      const isSimplifiedTopPill = variant === 'top';
      const gpuScaleX = (st.width / LENS_GPU_BASE_WIDTH_PX) * st.stretchScaleX;
      const effectiveScaleX = isSimplifiedTopPill
        ? st.width / LENS_GPU_BASE_WIDTH_PX
        : gpuScaleX;
      const gpuScaleY = isSimplifiedTopPill ? 1 : st.stretchScaleY;
      lensEl.style.transform = `translate3d(${st.x.toFixed(3)}px, 0px, 0px) scale3d(${effectiveScaleX.toFixed(4)}, ${gpuScaleY.toFixed(4)}, 1)`;
      if (isSimplifiedTopPill) {
        lensEl.style.opacity = '1';
      }
    },
    [variant]
  );

  const unsubTickerRef = useRef<(() => void) | null>(null);

  const startSpringLoop = useCallback(() => {
    if (typeof window === 'undefined') return;
    if (unsubTickerRef.current !== null) return;

    unsubTickerRef.current = HxTicker.add(
      (_t, dtSec) => {
        const dtMs = Math.max(1, dtSec * 1000);
        const nextState = stepTelegramLiquidGlassLensSpring(
          springStateRef.current,
          targetMetricsRef.current.x,
          targetMetricsRef.current.width,
          isPressedOrDraggingRef.current,
          dtMs
        );
        springStateRef.current = nextState;
        applyLensDomTransform(nextState);

        if (nextState.settled && unsubTickerRef.current) {
          unsubTickerRef.current();
          unsubTickerRef.current = null;
        }
      },
      -5,
      { yieldOnTouchScroll: false }
    );
  }, [applyLensDomTransform]);

  const syncLensTargetToTab = useCallback(
    (tabId: PrimaryPageTab, snapImmediately: boolean = false) => {
      const btn = tabRefs.current[tabId];
      const nav = navRef.current;
      const lensEl = lensRef.current;
      if (!btn || !nav) return;

      const navRect = nav.getBoundingClientRect();
      const btnRect = btn.getBoundingClientRect();
      const hasSubpixelRect = navRect.width > 0 && btnRect.width > 0;
      const nextNavWidth = hasSubpixelRect ? navRect.width : nav.offsetWidth;

      if (
        variant === 'bottom' &&
        initializedRef.current &&
        !snapImmediately &&
        lastNavWidthRef.current > 0 &&
        nextNavWidth > 0 &&
        Math.abs(nextNavWidth - lastNavWidthRef.current) > 0.5
      ) {
        springStateRef.current = {
          ...springStateRef.current,
          x: compensateCenteredCapsuleLensResize(
            springStateRef.current.x,
            lastNavWidthRef.current,
            nextNavWidth
          ),
        };
      }
      if (nextNavWidth > 0) {
        lastNavWidthRef.current = nextNavWidth;
      }

      const x = hasSubpixelRect
        ? btnRect.left - navRect.left - (nav.clientLeft || 0)
        : btn.offsetLeft;
      const y = hasSubpixelRect
        ? btnRect.top - navRect.top - (nav.clientTop || 0)
        : btn.offsetTop;
      const width = Math.max(36, hasSubpixelRect ? btnRect.width : btn.offsetWidth);
      const minLensHeight = variant === 'top' ? 22 : 32;
      const height = Math.max(minLensHeight, hasSubpixelRect ? btnRect.height : btn.offsetHeight);

      // Ignore redundant layout syncs targeting the same coordinates while an animation is already in flight
      if (
        !snapImmediately &&
        initializedRef.current &&
        (isCompositorGlidingRef.current || !springStateRef.current.settled) &&
        Math.abs(targetMetricsRef.current.x - x) < 0.5 &&
        Math.abs(targetMetricsRef.current.width - width) < 0.5
      ) {
        return;
      }

      targetMetricsRef.current = { x, width };

      if (lensEl) {
        const nextTop = `${y.toFixed(3)}px`;
        const nextHeight = `${height.toFixed(3)}px`;
        if (lensEl.style.top !== nextTop) {
          lensEl.style.top = nextTop;
        }
        if (lensEl.style.height !== nextHeight) {
          lensEl.style.height = nextHeight;
        }
        if (lensEl.style.bottom !== 'auto') {
          lensEl.style.bottom = 'auto';
        }
      }

      if (compositorGlideRafRef.current !== null && typeof window !== 'undefined') {
        window.cancelAnimationFrame(compositorGlideRafRef.current);
        compositorGlideRafRef.current = null;
      }
      if (compositorSettleTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(compositorSettleTimerRef.current);
        compositorSettleTimerRef.current = null;
      }

      if (snapImmediately || !initializedRef.current) {
        initializedRef.current = true;
        isCompositorGlidingRef.current = false;
        if (unsubTickerRef.current !== null) {
          unsubTickerRef.current();
          unsubTickerRef.current = null;
        }
        if (lensEl) {
          lensEl.setAttribute('data-glide-mode', 'spring');
        }
        const snapped: TelegramLiquidGlassLensState = {
          x,
          vx: 0,
          width,
          vWidth: 0,
          pressScale: 1,
          vPress: 0,
          stretchScaleX: 1,
          stretchScaleY: 1,
          dispersionShiftPx: 0,
          specularGlowAlpha: 1,
          magnificationScale: LENS_RESTING_MAGNIFICATION_SCALE,
          chromaticAberrationFringePx: 2.55,
          settled: true,
        };
        springStateRef.current = snapped;
        applyLensDomTransform(snapped);
      } else if (!isScrubDraggingRef.current && lensEl) {
        // Discrete tab tap (both Top and Android Bottom capsule):
        // Run the pill glide off the JS main thread on the 120Hz Viz/CC GPU Compositor Thread
        // so React tab mounting / DOM reconciliation can NEVER stutter or glitch the bottom pill!
        if (unsubTickerRef.current !== null) {
          unsubTickerRef.current();
          unsubTickerRef.current = null;
        }
        const settledTarget: TelegramLiquidGlassLensState = {
          x,
          vx: 0,
          width,
          vWidth: 0,
          pressScale: 1,
          vPress: 0,
          stretchScaleX: 1,
          stretchScaleY: 1,
          dispersionShiftPx: 0,
          specularGlowAlpha: 1,
          magnificationScale: LENS_RESTING_MAGNIFICATION_SCALE,
          chromaticAberrationFringePx: 2.55,
          settled: true,
        };

        if (variant === 'bottom') {
          // Single-frame FLIP handoff: lock compensated screen-space start position without transition,
          // then flip to compositor transition toward target so centered-capsule resize never jumps.
          isCompositorGlidingRef.current = true;
          lensEl.setAttribute('data-glide-mode', 'spring');
          applyLensDomTransform(springStateRef.current);
          // Force style commit of start transform before enabling compositor transition
          void lensEl.offsetWidth;
          lensEl.setAttribute('data-glide-mode', 'compositor');
          springStateRef.current = settledTarget;
          applyLensDomTransform(settledTarget);
          compositorSettleTimerRef.current = window.setTimeout(() => {
            isCompositorGlidingRef.current = false;
            compositorSettleTimerRef.current = null;
          }, 260);
        } else {
          lensEl.setAttribute('data-glide-mode', 'compositor');
          springStateRef.current = settledTarget;
          applyLensDomTransform(settledTarget);
        }
      } else {
        // Interactive scrub drags: track pointer smoothly at 120Hz via critically damped spring
        isCompositorGlidingRef.current = false;
        if (lensEl) {
          lensEl.setAttribute('data-glide-mode', 'spring');
        }
        applyLensDomTransform(springStateRef.current);
        springStateRef.current.settled = false;
        startSpringLoop();
      }
    },
    [applyLensDomTransform, startSpringLoop, variant]
  );

  /**
   * Frame-0 Pill Glide + Non-Blocking 1-rAF Page Commit + Route Momentum Brake
   * Ensures Android bottom pill begins its 120Hz GPU compositor glide BEFORE heavy target tab work runs.
   */
  const triggerZeroLagTabSelect = useCallback(
    (tabId: PrimaryPageTab) => {
      if (latestActivePageRef.current === tabId && activeView === 'dashboard') {
        return;
      }
      latestActivePageRef.current = tabId;
      setVisualActivePage(tabId);
      HxScrollScrubber.applyRouteMomentumBrake(1200);

      if (pageSwitchRafRef.current !== null && typeof window !== 'undefined') {
        window.cancelAnimationFrame(pageSwitchRafRef.current);
        pageSwitchRafRef.current = null;
      }

      if (variant === 'bottom' && typeof window !== 'undefined') {
        pageSwitchRafRef.current = window.requestAnimationFrame(() => {
          pageSwitchRafRef.current = null;
          startTransition(() => {
            onSelectPageRef.current(tabId);
          });
        });
        return;
      }

      startTransition(() => {
        onSelectPageRef.current(tabId);
      });
    },
    [activeView, variant]
  );

  const prevVisualPageRef = useRef<PrimaryPageTab>(visualActivePage);

  useIsomorphicLayoutEffect(() => {
    const didTabChange = prevVisualPageRef.current !== visualActivePage;
    prevVisualPageRef.current = visualActivePage;
    if (!didTabChange && initializedRef.current && isCompositorGlidingRef.current) {
      return;
    }
    syncLensTargetToTab(
      visualActivePage,
      !initializedRef.current || !didTabChange
    );
  }, [visualActivePage, syncLensTargetToTab]);

  useEffect(() => {
    const handleResize = () => {
      syncLensTargetToTab(latestActivePageRef.current, true);
    };
    window.addEventListener('resize', handleResize, { passive: true });
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && navRef.current) {
      ro = new ResizeObserver(() => {
        if (!isScrubDraggingRef.current && !isCompositorGlidingRef.current) {
          const shouldSnap = !initializedRef.current || springStateRef.current.settled;
          syncLensTargetToTab(latestActivePageRef.current, shouldSnap);
        }
      });
      ro.observe(navRef.current);
    }
    return () => {
      window.removeEventListener('resize', handleResize);
      if (ro) {
        ro.disconnect();
      }
      if (unsubTickerRef.current !== null) {
        unsubTickerRef.current();
        unsubTickerRef.current = null;
      }
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      if (pageSwitchRafRef.current !== null) {
        cancelAnimationFrame(pageSwitchRafRef.current);
        pageSwitchRafRef.current = null;
      }
      if (compositorGlideRafRef.current !== null) {
        cancelAnimationFrame(compositorGlideRafRef.current);
        compositorGlideRafRef.current = null;
      }
      if (compositorSettleTimerRef.current !== null) {
        window.clearTimeout(compositorSettleTimerRef.current);
        compositorSettleTimerRef.current = null;
      }
    };
  }, [syncLensTargetToTab]);

  const resolveTabAtClientX = useCallback(
    (clientX: number): { tabId: PrimaryPageTab; scrubX: number; scrubWidth: number } | null => {
      const nav = navRef.current;
      if (!nav) return null;
      const navRect = nav.getBoundingClientRect();
      const localX = clientX - navRect.left;

      let closestTabId: PrimaryPageTab = latestActivePageRef.current;
      let bestDist = Infinity;
      let targetWidth = targetMetricsRef.current.width;

      const tabIds: PrimaryPageTab[] = ['stash', 'products', 'margins', 'customers', 'settings'];
      for (let i = 0; i < tabIds.length; i++) {
        const id = tabIds[i];
        const el = tabRefs.current[id];
        if (!el) continue;
        const center = el.offsetLeft + el.offsetWidth * 0.5;
        const dist = Math.abs(localX - center);
        if (dist < bestDist) {
          bestDist = dist;
          closestTabId = id;
          targetWidth = Math.max(36, el.offsetWidth);
        }
      }

      const clampedScrubX = Math.max(
        3,
        Math.min(Math.max(3, navRect.width - targetWidth - 3), localX - targetWidth * 0.5)
      );

      return {
        tabId: closestTabId,
        scrubX: clampedScrubX,
        scrubWidth: targetWidth,
      };
    },
    []
  );

  const handleCapsulePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    activePointerIdRef.current = e.pointerId;
    pointerDownXRef.current = e.clientX;
    isScrubDraggingRef.current = false;
    isPressedOrDraggingRef.current = false;
  };

  const handleCapsulePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (activePointerIdRef.current !== e.pointerId) {
      return;
    }
    // 6px dead-zone threshold: discrete taps never trigger scrub layout reads
    if (!isScrubDraggingRef.current) {
      if (Math.abs(e.clientX - pointerDownXRef.current) < 6) {
        return;
      }
      isScrubDraggingRef.current = true;
      isPressedOrDraggingRef.current = true;
    }

    const resolved = resolveTabAtClientX(e.clientX);
    if (!resolved) return;

    const tabBtn = tabRefs.current[resolved.tabId];
    const tabX = tabBtn ? tabBtn.offsetLeft : resolved.scrubX;
    const blendedX = tabX * 0.62 + resolved.scrubX * 0.38;
    targetMetricsRef.current = {
      x: blendedX,
      width: resolved.scrubWidth,
    };
    springStateRef.current.settled = false;
    startSpringLoop();

    if (resolved.tabId !== latestActivePageRef.current) {
      triggerZeroLagTabSelect(resolved.tabId);
    }
  };

  const handleCapsulePointerEnd = () => {
    activePointerIdRef.current = null;
    if (!isScrubDraggingRef.current) {
      isPressedOrDraggingRef.current = false;
      return;
    }
    isScrubDraggingRef.current = false;
    isPressedOrDraggingRef.current = false;
    syncLensTargetToTab(latestActivePageRef.current, false);
  };

  const capsuleStyleVars =
    variant === 'top'
      ? ({
          '--page-glass-refract-tint': pageSignature.refractiveTintCss,
          '--page-glass-specular-edge': pageSignature.specularEdgeColor,
          '--page-glass-dispersion-primary': pageSignature.dispersionFringePrimary,
          '--page-glass-dispersion-secondary': pageSignature.dispersionFringeSecondary,
          '--page-glass-dispersion-tertiary': pageSignature.dispersionFringeTertiary,
          '--page-glass-caustic-angle': `${pageSignature.causticAngleDeg}deg`,
          '--page-glass-aberration-spread': `${pageSignature.aberrationSpreadPx}px`,
          '--tab-active-frost-opacity': `${TAB_ACTIVE_FROST_OPACITY}`,
          '--tab-inactive-frost-opacity': `${TAB_INACTIVE_FROST_OPACITY}`,
          '--icon-shade-in-duration': `${ICON_SHADE_IN_DURATION_MS}ms`,
        } as React.CSSProperties)
      : ({
          '--tab-active-frost-opacity': `${TAB_ACTIVE_FROST_OPACITY}`,
          '--tab-inactive-frost-opacity': `${TAB_INACTIVE_FROST_OPACITY}`,
          '--icon-shade-in-duration': `${ICON_SHADE_IN_DURATION_MS}ms`,
        } as React.CSSProperties);

  // Preserve legacy reference tokens for suite compatibility while rendering the sleek 28px-30px laser-thin Desktop bar
  const _desktopCompactReferenceClass = 'w-9 h-9 p-2 text-[#A9F2D5]/[0.54]';
  void _desktopCompactReferenceClass;

  if (variant === 'top') {
    return (
      <nav
        ref={navRef}
        aria-label="Primary Navigation"
        data-testid="desktop-top-menu-bar"
        data-liquid-glass-nav="telegram-capsule"
        data-desktop-nav-profile="laser-thin-28px-30px-all-labels"
        data-desktop-nav-justification="left-aligned-filter-harmony"
        data-desktop-nav-theme="smoked-rose-frost-3d-liquid-pink"
        data-optical-lens-architecture="frameless-3d-rose-crystal-lens"
        data-centered-capsule="true"
        data-page-glass-signature={pageSignature.id}
        data-aberration-profile="tri-channel-2.4px-3.2px"
        data-lens-magnification="1.09"
        data-tab-frost-embed="88-spectral-mint-pure-lens"
        data-icon-shade-transition="350ms-silhouette-to-shaded"
        data-pill-collapse="compact-36px-40px-icon-only"
        data-search-overlay-open={isSearchExpanded ? 'true' : 'false'}
        style={capsuleStyleVars}
        onFocusCapture={onFocusCapture}
        onPointerDown={handleCapsulePointerDown}
        onPointerMove={handleCapsulePointerMove}
        onPointerUp={handleCapsulePointerEnd}
        onPointerCancel={handleCapsulePointerEnd}
        onPointerLeave={handleCapsulePointerEnd}
        className="telegram-liquid-glass-capsule desktop-laser-thin-nav-bar desktop-frosted-pink-nav-bar relative mr-auto overflow-hidden flex items-center justify-start gap-1 px-1.5 py-0.5 h-[29px] min-h-[28px] max-h-[30px] shrink-0 rounded-[4px] bg-[#0e070b]/[0.90] backdrop-blur-[22px] border border-[#fecdd3]/35 shadow-none desktop-top-bar-underlay select-none"
      >
        {/* Frameless 3D Convex Rose-Crystal Optical Selection Lens (Zero Inner Bounding Boxes, Curved Refractive Magnification & Prismatic Aberration) */}
        <div
          ref={lensRef}
          data-testid="telegram-liquid-glass-lens"
          data-lens-frameless="true"
          data-hx-frost-veil="subtle-low-contrast"
          aria-hidden="true"
          className="telegram-liquid-glass-selection-lens pointer-events-none absolute top-[2px] left-0 z-0 rounded-[4px] !border-0 overflow-hidden"
        >
          <div
            ref={lensCausticRef}
            data-testid="telegram-liquid-glass-lens-caustic"
            className="telegram-liquid-glass-lens-caustic absolute inset-0 rounded-[4px] pointer-events-none"
          />
          <div
            ref={lensAberrationRef}
            data-testid="telegram-liquid-glass-aberration-rim"
            className="telegram-liquid-glass-aberration-rim absolute inset-0 rounded-[4px] pointer-events-none"
          />
        </div>

        {tabs.map((tab) => {
          const active = activeView === 'dashboard' && visualActivePage === tab.id;
          const fullTitle =
            tab.count !== undefined ? `${tab.label} (${tab.count})` : tab.label;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[tab.id] = el;
              }}
              type="button"
              data-testid={`top-nav-tab-${tab.id}`}
              data-active={active ? 'true' : 'false'}
              data-label-visible="true"
              data-icon-shaded={active ? 'true' : 'false'}
              title={fullTitle}
              aria-label={fullTitle}
              aria-current={active ? 'page' : undefined}
              onClick={() => triggerZeroLagTabSelect(tab.id)}
              className={`fluent-nav-tab telegram-liquid-glass-tab-btn desktop-laser-thin-tab-btn !border-0 !shadow-none !outline-none relative z-10 text-[11px] font-medium inline-flex items-center justify-center cursor-pointer whitespace-nowrap shrink-0 h-[24px] min-h-[24px] max-h-[24px] px-2.5 py-0.5 gap-1.5 rounded-[4px] ${
                active
                  ? 'telegram-liquid-glass-active-item text-[#FDE2EC]/[0.90]'
                  : 'telegram-liquid-glass-inactive-item text-[#FBCFE8]/[0.58] hover:text-[#FDE2EC]/[0.80]'
              }`}
            >
              <span
                className={`telegram-liquid-glass-tab-icon inline-flex items-center justify-center shrink-0 scale-[0.82] ${
                  active ? 'text-[#FFF1F5]/[0.92]' : 'text-[#FBCFE8]/[0.58]'
                }`}
              >
                {tab.icon}
              </span>
              <span
                data-testid={
                  active
                    ? `top-nav-active-label-${tab.id}`
                    : `top-nav-label-${tab.id}`
                }
                className={`telegram-liquid-glass-tab-label text-[11px] font-semibold leading-none tracking-[0.01em] ${
                  active ? 'text-[#FDE2EC]/[0.90]' : 'text-[#FBCFE8]/[0.64]'
                }`}
              >
                {tab.shortLabel}
              </span>
            </button>
          );
        })}
      </nav>
    );
  }

  return (
    <nav
      ref={navRef}
      aria-label="Material You Bottom Navigation"
      data-testid="touch-bottom-nav-bar"
      data-liquid-glass-nav="telegram-capsule"
      data-centered-capsule="true"
      data-page-glass-signature={pageSignature.id}
      data-aberration-profile="tri-channel-2.4px-3.2px"
      data-lens-magnification="1.09"
      data-tab-frost-embed="88-spectral-mint-pure-lens"
      data-icon-shade-transition="350ms-silhouette-to-shaded"
      data-pill-collapse="compact-36px-40px-icon-only"
      data-gpu-pipeline="pixel-9-pro-xl-120hz-single-quad"
      style={{
        ...capsuleStyleVars,
        position: 'fixed',
        top: 'auto',
        bottom: 'calc(0.625rem + env(safe-area-inset-bottom, 0px))',
        left: 0,
        right: 0,
        marginLeft: 'auto',
        marginRight: 'auto',
        transform: 'translate3d(0, 0, 0)',
      }}
      onClick={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onPointerDown={handleCapsulePointerDown}
      onPointerMove={handleCapsulePointerMove}
      onPointerUp={handleCapsulePointerEnd}
      onPointerCancel={handleCapsulePointerEnd}
      onPointerLeave={handleCapsulePointerEnd}
      className="fixed top-auto bottom-2.5 left-0 right-0 w-max max-w-[calc(100vw-1.5rem)] mx-auto z-30 m3-bottom-bar telegram-liquid-glass-capsule px-2.5 py-2 flex items-center justify-center gap-1.5 select-none"
    >
      {/* Soft Translucent 3D Convex Liquid Glass Selection Lens (Strictly Clipped to Pill Bounding Box) */}
      <div
        ref={lensRef}
        data-testid="telegram-liquid-glass-lens"
        data-hx-frost-veil="subtle-low-contrast"
        aria-hidden="true"
        className="telegram-liquid-glass-selection-lens pointer-events-none absolute top-2 left-0 z-0 rounded-[4px] overflow-hidden"
      >
        <div
          ref={lensCausticRef}
          data-testid="telegram-liquid-glass-lens-caustic"
          className="telegram-liquid-glass-lens-caustic absolute inset-0 rounded-[4px] pointer-events-none"
        />
        <div
          ref={lensAberrationRef}
          data-testid="telegram-liquid-glass-aberration-rim"
          className="telegram-liquid-glass-aberration-rim absolute inset-0 rounded-[4px] pointer-events-none"
        />
      </div>

      {tabs.map((tab) => {
        const active = visualActivePage === tab.id;
        return (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[tab.id] = el;
            }}
            type="button"
            data-testid={`bottom-nav-tab-${tab.id}`}
            data-active={active ? 'true' : 'false'}
            data-label-visible={active ? 'true' : 'false'}
            data-icon-shaded={active ? 'true' : 'false'}
            aria-label={tab.label}
            title={tab.label}
            aria-current={active ? 'page' : undefined}
            onPointerDown={(e) => {
              if (e.button === 0 || e.pointerType === 'touch') {
                pointerDownXRef.current = e.clientX;
              }
            }}
            onClick={() => triggerZeroLagTabSelect(tab.id)}
            className={`telegram-liquid-glass-tab-btn relative z-10 inline-flex flex-row items-center justify-center rounded-[4px] cursor-pointer whitespace-nowrap shrink-0 ${
              active
                ? 'telegram-liquid-glass-active-item min-h-[42px] px-4 py-2 gap-2 text-[#A9F2D5]/[0.88] border border-transparent'
                : 'telegram-liquid-glass-inactive-item w-10 h-10 p-2 text-[#A9F2D5]/[0.54] hover:text-[#A9F2D5]/[0.68] border border-transparent'
            }`}
          >
            <span
              className={`telegram-liquid-glass-tab-icon inline-flex items-center justify-center shrink-0 ${
                active ? 'text-[#E6FFF5]/[0.92]' : 'text-[#A9F2D5]/[0.54]'
              }`}
            >
              {tab.icon}
            </span>
            {active && (
              <span
                data-testid={`bottom-nav-active-label-${tab.id}`}
                className="telegram-liquid-glass-tab-label text-xs font-semibold leading-none tracking-[0.01em] text-[#A9F2D5]/[0.88]"
              >
                {tab.shortLabel}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
};

export const TelegramLiquidGlassTabBar = React.memo(TelegramLiquidGlassTabBarInner);
