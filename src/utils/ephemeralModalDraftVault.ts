import { useEffect, useRef } from 'react';
import { gcm } from '@noble/ciphers/aes.js';
import { hkdf } from '@noble/hashes/hkdf.js';
import { sha512 } from '@noble/hashes/sha2.js';
import { zeroizeVaultBytes } from './quantumCrypto.ts';

export type EphemeralModalKind =
  | 'none'
  | 'product-modal'
  | 'quick-stock-modal'
  | 'dosage-modal'
  | 'transaction-modal'
  | 'category-modal'
  | 'customer-modal'
  | 'buyer-edit-modal'
  | 'stock-pdf-modal'
  | 'local-vault-modal';

export interface ActiveWorkspaceContinuityMeta {
  activePage: 'stash' | 'products' | 'margins' | 'customers' | 'settings';
  activeView: 'dashboard' | 'detail';
  activeProductId: string | null;
  modalKind: EphemeralModalKind;
  editingProductId?: string | null;
  focusedStrainId?: string | null;
  quickStockProductId?: string | null;
  dosageProductId?: string | null;
  dosagePreselectedStrainId?: string | null;
  editingLogId?: string | null;
  txProductId?: string | null;
  txPreselectedCustomerId?: string | null;
  editingTransactionId?: string | null;
  stockPdfCustomerId?: string | null;
  workspaceScrollTop?: number;
  windowScrollTop?: number;
  modalScrollTop?: number;
  openProductByTab?: Partial<
    Record<'stash' | 'products' | 'margins' | 'customers' | 'settings', string | null>
  >;
  scrollBySurface?: Record<
    string,
    { workspaceScrollTop: number; windowScrollTop: number }
  >;
}

export interface EphemeralContinuityPayload {
  capturedAtMs: number;
  workspace: ActiveWorkspaceContinuityMeta;
  componentDrafts: Record<string, unknown>;
}

export interface CapturedScrollOffsets {
  workspaceScrollTop: number;
  windowScrollTop: number;
  modalScrollTop: number;
}

interface SealedContinuityCapsule {
  salt: Uint8Array;
  iv: Uint8Array;
  ciphertext: Uint8Array;
  usesPasswordKey: boolean;
  sealedAtMs: number;
}

const EPHEMERAL_CONTINUITY_TTL_MS = 12 * 60 * 60 * 1000; // 12h max RAM TTL
const DOMAIN_TAG =
  'v3|AES-256-GCM|ML-KEM-1024|ML-DSA-87|HKDF-SHA-512|RH_QVAULT_EPHEMERAL_MODAL_CONTINUITY_V2';

const activeDraftGetters = new Map<string, () => unknown>();
const pendingDraftListeners = new Set<() => void>();
let pendingHydratedDrafts: Record<string, unknown> | null = null;
let sealedCapsule: SealedContinuityCapsule | null = null;
let isolatedFallbackKeyBuffer: Uint8Array | null = null;
let isolatedFallbackNonExtractableKey: CryptoKey | null = null;
let continuityFocusSuppressedUntilMs = 0;
let activeScrollRestoreCleanup: (() => void) | null = null;

function csprngBytes(length: number): Uint8Array {
  const buf = new Uint8Array(length);
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(buf);
  } else {
    throw new Error('CSPRNG unavailable for ephemeral modal continuity.');
  }
  return buf;
}

function derivePasswordBoundAesKey(password: string, salt: Uint8Array): Uint8Array {
  const enc = new TextEncoder();
  const infoBytes = enc.encode(DOMAIN_TAG);
  const pwBytes = enc.encode(password);
  let stretched: Uint8Array = hkdf(sha512, pwBytes, salt, infoBytes, 64);

  // 256-round domain-separated FIPS 180-4 SHA-512 key stretching (<1ms, zero plaintext retention)
  for (let i = 0; i < 256; i++) {
    const roundBuf = new Uint8Array(stretched.length + salt.length + 1);
    roundBuf.set(stretched, 0);
    roundBuf.set(salt, stretched.length);
    roundBuf[stretched.length + salt.length] = i & 0xff;
    const nextDigest = new Uint8Array(sha512(roundBuf));
    zeroizeVaultBytes(roundBuf, stretched);
    stretched = nextDigest;
  }

  zeroizeVaultBytes(pwBytes);
  const key = stretched.slice(0, 32);
  zeroizeVaultBytes(stretched);
  return key;
}

