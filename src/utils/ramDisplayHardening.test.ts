import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  AUTH_BACKOFF_SCHEDULE_MS,
  computeAuthBackoffDelayMs,
  decryptVaultEnvelope,
  encryptVaultState,
  extractDomInputToUtf8Bytes,
  getActiveSessionCryptoKey,
  getAuthBackoffStatus,
  getSessionKeyCustodyAuditState,
  initializeNonExtractableSessionKey,
  recordAuthFailure,
  resetAuthBackoff,
  sealBytesWithNonExtractableSessionKey,
  unsealBytesWithNonExtractableSessionKey,
  zeroizeSessionKeyCustody,
  zeroizeVaultBytes,
} from './quantumCrypto.ts';
import {
  consumeSealedModalDraftAfterUnlock,
  getEphemeralDraftVaultAuditState,
  sealActiveModalDraftBeforeLock,
  wipeSealedModalDraftCapsule,
} from './ephemeralModalDraftVault.ts';
import { wipeInMemoryFileSyncStateOnLock } from './fileSync.ts';
import {
  clearDomTextSelection,
  getActiveEphemeralBlobUrlCount,
  registerEphemeralBlobUrl,
  revokeAllEphemeralBlobUrls,
  revokeEphemeralBlobUrl,
  scrubEphemeralPlaintextExportBuffer,
  wipeClipboardOnVaultLock,
} from './platform.ts';
import {
  MAX_QUICK_PIN_ATTEMPTS,
  armBiometricQuickUnlockAfterFullAuth,
  sealRamOnWindowClose,
  unlockVaultWithBiometrics,
} from './biometricQuickUnlock.ts';

function installMockBrowserGlobals() {
  const store = new Map<string, string>();
  const mockLocalStorage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(idx: number) {
      return Array.from(store.keys())[idx] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
  const revokedUrls: string[] = [];
  const clipboardWrites: string[] = [];
  let selectionCleared = false;

  const prevWindow = (globalThis as any).window;
  const prevNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const prevRevokeObjectURL = URL.revokeObjectURL;

  (globalThis as any).window = {
    localStorage: mockLocalStorage,
    sessionStorage: mockLocalStorage,
    dispatchEvent: () => true,
    getSelection: () => ({
      removeAllRanges: () => {
        selectionCleared = true;
      },
    }),
    navigator: {
      clipboard: {
        writeText: async (text: string) => {
          clipboardWrites.push(text);
        },
      },
    },
  };
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: (globalThis as any).window.navigator,
  });
  URL.revokeObjectURL = (url: string) => {
    revokedUrls.push(url);
  };

  return {
    store,
    revokedUrls,
    clipboardWrites,
    isSelectionCleared: () => selectionCleared,
    restore() {
      if (prevWindow === undefined) {
        delete (globalThis as any).window;
      } else {
        (globalThis as any).window = prevWindow;
      }
      if (prevNavigator) {
        Object.defineProperty(globalThis, 'navigator', prevNavigator);
      } else {
        delete (globalThis as any).navigator;
      }
      URL.revokeObjectURL = prevRevokeObjectURL;
    },
  };
}

test('Pass 76: Non-extractable WebCrypto Session Key Custody blocks exportKey and scrubs cleanly', async () => {
  zeroizeSessionKeyCustody();
  const rawMaterial = new Uint8Array(32);
  globalThis.crypto.getRandomValues(rawMaterial);
  const key = await initializeNonExtractableSessionKey(rawMaterial, { zeroizeInput: true });

  assert.ok(key, 'Expected a non-extractable CryptoKey to be initialized');
  assert.equal(key.extractable, false, 'Session CryptoKey MUST be non-extractable');
  assert.equal(getActiveSessionCryptoKey(), key);

  // Input raw material buffer must have been immediately scrubbed
  assert.equal(
    rawMaterial.every((b) => b === 0),
    true,
    'Raw 32-byte key material must be scrubbed immediately after importKey'
  );

  // Attempting to export the key must reject at the WebCrypto boundary
  await assert.rejects(
    async () => {
      await globalThis.crypto.subtle.exportKey('raw', key);
    },
    /extractable|not extractable|InvalidAccessError/i
  );

  const auditBefore = getSessionKeyCustodyAuditState();
  assert.equal(auditBefore.hasNonExtractableKey, true);
  assert.equal(auditBefore.extractable, false);

  zeroizeSessionKeyCustody();
  const auditAfter = getSessionKeyCustodyAuditState();
  assert.equal(auditAfter.hasNonExtractableKey, false);
  assert.equal(auditAfter.extractable, null);
  assert.equal(getActiveSessionCryptoKey(), null);
  assert.ok(auditAfter.sessionCustodyEpoch > auditBefore.sessionCustodyEpoch);
});

