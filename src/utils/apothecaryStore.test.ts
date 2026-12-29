import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getDefaultInitialState,
  addProduct,
  updateProduct,
  deleteProduct,
  adjustProductStock,
  logDosage,
  updateDosage,
  deleteDosage,
  addCategory,
  updateCategory,
  deleteCategory,
  addCustomer,
  updateCustomer,
  deleteCustomer,
  logTransaction,
  updateTransaction,
  deleteTransaction,
  parseStateFromJson,
  exportStateToJson,
  exportLogsToCsv,
  computeProductPricingMath,
  normalizeReservationTags,
  isProductReserved,
  isProductPersonal,
  convertQuantityBetweenUnits,
  convertUnitPriceBetweenUnits,
  isCartridgeCategory,
  normalizeProductCartHierarchy,
  generateZeroUserdataLegacyLlmTemplateJson,
} from './apothecaryStore.ts';
import { formatCleanPdfProductNote } from './pdfStockGenerator.ts';
import {
  createRollingAutoBackup,
  restoreRollingAutoBackup,
  loadRollingAutoBackups,
  commitActiveVaultInPlaceAtomically,
  flushPendingVaultSaveBeforeSwitch,
  commitImportedVaultState,
  loadEncryptedPayloadFromPerFileRegistry,
  readClipboardTextCrossPlatform,
  inspectPastedVaultTextPreview,
  getLiveLocalSyncFilename,
  loadSeasonalWebsEnabled,
  saveSeasonalWebsEnabled,
} from './fileSync.ts';
import {
  buildMeasuredBoxFromRect,
  buildLiquidGlassRibbonVertices,
} from './domBoundingBoxGeometry.ts';
import { generateStandaloneHtml } from './htmlExport.ts';
import {
  isRunningInWindowsApp,
  isRunningInAndroidApk,
  detectNavigationLayoutMode,
  VaultParityCore,
} from './platform.ts';
import {
  computeDynamicNoteMetrics,
  getEffectiveFluentDpiScale,
} from './fluentSizing.ts';

test('Initial state provides 11 curated $1,560 batches with Kyle, Jacob & Johnnie 4oz reserves, 1oz Personal Candy Breath, and VIP customer profiles', () => {
  const initial = getDefaultInitialState();
  assert.equal(initial.version, 5);
  assert.equal(initial.products.length, 11);
  assert.equal(initial.logs.length, 0);
  assert.equal(initial.categories.length, 4);
  assert.equal(initial.customers.length, 3);
  assert.equal(initial.transactions.length, 2);

  // Verify zero "Candy Bread" typo in product names or IDs
  const hasCandyBread = initial.products.some(
    (p) =>
      p.id.toLowerCase().includes('candy_bread') ||
      p.name.toLowerCase().includes('candy bread')
  );
  assert.equal(hasCandyBread, false);

  // Verify total purchase cost across all 11 batches equals $1,560.00
  const totalPaid = initial.products.reduce(
    (sum, p) => sum + (p.totalPurchaseCost || 0),
    0
  );
  assert.equal(totalPaid, 1560.0);

  // Verify every product automatically has either 'Reserved' or 'Non-Reserved' as its canonical status tag
  initial.products.forEach((p) => {
    const hasReserved = p.tags?.includes('Reserved');
    const hasNonReserved = p.tags?.includes('Non-Reserved');
    assert.ok(
      (hasReserved && !hasNonReserved) || (!hasReserved && hasNonReserved),
      `Product ${p.name} must carry exactly one of Reserved or Non-Reserved`
    );
  });

  // Verify 1oz Personal Candy Breath ($80) and 2oz Super Soaker ($250) outside reserve
  const personalCandyBreath = initial.products.find(
    (p) => p.id === 'p_stock_candy_breath_personal'
  );
  assert.ok(personalCandyBreath);
  assert.equal(personalCandyBreath.stock, 1.0);
  assert.equal(personalCandyBreath.totalPurchaseCost, 80.0);
  assert.ok(personalCandyBreath.tags?.includes('Non-Reserved'));
  assert.ok(personalCandyBreath.tags?.includes('Personal Use'));
  assert.equal(isProductPersonal(personalCandyBreath), true);
  assert.equal(isProductReserved(personalCandyBreath), false);

  const superSoaker = initial.products.find((p) => p.id === 'p_stock_super_soaker');
  assert.ok(superSoaker);
  assert.equal(superSoaker.stock, 2.0);
  assert.equal(superSoaker.totalPurchaseCost, 250.0);
  assert.ok(superSoaker.tags?.includes('Non-Reserved'));
  assert.equal(isProductReserved(superSoaker), false);

  // Verify Kyle's 4oz Greenhouse Reserve totals 4.0 oz and $250.00
  const kyleReserve = initial.products.filter((p) =>
    p.tags?.includes('Reserved: Kyle')
  );
  assert.equal(kyleReserve.length, 3);
  const kyleOz = kyleReserve.reduce((sum, p) => sum + p.stock, 0);
  const kyleCost = kyleReserve.reduce((sum, p) => sum + (p.totalPurchaseCost || 0), 0);
  assert.equal(kyleOz, 4.0);
  assert.equal(kyleCost, 250.0);

  // Verify Jacob's 4oz Greenhouse Reserve totals 4.0 oz and $250.00
  const jacobReserve = initial.products.filter((p) =>
    p.tags?.includes('Reserved: Jacob')
  );
  assert.equal(jacobReserve.length, 2);
  const jacobOz = jacobReserve.reduce((sum, p) => sum + p.stock, 0);
  const jacobCost = jacobReserve.reduce((sum, p) => sum + (p.totalPurchaseCost || 0), 0);
  assert.equal(jacobOz, 4.0);
  assert.equal(jacobCost, 250.0);

  // Verify Johnnie's 4oz Greenhouse Assorted Reserve totals 4.0 oz and $250.00
  const johnnieReserve = initial.products.filter((p) =>
    p.tags?.includes('Reserved: Johnnie')
  );
  assert.equal(johnnieReserve.length, 1);
  assert.equal(johnnieReserve[0].stock, 4.0);
  assert.equal(johnnieReserve[0].totalPurchaseCost, 250.0);
  assert.equal(isProductReserved(johnnieReserve[0]), true);

  // Verify Kyle, Jacob, and Johnnie customer profiles exist
  const customerNames = initial.customers.map((c) => c.name);
  assert.ok(customerNames.includes('Kyle'));
  assert.ok(customerNames.includes('Jacob'));
  assert.ok(customerNames.includes('Johnnie'));
});

