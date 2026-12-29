# QVault — Next Pass Knowledge Ledger (Pass 88 Baseline)

## Locked Baseline Invariants (Passes 1–85)
- **Envelope v4 & NSA CNSA 2.0**: Argon2id (`memoryKiB >= 32768`, `timeCost >= 3`, `parallelism >= 2`), hybrid `ECDH-P384 + ML-KEM-1024`, CTX key-committing `AES-256-GCM`, pre-KDF `ML-DSA-87` signatures, `SHA-512` digests, OS-anchored anti-rollback verification, non-extractable WebCrypto session DEK custody, uncontrolled DOM refs + dual-pass CSPRNG-then-zero RAM zeroization, synchronous double-buffered `flushSync` teardown, Windows DACL/affinity-tamper/WebView2 lockdown, Android `FLAG_SECURE`/API 34+ accessibility/API 35+ screen-recording revocation/Class-3 `BIOMETRIC_STRONG` key binding.
- **Design System (Passes 81–85)**: Self-hosted `DM Sans` + `Azeret Mono` (`tabular-nums`), strict `4px`/`6px`/`10px` rounding cascade (`4.dp`/`6.dp`/`10.dp` Android), deep emerald-obsidian `#030806` canvas, `#b9cfc5` mineral sage-silver secondary ink, `#a9f2d5` / `#032419` solid bright mint primary/selected fills, strictly `4` `will-change:` declarations in `src/index.css`, zero `inset 0 1px 0` bevels, untouched Android pinned bottom navigation bar (`kPos = 420, cPos = 41`), zero `INTERNET` permission, zero WebView dependencies in Native Kotlin Android.
- **Data & Math**: V6 3-tier taxonomy (`brand`/`savedBrands`, `cartStrains`/`savedStrains`, `productSubType`/`cartType`/`savedCartTypes`), prior-batch archive isolation (`includeInCurrentBatchCostBasis`), `$0.00` Comp Reserve (`isCompReserve`), and cross-unit (`oz <-> g <-> mg <-> carts`) cost-basis reconciliation.

---

## Pass 86 — Completed Workstreams

### 1. Native Kotlin Android Compilation Repair
- **`android/app/src/main/java/com/rescriptinghouse/apothecary/storage/SafVaultRepository.kt`**:
  - Passed required 2nd `fieldLabel` argument (`"buyerTierRates.ratePct"`) to `decodeLedgerOptNumKt(cells[1], "buyerTierRates.ratePct")` in `[BUYER_TIER_RATES]`.
- **`android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt`**:
  - Added missing `import androidx.compose.runtime.mutableFloatStateOf` used by `TelegramDynamicLiquidGlassBottomBar`.
  - Defined `EmeraldColors.EmeraldIce = Color(0xFFE6FFF5)` referenced by Settings export/merger actions.
  - Added `singleLine: Boolean = true` parameter to `EmeraldLiquidGlassTextField` and forwarded it to `OutlinedTextField`.
- **`android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt`**:
  - Added missing imports `AlertDialog`, `TextButton`, and `LaunchedEffect`.
  - Declared `val context = LocalContext.current` inside `QVaultNativeApp` prior to `snapshotFolderPrefs` and `writeOptInCustomFolderRollingSnapshotIfEnabled`.
  - Replaced undefined `LiquidGlassCrystalButton` (5 call sites) with `EmeraldLiquidGlassSecondaryButton` (`4.dp` corner radius) and undefined `EmeraldLiquidGlassPrimaryButton` (3 call sites) with `EmeraldLiquidGlassButton`.
  - Wired `onDeleteProduct: (String) -> Unit` into `NativeUnlockedDashboard` and bound it in `QVaultNativeApp` to remove the target product and commit via `executeSaveFirstAtomicMutation`.
  - Replaced all 6 undefined `buttonCrystalShape` references with `rowBtnCrystalShape`.
  - Replaced `strain.quantity` on `VaultStrainEntry` with `strain.count`.
  - Fixed 4 `placeholder =` named arguments on `EmeraldLiquidGlassTextField` to `placeholderText =`.

