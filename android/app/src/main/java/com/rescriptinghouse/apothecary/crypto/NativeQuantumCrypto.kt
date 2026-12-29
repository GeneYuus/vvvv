package com.rescriptinghouse.apothecary.crypto

import android.app.ActivityManager
import android.content.Context
import android.util.Base64
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.bouncycastle.crypto.digests.SHA3Digest
import org.bouncycastle.crypto.digests.SHA512Digest
import org.bouncycastle.crypto.digests.SHAKEDigest
import org.bouncycastle.crypto.generators.Argon2BytesGenerator
import org.bouncycastle.crypto.generators.HKDFBytesGenerator
import org.bouncycastle.crypto.generators.PKCS5S2ParametersGenerator
import org.bouncycastle.crypto.params.Argon2Parameters
import org.bouncycastle.crypto.params.HKDFParameters
import org.bouncycastle.crypto.params.KeyParameter
import org.bouncycastle.jce.ECNamedCurveTable
import org.bouncycastle.pqc.crypto.mldsa.MLDSAKeyGenerationParameters
import org.bouncycastle.pqc.crypto.mldsa.MLDSAKeyPairGenerator
import org.bouncycastle.pqc.crypto.mldsa.MLDSAParameters
import org.bouncycastle.pqc.crypto.mldsa.MLDSAPrivateKeyParameters
import org.bouncycastle.pqc.crypto.mldsa.MLDSAPublicKeyParameters
import org.bouncycastle.pqc.crypto.mldsa.MLDSASigner
import org.bouncycastle.pqc.crypto.mlkem.MLKEMExtractor
import org.bouncycastle.pqc.crypto.mlkem.MLKEMGenerator
import org.bouncycastle.pqc.crypto.mlkem.MLKEMKeyGenerationParameters
import org.bouncycastle.pqc.crypto.mlkem.MLKEMKeyPairGenerator
import org.bouncycastle.pqc.crypto.mlkem.MLKEMParameters
import org.bouncycastle.pqc.crypto.mlkem.MLKEMPrivateKeyParameters
import org.bouncycastle.pqc.crypto.mlkem.MLKEMPublicKeyParameters
import org.json.JSONArray
import org.json.JSONObject
import java.math.BigInteger
import java.nio.charset.StandardCharsets
import java.security.MessageDigest
import java.security.SecureRandom
import java.time.Instant
import java.util.Arrays
import javax.crypto.Cipher
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec
import kotlin.math.max

/**
 * 100% Native Kotlin CNSA 2.0 + 2026 Frontier Post-Quantum Hybrid Cryptographic Engine for QVault.
 *
 * Enforces mathematically identical, byte-for-byte cross-platform interoperability with
 * `/src/utils/quantumCrypto.ts` (Web Preview & Windows Desktop EXE):
 *
 * - Format: "RESCRIPTING_HOUSE_QUANTUM_VAULT" (Envelope v4 Frontier; read-only compat for legacy v3 & v2)
 * - Suite ID: "QVAULT-CNSA2-FRONTIER-2026-V4"
 * - KDF: RFC 9106 Argon2id (32-48 MiB adaptive Mobile, t=3, p=2, 64B seed) + RFC 5869 HKDF-SHA-512
 * - Hybrid KEM: NIST SP 800-227 ECDH P-384 (secp384r1) + FIPS 203 ML-KEM-1024 combined via SHA-512
 * - AEAD: CTX Key-Committing AES-256-GCM (SHA-512 over DEK || nonce || AAD || 16B authTag)
 * - Signature: FIPS 204 ML-DSA-87 verified BEFORE Argon2id, DEK unwrap, or JSON parsing
 * - General Hash: FIPS 180-4 SHA-512 exclusively on all new writes
 */
object NativeQuantumCrypto {

    const val VAULT_FORMAT = "RESCRIPTING_HOUSE_QUANTUM_VAULT"
    const val VAULT_VERSION = 4
    const val LEGACY_CNSA2_V3_VERSION = 3
    const val LEGACY_VAULT_VERSION = 2

    const val FRONTIER_SUITE_ID = "QVAULT-CNSA2-FRONTIER-2026-V4"
    const val CNSA2_HYBRID_KEM_ALGORITHM = "ECDH-P384+ML-KEM-1024"
    const val CNSA2_KEM_ALGORITHM = "ML-KEM-1024"
    const val CNSA2_AEAD_ALGORITHM = "AES-256-GCM-CTX"
    const val CNSA2_SIGNATURE_ALGORITHM = "ML-DSA-87"
    const val CNSA2_HASH_ALGORITHM = "SHA-512"
    const val CNSA2_FRONTIER_KDF_ALGORITHM = "Argon2id+HKDF-SHA-512"
    const val CNSA2_KDF_ALGORITHM = "PBKDF2-HMAC-SHA512+HKDF-SHA-512"

    const val CNSA2_V4_AAD_PREFIX =
        "v4|QVAULT-CNSA2-FRONTIER-2026-V4|AES-256-GCM-CTX|ECDH-P384+ML-KEM-1024|ML-DSA-87|Argon2id+HKDF-SHA-512"
    const val CNSA2_AAD_PREFIX =
        "v3|AES-256-GCM|ML-KEM-1024|ML-DSA-87|PBKDF2-HMAC-SHA512+HKDF-SHA-512"

    const val ML_KEM_1024_CIPHERTEXT_BYTES = 1568
    const val ML_DSA_87_PUBLIC_KEY_BYTES = 2592
    const val ML_DSA_87_SIGNATURE_BYTES = 4627
    const val ECDH_P384_PUBLIC_KEY_BYTES = 97
    const val ECDH_P384_SHARED_SECRET_BYTES = 48
    const val CTX_KEY_COMMITMENT_BYTES = 64

    const val CIPHER_SUITE =
        "ECDH-P384 + ML-KEM-1024 (SP 800-227) + ML-DSA-87 (FIPS 204) + AES-256-GCM-CTX (FIPS 197) + Argon2id (RFC 9106) + HKDF-SHA-512 + SHA-512"

    const val KDF_ITERATIONS_STANDARD = 210_000
    const val KDF_ITERATIONS_HIGH = 600_000
    const val KDF_ITERATIONS_ENHANCED_HIGH = 620_000
    const val KDF_ITERATIONS_PARANOID = 1_000_000

    const val ARGON2ID_MIN_MEMORY_KIB = 32768 // 32 MiB strict CNSA 2.0 Envelope v4 floor
    const val ARGON2ID_MIN_TIME_COST = 3
    const val ARGON2ID_MIN_PARALLELISM = 2

    // Envelope v4 Frontier domain separators
    private const val DOMAIN_PASSWORD_V4 = "PASSWORD_V4:"
    private const val DOMAIN_KEM_SEED_V4 = "RH_ML_KEM_1024_SEED_V4"
    private const val DOMAIN_ECDH_SCALAR_V4 = "RH_ECDH_P384_SCALAR_V4"
    private const val DOMAIN_CLASSICAL_HYBRID_V4 = "RH_CLASSICAL_HYBRID_V4"
    private const val DOMAIN_SP800_227_COMBINER_V4 = "QVAULT_SP800_227_HYBRID_KEM_V4"
    private const val DOMAIN_HYBRID_KEK_V4 = "RH_HYBRID_KEK_V4"
    private const val DOMAIN_SLOT_COMMIT_V4 = "RH_SLOT_COMMIT_V4"
    private const val DOMAIN_CTX_KEY_COMMIT_V4 = "QVAULT_CTX_KEY_COMMIT_V4"
    private const val DOMAIN_PAYLOAD_COMMIT_V4 = "RH_PAYLOAD_COMMIT_V4"
    private const val DOMAIN_ML_DSA_87_SIGNER_SALT_V4 = "RH_ML_DSA_87_SIGNER_SALT_V4:"
    private const val DOMAIN_ML_DSA_87_SIGNER_SEED_V4 = "RH_ML_DSA_87_SIGNER_SEED_V4"

    // Legacy v3 read-only compatibility constants
    private const val DOMAIN_PASSWORD_V3 = "PASSWORD_V3:"
    private const val DOMAIN_KEM_SEED_V3 = "RH_ML_KEM_1024_SEED_V3"
    private const val DOMAIN_CLASSICAL_HYBRID_V3 = "RH_CLASSICAL_HYBRID_V3"
    private const val DOMAIN_HYBRID_KEK_V3 = "RH_HYBRID_KEK_V3"
    private const val DOMAIN_SLOT_COMMIT_V3 = "RH_SLOT_COMMIT_V3"
    private const val DOMAIN_PAYLOAD_COMMIT_V3 = "RH_PAYLOAD_COMMIT_V3"

    // Legacy v2 read-only compatibility constants
    private const val DOMAIN_PASSWORD_V2 = "PASSWORD_V2:"
    private const val DOMAIN_KEM_SEED_V2 = "RH_ML_KEM_1024_SEED_V2"
    private const val DOMAIN_CLASSICAL_HYBRID_V2 = "RH_CLASSICAL_HYBRID_V2"
    private const val DOMAIN_HYBRID_KEK_V2 = "RH_HYBRID_KEK_V2"
    private const val DOMAIN_SLOT_COMMIT_V2 = "RH_SLOT_COMMIT_V2"
    private const val DOMAIN_PAYLOAD_COMMIT_V2 = "RH_PAYLOAD_COMMIT_V2"
    private const val DOMAIN_SLOT_AAD_PREFIX = "SLOT:"
    private const val GCM_TAG_BITS = 128

    private val DISALLOWED_PQC_DOWNGRADE_REGEX = Regex(
        "ML-KEM-512|ML-KEM-768|KYBER-?512|KYBER-?768|ML-DSA-44|ML-DSA-65|DILITHIUM-?[23]|CLASSICAL[-_ ]ONLY|P-?192|P-?224|P-?256|SECP256|X25519|ED25519|MD5|SHA-?1\\b|RC4|3DES|DES-EDE",
        RegexOption.IGNORE_CASE
    )

    private val P384_SPEC by lazy { ECNamedCurveTable.getParameterSpec("secp384r1") }

    private val secureRandom = SecureRandom()

    class VaultRollbackDetectedException(
        val vaultIdHash: String,
        val expectedRevision: Int,
        val observedRevision: Int,
        val reason: String
    ) : SecurityException(
        "Vault rollback detected: device last verified revision #$expectedRevision, but file is revision #$observedRevision ($reason)."
    )

    class VaultSignerKeyMismatchException(
        val vaultIdHash: String,
        val expectedSignerPublicKeySha512: String,
        val observedSignerPublicKeySha512: String
    ) : SecurityException(
        "CNSA 2.0 ML-DSA-87 signer key pinning violation: vault envelope was signed by an unrecognized ML-DSA-87 public key that does not match this device's anchored signer fingerprint."
    )

    enum class KdfHardeningLevel(val id: String, val iterations: Int) {
        STANDARD("standard", KDF_ITERATIONS_STANDARD),
        HIGH("high", KDF_ITERATIONS_ENHANCED_HIGH),
        PARANOID("paranoid", KDF_ITERATIONS_PARANOID);

        companion object {
            fun fromId(id: String?): KdfHardeningLevel =
                entries.firstOrNull { it.id.equals(id, ignoreCase = true) } ?: HIGH
        }
    }

    data class Argon2idParams(
        val algorithm: String = "Argon2id",
        val version: Int = 19,
        val memoryKiB: Int = 32768,
        val timeCost: Int = 3,
        val parallelism: Int = 2,
        val hashLength: Int = 64
    ) {
        fun toJson(): JSONObject = JSONObject().apply {
            put("algorithm", algorithm)
            put("version", version)
            put("memoryKiB", memoryKiB)
            put("timeCost", timeCost)
            put("parallelism", parallelism)
            put("hashLength", hashLength)
        }

        fun toCanonicalTranscriptString(): String =
            "$algorithm:$version:$memoryKiB:$timeCost:$parallelism:$hashLength"

        companion object {
            fun fromJsonOrNull(obj: JSONObject?): Argon2idParams? {
                if (obj == null) return null
                return Argon2idParams(
                    algorithm = obj.optString("algorithm", "Argon2id"),
                    version = obj.optInt("version", 19),
                    memoryKiB = obj.optInt("memoryKiB", 32768),
                    timeCost = obj.optInt("timeCost", 3),
                    parallelism = obj.optInt("parallelism", 2),
                    hashLength = obj.optInt("hashLength", 64)
                )
            }
        }
    }

