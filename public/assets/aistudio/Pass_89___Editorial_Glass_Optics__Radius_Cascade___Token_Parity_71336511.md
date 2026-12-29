# Pass 89 — Editorial Glass Optics, Strict 4/6/10px Radius Cascade & Cross-Target Token Parity

```xml
<objective>
Eliminate all remaining Pass 82 visual and token drifts across `AllProductsView.tsx`, `FileSyncDiagnosticsModal.tsx`, `public/manifest.json`, `scripts/build_windows_exe.mjs`, `EmeraldLiquidGlassTheme.kt`, and `MainActivity.kt`—removing retired `creationOptions` badges, nested `backdrop-blur-xl` inside stationary cards, legacy color/radius tokens, and stale Android Settings crypto telemetry—then execute a clean rebuild of Web Preview, Windows Desktop .EXE, and Native Kotlin Android .APK.
</objective>

<context>
- Read `next_pass_knowledge_ledger.md` first and lock 100% of verified milestones through Pass 88 without regression.
- Inspect `src/components/AllProductsView.tsx`, `src/components/FileSyncDiagnosticsModal.tsx`, `public/manifest.json`, `scripts/build_windows_exe.mjs`, `android/.../EmeraldLiquidGlassTheme.kt`, and `android/.../MainActivity.kt` via natural discovery before editing.
</context>

<priority_1>
1. Purge Retired `creationOptions` & Nested `backdrop-blur-xl` (`AllProductsView.tsx`):
   - Permanently remove all rendering of retired V1–V5 `product.creationOptions` badges (`selectedCreationOption`, `#${opt}`) from catalog product rows per `<permanent_exclusions>`.
   - Remove `backdrop-blur-xl` from the inline Edit Product button (`qvault-card-action-btn`) inside stationary product cards so no descendant inside a stationary card applies nested backdrop blur, replacing it with clean `4px` Razor Ghost surface styling.
2. Enforce Strict `4px / 6px / 10px` Radius Cascade & Mineral Sage-Silver Tokens:
   - `AllProductsView.tsx`: Replace `rounded-[5px]` product cards with `rounded-[6px]`, replace `rounded-xl` / `rounded-lg` filter chips and restore buttons with `rounded-[4px]`, and replace legacy slate `text-[#cbd5e1]` with mineral sage-silver `text-[#b9cfc5]`.
   - `FileSyncDiagnosticsModal.tsx`: Replace `rounded-2xl` on the modal shell with `rounded-[10px]` and `rounded-[3px]` on the password input with `rounded-[4px]`.
   - `scripts/build_windows_exe.mjs` (and regenerated `public/RescriptingHouse_Vault_App.html`): Replace purged `selection:text-[#003824]` with `selection:text-[#032419]` and update the stale `<title>... (v2.6.1)</title>` to `v3.0.0`.
   - `public/manifest.json`: Replace legacy Material 3 purple-slate `"background_color": "#0e0d11"` and `"theme_color": "#0e0d11"` with `"#030806"`.
3. Clean Stale Android Tracking, Corner & Settings Telemetry (`EmeraldLiquidGlassTheme.kt`, `MainActivity.kt`):
   - Remove retired Pass 44 `Exo 2`/`Urbanist` tracking constants (`QVAULT_DISPLAY_TRACKING_EM = 0.022f`, `QVAULT_DARK_BODY_TRACKING_EM = 0.012f`) from `EmeraldLiquidGlassTheme.kt`, aligning strictly to `0.000em` / `+0.001em` DM Sans + Azeret Mono tokens.
   - Update `cornerRadius = 2.6.dp` calls on `EmeraldLiquidGlassButton` in `MainActivity.kt` to `4.dp`.
   - Remove the verbose `Cipher Suite: ...` and `KDF: HIGH (620000 iter)` telemetry lines from `NativeVaultTab.SETTINGS` in `MainActivity.kt` to match Web Settings' clean, clutter-free standard.
</priority_1>

<non_goals>
- Do NOT alter Desktop island rail geometry (`60px` <-> `228px`), Desktop Top Bar, or Android's pinned bottom navigation bar.
- Do NOT change `will-change:` declaration count (must remain strictly `4` in `src/index.css`) or introduce any `inset 0 1px 0` bevels.
- Do NOT alter strain hierarchy `16px–24px` (`18.dp`) inner padding or zero-ellipsis dynamic font scaling.
</non_goals>

<verification>
1. Verify zero occurrences of `creationOptions`, `backdrop-blur-xl` inside stationary cards, `#003824`, `#0e0d11`, `v2.6.1`, or `2.6.dp` across touched files.
2. Run headless Chromium checks across Desktop (`100%` and `80%` zoom) and Mobile viewports confirming `0` console errors, `0` horizontal overflow, and crisp `4px / 6px / 10px` alignment.
3. Run `tsc --noEmit`, full unit test suite, and clean rebuilds for Web Preview, Windows Desktop `.EXE` (level-9 gzip), and Native Kotlin Android `.APK`, and update `next_pass_knowledge_ledger.md` factually.
</verification>
```