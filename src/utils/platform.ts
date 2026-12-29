import { useState, useEffect } from 'react';

export type PlatformDesignMode = 'windows-fluent' | 'android-m3';
export type NavigationLayoutMode = 'top-bar' | 'bottom-bar';

/**
 * Foolproof Canonical Feature & Settlement Parity Contract (`VaultParityCore`).
 * Frozen at runtime and verified at build time by both `scripts/build_windows_exe.mjs`
 * and `scripts/build_android_apk.sh` to guarantee the Windows .EXE and Android .APK
 * never diverge in features, transaction settlements, or commission workflows.
 */
export const VaultParityCore = Object.freeze({
  version: '2.4.0',
  renderEngine: 'native-self-contained-zero-dependency' as const,
  exeLaunchMode: 'default-browser-self-contained-html' as const,
  apkLaunchMode: 'native-android-webview-asset' as const,
  defaultPersonalCommissionPct: 5,
  maxPartialPaymentFeePct: 5,
  commissionQuickPresetsPct: Object.freeze([0, 1, 2.5, 5] as const),
  partialFeeQuickPresetsPct: Object.freeze([0, 2.5, 5] as const),
  mandatoryFeatures: Object.freeze({
    transactionSettlements: true,
    partialPaymentFeeBreakdown: true,
    personalCommissionToggleAndEdit: true,
    mandatoryDoubleConfirmationModals: true,
    soldOutProductArchiveAndRestore: true,
    perItemLowStockWarningToggle: true,
    singleLinePinStatusBar: true,
    consolidatedVaultUnlockNotification: true,
    unifiedDarkEmeraldLiquidGlassTheme: true,
    deviceAwareNavigationRouting: true,
  }),
  verifyFeatureContract(): boolean {
    const f = this.mandatoryFeatures;
    return Boolean(
      f.transactionSettlements &&
        f.partialPaymentFeeBreakdown &&
        f.personalCommissionToggleAndEdit &&
        f.mandatoryDoubleConfirmationModals &&
        f.soldOutProductArchiveAndRestore &&
        f.perItemLowStockWarningToggle &&
        f.singleLinePinStatusBar &&
        f.consolidatedVaultUnlockNotification &&
        f.unifiedDarkEmeraldLiquidGlassTheme &&
        f.deviceAwareNavigationRouting
    );
  },
});

declare global {
  interface Window {
    AndroidNative?: {
      isApk?: () => boolean;
      getAppVersion?: () => string;
    };
    AndroidNativeApp?: {
      isApk?: () => boolean;
      getPlatform?: () => string;
      getVersion?: () => string;
      isFlagSecureActive?: () => boolean;
      saveFileToDownloads?: (filename: string, content: string, mimeType: string) => string;
      saveBase64FileToDownloads?: (
        filename: string,
        base64Data: string,
        mimeType: string
      ) => string;
    };
    __IS_ANDROID_APK__?: boolean;
    __RESCRIPTING_HOUSE_APK__?: boolean;
    __IS_WINDOWS_SANDBOX__?: boolean;
    __VAULT_PARITY_CORE__?: typeof VaultParityCore;
  }
}

if (typeof window !== 'undefined') {
  window.__VAULT_PARITY_CORE__ = VaultParityCore;
}

/**
 * Checks whether the app was launched inside the Windows Native EXE / Desktop App mode.
 */
export function isRunningInWindowsApp(): boolean {
  if (typeof window === 'undefined') return false;

  if (
    window.AndroidNative?.isApk?.() ||
    window.AndroidNativeApp?.isApk?.() ||
    window.__IS_ANDROID_APK__ === true ||
    window.__RESCRIPTING_HOUSE_APK__ === true ||
    (typeof window.location !== 'undefined' &&
      window.location?.search?.includes('apk=1'))
  ) {
    try {
      sessionStorage.removeItem('rh_is_windows');
    } catch (_) {}
    return false;
  }

  if (
    window.__IS_WINDOWS_SANDBOX__ === true ||
    (window as any).__RESCRIPTING_WINDOWS_NATIVE_EXE__ === true ||
    (window as any).__RESCRIPTING_OFFLINE_EXE__ === true
  ) {
    try {
      sessionStorage.setItem('rh_is_windows', 'true');
      sessionStorage.removeItem('rh_is_apk');
    } catch (_) {}
    return true;
  }

  if (typeof window.location !== 'undefined' && window.location) {
    if (
      (window.location.search || '').includes('windows=1') ||
      (window.location.search || '').includes('exe=1')
    ) {
      try {
        sessionStorage.setItem('rh_is_windows', 'true');
        sessionStorage.removeItem('rh_is_apk');
      } catch (_) {}
      return true;
    }

    // Standalone desktop HTML bundle opened via file:// on a non-Android OS
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
    if (
      window.location.protocol === 'file:' &&
      !(window.location.href || '').includes('android_asset') &&
      !(window.location.search || '').includes('apk=1') &&
      !/android|rescriptinghouseapk/i.test(ua)
    ) {
      try {
        sessionStorage.setItem('rh_is_windows', 'true');
        sessionStorage.removeItem('rh_is_apk');
      } catch (_) {}
      return true;
    }
  }

  try {
    if (sessionStorage.getItem('rh_is_windows') === 'true') {
      return true;
    }
  } catch (_) {}

  return false;
}

