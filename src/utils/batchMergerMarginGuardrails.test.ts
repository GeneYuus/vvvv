import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { ApothecaryState, Product, CustomerTransaction } from '../types.ts';
import {
  computeProductPricingMath,
  isIncludedInCurrentBatchCostBasis,
  enforcePriorBatchArchiveIsolationGuard,
  resolveTransactionCostBasis,
  logTransaction,
  archiveProduct,
  parseStateFromJson,
  generateFullVaultPlainTextLlmLedger,
  parsePlainTextVaultLlmLedger,
  mergePlainTextVaultBatches,
} from './apothecaryStore.ts';
import { computeReconciledMarginsCashflow } from '../components/MarginsView.tsx';
import { encryptAndExportMergedVaultArchive } from './fileSync.ts';
import {
  decryptVaultEnvelope,
  isQuantumEncryptedEnvelope,
  CNSA2_SIGNATURE_ALGORITHM,
  CNSA2_HYBRID_KEM_ALGORITHM,
  QUANTUM_VAULT_VERSION,
} from './quantumCrypto.ts';

function makeBaseState(overrides?: Partial<ApothecaryState>): ApothecaryState {
  const now = '2026-04-01T12:00:00.000Z';
  return {
    version: 6,
    savedBrands: ['Emerald Reserve'],
    savedCartTypes: ['Live Rosin'],
    savedStrains: ['Northern Lights'],
    deletedTaxonomyTags: {
      brands: ['Retired Brand'],
      cartTypes: ['Retired Form'],
      strains: ['Retired Strain'],
    },
    buyerTierRates: {
      Standard: 0,
      VIP: -10,
      Wholesale: -20,
      'Close Friends': -15,
    },
    categories: [
      { id: 'cat_flower', name: 'Flower', color: '#10b981', icon: '🌿' },
      { id: 'cat_cart', name: 'Cartridge', color: '#22d3ee', icon: '💨' },
    ],
    products: [],
    customers: [
      {
        id: 'cust_1',
        name: 'Alex Mercer',
        tier: 'Standard',
        contact: '555-0101',
        notes: '',
        createdAt: now,
        updatedAt: now,
      },
    ],
    transactions: [],
    logs: [],
    archivedBatches: [],
    ...overrides,
  };
}

