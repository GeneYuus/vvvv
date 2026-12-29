import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { getDefaultInitialState } from './apothecaryStore.ts';
import {
  encryptVaultState,
  decryptVaultEnvelope,
  isQuantumEncryptedEnvelope,
  analyzePasswordStrength,
  generateQuantumPassphrase,
  createPasswordVerifier,
  verifyPasswordAgainstConfig,
  getDefaultVaultSecurityConfig,
  aes256GcmEncrypt,
  aes256GcmDecrypt,
  utf8ToBytes,
  bytesToUtf8,
  randomBytes,
} from './quantumCrypto.ts';
import {
  clampBiometricLeaseHours,
  MAX_BIOMETRIC_LEASE_HOURS,
  DEFAULT_BIOMETRIC_LEASE_HOURS,
} from './biometricQuickUnlock.ts';

test('ML-KEM-1024 + AES-256-GCM Master Password Encryption & Decryption (Zero Plaintext Leakage)', async () => {
  const initialState = getDefaultInitialState();
  const password = 'Correct-Horse-Battery-Staple-Quantum-99!';

  const envelope = await encryptVaultState(initialState, {
    password,
    securityMode: 'password_only',
    kdfIterationsOverride: 5000,
    passwordHint: 'My test quantum phrase',
  });

  const serialized = JSON.stringify(envelope);

  // Verify zero plaintext leakage of product names, customer names, or notes
  for (const prod of initialState.products) {
    assert.equal(
      serialized.includes(prod.name),
      false,
      `Ciphertext must not leak product name: ${prod.name}`
    );
  }
  for (const cust of initialState.customers) {
    assert.equal(
      serialized.includes(cust.name),
      false,
      `Ciphertext must not leak customer name: ${cust.name}`
    );
  }

  assert.ok(isQuantumEncryptedEnvelope(serialized));

  // Verify wrong password fails
  await assert.rejects(
    async () => {
      await decryptVaultEnvelope(envelope, { password: 'Wrong-Password-123!' });
    },
    /Incorrect Vault Master Password/
  );

  // Verify correct Master Password decrypts cleanly
  const { state: recovered } = await decryptVaultEnvelope(envelope, {
    password,
  });

  assert.equal(recovered.products.length, initialState.products.length);
  assert.equal(recovered.products[0].name, initialState.products[0].name);
  assert.equal(recovered.customers.length, initialState.customers.length);
});

test('Universal AES-256-GCM fallback works identically for file:// Windows EXE protocol', async () => {
  const key = randomBytes(32);
  const iv = randomBytes(12);
  const aad = utf8ToBytes('RH_WINDOWS_EXE_FILE_PROTOCOL_TEST');
  const message = 'Full React Windows EXE with Editing, Deletion & Agnostic Local Sync';

  const ct = await aes256GcmEncrypt(key, iv, utf8ToBytes(message), aad);
  const pt = await aes256GcmDecrypt(key, iv, ct, aad);
  assert.equal(bytesToUtf8(pt), message);
});

test('Concise Master Password Verifier, Strength Analyzer & Quantum Passphrase Generator', () => {
  const phrase = generateQuantumPassphrase(6);
  const strength = analyzePasswordStrength(phrase);
  assert.ok(strength.score >= 3, 'Generated 6-word quantum passphrase should be strong');

  const verifier = createPasswordVerifier(phrase);
  const cfg = {
    ...getDefaultVaultSecurityConfig(),
    isConfigured: true,
    passwordVerificationHash: verifier.hash,
    passwordVerificationSalt: verifier.salt,
  };

  assert.equal(verifyPasswordAgainstConfig(phrase, cfg), true);
  assert.equal(verifyPasswordAgainstConfig('wrong-password', cfg), false);
});

test('Biometric Quick-Unlock Lease enforces strict 7-day (168h) maximum and 24h default', () => {
  assert.equal(DEFAULT_BIOMETRIC_LEASE_HOURS, 24);
  assert.equal(MAX_BIOMETRIC_LEASE_HOURS, 168);
  assert.equal(clampBiometricLeaseHours(undefined), 24);
  assert.equal(clampBiometricLeaseHours(999), 168);
  assert.equal(clampBiometricLeaseHours(72), 72);
});

test('Windows PE32 Executable embeds the full React application via .NET 4.x HttpListener (web/* resources, no embedded APK)', () => {
  const exePath = path.resolve('public/RescriptingHouse_Vault.exe');
  assert.ok(fs.existsSync(exePath), 'RescriptingHouse_Vault.exe must exist');

  const buf = fs.readFileSync(exePath);
  assert.equal(buf.toString('ascii', 0, 2), 'MZ', 'Must have valid DOS MZ header');
  assert.ok(
    buf.length > 100000 && buf.length < 6000000,
    'Windows .EXE must embed the compiled React + Tailwind bundle without the APK'
  );

  const peOffset = buf.readUInt32LE(0x3c);
  assert.equal(buf.toString('ascii', peOffset, peOffset + 4), 'PE\0\0');

  const asciiContent = buf.toString('latin1');
  assert.equal(
    asciiContent.includes('mscoree.dll'),
    true,
    'Must target CLR mscoree.dll'
  );
  assert.equal(
    asciiContent.includes('web/index.html'),
    true,
    'Must embed web/index.html resource'
  );
  assert.equal(
    asciiContent.includes('web/sw.js'),
    true,
    'Must embed web/sw.js resource'
  );
  assert.equal(
    asciiContent.includes('web/rescripting-house.apk') ||
      asciiContent.includes('dist.rescripting-house.apk'),
    false,
    'Must NOT embed web/rescripting-house.apk resource inside RescriptingHouse_Vault.exe'
  );
  assert.equal(
    asciiContent.includes('All Products'),
    true,
    'Embedded React bundle must include full All Products editor'
  );
  assert.equal(
    asciiContent.includes('is-glass-tilting'),
    true,
    'Embedded React bundle must include 3D Glass-Pane Hover Tilt physics'
  );
  // Verify TrimStart(char[]) signature (05 20 01 0e 1d 03) is present in #Blob
  assert.ok(
    buf.includes(Buffer.from([0x05, 0x20, 0x01, 0x0e, 0x1d, 0x03])),
    'Metadata #Blob must include .NET Framework 4.x TrimStart(char[]) signature (05 20 01 0e 1d 03)'
  );
});

test('Multi-format parseVaultSyncFileContent, Zero-Plaintext Outbound Enforcement & trimmed password decryption resilience', async () => {
  const {
    parseVaultSyncFileContent,
    serializeVaultForFileSync,
    assertEncryptedVaultPayload,
    readImportedVaultFileText,
    openAndLinkExistingLocalSyncFile,
  } = await import('./fileSync.ts');
  const { parseStateFromJson } = await import('./apothecaryStore.ts');
  const initialState = getDefaultInitialState();
  const password = 'Quantum-Local-Vault-Password-2026!';

  // 0. Strictly block any attempt to serialize without a Master Password or with forcePortableUnencrypted=true
  await assert.rejects(
    async () => {
      await serializeVaultForFileSync(initialState, password, true);
    },
    /ZERO_PLAINTEXT_VIOLATION/
  );

  await assert.rejects(
    async () => {
      await serializeVaultForFileSync(initialState, undefined, false);
    },
    /Master Password/
  );

  // Verify assertEncryptedVaultPayload rejects raw state JSON and PortableSyncEnvelope
  assert.throws(() => {
    assertEncryptedVaultPayload(JSON.stringify(initialState));
  }, /ZERO_PLAINTEXT_VIOLATION/);

  const legacyPortableJson = JSON.stringify({
    magic: 'RE_VAULT_SYNC_V1',
    format: 'RE_PORTABLE_VAULT_SYNC_V2',
    version: 1,
    app: 'Re',
    exportedAt: new Date().toISOString(),
    mode: 'portable_sync',
    state: initialState,
  });
  assert.throws(() => {
    assertEncryptedVaultPayload(legacyPortableJson);
  }, /ZERO_PLAINTEXT_VIOLATION/);

  // 1. Encrypted .qvault.json envelope via serializeVaultForFileSync with explicit Master Password
  const { jsonString: encryptedJson, isEncrypted } =
    await serializeVaultForFileSync(initialState, password, false);
  assert.equal(isEncrypted, true);
  assert.doesNotThrow(() => {
    assertEncryptedVaultPayload(encryptedJson);
  });
  for (const prod of initialState.products) {
    assert.equal(
      encryptedJson.includes(prod.name),
      false,
      `Serialized .qvault.json must never contain plaintext product name: ${prod.name}`
    );
  }

  const parsedEncrypted = await parseVaultSyncFileContent(
    encryptedJson,
    `  ${password}  `
  );
  assert.equal(parsedEncrypted.success, true);
  assert.equal(parsedEncrypted.wasEncrypted, true);
  assert.equal(
    parsedEncrypted.state?.products.length,
    initialState.products.length
  );

  // 2. One-way legacy import of Portable Sync Envelope (RE_VAULT_SYNC_V1)
  const parsedPortable = await parseVaultSyncFileContent(legacyPortableJson);
  assert.equal(parsedPortable.success, true);
  assert.equal(parsedPortable.wasEncrypted, false);
  assert.equal(
    parsedPortable.state?.products.length,
    initialState.products.length
  );

  // 3. Rolling Auto-Backup Snapshot wrapper object
  const snapshotWrapperJson = JSON.stringify({
    id: 'snap-test-1',
    createdAt: new Date().toISOString(),
    reason: 'Unit Test Snapshot',
    itemCount: initialState.products.length,
    totalCostBasis: 100,
    isEncrypted: true,
    jsonPayload: encryptedJson,
  });
  const parsedSnapshot = await parseVaultSyncFileContent(
    snapshotWrapperJson,
    password
  );
  assert.equal(parsedSnapshot.success, true);
  assert.equal(parsedSnapshot.wasEncrypted, true);
  assert.equal(
    parsedSnapshot.state?.products.length,
    initialState.products.length
  );

  // 4. UTF-8 BOM, trailing null bytes, missing logs array, and { data: ... } wrapper resilience
  const partialBackupJson = `\uFEFF${JSON.stringify({
    data: {
      products: initialState.products,
      customers: initialState.customers,
    },
  })}\0\0`;
  const blobWithBom = new Blob([partialBackupJson], {
    type: 'application/octet-stream',
  });
  const sanitizedText = await readImportedVaultFileText(blobWithBom);
  assert.equal(sanitizedText.startsWith('\uFEFF'), false);
  assert.equal(sanitizedText.endsWith('\0'), false);

  const parsedPartial = parseStateFromJson(sanitizedText);
  assert.equal(parsedPartial.success, true);
  assert.equal(
    parsedPartial.state?.products.length,
    initialState.products.length
  );
  assert.ok(Array.isArray(parsedPartial.state?.logs));

  // 5. Verify openAndLinkExistingLocalSyncFile falls back cleanly when showOpenFilePicker is unavailable or throws SecurityError
  const prevWin = (globalThis as any).window;
  try {
    (globalThis as any).window = {
      showOpenFilePicker: async () => {
        const err = new Error('SecurityError on file:// protocol');
        err.name = 'SecurityError';
        throw err;
      },
    };
    const fallbackRes = await openAndLinkExistingLocalSyncFile();
    assert.equal(fallbackRes.success, false);
    assert.equal(fallbackRes.error, 'USE_FILE_INPUT_FALLBACK');
  } finally {
    (globalThis as any).window = prevWin;
  }
});

test('Quick PIN Lease Master Password Restoration & Android/Mobile Live Encrypted File Sync', async () => {
  const {
    armBiometricQuickUnlockAfterFullAuth,
    unlockVaultWithQuickPin,
    sealRamOnWindowClose,
  } = await import('./biometricQuickUnlock.ts');
  const {
    getUnlockedVaultSession,
    setUnlockedVaultSession,
    saveVaultSecurityConfig,
    createPasswordVerifier,
    getDefaultVaultSecurityConfig,
  } = await import('./quantumCrypto.ts');
  const {
    linkLiveLocalSyncFile,
    writeLiveLocalSyncFileIfLinked,
    hasLiveLocalSyncHandle,
    pullFromLinkedLocalSyncFile,
    assertEncryptedVaultPayload,
  } = await import('./fileSync.ts');

  const prevWin = (globalThis as any).window;
  const storageMap = new Map<string, string>();
  let androidWrittenFilename = '';
  let androidWrittenContent = '';

  try {
    (globalThis as any).window = {
      __IS_ANDROID_APK__: true,
      location: { protocol: 'https:', search: '?apk=1', hostname: 'rescripting-house.app' },
      localStorage: {
        getItem: (k: string) => storageMap.get(k) ?? null,
        setItem: (k: string, v: string) => storageMap.set(k, String(v)),
        removeItem: (k: string) => storageMap.delete(k),
      },
      sessionStorage: {
        getItem: () => null,
        setItem: () => {},
        removeItem: () => {},
      },
      dispatchEvent: () => true,
      AndroidNativeApp: {
        isApk: () => true,
        saveFileToDownloads: (fname: string, content: string) => {
          androidWrittenFilename = fname;
          androidWrittenContent = content;
          return `/storage/emulated/0/Download/${fname}`;
        },
      },
      VaultBridge: {
        getBoundVault: () =>
          JSON.stringify({
            ok: true,
            bound: true,
            exists: true,
            uri: 'content://com.android.externalstorage.documents/document/primary%3ARe_Vault_Active.qvault.json',
            displayName: 'Re_Vault_Active.qvault.json',
            canRead: true,
            canWrite: true,
            size: androidWrittenContent.length,
            lastModified: Date.now(),
          }),
        writeVault: (_uri: string, base64Payload: string) => {
          const decoded = decodeURIComponent(escape(atob(base64Payload)));
          androidWrittenFilename = 'Re_Vault_Active.qvault.json';
          androidWrittenContent = decoded;
          return JSON.stringify({
            ok: true,
            uri: 'content://com.android.externalstorage.documents/document/primary%3ARe_Vault_Active.qvault.json',
            displayName: 'Re_Vault_Active.qvault.json',
            size: decoded.length,
            lastModified: Date.now(),
          });
        },
        readVault: () =>
          JSON.stringify({
            ok: true,
            uri: 'content://com.android.externalstorage.documents/document/primary%3ARe_Vault_Active.qvault.json',
            displayName: 'Re_Vault_Active.qvault.json',
            base64: btoa(unescape(encodeURIComponent(androidWrittenContent))),
            content: androidWrittenContent,
            size: androidWrittenContent.length,
            lastModified: Date.now(),
          }),
      },
    };

    const initialState = getDefaultInitialState();
    const masterPw = 'Mobile-Android-Quantum-Master-Key#2026';
    const quickPin = '4829';

    const verifier = createPasswordVerifier(masterPw);
    saveVaultSecurityConfig({
      ...getDefaultVaultSecurityConfig(),
      isConfigured: true,
      passwordVerificationHash: verifier.hash,
      passwordVerificationSalt: verifier.salt,
    });
    setUnlockedVaultSession({
      password: masterPw,
      unlockedAt: new Date().toISOString(),
    });

    // 1. Arm Quick PIN lease with Master Password wrapped inside (in memory only)
    const lease = await armBiometricQuickUnlockAfterFullAuth(initialState, {
      passwordVerified: true,
      masterPassword: masterPw,
      quickPin,
      leaseDurationHours: 24,
    });
    assert.ok(lease);
    assert.ok(lease.wrappedMasterPasswordCiphertext);
    assert.equal(
      storageMap.has('rh_biometric_quick_unlock_lease_v3'),
      false,
      'Quick PIN lease must never be persisted to localStorage'
    );

    // 2. Simulate closing window / sealing RAM (clears unlockedVaultSession in memory)
    sealRamOnWindowClose();
    assert.equal(getUnlockedVaultSession(), null);

    // 3. Unlock with 4-Digit Quick PIN and verify Master Password session is restored!
    const unlocked = await unlockVaultWithQuickPin(quickPin);
    assert.equal(unlocked.masterPassword, masterPw);
    assert.equal(getUnlockedVaultSession()?.password, masterPw);

    // 4. Probe bound vault on Android APK via VaultBridge SAF URI and link
    const { probeBoundVaultStateForLogin } = await import('./fileSync.ts');
    await probeBoundVaultStateForLogin();
    const linkRes = await linkLiveLocalSyncFile(initialState);
    assert.equal(linkRes.success, true);
    assert.equal(linkRes.linked, true);
    assert.equal(hasLiveLocalSyncHandle(), true);
    assert.equal(linkRes.filename, 'Re_Vault_Active.qvault.json');
    assert.equal(androidWrittenFilename, 'Re_Vault_Active.qvault.json');
    assert.doesNotThrow(() => {
      assertEncryptedVaultPayload(androidWrittenContent);
    });
    assert.equal(
      storageMap.has('re_live_linked_file_payload_v2'),
      false,
      'Encrypted vault payload must not be mirrored in localStorage'
    );

    // 5. Modify state and verify writeLiveLocalSyncFileIfLinked auto-encrypts and overwrites the canonical file in place via Android SAF O_TRUNC
    androidWrittenFilename = '';
    const prevContent = androidWrittenContent;
    androidWrittenContent = '';
    const mutatedState = {
      ...initialState,
      products: initialState.products.slice(0, 5),
    };
    const autoSaved = await writeLiveLocalSyncFileIfLinked(mutatedState);
    assert.equal(autoSaved, true);
    assert.equal(
      androidWrittenFilename,
      'Re_Vault_Active.qvault.json',
      'Autosave must overwrite the exact canonical active vault file in place on Android SAF without duplicate suffixes'
    );
    assert.doesNotThrow(() => {
      assertEncryptedVaultPayload(androidWrittenContent);
    });
    assert.notEqual(androidWrittenContent, prevContent);

    // 6. Pull from linked file on mobile/Android and verify 5 batches are decrypted & restored
    const pulled = await pullFromLinkedLocalSyncFile();
    assert.equal(pulled.success, true);
    assert.equal(pulled.state?.products.length, 5);
  } finally {
    setUnlockedVaultSession(null);
    (globalThis as any).window = prevWin;
  }
});