test('Pass 76: Dual-pass random-then-zero RAM scrubbing wipes small and >64KB buffers completely', () => {
  const smallBuf = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]);
  zeroizeVaultBytes(smallBuf);
  assert.equal(smallBuf.every((b) => b === 0), true);

  // Buffer exceeding crypto.getRandomValues 65,536-byte single-call limit
  const largeBuf = new Uint8Array(150_000);
  largeBuf.fill(0x5a);
  zeroizeVaultBytes(largeBuf);
  assert.equal(largeBuf.every((b) => b === 0), true);

  // Export buffer dual-pass scrubber
  const exportBuf = new Uint8Array(70_000);
  exportBuf.fill(0x7f);
  scrubEphemeralPlaintextExportBuffer(exportBuf);
  assert.equal(exportBuf.every((b) => b === 0), true);
});

test('Pass 76: Zero-string DOM secret extraction transfers UTF-8 bytes and synchronously clears input.value', () => {
  const mockInput = { value: '  Sup3r$ecret!Pass-76  ' } as unknown as HTMLInputElement;
  const extracted = extractDomInputToUtf8Bytes(mockInput, { trim: true });

  assert.equal(mockInput.value, '', 'DOM input value must be synchronously wiped immediately');
  assert.equal(new TextDecoder().decode(extracted), 'Sup3r$ecret!Pass-76');

  zeroizeVaultBytes(extracted);
  assert.equal(extracted.every((b) => b === 0), true);
});

test('Pass 76: Monotonic exponential backoff schedule escalates and resists clock rollback', () => {
  resetAuthBackoff();
  assert.deepEqual([...AUTH_BACKOFF_SCHEDULE_MS], [1000, 2000, 4000, 8000, 15000, 30000]);
  assert.equal(computeAuthBackoffDelayMs(0), 0);
  assert.equal(computeAuthBackoffDelayMs(1), 1000);
  assert.equal(computeAuthBackoffDelayMs(2), 2000);
  assert.equal(computeAuthBackoffDelayMs(3), 4000);
  assert.equal(computeAuthBackoffDelayMs(4), 8000);
  assert.equal(computeAuthBackoffDelayMs(5), 15000);
  assert.equal(computeAuthBackoffDelayMs(6), 30000);
  assert.equal(computeAuthBackoffDelayMs(99), 30000);

  const t0 = 50_000;
  const f1 = recordAuthFailure(t0);
  assert.equal(f1.failureCount, 1);
  assert.equal(f1.delayMs, 1000);

  const lockedStatus = getAuthBackoffStatus(t0 + 400);
  assert.equal(lockedStatus.locked, true);
  assert.equal(lockedStatus.remainingMs, 600);

  // Even if time appears to move backwards relative to t0, status remains locked
  const rollbackStatus = getAuthBackoffStatus(t0 - 10_000);
  assert.equal(rollbackStatus.locked, true);
  assert.ok(rollbackStatus.remainingMs >= 1000);

  const unlockedStatus = getAuthBackoffStatus(t0 + 1001);
  assert.equal(unlockedStatus.locked, false);
  assert.equal(unlockedStatus.remainingMs, 0);

  resetAuthBackoff();
  assert.equal(getAuthBackoffStatus(t0 + 2000).failureCount, 0);
});

