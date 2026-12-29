<objective>
Implement a deterministic, seeded 500+ step property-based chaos and security fuzzing harness (`src/utils/__tests__/vaultChaosFuzzer.test.ts`) verifying inventory mass conservation, cross-unit math, V6 margin guardrails, EACCES recovery, CNSA 2.0 round-trip encryption/signature/anti-rollback parity, and RAM-only cache scrubbing across randomized lifecycles, remediate any exposed edge case directly in source code, and rebuild all three targets cleanly.
</objective>

<context>
- Read `next_pass_knowledge_ledger.md` first and lock 100% of verified milestones through Pass 79.
- Perform the mandatory pre-execution security check across login, RAM continuity, and display teardown hooks before writing assertions.
- Inspect live store mutations, dosage delta helpers, V6 batch merger, EACCES fallback cascades, CNSA 2.0 crypto functions, and RAM scrubbers organically.
</context>

<priority_1>
1. Seeded 500+ Step Action & Lifecycle Chaos Fuzzer (`src/utils/__tests__/vaultChaosFuzzer.test.ts`):
   - Generate deterministic, replayable sequences mixing `addProduct`, `updateProduct`, per-strain `allocation` / `reservedFor` edits, `logDosage`, `updateDosage` (including cross-unit `oz <-> g <-> mg` edits and Batch A -> Batch B switches), `deleteDosage`, `bulkReassignProductTaxonomy`, `restoreArchivedProduct` (`remaining_stock`), `mergePlainTextVaultBatches`, comp reserves (`isCompReserve`), simulated interrupted/EACCES writes, and interleaved lock/unlock/emergency-seal events.
2. Mathematical & Structural Invariant Assertions:
   - Assert conservation of mass after every step (`batchInitialStock - soldInBatchUnits - loggedDeductionsInBatchUnits === currentStock` within `< 1e-4` drift), proportional personal vs. reserved margin sum equivalence, zero orphaned strain counts, zero negative phantom stock, zero leaked `creationOptions`, and exact prior-batch vs. active-batch cost-basis isolation.
3. CNSA 2.0 Cryptography, Anti-Rollback & RAM-Hygiene Fuzz Assertions:
   - Verify `.qvault.json` CNSA 2.0 (`Argon2id + P-384/ML-KEM-1024 + ML-DSA-87 + CTX AES-256-GCM + SHA-512`) encrypt -> sign -> serialize -> verify -> decrypt state equivalence across randomized vault states, deterministic failure on 1-bit ciphertext/AAD/key-commitment/ML-DSA-87 signature mutation, and whole-file rollback rejection.
   - Verify `QVAULT_LLM_HANDOFF_LEDGER_V1` `.txt` export -> parse lossless equivalence, deterministic zeroization of ephemeral staging buffers and modal draft capsules on every simulated lock/timeout/error/export event, and zero LAN/peer-sync symbols or non-CNSA 2.0 algorithms anywhere in production bundles.
4. Direct Root-Cause Remediation:
   - Fix any real floating-point, reconciliation, crypto, or memory-scrubbing defect exposed by the fuzzer directly across both TypeScript and Native Kotlin Android sources before concluding.
</priority_1>

<non_goals>
- Do NOT bundle test files, fuzz fixtures, or CBOM dev artifacts into production Web, Windows `.EXE`, or Native Android `.APK` packages.
- Do NOT modify UI layouts, shaders, or animations unless fixing a fuzzer-exposed state or teardown bug.
</non_goals>

<verification>
1. Execute `npx tsx --test src/utils/__tests__/vaultChaosFuzzer.test.ts` and the complete test suite confirming 100% pass rate across 500+ randomized steps with `< 1e-4` drift and 0 security/CBOM violations.
2. Run live headless Chromium verification (`1440x900` and `390x844`: `0` console/page errors, `0` horizontal overflow, `4` `will-change:` declarations, `0` `inset 0 1px 0` bevels, `0` plaintext vault strings in storage/DOM after lock).
3. Execute full clean rebuilds for Web Preview, Windows Desktop `.EXE` (level-9 gzip), and Native Kotlin Android `.APK`, and update `next_pass_knowledge_ledger.md` factually.
</verification>