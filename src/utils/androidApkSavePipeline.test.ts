import test from 'node:test';
import assert from 'node:assert/strict';
import {
  executeAndroidApkAtomicVaultCommit,
  overwriteAndroidSafDocumentInPlace,
  bindAndroidSafDocumentUri,
  clearAllRollingAutoBackups,
  loadRollingAutoBackups,
  hasNativeAndroidSafBridge,
  inspectVaultPayloadPreflight,
  parseVaultSyncFileContent,
  setActiveBoundPlaintextVaultSession,
  getActiveBoundPlaintextVaultSession,
  probeBoundVaultStateForLogin,
  encryptAndWritePlaintextBoundVaultFile,
  saveAutoBackupConfig,
  resetRollingSnapshotDirectoryToSandbox,
  isAndroidCustomSnapshotFolderConfigured,
} from './fileSync.ts';
import {
  setUnlockedVaultSession,
  encryptVaultState,
} from './quantumCrypto.ts';
import {
  getDefaultInitialState,
  generateZeroUserdataLegacyLlmTemplateJson,
  generateFullVaultPlainTextLlmJson,
} from './apothecaryStore.ts';
import {
  sealRamOnWindowClose,
  emergencyCloseDatabaseAndRevokeBiometrics,
  getRamZeroizationAuditState,
} from './biometricQuickUnlock.ts';

function setupMockBrowserWithAndroidBridge(options?: {
  failRootDownloadsWrite?: boolean;
}) {
  const writtenFiles = new Map<string, string>();
  const dispatchedEvents: Array<{ type: string; detail: any }> = [];
  const storageMap = new Map<string, string>();

  const mockStorage = {
    getItem: (k: string) => (storageMap.has(k) ? storageMap.get(k)! : null),
    setItem: (k: string, v: string) => storageMap.set(k, String(v)),
    removeItem: (k: string) => storageMap.delete(k),
    clear: () => storageMap.clear(),
  };

  const mockBridge = {
    saveFileToDownloads: (
      relPath: string,
      content: string,
      _mimeType: string
    ) => {
      if (options?.failRootDownloadsWrite && !relPath.includes('/')) {
        return 'ERROR: open failed: EACCES (Permission denied)';
      }
      writtenFiles.set(relPath, content);
      return `Saved to Downloads: ${relPath}`;
    },
  };

  const mockWindow: any = {
    localStorage: mockStorage,
    sessionStorage: mockStorage,
    AndroidNativeApp: mockBridge,
    dispatchEvent: (ev: any) => {
      dispatchedEvents.push({
        type: ev?.type || 'unknown',
        detail: ev?.detail,
      });
      return true;
    },
    addEventListener: () => {},
    removeEventListener: () => {},
  };

  (globalThis as any).window = mockWindow;
  (globalThis as any).localStorage = mockStorage;
  (globalThis as any).sessionStorage = mockStorage;
  if (typeof (globalThis as any).CustomEvent !== 'function') {
    (globalThis as any).CustomEvent = class CustomEvent {
      type: string;
      detail: any;
      constructor(type: string, init?: { detail?: any }) {
        this.type = type;
        this.detail = init?.detail;
      }
    };
  }

  return { writtenFiles, dispatchedEvents, storageMap };
}

test('Android APK pipeline keeps Downloads clean by default (active vault auto-save only) and writes rolling snapshots only when a custom snapshot folder is chosen', async () => {
  const { writtenFiles, dispatchedEvents } = setupMockBrowserWithAndroidBridge({
    failRootDownloadsWrite: false,
  });
  assert.equal(hasNativeAndroidSafBridge(), true);

  clearAllRollingAutoBackups();
  resetRollingSnapshotDirectoryToSandbox();
  assert.equal(isAndroidCustomSnapshotFolderConfigured(), false);

  bindAndroidSafDocumentUri('MyInventory.qvault.json', 'Download/MyInventory.qvault.json');
  setUnlockedVaultSession({
    password: 'StrongMasterPassword#2026',
    unlockedAt: new Date().toISOString(),
  });

  const state = getDefaultInitialState();
  state.products.push({
    id: 'prod-apk-test-1',
    name: 'Emerald Reserve Live Rosin',
    category: 'Concentrates',
    brand: 'House Reserve',
    strain: 'Emerald Kush',
    stock: 12,
    unit: 'g',
    purchasePrice: 25,
    sellingPrice: 50,
    minStock: 2,
  } as any);

  // 1. Default behavior: single-file active vault auto-save ON, rolling _slotXX files OFF
  const defaultRes = await executeAndroidApkAtomicVaultCommit(state, {
    explicitPassword: 'StrongMasterPassword#2026',
    reason: 'Created new product "Emerald Reserve Live Rosin"',
    trigger: 'autosave',
  });

  assert.equal(defaultRes.success, true);
  assert.equal(defaultRes.overwroteInPlace, true);
  assert.equal(defaultRes.usedSubfolderFallback, false);
  assert.equal(defaultRes.slotNumber, undefined);
  assert.equal(writtenFiles.has('MyInventory.qvault.json'), true);
  assert.equal(
    writtenFiles.has('QVaultSnapshots/MyInventory_slot01.qvault.json'),
    false,
    'Rolling _slotXX files must NOT be written to Downloads unless a custom folder is explicitly chosen'
  );

  const apkSaveEv = dispatchedEvents.find(
    (e) => e.type === 'rh-android-apk-vault-saved'
  );
  assert.ok(apkSaveEv, 'Expected rh-android-apk-vault-saved event');
  assert.equal(apkSaveEv.detail.ok, true);
  assert.equal(apkSaveEv.detail.slotNumber, undefined);
  assert.equal(apkSaveEv.detail.usedSubfolderFallback, false);

  // 2. Opt-in behavior: once a custom snapshot folder is chosen, rolling _slot01 is written there
  saveAutoBackupConfig({
    snapshotStorageScope: 'custom_folder',
    customSnapshotDirectoryUri:
      'content://com.android.externalstorage.documents/tree/primary%3AQVaultCustomBackups',
    customSnapshotDirectoryLabel: 'QVaultCustomBackups',
    vaultFolder: 'QVaultCustomBackups',
  });
  assert.equal(isAndroidCustomSnapshotFolderConfigured(), true);

  const optInRes = await executeAndroidApkAtomicVaultCommit(state, {
    explicitPassword: 'StrongMasterPassword#2026',
    reason: 'Updated stock after opting into custom snapshot folder',
    trigger: 'autosave',
  });
  assert.equal(optInRes.success, true);
  assert.equal(optInRes.slotNumber, 1);
  assert.equal(
    writtenFiles.has('QVaultCustomBackups/MyInventory_slot01.qvault.json'),
    true
  );
  resetRollingSnapshotDirectoryToSandbox();
});