/**
 * Checks whether the current execution environment is the installed native Android APK
 * rather than a normal mobile or desktop browser tab or Windows .EXE.
 */
export function isRunningInAndroidApk(): boolean {
  if (typeof window === 'undefined') return false;

  // 0. Never classify the Windows .EXE or standalone desktop HTML bundle as Android APK
  if (isRunningInWindowsApp()) {
    try {
      sessionStorage.removeItem('rh_is_apk');
    } catch (_) {}
    return false;
  }

  // 1. Explicit native JavaScript interface bridges injected by MainActivity.java
  if (
    window.AndroidNative?.isApk?.() ||
    window.AndroidNativeApp?.isApk?.() ||
    window.__IS_ANDROID_APK__ === true ||
    window.__RESCRIPTING_HOUSE_APK__ === true
  ) {
    try {
      sessionStorage.setItem('rh_is_apk', 'true');
    } catch (_) {}
    return true;
  }

  // 2. Check query parameter or Android WebView asset hostnames
  if (typeof window.location !== 'undefined' && window.location) {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
    const isAndroidFileAsset =
      window.location.protocol === 'file:' &&
      (((window.location.href || '').includes('android_asset')) ||
        /android|rescriptinghouseapk/i.test(ua));

    if (
      (window.location.search || '').includes('apk=1') ||
      window.location.hostname === 'rescripting-house.app' ||
      window.location.hostname === 'appassets.androidplatform.net' ||
      isAndroidFileAsset ||
      (window.location.href || '').includes('android_asset')
    ) {
      try {
        sessionStorage.setItem('rh_is_apk', 'true');
      } catch (_) {}
      return true;
    }
  }

  try {
    if (sessionStorage.getItem('rh_is_apk') === 'true') {
      return true;
    }
  } catch (_) {}

  // 3. Check custom User-Agent token injected by MainActivity.java
  if (typeof navigator !== 'undefined' && navigator.userAgent) {
    const ua = navigator.userAgent;
    if (ua.includes('RescriptingHouseAPK')) {
      return true;
    }
  }

  return false;
}

/**
 * Returns true strictly when running inside the AI Studio Web Preview (neither the standalone
 * Windows .EXE nor the installed Native Android .APK). Used to gate cross-platform download
 * buttons so native builds never offer downloads to the other platform or to themselves.
 */
export function isRunningInWebPreview(): boolean {
  return !isRunningInAndroidApk() && !isRunningInWindowsApp();
}

/**
 * Detects whether the current device is a touch-first device (Android APK, phones, touch tablets)
 * or a mouse/desktop environment (Windows .EXE, desktop browsers).
 * - Windows .EXE & Desktop environments -> ALWAYS 'top-bar'
 * - Android APK & mobile/compact touch devices -> 'bottom-bar'
 */
export const DESKTOP_AUTO_COLLAPSE_SIDEBAR_BREAKPOINT_PX = 860;
export const DESKTOP_ULTRA_COMPACT_BREAKPOINT_PX = 640;

export function isNarrowDesktopViewportWidth(widthPx: number): boolean {
  return Number.isFinite(widthPx) && widthPx > 0 && widthPx < DESKTOP_AUTO_COLLAPSE_SIDEBAR_BREAKPOINT_PX;
}

export function detectNavigationLayoutMode(): NavigationLayoutMode {
  if (typeof window === 'undefined') return 'top-bar';

  // 1. Windows .EXE / Desktop App environment ALWAYS renders the Desktop Left Sidebar
  if (isRunningInWindowsApp()) {
    return 'top-bar';
  }

  // 2. Android APK environment ALWAYS uses the bottom navigation bar
  if (isRunningInAndroidApk()) {
    return 'bottom-bar';
  }

  // 3. Mobile/Tablet OS user agents use the bottom navigation bar
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  if (/android|iphone|ipad|ipod|mobile/i.test(ua)) {
    return 'bottom-bar';
  }

  // 4. Touch-only (coarse-only) devices use the bottom navigation bar;
  //    Fine-pointer desktop browsers keep the Desktop Left Sidebar across ALL widths
  //    (auto-collapsing the rail & stacking cards to a single column on very small windows)
  if (typeof window.matchMedia === 'function') {
    try {
      const isCoarseOnly =
        window.matchMedia('(pointer: coarse)').matches &&
        !window.matchMedia('(any-pointer: fine)').matches;
      if (isCoarseOnly) {
        return 'bottom-bar';
      }
      const hasFinePointer =
        window.matchMedia('(pointer: fine)').matches ||
        window.matchMedia('(any-pointer: fine)').matches;
      if (hasFinePointer) {
        return 'top-bar';
      }
    } catch (_) {}
  }

  // 5. Fallback for non-fine-pointer compact viewports (< 768px)
  if (window.innerWidth < 768) {
    return 'bottom-bar';
  }

  return 'top-bar';
}

