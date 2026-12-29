import {
  bytesToBase64,
  base64ToBytes,
  utf8ToBytes,
  bytesToUtf8,
  randomBytes,
  concatBytes,
  loadVaultSecurityConfig,
  purgePlaintextFromLocalDisk,
  getUnlockedVaultSession,
  setUnlockedVaultSession,
  aes256GcmEncrypt,
  aes256GcmDecrypt,
  zeroizeVaultBytes,
  zeroizeSessionKeyCustody,
  getAuthBackoffStatus,
  recordAuthFailure,
  resetAuthBackoff,
  LEGACY_PLAINTEXT_STORAGE_KEY,
  LOCAL_ENCRYPTED_VAULT_STORAGE_KEY,
} from './quantumCrypto.ts';
import { sha512 } from '@noble/hashes/sha2.js';
import { hkdf } from '@noble/hashes/hkdf.js';
import { sha3_512 as legacySha3_512 } from '@noble/hashes/sha3.js';
import type { ApothecaryState } from '../types.ts';
import { parseStateFromJson } from './apothecaryStore.ts';
import {
  isWindowBlurPrivacyVeilSuppressed,
  clearDomTextSelection,
  revokeAllEphemeralBlobUrls,
  wipeClipboardOnVaultLock,
} from './platform.ts';
import {
  wipeSealedModalDraftCapsule,
  hasSealedModalDraftCapsule,
} from './ephemeralModalDraftVault.ts';

export const BIOMETRIC_LEASE_STORAGE_KEY = 'rh_biometric_quick_unlock_lease_v3';
export const BIOMETRIC_DEVICE_SECRET_KEY = 'rh_biometric_device_wrap_secret_v3';
export const QUICK_PIN_FAILED_ATTEMPTS_KEY = 'rh_quick_pin_failed_attempts_v1';
export const DYNAMIC_TIMEOUT_PREF_KEY = 'rh_dynamic_pin_timeout_hours_v1';
export const REMEMBERED_QUICK_PIN_PROFILE_KEY = 'rh_remembered_quick_pin_profile_v1';
export const REMEMBERED_QUICK_PIN_SECRET_KEY = 'rh_remembered_quick_pin_wrap_secret_v1';
export const MAX_QUICK_PIN_ATTEMPTS = 3;
export const MAX_BIOMETRIC_LEASE_HOURS = 168; // Strict 7-day maximum (7 * 24 = 168 hours)
export const MIN_BIOMETRIC_LEASE_HOURS = 5 / 60; // 5-minute minimum dynamic timeout
export const DEFAULT_BIOMETRIC_LEASE_HOURS = 24; // 24-hour default
export const VAULT_LOCK_BROADCAST_CHANNEL = 'rh_vault_lock_channel_v3';

export type DynamicTimeoutPresetId = '5m' | '15m' | '1h' | '6h' | '24h' | '7d';

export interface DynamicTimeoutPreset {
  id: DynamicTimeoutPresetId;
  label: string;
  shortLabel: string;
  durationMinutes: number;
  durationHours: number;
}

export const DYNAMIC_TIMEOUT_PRESETS: readonly DynamicTimeoutPreset[] = [
  {
    id: '5m',
    label: '5 Minutes',
    shortLabel: '5m',
    durationMinutes: 5,
    durationHours: 5 / 60,
  },
  {
    id: '15m',
    label: '15 Minutes',
    shortLabel: '15m',
    durationMinutes: 15,
    durationHours: 15 / 60,
  },
  {
    id: '1h',
    label: '1 Hour',
    shortLabel: '1h',
    durationMinutes: 60,
    durationHours: 1,
  },
  {
    id: '6h',
    label: '6 Hours',
    shortLabel: '6h',
    durationMinutes: 360,
    durationHours: 6,
  },
  {
    id: '24h',
    label: '24 Hours',
    shortLabel: '24h',
    durationMinutes: 1440,
    durationHours: 24,
  },
  {
    id: '7d',
    label: '7 Days Max',
    shortLabel: '7d',
    durationMinutes: 10080,
    durationHours: 168,
  },
] as const;

export function loadPreferredDynamicTimeoutHours(): number {
  if (typeof window === 'undefined' || !window.localStorage) {
    return DEFAULT_BIOMETRIC_LEASE_HOURS;
  }
  try {
    const raw = Number(window.localStorage.getItem(DYNAMIC_TIMEOUT_PREF_KEY));
    if (Number.isFinite(raw) && raw > 0) {
      return clampBiometricLeaseHours(raw);
    }
  } catch {
    // ignore
  }
  return DEFAULT_BIOMETRIC_LEASE_HOURS;
}

export function savePreferredDynamicTimeoutHours(hours: number): number {
  const clamped = clampBiometricLeaseHours(hours);
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(DYNAMIC_TIMEOUT_PREF_KEY, String(clamped));
    } catch {
      // ignore
    }
  }
  return clamped;
}

export interface BiometricQuickUnlockLease {
  version: 3;
  hashAlgorithm?: 'SHA-512' | 'SHA3-512';
  credentialIdBase64: string;
  platformLabel: string; // e.g. '4-Digit Quick PIN' or 'Quick Lock Session'
  issuedAt: string;
  expiresAt: string;
  leaseDurationHours: number;
  leaseDurationMinutes?: number;
  masterPasswordVerified: true;
  hasQuickPin?: boolean;
  quickPinSaltBase64?: string;
  quickPinVerifierBase64?: string;
  wrappedStateIv: string; // 12-byte AES-256-GCM IV
  wrappedStateCiphertext: string; // AES-256-GCM encrypted ApothecaryState bound to Quick-PIN / Session Lease Key
  wrappedMasterPasswordIv?: string; // 12-byte AES-256-GCM IV for wrapped Master Password
  wrappedMasterPasswordCiphertext?: string; // AES-256-GCM encrypted Master Password bound to Quick-PIN / Session Lease Key
  leaseCommitmentHmac: string; // FIPS 180-4 SHA-512 integrity commitment over lease metadata + ciphertext
}

export interface RememberedQuickPinProfile {
  version: 1;
  hashAlgorithm?: 'SHA-512' | 'SHA3-512';
  credentialIdBase64: string;
  quickPinSaltBase64: string;
  quickPinVerifierBase64: string;
  wrappedVerifierIvBase64: string;
  wrappedVerifierCiphertextBase64: string;
  updatedAt: string;
}

export interface SecurityAuditReport {
  plaintextOnDiskPurged: boolean;
  encryptedEnvelopePresent: boolean;
  ramZeroizedOnCloseArmed: boolean;
  biometricLeaseValid: boolean;
  biometricLeaseRemainingMs: number;
  biometricLeaseExpiresAt: string | null;
  biometricPlatformLabel: string | null;
  hasQuickPin: boolean;
  hasRememberedQuickPin: boolean;
  requiresMasterPassword: boolean;
  uiPreferencesLeakFree?: boolean;
}

const ephemeralStagingBufferScrubbers = new Set<() => void>();

/**
 * Registers an ephemeral UI/RAM staging buffer scrubber (such as Batch Merger textareas,
 * Vault Manager clipboard/paste inputs, or Master Password re-auth modals) so all sensitive
 * transient UI buffers are deterministically zeroized on lock, Alt+L, timeout, or window close.
 */
export function registerEphemeralStagingBufferScrubber(
  scrubber: () => void
): () => void {
  if (typeof scrubber === 'function') {
    ephemeralStagingBufferScrubbers.add(scrubber);
  }
  return () => {
    ephemeralStagingBufferScrubbers.delete(scrubber);
  };
}

export function runAllEphemeralStagingBufferScrubbers(): void {
  for (const scrubber of Array.from(ephemeralStagingBufferScrubbers)) {
    try {
      scrubber();
    } catch {
      // Never allow an individual UI unmount scrubber error to block remaining zeroizations
    }
  }
}

/**
 * Constant-time byte array comparison to prevent timing side-channel leaks
 * during 4-Digit Quick PIN verifier and SHA3-512 lease HMAC verification.
 */
export function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

/**
 * Deterministically dual-pass overwrites transient cryptographic buffers in heap memory
 * (CSPRNG random fill followed by 0x00 overwrite).
 */
export function zeroizeBytes(
  ...buffers: Array<Uint8Array | undefined | null>
): void {
  zeroizeVaultBytes(...buffers);
}

export const MIN_QUICK_PIN_LENGTH = 4;
export const MAX_QUICK_PIN_LENGTH = 16;

/**
 * Validates that a Quick PIN is a 4-to-16-digit numeric code.
 */
export function isValidQuickPin(pin?: string | null): boolean {
  return typeof pin === 'string' && /^\d{4,16}$/.test(pin.trim());
}

/**
 * Clamps any requested lease hours to [1/60 (1 min), 168 (7 days)].
 * Preserves fractional hours for sub-hour dynamic timeout presets (e.g. 5m, 15m)
 * while rounding >= 1 hour values cleanly.
 */
export function clampBiometricLeaseHours(hours?: number): number {
  const numeric = Number(hours);
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return DEFAULT_BIOMETRIC_LEASE_HOURS;
  }
  if (numeric < 1) {
    return Math.max(1 / 60, Number(numeric.toFixed(4)));
  }
  return Math.min(MAX_BIOMETRIC_LEASE_HOURS, Math.max(1, Math.round(numeric)));
}

/**
 * Returns or initializes the local device wrapping secret stored separately from the lease.
 * Revoking the lease immediately destroys this wrapping secret so any captured lease ciphertext is permanently undecryptable.
 */
let memoryBiometricLease: BiometricQuickUnlockLease | null = null;
let memoryBiometricWrapSecret: Uint8Array | null = null;
let inMemoryRememberedPinProfile: RememberedQuickPinProfile | null = null;
let inMemoryRememberedPinWrapSecret: Uint8Array | null = null;
let memoryRememberedPinProfile: RememberedQuickPinProfile | null = null;
let memoryRememberedWrapSecret: Uint8Array | null = null;
let memoryQuickPinFailedAttempts = 0;

if (typeof globalThis !== 'undefined') {
  (globalThis as any).inMemoryRememberedPinProfile = null;
  (globalThis as any).inMemoryRememberedPinWrapSecret = null;
}