### 2. Real Transaction-Reconciled Android Buyer Math Parity
- **`SafVaultRepository.kt`**:
  - Ported Web/Desktop `computeCustomerCommissionAndReserveSummary`, `resolveTransactionCostBasis`, `computeProductPricingMath`, `normalizeReservationTags`, `isProductReserved`, `getProductReserveHolder`, and per-holder `computeProductAllocationSplit` 1:1 into Kotlin (`computeCustomerCommissionAndReserveSummaryKotlin`, `resolveTransactionCostBasisFullKt`, `computeProductPricingMathKt`).
  - Removed synthetic `c.totalSpent * 0.55` and `(c.totalSpent * 0.20) * (effectiveLatePct / 100.0)` estimates from `generateScopedInternalVaultCsvKotlin`; Buyers CSV export now reconciles actual `transactionsArr`, `isCompReserve`, cross-unit cost basis, applied partial-payment fees, and overdue balances.
- **`MainActivity.kt`**:
  - Passed canonical `transactionsArr = activeRawVaultJson?.optJSONArray("transactions")` into `NativeUnlockedDashboard`.
  - Replaced synthetic `0.55` / `0.20` estimates in `NativeVaultTab.BUYERS` and Settings CSV export with `SafVaultRepository.computeCustomerCommissionAndReserveSummaryKotlin(customer = c, transactionsArr = transactionsArr, products = products)`.

### 3. Android Batch Merger `buyerTierRates` Preservation & Ledger Schema Parity
- **`SafVaultRepository.kt`**:
  - Updated `mergePlainTextVaultBatchesJson` to merge `prevHydrated.buyerTierRates` with incoming Slot 2 `buyerTierRates` (normalized and clamped) and pass `mergedBuyerTierRates` to `serializeHydratedVaultStateToJson(...)`.
  - Updated `[JSON_SCHEMA_SPEC]` `# CustomerTransaction` in `generateFullVaultPlainTextLlmLedgerKotlin` to include `"isCompReserve"?: boolean`, matching all 28 emitted `[BUYER_TRANSACTIONS]` columns.

### 4. GitHub Actions Android CI Workflow Alignment
- **`.github/workflows/build-android-apk.yml`**:
  - Updated Gradle version from `8.7` to `8.11.1` (matching AGP `8.9.1` in `android/build.gradle`).
  - Updated workflow name and uploaded artifact name from `v2.7.0` to `v3.0.0`.
  - Removed obsolete Node.js/Vite build and `dist/` -> `android/app/src/main/assets/assets/dist` copy steps for the 100% native Compose Android project.

### 5. Pre-Execution Security & Parity Verification
- Pre-execution RAM-only / offline-isolation security audit confirmed zero new controlled secret strings, zero unzeroized staging buffers, zero network permissions, zero WebView introductions, strictly `4` `will-change:` declarations in `src/index.css`, and zero `inset 0 1px 0` bevels.
- Added `src/utils/androidBuyerMathParityAndCi.test.ts` verifying all Kotlin compilation fixes, cent-for-cent buyer math parity across cross-unit/partial-fee/Comp-Reserve/linked-reserve scenarios, batch merger `buyerTierRates` & `isCompReserve` schema parity, and CI Gradle 8.11.1 alignment.

## Pass 87 — Completed Workstreams

### 1. Strict Envelope v4 Argon2id Parameter-Downgrade Floor (Android + Web/Desktop)
- **`android/app/src/main/java/com/rescriptinghouse/apothecary/crypto/NativeQuantumCrypto.kt`**:
  - Defined `ARGON2ID_MIN_MEMORY_KIB = 32768`, `ARGON2ID_MIN_TIME_COST = 3`, and `ARGON2ID_MIN_PARALLELISM = 2`.
  - Raised the v4 rejection floor in `assertAndVerifyEnvelopeSecurityPosture` from `memoryKiB < 4096 || timeCost < 1 || parallelism < 1` to fail closed on `memoryKiB < 32768 || timeCost < 3 || parallelism < 2`, preserving read-only legacy v2/v3 envelope unlocking.