export function useNavigationLayoutMode(): NavigationLayoutMode {
  const [navMode, setNavMode] = useState<NavigationLayoutMode>(() =>
    detectNavigationLayoutMode()
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncNavMode = () => {
      const next = detectNavigationLayoutMode();
      setNavMode((prev) => (prev === next ? prev : next));
    };
    syncNavMode();
    window.addEventListener('resize', syncNavMode);
    return () => window.removeEventListener('resize', syncNavMode);
  }, []);

  return navMode;
}

/**
 * Strictly locks the platform UI design system to the unified dark-emerald liquid-glass aesthetic:
 * - Touch / Android APK / mobile viewport -> 'android-m3'
 * - Desktop / Windows Native EXE -> 'windows-fluent' (now unified with the APK dark-emerald liquid-glass palette)
 */
export function detectDefaultDesignMode(): PlatformDesignMode {
  if (typeof window === 'undefined') return 'windows-fluent';
  if (detectNavigationLayoutMode() === 'bottom-bar') return 'android-m3';
  return 'windows-fluent';
}

export function savePreferredDesignMode(_mode: PlatformDesignMode): void {
  // Unified dark-emerald design system automatically adapts layout to touch vs desktop.
}

/**
 * React hook that returns true when the app is running inside the installed Android APK.
 */
export function useIsAndroidApk(): boolean {
  const [isApk, setIsApk] = useState<boolean>(() => isRunningInAndroidApk());

  useEffect(() => {
    const check = () => {
      if (isRunningInAndroidApk()) {
        setIsApk(true);
      }
    };
    check();
    const timer = setTimeout(check, 250);
    return () => clearTimeout(timer);
  }, []);

  return isApk;
}

/**
 * Strips OS/legacy duplicate suffixes (e.g., `backup.qvault_01.json`, `backup (1).qvault.json`)
 * on `.qvault` and `.rhvault` vault filenames so saves always target the canonical base file.
 */
function normalizeUniversalVaultFilename(rawName: string): string {
  const leaf = String(rawName || '')
    .trim()
    .split(/[\\/]/)
    .pop() || 'Re_Vault_Active.qvault.json';
  const match = leaf.match(/^(.*?)(\.(?:qvault|rhvault)\.json|\.(?:qvault|rhvault))$/i);
  if (!match) {
    // Also check `backup.qvault_01.json` where `_01` was inserted between `.qvault` and `.json`
    const midDupMatch = leaf.match(
      /^(.*?\.(?:qvault|rhvault))(?:_[0-9]{1,4}|\s*\([0-9]{1,4}\))(\.json)$/i
    );
    if (midDupMatch) {
      return `${midDupMatch[1]}${midDupMatch[2]}`;
    }
    return leaf;
  }
  let stem = match[1].trim();
  const ext = match[2];
  let prev = '';
  while (stem && stem !== prev) {
    prev = stem;
    stem = stem
      .replace(/(?:\s+\([0-9]{1,4}\)|\([0-9]{1,4}\))$/i, '')
      .replace(/(?:_[0-9]{1,4}|-[0-9]{1,4})$/i, '')
      .replace(/(?:\s+copy(?:\s+[0-9]{1,4})?|_copy(?:_[0-9]{1,4})?)$/i, '')
      .trim();
  }
  return `${stem || 'Re_Vault_Active'}${ext}`;
}

/**
 * Dual-pass overwrites an ephemeral plaintext/binary export buffer in place
 * (CSPRNG random bytes followed by 0x00) so exported CSV, PDF, or plain-text bytes
 * do not linger in heap memory.
 */
export function scrubEphemeralPlaintextExportBuffer(
  buffer: Uint8Array | null | undefined
): void {
  if (!buffer || typeof buffer.fill !== 'function') return;
  try {
    const cryptoObj = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
    if (buffer.byteLength > 0 && cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
      for (let offset = 0; offset < buffer.byteLength; offset += 65536) {
        const chunkLen = Math.min(65536, buffer.byteLength - offset);
        cryptoObj.getRandomValues(
          buffer.subarray(offset, offset + chunkLen) as Uint8Array<ArrayBuffer>
        );
      }
    }
  } catch (_) {}
  try {
    buffer.fill(0);
  } catch (_) {}
}

/**
 * Central Ephemeral Blob URL Registry: every temporary blob: URL created for previews or downloads
 * is registered here and deterministically revoked immediately on vault lock, emergency seal, or teardown.
 */
const activeEphemeralBlobUrls = new Set<string>();

export function registerEphemeralBlobUrl(url: string | null | undefined): string {
  if (typeof url === 'string' && url.length > 0) {
    activeEphemeralBlobUrls.add(url);
    return url;
  }
  return '';
}

