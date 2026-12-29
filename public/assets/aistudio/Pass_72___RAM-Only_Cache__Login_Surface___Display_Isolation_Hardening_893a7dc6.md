<objective>
Conduct a deep code-level audit and hardening pass across QVault's login flow, RAM-only decrypted cache, and sensitive data display layers across Web, Windows Desktop .EXE, and Native Kotlin Android .APK, implementing non-extractable key isolation, zero-string secret capture, OS capture/overlay defenses, and deterministic DOM/Fiber teardown, then rebuild all three targets cleanly.
</objective>

<context>
- Read `next_pass_knowledge_ledger.md` first and lock 100% of verified milestones through Pass 71 (including CNSA 2.0 ML-KEM-1024 / ML-DSA-87 / AES-256-GCM / SHA-512 invariants).
- Perform an organic discovery audit of `VaultLockGateModal.tsx`, `App.tsx`, `PersistentVaultSecurityBar.tsx`, `ephemeralModalDraftVault.ts`, `quantumCrypto.ts`, `biometricQuickUnlock.ts`, `Navbar.tsx`, `index.html`, `Launcher.cs`, `scripts/build_windows_exe.mjs`, `AndroidManifest.xml`, and `MainActivity.kt` to locate every residual plaintext copy, DOM/Fiber retention path, or display-capture exposure before editing.
</context>

<priority_1>
1. Non-Extractable WebCrypto Session Key Custody & Raw-Secret Zeroization:
   - Refactor active Web/Desktop session DEKs in `quantumCrypto.ts` and `ephemeralModalDraftVault.ts` to live as non-extractable WebCrypto `CryptoKey` objects (`extractable: false`) rather than raw `Uint8Array` key material in JS heap memory.
   - Immediately overwrite transient ML-KEM-1024 shared secrets, PBKDF2 outputs, and temporary plaintext JSON `Uint8Array` buffers via `crypto.getRandomValues` followed by `.fill(0)` inside `finally` blocks.
2. Zero-String Login Input Capture & Anti-Leakage Input Hygiene:
   - Refactor Master Password and Quick PIN inputs in `VaultLockGateModal.tsx`, `FullVaultPlainTextExportModal.tsx`, and `StockPdfModal.tsx` to minimize immutable JS `String` retention (capture via uncontrolled DOM ref into a short-lived `Uint8Array` using `TextEncoder.encodeInto()`, synchronously clear `input.value = ''` on submit, and scrub the byte array in `finally` without mirroring every keystroke across persistent React state/refs).
   - Enforce `autocomplete="off"` (or `"one-time-code"` where Chromium ignores `"off"`), `spellcheck="false"`, `autocorrect="off"`, `autocapitalize="none"`, `data-lpignore="true"`, and `data-1p-ignore="true"` across all secret inputs.
   - Enforce monotonic exponential backoff on failed Master Password and Quick PIN attempts with automatic Quick PIN lease revocation after 5 consecutive failures and uniform non-oracle error messaging.
3. RAM-Only Display Layer & Fiber/DOM Teardown Hardening:
   - Audit all React views (`HomeShowcaseView`, `AllProductsView`, `ProductDetail`, `MarginsView`, `CustomersView`, `Navbar` search state, modals) to eliminate duplicated plaintext caches in module-level variables, uncleaned closures, or detached refs.
   - On any lock, `Alt+L`, emergency seal, or focus-loss auto-lock: synchronously commit empty locked state to flush React's double-buffered Fiber `alternate` tree, clear `window.getSelection()?.removeAllRanges()`, revoke all active `blob:` URLs, and wipe any app-originated transient clipboard text.
   - Tighten loopback/document `Content-Security-Policy` (`default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'`) without breaking bundled fonts, WebGL2 shaders, or `blob:` APK/EXE/PDF downloads.
4. OS-Level Display, Capture, Overlay & Keyboard Protection:
   - **Windows `.EXE` (`Launcher.cs` & `scripts/build_windows_exe.mjs`)**: Apply `SetWindowDisplayAffinity(hwnd, WDA_EXCLUDEFROMCAPTURE)` (fallback `WDA_MONITOR`) to prevent screen-capture / DWM thumbnail / OS recall capture of unlocked vault surfaces; disable WebView2 `AreDevToolsEnabled`, `IsGeneralAutofillEnabled`, and `IsPasswordAutosaveEnabled` in production builds; lock native secret buffers with `VirtualLock` + `RtlSecureZeroMemory` before `VirtualUnlock`.
   - **Native Kotlin Android (`AndroidManifest.xml` & `MainActivity.kt`)**: Enforce `FLAG_SECURE`, API 33+ `setRecentsScreenshotEnabled(false)`, `HIDE_OVERLAY_WINDOWS` permission + `window.setHideOverlayWindows(true)` (API 31+), `filterTouchesWhenObscured = true` on root/sensitive containers, `IME_FLAG_NO_PERSONALIZED_LEARNING` on all password/vault text inputs, and `CharArray`/`ByteArray`-only secret handling scrubbed in `finally`, `onStop()`, and `onTrimMemory()`.
</priority_1>

<non_goals>
- Do NOT break Pass 53–57 Chrome `.EXE` tick-0 file picker / zero-hang Master Password unlock or Pass 59 encrypted RAM scroll-position continuity on auto-lock.
- Do NOT degrade Android 120Hz scrolling, Pass 49 Touch-Scroll Yield Gate, or Pass 67–70 desktop/modal visual geometry.
- Do NOT add visible security telemetry banners, debug panels, or speculative recommendations.
</non_goals>

<verification>
1. Run `tsc --noEmit`, unit tests (adding behavioral tests for non-extractable `CryptoKey` enforcement, brute-force backoff + PIN lease revocation, post-lock selection/ref/URL scrub, and zero plaintext in localStorage/DOM after lock), and headless Chromium verification across `1440x900` and `390x844` (`0` errors, `0` overflow).
2. Verify Windows `.EXE` loopback headers, `WDA_EXCLUDEFROMCAPTURE` wiring, and Android manifest/activity flags compile cleanly.
3. Rebuild Web Preview, Windows Desktop `.EXE` (level-9 gzip), and Native Kotlin Android `.APK`, and document verified remediations factually in `next_pass_knowledge_ledger.md`.
</verification>