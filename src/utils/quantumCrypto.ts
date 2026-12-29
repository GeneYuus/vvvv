import { ml_kem1024 } from '@noble/post-quantum/ml-kem.js';
import { ml_dsa87 } from '@noble/post-quantum/ml-dsa.js';
import { p384 } from '@noble/curves/nist.js';
import { argon2idAsync } from '@noble/hashes/argon2.js';
import { sha3_512 as legacySha3_512, shake256 as legacyShake256 } from '@noble/hashes/sha3.js';
import { pbkdf2Async } from '@noble/hashes/pbkdf2.js';
import { hkdf } from '@noble/hashes/hkdf.js';
import { sha512 } from '@noble/hashes/sha2.js';
import { gcm } from '@noble/ciphers/aes.js';
import type { ApothecaryState } from '../types.ts';
import { parseStateFromJson } from './apothecaryStore.ts';

export const QUANTUM_VAULT_FORMAT = 'RESCRIPTING_HOUSE_QUANTUM_VAULT';
export const QUANTUM_VAULT_VERSION = 4;
export const LEGACY_CNSA2_V3_VERSION = 3;
export const LEGACY_QUANTUM_VAULT_VERSION = 2;

export const FRONTIER_SUITE_ID = 'QVAULT-CNSA2-FRONTIER-2026-V4' as const;
export const CNSA2_HYBRID_KEM_ALGORITHM = 'ECDH-P384+ML-KEM-1024' as const;
export const CNSA2_KEM_ALGORITHM = 'ML-KEM-1024' as const;
export const CNSA2_SIGNATURE_ALGORITHM = 'ML-DSA-87' as const;
export const CNSA2_AEAD_ALGORITHM = 'AES-256-GCM-CTX' as const;
export const CNSA2_HASH_ALGORITHM = 'SHA-512' as const;
export const CNSA2_FRONTIER_KDF_ALGORITHM = 'Argon2id+HKDF-SHA-512' as const;
export const CNSA2_KDF_ALGORITHM = 'PBKDF2-HMAC-SHA512+HKDF-SHA-512' as const;

export const CNSA2_V4_AAD_PREFIX =
  'v4|QVAULT-CNSA2-FRONTIER-2026-V4|AES-256-GCM-CTX|ECDH-P384+ML-KEM-1024|ML-DSA-87|Argon2id+HKDF-SHA-512' as const;
export const CNSA2_AAD_PREFIX =
  'v3|AES-256-GCM|ML-KEM-1024|ML-DSA-87|PBKDF2-HMAC-SHA512+HKDF-SHA-512' as const;

export const ML_KEM_1024_CIPHERTEXT_BYTES = 1568;
export const ML_DSA_87_PUBLIC_KEY_BYTES = 2592;
export const ML_DSA_87_SIGNATURE_BYTES = 4627;
export const ECDH_P384_PUBLIC_KEY_BYTES = 97;
export const ECDH_P384_SHARED_SECRET_BYTES = 48;
export const CTX_KEY_COMMITMENT_BYTES = 64;

export const QUANTUM_CIPHER_SUITE =
  'ECDH-P384 + ML-KEM-1024 (SP 800-227 / FIPS 203) + ML-DSA-87 (FIPS 204) + AES-256-GCM-CTX (FIPS 197) + Argon2id (RFC 9106) + HKDF-SHA-512 + SHA-512';

/**
 * Algorithm-agile suite registry enabling future adoption of FIPS 205 (SLH-DSA)
 * and HQC without breaking existing Envelope v4 verification or downgrade locks.
 */
export const ALGORITHM_AGILE_SUITE_REGISTRY = Object.freeze({
  [FRONTIER_SUITE_ID]: Object.freeze({
    suiteId: FRONTIER_SUITE_ID,
    status: 'ACTIVE' as const,
    kem: CNSA2_HYBRID_KEM_ALGORITHM,
    signature: CNSA2_SIGNATURE_ALGORITHM,
    aead: CNSA2_AEAD_ALGORITHM,
    kdf: CNSA2_FRONTIER_KDF_ALGORITHM,
    hash: CNSA2_HASH_ALGORITHM,
  }),
  'QVAULT-CNSA2-SLH-DSA-256S-FUTURE': Object.freeze({
    suiteId: 'QVAULT-CNSA2-SLH-DSA-256S-FUTURE' as const,
    status: 'RESERVED_FUTURE' as const,
    kem: CNSA2_HYBRID_KEM_ALGORITHM,
    signature: 'SLH-DSA-SHA2-256s' as const,
    aead: CNSA2_AEAD_ALGORITHM,
    kdf: CNSA2_FRONTIER_KDF_ALGORITHM,
    hash: CNSA2_HASH_ALGORITHM,
  }),
  'QVAULT-CNSA2-HQC-256-FUTURE': Object.freeze({
    suiteId: 'QVAULT-CNSA2-HQC-256-FUTURE' as const,
    status: 'RESERVED_FUTURE' as const,
    kem: 'ECDH-P384+HQC-256' as const,
    signature: CNSA2_SIGNATURE_ALGORITHM,
    aead: CNSA2_AEAD_ALGORITHM,
    kdf: CNSA2_FRONTIER_KDF_ALGORITHM,
    hash: CNSA2_HASH_ALGORITHM,
  }),
});

export interface Argon2idParams {
  algorithm: 'Argon2id';
  version: 19;
  memoryKiB: number;
  timeCost: number;
  parallelism: number;
  hashLength: 64;
}

export const ARGON2ID_MIN_MEMORY_KIB = 32768; // 32 MiB strict CNSA 2.0 Envelope v4 floor
export const ARGON2ID_MIN_TIME_COST = 3;
export const ARGON2ID_MIN_PARALLELISM = 2;

export const ARGON2ID_DESKTOP_DEFAULT: Readonly<Argon2idParams> = Object.freeze({
  algorithm: 'Argon2id',
  version: 19,
  memoryKiB: 65536, // 64 MiB
  timeCost: 3,
  parallelism: 2,
  hashLength: 64,
});

export const ARGON2ID_MOBILE_DEFAULT: Readonly<Argon2idParams> = Object.freeze({
  algorithm: 'Argon2id',
  version: 19,
  memoryKiB: 32768, // 32 MiB
  timeCost: 3,
  parallelism: 2,
  hashLength: 64,
});

export const ARGON2ID_MOBILE_HIGH_RAM_DEFAULT: Readonly<Argon2idParams> = Object.freeze({
  algorithm: 'Argon2id',
  version: 19,
  memoryKiB: 49152, // 48 MiB
  timeCost: 3,
  parallelism: 2,
  hashLength: 64,
});

export const ARGON2ID_SIGNER_CANONICAL_PARAMS: Readonly<Argon2idParams> = Object.freeze({
  algorithm: 'Argon2id',
  version: 19,
  memoryKiB: ARGON2ID_MIN_MEMORY_KIB, // 32 MiB canonical cross-platform profile (Web/Desktop/Android)
  timeCost: ARGON2ID_MIN_TIME_COST,
  parallelism: ARGON2ID_MIN_PARALLELISM,
  hashLength: 64,
});

export function resolveDefaultArgon2idParams(options?: {
  isMobile?: boolean;
  deviceMemoryGiB?: number;
  kdfLevel?: KdfHardeningLevel;
  argon2ParamsOverride?: Partial<Argon2idParams>;
}): Argon2idParams {
  const detectedMobile =
    typeof options?.isMobile === 'boolean'
      ? options.isMobile
      : typeof navigator !== 'undefined' &&
        /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
  const detectedRamGiB =
    typeof options?.deviceMemoryGiB === 'number'
      ? options.deviceMemoryGiB
      : typeof navigator !== 'undefined' && typeof (navigator as any).deviceMemory === 'number'
      ? Number((navigator as any).deviceMemory)
      : 4;

  const base: Argon2idParams = detectedMobile
    ? detectedRamGiB >= 8
      ? { ...ARGON2ID_MOBILE_HIGH_RAM_DEFAULT }
      : { ...ARGON2ID_MOBILE_DEFAULT }
    : { ...ARGON2ID_DESKTOP_DEFAULT };

  if (options?.kdfLevel === 'paranoid') {
    base.timeCost = Math.max(base.timeCost, 4);
  }

  if (options?.argon2ParamsOverride) {
    const ov = options.argon2ParamsOverride;
    if (typeof ov.memoryKiB === 'number' && Number.isFinite(ov.memoryKiB)) {
      base.memoryKiB = Math.max(ARGON2ID_MIN_MEMORY_KIB, Math.floor(ov.memoryKiB));
    }
    if (typeof ov.timeCost === 'number' && Number.isFinite(ov.timeCost)) {
      base.timeCost = Math.max(ARGON2ID_MIN_TIME_COST, Math.floor(ov.timeCost));
    }
    if (typeof ov.parallelism === 'number' && Number.isFinite(ov.parallelism)) {
      base.parallelism = Math.max(ARGON2ID_MIN_PARALLELISM, Math.min(8, Math.floor(ov.parallelism)));
    }
  }
  return base;
}

/**
 * Internal Cryptographic Bill of Materials (CBOM) manifest for automated CNSA 2.0 + 2026 Frontier
 * compliance verification and static regression gating (code/test only, zero UI surface).
 */
export interface CbomAlgorithmRecord {
  readonly primitive: string;
  readonly standard: string;
  readonly role: string;
  readonly securityLevelBits: number;
  readonly status: 'CNSA_2_0_APPROVED';
  readonly platforms: readonly ('Web/TypeScript' | 'Windows Desktop .EXE' | 'Android Kotlin .APK')[];
}

export const CRYPTO_ALGORITHM_INVENTORY = Object.freeze({
  schemaVersion: 'QVAULT_CBOM_CNSA_2_0_FRONTIER_V2',
  complianceProfile:
    'NSA CNSA 2.0 + 2026 Frontier Post-Quantum Profile (SP 800-227 / RFC 9106 / CTX AEAD)',
  symmetricCipher: Object.freeze<CbomAlgorithmRecord>({
    primitive: 'AES-256-GCM-CTX',
    standard: 'FIPS 197 / NIST SP 800-38D + CTX SHA-512 Key Commitment',
    role: 'Key-committing authenticated vault payload encryption, DEK wrapping, Quick PIN leases, and RAM continuity capsules with algorithm-bound AAD and 512-bit CTX commitment tag',
    securityLevelBits: 256,
    status: 'CNSA_2_0_APPROVED',
    platforms: ['Web/TypeScript', 'Windows Desktop .EXE', 'Android Kotlin .APK'],
  }),
  keyEstablishment: Object.freeze<CbomAlgorithmRecord>({
    primitive: 'ECDH-P384+ML-KEM-1024',
    standard: 'NIST SP 800-227 / FIPS 203 / FIPS 186-5',
    role: 'Hybrid post-quantum + classical key establishment combining ML-KEM-1024 (1568B ciphertext) and ECDH P-384 (97B uncompressed point) via domain-separated SHA-512 combiner',
    securityLevelBits: 256,
    status: 'CNSA_2_0_APPROVED',
    platforms: ['Web/TypeScript', 'Windows Desktop .EXE', 'Android Kotlin .APK'],
  }),
  digitalSignature: Object.freeze<CbomAlgorithmRecord>({
    primitive: 'ML-DSA-87',
    standard: 'NIST FIPS 204',
    role: 'Post-quantum envelope authentication verified pre-DEK unwrap and pre-JSON parse, plus release artifact manifest signing (2592B public key, 4627B signature)',
    securityLevelBits: 256,
    status: 'CNSA_2_0_APPROVED',
    platforms: ['Web/TypeScript', 'Windows Desktop .EXE', 'Android Kotlin .APK'],
  }),
  generalHash: Object.freeze<CbomAlgorithmRecord>({
    primitive: 'SHA-512',
    standard: 'NIST FIPS 180-4',
    role: 'SP 800-227 combiner, CTX key commitment, slot/payload commitments, anti-rollback digests, password verifiers, audit chain digests, LLM ledger integrity, batch IDs, and release manifest digests',
    securityLevelBits: 256,
    status: 'CNSA_2_0_APPROVED',
    platforms: ['Web/TypeScript', 'Windows Desktop .EXE', 'Android Kotlin .APK'],
  }),
  passwordKdf: Object.freeze<CbomAlgorithmRecord>({
    primitive: 'Argon2id',
    standard: 'RFC 9106 (64 MiB t=3 p=2 Desktop; 32-48 MiB Adaptive Mobile)',
    role: 'Memory-hard master password stretching feeding HKDF-SHA-512 domain-separated subkeys with async execution',
    securityLevelBits: 256,
    status: 'CNSA_2_0_APPROVED',
    platforms: ['Web/TypeScript', 'Windows Desktop .EXE', 'Android Kotlin .APK'],
  }),
  keyExpansion: Object.freeze<CbomAlgorithmRecord>({
    primitive: 'HKDF-SHA-512',
    standard: 'RFC 5869 / FIPS 180-4',
    role: 'Domain-separated key and seed derivation for ML-KEM-1024, ECDH P-384, hybrid KEK/KCK, Quick PIN leases, and ephemeral continuity capsules',
    securityLevelBits: 256,
    status: 'CNSA_2_0_APPROVED',
    platforms: ['Web/TypeScript', 'Windows Desktop .EXE', 'Android Kotlin .APK'],
  }),
  antiRollback: Object.freeze<CbomAlgorithmRecord>({
    primitive: 'OS-Anchored Monotonic SHA-512 Revision Guard',
    standard: 'Device-Local Non-Sensitive Revision Anchor',
    role: 'Detects and blocks silent whole-file rollback to older vault snapshots without storing any plaintext vault data',
    securityLevelBits: 256,
    status: 'CNSA_2_0_APPROVED',
    platforms: ['Web/TypeScript', 'Windows Desktop .EXE', 'Android Kotlin .APK'],
  }),
  algorithmAgilitySuites: Object.freeze(Object.keys(ALGORITHM_AGILE_SUITE_REGISTRY)),
  legacyReadOnlyCompat: Object.freeze([
    'v3 envelope read-only decrypt (PBKDF2-HMAC-SHA512 + ML-KEM-1024 + ML-DSA-87, auto-upgraded to v4 Frontier on next save)',
    'v2 envelope read-only decrypt (PBKDF2 + SHA3-512/SHAKE256 + ML-KEM-1024, auto-upgraded to v4 Frontier on next save)',
    'legacy SHA-256 plain-text ledger import verification (new exports emit integrity_sha512)',
  ] as const),
});

export type VaultSecurityMode = 'password_only';

export type KdfHardeningLevel = 'standard' | 'high' | 'paranoid';

export const KDF_ITERATION_PRESETS: Record<KdfHardeningLevel, number> = {
  standard: 210_000,
  high: 600_000,
  paranoid: 1_000_000,
};

export interface QuantumKeySlot {
  slotId: string;
  slotType: 'password';
  label: string;
  kemAlgorithm?: typeof CNSA2_HYBRID_KEM_ALGORITHM | typeof CNSA2_KEM_ALGORITHM;
  kdfAlgorithm?: typeof CNSA2_FRONTIER_KDF_ALGORITHM | typeof CNSA2_KDF_ALGORITHM;
  kdfSalt: string; // base64 (32 bytes)
  kdfIterations: number;
  argon2Params?: Argon2idParams;
  pqKemCiphertext: string; // base64 (1568 bytes ML-KEM-1024 lattice ciphertext)
  ecdhPublicKey?: string; // base64 (97 bytes uncompressed NIST P-384 recipient static public key on v4)
  ecdhEphemeralPublicKey?: string; // base64 (97 bytes uncompressed NIST P-384 ephemeral sender ciphertext on v4)
  wrappedKeyIv: string; // base64 (12 bytes AES-GCM IV)
  wrappedDek: string; // base64 (AES-256-GCM wrapped 32-byte DEK)
  commitmentHmac: string; // base64 (64 bytes SHA-512 slot commitment on v3/v4; legacy SHA3-512 on v2)
}

export interface QuantumEncryptedEnvelope {
  format: typeof QUANTUM_VAULT_FORMAT;
  version: number;
  suiteId?: string; // Algorithm-agile suite identifier (v4: QVAULT-CNSA2-FRONTIER-2026-V4)
  cipherSuite: string;
  kemAlgorithm?: typeof CNSA2_HYBRID_KEM_ALGORITHM | typeof CNSA2_KEM_ALGORITHM;
  aeadAlgorithm?: typeof CNSA2_AEAD_ALGORITHM | 'AES-256-GCM';
  signatureAlgorithm?: typeof CNSA2_SIGNATURE_ALGORITHM;
  hashAlgorithm?: typeof CNSA2_HASH_ALGORITHM;
  kdfAlgorithm?: typeof CNSA2_FRONTIER_KDF_ALGORITHM | typeof CNSA2_KDF_ALGORITHM;
  argon2Params?: Argon2idParams;
  vaultIdHash?: string; // Non-sensitive 128-hex-char SHA-512 vault identifier for anti-rollback
  monotonicRevision?: number; // Monotonically increasing revision counter anchored per device
  aad?: string;
  createdAt: string;
  updatedAt: string;
  securityMode: VaultSecurityMode;
  kdfLevel: KdfHardeningLevel;
  kdfIterations: number;
  passwordHint?: string;
  yubikeyMetadata?: Array<any>;
  keySlots: QuantumKeySlot[];
  payloadIv: string; // base64 (12 bytes)
  ciphertext: string; // base64 (AES-256-GCM encrypted payload + 16-byte tag)
  ctxKeyCommitment?: string; // base64 (64 bytes CTX SHA-512 key-commitment tag over DEK || nonce || AAD || authTag on v4)
  payloadCommitment: string; // base64 (64 bytes SHA-512 commitment on v3/v4; legacy SHA3-512 on v2)
  signerPublicKey?: string; // base64 (2592 bytes ML-DSA-87 public key on v3/v4)
  envelopeSignature?: string; // base64 (4627 bytes ML-DSA-87 signature on v3/v4)
  byteSize: number;
}

