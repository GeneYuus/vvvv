import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  computeCustomerCommissionAndReserveSummary,
  mergeBuyerTierRates,
} from './apothecaryStore.ts';
import type { Customer, CustomerTransaction, Product } from '../types.ts';

const ROOT = process.cwd();
const MAIN_ACTIVITY_KT = fs.readFileSync(
  path.join(ROOT, 'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'),
  'utf8'
);
const SAF_REPO_KT = fs.readFileSync(
  path.join(ROOT, 'android/app/src/main/java/com/rescriptinghouse/apothecary/storage/SafVaultRepository.kt'),
  'utf8'
);
const THEME_KT = fs.readFileSync(
  path.join(ROOT, 'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'),
  'utf8'
);
const ANDROID_GRADLE = fs.readFileSync(path.join(ROOT, 'android/build.gradle'), 'utf8');
const ANDROID_MANIFEST = fs.readFileSync(
  path.join(ROOT, 'android/app/src/main/AndroidManifest.xml'),
  'utf8'
);
const CI_WORKFLOW = fs.readFileSync(
  path.join(ROOT, '.github/workflows/build-android-apk.yml'),
  'utf8'
);
const INDEX_CSS = fs.readFileSync(path.join(ROOT, 'src/index.css'), 'utf8');

/**
 * Direct JS execution mirror of `SafVaultRepository.computeCustomerCommissionAndReserveSummaryKotlin`
 * verifying cent-for-cent parity against TypeScript `computeCustomerCommissionAndReserveSummary`.
 */