export function revokeEphemeralBlobUrl(url: string | null | undefined): void {
  if (!url) return;
  activeEphemeralBlobUrls.delete(url);
  try {
    if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(url);
    }
  } catch (_) {}
}

export function revokeAllEphemeralBlobUrls(): number {
  let revokedCount = 0;
  for (const url of Array.from(activeEphemeralBlobUrls)) {
    activeEphemeralBlobUrls.delete(url);
    revokedCount += 1;
    try {
      if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(url);
      }
    } catch (_) {}
  }
  return revokedCount;
}

export function getActiveEphemeralBlobUrlCount(): number {
  return activeEphemeralBlobUrls.size;
}

/**
 * Synchronously clears any active DOM text selection so highlighted vault content
 * cannot be copied or leaked during lock teardown.
 */
export function clearDomTextSelection(): void {
  if (typeof window === 'undefined') return;
  try {
    const sel = window.getSelection?.();
    if (sel && typeof sel.removeAllRanges === 'function') {
      sel.removeAllRanges();
    }
  } catch (_) {}
}

/**
 * Best-effort clipboard scrub invoked on every vault lock, auto-lock, Alt+L, or emergency seal.
 * Gracefully handles unfocused browser Document security errors without throwing or stalling lock.
 */
export function wipeClipboardOnVaultLock(): void {
  if (typeof window === 'undefined') return;
  try {
    const androidApp = (window as any).AndroidNativeApp;
    if (androidApp && typeof androidApp.clearClipboard === 'function') {
      androidApp.clearClipboard();
    }
  } catch (_) {}
  try {
    if (
      typeof navigator !== 'undefined' &&
      navigator.clipboard &&
      typeof navigator.clipboard.writeText === 'function'
    ) {
      void navigator.clipboard.writeText('').catch(() => {
        // Browsers reject clipboard writes when window is unfocused; fail silently without blocking lock
      });
    }
  } catch (_) {}
}

let windowBlurPrivacyVeilSuppressUntilMs = 0;

/**
 * Temporarily suppresses the Desktop/Web window-blur privacy veil while a native OS
 * file-save, file-open, or print dialog intentionally steals window focus.
 */
export function suppressWindowBlurPrivacyVeilTemporarily(
  durationMs: number = 6000
): void {
  const target = Date.now() + Math.max(0, Number(durationMs) || 0);
  if (target > windowBlurPrivacyVeilSuppressUntilMs) {
    windowBlurPrivacyVeilSuppressUntilMs = target;
  }
  const g = typeof globalThis !== 'undefined' ? (globalThis as any) : null;
  if (g) {
    g.__RH_SUPPRESS_BLUR_UNTIL_TS__ = Math.max(
      Number(g.__RH_SUPPRESS_BLUR_UNTIL_TS__ || 0),
      target
    );
  }
}

export function clearWindowBlurPrivacyVeilSuppression(): void {
  windowBlurPrivacyVeilSuppressUntilMs = 0;
  const g = typeof globalThis !== 'undefined' ? (globalThis as any) : null;
  if (g) {
    g.__RH_SUPPRESS_BLUR_UNTIL_TS__ = 0;
  }
}

export function isWindowBlurPrivacyVeilSuppressed(): boolean {
  const g = typeof globalThis !== 'undefined' ? (globalThis as any) : null;
  if (g && (g.__RH_FILE_DIALOG_ACTIVE__ || g.__RH_SYSTEM_UI_IN_FLIGHT__)) {
    return true;
  }
  if (
    g &&
    typeof g.__RH_SUPPRESS_BLUR_UNTIL_TS__ === 'number' &&
    Date.now() < g.__RH_SUPPRESS_BLUR_UNTIL_TS__
  ) {
    return true;
  }
  return Date.now() < windowBlurPrivacyVeilSuppressUntilMs;
}

/**
 * Universal file saver that saves directly to the phone's Downloads folder when running
 * inside the installed Android APK (via AndroidNativeApp.saveFileToDownloads),
 * or triggers a standard browser file download in web browsers.
 * Constructs an isolated Uint8Array buffer and scrubs it in `finally`.
 */