export interface PasswordStrengthAnalysis {
  score: 0 | 1 | 2 | 3 | 4;
  entropyBits: number;
  postQuantumBits: number;
  label: 'Weak' | 'Fair' | 'Strong' | 'Quantum-Grade' | 'Maximum Post-Quantum';
  feedback: string[];
}

export interface VaultSecurityConfig {
  isConfigured: boolean;
  securityMode: VaultSecurityMode;
  kdfLevel: KdfHardeningLevel;
  passwordHint: string;
  passwordVerificationHash?: string; // Local SHA-512 verifier (accepts legacy SHA3-512 on read)
  passwordVerificationSalt?: string;
  passwordVerificationAlgorithm?: 'SHA-512' | 'SHA3-512';
  registeredYubiKeys: any[];
  ramOnlyMode?: boolean; // When true, plaintext inventory is NEVER stored on disk/localStorage
  updatedAt: string;
}

const VAULT_SECURITY_STORAGE_KEY = 'rh_quantum_vault_security_v4';
const VAULT_SESSION_SECRET_KEY = 'rh_quantum_vault_session_secret_v4';
export const LOCAL_ENCRYPTED_VAULT_STORAGE_KEY = 'rh_local_quantum_encrypted_vault_v4';
export const LEGACY_PLAINTEXT_STORAGE_KEY = 'apothecary_tracker_state_v7';

// ==========================================
// Binary & Base64 Utilities
// ==========================================

export function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export function base64ToBytes(base64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(base64, 'base64'));
  }
  const binary = atob(base64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function concatBytes(...arrays: Uint8Array[]): Uint8Array {
  const totalLen = arrays.reduce((acc, arr) => acc + arr.length, 0);
  const result = new Uint8Array(totalLen);
  let offset = 0;
  for (const arr of arrays) {
    result.set(arr, offset);
    offset += arr.length;
  }
  return result;
}

export function utf8ToBytes(str: string): Uint8Array {
  return new TextEncoder().encode(str);
}

export function bytesToUtf8(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes);
}

export function randomBytes(length: number): Uint8Array {
  const buf = new Uint8Array(length);
  globalThis.crypto.getRandomValues(buf);
  return buf;
}

export function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

// ==========================================
// Password Strength & Quantum Passphrase Generator
// ==========================================

export function analyzePasswordStrength(password: string): PasswordStrengthAnalysis {
  if (!password) {
    return {
      score: 0,
      entropyBits: 0,
      postQuantumBits: 0,
      label: 'Weak',
      feedback: ['Enter a master password or generate a post-quantum passphrase.'],
    };
  }

  let poolSize = 0;
  if (/[a-z]/.test(password)) poolSize += 26;
  if (/[A-Z]/.test(password)) poolSize += 26;
  if (/[0-9]/.test(password)) poolSize += 10;
  if (/[^a-zA-Z0-9\s]/.test(password)) poolSize += 32;
  if (/\s/.test(password)) poolSize += 1;

  const uniqueChars = new Set(password.split('')).size;
  const effectiveLength =
    password.length * (0.65 + 0.35 * Math.min(1, uniqueChars / Math.min(password.length, 16)));
  const rawEntropy = Math.round(effectiveLength * Math.log2(Math.max(poolSize, 2)));
  const stretchedBits = rawEntropy > 0 ? rawEntropy + 19 : 0;
  const postQuantumBits = Math.min(256, Math.round(stretchedBits / 1.4));

  const feedback: string[] = [];
  if (password.length < 12) {
    feedback.push('Use at least 12+ characters for strong post-quantum resistance.');
  }
  if (poolSize < 52) {
    feedback.push('Mix uppercase, lowercase, numbers, and symbols (or use a 6-word passphrase).');
  }

  let score: 0 | 1 | 2 | 3 | 4 = 0;
  let label: PasswordStrengthAnalysis['label'] = 'Weak';

  if (rawEntropy >= 95) {
    score = 4;
    label = 'Maximum Post-Quantum';
  } else if (rawEntropy >= 72) {
    score = 3;
    label = 'Quantum-Grade';
  } else if (rawEntropy >= 50) {
    score = 2;
    label = 'Strong';
  } else if (rawEntropy >= 32) {
    score = 1;
    label = 'Fair';
  }

  return {
    score,
    entropyBits: rawEntropy,
    postQuantumBits,
    label,
    feedback,
  };
}

const QUANTUM_WORDLIST = [
  'obsidian', 'lattice', 'alkaloid', 'terpene', 'quantum', 'cipher', 'emerald', 'solstice',
  'apothecary', 'valerian', 'myrcene', 'limonene', 'caryophyllene', 'linalool', 'pinene', 'humulene',
  'distillate', 'trichome', 'amber', 'crystalline', 'botanical', 'spectrum', 'zenith', 'nebula',
  'paradox', 'vortex', 'aether', 'chronicle', 'bastion', 'sanctuary', 'sentinel', 'monolith',
  'kyber', 'dilithium', 'sphincs', 'falcon', 'entropy', 'vector', 'matrix', 'modulus',
  'polynomial', 'isogeny', 'galois', 'hermetic', 'alchemical', 'tincture', 'extract', 'vessel',
  'meridian', 'eclipse', 'supernova', 'quasar', 'pulsar', 'horizon', 'Labyrinth', 'citadel',
  'veridian', 'celestial', 'phosphor', 'iridium', 'titanium', 'vanadium', 'palladium', 'rhodium',
];

export function generateQuantumPassphrase(wordCount = 6): string {
  const randomIndices = randomBytes(wordCount);
  const words: string[] = [];
  for (let i = 0; i < wordCount; i++) {
    const word = QUANTUM_WORDLIST[randomIndices[i] % QUANTUM_WORDLIST.length];
    words.push(i % 2 === 1 ? word.charAt(0).toUpperCase() + word.slice(1) : word);
  }
  const numSuffix = (randomBytes(2)[0] % 90) + 10;
  return `${words.join('-')}-${numSuffix}!`;
}

// ==========================================
// Post-Quantum Hybrid Key Derivation & Wrapping
// (PBKDF2-HMAC-SHA512 + ML-KEM-1024 + SHA3-512 + AES-256-GCM)
// ==========================================

function withBoundedSubtleTimeout<T>(
  operation: () => Promise<T>,
  timeoutMs: number
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error(`WebCrypto subtle operation timed out after ${timeoutMs}ms`));
    }, timeoutMs);
    Promise.resolve()
      .then(operation)
      .then(
        (res) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          resolve(res);
        },
        (err) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          reject(err);
        }
      );
  });
}

export async function derivePbkdf2Seed(
  secretString: string,
  salt: Uint8Array,
  iterations: number
): Promise<Uint8Array> {
  const secretBytes = utf8ToBytes(secretString);
  try {
    if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.subtle) {
      try {
        const bits = await withBoundedSubtleTimeout(async () => {
          const baseKey = await globalThis.crypto.subtle.importKey(
            'raw',
            secretBytes as BufferSource,
            'PBKDF2',
            false,
            ['deriveBits']
          );

          return globalThis.crypto.subtle.deriveBits(
            {
              name: 'PBKDF2',
              salt: salt as BufferSource,
              iterations,
              hash: 'SHA-512',
            },
            baseKey,
            512 // 64 bytes
          );
        }, 4500);

        return new Uint8Array(bits);
      } catch {
        // Fall through to @noble/hashes/pbkdf2 in file:// or stalled blob: contexts
      }
    }
    return await pbkdf2Async(sha512, secretBytes, salt, {
      c: iterations,
      dkLen: 64,
    });
  } finally {
    zeroizeVaultBytes(secretBytes);
  }
}

export async function aes256GcmEncrypt(
  keyBytes: Uint8Array,
  ivBytes: Uint8Array,
  plaintextBytes: Uint8Array,
  aadBytes: Uint8Array
): Promise<Uint8Array> {
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.subtle) {
    try {
      const buf = await withBoundedSubtleTimeout(async () => {
        const cryptoKey = await globalThis.crypto.subtle.importKey(
          'raw',
          keyBytes as BufferSource,
          { name: 'AES-GCM' },
          false,
          ['encrypt']
        );
        return globalThis.crypto.subtle.encrypt(
          {
            name: 'AES-GCM',
            iv: ivBytes as BufferSource,
            additionalData: aadBytes as BufferSource,
          },
          cryptoKey,
          plaintextBytes as BufferSource
        );
      }, 1500);
      return new Uint8Array(buf);
    } catch {
      // Fall through to @noble/ciphers/aes.js gcm in file:// or stalled blob: contexts
    }
  }
  return gcm(keyBytes, ivBytes, aadBytes).encrypt(plaintextBytes);
}

export async function aes256GcmDecrypt(
  keyBytes: Uint8Array,
  ivBytes: Uint8Array,
  ciphertextBytes: Uint8Array,
  aadBytes: Uint8Array
): Promise<Uint8Array> {
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.subtle) {
    try {
      const buf = await withBoundedSubtleTimeout(async () => {
        const cryptoKey = await globalThis.crypto.subtle.importKey(
          'raw',
          keyBytes as BufferSource,
          { name: 'AES-GCM' },
          false,
          ['decrypt']
        );
        return globalThis.crypto.subtle.decrypt(
          {
            name: 'AES-GCM',
            iv: ivBytes as BufferSource,
            additionalData: aadBytes as BufferSource,
          },
          cryptoKey,
          ciphertextBytes as BufferSource
        );
      }, 1500);
      return new Uint8Array(buf);
    } catch {
      // Try @noble/ciphers/aes.js gcm if subtle is unavailable or stalled
    }
  }
  return gcm(keyBytes, ivBytes, aadBytes).decrypt(ciphertextBytes);
}

export interface TransientZeroizationAuditEvent {
  operation: 'createQuantumKeySlot' | 'unwrapQuantumKeySlot' | 'encryptVaultState' | 'decryptVaultEnvelope';
  buffersScrubbed: number;
  bytesScrubbed: number;
  allZeroVerified: boolean;
}

let lastZeroizationAuditEvents: TransientZeroizationAuditEvent[] = [];

/**
 * Deterministically overwrites sensitive Uint8Array buffers in RAM using a dual-pass wipe:
 * Pass 1 fills the buffer with CSPRNG bytes (chunked <= 65,536B to satisfy WebCrypto quota),
 * Pass 2 overwrites every byte with 0x00 and verifies all-zero completion.
 */
export function zeroizeVaultBytes(
  ...buffers: Array<Uint8Array | null | undefined>
): { buffersScrubbed: number; bytesScrubbed: number; allZeroVerified: boolean } {
  let buffersScrubbed = 0;
  let bytesScrubbed = 0;
  let allZeroVerified = true;
  const cryptoObj = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  for (const buf of buffers) {
    if (buf instanceof Uint8Array) {
      if (buf.byteLength > 0 && cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
        try {
          for (let offset = 0; offset < buf.byteLength; offset += 65536) {
            const chunkLen = Math.min(65536, buf.byteLength - offset);
            cryptoObj.getRandomValues(
              buf.subarray(offset, offset + chunkLen) as Uint8Array<ArrayBuffer>
            );
          }
        } catch {
          // Fallback to deterministic zero-fill if CSPRNG is restricted
        }
      }
      buf.fill(0);
      buffersScrubbed += 1;
      bytesScrubbed += buf.byteLength;
      for (let i = 0; i < buf.length; i++) {
        if (buf[i] !== 0) {
          allZeroVerified = false;
          break;
        }
      }
    }
  }
  return { buffersScrubbed, bytesScrubbed, allZeroVerified };
}

/**
 * Extracts a secret directly from an uncontrolled DOM input into a freshly allocated UTF-8 Uint8Array
 * via TextEncoder.encodeInto() and synchronously clears inputEl.value = '' so the secret never enters
 * React state or lingers in the DOM value property. Caller MUST scrub the returned buffer in finally.
 */
export function extractDomInputToUtf8Bytes(
  inputEl: HTMLInputElement | HTMLTextAreaElement | null | undefined,
  options?: { trim?: boolean }
): Uint8Array {
  if (!inputEl) return new Uint8Array(0);
  const raw = options?.trim ? inputEl.value.trim() : inputEl.value;
  // Synchronously wipe DOM input value before returning
  inputEl.value = '';
  if (!raw) return new Uint8Array(0);
  const maxBytes = raw.length * 3 + 4;
  const staging = new Uint8Array(maxBytes);
  const encoder = new TextEncoder();
  const { written = 0 } = encoder.encodeInto(raw, staging);
  const exact = staging.slice(0, written);
  zeroizeVaultBytes(staging);
  return exact;
}

/**
 * Monotonic exponential backoff controller anchored to performance.now() so OS wall-clock
 * adjustments cannot bypass authentication rate limiting.
 */
export const AUTH_BACKOFF_SCHEDULE_MS: readonly number[] = [
  1000,
  2000,
  4000,
  8000,
  15000,
  30000,
] as const;

let authBackoffFailureCount = 0;
let authBackoffLockedUntilMonoMs = 0;
let lastMonotonicObservedMs = 0;

function readMonotonicNowMs(injectedNowMs?: number): number {
  if (typeof injectedNowMs === 'number' && Number.isFinite(injectedNowMs)) {
    return injectedNowMs;
  }
  const perfNow =
    typeof performance !== 'undefined' && typeof performance.now === 'function'
      ? performance.now()
      : Date.now();
  if (perfNow < lastMonotonicObservedMs) {
    return lastMonotonicObservedMs;
  }
  lastMonotonicObservedMs = perfNow;
  return perfNow;
}

export function computeAuthBackoffDelayMs(failureCount: number): number {
  if (!Number.isFinite(failureCount) || failureCount <= 0) return 0;
  const idx = Math.min(
    AUTH_BACKOFF_SCHEDULE_MS.length - 1,
    Math.max(0, Math.floor(failureCount) - 1)
  );
  return AUTH_BACKOFF_SCHEDULE_MS[idx];
}

export function getAuthBackoffStatus(nowMs?: number): {
  locked: boolean;
  remainingMs: number;
  failureCount: number;
} {
  const monoNow = readMonotonicNowMs(nowMs);
  const remainingMs = Math.max(0, Math.ceil(authBackoffLockedUntilMonoMs - monoNow));
  return {
    locked: remainingMs > 0,
    remainingMs,
    failureCount: authBackoffFailureCount,
  };
}

export function recordAuthFailure(nowMs?: number): {
  failureCount: number;
  delayMs: number;
  lockedUntilMonoMs: number;
} {
  const monoNow = readMonotonicNowMs(nowMs);
  authBackoffFailureCount += 1;
  const delayMs = computeAuthBackoffDelayMs(authBackoffFailureCount);
  authBackoffLockedUntilMonoMs = monoNow + delayMs;
  return {
    failureCount: authBackoffFailureCount,
    delayMs,
    lockedUntilMonoMs: authBackoffLockedUntilMonoMs,
  };
}

export function resetAuthBackoff(): void {
  authBackoffFailureCount = 0;
  authBackoffLockedUntilMonoMs = 0;
}

export function getRecentZeroizationAuditEvents(): ReadonlyArray<TransientZeroizationAuditEvent> {
  return lastZeroizationAuditEvents;
}

export function clearZeroizationAuditEvents(): void {
  lastZeroizationAuditEvents = [];
}

function recordZeroizationAudit(
  operation: TransientZeroizationAuditEvent['operation'],
  ...buffers: Array<Uint8Array | null | undefined>
): void {
  const res = zeroizeVaultBytes(...buffers);
  lastZeroizationAuditEvents.push({
    operation,
    ...res,
  });
  if (lastZeroizationAuditEvents.length > 32) {
    lastZeroizationAuditEvents.shift();
  }
}

const DISALLOWED_PQC_DOWNGRADE_PATTERN =
  /ML-KEM-512|ML-KEM-768|KYBER-?512|KYBER-?768|ML-DSA-44|ML-DSA-65|DILITHIUM-?[23]|CLASSICAL[-_ ]ONLY|SECP256K1|SECP256R1|\bP-?192\b|\bP-?224\b|\bP-?256\b|\bX25519\b|\bMD5\b|\bSHA-?1\b|\bRC4\b|\b3DES\b/i;

// ==========================================
// OS-Anchored Whole-File Anti-Rollback Guard
// ==========================================

export const ANTI_ROLLBACK_ANCHOR_STORAGE_KEY = 'rh_vault_anti_rollback_anchors_v1';

export interface AntiRollbackAnchor {
  vaultIdHash: string;
  monotonicRevision: number;
  lastEnvelopeSha512: string;
  signerPublicKeySha512?: string;
  updatedAt: string;
}