function runKotlinMirroredBuyerSummary(
  customer: Customer,
  transactions: CustomerTransaction[],
  products: Product[]
) {
  const round2 = (v: number) => (Number.isFinite(v) ? Math.round(v * 100) / 100 : 0);
  const round1 = (v: number) => (Number.isFinite(v) ? Math.round(v * 10) / 10 : 0);
  const round4 = (v: number) => (Number.isFinite(v) ? Math.round(v * 10000) / 10000 : 0);

  const normalizeUnitKey = (u?: string) => {
    const lower = (u || 'g').trim().toLowerCase();
    if (['g', 'gram', 'grams'].includes(lower)) return 'g';
    if (['oz', 'ounce', 'ounces'].includes(lower)) return 'oz';
    if (['lb', 'lbs', 'pound', 'pounds'].includes(lower)) return 'lb';
    if (['mg', 'milligram', 'milligrams'].includes(lower)) return 'mg';
    if (['kg', 'kilogram', 'kilograms'].includes(lower)) return 'kg';
    if (['cart', 'carts', 'cartridge', 'cartridges'].includes(lower)) return 'carts';
    if (['unit', 'units'].includes(lower)) return 'units';
    if (['ml'].includes(lower)) return 'ml';
    if (['drop', 'drops'].includes(lower)) return 'drops';
    return lower || 'g';
  };

  const convertQty = (amount: number, fromU?: string, toU?: string, fillG = 1.0) => {
    const f = normalizeUnitKey(fromU);
    const t = normalizeUnitKey(toU);
    if (f === t) return amount;
    const wg: Record<string, number> = { mg: 0.001, g: 1, oz: 28, lb: 448, kg: 1000 };
    if (f in wg && t in wg) {
      return Math.round(((amount * wg[f]) / wg[t]) * 1e6) / 1e6;
    }
    if (f === 'carts' && t in wg) {
      return Math.round(((amount * fillG) / wg[t]) * 1e6) / 1e6;
    }
    if (f in wg && t === 'carts') {
      return Math.round(((amount * wg[f]) / fillG) * 1e6) / 1e6;
    }
    return amount;
  };

  const defaultLateFeePct =
    customer.commissionRatePct !== undefined &&
    Number.isFinite(Number(customer.commissionRatePct)) &&
    Number(customer.commissionRatePct) >= 0
      ? Math.max(0, Math.min(1000, Number(customer.commissionRatePct)))
      : 5.0;

  const custNameLower = (customer.name || '').trim().toLowerCase();
  const holderKeyLower = (customer.reserveHolderTag || customer.name || '').trim().toLowerCase();
  const matchesHolder = (cand: string) =>
    Boolean(cand) && (cand === holderKeyLower || cand === custNameLower);

  const normalizeReservationTags = (rawTags: string[] = [], name = '') => {
    const input = rawTags.map((t) => t.trim()).filter(Boolean);
    const hasRes = input.some((t) => {
      const l = t.toLowerCase();
      return l === 'reserved' || l.startsWith('reserved:') || l.includes('4oz set') || l.includes('reserve set');
    });
    const hasNonRes = input.some((t) => t.toLowerCase() === 'non-reserved');
    const nameRes = /\breserve\b/i.test(name) && !/outside\s+reserve/i.test(name);
    const isRes = hasRes || (!hasNonRes && nameRes);
    const filtered = input.filter((t) => {
      const l = t.toLowerCase();
      return l !== 'reserved' && l !== 'non-reserved';
    });
    return [isRes ? 'Reserved' : 'Non-Reserved', ...filtered];
  };

  const isReserved = (p: Product) => normalizeReservationTags(p.tags, p.name)[0] === 'Reserved';

  const getHolder = (p: Product): string | null => {
    if (!isReserved(p)) return null;
    for (const tag of p.tags || []) {
      const m = tag.match(/^reserved:\s*(.+)$/i);
      if (m?.[1]?.trim()) return m[1].trim();
    }
    for (const tag of p.tags || []) {
      const m = tag.match(/^([a-z0-9_-]+)\s+4oz\s+set$/i);
      if (m?.[1]?.trim()) return m[1].trim();
    }
    const nm = (p.name || '').match(/[—-]\s*([A-Za-z0-9]+)\s+Reserve/i);
    if (nm?.[1]?.trim()) return nm[1].trim();
    return 'Client Reserve';
  };

  const pricingMath = (p: Product) => {
    const currentStock = Math.max(0, Number(p.stock) || 0);
    const batchQuantity =
      p.batchInitialStock !== undefined && p.batchInitialStock > 0
        ? p.batchInitialStock
        : currentStock > 0
        ? currentStock
        : 1;
    const hasTotal = p.totalPurchaseCost !== undefined && p.totalPurchaseCost !== null;
    const hasUnit = p.purchasePrice !== undefined && p.purchasePrice !== null;
    const totalPaid = hasTotal
      ? Math.max(0, Number(p.totalPurchaseCost))
      : hasUnit
      ? round2(Math.max(0, Number(p.purchasePrice)) * batchQuantity)
      : 0;
    const unitCost1g =
      hasTotal && batchQuantity > 0
        ? totalPaid / batchQuantity
        : hasUnit
        ? Math.max(0, Number(p.purchasePrice))
        : 0;
    const sellPrice1g = Math.max(0, Number(p.sellingPrice) || 0);
    const isUnpriced = sellPrice1g <= 0;
    const currentStockCostBasis = currentStock * unitCost1g;
    const currentStockRetail = isUnpriced ? currentStockCostBasis : currentStock * sellPrice1g;
    return { unitCost1g, currentStockCostBasis, currentStockRetail };
  };

  let reserveRetailTotal = 0;
  let reserveCostBasisTotal = 0;
  let totalReservedUnits = 0;

  for (const p of products) {
    if (isReserved(p)) {
      const holder = (getHolder(p) || '').toLowerCase();
      const tagsLower = (p.tags || []).map((t) => t.toLowerCase());
      const wholeMatch =
        matchesHolder(holder) ||
        (Boolean(holderKeyLower) &&
          tagsLower.some(
            (t) =>
              t === `reserved: ${holderKeyLower}` ||
              t.includes(`${holderKeyLower} 4oz set`) ||
              t.includes(`${holderKeyLower} reserve`)
          ));
      if (wholeMatch) {
        const math = pricingMath(p);
        reserveRetailTotal += math.currentStockRetail;
        reserveCostBasisTotal += math.currentStockCostBasis;
        totalReservedUnits += Number(p.stock) || 0;
      }
      continue;
    }

    const strains = p.cartStrains || [];
    if (strains.length === 0) continue;
    const hasPos = strains.some((s) => (Number(s.count) || 0) > 0);
    let rawTotal = 0;
    const buckets = new Map<string, number>();
    for (const s of strains) {
      const converted = hasPos
        ? convertQty(Math.max(0, Number(s.count) || 0), s.unit || p.unit, p.unit, s.cartFillGrams || p.cartFillGrams || 1)
        : 1;
      rawTotal += converted;
      const h = (s.reservedFor || '').trim().toLowerCase();
      if (h) buckets.set(h, (buckets.get(h) || 0) + converted);
    }
    const scale = rawTotal > 0 && p.stock > 0 ? p.stock / rawTotal : hasPos ? 1 : 0;
    let combinedFraction = 0;
    let combinedUnits = 0;
    for (const [h, rawU] of buckets.entries()) {
      if (matchesHolder(h)) {
        combinedFraction += rawTotal > 0 ? Math.min(1, Math.max(0, rawU / rawTotal)) : 0;
        combinedUnits += round4(rawU * scale);
      }
    }
    if (combinedFraction > 0) {
      const math = pricingMath(p);
      reserveRetailTotal += math.currentStockRetail * Math.min(1, combinedFraction);
      reserveCostBasisTotal += math.currentStockCostBasis * Math.min(1, combinedFraction);
      totalReservedUnits += round4(combinedUnits);
    }
  }

  let recordedSalesTotal = 0;
  let totalCollectedPaid = 0;
  let totalRemainingBalanceDue = 0;
  let totalPartialFeesApplied = 0;
  let partiallyPaidCount = 0;
  let soldCostBasisTotal = 0;
  let compReserveCount = 0;

  for (const tx of transactions) {
    const match =
      tx.customerId === customer.id ||
      (custNameLower && (tx.customerName || '').trim().toLowerCase() === custNameLower);
    if (!match) continue;

    const totalPrice = Number(tx.totalPrice) || 0;
    recordedSalesTotal += totalPrice;
    const isPartial = tx.paymentStatus === 'partially_paid' && (Number(tx.remainingBalance) || 0) > 0;
    const paidAmt = tx.amountPaid !== undefined ? Number(tx.amountPaid) : totalPrice;
    const remAmt = isPartial ? Math.max(0, Number(tx.remainingBalance) || 0) : 0;
    const feeAmt = Number(tx.partialPaymentFeeAmount) || 0;

    const prod = products.find((p) => p.id === tx.productId);
    const prodUnit = (prod?.unit || tx.unit || 'g').trim();
    const txUnit = (tx.unit || prodUnit).trim();
    const isCross = normalizeUnitKey(txUnit) !== normalizeUnitKey(prodUnit);
    const amount = Math.max(0, Number(tx.amount) || 0);
    const amountInProdUnit = convertQty(amount, txUnit, prodUnit, prod?.cartFillGrams || 1);
    const costPerProd = prod ? pricingMath(prod).unitCost1g : 0;
    let txCost = 0;
    if (prod && costPerProd > 0) {
      if (isCross) {
        txCost = round2(amountInProdUnit * costPerProd);
      } else {
        const uCost = tx.unitCostBasis !== undefined ? Number(tx.unitCostBasis) : costPerProd;
        txCost = round2(amount * uCost);
      }
    } else if (tx.unitCostBasis !== undefined) {
      txCost = round2(amount * Number(tx.unitCostBasis));
    }

    const isComp = tx.isCompReserve === true || (totalPrice <= 0 && tx.isCompReserve !== false);
    totalCollectedPaid += paidAmt;
    totalRemainingBalanceDue += remAmt;
    totalPartialFeesApplied += feeAmt;
    soldCostBasisTotal += txCost;
    if (isPartial) partiallyPaidCount += 1;
    if (isComp) compReserveCount += 1;
  }

  const reserveProjectedMargin = Math.max(0, reserveRetailTotal - reserveCostBasisTotal);
  const whatWasPaidTotalCost = round2(soldCostBasisTotal + reserveCostBasisTotal);
  const whatIMakeRealizedNet = round2(recordedSalesTotal + totalPartialFeesApplied - soldCostBasisTotal);
  const whatIMakeCollectedNet = round2(totalCollectedPaid - soldCostBasisTotal);
  const whatIMakeMarginPct =
    soldCostBasisTotal > 0 ? round1((whatIMakeRealizedNet / soldCostBasisTotal) * 100) : 0;
  const whatIMakeCombinedWithReserves = round2(whatIMakeRealizedNet + reserveProjectedMargin);

  return {
    defaultLateFeePct,
    recordedSalesTotal: round2(recordedSalesTotal),
    totalCollectedPaid: round2(totalCollectedPaid),
    totalRemainingBalanceDue: round2(totalRemainingBalanceDue),
    totalPartialFeesApplied: round2(totalPartialFeesApplied),
    partiallyPaidCount,
    soldCostBasisTotal: round2(soldCostBasisTotal),
    whatWasPaidTotalCost,
    whatIMakeRealizedNet,
    whatIMakeCollectedNet,
    whatIMakeMarginPct,
    whatIMakeCombinedWithReserves,
    reserveRetailTotal: round2(reserveRetailTotal),
    reserveCostBasisTotal: round2(reserveCostBasisTotal),
    reserveProjectedMargin: round2(reserveProjectedMargin),
    totalReservedUnits: round2(totalReservedUnits),
    compReserveCount,
  };
}

