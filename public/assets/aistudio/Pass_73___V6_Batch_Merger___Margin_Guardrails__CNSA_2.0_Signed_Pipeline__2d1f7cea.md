<objective>
Harden QVault's V6 dual-archive batch merger, archive importer, and 'What I Make' margin calculations against prior-batch cost-basis leakage, unpriced open/personal stock distortion, and $0.00 comp reserves while ensuring all merged/imported outputs commit through the Pass 71–72 CNSA 2.0 ML-DSA-87 + ML-KEM-1024 + AES-256-GCM + SHA-512 encrypted RAM pipeline, then rebuild all three targets cleanly.
</objective>

<context>
- Read `next_pass_knowledge_ledger.md` first and lock 100% of verified milestones through Pass 72.
- Perform the mandatory pre-execution security check on every touched import/merge/margin buffer so temporary parsed JSON/TXT staging payloads are deterministically zeroized immediately upon commit, cancel, or lock.
- Inspect `apothecaryStore.ts`, `fileSync.ts`, `MarginsView.tsx`, `SettingsView.tsx`, `ProductModal.tsx`, `TransactionModal.tsx`, `SafVaultRepository.kt`, and `MainActivity.kt` via natural discovery.
</context>

<priority_1>
1. Archived Prior-Batch Cost-Basis Isolation:
   - Enforce in both TypeScript and Kotlin batch mergers and archive importers that imported prior/historical archived lots default to `archiveScope: "previous_batch"` and `includeInCurrentBatchCostBasis: false` unless explicitly marked current-batch closed stock.
   - Add a deterministic pre-commit guard blocking prior-batch cost leakage into active batch cost basis (`MarginsView` and Native Android `CASHFLOW SUMMARY`).
2. Unpriced Open / Personal Stock Margin Floor:
   - Prevent active open-stock or `allocation: "personal"` items with `sellingPrice === 0` from distorting `Margins` KPI strips and lot tables to `-100%` loss; floor unrealized margin calculation at cost basis (`0%`) until an explicit retail price is entered while preserving exact active cost basis.
3. Explicit Comp / Free Reserve Support (`isCompReserve`):
   - Add an optional `isCompReserve` boolean flag on buyer reserve/transaction entries across TypeScript and Kotlin so intentional `$0.00` comp reserves keep exact net unit cost basis in batch totals without skewing paid retail margin percentages or triggering missing-price warnings.
4. V6 Taxonomy Sanitizer & CNSA 2.0 Auto-Sign/Encrypt Commit:
   - Strip retired `creationOptions` and `savedCreationOptions` cleanly on every `.json` / `.txt` import while preserving 3-tier V6 taxonomy (`brand`, `cartStrains[]`, `productSubType`, `cartType`, `deletedTaxonomyTags`).
   - Route every imported and merged archive through CNSA 2.0 SHA-512 integrity hashing, ML-DSA-87 signing, and ML-KEM-1024 + AES-256-GCM encryption before any disk write or download, scrubbing all intermediate plaintext staging buffers in `finally`.
</priority_1>

<non_goals>
- Do NOT alter historical buyer balances, historical transaction totals, or cross-unit (`oz <-> g <-> mg`) dosage reconciliation formulas.
- Do NOT add margin telemetry or alert boxes to Home, Products, Product Detail, or Buyers.
- Do NOT introduce any LAN/network sync code or Settings crypto badges.
</non_goals>

<verification>
1. Add and pass unit tests verifying: (a) prior-batch archive import leaks `$0.00` into current batch cost basis, (b) `sellingPrice: 0` open/personal lots report neutral unrealized margin instead of `-100%`, (c) `$0.00` `isCompReserve` entries reconcile cost basis cleanly, (d) retired `creationOptions` are stripped, and (e) merged outputs carry valid CNSA 2.0 ML-DSA-87 signatures + SHA-512 digests with scrubbed staging RAM.
2. Verify full parity across Web/Desktop TypeScript and Native Kotlin Android.
3. Execute full clean rebuilds for Web Preview, Windows Desktop `.EXE` (level-9 gzip), and Native Kotlin Android `.APK`, and update `next_pass_knowledge_ledger.md` factually.
</verification>