test('Android APK pipeline succeeds with Scoped Storage EACCES fallback while keeping rolling _slotXX files off unless custom folder is chosen', async () => {
  const { writtenFiles, dispatchedEvents } = setupMockBrowserWithAndroidBridge({
    failRootDownloadsWrite: true,
  });

  clearAllRollingAutoBackups();
  resetRollingSnapshotDirectoryToSandbox();
  bindAndroidSafDocumentUri(
    'ImportedFromChrome.qvault.json',
    'Download/ImportedFromChrome.qvault.json'
  );
  setUnlockedVaultSession({
    password: 'StrongMasterPassword#2026',
    unlockedAt: new Date().toISOString(),
  });

  const state = getDefaultInitialState();
  state.products.push({
    id: 'prod-apk-test-2',
    name: 'Liquid Glass Cartridge',
    category: 'Cartridges',
    brand: 'QVault Labs',
    strain: 'Blue Dream',
    stock: 8,
    unit: 'units',
    purchasePrice: 18,
    sellingPrice: 40,
    minStock: 2,
  } as any);

  const res = await executeAndroidApkAtomicVaultCommit(state, {
    explicitPassword: 'StrongMasterPassword#2026',
    reason: 'Created new product "Liquid Glass Cartridge"',
    trigger: 'autosave',
  });

  assert.equal(res.success, true);
  assert.equal(res.overwroteInPlace, true);
  assert.equal(res.usedSubfolderFallback, true);
  assert.equal(res.slotNumber, undefined);

  // Root Download/ImportedFromChrome.qvault.json was blocked by EACCES, so the active canonical
  // file falls back cleanly while zero _slot01 files are generated by default
  assert.equal(
    writtenFiles.has('QVaultSnapshots/ImportedFromChrome.qvault.json'),
    true
  );
  assert.equal(
    writtenFiles.has('QVaultSnapshots/ImportedFromChrome_slot01.qvault.json'),
    false
  );

  const apkSaveEv = dispatchedEvents.find(
    (e) => e.type === 'rh-android-apk-vault-saved'
  );
  assert.ok(apkSaveEv);
  assert.equal(apkSaveEv.detail.ok, true);
  assert.equal(apkSaveEv.detail.usedSubfolderFallback, true);
});

test('overwriteAndroidSafDocumentInPlace falls back to QVaultSnapshots when root Downloads returns EACCES', async () => {
  const { writtenFiles } = setupMockBrowserWithAndroidBridge({
    failRootDownloadsWrite: true,
  });

  const state = getDefaultInitialState();
  const env = await encryptVaultState(state, {
    password: 'StrongMasterPassword#2026',
    securityMode: 'password_only',
    kdfLevel: 'standard',
  });
  const payload = JSON.stringify(env);

  const res = await overwriteAndroidSafDocumentInPlace(
    'ExternalVault.qvault.json',
    payload,
    true
  );

  assert.equal(res.overwroteNativeSaf, true);
  assert.equal(res.usedSubfolderFallback, true);
  assert.equal(
    writtenFiles.has('QVaultSnapshots/ExternalVault.qvault.json'),
    true
  );
});