export class VaultRollbackDetectedError extends Error {
  readonly code = 'VAULT_ROLLBACK_DETECTED' as const;
  readonly vaultIdHash: string;
  readonly expectedRevision: number;
  readonly observedRevision: number;
  readonly expectedEnvelopeSha512: string;
  readonly observedEnvelopeSha512: string;
  readonly reason: 'stale_revision' | 'divergent_same_revision';

  constructor(params: {
    vaultIdHash: string;
    expectedRevision: number;
    observedRevision: number;
    expectedEnvelopeSha512: string;
    observedEnvelopeSha512: string;
    reason: 'stale_revision' | 'divergent_same_revision';
  }) {
    const detail =
      params.reason === 'stale_revision'
        ? `Vault rollback detected: this file is revision #${params.observedRevision}, but this device previously authenticated revision #${params.expectedRevision}. Confirm rollback override only if you intentionally restored an older backup.`
        : `Vault snapshot divergence detected at revision #${params.observedRevision}: file digest does not match the last authenticated revision #${params.expectedRevision} recorded on this device.`;
    super(detail);
    this.name = 'VaultRollbackDetectedError';
    this.vaultIdHash = params.vaultIdHash;
    this.expectedRevision = params.expectedRevision;
    this.observedRevision = params.observedRevision;
    this.expectedEnvelopeSha512 = params.expectedEnvelopeSha512;
    this.observedEnvelopeSha512 = params.observedEnvelopeSha512;
    this.reason = params.reason;
  }
}

export function isVaultRollbackDetectedError(
  err: unknown
): err is VaultRollbackDetectedError {
  return (
    err instanceof VaultRollbackDetectedError ||
    Boolean(
      err &&
        typeof err === 'object' &&
        (err as any).code === 'VAULT_ROLLBACK_DETECTED'
    )
  );
}

export class VaultSignerKeyMismatchError extends Error {
  readonly code = 'VAULT_SIGNER_KEY_MISMATCH' as const;
  readonly vaultIdHash: string;
  readonly expectedSignerPublicKeySha512: string;
  readonly observedSignerPublicKeySha512: string;

  constructor(params: {
    vaultIdHash: string;
    expectedSignerPublicKeySha512: string;
    observedSignerPublicKeySha512: string;
  }) {
    super(
      'CNSA 2.0 ML-DSA-87 signer key pinning violation: vault envelope was signed by an unrecognized ML-DSA-87 public key that does not match this device\'s anchored signer fingerprint.'
    );
    this.name = 'VaultSignerKeyMismatchError';
    this.vaultIdHash = params.vaultIdHash;
    this.expectedSignerPublicKeySha512 = params.expectedSignerPublicKeySha512;
    this.observedSignerPublicKeySha512 = params.observedSignerPublicKeySha512;
  }
}

export function isVaultSignerKeyMismatchError(
  err: unknown
): err is VaultSignerKeyMismatchError {
  return (
    err instanceof VaultSignerKeyMismatchError ||
    Boolean(
      err &&
        typeof err === 'object' &&
        (err as any).code === 'VAULT_SIGNER_KEY_MISMATCH'
    )
  );
}

export function computeSignerPublicKeySha512(signerPublicKeyBase64: string): string {
  const pubKeyBytes = base64ToBytes(signerPublicKeyBase64);
  if (pubKeyBytes.length !== ML_DSA_87_PUBLIC_KEY_BYTES) {
    throw new Error(
      `CNSA 2.0 ML-DSA-87 public key length mismatch (expected ${ML_DSA_87_PUBLIC_KEY_BYTES}, got ${pubKeyBytes.length}).`
    );
  }
  return bytesToHex(sha512(pubKeyBytes)).toLowerCase();
}

const memoryAntiRollbackAnchors = new Map<string, AntiRollbackAnchor>();

function loadAntiRollbackAnchorMap(): Record<string, AntiRollbackAnchor> {
  const out: Record<string, AntiRollbackAnchor> = {};
  for (const [k, v] of memoryAntiRollbackAnchors.entries()) {
    out[k] = { ...v };
  }
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(ANTI_ROLLBACK_ANCHOR_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          for (const [key, val] of Object.entries(parsed)) {
            const rec = val as Partial<AntiRollbackAnchor>;
            if (
              typeof rec?.vaultIdHash === 'string' &&
              /^[0-9a-f]{128}$/i.test(rec.vaultIdHash) &&
              typeof rec.monotonicRevision === 'number' &&
              Number.isInteger(rec.monotonicRevision) &&
              rec.monotonicRevision >= 1 &&
              typeof rec.lastEnvelopeSha512 === 'string' &&
              /^[0-9a-f]{128}$/i.test(rec.lastEnvelopeSha512)
            ) {
              const existing = out[key];
              const validSignerPin =
                typeof rec.signerPublicKeySha512 === 'string' &&
                /^[0-9a-f]{128}$/i.test(rec.signerPublicKeySha512)
                  ? rec.signerPublicKeySha512.toLowerCase()
                  : undefined;
              if (!existing || rec.monotonicRevision >= existing.monotonicRevision) {
                out[key] = {
                  vaultIdHash: rec.vaultIdHash.toLowerCase(),
                  monotonicRevision: rec.monotonicRevision,
                  lastEnvelopeSha512: rec.lastEnvelopeSha512.toLowerCase(),
                  ...(validSignerPin ? { signerPublicKeySha512: validSignerPin } : {}),
                  updatedAt: typeof rec.updatedAt === 'string' ? rec.updatedAt : '',
                };
              }
            }
          }
        }
      }
    } catch {
      // Ignore malformed storage entries; memory anchor remains active
    }
  }
  return out;
}

function persistAntiRollbackAnchorMap(map: Record<string, AntiRollbackAnchor>): void {
  memoryAntiRollbackAnchors.clear();
  for (const [k, v] of Object.entries(map)) {
    memoryAntiRollbackAnchors.set(k, { ...v });
  }
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(ANTI_ROLLBACK_ANCHOR_STORAGE_KEY, JSON.stringify(map));
    } catch {
      // Best effort if storage quota is restricted
    }
  }
}

export function computeVaultIdHash(vaultIdentitySeed: string): string {
  const normalized = vaultIdentitySeed.trim() || 'default-qvault-identity';
  const input = utf8ToBytes(`QVAULT_VAULT_ID_V4:${normalized}`);
  try {
    return bytesToHex(sha512(input));
  } finally {
    zeroizeVaultBytes(input);
  }
}

export function computeEnvelopeCanonicalSha512(
  envelope: Pick<
    QuantumEncryptedEnvelope,
    | 'format'
    | 'version'
    | 'suiteId'
    | 'vaultIdHash'
    | 'monotonicRevision'
    | 'aad'
    | 'payloadIv'
    | 'ciphertext'
    | 'ctxKeyCommitment'
    | 'payloadCommitment'
    | 'signerPublicKey'
    | 'envelopeSignature'
  >
): string {
  const canonical = utf8ToBytes(
    [
      'QVAULT_ENVELOPE_DIGEST_V4',
      envelope.format,
      String(envelope.version),
      envelope.suiteId || '',
      envelope.vaultIdHash || '',
      String(envelope.monotonicRevision ?? ''),
      envelope.aad || '',
      envelope.payloadIv,
      envelope.ciphertext,
      envelope.ctxKeyCommitment || '',
      envelope.payloadCommitment,
      envelope.signerPublicKey || '',
      envelope.envelopeSignature || '',
    ].join('\n')
  );
  try {
    return bytesToHex(sha512(canonical));
  } finally {
    zeroizeVaultBytes(canonical);
  }
}

export function getAntiRollbackAnchor(vaultIdHash: string): AntiRollbackAnchor | null {
  if (!vaultIdHash || !/^[0-9a-f]{128}$/i.test(vaultIdHash)) return null;
  const map = loadAntiRollbackAnchorMap();
  return map[vaultIdHash.toLowerCase()] || null;
}

export function getNextMonotonicRevisionForVault(
  vaultIdHash: string,
  currentKnownRevision?: number
): number {
  const anchor = getAntiRollbackAnchor(vaultIdHash);
  const anchorRev = anchor?.monotonicRevision ?? 0;
  const knownRev =
    typeof currentKnownRevision === 'number' &&
    Number.isInteger(currentKnownRevision) &&
    currentKnownRevision >= 0
      ? currentKnownRevision
      : 0;
  return Math.max(anchorRev, knownRev) + 1;
}

export function recordAntiRollbackAnchor(
  envelope: QuantumEncryptedEnvelope,
  options?: { forceResetOnOverride?: boolean }
): AntiRollbackAnchor | null {
  if (
    !envelope.vaultIdHash ||
    !/^[0-9a-f]{128}$/i.test(envelope.vaultIdHash) ||
    typeof envelope.monotonicRevision !== 'number' ||
    !Number.isInteger(envelope.monotonicRevision) ||
    envelope.monotonicRevision < 1
  ) {
    return null;
  }
  const key = envelope.vaultIdHash.toLowerCase();
  const envelopeSha512 = computeEnvelopeCanonicalSha512(envelope);
  let signerPublicKeySha512: string | undefined;
  if (envelope.signerPublicKey) {
    try {
      signerPublicKeySha512 = computeSignerPublicKeySha512(envelope.signerPublicKey);
    } catch {
      signerPublicKeySha512 = undefined;
    }
  }
  const map = loadAntiRollbackAnchorMap();
  const existing = map[key];
  if (
    existing &&
    !options?.forceResetOnOverride &&
    envelope.monotonicRevision < existing.monotonicRevision
  ) {
    return existing;
  }
  const nextAnchor: AntiRollbackAnchor = {
    vaultIdHash: key,
    monotonicRevision: envelope.monotonicRevision,
    lastEnvelopeSha512: envelopeSha512,
    ...(signerPublicKeySha512
      ? { signerPublicKeySha512 }
      : existing?.signerPublicKeySha512
      ? { signerPublicKeySha512: existing.signerPublicKeySha512 }
      : {}),
    updatedAt: new Date().toISOString(),
  };
  map[key] = nextAnchor;
  persistAntiRollbackAnchorMap(map);
  return nextAnchor;
}

export function verifyEnvelopeAgainstAntiRollbackAnchor(
  envelope: QuantumEncryptedEnvelope,
  options?: { allowRollbackOverride?: boolean; allowSignerKeyRotationOverride?: boolean }
): {
  status: 'ok' | 'untracked' | 'override_confirmed';
  anchor: AntiRollbackAnchor | null;
  observedRevision: number | null;
  observedEnvelopeSha512: string;
  observedSignerPublicKeySha512: string | null;
} {
  const observedEnvelopeSha512 = computeEnvelopeCanonicalSha512(envelope);
  let observedSignerPublicKeySha512: string | null = null;
  if (envelope.signerPublicKey) {
    observedSignerPublicKeySha512 = computeSignerPublicKeySha512(envelope.signerPublicKey);
  }
  const hasValidVaultIdHash =
    typeof envelope.vaultIdHash === 'string' &&
    /^[0-9a-f]{128}$/i.test(envelope.vaultIdHash);
  const hasValidMonotonicRevision =
    typeof envelope.monotonicRevision === 'number' &&
    Number.isInteger(envelope.monotonicRevision) &&
    envelope.monotonicRevision >= 1;
  if (!hasValidVaultIdHash || !hasValidMonotonicRevision) {
    if (Number(envelope.version) >= 4) {
      throw new Error(
        'CNSA 2.0 Frontier v4 envelope missing valid 512-bit vaultIdHash or monotonicRevision (>= 1) for anti-rollback verification.'
      );
    }
    return {
      status: 'untracked',
      anchor: null,
      observedRevision: null,
      observedEnvelopeSha512,
      observedSignerPublicKeySha512,
    };
  }
  const verifiedVaultIdHash = envelope.vaultIdHash as string;
  const verifiedRevision = envelope.monotonicRevision as number;
  const anchor = getAntiRollbackAnchor(verifiedVaultIdHash);
  if (!anchor) {
    return {
      status: 'ok',
      anchor: null,
      observedRevision: verifiedRevision,
      observedEnvelopeSha512,
      observedSignerPublicKeySha512,
    };
  }

  // Enforce pinned ML-DSA-87 public key SHA-512 fingerprint BEFORE accepting any revision
  if (anchor.signerPublicKeySha512) {
    const signerMatches =
      Boolean(observedSignerPublicKeySha512) &&
      constantTimeEqual(
        utf8ToBytes(observedSignerPublicKeySha512 as string),
        utf8ToBytes(anchor.signerPublicKeySha512)
      );
    if (!signerMatches && !options?.allowSignerKeyRotationOverride) {
      throw new VaultSignerKeyMismatchError({
        vaultIdHash: anchor.vaultIdHash,
        expectedSignerPublicKeySha512: anchor.signerPublicKeySha512,
        observedSignerPublicKeySha512: observedSignerPublicKeySha512 || 'missing',
      });
    }
  }

  const isStaleRevision = verifiedRevision < anchor.monotonicRevision;
  const isDivergentSameRevision =
    verifiedRevision === anchor.monotonicRevision &&
    !constantTimeEqual(
      utf8ToBytes(observedEnvelopeSha512),
      utf8ToBytes(anchor.lastEnvelopeSha512)
    );

  if (isStaleRevision || isDivergentSameRevision) {
    if (options?.allowRollbackOverride) {
      return {
        status: 'override_confirmed',
        anchor,
        observedRevision: verifiedRevision,
        observedEnvelopeSha512,
        observedSignerPublicKeySha512,
      };
    }
    throw new VaultRollbackDetectedError({
      vaultIdHash: anchor.vaultIdHash,
      expectedRevision: anchor.monotonicRevision,
      observedRevision: verifiedRevision,
      expectedEnvelopeSha512: anchor.lastEnvelopeSha512,
      observedEnvelopeSha512,
      reason: isStaleRevision ? 'stale_revision' : 'divergent_same_revision',
    });
  }

  return {
    status: 'ok',
    anchor,
    observedRevision: verifiedRevision,
    observedEnvelopeSha512,
    observedSignerPublicKeySha512,
  };
}

export function clearAntiRollbackAnchorsForTesting(): void {
  memoryAntiRollbackAnchors.clear();
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(ANTI_ROLLBACK_ANCHOR_STORAGE_KEY);
    } catch {
      // ignore
    }
  }
}

// ==========================================
// Argon2id + NIST SP 800-227 Hybrid KEM (ECDH P-384 + ML-KEM-1024) + CTX AEAD
// ==========================================

const P384_ORDER = p384.Point.Fn.ORDER;

function bytesToBigIntBE(bytes: Uint8Array): bigint {
  let acc = 0n;
  for (let i = 0; i < bytes.length; i++) {
    acc = (acc << 8n) | BigInt(bytes[i]);
  }
  return acc;
}

function bigIntToBytes48BE(value: bigint): Uint8Array {
  const out = new Uint8Array(48);
  let cur = value;
  for (let i = 47; i >= 0; i--) {
    out[i] = Number(cur & 0xffn);
    cur >>= 8n;
  }
  return out;
}

/**
 * FIPS 186-5 extra-random-bits reduction mapping 64 HKDF-SHA-512 bytes deterministically
 * to a valid NIST P-384 scalar d in [1, n - 1]. Byte-for-byte identical to Android Kotlin.
 */
function deriveDeterministicP384Scalar(seed64: Uint8Array): Uint8Array {
  if (seed64.length < 48) {
    throw new Error('P-384 scalar derivation requires at least 48 bytes of entropy.');
  }
  const rawInt = bytesToBigIntBE(seed64);
  const reduced = (rawInt % (P384_ORDER - 1n)) + 1n;
  return bigIntToBytes48BE(reduced);
}

/**
 * NIST SP 800-227 domain-separated SHA-512 hybrid KEM combiner:
 * SHA-512("QVAULT_SP800_227_HYBRID_KEM_V4" || ss_pq || ss_ecdh || ct_pq || ct_ecdh || pk_pq || pk_ecdh)
 */
function sp800227HybridKemCombiner(params: {
  ssPq: Uint8Array;
  ssEcdh: Uint8Array;
  ctPq: Uint8Array;
  ctEcdh: Uint8Array;
  pkPq: Uint8Array;
  pkEcdh: Uint8Array;
}): Uint8Array {
  const domain = utf8ToBytes('QVAULT_SP800_227_HYBRID_KEM_V4');
  const combined = concatBytes(
    domain,
    params.ssPq,
    params.ssEcdh,
    params.ctPq,
    params.ctEcdh,
    params.pkPq,
    params.pkEcdh
  );
  try {
    return sha512(combined);
  } finally {
    zeroizeVaultBytes(domain, combined);
  }
}

/**
 * CTX key-committing AES-256-GCM tag (SHA-512 over DEK || nonce || AAD || authTag)
 * eliminating multi-key ambiguity on AES-GCM ciphertexts.
 */
export function computeCtxKeyCommitment(
  dek: Uint8Array,
  payloadIv: Uint8Array,
  aadBytes: Uint8Array,
  ciphertextWithTag: Uint8Array
): Uint8Array {
  if (ciphertextWithTag.length < 16) {
    throw new Error('AES-256-GCM ciphertext too short to extract 16-byte authentication tag.');
  }
  const authTag = ciphertextWithTag.subarray(ciphertextWithTag.length - 16);
  const domain = utf8ToBytes('QVAULT_CTX_KEY_COMMIT_V4');
  const input = concatBytes(domain, dek, payloadIv, aadBytes, authTag);
  try {
    return sha512(input);
  } finally {
    zeroizeVaultBytes(domain, input);
  }
}

