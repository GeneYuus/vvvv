import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { ml_kem1024 } from '@noble/post-quantum/ml-kem.js';
import { ml_dsa87 } from '@noble/post-quantum/ml-dsa.js';
import { sha3_512, shake256 } from '@noble/hashes/sha3.js';
import { pbkdf2Async } from '@noble/hashes/pbkdf2.js';
import { hkdf } from '@noble/hashes/hkdf.js';
import { sha512 } from '@noble/hashes/sha2.js';
import {
  QUANTUM_VAULT_FORMAT,
  QUANTUM_VAULT_VERSION,
  LEGACY_CNSA2_V3_VERSION,
  FRONTIER_SUITE_ID,
  ALGORITHM_AGILE_SUITE_REGISTRY,
  CNSA2_HYBRID_KEM_ALGORITHM,
  CNSA2_KEM_ALGORITHM,
  CNSA2_AEAD_ALGORITHM,
  CNSA2_SIGNATURE_ALGORITHM,
  CNSA2_HASH_ALGORITHM,
  CNSA2_FRONTIER_KDF_ALGORITHM,
  CNSA2_KDF_ALGORITHM,
  CNSA2_V4_AAD_PREFIX,
  CNSA2_AAD_PREFIX,
  CRYPTO_ALGORITHM_INVENTORY,
  ML_KEM_1024_CIPHERTEXT_BYTES,
  ML_DSA_87_PUBLIC_KEY_BYTES,
  ML_DSA_87_SIGNATURE_BYTES,
  ECDH_P384_PUBLIC_KEY_BYTES,
  CTX_KEY_COMMITMENT_BYTES,
  ARGON2ID_MIN_MEMORY_KIB,
  ARGON2ID_MIN_TIME_COST,
  ARGON2ID_MIN_PARALLELISM,
  resolveDefaultArgon2idParams,
  computeVaultIdHash,
  computeSignerPublicKeySha512,
  getAntiRollbackAnchor,
  verifyEnvelopeAgainstAntiRollbackAnchor,
  clearAntiRollbackAnchorsForTesting,
  isVaultRollbackDetectedError,
  isVaultSignerKeyMismatchError,
  buildV3EnvelopeAad,
  buildV3EnvelopeSigningTranscript,
  buildV4EnvelopeSigningTranscript,
  encryptVaultState,
  decryptVaultEnvelope,
  assertAndVerifyEnvelopeSecurityPosture,
  aes256GcmEncrypt,
  utf8ToBytes,
  bytesToBase64,
  base64ToBytes,
  randomBytes,
  getRecentZeroizationAuditEvents,
  type QuantumEncryptedEnvelope,
} from './quantumCrypto.ts';
import {
  getDefaultInitialState,
  generateFullVaultPlainTextLlmLedger,
  parsePlainTextVaultLlmLedger,
} from './apothecaryStore.ts';
import {
  stripDuplicateVaultFilenameSuffix,
  serializeVaultForFileSync,
  parseVaultSyncFileContent,
} from './fileSync.ts';

function concatBytesLocal(...parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((acc, p) => acc + p.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.length;
  }
  return out;
}

/**
 * Helper to synthesize a genuine Pass 1-74 legacy v2 envelope (SHA3-512 + SHAKE256 + ML-KEM-1024)
 * so we can verify transparent read-only decryption and automatic upgrade to Frontier v4.
 */
async function buildLegacyV2EnvelopeFixture(password: string): Promise<QuantumEncryptedEnvelope> {
  const state = getDefaultInitialState();
  const dek = randomBytes(32);
  const payloadIv = randomBytes(12);
  const kdfSalt = randomBytes(32);
  const kdfIterations = 5000;
  const nowIso = new Date().toISOString();

  const pbkdf2Seed = await pbkdf2Async(sha512, utf8ToBytes(`PASSWORD_V2:${password}`), kdfSalt, {
    c: kdfIterations,
    dkLen: 64,
  });
  const kemSeed = shake256(concatBytesLocal(utf8ToBytes('RH_ML_KEM_1024_SEED_V2'), pbkdf2Seed, kdfSalt), {
    dkLen: 64,
  });
  const keypair = ml_kem1024.keygen(kemSeed);
  const encap = ml_kem1024.encapsulate(keypair.publicKey);
  const classicalHybrid = shake256(
    concatBytesLocal(utf8ToBytes('RH_CLASSICAL_HYBRID_V2'), pbkdf2Seed, kdfSalt),
    { dkLen: 64 }
  );
  const hybridDigest = sha3_512(
    concatBytesLocal(utf8ToBytes('RH_HYBRID_KEK_V2'), encap.sharedSecret, classicalHybrid, kdfSalt)
  );
  const kek = hybridDigest.slice(0, 32);
  const kck = hybridDigest.slice(32, 64);

  const wrappedKeyIv = randomBytes(12);
  const wrappedDek = await aes256GcmEncrypt(kek, wrappedKeyIv, dek, utf8ToBytes('SLOT:password'));
  const commitmentHmac = sha3_512(
    concatBytesLocal(
      utf8ToBytes('RH_SLOT_COMMIT_V2'),
      kck,
      encap.cipherText,
      wrappedKeyIv,
      wrappedDek
    )
  );

  const plaintextBytes = utf8ToBytes(JSON.stringify(state));
  const payloadAad = utf8ToBytes(`${QUANTUM_VAULT_FORMAT}|v2|password_only|${nowIso}`);
  const ciphertext = await aes256GcmEncrypt(dek, payloadIv, plaintextBytes, payloadAad);
  const payloadCommitment = sha3_512(
    concatBytesLocal(utf8ToBytes('RH_PAYLOAD_COMMIT_V2'), dek, payloadIv, ciphertext)
  );

  return {
    format: QUANTUM_VAULT_FORMAT,
    version: 2,
    cipherSuite: 'ML-KEM-1024 (FIPS 203) + AES-256-GCM + PBKDF2-HMAC-SHA512 + SHA3-512',
    createdAt: nowIso,
    updatedAt: nowIso,
    securityMode: 'password_only',
    kdfLevel: 'high',
    kdfIterations,
    keySlots: [
      {
        slotId: 'slot_legacy_v2',
        slotType: 'password',
        label: 'Legacy v2 Slot',
        kdfSalt: bytesToBase64(kdfSalt),
        kdfIterations,
        pqKemCiphertext: bytesToBase64(encap.cipherText),
        wrappedKeyIv: bytesToBase64(wrappedKeyIv),
        wrappedDek: bytesToBase64(wrappedDek),
        commitmentHmac: bytesToBase64(commitmentHmac),
      },
    ],
    payloadIv: bytesToBase64(payloadIv),
    ciphertext: bytesToBase64(ciphertext),
    payloadCommitment: bytesToBase64(payloadCommitment),
    byteSize: ciphertext.length,
  };
}

