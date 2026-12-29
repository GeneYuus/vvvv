<objective>
Conduct a deep code-level audit and hardening pass across QVault's login flow, RAM-only decrypted cache, and sensitive data display layers across Web, Windows Desktop .EXE, and Native Kotlin Android .APK—implementing non-extractable key custody, zero-string secret capture, Fiber/DOM teardown, COOP/COEP process isolation, Windows anti-injection DACL + WDA_EXCLUDEFROMCAPTURE watchdog, and Android MTE / screen-recording / accessibility defenses—then rebuild all three targets cleanly.
</objective>

<context>
- Read `next_pass_knowledge_ledger.md` first and lock 100% of verified milestones through Pass 75 (including CNSA 2.0 + Argon2id + hybrid KEM + ML-DSA-87 + permanent LAN exclusion).
- Perform an organic discovery audit across `VaultLockGateModal.tsx`, `App.tsx`, `PersistentVaultSecurityBar.tsx`, `ephemeralModalDraftVault.ts`, `quantumCrypto.ts`, `biometricQuickUnlock.ts`, `Navbar.tsx`, `index.html`, `Launcher.cs`, `scripts/build_windows_exe.mjs`, `AndroidManifest.xml`, and `MainActivity.kt` before editing.
</context>

<priority_1>
1. Non-Extractable WebCrypto Key Custody & Deterministic Secret Zeroization:
   - Store active Web/Desktop session AES-256-GCM DEKs strictly as non-extractable WebCrypto `CryptoKey` objects (`extractable: false`) rather than raw `Uint8Array` key bytes in JS heap memory.
   - Immediately overwrite transient ML-KEM-1024 / P-384 shared secrets, Argon2id/HKDF outputs, and temporary plaintext JSON `Uint8Array` buffers via `crypto.getRandomValues` + `.fill(0)` inside `finally` blocks.
2. Zero-String Login Input Capture & Anti-Oracle Brute-Force Hygiene:
   - Refactor Master Password and Quick PIN inputs in `VaultLockGateModal.tsx`, `FullVaultPlainTextExportModal.tsx`, and `StockPdfModal.tsx` to capture via uncontrolled DOM refs into short-lived `Uint8Array` buffers (`TextEncoder.encodeInto()`), synchronously clear `input.value = ''` on submit, and scrub the byte array in `finally` without mirroring keystrokes across persistent React state/refs.
   - Enforce `autocomplete="off"` (or `"one-time-code"`), `spellcheck="false"`, `autocorrect="off"`, `autocapitalize="none"`, `data-lpignore="true"`, and `data-1p-ignore="true"` on all secret inputs.
   - Enforce monotonic exponential backoff on failed Master Password and Quick PIN attempts with automatic Quick PIN lease revocation after 5 consecutive failures and uniform non-oracle error copy.
3. RAM-Only Display Layer, Fiber/DOM Teardown & Cross-Origin Isolation:
   - Audit all React views (`HomeShowcaseView`, `AllProductsView`, `ProductDetail`, `MarginsView`, `CustomersView`, `Navbar`, modals) to eliminate duplicated plaintext caches in module-level variables, closures, or detached refs.
   - On any lock, `Alt+L`, emergency seal, or focus-loss auto-lock: synchronously commit empty locked state to flush React's double-buffered Fiber `alternate` tree, clear `window.getSelection()?.removeAllRanges()`, revoke all active `blob:` URLs, and wipe any app-originated transient clipboard text.
   - Serve `Cross-Origin-Opener-Policy: same-origin` + `Cross-Origin-Embedder-Policy: require-corp` and strict `Content-Security-Policy` (`default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'`) on loopback/Web without breaking bundled fonts, WebGL2 shaders, or `blob:` APK/EXE/PDF downloads.
4. OS-Level Display, Anti-Injection, Capture & Hardware Memory Protection:
   - Windows `.EXE` (`Launcher.cs` & `scripts/build_windows_exe.mjs`): Restrict the process DACL at startup to strip `PROCESS_CREATE_THREAD`, `PROCESS_VM_WRITE`, and `PROCESS_VM_OPERATION` from non-elevated same-user processes; enable `SetProcessMitigationPolicy` (`ProcessExtensionPointDisablePolicy`); apply `SetWindowDisplayAffinity(hwnd, WDA_EXCLUDEFROMCAPTURE)` (fallback `WDA_MONITOR`) paired with a periodic `GetWindowDisplayAffinity` watchdog that immediately seals RAM if affinity is tampered with; disable WebView2 `AreDevToolsEnabled`, `IsGeneralAutofillEnabled`, and `IsPasswordAutosaveEnabled`; and guard native secret buffers with `VirtualLock` + `RtlSecureZeroMemory`.
   - Native Kotlin Android (`AndroidManifest.xml` & `MainActivity.kt`): Enable `android:memtagMode="async"` (Armv9 MTE for Pixel 9 Pro XL), enforce `FLAG_SECURE`, API 33+ `setRecentsScreenshotEnabled(false)`, API 35+ `WindowManager.addScreenRecordingCallback()` triggering an immediate privacy veil/lock on active recording, `HIDE_OVERLAY_WINDOWS` + `window.setHideOverlayWindows(true)` (API 31+), `filterTouchesWhenObscured = true`, `android:accessibilityDataSensitive="yes"` on password/balance/destructive controls, `IME_FLAG_NO_PERSONALIZED_LEARNING`, Class 3 `BIOMETRIC_STRONG` StrongBox/TEE `CryptoObject` (`setInvalidatedByBiometricEnrollment(true)`), and `CharArray`/`ByteArray`-only secret scrubbing in `finally`, `onStop()`, and `onTrimMemory()`.
</priority_1>

<non_goals>
- Do NOT break Pass 53–57 Chrome `.EXE` tick-0 file picker / zero-hang Master Password unlock or Pass 59 encrypted RAM scroll-position continuity on auto-lock.
- Do NOT degrade Android 120Hz scrolling, Pass 49 Touch-Scroll Yield Gate, or Pass 67–74 desktop/modal visual geometry.
- Do NOT add visible security telemetry banners, debug panels, or speculative recommendations.
</non_goals>

<verification>
1. Run `tsc --noEmit`, unit tests (adding behavioral tests for non-extractable `CryptoKey` enforcement, brute-force backoff + PIN lease revocation, post-lock selection/ref/URL scrub, and zero plaintext in storage/DOM after lock), and headless Chromium verification (`1440x900` and `390x844`: `0` errors, `0` overflow).
2. Verify Windows `.EXE` DACL/watchdog/COOP-COEP headers and Native Android manifest/activity flags compile cleanly.
3. Rebuild Web Preview, Windows Desktop `.EXE` (level-9 gzip), and Native Kotlin Android `.APK`, and update `next_pass_knowledge_ledger.md` factually.
</verification>