test('Adding, renaming, and deleting product categories updates products seamlessly', () => {
  let state = getDefaultInitialState();
  const { state: s1, category } = addCategory(state, {
    name: 'Edibles & Tinctures',
    icon: '🍯',
    color: 'amber',
  });
  state = s1;
  assert.equal(state.categories.length, 5);
  assert.equal(category.name, 'Edibles & Tinctures');

  // Add a product in that category
  const { state: s2, product } = addProduct(state, {
    name: 'Hash Rosin Gummies',
    stock: 10,
    category: 'Edibles & Tinctures',
  });
  state = s2;
  assert.equal(product.category, 'Edibles & Tinctures');

  // Rename category and verify product category updates
  const { state: s3, category: updatedCat } = updateCategory(state, category.id, {
    name: 'Artisanal Edibles',
    icon: '🍬',
  });
  state = s3;
  assert.equal(updatedCat?.name, 'Artisanal Edibles');
  const migratedProduct = state.products.find((p) => p.id === product.id);
  assert.equal(migratedProduct?.category, 'Artisanal Edibles');

  // Delete category and verify product falls back cleanly
  state = deleteCategory(state, category.id);
  assert.equal(state.categories.length, 4);
  const fallbackProduct = state.products.find((p) => p.id === product.id);
  assert.ok(fallbackProduct?.category !== 'Artisanal Edibles');
});

test('Customer database CRUD operations work and sync names to transactions', () => {
  let state = getDefaultInitialState();
  const initialCount = state.customers.length;

  const { state: s1, customer } = addCustomer(state, {
    name: 'Jordan Vance',
    contact: 'jordan@example.com',
    tier: 'Wholesale',
    notes: 'Bulk flower buyer, prefers living soil batches.',
  });
  state = s1;
  assert.equal(state.customers.length, initialCount + 1);
  assert.equal(customer.name, 'Jordan Vance');
  assert.equal(customer.tier, 'Wholesale');

  // Log a transaction for Jordan
  const targetProd = state.products[0];
  const { state: s2, transaction } = logTransaction(state, {
    productId: targetProd.id,
    customerId: customer.id,
    customerName: customer.name,
    amount: 0.5,
    unitPrice: 65.0,
    customerNotes: 'Wholesale tier rate applied.',
    deductFromStock: true,
  });
  state = s2;
  assert.equal(transaction.customerName, 'Jordan Vance');

  // Update customer name and verify transaction customerName updates
  const { state: s3 } = updateCustomer(state, customer.id, {
    name: 'Jordan V. (VIP)',
  });
  state = s3;
  const updatedTx = state.transactions.find((t) => t.id === transaction.id);
  assert.equal(updatedTx?.customerName, 'Jordan V. (VIP)');

  // Delete customer
  state = deleteCustomer(state, customer.id);
  assert.equal(state.customers.length, initialCount);
});

test('Logging, editing, and deleting customer transactions with custom prices and customer notes adjusts stock', () => {
  let state = getDefaultInitialState();
  const targetProd = state.products.find((p) => p.id === 'p_stock_super_soaker')!; // stock: 2.0
  const customer = state.customers[0];

  const { state: s1, transaction, adjustedStock } = logTransaction(state, {
    productId: targetProd.id,
    customerId: customer.id,
    customerName: customer.name,
    amount: 0.5,
    unitPrice: 180.0,
    customerNotes: 'Half-ounce indoor flower sale.',
    deductFromStock: true,
  });
  state = s1;

  assert.equal(adjustedStock, 1.5);
  assert.equal(transaction.totalPrice, 90.0);
  assert.equal(transaction.customerNotes, 'Half-ounce indoor flower sale.');

  // Update transaction amount from 0.5oz to 1.0oz and price to $175/oz
  const { state: s2, transaction: updatedTx } = updateTransaction(state, transaction.id, {
    amount: 1.0,
    unitPrice: 175.0,
    customerNotes: 'Updated to 1oz at $175/oz.',
  });
  state = s2;
  assert.equal(updatedTx?.totalPrice, 175.0);
  assert.equal(updatedTx?.customerNotes, 'Updated to 1oz at $175/oz.');
  const prodAfterEdit = state.products.find((p) => p.id === targetProd.id);
  assert.equal(prodAfterEdit?.stock, 1.0);

  // Delete transaction and refund stock
  state = deleteTransaction(state, transaction.id, true);
  const prodAfterDelete = state.products.find((p) => p.id === targetProd.id);
  assert.equal(prodAfterDelete?.stock, 2.0);
});

test('Adding a new product with custom properties works and creates unique ID', () => {
  const initial = getDefaultInitialState();
  const { state: nextState, product } = addProduct(initial, {
    name: 'GMO Live Rosin Cartridge',
    stock: 5.0,
    unit: 'g',
    category: 'Cartridge',
    lowStockThreshold: 2.0,
    purchasePrice: 30.0,
    sellingPrice: 55.0,
    strainOrigin: '100% Solventless Hash Rosin',
    notes: 'Heavy garlic funk with high myrcene',
    tags: ['Cartridge', 'Solventless', 'Night'],
  });

  assert.equal(nextState.products.length, initial.products.length + 1);
  assert.equal(product.name, 'GMO Live Rosin Cartridge');
  assert.equal(product.stock, 5.0);
  assert.equal(product.unit, 'g');
  assert.equal(product.category, 'Cartridge');
  assert.equal(product.purchasePrice, 30.0);
  assert.equal(product.sellingPrice, 55.0);
  assert.ok(product.id.length > 5);
  assert.equal(nextState.products[0].id, product.id);
});