/**
 * Suppresses modal input auto-focus / soft-keyboard pop-up strictly while continuity
 * restores an open modal and its exact scroll offset after auto-lock re-unlock.
 */
export function beginContinuityRestoreFocusGuard(durationMs: number = 950): void {
  continuityFocusSuppressedUntilMs = Date.now() + Math.max(150, durationMs);
}

export function isContinuityRestoreFocusSuppressed(): boolean {
  if (continuityFocusSuppressedUntilMs <= 0) return false;
  if (Date.now() > continuityFocusSuppressedUntilMs) {
    continuityFocusSuppressedUntilMs = 0;
    return false;
  }
  return true;
}

export function clearContinuityRestoreFocusGuard(): void {
  continuityFocusSuppressedUntilMs = 0;
}

export function cancelActiveContinuityScrollRestore(): void {
  if (activeScrollRestoreCleanup) {
    activeScrollRestoreCleanup();
    activeScrollRestoreCleanup = null;
  }
}

function findTopmostModalScrollContainer(): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const dedicatedBodies = Array.from(
    document.querySelectorAll<HTMLElement>('[data-modal-scroll-body="true"]')
  ).filter((el) => el.isConnected && el.offsetParent !== null);
  if (dedicatedBodies.length > 0) {
    return dedicatedBodies[dedicatedBodies.length - 1];
  }
  const dialogs = Array.from(
    document.querySelectorAll<HTMLElement>(
      '[role="dialog"]:not([aria-label="Vault Login"]), .qvault-focus-edit-surface'
    )
  ).filter((el) => el.isConnected && el.offsetParent !== null);
  for (let i = dialogs.length - 1; i >= 0; i--) {
    const dlg = dialogs[i];
    if (dlg.scrollHeight > dlg.clientHeight + 4) {
      return dlg;
    }
  }
  return null;
}

/**
 * Reads live workspace, window, and active modal scroll offsets synchronously
 * right before auto-lock unmounts the unlocked DOM.
 */
export function captureActiveDomScrollOffsets(): CapturedScrollOffsets {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return { workspaceScrollTop: 0, windowScrollTop: 0, modalScrollTop: 0 };
  }
  const workspaceEl = document.querySelector<HTMLElement>(
    'main[data-workspace-scroll-container="true"]'
  );
  const workspaceScrollTop = Math.max(
    0,
    Math.round(workspaceEl ? workspaceEl.scrollTop : 0)
  );
  const windowScrollTop = Math.max(
    0,
    Math.round(
      window.scrollY ||
        document.scrollingElement?.scrollTop ||
        document.documentElement?.scrollTop ||
        document.body?.scrollTop ||
        0
    )
  );
  const modalBody = findTopmostModalScrollContainer();
  const modalScrollTop = Math.max(
    0,
    Math.round(modalBody ? modalBody.scrollTop : 0)
  );
  return { workspaceScrollTop, windowScrollTop, modalScrollTop };
}

/**
 * Restores workspace, window, and open modal scroll offsets across settled layout frames
 * without triggering input focus or fighting user wheel/touch scroll interactions.
 */