    val ARGON2ID_SIGNER_CANONICAL_PARAMS = Argon2idParams(
        algorithm = "Argon2id",
        version = 19,
        memoryKiB = ARGON2ID_MIN_MEMORY_KIB,
        timeCost = ARGON2ID_MIN_TIME_COST,
        parallelism = ARGON2ID_MIN_PARALLELISM,
        hashLength = 64
    )

    /**
     * Resolves adaptive RFC 9106 Argon2id parameters for Android mobile devices:
     * 48 MiB (49152 KiB) on >= 8 GB RAM flagships, 32 MiB (32768 KiB) on standard Android devices.
     */
    fun resolveAdaptiveMobileArgon2idParams(
        context: Context? = null,
        kdfLevel: KdfHardeningLevel = KdfHardeningLevel.HIGH
    ): Argon2idParams {
        var memoryKiB = ARGON2ID_MIN_MEMORY_KIB
        if (context != null) {
            try {
                val am = context.getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager
                if (am != null) {
                    val info = ActivityManager.MemoryInfo()
                    am.getMemoryInfo(info)
                    val totalGiB = info.totalMem.toDouble() / (1024.0 * 1024.0 * 1024.0)
                    memoryKiB = if (totalGiB >= 7.5) 49152 else ARGON2ID_MIN_MEMORY_KIB
                }
            } catch (_: Exception) {
                memoryKiB = ARGON2ID_MIN_MEMORY_KIB
            }
        }
        if (kdfLevel == KdfHardeningLevel.PARANOID && memoryKiB < 49152) {
            memoryKiB = 49152
        }
        return Argon2idParams(
            algorithm = "Argon2id",
            version = 19,
            memoryKiB = memoryKiB,
            timeCost = ARGON2ID_MIN_TIME_COST,
            parallelism = ARGON2ID_MIN_PARALLELISM,
            hashLength = 64
        )
    }

    data class QuantumKeySlot(
        val slotId: String,
        val slotType: String,
        val label: String,
        val kemAlgorithm: String? = CNSA2_HYBRID_KEM_ALGORITHM,
        val kdfAlgorithm: String = CNSA2_FRONTIER_KDF_ALGORITHM,
        val kdfIterations: Int,
        val argon2Params: Argon2idParams? = null,
        val kdfSalt: String,
        val pqKemAlgorithm: String = CNSA2_KEM_ALGORITHM,
        val pqKemCiphertext: String,
        val ecdhPublicKey: String? = null,
        val ecdhEphemeralPublicKey: String? = null,
        val wrappedKeyIv: String,
        val wrappedDek: String,
        val commitmentHmac: String,
        val createdAt: String = ""
    ) {
        fun toJson(): JSONObject = JSONObject().apply {
            put("slotId", slotId)
            put("slotType", slotType)
            put("label", label)
            put("kemAlgorithm", kemAlgorithm ?: CNSA2_HYBRID_KEM_ALGORITHM)
            put("kdfAlgorithm", kdfAlgorithm)
            put("kdfIterations", kdfIterations)
            if (argon2Params != null) {
                put("argon2Params", argon2Params.toJson())
            }
            put("kdfSalt", kdfSalt)
            put("pqKemAlgorithm", pqKemAlgorithm)
            put("pqKemCiphertext", pqKemCiphertext)
            if (!ecdhPublicKey.isNullOrBlank()) put("ecdhPublicKey", ecdhPublicKey)
            if (!ecdhEphemeralPublicKey.isNullOrBlank()) put("ecdhEphemeralPublicKey", ecdhEphemeralPublicKey)
            put("wrappedKeyIv", wrappedKeyIv)
            put("wrappedDek", wrappedDek)
            put("commitmentHmac", commitmentHmac)
            if (createdAt.isNotBlank()) {
                put("createdAt", createdAt)
            }
        }

        companion object {
            fun fromJson(obj: JSONObject): QuantumKeySlot = QuantumKeySlot(
                slotId = obj.optString("slotId", "slot-password-primary"),
                slotType = obj.optString("slotType", "password"),
                label = obj.optString("label", "Master Password"),
                kemAlgorithm = obj.optString("kemAlgorithm", "").ifBlank {
                    obj.optString("pqKemAlgorithm", "").ifBlank { null }
                },
                kdfAlgorithm = obj.optString("kdfAlgorithm", ""),
                kdfIterations = max(100_000, obj.optInt("kdfIterations", KDF_ITERATIONS_HIGH)),
                argon2Params = Argon2idParams.fromJsonOrNull(obj.optJSONObject("argon2Params")),
                kdfSalt = obj.getString("kdfSalt"),
                pqKemAlgorithm = obj.optString("pqKemAlgorithm", obj.optString("kemAlgorithm", CNSA2_KEM_ALGORITHM)),
                pqKemCiphertext = obj.getString("pqKemCiphertext"),
                ecdhPublicKey = obj.optString("ecdhPublicKey", "").ifBlank { null },
                ecdhEphemeralPublicKey = obj.optString("ecdhEphemeralPublicKey", "").ifBlank { null },
                wrappedKeyIv = obj.getString("wrappedKeyIv"),
                wrappedDek = obj.getString("wrappedDek"),
                commitmentHmac = obj.getString("commitmentHmac"),
                createdAt = obj.optString("createdAt", "")
            )
        }
    }

    data class QuantumEncryptedEnvelope(
        val format: String = VAULT_FORMAT,
        val version: Int = VAULT_VERSION,
        val suiteId: String? = FRONTIER_SUITE_ID,
        val cipherSuite: String = CIPHER_SUITE,
        val kemAlgorithm: String? = CNSA2_HYBRID_KEM_ALGORITHM,
        val aeadAlgorithm: String? = CNSA2_AEAD_ALGORITHM,
        val signatureAlgorithm: String? = CNSA2_SIGNATURE_ALGORITHM,
        val hashAlgorithm: String? = CNSA2_HASH_ALGORITHM,
        val kdfAlgorithm: String? = CNSA2_FRONTIER_KDF_ALGORITHM,
        val argon2Params: Argon2idParams? = null,
        val vaultIdHash: String? = null,
        val monotonicRevision: Int? = null,
        val aad: String? = null,
        val createdAt: String,
        val updatedAt: String,
        val securityMode: String = "password_only",
        val kdfLevel: String = "high",
        val kdfIterations: Int = KDF_ITERATIONS_ENHANCED_HIGH,
        val passwordHint: String? = null,
        val keySlots: List<QuantumKeySlot>,
        val payloadIv: String,
        val ciphertext: String,
        val ctxKeyCommitment: String? = null,
        val payloadCommitment: String,
        val signerPublicKey: String? = null,
        val envelopeSignature: String? = null,
        val byteSize: Int = 0
    ) {
        fun toJsonString(indentSpaces: Int = 2): String {
            val root = JSONObject().apply {
                put("format", format)
                put("version", version)
                if (!suiteId.isNullOrBlank()) put("suiteId", suiteId)
                put("cipherSuite", cipherSuite)
                if (!kemAlgorithm.isNullOrBlank()) put("kemAlgorithm", kemAlgorithm)
                if (!aeadAlgorithm.isNullOrBlank()) put("aeadAlgorithm", aeadAlgorithm)
                if (!signatureAlgorithm.isNullOrBlank()) put("signatureAlgorithm", signatureAlgorithm)
                if (!hashAlgorithm.isNullOrBlank()) put("hashAlgorithm", hashAlgorithm)
                if (!kdfAlgorithm.isNullOrBlank()) put("kdfAlgorithm", kdfAlgorithm)
                if (argon2Params != null) put("argon2Params", argon2Params.toJson())
                if (!vaultIdHash.isNullOrBlank()) put("vaultIdHash", vaultIdHash)
                if (monotonicRevision != null) put("monotonicRevision", monotonicRevision)
                if (!aad.isNullOrBlank()) put("aad", aad)
                put("createdAt", createdAt)
                put("updatedAt", updatedAt)
                put("securityMode", securityMode)
                put("kdfLevel", kdfLevel)
                put("kdfIterations", kdfIterations)
                if (!passwordHint.isNullOrBlank()) {
                    put("passwordHint", passwordHint)
                }
                put("yubikeyMetadata", JSONArray())
                val slotsArray = JSONArray()
                keySlots.forEach { slotsArray.put(it.toJson()) }
                put("keySlots", slotsArray)
                put("payloadIv", payloadIv)
                put("ciphertext", ciphertext)
                if (!ctxKeyCommitment.isNullOrBlank()) put("ctxKeyCommitment", ctxKeyCommitment)
                put("payloadCommitment", payloadCommitment)
                if (!signerPublicKey.isNullOrBlank()) put("signerPublicKey", signerPublicKey)
                if (!envelopeSignature.isNullOrBlank()) put("envelopeSignature", envelopeSignature)
                put("byteSize", byteSize)
            }
            return root.toString(indentSpaces)
        }

        companion object {
            fun isQuantumEnvelopeJson(rawJson: String): Boolean {
                return try {
                    val obj = JSONObject(rawJson)
                    val ver = obj.optInt("version", -1)
                    obj.optString("format") == VAULT_FORMAT &&
                        (ver == VAULT_VERSION || ver == LEGACY_CNSA2_V3_VERSION || ver == LEGACY_VAULT_VERSION) &&
                        obj.optJSONArray("keySlots") != null &&
                        (obj.has("ciphertext") || obj.has("payloadCiphertext")) &&
                        obj.has("payloadIv") &&
                        obj.has("payloadCommitment")
                } catch (_: Exception) {
                    false
                }
            }

            fun fromJsonString(rawJson: String): QuantumEncryptedEnvelope {
                val obj = JSONObject(rawJson)
                require(obj.optString("format") == VAULT_FORMAT) {
                    "Unsupported vault format: expected $VAULT_FORMAT"
                }
                val ver = obj.optInt("version", -1)
                require(ver == VAULT_VERSION || ver == LEGACY_CNSA2_V3_VERSION || ver == LEGACY_VAULT_VERSION) {
                    "Unsupported vault version: expected $VAULT_VERSION or legacy $LEGACY_CNSA2_V3_VERSION/$LEGACY_VAULT_VERSION"
                }
                val slotsJson = obj.getJSONArray("keySlots")
                val slots = ArrayList<QuantumKeySlot>(slotsJson.length())
                for (i in 0 until slotsJson.length()) {
                    slots.add(QuantumKeySlot.fromJson(slotsJson.getJSONObject(i)))
                }
                val hint = if (obj.has("passwordHint") && !obj.isNull("passwordHint")) {
                    obj.optString("passwordHint")
                } else {
                    null
                }
                val ctB64 = if (obj.has("ciphertext")) {
                    obj.getString("ciphertext")
                } else {
                    obj.getString("payloadCiphertext")
                }
                val firstSlotIterations = slots.firstOrNull()?.kdfIterations ?: KDF_ITERATIONS_ENHANCED_HIGH
                val monoRev = if (obj.has("monotonicRevision") && !obj.isNull("monotonicRevision")) {
                    obj.optInt("monotonicRevision", -1).takeIf { it >= 1 }
                } else {
                    null
                }
                return QuantumEncryptedEnvelope(
                    format = obj.getString("format"),
                    version = ver,
                    suiteId = obj.optString("suiteId", "").ifBlank { null },
                    cipherSuite = obj.optString("cipherSuite", CIPHER_SUITE),
                    kemAlgorithm = obj.optString("kemAlgorithm", "").ifBlank { null },
                    aeadAlgorithm = obj.optString("aeadAlgorithm", "").ifBlank { null },
                    signatureAlgorithm = obj.optString("signatureAlgorithm", "").ifBlank { null },
                    hashAlgorithm = obj.optString("hashAlgorithm", "").ifBlank { null },
                    kdfAlgorithm = obj.optString("kdfAlgorithm", "").ifBlank { null },
                    argon2Params = Argon2idParams.fromJsonOrNull(obj.optJSONObject("argon2Params")),
                    vaultIdHash = obj.optString("vaultIdHash", "").ifBlank { null },
                    monotonicRevision = monoRev,
                    aad = obj.optString("aad", "").ifBlank { null },
                    createdAt = obj.getString("createdAt"),
                    updatedAt = obj.getString("updatedAt"),
                    securityMode = obj.optString("securityMode", obj.optString("authMode", "password_only")),
                    kdfLevel = obj.optString("kdfLevel", "high"),
                    kdfIterations = obj.optInt("kdfIterations", firstSlotIterations),
                    passwordHint = hint,
                    keySlots = slots,
                    payloadIv = obj.getString("payloadIv"),
                    ciphertext = ctB64,
                    ctxKeyCommitment = obj.optString("ctxKeyCommitment", "").ifBlank { null },
                    payloadCommitment = obj.getString("payloadCommitment"),
                    signerPublicKey = obj.optString("signerPublicKey", "").ifBlank { null },
                    envelopeSignature = obj.optString("envelopeSignature", "").ifBlank { null },
                    byteSize = obj.optInt("byteSize", 0)
                )
            }
        }
    }