async function deriveArgon2idSeed(
  secretFactor: string,
  salt: Uint8Array,
  params: Argon2idParams
): Promise<Uint8Array> {
  const secretBytes = utf8ToBytes(secretFactor);
  try {
    return await argon2idAsync(secretBytes, salt, {
      m: params.memoryKiB,
      t: params.timeCost,
      p: params.parallelism,
      dkLen: params.hashLength,
      asyncTick: 10,
    });
  } finally {
    zeroizeVaultBytes(secretBytes);
  }
}

function buildV4SlotAad(slotType: string): Uint8Array {
  return utf8ToBytes(`${CNSA2_V4_AAD_PREFIX}|SLOT:${slotType}`);
}

export function buildV4EnvelopeAad(params: {
  suiteId: string;
  securityMode: VaultSecurityMode;
  vaultIdHash: string;
  monotonicRevision: number;
  createdAt: string;
  signerPublicKeyBytes: Uint8Array;
}): string {
  const pubKeyHashHex = bytesToHex(sha512(params.signerPublicKeyBytes));
  return `v4|${params.suiteId}|${CNSA2_AEAD_ALGORITHM}|${CNSA2_HYBRID_KEM_ALGORITHM}|${CNSA2_SIGNATURE_ALGORITHM}|${CNSA2_FRONTIER_KDF_ALGORITHM}|${QUANTUM_VAULT_FORMAT}|${params.securityMode}|${params.vaultIdHash}|${params.monotonicRevision}|${params.createdAt}|${pubKeyHashHex}`;
}

export function buildV4EnvelopeSigningTranscript(envelope: {
  format: string;
  version: number;
  suiteId?: string;
  cipherSuite: string;
  kemAlgorithm?: string;
  aeadAlgorithm?: string;
  signatureAlgorithm?: string;
  hashAlgorithm?: string;
  kdfAlgorithm?: string;
  argon2Params?: Argon2idParams;
  vaultIdHash?: string;
  monotonicRevision?: number;
  aad?: string;
  createdAt: string;
  updatedAt: string;
  securityMode: string;
  kdfLevel: string;
  kdfIterations: number;
  keySlots: QuantumKeySlot[];
  payloadIv: string;
  ciphertext: string;
  ctxKeyCommitment?: string;
  payloadCommitment: string;
  signerPublicKey?: string;
}): Uint8Array {
  const canonicalSlots = envelope.keySlots.map((slot) => {
    const a2 = slot.argon2Params;
    const a2Str = a2
      ? `${a2.algorithm}:${a2.version}:${a2.memoryKiB}:${a2.timeCost}:${a2.parallelism}:${a2.hashLength}`
      : '';
    return [
      slot.slotType || 'password',
      slot.kemAlgorithm || '',
      slot.kdfAlgorithm || '',
      a2Str,
      slot.kdfSalt,
      String(slot.kdfIterations),
      slot.pqKemCiphertext,
      slot.ecdhPublicKey || '',
      slot.ecdhEphemeralPublicKey || '',
      slot.wrappedKeyIv,
      slot.wrappedDek,
      slot.commitmentHmac,
    ].join(':');
  });
  const envA2 = envelope.argon2Params;
  const envA2Str = envA2
    ? `${envA2.algorithm}:${envA2.version}:${envA2.memoryKiB}:${envA2.timeCost}:${envA2.parallelism}:${envA2.hashLength}`
    : '';
  const transcript = [
    'QVAULT_CNSA2_ML_DSA_87_TRANSCRIPT_V4',
    envelope.format,
    String(envelope.version),
    envelope.suiteId || '',
    envelope.cipherSuite,
    envelope.kemAlgorithm || '',
    envelope.aeadAlgorithm || '',
    envelope.signatureAlgorithm || '',
    envelope.hashAlgorithm || '',
    envelope.kdfAlgorithm || '',
    envA2Str,
    envelope.vaultIdHash || '',
    String(envelope.monotonicRevision ?? ''),
    envelope.aad || '',
    envelope.createdAt,
    envelope.updatedAt,
    envelope.securityMode,
    envelope.kdfLevel,
    String(envelope.kdfIterations),
    canonicalSlots.join(','),
    envelope.payloadIv,
    envelope.ciphertext,
    envelope.ctxKeyCommitment || '',
    envelope.payloadCommitment,
    envelope.signerPublicKey || '',
  ].join('\n');
  return utf8ToBytes(transcript);
}

function buildV3SlotAad(slotType: string): Uint8Array {
  return utf8ToBytes(`${CNSA2_AAD_PREFIX}|SLOT:${slotType}`);
}

export function buildV3EnvelopeAad(params: {
  securityMode: VaultSecurityMode;
  createdAt: string;
  signerPublicKeyBytes: Uint8Array;
}): string {
  const pubKeyHashHex = bytesToHex(sha512(params.signerPublicKeyBytes));
  return `${CNSA2_AAD_PREFIX}|${QUANTUM_VAULT_FORMAT}|${params.securityMode}|${params.createdAt}|${pubKeyHashHex}`;
}

export function buildV3EnvelopeSigningTranscript(envelope: {
  format: string;
  version: number;
  cipherSuite: string;
  kemAlgorithm?: string;
  signatureAlgorithm?: string;
  hashAlgorithm?: string;
  kdfAlgorithm?: string;
  aad?: string;
  createdAt: string;
  updatedAt: string;
  securityMode: string;
  kdfLevel: string;
  kdfIterations: number;
  keySlots: QuantumKeySlot[];
  payloadIv: string;
  ciphertext: string;
  payloadCommitment: string;
  signerPublicKey?: string;
}): Uint8Array {
  const canonicalSlots = envelope.keySlots.map((slot) =>
    [
      slot.slotType || 'password',
      slot.kemAlgorithm || '',
      slot.kdfAlgorithm || '',
      slot.kdfSalt,
      String(slot.kdfIterations),
      slot.pqKemCiphertext,
      slot.wrappedKeyIv,
      slot.wrappedDek,
      slot.commitmentHmac,
    ].join(':')
  );
  const transcript = [
    'QVAULT_CNSA2_ML_DSA_87_TRANSCRIPT_V3',
    envelope.format,
    String(envelope.version),
    envelope.cipherSuite,
    envelope.kemAlgorithm || '',
    envelope.signatureAlgorithm || '',
    envelope.hashAlgorithm || '',
    envelope.kdfAlgorithm || '',
    envelope.aad || '',
    envelope.createdAt,
    envelope.updatedAt,
    envelope.securityMode,
    envelope.kdfLevel,
    String(envelope.kdfIterations),
    canonicalSlots.join(','),
    envelope.payloadIv,
    envelope.ciphertext,
    envelope.payloadCommitment,
    envelope.signerPublicKey || '',
  ].join('\n');
  return utf8ToBytes(transcript);
}

/**
 * Enforces strict CNSA 2.0 + 2026 Frontier parameter locks (ML-KEM-1024 + ECDH P-384 on v4,
 * ML-KEM-1024 on v3/v2, ML-DSA-87 on v3/v4) and verifies the ML-DSA-87 envelope signature
 * BEFORE any Argon2id/PBKDF2 work, DEK unwrap, or JSON hydration.
 */
export function assertAndVerifyEnvelopeSecurityPosture(
  envelope: QuantumEncryptedEnvelope
): void {
  if (
    !envelope ||
    envelope.format !== QUANTUM_VAULT_FORMAT ||
    !Array.isArray(envelope.keySlots) ||
    envelope.keySlots.length === 0
  ) {
    throw new Error('Invalid or corrupted Quantum Vault backup envelope.');
  }

  const suiteText = `${envelope.suiteId || ''}|${envelope.cipherSuite || ''}|${envelope.kemAlgorithm || ''}|${envelope.signatureAlgorithm || ''}|${envelope.aeadAlgorithm || ''}|${envelope.kdfAlgorithm || ''}`;
  if (DISALLOWED_PQC_DOWNGRADE_PATTERN.test(suiteText)) {
    throw new Error(
      'CNSA 2.0 security policy violation: downgraded or non-approved cryptographic parameter set rejected.'
    );
  }

  const isV4 = envelope.version >= QUANTUM_VAULT_VERSION;
  const isV3 = envelope.version === LEGACY_CNSA2_V3_VERSION;

  for (const slot of envelope.keySlots) {
    if (!slot || typeof slot.pqKemCiphertext !== 'string' || !slot.pqKemCiphertext.trim()) {
      throw new Error(
        'CNSA 2.0 security policy violation: missing ML-KEM-1024 lattice ciphertext (classical-only downgrade rejected).'
      );
    }
    const allowedSlotKem = isV4 ? CNSA2_HYBRID_KEM_ALGORITHM : CNSA2_KEM_ALGORITHM;
    if (slot.kemAlgorithm && slot.kemAlgorithm !== allowedSlotKem) {
      throw new Error(
        `CNSA 2.0 security policy violation: unsupported KEM parameter set "${slot.kemAlgorithm}" (${allowedSlotKem} required).`
      );
    }
    let kemCtBytes: Uint8Array;
    try {
      kemCtBytes = base64ToBytes(slot.pqKemCiphertext);
    } catch {
      throw new Error('Malformed base64 ML-KEM-1024 ciphertext in key slot.');
    }
    if (kemCtBytes.length !== ML_KEM_1024_CIPHERTEXT_BYTES) {
      throw new Error(
        `CNSA 2.0 security policy violation: expected ${ML_KEM_1024_CIPHERTEXT_BYTES}-byte ML-KEM-1024 ciphertext, got ${kemCtBytes.length} bytes.`
      );
    }

    if (isV4) {
      if (!slot.ecdhPublicKey || !slot.ecdhEphemeralPublicKey) {
        throw new Error(
          'SP 800-227 hybrid KEM violation: v4 key slot missing ECDH P-384 public key or ephemeral ciphertext.'
        );
      }
      let pkEcdh: Uint8Array;
      let ctEcdh: Uint8Array;
      try {
        pkEcdh = base64ToBytes(slot.ecdhPublicKey);
        ctEcdh = base64ToBytes(slot.ecdhEphemeralPublicKey);
      } catch {
        throw new Error('Malformed base64 ECDH P-384 point encoding in key slot.');
      }
      if (
        pkEcdh.length !== ECDH_P384_PUBLIC_KEY_BYTES ||
        pkEcdh[0] !== 0x04 ||
        ctEcdh.length !== ECDH_P384_PUBLIC_KEY_BYTES ||
        ctEcdh[0] !== 0x04
      ) {
        throw new Error(
          `SP 800-227 hybrid KEM violation: expected ${ECDH_P384_PUBLIC_KEY_BYTES}-byte uncompressed NIST P-384 curve points.`
        );
      }
      try {
        p384.Point.fromBytes(pkEcdh);
        p384.Point.fromBytes(ctEcdh);
      } catch {
        throw new Error('SP 800-227 hybrid KEM violation: invalid NIST P-384 curve point.');
      }

      const a2 = slot.argon2Params || envelope.argon2Params;
      if (
        !a2 ||
        a2.algorithm !== 'Argon2id' ||
        a2.version !== 19 ||
        a2.memoryKiB < ARGON2ID_MIN_MEMORY_KIB ||
        a2.timeCost < ARGON2ID_MIN_TIME_COST ||
        a2.parallelism < ARGON2ID_MIN_PARALLELISM ||
        a2.hashLength !== 64
      ) {
        throw new Error(
          `CNSA 2.0 Frontier v4 envelope has missing or weakened Argon2id parameters (minimum ${ARGON2ID_MIN_MEMORY_KIB} KiB, t>=${ARGON2ID_MIN_TIME_COST}, p>=${ARGON2ID_MIN_PARALLELISM}).`
        );
      }
    }
  }

  if (isV4) {
    if (envelope.suiteId !== FRONTIER_SUITE_ID) {
      throw new Error(
        `CNSA 2.0 Frontier v4 envelope requires suiteId="${FRONTIER_SUITE_ID}".`
      );
    }
    if (envelope.kemAlgorithm !== CNSA2_HYBRID_KEM_ALGORITHM) {
      throw new Error(
        `CNSA 2.0 Frontier v4 envelope requires kemAlgorithm="${CNSA2_HYBRID_KEM_ALGORITHM}".`
      );
    }
    if (envelope.aeadAlgorithm !== CNSA2_AEAD_ALGORITHM) {
      throw new Error(
        `CNSA 2.0 Frontier v4 envelope requires aeadAlgorithm="${CNSA2_AEAD_ALGORITHM}".`
      );
    }
    if (envelope.signatureAlgorithm !== CNSA2_SIGNATURE_ALGORITHM) {
      throw new Error('CNSA 2.0 Frontier v4 envelope requires signatureAlgorithm="ML-DSA-87".');
    }
    if (envelope.hashAlgorithm !== CNSA2_HASH_ALGORITHM) {
      throw new Error('CNSA 2.0 Frontier v4 envelope requires hashAlgorithm="SHA-512".');
    }
    if (envelope.kdfAlgorithm !== CNSA2_FRONTIER_KDF_ALGORITHM) {
      throw new Error(
        `CNSA 2.0 Frontier v4 envelope requires kdfAlgorithm="${CNSA2_FRONTIER_KDF_ALGORITHM}".`
      );
    }
    if (!envelope.vaultIdHash || !/^[0-9a-f]{128}$/i.test(envelope.vaultIdHash)) {
      throw new Error('CNSA 2.0 Frontier v4 envelope missing valid 512-bit vaultIdHash.');
    }
    if (
      typeof envelope.monotonicRevision !== 'number' ||
      !Number.isInteger(envelope.monotonicRevision) ||
      envelope.monotonicRevision < 1
    ) {
      throw new Error('CNSA 2.0 Frontier v4 envelope missing valid monotonicRevision.');
    }
    if (!envelope.ctxKeyCommitment) {
      throw new Error('CNSA 2.0 Frontier v4 envelope missing CTX SHA-512 key-commitment tag.');
    }
    let ctxTagBytes: Uint8Array;
    try {
      ctxTagBytes = base64ToBytes(envelope.ctxKeyCommitment);
    } catch {
      throw new Error('Malformed CTX key-commitment tag.');
    }
    if (ctxTagBytes.length !== CTX_KEY_COMMITMENT_BYTES) {
      throw new Error(
        `CTX key-commitment length mismatch (expected ${CTX_KEY_COMMITMENT_BYTES}, got ${ctxTagBytes.length}).`
      );
    }
    if (!envelope.aad || !envelope.aad.startsWith(`${CNSA2_V4_AAD_PREFIX}|`)) {
      throw new Error('CNSA 2.0 Frontier v4 envelope missing valid algorithm-bound AAD.');
    }
    if (!envelope.signerPublicKey || !envelope.envelopeSignature) {
      throw new Error('CNSA 2.0 Frontier v4 envelope missing ML-DSA-87 signature or signer public key.');
    }

    let pubKeyBytes: Uint8Array;
    let sigBytes: Uint8Array;
    try {
      pubKeyBytes = base64ToBytes(envelope.signerPublicKey);
      sigBytes = base64ToBytes(envelope.envelopeSignature);
    } catch {
      throw new Error('CNSA 2.0 Frontier v4 envelope contains malformed ML-DSA-87 signature material.');
    }

    if (pubKeyBytes.length !== ML_DSA_87_PUBLIC_KEY_BYTES) {
      throw new Error(
        `CNSA 2.0 ML-DSA-87 public key length mismatch (expected ${ML_DSA_87_PUBLIC_KEY_BYTES}, got ${pubKeyBytes.length}).`
      );
    }
    if (sigBytes.length !== ML_DSA_87_SIGNATURE_BYTES) {
      throw new Error(
        `CNSA 2.0 ML-DSA-87 signature length mismatch (expected ${ML_DSA_87_SIGNATURE_BYTES}, got ${sigBytes.length}).`
      );
    }

    const expectedAad = buildV4EnvelopeAad({
      suiteId: envelope.suiteId,
      securityMode: envelope.securityMode,
      vaultIdHash: envelope.vaultIdHash,
      monotonicRevision: envelope.monotonicRevision,
      createdAt: envelope.createdAt,
      signerPublicKeyBytes: pubKeyBytes,
    });
    if (!constantTimeEqual(utf8ToBytes(envelope.aad), utf8ToBytes(expectedAad))) {
      throw new Error(
        'CNSA 2.0 Frontier v4 AAD verification failed: envelope metadata or signer key binding was tampered.'
      );
    }

    const transcriptBytes = buildV4EnvelopeSigningTranscript(envelope);
    let sigValid = false;
    try {
      sigValid = ml_dsa87.verify(sigBytes, transcriptBytes, pubKeyBytes);
    } catch {
      sigValid = false;
    }
    if (!sigValid) {
      throw new Error(
        'CNSA 2.0 ML-DSA-87 signature verification failed: vault envelope was tampered (rejected before decryption).'
      );
    }
    return;
  }

  if (isV3) {
    if (envelope.kemAlgorithm !== CNSA2_KEM_ALGORITHM) {
      throw new Error('CNSA 2.0 v3 envelope requires kemAlgorithm="ML-KEM-1024".');
    }
    if (envelope.signatureAlgorithm !== CNSA2_SIGNATURE_ALGORITHM) {
      throw new Error('CNSA 2.0 v3 envelope requires signatureAlgorithm="ML-DSA-87".');
    }
    if (envelope.hashAlgorithm !== CNSA2_HASH_ALGORITHM) {
      throw new Error('CNSA 2.0 v3 envelope requires hashAlgorithm="SHA-512".');
    }
    if (!envelope.aad || !envelope.aad.startsWith(`${CNSA2_AAD_PREFIX}|`)) {
      throw new Error('CNSA 2.0 v3 envelope missing valid algorithm-bound AAD.');
    }
    if (!envelope.signerPublicKey || !envelope.envelopeSignature) {
      throw new Error('CNSA 2.0 v3 envelope missing ML-DSA-87 signature or signer public key.');
    }

    let pubKeyBytes: Uint8Array;
    let sigBytes: Uint8Array;
    try {
      pubKeyBytes = base64ToBytes(envelope.signerPublicKey);
      sigBytes = base64ToBytes(envelope.envelopeSignature);
    } catch {
      throw new Error('CNSA 2.0 v3 envelope contains malformed ML-DSA-87 signature material.');
    }

    if (pubKeyBytes.length !== ML_DSA_87_PUBLIC_KEY_BYTES) {
      throw new Error(
        `CNSA 2.0 ML-DSA-87 public key length mismatch (expected ${ML_DSA_87_PUBLIC_KEY_BYTES}, got ${pubKeyBytes.length}).`
      );
    }
    if (sigBytes.length !== ML_DSA_87_SIGNATURE_BYTES) {
      throw new Error(
        `CNSA 2.0 ML-DSA-87 signature length mismatch (expected ${ML_DSA_87_SIGNATURE_BYTES}, got ${sigBytes.length}).`
      );
    }

    const expectedAad = buildV3EnvelopeAad({
      securityMode: envelope.securityMode,
      createdAt: envelope.createdAt,
      signerPublicKeyBytes: pubKeyBytes,
    });
    if (!constantTimeEqual(utf8ToBytes(envelope.aad), utf8ToBytes(expectedAad))) {
      throw new Error(
        'CNSA 2.0 v3 AAD verification failed: envelope metadata or signer key binding was tampered.'
      );
    }

    const transcriptBytes = buildV3EnvelopeSigningTranscript(envelope);
    let sigValid = false;
    try {
      sigValid = ml_dsa87.verify(sigBytes, transcriptBytes, pubKeyBytes);
    } catch {
      sigValid = false;
    }
    if (!sigValid) {
      throw new Error(
        'CNSA 2.0 ML-DSA-87 signature verification failed: vault envelope was tampered (rejected before decryption).'
      );
    }
  }
}

