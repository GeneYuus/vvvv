import React, { useEffect, useRef } from 'react';
import {
  SIGIL_LOOP_FACET_POINTS,
  SIGIL_INNER_APEX_FACET_POINTS,
  SIGIL_LEFT_WING_FACET_POINTS,
  SIGIL_RIGHT_WING_FACET_POINTS,
  SIGIL_CONTINUOUS_NETWORK_POINTS,
  project432Point3D,
  drawProgressivePolyline3D,
  tracePolygonPath3D,
} from '../utils/geometricSigilGeometry.ts';

interface MobileApkSplashTracerProps {
  onComplete: () => void;
  onStartShadeInHandoff?: () => void;
}

const easeOutCubic = (t: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);

/**
 * Dedicated Android APK 2D HTML5 Canvas Hardware-Accelerated Single-Sigil Startup Tracer
 * - Engineered specifically for Android WebViews (Skia GPU backend) to eliminate all SVG
 *   `stroke-dashoffset` main-thread re-tessellation and `backdrop-filter` framebuffer stalls.
 * - Renders on an opaque pure pitch-black startup stage (`#010403`, opacity 1.0 during draw-in & shimmer)
 *   with strictly ONE frameless 3D frosted crystal geometric Sigil (zero background octagons, diamonds, or cards).
 * - Stabilized via callback refs + empty `[]` useEffect dependency array so parent state
 *   updates at the 1750ms handoff never restart the animation.
 */
