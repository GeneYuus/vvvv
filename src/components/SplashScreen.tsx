import React, { useEffect, useRef } from 'react';
import {
  PlatformDesignMode,
  detectDefaultDesignMode,
  isRunningInAndroidApk,
} from '../utils/platform.ts';
import { MobileApkSplashTracer } from './MobileApkSplashTracer.tsx';
import { DesktopExeSplashTracer } from './DesktopExeSplashTracer.tsx';

interface SplashScreenProps {
  onComplete: () => void;
  onStartShadeInHandoff?: () => void;
  designMode?: PlatformDesignMode;
}

/**
 * Module-level single-run startup lock to guarantee the 1200ms 3D Fractal &
 * 5-Stroke Flowery Sigil startup intro executes strictly ONCE on initial launch
 * and never double-triggers across parent re-renders or lifecycle transitions.
 */
let hasCompletedInitialBootTrace = false;
let isInitialBootTraceInFlight = false;

export function hasFinishedInitialBootSplash(): boolean {
  return hasCompletedInitialBootTrace;
}

export function resetSplashBootLockForReplay(): void {
  hasCompletedInitialBootTrace = false;
  isInitialBootTraceInFlight = false;
}

/**
 * Platform-Forked 3D Fractal & 5-Stroke Flowery Sigil Launch Router
 * - Mobile / Android APK (`android-m3` or `isRunningInAndroidApk()`):
 *   Dispatches to `MobileApkSplashTracer` (2D HTML5 Canvas Skia GPU line & simultaneous
 *   multi-plane facet engine with translucent GPU glass gradients and zero SVG DOM re-tessellation).
 * - Desktop / Windows EXE (`windows-fluent`):
 *   Dispatches to `DesktopExeSplashTracer` (Multi-plane 3D CSS Matrix & SVG vector engine
 *   with simultaneous multi-plane facet illumination).
 */
export const SplashScreen: React.FC<SplashScreenProps> = ({
  onComplete,
  onStartShadeInHandoff,
  designMode,
}) => {
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const onStartShadeInHandoffRef = useRef(onStartShadeInHandoff);
  onStartShadeInHandoffRef.current = onStartShadeInHandoff;

  const instanceAllowedRef = useRef<boolean>(false);
  if (!hasCompletedInitialBootTrace && !isInitialBootTraceInFlight) {
    isInitialBootTraceInFlight = true;
    instanceAllowedRef.current = true;
  } else if (isInitialBootTraceInFlight && !hasCompletedInitialBootTrace) {
    instanceAllowedRef.current = true;
  }

  useEffect(() => {
    if (hasCompletedInitialBootTrace && !instanceAllowedRef.current) {
      onCompleteRef.current();
    }
  }, []);

  if (hasCompletedInitialBootTrace && !instanceAllowedRef.current) {
    return null;
  }

  const handleLockedShadeInHandoff = () => {
    onStartShadeInHandoffRef.current?.();
  };

  const handleLockedComplete = () => {
    hasCompletedInitialBootTrace = true;
    isInitialBootTraceInFlight = false;
    onCompleteRef.current();
  };

  const resolvedMode = designMode || detectDefaultDesignMode();
  const useMobileApkEngine =
    resolvedMode === 'android-m3' || isRunningInAndroidApk();

  if (useMobileApkEngine) {
    return (
      <MobileApkSplashTracer
        onComplete={handleLockedComplete}
        onStartShadeInHandoff={handleLockedShadeInHandoff}
      />
    );
  }

  return (
    <DesktopExeSplashTracer
      onComplete={handleLockedComplete}
      onStartShadeInHandoff={handleLockedShadeInHandoff}
    />
  );
};