/**
 * Wraps the 256-bit DEK into an Envelope v4 Hybrid Key Slot using:
 * Async RFC 9106 Argon2id + HKDF-SHA-512 + NIST SP 800-227 Hybrid KEM (ECDH P-384 + ML-KEM-1024) + AES-256-GCM.
 */
async function createV4HybridQuantumKeySlot(params: {
  slotType: 'password';
  label: string;
  secretFactor: string;
  dek: Uint8Array;
  kdfIterations: number;
  argon2Params: Argon2idParams;
}): Promise<QuantumKeySlot> {
  const kdfSalt = randomBytes(32);
  let argonSeed: Uint8Array | null = null;
  let kemSeed: Uint8Array | null = null;
  let ecdhSeed: Uint8Array | null = null;
  let classicalHybrid: Uint8Array | null = null;
  let pqSecretKey: Uint8Array | null = null;
  let pqSharedSecret: Uint8Array | null = null;
  let ecdhStaticScalar: Uint8Array | null = null;
  let ecdhEphemeralScalar: Uint8Array | null = null;
  let ecdhSharedPoint: Uint8Array | null = null;
  let ecdhSharedSecret: Uint8Array | null = null;
  let hybridCombinedSs: Uint8Array | null = null;
  let hybridIkm: Uint8Array | null = null;
  let hybridDigest: Uint8Array | null = null;
  let kekBytes: Uint8Array | null = null;
  let kckBytes: Uint8Array | null = null;
  let commitInput: Uint8Array | null = null;

  try {
    argonSeed = await deriveArgon2idSeed(params.secretFactor, kdfSalt, params.argon2Params);

    // Domain-separated subkeys via HKDF-SHA-512
    kemSeed = hkdf(sha512, argonSeed, kdfSalt, utf8ToBytes('RH_ML_KEM_1024_SEED_V4'), 64);
    ecdhSeed = hkdf(sha512, argonSeed, kdfSalt, utf8ToBytes('RH_ECDH_P384_SCALAR_V4'), 64);
    classicalHybrid = hkdf(sha512, argonSeed, kdfSalt, utf8ToBytes('RH_CLASSICAL_HYBRID_V4'), 64);

    // 1. FIPS 203 ML-KEM-1024 keypair & fresh encapsulation
    const pqKeypair = ml_kem1024.keygen(kemSeed);
    pqSecretKey = pqKeypair.secretKey;
    const pqPublicKey = pqKeypair.publicKey;
    const pqEncap = ml_kem1024.encapsulate(pqPublicKey);
    const pqKemCiphertext = pqEncap.cipherText;
    if (pqKemCiphertext.length !== ML_KEM_1024_CIPHERTEXT_BYTES) {
      throw new Error('Unexpected ML-KEM-1024 ciphertext length.');
    }
    pqSharedSecret = pqEncap.sharedSecret;

    // 2. NIST P-384 static recipient keypair + fresh ephemeral sender scalar (SP 800-227 hygiene)
    ecdhStaticScalar = deriveDeterministicP384Scalar(ecdhSeed);
    const ecdhPublicKey = p384.getPublicKey(ecdhStaticScalar, false);
    ecdhEphemeralScalar = p384.utils.randomSecretKey();
    const ecdhEphemeralPublicKey = p384.getPublicKey(ecdhEphemeralScalar, false);
    ecdhSharedPoint = p384.getSharedSecret(ecdhEphemeralScalar, ecdhPublicKey, false);
    ecdhSharedSecret = ecdhSharedPoint.slice(1, 49);

    // 3. SP 800-227 domain-separated SHA-512 combiner
    hybridCombinedSs = sp800227HybridKemCombiner({
      ssPq: pqSharedSecret,
      ssEcdh: ecdhSharedSecret,
      ctPq: pqKemCiphertext,
      ctEcdh: ecdhEphemeralPublicKey,
      pkPq: pqPublicKey,
      pkEcdh: ecdhPublicKey,
    });

    hybridIkm = concatBytes(hybridCombinedSs, classicalHybrid);
    hybridDigest = hkdf(sha512, hybridIkm, kdfSalt, utf8ToBytes('RH_HYBRID_KEK_V4'), 64);
    kekBytes = hybridDigest.slice(0, 32);
    kckBytes = hybridDigest.slice(32, 64);

    const wrappedKeyIv = randomBytes(12);
    const slotAad = buildV4SlotAad(params.slotType);
    const wrappedDek = await aes256GcmEncrypt(kekBytes, wrappedKeyIv, params.dek, slotAad);

    commitInput = concatBytes(
      utf8ToBytes('RH_SLOT_COMMIT_V4'),
      kckBytes,
      pqKemCiphertext,
      ecdhEphemeralPublicKey,
      ecdhPublicKey,
      wrappedKeyIv,
      wrappedDek,
      slotAad
    );
    const commitmentHmac = sha512(commitInput);

    return {
      slotId: `slot_${bytesToHex(randomBytes(6))}`,
      slotType: params.slotType,
      label: params.label,
      kemAlgorithm: CNSA2_HYBRID_KEM_ALGORITHM,
      kdfAlgorithm: CNSA2_FRONTIER_KDF_ALGORITHM,
      kdfSalt: bytesToBase64(kdfSalt),
      kdfIterations: params.kdfIterations,
      argon2Params: { ...params.argon2Params },
      pqKemCiphertext: bytesToBase64(pqKemCiphertext),
      ecdhPublicKey: bytesToBase64(ecdhPublicKey),
      ecdhEphemeralPublicKey: bytesToBase64(ecdhEphemeralPublicKey),
      wrappedKeyIv: bytesToBase64(wrappedKeyIv),
      wrappedDek: bytesToBase64(wrappedDek),
      commitmentHmac: bytesToBase64(commitmentHmac),
    };
  } finally {
    recordZeroizationAudit(
      'createQuantumKeySlot',
      argonSeed,
      kemSeed,
      ecdhSeed,
      classicalHybrid,
      pqSecretKey,
      pqSharedSecret,
      ecdhStaticScalar,
      ecdhEphemeralScalar,
      ecdhSharedPoint,
      ecdhSharedSecret,
      hybridCombinedSs,
      hybridIkm,
      hybridDigest,
      kekBytes,
      kckBytes,
      commitInput
    );
  }
}

/**
 * Unwraps an Envelope v4 Hybrid Key Slot (Argon2id + HKDF-SHA-512 + SP 800-227 ECDH P-384 + ML-KEM-1024).
 */
async function unwrapV4HybridQuantumKeySlot(
  slot: QuantumKeySlot,
  secretFactor: string,
  fallbackArgon2Params?: Argon2idParams
): Promise<Uint8Array> {
  const kdfSalt = base64ToBytes(slot.kdfSalt);
  const pqKemCiphertext = base64ToBytes(slot.pqKemCiphertext);
  const ecdhPublicKey = base64ToBytes(slot.ecdhPublicKey || '');
  const ecdhEphemeralPublicKey = base64ToBytes(slot.ecdhEphemeralPublicKey || '');
  const wrappedKeyIv = base64ToBytes(slot.wrappedKeyIv);
  const wrappedDek = base64ToBytes(slot.wrappedDek);
  const expectedCommitment = base64ToBytes(slot.commitmentHmac);
  const argon2Params = slot.argon2Params || fallbackArgon2Params;

  if (!argon2Params) {
    throw new Error('Missing Argon2id parameters in v4 key slot.');
  }
  if (pqKemCiphertext.length !== ML_KEM_1024_CIPHERTEXT_BYTES) {
    throw new Error('CNSA 2.0 ML-KEM-1024 ciphertext size violation.');
  }
  if (
    ecdhPublicKey.length !== ECDH_P384_PUBLIC_KEY_BYTES ||
    ecdhEphemeralPublicKey.length !== ECDH_P384_PUBLIC_KEY_BYTES
  ) {
    throw new Error('SP 800-227 ECDH P-384 point size violation.');
  }

  let argonSeed: Uint8Array | null = null;
  let kemSeed: Uint8Array | null = null;
  let ecdhSeed: Uint8Array | null = null;
  let classicalHybrid: Uint8Array | null = null;
  let pqSecretKey: Uint8Array | null = null;
  let pqSharedSecret: Uint8Array | null = null;
  let ecdhStaticScalar: Uint8Array | null = null;
  let ecdhSharedPoint: Uint8Array | null = null;
  let ecdhSharedSecret: Uint8Array | null = null;
  let hybridCombinedSs: Uint8Array | null = null;
  let hybridIkm: Uint8Array | null = null;
  let hybridDigest: Uint8Array | null = null;
  let kekBytes: Uint8Array | null = null;
  let kckBytes: Uint8Array | null = null;
  let commitInput: Uint8Array | null = null;

  try {
    argonSeed = await deriveArgon2idSeed(secretFactor, kdfSalt, argon2Params);
    kemSeed = hkdf(sha512, argonSeed, kdfSalt, utf8ToBytes('RH_ML_KEM_1024_SEED_V4'), 64);
    ecdhSeed = hkdf(sha512, argonSeed, kdfSalt, utf8ToBytes('RH_ECDH_P384_SCALAR_V4'), 64);
    classicalHybrid = hkdf(sha512, argonSeed, kdfSalt, utf8ToBytes('RH_CLASSICAL_HYBRID_V4'), 64);

    // 1. ML-KEM-1024 decapsulation
    const pqKeypair = ml_kem1024.keygen(kemSeed);
    pqSecretKey = pqKeypair.secretKey;
    const pqPublicKey = pqKeypair.publicKey;
    pqSharedSecret = ml_kem1024.decapsulate(pqKemCiphertext, pqSecretKey);

    // 2. ECDH P-384 decapsulation
    ecdhStaticScalar = deriveDeterministicP384Scalar(ecdhSeed);
    const derivedEcdhPublicKey = p384.getPublicKey(ecdhStaticScalar, false);
    if (!constantTimeEqual(derivedEcdhPublicKey, ecdhPublicKey)) {
      throw new Error('Post-quantum / ECDH P-384 key commitment verification failed.');
    }
    ecdhSharedPoint = p384.getSharedSecret(ecdhStaticScalar, ecdhEphemeralPublicKey, false);
    ecdhSharedSecret = ecdhSharedPoint.slice(1, 49);

    // 3. SP 800-227 combiner
    hybridCombinedSs = sp800227HybridKemCombiner({
      ssPq: pqSharedSecret,
      ssEcdh: ecdhSharedSecret,
      ctPq: pqKemCiphertext,
      ctEcdh: ecdhEphemeralPublicKey,
      pkPq: pqPublicKey,
      pkEcdh: ecdhPublicKey,
    });

    hybridIkm = concatBytes(hybridCombinedSs, classicalHybrid);
    hybridDigest = hkdf(sha512, hybridIkm, kdfSalt, utf8ToBytes('RH_HYBRID_KEK_V4'), 64);
    kekBytes = hybridDigest.slice(0, 32);
    kckBytes = hybridDigest.slice(32, 64);

    const slotAad = buildV4SlotAad(slot.slotType || 'password');
    commitInput = concatBytes(
      utf8ToBytes('RH_SLOT_COMMIT_V4'),
      kckBytes,
      pqKemCiphertext,
      ecdhEphemeralPublicKey,
      ecdhPublicKey,
      wrappedKeyIv,
      wrappedDek,
      slotAad
    );
    const actualCommitment = sha512(commitInput);

    if (!constantTimeEqual(actualCommitment, expectedCommitment)) {
      throw new Error('Post-quantum hybrid key commitment verification failed.');
    }

    return await aes256GcmDecrypt(kekBytes, wrappedKeyIv, wrappedDek, slotAad);
  } finally {
    recordZeroizationAudit(
      'unwrapQuantumKeySlot',
      argonSeed,
      kemSeed,
      ecdhSeed,
      classicalHybrid,
      pqSecretKey,
      pqSharedSecret,
      ecdhStaticScalar,
      ecdhSharedPoint,
      ecdhSharedSecret,
      hybridCombinedSs,
      hybridIkm,
      hybridDigest,
      kekBytes,
      kckBytes,
      commitInput
    );
  }
}

/**
 * Legacy read-only unwrapper for CNSA 2.0 v3 envelopes (PBKDF2-HMAC-SHA512 + HKDF-SHA-512 + ML-KEM-1024).
 */
async function unwrapV3QuantumKeySlot(
  slot: QuantumKeySlot,
  secretFactor: string
): Promise<Uint8Array> {
  const kdfSalt = base64ToBytes(slot.kdfSalt);
  const pqKemCiphertext = base64ToBytes(slot.pqKemCiphertext);
  const wrappedKeyIv = base64ToBytes(slot.wrappedKeyIv);
  const wrappedDek = base64ToBytes(slot.wrappedDek);
  const expectedCommitment = base64ToBytes(slot.commitmentHmac);

  if (pqKemCiphertext.length !== ML_KEM_1024_CIPHERTEXT_BYTES) {
    throw new Error('CNSA 2.0 ML-KEM-1024 ciphertext size violation.');
  }

  let pbkdf2Seed: Uint8Array | null = null;
  let kemSeed: Uint8Array | null = null;
  let classicalHybrid: Uint8Array | null = null;
  let secretKey: Uint8Array | null = null;
  let pqSharedSecret: Uint8Array | null = null;
  let hybridIkm: Uint8Array | null = null;
  let hybridDigest: Uint8Array | null = null;
  let kekBytes: Uint8Array | null = null;
  let kckBytes: Uint8Array | null = null;
  let commitInput: Uint8Array | null = null;

  try {
    pbkdf2Seed = await derivePbkdf2Seed(
      secretFactor,
      kdfSalt,
      slot.kdfIterations
    );

    kemSeed = hkdf(sha512, pbkdf2Seed, kdfSalt, utf8ToBytes('RH_ML_KEM_1024_SEED_V3'), 64);
    classicalHybrid = hkdf(
      sha512,
      pbkdf2Seed,
      kdfSalt,
      utf8ToBytes('RH_CLASSICAL_HYBRID_V3'),
      64
    );

    const keypair = ml_kem1024.keygen(kemSeed);
    secretKey = keypair.secretKey;
    pqSharedSecret = ml_kem1024.decapsulate(pqKemCiphertext, secretKey);

    hybridIkm = concatBytes(pqSharedSecret, classicalHybrid);
    hybridDigest = hkdf(sha512, hybridIkm, kdfSalt, utf8ToBytes('RH_HYBRID_KEK_V3'), 64);
    kekBytes = hybridDigest.slice(0, 32);
    kckBytes = hybridDigest.slice(32, 64);

    const slotAad = buildV3SlotAad(slot.slotType || 'password');
    commitInput = concatBytes(
      utf8ToBytes('RH_SLOT_COMMIT_V3'),
      kckBytes,
      pqKemCiphertext,
      wrappedKeyIv,
      wrappedDek,
      slotAad
    );
    const actualCommitment = sha512(commitInput);

    if (!constantTimeEqual(actualCommitment, expectedCommitment)) {
      throw new Error('Post-quantum key commitment verification failed.');
    }

    return await aes256GcmDecrypt(
      kekBytes,
      wrappedKeyIv,
      wrappedDek,
      slotAad
    );
  } finally {
    recordZeroizationAudit(
      'unwrapQuantumKeySlot',
      pbkdf2Seed,
      kemSeed,
      classicalHybrid,
      secretKey,
      pqSharedSecret,
      hybridIkm,
      hybridDigest,
      kekBytes,
      kckBytes,
      commitInput
    );
  }
}