/**
 * Helper to synthesize a genuine Pass 75-78 legacy v3 envelope (PBKDF2-HMAC-SHA512 + ML-KEM-1024 + ML-DSA-87)
 * so we can verify transparent read-only decryption and automatic upgrade to Frontier v4.
 */
async function buildLegacyV3EnvelopeFixture(password: string): Promise<QuantumEncryptedEnvelope> {
  const state = getDefaultInitialState();
  const dek = randomBytes(32);
  const payloadIv = randomBytes(12);
  const kdfSalt = randomBytes(32);
  const kdfIterations = 5000;
  const nowIso = new Date().toISOString();
  const mldsaPair = ml_dsa87.keygen(randomBytes(32));

  const pbkdf2Seed = await pbkdf2Async(sha512, utf8ToBytes(`PASSWORD_V3:${password}`), kdfSalt, {
    c: kdfIterations,
    dkLen: 64,
  });
  const kemSeed = hkdf(sha512, pbkdf2Seed, kdfSalt, utf8ToBytes('RH_ML_KEM_1024_SEED_V3'), 64);
  const classicalHybrid = hkdf(sha512, pbkdf2Seed, kdfSalt, utf8ToBytes('RH_CLASSICAL_HYBRID_V3'), 64);
  const pqPair = ml_kem1024.keygen(kemSeed);
  const encap = ml_kem1024.encapsulate(pqPair.publicKey);
  const hybridDigest = hkdf(
    sha512,
    concatBytesLocal(encap.sharedSecret, classicalHybrid),
    kdfSalt,
    utf8ToBytes('RH_HYBRID_KEK_V3'),
    64
  );
  const kek = hybridDigest.slice(0, 32);
  const kck = hybridDigest.slice(32, 64);

  const wrappedKeyIv = randomBytes(12);
  const slotAad = utf8ToBytes(`${CNSA2_AAD_PREFIX}|SLOT:password`);
  const wrappedDek = await aes256GcmEncrypt(kek, wrappedKeyIv, dek, slotAad);
  const slotCommitment = sha512(
    concatBytesLocal(
      utf8ToBytes('RH_SLOT_COMMIT_V3'),
      kck,
      encap.cipherText,
      wrappedKeyIv,
      wrappedDek,
      slotAad
    )
  );

  const aadStr = buildV3EnvelopeAad({
    securityMode: 'password_only',
    createdAt: nowIso,
    signerPublicKeyBytes: mldsaPair.publicKey,
  });
  const aadBytes = utf8ToBytes(aadStr);
  const ciphertext = await aes256GcmEncrypt(dek, payloadIv, utf8ToBytes(JSON.stringify(state)), aadBytes);
  const payloadCommitment = sha512(
    concatBytesLocal(
      utf8ToBytes('RH_PAYLOAD_COMMIT_V3'),
      dek,
      payloadIv,
      ciphertext,
      aadBytes,
      mldsaPair.publicKey
    )
  );

  const unsigned: QuantumEncryptedEnvelope = {
    format: QUANTUM_VAULT_FORMAT,
    version: LEGACY_CNSA2_V3_VERSION,
    cipherSuite:
      'ML-KEM-1024 (FIPS 203) + ML-DSA-87 (FIPS 204) + AES-256-GCM (FIPS 197) + PBKDF2-HMAC-SHA512 + HKDF-SHA-512 + SHA-512',
    kemAlgorithm: CNSA2_KEM_ALGORITHM,
    signatureAlgorithm: CNSA2_SIGNATURE_ALGORITHM,
    hashAlgorithm: CNSA2_HASH_ALGORITHM,
    kdfAlgorithm: CNSA2_KDF_ALGORITHM,
    aad: aadStr,
    createdAt: nowIso,
    updatedAt: nowIso,
    securityMode: 'password_only',
    kdfLevel: 'high',
    kdfIterations,
    keySlots: [
      {
        slotId: 'slot_legacy_v3',
        slotType: 'password',
        label: 'Legacy v3 Slot',
        kemAlgorithm: CNSA2_KEM_ALGORITHM,
        kdfAlgorithm: CNSA2_KDF_ALGORITHM,
        kdfSalt: bytesToBase64(kdfSalt),
        kdfIterations,
        pqKemCiphertext: bytesToBase64(encap.cipherText),
        wrappedKeyIv: bytesToBase64(wrappedKeyIv),
        wrappedDek: bytesToBase64(wrappedDek),
        commitmentHmac: bytesToBase64(slotCommitment),
      },
    ],
    payloadIv: bytesToBase64(payloadIv),
    ciphertext: bytesToBase64(ciphertext),
    payloadCommitment: bytesToBase64(payloadCommitment),
    signerPublicKey: bytesToBase64(mldsaPair.publicKey),
    byteSize: ciphertext.length,
  };

  const sig = ml_dsa87.sign(buildV3EnvelopeSigningTranscript(unsigned), mldsaPair.secretKey);
  return {
    ...unsigned,
    envelopeSignature: bytesToBase64(sig),
  };
}