test('In-Place Active Vault Overwrite & Structured Encrypted Background Version History (v1, v2...)', async () => {
  const {
    setUnlockedVaultSession,
    saveVaultSecurityConfig,
    createPasswordVerifier,
    getDefaultVaultSecurityConfig,
  } = await import('./quantumCrypto.ts');
  const {
    syncVaultToLocalFile,
    createRollingAutoBackup,
    loadRollingAutoBackups,
    clearAllRollingAutoBackups,
    assertEncryptedVaultPayload,
    CANONICAL_ACTIVE_VAULT_FILENAME,
  } = await import('./fileSync.ts');

  const prevWin = (globalThis as any).window;
  const storageMap = new Map<string, string>();
  let downloadCount = 0;
  let safWriteCount = 0;
  let lastDownloadedFilename = '';

  try {
    (globalThis as any).window = {
      __IS_ANDROID_APK__: true,
      location: { protocol: 'https:', search: '?apk=1', hostname: 'rescripting-house.app' },
      localStorage: {
        getItem: (k: string) => storageMap.get(k) ?? null,
        setItem: (k: string, v: string) => storageMap.set(k, String(v)),
        removeItem: (k: string) => storageMap.delete(k),
      },
      sessionStorage: {
        getItem: () => null,
        setItem: () => {},
        removeItem: () => {},
      },
      dispatchEvent: () => true,
      AndroidNativeApp: {
        isApk: () => true,
        saveFileToDownloads: (fname: string) => {
          downloadCount += 1;
          lastDownloadedFilename = fname;
          return `/storage/emulated/0/Download/${fname}`;
        },
      },
      VaultBridge: {
        getBoundVault: () =>
          JSON.stringify({
            ok: true,
            bound: true,
            exists: true,
            uri: `content://com.android.externalstorage.documents/document/primary%3A${CANONICAL_ACTIVE_VAULT_FILENAME}`,
            displayName: CANONICAL_ACTIVE_VAULT_FILENAME,
            canRead: true,
            canWrite: true,
            size: 1024,
            lastModified: Date.now(),
          }),
        writeVault: (_uri: string, base64Payload: string) => {
          safWriteCount += 1;
          lastDownloadedFilename = CANONICAL_ACTIVE_VAULT_FILENAME;
          return JSON.stringify({
            ok: true,
            uri: `content://com.android.externalstorage.documents/document/primary%3A${CANONICAL_ACTIVE_VAULT_FILENAME}`,
            displayName: CANONICAL_ACTIVE_VAULT_FILENAME,
            size: base64Payload.length,
            lastModified: Date.now(),
          });
        },
      },
    };

    const { probeBoundVaultStateForLogin } = await import('./fileSync.ts');
    await probeBoundVaultStateForLogin();

    const initialState = getDefaultInitialState();
    const masterPw = 'InPlace-Vault-Overwrite-Test-Key#2026';
    const verifier = createPasswordVerifier(masterPw);

    saveVaultSecurityConfig({
      ...getDefaultVaultSecurityConfig(),
      isConfigured: true,
      passwordVerificationHash: verifier.hash,
      passwordVerificationSalt: verifier.salt,
    });
    setUnlockedVaultSession({
      password: masterPw,
      unlockedAt: new Date().toISOString(),
    });
    clearAllRollingAutoBackups();

    // 1. Manual Save in Place (trigger: 'manual_save') executes a verified physical write on Android SAF -> 1 physical write
    const saveRes1 = await syncVaultToLocalFile(initialState, {
      explicitPassword: masterPw,
      downloadCopy: false,
      trigger: 'manual_save',
    });
    assert.equal(saveRes1.success, true);
    assert.equal(saveRes1.overwroteInPlace, true);
    assert.equal(saveRes1.filename, CANONICAL_ACTIVE_VAULT_FILENAME);
    assert.equal(safWriteCount, 1, 'Manual Save in Place on Android SAF must physically write via VaultBridge.writeVault');
    assert.equal(lastDownloadedFilename, CANONICAL_ACTIVE_VAULT_FILENAME);

    // 2. Verify structured background version v1 was created in memory only (not localStorage) and is encrypted
    const historyAfterSave1 = loadRollingAutoBackups();
    assert.equal(historyAfterSave1.length, 1);
    assert.equal(historyAfterSave1[0].versionNumber, 1);
    assert.equal(historyAfterSave1[0].trigger, 'manual_save');
    assert.doesNotThrow(() => {
      assertEncryptedVaultPayload(historyAfterSave1[0].jsonPayload);
    });
    assert.equal(storageMap.has('re_rolling_auto_backups_v1'), false);

    // 3. Deduplication check: non-forced autosave with identical state reuses v1 instead of bloating history
    const dupSnap = await createRollingAutoBackup(
      initialState,
      'Duplicate Autosave Check',
      false,
      'autosave'
    );
    assert.equal(dupSnap.versionNumber, 1);
    assert.equal(loadRollingAutoBackups().length, 1);

    // 4. Mutate state and autosave -> increments to v2 and overwrites bound SAF URI without extra Downloads copy
    const mutatedState = {
      ...initialState,
      products: initialState.products.slice(0, 3),
    };
    const saveRes2 = await syncVaultToLocalFile(mutatedState, {
      explicitPassword: masterPw,
      downloadCopy: false,
      trigger: 'autosave',
    });
    assert.equal(saveRes2.success, true);
    assert.equal(saveRes2.filename, CANONICAL_ACTIVE_VAULT_FILENAME);
    assert.equal(downloadCount, 0);
    assert.equal(safWriteCount, 2);

    const historyAfterSave2 = loadRollingAutoBackups();
    assert.equal(historyAfterSave2.length, 2);
    assert.equal(historyAfterSave2[0].versionNumber, 2);
    assert.equal(historyAfterSave2[1].versionNumber, 1);

    // 5. Explicit Export Copy (downloadCopy: true) downloads 1 copy with the canonical filename
    const exportRes = await syncVaultToLocalFile(mutatedState, {
      explicitPassword: masterPw,
      downloadCopy: true,
      trigger: 'manual_save',
    });
    assert.equal(exportRes.success, true);
    assert.equal(downloadCount, 1, 'Explicit Export Copy must trigger a physical file export');
    assert.equal(lastDownloadedFilename, CANONICAL_ACTIVE_VAULT_FILENAME);
  } finally {
    setUnlockedVaultSession(null);
    (globalThis as any).window = prevWin;
  }
});

test('canUseFileSystemAccessPicker correctly detects Android, file:// protocol, and iframe constraints', async () => {
  const { canUseFileSystemAccessPicker, triggerNativeFileInput } = await import('./fileSync.ts');
  const prevWindow = (globalThis as any).window;

  try {
    // 1. In Node.js / SSR (window is undefined) -> returns false
    (globalThis as any).window = undefined;
    assert.equal(canUseFileSystemAccessPicker(), false);

    // 2. Android APK environment -> returns false
    (globalThis as any).window = {
      __IS_ANDROID_APK__: true,
      showOpenFilePicker: () => Promise.resolve([]),
      location: { protocol: 'https:', search: '?apk=1' },
      self: {},
      top: {},
    };
    (globalThis as any).window.self = (globalThis as any).window;
    (globalThis as any).window.top = (globalThis as any).window;
    assert.equal(canUseFileSystemAccessPicker(), false);

    // 3. Windows environment without showOpenFilePicker -> returns false
    (globalThis as any).window = {
      location: { protocol: 'file:', search: '' },
      self: {},
      top: {},
    };
    (globalThis as any).window.self = (globalThis as any).window;
    (globalThis as any).window.top = (globalThis as any).window;
    assert.equal(canUseFileSystemAccessPicker(), false);

    // 4. Embedded iframe where showOpenFilePicker is exposed -> returns true (callers catch SecurityError and fall back gracefully)
    (globalThis as any).window = {
      showOpenFilePicker: () => Promise.resolve([]),
      location: { protocol: 'https:', search: '' },
      self: {},
      top: {}, // distinct reference
    };
    assert.equal(canUseFileSystemAccessPicker(), true);

    // 5. Standard top-level browser with showOpenFilePicker -> returns true
    (globalThis as any).window = {
      showOpenFilePicker: () => Promise.resolve([]),
      location: { protocol: 'https:', search: '' },
      self: {},
      top: {},
    };
    (globalThis as any).window.top = (globalThis as any).window.self;
    assert.equal(canUseFileSystemAccessPicker(), true);

    // 6. triggerNativeFileInput handles null element safely
    assert.doesNotThrow(() => {
      triggerNativeFileInput(null);
    });

    // 7. triggerNativeFileInput resets value and synchronously calls .click()
    let clickCalled = false;
    const fakeInput = {
      value: 'C:\\fakepath\\old.qvault.json',
      click: () => {
        clickCalled = true;
      },
    } as unknown as HTMLInputElement;

    triggerNativeFileInput(fakeInput);
    assert.equal(fakeInput.value, '');
    assert.equal(clickCalled, true);
  } finally {
    (globalThis as any).window = prevWindow;
  }
});

test('Android APK (public/rescripting-house.apk) implements WebChromeClient.onShowFileChooser and Activity.onActivityResult', async () => {
  const { execSync } = await import('node:child_process');
  const apkPath = 'public/rescripting-house.apk';

  // Extract classes.dex buffer directly from the APK archive
  const dexBuffer = execSync(`unzip -p "${apkPath}" classes.dex`);
  const dexAscii = dexBuffer.toString('latin1');

  // Verify WebChromeClient.onShowFileChooser is embedded in bytecode
  assert.ok(
    dexAscii.includes('onShowFileChooser'),
    'classes.dex must contain onShowFileChooser method'
  );

  // Verify Activity.onActivityResult is present to return URI to WebView
  assert.ok(
    dexAscii.includes('onActivityResult'),
    'classes.dex must contain onActivityResult callback'
  );

  // Verify native Android storage and open document intent actions
  assert.ok(
    dexAscii.includes('android.intent.action.OPEN_DOCUMENT') ||
    dexAscii.includes('android.intent.action.GET_CONTENT'),
    'classes.dex must trigger native system file chooser intent'
  );

  // Verify AndroidManifest.xml has versionName 2.6.0 (stored as UTF-16 in binary AXML)
  const manifestBuffer = execSync(`unzip -p "${apkPath}" AndroidManifest.xml`);
  const hasVersion260 = manifestBuffer.includes(Buffer.from('2\x00.\x006\x00.\x000\x00', 'binary')) ||
                        manifestBuffer.includes(Buffer.from('2.6.0', 'utf-8'));
  assert.ok(
    hasVersion260,
    'AndroidManifest.xml must reflect version 2.6.0'
  );
});

test('Security Hardening: constantTimeEqual, zeroizeBytes, Settings Quick PIN Config & Window-Blur Auto-Lock Default', async () => {
  const {
    constantTimeEqual,
    zeroizeBytes,
    configureOrUpdateQuickPinInSettings,
    syncStateToActiveBiometricLease,
    unlockVaultWithQuickPin,
    sealRamOnWindowClose,
    loadAutoLockTaskConfig,
    getValidBiometricQuickUnlockLease,
  } = await import('./biometricQuickUnlock.ts');
  const {
    setUnlockedVaultSession,
    getUnlockedVaultSession,
    saveVaultSecurityConfig,
    createPasswordVerifier,
    getDefaultVaultSecurityConfig,
  } = await import('./quantumCrypto.ts');

  // 1. Constant-time byte comparison
  const bufA = new Uint8Array([10, 20, 30, 40]);
  const bufB = new Uint8Array([10, 20, 30, 40]);
  const bufC = new Uint8Array([10, 20, 30, 41]);
  const bufD = new Uint8Array([10, 20, 30]);
  assert.equal(constantTimeEqual(bufA, bufB), true);
  assert.equal(constantTimeEqual(bufA, bufC), false);
  assert.equal(constantTimeEqual(bufA, bufD), false);

  // 2. Deterministic memory zeroization
  zeroizeBytes(bufA, bufC);
  assert.deepEqual(Array.from(bufA), [0, 0, 0, 0]);
  assert.deepEqual(Array.from(bufC), [0, 0, 0, 0]);

  const prevWin = (globalThis as any).window;
  const storageMap = new Map<string, string>();
  try {
    (globalThis as any).window = {
      __IS_ANDROID_APK__: true,
      location: { protocol: 'https:', search: '?apk=1', hostname: 'rescripting-house.app' },
      localStorage: {
        getItem: (k: string) => storageMap.get(k) ?? null,
        setItem: (k: string, v: string) => storageMap.set(k, String(v)),
        removeItem: (k: string) => storageMap.delete(k),
      },
      sessionStorage: {
        getItem: () => null,
        setItem: () => {},
        removeItem: () => {},
      },
      dispatchEvent: () => true,
    };

    // 3. Default AutoLockTaskConfig has lockOnBackground === true
    const defaultCfg = loadAutoLockTaskConfig();
    assert.equal(defaultCfg.lockOnBackground, true);

    // 4. Configure 4-Digit Quick PIN exclusively via Settings helper while unlocked with Master Password
    const initialState = getDefaultInitialState();
    const masterPw = 'Settings-PIN-Flow-Master-Key#2026';
    const verifier = createPasswordVerifier(masterPw);
    saveVaultSecurityConfig({
      ...getDefaultVaultSecurityConfig(),
      isConfigured: true,
      passwordVerificationHash: verifier.hash,
      passwordVerificationSalt: verifier.salt,
    });
    setUnlockedVaultSession({
      password: masterPw,
      unlockedAt: new Date().toISOString(),
    });

    const configuredLease = await configureOrUpdateQuickPinInSettings(initialState, {
      quickPin: '7391',
      leaseDurationHours: 0.25, // 15m preset
    });
    assert.ok(configuredLease);
    assert.equal(configuredLease.hasQuickPin, true);
    assert.equal(configuredLease.leaseDurationMinutes, 15);

    // 5. Simulate clearing in-memory PIN verifier, mutating state, and calling syncStateToActiveBiometricLease
    delete (globalThis as any).window.__ACTIVE_QUICK_PIN_VERIFIER__;
    const updatedState = {
      ...initialState,
      products: initialState.products.slice(0, 2),
    };
    await syncStateToActiveBiometricLease(updatedState);
    assert.ok(
      (globalThis as any).window.__ACTIVE_QUICK_PIN_VERIFIER__,
      'syncStateToActiveBiometricLease must recover wrapped PIN verifier on Android APK'
    );

    // 6. Simulate window-blur / background auto-lock sealing RAM and unlocking with 4-Digit Quick PIN
    sealRamOnWindowClose();
    assert.equal(getUnlockedVaultSession(), null);
    assert.ok(getValidBiometricQuickUnlockLease());

    // Wrong PIN must reject cleanly
    await assert.rejects(
      async () => {
        await unlockVaultWithQuickPin('0000');
      },
      /Incorrect Quick PIN/i
    );

    // Correct PIN restores mutated state and Master Password session
    const unlocked = await unlockVaultWithQuickPin('7391');
    assert.equal(unlocked.state.products.length, 2);
    assert.equal(unlocked.masterPassword, masterPw);
    assert.equal(getUnlockedVaultSession()?.password, masterPw);
  } finally {
    setUnlockedVaultSession(null);
    (globalThis as any).window = prevWin;
  }
});

test('Eradication of Passwordless Smart Lock & Android High-Priority Quick-Seal Notification', async () => {
  const {
    armBiometricQuickUnlockAfterFullAuth,
    configureOrUpdateQuickPinInSettings,
    unlockVaultWithBiometrics,
    getValidBiometricQuickUnlockLease,
    emergencyCloseDatabaseAndRevokeBiometrics,
    showPersistentVaultLockNotification,
    hasRememberedQuickPin,
    BIOMETRIC_LEASE_STORAGE_KEY,
  } = await import('./biometricQuickUnlock.ts');
  const {
    setUnlockedVaultSession,
    getUnlockedVaultSession,
    saveVaultSecurityConfig,
    createPasswordVerifier,
    getDefaultVaultSecurityConfig,
  } = await import('./quantumCrypto.ts');

  const prevWin = (globalThis as any).window;
  const prevNavDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const storageMap = new Map<string, string>();
  let nativeNotificationTitle = '';
  let nativeNotificationBody = '';
  let swNotificationTitle = '';
  let swNotificationOptions: any = null;

  try {
    (globalThis as any).window = {
      __IS_ANDROID_APK__: true,
      Notification: { permission: 'granted' },
      location: { protocol: 'https:', search: '?apk=1', hostname: 'rescripting-house.app' },
      localStorage: {
        getItem: (k: string) => storageMap.get(k) ?? null,
        setItem: (k: string, v: string) => storageMap.set(k, String(v)),
        removeItem: (k: string) => storageMap.delete(k),
      },
      sessionStorage: {
        getItem: () => null,
        setItem: () => {},
        removeItem: () => {},
      },
      dispatchEvent: () => true,
      AndroidNativeApp: {
        isApk: () => true,
        showPersistentVaultNotification: (title: string, body: string) => {
          nativeNotificationTitle = title;
          nativeNotificationBody = body;
        },
        dismissPersistentVaultNotification: () => {},
      },
    };
    Object.defineProperty(globalThis, 'navigator', {
      value: {
        serviceWorker: {
          ready: Promise.resolve({
            showNotification: async (title: string, opts: any) => {
              swNotificationTitle = title;
              swNotificationOptions = opts;
            },
            getNotifications: async () => [],
          }),
        },
      },
      configurable: true,
      writable: true,
    });

    const initialState = getDefaultInitialState();
    const masterPw = 'Android-Quick-Seal-Fortified-Key#2026';
    const verifier = createPasswordVerifier(masterPw);
    saveVaultSecurityConfig({
      ...getDefaultVaultSecurityConfig(),
      isConfigured: true,
      passwordVerificationHash: verifier.hash,
      passwordVerificationSalt: verifier.salt,
    });
    setUnlockedVaultSession({
      password: masterPw,
      unlockedAt: new Date().toISOString(),
    });

    // 1. Unlocking with Master Password when NO 4-Digit PIN is configured must NOT create a passwordless Smart Lock lease
    emergencyCloseDatabaseAndRevokeBiometrics();
    setUnlockedVaultSession({
      password: masterPw,
      unlockedAt: new Date().toISOString(),
    });
    const noPinLease = await armBiometricQuickUnlockAfterFullAuth(initialState, {
      passwordVerified: true,
      masterPassword: masterPw,
      leaseDurationHours: 24,
    });
    assert.equal(noPinLease, null, 'Must not create a passwordless Smart Lock lease when no 4-Digit PIN is set');
    assert.equal(getValidBiometricQuickUnlockLease(), null);

    // 2. Injecting a legacy passwordless lease (hasQuickPin: false) into localStorage must be immediately rejected & purged
    storageMap.set(
      BIOMETRIC_LEASE_STORAGE_KEY,
      JSON.stringify({
        version: 3,
        issuedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 3600_000).toISOString(),
        leaseDurationMinutes: 60,
        leaseDurationHours: 1,
        masterPasswordVerified: true,
        wrappedStateIv: 'AAAA',
        wrappedStateCiphertext: 'BBBB',
        platformLabel: 'Quick Lock Session',
        hasQuickPin: false,
      })
    );
    assert.equal(
      getValidBiometricQuickUnlockLease(),
      null,
      'Legacy passwordless Smart Lock lease must be rejected and purged'
    );
    assert.equal(storageMap.has(BIOMETRIC_LEASE_STORAGE_KEY), false);

    // 3. Configure 4-Digit Quick PIN (8426) in Settings -> creates valid PIN-bound lease
    const pinLease = await configureOrUpdateQuickPinInSettings(initialState, {
      quickPin: '8426',
      leaseDurationHours: 12,
    });
    assert.ok(pinLease);
    assert.equal(pinLease.hasQuickPin, true);
    assert.equal(hasRememberedQuickPin(), true);

    // 4. Attempting to unlock without providing a 4-Digit PIN must strictly reject
    await assert.rejects(
      async () => {
        await unlockVaultWithBiometrics({});
      },
      /Please enter your Quick PIN/i
    );

    // 5. Verify persistent high-priority Android Quick-Seal notification payload
    await showPersistentVaultLockNotification(pinLease, 'unlocked');
    assert.ok(
      nativeNotificationTitle.includes('Quick-Seal'),
      'Native Android notification title must feature Quick-Seal'
    );
    assert.ok(
      nativeNotificationBody.includes('Master Password'),
      'Native Android notification body must state that tapping forces Master Password'
    );
    assert.ok(swNotificationTitle.includes('Quick-Seal'));
    assert.equal(swNotificationOptions?.tag, 'rh-vault-quick-seal');
    assert.equal(swNotificationOptions?.ongoing, true);
    assert.equal(swNotificationOptions?.requireInteraction, true);
    assert.equal(swNotificationOptions?.actions?.[0]?.action, 'quick-seal');

    // 6. Trigger Emergency Quick-Seal -> wipes active 4-Digit PIN lease AND in-memory PIN verifier/profile per Item 0
    emergencyCloseDatabaseAndRevokeBiometrics();
    assert.equal(getUnlockedVaultSession(), null);
    assert.equal(
      getValidBiometricQuickUnlockLease(),
      null,
      'Quick-Seal must wipe the active 4-Digit PIN lease so Master Password is required'
    );
    assert.equal(
      hasRememberedQuickPin(),
      false,
      'Quick-Seal must wipe the in-memory PIN verifier and profile per Item 0'
    );

    // 7. Re-arming with explicit quickPin after Master Password unlock restores the in-memory PIN lease
    setUnlockedVaultSession({
      password: masterPw,
      unlockedAt: new Date().toISOString(),
    });
    const rearmedLease = await armBiometricQuickUnlockAfterFullAuth(initialState, {
      passwordVerified: true,
      masterPassword: masterPw,
      quickPin: '8426',
      leaseDurationHours: 12,
    });
    assert.ok(rearmedLease);
    assert.equal(rearmedLease.hasQuickPin, true);
  } finally {
    setUnlockedVaultSession(null);
    (globalThis as any).window = prevWin;
    if (prevNavDesc) {
      Object.defineProperty(globalThis, 'navigator', prevNavDesc);
    }
  }
});