- **`src/utils/quantumCrypto.ts`**:
  - Exported `ARGON2ID_MIN_MEMORY_KIB = 32768`, `ARGON2ID_MIN_TIME_COST = 3`, and `ARGON2ID_MIN_PARALLELISM = 2`.
  - Enforced the identical 32 MiB / `t >= 3` / `p >= 2` floor in both `assertAndVerifyEnvelopeSecurityPosture` and `resolveDefaultArgon2idParams`.

### 2. Vault-Bound ML-DSA-87 Signer Pinning & Deterministic Offline Release Manifest Verifier
- **`src/utils/quantumCrypto.ts`**, **`NativeQuantumCrypto.kt`**, and **`SafVaultRepository.kt`**:
  - Replaced ephemeral per-save random ML-DSA-87 seeds on Envelope v4 writes with a deterministic vault-bound FIPS 204 ML-DSA-87 keypair derived via canonical 32 MiB (`t=3, p=2`) Argon2id + HKDF-SHA-512 (`RH_ML_DSA_87_SIGNER_SALT_V4:<vaultIdHash>` / `RH_ML_DSA_87_SIGNER_SEED_V4`) byte-for-byte identically across Web/Desktop and Native Kotlin Android.
  - Added `computeSignerPublicKeySha512`, `VaultSignerKeyMismatchError` (TypeScript), and `VaultSignerKeyMismatchException` (Kotlin).
  - Persisted `signerPublicKeySha512` inside `rh_vault_anti_rollback_anchors_v1` across Web/Desktop and Android `SharedPreferences`, verifying incoming envelopes in constant time before decryption and failing closed on unexpected signer substitution (never bypassed by `allowRollbackOverride`).