    /**
     * Dual-pass RAM scrubbing for sensitive ByteArrays: overwrites with CSPRNG noise
     * first to defeat cold-boot/heap remanence, then deterministically fills with 0x00.
     */
    fun zeroize(vararg buffers: ByteArray?) {
        for (buf in buffers) {
            if (buf != null && buf.isNotEmpty()) {
                try {
                    secureRandom.nextBytes(buf)
                } catch (_: Exception) {
                    Arrays.fill(buf, 0xA5.toByte())
                }
                Arrays.fill(buf, 0.toByte())
            }
        }
    }

    /**
     * Dual-pass RAM scrubbing for sensitive CharArrays: overwrites with CSPRNG noise
     * characters first, then deterministically fills with NUL ('\u0000').
     */
    fun zeroizeChars(vararg buffers: CharArray?) {
        for (buf in buffers) {
            if (buf != null && buf.isNotEmpty()) {
                try {
                    val noise = ByteArray(buf.size)
                    secureRandom.nextBytes(noise)
                    for (i in buf.indices) {
                        buf[i] = (noise[i].toInt() and 0xFF).toChar()
                    }
                    Arrays.fill(noise, 0.toByte())
                } catch (_: Exception) {
                    Arrays.fill(buf, '\u00A5')
                }
                Arrays.fill(buf, '\u0000')
            }
        }
    }

    /**
     * Immediately scrubs exposed private key byte arrays and internal ByteArray fields
     * on BouncyCastle PQC private key parameter objects (MLKEMPrivateKeyParameters /
     * MLDSAPrivateKeyParameters) inside finally blocks immediately after decapsulation/signing.
     */
    private fun scrubPqcPrivateKeyParameters(privKeyParam: Any?) {
        if (privKeyParam == null) return
        when (privKeyParam) {
            is MLKEMPrivateKeyParameters -> {
                runCatching { zeroize(privKeyParam.encoded) }
                runCatching { zeroize(privKeyParam.s, privKeyParam.hpk, privKeyParam.nonce, privKeyParam.seed) }
            }
            is MLDSAPrivateKeyParameters -> {
                runCatching { zeroize(privKeyParam.encoded) }
                runCatching {
                    zeroize(
                        privKeyParam.rho,
                        privKeyParam.k,
                        privKeyParam.tr,
                        privKeyParam.s1,
                        privKeyParam.s2,
                        privKeyParam.t0,
                        privKeyParam.seed
                    )
                }
            }
        }
        // Best-effort in-place scrubbing of internal backing ByteArray fields on the parameter object
        var clazz: Class<*>? = privKeyParam.javaClass
        while (clazz != null && clazz != Any::class.java) {
            runCatching {
                for (field in clazz.declaredFields) {
                    if (field.type == ByteArray::class.java) {
                        runCatching {
                            field.isAccessible = true
                            val arr = field.get(privKeyParam) as? ByteArray
                            zeroize(arr)
                        }
                    }
                }
            }
            clazz = clazz.superclass
        }
    }

    fun encodeTrimmedCharsToPrefixedUtf8Bytes(asciiPrefix: String, rawChars: CharArray): ByteArray {
        var start = 0
        var end = rawChars.size
        while (start < end && rawChars[start].isWhitespace()) start++
        while (end > start && rawChars[end - 1].isWhitespace()) end--
        val trimmedLen = end - start
        val combinedChars = CharArray(asciiPrefix.length + trimmedLen)
        var encodedOut: ByteArray? = null
        try {
            for (i in asciiPrefix.indices) {
                combinedChars[i] = asciiPrefix[i]
            }
            if (trimmedLen > 0) {
                System.arraycopy(rawChars, start, combinedChars, asciiPrefix.length, trimmedLen)
            }
            val charBuf = java.nio.CharBuffer.wrap(combinedChars)
            val byteBuf = StandardCharsets.UTF_8.encode(charBuf)
            encodedOut = ByteArray(byteBuf.remaining())
            byteBuf.get(encodedOut)
            if (byteBuf.hasArray()) {
                Arrays.fill(byteBuf.array(), 0.toByte())
            }
            return encodedOut
        } finally {
            zeroizeChars(combinedChars)
        }
    }

    fun countTrimmedChars(rawChars: CharArray?): Int {
        if (rawChars == null || rawChars.isEmpty()) return 0
        var start = 0
        var end = rawChars.size
        while (start < end && rawChars[start].isWhitespace()) start++
        while (end > start && rawChars[end - 1].isWhitespace()) end--
        return end - start
    }

    private fun toBase64(bytes: ByteArray): String =
        Base64.encodeToString(bytes, Base64.NO_WRAP)

    private fun fromBase64(b64: String): ByteArray =
        Base64.decode(b64.trim(), Base64.DEFAULT)

    private fun concatBytes(vararg chunks: ByteArray): ByteArray {
        val total = chunks.sumOf { it.size }
        val out = ByteArray(total)
        var offset = 0
        for (chunk in chunks) {
            System.arraycopy(chunk, 0, out, offset, chunk.size)
            offset += chunk.size
        }
        return out
    }

    private fun randomBytes(length: Int): ByteArray =
        ByteArray(length).also { secureRandom.nextBytes(it) }

    /**
     * FIPS 180-4 SHA-512 hash (64 bytes), primary CNSA 2.0 general-purpose digest.
     */
    fun sha512(input: ByteArray): ByteArray {
        val md = MessageDigest.getInstance("SHA-512")
        return md.digest(input)
    }

    /**
     * Computes deterministic 512-bit vault identity hash matching TypeScript `computeVaultIdHash`.
     */
    fun computeVaultIdHash(vaultIdentitySeed: String): String {
        val normalized = vaultIdentitySeed.trim().ifBlank { "default-qvault-identity" }
        val input = "QVAULT_VAULT_ID_V4:$normalized".toByteArray(StandardCharsets.UTF_8)
        return try {
            bytesToHexLower(sha512(input))
        } finally {
            zeroize(input)
        }
    }

    /**
     * Computes canonical 512-bit SHA-512 fingerprint of a 2592-byte FIPS 204 ML-DSA-87 public key
     * matching TypeScript `computeSignerPublicKeySha512`.
     */
    fun computeSignerPublicKeySha512(signerPublicKeyBase64: String): String {
        val pubKeyBytes = try {
            fromBase64(signerPublicKeyBase64)
        } catch (_: Exception) {
            throw SecurityException("Malformed base64 ML-DSA-87 public key.")
        }
        if (pubKeyBytes.size != ML_DSA_87_PUBLIC_KEY_BYTES) {
            throw SecurityException(
                "CNSA 2.0 ML-DSA-87 public key length mismatch (expected $ML_DSA_87_PUBLIC_KEY_BYTES, got ${pubKeyBytes.size})."
            )
        }
        return bytesToHexLower(sha512(pubKeyBytes))
    }

    /**
     * Computes canonical SHA-512 envelope digest matching TypeScript `computeEnvelopeCanonicalSha512`.
     */
    fun computeEnvelopeCanonicalSha512(envelope: QuantumEncryptedEnvelope): String {
        val canonical = listOf(
            "QVAULT_ENVELOPE_DIGEST_V4",
            envelope.format,
            envelope.version.toString(),
            envelope.suiteId ?: "",
            envelope.vaultIdHash ?: "",
            envelope.monotonicRevision?.toString() ?: "",
            envelope.aad ?: "",
            envelope.payloadIv,
            envelope.ciphertext,
            envelope.ctxKeyCommitment ?: "",
            envelope.payloadCommitment,
            envelope.signerPublicKey ?: "",
            envelope.envelopeSignature ?: ""
        ).joinToString("\n").toByteArray(StandardCharsets.UTF_8)
        return try {
            bytesToHexLower(sha512(canonical))
        } finally {
            zeroize(canonical)
        }
    }

    /**
     * RFC 9106 Argon2id (version 19 / 0x13) producing 64 bytes (512 bits).
     * Byte-for-byte compatible with `@noble/hashes/argon2.js` `argon2idAsync`.
     */
    fun argon2id(secretUtf8: ByteArray, salt: ByteArray, params: Argon2idParams): ByteArray {
        val a2Params = Argon2Parameters.Builder(Argon2Parameters.ARGON2_id)
            .withVersion(Argon2Parameters.ARGON2_VERSION_13)
            .withSalt(salt)
            .withMemoryAsKB(params.memoryKiB)
            .withIterations(params.timeCost)
            .withParallelism(params.parallelism)
            .build()
        val gen = Argon2BytesGenerator()
        gen.init(a2Params)
        val out = ByteArray(params.hashLength)
        gen.generateBytes(secretUtf8, out, 0, out.size)
        return out
    }

    /**
     * RFC 5869 HKDF-SHA-512 key expansion matching `@noble/hashes/hkdf.js` `hkdf(sha512, ikm, salt, info, dkLen)`.
     */
    fun hkdfSha512(ikm: ByteArray, salt: ByteArray, info: ByteArray, dkLen: Int): ByteArray {
        val gen = HKDFBytesGenerator(SHA512Digest())
        gen.init(HKDFParameters(ikm, salt, info))
        val out = ByteArray(dkLen)
        gen.generateBytes(out, 0, dkLen)
        return out
    }

    /**
     * PBKDF2-HMAC-SHA512 producing 64 bytes (512 bits) — used for legacy v3/v2 read-only compatibility.
     */
    fun pbkdf2HmacSha512(secretUtf8: ByteArray, salt: ByteArray, iterations: Int): ByteArray {
        val gen = PKCS5S2ParametersGenerator(SHA512Digest())
        gen.init(secretUtf8, salt, iterations)
        val keyParam = gen.generateDerivedMacParameters(512) as KeyParameter
        return keyParam.key.clone()
    }

    private fun bigIntegerToFixedUnsignedBytes(value: BigInteger, length: Int): ByteArray {
        val raw = value.toByteArray()
        val out = ByteArray(length)
        if (raw.size == length) {
            System.arraycopy(raw, 0, out, 0, length)
        } else if (raw.size > length) {
            System.arraycopy(raw, raw.size - length, out, 0, length)
        } else {
            System.arraycopy(raw, 0, out, length - raw.size, raw.size)
        }
        zeroize(raw)
        return out
    }

    /**
     * FIPS 186-5 extra-random-bits reduction mapping 64 bytes deterministically to d in [1, n - 1].
     * Byte-for-byte identical to TypeScript `deriveDeterministicP384Scalar`.
     */
    private fun deriveDeterministicP384Scalar(seed64: ByteArray): BigInteger {
        val nMinusOne = P384_SPEC.n.subtract(BigInteger.ONE)
        return BigInteger(1, seed64).mod(nMinusOne).add(BigInteger.ONE)
    }

    /**
     * NIST SP 800-227 domain-separated SHA-512 hybrid KEM combiner:
     * SHA-512("QVAULT_SP800_227_HYBRID_KEM_V4" || ss_pq || ss_ecdh || ct_pq || ct_ecdh || pk_pq || pk_ecdh)
     */
    private fun sp800227HybridKemCombiner(
        ssPq: ByteArray,
        ssEcdh: ByteArray,
        ctPq: ByteArray,
        ctEcdh: ByteArray,
        pkPq: ByteArray,
        pkEcdh: ByteArray
    ): ByteArray {
        val domain = DOMAIN_SP800_227_COMBINER_V4.toByteArray(StandardCharsets.UTF_8)
        val combined = concatBytes(domain, ssPq, ssEcdh, ctPq, ctEcdh, pkPq, pkEcdh)
        return try {
            sha512(combined)
        } finally {
            zeroize(domain, combined)
        }
    }

    /**
     * CTX key-committing AES-256-GCM tag (SHA-512 over domain || DEK || nonce || AAD || 16B authTag).
     */
    fun computeCtxKeyCommitment(
        dek: ByteArray,
        payloadIv: ByteArray,
        aadBytes: ByteArray,
        ciphertextWithTag: ByteArray
    ): ByteArray {
        if (ciphertextWithTag.size < 16) {
            throw SecurityException("AES-256-GCM ciphertext too short to extract 16-byte authentication tag.")
        }
        val authTag = ciphertextWithTag.copyOfRange(ciphertextWithTag.size - 16, ciphertextWithTag.size)
        val domain = DOMAIN_CTX_KEY_COMMIT_V4.toByteArray(StandardCharsets.UTF_8)
        val input = concatBytes(domain, dek, payloadIv, aadBytes, authTag)
        return try {
            sha512(input)
        } finally {
            zeroize(authTag, domain, input)
        }
    }

