<objective>
Execute a clean cross-platform typography swap to self-hosted DM Sans (optical sizing opsz, 0.000em header / +0.001em body tracking, calm 500/400 editorial weights) + Azeret Mono (tabular-nums, zero dot-matrix) across Web, Windows Desktop .EXE, Mobile PWA, and Native Kotlin Android, prune all unused Exo 2, Urbanist, and JetBrains Mono font binaries, replace MatrixNumber scrambles with a calm zero-ghosting Frosted Fade Shift-In animation, and rebuild all three targets cleanly.
</objective>

<context>
- Read `next_pass_knowledge_ledger.md` first and lock 100% of verified milestones through Pass 76 (including all CNSA 2.0 and RAM-only hardening invariants).
- Perform the mandatory pre-execution security check on every touched file to ensure zero external font CDNs, zero CSP regressions, and zero plaintext leaks.
- Inspect `package.json`, `src/index.css`, `src/utils/fluentSizing.ts`, `src/components/MatrixNumber.tsx`, `src/lib/hx-lagless-pwa-engine.ts`, `scripts/build_windows_exe.mjs`, `scripts/build_android_apk.sh`, `android/app/src/main/res/font/`, and `android/.../ui/EmeraldLiquidGlassTheme.kt` organically before editing.
</context>

<priority_1>
1. Offline Self-Hosted Font Bundling & Clean Pruning (Zero External CDNs):
   - Install and bundle `@fontsource-variable/dm-sans` and `@fontsource-variable/azeret-mono` locally in `src/index.css` (Base64-inlined in `scripts/build_windows_exe.mjs` for the offline `.EXE`).
   - Bundle offline `DM Sans` and `Azeret Mono` variable `.ttf` files inside `android/app/src/main/res/font/` and wire them via Jetpack Compose `FontVariation.Settings` (`opsz` + `wght`) in `EmeraldLiquidGlassTheme.kt` (`minSdk 26+` native variable font support).
   - Remove unused `@fontsource-variable/exo-2`, `@fontsource-variable/urbanist`, `@fontsource-variable/jetbrains-mono` packages and old font binaries so `.EXE` and `.APK` stay lean.
2. Editorial Technical Two-Voice Type Scale & Tracking Calibration:
   - Lock pure two-voice typography with **zero dot-matrix glyphs**:
     - `--font-display`: `'DM Sans Variable', 'DM Sans', sans-serif` (`font-optical-sizing: auto`, tracking `0.000em`, calm `500` weight on desktop `20px` `<h1>` page titles, `500–600` on card/modal titles).
     - `--font-sans`: `'DM Sans Variable', 'DM Sans', sans-serif` (`400` body weight, tracking `+0.001em`, dark-canvas line height `1.52`).
     - `--font-mono`: `'Azeret Mono Variable', 'Azeret Mono', ui-monospace, monospace` (`font-variant-numeric: tabular-nums`) for all prices, stock counts, margins, indices (`#01`), and shortcuts.
   - Recalibrate `computeDynamicStrainLabelMetrics()` in `src/utils/fluentSizing.ts` for `DM Sans` advance widths so desktop strain hierarchy panels keep dynamic `13.5px -> 9.5px` zero-ellipsis whole-word wrapping.
   - Preserve mobile layout geometry, spacing, and the pinned centered bottom navigation bar 100% untouched—applying strictly the new font families and tracking tokens on mobile.
3. Calm GPU-Composited "Frosted Fade Shift-In" Numerals (Replacing Matrix Scramble):
   - Refactor `MatrixNumber.tsx` (and retire random-character scramble loops in `runWidthLockedScramble`) into a calm, zero-debounce, zero-ghosting **Frosted Fade Shift-In** rendered in `Azeret Mono` `tabular-nums`.
   - Animate strictly GPU-composited `opacity` (`0.45 -> 1.0`) + subtle micro `translate3d(0, 3px, 0) -> translate3d(0, 0, 0)` with a brief frosted ice-white luminance settle (`#d4e4de -> #f2f8f6`) on `200ms cubic-bezier(0.22, 1, 0.36, 1)` (zero `backdrop-filter` animation, zero layout jitter, strictly suppressed during `180ms` unlock fades and active touch scrolls, and instant snap under `prefers-reduced-motion`).
</priority_1>

<non_goals>
- Do NOT introduce any dot-matrix or pixel font (`Doto`, `Tiny5`, etc.).
- Do NOT alter desktop/mobile layout geometry, card/rail corner radii, or button surface styling in this pass (those execute cleanly in Pass 78).
- Do NOT exceed the strict `4` `will-change:` CSS declaration budget.
</non_goals>

<verification>
1. Verify zero references to `Exo 2`, `Urbanist`, `JetBrains Mono`, or external Google Fonts URLs remain in `src/`, `dist/`, `RescriptingHouse_Vault.exe`, or `android/`.
2. Verify live in headless Chromium (`1440x900` and `390x844`): `document.fonts` reports `DM Sans Variable` and `Azeret Mono Variable` loaded, `0` console/page errors, `0` horizontal overflow, zero ellipsis on strain panels, and smooth zero-ghosting Frosted Fade Shift-In on `MatrixNumber`.
3. Run `tsc --noEmit`, unit tests (`fail 0`), and clean rebuilds for Web Preview, Windows Desktop `.EXE` (level-9 gzip), and Native Kotlin Android `.APK`, and update `next_pass_knowledge_ledger.md` factually.
</verification>