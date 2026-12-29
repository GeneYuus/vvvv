<objective>
Align QVault's cryptographic algorithms, envelope signing, and hashing flows to NSA CNSA 2.0 (CNSS Policy 15 / FIPS 197, FIPS 203, FIPS 204, FIPS 180-4) per the NSA PQC advisory, add a build-time CBOM static gate, permanently remove all residual LAN / Local Peer Sync code, and execute a clean rebuild of Web Preview, Windows Desktop .EXE, and Native Kotlin Android .APK in this turn.
</objective>

<context>
- Read `next_pass_knowledge_ledger.md` first and lock 100% of verified milestones through Pass 70 without regression.
- Inspect live cryptographic modules (`src/utils/quantumCrypto.ts`, `src/utils/fileSync.ts`, `src/utils/biometricQuickUnlock.ts`, `src/utils/ephemeralModalDraftVault.ts`, `src/utils/apothecaryStore.ts`, `android/.../crypto/NativeQuantumCrypto.kt`, `SafVaultRepository.kt`, `MainActivity.kt`, `Launcher.cs`, `scripts/build_windows_exe.mjs`, `scripts/build_android_apk.sh`) via natural discovery before editing.
- Preserve transparent backward-compatible decryption for existing user `.qvault.json` files and Quick PIN leases; upgrade envelopes seamlessly to CNSA 2.0 format on next authenticated save.
</context>

<priority_1>
1. CNSA 2.0 Hashing & KDF Standardization (FIPS 180-4 SHA-512 Only):
   - Migrate general-purpose software hashing—including `batch_archive_<hex>` digests, `QVAULT_LLM_HANDOFF_LEDGER_V1` integrity checksums (`integrity_sha512`, accepting legacy `integrity_sha256` on read), vault envelope integrity digests, and Quick PIN stretching—from SHA-256 / software SHA3-512 to FIPS 180-4 **SHA-512** (`PBKDF2-HMAC-SHA512` / `HKDF-SHA-512` / `SHA-512`), complying with CNSA 2.0's restriction reserving SHA-3 (FIPS 202) strictly for internal hardware functionality.
   - Verify constant-time verification (`timingSafeEqual` / XOR accumulator) on every secret, PIN, digest, and tag check across TypeScript and Kotlin.
2. FIPS 203 ML-KEM-1024 Lock & FIPS 204 ML-DSA-87 Envelope / Release Signing:
   - Audit and lock key establishment exclusively to `ML-KEM-1024` (FIPS 203 final parameters) across `@noble/post-quantum` and BouncyCastle `1.80`; reject any downgrade to `ML-KEM-512`, `ML-KEM-768`, or classical-only envelopes.
   - Add **ML-DSA-87** (FIPS 204) digital signature generation and verification to `.qvault.json` envelopes (bound over header metadata, AAD, ML-KEM-1024 ciphertext, and AES-256-GCM ciphertext/tag) across TypeScript and Native Kotlin Android, ensuring tampered envelopes fail closed before JSON parsing.
   - Bind explicit AES-256-GCM AAD (`version | cipher | kem | sig | kdf`) on all vault envelopes and RAM-only continuity capsules.
   - Emit an ML-DSA-87 signed release verification manifest during `build_windows_exe.mjs` and `build_android_apk.sh` packaging.
3. Cryptographic Inventory (CBOM) & Static Compliance Gate (NSA Action 1 & Action 6):
   - Add an internal `CRYPTO_ALGORITHM_INVENTORY` manifest (code/test-only, zero UI clutter in Settings) documenting every active primitive, NIST FIPS spec, key/parameter size, and file location.
   - Add automated unit tests in `src/utils/__tests__/re_vault.test.ts` that statically scan production crypto paths and fail if deprecated/unapproved primitives (`MD5`, `SHA-1`, `ML-KEM-512`, `ML-KEM-768`, `ML-DSA-44`, `ML-DSA-65`, software `SHA3` on new writes, weak curves, or plaintext fallbacks) are introduced.
4. Permanent Removal of Residual LAN / Local Peer Sync Surface (NSA Action 6 Isolation):
   - Remove all `Local Peer Sync` buttons, modals, WebRTC/WebSocket/QR pairing stubs, and helper functions (`computeVaultVectorClockSummary`, `reconcileEncryptedPeerEnvelope`, `showLocalPeerSyncModal`) across `SettingsView.tsx`, `fileSync.ts`, `MainActivity.kt`, and `Launcher.cs` so the attack surface stays strictly offline-first.
</priority_1>

<non_goals>
- Do NOT add decorative security badges, Key Attestation UI, CBOM viewers, or Audit Chain screens to Settings (keep Settings visually clean per permanent exclusions).
- Do NOT break unlocking of previously saved Pass 1–70 `.qvault.json` files; legacy envelopes must decrypt cleanly and migrate on next save.
- Do NOT alter Pass 67–70 desktop island rail, search capsule, modal footer bars, or Android 120Hz bottom nav.
</non_goals>

<verification>
1. Run `tsc --noEmit` and the full unit test suite confirming: (a) ML-KEM-1024 + ML-DSA-87 + AES-256-GCM + SHA-512 round-trip parity, (b) tampered ML-DSA-87 signature or AAD rejection before JSON hydration, (c) legacy Pass 70 envelope transparent migration, (d) CBOM static gate pass, and (e) zero remaining LAN/peer-sync references.
2. Verify `will-change:` count remains strictly 4, zero `inset 0 1px 0` bevels, and zero Settings UI clutter.
3. Execute full clean rebuilds for Web Preview, Windows Desktop `.EXE` (level-9 gzip), and Native Kotlin Android `.APK`, and update `next_pass_knowledge_ledger.md` factually with Pass 71 results.
</verification>