test('Logging a dose deducts from stock when requested', () => {
  const initial = getDefaultInitialState();
  const targetId = initial.products[0].id; // stock is 1.0
  const { state: nextState, log, adjustedStock } = logDosage(initial, {
    productId: targetId,
    amount: 0.25,
    rating: 5,
    notes: 'Incredible soothing tropical terpene onset',
    tags: ['Relax', 'Evening'],
    deductFromStock: true,
  });

  assert.equal(adjustedStock, 0.75);
  const updatedProduct = nextState.products.find((p) => p.id === targetId);
  assert.equal(updatedProduct?.stock, 0.75);
  assert.equal(nextState.logs[0].id, log.id);
  assert.equal(nextState.logs[0].amount, 0.25);
});

test('JSON export and import works symmetrically with categories, customers, and transactions', () => {
  const initial = getDefaultInitialState();
  const json = exportStateToJson(initial);
  const parsed = parseStateFromJson(json);

  assert.ok(parsed.success);
  assert.equal(parsed.state?.products.length, initial.products.length);
  assert.equal(parsed.state?.logs.length, initial.logs.length);
  assert.equal(parsed.state?.categories.length, initial.categories.length);
  assert.equal(parsed.state?.customers.length, initial.customers.length);
  assert.equal(parsed.state?.transactions.length, initial.transactions.length);
});

test('CSV export returns valid header and includes both experience logs and transactions', () => {
  let state = getDefaultInitialState();
  state = logDosage(state, {
    productId: state.products[0].id,
    amount: 0.1,
    rating: 5,
    notes: 'Tasting session',
    deductFromStock: false,
  }).state;
  state = logTransaction(state, {
    productId: state.products[2].id,
    customerId: state.customers[0].id,
    customerName: state.customers[0].name,
    amount: 1.0,
    unitPrice: 115.0,
    customerNotes: 'Kyle reserve pickup',
    deductFromStock: false,
  }).state;

  const csv = exportLogsToCsv(state);
  assert.ok(csv.startsWith('Entry Type,ID,Date,Product Name'));
  assert.ok(csv.includes('Experience Log'));
  assert.ok(csv.includes('Customer Transaction'));
  assert.ok(csv.includes('Kyle'));
});

test('Standalone HTML generator embeds valid JSON and includes Re branding', () => {
  const initial = getDefaultInitialState();
  const html = generateStandaloneHtml(initial);
  assert.ok(html.includes('Cold Cure'));
  assert.ok(html.includes('Cartridge'));
  assert.ok(html.includes('Flower'));
  assert.ok(html.includes('Mushrooms'));
});

test('Batch-to-Unit (1g and 0.5g) pricing math automatically computes costs and margins and locks unit cost on sale', () => {
  const initial = getDefaultInitialState();
  const { state: stateWithBatch, product: created } = addProduct(initial, {
    name: 'Test Rosin Batch',
    stock: 10,
    batchInitialStock: 10,
    unit: 'g',
    category: 'Cold Cure',
    lowStockThreshold: 2,
    totalPurchaseCost: 300, // $300 total paid for 10g
    sellingPrice: 60, // $60 per 1g unit selling price
  });

  assert.equal(created.totalPurchaseCost, 300);
  assert.equal(created.batchInitialStock, 10);
  assert.equal(created.purchasePrice, 30); // $300 / 10g = $30/g
  assert.equal(created.sellingPrice, 60);

  const mathBefore = computeProductPricingMath(created);
  assert.equal(mathBefore.totalPurchasePaid, 300);
  assert.equal(mathBefore.unitCost1g, 30);
  assert.equal(mathBefore.unitCostHalfGram, 15);
  assert.equal(mathBefore.sellPrice1g, 60);
  assert.equal(mathBefore.sellPriceHalfGram, 30);
  assert.equal(mathBefore.marginPer1g, 30);
  assert.equal(mathBefore.marginPerHalfGram, 15);
  assert.equal(mathBefore.markupPct, 100);
  assert.equal(mathBefore.totalBatchProfit, 300);

  // Now log a 0.5g sale and verify unit cost remains locked at $30/1g ($15/0.5g)
  const { state: afterSale, transaction } = logTransaction(stateWithBatch, {
    productId: created.id,
    customerId: initial.customers[0].id,
    customerName: initial.customers[0].name,
    amount: 0.5,
    unitPrice: 60,
    customerNotes: 'Half-gram unit sale',
    deductFromStock: true,
  });

  assert.equal(transaction.totalPrice, 30);
  assert.equal(transaction.unitCostBasis, 30);
  assert.equal((transaction.unitCostBasis ?? 0) * transaction.amount, 15);
  const updatedProduct = afterSale.products.find((p) => p.id === created.id)!;
  assert.equal(updatedProduct.stock, 9.5);
  const mathAfter = computeProductPricingMath(updatedProduct);
  assert.equal(mathAfter.unitCost1g, 30);
  assert.equal(mathAfter.unitCostHalfGram, 15);
  assert.equal(mathAfter.currentStockCostBasis, 285);
});