export const MobileApkSplashTracer: React.FC<MobileApkSplashTracerProps> = ({
  onComplete,
  onStartShadeInHandoff,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const veilRef = useRef<HTMLDivElement | null>(null);
  const handoffTriggeredRef = useRef(false);
  const completedRef = useRef(false);

  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const onStartShadeInHandoffRef = useRef(onStartShadeInHandoff);
  onStartShadeInHandoffRef.current = onStartShadeInHandoff;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2.0);
    let width = Math.max(320, window.innerWidth);
    let height = Math.max(480, window.innerHeight);

    const syncSize = () => {
      if (!canvas) return;
      width = Math.max(320, window.innerWidth);
      height = Math.max(480, window.innerHeight);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    };
    syncSize();
    window.addEventListener('resize', syncSize, { passive: true });

    const totalDurationMs = 2400;
    const handoffMs = 1750;
    let t0 = -1;
    let rafId = 0;
    let armRaf1 = 0;
    let armRaf2 = 0;
    let isCancelled = false;

    const renderFrame = (now: number) => {
      if (isCancelled) return;
      if (t0 < 0) {
        t0 = now;
      }
      const elapsed = Math.max(0, now - t0);
      const progress = Math.min(1, elapsed / totalDurationMs);

      if (elapsed >= handoffMs && !handoffTriggeredRef.current) {
        handoffTriggeredRef.current = true;
        onStartShadeInHandoffRef.current?.();
      }

      // Opaque 1.0 stage during draw-in (0->0.48) and crystal shimmer hold (0.48->0.73), then silky cross-dissolve 1 -> 0
      const exitFade =
        progress <= 0.73
          ? 1
          : Math.max(0, 1 - easeOutCubic((progress - 0.73) / 0.27));

      if (veilRef.current) {
        veilRef.current.style.opacity = String(exitFade.toFixed(3));
      }

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.globalAlpha = 1;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      const cx = width * 0.5;
      const cy = height * 0.48;
      const minDim = Math.min(width, height);
      const glideT = easeOutCubic(Math.min(1, progress / 0.48));
      const exitScale = 1;
      const sigilUnitScale = ((minDim * 0.56) / 432) * (0.96 + 0.04 * glideT) * exitScale;

      // Planar zero-warp orientation eliminates sub-pixel gradient & stroke stepping on the acute bottom-right wing
      const rotXDeg = 0;
      const rotYDeg = 0;

      // Calm steady matte crystal facet envelope (zero shimmer pulse, holds steady through exit while outer veilRef dissolves)
      const simultaneousFacetAlpha = easeOutCubic(
        Math.max(0, Math.min(1, (progress - 0.26) / 0.28))
      );

      // =======================================================================
      // SOLO FRAMELESS 3D FROSTED CRYSTAL SIGIL ON PURE PITCH-BLACK (#010403)
      // =======================================================================
      const zPlaneSigil = 0;
      const sigilTraceProgress = easeOutCubic(
        Math.max(0, Math.min(1, progress / 0.48))
      );

      // Simultaneous Multi-Plane Flat 3D Ice-Mint & Frosted Emerald Glass Facet Fills (35%–55% Opacity)
      if (simultaneousFacetAlpha > 0.01) {
        const loopGrad = ctx.createLinearGradient(
          cx + 122 * sigilUnitScale,
          cy - 144 * sigilUnitScale,
          cx - 20 * sigilUnitScale,
          cy - 20 * sigilUnitScale
        );
        loopGrad.addColorStop(0, `rgba(230, 255, 245, ${(0.52 * simultaneousFacetAlpha).toFixed(3)})`);
        loopGrad.addColorStop(0.48, `rgba(169, 242, 213, ${(0.42 * simultaneousFacetAlpha).toFixed(3)})`);
        loopGrad.addColorStop(1, `rgba(16, 185, 129, ${(0.35 * simultaneousFacetAlpha).toFixed(3)})`);

        tracePolygonPath3D(
          ctx,
          SIGIL_LOOP_FACET_POINTS,
          zPlaneSigil,
          rotXDeg * 0.5,
          rotYDeg * 0.5,
          1.0,
          cx,
          cy,
          sigilUnitScale
        );
        ctx.fillStyle = loopGrad;
        ctx.fill();

        const apexGrad = ctx.createLinearGradient(
          cx + 86 * sigilUnitScale,
          cy - 118 * sigilUnitScale,
          cx - 20 * sigilUnitScale,
          cy - 20 * sigilUnitScale
        );
        apexGrad.addColorStop(0, `rgba(230, 255, 245, ${(0.55 * simultaneousFacetAlpha).toFixed(3)})`);
        apexGrad.addColorStop(0.50, `rgba(169, 242, 213, ${(0.45 * simultaneousFacetAlpha).toFixed(3)})`);
        apexGrad.addColorStop(1, `rgba(52, 211, 153, ${(0.38 * simultaneousFacetAlpha).toFixed(3)})`);

        tracePolygonPath3D(
          ctx,
          SIGIL_INNER_APEX_FACET_POINTS,
          zPlaneSigil,
          rotXDeg * 0.5,
          rotYDeg * 0.5,
          1.0,
          cx,
          cy,
          sigilUnitScale
        );
        ctx.fillStyle = apexGrad;
        ctx.fill();

        const leftWingGrad = ctx.createLinearGradient(
          cx - 126 * sigilUnitScale,
          cy + 30 * sigilUnitScale,
          cx - 20 * sigilUnitScale,
          cy - 20 * sigilUnitScale
        );
        leftWingGrad.addColorStop(0, `rgba(230, 255, 245, ${(0.50 * simultaneousFacetAlpha).toFixed(3)})`);
        leftWingGrad.addColorStop(0.50, `rgba(169, 242, 213, ${(0.41 * simultaneousFacetAlpha).toFixed(3)})`);
        leftWingGrad.addColorStop(1, `rgba(16, 185, 129, ${(0.35 * simultaneousFacetAlpha).toFixed(3)})`);

        tracePolygonPath3D(
          ctx,
          SIGIL_LEFT_WING_FACET_POINTS,
          zPlaneSigil,
          rotXDeg * 0.5,
          rotYDeg * 0.5,
          1.0,
          cx,
          cy,
          sigilUnitScale
        );
        ctx.fillStyle = leftWingGrad;
        ctx.fill();

        const rightWingGrad = ctx.createLinearGradient(
          cx + 68 * sigilUnitScale,
          cy + 54 * sigilUnitScale,
          cx - 20 * sigilUnitScale,
          cy - 20 * sigilUnitScale
        );
        rightWingGrad.addColorStop(0, `rgba(230, 255, 245, ${(0.48 * simultaneousFacetAlpha).toFixed(3)})`);
        rightWingGrad.addColorStop(0.50, `rgba(169, 242, 213, ${(0.40 * simultaneousFacetAlpha).toFixed(3)})`);
        rightWingGrad.addColorStop(1, `rgba(16, 185, 129, ${(0.35 * simultaneousFacetAlpha).toFixed(3)})`);

        tracePolygonPath3D(
          ctx,
          SIGIL_RIGHT_WING_FACET_POINTS,
          zPlaneSigil,
          rotXDeg * 0.5,
          rotYDeg * 0.5,
          1.0,
          cx,
          cy,
          sigilUnitScale
        );
        ctx.fillStyle = rightWingGrad;
        ctx.fill();
      }

      // Primary 5-Stroke Delicate Laser-Thin Frosted Emerald Wireframe Trace (Coaxial Uniform Green Across All Crossings)
      const rimGrad = ctx.createLinearGradient(
        cx - 140 * sigilUnitScale,
        cy - 140 * sigilUnitScale,
        cx + 140 * sigilUnitScale,
        cy + 140 * sigilUnitScale
      );
      rimGrad.addColorStop(0, '#A9F2D5');
      rimGrad.addColorStop(0.48, '#6EE7B7');
      rimGrad.addColorStop(0.82, '#34D399');
      rimGrad.addColorStop(1, '#A9F2D5');

      ctx.strokeStyle = 'rgba(110, 231, 183, 0.34)';
      ctx.lineWidth = 4.2;
      drawProgressivePolyline3D(
        ctx,
        SIGIL_CONTINUOUS_NETWORK_POINTS,
        sigilTraceProgress,
        zPlaneSigil,
        rotXDeg * 0.5,
        rotYDeg * 0.5,
        1.0,
        cx,
        cy,
        sigilUnitScale
      );

      ctx.strokeStyle = rimGrad;
      ctx.lineWidth = 2.6;
      drawProgressivePolyline3D(
        ctx,
        SIGIL_CONTINUOUS_NETWORK_POINTS,
        sigilTraceProgress,
        zPlaneSigil,
        rotXDeg * 0.5,
        rotYDeg * 0.5,
        1.0,
        cx,
        cy,
        sigilUnitScale
      );

      // Coaxial Uniform Emerald Core Trace (Strictly Synchronized Single Pass, Zero White Overlap Glare at Crossings)
      ctx.strokeStyle = '#A9F2D5';
      ctx.lineWidth = 1.65;
      drawProgressivePolyline3D(
        ctx,
        SIGIL_CONTINUOUS_NETWORK_POINTS,
        sigilTraceProgress,
        zPlaneSigil,
        rotXDeg * 0.5,
        rotYDeg * 0.5,
        1.0,
        cx,
        cy,
        sigilUnitScale
      );

      // Matching Emerald-Mint Central Nexus Anchor Diamond at N=(196,196)
      const [nx, ny] = project432Point3D(
        [196, 196],
        zPlaneSigil,
        rotXDeg * 0.5,
        rotYDeg * 0.5,
        1.0,
        cx,
        cy,
        sigilUnitScale
      );
      ctx.fillStyle = '#A9F2D5';
      ctx.beginPath();
      ctx.moveTo(nx, ny - 3.6);
      ctx.lineTo(nx + 3.6, ny);
      ctx.lineTo(nx, ny + 3.6);
      ctx.lineTo(nx - 3.6, ny);
      ctx.closePath();
      ctx.fill();

      ctx.restore();

      if (progress < 1) {
        rafId = requestAnimationFrame(renderFrame);
      } else if (!completedRef.current) {
        completedRef.current = true;
        onCompleteRef.current();
      }
    };

    // Wait for two settled paint frames after cold hydration before starting t0 so frame-1 never skips
    armRaf1 = requestAnimationFrame(() => {
      if (isCancelled) return;
      armRaf2 = requestAnimationFrame(() => {
        if (isCancelled) return;
        rafId = requestAnimationFrame(renderFrame);
      });
    });

    return () => {
      isCancelled = true;
      cancelAnimationFrame(armRaf1);
      cancelAnimationFrame(armRaf2);
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', syncSize);
    };
  }, []);

  return (
    <div
      ref={veilRef}
      aria-hidden="true"
      data-testid="liquid-glass-splash"
      data-platform-pipeline="mobile-apk-canvas-2d"
      data-splash-duration-ms="2400"
      data-cold-open-enforced="true"
      data-splash-framing="frameless-solo-sigil"
      data-startup-refraction="minimal-calm-matte-frost"
      style={{
        pointerEvents: 'none',
        opacity: 1,
        backgroundColor: '#010403',
        backgroundImage: 'none',
      }}
      className="pointer-events-none fixed inset-0 z-[70] flex items-center justify-center overflow-hidden select-none"
    >
      <canvas
        ref={canvasRef}
        data-testid="mobile-apk-splash-canvas"
        style={{ pointerEvents: 'none' }}
        className="pointer-events-none block w-full h-full"
      />
    </div>
  );
};