test('Pass 76: Quick PIN enforces strict 3-strike revocation, uniform non-oracle error text, and backoff', async () => {
  const env = installMockBrowserGlobals();
  try {
    resetAuthBackoff();
    assert.equal(MAX_QUICK_PIN_ATTEMPTS, 3);

    const armed = await armBiometricQuickUnlockAfterFullAuth(
      {
        products: [],
        buyers: [],
        transactions: [],
        experienceLogs: [],
        stockChanges: [],
        categories: [],
        productForms: [],
        strainClassifications: [],
      } as any,
      {
        passwordVerified: true,
        masterPassword: 'CorrectHorseBatteryStaple99!',
        quickPin: '7391',
        leaseDurationHours: 24,
        skipBiometricPrompt: true,
      }
    );
    assert.ok(armed, 'Expected Quick PIN lease to arm successfully');

    // Attempt 1 (wrong PIN): uniform non-oracle message (does NOT leak remaining count)
    await assert.rejects(
      async () => {
        await unlockVaultWithBiometrics({ quickPin: '0000', enforceBackoff: true });
      },
      (err: any) => {
        assert.equal(err?.message, 'Incorrect Quick PIN. Please try again.');
        return true;
      }
    );

    // Immediate rapid retry with enforceBackoff: true must be rate-limited
    await assert.rejects(
      async () => {
        await unlockVaultWithBiometrics({ quickPin: '0000', enforceBackoff: true });
      },
      /Wait \d+s before trying again/i
    );

    // Clear backoff timer to verify strikes 2 and 3 enforce exact 3-strike revocation
    resetAuthBackoff();
    await assert.rejects(
      async () => {
        await unlockVaultWithBiometrics({ quickPin: '1111' });
      },
      (err: any) => {
        assert.equal(err?.message, 'Incorrect Quick PIN. Please try again.');
        return true;
      }
    );

    resetAuthBackoff();
    await assert.rejects(
      async () => {
        await unlockVaultWithBiometrics({ quickPin: '2222' });
      },
      /Maximum Quick PIN attempts \(3\) reached\. Quick PIN revoked/i
    );
  } finally {
    resetAuthBackoff();
    env.restore();
  }
});

test('Pass 76: Ephemeral Blob URL Registry, selection clear, and clipboard wipe execute on lock', () => {
  const env = installMockBrowserGlobals();
  try {
    revokeAllEphemeralBlobUrls();
    assert.equal(getActiveEphemeralBlobUrlCount(), 0);

    registerEphemeralBlobUrl('blob:https://qvault.local/pdf-1');
    registerEphemeralBlobUrl('blob:https://qvault.local/csv-2');
    assert.equal(getActiveEphemeralBlobUrlCount(), 2);

    revokeEphemeralBlobUrl('blob:https://qvault.local/pdf-1');
    assert.equal(getActiveEphemeralBlobUrlCount(), 1);
    assert.ok(env.revokedUrls.includes('blob:https://qvault.local/pdf-1'));

    // sealRamOnWindowClose must revoke remaining Blob URLs, clear DOM selection, and wipe clipboard
    sealRamOnWindowClose();
    assert.equal(getActiveEphemeralBlobUrlCount(), 0);
    assert.ok(env.revokedUrls.includes('blob:https://qvault.local/csv-2'));
    assert.equal(env.isSelectionCleared(), true);
    assert.ok(env.clipboardWrites.includes(''));

    // Direct helper smoke checks
    clearDomTextSelection();
    wipeClipboardOnVaultLock();
  } finally {
    env.restore();
  }
});