test('Pass 79 (Spec Pass 75): Desktop 64 MiB Argon2id + SP 800-227 ECDH-P384/ML-KEM-1024 + ML-DSA-87 + CTX AES-256-GCM Envelope v4 round-trip', async () => {
  clearAntiRollbackAnchorsForTesting();
  const initialState = getDefaultInitialState();
  const pw = 'CNSA2-Frontier-V4-Pass79!#2026';

  // Verify adaptive Desktop vs Mobile Argon2id parameters
  const desktopParams = resolveDefaultArgon2idParams({ isMobile: false });
  assert.equal(desktopParams.memoryKiB, 65536);
  assert.equal(desktopParams.timeCost, 3);
  assert.equal(desktopParams.parallelism, 2);
  assert.equal(desktopParams.hashLength, 64);

  const mobileStdParams = resolveDefaultArgon2idParams({ isMobile: true, deviceMemoryGiB: 4 });
  assert.equal(mobileStdParams.memoryKiB, 32768);
  const mobileFlagshipParams = resolveDefaultArgon2idParams({ isMobile: true, deviceMemoryGiB: 12 });
  assert.equal(mobileFlagshipParams.memoryKiB, 49152);

  // Full production Desktop 64 MiB t=3 p=2 round-trip
  const env = await encryptVaultState(initialState, {
    password: pw,
    securityMode: 'password_only',
    isMobile: false,
    vaultIdHash: computeVaultIdHash('desktop_64mib_test.json'),
    monotonicRevision: 1,
  });

  assert.equal(env.version, QUANTUM_VAULT_VERSION);
  assert.equal(env.version, 4);
  assert.equal(env.suiteId, FRONTIER_SUITE_ID);
  assert.equal(env.kemAlgorithm, CNSA2_HYBRID_KEM_ALGORITHM);
  assert.equal(env.aeadAlgorithm, CNSA2_AEAD_ALGORITHM);
  assert.equal(env.signatureAlgorithm, CNSA2_SIGNATURE_ALGORITHM);
  assert.equal(env.hashAlgorithm, CNSA2_HASH_ALGORITHM);
  assert.equal(env.kdfAlgorithm, CNSA2_FRONTIER_KDF_ALGORITHM);
  assert.equal(env.argon2Params?.memoryKiB, 65536);
  assert.equal(env.monotonicRevision, 1);
  assert.ok(env.aad?.startsWith(`${CNSA2_V4_AAD_PREFIX}|`));
  assert.equal(base64ToBytes(env.keySlots[0].pqKemCiphertext).length, ML_KEM_1024_CIPHERTEXT_BYTES);
  assert.equal(base64ToBytes(env.keySlots[0].ecdhPublicKey!).length, ECDH_P384_PUBLIC_KEY_BYTES);
  assert.equal(base64ToBytes(env.keySlots[0].ecdhEphemeralPublicKey!).length, ECDH_P384_PUBLIC_KEY_BYTES);
  assert.equal(base64ToBytes(env.ctxKeyCommitment!).length, CTX_KEY_COMMITMENT_BYTES);
  assert.equal(base64ToBytes(env.signerPublicKey!).length, ML_DSA_87_PUBLIC_KEY_BYTES);
  assert.equal(base64ToBytes(env.envelopeSignature!).length, ML_DSA_87_SIGNATURE_BYTES);

  const audits = getRecentZeroizationAuditEvents();
  assert.ok(audits.length > 0 && audits.every((a) => a.allZeroVerified));

  const dec = await decryptVaultEnvelope(env, { password: pw });
  assert.equal(dec.state.products.length, initialState.products.length);
  assert.equal(dec.state.customers.length, initialState.customers.length);
});

test('Pass 79 (Spec Pass 75): Pre-KDF/Pre-DEK ML-DSA-87 verification + CTX key-commitment + ECDH point tamper rejection', async () => {
  clearAntiRollbackAnchorsForTesting();
  const pw = 'Strong-Password-PreDek-Gate!2026';
  const env = await encryptVaultState(getDefaultInitialState(), {
    password: pw,
    securityMode: 'password_only',
    argon2ParamsOverride: { memoryKiB: 32768, timeCost: 3, parallelism: 2 },
    vaultIdHash: computeVaultIdHash('tamper_suite_test.json'),
    monotonicRevision: 1,
  });

  // 1. Tamper 1 bit in ML-DSA-87 signature -> MUST fail BEFORE Argon2id even if password is wrong
  const sigBytes = base64ToBytes(env.envelopeSignature!);
  sigBytes[10] ^= 0x01;
  await assert.rejects(
    async () =>
      decryptVaultEnvelope(
        { ...env, envelopeSignature: bytesToBase64(sigBytes) },
        { password: 'completely-wrong-password' }
      ),
    /ML-DSA-87/i
  );

  // 2. Swap signerPublicKey with rogue ML-DSA-87 keypair -> MUST fail AAD/signature pre-KDF
  const roguePair = ml_dsa87.keygen(randomBytes(32));
  await assert.rejects(
    async () =>
      decryptVaultEnvelope(
        { ...env, signerPublicKey: bytesToBase64(roguePair.publicKey) },
        { password: 'completely-wrong-password' }
      ),
    /AAD|ML-DSA-87/i
  );

  // 3. Tamper AAD metadata -> MUST fail pre-KDF
  await assert.rejects(
    async () =>
      decryptVaultEnvelope(
        { ...env, aad: `${env.aad}_tampered` },
        { password: 'completely-wrong-password' }
      ),
    /AAD/i
  );

  // 4. Tamper CTX key-commitment tag -> MUST fail signature pre-KDF (and even if re-signed with a rogue key, AAD/CTX catches it)
  const badCtx = base64ToBytes(env.ctxKeyCommitment!);
  badCtx[0] ^= 0x80;
  await assert.rejects(
    async () =>
      decryptVaultEnvelope(
        { ...env, ctxKeyCommitment: bytesToBase64(badCtx) },
        { password: pw, skipAntiRollbackCheck: true }
      ),
    /ML-DSA-87|CTX/i
  );

  // 5. Re-sign a tampered CTX tag with fresh signer key + matching AAD to prove CTX tag itself rejects decryption independently!
  const forgedSigner = ml_dsa87.keygen(randomBytes(32));
  const forgedPubHex = crypto.createHash('sha512').update(forgedSigner.publicKey).digest('hex');
  const forgedAad = `v4|${env.suiteId}|${env.aeadAlgorithm}|${env.kemAlgorithm}|${env.signatureAlgorithm}|${env.kdfAlgorithm}|${env.format}|${env.securityMode}|${env.vaultIdHash}|${env.monotonicRevision}|${env.createdAt}|${forgedPubHex}`;
  const forgedUnsigned: QuantumEncryptedEnvelope = {
    ...env,
    aad: forgedAad,
    ctxKeyCommitment: bytesToBase64(badCtx),
    signerPublicKey: bytesToBase64(forgedSigner.publicKey),
  };
  const forgedSig = ml_dsa87.sign(buildV4EnvelopeSigningTranscript(forgedUnsigned), forgedSigner.secretKey);
  await assert.rejects(
    async () =>
      decryptVaultEnvelope(
        { ...forgedUnsigned, envelopeSignature: bytesToBase64(forgedSig) },
        { password: pw, skipAntiRollbackCheck: true }
      ),
    /CTX|key-commitment/i
  );

  // 6. Tamper 1 bit in ECDH P-384 ephemeral point -> rejected as off-curve or ML-DSA-87 mismatch
  const badEph = base64ToBytes(env.keySlots[0].ecdhEphemeralPublicKey!);
  badEph[15] ^= 0x01;
  await assert.rejects(
    async () =>
      decryptVaultEnvelope(
        {
          ...env,
          keySlots: [{ ...env.keySlots[0], ecdhEphemeralPublicKey: bytesToBase64(badEph) }],
        },
        { password: pw, skipAntiRollbackCheck: true }
      ),
    /P-384|SP 800-227|ML-DSA-87/i
  );
});