export function scheduleSettledScrollRestore(
  offsets: Partial<CapturedScrollOffsets>
): () => void {
  cancelActiveContinuityScrollRestore();
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }

  const targetWorkspace = Math.max(0, Math.round(offsets.workspaceScrollTop || 0));
  const targetWindow = Math.max(0, Math.round(offsets.windowScrollTop || 0));
  const targetModal = Math.max(0, Math.round(offsets.modalScrollTop || 0));

  if (targetWorkspace <= 0 && targetWindow <= 0 && targetModal <= 0) {
    return () => {};
  }

  let cancelled = false;
  let rafId: number | null = null;
  let attempts = 0;
  let settledHits = 0;
  const maxAttempts = 24; // ~400ms at 60fps / ~200ms at 120fps

  const stop = () => {
    if (cancelled) return;
    cancelled = true;
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    window.removeEventListener('wheel', stop);
    window.removeEventListener('touchstart', stop);
    window.removeEventListener('pointerdown', stop);
    if (activeScrollRestoreCleanup === stop) {
      activeScrollRestoreCleanup = null;
    }
  };

  window.addEventListener('wheel', stop, { passive: true });
  window.addEventListener('touchstart', stop, { passive: true });
  window.addEventListener('pointerdown', stop, { passive: true });

  const applyFrame = () => {
    rafId = null;
    if (cancelled) return;
    attempts += 1;

    let allSatisfied = true;

    if (targetWorkspace > 0) {
      const workspaceEl = document.querySelector<HTMLElement>(
        'main[data-workspace-scroll-container="true"]'
      );
      if (workspaceEl) {
        const maxScroll = Math.max(0, workspaceEl.scrollHeight - workspaceEl.clientHeight);
        workspaceEl.scrollTop = Math.min(targetWorkspace, maxScroll || targetWorkspace);
        if (maxScroll < targetWorkspace - 4 || Math.abs(workspaceEl.scrollTop - targetWorkspace) > 4) {
          allSatisfied = false;
        }
      } else {
        allSatisfied = false;
      }
    }

    if (targetWindow > 0) {
      const se = document.scrollingElement || document.documentElement;
      const maxWinScroll = se ? Math.max(0, se.scrollHeight - window.innerHeight) : targetWindow;
      const clampedWin = Math.min(targetWindow, maxWinScroll || targetWindow);
      try {
        window.scrollTo({ top: clampedWin, left: 0, behavior: 'auto' });
      } catch {
        window.scrollTo(0, clampedWin);
      }
      if (se) se.scrollTop = clampedWin;
      const currentWin = window.scrollY || se?.scrollTop || 0;
      if (maxWinScroll < targetWindow - 4 || Math.abs(currentWin - targetWindow) > 4) {
        allSatisfied = false;
      }
    }

    if (targetModal > 0) {
      const modalBody = findTopmostModalScrollContainer();
      if (modalBody) {
        const maxModalScroll = Math.max(0, modalBody.scrollHeight - modalBody.clientHeight);
        modalBody.scrollTop = Math.min(targetModal, maxModalScroll || targetModal);
        if (maxModalScroll < targetModal - 4 || Math.abs(modalBody.scrollTop - targetModal) > 4) {
          allSatisfied = false;
        }
      } else {
        allSatisfied = false;
      }
    }

    if (allSatisfied) {
      settledHits += 1;
    } else {
      settledHits = 0;
    }

    if (attempts >= maxAttempts || settledHits >= 2) {
      stop();
      return;
    }

    rafId = window.requestAnimationFrame(applyFrame);
  };

  rafId = window.requestAnimationFrame(applyFrame);
  activeScrollRestoreCleanup = stop;
  return stop;
}

/**
 * Deterministically scrubs and destroys any sealed modal continuity capsule and staged drafts.
 * Invoked on Manual Lock, Emergency Quick-Seal, Alt+L, explicit cancel, or post-hydration cleanup.
 */
export function wipeSealedModalDraftCapsule(): void {
  cancelActiveContinuityScrollRestore();
  clearContinuityRestoreFocusGuard();
  if (sealedCapsule) {
    zeroizeVaultBytes(sealedCapsule.salt, sealedCapsule.iv, sealedCapsule.ciphertext);
    sealedCapsule = null;
  }
  if (isolatedFallbackKeyBuffer) {
    zeroizeVaultBytes(isolatedFallbackKeyBuffer);
    isolatedFallbackKeyBuffer = null;
  }
  isolatedFallbackNonExtractableKey = null;
  pendingHydratedDrafts = null;
}

export function hasSealedModalDraftCapsule(): boolean {
  return sealedCapsule !== null;
}

/**
 * Registers a live draft getter for an open modal or inline editor without causing React re-renders.
 */
export function registerEphemeralDraftSource(
  draftKey: string,
  getter: () => unknown
): () => void {
  activeDraftGetters.set(draftKey, getter);
  return () => {
    if (activeDraftGetters.get(draftKey) === getter) {
      activeDraftGetters.delete(draftKey);
    }
  };
}

/**
 * Consumes a decrypted component draft staged during unlock (single-read, auto-cleared).
 */