function persistEncryptedQuickPinLeaseToStorage(
  lease: BiometricQuickUnlockLease
): void {
  if (typeof window === 'undefined') return;
  const serialized = JSON.stringify(lease);
  try {
    window.sessionStorage?.setItem(BIOMETRIC_LEASE_STORAGE_KEY, serialized);
  } catch {}
  try {
    window.localStorage?.setItem(BIOMETRIC_LEASE_STORAGE_KEY, serialized);
  } catch {}
}

function getOrCreateBiometricWrapSecret(forceRotate = false): Uint8Array {
  if (!forceRotate && memoryBiometricWrapSecret && memoryBiometricWrapSecret.length === 32) {
    return new Uint8Array(memoryBiometricWrapSecret);
  }
  if (!forceRotate && typeof window !== 'undefined') {
    try {
      const storedB64 =
        window.sessionStorage?.getItem(BIOMETRIC_DEVICE_SECRET_KEY) ||
        window.localStorage?.getItem(BIOMETRIC_DEVICE_SECRET_KEY);
      if (storedB64) {
        const decoded = base64ToBytes(storedB64);
        if (decoded.length === 32) {
          memoryBiometricWrapSecret = new Uint8Array(decoded);
          return new Uint8Array(decoded);
        }
      }
    } catch {}
  }
  const fresh = randomBytes(32);
  memoryBiometricWrapSecret = new Uint8Array(fresh);
  if (typeof window !== 'undefined') {
    const encoded = bytesToBase64(fresh);
    try {
      window.sessionStorage?.setItem(BIOMETRIC_DEVICE_SECRET_KEY, encoded);
    } catch {}
    try {
      window.localStorage?.setItem(BIOMETRIC_DEVICE_SECRET_KEY, encoded);
    } catch {}
  }
  return fresh;
}

function deriveQuickPinVerifierBytes(
  pin: string,
  pinSalt: Uint8Array,
  credentialIdBase64: string,
  useLegacySha3 = false
): Uint8Array {
  if (useLegacySha3) {
    let digest = legacySha3_512(
      concatBytes(
        utf8ToBytes('RH_QUICK_PIN_VERIFIER_V3:'),
        pinSalt,
        utf8ToBytes(`${pin.trim()}|${credentialIdBase64}`)
      )
    );
    for (let i = 0; i < 2048; i++) {
      digest = legacySha3_512(concatBytes(digest, pinSalt));
    }
    return digest.slice(0, 32);
  }
  let digest = sha512(
    concatBytes(
      utf8ToBytes('RH_QUICK_PIN_VERIFIER_V4_SHA512:'),
      pinSalt,
      utf8ToBytes(`${pin.trim()}|${credentialIdBase64}`)
    )
  );
  // Multi-round FIPS 180-4 SHA-512 stretching for brute-force resistance
  for (let i = 0; i < 2048; i++) {
    digest = sha512(concatBytes(digest, pinSalt));
  }
  return digest.slice(0, 32);
}

function deriveBiometricAesKeyBytes(
  wrapSecret: Uint8Array,
  credentialIdBase64: string,
  issuedAt: string,
  expiresAt: string,
  quickPinVerifierBytes?: Uint8Array,
  useLegacySha3 = false
): Uint8Array {
  if (useLegacySha3) {
    return legacySha3_512(
      concatBytes(
        utf8ToBytes('RH_BIOMETRIC_QUICK_UNLOCK_V3:'),
        wrapSecret,
        quickPinVerifierBytes || new Uint8Array(0),
        utf8ToBytes(`${credentialIdBase64}|${issuedAt}|${expiresAt}`)
      )
    ).slice(0, 32);
  }
  const ikm = concatBytes(wrapSecret, quickPinVerifierBytes || new Uint8Array(0));
  try {
    return hkdf(
      sha512,
      ikm,
      utf8ToBytes(credentialIdBase64),
      utf8ToBytes(`v3|AES-256-GCM|HKDF-SHA-512|RH_BIOMETRIC_QUICK_UNLOCK_V4|${issuedAt}|${expiresAt}`),
      32
    );
  } finally {
    zeroizeBytes(ikm);
  }
}

function computeQuickPinAttemptsTag(count: number, useLegacySha3 = false): string {
  const secret = getOrCreateBiometricWrapSecret(false);
  const input = concatBytes(
    utf8ToBytes(useLegacySha3 ? 'RH_QUICK_PIN_ATTEMPT_TAG_V3:' : 'RH_QUICK_PIN_ATTEMPT_TAG_V4_SHA512:'),
    secret,
    utf8ToBytes(String(count))
  );
  try {
    const digest = useLegacySha3 ? legacySha3_512(input) : sha512(input);
    const b64 = bytesToBase64(digest.subarray(0, 16));
    zeroizeBytes(digest);
    return b64;
  } finally {
    zeroizeBytes(secret, input);
  }
}

function loadPersistedQuickPinFailedAttempts(): number {
  if (typeof window === 'undefined') {
    return Number.isFinite(memoryQuickPinFailedAttempts) && memoryQuickPinFailedAttempts > 0
      ? memoryQuickPinFailedAttempts
      : 0;
  }
  try {
    const raw =
      window.localStorage?.getItem(QUICK_PIN_FAILED_ATTEMPTS_KEY) ||
      window.sessionStorage?.getItem(QUICK_PIN_FAILED_ATTEMPTS_KEY);
    if (!raw) {
      return Number.isFinite(memoryQuickPinFailedAttempts) && memoryQuickPinFailedAttempts > 0
        ? memoryQuickPinFailedAttempts
        : 0;
    }
    const parsed = JSON.parse(raw);
    const count = typeof parsed?.count === 'number' ? parsed.count : NaN;
    const tag = typeof parsed?.tag === 'string' ? parsed.tag : '';
    if (!Number.isInteger(count) || count < 0 || count > MAX_QUICK_PIN_ATTEMPTS || !tag) {
      return MAX_QUICK_PIN_ATTEMPTS;
    }
    const expectedTag = computeQuickPinAttemptsTag(count, false);
    const tagBytes = utf8ToBytes(tag);
    const expectedBytes = utf8ToBytes(expectedTag);
    let valid = constantTimeEqual(tagBytes, expectedBytes);
    if (!valid) {
      const legacyTagBytes = utf8ToBytes(computeQuickPinAttemptsTag(count, true));
      valid = constantTimeEqual(tagBytes, legacyTagBytes);
      zeroizeBytes(legacyTagBytes);
    }
    zeroizeBytes(tagBytes, expectedBytes);
    if (!valid) {
      return MAX_QUICK_PIN_ATTEMPTS;
    }
    const resolved = Math.max(memoryQuickPinFailedAttempts, count);
    memoryQuickPinFailedAttempts = resolved;
    return resolved;
  } catch {
    return MAX_QUICK_PIN_ATTEMPTS;
  }
}

function savePersistedQuickPinFailedAttempts(count: number): void {
  memoryQuickPinFailedAttempts = count;
  if (typeof window === 'undefined') return;
  if (count <= 0) {
    try {
      window.localStorage?.removeItem(QUICK_PIN_FAILED_ATTEMPTS_KEY);
    } catch {}
    try {
      window.sessionStorage?.removeItem(QUICK_PIN_FAILED_ATTEMPTS_KEY);
    } catch {}
    return;
  }
  const payload = JSON.stringify({
    count,
    tag: computeQuickPinAttemptsTag(count),
  });
  try {
    window.localStorage?.setItem(QUICK_PIN_FAILED_ATTEMPTS_KEY, payload);
  } catch {}
  try {
    window.sessionStorage?.setItem(QUICK_PIN_FAILED_ATTEMPTS_KEY, payload);
  } catch {}
}

export function getQuickPinAttemptsRemaining(): number {
  const failed = loadPersistedQuickPinFailedAttempts();
  if (!Number.isFinite(failed) || failed < 0) {
    return MAX_QUICK_PIN_ATTEMPTS;
  }
  const remaining = Math.max(0, MAX_QUICK_PIN_ATTEMPTS - failed);
  if (remaining <= 0 && (memoryBiometricLease || (typeof window !== 'undefined' && window.localStorage?.getItem(BIOMETRIC_LEASE_STORAGE_KEY)))) {
    revokeBiometricQuickUnlockOnly();
  }
  return remaining;
}

function recordQuickPinFailure(): number {
  const currentFailed = loadPersistedQuickPinFailedAttempts();
  const nextFailed = currentFailed + 1;
  savePersistedQuickPinFailedAttempts(nextFailed);
  const remaining = Math.max(0, MAX_QUICK_PIN_ATTEMPTS - nextFailed);
  if (remaining <= 0) {
    revokeBiometricQuickUnlockOnly();
  }
  return remaining;
}

function resetQuickPinFailures(): void {
  savePersistedQuickPinFailedAttempts(0);
}

export function hasConfiguredQuickPin(nowMs: number = Date.now()): boolean {
  const lease = getValidBiometricQuickUnlockLease(nowMs);
  return Boolean(lease && lease.hasQuickPin && lease.quickPinSaltBase64);
}

function getOrCreateRememberedPinWrapSecret(): Uint8Array {
  const existing = inMemoryRememberedPinWrapSecret || memoryRememberedWrapSecret;
  if (existing && existing.length === 32) {
    return new Uint8Array(existing);
  }
  if (typeof window !== 'undefined') {
    try {
      const storedB64 =
        window.sessionStorage?.getItem(REMEMBERED_QUICK_PIN_SECRET_KEY) ||
        window.localStorage?.getItem(REMEMBERED_QUICK_PIN_SECRET_KEY);
      if (storedB64) {
        const decoded = base64ToBytes(storedB64);
        if (decoded.length === 32) {
          const copy = new Uint8Array(decoded);
          inMemoryRememberedPinWrapSecret = copy;
          memoryRememberedWrapSecret = copy;
          if (typeof globalThis !== 'undefined') {
            (globalThis as any).inMemoryRememberedPinWrapSecret = copy;
          }
          return new Uint8Array(decoded);
        }
      }
    } catch {}
  }
  const fresh = randomBytes(32);
  const copy = new Uint8Array(fresh);
  inMemoryRememberedPinWrapSecret = copy;
  memoryRememberedWrapSecret = copy;
  if (typeof globalThis !== 'undefined') {
    (globalThis as any).inMemoryRememberedPinWrapSecret = copy;
  }
  if (typeof window !== 'undefined') {
    const encoded = bytesToBase64(fresh);
    try {
      window.sessionStorage?.setItem(REMEMBERED_QUICK_PIN_SECRET_KEY, encoded);
    } catch {}
    try {
      window.localStorage?.setItem(REMEMBERED_QUICK_PIN_SECRET_KEY, encoded);
    } catch {}
  }
  return fresh;
}