test('Mobile Smart Lock Focus Guard & In-Progress Product/Transaction Form Protection', async () => {
  const {
    shouldTriggerFocusLossAutoLock,
    isInteractiveFormCurrentlyOpen,
    showPersistentVaultLockNotification,
  } = await import('./biometricQuickUnlock.ts');

  const prevWin = (globalThis as any).window;
  const prevDoc = (globalThis as any).document;
  let permissionRequested = false;

  try {
    (globalThis as any).__RH_SYSTEM_UI_IN_FLIGHT__ = false;
    (globalThis as any).__RH_FS_DIALOG_ACTIVE_UNTIL__ = 0;
    (globalThis as any).window = {
      __IS_ANDROID_APK__: false,
      Notification: {
        permission: 'default',
        requestPermission: async () => {
          permissionRequested = true;
          return 'default';
        },
      },
      localStorage: {
        getItem: () => null,
        setItem: () => {},
        removeItem: () => {},
      },
      sessionStorage: {
        getItem: () => null,
        setItem: () => {},
        removeItem: () => {},
      },
      dispatchEvent: () => true,
    };

    let mockHasActiveFormDom = false;
    (globalThis as any).document = {
      visibilityState: 'visible',
      querySelector: (sel: string) =>
        sel === '[data-active-form="true"]' && mockHasActiveFormDom ? {} : null,
      activeElement: null,
    };

    // 1. Mobile (android-m3) MUST NEVER auto-lock on window blur (e.g. native <select>, virtual keyboard, autofill)
    assert.equal(
      shouldTriggerFocusLossAutoLock({
        designMode: 'android-m3',
        eventType: 'blur',
        isFormActive: false,
      }),
      false,
      'Mobile must never auto-lock on window blur'
    );

    // 2. Mobile (android-m3) locks when truly backgrounded (visibilityState === hidden) and no form is open
    assert.equal(
      shouldTriggerFocusLossAutoLock({
        designMode: 'android-m3',
        eventType: 'visibilitychange',
        visibilityState: 'hidden',
        isFormActive: false,
      }),
      true,
      'Mobile locks when app is truly backgrounded outside of forms'
    );

    // 3. When a Product or Transaction form is open (via prop or DOM [data-active-form="true"]), auto-lock is completely prevented
    assert.equal(isInteractiveFormCurrentlyOpen(true), true);
    assert.equal(
      shouldTriggerFocusLossAutoLock({
        designMode: 'android-m3',
        eventType: 'visibilitychange',
        visibilityState: 'hidden',
        isFormActive: true,
      }),
      false,
      'Active form prop must prevent auto-lock on mobile backgrounding'
    );
    assert.equal(
      shouldTriggerFocusLossAutoLock({
        designMode: 'windows-fluent',
        eventType: 'blur',
        isFormActive: true,
      }),
      false,
      'Active form prop must prevent auto-lock on desktop blur'
    );

    // 3b. In-flight system UI (__RH_SYSTEM_UI_IN_FLIGHT__) prevents auto-lock while open, whereas DOM [data-active-form="true"] is ignored
    mockHasActiveFormDom = true;
    assert.equal(
      isInteractiveFormCurrentlyOpen(false),
      false,
      'DOM [data-active-form="true"] outside ProductModal must not suppress auto-lock'
    );
    (globalThis as any).__RH_SYSTEM_UI_IN_FLIGHT__ = true;
    assert.equal(isInteractiveFormCurrentlyOpen(false), true);
    assert.equal(
      shouldTriggerFocusLossAutoLock({
        designMode: 'windows-fluent',
        eventType: 'blur',
        isFormActive: false,
      }),
      false,
      'isSystemUiInFlight must prevent auto-lock while native picker/dialog is open'
    );
    (globalThis as any).__RH_SYSTEM_UI_IN_FLIGHT__ = false;

    // 4. Desktop (windows-fluent) preserves focus-loss auto-lock when idle outside of forms
    mockHasActiveFormDom = false;
    assert.equal(
      shouldTriggerFocusLossAutoLock({
        designMode: 'windows-fluent',
        eventType: 'blur',
        isFormActive: false,
      }),
      true,
      'Desktop locks on window blur when idle outside of forms'
    );

    // 5. showPersistentVaultLockNotification must never invoke Notification.requestPermission() when permission is default
    await showPersistentVaultLockNotification(null, 'unlocked');
    assert.equal(
      permissionRequested,
      false,
      'showPersistentVaultLockNotification must not trigger focus-stealing permission prompts'
    );
  } finally {
    (globalThis as any).window = prevWin;
    (globalThis as any).document = prevDoc;
  }
});

test('Android SAF Persistent Document URI Binding, Canonical Duplicate Suffix Stripping & Atomic Truncate-In-Place Overwrite', async () => {
  const { execSync } = await import('node:child_process');
  const {
    stripDuplicateVaultFilenameSuffix,
    bindAndroidSafDocumentUri,
    getBoundAndroidSafDocumentUri,
    ANDROID_SAF_PERSISTABLE_RW_FLAGS,
    commitImportedVaultState,
    syncVaultToLocalFile,
    getLiveLocalSyncFilename,
    loadRollingAutoBackups,
    clearAllRollingAutoBackups,
  } = await import('./fileSync.ts');
  const {
    setUnlockedVaultSession,
    saveVaultSecurityConfig,
    createPasswordVerifier,
    getDefaultVaultSecurityConfig,
  } = await import('./quantumCrypto.ts');

  // 1. Verify duplicate suffix stripping across all OS/legacy duplicate patterns
  assert.equal(
    stripDuplicateVaultFilenameSuffix('backup.qvault_01.json'),
    'backup.qvault.json'
  );
  assert.equal(
    stripDuplicateVaultFilenameSuffix('backup.qvault_2.json'),
    'backup.qvault.json'
  );
  assert.equal(
    stripDuplicateVaultFilenameSuffix('backup.qvault_99.json'),
    'backup.qvault.json'
  );
  assert.equal(
    stripDuplicateVaultFilenameSuffix('backup (1).qvault.json'),
    'backup.qvault.json'
  );
  assert.equal(
    stripDuplicateVaultFilenameSuffix('backup_01.qvault.json'),
    'backup.qvault.json'
  );
  assert.equal(
    stripDuplicateVaultFilenameSuffix('Re_Vault_Active (3).qvault.json'),
    'Re_Vault_Active.qvault.json'
  );
  assert.equal(
    stripDuplicateVaultFilenameSuffix('my_vault_copy_2.rhvault.json'),
    'my_vault.rhvault.json'
  );

  const prevWin = (globalThis as any).window;
  const storageMap = new Map<string, string>();
  const writtenFiles: string[] = [];

  try {
    (globalThis as any).window = {
      __IS_ANDROID_APK__: true,
      location: {
        protocol: 'https:',
        search: '?apk=1',
        hostname: 'rescripting-house.app',
      },
      localStorage: {
        getItem: (k: string) => storageMap.get(k) ?? null,
        setItem: (k: string, v: string) => storageMap.set(k, String(v)),
        removeItem: (k: string) => storageMap.delete(k),
      },
      sessionStorage: {
        getItem: () => null,
        setItem: () => {},
        removeItem: () => {},
      },
      dispatchEvent: () => true,
      AndroidNativeApp: {
        isApk: () => true,
        saveFileToDownloads: (fname: string) => {
          writtenFiles.push(fname);
          return `/storage/emulated/0/Download/${fname}`;
        },
      },
    };

    // 2. Verify SAF URI binding strips duplicate suffixes and records persistable RW flags (0x43)
    const binding = bindAndroidSafDocumentUri('backup.qvault_07.json');
    assert.equal(binding.canonicalFilename, 'backup.qvault.json');
    assert.equal(binding.flags, ANDROID_SAF_PERSISTABLE_RW_FLAGS);
    assert.equal(binding.writeMode, 'wt');
    assert.equal(
      getBoundAndroidSafDocumentUri('backup.qvault_07.json')?.canonicalFilename,
      'backup.qvault.json'
    );

    // 3. Import a duplicate-suffixed file (`backup.qvault_12.json`) and verify Save in Place
    //    overwrites the canonical `backup.qvault.json` across multiple saves without spawning duplicates
    const initialState = getDefaultInitialState();
    const masterPw = 'Android-SAF-Truncate-In-Place#2026';
    const verifier = createPasswordVerifier(masterPw);
    saveVaultSecurityConfig({
      ...getDefaultVaultSecurityConfig(),
      isConfigured: true,
      passwordVerificationHash: verifier.hash,
      passwordVerificationSalt: verifier.salt,
    });
    setUnlockedVaultSession({
      password: masterPw,
      unlockedAt: new Date().toISOString(),
    });
    clearAllRollingAutoBackups();

    await commitImportedVaultState(initialState, {
      password: masterPw,
      filename: 'backup.qvault_12.json',
      skipPreSwitchFlush: true,
    });
    assert.equal(getLiveLocalSyncFilename(), 'backup.qvault.json');
    assert.equal(
      writtenFiles.length,
      0,
      'commitImportedVaultState must not write on unlock/import (only actual mutations or manual saves write)'
    );

    const save1 = await syncVaultToLocalFile(initialState, {
      explicitPassword: masterPw,
      downloadCopy: false,
      trigger: 'manual_save',
    });
    assert.equal(save1.success, true);
    assert.equal(save1.filename, 'backup.qvault.json');
    assert.equal(save1.overwroteInPlace, true);

    const mutated = {
      ...initialState,
      products: initialState.products.slice(0, 4),
    };
    const save2 = await syncVaultToLocalFile(mutated, {
      explicitPassword: masterPw,
      downloadCopy: false,
      trigger: 'manual_save',
    });
    assert.equal(save2.success, true);
    assert.equal(save2.filename, 'backup.qvault.json');
    assert.deepEqual(writtenFiles, ['backup.qvault.json', 'backup.qvault.json']);

    // Version history snapshots remain strictly inside in-memory ring
    const internalHistory = loadRollingAutoBackups();
    assert.ok(internalHistory.length >= 2);

    // 4. Verify classes.dex in public/rescripting-house.apk is present and unmodified
    const dexBuffer = execSync('unzip -p "public/rescripting-house.apk" classes.dex');
    assert.ok(
      dexBuffer.subarray(0, 4).equals(Buffer.from('dex\n', 'ascii')),
      'classes.dex must have valid DEX magic header'
    );
  } finally {
    setUnlockedVaultSession(null);
    (globalThis as any).window = prevWin;
  }
});

test('Scalloped Radial Emerald Liquid-Glass Spider Webs & Nested Cart Strain Experience Log Reconciliation', async () => {
  const {
    generateArchitecturalSpiderWebGeometry,
    doesLogMatchCartStrain,
    getDefaultInitialState,
    logDosage,
    updateDosage,
    deleteDosage,
    exportStateToJson,
    parseStateFromJson,
  } = await import('./apothecaryStore.ts');

  // 1. Verify recognizable radial + scalloped concentric spider web geometry
  const webGeom = generateArchitecturalSpiderWebGeometry(328);
  assert.equal(webGeom.spokes.length, 9, 'Must generate 9 radial anchor spokes');
  assert.equal(
    webGeom.scallopedRings.length,
    7,
    'Must generate 7 concentric scalloped silk tiers'
  );
  assert.ok(
    webGeom.junctionNodes.length >= 60,
    'Must generate rounded micro-bevel junction nodes at spoke-ring intersections'
  );
  assert.ok(
    webGeom.anchorThreads.length >= 4,
    'Must include outer frame mooring threads'
  );

  // Verify each scalloped ring segment has 4 points (start, control1, control2, end)
  // where the inner control points sag inward toward the hub (radius < chord endpoints)
  const sampleRing = webGeom.scallopedRings[3];
  assert.equal(sampleRing.segments.length, 8);
  for (const seg of sampleRing.segments) {
    const pts = seg.points.split(' ').map((pair) => {
      const [x, y] = pair.split(',').map(Number);
      return Math.hypot(x, y);
    });
    assert.equal(pts.length, 4);
    const endpointAvgR = (pts[0] + pts[3]) / 2;
    assert.ok(
      pts[1] < endpointAvgR && pts[2] < endpointAvgR,
      'Scalloped catenary arc control points must dip inward toward the corner hub'
    );
  }

  // 2. Verify Cartridge Strain Experience Log creation & dual stock deduction (parent batch + strain count)
  let state = getDefaultInitialState();
  const cartProdBefore = state.products.find((p) => p.id === 'p_stock_fs_carts');
  assert.ok(cartProdBefore, 'Default state must include .5g Full Spectrum Carts');
  assert.equal(cartProdBefore.stock, 8);
  assert.equal(cartProdBefore.cartStrains?.[0]?.id, 'cs_fs_1');
  assert.equal(cartProdBefore.cartStrains?.[0]?.name, 'Papaya Punch');
  assert.equal(cartProdBefore.cartStrains?.[0]?.count, 4);
  assert.equal(cartProdBefore.cartStrains?.[1]?.id, 'cs_fs_2');
  assert.equal(cartProdBefore.cartStrains?.[1]?.name, 'Jet Fuel Gelato');
  assert.equal(cartProdBefore.cartStrains?.[1]?.count, 4);

  // Log a 1-cart experience for Papaya Punch (cs_fs_1) with stock deduction enabled
  const loggedRes = logDosage(state, {
    productId: 'p_stock_fs_carts',
    cartStrainId: 'cs_fs_1',
    cartStrainName: 'Papaya Punch',
    amount: 1,
    unit: 'carts',
    rating: 5,
    notes: 'Lush papaya terpene finish\nZero throat harshness',
    tags: ['Relaxing', 'Evening'],
    deductFromStock: true,
  });
  state = loggedRes.state;
  const createdLog = loggedRes.log;
  assert.equal(createdLog.cartStrainId, 'cs_fs_1');
  assert.equal(createdLog.cartStrainName, 'Papaya Punch');
  assert.equal(
    doesLogMatchCartStrain(createdLog, cartProdBefore.cartStrains![0]),
    true
  );
  assert.equal(
    doesLogMatchCartStrain(createdLog, cartProdBefore.cartStrains![1]),
    false
  );

  const cartProdAfterLog = state.products.find((p) => p.id === 'p_stock_fs_carts')!;
  assert.equal(cartProdAfterLog.stock, 7, 'Parent cartridge batch stock must deduct from 8 to 7');
  assert.equal(
    cartProdAfterLog.cartStrains?.find((s) => s.id === 'cs_fs_1')?.count,
    3,
    'Selected strain (Papaya Punch) count must deduct from 4 to 3'
  );
  assert.equal(
    cartProdAfterLog.cartStrains?.find((s) => s.id === 'cs_fs_2')?.count,
    4,
    'Unselected strain (Jet Fuel Gelato) count must remain 4'
  );

  // 3. Edit the experience log to switch strain from Papaya Punch (cs_fs_1) to Jet Fuel Gelato (cs_fs_2) and amount to 2 carts
  const updatedRes = updateDosage(state, createdLog.id, {
    cartStrainId: 'cs_fs_2',
    cartStrainName: 'Jet Fuel Gelato',
    amount: 2,
    unit: 'carts',
    deductFromStock: true,
  });
  state = updatedRes.state;
  assert.equal(updatedRes.log?.cartStrainId, 'cs_fs_2');
  assert.equal(updatedRes.log?.cartStrainName, 'Jet Fuel Gelato');

  const cartProdAfterEdit = state.products.find((p) => p.id === 'p_stock_fs_carts')!;
  assert.equal(
    cartProdAfterEdit.stock,
    6,
    'Parent cartridge batch stock must reconcile from 7 to 6 (total 2 deducted)'
  );
  assert.equal(
    cartProdAfterEdit.cartStrains?.find((s) => s.id === 'cs_fs_1')?.count,
    4,
    'Previous strain (Papaya Punch) count must be restored back to 4'
  );
  assert.equal(
    cartProdAfterEdit.cartStrains?.find((s) => s.id === 'cs_fs_2')?.count,
    2,
    'Newly assigned strain (Jet Fuel Gelato) count must deduct by 2 (from 4 to 2)'
  );

  // 4. Verify JSON serialization & parseStateFromJson round-trip preserves cartStrainId & cartStrainName
  const exportedJson = exportStateToJson(state);
  const parsedRes = parseStateFromJson(exportedJson);
  assert.equal(parsedRes.success, true);
  assert.equal(parsedRes.state?.logs[0]?.cartStrainId, 'cs_fs_2');
  assert.equal(parsedRes.state?.logs[0]?.cartStrainName, 'Jet Fuel Gelato');

  // 5. Delete the experience log with refundStock=true and verify both parent stock and strain count are restored
  state = deleteDosage(state, createdLog.id, true);
  const cartProdAfterDelete = state.products.find((p) => p.id === 'p_stock_fs_carts')!;
  assert.equal(
    cartProdAfterDelete.stock,
    8,
    'Parent cartridge batch stock must be restored to 8 after log deletion'
  );
  assert.equal(
    cartProdAfterDelete.cartStrains?.find((s) => s.id === 'cs_fs_2')?.count,
    4,
    'Jet Fuel Gelato strain count must be restored to 4 after log deletion'
  );
});

test('Login DOM Bounding-Box Tracing (Zero Invisible-Space Boxes), Volumetric Liquid-Glass Chambers & Zero External Card Drop Shadows', async () => {
  const fs = await import('node:fs');
  const {
    discoverVisibleCardHandles,
    sampleLiveCardBoxes,
    buildBatchedSvgPathsFromMeasuredBoxes,
  } = await import('./domBoundingBoxGeometry.ts');

  const prevWin = (globalThis as any).window;
  const prevDoc = (globalThis as any).document;
  const prevHTMLElement = (globalThis as any).HTMLElement;

  class MockElement {
    tagName: string;
    className: string;
    isConnected = true;
    classList: { contains: (cls: string) => boolean };
    attributes: Record<string, string>;
    style: Record<string, string>;
    parentElement: MockElement | null = null;
    children: MockElement[] = [];
    rect: { left: number; top: number; width: number; height: number; right: number; bottom: number };

    constructor(
      tagName: string,
      className: string,
      attributes: Record<string, string>,
      rect: { left: number; top: number; width: number; height: number },
      style: Record<string, string> = {}
    ) {
      this.tagName = tagName.toUpperCase();
      this.className = className;
      this.classList = {
        contains: (cls: string) => this.className.split(/\s+/).includes(cls),
      };
      this.attributes = attributes;
      this.style = {
        display: 'block',
        visibility: 'visible',
        opacity: '1',
        borderRadius: '6px',
        ...style,
      };
      this.rect = {
        ...rect,
        right: rect.left + rect.width,
        bottom: rect.top + rect.height,
      };
    }

    getAttribute(name: string): string | null {
      return this.attributes[name] ?? null;
    }

    hasAttribute(name: string): boolean {
      return Object.prototype.hasOwnProperty.call(this.attributes, name);
    }

    closest(): MockElement | null {
      return null;
    }

    contains(other: MockElement | null): boolean {
      let cur: MockElement | null = other;
      while (cur) {
        if (cur === this) return true;
        cur = cur.parentElement;
      }
      return false;
    }

    getBoundingClientRect() {
      return this.rect;
    }

    appendChild(child: MockElement) {
      child.parentElement = this;
      this.children.push(child);
      return child;
    }

    querySelectorAll() {
      const results: MockElement[] = [];
      const visit = (node: MockElement) => {
        for (const child of node.children) {
          if (child.getAttribute('data-silhouette-target') === 'true') {
            results.push(child);
          }
          visit(child);
        }
      };
      visit(this);
      return Object.assign(results, {
        item: (idx: number) => results[idx] ?? null,
      });
    }
  }

  try {
    (globalThis as any).HTMLElement = MockElement;

    // Construct a mock Login Portal tree where an entrance animation wrapper (.animate-glassStep3d)
    // is at frame-0 opacity: 0, containing the Portal Frame, File Loader, Auth Chamber, and Action Buttons
    const portalRoot = new MockElement(
      'div',
      'fixed inset-0 z-[200]',
      { 'data-login-portal-root': 'true', 'data-testid': 'vault-lock-gate-modal' },
      { left: 0, top: 0, width: 1280, height: 800 }
    );

    const portalFrame = new MockElement(
      'div',
      'relative w-full max-w-md faceted-modal-surface fluent-dialog-surface animate-portalIrisEnter',
      {
        'data-testid': 'login-portal-frame',
        'data-login-portal-root': 'true',
        'data-silhouette-target': 'true',
        'data-silhouette-keep-frame': 'true',
      },
      { left: 416, top: 96, width: 448, height: 608 },
      { opacity: '0' } // Frame-0 entrance keyframe opacity
    );
    portalRoot.appendChild(portalFrame);

    const overlayEl = new MockElement(
      'div',
      'pointer-events-none select-none',
      { 'data-silhouette-overlay': 'true', 'data-testid': 'login-step-exit-fractal' },
      { left: 416, top: 96, width: 448, height: 608 }
    );
    portalFrame.appendChild(overlayEl);

    const stepAnimWrapper = new MockElement(
      'div',
      'space-y-4 animate-glassStep3d',
      {},
      { left: 440, top: 210, width: 400, height: 440 },
      { opacity: '0' } // Frame-0 of glassStep3d
    );
    portalFrame.appendChild(stepAnimWrapper);

    const fileDropzone = new MockElement(
      'div',
      'rounded-md border p-3.5',
      {
        'data-testid': 'unified-local-file-dropzone',
        'data-silhouette-target': 'true',
      },
      { left: 440, top: 220, width: 400, height: 112 }
    );
    stepAnimWrapper.appendChild(fileDropzone);

    const authChamber = new MockElement(
      'div',
      'rounded-md border p-3.5 min-h-[276px]',
      {
        'data-testid': 'locked-geometry-auth-chamber',
        'data-silhouette-target': 'true',
        'data-silhouette-keep-frame': 'true',
      },
      { left: 440, top: 348, width: 400, height: 276 }
    );
    stepAnimWrapper.appendChild(authChamber);

    const unlockBtn = new MockElement(
      'button',
      'w-full py-3 rounded-md',
      {
        'data-testid': 'login-unlock-submit-btn',
        'data-silhouette-target': 'true',
        'data-silhouette-tier': 'control',
      },
      { left: 454, top: 556, width: 372, height: 46 }
    );
    authChamber.appendChild(unlockBtn);

    const downloadExeBtn = new MockElement(
      'a',
      'flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-md',
      {
        'data-testid': 'login-download-exe-btn',
        'data-silhouette-target': 'true',
        'data-silhouette-tier': 'control',
      },
      { left: 440, top: 642, width: 194, height: 38 }
    );
    stepAnimWrapper.appendChild(downloadExeBtn);

    const allCandidates = [
      portalFrame,
      fileDropzone,
      authChamber,
      unlockBtn,
      downloadExeBtn,
    ];

    (globalThis as any).window = {
      innerWidth: 1280,
      innerHeight: 800,
      getComputedStyle: (el: MockElement) => el.style,
    };
    (globalThis as any).document = {
      body: portalRoot,
      querySelectorAll: () => allCandidates,
    };

    // 1. Discover visible handles inside the Login Portal even during frame-0 opacity: 0 animation
    const handles = discoverVisibleCardHandles(overlayEl as unknown as HTMLElement, 16);
    assert.equal(
      handles.length,
      5,
      'Must discover Portal Frame, File Loader, Auth Chamber, Unlock Button, and EXE Button without dropping keep-frame containers or frame-0 animated nodes'
    );

    const measured = sampleLiveCardBoxes(
      handles,
      overlayEl as unknown as HTMLElement
    );
    assert.equal(measured.boxes.length, 5);
    assert.ok(
      measured.boxes.every((b) => !b.id.startsWith('fallback-card-')),
      'Live login DOM scan must NEVER emit synthetic invisible-space fallback boxes'
    );
    const controlBoxes = measured.boxes.filter((b) => b.tier === 'control');
    assert.equal(
      controlBoxes.length,
      2,
      'Action buttons with data-silhouette-tier="control" must be classified as control tier'
    );

    // 2. Verify empty live measurement with mounted overlayEl returns 0 boxes (no fallback-card-* or fallbackPoly)
    const emptyLive = sampleLiveCardBoxes(
      [],
      overlayEl as unknown as HTMLElement
    );
    assert.equal(
      emptyLive.boxes.length,
      0,
      'Mounted overlay with 0 visible targets must return 0 boxes instead of synthetic fallback boxes'
    );
    const emptySvgPaths = buildBatchedSvgPathsFromMeasuredBoxes(
      1280,
      800,
      emptyLive.boxes
    );
    assert.equal(
      emptySvgPaths.perimeterWireframeSvg,
      '',
      'Empty live measurement must not emit synthetic fallbackPoly SVG paths'
    );
    assert.equal(
      emptySvgPaths.panelFacetPolygonsSvg,
      '',
      'Empty live measurement must not emit synthetic panel facet SVG paths'
    );

    // 3. Verify CSS volumetric liquid-glass chambers & zero external card drop shadows
    const cssText = fs.readFileSync('src/index.css', 'utf-8');
    assert.ok(
      cssText.includes('.volumetric-liquid-glass-chamber {'),
      'src/index.css must define .volumetric-liquid-glass-chamber'
    );
    assert.ok(
      cssText.includes('.volumetric-glass-card-emerald {'),
      'src/index.css must define .volumetric-glass-card-emerald'
    );
    assert.ok(
      cssText.includes('.volumetric-note-well {'),
      'src/index.css must define .volumetric-note-well'
    );

    const isGlassTiltingMatch = cssText.match(/\.is-glass-tilting\s*\{([^}]*)\}/);
    assert.ok(isGlassTiltingMatch, '.is-glass-tilting rule must exist');
    assert.ok(
      !isGlassTiltingMatch[1].includes('0 18px 38px'),
      '.is-glass-tilting must not apply external drop shadow 0 18px 38px'
    );

    const fluentMicaMatch = cssText.match(/\.fluent-mica-surface\s*\{([^}]*)\}/);
    assert.ok(fluentMicaMatch, '.fluent-mica-surface rule must exist');
    assert.ok(
      !fluentMicaMatch[1].includes('0 14px 34px'),
      '.fluent-mica-surface must not apply external drop shadow 0 14px 34px'
    );

    // 4. Verify App.tsx guards main EmptyFractalGlassLattice with !isVaultLocked
    const appText = fs.readFileSync('src/App.tsx', 'utf-8');
    assert.ok(
      appText.includes('isExiting={!isVaultLocked && (Boolean(viewExitDirection) || splashHandoffActive)}'),
      'App.tsx must guard main EmptyFractalGlassLattice with !isVaultLocked so background empty states are never traced behind the login screen'
    );
  } finally {
    (globalThis as any).window = prevWin;
    (globalThis as any).document = prevDoc;
    (globalThis as any).HTMLElement = prevHTMLElement;
  }
});