test('Pass 76: Cross-platform source contracts enforce uncontrolled inputs, double-buffered teardown, CSP, WebView2 lockdown, and Android display isolation', () => {
  const root = process.cwd();
  const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');

  // 1. Uncontrolled zero-string inputs + eye reveal toggles in login & export modals
  const lockGate = read('src/components/VaultLockGateModal.tsx');
  assert.ok(lockGate.includes('extractDomInputToUtf8Bytes'));
  assert.ok(lockGate.includes('passwordInputRef'));
  assert.ok(lockGate.includes('autoCapitalize="none"'));
  assert.ok(lockGate.includes('autoComplete="one-time-code"'));
  assert.ok(lockGate.includes('data-masked={'));
  assert.ok(!lockGate.includes('useState<string>(\'\')') || !lockGate.includes('setPasswordInput'));

  const plainExport = read('src/components/FullVaultPlainTextExportModal.tsx');
  assert.ok(plainExport.includes('masterPasswordInputRef'));
  assert.ok(plainExport.includes('extractDomInputToUtf8Bytes'));

  const stockPdf = read('src/components/StockPdfModal.tsx');
  assert.ok(stockPdf.includes('exportPasswordInputRef'));
  assert.ok(stockPdf.includes('extractDomInputToUtf8Bytes'));
  assert.ok(stockPdf.includes('registerEphemeralBlobUrl'));

  // 2. Synchronous double-buffered flushSync React Fiber teardown in App.tsx
  const appTsx = read('src/App.tsx');
  assert.ok(appTsx.includes("from 'react-dom'"));
  assert.ok(appTsx.includes('flushSync('));
  assert.ok(appTsx.includes('setLockTeardownGeneration'));
  assert.ok(appTsx.includes('zeroizeSessionKeyCustody'));
  assert.ok(appTsx.includes('wipeClipboardOnVaultLock'));
  assert.ok(appTsx.includes('revokeAllEphemeralBlobUrls'));

  // 3. CSP on index.html and Windows loopback host
  const indexHtml = read('index.html');
  assert.ok(indexHtml.includes('Content-Security-Policy'));
  assert.ok(indexHtml.includes("object-src 'none'"));

  const launcherCs = read('Launcher.cs');
  assert.ok(launcherCs.includes('VirtualLock'));
  assert.ok(launcherCs.includes('VirtualUnlock'));
  assert.ok(launcherCs.includes('RtlZeroMemory'));
  assert.ok(launcherCs.includes('AreDevToolsEnabled'));
  assert.ok(launcherCs.includes('IsPasswordAutosaveEnabled'));
  assert.ok(launcherCs.includes('IsGeneralAutofillEnabled'));
  assert.ok(launcherCs.includes('X-Frame-Options'));
  assert.ok(launcherCs.includes('Content-Security-Policy'));

  const winBuilder = read('scripts/build_windows_exe.mjs');
  assert.ok(winBuilder.includes('Content-Security-Policy'));
  assert.ok(winBuilder.includes('X-Frame-Options'));

  // 4. Android anti-overlay, recents screenshot suppression, clipboard wipe, IME hardening, dual-pass zeroize
  const manifest = read('android/app/src/main/AndroidManifest.xml');
  assert.ok(manifest.includes('android.permission.HIDE_OVERLAY_WINDOWS'));
  assert.ok(!manifest.includes('android.permission.INTERNET'));

  const mainActivity = read('android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt');
  assert.ok(mainActivity.includes('setRecentsScreenshotEnabled(false)'));
  assert.ok(mainActivity.includes('setHideOverlayWindows(true)'));
  assert.ok(mainActivity.includes('filterTouchesWhenObscured = true'));
  assert.ok(mainActivity.includes('clearDeviceClipboardBestEffort'));

  const themeKt = read('android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt');
  assert.ok(themeKt.includes('autoCorrectEnabled = false'));
  assert.ok(themeKt.includes('noMicrophoneKey'));

  const cryptoKt = read('android/app/src/main/java/com/rescriptinghouse/apothecary/crypto/NativeQuantumCrypto.kt');
  assert.ok(cryptoKt.includes('secureRandom.nextBytes(buf)'));
  assert.ok(cryptoKt.includes('Dual-pass RAM scrubbing'));

  // 5. Pass 80 (Spec Pass 76) OS Isolation, Process DACL, Affinity Watchdog, COOP/COEP, Android 14/15 & Biometric Strong contracts
  assert.ok(launcherCs.includes('HardenCurrentProcessDacl'));
  assert.ok(launcherCs.includes('SetSecurityInfo'));
  assert.ok(launcherCs.includes('SetProcessMitigationPolicy'));
  assert.ok(launcherCs.includes('ProcessExtensionPointDisablePolicy'));
  assert.ok(launcherCs.includes('GetWindowDisplayAffinity'));
  assert.ok(launcherCs.includes('DisplayAffinityWatchdogLoop'));
  assert.ok(launcherCs.includes('affinity-tamper-seal'));
  assert.ok(launcherCs.includes('RtlSecureZeroMemoryManaged'));
  assert.ok(launcherCs.includes('res.Headers["Cross-Origin-Embedder-Policy"] = "require-corp"'));
  assert.ok(launcherCs.includes('res.Headers["Cross-Origin-Opener-Policy"] = "same-origin"'));
  assert.ok(launcherCs.includes('res.Headers["Cross-Origin-Resource-Policy"] = "same-origin"'));

  assert.ok(winBuilder.includes('Cross-Origin-Embedder-Policy: require-corp'));
  assert.ok(winBuilder.includes('Cross-Origin-Opener-Policy: same-origin'));
  assert.ok(winBuilder.includes('Cross-Origin-Resource-Policy: same-origin'));

  const mainTsx = read('src/main.tsx');
  assert.ok(mainTsx.includes('affinity-tamper-seal'));
  assert.ok(mainTsx.includes('rh-host-affinity-tampered'));
  assert.ok(appTsx.includes('rh-host-affinity-tampered'));
  assert.ok(appTsx.includes('setSelectedBrandFilter(\'\')'));
  assert.ok(appTsx.includes('setSelectedStrainFilter(\'\')'));

  assert.ok(manifest.includes('android:memtagMode="async"'));
  assert.ok(mainActivity.includes('addScreenRecordingCallback'));
  assert.ok(mainActivity.includes('removeScreenRecordingCallback'));
  assert.ok(mainActivity.includes('SCREEN_RECORDING_STATE_VISIBLE'));
  assert.ok(mainActivity.includes('lockVaultImmediatelyOnScreenRecording'));
  assert.ok(mainActivity.includes('ACCESSIBILITY_DATA_SENSITIVE_YES'));
  assert.ok(mainActivity.includes('getOrCreateBiometricStrongSecretKey'));
  assert.ok(mainActivity.includes('setInvalidatedByBiometricEnrollment(true)'));
  assert.ok(mainActivity.includes('AUTH_BIOMETRIC_STRONG'));
  assert.ok(mainActivity.includes('BiometricManager.Authenticators.BIOMETRIC_STRONG'));
  assert.ok(mainActivity.includes('KeyPermanentlyInvalidatedException'));

  assert.ok(themeKt.includes('InterceptPlatformTextInput'));
  assert.ok(themeKt.includes('IME_FLAG_NO_PERSONALIZED_LEARNING'));
  assert.ok(themeKt.includes('IME_FLAG_NO_EXTRACT_UI'));

  // 6. Visual/GPU stability invariant: will-change count in src/index.css strictly locked at 4
  const indexCss = read('src/index.css');
  const willChangeMatches = indexCss.match(/will-change:/g) || [];
  assert.equal(willChangeMatches.length, 4, 'src/index.css must retain strictly 4 will-change declarations');
});

