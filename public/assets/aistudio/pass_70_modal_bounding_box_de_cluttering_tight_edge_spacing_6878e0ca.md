<objective>
Eliminate overabundant nested bounding boxes, double-bordered inputs, and flush-against-border inner elements across QVault's editing modals (specifically Experience/Dosage strain selection and Late Fee controls) across Web, Windows Desktop, and Native Kotlin Android, and execute a clean triple-target rebuild in this turn.
</objective>

<context>
- Read `next_pass_knowledge_ledger.md` first and lock 100% of verified milestones through Pass 69 (`v3.0.0` Build `300`) without regression.
- Inspect the live modal components (`DosageModal.tsx`, `TransactionModal.tsx`, `CustomerDatabaseModal.tsx`, `CustomersView.tsx`, `ProductModal.tsx`, `QuickStockModal.tsx`, `CategoryModal.tsx`), `src/index.css`, and Native Kotlin Android Compose modal dialogs (`MainActivity.kt`) organically via natural discovery before editing.
</context>

<priority_1>
1. De-Box `SPECIFIC STRAIN` Section in Experience / Dosage Modal (`DosageModal.tsx`, `MainActivity.kt`):
   - Remove the redundant nested outer rectangular bounding box wrapping `SPECIFIC STRAIN (<Category>)`, its `<select>` dropdown, its active solid-mint strain chip (`Purple Dinosaur [2 g]`), and its genetics/lineage line (`Purple Dinosaur · ...`).
   - Replace the outer box with a clean unboxed section separated by a single `0.65px` cool-silver top hairline (`EmeraldColors.CoolSilverHairline` on Android) with consistent vertical rhythm (`gap-3` / `12.dp`) and full alignment to the parent modal body's horizontal padding (`24px` desktop / `20px` mobile)—ensuring neither the mint chip nor the lineage text ever sits flush (`0px`) against a border line.
   - Ensure the strain `<select>` dropdown spans full available width cleanly to match the `ITEM` dropdown above it.
2. Eliminate Double-Boxed Late Fee Input & Redundant `%` Label (`TransactionModal.tsx`, `CustomerDatabaseModal.tsx`, `CustomersView.tsx`, `MainActivity.kt`):
   - Remove the outer rectangular wrapper border surrounding the numeric Late Fee `<input>` and `%` suffix so there is strictly **one** clean frosted input surface with the `%` suffix integrated cleanly inside the right edge (or inline beside a single bordered input with `gap-2.5`)—zero box-inside-box borders.
   - Replace the redundant `% LATE FEE (%):` label with concise `Late Fee (%)` and ensure balanced spacing (`gap-2` / `8.dp`) between the label, preset chips (`0%`, `5%`, `10%`, etc.), and the custom input row below.
3. App-Wide Modal & Form Nested-Box Sweep:
   - Audit all remaining editing modals across Web/Desktop and Native Kotlin Android for any other double-bordered inputs, zero-padding flush pills/text, or unnecessary nested card-in-card wrappers, flattening them to `0.65px` cool-silver hairlines with balanced spacing.
</priority_1>

<non_goals>
- Do NOT alter Pass 69's pinned `.qvault-geometric-action-bar` modal footer padding, divider, or frosted fill.
- Do NOT change any dosage stock-reconciliation math, late-fee calculation formulas, or the `4` `will-change:` CSS layer budget.
- Do NOT add or touch any LAN or peer-sync features.
</non_goals>

<verification>
1. Verify live in headless Chromium (`1440×900` desktop and `390×844` mobile) that:
   - `DosageModal` `SPECIFIC STRAIN` has zero nested outer box, zero `0px` flush-edge elements, and full-width dropdown alignment.
   - Late Fee control has strictly a single input border (zero double box) and clean `Late Fee (%)` label with `0` horizontal overflow.
2. Confirm `fail 0` unit tests, `tsc --noEmit` `0` errors, strictly `4` `will-change:` declarations, and `0` `inset 0 1px 0` bevels.
3. Rebuild Web Preview, Windows Desktop `.EXE` (level-9 gzip), and Native Kotlin Android `.APK` (`v3.0.0` Build `300`), and update `next_pass_knowledge_ledger.md` factually.
</verification>