test('Pass 79 (Spec Pass 75): Strict CNSA 2.0 + Frontier parameter lock rejects downgraded KEM/DSA/curves/weak Argon2id', async () => {
  clearAntiRollbackAnchorsForTesting();
  const validEnv = await encryptVaultState(getDefaultInitialState(), {
    password: 'Param-Lock-Test-Password!2026',
    securityMode: 'password_only',
    argon2ParamsOverride: { memoryKiB: 32768, timeCost: 3, parallelism: 2 },
  });

  const downgradedSuites: QuantumEncryptedEnvelope[] = [
    { ...validEnv, cipherSuite: 'ML-KEM-512 + AES-256-GCM' },
    { ...validEnv, cipherSuite: 'ML-KEM-768 + AES-256-GCM' },
    { ...validEnv, cipherSuite: 'ML-KEM-1024 + ML-DSA-44 + AES-256-GCM' },
    { ...validEnv, cipherSuite: 'ML-KEM-1024 + ML-DSA-65 + AES-256-GCM' },
    { ...validEnv, cipherSuite: 'ECDH-P256 + ML-KEM-1024 + AES-256-GCM' },
    { ...validEnv, cipherSuite: 'X25519 + ML-KEM-1024 + AES-256-GCM' },
    { ...validEnv, cipherSuite: 'SHA-1 + AES-256-GCM' },
    { ...validEnv, keySlots: [{ ...validEnv.keySlots[0], pqKemCiphertext: '' }] },
    {
      ...validEnv,
      keySlots: [{ ...validEnv.keySlots[0], pqKemCiphertext: bytesToBase64(randomBytes(1088)) }],
    },
    {
      ...validEnv,
      keySlots: [
        {
          ...validEnv.keySlots[0],
          argon2Params: {
            algorithm: 'Argon2id',
            version: 19,
            memoryKiB: 16384, // Below 32768 KiB (32 MiB) strict v4 floor
            timeCost: 3,
            parallelism: 2,
            hashLength: 64,
          },
        },
      ],
    },
    {
      ...validEnv,
      keySlots: [
        {
          ...validEnv.keySlots[0],
          argon2Params: {
            algorithm: 'Argon2id',
            version: 19,
            memoryKiB: 32768,
            timeCost: 2, // Below t>=3 floor
            parallelism: 2,
            hashLength: 64,
          },
        },
      ],
    },
    {
      ...validEnv,
      keySlots: [
        {
          ...validEnv.keySlots[0],
          argon2Params: {
            algorithm: 'Argon2id',
            version: 19,
            memoryKiB: 32768,
            timeCost: 3,
            parallelism: 1, // Below p>=2 floor
            hashLength: 64,
          },
        },
      ],
    },
  ];

  for (const badEnv of downgradedSuites) {
    assert.throws(
      () => assertAndVerifyEnvelopeSecurityPosture(badEnv),
      /CNSA 2\.0|SP 800-227|Argon2id/i
    );
  }
});

test('Pass 79 (Spec Pass 75): OS-anchored whole-file anti-rollback guard blocks stale snapshots and honors explicit override', async () => {
  clearAntiRollbackAnchorsForTesting();
  const pw = 'Anti-Rollback-Vault-Password#2026';
  const vaultIdHash = computeVaultIdHash('QVault_AntiRollback_Test.json');
  const stateV1 = getDefaultInitialState();

  // Revision 1 saved & anchored
  const envRev1 = await encryptVaultState(stateV1, {
    password: pw,
    argon2ParamsOverride: { memoryKiB: 32768, timeCost: 3, parallelism: 2 },
    vaultIdHash,
    monotonicRevision: 1,
  });

  // Revision 2 saved & advances anchor to rev #2
  const stateV2 = {
    ...stateV1,
    products: stateV1.products.slice(0, 2),
  };
  const envRev2 = await encryptVaultState(stateV2, {
    password: pw,
    argon2ParamsOverride: { memoryKiB: 32768, timeCost: 3, parallelism: 2 },
    vaultIdHash,
    monotonicRevision: 2,
  });

  // Unlocking rev #2 succeeds normally
  const decRev2 = await decryptVaultEnvelope(envRev2, { password: pw });
  assert.equal(decRev2.state.products.length, 2);

  // Attempting to unlock stale rev #1 MUST be blocked by VaultRollbackDetectedError
  let caughtRollback: unknown = null;
  try {
    await decryptVaultEnvelope(envRev1, { password: pw });
  } catch (err) {
    caughtRollback = err;
  }
  assert.ok(isVaultRollbackDetectedError(caughtRollback), 'Expected VaultRollbackDetectedError on rev #1 rollback');
  assert.equal(caughtRollback.expectedRevision, 2);
  assert.equal(caughtRollback.observedRevision, 1);

  // Explicit user override unlocks rev #1 and re-anchors cleanly
  const decRev1Override = await decryptVaultEnvelope(envRev1, {
    password: pw,
    allowRollbackOverride: true,
  });
  assert.equal(decRev1Override.state.products.length, stateV1.products.length);
  clearAntiRollbackAnchorsForTesting();
});

