# Pass 90 - Nondescript PWA Naming Purge, Key Migration & 120Hz Hygiene

```xml
<objective>
Refactor every file, folder, symbol, Android namespace, CSS token, storage key, CI workflow, and build artifact to nondescript pwa naming, complete Pass 90 shader/repo hygiene, and cleanly rebuild Web Preview, Windows .EXE, and Native Android .APK.
</objective>

<priority_1>
1. Full Nondescript PWA Rename:
   - Rename all files, components, stores, tests, CSS classes, Kotlin classes/constants, Launcher.cs/.csproj, public/manifest.json, index.html, build scripts, and GitHub workflows containing legacy brand, studio, or storage-metaphor terms (vault, qvault, rescript, apothecary, inventoryflow, rh_, re_ prefixes) to clean pwa names (pwaStore.ts, pwaCrypto.ts, pwaStorage.ts, pwaDraftStore.ts, PwaLockModal.tsx, PwaStatusBar.tsx, PwaPlainExportModal.tsx, PwaStorageRepository.kt, PwaCryptoEngine.kt, pwa_core.test.ts, pwa_pass_ledger.md).
   - Move Android package/namespace/applicationId to com.pwa.app; set package.json name to pwa-app (v3.0.0); output pwa_app.html, pwa_desktop.exe, pwa_mobile.apk, and .pwa.json.
   - Update handoff ledger header to PWA_HANDOFF_LEDGER_V1 while keeping read-only parsing for older encrypted JSON envelopes and legacy ledger exports.
2. Safe Storage Key Migration:
   - Migrate legacy localStorage/SharedPreferences keys (anti-rollback anchors and backdrop configs) to pwa_* keys via a one-time silent read-copy-delete helper so anti-rollback state and preferences are never lost.
3. Static Naming Gate:
   - Add a test in src/utils/__tests__/pwa_core.test.ts scanning tracked source, config, script, and Android files to fail if any forbidden legacy term returns (build the regex from split strings so the test file itself stays clean).
4. 120Hz Shader & Repo Hygiene:
   - Re-enable deferCompileToIdle: true shader warmup and add Touch-Scroll Yield Gate guards to HxWebGL2Surface.
   - Move internal docs out of public/ so vite build never bundles them; delete dead Skiko/font scripts; realign all pwa_core.test.ts assertions to v3.0.0.
</priority_1>

<non_goals>
- Do NOT weaken CNSA 2.0 crypto, Argon2id >= 32 MiB floors, ML-DSA-87 pinning, or RAM zeroization.
- Do NOT swap fonts or add NumberFlow yet (Pass 91).
</non_goals>

<verification>
- Pass tsc --noEmit, full test suite (naming + CBOM gates), <= 4 will-change declarations, clean dist/ without internal docs, and rebuild Web, Windows .EXE, and Android .APK. Update pwa_pass_ledger.md.
</verification>
```