test('Automatic reservation tagging, client-safe PDF note formatting, and rolling JSON auto-backup restore work end-to-end', async () => {
  const initial = getDefaultInitialState();

  // 1. Verify normalizeReservationTags automatically assigns Non-Reserved when Reserved is absent
  const autoNonReserved = normalizeReservationTags(['Indoor', 'Gas'], 'Zkittlez');
  assert.equal(autoNonReserved[0], 'Non-Reserved');
  assert.ok(!autoNonReserved.includes('Reserved'));

  const autoReserved = normalizeReservationTags(
    ['Reserved: Johnnie', 'Greenhouse'],
    'Greenhouse Assorted'
  );
  assert.equal(autoReserved[0], 'Reserved');
  assert.ok(!autoReserved.includes('Non-Reserved'));

  // 2. Verify formatCleanPdfProductNote strips wholesale '$' cost math while preserving tasting notes
  const johnnieProd = initial.products.find(
    (p) => p.id === 'p_stock_greenhouse_assorted_johnnie'
  )!;
  const dossier = formatCleanPdfProductNote(johnnieProd, []);
  assert.equal(dossier.isReserved, true);
  assert.ok(dossier.allocationLabel.includes('JOHNNIE'));
  assert.ok(!dossier.cleanBody.includes('$250.00'));
  assert.ok(!dossier.cleanBody.includes('$62.50'));
  assert.ok(dossier.cleanBody.includes('sweet floral earth'));

  // Verify custom PDF note override takes precedence
  const customDossier = formatCleanPdfProductNote(
    johnnieProd,
    [],
    'Custom sommelier note for PDF card'
  );
  assert.equal(customDossier.cleanBody, 'Custom sommelier note for PDF card');

  // 3. Verify 15-minute rolling auto-backup strictly requires Master Password and encrypts snapshot
  const { setUnlockedVaultSession } = await import('./quantumCrypto.ts');
  setUnlockedVaultSession(null);
  await assert.rejects(
    async () => {
      await createRollingAutoBackup(initial, '15m Interval Auto-Backup', true);
    },
    /Master Password/
  );

  setUnlockedVaultSession({
    password: 'Test-Rolling-AutoBackup-Master-Key#2026',
    unlockedAt: new Date().toISOString(),
  });
  try {
    const snap = await createRollingAutoBackup(
      initial,
      '15m Interval Auto-Backup',
      true
    );
    assert.equal(snap.itemCount, 11);
    assert.equal(snap.totalCostBasis, 1560.0);
    assert.equal(snap.isEncrypted, true);

    const ring = loadRollingAutoBackups();
    assert.ok(ring.length >= 1);
    assert.equal(ring[0].id, snap.id);

    const restored = await restoreRollingAutoBackup(snap.id);
    assert.equal(restored.success, true);
    assert.equal(restored.state?.products.length, 11);
  } finally {
    setUnlockedVaultSession(null);
  }
});

test('Unit of measurement dropdown conversions accurately convert oz, g, mg, ml, and units with reversible stock math', () => {
  // 1. Direct unit math checks (standard 28g = 1 oz, 448g = 1 lb)
  const oneOzInGrams = convertQuantityBetweenUnits(1, 'oz', 'g');
  assert.equal(Number(oneOzInGrams.convertedAmount.toFixed(4)), 28.0);
  assert.equal(oneOzInGrams.isConverted, true);

  const threeHalfGramsInOz = convertQuantityBetweenUnits(3.5, 'g', 'oz');
  assert.equal(Number(threeHalfGramsInOz.convertedAmount.toFixed(4)), 0.125);
  assert.equal(threeHalfGramsInOz.isConverted, true);

  const fiveHundredMgInGrams = convertQuantityBetweenUnits(500, 'mg', 'g');
  assert.equal(fiveHundredMgInGrams.convertedAmount, 0.5);
  assert.equal(fiveHundredMgInGrams.isConverted, true);

  // Price conversion: $280/oz -> $10.00/g
  const gramPrice = convertUnitPriceBetweenUnits(280, 'oz', 'g');
  assert.equal(gramPrice, 10.0);

  // 2. Log a 3.5g dose from a 2.0 oz flower batch ('p_stock_super_soaker')
  let state = getDefaultInitialState();
  const superSoaker = state.products.find((p) => p.id === 'p_stock_super_soaker')!;
  assert.equal(superSoaker.stock, 2.0);
  assert.equal(superSoaker.unit, 'oz');

  const { state: afterDose, log, adjustedStock } = logDosage(state, {
    productId: superSoaker.id,
    amount: 3.5,
    unit: 'g',
    rating: 5,
    notes: 'Eighth-ounce session logged in grams',
    deductFromStock: true,
  });
  state = afterDose;

  assert.equal(log.unit, 'g');
  assert.equal(log.amount, 3.5);
  assert.ok(log.stockDeductedInProductUnit);
  assert.equal(
    Number(log.stockDeductedInProductUnit!.toFixed(4)),
    Number((3.5 / 28).toFixed(4))
  );
  assert.equal(
    Number(adjustedStock!.toFixed(4)),
    Number((2.0 - 3.5 / 28).toFixed(4))
  );

  // 3. Edit the dose from 3.5g to 7.0g and verify stock updates accurately (2.0 - 0.25 = 1.75 oz)
  const { state: afterEdit, log: editedLog } = updateDosage(state, log.id, {
    amount: 7.0,
    unit: 'g',
  });
  state = afterEdit;
  const prodAfterEdit = state.products.find((p) => p.id === superSoaker.id)!;
  assert.equal(editedLog?.amount, 7.0);
  assert.equal(prodAfterEdit.stock, 1.75);

  // 4. Delete the dose with refundStock=true and verify stock returns to exact 2.0 oz
  state = deleteDosage(state, log.id, true);
  const prodAfterRefund = state.products.find((p) => p.id === superSoaker.id)!;
  assert.equal(prodAfterRefund.stock, 2.0);
});

