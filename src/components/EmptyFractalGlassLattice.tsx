import React from 'react';
import { isRunningInAndroidApk, type PlatformDesignMode } from '../utils/platform.ts';
import { MobileApkSilhouetteTransition } from './MobileApkSilhouetteTransition.tsx';
import { DesktopExeSilhouetteTransition } from './DesktopExeSilhouetteTransition.tsx';

interface EmptyFractalGlassLatticeProps {
  variant?:
    | 'portal-backdrop'
    | 'card-corner'
    | 'exit-refraction'
    | 'sigil-halo'
    | 'empty-state';
  designMode?: PlatformDesignMode;
  isExiting?: boolean;
  transitionPhase?: 'exit' | 'enter';
  transitionKey?: string;
  className?: string;
  idPrefix?: string;
}

/**
 * 3D Precision-Cut 3° Near-Orthogonal Crystal Lattice & Kinetic Perimeter Refraction Engine
 * - Uses anti-aliased vector paths with a 3-degree micro-cant and 1.5px sub-pixel bezier fillet.
 * - Strictly non-interactive (`pointer-events: none`) and 100% GPU-composited (`transform`, `opacity`).
 */
export const EmptyFractalGlassLattice: React.FC<
  EmptyFractalGlassLatticeProps
> = ({
  variant = 'portal-backdrop',
  designMode,
  isExiting = false,
  transitionPhase = 'enter',
  transitionKey = 'default',
  className = '',
  idPrefix = 'empty-fractal-glass',
}) => {
  const isAndroidFastPath =
    designMode === 'android-m3' || isRunningInAndroidApk();

  if (variant === 'exit-refraction') {
    if (idPrefix === 'page-exit-fractal' || isAndroidFastPath) {
      return null;
    }

    return (
      <DesktopExeSilhouetteTransition
        isExiting={isExiting}
        transitionPhase={transitionPhase}
        transitionKey={transitionKey}
        className={className}
        idPrefix={idPrefix}
      />
    );
  }

  if (variant === 'empty-state') {
    return null;
  }

  if (isAndroidFastPath && variant !== 'sigil-halo') {
    return null;
  }

  const gradRim = `${idPrefix}-${variant}-rim`;
  const gradCyan = `${idPrefix}-${variant}-cyan`;
  const gradDeep = `${idPrefix}-${variant}-deep`;

  if (variant === 'sigil-halo') {
    return (
      <div
        aria-hidden="true"
        data-testid="sigil-empty-fractal-halo"
        data-static-background-grid="true"
        style={{
          pointerEvents: 'none',
        }}
        className={`pointer-events-none absolute inset-[-14%] z-0 select-none ${className}`}
      >
        <svg
          viewBox="0 0 200 200"
          fill="none"
          style={{ pointerEvents: 'none' }}
          className="w-full h-full overflow-visible fractal-depth-recessed"
        >
          <defs>
            <linearGradient id={gradRim} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#e6fff5" stopOpacity="0.68" />
              <stop offset="50%" stopColor="#a9f2d5" stopOpacity="0.38" />
              <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.28" />
            </linearGradient>
          </defs>
          {/* Outer 3° Near-Orthogonal Crystal Frame with 1.5px Sub-Pixel Fillet */}
          <path
            d="M 20.5 16 H 179.5 Q 181 16 182.2 17.2 L 182.8 17.8 Q 184 19 184 20.5 V 179.5 Q 184 181 182.8 182.2 L 182.2 182.8 Q 181 184 179.5 184 H 20.5 Q 19 184 17.8 182.8 L 17.2 182.2 Q 16 181 16 179.5 V 20.5 Q 16 19 17.2 17.8 L 17.8 17.2 Q 19 16 20.5 16 Z"
            stroke={`url(#${gradRim})`}
            strokeWidth="1.2"
            fill="none"
          />
          {/* Inner 3° Near-Orthogonal Specular Rim */}
          <path
            d="M 36 32 H 164 Q 165.5 32 166.6 33.1 L 166.9 33.4 Q 168 34.5 168 36 V 164 Q 168 165.5 166.9 166.6 L 166.6 166.9 Q 165.5 168 164 168 H 36 Q 34.5 168 33.4 166.9 L 33.1 166.6 Q 32 165.5 32 164 V 36 Q 32 34.5 33.1 33.4 L 33.4 33.1 Q 34.5 32 36 32 Z"
            stroke="#a9f2d5"
            strokeOpacity="0.26"
            strokeWidth="0.9"
            fill="none"
          />
          {/* Top-Left & Bottom-Right 3° Crystal Specular Corner Catches */}
          <path
            d="M 24 44 V 26.5 Q 24 25 25.2 23.8 Q 26.5 22.5 28 22.5 H 45.5 M 154.5 22.5 H 172 Q 173.5 22.5 174.8 23.8 Q 176 25 176 26.5 V 44 M 24 156 V 173.5 Q 24 175 25.2 176.2 Q 26.5 177.5 28 177.5 H 45.5 M 154.5 177.5 H 172 Q 173.5 177.5 174.8 176.2 Q 176 175 176 173.5 V 156"
            stroke="#22d3ee"
            strokeOpacity="0.48"
            strokeWidth="1.15"
            strokeLinecap="round"
          />
        </svg>
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      data-testid={
        variant === 'portal-backdrop'
          ? 'portal-empty-fractal-backdrop'
          : 'card-empty-fractal-corner'
      }
      data-static-background-grid="true"
      style={{
        pointerEvents: 'none',
      }}
      className={`pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] select-none ${className}`}
    >
      <svg
        viewBox="0 0 400 400"
        preserveAspectRatio="none"
        fill="none"
        style={{ pointerEvents: 'none' }}
        className={`w-full h-full ${
          isExiting ? 'animate-fractalExitPlanes' : ''
        }`}
      >
        <defs>
          <linearGradient id={gradRim} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#e6fff5" stopOpacity="0.48" />
            <stop offset="45%" stopColor="#a9f2d5" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0.06" />
          </linearGradient>
          <linearGradient id={gradCyan} x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#67e8f9" stopOpacity="0.34" />
            <stop offset="55%" stopColor="#22d3ee" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#a9f2d5" stopOpacity="0.04" />
          </linearGradient>
          <radialGradient id={gradDeep} cx="50%" cy="22%" r="65%">
            <stop offset="0%" stopColor="#a9f2d5" stopOpacity="0.08" />
            <stop offset="60%" stopColor="#059669" stopOpacity="0.03" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Plane 1: Recessed 3° Near-Orthogonal Crystal Frame */}
        <g className="fractal-depth-recessed">
          <path
            d="M 21 16 H 379 Q 381 16 382.5 17.5 Q 384 19 384 21 V 379 Q 384 381 382.5 382.5 Q 381 384 379 384 H 21 Q 19 384 17.5 382.5 Q 16 381 16 379 V 21 Q 16 19 17.5 17.5 Q 19 16 21 16 Z"
            stroke={`url(#${gradCyan})`}
            strokeWidth="0.9"
            fill="none"
          />
        </g>

        {/* Plane 2: Mid-Plane 3° Near-Orthogonal Crystal Specular Frame */}
        <g className="fractal-depth-surface">
          <path
            d="M 11 6 H 389 Q 391 6 392.5 7.5 Q 394 9 394 11 V 389 Q 394 391 392.5 392.5 Q 391 394 389 394 H 11 Q 9 394 7.5 392.5 Q 6 391 6 389 V 11 Q 6 9 7.5 7.5 Q 9 6 11 6 Z"
            stroke={`url(#${gradRim})`}
            strokeWidth="1.15"
            fill={`url(#${gradDeep})`}
          />
          <path
            d="M 14 54 V 17 Q 14 15.2 15.6 13.6 Q 17.2 12 19 12 H 56 M 344 12 H 381 Q 382.8 12 384.4 13.6 Q 386 15.2 386 17 V 54 M 14 346 V 383 Q 14 384.8 15.6 386.4 Q 17.2 388 19 388 H 56 M 344 388 H 381 Q 382.8 388 384.4 386.4 Q 386 384.8 386 383 V 346"
            stroke="#e6fff5"
            strokeOpacity="0.38"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </g>
      </svg>
    </div>
  );
};
