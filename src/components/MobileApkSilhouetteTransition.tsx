import React from 'react';
import { SILHOUETTE_FADE_SHADE_DURATION_MS } from '../utils/kineticCrystalSweep.ts';

interface MobileApkSilhouetteTransitionProps {
  isExiting: boolean;
  transitionPhase: 'exit' | 'enter';
  transitionKey: string;
  className?: string;
}

/**
 * Dedicated Android APK & Mobile Touch Architectural Silhouette Chiaroscuro Transition Plane
 *
 * - Lightweight single-quad vector architectural chiaroscuro sweep keyed to `transitionKey`
 *   (`transform` + `opacity` only, 120Hz budget-safe, fades cleanly to `opacity: 0`).
 */
export const MobileApkSilhouetteTransition: React.FC<
  MobileApkSilhouetteTransitionProps
> = ({ isExiting, transitionPhase, transitionKey, className = '' }) => {
  if (!isExiting) return null;

  return (
    <div
      key={transitionKey}
      aria-hidden="true"
      data-testid="mobile-apk-silhouette-transition-overlay"
      data-transition-phase={transitionPhase}
      data-transition-duration-ms={SILHOUETTE_FADE_SHADE_DURATION_MS}
      data-architectural-silhouette="chiaroscuro-relief"
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
      className={`pointer-events-none absolute inset-0 z-0 select-none overflow-hidden rounded-[inherit] animate-qvaultArchitecturalStageSweep ${className}`}
    >
      <svg
        viewBox="0 0 390 844"
        preserveAspectRatio="none"
        fill="none"
        style={{ pointerEvents: 'none' }}
        className="w-full h-full block"
      >
        <defs>
          <linearGradient id="mobile-arch-chiaroscuro" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#e6fff5" stopOpacity="0.055" />
            <stop offset="32%" stopColor="#a9f2d5" stopOpacity="0.022" />
            <stop offset="100%" stopColor="#010403" stopOpacity="0.22" />
          </linearGradient>
        </defs>
        <rect width="390" height="844" fill="url(#mobile-arch-chiaroscuro)" />
      </svg>
    </div>
  );
};
