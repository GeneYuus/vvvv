# Pass 86 — Native Android Compilation Repair, Real Buyer Math Parity & Gradle CI Alignment

```xml
<objective>
Resolve all 9 Native Kotlin Android compilation errors across `MainActivity.kt`, `SafVaultRepository.kt`, and `EmeraldLiquidGlassTheme.kt`, replace fabricated Android buyer cost-basis and late-fee estimates with real transaction-reconciled math matching Web/Desktop, fix Android batch-merger `buyerTierRates` / `isCompReserve` parity, repair the broken GitHub Actions Android Gradle CI pipeline, and execute a clean rebuild of Web Preview, Windows Desktop .EXE, and Native Kotlin Android .APK.
</objective>

<context>
- Read `next_pass_knowledge_ledger.md` first and lock 100% of verified milestones through Pass 85 without regression.
- Inspect `android/app/src/main/java/.../MainActivity.kt`, `SafVaultRepository.kt`, `EmeraldLiquidGlassTheme.kt`, `android/build.gradle`, `.github/workflows/build-android-apk.yml`, and Web reference `computeCustomerCommissionAndReserveSummary` in `src/utils/apothecaryStore.ts` via natural discovery before editing.
</context>

<priority_1>
1. Fix All 9 Native Kotlin Android Compilation Errors:
   - `SafVaultRepository.kt`: Pass the required 2nd `fieldLabel: String` argument to `decodeLedgerOptNumKt(cells[1], ...)` inside `[BUYER_TIER_RATES]`.
   - `EmeraldLiquidGlassTheme.kt`: Import `androidx.compose.runtime.mutableFloatStateOf` used in `TelegramDynamicLiquidGlassBottomBar`.
   - `MainActivity.kt`:
     - Add missing imports for `AlertDialog`, `TextButton`, and `LaunchedEffect`.
     - Declare `val context = LocalContext.current` in `QVaultNativeApp` where `snapshotFolderPrefs` and `writeOptInCustomFolderRollingSnapshotIfEnabled` reference `context`.
     - Resolve undefined composable references (`LiquidGlassCrystalButton`, `EmeraldLiquidGlassPrimaryButton`) to the live Pass 82 Razor Ghost / Frosted Emerald Compose button implementations.
     - Wire the undefined `onDeleteProduct(...)` callback cleanly to the product deletion handler.
     - Fix the undefined `buttonCrystalShape` reference (declared as `rowBtnCrystalShape`).
     - Replace `strain.quantity` on `VaultStrainEntry` with its actual field `strain.count`.
2. Replace Fabricated Android Buyer Cost-Basis & Late-Fee Math with Real Transaction Reconciliation:
   - Eliminate the hardcoded synthetic estimates (`val estCostPaid = c.totalSpent * 0.55` and `val lateFeeUsd = (c.totalSpent * 0.20) * (effectiveLatePct / 100.0)`) in both `generateScopedInternalVaultCsvKotlin` (`SafVaultRepository.kt`) and `NativeVaultTab.BUYERS` (`MainActivity.kt`).
   - Implement 1:1 Kotlin parity with Web/Desktop `computeCustomerCommissionAndReserveSummary` so Android buyer cards and Buyers CSV exports reconcile actual `transactions`, `isCompReserve` flags, unit cost basis, and overdue balances with zero synthetic multipliers.
3. Fix Android Batch Merger `buyerTierRates` Loss & Schema Spec:
   - In `SafVaultRepository.kt` (`mergePlainTextVaultBatchesJson`), merge `nextHydrated.buyerTierRates` into `prevHydrated.buyerTierRates` before calling `serializeHydratedVaultStateToJson(...)` so Slot 2 custom buyer tier rates are never dropped.
   - Update `[JSON_SCHEMA_SPEC]` in `generateFullVaultPlainTextLlmLedgerKotlin` to include `isCompReserve` so the documented schema matches the 28 emitted columns.
4. Repair GitHub Actions Android CI Workflow:
   - Update `.github/workflows/build-android-apk.yml` from `gradle-version: '8.7'` to Gradle `8.11.1` (matching AGP `8.9.1` in `android/build.gradle`), update the workflow label from `v2.7.0` to `v3.0.0`, and remove the stale `dist/` -> `android/app/src/main/assets/assets/dist` copy step (WebView-free 100% native Compose project).
</priority_1>

<non_goals>
- Do NOT alter the Android pinned bottom navigation bar position, proportions, or `kPos = 420, cPos = 41` spring physics.
- Do NOT modify Web/Desktop `computeCustomerCommissionAndReserveSummary` formulas; mirror them identically in Kotlin.
- Do NOT introduce any network permissions or WebView dependencies into Android.
</non_goals>

<verification>
1. Verify zero Kotlin compilation errors across `MainActivity.kt`, `SafVaultRepository.kt`, and `EmeraldLiquidGlassTheme.kt`.
2. Add/run parity checks confirming Android buyer cost-basis, net profit, late-fee USD, and `buyerTierRates` batch merges match Web/Desktop to the cent.
3. Run `tsc --noEmit`, full unit test suite, and clean rebuilds for Web Preview, Windows Desktop `.EXE` (level-9 gzip), and Native Kotlin Android `.APK`, and update `next_pass_knowledge_ledger.md` factually.
</verification>
```