function deriveRememberedPinWrapAesKey(
  wrapSecret: Uint8Array,
  credentialIdBase64: string,
  quickPinSaltBase64: string,
  useLegacySha3 = false
): Uint8Array {
  if (useLegacySha3) {
    return legacySha3_512(
      concatBytes(
        utf8ToBytes('RH_REMEMBERED_PIN_WRAP_V1:'),
        wrapSecret,
        utf8ToBytes(`${credentialIdBase64}|${quickPinSaltBase64}`)
      )
    ).slice(0, 32);
  }
  return hkdf(
    sha512,
    wrapSecret,
    utf8ToBytes(quickPinSaltBase64),
    utf8ToBytes(`v3|AES-256-GCM|HKDF-SHA-512|RH_REMEMBERED_PIN_WRAP_V2|${credentialIdBase64}`),
    32
  );
}

export function loadRememberedQuickPinProfile(): RememberedQuickPinProfile | null {
  if (inMemoryRememberedPinProfile || memoryRememberedPinProfile) {
    return inMemoryRememberedPinProfile || memoryRememberedPinProfile;
  }
  if (typeof window !== 'undefined') {
    try {
      const raw =
        window.sessionStorage?.getItem(REMEMBERED_QUICK_PIN_PROFILE_KEY) ||
        window.localStorage?.getItem(REMEMBERED_QUICK_PIN_PROFILE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as RememberedQuickPinProfile;
        if (
          parsed &&
          parsed.version === 1 &&
          typeof parsed.credentialIdBase64 === 'string' &&
          typeof parsed.quickPinSaltBase64 === 'string' &&
          typeof parsed.wrappedVerifierIvBase64 === 'string' &&
          typeof parsed.wrappedVerifierCiphertextBase64 === 'string'
        ) {
          return parsed;
        }
      }
    } catch {}
  }
  return null;
}

export function hasRememberedQuickPin(): boolean {
  if (hasConfiguredQuickPin()) return true;
  return Boolean(loadRememberedQuickPinProfile());
}

export function clearRememberedQuickPin(): void {
  inMemoryRememberedPinProfile = null;
  memoryRememberedPinProfile = null;
  if (inMemoryRememberedPinWrapSecret || memoryRememberedWrapSecret) {
    zeroizeBytes(inMemoryRememberedPinWrapSecret, memoryRememberedWrapSecret);
    inMemoryRememberedPinWrapSecret = null;
    memoryRememberedWrapSecret = null;
  }
  if (typeof globalThis !== 'undefined') {
    (globalThis as any).inMemoryRememberedPinProfile = null;
    (globalThis as any).inMemoryRememberedPinWrapSecret = null;
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage?.removeItem(REMEMBERED_QUICK_PIN_PROFILE_KEY);
      window.localStorage?.removeItem(REMEMBERED_QUICK_PIN_SECRET_KEY);
      window.sessionStorage?.removeItem(REMEMBERED_QUICK_PIN_PROFILE_KEY);
      window.sessionStorage?.removeItem(REMEMBERED_QUICK_PIN_SECRET_KEY);
      if ((window as any).__ACTIVE_QUICK_PIN_VERIFIER__) {
        zeroizeBytes((window as any).__ACTIVE_QUICK_PIN_VERIFIER__);
        (window as any).__ACTIVE_QUICK_PIN_VERIFIER__ = null;
      }
    } catch {
      // ignore
    }
  }
}

export async function saveRememberedQuickPinProfile(params: {
  credentialIdBase64: string;
  pinSalt: Uint8Array;
  pinVerifierBytes: Uint8Array;
}): Promise<void> {
  if (typeof window === 'undefined' || !window.localStorage) return;
  let wrapSecret: Uint8Array | undefined;
  let aesKey: Uint8Array | undefined;
  try {
    const quickPinSaltBase64 = bytesToBase64(params.pinSalt);
    const quickPinVerifierBase64 = bytesToBase64(
      sha512(params.pinVerifierBytes).slice(0, 32)
    );
    wrapSecret = getOrCreateRememberedPinWrapSecret();
    aesKey = deriveRememberedPinWrapAesKey(
      wrapSecret,
      params.credentialIdBase64,
      quickPinSaltBase64,
      false
    );
    const iv = randomBytes(12);
    const aad = utf8ToBytes(
      `v3|AES-256-GCM|HKDF-SHA-512|RH_REMEMBERED_PIN_AAD_V2|${params.credentialIdBase64}|${quickPinSaltBase64}`
    );
    const ciphertext = await aes256GcmEncrypt(
      aesKey,
      iv,
      params.pinVerifierBytes,
      aad
    );
    const profile: RememberedQuickPinProfile = {
      version: 1,
      hashAlgorithm: 'SHA-512',
      credentialIdBase64: params.credentialIdBase64,
      quickPinSaltBase64,
      quickPinVerifierBase64,
      wrappedVerifierIvBase64: bytesToBase64(iv),
      wrappedVerifierCiphertextBase64: bytesToBase64(ciphertext),
      updatedAt: new Date().toISOString(),
    };
    inMemoryRememberedPinProfile = profile;
    memoryRememberedPinProfile = profile;
    if (typeof globalThis !== 'undefined') {
      (globalThis as any).inMemoryRememberedPinProfile = profile;
    }
    const serializedProfile = JSON.stringify(profile);
    try {
      window.sessionStorage?.setItem(
        REMEMBERED_QUICK_PIN_PROFILE_KEY,
        serializedProfile
      );
    } catch {}
    try {
      window.localStorage?.setItem(
        REMEMBERED_QUICK_PIN_PROFILE_KEY,
        serializedProfile
      );
    } catch {}
  } catch {
    // ignore storage errors
  } finally {
    zeroizeBytes(wrapSecret, aesKey);
  }
}

async function unwrapRememberedPinVerifier(): Promise<{
  credentialIdBase64: string;
  pinSalt: Uint8Array;
  pinVerifierBytes: Uint8Array;
  quickPinVerifierBase64: string;
} | null> {
  const profile = loadRememberedQuickPinProfile();
  if (!profile) return null;
  let wrapSecret: Uint8Array | undefined;
  let aesKey: Uint8Array | undefined;
  try {
    wrapSecret = getOrCreateRememberedPinWrapSecret();
    const useLegacy = profile.hashAlgorithm !== 'SHA-512';
    aesKey = deriveRememberedPinWrapAesKey(
      wrapSecret,
      profile.credentialIdBase64,
      profile.quickPinSaltBase64,
      useLegacy
    );
    const iv = base64ToBytes(profile.wrappedVerifierIvBase64);
    const ciphertext = base64ToBytes(profile.wrappedVerifierCiphertextBase64);
    const aad = utf8ToBytes(
      useLegacy
        ? `RH_REMEMBERED_PIN_AAD_V1|${profile.credentialIdBase64}|${profile.quickPinSaltBase64}`
        : `v3|AES-256-GCM|HKDF-SHA-512|RH_REMEMBERED_PIN_AAD_V2|${profile.credentialIdBase64}|${profile.quickPinSaltBase64}`
    );
    const decryptedVerifier = await aes256GcmDecrypt(
      aesKey,
      iv,
      ciphertext,
      aad
    );
    if (decryptedVerifier.length !== 32) return null;
    return {
      credentialIdBase64: profile.credentialIdBase64,
      pinSalt: base64ToBytes(profile.quickPinSaltBase64),
      pinVerifierBytes: decryptedVerifier,
      quickPinVerifierBase64: profile.quickPinVerifierBase64,
    };
  } catch {
    return null;
  } finally {
    zeroizeBytes(wrapSecret, aesKey);
  }
}

/**
 * Deterministic platform session verification (non-functional OS biometric prompts removed).
 */
export async function performPlatformBiometricChallenge(
  existingCredentialIdBase64?: string
): Promise<{ verified: boolean; credentialIdBase64: string; platformLabel: string }> {
  return {
    verified: true,
    credentialIdBase64:
      existingCredentialIdBase64 || bytesToBase64(randomBytes(24)),
    platformLabel: 'Quick PIN',
  };
}

/**
 * Arms or refreshes the Quick PIN Lease after Master Password authentication.
 * Passwordless "Smart Lock" sessions are permanently eradicated: a quick-unlock lease
 * is ONLY created when a valid Quick PIN (4–16 digits) is provided or recovered from the
 * device's encrypted RememberedQuickPinProfile. If no Quick PIN is configured,
 * any lock or background event requires the Master Password.
 */
