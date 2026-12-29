import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { ml_dsa87 } from '@noble/post-quantum/ml-dsa.js';

const MANIFEST_SCHEMA = 'QVAULT_CNSA2_RELEASE_MANIFEST_V1';
const SIGNATURE_ALGORITHM = 'ML-DSA-87';
const HASH_ALGORITHM = 'SHA-512';
const ML_DSA_87_PUBLIC_KEY_BYTES = 2592;
const ML_DSA_87_SIGNATURE_BYTES = 4627;

/**
 * Pinned FIPS 180-4 SHA-512 fingerprint of the deterministic offline QVault release
 * ML-DSA-87 public key (derived offline from the release keystore via HKDF-SHA-512).
 * Only the public key fingerprint hash is stored here — never private key material.
 */
export const PINNED_RELEASE_MLDSA87_PUBLIC_KEY_SHA512 =
  'c82b4f1828d3f972e6f280306e3a64811367acfcfde5fc1704f335c8eee08e57b3519bb1f4d8c4a2b4555ba48dd488efa393923c375f25f5ca641836c46161bf';

export const ALLOWED_RELEASE_SIGNER_KEY_ORIGINS = Object.freeze([
  'offline-release-keystore-derived',
  'env-configured-seed',
]);

function scrubBuffer(buf) {
  if (!buf || buf.length === 0) return;
  try {
    crypto.randomFillSync(buf);
  } catch {
    buf.fill(0xa5);
  }
  buf.fill(0);
}

export function computeReleasePublicKeySha512(publicKeyBytes) {
  return crypto.createHash('sha512').update(Buffer.from(publicKeyBytes)).digest('hex');
}

function constantTimeHexEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const aBuf = Buffer.from(a.toLowerCase(), 'utf8');
  const bBuf = Buffer.from(b.toLowerCase(), 'utf8');
  if (aBuf.length !== bBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, bBuf);
}

/**
 * Builds the canonical signing transcript for the CNSA 2.0 release manifest.
 * Any consumer can independently reconstruct this transcript from the JSON manifest
 * and verify the FIPS 204 ML-DSA-87 signature and pinned public key fingerprint offline.
 */
export function buildReleaseManifestTranscript(payload) {
  const canonicalArtifacts = payload.artifacts
    .slice()
    .sort((a, b) => a.artifactId.localeCompare(b.artifactId))
    .map((a) =>
      [
        a.artifactId,
        a.filename,
        a.platform,
        String(a.byteSize),
        a.sha512,
      ].join(':')
    )
    .join('\n');

  const transcript = [
    MANIFEST_SCHEMA,
    payload.releaseVersion,
    payload.buildNumber,
    payload.complianceProfile,
    payload.signatureAlgorithm,
    payload.hashAlgorithm,
    payload.generatedAt,
    payload.signerKeyOrigin,
    payload.signerPublicKeySha512 || '',
    canonicalArtifacts,
  ].join('\n');

  return new TextEncoder().encode(transcript);
}

/**
 * Offline verifier for CNSA 2.0 release manifests.
 * Enforces deterministic non-ephemeral signer origin, pinned ML-DSA-87 public key
 * SHA-512 fingerprint matching, and full FIPS 204 ML-DSA-87 signature verification.
 */
