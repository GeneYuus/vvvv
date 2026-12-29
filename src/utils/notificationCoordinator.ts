/**
 * Desktop Save-First Notification Queue & Spatial Exclusivity Coordinator
 *
 * Enforces two strict architectural invariants on the Windows desktop EXE build:
 * 1. Save-First Truthful Sequencing:
 *    - Domain mutations (e.g., creating/updating a product, category, customer, or stock)
 *      NEVER display an optimistic confirmation toast before the physical `.qvault.json`
 *      disk write succeeds.
 *    - Instead, the confirmation message is staged in the Pending Post-Save Toast Queue.
 *    - When the single-flight atomic write queue completes the physical disk overwrite
 *      (`rh-vault-overwritten-in-place`), Stage 1 pulses the emerald glass save checkmark
 *      badge FIRST (`right-[5rem] bottom-[1.125rem]`).
 *    - Only after the emerald save checkmark pulse finishes and unmounts (`rh-save-checkmark-pulse-complete`),
 *      Stage 2 dequeues and displays the foreground entity confirmation toast (`bottom-5 right-[7.5rem]`).
 *    - If the physical disk write fails or requires permission re-grant (`error` / `permission-required`),
 *      the staged creation confirmation toast is immediately aborted so false-positive confirmations
 *      are impossible.
 * 2. Non-Overlapping Bottom-Right Spatial Rail:
 *    - Lane 1 (`20px–60px` from right): Permanent Crimson Glass Quick Lock button (`right-5 bottom-5`, 40x40px).
 *    - Lane 2 (`80px–108px` from right): Emerald Glass Save Checkmark Badge (`right-[5rem] bottom-[1.125rem]`, 28x28px).
 *    - Lane 3 (`120px–440px` from right): Foreground Confirmation Toast (`right-[7.5rem] bottom-5`, max 320x32px).
 */

export interface NotificationToastPayload {
  message: string;
  isError: boolean;
  visible: boolean;
  revision?: number;
}

export interface BoundingBox2D {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export const DESKTOP_NOTIFICATION_RAIL_LANES = {
  quickLock: {
    cssClasses: 'fixed bottom-5 right-5 z-50',
    rightPx: 20,
    bottomPx: 20,
    widthPx: 40,
    heightPx: 40,
  },
  saveCheckmarkBadge: {
    cssClasses: '!fixed right-[5rem] bottom-[1.125rem] z-[2147483646]',
    rightPx: 80,
    bottomPx: 18,
    widthPx: 28,
    heightPx: 28,
  },
  foregroundToast: {
    cssClasses: 'bottom-5 right-[7.5rem] max-w-xs',
    rightPx: 120,
    bottomPx: 20,
    widthPx: 320,
    heightPx: 32,
  },
} as const;

export const STANDALONE_SAVE_PULSE_DURATION_MS = 1400;
export const PRE_TOAST_SAVE_PULSE_DURATION_MS = 900;
export const FOREGROUND_TOAST_DISPLAY_DURATION_MS = 3500;

function computeViewportBox(
  viewportWidth: number,
  viewportHeight: number,
  lane: { rightPx: number; bottomPx: number; widthPx: number; heightPx: number }
): BoundingBox2D {
  const right = viewportWidth - lane.rightPx;
  const left = right - lane.widthPx;
  const bottom = viewportHeight - lane.bottomPx;
  const top = bottom - lane.heightPx;
  return {
    left,
    top,
    right,
    bottom,
    width: lane.widthPx,
    height: lane.heightPx,
  };
}

function boxesIntersect(a: BoundingBox2D, b: BoundingBox2D): boolean {
  const horizontalOverlap = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const verticalOverlap = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return horizontalOverlap > 0 && verticalOverlap > 0;
}

export function verifyZeroDesktopNotificationOverlap(
  viewportWidth = 1440,
  viewportHeight = 900
): {
  hasOverlap: boolean;
  quickLockToBadgeGapPx: number;
  badgeToToastGapPx: number;
  boxes: {
    quickLock: BoundingBox2D;
    saveCheckmarkBadge: BoundingBox2D;
    foregroundToast: BoundingBox2D;
  };
} {
  const quickLock = computeViewportBox(
    viewportWidth,
    viewportHeight,
    DESKTOP_NOTIFICATION_RAIL_LANES.quickLock
  );
  const saveCheckmarkBadge = computeViewportBox(
    viewportWidth,
    viewportHeight,
    DESKTOP_NOTIFICATION_RAIL_LANES.saveCheckmarkBadge
  );
  const foregroundToast = computeViewportBox(
    viewportWidth,
    viewportHeight,
    DESKTOP_NOTIFICATION_RAIL_LANES.foregroundToast
  );

  const overlapQLBadge = boxesIntersect(quickLock, saveCheckmarkBadge);
  const overlapBadgeToast = boxesIntersect(saveCheckmarkBadge, foregroundToast);
  const overlapQLToast = boxesIntersect(quickLock, foregroundToast);

  const quickLockToBadgeGapPx = quickLock.left - saveCheckmarkBadge.right;
  const badgeToToastGapPx = saveCheckmarkBadge.left - foregroundToast.right;

  return {
    hasOverlap: overlapQLBadge || overlapBadgeToast || overlapQLToast,
    quickLockToBadgeGapPx,
    badgeToToastGapPx,
    boxes: {
      quickLock,
      saveCheckmarkBadge,
      foregroundToast,
    },
  };
}

export class SaveFirstNotificationQueue {
  private lastMutationRevision = 0;
  private lastMutationTimestampMs = 0;
  private pendingPostSaveToast: {
    message: string;
    isError: boolean;
    revision: number;
    physicalSaveConfirmed: boolean;
  } | null = null;
  private isSaveCheckmarkPulsing = false;
  private activeForegroundToast: NotificationToastPayload = {
    message: '',
    isError: false,
    visible: false,
  };