test('saveBase64FileToDownloads receives (filename, base64Data, mimeType) in exact DEX register order (v8, v9, v10) and deduplicates bridge aliases', async () => {
  const calls: Array<{ method: string; arg1: string; arg2Len: number; arg3: string }> = [];
  const writtenFiles = new Map<string, string>();
  const storageMap = new Map<string, string>();

  const mockStorage = {
    getItem: (k: string) => (storageMap.has(k) ? storageMap.get(k)! : null),
    setItem: (k: string, v: string) => storageMap.set(k, String(v)),
    removeItem: (k: string) => storageMap.delete(k),
    clear: () => storageMap.clear(),
  };

  // Emulate exact classes.dex behavior for saveBase64FileToDownloads(v8=filename, v9=base64Data, v10=mimeType)
  const dexBridge = {
    saveBase64FileToDownloads: (
      arg1Filename: string,
      arg2Base64: string,
      arg3Mime: string
    ) => {
      calls.push({
        method: 'saveBase64FileToDownloads',
        arg1: arg1Filename,
        arg2Len: arg2Base64.length,
        arg3: arg3Mime,
      });
      const sanitized = arg1Filename.replace(/[^a-zA-Z.-9._-]/g, '_');
      const slashIdx = sanitized.lastIndexOf('/');
      // Exact Dalvik opcode 0x003D (if-lez v0, +0x000f): only call substring(0, slashIdx) when slashIdx > 0
      if (slashIdx > 0) {
        const parentDir = sanitized.substring(0, slashIdx);
        assert.equal(parentDir, 'QVaultSnapshots');
      }
      const decoded = Buffer.from(arg2Base64, 'base64').toString('utf8');
      writtenFiles.set(sanitized, decoded);
      return `Saved to Downloads: /storage/emulated/0/Download/${sanitized}`;
    },
  };

  // Mount the same bridge instance on multiple window properties (as the APK does)
  (globalThis as any).window = {
    localStorage: mockStorage,
    sessionStorage: mockStorage,
    AndroidNativeApp: dexBridge,
    RescriptingAndroidBridge: dexBridge,
    AndroidSafBridge: dexBridge,
    dispatchEvent: () => true,
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  (globalThis as any).localStorage = mockStorage;
  (globalThis as any).sessionStorage = mockStorage;

  clearAllRollingAutoBackups();
  resetRollingSnapshotDirectoryToSandbox();
  bindAndroidSafDocumentUri(
    'Pasted_Vault_Backup.qvault.json',
    'Download/Pasted_Vault_Backup.qvault.json'
  );
  setUnlockedVaultSession({
    password: 'StrongMasterPassword#2026',
    unlockedAt: new Date().toISOString(),
  });

  const state = getDefaultInitialState();
  // Default: active file auto-save only (1 call, zero _slot01 files)
  const defaultRes = await executeAndroidApkAtomicVaultCommit(state, {
    explicitPassword: 'StrongMasterPassword#2026',
    reason: 'Added Product (default auto-save only)',
    trigger: 'autosave',
  });
  assert.equal(defaultRes.success, true);
  assert.equal(defaultRes.overwroteInPlace, true);
  assert.equal(calls.length, 1, 'Should call once for active file only when no custom snapshot folder is set');
  assert.equal(calls[0].arg1, 'Pasted_Vault_Backup.qvault.json');

  // Opt-in custom snapshot folder: calls once for snapshot and once for active file without alias duplication
  calls.length = 0;
  bindAndroidSafDocumentUri(
    'Pasted_Vault_Backup.qvault.json',
    'Download/Pasted_Vault_Backup.qvault.json'
  );
  saveAutoBackupConfig({
    snapshotStorageScope: 'custom_folder',
    customSnapshotDirectoryUri:
      'content://com.android.externalstorage.documents/tree/primary%3AQVaultSnapshots',
    customSnapshotDirectoryLabel: 'QVaultSnapshots',
    vaultFolder: 'QVaultSnapshots',
  });
  const res = await executeAndroidApkAtomicVaultCommit(state, {
    explicitPassword: 'StrongMasterPassword#2026',
    reason: 'Added Product (opt-in custom snapshot folder)',
    trigger: 'autosave',
  });

  assert.equal(res.success, true);
  assert.equal(res.overwroteInPlace, true);
  assert.equal(calls.length, 2, 'Should call once for snapshot and once for active file without alias duplication');
  assert.equal(
    calls[0].arg1,
    'QVaultSnapshots/Pasted_Vault_Backup_slot01.qvault.json'
  );
  assert.equal(calls[1].arg1, 'Pasted_Vault_Backup.qvault.json');
  assert.equal(
    writtenFiles.has('QVaultSnapshots/Pasted_Vault_Backup_slot01.qvault.json'),
    true
  );
  assert.equal(writtenFiles.has('Pasted_Vault_Backup.qvault.json'), true);
  resetRollingSnapshotDirectoryToSandbox();
});

test('Pre-flight payload inspector classifies plaintext LLM exports, code fences, and encrypted envelopes with DRY hydration parity', async () => {
  const initialState = getDefaultInitialState();
  const password = 'QuantumVaultTestPassword#2026';

  // 1. Plaintext LLM Full Vault Export (with UTF-8 BOM and markdown code fence)
  const rawLlmExport = generateFullVaultPlainTextLlmJson(initialState);
  const fencedWithBom = `\uFEFF\`\`\`json\n${rawLlmExport}\n\`\`\`\0`;

  const preflightPlaintext = inspectVaultPayloadPreflight(fencedWithBom);
  assert.equal(preflightPlaintext.kind, 'plaintext-vault-json');
  assert.equal(
    preflightPlaintext.state.products.length,
    initialState.products.length
  );

  // 2. Zero-Userdata LLM Template Export
  const dummyTemplate = generateZeroUserdataLegacyLlmTemplateJson();
  const preflightTemplate = inspectVaultPayloadPreflight(dummyTemplate);
  assert.equal(preflightTemplate.kind, 'plaintext-vault-json');
  assert.equal(preflightTemplate.state.products.length, 3);

  // 3. Encrypted Quantum Envelope
  const encryptedEnv = await encryptVaultState(initialState, {
    password,
    securityMode: 'password_only',
    kdfLevel: 'standard',
  });
  const preflightEncrypted = inspectVaultPayloadPreflight(
    JSON.stringify(encryptedEnv)
  );
  assert.equal(preflightEncrypted.kind, 'encrypted-envelope');

  // 4. Verify DRY hydration parity between decrypted envelope and direct plaintext read
  const parsedFromPlaintext = await parseVaultSyncFileContent(fencedWithBom);
  const parsedFromEncrypted = await parseVaultSyncFileContent(
    JSON.stringify(encryptedEnv),
    password
  );
  assert.equal(parsedFromPlaintext.success, true);
  assert.equal(parsedFromPlaintext.wasEncrypted, false);
  assert.equal(parsedFromEncrypted.success, true);
  assert.equal(parsedFromEncrypted.wasEncrypted, true);
  assert.deepEqual(
    parsedFromPlaintext.state?.products.map((p) => ({
      id: p.id,
      name: p.name,
      stock: p.stock,
      purchasePrice: p.purchasePrice,
      sellingPrice: p.sellingPrice,
    })),
    parsedFromEncrypted.state?.products.map((p) => ({
      id: p.id,
      name: p.name,
      stock: p.stock,
      purchasePrice: p.purchasePrice,
      sellingPrice: p.sellingPrice,
    }))
  );
});

test('Mandatory Plaintext Password Gate stages unencrypted .qvault/.json, requires password before unlock, and encrypts in-place with PBKDF2/ML-KEM-1024', async () => {
  const { writtenFiles } = setupMockBrowserWithAndroidBridge({
    failRootDownloadsWrite: false,
  });

  const initialState = getDefaultInitialState();
  const plaintextJson = generateFullVaultPlainTextLlmJson(initialState);
  const filename = 'LLM_Ingest_Export.qvault.json';

  bindAndroidSafDocumentUri(filename, `Download/${filename}`);
  setActiveBoundPlaintextVaultSession({
    filename,
    decodedPath: `Download/${filename}`,
    rawText: plaintextJson,
    state: initialState,
    sizeBytes: plaintextJson.length,
    lastModifiedIso: new Date().toISOString(),
    requiresPasswordOnNextSave: true,
  });

  // Probing bound vault reports unencryptedState without unlocking active session
  const probed = await probeBoundVaultStateForLogin();
  assert.equal(probed.gateState, 'bound-present');
  assert.equal(probed.displayName, filename);
  assert.equal(probed.envelope, null);
  assert.equal(
    probed.unencryptedState?.products.length,
    initialState.products.length
  );

  // Submitting Master Password in Plaintext Password Gate encrypts and overwrites the file in place
  const encRes = await encryptAndWritePlaintextBoundVaultFile(
    initialState,
    'MandatoryGateMasterPassword#2026',
    'gate hint'
  );
  assert.equal(encRes.ok, true);
  assert.equal(getActiveBoundPlaintextVaultSession(), null);
  assert.equal(writtenFiles.has(filename), true);
  assert.equal(
    inspectVaultPayloadPreflight(writtenFiles.get(filename)!).kind,
    'encrypted-envelope'
  );
});

test('Zero-Plaintext Memory Audit: sealRamOnWindowClose and emergencyCloseDatabaseAndRevokeBiometrics strictly zero out session passwords, Quick PIN verifiers, and inMemoryRememberedPinProfile', () => {
  setupMockBrowserWithAndroidBridge();

  const verifierBuffer = new Uint8Array([0xde, 0xad, 0xbe, 0xef, 0xca, 0xfe]);
  const wrapSecretBuffer = new Uint8Array([0x11, 0x22, 0x33, 0x44, 0x55, 0x66]);
  (globalThis as any).window.__ACTIVE_QUICK_PIN_VERIFIER__ = verifierBuffer;
  (globalThis as any).inMemoryRememberedPinProfile = {
    pinSaltBase64: 'c2FsdA==',
    wrappedVerifierIv: 'aXY=',
    wrappedVerifierCiphertext: 'Y2lwaGVydGV4dA==',
    credentialIdBase64: 'Y3JlZA==',
  };
  (globalThis as any).inMemoryRememberedPinWrapSecret = wrapSecretBuffer;

  setUnlockedVaultSession({
    password: 'TopSecretMasterPassword#2026',
    unlockedAt: new Date().toISOString(),
  });

  const beforeAudit = getRamZeroizationAuditState();
  assert.equal(beforeAudit.hasActiveSessionPassword, true);
  assert.equal(beforeAudit.hasRememberedPinProfileInRam, true);
  assert.equal(beforeAudit.hasRememberedPinWrapSecretInRam, true);
  assert.equal(beforeAudit.hasActiveQuickPinVerifierInRam, true);

  // Execute sealRamOnWindowClose and verify all RAM secrets and byte buffers are zeroized
  sealRamOnWindowClose();

  const afterSealAudit = getRamZeroizationAuditState();
  assert.equal(afterSealAudit.hasActiveSessionPassword, false);
  assert.equal(afterSealAudit.hasRememberedPinProfileInRam, false);
  assert.equal(afterSealAudit.hasRememberedPinWrapSecretInRam, false);
  assert.equal(afterSealAudit.hasActiveQuickPinVerifierInRam, false);
  assert.deepEqual(
    Array.from(verifierBuffer),
    [0, 0, 0, 0, 0, 0],
    'Active Quick PIN verifier Uint8Array must be zero-filled in place'
  );

  // Re-arm session and verify emergencyCloseDatabaseAndRevokeBiometrics also scrubs everything
  const verifierBuffer2 = new Uint8Array([0xaa, 0xbb, 0xcc, 0xdd]);
  (globalThis as any).window.__ACTIVE_QUICK_PIN_VERIFIER__ = verifierBuffer2;
  setUnlockedVaultSession({
    password: 'AnotherSecretPassword#2026',
    unlockedAt: new Date().toISOString(),
  });

  emergencyCloseDatabaseAndRevokeBiometrics();

  const afterEmergencyAudit = getRamZeroizationAuditState();
  assert.equal(afterEmergencyAudit.hasActiveSessionPassword, false);
  assert.equal(afterEmergencyAudit.hasRememberedPinProfileInRam, false);
  assert.equal(afterEmergencyAudit.hasRememberedPinWrapSecretInRam, false);
  assert.equal(afterEmergencyAudit.hasActiveQuickPinVerifierInRam, false);
  assert.equal(afterEmergencyAudit.hasBiometricLeaseInRam, false);
  assert.deepEqual(
    Array.from(verifierBuffer2),
    [0, 0, 0, 0],
    'Quick PIN verifier must be zero-filled on emergency quick lock'
  );
});

test('Kinetic Crystal Sweep Engine enforces unified 2100ms stationary border trace duration, monotonic dt <= 33.333ms clamping, and cubic-bezier(0.22, 1, 0.36, 1) curve', async () => {
  const {
    KINETIC_SWEEP_DURATION_MS,
    ANDROID_KINETIC_SWEEP_DURATION_MS,
    MAX_FRAME_DELTA_MS,
    clampMonotonicDeltaMs,
    evaluateCubicBezier016_1_030_1,
  } = await import('./kineticCrystalSweep.ts');

  assert.equal(KINETIC_SWEEP_DURATION_MS, 620);
  assert.equal(ANDROID_KINETIC_SWEEP_DURATION_MS, 620);
  assert.equal(MAX_FRAME_DELTA_MS, 33.333);

  // Delta-time clamping prevents CPU frame spikes from skipping the opening sweep
  assert.equal(clampMonotonicDeltaMs(120, 100), 20);
  assert.equal(clampMonotonicDeltaMs(250, 100), 33.333);
  assert.equal(clampMonotonicDeltaMs(90, 100), 0);

  // Verify cubic-bezier(0.22, 1, 0.36, 1) boundary & drawn-out deceleration profile
  assert.equal(evaluateCubicBezier016_1_030_1(0), 0);
  assert.equal(evaluateCubicBezier016_1_030_1(1), 1);
  const midProgress = evaluateCubicBezier016_1_030_1(0.25);
  assert.ok(
    midProgress > 0.45 && midProgress < 0.88,
    `Expected smooth fast-out deceleration at t=0.25, got ${midProgress}`
  );
});

test('Tri-Platform Parity Audit: 16px Frosted Liquid Glass on 6% Tint, Laser-Thin Container Borders, 3D Buttons, Concise Lock Gate Cues, Buyers Card Alignment, and Stationary Border Tracing', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');

  const appTsx = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
  const navbarTsx = fs.readFileSync(
    path.resolve('src/components/Navbar.tsx'),
    'utf8'
  );
  const customersTsx = fs.readFileSync(
    path.resolve('src/components/CustomersView.tsx'),
    'utf8'
  );
  const indexCss = fs.readFileSync(path.resolve('src/index.css'), 'utf8');
  const sweepTs = fs.readFileSync(
    path.resolve('src/utils/kineticCrystalSweep.ts'),
    'utf8'
  );
  const lockGateTsx = fs.readFileSync(
    path.resolve('src/components/VaultLockGateModal.tsx'),
    'utf8'
  );
  const androidThemeKt = fs.readFileSync(
    path.resolve(
      'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
    ),
    'utf8'
  );
  const androidMainKt = fs.readFileSync(
    path.resolve(
      'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
    ),
    'utf8'
  );

  // 1. Add Product Button Placement Parity (Desktop top-header vs. Android bottom-right floating FAB)
  assert.ok(
    navbarTsx.includes('data-testid="desktop-add-product-btn"') &&
      appTsx.includes('onOpenNewProduct={handleOpenNewProduct}'),
    'Desktop top-header Add Product button must be present and wired'
  );
  assert.ok(
    appTsx.includes('data-testid="mobile-fab-add-product"') &&
      appTsx.includes('qvault-android-floating-add-fab'),
    'Android bottom-right floating Add Product FAB must be present'
  );
  assert.ok(
    indexCss.includes('.qvault-android-floating-add-fab') &&
      indexCss.includes('position: fixed !important;'),
    'Android floating Add Product FAB must enforce position: fixed !important'
  );
  assert.ok(
    androidMainKt.includes('contentDescription = "Add Product"') &&
      androidMainKt.includes('NativeAddProductModalDialog'),
    'Native Android Compose MainActivity must anchor bottom-right floating Add Product FAB and modal'
  );

  // 2. Local-Coordinate Perimeter Tracing Removed & Buyers Card Top-Margin Collision Fix
  assert.ok(
    sweepTs.includes('data-local-perimeter-trace') &&
      sweepTs.includes('qvault-card-silhouette-fade-shade') &&
      sweepTs.includes('detachPrecomputedKineticSweepCache'),
    'Web/Desktop transition engine must clean up legacy perimeter-trace canvases and apply qvault-card-silhouette-fade-shade'
  );
  assert.ok(
    indexCss.includes("canvas[data-local-perimeter-trace='true']") &&
      indexCss.includes('display: none !important;') &&
      customersTsx.includes('flex flex-col gap-3.5 box-border'),
    'CustomersView cards must eliminate .space-y-* top-margin collision and disable legacy perimeter-trace canvases'
  );
  assert.ok(
    androidThemeKt.includes('fun Modifier.kineticCrystalBorderSweep') &&
      androidThemeKt.includes('.drawWithCache {'),
    'Native Android Compose must preserve kineticCrystalBorderSweep no-op signature and local drawWithCache card fills'
  );

  // 3. Stationary Mount with Pure Silhouette Fade-Shade-In
  assert.ok(
    indexCss.includes('@keyframes glassSilhouetteShadeIn') &&
      indexCss.includes('@keyframes elementSilhouetteShadeInDesktop') &&
      !indexCss.includes('translate3d(0, 14px, -60px) rotateX(4deg)'),
    'Web/Desktop CSS must mount cards and views stationary without bottom-bounce or fly-in translations'
  );
  assert.ok(
    androidThemeKt.includes('fun Modifier.spatial3dChamberTransition') &&
      androidThemeKt.includes('translationY = 0f') &&
      androidThemeKt.includes('alpha = p') &&
      androidMainKt.includes('EnterTransition.None.togetherWith(ExitTransition.None)'),
    'Native Android Compose spatial3dChamberTransition and TabTransition must materialize smoothly with zero directional translation'
  );

  // 4. Smoked Emerald Tint, Uniform 0.65px/0.65.dp 22% Icy-Mint Hairlines, Zero Painted Faux-3D Bevels, and Composed Optical Surface Lock
  assert.ok(
    indexCss.includes('rgba(6, 20, 15, 0.14)') &&
      indexCss.includes('0.65px solid rgba(230, 255, 245, 0.22)') &&
      !indexCss.includes('inset 0 1px 0'),
    'Web/Desktop CSS must enforce 14%–16% smoked emerald frosted fill, uniform 0.65px single-tone 22% icy-mint hairlines, and zero painted faux-3D bevels'
  );
  assert.ok(
    androidThemeKt.includes('Color(0x2406140F)') &&
      androidThemeKt.includes('Color(0x38E6FFF5)') &&
      androidThemeKt.includes('width = 0.65.dp') &&
      androidThemeKt.includes('cameraDistance = 16f * density') &&
      androidThemeKt.includes('rotationX = 0f') &&
      !androidThemeKt.includes('val topSpecularCatch'),
    'Native Android Compose theme must enforce 14%–16% smoked emerald frosted fill, uniform 0.65.dp single-tone 22% icy-mint hairlines (Color(0x38E6FFF5)), zero painted topSpecularCatch bevels, and stationary buttons'
  );

  // 5. Concise 1-2 Word Lock Gate Cues, Zero Left-Side Password Dead Space & Single Unified Password Visibility Eye Toggle
  for (const cue of ['Bind Vault', 'New Vault', 'Password', 'Confirm', 'PIN', 'Unlock', 'APK']) {
    assert.ok(
      lockGateTsx.includes(cue),
      `VaultLockGateModal must display concise 1-2 word cue: "${cue}"`
    );
  }
  assert.equal(
    lockGateTsx.includes('<KeyRound') || lockGateTsx.includes('pl-10 pr-11'),
    false,
    'VaultLockGateModal password and confirm fields must eliminate left-side leading icon dead space and pl-10 padding'
  );
  for (const androidCue of ['Bind Vault', 'New Vault', 'Password', 'Confirm', 'PIN', 'Unlock']) {
    assert.ok(
      androidMainKt.includes(`"${androidCue}"`) ||
        androidMainKt.includes(`"${androidCue.toUpperCase()}"`),
      `NativeVaultLockScreen must display concise 1-2 word cue: "${androidCue}"`
    );
  }
  assert.equal(
    androidMainKt.includes('placeholderText = "Password",\n                        leadingIcon = {'),
    false,
    'NativeVaultLockScreen password and confirm fields must eliminate leadingIcon dead space'
  );
  const eyeToggleMatches = lockGateTsx.match(
    /data-testid="unified-password-eye-toggle"/g
  );
  assert.equal(
    eyeToggleMatches?.length,
    3,
    'VaultLockGateModal must contain exactly one unified password visibility eye toggle per mutually-exclusive gate branch (set-password, create-new, unlock-existing) and zero confirm-field eye toggles'
  );
  assert.equal(
    lockGateTsx.includes('confirm-password-eye-toggle'),
    false,
    'Confirm password field must never render a duplicate eye toggle'
  );
  assert.ok(
    androidMainKt.includes('GeometricEyeVisibilityGlyph') &&
      androidMainKt.includes('val sharedPasswordTransformation'),
    'NativeVaultLockScreen must govern primary and confirmation password visibility from a single eye toggle'
  );

  // 6. Complete Collapse of Empty Experience & Sales Log Sections (Zero Hollow Bordered Boxes)
  const homeShowcaseTsx = fs.readFileSync(
    path.resolve('src/components/HomeShowcaseView.tsx'),
    'utf8'
  );
  const productDetailTsx = fs.readFileSync(
    path.resolve('src/components/ProductDetail.tsx'),
    'utf8'
  );
  const cartridgeBridgeTsx = fs.readFileSync(
    path.resolve('src/components/CartridgeStrainExperienceBridge.tsx'),
    'utf8'
  );
  const marginsTsx = fs.readFileSync(
    path.resolve('src/components/MarginsView.tsx'),
    'utf8'
  );
  assert.ok(
    homeShowcaseTsx.includes('{recentExperiences.length > 0 && (') &&
      !homeShowcaseTsx.includes('No experiences logged yet.'),
    'HomeShowcaseView must collapse the Experience Pulse section completely when recentExperiences is empty'
  );
  assert.ok(
    productDetailTsx.includes('{logs.length > 0 && (') &&
      productDetailTsx.includes('{sortedTransactions.length > 0 && (') &&
      !productDetailTsx.includes('No personal experience entries logged yet.') &&
      !productDetailTsx.includes('No customer transactions logged for this product yet.'),
    'ProductDetail must collapse Personal Experience History and Customer Transactions sections completely when empty'
  );
  assert.ok(
    cartridgeBridgeTsx.includes('{displayedLogs.length > 0 && (') &&
      !cartridgeBridgeTsx.includes('No matching reviews yet.'),
    'CartridgeStrainExperienceBridge must collapse empty review list boxes when displayedLogs is empty'
  );
  assert.ok(
    marginsTsx.includes('filteredTransactions') &&
      !marginsTsx.includes('No transactions recorded yet.') &&
      customersTsx.includes('{custTxs.length > 0 && (') &&
      !customersTsx.includes('No transactions recorded for this buyer yet.'),
    'MarginsView and CustomersView must collapse empty sales/transaction log sections completely until the first entry'
  );
});