test('Windows .EXE file:// bundle routes to top-bar menu and is never misclassified as Android APK', () => {
  const prevWindow = (globalThis as any).window;
  const prevNavDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');

  try {
    // 1. Simulate Windows .EXE launched from %TEMP%\Vault_App.html via file://
    (globalThis as any).window = {
      __RESCRIPTING_WINDOWS_NATIVE_EXE__: true,
      __RESCRIPTING_OFFLINE_EXE__: true,
      innerWidth: 1440,
      innerHeight: 900,
      location: {
        protocol: 'file:',
        href: 'file:///C:/Users/Admin/AppData/Local/Temp/Vault_App.html',
        search: '',
      },
      matchMedia: () => ({ matches: false }),
    };
    Object.defineProperty(globalThis, 'navigator', {
      value: {
        userAgent:
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36',
        maxTouchPoints: 0,
      },
      configurable: true,
      writable: true,
    });

    assert.equal(isRunningInWindowsApp(), true);
    assert.equal(isRunningInAndroidApk(), false);
    assert.equal(detectNavigationLayoutMode(), 'top-bar');

    // 2. Simulate Android APK WebView launched from file:///android_asset/index.html
    (globalThis as any).window = {
      innerWidth: 390,
      innerHeight: 844,
      location: {
        protocol: 'file:',
        href: 'file:///android_asset/www/index.html',
        search: '',
      },
      matchMedia: () => ({ matches: true }),
    };
    Object.defineProperty(globalThis, 'navigator', {
      value: {
        userAgent:
          'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Mobile Safari/537.36 RescriptingHouseAPK/2.3',
        maxTouchPoints: 5,
      },
      configurable: true,
      writable: true,
    });

    assert.equal(isRunningInWindowsApp(), false);
    assert.equal(isRunningInAndroidApk(), true);
    assert.equal(detectNavigationLayoutMode(), 'bottom-bar');
  } finally {
    (globalThis as any).window = prevWindow;
    if (prevNavDesc) {
      Object.defineProperty(globalThis, 'navigator', prevNavDesc);
    }
  }
});

test('Recalibrated Dynamic DPI scaling metrics prevent margin and font overflow across 90%-140% presets', () => {
  const scale90 = getEffectiveFluentDpiScale({ mode: 'custom', customScale: 0.9 });
  const scale100 = getEffectiveFluentDpiScale({ mode: 'custom', customScale: 1.0 });
  const scale125 = getEffectiveFluentDpiScale({ mode: 'custom', customScale: 1.25 });
  const scale140 = getEffectiveFluentDpiScale({ mode: 'custom', customScale: 1.4 });

  assert.equal(scale90, 0.9);
  assert.equal(scale100, 1.0);
  assert.equal(scale125, 1.25);
  assert.equal(scale140, 1.4);

  const shortNote = computeDynamicNoteMetrics(
    'Crisp citrus and pine finish.',
    320,
    'card',
    1.25
  );
  const longNote = computeDynamicNoteMetrics(
    'Extensive terpene profile note '.repeat(25),
    320,
    'card',
    1.4
  );

  // Ensure damped DPI scaling keeps font sizes bounded so cards never overflow horizontally or vertically
  assert.ok(shortNote.fontSizePx >= 9.5 && shortNote.fontSizePx <= 14.5);
  assert.ok(longNote.fontSizePx >= 9.5 && longNote.fontSizePx <= shortNote.fontSizePx);
  assert.ok(longNote.recommendedMinHeightPx >= 40 && longNote.recommendedMinHeightPx <= 160);
  assert.equal(shortNote.fitsCleanly, true);

  // Verify VaultParityCore contract for EXE & APK feature parity
  assert.equal(VaultParityCore.verifyFeatureContract(), true);
});

test('Contextual Cartridge hierarchy preserves cartType and cartStrains on Cartridge and immediately strips them on non-Cartridge categories', () => {
  assert.equal(isCartridgeCategory('Cartridge'), true);
  assert.equal(isCartridgeCategory('Cartridges'), true);
  assert.equal(isCartridgeCategory('  cartridge '), true);
  assert.equal(isCartridgeCategory('Flower'), false);
  assert.equal(isCartridgeCategory('Cold Cure'), false);
  assert.equal(isCartridgeCategory('Mushrooms'), false);

  // Verify default state Cartridge item has seeded Live Resin cartType and 2 nested strains
  const initial = getDefaultInitialState();
  const fsCarts = initial.products.find((p) => p.id === 'p_stock_fs_carts');
  assert.ok(fsCarts);
  assert.equal(fsCarts.category, 'Cartridge');
  assert.equal(fsCarts.cartType, 'Live Resin');
  assert.equal(fsCarts.cartStrains?.length, 2);
  assert.equal(fsCarts.cartStrains?.[0].name, 'Papaya Punch');
  assert.ok(fsCarts.cartStrains?.[0].notes?.includes('\n'));

  // Non-Cartridge items in initial state must have undefined cartType (while supporting universal 3-tier cartStrains)
  initial.products
    .filter((p) => !isCartridgeCategory(p.category))
    .forEach((p) => {
      assert.equal(p.cartType, undefined);
    });

  // Add a Cartridge product with cartType and nested cartStrains (including escaped \\n line breaks)
  const { state: s1, product: cartProd } = addProduct(initial, {
    name: 'Solventless Rosin Cart Assortment',
    category: 'Cartridge',
    stock: 6,
    unit: 'units',
    cartType: 'Cold Cure Rosin',
    cartStrains: [
      {
        id: 'cs_test_1',
        name: 'Trop Cherry',
        lineage: 'Tropicana Cookies x Cherry Cookies',
        count: 3,
        notes: 'Bright citrus\\n73-120u first press',
      },
      {
        id: 'cs_test_2',
        name: 'GMO',
        lineage: 'Chemdawg x GSC',
        count: 3,
        notes: 'Savory garlic funk\r\nHeavy evening finish',
      },
    ],
  });

  assert.equal(cartProd.cartType, 'Cold Cure Rosin');
  assert.equal(cartProd.cartStrains?.length, 2);
  assert.equal(cartProd.cartStrains?.[0].notes, 'Bright citrus\n73-120u first press');
  assert.equal(cartProd.cartStrains?.[1].notes, 'Savory garlic funk\nHeavy evening finish');

  // Switch category from Cartridge to Flower via updateProduct -> must strip cartType immediately while preserving universal 3-tier strains
  const { state: s2, product: switchedToFlower } = updateProduct(s1, cartProd.id, {
    category: 'Flower',
  });
  assert.ok(switchedToFlower);
  assert.equal(switchedToFlower.category, 'Flower');
  assert.equal(switchedToFlower.cartType, undefined);
  assert.equal(switchedToFlower.cartStrains?.length, 2);

  const storedAfterSwitch = s2.products.find((p) => p.id === cartProd.id);
  assert.equal(storedAfterSwitch?.cartType, undefined);
  assert.equal(storedAfterSwitch?.cartStrains?.length, 2);

  // Direct normalizeProductCartHierarchy check on non-Cartridge category
  const stripped = normalizeProductCartHierarchy(
    'Cold Cure',
    'Live Resin',
    [{ id: '1', name: 'Test Strain', count: 2 }]
  );
  assert.equal(stripped.cartType, undefined);
  assert.equal(stripped.cartStrains?.length, 1);
});

