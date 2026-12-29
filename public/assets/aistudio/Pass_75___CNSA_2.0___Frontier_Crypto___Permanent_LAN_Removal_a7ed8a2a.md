<objective>
Upgrade QVault's cryptographic pipeline to NSA CNSA 2.0 + 2026 frontier standards (Argon2id + HKDF-SHA-512, SP 800-227 ECDH P-384 + ML-KEM-1024 hybrid key establishment, FIPS 204 ML-DSA-87 envelope/manifest signing, CTX key-committing AES-256-GCM, OS-anchored anti-rollback, and a build-time CBOM static gate), permanently remove all residual LAN / Local Peer Sync code, and execute a clean rebuild of Web Preview, Windows Desktop .EXE, and Native Kotlin Android .APK in this turn.
</objective>

<context>
- Read `next_pass_knowledge_ledger.md` first and lock 100% of verified milestones through Pass 74 (`v3.0.0` Build `300`) without regression.
- Inspect `src/utils/quantumCrypto.ts`, `src/utils/fileSync.ts`, `src/utils/biometricQuickUnlock.ts`, `src/utils/ephemeralModalDraftVault.ts`, `src/utils/apothecaryStore.ts`, `android/.../crypto/NativeQuantumCrypto.kt`, `SafVaultRepository.kt`, `MainActivity.kt`, `Launcher.cs`, `scripts/build_windows_exe.mjs`, and `scripts/build_android_apk.sh` organically before editing.
- Preserve 100% transparent read-only decryption for legacy Pass 1–74 `.qvault.json` envelopes (PBKDF2 / SHA-256 / SHA3-512) and Quick PIN leases, upgrading seamlessly to the CNSA 2.0 + Frontier envelope on next authenticated save.
</context>

<priority_1>
1. CNSA 2.0 Hashing (FIPS 180-4 SHA-512 Only) & Argon2id Memory-Hard KDF:
   - Migrate all general-purpose software hashing (`batch_archive_<hex>`, `QVAULT_LLM_HANDOFF_LEDGER_V1` `integrity_sha512` with legacy `integrity_sha256` read fallback, envelope digests, and Quick PIN stretching) to FIPS 180-4 **SHA-512** / `HKDF-SHA-512` (zero software SHA-3 on new writes per CNSA 2.0).
   - Upgrade master-password KDF to **Argon2id (RFC 9106)** (`64 MiB`, `t = 3`, `p = 2` on Desktop; `32–48 MiB` adaptive on Mobile/Android) feeding `HKDF-SHA-512` for domain-separated subkeys, keeping unlock under ~400ms and retaining read-only PBKDF2-HMAC-SHA512 migration for legacy vaults.
   - Verify constant-time verification (`timingSafeEqual` / XOR accumulator) on every secret, PIN, digest, and tag comparison.
2. SP 800-227 Hybrid KEM (ECDH P-384 + ML-KEM-1024), ML-DSA-87 Signing & CTX Key-Committing AEAD:
   - Lock PQC key establishment exclusively to FIPS 203 **ML-KEM-1024** combined with **ECDH P-384** via a domain-separated `SHA-512` combiner (`ss_pq || ss_ecdh || ct_pq || ct_ecdh || pk_pq || pk_ecdh`) following NIST SP 800-227 ephemeral/static key lifecycle hygiene; reject any downgrade to ML-KEM-512/768 or classical-only envelopes.
   - Add FIPS 204 **ML-DSA-87** digital signature generation and verification over `.qvault.json` envelope headers, AAD, KEM ciphertexts, and AEAD ciphertext/tag across TypeScript and Native Kotlin Android (failing closed before JSON parsing on tamper), plus ML-DSA-87 signed release verification manifests in `build_windows_exe.mjs` and `build_android_apk.sh`.
   - Enforce mandatory AES-256-GCM AAD (`version | suite | cipher | kem | sig | kdf`) plus a **CTX SHA-512 key-commitment tag** over `(DEK || nonce || AAD || authTag)` to eliminate multi-key ambiguity.
   - Encode explicit algorithm-agile suite IDs in the envelope header for future FIPS 205 (`SLH-DSA`) / `HQC` readiness.
3. OS-Anchored Whole-File Anti-Rollback Guard:
   - Persist strictly non-sensitive `(vaultIdHash, monotonicRevision, lastEnvelopeSha512)` in local device/OS-protected storage (zero vault plaintext) and detect/block silent whole-file rollback to an older `.qvault.json` snapshot unless explicitly confirmed by the user.
4. Automated CBOM Static Compliance Gate & Permanent LAN / Local Peer Sync Removal:
   - Add an internal `CRYPTO_ALGORITHM_INVENTORY` manifest (code/test-only, zero Settings UI) and automated unit tests in `src/utils/__tests__/re_vault.test.ts` that fail if deprecated/unapproved algorithms (`MD5`, `SHA-1`, `ML-KEM-512/768`, `ML-DSA-44/65`, software `SHA3` on new writes, weak curves, or plaintext fallbacks) appear in production paths.
   - Permanently delete all `Local Peer Sync` buttons, modals, WebRTC/WebSocket/QR pairing stubs, and helper functions (`computeVaultVectorClockSummary`, `reconcileEncryptedPeerEnvelope`, `showLocalPeerSyncModal`) across `SettingsView.tsx`, `fileSync.ts`, `MainActivity.kt`, and `Launcher.cs`.
</priority_1>

<non_goals>
- Do NOT add decorative security badges, Key Attestation UI, CBOM viewers, or Audit Chain screens to Settings.
- Do NOT alter Pass 67–74 desktop island rail, search capsule, modal footer bars, or Android 120Hz bottom navigation.
- Do NOT break unlocking of existing Pass 1–74 `.qvault.json` vaults.
</non_goals>

<verification>
1. Run `tsc --noEmit` and unit tests confirming: (a) Argon2id + P-384/ML-KEM-1024 + ML-DSA-87 + CTX AES-256-GCM + SHA-512 round-trip parity, (b) 1-bit tamper rejection on signature/AAD/key-commitment before JSON parse, (c) whole-file rollback detection, (d) legacy Pass 74 vault transparent migration, (e) CBOM static gate pass, and (f) zero remaining LAN/peer-sync references.
2. Verify `will-change:` count remains strictly 4 and zero `inset 0 1px 0` bevels.
3. Rebuild Web Preview, Windows Desktop `.EXE` (level-9 gzip), and Native Kotlin Android `.APK`, and update `next_pass_knowledge_ledger.md` factually.
</verification>