export async function armBiometricQuickUnlockAfterFullAuth(
  state: ApothecaryState,
  options: {
    passwordVerified: boolean;
    masterPassword?: string;
    leaseDurationHours?: number;
    leaseDurationMinutes?: number;
    skipBiometricPrompt?: boolean;
    quickPin?: string;
    clearRememberedPin?: boolean;
  }
): Promise<BiometricQuickUnlockLease | null> {
  if (!options.passwordVerified) {
    throw new Error(
      'Quick PIN lease can only be armed after Master Password authentication.'
    );
  }

  const trimmedPin = options.quickPin?.trim() || '';
  if (trimmedPin && !isValidQuickPin(trimmedPin)) {
    throw new Error('Quick PIN must be 4 to 16 numeric digits (0–9).');
  }

  const requestedHours =
    typeof options.leaseDurationMinutes === 'number' &&
    options.leaseDurationMinutes > 0
      ? options.leaseDurationMinutes / 60
      : options.leaseDurationHours ?? loadPreferredDynamicTimeoutHours();

  const clampedHours = clampBiometricLeaseHours(requestedHours);
  savePreferredDynamicTimeoutHours(clampedHours);

  if (options.clearRememberedPin) {
    clearRememberedQuickPin();
    revokeBiometricQuickUnlockOnly();
    showPersistentVaultLockNotification(null, 'unlocked').catch(() => {});
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('rh-quick-pin-lease-updated', { detail: { lease: null } })
      );
    }
    return null;
  }

  const existingLease = loadBiometricQuickUnlockLease();

  let credentialIdBase64 =
    existingLease?.credentialIdBase64 || bytesToBase64(randomBytes(24));
  let hasPin = isValidQuickPin(trimmedPin);
  let pinSalt: Uint8Array | undefined;
  let pinVerifierBytes: Uint8Array | undefined;

  if (hasPin) {
    pinSalt = randomBytes(16);
    pinVerifierBytes = deriveQuickPinVerifierBytes(
      trimmedPin,
      pinSalt,
      credentialIdBase64
    );
    await saveRememberedQuickPinProfile({
      credentialIdBase64,
      pinSalt,
      pinVerifierBytes,
    });
  } else {
    // Auto-recover remembered 4-digit Quick PIN across Master Password unlocks
    const remembered = await unwrapRememberedPinVerifier();
    if (remembered) {
      hasPin = true;
      credentialIdBase64 = remembered.credentialIdBase64;
      pinSalt = remembered.pinSalt;
      pinVerifierBytes = remembered.pinVerifierBytes;
    } else if (
      existingLease &&
      existingLease.hasQuickPin &&
      existingLease.quickPinSaltBase64 &&
      typeof window !== 'undefined' &&
      (window as any).__ACTIVE_QUICK_PIN_VERIFIER__ instanceof Uint8Array &&
      (window as any).__ACTIVE_QUICK_PIN_VERIFIER__.length === 32
    ) {
      hasPin = true;
      credentialIdBase64 = existingLease.credentialIdBase64;
      pinSalt = base64ToBytes(existingLease.quickPinSaltBase64);
      pinVerifierBytes = new Uint8Array(
        (window as any).__ACTIVE_QUICK_PIN_VERIFIER__
      );
    }
  }

  // STRICT PIN-ONLY ENFORCEMENT: Never create a passwordless Smart Lock lease.
  if (!hasPin || !pinSalt || !pinVerifierBytes) {
    revokeBiometricQuickUnlockOnly();
    showPersistentVaultLockNotification(null, 'unlocked').catch(() => {});
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('rh-quick-pin-lease-updated', { detail: { lease: null } })
      );
    }
    return null;
  }

  const nowMs = Date.now();
  const maxAllowedMs = MAX_BIOMETRIC_LEASE_HOURS * 3600 * 1000;
  const requestedMs = Math.min(Math.round(clampedHours * 3600 * 1000), maxAllowedMs);

  const issuedAt = new Date(nowMs).toISOString();
  const expiresAt = new Date(nowMs + requestedMs).toISOString();

  let wrapSecret: Uint8Array | undefined;
  let aesKeyBytes: Uint8Array | undefined;
  let plaintextBytes: Uint8Array | undefined;
  let pwPlaintextBytes: Uint8Array | undefined;

  try {
    wrapSecret = getOrCreateBiometricWrapSecret(false);
    aesKeyBytes = deriveBiometricAesKeyBytes(
      wrapSecret,
      credentialIdBase64,
      issuedAt,
      expiresAt,
      pinVerifierBytes
    );

    const iv = randomBytes(12);
    const aad = utf8ToBytes(
      `RH_BIO_LEASE_V3|${credentialIdBase64}|${issuedAt}|${expiresAt}`
    );
    plaintextBytes = utf8ToBytes(JSON.stringify(state));

    const ciphertextBytes = await aes256GcmEncrypt(
      aesKeyBytes,
      iv,
      plaintextBytes,
      aad
    );

    // Also wrap the verified Master Password inside the lease so 4-Digit Quick PIN unlocks restore the full encryption session
    const sessionPassword = (
      options.masterPassword ||
      getUnlockedVaultSession()?.password ||
      ''
    ).trim();
    let wrappedMasterPasswordIv: string | undefined =
      existingLease?.wrappedMasterPasswordIv;
    let wrappedMasterPasswordCiphertext: string | undefined =
      existingLease?.wrappedMasterPasswordCiphertext;

    if (sessionPassword) {
      const pwIv = randomBytes(12);
      const pwAad = utf8ToBytes(
        `RH_BIO_LEASE_PW_V3|${credentialIdBase64}|${issuedAt}|${expiresAt}`
      );
      pwPlaintextBytes = utf8ToBytes(sessionPassword);
      const pwCipherBytes = await aes256GcmEncrypt(
        aesKeyBytes,
        pwIv,
        pwPlaintextBytes,
        pwAad
      );
      wrappedMasterPasswordIv = bytesToBase64(pwIv);
      wrappedMasterPasswordCiphertext = bytesToBase64(pwCipherBytes);
    }

    const commitment = sha512(
      concatBytes(
        utf8ToBytes('RH_BIO_COMMITMENT_V4_SHA512:'),
        aad,
        iv,
        ciphertextBytes
      )
    );

    const lease: BiometricQuickUnlockLease = {
      version: 3,
      hashAlgorithm: 'SHA-512',
      credentialIdBase64,
      platformLabel: 'Quick PIN',
      issuedAt,
      expiresAt,
      leaseDurationHours: clampedHours,
      leaseDurationMinutes: Math.max(1, Math.round(clampedHours * 60)),
      masterPasswordVerified: true,
      hasQuickPin: true,
      quickPinSaltBase64: bytesToBase64(pinSalt),
      quickPinVerifierBase64: bytesToBase64(
        sha512(pinVerifierBytes).slice(0, 32)
      ),
      wrappedStateIv: bytesToBase64(iv),
      wrappedStateCiphertext: bytesToBase64(ciphertextBytes),
      wrappedMasterPasswordIv,
      wrappedMasterPasswordCiphertext,
      leaseCommitmentHmac: bytesToBase64(commitment),
    };

    memoryBiometricLease = lease;
    persistEncryptedQuickPinLeaseToStorage(lease);
    resetQuickPinFailures();
    purgePlaintextFromLocalDisk();
    recordVaultUnlockGraceWindow(nowMs);

    if (typeof window !== 'undefined') {
      (window as any).__ACTIVE_QUICK_PIN_VERIFIER__ = new Uint8Array(
        pinVerifierBytes
      );
      window.dispatchEvent(
        new CustomEvent('rh-quick-pin-lease-updated', { detail: { lease } })
      );
    }

    showPersistentVaultLockNotification(lease, 'unlocked').catch(() => {});
    return lease;
  } finally {
    zeroizeBytes(
      wrapSecret,
      aesKeyBytes,
      plaintextBytes,
      pwPlaintextBytes,
      pinVerifierBytes
    );
  }
}

/**
 * Configures, updates, or clears the 4-Digit Quick PIN and Dynamic Timeout preset
 * directly from the Settings Security panel while the vault is unlocked.
 */
export async function configureOrUpdateQuickPinInSettings(
  state: ApothecaryState,
  options: {
    quickPin?: string;
    leaseDurationHours?: number;
    clearPin?: boolean;
  }
): Promise<BiometricQuickUnlockLease | null> {
  const activeSession = getUnlockedVaultSession();
  const trimmedPin = options.quickPin?.trim() || '';
  if (!options.clearPin && trimmedPin && !isValidQuickPin(trimmedPin)) {
    throw new Error('Quick PIN must be 4 to 16 numeric digits (0–9).');
  }

  return armBiometricQuickUnlockAfterFullAuth(state, {
    passwordVerified: true,
    masterPassword: activeSession?.password,
    leaseDurationHours:
      options.leaseDurationHours ?? loadPreferredDynamicTimeoutHours(),
    quickPin: options.clearPin ? undefined : trimmedPin || undefined,
    clearRememberedPin: Boolean(options.clearPin),
  });
}

/**
 * Updates the encrypted state inside an active, non-expired 4-Digit Quick PIN lease
 * without extending its original expiration timestamp.
 */
export async function syncStateToActiveBiometricLease(
  state: ApothecaryState
): Promise<void> {
  const lease = getValidBiometricQuickUnlockLease();
  if (!lease || !lease.hasQuickPin || !lease.quickPinSaltBase64) return;

  let wrapSecret: Uint8Array | undefined;
  let aesKeyBytes: Uint8Array | undefined;
  let plaintextBytes: Uint8Array | undefined;
  let pwPlaintextBytes: Uint8Array | undefined;
  let unwrappedVerifier: Uint8Array | undefined;

  try {
    let activePinVerifier: Uint8Array | undefined =
      typeof window !== 'undefined' && (window as any).__ACTIVE_QUICK_PIN_VERIFIER__
        ? (window as any).__ACTIVE_QUICK_PIN_VERIFIER__
        : undefined;

    if (!activePinVerifier) {
      const remembered = await unwrapRememberedPinVerifier();
      if (
        remembered &&
        remembered.credentialIdBase64 === lease.credentialIdBase64
      ) {
        unwrappedVerifier = remembered.pinVerifierBytes;
        activePinVerifier = unwrappedVerifier;
        if (typeof window !== 'undefined') {
          (window as any).__ACTIVE_QUICK_PIN_VERIFIER__ = new Uint8Array(
            remembered.pinVerifierBytes
          );
        }
      } else {
        return;
      }
    }

    wrapSecret = getOrCreateBiometricWrapSecret(false);
    aesKeyBytes = deriveBiometricAesKeyBytes(
      wrapSecret,
      lease.credentialIdBase64,
      lease.issuedAt,
      lease.expiresAt,
      activePinVerifier
    );

    const iv = randomBytes(12);
    const aad = utf8ToBytes(
      `RH_BIO_LEASE_V3|${lease.credentialIdBase64}|${lease.issuedAt}|${lease.expiresAt}`
    );
    plaintextBytes = utf8ToBytes(JSON.stringify(state));

    const ciphertextBytes = await aes256GcmEncrypt(
      aesKeyBytes,
      iv,
      plaintextBytes,
      aad
    );

    const commitment = sha512(
      concatBytes(
        utf8ToBytes('RH_BIO_COMMITMENT_V4_SHA512:'),
        aad,
        iv,
        ciphertextBytes
      )
    );

    let wrappedMasterPasswordIv = lease.wrappedMasterPasswordIv;
    let wrappedMasterPasswordCiphertext = lease.wrappedMasterPasswordCiphertext;
    const activePw = getUnlockedVaultSession()?.password?.trim();
    if (activePw && (!wrappedMasterPasswordIv || !wrappedMasterPasswordCiphertext)) {
      const pwIv = randomBytes(12);
      const pwAad = utf8ToBytes(
        `RH_BIO_LEASE_PW_V3|${lease.credentialIdBase64}|${lease.issuedAt}|${lease.expiresAt}`
      );
      pwPlaintextBytes = utf8ToBytes(activePw);
      const pwCipherBytes = await aes256GcmEncrypt(
        aesKeyBytes,
        pwIv,
        pwPlaintextBytes,
        pwAad
      );
      wrappedMasterPasswordIv = bytesToBase64(pwIv);
      wrappedMasterPasswordCiphertext = bytesToBase64(pwCipherBytes);
    }

    const updatedLease: BiometricQuickUnlockLease = {
      ...lease,
      hashAlgorithm: 'SHA-512',
      hasQuickPin: true,
      platformLabel: 'Quick PIN',
      wrappedStateIv: bytesToBase64(iv),
      wrappedStateCiphertext: bytesToBase64(ciphertextBytes),
      wrappedMasterPasswordIv,
      wrappedMasterPasswordCiphertext,
      leaseCommitmentHmac: bytesToBase64(commitment),
    };

    memoryBiometricLease = updatedLease;
    persistEncryptedQuickPinLeaseToStorage(updatedLease);
    purgePlaintextFromLocalDisk();
  } catch {
    // ignore if lease was concurrently revoked
  } finally {
    zeroizeBytes(
      wrapSecret,
      aesKeyBytes,
      plaintextBytes,
      pwPlaintextBytes,
      unwrappedVerifier
    );
  }
}