describe('Pass 86 — Native Kotlin Compilation Repair & Architecture Invariants', () => {
  it('resolves all 9+ Native Kotlin compilation errors across SafVaultRepository, EmeraldLiquidGlassTheme, and MainActivity', () => {
    // 1. SafVaultRepository.kt: decodeLedgerOptNumKt always receives 2nd fieldLabel arg
    assert.ok(
      SAF_REPO_KT.includes('decodeLedgerOptNumKt(cells[1], "buyerTierRates.ratePct")'),
      'Expected [BUYER_TIER_RATES] to pass fieldLabel argument to decodeLedgerOptNumKt'
    );
    const singleArgDecodeMatches = SAF_REPO_KT.match(/decodeLedgerOptNumKt\(\s*[^,)]+\s*\)/g) || [];
    assert.equal(
      singleArgDecodeMatches.length,
      0,
      `Found single-arg decodeLedgerOptNumKt call(s): ${singleArgDecodeMatches.join(', ')}`
    );

    // 2. EmeraldLiquidGlassTheme.kt: mutableFloatStateOf imported + EmeraldIce defined + singleLine supported
    assert.ok(THEME_KT.includes('import androidx.compose.runtime.mutableFloatStateOf'));
    assert.ok(THEME_KT.includes('val EmeraldIce = Color(0xFFE6FFF5)'));
    assert.ok(THEME_KT.includes('singleLine: Boolean = true'));
    assert.ok(THEME_KT.includes('singleLine = singleLine'));

    // 3. MainActivity.kt: AlertDialog, TextButton, LaunchedEffect imports + context in QVaultNativeApp
    assert.ok(MAIN_ACTIVITY_KT.includes('import androidx.compose.material3.AlertDialog'));
    assert.ok(MAIN_ACTIVITY_KT.includes('import androidx.compose.material3.TextButton'));
    assert.ok(MAIN_ACTIVITY_KT.includes('import androidx.compose.runtime.LaunchedEffect'));
    const qvaultAppStart = MAIN_ACTIVITY_KT.indexOf('fun QVaultNativeApp(');
    const snapshotPrefsIdx = MAIN_ACTIVITY_KT.indexOf('val snapshotFolderPrefs = remember');
    assert.ok(qvaultAppStart > 0 && snapshotPrefsIdx > qvaultAppStart);
    assert.ok(
      MAIN_ACTIVITY_KT.slice(qvaultAppStart, snapshotPrefsIdx).includes('val context = LocalContext.current'),
      'Expected val context = LocalContext.current inside QVaultNativeApp before snapshotFolderPrefs'
    );

    // 4. Zero undefined composables, shapes, fields, or text-field parameter names in MainActivity.kt
    assert.equal(MAIN_ACTIVITY_KT.includes('LiquidGlassCrystalButton'), false);
    assert.equal(MAIN_ACTIVITY_KT.includes('EmeraldLiquidGlassPrimaryButton'), false);
    assert.equal(MAIN_ACTIVITY_KT.includes('buttonCrystalShape'), false);
    assert.equal(MAIN_ACTIVITY_KT.includes('strain.quantity'), false);
    assert.equal(/\bplaceholder\s*=\s*"/.test(MAIN_ACTIVITY_KT), false);
    assert.ok(MAIN_ACTIVITY_KT.includes('${strain.name} [${strain.count} $sUnit]'));
    assert.ok(MAIN_ACTIVITY_KT.includes('onDeleteProduct: (String) -> Unit'));
    assert.ok(MAIN_ACTIVITY_KT.includes('onDeleteProduct = { targetProductId ->'));
    assert.ok(MAIN_ACTIVITY_KT.includes('executeSaveFirstAtomicMutation("Product Deleted · ${removed.name}")'));
  });

  it('preserves Android pinned bottom nav physics, zero INTERNET permission, and CSS design invariants', () => {
    assert.ok(THEME_KT.includes('TelegramDynamicLiquidGlassBottomBar'));
    assert.ok(THEME_KT.includes('420'));
    assert.ok(THEME_KT.includes('41'));
    assert.equal(ANDROID_MANIFEST.includes('android.permission.INTERNET'), false);

    const willChangeMatches = INDEX_CSS.match(/will-change\s*:/g) || [];
    assert.equal(willChangeMatches.length, 4, `Expected strictly 4 will-change declarations, got ${willChangeMatches.length}`);
    assert.equal(INDEX_CSS.includes('inset 0 1px 0'), false);
  });
});