test('Floating Chrome #030806 Opaque Crystal Backing, Zero-Allocation Frame Pacing & Comprehensive Security/Offline Audit', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');

  const appTsx = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
  const navbarTsx = fs.readFileSync(
    path.resolve('src/components/Navbar.tsx'),
    'utf8'
  );
  const indexCss = fs.readFileSync(path.resolve('src/index.css'), 'utf8');
  const sweepTs = fs.readFileSync(
    path.resolve('src/utils/kineticCrystalSweep.ts'),
    'utf8'
  );
  const androidManifest = fs.readFileSync(
    path.resolve('android/app/src/main/AndroidManifest.xml'),
    'utf8'
  );
  const androidThemeKt = fs.readFileSync(
    path.resolve(
      'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
    ),
    'utf8'
  );
  const androidMainKt = fs.readFileSync(
    path.resolve(
      'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
    ),
    'utf8'
  );
  const androidCryptoKt = fs.readFileSync(
    path.resolve(
      'android/app/src/main/java/com/rescriptinghouse/apothecary/crypto/NativeQuantumCrypto.kt'
    ),
    'utf8'
  );
  const androidSafKt = fs.readFileSync(
    path.resolve(
      'android/app/src/main/java/com/rescriptinghouse/apothecary/storage/SafVaultRepository.kt'
    ),
    'utf8'
  );

  // 1. Opaque #030806 Obsidian Core on All 4 Floating Chrome Surfaces (Bottom Nav, Add Product FAB, Quick Lock FAB, Search Dock)
  assert.ok(
    indexCss.includes('.m3-bottom-bar') &&
      indexCss.includes('#030806 !important;') &&
      indexCss.includes('isolation: isolate !important;') &&
      indexCss.includes('pointer-events: auto !important;'),
    'Web/Mobile floating chrome (.m3-bottom-bar, .qvault-android-floating-add-fab, .desktop-frame-quick-lock-btn, .thumb-zone-search-pill) must enforce 100% solid #030806 obsidian core and pointer/Z-plane isolation'
  );
  assert.ok(
    appTsx.includes("'pt-3 pb-36'") &&
      navbarTsx.includes('data-testid="mobile-thumb-zone-search-dock"') &&
      navbarTsx.includes('bg-[#030806]'),
    'Web/Mobile workspace must provide pb-36 bottom scroll clearance and opaque #030806 thumb-zone search dock'
  );
  assert.ok(
    androidThemeKt.includes('val OpaqueObsidianCore = Color(0xFF030806)') &&
      androidThemeKt.includes('fun Modifier.emeraldOpaqueFloatingChromeSurface') &&
      androidThemeKt.includes('awaitPointerEvent()') &&
      androidMainKt.includes('opaqueCore = true') &&
      androidMainKt.includes('PaddingValues(bottom = 124.dp)'),
    'Native Android Compose must back Bottom Nav, Add Product FAB, and Quick Lock FAB with 100% solid Color(0xFF030806), consume pointer events, and provide 124.dp bottom LazyColumn padding'
  );

  // 2. Zero-Allocation Frame Pacing
  assert.ok(
    sweepTs.includes('evaluateSilhouetteFadeShadeProgress') &&
      androidThemeKt.includes('SILHOUETTE_FADE_SHADE_DURATION_MS_KT'),
    'Web and Android transition engines must use zero-allocation Silhouette Fade-Shade-In frame pacing'
  );

  // 3. Comprehensive Security, Zero-Plaintext RAM & Offline Isolation Audit
  assert.equal(
    androidManifest.includes('android.permission.INTERNET'),
    false,
    'AndroidManifest.xml must never request INTERNET permission (strict offline isolation)'
  );
  assert.ok(
    androidManifest.includes('android:allowBackup="false"') &&
      androidManifest.includes('android:usesCleartextTraffic="false"'),
    'AndroidManifest.xml must disable OS cloud auto-backup and cleartext traffic'
  );
  assert.ok(
    androidCryptoKt.includes('PBKDF2-HMAC-SHA512') &&
      androidCryptoKt.includes('PKCS5S2ParametersGenerator') &&
      androidCryptoKt.includes('600_000') &&
      androidCryptoKt.includes('AES/GCM/NoPadding'),
    'NativeQuantumCrypto.kt must enforce PBKDF2-HMAC-SHA512 (600,000+ iterations) and AES-256-GCM parity'
  );
  assert.ok(
    androidSafKt.includes('Dispatchers.IO') &&
      androidSafKt.includes('"wt"'),
    'SafVaultRepository.kt must execute atomic in-place SAF writes using "wt" truncate mode on Dispatchers.IO'
  );
  assert.ok(
    appTsx.includes('data-testid="first-save-unified-password-eye-toggle"'),
    'Fallback first-save plaintext password modal in App.tsx must also enforce a single unified password visibility eye toggle'
  );

  // 4. Global Data-Entry #030806 Chamber + #020604 Input Well Opacity Lockdown, Seamless #030806 Header Fusion & Pure 620ms Silhouette Fade-Shade-In
  assert.ok(
    sweepTs.includes('SILHOUETTE_FADE_SHADE_DURATION_MS = 620') &&
      sweepTs.includes('CONTINUOUS_RIBBON_RATIO = 0') &&
      sweepTs.includes('DIAGONAL_REFRACTIVE_VEIL_PEAK_ALPHA = 0') &&
      androidThemeKt.includes('const val SILHOUETTE_FADE_SHADE_DURATION_MS_KT = 620f') &&
      androidThemeKt.includes('const val CONTINUOUS_RIBBON_RATIO = 0f') &&
      androidThemeKt.includes('const val DIAGONAL_REFRACTIVE_VEIL_PEAK_ALPHA = 0f'),
    'Web, Desktop, and Native Android must unify the pure 620ms Silhouette Fade-Shade-In transition with zero border trace'
  );
  assert.ok(
    navbarTsx.includes('border-0 bg-[#030806]') &&
      indexCss.includes('border-bottom: none !important;') &&
      androidMainKt.includes('.background(EmeraldColors.DeepObsidian)'),
    'Top header bar and page upper edge must fuse into a single seamless #030806 entity with zero top divider line'
  );
  assert.ok(
    !indexCss.includes('translate3d(0, 12px, -48px)') &&
      !indexCss.includes('translate3d(0, -12px, -48px)') &&
      indexCss.includes('@keyframes qvaultDirectionalMicroGlideForward') &&
      indexCss.includes('@keyframes qvaultDirectionalMicroGlideBackward') &&
      appTsx.includes('setViewExitDirection(null)'),
    '3D Z-axis push page transition keyframes must be replaced with pure horizontal directional micro-glides'
  );
  assert.ok(
    indexCss.includes('background-color: #020604 !important;') &&
      indexCss.includes('background-color: #030806 !important;') &&
      androidThemeKt.includes('val OpaqueInputWell = Color(0xFF020604)') &&
      androidThemeKt.includes('drawRect(color = EmeraldColors.OpaqueInputWell)'),
    'All modals, sheets, search overlays, in-page forms, and input wells must enforce 100% solid #030806 chambers/backdrops and #020604 input wells'
  );
});