export function loadBiometricQuickUnlockLease(): BiometricQuickUnlockLease | null {
  let parsed = memoryBiometricLease;
  if (!parsed && typeof window !== 'undefined') {
    try {
      const raw =
        window.sessionStorage?.getItem(BIOMETRIC_LEASE_STORAGE_KEY) ||
        window.localStorage?.getItem(BIOMETRIC_LEASE_STORAGE_KEY);
      if (raw) {
        parsed = JSON.parse(raw) as BiometricQuickUnlockLease;
        memoryBiometricLease = parsed;
      }
    } catch {}
  }
  if (!parsed) return null;
  if (
    parsed &&
    parsed.version === 3 &&
    parsed.masterPasswordVerified === true &&
    parsed.hasQuickPin === true &&
    typeof parsed.quickPinSaltBase64 === 'string' &&
    parsed.quickPinSaltBase64.length > 0 &&
    typeof parsed.quickPinVerifierBase64 === 'string' &&
    parsed.quickPinVerifierBase64.length > 0 &&
    typeof parsed.issuedAt === 'string' &&
    typeof parsed.expiresAt === 'string' &&
    typeof parsed.wrappedStateCiphertext === 'string'
  ) {
    return parsed;
  }
  memoryBiometricLease = null;
  return null;
}

/**
 * Validates that the 4-Digit Quick PIN lease exists, was issued after Master Password auth,
 * has a valid 4-Digit PIN salt & verifier commitment, has not expired, and has a total lifespan <= 7 days (168 hours).
 * If expired, passwordless, or tampered, automatically purges the lease from disk.
 */
export function getValidBiometricQuickUnlockLease(
  nowMs: number = Date.now()
): BiometricQuickUnlockLease | null {
  const lease = loadBiometricQuickUnlockLease();
  if (!lease) return null;

  const issuedMs = Date.parse(lease.issuedAt);
  const expiresMs = Date.parse(lease.expiresAt);
  const maxLifespanMs = MAX_BIOMETRIC_LEASE_HOURS * 3600 * 1000;

  if (
    !lease.hasQuickPin ||
    !lease.quickPinSaltBase64 ||
    !lease.quickPinVerifierBase64 ||
    !Number.isFinite(issuedMs) ||
    !Number.isFinite(expiresMs) ||
    expiresMs <= nowMs ||
    expiresMs - issuedMs > maxLifespanMs + 1000
  ) {
    revokeBiometricQuickUnlockOnly();
    return null;
  }

  return lease;
}

/**
 * Unlocks the encrypted vault using the 4-Digit Quick PIN
 * if and only if a valid, non-expired (<= 7 days) PIN-bound lease created by a Master Password unlock exists.
 * Passwordless unlocking is strictly prohibited.
 */
export async function unlockVaultWithBiometrics(options?: {
  skipBiometricPrompt?: boolean;
  nowMs?: number;
  quickPin?: string;
  enforceBackoff?: boolean;
}): Promise<{
  state: ApothecaryState;
  lease: BiometricQuickUnlockLease;
  masterPassword?: string;
}> {
  if (options?.enforceBackoff) {
    const backoff = getAuthBackoffStatus();
    if (backoff.locked) {
      const waitSec = Math.max(1, Math.ceil(backoff.remainingMs / 1000));
      throw new Error(`Too many attempts. Wait ${waitSec}s before trying again.`);
    }
  }

  const nowMs = options?.nowMs ?? Date.now();
  const lease = getValidBiometricQuickUnlockLease(nowMs);
  if (
    !lease ||
    !lease.hasQuickPin ||
    !lease.quickPinSaltBase64 ||
    !lease.quickPinVerifierBase64
  ) {
    revokeBiometricQuickUnlockOnly();
    throw new Error(
      'Quick PIN lease has expired or was revoked. Master Password unlock is required.'
    );
  }

  const candidatePin = options?.quickPin?.trim() || '';
  if (!isValidQuickPin(candidatePin)) {
    throw new Error('Please enter your Quick PIN (4–16 digits).');
  }

  let pinVerifierBytes: Uint8Array | undefined;
  let wrapSecret: Uint8Array | undefined;
  let aesKeyBytes: Uint8Array | undefined;
  let decryptedBytes: Uint8Array | undefined;
  let pwBytes: Uint8Array | undefined;

  try {
    const saltBytes = base64ToBytes(lease.quickPinSaltBase64);
    const useLegacyLeaseSha3 = lease.hashAlgorithm !== 'SHA-512';
    pinVerifierBytes = deriveQuickPinVerifierBytes(
      candidatePin,
      saltBytes,
      lease.credentialIdBase64,
      useLegacyLeaseSha3
    );

    const expectedHash = base64ToBytes(lease.quickPinVerifierBase64);
    const actualHash = (useLegacyLeaseSha3 ? legacySha3_512(pinVerifierBytes) : sha512(pinVerifierBytes)).slice(0, 32);
    const match = constantTimeEqual(actualHash, expectedHash);
    zeroizeBytes(actualHash, expectedHash);
    if (!match) {
      recordAuthFailure();
      const rem = recordQuickPinFailure();
      if (rem <= 0) {
        throw new Error(
          'Maximum Quick PIN attempts (3) reached. Quick PIN revoked — switched to Master Password.'
        );
      }
      throw new Error('Incorrect Quick PIN. Please try again.');
    }
    resetQuickPinFailures();
    resetAuthBackoff();

    wrapSecret = getOrCreateBiometricWrapSecret(false);
    aesKeyBytes = deriveBiometricAesKeyBytes(
      wrapSecret,
      lease.credentialIdBase64,
      lease.issuedAt,
      lease.expiresAt,
      pinVerifierBytes,
      useLegacyLeaseSha3
    );

    const iv = base64ToBytes(lease.wrappedStateIv);
    const ciphertextBytes = base64ToBytes(lease.wrappedStateCiphertext);
    const aad = utf8ToBytes(
      `RH_BIO_LEASE_V3|${lease.credentialIdBase64}|${lease.issuedAt}|${lease.expiresAt}`
    );

    const expectedCommitment = base64ToBytes(lease.leaseCommitmentHmac);
    const actualCommitment = useLegacyLeaseSha3
      ? legacySha3_512(
          concatBytes(
            utf8ToBytes('RH_BIO_COMMITMENT_V3:'),
            aad,
            iv,
            ciphertextBytes
          )
        )
      : sha512(
          concatBytes(
            utf8ToBytes('RH_BIO_COMMITMENT_V4_SHA512:'),
            aad,
            iv,
            ciphertextBytes
          )
        );

    if (!constantTimeEqual(actualCommitment, expectedCommitment)) {
      zeroizeBytes(actualCommitment, expectedCommitment);
      revokeBiometricQuickUnlockOnly();
      throw new Error('Quick-Unlock lease integrity commitment tampered.');
    }
    zeroizeBytes(actualCommitment, expectedCommitment);

    try {
      decryptedBytes = await aes256GcmDecrypt(
        aesKeyBytes,
        iv,
        ciphertextBytes,
        aad
      );
    } catch {
      revokeBiometricQuickUnlockOnly();
      throw new Error(
        'Quick-Unlock session key was rotated. Please unlock with your Master Password.'
      );
    }

    const parsed = parseStateFromJson(bytesToUtf8(decryptedBytes));
    if (!parsed.success || !parsed.state) {
      throw new Error('Decrypted vault payload is invalid.');
    }

    if (typeof window !== 'undefined') {
      (window as any).__ACTIVE_QUICK_PIN_VERIFIER__ = new Uint8Array(
        pinVerifierBytes
      );
    }

    await saveRememberedQuickPinProfile({
      credentialIdBase64: lease.credentialIdBase64,
      pinSalt: saltBytes,
      pinVerifierBytes,
    }).catch(() => {});

    let restoredMasterPassword: string | undefined;
    if (lease.wrappedMasterPasswordIv && lease.wrappedMasterPasswordCiphertext) {
      try {
        const pwIv = base64ToBytes(lease.wrappedMasterPasswordIv);
        const pwCipher = base64ToBytes(lease.wrappedMasterPasswordCiphertext);
        const pwAad = utf8ToBytes(
          `RH_BIO_LEASE_PW_V3|${lease.credentialIdBase64}|${lease.issuedAt}|${lease.expiresAt}`
        );
        pwBytes = await aes256GcmDecrypt(aesKeyBytes, pwIv, pwCipher, pwAad);
        const decodedPw = bytesToUtf8(pwBytes).trim();
        if (decodedPw) {
          restoredMasterPassword = decodedPw;
        }
      } catch {
        // Ignore if legacy lease without wrapped master password
      }
    }

    setUnlockedVaultSession({
      password: restoredMasterPassword || getUnlockedVaultSession()?.password,
      unlockedAt: new Date().toISOString(),
    });
    recordVaultUnlockGraceWindow(nowMs);

    await showPersistentVaultLockNotification(lease, 'unlocked');
    return { state: parsed.state, lease, masterPassword: restoredMasterPassword };
  } finally {
    zeroizeBytes(
      pinVerifierBytes,
      wrapSecret,
      aesKeyBytes,
      decryptedBytes,
      pwBytes
    );
  }
}