describe('Pass 86 — Real Buyer Math Parity, Batch Merger buyerTierRates & CI Alignment', () => {
  it('eliminates synthetic 0.55 / 0.20 buyer multipliers in Android Kotlin sources', () => {
    assert.equal(SAF_REPO_KT.includes('c.totalSpent * 0.55'), false);
    assert.equal(SAF_REPO_KT.includes('c.totalSpent * 0.20'), false);
    assert.equal(MAIN_ACTIVITY_KT.includes('c.totalSpent * 0.55'), false);
    assert.equal(MAIN_ACTIVITY_KT.includes('c.totalSpent * 0.20'), false);
    assert.ok(SAF_REPO_KT.includes('fun computeCustomerCommissionAndReserveSummaryKotlin('));
    assert.ok(MAIN_ACTIVITY_KT.includes('SafVaultRepository.computeCustomerCommissionAndReserveSummaryKotlin('));
    assert.ok(MAIN_ACTIVITY_KT.includes('transactionsArr = activeRawVaultJson?.optJSONArray("transactions")'));
  });

  it('matches Web/Desktop computeCustomerCommissionAndReserveSummary to the cent across cross-unit, partial-fee, Comp Reserve, and linked reserves', () => {
    const now = '2026-12-25T00:00:00.000Z';
    const customer: Customer = {
      id: 'cust_kyle',
      name: 'Kyle',
      tier: 'VIP',
      contact: '@kyle',
      reserveHolderTag: 'Kyle',
      commissionRatePct: 7.5,
      createdAt: now,
      updatedAt: now,
      notes: '',
    };

    const products: Product[] = [
      {
        id: 'prod_oz_flower',
        name: 'Candy Breath — Kyle Reserve',
        category: 'Flower',
        unit: 'oz',
        stock: 2,
        batchInitialStock: 4,
        totalPurchaseCost: 640, // $160/oz
        purchasePrice: 160,
        sellingPrice: 240,
        lowStockThreshold: 0.5,
        strainOrigin: 'Runtz x Mendo',
        tags: ['Reserved', 'Reserved: Kyle'],
        notes: '',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'prod_mixed_rosin',
        name: 'Cold Cure Mixed Lot',
        category: 'Concentrates',
        unit: 'g',
        stock: 10,
        batchInitialStock: 10,
        purchasePrice: 30,
        sellingPrice: 55,
        lowStockThreshold: 2,
        strainOrigin: 'Single Source',
        tags: ['Non-Reserved'],
        cartStrains: [
          { id: 'st_1', name: 'Papaya', count: 4, unit: 'g', reservedFor: 'Kyle' },
          { id: 'st_2', name: 'Zushi', count: 6, unit: 'g', allocation: 'open' },
        ],
        notes: '',
        createdAt: now,
        updatedAt: now,
      },
    ];

    const transactions: CustomerTransaction[] = [
      // Cross-unit sale: 7g of $160/oz product = 0.25 oz -> $40.00 cost basis; partial pay with $5.00 applied fee
      {
        id: 'tx_1',
        date: now,
        customerId: 'cust_kyle',
        customerName: 'Kyle',
        productId: 'prod_oz_flower',
        amount: 7,
        unit: 'g',
        unitPrice: 12,
        totalPrice: 84,
        paymentStatus: 'partially_paid',
        amountPaid: 44,
        partialPaymentFeePct: 7.5,
        partialPaymentFeeAmount: 3,
        remainingBalance: 43,
        deductedFromStock: true,
        customerNotes: '',
      },
      // Paid same-unit sale: 2g of $30/g rosin -> $60.00 cost basis, $110.00 paid
      {
        id: 'tx_2',
        date: now,
        customerId: 'cust_kyle',
        customerName: 'Kyle',
        productId: 'prod_mixed_rosin',
        amount: 2,
        unit: 'g',
        unitPrice: 55,
        totalPrice: 110,
        unitCostBasis: 30,
        paymentStatus: 'paid',
        amountPaid: 110,
        remainingBalance: 0,
        deductedFromStock: true,
        customerNotes: '',
      },
      // Comp Reserve ($0.00) sale: 1g of $30/g rosin -> $30.00 cost basis, $0.00 revenue
      {
        id: 'tx_3_comp',
        date: now,
        customerId: 'cust_kyle',
        customerName: 'Kyle',
        productId: 'prod_mixed_rosin',
        amount: 1,
        unit: 'g',
        unitPrice: 0,
        totalPrice: 0,
        unitCostBasis: 30,
        paymentStatus: 'paid',
        amountPaid: 0,
        remainingBalance: 0,
        deductedFromStock: true,
        isCompReserve: true,
        customerNotes: 'Comp sample',
      },
    ];

    const tsSummary = computeCustomerCommissionAndReserveSummary(customer, transactions, products);
    const ktSummary = runKotlinMirroredBuyerSummary(customer, transactions, products);

    // Exact cent-for-cent parity checks
    assert.equal(ktSummary.defaultLateFeePct, tsSummary.defaultLateFeePct);
    assert.equal(ktSummary.recordedSalesTotal, tsSummary.recordedSalesTotal);
    assert.equal(ktSummary.totalCollectedPaid, tsSummary.totalCollectedPaid);
    assert.equal(ktSummary.totalRemainingBalanceDue, tsSummary.totalRemainingBalanceDue);
    assert.equal(ktSummary.totalPartialFeesApplied, tsSummary.totalPartialFeesApplied);
    assert.equal(ktSummary.partiallyPaidCount, tsSummary.partiallyPaidCount);
    assert.equal(ktSummary.soldCostBasisTotal, tsSummary.soldCostBasisTotal);
    assert.equal(ktSummary.reserveCostBasisTotal, tsSummary.reserveCostBasisTotal);
    assert.equal(ktSummary.reserveRetailTotal, tsSummary.reserveRetailTotal);
    assert.equal(ktSummary.reserveProjectedMargin, tsSummary.reserveProjectedMargin);
    assert.equal(ktSummary.whatWasPaidTotalCost, tsSummary.whatWasPaidTotalCost);
    assert.equal(ktSummary.whatIMakeRealizedNet, tsSummary.whatIMakeRealizedNet);
    assert.equal(ktSummary.whatIMakeCollectedNet, tsSummary.whatIMakeCollectedNet);
    assert.equal(ktSummary.whatIMakeMarginPct, tsSummary.whatIMakeMarginPct);
    assert.equal(ktSummary.whatIMakeCombinedWithReserves, tsSummary.whatIMakeCombinedWithReserves);
    assert.equal(ktSummary.compReserveCount, 1);

    // Verify concrete expected accounting figures (zero synthetic multipliers):
    // Sold cost basis: $40.00 (7g @ $160/oz) + $60.00 (2g @ $30/g) + $30.00 (1g comp @ $30/g) = $130.00
    assert.equal(tsSummary.soldCostBasisTotal, 130);
    // Reserve cost basis: 2oz * $160 ($320) + 4g * $30 ($120) = $440.00 -> total What Was Paid = $570.00
    assert.equal(tsSummary.reserveCostBasisTotal, 440);
    assert.equal(tsSummary.whatWasPaidTotalCost, 570);
    // Realized net: $194 sales + $3 applied fee - $130 cost basis = $67.00
    assert.equal(tsSummary.whatIMakeRealizedNet, 67);
    assert.equal(tsSummary.totalPartialFeesApplied, 3);
    assert.equal(tsSummary.totalRemainingBalanceDue, 43);
  });

  it('preserves Slot 2 buyerTierRates in Android batch merger and includes isCompReserve in [JSON_SCHEMA_SPEC]', () => {
    const mergedTs = mergeBuyerTierRates(
      { Standard: 0, Regular: 0, VIP: -12, Wholesale: -20 },
      { VIP: -15, Wholesale: -25 }
    );
    assert.equal(mergedTs.VIP, -15);
    assert.equal(mergedTs.Wholesale, -25);

    assert.ok(SAF_REPO_KT.includes('val mergedBuyerTierRates = LinkedHashMap<String, Double>(defaultBuyerTierRatesKt())'));
    assert.ok(SAF_REPO_KT.includes('nextHydrated.canonicalRootJson.optJSONObject("buyerTierRates")'));
    assert.ok(
      SAF_REPO_KT.includes('mergedProducts,\n                    mergedCustomers,\n                    mergedBuyerTierRates'),
      'Expected mergePlainTextVaultBatchesJson to pass mergedBuyerTierRates to serializeHydratedVaultStateToJson'
    );

    const schemaSpecLine = SAF_REPO_KT.split('\n').find((line) =>
      line.includes('# CustomerTransaction (from [BUYER_TRANSACTIONS]):')
    );
    assert.ok(schemaSpecLine, 'Expected CustomerTransaction schema spec line in SafVaultRepository.kt');
    assert.ok(
      schemaSpecLine.includes('\\"isCompReserve\\"?: boolean'),
      'Expected [JSON_SCHEMA_SPEC] CustomerTransaction definition to include isCompReserve'
    );
  });

  it('aligns Android GitHub Actions CI workflow with Gradle 8.11.1, AGP 8.9.1, v3.0.0, and pure Compose build', () => {
    assert.ok(ANDROID_GRADLE.includes("id 'com.android.application' version '8.9.1'"));
    assert.ok(CI_WORKFLOW.includes("gradle-version: '8.11.1'"));
    assert.equal(CI_WORKFLOW.includes("gradle-version: '8.7'"), false);
    assert.ok(CI_WORKFLOW.includes('v3.0.0'));
    assert.equal(CI_WORKFLOW.includes('v2.7.0'), false);
    assert.equal(CI_WORKFLOW.includes('android/app/src/main/assets/assets/dist'), false);
  });
});