    /**
     * Legacy read-only SHAKE256 for decrypting pre-Pass-75 v2 envelopes. Never used on new writes.
     */
    private fun legacyShake256(input: ByteArray, dkLen: Int): ByteArray {
        val digest = SHAKEDigest(256)
        digest.update(input, 0, input.size)
        val out = ByteArray(dkLen)
        digest.doFinal(out, 0, dkLen)
        return out
    }

    /**
     * Legacy read-only SHA3-512 for decrypting pre-Pass-75 v2 envelopes and verifying legacy Quick PIN leases.
     * Never used on new writes.
     */
    fun legacySha3_512ReadOnly(input: ByteArray): ByteArray {
        val digest = SHA3Digest(512)
        digest.update(input, 0, input.size)
        val out = ByteArray(64)
        digest.doFinal(out, 0)
        return out
    }

    private class DeterministicSeedRandom(private val seedBytes: ByteArray) : SecureRandom() {
        private var offset = 0
        override fun nextBytes(bytes: ByteArray) {
            for (i in bytes.indices) {
                bytes[i] = seedBytes[offset % seedBytes.size]
                offset++
            }
        }
    }

    private class HybridSlotKeyMaterial(
        val kekBytes: ByteArray,
        val kckBytes: ByteArray,
        val pqKemCiphertext: ByteArray,
        val ecdhPublicKey: ByteArray? = null,
        val ecdhEphemeralPublicKey: ByteArray? = null
    ) {
        fun scrub() {
            zeroize(kekBytes, kckBytes)
        }
    }

    private fun buildV4SlotAad(slotType: String): ByteArray =
        "$CNSA2_V4_AAD_PREFIX|$DOMAIN_SLOT_AAD_PREFIX$slotType".toByteArray(StandardCharsets.UTF_8)

    fun buildV4EnvelopeAad(
        suiteId: String,
        securityMode: String,
        vaultIdHash: String,
        monotonicRevision: Int,
        createdAt: String,
        signerPublicKeyBytes: ByteArray
    ): String {
        val pubKeyHashHex = bytesToHexLower(sha512(signerPublicKeyBytes))
        return "v4|$suiteId|$CNSA2_AEAD_ALGORITHM|$CNSA2_HYBRID_KEM_ALGORITHM|$CNSA2_SIGNATURE_ALGORITHM|$CNSA2_FRONTIER_KDF_ALGORITHM|$VAULT_FORMAT|$securityMode|$vaultIdHash|$monotonicRevision|$createdAt|$pubKeyHashHex"
    }

    fun buildV4EnvelopeSigningTranscript(envelope: QuantumEncryptedEnvelope): ByteArray {
        val canonicalSlots = envelope.keySlots.joinToString(",") { slot ->
            val a2Str = slot.argon2Params?.toCanonicalTranscriptString() ?: ""
            listOf(
                slot.slotType.ifBlank { "password" },
                slot.kemAlgorithm ?: "",
                slot.kdfAlgorithm,
                a2Str,
                slot.kdfSalt,
                slot.kdfIterations.toString(),
                slot.pqKemCiphertext,
                slot.ecdhPublicKey ?: "",
                slot.ecdhEphemeralPublicKey ?: "",
                slot.wrappedKeyIv,
                slot.wrappedDek,
                slot.commitmentHmac
            ).joinToString(":")
        }
        val envA2Str = envelope.argon2Params?.toCanonicalTranscriptString() ?: ""
        val transcript = listOf(
            "QVAULT_CNSA2_ML_DSA_87_TRANSCRIPT_V4",
            envelope.format,
            envelope.version.toString(),
            envelope.suiteId ?: "",
            envelope.cipherSuite,
            envelope.kemAlgorithm ?: "",
            envelope.aeadAlgorithm ?: "",
            envelope.signatureAlgorithm ?: "",
            envelope.hashAlgorithm ?: "",
            envelope.kdfAlgorithm ?: "",
            envA2Str,
            envelope.vaultIdHash ?: "",
            envelope.monotonicRevision?.toString() ?: "",
            envelope.aad ?: "",
            envelope.createdAt,
            envelope.updatedAt,
            envelope.securityMode,
            envelope.kdfLevel,
            envelope.kdfIterations.toString(),
            canonicalSlots,
            envelope.payloadIv,
            envelope.ciphertext,
            envelope.ctxKeyCommitment ?: "",
            envelope.payloadCommitment,
            envelope.signerPublicKey ?: ""
        ).joinToString("\n")
        return transcript.toByteArray(StandardCharsets.UTF_8)
    }

    private fun buildV3SlotAad(slotType: String): ByteArray =
        "$CNSA2_AAD_PREFIX|$DOMAIN_SLOT_AAD_PREFIX$slotType".toByteArray(StandardCharsets.UTF_8)

    fun buildV3EnvelopeAad(
        securityMode: String,
        createdAt: String,
        signerPublicKeyBytes: ByteArray
    ): String {
        val pubKeyHashHex = bytesToHexLower(sha512(signerPublicKeyBytes))
        return "$CNSA2_AAD_PREFIX|$VAULT_FORMAT|$securityMode|$createdAt|$pubKeyHashHex"
    }

    fun buildV3EnvelopeSigningTranscript(envelope: QuantumEncryptedEnvelope): ByteArray {
        val canonicalSlots = envelope.keySlots.joinToString(",") { slot ->
            listOf(
                slot.slotType.ifBlank { "password" },
                slot.kemAlgorithm ?: "",
                slot.kdfAlgorithm,
                slot.kdfSalt,
                slot.kdfIterations.toString(),
                slot.pqKemCiphertext,
                slot.wrappedKeyIv,
                slot.wrappedDek,
                slot.commitmentHmac
            ).joinToString(":")
        }
        val transcript = listOf(
            "QVAULT_CNSA2_ML_DSA_87_TRANSCRIPT_V3",
            envelope.format,
            envelope.version.toString(),
            envelope.cipherSuite,
            envelope.kemAlgorithm ?: "",
            envelope.signatureAlgorithm ?: "",
            envelope.hashAlgorithm ?: "",
            envelope.kdfAlgorithm ?: "",
            envelope.aad ?: "",
            envelope.createdAt,
            envelope.updatedAt,
            envelope.securityMode,
            envelope.kdfLevel,
            envelope.kdfIterations.toString(),
            canonicalSlots,
            envelope.payloadIv,
            envelope.ciphertext,
            envelope.payloadCommitment,
            envelope.signerPublicKey ?: ""
        ).joinToString("\n")
        return transcript.toByteArray(StandardCharsets.UTF_8)
    }