export async function unlockVaultWithQuickPin(
  quickPin: string,
  nowMs: number = Date.now()
): Promise<{
  state: ApothecaryState;
  lease: BiometricQuickUnlockLease;
  masterPassword?: string;
}> {
  return unlockVaultWithBiometrics({ quickPin, nowMs });
}

function scrubPinProfileInPlace(profile: any): void {
  if (!profile || typeof profile !== 'object') return;
  try {
    if (typeof profile.pinSaltBase64 === 'string') profile.pinSaltBase64 = '';
    if (typeof profile.wrappedVerifierIv === 'string') profile.wrappedVerifierIv = '';
    if (typeof profile.wrappedVerifierCiphertext === 'string') profile.wrappedVerifierCiphertext = '';
    if (typeof profile.credentialIdBase64 === 'string') profile.credentialIdBase64 = '';
  } catch {
    // ignore
  }
}

export function revokeBiometricQuickUnlockOnly(): void {
  if (memoryBiometricLease) {
    scrubPinProfileInPlace(memoryBiometricLease);
    memoryBiometricLease = null;
  }
  memoryQuickPinFailedAttempts = 0;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage?.removeItem(QUICK_PIN_FAILED_ATTEMPTS_KEY);
    } catch {}
    try {
      window.sessionStorage?.removeItem(QUICK_PIN_FAILED_ATTEMPTS_KEY);
    } catch {}
  }
  scrubPinProfileInPlace(inMemoryRememberedPinProfile);
  scrubPinProfileInPlace(memoryRememberedPinProfile);
  inMemoryRememberedPinProfile = null;
  memoryRememberedPinProfile = null;
  if (inMemoryRememberedPinWrapSecret || memoryRememberedWrapSecret) {
    zeroizeBytes(inMemoryRememberedPinWrapSecret, memoryRememberedWrapSecret);
    inMemoryRememberedPinWrapSecret = null;
    memoryRememberedWrapSecret = null;
  }
  if (memoryBiometricWrapSecret) {
    zeroizeBytes(memoryBiometricWrapSecret);
    memoryBiometricWrapSecret = null;
  }
  if (typeof globalThis !== 'undefined') {
    scrubPinProfileInPlace((globalThis as any).inMemoryRememberedPinProfile);
    (globalThis as any).inMemoryRememberedPinProfile = null;
    (globalThis as any).inMemoryRememberedPinWrapSecret = null;
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage?.removeItem(BIOMETRIC_LEASE_STORAGE_KEY);
      window.localStorage?.removeItem(BIOMETRIC_DEVICE_SECRET_KEY);
      window.localStorage?.removeItem(QUICK_PIN_FAILED_ATTEMPTS_KEY);
      window.localStorage?.removeItem(REMEMBERED_QUICK_PIN_PROFILE_KEY);
      window.localStorage?.removeItem(REMEMBERED_QUICK_PIN_SECRET_KEY);
      window.sessionStorage?.removeItem(BIOMETRIC_LEASE_STORAGE_KEY);
      window.sessionStorage?.removeItem(BIOMETRIC_DEVICE_SECRET_KEY);
      window.sessionStorage?.removeItem(QUICK_PIN_FAILED_ATTEMPTS_KEY);
      window.sessionStorage?.removeItem(REMEMBERED_QUICK_PIN_PROFILE_KEY);
      window.sessionStorage?.removeItem(REMEMBERED_QUICK_PIN_SECRET_KEY);
      if ((window as any).__ACTIVE_QUICK_PIN_VERIFIER__) {
        zeroizeBytes((window as any).__ACTIVE_QUICK_PIN_VERIFIER__);
        (window as any).__ACTIVE_QUICK_PIN_VERIFIER__ = null;
      }
    } catch {
      // ignore
    }
  }
}

/**
 * Emergency Quick-Seal: Instantly closes/seals the database in RAM, purges any plaintext on disk,
 * wipes any suspended modal draft continuity capsule in RAM, AND wipes the active 4-Digit Quick PIN lease
 * so the Master Password is required next time.
 */
export function emergencyCloseDatabaseAndRevokeBiometrics(): void {
  clearVaultUnlockGraceWindow();
  clearDomTextSelection();
  revokeAllEphemeralBlobUrls();
  wipeClipboardOnVaultLock();
  runAllEphemeralStagingBufferScrubbers();
  wipeSealedModalDraftCapsule();
  zeroizeSessionKeyCustody();
  revokeBiometricQuickUnlockOnly();
  purgePlaintextFromLocalDisk();
  setUnlockedVaultSession(null);
  dismissPersistentVaultLockNotification().catch(() => {});

  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(new CustomEvent('rh-emergency-quick-seal'));
      window.dispatchEvent(
        new CustomEvent('rh-quick-pin-lease-updated', { detail: { lease: null } })
      );
    } catch {
      // ignore
    }
  }

  if (typeof BroadcastChannel !== 'undefined') {
    try {
      const bc = new BroadcastChannel(VAULT_LOCK_BROADCAST_CHANNEL);
      bc.postMessage({
        type: 'EMERGENCY_SEAL_AND_REVOKE_BIOMETRICS',
        source: 'quick-seal',
      });
      bc.close();
    } catch {
      // ignore
    }
  }

  if (
    typeof window !== 'undefined' &&
    (window as any).RescriptingAndroidBridge &&
    typeof (window as any).RescriptingAndroidBridge.DismissVaultNotification ===
      'function'
  ) {
    try {
      (window as any).RescriptingAndroidBridge.DismissVaultNotification();
    } catch {
      // ignore
    }
  }
}

/**
 * Seals only the active RAM session when the app window loses focus or backgrounds (leaving zero readable data in RAM or disk),
 * and strictly zeroes out the inMemoryRememberedPinProfile RAM cache while preserving an explicitly armed 4-Digit Quick PIN lease if within its timeout window.
 */
export function sealRamOnWindowClose(options?: {
  preserveSealedDraftCapsule?: boolean;
}): void {
  clearVaultUnlockGraceWindow();
  clearDomTextSelection();
  revokeAllEphemeralBlobUrls();
  wipeClipboardOnVaultLock();
  runAllEphemeralStagingBufferScrubbers();
  if (!options?.preserveSealedDraftCapsule) {
    wipeSealedModalDraftCapsule();
  }
  zeroizeSessionKeyCustody();
  scrubPinProfileInPlace(inMemoryRememberedPinProfile);
  scrubPinProfileInPlace(memoryRememberedPinProfile);
  inMemoryRememberedPinProfile = null;
  memoryRememberedPinProfile = null;
  if (inMemoryRememberedPinWrapSecret || memoryRememberedWrapSecret) {
    zeroizeBytes(inMemoryRememberedPinWrapSecret, memoryRememberedWrapSecret);
    inMemoryRememberedPinWrapSecret = null;
    memoryRememberedWrapSecret = null;
  }
  if (typeof globalThis !== 'undefined') {
    scrubPinProfileInPlace((globalThis as any).inMemoryRememberedPinProfile);
    (globalThis as any).inMemoryRememberedPinProfile = null;
    (globalThis as any).inMemoryRememberedPinWrapSecret = null;
  }
  if (typeof window !== 'undefined' && (window as any).__ACTIVE_QUICK_PIN_VERIFIER__) {
    zeroizeBytes((window as any).__ACTIVE_QUICK_PIN_VERIFIER__);
    (window as any).__ACTIVE_QUICK_PIN_VERIFIER__ = null;
  }
  purgePlaintextFromLocalDisk();
  setUnlockedVaultSession(null);
}

export function getRamZeroizationAuditState(): {
  hasActiveSessionPassword: boolean;
  hasRememberedPinProfileInRam: boolean;
  hasRememberedPinWrapSecretInRam: boolean;
  hasActiveQuickPinVerifierInRam: boolean;
  hasBiometricLeaseInRam: boolean;
  hasSealedModalDraftInRam: boolean;
} {
  return {
    hasActiveSessionPassword: Boolean(getUnlockedVaultSession()?.password),
    hasRememberedPinProfileInRam:
      inMemoryRememberedPinProfile !== null ||
      memoryRememberedPinProfile !== null ||
      Boolean((globalThis as any)?.inMemoryRememberedPinProfile),
    hasRememberedPinWrapSecretInRam:
      inMemoryRememberedPinWrapSecret !== null ||
      memoryRememberedWrapSecret !== null ||
      Boolean((globalThis as any)?.inMemoryRememberedPinWrapSecret),
    hasActiveQuickPinVerifierInRam:
      typeof window !== 'undefined' &&
      Boolean((window as any).__ACTIVE_QUICK_PIN_VERIFIER__),
    hasBiometricLeaseInRam: memoryBiometricLease !== null,
    hasSealedModalDraftInRam: hasSealedModalDraftCapsule(),
  };
}

/**
 * Audits the current Windows / Android storage state to verify zero readable plaintext exists on disk.
 */
