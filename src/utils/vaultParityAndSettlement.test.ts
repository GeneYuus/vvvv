import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { VaultParityCore, detectNavigationLayoutMode } from './platform.ts';
import {
  getDefaultInitialState,
  computePartialPaymentBreakdown,
  settleTransactionBalance,
  archiveProduct,
  restoreArchivedProduct,
  isProductLowStock,
  updateProduct,
} from './apothecaryStore.ts';

describe('VaultParityCore — Foolproof EXE & APK Feature Contract', () => {
  it('enforces frozen canonical parity contract and zero-dependency native render', () => {
    assert.equal(Object.isFrozen(VaultParityCore), true);
    assert.equal(Object.isFrozen(VaultParityCore.mandatoryFeatures), true);
    assert.equal(Object.isFrozen(VaultParityCore.commissionQuickPresetsPct), true);
    assert.equal(VaultParityCore.version, '2.4.0');
    assert.equal(
      VaultParityCore.renderEngine,
      'native-self-contained-zero-dependency'
    );
    assert.equal(
      VaultParityCore.exeLaunchMode,
      'default-browser-self-contained-html'
    );
    assert.equal(VaultParityCore.verifyFeatureContract(), true);
    assert.deepEqual(
      [...VaultParityCore.commissionQuickPresetsPct],
      [0, 1, 2.5, 5]
    );
  });

  it('defaults to top-bar navigation when window is undefined (SSR/Node)', () => {
    assert.equal(detectNavigationLayoutMode(), 'top-bar');
  });
});

describe('Transaction Settlements & 5% Commission Math', () => {
  it('seeds active partial and paid transaction settlements in getDefaultInitialState()', () => {
    const initial = getDefaultInitialState();
    assert.equal(initial.transactions.length, 2);

    const kylePartial = initial.transactions.find(
      (t) => t.id === 'tx_seed_kyle_partial_settlement'
    );
    assert.ok(kylePartial);
    assert.equal(kylePartial.paymentStatus, 'partially_paid');
    assert.equal(kylePartial.totalPrice, 220);
    assert.equal(kylePartial.amountPaid, 120);
    assert.equal(kylePartial.partialPaymentFeePct, 5);
    assert.equal(kylePartial.partialPaymentFeeAmount, 5);
    assert.equal(kylePartial.remainingBalance, 105);
    assert.equal(kylePartial.personalCommissionSplitPct, 5);

    const jacobPaid = initial.transactions.find(
      (t) => t.id === 'tx_seed_jacob_paid_settlement'
    );
    assert.ok(jacobPaid);
    assert.equal(jacobPaid.paymentStatus, 'paid');
    assert.equal(jacobPaid.remainingBalance, 0);
  });

  it('calculates partial payment 5% unpaid balance fee and 0%-5% personal commission splits accurately', () => {
    // $200 order, $100 paid now -> $100 unpaid -> 5% fee = $5 -> $105 remaining balance
    const partial = computePartialPaymentBreakdown({
      paymentStatus: 'partially_paid',
      baseOrderTotal: 200,
      amountPaidNow: 100,
      feePct: 5,
      personalCommissionPct: 5,
    });
    assert.equal(partial.unpaidPrincipal, 100);
    assert.equal(partial.feeAmount, 5);
    assert.equal(partial.remainingBalance, 105);
    assert.equal(partial.personalCommissionEarnedNow, 5);
    assert.equal(partial.personalCommissionTotalOnOrder, 10.25);

    // 0% commission toggle OFF
    const commOff = computePartialPaymentBreakdown({
      paymentStatus: 'paid',
      baseOrderTotal: 200,
      amountPaidNow: 200,
      feePct: 0,
      personalCommissionPct: 0,
    });
    assert.equal(commOff.personalCommissionEarnedNow, 0);
    assert.equal(commOff.remainingBalance, 0);
  });

  it('settles remaining balance on a partially paid transaction and updates commission', () => {
    const initial = getDefaultInitialState();
    const { state: nextState, transaction } = settleTransactionBalance(
      initial,
      'tx_seed_kyle_partial_settlement'
    );
    assert.ok(transaction);
    assert.equal(transaction.paymentStatus, 'paid');
    assert.equal(transaction.remainingBalance, 0);
    // $220 base + $5 fee = $225 total settled; 5% of $225 = $11.25
    assert.equal(transaction.amountPaid, 225);
    assert.equal(transaction.personalCommissionAmount, 11.25);
    const inState = nextState.transactions.find(
      (t) => t.id === 'tx_seed_kyle_partial_settlement'
    );
    assert.equal(inState?.paymentStatus, 'paid');
  });
});