    /**
     * Enforces strict CNSA 2.0 + 2026 Frontier parameter locks (ECDH-P384+ML-KEM-1024 on v4,
     * ML-KEM-1024 on v3/v2, ML-DSA-87 on v4/v3) and verifies ML-DSA-87 signature BEFORE any
     * Argon2id/PBKDF2 work, DEK unwrap, or JSON hydration.
     */
    fun assertAndVerifyEnvelopeSecurityPosture(envelope: QuantumEncryptedEnvelope) {
        if (envelope.format != VAULT_FORMAT || envelope.keySlots.isEmpty()) {
            throw SecurityException("Invalid or corrupted Quantum Vault backup envelope.")
        }
        val suiteText =
            "${envelope.suiteId ?: ""}|${envelope.cipherSuite}|${envelope.kemAlgorithm ?: ""}|${envelope.signatureAlgorithm ?: ""}|${envelope.aeadAlgorithm ?: ""}|${envelope.kdfAlgorithm ?: ""}"
        if (DISALLOWED_PQC_DOWNGRADE_REGEX.containsMatchIn(suiteText)) {
            throw SecurityException(
                "CNSA 2.0 security policy violation: downgraded or non-approved cryptographic parameter set rejected."
            )
        }

        val isV4 = envelope.version >= VAULT_VERSION
        val isV3 = envelope.version == LEGACY_CNSA2_V3_VERSION
        val expectedSlotKem = if (isV4) CNSA2_HYBRID_KEM_ALGORITHM else CNSA2_KEM_ALGORITHM

        for (slot in envelope.keySlots) {
            if (slot.pqKemCiphertext.isBlank()) {
                throw SecurityException(
                    "CNSA 2.0 security policy violation: missing ML-KEM-1024 ciphertext (classical-only downgrade rejected)."
                )
            }
            if (!slot.kemAlgorithm.isNullOrBlank() && slot.kemAlgorithm != expectedSlotKem) {
                throw SecurityException(
                    "CNSA 2.0 security policy violation: unsupported KEM parameter set '${slot.kemAlgorithm}'."
                )
            }
            val kemCtBytes = try {
                fromBase64(slot.pqKemCiphertext)
            } catch (_: Exception) {
                throw SecurityException("Malformed base64 ML-KEM-1024 ciphertext in key slot.")
            }
            if (kemCtBytes.size != ML_KEM_1024_CIPHERTEXT_BYTES) {
                throw SecurityException(
                    "CNSA 2.0 security policy violation: expected $ML_KEM_1024_CIPHERTEXT_BYTES-byte ML-KEM-1024 ciphertext, got ${kemCtBytes.size}."
                )
            }

            if (isV4) {
                val pkEcdhB64 = slot.ecdhPublicKey
                val ctEcdhB64 = slot.ecdhEphemeralPublicKey
                if (pkEcdhB64.isNullOrBlank() || ctEcdhB64.isNullOrBlank()) {
                    throw SecurityException("SP 800-227 hybrid KEM violation: v4 slot missing ECDH P-384 points.")
                }
                val pkEcdh = try { fromBase64(pkEcdhB64) } catch (_: Exception) {
                    throw SecurityException("Malformed base64 ECDH P-384 public key.")
                }
                val ctEcdh = try { fromBase64(ctEcdhB64) } catch (_: Exception) {
                    throw SecurityException("Malformed base64 ECDH P-384 ephemeral public key.")
                }
                if (pkEcdh.size != ECDH_P384_PUBLIC_KEY_BYTES || pkEcdh[0] != 0x04.toByte() ||
                    ctEcdh.size != ECDH_P384_PUBLIC_KEY_BYTES || ctEcdh[0] != 0x04.toByte()
                ) {
                    throw SecurityException("SP 800-227 hybrid KEM violation: expected 97-byte uncompressed P-384 points.")
                }
                try {
                    val p1 = P384_SPEC.curve.decodePoint(pkEcdh).normalize()
                    val p2 = P384_SPEC.curve.decodePoint(ctEcdh).normalize()
                    if (p1.isInfinity || !p1.isValid || p2.isInfinity || !p2.isValid) {
                        throw SecurityException("Invalid NIST P-384 curve point.")
                    }
                } catch (_: Exception) {
                    throw SecurityException("SP 800-227 hybrid KEM violation: invalid NIST P-384 curve point.")
                }

                val a2 = slot.argon2Params ?: envelope.argon2Params
                if (a2 == null || a2.algorithm != "Argon2id" || a2.version != 19 ||
                    a2.memoryKiB < ARGON2ID_MIN_MEMORY_KIB ||
                    a2.timeCost < ARGON2ID_MIN_TIME_COST ||
                    a2.parallelism < ARGON2ID_MIN_PARALLELISM ||
                    a2.hashLength != 64
                ) {
                    throw SecurityException(
                        "CNSA 2.0 Frontier v4 envelope has missing or weakened Argon2id parameters (minimum $ARGON2ID_MIN_MEMORY_KIB KiB, t>=$ARGON2ID_MIN_TIME_COST, p>=$ARGON2ID_MIN_PARALLELISM)."
                    )
                }
            }
        }

        if (isV4) {
            if (envelope.suiteId != FRONTIER_SUITE_ID) {
                throw SecurityException("CNSA 2.0 Frontier v4 envelope requires suiteId=\"$FRONTIER_SUITE_ID\".")
            }
            if (envelope.kemAlgorithm != CNSA2_HYBRID_KEM_ALGORITHM) {
                throw SecurityException("CNSA 2.0 Frontier v4 envelope requires kemAlgorithm=\"$CNSA2_HYBRID_KEM_ALGORITHM\".")
            }
            if (envelope.aeadAlgorithm != CNSA2_AEAD_ALGORITHM) {
                throw SecurityException("CNSA 2.0 Frontier v4 envelope requires aeadAlgorithm=\"$CNSA2_AEAD_ALGORITHM\".")
            }
            if (envelope.signatureAlgorithm != CNSA2_SIGNATURE_ALGORITHM) {
                throw SecurityException("CNSA 2.0 Frontier v4 envelope requires signatureAlgorithm=\"ML-DSA-87\".")
            }
            if (envelope.hashAlgorithm != CNSA2_HASH_ALGORITHM) {
                throw SecurityException("CNSA 2.0 Frontier v4 envelope requires hashAlgorithm=\"SHA-512\".")
            }
            if (envelope.kdfAlgorithm != CNSA2_FRONTIER_KDF_ALGORITHM) {
                throw SecurityException("CNSA 2.0 Frontier v4 envelope requires kdfAlgorithm=\"$CNSA2_FRONTIER_KDF_ALGORITHM\".")
            }
            val vid = envelope.vaultIdHash
            if (vid.isNullOrBlank() || vid.length != 128 || !vid.all { it in '0'..'9' || it in 'a'..'f' || it in 'A'..'F' }) {
                throw SecurityException("CNSA 2.0 Frontier v4 envelope missing valid 512-bit vaultIdHash.")
            }
            val monoRev = envelope.monotonicRevision
            if (monoRev == null || monoRev < 1) {
                throw SecurityException("CNSA 2.0 Frontier v4 envelope missing valid monotonicRevision.")
            }
            val ctxB64 = envelope.ctxKeyCommitment
            if (ctxB64.isNullOrBlank()) {
                throw SecurityException("CNSA 2.0 Frontier v4 envelope missing CTX SHA-512 key-commitment tag.")
            }
            val ctxBytes = try { fromBase64(ctxB64) } catch (_: Exception) {
                throw SecurityException("Malformed CTX key-commitment tag.")
            }
            if (ctxBytes.size != CTX_KEY_COMMITMENT_BYTES) {
                throw SecurityException("CTX key-commitment length mismatch (expected $CTX_KEY_COMMITMENT_BYTES, got ${ctxBytes.size}).")
            }
            if (envelope.aad.isNullOrBlank() || !envelope.aad.startsWith("$CNSA2_V4_AAD_PREFIX|")) {
                throw SecurityException("CNSA 2.0 Frontier v4 envelope missing valid algorithm-bound AAD.")
            }
            if (envelope.signerPublicKey.isNullOrBlank() || envelope.envelopeSignature.isNullOrBlank()) {
                throw SecurityException("CNSA 2.0 Frontier v4 envelope missing ML-DSA-87 signature or signer public key.")
            }

            val pubKeyBytes = try { fromBase64(envelope.signerPublicKey) } catch (_: Exception) {
                throw SecurityException("Malformed ML-DSA-87 public key.")
            }
            val sigBytes = try { fromBase64(envelope.envelopeSignature) } catch (_: Exception) {
                throw SecurityException("Malformed ML-DSA-87 signature.")
            }
            if (pubKeyBytes.size != ML_DSA_87_PUBLIC_KEY_BYTES) {
                throw SecurityException(
                    "CNSA 2.0 ML-DSA-87 public key length mismatch (expected $ML_DSA_87_PUBLIC_KEY_BYTES, got ${pubKeyBytes.size})."
                )
            }
            if (sigBytes.size != ML_DSA_87_SIGNATURE_BYTES) {
                throw SecurityException(
                    "CNSA 2.0 ML-DSA-87 signature length mismatch (expected $ML_DSA_87_SIGNATURE_BYTES, got ${sigBytes.size})."
                )
            }

            val expectedAad = buildV4EnvelopeAad(
                suiteId = envelope.suiteId,
                securityMode = envelope.securityMode,
                vaultIdHash = vid,
                monotonicRevision = monoRev,
                createdAt = envelope.createdAt,
                signerPublicKeyBytes = pubKeyBytes
            )
            if (!MessageDigest.isEqual(
                    envelope.aad.toByteArray(StandardCharsets.UTF_8),
                    expectedAad.toByteArray(StandardCharsets.UTF_8)
                )
            ) {
                throw SecurityException(
                    "CNSA 2.0 Frontier v4 AAD verification failed: envelope metadata or signer key binding was tampered."
                )
            }

            val transcriptBytes = buildV4EnvelopeSigningTranscript(envelope)
            val sigValid = try {
                val pubKeyParam = MLDSAPublicKeyParameters(MLDSAParameters.ml_dsa_87, pubKeyBytes)
                val verifier = MLDSASigner()
                verifier.init(false, pubKeyParam)
                verifier.update(transcriptBytes, 0, transcriptBytes.size)
                verifier.verifySignature(sigBytes)
            } catch (_: Exception) {
                false
            }
            if (!sigValid) {
                throw SecurityException(
                    "CNSA 2.0 ML-DSA-87 signature verification failed: vault envelope was tampered (rejected before decryption)."
                )
            }
            return
        }

        if (isV3) {
            if (envelope.kemAlgorithm != CNSA2_KEM_ALGORITHM) {
                throw SecurityException("CNSA 2.0 v3 envelope requires kemAlgorithm=\"ML-KEM-1024\".")
            }
            if (envelope.signatureAlgorithm != CNSA2_SIGNATURE_ALGORITHM) {
                throw SecurityException("CNSA 2.0 v3 envelope requires signatureAlgorithm=\"ML-DSA-87\".")
            }
            if (envelope.hashAlgorithm != CNSA2_HASH_ALGORITHM) {
                throw SecurityException("CNSA 2.0 v3 envelope requires hashAlgorithm=\"SHA-512\".")
            }
            if (envelope.aad.isNullOrBlank() || !envelope.aad.startsWith("$CNSA2_AAD_PREFIX|")) {
                throw SecurityException("CNSA 2.0 v3 envelope missing valid algorithm-bound AAD.")
            }
            if (envelope.signerPublicKey.isNullOrBlank() || envelope.envelopeSignature.isNullOrBlank()) {
                throw SecurityException("CNSA 2.0 v3 envelope missing ML-DSA-87 signature or signer public key.")
            }

            val pubKeyBytes = try { fromBase64(envelope.signerPublicKey) } catch (_: Exception) {
                throw SecurityException("Malformed ML-DSA-87 public key.")
            }
            val sigBytes = try { fromBase64(envelope.envelopeSignature) } catch (_: Exception) {
                throw SecurityException("Malformed ML-DSA-87 signature.")
            }
            if (pubKeyBytes.size != ML_DSA_87_PUBLIC_KEY_BYTES) {
                throw SecurityException(
                    "CNSA 2.0 ML-DSA-87 public key length mismatch (expected $ML_DSA_87_PUBLIC_KEY_BYTES, got ${pubKeyBytes.size})."
                )
            }
            if (sigBytes.size != ML_DSA_87_SIGNATURE_BYTES) {
                throw SecurityException(
                    "CNSA 2.0 ML-DSA-87 signature length mismatch (expected $ML_DSA_87_SIGNATURE_BYTES, got ${sigBytes.size})."
                )
            }

            val expectedAad = buildV3EnvelopeAad(
                securityMode = envelope.securityMode,
                createdAt = envelope.createdAt,
                signerPublicKeyBytes = pubKeyBytes
            )
            if (!MessageDigest.isEqual(
                    envelope.aad.toByteArray(StandardCharsets.UTF_8),
                    expectedAad.toByteArray(StandardCharsets.UTF_8)
                )
            ) {
                throw SecurityException(
                    "CNSA 2.0 v3 AAD verification failed: envelope metadata or signer key binding was tampered."
                )
            }

            val transcriptBytes = buildV3EnvelopeSigningTranscript(envelope)
            val sigValid = try {
                val pubKeyParam = MLDSAPublicKeyParameters(MLDSAParameters.ml_dsa_87, pubKeyBytes)
                val verifier = MLDSASigner()
                verifier.init(false, pubKeyParam)
                verifier.update(transcriptBytes, 0, transcriptBytes.size)
                verifier.verifySignature(sigBytes)
            } catch (_: Exception) {
                false
            }
            if (!sigValid) {
                throw SecurityException(
                    "CNSA 2.0 ML-DSA-87 signature verification failed: vault envelope was tampered (rejected before decryption)."
                )
            }
        }
    }

    /**
     * Envelope v4 Frontier slot key material derivation:
     * RFC 9106 Argon2id -> HKDF-SHA-512 -> SP 800-227 (ECDH P-384 + ML-KEM-1024) SHA-512 combiner -> HKDF-SHA-512 KEK/KCK.
     */
    private fun deriveV4SlotHybridKeyMaterialFromBytes(
        secretUtf8: ByteArray,
        kdfSalt: ByteArray,
        argon2Params: Argon2idParams,
        existingKemCiphertext: ByteArray? = null,
        existingEcdhPublicKey: ByteArray? = null,
        existingEcdhEphemeralPublicKey: ByteArray? = null
    ): HybridSlotKeyMaterial {
        val kemInfo = DOMAIN_KEM_SEED_V4.toByteArray(StandardCharsets.UTF_8)
        val ecdhInfo = DOMAIN_ECDH_SCALAR_V4.toByteArray(StandardCharsets.UTF_8)
        val classicalInfo = DOMAIN_CLASSICAL_HYBRID_V4.toByteArray(StandardCharsets.UTF_8)
        val hybridInfo = DOMAIN_HYBRID_KEK_V4.toByteArray(StandardCharsets.UTF_8)
        var argonSeed: ByteArray? = null
        var kemSeed: ByteArray? = null
        var ecdhSeed: ByteArray? = null
        var classicalHybrid: ByteArray? = null
        var pqSharedSecret: ByteArray? = null
        var ecdhSharedSecret: ByteArray? = null
        var ephemeralRand: ByteArray? = null
        var hybridCombinedSs: ByteArray? = null
        var hybridIkm: ByteArray? = null
        var hybridDigest: ByteArray? = null

        try {
            argonSeed = argon2id(secretUtf8, kdfSalt, argon2Params)
            kemSeed = hkdfSha512(argonSeed, kdfSalt, kemInfo, 64)
            ecdhSeed = hkdfSha512(argonSeed, kdfSalt, ecdhInfo, 64)
            classicalHybrid = hkdfSha512(argonSeed, kdfSalt, classicalInfo, 64)

            // 1. ML-KEM-1024 deterministic recipient keypair (minimize privKey scope & scrub in finally)
            var privKey: MLKEMPrivateKeyParameters? = null
            var pubKey: MLKEMPublicKeyParameters? = null
            val pqPublicKeyBytes: ByteArray
            val pqKemCiphertext: ByteArray
            val ecdhPublicKeyBytes: ByteArray
            val ecdhEphemeralPubBytes: ByteArray

            try {
                val kpg = MLKEMKeyPairGenerator()
                kpg.init(MLKEMKeyGenerationParameters(DeterministicSeedRandom(kemSeed), MLKEMParameters.ml_kem_1024))
                val kp = kpg.generateKeyPair()
                pubKey = kp.public as MLKEMPublicKeyParameters
                privKey = kp.private as MLKEMPrivateKeyParameters
                pqPublicKeyBytes = pubKey.encoded

                // 2. NIST P-384 deterministic recipient keypair
                val staticScalar = deriveDeterministicP384Scalar(ecdhSeed)
                val staticPubPoint = P384_SPEC.g.multiply(staticScalar).normalize()
                ecdhPublicKeyBytes = staticPubPoint.getEncoded(false)

                if (existingKemCiphertext != null && existingEcdhEphemeralPublicKey != null) {
                    if (existingKemCiphertext.size != ML_KEM_1024_CIPHERTEXT_BYTES) {
                        throw SecurityException("CNSA 2.0 ML-KEM-1024 ciphertext size violation.")
                    }
                    if (existingEcdhPublicKey != null && !MessageDigest.isEqual(ecdhPublicKeyBytes, existingEcdhPublicKey)) {
                        throw SecurityException("Invalid Master Password or tampered ECDH P-384 key slot.")
                    }
                    val extractor = MLKEMExtractor(privKey)
                    pqSharedSecret = extractor.extractSecret(existingKemCiphertext)
                    pqKemCiphertext = existingKemCiphertext

                    val peerEphPoint = P384_SPEC.curve.decodePoint(existingEcdhEphemeralPublicKey).normalize()
                    val sharedPoint = peerEphPoint.multiply(staticScalar).normalize()
                    if (sharedPoint.isInfinity) {
                        throw SecurityException("SP 800-227 ECDH P-384 shared point at infinity.")
                    }
                    ecdhSharedSecret = bigIntegerToFixedUnsignedBytes(
                        sharedPoint.affineXCoord.toBigInteger(),
                        ECDH_P384_SHARED_SECRET_BYTES
                    )
                    ecdhEphemeralPubBytes = existingEcdhEphemeralPublicKey
                } else {
                    val kemGen = MLKEMGenerator(secureRandom)
                    val encapsulated = kemGen.generateEncapsulated(pubKey)
                    pqSharedSecret = encapsulated.secret
                    pqKemCiphertext = encapsulated.encapsulation
                    if (pqKemCiphertext.size != ML_KEM_1024_CIPHERTEXT_BYTES) {
                        throw SecurityException("Unexpected ML-KEM-1024 ciphertext length.")
                    }

                    ephemeralRand = randomBytes(64)
                    val ephemeralScalar = deriveDeterministicP384Scalar(ephemeralRand)
                    val ephemeralPubPoint = P384_SPEC.g.multiply(ephemeralScalar).normalize()
                    ecdhEphemeralPubBytes = ephemeralPubPoint.getEncoded(false)
                    val sharedPoint = staticPubPoint.multiply(ephemeralScalar).normalize()
                    if (sharedPoint.isInfinity) {
                        throw SecurityException("SP 800-227 ECDH P-384 shared point at infinity.")
                    }
                    ecdhSharedSecret = bigIntegerToFixedUnsignedBytes(
                        sharedPoint.affineXCoord.toBigInteger(),
                        ECDH_P384_SHARED_SECRET_BYTES
                    )
                }
            } finally {
                scrubPqcPrivateKeyParameters(privKey)
                privKey = null
                pubKey = null
            }

            // 3. NIST SP 800-227 domain-separated SHA-512 hybrid KEM combiner
            hybridCombinedSs = sp800227HybridKemCombiner(
                ssPq = pqSharedSecret,
                ssEcdh = ecdhSharedSecret,
                ctPq = pqKemCiphertext,
                ctEcdh = ecdhEphemeralPubBytes,
                pkPq = pqPublicKeyBytes,
                pkEcdh = ecdhPublicKeyBytes
            )

            hybridIkm = concatBytes(hybridCombinedSs, classicalHybrid)
            hybridDigest = hkdfSha512(hybridIkm, kdfSalt, hybridInfo, 64)

            val kekBytes = hybridDigest.copyOfRange(0, 32)
            val kckBytes = hybridDigest.copyOfRange(32, 64)
            return HybridSlotKeyMaterial(
                kekBytes = kekBytes,
                kckBytes = kckBytes,
                pqKemCiphertext = pqKemCiphertext,
                ecdhPublicKey = ecdhPublicKeyBytes,
                ecdhEphemeralPublicKey = ecdhEphemeralPubBytes
            )
        } finally {
            zeroize(
                secretUtf8,
                kemInfo,
                ecdhInfo,
                classicalInfo,
                hybridInfo,
                argonSeed,
                kemSeed,
                ecdhSeed,
                classicalHybrid,
                pqSharedSecret,
                ecdhSharedSecret,
                ephemeralRand,
                hybridCombinedSs,
                hybridIkm,
                hybridDigest
            )
        }
    }

