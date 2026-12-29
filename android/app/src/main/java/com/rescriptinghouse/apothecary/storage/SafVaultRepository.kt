package com.rescriptinghouse.apothecary.storage

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.OpenableColumns
import com.rescriptinghouse.apothecary.crypto.NativeQuantumCrypto
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject
import org.json.JSONTokener
import java.io.ByteArrayOutputStream
import java.io.FileOutputStream
import java.nio.charset.StandardCharsets
import java.util.UUID

/**
 * Native Android Scoped Storage (SAF) Atomic Repository & Unified DRY Hydration Engine for `.qvault` / `.json` files.
 *
 * Architectural Guarantees:
 * 1. Persistent URI Permissions: Claims `FLAG_GRANT_READ_URI_PERMISSION | FLAG_GRANT_WRITE_URI_PERMISSION`
 *    via `ContentResolver.takePersistableUriPermission` immediately upon `ActivityResultContracts.OpenDocument`
 *    or `ActivityResultContracts.CreateDocument` completion.
 * 2. Strict Pre-Flight Payload Inspection (`inspectVaultPayloadPreflight` / `inspectAndHydrateDocument`):
 *    Streams `ContentResolver.openInputStream(uri)` on `Dispatchers.IO`, strips UTF-8 BOMs (`\uFEFF`),
 *    null bytes, and optional markdown code fences, and inspects the payload BEFORE invoking PBKDF2/ML-KEM-1024.
 *    If raw plaintext JSON matching the vault schema is detected, the decryption gate is bypassed completely
 *    and routed directly to the unified JSON deserializer.
 * 3. DRY Hydration Pipeline (`hydrateVaultStateFromCanonicalJson`):
 *    Uses the exact same data class hydration and state-mapping sequence regardless of whether the JSON string
 *    originated from a decrypted `QuantumEncryptedEnvelope` or a direct plaintext file read, catching
 *    `JSONException` / syntax errors gracefully off the main UI thread.
 * 4. Single-Flight Atomic Overwrites: Serializes all disk writes through a single Kotlin `Mutex` on
 *    `Dispatchers.IO`, opening the bound SAF descriptor with mode `"wt"` (write + truncate in place)
 *    followed by `FileOutputStream.flush()` and `ParcelFileDescriptor.fileDescriptor.sync()`.
 */
class SafVaultRepository(private val appContext: Context) {