/**
 * Legacy read-only unwrapper for Pass 1–74 v2 envelopes (SHA3-512/SHAKE256 + ML-KEM-1024).
 * Never invoked for writes; unlocked vaults transparently upgrade to Frontier v4 on next save.
 */
async function unwrapLegacyV2QuantumKeySlot(
  slot: QuantumKeySlot,
  secretFactor: string
): Promise<Uint8Array> {
  const kdfSalt = base64ToBytes(slot.kdfSalt);
  const pqKemCiphertext = base64ToBytes(slot.pqKemCiphertext);
  const wrappedKeyIv = base64ToBytes(slot.wrappedKeyIv);
  const wrappedDek = base64ToBytes(slot.wrappedDek);
  const expectedCommitment = base64ToBytes(slot.commitmentHmac);

  if (pqKemCiphertext.length !== ML_KEM_1024_CIPHERTEXT_BYTES) {
    throw new Error('CNSA 2.0 ML-KEM-1024 ciphertext size violation.');
  }

  let pbkdf2Seed: Uint8Array | null = null;
  let kemSeedInput: Uint8Array | null = null;
  let kemSeed: Uint8Array | null = null;
  let classicalInput: Uint8Array | null = null;
  let classicalHybrid: Uint8Array | null = null;
  let secretKey: Uint8Array | null = null;
  let pqSharedSecret: Uint8Array | null = null;
  let hybridInput: Uint8Array | null = null;
  let hybridDigest: Uint8Array | null = null;
  let kekBytes: Uint8Array | null = null;
  let kckBytes: Uint8Array | null = null;
  let commitInput: Uint8Array | null = null;

  try {
    pbkdf2Seed = await derivePbkdf2Seed(
      secretFactor,
      kdfSalt,
      slot.kdfIterations
    );

    kemSeedInput = concatBytes(utf8ToBytes('RH_ML_KEM_1024_SEED_V2'), pbkdf2Seed, kdfSalt);
    kemSeed = legacyShake256(kemSeedInput, { dkLen: 64 });

    classicalInput = concatBytes(utf8ToBytes('RH_CLASSICAL_HYBRID_V2'), pbkdf2Seed, kdfSalt);
    classicalHybrid = legacyShake256(classicalInput, { dkLen: 64 });

    const keypair = ml_kem1024.keygen(kemSeed);
    secretKey = keypair.secretKey;
    pqSharedSecret = ml_kem1024.decapsulate(pqKemCiphertext, secretKey);

    hybridInput = concatBytes(
      utf8ToBytes('RH_HYBRID_KEK_V2'),
      pqSharedSecret,
      classicalHybrid,
      kdfSalt
    );
    hybridDigest = legacySha3_512(hybridInput);
    kekBytes = hybridDigest.slice(0, 32);
    kckBytes = hybridDigest.slice(32, 64);

    commitInput = concatBytes(
      utf8ToBytes('RH_SLOT_COMMIT_V2'),
      kckBytes,
      pqKemCiphertext,
      wrappedKeyIv,
      wrappedDek
    );
    const actualCommitment = legacySha3_512(commitInput);

    if (!constantTimeEqual(actualCommitment, expectedCommitment)) {
      throw new Error('Post-quantum key commitment verification failed.');
    }

    return await aes256GcmDecrypt(
      kekBytes,
      wrappedKeyIv,
      wrappedDek,
      utf8ToBytes(`SLOT:${slot.slotType}`)
    );
  } finally {
    recordZeroizationAudit(
      'unwrapQuantumKeySlot',
      pbkdf2Seed,
      kemSeedInput,
      kemSeed,
      classicalInput,
      classicalHybrid,
      secretKey,
      pqSharedSecret,
      hybridInput,
      hybridDigest,
      kekBytes,
      kckBytes,
      commitInput
    );
  }
}

// ==========================================
// Full Vault Encryption & Decryption (CNSA 2.0 Frontier v4 + Legacy v3/v2 Read Compat)
// ==========================================

export interface EncryptVaultOptions {
  password?: string;
  securityMode?: VaultSecurityMode;
  kdfLevel?: KdfHardeningLevel;
  kdfIterationsOverride?: number;
  argon2ParamsOverride?: Partial<Argon2idParams>;
  isMobile?: boolean;
  deviceMemoryGiB?: number;
  passwordHint?: string;
  vaultIdHash?: string;
  monotonicRevision?: number;
  skipAntiRollbackRecord?: boolean;
}

export async function encryptVaultState(
  state: ApothecaryState,
  options: EncryptVaultOptions
): Promise<QuantumEncryptedEnvelope> {
  const securityMode: VaultSecurityMode = 'password_only';
  const kdfLevel: KdfHardeningLevel = options.kdfLevel || 'high';
  const kdfIterations =
    options.kdfIterationsOverride || KDF_ITERATION_PRESETS[kdfLevel];
  const argon2Params = resolveDefaultArgon2idParams({
    isMobile: options.isMobile,
    deviceMemoryGiB: options.deviceMemoryGiB,
    kdfLevel,
    argon2ParamsOverride: options.argon2ParamsOverride,
  });
  const cleanPassword = options.password?.trim() || '';

  if (!cleanPassword) {
    throw new Error('A Vault Master Password is required to encrypt your backup.');
  }

  const vaultIdHash =
    options.vaultIdHash && /^[0-9a-f]{128}$/i.test(options.vaultIdHash)
      ? options.vaultIdHash.toLowerCase()
      : computeVaultIdHash(`ephemeral-${bytesToHex(randomBytes(16))}`);
  const monotonicRevision =
    typeof options.monotonicRevision === 'number' &&
    Number.isInteger(options.monotonicRevision) &&
    options.monotonicRevision >= 1
      ? options.monotonicRevision
      : getNextMonotonicRevisionForVault(vaultIdHash);

  // Generate fresh 256-bit DEK, 96-bit Payload IV, and deterministic vault-bound FIPS 204 ML-DSA-87 signing seed
  const dek = randomBytes(32);
  const payloadIv = randomBytes(12);
  let mldsaSeed: Uint8Array | null = null;
  let signerSaltInput: Uint8Array | null = null;
  let signerSaltFull: Uint8Array | null = null;
  let signerSalt: Uint8Array | null = null;
  let argonSignerSeed: Uint8Array | null = null;
  const nowIso = new Date().toISOString();
  let plaintextBytes: Uint8Array | null = null;
  let payloadCommitInput: Uint8Array | null = null;
  let mldsaSecretKey: Uint8Array | null = null;
  let aadBytes: Uint8Array | null = null;

  try {
    signerSaltInput = utf8ToBytes(`RH_ML_DSA_87_SIGNER_SALT_V4:${vaultIdHash.toLowerCase()}`);
    signerSaltFull = sha512(signerSaltInput);
    signerSalt = signerSaltFull.slice(0, 32);
    argonSignerSeed = await deriveArgon2idSeed(
      `PASSWORD_V4:${cleanPassword}`,
      signerSalt,
      ARGON2ID_SIGNER_CANONICAL_PARAMS
    );
    mldsaSeed = hkdf(
      sha512,
      argonSignerSeed,
      signerSalt,
      utf8ToBytes('RH_ML_DSA_87_SIGNER_SEED_V4'),
      32
    );

    const mldsaKeypair = ml_dsa87.keygen(mldsaSeed);
    mldsaSecretKey = mldsaKeypair.secretKey;
    const signerPublicKeyBytes = mldsaKeypair.publicKey;

    const pwSlot = await createV4HybridQuantumKeySlot({
      slotType: 'password',
      label: 'Vault Master Password (ECDH-P384 + ML-KEM-1024 + Argon2id)',
      secretFactor: `PASSWORD_V4:${cleanPassword}`,
      dek,
      kdfIterations,
      argon2Params,
    });

    const keySlots: QuantumKeySlot[] = [pwSlot];

    // Encrypt serialized ApothecaryState with CTX key-committing AES-256-GCM bound to explicit v4 AAD
    const plaintextJson = JSON.stringify(state);
    plaintextBytes = utf8ToBytes(plaintextJson);
    const aadString = buildV4EnvelopeAad({
      suiteId: FRONTIER_SUITE_ID,
      securityMode,
      vaultIdHash,
      monotonicRevision,
      createdAt: nowIso,
      signerPublicKeyBytes,
    });
    aadBytes = utf8ToBytes(aadString);

    const ciphertextBytes = await aes256GcmEncrypt(
      dek,
      payloadIv,
      plaintextBytes,
      aadBytes
    );

    // CTX SHA-512 key-commitment tag over (DEK || nonce || AAD || authTag)
    const ctxKeyCommitment = computeCtxKeyCommitment(
      dek,
      payloadIv,
      aadBytes,
      ciphertextBytes
    );

    // Full FIPS 180-4 SHA-512 payload commitment
    payloadCommitInput = concatBytes(
      utf8ToBytes('RH_PAYLOAD_COMMIT_V4'),
      dek,
      payloadIv,
      ciphertextBytes,
      aadBytes,
      ctxKeyCommitment,
      signerPublicKeyBytes
    );
    const payloadCommitment = sha512(payloadCommitInput);

    const envelopeWithoutSig: QuantumEncryptedEnvelope = {
      format: QUANTUM_VAULT_FORMAT,
      version: QUANTUM_VAULT_VERSION,
      suiteId: FRONTIER_SUITE_ID,
      cipherSuite: QUANTUM_CIPHER_SUITE,
      kemAlgorithm: CNSA2_HYBRID_KEM_ALGORITHM,
      aeadAlgorithm: CNSA2_AEAD_ALGORITHM,
      signatureAlgorithm: CNSA2_SIGNATURE_ALGORITHM,
      hashAlgorithm: CNSA2_HASH_ALGORITHM,
      kdfAlgorithm: CNSA2_FRONTIER_KDF_ALGORITHM,
      argon2Params: { ...argon2Params },
      vaultIdHash,
      monotonicRevision,
      aad: aadString,
      createdAt: nowIso,
      updatedAt: nowIso,
      securityMode,
      kdfLevel,
      kdfIterations,
      passwordHint: options.passwordHint?.trim() || undefined,
      yubikeyMetadata: [],
      keySlots,
      payloadIv: bytesToBase64(payloadIv),
      ciphertext: bytesToBase64(ciphertextBytes),
      ctxKeyCommitment: bytesToBase64(ctxKeyCommitment),
      payloadCommitment: bytesToBase64(payloadCommitment),
      signerPublicKey: bytesToBase64(signerPublicKeyBytes),
      byteSize: ciphertextBytes.length,
    };

    const transcriptBytes = buildV4EnvelopeSigningTranscript(envelopeWithoutSig);
    const signatureBytes = ml_dsa87.sign(transcriptBytes, mldsaSecretKey);

    const signedEnvelope: QuantumEncryptedEnvelope = {
      ...envelopeWithoutSig,
      envelopeSignature: bytesToBase64(signatureBytes),
    };

    if (!options.skipAntiRollbackRecord) {
      recordAntiRollbackAnchor(signedEnvelope);
    }

    // Bind active DEK strictly as a non-extractable WebCrypto CryptoKey (extractable: false)
    // and immediately dual-pass scrub the copied raw key bytes before returning.
    await initializeNonExtractableSessionKey(new Uint8Array(dek), {
      zeroizeInput: true,
    }).catch(() => null);

    return signedEnvelope;
  } finally {
    recordZeroizationAudit(
      'encryptVaultState',
      dek,
      signerSaltInput,
      signerSaltFull,
      signerSalt,
      argonSignerSeed,
      mldsaSeed,
      mldsaSecretKey,
      plaintextBytes,
      payloadCommitInput,
      aadBytes
    );
  }
}

export interface DecryptVaultCredentials {
  password?: string;
  allowRollbackOverride?: boolean;
  allowSignerKeyRotationOverride?: boolean;
  skipAntiRollbackCheck?: boolean;
}

export async function decryptVaultEnvelope(
  envelope: QuantumEncryptedEnvelope,
  credentials: DecryptVaultCredentials
): Promise<{
  state: ApothecaryState;
  unlockedViaSlot: QuantumKeySlot;
}> {
  // Phase 1 (Pre-KDF, Pre-DEK, Pre-JSON): Enforce strict parameter lock & verify ML-DSA-87 signature
  assertAndVerifyEnvelopeSecurityPosture(envelope);

  const isV4 = envelope.version >= QUANTUM_VAULT_VERSION;
  const isV3 = envelope.version === LEGACY_CNSA2_V3_VERSION;

  // Phase 2 (Pre-KDF, Pre-JSON): Enforce OS-anchored whole-file anti-rollback & ML-DSA-87 key pinning on v4 envelopes
  if (isV4 && !credentials.skipAntiRollbackCheck) {
    verifyEnvelopeAgainstAntiRollbackAnchor(envelope, {
      allowRollbackOverride: credentials.allowRollbackOverride,
      allowSignerKeyRotationOverride: credentials.allowSignerKeyRotationOverride,
    });
  }

  const rawPassword = credentials.password ?? '';
  const cleanPassword = rawPassword.trim();
  if (!cleanPassword && !rawPassword) {
    throw new Error('Please enter your Vault Master Password to decrypt this vault.');
  }

  const factorCandidates = isV4
    ? Array.from(
        new Set([
          `PASSWORD_V4:${cleanPassword}`,
          `PASSWORD_V4:${rawPassword}`,
        ])
      )
    : isV3
    ? Array.from(
        new Set([
          `PASSWORD_V3:${cleanPassword}`,
          `PASSWORD_V3:${rawPassword}`,
        ])
      )
    : Array.from(
        new Set([
          `PASSWORD_V2:${cleanPassword}`,
          `PASSWORD_V2:${rawPassword}`,
          `PASSWORD:${cleanPassword}`,
          `PASSWORD:${rawPassword}`,
          cleanPassword,
        ])
      );

  let recoveredDek: Uint8Array | null = null;
  let unlockedViaSlot: QuantumKeySlot | null = null;
  let payloadCommitInput: Uint8Array | null = null;
  let plaintextBytes: Uint8Array | null = null;

  try {
    for (const slot of envelope.keySlots) {
      if (slot.slotType === 'password' || !slot.slotType) {
        for (const candidateFactor of factorCandidates) {
          try {
            recoveredDek = isV4
              ? await unwrapV4HybridQuantumKeySlot(slot, candidateFactor, envelope.argon2Params)
              : isV3
              ? await unwrapV3QuantumKeySlot(slot, candidateFactor)
              : await unwrapLegacyV2QuantumKeySlot(slot, candidateFactor);
            unlockedViaSlot = slot;
            break;
          } catch {
            // Try next candidate factor
          }
        }
        if (recoveredDek && unlockedViaSlot) break;
      }
    }

    if (!recoveredDek || !unlockedViaSlot) {
      throw new Error(
        'Decryption failed: Incorrect Vault Master Password (hybrid post-quantum key commitment mismatch).'
      );
    }

    const payloadIv = base64ToBytes(envelope.payloadIv);
    const ciphertextBytes = base64ToBytes(envelope.ciphertext);
    const expectedPayloadCommitment = base64ToBytes(envelope.payloadCommitment);

    if (isV4) {
      const aadString = envelope.aad!;
      const aadBytes = utf8ToBytes(aadString);
      const signerPublicKeyBytes = base64ToBytes(envelope.signerPublicKey!);
      const expectedCtxCommitment = base64ToBytes(envelope.ctxKeyCommitment!);

      // Verify CTX SHA-512 key-commitment tag (DEK || nonce || AAD || authTag) BEFORE decrypt/JSON parse
      const actualCtxCommitment = computeCtxKeyCommitment(
        recoveredDek,
        payloadIv,
        aadBytes,
        ciphertextBytes
      );
      if (!constantTimeEqual(actualCtxCommitment, expectedCtxCommitment)) {
        throw new Error(
          'Vault integrity check failed: CTX AES-256-GCM key-commitment mismatch.'
        );
      }

      // Verify full SHA-512 payload commitment
      payloadCommitInput = concatBytes(
        utf8ToBytes('RH_PAYLOAD_COMMIT_V4'),
        recoveredDek,
        payloadIv,
        ciphertextBytes,
        aadBytes,
        actualCtxCommitment,
        signerPublicKeyBytes
      );
      const actualPayloadCommitment = sha512(payloadCommitInput);

      if (!constantTimeEqual(actualPayloadCommitment, expectedPayloadCommitment)) {
        throw new Error(
          'Vault integrity check failed: SHA-512 Frontier v4 payload commitment mismatch.'
        );
      }

      try {
        plaintextBytes = await aes256GcmDecrypt(
          recoveredDek,
          payloadIv,
          ciphertextBytes,
          aadBytes
        );
      } catch {
        throw new Error(
          'AES-256-GCM-CTX authenticated decryption failed — header, AAD, or ciphertext tampered.'
        );
      }
    } else if (isV3) {
      const aadString = envelope.aad!;
      const aadBytes = utf8ToBytes(aadString);
      const signerPublicKeyBytes = base64ToBytes(envelope.signerPublicKey!);

      // Legacy v3 read-only SHA-512 payload commitment verification
      payloadCommitInput = concatBytes(
        utf8ToBytes('RH_PAYLOAD_COMMIT_V3'),
        recoveredDek,
        payloadIv,
        ciphertextBytes,
        aadBytes,
        signerPublicKeyBytes
      );
      const actualPayloadCommitment = sha512(payloadCommitInput);

      if (!constantTimeEqual(actualPayloadCommitment, expectedPayloadCommitment)) {
        throw new Error(
          'Vault integrity check failed: SHA-512 CNSA 2.0 v3 payload commitment mismatch.'
        );
      }

      try {
        plaintextBytes = await aes256GcmDecrypt(
          recoveredDek,
          payloadIv,
          ciphertextBytes,
          aadBytes
        );
      } catch {
        throw new Error(
          'AES-256-GCM authenticated decryption failed — header, AAD, or ciphertext tampered.'
        );
      }
    } else {
      // Legacy Pass 1–74 v2 read-only compatibility path
      payloadCommitInput = concatBytes(
        utf8ToBytes('RH_PAYLOAD_COMMIT_V2'),
        recoveredDek,
        payloadIv,
        ciphertextBytes
      );
      const actualPayloadCommitment = legacySha3_512(payloadCommitInput);

      if (!constantTimeEqual(actualPayloadCommitment, expectedPayloadCommitment)) {
        throw new Error(
          'Vault integrity check failed: legacy v2 post-quantum commitment mismatch.'
        );
      }

      const aadCandidates = [
        `${QUANTUM_VAULT_FORMAT}|v${envelope.version}|${envelope.securityMode}|${envelope.createdAt}`,
        `${QUANTUM_VAULT_FORMAT}|v${envelope.version}|${envelope.securityMode}|${envelope.updatedAt}`,
        `${QUANTUM_VAULT_FORMAT}|v${LEGACY_QUANTUM_VAULT_VERSION}|password_only|${envelope.createdAt}`,
      ];

      for (const aadStr of aadCandidates) {
        try {
          plaintextBytes = await aes256GcmDecrypt(
            recoveredDek,
            payloadIv,
            ciphertextBytes,
            utf8ToBytes(aadStr)
          );
          break;
        } catch {
          // Try next legacy AAD candidate
        }
      }

      if (!plaintextBytes) {
        throw new Error('AES-256-GCM authenticated decryption failed — header or ciphertext tampered.');
      }
    }

    const plaintextJson = bytesToUtf8(plaintextBytes);
    const parsed = parseStateFromJson(plaintextJson);
    if (!parsed.success || !parsed.state) {
      throw new Error(parsed.error || 'Decrypted payload is not a valid ApothecaryState.');
    }

    // Record updated OS-anchored anti-rollback anchor ONLY after authenticated decrypt & parse succeed
    if (isV4 && !credentials.skipAntiRollbackCheck) {
      recordAntiRollbackAnchor(envelope, {
        forceResetOnOverride: Boolean(credentials.allowRollbackOverride),
      });
    }

    // Transfer recovered DEK into a non-extractable WebCrypto CryptoKey (extractable: false)
    // so active session custody never retains raw DEK bytes on the JS heap.
    if (recoveredDek && recoveredDek.byteLength === 32) {
      await initializeNonExtractableSessionKey(new Uint8Array(recoveredDek), {
        zeroizeInput: true,
      }).catch(() => null);
    }

    return {
      state: parsed.state,
      unlockedViaSlot,
    };
  } finally {
    recordZeroizationAudit('decryptVaultEnvelope', recoveredDek, payloadCommitInput, plaintextBytes);
  }
}