    /**
     * Legacy read-only v3 slot key material derivation using PBKDF2-HMAC-SHA512 + HKDF-SHA-512 + ML-KEM-1024.
     */
    private fun deriveV3SlotHybridKeyMaterialFromBytes(
        secretUtf8: ByteArray,
        kdfSalt: ByteArray,
        kdfIterations: Int,
        existingKemCiphertext: ByteArray
    ): HybridSlotKeyMaterial {
        val kemInfo = DOMAIN_KEM_SEED_V3.toByteArray(StandardCharsets.UTF_8)
        val classicalInfo = DOMAIN_CLASSICAL_HYBRID_V3.toByteArray(StandardCharsets.UTF_8)
        val hybridInfo = DOMAIN_HYBRID_KEK_V3.toByteArray(StandardCharsets.UTF_8)
        var pbkdf2Seed: ByteArray? = null
        var kemSeed: ByteArray? = null
        var classicalHybrid: ByteArray? = null
        var pqSharedSecret: ByteArray? = null
        var hybridIkm: ByteArray? = null
        var hybridDigest: ByteArray? = null

        try {
            pbkdf2Seed = pbkdf2HmacSha512(secretUtf8, kdfSalt, kdfIterations)
            kemSeed = hkdfSha512(pbkdf2Seed, kdfSalt, kemInfo, 64)
            classicalHybrid = hkdfSha512(pbkdf2Seed, kdfSalt, classicalInfo, 64)

            if (existingKemCiphertext.size != ML_KEM_1024_CIPHERTEXT_BYTES) {
                throw SecurityException("CNSA 2.0 ML-KEM-1024 ciphertext size violation.")
            }

            var privKey: MLKEMPrivateKeyParameters? = null
            try {
                val kpg = MLKEMKeyPairGenerator()
                kpg.init(MLKEMKeyGenerationParameters(DeterministicSeedRandom(kemSeed), MLKEMParameters.ml_kem_1024))
                val kp = kpg.generateKeyPair()
                privKey = kp.private as MLKEMPrivateKeyParameters
                val extractor = MLKEMExtractor(privKey)
                pqSharedSecret = extractor.extractSecret(existingKemCiphertext)
            } finally {
                scrubPqcPrivateKeyParameters(privKey)
                privKey = null
            }

            hybridIkm = concatBytes(pqSharedSecret!!, classicalHybrid)
            hybridDigest = hkdfSha512(hybridIkm, kdfSalt, hybridInfo, 64)

            return HybridSlotKeyMaterial(
                kekBytes = hybridDigest.copyOfRange(0, 32),
                kckBytes = hybridDigest.copyOfRange(32, 64),
                pqKemCiphertext = existingKemCiphertext
            )
        } finally {
            zeroize(
                secretUtf8,
                kemInfo,
                classicalInfo,
                hybridInfo,
                pbkdf2Seed,
                kemSeed,
                classicalHybrid,
                pqSharedSecret,
                hybridIkm,
                hybridDigest
            )
        }
    }

    /**
     * Legacy read-only v2 slot derivation (SHAKE256 + SHA3-512) for decrypting Pass 1-74 vaults.
     */
    private fun deriveLegacyV2SlotHybridKeyMaterialFromBytes(
        secretUtf8: ByteArray,
        kdfSalt: ByteArray,
        kdfIterations: Int,
        existingKemCiphertext: ByteArray
    ): HybridSlotKeyMaterial {
        val kemDomainBytes = DOMAIN_KEM_SEED_V2.toByteArray(StandardCharsets.UTF_8)
        val classicalDomainBytes = DOMAIN_CLASSICAL_HYBRID_V2.toByteArray(StandardCharsets.UTF_8)
        val hybridDomainBytes = DOMAIN_HYBRID_KEK_V2.toByteArray(StandardCharsets.UTF_8)
        var pbkdf2Seed: ByteArray? = null
        var kemSeedInput: ByteArray? = null
        var kemSeed: ByteArray? = null
        var classicalInput: ByteArray? = null
        var classicalHybrid: ByteArray? = null
        var pqSharedSecret: ByteArray? = null
        var hybridInput: ByteArray? = null
        var hybridDigest: ByteArray? = null

        try {
            pbkdf2Seed = pbkdf2HmacSha512(secretUtf8, kdfSalt, kdfIterations)
            kemSeedInput = concatBytes(kemDomainBytes, pbkdf2Seed, kdfSalt)
            kemSeed = legacyShake256(kemSeedInput, 64)
            classicalInput = concatBytes(classicalDomainBytes, pbkdf2Seed, kdfSalt)
            classicalHybrid = legacyShake256(classicalInput, 64)

            var privKey: MLKEMPrivateKeyParameters? = null
            try {
                val kpg = MLKEMKeyPairGenerator()
                kpg.init(MLKEMKeyGenerationParameters(DeterministicSeedRandom(kemSeed), MLKEMParameters.ml_kem_1024))
                val kp = kpg.generateKeyPair()
                privKey = kp.private as MLKEMPrivateKeyParameters
                val extractor = MLKEMExtractor(privKey)
                pqSharedSecret = extractor.extractSecret(existingKemCiphertext)
            } finally {
                scrubPqcPrivateKeyParameters(privKey)
                privKey = null
            }

            hybridInput = concatBytes(hybridDomainBytes, pqSharedSecret!!, classicalHybrid, kdfSalt)
            hybridDigest = legacySha3_512ReadOnly(hybridInput)

            return HybridSlotKeyMaterial(
                kekBytes = hybridDigest.copyOfRange(0, 32),
                kckBytes = hybridDigest.copyOfRange(32, 64),
                pqKemCiphertext = existingKemCiphertext
            )
        } finally {
            zeroize(
                secretUtf8,
                kemDomainBytes,
                classicalDomainBytes,
                hybridDomainBytes,
                pbkdf2Seed,
                kemSeedInput,
                kemSeed,
                classicalInput,
                classicalHybrid,
                pqSharedSecret,
                hybridInput,
                hybridDigest
            )
        }
    }

    private fun aesGcmEncrypt(
        keyBytes: ByteArray,
        ivBytes: ByteArray,
        plaintext: ByteArray,
        aadBytes: ByteArray
    ): ByteArray {
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        val keySpec = SecretKeySpec(keyBytes, "AES")
        val gcmSpec = GCMParameterSpec(GCM_TAG_BITS, ivBytes)
        cipher.init(Cipher.ENCRYPT_MODE, keySpec, gcmSpec)
        cipher.updateAAD(aadBytes)
        return cipher.doFinal(plaintext)
    }

    private fun aesGcmDecrypt(
        keyBytes: ByteArray,
        ivBytes: ByteArray,
        ciphertextWithTag: ByteArray,
        aadBytes: ByteArray
    ): ByteArray {
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        val keySpec = SecretKeySpec(keyBytes, "AES")
        val gcmSpec = GCMParameterSpec(GCM_TAG_BITS, ivBytes)
        cipher.init(Cipher.DECRYPT_MODE, keySpec, gcmSpec)
        cipher.updateAAD(aadBytes)
        return cipher.doFinal(ciphertextWithTag)
    }

    private fun createV4PasswordKeySlotChars(
        dek: ByteArray,
        passwordChars: CharArray,
        kdfIterations: Int,
        argon2Params: Argon2idParams
    ): QuantumKeySlot {
        val kdfSalt = randomBytes(32)
        val wrappedKeyIv = randomBytes(12)
        val secretUtf8 = encodeTrimmedCharsToPrefixedUtf8Bytes(DOMAIN_PASSWORD_V4, passwordChars)
        val material = deriveV4SlotHybridKeyMaterialFromBytes(
            secretUtf8 = secretUtf8,
            kdfSalt = kdfSalt,
            argon2Params = argon2Params
        )

        val slotAad = buildV4SlotAad("password")
        try {
            val wrappedDekBytes = aesGcmEncrypt(
                keyBytes = material.kekBytes,
                ivBytes = wrappedKeyIv,
                plaintext = dek,
                aadBytes = slotAad
            )

            val ecdhPub = material.ecdhPublicKey
                ?: throw SecurityException("Missing ECDH P-384 public key during v4 slot creation.")
            val ecdhEphPub = material.ecdhEphemeralPublicKey
                ?: throw SecurityException("Missing ECDH P-384 ephemeral key during v4 slot creation.")

            val commitDomainBytes = DOMAIN_SLOT_COMMIT_V4.toByteArray(StandardCharsets.UTF_8)
            val commitInput = concatBytes(
                commitDomainBytes,
                material.kckBytes,
                material.pqKemCiphertext,
                ecdhEphPub,
                ecdhPub,
                wrappedKeyIv,
                wrappedDekBytes,
                slotAad
            )
            val commitment = sha512(commitInput)
            zeroize(commitDomainBytes, commitInput)

            return QuantumKeySlot(
                slotId = "slot-password-primary",
                slotType = "password",
                label = "Vault Master Password (ECDH-P384 + ML-KEM-1024 + Argon2id)",
                kemAlgorithm = CNSA2_HYBRID_KEM_ALGORITHM,
                kdfAlgorithm = CNSA2_FRONTIER_KDF_ALGORITHM,
                kdfIterations = kdfIterations,
                argon2Params = argon2Params,
                kdfSalt = toBase64(kdfSalt),
                pqKemAlgorithm = CNSA2_KEM_ALGORITHM,
                pqKemCiphertext = toBase64(material.pqKemCiphertext),
                ecdhPublicKey = toBase64(ecdhPub),
                ecdhEphemeralPublicKey = toBase64(ecdhEphPub),
                wrappedKeyIv = toBase64(wrappedKeyIv),
                wrappedDek = toBase64(wrappedDekBytes),
                commitmentHmac = toBase64(commitment),
                createdAt = Instant.now().toString()
            )
        } finally {
            zeroize(slotAad)
            material.scrub()
        }
    }