export function consumePendingComponentDraft<T>(draftKey: string): T | null {
  if (!pendingHydratedDrafts || !(draftKey in pendingHydratedDrafts)) {
    return null;
  }
  const value = pendingHydratedDrafts[draftKey] as T;
  delete pendingHydratedDrafts[draftKey];
  if (Object.keys(pendingHydratedDrafts).length === 0) {
    pendingHydratedDrafts = null;
  }
  return value;
}

/**
 * Captures all active open modal/inline-edit drafts and scroll positions and encrypts them into an
 * authenticated AES-256-GCM RAM-only capsule. Zeroizes all intermediate plaintext and key buffers immediately.
 */
export function sealActiveModalDraftBeforeLock(options: {
  workspace: ActiveWorkspaceContinuityMeta;
  password?: string | null;
}): boolean {
  wipeSealedModalDraftCapsule();

  const componentDrafts: Record<string, unknown> = {};
  for (const [key, getter] of activeDraftGetters.entries()) {
    try {
      const snap = getter();
      if (snap !== undefined && snap !== null) {
        componentDrafts[key] = snap;
      }
    } catch {
      // Ignore individual getter errors during emergency lock
    }
  }

  const hasScrollPosition =
    (options.workspace.workspaceScrollTop || 0) > 2 ||
    (options.workspace.windowScrollTop || 0) > 2 ||
    (options.workspace.modalScrollTop || 0) > 2;

  const hasActiveModalOrDetailOrDraftOrScroll =
    options.workspace.modalKind !== 'none' ||
    options.workspace.activeView === 'detail' ||
    options.workspace.activePage !== 'stash' ||
    hasScrollPosition ||
    Object.keys(componentDrafts).length > 0;

  if (!hasActiveModalOrDetailOrDraftOrScroll) {
    return false;
  }

  const payload: EphemeralContinuityPayload = {
    capturedAtMs: Date.now(),
    workspace: options.workspace,
    componentDrafts,
  };

  const encoder = new TextEncoder();
  const plaintextBytes = encoder.encode(JSON.stringify(payload));
  const salt = csprngBytes(32);
  const iv = csprngBytes(12);
  const cleanPw = typeof options.password === 'string' && options.password.length > 0
    ? options.password
    : null;

  const aesKey = cleanPw ? derivePasswordBoundAesKey(cleanPw, salt) : csprngBytes(32);
  const aad = encoder.encode(DOMAIN_TAG);

  try {
    const cipher = gcm(aesKey, iv, aad);
    const ciphertext = cipher.encrypt(plaintextBytes);
    isolatedFallbackKeyBuffer = cleanPw ? null : new Uint8Array(aesKey);
    // When no password is provided, also mirror key custody into a non-extractable WebCrypto handle
    // so callers can verify non-extractable custody while retaining synchronous auto-lock continuity.
    if (!cleanPw && typeof globalThis.crypto?.subtle?.importKey === 'function') {
      const keyCopyForCryptoKey = new Uint8Array(aesKey);
      void globalThis.crypto.subtle
        .importKey('raw', keyCopyForCryptoKey as BufferSource, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
        .then((nonExtractable) => {
          if (sealedCapsule && !sealedCapsule.usesPasswordKey && nonExtractable.extractable === false) {
            isolatedFallbackNonExtractableKey = nonExtractable;
          }
        })
        .catch(() => {})
        .finally(() => {
          zeroizeVaultBytes(keyCopyForCryptoKey);
        });
    }
    sealedCapsule = {
      salt,
      iv,
      ciphertext,
      usesPasswordKey: Boolean(cleanPw),
      sealedAtMs: payload.capturedAtMs,
    };
    return true;
  } finally {
    zeroizeVaultBytes(plaintextBytes, aesKey);
  }
}

/**
 * Authenticates, decrypts, and immediately zeroizes the RAM-only modal continuity capsule upon unlock.
 */
export function consumeSealedModalDraftAfterUnlock(
  password?: string | null
): EphemeralContinuityPayload | null {
  if (!sealedCapsule) {
    return null;
  }

  const capsule = sealedCapsule;
  if (Date.now() - capsule.sealedAtMs > EPHEMERAL_CONTINUITY_TTL_MS) {
    wipeSealedModalDraftCapsule();
    return null;
  }

  const cleanPw = typeof password === 'string' && password.length > 0 ? password : null;
  if (capsule.usesPasswordKey && !cleanPw) {
    return null;
  }

  const aesKey = capsule.usesPasswordKey
    ? derivePasswordBoundAesKey(cleanPw!, capsule.salt)
    : isolatedFallbackKeyBuffer
    ? new Uint8Array(isolatedFallbackKeyBuffer)
    : null;

  if (!aesKey) {
    wipeSealedModalDraftCapsule();
    return null;
  }

  let decryptedBytes: Uint8Array | null = null;
  let decryptedOk = false;
  try {
    const aad = new TextEncoder().encode(DOMAIN_TAG);
    const cipher = gcm(aesKey, capsule.iv, aad);
    decryptedBytes = cipher.decrypt(capsule.ciphertext);
    const jsonStr = new TextDecoder().decode(decryptedBytes);
    const parsed = JSON.parse(jsonStr) as EphemeralContinuityPayload;
    if (
      parsed &&
      parsed.componentDrafts &&
      typeof parsed.componentDrafts === 'object' &&
      Object.keys(parsed.componentDrafts).length > 0
    ) {
      pendingHydratedDrafts = { ...parsed.componentDrafts };
      for (const listener of Array.from(pendingDraftListeners)) {
        try {
          listener();
        } catch {
          // Ignore individual listener errors during unlock hydration
        }
      }
    } else {
      pendingHydratedDrafts = null;
    }
    decryptedOk = true;
    return parsed;
  } catch {
    pendingHydratedDrafts = null;
    return null;
  } finally {
    zeroizeVaultBytes(decryptedBytes, aesKey);
    // Dual-pass wipe ciphertext, salt, IV, and isolated fallback key from RAM immediately after authenticated consumption
    if (decryptedOk && sealedCapsule === capsule) {
      zeroizeVaultBytes(
        capsule.salt,
        capsule.iv,
        capsule.ciphertext,
        isolatedFallbackKeyBuffer
      );
      isolatedFallbackKeyBuffer = null;
      isolatedFallbackNonExtractableKey = null;
      sealedCapsule = null;
    }
  }
}

export function getEphemeralDraftVaultAuditState(): {
  hasSealedCapsule: boolean;
  hasRawFallbackKey: boolean;
  hasNonExtractableFallbackKey: boolean;
  hasPendingHydratedDrafts: boolean;
} {
  return {
    hasSealedCapsule: sealedCapsule !== null,
    hasRawFallbackKey: isolatedFallbackKeyBuffer !== null,
    hasNonExtractableFallbackKey:
      isolatedFallbackNonExtractableKey !== null &&
      isolatedFallbackNonExtractableKey.extractable === false,
    hasPendingHydratedDrafts: pendingHydratedDrafts !== null,
  };
}

/**
 * React hook for modals and inline editors to preserve draft position & typed fields across
 * instant background/unfocus auto-lock and subsequent Quick PIN / Master Password unlock.
 */
export function useEphemeralModalDraftContinuity<T>(
  draftKey: string,
  isActive: boolean,
  getDraft: () => T,
  applyDraft: (draft: T) => void,
  options?: { restoreWhenInactive?: boolean }
): void {
  const getDraftRef = useRef(getDraft);
  getDraftRef.current = getDraft;

  const applyDraftRef = useRef(applyDraft);
  applyDraftRef.current = applyDraft;

  const restoreWhenInactive = Boolean(options?.restoreWhenInactive);

  useEffect(() => {
    if (!isActive && !restoreWhenInactive) return;

    const tryConsume = () => {
      const restored = consumePendingComponentDraft<T>(draftKey);
      if (restored !== null && restored !== undefined) {
        // Schedule microtask after modal's initial open effect so restored user edits win cleanly
        queueMicrotask(() => {
          applyDraftRef.current(restored);
        });
      }
    };

    tryConsume();
    pendingDraftListeners.add(tryConsume);
    const unregisterSource = isActive
      ? registerEphemeralDraftSource(draftKey, () => getDraftRef.current())
      : null;

    return () => {
      pendingDraftListeners.delete(tryConsume);
      if (unregisterSource) unregisterSource();
    };
  }, [draftKey, isActive, restoreWhenInactive]);
}