test('Home Screen Decluttering, Auto-Saving Brand Registry, Universal Hierarchical Taxonomy & Global Search/Sort Engine', async () => {
  const fs = await import('node:fs');
  const {
    getDefaultInitialState,
    addProduct,
    updateProduct,
    rememberBrandInRegistry,
    extractGlobalTaxonomyIndex,
    matchesProductSearchAndTaxonomy,
    sortProductsByTaxonomyCriteria,
    logDosage,
  } = await import('./apothecaryStore.ts');

  // 1. Verify Home screen & Catalog card decluttering:
  //    HomeShowcaseView.tsx, ProductCard.tsx, and AllProductsView.tsx must NOT render CartridgeStrainExperienceBridge on cards/rows,
  //    while ProductDetail.tsx preserves CartridgeStrainExperienceBridge inside the Experience Viewer.
  const homeShowcaseCode = fs.readFileSync('src/components/HomeShowcaseView.tsx', 'utf-8');
  const productCardCode = fs.readFileSync('src/components/ProductCard.tsx', 'utf-8');
  const allProductsCode = fs.readFileSync('src/components/AllProductsView.tsx', 'utf-8');
  const productDetailCode = fs.readFileSync('src/components/ProductDetail.tsx', 'utf-8');
  const productModalCode = fs.readFileSync('src/components/ProductModal.tsx', 'utf-8');

  assert.equal(
    homeShowcaseCode.includes('CartridgeStrainExperienceBridge'),
    false,
    'HomeShowcaseView.tsx must not render the redundant strain quick-access card'
  );
  assert.equal(
    productCardCode.includes('CartridgeStrainExperienceBridge'),
    false,
    'ProductCard.tsx must not render the redundant strain quick-access card'
  );
  assert.equal(
    allProductsCode.includes('CartridgeStrainExperienceBridge'),
    false,
    'AllProductsView.tsx must not render the redundant strain quick-access card'
  );
  assert.equal(
    productDetailCode.includes('CartridgeStrainExperienceBridge'),
    true,
    'ProductDetail.tsx must preserve CartridgeStrainExperienceBridge inside the Experience Viewer'
  );

  // 2. Verify ProductModal replaces Strain / Origin / Hardware with the dedicated auto-saving Brand field & quick-select bar
  assert.equal(
    productModalCode.includes('Strain / Origin / Hardware'),
    false,
    'ProductModal.tsx must replace the underutilized Strain / Origin / Hardware label'
  );
  assert.equal(
    productModalCode.includes('data-testid="product-modal-brand-input"'),
    true,
    'ProductModal.tsx must include the dedicated auto-saving Brand input'
  );
  assert.equal(
    productModalCode.includes('data-testid="saved-brands-quick-select-bar"'),
    true,
    'ProductModal.tsx must include the Saved Brands quick-select bar'
  );

  // 3. Verify auto-saving Brand memorization & universal hierarchical taxonomy across all categories
  let state = getDefaultInitialState();
  assert.ok(
    Array.isArray(state.savedBrands) && state.savedBrands.length >= 4,
    'Initial state must populate savedBrands registry'
  );

  // Add a new Cold Cure product with a custom Brand, Product Type, Multiple Strains, and Creation Options
  const added = addProduct(state, {
    name: 'Emerald Glacier Live Rosin',
    brand: 'Solventless Guild',
    stock: 14,
    batchInitialStock: 14,
    unit: 'g',
    category: 'Cold Cure',
    productSubType: '73-159u Cold Cure',
    cartStrains: [
      { id: 'cc_strain_1', name: 'Papaya Melonz', count: 7, lineage: 'Indica' },
      { id: 'cc_strain_2', name: 'Z-Slushi', count: 7, lineage: 'Hybrid' },
    ],
    creationOptions: ['First Press', 'Single Source', 'Living Soil'],
    lowStockThreshold: 2,
    totalPurchaseCost: 420,
    sellingPrice: 55,
  });
  state = added.state;

  assert.equal(added.product.brand, 'Solventless Guild');
  assert.equal(added.product.productSubType, '73-159u Cold Cure');
  assert.equal(added.product.cartStrains?.length, 2);
  assert.deepEqual(added.product.creationOptions, [
    'First Press',
    'Single Source',
    'Living Soil',
  ]);
  assert.ok(
    state.savedBrands?.includes('Solventless Guild'),
    'Adding a product with a new Brand must automatically memorize the Brand in state.savedBrands'
  );
  assert.ok(
    state.savedCreationOptions?.includes('First Press'),
    'Adding a product with creationOptions must memorize options in state.savedCreationOptions'
  );

  // Update product with another Brand and verify auto-memorization
  const updated = updateProduct(state, added.product.id, {
    brand: 'Alpenglow Craft',
  });
  state = updated.state;
  assert.equal(updated.product?.brand, 'Alpenglow Craft');
  assert.ok(
    state.savedBrands?.includes('Alpenglow Craft'),
    'Updating a product Brand must auto-memorize the updated Brand in state.savedBrands'
  );

  // Verify direct rememberBrandInRegistry deduplicates case-insensitively and puts most recent first
  const dedupedBrands = rememberBrandInRegistry('alpenglow craft', state.savedBrands);
  assert.equal(dedupedBrands[0].toLowerCase(), 'alpenglow craft');
  assert.equal(
    dedupedBrands.filter((b) => b.toLowerCase() === 'alpenglow craft').length,
    1,
    'rememberBrandInRegistry must deduplicate brands case-insensitively'
  );

  // 4. Verify strain-specific experience logging works across non-Cartridge categories (e.g., Cold Cure)
  const doseLogged = logDosage(state, {
    productId: added.product.id,
    cartStrainId: 'cc_strain_1',
    cartStrainName: 'Papaya Melonz',
    amount: 1,
    unit: 'g',
    rating: 5,
    notes: 'Clean melt and tropical nose',
    tags: ['Relaxing'],
    deductFromStock: true,
  });
  state = doseLogged.state;
  const coldCureAfterDose = state.products.find((p) => p.id === added.product.id)!;
  assert.equal(coldCureAfterDose.stock, 13);
  assert.equal(
    coldCureAfterDose.cartStrains?.find((s) => s.id === 'cc_strain_1')?.count,
    6,
    'Logging a strain session on a Cold Cure batch must deduct from the selected strain count'
  );

  // 5. Verify Global Taxonomy Index extraction & Multi-Variable Search/Filtering/Sorting
  const taxIndex = extractGlobalTaxonomyIndex(
    state.products,
    state.savedBrands,
    state.savedCreationOptions
  );
  assert.ok(taxIndex.brands.includes('Alpenglow Craft'));
  assert.ok(taxIndex.strains.includes('Papaya Melonz'));
  assert.ok(taxIndex.strains.includes('Z-Slushi'));
  assert.ok(taxIndex.productTypes.includes('73-159u Cold Cure'));
  assert.ok(taxIndex.creationOptions.includes('First Press'));

  // Search by Brand, Strain, Product Type, Creation Option, and multi-token query
  assert.equal(
    matchesProductSearchAndTaxonomy(coldCureAfterDose, {
      query: 'alpenglow z-slushi first press',
    }),
    true,
    'Multi-token text query across Brand + Strain + Creation Option must match'
  );
  assert.equal(
    matchesProductSearchAndTaxonomy(coldCureAfterDose, {
      brand: 'Alpenglow Craft',
      strain: 'Papaya Melonz',
      productType: '73-159u Cold Cure',
      creationOption: 'Single Source',
    }),
    true,
    'Multi-tag filter across all 4 taxonomy tiers must match'
  );
  assert.equal(
    matchesProductSearchAndTaxonomy(coldCureAfterDose, {
      brand: 'Alpenglow Craft',
      strain: 'NonExistentStrain',
    }),
    false,
    'Mismatched strain filter must reject'
  );

  // Verify sorting by brand_asc, strain_asc, product_type_asc
  const sortedByBrand = sortProductsByTaxonomyCriteria(
    state.products,
    'brand_asc',
    state.logs
  );
  assert.equal(sortedByBrand[0].brand, '710 Labs');
  assert.ok(sortedByBrand.some((p) => p.brand === 'Alpenglow Craft'));
});

test('Search-Integrated Ultra-Mini Taxonomy Toggle, Faceted Emerald Liquid-Glass Chevrons & Platform-Optimized Quick Lock Architecture', async () => {
  const fs = await import('node:fs');

  const indexCss = fs.readFileSync('src/index.css', 'utf-8');
  const homeShowcaseCode = fs.readFileSync(
    'src/components/HomeShowcaseView.tsx',
    'utf-8'
  );
  const allProductsCode = fs.readFileSync(
    'src/components/AllProductsView.tsx',
    'utf-8'
  );
  const collapsibleCode = fs.readFileSync(
    'src/components/AngularCollapsibleSection.tsx',
    'utf-8'
  );
  const securityBarCode = fs.readFileSync(
    'src/components/PersistentVaultSecurityBar.tsx',
    'utf-8'
  );
  const navbarCode = fs.readFileSync('src/components/Navbar.tsx', 'utf-8');
  const appCode = fs.readFileSync('src/App.tsx', 'utf-8');

  // 1. Verify Search-Integrated Ultra-Mini Button Toggle-Hide for Taxonomy Filter & Sort Controls (Collapsed by Default inside Navbar Search)
  assert.ok(
    navbarCode.includes('data-testid="ultra-mini-taxonomy-toggle-btn"') &&
      navbarCode.includes('data-testid="search-integrated-taxonomy-tray"'),
    'Navbar.tsx must integrate the ultra-mini taxonomy toggle button and attached glass filter tray directly inside the search interface'
  );
  assert.ok(
    navbarCode.includes(
      'const [isTaxonomyTrayOpen, setIsTaxonomyTrayOpen] = useState(false);'
    ),
    'Navbar.tsx search-integrated taxonomy filter & sort controls must be collapsed by default'
  );
  assert.equal(
    homeShowcaseCode.includes('data-testid="home-taxonomy-filter-bar"'),
    false,
    'HomeShowcaseView.tsx must not render a redundant standalone page-body taxonomy filter bar'
  );
  assert.equal(
    allProductsCode.includes('data-testid="catalog-taxonomy-filter-bar"'),
    false,
    'AllProductsView.tsx must not render a redundant standalone page-body taxonomy filter bar'
  );
  assert.ok(
    indexCss.includes('.ultra-mini-taxonomy-toggle-btn {'),
    'src/index.css must define .ultra-mini-taxonomy-toggle-btn'
  );

  // 2. Verify Out-of-the-Way Thumb-Zone Mobile Search Dock (Swipe-Up or Instant Tap, Zero Long-Press)
  assert.ok(
    navbarCode.includes('data-testid="mobile-thumb-zone-search-dock"') &&
      navbarCode.includes('data-testid="mobile-search-sheet-trigger"'),
    'Navbar.tsx must relocate mobile-search-sheet-trigger into the lower-left thumb-zone search dock'
  );
  assert.ok(
    navbarCode.includes('deltaY <= -16'),
    'Mobile thumb-zone search trigger must support upward swipe gesture in addition to instant single tap'
  );

  // 3. Verify Eradication of Default White OS Arrows & Custom Faceted Emerald Liquid-Glass Chevrons
  assert.ok(
    indexCss.includes('appearance: none !important;') &&
      indexCss.includes("stroke='%23a9f2d5'") &&
      indexCss.includes("fill='rgba(16,185,129,0.34)'"),
    'src/index.css must strip default native <select> arrows and apply the custom faceted emerald liquid-glass chevron SVG'
  );
  assert.ok(
    indexCss.includes('select::-ms-expand') &&
      indexCss.includes("input[type='number']::-webkit-inner-spin-button"),
    'src/index.css must suppress Windows Edge/WebView2 select expand and number spin-button white arrows'
  );
  assert.ok(
    collapsibleCode.includes('export const EmeraldGlassChevron'),
    'AngularCollapsibleSection.tsx must export EmeraldGlassChevron'
  );
  assert.equal(
    homeShowcaseCode.includes('ArrowRight'),
    false,
    'HomeShowcaseView.tsx must replace default ArrowRight with EmeraldGlassChevron'
  );
  assert.equal(
    allProductsCode.includes('ChevronRight'),
    false,
    'AllProductsView.tsx must replace default ChevronRight with EmeraldGlassChevron'
  );

  // 4. Verify Platform-Optimized Quick Lock UI (Zero Wasted Space)
  assert.equal(
    securityBarCode.includes('data-testid="ambient-smart-lock-bar"'),
    false,
    'PersistentVaultSecurityBar.tsx must not render the redundant Quick Lock top bar row'
  );
  assert.ok(
    securityBarCode.includes('return null;') &&
      securityBarCode.includes(
        "showPersistentVaultLockNotification(currentLease, 'unlocked')"
      ),
    'PersistentVaultSecurityBar.tsx must operate as a headless controller syncing the native notification'
  );
  assert.ok(
    navbarCode.includes('data-testid="desktop-frame-quick-lock-btn"') &&
      navbarCode.includes('data-floating-position="bottom-right"') &&
      navbarCode.includes(
        'desktop-frame-quick-lock-btn faceted-btn-chamfer fixed bottom-5 right-5 z-50 no-print'
      ),
    'Navbar.tsx must station the floating red Quick Lock icon permanently in the bottom-right corner on desktop'
  );
  assert.ok(
    navbarCode.includes('if (e.shiftKey)') &&
      navbarCode.includes('onContextMenu={(e) => {'),
    'Desktop floating bottom-right red Quick Lock button must support Click for PIN lock and Shift+Click / Right-Click for Emergency Seal'
  );
  assert.ok(
    appCode.includes('onQuickLock={') &&
      appCode.includes('onEmergencyQuickSeal={handleFullSealAndRevokeBiometrics}'),
    'App.tsx must wire onQuickLock and onEmergencyQuickSeal into Navbar'
  );
});