describe('Inventory Archive & Low-Stock Warning Toggle', () => {
  it('toggles per-item low stock warning and archives/restores sold-out products', () => {
    let state = getDefaultInitialState();
    const target = state.products[0];
    assert.ok(target);

    // Drop stock below threshold
    const lowRes = updateProduct(state, target.id, {
      stock: 0.2,
      lowStockThreshold: 1.0,
      lowStockWarningEnabled: true,
    });
    state = lowRes.state;
    assert.equal(isProductLowStock(lowRes.product!), true);

    // Mute low-stock warning on this item
    const mutedRes = updateProduct(state, target.id, {
      lowStockWarningEnabled: false,
    });
    state = mutedRes.state;
    assert.equal(isProductLowStock(mutedRes.product!), false);

    // Archive product
    const archRes = archiveProduct(state, target.id);
    state = archRes.state;
    assert.equal(archRes.product?.isArchived, true);
    assert.equal(isProductLowStock(archRes.product!), false);

    // Restore original batch stock
    const restoreRes = restoreArchivedProduct(state, target.id, {
      mode: 'original_batch',
    });
    assert.equal(restoreRes.product?.isArchived, false);
    assert.equal(restoreRes.product?.stock, target.batchInitialStock);
  });
});

describe('Tri-Platform Desktop EXE & Web UI Bundle Synchronization', () => {
  it('keeps root RescriptingHouse_Vault.exe and public/RescriptingHouse_Vault.exe byte-identical with latest unboxed Experience Pulse & Home Card Strain Summary UI', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const rootExe = path.resolve('RescriptingHouse_Vault.exe');
    const publicExe = path.resolve('public/RescriptingHouse_Vault.exe');
    const offlineHtml = path.resolve('public/RescriptingHouse_Vault_App.html');

    if (fs.existsSync(rootExe) && fs.existsSync(publicExe)) {
      const rootBuf = fs.readFileSync(rootExe);
      const publicBuf = fs.readFileSync(publicExe);
      assert.equal(
        rootBuf.equals(publicBuf),
        true,
        'Root RescriptingHouse_Vault.exe and public/RescriptingHouse_Vault.exe must be byte-identical'
      );
    }

    if (fs.existsSync(offlineHtml)) {
      const htmlContent = fs.readFileSync(offlineHtml, 'utf8');
      const jsMatch = htmlContent.match(
        /<script id="vault-js-b64"[^>]*>([\s\S]*?)<\/script>/
      );
      const cssMatch = htmlContent.match(
        /<script id="vault-css-b64"[^>]*>([\s\S]*?)<\/script>/
      );
      assert.ok(jsMatch, 'Offline Desktop HTML must embed vault-js-b64 payload');
      assert.ok(cssMatch, 'Offline Desktop HTML must embed vault-css-b64 payload');

      const decodedJs = Buffer.from(jsMatch[1].trim(), 'base64').toString('utf8');
      const decodedCss = Buffer.from(cssMatch[1].trim(), 'base64').toString('utf8');

      assert.equal(
        decodedJs.includes('home-card-strain-summary-slot'),
        true,
        'Offline Desktop JS bundle must include home-card-strain-summary-slot'
      );
      assert.equal(
        decodedJs.includes('experience-pulse-product-name-'),
        true,
        'Offline Desktop JS bundle must include unboxed experience-pulse-product-name spans'
      );
      assert.equal(
        decodedJs.includes('liquid-glass-monolith') &&
          decodedJs.includes('cyan-emerald-refraction'),
        true,
        'Offline Desktop JS bundle must include sculpted 3D liquid glass logo shell and internal cyan-emerald refraction'
      );
      assert.equal(
        decodedCss.includes("home-experience-pulse-chamber"),
        true,
        'Offline Desktop CSS bundle must include frameless home-experience-pulse-chamber rules'
      );
    }
  });
});

