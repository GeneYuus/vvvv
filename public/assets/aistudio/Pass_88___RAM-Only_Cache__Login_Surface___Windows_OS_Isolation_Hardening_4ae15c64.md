# Pass 88 — RAM-Only Cache, Login Surface & Windows OS Isolation Hardening

```xml
<objective>
Eliminate controlled React password retention in `FileSyncDiagnosticsModal.tsx`, replace immutable Kotlin `String` secret states in `MainActivity.kt` with `CharArray` buffers + Master Password exponential backoff + Android 15+ screen-recording PIN revocation, close the Windows `.EXE` `Launcher.cs` vs PE32+ OS isolation gap, and execute a clean rebuild of Web Preview, Windows Desktop .EXE, and Native Kotlin Android .APK.
</objective>

<context>
- Read `next_pass_knowledge_ledger.md` first and lock 100% of verified milestones through Pass 87 without regression.
- Execute the mandatory `<ongoing_security_research>` audit across every secret input, modal lifecycle, and OS host boundary.
- Inspect `src/components/FileSyncDiagnosticsModal.tsx`, `src/components/VaultLockGateModal.tsx`, `android/.../MainActivity.kt`, `Launcher.cs`, and `scripts/build_windows_exe.mjs` via natural discovery before editing.
</context>

<priority_1>
1. Zero-String Secret Capture & Modal Lifecycle Hardening (`FileSyncDiagnosticsModal.tsx`):
   - Replace `const [diagMasterPassword, setDiagMasterPassword] = useState('')` with an uncontrolled DOM ref captured via `extractDomInputToUtf8Bytes`, clearing `input.value = ''` synchronously and scrubbing the `Uint8Array` in `finally` immediately after copy/dump or cancel.
   - Register the modal with `useRegisterWorkspaceModal(isOpen)` so background navbars and global shortcuts are properly suppressed while open, and auto-close + scrub on vault lock.
   - Change `autoCapitalize="off"` to `autoCapitalize="none"` for cross-browser parity.
2. Native Kotlin Android Secret Scrubbing, Backoff & Screen-Recording Revocation (`MainActivity.kt`):
   - Replace immutable `mutableStateOf("")` Kotlin `String` secret holders (`password`, `confirmPassword`, `quickPin` in `NativeVaultLockScreen` and `llmExportPasswordDraft` in `NativeVaultTab.SETTINGS`) with scrubbable `CharArray` / `ByteArray` buffers that are zeroized in `finally`, on lock, and on `onStop()`.
   - Add monotonic exponential backoff on failed Master Password unlock attempts in `NativeVaultLockScreen` (matching Web/Desktop throttling, alongside the existing 3-strike Quick PIN lockout).
   - Update `lockVaultImmediatelyOnScreenRecording()` (Android 15+ screen capture detection) to call `revokeQuickPinAndSealRam()` so an active screen recording immediately revokes any armed `AndroidKeyStore` Quick PIN lease in addition to sealing volatile RAM.
3. Windows `.EXE` OS Isolation & Loopback Hardening (`scripts/build_windows_exe.mjs` & `Launcher.cs`):
   - Harden the shipped `scripts/build_windows_exe.mjs` PE32+ loopback HTTP server to enforce strict `Origin` and `Sec-Fetch-Site` validation (rejecting non-loopback or cross-site requests fail-closed) and tighten the embedded HTML CSP where possible without breaking offline inline execution.
   - Synchronize `Launcher.cs` WebView2 host build metadata and document the exact active OS hardening boundary (`Launcher.cs` WebView2 vs PE32+ fallback) factually in `next_pass_knowledge_ledger.md`.
</priority_1>

<non_goals>
- Do NOT alter the stationary login portal hover lock (`transform: none`) or compact `4px` flat frosted `"Unlock"` button styling.
- Do NOT introduce any network calls or cloud telemetry.
- Do NOT break single-file Windows `.EXE` level-9 gzip packaging or Android `.APK` packaging.
</non_goals>

<verification>
1. Verify `FileSyncDiagnosticsModal.tsx` holds zero React `useState` password strings, registers with `useRegisterWorkspaceModal(isOpen)`, and scrubs on lock/close.
2. Verify `MainActivity.kt` compiles cleanly with zero immutable `String` password/PIN states, monotonic master-password backoff, and `revokeQuickPinAndSealRam()` on screen recording.
3. Run `tsc --noEmit`, full unit test suite, and clean rebuilds for Web Preview, Windows Desktop `.EXE` (level-9 gzip), and Native Kotlin Android `.APK`, and update `next_pass_knowledge_ledger.md` factually.
</verification>
```