test('Global Taxonomy Lifecycle Management (Edit & Delete Brands, Strains & Cart Types), Unified Emerald Liquid-Glass Dropdown & Diluted Organic Spider Webs', async () => {
  const fs = await import('node:fs');
  const {
    getDefaultInitialState,
    addProduct,
    renameTaxonomyRegistryItem,
    deleteTaxonomyRegistryItem,
    extractGlobalTaxonomyIndex,
    generateArchitecturalSpiderWebGeometry,
  } = await import('./apothecaryStore.ts');

  // 1. Verify Unified Collapsible Taxonomy Dropdown & Lifecycle Controls in ProductModal.tsx
  const productModalCode = fs.readFileSync(
    'src/components/ProductModal.tsx',
    'utf-8'
  );
  assert.ok(
    productModalCode.includes('data-testid="unified-taxonomy-dropdown-trigger"') &&
      productModalCode.includes('data-testid="unified-taxonomy-dropdown-panel"'),
    'ProductModal.tsx must consolidate Brand, Cart Type, and Strain selections into a unified collapsible dropdown'
  );
  assert.ok(
    productModalCode.includes(
      'const [isTaxonomyDropdownOpen, setIsTaxonomyDropdownOpen] = useState<boolean>(false);'
    ),
    'Unified taxonomy dropdown in ProductModal.tsx must be collapsed by default to prevent accidental taps'
  );
  assert.ok(
    productModalCode.includes('cart-hierarchy-glass-enter element-silhouette-shade-in'),
    'Unified taxonomy dropdown panel must use hardware-accelerated slow glass silhouette shade-in transitions'
  );
  assert.ok(
    productModalCode.includes('EmeraldGlassChevron'),
    'ProductModal.tsx must use custom-styled EmeraldGlassChevron arrows (zero default OS white arrows)'
  );
  assert.ok(
    productModalCode.includes('taxonomy-manage-edit-btn-') &&
      productModalCode.includes('taxonomy-manage-delete-btn-'),
    'ProductModal.tsx must render inline Edit and Delete controls for Brands, Cart Types, and Strains'
  );

  // 2. Verify Global Taxonomy Lifecycle Rename (Edit) and Delete (Wipe) across Registry & Products
  let state = getDefaultInitialState();
  const added = addProduct(state, {
    name: 'Test Lifecycle Rosin Cart',
    brand: 'TypoBrandName',
    stock: 6,
    batchInitialStock: 6,
    unit: 'carts',
    category: 'Cartridge',
    productSubType: 'TypoCartType',
    cartType: 'TypoCartType',
    cartStrains: [
      { id: 'st_1', name: 'TypoStrainOne', count: 3, lineage: 'Hybrid' },
      { id: 'st_2', name: 'ObsoleteStrainTwo', count: 3, lineage: 'Indica' },
    ],
    lowStockThreshold: 2,
  });
  state = added.state;

  assert.ok(state.savedBrands?.includes('TypoBrandName'));
  assert.ok(state.savedCartTypes?.includes('TypoCartType'));
  assert.ok(state.savedStrains?.includes('TypoStrainOne'));
  assert.ok(state.savedStrains?.includes('ObsoleteStrainTwo'));

  // Rename Brand, Cart Type, and Strain across registry and all products
  state = renameTaxonomyRegistryItem(
    state,
    'brand',
    'TypoBrandName',
    'VerifiedEmeraldBrand'
  );
  state = renameTaxonomyRegistryItem(
    state,
    'cartType',
    'TypoCartType',
    '1g Ceramic Live Rosin'
  );
  state = renameTaxonomyRegistryItem(
    state,
    'strain',
    'TypoStrainOne',
    'VerifiedPapayaFrost'
  );

  const updatedProd = state.products.find((p) => p.id === added.product.id)!;
  assert.equal(updatedProd.brand, 'VerifiedEmeraldBrand');
  assert.equal(updatedProd.productSubType, '1g Ceramic Live Rosin');
  assert.equal(updatedProd.cartType, '1g Ceramic Live Rosin');
  assert.equal(updatedProd.cartStrains?.[0]?.name, 'VerifiedPapayaFrost');

  const indexAfterRename = extractGlobalTaxonomyIndex(
    state.products,
    state.savedBrands,
    state.savedCreationOptions,
    state.savedCartTypes,
    state.savedStrains
  );
  assert.ok(indexAfterRename.brands.includes('VerifiedEmeraldBrand'));
  assert.equal(indexAfterRename.brands.includes('TypoBrandName'), false);
  assert.ok(indexAfterRename.productTypes.includes('1g Ceramic Live Rosin'));
  assert.equal(indexAfterRename.productTypes.includes('TypoCartType'), false);
  assert.ok(indexAfterRename.strains.includes('VerifiedPapayaFrost'));
  assert.equal(indexAfterRename.strains.includes('TypoStrainOne'), false);

  // Delete obsolete Strain, Cart Type, and Brand — verify permanent wipe & tombstone protection
  state = deleteTaxonomyRegistryItem(state, 'strain', 'ObsoleteStrainTwo');
  state = deleteTaxonomyRegistryItem(state, 'cartType', '1g Ceramic Live Rosin');
  state = deleteTaxonomyRegistryItem(state, 'brand', 'VerifiedEmeraldBrand');

  const prodAfterDelete = state.products.find((p) => p.id === added.product.id)!;
  assert.equal(prodAfterDelete.brand || '', '');
  assert.equal(prodAfterDelete.productSubType || '', '');
  assert.equal(prodAfterDelete.cartType || '', '');
  assert.equal(prodAfterDelete.cartStrains?.length, 1);
  assert.equal(prodAfterDelete.cartStrains?.[0]?.name, 'VerifiedPapayaFrost');

  // Even if a deleted preset name (e.g. '710 Labs' or '510 Thread') is deleted, tombstone prevents resurrection
  state = deleteTaxonomyRegistryItem(state, 'brand', '710 Labs');
  const indexAfterDelete = extractGlobalTaxonomyIndex(
    state.products,
    state.savedBrands,
    state.savedCreationOptions,
    state.savedCartTypes,
    state.savedStrains
  );
  assert.equal(
    indexAfterDelete.brands.includes('VerifiedEmeraldBrand'),
    false,
    'Deleted custom Brand must be permanently wiped from global index'
  );
  assert.equal(
    indexAfterDelete.brands.includes('710 Labs'),
    false,
    'Deleted seed/default Brand must be tombstoned so it does not resurrect'
  );
  assert.equal(
    indexAfterDelete.strains.includes('ObsoleteStrainTwo'),
    false,
    'Deleted Strain must be permanently wiped from global index'
  );

  // 3. Verify Diluted, Modular Organic Spider Webs
  const webComponentCode = fs.readFileSync(
    'src/components/SeasonalGeometricSpiderWebs.tsx',
    'utf-8'
  );
  assert.ok(
    webComponentCode.includes('stopOpacity="0.32"') &&
      webComponentCode.includes('strokeLinejoin="round"'),
    'SeasonalGeometricSpiderWebs.tsx must dilute corner web opacity and render slightly rounded polygonal silk rings'
  );
  const webGeom = generateArchitecturalSpiderWebGeometry(328);
  assert.ok(
    webGeom.scallopedRings[0].roundedPathD.startsWith('M '),
    'Scalloped concentric silk rings must provide roundedPathD geometry'
  );
});

test('Surgical Interface Polish: Login Screen Custom Emerald Glass Icons, 3-Column Vault Pathway Deck, 26px Mobile Search Hierarchy Square & Header Axis Alignment', async () => {
  const fs = await import('node:fs');

  const vaultLockCode = fs.readFileSync(
    'src/components/VaultLockGateModal.tsx',
    'utf-8'
  );
  const localVaultModalCode = fs.readFileSync(
    'src/components/LocalVaultFileModal.tsx',
    'utf-8'
  );
  const navbarCode = fs.readFileSync('src/components/Navbar.tsx', 'utf-8');
  const indexCss = fs.readFileSync('src/index.css', 'utf-8');

  // 1. Verify Decluttered Login Screen with Custom Emerald Liquid-Glass SVG Icons
  assert.ok(
    vaultLockCode.includes('EmeraldGlassVaultArchiveSvg') &&
      vaultLockCode.includes('EmeraldGlassClipboardSvg') &&
      vaultLockCode.includes('EmeraldGlassImportVaultSvg') &&
      vaultLockCode.includes('EmeraldGlassDeviceVaultSvg') &&
      vaultLockCode.includes('EmeraldGlassCreateVaultSvg') &&
      vaultLockCode.includes('EmeraldGlassWindowsExeSvg') &&
      vaultLockCode.includes('EmeraldGlassAndroidApkSvg'),
    'VaultLockGateModal.tsx must define and render custom-designed emerald liquid-glass SVG icons'
  );
  assert.equal(
    vaultLockCode.includes('<span className="hidden sm:inline">Local Files</span>'),
    false,
    'Redundant text label on login-local-files-btn must be stripped'
  );
  assert.equal(
    vaultLockCode.includes('<span className="truncate">Windows .EXE</span>'),
    false,
    'Redundant text label on login-download-exe-btn must be stripped in favor of custom icon'
  );
  assert.ok(
    vaultLockCode.includes('Unlock ') &&
      vaultLockCode.includes('Create Database & Unlock'),
    'Primary unlock and database creation submit buttons must retain clear text labels'
  );

  // 2. Verify Segmented Vault Pathway Deck (Zero Overlapping Hitboxes, No Device Vault)
  assert.ok(
    vaultLockCode.includes('data-testid="vault-pathway-segmented-deck"') &&
      vaultLockCode.includes('data-pathway="open-vault-file"') &&
      vaultLockCode.includes('data-pathway="create-new-vault"'),
    'VaultLockGateModal.tsx must separate Open vault file and Create vault file into a segmented glass action deck'
  );
  assert.ok(
    localVaultModalCode.includes('data-testid="modal-vault-pathway-deck"') &&
      localVaultModalCode.includes('Import pre-done QVault') &&
      localVaultModalCode.includes('Create new vault'),
    'LocalVaultFileModal.tsx must render distinct vault management pathways in a non-overlapping segmented deck'
  );

  // 3. Verify 26px Mobile Hierarchy Sorting Square & Non-Overlapping Search Hitboxes
  assert.ok(
    indexCss.includes('.ultra-mini-taxonomy-mobile-square {') &&
      indexCss.includes('width: 26px !important;') &&
      indexCss.includes('height: 26px !important;'),
    'src/index.css must define .ultra-mini-taxonomy-mobile-square as a compact 26px x 26px square'
  );
  assert.ok(
    navbarCode.includes('ultra-mini-taxonomy-mobile-square'),
    'Navbar.tsx mobile search bar must apply .ultra-mini-taxonomy-mobile-square to the hierarchy sorting button'
  );
  assert.ok(
    indexCss.includes(".floating-liquid-search-layer[data-expanded='false'] *") &&
      indexCss.includes('visibility: hidden;'),
    'Collapsed floating search layer and all descendants must be hidden and pointer-events-none so they never overlap header buttons'
  );

  // 4. Verify Desktop Red Quick Lock Relocated to Floating Bottom-Right Corner
  assert.equal(
    navbarCode.includes('self-start -mt-1.5'),
    false,
    'Desktop Quick Lock button must not use misaligned self-start -mt-1.5'
  );
  assert.ok(
    navbarCode.includes(
      'desktop-frame-quick-lock-btn faceted-btn-chamfer fixed bottom-5 right-5 z-50 no-print'
    ) && indexCss.includes('bottom: 1.25rem !important;'),
    'Desktop Quick Lock button must be stationed permanently in the bottom-right corner with isolated floating coordinates'
  );

  // 5. Verify Elimination of 4th Taxonomy Tier ('Creation Options') & Strict Sub-Dropdown Collapse-to-Hidden State
  const productModalCode = fs.readFileSync(
    'src/components/ProductModal.tsx',
    'utf-8'
  );
  assert.equal(
    productModalCode.includes('data-testid="creation-options-taxonomy-tier"'),
    false,
    'ProductModal.tsx must eliminate the redundant 4th categorization tier (creation-options-taxonomy-tier)'
  );
  assert.equal(
    navbarCode.includes('data-testid="search-taxonomy-creation-select"'),
    false,
    'Navbar.tsx search taxonomy filter tray must eliminate the Creation Options filter select'
  );
  assert.equal(
    productModalCode.includes("activeSubDropdown === 'brand' || activeSubDropdown === null"),
    false,
    'ProductModal.tsx must not force Brand sub-dropdown to remain visible when activeSubDropdown is null'
  );
  assert.ok(
    productModalCode.includes("setActiveSubDropdown(null);") &&
      productModalCode.includes("document.addEventListener('pointerdown', handleOutsidePointerDown);"),
    'ProductModal.tsx sub-dropdowns must initialize and collapse to null (minimal hidden state) when deselected or clicked outside'
  );
});

test('Data Portability & Security Boundary Audit: 3-Tier Dummy JSON Template Generator, Authenticated Full Vault Plain-Text Export & Master Password Re-Auth Gate', async () => {
  const fs = await import('node:fs');
  const {
    getDefaultInitialState,
    addProduct,
    generateZeroUserdataLegacyLlmTemplateJson,
    generateFullVaultPlainTextLlmJson,
    parseStateFromJson,
    LEGACY_LLM_TEMPLATE_FILENAME,
    FULL_VAULT_PLAINTEXT_EXPORT_FILENAME,
  } = await import('./apothecaryStore.ts');
  const {
    verifyMasterPasswordAndExportFullVaultPlainText,
  } = await import('./fileSync.ts');
  const {
    saveVaultSecurityConfig,
    createPasswordVerifier,
    getDefaultVaultSecurityConfig,
    encryptVaultState,
    saveLocalEncryptedVaultEnvelope,
    setUnlockedVaultSession,
  } = await import('./quantumCrypto.ts');

  // 1. Audit Dummy JSON Template Generator (Zero-Userdata, No Password Required, 3-Tier Taxonomy + Pre-Wrap Markdown)
  assert.equal(
    LEGACY_LLM_TEMPLATE_FILENAME,
    'Re_Legacy_LLM_Migration_Template.json'
  );
  const dummyTemplateRaw = generateZeroUserdataLegacyLlmTemplateJson();
  const dummyTemplateObj = JSON.parse(dummyTemplateRaw);

  assert.equal(
    dummyTemplateObj._llm_instructions.schemaVersion,
    'RE_LLM_INGESTION_SCHEMA_V6',
    'Dummy template must use upgraded V6 3-tier taxonomy schema'
  );
  assert.ok(
    dummyTemplateObj._llm_instructions.threeTierTaxonomyArchitecture,
    'Dummy template must document the 3-tier taxonomy architecture (Brand, Strain, Cart Type / Product Type)'
  );
  assert.ok(
    Array.isArray(dummyTemplateObj.savedBrands) &&
      dummyTemplateObj.savedBrands.length >= 3,
    'Dummy template must include top-level savedBrands registry'
  );
  assert.ok(
    Array.isArray(dummyTemplateObj.savedCartTypes) &&
      dummyTemplateObj.savedCartTypes.length >= 3,
    'Dummy template must include top-level savedCartTypes registry'
  );
  assert.ok(
    Array.isArray(dummyTemplateObj.savedStrains) &&
      dummyTemplateObj.savedStrains.length >= 3,
    'Dummy template must include top-level savedStrains registry'
  );
  assert.equal(
    'savedCreationOptions' in dummyTemplateObj,
    false,
    'Dummy template must strictly omit retired 4th tier savedCreationOptions'
  );
  for (const dummyProd of dummyTemplateObj.products) {
    assert.ok(dummyProd.brand, 'Every dummy template product must map Tier 1 Brand');
    assert.ok(
      dummyProd.productSubType,
      'Every dummy template product must map Tier 3 Product Type / Cart Type'
    );
    assert.ok(
      Array.isArray(dummyProd.cartStrains) && dummyProd.cartStrains.length >= 1,
      'Every dummy template product must map Tier 2 Strain breakdown'
    );
    assert.equal(
      'creationOptions' in dummyProd,
      false,
      'Dummy template products must omit creationOptions'
    );
    assert.ok(
      String(dummyProd.notes).includes('# ') &&
        String(dummyProd.notes).includes('• ') &&
        String(dummyProd.notes).includes('**') &&
        String(dummyProd.notes).includes('\n'),
      'Dummy template product notes must showcase markdown headers, bullets, bold text, and pre-wrap \\n line breaks'
    );
  }

  // Round-trip dummy template through parseStateFromJson
  const parsedDummy = parseStateFromJson(dummyTemplateRaw);
  assert.equal(parsedDummy.success, true);
  assert.equal(parsedDummy.state?.products.length, 3);
  assert.equal(parsedDummy.state?.products[0]?.brand, 'Example Craft Guild');
  assert.equal(
    parsedDummy.state?.products[0]?.productSubType,
    'Indoor Whole Flower'
  );

  // 2. Engineer & Verify Full Vault Plain-Text Export Schema & Round-Trip Fidelity
  let liveState = getDefaultInitialState();
  const customBatch = addProduct(liveState, {
    name: 'Emerald Prism Solventless Rosin',
    brand: 'Hyperreal Extraction Co.',
    productSubType: 'Cold Cure Rosin',
    cartType: 'Cold Cure Rosin',
    stock: 12,
    batchInitialStock: 12,
    unit: 'carts',
    category: 'Cartridge',
    cartStrains: [
      {
        id: 'strain_prism_1',
        name: 'Garlic Cocktail #7',
        lineage: 'GMO × Mimosa',
        count: 7,
        notes: 'Line 1: Loud savory citrus\nLine 2: Full-melt ceramic core',
      },
      {
        id: 'strain_prism_2',
        name: 'Papaya Syrup',
        lineage: 'Papaya ×Zkittlez',
        count: 5,
        notes: 'Line 1: Tropical candy finish\nLine 2: Zero burn at 2.2V',
      },
    ],
    lowStockThreshold: 2,
    totalPurchaseCost: 240,
    sellingPrice: 45,
    notes:
      '# Live Vault Batch\n• **Batch Math**: 12 carts @ $20.00/cart\n• **Storage**: Dark cold-cured glass vault at 38°F',
    tags: ['Reserved', 'Reserved: Alex', 'Cold Cure Rosin'],
  });
  liveState = customBatch.state;

  const fullPlainJson = generateFullVaultPlainTextLlmJson(liveState);
  const fullPlainObj = JSON.parse(fullPlainJson);

  assert.equal(
    fullPlainObj._llm_instructions.schemaVersion,
    'RE_FULL_VAULT_PLAINTEXT_LLM_EXPORT_V6'
  );
  assert.equal(
    fullPlainObj._llm_instructions.exportType,
    'AUTHENTICATED_FULL_VAULT_PLAINTEXT_JSON'
  );
  assert.ok(fullPlainObj.savedBrands.includes('Hyperreal Extraction Co.'));
  assert.ok(fullPlainObj.savedCartTypes.includes('Cold Cure Rosin'));
  assert.ok(fullPlainObj.savedStrains.includes('Garlic Cocktail #7'));
  assert.ok(fullPlainObj.savedStrains.includes('Papaya Syrup'));
  assert.equal(
    'savedCreationOptions' in fullPlainObj,
    false,
    'Full Vault Plain-Text Export must omit retired 4th tier savedCreationOptions'
  );

  const exportedPrism = fullPlainObj.products.find(
    (p: any) => p.name === 'Emerald Prism Solventless Rosin'
  );
  assert.ok(exportedPrism);
  assert.equal(exportedPrism.brand, 'Hyperreal Extraction Co.');
  assert.equal(exportedPrism.productSubType, 'Cold Cure Rosin');
  assert.equal(exportedPrism.cartType, 'Cold Cure Rosin');
  assert.equal(exportedPrism.cartStrains.length, 2);
  assert.equal(
    exportedPrism.cartStrains[0].notes,
    'Line 1: Loud savory citrus\nLine 2: Full-melt ceramic core',
    'Pre-wrap \\n line breaks in nested cartStrains[].notes must be preserved verbatim'
  );
  assert.equal(
    exportedPrism.notes,
    '# Live Vault Batch\n• **Batch Math**: 12 carts @ $20.00/cart\n• **Storage**: Dark cold-cured glass vault at 38°F',
    'Pre-wrap \\n line breaks and markdown in product notes must be preserved verbatim'
  );
  assert.equal(
    'creationOptions' in exportedPrism,
    false,
    'Full Vault Plain-Text Export products must omit retired creationOptions field'
  );

  // Round-trip Full Vault Plain-Text Export back through parseStateFromJson
  const roundTripParsed = parseStateFromJson(fullPlainJson);
  assert.equal(roundTripParsed.success, true);
  assert.equal(
    roundTripParsed.state?.products.length,
    liveState.products.length
  );
  const roundTripPrism = roundTripParsed.state?.products.find(
    (p) => p.name === 'Emerald Prism Solventless Rosin'
  );
  assert.ok(roundTripPrism);
  assert.equal(roundTripPrism.brand, 'Hyperreal Extraction Co.');
  assert.equal(roundTripPrism.productSubType, 'Cold Cure Rosin');
  assert.equal(
    roundTripPrism.cartStrains?.[0]?.notes,
    'Line 1: Loud savory citrus\nLine 2: Full-melt ceramic core'
  );

  // 3. Enforce Strict Master Password Re-Authentication Gate for Full Vault Plain-Text Export
  const prevWin = (globalThis as any).window;
  const storageMap = new Map<string, string>();
  try {
    (globalThis as any).window = {
      localStorage: {
        getItem: (k: string) => storageMap.get(k) ?? null,
        setItem: (k: string, v: string) => storageMap.set(k, String(v)),
        removeItem: (k: string) => storageMap.delete(k),
      },
      sessionStorage: {
        getItem: () => null,
        setItem: () => {},
        removeItem: () => {},
      },
      dispatchEvent: () => true,
    };

    const masterPw = 'Emerald-Liquid-Glass-Vault-Auth#2026';
    const verifier = createPasswordVerifier(masterPw);
    saveVaultSecurityConfig({
      ...getDefaultVaultSecurityConfig(),
      isConfigured: true,
      passwordVerificationHash: verifier.hash,
      passwordVerificationSalt: verifier.salt,
    });
    const encryptedEnvelope = await encryptVaultState(liveState, {
      password: masterPw,
    });
    saveLocalEncryptedVaultEnvelope(encryptedEnvelope);
    setUnlockedVaultSession({
      password: masterPw,
      unlockedAt: new Date().toISOString(),
    });

    // 3a. Empty password must be rejected
    const emptyRes = await verifyMasterPasswordAndExportFullVaultPlainText(
      liveState,
      '   ',
      { skipDownload: true }
    );
    assert.equal(emptyRes.success, false);
    assert.ok(emptyRes.error?.includes('AUTH_REQUIRED'));
    assert.equal(emptyRes.jsonString, undefined);

    // 3b. 4-Digit Quick PIN must be strictly rejected (Master Password required)
    const pinRes = await verifyMasterPasswordAndExportFullVaultPlainText(
      liveState,
      '4829',
      { skipDownload: true }
    );
    assert.equal(pinRes.success, false);
    assert.ok(pinRes.error?.includes('MASTER_PASSWORD_REQUIRED'));
    assert.equal(pinRes.jsonString, undefined);

    // 3c. Incorrect Master Password must be strictly rejected
    const wrongPwRes = await verifyMasterPasswordAndExportFullVaultPlainText(
      liveState,
      'Wrong-Master-Password-Attempt#999',
      { skipDownload: true }
    );
    assert.equal(wrongPwRes.success, false);
    assert.ok(wrongPwRes.error?.includes('INVALID_MASTER_PASSWORD'));
    assert.equal(wrongPwRes.jsonString, undefined);

    // 3d. Authentic Master Password succeeds, verifies envelope decryption, and returns full plain-text JSON
    const validRes = await verifyMasterPasswordAndExportFullVaultPlainText(
      liveState,
      masterPw,
      { skipDownload: true }
    );
    assert.equal(validRes.success, true);
    assert.equal(validRes.filename, FULL_VAULT_PLAINTEXT_EXPORT_FILENAME);
    assert.ok(
      validRes.jsonString?.includes('Emerald Prism Solventless Rosin') &&
        validRes.jsonString?.includes('RE_FULL_VAULT_PLAINTEXT_LLM_EXPORT_V6')
    );
  } finally {
    setUnlockedVaultSession(null);
    (globalThis as any).window = prevWin;
  }

  // 4. Verify Emerald Liquid-Glass Re-Authentication Modal & Trigger Buttons in LocalVaultFileModal and SettingsView
  const authModalCode = fs.readFileSync(
    'src/components/FullVaultPlainTextExportModal.tsx',
    'utf-8'
  );
  const localVaultModalCode = fs.readFileSync(
    'src/components/LocalVaultFileModal.tsx',
    'utf-8'
  );
  const settingsViewCode = fs.readFileSync(
    'src/components/SettingsView.tsx',
    'utf-8'
  );

  assert.ok(
    authModalCode.includes('data-testid="full-vault-plaintext-auth-modal"') &&
      authModalCode.includes(
        'data-testid="full-vault-plaintext-master-password-input"'
      ) &&
      authModalCode.includes(
        'data-testid="confirm-full-vault-plaintext-export-btn"'
      ) &&
      authModalCode.includes('volumetric-liquid-glass-chamber') &&
      authModalCode.includes('EmeraldGlassChevron'),
    'FullVaultPlainTextExportModal.tsx must render the emerald liquid-glass Master Password re-authentication gate with custom EmeraldGlassChevron and volumetric glass styling'
  );
  assert.ok(
    localVaultModalCode.includes(
      'data-testid="modal-full-vault-plaintext-export-btn"'
    ) && localVaultModalCode.includes('<FullVaultPlainTextExportModal'),
    'LocalVaultFileModal.tsx must expose the authenticated Full Vault Plain-Text Export trigger and modal'
  );
  assert.ok(
    settingsViewCode.includes(
      'data-testid="settings-full-vault-plaintext-export-btn"'
    ) && settingsViewCode.includes('<FullVaultPlainTextExportModal'),
    'SettingsView.tsx must expose the authenticated Full Vault Plain-Text Export trigger and modal'
  );
});

