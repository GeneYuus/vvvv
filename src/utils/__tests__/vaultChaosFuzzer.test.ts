import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import type { ApothecaryState, CartStrainEntry, Product } from '../../types.ts';
import {
  addProduct,
  updateProduct,
  archiveProduct,
  restoreArchivedProduct,
  logDosage,
  updateDosage,
  deleteDosage,
  logTransaction,
  convertQuantityBetweenUnits,
  bulkReassignProductTaxonomy,
  computeTaxonomyMergeSplitDiffPreview,
  appendMutationToAuditChain,
  parseStateFromJson,
  exportStateToJson,
  mergePlainTextVaultBatches,
  computeProductPricingMath,
  computeProductAllocationSplit,
  isIncludedInCurrentBatchCostBasis,
  enforcePriorBatchArchiveIsolationGuard,
  computeProductStrainRollupStock,
  generateFullVaultPlainTextLlmLedger,
  parsePlainTextVaultLlmLedger,
} from '../apothecaryStore.ts';
import { computeReconciledMarginsCashflow } from '../../components/MarginsView.tsx';
import {
  computeAuditChainDigest,
  buildSyntheticRfc3161TimestampTokenBase64,
  verifyRfc3161TimestampToken,
  verifyCryptographicAuditChain,
  encryptVaultState,
  decryptVaultEnvelope,
  zeroizeVaultBytes,
  initializeNonExtractableSessionKey,
  getActiveSessionCryptoKey,
  getSessionKeyCustodyAuditState,
  zeroizeSessionKeyCustody,
  isQuantumEncryptedEnvelope,
  clearAntiRollbackAnchorsForTesting,
  verifyEnvelopeAgainstAntiRollbackAnchor,
  VaultRollbackDetectedError,
} from '../quantumCrypto.ts';
import { isAndroidScopedStoragePermissionError } from '../fileSync.ts';
import {
  registerEphemeralStagingBufferScrubber,
  runAllEphemeralStagingBufferScrubbers,
  emergencyCloseDatabaseAndRevokeBiometrics,
  sealRamOnWindowClose,
  getRamZeroizationAuditState,
} from '../biometricQuickUnlock.ts';
import {
  registerEphemeralDraftSource,
  sealActiveModalDraftBeforeLock,
  consumeSealedModalDraftAfterUnlock,
  wipeSealedModalDraftCapsule,
  hasSealedModalDraftCapsule,
} from '../ephemeralModalDraftVault.ts';
import {
  scrubEphemeralPlaintextExportBuffer,
  registerEphemeralBlobUrl,
  revokeAllEphemeralBlobUrls,
} from '../platform.ts';
import {
  createEmptyNavigationMemory,
  openProductOnTab,
  recordSurfaceScrollOffset,
  scrubNavigationMemoryOnLock,
} from '../navigationMemory.ts';

// ---------------------------------------------------------------------------
// Deterministic Seeded PRNG (Mulberry32) + Replay Seed Support
// ---------------------------------------------------------------------------

function createSeededPrng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface ChaosSeedProfile {
  name: string;
  seed: number;
  steps: number;
  weights: {
    addProduct: number;
    updateProduct: number;
    logDosage: number;
    updateDosage: number;
    deleteDosage: number;
    logSale: number;
    bulkTaxonomy: number;
    archiveRestore: number;
    batchMerge: number;
    eaccesAndLock: number;
  };
}

const DEFAULT_SEED_PROFILES: ChaosSeedProfile[] = [
  {
    name: 'Seed 1 — Cross-Unit Dosage & Batch-Switch Stress',
    seed: 0x5eedcafe,
    steps: 220,
    weights: {
      addProduct: 0.06,
      updateProduct: 0.06,
      logDosage: 0.28,
      updateDosage: 0.24,
      deleteDosage: 0.12,
      logSale: 0.10,
      bulkTaxonomy: 0.05,
      archiveRestore: 0.03,
      batchMerge: 0.02,
      eaccesAndLock: 0.04,
    },
  },
  {
    name: 'Seed 2 — V6 Batch Merger, Archive Restore & Margin Guardrail Stress',
    seed: 0x74b1a7c4,
    steps: 220,
    weights: {
      addProduct: 0.07,
      updateProduct: 0.10,
      logDosage: 0.15,
      updateDosage: 0.12,
      deleteDosage: 0.07,
      logSale: 0.20,
      bulkTaxonomy: 0.06,
      archiveRestore: 0.10,
      batchMerge: 0.07,
      eaccesAndLock: 0.06,
    },
  },
  {
    name: 'Seed 3 — High-Churn Lock, Timeout, EACCES & Emergency Seal Stress',
    seed: 0xc0de74f0,
    steps: 220,
    weights: {
      addProduct: 0.06,
      updateProduct: 0.08,
      logDosage: 0.16,
      updateDosage: 0.14,
      deleteDosage: 0.08,
      logSale: 0.14,
      bulkTaxonomy: 0.05,
      archiveRestore: 0.06,
      batchMerge: 0.05,
      eaccesAndLock: 0.18,
    },
  },
];

function resolveActiveSeedProfiles(): ChaosSeedProfile[] {
  const overrideRaw = process.env.QVAULT_CHAOS_SEED?.trim();
  if (!overrideRaw) return DEFAULT_SEED_PROFILES;
  const parsed = overrideRaw.startsWith('0x')
    ? Number.parseInt(overrideRaw, 16)
    : Number.parseInt(overrideRaw, 10);
  if (!Number.isFinite(parsed)) {
    throw new Error(`Invalid QVAULT_CHAOS_SEED value: "${overrideRaw}"`);
  }
  return [
    {
      ...DEFAULT_SEED_PROFILES[0],
      name: `Replay Seed (${overrideRaw})`,
      seed: parsed >>> 0,
      steps: 540,
    },
  ];
}

// ---------------------------------------------------------------------------
// Bit-Flip Tamper Helper (Base64 / Base64Url / Hex / UTF-8)
// ---------------------------------------------------------------------------

function flipOneBitInBase64(b64: string, byteOffset = 0): string {
  const buf = Buffer.from(b64, 'base64');
  assert.ok(buf.length > 0, 'Cannot flip bit in empty base64 buffer');
  const idx = Math.min(buf.length - 1, Math.max(0, byteOffset));
  buf[idx] = buf[idx] ^ 0x01;
  return buf.toString('base64');
}