export function runZeroPlaintextSecurityAudit(): SecurityAuditReport {
  const cfg = loadVaultSecurityConfig();
  if (cfg.isConfigured) {
    purgePlaintextFromLocalDisk();
  }

  const hasPlaintext =
    typeof window !== 'undefined' &&
    window.localStorage &&
    window.localStorage.getItem(LEGACY_PLAINTEXT_STORAGE_KEY) !== null;

  const hasEncryptedEnvelope =
    typeof window !== 'undefined' &&
    window.localStorage &&
    window.localStorage.getItem(LOCAL_ENCRYPTED_VAULT_STORAGE_KEY) !== null;

  const validLease = getValidBiometricQuickUnlockLease();
  const remainingMs = validLease
    ? Math.max(0, Date.parse(validLease.expiresAt) - Date.now())
    : 0;

  const encryptedStorageAllowlist = new Set<string>([
    LOCAL_ENCRYPTED_VAULT_STORAGE_KEY,
    'apothecary_live_linked_file_payload_v2',
    're_per_file_vault_registry_v2',
    're_rolling_auto_backups_v1',
    BIOMETRIC_LEASE_STORAGE_KEY,
    REMEMBERED_QUICK_PIN_PROFILE_KEY,
    'rh_vault_anti_rollback_anchors_v1',
  ]);
  const sensitivePlaintextLeakPattern =
    /"products"\s*:|"cartStrains"\s*:|"sellingPrice"\s*:|"purchasePrice"\s*:|"customers"\s*:|QVAULT_LLM_HANDOFF_LEDGER_V1/i;

  let uiPreferencesLeakFree = true;
  if (typeof window !== 'undefined') {
    const storages: Array<Storage | undefined> = [
      window.localStorage,
      window.sessionStorage,
    ];
    for (const store of storages) {
      if (!store) continue;
      try {
        for (let i = 0; i < store.length; i++) {
          const key = store.key(i);
          if (!key || encryptedStorageAllowlist.has(key)) continue;
          const rawVal = store.getItem(key) || '';
          if (sensitivePlaintextLeakPattern.test(rawVal)) {
            uiPreferencesLeakFree = false;
            break;
          }
        }
      } catch {
        // ignore storage enumeration restrictions
      }
      if (!uiPreferencesLeakFree) break;
    }
  }

  return {
    plaintextOnDiskPurged: !hasPlaintext && uiPreferencesLeakFree,
    encryptedEnvelopePresent: Boolean(hasEncryptedEnvelope),
    ramZeroizedOnCloseArmed: true,
    biometricLeaseValid: Boolean(validLease),
    biometricLeaseRemainingMs: remainingMs,
    biometricLeaseExpiresAt: validLease ? validLease.expiresAt : null,
    biometricLeasePlatformLabel: validLease ? validLease.platformLabel : null,
    biometricPlatformLabel: validLease ? validLease.platformLabel : null,
    hasQuickPin: Boolean(validLease?.hasQuickPin && validLease?.quickPinSaltBase64),
    hasRememberedQuickPin: hasRememberedQuickPin(),
    requiresMasterPassword: !validLease,
    uiPreferencesLeakFree,
  } as SecurityAuditReport;
}

export const FIRST_UNLOCK_AUTO_LOCK_POPUP_KEY =
  'rh_first_unlock_autolock_popup_shown_v1';
export const AUTO_LOCK_TASK_CONFIG_KEY = 'rh_auto_lock_task_config_v2';
export const QUICK_SEAL_NOTIFICATION_TAG = 'rh-vault-quick-seal';
export const POST_UNLOCK_GRACE_PERIOD_MS = 3500;

let lastVaultUnlockTimestampMs = 0;

export function recordVaultUnlockGraceWindow(nowMs: number = Date.now()): void {
  lastVaultUnlockTimestampMs = nowMs;
  if (typeof globalThis !== 'undefined') {
    (globalThis as any).__RH_LAST_VAULT_UNLOCK_MS__ = nowMs;
  }
}

export function clearVaultUnlockGraceWindow(): void {
  lastVaultUnlockTimestampMs = 0;
  if (typeof globalThis !== 'undefined') {
    (globalThis as any).__RH_LAST_VAULT_UNLOCK_MS__ = 0;
  }
}

export function isWithinPostUnlockGracePeriod(
  nowMs: number = Date.now(),
  graceMs: number = POST_UNLOCK_GRACE_PERIOD_MS
): boolean {
  const recorded =
    lastVaultUnlockTimestampMs ||
    (typeof globalThis !== 'undefined' &&
    typeof (globalThis as any).__RH_LAST_VAULT_UNLOCK_MS__ === 'number'
      ? (globalThis as any).__RH_LAST_VAULT_UNLOCK_MS__
      : 0);
  if (!recorded || recorded <= 0) return false;
  return nowMs >= recorded && nowMs - recorded < graceMs;
}

export interface AutoLockTaskConfig {
  enabled: boolean;
  inactivityMinutes: number;
  lockOnBackground: boolean;
  persistentNotificationArmed: boolean;
}

/**
 * Returns true strictly when a native OS file picker or hardware WebAuthn prompt is in flight.
 */
export function isSystemUiDialogInFlight(): boolean {
  if (typeof globalThis !== 'undefined') {
    const g = globalThis as any;
    if (g.__RH_SYSTEM_UI_IN_FLIGHT__ === true) {
      return true;
    }
    if (
      typeof g.__RH_BLUR_VEIL_SUPPRESSED_UNTIL_MS__ === 'number' &&
      Date.now() < g.__RH_BLUR_VEIL_SUPPRESSED_UNTIL_MS__
    ) {
      return true;
    }
  }
  return isWindowBlurPrivacyVeilSuppressed();
}

/**
 * Returns true whenever an unsaved product, dosage, transaction, category, customer, or stock form
 * is actively open in the UI (used strictly for the foreground inactivity timer, never to block focus-loss lock).
 */
export function isInteractiveFormCurrentlyOpen(
  explicitProductModalOpen: boolean = false
): boolean {
  if (explicitProductModalOpen) return true;
  if (isSystemUiDialogInFlight()) return true;
  return false;
}

/**
 * Evaluates whether a focus/visibility lifecycle event should trigger instant automatic vault locking.
 * - Locks IMMEDIATELY on any app-swipe (`visibilitychange` -> `hidden`, `pagehide`) or Desktop window `blur`,
 *   even when workspace modals are open (modal position & drafts are AES-256-GCM sealed in RAM) and even
 *   immediately after unlocking (zero 3500ms blind spot on backgrounding/unfocus).
 * - Exempts ONLY native OS file picker / system dialogs (`isSystemUiDialogInFlight()`) and transient mobile
 *   soft-keyboard / IME `blur` events while the page remains visible (`designMode === 'android-m3'`).
 */
export function shouldTriggerFocusLossAutoLock(options: {
  designMode: 'windows-fluent' | 'android-m3';
  eventType: 'blur' | 'visibilitychange' | 'pagehide';
  visibilityState?: string;
  windowHasFocus?: boolean;
  isFormActive?: boolean;
  systemDialogInFlight?: boolean;
  nowMs?: number;
  lockOnBackground?: boolean;
}): boolean {
  if (options.systemDialogInFlight || isSystemUiDialogInFlight()) {
    return false;
  }

  const effectiveLockOnBackground =
    options.lockOnBackground !== undefined
      ? options.lockOnBackground
      : loadAutoLockTaskConfig().lockOnBackground;
  if (!effectiveLockOnBackground) {
    return false;
  }

  const isMobileOrApk =
    options.designMode === 'android-m3' ||
    (typeof window !== 'undefined' && Boolean((window as any).__IS_ANDROID_APK__));

  if (options.eventType === 'blur') {
    // On mobile/Android WebView, soft-keyboard dismissal keeps OS window focus (windowHasFocus !== false),
    // whereas sub-second gesture-bar app-swipes drop OS window focus (windowHasFocus === false).
    if (isMobileOrApk) {
      return options.windowHasFocus === false;
    }
    // On Desktop, if the OS window explicitly still retains focus (`windowHasFocus === true`) while visible
    // (e.g., lock-screen password input unmounting on unlock or native dialog returning focus),
    // do not false-lock; genuine OS window switches drop `document.hasFocus()` immediately (`false`).
    if (options.windowHasFocus === true && options.visibilityState !== 'hidden') {
      return false;
    }
    return true;
  }

  if (options.eventType === 'visibilitychange') {
    const state =
      options.visibilityState ??
      (typeof document !== 'undefined' ? document.visibilityState : 'visible');
    return state === 'hidden';
  }

  if (options.eventType === 'pagehide') {
    return true;
  }

  return false;
}

export function loadAutoLockTaskConfig(): AutoLockTaskConfig {
  if (typeof window === 'undefined') {
    return {
      enabled: true,
      inactivityMinutes: 15,
      lockOnBackground: true,
      persistentNotificationArmed: true,
    };
  }
  try {
    const raw = window.localStorage.getItem(AUTO_LOCK_TASK_CONFIG_KEY);
    if (!raw) {
      return {
        enabled: true,
        inactivityMinutes: 15,
        lockOnBackground: true,
        persistentNotificationArmed: true,
      };
    }
    const parsed = JSON.parse(raw);
    return {
      enabled: parsed.enabled !== false,
      inactivityMinutes:
        typeof parsed.inactivityMinutes === 'number' &&
        parsed.inactivityMinutes >= 1
          ? parsed.inactivityMinutes
          : 15,
      lockOnBackground: parsed.lockOnBackground !== false,
      persistentNotificationArmed: parsed.persistentNotificationArmed !== false,
    };
  } catch {
    return {
      enabled: true,
      inactivityMinutes: 15,
      lockOnBackground: true,
      persistentNotificationArmed: true,
    };
  }
}

export function saveAutoLockTaskConfig(
  partial: Partial<AutoLockTaskConfig>
): AutoLockTaskConfig {
  const current = loadAutoLockTaskConfig();
  const next: AutoLockTaskConfig = {
    enabled: partial.enabled !== undefined ? partial.enabled : current.enabled,
    inactivityMinutes:
      partial.inactivityMinutes !== undefined
        ? partial.inactivityMinutes
        : current.inactivityMinutes,
    lockOnBackground:
      partial.lockOnBackground !== undefined
        ? partial.lockOnBackground
        : current.lockOnBackground,
    persistentNotificationArmed:
      partial.persistentNotificationArmed !== undefined
        ? partial.persistentNotificationArmed
        : current.persistentNotificationArmed,
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        AUTO_LOCK_TASK_CONFIG_KEY,
        JSON.stringify(next)
      );
      window.dispatchEvent(
        new CustomEvent('rh-autolock-config-updated', { detail: next })
      );
    } catch {
      // ignore
    }
  }
  return next;
}