test('Ubiquitous Real-Time Atomic Save-in-Place, Emerald Liquid-Glass Icon-Only Decluttering & Floating Bottom-Right Quick Lock Audit', async () => {
  const fs = await import('node:fs');
  const appCode = fs.readFileSync('src/App.tsx', 'utf-8');
  const fileSyncCode = fs.readFileSync('src/utils/fileSync.ts', 'utf-8');
  const navbarCode = fs.readFileSync('src/components/Navbar.tsx', 'utf-8');
  const emeraldIconsCode = fs.readFileSync(
    'src/components/EmeraldGlassIcons.tsx',
    'utf-8'
  );
  const homeShowcaseCode = fs.readFileSync(
    'src/components/HomeShowcaseView.tsx',
    'utf-8'
  );
  const allProductsCode = fs.readFileSync(
    'src/components/AllProductsView.tsx',
    'utf-8'
  );
  const productCardCode = fs.readFileSync(
    'src/components/ProductCard.tsx',
    'utf-8'
  );
  const localVaultModalCode = fs.readFileSync(
    'src/components/LocalVaultFileModal.tsx',
    'utf-8'
  );
  const settingsViewCode = fs.readFileSync(
    'src/components/SettingsView.tsx',
    'utf-8'
  );

  // 1. Verify Ubiquitous Real-Time Atomic Save-in-Place (Zero Debounce + Android SAF Overwrite)
  assert.equal(
    appCode.includes('}, 450);'),
    false,
    'App.tsx must eliminate the 450ms debounce timer so every database edit triggers an immediate atomic Save-in-Place'
  );
  assert.ok(
    fileSyncCode.includes(
      'const safResult = await overwriteAndroidSafDocumentInPlace('
    ),
    'commitActiveVaultInPlaceAtomically in fileSync.ts must invoke overwriteAndroidSafDocumentInPlace for true atomic Scoped Storage (SAF) overwrite on Android'
  );

  // 2. Verify Custom Emerald Liquid-Glass Icons & Stripped Redundant Text Labels
  assert.ok(
    emeraldIconsCode.includes('EmeraldGlassHomeSvg') &&
      emeraldIconsCode.includes('EmeraldGlassCatalogSvg') &&
      emeraldIconsCode.includes('EmeraldGlassMarginsSvg') &&
      emeraldIconsCode.includes('EmeraldGlassCustomersSvg') &&
      emeraldIconsCode.includes('EmeraldGlassSettingsSvg') &&
      emeraldIconsCode.includes('EmeraldGlassSaveInPlaceSvg') &&
      emeraldIconsCode.includes('CrimsonGlassQuickLockSvg'),
    'EmeraldGlassIcons.tsx must export the custom multi-faceted emerald and crimson liquid-glass SVG icons'
  );
  assert.equal(
    navbarCode.includes('<span className="leading-none">{tab.label}</span>'),
    false,
    'Navbar.tsx must strip text labels from top navigation tabs'
  );
  assert.ok(
    homeShowcaseCode.includes('<EmeraldGlassDoseDropperSvg') &&
      homeShowcaseCode.includes('<EmeraldGlassSaleLedgerSvg') &&
      allProductsCode.includes('<EmeraldGlassDoseDropperSvg') &&
      allProductsCode.includes('<EmeraldGlassEditPencilSvg') &&
      productCardCode.includes('<EmeraldGlassDoseDropperSvg'),
    'Product cards and catalog rows must use custom emerald liquid-glass icon-only action buttons'
  );
  assert.ok(
    localVaultModalCode.includes('<EmeraldGlassSaveInPlaceSvg') &&
      settingsViewCode.includes('<EmeraldGlassSaveInPlaceSvg'),
    'Manual save buttons in LocalVaultFileModal and SettingsView must be preserved as compact icon-only backup triggers'
  );

  // 3. Verify Desktop Quick Lock Relocated to Floating Bottom-Right Corner
  assert.ok(
    navbarCode.includes('data-testid="desktop-frame-quick-lock-btn"') &&
      navbarCode.includes('data-floating-position="bottom-right"') &&
      navbarCode.includes('<CrimsonGlassQuickLockSvg'),
    'Navbar.tsx must render the floating bottom-right CrimsonGlassQuickLockSvg button outside the top header'
  );

  // 4. Verify Authentication Screen Cleanup: Removal of Redundant "See Password" Eye Toggle Icons on Login Screen & Desktop ::-ms-reveal Suppression
  const vaultLockCode = fs.readFileSync(
    'src/components/VaultLockGateModal.tsx',
    'utf-8'
  );
  const indexCss = fs.readFileSync('src/index.css', 'utf-8');
  assert.equal(
    vaultLockCode.includes('data-testid="login-password-visibility-toggle"'),
    false,
    'VaultLockGateModal.tsx must strip the redundant login-password-visibility-toggle eye icon from the password screen'
  );
  assert.equal(
    vaultLockCode.includes('data-testid="new-db-password-visibility-toggle"'),
    false,
    'VaultLockGateModal.tsx must strip the redundant new-db-password-visibility-toggle eye icon from the password setup screen'
  );
  assert.equal(
    vaultLockCode.includes('password-eye-toggle-btn'),
    false,
    'VaultLockGateModal.tsx must contain zero password-eye-toggle-btn elements'
  );
  assert.ok(
    indexCss.includes("input[type='password']::-ms-reveal") &&
      indexCss.includes("input[type='password']::-ms-clear"),
    'src/index.css must suppress native Edge/WebView2 ::-ms-reveal and ::-ms-clear duplicate password eye buttons on desktop'
  );

  // 5. Verify Instantaneous Atomic File Overwrite on Every Edit (Desktop FileSystemFileHandle + Android SAF + Auto-Bind on First Edit)
  const {
    dispatchVaultDatabaseMutation,
    commitImportedVaultState,
    unlinkLiveLocalSyncFile,
  } = await import('./fileSync.ts');
  const {
    saveVaultSecurityConfig,
    createPasswordVerifier,
    getDefaultVaultSecurityConfig,
    setUnlockedVaultSession,
    decryptVaultEnvelope,
  } = await import('./quantumCrypto.ts');

  const prevWin = (globalThis as any).window;
  const prevNavDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const storageMap = new Map<string, string>();
  let desktopDiskContent = '';
  let desktopHandleWriteCount = 0;
  let permissionRequestedCount = 0;

  try {
    const mockDesktopHandle = {
      name: 'Live_Desktop_Vault.qvault.json',
      queryPermission: async () =>
        permissionRequestedCount > 0 ? 'granted' : 'prompt',
      requestPermission: async () => {
        permissionRequestedCount += 1;
        return 'granted';
      },
      createWritable: async () => ({
        truncate: async () => {},
        write: async (data: string) => {
          desktopDiskContent = data;
          desktopHandleWriteCount += 1;
        },
        close: async () => {},
      }),
      getFile: async () => ({
        name: 'Live_Desktop_Vault.qvault.json',
        size: desktopDiskContent.length,
        text: async () => desktopDiskContent,
      }),
    };

    (globalThis as any).window = {
      location: { protocol: 'https:', search: '', hostname: 'localhost' },
      self: {},
      top: {},
      localStorage: {
        getItem: (k: string) => storageMap.get(k) ?? null,
        setItem: (k: string, v: string) => storageMap.set(k, String(v)),
        removeItem: (k: string) => storageMap.delete(k),
      },
      sessionStorage: {
        getItem: () => null,
        setItem: () => {},
        removeItem: () => {},
      },
      dispatchEvent: () => true,
      showSaveFilePicker: async () => mockDesktopHandle,
    };
    (globalThis as any).window.top = (globalThis as any).window.self;

    Object.defineProperty(globalThis, 'navigator', {
      value: {
        userActivation: { isActive: true },
      },
      configurable: true,
      writable: true,
    });

    await unlinkLiveLocalSyncFile();
    const initialState = getDefaultInitialState();
    const masterPw = 'RealTime-Atomic-Overwrite-Every-Edit#2026';
    const verifier = createPasswordVerifier(masterPw);
    saveVaultSecurityConfig({
      ...getDefaultVaultSecurityConfig(),
      isConfigured: true,
      passwordVerificationHash: verifier.hash,
      passwordVerificationSalt: verifier.salt,
    });
    setUnlockedVaultSession({
      password: masterPw,
      unlockedAt: new Date().toISOString(),
    });

    // Simulate binding a vault file handle via drag-and-drop and importing state
    const { bindDroppedDataTransferFileHandle } = await import('./fileSync.ts');
    await bindDroppedDataTransferFileHandle(
      {
        items: [
          {
            kind: 'file',
            getAsFileSystemHandle: async () => mockDesktopHandle,
          },
        ],
      } as any,
      'Live_Desktop_Vault.qvault.json'
    );
    await commitImportedVaultState(initialState, {
      password: masterPw,
      filename: 'Live_Desktop_Vault.qvault.json',
    });

    // Now perform a database edit via dispatchVaultDatabaseMutation (e.g. editing stock on a product)
    const editedState = {
      ...initialState,
      products: initialState.products.map((p, idx) =>
        idx === 0 ? { ...p, stock: 999, notes: 'Auto-overwritten on edit' } : p
      ),
    };
    const mutationRes = await dispatchVaultDatabaseMutation(
      editedState,
      'Edited Product Stock to 999'
    );
    assert.equal(mutationRes.success, true);
    assert.equal(mutationRes.overwroteInPlace, true);
    assert.equal(
      mutationRes.usedLiveHandle,
      true,
      'dispatchVaultDatabaseMutation must auto-bind and write directly to the OS FileSystemFileHandle on edit'
    );
    assert.equal(mutationRes.filename, 'Live_Desktop_Vault.qvault.json');
    assert.ok(
      desktopHandleWriteCount >= 1 && desktopDiskContent.length > 100,
      'Physical desktop file handle must be overwritten with encrypted ciphertext immediately upon edit'
    );
    assert.ok(
      permissionRequestedCount >= 1,
      'readwrite permission must be negotiated even when handle starts in prompt state'
    );

    // Decrypt the physical file written to disk and verify the 999 stock edit is persisted inside!
    const writtenEnvelope = JSON.parse(desktopDiskContent);
    const decryptedFromDisk = await decryptVaultEnvelope(writtenEnvelope, {
      password: masterPw,
    });
    assert.equal(decryptedFromDisk.state.products[0].stock, 999);
    assert.equal(
      decryptedFromDisk.state.products[0].notes,
      'Auto-overwritten on edit'
    );
  } finally {
    unlinkLiveLocalSyncFile();
    setUnlockedVaultSession(null);
    (globalThis as any).window = prevWin;
    if (prevNavDesc) {
      Object.defineProperty(globalThis, 'navigator', prevNavDesc);
    }
  }
});