test('Pass 79 (Spec Pass 75): Legacy v2 & v3 envelopes decrypt transparently (read-only) and auto-upgrade to Frontier v4 on next save', async () => {
  clearAntiRollbackAnchorsForTesting();
  const pw = 'Legacy-Upgrade-Pass79-Key#2026';

  // 1. Legacy v2 (SHA3-512 + SHAKE256 + ML-KEM-1024)
  const legacyV2 = await buildLegacyV2EnvelopeFixture(pw);
  assert.equal(legacyV2.version, 2);
  const parsedV2 = await parseVaultSyncFileContent(JSON.stringify(legacyV2), pw);
  assert.equal(parsedV2.success, true);
  assert.equal(parsedV2.wasEncrypted, true);
  assert.ok((parsedV2.state?.products.length || 0) > 0);

  // 2. Legacy v3 (PBKDF2-HMAC-SHA512 + ML-KEM-1024 + ML-DSA-87)
  const legacyV3 = await buildLegacyV3EnvelopeFixture(pw);
  assert.equal(legacyV3.version, 3);
  const parsedV3 = await parseVaultSyncFileContent(JSON.stringify(legacyV3), pw);
  assert.equal(parsedV3.success, true);
  assert.equal(parsedV3.wasEncrypted, true);
  assert.ok((parsedV3.state?.products.length || 0) > 0);

  // 3. Re-serialize on next save -> upgrades cleanly to Frontier Envelope v4
  const upgraded = await serializeVaultForFileSync(parsedV3.state!, pw, false);
  assert.equal(upgraded.isEncrypted, true);
  const upgradedEnvelope = JSON.parse(upgraded.jsonString) as QuantumEncryptedEnvelope;
  assert.equal(upgradedEnvelope.version, 4);
  assert.equal(upgradedEnvelope.suiteId, FRONTIER_SUITE_ID);
  assert.equal(upgradedEnvelope.kemAlgorithm, CNSA2_HYBRID_KEM_ALGORITHM);
  assert.equal(upgradedEnvelope.aeadAlgorithm, CNSA2_AEAD_ALGORITHM);
  assert.equal(upgradedEnvelope.signatureAlgorithm, CNSA2_SIGNATURE_ALGORITHM);
  assert.equal(upgradedEnvelope.hashAlgorithm, CNSA2_HASH_ALGORITHM);
  assert.equal(upgradedEnvelope.kdfAlgorithm, CNSA2_FRONTIER_KDF_ALGORITHM);
  assert.ok(upgradedEnvelope.ctxKeyCommitment && upgradedEnvelope.vaultIdHash && upgradedEnvelope.monotonicRevision);
});

test('Pass 79: Standard .json encrypted filenames are preserved without forced .qvault.json renaming', () => {
  assert.equal(stripDuplicateVaultFilenameSuffix('my_vault.json'), 'my_vault.json');
  assert.equal(stripDuplicateVaultFilenameSuffix('merged_batch (1).json'), 'merged_batch.json');
  assert.equal(stripDuplicateVaultFilenameSuffix('stash_2026_02.json'), 'stash_2026_02.json');
  assert.equal(stripDuplicateVaultFilenameSuffix('backup.qvault_01.json'), 'backup.qvault.json');
  assert.equal(stripDuplicateVaultFilenameSuffix('backup.qvault.json'), 'backup.qvault.json');

  const fileSyncSrc = fs.readFileSync(path.join(process.cwd(), 'src/utils/fileSync.ts'), 'utf-8');
  assert.ok(
    fileSyncSrc.includes("endsWith('.json')"),
    'fileSync.ts must preserve standard .json encrypted filenames without forcing .qvault.json'
  );
});

test('Pass 79: Plain-text LLM ledger emits FIPS 180-4 SHA-512 integrity header and reads legacy SHA-256 ledgers transparently', () => {
  const state = getDefaultInitialState();
  const ledger = generateFullVaultPlainTextLlmLedger(state, {
    exportedAtIso: '2026-12-06T12:00:00.000Z',
  });
  assert.ok(ledger.includes('integrity_sha512: '));
  assert.equal(ledger.includes('integrity_sha256: '), false);

  const parsedV4 = parsePlainTextVaultLlmLedger(ledger, { enforceChecksum: true });
  assert.equal(parsedV4.success, true);
  assert.equal(parsedV4.checksumVerified, true);

  // Verify legacy SHA-256 ledger still passes read-only verification
  const taxStart = ledger.indexOf('[TAXONOMY_AND_CLASSIFICATION_MATRIX]');
  const bodySection = ledger.slice(taxStart).trim();
  const legacySha256 = crypto.createHash('sha256').update(bodySection, 'utf8').digest('hex');
  const sha512Actual = crypto.createHash('sha512').update(bodySection, 'utf8').digest('hex');
  assert.equal(sha512Actual.length, 128);
  assert.equal(legacySha256.length, 64);

  const legacyLedger = ledger.replace(
    /integrity_sha512: [0-9a-f]{128}/,
    `integrity_sha256: ${legacySha256}`
  );
  const parsedLegacy = parsePlainTextVaultLlmLedger(legacyLedger, { enforceChecksum: true });
  assert.equal(parsedLegacy.success, true);
  assert.equal(parsedLegacy.checksumVerified, true);
});

