import React, { useEffect, useRef, useState } from 'react';
import type { PlatformDesignMode } from '../utils/platform.ts';
import {
  getValidBiometricQuickUnlockLease,
  showPersistentVaultLockNotification,
  loadAutoLockTaskConfig,
  isInteractiveFormCurrentlyOpen,
  isSystemUiDialogInFlight,
  shouldTriggerFocusLossAutoLock,
  recordVaultUnlockGraceWindow,
  isWithinPostUnlockGracePeriod,
  type AutoLockTaskConfig,
} from '../utils/biometricQuickUnlock.ts';

interface PersistentVaultSecurityBarProps {
  designMode: PlatformDesignMode;
  isVaultArmed: boolean;
  isVaultLocked?: boolean;
  isFormActive?: boolean;
  unlockBannerMessage?: string | null;
  onDismissUnlockBanner?: () => void;
  onInstantCloseAndRevokeBiometrics: () => void;
  onSealRamKeepBiometrics: () => void;
  onConfigureVaultSecurity: () => void;
  onNotify?: (message: string) => void;
}

/**
 * Headless Zero-Height Vault Security & Native Notification Controller.
 * - Android APK (`android-m3`): Completely removes the redundant Quick Lock top bar row;
 *   transitions session lock status and one-tap Quick-Seal strictly into the subtle,
 *   non-intrusive native notification (`showPersistentVaultLockNotification`).
 * - Desktop EXE (`windows-fluent`): Eliminates the secondary top bar row; Quick Lock is
 *   integrated directly into the absolute top edge of the window frame in `Navbar.tsx`.
 */
export const PersistentVaultSecurityBar: React.FC<
  PersistentVaultSecurityBarProps