export function hasShownFirstUnlockAutoLockPopup(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return (
      window.localStorage.getItem(FIRST_UNLOCK_AUTO_LOCK_POPUP_KEY) === '1'
    );
  } catch {
    return false;
  }
}

export function markFirstUnlockAutoLockPopupShown(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(FIRST_UNLOCK_AUTO_LOCK_POPUP_KEY, '1');
  } catch {
    // ignore
  }
}

export function resetFirstUnlockAutoLockPopupState(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(FIRST_UNLOCK_AUTO_LOCK_POPUP_KEY);
  } catch {
    // ignore
  }
}

/**
 * Posts or updates the persistent, high-priority Android Quick-Seal system notification.
 * Tapping the notification or its Quick-Seal action immediately wipes the active 4-Digit PIN lease,
 * zeroizes decrypted RAM, and forces Master Password re-entry.
 */
export async function showPersistentVaultLockNotification(
  lease?: BiometricQuickUnlockLease | null,
  mode: 'unlocked' | 'pin-locked' = 'unlocked'
): Promise<{ notifiedOs: boolean; pinnedInApp: boolean }> {
  if (typeof window === 'undefined') {
    return { notifiedOs: false, pinnedInApp: false };
  }

  try {
    window.sessionStorage?.setItem('rh_mobile_quick_lock_pinned', '1');
    window.dispatchEvent(
      new CustomEvent('rh-lock-notification-state', {
        detail: { pinned: true, mode },
      })
    );
  } catch {
    // ignore storage errors
  }

  const remainingLabel =
    lease && lease.hasQuickPin
      ? formatLeaseCountdown(
          Math.max(0, Date.parse(lease.expiresAt) - Date.now())
        )
      : '';

  const title =
    mode === 'pin-locked'
      ? 'Vault PIN-Locked · Quick-Seal Ready'
      : 'Vault Unlocked · Quick-Seal Armed';

  const body =
    lease && lease.hasQuickPin
      ? `Quick PIN (${remainingLabel}) · Tap Quick-Seal to wipe PIN & require Master Password`
      : 'Tap Quick-Seal to lock vault immediately & require Master Password';

  let notifiedOs = false;

  const androidApp = (window as any).AndroidNativeApp;
  if (androidApp) {
    try {
      if (typeof androidApp.showLockNotification === 'function') {
        const res = androidApp.showLockNotification(title, body);
        if (res !== 'ERROR') notifiedOs = true;
      }
      if (typeof androidApp.showPersistentVaultNotification === 'function') {
        const res = androidApp.showPersistentVaultNotification(title, body);
        if (res !== 'ERROR') notifiedOs = true;
      }
    } catch {
      // ignore
    }
  }

  if (
    (window as any).RescriptingAndroidBridge &&
    typeof (window as any).RescriptingAndroidBridge
      .ShowPersistentLockNotification === 'function'
  ) {
    try {
      (
        window as any
      ).RescriptingAndroidBridge.ShowPersistentLockNotification(title, body);
      notifiedOs = true;
    } catch {
      // ignore
    }
  }

  const WinNotification = (window as any).Notification ?? (typeof Notification !== 'undefined' ? Notification : undefined);
  if (WinNotification) {
    try {
      // Never call WinNotification.requestPermission() automatically here: a native browser permission
      // dialog steals window focus and triggers spurious blur events. Only post if already granted.
      if (WinNotification.permission === 'granted') {
        if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator && navigator.serviceWorker) {
          const reg =
            typeof navigator.serviceWorker.getRegistration === 'function'
              ? await navigator.serviceWorker.getRegistration()
              : await navigator.serviceWorker.ready;
          if (reg && typeof reg.showNotification === 'function') {
            await reg.showNotification(title, {
              body,
              tag: QUICK_SEAL_NOTIFICATION_TAG,
              requireInteraction: true,
              ongoing: true,
              renotify: false,
              silent: true,
              priority: 2,
              importance: 'high',
              icon: '/pwa-192x192.svg',
              badge: '/pwa-192x192.svg',
              data: {
                action: 'EMERGENCY_SEAL_AND_REVOKE_BIOMETRICS',
                quickSeal: true,
              },
              actions: [
                {
                  action: 'quick-seal',
                  title: 'Quick-Seal (Require Password)',
                },
              ],
            } as any);
            notifiedOs = true;
            return { notifiedOs, pinnedInApp: true };
          }
        }

        const n = new Notification(title, {
          body,
          tag: QUICK_SEAL_NOTIFICATION_TAG,
          requireInteraction: true,
          silent: true,
        });
        n.onclick = () => {
          if (
            typeof (window as any).__RESCRIPTING_EMERGENCY_LOCK__ === 'function'
          ) {
            (window as any).__RESCRIPTING_EMERGENCY_LOCK__();
          } else {
            emergencyCloseDatabaseAndRevokeBiometrics();
          }
          window.focus();
          n.close();
        };
        notifiedOs = true;
      }
    } catch {
      // ignore notification permission errors
    }
  }

  return { notifiedOs, pinnedInApp: true };
}

export async function dismissPersistentVaultLockNotification(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage?.removeItem('rh_mobile_quick_lock_pinned');
    window.dispatchEvent(
      new CustomEvent('rh-lock-notification-state', { detail: { pinned: false } })
    );
  } catch {
    // ignore
  }

  const androidApp = (window as any).AndroidNativeApp;
  if (androidApp && typeof androidApp.dismissLockNotification === 'function') {
    try {
      androidApp.dismissLockNotification();
    } catch {
      // ignore
    }
  }

  if (
    (window as any).RescriptingAndroidBridge &&
    typeof (window as any).RescriptingAndroidBridge.DismissVaultNotification ===
      'function'
  ) {
    try {
      (window as any).RescriptingAndroidBridge.DismissVaultNotification();
    } catch {
      // ignore
    }
  }

  if ('serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.getNotifications === 'function') {
        const list = await reg.getNotifications();
        list.forEach((n) => {
          if (
            !n.tag ||
            n.tag === QUICK_SEAL_NOTIFICATION_TAG ||
            n.tag === 'rh-vault-active-lock'
          ) {
            n.close();
          }
        });
      }
    } catch {
      // ignore
    }
  }
}

/**
 * Formats remaining milliseconds into a concise countdown string (e.g. "6d 14h", "23h 42m", or "14m 52s").
 */
export function formatLeaseCountdown(remainingMs: number): string {
  if (remainingMs <= 0) return 'Expired';
  const totalSeconds = Math.ceil(remainingMs / 1000);
  if (totalSeconds < 3600) {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins}m ${String(secs).padStart(2, '0')}s`;
  }
  const totalMinutes = Math.ceil(remainingMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const mins = totalMinutes % 60;

  if (days > 0) {
    return `${days}d ${hours}h`;
  }
  return `${hours}h ${mins}m`;
}

/**
 * Formats remaining milliseconds into a high-precision live ticking countdown
 * for the mutually exclusive Quick PIN screen (always includes seconds when < 24h).
 */
export function formatLivePinTimeoutCountdown(remainingMs: number): string {
  if (remainingMs <= 0) return '00:00';
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;

  if (days > 0) {
    return `${days}d ${hours}h ${String(mins).padStart(2, '0')}m`;
  }
  if (hours > 0) {
    return `${hours}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
  }
  return `${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
}

export function formatDynamicTimeoutPresetLabel(hours: number): string {
  const mins = Math.round(hours * 60);
  if (mins < 60) return `${mins}m`;
  if (hours >= 168) return '7d';
  if (hours >= 48 && hours % 24 === 0) return `${hours / 24}d`;
  return `${Math.round(hours)}h`;
}

/**
 * Recovers and hydrates the verified Master Password from the active 4-Digit Quick PIN lease
 * if `getUnlockedVaultSession()?.password` is transiently unset, guaranteeing that atomic
 * Save-in-Place overwrites never fail or silently drop edits while the vault is unlocked.
 */
export async function recoverSessionPasswordFromActiveLease(): Promise<string | null> {
  const existingSession = getUnlockedVaultSession();
  if (existingSession?.password && existingSession.password.trim()) {
    return existingSession.password.trim();
  }

  const lease = getValidBiometricQuickUnlockLease();
  if (
    !lease ||
    !lease.wrappedMasterPasswordIv ||
    !lease.wrappedMasterPasswordCiphertext
  ) {
    return null;
  }

  let wrapSecret: Uint8Array | undefined;
  let aesKeyBytes: Uint8Array | undefined;
  let pwBytes: Uint8Array | undefined;
  let unwrappedVerifier: Uint8Array | undefined;

  try {
    // Strictly require the active in-memory PIN verifier unlocked during this session; never auto-unwrap without PIN entry
    const activePinVerifier: Uint8Array | undefined =
      typeof window !== 'undefined' && (window as any).__ACTIVE_QUICK_PIN_VERIFIER__
        ? (window as any).__ACTIVE_QUICK_PIN_VERIFIER__
        : undefined;

    if (!activePinVerifier) {
      return null;
    }

    wrapSecret = getOrCreateBiometricWrapSecret(false);
    aesKeyBytes = deriveBiometricAesKeyBytes(
      wrapSecret,
      lease.credentialIdBase64,
      lease.issuedAt,
      lease.expiresAt,
      activePinVerifier
    );

    const pwIv = base64ToBytes(lease.wrappedMasterPasswordIv);
    const pwCipher = base64ToBytes(lease.wrappedMasterPasswordCiphertext);
    const pwAad = utf8ToBytes(
      `RH_BIO_LEASE_PW_V3|${lease.credentialIdBase64}|${lease.issuedAt}|${lease.expiresAt}`
    );
    pwBytes = await aes256GcmDecrypt(aesKeyBytes, pwIv, pwCipher, pwAad);
    const decodedPw = bytesToUtf8(pwBytes).trim();
    if (decodedPw) {
      setUnlockedVaultSession({
        password: decodedPw,
        unlockedAt: new Date().toISOString(),
      });
      return decodedPw;
    }
    return null;
  } catch {
    return null;
  } finally {
    zeroizeBytes(wrapSecret, aesKeyBytes, pwBytes, unwrappedVerifier);
  }
}