function makeProduct(overrides: Partial<Product> & { id: string; name: string }): Product {
  const now = '2026-04-01T12:00:00.000Z';
  return {
    category: 'Flower',
    brand: 'Emerald Reserve',
    productSubType: 'Indoor',
    unit: 'g',
    stock: 10,
    batchInitialStock: 10,
    purchasePrice: 20,
    totalPurchaseCost: 200,
    sellingPrice: 40,
    lowStockThreshold: 2,
    lowStockWarningEnabled: true,
    strainOrigin: 'Hybrid',
    tags: ['Non-Reserved'],
    notes: '',
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

test('Pass 77 — Untagged archived lots auto-isolate to previous_batch with $0.00 current-batch cost leakage', () => {
  const activeProd = makeProduct({
    id: 'prod_active_1',
    name: 'Active Emerald Lot',
    stock: 10,
    batchInitialStock: 10,
    purchasePrice: 20,
    totalPurchaseCost: 200,
    sellingPrice: 40,
  });
  const untaggedArchivedProd = makeProduct({
    id: 'prod_old_archived',
    name: 'Untagged Old Archive',
    isArchived: true,
    stock: 25,
    batchInitialStock: 25,
    purchasePrice: 30,
    totalPurchaseCost: 750,
    sellingPrice: 60,
  });
  const explicitCurrentBatchArchive = archiveProduct(
    makeBaseState({
      products: [
        makeProduct({
          id: 'prod_closed_current',
          name: 'Closed Current Batch',
          stock: 0,
          batchInitialStock: 5,
          purchasePrice: 10,
          totalPurchaseCost: 50,
          sellingPrice: 25,
        }),
      ],
    }),
    'prod_closed_current'
  ).state.products[0];

  const rawJson = JSON.stringify(
    makeBaseState({
      products: [activeProd, untaggedArchivedProd, explicitCurrentBatchArchive],
    })
  );

  const parsed = parseStateFromJson(rawJson);
  assert.equal(parsed.success, true);
  assert.ok(parsed.state);
  assert.equal(parsed.isolatedPriorArchiveCount, 1);

  const hydratedOld = parsed.state.products.find((p) => p.id === 'prod_old_archived');
  assert.ok(hydratedOld);
  assert.equal(hydratedOld.archiveScope, 'previous_batch');
  assert.equal(hydratedOld.includeInCurrentBatchCostBasis, false);
  assert.equal(isIncludedInCurrentBatchCostBasis(hydratedOld), false);

  const hydratedActive = parsed.state.products.find((p) => p.id === 'prod_active_1');
  assert.ok(hydratedActive);
  assert.equal(isIncludedInCurrentBatchCostBasis(hydratedActive), true);

  const hydratedCurrentClosed = parsed.state.products.find(
    (p) => p.id === 'prod_closed_current'
  );
  assert.ok(hydratedCurrentClosed);
  assert.equal(hydratedCurrentClosed.archiveScope, 'current_batch');
  assert.equal(hydratedCurrentClosed.includeInCurrentBatchCostBasis, true);
  assert.equal(isIncludedInCurrentBatchCostBasis(hydratedCurrentClosed), true);

  // Sum current-batch cost basis: must equal Active ($200) + Closed Current ($50) = $250, NEVER including Old Archive ($750)
  const currentBatchCost = parsed.state.products
    .filter((p) => isIncludedInCurrentBatchCostBasis(p))
    .reduce((sum, p) => sum + computeProductPricingMath(p).totalPurchasePaid, 0);
  assert.equal(currentBatchCost, 250);
});

test('Pass 77 — Unpriced ($0.00) active open-stock and personal lots floor at 0% (at cost) without -100% distortion', () => {
  const unpricedOpen = makeProduct({
    id: 'prod_unpriced_open',
    name: 'Open Stock Unpriced',
    stock: 10,
    batchInitialStock: 10,
    purchasePrice: 15,
    totalPurchaseCost: 150,
    sellingPrice: 0,
  });
  const unpricedPersonal = makeProduct({
    id: 'prod_unpriced_personal',
    name: 'Personal Stash Unpriced',
    stock: 4,
    batchInitialStock: 4,
    purchasePrice: 25,
    totalPurchaseCost: 100,
    sellingPrice: 0,
    tags: ['Personal Use'],
    cartStrains: [
      {
        id: 'st_pers',
        name: 'Private Cut',
        count: 4,
        unit: 'g',
        allocation: 'personal',
      },
    ],
  });
  const pricedLot = makeProduct({
    id: 'prod_priced',
    name: 'Priced Lot',
    stock: 5,
    batchInitialStock: 5,
    purchasePrice: 20,
    totalPurchaseCost: 100,
    sellingPrice: 40,
  });

  const openMath = computeProductPricingMath(unpricedOpen);
  assert.equal(openMath.isUnpriced, true);
  assert.equal(openMath.currentStockCostBasis, 150);
  assert.equal(openMath.currentStockRetail, 150);
  assert.equal(openMath.currentStockProfit, 0);
  assert.equal(openMath.markupPct, 0);
  assert.equal(openMath.marginPer1g, 0);

  const personalMath = computeProductPricingMath(unpricedPersonal);
  assert.equal(personalMath.isUnpriced, true);
  assert.equal(personalMath.currentStockCostBasis, 100);
  assert.equal(personalMath.currentStockProfit, 0);
  assert.equal(personalMath.markupPct, 0);

  const pricedMath = computeProductPricingMath(pricedLot);
  assert.equal(pricedMath.isUnpriced, false);
  assert.equal(pricedMath.currentStockProfit, 100);
  assert.equal(pricedMath.markupPct, 100);

  const cashflow = computeReconciledMarginsCashflow({
    sellableBatchPaid: openMath.totalPurchasePaid + pricedMath.totalPurchasePaid,
    personalBatchPaid: personalMath.totalPurchasePaid,
    sellableStockCost: openMath.currentStockCostBasis + pricedMath.currentStockCostBasis,
    personalStockCost: personalMath.currentStockCostBasis,
    includePersonalInCostBasis: false,
    totalRetailValuation: openMath.currentStockRetail + pricedMath.currentStockRetail,
    collectedCash: 0,
    remainingBalanceDue: 0,
    partialFeesTotal: 0,
    soldCostBasisTotal: 0,
    totalOrderValueWithFees: 0,
  });
  // Sellable cost = 150 + 100 = 250; Retail = 150 (floored at cost) + 200 = 350; Profit = +100 (40%), NEVER negative!
  assert.equal(cashflow.paidTotal, 250);
  assert.equal(cashflow.stockValueTotal, 350);
  assert.equal(cashflow.unrealizedStockProfit, 100);
  assert.equal(cashflow.overallMarginPercent, 40);
});

test('Pass 77 — $0.00 sales auto-tag as Comp Reserves, preserve exact unit cost basis, and do not skew paid retail margin %', () => {
  const prod = makeProduct({
    id: 'prod_comp_test',
    name: 'Emerald Gelato',
    stock: 10,
    batchInitialStock: 10,
    purchasePrice: 10,
    totalPurchaseCost: 100,
    sellingPrice: 30,
  });
  let state = makeBaseState({ products: [prod] });

  // 1. Log a paid retail sale: 2g @ $30/g = $60 (cost $20, profit +$40 -> +200% paid retail margin)
  const paidRes = logTransaction(state, {
    productId: prod.id,
    customerId: 'cust_1',
    customerName: 'Alex Mercer',
    date: '2026-04-02T12:00:00.000Z',
    amount: 2,
    unit: 'g',
    unitPrice: 30,
    totalPrice: 60,
    paymentStatus: 'paid',
    amountPaid: 60,
    customerNotes: 'Paid order',
    deductFromStock: true,
  });
  state = paidRes.state;
  assert.equal(Boolean(paidRes.transaction.isCompReserve), false);

  // 2. Log a $0.00 Comp / Free Reserve: 2g @ $0/g = $0 (cost $20 preserved!)
  const compRes = logTransaction(state, {
    productId: prod.id,
    customerId: 'cust_1',
    customerName: 'Alex Mercer',
    date: '2026-04-03T12:00:00.000Z',
    amount: 2,
    unit: 'g',
    unitPrice: 0,
    totalPrice: 0,
    paymentStatus: 'paid',
    amountPaid: 0,
    customerNotes: 'VIP sample reserve',
    deductFromStock: true,
  });
  state = compRes.state;
  assert.equal(compRes.transaction.isCompReserve, true);

  const currentProd = state.products[0];
  assert.equal(currentProd.stock, 6);

  const paidCost = resolveTransactionCostBasis(paidRes.transaction, currentProd);
  const compCost = resolveTransactionCostBasis(compRes.transaction, currentProd);
  assert.equal(paidCost.totalCostBasis, 20);
  assert.equal(paidCost.isCompReserve, false);
  assert.equal(compCost.totalCostBasis, 20);
  assert.equal(compCost.isCompReserve, true);

  const cashflow = computeReconciledMarginsCashflow({
    sellableBatchPaid: 100,
    personalBatchPaid: 0,
    sellableStockCost: 60,
    personalStockCost: 0,
    includePersonalInCostBasis: false,
    totalRetailValuation: 180,
    collectedCash: 60,
    remainingBalanceDue: 0,
    partialFeesTotal: 0,
    soldCostBasisTotal: paidCost.totalCostBasis + compCost.totalCostBasis, // $40 exact total sold+comp cost basis
    totalOrderValueWithFees: 60,
    compReserveCostBasisTotal: compCost.totalCostBasis, // $20 comp reserve unit cost basis
    compReserveCount: 1,
    paidSoldCostBasisTotal: paidCost.totalCostBasis, // $20 paid sold cost basis
    paidOrderValueWithFees: 60,
  });
  // Exact batch sold cost basis keeps $40 ($20 paid + $20 comp), while paid retail margin % remains pure +200%!
  assert.equal(cashflow.soldCostBasis, 40);
  assert.equal(cashflow.compReserveCostBasis, 20);
  assert.equal(cashflow.compReserveCount, 1);
  assert.equal(cashflow.realizedSalesMarginPercent, 200);

  // Round-trip through Plain-Text LLM Handoff Ledger
  const ledgerTxt = generateFullVaultPlainTextLlmLedger(state);
  assert.ok(ledgerTxt.includes('isCompReserve'));
  const rehydrated = parsePlainTextVaultLlmLedger(ledgerTxt, { enforceChecksum: true });
  assert.equal(rehydrated.success, true);
  assert.equal(rehydrated.checksumVerified, true);
  const rehydratedComp = rehydrated.state?.transactions.find(
    (t) => t.id === compRes.transaction.id
  );
  assert.equal(rehydratedComp?.isCompReserve, true);
});

test('Pass 77 — V6 taxonomy sanitizer strips retired creationOptions/savedCreationOptions while preserving 3-tier taxonomy & deletedTaxonomyTags', () => {
  const dirtyPrev = {
    ...makeBaseState({
      savedBrands: ['Brand A'],
      savedCartTypes: ['Rosin Pod'],
      savedStrains: ['GMO'],
      deletedTaxonomyTags: {
        brands: ['Old Brand X'],
        cartTypes: ['Old Pod'],
        strains: ['Old Strain'],
      },
      products: [
        {
          ...makeProduct({
            id: 'prod_prev_dirty',
            name: 'Legacy Prior Lot',
            brand: 'Brand A',
            productSubType: 'Rosin Pod',
            cartType: 'Rosin Pod',
            stock: 0,
            isArchived: true,
            cartStrains: [{ id: 's1', name: 'GMO', count: 0, unit: 'g' }],
          }),
          creationOptions: ['Retired Form 1'],
        } as any,
      ],
    }),
    savedCreationOptions: ['Retired Global Option'],
  };

  const dirtyNext = {
    ...makeBaseState({
      savedBrands: ['Brand B'],
      savedCartTypes: ['Live Resin'],
      savedStrains: ['Zkittlez'],
      deletedTaxonomyTags: {
        brands: ['Old Brand Y'],
        cartTypes: [],
        strains: [],
      },
      products: [
        {
          ...makeProduct({
            id: 'prod_next_dirty',
            name: 'Fresh V6 Lot',
            brand: 'Brand B',
            productSubType: 'Live Resin',
            cartType: 'Live Resin',
            stock: 8,
            cartStrains: [{ id: 's2', name: 'Zkittlez', count: 8, unit: 'g' }],
          }),
          creationOptions: ['Retired Form 2'],
        } as any,
      ],
    }),
    savedCreationOptions: ['Retired Global Option 2'],
  };

  const mergeRes = mergePlainTextVaultBatches({
    previousBackupJsonOrState: JSON.stringify(dirtyPrev),
    newBatchJsonOrState: JSON.stringify(dirtyNext),
    mergeMode: 'archive_prior',
    archiveBatchLabel: 'Prior Q1 Batch',
  });

  assert.equal(mergeRes.success, true);
  assert.ok(mergeRes.mergedState);
  assert.ok(mergeRes.summary);
  assert.ok(mergeRes.summary.strippedCreationOptionsCount >= 4);
  assert.equal(mergeRes.summary.isolatedPriorArchiveCount, 1);

  const mergedJson = JSON.stringify(mergeRes.mergedState);
  assert.equal(mergedJson.includes('creationOptions'), false);
  assert.equal(mergedJson.includes('savedCreationOptions'), false);

  assert.deepEqual(
    [...(mergeRes.mergedState.deletedTaxonomyTags?.brands ?? [])].sort(),
    ['Old Brand X', 'Old Brand Y']
  );
  assert.ok(mergeRes.mergedState.savedBrands?.includes('Brand B'));
  assert.ok(mergeRes.mergedState.savedCartTypes?.includes('Live Resin'));
  assert.ok(mergeRes.mergedState.savedStrains?.includes('Zkittlez'));
});

test('Pass 77 — Merged archive commits through CNSA 2.0 v3 (ML-DSA-87 + ML-KEM-1024 + AES-256-GCM + SHA-512) with guardrails verified on decrypt', async () => {
  const prevState = makeBaseState({
    products: [
      makeProduct({
        id: 'prod_prior_1',
        name: 'Prior Batch Flower',
        stock: 0,
        purchasePrice: 15,
        totalPurchaseCost: 300,
        sellingPrice: 35,
      }),
    ],
  });
  const nextState = makeBaseState({
    products: [
      makeProduct({
        id: 'prod_new_1',
        name: 'New Batch Unpriced Reserve',
        stock: 5,
        batchInitialStock: 5,
        purchasePrice: 20,
        totalPurchaseCost: 100,
        sellingPrice: 0,
      }),
    ],
    transactions: [
      {
        id: 'tx_comp_1',
        productId: 'prod_new_1',
        customerId: 'cust_1',
        customerName: 'Alex Mercer',
        date: '2026-04-04T12:00:00.000Z',
        amount: 1,
        unit: 'g',
        unitPrice: 0,
        totalPrice: 0,
        paymentStatus: 'paid',
        amountPaid: 0,
        remainingBalance: 0,
        customerNotes: 'Free sample',
        deductedFromStock: true,
      } as CustomerTransaction,
    ],
  });

  const merged = mergePlainTextVaultBatches({
    previousBackupJsonOrState: prevState,
    newBatchJsonOrState: nextState,
    mergeMode: 'archive_prior',
    archiveBatchLabel: 'March 2026 Archive',
  });
  assert.equal(merged.success, true);
  assert.ok(merged.mergedState);

  const exportRes = await encryptAndExportMergedVaultArchive(
    merged.mergedState,
    'Pass77-Cnsa2-Strong-Master-Key!',
    'merged_pass77_test.json',
    { skipDownload: true }
  );
  assert.equal(exportRes.success, true);
  assert.equal(exportRes.filename, 'merged_pass77_test.json');
  assert.ok(exportRes.encryptedPayload);
  // Zero plaintext leakage in encrypted envelope
  assert.equal(exportRes.encryptedPayload.includes('New Batch Unpriced Reserve'), false);
  assert.equal(exportRes.encryptedPayload.includes('Prior Batch Flower'), false);

  const envObj = JSON.parse(exportRes.encryptedPayload);
  assert.ok(isQuantumEncryptedEnvelope(envObj));
  assert.equal(envObj.version, QUANTUM_VAULT_VERSION);
  assert.equal(envObj.kemAlgorithm, CNSA2_HYBRID_KEM_ALGORITHM);
  assert.equal(envObj.signatureAlgorithm, CNSA2_SIGNATURE_ALGORITHM);
  assert.ok(typeof envObj.ctxKeyCommitment === 'string' && envObj.ctxKeyCommitment.length > 40);
  assert.ok(typeof envObj.signerPublicKey === 'string' && envObj.signerPublicKey.length > 100);
  assert.ok(typeof envObj.envelopeSignature === 'string' && envObj.envelopeSignature.length > 100);

  const decryptedRes = await decryptVaultEnvelope(envObj, {
    password: 'Pass77-Cnsa2-Strong-Master-Key!',
    skipAntiRollbackCheck: true,
  });
  const decrypted = decryptedRes.state;
  const priorArchived = decrypted.products.find((p) => p.id === 'prod_prior_1');
  assert.ok(priorArchived);
  assert.equal(priorArchived.isArchived, true);
  assert.equal(priorArchived.archiveScope, 'previous_batch');
  assert.equal(priorArchived.includeInCurrentBatchCostBasis, false);
  assert.equal(isIncludedInCurrentBatchCostBasis(priorArchived), false);

  const compTx = decrypted.transactions.find((t) => t.id === 'tx_comp_1');
  assert.equal(compTx?.isCompReserve, true);
});

test('Pass 77 — Cross-platform parity contract (Web/Desktop TS + Native Kotlin Android)', () => {
  const safRepoKt = fs.readFileSync(
    path.join(
      process.cwd(),
      'android/app/src/main/java/com/rescriptinghouse/apothecary/storage/SafVaultRepository.kt'
    ),
    'utf8'
  );
  const mainActKt = fs.readFileSync(
    path.join(
      process.cwd(),
      'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
    ),
    'utf8'
  );
  const ledgerCompTsx = fs.readFileSync(
    path.join(process.cwd(), 'src/components/DesktopVerticalColumnsDashboard.tsx'),
    'utf8'
  );
  const settingsTsx = fs.readFileSync(
    path.join(process.cwd(), 'src/components/SettingsView.tsx'),
    'utf8'
  );

  // Android Kotlin parity checks
  assert.ok(safRepoKt.includes('fun isIncludedInCurrentBatchCostBasisKt('));
  assert.ok(safRepoKt.includes('isolatedPriorArchiveCount'));
  assert.ok(safRepoKt.includes('strippedCreationOptionsCount'));
  assert.ok(safRepoKt.includes('isCompReserve'));
  assert.ok(safRepoKt.includes('deletedTaxonomyTags'));
  assert.ok(mainActKt.includes('isIncludedInCurrentBatchCostBasisKt'));
  assert.ok(mainActKt.includes('Unpriced · 0% at cost'));
  assert.ok(mainActKt.includes('isolatedPriorArchiveCount'));

  // Web/Desktop UI parity checks
  assert.ok(ledgerCompTsx.includes('0% at cost'));
  assert.ok(ledgerCompTsx.includes('data-unpriced-lot'));
  assert.ok(settingsTsx.includes('batch-merger-isolated-prior-count'));

  // Enforce pre-commit guard helper works deterministically when invoked directly
  const directGuard = enforcePriorBatchArchiveIsolationGuard(
    makeBaseState({
      products: [
        makeProduct({ id: 'p_arch', name: 'Untagged Arch', isArchived: true, stock: 5 }),
      ],
    }),
    { isImportOrMerge: true }
  );
  assert.equal(directGuard.isolatedPriorArchiveCount, 1);
  assert.equal(directGuard.state.products[0].archiveScope, 'previous_batch');
  assert.equal(directGuard.state.products[0].includeInCurrentBatchCostBasis, false);
});