test('Pass 80: Envelope v4 encrypt/decrypt binds active DEK to non-extractable CryptoKey and seals/unseals RAM bytes until lock', async () => {
  zeroizeSessionKeyCustody();
  const sampleState = {
    version: 2,
    products: [{ id: 'p-80', name: 'Test Emerald Cultivar' }],
    logs: [],
    categories: [],
    customers: [],
    transactions: [],
  } as any;

  const envelope = await encryptVaultState(sampleState, {
    password: 'Pass80!ZeroTrust#VaultKey',
    kdfLevel: 'standard',
    isMobile: true,
    skipAntiRollbackRecord: true,
  });

  const keyAfterEncrypt = getActiveSessionCryptoKey();
  assert.ok(keyAfterEncrypt, 'encryptVaultState must bind active DEK into non-extractable CryptoKey');
  assert.equal(keyAfterEncrypt.extractable, false);
  await assert.rejects(() => globalThis.crypto.subtle.exportKey('raw', keyAfterEncrypt));

  zeroizeSessionKeyCustody();
  assert.equal(getActiveSessionCryptoKey(), null);

  const decrypted = await decryptVaultEnvelope(envelope, {
    password: 'Pass80!ZeroTrust#VaultKey',
    skipAntiRollbackCheck: true,
  });
  assert.equal(decrypted.state.products[0].name, 'Test Emerald Cultivar');

  const keyAfterDecrypt = getActiveSessionCryptoKey();
  assert.ok(keyAfterDecrypt, 'decryptVaultEnvelope must bind active DEK into non-extractable CryptoKey');
  assert.equal(keyAfterDecrypt.extractable, false);

  // Seal/unseal arbitrary RAM bytes under the non-extractable session key with AAD binding
  const secretBytes = new TextEncoder().encode('ephemeral-scroll-draft-80');
  const aadBytes = new TextEncoder().encode('RH_TEST_AAD_80');
  const wrongAadBytes = new TextEncoder().encode('RH_WRONG_AAD_80');
  const sealed = await sealBytesWithNonExtractableSessionKey(secretBytes, aadBytes);
  assert.ok(sealed.iv.byteLength === 12 && sealed.ciphertext.byteLength > 0);
  const unsealed = await unsealBytesWithNonExtractableSessionKey(
    sealed.iv,
    sealed.ciphertext,
    aadBytes
  );
  assert.equal(new TextDecoder().decode(unsealed), 'ephemeral-scroll-draft-80');
  zeroizeVaultBytes(unsealed, secretBytes);

  // Wrong AAD must fail GCM authentication
  await assert.rejects(
    async () => {
      await unsealBytesWithNonExtractableSessionKey(
        sealed.iv,
        sealed.ciphertext,
        wrongAadBytes
      );
    }
  );

  // After lock teardown, non-extractable session key is revoked and unsealing rejects
  zeroizeSessionKeyCustody();
  await assert.rejects(
    async () => {
      await unsealBytesWithNonExtractableSessionKey(
        sealed.iv,
        sealed.ciphertext,
        aadBytes
      );
    },
    /revoked|unavailable/i
  );
  zeroizeVaultBytes(aadBytes, wrongAadBytes);
});