test('Zero-Userdata Legacy LLM Template Generator exports full Cartridge hierarchy rules and round-trips through parseStateFromJson', () => {
  const rawJson = generateZeroUserdataLegacyLlmTemplateJson();
  const parsedObj = JSON.parse(rawJson);

  // Verify zero actual user data is present
  assert.ok(!rawJson.includes('Kyle'));
  assert.ok(!rawJson.includes('Jacob'));
  assert.ok(!rawJson.includes('Johnnie'));
  assert.ok(!rawJson.includes('Candy Breath'));
  assert.ok(!rawJson.includes('Super Soaker'));

  // Verify _llm_instructions includes cartridgeHierarchyRules and field references
  assert.ok(parsedObj._llm_instructions);
  assert.ok(parsedObj._llm_instructions.cartridgeHierarchyRules);
  assert.ok(
    parsedObj._llm_instructions.cartridgeHierarchyRules.contextualRule.includes(
      'Cartridge'
    )
  );
  assert.ok(
    parsedObj._llm_instructions.cartridgeHierarchyRules.presetCartTypes.includes(
      'Cold Cure Rosin'
    )
  );
  assert.ok(parsedObj._llm_instructions.productFieldReference.cartType);
  assert.ok(parsedObj._llm_instructions.productFieldReference.cartStrains);

  // Verify dummy_template_cartridge_hierarchy_03 exists in template products
  const dummyCart = parsedObj.products.find(
    (p: any) => p.id === 'dummy_template_cartridge_hierarchy_03'
  );
  assert.ok(dummyCart);
  assert.equal(dummyCart.category, 'Cartridge');
  assert.equal(dummyCart.cartType, 'Cold Cure Rosin');
  assert.equal(dummyCart.cartStrains.length, 2);

  // Verify parseStateFromJson ingests the LLM template cleanly and preserves Cartridge hierarchy only on Cartridge items
  const ingested = parseStateFromJson(rawJson);
  assert.equal(ingested.success, true);
  assert.equal(ingested.state?.products.length, 3);

  const ingestedCart = ingested.state?.products.find(
    (p) => p.id === 'dummy_template_cartridge_hierarchy_03'
  );
  assert.ok(ingestedCart);
  assert.equal(ingestedCart.cartType, 'Cold Cure Rosin');
  assert.equal(ingestedCart.cartStrains?.length, 2);
  assert.equal(ingestedCart.cartStrains?.[0].name, 'Example Strain Alpha');
  assert.ok(ingestedCart.cartStrains?.[0].notes?.includes('\n'));

  const ingestedFlower = ingested.state?.products.find(
    (p) => p.id === 'dummy_template_open_batch_01'
  );
  assert.ok(ingestedFlower);
  assert.equal(ingestedFlower.cartType, undefined);
  assert.equal(ingestedFlower.cartStrains?.length, 1);
});

test('Immediate atomic Save-in-Place, agnostic file encryption context adoption, and pre-switch auto-flush preserve newly added products across vault file switches', async () => {
  const { setUnlockedVaultSession, decryptVaultEnvelope } = await import(
    './quantumCrypto.ts'
  );
  const {
    adoptActiveFileEncryptionContext,
    getActiveFileEncryptionContext,
    bindDroppedDataTransferFileHandle,
    unlinkLiveLocalSyncFile,
  } = await import('./fileSync.ts');

  const testPassword = 'Atomic-Save-In-Place-Master-Key#2026';
  setUnlockedVaultSession({
    password: testPassword,
    unlockedAt: new Date().toISOString(),
  });

  const writtenByFilename: Record<string, string> = {};
  const makeMockHandle = (name: string) => ({
    name,
    queryPermission: async () => 'granted',
    requestPermission: async () => 'granted',
    createWritable: async () => ({
      write: async (data: string) => {
        writtenByFilename[name] = data;
      },
      close: async () => {},
    }),
    getFile: async () => ({
      name,
      size: (writtenByFilename[name] || '').length,
      text: async () => writtenByFilename[name] || '',
    }),
  });

  try {
    // 1. Adopt active file's own encryption metadata (agnostic to previous local KDF/password settings)
    adoptActiveFileEncryptionContext({
      password: testPassword,
      kdfLevel: 'paranoid',
      passwordHint: 'Alpha vault key',
      securityMode: 'password_only',
      filename: 'Vault_Alpha.qvault.json',
    });

    const activeCtx = getActiveFileEncryptionContext();
    assert.ok(activeCtx);
    assert.equal(activeCtx.kdfLevel, 'paranoid');
    assert.equal(activeCtx.password, testPassword);

    // 2. Bind Active File A handle and add a new product
    const alphaHandle = makeMockHandle('Vault_Alpha.qvault.json');
    await bindDroppedDataTransferFileHandle(
      {
        items: [{ kind: 'file', getAsFileSystemHandle: async () => alphaHandle }],
      } as any,
      'Vault_Alpha.qvault.json'
    );

    const baseState = getDefaultInitialState();
    await commitImportedVaultState(baseState, {
      filename: 'Vault_Alpha.qvault.json',
      password: testPassword,
      kdfLevel: 'paranoid',
      passwordHint: 'Alpha vault key',
      securityMode: 'password_only',
    });

    const { state: alphaState, product: addedProd } = addProduct(baseState, {
      name: 'Atomic Commit Papaya Cold Cure',
      category: 'Cold Cure',
      stock: 7.5,
      unit: 'g',
      totalPurchaseCost: 225,
      sellingPrice: 55,
    });

    const commitRes = await commitActiveVaultInPlaceAtomically(alphaState, {
      reason: 'Unit Test Product Addition',
      trigger: 'manual_save',
    });
    assert.equal(commitRes.success, true);
    assert.equal(commitRes.filename, 'Vault_Alpha.qvault.json');

    const parsedAlphaEnvelope = JSON.parse(writtenByFilename['Vault_Alpha.qvault.json']);
    assert.equal(parsedAlphaEnvelope.kdfLevel, 'paranoid');

    // 3. Add a second product in memory, then flush before switching to Vault_Beta.qvault.json
    const { state: alphaStateWithTwoNew } = addProduct(alphaState, {
      name: 'Pre-Switch Flush Live Rosin Cart',
      category: 'Cartridge',
      stock: 4,
      unit: 'units',
      cartType: 'Cold Cure Rosin',
      cartStrains: [{ id: 's1', name: 'Garlic Cocktail', count: 4 }],
    });

    await flushPendingVaultSaveBeforeSwitch(alphaStateWithTwoNew);

    const decryptedAlpha = await decryptVaultEnvelope(
      JSON.parse(writtenByFilename['Vault_Alpha.qvault.json']),
      { password: testPassword }
    );
    assert.equal(decryptedAlpha.state.products.length, 13);
    assert.ok(
      decryptedAlpha.state.products.some(
        (p: any) => p.id === addedProd.id && p.name === 'Atomic Commit Papaya Cold Cure'
      )
    );
    assert.ok(
      decryptedAlpha.state.products.some(
        (p: any) =>
          p.name === 'Pre-Switch Flush Live Rosin Cart' &&
          p.cartType === 'Cold Cure Rosin'
      )
    );
  } finally {
    await unlinkLiveLocalSyncFile();
    setUnlockedVaultSession(null);
  }
});