    companion object {
        private const val PREFS_NAME = "rh_native_saf_vault_prefs"
        private const val KEY_BOUND_URI = "bound_saf_vault_uri"
        private const val KEY_BOUND_FILENAME = "bound_saf_vault_filename"

        const val QVAULT_LLM_HANDOFF_SCHEMA_VERSION = "QVAULT_LLM_HANDOFF_LEDGER_V1"
        const val QVAULT_LLM_HANDOFF_END_SENTINEL = "[END_QVAULT_LLM_HANDOFF_LEDGER]"

        /**
         * Strips UTF-8 BOM (`\uFEFF`), trailing null bytes (`\u0000`), and optional markdown code fences
         * (` ```json ... ``` ` or ` ```text ... ``` `) that may wrap LLM-exported plaintext vault files.
         */
        fun sanitizeRawPayloadText(rawText: String): String {
            var cleaned = rawText
                .removePrefix("\uFEFF")
                .trimEnd { it == '\u0000' || it.isWhitespace() }
                .trimStart()

            if (cleaned.startsWith("```")) {
                cleaned = cleaned
                    .replaceFirst(Regex("^```(?:json|javascript|ts|text|txt|markdown|md)?\\s*", RegexOption.IGNORE_CASE), "")
                    .replaceFirst(Regex("\\s*```$"), "")
                    .trim()
            }
            return cleaned
        }

        /**
         * Pre-Flight Payload Inspector:
         * Inspects raw UTF-8 text BEFORE passing it to the PBKDF2 / ML-KEM-1024 decryption engine.
         * - If empty/blank -> returns `VaultPayloadInspection.EmptyDocument`.
         * - If `QuantumEncryptedEnvelope` header (`RESCRIPTING_HOUSE_QUANTUM_VAULT`, `keySlots`/`kdfSalt`, `payloadIv`, `ciphertext`)
         *   is present -> returns `VaultPayloadInspection.EncryptedEnvelope`.
         * - If raw plaintext JSON matching any supported QVault / LLM export schema -> bypasses decryption
         *   and routes directly to `hydrateVaultStateFromCanonicalJson`, returning `VaultPayloadInspection.PlaintextVaultJson`.
         * - Otherwise -> returns `VaultPayloadInspection.MalformedPayload` without crashing the UI thread.
         */
        fun inspectVaultPayloadPreflight(rawText: String): VaultPayloadInspection {
            val cleaned = sanitizeRawPayloadText(rawText)
            if (cleaned.isEmpty()) {
                return VaultPayloadInspection.EmptyDocument
            }

            // Unwrap AutoBackupSnapshot outer wrapper (`{ "jsonPayload": "..." }`) if present
            try {
                if (cleaned.startsWith("{")) {
                    val outer = JSONObject(cleaned)
                    val nestedPayload = outer.optString("jsonPayload", "").trim()
                    if (nestedPayload.isNotEmpty() && !outer.has("products")) {
                        return inspectVaultPayloadPreflight(nestedPayload)
                    }
                }
            } catch (_: Exception) {
                // Continue to standard envelope/plaintext inspection
            }

            // 1. Check if payload is a Post-Quantum Encrypted Envelope
            if (NativeQuantumCrypto.QuantumEncryptedEnvelope.isQuantumEnvelopeJson(cleaned)) {
                return try {
                    val env = NativeQuantumCrypto.QuantumEncryptedEnvelope.fromJsonString(cleaned)
                    VaultPayloadInspection.EncryptedEnvelope(
                        rawJson = cleaned,
                        envelope = env
                    )
                } catch (e: Exception) {
                    VaultPayloadInspection.MalformedPayload(
                        reason = "Corrupt encrypted vault envelope: ${e.message ?: "invalid fields"}"
                    )
                }
            }

            // 2. Check if payload is a QVAULT_LLM_HANDOFF_LEDGER_V1 Plain-Text LLM Handoff Ledger (.txt)
            if (isPlainTextVaultLlmLedgerKotlin(cleaned)) {
                return parsePlainTextVaultLlmLedgerKotlin(cleaned, enforceChecksum = true).fold(
                    onSuccess = { hydrated ->
                        VaultPayloadInspection.PlaintextVaultJson(
                            canonicalJson = hydrated.canonicalRootJson.toString(2),
                            hydratedState = hydrated
                        )
                    },
                    onFailure = { err ->
                        VaultPayloadInspection.MalformedPayload(
                            reason = err.message ?: "Corrupt or truncated plain-text LLM handoff ledger."
                        )
                    }
                )
            }

            // 3. Pre-flight plaintext JSON schema check: route directly to unified DRY deserializer
            return hydrateVaultStateFromCanonicalJson(cleaned).fold(
                onSuccess = { hydrated ->
                    VaultPayloadInspection.PlaintextVaultJson(
                        canonicalJson = hydrated.canonicalRootJson.toString(2),
                        hydratedState = hydrated
                    )
                },
                onFailure = { err ->
                    VaultPayloadInspection.MalformedPayload(
                        reason = err.message ?: "Unrecognized .qvault, .json, or plain-text ledger structure."
                    )
                }
            )
        }

        /**
         * Unified DRY Deserializer & State-Mapping Sequence:
         * Used identically whether the JSON string originated from a decrypted `QuantumEncryptedEnvelope`
         * or a direct plaintext `.qvault` / `.json` file read (LLM exports, v2-v6 state, portable wrappers).
         */
        fun hydrateVaultStateFromCanonicalJson(rawJson: String): Result<HydratedVaultState> {
            return try {
                val cleaned = sanitizeRawPayloadText(rawJson)
                if (cleaned.isEmpty()) {
                    return Result.failure(IllegalArgumentException("Vault JSON payload is empty."))
                }

                val tokener = JSONTokener(cleaned)
                val parsedRoot = tokener.nextValue()

                val resolvedStateObj: JSONObject = when (parsedRoot) {
                    is JSONArray -> {
                        JSONObject().apply {
                            put("version", 6)
                            put("products", parsedRoot)
                            put("categories", JSONArray())
                            put("customers", JSONArray())
                            put("transactions", JSONArray())
                            put("logs", JSONArray())
                        }
                    }
                    is JSONObject -> unwrapNestedVaultStateObject(parsedRoot)
                    else -> {
                        return Result.failure(
                            IllegalArgumentException("Expected JSON object or array at root of vault payload.")
                        )
                    }
                }

                val prodArr = resolvedStateObj.optJSONArray("products")
                    ?: return Result.failure(
                        IllegalArgumentException("Invalid vault JSON schema: missing 'products' array.")
                    )

                val catArr = resolvedStateObj.optJSONArray("categories") ?: JSONArray()
                val txArr = resolvedStateObj.optJSONArray("transactions") ?: JSONArray()
                val logArr = resolvedStateObj.optJSONArray("logs") ?: JSONArray()

                var strippedCreationOptionsCount = 0
                if (resolvedStateObj.has("savedCreationOptions")) {
                    resolvedStateObj.remove("savedCreationOptions")
                    strippedCreationOptionsCount += 1
                }
                if (resolvedStateObj.has("creationOptions")) {
                    resolvedStateObj.remove("creationOptions")
                    strippedCreationOptionsCount += 1
                }

                var compReservesCount = 0
                for (tIdx in 0 until txArr.length()) {
                    val tObj = txArr.optJSONObject(tIdx) ?: continue
                    val txTotal = optFiniteDouble(tObj, listOf("totalPrice", "total"), 0.0)
                    val explicitFalse = tObj.has("isCompReserve") && !tObj.isNull("isCompReserve") && !tObj.optBoolean("isCompReserve", true)
                    val isComp = if (tObj.has("isCompReserve") && !tObj.isNull("isCompReserve")) {
                        tObj.optBoolean("isCompReserve", false)
                    } else {
                        txTotal <= 0.0 && !explicitFalse
                    }
                    if (isComp) {
                        tObj.put("isCompReserve", true)
                        compReservesCount += 1
                    }
                }

                var isolatedPriorArchiveCount = 0
                val mappedProducts = ArrayList<VaultProductItem>(prodArr.length())
                for (i in 0 until prodArr.length()) {
                    val p = prodArr.optJSONObject(i) ?: continue
                    if (p.has("creationOptions")) {
                        p.remove("creationOptions")
                        strippedCreationOptionsCount += 1
                    }
                    val baseItem = mapJsonToVaultProductItem(p, i)
                    val guardedBaseItem = if (baseItem.isArchived && !isIncludedInCurrentBatchCostBasisKt(baseItem)) {
                        val wasUntagged = baseItem.archiveScope.isNullOrBlank() || baseItem.includeInCurrentBatchCostBasis == null
                        if (wasUntagged) {
                            isolatedPriorArchiveCount += 1
                        }
                        p.put("archiveScope", "previous_batch")
                        p.put("includeInCurrentBatchCostBasis", false)
                        baseItem.copy(
                            archiveScope = "previous_batch",
                            includeInCurrentBatchCostBasis = false
                        )
                    } else {
                        baseItem
                    }
                    var deductedInUnit = 0.0
                    for (lIdx in 0 until logArr.length()) {
                        val lObj = logArr.optJSONObject(lIdx) ?: continue
                        if (lObj.optString("productId", "") != guardedBaseItem.id) continue
                        if (!lObj.optBoolean("deductedFromStock", false)) continue
                        val explicitDeducted = optFiniteDouble(lObj, listOf("stockDeductedInProductUnit"), Double.NaN)
                        if (!explicitDeducted.isNaN() && explicitDeducted > 0.0) {
                            deductedInUnit += explicitDeducted
                        } else {
                            val amt = optFiniteDouble(lObj, listOf("amount"), 0.0)
                            val lUnit = optNonBlankString(lObj, listOf("unit"), guardedBaseItem.productType)
                            deductedInUnit += convertQuantityBetweenUnits(amt, lUnit, guardedBaseItem.productType)
                        }
                    }
                    for (tIdx in 0 until txArr.length()) {
                        val tObj = txArr.optJSONObject(tIdx) ?: continue
                        if (tObj.optString("productId", "") != guardedBaseItem.id) continue
                        if (tObj.has("deductedFromStock") && !tObj.optBoolean("deductedFromStock", true)) continue
                        val explicitDeducted = optFiniteDouble(tObj, listOf("stockDeductedInProductUnit"), Double.NaN)
                        if (!explicitDeducted.isNaN() && explicitDeducted > 0.0) {
                            deductedInUnit += explicitDeducted
                        } else {
                            val qtySold = optFiniteDouble(tObj, listOf("amount", "quantitySold"), 0.0)
                            val saleUnit = optNonBlankString(tObj, listOf("unit", "saleUnit"), guardedBaseItem.productType)
                            deductedInUnit += convertQuantityBetweenUnits(qtySold, saleUnit, guardedBaseItem.productType)
                        }
                    }
                    val resolvedBatchMax = maxOf(
                        guardedBaseItem.batchInitialStock,
                        guardedBaseItem.quantityOnHand + deductedInUnit,
                        guardedBaseItem.quantityOnHand.coerceAtLeast(1.0),
                        1.0
                    )
                    mappedProducts.add(
                        guardedBaseItem.copy(
                            batchInitialStock = resolvedBatchMax,
                            loggedDeductionsInUnit = deductedInUnit
                        )
                    )
                }

                val custArr = resolvedStateObj.optJSONArray("customers") ?: JSONArray()
                val mappedCustomers = ArrayList<VaultCustomerItem>(custArr.length())
                for (i in 0 until custArr.length()) {
                    val c = custArr.optJSONObject(i) ?: continue
                    mappedCustomers.add(mapJsonToVaultCustomerItem(c, i))
                }

                val normalizedBuyerTierRates = normalizeBuyerTierRatesKt(
                    resolvedStateObj.optJSONObject("buyerTierRates")
                )

                Result.success(
                    HydratedVaultState(
                        canonicalRootJson = resolvedStateObj,
                        products = mappedProducts,
                        customers = mappedCustomers,
                        buyerTierRates = normalizedBuyerTierRates,
                        categoriesCount = catArr.length(),
                        transactionsCount = txArr.length(),
                        logsCount = logArr.length(),
                        isolatedPriorArchiveCount = isolatedPriorArchiveCount,
                        strippedCreationOptionsCount = strippedCreationOptionsCount,
                        compReservesCount = compReservesCount
                    )
                )
            } catch (e: JSONException) {
                Result.failure(IllegalArgumentException("Malformed JSON syntax: ${e.message}", e))
            } catch (e: Exception) {
                Result.failure(IllegalArgumentException("Failed to hydrate vault state: ${e.message}", e))
            }
        }

        /**
         * Unwraps portable sync envelopes (`RE_VAULT_SYNC_V1`, `RE_PORTABLE_VAULT_SYNC_V2`),
         * `AutoBackupSnapshot` wrappers (`jsonPayload`), and nested `state` / `data` / `payload` /
         * `items` / `inventory` containers into a canonical `ApothecaryState` `JSONObject`.
         */
        private fun unwrapNestedVaultStateObject(root: JSONObject): JSONObject {
            if (root.optJSONArray("products") != null) {
                return root
            }

            val jsonPayloadStr = root.optString("jsonPayload", "").trim()
            if (jsonPayloadStr.isNotEmpty()) {
                val innerCleaned = sanitizeRawPayloadText(jsonPayloadStr)
                if (innerCleaned.startsWith("{")) {
                    return unwrapNestedVaultStateObject(JSONObject(innerCleaned))
                }
            }

            val nestedCandidates = listOf("state", "data", "payload")
            for (key in nestedCandidates) {
                val child = root.optJSONObject(key)
                if (child != null && child.optJSONArray("products") != null) {
                    return child
                }
            }

            val altArrayKeys = listOf("items", "inventory")
            for (altKey in altArrayKeys) {
                val arr = root.optJSONArray(altKey)
                if (arr != null) {
                    val clone = JSONObject(root.toString())
                    clone.put("products", arr)
                    return clone
                }
            }

            return root
        }

        private fun optFiniteDouble(obj: JSONObject, keys: List<String>, fallback: Double = 0.0): Double {
            for (k in keys) {
                if (obj.has(k) && !obj.isNull(k)) {
                    val v = obj.optDouble(k, Double.NaN)
                    if (!v.isNaN() && v.isFinite()) {
                        return v
                    }
                }
            }
            return fallback
        }

        private fun optNonBlankString(obj: JSONObject, keys: List<String>, fallback: String): String {
            for (k in keys) {
                if (obj.has(k) && !obj.isNull(k)) {
                    val s = obj.optString(k, "").trim()
                    if (s.isNotEmpty() && s != "null") {
                        return s
                    }
                }
            }
            return fallback
        }

        fun normalizeUnitKey(rawUnit: String?): String {
            return (rawUnit ?: "g").trim().lowercase()
        }

        fun normalizeCartFillGramsKt(rawFill: Double, fallbackText: String = ""): Double {
            if (rawFill.isFinite() && rawFill > 0.0 && rawFill <= 100.0) {
                return Math.round(rawFill * 1000.0) / 1000.0
            }
            val lower = fallbackText.trim().lowercase()
            if (lower.contains(".5g") || lower.contains("0.5g") || lower.contains("half gram") || lower.contains("500mg")) {
                return 0.5
            }
            return 1.0
        }

        fun convertQuantityBetweenUnits(
            amount: Double,
            fromUnit: String?,
            toUnit: String?,
            cartFillGrams: Double = 1.0
        ): Double {
            if (!amount.isFinite() || amount <= 0.0) return 0.0
            val f = normalizeUnitKey(fromUnit)
            val t = normalizeUnitKey(toUnit)
            if (f == t) return amount

            val weightGrams = mapOf(
                "mg" to 0.001,
                "g" to 1.0,
                "gram" to 1.0,
                "grams" to 1.0,
                "eighth" to 3.5,
                "1/8" to 3.5,
                "1/8 oz" to 3.5,
                "3.5g" to 3.5,
                "quarter" to 7.0,
                "1/4" to 7.0,
                "1/4 oz" to 7.0,
                "7g" to 7.0,
                "half" to 14.0,
                "1/2" to 14.0,
                "1/2 oz" to 14.0,
                "14g" to 14.0,
                "oz" to 28.0,
                "ounce" to 28.0,
                "ounces" to 28.0,
                "lb" to 448.0,
                "lbs" to 448.0,
                "pound" to 448.0,
                "pounds" to 448.0,
                "kg" to 1000.0
            )
            if (weightGrams.containsKey(f) && weightGrams.containsKey(t)) {
                val g = amount * (weightGrams[f] ?: 1.0)
                return Math.round((g / (weightGrams[t] ?: 1.0)) * 1000000.0) / 1000000.0
            }

            val cartUnits = setOf("cart", "carts", "cartridge", "cartridges")
            val effectiveCartFill = normalizeCartFillGramsKt(cartFillGrams)
            if (cartUnits.contains(f) && weightGrams.containsKey(t)) {
                val g = amount * effectiveCartFill
                return Math.round((g / (weightGrams[t] ?: 1.0)) * 1000000.0) / 1000000.0
            }
            if (weightGrams.containsKey(f) && cartUnits.contains(t)) {
                val g = amount * (weightGrams[f] ?: 1.0)
                return Math.round((g / effectiveCartFill) * 1000000.0) / 1000000.0
            }

            val volumeMl = mapOf(
                "ml" to 1.0,
                "drop" to 0.05,
                "drops" to 0.05
            )
            if (volumeMl.containsKey(f) && volumeMl.containsKey(t)) {
                val ml = amount * (volumeMl[f] ?: 1.0)
                return Math.round((ml / (volumeMl[t] ?: 1.0)) * 1000000.0) / 1000000.0
            }

            return amount
        }

        private fun round2Kt(value: Double): Double =
            if (!value.isFinite()) 0.0 else kotlin.math.round(value * 100.0) / 100.0

        private fun round1Kt(value: Double): Double =
            if (!value.isFinite()) 0.0 else kotlin.math.round(value * 10.0) / 10.0

        private fun round4Kt(value: Double): Double =
            if (!value.isFinite()) 0.0 else kotlin.math.round(value * 10000.0) / 10000.0

        private fun normalizeUnitKeyKt(rawUnit: String?): String {
            return when ((rawUnit ?: "g").trim().lowercase()) {
                "g", "gram", "grams" -> "g"
                "oz", "ounce", "ounces" -> "oz"
                "lb", "lbs", "pound", "pounds" -> "lb"
                "mg", "milligram", "milligrams" -> "mg"
                "kg", "kilogram", "kilograms" -> "kg"
                "cart", "carts", "cartridge", "cartridges" -> "carts"
                "unit", "units" -> "units"
                "ml" -> "ml"
                "drop", "drops" -> "drops"
                else -> (rawUnit ?: "g").trim().lowercase().ifEmpty { "g" }
            }
        }

        fun convertUnitPriceBetweenUnitsKt(
            pricePerProductUnit: Double,
            productUnit: String?,
            targetUnit: String?,
            cartFillGrams: Double = 1.0
        ): Double {
            if (!pricePerProductUnit.isFinite() || pricePerProductUnit <= 0.0) return 0.0
            if (normalizeUnitKeyKt(productUnit) == normalizeUnitKeyKt(targetUnit)) {
                return pricePerProductUnit
            }
            val conversionFactor = convertQuantityBetweenUnits(1.0, targetUnit, productUnit, cartFillGrams)
            val scaled = pricePerProductUnit * conversionFactor
            val roundedTwo = round2Kt(scaled)
            return if (kotlin.math.abs(scaled - roundedTwo) < 1e-6) {
                roundedTwo
            } else {
                round4Kt(scaled)
            }
        }

        data class ProductPricingMathKt(
            val batchQuantity: Double,
            val totalPurchasePaid: Double,
            val unitCost1g: Double,
            val sellPrice1g: Double,
            val isUnpriced: Boolean,
            val currentStock: Double,
            val currentStockCostBasis: Double,
            val rawCurrentStockRetail: Double,
            val currentStockRetail: Double,
            val currentStockProfit: Double
        )

        fun computeProductPricingMathKt(item: VaultProductItem): ProductPricingMathKt {
            val currentStock = item.quantityOnHand.coerceAtLeast(0.0)
            val rawObj = item.rawJsonObject
            val rawBatchInitial = if (rawObj != null) {
                optFiniteDouble(rawObj, listOf("batchInitialStock"), Double.NaN)
            } else {
                Double.NaN
            }
            val batchQuantity = when {
                !rawBatchInitial.isNaN() && rawBatchInitial > 0.0 -> rawBatchInitial
                item.batchInitialStock > 0.0 -> item.batchInitialStock
                currentStock > 0.0 -> currentStock
                else -> 1.0
            }

            val rawTotalPaid = if (rawObj != null) {
                optFiniteDouble(rawObj, listOf("totalPurchaseCost"), Double.NaN)
            } else {
                Double.NaN
            }
            val rawUnitPurchase = if (rawObj != null) {
                optFiniteDouble(rawObj, listOf("purchasePrice", "cost", "costPaid", "unitCost"), Double.NaN)
            } else {
                Double.NaN
            }

            val hasExplicitTotalPaid = !rawTotalPaid.isNaN() || (rawObj == null && item.totalPurchaseCost > 0.0)
            val hasUnitPurchasePrice = !rawUnitPurchase.isNaN() || (rawObj == null && item.unitCostPaid > 0.0)

            val totalPurchasePaid = when {
                !rawTotalPaid.isNaN() -> maxOf(0.0, rawTotalPaid)
                !rawUnitPurchase.isNaN() -> round2Kt(maxOf(0.0, rawUnitPurchase) * batchQuantity)
                item.totalPurchaseCost > 0.0 -> item.totalPurchaseCost
                item.unitCostPaid > 0.0 -> round2Kt(item.unitCostPaid * batchQuantity)
                else -> 0.0
            }

            val unitCost1g = when {
                hasExplicitTotalPaid && batchQuantity > 0.0 -> totalPurchasePaid / batchQuantity
                !rawUnitPurchase.isNaN() -> maxOf(0.0, rawUnitPurchase)
                hasUnitPurchasePrice -> maxOf(0.0, item.unitCostPaid)
                else -> 0.0
            }

            val sellPrice1g = item.unitRetailPrice.coerceAtLeast(0.0)
            val isUnpriced = sellPrice1g <= 0.0
            val currentStockCostBasis = currentStock * unitCost1g
            val rawCurrentStockRetail = currentStock * sellPrice1g
            val currentStockRetail = if (isUnpriced) currentStockCostBasis else rawCurrentStockRetail
            val currentStockProfit = if (isUnpriced) 0.0 else currentStockRetail - currentStockCostBasis

            return ProductPricingMathKt(
                batchQuantity = batchQuantity,
                totalPurchasePaid = totalPurchasePaid,
                unitCost1g = unitCost1g,
                sellPrice1g = sellPrice1g,
                isUnpriced = isUnpriced,
                currentStock = currentStock,
                currentStockCostBasis = currentStockCostBasis,
                rawCurrentStockRetail = rawCurrentStockRetail,
                currentStockRetail = currentStockRetail,
                currentStockProfit = currentStockProfit
            )
        }

        data class ResolvedTransactionCostBasisKt(
            val unitCostInTxUnit: Double,
            val totalCostBasis: Double,
            val amountInProductUnit: Double,
            val grossRevenueWithFee: Double,
            val netProfit: Double,
            val isCompReserve: Boolean
        )

        fun resolveTransactionCostBasisFullKt(
            txObj: JSONObject,
            product: VaultProductItem?
        ): ResolvedTransactionCostBasisKt {
            val amount = optFiniteDouble(txObj, listOf("amount", "quantitySold"), 0.0).coerceAtLeast(0.0)
            val prodUnit = (product?.productType ?: optNonBlankString(txObj, listOf("unit", "saleUnit"), "g"))
                .trim()
                .ifEmpty { "g" }
            val txUnit = optNonBlankString(txObj, listOf("unit", "saleUnit"), prodUnit)
                .trim()
                .ifEmpty { prodUnit }
            val isCrossUnit = normalizeUnitKeyKt(txUnit) != normalizeUnitKeyKt(prodUnit)
            val prodCartFill = product?.cartFillGrams ?: 1.0

            val amountInProductUnit = convertQuantityBetweenUnits(amount, txUnit, prodUnit, prodCartFill)
            val prodMath = if (product != null) computeProductPricingMathKt(product) else null
            val costPerProdUnit = prodMath?.unitCost1g ?: 0.0
            val explicitUnitCost = optFiniteDouble(txObj, listOf("unitCostBasis"), Double.NaN)

            var unitCostInTxUnit = 0.0
            var totalCostBasis = 0.0

            if (product != null && costPerProdUnit > 0.0) {
                if (isCrossUnit) {
                    unitCostInTxUnit = convertUnitPriceBetweenUnitsKt(
                        costPerProdUnit,
                        prodUnit,
                        txUnit,
                        prodCartFill
                    )
                    totalCostBasis = round2Kt(amountInProductUnit * costPerProdUnit)
                } else {
                    val resolvedUnit = if (!explicitUnitCost.isNaN() && explicitUnitCost >= 0.0) {
                        explicitUnitCost
                    } else {
                        costPerProdUnit
                    }
                    unitCostInTxUnit = resolvedUnit
                    totalCostBasis = round2Kt(amount * unitCostInTxUnit)
                }
            } else if (!explicitUnitCost.isNaN() && explicitUnitCost >= 0.0) {
                unitCostInTxUnit = explicitUnitCost
                totalCostBasis = round2Kt(amount * unitCostInTxUnit)
            }

            val feeAmt = optFiniteDouble(txObj, listOf("partialPaymentFeeAmount"), 0.0)
            val baseTotal = optFiniteDouble(txObj, listOf("totalPrice", "total"), 0.0)
            val grossRevenueWithFee = round2Kt(baseTotal + feeAmt)
            val netProfit = round2Kt(grossRevenueWithFee - totalCostBasis)
            val hasExplicitComp = txObj.has("isCompReserve") && !txObj.isNull("isCompReserve")
            val isCompReserve = if (hasExplicitComp) {
                txObj.optBoolean("isCompReserve", false)
            } else {
                baseTotal <= 0.0
            }

            return ResolvedTransactionCostBasisKt(
                unitCostInTxUnit = unitCostInTxUnit,
                totalCostBasis = totalCostBasis,
                amountInProductUnit = amountInProductUnit,
                grossRevenueWithFee = grossRevenueWithFee,
                netProfit = netProfit,
                isCompReserve = isCompReserve
            )
        }

        fun resolveTransactionCostBasisKotlin(
            txAmount: Double,
            txUnit: String?,
            productUnitCostPaid: Double,
            productUnit: String?,
            cartFillGrams: Double = 1.0
        ): Double {
            if (!txAmount.isFinite() || txAmount <= 0.0 || productUnitCostPaid <= 0.0) return 0.0
            val amountInProdUnit = convertQuantityBetweenUnits(txAmount, txUnit, productUnit, cartFillGrams)
            return Math.round(amountInProdUnit * productUnitCostPaid * 100.0) / 100.0
        }

        fun computeStrainRollupStock(
            strains: List<VaultStrainEntry>,
            parentUnit: String,
            cartFillGrams: Double = 1.0
        ): Double {
            if (strains.isEmpty()) return 0.0
            var total = 0.0
            for (s in strains) {
                val c = if (s.count.isFinite() && s.count > 0.0) s.count else 0.0
                val strainFill = if (s.cartFillGrams > 0.0) s.cartFillGrams else cartFillGrams
                total += convertQuantityBetweenUnits(c, s.unit.ifBlank { parentUnit }, parentUnit, strainFill)
            }
            return Math.round(total * 10000.0) / 10000.0
        }

        private fun parseAndReconcileStrains(
            p: JSONObject,
            parentUnit: String,
            fallbackStock: Double
        ): List<VaultStrainEntry> {
            val rawArr = p.optJSONArray("cartStrains") ?: p.optJSONArray("strains") ?: return emptyList()
            val parsed = ArrayList<VaultStrainEntry>(rawArr.length())
            var hasExplicitCount = false

            for (i in 0 until rawArr.length()) {
                val item = rawArr.opt(i)
                when (item) {
                    is String -> {
                        val clean = item.trim()
                        if (clean.isNotEmpty()) {
                            parsed.add(
                                VaultStrainEntry(
                                    id = "strain_${i}_${clean.lowercase().replace(Regex("[^a-z0-9]+"), "_")}",
                                    name = clean,
                                    count = 0.0,
                                    unit = parentUnit
                                )
                            )
                        }
                    }
                    is JSONObject -> {
                        val name = optNonBlankString(item, listOf("name", "strain", "title"), "")
                        if (name.isNotEmpty()) {
                            val hasCount = item.has("count") && !item.isNull("count")
                            val rawCount = if (hasCount) optFiniteDouble(item, listOf("count"), 0.0).coerceAtLeast(0.0) else 0.0
                            if (hasCount) hasExplicitCount = true
                            val sUnit = optNonBlankString(item, listOf("unit"), parentUnit)
                            val id = optNonBlankString(
                                item,
                                listOf("id"),
                                "strain_${i}_${name.lowercase().replace(Regex("[^a-z0-9]+"), "_")}"
                            )
                            val reservedFor = item.optString("reservedFor", "").trim()
                            val rawAlloc = item.optString("allocation", "").trim().lowercase()
                            val allocation = if (reservedFor.isEmpty() && (rawAlloc == "personal" || rawAlloc == "open")) {
                                rawAlloc
                            } else {
                                ""
                            }
                            parsed.add(
                                VaultStrainEntry(
                                    id = id,
                                    name = name,
                                    count = rawCount,
                                    unit = sUnit,
                                    lineage = item.optString("lineage", "").trim(),
                                    notes = item.optString("notes", "").trim(),
                                    reservedFor = reservedFor,
                                    allocation = allocation
                                )
                            )
                        }
                    }
                }
            }

            if (parsed.isNotEmpty() && !hasExplicitCount && fallbackStock > 0.0) {
                parsed[0] = parsed[0].copy(count = fallbackStock, unit = parentUnit)
            }
            return parsed
        }

        private fun mapJsonToVaultProductItem(p: JSONObject, index: Int): VaultProductItem {
            val id = optNonBlankString(p, listOf("id", "sku"), "prod_${index}_${UUID.randomUUID()}")
            val name = optNonBlankString(p, listOf("name", "title"), "Unnamed Batch")
            val brand = optNonBlankString(p, listOf("brand", "Brand", "maker", "cultivator"), "")
            val categoryName = optNonBlankString(p, listOf("category", "categoryName"), "Flower")
            val subcategoryName = optNonBlankString(
                p,
                listOf("productSubType", "cartType", "subcategoryName", "strainOrSubcategory", "extractType"),
                "Standard"
            )
            val productType = optNonBlankString(p, listOf("unit", "productType"), "g")

            val rawCartFill = optFiniteDouble(p, listOf("cartFillGrams", "cartFill", "fillGrams"), Double.NaN)
            val cartFillGrams = normalizeCartFillGramsKt(rawCartFill, "$name $subcategoryName")

            val fallbackStockQty = optFiniteDouble(
                p,
                listOf("stock", "quantity", "stockCount"),
                0.0
            ).coerceAtLeast(0.0)

            val strains = parseAndReconcileStrains(p, productType, fallbackStockQty)
            val stockQty = if (strains.isNotEmpty()) {
                computeStrainRollupStock(strains, productType, cartFillGrams)
            } else {
                fallbackStockQty
            }

            val rawBatchInitial = optFiniteDouble(
                p,
                listOf("batchInitialStock"),
                if (stockQty > 0.0) stockQty else 1.0
            ).let { if (it > 0.0) it else 1.0 }
            val batchInitial = if (strains.isNotEmpty()) {
                maxOf(rawBatchInitial, stockQty, 0.01)
            } else {
                rawBatchInitial
            }

            val explicitUnitCost = optFiniteDouble(
                p,
                listOf("purchasePrice", "cost", "costPaid", "unitCost"),
                Double.NaN
            )
            val totalCost = optFiniteDouble(
                p,
                listOf("totalPurchaseCost"),
                Double.NaN
            )
            val resolvedUnitCost = when {
                !totalCost.isNaN() && totalCost >= 0.0 && batchInitial > 0.0 -> totalCost / batchInitial
                !explicitUnitCost.isNaN() && explicitUnitCost >= 0.0 -> explicitUnitCost
                else -> 0.0
            }

            val retailPrice = optFiniteDouble(
                p,
                listOf("sellingPrice", "price", "retailPrice"),
                0.0
            ).coerceAtLeast(0.0)

            val notes = p.optString("notes", "")
                .replace("\\n", "\n")
                .replace("\r\n", "\n")

            val isArchived = p.optBoolean("isArchived", false)
            val archiveScope = optNonBlankString(p, listOf("archiveScope"), "").ifEmpty { null }
            val includeInCurrentBatchCostBasis = if (p.has("includeInCurrentBatchCostBasis") && !p.isNull("includeInCurrentBatchCostBasis")) {
                p.optBoolean("includeInCurrentBatchCostBasis", false)
            } else {
                null
            }
            val archiveBatchId = optNonBlankString(p, listOf("archiveBatchId"), "").ifEmpty { null }
            val archiveBatchLabel = optNonBlankString(p, listOf("archiveBatchLabel"), "").ifEmpty { null }
            val archiveBatchImportedAt = optNonBlankString(p, listOf("archiveBatchImportedAt", "archivedAt"), "").ifEmpty { null }

            val resolvedTotalCost = when {
                !totalCost.isNaN() && totalCost >= 0.0 -> totalCost
                resolvedUnitCost > 0.0 && batchInitial > 0.0 -> resolvedUnitCost * batchInitial
                else -> 0.0
            }
            val impliedInitialFromCost = if (resolvedTotalCost > 0.0 && resolvedUnitCost > 0.0) {
                resolvedTotalCost / resolvedUnitCost
            } else {
                0.0
            }
            val effectiveBatchInitial = maxOf(batchInitial, impliedInitialFromCost, stockQty, 1.0)

            return VaultProductItem(
                id = id,
                name = name,
                brand = brand,
                categoryName = categoryName,
                subcategoryName = subcategoryName,
                productType = productType,
                cartFillGrams = cartFillGrams,
                quantityOnHand = stockQty,
                batchInitialStock = effectiveBatchInitial,
                totalPurchaseCost = resolvedTotalCost,
                unitCostPaid = resolvedUnitCost,
                unitRetailPrice = retailPrice,
                notes = notes,
                isArchived = isArchived,
                archiveScope = archiveScope,
                includeInCurrentBatchCostBasis = includeInCurrentBatchCostBasis,
                archiveBatchId = archiveBatchId,
                archiveBatchLabel = archiveBatchLabel,
                archiveBatchImportedAt = archiveBatchImportedAt,
                strains = strains,
                rawJsonObject = p
            )
        }

        /**
         * Fail-closed current-batch cost-basis filter matching `isIncludedInCurrentBatchCostBasis` in TypeScript.
         * Untagged imported or merged archived lots never leak into active batch cost basis.
         */
        fun isIncludedInCurrentBatchCostBasisKt(item: VaultProductItem): Boolean {
            if (!item.isArchived) return true
            if (item.archiveScope == "current_batch") return true
            if (item.includeInCurrentBatchCostBasis == true) return true
            if (item.archiveBatchId == "current_batch_archive") return true
            return false
        }

        /**
         * Pure Stock Gauge Ratio Calculator (`[0f, 1f]`) matching `computeProductStockGaugeRatio` in TypeScript.
         * Never divides `quantityOnHand` by itself; scales relative to each item's initial batch stock,
         * purchase cost implied quantity, and logged dosage/sale deductions.
         */
        fun computeProductStockGaugeRatioKt(item: VaultProductItem): Float {
            val currentStock = item.quantityOnHand.coerceAtLeast(0.0)
            if (currentStock <= 0.0) return 0f
            val impliedInitial = if (item.totalPurchaseCost > 0.0 && item.unitCostPaid > 0.0) {
                item.totalPurchaseCost / item.unitCostPaid
            } else {
                0.0
            }
            val batchMax = maxOf(
                item.batchInitialStock,
                impliedInitial,
                currentStock + item.loggedDeductionsInUnit.coerceAtLeast(0.0),
                currentStock,
                1.0
            )
            return (currentStock / batchMax).toFloat().coerceIn(0.06f, 1.0f)
        }

        data class HolderAllocationSliceKt(
            val holder: String,
            val unitsInParent: Double,
            val fraction: Double,
            val strainSummary: String
        )

        data class ProductAllocationSplitKt(
            val isMixed: Boolean,
            val isPurePersonal: Boolean,
            val personalFraction: Double,
            val sellableFraction: Double,
            val perHolderUnits: List<HolderAllocationSliceKt> = emptyList()
        )

        private fun extractProductTagsKt(item: VaultProductItem): List<String> {
            val rawTags = item.rawJsonObject?.optJSONArray("tags") ?: return emptyList()
            val tagsList = ArrayList<String>(rawTags.length())
            for (i in 0 until rawTags.length()) {
                val t = rawTags.optString(i, "").trim()
                if (t.isNotEmpty()) tagsList.add(t)
            }
            return tagsList
        }

        fun normalizeReservationTagsKt(rawTags: List<String>, productName: String?): List<String> {
            val inputTags = rawTags.map { it.trim() }.filter { it.isNotEmpty() }
            val hasExplicitReservedTag = inputTags.any { t ->
                val lower = t.lowercase()
                lower == "reserved" ||
                    lower.startsWith("reserved:") ||
                    lower.contains("4oz set") ||
                    lower.contains("reserve set")
            }
            val hasExplicitNonReservedTag = inputTags.any { it.lowercase() == "non-reserved" }
            val nameIndicatesReserve = !productName.isNullOrBlank() &&
                Regex("\\breserve\\b", RegexOption.IGNORE_CASE).containsMatchIn(productName) &&
                !Regex("outside\\s+reserve", RegexOption.IGNORE_CASE).containsMatchIn(productName)
            val isReserved = hasExplicitReservedTag || (!hasExplicitNonReservedTag && nameIndicatesReserve)
            val filtered = inputTags.filter { t ->
                val lower = t.lowercase()
                lower != "reserved" && lower != "non-reserved"
            }
            return listOf(if (isReserved) "Reserved" else "Non-Reserved") + filtered
        }

        fun isProductReservedKt(item: VaultProductItem): Boolean {
            val normalized = normalizeReservationTagsKt(extractProductTagsKt(item), item.name)
            return normalized.firstOrNull() == "Reserved"
        }

        fun getProductReserveHolderKt(item: VaultProductItem): String? {
            if (!isProductReservedKt(item)) return null
            val tags = extractProductTagsKt(item)
            val reservedPrefixRx = Regex("^reserved:\\s*(.+)$", RegexOption.IGNORE_CASE)
            for (tag in tags) {
                val m = reservedPrefixRx.find(tag)
                if (m != null && m.groupValues[1].isNotBlank()) {
                    return m.groupValues[1].trim()
                }
            }
            val setRx = Regex("^([a-z0-9_-]+)\\s+4oz\\s+set$", RegexOption.IGNORE_CASE)
            for (tag in tags) {
                val m = setRx.find(tag)
                if (m != null && m.groupValues[1].isNotBlank()) {
                    return m.groupValues[1].trim()
                }
            }
            val nameRx = Regex("[—-]\\s*([A-Za-z0-9]+)\\s+Reserve", RegexOption.IGNORE_CASE)
            val nameMatch = nameRx.find(item.name)
            if (nameMatch != null && nameMatch.groupValues[1].isNotBlank()) {
                return nameMatch.groupValues[1].trim()
            }
            return "Client Reserve"
        }

        fun computeProductAllocationSplitKt(item: VaultProductItem): ProductAllocationSplitKt {
            val tagsList = extractProductTagsKt(item)
            val wholeReserved = isProductReservedKt(item)
            val currentStock = item.quantityOnHand.coerceAtLeast(0.0)

            if (wholeReserved) {
                val wholeHolder = getProductReserveHolderKt(item)
                return ProductAllocationSplitKt(
                    isMixed = false,
                    isPurePersonal = false,
                    personalFraction = 0.0,
                    sellableFraction = 1.0,
                    perHolderUnits = if (wholeHolder != null) {
                        listOf(
                            HolderAllocationSliceKt(
                                holder = wholeHolder,
                                unitsInParent = currentStock,
                                fraction = 1.0,
                                strainSummary = item.name
                            )
                        )
                    } else {
                        emptyList()
                    }
                )
            }

            val basePersonal = tagsList.any {
                val lower = it.lowercase()
                lower == "personal use" || lower == "personal" || lower == "personal stash"
            } || (tagsList.isEmpty() && Regex("\\bpersonal\\b", RegexOption.IGNORE_CASE).containsMatchIn(item.name))

            if (item.strains.isEmpty()) {
                val pFrac = if (basePersonal) 1.0 else 0.0
                return ProductAllocationSplitKt(
                    isMixed = false,
                    isPurePersonal = basePersonal,
                    personalFraction = pFrac,
                    sellableFraction = 1.0 - pFrac,
                    perHolderUnits = emptyList()
                )
            }

            val hasPositiveCounts = item.strains.any { it.count > 0.0 }
            var rawTotal = 0.0
            var rawPersonal = 0.0
            var hasPersonalEntry = false
            var hasNonPersonalEntry = false
            var hasHolderEntry = false

            class HolderBucketKt(val holder: String, var rawUnits: Double, val labels: MutableList<String>)
            val holderBuckets = LinkedHashMap<String, HolderBucketKt>()

            for (st in item.strains) {
                val rawWeight = if (hasPositiveCounts) st.count.coerceAtLeast(0.0) else 1.0
                val converted = if (hasPositiveCounts) {
                    val fill = if (st.cartFillGrams > 0.0) st.cartFillGrams else item.cartFillGrams
                    convertQuantityBetweenUnits(rawWeight, st.unit.ifBlank { item.productType }, item.productType, fill)
                } else {
                    1.0
                }
                val holder = st.reservedFor.trim()
                val hasHolder = holder.isNotEmpty()
                val personal = !hasHolder && when (st.allocation) {
                    "personal" -> true
                    "open" -> false
                    else -> basePersonal
                }
                if (personal) hasPersonalEntry = true else hasNonPersonalEntry = true
                if (hasHolder) hasHolderEntry = true
                rawTotal += converted
                if (personal) rawPersonal += converted
                if (hasHolder) {
                    val key = holder.lowercase()
                    val strainLabel = "${st.name.trim()} (${st.count} ${st.unit.ifBlank { item.productType }})"
                    val bucket = holderBuckets[key]
                    if (bucket != null) {
                        bucket.rawUnits += converted
                        if (strainLabel.isNotBlank()) bucket.labels.add(strainLabel)
                    } else {
                        holderBuckets[key] = HolderBucketKt(
                            holder = holder,
                            rawUnits = converted,
                            labels = mutableListOf(strainLabel)
                        )
                    }
                }
            }

            val isMixed = (hasPersonalEntry && hasNonPersonalEntry) || (basePersonal && hasHolderEntry)
            val personalFraction = if (rawTotal > 0.0) {
                (rawPersonal / rawTotal).coerceIn(0.0, 1.0)
            } else {
                val pCount = item.strains.count { st ->
                    st.reservedFor.isBlank() && (st.allocation == "personal" || (st.allocation != "open" && basePersonal))
                }
                (pCount.toDouble() / item.strains.size.toDouble()).coerceIn(0.0, 1.0)
            }
            val sellableFraction = (1.0 - personalFraction).coerceIn(0.0, 1.0)
            val scaleFactor = when {
                rawTotal > 0.0 && currentStock > 0.0 -> currentStock / rawTotal
                hasPositiveCounts -> 1.0
                else -> 0.0
            }
            val perHolderUnits = holderBuckets.values.map { entry ->
                HolderAllocationSliceKt(
                    holder = entry.holder,
                    unitsInParent = round4Kt(entry.rawUnits * scaleFactor),
                    fraction = if (rawTotal > 0.0) (entry.rawUnits / rawTotal).coerceIn(0.0, 1.0) else 0.0,
                    strainSummary = entry.labels.joinToString(", ")
                )
            }
            val isPurePersonal = !isMixed && personalFraction >= 0.9999 && !hasHolderEntry
            return ProductAllocationSplitKt(
                isMixed = isMixed,
                isPurePersonal = isPurePersonal,
                personalFraction = personalFraction,
                sellableFraction = sellableFraction,
                perHolderUnits = perHolderUnits
            )
        }

        data class CustomerCommissionAndReserveSummaryKt(
            val commissionRatePct: Double,
            val defaultLateFeePct: Double,
            val recordedSalesTotal: Double,
            val totalCollectedPaid: Double,
            val totalRemainingBalanceDue: Double,
            val totalPartialFeesApplied: Double,
            val partiallyPaidCount: Int,
            val soldCostBasisTotal: Double,
            val whatWasPaidTotalCost: Double,
            val whatIMakeRealizedNet: Double,
            val whatIMakeCollectedNet: Double,
            val whatIMakeMarginPct: Double,
            val whatIMakeCombinedWithReserves: Double,
            val reserveRetailTotal: Double,
            val reserveCostBasisTotal: Double,
            val reserveProjectedMargin: Double,
            val totalReservedUnits: Double,
            val reservePrimaryUnit: String,
            val compReserveCount: Int
        )

        /**
         * 1:1 Kotlin parity mirror of Web/Desktop `computeCustomerCommissionAndReserveSummary`
         * in `src/utils/apothecaryStore.ts`. Reconciles actual `transactions`, `isCompReserve` flags,
         * cross-unit cost basis, linked whole-batch & per-strain reserves, and applied late fees
         * with zero synthetic multipliers.
         */
        fun computeCustomerCommissionAndReserveSummaryKotlin(
            customer: VaultCustomerItem,
            transactionsArr: JSONArray?,
            products: List<VaultProductItem>
        ): CustomerCommissionAndReserveSummaryKt {
            val rawCust = customer.rawJsonObject
            val rawLateFee = if (rawCust != null) {
                optFiniteDouble(rawCust, listOf("commissionRatePct", "customLateFeePercent", "lateFeePct"), Double.NaN)
            } else {
                Double.NaN
            }
            val defaultLateFeePct = when {
                !rawLateFee.isNaN() && rawLateFee >= 0.0 -> rawLateFee.coerceIn(0.0, 1000.0)
                customer.customLateFeePercent.isFinite() && customer.customLateFeePercent >= 0.0 ->
                    customer.customLateFeePercent.coerceIn(0.0, 1000.0)
                else -> 5.0
            }

            val custNameLower = customer.name.trim().lowercase()
            val reserveHolderTag = rawCust?.optString("reserveHolderTag", "")?.trim().orEmpty()
            val holderKeyLower = reserveHolderTag.ifEmpty { customer.name.trim() }.lowercase()

            fun matchesCustomerHolder(candidateLower: String): Boolean =
                candidateLower.isNotEmpty() &&
                    (candidateLower == holderKeyLower || candidateLower == custNameLower)

            val linkedReserveProducts = ArrayList<VaultProductItem>()
            var reserveRetailTotal = 0.0
            var reserveCostBasisTotal = 0.0
            var totalReservedUnits = 0.0

            for (p in products) {
                if (isProductReservedKt(p)) {
                    val holder = (getProductReserveHolderKt(p) ?: "").lowercase()
                    val tagsLower = extractProductTagsKt(p).map { it.lowercase() }
                    val isWholeMatch = matchesCustomerHolder(holder) ||
                        (holderKeyLower.isNotEmpty() && tagsLower.any { t ->
                            t == "reserved: $holderKeyLower" ||
                                t.contains("$holderKeyLower 4oz set") ||
                                t.contains("$holderKeyLower reserve")
                        })
                    if (isWholeMatch) {
                        linkedReserveProducts.add(p)
                        val math = computeProductPricingMathKt(p)
                        reserveRetailTotal += math.currentStockRetail
                        reserveCostBasisTotal += math.currentStockCostBasis
                        totalReservedUnits += p.quantityOnHand.coerceAtLeast(0.0)
                    }
                    continue
                }

                val split = computeProductAllocationSplitKt(p)
                val matchedSlices = split.perHolderUnits.filter { entry ->
                    matchesCustomerHolder(entry.holder.trim().lowercase())
                }
                if (matchedSlices.isNotEmpty()) {
                    linkedReserveProducts.add(p)
                    val math = computeProductPricingMathKt(p)
                    val combinedFraction = matchedSlices.sumOf { it.fraction }.coerceAtMost(1.0)
                    val combinedUnits = round4Kt(matchedSlices.sumOf { it.unitsInParent })
                    reserveRetailTotal += math.currentStockRetail * combinedFraction
                    reserveCostBasisTotal += math.currentStockCostBasis * combinedFraction
                    totalReservedUnits += combinedUnits
                }
            }

            var recordedSalesTotal = 0.0
            var totalCollectedPaid = 0.0
            var totalRemainingBalanceDue = 0.0
            var totalPartialFeesApplied = 0.0
            var partiallyPaidCount = 0
            var soldCostBasisTotal = 0.0
            var compReserveCount = 0

            if (transactionsArr != null) {
                for (i in 0 until transactionsArr.length()) {
                    val tx = transactionsArr.optJSONObject(i) ?: continue
                    val txCustId = tx.optString("customerId", "").trim()
                    val txCustNameLower = tx.optString("customerName", "").trim().lowercase()
                    val matchesCustomer = (txCustId.isNotEmpty() && txCustId == customer.id) ||
                        (custNameLower.isNotEmpty() && txCustNameLower == custNameLower)
                    if (!matchesCustomer) continue

                    val totalPrice = optFiniteDouble(tx, listOf("totalPrice", "total"), 0.0)
                    recordedSalesTotal += totalPrice

                    val paymentStatus = optNonBlankString(tx, listOf("paymentStatus"), "paid")
                    val remainingRaw = optFiniteDouble(tx, listOf("remainingBalance"), 0.0)
                    val isPartial = paymentStatus == "partially_paid" && remainingRaw > 0.0
                    val paidAmtRaw = optFiniteDouble(tx, listOf("amountPaid"), Double.NaN)
                    val paidAmt = if (!paidAmtRaw.isNaN()) paidAmtRaw else totalPrice
                    val remAmt = if (isPartial) maxOf(0.0, remainingRaw) else 0.0
                    val feeAmt = optFiniteDouble(tx, listOf("partialPaymentFeeAmount"), 0.0)

                    val txProdId = tx.optString("productId", "")
                    val prod = products.find { it.id == txProdId }
                    val resolvedCost = resolveTransactionCostBasisFullKt(tx, prod)

                    totalCollectedPaid += paidAmt
                    totalRemainingBalanceDue += remAmt
                    totalPartialFeesApplied += feeAmt
                    soldCostBasisTotal += resolvedCost.totalCostBasis
                    if (isPartial) partiallyPaidCount += 1
                    if (resolvedCost.isCompReserve) compReserveCount += 1
                }
            }

            val reservePrimaryUnit = linkedReserveProducts.firstOrNull()?.productType?.ifBlank { "oz" } ?: "oz"
            val reserveProjectedMargin = maxOf(0.0, reserveRetailTotal - reserveCostBasisTotal)
            val whatWasPaidTotalCost = round2Kt(soldCostBasisTotal + reserveCostBasisTotal)
            val whatIMakeRealizedNet = round2Kt(recordedSalesTotal + totalPartialFeesApplied - soldCostBasisTotal)
            val whatIMakeCollectedNet = round2Kt(totalCollectedPaid - soldCostBasisTotal)
            val whatIMakeMarginPct = if (soldCostBasisTotal > 0.0) {
                round1Kt((whatIMakeRealizedNet / soldCostBasisTotal) * 100.0)
            } else {
                0.0
            }
            val whatIMakeCombinedWithReserves = round2Kt(whatIMakeRealizedNet + reserveProjectedMargin)

            return CustomerCommissionAndReserveSummaryKt(
                commissionRatePct = defaultLateFeePct,
                defaultLateFeePct = defaultLateFeePct,
                recordedSalesTotal = round2Kt(recordedSalesTotal),
                totalCollectedPaid = round2Kt(totalCollectedPaid),
                totalRemainingBalanceDue = round2Kt(totalRemainingBalanceDue),
                totalPartialFeesApplied = round2Kt(totalPartialFeesApplied),
                partiallyPaidCount = partiallyPaidCount,
                soldCostBasisTotal = round2Kt(soldCostBasisTotal),
                whatWasPaidTotalCost = whatWasPaidTotalCost,
                whatIMakeRealizedNet = whatIMakeRealizedNet,
                whatIMakeCollectedNet = whatIMakeCollectedNet,
                whatIMakeMarginPct = whatIMakeMarginPct,
                whatIMakeCombinedWithReserves = whatIMakeCombinedWithReserves,
                reserveRetailTotal = round2Kt(reserveRetailTotal),
                reserveCostBasisTotal = round2Kt(reserveCostBasisTotal),
                reserveProjectedMargin = round2Kt(reserveProjectedMargin),
                totalReservedUnits = round2Kt(totalReservedUnits),
                reservePrimaryUnit = reservePrimaryUnit,
                compReserveCount = compReserveCount
            )
        }

        val BUYER_TIER_ORDER_KT: List<String> = listOf("Standard", "Regular", "VIP", "Wholesale")

        fun defaultBuyerTierRatesKt(): LinkedHashMap<String, Double> = linkedMapOf(
            "Standard" to 0.0,
            "Regular" to 0.0,
            "VIP" to -10.0,
            "Wholesale" to -20.0
        )

        fun resolveCanonicalBuyerTierKt(rawTier: String?): String {
            val trimmed = (rawTier ?: "").trim()
            if (trimmed.isEmpty()) return "Standard"
            return when (trimmed.lowercase()) {
                "standard" -> "Standard"
                "regular" -> "Regular"
                "vip" -> "VIP"
                "wholesale" -> "Wholesale"
                else -> trimmed
            }
        }

        fun clampBuyerTierRatePctKt(value: Double, fallback: Double = 0.0): Double {
            if (!value.isFinite()) return fallback
            val clamped = value.coerceIn(-100.0, 1000.0)
            val rounded = kotlin.math.round(clamped * 100.0) / 100.0
            return if (rounded == 0.0) 0.0 else rounded
        }

        fun normalizeBuyerTierRatesKt(rawObj: JSONObject?): LinkedHashMap<String, Double> {
            val normalized = defaultBuyerTierRatesKt()
            if (rawObj == null) return normalized
            val keys = rawObj.keys()
            while (keys.hasNext()) {
                val rawKey = keys.next() ?: continue
                if (rawKey == "__proto__" || rawKey == "constructor" || rawKey == "prototype") continue
                val canonical = resolveCanonicalBuyerTierKt(rawKey)
                val v = rawObj.optDouble(rawKey, Double.NaN)
                if (v.isFinite()) {
                    normalized[canonical] = clampBuyerTierRatePctKt(v, normalized[canonical] ?: 0.0)
                }
            }
            return normalized
        }

        fun formatBuyerTierRatePctKt(ratePct: Double): String {
            val clean = clampBuyerTierRatePctKt(ratePct, 0.0)
            val numStr = if (clean % 1.0 == 0.0) {
                clean.toInt().toString()
            } else {
                "%.2f".format(clean).trimEnd('0').trimEnd('.')
            }
            return if (clean > 0.0) "+$numStr%" else "$numStr%"
        }

        fun applyBuyerTierRateToUnitPriceKt(
            baseUnitPrice: Double,
            tier: String?,
            tierRates: Map<String, Double>?
        ): Double {
            if (!baseUnitPrice.isFinite() || baseUnitPrice <= 0.0) return 0.0
            val canonical = resolveCanonicalBuyerTierKt(tier)
            val ratePct = tierRates?.get(canonical) ?: defaultBuyerTierRatesKt()[canonical] ?: 0.0
            val adjusted = baseUnitPrice * (1.0 + ratePct / 100.0)
            if (!adjusted.isFinite() || adjusted <= 0.0) return 0.0
            return kotlin.math.round(adjusted * 100.0) / 100.0
        }

        private fun mapJsonToVaultCustomerItem(c: JSONObject, index: Int): VaultCustomerItem {
            val id = optNonBlankString(c, listOf("id"), "cust_${index}_${UUID.randomUUID()}")
            val name = optNonBlankString(c, listOf("name"), "Client")
            val handle = optNonBlankString(c, listOf("contact", "phone", "handleOrPhone"), "")
            val tier = resolveCanonicalBuyerTierKt(optNonBlankString(c, listOf("tier"), "Standard"))
            val totalSpent = optFiniteDouble(c, listOf("totalSpent"), 0.0)
            val lateFeePct = optFiniteDouble(
                c,
                listOf("commissionRatePct", "customLateFeePercent", "lateFeePct"),
                5.0
            ).coerceIn(0.0, 1000.0)
            val notes = c.optString("notes", "").trim()
            return VaultCustomerItem(
                id = id,
                name = name,
                handleOrPhone = handle,
                tier = tier,
                totalSpent = totalSpent,
                customLateFeePercent = lateFeePct,
                notes = notes,
                rawJsonObject = c
            )
        }

        /**
         * Serializes the active in-memory `VaultProductItem` and `VaultCustomerItem` lists back into
         * the preserved canonical root `JSONObject` so all v2-v6 fields (`stock` + `quantity`,
         * `purchasePrice` + `costPaid`, `sellingPrice` + `retailPrice`, `cartStrains`, `transactions`,
         * `logs`, `categories`, `savedBrands`, `buyerTierRates`) remain 100% intact across platforms.
         */
        fun serializeHydratedVaultStateToJson(
            baseRoot: JSONObject?,
            products: List<VaultProductItem>,
            customers: List<VaultCustomerItem>,
            buyerTierRates: Map<String, Double>? = null
        ): String {
            val root = if (baseRoot != null) {
                JSONObject(baseRoot.toString())
            } else {
                JSONObject().apply {
                    put("version", 6)
                    put("logs", JSONArray())
                    put("categories", JSONArray())
                    put("transactions", JSONArray())
                }
            }

            val prodArr = JSONArray()
            for (item in products) {
                val baseProd = if (item.rawJsonObject != null) {
                    JSONObject(item.rawJsonObject.toString())
                } else {
                    JSONObject()
                }
                val effectiveStock = if (item.strains.isNotEmpty()) {
                    computeStrainRollupStock(item.strains, item.productType, item.cartFillGrams)
                } else {
                    item.quantityOnHand
                }
                baseProd.put("id", item.id)
                baseProd.put("name", item.name)
                if (item.brand.isNotBlank()) {
                    baseProd.put("brand", item.brand)
                }
                baseProd.put("category", item.categoryName)
                baseProd.put("categoryName", item.categoryName)
                baseProd.put("productSubType", item.subcategoryName)
                baseProd.put("subcategoryName", item.subcategoryName)
                baseProd.put("unit", item.productType)
                baseProd.put("productType", item.productType)
                if (item.categoryName.equals("Cartridge", ignoreCase = true) ||
                    item.productType.equals("carts", ignoreCase = true) ||
                    item.productType.equals("cart", ignoreCase = true)
                ) {
                    baseProd.put("cartFillGrams", normalizeCartFillGramsKt(item.cartFillGrams, item.name))
                }
                baseProd.put("stock", effectiveStock)
                baseProd.put("quantity", effectiveStock)
                val prevBatch = baseProd.optDouble("batchInitialStock", 0.0)
                val persistedBatch = maxOf(
                    if (prevBatch.isFinite() && prevBatch > 0.0) prevBatch else 0.0,
                    item.batchInitialStock,
                    effectiveStock + item.loggedDeductionsInUnit.coerceAtLeast(0.0),
                    effectiveStock,
                    0.01
                )
                baseProd.put("batchInitialStock", persistedBatch)
                if (item.strains.isNotEmpty()) {
                    val strainArr = JSONArray()
                    for (s in item.strains) {
                        strainArr.put(
                            JSONObject().apply {
                                put("id", s.id)
                                put("name", s.name)
                                put("count", s.count)
                                put("unit", s.unit.ifBlank { item.productType })
                                if (s.lineage.isNotBlank()) put("lineage", s.lineage)
                                if (s.notes.isNotBlank()) put("notes", s.notes)
                                if (s.reservedFor.isNotBlank()) {
                                    put("reservedFor", s.reservedFor)
                                } else if (s.allocation == "personal" || s.allocation == "open") {
                                    put("allocation", s.allocation)
                                }
                            }
                        )
                    }
                    baseProd.put("cartStrains", strainArr)
                }
                if (item.totalPurchaseCost > 0.0) {
                    baseProd.put("totalPurchaseCost", item.totalPurchaseCost)
                }
                baseProd.put("purchasePrice", item.unitCostPaid)
                baseProd.put("costPaid", item.unitCostPaid)
                baseProd.put("sellingPrice", item.unitRetailPrice)
                baseProd.put("retailPrice", item.unitRetailPrice)
                baseProd.put("notes", item.notes)
                baseProd.put("isArchived", item.isArchived)
                baseProd.remove("creationOptions")
                if (!item.archiveScope.isNullOrBlank()) {
                    baseProd.put("archiveScope", item.archiveScope)
                } else {
                    baseProd.remove("archiveScope")
                }
                if (item.includeInCurrentBatchCostBasis != null) {
                    baseProd.put("includeInCurrentBatchCostBasis", item.includeInCurrentBatchCostBasis)
                } else {
                    baseProd.remove("includeInCurrentBatchCostBasis")
                }
                if (!item.archiveBatchId.isNullOrBlank()) baseProd.put("archiveBatchId", item.archiveBatchId)
                if (!item.archiveBatchLabel.isNullOrBlank()) baseProd.put("archiveBatchLabel", item.archiveBatchLabel)
                if (!item.archiveBatchImportedAt.isNullOrBlank()) {
                    baseProd.put("archiveBatchImportedAt", item.archiveBatchImportedAt)
                    baseProd.put("archivedAt", item.archiveBatchImportedAt)
                }
                prodArr.put(baseProd)
            }

            val custArr = JSONArray()
            for (c in customers) {
                val baseCust = if (c.rawJsonObject != null) {
                    JSONObject(c.rawJsonObject.toString())
                } else {
                    JSONObject()
                }
                baseCust.put("id", c.id)
                baseCust.put("name", c.name)
                baseCust.put("contact", c.handleOrPhone)
                baseCust.put("tier", resolveCanonicalBuyerTierKt(c.tier))
                baseCust.put("totalSpent", c.totalSpent)
                baseCust.put("commissionRatePct", c.customLateFeePercent.coerceIn(0.0, 1000.0))
                baseCust.put("customLateFeePercent", c.customLateFeePercent.coerceIn(0.0, 1000.0))
                if (c.notes.isNotBlank()) {
                    baseCust.put("notes", c.notes)
                } else {
                    baseCust.remove("notes")
                }
                custArr.put(baseCust)
            }

            val resolvedRates = if (buyerTierRates != null) {
                val mergedRates = defaultBuyerTierRatesKt()
                for ((k, v) in buyerTierRates) {
                    mergedRates[resolveCanonicalBuyerTierKt(k)] = clampBuyerTierRatePctKt(v, 0.0)
                }
                mergedRates
            } else {
                normalizeBuyerTierRatesKt(root.optJSONObject("buyerTierRates"))
            }
            val ratesObj = JSONObject()
            for ((k, v) in resolvedRates) {
                ratesObj.put(k, v)
            }

            if (!root.has("version")) {
                root.put("version", 6)
            }
            root.remove("savedCreationOptions")
            root.remove("creationOptions")
            root.put("buyerTierRates", ratesObj)
            root.put("products", prodArr)
            root.put("customers", custArr)
            return root.toString(2)
        }

        private fun sha512HexUtf8Kt(input: String): String {
            val digest = java.security.MessageDigest.getInstance("SHA-512")
            val bytes = input.toByteArray(StandardCharsets.UTF_8)
            return try {
                val hash = digest.digest(bytes)
                hash.joinToString("") { "%02x".format(it) }
            } finally {
                scrubEphemeralPlaintextBytes(bytes)
            }
        }

        private fun sha256HexUtf8LegacyReadOnlyKt(input: String): String {
            val digest = java.security.MessageDigest.getInstance("SHA-256")
            val bytes = input.toByteArray(StandardCharsets.UTF_8)
            return try {
                val hash = digest.digest(bytes)
                hash.joinToString("") { "%02x".format(it) }
            } finally {
                scrubEphemeralPlaintextBytes(bytes)
            }
        }

        private fun encodeLedgerOptStrKt(raw: String?): String {
            if (raw == null) return "~"
            val normalized = raw.replace("\r\n", "\n").replace("\r", "\n")
            if (normalized.isEmpty()) return "\"\""
            val escaped = normalized
                .replace("\\", "\\\\")
                .replace("|", "\\|")
                .replace("\n", "\\n")
            return if (escaped == "~" || escaped == "\"\"") "\\$escaped" else escaped
        }

        private fun decodeLedgerOptStrKt(rawCell: String): String? {
            if (rawCell == "~") return null
            if (rawCell == "\"\"") return ""
            if (rawCell == "\\~") return "~"
            if (rawCell == "\\\"\"") return "\"\""
            val sb = StringBuilder(rawCell.length)
            var i = 0
            while (i < rawCell.length) {
                val ch = rawCell[i]
                if (ch == '\\' && i + 1 < rawCell.length) {
                    val next = rawCell[i + 1]
                    if (next == 'n') sb.append('\n') else sb.append(next)
                    i += 2
                } else {
                    sb.append(ch)
                    i++
                }
            }
            return sb.toString()
        }

        private fun encodeLedgerOptNumKt(num: Double?): String {
            if (num == null || !num.isFinite()) return "~"
            val asLong = num.toLong()
            return if (num == asLong.toDouble()) asLong.toString() else num.toString()
        }

        private fun decodeLedgerOptNumKt(rawCell: String, fieldLabel: String): Double? {
            if (rawCell == "~" || rawCell.isEmpty()) return null
            val parsed = rawCell.toDoubleOrNull()
                ?: throw IllegalArgumentException("Invalid numeric value '$rawCell' for $fieldLabel.")
            if (!parsed.isFinite()) {
                throw IllegalArgumentException("Non-finite numeric value '$rawCell' for $fieldLabel.")
            }
            return parsed
        }

        private fun encodeLedgerOptBoolKt(flag: Boolean?): String {
            if (flag == null) return "~"
            return if (flag) "true" else "false"
        }

        private fun decodeLedgerOptBoolKt(rawCell: String): Boolean? {
            if (rawCell == "~" || rawCell.isEmpty()) return null
            if (rawCell == "true" || rawCell == "1") return true
            if (rawCell == "false" || rawCell == "0") return false
            throw IllegalArgumentException("Invalid boolean token '$rawCell' in plain-text ledger.")
        }

        private fun encodeLedgerStringListKt(items: List<String>?): String {
            if (items == null) return "~"
            if (items.isEmpty()) return "[]"
            return items.joinToString(";") { item ->
                item.replace("\r\n", "\n")
                    .replace("\\", "\\\\")
                    .replace("|", "\\|")
                    .replace(";", "\\;")
                    .replace("\n", "\\n")
            }
        }

        private fun decodeLedgerStringListKt(rawCell: String): List<String>? {
            if (rawCell == "~") return null
            if (rawCell == "[]" || rawCell.isEmpty()) return emptyList()
            val parts = ArrayList<String>()
            val cur = StringBuilder()
            var i = 0
            while (i < rawCell.length) {
                val ch = rawCell[i]
                if (ch == '\\' && i + 1 < rawCell.length) {
                    val next = rawCell[i + 1]
                    if (next == 'n') cur.append('\n') else cur.append(next)
                    i += 2
                } else if (ch == ';') {
                    parts.add(cur.toString())
                    cur.setLength(0)
                    i++
                } else {
                    cur.append(ch)
                    i++
                }
            }
            parts.add(cur.toString())
            return parts
        }

        private fun splitLedgerPipeRowKt(line: String): List<String> {
            val segments = ArrayList<String>()
            val cur = StringBuilder()
            var i = 0
            while (i < line.length) {
                val ch = line[i]
                if (ch == '\\' && i + 1 < line.length) {
                    cur.append(ch).append(line[i + 1])
                    i += 2
                } else if (ch == '|') {
                    segments.add(cur.toString())
                    cur.setLength(0)
                    i++
                } else {
                    cur.append(ch)
                    i++
                }
            }
            segments.add(cur.toString())
            return segments.mapIndexed { idx, seg ->
                var trimmed = seg
                if (idx > 0 && trimmed.startsWith(" ")) trimmed = trimmed.substring(1)
                if (idx < segments.lastIndex && trimmed.endsWith(" ")) trimmed = trimmed.substring(0, trimmed.length - 1)
                trimmed
            }
        }

        private fun jsonArrayToStringListKt(arr: JSONArray?): List<String> {
            if (arr == null) return emptyList()
            val out = ArrayList<String>(arr.length())
            for (i in 0 until arr.length()) {
                val s = arr.optString(i, "")
                if (s.isNotEmpty()) out.add(s)
            }
            return out
        }

        fun isPlainTextVaultLlmLedgerKotlin(rawText: String): Boolean {
            val cleaned = sanitizeRawPayloadText(rawText)
            return cleaned.contains("[METADATA_HEADER]") &&
                cleaned.contains("schema_version: $QVAULT_LLM_HANDOFF_SCHEMA_VERSION")
        }

        /**
         * Serializes the active vault state into the cross-platform `QVAULT_LLM_HANDOFF_LEDGER_V1`
         * plain-text format (100% compatible with Web/Desktop `generateFullVaultPlainTextLlmLedger`).
         */
        fun generateFullVaultPlainTextLlmLedgerKotlin(
            canonicalJson: String,
            exportedAtIso: String = java.time.Instant.now().toString()
        ): String {
            val hydrated = hydrateVaultStateFromCanonicalJson(canonicalJson).getOrThrow()
            val root = hydrated.canonicalRootJson
            val prodArr = root.optJSONArray("products") ?: JSONArray()
            val catArr = root.optJSONArray("categories") ?: JSONArray()
            val custArr = root.optJSONArray("customers") ?: JSONArray()
            val txArr = root.optJSONArray("transactions") ?: JSONArray()
            val logArr = root.optJSONArray("logs") ?: JSONArray()
            val batchArr = root.optJSONArray("archivedBatches") ?: JSONArray()

            val savedBrands = jsonArrayToStringListKt(root.optJSONArray("savedBrands"))
            val savedCartTypes = jsonArrayToStringListKt(root.optJSONArray("savedCartTypes"))
            val savedStrains = jsonArrayToStringListKt(root.optJSONArray("savedStrains"))
            val deletedObj = root.optJSONObject("deletedTaxonomyTags")
            val deletedBrands = jsonArrayToStringListKt(deletedObj?.optJSONArray("brands"))
            val deletedCartTypes = jsonArrayToStringListKt(deletedObj?.optJSONArray("cartTypes"))
            val deletedStrains = jsonArrayToStringListKt(deletedObj?.optJSONArray("strains"))

            var activeCount = 0
            var archivedCount = 0
            var strainLotsCount = 0
            for (i in 0 until prodArr.length()) {
                val p = prodArr.optJSONObject(i) ?: continue
                if (p.optBoolean("isArchived", false)) archivedCount++ else activeCount++
                strainLotsCount += (p.optJSONArray("cartStrains")?.length() ?: 0)
            }

            val bodyLines = ArrayList<String>()
            bodyLines.add("[TAXONOMY_AND_CLASSIFICATION_MATRIX]")
            bodyLines.add("SAVED_BRANDS: ${encodeLedgerStringListKt(savedBrands)}")
            bodyLines.add("SAVED_PRODUCT_TYPES: ${encodeLedgerStringListKt(savedCartTypes)}")
            bodyLines.add("SAVED_STRAINS: ${encodeLedgerStringListKt(savedStrains)}")
            bodyLines.add("DELETED_BRANDS: ${encodeLedgerStringListKt(deletedBrands)}")
            bodyLines.add("DELETED_PRODUCT_TYPES: ${encodeLedgerStringListKt(deletedCartTypes)}")
            bodyLines.add("DELETED_STRAINS: ${encodeLedgerStringListKt(deletedStrains)}")
            bodyLines.add("")

            val normalizedRates = normalizeBuyerTierRatesKt(root.optJSONObject("buyerTierRates"))
            bodyLines.add("[BUYER_TIER_RATES]")
            bodyLines.add("# COLUMNS: tier | ratePct")
            for ((tierKey, rateVal) in normalizedRates) {
                bodyLines.add("${encodeLedgerOptStrKt(tierKey)} | ${encodeLedgerOptNumKt(rateVal)}")
            }
            bodyLines.add("")

            bodyLines.add("[CATEGORY_DEFINITIONS]")
            bodyLines.add("# COLUMNS: id | name | color | icon")
            for (i in 0 until catArr.length()) {
                val c = catArr.optJSONObject(i) ?: continue
                bodyLines.add(
                    listOf(
                        encodeLedgerOptStrKt(c.optString("id", "").ifEmpty { null }),
                        encodeLedgerOptStrKt(c.optString("name", "").ifEmpty { null }),
                        encodeLedgerOptStrKt(c.optString("color", "").ifEmpty { null }),
                        encodeLedgerOptStrKt(c.optString("icon", "").ifEmpty { null })
                    ).joinToString(" | ")
                )
            }
            bodyLines.add("")

            bodyLines.add("[ARCHIVED_BATCH_GROUPS]")
            bodyLines.add("# COLUMNS: id | label | importedAt | sourceFileName | productCount | notes")
            for (i in 0 until batchArr.length()) {
                val b = batchArr.optJSONObject(i) ?: continue
                bodyLines.add(
                    listOf(
                        encodeLedgerOptStrKt(b.optString("id", "").ifEmpty { null }),
                        encodeLedgerOptStrKt(b.optString("label", "").ifEmpty { null }),
                        encodeLedgerOptStrKt(b.optString("importedAt", "").ifEmpty { null }),
                        encodeLedgerOptStrKt(if (b.has("sourceFileName") && !b.isNull("sourceFileName")) b.optString("sourceFileName") else null),
                        encodeLedgerOptNumKt(optFiniteDouble(b, listOf("productCount"), 0.0)),
                        encodeLedgerOptStrKt(if (b.has("notes") && !b.isNull("notes")) b.optString("notes") else null)
                    ).joinToString(" | ")
                )
            }
            bodyLines.add("")

            bodyLines.add("[INVENTORY_AND_LOT_REGISTER]")
            bodyLines.add("# COLUMNS: id | status | name | brand | category | productSubType | cartType | unit | cartFillGrams | stock | batchInitialStock | purchasePrice | totalPurchaseCost | sellingPrice | unitMarginUsd | targetMarginPct | lowStockThreshold | lowStockWarningEnabled | strainOrigin | tagsList | archiveScope | includeInCurrentBatchCostBasis | archiveBatchId | archiveBatchLabel | archiveBatchImportedAt | archivedAt | createdAt | updatedAt | notes")
            for (i in 0 until prodArr.length()) {
                val p = prodArr.optJSONObject(i) ?: continue
                val isArch = p.optBoolean("isArchived", false)
                val stockVal = optFiniteDouble(p, listOf("stock", "quantity"), 0.0)
                val batchInitVal = optFiniteDouble(p, listOf("batchInitialStock"), stockVal)
                val costVal = optFiniteDouble(p, listOf("purchasePrice", "costPaid"), Double.NaN).let { if (it.isNaN()) null else it }
                val totalCostVal = optFiniteDouble(p, listOf("totalPurchaseCost"), Double.NaN).let { if (it.isNaN()) null else it }
                val sellVal = optFiniteDouble(p, listOf("sellingPrice", "retailPrice"), Double.NaN).let { if (it.isNaN()) null else it }
                val unitCostEff = costVal ?: 0.0
                val unitSellEff = sellVal ?: 0.0
                val unitMargin = unitSellEff - unitCostEff
                val markupPct = if (unitCostEff > 0.0) ((unitMargin / unitCostEff) * 100.0) else 0.0
                val tagsList = jsonArrayToStringListKt(p.optJSONArray("tags")).ifEmpty { listOf("Non-Reserved") }

                bodyLines.add(
                    listOf(
                        encodeLedgerOptStrKt(optNonBlankString(p, listOf("id"), "prod_${i + 1}")),
                        if (isArch) "Archived" else "Active",
                        encodeLedgerOptStrKt(optNonBlankString(p, listOf("name"), "Unnamed Batch")),
                        encodeLedgerOptStrKt(if (p.has("brand") && !p.isNull("brand")) p.optString("brand") else null),
                        encodeLedgerOptStrKt(optNonBlankString(p, listOf("category", "categoryName"), "Flower")),
                        encodeLedgerOptStrKt(if (p.has("productSubType") && !p.isNull("productSubType")) p.optString("productSubType") else null),
                        encodeLedgerOptStrKt(if (p.has("cartType") && !p.isNull("cartType")) p.optString("cartType") else null),
                        encodeLedgerOptStrKt(optNonBlankString(p, listOf("unit", "productType"), "g")),
                        encodeLedgerOptNumKt(optFiniteDouble(p, listOf("cartFillGrams"), Double.NaN).let { if (it.isNaN()) null else it }),
                        encodeLedgerOptNumKt(stockVal),
                        encodeLedgerOptNumKt(batchInitVal),
                        encodeLedgerOptNumKt(costVal),
                        encodeLedgerOptNumKt(totalCostVal),
                        encodeLedgerOptNumKt(sellVal),
                        "%.4f".format(java.util.Locale.US, unitMargin),
                        "%.2f".format(java.util.Locale.US, markupPct),
                        encodeLedgerOptNumKt(optFiniteDouble(p, listOf("lowStockThreshold"), 5.0)),
                        encodeLedgerOptBoolKt(p.optBoolean("lowStockWarningEnabled", true)),
                        encodeLedgerOptStrKt(p.optString("strainOrigin", "")),
                        encodeLedgerStringListKt(tagsList),
                        encodeLedgerOptStrKt(if (p.has("archiveScope") && !p.isNull("archiveScope")) p.optString("archiveScope") else null),
                        encodeLedgerOptBoolKt(if (p.has("includeInCurrentBatchCostBasis") && !p.isNull("includeInCurrentBatchCostBasis")) p.optBoolean("includeInCurrentBatchCostBasis") else null),
                        encodeLedgerOptStrKt(if (p.has("archiveBatchId") && !p.isNull("archiveBatchId")) p.optString("archiveBatchId") else null),
                        encodeLedgerOptStrKt(if (p.has("archiveBatchLabel") && !p.isNull("archiveBatchLabel")) p.optString("archiveBatchLabel") else null),
                        encodeLedgerOptStrKt(if (p.has("archiveBatchImportedAt") && !p.isNull("archiveBatchImportedAt")) p.optString("archiveBatchImportedAt") else null),
                        encodeLedgerOptStrKt(if (p.has("archivedAt") && !p.isNull("archivedAt")) p.optString("archivedAt") else null),
                        encodeLedgerOptStrKt(optNonBlankString(p, listOf("createdAt"), exportedAtIso)),
                        encodeLedgerOptStrKt(optNonBlankString(p, listOf("updatedAt"), exportedAtIso)),
                        encodeLedgerOptStrKt(p.optString("notes", ""))
                    ).joinToString(" | ")
                )
            }
            bodyLines.add("")

            bodyLines.add("[PRODUCT_STRAIN_LOTS]")
            bodyLines.add("# COLUMNS: productId | strainId | name | lineage | count | unit | cartFillGrams | allocation | reservedFor | notes")
            for (i in 0 until prodArr.length()) {
                val p = prodArr.optJSONObject(i) ?: continue
                val prodId = optNonBlankString(p, listOf("id"), "prod_${i + 1}")
                val prodUnit = optNonBlankString(p, listOf("unit", "productType"), "g")
                val strains = p.optJSONArray("cartStrains") ?: continue
                for (sIdx in 0 until strains.length()) {
                    val s = strains.optJSONObject(sIdx) ?: continue
                    bodyLines.add(
                        listOf(
                            encodeLedgerOptStrKt(prodId),
                            encodeLedgerOptStrKt(optNonBlankString(s, listOf("id"), "strain_${sIdx + 1}")),
                            encodeLedgerOptStrKt(optNonBlankString(s, listOf("name"), "")),
                            encodeLedgerOptStrKt(if (s.has("lineage") && !s.isNull("lineage")) s.optString("lineage") else null),
                            encodeLedgerOptNumKt(optFiniteDouble(s, listOf("count"), Double.NaN).let { if (it.isNaN()) null else it }),
                            encodeLedgerOptStrKt(optNonBlankString(s, listOf("unit"), prodUnit)),
                            encodeLedgerOptNumKt(optFiniteDouble(s, listOf("cartFillGrams"), Double.NaN).let { if (it.isNaN()) null else it }),
                            encodeLedgerOptStrKt(if (s.has("allocation") && !s.isNull("allocation")) s.optString("allocation") else null),
                            encodeLedgerOptStrKt(if (s.has("reservedFor") && !s.isNull("reservedFor")) s.optString("reservedFor") else null),
                            encodeLedgerOptStrKt(if (s.has("notes") && !s.isNull("notes")) s.optString("notes") else null)
                        ).joinToString(" | ")
                    )
                }
            }
            bodyLines.add("")

            bodyLines.add("[BUYER_DIRECTORY]")
            bodyLines.add("# COLUMNS: id | name | tier | contact | reserveHolderTag | commissionRatePct | commissionPaidOut | preferredCategories | preferredStrains | paymentPreference | fulfillmentPreference | computedBalanceDueUsd | createdAt | updatedAt | notes")
            for (i in 0 until custArr.length()) {
                val c = custArr.optJSONObject(i) ?: continue
                val custId = optNonBlankString(c, listOf("id"), "cust_${i + 1}")
                var dueUsd = 0.0
                for (tIdx in 0 until txArr.length()) {
                    val tx = txArr.optJSONObject(tIdx) ?: continue
                    if (tx.optString("customerId", "") == custId && tx.optString("paymentStatus", "") == "partially_paid") {
                        dueUsd += optFiniteDouble(tx, listOf("remainingBalance"), 0.0)
                    }
                }
                bodyLines.add(
                    listOf(
                        encodeLedgerOptStrKt(custId),
                        encodeLedgerOptStrKt(optNonBlankString(c, listOf("name"), "Client")),
                        encodeLedgerOptStrKt(optNonBlankString(c, listOf("tier"), "Standard")),
                        encodeLedgerOptStrKt(c.optString("contact", "")),
                        encodeLedgerOptStrKt(if (c.has("reserveHolderTag") && !c.isNull("reserveHolderTag")) c.optString("reserveHolderTag") else null),
                        encodeLedgerOptNumKt(optFiniteDouble(c, listOf("commissionRatePct", "customLateFeePercent"), Double.NaN).let { if (it.isNaN()) null else it }),
                        encodeLedgerOptNumKt(optFiniteDouble(c, listOf("commissionPaidOut"), Double.NaN).let { if (it.isNaN()) null else it }),
                        encodeLedgerStringListKt(if (c.has("preferredCategories") && !c.isNull("preferredCategories")) jsonArrayToStringListKt(c.optJSONArray("preferredCategories")) else null),
                        encodeLedgerStringListKt(if (c.has("preferredStrains") && !c.isNull("preferredStrains")) jsonArrayToStringListKt(c.optJSONArray("preferredStrains")) else null),
                        encodeLedgerOptStrKt(if (c.has("paymentPreference") && !c.isNull("paymentPreference")) c.optString("paymentPreference") else null),
                        encodeLedgerOptStrKt(if (c.has("fulfillmentPreference") && !c.isNull("fulfillmentPreference")) c.optString("fulfillmentPreference") else null),
                        "%.2f".format(java.util.Locale.US, dueUsd),
                        encodeLedgerOptStrKt(optNonBlankString(c, listOf("createdAt"), exportedAtIso)),
                        encodeLedgerOptStrKt(optNonBlankString(c, listOf("updatedAt"), exportedAtIso)),
                        encodeLedgerOptStrKt(c.optString("notes", ""))
                    ).joinToString(" | ")
                )
            }
            bodyLines.add("")

            bodyLines.add("[BUYER_TRANSACTIONS]")
            bodyLines.add("# COLUMNS: id | date | paymentDateFormatted | settledAt | settledDateFormatted | customerId | customerName | productId | cartStrainId | cartStrainName | amount | unit | unitPrice | totalPrice | unitCostBasis | paymentStatus | amountPaid | partialPaymentFeePct | partialPaymentFeeAmount | remainingBalance | commissionRatePct | commissionAmount | personalCommissionSplitPct | personalCommissionAmount | deductedFromStock | stockDeductedInProductUnit | customerNotes | isCompReserve")
            for (i in 0 until txArr.length()) {
                val tx = txArr.optJSONObject(i) ?: continue
                val txTotal = optFiniteDouble(tx, listOf("totalPrice"), 0.0)
                val isCompReserveOpt: Boolean? = if (tx.has("isCompReserve") && !tx.isNull("isCompReserve")) {
                    tx.optBoolean("isCompReserve", false)
                } else if (txTotal <= 0.0) {
                    true
                } else {
                    null
                }
                bodyLines.add(
                    listOf(
                        encodeLedgerOptStrKt(optNonBlankString(tx, listOf("id"), "tx_${i + 1}")),
                        encodeLedgerOptStrKt(optNonBlankString(tx, listOf("date"), exportedAtIso)),
                        encodeLedgerOptStrKt(if (tx.has("paymentDateFormatted") && !tx.isNull("paymentDateFormatted")) tx.optString("paymentDateFormatted") else null),
                        encodeLedgerOptStrKt(if (tx.has("settledAt") && !tx.isNull("settledAt")) tx.optString("settledAt") else null),
                        encodeLedgerOptStrKt(if (tx.has("settledDateFormatted") && !tx.isNull("settledDateFormatted")) tx.optString("settledDateFormatted") else null),
                        encodeLedgerOptStrKt(tx.optString("customerId", "")),
                        encodeLedgerOptStrKt(optNonBlankString(tx, listOf("customerName"), "Client")),
                        encodeLedgerOptStrKt(tx.optString("productId", "")),
                        encodeLedgerOptStrKt(if (tx.has("cartStrainId") && !tx.isNull("cartStrainId")) tx.optString("cartStrainId") else null),
                        encodeLedgerOptStrKt(if (tx.has("cartStrainName") && !tx.isNull("cartStrainName")) tx.optString("cartStrainName") else null),
                        encodeLedgerOptNumKt(optFiniteDouble(tx, listOf("amount"), 0.0)),
                        encodeLedgerOptStrKt(optNonBlankString(tx, listOf("unit"), "g")),
                        encodeLedgerOptNumKt(optFiniteDouble(tx, listOf("unitPrice"), 0.0)),
                        encodeLedgerOptNumKt(txTotal),
                        encodeLedgerOptNumKt(optFiniteDouble(tx, listOf("unitCostBasis"), Double.NaN).let { if (it.isNaN()) null else it }),
                        encodeLedgerOptStrKt(optNonBlankString(tx, listOf("paymentStatus"), "paid")),
                        encodeLedgerOptNumKt(optFiniteDouble(tx, listOf("amountPaid"), 0.0)),
                        encodeLedgerOptNumKt(optFiniteDouble(tx, listOf("partialPaymentFeePct"), Double.NaN).let { if (it.isNaN()) null else it }),
                        encodeLedgerOptNumKt(optFiniteDouble(tx, listOf("partialPaymentFeeAmount"), Double.NaN).let { if (it.isNaN()) null else it }),
                        encodeLedgerOptNumKt(optFiniteDouble(tx, listOf("remainingBalance"), 0.0)),
                        encodeLedgerOptNumKt(optFiniteDouble(tx, listOf("commissionRatePct"), Double.NaN).let { if (it.isNaN()) null else it }),
                        encodeLedgerOptNumKt(optFiniteDouble(tx, listOf("commissionAmount"), Double.NaN).let { if (it.isNaN()) null else it }),
                        encodeLedgerOptNumKt(optFiniteDouble(tx, listOf("personalCommissionSplitPct"), Double.NaN).let { if (it.isNaN()) null else it }),
                        encodeLedgerOptNumKt(optFiniteDouble(tx, listOf("personalCommissionAmount"), Double.NaN).let { if (it.isNaN()) null else it }),
                        encodeLedgerOptBoolKt(tx.optBoolean("deductedFromStock", false)),
                        encodeLedgerOptNumKt(optFiniteDouble(tx, listOf("stockDeductedInProductUnit"), Double.NaN).let { if (it.isNaN()) null else it }),
                        encodeLedgerOptStrKt(tx.optString("customerNotes", "")),
                        encodeLedgerOptBoolKt(isCompReserveOpt)
                    ).joinToString(" | ")
                )
            }
            bodyLines.add("")

            bodyLines.add("[EXPERIENCE_AND_ANALYTICAL_LOGS]")
            bodyLines.add("# COLUMNS: id | date | productId | productName | cartStrainId | cartStrainName | includeDose | amount | unit | rating | effectTags | deductedFromStock | stockDeductedInProductUnit | deltaMeasurementUnit | notes")
            for (i in 0 until logArr.length()) {
                val lg = logArr.optJSONObject(i) ?: continue
                val amt = optFiniteDouble(lg, listOf("amount"), 0.0)
                val unit = optNonBlankString(lg, listOf("unit"), "g")
                val deducted = lg.optBoolean("deductedFromStock", false)
                val deltaStr = if (deducted && amt > 0.0) "-${encodeLedgerOptNumKt(amt)} $unit" else "0 $unit"
                bodyLines.add(
                    listOf(
                        encodeLedgerOptStrKt(optNonBlankString(lg, listOf("id"), "log_${i + 1}")),
                        encodeLedgerOptStrKt(optNonBlankString(lg, listOf("date"), exportedAtIso)),
                        encodeLedgerOptStrKt(lg.optString("productId", "")),
                        encodeLedgerOptStrKt(if (lg.has("productName") && !lg.isNull("productName")) lg.optString("productName") else null),
                        encodeLedgerOptStrKt(if (lg.has("cartStrainId") && !lg.isNull("cartStrainId")) lg.optString("cartStrainId") else null),
                        encodeLedgerOptStrKt(if (lg.has("cartStrainName") && !lg.isNull("cartStrainName")) lg.optString("cartStrainName") else null),
                        encodeLedgerOptBoolKt(lg.optBoolean("includeDose", true)),
                        encodeLedgerOptNumKt(amt),
                        encodeLedgerOptStrKt(unit),
                        encodeLedgerOptNumKt(optFiniteDouble(lg, listOf("rating"), 3.0)),
                        encodeLedgerStringListKt(jsonArrayToStringListKt(lg.optJSONArray("tags"))),
                        encodeLedgerOptBoolKt(deducted),
                        encodeLedgerOptNumKt(optFiniteDouble(lg, listOf("stockDeductedInProductUnit"), Double.NaN).let { if (it.isNaN()) null else it }),
                        encodeLedgerOptStrKt(deltaStr),
                        encodeLedgerOptStrKt(lg.optString("notes", ""))
                    ).joinToString(" | ")
                )
            }
            bodyLines.add("")
            bodyLines.add(QVAULT_LLM_HANDOFF_END_SENTINEL)

            val canonicalBody = bodyLines.joinToString("\n")
            val integritySha512 = sha512HexUtf8Kt(canonicalBody)

            val headerLines = listOf(
                "# QVAULT PLAIN-TEXT LLM HANDOFF LEDGER",
                "[METADATA_HEADER]",
                "schema_version: $QVAULT_LLM_HANDOFF_SCHEMA_VERSION",
                "vault_state_version: ${root.optInt("version", 6)}",
                "exported_at: $exportedAtIso",
                "total_catalog_item_count: ${prodArr.length()}",
                "active_lot_count: $activeCount",
                "archived_lot_count: $archivedCount",
                "strain_sub_lot_count: $strainLotsCount",
                "total_lot_count: ${prodArr.length() + strainLotsCount}",
                "buyer_count: ${custArr.length()}",
                "transaction_count: ${txArr.length()}",
                "experience_log_count: ${logArr.length()}",
                "archived_batch_group_count: ${batchArr.length()}",
                "integrity_sha512: $integritySha512",
                "",
                "[LLM_RECONSTRUCTION_PROTOCOL]",
                "# Prompt Compatibility: \"Reconstruct the complete QVault JSON database from this plain text ledger\"",
                "# Encoding Rules: Cells are separated by \" | \". Token \"~\" = omitted/undefined property; token \"\"\"\" = empty string \"\"; \"\\n\" = newline; \"\\|\" = literal pipe; \"\\;\" = literal semicolon; list cells use \";\" delimiter (\"[]\" = empty array).",
                "# Derived Display-Only Columns (DO NOT emit in reconstructed JSON): unitMarginUsd, targetMarginPct, computedBalanceDueUsd, deltaMeasurementUnit.",
                "# Three-Tier Taxonomy Rule: Preserve Brand (\"savedBrands\"), Strain (\"savedStrains\"), and Product Type (\"savedCartTypes\") only; never emit retired \"creationOptions\" or \"savedCreationOptions\".",
                "",
                "[JSON_SCHEMA_SPEC]",
                "# Root JSON Object: { \"version\": 6, \"savedBrands\": string[], \"savedCartTypes\": string[], \"savedStrains\": string[], \"deletedTaxonomyTags\"?: { \"brands\": string[], \"cartTypes\": string[], \"strains\": string[] }, \"buyerTierRates\": Record<string, number>, \"archivedBatches\": ArchivedBatchRecord[], \"categories\": CategoryDefinition[], \"products\": Product[], \"customers\": Customer[], \"transactions\": CustomerTransaction[], \"logs\": DosageLog[] }",
                "# CategoryDefinition: { \"id\"?: string, \"name\": string, \"color\"?: string, \"icon\"?: string }",
                "# ArchivedBatchRecord: { \"id\": string, \"label\": string, \"importedAt\": string, \"sourceFileName\"?: string, \"productCount\": number, \"notes\"?: string }",
                "# Product (from [INVENTORY_AND_LOT_REGISTER] + matching [PRODUCT_STRAIN_LOTS] by productId): { \"id\": string, \"name\": string, \"brand\"?: string, \"productSubType\"?: string, \"cartType\"?: string, \"unit\": string, \"cartFillGrams\"?: number, \"stock\": number, \"batchInitialStock\": number, \"purchasePrice\"?: number, \"totalPurchaseCost\"?: number, \"sellingPrice\"?: number, \"lowStockThreshold\": number, \"lowStockWarningEnabled\": boolean, \"category\": string, \"strainOrigin\": string, \"tags\": string[] (from tagsList), \"isArchived\"?: true (set true when status=\"Archived\"; omit when status=\"Active\"), \"archiveScope\"?: \"current_batch\"|\"previous_batch\", \"includeInCurrentBatchCostBasis\"?: boolean, \"archiveBatchId\"?: string, \"archiveBatchLabel\"?: string, \"archiveBatchImportedAt\"?: string, \"archivedAt\"?: string, \"createdAt\": string, \"updatedAt\": string, \"notes\": string, \"cartStrains\"?: CartStrainEntry[] }",
                "# CartStrainEntry (from [PRODUCT_STRAIN_LOTS], omit productId): { \"id\": string (from strainId), \"name\": string, \"lineage\"?: string, \"count\"?: number, \"unit\": string, \"cartFillGrams\"?: number, \"reservedFor\"?: string, \"allocation\"?: \"personal\"|\"open\" (only when reservedFor is omitted), \"notes\"?: string }",
                "# Customer (from [BUYER_DIRECTORY]): { \"id\": string, \"name\": string, \"tier\": string, \"contact\": string, \"reserveHolderTag\"?: string, \"commissionRatePct\"?: number, \"commissionPaidOut\"?: number, \"preferredCategories\"?: string[], \"preferredStrains\"?: string[], \"paymentPreference\"?: string, \"fulfillmentPreference\"?: string, \"createdAt\": string, \"updatedAt\": string, \"notes\": string }",
                "# CustomerTransaction (from [BUYER_TRANSACTIONS]): { \"id\": string, \"date\": string, \"paymentDateFormatted\"?: string, \"settledAt\"?: string, \"settledDateFormatted\"?: string, \"customerId\": string, \"customerName\": string, \"productId\": string, \"cartStrainId\"?: string, \"cartStrainName\"?: string, \"amount\": number, \"unit\": string, \"unitPrice\": number, \"totalPrice\": number, \"unitCostBasis\"?: number, \"paymentStatus\": \"paid\"|\"partially_paid\", \"amountPaid\": number, \"partialPaymentFeePct\"?: number, \"partialPaymentFeeAmount\"?: number, \"remainingBalance\": number, \"commissionRatePct\"?: number, \"commissionAmount\"?: number, \"personalCommissionSplitPct\"?: number, \"personalCommissionAmount\"?: number, \"deductedFromStock\": boolean, \"stockDeductedInProductUnit\"?: number, \"customerNotes\": string, \"isCompReserve\"?: boolean }",
                "# DosageLog (from [EXPERIENCE_AND_ANALYTICAL_LOGS]): { \"id\": string, \"date\": string, \"productId\": string, \"productName\"?: string, \"cartStrainId\"?: string, \"cartStrainName\"?: string, \"includeDose\": boolean, \"amount\": number, \"unit\": string, \"rating\": number, \"tags\": string[] (from effectTags), \"deductedFromStock\": boolean, \"stockDeductedInProductUnit\"?: number, \"notes\": string }",
                ""
            )

            return "${headerLines.joinToString("\n")}$canonicalBody\n"
        }

        /**
         * Parses and SHA-256 validates a `QVAULT_LLM_HANDOFF_LEDGER_V1` plain-text ledger directly into
         * a canonical `HydratedVaultState` ready for immediate post-quantum encryption.
         */
        fun parsePlainTextVaultLlmLedgerKotlin(
            rawText: String,
            enforceChecksum: Boolean = true
        ): Result<HydratedVaultState> {
            return try {
                val cleaned = sanitizeRawPayloadText(rawText)
                    .replace("\r\n", "\n")
                    .replace("\r", "\n")
                    .trim()
                if (cleaned.isEmpty()) {
                    return Result.failure(IllegalArgumentException("Plain-text ledger is empty."))
                }
                if (!cleaned.contains("[METADATA_HEADER]")) {
                    return Result.failure(IllegalArgumentException("Missing [METADATA_HEADER] in plain-text ledger."))
                }
                if (!cleaned.contains(QVAULT_LLM_HANDOFF_END_SENTINEL)) {
                    return Result.failure(IllegalArgumentException("Truncated plain-text ledger: missing $QVAULT_LLM_HANDOFF_END_SENTINEL."))
                }

                val bodyStartIdx = cleaned.indexOf("[TAXONOMY_AND_CLASSIFICATION_MATRIX]")
                val bodyEndIdx = cleaned.lastIndexOf(QVAULT_LLM_HANDOFF_END_SENTINEL)
                if (bodyStartIdx < 0 || bodyEndIdx < bodyStartIdx) {
                    return Result.failure(IllegalArgumentException("Malformed plain-text ledger: missing [TAXONOMY_AND_CLASSIFICATION_MATRIX]."))
                }
                val canonicalBodySlice = cleaned.substring(bodyStartIdx, bodyEndIdx + QVAULT_LLM_HANDOFF_END_SENTINEL.length)

                var currentSection = ""
                var schemaVersion = ""
                var stateVersion = 6
                var declaredSha512 = ""
                var declaredLegacySha256 = ""

                var savedBrands = emptyList<String>()
                var savedCartTypes = emptyList<String>()
                var savedStrains = emptyList<String>()
                var deletedBrands = emptyList<String>()
                var deletedCartTypes = emptyList<String>()
                var deletedStrains = emptyList<String>()

                val buyerTierRatesParsed = LinkedHashMap<String, Double>()
                val categoriesArr = JSONArray()
                val archivedBatchesArr = JSONArray()
                val productsList = ArrayList<JSONObject>()
                val strainsByProductId = LinkedHashMap<String, JSONArray>()
                val customersArr = JSONArray()
                val transactionsArr = JSONArray()
                val logsArr = JSONArray()

                val lines = cleaned.split("\n")
                for ((lineIdx, rawLine) in lines.withIndex()) {
                    val trimmedLine = rawLine.trim()
                    if (trimmedLine.isEmpty() || trimmedLine.startsWith("#")) continue
                    if (trimmedLine.startsWith("[") && trimmedLine.endsWith("]")) {
                        currentSection = trimmedLine
                        if (currentSection == QVAULT_LLM_HANDOFF_END_SENTINEL) break
                        continue
                    }

                    when (currentSection) {
                        "[METADATA_HEADER]" -> {
                            val colonIdx = trimmedLine.indexOf(':')
                            if (colonIdx > 0) {
                                val k = trimmedLine.substring(0, colonIdx).trim()
                                val v = trimmedLine.substring(colonIdx + 1).trim()
                                when (k) {
                                    "schema_version" -> schemaVersion = v
                                    "vault_state_version" -> stateVersion = v.toIntOrNull() ?: 6
                                    "integrity_sha512" -> declaredSha512 = v.lowercase()
                                    "integrity_sha256" -> declaredLegacySha256 = v.lowercase()
                                }
                            }
                        }
                        "[TAXONOMY_AND_CLASSIFICATION_MATRIX]" -> {
                            val colonIdx = trimmedLine.indexOf(':')
                            if (colonIdx > 0) {
                                val k = trimmedLine.substring(0, colonIdx).trim()
                                val v = trimmedLine.substring(colonIdx + 1).trim()
                                when (k) {
                                    "SAVED_BRANDS" -> savedBrands = decodeLedgerStringListKt(v) ?: emptyList()
                                    "SAVED_PRODUCT_TYPES" -> savedCartTypes = decodeLedgerStringListKt(v) ?: emptyList()
                                    "SAVED_STRAINS" -> savedStrains = decodeLedgerStringListKt(v) ?: emptyList()
                                    "DELETED_BRANDS" -> deletedBrands = decodeLedgerStringListKt(v) ?: emptyList()
                                    "DELETED_PRODUCT_TYPES" -> deletedCartTypes = decodeLedgerStringListKt(v) ?: emptyList()
                                    "DELETED_STRAINS" -> deletedStrains = decodeLedgerStringListKt(v) ?: emptyList()
                                }
                            }
                        }
                        "[BUYER_TIER_RATES]" -> {
                            val cells = splitLedgerPipeRowKt(rawLine)
                            require(cells.size >= 2) { "Malformed [BUYER_TIER_RATES] row at line ${lineIdx + 1}." }
                            val tierName = decodeLedgerOptStrKt(cells[0])
                            val rateVal = decodeLedgerOptNumKt(cells[1], "buyerTierRates.ratePct")
                            if (!tierName.isNullOrEmpty() && rateVal != null) {
                                buyerTierRatesParsed[resolveCanonicalBuyerTierKt(tierName)] =
                                    clampBuyerTierRatePctKt(rateVal, 0.0)
                            }
                        }
                        "[CATEGORY_DEFINITIONS]" -> {
                            val cells = splitLedgerPipeRowKt(rawLine)
                            require(cells.size >= 2) { "Malformed [CATEGORY_DEFINITIONS] row at line ${lineIdx + 1}." }
                            val name = decodeLedgerOptStrKt(cells[1])
                            if (!name.isNullOrEmpty()) {
                                categoriesArr.put(JSONObject().apply {
                                    decodeLedgerOptStrKt(cells[0])?.let { put("id", it) }
                                    put("name", name)
                                    if (cells.size > 2) decodeLedgerOptStrKt(cells[2])?.let { put("color", it) }
                                    if (cells.size > 3) decodeLedgerOptStrKt(cells[3])?.let { put("icon", it) }
                                })
                            }
                        }
                        "[ARCHIVED_BATCH_GROUPS]" -> {
                            val cells = splitLedgerPipeRowKt(rawLine)
                            require(cells.size >= 5) { "Malformed [ARCHIVED_BATCH_GROUPS] row at line ${lineIdx + 1}." }
                            archivedBatchesArr.put(JSONObject().apply {
                                put("id", decodeLedgerOptStrKt(cells[0]) ?: "archive_batch_${archivedBatchesArr.length() + 1}")
                                put("label", decodeLedgerOptStrKt(cells[1]) ?: "Archived Batch")
                                put("importedAt", decodeLedgerOptStrKt(cells[2]) ?: java.time.Instant.now().toString())
                                decodeLedgerOptStrKt(cells[3])?.let { put("sourceFileName", it) }
                                put("productCount", (decodeLedgerOptNumKt(cells[4], "archivedBatches.productCount") ?: 0.0).toInt())
                                if (cells.size > 5) decodeLedgerOptStrKt(cells[5])?.let { put("notes", it) }
                            })
                        }
                        "[INVENTORY_AND_LOT_REGISTER]" -> {
                            val cells = splitLedgerPipeRowKt(rawLine)
                            require(cells.size == 29) {
                                "Malformed [INVENTORY_AND_LOT_REGISTER] row at line ${lineIdx + 1}: expected 29 columns, got ${cells.size}."
                            }
                            val statusLower = cells[1].trim().lowercase()
                            require(statusLower == "active" || statusLower == "archived") {
                                "Invalid lot status '${cells[1]}' at line ${lineIdx + 1}."
                            }
                            val stockVal = decodeLedgerOptNumKt(cells[9], "product.stock") ?: 0.0
                            val tags = decodeLedgerStringListKt(cells[19]) ?: listOf("Non-Reserved")
                            productsList.add(JSONObject().apply {
                                put("id", decodeLedgerOptStrKt(cells[0]) ?: "prod_${productsList.size + 1}")
                                put("name", decodeLedgerOptStrKt(cells[2]) ?: "Unnamed Batch")
                                decodeLedgerOptStrKt(cells[3])?.let { put("brand", it) }
                                val cat = decodeLedgerOptStrKt(cells[4]) ?: "Flower"
                                put("category", cat)
                                put("categoryName", cat)
                                decodeLedgerOptStrKt(cells[5])?.let {
                                    put("productSubType", it)
                                    put("subcategoryName", it)
                                }
                                decodeLedgerOptStrKt(cells[6])?.let { put("cartType", it) }
                                val u = decodeLedgerOptStrKt(cells[7]) ?: "g"
                                put("unit", u)
                                put("productType", u)
                                decodeLedgerOptNumKt(cells[8], "product.cartFillGrams")?.let { put("cartFillGrams", it) }
                                put("stock", stockVal)
                                put("quantity", stockVal)
                                put("batchInitialStock", decodeLedgerOptNumKt(cells[10], "product.batchInitialStock") ?: stockVal)
                                decodeLedgerOptNumKt(cells[11], "product.purchasePrice")?.let {
                                    put("purchasePrice", it)
                                    put("costPaid", it)
                                }
                                decodeLedgerOptNumKt(cells[12], "product.totalPurchaseCost")?.let { put("totalPurchaseCost", it) }
                                decodeLedgerOptNumKt(cells[13], "product.sellingPrice")?.let {
                                    put("sellingPrice", it)
                                    put("retailPrice", it)
                                }
                                put("lowStockThreshold", decodeLedgerOptNumKt(cells[16], "product.lowStockThreshold") ?: 5.0)
                                put("lowStockWarningEnabled", decodeLedgerOptBoolKt(cells[17]) ?: true)
                                put("strainOrigin", decodeLedgerOptStrKt(cells[18]) ?: "")
                                put("tags", JSONArray(tags))
                                if (statusLower == "archived") put("isArchived", true)
                                decodeLedgerOptStrKt(cells[20])?.let { put("archiveScope", it) }
                                decodeLedgerOptBoolKt(cells[21])?.let { put("includeInCurrentBatchCostBasis", it) }
                                decodeLedgerOptStrKt(cells[22])?.let { put("archiveBatchId", it) }
                                decodeLedgerOptStrKt(cells[23])?.let { put("archiveBatchLabel", it) }
                                decodeLedgerOptStrKt(cells[24])?.let { put("archiveBatchImportedAt", it) }
                                decodeLedgerOptStrKt(cells[25])?.let { put("archivedAt", it) }
                                val cAt = decodeLedgerOptStrKt(cells[26]) ?: java.time.Instant.now().toString()
                                put("createdAt", cAt)
                                put("updatedAt", decodeLedgerOptStrKt(cells[27]) ?: cAt)
                                put("notes", decodeLedgerOptStrKt(cells[28]) ?: "")
                            })
                        }
                        "[PRODUCT_STRAIN_LOTS]" -> {
                            val cells = splitLedgerPipeRowKt(rawLine)
                            require(cells.size == 10) {
                                "Malformed [PRODUCT_STRAIN_LOTS] row at line ${lineIdx + 1}: expected 10 columns, got ${cells.size}."
                            }
                            val prodId = decodeLedgerOptStrKt(cells[0]) ?: ""
                            val arr = strainsByProductId.getOrPut(prodId) { JSONArray() }
                            val alloc = decodeLedgerOptStrKt(cells[7])
                            val resFor = decodeLedgerOptStrKt(cells[8])
                            arr.put(JSONObject().apply {
                                put("id", decodeLedgerOptStrKt(cells[1]) ?: "strain_${lineIdx + 1}")
                                put("name", decodeLedgerOptStrKt(cells[2]) ?: "")
                                decodeLedgerOptStrKt(cells[3])?.let { put("lineage", it) }
                                decodeLedgerOptNumKt(cells[4], "cartStrains.count")?.let { put("count", it) }
                                put("unit", decodeLedgerOptStrKt(cells[5]) ?: "g")
                                decodeLedgerOptNumKt(cells[6], "cartStrains.cartFillGrams")?.let { put("cartFillGrams", it) }
                                if (!resFor.isNullOrEmpty()) {
                                    put("reservedFor", resFor)
                                } else if (alloc == "personal" || alloc == "open") {
                                    put("allocation", alloc)
                                }
                                decodeLedgerOptStrKt(cells[9])?.let { put("notes", it) }
                            })
                        }
                        "[BUYER_DIRECTORY]" -> {
                            val cells = splitLedgerPipeRowKt(rawLine)
                            require(cells.size == 14 || cells.size == 15) {
                                "Malformed [BUYER_DIRECTORY] row at line ${lineIdx + 1}: expected 14 or 15 columns, got ${cells.size}."
                            }
                            val hasPrefStrains = cells.size == 15
                            val colShift = if (hasPrefStrains) 1 else 0
                            customersArr.put(JSONObject().apply {
                                put("id", decodeLedgerOptStrKt(cells[0]) ?: "cust_${customersArr.length() + 1}")
                                put("name", decodeLedgerOptStrKt(cells[1]) ?: "Client")
                                put("tier", decodeLedgerOptStrKt(cells[2]) ?: "Standard")
                                put("contact", decodeLedgerOptStrKt(cells[3]) ?: "")
                                decodeLedgerOptStrKt(cells[4])?.let { put("reserveHolderTag", it) }
                                decodeLedgerOptNumKt(cells[5], "customer.commissionRatePct")?.let {
                                    put("commissionRatePct", it)
                                    put("customLateFeePercent", it)
                                }
                                decodeLedgerOptNumKt(cells[6], "customer.commissionPaidOut")?.let { put("commissionPaidOut", it) }
                                decodeLedgerStringListKt(cells[7])?.let { put("preferredCategories", JSONArray(it)) }
                                if (hasPrefStrains) {
                                    decodeLedgerStringListKt(cells[8])?.let { put("preferredStrains", JSONArray(it)) }
                                }
                                decodeLedgerOptStrKt(cells[8 + colShift])?.let { put("paymentPreference", it) }
                                decodeLedgerOptStrKt(cells[9 + colShift])?.let { put("fulfillmentPreference", it) }
                                put("createdAt", decodeLedgerOptStrKt(cells[11 + colShift]) ?: java.time.Instant.now().toString())
                                put("updatedAt", decodeLedgerOptStrKt(cells[12 + colShift]) ?: java.time.Instant.now().toString())
                                put("notes", decodeLedgerOptStrKt(cells[13 + colShift]) ?: "")
                            })
                        }
                        "[BUYER_TRANSACTIONS]" -> {
                            val cells = splitLedgerPipeRowKt(rawLine)
                            require(cells.size == 27 || cells.size == 28) {
                                "Malformed [BUYER_TRANSACTIONS] row at line ${lineIdx + 1}: expected 27 or 28 columns, got ${cells.size}."
                            }
                            val parsedTotalPrice = decodeLedgerOptNumKt(cells[13], "tx.totalPrice") ?: 0.0
                            val parsedCompReserve = if (cells.size >= 28) decodeLedgerOptBoolKt(cells[27]) else null
                            transactionsArr.put(JSONObject().apply {
                                put("id", decodeLedgerOptStrKt(cells[0]) ?: "tx_${transactionsArr.length() + 1}")
                                put("date", decodeLedgerOptStrKt(cells[1]) ?: java.time.Instant.now().toString())
                                decodeLedgerOptStrKt(cells[2])?.let { put("paymentDateFormatted", it) }
                                decodeLedgerOptStrKt(cells[3])?.let { put("settledAt", it) }
                                decodeLedgerOptStrKt(cells[4])?.let { put("settledDateFormatted", it) }
                                put("customerId", decodeLedgerOptStrKt(cells[5]) ?: "")
                                put("customerName", decodeLedgerOptStrKt(cells[6]) ?: "Client")
                                put("productId", decodeLedgerOptStrKt(cells[7]) ?: "")
                                decodeLedgerOptStrKt(cells[8])?.let { put("cartStrainId", it) }
                                decodeLedgerOptStrKt(cells[9])?.let { put("cartStrainName", it) }
                                put("amount", decodeLedgerOptNumKt(cells[10], "tx.amount") ?: 0.0)
                                put("unit", decodeLedgerOptStrKt(cells[11]) ?: "g")
                                put("unitPrice", decodeLedgerOptNumKt(cells[12], "tx.unitPrice") ?: 0.0)
                                put("totalPrice", parsedTotalPrice)
                                decodeLedgerOptNumKt(cells[14], "tx.unitCostBasis")?.let { put("unitCostBasis", it) }
                                put("paymentStatus", if (decodeLedgerOptStrKt(cells[15]) == "partially_paid") "partially_paid" else "paid")
                                put("amountPaid", decodeLedgerOptNumKt(cells[16], "tx.amountPaid") ?: 0.0)
                                decodeLedgerOptNumKt(cells[17], "tx.partialPaymentFeePct")?.let { put("partialPaymentFeePct", it) }
                                decodeLedgerOptNumKt(cells[18], "tx.partialPaymentFeeAmount")?.let { put("partialPaymentFeeAmount", it) }
                                put("remainingBalance", decodeLedgerOptNumKt(cells[19], "tx.remainingBalance") ?: 0.0)
                                decodeLedgerOptNumKt(cells[20], "tx.commissionRatePct")?.let { put("commissionRatePct", it) }
                                decodeLedgerOptNumKt(cells[21], "tx.commissionAmount")?.let { put("commissionAmount", it) }
                                decodeLedgerOptNumKt(cells[22], "tx.personalCommissionSplitPct")?.let { put("personalCommissionSplitPct", it) }
                                decodeLedgerOptNumKt(cells[23], "tx.personalCommissionAmount")?.let { put("personalCommissionAmount", it) }
                                put("deductedFromStock", decodeLedgerOptBoolKt(cells[24]) ?: false)
                                decodeLedgerOptNumKt(cells[25], "tx.stockDeductedInProductUnit")?.let { put("stockDeductedInProductUnit", it) }
                                put("customerNotes", decodeLedgerOptStrKt(cells[26]) ?: "")
                                if (parsedCompReserve == true || (parsedCompReserve == null && parsedTotalPrice <= 0.0)) {
                                    put("isCompReserve", true)
                                }
                            })
                        }
                        "[EXPERIENCE_AND_ANALYTICAL_LOGS]" -> {
                            val cells = splitLedgerPipeRowKt(rawLine)
                            require(cells.size == 15) {
                                "Malformed [EXPERIENCE_AND_ANALYTICAL_LOGS] row at line ${lineIdx + 1}: expected 15 columns, got ${cells.size}."
                            }
                            logsArr.put(JSONObject().apply {
                                put("id", decodeLedgerOptStrKt(cells[0]) ?: "log_${logsArr.length() + 1}")
                                put("date", decodeLedgerOptStrKt(cells[1]) ?: java.time.Instant.now().toString())
                                put("productId", decodeLedgerOptStrKt(cells[2]) ?: "")
                                decodeLedgerOptStrKt(cells[3])?.let { put("productName", it) }
                                decodeLedgerOptStrKt(cells[4])?.let { put("cartStrainId", it) }
                                decodeLedgerOptStrKt(cells[5])?.let { put("cartStrainName", it) }
                                put("includeDose", decodeLedgerOptBoolKt(cells[6]) ?: true)
                                put("amount", decodeLedgerOptNumKt(cells[7], "log.amount") ?: 0.0)
                                put("unit", decodeLedgerOptStrKt(cells[8]) ?: "g")
                                put("rating", (decodeLedgerOptNumKt(cells[9], "log.rating") ?: 3.0).toInt())
                                put("tags", JSONArray(decodeLedgerStringListKt(cells[10]) ?: emptyList<String>()))
                                put("deductedFromStock", decodeLedgerOptBoolKt(cells[11]) ?: false)
                                decodeLedgerOptNumKt(cells[12], "log.stockDeductedInProductUnit")?.let { put("stockDeductedInProductUnit", it) }
                                put("notes", decodeLedgerOptStrKt(cells[14]) ?: "")
                            })
                        }
                    }
                }

                if (schemaVersion != QVAULT_LLM_HANDOFF_SCHEMA_VERSION) {
                    return Result.failure(
                        IllegalArgumentException("Unsupported plain-text ledger schema_version '$schemaVersion'.")
                    )
                }

                val computedSha512 = sha512HexUtf8Kt(canonicalBodySlice)
                val checksumOk = if (declaredSha512.length == 128) {
                    java.security.MessageDigest.isEqual(
                        declaredSha512.toByteArray(StandardCharsets.UTF_8),
                        computedSha512.toByteArray(StandardCharsets.UTF_8)
                    )
                } else if (declaredLegacySha256.length == 64) {
                    val computedLegacySha256 = sha256HexUtf8LegacyReadOnlyKt(canonicalBodySlice)
                    java.security.MessageDigest.isEqual(
                        declaredLegacySha256.toByteArray(StandardCharsets.UTF_8),
                        computedLegacySha256.toByteArray(StandardCharsets.UTF_8)
                    )
                } else {
                    false
                }
                if (enforceChecksum && !checksumOk) {
                    return Result.failure(
                        SecurityException("INTEGRITY_CHECKSUM_MISMATCH: Plain-text ledger body does not match integrity_sha512.")
                    )
                }

                val productsJsonArr = JSONArray()
                for (prodObj in productsList) {
                    val pid = prodObj.optString("id", "")
                    val strainArr = strainsByProductId[pid]
                    if (strainArr != null && strainArr.length() > 0) {
                        prodObj.put("cartStrains", strainArr)
                    }
                    productsJsonArr.put(prodObj)
                }

                val rootJson = JSONObject().apply {
                    put("version", stateVersion)
                    put("savedBrands", JSONArray(savedBrands))
                    put("savedCartTypes", JSONArray(savedCartTypes))
                    put("savedStrains", JSONArray(savedStrains))
                    if (deletedBrands.isNotEmpty() || deletedCartTypes.isNotEmpty() || deletedStrains.isNotEmpty()) {
                        put("deletedTaxonomyTags", JSONObject().apply {
                            put("brands", JSONArray(deletedBrands))
                            put("cartTypes", JSONArray(deletedCartTypes))
                            put("strains", JSONArray(deletedStrains))
                        })
                    }
                    if (buyerTierRatesParsed.isNotEmpty()) {
                        val ratesObj = JSONObject()
                        val mergedRates = defaultBuyerTierRatesKt()
                        for ((k, v) in buyerTierRatesParsed) {
                            mergedRates[k] = v
                        }
                        for ((k, v) in mergedRates) {
                            ratesObj.put(k, v)
                        }
                        put("buyerTierRates", ratesObj)
                    }
                    put("archivedBatches", archivedBatchesArr)
                    put("categories", categoriesArr)
                    put("products", productsJsonArr)
                    put("customers", customersArr)
                    put("transactions", transactionsArr)
                    put("logs", logsArr)
                }

                hydrateVaultStateFromCanonicalJson(rootJson.toString())
            } catch (e: Exception) {
                Result.failure(e)
            }
        }

        fun parsePlainTextOrJsonVaultStateKotlin(
            rawText: String,
            passwordChars: CharArray? = null
        ): Result<HydratedVaultState> {
            return when (val inspection = inspectVaultPayloadPreflight(rawText)) {
                is VaultPayloadInspection.PlaintextVaultJson -> Result.success(inspection.hydratedState)
                is VaultPayloadInspection.EncryptedEnvelope -> {
                    if (passwordChars == null || NativeQuantumCrypto.countTrimmedChars(passwordChars) == 0) {
                        Result.failure(
                            IllegalStateException("ENCRYPTED_VAULT_PASSWORD_REQUIRED: Enter the password for this encrypted .qvault file.")
                        )
                    } else {
                        try {
                            val decryptedJson = NativeQuantumCrypto.decryptVaultEnvelopeToJsonChars(
                                inspection.envelope,
                                passwordChars
                            )
                            hydrateVaultStateFromCanonicalJson(decryptedJson)
                        } catch (e: Exception) {
                            Result.failure(
                                IllegalArgumentException("ENCRYPTED_VAULT_WRONG_PASSWORD: ${e.message ?: "Unable to decrypt .qvault file."}", e)
                            )
                        }
                    }
                }
                is VaultPayloadInspection.EmptyDocument -> Result.failure(
                    IllegalArgumentException("Vault merge payload is empty.")
                )
                is VaultPayloadInspection.MalformedPayload -> Result.failure(
                    IllegalArgumentException(inspection.reason)
                )
            }
        }

        /**
         * Restores a single archived item to Active Stock using its exact left-over `quantityOnHand`
         * and exact left-over per-strain `strains` balances (never resetting to `batchInitialStock`).
         */
        fun restoreArchivedProductRemainingStockKt(
            products: List<VaultProductItem>,
            productId: String
        ): List<VaultProductItem> {
            val nowIso = java.time.Instant.now().toString()
            return products.map { item ->
                if (item.id != productId || !item.isArchived) {
                    item
                } else {
                    val updatedRaw = item.rawJsonObject?.let { orig ->
                        JSONObject(orig.toString()).apply {
                            put("isArchived", false)
                            remove("archiveBatchId")
                            remove("archiveBatchLabel")
                            remove("archiveBatchImportedAt")
                            put("updatedAt", nowIso)
                        }
                    }
                    item.copy(
                        isArchived = false,
                        archiveBatchId = null,
                        archiveBatchLabel = null,
                        archiveBatchImportedAt = null,
                        rawJsonObject = updatedRaw
                    )
                }
            }
        }

        /**
         * Restores all archived items in `archiveBatchId` (or all ungrouped archived items when `"ungrouped_archive"`)
         * that still have `quantityOnHand > 0.0` at their exact left-over quantities while leaving `0`-stock items archived.
         */
        fun restoreArchivedBatchRemainingStockKt(
            products: List<VaultProductItem>,
            archiveBatchId: String? = null
        ): List<VaultProductItem> {
            val nowIso = java.time.Instant.now().toString()
            return products.map { item ->
                val matchesGroup = when {
                    archiveBatchId.isNullOrBlank() -> true
                    archiveBatchId == "ungrouped_archive" -> item.archiveBatchId.isNullOrBlank()
                    else -> item.archiveBatchId == archiveBatchId
                }
                if (!item.isArchived || !matchesGroup || item.quantityOnHand <= 0.0) {
                    item
                } else {
                    val updatedRaw = item.rawJsonObject?.let { orig ->
                        JSONObject(orig.toString()).apply {
                            put("isArchived", false)
                            remove("archiveBatchId")
                            remove("archiveBatchLabel")
                            remove("archiveBatchImportedAt")
                            put("updatedAt", nowIso)
                        }
                    }
                    item.copy(
                        isArchived = false,
                        archiveBatchId = null,
                        archiveBatchLabel = null,
                        archiveBatchImportedAt = null,
                        rawJsonObject = updatedRaw
                    )
                }
            }
        }

        private fun parseIsoTimestampEpochMsKt(rawIso: String?): Long {
            if (rawIso.isNullOrBlank()) return 0L
            return try {
                java.time.Instant.parse(rawIso.trim()).toEpochMilli()
            } catch (_: Exception) {
                0L
            }
        }

        private fun canonicalProductSkuSignatureKt(p: VaultProductItem): String {
            return listOf(
                p.name.trim().lowercase(),
                p.brand.trim().lowercase(),
                p.categoryName.trim().lowercase(),
                p.subcategoryName.trim().lowercase(),
                p.productType.trim().lowercase()
            ).joinToString("::")
        }

        /**
         * Hardened Dual-Archive Vault Batch Merger for Native Android (`.qvault`, `.json`, and `.txt` LLM Ledger):
         * Supports both:
         * - `"archive_prior"`: Deterministically archives `0`-stock (or non-carried) items from `previousJson` under a
         *   SHA-256 `batch_archive_<hex12>` group while optionally carrying `quantityOnHand > 0` items at exact
         *   remaining stock and placing `newBatchJson` items into Active Stock.
         * - `"reconcile_latest_timestamp"`: Reconciles overlapping records by UUID or canonical SKU
         *   signature using verified ISO-8601 `updatedAt`/`createdAt` timestamps.
         * Preserves and deduplicates buyers, transactions, and experience logs across both archives.
         */
        fun mergePlainTextVaultBatchesJson(
            previousJson: String,
            newBatchJson: String,
            archiveBatchLabel: String,
            mergeMode: String = "archive_prior",
            passwordChars: CharArray? = null,
            carryoverOnlyRemainingStock: Boolean = false,
            incomingInStockOnly: Boolean = false
        ): Result<HydratedVaultState> {
            val prevHydrated = parsePlainTextOrJsonVaultStateKotlin(previousJson, passwordChars)
                .getOrElse { return Result.failure(it) }
            val nextHydrated = parsePlainTextOrJsonVaultStateKotlin(newBatchJson, passwordChars)
                .getOrElse { return Result.failure(it) }
            val nowIso = java.time.Instant.now().toString()
            val cleanLabel = archiveBatchLabel.trim().ifEmpty { "Archived Batch · ${nowIso.take(10)}" }
            val priorActiveIdsSig = prevHydrated.products
                .filter { !it.isArchived }
                .map { it.id }
                .sorted()
                .joinToString(",")
            val batchId = "batch_archive_${sha512HexUtf8Kt("$cleanLabel|$priorActiveIdsSig").take(12)}"

            val mergedProducts: List<VaultProductItem> = if (mergeMode == "reconcile_latest_timestamp") {
                val reconciledById = LinkedHashMap<String, VaultProductItem>()
                val idBySkuSig = HashMap<String, String>()
                for (prod in prevHydrated.products) {
                    reconciledById[prod.id] = prod
                    if (!prod.isArchived) {
                        idBySkuSig[canonicalProductSkuSignatureKt(prod)] = prod.id
                    }
                }
                for (incoming in nextHydrated.products) {
                    val skuSig = canonicalProductSkuSignatureKt(incoming)
                    val matchedKey = when {
                        reconciledById.containsKey(incoming.id) -> incoming.id
                        !incoming.isArchived && idBySkuSig.containsKey(skuSig) -> idBySkuSig[skuSig]
                        else -> null
                    }
                    if (matchedKey != null) {
                        val prior = reconciledById[matchedKey]!!
                        val priorTs = parseIsoTimestampEpochMsKt(
                            prior.rawJsonObject?.optString("updatedAt") ?: prior.rawJsonObject?.optString("createdAt")
                        )
                        val nextTs = parseIsoTimestampEpochMsKt(
                            incoming.rawJsonObject?.optString("updatedAt") ?: incoming.rawJsonObject?.optString("createdAt")
                        )
                        val incomingWins = nextTs >= priorTs
                        reconciledById[matchedKey] = if (incomingWins) {
                            incoming.copy(id = prior.id)
                        } else {
                            prior
                        }
                    } else {
                        reconciledById[incoming.id] = incoming
                        if (!incoming.isArchived) {
                            idBySkuSig[skuSig] = incoming.id
                        }
                    }
                }
                reconciledById.values.toList()
            } else {
                val carriedPrev = mutableListOf<VaultProductItem>()
                val archivedPrev = mutableListOf<VaultProductItem>()
                for (prod in prevHydrated.products) {
                    if (carryoverOnlyRemainingStock && prod.quantityOnHand > 0.0) {
                        carriedPrev.add(
                            prod.copy(
                                isArchived = false,
                                archiveScope = null,
                                includeInCurrentBatchCostBasis = null,
                                archiveBatchId = null,
                                archiveBatchLabel = null,
                                archiveBatchImportedAt = null
                            )
                        )
                    } else if (prod.isArchived) {
                        archivedPrev.add(
                            prod.copy(
                                isArchived = true,
                                archiveScope = "previous_batch",
                                includeInCurrentBatchCostBasis = false
                            )
                        )
                    } else {
                        archivedPrev.add(
                            prod.copy(
                                isArchived = true,
                                archiveScope = "previous_batch",
                                includeInCurrentBatchCostBasis = false,
                                archiveBatchId = batchId,
                                archiveBatchLabel = cleanLabel,
                                archiveBatchImportedAt = nowIso
                            )
                        )
                    }
                }
                val usedIds = (carriedPrev.map { it.id } + archivedPrev.map { it.id }).toMutableSet()
                val activeNew = mutableListOf<VaultProductItem>()
                for (prod in nextHydrated.products) {
                    val resolvedId = if (usedIds.contains(prod.id)) {
                        "${prod.id}_${sha512HexUtf8Kt("${prod.id}|$cleanLabel").take(6)}"
                    } else {
                        prod.id
                    }
                    usedIds.add(resolvedId)
                    if (incomingInStockOnly && prod.quantityOnHand <= 0.0) {
                        archivedPrev.add(
                            prod.copy(
                                id = resolvedId,
                                isArchived = true,
                                archiveScope = "previous_batch",
                                includeInCurrentBatchCostBasis = false,
                                archiveBatchId = prod.archiveBatchId ?: batchId,
                                archiveBatchLabel = prod.archiveBatchLabel ?: cleanLabel,
                                archiveBatchImportedAt = prod.archiveBatchImportedAt ?: nowIso
                            )
                        )
                    } else if (prod.isArchived && !incomingInStockOnly) {
                        val keepCurrentBatchScope = isIncludedInCurrentBatchCostBasisKt(prod)
                        archivedPrev.add(
                            prod.copy(
                                id = resolvedId,
                                isArchived = true,
                                archiveScope = if (keepCurrentBatchScope) "current_batch" else "previous_batch",
                                includeInCurrentBatchCostBasis = keepCurrentBatchScope
                            )
                        )
                    } else {
                        activeNew.add(
                            prod.copy(
                                id = resolvedId,
                                isArchived = false,
                                archiveScope = null,
                                includeInCurrentBatchCostBasis = null,
                                archiveBatchId = null,
                                archiveBatchLabel = null,
                                archiveBatchImportedAt = null
                            )
                        )
                    }
                }
                carriedPrev + activeNew + archivedPrev
            }

            val customerByKey = LinkedHashMap<String, VaultCustomerItem>()
            for (c in prevHydrated.customers) {
                customerByKey[c.name.trim().lowercase().ifEmpty { c.id }] = c
            }
            for (c in nextHydrated.customers) {
                val key = c.name.trim().lowercase().ifEmpty { c.id }
                val existing = customerByKey[key]
                if (existing == null) {
                    customerByKey[key] = c
                } else {
                    val prevTs = parseIsoTimestampEpochMsKt(existing.rawJsonObject?.optString("updatedAt"))
                    val nextTs = parseIsoTimestampEpochMsKt(c.rawJsonObject?.optString("updatedAt"))
                    if (nextTs >= prevTs) {
                        customerByKey[key] = c.copy(id = existing.id)
                    }
                }
            }
            val mergedCustomers = customerByKey.values.toList()

            // Union historical transactions and logs deterministically by ID
            val mergedRoot = JSONObject(prevHydrated.canonicalRootJson.toString())
            mergedRoot.remove("savedCreationOptions")
            mergedRoot.remove("creationOptions")
            for (arrayKey in listOf("transactions", "logs", "categories")) {
                val seenObjIds = LinkedHashSet<String>()
                val combinedArr = JSONArray()
                for (srcRoot in listOf(prevHydrated.canonicalRootJson, nextHydrated.canonicalRootJson)) {
                    val arr = srcRoot.optJSONArray(arrayKey) ?: continue
                    for (idx in 0 until arr.length()) {
                        val itemObj = arr.optJSONObject(idx) ?: continue
                        val dedupKey = itemObj.optString("id", "").ifEmpty {
                            itemObj.optString("name", "${arrayKey}_$idx")
                        }
                        if (seenObjIds.add(dedupKey)) {
                            combinedArr.put(itemObj)
                        }
                    }
                }
                mergedRoot.put(arrayKey, combinedArr)
            }

            // Union 3-tier string taxonomy registries and deletedTaxonomyTags tombstones case-insensitively
            for (taxKey in listOf("savedBrands", "savedCartTypes", "savedStrains")) {
                val seenLower = LinkedHashSet<String>()
                val mergedTaxArr = JSONArray()
                for (srcRoot in listOf(prevHydrated.canonicalRootJson, nextHydrated.canonicalRootJson)) {
                    val arr = srcRoot.optJSONArray(taxKey) ?: continue
                    for (idx in 0 until arr.length()) {
                        val tag = arr.optString(idx, "").trim()
                        if (tag.isNotEmpty() && seenLower.add(tag.lowercase())) {
                            mergedTaxArr.put(tag)
                        }
                    }
                }
                mergedRoot.put(taxKey, mergedTaxArr)
            }
            val mergedDeletedTags = JSONObject()
            for (delKey in listOf("brands", "cartTypes", "strains")) {
                val seenDel = LinkedHashSet<String>()
                val delArr = JSONArray()
                for (srcRoot in listOf(prevHydrated.canonicalRootJson, nextHydrated.canonicalRootJson)) {
                    val delObj = srcRoot.optJSONObject("deletedTaxonomyTags") ?: continue
                    val arr = delObj.optJSONArray(delKey) ?: continue
                    for (idx in 0 until arr.length()) {
                        val tag = arr.optString(idx, "").trim()
                        if (tag.isNotEmpty() && seenDel.add(tag.lowercase())) {
                            delArr.put(tag)
                        }
                    }
                }
                mergedDeletedTags.put(delKey, delArr)
            }
            mergedRoot.put("deletedTaxonomyTags", mergedDeletedTags)

            if (mergeMode != "reconcile_latest_timestamp") {
                val batchesArr = mergedRoot.optJSONArray("archivedBatches") ?: JSONArray()
                val archivedCount = prevHydrated.products.count { !it.isArchived }
                if (archivedCount > 0) {
                    batchesArr.put(JSONObject().apply {
                        put("id", batchId)
                        put("label", cleanLabel)
                        put("importedAt", nowIso)
                        put("productCount", archivedCount)
                    })
                    mergedRoot.put("archivedBatches", batchesArr)
                }
            }

            val mergedBuyerTierRates = LinkedHashMap<String, Double>(defaultBuyerTierRatesKt())
            for ((k, v) in prevHydrated.buyerTierRates) {
                val canonical = resolveCanonicalBuyerTierKt(k)
                mergedBuyerTierRates[canonical] = clampBuyerTierRatePctKt(v, mergedBuyerTierRates[canonical] ?: 0.0)
            }
            val explicitNextRatesObj = nextHydrated.canonicalRootJson.optJSONObject("buyerTierRates")
            if (explicitNextRatesObj != null) {
                val nextKeys = explicitNextRatesObj.keys()
                while (nextKeys.hasNext()) {
                    val rawKey = nextKeys.next() ?: continue
                    if (rawKey == "__proto__" || rawKey == "constructor" || rawKey == "prototype") continue
                    val canonical = resolveCanonicalBuyerTierKt(rawKey)
                    val rawVal = explicitNextRatesObj.optDouble(rawKey, Double.NaN)
                    if (rawVal.isFinite()) {
                        mergedBuyerTierRates[canonical] = clampBuyerTierRatePctKt(rawVal, mergedBuyerTierRates[canonical] ?: 0.0)
                    }
                }
            } else {
                val defaults = defaultBuyerTierRatesKt()
                for ((k, v) in nextHydrated.buyerTierRates) {
                    val canonical = resolveCanonicalBuyerTierKt(k)
                    if (defaults[canonical] != v) {
                        mergedBuyerTierRates[canonical] = clampBuyerTierRatePctKt(v, mergedBuyerTierRates[canonical] ?: 0.0)
                    }
                }
            }

            var stagedSerializedBytes: ByteArray? = null
            return try {
                val serialized = serializeHydratedVaultStateToJson(
                    mergedRoot,
                    mergedProducts,
                    mergedCustomers,
                    mergedBuyerTierRates
                )
                stagedSerializedBytes = serialized.toByteArray(StandardCharsets.UTF_8)
                hydrateVaultStateFromCanonicalJson(serialized).map { hydrated ->
                    val totalIsolated = hydrated.products.count {
                        it.isArchived && !isIncludedInCurrentBatchCostBasisKt(it)
                    }
                    hydrated.copy(
                        isolatedPriorArchiveCount = maxOf(
                            totalIsolated,
                            prevHydrated.isolatedPriorArchiveCount + nextHydrated.isolatedPriorArchiveCount
                        ),
                        strippedCreationOptionsCount =
                            hydrated.strippedCreationOptionsCount +
                            prevHydrated.strippedCreationOptionsCount +
                            nextHydrated.strippedCreationOptionsCount
                    )
                }
            } finally {
                scrubEphemeralPlaintextBytes(stagedSerializedBytes)
            }
        }

        enum class CsvExportScopeKt(val id: String, val label: String, val filenamePrefix: String) {
            MARGINS_ONLY("margins_only", "Margins Only (What I Make vs. What Was Paid + Denomination Matrix)", "QVault_Internal_Margins"),
            ACTIVE_INVENTORY("active_inventory", "Active Inventory / Stash Only", "QVault_Internal_Active_Inventory"),
            ARCHIVE_BATCHES("archive_batches", "Archive Batches Only", "QVault_Internal_Archive_Batches"),
            BUYERS_AND_PAYMENTS("buyers_and_payments", "Buyers & Payments Only (With Custom Late Fees)", "QVault_Internal_Buyers_Payments"),
            FULL_VAULT("full_vault", "Full Internal Vault Dump (All Sections)", "Vault_Ledger")
        }

        fun scrubEphemeralPlaintextBytes(bytes: ByteArray?) {
            if (bytes == null) return
            try {
                bytes.fill(0)
            } catch (_: Exception) {
            }
        }

        private fun sanitizeSpreadsheetFormulaTextKt(raw: String): String {
            if (raw.isEmpty()) return raw
            val first = raw[0]
            if (first == '=' || first == '+' || first == '@' || first == '\t' || first == '\r') {
                return "'$raw"
            }
            if (first == '-' && !Regex("^-(?:\\d+\\.?\\d*|\\.\\d+)$").matches(raw.trim())) {
                return "'$raw"
            }
            return raw
        }

        private fun csvEscapeKt(value: Any?): String {
            if (value == null) return ""
            val rawStr = value.toString().replace("\r\n", " ").replace("\n", " ")
            val str = sanitizeSpreadsheetFormulaTextKt(rawStr)
            return if (str.contains(",") || str.contains("\"") || str.startsWith("'")) {
                "\"${str.replace("\"", "\"\"")}\""
            } else {
                str
            }
        }

        /**
         * Generates a section-specific CSV spreadsheet strictly labeled for internal use (`INTERNAL USE ONLY — QVAULT CONFIDENTIAL SPREADSHEET EXPORT`),
         * including 1u / 0.5u unit margins and 1g, 3.5g, 7g, 14g, 28g denomination breakdowns in `MARGINS_ONLY` and `FULL_VAULT`.
         */
        fun generateScopedInternalVaultCsvKotlin(
            products: List<VaultProductItem>,
            customers: List<VaultCustomerItem>,
            scope: CsvExportScopeKt = CsvExportScopeKt.FULL_VAULT,
            customLateFeePct: Double = 5.0,
            transactionsArr: JSONArray? = null
        ): String {
            val lines = ArrayList<String>()
            val exportedAtIso = java.time.Instant.now().toString()
            lines.add(
                listOf(
                    "INTERNAL USE ONLY — QVAULT CONFIDENTIAL SPREADSHEET EXPORT",
                    "Scope: ${scope.label}",
                    "Scope ID: ${scope.id}",
                    "Exported At: $exportedAtIso",
                    "Security Classification: Plain-Text Master-Password Authorized Only"
                ).joinToString(",") { csvEscapeKt(it) }
            )
            lines.add("")

            val activeProducts = products.filter { !it.isArchived }
            val archivedProducts = products.filter { it.isArchived }

            if (scope == CsvExportScopeKt.MARGINS_ONLY || scope == CsvExportScopeKt.FULL_VAULT) {
                val whatWasPaidStockCost = activeProducts.sumOf { it.quantityOnHand * it.unitCostPaid }
                val grossReturnRetail = activeProducts.sumOf { it.quantityOnHand * it.unitRetailPrice }
                val whatIMakeNetProfit = grossReturnRetail - whatWasPaidStockCost
                val buyersPaidInTotal = if (transactionsArr != null) {
                    customers.sumOf { c ->
                        computeCustomerCommissionAndReserveSummaryKotlin(c, transactionsArr, products).totalCollectedPaid
                    }
                } else {
                    customers.sumOf { it.totalSpent }
                }

                lines.add("SECTION,TRUE MARGINS SUMMARY (WHAT I MAKE VS. WHAT WAS PAID)")
                lines.add("Metric,Amount USD,Notes")
                lines.add(listOf("What Was Paid (Cost Basis)", "%.2f".format(whatWasPaidStockCost), "Total paid for active stock").joinToString(",") { csvEscapeKt(it) })
                lines.add(listOf("What Buyers Paid In", "%.2f".format(buyersPaidInTotal), "Cumulative buyer payments").joinToString(",") { csvEscapeKt(it) })
                lines.add(listOf("Gross Return Value", "%.2f".format(grossReturnRetail), "Projected gross retail value").joinToString(",") { csvEscapeKt(it) })
                lines.add(listOf("What I Make (Net Profit)", "%.2f".format(whatIMakeNetProfit), "True net margin spread").joinToString(",") { csvEscapeKt(it) })
                lines.add("")

                lines.add("SECTION,UNIT MARGIN & DENOMINATION REFERENCE SPREADSHEET (1U / 0.5U & 1G · 3.5G · 7G · 14G · 28G)")
                lines.add(
                    listOf(
                        "Product Name", "Category", "Unit", "Active Stock",
                        "Cost / 1u", "Sell / 1u", "Net Profit / 1u",
                        "Cost / 0.5u", "Sell / 0.5u", "Net Profit / 0.5u",
                        "1g Sell / Net", "3.5g (Eighth) Sell / Net", "7g (Quarter) Sell / Net",
                        "14g (Half Oz) Sell / Net", "28g (Full Oz) Sell / Net"
                    ).joinToString(",")
                )
                val denoms = listOf(1.0, 3.5, 7.0, 14.0, 28.0)
                for (p in activeProducts) {
                    val net1u = p.unitRetailPrice - p.unitCostPaid
                    val costHalf = p.unitCostPaid * 0.5
                    val sellHalf = p.unitRetailPrice * 0.5
                    val netHalf = sellHalf - costHalf
                    val denomCells = denoms.map { w ->
                        val qtyInProdUnit = convertQuantityBetweenUnits(w, "g", p.productType)
                        val dSell = p.unitRetailPrice * qtyInProdUnit
                        val dNet = net1u * qtyInProdUnit
                        "$${"%.2f".format(dSell)} (Net +$${"%.2f".format(dNet)})"
                    }
                    val row = listOf(
                        p.name, p.categoryName, p.productType, "%.2f".format(p.quantityOnHand),
                        "%.2f".format(p.unitCostPaid), "%.2f".format(p.unitRetailPrice), "%.2f".format(net1u),
                        "%.2f".format(costHalf), "%.2f".format(sellHalf), "%.2f".format(netHalf)
                    ) + denomCells
                    lines.add(row.joinToString(",") { csvEscapeKt(it) })
                }
                lines.add("")
            }

            if (scope == CsvExportScopeKt.ACTIVE_INVENTORY || scope == CsvExportScopeKt.FULL_VAULT) {
                lines.add("SECTION,ACTIVE INVENTORY / STASH BATCHES")
                lines.add("Product ID,Product Name,Brand,Category,Subcategory,Unit,Quantity On Hand,Unit Cost Paid,Unit Retail Price,Notes")
                for (p in activeProducts) {
                    lines.add(
                        listOf(
                            p.id, p.name, p.brand, p.categoryName, p.subcategoryName,
                            p.productType, "%.2f".format(p.quantityOnHand),
                            "%.2f".format(p.unitCostPaid), "%.2f".format(p.unitRetailPrice), p.notes
                        ).joinToString(",") { csvEscapeKt(it) }
                    )
                }
                lines.add("")
            }

            if (scope == CsvExportScopeKt.ARCHIVE_BATCHES || scope == CsvExportScopeKt.FULL_VAULT) {
                lines.add("SECTION,ARCHIVE BATCHES")
                lines.add("Archive Batch ID,Archive Batch Label,Imported At,Product ID,Product Name,Category,Quantity,Unit,Unit Cost Paid,Unit Retail Price")
                for (p in archivedProducts) {
                    lines.add(
                        listOf(
                            p.archiveBatchId ?: "legacy_archive",
                            p.archiveBatchLabel ?: "Archived Batch",
                            p.archiveBatchImportedAt ?: "",
                            p.id, p.name, p.categoryName,
                            "%.2f".format(p.quantityOnHand), p.productType,
                            "%.2f".format(p.unitCostPaid), "%.2f".format(p.unitRetailPrice)
                        ).joinToString(",") { csvEscapeKt(it) }
                    )
                }
                lines.add("")
            }

            if (scope == CsvExportScopeKt.BUYERS_AND_PAYMENTS || scope == CsvExportScopeKt.FULL_VAULT) {
                lines.add("SECTION,BUYERS & PAYMENTS LEDGER")
                lines.add("Buyer ID,Buyer Name,Contact,Total Paid In,What Was Paid Cost Basis,Overdue Balance Due,Late Fee %,Applied Late Fees USD,What I Make Net USD,Comp Reserves")
                val fallbackLatePct = customLateFeePct.coerceIn(0.0, 1000.0)
                for (c in customers) {
                    val summary = computeCustomerCommissionAndReserveSummaryKotlin(c, transactionsArr, products)
                    val effectiveLatePct = if (summary.defaultLateFeePct >= 0.0) summary.defaultLateFeePct else fallbackLatePct
                    lines.add(
                        listOf(
                            c.id,
                            c.name,
                            c.handleOrPhone,
                            "%.2f".format(summary.totalCollectedPaid),
                            "%.2f".format(summary.whatWasPaidTotalCost),
                            "%.2f".format(summary.totalRemainingBalanceDue),
                            "%.2f".format(effectiveLatePct),
                            "%.2f".format(summary.totalPartialFeesApplied),
                            "%.2f".format(summary.whatIMakeRealizedNet),
                            summary.compReserveCount.toString()
                        ).joinToString(",") { csvEscapeKt(it) }
                    )
                }
                lines.add("")
            }

            return lines.joinToString("\n")
        }
    }


    private val prefs = appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    private val antiRollbackPrefs = appContext.getSharedPreferences("rh_vault_anti_rollback_anchors_v1", Context.MODE_PRIVATE)
    private val singleFlightWriteMutex = Mutex()

    fun resolveAdaptiveArgon2Params(kdfLevel: NativeQuantumCrypto.KdfHardeningLevel): NativeQuantumCrypto.Argon2idParams =
        NativeQuantumCrypto.resolveAdaptiveMobileArgon2idParams(appContext, kdfLevel)

    fun getNextMonotonicRevisionForVault(vaultIdHash: String, currentKnownRevision: Int? = null): Int {
        val key = vaultIdHash.lowercase()
        val storedRev = try {
            val raw = antiRollbackPrefs.getString("anchor_$key", null)
            if (raw != null) JSONObject(raw).optInt("monotonicRevision", 0) else 0
        } catch (_: Exception) {
            0
        }
        val knownRev = if (currentKnownRevision != null && currentKnownRevision >= 0) currentKnownRevision else 0
        return maxOf(storedRev, knownRev) + 1
    }

    fun recordAntiRollbackAnchor(
        envelope: NativeQuantumCrypto.QuantumEncryptedEnvelope,
        forceResetOnOverride: Boolean = false
    ) {
        val vid = envelope.vaultIdHash?.lowercase() ?: return
        val rev = envelope.monotonicRevision ?: return
        if (vid.length != 128 || rev < 1) return
        val key = "anchor_$vid"
        val existingObj = try {
            val raw = antiRollbackPrefs.getString(key, null)
            if (raw != null) JSONObject(raw) else null
        } catch (_: Exception) {
            null
        }
        val existingRev = existingObj?.optInt("monotonicRevision", 0) ?: 0
        if (!forceResetOnOverride && rev < existingRev) return
        val observedSignerPin = try {
            envelope.signerPublicKey?.takeIf { it.isNotBlank() }?.let {
                NativeQuantumCrypto.computeSignerPublicKeySha512(it)
            }
        } catch (_: Exception) {
            null
        }
        val persistedSignerPin = observedSignerPin
            ?: existingObj?.optString("signerPublicKeySha512", "")?.lowercase()?.takeIf {
                it.length == 128 && it.all { ch -> ch in '0'..'9' || ch in 'a'..'f' }
            }
        val anchorObj = JSONObject().apply {
            put("vaultIdHash", vid)
            put("monotonicRevision", rev)
            put("lastEnvelopeSha512", NativeQuantumCrypto.computeEnvelopeCanonicalSha512(envelope))
            if (!persistedSignerPin.isNullOrBlank()) {
                put("signerPublicKeySha512", persistedSignerPin)
            }
            put("updatedAt", java.time.Instant.now().toString())
        }
        antiRollbackPrefs.edit().putString(key, anchorObj.toString()).apply()
    }

    fun verifyAntiRollbackAnchor(
        envelope: NativeQuantumCrypto.QuantumEncryptedEnvelope,
        allowRollbackOverride: Boolean = false,
        allowSignerKeyRotationOverride: Boolean = false
    ) {
        val vid = envelope.vaultIdHash?.lowercase()
        val rev = envelope.monotonicRevision
        val hasValidVid = vid != null && vid.length == 128 && vid.all { it in '0'..'9' || it in 'a'..'f' }
        val hasValidRev = rev != null && rev >= 1
        if (!hasValidVid || !hasValidRev) {
            if (envelope.version >= 4) {
                throw SecurityException(
                    "CNSA 2.0 Frontier v4 envelope missing valid 512-bit vaultIdHash or monotonicRevision (>= 1) for anti-rollback verification."
                )
            }
            return
        }
        val raw = antiRollbackPrefs.getString("anchor_$vid", null) ?: return
        val obj = try { JSONObject(raw) } catch (_: Exception) { return }
        val expectedRev = obj.optInt("monotonicRevision", 0)
        val expectedSha512 = obj.optString("lastEnvelopeSha512", "").lowercase()
        val expectedSignerPin = obj.optString("signerPublicKeySha512", "").lowercase()
        if (expectedRev <= 0) return

        // Enforce pinned ML-DSA-87 public key SHA-512 fingerprint BEFORE accepting any revision
        if (expectedSignerPin.length == 128 && expectedSignerPin.all { it in '0'..'9' || it in 'a'..'f' }) {
            val observedSignerPin = envelope.signerPublicKey?.takeIf { it.isNotBlank() }?.let {
                NativeQuantumCrypto.computeSignerPublicKeySha512(it)
            } ?: ""
            val signerMatches = observedSignerPin.length == 128 &&
                java.security.MessageDigest.isEqual(
                    expectedSignerPin.toByteArray(StandardCharsets.UTF_8),
                    observedSignerPin.toByteArray(StandardCharsets.UTF_8)
                )
            if (!signerMatches && !allowSignerKeyRotationOverride) {
                throw NativeQuantumCrypto.VaultSignerKeyMismatchException(
                    vaultIdHash = vid,
                    expectedSignerPublicKeySha512 = expectedSignerPin,
                    observedSignerPublicKeySha512 = observedSignerPin.ifBlank { "missing" }
                )
            }
        }

        val observedSha512 = NativeQuantumCrypto.computeEnvelopeCanonicalSha512(envelope)
        if (rev < expectedRev) {
            if (!allowRollbackOverride) {
                throw NativeQuantumCrypto.VaultRollbackDetectedException(
                    vaultIdHash = vid,
                    expectedRevision = expectedRev,
                    observedRevision = rev,
                    reason = "monotonic revision regression"
                )
            }
        } else if (rev == expectedRev && expectedSha512.isNotBlank() &&
            !java.security.MessageDigest.isEqual(
                expectedSha512.toByteArray(StandardCharsets.UTF_8),
                observedSha512.toByteArray(StandardCharsets.UTF_8)
            )
        ) {
            if (!allowRollbackOverride) {
                throw NativeQuantumCrypto.VaultRollbackDetectedException(
                    vaultIdHash = vid,
                    expectedRevision = expectedRev,
                    observedRevision = rev,
                    reason = "same-revision digest fork"
                )
            }
        }
    }

    data class BoundSafDocument(
        val uri: Uri,
        val displayName: String,
        val hasReadWriteGrant: Boolean
    )

    data class AtomicWriteResult(
        val uri: Uri,
        val displayName: String,
        val bytesWritten: Int,
        val syncedTimestampMs: Long
    )

    data class VaultStrainEntry(
        val id: String,
        val name: String,
        val count: Double,
        val unit: String = "g",
        val cartFillGrams: Double = 0.0,
        val lineage: String = "",
        val notes: String = "",
        val reservedFor: String = "",
        val allocation: String = ""
    )

    /**
     * 3-Tier Product Taxonomy Model matching `/src/types.ts` (`ApothecaryState` v2–v6).
     */
    data class VaultProductItem(
        val id: String,
        val name: String,
        val brand: String = "",
        val categoryName: String,
        val subcategoryName: String,
        val productType: String,
        val cartFillGrams: Double = 1.0,
        val quantityOnHand: Double,
        val batchInitialStock: Double = 1.0,
        val totalPurchaseCost: Double = 0.0,
        val loggedDeductionsInUnit: Double = 0.0,
        val unitCostPaid: Double,
        val unitRetailPrice: Double,
        val notes: String = "",
        val isArchived: Boolean = false,
        val archiveScope: String? = null,
        val includeInCurrentBatchCostBasis: Boolean? = null,
        val archiveBatchId: String? = null,
        val archiveBatchLabel: String? = null,
        val archiveBatchImportedAt: String? = null,
        val strains: List<VaultStrainEntry> = emptyList(),
        val rawJsonObject: JSONObject? = null
    )

    data class VaultCustomerItem(
        val id: String,
        val name: String,
        val handleOrPhone: String,
        val tier: String = "Standard",
        val totalSpent: Double,
        val customLateFeePercent: Double = 5.0,
        val notes: String = "",
        val rawJsonObject: JSONObject? = null
    )

    data class HydratedVaultState(
        val canonicalRootJson: JSONObject,
        val products: List<VaultProductItem>,
        val customers: List<VaultCustomerItem>,
        val buyerTierRates: Map<String, Double> = defaultBuyerTierRatesKt(),
        val categoriesCount: Int,
        val transactionsCount: Int,
        val logsCount: Int,
        val isolatedPriorArchiveCount: Int = 0,
        val strippedCreationOptionsCount: Int = 0,
        val compReservesCount: Int = 0
    )

    sealed class VaultPayloadInspection {
        data object EmptyDocument : VaultPayloadInspection()
        data class EncryptedEnvelope(
            val rawJson: String,
            val envelope: NativeQuantumCrypto.QuantumEncryptedEnvelope
        ) : VaultPayloadInspection()
        data class PlaintextVaultJson(
            val canonicalJson: String,
            val hydratedState: HydratedVaultState
        ) : VaultPayloadInspection()
        data class MalformedPayload(val reason: String) : VaultPayloadInspection()
    }

    /**
     * Claims persistable read/write URI permission from an `OpenDocument` or `CreateDocument` result
     * and stores the bound URI metadata.
     */
    fun bindAndPersistDocumentUri(uri: Uri): BoundSafDocument {
        val flags = Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION
        try {
            appContext.contentResolver.takePersistableUriPermission(uri, flags)
        } catch (_: SecurityException) {
            // Some OEM providers grant transient session read/write if persistable flag is already held
        }

        val resolvedName = resolveDisplayName(uri) ?: "Re_Vault_Active.qvault.json"
        prefs.edit()
            .putString(KEY_BOUND_URI, uri.toString())
            .putString(KEY_BOUND_FILENAME, resolvedName)
            .apply()

        return BoundSafDocument(
            uri = uri,
            displayName = resolvedName,
            hasReadWriteGrant = hasUsableReadWritePermission(uri)
        )
    }

    /**
     * Inspects whether a previously bound SAF URI still holds valid OS read/write grants.
     */
    fun getPersistedBoundDocument(): BoundSafDocument? {
        val rawUri = prefs.getString(KEY_BOUND_URI, null) ?: return null
        val uri = try {
            Uri.parse(rawUri)
        } catch (_: Exception) {
            return null
        }
        val granted = hasUsableReadWritePermission(uri)
        val displayName = resolveDisplayName(uri)
            ?: prefs.getString(KEY_BOUND_FILENAME, "Re_Vault_Active.qvault.json")
            ?: "Re_Vault_Active.qvault.json"
        return BoundSafDocument(
            uri = uri,
            displayName = displayName,
            hasReadWriteGrant = granted
        )
    }

    fun clearBoundDocument() {
        prefs.edit()
            .remove(KEY_BOUND_URI)
            .remove(KEY_BOUND_FILENAME)
            .apply()
    }

    fun hasUsableReadWritePermission(uri: Uri): Boolean {
        val persisted = appContext.contentResolver.persistedUriPermissions.any { perm ->
            perm.uri == uri && perm.isReadPermission && perm.isWritePermission
        }
        if (persisted) return true

        return try {
            appContext.contentResolver.openFileDescriptor(uri, "r")?.use { true } ?: false
        } catch (_: Exception) {
            false
        }
    }

    fun resolveDisplayName(uri: Uri): String? {
        return try {
            appContext.contentResolver.query(
                uri,
                arrayOf(OpenableColumns.DISPLAY_NAME),
                null,
                null,
                null
            )?.use { cursor ->
                if (cursor.moveToFirst()) {
                    val idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                    if (idx >= 0) cursor.getString(idx) else null
                } else {
                    null
                }
            }
        } catch (_: Exception) {
            null
        }
    }

    /**
     * Reads UTF-8 text from the bound SAF URI strictly on `Dispatchers.IO`.
     */
    suspend fun readDocumentUtf8(uri: Uri): String = withContext(Dispatchers.IO) {
        val inputStream = appContext.contentResolver.openInputStream(uri)
            ?: throw IllegalStateException("Unable to open SAF input stream for $uri")
        inputStream.use { stream ->
            val buffer = ByteArrayOutputStream()
            val chunk = ByteArray(16 * 1024)
            while (true) {
                val read = stream.read(chunk)
                if (read <= 0) break
                buffer.write(chunk, 0, read)
            }
            String(buffer.toByteArray(), StandardCharsets.UTF_8)
        }
    }

    /**
     * Streams the SAF document on `Dispatchers.IO` and performs pre-flight byte/schema inspection
     * BEFORE invoking PBKDF2/ML-KEM-1024. Never throws onto the main UI thread.
     */
    suspend fun inspectAndHydrateDocument(uri: Uri): VaultPayloadInspection = withContext(Dispatchers.IO) {
        try {
            val rawText = readDocumentUtf8(uri)
            inspectVaultPayloadPreflight(rawText)
        } catch (e: Exception) {
            VaultPayloadInspection.MalformedPayload(
                reason = "Unable to read SAF document: ${e.message ?: "I/O error"}"
            )
        }
    }

    /**
     * Decrypts a verified `QuantumEncryptedEnvelope` on `Dispatchers.Default` directly from a mutable
     * `CharArray` password buffer and routes the resulting JSON into `hydrateVaultStateFromCanonicalJson`.
     */
    suspend fun decryptAndHydrateEnvelopeChars(
        envelope: NativeQuantumCrypto.QuantumEncryptedEnvelope,
        passwordChars: CharArray,
        allowRollbackOverride: Boolean = false,
        skipAntiRollbackCheck: Boolean = false
    ): Result<HydratedVaultState> = withContext(Dispatchers.Default) {
        try {
            NativeQuantumCrypto.assertAndVerifyEnvelopeSecurityPosture(envelope)
            if (!skipAntiRollbackCheck) {
                verifyAntiRollbackAnchor(envelope, allowRollbackOverride = allowRollbackOverride)
            }
            val decryptedJson = NativeQuantumCrypto.decryptVaultEnvelopeToJsonChars(envelope, passwordChars)
            val hydratedResult = hydrateVaultStateFromCanonicalJson(decryptedJson)
            if (hydratedResult.isSuccess && !skipAntiRollbackCheck) {
                recordAntiRollbackAnchor(envelope, forceResetOnOverride = allowRollbackOverride)
            }
            hydratedResult
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    /**
     * Decrypts a verified `QuantumEncryptedEnvelope` on `Dispatchers.Default` and routes the resulting
     * plaintext JSON string into the single shared `hydrateVaultStateFromCanonicalJson` pipeline.
     */
    suspend fun decryptAndHydrateEnvelope(
        envelope: NativeQuantumCrypto.QuantumEncryptedEnvelope,
        password: String
    ): Result<HydratedVaultState> {
        val tempChars = password.toCharArray()
        return try {
            decryptAndHydrateEnvelopeChars(envelope, tempChars)
        } finally {
            NativeQuantumCrypto.zeroizeChars(tempChars)
        }
    }

    /**
     * Executes a single-flight, in-place atomic overwrite on `Dispatchers.IO`.
     * Uses `"wt"` (write + truncate) mode and `fd.sync()` so physical flash blocks are flushed
     * before returning to the caller.
     *
     * Android 10–15 Scoped Storage EACCES Recovery:
     * When a bound file in `/storage/emulated/0/Download/<name>.qvault.json` was originally downloaded
     * via Chrome, moved via the Files app, or created by a prior APK UID, `openFileDescriptor(uri, "wt")`
     * or `FileOutputStream` throws `FileNotFoundException: open failed: EACCES (Permission denied)`.
     * This method catches `EACCES` / `SecurityException` across `"wt"`, `"rwt"`, `"w"`, and `openOutputStream`,
     * and seamlessly migrates the write to an app-owned document in `MediaStore.Downloads` (`Download/QVaultSnapshots/`)
     * or `Download/QVaultSnapshots/<name>` (updating `KEY_BOUND_URI` in SharedPreferences) so saving never fails.
     */
    suspend fun writeDocumentAtomicUtf8(
        uri: Uri,
        utf8Payload: String
    ): AtomicWriteResult = withContext(Dispatchers.IO) {
        singleFlightWriteMutex.withLock {
            val payloadBytes = utf8Payload.toByteArray(StandardCharsets.UTF_8)
            try {
                require(payloadBytes.isNotEmpty()) {
                    "Refusing to overwrite SAF vault file with an empty payload."
                }

                val desiredName = (resolveDisplayName(uri)
                    ?: prefs.getString(KEY_BOUND_FILENAME, "Re_Vault_Active.qvault.json")
                    ?: "Re_Vault_Active.qvault.json")
                    .substringAfterLast('/')
                    .substringAfterLast('\\')
                    .ifBlank { "Re_Vault_Active.qvault.json" }

                var effectiveUri = uri
                var wroteDirectly = false
                var lastDirectError: Throwable? = null

                // 1. Try ParcelFileDescriptor modes ("wt" -> "rwt" -> "w") catching EACCES / FileNotFoundException
                for (mode in listOf("wt", "rwt", "w")) {
                    if (wroteDirectly) break
                    try {
                        val pfd = appContext.contentResolver.openFileDescriptor(effectiveUri, mode)
                        if (pfd != null) {
                            pfd.use { descriptor ->
                                FileOutputStream(descriptor.fileDescriptor).use { fos ->
                                    try {
                                        fos.channel.truncate(0)
                                    } catch (_: Exception) {
                                        // Virtual providers that already truncated via "wt" may not support channel.truncate
                                    }
                                    fos.write(payloadBytes)
                                    fos.flush()
                                    try {
                                        descriptor.fileDescriptor.sync()
                                    } catch (_: Exception) {
                                        // FUSE/SAF virtual descriptors that auto-sync on close
                                    }
                                }
                            }
                            wroteDirectly = true
                        }
                    } catch (err: Throwable) {
                        lastDirectError = err
                    }
                }

                // 2. Try ContentResolver.openOutputStream fallback ("wt" -> "w") if ParcelFileDescriptor threw EACCES
                if (!wroteDirectly) {
                    for (streamMode in listOf("wt", "w")) {
                        if (wroteDirectly) break
                        try {
                            val out = appContext.contentResolver.openOutputStream(effectiveUri, streamMode)
                            if (out != null) {
                                out.use { stream ->
                                    if (stream is FileOutputStream) {
                                        try {
                                            stream.channel.truncate(0)
                                        } catch (_: Exception) {
                                        }
                                    }
                                    stream.write(payloadBytes)
                                    stream.flush()
                                }
                                wroteDirectly = true
                            }
                        } catch (err: Throwable) {
                            lastDirectError = err
                        }
                    }
                }

                // 3. Scoped Storage EACCES Fallback: If the target file in /storage/emulated/0/Download/ is owned
                //    by another UID (EACCES: Permission denied), write to an app-owned MediaStore.Downloads or
                //    Download/QVaultSnapshots/<desiredName> file and update the persisted bound URI.
                if (!wroteDirectly) {
                    val fallbackResult = writeAppOwnedDownloadsFallback(desiredName, payloadBytes, lastDirectError)
                    effectiveUri = fallbackResult.first
                    val resolvedFallbackName = fallbackResult.second
                    prefs.edit()
                        .putString(KEY_BOUND_URI, effectiveUri.toString())
                        .putString(KEY_BOUND_FILENAME, resolvedFallbackName)
                        .apply()
                    return@withLock AtomicWriteResult(
                        uri = effectiveUri,
                        displayName = resolvedFallbackName,
                        bytesWritten = payloadBytes.size,
                        syncedTimestampMs = System.currentTimeMillis()
                    )
                }

                val name = resolveDisplayName(effectiveUri)
                    ?: desiredName

                AtomicWriteResult(
                    uri = effectiveUri,
                    displayName = name,
                    bytesWritten = payloadBytes.size,
                    syncedTimestampMs = System.currentTimeMillis()
                )
            } finally {
                scrubEphemeralPlaintextBytes(payloadBytes)
            }
        }
    }

    /**
     * Creates or overwrites an app-owned `.qvault.json` document when the original `/storage/emulated/0/Download/...`
     * file is locked by Android Scoped Storage (`EACCES (Permission denied)` from a foreign UID).
     */
    private fun writeAppOwnedDownloadsFallback(
        desiredName: String,
        payloadBytes: ByteArray,
        cause: Throwable?
    ): Pair<Uri, String> {
        val cleanName = if (desiredName.endsWith(".qvault.json", ignoreCase = true) || desiredName.endsWith(".json", ignoreCase = true)) {
            desiredName
        } else {
            "$desiredName.qvault.json"
        }
        val stem = cleanName.removeSuffix(".qvault.json").removeSuffix(".json")

        // Tier A: Android 10+ (API 29+) MediaStore.Downloads app-owned entry inside Download/QVaultSnapshots
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.Q) {
            try {
                val resolver = appContext.contentResolver
                val collection = android.provider.MediaStore.Downloads.getContentUri(android.provider.MediaStore.VOLUME_EXTERNAL_PRIMARY)
                val values = android.content.ContentValues().apply {
                    put(android.provider.MediaStore.Downloads.DISPLAY_NAME, cleanName)
                    put(android.provider.MediaStore.Downloads.MIME_TYPE, "application/json")
                    put(
                        android.provider.MediaStore.Downloads.RELATIVE_PATH,
                        "${android.os.Environment.DIRECTORY_DOWNLOADS}/QVaultSnapshots"
                    )
                }
                val insertedUri = resolver.insert(collection, values)
                if (insertedUri != null) {
                    resolver.openOutputStream(insertedUri, "wt")?.use { out ->
                        out.write(payloadBytes)
                        out.flush()
                    }
                    return Pair(insertedUri, cleanName)
                }
            } catch (_: Throwable) {
                // Fall through to direct File fallback
            }
        }

        // Tier B: Direct app-owned file in /storage/emulated/0/Download/QVaultSnapshots/ or collision-free name
        val downloadsDir = android.os.Environment.getExternalStoragePublicDirectory(android.os.Environment.DIRECTORY_DOWNLOADS)
        val snapshotsDir = java.io.File(downloadsDir, "QVaultSnapshots").apply { mkdirs() }
        val fileCandidates = listOf(
            java.io.File(snapshotsDir, cleanName),
            java.io.File(snapshotsDir, "${stem}_Synced.qvault.json"),
            java.io.File(downloadsDir, "${stem}_Synced_${System.currentTimeMillis()}.qvault.json"),
            java.io.File(
                appContext.getExternalFilesDir(android.os.Environment.DIRECTORY_DOCUMENTS) ?: appContext.filesDir,
                cleanName
            )
        )

        for (candidate in fileCandidates) {
            try {
                candidate.parentFile?.mkdirs()
                FileOutputStream(candidate, false).use { fos ->
                    fos.write(payloadBytes)
                    fos.flush()
                    try {
                        fos.fd.sync()
                    } catch (_: Exception) {
                    }
                }
                return Pair(Uri.fromFile(candidate), candidate.name)
            } catch (_: Throwable) {
                // Try next candidate
            }
        }

        throw IllegalStateException(
            "Unable to write bound vault file or Scoped Storage fallback: ${cause?.message ?: "EACCES"}",
            cause
        )
    }

    /**
     * Hardened Plain-Text Export Writer (CSV / PDF / Plain-Text .JSON):
     * Enforces an active unlocked Master Password session (`VAULT_SEALED_EXPORT_DENIED` when locked/sealed,
     * `MASTER_PASSWORD_REQUIRED` on 4-digit Quick PINs), writes via an isolated `ByteArray`, and overwrites
     * the buffer with zeros inside `finally` (`scrubEphemeralPlaintextBytes`).
     */
    suspend fun writePlaintextExportScopedDocumentAtomicUtf8(
        uri: Uri,
        utf8Payload: String,
        isVaultLocked: Boolean,
        activeMasterPassword: String
    ): AtomicWriteResult = withContext(Dispatchers.IO) {
        if (isVaultLocked) {
            throw SecurityException("VAULT_SEALED_EXPORT_DENIED: Plain-text exports are blocked while the vault is locked or sealed.")
        }
        val cleanPwd = activeMasterPassword.trim()
        if (cleanPwd.length < 8 || Regex("^\\d{4}$").matches(cleanPwd)) {
            throw SecurityException("MASTER_PASSWORD_REQUIRED: Full Vault Master Password is required for plain-text exports (Quick PINs cannot authorize exports).")
        }
        writeDocumentAtomicUtf8(uri, utf8Payload)
    }
}