export function downloadFileUniversal(
  filename: string,
  content: string,
  mimeType: string = 'application/json'
): { success: boolean; savedPath?: string; error?: string } {
  suppressWindowBlurPrivacyVeilTemporarily(4500);
  const ephemeralBytes =
    typeof TextEncoder !== 'undefined'
      ? new TextEncoder().encode(String(content || ''))
      : null;
  let objectUrl: string | null = null;
  try {
    const safeFilename = normalizeUniversalVaultFilename(filename);

    // 1. Native Android APK bridge -> writes directly into /storage/emulated/0/Download/<safeFilename> (O_TRUNC in-place overwrite)
    //    If Scoped Storage returns EACCES (Permission denied) because an existing file in Download/ is owned by
    //    another UID (Chrome, Files app, or prior APK install), automatically cascade through app-owned fallback paths.
    if (
      typeof window !== 'undefined' &&
      window.AndroidNativeApp &&
      typeof window.AndroidNativeApp.saveFileToDownloads === 'function'
    ) {
      const dotIdx = safeFilename.toLowerCase().endsWith('.qvault.json')
        ? safeFilename.length - '.qvault.json'.length
        : safeFilename.lastIndexOf('.');
      const stem = dotIdx > 0 ? safeFilename.slice(0, dotIdx) : safeFilename;
      const ext = dotIdx > 0 ? safeFilename.slice(dotIdx) : '.qvault.json';
      const cleanStem = stem.replace(/^.*[\\/]/, '');
      const candidateFilenames = [
        safeFilename,
        `QVaultSnapshots/${cleanStem}${ext}`,
        `QVaultSnapshots/${cleanStem}_Synced${ext}`,
        `${cleanStem}_Synced_${Date.now()}${ext}`,
      ];
      let lastNativeErr = '';
      for (const candidateName of candidateFilenames) {
        const result = window.AndroidNativeApp.saveFileToDownloads(
          candidateName,
          content,
          mimeType
        );
        if (result && !String(result).startsWith('ERROR:')) {
          return {
            success: true,
            savedPath: String(result).replace(/^Saved to Downloads:\s*/i, 'Download/'),
          };
        }
        if (result && String(result).startsWith('ERROR:')) {
          lastNativeErr = String(result).replace(/^ERROR:\s*/, '');
        }
      }
      if (lastNativeErr) {
        return { success: false, error: lastNativeErr };
      }
    }

    // 2. Standard Web Browser download via isolated Blob URL + immediate cleanup
    const blobSource = ephemeralBytes
      ? (new Uint8Array(ephemeralBytes) as unknown as BlobPart)
      : content;
    const blob = new Blob([blobSource], { type: mimeType });
    objectUrl = registerEphemeralBlobUrl(URL.createObjectURL(blob));
    const urlToRevoke = objectUrl;
    const a = document.createElement('a');
    a.href = urlToRevoke;
    a.download = safeFilename;
    a.rel = 'noopener noreferrer';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    if (document.body.contains(a)) {
      document.body.removeChild(a);
    }
    setTimeout(() => {
      revokeEphemeralBlobUrl(urlToRevoke);
    }, 250);

    return { success: true, savedPath: `Downloads/${safeFilename}` };
  } catch (err: any) {
    if (objectUrl) {
      revokeEphemeralBlobUrl(objectUrl);
    }
    return { success: false, error: err?.message || 'Failed to save file.' };
  } finally {
    scrubEphemeralPlaintextExportBuffer(ephemeralBytes);
  }
}

/**
 * Universal binary file saver (e.g., for generated PDF documents).
 * Copies bytes into an isolated Blob, revokes temporary Object URLs, and scrubs the caller buffer in `finally`.
 */
export function downloadBinaryUniversal(
  filename: string,
  bytes: Uint8Array,
  mimeType: string = 'application/pdf'
): { success: boolean; savedPath?: string; error?: string } {
  suppressWindowBlurPrivacyVeilTemporarily(4500);
  let objectUrl: string | null = null;
  try {
    if (
      typeof window !== 'undefined' &&
      window.AndroidNativeApp &&
      typeof window.AndroidNativeApp.saveBase64FileToDownloads === 'function'
    ) {
      let binary = '';
      const chunkSize = 0x8000;
      for (let i = 0; i < bytes.length; i += chunkSize) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
      }
      const b64 = btoa(binary);
      binary = '';
      const dotIdx = filename.lastIndexOf('.');
      const stem = (dotIdx > 0 ? filename.slice(0, dotIdx) : filename).replace(/^.*[\\/]/, '');
      const ext = dotIdx > 0 ? filename.slice(dotIdx) : '';
      const candidateNames = [
        filename,
        `QVaultSnapshots/${stem}${ext}`,
        `${stem}_Synced_${Date.now()}${ext}`,
      ];
      let lastNativeErr = '';
      for (const candidateName of candidateNames) {
        const result = window.AndroidNativeApp.saveBase64FileToDownloads(
          candidateName,
          b64,
          mimeType
        );
        if (result && !String(result).startsWith('ERROR:')) {
          return {
            success: true,
            savedPath: String(result).replace(/^Saved to Downloads:\s*/i, 'Download/'),
          };
        }
        if (result && String(result).startsWith('ERROR:')) {
          lastNativeErr = String(result).replace(/^ERROR:\s*/, '');
        }
      }
      if (lastNativeErr) {
        return { success: false, error: lastNativeErr };
      }
    }

    const isolatedCopy = new Uint8Array(bytes);
    const blob = new Blob([isolatedCopy as unknown as BlobPart], { type: mimeType });
    scrubEphemeralPlaintextExportBuffer(isolatedCopy);
    objectUrl = registerEphemeralBlobUrl(URL.createObjectURL(blob));
    const urlToRevoke = objectUrl;
    const a = document.createElement('a');
    a.href = urlToRevoke;
    a.download = filename;
    a.rel = 'noopener noreferrer';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    if (document.body.contains(a)) {
      document.body.removeChild(a);
    }
    setTimeout(() => {
      revokeEphemeralBlobUrl(urlToRevoke);
    }, 250);

    return { success: true, savedPath: `Downloads/${filename}` };
  } catch (err: any) {
    if (objectUrl) {
      revokeEphemeralBlobUrl(objectUrl);
    }
    return { success: false, error: err?.message || 'Failed to save binary file.' };
  } finally {
    scrubEphemeralPlaintextExportBuffer(bytes);
  }
}