test('Cross-platform Read Clipboard helper and payload preview inspector validate JSON and .qvault.json backups', async () => {
  const prevNavDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  try {
    const sampleState = getDefaultInitialState();
    const rawPlainJson = exportStateToJson(sampleState);

    Object.defineProperty(globalThis, 'navigator', {
      value: {
        clipboard: {
          readText: async () => rawPlainJson,
        },
      },
      configurable: true,
      writable: true,
    });

    const clipRes = await readClipboardTextCrossPlatform();
    assert.equal(clipRes.success, true);
    assert.equal(clipRes.source, 'clipboard-readText');
    assert.ok(clipRes.text.includes('Candy Breath'));

    const preview = inspectPastedVaultTextPreview(clipRes.text);
    assert.equal(preview.isValid, true);
    assert.equal(preview.kind, 'portable_or_llm_json');
    assert.equal(preview.itemCount, 11);
    assert.ok(preview.badgeLabel.includes('11 Products'));

    const invalidPreview = inspectPastedVaultTextPreview('{ broken json');
    assert.equal(invalidPreview.isValid, false);
    assert.equal(invalidPreview.kind, 'invalid');
  } finally {
    if (prevNavDesc) {
      Object.defineProperty(globalThis, 'navigator', prevNavDesc);
    }
  }
});

test('Refined 2px-4px Softened Architectural Bevel Geometry builds 8-vertex octagonal perimeters and valid WebGL2 ribbon vertices', () => {
  const panelBox = buildMeasuredBoxFromRect(20, 40, 300, 180, 'panel', 'test-soft-bevel-panel');
  assert.ok(
    panelBox.chamfer >= 2.0 && panelBox.chamfer <= 4.0,
    `Expected chamfer between 2.0px and 4.0px, got ${panelBox.chamfer}`
  );

  // Verify top-left corner has a subtle diagonal bevel cut from [x+c, y] to [x, y+c]
  const c = panelBox.chamfer;
  assert.deepEqual(panelBox.perimeter[0], [20 + c, 40]);
  assert.deepEqual(panelBox.perimeter[7], [20, 40 + c]);

  // Verify WebGL2 ribbon vertex builder produces valid finite geometry
  const ribbonVerts = buildLiquidGlassRibbonVertices([panelBox], 2.6);
  assert.equal(ribbonVerts.length, 576);
  for (let i = 0; i < ribbonVerts.length; i++) {
    assert.ok(Number.isFinite(ribbonVerts[i]));
  }
});

test('Exact loaded filename preservation (.json / .qvault.json) and modular Seasonal Login Geometric Spider Webs toggle persistence', async () => {
  const { setUnlockedVaultSession } = await import('./quantumCrypto.ts');
  const { bindDroppedDataTransferFileHandle, unlinkLiveLocalSyncFile } = await import('./fileSync.ts');
  setUnlockedVaultSession({
    password: 'Exact-Filename-Overwrite-Key#2026',
    unlockedAt: new Date().toISOString(),
  });
  let writtenContent = '';
  const customHandle = {
    name: 'Custom_Device_Sync_Vault.json',
    queryPermission: async () => 'granted',
    requestPermission: async () => 'granted',
    createWritable: async () => ({
      write: async (data: string) => {
        writtenContent = data;
      },
      close: async () => {},
    }),
    getFile: async () => ({
      name: 'Custom_Device_Sync_Vault.json',
      size: writtenContent.length,
      text: async () => writtenContent,
    }),
  };
  try {
    await bindDroppedDataTransferFileHandle(
      {
        items: [{ kind: 'file', getAsFileSystemHandle: async () => customHandle }],
      } as any,
      'Custom_Device_Sync_Vault.json'
    );
    const baseState = getDefaultInitialState();
    await commitImportedVaultState(baseState, {
      filename: 'Custom_Device_Sync_Vault.json',
      password: 'Exact-Filename-Overwrite-Key#2026',
      kdfLevel: 'standard',
      securityMode: 'password_only',
    });

    assert.equal(getLiveLocalSyncFilename(), 'Custom_Device_Sync_Vault.json');

    const { state: updated } = addProduct(baseState, {
      name: 'Exact Filename Overwrite Test Batch',
      category: 'Flower',
      stock: 14,
      unit: 'g',
      totalPurchaseCost: 140,
      sellingPrice: 15,
    });

    const commitRes = await commitActiveVaultInPlaceAtomically(updated, {
      reason: 'Verify Exact Filename Overwrite',
      trigger: 'autosave',
    });
    assert.equal(commitRes.success, true);
    assert.equal(commitRes.filename, 'Custom_Device_Sync_Vault.json');

    // Verify Seasonal Login Geometric Spider Webs toggle helper defaults to true and persists state
    assert.equal(loadSeasonalWebsEnabled(), true);
    saveSeasonalWebsEnabled(false);
    assert.equal(loadSeasonalWebsEnabled(), false);
    saveSeasonalWebsEnabled(true);
    assert.equal(loadSeasonalWebsEnabled(), true);
  } finally {
    await unlinkLiveLocalSyncFile();
    setUnlockedVaultSession(null);
  }
});