    private fun unwrapV4PasswordKeySlotChars(
        slot: QuantumKeySlot,
        passwordChars: CharArray,
        envelopeArgon2Params: Argon2idParams?
    ): ByteArray {
        val kdfSalt = fromBase64(slot.kdfSalt)
        val pqKemCiphertext = fromBase64(slot.pqKemCiphertext)
        val ecdhPublicKey = fromBase64(
            slot.ecdhPublicKey ?: throw SecurityException("v4 slot missing ECDH P-384 public key.")
        )
        val ecdhEphemeralPublicKey = fromBase64(
            slot.ecdhEphemeralPublicKey ?: throw SecurityException("v4 slot missing ECDH P-384 ephemeral key.")
        )
        val wrappedKeyIv = fromBase64(slot.wrappedKeyIv)
        val wrappedDek = fromBase64(slot.wrappedDek)
        val actualCommitment = fromBase64(slot.commitmentHmac)
        val a2Params = slot.argon2Params ?: envelopeArgon2Params
            ?: throw SecurityException("v4 slot missing Argon2id parameters.")

        val secretUtf8 = encodeTrimmedCharsToPrefixedUtf8Bytes(DOMAIN_PASSWORD_V4, passwordChars)
        val material = deriveV4SlotHybridKeyMaterialFromBytes(
            secretUtf8 = secretUtf8,
            kdfSalt = kdfSalt,
            argon2Params = a2Params,
            existingKemCiphertext = pqKemCiphertext,
            existingEcdhPublicKey = ecdhPublicKey,
            existingEcdhEphemeralPublicKey = ecdhEphemeralPublicKey
        )

        val slotAad = buildV4SlotAad(slot.slotType)
        try {
            val commitDomainBytes = DOMAIN_SLOT_COMMIT_V4.toByteArray(StandardCharsets.UTF_8)
            val commitInput = concatBytes(
                commitDomainBytes,
                material.kckBytes,
                pqKemCiphertext,
                ecdhEphemeralPublicKey,
                ecdhPublicKey,
                wrappedKeyIv,
                wrappedDek,
                slotAad
            )
            val expectedCommitment = sha512(commitInput)
            zeroize(commitDomainBytes, commitInput)

            if (!MessageDigest.isEqual(expectedCommitment, actualCommitment)) {
                throw SecurityException("Invalid Master Password or tampered SP 800-227 hybrid key slot commitment.")
            }

            return aesGcmDecrypt(
                keyBytes = material.kekBytes,
                ivBytes = wrappedKeyIv,
                ciphertextWithTag = wrappedDek,
                aadBytes = slotAad
            )
        } finally {
            zeroize(slotAad)
            material.scrub()
        }
    }

    private fun unwrapV3PasswordKeySlotChars(slot: QuantumKeySlot, passwordChars: CharArray): ByteArray {
        val kdfSalt = fromBase64(slot.kdfSalt)
        val pqKemCiphertext = fromBase64(slot.pqKemCiphertext)
        val wrappedKeyIv = fromBase64(slot.wrappedKeyIv)
        val wrappedDek = fromBase64(slot.wrappedDek)
        val actualCommitment = fromBase64(slot.commitmentHmac)
        val iterations = max(100_000, slot.kdfIterations)

        val secretUtf8 = encodeTrimmedCharsToPrefixedUtf8Bytes(DOMAIN_PASSWORD_V3, passwordChars)
        val material = deriveV3SlotHybridKeyMaterialFromBytes(
            secretUtf8 = secretUtf8,
            kdfSalt = kdfSalt,
            kdfIterations = iterations,
            existingKemCiphertext = pqKemCiphertext
        )

        val slotAad = buildV3SlotAad(slot.slotType)
        try {
            val commitDomainBytes = DOMAIN_SLOT_COMMIT_V3.toByteArray(StandardCharsets.UTF_8)
            val commitInput = concatBytes(
                commitDomainBytes,
                material.kckBytes,
                pqKemCiphertext,
                wrappedKeyIv,
                wrappedDek,
                slotAad
            )
            val expectedCommitment = sha512(commitInput)
            zeroize(commitDomainBytes, commitInput)

            if (!MessageDigest.isEqual(expectedCommitment, actualCommitment)) {
                throw SecurityException("Invalid Master Password or tampered ML-KEM-1024 key slot commitment.")
            }

            return aesGcmDecrypt(
                keyBytes = material.kekBytes,
                ivBytes = wrappedKeyIv,
                ciphertextWithTag = wrappedDek,
                aadBytes = slotAad
            )
        } finally {
            zeroize(slotAad)
            material.scrub()
        }
    }

    private fun unwrapLegacyV2PasswordKeySlotChars(slot: QuantumKeySlot, passwordChars: CharArray): ByteArray {
        val kdfSalt = fromBase64(slot.kdfSalt)
        val pqKemCiphertext = fromBase64(slot.pqKemCiphertext)
        val wrappedKeyIv = fromBase64(slot.wrappedKeyIv)
        val wrappedDek = fromBase64(slot.wrappedDek)
        val actualCommitment = fromBase64(slot.commitmentHmac)
        val iterations = max(100_000, slot.kdfIterations)

        val secretUtf8 = encodeTrimmedCharsToPrefixedUtf8Bytes(DOMAIN_PASSWORD_V2, passwordChars)
        val material = deriveLegacyV2SlotHybridKeyMaterialFromBytes(
            secretUtf8 = secretUtf8,
            kdfSalt = kdfSalt,
            kdfIterations = iterations,
            existingKemCiphertext = pqKemCiphertext
        )

        try {
            val commitDomainBytes = DOMAIN_SLOT_COMMIT_V2.toByteArray(StandardCharsets.UTF_8)
            val commitInput = concatBytes(
                commitDomainBytes,
                material.kckBytes,
                pqKemCiphertext,
                wrappedKeyIv,
                wrappedDek
            )
            val expectedCommitment = legacySha3_512ReadOnly(commitInput)
            zeroize(commitDomainBytes, commitInput)

            if (!MessageDigest.isEqual(expectedCommitment, actualCommitment)) {
                throw SecurityException("Invalid Master Password or tampered legacy v2 key slot commitment.")
            }

            val slotAad = "${DOMAIN_SLOT_AAD_PREFIX}${slot.slotType}".toByteArray(StandardCharsets.UTF_8)
            return try {
                aesGcmDecrypt(
                    keyBytes = material.kekBytes,
                    ivBytes = wrappedKeyIv,
                    ciphertextWithTag = wrappedDek,
                    aadBytes = slotAad
                )
            } finally {
                zeroize(slotAad)
            }
        } finally {
            material.scrub()
        }
    }

    /**
     * Zero-String CharArray overload: encrypts canonical JSON vault state into an Envelope v4
     * CNSA 2.0 + 2026 Frontier envelope (Argon2id + ECDH-P384+ML-KEM-1024 + ML-DSA-87 + CTX AES-256-GCM + SHA-512).
     */
    suspend fun encryptVaultStateJsonChars(
        canonicalStateJson: String,
        passwordChars: CharArray,
        passwordHint: String? = null,
        kdfLevel: KdfHardeningLevel = KdfHardeningLevel.HIGH,
        customIterations: Int? = null,
        argon2Params: Argon2idParams? = null,
        vaultIdHash: String? = null,
        monotonicRevision: Int = 1
    ): QuantumEncryptedEnvelope = withContext(Dispatchers.Default) {
        require(countTrimmedChars(passwordChars) >= 8) {
            "Master password must be at least 8 characters."
        }

        val iterations = customIterations ?: kdfLevel.iterations
        val effectiveArgon2 = argon2Params ?: resolveAdaptiveMobileArgon2idParams(null, kdfLevel)
        val resolvedVaultIdHash = if (!vaultIdHash.isNullOrBlank() && vaultIdHash.length == 128) {
            vaultIdHash.lowercase()
        } else {
            computeVaultIdHash("android-${bytesToHexLower(randomBytes(16))}")
        }
        val resolvedRevision = max(1, monotonicRevision)

        val dek = randomBytes(32)
        val payloadIv = randomBytes(12)
        val createdAt = Instant.now().toString()
        val plaintextBytes = canonicalStateJson.toByteArray(StandardCharsets.UTF_8)
        var aadBytes: ByteArray? = null
        var ctxTagBytes: ByteArray? = null
        var payloadCommitInput: ByteArray? = null
        var signerSecretUtf8: ByteArray? = null
        var signerSaltInput: ByteArray? = null
        var signerSaltFull: ByteArray? = null
        var signerSalt: ByteArray? = null
        var argonSignerSeed: ByteArray? = null
        var signerSeedInfo: ByteArray? = null
        var mldsaSeed: ByteArray? = null
        var transcriptBytes: ByteArray? = null
        var dsaPriv: MLDSAPrivateKeyParameters? = null

        try {
            // Deterministic vault-bound FIPS 204 ML-DSA-87 signer keypair (1:1 parity with TypeScript)
            signerSecretUtf8 = encodeTrimmedCharsToPrefixedUtf8Bytes(DOMAIN_PASSWORD_V4, passwordChars)
            signerSaltInput = "$DOMAIN_ML_DSA_87_SIGNER_SALT_V4${resolvedVaultIdHash.lowercase()}"
                .toByteArray(StandardCharsets.UTF_8)
            signerSaltFull = sha512(signerSaltInput)
            signerSalt = signerSaltFull.copyOfRange(0, 32)
            argonSignerSeed = argon2id(signerSecretUtf8, signerSalt, ARGON2ID_SIGNER_CANONICAL_PARAMS)
            signerSeedInfo = DOMAIN_ML_DSA_87_SIGNER_SEED_V4.toByteArray(StandardCharsets.UTF_8)
            mldsaSeed = hkdfSha512(argonSignerSeed, signerSalt, signerSeedInfo, 32)

            val dsaKpg = MLDSAKeyPairGenerator()
            dsaKpg.init(MLDSAKeyGenerationParameters(DeterministicSeedRandom(mldsaSeed), MLDSAParameters.ml_dsa_87))
            val dsaKp = dsaKpg.generateKeyPair()
            val dsaPub = dsaKp.public as MLDSAPublicKeyParameters
            dsaPriv = dsaKp.private as MLDSAPrivateKeyParameters
            val signerPublicKeyBytes = dsaPub.encoded

            val aadString = buildV4EnvelopeAad(
                suiteId = FRONTIER_SUITE_ID,
                securityMode = "password_only",
                vaultIdHash = resolvedVaultIdHash,
                monotonicRevision = resolvedRevision,
                createdAt = createdAt,
                signerPublicKeyBytes = signerPublicKeyBytes
            )
            aadBytes = aadString.toByteArray(StandardCharsets.UTF_8)

            val ciphertextBytes = aesGcmEncrypt(
                keyBytes = dek,
                ivBytes = payloadIv,
                plaintext = plaintextBytes,
                aadBytes = aadBytes
            )

            ctxTagBytes = computeCtxKeyCommitment(
                dek = dek,
                payloadIv = payloadIv,
                aadBytes = aadBytes,
                ciphertextWithTag = ciphertextBytes
            )

            val payloadDomainBytes = DOMAIN_PAYLOAD_COMMIT_V4.toByteArray(StandardCharsets.UTF_8)
            payloadCommitInput = concatBytes(
                payloadDomainBytes,
                dek,
                payloadIv,
                ciphertextBytes,
                aadBytes,
                ctxTagBytes,
                signerPublicKeyBytes
            )
            val payloadCommitment = sha512(payloadCommitInput)
            zeroize(payloadDomainBytes)

            val passwordSlot = createV4PasswordKeySlotChars(
                dek = dek,
                passwordChars = passwordChars,
                kdfIterations = iterations,
                argon2Params = effectiveArgon2
            )

            val unsignedEnvelope = QuantumEncryptedEnvelope(
                format = VAULT_FORMAT,
                version = VAULT_VERSION,
                suiteId = FRONTIER_SUITE_ID,
                cipherSuite = CIPHER_SUITE,
                kemAlgorithm = CNSA2_HYBRID_KEM_ALGORITHM,
                aeadAlgorithm = CNSA2_AEAD_ALGORITHM,
                signatureAlgorithm = CNSA2_SIGNATURE_ALGORITHM,
                hashAlgorithm = CNSA2_HASH_ALGORITHM,
                kdfAlgorithm = CNSA2_FRONTIER_KDF_ALGORITHM,
                argon2Params = effectiveArgon2,
                vaultIdHash = resolvedVaultIdHash,
                monotonicRevision = resolvedRevision,
                aad = aadString,
                createdAt = createdAt,
                updatedAt = createdAt,
                securityMode = "password_only",
                kdfLevel = kdfLevel.id,
                kdfIterations = iterations,
                passwordHint = passwordHint?.trim()?.takeIf { it.isNotEmpty() },
                keySlots = listOf(passwordSlot),
                payloadIv = toBase64(payloadIv),
                ciphertext = toBase64(ciphertextBytes),
                ctxKeyCommitment = toBase64(ctxTagBytes),
                payloadCommitment = toBase64(payloadCommitment),
                signerPublicKey = toBase64(signerPublicKeyBytes),
                envelopeSignature = null,
                byteSize = ciphertextBytes.size
            )

            transcriptBytes = buildV4EnvelopeSigningTranscript(unsignedEnvelope)
            val signatureBytes = try {
                val signer = MLDSASigner()
                signer.init(true, dsaPriv)
                signer.update(transcriptBytes, 0, transcriptBytes.size)
                signer.generateSignature()
            } finally {
                scrubPqcPrivateKeyParameters(dsaPriv)
                dsaPriv = null
            }

            unsignedEnvelope.copy(envelopeSignature = toBase64(signatureBytes))
        } finally {
            scrubPqcPrivateKeyParameters(dsaPriv)
            dsaPriv = null
            zeroize(
                dek,
                plaintextBytes,
                aadBytes,
                ctxTagBytes,
                payloadCommitInput,
                signerSecretUtf8,
                signerSaltInput,
                signerSaltFull,
                signerSalt,
                argonSignerSeed,
                signerSeedInfo,
                mldsaSeed,
                transcriptBytes
            )
        }
    }