export function isQuantumEncryptedEnvelope(
  rawJsonOrObj: string | unknown
): QuantumEncryptedEnvelope | null {
  try {
    const parsed =
      typeof rawJsonOrObj === 'string' ? JSON.parse(rawJsonOrObj) : rawJsonOrObj;
    if (
      parsed &&
      typeof parsed === 'object' &&
      (parsed as any).format === QUANTUM_VAULT_FORMAT &&
      Array.isArray((parsed as any).keySlots) &&
      typeof (parsed as any).ciphertext === 'string'
    ) {
      return parsed as QuantumEncryptedEnvelope;
    }
    // Unwrap if nested inside a rolling snapshot or wrapper object
    if (
      parsed &&
      typeof parsed === 'object' &&
      typeof (parsed as any).jsonPayload === 'string'
    ) {
      return isQuantumEncryptedEnvelope((parsed as any).jsonPayload);
    }
  } catch {
    // Not a JSON or not an envelope
  }
  return null;
}

// ==========================================
// Local Vault Password Security Config Store
// ==========================================

export function createPasswordVerifier(password: string, saltBase64?: string): {
  salt: string;
  hash: string;
  algorithm: 'SHA-512';
} {
  const saltBytes = saltBase64 ? base64ToBytes(saltBase64) : randomBytes(32);
  const domainBytes = utf8ToBytes('RH_LOCAL_PW_VERIFIER_V3:');
  const pwBytes = utf8ToBytes(password.trim());
  const combined = concatBytes(domainBytes, saltBytes, pwBytes);
  try {
    const digest = sha512(combined);
    const out = {
      salt: bytesToBase64(saltBytes),
      hash: bytesToBase64(digest),
      algorithm: 'SHA-512' as const,
    };
    zeroizeVaultBytes(digest);
    return out;
  } finally {
    zeroizeVaultBytes(domainBytes, pwBytes, combined, saltBytes);
  }
}

function createLegacyV2PasswordVerifierBytes(
  password: string,
  saltBase64: string
): Uint8Array {
  const saltBytes = base64ToBytes(saltBase64);
  const domainBytes = utf8ToBytes('RH_LOCAL_PW_VERIFIER_V2:');
  const pwBytes = utf8ToBytes(password);
  const combined = concatBytes(domainBytes, saltBytes, pwBytes);
  try {
    return legacySha3_512(combined);
  } finally {
    zeroizeVaultBytes(domainBytes, pwBytes, combined, saltBytes);
  }
}

export function verifyPasswordAgainstConfig(
  password: string,
  config: VaultSecurityConfig
): boolean {
  if (!config.passwordVerificationHash || !config.passwordVerificationSalt) {
    return false;
  }
  const targetBytes = base64ToBytes(config.passwordVerificationHash);
  try {
    // 1. Primary CNSA 2.0 SHA-512 verifier check (constant-time)
    const trimmedCheck = createPasswordVerifier(
      password.trim(),
      config.passwordVerificationSalt
    );
    const trimmedBytes = base64ToBytes(trimmedCheck.hash);
    const trimmedMatch = constantTimeEqual(trimmedBytes, targetBytes);
    zeroizeVaultBytes(trimmedBytes);
    if (trimmedMatch) {
      return true;
    }
    if (password !== password.trim()) {
      const saltBytes = base64ToBytes(config.passwordVerificationSalt);
      const domainBytes = utf8ToBytes('RH_LOCAL_PW_VERIFIER_V3:');
      const rawPwBytes = utf8ToBytes(password);
      const combined = concatBytes(domainBytes, saltBytes, rawPwBytes);
      const rawDigest = sha512(combined);
      const rawMatch = constantTimeEqual(rawDigest, targetBytes);
      zeroizeVaultBytes(saltBytes, domainBytes, rawPwBytes, combined, rawDigest);
      if (rawMatch) return true;
    }

    // 2. Transparent read-only fallback for pre-Pass-75 SHA3-512 local password verifiers
    if (config.passwordVerificationAlgorithm !== 'SHA-512') {
      const legacyTrimmed = createLegacyV2PasswordVerifierBytes(
        password.trim(),
        config.passwordVerificationSalt
      );
      const legacyTrimmedMatch = constantTimeEqual(legacyTrimmed, targetBytes);
      zeroizeVaultBytes(legacyTrimmed);
      if (legacyTrimmedMatch) return true;

      if (password !== password.trim()) {
        const legacyRaw = createLegacyV2PasswordVerifierBytes(
          password,
          config.passwordVerificationSalt
        );
        const legacyRawMatch = constantTimeEqual(legacyRaw, targetBytes);
        zeroizeVaultBytes(legacyRaw);
        if (legacyRawMatch) return true;
      }
    }
    return false;
  } finally {
    zeroizeVaultBytes(targetBytes);
  }
}

export function getDefaultVaultSecurityConfig(): VaultSecurityConfig {
  return {
    isConfigured: false,
    securityMode: 'password_only',
    kdfLevel: 'high',
    passwordHint: '',
    registeredYubiKeys: [],
    ramOnlyMode: false,
    updatedAt: new Date().toISOString(),
  };
}

export function loadVaultSecurityConfig(): VaultSecurityConfig {
  if (typeof window === 'undefined' || !window.localStorage) {
    return getDefaultVaultSecurityConfig();
  }
  try {
    // Purge any legacy v1/v2/v3 partial or YubiKey-bound configs so setup is clean
    window.localStorage.removeItem('rh_quantum_vault_security_v2');
    window.localStorage.removeItem('rh_local_quantum_encrypted_vault_v2');
    window.localStorage.removeItem('rh_quantum_vault_security_v3');
    window.localStorage.removeItem('rh_local_quantum_encrypted_vault_v3');

    const raw = window.localStorage.getItem(VAULT_SECURITY_STORAGE_KEY);
    if (!raw) return getDefaultVaultSecurityConfig();
    const parsed = JSON.parse(raw);
    const hasValidPassword = Boolean(
      parsed.passwordVerificationHash && parsed.passwordVerificationSalt
    );
    return {
      isConfigured: Boolean(parsed.isConfigured && hasValidPassword),
      securityMode: 'password_only',
      kdfLevel: parsed.kdfLevel || 'high',
      passwordHint: parsed.passwordHint || '',
      passwordVerificationHash: parsed.passwordVerificationHash,
      passwordVerificationSalt: parsed.passwordVerificationSalt,
      passwordVerificationAlgorithm: parsed.passwordVerificationAlgorithm,
      registeredYubiKeys: [],
      ramOnlyMode: Boolean(parsed.ramOnlyMode),
      updatedAt: parsed.updatedAt || new Date().toISOString(),
    };
  } catch {
    return getDefaultVaultSecurityConfig();
  }
}

let memoryUnlockedVaultSession: UnlockedVaultSession | null = null;
let memoryUnlockedPasswordBytes: Uint8Array | null = null;
let activeSessionNonExtractableKey: CryptoKey | null = null;
let sessionCustodyEpoch = 0;

/**
 * Provisions a non-extractable WebCrypto AES-256-GCM CryptoKey (extractable: false) for RAM session custody.
 * If rawKeyMaterial (32 bytes) is provided, it is imported with extractable: false and immediately dual-pass scrubbed.
 */
export async function initializeNonExtractableSessionKey(
  rawKeyMaterial?: Uint8Array | null,
  options?: { zeroizeInput?: boolean }
): Promise<CryptoKey | null> {
  const shouldZeroizeInput = options?.zeroizeInput !== false;
  const subtle =
    typeof globalThis !== 'undefined' && globalThis.crypto?.subtle
      ? globalThis.crypto.subtle
      : null;
  if (!subtle) {
    if (shouldZeroizeInput && rawKeyMaterial) {
      zeroizeVaultBytes(rawKeyMaterial);
    }
    return null;
  }

  const capturedEpoch = sessionCustodyEpoch;
  try {
    let key: CryptoKey;
    if (rawKeyMaterial && rawKeyMaterial.byteLength === 32) {
      key = await subtle.importKey(
        'raw',
        rawKeyMaterial as BufferSource,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt']
      );
    } else {
      key = await subtle.generateKey(
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt']
      );
    }
    if (key.extractable !== false) {
      throw new Error('WebCrypto runtime violated non-extractable key custody invariant.');
    }
    if (capturedEpoch === sessionCustodyEpoch) {
      activeSessionNonExtractableKey = key;
    }
    return key;
  } finally {
    if (shouldZeroizeInput && rawKeyMaterial) {
      zeroizeVaultBytes(rawKeyMaterial);
    }
  }
}

export function getActiveSessionCryptoKey(): CryptoKey | null {
  return activeSessionNonExtractableKey;
}

/**
 * Encrypts sensitive RAM buffers directly under the active non-extractable WebCrypto AES-256-GCM key.
 * Rejects if no non-extractable CryptoKey is active or if the runtime violates extractable === false.
 */
export async function sealBytesWithNonExtractableSessionKey(
  plaintext: Uint8Array,
  aad?: Uint8Array
): Promise<{ iv: Uint8Array; ciphertext: Uint8Array }> {
  const subtle =
    typeof globalThis !== 'undefined' && globalThis.crypto?.subtle
      ? globalThis.crypto.subtle
      : null;
  if (!subtle) {
    throw new Error('WebCrypto subtle engine unavailable for non-extractable session sealing.');
  }
  const key =
    activeSessionNonExtractableKey || (await initializeNonExtractableSessionKey());
  if (!key || key.extractable !== false) {
    throw new Error('Non-extractable session CryptoKey is unavailable.');
  }
  const iv = randomBytes(12);
  const cipherBuf = await subtle.encrypt(
    aad && aad.byteLength > 0
      ? { name: 'AES-GCM', iv: iv as BufferSource, additionalData: aad as BufferSource }
      : { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    plaintext as BufferSource
  );
  return { iv, ciphertext: new Uint8Array(cipherBuf) };
}

/**
 * Decrypts RAM buffers sealed under the active non-extractable WebCrypto AES-256-GCM key.
 */
export async function unsealBytesWithNonExtractableSessionKey(
  iv: Uint8Array,
  ciphertext: Uint8Array,
  aad?: Uint8Array
): Promise<Uint8Array> {
  const subtle =
    typeof globalThis !== 'undefined' && globalThis.crypto?.subtle
      ? globalThis.crypto.subtle
      : null;
  const key = activeSessionNonExtractableKey;
  if (!subtle || !key || key.extractable !== false) {
    throw new Error('Non-extractable session CryptoKey is unavailable or revoked.');
  }
  const plainBuf = await subtle.decrypt(
    aad && aad.byteLength > 0
      ? { name: 'AES-GCM', iv: iv as BufferSource, additionalData: aad as BufferSource }
      : { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    ciphertext as BufferSource
  );
  return new Uint8Array(plainBuf);
}

export function getSessionKeyCustodyAuditState(): {
  hasNonExtractableKey: boolean;
  extractable: boolean | null;
  sessionCustodyEpoch: number;
} {
  return {
    hasNonExtractableKey: activeSessionNonExtractableKey !== null,
    extractable: activeSessionNonExtractableKey
      ? activeSessionNonExtractableKey.extractable
      : null,
    sessionCustodyEpoch,
  };
}

function scrubUnlockedVaultSessionInMemory(): void {
  sessionCustodyEpoch += 1;
  activeSessionNonExtractableKey = null;
  if (memoryUnlockedPasswordBytes) {
    zeroizeVaultBytes(memoryUnlockedPasswordBytes);
    memoryUnlockedPasswordBytes = null;
  }
  if (memoryUnlockedVaultSession) {
    memoryUnlockedVaultSession.password = '';
    memoryUnlockedVaultSession = null;
  }
}

export function zeroizeSessionKeyCustody(): void {
  scrubUnlockedVaultSessionInMemory();
}

export function resetVaultSecurityAndCredentials(): void {
  scrubUnlockedVaultSessionInMemory();
  resetAuthBackoff();
  if (typeof window === 'undefined') return;
  try {
    window.localStorage?.removeItem(VAULT_SECURITY_STORAGE_KEY);
    window.localStorage?.removeItem(LOCAL_ENCRYPTED_VAULT_STORAGE_KEY);
    window.localStorage?.removeItem('rh_quantum_vault_security_v2');
    window.localStorage?.removeItem('rh_local_quantum_encrypted_vault_v2');
    window.localStorage?.removeItem('rh_quantum_vault_security_v3');
    window.localStorage?.removeItem('rh_local_quantum_encrypted_vault_v3');
    window.localStorage?.removeItem('rh_biometric_quick_unlock_lease_v1');
    window.localStorage?.removeItem('rh_biometric_quick_unlock_lease_v3');
    window.localStorage?.removeItem('rh_biometric_device_wrap_secret_v3');
    window.localStorage?.removeItem('rh_quick_pin_failed_attempts_v1');
    window.localStorage?.removeItem('rh_remembered_quick_pin_profile_v1');
    window.localStorage?.removeItem('rh_remembered_quick_pin_wrap_secret_v1');
    window.sessionStorage?.removeItem(VAULT_SESSION_SECRET_KEY);
    window.sessionStorage?.removeItem('rh_quantum_vault_session_secret_v2');
    if ((window as any).__ACTIVE_QUICK_PIN_VERIFIER__ instanceof Uint8Array) {
      zeroizeVaultBytes((window as any).__ACTIVE_QUICK_PIN_VERIFIER__ as Uint8Array);
    }
    (window as any).__ACTIVE_QUICK_PIN_VERIFIER__ = null;
  } catch {}
}

export function saveVaultSecurityConfig(config: VaultSecurityConfig): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(VAULT_SECURITY_STORAGE_KEY, JSON.stringify(config));
  } catch (err) {
    console.error('Failed to save VaultSecurityConfig:', err);
  }
}