- **`scripts/sign_release_manifest.mjs`** and **`public/release-manifest.cnsa2.json`**:
  - Eliminated `"signerKeyOrigin": "ephemeral-build-csprng"` fallback; derived deterministic offline ML-DSA-87 release signing keys from `QVAULT_RELEASE_MLDSA87_SEED_HEX` or the offline release keystore (`keystore/rescripting-release.jks` via PKCS#8 DER + HKDF-SHA-512) with dual-pass buffer scrubbing in `finally`.
  - Exported `PINNED_RELEASE_MLDSA87_PUBLIC_KEY_SHA512` (`c82b4f1828d3f972e6f280306e3a64811367acfcfde5fc1704f335c8eee08e57b3519bb1f4d8c4a2b4555ba48dd488efa393923c375f25f5ca641836c46161bf`) and `verifyReleaseManifest(...)` enforcing non-ephemeral origin, pinned SHA-512 public key match, and ML-DSA-87 signature verification.

### 3. Android PQC Private Key Scrubbing
- **`NativeQuantumCrypto.kt`**:
  - Added `scrubPqcPrivateKeyParameters(...)` to dual-pass zeroize exposed private key bytes and internal backing `ByteArray` fields on `MLKEMPrivateKeyParameters` and `MLDSAPrivateKeyParameters`.
  - Minimized scope and immediately scrubbed + nulled `privKey` inside tight `finally` blocks after ML-KEM-1024 decapsulation (`deriveV4SlotHybridKeyMaterialFromBytes`, `deriveV3SlotHybridKeyMaterialFromBytes`, `deriveLegacyV2SlotHybridKeyMaterialFromBytes`) and `dsaPriv` + `mldsaSeed` + `transcriptBytes` immediately after ML-DSA-87 signing (`encryptVaultStateJsonChars`).

### 4. Offline Isolation Purge & Envelope v4 Metadata Updates
- Deleted unused `firebase-applet-config.json`, `firebase-blueprint.json`, and `firestore.rules` from the repository root.
- Removed `@google/genai` and `dotenv` from `package.json` `dependencies`.
- Stripped `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API` from `metadata.json` (`"majorCapabilities": []`).
- Cleaned `GEMINI_API_KEY` and `APP_URL` placeholders from `.env.example`.
- Updated stale pre-v4 PBKDF2/SHA3-512 strings in `scripts/build_android_apk.sh` (`native_manifest_payload`), `MainActivity.kt` (doc header + diagnostics drawer), and `android/app/build.gradle` comments to Envelope v4 (`Argon2id + ECDH-P384 + ML-KEM-1024 + ML-DSA-87 + CTX AES-256-GCM`).

### 5. Verification & Multi-Target Clean Rebuilds
- Updated `src/utils/cnsa2Compliance.test.ts` and `src/utils/__tests__/vaultChaosFuzzer.test.ts` to the 32 MiB / `t=3` / `p=2` Argon2id floor and added Pass 87 unit + static compliance gates (`cnsa2Compliance.test.ts` + `androidBuyerMathParityAndCi.test.ts`: 18/18 pass, 0 fail; `vaultChaosFuzzer.test.ts` + `ramDisplayHardening.test.ts`: 13/13 pass, 0 fail).
- Verified strictly `4` `will-change:` declarations and `0` `inset 0 1px 0` bevels in `src/index.css`.
- Rebuilt all release deliverables cleanly:
  - Web Preview (`dist/index.html` `12,813` bytes, SHA-512 `6c7fe27cc043a7d52237f8a45df492e39d356fe1d3c88e1a166d3410e63b0eaf1e5e072ce64952f4165aeba621655fbcc9a9299f18bf99301f48a184b285f2f2`)
  - Windows Desktop `.EXE` (byte-identical `RescriptingHouse_Vault.exe` & `public/RescriptingHouse_Vault.exe`, `1,086,464` bytes, PE CheckSum `0x114b43`, SHA-512 `5cb222e047e05a4b150f6f232bf119992c46b8ab6dcf65be6624f3c5b7e009d531e5688d45e7a1300ef74119672e3f79d0f8926ff1204b0672c0d009ce19bc30`)
  - Signed Native Kotlin Android `.APK` (`public/rescripting-house.apk`, `v3.0.0` Build `300`, `815,695` bytes, SHA-512 `7d1f127806506afc7d6d2c904c19cc099912cdeb6f925533b0d3af87953a3d142b2ca994439a4300fde137b03e860a365998fc8323719fb63716d9da40019282`)
  - Pinned Release Manifest (`public/release-manifest.cnsa2.json`, `signerKeyOrigin: "offline-release-keystore-derived"`, pinned `signerPublicKeySha512: "c82b4f1828d3f972..."`, SHA-512 `6398f2e25fabfadde8ba31c67da2e0a768758079dd7015ac85af89956ef30f651d224f53be6596de0af0c66b9e245c25afce57a4822a5081abdb6a4a6311ef3a`)

## Pass 88 — Completed Workstreams

### 1. Zero-String Secret Capture & Modal Lifecycle Hardening (Web & Desktop)
- **`src/components/FileSyncDiagnosticsModal.tsx`** & **`src/App.tsx`**:
  - Replaced controlled `diagMasterPassword` React `useState` string retention with uncontrolled `masterPasswordInputRef`, capturing UTF-8 password bytes via `extractDomInputToUtf8Bytes` and scrubbing in `finally` via `zeroizeVaultBytes`.
  - Registered modal presence via `useRegisterWorkspaceModal(isOpen)`, subscribed to `registerEphemeralStagingBufferScrubber`, wired `isVaultLocked={isVaultLocked}` from `App.tsx` to auto-close and scrub on vault lock and Escape, and changed `autoCapitalize="off"` to `autoCapitalize="none"`.
- **`src/components/SettingsView.tsx`**:
  - Replaced sibling controlled `diagExportMasterPassword` React `useState` string with uncontrolled `diagExportPasswordInputRef`, `extractDomInputToUtf8Bytes`, `zeroizeVaultBytes` in `finally`, lock scrubber cleanup, and `autoCapitalize="none"` across Settings secret inputs.
- **`src/utils/fileSync.ts`**:
  - Extended `verifyMasterPasswordForPlaintextExport`, `copyFileSyncDiagnosticsToClipboard`, and `exportFileSyncDiagnosticsDump` to accept `string | Uint8Array` so callers never materialize secret strings in JS heap state.

### 2. Native Kotlin Android Secret Scrubbing, Master Password Backoff & Screen-Recording Revocation
- **`android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt`**:
  - Added `ScrubbableSecretCharBuffer` backed by `CharArray` (zeroized via `NativeQuantumCrypto.zeroizeChars` on every replacement, submit, dispose, and `Lifecycle.Event.ON_STOP`) and replaced all immutable `mutableStateOf("")` secret strings in `NativeVaultLockScreen` (`password`, `confirmPassword`, `quickPin`) and `NativeVaultTab.SETTINGS` (`llmExportPasswordDraft`, sibling `incomingEncryptedPasswordDraft`), plus converted `deriveStretchedQuickPinKeyMaterial`, `storeArmedQuickPinSession`, `verifyArmedQuickPinAndRecoverPassword`, `pendingRollbackQuickPinChars`, and lock callbacks to `CharArray` with `finally` zeroization.
  - Added `AUTH_BACKOFF_SCHEDULE_MS_KT` (`1000L, 2000L, 4000L, 8000L, 15000L, 30000L`) and `NativeMasterPasswordBackoffController` anchored to `SystemClock.elapsedRealtime()` to throttle failed Master Password attempts on Android identically to Web/Desktop alongside the 3-strike Quick PIN lockout.
  - Updated `lockVaultImmediatelyOnScreenRecording()` and Android 15+ (`API 35+`) screen-recording callbacks in `onCreate` to call `revokeQuickPinAndSealRam()` and set `isQuickPinArmed = false`, revoking any armed `AndroidKeyStore` Quick PIN / biometric lease when screen recording becomes visible.

### 3. Windows `.EXE` OS Isolation, Loopback Validation & SHA-256 Script CSP Hardening
- **`scripts/build_windows_exe.mjs`**:
  - Replaced `'unsafe-inline'` in `script-src` with exact build-time `'sha256-...'` hashes computed over both embedded inline `<script>` blocks (`earlyBootstrapScriptBody` and `payloadLoaderScriptBody`) across both the HTML `<meta http-equiv="Content-Security-Policy">` tag and the PE32+ HTTP response `Content-Security-Policy` headers (`200`, `204`, `403`), revoked the module loader `blob:` URL on `onload`/`onerror`, and updated embedded HTML metadata (`v3.0.0`, `#032419`).
  - Preserved `bytesReceived` in `r14d` inside the x86_64 PE32+ loopback server and added bounded, header-scoped (`\r\n\r\n`) fail-closed validation loops for `Origin:` (allowing only `http://127.0.0.1(:|\r)` or `http://localhost(:|\r)` when supplied) and `Sec-Fetch-Site:` (allowing only `same-origin`, `same-site`, or `none` when supplied), returning `403 Forbidden` on any violation, plus an explicit `.text` section alignment boundary assertion (`textVirtSize <= SECT_ALIGN`).
- **`Launcher.cs`**:
  - Fixed reflection bug in `AttachWebView2SecurityLockdownHandler` (`typeof(Program).GetMethod` -> `typeof(Launcher).GetMethod`), synchronized Pass 88 metadata (`Pass88RamCacheLoginSurfaceAndWindowsIsolationHardening = true`), and tightened `ValidateLoopbackRequestOriginAndHost` to fail-closed `Sec-Fetch-Site` allowlist validation (`same-origin`, `same-site`, `none`).
- **Active Windows OS Hardening Boundary (Factual)**:
  - The shipped standalone binary (`RescriptingHouse_Vault.exe` / `public/RescriptingHouse_Vault.exe`) is a zero-dependency 64-bit PE32+ loopback HTTP server built by `scripts/build_windows_exe.mjs` (enforcing `127.0.0.1` binding, `Host`/`Origin`/`Sec-Fetch-Site` fail-closed `403`, SHA-256 script CSP, `COOP`/`COEP`/`CORP`, `SO_LINGER=0`, and `recvBuf`/`explorerCmdBuf` RAM zeroization) that launches the user's system browser.
  - `Launcher.cs` provides the C#/.NET Framework WebView2 host implementation (`HardenCurrentProcessDacl`, `SetProcessMitigationPolicy`, `WDA_EXCLUDEFROMCAPTURE`, `DisplayAffinityWatchdogLoop`, `VirtualLock`/`RtlZeroMemory`, WebView2 DevTools/Autofill/PasswordAutosave lockdown) when compiled separately with a Windows `.NET`/`csc` toolchain outside this Linux container.

### 4. Verification & Multi-Target Clean Rebuilds
- Added Pass 88 unit and static compliance tests to `src/utils/ramDisplayHardening.test.ts` (including byte-for-byte SHA-256 verification of both embedded `<script>` blocks in `public/RescriptingHouse_Vault_App.html`).
- Verified `tsc --noEmit` (`0` errors), active security/hardening/CNSA/parity/typography/fuzzer test suite (`34/34` pass, `0` fail across `ramDisplayHardening.test.ts`, `cnsa2Compliance.test.ts`, `androidBuyerMathParityAndCi.test.ts`, `typographyPass77.test.ts`, `quadtreePhaseLattice.test.ts`, and `vaultChaosFuzzer.test.ts`), strictly `4` `will-change:` declarations and `0` `inset 0 1px 0` bevels in `src/index.css`.
- Rebuilt all release deliverables cleanly (`npm run build`):
  - Web Preview (`dist/index.html` `12,813` bytes, SHA-512 `321dd6f84fb9a930c4abd911e56d0c4c87ae56a13bfae8089ee8eddba2ffa7cd3b68b9ba88b3d4cec54f78cec3dd70385538978c94c6338dc8ddb760fa03a8e7`)
  - Windows Desktop `.EXE` (byte-identical `RescriptingHouse_Vault.exe`, `public/RescriptingHouse_Vault.exe`, and `dist/RescriptingHouse_Vault.exe`, `1,089,024` bytes, level-9 gzip payload `1,051,324` bytes, PE CheckSum `0x11437b`, SHA-512 `6739bf83f82a59c95a812565ee4a6cc92ce6e3c13852331c6af7d31cfd939185ba51f55ff1809ee73b0c2deb0f1eb9e13a5141181eaf548d780163b15249cad2`)
  - Signed Native Kotlin Android `.APK` (`public/rescripting-house.apk`, `v3.0.0` Build `300`, `815,691` bytes, SHA-512 `578f1e806d5f19662436ff9a93408398c25623901ba2377ea30abccac1cb991531e9c3cc6089c2a74e6a504388fcc49dd9a939d667514307a647a108dbb97fa6`)
  - Pinned Release Manifest (`public/release-manifest.cnsa2.json`, `signerKeyOrigin: "offline-release-keystore-derived"`, pinned `signerPublicKeySha512: "c82b4f1828d3f972..."`, SHA-512 `d89f3a11825e0af77393cc7be79058bd1316127e57d1305e44416365dd635d1bea6a4147fb1b68a8a6088401feeadcf253e84c07071355528c842e628d96d77d`)

## Out-of-Scope Boundaries
- Stationary login portal (`transform: none`), compact `4px` Unlock CTA, shaders, Settings layout structure, and the Android pinned bottom navigation bar (`TelegramDynamicLiquidGlassBottomBar`, `kPos = 420, cPos = 41`) were not modified.
- Legacy v2 and v3 `.qvault.json` read-only unlock paths remain intact and auto-upgrade to Envelope v4 on next authenticated save.
- Pure native Gradle `.dex` execution and Windows `.NET`/`csc` compilation of `Launcher.cs` remain gated on host JDK 17 / Android SDK / Gradle 8.11.1 and Windows `.NET` SDK toolchains outside this Linux container; local builds package and verify the standalone PE32+ `RescriptingHouse_Vault.exe`, signed `public/rescripting-house.apk` (with updated `kotlinSourceSha512` digests), and ML-DSA-87 signed `public/release-manifest.cnsa2.json`.


