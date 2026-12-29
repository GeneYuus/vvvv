import { sha512 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';

/**
 * Persistent Per-Page & Per-Section Collapse State Store
 *
 * Remembers collapsed vs. expanded tabs, summaries, strain hierarchies, and buyer cards
 * across top-level page switches and across full app restarts on Android, Desktop, and Web.
 *
 * Zero-Trust Hardening:
 * - Persistent `localStorage` keys are strictly one-way hashed via domain-separated FIPS 180-4 SHA-512
 *   (`rh_ck_<24-hex>`) so product IDs, strain hierarchies, and buyer identifiers never touch
 *   unencrypted browser storage in plaintext.
 * - Any legacy plaintext keys encountered on hydration are deterministically migrated to
 *   their SHA-512 hashed token and scrubbed from `localStorage` immediately.
 * - Ephemeral plaintext key lookups exist strictly in RAM during an unlocked session and
 *   are wiped on lock via `scrubInMemoryCollapsePlainKeys()`.
 */

export const COLLAPSE_STATE_STORAGE_KEY = 'qvault_persisted_collapse_map_v1';
const COLLAPSE_HASH_DOMAIN_PREFIX = 'RH_UI_COLLAPSE_KEY_V3:';
const HASHED_COLLAPSE_KEY_REGEX = /^rh_ck_[0-9a-f]{24}$/;

const persistedHashedMap = new Map<string, boolean>();
const ephemeralSessionPlainMap = new Map<string, boolean>();
let isHydratedFromStorage = false;

export function normalizeCollapseSectionKey(rawKey: string): string {
  return String(rawKey || '')
    .trim()
    .replace(/\s+/g, '-')
    .toLowerCase();
}

export function hashCollapseSectionKey(rawKey: string): string {
  const normalized = normalizeCollapseSectionKey(rawKey);
  if (!normalized) return '';
  if (HASHED_COLLAPSE_KEY_REGEX.test(normalized)) {
    return normalized;
  }
  const inputBytes = utf8ToBytes(`${COLLAPSE_HASH_DOMAIN_PREFIX}${normalized}`);
  try {
    const digest = sha512(inputBytes);
    const token = `rh_ck_${bytesToHex(digest.subarray(0, 12))}`;
    digest.fill(0);
    return token;
  } finally {
    inputBytes.fill(0);
  }
}

function flushToLocalStorage(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const serialized: Record<string, boolean> = {};
    persistedHashedMap.forEach((val, hashedKey) => {
      if (HASHED_COLLAPSE_KEY_REGEX.test(hashedKey)) {
        serialized[hashedKey] = val;
      }
    });
    window.localStorage.setItem(
      COLLAPSE_STATE_STORAGE_KEY,
      JSON.stringify(serialized)
    );
  } catch {
    // Ignore storage quota or private-mode restrictions; in-memory map continues seamlessly
  }
}

function ensureHydrated(): void {
  if (isHydratedFromStorage) return;
  isHydratedFromStorage = true;
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const raw = window.localStorage.getItem(COLLAPSE_STATE_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      let migratedLegacyPlaintextKey = false;
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof v !== 'boolean') continue;
        if (HASHED_COLLAPSE_KEY_REGEX.test(k)) {
          persistedHashedMap.set(k, v);
        } else {
          const hashed = hashCollapseSectionKey(k);
          if (hashed) {
            persistedHashedMap.set(hashed, v);
            migratedLegacyPlaintextKey = true;
          }
        }
      }
      if (migratedLegacyPlaintextKey) {
        flushToLocalStorage();
      }
    }
  } catch {
    // Ignore malformed JSON
  }
}

export function getPersistedSectionOpenState(
  sectionKey: string | undefined | null,
  defaultOpen: boolean
): boolean {
  if (!sectionKey) return defaultOpen;
  ensureHydrated();
  const normalized = normalizeCollapseSectionKey(sectionKey);
  if (!normalized) return defaultOpen;
  if (ephemeralSessionPlainMap.has(normalized)) {
    return ephemeralSessionPlainMap.get(normalized)!;
  }
  const hashed = hashCollapseSectionKey(normalized);
  if (hashed && persistedHashedMap.has(hashed)) {
    const val = persistedHashedMap.get(hashed)!;
    ephemeralSessionPlainMap.set(normalized, val);
    return val;
  }
  return defaultOpen;
}

export function setPersistedSectionOpenState(
  sectionKey: string | undefined | null,
  isOpen: boolean
): void {
  if (!sectionKey) return;
  ensureHydrated();
  const normalized = normalizeCollapseSectionKey(sectionKey);
  if (!normalized) return;
  const nextVal = Boolean(isOpen);
  const hashed = hashCollapseSectionKey(normalized);
  if (!hashed) return;

  const prevHashed = persistedHashedMap.get(hashed);
  ephemeralSessionPlainMap.set(normalized, nextVal);
  if (prevHashed === nextVal) return;

  persistedHashedMap.set(hashed, nextVal);
  flushToLocalStorage();
}

export function getAllPersistedSectionOpenStates(): Record<string, boolean> {
  ensureHydrated();
  const out: Record<string, boolean> = {};
  ephemeralSessionPlainMap.forEach((val, key) => {
    out[key] = val;
  });
  return out;
}

export function scrubInMemoryCollapsePlainKeys(): void {
  ephemeralSessionPlainMap.clear();
}

export function clearPersistedSectionOpenStates(): void {
  persistedHashedMap.clear();
  ephemeralSessionPlainMap.clear();
  isHydratedFromStorage = true;
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(COLLAPSE_STATE_STORAGE_KEY);
  } catch {
    // Ignore
  }
}