function createInitialVaultState(): ApothecaryState {
  return {
    version: 6,
    categories: [
      { id: 'cat-flower', name: 'Flower', icon: '🌿', color: '#10b981' },
      { id: 'cat-cure', name: 'Cold Cure', icon: '🧪', color: '#22d3ee' },
      { id: 'cat-cart', name: 'Cartridge', icon: '🔋', color: '#a9f2d5' },
    ],
    products: [],
    logs: [],
    customers: [
      {
        id: 'cust-alpha',
        name: 'Alpha Member',
        tier: 'Standard',
        notes: 'Fuzz customer 1',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
      {
        id: 'cust-vip',
        name: 'Emerald VIP',
        tier: 'VIP',
        notes: 'Fuzz customer 2',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ],
    transactions: [],
    savedBrands: ['710 Labs', 'ColdFire', 'Raw Garden', 'Connected', 'Alien Labs'],
    savedCartTypes: ['Live Rosin', 'Cured Resin'],
    savedStrains: [
      'Blue Dream',
      'Zkittlez',
      'Papaya',
      'Gelato 41',
      'Garlic Cocktail',
      'Biscotti',
    ],
    deletedTaxonomyTags: {
      brands: ['Retired Brand Z'],
      cartTypes: [],
      strains: [],
    },
    auditChain: [],
    auditChainValid: true,
  };
}

// ---------------------------------------------------------------------------
// Per-Step Mathematical & Structural Invariant Oracle
// ---------------------------------------------------------------------------

const MASS_CONSERVATION_EPSILON = 1e-4;

function computeActiveBatchMarginSnapshot(state: ApothecaryState): {
  activeBatchPaidTotal: number;
  sellableBatchPaidTotal: number;
  personalBatchPaidTotal: number;
  sellableStockCostTotal: number;
  personalStockCostTotal: number;
  totalRetailValuation: number;
  priorArchivedExcludedPaidTotal: number;
  compReserveCount: number;
  unpricedActiveCount: number;
  reconciledPersonalOff: ReturnType<typeof computeReconciledMarginsCashflow>;
  reconciledPersonalOn: ReturnType<typeof computeReconciledMarginsCashflow>;
} {
  let activeBatchPaidTotal = 0;
  let sellableBatchPaidTotal = 0;
  let personalBatchPaidTotal = 0;
  let sellableStockCostTotal = 0;
  let personalStockCostTotal = 0;
  let totalRetailValuation = 0;
  let priorArchivedExcludedPaidTotal = 0;
  let unpricedActiveCount = 0;

  for (const prod of state.products) {
    const math = computeProductPricingMath(prod);
    const split = computeProductAllocationSplit(prod);

    // Proportional personal vs. reserved/sellable fraction conservation
    assert.ok(
      Math.abs(split.personalFraction + split.sellableFraction - 1) < 1e-6,
      `Allocation fractions on "${prod.id}" must sum to 1, got personal=${split.personalFraction}, sellable=${split.sellableFraction}`
    );

    if (isIncludedInCurrentBatchCostBasis(prod)) {
      const sellPaid = math.totalPurchasePaid * split.sellableFraction;
      const persPaid = math.totalPurchasePaid * split.personalFraction;
      const sellCost = math.currentStockCostBasis * split.sellableFraction;
      const persCost = math.currentStockCostBasis * split.personalFraction;
      const sellRetail = math.currentStockRetail * split.sellableFraction;

      assert.ok(
        Math.abs(sellPaid + persPaid - math.totalPurchasePaid) < 1e-4,
        `Proportional batch paid sum mismatch on "${prod.id}"`
      );
      assert.ok(
        Math.abs(sellCost + persCost - math.currentStockCostBasis) < 1e-4,
        `Proportional stock cost sum mismatch on "${prod.id}"`
      );

      activeBatchPaidTotal += math.totalPurchasePaid;
      sellableBatchPaidTotal += sellPaid;
      personalBatchPaidTotal += persPaid;
      sellableStockCostTotal += sellCost;
      personalStockCostTotal += persCost;
      totalRetailValuation += sellRetail;

      if (!prod.isArchived && math.isUnpriced) {
        unpricedActiveCount++;
        // Active $0.00 stock MUST floor retail at cost basis (0% markup, 0 unrealized loss — never -100%)
        assert.equal(
          math.markupPct,
          0,
          `Unpriced active lot "${prod.id}" must report 0% markup, got ${math.markupPct}`
        );
        assert.equal(
          math.currentStockProfit,
          0,
          `Unpriced active lot "${prod.id}" must floor unrealized profit at 0, got ${math.currentStockProfit}`
        );
        assert.ok(
          Math.abs(math.currentStockRetail - math.currentStockCostBasis) < 1e-2,
          `Unpriced active lot "${prod.id}" must value retail at cost basis`
        );
      }
    } else if (prod.isArchived) {
      priorArchivedExcludedPaidTotal += math.totalPurchasePaid;
    }
  }

  let collectedCash = 0;
  let remainingBalanceDue = 0;
  let partialFeesTotal = 0;
  let soldCostBasisTotal = 0;
  let totalOrderValueWithFees = 0;
  let compReserveCostBasisTotal = 0;
  let compReserveCount = 0;
  let paidSoldCostBasisTotal = 0;
  let paidOrderValueWithFees = 0;

  for (const tx of state.transactions) {
    const txProd = state.products.find((p) => p.id === tx.productId);
    const txUnitCost =
      tx.unitCostBasis !== undefined
        ? Number(tx.unitCostBasis)
        : txProd
        ? computeProductPricingMath(txProd).unitCost1g
        : 0;
    const deductedQty =
      tx.stockDeductedInProductUnit ??
      (txProd
        ? convertQuantityBetweenUnits(
            tx.amount,
            tx.unit || txProd.unit,
            txProd.unit,
            txProd.cartFillGrams
          ).convertedAmount
        : tx.amount);
    const txCostBasis = Math.max(0, deductedQty * txUnitCost);
    const orderTotal = Math.max(0, Number(tx.totalPrice) || 0);
    const paidCash = Math.max(0, Number(tx.amountPaid) || 0);
    const remBal = Math.max(0, Number(tx.remainingBalance) || 0);
    const feeAmt = Math.max(0, Number(tx.partialPaymentFeeAmount) || 0);

    collectedCash += paidCash;
    remainingBalanceDue += remBal;
    partialFeesTotal += feeAmt;
    soldCostBasisTotal += txCostBasis;
    totalOrderValueWithFees += orderTotal + feeAmt;

    if (tx.isCompReserve === true) {
      compReserveCount++;
      compReserveCostBasisTotal += txCostBasis;
    } else {
      paidSoldCostBasisTotal += txCostBasis;
      paidOrderValueWithFees += orderTotal + feeAmt;
    }
  }

  const baseCashflowInput = {
    sellableBatchPaid: sellableBatchPaidTotal,
    personalBatchPaid: personalBatchPaidTotal,
    sellableStockCost: sellableStockCostTotal,
    personalStockCost: personalStockCostTotal,
    totalRetailValuation,
    collectedCash,
    remainingBalanceDue,
    partialFeesTotal,
    soldCostBasisTotal,
    totalOrderValueWithFees,
    compReserveCostBasisTotal,
    compReserveCount,
    paidSoldCostBasisTotal,
    paidOrderValueWithFees,
  };

  const reconciledPersonalOff = computeReconciledMarginsCashflow({
    ...baseCashflowInput,
    includePersonalInCostBasis: false,
  });
  const reconciledPersonalOn = computeReconciledMarginsCashflow({
    ...baseCashflowInput,
    includePersonalInCostBasis: true,
  });

  // Personal toggle MUST add exact personalBatchPaid / personalStockCost without altering sellable margin %
  assert.ok(
    Math.abs(
      reconciledPersonalOn.paidTotal -
        (reconciledPersonalOff.paidTotal + reconciledPersonalOn.personalBatchPaid)
    ) <= 0.02,
    `Reconciled paidTotal personal-toggle drift: on=${reconciledPersonalOn.paidTotal}, off=${reconciledPersonalOff.paidTotal}, personal=${reconciledPersonalOn.personalBatchPaid}`
  );
  assert.equal(
    reconciledPersonalOn.overallMarginPercent,
    reconciledPersonalOff.overallMarginPercent,
    'Personal Use cost-basis toggle must never distort sellable overallMarginPercent'
  );
  assert.equal(
    reconciledPersonalOn.compReserveCount,
    compReserveCount,
    'Comp Reserve count mismatch in reconciled cashflow'
  );

  return {
    activeBatchPaidTotal,
    sellableBatchPaidTotal,
    personalBatchPaidTotal,
    sellableStockCostTotal,
    personalStockCostTotal,
    totalRetailValuation,
    priorArchivedExcludedPaidTotal,
    compReserveCount,
    unpricedActiveCount,
    reconciledPersonalOff,
    reconciledPersonalOn,
  };
}

function assertStepInvariants(
  state: ApothecaryState,
  baselineStockByProductId: Map<string, number>,
  stepLabel: string
): void {
  for (const product of state.products) {
    // 1. Zero negative phantom stock & finite quantities
    assert.ok(
      Number.isFinite(Number(product.stock)) && Number(product.stock) >= 0,
      `[${stepLabel}] Negative or NaN stock on ${product.id}: ${product.stock}`
    );

    // 2. Zero leaked retired V1-V5 creationOptions on active/persisted products
    assert.equal(
      'creationOptions' in product && product.creationOptions !== undefined,
      false,
      `[${stepLabel}] Retired creationOptions leaked onto product ${product.id}`
    );

    // 3. Zero orphaned / negative strain counts & strain-rollup parity (< 1e-4)
    if (Array.isArray(product.cartStrains) && product.cartStrains.length > 0) {
      for (const strain of product.cartStrains) {
        const cnt = Number(strain.count ?? 0);
        assert.ok(
          Number.isFinite(cnt) && cnt >= 0,
          `[${stepLabel}] Negative/NaN strain count on ${product.id}/${strain.id}: ${strain.count}`
        );
      }
      const rollup = computeProductStrainRollupStock(
        product.cartStrains,
        product.unit || 'g',
        product.cartFillGrams
      );
      const strainDrift = Math.abs(rollup.totalInParentUnit - Number(product.stock));
      assert.ok(
        strainDrift < MASS_CONSERVATION_EPSILON,
        `[${stepLabel}] Orphaned strain rollup drift on ${product.id}: stock=${product.stock}, rollup=${rollup.totalInParentUnit}, drift=${strainDrift}`
      );
    }

    // 4. Conservation of mass (< 1e-4 drift):
    //    baselineInitialStock - soldInBatchUnits - loggedDeductionsInBatchUnits === currentStock
    const baseline = baselineStockByProductId.get(product.id);
    if (baseline !== undefined) {
      const loggedDeductionsInBatchUnits = state.logs
        .filter(
          (l) => l.productId === product.id && l.deductedFromStock && l.amount > 0
        )
        .reduce((sum, l) => {
          const deducted =
            l.stockDeductedInProductUnit ??
            convertQuantityBetweenUnits(
              l.amount,
              l.unit || product.unit,
              product.unit,
              product.cartFillGrams
            ).convertedAmount;
          return sum + deducted;
        }, 0);

      const soldInBatchUnits = state.transactions
        .filter(
          (tx) =>
            tx.productId === product.id &&
            tx.deductedFromStock !== false &&
            tx.amount > 0
        )
        .reduce((sum, tx) => {
          const deducted =
            tx.stockDeductedInProductUnit ??
            convertQuantityBetweenUnits(
              tx.amount,
              tx.unit || product.unit,
              product.unit,
              product.cartFillGrams
            ).convertedAmount;
          return sum + deducted;
        }, 0);

      const expectedStock = Math.max(
        0,
        baseline - soldInBatchUnits - loggedDeductionsInBatchUnits
      );
      const drift = Math.abs(Number(product.stock) - expectedStock);
      assert.ok(
        drift < MASS_CONSERVATION_EPSILON,
        `[${stepLabel}] Conservation of mass violated on ${product.id} (${product.unit}): actual=${product.stock}, expected=${expectedStock}, baseline=${baseline}, sold=${soldInBatchUnits}, logged=${loggedDeductionsInBatchUnits}, drift=${drift}`
      );
    }

    // 5. Prior-batch archived products must be fail-closed isolated from active batch cost basis
    if (product.isArchived && product.archiveScope !== 'current_batch') {
      assert.equal(
        isIncludedInCurrentBatchCostBasis(product),
        false,
        `[${stepLabel}] Prior/untagged archived product ${product.id} leaked into current batch cost basis`
      );
    }
  }

  // 6. Zero leaked root savedCreationOptions
  assert.equal(
    'savedCreationOptions' in state && state.savedCreationOptions !== undefined,
    false,
    `[${stepLabel}] Retired savedCreationOptions leaked onto root state`
  );

  // 7. $0.00 sales must always be tagged as Comp Reserves
  for (const tx of state.transactions) {
    if (Number(tx.totalPrice) <= 0) {
      assert.equal(
        tx.isCompReserve,
        true,
        `[${stepLabel}] $0.00 transaction ${tx.id} was not auto-tagged as Comp Reserve`
      );
    }
  }

  // 8. Margin & prior-batch cost-basis isolation sanity check
  computeActiveBatchMarginSnapshot(state);
}

// ---------------------------------------------------------------------------
// CNSA 2.0 Periodic Checkpoint Verifier (Round-Trip + 1-Bit Tamper Attacks)
// ---------------------------------------------------------------------------

async function verifyCnsa2CheckpointAndTamperRejection(
  state: ApothecaryState,
  password: string,
  checkpointLabel: string,
  vaultIdHash: string,
  baseMonotonicRevision: number
): Promise<{ nextRevision: number; antiRollbackChecksRun: number }> {
  // 1. Encrypt -> Sign -> Serialize (Envelope v4 Frontier) WITH active monotonic anti-rollback anchoring
  const envelope = await encryptVaultState(state, {
    password,
    kdfLevel: 'standard',
    argon2ParamsOverride: { memoryKiB: 32768, timeCost: 3, parallelism: 2 },
    vaultIdHash,
    monotonicRevision: baseMonotonicRevision,
  });
  assert.equal(envelope.version, 4, `[${checkpointLabel}] Expected CNSA 2.0 Frontier v4 envelope`);
  assert.equal(envelope.signatureAlgorithm, 'ML-DSA-87');
  assert.equal(envelope.kemAlgorithm, 'ECDH-P384+ML-KEM-1024');
  assert.equal(envelope.aeadAlgorithm, 'AES-256-GCM-CTX');
  assert.equal(envelope.kdfAlgorithm, 'Argon2id+HKDF-SHA-512');
  assert.equal(envelope.vaultIdHash, vaultIdHash);
  assert.equal(envelope.monotonicRevision, baseMonotonicRevision);
  assert.ok(
    envelope.cipherSuite.includes('AES-256-GCM'),
    `[${checkpointLabel}] Expected AES-256-GCM in cipherSuite`
  );
  assert.equal(envelope.hashAlgorithm, 'SHA-512');
  assert.ok(envelope.signerPublicKey && envelope.envelopeSignature && envelope.ctxKeyCommitment);
  assert.ok(envelope.keySlots.length > 0);

  // Verify exact FIPS 203/204 + NIST P-384 + CTX binary sizes
  assert.equal(Buffer.from(envelope.keySlots[0].pqKemCiphertext, 'base64').length, 1568);
  assert.equal(Buffer.from(envelope.keySlots[0].ecdhPublicKey!, 'base64').length, 97);
  assert.equal(Buffer.from(envelope.keySlots[0].ecdhEphemeralPublicKey!, 'base64').length, 97);
  assert.equal(Buffer.from(envelope.ctxKeyCommitment, 'base64').length, 64);
  assert.equal(Buffer.from(envelope.signerPublicKey, 'base64').length, 2592);
  assert.equal(Buffer.from(envelope.envelopeSignature, 'base64').length, 4627);

  const serializedJson = JSON.stringify(envelope);
  const parsedObj = JSON.parse(serializedJson);
  assert.ok(
    isQuantumEncryptedEnvelope(parsedObj),
    `[${checkpointLabel}] Serialized .qvault.json failed envelope check`
  );

  // 2. Verify -> Decrypt -> State Equivalence (with active anti-rollback verification enabled)
  const decrypted = await decryptVaultEnvelope(parsedObj, {
    password,
  });
  assert.equal(
    decrypted.state.products.length,
    state.products.length,
    `[${checkpointLabel}] Product count mismatch after CNSA 2.0 round-trip`
  );
  assert.equal(
    decrypted.state.logs.length,
    state.logs.length,
    `[${checkpointLabel}] Dosage log count mismatch after CNSA 2.0 round-trip`
  );
  assert.equal(
    decrypted.state.transactions.length,
    state.transactions.length,
    `[${checkpointLabel}] Transaction count mismatch after CNSA 2.0 round-trip`
  );

  for (let i = 0; i < state.products.length; i++) {
    const before = state.products[i];
    const after = decrypted.state.products[i];
    assert.equal(after.id, before.id);
    assert.ok(
      Math.abs(Number(after.stock) - Number(before.stock)) < MASS_CONSERVATION_EPSILON,
      `[${checkpointLabel}] Stock mismatch after decrypt for ${before.id}`
    );
    assert.equal(Boolean(after.isArchived), Boolean(before.isArchived));
    assert.equal(
      isIncludedInCurrentBatchCostBasis(after),
      isIncludedInCurrentBatchCostBasis(before)
    );
  }
  for (let i = 0; i < state.transactions.length; i++) {
    assert.equal(
      Boolean(decrypted.state.transactions[i].isCompReserve),
      Boolean(state.transactions[i].isCompReserve)
    );
  }

  // 3. Deterministic 1-Bit Tamper Rejection: Ciphertext
  const tamperedCiphertext = {
    ...parsedObj,
    ciphertext: flipOneBitInBase64(parsedObj.ciphertext, 12),
  };
  await assert.rejects(
    () => decryptVaultEnvelope(tamperedCiphertext, { password, skipAntiRollbackCheck: true }),
    /signature|tamper|authenticity|decrypt|failed|integrity|verify/i,
    `[${checkpointLabel}] 1-bit ciphertext mutation MUST be rejected`
  );

  // 4. Deterministic 1-Bit Tamper Rejection: AAD-bound Metadata (payloadIv & CTX)
  const tamperedAad = {
    ...parsedObj,
    payloadIv: flipOneBitInBase64(parsedObj.payloadIv, 3),
  };
  await assert.rejects(
    () => decryptVaultEnvelope(tamperedAad, { password, skipAntiRollbackCheck: true }),
    /signature|tamper|authenticity|decrypt|failed|integrity|verify/i,
    `[${checkpointLabel}] 1-bit AAD/payloadIv mutation MUST be rejected`
  );

  const tamperedCtx = {
    ...parsedObj,
    ctxKeyCommitment: flipOneBitInBase64(parsedObj.ctxKeyCommitment, 7),
  };
  await assert.rejects(
    () => decryptVaultEnvelope(tamperedCtx, { password, skipAntiRollbackCheck: true }),
    /ML-DSA-87|CTX|signature|tamper|verify/i,
    `[${checkpointLabel}] 1-bit CTX key-commitment mutation MUST be rejected`
  );

  // 5. Deterministic 1-Bit Tamper Rejection: ML-DSA-87 Signature (pre-KDF/pre-DEK rejection)
  const tamperedSig = {
    ...parsedObj,
    envelopeSignature: flipOneBitInBase64(parsedObj.envelopeSignature, 64),
  };
  await assert.rejects(
    () => decryptVaultEnvelope(tamperedSig, { password, skipAntiRollbackCheck: true }),
    /ML-DSA-87|signature|tamper|authenticity|integrity|verify/i,
    `[${checkpointLabel}] 1-bit ML-DSA-87 signature mutation MUST be rejected`
  );

  // 6. Whole-File Anti-Rollback Verification (Monotonic Revision Downgrade + Divergent Same-Revision Fork)
  const advancedRev = baseMonotonicRevision + 1;
  const advancedEnvelope = await encryptVaultState(state, {
    password,
    kdfLevel: 'standard',
    argon2ParamsOverride: { memoryKiB: 32768, timeCost: 3, parallelism: 2 },
    vaultIdHash,
    monotonicRevision: advancedRev,
  });
  const verifiedAdvanced = await decryptVaultEnvelope(advancedEnvelope, { password });
  assert.equal(verifiedAdvanced.state.products.length, state.products.length);

  // 6a. Stale-revision replay attack: re-submitting baseMonotonicRevision after advancedRev is anchored MUST throw VaultRollbackDetectedError
  await assert.rejects(
    () => decryptVaultEnvelope(parsedObj, { password }),
    (err: unknown) =>
      err instanceof VaultRollbackDetectedError &&
      err.reason === 'stale_revision' &&
      err.expectedRevision === advancedRev &&
      err.observedRevision === baseMonotonicRevision,
    `[${checkpointLabel}] Stale-revision whole-file rollback MUST be rejected`
  );

  // 6b. Divergent same-revision fork attack: fresh distinct envelope at same advancedRev without advancing counter MUST throw VaultRollbackDetectedError
  const forkedSameRevEnvelope = await encryptVaultState(state, {
    password,
    kdfLevel: 'standard',
    argon2ParamsOverride: { memoryKiB: 32768, timeCost: 3, parallelism: 2 },
    vaultIdHash,
    monotonicRevision: advancedRev,
    skipAntiRollbackRecord: true,
  });
  assert.throws(
    () => verifyEnvelopeAgainstAntiRollbackAnchor(forkedSameRevEnvelope),
    (err: unknown) =>
      err instanceof VaultRollbackDetectedError &&
      err.reason === 'divergent_same_revision',
    `[${checkpointLabel}] Divergent same-revision fork MUST be rejected`
  );

  // 6c. Fail-closed v4 anti-rollback validation: missing/invalid vaultIdHash or monotonicRevision < 1 MUST throw
  assert.throws(
    () =>
      verifyEnvelopeAgainstAntiRollbackAnchor({
        ...advancedEnvelope,
        monotonicRevision: 0,
      }),
    /missing valid 512-bit vaultIdHash or monotonicRevision/i,
    `[${checkpointLabel}] v4 envelope with monotonicRevision=0 MUST fail closed`
  );
  assert.throws(
    () =>
      verifyEnvelopeAgainstAntiRollbackAnchor({
        ...advancedEnvelope,
        vaultIdHash: 'short-invalid',
      }),
    /missing valid 512-bit vaultIdHash or monotonicRevision/i,
    `[${checkpointLabel}] v4 envelope with invalid vaultIdHash MUST fail closed`
  );

  return { nextRevision: advancedRev + 1, antiRollbackChecksRun: 4 };
}

// ---------------------------------------------------------------------------
// QVAULT_LLM_HANDOFF_LEDGER_V1 (.txt) Lossless Export -> Parse Verifier
// ---------------------------------------------------------------------------

function verifyPlainTextLedgerLosslessRoundTrip(
  state: ApothecaryState,
  seedLabel: string
): void {
  const txtLedger = generateFullVaultPlainTextLlmLedger(state, {
    exportedAtIso: '2026-07-01T12:00:00.000Z',
  });
  assert.ok(
    txtLedger.includes('schema_version: QVAULT_LLM_HANDOFF_LEDGER_V1'),
    `[${seedLabel}] Missing QVAULT_LLM_HANDOFF_LEDGER_V1 schema header`
  );
  assert.ok(
    /integrity_sha512:\s*[0-9a-f]{128}/i.test(txtLedger),
    `[${seedLabel}] Plain-text ledger must emit FIPS 180-4 SHA-512 body checksum`
  );
  const nonCommentLedgerLines = txtLedger
    .split('\n')
    .filter((line) => !line.trim().startsWith('#'))
    .join('\n');
  assert.equal(nonCommentLedgerLines.includes('creationOptions'), false);
  assert.equal(nonCommentLedgerLines.includes('savedCreationOptions'), false);

  // 1-char tamper inside the SHA-512 hashed canonicalBody MUST be rejected when enforceChecksum=true
  const bodyMarkerIdx = txtLedger.lastIndexOf('\n[INVENTORY_AND_LOT_REGISTER]\n');
  assert.ok(bodyMarkerIdx > 0);
  const tamperedTxt =
    txtLedger.slice(0, bodyMarkerIdx + 35) +
    (txtLedger[bodyMarkerIdx + 35] === 'X' ? 'Y' : 'X') +
    txtLedger.slice(bodyMarkerIdx + 36);
  const tamperedParse = parsePlainTextVaultLlmLedger(tamperedTxt, {
    enforceChecksum: true,
  });
  assert.equal(
    tamperedParse.success,
    false,
    `[${seedLabel}] 1-char body tamper in QVAULT_LLM_HANDOFF_LEDGER_V1 MUST fail checksum verification`
  );

  // Untampered parse MUST succeed with verified SHA-512 checksum and lossless equivalence
  const parsed = parsePlainTextVaultLlmLedger(txtLedger, {
    enforceChecksum: true,
  });
  assert.equal(
    parsed.success,
    true,
    `[${seedLabel}] Plain-text ledger parse failed: ${parsed.error}`
  );
  assert.equal(parsed.checksumVerified, true);
  assert.ok(parsed.state);
  const rtState = parsed.state!;
  const rtSerialized = exportStateToJson(rtState);
  assert.equal(rtSerialized.includes('creationOptions'), false);
  assert.equal(rtSerialized.includes('savedCreationOptions'), false);

  assert.equal(rtState.products.length, state.products.length);
  assert.equal(rtState.logs.length, state.logs.length);
  assert.equal(rtState.transactions.length, state.transactions.length);
  assert.ok(
    rtState.deletedTaxonomyTags?.brands?.includes('Retired Brand Z'),
    `[${seedLabel}] deletedTaxonomyTags lost during .txt handoff round-trip`
  );

  const rtProdById = new Map(rtState.products.map((p) => [p.id, p]));
  for (const before of state.products) {
    const after = rtProdById.get(before.id);
    assert.ok(after, `[${seedLabel}] Product ${before.id} missing after .txt round-trip`);
    assert.ok(
      Math.abs(Number(after!.stock) - Number(before.stock)) < MASS_CONSERVATION_EPSILON,
      `[${seedLabel}] Product ${before.id} stock drift after .txt round-trip`
    );
    assert.equal(Boolean(after!.isArchived), Boolean(before.isArchived));
    assert.equal(after!.notes ?? '', before.notes ?? '');
    assert.equal(
      isIncludedInCurrentBatchCostBasis(after!),
      isIncludedInCurrentBatchCostBasis(before)
    );
    assert.equal(
      after!.cartStrains?.length ?? 0,
      before.cartStrains?.length ?? 0,
      `[${seedLabel}] Strain count mismatch on ${before.id} after .txt round-trip`
    );
    if (before.cartStrains && after!.cartStrains) {
      for (let i = 0; i < before.cartStrains.length; i++) {
        const sb: CartStrainEntry = before.cartStrains[i];
        const sa: CartStrainEntry = after!.cartStrains[i];
        assert.equal(sa.name, sb.name);
        assert.ok(
          Math.abs(Number(sa.count ?? 0) - Number(sb.count ?? 0)) < MASS_CONSERVATION_EPSILON
        );
        assert.equal(sa.reservedFor ?? '', sb.reservedFor ?? '');
        assert.equal(sa.allocation ?? '', sb.allocation ?? '');
      }
    }
  }

  const rtTxById = new Map(rtState.transactions.map((t) => [t.id, t]));
  for (const tx of state.transactions) {
    const afterTx = rtTxById.get(tx.id);
    assert.ok(afterTx, `[${seedLabel}] Transaction ${tx.id} missing after .txt round-trip`);
    assert.equal(Boolean(afterTx!.isCompReserve), Boolean(tx.isCompReserve));
    assert.ok(Math.abs(Number(afterTx!.totalPrice) - Number(tx.totalPrice)) < 1e-2);
  }

  // Margin reconciliation equivalence before vs. after .txt ledger round-trip
  const beforeMargins = computeActiveBatchMarginSnapshot(state);
  const afterMargins = computeActiveBatchMarginSnapshot(rtState);
  assert.ok(
    Math.abs(beforeMargins.sellableBatchPaidTotal - afterMargins.sellableBatchPaidTotal) < 0.02
  );
  assert.ok(
    Math.abs(beforeMargins.personalBatchPaidTotal - afterMargins.personalBatchPaidTotal) < 0.02
  );
  assert.equal(
    beforeMargins.reconciledPersonalOff.overallMarginPercent,
    afterMargins.reconciledPersonalOff.overallMarginPercent
  );
  assert.equal(
    beforeMargins.reconciledPersonalOn.paidTotal,
    afterMargins.reconciledPersonalOn.paidTotal
  );
}

// ---------------------------------------------------------------------------
// RAM-Hygiene Lifecycle Scrub Verifier (Lock / Timeout / Error / Export)
// ---------------------------------------------------------------------------

async function verifyRamHygieneCycle(
  eventKind: 'lock' | 'timeout' | 'error' | 'emergency_seal' | 'export',
  stepLabel: string
): Promise<void> {
  // Allocate ephemeral staging bytes, export buffer, session key, draft capsule, blob URL, and nav memory
  const stagingBytes = new Uint8Array(256);
  stagingBytes.fill(0x5a);
  const exportBuf = new Uint8Array(512);
  exportBuf.fill(0x3c);

  const unregister = registerEphemeralStagingBufferScrubber(() => {
    zeroizeVaultBytes(stagingBytes);
  });

  const rawSessionMaterial = new Uint8Array(32).fill(0x7f);
  await initializeNonExtractableSessionKey(rawSessionMaterial);
  assert.ok(
    rawSessionMaterial.every((b) => b === 0),
    `[${stepLabel}] Raw session key input bytes must be zeroized immediately after import`
  );
  assert.ok(getActiveSessionCryptoKey() !== null);

  // Register & seal a sensitive modal draft capsule in RAM
  const unregisterDraft = registerEphemeralDraftSource('product-modal', () => ({
    name: 'Confidential Kush',
    purchasePrice: 950,
  }));
  const sealedOk = sealActiveModalDraftBeforeLock({
    password: 'ChaosLifecyclePassword#2026!',
    workspace: {
      activePage: 'products',
      activeView: 'detail',
      activeProductId: 'prod-secret-strain',
      modalKind: 'product-modal',
      workspaceScrollTop: 180,
      windowScrollTop: 0,
      modalScrollTop: 24,
    },
  });
  assert.equal(sealedOk, true);
  assert.equal(hasSealedModalDraftCapsule(), true);

  // Register ephemeral blob URL and volatile nav memory
  registerEphemeralBlobUrl('blob:https://qvault.local/ephemeral-export-check');
  let navMem = openProductOnTab(
    createEmptyNavigationMemory(),
    'stash',
    'prod-secret-strain'
  ).nextMemory;
  navMem = recordSurfaceScrollOffset(navMem, 'stash', 'detail', 'prod-secret-strain', {
    workspaceScrollTop: 320,
    windowScrollTop: 0,
  });

  try {
    if (eventKind === 'export') {
      scrubEphemeralPlaintextExportBuffer(exportBuf);
      assert.ok(
        exportBuf.every((b) => b === 0),
        `[${stepLabel}] Export buffer was not zeroized after export event`
      );
      runAllEphemeralStagingBufferScrubbers();
      assert.ok(
        stagingBytes.every((b) => b === 0),
        `[${stepLabel}] Staging buffer was not zeroized on export cleanup`
      );
      wipeSealedModalDraftCapsule();
      zeroizeSessionKeyCustody();
      revokeAllEphemeralBlobUrls();
      return;
    }

    if (eventKind === 'lock') {
      // Continuity-preserving lock can unlock with matching password then immediately zeroizes capsule
      const restored = await consumeSealedModalDraftAfterUnlock(
        'ChaosLifecyclePassword#2026!'
      );
      assert.ok(restored !== null, `[${stepLabel}] Valid continuity capsule failed to restore`);
      assert.equal(
        hasSealedModalDraftCapsule(),
        false,
        `[${stepLabel}] Continuity capsule must self-wipe immediately after single consumption`
      );
      runAllEphemeralStagingBufferScrubbers();
      scrubEphemeralPlaintextExportBuffer(exportBuf);
      zeroizeSessionKeyCustody();
      revokeAllEphemeralBlobUrls();
      navMem = scrubNavigationMemoryOnLock();
    } else if (eventKind === 'emergency_seal') {
      emergencyCloseDatabaseAndRevokeBiometrics();
      scrubEphemeralPlaintextExportBuffer(exportBuf);
      revokeAllEphemeralBlobUrls();
      navMem = scrubNavigationMemoryOnLock();
    } else {
      // Timeout or unhandled error -> full RAM seal
      sealRamOnWindowClose();
      scrubEphemeralPlaintextExportBuffer(exportBuf);
      revokeAllEphemeralBlobUrls();
      navMem = scrubNavigationMemoryOnLock();
    }

    assert.ok(
      stagingBytes.every((b) => b === 0),
      `[${stepLabel}] Staging bytes retained non-zero data after ${eventKind}`
    );
    assert.ok(
      exportBuf.every((b) => b === 0),
      `[${stepLabel}] Export bytes retained non-zero data after ${eventKind}`
    );
    assert.equal(
      hasSealedModalDraftCapsule(),
      false,
      `[${stepLabel}] Modal draft capsule survived ${eventKind}`
    );
    assert.equal(
      getActiveSessionCryptoKey(),
      null,
      `[${stepLabel}] Non-extractable session key handle survived ${eventKind}`
    );
    assert.equal(
      getSessionKeyCustodyAuditState().hasNonExtractableKey,
      false,
      `[${stepLabel}] Session key audit state still active after ${eventKind}`
    );
    assert.deepEqual(
      navMem.openProductByTab,
      {},
      `[${stepLabel}] Navigation memory retained open product IDs after ${eventKind}`
    );
    const ramAudit = getRamZeroizationAuditState();
    assert.equal(
      ramAudit.hasActiveSessionPassword,
      false,
      `[${stepLabel}] Active session persisted in RAM audit after ${eventKind}`
    );
    assert.equal(
      ramAudit.hasSealedModalDraftInRam,
      false,
      `[${stepLabel}] Sealed modal draft persisted in RAM audit after ${eventKind}`
    );
  } finally {
    unregister();
    unregisterDraft();
    wipeSealedModalDraftCapsule();
    zeroizeSessionKeyCustody();
    revokeAllEphemeralBlobUrls();
  }
}

// ---------------------------------------------------------------------------
// Recursive File Walker for Source + Kotlin + Compiled Bundle Zero-Leakage Scan
// ---------------------------------------------------------------------------

function walkFiles(dir: string, exts: string[]): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (
        entry.name === 'node_modules' ||
        entry.name === '__tests__' ||
        entry.name === 'build' ||
        entry.name === '.git'
      ) {
        continue;
      }
      results.push(...walkFiles(full, exts));
    } else if (entry.isFile()) {
      if (entry.name.endsWith('.test.ts') || entry.name.endsWith('.test.tsx')) {
        continue;
      }
      if (exts.some((ext) => entry.name.endsWith(ext))) {
        results.push(full);
      }
    }
  }
  return results;
}