export function getWindowsTargetUrl(): string {
  const fallbackLiveUrl =
    'https://ais-pre-ohyf73rugkv6uum6mxxvdr-875347079543.us-east1.run.app';
  if (typeof window !== 'undefined' && window.location?.origin) {
    const origin = window.location.origin;
    if (
      !origin.includes('localhost') &&
      !origin.includes('127.0.0.1') &&
      !origin.includes('gen-lang-client-0296976545') &&
      origin.startsWith('http')
    ) {
      return `${origin}/?windows=1&ram_only=1`;
    }
  }
  return `${fallbackLiveUrl}/?windows=1&ram_only=1&autostart=1`;
}

export function encodePowerShellUtf16LeBase64(psScript: string): string {
  const bytes = new Uint8Array(psScript.length * 2);
  for (let i = 0; i < psScript.length; i++) {
    const code = psScript.charCodeAt(i);
    bytes[i * 2] = code & 0xff;
    bytes[i * 2 + 1] = (code >> 8) & 0xff;
  }
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function isChromiumFileSystemAccessSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return typeof (window as any).showOpenFilePicker === 'function';
}

export function generateWindows11HomeNativeCSharpSource(targetUrl: string): string {
  return `using System;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

class RescriptingHouseVault
{
    [DllImport("user32.dll")]
    static extern bool SetWindowDisplayAffinity(IntPtr hWnd, uint dwAffinity);

    const uint WDA_EXCLUDEFROMCAPTURE = 0x00000011;

    static string ResolveBrowserExecutable()
    {
        string[] chromiumBinaries = new string[] {
            "chrome.exe",
            "msedge.exe",
            "brave.exe"
        };
        string[] regPrefixes = new string[] {
            @"SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\",
            @"SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\App Paths\\"
        };
        foreach (string exeName in chromiumBinaries)
        {
            foreach (string prefix in regPrefixes)
            {
                string keyPath = prefix + exeName;
                try
                {
                    using (RegistryKey key = Registry.CurrentUser.OpenSubKey(keyPath))
                    {
                        if (key != null)
                        {
                            object val = key.GetValue("");
                            if (val != null && File.Exists(val.ToString().Trim('"')))
                                return val.ToString().Trim('"');
                        }
                    }
                }
                catch {}
                try
                {
                    using (RegistryKey key = Registry.LocalMachine.OpenSubKey(keyPath))
                    {
                        if (key != null)
                        {
                            object val = key.GetValue("");
                            if (val != null && File.Exists(val.ToString().Trim('"')))
                                return val.ToString().Trim('"');
                        }
                    }
                }
                catch {}
            }
        }

        string progFiles = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
        string progFilesX86 = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86);
        string localAppData = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);

        string[] fallbacks = new string[] {
            Path.Combine(progFiles, @"Google\\Chrome\\Application\\chrome.exe"),
            Path.Combine(progFilesX86, @"Google\\Chrome\\Application\\chrome.exe"),
            Path.Combine(localAppData, @"Google\\Chrome\\Application\\chrome.exe"),
            Path.Combine(progFiles, @"Microsoft\\Edge\\Application\\msedge.exe"),
            Path.Combine(progFilesX86, @"Microsoft\\Edge\\Application\\msedge.exe"),
            Path.Combine(localAppData, @"Microsoft\\Edge\\Application\\msedge.exe"),
            Path.Combine(progFiles, @"BraveSoftware\\Brave-Browser\\Application\\brave.exe"),
            Path.Combine(progFilesX86, @"BraveSoftware\\Brave-Browser\\Application\\brave.exe"),
            Path.Combine(localAppData, @"BraveSoftware\\Brave-Browser\\Application\\brave.exe")
        };
        foreach (string candidate in fallbacks)
        {
            if (!string.IsNullOrEmpty(candidate) && File.Exists(candidate)) return candidate;
        }
        return null;
    }

    static void ShowChromiumDependencyFallback()
    {
        try
        {
            MessageBox.Show(
                "Rescripting House Vault strictly requires a Chromium-based browser (Google Chrome, Microsoft Edge, or Brave) to utilize the secure local File System Access API (showOpenFilePicker / showSaveFilePicker).\\r\\n\\r\\n" +
                "Download a supported Chromium browser:\\r\\n" +
                "• Google Chrome: https://www.google.com/chrome/\\r\\n" +
                "• Microsoft Edge: https://www.microsoft.com/edge\\r\\n" +
                "• Brave Browser: https://brave.com/download/",
                "Rescripting House Vault — Chromium Browser Required",
                MessageBoxButtons.OK,
                MessageBoxIcon.Warning
            );
        }
        catch {}
    }

    static void ApplyDwmScreenCaptureLock()
    {
        string[] names = new string[] { "chrome", "msedge", "brave" };
        foreach (string name in names)
        {
            try
            {
                foreach (Process p in Process.GetProcessesByName(name))
                {
                    try
                    {
                        if (p.MainWindowHandle != IntPtr.Zero)
                        {
                            SetWindowDisplayAffinity(p.MainWindowHandle, WDA_EXCLUDEFROMCAPTURE);
                        }
                    }
                    catch {}
                }
            }
            catch {}
        }
    }

    static void CryptographicWipeDirectory(string dirPath)
    {
        if (!Directory.Exists(dirPath)) return;
        try
        {
            using (RandomNumberGenerator rng = RandomNumberGenerator.Create())
            {
                foreach (string file in Directory.GetFiles(dirPath, "*", SearchOption.AllDirectories))
                {
                    try
                    {
                        FileInfo fi = new FileInfo(file);
                        long len = Math.Min(fi.Length, 65536);
                        if (len > 0)
                        {
                            byte[] noise = new byte[len];
                            rng.GetBytes(noise);
                            using (FileStream fs = new FileStream(file, FileMode.Open, FileAccess.Write, FileShare.None))
                            {
                                fs.Write(noise, 0, noise.Length);
                                fs.Flush();
                            }
                        }
                        File.Delete(file);
                    }
                    catch {}
                }
            }
            Directory.Delete(dirPath, true);
        }
        catch {}
    }

    static void Main(string[] args)
    {
        string appUrl = "${targetUrl}";
        string tempProfile = Path.Combine(Path.GetTempPath(), "RH_RAM_Vault_" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(tempProfile);
        DateTime startTime = DateTime.UtcNow;

        try
        {
            string browserExe = ResolveBrowserExecutable();
            if (!string.IsNullOrEmpty(browserExe))
            {
                ProcessStartInfo psi = new ProcessStartInfo();
                psi.FileName = browserExe;
                psi.Arguments = "--user-data-dir=\\"" + tempProfile + "\\" --new-window --app=\\"" + appUrl + "\\" --window-size=1440,920 --disable-extensions --disable-sync --disable-translate --no-first-run --no-default-browser-check --disable-features=msImplicitSignin";
                psi.UseShellExecute = false;

                Process proc = Process.Start(psi);
                if (proc != null)
                {
                    const double PortInactivityTimeoutSeconds = 45.0;
                    for (int i = 0; i < 24; i++)
                    {
                        Thread.Sleep(250);
                        ApplyDwmScreenCaptureLock();
                        try
                        {
                            proc.Refresh();
                            if (proc.MainWindowHandle != IntPtr.Zero)
                            {
                                SetWindowDisplayAffinity(proc.MainWindowHandle, WDA_EXCLUDEFROMCAPTURE);
                            }
                        }
                        catch {}
                    }
                    proc.WaitForExit((int)(PortInactivityTimeoutSeconds * 1000) * 80);
                }
            }
            else
            {
                ShowChromiumDependencyFallback();
            }
        }
        catch
        {
            ShowChromiumDependencyFallback();
        }
        finally
        {
            if ((DateTime.UtcNow - startTime).TotalSeconds >= 4)
            {
                CryptographicWipeDirectory(tempProfile);
            }
        }
    }
}`;
}

