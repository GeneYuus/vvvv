<objective>
Harden QVault's V6 dual-archive batch merger, archive importer, and reconciled Margins cashflow engine against prior-batch cost-basis leakage, unpriced open/personal stock -100% distortion, and intentional $0.00 comp reserves while routing all merged/imported outputs through the Pass 75–76 CNSA 2.0 signed/encrypted RAM pipeline, then rebuild all three targets cleanly.
</objective>

<context>
- Read `next_pass_knowledge_ledger.md` first and lock 100% of verified milestones through Pass 78.
- Perform the mandatory pre-execution security check on every touched import/merge/margin buffer so temporary parsed JSON/TXT staging payloads are deterministically zeroized immediately upon commit, cancel, or lock.
- Inspect `src/utils/apothecaryStore.ts`, `src/utils/fileSync.ts`, `src/components/MarginsView.tsx`, `src/components/SettingsView.tsx`, `src/components/TransactionModal.tsx`, `src/types.ts`, `android/.../SafVaultRepository.kt`, and `MainActivity.kt` organically before editing.
</context>

<priority_1>
1. Archived Prior-Batch Cost-Basis Isolation:
   - Enforce in both TypeScript and Kotlin batch mergers and archive importers that imported prior/historical archived lots default to `archiveScope: "previous_batch"` and `includeInCurrentBatchCostBasis: false` unless explicitly flagged as current-batch closed stock.
   - Add a deterministic pre-commit guard ensuring `computeReconciledMarginsCashflow()` and Native Android `CASHFLOW SUMMARY` strictly exclude prior-batch archived cost from active batch cost basis and margin denominators.
2. Unpriced Open / Personal Stock Margin Floor:
   - Prevent active open-stock or `allocation: "personal"` items with `sellingPrice === 0` from displaying distorted `-100%` loss margins on `Margins` KPI cards and `Stock Ledger` rows; floor unrealized margin calculation at cost basis (`0%`) until an explicit retail price is entered while keeping active cost basis 100% exact.
3. Explicit Comp / Free Reserve Flag (`isCompReserve`):
   - Add an optional `isCompReserve?: boolean` flag on buyer reserve/transaction records across TypeScript and Kotlin so intentional `$0.00` comp reserves keep exact net unit cost basis in batch totals without skewing paid retail margin percentages or triggering missing-price warnings.
4. V6 Taxonomy Sanitizer & CNSA 2.0 Auto-Sign/Encrypt Commit:
   - Strip retired `creationOptions` and `savedCreationOptions` keys cleanly on every `.json`, `.qvault.json`, and `QVAULT_LLM_HANDOFF_LEDGER_V1` `.txt` import while preserving 3-tier V6 taxonomy (`brand`, `cartStrains[]`, `productSubType`, `cartType`, `deletedTaxonomyTags`).
   - Route every imported and merged archive through CNSA 2.0 SHA-512 integrity hashing, ML-DSA-87 signing, and hybrid P-384/ML-KEM-1024 + CTX AES-256-GCM encryption before any disk write or download, scrubbing all intermediate plaintext staging buffers in `finally`.
</priority_1>

<non_goals>
- Do NOT alter historical buyer balances, historical transaction totals, or cross-unit (`oz <-> g <-> mg`) dosage reconciliation formulas.
- Do NOT add margin telemetry or alert boxes to Home, Products, Product Detail, or Buyers.
- Do NOT introduce any LAN/peer-sync code or Settings crypto badges.
</non_goals>

<verification>
1. Add and pass unit tests verifying: (a) prior-batch archive import leaks `$0.00` into current batch cost basis, (b) `sellingPrice: 0` open/personal lots report neutral `0%` unrealized margin instead of `-100%`, (c) `$0.00` `isCompReserve` entries reconcile cost basis cleanly, (d) retired `creationOptions` are stripped, and (e) merged outputs carry valid CNSA 2.0 ML-DSA-87 signatures + SHA-512 digests with scrubbed staging RAM.
2. Verify full parity across Web/Desktop TypeScript and Native Kotlin Android, `tsc --noEmit` (`0` errors), and `fail 0` unit tests.
3. Rebuild Web Preview, Windows Desktop `.EXE` (level-9 gzip), and Native Kotlin Android `.APK`, and update `next_pass_knowledge_ledger.md` factually.
</verification>