export function verifyReleaseManifest(
  manifest,
  options = {}
) {
  const expectedPinnedSha512 = (
    options.expectedPublicKeySha512 ||
    process.env.QVAULT_RELEASE_MLDSA87_PINNED_PUBKEY_SHA512 ||
    PINNED_RELEASE_MLDSA87_PUBLIC_KEY_SHA512
  )
    .trim()
    .toLowerCase();

  if (!manifest || typeof manifest !== 'object') {
    throw new Error('[CNSA 2.0 Release Manifest] Invalid manifest payload.');
  }
  if (manifest.schema !== MANIFEST_SCHEMA) {
    throw new Error(`[CNSA 2.0 Release Manifest] Unsupported schema: ${manifest.schema}`);
  }
  if (manifest.signatureAlgorithm !== SIGNATURE_ALGORITHM) {
    throw new Error(
      `[CNSA 2.0 Release Manifest] Expected signatureAlgorithm="${SIGNATURE_ALGORITHM}", got "${manifest.signatureAlgorithm}".`
    );
  }
  if (manifest.hashAlgorithm !== HASH_ALGORITHM) {
    throw new Error(
      `[CNSA 2.0 Release Manifest] Expected hashAlgorithm="${HASH_ALGORITHM}", got "${manifest.hashAlgorithm}".`
    );
  }
  if (!ALLOWED_RELEASE_SIGNER_KEY_ORIGINS.includes(manifest.signerKeyOrigin)) {
    throw new Error(
      `[CNSA 2.0 Release Manifest] Untrusted or ephemeral signerKeyOrigin="${manifest.signerKeyOrigin}" rejected.`
    );
  }
  if (
    typeof manifest.signerPublicKeySha512 !== 'string' ||
    !/^[0-9a-f]{128}$/i.test(manifest.signerPublicKeySha512)
  ) {
    throw new Error(
      '[CNSA 2.0 Release Manifest] Missing valid 512-bit signerPublicKeySha512 fingerprint.'
    );
  }

  const pubKey = new Uint8Array(Buffer.from(manifest.publicKeyBase64 || '', 'base64'));
  const sig = new Uint8Array(Buffer.from(manifest.signatureBase64 || '', 'base64'));
  if (pubKey.length !== ML_DSA_87_PUBLIC_KEY_BYTES) {
    throw new Error(
      `[CNSA 2.0 Release Manifest] ML-DSA-87 public key length mismatch: ${pubKey.length} (expected ${ML_DSA_87_PUBLIC_KEY_BYTES}).`
    );
  }
  if (sig.length !== ML_DSA_87_SIGNATURE_BYTES) {
    throw new Error(
      `[CNSA 2.0 Release Manifest] ML-DSA-87 signature length mismatch: ${sig.length} (expected ${ML_DSA_87_SIGNATURE_BYTES}).`
    );
  }

  const observedPubKeySha512 = computeReleasePublicKeySha512(pubKey);
  if (!constantTimeHexEqual(observedPubKeySha512, manifest.signerPublicKeySha512)) {
    throw new Error(
      '[CNSA 2.0 Release Manifest] Public key SHA-512 fingerprint does not match manifest signerPublicKeySha512.'
    );
  }
  if (!constantTimeHexEqual(observedPubKeySha512, expectedPinnedSha512)) {
    throw new Error(
      `[CNSA 2.0 Release Manifest] Public key fingerprint mismatch against pinned offline release key (expected ${expectedPinnedSha512.slice(0, 16)}..., got ${observedPubKeySha512.slice(0, 16)}...).`
    );
  }

  const transcript = buildReleaseManifestTranscript(manifest);
  const sigValid = ml_dsa87.verify(sig, transcript, pubKey);
  if (!sigValid) {
    throw new Error('[CNSA 2.0 Release Manifest] ML-DSA-87 signature verification FAILED.');
  }
  return {
    verified: true,
    signerPublicKeySha512: observedPubKeySha512,
    signerKeyOrigin: manifest.signerKeyOrigin,
  };
}

function sha512File(absPath) {
  const bytes = fs.readFileSync(absPath);
  const sha512 = crypto.createHash('sha512').update(bytes).digest('hex');
  return { byteSize: bytes.length, sha512 };
}

function resolveKeystorePassword(rootDir) {
  const envPass = (process.env.KEYSTORE_PASSWORD || '').trim();
  if (envPass) return envPass;
  const propsPath = path.join(rootDir, 'keystore.properties');
  if (fs.existsSync(propsPath)) {
    const lines = fs.readFileSync(propsPath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      if (line.trim().startsWith('storePassword=')) {
        const val = line.trim().slice('storePassword='.length).trim();
        if (val) return val;
      }
    }
  }
  return 'rescripting';
}

function resolveSigningSeed(rootDir) {
  const envHex = (process.env.QVAULT_RELEASE_MLDSA87_SEED_HEX || '').trim();
  if (envHex) {
    if (!/^[0-9a-fA-F]{64}$/.test(envHex)) {
      throw new Error(
        'QVAULT_RELEASE_MLDSA87_SEED_HEX must be a 64-character hex string (32 bytes).'
      );
    }
    return {
      seed: new Uint8Array(Buffer.from(envHex, 'hex')),
      origin: 'env-configured-seed',
    };
  }

  const keystorePath = path.join(rootDir, 'keystore', 'rescripting-release.jks');
  if (!fs.existsSync(keystorePath)) {
    throw new Error(
      '[CNSA 2.0 Release Manifest] Offline release keystore missing and QVAULT_RELEASE_MLDSA87_SEED_HEX is unset (ephemeral signing prohibited).'
    );
  }

  const ksPass = resolveKeystorePassword(rootDir);
  let keyPem = null;
  let pkcs8Der = null;
  try {
    keyPem = execFileSync(
      'openssl',
      ['pkcs12', '-in', keystorePath, '-passin', `pass:${ksPass}`, '-nocerts', '-nodes'],
      { stdio: ['ignore', 'pipe', 'ignore'] }
    );
    pkcs8Der = crypto.createPrivateKey(keyPem).export({ type: 'pkcs8', format: 'der' });
    const derived = crypto.hkdfSync(
      'sha512',
      pkcs8Der,
      Buffer.from('QVAULT_RELEASE_MLDSA87_SALT_V1', 'utf8'),
      Buffer.from('QVAULT_RELEASE_MLDSA87_SEED_V1', 'utf8'),
      32
    );
    return {
      seed: new Uint8Array(derived),
      origin: 'offline-release-keystore-derived',
    };
  } finally {
    scrubBuffer(keyPem);
    scrubBuffer(pkcs8Der);
  }
}