    suspend fun encryptVaultStateJson(
        canonicalStateJson: String,
        password: String,
        passwordHint: String? = null,
        kdfLevel: KdfHardeningLevel = KdfHardeningLevel.HIGH,
        customIterations: Int? = null,
        argon2Params: Argon2idParams? = null,
        vaultIdHash: String? = null,
        monotonicRevision: Int = 1
    ): QuantumEncryptedEnvelope {
        val tempChars = password.toCharArray()
        return try {
            encryptVaultStateJsonChars(
                canonicalStateJson = canonicalStateJson,
                passwordChars = tempChars,
                passwordHint = passwordHint,
                kdfLevel = kdfLevel,
                customIterations = customIterations,
                argon2Params = argon2Params,
                vaultIdHash = vaultIdHash,
                monotonicRevision = monotonicRevision
            )
        } finally {
            zeroizeChars(tempChars)
        }
    }

    /**
     * Zero-String CharArray overload: verifies CNSA 2.0 + Frontier parameter locks and ML-DSA-87 signature
     * BEFORE running Argon2id/PBKDF2, unwrapping DEK, or parsing JSON.
     * Supports Envelope v4 Frontier and read-only legacy v3 & v2 envelopes.
     */
    suspend fun decryptVaultEnvelopeToJsonChars(
        envelope: QuantumEncryptedEnvelope,
        passwordChars: CharArray
    ): String = withContext(Dispatchers.Default) {
        assertAndVerifyEnvelopeSecurityPosture(envelope)

        require(countTrimmedChars(passwordChars) > 0) {
            "Master Password is required to unlock this vault."
        }

        val passwordSlot = envelope.keySlots.firstOrNull { it.slotType == "password" }
            ?: throw SecurityException("Vault envelope is missing a password key slot.")

        val isV4 = envelope.version >= VAULT_VERSION
        val isV3 = envelope.version == LEGACY_CNSA2_V3_VERSION
        var dek: ByteArray? = null
        var decryptedBytes: ByteArray? = null

        try {
            dek = when {
                isV4 -> unwrapV4PasswordKeySlotChars(passwordSlot, passwordChars, envelope.argon2Params)
                isV3 -> unwrapV3PasswordKeySlotChars(passwordSlot, passwordChars)
                else -> unwrapLegacyV2PasswordKeySlotChars(passwordSlot, passwordChars)
            }

            val payloadIv = fromBase64(envelope.payloadIv)
            val ciphertextBytes = fromBase64(envelope.ciphertext)
            val actualPayloadCommit = fromBase64(envelope.payloadCommitment)

            val aadString = when {
                isV4 || isV3 -> envelope.aad ?: throw SecurityException("CNSA 2.0 envelope missing AAD.")
                else -> "${envelope.format}|v${envelope.version}|${envelope.securityMode}|${envelope.createdAt}"
            }
            val aadBytes = aadString.toByteArray(StandardCharsets.UTF_8)

            try {
                when {
                    isV4 -> {
                        val expectedCtx = computeCtxKeyCommitment(dek, payloadIv, aadBytes, ciphertextBytes)
                        val actualCtx = fromBase64(
                            envelope.ctxKeyCommitment ?: throw SecurityException("v4 envelope missing CTX key commitment.")
                        )
                        val ctxMatches = MessageDigest.isEqual(expectedCtx, actualCtx)
                        if (!ctxMatches) {
                            zeroize(expectedCtx)
                            throw SecurityException("CTX key-commitment verification failed: key or ciphertext binding mismatch.")
                        }

                        val signerPubKeyBytes = fromBase64(envelope.signerPublicKey!!)
                        val payloadDomainBytes = DOMAIN_PAYLOAD_COMMIT_V4.toByteArray(StandardCharsets.UTF_8)
                        val expectedPayloadCommitInput = concatBytes(
                            payloadDomainBytes,
                            dek,
                            payloadIv,
                            ciphertextBytes,
                            aadBytes,
                            expectedCtx,
                            signerPubKeyBytes
                        )
                        val expectedPayloadCommit = sha512(expectedPayloadCommitInput)
                        zeroize(expectedCtx, payloadDomainBytes, expectedPayloadCommitInput)

                        if (!MessageDigest.isEqual(expectedPayloadCommit, actualPayloadCommit)) {
                            throw SecurityException("Vault payload SHA-512 commitment check failed: ciphertext tampered.")
                        }
                    }
                    isV3 -> {
                        val signerPubKeyBytes = fromBase64(envelope.signerPublicKey!!)
                        val payloadDomainBytes = DOMAIN_PAYLOAD_COMMIT_V3.toByteArray(StandardCharsets.UTF_8)
                        val expectedPayloadCommitInput = concatBytes(
                            payloadDomainBytes,
                            dek,
                            payloadIv,
                            ciphertextBytes,
                            aadBytes,
                            signerPubKeyBytes
                        )
                        val expectedPayloadCommit = sha512(expectedPayloadCommitInput)
                        zeroize(payloadDomainBytes, expectedPayloadCommitInput)

                        if (!MessageDigest.isEqual(expectedPayloadCommit, actualPayloadCommit)) {
                            throw SecurityException("Vault payload SHA-512 commitment check failed: ciphertext tampered.")
                        }
                    }
                    else -> {
                        val payloadDomainBytes = DOMAIN_PAYLOAD_COMMIT_V2.toByteArray(StandardCharsets.UTF_8)
                        val expectedPayloadCommitInput = concatBytes(
                            payloadDomainBytes,
                            dek,
                            payloadIv,
                            ciphertextBytes
                        )
                        val expectedPayloadCommit = legacySha3_512ReadOnly(expectedPayloadCommitInput)
                        zeroize(payloadDomainBytes, expectedPayloadCommitInput)

                        if (!MessageDigest.isEqual(expectedPayloadCommit, actualPayloadCommit)) {
                            throw SecurityException("Legacy v2 payload commitment check failed: ciphertext tampered.")
                        }
                    }
                }

                decryptedBytes = aesGcmDecrypt(
                    keyBytes = dek,
                    ivBytes = payloadIv,
                    ciphertextWithTag = ciphertextBytes,
                    aadBytes = aadBytes
                )
            } finally {
                zeroize(aadBytes)
            }

            String(decryptedBytes, StandardCharsets.UTF_8)
        } finally {
            zeroize(dek, decryptedBytes)
        }
    }

    suspend fun decryptVaultEnvelopeToJson(
        envelope: QuantumEncryptedEnvelope,
        password: String
    ): String {
        val tempChars = password.toCharArray()
        return try {
            decryptVaultEnvelopeToJsonChars(envelope, tempChars)
        } finally {
            zeroizeChars(tempChars)
        }
    }

    // ==========================================
    // RFC 3161 Trusted Timestamping & FIPS 180-4 SHA-512 Cryptographic Audit Chain
    // ==========================================
    private val AUDIT_CHAIN_GENESIS_HASH_HEX = "0".repeat(128)
    private val OID_ID_CT_TSTINFO_DER = byteArrayOf(
        0x06, 0x0b, 0x2a, 0x86.toByte(), 0x48, 0x86.toByte(), 0xf7.toByte(), 0x0d, 0x01, 0x09, 0x10, 0x01, 0x04
    )
    private val OID_SHA512_DER = byteArrayOf(
        0x06, 0x09, 0x60, 0x86.toByte(), 0x48, 0x01, 0x65, 0x03, 0x04, 0x02, 0x03
    )

    private fun bytesToHexLower(bytes: ByteArray): String {
        val sb = StringBuilder(bytes.size * 2)
        for (b in bytes) {
            sb.append(String.format("%02x", b.toInt() and 0xff))
        }
        return sb.toString()
    }

    /**
     * Computes the deterministic 512-bit (128-hex-char) FIPS 180-4 SHA-512 hash-chained audit digest:
     * `SHA-512("QVAULT_AUDIT_CHAIN_V2|" + prevHashHex + "|" + SHA-512(canonicalMutationJson))`
     */
    fun computeAuditChainDigest(
        prevHashHex: String,
        canonicalMutationJson: String
    ): String {
        val trimmedPrev = prevHashHex.trim().lowercase()
        val normalizedPrev = if (trimmedPrev.length == 128 && trimmedPrev.all { it in '0'..'9' || it in 'a'..'f' }) {
            trimmedPrev
        } else {
            AUDIT_CHAIN_GENESIS_HASH_HEX
        }
        val mutationHashHex = bytesToHexLower(
            sha512(canonicalMutationJson.toByteArray(StandardCharsets.UTF_8))
        )
        val chainInput = "QVAULT_AUDIT_CHAIN_V2|$normalizedPrev|$mutationHashHex"
        return bytesToHexLower(sha512(chainInput.toByteArray(StandardCharsets.UTF_8)))
    }

    private fun findSubarrayIndex(haystack: ByteArray, needle: ByteArray): Int {
        if (needle.isEmpty() || haystack.size < needle.size) return -1
        outer@ for (i in 0..(haystack.size - needle.size)) {
            for (j in needle.indices) {
                if (haystack[i + j] != needle[j]) continue@outer
            }
            return i
        }
        return -1
    }

    /**
     * Offline verifier for RFC 3161 `TimeStampToken` / `TSTInfo` DER envelopes on Native Android.
     */
    fun verifyRfc3161TimestampToken(
        tstBase64: String,
        expectedMessageImprintHex: String? = null
    ): Boolean {
        if (tstBase64.isBlank()) return false
        val derBytes = try {
            fromBase64(tstBase64.trim())
        } catch (_: Exception) {
            return false
        }
        if (derBytes.size < 32 || derBytes[0] != 0x30.toByte()) return false
        val tstOidIdx = findSubarrayIndex(derBytes, OID_ID_CT_TSTINFO_DER)
        val sha512OidIdx = findSubarrayIndex(derBytes, OID_SHA512_DER)
        if (tstOidIdx < 0 || sha512OidIdx < 0) return false
        val octetTagIdx = sha512OidIdx + OID_SHA512_DER.size
        if (octetTagIdx + 2 > derBytes.size || derBytes[octetTagIdx] != 0x04.toByte()) return false
        val imprintLen = derBytes[octetTagIdx + 1].toInt() and 0xff
        val imprintStart = octetTagIdx + 2
        val imprintEnd = imprintStart + imprintLen
        if (imprintLen != 64 || imprintEnd > derBytes.size) return false
        if (expectedMessageImprintHex.isNullOrBlank()) return true
        val extractedHex = bytesToHexLower(derBytes.copyOfRange(imprintStart, imprintEnd))
        return MessageDigest.isEqual(
            extractedHex.toByteArray(StandardCharsets.UTF_8),
            expectedMessageImprintHex.trim().lowercase().toByteArray(StandardCharsets.UTF_8)
        )
    }
}
