import React, { useEffect, useRef, useState } from 'react';
import {
  SIGIL_LOOP_FACET_PATH,
  SIGIL_INNER_APEX_FACET_PATH,
  SIGIL_LEFT_WING_FACET_PATH,
  SIGIL_RIGHT_WING_FACET_PATH,
  SIGIL_LINE_NETWORK_PATH,
} from '../utils/geometricSigilGeometry.ts';

interface DesktopExeSplashTracerProps {
  onComplete: () => void;
  onStartShadeInHandoff?: () => void;
}

/**
 * Dedicated Desktop (EXE) Frameless Solo Crystal Sigil Startup Tracer
 * - Tailored for desktop GPUs (`windows-fluent` / standalone `.EXE` build) rendering ONLY the
 *   solo 3D frosted crystal geometric sigil directly on pure pitch-black `#010403` (zero octagons,
 *   zero diamond rays, zero square monolith box framing).
 * - Enforces a cinematic 2400ms cold-open sequence armed on a settled double-rAF frame
 *   (0–1150ms draw-in -> 1150–1750ms crystal shimmer hold -> 1750–2400ms cross-dissolve).
 * - Strictly decoupled from the interactive DOM (`pointer-events: none`).
 */
export const DesktopExeSplashTracer: React.FC<DesktopExeSplashTracerProps> = ({
  onComplete,
  onStartShadeInHandoff,
}) => {
  const [isSequenceArmed, setIsSequenceArmed] = useState(false);
  const handoffTriggeredRef = useRef(false);
  const completedRef = useRef(false);

  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const onStartShadeInHandoffRef = useRef(onStartShadeInHandoff);
  onStartShadeInHandoffRef.current = onStartShadeInHandoff;

  useEffect(() => {
    let raf1 = 0;
    let raf2 = 0;
    let handoffTimer: number | null = null;
    let completeTimer: number | null = null;
    let cancelled = false;

    const handoffMs = 1750;
    const completeMs = 2400;

    // Wait for two settled paint frames after cold hydration before starting the 2400ms timeline
    raf1 = window.requestAnimationFrame(() => {
      if (cancelled) return;
      raf2 = window.requestAnimationFrame(() => {
        if (cancelled) return;
        setIsSequenceArmed(true);

        handoffTimer = window.setTimeout(() => {
          if (!handoffTriggeredRef.current) {
            handoffTriggeredRef.current = true;
            onStartShadeInHandoffRef.current?.();
          }
        }, handoffMs);

        completeTimer = window.setTimeout(() => {
          if (!completedRef.current) {
            if (!handoffTriggeredRef.current) {
              handoffTriggeredRef.current = true;
              onStartShadeInHandoffRef.current?.();
            }
            completedRef.current = true;
            onCompleteRef.current();
          }
        }, completeMs);
      });
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      if (handoffTimer !== null) window.clearTimeout(handoffTimer);
      if (completeTimer !== null) window.clearTimeout(completeTimer);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      data-testid="liquid-glass-splash"
      data-platform-pipeline="desktop-exe-3d-svg"
      data-splash-duration-ms="2400"
      data-cold-open-enforced="true"
      data-splash-framing="frameless-solo-sigil"
      data-splash-facet-compositing="unified-isolated-group-zero-flicker"
      data-startup-refraction="minimal-calm-matte-frost"
      data-splash-armed={isSequenceArmed ? 'true' : 'false'}
      style={{
        pointerEvents: 'none',
        backgroundColor: '#010403',
      }}
      className={`pointer-events-none fixed inset-0 z-[70] flex flex-col items-center justify-center overflow-hidden select-none ${
        isSequenceArmed ? 'animate-splashBackdropVeil' : 'opacity-100'
      }`}
    >
      {isSequenceArmed && (
        <div
          style={{
            pointerEvents: 'none',
          }}
          className="pointer-events-none relative z-10 flex items-center justify-center animate-splash3dMonolith"
        >
          {/* Solo Frameless Modern Matte-Crystal Sigil on Pure Pitch-Black (Zero Startup Refraction Clutter) */}
          <svg
            viewBox="-12 -12 456 456"
            data-testid="splash-fractal-silhouette-svg"
            style={{ pointerEvents: 'none' }}
            className="fractal-depth-elevated relative z-20 w-48 h-48 sm:w-56 sm:h-56 pointer-events-none overflow-visible"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            shapeRendering="geometricPrecision"
          >
            <defs>
              <linearGradient
                id="desktop-splash-fresnel-rim"
                x1="0%"
                y1="0%"
                x2="100%"
                y2="100%"
              >
                <stop offset="0%" stopColor="#A9F2D5" stopOpacity="1" />
                <stop offset="48%" stopColor="#6EE7B7" stopOpacity="1" />
                <stop offset="82%" stopColor="#34D399" stopOpacity="1" />
                <stop offset="100%" stopColor="#A9F2D5" stopOpacity="1" />
              </linearGradient>
              <linearGradient
                id="desktop-splash-facet-emerald"
                gradientUnits="userSpaceOnUse"
                x1="336"
                y1="66"
                x2="196"
                y2="196"
              >
                <stop offset="0%" stopColor="#E6FFF5" stopOpacity="0.46" />
                <stop offset="48%" stopColor="#A9F2D5" stopOpacity="0.38" />
                <stop offset="100%" stopColor="#10B981" stopOpacity="0.32" />
              </linearGradient>
              <linearGradient
                id="desktop-splash-facet-apex-gold"
                gradientUnits="userSpaceOnUse"
                x1="302"
                y1="98"
                x2="196"
                y2="196"
              >
                <stop offset="0%" stopColor="#E6FFF5" stopOpacity="0.48" />
                <stop offset="50%" stopColor="#A9F2D5" stopOpacity="0.40" />
                <stop offset="100%" stopColor="#34D399" stopOpacity="0.34" />
              </linearGradient>
              <linearGradient
                id="desktop-splash-facet-wing-left"
                gradientUnits="userSpaceOnUse"
                x1="88"
                y1="248"
                x2="196"
                y2="196"
              >
                <stop offset="0%" stopColor="#E6FFF5" stopOpacity="0.45" />
                <stop offset="50%" stopColor="#A9F2D5" stopOpacity="0.37" />
                <stop offset="100%" stopColor="#10B981" stopOpacity="0.32" />
              </linearGradient>
              <linearGradient
                id="desktop-splash-facet-wing-right"
                gradientUnits="userSpaceOnUse"
                x1="284"
                y1="278"
                x2="196"
                y2="196"
              >
                <stop offset="0%" stopColor="#E6FFF5" stopOpacity="0.44" />
                <stop offset="50%" stopColor="#A9F2D5" stopOpacity="0.36" />
                <stop offset="100%" stopColor="#10B981" stopOpacity="0.32" />
              </linearGradient>
            </defs>

            {/* Unified Isolated Compositor Group for All 4 Matte Crystal Facets — Steady Calm Hold with Zero Shimmer Pulse */}
            <g
              data-testid="splash-sigil-facets-group"
              style={{ isolation: 'isolate' }}
              className="animate-splashFacetSimultaneous"
            >
              <path
                d={SIGIL_LOOP_FACET_PATH}
                fill="url(#desktop-splash-facet-emerald)"
              />
              <path
                d={SIGIL_INNER_APEX_FACET_PATH}
                fill="url(#desktop-splash-facet-apex-gold)"
              />
              <path
                d={SIGIL_LEFT_WING_FACET_PATH}
                fill="url(#desktop-splash-facet-wing-left)"
              />
              <path
                d={SIGIL_RIGHT_WING_FACET_PATH}
                fill="url(#desktop-splash-facet-wing-right)"
              />
            </g>

            <g
              data-testid="splash-sigil-wireframe-group"
              data-sigil-crossing-mode="coaxial-uniform-emerald-no-refraction-split"
              style={{ isolation: 'isolate' }}
            >
              <path
                d={SIGIL_LINE_NETWORK_PATH}
                pathLength={1000}
                fill="none"
                stroke="#6EE7B7"
                strokeOpacity="0.34"
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="animate-splashSigilTrace"
              />

              <path
                d={SIGIL_LINE_NETWORK_PATH}
                data-testid="splash-sigil-wireframe-trace"
                pathLength={1000}
                fill="none"
                stroke="url(#desktop-splash-fresnel-rim)"
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="animate-splashSigilTrace"
              />

              <path
                d={SIGIL_LINE_NETWORK_PATH}
                pathLength={1000}
                fill="none"
                stroke="#A9F2D5"
                strokeOpacity="0.86"
                strokeWidth="2.0"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="animate-splashSigilTrace"
              />
            </g>

            <path
              d="M 196 191.5 L 200.5 196 L 196 200.5 L 191.5 196 Z"
              fill="#A9F2D5"
              fillOpacity="0.88"
              className="animate-splashFacetSimultaneous"
            />
          </svg>
        </div>
      )}
    </div>
  );
};