  /**
   * Called synchronously inside `commitInventoryMutation` when a store revision is created.
   */
  public markStoreMutationCommitted(
    revision: number,
    nowMs = Date.now()
  ): void {
    this.lastMutationRevision = revision;
    this.lastMutationTimestampMs = nowMs;
  }

  /**
   * Determines whether a `showToast` call made right after `commitInventoryMutation`
   * belongs to an uncommitted store mutation and must wait for physical save completion.
   */
  public isAwaitingPhysicalSaveForCurrentTurn(
    currentRevision: number,
    nowMs = Date.now()
  ): boolean {
    return (
      currentRevision > 0 &&
      this.lastMutationRevision === currentRevision &&
      nowMs - this.lastMutationTimestampMs <= 250
    );
  }

  /**
   * Requests a foreground toast.
   * - If `awaitingPhysicalSave` is true and `!isError`, stages the toast in `pendingPostSaveToast`
   *   with `physicalSaveConfirmed: false` and keeps `activeForegroundToast.visible = false`
   *   until the physical save and emerald checkmark pulse finish.
   * - Otherwise (e.g. error toast or non-mutation info toast), displays it immediately and
   *   cancels any concurrent background checkmark pulse.
   */
  public requestToast(
    message: string,
    isError = false,
    options?: {
      awaitingPhysicalSave?: boolean;
      revision?: number;
    }
  ): {
    action: 'staged-for-post-save' | 'shown-immediately';
    activeToast: NotificationToastPayload;
    shouldCancelActiveCheckmarkPulse: boolean;
  } {
    const awaitingSave = Boolean(options?.awaitingPhysicalSave && !isError);
    const revision = options?.revision ?? this.lastMutationRevision;

    if (awaitingSave) {
      this.pendingPostSaveToast = {
        message,
        isError: false,
        revision,
        physicalSaveConfirmed: false,
      };
      // Immediately hide any older foreground toast so the upcoming save checkmark pulse has exclusive focus
      this.activeForegroundToast = {
        ...this.activeForegroundToast,
        visible: false,
      };
      return {
        action: 'staged-for-post-save',
        activeToast: { ...this.activeForegroundToast },
        shouldCancelActiveCheckmarkPulse: false,
      };
    }

    // Immediate non-mutation or error toast: cancel any active checkmark pulse to prevent collision
    const hadActivePulse = this.isSaveCheckmarkPulsing;
    this.isSaveCheckmarkPulsing = false;
    this.activeForegroundToast = {
      message,
      isError,
      visible: true,
      revision,
    };
    return {
      action: 'shown-immediately',
      activeToast: { ...this.activeForegroundToast },
      shouldCancelActiveCheckmarkPulse: hadActivePulse,
    };
  }

