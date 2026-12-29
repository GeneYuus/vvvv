# Pass 87 — CNSA 2.0 Envelope v4 Hardening, Anti-Rollback Key Pinning & Offline Isolation Purge

```xml
<objective>
Enforce the Pass 79 Argon2id v4 security floor on Native Kotlin Android, pin ML-DSA-87 public key fingerprints in the anti-rollback anchor ledger and release manifest verifier, scrub PQC private key objects on Android, purge all residual cloud/Firebase configs and dependencies from the repository, update stale pre-v4 crypto metadata strings, and execute a clean rebuild of Web Preview, Windows Desktop .EXE, and Native Kotlin Android .APK.
</objective>

<context>
- Read `next_pass_knowledge_ledger.md` first and lock 100% of verified milestones through Pass 86 without regression.
- Execute the mandatory `<ongoing_security_research>` audit across every touched crypto, build, and config file.
- Inspect `android/.../NativeQuantumCrypto.kt`, `public/release-manifest.cnsa2.json`, `package.json`, `firebase-applet-config.json`, `firebase-blueprint.json`, `metadata.json`, `scripts/build_android_apk.sh`, `android/app/build.gradle`, and `MainActivity.kt` via natural discovery.
</context>

<priority_1>
1. Enforce Strict Android Argon2id v4 Parameter-Downgrade Floor (`NativeQuantumCrypto.kt`):
   - Raise the v4 rejection floor in `assertAndVerifyEnvelopeSecurityPosture` from `memoryKiB < 4096 || timeCost < 1 || parallelism < 1` to strictly reject any v4 envelope with `memoryKiB < 32768 || timeCost < 3 || parallelism < 2` (matching the 32 MiB / `t >= 3` / `p >= 2` Pass 79 spec).
   - Preserve read-only migration for legacy v2/v3 envelopes while rejecting downgraded v4 envelopes fail-closed.
2. Pin ML-DSA-87 Public Key Fingerprints in Anti-Rollback Anchor Ledger & Release Manifests:
   - Stop trusting self-signed ephemeral ML-DSA-87 envelope keys on their own: persist and verify the expected ML-DSA-87 public key SHA-512 fingerprint inside the device anti-rollback anchor ledger (`rh_vault_anti_rollback_anchors_v1`) across Web/Desktop and Native Kotlin Android, failing closed on unexpected signer substitution.
   - Replace `"signerKeyOrigin": "ephemeral-build-csprng"` in `public/release-manifest.cnsa2.json` and the build scripts with a deterministic offline release keypair fingerprint verification model (pinning the expected release public key hash in the verifier).
3. Scrub PQC Private Key Objects on Android (`NativeQuantumCrypto.kt`):
   - Immediately clear exposed private key byte arrays and null/minimize scope of `MLKEMPrivateKeyParameters` (`privKey`) and `MLDSAPrivateKeyParameters` (`dsaPriv`) inside `finally` blocks immediately after decapsulation and signing.
4. Purge Residual Cloud/Network Configs & Dependencies:
   - Delete unused `firebase-applet-config.json` and `firebase-blueprint.json` from the repository root.
   - Remove `@google/genai` and `dotenv` from `package.json` production `dependencies`.
   - Strip `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API` from `metadata.json`.
   - Update stale pre-v4 PBKDF2/SHA3-512 metadata strings in `scripts/build_android_apk.sh` (`native_manifest_payload`), `MainActivity.kt` diagnostics drawer, and `android/app/build.gradle` comments to accurately reflect Envelope v4 (`Argon2id + ECDH-P384 + ML-KEM-1024 + ML-DSA-87 + CTX AES-256-GCM`).
</priority_1>

<non_goals>
- Do NOT add decorative crypto badges, attestation modals, or audit-chain UI to Settings.
- Do NOT break read-only unlocking of legacy v2/v3 `.qvault.json` vaults.
- Do NOT alter UI layouts, shaders, or navigation bars.
</non_goals>

<verification>
1. Verify unit tests confirm: (a) v4 envelopes with Argon2id `< 32 MiB`, `t < 3`, or `p < 2` are rejected fail-closed, (b) tampered ML-DSA-87 signer keys mismatching the anti-rollback anchor ledger are rejected, and (c) zero cloud/Firebase/`@google/genai` references remain in production dependencies or root configs.
2. Verify `tsc --noEmit`, Kotlin compilation, and CBOM static gate pass with `0` failures.
3. Run clean rebuilds for Web Preview, Windows Desktop `.EXE` (level-9 gzip), and Native Kotlin Android `.APK`, and update `next_pass_knowledge_ledger.md` factually.
</verification>
```