test('Desktop Synchronous Write Access on Unlock/Drop, Background Atomic Overwrites & Pure GPU Layer Offloading', async () => {
  const fs = await import('node:fs');
  const {
    bindDroppedDataTransferFileHandle,
    requestImmediateDesktopWriteAccess,
    dispatchVaultDatabaseMutation,
    unlinkLiveLocalSyncFile,
    syncVaultToLocalFile,
    openAndLinkExistingLocalSyncFile,
    commitImportedVaultState,
    getPinnedActiveFileHandle,
  } = await import('./fileSync.ts');
  const { getDefaultInitialState } = await import('./apothecaryStore.ts');
  const {
    setUnlockedVaultSession,
    saveVaultSecurityConfig,
    createPasswordVerifier,
    getDefaultVaultSecurityConfig,
    decryptVaultEnvelope,
  } = await import('./quantumCrypto.ts');

  // 1. Verify DesktopExeSilhouetteTransition.tsx uses WebGL2 (#version 300 es) + 2D Canvas without redundant <svg> DOM
  const desktopTransitionSrc = fs.readFileSync(
    'src/components/DesktopExeSilhouetteTransition.tsx',
    'utf-8'
  );
  assert.ok(
    desktopTransitionSrc.includes('#version 300 es') &&
      desktopTransitionSrc.includes('desktop-exe-webgl2-liquid-glass-rim'),
    'DesktopExeSilhouetteTransition.tsx must use the WebGL2 (#version 300 es) GPU pipeline'
  );
  assert.equal(
    desktopTransitionSrc.includes('<svg'),
    false,
    'DesktopExeSilhouetteTransition.tsx must not render a redundant SVG DOM tree'
  );

  // 2. Verify glassPaneTilt.ts eliminates per-frame inherited CSS variable invalidation
  const tiltSrc = fs.readFileSync('src/utils/glassPaneTilt.ts', 'utf-8');
  assert.equal(
    tiltSrc.includes("setProperty('--glass-x'"),
    false,
    'glassPaneTilt.ts must not mutate inherited CSS custom properties on every animation frame'
  );
  assert.ok(
    tiltSrc.includes('is-glass-tilting'),
    'glassPaneTilt.ts must toggle .is-glass-tilting for GPU-composited hover illumination'
  );

  // 3. Verify src/index.css disables mask-composite ::before and multi-card backdrop-filter on .theme-windows-fluent
  const cssSrc = fs.readFileSync('src/index.css', 'utf-8');
  assert.ok(
    cssSrc.includes('.theme-windows-fluent .fluent-mica-surface::before'),
    'src/index.css must disable offscreen mask-composite ::before on .theme-windows-fluent cards'
  );
  assert.equal(
    cssSrc.includes('-webkit-mask-composite: xor'),
    false,
    'src/index.css must completely eradicate -webkit-mask-composite: xor'
  );
  assert.ok(
    cssSrc.includes('contain: layout style paint'),
    'src/index.css must enforce contain: layout style paint on volumetric glass surfaces'
  );

  // 3b. Verify RescriptingHouse_Vault.exe embeds the .NET 4.x HttpListener loopback server and web/* resources
  const exeBuf = fs.readFileSync('public/RescriptingHouse_Vault.exe');
  const exeAscii = exeBuf.toString('latin1');
  assert.ok(
    exeAscii.includes('mscoree.dll') &&
      exeAscii.includes('HttpListener') &&
      exeAscii.includes('web/index.html') &&
      exeAscii.includes('web/sw.js'),
    'RescriptingHouse_Vault.exe must embed the .NET 4.x HttpListener loopback server and web/* resources'
  );
  const peOff = exeBuf.readUInt32LE(0x3c);
  const peChecksum = exeBuf.readUInt32LE(peOff + 24 + 64);
  assert.ok(
    peChecksum !== 0,
    'RescriptingHouse_Vault.exe must have a valid non-zero PE Optional Header CheckSum'
  );

  // 4. Verify bindDroppedDataTransferFileHandle + requestImmediateDesktopWriteAccess allow background edits to overwrite in place even when userActivation expires
  const prevWin = (globalThis as any).window;
  const prevNavDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const storageMap = new Map<string, string>();
  let diskCiphertext = '';
  let writeCount = 0;
  let permState: 'prompt' | 'granted' = 'prompt';

  const droppedDesktopHandle = {
    name: 'Dropped_Desktop_Vault.qvault.json',
    queryPermission: async () => permState,
    requestPermission: async () => {
      // Only succeeds if user gesture is still active!
      if ((globalThis as any).navigator?.userActivation?.isActive) {
        permState = 'granted';
        return 'granted';
      }
      return 'prompt';
    },
    createWritable: async () => {
      if (permState !== 'granted') {
        throw new Error('NotAllowedError: Write permission not granted');
      }
      return {
        write: async (data: string) => {
          diskCiphertext = data;
          writeCount++;
        },
        close: async () => {},
      };
    },
    getFile: async () => ({
      name: 'Dropped_Desktop_Vault.qvault.json',
      size: diskCiphertext.length,
      text: async () => diskCiphertext,
    }),
  };

  try {
    (globalThis as any).window = {
      location: { protocol: 'http:', search: '', hostname: '127.0.0.1' },
      self: {},
      top: {},
      localStorage: {
        getItem: (k: string) => storageMap.get(k) ?? null,
        setItem: (k: string, v: string) => storageMap.set(k, String(v)),
        removeItem: (k: string) => storageMap.delete(k),
      },
      sessionStorage: {
        getItem: (k: string) => storageMap.get(k) ?? null,
        setItem: (k: string, v: string) => storageMap.set(k, String(v)),
        removeItem: (k: string) => storageMap.delete(k),
      },
      dispatchEvent: () => true,
    };
    (globalThis as any).window.top = (globalThis as any).window.self;

    // User gesture is active during file drop / unlock click
    Object.defineProperty(globalThis, 'navigator', {
      value: { userActivation: { isActive: true } },
      configurable: true,
      writable: true,
    });

    await unlinkLiveLocalSyncFile();
    const bound = await bindDroppedDataTransferFileHandle(
      {
        items: [
          {
            kind: 'file',
            getAsFileSystemHandle: async () => droppedDesktopHandle,
          },
        ],
      } as any,
      'Dropped_Desktop_Vault.qvault.json'
    );
    assert.ok(bound, 'bindDroppedDataTransferFileHandle must bind dropped FileSystemFileHandle');

    const writeGranted = await requestImmediateDesktopWriteAccess(
      'Dropped_Desktop_Vault.qvault.json',
      false
    );
    assert.equal(writeGranted, droppedDesktopHandle);
    assert.equal(permState, 'granted');

    // Now simulate user gesture expiring after async PBKDF2/ML-KEM or during subsequent edits
    Object.defineProperty(globalThis, 'navigator', {
      value: { userActivation: { isActive: false } },
      configurable: true,
      writable: true,
    });

    const initialState = getDefaultInitialState();
    const masterPw = 'Desktop-ZeroPrompt-Background-Overwrite#2026';
    const verifier = createPasswordVerifier(masterPw);
    saveVaultSecurityConfig({
      ...getDefaultVaultSecurityConfig(),
      isConfigured: true,
      passwordVerificationHash: verifier.hash,
      passwordVerificationSalt: verifier.salt,
    });
    setUnlockedVaultSession({
      password: masterPw,
      unlockedAt: new Date().toISOString(),
    });

    // Test single-flight coalesced atomic write queue: fire 3 rapid back-to-back mutations
    const edited1 = {
      ...initialState,
      products: initialState.products.map((p, i) =>
        i === 0 ? { ...p, stock: 775 } : p
      ),
    };
    const edited2 = {
      ...initialState,
      products: initialState.products.map((p, i) =>
        i === 0 ? { ...p, stock: 776 } : p
      ),
    };
    const edited3 = {
      ...initialState,
      products: initialState.products.map((p, i) =>
        i === 0 ? { ...p, stock: 777 } : p
      ),
    };
    const [res1, res2, res3] = await Promise.all([
      dispatchVaultDatabaseMutation(edited1, 'Stock updated to 775'),
      dispatchVaultDatabaseMutation(edited2, 'Stock updated to 776'),
      dispatchVaultDatabaseMutation(edited3, 'Stock updated to 777'),
    ]);
    assert.equal(res1.success, true);
    assert.equal(res2.success, true);
    assert.equal(res3.success, true);
    assert.equal(res3.usedLiveHandle, true);
    assert.equal(res3.overwroteInPlace, true);
    assert.ok(
      writeCount >= 1 && writeCount <= 2,
      'Single-flight coalescer must coalesce rapid concurrent mutations without running 3 separate writes'
    );

    const decrypted = await decryptVaultEnvelope(JSON.parse(diskCiphertext), {
      password: masterPw,
    });
    assert.equal(decrypted.state.products[0].stock, 777);

    // 5. Verify synchronous pre-encryption showSaveFilePicker in syncVaultToLocalFile & linkLiveLocalSyncFile
    //    when transient userActivation expires immediately after the first synchronous tick
    await unlinkLiveLocalSyncFile();
    let syncPickerCiphertext = '';
    let syncPickerPerm: 'prompt' | 'granted' = 'granted';
    (globalThis as any).window.showSaveFilePicker = async () => {
      if (!(globalThis as any).navigator?.userActivation?.isActive) {
        const err: any = new Error(
          'SecurityError: Must be handling a user gesture to show a file picker.'
        );
        err.name = 'SecurityError';
        throw err;
      }
      // Consume transient user activation as soon as the OS dialog opens!
      (globalThis as any).navigator.userActivation.isActive = false;
      return {
        name: 'PreEncrypt_Picked_Vault.qvault.json',
        queryPermission: async () => syncPickerPerm,
        requestPermission: async () => syncPickerPerm,
        createWritable: async () => ({
          write: async (data: string) => {
            syncPickerCiphertext = data;
          },
          close: async () => {},
        }),
        getFile: async () => ({
          name: 'PreEncrypt_Picked_Vault.qvault.json',
          size: syncPickerCiphertext.length,
          text: async () => syncPickerCiphertext,
        }),
      };
    };

    Object.defineProperty(globalThis, 'navigator', {
      value: { userActivation: { isActive: true } },
      configurable: true,
      writable: true,
    });

    const syncRes = await syncVaultToLocalFile(edited3, {
      explicitPassword: masterPw,
      downloadCopy: false,
      promptForHandleIfMissing: true,
      trigger: 'manual_save',
    });
    assert.equal(
      syncRes.success,
      true,
      'syncVaultToLocalFile must invoke showSaveFilePicker on the synchronous tick BEFORE async PBKDF2/ML-KEM encryption'
    );
    assert.equal(syncRes.usedLiveHandle, true);
    assert.equal(syncRes.filename, 'PreEncrypt_Picked_Vault.qvault.json');
    assert.ok(syncPickerCiphertext.length > 100);

    // 6. Verify openAndLinkExistingLocalSyncFile on the locked Login screen (where showOpenFilePicker consumes userActivation and returns a read-only handle)
    //    followed by Unlock gesture promotion to readwrite and background dispatchVaultDatabaseMutation
    await unlinkLiveLocalSyncFile();
    setUnlockedVaultSession(null);
    let openHandlePerm: 'prompt' | 'granted' = 'prompt';
    let openHandleDisk = syncPickerCiphertext;
    (globalThis as any).window.showOpenFilePicker = async () => {
      // OS open picker consumes user gesture and returns a handle in 'prompt' state for readwrite
      (globalThis as any).navigator.userActivation.isActive = false;
      return [
        {
          name: 'Existing_Windows_Vault.qvault.json',
          queryPermission: async () => openHandlePerm,
          requestPermission: async () => {
            if (!(globalThis as any).navigator?.userActivation?.isActive) {
              const err: any = new Error(
                'SecurityError: User activation is required to request permissions.'
              );
              err.name = 'SecurityError';
              throw err;
            }
            (globalThis as any).navigator.userActivation.isActive = false;
            openHandlePerm = 'granted';
            return 'granted';
          },
          createWritable: async () => {
            if (openHandlePerm !== 'granted') {
              throw new Error('NotAllowedError: Write permission not granted');
            }
            return {
              write: async (data: string) => {
                openHandleDisk = data;
              },
              close: async () => {},
            };
          },
          getFile: async () => ({
            name: 'Existing_Windows_Vault.qvault.json',
            size: openHandleDisk.length,
            text: async () => openHandleDisk,
          }),
        },
      ];
    };

    Object.defineProperty(globalThis, 'navigator', {
      value: { userActivation: { isActive: true } },
      configurable: true,
      writable: true,
    });
    const openRes = await openAndLinkExistingLocalSyncFile(undefined);
    assert.equal(openRes.needsPassword, true);
    assert.equal(openRes.filename, 'Existing_Windows_Vault.qvault.json');
    assert.equal(
      openHandlePerm,
      'prompt',
      'After showOpenFilePicker, handle is initially in prompt state for readwrite'
    );

    // Now user clicks "Unlock" (new user gesture!)
    (globalThis as any).navigator.userActivation.isActive = true;
    await requestImmediateDesktopWriteAccess(openRes.filename, true);
    setUnlockedVaultSession({
      password: masterPw,
      unlockedAt: new Date().toISOString(),
    });
    assert.equal(
      openHandlePerm,
      'granted',
      'Unlock gesture must promote the bound FileSystemFileHandle from prompt to granted on the synchronous click tick'
    );

    // Subsequent React state mutation when userActivation is false must overwrite Existing_Windows_Vault.qvault.json in place!
    (globalThis as any).navigator.userActivation.isActive = false;
    const edited4 = {
      ...edited3,
      products: edited3.products.map((p, i) =>
        i === 0 ? { ...p, stock: 999 } : p
      ),
    };
    const mutRes = await dispatchVaultDatabaseMutation(
      edited4,
      'Updated stock to 999 after unlock'
    );
    assert.equal(mutRes.success, true);
    assert.equal(mutRes.usedLiveHandle, true);
    assert.equal(mutRes.filename, 'Existing_Windows_Vault.qvault.json');
    const finalDecrypted = await decryptVaultEnvelope(
      JSON.parse(openHandleDisk),
      { password: masterPw }
    );
    assert.equal(finalDecrypted.state.products[0].stock, 999);
    // 7. Verify commitImportedVaultState NEVER wipes the globally pinned FileSystemFileHandle
    //    even if options.filename is 'Saved Device Vault' or differs from the picked handle's name,
    //    and dispatches 'rh-vault-overwritten-in-place' with usedLiveHandle === true!
    const dispatchedLiveEvents: Array<{ filename: string; usedLiveHandle: boolean }> = [];
    (globalThis as any).window.dispatchEvent = (ev: any) => {
      if (ev?.type === 'rh-vault-overwritten-in-place' && ev?.detail) {
        dispatchedLiveEvents.push({
          filename: ev.detail.filename,
          usedLiveHandle: Boolean(ev.detail.usedLiveHandle),
        });
      }
      return true;
    };

    await commitImportedVaultState(edited4, {
      password: masterPw,
      filename: 'Imported_Temporary_Label.qvault.json',
      reason: 'Unlocked & Re-Encrypted Local Vault',
    });
    assert.ok(
      (globalThis as any).__RH_ACTIVE_VAULT_FILE_HANDLE__,
      'Global __RH_ACTIVE_VAULT_FILE_HANDLE__ must remain locked in memory after commitImportedVaultState'
    );
    assert.equal(
      (globalThis as any).__RH_ACTIVE_VAULT_FILE_HANDLE__.name,
      'Existing_Windows_Vault.qvault.json'
    );

    const edited5 = {
      ...edited4,
      products: edited4.products.map((p, i) =>
        i === 0 ? { ...p, stock: 1234 } : p
      ),
    };
    const mutRes5 = await dispatchVaultDatabaseMutation(
      edited5,
      'Created/Updated product after commitImportedVaultState'
    );
    assert.equal(mutRes5.success, true);
    assert.equal(mutRes5.usedLiveHandle, true);
    assert.equal(mutRes5.filename, 'Existing_Windows_Vault.qvault.json');
    assert.ok(
      dispatchedLiveEvents.some(
        (e) =>
          e.usedLiveHandle === true &&
          e.filename === 'Existing_Windows_Vault.qvault.json'
      ),
      'rh-vault-overwritten-in-place must fire with usedLiveHandle: true on live handle overwrite'
    );
    const verifiedDisk5 = await decryptVaultEnvelope(
      JSON.parse(openHandleDisk),
      { password: masterPw }
    );
    assert.equal(verifiedDisk5.state.products[0].stock, 1234);

    // 8. Verify synchronous tick-0 RAM handle.requestPermission({ mode: 'readwrite' }) execution
    //    when transient user activation expires immediately at the first microtask boundary!
    const { triggerSynchronousRamHandlePermissionRequest } = await import(
      './fileSync.ts'
    );
    let tickZeroPermState: 'prompt' | 'granted' = 'prompt';
    let requestPermissionCalledSynchronouslyOnTickZero = false;
    let createWritableKeepExistingDataFlag: boolean | undefined = undefined;
    let tickZeroDiskContent = openHandleDisk;

    const strictTickZeroHandle = {
      kind: 'file',
      name: 'TickZero_Strict_Vault.qvault.json',
      queryPermission: async () => tickZeroPermState,
      requestPermission: (opts?: { mode?: string }) => {
        if (
          opts?.mode === 'readwrite' &&
          (globalThis as any).navigator?.userActivation?.isActive === true
        ) {
          requestPermissionCalledSynchronouslyOnTickZero = true;
          tickZeroPermState = 'granted';
          return Promise.resolve('granted');
        }
        return Promise.reject(
          new Error('SecurityError: Transient user activation expired before requestPermission')
        );
      },
      createWritable: async (opts?: { keepExistingData?: boolean }) => {
        if (tickZeroPermState !== 'granted') {
          throw new Error('NotAllowedError: Write permission not granted');
        }
        createWritableKeepExistingDataFlag = opts?.keepExistingData;
        return {
          truncate: async () => {},
          write: async (data: string) => {
            tickZeroDiskContent = data;
          },
          close: async () => {},
        };
      },
      getFile: async () => ({
        name: 'TickZero_Strict_Vault.qvault.json',
        size: tickZeroDiskContent.length,
        text: async () => tickZeroDiskContent,
      }),
    };

    // Pin handle in global RAM as pre-loaded on startup/unlock
    (globalThis as any).__RH_ACTIVE_VAULT_FILE_HANDLE__ = strictTickZeroHandle;
    // Arm transient user activation and schedule microtask to expire it immediately after synchronous tick 0!
    (globalThis as any).navigator.userActivation.isActive = true;
    queueMicrotask(() => {
      if ((globalThis as any).navigator?.userActivation) {
        (globalThis as any).navigator.userActivation.isActive = false;
      }
    });

    // Simulate clicking "Create Product" -> synchronous call on line 1 before any await
    const syncPermPromise = triggerSynchronousRamHandlePermissionRequest(true);
    assert.equal(
      requestPermissionCalledSynchronouslyOnTickZero,
      true,
      'handle.requestPermission({ mode: "readwrite" }) MUST be invoked synchronously on stack tick 0 before any microtask/await!'
    );

    const edited6 = {
      ...edited5,
      products: edited5.products.map((p, i) =>
        i === 0 ? { ...p, stock: 7777 } : p
      ),
    };
    const mutRes6 = await dispatchVaultDatabaseMutation(
      edited6,
      'Created Product via Tick-Zero Synchronous RAM Handle'
    );
    await syncPermPromise;

    assert.equal(mutRes6.success, true);
    assert.equal(mutRes6.usedLiveHandle, true);
    assert.equal(
      createWritableKeepExistingDataFlag,
      false,
      'createWritable({ keepExistingData: false }) must be explicitly used'
    );
    const verifiedDisk6 = await decryptVaultEnvelope(
      JSON.parse(tickZeroDiskContent),
      { password: masterPw }
    );
    assert.equal(verifiedDisk6.state.products[0].stock, 7777);
  } finally {
    unlinkLiveLocalSyncFile();
    setUnlockedVaultSession(null);
    (globalThis as any).window = prevWin;
    if (prevNavDesc) {
      Object.defineProperty(globalThis, 'navigator', prevNavDesc);
    }
  }
});

test('Desktop EXE Hotfix: inMemoryRememberedPinProfile Strict-Mode Declaration, RAM Zeroization on Quick Lock / Window Close, and Synchronous FSAA File Handle Binding', async () => {
  const {
    armBiometricQuickUnlockAfterFullAuth,
    loadRememberedQuickPinProfile,
    unlockVaultWithQuickPin,
    revokeBiometricQuickUnlockOnly,
    sealRamOnWindowClose,
  } = await import('./biometricQuickUnlock.ts');
  const {
    openAndBindVaultFileOnLogin,
    getPinnedActiveFileHandle,
    dispatchVaultDatabaseMutation,
    unlinkLiveLocalSyncFile,
  } = await import('./fileSync.ts');
  const { setUnlockedVaultSession } = await import('./quantumCrypto.ts');

  const prevWin = (globalThis as any).window;
  const prevNavDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const storageMap = new Map<string, string>();

  try {
    (globalThis as any).window = {
      isSecureContext: true,
      location: { origin: 'http://127.0.0.1:49871' },
      localStorage: {
        getItem: (k: string) => storageMap.get(k) ?? null,
        setItem: (k: string, v: string) => storageMap.set(k, String(v)),
        removeItem: (k: string) => storageMap.delete(k),
      },
      sessionStorage: {
        getItem: () => null,
        setItem: () => {},
        removeItem: () => {},
      },
      dispatchEvent: () => true,
      addEventListener: () => {},
      removeEventListener: () => {},
    };

    // 1. Verify inMemoryRememberedPinProfile and inMemoryRememberedPinWrapSecret never throw ReferenceError
    //    and are zeroed out on Quick Lock (revokeBiometricQuickUnlockOnly) and sealRamOnWindowClose()
    const initialState = getDefaultInitialState();
    const masterPw = 'Desktop-Hotfix-Master-Key-2026!';
    const quickPin = '4829';

    const lease = await armBiometricQuickUnlockAfterFullAuth(initialState, {
      passwordVerified: true,
      masterPassword: masterPw,
      quickPin,
      leaseDurationHours: 24,
    });
    assert.ok(lease, 'armBiometricQuickUnlockAfterFullAuth must succeed without ReferenceError');
    assert.equal(
      (globalThis as any).inMemoryRememberedPinProfile?.version,
      1,
      'globalThis.inMemoryRememberedPinProfile must be synchronized with module state'
    );
    assert.ok(
      (globalThis as any).inMemoryRememberedPinWrapSecret instanceof Uint8Array,
      'globalThis.inMemoryRememberedPinWrapSecret must be a Uint8Array while active'
    );

    const activeSecretRef = (globalThis as any).inMemoryRememberedPinWrapSecret as Uint8Array;
    const loadedProfile = loadRememberedQuickPinProfile();
    assert.ok(loadedProfile, 'loadRememberedQuickPinProfile must return active RAM PIN profile');

    const unlocked = await unlockVaultWithQuickPin(quickPin);
    assert.equal(unlocked.masterPassword, masterPw, 'Quick PIN must recover the wrapped master password');

    // Quick Lock must zeroize the wrap secret and clear inMemoryRememberedPinProfile
    revokeBiometricQuickUnlockOnly();
    assert.equal(
      (globalThis as any).inMemoryRememberedPinProfile,
      null,
      'Quick Lock must null out inMemoryRememberedPinProfile'
    );
    assert.equal(
      activeSecretRef.every((b) => b === 0),
      true,
      'Quick Lock must zeroize inMemoryRememberedPinWrapSecret bytes in place'
    );

    // Re-arm and verify sealRamOnWindowClose() also zeroes RAM PIN cache
    await armBiometricQuickUnlockAfterFullAuth(initialState, {
      passwordVerified: true,
      masterPassword: masterPw,
      quickPin,
      leaseDurationHours: 24,
    });
    const closeSecretRef = (globalThis as any).inMemoryRememberedPinWrapSecret as Uint8Array;
    assert.ok(closeSecretRef instanceof Uint8Array);
    sealRamOnWindowClose();
    assert.equal(
      (globalThis as any).inMemoryRememberedPinProfile,
      null,
      'sealRamOnWindowClose() must null out inMemoryRememberedPinProfile'
    );
    assert.equal(
      closeSecretRef.every((b) => b === 0),
      true,
      'sealRamOnWindowClose() must zeroize inMemoryRememberedPinWrapSecret bytes in place'
    );

    // 2. Verify openAndBindVaultFileOnLogin invokes showOpenFilePicker on synchronous stack tick 0,
    //    locks the FileSystemFileHandle into the global singleton, and enables atomic desktop writes
    const initialEnv = await encryptVaultState(initialState, {
      password: masterPw,
      securityMode: 'password_only',
      kdfIterationsOverride: 5000,
    });
    let diskPayload = JSON.stringify(initialEnv, null, 2);
    let pickerCalledOnTickZero = false;
    let permState: 'prompt' | 'granted' = 'prompt';

    const mockDesktopHandle = {
      kind: 'file',
      name: 'Desktop_Bound_Hotfix.qvault.json',
      queryPermission: async () => permState,
      requestPermission: async () => {
        permState = 'granted';
        return 'granted';
      },
      getFile: async () => ({
        name: 'Desktop_Bound_Hotfix.qvault.json',
        size: diskPayload.length,
        lastModified: Date.now(),
        text: async () => diskPayload,
      }),
      createWritable: async () => ({
        truncate: async () => {},
        write: async (data: string) => {
          diskPayload = data;
        },
        close: async () => {},
      }),
    };

    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      writable: true,
      value: {
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0.0.0 Electron/33.0.0',
        userActivation: { isActive: true, hasBeenActive: true },
      },
    });

    (globalThis as any).window = {
      isSecureContext: true,
      location: { origin: 'http://127.0.0.1:51799' },
      dispatchEvent: () => true,
      addEventListener: () => {},
      removeEventListener: () => {},
      showOpenFilePicker: async () => {
        if ((globalThis as any).navigator?.userActivation?.isActive === true) {
          pickerCalledOnTickZero = true;
        }
        return [mockDesktopHandle];
      },
    };

    queueMicrotask(() => {
      if ((globalThis as any).navigator?.userActivation) {
        (globalThis as any).navigator.userActivation.isActive = false;
      }
    });

    const bindResult = await openAndBindVaultFileOnLogin();
    assert.equal(
      pickerCalledOnTickZero,
      true,
      'openAndBindVaultFileOnLogin must call window.showOpenFilePicker synchronously on stack tick 0'
    );
    assert.equal(bindResult.ok, true);
    assert.equal(bindResult.status?.gateState, 'bound-present');
    assert.equal(bindResult.status?.permissionState, 'granted');
    assert.equal(
      getPinnedActiveFileHandle(),
      mockDesktopHandle,
      'Desktop FileSystemFileHandle must be locked into the synchronous global singleton'
    );
    assert.equal(
      (globalThis as any).__RH_ACTIVE_VAULT_FILE_HANDLE__,
      mockDesktopHandle,
      'globalThis.__RH_ACTIVE_VAULT_FILE_HANDLE__ must reference the bound handle'
    );

    setUnlockedVaultSession({
      password: masterPw,
      unlockedAt: new Date().toISOString(),
    });

    const mutatedState = {
      ...initialState,
      products: initialState.products.map((p, idx) =>
        idx === 0 ? { ...p, stock: 9191 } : p
      ),
    };
    const writeRes = await dispatchVaultDatabaseMutation(
      mutatedState,
      'Desktop Hotfix Atomic Write After Picker Bind'
    );
    assert.equal(writeRes.success, true);
    assert.equal(writeRes.usedLiveHandle, true);

    const decryptedFromDisk = await decryptVaultEnvelope(JSON.parse(diskPayload), {
      password: masterPw,
    });
    assert.equal(decryptedFromDisk.state.products[0].stock, 9191);
  } finally {
    unlinkLiveLocalSyncFile();
    setUnlockedVaultSession(null);
    (globalThis as any).window = prevWin;
    if (prevNavDesc) {
      Object.defineProperty(globalThis, 'navigator', prevNavDesc);
    }
  }
});