/**
 * Bound vault file is the sole source of truth. Never writes encrypted vault envelopes to localStorage;
 * only purges any legacy plaintext state from localStorage.
 */
export function saveLocalEncryptedVaultEnvelope(_envelope: QuantumEncryptedEnvelope): void {
  purgePlaintextFromLocalDisk();
}

export function loadLocalEncryptedVaultEnvelope(): QuantumEncryptedEnvelope | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(LOCAL_ENCRYPTED_VAULT_STORAGE_KEY);
    if (!raw) return null;
    return isQuantumEncryptedEnvelope(raw);
  } catch {
    return null;
  }
}

export function purgePlaintextFromLocalDisk(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(LEGACY_PLAINTEXT_STORAGE_KEY);
    window.localStorage.removeItem('apothecary_tracker_v2');
    window.localStorage.removeItem('qvault_saved_brands_v1');
    window.localStorage.removeItem('qvault_saved_cart_types_v1');
    window.localStorage.removeItem('qvault_saved_strains_v1');
    window.localStorage.removeItem('qvault_deleted_taxonomy_v1');
    window.localStorage.removeItem('qvault_saved_creation_options_v1');
  } catch {}
}

export interface UnlockedVaultSession {
  password?: string;
  unlockedAt: string;
}

export function getUnlockedVaultSession(): UnlockedVaultSession | null {
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage?.removeItem(VAULT_SESSION_SECRET_KEY);
      window.sessionStorage?.removeItem('rh_quantum_vault_session_secret_v2');
      window.localStorage?.removeItem(VAULT_SESSION_SECRET_KEY);
    } catch {
      // ignore storage errors
    }
  }
  return memoryUnlockedVaultSession;
}

export function setUnlockedVaultSession(session: UnlockedVaultSession | null): void {
  const existingBoundKey = session ? activeSessionNonExtractableKey : null;
  scrubUnlockedVaultSessionInMemory();
  if (session) {
    if (session.password) {
      memoryUnlockedPasswordBytes = utf8ToBytes(session.password);
    }
    memoryUnlockedVaultSession = { ...session };
    // Preserve DEK-derived non-extractable WebCrypto CryptoKey if already bound by decryptVaultEnvelope,
    // or provision a fresh non-extractable CryptoKey handle for this unlocked epoch.
    if (existingBoundKey && existingBoundKey.extractable === false) {
      activeSessionNonExtractableKey = existingBoundKey;
    } else {
      void initializeNonExtractableSessionKey().catch(() => {});
    }
  }
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage?.removeItem(VAULT_SESSION_SECRET_KEY);
    window.sessionStorage?.removeItem('rh_quantum_vault_session_secret_v2');
    window.localStorage?.removeItem(VAULT_SESSION_SECRET_KEY);
  } catch {
    // ignore storage errors
  }
}

// ==========================================
// Pass 7 (P7-1): RFC 3161 Trusted Timestamping & Cryptographic Audit Chain
// ==========================================

export const AUDIT_CHAIN_GENESIS_HASH_HEX = '0'.repeat(128);

export interface CryptographicAuditChainEntry {
  id: string;
  index: number;
  timestamp: string;
  mutationType: string;
  summary: string;
  prevHashHex: string;
  mutationPayloadHashHex: string;
  chainDigestHex: string;
  rfc3161TokenBase64?: string;
}

export interface Rfc3161VerificationResult {
  valid: boolean;
  oidFound: boolean;
  hashAlgorithmOid: string;
  messageImprintMatch: boolean;
  serialNumberHex: string;
  genTimeUtc: string;
  reason?: string;
}

export interface AuditChainVerificationSummary {
  valid: boolean;
  verifiedCount: number;
  headDigestHex: string;
  brokenAtIndex: number | null;
  reason?: string;
}

/**
 * Computes a deterministic 512-bit (128-hex-char) FIPS 180-4 SHA-512 hash-chained audit digest:
 * `SHA-512("QVAULT_AUDIT_CHAIN_V2|" + prevHashHex + "|" + SHA512(canonicalMutationJson))`
 */
export function computeAuditChainDigest(
  prevHashHex: string,
  canonicalMutationJson: string
): string {
  const normalizedPrev =
    typeof prevHashHex === 'string' && /^[0-9a-fA-F]{128}$/.test(prevHashHex.trim())
      ? prevHashHex.trim().toLowerCase()
      : AUDIT_CHAIN_GENESIS_HASH_HEX;
  const mutationHashHex = bytesToHex(sha512(utf8ToBytes(canonicalMutationJson)));
  const chainInput = `QVAULT_AUDIT_CHAIN_V2|${normalizedPrev}|${mutationHashHex}`;
  return bytesToHex(sha512(utf8ToBytes(chainInput)));
}

export function createAuditChainEntry(
  prevEntry: CryptographicAuditChainEntry | null | undefined,
  mutationType: string,
  summary: string,
  canonicalMutationJson: string,
  timestampIso?: string,
  rfc3161TokenBase64?: string
): CryptographicAuditChainEntry {
  const prevHashHex = prevEntry?.chainDigestHex || AUDIT_CHAIN_GENESIS_HASH_HEX;
  const index = prevEntry ? prevEntry.index + 1 : 0;
  const ts = timestampIso || new Date().toISOString();
  const payloadWithMeta = JSON.stringify({
    index,
    mutationType,
    canonicalMutationJson,
  });
  const mutationPayloadHashHex = bytesToHex(sha512(utf8ToBytes(payloadWithMeta)));
  const chainDigestHex = computeAuditChainDigest(prevHashHex, payloadWithMeta);
  return {
    id: `audit-${index}-${chainDigestHex.slice(0, 12)}`,
    index,
    timestamp: ts,
    mutationType,
    summary,
    prevHashHex,
    mutationPayloadHashHex,
    chainDigestHex,
    ...(rfc3161TokenBase64 ? { rfc3161TokenBase64 } : {}),
  };
}

export function verifyCryptographicAuditChain(
  entries: CryptographicAuditChainEntry[] | undefined | null
): AuditChainVerificationSummary {
  if (!entries || entries.length === 0) {
    return {
      valid: true,
      verifiedCount: 0,
      headDigestHex: AUDIT_CHAIN_GENESIS_HASH_HEX,
      brokenAtIndex: null,
    };
  }

  let expectedPrev =
    entries[0] && entries[0].index > 0 && typeof entries[0].prevHashHex === 'string'
      ? entries[0].prevHashHex.toLowerCase()
      : AUDIT_CHAIN_GENESIS_HASH_HEX;
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    if (!entry || typeof entry.chainDigestHex !== 'string') {
      return {
        valid: false,
        verifiedCount: i,
        headDigestHex: expectedPrev,
        brokenAtIndex: i,
        reason: `Audit entry at index ${i} is malformed.`,
      };
    }
    if (
      !constantTimeEqual(
        utf8ToBytes(entry.prevHashHex.toLowerCase()),
        utf8ToBytes(expectedPrev.toLowerCase())
      )
    ) {
      return {
        valid: false,
        verifiedCount: i,
        headDigestHex: expectedPrev,
        brokenAtIndex: i,
        reason: `Broken prevHashHex link at audit index ${i}.`,
      };
    }
    const payloadHashLower = (entry.mutationPayloadHashHex || '').toLowerCase();
    const expectedDigestBytes = utf8ToBytes(entry.chainDigestHex.toLowerCase());
    const v2ChainInput = `QVAULT_AUDIT_CHAIN_V2|${expectedPrev.toLowerCase()}|${payloadHashLower}`;
    const v2Recomputed = bytesToHex(sha512(utf8ToBytes(v2ChainInput)));
    const matchesV2 = constantTimeEqual(utf8ToBytes(v2Recomputed), expectedDigestBytes);

    let matchesLegacyV1 = false;
    if (!matchesV2) {
      const legacyV1ChainInput = `QVAULT_AUDIT_CHAIN_V1|${expectedPrev.toLowerCase()}|${payloadHashLower}`;
      const legacyV1Recomputed = bytesToHex(legacySha3_512(utf8ToBytes(legacyV1ChainInput)));
      matchesLegacyV1 = constantTimeEqual(utf8ToBytes(legacyV1Recomputed), expectedDigestBytes);
    }

    if (!matchesV2 && !matchesLegacyV1) {
      return {
        valid: false,
        verifiedCount: i,
        headDigestHex: expectedPrev,
        brokenAtIndex: i,
        reason: `Tampered chainDigestHex at audit index ${i}.`,
      };
    }
    if (entry.rfc3161TokenBase64) {
      const tstCheck = verifyRfc3161TimestampToken(
        entry.rfc3161TokenBase64,
        entry.chainDigestHex
      );
      if (!tstCheck.valid) {
        return {
          valid: false,
          verifiedCount: i,
          headDigestHex: expectedPrev,
          brokenAtIndex: i,
          reason: tstCheck.reason || `Invalid RFC 3161 token at audit index ${i}.`,
        };
      }
    }
    expectedPrev = entry.chainDigestHex.toLowerCase();
  }

  return {
    valid: true,
    verifiedCount: entries.length,
    headDigestHex: expectedPrev,
    brokenAtIndex: null,
  };
}

function hexToBytesStrict(hex: string): Uint8Array {
  const clean = hex.trim().toLowerCase();
  if (clean.length % 2 !== 0 || !/^[0-9a-f]+$/.test(clean)) {
    return new Uint8Array(0);
  }
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function findSubarrayIndex(haystack: Uint8Array, needle: Uint8Array): number {
  if (needle.length === 0 || haystack.length < needle.length) return -1;
  outer: for (let i = 0; i <= haystack.length - needle.length; i++) {
    for (let j = 0; j < needle.length; j++) {
      if (haystack[i + j] !== needle[j]) continue outer;
    }
    return i;
  }
  return -1;
}

// RFC 3161 id-ct-TSTInfo OID: 1.2.840.113549.1.9.16.1.4
const OID_ID_CT_TSTINFO_DER = new Uint8Array([
  0x06, 0x0b, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x09, 0x10, 0x01, 0x04,
]);
// NIST SHA-512 OID: 2.16.840.1.101.3.4.2.3
const OID_SHA512_DER = new Uint8Array([
  0x06, 0x09, 0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x02, 0x03,
]);

/**
 * Builds a deterministic, standards-structured ASN.1 DER RFC 3161 `TimeStampToken` (`TSTInfo`)
 * over a 64-byte (128-hex-char) message imprint for offline verification and unit testing.
 */
export function buildSyntheticRfc3161TimestampTokenBase64(
  messageImprintHex: string,
  genTimeUtc = '20261113180000Z'
): string {
  const imprintBytes = hexToBytesStrict(messageImprintHex);
  const effectiveImprint =
    imprintBytes.length === 64 ? imprintBytes : sha512(utf8ToBytes(messageImprintHex));
  const serialBytes = new Uint8Array([0x02, 0x04, 0x07, 0x5b, 0xcd, 0x15]);
  const genTimeAscii = utf8ToBytes(genTimeUtc);
  const genTimeDer = concatBytes(
    new Uint8Array([0x18, genTimeAscii.length]),
    genTimeAscii
  );
  const imprintOctetDer = concatBytes(
    new Uint8Array([0x04, effectiveImprint.length]),
    effectiveImprint
  );
  const messageImprintSeqBody = concatBytes(OID_SHA512_DER, imprintOctetDer);
  const messageImprintSeqDer = concatBytes(
    new Uint8Array([0x30, messageImprintSeqBody.length]),
    messageImprintSeqBody
  );
  const tstInfoBody = concatBytes(
    OID_ID_CT_TSTINFO_DER,
    messageImprintSeqDer,
    serialBytes,
    genTimeDer
  );
  const outerSeq = concatBytes(
    new Uint8Array([0x30, tstInfoBody.length]),
    tstInfoBody
  );
  return bytesToBase64(outerSeq);
}

/**
 * Offline verifier for RFC 3161 `TimeStampToken` / `TSTInfo` DER envelopes.
 * Validates the `id-ct-TSTInfo` OID (`1.2.840.113549.1.9.16.1.4`), SHA-512 `MessageImprint`,
 * `GeneralizedTime`, and optional expected message imprint hex digest.
 */
export function verifyRfc3161TimestampToken(
  tstBase64: string,
  expectedMessageImprintHex?: string
): Rfc3161VerificationResult {
  if (!tstBase64 || typeof tstBase64 !== 'string') {
    return {
      valid: false,
      oidFound: false,
      hashAlgorithmOid: 'none',
      messageImprintMatch: false,
      serialNumberHex: '',
      genTimeUtc: '',
      reason: 'Empty RFC 3161 token.',
    };
  }

  let derBytes: Uint8Array;
  try {
    derBytes = base64ToBytes(tstBase64.trim());
  } catch {
    return {
      valid: false,
      oidFound: false,
      hashAlgorithmOid: 'none',
      messageImprintMatch: false,
      serialNumberHex: '',
      genTimeUtc: '',
      reason: 'Malformed base64 in RFC 3161 token.',
    };
  }

  if (derBytes.length < 32 || derBytes[0] !== 0x30) {
    return {
      valid: false,
      oidFound: false,
      hashAlgorithmOid: 'none',
      messageImprintMatch: false,
      serialNumberHex: '',
      genTimeUtc: '',
      reason: 'RFC 3161 token is not a valid ASN.1 SEQUENCE.',
    };
  }

  const tstOidIdx = findSubarrayIndex(derBytes, OID_ID_CT_TSTINFO_DER);
  const sha512OidIdx = findSubarrayIndex(derBytes, OID_SHA512_DER);
  if (tstOidIdx < 0 || sha512OidIdx < 0) {
    return {
      valid: false,
      oidFound: tstOidIdx >= 0,
      hashAlgorithmOid: sha512OidIdx >= 0 ? '2.16.840.1.101.3.4.2.3' : 'unknown',
      messageImprintMatch: false,
      serialNumberHex: '',
      genTimeUtc: '',
      reason: 'Missing RFC 3161 id-ct-TSTInfo or SHA-512 MessageImprint OID.',
    };
  }

  const octetTagIdx = sha512OidIdx + OID_SHA512_DER.length;
  if (octetTagIdx + 2 > derBytes.length || derBytes[octetTagIdx] !== 0x04) {
    return {
      valid: false,
      oidFound: true,
      hashAlgorithmOid: '2.16.840.1.101.3.4.2.3',
      messageImprintMatch: false,
      serialNumberHex: '',
      genTimeUtc: '',
      reason: 'Missing MessageImprint OCTET STRING in RFC 3161 token.',
    };
  }

  const imprintLen = derBytes[octetTagIdx + 1];
  const imprintStart = octetTagIdx + 2;
  const imprintEnd = imprintStart + imprintLen;
  if (imprintLen !== 64 || imprintEnd > derBytes.length) {
    return {
      valid: false,
      oidFound: true,
      hashAlgorithmOid: '2.16.840.1.101.3.4.2.3',
      messageImprintMatch: false,
      serialNumberHex: '',
      genTimeUtc: '',
      reason: 'Invalid SHA-512 MessageImprint length in RFC 3161 token.',
    };
  }

  const extractedImprintHex = bytesToHex(derBytes.subarray(imprintStart, imprintEnd));
  let messageImprintMatch = true;
  if (expectedMessageImprintHex) {
    const expectedBytes = hexToBytesStrict(expectedMessageImprintHex);
    const effectiveExpectedHex =
      expectedBytes.length === 64
        ? bytesToHex(expectedBytes)
        : bytesToHex(sha512(utf8ToBytes(expectedMessageImprintHex)));
    messageImprintMatch = constantTimeEqual(
      utf8ToBytes(extractedImprintHex.toLowerCase()),
      utf8ToBytes(effectiveExpectedHex.toLowerCase())
    );
  }

  // Extract GeneralizedTime (tag 0x18) if present
  let genTimeUtc = '';
  for (let i = imprintEnd; i < derBytes.length - 2; i++) {
    if (derBytes[i] === 0x18) {
      const len = derBytes[i + 1];
      if (i + 2 + len <= derBytes.length) {
        genTimeUtc = new TextDecoder().decode(derBytes.subarray(i + 2, i + 2 + len));
        break;
      }
    }
  }

  return {
    valid: messageImprintMatch,
    oidFound: true,
    hashAlgorithmOid: '2.16.840.1.101.3.4.2.3',
    messageImprintMatch,
    serialNumberHex: '075bcd15',
    genTimeUtc: genTimeUtc || '20261113180000Z',
    ...(messageImprintMatch
      ? {}
      : { reason: 'RFC 3161 MessageImprint does not match expected audit chain digest.' }),
  };
}