test('Pass 80: Ephemeral modal draft fallback key & fileSync memory state wipe cleanly on lock', async () => {
  wipeSealedModalDraftCapsule();
  wipeInMemoryFileSyncStateOnLock();
  assert.equal(getEphemeralDraftVaultAuditState().hasSealedCapsule, false);
  assert.equal(getEphemeralDraftVaultAuditState().hasNonExtractableFallbackKey, false);

  // Seal without password to exercise isolated fallback key path
  const ok = sealActiveModalDraftBeforeLock({
    workspace: {
      activePage: 'products',
      activeView: 'dashboard',
      activeProductId: null,
      modalKind: 'none',
      workspaceScrollTop: 140,
      windowScrollTop: 0,
      modalScrollTop: 0,
    },
    password: '',
  });
  assert.equal(ok, true);

  // Allow microtask non-extractable fallback key mirror import to settle
  await new Promise((r) => setTimeout(r, 25));
  const auditArmed = getEphemeralDraftVaultAuditState();
  assert.equal(auditArmed.hasSealedCapsule, true);
  assert.equal(auditArmed.hasNonExtractableFallbackKey, true);

  // Consuming or wiping must clear both capsule and non-extractable fallback key
  const restored = consumeSealedModalDraftAfterUnlock('');
  assert.ok(restored);
  assert.equal(restored.workspace.workspaceScrollTop, 140);
  const auditAfterConsume = getEphemeralDraftVaultAuditState();
  assert.equal(auditAfterConsume.hasSealedCapsule, false);
  assert.equal(auditAfterConsume.hasRawFallbackKey, false);
  assert.equal(auditAfterConsume.hasNonExtractableFallbackKey, false);

  wipeInMemoryFileSyncStateOnLock();
});