// ---------------------------------------------------------------------------
// Binary Artifact Inspectors (Windows PE Embedded Gzip + Android APK ZIP)
// ---------------------------------------------------------------------------

function extractEmbeddedGzipHtmlFromWindowsExe(exeBuf: Buffer): string {
  const gzipMagic = Buffer.from([0x1f, 0x8b, 0x08]);
  let searchFrom = 0;
  while (searchFrom < exeBuf.length) {
    const pos = exeBuf.indexOf(gzipMagic, searchFrom);
    if (pos < 0) break;
    try {
      const inflated = zlib.gunzipSync(exeBuf.subarray(pos));
      const text = inflated.toString('utf8');
      if (text.includes('<!doctype html') || text.includes('<!DOCTYPE html')) {
        return text;
      }
    } catch {
      // Not the payload gzip stream; continue scanning
    }
    searchFrom = pos + 1;
  }
  throw new Error('Could not locate embedded gzip HTML payload inside RescriptingHouse_Vault.exe');
}

function readZipArchiveEntries(zipBuf: Buffer): Array<{ name: string; data: Buffer }> {
  // Locate End of Central Directory (PK\x05\x06)
  const eocdSig = 0x06054b50;
  let eocdOffset = -1;
  const minOffset = Math.max(0, zipBuf.length - 65557);
  for (let i = zipBuf.length - 22; i >= minOffset; i--) {
    if (zipBuf.readUInt32LE(i) === eocdSig) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    throw new Error('ZIP End of Central Directory signature not found');
  }
  const totalEntries = zipBuf.readUInt16LE(eocdOffset + 10);
  const cdOffset = zipBuf.readUInt32LE(eocdOffset + 16);
  const entries: Array<{ name: string; data: Buffer }> = [];
  let cursor = cdOffset;
  for (let idx = 0; idx < totalEntries; idx++) {
    if (zipBuf.readUInt32LE(cursor) !== 0x02014b50) {
      throw new Error(`Invalid ZIP central directory entry at offset ${cursor}`);
    }
    const compressionMethod = zipBuf.readUInt16LE(cursor + 10);
    const compressedSize = zipBuf.readUInt32LE(cursor + 20);
    const nameLen = zipBuf.readUInt16LE(cursor + 28);
    const extraLen = zipBuf.readUInt16LE(cursor + 30);
    const commentLen = zipBuf.readUInt16LE(cursor + 32);
    const localHeaderOffset = zipBuf.readUInt32LE(cursor + 42);
    const name = zipBuf.subarray(cursor + 46, cursor + 46 + nameLen).toString('utf8');
    cursor += 46 + nameLen + extraLen + commentLen;

    const localNameLen = zipBuf.readUInt16LE(localHeaderOffset + 26);
    const localExtraLen = zipBuf.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const rawSlice = zipBuf.subarray(dataStart, dataStart + compressedSize);
    let data: Buffer;
    if (compressionMethod === 0) {
      data = rawSlice;
    } else if (compressionMethod === 8) {
      data = zlib.inflateRawSync(rawSlice);
    } else {
      continue;
    }
    entries.push({ name, data });
  }
  return entries;
}