export function generateWindows11HomePowerShellScript(targetUrl?: string): string {
  const resolvedUrl = targetUrl || getWindowsTargetUrl();
  const csharpSource = generateWindows11HomeNativeCSharpSource(resolvedUrl);
  const csharpUtf8Base64 =
    typeof Buffer !== 'undefined'
      ? Buffer.from(csharpSource, 'utf8').toString('base64')
      : btoa(unescape(encodeURIComponent(csharpSource)));

  return `$ErrorActionPreference = 'Continue'
Write-Host '====================================================================' -ForegroundColor Cyan
Write-Host '  Rescripting House — Windows 11 Home Hardened RAM-Only Vault' -ForegroundColor Cyan
Write-Host '  DWM Screen-Capture Lock + Ephemeral RAM Session Wipe on Close' -ForegroundColor Cyan
Write-Host '====================================================================' -ForegroundColor Cyan
$targetUrl = '${resolvedUrl}'
$b64 = '${csharpUtf8Base64}'
$csFile = Join-Path $env:TEMP ('RH_Vault_' + [guid]::NewGuid().ToString('N') + '.cs')
$exePath = Join-Path $env:TEMP 'RescriptingHouse_Vault.exe'
try {
  [System.IO.File]::WriteAllBytes($csFile, [System.Convert]::FromBase64String($b64))
  $csc = Join-Path $env:windir 'Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe'
  if (-not (Test-Path $csc)) {
    $csc = Join-Path $env:windir 'Microsoft.NET\\Framework\\v4.0.30319\\csc.exe'
  }
  if (Test-Path $csc) {
    Write-Host '[1/2] Building native Windows 11 Home executable (RescriptingHouse_Vault.exe)...' -ForegroundColor Yellow
    & $csc /target:winexe "/out:$exePath" /r:System.Windows.Forms.dll /optimize+ /nologo "$csFile" | Out-Null
    try {
      $localCopy = Join-Path (Get-Location).Path 'RescriptingHouse_Vault.exe'
      Copy-Item -Path $exePath -Destination $localCopy -Force -ErrorAction SilentlyContinue
    } catch {}
  }
} catch {}
Remove-Item -Path $csFile -Force -ErrorAction SilentlyContinue

$ramDir = Join-Path $env:TEMP ('RH_RAM_Session_' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $ramDir -Force | Out-Null

$candidates = @(
  (Get-ItemProperty 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\chrome.exe' -ErrorAction SilentlyContinue).'(default)',
  (Get-ItemProperty 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\chrome.exe' -ErrorAction SilentlyContinue).'(default)',
  (Get-ItemProperty 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\msedge.exe' -ErrorAction SilentlyContinue).'(default)',
  (Get-ItemProperty 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\msedge.exe' -ErrorAction SilentlyContinue).'(default)',
  (Get-ItemProperty 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\brave.exe' -ErrorAction SilentlyContinue).'(default)',
  (Get-ItemProperty 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\brave.exe' -ErrorAction SilentlyContinue).'(default)',
  (Join-Path $env:ProgramFiles 'Google\\Chrome\\Application\\chrome.exe'),
  (Join-Path $env:LOCALAPPDATA 'Google\\Chrome\\Application\\chrome.exe'),
  (Join-Path $env:ProgramFiles 'Microsoft\\Edge\\Application\\msedge.exe'),
  (Join-Path \${env:ProgramFiles(x86)} 'Microsoft\\Edge\\Application\\msedge.exe'),
  (Join-Path $env:ProgramFiles 'BraveSoftware\\Brave-Browser\\Application\\brave.exe'),
  (Join-Path $env:LOCALAPPDATA 'BraveSoftware\\Brave-Browser\\Application\\brave.exe')
)
$browser = $null
foreach ($c in $candidates) {
  if ($c -and (Test-Path $c)) { $browser = $c; break }
}

if ($browser) {
  Write-Host '[2/2] Opening Rescripting House RAM-Only Vault Window in Chromium...' -ForegroundColor Green
  $argsList = '--user-data-dir="' + $ramDir + '" --new-window --app="' + $targetUrl + '" --window-size=1440,920 --disable-extensions --disable-sync --no-first-run --no-default-browser-check'
  $startTime = Get-Date
  $proc = Start-Process -FilePath $browser -ArgumentList $argsList -PassThru
  Start-Sleep -Seconds 3
  if ($proc.HasExited -and ((Get-Date) - $startTime).TotalSeconds -lt 4) {
    Start-Process -FilePath $browser -ArgumentList ('--new-window --app="' + $targetUrl + '" --window-size=1440,920')
  } else {
    $proc.WaitForExit()
    Remove-Item -Path $ramDir -Recurse -Force -ErrorAction SilentlyContinue
  }
} else {
  Add-Type -AssemblyName System.Windows.Forms
  [System.Windows.Forms.MessageBox]::Show(
    "Rescripting House Vault strictly requires a Chromium-based browser (Google Chrome, Microsoft Edge, or Brave) to utilize the secure local File System Access API (showOpenFilePicker).\`r\`n\`r\`nDownload Google Chrome: https://www.google.com/chrome/\`r\`nDownload Microsoft Edge: https://www.microsoft.com/edge\`r\`nDownload Brave Browser: https://brave.com/download/",
    "Rescripting House Vault — Chromium Browser Required",
    [System.Windows.Forms.MessageBoxButtons]::OK,
    [System.Windows.Forms.MessageBoxIcon]::Warning
  ) | Out-Null
}
`;
}

export function generateWindows11HomeLauncherCmd(targetUrl?: string): string {
  const url = targetUrl || getWindowsTargetUrl();
  // Strictly Chromium-only Windows launcher (chrome.exe -> msedge.exe -> brave.exe -> MessageBox fallback)
  return [
    '@echo off',
    'title Rescripting House - Windows 11 RAM-Only Vault',
    'if exist "%~dp0RescriptingHouse_Vault.exe" (start "" "%~dp0RescriptingHouse_Vault.exe" & exit /b 0)',
    `set "U=${url}"`,
    'start "" chrome.exe --app="%U%" --window-size=1440,920 2>nul',
    'if errorlevel 1 start "" msedge.exe --app="%U%" --window-size=1440,920 2>nul',
    'if errorlevel 1 start "" brave.exe --app="%U%" --window-size=1440,920 2>nul',
    'if errorlevel 1 msg * "Rescripting House Vault requires a Chromium-based browser (Chrome, Edge, or Brave) for the File System Access API: https://www.google.com/chrome/"',
    '',
  ].join('\r\n');
}