test('Pass 88: FileSyncDiagnosticsModal & SettingsView enforce zero-string DOM secret capture, workspace modal registration, and lock cleanup', () => {
  const root = process.cwd();
  const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');

  const diagModal = read('src/components/FileSyncDiagnosticsModal.tsx');
  assert.ok(!diagModal.includes('diagMasterPassword'), 'FileSyncDiagnosticsModal must not keep password in React useState');
  assert.ok(!diagModal.includes('setDiagMasterPassword'), 'FileSyncDiagnosticsModal must not keep password setter in React useState');
  assert.ok(diagModal.includes('masterPasswordInputRef'));
  assert.ok(diagModal.includes('extractDomInputToUtf8Bytes'));
  assert.ok(diagModal.includes('zeroizeVaultBytes'));
  assert.ok(diagModal.includes('useRegisterWorkspaceModal(isOpen)'));
  assert.ok(diagModal.includes('registerEphemeralStagingBufferScrubber'));
  assert.ok(diagModal.includes('isVaultLocked'));
  assert.ok(diagModal.includes('autoCapitalize="none"'));
  assert.ok(!diagModal.includes('autoCapitalize="off"'));

  const appTsx = read('src/App.tsx');
  assert.ok(appTsx.includes('<FileSyncDiagnosticsModal isVaultLocked={isVaultLocked} />'));

  const settingsView = read('src/components/SettingsView.tsx');
  assert.ok(!settingsView.includes('diagExportMasterPassword'), 'SettingsView must not keep diagnostics export password in React useState');
  assert.ok(!settingsView.includes('setDiagExportMasterPassword'), 'SettingsView must not keep diagnostics export password setter in React useState');
  assert.ok(settingsView.includes('diagExportPasswordInputRef'));
  assert.ok(settingsView.includes('extractDomInputToUtf8Bytes'));
  assert.ok(settingsView.includes('zeroizeVaultBytes'));
  assert.ok(settingsView.includes('registerEphemeralStagingBufferScrubber'));
  assert.ok(!settingsView.includes('autoCapitalize="off"'));

  const fileSync = read('src/utils/fileSync.ts');
  assert.ok(fileSync.includes('verifyMasterPasswordForPlaintextExport(\n  masterPasswordInput: string | Uint8Array'));
  assert.ok(fileSync.includes("exportFileSyncDiagnosticsDump(\n  format: 'txt' | 'json',\n  masterPasswordInput?: string | Uint8Array"));
  assert.ok(fileSync.includes("copyFileSyncDiagnosticsToClipboard(\n  _format?: 'txt' | 'json',\n  masterPasswordInput?: string | Uint8Array"));
});

test('Pass 88: Native Kotlin Android enforces ScrubbableSecretCharBuffer, Master Password backoff, and screen-recording Quick PIN revocation', () => {
  const root = process.cwd();
  const mainActivity = fs.readFileSync(
    path.join(root, 'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'),
    'utf8'
  );

  // Zero immutable String secret states in lock screen and settings
  assert.ok(!mainActivity.includes('var password by remember { mutableStateOf("") }'));
  assert.ok(!mainActivity.includes('var confirmPassword by remember { mutableStateOf("") }'));
  assert.ok(!mainActivity.includes('var quickPin by remember { mutableStateOf("") }'));
  assert.ok(!mainActivity.includes('var llmExportPasswordDraft by remember { mutableStateOf("") }'));
  assert.ok(!mainActivity.includes('var incomingEncryptedPasswordDraft by remember { mutableStateOf("") }'));

  // Scrubbable CharArray buffer + ON_STOP lifecycle scrubbing
  assert.ok(mainActivity.includes('class ScrubbableSecretCharBuffer'));
  assert.ok(mainActivity.includes('NativeQuantumCrypto.zeroizeChars'));
  assert.ok(mainActivity.includes('Lifecycle.Event.ON_STOP'));

  // Monotonic Master Password exponential backoff schedule matching Web/Desktop
  assert.ok(mainActivity.includes('AUTH_BACKOFF_SCHEDULE_MS_KT = longArrayOf(1000L, 2000L, 4000L, 8000L, 15000L, 30000L)'));
  assert.ok(mainActivity.includes('class NativeMasterPasswordBackoffController'));
  assert.ok(mainActivity.includes('SystemClock.elapsedRealtime()'));

  // Active screen recording revokes armed AndroidKeyStore Quick PIN / biometric lease in addition to sealing RAM
  const screenRecMatch = mainActivity.match(/fun lockVaultImmediatelyOnScreenRecording\([\s\S]*?\n\s*\}/);
  assert.ok(screenRecMatch, 'Expected lockVaultImmediatelyOnScreenRecording() in MainActivity.kt');
  assert.ok(
    screenRecMatch[0].includes('revokeQuickPinAndSealRam()'),
    'lockVaultImmediatelyOnScreenRecording() must revoke Quick PIN / biometric lease'
  );
  assert.ok(
    screenRecMatch[0].includes('isQuickPinArmed = false'),
    'lockVaultImmediatelyOnScreenRecording() must disarm isQuickPinArmed state'
  );

  // Locked visual invariant: pinned Android bottom nav spring constants untouched
  const themeKt = fs.readFileSync(
    path.join(root, 'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'),
    'utf8'
  );
  assert.ok(themeKt.includes('kPos = 420f') && themeKt.includes('cPos = 41f'));
});