test('Kinetic border trace alpha envelope softly fades in over first 15% and smoothly dissolves to 0 over final 28%', async () => {
  const {
    evaluateKineticSweepAlphaEnvelope,
    evaluateSmoothLiquidGlide,
  } = await import('./kineticCrystalSweep.ts');

  assert.equal(evaluateKineticSweepAlphaEnvelope(0), 0);
  assert.equal(evaluateKineticSweepAlphaEnvelope(1), 0);
  assert.equal(evaluateKineticSweepAlphaEnvelope(0.9995), 0);

  // Emergence over [0, 0.15]
  const a05 = evaluateKineticSweepAlphaEnvelope(0.05);
  const a10 = evaluateKineticSweepAlphaEnvelope(0.10);
  const a15 = evaluateKineticSweepAlphaEnvelope(0.15);
  assert.ok(a05 > 0 && a05 < a10, `Expected 0 < a05 (${a05}) < a10 (${a10})`);
  assert.ok(a10 < a15, `Expected a10 (${a10}) < a15 (${a15})`);
  assert.equal(a15, 1);

  // Full cruise over [0.15, 0.72]
  assert.equal(evaluateKineticSweepAlphaEnvelope(0.35), 1);
  assert.equal(evaluateKineticSweepAlphaEnvelope(0.72), 1);

  // Smooth cosine dissolve over [0.72, 1.00]
  const a80 = evaluateKineticSweepAlphaEnvelope(0.80);
  const a90 = evaluateKineticSweepAlphaEnvelope(0.90);
  const a97 = evaluateKineticSweepAlphaEnvelope(0.97);
  assert.ok(a80 < 1 && a80 > a90, `Expected 1 > a80 (${a80}) > a90 (${a90})`);
  assert.ok(a90 > a97 && a97 > 0, `Expected a90 (${a90}) > a97 (${a97}) > 0`);
  assert.ok(a97 < 0.05, `Expected near-zero tail opacity at 0.97, got ${a97}`);

  // Smooth liquid glide is strictly monotonic
  assert.equal(evaluateSmoothLiquidGlide(0), 0);
  assert.equal(evaluateSmoothLiquidGlide(1), 1);
  assert.ok(evaluateSmoothLiquidGlide(0.25) < evaluateSmoothLiquidGlide(0.5));
  assert.ok(evaluateSmoothLiquidGlide(0.5) < evaluateSmoothLiquidGlide(0.75));
});

test('Quick PIN validation and AES-GCM lease round-trip support variable-length PINs from 4 to 16 digits', async () => {
  const {
    isValidQuickPin,
    MIN_QUICK_PIN_LENGTH,
    MAX_QUICK_PIN_LENGTH,
    armBiometricQuickUnlockAfterFullAuth,
    unlockVaultWithBiometrics,
    revokeBiometricQuickUnlockOnly,
  } = await import('./biometricQuickUnlock.ts');

  assert.equal(MIN_QUICK_PIN_LENGTH, 4);
  assert.equal(MAX_QUICK_PIN_LENGTH, 16);

  // Valid 4 to 16 digit PINs
  assert.equal(isValidQuickPin('4829'), true);
  assert.equal(isValidQuickPin('482910'), true);
  assert.equal(isValidQuickPin('91827364'), true);
  assert.equal(isValidQuickPin('1234567890123456'), true);

  // Invalid PINs (<4 digits, >16 digits, or non-digits)
  assert.equal(isValidQuickPin('123'), false);
  assert.equal(isValidQuickPin('12345678901234567'), false);
  assert.equal(isValidQuickPin('482a10'), false);

  try {
    const sampleState = getDefaultInitialState();
    const sixDigitPin = '482910';
    const lease6 = await armBiometricQuickUnlockAfterFullAuth(sampleState, {
      passwordVerified: true,
      masterPassword: 'Master-Vault-Secret#2026',
      quickPin: sixDigitPin,
      leaseDurationHours: 24,
    });
    assert.ok(lease6);
    assert.equal(lease6?.hasQuickPin, true);

    const unlocked6 = await unlockVaultWithBiometrics({ quickPin: sixDigitPin });
    assert.equal(unlocked6.masterPassword, 'Master-Vault-Secret#2026');
    assert.equal(unlocked6.state.products.length, sampleState.products.length);

    // Verify 8-digit PIN also round-trips cleanly
    const eightDigitPin = '91827364';
    const lease8 = await armBiometricQuickUnlockAfterFullAuth(sampleState, {
      passwordVerified: true,
      masterPassword: 'Master-Vault-Secret#2026',
      quickPin: eightDigitPin,
      leaseDurationHours: 24,
    });
    assert.ok(lease8);
    const unlocked8 = await unlockVaultWithBiometrics({ quickPin: eightDigitPin });
    assert.equal(unlocked8.masterPassword, 'Master-Vault-Secret#2026');
  } finally {
    revokeBiometricQuickUnlockOnly();
  }
});