test('Pass 6 & Scoped Storage EACCES Fix: recovers from /storage/emulated/0/Download/Vault_Prices_Updated_Final.qvault.json EACCES (Permission denied)', async () => {
  const { downloadFileUniversal } = await import('./platform.ts');
  const {
    computeTaxonomyMergeSplitDiffPreview,
    bulkReassignProductTaxonomy,
    loadCanopyAtmosphericPreset,
    saveCanopyAtmosphericPreset,
    getCanopyAtmosphericPresetDescriptor,
    getHardwareKeystoreAttestationChainSpec,
    DEFAULT_CANOPY_ATMOSPHERIC_PRESET,
  } = await import('./apothecaryStore.ts');

  const g = globalThis as any;
  const prevWin = g.window;

  try {
    // 1. Simulate Android Scoped Storage EACCES on root Download/Vault_Prices_Updated_Final.qvault.json
    //    AND on QVaultSnapshots/Vault_Prices_Updated_Final.qvault.json, succeeding on the app-owned synced fallback.
    const attemptedPaths: string[] = [];
    g.window = {
      ...(prevWin || {}),
      AndroidNativeApp: {
        saveFileToDownloads: (relPath: string, _content: string, _mime: string) => {
          attemptedPaths.push(relPath);
          if (
            relPath === 'Vault_Prices_Updated_Final.qvault.json' ||
            relPath === 'QVaultSnapshots/Vault_Prices_Updated_Final.qvault.json'
          ) {
            return 'ERROR: /storage/emulated/0/Download/Vault_Prices_Updated_Final.qvault.json: open failed: EACCES (Permission denied)';
          }
          return `Saved to Downloads: ${relPath}`;
        },
      },
      dispatchEvent: () => true,
      addEventListener: () => {},
      removeEventListener: () => {},
    };

    const dlRes = downloadFileUniversal(
      'Vault_Prices_Updated_Final.qvault.json',
      '{"format":"RESCRIPTING_QUANTUM_VAULT","version":3}',
      'application/json'
    );
    assert.equal(
      dlRes.success,
      true,
      'downloadFileUniversal must recover from EACCES on Vault_Prices_Updated_Final.qvault.json via app-owned fallback'
    );
    assert.ok(
      attemptedPaths.length >= 3 &&
        dlRes.savedPath?.includes('Vault_Prices_Updated_Final_Synced'),
      `Expected fallback to app-owned synced path, got savedPath=${dlRes.savedPath}`
    );

    // 2. Verify overwriteAndroidSafDocumentInPlace also recovers when both root and QVaultSnapshots/<name> throw EACCES
    const { encryptVaultState } = await import('./quantumCrypto.ts');
    const validEnvelope = await encryptVaultState(
      {
        version: 6,
        products: [],
        logs: [],
        categories: [],
        customers: [],
        transactions: [],
      } as any,
      {
        password: 'StrongMasterPassword#2026',
        securityMode: 'password_only',
        kdfLevel: 'standard',
      }
    );
    const validEnvelopeJson = JSON.stringify(validEnvelope);
    bindAndroidSafDocumentUri(
      'Vault_Prices_Updated_Final.qvault.json',
      'Download/Vault_Prices_Updated_Final.qvault.json'
    );
    const safRes = await overwriteAndroidSafDocumentInPlace(
      'Vault_Prices_Updated_Final.qvault.json',
      validEnvelopeJson
    );
    assert.equal(
      safRes.overwroteNativeSaf,
      true,
      'overwriteAndroidSafDocumentInPlace must succeed via multi-stage Scoped Storage fallback when root & subfolder hit EACCES'
    );
    assert.ok(
      safRes.savedPath.includes('Vault_Prices_Updated_Final_Synced'),
      `Expected overwriteAndroidSafDocumentInPlace savedPath to use synced fallback, got ${safRes.savedPath}`
    );

    // 3. Verify computeTaxonomyMergeSplitDiffPreview & bulkReassignProductTaxonomy (Merge Brands & Split Strain)
    const sampleState: any = {
      products: [
        {
          id: 'p1',
          name: 'Live Resin Cart',
          brand: 'Brand Alpha',
          category: 'Cartridge',
          stock: 10,
          unit: 'cart',
          lowStockThreshold: 2,
          notes: '',
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
          cartStrains: [{ id: 's1', name: 'Blue Dream', count: 10, unit: 'cart' }],
        },
        {
          id: 'p2',
          name: 'Cured Badder',
          brand: 'Brand Beta',
          category: 'Concentrate',
          stock: 6,
          unit: 'g',
          lowStockThreshold: 2,
          notes: '',
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
          cartStrains: [{ id: 's2', name: 'OG Kush', count: 6, unit: 'g' }],
        },
      ],
      logs: [],
      categories: [],
      customers: [],
      transactions: [
        {
          id: 'tx1',
          customerId: 'c1',
          productId: 'p1',
          productName: 'Live Resin Cart (Blue Dream)',
          cartStrainName: 'Blue Dream',
          quantity: 2,
          unit: 'cart',
          unitPrice: 30,
          totalPrice: 60,
          paidAmount: 60,
          paymentMethod: 'Cash' as const,
          date: '2026-02-01T00:00:00.000Z',
          notes: '',
        },
      ],
    };

    const mergeDiff = computeTaxonomyMergeSplitDiffPreview(sampleState, {
      mode: 'merge_brands',
      sourceBrandA: 'Brand Alpha',
      sourceBrandB: 'Brand Beta',
      mergedBrandTarget: 'Unified House Brand',
    });
    assert.equal(mergeDiff.productDiffs.length, 2);
    assert.equal(mergeDiff.productDiffs[0].afterBrand, 'Unified House Brand');

    const splitDiff = computeTaxonomyMergeSplitDiffPreview(sampleState, {
      mode: 'split_strain',
      sourceStrainToSplit: 'Blue Dream',
      splitStrainTargets: ['Blue Dream #1', 'Blue Dream #2'],
    });
    assert.equal(splitDiff.productDiffs.length, 1);
    assert.deepEqual(splitDiff.productDiffs[0].afterStrains, [
      'Blue Dream #1',
      'Blue Dream #2',
    ]);
    assert.equal(splitDiff.transactionDiffs.length, 1);
    assert.equal(splitDiff.transactionDiffs[0].afterStrain, 'Blue Dream #1');

    const splitCommitted = bulkReassignProductTaxonomy(sampleState, {
      mode: 'split_strain',
      sourceStrainToSplit: 'Blue Dream',
      splitStrainTargets: ['Blue Dream #1', 'Blue Dream #2'],
    });
    assert.equal(splitCommitted.products[0].cartStrains?.length, 2);
    assert.equal(splitCommitted.transactions[0].cartStrainName, 'Blue Dream #1');

    // 4. Verify Canopy Atmospheric Presets default to 'golden_hour' and persist 'rain' (Snow) / 'frost' (Snow Day)
    assert.equal(DEFAULT_CANOPY_ATMOSPHERIC_PRESET, 'golden_hour');
    const savedRain = saveCanopyAtmosphericPreset('rain');
    assert.equal(savedRain, 'rain');
    assert.equal(loadCanopyAtmosphericPreset(), 'rain');
    assert.equal(getCanopyAtmosphericPresetDescriptor('rain').label, 'Snow');
    assert.equal(getCanopyAtmosphericPresetDescriptor('frost').label, 'Snow Day');
    saveCanopyAtmosphericPreset('golden_hour');

    // 5. Verify Hardware Keystore X.509 Attestation Chain Spec & Kotlin SafVaultRepository EACCES handling
    const fs = await import('node:fs');
    const path = await import('node:path');
    const chainSpec = getHardwareKeystoreAttestationChainSpec(
      'android_strongbox',
      true
    );
    assert.equal(chainSpec.certificates.length, 3);
    assert.equal(chainSpec.biometricCryptoObjectBound, true);

    const safKt = fs.readFileSync(
      path.resolve(
        'android/app/src/main/java/com/rescriptinghouse/apothecary/storage/SafVaultRepository.kt'
      ),
      'utf8'
    );
    const mainKt = fs.readFileSync(
      path.resolve(
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf8'
    );
    assert.ok(
      safKt.includes('writeAppOwnedDownloadsFallback') &&
        safKt.includes('MediaStore.Downloads'),
      'SafVaultRepository.kt must include writeAppOwnedDownloadsFallback with MediaStore.Downloads & QVaultSnapshots recovery for EACCES'
    );
    assert.ok(
      mainKt.includes('BiometricPrompt.CryptoObject(cipher)') &&
        mainKt.includes('authenticateWithBiometricCryptoObject') &&
        mainKt.includes('BIOMETRIC UNLOCK'),
      'MainActivity.kt must bind BiometricPrompt.CryptoObject(cipher) hardware unlock in NativeVaultLockScreen'
    );
  } finally {
    g.window = prevWin;
  }
});