test('Pass 79 (Spec Pass 75): Internal CBOM v2 completeness, algorithm agility slots & static compliance gate across TS, Kotlin & Windows Launcher', () => {
  // 1. CBOM Frontier v2 manifest completeness
  assert.equal(CRYPTO_ALGORITHM_INVENTORY.schemaVersion, 'QVAULT_CBOM_CNSA_2_0_FRONTIER_V2');
  assert.equal(CRYPTO_ALGORITHM_INVENTORY.symmetricCipher.primitive, 'AES-256-GCM-CTX');
  assert.equal(CRYPTO_ALGORITHM_INVENTORY.keyEstablishment.primitive, 'ECDH-P384+ML-KEM-1024');
  assert.equal(CRYPTO_ALGORITHM_INVENTORY.digitalSignature.primitive, 'ML-DSA-87');
  assert.equal(CRYPTO_ALGORITHM_INVENTORY.generalHash.primitive, 'SHA-512');
  assert.equal(CRYPTO_ALGORITHM_INVENTORY.passwordKdf.primitive, 'Argon2id');
  assert.equal(CRYPTO_ALGORITHM_INVENTORY.keyExpansion.primitive, 'HKDF-SHA-512');
  assert.equal(CRYPTO_ALGORITHM_INVENTORY.antiRollback.status, 'CNSA_2_0_APPROVED');

  // Algorithm-agile suite registry includes active Frontier v4 + reserved SLH-DSA / HQC slots
  const suites = Object.keys(ALGORITHM_AGILE_SUITE_REGISTRY);
  assert.ok(suites.includes(FRONTIER_SUITE_ID));
  assert.ok(suites.some((s) => s.includes('SLH-DSA')));
  assert.ok(suites.some((s) => s.includes('HQC')));

  // 2. Static compliance scan across production crypto files
  const cryptoPaths = [
    'src/utils/quantumCrypto.ts',
    'src/utils/biometricQuickUnlock.ts',
    'src/utils/ephemeralModalDraftVault.ts',
    'src/utils/collapseStateStore.ts',
    'android/app/src/main/java/com/rescriptinghouse/apothecary/crypto/NativeQuantumCrypto.kt',
  ];
  const bannedPatterns = [
    /\bml_kem512\b/i,
    /\bml_kem768\b/i,
    /\bml_dsa44\b/i,
    /\bml_dsa65\b/i,
    /\bMLKEMParameters\.ml_kem_512\b/,
    /\bMLKEMParameters\.ml_kem_768\b/,
    /\bMLDSAParameters\.ml_dsa_44\b/,
    /\bMLDSAParameters\.ml_dsa_65\b/,
    /createHash\(['"](md5|sha1)['"]\)/i,
    /MessageDigest\.getInstance\(['"](MD5|SHA-1|SHA1)['"]\)/i,
    /\bAES-128\b/i,
    /\bsecp256r1\b|\bp256\b/i,
    /\brc4\b|\b3des\b/i,
  ];

  for (const relPath of cryptoPaths) {
    const src = fs.readFileSync(path.join(process.cwd(), relPath), 'utf-8');
    for (const pattern of bannedPatterns) {
      // Allow negative rejection regex definitions themselves, ban any actual import/call/constant usage
      const stripped = src.replace(/DISALLOWED_PQC_DOWNGRADE_(?:PATTERN|REGEX)\s*=[\s\S]*?;/g, '');
      assert.equal(
        pattern.test(stripped),
        false,
        `Static CBOM gate violation: banned/downgraded primitive ${pattern} found in ${relPath}`
      );
    }
  }

  // 3. Ensure SettingsView and LocalVaultFileModal do NOT expose any CBOM / decorative security badges
  const settingsSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/SettingsView.tsx'), 'utf-8');
  const modalSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/LocalVaultFileModal.tsx'), 'utf-8');
  assert.equal(settingsSrc.includes('CRYPTO_ALGORITHM_INVENTORY'), false);
  assert.equal(modalSrc.includes('CRYPTO_ALGORITHM_INVENTORY'), false);
  assert.equal(settingsSrc.includes('CBOM'), false);
});

test('Pass 79 (Spec Pass 75): Permanent zero-LAN / Local Peer Sync removal & streamlined collapsible File Management UI guardrails', () => {
  const productionFilesToCheck = [
    'src/utils/fileSync.ts',
    'src/components/SettingsView.tsx',
    'src/components/LocalVaultFileModal.tsx',
    'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt',
  ];
  const forbiddenLanTokens = [
    'Local Peer Sync',
    'LOCAL PEER SYNC',
    'armLocalPeerSyncPairingWindow',
    'reconcileEncryptedPeerEnvelope',
    'computeVaultVectorClockSummary',
    'showLocalPeerSyncModal',
    'local-peer-sync-modal',
  ];
  for (const relPath of productionFilesToCheck) {
    const src = fs.readFileSync(path.join(process.cwd(), relPath), 'utf-8');
    for (const token of forbiddenLanTokens) {
      assert.equal(
        src.includes(token),
        false,
        `Zero-LAN gate violation: "${token}" must not exist in ${relPath}`
      );
    }
  }

  const modalSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/LocalVaultFileModal.tsx'), 'utf-8');
  const settingsSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/SettingsView.tsx'), 'utf-8');
  const cssSrc = fs.readFileSync(path.join(process.cwd(), 'src/index.css'), 'utf-8');

  assert.equal(modalSrc.includes('Inspect Ciphertext'), false, 'Inspect Ciphertext button must be removed');
  assert.ok(modalSrc.includes('testId="local-modal-section-import-restore"'));
  assert.ok(modalSrc.includes('testId="local-modal-section-export-handoff"'));
  assert.ok(modalSrc.includes('testId="local-modal-section-rolling-snapshots"'));

  assert.ok(settingsSrc.includes('testId="settings-files-section-import-restore"'));
  assert.ok(settingsSrc.includes('testId="settings-files-section-export-handoff"'));
  assert.ok(settingsSrc.includes('testId="settings-files-section-batch-merger"'));
  assert.ok(settingsSrc.includes('testId="settings-files-section-rolling-snapshots"'));
  assert.ok(settingsSrc.includes('testId="settings-files-section-maintenance"'));

  // Optical & GPU guardrails preserved
  const willChangeMatches = cssSrc.match(/will-change:/g) || [];
  assert.equal(willChangeMatches.length, 4, `Expected exactly 4 will-change declarations in index.css, got ${willChangeMatches.length}`);
  assert.equal(cssSrc.includes('inset 0 1px 0'), false, 'Zero inset 0 1px 0 bevels permitted in index.css');
});

test('Pass 87: Deterministic offline ML-DSA-87 release manifest verification & pinned public key hash', async () => {
  const manifestPath = path.join(process.cwd(), 'public/release-manifest.cnsa2.json');
  if (!fs.existsSync(manifestPath)) {
    return;
  }
  const {
    buildReleaseManifestTranscript,
    verifyReleaseManifest,
    PINNED_RELEASE_MLDSA87_PUBLIC_KEY_SHA512,
  } = await import('../../scripts/sign_release_manifest.mjs');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
  assert.equal(manifest.signatureAlgorithm, 'ML-DSA-87');
  assert.equal(manifest.hashAlgorithm, 'SHA-512');
  assert.notEqual(
    manifest.signerKeyOrigin,
    'ephemeral-build-csprng',
    'Release manifest must never use ephemeral-build-csprng'
  );
  assert.equal(
    manifest.signerPublicKeySha512,
    PINNED_RELEASE_MLDSA87_PUBLIC_KEY_SHA512,
    'Release manifest public key SHA-512 must match pinned offline release key'
  );
  const res = verifyReleaseManifest(manifest);
  assert.equal(res.verified, true);

  // Tampered/ephemeral signerKeyOrigin MUST be rejected fail-closed
  assert.throws(
    () => verifyReleaseManifest({ ...manifest, signerKeyOrigin: 'ephemeral-build-csprng' }),
    /ephemeral|untrusted/i
  );

  // Re-signing manifest with a rogue ML-DSA-87 keypair MUST be rejected by pinned key check
  const rogue = ml_dsa87.keygen(randomBytes(32));
  const roguePubSha512 = crypto.createHash('sha512').update(rogue.publicKey).digest('hex');
  const rogueUnsigned = {
    ...manifest,
    signerKeyOrigin: 'offline-release-keystore-derived',
    signerPublicKeySha512: roguePubSha512,
    publicKeyBase64: Buffer.from(rogue.publicKey).toString('base64'),
  };
  const rogueSig = ml_dsa87.sign(buildReleaseManifestTranscript(rogueUnsigned), rogue.secretKey);
  assert.throws(
    () =>
      verifyReleaseManifest({
        ...rogueUnsigned,
        signatureBase64: Buffer.from(rogueSig).toString('base64'),
      }),
    /pinned|fingerprint mismatch/i
  );
});

test('Pass 87: Vault-bound ML-DSA-87 signer pinning rejects unexpected signer substitution fail-closed across Web & Android', async () => {
  clearAntiRollbackAnchorsForTesting();
  const pw = 'Pass87-Signer-Pinning-Secret!2026';
  const vaultIdHash = computeVaultIdHash('QVault_Pass87_SignerPin.json');
  const baseState = getDefaultInitialState();

  // Save rev #1 and rev #2 with same vault password & identity -> identical pinned ML-DSA-87 public key
  const envRev1 = await encryptVaultState(baseState, {
    password: pw,
    argon2ParamsOverride: { memoryKiB: 32768, timeCost: 3, parallelism: 2 },
    vaultIdHash,
    monotonicRevision: 1,
  });
  const envRev2 = await encryptVaultState(baseState, {
    password: pw,
    argon2ParamsOverride: { memoryKiB: 32768, timeCost: 3, parallelism: 2 },
    vaultIdHash,
    monotonicRevision: 2,
  });
  assert.equal(
    envRev1.signerPublicKey,
    envRev2.signerPublicKey,
    'Vault-bound ML-DSA-87 signer public key must remain deterministic across saves for the same vault secret'
  );
  const anchor = getAntiRollbackAnchor(vaultIdHash);
  assert.ok(anchor, 'Anti-rollback anchor must be recorded');
  assert.equal(
    anchor.signerPublicKeySha512,
    computeSignerPublicKeySha512(envRev2.signerPublicKey!),
    'Anti-rollback anchor must persist pinned ML-DSA-87 public key SHA-512 fingerprint'
  );

  // Attacker crafts a valid, self-signed v4 envelope at a HIGHER revision (#99) with a forged ML-DSA-87 keypair
  const rogueSigner = ml_dsa87.keygen(randomBytes(32));
  const roguePubHex = crypto.createHash('sha512').update(rogueSigner.publicKey).digest('hex');
  const forgedRev = 99;
  const forgedAad = `v4|${envRev2.suiteId}|${envRev2.aeadAlgorithm}|${envRev2.kemAlgorithm}|${envRev2.signatureAlgorithm}|${envRev2.kdfAlgorithm}|${envRev2.format}|${envRev2.securityMode}|${vaultIdHash}|${forgedRev}|${envRev2.createdAt}|${roguePubHex}`;
  const forgedUnsigned: QuantumEncryptedEnvelope = {
    ...envRev2,
    monotonicRevision: forgedRev,
    aad: forgedAad,
    signerPublicKey: bytesToBase64(rogueSigner.publicKey),
  };
  const forgedSig = ml_dsa87.sign(buildV4EnvelopeSigningTranscript(forgedUnsigned), rogueSigner.secretKey);
  const forgedEnvelope: QuantumEncryptedEnvelope = {
    ...forgedUnsigned,
    envelopeSignature: bytesToBase64(forgedSig),
  };

  // Even though signature is internally valid and rev #99 > #2, anti-rollback key pin MUST fail closed!
  assert.doesNotThrow(() => assertAndVerifyEnvelopeSecurityPosture(forgedEnvelope));
  assert.throws(
    () => verifyEnvelopeAgainstAntiRollbackAnchor(forgedEnvelope),
    (err: unknown) => isVaultSignerKeyMismatchError(err),
    'Tampered ML-DSA-87 signer key mismatching anchor ledger MUST throw VaultSignerKeyMismatchError'
  );
  // Even with allowRollbackOverride: true, unexpected signer substitution MUST still fail closed!
  await assert.rejects(
    async () =>
      decryptVaultEnvelope(forgedEnvelope, {
        password: pw,
        allowRollbackOverride: true,
      }),
    (err: unknown) => isVaultSignerKeyMismatchError(err),
    'allowRollbackOverride must never bypass ML-DSA-87 signer key pinning'
  );

  // Verify Argon2id override floor clamps strictly to >= 32768 KiB, t>=3, p>=2
  const clamped = resolveDefaultArgon2idParams({
    argon2ParamsOverride: { memoryKiB: 1024, timeCost: 1, parallelism: 1 },
  });
  assert.ok(clamped.memoryKiB >= ARGON2ID_MIN_MEMORY_KIB);
  assert.ok(clamped.timeCost >= ARGON2ID_MIN_TIME_COST);
  assert.ok(clamped.parallelism >= ARGON2ID_MIN_PARALLELISM);

  clearAntiRollbackAnchorsForTesting();
});

test('Pass 87: Android Kotlin Argon2id floor, PQC key scrubbing, offline purge & Envelope v4 metadata parity', () => {
  const root = process.cwd();
  const nativeCryptoKt = fs.readFileSync(
    path.join(root, 'android/app/src/main/java/com/rescriptinghouse/apothecary/crypto/NativeQuantumCrypto.kt'),
    'utf-8'
  );
  const safRepoKt = fs.readFileSync(
    path.join(root, 'android/app/src/main/java/com/rescriptinghouse/apothecary/storage/SafVaultRepository.kt'),
    'utf-8'
  );
  const mainActivityKt = fs.readFileSync(
    path.join(root, 'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'),
    'utf-8'
  );
  const buildGradle = fs.readFileSync(path.join(root, 'android/app/build.gradle'), 'utf-8');
  const buildApkSh = fs.readFileSync(path.join(root, 'scripts/build_android_apk.sh'), 'utf-8');
  const pkgJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf-8'));
  const metaJson = JSON.parse(fs.readFileSync(path.join(root, 'metadata.json'), 'utf-8'));
  const envExample = fs.readFileSync(path.join(root, '.env.example'), 'utf-8');

  // 1. Strict Android Argon2id v4 floor (32768 KiB / t>=3 / p>=2) & zero legacy 4096 floor
  assert.ok(nativeCryptoKt.includes('const val ARGON2ID_MIN_MEMORY_KIB = 32768'));
  assert.ok(nativeCryptoKt.includes('const val ARGON2ID_MIN_TIME_COST = 3'));
  assert.ok(nativeCryptoKt.includes('const val ARGON2ID_MIN_PARALLELISM = 2'));
  assert.equal(nativeCryptoKt.includes('memoryKiB < 4096'), false, 'Legacy 4096 KiB Android floor must be removed');
  assert.ok(nativeCryptoKt.includes('a2.memoryKiB < ARGON2ID_MIN_MEMORY_KIB'));

  // 2. Android ML-DSA-87 signer pinning & PQC private key scrubbing
  assert.ok(nativeCryptoKt.includes('class VaultSignerKeyMismatchException'));
  assert.ok(nativeCryptoKt.includes('fun computeSignerPublicKeySha512'));
  assert.ok(nativeCryptoKt.includes('private fun scrubPqcPrivateKeyParameters'));
  assert.ok(nativeCryptoKt.includes('scrubPqcPrivateKeyParameters(privKey)'));
  assert.ok(nativeCryptoKt.includes('scrubPqcPrivateKeyParameters(dsaPriv)'));
  assert.ok(safRepoKt.includes('signerPublicKeySha512'));
  assert.ok(safRepoKt.includes('VaultSignerKeyMismatchException'));

  // 3. Offline isolation purge: zero Firebase configs, zero @google/genai, zero dotenv, zero Gemini capability
  assert.equal(fs.existsSync(path.join(root, 'firebase-applet-config.json')), false);
  assert.equal(fs.existsSync(path.join(root, 'firebase-blueprint.json')), false);
  assert.equal(fs.existsSync(path.join(root, 'firestore.rules')), false);
  assert.equal('@google/genai' in (pkgJson.dependencies || {}), false);
  assert.equal('dotenv' in (pkgJson.dependencies || {}), false);
  assert.equal(
    (metaJson.majorCapabilities || []).includes('MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API'),
    false
  );
  assert.equal(envExample.includes('GEMINI_API_KEY'), false);

  // 4. Stale pre-v4 PBKDF2 / SHA3-512 metadata strings updated to Envelope v4
  assert.equal(buildApkSh.includes('PBKDF2-HMAC-SHA512'), false);
  assert.ok(buildApkSh.includes('Argon2id (RFC 9106) + ECDH-P384 + ML-KEM-1024'));
  assert.equal(mainActivityKt.includes('PBKDF2-SHA512 (600K) • ML-KEM-1024'), false);
  assert.ok(mainActivityKt.includes('Argon2id • ECDH-P384 + ML-KEM-1024 • ML-DSA-87'));
  assert.equal(buildGradle.includes('SHA3-512 + SHAKE256 + PBKDF2-HMAC-SHA512'), false);
  assert.ok(buildGradle.includes('Argon2id + ECDH-P384 + ML-KEM-1024 + ML-DSA-87 + CTX AES-256-GCM'));
});