> = ({
  designMode,
  isVaultArmed,
  isVaultLocked = false,
  isFormActive = false,
  onInstantCloseAndRevokeBiometrics,
  onSealRamKeepBiometrics,
}) => {
  const [autoLockConfig, setAutoLockConfig] = useState<AutoLockTaskConfig>(() =>
    loadAutoLockTaskConfig()
  );
  const lastActivityRef = useRef<number>(Date.now());
  const isFormActiveRef = useRef<boolean>(isFormActive);
  const prevFormActiveRef = useRef<boolean>(isFormActive);
  const onSealRamKeepBiometricsRef = useRef(onSealRamKeepBiometrics);
  const onInstantCloseAndRevokeBiometricsRef = useRef(onInstantCloseAndRevokeBiometrics);
  isFormActiveRef.current = isFormActive;
  onSealRamKeepBiometricsRef.current = onSealRamKeepBiometrics;
  onInstantCloseAndRevokeBiometricsRef.current = onInstantCloseAndRevokeBiometrics;

  useEffect(() => {
    const wasActive = prevFormActiveRef.current;
    prevFormActiveRef.current = isFormActive;
    if (isFormActive) {
      lastActivityRef.current = Date.now();
      return;
    }
    if (
      wasActive &&
      !isFormActive &&
      !isVaultLocked &&
      autoLockConfig.lockOnBackground &&
      !isWithinPostUnlockGracePeriod()
    ) {
      const isHidden =
        typeof document !== 'undefined' && document.visibilityState === 'hidden';
      const isUnfocused =
        typeof document !== 'undefined' &&
        typeof document.hasFocus === 'function' &&
        !document.hasFocus();
      if (isHidden || isUnfocused) {
        const freshLease = getValidBiometricQuickUnlockLease();
        const freshRem = freshLease
          ? Math.max(0, Date.parse(freshLease.expiresAt) - Date.now())
          : 0;
        if (freshLease && freshRem > 0) {
          onSealRamKeepBiometricsRef.current();
        } else {
          onInstantCloseAndRevokeBiometricsRef.current();
        }
      }
    }
  }, [
    isFormActive,
    isVaultLocked,
    autoLockConfig.lockOnBackground,
  ]);

  // Automatically arm and synchronize the subtle native system notification in the background
  // whenever the vault is unlocked (especially on Android APK where the top bar is removed).
  useEffect(() => {
    const syncNativeNotification = () => {
      if (isVaultLocked) return;
      const currentLease = getValidBiometricQuickUnlockLease();
      const cfg = loadAutoLockTaskConfig();
      if (cfg.persistentNotificationArmed || designMode === 'android-m3') {
        showPersistentVaultLockNotification(currentLease, 'unlocked').catch(
          () => {}
        );
      }
    };

    const onConfigUpdated = (ev: Event) => {
      const custom = ev as CustomEvent<AutoLockTaskConfig>;
      if (custom.detail) {
        setAutoLockConfig(custom.detail);
      } else {
        setAutoLockConfig(loadAutoLockTaskConfig());
      }
      syncNativeNotification();
    };

    window.addEventListener('rh-autolock-config-updated', onConfigUpdated);
    window.addEventListener('rh-quick-pin-lease-updated', syncNativeNotification);
    syncNativeNotification();

    return () => {
      window.removeEventListener('rh-autolock-config-updated', onConfigUpdated);
      window.removeEventListener(
        'rh-quick-pin-lease-updated',
        syncNativeNotification
      );
    };
  }, [isVaultLocked, designMode]);

  // Unified Lease Countdown + Inactivity Watchdog + Platform-Aware Background Lock Handler
  useEffect(() => {
    if (isVaultLocked) {
      return;
    }

    // Reset the inactivity clock and arm the post-unlock grace period immediately
    // whenever the vault unlocks so a stale pre-lock timestamp never triggers an
    // immediate auto-relock on the first PIN unlock after idle.
    const unlockTimestampMs = Date.now();
    lastActivityRef.current = unlockTimestampMs;
    recordVaultUnlockGraceWindow(unlockTimestampMs);

    const resetActivity = () => {
      lastActivityRef.current = Date.now();
    };

    const events = [
      'pointerdown',
      'keydown',
      'touchstart',
      'input',
      'change',
      'focusin',
    ];
    events.forEach((ev) =>
      window.addEventListener(ev, resetActivity, { passive: true })
    );

    const executeLockTransition = () => {
      onSealRamKeepBiometricsRef.current();
    };

    let mobileBlurVerifyTimer: number | null = null;
    const clearMobileBlurTimer = () => {
      if (mobileBlurVerifyTimer !== null) {
        window.clearTimeout(mobileBlurVerifyTimer);
        mobileBlurVerifyTimer = null;
      }
    };

    const onWindowBlur = () => {
      const hasImmediateWindowFocus =
        typeof document !== 'undefined' && typeof document.hasFocus === 'function'
          ? document.hasFocus()
          : false;
      const currentVisibility =
        typeof document !== 'undefined' ? document.visibilityState : 'visible';
      if (
        shouldTriggerFocusLossAutoLock({
          designMode,
          eventType: 'blur',
          visibilityState: currentVisibility,
          windowHasFocus: hasImmediateWindowFocus,
          isFormActive: isFormActiveRef.current,
          lockOnBackground: autoLockConfig.lockOnBackground,
        })
      ) {
        executeLockTransition();
        return;
      }

      // Verify after 90ms whether the OS window itself actually lost focus (catches delayed
      // focus drops on both Android gesture-bar swipes and Desktop native dialog dismissal,
      // while ignoring spurious internal DOM blurs where document.hasFocus() remains true).
      clearMobileBlurTimer();
      mobileBlurVerifyTimer = window.setTimeout(() => {
        mobileBlurVerifyTimer = null;
        const hasWindowFocus =
          typeof document !== 'undefined' && typeof document.hasFocus === 'function'
            ? document.hasFocus()
            : true;
        if (
          shouldTriggerFocusLossAutoLock({
            designMode,
            eventType: 'blur',
            visibilityState:
              typeof document !== 'undefined' ? document.visibilityState : 'visible',
            windowHasFocus: hasWindowFocus,
            isFormActive: isFormActiveRef.current,
            lockOnBackground: autoLockConfig.lockOnBackground,
          })
        ) {
          executeLockTransition();
        }
      }, 90);
    };

    const onWindowFocus = () => {
      clearMobileBlurTimer();
    };

    const onVisibilityChange = () => {
      if (
        shouldTriggerFocusLossAutoLock({
          designMode,
          eventType: 'visibilitychange',
          visibilityState: document.visibilityState,
          isFormActive: isFormActiveRef.current,
          lockOnBackground: autoLockConfig.lockOnBackground,
        })
      ) {
        clearMobileBlurTimer();
        executeLockTransition();
      }
    };

    const onPageHide = () => {
      if (
        shouldTriggerFocusLossAutoLock({
          designMode,
          eventType: 'pagehide',
          isFormActive: isFormActiveRef.current,
          lockOnBackground: autoLockConfig.lockOnBackground,
        })
      ) {
        clearMobileBlurTimer();
        executeLockTransition();
      }
    };

    const onAndroidAppPaused = () => {
      if (autoLockConfig.lockOnBackground && !isSystemUiDialogInFlight()) {
        clearMobileBlurTimer();
        executeLockTransition();
      }
    };
    (window as any).__onAndroidAppPause = onAndroidAppPaused;

    window.addEventListener('blur', onWindowBlur);
    window.addEventListener('focus', onWindowFocus);
    document.addEventListener('visibilitychange', onVisibilityChange);
    document.addEventListener('freeze', onPageHide);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('rh-android-app-paused', onAndroidAppPaused);

    const timer = window.setInterval(() => {
      if (!autoLockConfig.enabled) return;
      if (isWithinPostUnlockGracePeriod()) return;

      // Never auto-lock on idle inactivity while an unsaved form is open in a focused foreground window
      if (isInteractiveFormCurrentlyOpen(isFormActiveRef.current)) {
        lastActivityRef.current = Date.now();
        return;
      }

      const limitSec = Math.max(60, autoLockConfig.inactivityMinutes * 60);
      const elapsedSec = Math.floor(
        (Date.now() - lastActivityRef.current) / 1000
      );
      if (limitSec - elapsedSec <= 0) {
        lastActivityRef.current = Date.now();
        executeLockTransition();
      }
    }, 1000);

    return () => {
      clearMobileBlurTimer();
      events.forEach((ev) => window.removeEventListener(ev, resetActivity));
      window.removeEventListener('blur', onWindowBlur);
      window.removeEventListener('focus', onWindowFocus);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      document.removeEventListener('freeze', onPageHide);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('rh-android-app-paused', onAndroidAppPaused);
      if ((window as any).__onAndroidAppPause === onAndroidAppPaused) {
        delete (window as any).__onAndroidAppPause;
      }
      window.clearInterval(timer);
    };
  }, [
    designMode,
    isVaultArmed,
    isVaultLocked,
    autoLockConfig,
  ]);

  // Global Alt+L Emergency Quick-Seal Shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && (e.key === 'l' || e.key === 'L')) {
        e.preventDefault();
        onInstantCloseAndRevokeBiometrics();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onInstantCloseAndRevokeBiometrics]);

  // Zero-height headless controller: no redundant top bar DOM is rendered on Android APK or Desktop EXE.
  return null;
};

