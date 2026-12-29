import React, { useEffect, useRef } from 'react';
import {
  SILHOUETTE_FADE_SHADE_DURATION_MS,
  HxTicker,
  damp,
  detectHxCapabilities,
  HxWebGL2Surface,
  BAYER_DITHER_WIPE_FRAG,
} from '../utils/kineticCrystalSweep.ts';

interface DesktopExeSilhouetteTransitionProps {
  isExiting: boolean;
  transitionPhase: 'exit' | 'enter';
  transitionKey: string;
  className?: string;
  idPrefix?: string;
}

/**
 * Dedicated Windows Desktop (.EXE) & Web Architectural Silhouette Chiaroscuro Transition Plane
 * Paired with HxLagless WebGL2 Ordered 8x8 Bayer + Murmur32 Dither Reveal (`BAYER_DITHER_WIPE_FRAG`)
 *
 * - When hardware WebGL2 is active (`detectHxCapabilities().canRunHeavyShaders`), mounts an
 *   on-demand `HxWebGL2Surface` (`continuous: false`) that sweeps `uProgress` from `0.0 -> 1.0`
 *   via `HxTicker` + `damp()` and automatically sleeps (`0.0ms` overhead) upon completion.
 * - Retains the zero-allocation vector chiaroscuro relief plane for software-GL / reduced-motion.
 */
export const DesktopExeSilhouetteTransition: React.FC<
  DesktopExeSilhouetteTransitionProps
> = ({
  isExiting,
  transitionPhase,
  transitionKey,
  className = '',
  idPrefix = 'desktop-arch-silhouette',
}) => {
  const bayerCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!isExiting) return;
    const canvas = bayerCanvasRef.current;
    if (!canvas) return;
    const caps = detectHxCapabilities();
    if (!caps.canRunHeavyShaders) return;

    const surface = new HxWebGL2Surface({
      canvas,
      fragmentShader: BAYER_DITHER_WIPE_FRAG,
      continuous: false,
      uniforms: {
        uProgress: 0,
        uPixelSize: 4,
      },
    });

    let progress = 0;
    const unsub = HxTicker.add((_t, dt) => {
      progress = damp(progress, 1.05, 11, dt);
      surface.setUniform('uProgress', Math.min(1, progress));
      if (progress >= 0.995) {
        surface.setUniform('uProgress', 1);
        unsub();
      }
    }, 0);

    return () => {
      unsub();
      surface.destroy();
    };
  }, [isExiting, transitionKey]);

  if (!isExiting) return null;

  const shadeGradId = `${idPrefix}-chiaroscuro-shade`;

  return (
    <div
      key={transitionKey}
      aria-hidden="true"
      data-testid="desktop-exe-silhouette-transition-overlay"
      data-transition-phase={transitionPhase}
      data-transition-duration-ms={SILHOUETTE_FADE_SHADE_DURATION_MS}
      data-architectural-silhouette="chiaroscuro-relief"
      data-hx-lagless-bayer-wipe="8x8-murmur32-ordered-dither"
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
      className={`pointer-events-none absolute inset-0 z-0 select-none overflow-hidden rounded-[inherit] animate-qvaultArchitecturalStageSweep ${className}`}
    >
      <canvas
        ref={bayerCanvasRef}
        data-testid="hx-bayer-dither-wipe-canvas"
        style={{ pointerEvents: 'none' }}
        className="w-full h-full block absolute inset-0 opacity-35"
      />
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
        fill="none"
        style={{ pointerEvents: 'none' }}
        className="w-full h-full block"
      >
        <defs>
          <linearGradient id={shadeGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#e6fff5" stopOpacity="0.065" />
            <stop offset="28%" stopColor="#a9f2d5" stopOpacity="0.028" />
            <stop offset="56%" stopColor="#06140f" stopOpacity="0.0" />
            <stop offset="100%" stopColor="#010403" stopOpacity="0.28" />
          </linearGradient>
        </defs>
        {/* Directional Architectural Chiaroscuro Relief Plane */}
        <rect width="1440" height="900" fill={`url(#${shadeGradId})`} />
      </svg>
    </div>
  );
};