test('Windows Desktop EXE Chromium-Enforced Process Launch, Native Dependency Fallback & APK Download Revocation', async () => {
  const fs = await import('node:fs');
  const {
    generateWindows11HomeNativeCSharpSource,
    generateWindows11HomePowerShellScript,
    generateWindows11HomeLauncherCmd,
    isChromiumFileSystemAccessSupported,
  } = await import('./platform.ts');

  // 1. Verify Launcher.cs enforces Chromium discovery (chrome.exe, msedge.exe, brave.exe) via Registry and common install paths
  const launcherCs = fs.readFileSync('Launcher.cs', 'utf-8');
  assert.ok(
    launcherCs.includes('ResolveInstalledChromiumBrowser') &&
      launcherCs.includes('OpenChromiumBrowser') &&
      launcherCs.includes('ShowChromiumDependencyFallbackMessageBox') &&
      launcherCs.includes('GetChromiumRequiredFallbackHtml'),
    'Launcher.cs must implement ResolveInstalledChromiumBrowser, OpenChromiumBrowser, ShowChromiumDependencyFallbackMessageBox, and GetChromiumRequiredFallbackHtml'
  );
  assert.ok(
    launcherCs.includes('"chrome.exe"') &&
      launcherCs.includes('"msedge.exe"') &&
      launcherCs.includes('"brave.exe"'),
    'Launcher.cs must scan for chrome.exe, msedge.exe, and brave.exe'
  );
  assert.ok(
    launcherCs.includes('SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\') &&
      launcherCs.includes('SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\App Paths\\') &&
      launcherCs.includes('Google\\Chrome\\Application\\chrome.exe') &&
      launcherCs.includes('Microsoft\\Edge\\Application\\msedge.exe') &&
      launcherCs.includes('BraveSoftware\\Brave-Browser\\Application\\brave.exe'),
    'Launcher.cs must scan Windows Registry App Paths and ProgramFiles / ProgramFiles(x86) / LocalAppData paths'
  );
  assert.equal(
    launcherCs.includes('UseShellExecute = true'),
    false,
    'Launcher.cs must never blindly launch the system default browser with UseShellExecute = true'
  );
  assert.ok(
    launcherCs.includes('psi.FileName = chromiumExe;') &&
      launcherCs.includes('psi.UseShellExecute = false;'),
    'Launcher.cs must explicitly target the discovered Chromium executable with UseShellExecute = false'
  );
  assert.ok(
    launcherCs.includes('https://www.google.com/chrome/') &&
      launcherCs.includes('https://www.microsoft.com/edge') &&
      launcherCs.includes('https://brave.com/download/'),
    'Launcher.cs fallback must provide official secure download links for Chrome, Edge, and Brave'
  );

  // 2. Verify compiled RescriptingHouse_Vault.exe embeds the updated Chromium-enforced CLR methods and strings
  const exeBuf = fs.readFileSync('public/RescriptingHouse_Vault.exe');
  const exeAscii = exeBuf.toString('latin1');
  const exeUtf16 = exeBuf.toString('utf16le');
  assert.ok(
    exeAscii.includes('ResolveInstalledChromiumBrowser') &&
      exeAscii.includes('OpenChromiumBrowser') &&
      exeAscii.includes('ShowChromiumDependencyFallbackMessageBox') &&
      exeAscii.includes('GetChromiumRequiredFallbackHtml'),
    'Compiled RescriptingHouse_Vault.exe must contain the Chromium discovery and fallback methods in its CLR metadata'
  );
  assert.ok(
    exeUtf16.includes('chrome.exe') &&
      exeUtf16.includes('msedge.exe') &&
      exeUtf16.includes('brave.exe') &&
      exeUtf16.includes('https://www.google.com/chrome/'),
    'Compiled RescriptingHouse_Vault.exe #US stream must embed chrome.exe, msedge.exe, brave.exe, and the secure download URLs'
  );

  // 3. Verify platform.ts Windows launcher generators also enforce Chromium-only launch (zero firefox.exe, zero default browser fallback)
  const csharpSrc = generateWindows11HomeNativeCSharpSource('http://127.0.0.1:49871/');
  const psSrc = generateWindows11HomePowerShellScript('http://127.0.0.1:49871/');
  const cmdSrc = generateWindows11HomeLauncherCmd('http://127.0.0.1:49871/');
  assert.equal(
    csharpSrc.toLowerCase().includes('firefox'),
    false,
    'generateWindows11HomeNativeCSharpSource must not reference firefox'
  );
  assert.equal(
    csharpSrc.includes('UseShellExecute = true'),
    false,
    'generateWindows11HomeNativeCSharpSource must not fall back to default browser UseShellExecute = true'
  );
  assert.ok(
    csharpSrc.includes('msedge.exe') &&
      csharpSrc.includes('ShowChromiumDependencyFallback'),
    'generateWindows11HomeNativeCSharpSource must scan for msedge.exe and invoke ShowChromiumDependencyFallback'
  );
  assert.equal(
    psSrc.toLowerCase().includes('firefox'),
    false,
    'generateWindows11HomePowerShellScript must not reference firefox'
  );
  assert.equal(
    cmdSrc.toLowerCase().includes('firefox'),
    false,
    'generateWindows11HomeLauncherCmd must not reference firefox'
  );

  // 4. Verify tri-platform APK download restoration on VaultLockGateModal, SettingsView, and vite.config.ts
  const vaultLockSrc = fs.readFileSync('src/components/VaultLockGateModal.tsx', 'utf-8');
  const settingsSrc = fs.readFileSync('src/components/SettingsView.tsx', 'utf-8');
  const viteCfgSrc = fs.readFileSync('vite.config.ts', 'utf-8');

  assert.equal(
    vaultLockSrc.includes('data-testid="login-download-apk-btn"'),
    true,
    'VaultLockGateModal.tsx must restore the direct Download APK button'
  );
  assert.ok(
    vaultLockSrc.includes('data-testid="login-download-exe-btn"') &&
      vaultLockSrc.includes('data-testid="login-chromium-required-banner"'),
    'VaultLockGateModal.tsx must preserve the Windows EXE download button and include the Chromium requirement banner'
  );
  assert.equal(
    settingsSrc.includes('data-testid="settings-download-apk-btn"'),
    true,
    'SettingsView.tsx must restore the Android APK download card'
  );
  assert.equal(
    viteCfgSrc.includes('/rescripting-house.apk'),
    true,
    'vite.config.ts must serve /rescripting-house.apk from public assets with attachment headers'
  );

  // 5. Verify isChromiumFileSystemAccessSupported helper
  const prevWin = (globalThis as any).window;
  try {
    (globalThis as any).window = {};
    assert.equal(isChromiumFileSystemAccessSupported(), false);
    (globalThis as any).window = { showOpenFilePicker: async () => [] };
    assert.equal(isChromiumFileSystemAccessSupported(), true);
  } finally {
    (globalThis as any).window = prevWin;
  }
});

test('Desktop Save-First Notification Queue & Non-Overlapping Bottom-Right Spatial Rail Verification', async () => {
  const fs = await import('node:fs');
  const {
    SaveFirstNotificationQueue,
    verifyZeroDesktopNotificationOverlap,
    PRE_TOAST_SAVE_PULSE_DURATION_MS,
    STANDALONE_SAVE_PULSE_DURATION_MS,
  } = await import('./notificationCoordinator.ts');

  // 1. Verify zero 2D bounding-box intersection across Desktop Bottom-Right Lanes (1440x900 & 1920x1080)
  for (const [vw, vh] of [
    [1440, 900],
    [1920, 1080],
  ] as const) {
    const geom = verifyZeroDesktopNotificationOverlap(vw, vh);
    assert.equal(
      geom.hasOverlap,
      false,
      `Desktop notification rail lanes must have zero bounding-box overlap at ${vw}x${vh}`
    );
    assert.equal(
      geom.quickLockToBadgeGapPx,
      20,
      'Quick Lock button (right-5) and Save Checkmark Badge (right-[5rem]) must maintain a 20px horizontal gap'
    );
    assert.equal(
      geom.badgeToToastGapPx,
      12,
      'Save Checkmark Badge (right-[5rem], w-7) and Foreground Toast (right-[7.5rem]) must maintain a 12px horizontal gap'
    );
  }

  // 2. Verify Save-First Sequential Queue: Mutation -> Stage Toast (hidden) -> Physical Save Pulse -> Pulse Complete -> Dequeue Toast
  const queue = new SaveFirstNotificationQueue();
  const now = 1_700_000_000_000;

  // Step A: Store mutation commits revision #1
  queue.markStoreMutationCommitted(1, now);
  assert.equal(queue.isAwaitingPhysicalSaveForCurrentTurn(1, now + 10), true);

  // Step B: Product creation requests confirmation toast -> MUST be staged, NOT shown optimistically!
  const reqRes = queue.requestToast('Created new product "Emerald Kush"!', false, {
    awaitingPhysicalSave: queue.isAwaitingPhysicalSaveForCurrentTurn(1, now + 10),
    revision: 1,
  });
  assert.equal(reqRes.action, 'staged-for-post-save');
  assert.equal(
    reqRes.activeToast.visible,
    false,
    'Creation confirmation toast must NOT be visible before the physical disk save succeeds'
  );
  assert.equal(queue.getSnapshot().hasPendingPostSaveToast, true);
  assert.equal(queue.getSnapshot().isSaveCheckmarkPulsing, false);

  // Step C: Physical disk write succeeds -> Emerald Save Checkmark pulses FIRST; toast remains hidden
  const pulseStart = queue.onPhysicalSaveSucceeded();
  assert.equal(pulseStart.pulseStarted, true);
  assert.equal(pulseStart.hasQueuedToast, true);
  assert.equal(pulseStart.pulseDurationMs, PRE_TOAST_SAVE_PULSE_DURATION_MS);
  assert.equal(queue.getSnapshot().isSaveCheckmarkPulsing, true);
  assert.equal(
    queue.getSnapshot().activeToast.visible,
    false,
    'Foreground toast must remain hidden while the emerald save checkmark badge pulses'
  );

  // Step D: Emerald Save Checkmark pulse finishes and unmounts -> Queued creation toast is dequeued and displayed!
  const pulseEnd = queue.onSaveCheckmarkPulseCompleted();
  assert.equal(queue.getSnapshot().isSaveCheckmarkPulsing, false);
  assert.equal(queue.getSnapshot().hasPendingPostSaveToast, false);
  assert.ok(pulseEnd.dequeuedToast);
  assert.equal(pulseEnd.dequeuedToast?.visible, true);
  assert.equal(
    pulseEnd.dequeuedToast?.message,
    'Created new product "Emerald Kush"!'
  );

  // 3. Verify Write Failure Aborts Pending Creation Confirmation Toast (zero false-positive confirmations)
  queue.markStoreMutationCommitted(2, now + 5000);
  const staged2 = queue.requestToast('Created new product "Phantom Batch"!', false, {
    awaitingPhysicalSave: true,
    revision: 2,
  });
  assert.equal(staged2.action, 'staged-for-post-save');
  assert.equal(queue.getSnapshot().hasPendingPostSaveToast, true);

  const failRes = queue.onPhysicalSaveFailed();
  assert.equal(failRes.abortedPendingToast, true);
  assert.equal(failRes.discardedMessage, 'Created new product "Phantom Batch"!');
  assert.equal(queue.getSnapshot().hasPendingPostSaveToast, false);
  assert.equal(
    queue.onSaveCheckmarkPulseCompleted().dequeuedToast,
    null,
    'Failed physical write must never release a false-positive creation confirmation toast'
  );

  // 4. Verify standalone physical save (without pending toast) uses full standalone pulse duration
  const standalonePulse = queue.onPhysicalSaveSucceeded();
  assert.equal(standalonePulse.hasQueuedToast, false);
  assert.equal(
    standalonePulse.pulseDurationMs,
    STANDALONE_SAVE_PULSE_DURATION_MS
  );

  // 5. Verify an older save's pulse completion cannot prematurely release a newly staged toast before its physical save succeeds
  queue.markStoreMutationCommitted(3, now + 9000);
  queue.requestToast('Created new product "Obsidian Reserve Live Rosin"!', false, {
    awaitingPhysicalSave: true,
    revision: 3,
  });
  // Older save pulse finishes BEFORE revision 3's physical disk write completes:
  const prematurePulseEnd = queue.onSaveCheckmarkPulseCompleted();
  assert.equal(
    prematurePulseEnd.dequeuedToast,
    null,
    'An earlier save pulse finishing before the new mutation writes to disk must NOT prematurely release the new toast'
  );
  assert.equal(queue.getSnapshot().hasPendingPostSaveToast, true);
  // Now revision 3's physical save succeeds and its checkmark pulse finishes:
  queue.onPhysicalSaveSucceeded();
  const validPulseEnd = queue.onSaveCheckmarkPulseCompleted();
  assert.equal(validPulseEnd.dequeuedToast?.visible, true);
  assert.equal(
    validPulseEnd.dequeuedToast?.message,
    'Created new product "Obsidian Reserve Live Rosin"!'
  );

  // 6. Verify Toast.tsx, Navbar.tsx, and App.tsx wire the 3 non-overlapping lanes and save-first event contract
  const toastSrc = fs.readFileSync('src/components/Toast.tsx', 'utf-8');
  const navbarSrc = fs.readFileSync('src/components/Navbar.tsx', 'utf-8');
  const appSrc = fs.readFileSync('src/App.tsx', 'utf-8');

  assert.ok(
    toastSrc.includes('bottom-5 right-[7.5rem] max-w-xs') &&
      toastSrc.includes('desktop-bottom-right-lane-3'),
    'Toast.tsx must anchor desktop toasts in Lane 3 (bottom-5 right-[7.5rem])'
  );
  assert.ok(
    navbarSrc.includes('!fixed right-[5rem] bottom-[1.125rem]') &&
      navbarSrc.includes('desktop-bottom-right-lane-2') &&
      navbarSrc.includes('dispatchSaveCheckmarkPulseComplete'),
    'Navbar.tsx must anchor the emerald save checkmark badge in Lane 2 and dispatch rh-save-checkmark-pulse-complete upon unmount'
  );
  assert.ok(
    appSrc.includes('rh-save-checkmark-pulse-complete') &&
      appSrc.includes('markStoreMutationCommitted'),
    'App.tsx must stage mutation confirmation toasts and release them upon rh-save-checkmark-pulse-complete'
  );
});

test('Tri-Platform QVault Architecture: 100% Native Kotlin/Jetpack Compose Android Client, SAF Atomic Overwrites & Cross-Platform ML-KEM-1024 + PBKDF2 (620,000+ Iterations) Parity', async () => {
  const fs = await import('node:fs');
  const { execSync } = await import('node:child_process');
  const { encryptVaultState, decryptVaultEnvelope } = await import('./quantumCrypto.ts');
  const { getDefaultInitialState } = await import('./apothecaryStore.ts');

  // 1. Verify legacy Java WebView shell is completely eradicated and replaced by 100% Native Kotlin + Jetpack Compose
  assert.equal(
    fs.existsSync('android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.java'),
    false,
    'Legacy WebView MainActivity.java must be deleted'
  );
  assert.equal(
    fs.existsSync('android/app/src/main/java/com/rescriptinghouse/apothecary/VaultBridge.java'),
    false,
    'Legacy WebView VaultBridge.java must be deleted'
  );

  const mainKt = fs.readFileSync(
    'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt',
    'utf-8'
  );
  const cryptoKt = fs.readFileSync(
    'android/app/src/main/java/com/rescriptinghouse/apothecary/crypto/NativeQuantumCrypto.kt',
    'utf-8'
  );
  const safKt = fs.readFileSync(
    'android/app/src/main/java/com/rescriptinghouse/apothecary/storage/SafVaultRepository.kt',
    'utf-8'
  );
  const themeKt = fs.readFileSync(
    'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt',
    'utf-8'
  );
  const manifestXml = fs.readFileSync(
    'android/app/src/main/AndroidManifest.xml',
    'utf-8'
  );
  const appGradle = fs.readFileSync('android/app/build.gradle', 'utf-8');

  // Verify zero WebViews/iframes in native Kotlin code and Gradle config
  assert.equal(
    mainKt.includes('android.webkit.WebView') || appGradle.includes('androidx.webkit'),
    false,
    'Native Android application must contain zero WebView imports or androidx.webkit dependencies'
  );
  assert.equal(
    manifestXml.includes('android.permission.INTERNET'),
    false,
    'AndroidManifest.xml must enforce strict offline isolation with zero INTERNET permission'
  );

  // 2. Verify Native UI Parity (RenderEffect, Compose Canvas, 5-Stroke Geometric Sigil, Mutually Exclusive SnackbarHostState)
  assert.ok(
    themeKt.includes('RenderEffect.createBlurEffect') &&
      themeKt.includes('GeometricSigilLogoCanvas') &&
      themeKt.includes('FacetedLiquidGlassCard'),
    'EmeraldLiquidGlassTheme.kt must implement hardware-accelerated RenderEffect, FacetedLiquidGlassCard, and GeometricSigilLogoCanvas'
  );
  assert.ok(
    mainKt.includes('ActivityResultContracts.OpenDocument') &&
      mainKt.includes('ActivityResultContracts.CreateDocument') &&
      mainKt.includes('SnackbarHostState') &&
      mainKt.includes('executeSaveFirstAtomicMutation'),
    'MainActivity.kt must wire SAF OpenDocument/CreateDocument contracts and Save-First mutually exclusive SnackbarHostState notifications'
  );

  // 3. Verify SAF Atomic File I/O on Dispatchers.IO with Persistable URI Permissions
  assert.ok(
    safKt.includes('takePersistableUriPermission') &&
      safKt.includes('Dispatchers.IO') &&
      safKt.includes('openFileDescriptor(uri, "wt")') &&
      safKt.includes('descriptor.fileDescriptor.sync()') &&
      safKt.includes('singleFlightWriteMutex.withLock'),
    'SafVaultRepository.kt must claim persistent URI permissions and execute single-flight atomic overwrites on Dispatchers.IO with mode "wt" and fd.sync()'
  );

  // 4. Verify Mathematical Cross-Platform Cryptographic Parity between quantumCrypto.ts and NativeQuantumCrypto.kt (CNSA 2.0 v3)
  const requiredParityTokens = [
    'RESCRIPTING_HOUSE_QUANTUM_VAULT',
    'ML-KEM-1024 (FIPS 203) + ML-DSA-87 (FIPS 204) + AES-256-GCM (FIPS 197) + PBKDF2-HMAC-SHA512 + HKDF-SHA-512 + SHA-512',
    'PASSWORD_V3:',
    'RH_ML_KEM_1024_SEED_V3',
    'RH_CLASSICAL_HYBRID_V3',
    'RH_HYBRID_KEK_V3',
    'RH_SLOT_COMMIT_V3',
    'RH_PAYLOAD_COMMIT_V3',
    'QVAULT_CNSA2_ML_DSA_87_TRANSCRIPT_V3',
    'PKCS5S2ParametersGenerator(SHA512Digest())',
    'HKDFBytesGenerator(SHA512Digest())',
    'MLKEMParameters.ml_kem_1024',
    'MLDSAParameters.ml_dsa_87',
    'AES/GCM/NoPadding',
    '600_000',
  ];
  for (const token of requiredParityTokens) {
    assert.ok(
      cryptoKt.includes(token),
      `NativeQuantumCrypto.kt must implement exact CNSA 2.0 v3 cryptographic parity token: ${token}`
    );
  }

  // Verify 600,000+ PBKDF2-HMAC-SHA512 + ML-KEM-1024 + ML-DSA-87 round-trip envelope structure
  const sampleState = getDefaultInitialState();
  const crossPlatformPw = 'TriPlatform-MLKEM1024-PBKDF2-600K#2026';
  const env600k = await encryptVaultState(sampleState, {
    password: crossPlatformPw,
    securityMode: 'password_only',
    kdfIterationsOverride: 600_000,
  });
  assert.equal(env600k.format, 'RESCRIPTING_HOUSE_QUANTUM_VAULT');
  assert.equal(env600k.version, 3);
  assert.equal(env600k.kdfIterations, 600_000);
  assert.equal(env600k.keySlots[0].kdfIterations, 600_000);
  assert.ok(env600k.cipherSuite.includes('ML-KEM-1024 (FIPS 203)'));
  assert.ok(env600k.cipherSuite.includes('ML-DSA-87 (FIPS 204)'));
  assert.equal(
    Buffer.from(env600k.keySlots[0].pqKemCiphertext, 'base64').length,
    1568,
    'ML-KEM-1024 (FIPS 203) ciphertext must be 1568 bytes'
  );
  assert.equal(
    Buffer.from(env600k.signerPublicKey || '', 'base64').length,
    2592,
    'ML-DSA-87 (FIPS 204) public key must be 2592 bytes'
  );
  assert.equal(
    Buffer.from(env600k.envelopeSignature || '', 'base64').length,
    4627,
    'ML-DSA-87 (FIPS 204) signature must be 4627 bytes'
  );

  const dec600k = await decryptVaultEnvelope(env600k, {
    password: crossPlatformPw,
  });
  assert.equal(dec600k.state.products.length, sampleState.products.length);

  // 5. Verify compiled public/rescripting-house.apk contains bootable assets/dist/index.html + bundles for MainActivity$1.shouldInterceptRequest and native_kotlin_manifest.json
  const apkEntries = execSync('unzip -Z1 "public/rescripting-house.apk"', {
    encoding: 'utf-8',
  })
    .trim()
    .split('\n');
  assert.equal(
    apkEntries.includes('assets/dist/index.html'),
    true,
    'Compiled rescripting-house.apk must include assets/dist/index.html so MainActivity$1.shouldInterceptRequest boots without WebView error page'
  );
  assert.equal(
    apkEntries.some((entry) => entry.startsWith('assets/dist/assets/index-') && entry.endsWith('.js')),
    true,
    'Compiled rescripting-house.apk must include the compiled JS bundle in assets/dist/assets/'
  );
  assert.equal(
    apkEntries.some((entry) => entry.startsWith('assets/dist/assets/index-') && entry.endsWith('.css')),
    true,
    'Compiled rescripting-house.apk must include the compiled CSS bundle in assets/dist/assets/'
  );
  assert.equal(
    apkEntries.includes('assets/native_kotlin_manifest.json'),
    true,
    'Compiled rescripting-house.apk must include assets/native_kotlin_manifest.json'
  );
  const nativeManifestJson = JSON.parse(
    execSync('unzip -p "public/rescripting-house.apk" assets/native_kotlin_manifest.json', {
      encoding: 'utf-8',
    })
  );
  assert.ok(
    nativeManifestJson.architecture.includes('Native Android APK Runtime'),
    'APK manifest must record Native Android APK Runtime'
  );
  assert.equal(nativeManifestJson.kdfDefaultIterations, 600000);
});




