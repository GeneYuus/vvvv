import type { ApothecaryState } from '../types.ts';
import {
  parseStateFromJson,
  saveStateToStorage,
  exportLogsToCsv,
  generateScopedInternalVaultCsv,
  CSV_EXPORT_SCOPE_OPTIONS,
  type CsvExportScope,
  LEGACY_LLM_TEMPLATE_FILENAME,
  FULL_VAULT_PLAINTEXT_EXPORT_FILENAME,
  FULL_VAULT_LLM_TEXT_EXPORT_FILENAME,
  QVAULT_LLM_HANDOFF_SCHEMA_VERSION,
  generateZeroUserdataLegacyLlmTemplateJson,
  generateFullVaultPlainTextLlmJson,
  generateFullVaultPlainTextLlmLedger,
  isPlainTextVaultLlmLedger,
  parsePlainTextVaultLlmLedger,
  clearEphemeralTaxonomySessionCache,
  enforcePriorBatchArchiveIsolationGuard,
} from './apothecaryStore.ts';
import { scrubInMemoryCollapsePlainKeys } from './collapseStateStore.ts';
import {
  encryptVaultState,
  decryptVaultEnvelope,
  isQuantumEncryptedEnvelope,
  loadVaultSecurityConfig,
  saveVaultSecurityConfig,
  createPasswordVerifier,
  verifyPasswordAgainstConfig,
  saveLocalEncryptedVaultEnvelope,
  loadLocalEncryptedVaultEnvelope,
  purgePlaintextFromLocalDisk,
  getUnlockedVaultSession,
  setUnlockedVaultSession,
  zeroizeVaultBytes,
  QUANTUM_VAULT_VERSION,
  CNSA2_HYBRID_KEM_ALGORITHM,
  CNSA2_SIGNATURE_ALGORITHM,
  computeVaultIdHash,
  getNextMonotonicRevisionForVault,
  isVaultRollbackDetectedError,
  type QuantumEncryptedEnvelope,
} from './quantumCrypto.ts';
import {
  getValidBiometricQuickUnlockLease,
  syncStateToActiveBiometricLease,
  recoverSessionPasswordFromActiveLease,
  revokeBiometricQuickUnlockOnly,
  registerEphemeralStagingBufferScrubber,
  runAllEphemeralStagingBufferScrubbers,
} from './biometricQuickUnlock.ts';
import {
  downloadFileUniversal,
  scrubEphemeralPlaintextExportBuffer,
  suppressWindowBlurPrivacyVeilTemporarily,
  clearWindowBlurPrivacyVeilSuppression,
  isRunningInAndroidApk,
  isRunningInWindowsApp,
} from './platform.ts';

export function markFileSystemDialogActive(durationMs = 0): void {
  const g = typeof globalThis !== 'undefined' ? (globalThis as any) : null;
  if (g) {
    g.__RH_SYSTEM_UI_IN_FLIGHT__ = true;
    g.__RH_FILE_DIALOG_ACTIVE__ = true;
  }
  suppressWindowBlurPrivacyVeilTemporarily(durationMs > 0 ? durationMs : 15000);
}

export function isFileSystemDialogActive(): boolean {
  const g = typeof globalThis !== 'undefined' ? (globalThis as any) : null;
  return Boolean(g?.__RH_FILE_DIALOG_ACTIVE__ || g?.__RH_SYSTEM_UI_IN_FLIGHT__);
}

const activeDesktopUnlockAbortCallbacks = new Set<() => void>();

function emitDesktopUnlockWaitState(waiting: boolean, message: string | null): void {
  if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') {
    return;
  }
  try {
    window.dispatchEvent(
      new CustomEvent('rh-desktop-unlock-wait-state', {
        detail: { waiting, message },
      })
    );
  } catch {
    // ignore in non-DOM test harnesses
  }
}

function registerActiveDesktopUnlockWaitAbort(abortFn: () => void): () => void {
  activeDesktopUnlockAbortCallbacks.add(abortFn);
  return () => {
    activeDesktopUnlockAbortCallbacks.delete(abortFn);
  };
}

/**
 * Cancels any pending desktop unlock browser permission prompt or fallback file picker wait
 * so the Unlock button can never remain permanently greyed out.
 */
export function cancelActiveDesktopUnlockWait(): void {
  const callbacks = Array.from(activeDesktopUnlockAbortCallbacks);
  activeDesktopUnlockAbortCallbacks.clear();
  for (const cb of callbacks) {
    try {
      cb();
    } catch {
      // ignore abort cleanup errors
    }
  }
  clearFileSystemDialogActive(250);
  emitDesktopUnlockWaitState(false, null);
}

export function clearFileSystemDialogActive(graceMs = 0): void {
  const g = typeof globalThis !== 'undefined' ? (globalThis as any) : null;
  if (g) {
    g.__RH_SYSTEM_UI_IN_FLIGHT__ = false;
    g.__RH_FILE_DIALOG_ACTIVE__ = false;
  }
  clearWindowBlurPrivacyVeilSuppression();
  if (graceMs > 0) {
    suppressWindowBlurPrivacyVeilTemporarily(Math.min(graceMs, 1000));
  }
}

const pendingVaultBridgeCalls = new Map<string, (res: any) => void>();
let vaultBridgeCallSeq = 0;

if (typeof window !== 'undefined') {
  (window as any).__vaultBridgeResolve = (callId: string, jsonPayload: string) => {
    clearFileSystemDialogActive();
    const resolver = pendingVaultBridgeCalls.get(String(callId || ''));
    if (resolver) {
      pendingVaultBridgeCalls.delete(String(callId || ''));
      let parsed: any = jsonPayload;
      if (typeof jsonPayload === 'string' && jsonPayload.trim().startsWith('{')) {
        try {
          parsed = JSON.parse(jsonPayload);
        } catch {
          parsed = { ok: false, error: jsonPayload };
        }
      }
      resolver(parsed);
    }
  };
}

export function getAndroidVaultBridge(): any | null {
  if (typeof window === 'undefined') return null;
  const w = window as any;
  return (
    w.VaultBridge ||
    w.AndroidSafBridge ||
    w.RescriptingAndroidBridge ||
    w.AndroidApkBridge ||
    w.AndroidNativeApp ||
    w.Android ||
    null
  );
}

export async function invokeAndroidPickVaultDocument(): Promise<any> {
  const w = typeof window !== 'undefined' ? (window as any) : null;
  const vaultBridge = w?.VaultBridge;
  const fallbackBridge = getAndroidVaultBridge();
  const targetBridge =
    vaultBridge && typeof vaultBridge.pickVaultDocument === 'function'
      ? vaultBridge
      : fallbackBridge && typeof fallbackBridge.pickVaultDocument === 'function'
      ? fallbackBridge
      : null;

  if (!targetBridge) {
    return {
      ok: false,
      error: 'Native Android SAF bridge not installed in this APK build.',
    };
  }

  markFileSystemDialogActive();
  try {
    if (targetBridge === vaultBridge || targetBridge.pickVaultDocument.length >= 1) {
      const callId = `vb_pick_${Date.now()}_${++vaultBridgeCallSeq}`;
      return await new Promise<any>((resolve) => {
        pendingVaultBridgeCalls.set(callId, resolve);
        try {
          const maybeSync = targetBridge.pickVaultDocument(callId);
          if (maybeSync !== undefined && maybeSync !== null && typeof maybeSync === 'object' && typeof maybeSync.then === 'function') {
            maybeSync.then((val: any) => {
              if (pendingVaultBridgeCalls.has(callId) && val !== undefined) {
                pendingVaultBridgeCalls.delete(callId);
                clearFileSystemDialogActive();
                resolve(val);
              }
            }).catch((err: any) => {
              if (pendingVaultBridgeCalls.has(callId)) {
                pendingVaultBridgeCalls.delete(callId);
                clearFileSystemDialogActive();
                resolve({ ok: false, error: err?.message || String(err) });
              }
            });
          } else if (typeof maybeSync === 'string' && maybeSync.trim().startsWith('{')) {
            if (pendingVaultBridgeCalls.has(callId)) {
              pendingVaultBridgeCalls.delete(callId);
              clearFileSystemDialogActive();
              resolve(JSON.parse(maybeSync));
            }
          }
        } catch (err: any) {
          pendingVaultBridgeCalls.delete(callId);
          clearFileSystemDialogActive();
          resolve({ ok: false, error: err?.message || String(err) });
        }
      });
    } else {
      const raw = await Promise.resolve(targetBridge.pickVaultDocument());
      clearFileSystemDialogActive();
      if (!raw) return { ok: false, cancelled: true };
      return typeof raw === 'string' ? JSON.parse(raw) : raw;
    }
  } finally {
    clearFileSystemDialogActive();
  }
}

export async function invokeAndroidCreateVaultDocument(suggestedName: string): Promise<any> {
  const w = typeof window !== 'undefined' ? (window as any) : null;
  const vaultBridge = w?.VaultBridge;
  const fallbackBridge = getAndroidVaultBridge();
  const targetBridge =
    vaultBridge && typeof vaultBridge.createVaultDocument === 'function'
      ? vaultBridge
      : fallbackBridge && typeof fallbackBridge.createVaultDocument === 'function'
      ? fallbackBridge
      : null;

  if (!targetBridge) {
    const dName = stripDuplicateVaultFilenameSuffix(
      suggestedName || CANONICAL_ACTIVE_VAULT_FILENAME
    );
    const dPath = `Download/${dName}`;
    bindAndroidSafDocumentUri(dName, dPath);
    isAndroidSafTargetVerifiedInSession = true;
    recordFileSyncMeta(dName, true);
    logFileSyncDiag(
      'INFO',
      'Bind',
      `Bound new Android vault target in Downloads: "${dPath}"`
    );
    return {
      ok: true,
      uri: dPath,
      documentUri: dPath,
      displayName: dName,
      name: dName,
      decodedPath: dPath,
    };
  }

  markFileSystemDialogActive();
  try {
    if (targetBridge === vaultBridge || targetBridge.createVaultDocument.length >= 2) {
      const callId = `vb_create_${Date.now()}_${++vaultBridgeCallSeq}`;
      return await new Promise<any>((resolve) => {
        pendingVaultBridgeCalls.set(callId, resolve);
        try {
          const maybeSync = targetBridge.createVaultDocument(callId, suggestedName);
          if (maybeSync !== undefined && maybeSync !== null && typeof maybeSync === 'object' && typeof maybeSync.then === 'function') {
            maybeSync.then((val: any) => {
              if (pendingVaultBridgeCalls.has(callId) && val !== undefined) {
                pendingVaultBridgeCalls.delete(callId);
                clearFileSystemDialogActive();
                resolve(val);
              }
            }).catch((err: any) => {
              if (pendingVaultBridgeCalls.has(callId)) {
                pendingVaultBridgeCalls.delete(callId);
                clearFileSystemDialogActive();
                resolve({ ok: false, error: err?.message || String(err) });
              }
            });
          } else if (typeof maybeSync === 'string' && maybeSync.trim().startsWith('{')) {
            if (pendingVaultBridgeCalls.has(callId)) {
              pendingVaultBridgeCalls.delete(callId);
              clearFileSystemDialogActive();
              resolve(JSON.parse(maybeSync));
            }
          }
        } catch (err: any) {
          pendingVaultBridgeCalls.delete(callId);
          clearFileSystemDialogActive();
          resolve({ ok: false, error: err?.message || String(err) });
        }
      });
    } else {
      const raw = await Promise.resolve(targetBridge.createVaultDocument(suggestedName));
      clearFileSystemDialogActive();
      if (!raw) return { ok: false, cancelled: true };
      return typeof raw === 'string' ? JSON.parse(raw) : raw;
    }
  } finally {
    clearFileSystemDialogActive();
  }
}

// ==========================================
// Section 6 — [FileSync] 500-Line Persistent Diagnostic Ring Buffer & Build Stamp
// ==========================================

declare const __APP_BUNDLE_HASH__: string | undefined;
declare const __APP_BUILD_TIME__: string | undefined;

export const FILESYNC_DIAG_OPEN_EVENT = 'rh-open-filesync-diagnostics';
export const FILESYNC_DIAG_UPDATED_EVENT = 'rh-filesync-diag-updated';
const FILESYNC_DIAG_STORAGE_KEY = 'rh_filesync_diag_ring_v2';
const FILESYNC_DIAG_LEGACY_SESSION_KEY = 'rh_filesync_diag_ring_v1';
export const MAX_FILESYNC_DIAG_LINES = 500;

export interface DiagnosticVaultCounts {
  products: number;
  archived: number;
  logs: number;
  tx: number;
  customers: number;
  tags: number;
}

export interface BuildStampInfo {
  bundleHash: string;
  buildTime: string;
  nativeBridgeVersion: string;
  nativePlatform: string;
  userAgent: string;
  origin: string;
  isSecureContext: boolean;
  isChromium: boolean;
  hasNativeAndroidSafBridge: boolean;
  bridgeMethods: Record<string, string>;
}

let fileSyncDiagRingBuffer: string[] = [];
let diagStoreRevisionCounter = 0;
let lastObservedDiagCounts: DiagnosticVaultCounts | null = null;
let logoTapTimestamps: number[] = [];
let isMirroringDiagToConsole = false;

function loadPersistedDiagRingBuffer(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const rawLocal = window.localStorage?.getItem(FILESYNC_DIAG_STORAGE_KEY);
    if (rawLocal) {
      const parsed = JSON.parse(rawLocal);
      if (Array.isArray(parsed)) {
        return parsed
          .filter((item): item is string => typeof item === 'string')
          .slice(-MAX_FILESYNC_DIAG_LINES);
      }
    }
  } catch {
    // ignore storage read error
  }
  try {
    const rawSession = window.sessionStorage?.getItem(
      FILESYNC_DIAG_LEGACY_SESSION_KEY
    );
    if (rawSession) {
      const parsed = JSON.parse(rawSession);
      if (Array.isArray(parsed)) {
        return parsed
          .filter((item): item is string => typeof item === 'string')
          .slice(-MAX_FILESYNC_DIAG_LINES);
      }
    }
  } catch {
    // ignore
  }
  return [];
}

function sanitizeDiagnosticLineForStorage(line: string): string {
  return String(line || '')
    .replace(/\{products:\d+,archived:\d+,logs:\d+,tx:\d+,customers:\d+,tags:\d+\}/g, '{counts:redacted}')
    .replace(/[A-Za-z]:\\[^\s"'`]+/g, '[redacted-path]')
    .replace(/\/(?:storage|sdcard|data|Users|home)\/[^\s"'`]+/g, '[redacted-path]');
}

function persistDiagRingBuffer(): void {
  if (typeof window === 'undefined') return;
  const sanitized = fileSyncDiagRingBuffer.map(sanitizeDiagnosticLineForStorage);
  const serialized = JSON.stringify(sanitized);
  try {
    window.localStorage?.setItem(FILESYNC_DIAG_STORAGE_KEY, serialized);
  } catch {
    // ignore quota errors
  }
  try {
    window.sessionStorage?.setItem(FILESYNC_DIAG_STORAGE_KEY, serialized);
  } catch {
    // ignore
  }
  try {
    window.dispatchEvent(new CustomEvent(FILESYNC_DIAG_UPDATED_EVENT));
  } catch {
    // ignore
  }
}

function formatDiagTimestamp(date = new Date()): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  const ms = String(date.getMilliseconds()).padStart(3, '0');
  return `${hh}:${mm}:${ss}.${ms}`;
}

export function computeDiagnosticVaultCounts(
  state?: ApothecaryState | null
): DiagnosticVaultCounts {
  const productsArr = Array.isArray(state?.products) ? state!.products : [];
  const activeCount = productsArr.filter((p) => !p.isArchived).length;
  const archivedCount = productsArr.filter((p) => Boolean(p.isArchived)).length;
  const logsCount = Array.isArray(state?.logs) ? state!.logs.length : 0;
  const txCount = Array.isArray(state?.transactions)
    ? state!.transactions.length
    : 0;
  const custCount = Array.isArray(state?.customers)
    ? state!.customers.length
    : 0;
  let tagInstances = 0;
  for (const p of productsArr) {
    if (Array.isArray(p.tags)) tagInstances += p.tags.length;
    if (Array.isArray(p.creationOptions))
      tagInstances += p.creationOptions.length;
  }
  return {
    products: activeCount,
    archived: archivedCount,
    logs: logsCount,
    tx: txCount,
    customers: custCount,
    tags: tagInstances,
  };
}

export function formatDiagnosticVaultCounts(c: DiagnosticVaultCounts): string {
  return `{products:${c.products},archived:${c.archived},logs:${c.logs},tx:${c.tx},customers:${c.customers},tags:${c.tags}}`;
}

export function appendFileSyncDiagnosticLog(rawLine: string): void {
  if (fileSyncDiagRingBuffer.length === 0) {
    const loaded = loadPersistedDiagRingBuffer();
    if (loaded.length > 0) {
      fileSyncDiagRingBuffer = loaded;
    }
  }
  const line = `[${formatDiagTimestamp()}] ${rawLine}`;
  fileSyncDiagRingBuffer.push(line);
  if (fileSyncDiagRingBuffer.length > MAX_FILESYNC_DIAG_LINES) {
    fileSyncDiagRingBuffer = fileSyncDiagRingBuffer.slice(
      fileSyncDiagRingBuffer.length - MAX_FILESYNC_DIAG_LINES
    );
  }
  persistDiagRingBuffer();
}

/**
 * Writes directly to the 500-entry persistent ring buffer AND mirrors to console
 * without depending on console wrapping. Zero vault plaintext may be passed.
 */
export function logFileSyncDiag(
  level: 'INFO' | 'WARN' | 'ERROR',
  tag: string,
  message: string
): void {
  const formatted = `[${level}] [FileSync][${tag}] ${message}`;
  appendFileSyncDiagnosticLog(formatted);
  isMirroringDiagToConsole = true;
  try {
    const consoleText = `[FileSync][${tag}] ${message}`;
    if (level === 'ERROR') {
      console.error(consoleText);
    } else if (level === 'WARN') {
      console.warn(consoleText);
    } else {
      console.info(consoleText);
    }
  } finally {
    isMirroringDiagToConsole = false;
  }
}

export function getFileSyncDiagnosticLogs(): string[] {
  if (fileSyncDiagRingBuffer.length === 0) {
    fileSyncDiagRingBuffer = loadPersistedDiagRingBuffer();
  }
  return [...fileSyncDiagRingBuffer];
}

export function getDiagnosticStoreRevision(): number {
  return diagStoreRevisionCounter;
}

export function clearFileSyncDiagnosticLogs(): void {
  fileSyncDiagRingBuffer = [];
  if (typeof window !== 'undefined') {
    try {
      window.localStorage?.removeItem(FILESYNC_DIAG_STORAGE_KEY);
      window.sessionStorage?.removeItem(FILESYNC_DIAG_STORAGE_KEY);
      window.sessionStorage?.removeItem(FILESYNC_DIAG_LEGACY_SESSION_KEY);
      window.dispatchEvent(new CustomEvent(FILESYNC_DIAG_UPDATED_EVENT));
    } catch {
      // ignore
    }
  }
}

export function openFileSyncDiagnosticsModal(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(FILESYNC_DIAG_OPEN_EVENT));
  }
}

export function recordDiagnosticLogoTap(): boolean {
  const now = Date.now();
  logoTapTimestamps = logoTapTimestamps.filter((t) => now - t <= 2500);
  logoTapTimestamps.push(now);
  if (logoTapTimestamps.length >= 5) {
    logoTapTimestamps = [];
    openFileSyncDiagnosticsModal();
    return true;
  }
  return false;
}

export function seedDiagnosticVaultBaseline(
  state: ApothecaryState,
  sourceLabel = 'unlock'
): void {
  const counts = computeDiagnosticVaultCounts(state);
  lastObservedDiagCounts = counts;
  logFileSyncDiag(
    'INFO',
    'Unlock',
    `source="${sourceLabel}" rev=${diagStoreRevisionCounter} counts=${formatDiagnosticVaultCounts(
      counts
    )}`
  );
}

export function recordStoreMutationDiagnostic(
  action: string,
  prevState: ApothecaryState | null | undefined,
  nextState: ApothecaryState,
  revBefore: number,
  revAfter: number
): void {
  const beforeCounts = prevState
    ? computeDiagnosticVaultCounts(prevState)
    : lastObservedDiagCounts || computeDiagnosticVaultCounts(nextState);
  const afterCounts = computeDiagnosticVaultCounts(nextState);
  diagStoreRevisionCounter = revAfter;
  lastObservedDiagCounts = afterCounts;
  logFileSyncDiag(
    'INFO',
    'Action',
    `action="${action}" rev=${revBefore}->${revAfter} countsBefore=${formatDiagnosticVaultCounts(
      beforeCounts
    )} countsAfter=${formatDiagnosticVaultCounts(afterCounts)}`
  );
}

(function installFileSyncConsoleInterceptor() {
  const g = typeof globalThis !== 'undefined' ? (globalThis as any) : null;
  if (!g || g.__RH_FILESYNC_CONSOLE_INTERCEPTOR_INSTALLED__) return;
  g.__RH_FILESYNC_CONSOLE_INTERCEPTOR_INSTALLED__ = true;

  fileSyncDiagRingBuffer = loadPersistedDiagRingBuffer();

  const levels: Array<'log' | 'info' | 'warn' | 'error'> = [
    'log',
    'info',
    'warn',
    'error',
  ];
  for (const level of levels) {
    const orig = console[level] ? console[level].bind(console) : null;
    if (!orig) continue;
    console[level] = (...args: any[]) => {
      if (!isMirroringDiagToConsole) {
        try {
          const text = args
            .map((a) => {
              if (typeof a === 'string') return a;
              try {
                return JSON.stringify(a);
              } catch {
                return String(a);
              }
            })
            .join(' ');
          if (text.includes('[FileSync]')) {
            appendFileSyncDiagnosticLog(`[${level.toUpperCase()}] ${text}`);
          }
        } catch {
          // ignore
        }
      }
      orig(...args);
    };
  }
})();


/**
 * Synchronously determines whether the browser's `window.showOpenFilePicker` / `window.showSaveFilePicker`
 * API is exposed for direct local disk file handle binding.
 */
export function canUseFileSystemAccessPicker(): boolean {
  if (typeof window === 'undefined') return false;
  if (isRunningInAndroidApk()) return false;
  return (
    typeof (window as any).showOpenFilePicker === 'function' ||
    typeof (window as any).showSaveFilePicker === 'function'
  );
}

/**
 * Synchronously resets and triggers a native `<input type="file">` element within the
 * active user gesture turn so Android WebView (`WebChromeClient.onShowFileChooser`),
 * Windows `.EXE`, and desktop/mobile browsers always open the system file picker dialog.
 */
export function triggerNativeFileInput(
  inputEl: HTMLInputElement | null | undefined
): boolean {
  if (!inputEl) return false;
  markFileSystemDialogActive(30000);
  try {
    inputEl.value = '';
  } catch {
    // ignore
  }
  try {
    inputEl.click();
    return true;
  } catch {
    return false;
  }
}

export interface PortableSyncEnvelope {
  magic: 'RE_VAULT_SYNC_V1';
  format?: 'RE_PORTABLE_VAULT_SYNC_V2';
  version: 1;
  app: 'Re';
  exportedAt: string;
  mode: 'portable_sync';
  state: ApothecaryState;
}

export interface FileSyncStatus {
  hasLiveFileHandle: boolean;
  linkedFileName: string | null;
  lastSyncedFilename: string | null;
  lastSyncedAt: string | null;
  autoFileSync: boolean;
  preferEncryptedExport: boolean;
}

export const CANONICAL_ACTIVE_VAULT_FILENAME = 'Re_Vault_Active.qvault.json';

/**
 * Strips OS-appended and incremental duplicate suffixes (such as `backup.qvault_01.json`,
 * `backup.qvault_1.json`, `backup (1).qvault.json`, `backup.qvault (2).json`, or `backup_01.qvault.json`)
 * back to the canonical base vault filename (`backup.qvault.json`) so Save in Place always
 * overwrites the single canonical file instead of propagating incremental duplicates.
 */
export function stripDuplicateVaultFilenameSuffix(
  rawFilename?: string | null
): string {
  const trimmed = String(rawFilename || '').trim();
  if (!trimmed) return CANONICAL_ACTIVE_VAULT_FILENAME;

  // Strip any leading folder path components
  const baseSegment = trimmed.split(/[/\\]/).pop()?.trim() || '';
  if (!baseSegment) return CANONICAL_ACTIVE_VAULT_FILENAME;

  let cleaned = baseSegment;

  // 1. Strip incremental or parenthetical suffixes inserted between `.qvault` / `.rhvault` and `.json`
  //    e.g., `backup.qvault_01.json`, `backup.qvault_1.json`, `backup.qvault (1).json`, `backup.qvault-2.json`
  cleaned = cleaned.replace(
    /\.(qvault|rhvault)(?:[_-]\d+|\s*\(\d+\))+\.json$/i,
    '.$1.json'
  );

  // 2. Strip trailing suffixes after `.json` / `.qvault` / `.rhvault`
  //    e.g., `backup.qvault.json_1`, `backup.qvault.json (1)`
  cleaned = cleaned.replace(
    /\.(qvault\.json|rhvault\.json|json|qvault|rhvault)(?:[_-]\d+|\s*\(\d+\))+$/i,
    '.$1'
  );

  // 3. Strip browser / OS DownloadManager parenthetical duplicate suffixes, `_copy`, and 1-to-3 digit
  //    incremental underscore suffixes immediately before `.qvault` / `.rhvault` / `.json`
  //    (while preserving ISO timestamped names like `2026-10-25T14-20.qvault.json`)
  let prevCleaned = '';
  while (cleaned && cleaned !== prevCleaned) {
    prevCleaned = cleaned;
    cleaned = cleaned.replace(
      /\s*\(\d+\)(?=(?:\.(?:qvault|rhvault))?(?:\.json)?$|\.(?:qvault|rhvault)$)/i,
      ''
    );
    cleaned = cleaned.replace(
      /(?:[_-]copy(?:[_-]\d{1,3})?|\s+copy(?:\s+\d{1,3})?)(?=\.(?:qvault|rhvault)(?:\.json)?$|\.json$)/i,
      ''
    );
    cleaned = cleaned.replace(
      /(?<![0-9T:-])[_-]\d{1,3}(?=\.(?:qvault|rhvault)(?:\.json)?$)/i,
      ''
    );
  }

  cleaned = cleaned.trim();
  if (!cleaned) return CANONICAL_ACTIVE_VAULT_FILENAME;

  if (
    cleaned.endsWith('.qvault.json') ||
    cleaned.endsWith('.rhvault.json') ||
    cleaned.endsWith('.json') ||
    cleaned.endsWith('.qvault') ||
    cleaned.endsWith('.rhvault')
  ) {
    return cleaned;
  }

  return `${cleaned}.qvault.json`;
}

export interface ActiveFileEncryptionContext {
  filename: string;
  password?: string;
  kdfLevel: 'standard' | 'high' | 'paranoid';
  passwordHint: string;
  securityMode: 'password_only' | 'password_plus_yubikey';
  wrapperFormat: 'quantum_envelope' | 'snapshot_wrapper';
  vaultIdHash?: string;
  monotonicRevision?: number;
  updatedAt: string;
}

export interface AndroidSafDocumentBinding {
  canonicalFilename: string;
  originalFilename: string;
  documentUri: string;
  persistedFlags: number; // 0x43 = FLAG_GRANT_READ_URI_PERMISSION | FLAG_GRANT_WRITE_URI_PERMISSION | FLAG_GRANT_PERSISTABLE_URI_PERMISSION
  flags: number;
  writeMode: 'wt'; // Truncate + write atomic overwrite mode
  boundAt: string;
  lastOverwrittenAt: string | null;
}

export const ANDROID_SAF_PERSISTENT_URI_KEY =
  're_android_saf_persistent_uri_v1';
export const ANDROID_SAF_PERSISTABLE_RW_FLAGS = 0x43;

let activeFileHandle: any = null;
let cachedIdbFileHandle: any = null;
let activeFileName: string | null = null;
let activeLiveLinkEnabled = false;
let lastFileSyncIso: string | null = null;
let latestInMemoryVaultState: ApothecaryState | null = null;
let activeFileEncryptionContext: ActiveFileEncryptionContext | null = null;
let activeAndroidSafBinding: AndroidSafDocumentBinding | null = null;
let lastCommittedFingerprintByFile: Record<string, string> = {};
let activeSaveCommitChain: Promise<any> = Promise.resolve();
let fileHandleWriteMutex: Promise<any> = Promise.resolve();

const FILE_SYNC_META_KEY = 're_local_file_sync_meta_v1';
const ACTIVE_FILE_ENCRYPTION_CTX_KEY = 're_active_file_encryption_ctx_v1';
const LIVE_LINKED_FILE_PAYLOAD_KEY = 're_live_linked_file_payload_v2';
export const PER_FILE_VAULT_REGISTRY_KEY =
  're_per_file_encrypted_vault_registry_v1';
const VAULT_VERSION_SEQ_KEY = 're_vault_version_seq_v1';
const IDB_DB_NAME = 're_vault_live_handle_idb_v1';
const IDB_STORE_NAME = 'handles';
const IDB_HANDLE_KEY = 'active_sync_handle';

/**
 * Binds and persists an Android Storage Access Framework (SAF) / Scoped Storage document URI
 * with read+write+persistable flags (`0x43`) and truncate-overwrite mode (`"wt"`), normalizing
 * any duplicate suffix back to the canonical base filename.
 */
export function bindAndroidSafDocumentUri(
  filename?: string | null,
  explicitUri?: string | null
): AndroidSafDocumentBinding {
  const originalFilename =
    String(filename || CANONICAL_ACTIVE_VAULT_FILENAME).trim() ||
    CANONICAL_ACTIVE_VAULT_FILENAME;
  const canonicalFilename = stripDuplicateVaultFilenameSuffix(originalFilename);
  const safeEncoded = encodeURIComponent(canonicalFilename);

  let resolvedUri = (explicitUri || '').trim();
  if (!resolvedUri && typeof window !== 'undefined') {
    const bridgeCandidates = [
      (window as any).RescriptingAndroidBridge,
      (window as any).AndroidNativeApp,
      (window as any).AndroidApkBridge,
    ];
    for (const bridge of bridgeCandidates) {
      if (!bridge) continue;
      for (const fn of ['getLastOpenedDocumentUri', 'getLastSafUri', 'getActiveDocumentUri']) {
        if (typeof bridge[fn] === 'function') {
          try {
            const candidate = String(bridge[fn]() || '').trim();
            if (candidate.startsWith('content://') || candidate.startsWith('file://')) {
              resolvedUri = candidate;
              break;
            }
          } catch {
            // ignore
          }
        }
      }
      if (resolvedUri) break;
    }
  }

  if (!resolvedUri) {
    resolvedUri = `content://com.android.externalstorage.documents/document/primary%3ADownload%2F${safeEncoded}`;
  }

  // Request persistable read/write permission on the SAF URI if exposed by the native container
  if (typeof window !== 'undefined') {
    const bridgeCandidates = [
      (window as any).RescriptingAndroidBridge,
      (window as any).AndroidNativeApp,
      (window as any).AndroidApkBridge,
    ];
    for (const bridge of bridgeCandidates) {
      if (bridge && typeof bridge.takePersistableUriPermission === 'function') {
        try {
          bridge.takePersistableUriPermission(resolvedUri, 0x03);
        } catch {
          // ignore
        }
      }
    }
  }

  const nowIso = new Date().toISOString();
  const binding: AndroidSafDocumentBinding = {
    canonicalFilename,
    originalFilename,
    documentUri: resolvedUri,
    persistedFlags: ANDROID_SAF_PERSISTABLE_RW_FLAGS,
    flags: ANDROID_SAF_PERSISTABLE_RW_FLAGS,
    writeMode: 'wt',
    boundAt: activeAndroidSafBinding?.boundAt || nowIso,
    lastOverwrittenAt: activeAndroidSafBinding?.lastOverwrittenAt || null,
  };

  activeAndroidSafBinding = binding;
  activeFileName = canonicalFilename;

  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(
        ANDROID_SAF_PERSISTENT_URI_KEY,
        JSON.stringify(binding)
      );
    } catch {
      // ignore
    }
  }

  return binding;
}

export function getBoundAndroidSafDocumentUri(
  filename?: string | null
): AndroidSafDocumentBinding | null {
  const requestedCanonical = filename
    ? stripDuplicateVaultFilenameSuffix(filename)
    : null;
  if (activeAndroidSafBinding) {
    if (
      !requestedCanonical ||
      normalizeVaultFilenameKey(activeAndroidSafBinding.canonicalFilename) ===
        normalizeVaultFilenameKey(requestedCanonical)
    ) {
      return activeAndroidSafBinding;
    }
  }
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(ANDROID_SAF_PERSISTENT_URI_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (
          parsed &&
          typeof parsed.canonicalFilename === 'string' &&
          typeof parsed.documentUri === 'string'
        ) {
          const flagsVal =
            typeof parsed.persistedFlags === 'number'
              ? parsed.persistedFlags
              : ANDROID_SAF_PERSISTABLE_RW_FLAGS;
          const normalized: AndroidSafDocumentBinding = {
            canonicalFilename: stripDuplicateVaultFilenameSuffix(
              parsed.canonicalFilename
            ),
            originalFilename:
              String(parsed.originalFilename || parsed.canonicalFilename),
            documentUri: parsed.documentUri,
            persistedFlags: flagsVal,
            flags: flagsVal,
            writeMode: 'wt',
            boundAt: String(parsed.boundAt || new Date().toISOString()),
            lastOverwrittenAt:
              typeof parsed.lastOverwrittenAt === 'string'
                ? parsed.lastOverwrittenAt
                : null,
          };
          if (
            !requestedCanonical ||
            normalizeVaultFilenameKey(normalized.canonicalFilename) ===
              normalizeVaultFilenameKey(requestedCanonical)
          ) {
            activeAndroidSafBinding = normalized;
            return normalized;
          }
        }
      }
    } catch {
      // ignore
    }
  }
  return null;
}

export function clearBoundAndroidSafDocumentUri(): void {
  activeAndroidSafBinding = null;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(ANDROID_SAF_PERSISTENT_URI_KEY);
    } catch {
      // ignore
    }
  }
}

export interface PerFileEncryptedVaultRecord {
  filename: string;
  normalizedKey: string;
  updatedAt: string;
  itemCount: number;
  payload: string;
}

const inMemoryPerFileRegistryFallback: Record<string, PerFileEncryptedVaultRecord> = {};

function normalizeVaultFilenameKey(filename?: string | null): string {
  const canonical = stripDuplicateVaultFilenameSuffix(
    filename || CANONICAL_ACTIVE_VAULT_FILENAME
  );
  return canonical.replace(/[^a-zA-Z0-9._-]/g, '_');
}

export function saveEncryptedPayloadToPerFileRegistry(
  filename: string,
  encryptedJson: string,
  itemCount = 0
): void {
  assertEncryptedVaultPayload(encryptedJson);
  const canonicalFilename = stripDuplicateVaultFilenameSuffix(filename);
  const key = normalizeVaultFilenameKey(canonicalFilename);
  const rawUnstrippedKey = String(filename || '')
    .trim()
    .replace(/[^a-zA-Z0-9._-]/g, '_');

  const entryRecord: PerFileEncryptedVaultRecord = {
    filename: canonicalFilename,
    normalizedKey: key,
    updatedAt: new Date().toISOString(),
    itemCount,
    payload: encryptedJson,
  };
  if (rawUnstrippedKey && rawUnstrippedKey !== key) {
    delete inMemoryPerFileRegistryFallback[rawUnstrippedKey];
  }
  inMemoryPerFileRegistryFallback[key] = entryRecord;
  try {
    const raw = window.localStorage?.getItem(PER_FILE_VAULT_REGISTRY_KEY) || '';
    const registry: Record<string, PerFileEncryptedVaultRecord> = raw
      ? JSON.parse(raw)
      : {};
    if (rawUnstrippedKey && rawUnstrippedKey !== key) {
      delete registry[rawUnstrippedKey];
    }
    // Also purge any older duplicate-suffixed entries that normalize to this same canonical key
    for (const existingKey of Object.keys(registry)) {
      const existingRec = registry[existingKey];
      if (
        existingKey !== key &&
        existingRec &&
        normalizeVaultFilenameKey(existingRec.filename) === key
      ) {
        delete registry[existingKey];
      }
    }
    registry[key] = entryRecord;
    // Cap registry at 12 distinct named files (sorted by most recent) to respect localStorage quota
    const entries = Object.values(registry).sort((a, b) =>
      String(b.updatedAt).localeCompare(String(a.updatedAt))
    );
    const trimmed: Record<string, PerFileEncryptedVaultRecord> = {};
    for (const entry of entries.slice(0, 12)) {
      if (entry && entry.normalizedKey && isQuantumEncryptedEnvelope(entry.payload)) {
        trimmed[entry.normalizedKey] = entry;
      }
    }
    window.localStorage.setItem(
      PER_FILE_VAULT_REGISTRY_KEY,
      JSON.stringify(trimmed)
    );
  } catch {
    // ignore storage quota errors
  }
}

export function loadEncryptedPayloadFromPerFileRegistry(
  filename?: string | null
): PerFileEncryptedVaultRecord | null {
  const key = normalizeVaultFilenameKey(filename);
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(PER_FILE_VAULT_REGISTRY_KEY);
      if (raw) {
        const registry = JSON.parse(raw) as Record<
          string,
          PerFileEncryptedVaultRecord
        >;
        const record = registry?.[key];
        if (
          record &&
          typeof record.payload === 'string' &&
          isQuantumEncryptedEnvelope(record.payload)
        ) {
          return record;
        }
      }
    } catch {
      // ignore
    }
  }
  const fallbackRecord = inMemoryPerFileRegistryFallback[key];
  if (
    fallbackRecord &&
    typeof fallbackRecord.payload === 'string' &&
    isQuantumEncryptedEnvelope(fallbackRecord.payload)
  ) {
    return fallbackRecord;
  }
  return null;
}

export function listSavedEncryptedVaultFiles(): Array<{
  filename: string;
  normalizedKey: string;
  updatedAt: string;
  itemCount: number;
}> {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(PER_FILE_VAULT_REGISTRY_KEY);
    if (!raw) return [];
    const registry = JSON.parse(raw) as Record<
      string,
      PerFileEncryptedVaultRecord
    >;
    return Object.values(registry || {})
      .filter((r) => r && typeof r.payload === 'string' && isQuantumEncryptedEnvelope(r.payload))
      .map(({ filename, normalizedKey, updatedAt, itemCount }) => ({
        filename: stripDuplicateVaultFilenameSuffix(filename),
        normalizedKey,
        updatedAt,
        itemCount: Number(itemCount) || 0,
      }))
      .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  } catch {
    return [];
  }
}

/**
 * Failsafe outbound cryptographic verification guard.
 * Guarantees that ZERO plaintext data is ever written to, or left unencrypted within,
 * any exported local file, live-linked sync target, or rolling backup snapshot.
 */
export function assertEncryptedVaultPayload(
  jsonPayload: string
): QuantumEncryptedEnvelope {
  const cleaned = String(jsonPayload || '').trim();
  if (!cleaned) {
    throw new Error(
      'ZERO_PLAINTEXT_VIOLATION: Refusing to write empty vault payload.'
    );
  }

  let parsedRaw: any;
  try {
    parsedRaw = JSON.parse(cleaned);
  } catch {
    throw new Error(
      'ZERO_PLAINTEXT_VIOLATION: Payload is not valid encrypted envelope JSON.'
    );
  }

  // Strictly forbid any raw plaintext state fields or portable_sync envelopes at the root level
  if (
    parsedRaw &&
    typeof parsedRaw === 'object' &&
    (Array.isArray(parsedRaw.products) ||
      Array.isArray(parsedRaw.customers) ||
      Array.isArray(parsedRaw.transactions) ||
      Array.isArray(parsedRaw.logs) ||
      parsedRaw.mode === 'portable_sync' ||
      parsedRaw.magic === 'RE_VAULT_SYNC_V1' ||
      parsedRaw.state !== undefined)
  ) {
    throw new Error(
      'ZERO_PLAINTEXT_VIOLATION: Plaintext vault state detected in outbound payload. Export blocked.'
    );
  }

  const envelope = isQuantumEncryptedEnvelope(cleaned);
  if (
    !envelope ||
    envelope.format !== 'RESCRIPTING_HOUSE_QUANTUM_VAULT' ||
    typeof envelope.ciphertext !== 'string' ||
    envelope.ciphertext.length < 16 ||
    typeof envelope.payloadCommitment !== 'string' ||
    !Array.isArray(envelope.keySlots) ||
    envelope.keySlots.length === 0
  ) {
    throw new Error(
      'ZERO_PLAINTEXT_VIOLATION: Outbound payload is not a verified RESCRIPTING_HOUSE_QUANTUM_VAULT encrypted envelope.'
    );
  }

  return envelope;
}

// ==========================================
// Diagnostic File I/O Error Logger & Desktop Loopback Constants
// ==========================================

export type FileIoOperationName =
  | 'queryPermission'
  | 'requestPermission'
  | 'createWritable'
  | 'write'
  | 'close'
  | 'abort'
  | 'androidSafBridge';

export interface FileIoDiagnosticEntry {
  operation: FileIoOperationName;
  errorName: string;
  errorMessage: string;
  timestamp: string;
}

let lastFileIoDiagnostic: FileIoDiagnosticEntry | null = null;

function logFileIoError(
  operation: FileIoOperationName,
  err: unknown
): FileIoDiagnosticEntry {
  const errorName =
    err &&
    typeof err === 'object' &&
    'name' in err &&
    typeof (err as any).name === 'string' &&
    (err as any).name
      ? (err as any).name
      : 'Error';
  const errorMessage =
    err &&
    typeof err === 'object' &&
    'message' in err &&
    typeof (err as any).message === 'string' &&
    (err as any).message
      ? (err as any).message
      : String(err ?? 'Unknown file I/O error');
  const entry: FileIoDiagnosticEntry = {
    operation,
    errorName,
    errorMessage,
    timestamp: new Date().toISOString(),
  };
  lastFileIoDiagnostic = entry;
  console.error(
    `[FileSync][FSAA] ${operation} failed — err.name="${errorName}" err.message="${errorMessage}"`
  );
  return entry;
}

export function getLastFileIoDiagnostic(): FileIoDiagnosticEntry | null {
  return lastFileIoDiagnostic;
}

/**
 * Strictly detects the presence of the native Android SAF / APK file bridge.
 * Platform branch selection in the write queue MUST use this function,
 * never the presence or absence of a desktop FileSystemFileHandle.
 */
export function hasNativeAndroidSafBridge(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as any;
  const bridges = [
    w.VaultBridge,
    w.AndroidSafBridge,
    w.RescriptingAndroidBridge,
    w.AndroidApkBridge,
    w.AndroidNativeApp,
    w.Android,
  ];
  for (const bridge of bridges) {
    if (!bridge || typeof bridge !== 'object') continue;
    if (
      typeof bridge.pickVaultDocument === 'function' ||
      typeof bridge.createVaultDocument === 'function' ||
      typeof bridge.getBoundVault === 'function' ||
      typeof bridge.writeVault === 'function' ||
      typeof bridge.overwriteSafDocumentUri === 'function' ||
      typeof bridge.writeSafDocumentTruncate === 'function' ||
      typeof bridge.overwriteLocalVaultFile === 'function' ||
      typeof bridge.writeVaultFile === 'function' ||
      typeof bridge.saveFileToDownloads === 'function' ||
      typeof bridge.saveBase64FileToDownloads === 'function'
    ) {
      return true;
    }
  }
  return false;
}

export interface LauncherOriginCapabilityReport {
  origin: string;
  isSecureContext: boolean;
  typeofShowSaveFilePicker: string;
  typeofShowOpenFilePicker: string;
  isChromiumBrowser: boolean;
  hasNativeAndroidSafBridge: boolean;
  userAgent: string;
}

export function verifyLauncherOriginAndFileCapabilities(): LauncherOriginCapabilityReport {
  const origin =
    typeof window !== 'undefined' && window.location
      ? window.location.origin
      : 'unknown';
  const isSecureContext =
    typeof window !== 'undefined' ? Boolean(window.isSecureContext) : false;
  const typeofShowSaveFilePicker =
    typeof window !== 'undefined'
      ? typeof (window as any).showSaveFilePicker
      : 'undefined';
  const typeofShowOpenFilePicker =
    typeof window !== 'undefined'
      ? typeof (window as any).showOpenFilePicker
      : 'undefined';
  const ua =
    typeof navigator !== 'undefined' ? String(navigator.userAgent || '') : '';
  const uaDataBrands =
    typeof navigator !== 'undefined' &&
    (navigator as any).userAgentData &&
    Array.isArray((navigator as any).userAgentData.brands)
      ? (navigator as any).userAgentData.brands
          .map((b: any) => String(b?.brand || ''))
          .join(' ')
      : '';
  const isChromiumBrowser =
    /Chrome|Chromium|Edg\//i.test(ua) ||
    /Chromium|Google Chrome|Microsoft Edge/i.test(uaDataBrands);
  const safBridge = hasNativeAndroidSafBridge();

  return {
    origin,
    isSecureContext,
    typeofShowSaveFilePicker,
    typeofShowOpenFilePicker,
    isChromiumBrowser,
    hasNativeAndroidSafBridge: safBridge,
    userAgent: ua,
  };
}

/**
 * Section 0.4 — Returns the full build stamp and bridge capability map.
 */
export function getBuildStampInfo(): BuildStampInfo {
  const cap = verifyLauncherOriginAndFileCapabilities();
  const bundleHash =
    typeof __APP_BUNDLE_HASH__ !== 'undefined' && __APP_BUNDLE_HASH__
      ? __APP_BUNDLE_HASH__
      : 'dev-local';
  const buildTime =
    typeof __APP_BUILD_TIME__ !== 'undefined' && __APP_BUILD_TIME__
      ? __APP_BUILD_TIME__
      : 'dev-local';

  let nativeBridgeVersion = 'none';
  let nativePlatform = 'web';
  const bridgeMethods: Record<string, string> = {
    getVersion: 'undefined',
    getPlatform: 'undefined',
    isApk: 'undefined',
    isFlagSecureActive: 'undefined',
    saveFileToDownloads: 'undefined',
    saveBase64FileToDownloads: 'undefined',
    pickVaultDocument: 'undefined',
    createVaultDocument: 'undefined',
    getBoundVault: 'undefined',
    writeVault: 'undefined',
    overwriteSafDocumentUri: 'undefined',
    writeSafDocumentTruncate: 'undefined',
    showOpenFilePicker: cap.typeofShowOpenFilePicker,
    showSaveFilePicker: cap.typeofShowSaveFilePicker,
  };

  if (typeof window !== 'undefined') {
    const w = window as any;
    const bridgeCandidates = [
      w.VaultBridge,
      w.AndroidSafBridge,
      w.RescriptingAndroidBridge,
      w.AndroidApkBridge,
      w.AndroidNativeApp,
      w.Android,
    ];
    for (const b of bridgeCandidates) {
      if (!b || typeof b !== 'object') continue;
      if (nativeBridgeVersion === 'none' && typeof b.getBridgeVersion === 'function') {
        try {
          nativeBridgeVersion = String(b.getBridgeVersion() || 'unknown');
        } catch {
          nativeBridgeVersion = 'error';
        }
      }
      if (nativeBridgeVersion === 'none' && typeof b.getVersion === 'function') {
        try {
          nativeBridgeVersion = String(b.getVersion() || 'unknown');
        } catch {
          nativeBridgeVersion = 'error';
        }
      }
      if (nativePlatform === 'web' && typeof b.getPlatform === 'function') {
        try {
          nativePlatform = String(b.getPlatform() || 'android-apk');
        } catch {
          nativePlatform = 'android-apk';
        }
      }
      for (const methodName of Object.keys(bridgeMethods)) {
        if (
          methodName === 'showOpenFilePicker' ||
          methodName === 'showSaveFilePicker'
        ) {
          continue;
        }
        if (bridgeMethods[methodName] === 'undefined' && methodName in b) {
          bridgeMethods[methodName] = typeof b[methodName];
        }
      }
    }
  }

  return {
    bundleHash,
    buildTime,
    nativeBridgeVersion,
    nativePlatform,
    userAgent: cap.userAgent,
    origin: cap.origin,
    isSecureContext: cap.isSecureContext,
    isChromium: cap.isChromiumBrowser,
    hasNativeAndroidSafBridge: cap.hasNativeAndroidSafBridge,
    bridgeMethods,
  };
}

export type DesktopSaveUiStatusType =
  | 'idle'
  | 'saved'
  | 'permission-required'
  | 'error';

export interface DesktopSaveUiStatusDetail {
  status: DesktopSaveUiStatusType;
  filename?: string;
  error?: string;
  updatedAt: string;
}

let currentDesktopSaveUiStatus: DesktopSaveUiStatusDetail = {
  status: 'idle',
  updatedAt: new Date().toISOString(),
};

export function getCurrentDesktopSaveUiStatus(): DesktopSaveUiStatusDetail {
  return currentDesktopSaveUiStatus;
}

export function dispatchDesktopSaveUiStatus(detail: {
  status: DesktopSaveUiStatusType;
  filename?: string;
  error?: string;
}): void {
  const fullDetail: DesktopSaveUiStatusDetail = {
    ...detail,
    updatedAt: new Date().toISOString(),
  };
  currentDesktopSaveUiStatus = fullDetail;
  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(
        new CustomEvent('rh-vault-save-status', { detail: fullDetail })
      );
    } catch {
      // ignore
    }
  }
}

export const DESKTOP_LOOPBACK_FIXED_PORT = 49871;

// ==========================================
// IndexedDB FileSystemFileHandle Persistence & Session-Scoped Module Hydration
// ==========================================

const GLOBAL_ACTIVE_FILE_HANDLE_KEY = '__RH_ACTIVE_VAULT_FILE_HANDLE__';
const GLOBAL_LEGACY_FILE_HANDLE_KEY = '__VAULT_ACTIVE_FILE_HANDLE__';
// Session-scoped module handle hydrated from IndexedDB at page boot.
// Desktop permission is lost on every reload and launcher restart; never assume a globalThis singleton survives reloads.
let preloadedVaultFileHandle: any = null;
let isPinnedHandleVerifiedReadWrite = false;
let isAndroidSafTargetVerifiedInSession = false;
let isDesktopLauncherBoundFileVerified = false;
let bootHydrationPromise: Promise<any | null> | null = null;
let inFlightSynchronousPermissionPromise: Promise<boolean> | null = null;
let inFlightSynchronousHandleBindPromise: Promise<any | null> | null = null;

interface BoundHandleVerifiedReadCache {
  handle: any;
  filename: string;
  rawText: string;
  envelope: QuantumEncryptedEnvelope | null;
  unencryptedState: ApothecaryState | null;
  sizeBytes: number;
  lastModifiedIso: string;
  cachedAtMs: number;
}

let lastBoundHandleVerifiedReadCache: BoundHandleVerifiedReadCache | null = null;
let lastSynchronousPermissionAttempt: { handle: any; atMs: number } | null = null;

export function clearBoundHandleVerifiedReadCache(): void {
  lastBoundHandleVerifiedReadCache = null;
  lastSynchronousPermissionAttempt = null;
}

function hasVerifiedBoundReadSessionForHandle(handle: any): boolean {
  return Boolean(
    handle &&
      lastBoundHandleVerifiedReadCache &&
      lastBoundHandleVerifiedReadCache.handle === handle &&
      (lastBoundHandleVerifiedReadCache.envelope ||
        lastBoundHandleVerifiedReadCache.unencryptedState)
  );
}

function wasReadWritePromptRecentlyAttemptedForHandle(
  handle: any,
  windowMs = 2500
): boolean {
  return Boolean(
    handle &&
      lastSynchronousPermissionAttempt &&
      lastSynchronousPermissionAttempt.handle === handle &&
      Date.now() - lastSynchronousPermissionAttempt.atMs < windowMs
  );
}

try {
  registerEphemeralStagingBufferScrubber(() => {
    clearBoundHandleVerifiedReadCache();
  });
} catch {
  // Ignore scrubber registration errors during isolated module tests
}

/**
 * Retrieves the active FileSystemFileHandle in module-level memory (`preloadedVaultFileHandle`).
 */
export function getPinnedActiveFileHandle(): any | null {
  const g = typeof globalThis !== 'undefined' ? (globalThis as any) : null;
  const globalHandle = g
    ? g[GLOBAL_ACTIVE_FILE_HANDLE_KEY] || g[GLOBAL_LEGACY_FILE_HANDLE_KEY] || null
    : null;

  if (globalHandle && globalHandle !== preloadedVaultFileHandle) {
    isPinnedHandleVerifiedReadWrite = false;
    if (
      lastBoundHandleVerifiedReadCache &&
      lastBoundHandleVerifiedReadCache.handle !== globalHandle
    ) {
      lastBoundHandleVerifiedReadCache = null;
    }
    if (
      lastSynchronousPermissionAttempt &&
      lastSynchronousPermissionAttempt.handle !== globalHandle
    ) {
      lastSynchronousPermissionAttempt = null;
    }
    preloadedVaultFileHandle = globalHandle;
    activeFileHandle = globalHandle;
    cachedIdbFileHandle = globalHandle;
    return globalHandle;
  }

  const resolved =
    preloadedVaultFileHandle ||
    activeFileHandle ||
    cachedIdbFileHandle ||
    globalHandle ||
    null;
  if (resolved) {
    preloadedVaultFileHandle = resolved;
    activeFileHandle = resolved;
    cachedIdbFileHandle = resolved;
    if (g) {
      g[GLOBAL_ACTIVE_FILE_HANDLE_KEY] = resolved;
      g[GLOBAL_LEGACY_FILE_HANDLE_KEY] = resolved;
    }
  }
  return resolved;
}

export function pinActiveFileHandleInMemory(
  handle: any | null,
  explicitClear = false
): any | null {
  const g = typeof globalThis !== 'undefined' ? (globalThis as any) : null;
  if (handle) {
    if (preloadedVaultFileHandle !== handle && activeFileHandle !== handle) {
      isPinnedHandleVerifiedReadWrite = false;
      if (
        lastBoundHandleVerifiedReadCache &&
        lastBoundHandleVerifiedReadCache.handle !== handle
      ) {
        lastBoundHandleVerifiedReadCache = null;
      }
      if (
        lastSynchronousPermissionAttempt &&
        lastSynchronousPermissionAttempt.handle !== handle
      ) {
        lastSynchronousPermissionAttempt = null;
      }
    }
    preloadedVaultFileHandle = handle;
    activeFileHandle = resolvedHandleOrSame(handle);
    cachedIdbFileHandle = handle;
    if (g) {
      g[GLOBAL_ACTIVE_FILE_HANDLE_KEY] = handle;
      g[GLOBAL_LEGACY_FILE_HANDLE_KEY] = handle;
    }
    return handle;
  }
  if (explicitClear) {
    preloadedVaultFileHandle = null;
    activeFileHandle = null;
    cachedIdbFileHandle = null;
    isPinnedHandleVerifiedReadWrite = false;
    inFlightSynchronousPermissionPromise = null;
    inFlightSynchronousHandleBindPromise = null;
    clearBoundHandleVerifiedReadCache();
    if (g) {
      delete g[GLOBAL_ACTIVE_FILE_HANDLE_KEY];
      delete g[GLOBAL_LEGACY_FILE_HANDLE_KEY];
    }
    return null;
  }
  return getPinnedActiveFileHandle();
}

function resolvedHandleOrSame(h: any): any {
  return h;
}

/**
 * When a user selects a file via `<input type="file">` fallback, ensures any stale
 * `FileSystemFileHandle` pointing to a DIFFERENT filename is cleared so the next
 * unlock/save gesture prompts `showSaveFilePicker` for the newly imported file.
 */
export function clearStaleFileHandleIfFilenameMismatch(
  incomingFilename?: string | null
): void {
  const cleanIncoming = stripDuplicateVaultFilenameSuffix(incomingFilename);
  if (!cleanIncoming) return;
  const currentPinned = getPinnedActiveFileHandle();
  if (currentPinned && currentPinned.name) {
    const cleanPinned = stripDuplicateVaultFilenameSuffix(currentPinned.name);
    if (
      normalizeVaultFilenameKey(cleanPinned) !==
      normalizeVaultFilenameKey(cleanIncoming)
    ) {
      pinActiveFileHandleInMemory(null, true);
      clearFileHandleFromIndexedDb().catch(() => {});
    }
  }
}

const BOUNDED_BROWSER_STORAGE_TIMEOUT_MS = 800;
const BOUNDED_PERMISSION_REQUEST_TIMEOUT_MS = 750;
const BOUNDED_INTERACTIVE_PERMISSION_PROMPT_TIMEOUT_MS = 15000;
const BOUNDED_FILE_HANDLE_READ_TIMEOUT_MS = 1200;
const FALLBACK_FILE_PICKER_NO_BLUR_WATCHDOG_MS = 1500;

async function withBoundedStorageTimeout<T>(
  operation: () => Promise<T>,
  fallbackValue: T,
  timeoutMs = BOUNDED_BROWSER_STORAGE_TIMEOUT_MS
): Promise<T> {
  return new Promise<T>((resolve) => {
    let settled = false;
    const finish = (val: T) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(val);
    };
    const timer = setTimeout(() => finish(fallbackValue), timeoutMs);
    try {
      operation().then(
        (res) => finish(res),
        () => finish(fallbackValue)
      );
    } catch {
      finish(fallbackValue);
    }
  });
}

async function raceWithTimeoutOrReject<T>(
  operation: () => Promise<T>,
  timeoutMs: number,
  timeoutLabel: string
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      const err = new Error(`${timeoutLabel} timed out after ${timeoutMs}ms`);
      err.name = 'TimeoutError';
      reject(err);
    }, timeoutMs);
    try {
      Promise.resolve(operation()).then(
        (res) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          resolve(res);
        },
        (err) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          reject(err);
        }
      );
    } catch (err) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(err);
    }
  });
}

function extractBoundPayloadFromPreflight(rawText: string): {
  env: QuantumEncryptedEnvelope | null;
  unenc: ApothecaryState | null;
  normalizedRawText: string;
  error?: string;
} {
  const preflight = inspectVaultPayloadPreflight(rawText);
  if (preflight.kind === 'encrypted-envelope') {
    return {
      env: preflight.envelope,
      unenc: null,
      normalizedRawText: preflight.rawText,
    };
  }
  if (preflight.kind === 'plaintext-vault-json') {
    return {
      env: null,
      unenc: preflight.state,
      normalizedRawText: preflight.rawText,
    };
  }
  return {
    env: null,
    unenc: null,
    normalizedRawText: preflight.rawText,
    error: preflight.kind === 'invalid' ? preflight.error : 'Vault file is empty.',
  };
}

export async function saveFileHandleToIndexedDb(handle: any): Promise<void> {
  if (handle) {
    pinActiveFileHandleInMemory(handle);
  }
  if (
    typeof window === 'undefined' ||
    typeof indexedDB === 'undefined' ||
    !handle
  ) {
    return;
  }
  await withBoundedStorageTimeout<void>(
    () =>
      new Promise<void>((resolve) => {
        let done = false;
        const finish = (dbToClose?: IDBDatabase | null) => {
          if (done) return;
          done = true;
          if (dbToClose) {
            try {
              dbToClose.close();
            } catch {
              // ignore close errors
            }
          }
          resolve();
        };
        const req = indexedDB.open(IDB_DB_NAME, 1);
        req.onblocked = () => finish();
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE_NAME)) {
            db.createObjectStore(IDB_STORE_NAME);
          }
        };
        req.onsuccess = () => {
          const db = req.result;
          try {
            const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
            tx.oncomplete = () => finish(db);
            tx.onerror = () => finish(db);
            tx.onabort = () => finish(db);
            const putReq = tx.objectStore(IDB_STORE_NAME).put(handle, IDB_HANDLE_KEY);
            putReq.onerror = () => finish(db);
          } catch {
            finish(db);
          }
        };
        req.onerror = () => finish();
      }),
    undefined,
    BOUNDED_BROWSER_STORAGE_TIMEOUT_MS
  );
}

async function loadFileHandleFromIndexedDb(forceReload = false): Promise<any | null> {
  if (!forceReload) {
    const existingPinned = getPinnedActiveFileHandle();
    if (existingPinned) {
      return existingPinned;
    }
  }
  if (typeof window === 'undefined' || typeof indexedDB === 'undefined') {
    return null;
  }
  return withBoundedStorageTimeout<any | null>(
    () =>
      new Promise<any | null>((resolve) => {
        let done = false;
        const finish = (val: any | null, dbToClose?: IDBDatabase | null) => {
          if (done) return;
          done = true;
          if (dbToClose) {
            try {
              dbToClose.close();
            } catch {
              // ignore close errors
            }
          }
          resolve(val);
        };
        const req = indexedDB.open(IDB_DB_NAME, 1);
        req.onblocked = () => finish(null);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE_NAME)) {
            db.createObjectStore(IDB_STORE_NAME);
          }
        };
        req.onsuccess = () => {
          const db = req.result;
          try {
            const tx = db.transaction(IDB_STORE_NAME, 'readonly');
            tx.onabort = () => finish(null, db);
            tx.onerror = () => finish(null, db);
            const getReq = tx.objectStore(IDB_STORE_NAME).get(IDB_HANDLE_KEY);
            getReq.onsuccess = () => {
              const res = getReq.result || null;
              if (res) {
                pinActiveFileHandleInMemory(res);
              }
              finish(res, db);
            };
            getReq.onerror = () => finish(null, db);
          } catch {
            finish(null, db);
          }
        };
        req.onerror = () => finish(null);
      }),
    null,
    BOUNDED_BROWSER_STORAGE_TIMEOUT_MS
  );
}

async function clearFileHandleFromIndexedDb(): Promise<void> {
  pinActiveFileHandleInMemory(null, true);
  if (typeof window === 'undefined' || typeof indexedDB === 'undefined') {
    return;
  }
  await withBoundedStorageTimeout<void>(
    () =>
      new Promise<void>((resolve) => {
        let done = false;
        const finish = (dbToClose?: IDBDatabase | null) => {
          if (done) return;
          done = true;
          if (dbToClose) {
            try {
              dbToClose.close();
            } catch {
              // ignore close errors
            }
          }
          resolve();
        };
        const req = indexedDB.open(IDB_DB_NAME, 1);
        req.onblocked = () => finish();
        req.onsuccess = () => {
          const db = req.result;
          try {
            if (db.objectStoreNames.contains(IDB_STORE_NAME)) {
              const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
              tx.oncomplete = () => finish(db);
              tx.onerror = () => finish(db);
              tx.onabort = () => finish(db);
              tx.objectStore(IDB_STORE_NAME).delete(IDB_HANDLE_KEY);
            } else {
              finish(db);
            }
          } catch {
            finish(db);
          }
        };
        req.onerror = () => finish();
      }),
    undefined,
    BOUNDED_BROWSER_STORAGE_TIMEOUT_MS
  );
}

/**
 * Hydrates the stored FileSystemFileHandle from IndexedDB at page boot into module scope.
 * Emits the Section 0.4 Boot Build Stamp via `logFileSyncDiag`.
 */
export function hydrateStoredFileHandleAtBoot(): Promise<any | null> {
  if (bootHydrationPromise) {
    return bootHydrationPromise;
  }
  const stamp = getBuildStampInfo();
  const bridgeSummary = Object.entries(stamp.bridgeMethods)
    .map(([k, v]) => `${k}="${v}"`)
    .join(' ');

  logFileSyncDiag(
    'INFO',
    'Boot',
    `bundleHash="${stamp.bundleHash}" buildTime="${stamp.buildTime}" nativeBridgeVersion="${stamp.nativeBridgeVersion}" nativePlatform="${stamp.nativePlatform}" Origin="${stamp.origin}" isSecureContext=${stamp.isSecureContext} isChromium=${stamp.isChromium} hasNativeAndroidSafBridge=${stamp.hasNativeAndroidSafBridge} userAgent="${stamp.userAgent}" methods={${bridgeSummary}}`
  );

  if (
    typeof window !== 'undefined' &&
    !stamp.hasNativeAndroidSafBridge &&
    stamp.bridgeMethods.showSaveFilePicker !== 'function'
  ) {
    logFileSyncDiag(
      'WARN',
      'Boot',
      `Non-Chromium browser or missing File System Access API detected (isChromium=${stamp.isChromium}, typeof showSaveFilePicker="${stamp.bridgeMethods.showSaveFilePicker}"). Direct FileSystemFileHandle auto-save requires a Chromium-based browser.`
    );
  }

  if (stamp.hasNativeAndroidSafBridge) {
    const w = typeof window !== 'undefined' ? (window as any) : null;
    const bridge =
      w?.AndroidSafBridge ||
      w?.RescriptingAndroidBridge ||
      w?.AndroidApkBridge ||
      w?.AndroidNativeApp ||
      null;
    if (bridge && typeof bridge.getBoundVault === 'function') {
      try {
        const rawBound = bridge.getBoundVault();
        logFileSyncDiag(
          'INFO',
          'Boot',
          `Android bridge.getBoundVault() => ${
            typeof rawBound === 'string' ? rawBound : JSON.stringify(rawBound)
          }`
        );
      } catch (err: any) {
        logFileSyncDiag(
          'ERROR',
          'Boot',
          `Android bridge.getBoundVault() threw: ${err?.name || 'Error'}: ${
            err?.message || String(err)
          }`
        );
      }
    } else {
      logFileSyncDiag(
        'WARN',
        'Boot',
        `Android APK native bridge (${stamp.nativeBridgeVersion}) does not expose getBoundVault/pickVaultDocument/createVaultDocument/writeVault in classes.dex.`
      );
    }
  }

  if (typeof window === 'undefined' || typeof indexedDB === 'undefined') {
    bootHydrationPromise = Promise.resolve(null);
    return bootHydrationPromise;
  }

  bootHydrationPromise = loadFileHandleFromIndexedDb(true)
    .then(async (handle) => {
      if (handle) {
        isPinnedHandleVerifiedReadWrite = false;
        pinActiveFileHandleInMemory(handle);
        const hName = stripDuplicateVaultFilenameSuffix(
          handle.name || CANONICAL_ACTIVE_VAULT_FILENAME
        );
        recordFileSyncMeta(hName, true);
        logFileSyncDiag(
          'INFO',
          'Boot',
          `Hydrated FileSystemFileHandle from IndexedDB into module scope: "${hName}"`
        );
        if (typeof handle.queryPermission === 'function') {
          try {
            const status = await handle.queryPermission({ mode: 'readwrite' });
            logFileSyncDiag(
              'INFO',
              'Boot',
              `Startup queryPermission({ mode: 'readwrite' }) => "${status}" (${hName})`
            );
            isPinnedHandleVerifiedReadWrite = status === 'granted';
          } catch (err) {
            logFileIoError('queryPermission', err);
            isPinnedHandleVerifiedReadWrite = false;
          }
        }
        return handle;
      }
      logFileSyncDiag(
        'INFO',
        'Boot',
        `No stored FileSystemFileHandle found in IndexedDB for origin "${stamp.origin}".`
      );
      return null;
    })
    .catch((err) => {
      logFileIoError('queryPermission', err);
      return null;
    });

  return bootHydrationPromise;
}

if (typeof window !== 'undefined') {
  hydrateStoredFileHandleAtBoot();
}

function hasActiveUserGestureActivation(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = (navigator as any).userActivation;
  return Boolean(ua && ua.isActive === true);
}

// ==========================================
// Section 2 & Section 3 — Mandatory File Binding Gate, Single Source of Truth & Legacy Migration
// ==========================================

export type BoundVaultGateState = 'bound-present' | 'bound-missing' | 'unbound';

export interface BoundVaultLoginStatus {
  gateState: BoundVaultGateState;
  platform: 'android' | 'desktop';
  displayName: string | null;
  decodedPath: string | null;
  sizeBytes: number | null;
  lastModifiedIso: string | null;
  permissionState: 'granted' | 'prompt' | 'denied' | 'android-saf' | 'none';
  envelope: QuantumEncryptedEnvelope | null;
  unencryptedState: ApothecaryState | null;
  hasLegacyDeviceVault: boolean;
  error?: string;
}

function decodeSafDocumentPathForDisplay(uriOrName: string, fallbackName: string): string {
  const raw = String(uriOrName || '').trim();
  if (!raw) return fallbackName;
  try {
    const decoded = decodeURIComponent(raw);
    const primaryMatch = decoded.match(/primary:(.+)$/i);
    if (primaryMatch && primaryMatch[1]) {
      return primaryMatch[1];
    }
    const docMatch = decoded.match(/document\/([^/?#]+)$/i);
    if (docMatch && docMatch[1]) {
      return docMatch[1];
    }
    return decoded;
  } catch {
    return raw || fallbackName;
  }
}

export function hasLegacyUnboundDeviceVaultEnvelope(): boolean {
  const env = loadLocalEncryptedVaultEnvelope();
  return Boolean(env && isQuantumEncryptedEnvelope(env));
}

/**
 * Purges legacy localStorage and OPFS vault copies AFTER a bound vault file is
 * verified or migrated (Section 3: After binding, no vault data is stored outside the bound file).
 */
export async function purgeLegacyUnboundVaultStorage(): Promise<void> {
  if (typeof window !== 'undefined' && window.localStorage) {
    const keysToRemove = [
      'rh_local_quantum_encrypted_vault_v4',
      're_quantum_encrypted_vault_envelope_v2',
      're_quantum_encrypted_vault_envelope_v1',
      'apothecary_tracker_state_v7',
      'apothecary_tracker_v2',
    ];
    for (const k of keysToRemove) {
      try {
        window.localStorage.removeItem(k);
      } catch {
        // ignore
      }
    }
  }
  if (typeof window !== 'undefined' && window.sessionStorage) {
    for (const sk of [
      'rh_quantum_vault_session_secret_v4',
      ACTIVE_FILE_ENCRYPTION_CTX_KEY,
    ]) {
      try {
        window.sessionStorage.removeItem(sk);
      } catch {
        // ignore
      }
    }
  }
  purgePlaintextFromLocalDisk();

  if (
    typeof navigator !== 'undefined' &&
    navigator.storage &&
    typeof navigator.storage.getDirectory === 'function'
  ) {
    await withBoundedStorageTimeout<void>(
      async () => {
        const rootDir = await navigator.storage.getDirectory();
        const canonicalKey = normalizeVaultFilenameKey(
          CANONICAL_ACTIVE_VAULT_FILENAME
        );
        if (typeof (rootDir as any).removeEntry === 'function') {
          await (rootDir as any).removeEntry(canonicalKey).catch(() => {});
        }
      },
      undefined,
      BOUNDED_BROWSER_STORAGE_TIMEOUT_MS
    );
  }
  logFileSyncDiag(
    'INFO',
    'Bind',
    'Purged legacy unbound localStorage/OPFS vault envelopes; bound file is sole source of truth.'
  );
}

export interface DesktopFallbackBoundEnvelopeSession {
  filename: string;
  rawText: string;
  envelope: QuantumEncryptedEnvelope;
  sizeBytes: number;
  lastModifiedIso: string;
}

// Holds strictly assertEncryptedVaultPayload-verified ciphertext envelopes selected via
// `<input type="file">` fallback when `showOpenFilePicker` / `showSaveFilePicker` is blocked
// (e.g., cross-origin desktop preview iframes or non-FSAA desktop browsers). Zero plaintext.
let desktopFallbackBoundEnvelopeSession: DesktopFallbackBoundEnvelopeSession | null =
  null;
let lastDesktopSavePickerOutcome:
  | 'idle'
  | 'granted'
  | 'cancelled'
  | 'blocked-or-unavailable' = 'idle';

export function getLastDesktopSavePickerOutcome():
  | 'idle'
  | 'granted'
  | 'cancelled'
  | 'blocked-or-unavailable' {
  return lastDesktopSavePickerOutcome;
}

export function setDesktopFallbackBoundEnvelopeSession(
  session: DesktopFallbackBoundEnvelopeSession | null
): void {
  if (!session) {
    desktopFallbackBoundEnvelopeSession = null;
    return;
  }
  const verifiedEnv = assertEncryptedVaultPayload(session.rawText);
  const canonicalName = stripDuplicateVaultFilenameSuffix(
    session.filename || CANONICAL_ACTIVE_VAULT_FILENAME
  );
  desktopFallbackBoundEnvelopeSession = {
    filename: canonicalName,
    rawText: session.rawText,
    envelope: verifiedEnv,
    sizeBytes: session.sizeBytes || session.rawText.length,
    lastModifiedIso: session.lastModifiedIso || new Date().toISOString(),
  };
  recordFileSyncMeta(canonicalName, true);
}

export function getDesktopFallbackBoundEnvelopeSession(): DesktopFallbackBoundEnvelopeSession | null {
  return desktopFallbackBoundEnvelopeSession;
}

export function clearDesktopFallbackBoundEnvelopeSession(): void {
  desktopFallbackBoundEnvelopeSession = null;
}

async function pickDesktopVaultFileViaFallbackInput(): Promise<{
  ok: boolean;
  cancelled?: boolean;
  status?: BoundVaultLoginStatus;
  error?: string;
}> {
  if (
    typeof document === 'undefined' ||
    typeof document.createElement !== 'function'
  ) {
    return {
      ok: false,
      error:
        'File picker is unavailable in this environment. Open in a desktop browser to select your .qvault.json file.',
    };
  }

  const pickedFile = await new Promise<File | null>((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.qvault,.json,.rhvault,.txt,application/json,text/plain';
    input.style.position = 'fixed';
    input.style.left = '-9999px';
    input.style.top = '-9999px';
    input.style.opacity = '0';
    input.style.pointerEvents = 'none';

    let settled = false;
    let windowBlurred = false;
    let focusFallbackTimer: ReturnType<typeof setTimeout> | null = null;
    let noBlurWatchdogTimer: ReturnType<typeof setTimeout> | null = null;
    let unregisterAbort: (() => void) | null = null;

    const finish = (file: File | null) => {
      if (settled) return;
      settled = true;
      if (focusFallbackTimer !== null) {
        clearTimeout(focusFallbackTimer);
        focusFallbackTimer = null;
      }
      if (noBlurWatchdogTimer !== null) {
        clearTimeout(noBlurWatchdogTimer);
        noBlurWatchdogTimer = null;
      }
      if (unregisterAbort) {
        unregisterAbort();
        unregisterAbort = null;
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('blur', onWindowBlur, true);
        window.removeEventListener('focus', onWindowFocusBack, true);
      }
      emitDesktopUnlockWaitState(false, null);
      try {
        input.remove();
      } catch {
        // ignore detached node cleanup
      }
      resolve(file);
    };

    const onWindowBlur = () => {
      windowBlurred = true;
      if (noBlurWatchdogTimer !== null) {
        clearTimeout(noBlurWatchdogTimer);
        noBlurWatchdogTimer = null;
      }
    };

    const onWindowFocusBack = () => {
      if (focusFallbackTimer !== null) {
        clearTimeout(focusFallbackTimer);
      }
      focusFallbackTimer = setTimeout(() => {
        if (!settled) {
          finish(input.files?.[0] || null);
        }
      }, 450);
    };

    unregisterAbort = registerActiveDesktopUnlockWaitAbort(() => finish(null));

    input.addEventListener(
      'change',
      () => {
        finish(input.files?.[0] || null);
      },
      { once: true }
    );
    input.addEventListener(
      'cancel',
      () => {
        finish(null);
      },
      { once: true }
    );

    if (typeof window !== 'undefined') {
      window.addEventListener('blur', onWindowBlur, true);
      window.addEventListener('focus', onWindowFocusBack, true);
    }

    try {
      document.body?.appendChild(input);
      markFileSystemDialogActive(60000);
      emitDesktopUnlockWaitState(true, 'Select your .qvault.json file in the browser picker…');
      // If the browser blocks input.click() without blurring the window or firing cancel,
      // settle cleanly after 1.5s so Unlock never stays permanently greyed out.
      noBlurWatchdogTimer = setTimeout(() => {
        if (!settled && !windowBlurred && (!input.files || input.files.length === 0)) {
          logFileSyncDiag(
            'WARN',
            'Bind',
            'Fallback <input type="file"> did not trigger OS file chooser within 1500ms; settling cleanly.'
          );
          finish(null);
        }
      }, FALLBACK_FILE_PICKER_NO_BLUR_WATCHDOG_MS);
      input.click();
    } catch {
      finish(null);
    }
  });

  clearFileSystemDialogActive(1000);

  if (!pickedFile) {
    logFileSyncDiag(
      'INFO',
      'Bind',
      'Desktop fallback <input type="file"> picker cancelled by user.'
    );
    return { ok: false, cancelled: true };
  }

  try {
    const rawText = await readImportedVaultFileText(pickedFile);
    const canonicalName = stripDuplicateVaultFilenameSuffix(
      pickedFile.name || CANONICAL_ACTIVE_VAULT_FILENAME
    );
    const modifiedIso = new Date(
      pickedFile.lastModified || Date.now()
    ).toISOString();

    const { env, unenc, normalizedRawText } =
      extractBoundPayloadFromPreflight(rawText);

    if (!env && !unenc) {
      const errMsg = `Selected file "${canonicalName}" is not a valid .qvault.json or vault JSON file.`;
      logFileSyncDiag('ERROR', 'Bind', errMsg);
      return { ok: false, error: errMsg };
    }

    if (env) {
      const serializedEnvelope =
        normalizedRawText && isQuantumEncryptedEnvelope(normalizedRawText)
          ? normalizedRawText
          : JSON.stringify(env, null, 2);
      setDesktopFallbackBoundEnvelopeSession({
        filename: canonicalName,
        rawText: serializedEnvelope,
        envelope: env,
        sizeBytes: pickedFile.size,
        lastModifiedIso: modifiedIso,
      });
      await writeEncryptedPayloadToOpfsAndMirror(
        canonicalName,
        serializedEnvelope,
        0
      ).catch(() => {});
    } else if (unenc) {
      clearDesktopFallbackBoundEnvelopeSession();
      setActiveBoundPlaintextVaultSession({
        filename: canonicalName,
        decodedPath: canonicalName,
        rawText: normalizedRawText || rawText,
        state: unenc,
        sizeBytes: pickedFile.size,
        lastModifiedIso: modifiedIso,
        requiresPasswordOnNextSave: true,
      });
      recordFileSyncMeta(canonicalName, true);
    }

    logFileSyncDiag(
      'INFO',
      'Bind',
      `Bound desktop vault file "${canonicalName}" via <input type="file"> fallback (size=${pickedFile.size}, encrypted=${Boolean(
        env
      )})`
    );

    const status: BoundVaultLoginStatus = {
      gateState: 'bound-present',
      platform: 'desktop',
      displayName: canonicalName,
      decodedPath: canonicalName,
      sizeBytes: pickedFile.size,
      lastModifiedIso: modifiedIso,
      permissionState: 'granted',
      envelope: env,
      unencryptedState: unenc,
      hasLegacyDeviceVault: hasLegacyUnboundDeviceVaultEnvelope(),
    };
    return { ok: true, status };
  } catch (err: any) {
    const msg = `${err?.name || 'Error'}: ${err?.message || String(err)}`;
    logFileSyncDiag('ERROR', 'Bind', `Desktop fallback file read failed: ${msg}`);
    return { ok: false, error: msg };
  }
}

/**
 * Queries the current binding state on Login (Section 2.2):
 * - Bound and present (`bound-present`): shows display name & decoded path; Unlock and PIN Unlock proceed.
 * - Bound but missing or access lost (`bound-missing`): shows "File not found — Locate..." with a Locate... button.
 * - Unbound (`unbound`): shows only "Open vault file..." and "Create vault file...". Unlock is not offered while unbound.
 */
export async function probeBoundVaultStateForLogin(): Promise<BoundVaultLoginStatus> {
  await hydrateStoredFileHandleAtBoot().catch(() => null);
  const hasLegacy = hasLegacyUnboundDeviceVaultEnvelope();

  if (hasNativeAndroidSafBridge() || isRunningInAndroidApk()) {
    const bridge = getAndroidVaultBridge();
    if (bridge && typeof bridge.getBoundVault === 'function') {
      try {
        const raw = await Promise.resolve(bridge.getBoundVault());
        if (raw) {
          const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
          if (parsed && parsed.bound === false) {
            isAndroidSafTargetVerifiedInSession = false;
            return {
              gateState: 'unbound',
              platform: 'android',
              displayName: null,
              decodedPath: null,
              sizeBytes: null,
              lastModifiedIso: null,
              permissionState: 'none',
              envelope: null,
              unencryptedState: null,
              hasLegacyDeviceVault: hasLegacy,
            };
          }
          if (parsed && parsed.exists === false) {
            isAndroidSafTargetVerifiedInSession = false;
            const missingName = stripDuplicateVaultFilenameSuffix(
              parsed.displayName || parsed.name || CANONICAL_ACTIVE_VAULT_FILENAME
            );
            logFileSyncDiag(
              'WARN',
              'Bind',
              `Android getBoundVault() reported missing/revoked file: "${missingName}"`
            );
            return {
              gateState: 'bound-missing',
              platform: 'android',
              displayName: missingName,
              decodedPath: decodeSafDocumentPathForDisplay(
                parsed.uri || parsed.path || '',
                missingName
              ),
              sizeBytes: null,
              lastModifiedIso: null,
              permissionState: 'denied',
              envelope: null,
              unencryptedState: null,
              hasLegacyDeviceVault: hasLegacy,
              error: 'File not found — Locate...',
            };
          }
          if (parsed && (parsed.uri || parsed.displayName || parsed.name)) {
            const dName = stripDuplicateVaultFilenameSuffix(
              parsed.displayName || parsed.name || CANONICAL_ACTIVE_VAULT_FILENAME
            );
            const dPath = decodeSafDocumentPathForDisplay(
              parsed.decodedPath || parsed.path || parsed.uri || dName,
              `Download/${dName}`
            );
            bindAndroidSafDocumentUri(dName, parsed.uri || dPath);
            isAndroidSafTargetVerifiedInSession = true;
            recordFileSyncMeta(dName, true);
            let contentStr =
              typeof parsed.content === 'string'
                ? parsed.content
                : typeof parsed.base64 === 'string'
                ? decodeURIComponent(escape(atob(parsed.base64)))
                : '';
            if (!contentStr && parsed.uri && typeof bridge.readVault === 'function') {
              try {
                const readRaw = await Promise.resolve(bridge.readVault(parsed.uri));
                const readObj = typeof readRaw === 'string' ? JSON.parse(readRaw) : readRaw;
                if (readObj && readObj.ok && typeof readObj.base64 === 'string') {
                  contentStr = decodeURIComponent(escape(atob(readObj.base64)));
                }
              } catch {
                // ignore readVault fallback error during probe
              }
            }
            const preflight = contentStr
              ? inspectVaultPayloadPreflight(contentStr)
              : null;
            const env =
              preflight?.kind === 'encrypted-envelope'
                ? preflight.envelope
                : null;
            const unenc =
              preflight?.kind === 'plaintext-vault-json'
                ? preflight.state
                : null;
            if (unenc && !env) {
              setActiveBoundPlaintextVaultSession({
                filename: dName,
                decodedPath: dPath,
                rawText: contentStr,
                state: unenc,
                sizeBytes: contentStr.length,
                lastModifiedIso:
                  typeof parsed.lastModified === 'number'
                    ? new Date(parsed.lastModified).toISOString()
                    : parsed.lastModified || new Date().toISOString(),
                requiresPasswordOnNextSave: true,
              });
            }
            return {
              gateState: 'bound-present',
              platform: 'android',
              displayName: dName,
              decodedPath: dPath,
              sizeBytes:
                typeof parsed.size === 'number'
                  ? parsed.size
                  : contentStr
                  ? contentStr.length
                  : null,
              lastModifiedIso:
                typeof parsed.lastModified === 'number'
                  ? new Date(parsed.lastModified).toISOString()
                  : parsed.lastModified || null,
              permissionState: 'android-saf',
              envelope: env,
              unencryptedState: unenc,
              hasLegacyDeviceVault: hasLegacy,
            };
          }
        }
      } catch (err: any) {
        isAndroidSafTargetVerifiedInSession = false;
        logFileSyncDiag(
          'ERROR',
          'Bind',
          `Android getBoundVault() failed: ${err?.name || 'Error'}: ${
            err?.message || String(err)
          }`
        );
      }
    }

    // Fallback for Android APK bridge where saveFileToDownloads + WebChromeClient file chooser
    // is used instead of getBoundVault(): inspect bound SAF metadata + OPFS/local encrypted mirror
    const syncMeta = getFileSyncStatus();
    const safBinding = getBoundAndroidSafDocumentUri(syncMeta.linkedFileName);
    const candidateName = stripDuplicateVaultFilenameSuffix(
      safBinding?.canonicalFilename || syncMeta.linkedFileName || ''
    );
    if (candidateName && (safBinding?.documentUri || syncMeta.linkedFileName)) {
      const cached = await readEncryptedPayloadFromOpfsOrMirror(candidateName);
      if (cached && cached.content) {
        const preflight = inspectVaultPayloadPreflight(cached.content);
        const env =
          preflight.kind === 'encrypted-envelope' ? preflight.envelope : null;
        const unenc =
          preflight.kind === 'plaintext-vault-json' ? preflight.state : null;
        if (env || unenc) {
          const detectedFolder = extractVaultFolderFromUriOrPath(
            safBinding?.documentUri || ''
          );
          if (detectedFolder !== null && detectedFolder !== '') {
            const curCfg = loadAutoBackupConfig();
            if (!curCfg.vaultFolder) {
              saveAutoBackupConfig({ vaultFolder: detectedFolder });
            }
          }
          const effectiveRel = getEffectiveAndroidVaultRelativePath(candidateName);
          const dPath = decodeSafDocumentPathForDisplay(
            `Download/${effectiveRel}`,
            `Download/${effectiveRel}`
          );
          bindAndroidSafDocumentUri(candidateName, dPath);
          isAndroidSafTargetVerifiedInSession = true;
          return {
            gateState: 'bound-present',
            platform: 'android',
            displayName: candidateName,
            decodedPath: dPath,
            sizeBytes: cached.content.length,
            lastModifiedIso: syncMeta.lastSyncedAt || new Date().toISOString(),
            permissionState: 'android-saf',
            envelope: env,
            unencryptedState: unenc,
            hasLegacyDeviceVault: hasLegacy,
          };
        }
      }

      // If a plaintext .qvault / .json file was bound in this session, preserve its bound status
      // in memory without storing unencrypted data on persistent local disk.
      if (activeBoundPlaintextVaultSession) {
        const sessionName = stripDuplicateVaultFilenameSuffix(
          activeBoundPlaintextVaultSession.filename || candidateName
        );
        isAndroidSafTargetVerifiedInSession = true;
        return {
          gateState: 'bound-present',
          platform: 'android',
          displayName: sessionName,
          decodedPath:
            activeBoundPlaintextVaultSession.decodedPath ||
            `Download/${getEffectiveAndroidVaultRelativePath(sessionName)}`,
          sizeBytes: activeBoundPlaintextVaultSession.sizeBytes,
          lastModifiedIso: activeBoundPlaintextVaultSession.lastModifiedIso,
          permissionState: 'android-saf',
          envelope: null,
          unencryptedState: activeBoundPlaintextVaultSession.state,
          hasLegacyDeviceVault: hasLegacy,
        };
      }
      // If an armed Quick PIN lease is active on Android, keep the bound status present
      // so returning from background immediately shows the 4-Digit Quick PIN screen.
      const activeQuickPinLease = getValidBiometricQuickUnlockLease();
      if (activeQuickPinLease && activeQuickPinLease.hasQuickPin) {
        const effectiveRel = getEffectiveAndroidVaultRelativePath(candidateName);
        const dPath = decodeSafDocumentPathForDisplay(
          safBinding?.documentUri || `Download/${effectiveRel}`,
          `Download/${effectiveRel}`
        );
        bindAndroidSafDocumentUri(candidateName, dPath);
        isAndroidSafTargetVerifiedInSession = true;
        return {
          gateState: 'bound-present',
          platform: 'android',
          displayName: candidateName,
          decodedPath: dPath,
          sizeBytes: null,
          lastModifiedIso: syncMeta.lastSyncedAt || activeQuickPinLease.issuedAt,
          permissionState: 'android-saf',
          envelope: loadLocalEncryptedVaultEnvelope(),
          unencryptedState: null,
          hasLegacyDeviceVault: hasLegacy,
        };
      }
    }

    // Even if syncMeta.linkedFileName was evicted when Android WebView resumed, an active
    // armed Quick PIN lease proves an authenticated vault session is awaiting PIN unlock.
    const fallbackPinLease = getValidBiometricQuickUnlockLease();
    if (fallbackPinLease && fallbackPinLease.hasQuickPin) {
      const resolvedFallbackName =
        candidateName || CANONICAL_ACTIVE_VAULT_FILENAME;
      const effectiveRel =
        getEffectiveAndroidVaultRelativePath(resolvedFallbackName);
      const dPath = decodeSafDocumentPathForDisplay(
        `Download/${effectiveRel}`,
        `Download/${effectiveRel}`
      );
      bindAndroidSafDocumentUri(resolvedFallbackName, dPath);
      isAndroidSafTargetVerifiedInSession = true;
      return {
        gateState: 'bound-present',
        platform: 'android',
        displayName: resolvedFallbackName,
        decodedPath: dPath,
        sizeBytes: null,
        lastModifiedIso: syncMeta.lastSyncedAt || fallbackPinLease.issuedAt,
        permissionState: 'android-saf',
        envelope: loadLocalEncryptedVaultEnvelope(),
        unencryptedState: null,
        hasLegacyDeviceVault: hasLegacy,
      };
    }

    isAndroidSafTargetVerifiedInSession = false;
    return {
      gateState: 'unbound',
      platform: 'android',
      displayName: null,
      decodedPath: null,
      sizeBytes: null,
      lastModifiedIso: null,
      permissionState: 'none',
      envelope: null,
      unencryptedState: null,
      hasLegacyDeviceVault: hasLegacy,
    };
  }

  // Desktop branch: check hydrated FileSystemFileHandle from IndexedDB
  const handle =
    preloadedVaultFileHandle ||
    getPinnedActiveFileHandle() ||
    (await loadFileHandleFromIndexedDb());

  if (!handle) {
    if (desktopFallbackBoundEnvelopeSession) {
      return {
        gateState: 'bound-present',
        platform: 'desktop',
        displayName: desktopFallbackBoundEnvelopeSession.filename,
        decodedPath: desktopFallbackBoundEnvelopeSession.filename,
        sizeBytes: desktopFallbackBoundEnvelopeSession.sizeBytes,
        lastModifiedIso: desktopFallbackBoundEnvelopeSession.lastModifiedIso,
        permissionState: 'granted',
        envelope: desktopFallbackBoundEnvelopeSession.envelope,
        unencryptedState: null,
        hasLegacyDeviceVault: hasLegacy,
      };
    }

    const activePlaintext = getActiveBoundPlaintextVaultSession();
    if (activePlaintext && activePlaintext.state) {
      return {
        gateState: 'bound-present',
        platform: 'desktop',
        displayName: activePlaintext.filename,
        decodedPath: activePlaintext.decodedPath || activePlaintext.filename,
        sizeBytes: activePlaintext.sizeBytes,
        lastModifiedIso: activePlaintext.lastModifiedIso,
        permissionState: 'granted',
        envelope: null,
        unencryptedState: activePlaintext.state,
        hasLegacyDeviceVault: hasLegacy,
      };
    }

    const syncMeta = getFileSyncStatus();
    if (syncMeta.linkedFileName) {
      if (!canUseFileSystemAccessPicker()) {
        const mirrored = await readEncryptedPayloadFromOpfsOrMirror(
          syncMeta.linkedFileName
        ).catch(() => null);
        if (mirrored && mirrored.content) {
          const mirroredEnv = isQuantumEncryptedEnvelope(mirrored.content);
          if (mirroredEnv) {
            setDesktopFallbackBoundEnvelopeSession({
              filename: syncMeta.linkedFileName,
              rawText: mirrored.content,
              envelope: mirroredEnv,
              sizeBytes: mirrored.content.length,
              lastModifiedIso: syncMeta.lastSyncedAt || new Date().toISOString(),
            });
            return {
              gateState: 'bound-present',
              platform: 'desktop',
              displayName: syncMeta.linkedFileName,
              decodedPath: syncMeta.linkedFileName,
              sizeBytes: mirrored.content.length,
              lastModifiedIso: syncMeta.lastSyncedAt || new Date().toISOString(),
              permissionState: 'granted',
              envelope: mirroredEnv,
              unencryptedState: null,
              hasLegacyDeviceVault: hasLegacy,
            };
          }
        }
      }

      logFileSyncDiag(
        'WARN',
        'Bind',
        `Metadata referenced "${syncMeta.linkedFileName}" but IndexedDB FileSystemFileHandle is missing -> bound-missing`
      );
      return {
        gateState: 'bound-missing',
        platform: 'desktop',
        displayName: syncMeta.linkedFileName,
        decodedPath: syncMeta.linkedFileName,
        sizeBytes: null,
        lastModifiedIso: syncMeta.lastSyncedAt,
        permissionState: 'none',
        envelope: null,
        unencryptedState: null,
        hasLegacyDeviceVault: hasLegacy,
        error: 'File not found — Locate...',
      };
    }
    return {
      gateState: 'unbound',
      platform: 'desktop',
      displayName: null,
      decodedPath: null,
      sizeBytes: null,
      lastModifiedIso: null,
      permissionState: 'none',
      envelope: null,
      unencryptedState: null,
      hasLegacyDeviceVault: hasLegacy,
    };
  }

  const handleName = stripDuplicateVaultFilenameSuffix(
    handle.name || CANONICAL_ACTIVE_VAULT_FILENAME
  );
  let permState: 'granted' | 'prompt' | 'denied' = 'prompt';
  if (typeof handle.queryPermission === 'function') {
    permState = await withBoundedStorageTimeout<'granted' | 'prompt' | 'denied'>(
      async () => {
        try {
          const q = await handle.queryPermission({ mode: 'readwrite' });
          return q === 'granted' || q === 'denied' ? q : 'prompt';
        } catch (err) {
          logFileIoError('queryPermission', err);
          return 'prompt';
        }
      },
      'prompt',
      500
    );
  } else {
    permState = 'granted';
  }

  if (permState === 'denied') {
    return {
      gateState: 'bound-missing',
      platform: 'desktop',
      displayName: handleName,
      decodedPath: handleName,
      sizeBytes: null,
      lastModifiedIso: null,
      permissionState: 'denied',
      envelope: null,
      unencryptedState: null,
      hasLegacyDeviceVault: hasLegacy,
      error: 'File not found — Locate...',
    };
  }

  let canReadBoundHandle =
    permState === 'granted' || hasVerifiedBoundReadSessionForHandle(handle);
  if (
    !canReadBoundHandle &&
    permState === 'prompt' &&
    typeof handle.queryPermission === 'function'
  ) {
    const readPerm = await withBoundedStorageTimeout<'granted' | 'prompt' | 'denied'>(
      async () => {
        const rq = await handle.queryPermission({ mode: 'read' });
        return rq === 'granted' || rq === 'denied' ? rq : 'prompt';
      },
      'prompt',
      500
    );
    if (readPerm === 'granted') {
      canReadBoundHandle = true;
    }
  }

  if (canReadBoundHandle && typeof handle.getFile === 'function') {
    try {
      const file = await raceWithTimeoutOrReject<any>(
        () => handle.getFile(),
        BOUNDED_FILE_HANDLE_READ_TIMEOUT_MS,
        'handle.getFile'
      );
      const text = await readImportedVaultFileText(file);
      const { env, unenc, normalizedRawText } = extractBoundPayloadFromPreflight(text);
      const modifiedIso = new Date(file.lastModified).toISOString();
      if (env || unenc) {
        lastBoundHandleVerifiedReadCache = {
          handle,
          filename: handleName,
          rawText: normalizedRawText || text,
          envelope: env,
          unencryptedState: unenc,
          sizeBytes: file.size,
          lastModifiedIso: modifiedIso,
          cachedAtMs: Date.now(),
        };
      }
      logFileSyncDiag(
        'INFO',
        'Bind',
        `Desktop bound file verified on disk: "${handleName}" size=${file.size} modified="${modifiedIso}" perm="${permState}"`
      );
      return {
        gateState: 'bound-present',
        platform: 'desktop',
        displayName: handleName,
        decodedPath: handleName,
        sizeBytes: file.size,
        lastModifiedIso: modifiedIso,
        permissionState: permState,
        envelope: env,
        unencryptedState: unenc,
        hasLegacyDeviceVault: hasLegacy,
      };
    } catch (err: any) {
      if (
        err?.name === 'TimeoutError' &&
        lastBoundHandleVerifiedReadCache &&
        lastBoundHandleVerifiedReadCache.handle === handle
      ) {
        return {
          gateState: 'bound-present',
          platform: 'desktop',
          displayName: handleName,
          decodedPath: handleName,
          sizeBytes: lastBoundHandleVerifiedReadCache.sizeBytes,
          lastModifiedIso: lastBoundHandleVerifiedReadCache.lastModifiedIso,
          permissionState: permState,
          envelope: lastBoundHandleVerifiedReadCache.envelope,
          unencryptedState: lastBoundHandleVerifiedReadCache.unencryptedState,
          hasLegacyDeviceVault: hasLegacy,
        };
      }
      logFileIoError('queryPermission', err);
      logFileSyncDiag(
        'WARN',
        'Bind',
        `handle.getFile() failed for "${handleName}" (${err?.name || 'Error'}: ${
          err?.message || String(err)
        }) -> bound-missing`
      );
      return {
        gateState: 'bound-missing',
        platform: 'desktop',
        displayName: handleName,
        decodedPath: handleName,
        sizeBytes: null,
        lastModifiedIso: null,
        permissionState: 'denied',
        envelope: null,
        unencryptedState: null,
        hasLegacyDeviceVault: hasLegacy,
        error: 'File not found — Locate...',
      };
    }
  }

  // Permission is 'prompt' (normal after browser reload before Unlock click gesture):
  // The handle is bound in IndexedDB; clicking Unlock will call requestPermission + getFile() before PBKDF2.
  return {
    gateState: 'bound-present',
    platform: 'desktop',
    displayName: handleName,
    decodedPath: handleName,
    sizeBytes: null,
    lastModifiedIso: getFileSyncStatus().lastSyncedAt,
    permissionState: permState,
    envelope: null,
    unencryptedState: null,
    hasLegacyDeviceVault: hasLegacy,
  };
}

/**
 * Section 2.3 & 2.5 — Inside the Unlock gesture, BEFORE PBKDF2:
 * - Calls `queryPermission({ mode: 'readwrite' })`
 * - Calls `requestPermission({ mode: 'readwrite' })` if needed
 * - Calls `handle.getFile()` to prove the file exists on disk and reads its current bytes
 * Failure transitions to `"File not found — Locate..."` (`bound-missing`).
 */
export async function verifyAndReadBoundVaultBeforeUnlock(
  preferredFilename?: string | null
): Promise<{
  ok: boolean;
  gateState: BoundVaultGateState;
  filename: string;
  displayName: string;
  sizeBytes?: number;
  lastModifiedIso?: string;
  rawText?: string;
  envelope?: QuantumEncryptedEnvelope | null;
  unencryptedState?: ApothecaryState | null;
  error?: string;
}> {
  if (hasNativeAndroidSafBridge() || isRunningInAndroidApk()) {
    const status = await probeBoundVaultStateForLogin();
    if (status.gateState !== 'bound-present' || !status.displayName) {
      const activeLease = getValidBiometricQuickUnlockLease();
      if (activeLease && activeLease.hasQuickPin) {
        const fallbackName =
          preferredFilename ||
          status.displayName ||
          getFileSyncStatus().linkedFileName ||
          CANONICAL_ACTIVE_VAULT_FILENAME;
        return {
          ok: true,
          gateState: 'bound-present',
          filename: fallbackName,
          displayName: fallbackName,
          lastModifiedIso: activeLease.issuedAt,
          envelope: status.envelope ?? loadLocalEncryptedVaultEnvelope(),
          unencryptedState: null,
        };
      }
      const fallbackName = status.displayName || CANONICAL_ACTIVE_VAULT_FILENAME;
      return {
        ok: false,
        gateState: status.gateState,
        filename: fallbackName,
        displayName: fallbackName,
        error:
          status.error ||
          'No bound vault file on Android. Tap "Open vault file..." or "Create vault file..." first.',
      };
    }
    return {
      ok: true,
      gateState: 'bound-present',
      filename: status.displayName,
      displayName: status.displayName,
      sizeBytes: status.sizeBytes ?? undefined,
      lastModifiedIso: status.lastModifiedIso ?? undefined,
      envelope: status.envelope,
      unencryptedState: status.unencryptedState,
    };
  }

  const permGate = await verifyOrRequestDesktopHandlePermissionOnUnlock(
    preferredFilename
  );
  if (!permGate.hasStoredHandle || !permGate.handle) {
    if (desktopFallbackBoundEnvelopeSession) {
      logFileSyncDiag(
        'INFO',
        'Unlock',
        `Verified bound desktop fallback encrypted vault session "${desktopFallbackBoundEnvelopeSession.filename}" before PBKDF2.`
      );
      return {
        ok: true,
        gateState: 'bound-present',
        filename: desktopFallbackBoundEnvelopeSession.filename,
        displayName: desktopFallbackBoundEnvelopeSession.filename,
        sizeBytes: desktopFallbackBoundEnvelopeSession.sizeBytes,
        lastModifiedIso: desktopFallbackBoundEnvelopeSession.lastModifiedIso,
        rawText: desktopFallbackBoundEnvelopeSession.rawText,
        envelope: desktopFallbackBoundEnvelopeSession.envelope,
        unencryptedState: null,
      };
    }
    logFileSyncDiag(
      'WARN',
      'Unlock',
      `Unlock blocked: no bound FileSystemFileHandle in module scope.`
    );
    return {
      ok: false,
      gateState: 'unbound',
      filename: permGate.filename,
      displayName: permGate.filename,
      error:
        'No vault file is bound. Choose "Open vault file..." or "Create vault file..." to bind a .qvault.json file.',
    };
  }

  let canReadForUnlock =
    permGate.granted ||
    (permGate.permissionState !== 'denied' &&
      hasVerifiedBoundReadSessionForHandle(permGate.handle));
  if (
    !canReadForUnlock &&
    typeof permGate.handle?.queryPermission === 'function'
  ) {
    const readPerm = await withBoundedStorageTimeout<'granted' | 'prompt' | 'denied'>(
      async () => {
        const rq = await permGate.handle.queryPermission({ mode: 'read' });
        return rq === 'granted' || rq === 'denied' ? rq : 'prompt';
      },
      'prompt',
      500
    );
    if (readPerm === 'granted') {
      canReadForUnlock = true;
    }
  }

  if (!canReadForUnlock) {
    logFileSyncDiag(
      'WARN',
      'Unlock',
      `Unlock blocked: permissionState="${permGate.permissionState}" for "${permGate.filename}".`
    );
    return {
      ok: false,
      gateState: 'bound-missing',
      filename: permGate.filename,
      displayName: permGate.filename,
      error: permGate.error || 'File not found — Locate...',
    };
  }

  try {
    const file = await raceWithTimeoutOrReject<any>(
      () => permGate.handle.getFile(),
      BOUNDED_FILE_HANDLE_READ_TIMEOUT_MS,
      'handle.getFile'
    );
    const rawText = await readImportedVaultFileText(file);
    const modifiedIso = new Date(file.lastModified).toISOString();
    const { env, unenc, normalizedRawText } =
      extractBoundPayloadFromPreflight(rawText);
    if (env || unenc) {
      lastBoundHandleVerifiedReadCache = {
        handle: permGate.handle,
        filename: permGate.filename,
        rawText: normalizedRawText || rawText,
        envelope: env,
        unencryptedState: unenc,
        sizeBytes: file.size,
        lastModifiedIso: modifiedIso,
        cachedAtMs: Date.now(),
      };
    }
    logFileSyncDiag(
      'INFO',
      'Unlock',
      `Verified bound file via getFile() before PBKDF2: "${permGate.filename}" size=${file.size} modified="${modifiedIso}" isEncrypted=${Boolean(
        env
      )} rwGranted=${permGate.granted}`
    );
    return {
      ok: true,
      gateState: 'bound-present',
      filename: permGate.filename,
      displayName: permGate.filename,
      sizeBytes: file.size,
      lastModifiedIso: modifiedIso,
      rawText: normalizedRawText || rawText,
      envelope: env,
      unencryptedState: unenc,
    };
  } catch (err: any) {
    if (
      err?.name === 'TimeoutError' &&
      lastBoundHandleVerifiedReadCache &&
      lastBoundHandleVerifiedReadCache.handle === permGate.handle
    ) {
      logFileSyncDiag(
        'WARN',
        'Unlock',
        `handle.getFile() timed out for "${permGate.filename}" — proceeding with freshly verified bound handle envelope in RAM.`
      );
      return {
        ok: true,
        gateState: 'bound-present',
        filename: permGate.filename,
        displayName: permGate.filename,
        sizeBytes: lastBoundHandleVerifiedReadCache.sizeBytes,
        lastModifiedIso: lastBoundHandleVerifiedReadCache.lastModifiedIso,
        rawText: lastBoundHandleVerifiedReadCache.rawText,
        envelope: lastBoundHandleVerifiedReadCache.envelope,
        unencryptedState: lastBoundHandleVerifiedReadCache.unencryptedState,
      };
    }
    const diag = logFileIoError('queryPermission', err);
    if (err?.name === 'NotFoundError') {
      pinActiveFileHandleInMemory(null, true);
    }
    logFileSyncDiag(
      'ERROR',
      'Unlock',
      `handle.getFile() failed before PBKDF2 for "${permGate.filename}" — ${diag.errorName}: ${diag.errorMessage}`
    );
    return {
      ok: false,
      gateState: 'bound-missing',
      filename: permGate.filename,
      displayName: permGate.filename,
      error: `File not found — Locate... (${diag.errorName}: ${diag.errorMessage})`,
    };
  }
}

/**
 * Section 2.2 / 2.4 — Opens and binds an existing vault file from Login ("Open vault file..." / "Locate...").
 * - On Desktop: calls `showOpenFilePicker`, persists handle in IndexedDB, calls `getFile()`, and reads bytes.
 * - On Android: calls `bridge.pickVaultDocument()` ONLY (never binds from `<input type="file">`).
 */
export function clearInMemoryVaultSessionForRebind(): void {
  setUnlockedVaultSession(null);
  revokeBiometricQuickUnlockOnly();
  activeFileEncryptionContext = null;
  latestInMemoryVaultState = null;
  clearBoundHandleVerifiedReadCache();
}

export async function openAndBindVaultFileOnLogin(
  _password?: string
): Promise<{
  ok: boolean;
  cancelled?: boolean;
  status?: BoundVaultLoginStatus;
  error?: string;
}> {
  if (hasNativeAndroidSafBridge() || isRunningInAndroidApk()) {
    clearInMemoryVaultSessionForRebind();
    const bridge = getAndroidVaultBridge();
    if (bridge && typeof bridge.pickVaultDocument === 'function') {
      try {
        const parsed = await invokeAndroidPickVaultDocument();
        if (!parsed || parsed.cancelled) {
          return { ok: false, cancelled: true };
        }
        if (parsed.ok === false) {
          const errMsg = parsed.error || 'Failed to bind Android vault document.';
          logFileSyncDiag('ERROR', 'Bind', errMsg);
          return { ok: false, error: errMsg };
        }
        const dName = stripDuplicateVaultFilenameSuffix(
          parsed.displayName || parsed.name || CANONICAL_ACTIVE_VAULT_FILENAME
        );
        const rawCandidatePath =
          parsed.decodedPath || parsed.path || parsed.uri || dName;
        const detectedFolder = extractVaultFolderFromUriOrPath(rawCandidatePath);
        if (detectedFolder !== null) {
          saveAutoBackupConfig({ vaultFolder: detectedFolder });
        }
        const effectiveRel = getEffectiveAndroidVaultRelativePath(dName);
        const dPath = decodeSafDocumentPathForDisplay(
          rawCandidatePath,
          `Download/${effectiveRel}`
        );
        bindAndroidSafDocumentUri(dName, parsed.uri || dPath);
        isAndroidSafTargetVerifiedInSession = true;
        recordFileSyncMeta(dName, true);
        logFileSyncDiag(
          'INFO',
          'Bind',
          `Android pickVaultDocument bound "${dName}" path="${dPath}" vaultFolder="${
            loadAutoBackupConfig().vaultFolder || ''
          }" size=${parsed.size ?? 0}`
        );
        const status = await probeBoundVaultStateForLogin();
        return { ok: true, status };
      } catch (err: any) {
        const msg = `${err?.name || 'Error'}: ${
          err?.message || String(err)
        }`;
        logFileSyncDiag('ERROR', 'Bind', `Android pickVaultDocument threw: ${msg}`);
        return { ok: false, error: msg };
      }
    }

    // Native Android APK WebChromeClient.onShowFileChooser (<input type="file">) path:
    // Synchronously trigger the system file chooser inside the user tap gesture.
    if (typeof document !== 'undefined') {
      try {
        markFileSystemDialogActive(60000);
        const pickedFile = await new Promise<File | null>((resolve) => {
          const input = document.createElement('input');
          input.type = 'file';
          input.accept = '.json,.qvault,.rhvault,application/json,text/plain,*/*';
          input.style.position = 'fixed';
          input.style.left = '-9999px';
          input.style.opacity = '0';
          document.body.appendChild(input);

          let settled = false;
          const finish = (file: File | null) => {
            if (settled) return;
            settled = true;
            clearFileSystemDialogActive(800);
            try {
              if (input.parentNode) input.parentNode.removeChild(input);
            } catch {
              // ignore
            }
            resolve(file);
          };

          input.onchange = () => {
            const f = input.files && input.files[0] ? input.files[0] : null;
            finish(f);
          };
          input.oncancel = () => finish(null);
          input.click();
        });

        if (!pickedFile) {
          return { ok: false, cancelled: true };
        }

        const rawText = await readImportedVaultFileText(pickedFile);
        const rawPickedPath =
          String((pickedFile as any).webkitRelativePath || pickedFile.name || '');
        const detectedFolder = extractVaultFolderFromUriOrPath(rawPickedPath);
        if (detectedFolder !== null && detectedFolder !== '') {
          saveAutoBackupConfig({ vaultFolder: detectedFolder });
        }
        const dName = stripDuplicateVaultFilenameSuffix(
          pickedFile.name || CANONICAL_ACTIVE_VAULT_FILENAME
        );
        const effectiveRel = getEffectiveAndroidVaultRelativePath(dName);
        const dPath = `Download/${effectiveRel}`;
        const preflight = inspectVaultPayloadPreflight(rawText);
        const env =
          preflight.kind === 'encrypted-envelope' ? preflight.envelope : null;
        const unenc =
          preflight.kind === 'plaintext-vault-json' ? preflight.state : null;

        if (!env && !unenc) {
          const errMsg = `Selected file "${dName}" is not a valid .qvault.json or vault JSON file.`;
          logFileSyncDiag('ERROR', 'Bind', errMsg);
          return { ok: false, error: errMsg };
        }

        const modifiedIso = pickedFile.lastModified
          ? new Date(pickedFile.lastModified).toISOString()
          : new Date().toISOString();

        bindAndroidSafDocumentUri(dName, dPath);
        isAndroidSafTargetVerifiedInSession = true;
        recordFileSyncMeta(dName, true);
        if (env) {
          clearActiveBoundPlaintextVaultSession();
          await writeEncryptedPayloadToOpfsAndMirror(dName, rawText, 0);
        } else if (unenc) {
          setActiveBoundPlaintextVaultSession({
            filename: dName,
            decodedPath: dPath,
            rawText: preflight.rawText,
            state: unenc,
            sizeBytes: pickedFile.size,
            lastModifiedIso: modifiedIso,
            requiresPasswordOnNextSave: true,
          });
        }

        logFileSyncDiag(
          'INFO',
          'Bind',
          `Bound Android vault file "${dName}" via system file chooser (size=${pickedFile.size}, encrypted=${Boolean(
            env
          )}, plaintextBatches=${unenc?.products.length ?? 0})`
        );

        const status: BoundVaultLoginStatus = {
          gateState: 'bound-present',
          platform: 'android',
          displayName: dName,
          decodedPath: dPath,
          sizeBytes: pickedFile.size,
          lastModifiedIso: modifiedIso,
          permissionState: 'android-saf',
          envelope: env,
          unencryptedState: unenc,
          hasLegacyDeviceVault: hasLegacyUnboundDeviceVaultEnvelope(),
        };
        return { ok: true, status };
      } catch (err: any) {
        clearFileSystemDialogActive(800);
        const msg = `${err?.name || 'Error'}: ${err?.message || String(err)}`;
        logFileSyncDiag('ERROR', 'Bind', `Android file chooser failed: ${msg}`);
        return { ok: false, error: msg };
      }
    }
  }

  const showOpenPicker =
    typeof window !== 'undefined' ? (window as any).showOpenFilePicker : null;
  if (!canUseFileSystemAccessPicker() || typeof showOpenPicker !== 'function') {
    clearInMemoryVaultSessionForRebind();
    if (
      typeof document !== 'undefined' &&
      typeof document.createElement === 'function'
    ) {
      logFileSyncDiag(
        'INFO',
        'Bind',
        'showOpenFilePicker unavailable on desktop — invoking <input type="file"> fallback chooser.'
      );
      return pickDesktopVaultFileViaFallbackInput();
    }
    const errMsg =
      'File System Access API (showOpenFilePicker) is not available in this browser. Open in a Chromium-based browser (Chrome, Edge, Brave) to bind a local vault file.';
    logFileSyncDiag('ERROR', 'Bind', errMsg);
    return { ok: false, error: errMsg };
  }

  try {
    // Invoke showOpenFilePicker synchronously on the first tick of the user click gesture
    markFileSystemDialogActive(60000);
    const pickerPromise = showOpenPicker({
      multiple: false,
      types: [
        {
          description: 'Post-Quantum Encrypted Vault File (.qvault.json)',
          accept: {
            'application/json': ['.json', '.qvault', '.rhvault'],
            'text/plain': ['.json', '.qvault', '.rhvault', '.txt'],
          },
        },
      ],
    });
    clearInMemoryVaultSessionForRebind();
    const handles = await pickerPromise;
    clearFileSystemDialogActive(1000);
    const handle = Array.isArray(handles) ? handles[0] : handles;
    if (!handle) {
      return { ok: false, cancelled: true };
    }

    // Lock the active FileSystemFileHandle into the synchronous global singleton
    clearDesktopFallbackBoundEnvelopeSession();
    pinActiveFileHandleInMemory(handle);
    // CRITICAL (Pass 55): Check write permission PASSIVELY (requestIfPrompt = false) after showOpenFilePicker.
    // Calling requestPermission({ mode: 'readwrite' }) after an async OS dialog with expired activation
    // wedges Chrome's per-origin File System Access permission queue so subsequent Unlock clicks hang silently.
    const granted = await withBoundedStorageTimeout<boolean>(
      () => ensureFileHandleReadWritePermission(handle, false),
      false,
      500
    );
    isPinnedHandleVerifiedReadWrite = Boolean(granted);
    const file = await raceWithTimeoutOrReject<any>(
      () => handle.getFile(),
      BOUNDED_FILE_HANDLE_READ_TIMEOUT_MS,
      'handle.getFile'
    );
    const rawText = await readImportedVaultFileText(file);
    const canonicalName = stripDuplicateVaultFilenameSuffix(
      file.name || handle.name || CANONICAL_ACTIVE_VAULT_FILENAME
    );
    await saveFileHandleToIndexedDb(handle);
    recordFileSyncMeta(canonicalName, true);

    const { env, unenc, normalizedRawText } =
      extractBoundPayloadFromPreflight(rawText);

    if (!env && !unenc) {
      const errMsg = `Selected file "${canonicalName}" is not a valid .qvault.json or vault JSON file.`;
      logFileSyncDiag('ERROR', 'Bind', errMsg);
      return { ok: false, error: errMsg };
    }

    const modifiedIso = new Date(file.lastModified).toISOString();
    lastBoundHandleVerifiedReadCache = {
      handle,
      filename: canonicalName,
      rawText: normalizedRawText || rawText,
      envelope: env,
      unencryptedState: unenc,
      sizeBytes: file.size,
      lastModifiedIso: modifiedIso,
      cachedAtMs: Date.now(),
    };

    logFileSyncDiag(
      'INFO',
      'Bind',
      `Bound desktop vault file "${canonicalName}" size=${file.size} modified="${modifiedIso}" perm="${granted ? 'granted' : 'prompt'}" encrypted=${Boolean(env)}`
    );

    const status: BoundVaultLoginStatus = {
      gateState: 'bound-present',
      platform: 'desktop',
      displayName: canonicalName,
      decodedPath: canonicalName,
      sizeBytes: file.size,
      lastModifiedIso: modifiedIso,
      permissionState: granted ? 'granted' : 'prompt',
      envelope: env,
      unencryptedState: unenc,
      hasLegacyDeviceVault: hasLegacyUnboundDeviceVaultEnvelope(),
    };
    return { ok: true, status };
  } catch (err: any) {
    clearFileSystemDialogActive(800);
    if (err?.name === 'AbortError') {
      logFileSyncDiag('INFO', 'Bind', 'Open vault file picker cancelled by user.');
      return { ok: false, cancelled: true };
    }
    const diag = logFileIoError('requestPermission', err);
    const isBlockedInFrameOrRestricted =
      err?.name === 'SecurityError' ||
      err?.name === 'NotAllowedError' ||
      err?.name === 'TypeError' ||
      /cross origin|sub frame|user gesture|not allowed/i.test(
        String(err?.message || '')
      );
    if (
      isBlockedInFrameOrRestricted &&
      typeof document !== 'undefined' &&
      typeof document.createElement === 'function'
    ) {
      logFileSyncDiag(
        'WARN',
        'Bind',
        `showOpenFilePicker blocked (${diag.errorName}: ${diag.errorMessage}) — falling back to <input type="file"> chooser.`
      );
      return pickDesktopVaultFileViaFallbackInput();
    }
    logFileSyncDiag(
      'ERROR',
      'Bind',
      `Open vault file picker failed: ${diag.errorName}: ${diag.errorMessage}`
    );
    return {
      ok: false,
      error: `${diag.errorName}: ${diag.errorMessage}`,
    };
  }
}

/**
 * Section 3.2 — One-time migration of a legacy localStorage Device Vault envelope to a bound file.
 * Prompts `showSaveFilePicker` (Desktop) or `createVaultDocument` (Android), writes the envelope,
 * reads it back via `getFile()`, verifies/decrypts it, and ONLY THEN deletes the legacy copy.
 */
export async function migrateLegacyDeviceVaultToFile(
  password?: string
): Promise<{
  ok: boolean;
  cancelled?: boolean;
  filename?: string;
  decryptedState?: ApothecaryState;
  envelope?: QuantumEncryptedEnvelope;
  error?: string;
}> {
  const legacyEnv = loadLocalEncryptedVaultEnvelope();
  if (!legacyEnv || !isQuantumEncryptedEnvelope(legacyEnv)) {
    return {
      ok: false,
      error: 'No legacy Device Vault envelope found in localStorage.',
    };
  }

  const envelopeJson = JSON.stringify(legacyEnv, null, 2);
  assertEncryptedVaultPayload(envelopeJson);

  if (hasNativeAndroidSafBridge() || isRunningInAndroidApk()) {
    try {
      const dName = CANONICAL_ACTIVE_VAULT_FILENAME;
      const safRes = await overwriteAndroidSafDocumentInPlace(
        dName,
        envelopeJson,
        true
      );
      if (!safRes.overwroteNativeSaf) {
        return {
          ok: false,
          error:
            safRes.error ||
            'Failed to write migrated vault to Android Downloads storage.',
        };
      }
      await writeEncryptedPayloadToOpfsAndMirror(dName, envelopeJson, 0);
      bindAndroidSafDocumentUri(dName, safRes.savedPath || `Download/${dName}`);
      isAndroidSafTargetVerifiedInSession = true;
      recordFileSyncMeta(dName, true);
      if (password && password.trim()) {
        await decryptVaultEnvelope(legacyEnv, {
          password: password.trim(),
          skipAntiRollbackCheck: true,
        });
        await purgeLegacyUnboundVaultStorage();
      }
      logFileSyncDiag(
        'INFO',
        'Bind',
        `Migrated legacy Device Vault to Android file "${dName}" (${safRes.savedPath}).`
      );
      return {
        ok: true,
        filename: dName,
        envelope: legacyEnv,
      };
    } catch (err: any) {
      const msg = `${err?.name || 'Error'}: ${err?.message || String(err)}`;
      logFileSyncDiag('ERROR', 'Bind', `Android legacy migration failed: ${msg}`);
      return { ok: false, error: msg };
    }
  }

  const showSavePicker =
    typeof window !== 'undefined' ? (window as any).showSaveFilePicker : null;
  if (!canUseFileSystemAccessPicker() || typeof showSavePicker !== 'function') {
    return {
      ok: false,
      error:
        'File System Access API (showSaveFilePicker) is unavailable. Legacy envelope left untouched.',
    };
  }

  try {
    markFileSystemDialogActive(60000);
    const pickedHandle = await showSavePicker({
      suggestedName: CANONICAL_ACTIVE_VAULT_FILENAME,
      types: [
        {
          description: 'Post-Quantum Encrypted Vault File (.qvault.json)',
          accept: {
            'application/json': ['.json', '.qvault', '.rhvault'],
          },
        },
      ],
    });
    clearFileSystemDialogActive(1000);
    if (!pickedHandle) {
      return { ok: false, cancelled: true };
    }

    pinActiveFileHandleInMemory(pickedHandle);
    const wrote = await writePayloadToFileHandleAtomically(
      pickedHandle,
      envelopeJson,
      true
    );
    if (!wrote) {
      return {
        ok: false,
        error: 'Failed to write legacy vault envelope to selected file.',
      };
    }

    // Read back and verify via getFile() before deleting the legacy copy
    const verifyFile = await pickedHandle.getFile();
    const verifyText = await readImportedVaultFileText(verifyFile);
    const verifiedEnv = assertEncryptedVaultPayload(verifyText);

    let decryptedState: ApothecaryState | undefined;
    if (password && password.trim()) {
      const dec = await decryptVaultEnvelope(verifiedEnv, {
        password: password.trim(),
        skipAntiRollbackCheck: true,
      });
      decryptedState = dec.state;
      await purgeLegacyUnboundVaultStorage();
    }

    const canonicalName = stripDuplicateVaultFilenameSuffix(
      verifyFile.name || pickedHandle.name || CANONICAL_ACTIVE_VAULT_FILENAME
    );
    isPinnedHandleVerifiedReadWrite = true;
    await saveFileHandleToIndexedDb(pickedHandle);
    recordFileSyncMeta(canonicalName, true);

    logFileSyncDiag(
      'INFO',
      'Bind',
      `Migrated legacy Device Vault to "${canonicalName}" (size=${verifyFile.size} bytes), verified read-back, and purged legacy storage.`
    );

    return {
      ok: true,
      filename: canonicalName,
      decryptedState,
      envelope: verifiedEnv,
    };
  } catch (err: any) {
    clearFileSystemDialogActive(800);
    if (err?.name === 'AbortError') {
      logFileSyncDiag(
        'INFO',
        'Bind',
        'Legacy Device Vault migration Save picker declined by user; legacy envelope left untouched.'
      );
      return { ok: false, cancelled: true };
    }
    const diag = logFileIoError('write', err);
    return {
      ok: false,
      error: `${diag.errorName}: ${diag.errorMessage}`,
    };
  }
}

/**
 * Item 0 — Plaintext Vault File Encryption Gate:
 * Encrypts a picked plaintext JSON vault with the user's newly set & confirmed Master Password,
 * writes it back to the bound file, reads the file back from disk, verifies it by decrypting
 * the read-back envelope with the Master Password, and returns the verified state.
 */
export async function encryptAndWritePlaintextBoundVaultFile(
  plaintextState: ApothecaryState,
  newPassword: string,
  passwordHint = ''
): Promise<{
  ok: boolean;
  filename?: string;
  envelope?: QuantumEncryptedEnvelope;
  decryptedState?: ApothecaryState;
  error?: string;
}> {
  const cleanPw = String(newPassword || '').trim();
  if (cleanPw.length < 8) {
    return { ok: false, error: 'Master Password must be at least 8 characters.' };
  }

  try {
    const initialTargetName = stripDuplicateVaultFilenameSuffix(
      getLiveLocalSyncFilename() ||
        getActiveBoundPlaintextVaultSession()?.filename ||
        CANONICAL_ACTIVE_VAULT_FILENAME
    );
    const initialVaultIdHash = computeVaultIdHash(initialTargetName);
    const initialMonotonicRevision = getNextMonotonicRevisionForVault(
      initialVaultIdHash,
      activeFileEncryptionContext?.monotonicRevision
    );
    const envelope = await encryptVaultState(plaintextState, {
      password: cleanPw,
      securityMode: 'password_only',
      kdfLevel: 'high',
      passwordHint: passwordHint.trim(),
      vaultIdHash: initialVaultIdHash,
      monotonicRevision: initialMonotonicRevision,
    });
    const envelopeJson = JSON.stringify(envelope, null, 2);
    assertEncryptedVaultPayload(envelopeJson);

    if (hasNativeAndroidSafBridge() || isRunningInAndroidApk()) {
      const targetName = stripDuplicateVaultFilenameSuffix(
        getLiveLocalSyncFilename() || CANONICAL_ACTIVE_VAULT_FILENAME
      );
      const safResult = await overwriteAndroidSafDocumentInPlace(
        targetName,
        envelopeJson,
        true
      );
      await createRollingAutoBackup(
        plaintextState,
        `Encrypted Bound Vault (${targetName})`,
        true,
        'manual_save',
        cleanPw,
        true,
        {
          jsonString: envelopeJson,
          filename: targetName,
        }
      ).catch(() => null);
      if (!safResult.overwroteNativeSaf) {
        return {
          ok: false,
          error:
            safResult.error ||
            'Failed to write encrypted vault to Android Downloads storage.',
        };
      }
      await writeEncryptedPayloadToOpfsAndMirror(
        targetName,
        envelopeJson,
        plaintextState.products.length
      );
      const verifiedEnv = assertEncryptedVaultPayload(envelopeJson);
      const verifiedDec = await decryptVaultEnvelope(verifiedEnv, {
        password: cleanPw,
        skipAntiRollbackCheck: true,
      });
      isAndroidSafTargetVerifiedInSession = true;
      clearActiveBoundPlaintextVaultSession();
      recordFileSyncMeta(targetName, true);
      await purgeLegacyUnboundVaultStorage();
      return {
        ok: true,
        filename: targetName,
        envelope: verifiedEnv,
        decryptedState: verifiedDec.state,
      };
    }

    const handle = getPinnedActiveFileHandle() || (await loadFileHandleFromIndexedDb());
    if (!handle) {
      const stagedSession = getActiveBoundPlaintextVaultSession();
      if (stagedSession) {
        const targetName = stripDuplicateVaultFilenameSuffix(
          stagedSession.filename || CANONICAL_ACTIVE_VAULT_FILENAME
        );
        await writeEncryptedPayloadToOpfsAndMirror(
          targetName,
          envelopeJson,
          plaintextState.products.length
        );
        const verifiedEnv = assertEncryptedVaultPayload(envelopeJson);
        const verifiedDec = await decryptVaultEnvelope(verifiedEnv, {
          password: cleanPw,
          skipAntiRollbackCheck: true,
        });
        clearActiveBoundPlaintextVaultSession();
        recordFileSyncMeta(targetName, true);
        await purgeLegacyUnboundVaultStorage();
        return {
          ok: true,
          filename: targetName,
          envelope: verifiedEnv,
          decryptedState: verifiedDec.state,
        };
      }
      return {
        ok: false,
        error: 'No bound desktop FileSystemFileHandle is active. Please click "Open vault file..." to bind a writable file first.',
      };
    }

    const wrote = await writePayloadToFileHandleAtomically(handle, envelopeJson, true);
    if (!wrote) {
      return {
        ok: false,
        error: 'Failed to write encrypted vault envelope to the bound file.',
      };
    }

    const verifyFile = await handle.getFile();
    const verifyText = await readImportedVaultFileText(verifyFile);
    const verifiedEnv = assertEncryptedVaultPayload(verifyText);
    const verifiedDec = await decryptVaultEnvelope(verifiedEnv, {
      password: cleanPw,
      skipAntiRollbackCheck: true,
    });
    const canonicalName = stripDuplicateVaultFilenameSuffix(
      verifyFile.name || handle.name || CANONICAL_ACTIVE_VAULT_FILENAME
    );
    isPinnedHandleVerifiedReadWrite = true;
    clearActiveBoundPlaintextVaultSession();
    await saveFileHandleToIndexedDb(handle);
    recordFileSyncMeta(canonicalName, true);
    await purgeLegacyUnboundVaultStorage();
    return {
      ok: true,
      filename: canonicalName,
      envelope: verifiedEnv,
      decryptedState: verifiedDec.state,
    };
  } catch (err: any) {
    return {
      ok: false,
      error: err?.message || 'Failed to encrypt and verify bound plaintext vault file.',
    };
  }
}

/**
 * Section 6 — Copies or dumps the 500-line FileSync diagnostic buffer to `.txt` or `.json`.
 * Gated by Vault Master Password authentication (`verifyMasterPasswordForPlaintextExport`).
 * Never uses the vault write path; on Android uses `navigator.share` when available or downloads/copies.
 */
export async function copyFileSyncDiagnosticsToClipboard(
  _format?: 'txt' | 'json',
  masterPasswordInput?: string | Uint8Array
): Promise<boolean> {
  const authRes = await verifyMasterPasswordForPlaintextExport(
    masterPasswordInput ?? ''
  );
  if (!authRes.valid) {
    return false;
  }
  const lines = getFileSyncDiagnosticLogs();
  const payload =
    lines.length > 0 ? lines.join('\n') : '[FileSync] (no log lines recorded)';
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(payload);
      return true;
    }
  } catch {
    // Fallback to textarea copy
  }
  if (typeof document !== 'undefined') {
    try {
      const ta = document.createElement('textarea');
      ta.value = payload;
      ta.setAttribute('readonly', 'true');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return Boolean(ok);
    } catch {
      return false;
    }
  }
  return false;
}

export async function exportFileSyncDiagnosticsDump(
  format: 'txt' | 'json',
  masterPasswordInput?: string | Uint8Array
): Promise<{
  success: boolean;
  filename: string;
  method: 'share' | 'download' | 'clipboard';
  error?: string;
}> {
  const isoStamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const filename =
    format === 'json'
      ? `Re_FileSync_Diagnostics_${isoStamp}.json`
      : `Re_FileSync_Diagnostics_${isoStamp}.txt`;

  const authRes = await verifyMasterPasswordForPlaintextExport(
    masterPasswordInput ?? ''
  );
  if (!authRes.valid) {
    return {
      success: false,
      filename,
      method: 'download',
      error:
        authRes.error ||
        'AUTH_REQUIRED: Enter your Vault Master Password to export diagnostics.',
    };
  }

  const stamp = getBuildStampInfo();
  const lines = getFileSyncDiagnosticLogs();
  const syncStatus = getFileSyncStatus();

  const content =
    format === 'json'
      ? JSON.stringify(
          {
            exportedAt: new Date().toISOString(),
            buildStamp: stamp,
            boundFile: {
              hasLiveFileHandle: syncStatus.hasLiveFileHandle,
              linkedFileName: syncStatus.linkedFileName,
              lastSyncedAt: syncStatus.lastSyncedAt,
            },
            storeRevision: diagStoreRevisionCounter,
            lastObservedCounts: lastObservedDiagCounts,
            lineCount: lines.length,
            maxCapacity: MAX_FILESYNC_DIAG_LINES,
            lines,
          },
          null,
          2
        )
      : [
          `# Rescripting House — FileSync & Background Activity Diagnostics`,
          `ExportedAt: ${new Date().toISOString()}`,
          `BundleHash: ${stamp.bundleHash}`,
          `BuildTime: ${stamp.buildTime}`,
          `NativeBridgeVersion: ${stamp.nativeBridgeVersion}`,
          `Origin: ${stamp.origin} (isSecureContext=${stamp.isSecureContext}, isChromium=${stamp.isChromium}, hasNativeAndroidSafBridge=${stamp.hasNativeAndroidSafBridge})`,
          `BoundFile: ${syncStatus.linkedFileName || 'unbound'} (hasLiveFileHandle=${syncStatus.hasLiveFileHandle})`,
          `StoreRevision: ${diagStoreRevisionCounter}`,
          `Lines: ${lines.length}/${MAX_FILESYNC_DIAG_LINES}`,
          `--------------------------------------------------------------------------------`,
          ...(lines.length > 0
            ? lines
            : ['[FileSync] (no log lines recorded)']),
        ].join('\n');

  const mimeType =
    format === 'json' ? 'application/json' : 'text/plain;charset=utf-8';

  // On Android, prefer navigator.share (share sheet) so dumps never touch the vault write path
  if (
    isRunningInAndroidApk() &&
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function'
  ) {
    try {
      await navigator.share({
        title: filename,
        text: content,
      });
      return { success: true, filename, method: 'share' };
    } catch (shareErr: any) {
      if (shareErr?.name === 'AbortError') {
        return {
          success: false,
          filename,
          method: 'share',
          error: 'Share cancelled.',
        };
      }
      // Fall through to download/clipboard
    }
  }

  const dl = downloadFileUniversal(filename, content, mimeType);
  if (dl.success) {
    return { success: true, filename, method: 'download' };
  }

  const copied = await copyFileSyncDiagnosticsToClipboard(
    format,
    masterPasswordInput
  );
  if (copied) {
    return { success: true, filename, method: 'clipboard' };
  }

  return {
    success: false,
    filename,
    method: 'download',
    error: dl.error || 'Could not export diagnostics dump.',
  };
}

export interface UnlockPermissionGateResult {
  hasStoredHandle: boolean;
  permissionState:
    | 'granted'
    | 'prompt'
    | 'denied'
    | 'no-handle'
    | 'android-saf';
  granted: boolean;
  handle: any | null;
  filename: string;
  error?: string;
}

/**
 * Desktop Unlock Permission Gate:
 * Must be invoked in the raw `onClick`/`onSubmit` of the Unlock button BEFORE PBKDF2 key derivation
 * (within Chromium's ~5s transient activation window).
 * - Calls `queryPermission({ mode: 'readwrite' })` on the module-hydrated handle.
 * - If not `'granted'`, calls `requestPermission({ mode: 'readwrite' })` before PBKDF2.
 * - If permission is denied (or not `'granted'`), dispatches a visible "Reconnect vault file" state
 *   and returns `granted: false` so the Unlock modal never proceeds silently.
 */
export async function verifyOrRequestDesktopHandlePermissionOnUnlock(
  preferredFilename?: string | null
): Promise<UnlockPermissionGateResult> {
  const fallbackName = stripDuplicateVaultFilenameSuffix(
    preferredFilename ||
      activeFileName ||
      getLiveLocalSyncFilename() ||
      CANONICAL_ACTIVE_VAULT_FILENAME
  );

  if (hasNativeAndroidSafBridge()) {
    logFileSyncDiag(
      'INFO',
      'Unlock',
      `Platform branch ANDROID_SAF_BRIDGE detected — skipping desktop FileSystemFileHandle permission gate.`
    );
    return {
      hasStoredHandle: false,
      permissionState: 'android-saf',
      granted: true,
      handle: null,
      filename: fallbackName,
    };
  }

  let handle = preloadedVaultFileHandle || getPinnedActiveFileHandle();
  if (!handle) {
    await hydrateStoredFileHandleAtBoot().catch(() => null);
    handle =
      preloadedVaultFileHandle ||
      getPinnedActiveFileHandle() ||
      (await loadFileHandleFromIndexedDb().catch(() => null));
  }
  if (!handle) {
    logFileSyncDiag(
      'WARN',
      'Unlock',
      `No hydrated FileSystemFileHandle in module scope or IndexedDB during Unlock (filename="${fallbackName}").`
    );
    return {
      hasStoredHandle: false,
      permissionState: 'no-handle',
      granted: false,
      handle: null,
      filename: fallbackName,
    };
  }

  pinActiveFileHandleInMemory(handle);
  const handleFilename = stripDuplicateVaultFilenameSuffix(
    handle.name || fallbackName
  );

  // Reuse any in-flight tick-0 synchronous permission request started in the Unlock click handler
  // so we never fire duplicate post-await permission prompts or lose transient activation.
  if (inFlightSynchronousPermissionPromise) {
    const activePermPromise = inFlightSynchronousPermissionPromise;
    const inflightGranted = await new Promise<boolean>((resolve) => {
      let settled = false;
      const done = (val: boolean) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        unregisterAbort();
        resolve(val);
      };
      const unregisterAbort = registerActiveDesktopUnlockWaitAbort(() => done(false));
      const timer = setTimeout(
        () => done(false),
        BOUNDED_INTERACTIVE_PERMISSION_PROMPT_TIMEOUT_MS
      );
      Promise.resolve(activePermPromise).then(
        (res) => done(Boolean(res)),
        () => done(false)
      );
    });
    if (inflightGranted) {
      isPinnedHandleVerifiedReadWrite = true;
      dispatchDesktopSaveUiStatus({
        status: 'idle',
        filename: handleFilename,
      });
      return {
        hasStoredHandle: true,
        permissionState: 'granted',
        granted: true,
        handle,
        filename: handleFilename,
      };
    }
  }

  if (
    isPinnedHandleVerifiedReadWrite &&
    handle === getPinnedActiveFileHandle()
  ) {
    dispatchDesktopSaveUiStatus({
      status: 'idle',
      filename: handleFilename,
    });
    return {
      hasStoredHandle: true,
      permissionState: 'granted',
      granted: true,
      handle,
      filename: handleFilename,
    };
  }

  let permState: 'granted' | 'prompt' | 'denied' = 'prompt';
  let readPermAlreadyGranted = hasVerifiedBoundReadSessionForHandle(handle);

  // Step 1: Call queryPermission({ mode: 'readwrite' }) — and if not granted, passively check { mode: 'read' }.
  // Unlock is strictly read-only: when read permission is already granted, never block Unlock on a write prompt.
  if (typeof handle.queryPermission === 'function') {
    permState = await withBoundedStorageTimeout<'granted' | 'prompt' | 'denied'>(
      async () => {
        try {
          const queried = await handle.queryPermission({ mode: 'readwrite' });
          const normalized =
            queried === 'granted' || queried === 'denied' ? queried : 'prompt';
          logFileSyncDiag(
            'INFO',
            'Unlock',
            `queryPermission({ mode: 'readwrite' }) => "${normalized}" (${handleFilename})`
          );
          return normalized;
        } catch (err) {
          logFileIoError('queryPermission', err);
          return 'prompt';
        }
      },
      'prompt',
      500
    );
    if (permState !== 'granted' && !readPermAlreadyGranted) {
      const readState = await withBoundedStorageTimeout<'granted' | 'prompt' | 'denied'>(
        async () => {
          try {
            const rq = await handle.queryPermission({ mode: 'read' });
            return rq === 'granted' || rq === 'denied' ? rq : 'prompt';
          } catch {
            return 'prompt';
          }
        },
        'prompt',
        400
      );
      if (readState === 'granted') {
        readPermAlreadyGranted = true;
      }
    }
  } else if (typeof handle.requestPermission !== 'function') {
    permState =
      typeof handle.createWritable === 'function' ? 'granted' : 'denied';
  }

  // Step 2: If neither readwrite nor read is granted, request permission BEFORE PBKDF2 key derivation
  // with a human-scale 15s interactive prompt window and immediate Cancel abort support.
  if (
    permState !== 'granted' &&
    !readPermAlreadyGranted &&
    typeof handle.requestPermission === 'function' &&
    !hasVerifiedBoundReadSessionForHandle(handle) &&
    !wasReadWritePromptRecentlyAttemptedForHandle(handle)
  ) {
    try {
      lastSynchronousPermissionAttempt = { handle, atMs: Date.now() };
      markFileSystemDialogActive(BOUNDED_INTERACTIVE_PERMISSION_PROMPT_TIMEOUT_MS);
      emitDesktopUnlockWaitState(
        true,
        `Approve browser permission prompt for ${handleFilename}…`
      );
      const requested = await new Promise<string>((resolve, reject) => {
        let settled = false;
        const finishResolve = (val: string) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          unregisterAbort();
          resolve(val);
        };
        const finishReject = (err: unknown) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          unregisterAbort();
          reject(err);
        };
        const unregisterAbort = registerActiveDesktopUnlockWaitAbort(() => {
          const err = new Error('Permission wait cancelled by user.');
          err.name = 'AbortError';
          finishReject(err);
        });
        const timer = setTimeout(() => {
          const err = new Error(
            `handle.requestPermission timed out after ${BOUNDED_INTERACTIVE_PERMISSION_PROMPT_TIMEOUT_MS}ms`
          );
          err.name = 'TimeoutError';
          finishReject(err);
        }, BOUNDED_INTERACTIVE_PERMISSION_PROMPT_TIMEOUT_MS);
        try {
          Promise.resolve(handle.requestPermission({ mode: 'readwrite' })).then(
            finishResolve,
            finishReject
          );
        } catch (syncErr) {
          finishReject(syncErr);
        }
      });
      clearFileSystemDialogActive(800);
      emitDesktopUnlockWaitState(false, null);
      permState =
        requested === 'granted' || requested === 'denied'
          ? requested
          : 'prompt';
      logFileSyncDiag(
        'INFO',
        'Unlock',
        `requestPermission({ mode: 'readwrite' }) => "${permState}" (${handleFilename})`
      );
      if (permState === 'denied') {
        pinActiveFileHandleInMemory(null, true);
      }
    } catch (err: any) {
      clearFileSystemDialogActive(err?.name === 'TimeoutError' || err?.name === 'AbortError' ? 0 : 800);
      emitDesktopUnlockWaitState(false, null);
      if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
        permState = 'prompt';
        isPinnedHandleVerifiedReadWrite = false;
        logFileSyncDiag(
          'WARN',
          'Unlock',
          `requestPermission({ mode: 'readwrite' }) ${err?.name === 'AbortError' ? 'cancelled' : `timed out after ${BOUNDED_INTERACTIVE_PERMISSION_PROMPT_TIMEOUT_MS}ms`} (${handleFilename}) — continuing read verification.`
        );
      } else {
        const diag = logFileIoError('requestPermission', err);
        const isActivationSecurityError = diag.errorName === 'SecurityError';
        permState = isActivationSecurityError ? 'prompt' : 'denied';
        isPinnedHandleVerifiedReadWrite = false;
        if (err?.name === 'NotFoundError') {
          pinActiveFileHandleInMemory(null, true);
        }
        const errMsg = `Reconnect vault file (${diag.errorName}: ${diag.errorMessage})`;
        dispatchDesktopSaveUiStatus({
          status: 'permission-required',
          filename: handleFilename,
          error: errMsg,
        });
        return {
          hasStoredHandle: true,
          permissionState: permState,
          granted: false,
          handle,
          filename: handleFilename,
          error: errMsg,
        };
      }
    }
  }

  if (permState === 'granted') {
    isPinnedHandleVerifiedReadWrite = true;
    dispatchDesktopSaveUiStatus({
      status: 'idle',
      filename: handleFilename,
    });
    return {
      hasStoredHandle: true,
      permissionState: 'granted',
      granted: true,
      handle,
      filename: handleFilename,
    };
  }

  isPinnedHandleVerifiedReadWrite = false;
  const denyMsg = `Reconnect vault file — write permission is "${permState}" for ${handleFilename}`;
  dispatchDesktopSaveUiStatus({
    status: 'permission-required',
    filename: handleFilename,
    error: 'Reconnect vault file — Click to re-enable saving',
  });
  return {
    hasStoredHandle: true,
    permissionState: permState,
    granted: false,
    handle,
    filename: handleFilename,
    error: denyMsg,
  };
}

/**
 * Legacy helper wrapper calling `verifyOrRequestDesktopHandlePermissionOnUnlock`.
 */
export function requestUnlockHandlePermissionBeforeAwait(
  preferredFilename?: string | null
): Promise<boolean> {
  const tracked = verifyOrRequestDesktopHandlePermissionOnUnlock(
    preferredFilename
  ).then((res) => res.granted);
  inFlightSynchronousPermissionPromise = tracked;
  tracked.finally(() => {
    if (inFlightSynchronousPermissionPromise === tracked) {
      inFlightSynchronousPermissionPromise = null;
    }
  });
  return tracked;
}

/**
 * Click handler for the "Click to re-enable saving / Reconnect vault file" badge (and Unlock modal reconnect button).
 * 1. Line 1 (no await before it): if a handle exists, calls `handle.requestPermission({ mode: 'readwrite' })`.
 *    If no handle exists, calls `showSaveFilePicker()` or `showOpenFilePicker()`.
 * 2. Logs click arrival at top of handler, logs every error with `err.name` and `err.message`,
 *    and logs the returned permission state.
 * 3. On `'granted'`, stores the handle in the module variable (`preloadedVaultFileHandle`) and `globalThis`,
 *    then flushes the write queue and waits for `writable.close()`.
 * 4. On anything else, dispatches a visible `"Permission not granted"` message on the badge.
 */
export async function reEnableDesktopFileSavingFromUserGesture(): Promise<boolean> {
  const existingHandle =
    preloadedVaultFileHandle ||
    activeFileHandle ||
    cachedIdbFileHandle ||
    getPinnedActiveFileHandle() ||
    null;

  let rawPermissionPromise: Promise<string> | null = null;
  let rawPickerPromise: Promise<any> | null = null;
  let syncError: unknown = null;

  // Line 1 (NO await before it): call handle.requestPermission({ mode: 'readwrite' }) if handle exists,
  // otherwise call showSaveFilePicker() or showOpenFilePicker().
  if (
    existingHandle &&
    typeof existingHandle.requestPermission === 'function'
  ) {
    try {
      markFileSystemDialogActive(15000);
      rawPermissionPromise = Promise.resolve(
        existingHandle.requestPermission({ mode: 'readwrite' })
      );
    } catch (err) {
      clearFileSystemDialogActive(400);
      syncError = err;
    }
  } else if (
    typeof window !== 'undefined' &&
    typeof (window as any).showSaveFilePicker === 'function'
  ) {
    try {
      const suggested = stripDuplicateVaultFilenameSuffix(
        activeFileName ||
          activeFileEncryptionContext?.filename ||
          CANONICAL_ACTIVE_VAULT_FILENAME
      );
      markFileSystemDialogActive(60000);
      rawPickerPromise = Promise.resolve(
        (window as any).showSaveFilePicker({
          suggestedName: suggested,
          types: [
            {
              description: 'Post-Quantum Encrypted Vault File (.qvault.json)',
              accept: {
                'application/json': ['.json', '.qvault', '.rhvault'],
                'text/plain': ['.json', '.qvault', '.rhvault', '.txt'],
              },
            },
          ],
        })
      );
    } catch (err) {
      clearFileSystemDialogActive(400);
      syncError = err;
    }
  } else if (
    typeof window !== 'undefined' &&
    typeof (window as any).showOpenFilePicker === 'function'
  ) {
    try {
      markFileSystemDialogActive(60000);
      rawPickerPromise = Promise.resolve(
        (window as any).showOpenFilePicker({
          multiple: false,
          types: [
            {
              description: 'Post-Quantum Encrypted Vault File (.qvault.json)',
              accept: {
                'application/json': ['.json', '.qvault', '.rhvault'],
                'text/plain': ['.json', '.qvault', '.rhvault', '.txt'],
              },
            },
          ],
        })
      );
    } catch (err) {
      clearFileSystemDialogActive(400);
      syncError = err;
    }
  }

  console.log(
    `[FileSync][BadgeClick] Click arrived at reEnableDesktopFileSavingFromUserGesture (hasExistingHandle=${Boolean(
      existingHandle
    )}, handleName="${existingHandle?.name || 'none'}")`
  );

  let targetHandle: any = existingHandle;
  let permState = 'denied';
  let failureReason = '';

  if (syncError) {
    const diag = logFileIoError('requestPermission', syncError);
    failureReason = `${diag.errorName}: ${diag.errorMessage}`;
    console.log(
      `[FileSync][BadgeClick] Synchronous invocation threw — err.name="${diag.errorName}" err.message="${diag.errorMessage}"`
    );
  } else if (rawPermissionPromise) {
    try {
      permState = await rawPermissionPromise;
      clearFileSystemDialogActive(800);
      console.log(
        `[FileSync][BadgeClick] handle.requestPermission({ mode: 'readwrite' }) returned permission state => "${permState}"`
      );
      if (permState !== 'granted') {
        failureReason = `state=${permState}`;
      }
    } catch (err) {
      clearFileSystemDialogActive(800);
      const diag = logFileIoError('requestPermission', err);
      permState = 'denied';
      failureReason = `${diag.errorName}: ${diag.errorMessage}`;
      console.log(
        `[FileSync][BadgeClick] handle.requestPermission rejected — err.name="${diag.errorName}" err.message="${diag.errorMessage}"`
      );
    }
  } else if (rawPickerPromise) {
    try {
      const pickedRaw = await rawPickerPromise;
      clearFileSystemDialogActive(800);
      const pickedHandle = Array.isArray(pickedRaw) ? pickedRaw[0] : pickedRaw;
      if (pickedHandle) {
        targetHandle = pickedHandle;
        if (typeof pickedHandle.queryPermission === 'function') {
          try {
            permState = await pickedHandle.queryPermission({
              mode: 'readwrite',
            });
          } catch (qErr) {
            logFileIoError('queryPermission', qErr);
            permState = 'granted';
          }
        } else {
          permState = 'granted';
        }
        if (
          permState !== 'granted' &&
          typeof pickedHandle.requestPermission === 'function'
        ) {
          try {
            permState = await pickedHandle.requestPermission({
              mode: 'readwrite',
            });
          } catch (rErr) {
            const diag = logFileIoError('requestPermission', rErr);
            failureReason = `${diag.errorName}: ${diag.errorMessage}`;
          }
        }
        console.log(
          `[FileSync][BadgeClick] File picker resolved handle "${pickedHandle.name || ''}" with permission state => "${permState}"`
        );
      } else {
        permState = 'denied';
        failureReason = 'No file selected';
        console.log(
          `[FileSync][BadgeClick] File picker returned empty handle — permission state => "${permState}"`
        );
      }
    } catch (err) {
      clearFileSystemDialogActive(800);
      const diag = logFileIoError('requestPermission', err);
      permState = 'denied';
      failureReason = `${diag.errorName}: ${diag.errorMessage}`;
      console.log(
        `[FileSync][BadgeClick] File picker rejected — err.name="${diag.errorName}" err.message="${diag.errorMessage}"`
      );
    }
  } else {
    permState = 'denied';
    failureReason = 'File System Access API unavailable';
    console.log(
      `[FileSync][BadgeClick] No handle or File Picker available — permission state => "${permState}"`
    );
  }

  if (permState !== 'granted' || !targetHandle) {
    isPinnedHandleVerifiedReadWrite = false;
    const visibleMsg = failureReason
      ? `Permission not granted (${failureReason}) — Click to re-enable saving`
      : `Permission not granted (${permState}) — Click to re-enable saving`;
    dispatchDesktopSaveUiStatus({
      status: 'permission-required',
      filename:
        targetHandle?.name ||
        activeFileName ||
        CANONICAL_ACTIVE_VAULT_FILENAME,
      error: visibleMsg,
    });
    return false;
  }

  // On 'granted': store handle in module variable (`preloadedVaultFileHandle`) and `globalThis`
  const g = typeof globalThis !== 'undefined' ? (globalThis as any) : null;
  pinActiveFileHandleInMemory(targetHandle);
  isPinnedHandleVerifiedReadWrite = true;
  if (g) {
    g[GLOBAL_ACTIVE_FILE_HANDLE_KEY] = targetHandle;
    g[GLOBAL_LEGACY_FILE_HANDLE_KEY] = targetHandle;
  }
  const resolvedFilename = stripDuplicateVaultFilenameSuffix(
    targetHandle.name ||
      activeFileName ||
      activeFileEncryptionContext?.filename ||
      CANONICAL_ACTIVE_VAULT_FILENAME
  );
  recordFileSyncMeta(resolvedFilename, true);
  await saveFileHandleToIndexedDb(targetHandle);

  // Flush the write queue and wait for writable.close()
  if (latestInMemoryVaultState) {
    const res = await commitActiveVaultInPlaceAtomically(
      latestInMemoryVaultState,
      {
        reason: 'Re-enabled Desktop Auto-Save',
        trigger: 'manual_save',
        autoBindHandleOnGesture: false,
        forceOverwrite: true,
      }
    );
    if (res.success && res.overwroteInPlace) {
      console.log(
        `[FileSync][BadgeClick] Flushed write queue and writable.close() resolved for "${resolvedFilename}"`
      );
      return true;
    }
  }

  // Fallback flush if an encrypted envelope is already staged in local storage
  const cachedEnvelope = loadLocalEncryptedVaultEnvelope();
  if (cachedEnvelope) {
    const rawJson = JSON.stringify(cachedEnvelope, null, 2);
    const wroteDirect = await writePayloadToFileHandleAtomically(
      targetHandle,
      rawJson,
      false
    );
    if (wroteDirect) {
      dispatchDesktopSaveUiStatus({
        status: 'saved',
        filename: resolvedFilename,
      });
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('rh-vault-overwritten-in-place', {
            detail: {
              filename: resolvedFilename,
              usedLiveHandle: true,
              reason: 'Re-enabled Desktop Auto-Save',
              updatedAt: new Date().toISOString(),
            },
          })
        );
      }
      console.log(
        `[FileSync][BadgeClick] Flushed encrypted envelope and writable.close() resolved for "${resolvedFilename}"`
      );
      return true;
    }
    const diag = lastFileIoDiagnostic
      ? `${lastFileIoDiagnostic.operation}: ${lastFileIoDiagnostic.errorName} (${lastFileIoDiagnostic.errorMessage})`
      : 'Disk write failed after permission grant';
    dispatchDesktopSaveUiStatus({
      status: 'error',
      filename: resolvedFilename,
      error: diag,
    });
    return false;
  }

  // Permission granted, no pending payload staged yet; clear permission-required badge without false checkmark
  dispatchDesktopSaveUiStatus({
    status: 'idle',
    filename: resolvedFilename,
  });
  return true;
}

export function triggerSynchronousRamHandlePermissionRequest(
  allowPickerIfUnbound = false,
  preferredFilename?: string | null,
  fromExplicitUserGesture = false
): Promise<any | null> {
  const ramHandle = getPinnedActiveFileHandle() || preloadedVaultFileHandle;
  const canPromptNow =
    fromExplicitUserGesture || hasActiveUserGestureActivation();

  if (ramHandle) {
    pinActiveFileHandleInMemory(ramHandle);

    if (isPinnedHandleVerifiedReadWrite) {
      return Promise.resolve(ramHandle);
    }

    // Pass 55: When this exact handle was freshly picked & read via openAndBindVaultFileOnLogin in this session,
    // Unlock is strictly read-only — skip blocking on readwrite requestPermission and query passively so
    // Chrome's per-origin permission queue can never freeze Unlock.
    if (hasVerifiedBoundReadSessionForHandle(ramHandle)) {
      if (typeof ramHandle.queryPermission === 'function') {
        return withBoundedStorageTimeout<string>(
          () => Promise.resolve(ramHandle.queryPermission({ mode: 'readwrite' })),
          'prompt',
          350
        ).then((status) => {
          isPinnedHandleVerifiedReadWrite = status === 'granted';
          return ramHandle;
        });
      }
      return Promise.resolve(ramHandle);
    }

    if (
      canPromptNow &&
      typeof ramHandle.requestPermission === 'function'
    ) {
      try {
        const promptHandleName = stripDuplicateVaultFilenameSuffix(
          ramHandle.name ||
            preferredFilename ||
            activeFileName ||
            CANONICAL_ACTIVE_VAULT_FILENAME
        );
        lastSynchronousPermissionAttempt = { handle: ramHandle, atMs: Date.now() };
        markFileSystemDialogActive(BOUNDED_PERMISSION_REQUEST_TIMEOUT_MS);
        emitDesktopUnlockWaitState(
          true,
          `Checking file permission for ${promptHandleName}…`
        );
        // CRITICAL: Invoke requestPermission synchronously on stack tick 0 before any await/microtask
        const rawReqPromise = Promise.resolve(
          ramHandle.requestPermission({ mode: 'readwrite' })
        );
        const rawTracked = rawReqPromise
          .then((status: string) => {
            clearFileSystemDialogActive(400);
            emitDesktopUnlockWaitState(false, null);
            const granted = status === 'granted';
            isPinnedHandleVerifiedReadWrite = granted;
            logFileSyncDiag(
              'INFO',
              'Unlock',
              `Synchronous tick-0 requestPermission({ mode: 'readwrite' }) => "${status}" (${promptHandleName})`
            );
            if (granted) {
              dispatchDesktopSaveUiStatus({
                status: 'idle',
                filename: promptHandleName,
              });
            } else if (status === 'denied') {
              pinActiveFileHandleInMemory(null, true);
            }
            return granted;
          })
          .catch((err: any) => {
            clearFileSystemDialogActive(0);
            emitDesktopUnlockWaitState(false, null);
            logFileIoError('requestPermission', err);
            isPinnedHandleVerifiedReadWrite = false;
            if (err?.name === 'NotFoundError') {
              pinActiveFileHandleInMemory(null, true);
            }
            return false;
          });
        const trackedBool = new Promise<boolean>((resolve) => {
          let settled = false;
          const finish = (granted: boolean) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            unregisterAbort();
            clearFileSystemDialogActive(granted ? 400 : 0);
            emitDesktopUnlockWaitState(false, null);
            resolve(granted);
          };
          const unregisterAbort = registerActiveDesktopUnlockWaitAbort(() =>
            finish(false)
          );
          const timer = setTimeout(
            () => finish(false),
            BOUNDED_PERMISSION_REQUEST_TIMEOUT_MS
          );
          rawTracked.then(finish, () => finish(false));
        });
        inFlightSynchronousPermissionPromise = trackedBool;
        trackedBool.finally(() => {
          if (inFlightSynchronousPermissionPromise === trackedBool) {
            inFlightSynchronousPermissionPromise = null;
          }
        });
        return trackedBool.then(() => ramHandle);
      } catch (err: any) {
        clearFileSystemDialogActive(800);
        emitDesktopUnlockWaitState(false, null);
        logFileIoError('requestPermission', err);
        isPinnedHandleVerifiedReadWrite = false;
        if (err?.name === 'NotFoundError') {
          pinActiveFileHandleInMemory(null, true);
        }
        return Promise.resolve(ramHandle);
      }
    }

    if (canPromptNow) {
      return verifyOrRequestDesktopHandlePermissionOnUnlock(
        preferredFilename
      ).then(() => ramHandle);
    }

    if (typeof ramHandle.queryPermission === 'function') {
      return withBoundedStorageTimeout<string>(
        () => Promise.resolve(ramHandle.queryPermission({ mode: 'readwrite' })),
        'prompt',
        500
      )
        .then((status: string) => {
          isPinnedHandleVerifiedReadWrite = status === 'granted';
          return ramHandle;
        })
        .catch((err: unknown) => {
          logFileIoError('queryPermission', err);
          isPinnedHandleVerifiedReadWrite = false;
          return ramHandle;
        });
    }

    return Promise.resolve(ramHandle);
  }

  if (
    allowPickerIfUnbound &&
    !hasNativeAndroidSafBridge() &&
    canPromptNow &&
    canUseFileSystemAccessPicker() &&
    typeof (window as any).showSaveFilePicker === 'function'
  ) {
    if (inFlightSynchronousHandleBindPromise) {
      return inFlightSynchronousHandleBindPromise;
    }
    const suggested = stripDuplicateVaultFilenameSuffix(
      preferredFilename ||
        activeFileName ||
        activeFileEncryptionContext?.filename ||
        CANONICAL_ACTIVE_VAULT_FILENAME
    );
    try {
      markFileSystemDialogActive(60000);
      const rawPickerPromise = (window as any).showSaveFilePicker({
        suggestedName: suggested,
        types: [
          {
            description: 'Post-Quantum Encrypted Vault File (.qvault.json)',
            accept: {
              'application/json': ['.json', '.qvault', '.rhvault'],
              'text/plain': ['.json', '.qvault', '.rhvault', '.txt'],
            },
          },
        ],
      });
      const bindPromise = Promise.resolve(rawPickerPromise)
        .then(async (pickedHandle: any) => {
          clearFileSystemDialogActive(1000);
          if (!pickedHandle) return null;
          pinActiveFileHandleInMemory(pickedHandle);
          isPinnedHandleVerifiedReadWrite = true;
          const resolvedPickedName = stripDuplicateVaultFilenameSuffix(
            pickedHandle.name || suggested
          );
          recordFileSyncMeta(resolvedPickedName, true);
          await saveFileHandleToIndexedDb(pickedHandle);
          return pickedHandle;
        })
        .catch((err: unknown) => {
          clearFileSystemDialogActive(800);
          logFileIoError('requestPermission', err);
          return null;
        })
        .finally(() => {
          if (inFlightSynchronousHandleBindPromise === bindPromise) {
            inFlightSynchronousHandleBindPromise = null;
          }
        });
      inFlightSynchronousHandleBindPromise = bindPromise;
      return bindPromise;
    } catch (err) {
      clearFileSystemDialogActive(400);
      logFileIoError('requestPermission', err);
      return Promise.resolve(null);
    }
  }

  return Promise.resolve(null);
}

/**
 * Checks or requests `readwrite` permission on a FileSystemFileHandle.
 * Logs `err.name` and `err.message` from every `queryPermission` and `requestPermission` call.
 * Returns `true` ONLY when permission is verified `'granted'`.
 */
export async function ensureFileHandleReadWritePermission(
  handle: any,
  requestIfPrompt = true
): Promise<boolean> {
  if (!handle) return false;
  const isActivePinned = handle === getPinnedActiveFileHandle();

  if (isActivePinned && inFlightSynchronousPermissionPromise) {
    const inflightGranted = await inFlightSynchronousPermissionPromise.catch(
      (err) => {
        logFileIoError('requestPermission', err);
        return false;
      }
    );
    if (inflightGranted) {
      isPinnedHandleVerifiedReadWrite = true;
      return true;
    }
  }

  // 1. Query current permission state first (bounded sub-second)
  if (typeof handle.queryPermission === 'function') {
    const currentStatus = await withBoundedStorageTimeout<string>(
      async () => {
        try {
          return await handle.queryPermission({ mode: 'readwrite' });
        } catch (err) {
          logFileIoError('queryPermission', err);
          return 'prompt';
        }
      },
      'prompt',
      500
    );
    console.info(
      `[FileSync][FSAA] queryPermission({ mode: 'readwrite' }) => "${currentStatus}" (${handle.name || CANONICAL_ACTIVE_VAULT_FILENAME})`
    );
    if (currentStatus === 'granted') {
      if (isActivePinned) {
        isPinnedHandleVerifiedReadWrite = true;
      }
      return true;
    }
  } else if (typeof handle.requestPermission !== 'function') {
    const writableSupported = typeof handle.createWritable === 'function';
    if (writableSupported && isActivePinned) {
      isPinnedHandleVerifiedReadWrite = true;
    }
    return writableSupported;
  }

  // 2. Invoke requestPermission when explicitly requested by a user-initiated flow (requestIfPrompt === true)
  if (requestIfPrompt && typeof handle.requestPermission === 'function') {
    try {
      markFileSystemDialogActive(15000);
      const requestedStatus = await withBoundedStorageTimeout<string>(
        async () => {
          try {
            return await handle.requestPermission({
              mode: 'readwrite',
            });
          } catch (err) {
            logFileIoError('requestPermission', err);
            return 'prompt';
          }
        },
        'prompt',
        1200
      );
      clearFileSystemDialogActive(800);
      console.info(
        `[FileSync][FSAA] requestPermission({ mode: 'readwrite' }) => "${requestedStatus}" (${handle.name || CANONICAL_ACTIVE_VAULT_FILENAME})`
      );
      if (requestedStatus === 'granted') {
        if (isActivePinned) {
          isPinnedHandleVerifiedReadWrite = true;
        }
        return true;
      }
    } catch (err) {
      clearFileSystemDialogActive(400);
      logFileIoError('requestPermission', err);
    }
  }

  if (isActivePinned) {
    isPinnedHandleVerifiedReadWrite = false;
  }
  return false;
}

/**
 * Atomic FileSystemFileHandle Write:
 * - Writes ONLY when `readwrite` permission is `'granted'`.
 * - Every `createWritable({ keepExistingData: false })` is paired with an awaited `close()`
 *   (the atomic commit) or `abort()` on error.
 * - Logs every `createWritable`, `write`, `close`, `abort`, and caught exception (`err.name`, `err.message`).
 * - Surfaces `NotAllowedError`, `NoModificationAllowedError`, and any other error in the UI.
 */
async function writePayloadToFileHandleAtomically(
  handle: any,
  encryptedJson: string,
  requestPermissionIfNeeded = false
): Promise<boolean> {
  if (!handle || typeof handle.createWritable !== 'function') return false;
  assertEncryptedVaultPayload(encryptedJson);

  const handleLabel = handle.name || CANONICAL_ACTIVE_VAULT_FILENAME;
  const permPromise = ensureFileHandleReadWritePermission(
    handle,
    requestPermissionIfNeeded && hasActiveUserGestureActivation()
  );

  const executeSerializedWrite = async (): Promise<boolean> => {
    let hasPerm = false;
    try {
      hasPerm = await permPromise;
    } catch (permErr) {
      logFileIoError('queryPermission', permErr);
      hasPerm = false;
    }
    // Strictly require permission === 'granted' before calling createWritable
    if (!hasPerm) {
      isPinnedHandleVerifiedReadWrite = false;
      console.warn(
        `[FileSync][FSAA] Skipping createWritable() for "${handleLabel}" because readwrite permission is not granted.`
      );
      return false;
    }

    let writable: any = null;
    try {
      console.info(
        `[FileSync][FSAA] Calling createWritable({ keepExistingData: false }) for "${handleLabel}"`
      );
      try {
        writable = await handle.createWritable({ keepExistingData: false });
        console.info(
          `[FileSync][FSAA] createWritable({ keepExistingData: false }) succeeded (${handleLabel})`
        );
      } catch (createErr) {
        logFileIoError('createWritable', createErr);
        throw createErr;
      }

      console.info(
        `[FileSync][FSAA] Calling writable.write(${encryptedJson.length} bytes) for "${handleLabel}"`
      );
      try {
        await writable.write(encryptedJson);
        console.info(
          `[FileSync][FSAA] writable.write(${encryptedJson.length} bytes) succeeded (${handleLabel})`
        );
      } catch (writeErr) {
        logFileIoError('write', writeErr);
        throw writeErr;
      }

      console.info(
        `[FileSync][FSAA] Calling writable.close() (atomic commit) for "${handleLabel}"`
      );
      try {
        await writable.close();
        writable = null;
        console.info(
          `[FileSync][FSAA] writable.close() succeeded — atomic disk write committed (${handleLabel})`
        );
      } catch (closeErr) {
        logFileIoError('close', closeErr);
        throw closeErr;
      }

      if (handle === getPinnedActiveFileHandle()) {
        isPinnedHandleVerifiedReadWrite = true;
      }

      if (typeof handle.getFile === 'function') {
        try {
          const verifiedFile = await handle.getFile();
          if (
            verifiedFile &&
            typeof verifiedFile.size === 'number' &&
            verifiedFile.size <= 0
          ) {
            const zeroErr = new Error(
              'Verified file size on disk was 0 bytes after close.'
            );
            logFileIoError('close', zeroErr);
            dispatchDesktopSaveUiStatus({
              status: 'error',
              filename: handleLabel,
              error: `close: Error (${zeroErr.message})`,
            });
            return false;
          }
        } catch (verifyErr) {
          console.warn(
            `[FileSync][FSAA] Post-close getFile() verification notice for "${handleLabel}": ${(verifyErr as any)?.name || 'Error'}: ${(verifyErr as any)?.message || String(verifyErr)}`
          );
        }
      }
      return true;
    } catch (err: any) {
      isPinnedHandleVerifiedReadWrite = false;
      const errName = String(err?.name || 'Error');
      const errMsg = String(err?.message || 'Atomic file write failed');
      console.error(
        `[FileSync][FSAA] Caught exception during writePayloadToFileHandleAtomically("${handleLabel}") — err.name="${errName}" err.message="${errMsg}"`
      );
      if (writable && typeof writable.abort === 'function') {
        try {
          console.info(
            `[FileSync][FSAA] Calling writable.abort() after error on "${handleLabel}"`
          );
          await writable.abort(err);
          console.info(
            `[FileSync][FSAA] writable.abort() completed for "${handleLabel}"`
          );
        } catch (abortErr) {
          logFileIoError('abort', abortErr);
        }
      }
      // Surface NotAllowedError, NoModificationAllowedError, and any other write exception in the UI
      dispatchDesktopSaveUiStatus({
        status: errName === 'NotAllowedError' ? 'permission-required' : 'error',
        filename: handleLabel,
        error:
          errName === 'NotAllowedError'
            ? `Reconnect vault file (${errName}: ${errMsg})`
            : `${errName}: ${errMsg}`,
      });
      return false;
    }
  };

  const nextWrite = fileHandleWriteMutex.then(
    executeSerializedWrite,
    executeSerializedWrite
  );
  fileHandleWriteMutex = nextWrite.catch((err) => {
    logFileIoError('write', err);
    return false;
  });
  return nextWrite;
}

/**
 * Ensures a writable FileSystemFileHandle is ready for the active vault file.
 */
export async function ensureWritableFileHandleForActiveVault(
  targetFilename?: string | null,
  allowPickerIfUnbound = false
): Promise<any | null> {
  const syncPreflightPromise = triggerSynchronousRamHandlePermissionRequest(
    allowPickerIfUnbound,
    targetFilename
  );
  const initialPinned = getPinnedActiveFileHandle();
  const isGenericTarget =
    !targetFilename ||
    targetFilename === 'Saved Device Vault' ||
    targetFilename === 'Local Vault' ||
    normalizeVaultFilenameKey(targetFilename) ===
      normalizeVaultFilenameKey(CANONICAL_ACTIVE_VAULT_FILENAME);

  const canonicalTarget = stripDuplicateVaultFilenameSuffix(
    (!isGenericTarget ? targetFilename : null) ||
      initialPinned?.name ||
      getLiveLocalSyncFilename() ||
      activeFileEncryptionContext?.filename ||
      CANONICAL_ACTIVE_VAULT_FILENAME
  );

  const resolvedFromSync = await syncPreflightPromise.catch(() => null);
  const pinnedAfterSync = resolvedFromSync || getPinnedActiveFileHandle();

  if (pinnedAfterSync) {
    const hasPerm = await ensureFileHandleReadWritePermission(
      pinnedAfterSync,
      false
    ).catch(() => false);
    if (hasPerm) {
      pinActiveFileHandleInMemory(pinnedAfterSync);
      const resolvedName = stripDuplicateVaultFilenameSuffix(
        pinnedAfterSync.name || canonicalTarget
      );
      recordFileSyncMeta(resolvedName, true);
      await saveFileHandleToIndexedDb(pinnedAfterSync);
      return pinnedAfterSync;
    }
    return pinnedAfterSync;
  }

  // 2. If unbound (or existing handle was denied/stale) and running inside an active user gesture on desktop,
  //    invoke showSaveFilePicker to lock in a guaranteed readwrite-permissioned FileSystemFileHandle!
  lastDesktopSavePickerOutcome = 'idle';
  if (
    allowPickerIfUnbound &&
    hasActiveUserGestureActivation() &&
    canUseFileSystemAccessPicker() &&
    typeof (window as any).showSaveFilePicker === 'function'
  ) {
    try {
      markFileSystemDialogActive(60000);
      const pickedHandle = await (window as any).showSaveFilePicker({
        suggestedName: stripDuplicateVaultFilenameSuffix(
          pinnedAfterSync?.name || canonicalTarget
        ),
        types: [
          {
            description: 'Post-Quantum Encrypted Vault File (.qvault.json)',
            accept: {
              'application/json': ['.json', '.qvault', '.rhvault'],
              'text/plain': ['.json', '.qvault', '.rhvault', '.txt'],
            },
          },
        ],
      });
      clearFileSystemDialogActive(1000);
      if (pickedHandle) {
        lastDesktopSavePickerOutcome = 'granted';
        clearDesktopFallbackBoundEnvelopeSession();
        pinActiveFileHandleInMemory(pickedHandle);
        isPinnedHandleVerifiedReadWrite = true;
        const resolvedPickedName = stripDuplicateVaultFilenameSuffix(
          pickedHandle.name || canonicalTarget
        );
        recordFileSyncMeta(resolvedPickedName, true);
        await saveFileHandleToIndexedDb(pickedHandle);
        return pickedHandle;
      }
      lastDesktopSavePickerOutcome = 'cancelled';
    } catch (err: any) {
      clearFileSystemDialogActive(800);
      if (err?.name === 'AbortError') {
        lastDesktopSavePickerOutcome = 'cancelled';
      } else {
        lastDesktopSavePickerOutcome = 'blocked-or-unavailable';
        logFileSyncDiag(
          'WARN',
          'Bind',
          `showSaveFilePicker blocked/unavailable (${err?.name || 'Error'}: ${err?.message || String(err)}) — encrypted download/mirror fallback eligible.`
        );
      }
    }
  } else if (allowPickerIfUnbound) {
    lastDesktopSavePickerOutcome = 'blocked-or-unavailable';
  }

  // 3. Fallback async IndexedDB lookup when not yet loaded in memory
  if (!getPinnedActiveFileHandle()) {
    const storedHandle = await loadFileHandleFromIndexedDb();
    if (storedHandle) {
      pinActiveFileHandleInMemory(storedHandle);
      await ensureFileHandleReadWritePermission(storedHandle, false).catch(
        () => false
      );
      return storedHandle;
    }
  }

  return getPinnedActiveFileHandle();
}

/**
 * Explicitly binds a live OS FileSystemFileHandle in global memory and IndexedDB for desktop Save-in-Place.
 */
export function setActiveFileHandle(
  handle: any | null,
  fallbackFilename?: string | null
): any | null {
  if (handle) {
    pinActiveFileHandleInMemory(handle);
    const resolvedName = stripDuplicateVaultFilenameSuffix(
      handle.name || fallbackFilename || CANONICAL_ACTIVE_VAULT_FILENAME
    );
    recordFileSyncMeta(resolvedName, true);
    saveFileHandleToIndexedDb(handle).catch(() => {});
  }
  return getPinnedActiveFileHandle();
}

/**
 * Synchronously requests OS `readwrite` permission on the active `FileSystemFileHandle`
 * (or opens the save-target binding picker if unbound and `allowPickerIfUnbound` is true)
 * on the exact synchronous tick of a user click/submit gesture (such as clicking "Unlock Local Vault")
 * BEFORE any async PBKDF2 / ML-KEM-1024 cryptography executes.
 */
export function requestImmediateDesktopWriteAccess(
  targetOrHandle?: string | any | null,
  allowPickerIfUnbound = true
): Promise<any | null> {
  if (isRunningInAndroidApk()) {
    return Promise.resolve(null);
  }
  if (
    targetOrHandle &&
    typeof targetOrHandle === 'object' &&
    (typeof targetOrHandle.requestPermission === 'function' ||
      typeof targetOrHandle.createWritable === 'function' ||
      targetOrHandle.kind === 'file')
  ) {
    setActiveFileHandle(targetOrHandle);
    return ensureFileHandleReadWritePermission(targetOrHandle, true)
      .then(() => targetOrHandle)
      .catch(() => targetOrHandle);
  }
  const targetFilename =
    typeof targetOrHandle === 'string' ? targetOrHandle : undefined;
  return ensureWritableFileHandleForActiveVault(
    targetFilename,
    allowPickerIfUnbound
  ).catch(() => null);
}

/**
 * Synchronously extracts and binds a live OS `FileSystemFileHandle` from a DragEvent's
 * `DataTransfer` (`items[0].getAsFileSystemHandle()`) on Desktop Chromium/Edge browsers,
 * and requests `readwrite` permission immediately so subsequent database edits overwrite
 * the dropped `.qvault.json` file in place.
 */
export async function bindDroppedDataTransferFileHandle(
  dataTransfer: DataTransfer | null | undefined,
  fallbackFilename?: string | null
): Promise<any | null> {
  if (!dataTransfer || isRunningInAndroidApk()) return null;
  try {
    const items = dataTransfer.items;
    if (items && items.length > 0) {
      for (let i = 0; i < items.length; i++) {
        const item = items[i] as any;
        if (item && typeof item.getAsFileSystemHandle === 'function') {
          // Must be invoked synchronously during the drop event tick
          const handlePromise = item.getAsFileSystemHandle();
          const handle = await handlePromise;
          if (
            handle &&
            (handle.kind === 'file' ||
              typeof handle.createWritable === 'function')
          ) {
            setActiveFileHandle(handle, fallbackFilename);
            const permPromise = ensureFileHandleReadWritePermission(
              handle,
              true
            ).catch(() => false);
            await Promise.all([
              permPromise,
              saveFileHandleToIndexedDb(handle).catch(() => {}),
            ]);
            return handle;
          }
        }
      }
    }
  } catch {
    // Ignore if getAsFileSystemHandle is unsupported in this browser
  }
  return null;
}

/**
 * Adopts the encryption metadata and verified Master Password of an opened or imported
 * `.qvault.json` file so all subsequent Save-in-Place operations agnostically preserve
 * the active file's KDF level, password hint, security mode, and key.
 */
export function adoptActiveFileEncryptionContext(params: {
  filename?: string | null;
  password?: string | null;
  kdfLevel?: 'standard' | 'high' | 'paranoid';
  passwordHint?: string;
  securityMode?: 'password_only' | 'password_plus_yubikey';
  envelope?: QuantumEncryptedEnvelope | null;
  wrapperFormat?: 'quantum_envelope' | 'snapshot_wrapper';
}): ActiveFileEncryptionContext {
  const existingConfig = loadVaultSecurityConfig();
  const existingSession = getUnlockedVaultSession();
  const cleanPw = (
    params.password ||
    activeFileEncryptionContext?.password ||
    existingSession?.password ||
    ''
  ).trim();

  const rawResolvedFilename =
    params.filename ||
    activeFileName ||
    activeFileEncryptionContext?.filename ||
    CANONICAL_ACTIVE_VAULT_FILENAME;
  const resolvedFilename = stripDuplicateVaultFilenameSuffix(rawResolvedFilename);

  const resolvedKdf =
    params.kdfLevel ||
    params.envelope?.kdfLevel ||
    activeFileEncryptionContext?.kdfLevel ||
    existingConfig.kdfLevel ||
    'standard';

  const resolvedHint =
    params.passwordHint !== undefined
      ? params.passwordHint
      : params.envelope?.passwordHint !== undefined
        ? params.envelope.passwordHint
        : activeFileEncryptionContext?.passwordHint ??
          existingConfig.passwordHint ??
          '';

  const resolvedVaultIdHash =
    params.envelope?.vaultIdHash ||
    activeFileEncryptionContext?.vaultIdHash ||
    computeVaultIdHash(resolvedFilename);
  const resolvedMonotonicRevision =
    typeof params.envelope?.monotonicRevision === 'number' &&
    params.envelope.monotonicRevision >= 1
      ? Math.floor(params.envelope.monotonicRevision)
      : activeFileEncryptionContext?.monotonicRevision;

  const ctx: ActiveFileEncryptionContext = {
    filename: resolvedFilename,
    password: cleanPw || undefined,
    kdfLevel: resolvedKdf,
    passwordHint: resolvedHint,
    securityMode: 'password_only',
    wrapperFormat:
      params.wrapperFormat ||
      activeFileEncryptionContext?.wrapperFormat ||
      'quantum_envelope',
    vaultIdHash: resolvedVaultIdHash,
    monotonicRevision: resolvedMonotonicRevision,
    updatedAt: new Date().toISOString(),
  };

  activeFileEncryptionContext = ctx;
  if (hasNativeAndroidSafBridge()) {
    bindAndroidSafDocumentUri(resolvedFilename);
  }

  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      window.sessionStorage.removeItem(ACTIVE_FILE_ENCRYPTION_CTX_KEY);
    } catch {
      // ignore
    }
  }

  if (cleanPw) {
    setUnlockedVaultSession({
      password: cleanPw,
      unlockedAt: new Date().toISOString(),
    });
    const verifier = createPasswordVerifier(cleanPw);
    saveVaultSecurityConfig({
      ...existingConfig,
      isConfigured: true,
      securityMode: 'password_only',
      kdfLevel: resolvedKdf,
      passwordHint: resolvedHint,
      passwordVerificationSalt: verifier.salt,
      passwordVerificationHash: verifier.hash,
      updatedAt: new Date().toISOString(),
    });
  }

  return ctx;
}

export function getActiveFileEncryptionContext(): ActiveFileEncryptionContext | null {
  return activeFileEncryptionContext;
}

async function writeEncryptedPayloadToOpfsAndMirror(
  filename: string,
  encryptedJson: string,
  itemCount = 0
): Promise<boolean> {
  assertEncryptedVaultPayload(encryptedJson);
  const canonicalFilename = stripDuplicateVaultFilenameSuffix(filename);
  let wroteAny = false;

  saveEncryptedPayloadToPerFileRegistry(canonicalFilename, encryptedJson, itemCount);

  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(
        LIVE_LINKED_FILE_PAYLOAD_KEY,
        JSON.stringify({
          filename: canonicalFilename,
          updatedAt: new Date().toISOString(),
          itemCount,
          payload: encryptedJson,
        })
      );
      wroteAny = true;
    } catch {
      // ignore storage quota errors
    }
  }

  if (
    typeof navigator !== 'undefined' &&
    navigator.storage &&
    typeof navigator.storage.getDirectory === 'function'
  ) {
    const wroteOpfs = await withBoundedStorageTimeout<boolean>(
      async () => {
        let ok = false;
        const rootDir = await navigator.storage.getDirectory();
        const safeName = normalizeVaultFilenameKey(canonicalFilename);
        const fileHandle = await rootDir.getFileHandle(safeName, { create: true });
        if (typeof (fileHandle as any).createWritable === 'function') {
          const writable = await (fileHandle as any).createWritable({
            keepExistingData: false,
          });
          if (typeof writable.truncate === 'function') {
            await writable.truncate(0);
          }
          await writable.write(encryptedJson);
          await writable.close();
          ok = true;
        }
        const rawSafeKey = String(filename || '')
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9._-]/g, '_');
        if (
          rawSafeKey &&
          rawSafeKey !== safeName &&
          typeof (rootDir as any).removeEntry === 'function'
        ) {
          await (rootDir as any).removeEntry(rawSafeKey).catch(() => {});
        }
        if (safeName !== normalizeVaultFilenameKey(CANONICAL_ACTIVE_VAULT_FILENAME)) {
          const canonicalHandle = await rootDir.getFileHandle(
            normalizeVaultFilenameKey(CANONICAL_ACTIVE_VAULT_FILENAME),
            { create: true }
          );
          if (typeof (canonicalHandle as any).createWritable === 'function') {
            const canonicalWritable = await (
              canonicalHandle as any
            ).createWritable({
              keepExistingData: false,
            });
            if (typeof canonicalWritable.truncate === 'function') {
              await canonicalWritable.truncate(0);
            }
            await canonicalWritable.write(encryptedJson);
            await canonicalWritable.close();
          }
        }
        return ok;
      },
      false,
      BOUNDED_BROWSER_STORAGE_TIMEOUT_MS
    );
    if (wroteOpfs) {
      wroteAny = true;
    }
  }

  return wroteAny;
}

/**
 * Executes an atomic, truncate-safe (`"wt"` / `O_TRUNC`) in-place overwrite on Android APK
 * via the bound SAF document URI or native Android file bridge without ever spawning
 * incremental duplicate files (`backup.qvault_xx.json`).
 */
export async function overwriteAndroidSafDocumentInPlace(
  filename: string,
  encryptedJson: string,
  allowDownloadFallback = false
): Promise<{
  overwroteNativeSaf: boolean;
  savedPath: string;
  canonicalFilename: string;
  usedSubfolderFallback?: boolean;
  error?: string;
}> {
  assertEncryptedVaultPayload(encryptedJson);
  const canonicalFilename = stripDuplicateVaultFilenameSuffix(
    filename || getLiveLocalSyncFilename() || CANONICAL_ACTIVE_VAULT_FILENAME
  );
  const safBinding =
    getBoundAndroidSafDocumentUri(canonicalFilename) ||
    bindAndroidSafDocumentUri(canonicalFilename);

  let overwroteNativeSaf = false;
  let usedSubfolderFallback = false;
  let savedPath = safBinding.documentUri || canonicalFilename;
  let lastBridgeError: string | undefined;

  if (typeof window !== 'undefined') {
    const rawBridges = [
      (window as any).VaultBridge,
      (window as any).AndroidSafBridge,
      (window as any).RescriptingAndroidBridge,
      (window as any).AndroidApkBridge,
      (window as any).AndroidNativeApp,
      (window as any).Android,
    ];
    const customBridges = Array.from(
      new Set(rawBridges.filter((b) => b && typeof b === 'object'))
    );
    let attemptedDownloadsUtf8 = false;
    let attemptedDownloadsBase64 = false;

    for (const bridge of customBridges) {
      if (!bridge || typeof bridge !== 'object') continue;

      // 0. Section 5: Call bridge.writeVault(uri, base64) first if exposed
      if (typeof bridge.writeVault === 'function') {
        try {
          const base64Payload = btoa(
            unescape(encodeURIComponent(encryptedJson))
          );
          logFileSyncDiag(
            'INFO',
            'AndroidSAF',
            `Invoking bridge.writeVault("${safBinding.documentUri}", <${base64Payload.length} base64 chars>)`
          );
          const res = await Promise.resolve(
            bridge.writeVault(safBinding.documentUri, base64Payload)
          );
          const parsedRes =
            typeof res === 'string' && res.trim().startsWith('{')
              ? JSON.parse(res)
              : res;
          if (
            parsedRes &&
            typeof parsedRes === 'object' &&
            parsedRes.ok === false
          ) {
            const bridgeErr = new Error(
              String(parsedRes.error || 'bridge.writeVault returned ok=false')
            );
            const diag = logFileIoError('androidSafBridge', bridgeErr);
            lastBridgeError = `${diag.errorName}: ${diag.errorMessage}`;
          } else if (
            res !== false &&
            res !== null &&
            !String(res || '').startsWith('ERROR:')
          ) {
            overwroteNativeSaf = true;
            savedPath =
              typeof parsedRes === 'object' && parsedRes?.uri
                ? String(parsedRes.uri)
                : typeof res === 'string' && res.trim()
                  ? res.trim()
                  : safBinding.documentUri || canonicalFilename;
            bindAndroidSafDocumentUri(canonicalFilename, savedPath);
            logFileSyncDiag(
              'INFO',
              'AndroidSAF',
              `bridge.writeVault succeeded => "${savedPath}"`
            );
            break;
          } else if (String(res || '').startsWith('ERROR:')) {
            const bridgeErr = new Error(String(res));
            const diag = logFileIoError('androidSafBridge', bridgeErr);
            lastBridgeError = `${diag.errorName}: ${diag.errorMessage}`;
          }
        } catch (err) {
          const diag = logFileIoError('androidSafBridge', err);
          lastBridgeError = `${diag.errorName}: ${diag.errorMessage}`;
        }
      }
      if (overwroteNativeSaf) break;

      // 1. Prefer explicit SAF URI / truncate-in-place methods if exposed
      for (const fnName of [
        'overwriteSafDocumentUri',
        'writeSafDocumentTruncate',
        'overwriteLocalVaultFile',
        'writeVaultFile',
      ]) {
        if (typeof bridge[fnName] === 'function') {
          try {
            logFileSyncDiag(
              'INFO',
              'AndroidSAF',
              `Invoking bridge.${fnName}("${canonicalFilename}", <${encryptedJson.length} bytes>, "${safBinding.documentUri}", "wt")`
            );
            const resPath = await Promise.resolve(
              bridge[fnName](
                canonicalFilename,
                encryptedJson,
                safBinding.documentUri,
                'wt'
              )
            );
            if (resPath && !String(resPath).startsWith('ERROR:')) {
              overwroteNativeSaf = true;
              savedPath = String(resPath);
              bindAndroidSafDocumentUri(canonicalFilename, savedPath);
              logFileSyncDiag(
                'INFO',
                'AndroidSAF',
                `bridge.${fnName} succeeded => "${savedPath}"`
              );
              break;
            } else if (resPath && String(resPath).startsWith('ERROR:')) {
              const bridgeErr = new Error(String(resPath));
              const diag = logFileIoError('androidSafBridge', bridgeErr);
              lastBridgeError = `${diag.errorName}: ${diag.errorMessage}`;
            }
          } catch (err) {
            const diag = logFileIoError('androidSafBridge', err);
            lastBridgeError = `${diag.errorName}: ${diag.errorMessage}`;
          }
        }
      }
      if (overwroteNativeSaf) break;

      // 2. Native Android Downloads file overwrite (`new FileOutputStream(file)` with O_TRUNC):
      // Used on both explicit exports and real-time vault edits when writeVault is not exposed.
      // Routes to `Download/<vaultFolder>/<canonicalFilename>` (or `Download/<canonicalFilename>` when vaultFolder is empty).
      const cfg = loadAutoBackupConfig();
      const targetRelPath = getEffectiveAndroidVaultRelativePath(
        canonicalFilename,
        cfg
      );
      const effectiveSnapSubfolder = getEffectiveSnapshotSubfolderPath(cfg);
      const cleanBase = canonicalFilename.replace(/^.*[\\/]/, '');
      const cleanStem = cleanBase.replace(/(\.qvault\.json|\.json)$/i, '');
      const subfolderTarget = `${effectiveSnapSubfolder}/${cleanBase}`;
      const syncedSubfolderTarget = `${effectiveSnapSubfolder}/${cleanStem}_Synced.qvault.json`;
      const timestampedRootTarget = `${cleanStem}_Synced_${Date.now()}.qvault.json`;
      const persistedRelCandidate =
        safBinding.documentUri &&
        !safBinding.documentUri.startsWith('content://') &&
        safBinding.documentUri !== canonicalFilename
          ? safBinding.documentUri.replace(/^Download[\\/]/i, '')
          : null;
      const downloadCandidates = Array.from(
        new Set(
          [
            ...(persistedRelCandidate ? [persistedRelCandidate] : []),
            targetRelPath,
            subfolderTarget,
            syncedSubfolderTarget,
            timestampedRootTarget,
          ].filter(Boolean)
        )
      );

      if (
        !attemptedDownloadsUtf8 &&
        typeof bridge.saveFileToDownloads === 'function'
      ) {
        attemptedDownloadsUtf8 = true;
        try {
          let lastUtf8ErrStr = '';
          for (let cIdx = 0; cIdx < downloadCandidates.length; cIdx++) {
            const candidateRelPath = downloadCandidates[cIdx];
            logFileSyncDiag(
              'INFO',
              'AndroidSAF',
              `[${
                allowDownloadFallback ? 'ExplicitExport' : 'AutoSaveOverwrite'
              }] Invoking bridge.saveFileToDownloads("${candidateRelPath}", <${
                encryptedJson.length
              } bytes>, "application/json")`
            );
            const resPath = await Promise.resolve(
              bridge.saveFileToDownloads(
                candidateRelPath,
                encryptedJson,
                'application/json'
              )
            );
            if (resPath && !String(resPath).startsWith('ERROR:')) {
              overwroteNativeSaf = true;
              if (candidateRelPath !== targetRelPath) {
                usedSubfolderFallback = true;
              }
              savedPath = String(resPath).replace(
                /^Saved to Downloads:\s*/i,
                'Download/'
              );
              bindAndroidSafDocumentUri(canonicalFilename, savedPath);
              logFileSyncDiag(
                'INFO',
                'AndroidSAF',
                `bridge.saveFileToDownloads succeeded => "${savedPath}"`
              );
              break;
            } else if (resPath && String(resPath).startsWith('ERROR:')) {
              lastUtf8ErrStr = String(resPath);
              logFileSyncDiag(
                'WARN',
                'AndroidSAF',
                `Download/${candidateRelPath} write returned "${lastUtf8ErrStr}"; trying next Scoped Storage app-owned candidate`
              );
            }
          }
          if (!overwroteNativeSaf && lastUtf8ErrStr) {
            const bridgeErr = new Error(lastUtf8ErrStr);
            const diag = logFileIoError('androidSafBridge', bridgeErr);
            lastBridgeError = `${diag.errorName}: ${diag.errorMessage}`;
          }
        } catch (err) {
          const diag = logFileIoError('androidSafBridge', err);
          lastBridgeError = `${diag.errorName}: ${diag.errorMessage}`;
        }
      }
      if (overwroteNativeSaf) break;

      if (
        !attemptedDownloadsBase64 &&
        typeof bridge.saveBase64FileToDownloads === 'function'
      ) {
        attemptedDownloadsBase64 = true;
        try {
          const base64Payload = btoa(
            unescape(encodeURIComponent(encryptedJson))
          );
          let lastB64ErrStr = '';
          for (let cIdx = 0; cIdx < downloadCandidates.length; cIdx++) {
            const candidateRelPath = downloadCandidates[cIdx];
            logFileSyncDiag(
              'INFO',
              'AndroidSAF',
              `[${
                allowDownloadFallback ? 'ExplicitExport' : 'AutoSaveOverwrite'
              }] Invoking bridge.saveBase64FileToDownloads("${candidateRelPath}", <${
                base64Payload.length
              } base64 chars>, "application/json")`
            );
            const resPath = await Promise.resolve(
              bridge.saveBase64FileToDownloads(
                candidateRelPath,
                base64Payload,
                'application/json'
              )
            );
            if (
              resPath !== false &&
              resPath !== null &&
              !String(resPath || '').startsWith('ERROR:')
            ) {
              overwroteNativeSaf = true;
              if (candidateRelPath !== targetRelPath) {
                usedSubfolderFallback = true;
              }
              savedPath =
                typeof resPath === 'string' && resPath.trim()
                  ? resPath
                      .trim()
                      .replace(/^Saved to Downloads:\s*/i, 'Download/')
                  : safBinding.documentUri || `Download/${candidateRelPath}`;
              bindAndroidSafDocumentUri(canonicalFilename, savedPath);
              logFileSyncDiag(
                'INFO',
                'AndroidSAF',
                `bridge.saveBase64FileToDownloads succeeded => "${savedPath}"`
              );
              break;
            } else if (String(resPath || '').startsWith('ERROR:')) {
              lastB64ErrStr = String(resPath);
            }
          }
          if (!overwroteNativeSaf && lastB64ErrStr) {
            const bridgeErr = new Error(lastB64ErrStr);
            const diag = logFileIoError('androidSafBridge', bridgeErr);
            lastBridgeError = `${diag.errorName}: ${diag.errorMessage}`;
          }
        } catch (err) {
          const diag = logFileIoError('androidSafBridge', err);
          lastBridgeError = `${diag.errorName}: ${diag.errorMessage}`;
        }
      }
    }
  }

  await writeEncryptedPayloadToOpfsAndMirror(
    canonicalFilename,
    encryptedJson,
    0
  ).catch(() => false);

  if (!overwroteNativeSaf && !lastBridgeError) {
    const reportedBridgeVer = getBuildStampInfo().nativeBridgeVersion;
    lastBridgeError = `Android SAF bridge write failed (bridge=${reportedBridgeVer}): no native write method succeeded.`;
    logFileSyncDiag('ERROR', 'AndroidSAF', lastBridgeError);
  }

  if (!overwroteNativeSaf && lastBridgeError) {
    dispatchDesktopSaveUiStatus({
      status: 'error',
      filename: canonicalFilename,
      error: `Android SAF bridge error (${lastBridgeError})`,
    });
  }

  if (overwroteNativeSaf) {
    isAndroidSafTargetVerifiedInSession = true;
  }
  return {
    overwroteNativeSaf,
    savedPath,
    canonicalFilename,
    usedSubfolderFallback,
    error: lastBridgeError,
  };
}

async function readEncryptedPayloadFromOpfsOrMirror(
  filename?: string | null
): Promise<{ content: string; filename: string } | null> {
  const rawRequestedName =
    filename || getLiveLocalSyncFilename() || CANONICAL_ACTIVE_VAULT_FILENAME;
  const requestedName = stripDuplicateVaultFilenameSuffix(rawRequestedName);
  const targetName = normalizeVaultFilenameKey(requestedName);

  // 1. Check OPFS for the exact target file
  if (
    typeof navigator !== 'undefined' &&
    navigator.storage &&
    typeof navigator.storage.getDirectory === 'function'
  ) {
    const opfsFound = await withBoundedStorageTimeout<{
      content: string;
      filename: string;
    } | null>(
      async () => {
        const rootDir = await navigator.storage.getDirectory();
        const fileHandle = await rootDir.getFileHandle(targetName, {
          create: false,
        });
        const file = await fileHandle.getFile();
        const text = await readImportedVaultFileText(file);
        if (text && isQuantumEncryptedEnvelope(text)) {
          return { content: text, filename: requestedName };
        }
        return null;
      },
      null,
      BOUNDED_BROWSER_STORAGE_TIMEOUT_MS
    );
    if (opfsFound) {
      return opfsFound;
    }
  }

  // 2. Check Per-Filename Encrypted Vault Registry (prevents cross-file overwrite loss when switching files)
  const perFileRecord = loadEncryptedPayloadFromPerFileRegistry(requestedName);
  if (perFileRecord) {
    return {
      content: perFileRecord.payload,
      filename: stripDuplicateVaultFilenameSuffix(
        perFileRecord.filename || requestedName
      ),
    };
  }

  // 3. Check active live-linked mirror slot
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(LIVE_LINKED_FILE_PAYLOAD_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (
          parsed &&
          typeof parsed.payload === 'string' &&
          isQuantumEncryptedEnvelope(parsed.payload) &&
          (!filename ||
            normalizeVaultFilenameKey(parsed.filename) === targetName)
        ) {
          return {
            content: parsed.payload,
            filename: stripDuplicateVaultFilenameSuffix(
              parsed.filename || requestedName
            ),
          };
        }
      }
    } catch {
      // ignore
    }
  }

  // 4. Fallback to local encrypted vault envelope
  const localEnv = loadLocalEncryptedVaultEnvelope();
  if (localEnv) {
    return {
      content: JSON.stringify(localEnv, null, 2),
      filename: requestedName,
    };
  }

  return null;
}

export function getFileSyncStatus(): FileSyncStatus {
  let savedAuto = true;
  let savedName: string | null = activeFileName;
  let savedTime: string | null = lastFileSyncIso;
  let savedLiveLinked = activeLiveLinkEnabled;

  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(FILE_SYNC_META_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed.autoFileSync === 'boolean') {
          savedAuto = parsed.autoFileSync;
        }
        if (typeof parsed.isLiveFileLinked === 'boolean') {
          savedLiveLinked = parsed.isLiveFileLinked;
        } else if (
          typeof parsed.linkedFileName === 'string' &&
          parsed.linkedFileName
        ) {
          savedLiveLinked = true;
        }
        if (!savedName && typeof parsed.linkedFileName === 'string') {
          savedName = stripDuplicateVaultFilenameSuffix(parsed.linkedFileName);
        }
        if (!savedTime && typeof parsed.lastSyncedAt === 'string') {
          savedTime = parsed.lastSyncedAt;
        }
      }
    } catch {
      // ignore
    }
  }

  const canonicalSavedName = savedName
    ? stripDuplicateVaultFilenameSuffix(savedName)
    : null;

  void savedLiveLinked;
  const verifiedLiveTarget = Boolean(
    (getPinnedActiveFileHandle() && isPinnedHandleVerifiedReadWrite) ||
      isDesktopLauncherBoundFileVerified ||
      isAndroidSafTargetVerifiedInSession
  );

  return {
    hasLiveFileHandle: verifiedLiveTarget,
    linkedFileName: canonicalSavedName,
    lastSyncedFilename: canonicalSavedName,
    lastSyncedAt: savedTime,
    autoFileSync: savedAuto,
    // Strictly enforced true: plaintext exports are permanently prohibited
    preferEncryptedExport: true,
  };
}

export function loadFileSyncMeta(): FileSyncStatus {
  return getFileSyncStatus();
}

export function hasLiveLocalSyncHandle(): boolean {
  return Boolean(
    (getPinnedActiveFileHandle() && isPinnedHandleVerifiedReadWrite) ||
      isDesktopLauncherBoundFileVerified ||
      isAndroidSafTargetVerifiedInSession
  );
}

export function getLiveLocalSyncFilename(): string | null {
  const pinned = getPinnedActiveFileHandle();
  const rawName =
    pinned?.name || activeFileName || getFileSyncStatus().linkedFileName;
  return rawName ? stripDuplicateVaultFilenameSuffix(rawName) : null;
}

export function setAutoFileSyncEnabled(enabled: boolean): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const current = getFileSyncStatus();
    window.localStorage.setItem(
      FILE_SYNC_META_KEY,
      JSON.stringify({
        linkedFileName: current.linkedFileName,
        lastSyncedAt: current.lastSyncedAt,
        autoFileSync: enabled,
        isLiveFileLinked: current.hasLiveFileHandle,
        preferEncryptedExport: true,
      })
    );
    window.dispatchEvent(new CustomEvent('re-file-sync-updated'));
  } catch {
    // ignore
  }
}

export function setPreferEncryptedExport(_preferEncrypted: boolean): void {
  // Plaintext exports are strictly prohibited; always enforce encrypted export
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const current = getFileSyncStatus();
    window.localStorage.setItem(
      FILE_SYNC_META_KEY,
      JSON.stringify({
        linkedFileName: current.linkedFileName,
        lastSyncedAt: current.lastSyncedAt,
        autoFileSync: current.autoFileSync,
        isLiveFileLinked: current.hasLiveFileHandle,
        preferEncryptedExport: true,
      })
    );
    window.dispatchEvent(new CustomEvent('re-file-sync-updated'));
  } catch {
    // ignore
  }
}

export function unlinkLiveLocalSyncFile(): void {
  pinActiveFileHandleInMemory(null, true);
  isPinnedHandleVerifiedReadWrite = false;
  isAndroidSafTargetVerifiedInSession = false;
  isDesktopLauncherBoundFileVerified = false;
  activeFileName = null;
  activeLiveLinkEnabled = false;
  activeFileEncryptionContext = null;
  clearBoundAndroidSafDocumentUri();
  const bridge = getAndroidVaultBridge();
  if (bridge && typeof bridge.clearBoundVault === 'function') {
    try {
      bridge.clearBoundVault();
    } catch {
      // ignore
    }
  }
  clearFileHandleFromIndexedDb().catch(() => {});
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const current = getFileSyncStatus();
      window.localStorage.setItem(
        FILE_SYNC_META_KEY,
        JSON.stringify({
          linkedFileName: null,
          lastSyncedAt: current.lastSyncedAt,
          autoFileSync: current.autoFileSync,
          isLiveFileLinked: false,
          preferEncryptedExport: true,
        })
      );
      window.localStorage.removeItem(LIVE_LINKED_FILE_PAYLOAD_KEY);
    } catch {
      // ignore
    }
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('re-file-sync-updated'));
  }
}

function recordFileSyncMeta(fileName: string, isLiveLinked = true): void {
  const canonicalBase = stripDuplicateVaultFilenameSuffix(fileName);
  const normalizedName =
    canonicalBase.endsWith('.json') ||
    canonicalBase.endsWith('.qvault') ||
    canonicalBase.endsWith('.rhvault')
      ? canonicalBase
      : `${canonicalBase}.qvault.json`;
  activeFileName = normalizedName;
  activeLiveLinkEnabled = isLiveLinked;
  lastFileSyncIso = new Date().toISOString();
  if (isLiveLinked && hasNativeAndroidSafBridge()) {
    bindAndroidSafDocumentUri(normalizedName);
  }
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const current = getFileSyncStatus();
      window.localStorage.setItem(
        FILE_SYNC_META_KEY,
        JSON.stringify({
          linkedFileName: normalizedName,
          lastSyncedAt: lastFileSyncIso,
          autoFileSync: current.autoFileSync,
          isLiveFileLinked: isLiveLinked,
          preferEncryptedExport: true,
        })
      );
    } catch {
      // ignore
    }
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('re-file-sync-updated'));
  }
}

/**
 * Serializes the current vault state into a strictly verified Post-Quantum ML-KEM-1024 + AES-256-GCM
 * encrypted envelope (`RE_QUANTUM_VAULT_V2`).
 *
 * CRITICAL SECURITY & SINGLE-FILE MANDATE:
 * - Never falls back to plaintext or PortableSyncEnvelope.
 * - Uses a single canonical active filename (`Re_Vault_Active.qvault.json` or the linked filename
 *   with any OS duplicate suffixes stripped) so manual and automatic saves overwrite in place
 *   instead of generating incremental duplicate files (`backup.qvault_xx.json`).
 */
export async function serializeVaultForFileSync(
  state: ApothecaryState,
  explicitPassword?: string,
  _forcePortableUnencrypted = false
): Promise<{
  jsonString: string;
  isEncrypted: true;
  filename: string;
  envelope: QuantumEncryptedEnvelope;
}> {
  if (_forcePortableUnencrypted) {
    throw new Error(
      'ZERO_PLAINTEXT_VIOLATION: Unencrypted portable exports are permanently disabled. All vault files must be encrypted with your Master Password.'
    );
  }

  const securityConfig = loadVaultSecurityConfig();
  const unlockedSession = getUnlockedVaultSession();
  let passwordToUse = (
    explicitPassword ||
    activeFileEncryptionContext?.password ||
    unlockedSession?.password ||
    ''
  ).trim();

  if (!passwordToUse) {
    const recoveredFromLease = await recoverSessionPasswordFromActiveLease();
    if (recoveredFromLease) {
      passwordToUse = recoveredFromLease.trim();
    }
  }

  if (!passwordToUse) {
    if (!securityConfig.isConfigured) {
      throw new Error(
        'Master Password is not configured. Configure a Master Password in Security Settings before exporting or linking local backup files.'
      );
    }
    throw new Error(
      'Master Password session is locked. Please unlock or enter your Master Password to encrypt local vault files.'
    );
  }

  const pinnedHandle = getPinnedActiveFileHandle();
  const rawExistingLinkedName =
    pinnedHandle?.name ||
    getLiveLocalSyncFilename() ||
    activeFileEncryptionContext?.filename;
  const existingLinkedName = rawExistingLinkedName
    ? stripDuplicateVaultFilenameSuffix(rawExistingLinkedName)
    : undefined;
  const filename =
    existingLinkedName &&
    (existingLinkedName.endsWith('.qvault.json') ||
      existingLinkedName.endsWith('.rhvault.json') ||
      existingLinkedName.endsWith('.json'))
      ? existingLinkedName
      : CANONICAL_ACTIVE_VAULT_FILENAME;

  // Agnostically preserve the active encrypted file's KDF level and password hint
  const effectiveKdfLevel =
    activeFileEncryptionContext?.kdfLevel ||
    securityConfig.kdfLevel ||
    'standard';
  const effectivePasswordHint =
    activeFileEncryptionContext?.passwordHint !== undefined
      ? activeFileEncryptionContext.passwordHint
      : securityConfig.passwordHint;

  const effectiveVaultIdHash =
    activeFileEncryptionContext?.vaultIdHash || computeVaultIdHash(filename);
  const nextMonotonicRevision = getNextMonotonicRevisionForVault(
    effectiveVaultIdHash,
    activeFileEncryptionContext?.monotonicRevision
  );

  const envelope = await encryptVaultState(state, {
    password: passwordToUse,
    securityMode: 'password_only',
    kdfLevel: effectiveKdfLevel,
    passwordHint: effectivePasswordHint,
    vaultIdHash: effectiveVaultIdHash,
    monotonicRevision: nextMonotonicRevision,
  });

  if (activeFileEncryptionContext) {
    activeFileEncryptionContext = {
      ...activeFileEncryptionContext,
      vaultIdHash: envelope.vaultIdHash || effectiveVaultIdHash,
      monotonicRevision: envelope.monotonicRevision ?? nextMonotonicRevision,
      updatedAt: new Date().toISOString(),
    };
  }

  const jsonString = JSON.stringify(envelope, null, 2);
  // Failsafe verification gate before returning any serialized payload
  assertEncryptedVaultPayload(jsonString);

  return {
    jsonString,
    isEncrypted: true,
    filename,
    envelope,
  };
}

/**
 * Universally reads text from a selected File or Blob across Android APK WebView (`content://` URIs
 * from local device storage and Android DocumentsUI), Windows `.EXE` (`file://`),
 * and desktop/mobile browsers. Falls back through `file.text()` -> `FileReader.readAsText` ->
 * `FileReader.readAsArrayBuffer` + `TextDecoder` and strips UTF-8 BOM / trailing null bytes.
 */
export async function readImportedVaultFileText(
  file: any
): Promise<string> {
  if (!file) {
    throw new Error('No file selected.');
  }

  const sanitizeText = (raw: string): string =>
    String(raw || '')
      .replace(/^\uFEFF/, '')
      .replace(/\0+$/g, '')
      .trim();

  // 1. Try modern Blob.prototype.text() first
  if (typeof file.text === 'function') {
    try {
      const txt = await file.text();
      const cleaned = sanitizeText(txt);
      if (cleaned.length > 0 || file.size === 0) {
        return cleaned;
      }
    } catch {
      // Fall through to FileReader
    }
  }

  // 2. Fallback to FileReader.readAsText (critical for older Android WebView content:// streams)
  if (typeof FileReader !== 'undefined') {
    try {
      const txt = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () =>
          reject(reader.error || new Error('FileReader readAsText failed.'));
        reader.readAsText(file, 'UTF-8');
      });
      const cleaned = sanitizeText(txt);
      if (cleaned.length > 0 || file.size === 0) {
        return cleaned;
      }
    } catch {
      // Fall through to ArrayBuffer reader
    }

    // 3. Fallback to FileReader.readAsArrayBuffer + TextDecoder
    try {
      const buf = await new Promise<ArrayBuffer>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as ArrayBuffer);
        reader.onerror = () =>
          reject(
            reader.error || new Error('FileReader readAsArrayBuffer failed.')
          );
        reader.readAsArrayBuffer(file);
      });
      if (buf && typeof TextDecoder !== 'undefined') {
        const decoded = new TextDecoder('utf-8').decode(new Uint8Array(buf));
        return sanitizeText(decoded);
      }
    } catch {
      // Fall through
    }
  }

  throw new Error(
    'Unable to read the selected file from device storage. Try using Paste Backup JSON / Clipboard.'
  );
}

/**
 * Commits an imported or restored ApothecaryState immediately to the single active encrypted
 * vault file in place, Smart Lock lease, and structured background version history ring
 * without spawning duplicate browser downloads.
 */
export async function commitImportedVaultState(
  rawState: ApothecaryState,
  optionsOrFilename?:
    | string
    | {
        password?: string;
        kdfLevel?: 'standard' | 'high' | 'paranoid';
        passwordHint?: string;
        securityMode?: 'password_only' | 'password_plus_yubikey';
        envelope?: QuantumEncryptedEnvelope;
        filename?: string;
        documentUri?: string;
        reason?: string;
        skipPreSwitchFlush?: boolean;
        writeInitialCreatedVault?: boolean;
        forceEncryptPlaintextImport?: boolean;
      }
): Promise<void> {
  if (!rawState || !Array.isArray(rawState.products)) return;

  const options =
    typeof optionsOrFilename === 'string'
      ? { filename: optionsOrFilename }
      : optionsOrFilename;

  // Pre-commit deterministic guardrail: isolate untagged archived lots on import/merge,
  // strip retired V5 creationOptions/savedCreationOptions, and auto-tag $0.00 comp reserves.
  const guardedCommit = enforcePriorBatchArchiveIsolationGuard(rawState, {
    isImportOrMerge: Boolean(
      options?.forceEncryptPlaintextImport || options?.writeInitialCreatedVault
    ),
  });
  const state = guardedCommit.state;

  // Before switching to a different filename, flush any uncommitted changes on the outgoing active file
  // using the outgoing file's own active encryption context password (never the incoming file's password)
  const previousLinkedName = getLiveLocalSyncFilename();
  if (
    !options?.skipPreSwitchFlush &&
    options?.filename &&
    previousLinkedName &&
    normalizeVaultFilenameKey(options.filename) !==
      normalizeVaultFilenameKey(previousLinkedName) &&
    latestInMemoryVaultState &&
    latestInMemoryVaultState.products.length > 0
  ) {
    await flushPendingVaultSaveBeforeSwitch(
      latestInMemoryVaultState,
      activeFileEncryptionContext?.password
    ).catch(() => {});
  }

  latestInMemoryVaultState = state;
  lastObservedDiagCounts = computeDiagnosticVaultCounts(state);

  const pinnedHandle = getPinnedActiveFileHandle();
  let linkedNameForCommit: string | undefined;
  if (options?.filename) {
    const trimmedFilename = stripDuplicateVaultFilenameSuffix(
      options.filename.trim()
    );
    linkedNameForCommit =
      trimmedFilename.endsWith('.qvault.json') ||
      trimmedFilename.endsWith('.rhvault.json') ||
      trimmedFilename.endsWith('.json') ||
      trimmedFilename.endsWith('.qvault') ||
      trimmedFilename.endsWith('.rhvault')
        ? trimmedFilename
        : `${trimmedFilename}.qvault.json`;
    if (pinnedHandle && pinnedHandle.name) {
      linkedNameForCommit = stripDuplicateVaultFilenameSuffix(
        pinnedHandle.name
      );
    }
    if (hasNativeAndroidSafBridge()) {
      bindAndroidSafDocumentUri(linkedNameForCommit, options?.documentUri);
    }
    recordFileSyncMeta(linkedNameForCommit, true);
  } else if (pinnedHandle && pinnedHandle.name) {
    linkedNameForCommit = stripDuplicateVaultFilenameSuffix(pinnedHandle.name);
    recordFileSyncMeta(linkedNameForCommit, true);
  }

  const activeSession = getUnlockedVaultSession();
  let effectivePassword = (
    options?.password ||
    activeFileEncryptionContext?.password ||
    activeSession?.password ||
    ''
  ).trim();

  if (!effectivePassword) {
    const leasePw = await recoverSessionPasswordFromActiveLease();
    if (leasePw) effectivePassword = leasePw;
  }

  // Adopt the active file's encryption metadata so subsequent rolling sync writes
  // agnostically match the bound file's credentials & KDF
  adoptActiveFileEncryptionContext({
    filename: linkedNameForCommit || getLiveLocalSyncFilename(),
    password: effectivePassword || undefined,
    kdfLevel: options?.kdfLevel,
    passwordHint: options?.passwordHint,
    securityMode: options?.securityMode,
    envelope: options?.envelope,
  });

  await withBoundedStorageTimeout(
    () => syncStateToActiveBiometricLease(state),
    undefined,
    900
  );

  const targetFilename = stripDuplicateVaultFilenameSuffix(
    pinnedHandle?.name ||
      linkedNameForCommit ||
      getLiveLocalSyncFilename() ||
      CANONICAL_ACTIVE_VAULT_FILENAME
  );
  lastCommittedFingerprintByFile[normalizeVaultFilenameKey(targetFilename)] =
    computeStateFingerprint(state);
  recordFileSyncMeta(targetFilename, true);

  // Section 3: After binding, purge unbound legacy keys while keeping bound file mirror updated.
  await withBoundedStorageTimeout(
    () => purgeLegacyUnboundVaultStorage(),
    undefined,
    900
  );
  if (options?.envelope && isQuantumEncryptedEnvelope(options.envelope)) {
    await withBoundedStorageTimeout(
      () =>
        writeEncryptedPayloadToOpfsAndMirror(
          targetFilename,
          JSON.stringify(options.envelope, null, 2),
          state.products.length
        ),
      false,
      900
    );
  }

  // Section 3: Opening an already-encrypted vault NEVER writes to disk.
  // Write immediately when creating a brand-new vault (`writeInitialCreatedVault === true`)
  // OR when importing/merging a plaintext `.json` / `.txt` LLM ledger (`forceEncryptPlaintextImport === true`)
  // so unencrypted data is automatically encrypted into an authenticated post-quantum envelope immediately.
  if (
    (options?.writeInitialCreatedVault || options?.forceEncryptPlaintextImport) &&
    effectivePassword
  ) {
    const existingCfg = loadVaultSecurityConfig();
    if (!existingCfg.isConfigured || !existingCfg.passwordVerificationHash) {
      const verifier = createPasswordVerifier(effectivePassword);
      saveVaultSecurityConfig({
        ...existingCfg,
        isConfigured: true,
        securityMode: 'password_only',
        kdfLevel: options?.kdfLevel || existingCfg.kdfLevel || 'high',
        passwordHint: options?.passwordHint ?? existingCfg.passwordHint,
        passwordVerificationHash: verifier.hash,
        passwordVerificationSalt: verifier.salt,
        updatedAt: new Date().toISOString(),
      });
    }
    setUnlockedVaultSession({
      password: effectivePassword,
      unlockedAt: new Date().toISOString(),
    });
    clearActiveBoundPlaintextVaultSession();

    logFileSyncDiag(
      'INFO',
      'Bind',
      `Encrypting & committing vault file "${targetFilename}" (${formatDiagnosticVaultCounts(
        computeDiagnosticVaultCounts(state)
      )})`
    );
    await commitActiveVaultInPlaceAtomically(state, {
      explicitPassword: effectivePassword,
      reason:
        options?.reason ||
        (options?.forceEncryptPlaintextImport
          ? `Auto-encrypted imported vault (${targetFilename})`
          : `Created new vault file (${targetFilename})`),
      trigger: 'manual_save',
      forceOverwrite: true,
    });
  } else {
    logFileSyncDiag(
      'INFO',
      'Unlock',
      `Adopted bound vault "${targetFilename}" in memory without write-on-unlock (${formatDiagnosticVaultCounts(
        computeDiagnosticVaultCounts(state)
      )})`
    );
  }
}

export interface BoundPlaintextVaultSession {
  filename: string;
  decodedPath: string;
  rawText: string;
  state: ApothecaryState;
  sizeBytes: number;
  lastModifiedIso: string;
  requiresPasswordOnNextSave: boolean;
}

let activeBoundPlaintextVaultSession: BoundPlaintextVaultSession | null = null;

export function getActiveBoundPlaintextVaultSession(): BoundPlaintextVaultSession | null {
  return activeBoundPlaintextVaultSession;
}

export function setActiveBoundPlaintextVaultSession(
  session: BoundPlaintextVaultSession | null
): void {
  if (activeBoundPlaintextVaultSession) {
    activeBoundPlaintextVaultSession.rawText = '';
  }
  activeBoundPlaintextVaultSession = session;
}

export function clearActiveBoundPlaintextVaultSession(): void {
  if (activeBoundPlaintextVaultSession) {
    activeBoundPlaintextVaultSession.rawText = '';
  }
  activeBoundPlaintextVaultSession = null;
}

export type VaultPayloadPreflightResult =
  | {
      kind: 'empty';
      rawText: string;
    }
  | {
      kind: 'encrypted-envelope';
      rawText: string;
      envelope: QuantumEncryptedEnvelope;
    }
  | {
      kind: 'plaintext-vault-json';
      rawText: string;
      state: ApothecaryState;
      isLlmPlainTextLedger?: boolean;
      strippedCreationOptionsCount?: number;
    }
  | {
      kind: 'invalid';
      rawText: string;
      error: string;
    };

/**
 * Unified Pre-Flight Payload Inspector & DRY Deserializer Gate:
 * Inspects raw UTF-8 text BEFORE invoking PBKDF2 (620,000+ iterations) or ML-KEM-1024 decryption.
 * - Strips UTF-8 BOM (`\uFEFF`), trailing null bytes (`\0`), and optional markdown code fences.
 * - Unwraps `AutoBackupSnapshot` outer objects (`{ jsonPayload }`) and portable sync wrappers
 *   (`RE_VAULT_SYNC_V1`, `RE_PORTABLE_VAULT_SYNC_V2`).
 * - If `isQuantumEncryptedEnvelope` matches -> returns `{ kind: 'encrypted-envelope', envelope }`.
 * - If raw plaintext JSON matches the vault schema (`parseStateFromJson`) -> bypasses the decryption
 *   gate completely and returns `{ kind: 'plaintext-vault-json', state }`.
 */
export function inspectVaultPayloadPreflight(
  rawJson: string
): VaultPayloadPreflightResult {
  const cleaned = String(rawJson || '')
    .replace(/^\uFEFF/, '')
    .replace(/\0+$/g, '')
    .trim()
    .replace(/^```(?:json|javascript|ts)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  if (!cleaned) {
    return { kind: 'empty', rawText: '' };
  }

  // 0. Unwrap AutoBackupSnapshot wrapper (`{ jsonPayload: "..." }`)
  try {
    if (cleaned.startsWith('{')) {
      const outerObj = JSON.parse(cleaned);
      if (
        outerObj &&
        typeof outerObj === 'object' &&
        typeof outerObj.jsonPayload === 'string' &&
        outerObj.jsonPayload.trim().length > 0 &&
        !Array.isArray(outerObj.products)
      ) {
        return inspectVaultPayloadPreflight(outerObj.jsonPayload);
      }
    }
  } catch {
    // Continue to standard envelope/plaintext checks
  }

  // 1. Check Post-Quantum Encrypted Envelope (`RESCRIPTING_HOUSE_QUANTUM_VAULT`)
  const quantumEnv = isQuantumEncryptedEnvelope(cleaned);
  if (quantumEnv) {
    return {
      kind: 'encrypted-envelope',
      rawText: cleaned,
      envelope: quantumEnv,
    };
  }

  // 2. Check Portable Sync Envelope (`RE_VAULT_SYNC_V1` / `RE_PORTABLE_VAULT_SYNC_V2`)
  try {
    if (cleaned.startsWith('{')) {
      const parsedObj = JSON.parse(cleaned);
      if (
        parsedObj &&
        (parsedObj.magic === 'RE_VAULT_SYNC_V1' ||
          parsedObj.format === 'RE_PORTABLE_VAULT_SYNC_V2' ||
          parsedObj.mode === 'portable_sync') &&
        parsedObj.state &&
        Array.isArray(parsedObj.state.products)
      ) {
        const validated = parseStateFromJson(JSON.stringify(parsedObj.state));
        if (validated.success && validated.state) {
          return {
            kind: 'plaintext-vault-json',
            rawText: cleaned,
            state: validated.state,
            strippedCreationOptionsCount:
              validated.strippedCreationOptionsCount ?? 0,
          };
        }
      }
    }
  } catch {
    // Fall through to canonical parseStateFromJson
  }

  // 3. Direct Plain-Text LLM Handoff Ledger (`QVAULT_LLM_HANDOFF_LEDGER_V1`)
  if (isPlainTextVaultLlmLedger(cleaned)) {
    const ledgerParsed = parsePlainTextVaultLlmLedger(cleaned);
    if (ledgerParsed.success && ledgerParsed.state) {
      return {
        kind: 'plaintext-vault-json',
        rawText: cleaned,
        state: ledgerParsed.state,
        isLlmPlainTextLedger: true,
        strippedCreationOptionsCount:
          ledgerParsed.strippedCreationOptionsCount ?? 0,
      };
    }
    return {
      kind: 'invalid',
      rawText: cleaned,
      error:
        ledgerParsed.error ||
        'Corrupted or incomplete QVault Plain-Text LLM Handoff ledger.',
    };
  }

  // 4. Direct Plaintext Vault JSON (LLM exports, v2-v6 ApothecaryState, nested state/data/payload/items/inventory)
  const legacy = parseStateFromJson(cleaned);
  if (legacy.success && legacy.state) {
    return {
      kind: 'plaintext-vault-json',
      rawText: cleaned,
      state: legacy.state,
      strippedCreationOptionsCount: legacy.strippedCreationOptionsCount ?? 0,
    };
  }

  return {
    kind: 'invalid',
    rawText: cleaned,
    error: legacy.error || 'Unrecognized vault file format.',
  };
}

/**
 * Parses any `.qvault.json`, `.rhvault.json`, or legacy `.json` sync file using the single
 * unified `inspectVaultPayloadPreflight` gate and `parseStateFromJson` hydration pipeline.
 */
export async function parseVaultSyncFileContent(
  rawJson: string,
  password?: string
): Promise<{
  success: boolean;
  status: 'restored' | 'needs_password' | 'error';
  state?: ApothecaryState;
  envelope?: QuantumEncryptedEnvelope;
  isEncrypted?: boolean;
  wasEncrypted?: boolean;
  needsPassword?: boolean;
  error?: string;
}> {
  const preflight = inspectVaultPayloadPreflight(rawJson);

  if (preflight.kind === 'empty') {
    return {
      success: false,
      status: 'error',
      error: 'Sync file is empty.',
    };
  }

  if (preflight.kind === 'encrypted-envelope') {
    const quantumEnv = preflight.envelope;
    const pw = typeof password === 'string' ? password.trim() : '';
    if (pw) {
      try {
        const decrypted = await decryptVaultEnvelope(quantumEnv, {
          password: pw,
        });
        return {
          success: true,
          status: 'restored',
          state: decrypted.state,
          envelope: quantumEnv,
          isEncrypted: true,
          wasEncrypted: true,
          needsPassword: false,
        };
      } catch (err: any) {
        if (isVaultRollbackDetectedError(err)) {
          throw err;
        }
        return {
          success: false,
          status: 'needs_password',
          envelope: quantumEnv,
          isEncrypted: true,
          wasEncrypted: true,
          needsPassword: true,
          error: password
            ? err?.message ||
              'Incorrect Master Password for this encrypted vault file.'
            : 'Master Password required to decrypt this .qvault.json file.',
        };
      }
    }
    return {
      success: false,
      status: 'needs_password',
      envelope: quantumEnv,
      isEncrypted: true,
      wasEncrypted: true,
      needsPassword: true,
      error: 'Master Password required to decrypt this .qvault.json file.',
    };
  }

  if (preflight.kind === 'plaintext-vault-json') {
    return {
      success: true,
      status: 'restored',
      state: preflight.state,
      isEncrypted: false,
      wasEncrypted: false,
      needsPassword: false,
    };
  }

  return {
    success: false,
    status: 'error',
    error: preflight.error || 'Unrecognized vault file format.',
  };
}

/**
 * Overwrites the single active vault file in place (`Re_Vault_Active.qvault.json` or the linked
 * `FileSystemFileHandle` / SAF document URI / OPFS / encrypted mirror) and records a structured
 * encrypted revision strictly inside internal application storage.
 *
 * CRITICAL:
 * - Duplicate suffixes (`backup.qvault_01.json`, `backup (1).qvault.json`) are stripped so Save in Place
 *   always overwrites the canonical base file (`backup.qvault.json`).
 * - Version snapshots are stored strictly inside internal app storage (`re_rolling_auto_backups_v1`),
 *   never spawning incremental backup files on external device storage.
 */
export async function syncVaultToLocalFile(
  state: ApothecaryState,
  options?: {
    downloadCopy?: boolean;
    forceDownload?: boolean;
    explicitPassword?: string;
    forcePortableUnencrypted?: boolean;
    preferredFilename?: string;
    promptForHandleIfMissing?: boolean;
    trigger?: 'manual_save' | 'autosave' | 'export_copy';
    reason?: string;
  }
): Promise<{
  success: boolean;
  filename?: string;
  savedPath?: string;
  isEncrypted?: boolean;
  usedLiveHandle?: boolean;
  overwroteInPlace?: boolean;
  versionNumber?: number;
  error?: string;
}> {
  try {
    if (options?.forcePortableUnencrypted) {
      return {
        success: false,
        error:
          'ZERO_PLAINTEXT_VIOLATION: Plaintext exports are strictly disabled. Configure or unlock your Master Password to export encrypted files.',
      };
    }

    const isUserInitiatedSave = options?.trigger !== 'autosave';
    const shouldPromptForHandle = Boolean(
      isUserInitiatedSave &&
        !options?.downloadCopy &&
        !options?.forceDownload &&
        options?.promptForHandleIfMissing !== false
    );

    // CRITICAL: Synchronously acquire or request readwrite permission on the FileSystemFileHandle
    // on the first tick of the user's click gesture BEFORE awaiting async PBKDF2/ML-KEM-1024 encryption!
    const preflightHandlePromise = isUserInitiatedSave
      ? ensureWritableFileHandleForActiveVault(
          options?.preferredFilename,
          shouldPromptForHandle
        ).catch(() => null)
      : Promise.resolve(getPinnedActiveFileHandle() || preloadedVaultFileHandle);

    const serialized = await serializeVaultForFileSync(
      state,
      options?.explicitPassword,
      false
    );
    assertEncryptedVaultPayload(serialized.jsonString);
    saveLocalEncryptedVaultEnvelope(serialized.envelope);
    purgePlaintextFromLocalDisk();

    await preflightHandlePromise;

    let currentHandle = hasNativeAndroidSafBridge()
      ? null
      : getPinnedActiveFileHandle() ||
        preloadedVaultFileHandle ||
        (await loadFileHandleFromIndexedDb());
    if (currentHandle) {
      pinActiveFileHandleInMemory(currentHandle);
    }

    const rawTargetFilename =
      options?.preferredFilename ||
      currentHandle?.name ||
      getLiveLocalSyncFilename() ||
      serialized.filename ||
      CANONICAL_ACTIVE_VAULT_FILENAME;
    let targetFilename = stripDuplicateVaultFilenameSuffix(rawTargetFilename);

    let wroteToDiskHandle = false;
    let wrotePhysicalFile = false;
    let resolvedSavedPath = targetFilename;

    // File System Access API Path
    if (currentHandle && !wroteToDiskHandle) {
      const handleWrote = await writePayloadToFileHandleAtomically(
        currentHandle,
        serialized.jsonString,
        isUserInitiatedSave
      );
      if (handleWrote) {
        wroteToDiskHandle = true;
        wrotePhysicalFile = true;
        if (currentHandle.name) {
          targetFilename = stripDuplicateVaultFilenameSuffix(currentHandle.name);
          resolvedSavedPath = targetFilename;
        }
      }
    }

    // Tier 2: Fallback if showSaveFilePicker was not triggered in preflight and user still has activation
    if (
      !wroteToDiskHandle &&
      shouldPromptForHandle &&
      canUseFileSystemAccessPicker() &&
      typeof (window as any).showSaveFilePicker === 'function'
    ) {
      try {
        markFileSystemDialogActive(60000);
        const pickedHandle = await (window as any).showSaveFilePicker({
          suggestedName: targetFilename,
          types: [
            {
              description: 'Post-Quantum Encrypted Vault File (.qvault.json)',
              accept: {
                'application/json': ['.json', '.qvault', '.rhvault'],
                'text/plain': ['.json', '.qvault', '.rhvault', '.txt'],
              },
            },
          ],
        });
        clearFileSystemDialogActive(1000);
        if (pickedHandle) {
          pinActiveFileHandleInMemory(pickedHandle);
          await saveFileHandleToIndexedDb(pickedHandle);
          wroteToDiskHandle = await writePayloadToFileHandleAtomically(
            pickedHandle,
            serialized.jsonString,
            true
          );
          if (wroteToDiskHandle) {
            wrotePhysicalFile = true;
            if (pickedHandle.name) {
              targetFilename = stripDuplicateVaultFilenameSuffix(
                pickedHandle.name
              );
              resolvedSavedPath = targetFilename;
            }
          }
        }
      } catch (pickerErr: any) {
        logFileIoError('requestPermission', pickerErr);
        if (pickerErr?.name === 'AbortError') {
          return {
            success: false,
            overwroteInPlace: false,
            error: 'File overwrite cancelled.',
          };
        }
      }
    }

    // 2. Always overwrite in-place inside OPFS, Per-File Registry, and the persistent encrypted mirror
    await writeEncryptedPayloadToOpfsAndMirror(
      targetFilename,
      serialized.jsonString,
      state.products.length
    );
    lastCommittedFingerprintByFile[normalizeVaultFilenameKey(targetFilename)] =
      computeStateFingerprint(state);

    // 3. Record a structured encrypted point-in-time revision strictly inside internal app storage
    const triggerType =
      options?.trigger === 'export_copy'
        ? 'manual_save'
        : options?.trigger || 'manual_save';
    const snapReason =
      options?.reason ||
      (options?.downloadCopy
        ? `Exported Copy (${targetFilename})`
        : `In-Place Save (${targetFilename})`);
    const snap = await createRollingAutoBackup(
      state,
      snapReason,
      false,
      triggerType,
      options?.explicitPassword,
      true
    ).catch(() => null);

    recordFileSyncMeta(targetFilename, true);

    // Tier 3: On user-initiated Save in Place or Export Copy when no desktop FileSystemFileHandle
    // was written, execute Android SAF / native truncate-in-place overwrite first
    const isExplicitExportCopy = Boolean(
      options?.downloadCopy === true || options?.forceDownload === true
    );
    const shouldExecutePhysicalFallbackWrite = Boolean(
      isExplicitExportCopy ||
        (isUserInitiatedSave && !wroteToDiskHandle) ||
        (hasNativeAndroidSafBridge() && !wroteToDiskHandle)
    );

    if (shouldExecutePhysicalFallbackWrite) {
      const safResult = await overwriteAndroidSafDocumentInPlace(
        targetFilename,
        serialized.jsonString
      );
      targetFilename = safResult.canonicalFilename;
      if (safResult.overwroteNativeSaf) {
        wrotePhysicalFile = true;
        resolvedSavedPath = safResult.savedPath;
      }

      if (
        !safResult.overwroteNativeSaf &&
        (isExplicitExportCopy || isUserInitiatedSave)
      ) {
        const res = downloadFileUniversal(
          targetFilename,
          serialized.jsonString,
          'application/json'
        );
        if (!res.success) {
          dispatchDesktopSaveUiStatus({
            status: 'error',
            filename: targetFilename,
            error:
              res.error ||
              'Failed to physically write encrypted vault file to device storage.',
          });
          return {
            success: false,
            filename: targetFilename,
            isEncrypted: true,
            usedLiveHandle: false,
            overwroteInPlace: false,
            versionNumber: snap?.versionNumber,
            error:
              res.error ||
              'Failed to physically write encrypted vault file to device storage.',
          };
        }
        wrotePhysicalFile = true;
        resolvedSavedPath = res.savedPath || targetFilename;
      }

      if (wroteToDiskHandle || safResult.overwroteNativeSaf) {
        dispatchDesktopSaveUiStatus({
          status: 'saved',
          filename: targetFilename,
        });
        if (typeof window !== 'undefined') {
          try {
            window.dispatchEvent(
              new CustomEvent('rh-vault-overwritten-in-place', {
                detail: {
                  filename: targetFilename,
                  usedLiveHandle: true,
                  reason: snapReason,
                  updatedAt: new Date().toISOString(),
                },
              })
            );
          } catch {
            // ignore
          }
        }
      }

      return {
        success: true,
        filename: targetFilename,
        savedPath: resolvedSavedPath,
        isEncrypted: true,
        usedLiveHandle: wroteToDiskHandle || safResult.overwroteNativeSaf,
        overwroteInPlace: wrotePhysicalFile,
        versionNumber: snap?.versionNumber,
      };
    }

    if (wroteToDiskHandle) {
      dispatchDesktopSaveUiStatus({
        status: 'saved',
        filename: targetFilename,
      });
      if (typeof window !== 'undefined') {
        try {
          window.dispatchEvent(
            new CustomEvent('rh-vault-overwritten-in-place', {
              detail: {
                filename: targetFilename,
                usedLiveHandle: true,
                reason: snapReason,
                updatedAt: new Date().toISOString(),
              },
            })
          );
        } catch {
          // ignore
        }
      }
    }

    return {
      success: wroteToDiskHandle,
      filename: targetFilename,
      savedPath: resolvedSavedPath,
      isEncrypted: true,
      usedLiveHandle: wroteToDiskHandle,
      overwroteInPlace: wroteToDiskHandle,
      versionNumber: snap?.versionNumber,
    };
  } catch (err: any) {
    dispatchDesktopSaveUiStatus({
      status: 'error',
      error: err?.message || 'Failed to sync encrypted vault to local file.',
    });
    return {
      success: false,
      overwroteInPlace: false,
      error: err?.message || 'Failed to sync encrypted vault to local file.',
    };
  }
}

/**
 * Registers the latest in-memory ApothecaryState so pre-switch flushes always have
 * the exact real-time inventory state even before React effects settle.
 */
export function registerLatestInMemoryVaultState(state: ApothecaryState): void {
  if (state && Array.isArray(state.products)) {
    latestInMemoryVaultState = state;
  }
}

export interface CommitActiveVaultOptions {
  explicitPassword?: string;
  reason?: string;
  trigger?: VersionHistoryTrigger;
  forceOverwrite?: boolean;
  autoBindHandleOnGesture?: boolean;
}

export interface CommitActiveVaultResult {
  success: boolean;
  filename: string;
  overwroteInPlace: boolean;
  usedLiveHandle?: boolean;
  activeSavedPath?: string;
  snapshotSavedPath?: string;
  slotNumber?: number;
  versionNumber?: number;
  usedSubfolderFallback?: boolean;
  error?: string;
}

interface PendingCoalescedVaultWrite {
  state: ApothecaryState;
  options?: CommitActiveVaultOptions;
  preflightPromise: Promise<any | null>;
  resolvers: Array<(res: CommitActiveVaultResult) => void>;
}

let isVaultCommitInFlight = false;
let pendingVaultWriteState: PendingCoalescedVaultWrite | null = null;
let singleFlightCommitSequence = 0;

/**
 * Dedicated, strictly isolated Android APK atomic vault save & rolling snapshot pipeline.
 * Executes ONLY when `hasNativeAndroidSafBridge() === true`.
 * Guarantees:
 * 1. Single-pass PBKDF2 + ML-KEM-1024 encryption (`serializeVaultForFileSync`).
 * 2. Unconditional rolling snapshot file write to `Downloads/<subfolder>/<stem>_slot01..25.qvault.json`
 *    (even if Android Scoped Storage blocks root `Downloads/<filename>`).
 * 3. Active vault file overwrite to `Downloads/<filename>` with automatic Scoped Storage fallback
 *    to `Downloads/<subfolder>/<filename>`.
 * 4. Dispatches `rh-android-apk-vault-saved` and `rh-vault-overwritten-in-place` for stacked mobile toasts.
 */
export async function executeAndroidApkAtomicVaultCommit(
  state: ApothecaryState,
  options?: CommitActiveVaultOptions,
  commitSeqOverride?: number
): Promise<CommitActiveVaultResult> {
  const commitSeq = commitSeqOverride ?? ++singleFlightCommitSequence;
  const meta = getFileSyncStatus();
  const safBound = getBoundAndroidSafDocumentUri();
  const rawTargetName =
    safBound?.canonicalFilename ||
    meta.linkedFileName ||
    activeFileEncryptionContext?.filename ||
    CANONICAL_ACTIVE_VAULT_FILENAME;
  let targetName = stripDuplicateVaultFilenameSuffix(rawTargetName);

  try {
    await syncStateToActiveBiometricLease(state).catch(() => {});

    const secCfg = loadVaultSecurityConfig();
    const session = getUnlockedVaultSession();
    let pw = (
      options?.explicitPassword ||
      activeFileEncryptionContext?.password ||
      session?.password ||
      ''
    ).trim();
    if (!pw) {
      const leasePw = await recoverSessionPasswordFromActiveLease();
      if (leasePw) pw = leasePw;
    }

    if (!pw) {
      const lockErr = 'Master Password session is locked.';
      logFileSyncDiag(
        'WARN',
        'WriteQueue',
        `[#${commitSeq}][ANDROID_APK] No active Master Password in session (isConfigured=${secCfg.isConfigured})`
      );
      return {
        success: false,
        filename: targetName,
        overwroteInPlace: false,
        usedLiveHandle: false,
        error: lockErr,
      };
    }

    const serialized = await serializeVaultForFileSync(state, pw, false);
    assertEncryptedVaultPayload(serialized.jsonString);
    await purgeLegacyUnboundVaultStorage();

    logFileSyncDiag(
      'INFO',
      'WriteQueue',
      `[#${commitSeq}][ANDROID_APK] Starting dedicated Android APK dual write (active="${targetName}", bytes=${serialized.jsonString.length})`
    );

    // 1. Only write rolling _slotXX.qvault.json files on Android when a custom snapshot folder is explicitly chosen;
    //    Downloads stays 100% clean by default while single-file active vault auto-save remains active below.
    let snap: AutoBackupSnapshot | null = null;
    if (isAndroidCustomSnapshotFolderConfigured()) {
      try {
        snap = await createRollingAutoBackup(
          state,
          options?.reason || `Android APK Auto-Save (${targetName})`,
          true,
          options?.trigger || 'autosave',
          pw,
          true,
          {
            jsonString: serialized.jsonString,
            filename: targetName,
          }
        );
      } catch (snapErr: any) {
        logFileSyncDiag(
          'WARN',
          'AndroidSAF',
          `[#${commitSeq}][ANDROID_APK] Rolling snapshot threw: ${snapErr?.message || String(snapErr)}`
        );
      }
    }

    const slotNumber = snap
      ? ((Math.max(1, snap.versionNumber) - 1) % MAX_RING_SNAPSHOTS) + 1
      : undefined;
    const snapshotSavedPath = snap?.androidSnapshotPath;

    // 2. Write the active canonical vault file in Downloads (with Scoped Storage subfolder fallback)
    const safResult = await overwriteAndroidSafDocumentInPlace(
      targetName,
      serialized.jsonString,
      true
    );
    if (safResult.canonicalFilename) {
      targetName = stripDuplicateVaultFilenameSuffix(safResult.canonicalFilename);
    }

    await writeEncryptedPayloadToOpfsAndMirror(
      targetName,
      serialized.jsonString,
      state.products.length
    ).catch(() => false);

    lastCommittedFingerprintByFile[normalizeVaultFilenameKey(targetName)] =
      computeStateFingerprint(state);
    recordFileSyncMeta(targetName, true);

    const confirmedPhysicalWrite = Boolean(
      safResult.overwroteNativeSaf || snapshotSavedPath
    );
    const verifiedModifiedIso = new Date().toISOString();

    logFileSyncDiag(
      confirmedPhysicalWrite ? 'INFO' : 'ERROR',
      'WriteQueue',
      `[#${commitSeq}][ANDROID_APK] RESULT ok=${confirmedPhysicalWrite} activeSaved="${
        safResult.savedPath
      }" snapshotSaved="${snapshotSavedPath || 'none'}" slot=${
        slotNumber ?? 'none'
      } fallback=${Boolean(safResult.usedSubfolderFallback)}`
    );

    if (confirmedPhysicalWrite) {
      dispatchDesktopSaveUiStatus({
        status: 'saved',
        filename: targetName,
      });
      if (typeof window !== 'undefined') {
        const detailPayload = {
          ok: true,
          filename: targetName,
          usedLiveHandle: true,
          activeSavedPath: safResult.savedPath,
          snapshotSavedPath,
          slotNumber,
          versionNumber: snap?.versionNumber,
          usedSubfolderFallback: Boolean(safResult.usedSubfolderFallback),
          reason:
            options?.reason || `Android APK Auto-Save (${targetName})`,
          updatedAt: verifiedModifiedIso,
        };
        try {
          window.dispatchEvent(
            new CustomEvent('rh-vault-overwritten-in-place', {
              detail: detailPayload,
            })
          );
          window.dispatchEvent(
            new CustomEvent('rh-android-apk-vault-saved', {
              detail: detailPayload,
            })
          );
        } catch {
          // ignore
        }
      }
      return {
        success: true,
        filename: targetName,
        overwroteInPlace: true,
        usedLiveHandle: true,
        activeSavedPath: safResult.savedPath,
        snapshotSavedPath,
        slotNumber,
        versionNumber: snap?.versionNumber,
        usedSubfolderFallback: Boolean(safResult.usedSubfolderFallback),
      };
    }

    const safErrDetail =
      safResult.error ||
      (lastFileIoDiagnostic
        ? `${lastFileIoDiagnostic.operation}: ${lastFileIoDiagnostic.errorName} (${lastFileIoDiagnostic.errorMessage})`
        : 'Android SAF atomic overwrite failed.');
    dispatchDesktopSaveUiStatus({
      status: 'error',
      filename: targetName,
      error: safErrDetail,
    });
    if (typeof window !== 'undefined') {
      try {
        window.dispatchEvent(
          new CustomEvent('rh-android-apk-vault-saved', {
            detail: {
              ok: false,
              filename: targetName,
              error: safErrDetail,
            },
          })
        );
      } catch {
        // ignore
      }
    }
    return {
      success: false,
      filename: targetName,
      overwroteInPlace: false,
      usedLiveHandle: false,
      error: safErrDetail,
    };
  } catch (err: any) {
    const diag = logFileIoError('write', err);
    const errText = `${diag.errorName}: ${diag.errorMessage}`;
    dispatchDesktopSaveUiStatus({
      status: 'error',
      filename: targetName,
      error: errText,
    });
    if (typeof window !== 'undefined') {
      try {
        window.dispatchEvent(
          new CustomEvent('rh-android-apk-vault-saved', {
            detail: {
              ok: false,
              filename: targetName,
              error: errText,
            },
          })
        );
      } catch {
        // ignore
      }
    }
    return {
      success: false,
      filename: targetName,
      overwroteInPlace: false,
      usedLiveHandle: false,
      error: errText,
    };
  }
}

async function executeSingleAtomicVaultCommit(
  state: ApothecaryState,
  options?: CommitActiveVaultOptions,
  preflightHandlePromise?: Promise<any | null>
): Promise<CommitActiveVaultResult> {
  const commitSeq = ++singleFlightCommitSequence;
  const countsSnapshot = computeDiagnosticVaultCounts(state);
  logFileSyncDiag(
    'INFO',
    'WriteQueue',
    `[#${commitSeq}] executeSingleAtomicVaultCommit START — trigger="${
      options?.trigger || 'autosave'
    }" reason="${
      options?.reason || 'auto'
    }" counts=${formatDiagnosticVaultCounts(countsSnapshot)}`
  );

  // Strict Pipeline Separation: Route Android APK commits directly to the dedicated Android APK pipeline,
  // leaving the Desktop FSAA pipeline 100% untouched.
  if (hasNativeAndroidSafBridge()) {
    return executeAndroidApkAtomicVaultCommit(state, options, commitSeq);
  }

  if (preflightHandlePromise) {
    await preflightHandlePromise.catch((err) => {
      logFileSyncDiag(
        'ERROR',
        'WriteQueue',
        `[#${commitSeq}] preflightHandlePromise caught exception — err.name="${err?.name}" err.message="${err?.message}"`
      );
      return null;
    });
  }
  const meta = getFileSyncStatus();
  const pinnedHandle = getPinnedActiveFileHandle() || preloadedVaultFileHandle;
  const rawTargetName =
    pinnedHandle?.name ||
    meta.linkedFileName ||
    activeFileEncryptionContext?.filename ||
    CANONICAL_ACTIVE_VAULT_FILENAME;
  let targetName = stripDuplicateVaultFilenameSuffix(rawTargetName);

  try {
    await syncStateToActiveBiometricLease(state).catch(() => {});

    const secCfg = loadVaultSecurityConfig();
    const session = getUnlockedVaultSession();
    let pw = (
      options?.explicitPassword ||
      activeFileEncryptionContext?.password ||
      session?.password ||
      ''
    ).trim();
    if (!pw) {
      const leasePw = await recoverSessionPasswordFromActiveLease();
      if (leasePw) pw = leasePw;
    }

    if (!pw) {
      logFileSyncDiag(
        'WARN',
        'WriteQueue',
        `[#${commitSeq}] No active Master Password in session (isConfigured=${secCfg.isConfigured})`
      );
      return {
        success: false,
        filename: targetName,
        overwroteInPlace: false,
        usedLiveHandle: false,
        error: 'Master Password session is locked.',
      };
    }

    const serialized = await serializeVaultForFileSync(state, pw, false);
    assertEncryptedVaultPayload(serialized.jsonString);
    // Section 3: After binding, no vault data is stored outside the bound file.
    await purgeLegacyUnboundVaultStorage();

    const useAndroidSafBranch = false;
    let wroteToHandle = false;
    let handlePermGranted = false;
    let handleWriteFailedAfterGrant = false;
    let overwroteAndroidSaf = false;
    let androidSafError: string | undefined;
    let verifiedSizeBytes = serialized.jsonString.length;
    let verifiedModifiedIso = new Date().toISOString();

    if (useAndroidSafBranch) {
      // Platform branch selection based strictly on presence of native Android SAF bridge,
      // never on presence or absence of a desktop handle.
      logFileSyncDiag(
        'INFO',
        'WriteQueue',
        `[#${commitSeq}] Platform branch selected: ANDROID_SAF_BRIDGE (hasNativeAndroidSafBridge=true, target="${targetName}")`
      );
      const safResult = await overwriteAndroidSafDocumentInPlace(
        targetName,
        serialized.jsonString,
        true
      );
      overwroteAndroidSaf = safResult.overwroteNativeSaf;
      androidSafError = safResult.error;
      if (safResult.canonicalFilename) {
        targetName = stripDuplicateVaultFilenameSuffix(
          safResult.canonicalFilename
        );
      }
      logFileSyncDiag(
        overwroteAndroidSaf ? 'INFO' : 'ERROR',
        'WriteQueue',
        `[#${commitSeq}] ANDROID_SAF_BRIDGE overwriteAndroidSafDocumentInPlace => overwroteNativeSaf=${overwroteAndroidSaf} savedPath="${safResult.savedPath}" error="${androidSafError || 'none'}"`
      );
    } else {
      // Desktop File System Access API branch
      let resolvedHandle =
        getPinnedActiveFileHandle() || preloadedVaultFileHandle;
      if (!resolvedHandle) {
        const storedHandle = await loadFileHandleFromIndexedDb();
        if (storedHandle) {
          resolvedHandle = pinActiveFileHandleInMemory(storedHandle);
        }
      }
      if (resolvedHandle && resolvedHandle.name) {
        targetName = stripDuplicateVaultFilenameSuffix(resolvedHandle.name);
      }

      logFileSyncDiag(
        'INFO',
        'WriteQueue',
        `[#${commitSeq}] Platform branch selected: DESKTOP_FSAA (hasNativeAndroidSafBridge=false, hasModuleHandle=${Boolean(
          resolvedHandle
        )}, handleName="${resolvedHandle?.name || 'none'}")`
      );

      const maxAttempts = 3;
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        if (resolvedHandle) {
          logFileSyncDiag(
            'INFO',
            'WriteQueue',
            `[#${commitSeq}] DESKTOP_FSAA attempt ${attempt}/${maxAttempts} for "${resolvedHandle.name || targetName}"`
          );
          handlePermGranted = await ensureFileHandleReadWritePermission(
            resolvedHandle,
            false
          );
          logFileSyncDiag(
            'INFO',
            'WriteQueue',
            `[#${commitSeq}] ensureFileHandleReadWritePermission => ${handlePermGranted}`
          );
          if (handlePermGranted) {
            wroteToHandle = await writePayloadToFileHandleAtomically(
              resolvedHandle,
              serialized.jsonString,
              false
            );
            logFileSyncDiag(
              wroteToHandle ? 'INFO' : 'ERROR',
              'WriteQueue',
              `[#${commitSeq}] writePayloadToFileHandleAtomically => ${wroteToHandle}`
            );
            if (wroteToHandle) {
              handleWriteFailedAfterGrant = false;
              if (typeof resolvedHandle.getFile === 'function') {
                try {
                  const verifiedFile = await resolvedHandle.getFile();
                  if (verifiedFile) {
                    verifiedSizeBytes = Number(
                      verifiedFile.size ?? serialized.jsonString.length
                    );
                    verifiedModifiedIso = verifiedFile.lastModified
                      ? new Date(verifiedFile.lastModified).toISOString()
                      : new Date().toISOString();
                  }
                } catch {
                  // keep default size/timestamp if getFile metadata read fails
                }
              }
              break;
            } else {
              handleWriteFailedAfterGrant = true;
            }
          } else {
            logFileSyncDiag(
              'WARN',
              'WriteQueue',
              `[#${commitSeq}] DESKTOP_FSAA halted before createWritable() because readwrite permission is not 'granted'`
            );
            break;
          }
        } else {
          logFileSyncDiag(
            'WARN',
            'WriteQueue',
            `[#${commitSeq}] DESKTOP_FSAA has no hydrated FileSystemFileHandle in module scope`
          );
          break;
        }

        if (attempt < maxAttempts && handleWriteFailedAfterGrant) {
          await new Promise((r) => setTimeout(r, 150 * attempt));
        } else {
          break;
        }
      }
    }

    await writeEncryptedPayloadToOpfsAndMirror(
      targetName,
      serialized.jsonString,
      state.products.length
    ).catch(() => false);

    lastCommittedFingerprintByFile[normalizeVaultFilenameKey(targetName)] =
      computeStateFingerprint(state);
    recordFileSyncMeta(targetName, true);

    const confirmedPhysicalOverwrite = Boolean(
      wroteToHandle || overwroteAndroidSaf
    );

    if (confirmedPhysicalOverwrite && loadAutoBackupConfig().enabled) {
      await createRollingAutoBackup(
        state,
        options?.reason || `Auto-Save Revision (${targetName})`,
        false,
        options?.trigger || 'autosave',
        pw,
        true
      ).catch(() => null);
    }

    logFileSyncDiag(
      confirmedPhysicalOverwrite ? 'INFO' : 'ERROR',
      'WriteQueue',
      `[#${commitSeq}] RESULT ok=${confirmedPhysicalOverwrite} size=${verifiedSizeBytes} modified="${verifiedModifiedIso}" filename="${targetName}" wroteToHandle=${wroteToHandle} overwroteAndroidSaf=${overwroteAndroidSaf}`
    );

    // Pulse checkmark badge ONLY after writable.close() resolves (or Android SAF atomic overwrite resolves)
    if (confirmedPhysicalOverwrite) {
      dispatchDesktopSaveUiStatus({
        status: 'saved',
        filename: targetName,
      });
      if (typeof window !== 'undefined') {
        try {
          window.dispatchEvent(
            new CustomEvent('rh-vault-overwritten-in-place', {
              detail: {
                filename: targetName,
                usedLiveHandle: true,
                reason:
                  options?.reason ||
                  `Auto-Save In-Place Overwrite (${targetName})`,
                updatedAt: verifiedModifiedIso,
              },
            })
          );
        } catch {
          // ignore
        }
      }
      return {
        success: true,
        filename: targetName,
        overwroteInPlace: true,
        usedLiveHandle: true,
      };
    }

    // Physical disk overwrite did NOT occur — surface exact error or reconnect state in UI
    if (useAndroidSafBranch) {
      const safErrDetail =
        androidSafError ||
        (lastFileIoDiagnostic
          ? `${lastFileIoDiagnostic.operation}: ${lastFileIoDiagnostic.errorName} (${lastFileIoDiagnostic.errorMessage})`
          : 'Android SAF atomic overwrite failed.');
      dispatchDesktopSaveUiStatus({
        status: 'error',
        filename: targetName,
        error: safErrDetail,
      });
      return {
        success: false,
        filename: targetName,
        overwroteInPlace: false,
        usedLiveHandle: false,
        error: safErrDetail,
      };
    }

    if (handleWriteFailedAfterGrant) {
      const diagDetail = lastFileIoDiagnostic
        ? `${lastFileIoDiagnostic.operation}: ${lastFileIoDiagnostic.errorName} (${lastFileIoDiagnostic.errorMessage})`
        : 'Disk write failed.';
      const isPermError =
        lastFileIoDiagnostic?.errorName === 'NotAllowedError';
      dispatchDesktopSaveUiStatus({
        status: isPermError ? 'permission-required' : 'error',
        filename: targetName,
        error: isPermError
          ? `Reconnect vault file (${diagDetail})`
          : diagDetail,
      });
      return {
        success: false,
        filename: targetName,
        overwroteInPlace: false,
        usedLiveHandle: false,
        error: diagDetail,
      };
    }

    dispatchDesktopSaveUiStatus({
      status: 'permission-required',
      filename: targetName,
      error: 'Reconnect vault file — Click to re-enable saving',
    });

    return {
      success: false,
      filename: targetName,
      overwroteInPlace: false,
      usedLiveHandle: false,
      error: 'Write permission required — Reconnect vault file.',
    };
  } catch (err: any) {
    const diag = logFileIoError('write', err);
    logFileSyncDiag(
      'ERROR',
      'WriteQueue',
      `[#${commitSeq}] Caught exception in executeSingleAtomicVaultCommit — err.name="${diag.errorName}" err.message="${diag.errorMessage}"`
    );
    const errText = `${diag.errorName}: ${diag.errorMessage}`;
    dispatchDesktopSaveUiStatus({
      status: 'error',
      filename: targetName,
      error: errText,
    });
    return {
      success: false,
      filename: targetName,
      overwroteInPlace: false,
      usedLiveHandle: false,
      error: errText,
    };
  }
}

async function drainSingleFlightVaultCommitQueue(): Promise<void> {
  if (isVaultCommitInFlight) return;
  isVaultCommitInFlight = true;
  try {
    while (pendingVaultWriteState !== null) {
      const currentBatch = pendingVaultWriteState;
      pendingVaultWriteState = null;
      const result = await executeSingleAtomicVaultCommit(
        currentBatch.state,
        currentBatch.options,
        currentBatch.preflightPromise
      );
      for (const resolve of currentBatch.resolvers) {
        try {
          resolve(result);
        } catch {
          // ignore
        }
      }
    }
  } finally {
    isVaultCommitInFlight = false;
  }
}

/**
 * Single-flight coalesced atomic Save-in-Place commit pipeline.
 * - One write at a time (`isVaultCommitInFlight`).
 * - Merges pending saves into `pendingVaultWriteState` so rapid edits coalesce to the latest state.
 * - Retries transient failures in `executeSingleAtomicVaultCommit`.
 * - Never reports success early; only confirms after `writable.close()` or native SAF URI write.
 */
export function commitActiveVaultInPlaceAtomically(
  state: ApothecaryState,
  options?: CommitActiveVaultOptions
): Promise<CommitActiveVaultResult> {
  const beforeCounts =
    lastObservedDiagCounts ||
    computeDiagnosticVaultCounts(latestInMemoryVaultState || state);
  const afterCounts = computeDiagnosticVaultCounts(state);
  const revBefore = diagStoreRevisionCounter;
  const revAfter = revBefore;
  lastObservedDiagCounts = afterCounts;

  if (state && Array.isArray(state.products)) {
    latestInMemoryVaultState = state;
  }

  logFileSyncDiag(
    'INFO',
    'WriteQueue',
    `ENTRY action="${options?.reason || 'auto'}" trigger="${
      options?.trigger || 'autosave'
    }" rev=${revBefore}->${revAfter} countsBefore=${formatDiagnosticVaultCounts(
      beforeCounts
    )} countsAfter=${formatDiagnosticVaultCounts(
      afterCounts
    )} inFlight=${isVaultCommitInFlight} coalescing=${Boolean(
      pendingVaultWriteState
    )}`
  );

  // Query permission non-intrusively on the preloaded handle; never open file pickers during auto-save
  const preflightHandlePromise = Promise.resolve(
    preloadedVaultFileHandle || getPinnedActiveFileHandle()
  );

  return new Promise<CommitActiveVaultResult>((resolve) => {
    if (pendingVaultWriteState) {
      const prevPreflight = pendingVaultWriteState.preflightPromise;
      pendingVaultWriteState.state = state;
      pendingVaultWriteState.options = {
        ...pendingVaultWriteState.options,
        ...options,
      };
      pendingVaultWriteState.preflightPromise = Promise.all([
        prevPreflight,
        preflightHandlePromise,
      ]).then(([first, second]) => second || first);
      pendingVaultWriteState.resolvers.push(resolve);
    } else {
      pendingVaultWriteState = {
        state,
        options,
        preflightPromise: preflightHandlePromise,
        resolvers: [resolve],
      };
    }

    const drainPromise = drainSingleFlightVaultCommitQueue();
    activeSaveCommitChain = drainPromise.catch(() => {});
  });
}

/**
 * Flushes any pending in-memory inventory changes to the outgoing active vault file
 * before opening, linking, pulling, or importing another vault file so switching files
 * never loses recent product additions.
 */
export async function flushPendingVaultSaveBeforeSwitch(
  outgoingState?: ApothecaryState | null,
  explicitPassword?: string
): Promise<void> {
  await activeSaveCommitChain.catch(() => {});
  const stateToFlush = outgoingState || latestInMemoryVaultState;
  if (!stateToFlush || !Array.isArray(stateToFlush.products)) return;

  const currentFile =
    getLiveLocalSyncFilename() || CANONICAL_ACTIVE_VAULT_FILENAME;
  await commitActiveVaultInPlaceAtomically(stateToFlush, {
    explicitPassword,
    reason: `Pre-Switch Auto-Save (${currentFile})`,
    trigger: 'autosave',
  });
}

/**
 * Item 1 — Unified Lock Write-Queue Flush:
 * Enqueues `stateToFlush` (if provided and dirty relative to lastCommittedFingerprintByFile)
 * or awaits any currently in-flight/queued write in the single-flight write queue before locking.
 */
export async function flushSingleFlightVaultWriteQueue(
  stateToFlush?: ApothecaryState | null,
  explicitPassword?: string,
  reason = 'Pre-Lock Write Queue Flush'
): Promise<{ ok: boolean; error?: string; filename?: string }> {
  const candidate = stateToFlush || latestInMemoryVaultState;
  const currentFile =
    getLiveLocalSyncFilename() || CANONICAL_ACTIVE_VAULT_FILENAME;
  const fileKey = normalizeVaultFilenameKey(currentFile);

  if (candidate && Array.isArray(candidate.products) && hasLiveLocalSyncHandle()) {
    const currentFp = computeStateFingerprint(candidate);
    const lastFp = lastCommittedFingerprintByFile[fileKey];
    if (pendingVaultWriteState !== null || (lastFp !== undefined && currentFp !== lastFp)) {
      const res = await commitActiveVaultInPlaceAtomically(candidate, {
        explicitPassword,
        reason,
        trigger: 'autosave',
      });
      return {
        ok: res.success,
        error: res.error,
        filename: res.filename,
      };
    }
  }

  if (isVaultCommitInFlight || pendingVaultWriteState !== null) {
    await activeSaveCommitChain.catch(() => {});
  }
  return { ok: true, filename: currentFile };
}

/**
 * Item 0 & Item 1 — Wipes all in-memory decrypted state, keys, and snapshots on lock
 * while preserving the bound file handle / SAF URI.
 */
export function wipeInMemoryFileSyncStateOnLock(): void {
  if (activeFileEncryptionContext) {
    activeFileEncryptionContext.password = '';
    activeFileEncryptionContext = null;
  }
  clearActiveBoundPlaintextVaultSession();
  clearBoundHandleVerifiedReadCache();
  pendingVaultWriteState = null;
  lastObservedDiagCounts = null;
  latestInMemoryVaultState = null;
  memoryAutoBackupRing = [];
  clearEphemeralTaxonomySessionCache();
  scrubInMemoryCollapsePlainKeys();
  runAllEphemeralStagingBufferScrubbers();
  // Note: inMemoryPerFileRegistryFallback holds only assertEncryptedVaultPayload-verified
  // Envelope v4/v3 ciphertext records (zero plaintext) and is preserved across soft locks so
  // Android file:// WebViews without OPFS retain their bound encrypted mirror for Quick PIN unlock.
}

/**
 * Automatically encrypts and overwrites the single active `.qvault.json` sync target in place
 * when state changes, while maintaining a deduplicated encrypted version history in the background.
 * Never triggers duplicate browser file downloads on autosave.
 */
export async function writeLiveLocalSyncFileIfLinked(
  state: ApothecaryState,
  explicitPassword?: string
): Promise<boolean> {
  const meta = getFileSyncStatus();
  if (!meta.autoFileSync) return false;
  const res = await commitActiveVaultInPlaceAtomically(state, {
    explicitPassword,
    reason: 'Auto-Save In-Place Overwrite',
    trigger: 'autosave',
  });
  return res.success;
}

/**
 * Reads and decrypts the latest state from the currently linked local FileSystemFileHandle,
 * Origin Private File System (OPFS), or encrypted local sync mirror across Desktop, Mobile, and Android APK.
 */
export async function pullFromLinkedLocalSyncFile(password?: string): Promise<{
  success: boolean;
  state?: ApothecaryState;
  envelope?: QuantumEncryptedEnvelope;
  needsPassword?: boolean;
  filename?: string;
  error?: string;
}> {
  const meta = getFileSyncStatus();
  let currentHandle = hasNativeAndroidSafBridge()
    ? null
    : getPinnedActiveFileHandle() || (await loadFileHandleFromIndexedDb());
  if (currentHandle) {
    pinActiveFileHandleInMemory(currentHandle);
  }

  try {
    let content = '';
    let resolvedFilename = stripDuplicateVaultFilenameSuffix(
      currentHandle?.name ||
        meta.linkedFileName ||
        CANONICAL_ACTIVE_VAULT_FILENAME
    );

    if (currentHandle) {
      try {
        const file = await currentHandle.getFile();
        content = await readImportedVaultFileText(file);
        resolvedFilename = stripDuplicateVaultFilenameSuffix(
          file.name || resolvedFilename
        );
      } catch {
        // Fall through to OPFS / mirror if handle permission expired
      }
    }

    if (!content && hasNativeAndroidSafBridge()) {
      const bridge = getAndroidVaultBridge();
      const safBinding = getBoundAndroidSafDocumentUri(resolvedFilename);
      if (bridge && typeof bridge.readVault === 'function') {
        try {
          const readRaw = await Promise.resolve(
            bridge.readVault(safBinding?.documentUri || resolvedFilename)
          );
          const readObj =
            typeof readRaw === 'string' && readRaw.trim().startsWith('{')
              ? JSON.parse(readRaw)
              : readRaw;
          if (readObj && readObj.ok !== false) {
            if (typeof readObj.base64 === 'string' && readObj.base64) {
              content = decodeURIComponent(escape(atob(readObj.base64)));
            } else if (typeof readObj.content === 'string' && readObj.content) {
              content = readObj.content;
            }
            if (readObj.displayName || readObj.name) {
              resolvedFilename = stripDuplicateVaultFilenameSuffix(
                readObj.displayName || readObj.name
              );
            }
          }
        } catch {
          // ignore readVault fallback error
        }
      }
    }

    if (!content) {
      const fallbackMirror = await readEncryptedPayloadFromOpfsOrMirror(
        resolvedFilename
      );
      if (fallbackMirror) {
        content = fallbackMirror.content;
        resolvedFilename = stripDuplicateVaultFilenameSuffix(
          fallbackMirror.filename
        );
      }
    }

    if (!content) {
      return {
        success: false,
        error: 'Could not read active local sync file.',
      };
    }

    const effectivePassword =
      password ||
      getUnlockedVaultSession()?.password ||
      activeFileEncryptionContext?.password ||
      (await recoverSessionPasswordFromActiveLease()) ||
      undefined;
    const parsed = await parseVaultSyncFileContent(content, effectivePassword);
    if (parsed.success && parsed.state) {
      await commitImportedVaultState(parsed.state, {
        password: effectivePassword,
        envelope: parsed.envelope,
        filename: resolvedFilename,
        reason: `Pulled from ${resolvedFilename}`,
      });
      return {
        success: true,
        state: parsed.state,
        filename: resolvedFilename,
      };
    }
    return {
      success: false,
      envelope: parsed.envelope,
      needsPassword: parsed.needsPassword,
      filename: resolvedFilename,
      error: parsed.error || 'Could not parse linked local sync file.',
    };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Failed to read from linked local file.',
    };
  }
}

/**
 * Links a single active local `.qvault.json` file across Desktop (`showSaveFilePicker`),
 * Android APK, and Mobile Web (OPFS + encrypted local mirror) so subsequent manual saves
 * and autosaves strictly overwrite that single active file in place without generating duplicates.
 */
export async function linkLiveLocalSyncFile(
  state: ApothecaryState,
  explicitPassword?: string
): Promise<{
  success: boolean;
  linked: boolean;
  filename?: string;
  fileName?: string;
  restoredState?: ApothecaryState;
  needsPasswordEnvelope?: QuantumEncryptedEnvelope;
  error?: string;
}> {
  if (typeof window === 'undefined') {
    return { success: false, linked: false, error: 'Window unavailable.' };
  }

  // CRITICAL: Invoke showSaveFilePicker on the synchronous user gesture tick BEFORE async PBKDF2/ML-KEM encryption!
  const showSavePicker = (window as any).showSaveFilePicker;
  let pickedDesktopHandle: any = null;
  if (canUseFileSystemAccessPicker() && typeof showSavePicker === 'function') {
    try {
      markFileSystemDialogActive(60000);
      pickedDesktopHandle = await showSavePicker({
        suggestedName: stripDuplicateVaultFilenameSuffix(
          getPinnedActiveFileHandle()?.name ||
            getLiveLocalSyncFilename() ||
            CANONICAL_ACTIVE_VAULT_FILENAME
        ),
        types: [
          {
            description: 'Post-Quantum Encrypted Vault File (.qvault.json)',
            accept: {
              'application/json': ['.json', '.qvault', '.rhvault'],
              'text/plain': ['.json', '.qvault', '.rhvault', '.txt'],
            },
          },
        ],
      });
      clearFileSystemDialogActive(1000);
      if (pickedDesktopHandle) {
        pinActiveFileHandleInMemory(pickedDesktopHandle);
        isPinnedHandleVerifiedReadWrite = true;
        await saveFileHandleToIndexedDb(pickedDesktopHandle);
        await ensureFileHandleReadWritePermission(
          pickedDesktopHandle,
          true
        ).catch(() => false);
      }
    } catch (err: any) {
      clearFileSystemDialogActive(800);
      if (err?.name === 'AbortError') {
        return {
          success: false,
          linked: false,
          error: 'File selection cancelled.',
        };
      }
      // Fall through to universal mobile/Android in-place active vault binding
    }
  }

  let serialized: {
    jsonString: string;
    isEncrypted: true;
    filename: string;
    envelope: QuantumEncryptedEnvelope;
  };
  try {
    serialized = await serializeVaultForFileSync(
      state,
      explicitPassword,
      false
    );
    assertEncryptedVaultPayload(serialized.jsonString);
  } catch (err: any) {
    return {
      success: false,
      linked: false,
      error:
        err?.message ||
        'Master Password is required to encrypt and link a local sync file.',
    };
  }

  if (pickedDesktopHandle) {
    try {
      const wroteOk = await writePayloadToFileHandleAtomically(
        pickedDesktopHandle,
        serialized.jsonString,
        true
      );
      const fname = stripDuplicateVaultFilenameSuffix(
        pickedDesktopHandle.name || CANONICAL_ACTIVE_VAULT_FILENAME
      );
      saveLocalEncryptedVaultEnvelope(serialized.envelope);
      purgePlaintextFromLocalDisk();
      await writeEncryptedPayloadToOpfsAndMirror(fname, serialized.jsonString);
      recordFileSyncMeta(fname, true);
      if (typeof window !== 'undefined' && wroteOk) {
        try {
          window.dispatchEvent(
            new CustomEvent('rh-vault-overwritten-in-place', {
              detail: {
                filename: fname,
                usedLiveHandle: true,
                reason: `Linked Active Vault (${fname})`,
                updatedAt: new Date().toISOString(),
              },
            })
          );
        } catch {
          // ignore
        }
      }
      await createRollingAutoBackup(
        state,
        `Linked Active Vault (${fname})`,
        false,
        'manual_save',
        explicitPassword,
        true
      ).catch(() => {});
      return {
        success: true,
        linked: true,
        filename: fname,
        fileName: fname,
      };
    } catch {
      // Fall through to inPlaceSync if write failed
    }
  }

  // Mobile Web & Android APK Active Vault Target:
  // Bind `Re_Vault_Active.qvault.json` in place inside OPFS & encrypted mirror without spawning duplicate browser downloads
  const stableMobileFilename = stripDuplicateVaultFilenameSuffix(
    getLiveLocalSyncFilename() || CANONICAL_ACTIVE_VAULT_FILENAME
  );
  const inPlaceSync = await syncVaultToLocalFile(state, {
    downloadCopy: false,
    explicitPassword,
    preferredFilename: stableMobileFilename,
    trigger: 'manual_save',
    reason: `Linked Active Vault (${stableMobileFilename})`,
  });
  if (inPlaceSync.success) {
    const fname = stripDuplicateVaultFilenameSuffix(
      inPlaceSync.filename || inPlaceSync.savedPath || stableMobileFilename
    );
    recordFileSyncMeta(fname, true);
    return {
      success: true,
      linked: true,
      filename: fname,
      fileName: fname,
    };
  }
  return {
    success: false,
    linked: false,
    error: inPlaceSync.error || 'Could not link local sync file.',
  };
}

/**
 * Opens an existing `.qvault.json` or `.json` file from disk using `showOpenFilePicker` (if available)
 * and links its file handle for two-way live sync while returning its parsed content.
 * Note: If `showOpenFilePicker` is unavailable or blocked (e.g. on Android APK WebView or Windows EXE `file://`),
 * returns `error: 'USE_FILE_INPUT_FALLBACK'` so the caller immediately triggers the universal `<input type="file">`.
 */
export async function openAndLinkExistingLocalSyncFile(
  password?: string
): Promise<{
  success: boolean;
  linked: boolean;
  filename?: string;
  state?: ApothecaryState;
  envelope?: QuantumEncryptedEnvelope;
  needsPassword?: boolean;
  error?: string;
}> {
  if (typeof window === 'undefined') {
    return { success: false, linked: false, error: 'Window unavailable.' };
  }

  const showOpenPicker = (window as any).showOpenFilePicker;
  if (!canUseFileSystemAccessPicker() || typeof showOpenPicker !== 'function') {
    return {
      success: false,
      linked: false,
      error: 'USE_FILE_INPUT_FALLBACK',
    };
  }

  let handle: any = null;
  try {
    markFileSystemDialogActive(60000);
    const handles = await showOpenPicker({
      multiple: false,
      types: [
        {
          description: 'Vault Database File (.json / .qvault)',
          accept: {
            'application/json': ['.json', '.qvault', '.rhvault'],
            'text/plain': ['.json', '.qvault', '.rhvault', '.txt'],
          },
        },
      ],
    });
    clearFileSystemDialogActive(1000);
    handle = handles?.[0];
  } catch (err: any) {
    clearFileSystemDialogActive(800);
    if (err?.name === 'AbortError') {
      return {
        success: false,
        linked: false,
        error: 'File selection cancelled.',
      };
    }
    return {
      success: false,
      linked: false,
      error: 'USE_FILE_INPUT_FALLBACK',
    };
  }

  if (!handle) {
    return {
      success: false,
      linked: false,
      error: 'File selection cancelled.',
    };
  }

  try {
    // Flush any uncommitted edits on the outgoing file BEFORE switching activeFileHandle to the newly picked handle
    const previousPinned = getPinnedActiveFileHandle();
    if (
      latestInMemoryVaultState &&
      latestInMemoryVaultState.products.length > 0 &&
      previousPinned &&
      previousPinned !== handle
    ) {
      await flushPendingVaultSaveBeforeSwitch(
        latestInMemoryVaultState,
        password
      ).catch(() => {});
    }

    const file = await handle.getFile();
    const canonicalFileName = stripDuplicateVaultFilenameSuffix(file.name);
    pinActiveFileHandleInMemory(handle);
    await saveFileHandleToIndexedDb(handle);
    recordFileSyncMeta(canonicalFileName, true);

    // Attempt readwrite permission promotion immediately if user activation is still active after showOpenFilePicker
    await ensureFileHandleReadWritePermission(handle, true).catch(() => false);

    clearInMemoryVaultSessionForRebind();
    const content = await readImportedVaultFileText(file);
    const parsed = await parseVaultSyncFileContent(content, password);

    if (parsed.success && parsed.state) {
      await commitImportedVaultState(parsed.state, {
        password,
        envelope: parsed.envelope,
        filename: canonicalFileName,
        reason: `Linked & Imported ${canonicalFileName}`,
        skipPreSwitchFlush: true,
      });
      return {
        success: true,
        linked: true,
        filename: canonicalFileName,
        state: parsed.state,
      };
    }

    return {
      success: false,
      linked: true,
      filename: canonicalFileName,
      envelope: parsed.envelope,
      needsPassword: Boolean(parsed.needsPassword || (parsed.envelope && !parsed.state)),
      error: parsed.error,
    };
  } catch (err: any) {
    return {
      success: false,
      linked: false,
      error: err?.message || 'Failed to read selected local sync file.',
    };
  }
}

// ==========================================
// Structured Encrypted Background Version History Engine
// ==========================================

export type AutoBackupIntervalMinutes = 5 | 15 | 30 | 60;
export type VersionHistoryTrigger =
  | 'autosave'
  | 'manual_save'
  | 'interval'
  | 'pre_import'
  | 'pre_restore';

export type RollingSnapshotStorageScope = 'app_sandbox' | 'custom_folder';

export interface AutoBackupConfig {
  enabled: boolean;
  intervalMinutes: AutoBackupIntervalMinutes;
  maxSnapshots: number;
  lastBackupAt: string | null;
  vaultFolder?: string;
  snapshotSubfolder: string;
  snapshotStorageScope?: RollingSnapshotStorageScope;
  customSnapshotDirectoryUri?: string;
  customSnapshotDirectoryLabel?: string;
}

export interface AutoBackupSnapshot {
  id: string;
  versionNumber: number;
  trigger: VersionHistoryTrigger;
  createdAt: string;
  reason: string;
  itemCount: number;
  transactionCount: number;
  totalCostBasis: number;
  byteSize: number;
  isEncrypted: boolean;
  jsonPayload: string;
  stateFingerprint: string;
  androidSnapshotPath?: string;
}

const AUTO_BACKUP_CONFIG_KEY = 're_auto_backup_config_v1';
const AUTO_BACKUP_RING_KEY = 're_rolling_auto_backups_v1';
export const MAX_RING_SNAPSHOTS = 25;
export const DEFAULT_ANDROID_SNAPSHOT_SUBFOLDER = 'QVaultSnapshots';

export function sanitizeVaultFolderPath(raw?: string | null): string {
  const cleaned = String(raw ?? '')
    .trim()
    .replace(/\\/g, '/')
    .replace(/^\/+|\/+$/g, '')
    .replace(/^(?:storage\/emulated\/0\/)?(?:downloads?)(?:\/+|$)/i, '');
  if (!cleaned) return '';
  const segments = cleaned
    .split('/')
    .map((seg) => seg.trim().replace(/[^a-zA-Z0-9._-]/g, '_'))
    .filter((seg) => seg.length > 0 && seg !== '.' && seg !== '..');
  return segments.join('/');
}

export function sanitizeSnapshotSubfolderName(raw?: string | null): string {
  const cleaned = String(raw ?? '')
    .trim()
    .replace(/^[\\/]+|[\\/]+$/g, '')
    .replace(/[^a-zA-Z0-9._-]/g, '_');
  return cleaned || DEFAULT_ANDROID_SNAPSHOT_SUBFOLDER;
}

/**
 * Extracts a relative subfolder under `Downloads/` from a bound URI or decoded path
 * (e.g., `content://...primary%3ADownload%2FMyVault%2Ffile.qvault.json` -> `"MyVault"`).
 * Strips any trailing `QVaultSnapshots` segment so snapshots never nest recursively.
 */
export function extractVaultFolderFromUriOrPath(
  rawUriOrPath?: string | null
): string | null {
  const raw = String(rawUriOrPath || '').trim();
  if (!raw) return null;
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    decoded = raw;
  }
  decoded = decoded.replace(/\\/g, '/').trim();
  if (!decoded.includes('/')) {
    return null;
  }

  let relAfterDownloads = '';
  const primaryMatch = decoded.match(/primary:(?:downloads?\/)?(.+)$/i);
  if (primaryMatch && primaryMatch[1]) {
    relAfterDownloads = primaryMatch[1];
  } else {
    const dlMatch = decoded.match(/(?:^|\/)downloads?\/(.+)$/i);
    if (dlMatch && dlMatch[1]) {
      relAfterDownloads = dlMatch[1];
    } else if (!decoded.startsWith('content://') && !decoded.startsWith('file://')) {
      relAfterDownloads = decoded;
    } else {
      return null;
    }
  }

  const parts = relAfterDownloads
    .split('/')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return '';

  const lastPart = parts[parts.length - 1];
  if (/\.(?:json|qvault|rhvault|txt)$/i.test(lastPart)) {
    parts.pop();
  }
  if (parts.length > 0) {
    const currentSnapName = sanitizeSnapshotSubfolderName(
      memoryAutoBackupConfig?.snapshotSubfolder || DEFAULT_ANDROID_SNAPSHOT_SUBFOLDER
    ).toLowerCase();
    const tail = parts[parts.length - 1].toLowerCase();
    if (
      tail === currentSnapName ||
      tail === DEFAULT_ANDROID_SNAPSHOT_SUBFOLDER.toLowerCase()
    ) {
      parts.pop();
    }
  }
  return sanitizeVaultFolderPath(parts.join('/'));
}

export function getEffectiveAndroidVaultRelativePath(
  canonicalFilename?: string | null,
  cfgOverride?: AutoBackupConfig
): string {
  const cfg = cfgOverride || loadAutoBackupConfig();
  const cleanBase = stripDuplicateVaultFilenameSuffix(
    canonicalFilename ||
      getLiveLocalSyncFilename() ||
      CANONICAL_ACTIVE_VAULT_FILENAME
  );
  const folder = sanitizeVaultFolderPath(cfg.vaultFolder);
  return folder ? `${folder}/${cleanBase}` : cleanBase;
}

export function getEffectiveSnapshotSubfolderPath(
  cfgOverride?: AutoBackupConfig
): string {
  const cfg = cfgOverride || loadAutoBackupConfig();
  const folder = sanitizeVaultFolderPath(cfg.vaultFolder);
  const snapSubfolder = sanitizeSnapshotSubfolderName(cfg.snapshotSubfolder);
  return folder ? `${folder}/${snapSubfolder}` : snapSubfolder;
}

let memoryAutoBackupConfig: AutoBackupConfig = {
  enabled: true,
  intervalMinutes: 15,
  maxSnapshots: MAX_RING_SNAPSHOTS,
  lastBackupAt: null,
  vaultFolder: '',
  snapshotSubfolder: DEFAULT_ANDROID_SNAPSHOT_SUBFOLDER,
  snapshotStorageScope: 'app_sandbox',
  customSnapshotDirectoryUri: '',
  customSnapshotDirectoryLabel: '',
};
let customSnapshotDirectoryHandle: any | null = null;
let memoryAutoBackupRing: AutoBackupSnapshot[] = [];
let memoryVersionSeq = 0;

function computeStateFingerprint(state: ApothecaryState): string {
  const prodSummary = (state.products || [])
    .map(
      (p) =>
        `${p.id}:${p.name}:${p.stock}:${p.totalPurchaseCost || 0}:${p.sellingPrice || 0}:${p.isArchived ? 1 : 0}`
    )
    .join('|');
  const txSummary = (state.transactions || [])
    .map(
      (t) =>
        `${t.id}:${t.productId}:${t.totalPrice}:${t.amountPaid || 0}:${t.paymentStatus || 'paid'}`
    )
    .join('|');
  const custSummary = (state.customers || [])
    .map((c) => `${c.id}:${c.name}:${c.tier || ''}`)
    .join('|');
  const logSummary = (state.logs || [])
    .map((l) => `${l.id}:${l.productId}:${l.amount}`)
    .join('|');
  return `v${state.version}_p${state.products.length}_l${state.logs.length}_c${state.customers.length}_t${state.transactions.length}_${prodSummary}_${txSummary}_${custSummary}_${logSummary}`;
}

function allocateNextVersionNumber(existing: AutoBackupSnapshot[]): number {
  const highestExisting = existing.reduce(
    (maxV, s) => Math.max(maxV, Number(s.versionNumber) || 0),
    0
  );
  let storedSeq = memoryVersionSeq;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = Number(window.localStorage.getItem(VAULT_VERSION_SEQ_KEY));
      if (Number.isFinite(raw) && raw > storedSeq) {
        storedSeq = raw;
      }
    } catch {
      // ignore
    }
  }
  const nextVersion = Math.max(highestExisting, storedSeq) + 1;
  memoryVersionSeq = nextVersion;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(VAULT_VERSION_SEQ_KEY, String(nextVersion));
    } catch {
      // ignore
    }
  }
  return nextVersion;
}

export function loadAutoBackupConfig(): AutoBackupConfig {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(AUTO_BACKUP_CONFIG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const interval: AutoBackupIntervalMinutes =
          parsed.intervalMinutes === 5 ||
          parsed.intervalMinutes === 15 ||
          parsed.intervalMinutes === 30 ||
          parsed.intervalMinutes === 60
            ? parsed.intervalMinutes
            : 15;
        return {
          enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : true,
          intervalMinutes: interval,
          maxSnapshots: MAX_RING_SNAPSHOTS,
          lastBackupAt:
            typeof parsed.lastBackupAt === 'string' ? parsed.lastBackupAt : null,
          vaultFolder: sanitizeVaultFolderPath(parsed.vaultFolder),
          snapshotSubfolder: sanitizeSnapshotSubfolderName(
            parsed.snapshotSubfolder
          ),
          snapshotStorageScope:
            parsed.snapshotStorageScope === 'custom_folder'
              ? 'custom_folder'
              : 'app_sandbox',
          customSnapshotDirectoryUri:
            typeof parsed.customSnapshotDirectoryUri === 'string'
              ? parsed.customSnapshotDirectoryUri
              : '',
          customSnapshotDirectoryLabel:
            typeof parsed.customSnapshotDirectoryLabel === 'string'
              ? parsed.customSnapshotDirectoryLabel
              : '',
        };
      }
    } catch {
      // ignore
    }
  }
  return { ...memoryAutoBackupConfig };
}

export function saveAutoBackupConfig(
  partial: Partial<AutoBackupConfig>
): AutoBackupConfig {
  const current = loadAutoBackupConfig();
  const nextScope: RollingSnapshotStorageScope =
    partial.snapshotStorageScope !== undefined
      ? partial.snapshotStorageScope
      : current.snapshotStorageScope || 'app_sandbox';
  const next: AutoBackupConfig = {
    ...current,
    ...partial,
    maxSnapshots: MAX_RING_SNAPSHOTS,
    vaultFolder: sanitizeVaultFolderPath(
      partial.vaultFolder !== undefined
        ? partial.vaultFolder
        : current.vaultFolder
    ),
    snapshotSubfolder: sanitizeSnapshotSubfolderName(
      partial.snapshotSubfolder !== undefined
        ? partial.snapshotSubfolder
        : current.snapshotSubfolder
    ),
    snapshotStorageScope: nextScope,
    customSnapshotDirectoryUri:
      partial.customSnapshotDirectoryUri !== undefined
        ? partial.customSnapshotDirectoryUri
        : current.customSnapshotDirectoryUri || '',
    customSnapshotDirectoryLabel:
      partial.customSnapshotDirectoryLabel !== undefined
        ? partial.customSnapshotDirectoryLabel
        : current.customSnapshotDirectoryLabel || '',
  };
  memoryAutoBackupConfig = next;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(AUTO_BACKUP_CONFIG_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('re-auto-backup-updated'));
  }
  return next;
}

/**
 * Opens the native OS directory picker (`window.showDirectoryPicker` on Desktop/Web or
 * `ActivityResultContracts.OpenDocumentTree` / `VaultBridge.pickSnapshotDirectoryTree` on Android)
 * so Rolling Snapshots stay in the app-owned sandbox until the user explicitly chooses a custom folder.
 */
export async function pickCustomRollingSnapshotDirectory(
  state?: ApothecaryState,
  explicitPassword?: string
): Promise<{
  ok: boolean;
  cancelled?: boolean;
  storageScope: RollingSnapshotStorageScope;
  directoryLabel: string;
  directoryUri: string;
  error?: string;
}> {
  const w = typeof window !== 'undefined' ? (window as any) : null;
  markFileSystemDialogActive();
  try {
    // 1. Native Android SAF OpenDocumentTree Bridge
    const androidBridge =
      w?.VaultBridge ||
      w?.AndroidNativeApp ||
      w?.RescriptingAndroidBridge ||
      getAndroidVaultBridge();
    if (
      androidBridge &&
      typeof androidBridge.pickSnapshotDirectoryTree === 'function'
    ) {
      const rawRes = await Promise.resolve(
        androidBridge.pickSnapshotDirectoryTree()
      );
      const parsed =
        typeof rawRes === 'string' && rawRes.trim().startsWith('{')
          ? JSON.parse(rawRes)
          : rawRes;
      if (!parsed || parsed.cancelled) {
        return {
          ok: false,
          cancelled: true,
          storageScope: loadAutoBackupConfig().snapshotStorageScope || 'app_sandbox',
          directoryLabel:
            loadAutoBackupConfig().customSnapshotDirectoryLabel ||
            'App-Owned Sandbox',
          directoryUri: loadAutoBackupConfig().customSnapshotDirectoryUri || '',
        };
      }
      const treeUri = String(parsed.treeUri || parsed.uri || '').trim();
      const folderLabel =
        String(parsed.displayName || parsed.name || '').trim() ||
        extractVaultFolderFromUriOrPath(treeUri) ||
        'Custom SAF Snapshot Folder';
      const nextCfg = saveAutoBackupConfig({
        snapshotStorageScope: 'custom_folder',
        customSnapshotDirectoryUri: treeUri,
        customSnapshotDirectoryLabel: folderLabel,
        ...(parsed.relativeFolder
          ? { vaultFolder: sanitizeVaultFolderPath(parsed.relativeFolder) }
          : {}),
      });
      if (state) {
        await createRollingAutoBackup(
          state,
          `Custom Snapshot Folder Bound (${folderLabel})`,
          true,
          'manual_save',
          explicitPassword,
          true
        ).catch(() => {});
      }
      return {
        ok: true,
        storageScope: nextCfg.snapshotStorageScope || 'custom_folder',
        directoryLabel: folderLabel,
        directoryUri: treeUri,
      };
    }

    // 2. Desktop / Chromium Native Directory Picker (window.showDirectoryPicker)
    if (w && typeof w.showDirectoryPicker === 'function') {
      const dirHandle = await w.showDirectoryPicker({
        id: 'qvault_rolling_snapshots_dir',
        mode: 'readwrite',
      });
      if (!dirHandle) {
        return {
          ok: false,
          cancelled: true,
          storageScope: loadAutoBackupConfig().snapshotStorageScope || 'app_sandbox',
          directoryLabel:
            loadAutoBackupConfig().customSnapshotDirectoryLabel ||
            'App-Owned Sandbox',
          directoryUri: loadAutoBackupConfig().customSnapshotDirectoryUri || '',
        };
      }
      customSnapshotDirectoryHandle = dirHandle;
      const folderName = String(dirHandle.name || 'Custom Snapshot Folder').trim();
      const nextCfg = saveAutoBackupConfig({
        snapshotStorageScope: 'custom_folder',
        customSnapshotDirectoryUri: `fsaa-dir://${folderName}`,
        customSnapshotDirectoryLabel: folderName,
      });
      if (state) {
        await createRollingAutoBackup(
          state,
          `Custom Snapshot Folder Bound (${folderName})`,
          true,
          'manual_save',
          explicitPassword,
          true
        ).catch(() => {});
      }
      return {
        ok: true,
        storageScope: nextCfg.snapshotStorageScope || 'custom_folder',
        directoryLabel: folderName,
        directoryUri: nextCfg.customSnapshotDirectoryUri || '',
      };
    }

    // 3. Android APK / Mobile Downloads Subfolder Fallback when SAF tree picker is not exposed
    if (isRunningInAndroidApk() || hasNativeAndroidSafBridge()) {
      const existingCfg = loadAutoBackupConfig();
      const defaultSubfolder = sanitizeVaultFolderPath(
        existingCfg.customSnapshotDirectoryLabel ||
          existingCfg.vaultFolder ||
          existingCfg.snapshotSubfolder ||
          'QVaultSnapshots'
      ) || 'QVaultSnapshots';
      return await bindAndroidDownloadsSnapshotSubfolder(
        defaultSubfolder,
        state,
        explicitPassword
      );
    }

    return {
      ok: false,
      storageScope: loadAutoBackupConfig().snapshotStorageScope || 'app_sandbox',
      directoryLabel:
        loadAutoBackupConfig().customSnapshotDirectoryLabel ||
        'App-Owned Sandbox',
      directoryUri: loadAutoBackupConfig().customSnapshotDirectoryUri || '',
      error:
        'Native directory picker is unavailable in this browser environment; Rolling Snapshots remain safely inside the App-Owned Sandbox.',
    };
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      return {
        ok: false,
        cancelled: true,
        storageScope: loadAutoBackupConfig().snapshotStorageScope || 'app_sandbox',
        directoryLabel:
          loadAutoBackupConfig().customSnapshotDirectoryLabel ||
          'App-Owned Sandbox',
        directoryUri: loadAutoBackupConfig().customSnapshotDirectoryUri || '',
      };
    }
    return {
      ok: false,
      storageScope: loadAutoBackupConfig().snapshotStorageScope || 'app_sandbox',
      directoryLabel:
        loadAutoBackupConfig().customSnapshotDirectoryLabel ||
        'App-Owned Sandbox',
      directoryUri: loadAutoBackupConfig().customSnapshotDirectoryUri || '',
      error: err?.message || String(err),
    };
  } finally {
    clearFileSystemDialogActive();
  }
}

export function isAndroidCustomSnapshotFolderConfigured(
  cfgOverride?: AutoBackupConfig
): boolean {
  const cfg = cfgOverride || loadAutoBackupConfig();
  if (cfg.enabled === false) return false;
  return (
    cfg.snapshotStorageScope === 'custom_folder' &&
    Boolean(String(cfg.customSnapshotDirectoryUri || '').trim())
  );
}

export function resetRollingSnapshotDirectoryToSandbox(): AutoBackupConfig {
  customSnapshotDirectoryHandle = null;
  return saveAutoBackupConfig({
    snapshotStorageScope: 'app_sandbox',
    customSnapshotDirectoryUri: '',
    customSnapshotDirectoryLabel: '',
    vaultFolder: '',
  });
}

/**
 * Updates the configured target Vault Folder and Snapshot Subfolder in Settings and immediately
 * writes the active `.qvault.json` vault file (and a rolling snapshot only when a custom snapshot folder is active).
 */
export async function relocateActiveVaultFolderAndSaveNow(
  newVaultFolder: string,
  newSnapshotSubfolder: string | undefined,
  state: ApothecaryState,
  explicitPassword?: string
): Promise<{
  success: boolean;
  config: AutoBackupConfig;
  activeSavedPath: string;
  snapshotSavedPath: string;
  error?: string;
}> {
  const cleanCustomFolder = sanitizeVaultFolderPath(newVaultFolder);
  const nextCfg = saveAutoBackupConfig({
    vaultFolder: cleanCustomFolder,
    ...(cleanCustomFolder
      ? {
          snapshotStorageScope: 'custom_folder',
          customSnapshotDirectoryUri:
            loadAutoBackupConfig().customSnapshotDirectoryUri ||
            `custom-folder://${cleanCustomFolder}`,
          customSnapshotDirectoryLabel: cleanCustomFolder,
        }
      : {
          snapshotStorageScope: 'app_sandbox',
          customSnapshotDirectoryUri: '',
          customSnapshotDirectoryLabel: '',
        }),
    ...(newSnapshotSubfolder !== undefined
      ? { snapshotSubfolder: newSnapshotSubfolder }
      : {}),
  });

  const targetFilename = stripDuplicateVaultFilenameSuffix(
    getLiveLocalSyncFilename() || CANONICAL_ACTIVE_VAULT_FILENAME
  );
  const effectiveRelPath = getEffectiveAndroidVaultRelativePath(
    targetFilename,
    nextCfg
  );
  const effectiveSnapFolder = getEffectiveSnapshotSubfolderPath(nextCfg);

  if (hasNativeAndroidSafBridge() || isRunningInAndroidApk()) {
    bindAndroidSafDocumentUri(targetFilename, `Download/${effectiveRelPath}`);
  }

  const effectivePw =
    explicitPassword || getUnlockedVaultSession()?.password || undefined;

  const syncRes = await syncVaultToLocalFile(state, {
    explicitPassword: effectivePw,
    preferredFilename: targetFilename,
    downloadCopy: false,
    promptForHandleIfMissing: false,
    trigger: 'manual_save',
    reason: `Relocated Vault Folder (Downloads/${effectiveRelPath})`,
  });

  let snapshotSavedPath = isAndroidCustomSnapshotFolderConfigured(nextCfg)
    ? `Downloads/${effectiveSnapFolder}/`
    : 'Off (Auto-Save Only)';
  if (
    !(hasNativeAndroidSafBridge() || isRunningInAndroidApk()) ||
    isAndroidCustomSnapshotFolderConfigured(nextCfg)
  ) {
    try {
      const snap = await createRollingAutoBackup(
        state,
        `Vault Folder Set (${effectiveSnapFolder})`,
        true,
        'manual_save',
        effectivePw,
        true
      );
      if (snap?.androidSnapshotPath) {
        snapshotSavedPath = snap.androidSnapshotPath;
      }
    } catch (err: any) {
      logFileSyncDiag(
        'WARN',
        'AndroidSAF',
        `Snapshot write during folder relocation failed: ${
          err?.message || String(err)
        }`
      );
    }
  }

  return {
    success: syncRes.success,
    config: nextCfg,
    activeSavedPath: syncRes.savedPath || `Downloads/${effectiveRelPath}`,
    snapshotSavedPath,
    error: syncRes.error,
  };
}

function normalizeSnapshotList(rawList: any[]): AutoBackupSnapshot[] {
  const filtered = rawList.filter(
    (s) =>
      s &&
      typeof s.jsonPayload === 'string' &&
      Boolean(isQuantumEncryptedEnvelope(s.jsonPayload))
  );
  const total = filtered.length;
  return filtered.map((s, idx) => ({
    id: String(s.id || `snap_${idx}`),
    versionNumber:
      typeof s.versionNumber === 'number' && s.versionNumber > 0
        ? s.versionNumber
        : Math.max(1, total - idx),
    trigger:
      s.trigger === 'autosave' ||
      s.trigger === 'manual_save' ||
      s.trigger === 'interval' ||
      s.trigger === 'pre_import' ||
      s.trigger === 'pre_restore'
        ? s.trigger
        : 'interval',
    createdAt: String(s.createdAt || new Date().toISOString()),
    reason: String(s.reason || 'Encrypted Vault Revision'),
    itemCount: Number(s.itemCount) || 0,
    transactionCount: Number(s.transactionCount) || 0,
    totalCostBasis: Number(s.totalCostBasis) || 0,
    byteSize:
      typeof s.byteSize === 'number' && s.byteSize > 0
        ? s.byteSize
        : String(s.jsonPayload || '').length,
    isEncrypted: true,
    jsonPayload: s.jsonPayload,
    stateFingerprint: String(s.stateFingerprint || ''),
    androidSnapshotPath:
      typeof s.androidSnapshotPath === 'string'
        ? s.androidSnapshotPath
        : undefined,
  }));
}

export function loadRollingAutoBackups(): AutoBackupSnapshot[] {
  if (
    memoryAutoBackupRing.length === 0 &&
    typeof window !== 'undefined' &&
    window.localStorage
  ) {
    try {
      const raw = window.localStorage.getItem(AUTO_BACKUP_RING_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          memoryAutoBackupRing = normalizeSnapshotList(parsed).slice(
            0,
            MAX_RING_SNAPSHOTS
          );
        }
      }
    } catch {
      // ignore
    }
  }
  return normalizeSnapshotList(memoryAutoBackupRing).slice(0, MAX_RING_SNAPSHOTS);
}

function persistRollingAutoBackups(snapshots: AutoBackupSnapshot[]): void {
  const verifiedOnly = normalizeSnapshotList(snapshots).slice(
    0,
    MAX_RING_SNAPSHOTS
  );
  memoryAutoBackupRing = verifiedOnly;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const metadataStrippedForStorage: AutoBackupSnapshot[] = verifiedOnly.map(
        (snap) => ({
          id: snap.id,
          versionNumber: snap.versionNumber,
          trigger: snap.trigger,
          createdAt: snap.createdAt,
          reason: 'Encrypted Vault Revision',
          itemCount: 0,
          transactionCount: 0,
          totalCostBasis: 0,
          byteSize: snap.byteSize,
          isEncrypted: true,
          jsonPayload: snap.jsonPayload,
          stateFingerprint: snap.stateFingerprint,
        })
      );
      window.localStorage.setItem(
        AUTO_BACKUP_RING_KEY,
        JSON.stringify(metadataStrippedForStorage)
      );
    } catch {
      // ignore quota errors
    }
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('re-auto-backup-updated'));
  }
}

export function clearAllRollingAutoBackups(): void {
  memoryVersionSeq = 0;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(VAULT_VERSION_SEQ_KEY);
      window.localStorage.removeItem(AUTO_BACKUP_RING_KEY);
    } catch {
      // ignore
    }
  }
  persistRollingAutoBackups([]);
}

function writeAndroidRollingSnapshotToDownloadsSubfolder(
  snapshot: AutoBackupSnapshot,
  activeFilename?: string
): string | undefined {
  if (typeof window === 'undefined') return undefined;
  const bridge =
    (window as any).AndroidNativeApp ||
    (window as any).RescriptingAndroidBridge ||
    getAndroidVaultBridge();
  if (
    !bridge ||
    (typeof bridge.saveFileToDownloads !== 'function' &&
      typeof bridge.saveBase64FileToDownloads !== 'function' &&
      typeof bridge.writeSnapshotToCustomTree !== 'function')
  ) {
    return undefined;
  }

  try {
    const cfg = loadAutoBackupConfig();
    if (!isAndroidCustomSnapshotFolderConfigured(cfg)) {
      return undefined;
    }

    const baseName = stripDuplicateVaultFilenameSuffix(
      activeFilename ||
        getLiveLocalSyncFilename() ||
        CANONICAL_ACTIVE_VAULT_FILENAME
    );
    const stem = baseName
      .replace(/\.(?:qvault|rhvault)\.json$/i, '')
      .replace(/\.(?:qvault|rhvault|json)$/i, '')
      .replace(/[^a-zA-Z0-9._-]/g, '_');
    const compactStamp = snapshot.createdAt
      .replace(/[-:]/g, '')
      .replace(/\.\d+Z$/, 'Z')
      .replace('T', '-');
    const slotNum = ((Math.max(1, snapshot.versionNumber) - 1) % MAX_RING_SNAPSHOTS) + 1;
    const slotTag = String(slotNum).padStart(2, '0');
    const slotFilename = `${stem}_slot${slotTag}.qvault.json`;

    if (typeof bridge.writeSnapshotToCustomTree === 'function') {
      const treeRes = bridge.writeSnapshotToCustomTree(
        cfg.customSnapshotDirectoryUri,
        slotFilename,
        snapshot.jsonPayload
      );
      if (treeRes && !String(treeRes).startsWith('ERROR:')) {
        return String(treeRes);
      }
    }

    const customFolderSegment = sanitizeVaultFolderPath(
      cfg.vaultFolder ||
        cfg.customSnapshotDirectoryLabel ||
        cfg.snapshotSubfolder
    );
    const effectiveSubfolder =
      customFolderSegment || getEffectiveSnapshotSubfolderPath(cfg);
    const relSnapshotPath = `${effectiveSubfolder}/${slotFilename}`;

    if (typeof bridge.saveFileToDownloads === 'function') {
      const res = bridge.saveFileToDownloads(
        relSnapshotPath,
        snapshot.jsonPayload,
        'application/json'
      );
      if (res && !String(res).startsWith('ERROR:')) {
        const saved = String(res).replace(/^Saved to Downloads:\s*/i, 'Download/');
        logFileSyncDiag(
          'INFO',
          'AndroidSAF',
          `Wrote rolling snapshot [slot ${slotTag}/${MAX_RING_SNAPSHOTS} · v${snapshot.versionNumber}] => "${saved}" (${compactStamp})`
        );
        return saved;
      }
      if (res && String(res).startsWith('ERROR:')) {
        logFileSyncDiag(
          'WARN',
          'AndroidSAF',
          `Rolling snapshot saveFileToDownloads("${relSnapshotPath}") returned "${String(res)}"`
        );
      }
    }

    if (typeof bridge.saveBase64FileToDownloads === 'function') {
      const b64Payload = btoa(
        unescape(encodeURIComponent(snapshot.jsonPayload))
      );
      const b64Res = bridge.saveBase64FileToDownloads(
        relSnapshotPath,
        b64Payload,
        'application/json'
      );
      if (b64Res && !String(b64Res).startsWith('ERROR:')) {
        const saved = String(b64Res).replace(
          /^Saved to Downloads:\s*/i,
          'Download/'
        );
        logFileSyncDiag(
          'INFO',
          'AndroidSAF',
          `Wrote rolling snapshot via base64 [slot ${slotTag}/${MAX_RING_SNAPSHOTS} · v${snapshot.versionNumber}] => "${saved}" (${compactStamp})`
        );
        return saved;
      }
      if (b64Res && String(b64Res).startsWith('ERROR:')) {
        logFileSyncDiag(
          'ERROR',
          'AndroidSAF',
          `Rolling snapshot saveBase64FileToDownloads("${relSnapshotPath}") returned "${String(b64Res)}"`
        );
      }
    }
  } catch (err: any) {
    logFileSyncDiag(
      'WARN',
      'AndroidSAF',
      `Failed writing rolling snapshot to custom folder: ${
        err?.message || String(err)
      }`
    );
  }
  return undefined;
}

export async function createRollingAutoBackup(
  state: ApothecaryState,
  reason = '15m Interval Auto-Backup',
  forceDuplicate = false,
  trigger?: VersionHistoryTrigger,
  explicitPassword?: string,
  skipLiveWriteHook = false,
  precomputedSerialized?: { jsonString: string; filename: string }
): Promise<AutoBackupSnapshot> {
  const existing = loadRollingAutoBackups();
  const fingerprint = computeStateFingerprint(state);

  // Deduplicate identical consecutive states unless explicitly forced (e.g., manual snapshot or pre-restore)
  if (
    !forceDuplicate &&
    existing.length > 0 &&
    existing[0].stateFingerprint === fingerprint
  ) {
    saveAutoBackupConfig({ lastBackupAt: new Date().toISOString() });
    if (
      hasNativeAndroidSafBridge() &&
      isAndroidCustomSnapshotFolderConfigured() &&
      !existing[0].androidSnapshotPath
    ) {
      const fallbackPath = writeAndroidRollingSnapshotToDownloadsSubfolder(
        existing[0],
        precomputedSerialized?.filename
      );
      if (fallbackPath) {
        existing[0].androidSnapshotPath = fallbackPath;
        persistRollingAutoBackups(existing);
      }
    }
    return existing[0];
  }

  const serialized = precomputedSerialized
    ? precomputedSerialized
    : await serializeVaultForFileSync(state, explicitPassword, false);
  assertEncryptedVaultPayload(serialized.jsonString);

  const totalCostBasis = state.products.reduce(
    (sum, p) =>
      sum +
      (Number(p.totalPurchaseCost) ||
        Number(p.purchasePrice || 0) * Number(p.stock || 0)),
    0
  );
  const nowIso = new Date().toISOString();
  const resolvedTrigger: VersionHistoryTrigger =
    trigger ||
    (reason.toLowerCase().includes('interval')
      ? 'interval'
      : reason.toLowerCase().includes('restore')
      ? 'pre_restore'
      : reason.toLowerCase().includes('import')
      ? 'pre_import'
      : reason.toLowerCase().includes('auto')
      ? 'autosave'
      : 'manual_save');
  const nextVersionNumber = allocateNextVersionNumber(existing);

  const snapshot: AutoBackupSnapshot = {
    id: `snap_v${nextVersionNumber}_${Date.now()}_${Math.random()
      .toString(36)
      .slice(2, 6)}`,
    versionNumber: nextVersionNumber,
    trigger: resolvedTrigger,
    createdAt: nowIso,
    reason,
    itemCount: state.products.length,
    transactionCount: (state.transactions || []).length,
    totalCostBasis: parseFloat(totalCostBasis.toFixed(2)),
    byteSize: serialized.jsonString.length,
    isEncrypted: true,
    jsonPayload: serialized.jsonString,
    stateFingerprint: fingerprint,
  };

  const androidPath = writeAndroidRollingSnapshotToDownloadsSubfolder(
    snapshot,
    serialized.filename
  );
  if (androidPath) {
    snapshot.androidSnapshotPath = androidPath;
  } else if (
    customSnapshotDirectoryHandle &&
    typeof customSnapshotDirectoryHandle.getFileHandle === 'function'
  ) {
    try {
      const slotNum =
        ((Math.max(1, snapshot.versionNumber) - 1) % MAX_RING_SNAPSHOTS) + 1;
      const slotTag = String(slotNum).padStart(2, '0');
      const stem = stripDuplicateVaultFilenameSuffix(
        serialized.filename || CANONICAL_ACTIVE_VAULT_FILENAME
      )
        .replace(/\.(?:qvault|rhvault)\.json$/i, '')
        .replace(/\.(?:qvault|rhvault|json)$/i, '')
        .replace(/[^a-zA-Z0-9._-]/g, '_');
      const snapFileName = `${stem}_slot${slotTag}.qvault.json`;
      const fh = await customSnapshotDirectoryHandle.getFileHandle(
        snapFileName,
        { create: true }
      );
      const writable = await fh.createWritable();
      const encBytes = new TextEncoder().encode(snapshot.jsonPayload);
      try {
        await writable.write(encBytes);
        await writable.close();
        snapshot.androidSnapshotPath = `${
          customSnapshotDirectoryHandle.name || 'CustomFolder'
        }/${snapFileName}`;
      } finally {
        encBytes.fill(0);
      }
    } catch {
      // Keep app-owned sandbox copy if custom directory handle write fails
    }
  }

  const nextList = [snapshot, ...existing].slice(0, MAX_RING_SNAPSHOTS);
  persistRollingAutoBackups(nextList);
  saveAutoBackupConfig({ lastBackupAt: nowIso });

  // Also overwrite active vault file in place if not already called from writeLiveLocalSyncFileIfLinked
  if (!skipLiveWriteHook) {
    await writeLiveLocalSyncFileIfLinked(state, explicitPassword).catch(
      () => {}
    );
  }

  return snapshot;
}

export async function restoreRollingAutoBackup(
  snapshotId: string,
  password?: string
): Promise<{
  success: boolean;
  state?: ApothecaryState;
  versionNumber?: number;
  needsPassword?: boolean;
  error?: string;
}> {
  const snapshots = loadRollingAutoBackups();
  const target = snapshots.find((s) => s.id === snapshotId);
  if (!target) {
    return {
      success: false,
      error: 'Revision not found in encrypted version history.',
    };
  }
  const effectivePw = password || getUnlockedVaultSession()?.password;
  const res = await parseVaultSyncFileContent(target.jsonPayload, effectivePw);
  if (res.success && res.state) {
    return {
      success: true,
      state: res.state,
      versionNumber: target.versionNumber,
    };
  }
  return {
    success: false,
    needsPassword: res.needsPassword,
    error: res.error || 'Could not restore encrypted revision.',
  };
}

/**
 * Recovers the freshest local ApothecaryState from the rolling snapshot ring when unlocking
 * the local device vault if the primary encrypted envelope was missing or interrupted on exit.
 */
export async function recoverFreshestLocalStateFromSnapshots(
  password?: string,
  fallbackState?: ApothecaryState
): Promise<ApothecaryState | null> {
  const snapshots = loadRollingAutoBackups();
  const effectivePw = password || getUnlockedVaultSession()?.password;
  for (const snap of snapshots) {
    try {
      const parsed = await parseVaultSyncFileContent(snap.jsonPayload, effectivePw);
      if (parsed.success && parsed.state && parsed.state.products.length > 0) {
        return parsed.state;
      }
    } catch {
      // try next snapshot
    }
  }
  if (fallbackState && fallbackState.products.length > 0) {
    return fallbackState;
  }
  return null;
}

export function deleteRollingAutoBackup(snapshotId: string): AutoBackupSnapshot[] {
  const next = loadRollingAutoBackups().filter((s) => s.id !== snapshotId);
  persistRollingAutoBackups(next);
  return next;
}

export function downloadRollingAutoBackup(snapshot: AutoBackupSnapshot): {
  success: boolean;
  filename: string;
  error?: string;
} {
  const stamp = snapshot.createdAt.replace(/[:.]/g, '-').slice(0, 16);
  const vTag = snapshot.versionNumber ? `v${snapshot.versionNumber}_` : '';
  const filename = `Re_Vault_${vTag}${stamp}.qvault.json`;
  try {
    assertEncryptedVaultPayload(snapshot.jsonPayload);
  } catch (err: any) {
    return {
      success: false,
      filename,
      error:
        err?.message ||
        'ZERO_PLAINTEXT_VIOLATION: Refusing to export unencrypted snapshot.',
    };
  }
  const res = downloadFileUniversal(
    filename,
    snapshot.jsonPayload,
    'application/json'
  );
  return { success: res.success, filename, error: res.error };
}

export {
  LEGACY_LLM_TEMPLATE_FILENAME,
  FULL_VAULT_PLAINTEXT_EXPORT_FILENAME,
  FULL_VAULT_LLM_TEXT_EXPORT_FILENAME,
  QVAULT_LLM_HANDOFF_SCHEMA_VERSION,
  generateZeroUserdataLegacyLlmTemplateJson,
  generateFullVaultPlainTextLlmJson,
  generateFullVaultPlainTextLlmLedger,
  isPlainTextVaultLlmLedger,
  parsePlainTextVaultLlmLedger,
  registerEphemeralStagingBufferScrubber,
  runAllEphemeralStagingBufferScrubbers,
};

/**
 * Strictly isolated Zero-Userdata Legacy Template Generator export utility.
 * - Takes ZERO arguments and never accesses any user vault state, storage, or session.
 * - Exports a static, plain-text dummy JSON schema (`Re_Legacy_LLM_Migration_Template.json`)
 *   containing LLM instructions, 3-tier taxonomy classifications, structural tags, and markdown
 *   formatting examples so external LLMs can convert raw inventory spreadsheets/menus into
 *   compatible JSON for quick imports without requiring a password.
 * - All actual user vault `.qvault.json` exports, saves, and backups remain 100% locked behind `assertEncryptedVaultPayload`.
 */
export function exportZeroUserdataLegacyLlmTemplate(): {
  success: boolean;
  filename: string;
  jsonString: string;
  error?: string;
} {
  const jsonString = generateZeroUserdataLegacyLlmTemplateJson();
  const res = downloadFileUniversal(
    LEGACY_LLM_TEMPLATE_FILENAME,
    jsonString,
    'application/json'
  );
  return {
    success: res.success,
    filename: LEGACY_LLM_TEMPLATE_FILENAME,
    jsonString,
    error: res.error,
  };
}

export interface FullVaultPlainTextExportResult {
  success: boolean;
  filename: string;
  jsonString?: string;
  decryptedState?: ApothecaryState;
  error?: string;
}

export interface LlmPlainTextLedgerExportResult {
  success: boolean;
  filename: string;
  ledgerString?: string;
  decryptedState?: ApothecaryState;
  error?: string;
}

export interface PlaintextExportVerificationResult {
  valid: boolean;
  decryptedState?: ApothecaryState | null;
  error?: string;
}

export interface CsvPlainTextExportResult {
  success: boolean;
  filename: string;
  scope?: CsvExportScope;
  csvString?: string;
  decryptedState?: ApothecaryState;
  error?: string;
}

/**
 * Shared Cryptographic Master Password Re-Authentication Gate for ALL Plain-Text Exports
 * (Full Vault JSON Export, CSV Ledger Export, Stock Menu PDF/Print Export, and Plain-Text Diagnostic Dumps).
 *
 * SECURITY BOUNDARY:
 * 1. Rejects empty inputs, locked/sealed sessions (`VAULT_SEALED_EXPORT_DENIED`), and 4-digit Quick PINs (`MASTER_PASSWORD_REQUIRED`).
 * 2. Verifies the supplied Master Password against:
 *    - Configured PBKDF2-SHA512 password verifier (`securityConfig`),
 *    - Active local ML-KEM-1024 + AES-256-GCM `.qvault.json` envelope (`localEnvelope`), OR
 *    - Active unlocked/bound file encryption session password (`activeFileEncryptionContext`, `session`, or active lease).
 */
export async function verifyMasterPasswordForPlaintextExport(
  masterPasswordInput: string | Uint8Array
): Promise<PlaintextExportVerificationResult> {
  const rawPassword =
    masterPasswordInput instanceof Uint8Array
      ? new TextDecoder('utf-8').decode(masterPasswordInput)
      : String(masterPasswordInput || '');
  const cleanPassword = rawPassword.trim();
  if (!cleanPassword) {
    return {
      valid: false,
      error:
        'AUTH_REQUIRED: Please enter your Vault Master Password to authorize plain-text export.',
    };
  }

  if (/^\d{4,16}$/.test(cleanPassword) && cleanPassword.length < 8) {
    return {
      valid: false,
      error:
        'MASTER_PASSWORD_REQUIRED: A Quick PIN cannot authorize plain-text vault exports. Enter your full Vault Master Password.',
    };
  }

  const securityConfig = loadVaultSecurityConfig();
  const localEnvelope = loadLocalEncryptedVaultEnvelope();
  const session = getUnlockedVaultSession();
  const leasePassword = await recoverSessionPasswordFromActiveLease().catch(
    () => null
  );

  const hasUnlockedSessionContext = Boolean(
    (session && session.password) ||
      activeFileEncryptionContext?.password ||
      leasePassword ||
      localEnvelope ||
      (securityConfig.isConfigured && securityConfig.passwordVerificationHash)
  );
  if (!hasUnlockedSessionContext) {
    return {
      valid: false,
      error:
        'VAULT_SEALED_EXPORT_DENIED: Vault is sealed or locked. Unlock the vault before exporting plain-text data.',
    };
  }

  let verifiedByVerifier = false;
  let verifiedByEnvelopeDecryption = false;
  let decryptedEnvelopeState: ApothecaryState | null = null;

  // 1. If a PBKDF2-SHA512 password verifier is configured, verify against it first
  if (
    securityConfig.isConfigured &&
    securityConfig.passwordVerificationHash &&
    securityConfig.passwordVerificationSalt
  ) {
    const matchesVerifier = await verifyPasswordAgainstConfig(
      cleanPassword,
      securityConfig
    );
    if (!matchesVerifier) {
      return {
        valid: false,
        error:
          'INVALID_MASTER_PASSWORD: Master Password verification failed. Plain-text export aborted.',
      };
    }
    verifiedByVerifier = true;
  }

  // 2. If an encrypted .qvault.json envelope exists on local disk, verify by decrypting it with the supplied Master Password
  if (localEnvelope && isQuantumEncryptedEnvelope(localEnvelope)) {
    try {
      const decryptedResult = await decryptVaultEnvelope(localEnvelope, {
        password: cleanPassword,
        skipAntiRollbackCheck: true,
      });
      decryptedEnvelopeState = decryptedResult.state;
      verifiedByEnvelopeDecryption = true;
    } catch {
      if (!verifiedByVerifier) {
        return {
          valid: false,
          error:
            'INVALID_MASTER_PASSWORD: Could not decrypt active vault envelope with the supplied Master Password.',
        };
      }
    }
  }

  // 3. Fallback check against active unlocked session or bound file encryption context password
  if (!verifiedByVerifier && !verifiedByEnvelopeDecryption) {
    const candidateSessionPw =
      (session && session.password ? session.password.trim() : '') ||
      (activeFileEncryptionContext?.password
        ? activeFileEncryptionContext.password.trim()
        : '') ||
      (leasePassword ? leasePassword.trim() : '');

    if (candidateSessionPw && candidateSessionPw === cleanPassword) {
      verifiedByVerifier = true;
    } else {
      return {
        valid: false,
        error:
          'INVALID_MASTER_PASSWORD: Master Password could not be verified against the active vault.',
      };
    }
  }

  return {
    valid: true,
    decryptedState: decryptedEnvelopeState,
  };
}

/**
 * Strictly authenticated 'Full Vault Plain-Text Export' utility.
 *
 * SECURITY BOUNDARY & RE-AUTHENTICATION GATE:
 * 1. Demands explicit Master Password re-authentication every time before executing.
 * 2. Rejects empty inputs, locked/sealed sessions, and 4-digit Quick PINs (Master Password only).
 * 3. Verifies the supplied Master Password via `verifyMasterPasswordForPlaintextExport`.
 * 4. Constructs the plaintext JSON payload in an isolated ephemeral buffer and scrubs it in `finally`.
 */
export async function verifyMasterPasswordAndExportFullVaultPlainText(
  state: ApothecaryState,
  masterPasswordInput: string,
  options?: { skipDownload?: boolean }
): Promise<FullVaultPlainTextExportResult> {
  const authRes = await verifyMasterPasswordForPlaintextExport(
    masterPasswordInput
  );
  if (!authRes.valid) {
    return {
      success: false,
      filename: FULL_VAULT_PLAINTEXT_EXPORT_FILENAME,
      error: authRes.error,
    };
  }

  const resolvedState: ApothecaryState =
    state && Array.isArray(state.products) && state.products.length > 0
      ? state
      : authRes.decryptedState || state;

  const jsonString = generateFullVaultPlainTextLlmJson(resolvedState);
  const ephemeralBuffer =
    typeof TextEncoder !== 'undefined'
      ? new TextEncoder().encode(jsonString)
      : null;

  try {
    if (options?.skipDownload) {
      return {
        success: true,
        filename: FULL_VAULT_PLAINTEXT_EXPORT_FILENAME,
        jsonString,
        decryptedState: resolvedState,
      };
    }

    const downloadRes = downloadFileUniversal(
      FULL_VAULT_PLAINTEXT_EXPORT_FILENAME,
      jsonString,
      'application/json'
    );

    return {
      success: downloadRes.success,
      filename: FULL_VAULT_PLAINTEXT_EXPORT_FILENAME,
      jsonString,
      decryptedState: resolvedState,
      error: downloadRes.error,
    };
  } finally {
    scrubEphemeralPlaintextExportBuffer(ephemeralBuffer);
  }
}

/**
 * Strictly authenticated 'Plain-Text LLM Handoff Ledger (.txt)' export utility.
 *
 * SECURITY BOUNDARY & RE-AUTHENTICATION GATE:
 * 1. Placed strictly in Settings and Vault Manager behind full Master Password re-authentication.
 * 2. Rejects empty inputs, locked/sealed sessions, and short Quick PINs (`verifyMasterPasswordForPlaintextExport`).
 * 3. Serializes the complete vault state into `QVAULT_LLM_HANDOFF_LEDGER_V1` with SHA-256 body checksum and
 *    deterministic zeroizes the ephemeral UTF-8 byte buffer immediately in `finally`.
 */
export async function verifyMasterPasswordAndExportLlmPlainTextLedger(
  state: ApothecaryState,
  masterPasswordInput: string,
  options?: { skipDownload?: boolean }
): Promise<LlmPlainTextLedgerExportResult> {
  const authRes = await verifyMasterPasswordForPlaintextExport(
    masterPasswordInput
  );
  if (!authRes.valid) {
    return {
      success: false,
      filename: FULL_VAULT_LLM_TEXT_EXPORT_FILENAME,
      error: authRes.error,
    };
  }

  const resolvedState: ApothecaryState =
    state && Array.isArray(state.products) && state.products.length > 0
      ? state
      : authRes.decryptedState || state;

  const ledgerString = generateFullVaultPlainTextLlmLedger(resolvedState);
  const ephemeralBuffer =
    typeof TextEncoder !== 'undefined'
      ? new TextEncoder().encode(ledgerString)
      : null;

  try {
    if (options?.skipDownload) {
      return {
        success: true,
        filename: FULL_VAULT_LLM_TEXT_EXPORT_FILENAME,
        ledgerString,
        decryptedState: resolvedState,
      };
    }

    const downloadRes = downloadFileUniversal(
      FULL_VAULT_LLM_TEXT_EXPORT_FILENAME,
      ledgerString,
      'text/plain;charset=utf-8;'
    );

    return {
      success: downloadRes.success,
      filename: FULL_VAULT_LLM_TEXT_EXPORT_FILENAME,
      ledgerString,
      decryptedState: resolvedState,
      error: downloadRes.error,
    };
  } finally {
    scrubEphemeralPlaintextExportBuffer(ephemeralBuffer);
  }
}

/**
 * Automatically encrypts a merged batch state into an authenticated ML-KEM-1024 + AES-256-GCM
 * `.qvault.json` archive before downloading, guaranteeing zero unencrypted merged JSON files
 * ever leave the Dual Batch Merger.
 */
export async function encryptAndExportMergedVaultArchive(
  mergedState: ApothecaryState,
  explicitPassword?: string,
  preferredFilename?: string,
  options?: { skipDownload?: boolean }
): Promise<{
  success: boolean;
  filename: string;
  encryptedPayload?: string;
  isolatedPriorArchiveCount?: number;
  strippedCreationOptionsCount?: number;
  error?: string;
}> {
  const dateStr = new Date().toISOString().slice(0, 10);
  const trimmedPref = preferredFilename?.trim() || '';
  const filename = trimmedPref
    ? trimmedPref.endsWith('.qvault.json') ||
      trimmedPref.endsWith('.rhvault.json') ||
      trimmedPref.endsWith('.json')
      ? trimmedPref
      : `${trimmedPref}.qvault.json`
    : `QVault_Merged_Batches_${dateStr}.json`;

  let effectivePw = (
    explicitPassword ||
    activeFileEncryptionContext?.password ||
    getUnlockedVaultSession()?.password ||
    ''
  ).trim();

  if (!effectivePw) {
    const recovered = await recoverSessionPasswordFromActiveLease().catch(
      () => null
    );
    if (recovered) effectivePw = recovered.trim();
  }

  if (!effectivePw) {
    return {
      success: false,
      filename,
      error:
        'MASTER_PASSWORD_REQUIRED: Unlock or set a Vault Master Password to encrypt the merged vault archive.',
    };
  }

  let ephemeralPlainStagingBytes: Uint8Array | null = null;
  let ephemeralCipherBytes: Uint8Array | null = null;
  try {
    // Pre-commit deterministic guardrail: isolate untagged archived lots, strip retired V5 fields,
    // and auto-tag $0.00 Comp Reserves before CNSA 2.0 v3 signing & encryption.
    const guarded = enforcePriorBatchArchiveIsolationGuard(mergedState, {
      isImportOrMerge: true,
    });
    if (typeof TextEncoder !== 'undefined') {
      ephemeralPlainStagingBytes = new TextEncoder().encode(
        JSON.stringify(guarded.state)
      );
    }

    const serialized = await serializeVaultForFileSync(
      guarded.state,
      effectivePw,
      false
    );
    assertEncryptedVaultPayload(serialized.jsonString);
    if (
      !serialized.envelope ||
      serialized.envelope.version !== QUANTUM_VAULT_VERSION ||
      serialized.envelope.kemAlgorithm !== CNSA2_HYBRID_KEM_ALGORITHM ||
      serialized.envelope.signatureAlgorithm !== CNSA2_SIGNATURE_ALGORITHM ||
      !serialized.envelope.envelopeSignature ||
      !serialized.envelope.signerPublicKey ||
      !serialized.envelope.ctxKeyCommitment
    ) {
      throw new Error(
        'CNSA 2.0 Frontier v4 envelope verification failed during merged archive export.'
      );
    }

    ephemeralCipherBytes =
      typeof TextEncoder !== 'undefined'
        ? new TextEncoder().encode(serialized.jsonString)
        : null;

    if (options?.skipDownload) {
      return {
        success: true,
        filename,
        encryptedPayload: serialized.jsonString,
        isolatedPriorArchiveCount: guarded.isolatedPriorArchiveCount,
        strippedCreationOptionsCount: guarded.strippedCreationOptionsCount,
      };
    }

    const dl = downloadFileUniversal(
      filename,
      serialized.jsonString,
      'application/json'
    );
    return {
      success: dl.success,
      filename,
      encryptedPayload: serialized.jsonString,
      isolatedPriorArchiveCount: guarded.isolatedPriorArchiveCount,
      strippedCreationOptionsCount: guarded.strippedCreationOptionsCount,
      error: dl.error,
    };
  } catch (err: any) {
    return {
      success: false,
      filename,
      error:
        err?.message ||
        'Failed to encrypt merged vault archive before export.',
    };
  } finally {
    if (ephemeralPlainStagingBytes) {
      zeroizeVaultBytes(ephemeralPlainStagingBytes);
      scrubEphemeralPlaintextExportBuffer(ephemeralPlainStagingBytes);
      ephemeralPlainStagingBytes = null;
    }
    if (ephemeralCipherBytes) {
      zeroizeVaultBytes(ephemeralCipherBytes);
      scrubEphemeralPlaintextExportBuffer(ephemeralCipherBytes);
      ephemeralCipherBytes = null;
    }
  }
}

/**
 * Strictly authenticated Section-Specific 'CSV Plain-Text Internal Spreadsheet Export' utility.
 *
 * Demands explicit Vault Master Password re-authentication (rejecting empty inputs, locked states, and 4-digit Quick PINs),
 * supports section-specific scopes (`margins_only`, `active_inventory`, `archive_batches`, `buyers_and_payments`, `full_vault`),
 * and scrubs temporary plaintext memory buffers immediately in `finally`.
 */
export async function verifyMasterPasswordAndExportCsv(
  state: ApothecaryState,
  masterPasswordInput: string,
  options?: { skipDownload?: boolean; scope?: CsvExportScope }
): Promise<CsvPlainTextExportResult> {
  const resolvedScope: CsvExportScope = options?.scope || 'full_vault';
  const scopeMeta =
    CSV_EXPORT_SCOPE_OPTIONS.find((o) => o.id === resolvedScope) ||
    CSV_EXPORT_SCOPE_OPTIONS[CSV_EXPORT_SCOPE_OPTIONS.length - 1];
  const dateStr = new Date().toISOString().slice(0, 10);
  const filename = `${scopeMeta.filenamePrefix}_${dateStr}.csv`;

  const authRes = await verifyMasterPasswordForPlaintextExport(
    masterPasswordInput
  );
  if (!authRes.valid) {
    return {
      success: false,
      filename,
      scope: resolvedScope,
      error: authRes.error,
    };
  }

  const resolvedState: ApothecaryState =
    state && Array.isArray(state.products) && state.products.length > 0
      ? state
      : authRes.decryptedState || state;

  const csvString = generateScopedInternalVaultCsv(resolvedState, resolvedScope);
  const ephemeralBuffer =
    typeof TextEncoder !== 'undefined'
      ? new TextEncoder().encode(csvString)
      : null;

  try {
    if (options?.skipDownload) {
      return {
        success: true,
        filename,
        scope: resolvedScope,
        csvString,
        decryptedState: resolvedState,
      };
    }

    const downloadRes = downloadFileUniversal(
      filename,
      csvString,
      'text/csv;charset=utf-8;'
    );

    return {
      success: downloadRes.success,
      filename,
      scope: resolvedScope,
      csvString,
      decryptedState: resolvedState,
      error: downloadRes.error,
    };
  } finally {
    scrubEphemeralPlaintextExportBuffer(ephemeralBuffer);
  }
}

export interface ClipboardReadResult {
  success: boolean;
  text: string;
  source: 'clipboard-readText' | 'clipboard-readItems' | 'android-bridge' | 'none';
  permissionDenied?: boolean;
  error?: string;
}

/**
 * Multi-tier cross-platform clipboard reader for Desktop (.EXE / Browsers) and Mobile (.APK / WebView).
 * Requests clipboard-read permission where supported, attempts `navigator.clipboard.readText()`,
 * falls back to `navigator.clipboard.read()` (`ClipboardItem` Blob decoding), and checks Android native bridges.
 */
export async function readClipboardTextCrossPlatform(): Promise<ClipboardReadResult> {
  const sanitizeClip = (raw: string): string =>
    String(raw || '')
      .replace(/^\uFEFF/, '')
      .replace(/\0+$/g, '')
      .trim();

  // 1. Check Android APK Native Bridge if present
  if (typeof window !== 'undefined') {
    const bridgeCandidates = [
      (window as any).RescriptingAndroidBridge,
      (window as any).AndroidNativeApp,
      (window as any).AndroidClipboard,
      (window as any).Android,
    ];
    for (const bridge of bridgeCandidates) {
      if (!bridge) continue;
      for (const method of ['getClipboardText', 'readClipboard', 'getText']) {
        if (typeof bridge[method] === 'function') {
          try {
            const rawBridgeText = await Promise.resolve(bridge[method]());
            const cleaned = sanitizeClip(rawBridgeText);
            if (cleaned) {
              return {
                success: true,
                text: cleaned,
                source: 'android-bridge',
              };
            }
          } catch {
            // continue to Web Clipboard API
          }
        }
      }
    }
  }

  let permissionDenied = false;

  // 2. Non-blocking Permissions API pre-check
  if (
    typeof navigator !== 'undefined' &&
    navigator.permissions &&
    typeof navigator.permissions.query === 'function'
  ) {
    try {
      const perm = await navigator.permissions.query({
        name: 'clipboard-read' as PermissionName,
      });
      if (perm && perm.state === 'denied') {
        permissionDenied = true;
      }
    } catch {
      // Firefox / Safari / Android WebView may throw TypeError on 'clipboard-read' query; proceed to direct read
    }
  }

  // 3. Standard Async Clipboard API: navigator.clipboard.readText()
  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.readText === 'function'
  ) {
    try {
      const rawText = await navigator.clipboard.readText();
      const cleaned = sanitizeClip(rawText);
      if (cleaned) {
        return {
          success: true,
          text: cleaned,
          source: 'clipboard-readText',
        };
      }
    } catch (err: any) {
      if (
        err?.name === 'NotAllowedError' ||
        err?.name === 'SecurityError' ||
        String(err?.message || '').toLowerCase().includes('permission')
      ) {
        permissionDenied = true;
      }
    }
  }

  // 4. Fallback to navigator.clipboard.read() (ClipboardItem Blob extraction for text/plain or application/json)
  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.read === 'function'
  ) {
    try {
      const items = await navigator.clipboard.read();
      if (Array.isArray(items)) {
        for (const item of items) {
          const types = item?.types || [];
          const targetType =
            types.find((t: string) => t.includes('json')) ||
            types.find((t: string) => t.startsWith('text/plain')) ||
            types.find((t: string) => t.startsWith('text/'));
          if (targetType && typeof item.getType === 'function') {
            const blob = await item.getType(targetType);
            const text = await readImportedVaultFileText(blob);
            const cleaned = sanitizeClip(text);
            if (cleaned) {
              return {
                success: true,
                text: cleaned,
                source: 'clipboard-readItems',
              };
            }
          }
        }
      }
    } catch (err: any) {
      if (
        err?.name === 'NotAllowedError' ||
        err?.name === 'SecurityError' ||
        String(err?.message || '').toLowerCase().includes('permission')
      ) {
        permissionDenied = true;
      }
    }
  }

  return {
    success: false,
    text: '',
    source: 'none',
    permissionDenied,
    error: permissionDenied
      ? 'Clipboard read permission was restricted by the browser or container. Focus is in the review box below — press Ctrl+V (or Long-Press -> Paste) to paste directly, then click Import.'
      : 'Clipboard is currently empty or contains no text. Paste your .qvault.json or .json content into the review box below.',
  };
}

export interface PastedVaultPreviewSummary {
  isValid: boolean;
  kind: 'encrypted_qvault' | 'portable_or_llm_json' | 'empty' | 'invalid';
  badgeLabel: string;
  detailText: string;
  itemCount?: number;
}

/**
 * Synchronously inspects raw text in the Paste / Clipboard review box so the user gets immediate
 * visual verification of what is staged before clicking Import.
 */
export function inspectPastedVaultTextPreview(
  rawText: string
): PastedVaultPreviewSummary {
  const cleaned = String(rawText || '').trim();
  if (!cleaned) {
    return {
      isValid: false,
      kind: 'empty',
      badgeLabel: 'Awaiting Clipboard / Paste Content',
      detailText:
        'Click "Read Device Clipboard" or paste your .qvault.json / LLM .json payload below to review before importing.',
    };
  }

  const quantumEnv = isQuantumEncryptedEnvelope(cleaned);
  if (quantumEnv) {
    return {
      isValid: true,
      kind: 'encrypted_qvault',
      badgeLabel: 'Verified Post-Quantum .qvault.json Envelope',
      detailText: `ML-KEM-1024 + AES-256-GCM ciphertext ready (${cleaned.length.toLocaleString()} bytes)${
        quantumEnv.passwordHint ? ` · Hint: ${quantumEnv.passwordHint}` : ''
      }. Click Import below to decrypt and restore.`,
    };
  }

  try {
    const outer = JSON.parse(cleaned);
    if (
      outer &&
      typeof outer === 'object' &&
      typeof outer.jsonPayload === 'string' &&
      isQuantumEncryptedEnvelope(outer.jsonPayload)
    ) {
      return {
        isValid: true,
        kind: 'encrypted_qvault',
        badgeLabel: `Encrypted Rolling Snapshot (v${outer.versionNumber || 1})`,
        detailText: `${outer.itemCount || 0} batches · ML-KEM-1024 encrypted revision ready to restore.`,
        itemCount: Number(outer.itemCount) || 0,
      };
    }
  } catch {
    // continue
  }

  if (isPlainTextVaultLlmLedger(cleaned)) {
    const parsedLedger = parsePlainTextVaultLlmLedger(cleaned);
    if (parsedLedger.success && parsedLedger.state) {
      const prodCount = parsedLedger.state.products.length;
      const archivedBatchCount = (parsedLedger.state.archivedBatches || []).length;
      return {
        isValid: true,
        kind: 'portable_or_llm_json',
        badgeLabel: `Valid LLM Plain-Text Ledger (${prodCount} ${
          prodCount === 1 ? 'Product' : 'Products'
        })`,
        detailText: `Verified SHA-512 checksum · ${prodCount} ${
          prodCount === 1 ? 'product' : 'products'
        }${
          archivedBatchCount > 0 ? ` · ${archivedBatchCount} archive batches` : ''
        } · ${parsedLedger.state.customers.length} buyers. Click Import to automatically encrypt into your active vault.`,
        itemCount: prodCount,
      };
    }
    return {
      isValid: false,
      kind: 'invalid',
      badgeLabel: 'Corrupted LLM Plain-Text Ledger',
      detailText:
        parsedLedger.error ||
        'Plain-text ledger failed SHA-512 checksum or truncation verification.',
    };
  }

  const parsedLegacy = parseStateFromJson(cleaned);
  if (parsedLegacy.success && parsedLegacy.state) {
    const prodCount = parsedLegacy.state.products.length;
    const cartCount = parsedLegacy.state.products.filter(
      (p) => p.category.toLowerCase() === 'cartridges' && p.cartType
    ).length;
    return {
      isValid: true,
      kind: 'portable_or_llm_json',
      badgeLabel: `Valid Inventory JSON (${prodCount} ${
        prodCount === 1 ? 'Product' : 'Products'
      })`,
      detailText: `Detected ${prodCount} ${
        prodCount === 1 ? 'batch' : 'batches'
      }${
        cartCount > 0 ? ` (${cartCount} with Cart Type hierarchy)` : ''
      } · ${parsedLegacy.state.customers.length} customers. Review below and click Import to encrypt into your active vault.`,
      itemCount: prodCount,
    };
  }

  return {
    isValid: false,
    kind: 'invalid',
    badgeLabel: 'Unrecognized or Incomplete Payload',
    detailText:
      parsedLegacy.error ||
      'Content is not a valid .qvault.json envelope, LLM plain-text ledger, or product JSON structure. Please verify the text below.',
  };
}

// ==========================================
// Strictly Offline Local Cross-Tab Broadcast & Encrypted Mirror Helpers
// ==========================================

const LOCAL_MIRROR_STORAGE_KEY = 're_local_vault_mirror_v3';
const LIVE_STATE_CHANNEL_NAME = 're_vault_live_state_sync_v2';
const LOCAL_MUTATION_TS_KEY = 're_vault_last_mutation_ts_v2';
const INSTANCE_TAB_ID = `tab_${Date.now()}_${Math.random()
  .toString(36)
  .slice(2, 8)}`;

export async function saveLocalEncryptedVaultMirror(
  _state?: ApothecaryState
): Promise<boolean> {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(LOCAL_MIRROR_STORAGE_KEY);
    } catch {
      // ignore
    }
  }
  return false;
  const securityConfig = loadVaultSecurityConfig();
  const unlockedSession = getUnlockedVaultSession();
  const pw = (
    activeFileEncryptionContext?.password ||
    unlockedSession?.password ||
    ''
  ).trim();

  if (!securityConfig.isConfigured || !pw) {
    return false;
  }

  const envelope = await encryptVaultState(_state!, {
    password: pw,
    securityMode: 'password_only',
    kdfLevel: activeFileEncryptionContext?.kdfLevel || securityConfig.kdfLevel,
    passwordHint:
      activeFileEncryptionContext?.passwordHint ?? securityConfig.passwordHint,
  });
  const serializedEnvelope = JSON.stringify(envelope, null, 2);
  assertEncryptedVaultPayload(serializedEnvelope);
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(
        LOCAL_MIRROR_STORAGE_KEY,
        JSON.stringify({
          payload: serializedEnvelope,
          updatedAt: new Date().toISOString(),
        })
      );
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

export function recordLocalStateMutationTimestamp(
  tsIso = new Date().toISOString()
): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(LOCAL_MUTATION_TS_KEY, tsIso);
  } catch {
    // ignore
  }
}

export function getLastLocalStateMutationTimestamp(): number {
  if (typeof window === 'undefined' || !window.localStorage) return 0;
  try {
    const raw = window.localStorage.getItem(LOCAL_MUTATION_TS_KEY);
    if (!raw) return 0;
    const ms = Date.parse(raw);
    return Number.isFinite(ms) ? ms : 0;
  } catch {
    return 0;
  }
}

export function broadcastLiveVaultState(state: ApothecaryState): void {
  const hasActiveUnlockedContext = Boolean(
    getUnlockedVaultSession()?.password || activeFileEncryptionContext?.password
  );
  if (!hasActiveUnlockedContext) {
    return;
  }
  const updatedAt = new Date().toISOString();
  recordLocalStateMutationTimestamp(updatedAt);
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      const bc = new BroadcastChannel(LIVE_STATE_CHANNEL_NAME);
      bc.postMessage({
        type: 'VAULT_LIVE_STATE_SYNC',
        senderId: INSTANCE_TAB_ID,
        updatedAt,
        state,
      });
      bc.close();
    } catch {
      // ignore
    }
  }
}

export function subscribeToLiveVaultState(
  onReceiveState: (state: ApothecaryState) => void
): () => void {
  if (typeof window === 'undefined') return () => {};

  let bc: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      bc = new BroadcastChannel(LIVE_STATE_CHANNEL_NAME);
      bc.onmessage = (ev) => {
        const hasActiveUnlockedContext = Boolean(
          getUnlockedVaultSession()?.password ||
            activeFileEncryptionContext?.password
        );
        if (!hasActiveUnlockedContext) return;
        const data = ev.data;
        if (
          data &&
          data.type === 'VAULT_LIVE_STATE_SYNC' &&
          data.senderId !== INSTANCE_TAB_ID &&
          data.state &&
          Array.isArray(data.state.products)
        ) {
          onReceiveState(data.state as ApothecaryState);
        }
      };
    } catch {
      // ignore
    }
  }

  const onStorage = (e: StorageEvent) => {
    if (e.key === 'apothecary_tracker_state_v7') {
      purgePlaintextFromLocalDisk();
    }
  };
  window.addEventListener('storage', onStorage);

  return () => {
    if (bc) {
      try {
        bc.close();
      } catch {}
    }
    window.removeEventListener('storage', onStorage);
  };
}

// ==========================================
// Modular Seasonal Geometric Spider Webs Preference
// ==========================================

export const SEASONAL_WEBS_STORAGE_KEY = 're_seasonal_geometric_webs_v1';
let inMemorySeasonalWebsEnabled = true;

export function loadSeasonalWebsEnabled(): boolean {
  if (typeof window === 'undefined' || !window.localStorage) {
    return inMemorySeasonalWebsEnabled;
  }
  try {
    const raw = window.localStorage.getItem(SEASONAL_WEBS_STORAGE_KEY);
    if (raw === 'false') return false;
    if (raw === 'true') return true;
  } catch {
    // ignore
  }
  return inMemorySeasonalWebsEnabled;
}

export function saveSeasonalWebsEnabled(enabled: boolean): void {
  inMemorySeasonalWebsEnabled = Boolean(enabled);
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(
      SEASONAL_WEBS_STORAGE_KEY,
      enabled ? 'true' : 'false'
    );
    window.dispatchEvent(
      new CustomEvent('re-seasonal-webs-updated', { detail: { enabled } })
    );
  } catch {
    // ignore
  }
}

// ==========================================
// Global Real-Time Database Mutation Event Bus & Instant Save-in-Place Dispatcher
// ==========================================

export const VAULT_DATABASE_MUTATED_EVENT = 'rh-vault-database-mutated';

/**
 * Synchronously registers a database modification and immediately triggers an atomic
 * Save-in-Place overwrite of the active encrypted `.qvault.json` file (Desktop FileSystemFileHandle,
 * Android Scoped Storage SAF `O_TRUNC`, OPFS, Per-File Registry, and Smart Lock lease).
 */
export function dispatchVaultDatabaseMutation(
  nextState: ApothecaryState,
  reason = 'Real-Time Database Edit Overwrite',
  explicitPassword?: string
): Promise<{
  success: boolean;
  filename: string;
  overwroteInPlace: boolean;
  usedLiveHandle?: boolean;
  error?: string;
}> {
  // CRITICAL: Synchronously acquire readwrite permission on the RAM-pinned FileSystemFileHandle
  // on line 1 BEFORE any state registration, localStorage timestamp writes, or BroadcastChannel calls!
  triggerSynchronousRamHandlePermissionRequest(true);

  registerLatestInMemoryVaultState(nextState);
  recordLocalStateMutationTimestamp();
  broadcastLiveVaultState(nextState);

  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(
        new CustomEvent(VAULT_DATABASE_MUTATED_EVENT, {
          detail: {
            state: nextState,
            reason,
            explicitPassword,
            timestamp: new Date().toISOString(),
          },
        })
      );
    } catch {
      // ignore
    }
  }

  return commitActiveVaultInPlaceAtomically(nextState, {
    explicitPassword,
    reason,
    trigger: 'autosave',
    autoBindHandleOnGesture: true,
  });
}

export function isAndroidScopedStoragePermissionError(
  errOrMessage: unknown
): boolean {
  const msg =
    typeof errOrMessage === 'string'
      ? errOrMessage
      : (errOrMessage as any)?.message || String(errOrMessage || '');
  return /EACCES|EPERM|Permission denied|open failed|SecurityException/i.test(msg);
}

/**
 * Resolves any Batch Merger input payload (encrypted `.qvault` / `.qvault.json` / `.rhvault.json` /
 * rolling snapshot wrapper, `QVAULT_LLM_HANDOFF_LEDGER_V1` `.txt`, or plain `.json`) strictly in RAM.
 * Automatically tries the active session password first when an encrypted vault is provided, prompting
 * for an explicit slot password only if the archive uses a different password.
 */
export async function resolveVaultMergeSlotPayload(
  rawText: string,
  explicitPassword?: string
): Promise<{
  ok: boolean;
  state?: ApothecaryState;
  isEncryptedEnvelope: boolean;
  needsPassword: boolean;
  unlockedWithSessionPassword?: boolean;
  formatLabel: string;
  strippedCreationOptionsCount?: number;
  error?: string;
}> {
  let ephemeralRawBytes: Uint8Array | null = null;
  try {
    const trimmed = String(rawText || '').trim();
    if (!trimmed) {
      return {
        ok: false,
        isEncryptedEnvelope: false,
        needsPassword: false,
        formatLabel: 'empty',
        error: 'Vault merge slot is empty.',
      };
    }

    ephemeralRawBytes =
      typeof TextEncoder !== 'undefined'
        ? new TextEncoder().encode(trimmed)
        : null;

    const preflight = inspectVaultPayloadPreflight(trimmed);
    if (preflight.kind === 'empty') {
      return {
        ok: false,
        isEncryptedEnvelope: false,
        needsPassword: false,
        formatLabel: 'empty',
        error: 'Vault file is empty.',
      };
    }

    if (preflight.kind === 'plaintext-vault-json') {
      const guardedPlainRes = preflight.state
        ? enforcePriorBatchArchiveIsolationGuard(preflight.state, {
            isImportOrMerge: true,
          })
        : null;
      return {
        ok: true,
        state: guardedPlainRes ? guardedPlainRes.state : preflight.state,
        isEncryptedEnvelope: false,
        needsPassword: false,
        strippedCreationOptionsCount:
          (preflight.strippedCreationOptionsCount ?? 0) +
          (guardedPlainRes?.strippedCreationOptionsCount ?? 0),
        formatLabel: preflight.isLlmPlainTextLedger
          ? 'LLM .TXT Ledger'
          : 'Plain .JSON',
      };
    }

    if (preflight.kind === 'encrypted-envelope') {
      const explicitPw =
        typeof explicitPassword === 'string' ? explicitPassword.trim() : '';

      // 1. If user typed an explicit slot password, verify with it first
      if (explicitPw) {
        const parsedExplicit = await parseVaultSyncFileContent(
          trimmed,
          explicitPw
        );
        if (parsedExplicit.success && parsedExplicit.state) {
          const guardedExplicitRes = enforcePriorBatchArchiveIsolationGuard(
            parsedExplicit.state,
            { isImportOrMerge: true }
          );
          return {
            ok: true,
            state: guardedExplicitRes.state,
            isEncryptedEnvelope: true,
            needsPassword: false,
            unlockedWithSessionPassword: false,
            strippedCreationOptionsCount:
              guardedExplicitRes.strippedCreationOptionsCount,
            formatLabel: 'Encrypted .QVAULT',
          };
        }
        return {
          ok: false,
          isEncryptedEnvelope: true,
          needsPassword: true,
          formatLabel: 'Encrypted .QVAULT',
          error:
            parsedExplicit.error ||
            'Incorrect password for this encrypted .qvault file.',
        };
      }

      // 2. Try active unlocked session password automatically first
      let sessionPw = (
        activeFileEncryptionContext?.password ||
        getUnlockedVaultSession()?.password ||
        ''
      ).trim();
      if (!sessionPw) {
        const recovered = await recoverSessionPasswordFromActiveLease().catch(
          () => null
        );
        if (recovered) sessionPw = recovered.trim();
      }

      if (sessionPw) {
        const parsedSession = await parseVaultSyncFileContent(
          trimmed,
          sessionPw
        );
        if (parsedSession.success && parsedSession.state) {
          const guardedSessionRes = enforcePriorBatchArchiveIsolationGuard(
            parsedSession.state,
            { isImportOrMerge: true }
          );
          return {
            ok: true,
            state: guardedSessionRes.state,
            isEncryptedEnvelope: true,
            needsPassword: false,
            unlockedWithSessionPassword: true,
            strippedCreationOptionsCount:
              guardedSessionRes.strippedCreationOptionsCount,
            formatLabel: 'Encrypted .QVAULT',
          };
        }
      }

      return {
        ok: false,
        isEncryptedEnvelope: true,
        needsPassword: true,
        formatLabel: 'Encrypted .QVAULT',
        error: sessionPw
          ? 'This encrypted .qvault file uses a different password. Enter its password below to unlock.'
          : 'Enter the password for this encrypted .qvault file to unlock it for merging.',
      };
    }

    return {
      ok: false,
      isEncryptedEnvelope: false,
      needsPassword: false,
      formatLabel: 'invalid',
      error: preflight.error || 'Unrecognized vault file format.',
    };
  } finally {
    if (ephemeralRawBytes) {
      zeroizeVaultBytes(ephemeralRawBytes);
      scrubEphemeralPlaintextExportBuffer(ephemeralRawBytes);
      ephemeralRawBytes = null;
    }
  }
}

/**
 * Configures a dedicated `Downloads/<Subfolder>` rolling snapshot target on Android so
 * `_slot01.._slot25.qvault.json` rolling backups work reliably even when the WebView host
 * does not expose `window.showDirectoryPicker` or `pickSnapshotDirectoryTree`.
 */
export async function bindAndroidDownloadsSnapshotSubfolder(
  subfolderInput: string,
  state?: ApothecaryState,
  explicitPassword?: string
): Promise<{
  ok: boolean;
  cancelled?: boolean;
  usedAndroidDownloadsSubfolder: boolean;
  storageScope: RollingSnapshotStorageScope;
  directoryLabel: string;
  directoryUri: string;
  error?: string;
}> {
  const cleanedSegment =
    sanitizeVaultFolderPath(subfolderInput || 'QVaultSnapshots') ||
    'QVaultSnapshots';
  const directoryUri = `android-downloads://${cleanedSegment}`;
  const directoryLabel = `Downloads/${cleanedSegment}`;

  const nextCfg = saveAutoBackupConfig({
    enabled: true,
    snapshotStorageScope: 'custom_folder',
    customSnapshotDirectoryUri: directoryUri,
    customSnapshotDirectoryLabel: directoryLabel,
    vaultFolder: cleanedSegment,
    snapshotSubfolder: cleanedSegment,
  });

  if (state) {
    await createRollingAutoBackup(
      state,
      `Android Snapshot Folder Bound (${directoryLabel})`,
      true,
      'manual_save',
      explicitPassword,
      true
    ).catch(() => {});
  }

  return {
    ok: true,
    usedAndroidDownloadsSubfolder: true,
    storageScope: nextCfg.snapshotStorageScope || 'custom_folder',
    directoryLabel,
    directoryUri,
  };
}

/**
 * Reads and decrypts a saved rolling snapshot file (`_slotXX.qvault.json`, `.qvault.json`, or
 * `AutoBackupSnapshot` JSON) selected via `<input type="file">` (`OPEN_DOCUMENT` on Android),
 * automatically trying the active session password first before prompting if different.
 */
export async function importRollingSnapshotFromFile(
  rawTextOrFile: string | File,
  explicitPassword?: string
): Promise<{
  ok: boolean;
  state?: ApothecaryState;
  needsPassword?: boolean;
  filename: string;
  error?: string;
}> {
  const filename =
    typeof rawTextOrFile === 'string'
      ? 'rolling_snapshot.qvault.json'
      : String(rawTextOrFile?.name || 'rolling_snapshot.qvault.json');

  try {
    const rawText =
      typeof rawTextOrFile === 'string'
        ? rawTextOrFile
        : await rawTextOrFile.text();
    const resolved = await resolveVaultMergeSlotPayload(
      rawText,
      explicitPassword
    );
    if (!resolved.ok || !resolved.state) {
      return {
        ok: false,
        needsPassword: resolved.needsPassword,
        filename,
        error:
          resolved.error || 'Failed to read or decrypt rolling snapshot file.',
      };
    }
    return {
      ok: true,
      state: resolved.state,
      needsPassword: false,
      filename,
    };
  } catch (err: any) {
    return {
      ok: false,
      filename,
      error: err?.message || 'Unable to read rolling snapshot file.',
    };
  }
}