function main() {
  const rootDir = process.cwd();
  const artifactSpecs = [
    {
      artifactId: 'windows-desktop-exe',
      filename: 'RescriptingHouse_Vault.exe',
      platform: 'Windows x64 Desktop PE32+',
      absPath: path.join(rootDir, 'public', 'RescriptingHouse_Vault.exe'),
      required: true,
    },
    {
      artifactId: 'android-native-apk',
      filename: 'rescripting-house.apk',
      platform: 'Android APK (v3.0.0 Build 300)',
      absPath: path.join(rootDir, 'public', 'rescripting-house.apk'),
      required: true,
    },
    {
      artifactId: 'web-preview-entry',
      filename: 'index.html',
      platform: 'Web Preview SPA Bundle',
      absPath: path.join(rootDir, 'dist', 'index.html'),
      required: false,
    },
  ];

  const artifacts = [];
  for (const spec of artifactSpecs) {
    if (!fs.existsSync(spec.absPath)) {
      if (spec.required) {
        throw new Error(
          `[CNSA 2.0 Release Manifest] Missing required release artifact: ${spec.absPath}`
        );
      }
      continue;
    }
    const { byteSize, sha512 } = sha512File(spec.absPath);
    artifacts.push({
      artifactId: spec.artifactId,
      filename: spec.filename,
      platform: spec.platform,
      byteSize,
      sha512,
    });
  }

  const { seed, origin } = resolveSigningSeed(rootDir);
  let secretKey = null;

  try {
    const keypair = ml_dsa87.keygen(seed);
    secretKey = keypair.secretKey;
    const publicKey = keypair.publicKey;
    if (publicKey.length !== ML_DSA_87_PUBLIC_KEY_BYTES) {
      throw new Error(
        `Unexpected ML-DSA-87 public key size: ${publicKey.length} (expected ${ML_DSA_87_PUBLIC_KEY_BYTES})`
      );
    }
    const signerPublicKeySha512 = computeReleasePublicKeySha512(publicKey);

    const unsignedManifest = {
      schema: MANIFEST_SCHEMA,
      releaseVersion: '3.0.0',
      buildNumber: '300',
      complianceProfile:
        'NSA CNSA 2.0 + 2026 Frontier (SP 800-227 ECDH-P384 + FIPS 203 ML-KEM-1024 + FIPS 204 ML-DSA-87 + CTX FIPS 197 AES-256-GCM + RFC 9106 Argon2id + FIPS 180-4 SHA-512)',
      signatureAlgorithm: SIGNATURE_ALGORITHM,
      hashAlgorithm: HASH_ALGORITHM,
      generatedAt: new Date().toISOString(),
      signerKeyOrigin: origin,
      signerPublicKeySha512,
      artifacts,
    };

    const transcriptBytes = buildReleaseManifestTranscript(unsignedManifest);
    const signatureBytes = ml_dsa87.sign(transcriptBytes, secretKey);
    if (signatureBytes.length !== ML_DSA_87_SIGNATURE_BYTES) {
      throw new Error(
        `Unexpected ML-DSA-87 signature size: ${signatureBytes.length} (expected ${ML_DSA_87_SIGNATURE_BYTES})`
      );
    }

    const signedManifest = {
      ...unsignedManifest,
      publicKeyBytes: publicKey.length,
      signatureBytes: signatureBytes.length,
      publicKeyBase64: Buffer.from(publicKey).toString('base64'),
      signatureBase64: Buffer.from(signatureBytes).toString('base64'),
    };

    // Verify against pinned offline release key fingerprint (or explicit custom CI key when env-configured)
    verifyReleaseManifest(signedManifest, {
      expectedPublicKeySha512:
        origin === 'env-configured-seed' && !process.env.QVAULT_RELEASE_MLDSA87_PINNED_PUBKEY_SHA512
          ? signerPublicKeySha512
          : undefined,
    });

    const jsonText = JSON.stringify(signedManifest, null, 2) + '\n';
    const publicOut = path.join(rootDir, 'public', 'release-manifest.cnsa2.json');
    fs.writeFileSync(publicOut, jsonText, 'utf8');

    const distDir = path.join(rootDir, 'dist');
    if (fs.existsSync(distDir)) {
      fs.writeFileSync(path.join(distDir, 'release-manifest.cnsa2.json'), jsonText, 'utf8');
    }

    console.log(
      `[CNSA 2.0 Release Manifest] Signed & verified ${artifacts.length} artifacts with pinned ML-DSA-87 (${origin}, SHA-512: ${signerPublicKeySha512.slice(0, 16)}...): ${publicOut}`
    );
    for (const art of artifacts) {
      console.log(`  - ${art.filename} (${art.byteSize} bytes) SHA-512: ${art.sha512}`);
    }
  } finally {
    scrubBuffer(seed);
    scrubBuffer(secretKey);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main();
}