  /**
   * Stage 1: Called when `rh-vault-overwritten-in-place` (`usedLiveHandle === true`) fires.
   * Marks any pending post-save toast as physically confirmed on disk, starts the emerald
   * save checkmark pulse FIRST, and ensures any prior foreground toast is hidden.
   */
  public onPhysicalSaveSucceeded(): {
    pulseStarted: boolean;
    hasQueuedToast: boolean;
    pulseDurationMs: number;
    activeToast: NotificationToastPayload;
  } {
    this.isSaveCheckmarkPulsing = true;
    if (this.pendingPostSaveToast) {
      this.pendingPostSaveToast.physicalSaveConfirmed = true;
    }
    // Ensure no stale foreground toast is visible during the emerald save pulse
    if (this.activeForegroundToast.visible) {
      this.activeForegroundToast = {
        ...this.activeForegroundToast,
        visible: false,
      };
    }
    const hasQueuedToast = Boolean(
      this.pendingPostSaveToast && this.pendingPostSaveToast.physicalSaveConfirmed
    );
    return {
      pulseStarted: true,
      hasQueuedToast,
      pulseDurationMs: hasQueuedToast
        ? PRE_TOAST_SAVE_PULSE_DURATION_MS
        : STANDALONE_SAVE_PULSE_DURATION_MS,
      activeToast: { ...this.activeForegroundToast },
    };
  }

  /**
   * Stage 2: Called when the emerald save checkmark badge finishes its pulse and unmounts.
   * Dequeues the pending creation/mutation confirmation toast ONLY if its physical save was confirmed.
   */
  public onSaveCheckmarkPulseCompleted(): {
    dequeuedToast: NotificationToastPayload | null;
    activeToast: NotificationToastPayload;
  } {
    this.isSaveCheckmarkPulsing = false;
    if (
      this.pendingPostSaveToast &&
      this.pendingPostSaveToast.physicalSaveConfirmed
    ) {
      const next = this.pendingPostSaveToast;
      this.pendingPostSaveToast = null;
      this.activeForegroundToast = {
        message: next.message,
        isError: next.isError,
        visible: true,
        revision: next.revision,
      };
      return {
        dequeuedToast: { ...this.activeForegroundToast },
        activeToast: { ...this.activeForegroundToast },
      };
    }
    return {
      dequeuedToast: null,
      activeToast: { ...this.activeForegroundToast },
    };
  }

  /**
   * Called if the physical disk write fails or requires permission re-grant.
   * Discards any pending optimistic creation confirmation toast so the user is never
   * shown a false-positive creation toast when disk persistence failed.
   */
  public onPhysicalSaveFailed(): {
    abortedPendingToast: boolean;
    discardedMessage: string | null;
  } {
    this.isSaveCheckmarkPulsing = false;
    if (this.pendingPostSaveToast) {
      const discarded = this.pendingPostSaveToast.message;
      this.pendingPostSaveToast = null;
      return {
        abortedPendingToast: true,
        discardedMessage: discarded,
      };
    }
    return {
      abortedPendingToast: false,
      discardedMessage: null,
    };
  }

  public dismissActiveToast(): NotificationToastPayload {
    this.activeForegroundToast = {
      ...this.activeForegroundToast,
      visible: false,
    };
    return { ...this.activeForegroundToast };
  }

  public getSnapshot(): {
    isSaveCheckmarkPulsing: boolean;
    hasPendingPostSaveToast: boolean;
    pendingMessage: string | null;
    activeToast: NotificationToastPayload;
  } {
    return {
      isSaveCheckmarkPulsing: this.isSaveCheckmarkPulsing,
      hasPendingPostSaveToast: this.pendingPostSaveToast !== null,
      pendingMessage: this.pendingPostSaveToast?.message ?? null,
      activeToast: { ...this.activeForegroundToast },
    };
  }
}

export const globalNotificationQueue = new SaveFirstNotificationQueue();

export function dispatchSaveCheckmarkPulseComplete(filename?: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(
      new CustomEvent('rh-save-checkmark-pulse-complete', {
        detail: {
          filename: filename || null,
          completedAt: new Date().toISOString(),
        },
      })
    );
  } catch {
    // ignore
  }
}

export function dispatchForegroundToastVisibility(visible: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(
      new CustomEvent('rh-foreground-toast-visibility', {
        detail: { visible },
      })
    );
  } catch {
    // ignore
  }
}