// ---------------------------------------------------------------------------
// Main Pass 84 (Spec Pass 80) Chaos, CNSA 2.0 & RAM-Hygiene Fuzzing Suite
// ---------------------------------------------------------------------------

describe('Pass 84 (Spec Pass 80): Deterministic Chaos, CNSA 2.0, Anti-Rollback, Ledger & RAM-Hygiene Fuzzing Suite (660+ Steps)', () => {
  const activeProfiles = resolveActiveSeedProfiles();
  let totalExecutedSteps = 0;
  let totalCryptoCheckpoints = 0;
  let totalAntiRollbackChecks = 0;
  let totalLedgerRoundTrips = 0;
  let totalRamHygieneCycles = 0;

  for (const profile of activeProfiles) {
    it(`${profile.name} (${profile.steps} steps, < 1e-4 mass drift, proportional margins, anti-rollback, .txt ledger & RAM hygiene)`, async () => {
      const rand = createSeededPrng(profile.seed);
      const units = ['g', 'oz', 'mg'] as const;
      const brands = ['710 Labs', 'ColdFire', 'Raw Garden', 'Connected', 'Alien Labs'];
      const categories = ['Flower', 'Cold Cure', 'Cartridge'];
      const strainPool = [
        'Blue Dream',
        'Zkittlez',
        'Papaya',
        'Gelato 41',
        'Garlic Cocktail',
        'Biscotti',
      ];

      // Shadow accounting baseline: initial stock for every tracked product in its native unit
      const baselineStockByProductId = new Map<string, number>();
      let state: ApothecaryState = createInitialVaultState();

      const recomputeShadowBaselineForProduct = (prod: Product) => {
        const loggedDeducted = state.logs
          .filter((l) => l.productId === prod.id && l.deductedFromStock && l.amount > 0)
          .reduce((sum, l) => {
            return (
              sum +
              (l.stockDeductedInProductUnit ??
                convertQuantityBetweenUnits(
                  l.amount,
                  l.unit || prod.unit,
                  prod.unit,
                  prod.cartFillGrams
                ).convertedAmount)
            );
          }, 0);
        const soldDeducted = state.transactions
          .filter(
            (tx) =>
              tx.productId === prod.id &&
              tx.deductedFromStock !== false &&
              tx.amount > 0
          )
          .reduce((sum, tx) => {
            return (
              sum +
              (tx.stockDeductedInProductUnit ??
                convertQuantityBetweenUnits(
                  tx.amount,
                  tx.unit || prod.unit,
                  prod.unit,
                  prod.cartFillGrams
                ).convertedAmount)
            );
          }, 0);
        baselineStockByProductId.set(
          prod.id,
          Number((Number(prod.stock) + loggedDeducted + soldDeducted).toFixed(6))
        );
      };

      const addRandomProduct = (stepIdx: number) => {
        const unit = units[Math.floor(rand() * units.length)];
        const initialStock =
          unit === 'oz'
            ? Number((4 + rand() * 8).toFixed(3))
            : unit === 'mg'
            ? Number((6000 + rand() * 10000).toFixed(1))
            : Number((56 + rand() * 112).toFixed(2));
        const category = categories[Math.floor(rand() * categories.length)];
        const brand = brands[Math.floor(rand() * brands.length)];
        const s1 = strainPool[Math.floor(rand() * strainPool.length)];
        const s2 =
          strainPool[(Math.floor(rand() * strainPool.length) + 1) % strainPool.length];
        const halfA = Number((initialStock * 0.5).toFixed(4));
        const halfB = Number((initialStock - halfA).toFixed(4));
        const totalPaid = Number((120 + rand() * 480).toFixed(2));
        // 20% of lots start as unpriced ($0.00) active open stock to fuzz Pass 77 Unpriced guardrail
        const sellPrice =
          rand() < 0.2 ? 0 : Number(((totalPaid / initialStock) * 1.45).toFixed(2));

        const reserveHolders = ['Alpha Member', 'Emerald VIP'] as const;
        const buildStrainAllocation = (
          rollVal: number
        ): Pick<CartStrainEntry, 'allocation' | 'reservedFor'> => {
          if (rollVal < 0.3) return { allocation: 'personal' };
          if (rollVal < 0.6) {
            return {
              reservedFor:
                reserveHolders[Math.floor(rand() * reserveHolders.length)],
            };
          }
          return { allocation: 'open' };
        };

        const res = addProduct(state, {
          name: `Batch ${profile.seed.toString(16)}-${stepIdx} ${brand}`,
          category,
          brand,
          strainOrigin: s1,
          stock: initialStock,
          batchInitialStock: initialStock,
          unit,
          totalPurchaseCost: totalPaid,
          sellingPrice: sellPrice,
          lowStockThreshold: 1,
          notes: `Seeded chaos batch #${stepIdx}`,
          cartStrains: [
            {
              id: `fuzz-s1-${profile.seed}-${stepIdx}`,
              name: s1,
              count: halfA,
              unit,
              ...buildStrainAllocation(rand()),
            },
            {
              id: `fuzz-s2-${profile.seed}-${stepIdx}`,
              name: s2,
              count: halfB,
              unit,
              ...buildStrainAllocation(rand()),
            },
          ],
        });
        state = res.state;
        baselineStockByProductId.set(res.product.id, Number(res.product.stock));
        state = appendMutationToAuditChain(
          state,
          'addProduct',
          `Added ${res.product.name}`,
          { id: res.product.id, initialStock: res.product.stock, unit }
        );
      };

      // Seed 6 initial active batches
      for (let i = 0; i < 6; i++) {
        addRandomProduct(i);
      }

      const activeProducts = () => state.products.filter((p) => !p.isArchived);
      const archivedProducts = () => state.products.filter((p) => Boolean(p.isArchived));

      let simulatedSafFailures = 0;
      let mergeCount = 0;
      let compReserveSales = 0;
      let restoreCount = 0;
      let batchSwitchEdits = 0;
      let crossUnitEdits = 0;
      let allocationMutations = 0;

      // Cumulative probability thresholds from seed profile weights
      const w = profile.weights;
      const tAdd = w.addProduct;
      const tUpdProd = tAdd + w.updateProduct;
      const tLogDose = tUpdProd + w.logDosage;
      const tUpdDose = tLogDose + w.updateDosage;
      const tDelDose = tUpdDose + w.deleteDosage;
      const tSale = tDelDose + w.logSale;
      const tTax = tSale + w.bulkTaxonomy;
      const tArch = tTax + w.archiveRestore;
      const tMerge = tArch + w.batchMerge;

      const checkpointMid = Math.floor(profile.steps / 2);
      const seedVaultIdHash = crypto
        .createHash('sha512')
        .update(`qvault-chaos-seed-${profile.seed.toString(16)}`)
        .digest('hex');
      let nextMonotonicRevision = 1;
      clearAntiRollbackAnchorsForTesting();

      try {
      for (let step = 6; step < profile.steps; step++) {
        const roll = rand();
        const actives = activeProducts();

        if (roll < tAdd && actives.length < 16) {
          addRandomProduct(step);
        } else if (roll < tUpdProd && actives.length > 0) {
          // updateProduct: toggle pricing ($0.00 unpriced <-> priced) AND per-strain open/personal/reservedFor allocations
          const target = actives[Math.floor(rand() * actives.length)];
          const makeUnpriced = rand() < 0.35;
          const nextSellPrice = makeUnpriced
            ? 0
            : Number((25 + rand() * 55).toFixed(2));
          const updatedStrains = Array.isArray(target.cartStrains)
            ? target.cartStrains.map((st, sIdx) => {
                if (sIdx !== step % target.cartStrains!.length) return st;
                allocationMutations++;
                const modeRoll = rand();
                const cleaned: CartStrainEntry = {
                  id: st.id,
                  name: st.name,
                  count: st.count,
                  unit: st.unit,
                  ...(st.lineage ? { lineage: st.lineage } : {}),
                  ...(st.cartFillGrams ? { cartFillGrams: st.cartFillGrams } : {}),
                  ...(st.notes ? { notes: st.notes } : {}),
                };
                if (modeRoll < 0.34) {
                  return { ...cleaned, allocation: 'personal' as const };
                }
                if (modeRoll < 0.67) {
                  return {
                    ...cleaned,
                    reservedFor: step % 2 === 0 ? 'Alpha Member' : 'Emerald VIP',
                  };
                }
                return { ...cleaned, allocation: 'open' as const };
              })
            : undefined;
          const updated = updateProduct(state, target.id, {
            sellingPrice: nextSellPrice,
            ...(updatedStrains ? { cartStrains: updatedStrains } : {}),
            notes: `Updated step ${step} | mode=${makeUnpriced ? 'unpriced' : 'priced'}; tag=A\nLine2`,
          });
          state = updated.state;
        } else if (roll < tLogDose && actives.length > 0) {
          // logDosage (including cross-unit oz <-> g <-> mg deductions)
          const targetProd = actives[Math.floor(rand() * actives.length)];
          const includeDose = rand() >= 0.15;
          const logUnit =
            rand() < 0.55 ? targetProd.unit : units[Math.floor(rand() * units.length)];
          const targetStrain =
            targetProd.cartStrains && targetProd.cartStrains.length > 0
              ? targetProd.cartStrains[
                  Math.floor(rand() * targetProd.cartStrains.length)
                ]
              : undefined;
          const availInProdUnit = targetStrain?.count ?? targetProd.stock;
          if (!includeDose || availInProdUnit > 0.1) {
            const desiredProdUnitAmt = includeDose
              ? Number((availInProdUnit * (0.01 + rand() * 0.04)).toFixed(4))
              : 0;
            const amountInLogUnit = includeDose
              ? parseFloat(
                  convertQuantityBetweenUnits(
                    desiredProdUnitAmt,
                    targetProd.unit,
                    logUnit,
                    targetProd.cartFillGrams
                  ).convertedAmount.toFixed(4)
                )
              : 0;
            if (!includeDose || amountInLogUnit > 0) {
              const logged = logDosage(state, {
                productId: targetProd.id,
                cartStrainId: targetStrain?.id,
                cartStrainName: targetStrain?.name,
                includeDose,
                amount: amountInLogUnit,
                unit: logUnit,
                deductFromStock: includeDose,
                rating: 1 + Math.floor(rand() * 5),
                notes: `Fuzz dose step ${step}`,
              });
              state = logged.state;
              state = appendMutationToAuditChain(
                state,
                'logDosage',
                `Logged ${logged.log.id}`,
                { id: logged.log.id, productId: logged.log.productId }
              );
            }
          }
        } else if (roll < tUpdDose && state.logs.length > 0 && actives.length > 0) {
          // updateDosage (cross-unit oz <-> g <-> mg edits + Batch A -> Batch B switches)
          const existingLog = state.logs[Math.floor(rand() * state.logs.length)];
          const oldProd = state.products.find((p) => p.id === existingLog.productId);
          if (oldProd && !oldProd.isArchived) {
            const switchBatch = rand() < 0.35 && actives.length > 1;
            const candidateTarget = switchBatch
              ? actives[Math.floor(rand() * actives.length)]
              : oldProd;
            if (candidateTarget.id !== oldProd.id) {
              batchSwitchEdits++;
            }
            const nextStrain =
              candidateTarget.cartStrains && candidateTarget.cartStrains.length > 0
                ? candidateTarget.cartStrains[
                    Math.floor(rand() * candidateTarget.cartStrains.length)
                  ]
                : undefined;
            const availOnTarget = nextStrain?.count ?? candidateTarget.stock;
            const nextIncludeDose = rand() >= 0.18 && availOnTarget > 0.1;
            const nextUnit =
              rand() < 0.45
                ? candidateTarget.unit
                : units[Math.floor(rand() * units.length)];
            if (nextUnit !== existingLog.unit) {
              crossUnitEdits++;
            }
            const desiredInTargetUnit = nextIncludeDose
              ? Number((availOnTarget * (0.01 + rand() * 0.03)).toFixed(4))
              : 0;
            const nextAmount = nextIncludeDose
              ? parseFloat(
                  convertQuantityBetweenUnits(
                    desiredInTargetUnit,
                    candidateTarget.unit,
                    nextUnit,
                    candidateTarget.cartFillGrams
                  ).convertedAmount.toFixed(4)
                )
              : 0;

            const updated = updateDosage(state, existingLog.id, {
              productId: candidateTarget.id,
              cartStrainId: nextStrain?.id,
              cartStrainName: nextStrain?.name,
              includeDose: nextIncludeDose && nextAmount > 0,
              amount: nextAmount,
              unit: nextUnit,
              deductFromStock: nextIncludeDose && nextAmount > 0,
            });
            state = updated.state;
            state = appendMutationToAuditChain(
              state,
              'updateDosage',
              `Edited ${existingLog.id}`,
              { id: existingLog.id, productId: candidateTarget.id }
            );
          }
        } else if (roll < tDelDose && state.logs.length > 0) {
          // deleteDosage (restoring deducted stock cleanly)
          const targetLog = state.logs[Math.floor(rand() * state.logs.length)];
          const parentProd = state.products.find((p) => p.id === targetLog.productId);
          if (parentProd && !parentProd.isArchived) {
            state = deleteDosage(state, targetLog.id, true);
            state = appendMutationToAuditChain(
              state,
              'deleteDosage',
              `Deleted ${targetLog.id}`,
              { id: targetLog.id }
            );
          }
        } else if (roll < tSale && actives.length > 0) {
          // logTransaction (mixing paid sales & $0.00 Comp Reserves)
          const targetProd = actives[Math.floor(rand() * actives.length)];
          const targetStrain =
            targetProd.cartStrains && targetProd.cartStrains.length > 0
              ? targetProd.cartStrains[
                  Math.floor(rand() * targetProd.cartStrains.length)
                ]
              : undefined;
          const availInProdUnit = targetStrain?.count ?? targetProd.stock;
          if (availInProdUnit > 0.15) {
            const saleUnit =
              rand() < 0.65 ? targetProd.unit : units[Math.floor(rand() * units.length)];
            const desiredProdAmt = Number(
              (availInProdUnit * (0.015 + rand() * 0.04)).toFixed(4)
            );
            const saleAmt = parseFloat(
              convertQuantityBetweenUnits(
                desiredProdAmt,
                targetProd.unit,
                saleUnit,
                targetProd.cartFillGrams
              ).convertedAmount.toFixed(4)
            );
            if (saleAmt > 0) {
              const isComp = rand() < 0.35;
              const cust =
                state.customers[Math.floor(rand() * state.customers.length)];
              const unitPrice = isComp ? 0 : Number((20 + rand() * 45).toFixed(2));
              const totalPrice = isComp
                ? 0
                : Number((saleAmt * unitPrice).toFixed(2));
              const txRes = logTransaction(state, {
                productId: targetProd.id,
                cartStrainId: targetStrain?.id,
                cartStrainName: targetStrain?.name,
                customerId: cust.id,
                customerName: cust.name,
                amount: saleAmt,
                unit: saleUnit,
                unitPrice,
                totalPrice,
                paymentStatus: 'paid',
                deductFromStock: true,
                customerNotes: isComp ? 'Comp Reserve sample' : `Paid sale step ${step}`,
              });
              state = txRes.state;
              if (isComp) {
                compReserveSales++;
                assert.equal(txRes.transaction.isCompReserve, true);
              }
              state = appendMutationToAuditChain(
                state,
                'logTransaction',
                `Sale ${txRes.transaction.id}`,
                { id: txRes.transaction.id, totalPrice }
              );
            }
          }
        } else if (roll < tTax && actives.length > 0) {
          // bulkReassignProductTaxonomy without altering stock quantities
          const subsetIds = actives.filter(() => rand() < 0.5).map((p) => p.id);
          if (subsetIds.length > 0) {
            const targetBrand = brands[Math.floor(rand() * brands.length)];
            const diffPreview = computeTaxonomyMergeSplitDiffPreview(state, {
              mode: 'bulk_reassign',
              productIds: subsetIds,
              targetBrand,
            });
            assert.ok(diffPreview.affectedProductCount >= 0);
            state = bulkReassignProductTaxonomy(state, {
              productIds: subsetIds,
              targetBrand,
            });
          }
        } else if (roll < tArch) {
          // archiveProduct OR restoreArchivedProduct (remaining_stock)
          const archived = archivedProducts();
          if (archived.length > 0 && rand() < 0.55) {
            const pick = archived[Math.floor(rand() * archived.length)];
            const stockBefore = Number(pick.stock);
            const restored = restoreArchivedProduct(state, pick.id, {
              mode: 'remaining_stock',
            });
            state = restored.state;
            assert.ok(restored.product);
            assert.equal(restored.product!.isArchived, false);
            assert.ok(
              Math.abs(Number(restored.product!.stock) - stockBefore) <
                MASS_CONSERVATION_EPSILON,
              `restoreArchivedProduct(remaining_stock) altered stock from ${stockBefore} to ${restored.product!.stock}`
            );
            recomputeShadowBaselineForProduct(restored.product!);
            restoreCount++;
          } else if (actives.length > 2) {
            const pick = actives[Math.floor(rand() * actives.length)];
            const archRes = archiveProduct(state, pick.id);
            state = archRes.state;
          }
        } else if (roll < tMerge && mergeCount < 4) {
          // mergePlainTextVaultBatches with retired V1-V5 creationOptions + untagged archived lot injection
          const incomingUnit = units[Math.floor(rand() * units.length)];
          const incQty = incomingUnit === 'oz' ? 6 : incomingUnit === 'mg' ? 8000 : 84;
          const half = Number((incQty * 0.5).toFixed(4));
          const incomingBatch = {
            version: 6,
            categories: state.categories,
            savedCreationOptions: { retired: ['Legacy V5 Blob'] },
            products: [
              {
                id: `merged-active-${profile.seed}-${step}`,
                name: `Merged Fresh Lot ${step}`,
                category: 'Flower',
                brand: '710 Labs',
                strainOrigin: 'Papaya',
                stock: incQty,
                batchInitialStock: incQty,
                unit: incomingUnit,
                totalPurchaseCost: 320,
                sellPrice: step % 2 === 0 ? 0 : 42,
                lowStockThreshold: 1,
                createdAt: new Date(Date.now() + step * 1000).toISOString(),
                updatedAt: new Date(Date.now() + step * 1000).toISOString(),
                creationOptions: ['Retired Product Creation Opt'],
                cartStrains: [
                  { id: `ms1-${profile.seed}-${step}`, name: 'Papaya', count: half, unit: incomingUnit },
                  { id: `ms2-${profile.seed}-${step}`, name: 'Zkittlez', count: Number((incQty - half).toFixed(4)), unit: incomingUnit },
                ],
              },
              {
                // Untagged archived lot: MUST be auto-isolated as previous_batch & excluded from current batch cost basis
                id: `merged-prior-arch-${profile.seed}-${step}`,
                name: `Untagged Prior Archive ${step}`,
                category: 'Flower',
                brand: 'Connected',
                strainOrigin: 'Biscotti',
                isArchived: true,
                stock: 0,
                batchInitialStock: 28,
                unit: 'g',
                totalPurchaseCost: 999,
                sellPrice: 40,
                lowStockThreshold: 1,
                createdAt: '2025-11-01T12:00:00.000Z',
                updatedAt: '2025-11-02T12:00:00.000Z',
              },
            ],
            logs: [],
            customers: state.customers,
            transactions: [],
            savedBrands: ['710 Labs', 'Connected'],
            savedCartTypes: ['Live Rosin'],
            savedStrains: ['Papaya', 'Zkittlez', 'Biscotti'],
          };

          const carryoverIds = activeProducts()
            .filter((p) => Number(p.stock) > 0)
            .slice(0, 4)
            .map((p) => p.id);

          const mergeMode =
            rand() < 0.6 ? 'archive_prior' : 'reconcile_latest_timestamp';
          const mergeRes = mergePlainTextVaultBatches({
            previousBackupJsonOrState: state,
            newBatchJsonOrState: JSON.stringify(incomingBatch),
            mergeMode,
            archiveBatchLabel: `Fuzz Batch ${profile.seed.toString(16)}-${step}`,
            carryoverProductIds:
              mergeMode === 'archive_prior' ? carryoverIds : undefined,
          });
          assert.equal(
            mergeRes.success,
            true,
            `Batch merge failed at step ${step}: ${mergeRes.error}`
          );
          assert.ok(mergeRes.mergedState && mergeRes.summary);
          assert.ok(
            mergeRes.summary!.isolatedPriorArchiveCount >= 1,
            `Untagged prior archive was not isolated at step ${step}`
          );
          assert.ok(
            mergeRes.summary!.strippedCreationOptionsCount >= 1,
            `Retired creationOptions were not stripped at step ${step}`
          );
          const mergedSerialized = JSON.stringify(mergeRes.mergedState);
          assert.equal(mergedSerialized.includes('creationOptions'), false);
          assert.equal(mergedSerialized.includes('savedCreationOptions'), false);
          assert.ok(
            mergeRes.mergedState!.deletedTaxonomyTags?.brands?.includes('Retired Brand Z'),
            'deletedTaxonomyTags must survive batch merge'
          );

          state = mergeRes.mergedState!;
          // Re-anchor shadow baselines cleanly to exact post-merge stocks for all products
          baselineStockByProductId.clear();
          for (const prod of state.products) {
            recomputeShadowBaselineForProduct(prod);
          }
          mergeCount++;
        } else {
          // Simulated interrupted / EACCES write + interleaved lock / timeout / emergency-seal / export RAM scrub
          const errorSamples = [
            '/storage/emulated/0/Download/Vault_Active.json: open failed: EACCES (Permission denied)',
            'SecurityException: Permission Denial: writing com.android.externalstorage',
            'EPERM: operation not permitted while overwriting bound vault',
          ];
          const chosenErr = errorSamples[step % errorSamples.length];
          assert.equal(isAndroidScopedStoragePermissionError(chosenErr), true);
          simulatedSafFailures++;

          // Verify interrupted write preserves exact in-memory state via deep snapshot check
          const preFaultProducts = state.products.length;
          const preFaultJson = exportStateToJson(state);
          const guardedPostFault = enforcePriorBatchArchiveIsolationGuard(state, {
            isImportOrMerge: false,
          });
          assert.equal(guardedPostFault.state.products.length, preFaultProducts);
          assert.equal(exportStateToJson(guardedPostFault.state).length > 0, true);
          assert.equal(preFaultJson.includes('creationOptions'), false);

          const lifecycleKinds = [
            'lock',
            'timeout',
            'error',
            'emergency_seal',
            'export',
          ] as const;
          const eventKind = lifecycleKinds[simulatedSafFailures % lifecycleKinds.length];
          await verifyRamHygieneCycle(
            eventKind,
            `${profile.name} step ${step} (${eventKind})`
          );
          totalRamHygieneCycles++;
        }

        // Strict per-step invariant assertion (< 1e-4 mass conservation, zero orphaned strains, zero negative stock, prior-batch isolation)
        assertStepInvariants(
          state,
          baselineStockByProductId,
          `${profile.name} step ${step}`
        );
        totalExecutedSteps++;

        // Periodic full CNSA 2.0 encrypt -> sign -> serialize -> verify -> decrypt + 1-bit tamper + whole-file anti-rollback checkpoint
        if (step === checkpointMid || step === profile.steps - 1) {
          const cpRes = await verifyCnsa2CheckpointAndTamperRejection(
            state,
            `ChaosPass#${profile.seed.toString(16)}!`,
            `${profile.name} checkpoint@${step}`,
            seedVaultIdHash,
            nextMonotonicRevision
          );
          nextMonotonicRevision = cpRes.nextRevision;
          totalAntiRollbackChecks += cpRes.antiRollbackChecksRun;
          totalCryptoCheckpoints++;
        }
      }

      // End-of-seed coverage, allocation mutations & audit chain verification
      assert.ok(simulatedSafFailures > 0, `${profile.name}: expected EACCES/lock exercises`);
      assert.ok(allocationMutations > 0, `${profile.name}: expected per-strain allocation/reservedFor mutations`);
      assert.ok(
        crossUnitEdits > 0 || batchSwitchEdits > 0 || compReserveSales > 0 || restoreCount > 0 || mergeCount > 0,
        `${profile.name}: expected rich mixed lifecycle operations`
      );

      const chainCheck = verifyCryptographicAuditChain(state.auditChain);
      assert.equal(chainCheck.valid, true, `${profile.name}: audit chain broken`);
      const headDigest = chainCheck.headDigestHex;
      const syntheticTst = buildSyntheticRfc3161TimestampTokenBase64(headDigest);
      const tstVerification = verifyRfc3161TimestampToken(syntheticTst, headDigest);
      assert.equal(tstVerification.valid, true);
      assert.equal(tstVerification.oidFound, true);
      assert.equal(tstVerification.messageImprintMatch, true);
      assert.equal(computeAuditChainDigest(headDigest, '{"noop":true}').length, 128);

      // Final JSON export -> parse round-trip strips retired fields & keeps audit chain valid
      const exportedJson = exportStateToJson(state);
      assert.equal(exportedJson.includes('creationOptions'), false);
      assert.equal(exportedJson.includes('savedCreationOptions'), false);
      const reparsed = parseStateFromJson(exportedJson);
      assert.equal(reparsed.success, true);
      assert.equal(reparsed.state?.auditChainValid, true);

      // Final QVAULT_LLM_HANDOFF_LEDGER_V1 (.txt) export -> parse lossless equivalence + tamper rejection
      verifyPlainTextLedgerLosslessRoundTrip(state, profile.name);
      totalLedgerRoundTrips++;
      } finally {
        clearAntiRollbackAnchorsForTesting();
      }
    });
  }

  it('verifies aggregate 600+ step coverage, >=6 CNSA 2.0 + anti-rollback checkpoints, >=3 .txt ledger round-trips, and zero test/LAN/non-CNSA-2.0 leakage across TS, Kotlin, dist/, Windows EXE, and Android APK', () => {
    const isSingleReplay = Boolean(process.env.QVAULT_CHAOS_SEED?.trim());
    assert.ok(
      totalExecutedSteps >= (isSingleReplay ? 500 : 600),
      `Expected >= 500/600 executed chaos steps, got ${totalExecutedSteps}`
    );
    assert.ok(
      totalCryptoCheckpoints >= (isSingleReplay ? 2 : 6),
      `Expected >= 2/6 full CNSA 2.0 checkpoints, got ${totalCryptoCheckpoints}`
    );
    assert.ok(
      totalAntiRollbackChecks >= (isSingleReplay ? 4 : 12),
      `Expected >= 4/12 whole-file anti-rollback rejection checks, got ${totalAntiRollbackChecks}`
    );
    assert.ok(
      totalLedgerRoundTrips >= (isSingleReplay ? 1 : 3),
      `Expected >= 1/3 QVAULT_LLM_HANDOFF_LEDGER_V1 round-trips, got ${totalLedgerRoundTrips}`
    );
    assert.ok(
      totalRamHygieneCycles >= 3,
      `Expected >= 3 RAM hygiene scrub cycles, got ${totalRamHygieneCycles}`
    );

    const rootDir = process.cwd();
    const tsFiles = walkFiles(path.join(rootDir, 'src'), ['.ts', '.tsx']);
    const ktFiles = walkFiles(
      path.join(rootDir, 'android', 'app', 'src', 'main', 'java'),
      ['.kt']
    );
    const distFiles = walkFiles(path.join(rootDir, 'dist'), ['.js', '.html', '.css']);

    assert.ok(tsFiles.length > 10, 'Expected TypeScript source files to inspect');
    assert.ok(ktFiles.length > 0, 'Expected Native Kotlin Android source files to inspect');

    const forbiddenLanPatterns = [
      /\bLocalPeerSync\b/,
      /\bstartLocalPeerSync\b/,
      /\bRTCPeerConnection\b/,
      /\bRTCDataChannel\b/,
    ];
    const forbiddenNonCnsaImportPatterns = [
      /\bml_kem512\b/,
      /\bml_kem768\b/,
      /\bml_dsa44\b/,
      /\bml_dsa65\b/,
    ];
    const forbiddenTestArtifactPatterns = [
      /vaultChaosFuzzer/,
      /QVAULT_CHAOS_SEED/,
      /0x5eedcafe/i,
      /0x74b1a7c4/i,
      /0xc0de74f0/i,
    ];

    const assertCleanContent = (
      content: string,
      label: string,
      checkTestArtifacts: boolean
    ) => {
      if (checkTestArtifacts) {
        for (const rx of forbiddenTestArtifactPatterns) {
          assert.equal(
            rx.test(content),
            false,
            `Test/fuzz artifact ${rx} leaked into ${label}`
          );
        }
      }
      for (const rx of forbiddenLanPatterns) {
        assert.equal(
          rx.test(content),
          false,
          `Forbidden LAN/peer-sync symbol ${rx} found in ${label}`
        );
      }
      for (const rx of forbiddenNonCnsaImportPatterns) {
        assert.equal(
          rx.test(content),
          false,
          `Forbidden non-CNSA 2.0 primitive ${rx} found in ${label}`
        );
      }
    };

    for (const filePath of [...tsFiles, ...ktFiles]) {
      const content = fs.readFileSync(filePath, 'utf8');
      assertCleanContent(content, path.relative(rootDir, filePath), false);
    }

    // 1. Compiled Web production bundle scan (dist/)
    if (distFiles.length > 0) {
      for (const filePath of distFiles) {
        const content = fs.readFileSync(filePath, 'utf8');
        assertCleanContent(content, path.relative(rootDir, filePath), true);
      }
    }

    // 2. Packaged Windows Desktop .EXE binary + decompressed embedded bundle scan
    const rootExePath = path.join(rootDir, 'RescriptingHouse_Vault.exe');
    const pubExePath = path.join(rootDir, 'public', 'RescriptingHouse_Vault.exe');
    if (fs.existsSync(rootExePath) && fs.existsSync(pubExePath)) {
      const rootExeBuf = fs.readFileSync(rootExePath);
      const pubExeBuf = fs.readFileSync(pubExePath);
      assert.equal(
        rootExeBuf.equals(pubExeBuf),
        true,
        'RescriptingHouse_Vault.exe and public/RescriptingHouse_Vault.exe must remain byte-identical'
      );
      assertCleanContent(
        rootExeBuf.toString('latin1'),
        'RescriptingHouse_Vault.exe (raw PE binary)',
        true
      );
      const embeddedHtml = extractEmbeddedGzipHtmlFromWindowsExe(rootExeBuf);
      assert.ok(embeddedHtml.length > 50_000, 'Expected full embedded desktop bundle inside EXE');
      assertCleanContent(
        embeddedHtml,
        'RescriptingHouse_Vault.exe (gunzipped embedded app bundle)',
        true
      );
    }

    // 3. Packaged Native Android .APK archive entry & decompressed asset scan
    const apkPath = path.join(rootDir, 'public', 'rescripting-house.apk');
    if (fs.existsSync(apkPath)) {
      const apkBuf = fs.readFileSync(apkPath);
      const apkEntries = readZipArchiveEntries(apkBuf);
      assert.ok(apkEntries.length > 10, 'Expected valid ZIP entries in public/rescripting-house.apk');
      for (const entry of apkEntries) {
        assert.equal(
          entry.name.includes('__tests__') ||
            entry.name.includes('vaultChaosFuzzer') ||
            entry.name.includes('assets/aistudio/'),
          false,
          `Forbidden test/attachment entry "${entry.name}" leaked into public/rescripting-house.apk`
        );
        if (
          entry.name.endsWith('.js') ||
          entry.name.endsWith('.html') ||
          entry.name.endsWith('.css') ||
          entry.name === 'classes.dex'
        ) {
          assertCleanContent(
            entry.data.toString('latin1'),
            `public/rescripting-house.apk:${entry.name}`,
            true
          );
        }
      }
    }

    // Verify Windows EXE and Android APK packagers never reference test suites
    const winBuilder = fs.readFileSync(
      path.join(rootDir, 'scripts', 'build_windows_exe.mjs'),
      'utf8'
    );
    assert.equal(winBuilder.includes('vaultChaosFuzzer'), false);
    assert.equal(winBuilder.includes('__tests__'), false);

    const apkBuilder = fs.readFileSync(
      path.join(rootDir, 'scripts', 'build_android_apk.sh'),
      'utf8'
    );
    assert.equal(apkBuilder.includes('vaultChaosFuzzer'), false);
    assert.equal(apkBuilder.includes('__tests__'), false);

    // Verify Native Kotlin SafVaultRepository enforces fail-closed v4 anti-rollback parity
    const safRepoKt = fs.readFileSync(
      path.join(
        rootDir,
        'android',
        'app',
        'src',
        'main',
        'java',
        'com',
        'rescriptinghouse',
        'apothecary',
        'storage',
        'SafVaultRepository.kt'
      ),
      'utf8'
    );
    assert.ok(
      safRepoKt.includes(
        'CNSA 2.0 Frontier v4 envelope missing valid 512-bit vaultIdHash or monotonicRevision (>= 1) for anti-rollback verification.'
      ),
      'Native Kotlin SafVaultRepository.verifyAntiRollbackAnchor must fail closed on malformed v4+ anti-rollback metadata'
    );
  });
});