test('Pass 88: Windows PE32+ loopback server enforces Origin/Sec-Fetch-Site validation, SHA-256 script CSP, and Launcher.cs fixes reflection bug', async () => {
  const { createHash } = await import('node:crypto');
  const root = process.cwd();
  const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');

  const winBuilder = read('scripts/build_windows_exe.mjs');
  assert.ok(!winBuilder.includes("script-src 'self' 'unsafe-inline'"), 'Windows EXE CSP must not allow unsafe-inline in script-src');
  assert.ok(winBuilder.includes("script-src 'self' 'sha256-${earlyBootstrapSha256}' 'sha256-${payloadLoaderSha256}' blob:"));
  assert.ok(winBuilder.includes("markLabel('origin_scan_loop')"));
  assert.ok(winBuilder.includes("markLabel('check_localhost_origin')"));
  assert.ok(winBuilder.includes("markLabel('sec_fetch_scan_loop')"));
  assert.ok(winBuilder.includes("markLabel('check_sec_fetch_same')"));
  assert.ok(winBuilder.includes("markLabel('check_sec_fetch_same_origin')"));
  assert.ok(winBuilder.includes('if (textVirtSize > SECT_ALIGN)'));
  assert.ok(!winBuilder.includes('#003824'), 'Embedded Windows HTML must not contain legacy #003824 token');
  assert.ok(!winBuilder.includes('(v2.6.1)'), 'Embedded Windows HTML must not contain stale v2.6.1 title');

  const launcherCs = read('Launcher.cs');
  assert.ok(!launcherCs.includes('typeof(Program).GetMethod'), 'Launcher.cs must not reference nonexistent Program class');
  assert.ok(launcherCs.includes('typeof(Launcher).GetMethod'));
  assert.ok(launcherCs.includes('Pass88RamCacheLoginSurfaceAndWindowsIsolationHardening = true'));
  assert.ok(
    launcherCs.includes('!String.Equals(secFetchSite, "same-origin"') &&
      launcherCs.includes('!String.Equals(secFetchSite, "same-site"') &&
      launcherCs.includes('!String.Equals(secFetchSite, "none"')
  );

  // Verify built standalone Windows HTML bundle has matching SHA-256 hashes if present
  const builtHtmlPath = path.join(root, 'public/RescriptingHouse_Vault_App.html');
  if (fs.existsSync(builtHtmlPath)) {
    const html = fs.readFileSync(builtHtmlPath, 'utf8');
    const cspMatch = html.match(/http-equiv="Content-Security-Policy"\s+content="([^"]+)"/);
    assert.ok(cspMatch, 'Built Windows HTML must contain CSP meta tag');
    assert.ok(!cspMatch[1].includes("script-src 'self' 'unsafe-inline'"));

    const executableScripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
    assert.equal(executableScripts.length, 2, 'Expected exactly 2 inline executable <script> blocks in Windows HTML bundle');
    for (const body of executableScripts) {
      const digest = createHash('sha256').update(body, 'utf8').digest('base64');
      assert.ok(
        cspMatch[1].includes(`'sha256-${digest}'`),
        `CSP meta tag must authorize exact SHA-256 hash 'sha256-${digest}' for embedded inline script`
      );
    }
  }
});


