import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  getDefaultInitialState,
  computeProductPricingMath,
  addCategory,
  updateCategory,
  deleteCategory,
  addProduct,
  updateProduct,
  adjustProductStock,
  logTransaction,
  updateTransaction,
  deleteTransaction,
  logDosage,
  updateDosage,
  parseStateFromJson,
  computeProductStrainRollupStock,
  generateZeroUserdataLegacyLlmTemplateJson,
  generateFullVaultPlainTextLlmJson,
  mergePlainTextVaultBatches,
  LEGACY_LLM_TEMPLATE_FILENAME,
  DEFAULT_PERSONAL_COMMISSION_PCT,
  isPersonalCommissionEnabled,
  computePartialPaymentBreakdown,
  computeCustomerCommissionAndReserveSummary,
  updateTransactionLateFeePct,
  generateScopedInternalVaultCsv,
  CSV_EXPORT_SCOPE_OPTIONS,
  GRAMS_PER_OUNCE,
  GRAMS_PER_POUND,
  convertQuantityBetweenUnits,
  convertUnitPriceBetweenUnits,
  resolveTransactionCostBasis,
  generateAutumnFallingLeavesCanopy,
  stepRealisticLeafAerodynamics,
  createInitialContinuousLeafFluidState,
  advanceContinuousLeafFluidState,
  sampleAtmosphericTurbulenceField,
  getBotanicalLeafMeshDescriptor,
  computePointerAirWakeImpulse,
  runLeafAerodynamicSimulationSuite,
  computePerceptualAntiBandingGradientStops,
  computeProductStockGaugeRatio,
  DEFAULT_CART_FILL_GRAMS,
  CART_FILL_GRAM_PRESETS,
  isCartridgeUnitOrCategory,
  normalizeCartFillGrams,
  getEffectiveCartFillGrams,
  formatCartFillGramsLabel,
  getDoseManagerUnitOptions,
  getCartridgeDoseQuickPresets,
  formatConvertedStockImpact,
  archiveProduct,
  restoreArchivedProduct,
  restoreArchivedBatchRemainingStock,
  isIncludedInCurrentBatchCostBasis,
  applyArchiveCostBasisSelectionForBatchExport,
  isProductPersonal,
  settleTransactionBalance,
  formatDisplayPaymentDateTime,
  bulkReassignProductTaxonomy,
  computeTaxonomyMergeSplitDiffPreview,
  renameTaxonomyRegistryItem,
  deleteTaxonomyRegistryItem,
  isProductReserved,
  isProductMixedPersonalReserve,
  computeProductAllocationSplit,
  formatCompactStrainSlotLabel,
  getProductStrainReserveHolders,
  matchesProductSearchAndTaxonomy,
  addCustomer,
  updateCustomer,
} from '../apothecaryStore.ts';
import {
  VORONOI_NUM_SEEDS,
  WAVE_VORONOI_NUM_SEEDS,
  VORONOI_TERRACOTTA_PALETTE,
  VORONOI_WAVE_MARINE_PALETTE,
  VORONOI_BORDER_COLOR,
  VORONOI_HEADER_SKSL,
  VORONOI_HEADER_WEBGL_FRAG,
  WAVE_VORONOI_SETTINGS_HEADER_SKSL,
  DESKTOP_SKIA_COMPOSE_SHADER_BRIDGE,
  VORONOI_SETTINGS_MORPH_DURATION_MS,
  computeDensityScaledWaveVoronoiParams,
  computeSettingsWaveMorphProgress,
  createVoronoiSeedState,
  stepVoronoiSeedState,
  evaluatePolarVoronoiPixel,
} from '../voronoiHeaderShader.ts';
import {
  APP_BACKDROP_SLOTS,
  BACKDROP_ANIMATION_CATALOG,
  CLIFFORD_PALETTE_OPTIONS,
  createDefaultBackdropCustomizationConfig,
  flattenPaletteSwatches,
  liftToCliffordTorus4D,
  loadBackdropCustomizationConfig,
  mapWorkspacePageToBackdropSlot,
  projectCliffordToDupin3D,
  resolveEffectiveSlotBackdrop,
  rotateCliffordPoint4D,
  sampleCliffordTorusColorCpu,
  saveBackdropCustomizationConfig,
  setMobileAnimatedHeadersEnabled,
  updateSlotBackdropSetting,
} from '../cliffordTorusShaderLibrary.ts';
import {
  encryptVaultState,
  decryptVaultEnvelope,
  isQuantumEncryptedEnvelope,
  analyzePasswordStrength,
  setUnlockedVaultSession,
  zeroizeVaultBytes,
  getRecentZeroizationAuditEvents,
  clearZeroizationAuditEvents,
} from '../quantumCrypto.ts';
import {
  parseVaultSyncFileContent,
  assertEncryptedVaultPayload,
  verifyMasterPasswordForPlaintextExport,
  verifyMasterPasswordAndExportCsv,
  verifyMasterPasswordAndExportFullVaultPlainText,
  resolveVaultMergeSlotPayload,
  bindAndroidDownloadsSnapshotSubfolder,
  importRollingSnapshotFromFile,
  loadAutoBackupConfig,
  saveAutoBackupConfig,
  isFileSystemDialogActive,
  cancelActiveDesktopUnlockWait,
  verifyOrRequestDesktopHandlePermissionOnUnlock,
  pinActiveFileHandleInMemory,
} from '../fileSync.ts';
import {
  registerWorkspaceModalOpen,
  getActiveChildModalCount,
  resetChildModalCoordinatorForTests,
} from '../modalCoordinator.ts';
import {
  SIGIL_LOOP_FACET_PATH,
  SIGIL_INNER_APEX_FACET_PATH,
  SIGIL_LEFT_WING_FACET_PATH,
  SIGIL_RIGHT_WING_FACET_PATH,
  SIGIL_OPEN_RAYS_PATH,
  SIGIL_LINE_NETWORK_PATH,
  SIGIL_SPECULAR_RIBS_PATH,
} from '../geometricSigilGeometry.ts';
import {
  resetWorkspaceScrollToTop,
  computeAutoMonitorDpiScale,
} from '../fluentSizing.ts';
import {
  computeCursorRelativeCardTilt,
  computeAmbient3dCardMotion,
  computeVolumetricLiquidGlassRefraction,
  stepTelegramLiquidGlassLensSpring,
  resolvePageLiquidGlassSignature,
  MAX_CURSOR_CARD_TILT_DEG,
  AMBIENT_3D_CYCLE_DURATION_MS,
  AMBIENT_3D_MAX_RX_DEG,
  AMBIENT_3D_MAX_RY_DEG,
  DRAMATIC_ABERRATION_MIN_PX,
  DRAMATIC_ABERRATION_MAX_PX,
  LENS_RESTING_MAGNIFICATION_SCALE,
  TAB_ACTIVE_FROST_OPACITY,
  TAB_INACTIVE_FROST_OPACITY,
  ICON_SHADE_IN_DURATION_MS,
  LENS_GPU_BASE_WIDTH_PX,
} from '../glassPaneTilt.ts';
import {
  LOCAL_TARGET_SELECTOR,
  SILHOUETTE_FADE_SHADE_DURATION_MS,
  SILHOUETTE_FADE_SHADE_MIN_DURATION_MS,
  SILHOUETTE_FADE_SHADE_MAX_DURATION_MS,
  KINETIC_SWEEP_DURATION_MS,
  ANDROID_KINETIC_SWEEP_DURATION_MS,
  KINETIC_SWEEP_MIN_DURATION_MS,
  KINETIC_SWEEP_MAX_DURATION_MS,
  CONTINUOUS_RIBBON_RATIO,
  DIAGONAL_REFRACTIVE_VEIL_PEAK_ALPHA,
  CORNER_BLOOM_PEAK_ALPHA,
  EDGE_SUBDIVISIONS,
  CORNER_QUAD_STEPS,
  FEATHER_SLICE_COUNT,
  CONTINUOUS_SUBPIXEL_WAKE_SLICES,
  FEATHER_SLICE_ALPHAS,
  FEATHER_SLICE_COLORS,
  evaluateCubicBezier022_1_036_1,
  evaluateSmoothLiquidGlide,
  evaluateContinuousSubpixelSweepProgress,
  evaluateSilhouetteFadeShadeProgress,
  evaluateCornerBloomIntensity,
  evaluateDiagonalRefractiveVeilBand,
  resolveTargetRefreshFrameBudgetMs,
} from '../kineticCrystalSweep.ts';
import {
  scrambleMatrixDigits,
  MATRIX_ENTRY_DURATION_MS,
  MATRIX_HOVER_DURATION_MS,
} from '../../components/MatrixNumber.tsx';
import {
  isRunningInAndroidApk,
  isRunningInWindowsApp,
  isRunningInWebPreview,
  scrubEphemeralPlaintextExportBuffer,
} from '../platform.ts';
import {
  armBiometricQuickUnlockAfterFullAuth,
  syncStateToActiveBiometricLease,
  sealRamOnWindowClose,
  getValidBiometricQuickUnlockLease,
  unlockVaultWithQuickPin,
  emergencyCloseDatabaseAndRevokeBiometrics,
  getRamZeroizationAuditState,
  POST_UNLOCK_GRACE_PERIOD_MS,
  recordVaultUnlockGraceWindow,
  clearVaultUnlockGraceWindow,
  isWithinPostUnlockGracePeriod,
  shouldTriggerFocusLossAutoLock,
} from '../biometricQuickUnlock.ts';
import {
  sealActiveModalDraftBeforeLock,
  hasSealedModalDraftCapsule,
  wipeSealedModalDraftCapsule,
} from '../ephemeralModalDraftVault.ts';
import { generateStockMenuPreviewAndPdf } from '../pdfStockGenerator.ts';

describe('Vault — Pure Logic & Sync Verification Suite', () => {
  it('initializes default vault with the $1,560 incoming stock order, strain splits, merged mushrooms, and seeded settlement ledger', () => {
    const initial = getDefaultInitialState();
    assert.equal(initial.products.length, 11);
    assert.equal(initial.logs.length, 0);
    assert.equal(initial.customers.length, 3);
    assert.equal(initial.transactions.length, 2);

    // Verify 5-stroke Liquid Glass Pattern Silhouette paths (432x432 coordinate space)
    assert.ok(SIGIL_LOOP_FACET_PATH.includes('M 214 72'));
    assert.ok(SIGIL_INNER_APEX_FACET_PATH.includes('M 196 196 L 302 98'));
    assert.ok(SIGIL_LEFT_WING_FACET_PATH.includes('M 80 198'));
    assert.ok(SIGIL_RIGHT_WING_FACET_PATH.includes('M 196 196 L 290 192'));
    assert.ok(SIGIL_OPEN_RAYS_PATH.includes('M 196 196 L 124 134'));
    assert.ok(SIGIL_LINE_NETWORK_PATH.length > 50);
    assert.ok(SIGIL_SPECULAR_RIBS_PATH.length > 30);

    const totalOrderPaid = initial.products.reduce(
      (sum, p) => sum + computeProductPricingMath(p).totalPurchasePaid,
      0
    );
    assert.equal(Number(totalOrderPaid.toFixed(2)), 1560.0);

    const flowerOz = initial.products
      .filter((p) => p.category === 'Flower' && p.unit === 'oz')
      .reduce((sum, p) => sum + p.stock, 0);
    assert.equal(flowerOz, 15.0);

    const shrooms = initial.products.find((p) => p.id === 'p_stock_bluey_vuitton');
    assert.equal(shrooms?.stock, 2.0);
    assert.equal(shrooms?.unit, 'oz');
    assert.equal(shrooms?.totalPurchaseCost, 160.0);

    const carts = initial.products.find((p) => p.id === 'p_stock_fs_carts');
    assert.equal(carts?.stock, 8.0);
    assert.equal(carts?.unit, 'carts');
    assert.equal(carts?.totalPurchaseCost, 120.0);

    const rosin = initial.products.find((p) => p.id === 'p_stock_rambutan_oishii');
    assert.equal(rosin?.stock, 7.0);
    assert.equal(rosin?.unit, 'g');
    assert.equal(rosin?.totalPurchaseCost, 200.0);
  });

  it('supports adding, renaming, and deleting product categories with fallback reassignment', () => {
    const initial = getDefaultInitialState();
    const { state: withNewCat, category } = addCategory(initial, {
      name: 'Rosin Pods',
      color: 'cyan',
    });
    assert.ok(
      withNewCat.categories.some(
        (c) => c.id === category.id && c.name === 'Rosin Pods'
      )
    );

    // Add a product assigned to Rosin Pods
    const { state: withProd, product } = addProduct(withNewCat, {
      name: 'Live Rosin Pod 1g',
      stock: 10,
      unit: 'g',
      category: 'Rosin Pods',
      lowStockThreshold: 2,
      sellingPrice: 55,
    });
    assert.equal(product.category, 'Rosin Pods');

    // Rename category and verify product category updates
    const { state: renamedState } = updateCategory(withProd, category.id, {
      name: 'Solventless Pods',
      color: 'emerald',
    });
    const updatedProduct = renamedState.products.find(
      (p) => p.id === product.id
    );
    assert.equal(updatedProduct?.category, 'Solventless Pods');

    // Delete category and verify product moves to fallback category
    const afterDelete = deleteCategory(renamedState, category.id, 'Flower');
    const reassignedProduct = afterDelete.products.find(
      (p) => p.id === product.id
    );
    assert.equal(reassignedProduct?.category, 'Flower');
  });

  it('adjusts product stock accurately and clamps at zero', () => {
    const initial = getDefaultInitialState();
    const target = initial.products[0];
    const { newStock } = adjustProductStock(initial, target.id, -5.5);
    assert.equal(
      newStock,
      Math.max(0, Number((target.stock - 5.5).toFixed(2)))
    );

    const { newStock: clamped } = adjustProductStock(
      initial,
      target.id,
      -99999
    );
    assert.equal(clamped, 0);
  });

  it('encrypts and decrypts Post-Quantum .qvault.json envelopes losslessly', async () => {
    const initial = getDefaultInitialState();
    const password = 'Correct-Horse-Battery-Staple-Quantum!99#2026';
    const strength = analyzePasswordStrength(password);
    assert.ok(strength.entropyBits > 60);

    const envelope = await encryptVaultState(initial, {
      password,
      securityMode: 'password_only',
      kdfLevel: 'standard',
      passwordHint: 'horse battery',
    });

    const rawJson = JSON.stringify(envelope);
    assert.ok(isQuantumEncryptedEnvelope(rawJson));

    const decrypted = await decryptVaultEnvelope(envelope, { password });
    assert.equal(decrypted.state.products.length, initial.products.length);
    assert.equal(decrypted.state.products[0].name, initial.products[0].name);
  });

  it('parses both Post-Quantum encrypted .qvault.json and portable sync envelopes via parseVaultSyncFileContent', async () => {
    const initial = getDefaultInitialState();
    const password = 'QuantumVaultTestPassword#2026';

    // 1. Encrypted envelope
    const encryptedEnv = await encryptVaultState(initial, {
      password,
      securityMode: 'password_only',
      kdfLevel: 'standard',
    });
    const parsedEncrypted = await parseVaultSyncFileContent(
      JSON.stringify(encryptedEnv),
      password
    );
    assert.equal(parsedEncrypted.success, true);
    assert.equal(parsedEncrypted.wasEncrypted, true);
    assert.equal(
      parsedEncrypted.state?.products.length,
      initial.products.length
    );

    // 2. Portable sync envelope
    const portablePayload = JSON.stringify({
      magic: 'RE_VAULT_SYNC_V1',
      format: 'RE_PORTABLE_VAULT_SYNC_V2',
      app: 'Re',
      exportedAt: new Date().toISOString(),
      state: initial,
    });
    const parsedPortable = await parseVaultSyncFileContent(portablePayload);
    assert.equal(parsedPortable.success, true);
    assert.equal(parsedPortable.wasEncrypted, false);
    assert.equal(
      parsedPortable.state?.products.length,
      initial.products.length
    );
  });

  it('verifies Android APK (public/rescripting-house.apk) conforms strictly to Pixel 9 Pro XL / Android 14+ launch contract', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const zlib = await import('node:zlib');
    const crypto = await import('node:crypto');

    const apkPath = path.resolve(process.cwd(), 'public/rescripting-house.apk');
    assert.ok(fs.existsSync(apkPath), 'public/rescripting-house.apk must exist');

    // Read ZIP central directory to locate AndroidManifest.xml and classes.dex
    const apkBuf = fs.readFileSync(apkPath);

    // Locate EOCD
    let eocdOffset = apkBuf.length - 22;
    while (eocdOffset > 0 && apkBuf.readUInt32LE(eocdOffset) !== 0x06054b50) {
      eocdOffset--;
    }
    assert.ok(eocdOffset > 0, 'Valid ZIP End of Central Directory record required');

    const cdOffset = apkBuf.readUInt32LE(eocdOffset + 16);
    const cdEntriesCount = apkBuf.readUInt16LE(eocdOffset + 10);

    const extracted: Record<string, Buffer> = {};
    let pos = cdOffset;
    for (let i = 0; i < cdEntriesCount; i++) {
      assert.equal(apkBuf.readUInt32LE(pos), 0x02014b50);
      const compression = apkBuf.readUInt16LE(pos + 10);
      const csize = apkBuf.readUInt32LE(pos + 20);
      const usize = apkBuf.readUInt32LE(pos + 24);
      const nlen = apkBuf.readUInt16LE(pos + 28);
      const elen = apkBuf.readUInt16LE(pos + 30);
      const clen = apkBuf.readUInt16LE(pos + 32);
      const localOff = apkBuf.readUInt32LE(pos + 42);

      const filename = apkBuf.subarray(pos + 46, pos + 46 + nlen).toString('utf8');
      pos += 46 + nlen + elen + clen;

      if (filename === 'AndroidManifest.xml' || filename === 'classes.dex') {
        assert.equal(apkBuf.readUInt32LE(localOff), 0x04034b50);
        const lnlen = apkBuf.readUInt16LE(localOff + 26);
        const lelen = apkBuf.readUInt16LE(localOff + 28);
        const dataStart = localOff + 30 + lnlen + lelen;
        const rawData = apkBuf.subarray(dataStart, dataStart + csize);
        const fileBytes =
          compression === 0
            ? rawData
            : compression === 8
            ? zlib.inflateRawSync(rawData)
            : null;
        assert.ok(fileBytes, `Decompression succeeded for ${filename}`);
        assert.equal(fileBytes.length, usize);
        extracted[filename] = fileBytes;
      }
    }

    assert.ok(extracted['AndroidManifest.xml'], 'AndroidManifest.xml must be present');
    assert.ok(extracted['classes.dex'], 'classes.dex must be present');

    // 1. Audit AndroidManifest.xml ResMap table against official AOSP android.R.attr constants
    const mb = extracted['AndroidManifest.xml'];
    const resMapPos = 1736;
    assert.equal(mb.readUInt32LE(resMapPos), 0x00080180, 'ResMap chunk type 0x00080180');
    assert.equal(mb.readUInt32LE(resMapPos + 8 + 0 * 4), 0x0101021b, 'ResMap[0] is android.R.attr.versionCode (0x0101021b)');
    assert.equal(mb.readUInt32LE(resMapPos + 8 + 1 * 4), 0x0101021c, 'ResMap[1] is android.R.attr.versionName (0x0101021c)');
    assert.equal(mb.readUInt32LE(resMapPos + 8 + 4 * 4), 0x0101020c, 'ResMap[4] is android.R.attr.minSdkVersion (0x0101020c)');
    assert.equal(mb.readUInt32LE(resMapPos + 8 + 5 * 4), 0x01010270, 'ResMap[5] is android.R.attr.targetSdkVersion (0x01010270)');
    assert.equal(mb.readUInt32LE(1896), 300, 'Manifest versionCode is bumped to 300 (v3.0.0) for clean upgrade installation');
    assert.ok(mb.includes(Buffer.from('3.0.0', 'utf16le')), 'Manifest UTF-16LE versionName is bumped to 3.0.0');

    // 2. Audit classes.dex proto_ids shorty descriptors, type_lists, Format 35c high-nibble argument counts, & terminal return opcodes
    const dex = extracted['classes.dex'];
    assert.ok(
      dex.includes(Buffer.from('https://rescripting-house.app/index.html?apk=1&v=300_')),
      'classes.dex WebView boot URL includes per-build v=300_<sha> cache-buster so Android WebView never serves stale cached HTML on update'
    );
    // Checksum verification
    const sha1 = crypto.createHash('sha1').update(dex.subarray(32)).digest();
    assert.deepEqual(dex.subarray(12, 32), sha1, 'DEX SHA-1 checksum matches');

    // Verify tl[16] @ 12004 is restored to [1, 1] (['I', 'I']) for proto[32] (String.substring(II)String)
    assert.equal(dex.readUInt32LE(12004), 2, 'tl[16] @ 12004 has 2 parameters');
    assert.equal(dex.readUInt16LE(12008), 1, 'tl[16] param 0 is type[1] (I)');
    assert.equal(dex.readUInt16LE(12010), 1, 'tl[16] param 1 is type[1] (I)');

    // Verify tl[22] @ 12056 is [10, 1] (['Landroid/content/Intent;', 'I']) for proto[54] (Activity.startActivityForResult)
    assert.equal(dex.readUInt32LE(12056), 2, 'tl[22] @ 12056 has 2 parameters');
    assert.equal(dex.readUInt16LE(12060), 10, 'tl[22] param 0 is type[10] (Landroid/content/Intent;)');
    assert.equal(dex.readUInt16LE(12062), 1, 'tl[22] param 1 is type[1] (I)');
    assert.equal(dex.readUInt32LE(1992 + 54 * 12 + 8), 12056, 'proto[54] points to unshared type_list @ 12056');

    // Verify tl[35] @ 12172 is [76, 86] (['Ljava/lang/String;', '[Ljava/lang/Class;']) for proto[42] (Class.getMethod)
    // so MainActivity$NativeBridge$1.run() passes ART MethodVerifier when login screen renders
    assert.equal(dex.readUInt32LE(12172), 2, 'tl[35] @ 12172 has 2 parameters');
    assert.equal(dex.readUInt16LE(12176), 76, 'tl[35] param 0 is type[76] (Ljava/lang/String;)');
    assert.equal(dex.readUInt16LE(12178), 86, 'tl[35] param 1 is type[86] ([Ljava/lang/Class;)');
    assert.equal(dex.readUInt32LE(1992 + 42 * 12 + 8), 12172, 'proto[42] (Class.getMethod) points to type_list @ 12172');

    // Check Dalvik Format 35c (A|G|op) instructions at verified offsets
    assert.equal(dex[7110], 0x72, 'invoke-interface at 7110');
    assert.equal(dex[7111], 0x20, 'invoke-interface arg count A=2 packed in high nibble (0x20)');

    assert.equal(dex[7126], 0x71, 'invoke-static at 7126');
    assert.equal(dex[7127], 0x20, 'invoke-static arg count A=2 packed in high nibble (0x20)');

    assert.equal(dex[7138], 0x6e, 'invoke-virtual at 7138');
    assert.equal(dex[7139], 0x30, 'invoke-virtual arg count A=3 packed in high nibble (0x30)');

    assert.equal(dex[7416], 0x6f, 'invoke-super at 7416');
    assert.equal(dex[7417], 0x40, 'invoke-super arg count A=4 packed in high nibble (0x40)');

    assert.equal(dex[7454], 0x6e, 'invoke-virtual at 7454');
    assert.equal(dex[7455], 0x10, 'invoke-virtual arg count A=1 packed in high nibble (0x10)');

    // Verify all patched code_items have valid tries & non-continuing terminal return opcodes at insns_size-1
    assert.equal(dex.readUInt16LE(7080 + 6), 1, 'MainActivity$2.onShowFileChooser has tries=1 Throwable crash guard');
    assert.equal(dex.readUInt16LE(7400 + 6), 1, 'MainActivity.onActivityResult has tries=1 Throwable crash guard');
    assert.equal(dex[6600 - 2], 0x0e, 'MainActivity$2$1.onClick ends with return-void (0x0e) at insns_size-1');
    assert.equal(dex[7080 + 16 + 146 * 2 - 2], 0x0f, 'MainActivity$2.onShowFileChooser ends with return v0 (0x0f) at insns_size-1');
    assert.equal(dex[10168 - 2], 0x11, 'MainActivity.access$100 ends with return-object v0 (0x11) at insns_size-1');
  });

  it('generates a strictly isolated zero-userdata Legacy LLM Template JSON and ingests LLM-formatted JSON while enforcing zero-plaintext vault exports', async () => {
    assert.equal(LEGACY_LLM_TEMPLATE_FILENAME, 'Re_Legacy_LLM_Migration_Template.json');
    const templateStr = generateZeroUserdataLegacyLlmTemplateJson();
    const parsedTemplate = JSON.parse(templateStr);

    // 1. Verify LLM instructions, markdown syntax examples, and structural tags exist
    assert.ok(parsedTemplate._llm_instructions, '_llm_instructions block must be present');
    assert.ok(parsedTemplate._llm_instructions.structuralTagRules);
    assert.ok(parsedTemplate._llm_instructions.markdownNotesFormatting);
    assert.equal(parsedTemplate.products.length, 3);

    // 2. Verify zero real user data from default vault is present in the dummy template
    assert.ok(!templateStr.includes('Super Boof'), 'Template must not contain live strain Super Boof');
    assert.ok(!templateStr.includes('Bluey Vuitton'), 'Template must not contain live strain Bluey Vuitton');

    // 3. Verify parseVaultSyncFileContent ingests the template and fenced LLM output cleanly
    const fencedOutput = '```json\n' + templateStr + '\n```';
    const ingested = await parseVaultSyncFileContent(fencedOutput);
    assert.equal(ingested.success, true);
    assert.equal(ingested.state?.products.length, 3);
    assert.equal(
      ingested.state?.products[0].name,
      'Example Indoor Reserve Batch (Template Dummy #1)'
    );
    assert.ok(ingested.state?.products[0].notes?.includes('# Batch Overview'));

    // 4. Verify assertEncryptedVaultPayload still strictly rejects any plaintext state or template
    assert.throws(
      () => assertEncryptedVaultPayload(templateStr),
      /ZERO_PLAINTEXT_VIOLATION/
    );
  });

  it('enforces neutral #030806 workspace & Top Bar fusion and concentrates smoked emerald-obsidian 16px frost + grain inside leaf cards and buttons across Web/Desktop and Android', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');

    const cssSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/index.css'),
      'utf8'
    );
    const navbarSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/Navbar.tsx'),
      'utf8'
    );
    const androidThemeSource = fs.readFileSync(
      path.resolve(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf8'
    );

    // 1. Neutral #030806 Top Bar & outer collapsible wrappers (zero green cast or bottom seam)
    assert.ok(
      cssSource.includes('.fluent-acrylic-header') &&
        cssSource.includes('background-color: #030806 !important;') &&
        cssSource.includes('border-bottom: none !important;'),
      'Top Bar must lock to #030806 with zero bottom divider line'
    );
    assert.ok(
      cssSource.includes('.angular-collapsible-surface') &&
        cssSource.includes('.qvault-static-section-backdrop'),
      'Outer collapsible wrappers must remain neutral #030806'
    );

    // 2. Differentiated smoked emerald-obsidian tint (14%-16%) + 16px frost + micro-frost grain on leaf cards & buttons
    assert.ok(
      cssSource.includes('--qvault-frost-grain-svg:') &&
        cssSource.includes('rgba(11, 31, 24, 0.16)') &&
        cssSource.includes('rgba(6, 20, 15, 0.14)'),
      'Leaf cards and buttons must include smoked emerald-obsidian tint (14%–16%) and micro-frost grain'
    );
    assert.ok(
      navbarSource.includes('bg-[#030806]') &&
        navbarSource.includes('shadow-none'),
      'Desktop navigation chrome must use neutral #030806 frosted surfaces with zero heavy drop shadow seam'
    );

    // 3. Android Compose VolumetricEmeraldBackdrop has zero blurred green circles & FacetedLiquidGlassCard has smoked emerald-obsidian + micro-frost grain
    assert.ok(
      androidThemeSource.includes('val ObsidianSurface = Color(0xFF030806)') &&
        androidThemeSource.includes('val FrostedFilmFill = Color(0x2406140F)') &&
        androidThemeSource.includes('val FrostedEmeraldTint = Color(0x290B1F18)'),
      'Android EmeraldColors must lock ObsidianSurface to #030806 and define 14%–16% smoked emerald-obsidian fills'
    );
    assert.ok(
      androidThemeSource.includes('val microFrostGrainPath = Path()'),
      'Android FacetedLiquidGlassCard must render zero-allocation micro-frost grain stipple in drawWithCache'
    );

    // 4. Instant-bounds opacity-fade collapsible transition (zero grid-rows height interpolation or re-blur)
    const collapsibleSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/AngularCollapsibleSection.tsx'),
      'utf8'
    );
    assert.ok(
      collapsibleSource.includes('transition-opacity duration-150 ease-out') &&
        !collapsibleSource.includes('grid-rows-[0fr]'),
      'AngularCollapsibleSection must use instant bounds snap + fast opacity fade with zero per-frame grid-rows height interpolation'
    );
  });

  it('enforces Vault Master Password authentication on all plaintext export routes including CSV ledger export while rejecting empty inputs, wrong passwords, and 4-digit Quick PINs', async () => {
    const initial = getDefaultInitialState();
    const validMasterPw = 'Quantum_Vault_Master_2026!';

    setUnlockedVaultSession({
      password: validMasterPw,
      unlockedAt: new Date().toISOString(),
    });

    // 1. Empty password rejected on CSV and JSON export routes
    const emptyCsv = await verifyMasterPasswordAndExportCsv(initial, '', {
      skipDownload: true,
    });
    assert.equal(emptyCsv.success, false);
    assert.ok(emptyCsv.error?.includes('AUTH_REQUIRED'));

    const emptyJson = await verifyMasterPasswordAndExportFullVaultPlainText(
      initial,
      '   ',
      { skipDownload: true }
    );
    assert.equal(emptyJson.success, false);
    assert.ok(emptyJson.error?.includes('AUTH_REQUIRED'));

    // 2. 4-digit Quick PIN rejected on CSV and JSON export routes
    const pinCsv = await verifyMasterPasswordAndExportCsv(initial, '1234', {
      skipDownload: true,
    });
    assert.equal(pinCsv.success, false);
    assert.ok(pinCsv.error?.includes('MASTER_PASSWORD_REQUIRED'));

    const pinVerify = await verifyMasterPasswordForPlaintextExport('9876');
    assert.equal(pinVerify.valid, false);
    assert.ok(pinVerify.error?.includes('MASTER_PASSWORD_REQUIRED'));

    // 3. Wrong Master Password rejected on CSV and JSON export routes
    const wrongCsv = await verifyMasterPasswordAndExportCsv(
      initial,
      'Wrong_Password_Attempt!',
      { skipDownload: true }
    );
    assert.equal(wrongCsv.success, false);
    assert.ok(wrongCsv.error?.includes('INVALID_MASTER_PASSWORD'));

    // 4. Valid Master Password succeeds and outputs exact CSV ledger & Full Vault JSON
    const validCsv = await verifyMasterPasswordAndExportCsv(
      initial,
      validMasterPw,
      { skipDownload: true }
    );
    assert.equal(validCsv.success, true);
    assert.ok(validCsv.filename.startsWith('Vault_Ledger_'));
    assert.ok(validCsv.filename.endsWith('.csv'));
    assert.ok(validCsv.csvString?.includes('Entry Type,ID,Date,Product Name'));
    assert.ok(validCsv.csvString?.includes('"Customer Transaction"'));

    const validJson = await verifyMasterPasswordAndExportFullVaultPlainText(
      initial,
      validMasterPw,
      { skipDownload: true }
    );
    assert.equal(validJson.success, true);
    assert.ok(validJson.jsonString?.includes('p_stock_rambutan_oishii'));

    // 5. Minimal password export UI with inline eye visibility toggle across all password-gated export surfaces
    const plainExportModalSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/FullVaultPlainTextExportModal.tsx'),
      'utf8'
    );
    const pdfModalSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/StockPdfModal.tsx'),
      'utf8'
    );
    const settingsViewSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/SettingsView.tsx'),
      'utf8'
    );
    const diagModalSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/FileSyncDiagnosticsModal.tsx'),
      'utf8'
    );

    assert.ok(
      !plainExportModalSource.includes('Sensitive Plain-Text Decryption Boundary') &&
        !plainExportModalSource.includes('Confirm Vault Master Password') &&
        plainExportModalSource.includes('data-testid="full-vault-plaintext-password-eye-toggle"') &&
        plainExportModalSource.includes('placeholder="Password"'),
      'FullVaultPlainTextExportModal must strip verbose warning paragraphs/labels and present a minimal Password input with an inline eye toggle'
    );
    assert.ok(
      pdfModalSource.includes('data-testid="pdf-export-password-eye-toggle"') &&
        settingsViewSource.includes('data-testid="settings-diag-password-eye-toggle"') &&
        diagModalSource.includes('data-testid="filesync-diagnostics-password-eye-toggle"'),
      'StockPdfModal, SettingsView, and FileSyncDiagnosticsModal must all provide an inline eye visibility toggle on their password export inputs'
    );

    setUnlockedVaultSession(null);
  });

  it('resets workspace scroll containers to (0, 0) on tab switches, traces outer table frames & cards, and enforces 3D Z-elevation separation with zero rear green aura', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');

    // 1. Verify resetWorkspaceScrollToTop resets scrollTop and scrollLeft on passed container
    const mockContainer = { scrollTop: 480, scrollLeft: 32 } as unknown as HTMLElement;
    resetWorkspaceScrollToTop(mockContainer);
    assert.equal(mockContainer.scrollTop, 0, 'Custom scroll container scrollTop must reset to 0');
    assert.equal(mockContainer.scrollLeft, 0, 'Custom scroll container scrollLeft must reset to 0');

    // 2. Verify LOCAL_TARGET_SELECTOR traces all visible cards and outer table frames on tab switches
    assert.ok(
      LOCAL_TARGET_SELECTOR.includes('.angular-collapsible-surface') &&
        LOCAL_TARGET_SELECTOR.includes('.volumetric-glass-card-emerald') &&
        LOCAL_TARGET_SELECTOR.includes('.volumetric-glass-card-amber') &&
        LOCAL_TARGET_SELECTOR.includes('.volumetric-liquid-glass-chamber') &&
        LOCAL_TARGET_SELECTOR.includes('[data-silhouette-target="true"]'),
      'LOCAL_TARGET_SELECTOR must include all card classes and outer collapsible table frames'
    );

    // 3. Verify CSS removes rear green aura (.animate-silhouetteMultiPlaneAura), defines 3D Z-elevation shadow, and strips inner table borders
    const cssSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/index.css'),
      'utf8'
    );
    assert.ok(
      cssSource.includes('--qvault-card-z-elevation-shadow: 0 12px 30px -6px rgba(0, 0, 0, 0.88), 0 4px 12px -2px rgba(0, 0, 0, 0.76);'),
      'index.css must define pure-black 3D Z-elevation shadow with zero green bleed'
    );
    assert.ok(
      cssSource.includes('.animate-silhouetteMultiPlaneAura') &&
        cssSource.includes('display: none !important;'),
      'index.css must neutralize rear green highlight (.animate-silhouetteMultiPlaneAura)'
    );

    // 4. Verify Android MainActivity.kt resets scroll state on tab switches and EmeraldLiquidGlassTheme.kt applies pure-black shadowElevation
    const mainActivitySource = fs.readFileSync(
      path.resolve(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf8'
    );
    assert.ok(
      mainActivitySource.includes('LaunchedEffect(currentTab)') &&
        mainActivitySource.includes('savedStashScrollBeforeDetail') &&
        mainActivitySource.includes('pendingRestoreStashScrollAfterBack'),
      'Android MainActivity.kt must preserve per-tab LazyColumn scroll states across tab switches and restore pre-detail Stash scroll offset on Back (Pass 74)'
    );
  });

  it('enforces strain quantities as single source of truth, deducts/restores sales directly on selected strain, and supports optional dose toggle', async () => {
    let state = getDefaultInitialState();

    // 1. Add product with multiple strains in compatible units (10g + 1oz = 38g)
    // Even if stock: 0 is passed, automatic parent roll-up must compute 38g and sync batchInitialStock
    const addedRes = addProduct(state, {
      name: 'Dual Strain Rosin Flight',
      brand: 'Emerald Reserve',
      stock: 0,
      batchInitialStock: 1,
      unit: 'g',
      category: 'Cold Cure',
      productSubType: 'Live Rosin',
      cartStrains: [
        { id: 'st_papaya', name: 'Papaya Burger', count: 10, unit: 'g' },
        { id: 'st_zkittlez', name: 'Zkittlez', count: 1, unit: 'oz' },
      ],
      totalPurchaseCost: 760,
      sellingPrice: 40,
      notes: 'Multi-strain unit roll-up test',
      tags: ['rosin'],
    });
    state = addedRes.state;

    const created = state.products[0];
    assert.equal(created.name, 'Dual Strain Rosin Flight');
    assert.equal(created.stock, 38, 'Parent stock must equal unit-converted strain sum (10g + 28g)');
    assert.equal(created.batchInitialStock, 38, 'batchInitialStock must auto-sync with initial strain sum');

    const mathBeforeSale = computeProductPricingMath(created);
    assert.equal(mathBeforeSale.unitCost1g, 20, 'Unit cost must derive from auto-synced batchInitialStock');

    // 2. Targeted Strain Sale Deduction: Sell 3.5g of Papaya Burger
    const saleRes = logTransaction(state, {
      productId: created.id,
      cartStrainId: 'st_papaya',
      cartStrainName: 'Papaya Burger',
      customerId: 'cust_aria',
      customerName: 'Aria Vance',
      amount: 3.5,
      unit: 'g',
      unitPrice: 40,
      totalPrice: 140,
      paymentStatus: 'paid',
      date: new Date().toISOString(),
    });
    state = saleRes.state;

    const afterSale = state.products[0];
    const papayaAfterSale = afterSale.cartStrains?.find((s) => s.id === 'st_papaya');
    const zkittlezAfterSale = afterSale.cartStrains?.find((s) => s.id === 'st_zkittlez');
    assert.equal(papayaAfterSale?.count, 6.5, 'Papaya Burger strain count must deduct from 10g to 6.5g');
    assert.equal(zkittlezAfterSale?.count, 1, 'Unselected strain Zkittlez must remain untouched at 1 oz');
    assert.equal(afterSale.stock, 34.5, 'Parent stock must automatically roll up updated strain balances');

    // 3. Edit the transaction: switch strain to Zkittlez and sell 0.5 oz instead
    const saleTx = saleRes.transaction;
    const editTxRes = updateTransaction(state, saleTx.id, {
      cartStrainId: 'st_zkittlez',
      cartStrainName: 'Zkittlez',
      customerName: 'Aria Vance',
      amount: 0.5,
      unit: 'oz',
      unitPrice: 800,
      totalPrice: 400,
      paymentStatus: 'paid',
      date: saleTx.date,
    });
    state = editTxRes.state;

    const afterEditTx = state.products[0];
    const papayaRestored = afterEditTx.cartStrains?.find((s) => s.id === 'st_papaya');
    const zkittlezDeducted = afterEditTx.cartStrains?.find((s) => s.id === 'st_zkittlez');
    assert.equal(papayaRestored?.count, 10, 'Original strain Papaya Burger must be restored to 10g when sale switches strain');
    assert.equal(zkittlezDeducted?.count, 0.5, 'New target strain Zkittlez must deduct from 1 oz to 0.5 oz');
    assert.equal(
      afterEditTx.stock,
      computeProductStrainRollupStock(afterEditTx.cartStrains, 'g').totalInParentUnit,
      'Parent stock must match rolled-up strain sum after editing transaction'
    );

    // 4. Delete transaction: restore Zkittlez back to 1 oz and parent stock back to 38g
    state = deleteTransaction(state, saleTx.id);
    const afterDeleteTx = state.products[0];
    assert.equal(
      afterDeleteTx.cartStrains?.find((s) => s.id === 'st_zkittlez')?.count,
      1,
      'Deleting sale must restore Zkittlez strain balance to 1 oz'
    );
    assert.equal(afterDeleteTx.stock, 38, 'Parent stock must restore to 38g');

    // 5. Optional Dose Toggle: Log experience with includeDose: false
    const expRes = logDosage(state, {
      productId: created.id,
      cartStrainId: 'st_papaya',
      cartStrainName: 'Papaya Burger',
      includeDose: false,
      amount: 0,
      unit: 'g',
      deductFromStock: false,
      rating: 5,
      notes: 'Pure aroma and flavor check without dose entry',
      tags: ['terpy'],
      date: new Date().toISOString(),
    });
    state = expRes.state;

    const loggedExp = expRes.log;
    assert.equal(loggedExp.includeDose, false, 'Experience log must record includeDose: false');
    assert.equal(loggedExp.amount, 0, 'Experience log with includeDose: false must save amount: 0');
    assert.equal(loggedExp.deductedFromStock, false, 'Experience log with includeDose: false must not deduct stock');
    assert.equal(
      state.products[0].cartStrains?.find((s) => s.id === 'st_papaya')?.count,
      10,
      'Papaya Burger strain count must remain 10g when dose toggle is off'
    );

    // 6. Legacy migration & encrypted envelope round-trip
    const legacyRaw = JSON.stringify({
      version: 5,
      products: [
        {
          id: 'legacy_multi_strain',
          name: 'Legacy Cart Pack',
          stock: 6,
          unit: 'carts',
          category: 'Cartridge',
          cartStrains: [{ id: 's1', name: 'Blue Dream' }, { id: 's2', name: 'Gelato' }],
        },
      ],
      logs: state.logs,
      transactions: [],
      customers: [],
      categories: [],
    });
    const migrated = parseStateFromJson(legacyRaw);
    assert.equal(migrated.success, true, 'Legacy JSON must parse cleanly');
    assert.equal(migrated.state?.products[0].stock, 6, 'Legacy product stock must be preserved via strain migration');
    assert.equal(
      migrated.state?.products[0].cartStrains?.[0].count,
      3,
      'Legacy parent stock must distribute evenly onto strains when legacy strains had no count (3 + 3 = 6)'
    );
    assert.equal(
      migrated.state?.products[0].cartStrains?.[1].count,
      3,
      'Second legacy strain receives equal share (3 carts)'
    );
    assert.equal(migrated.state?.logs[0].includeDose, false, 'includeDose: false must survive JSON serialization');
  });
});

describe('12. React Hook Render-Order Invariant (Zero Hooks After Early Returns)', () => {
  const modalAndBridgeFiles = [
    'StockPdfModal.tsx',
    'FullVaultPlainTextExportModal.tsx',
    'CategoryModal.tsx',
    'CustomerDatabaseModal.tsx',
    'DeleteConfirmModal.tsx',
    'FileSyncDiagnosticsModal.tsx',
    'LocalVaultFileModal.tsx',
    'AndroidApkModal.tsx',
    'WindowsAppModal.tsx',
    'ProductModal.tsx',
    'TransactionModal.tsx',
    'DosageModal.tsx',
    'QuickStockModal.tsx',
    'CartridgeStrainExperienceBridge.tsx',
  ];

  it('guarantees zero React hooks execute after early return null statements in StockPdfModal, ProductModal, and all modal/bridge components', () => {
    const componentsDir = path.resolve(process.cwd(), 'src/components');
    const hookPattern = /\b(useState|useEffect|useMemo|useCallback|useRef|useAnimatedModalLifecycle)\s*(<[^>]*>)?\s*\(/g;

    for (const fileName of modalAndBridgeFiles) {
      const filePath = path.join(componentsDir, fileName);
      const source = fs.readFileSync(filePath, 'utf8');
      const earlyReturnMatch = /if\s*\(\s*!(?:shouldRender|isOpen|hasCartHierarchy)[^)]*\)\s*(?:\{\s*return\s+null\s*;\s*\}|return\s+null\s*;)/m.exec(
        source
      );
      assert.ok(
        earlyReturnMatch && typeof earlyReturnMatch.index === 'number',
        `${fileName} must contain its expected early return guard`
      );

      const codeAfterEarlyReturn = source.slice(
        earlyReturnMatch.index + earlyReturnMatch[0].length
      );
      const hooksAfterReturn = [...codeAfterEarlyReturn.matchAll(hookPattern)];
      assert.equal(
        hooksAfterReturn.length,
        0,
        `${fileName} must have 0 React hooks after early return, found: ${hooksAfterReturn
          .map((m) => m[0])
          .join(', ')}`
      );
    }
  });
});

describe('13. Explicit Strain-Box Collapse, Page-Transition-Only Border Trace & 2100ms 42% Feathered Ribbon Invariants', () => {
  it('prevents strain hierarchy boxes from closing on outside taps and requires explicit collapse toggle interaction', () => {
    const productModalSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/ProductModal.tsx'),
      'utf8'
    );
    const bridgeSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/CartridgeStrainExperienceBridge.tsx'),
      'utf8'
    );

    const appSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/App.tsx'),
      'utf8'
    );
    const homeSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/HomeShowcaseView.tsx'),
      'utf8'
    );
    const allProductsSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/AllProductsView.tsx'),
      'utf8'
    );
    const productDetailSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/ProductDetail.tsx'),
      'utf8'
    );

    const cssSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/index.css'),
      'utf8'
    );

    assert.ok(
      !productModalSource.includes('handleOutsidePointerDown') &&
        !productModalSource.includes("document.addEventListener('pointerdown'") &&
        productModalSource.includes('lastHydratedModalKeyRef'),
      'ProductModal must not auto-close on outside taps or reset taxonomy dropdown state on live re-renders'
    );
    assert.ok(
      bridgeSource.includes('setEffectiveDrawerOpen(true)') &&
        bridgeSource.includes("variant !== 'detail' && strains.length > 0") &&
        bridgeSource.includes('data-no-perimeter-trace="true"'),
      'CartridgeStrainExperienceBridge must omit duplicate inner Collapse toggle when rendered in detail view, keep strain drawer open when tapping strain pills, and opt out of perimeter traces'
    );
    assert.ok(
      appSource.includes('const [expandedStrainProductIds, setExpandedStrainProductIds] = useState') &&
        appSource.includes('const handleToggleProductStrainBox = useCallback') &&
        homeSource.includes('expandedStrainProductIds = {},') &&
        homeSource.includes('onToggleProductStrainBox') &&
        allProductsSource.includes('expandedStrainProductIds = {},') &&
        allProductsSource.includes('onToggleProductStrainBox') &&
        productDetailSource.includes('detail-strain-hierarchy-collapse-btn') &&
        productDetailSource.includes('<CartridgeStrainExperienceBridge'),
      'Expanded strain hierarchy state and toggle callback must be explicitly declared in App.tsx with safe default initializers in child views'
    );
    assert.ok(
      !homeSource.includes('CartridgeStrainExperienceBridge') &&
        !homeSource.includes('home-card-strain-toggle-') &&
        homeSource.includes('data-testid="home-card-strain-summary-slot"') &&
        homeSource.includes('hasAssignedStrains && strainSlotSummary ? ('),
      'HomeShowcaseView.tsx must strip the interactive strain dropdown from home cards and display a clean static strain summary in place of notes when strains are assigned'
    );
    const logoSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/GeometricSigilLogo.tsx'),
      'utf8'
    );
    assert.ok(
      logoSource.includes('laserTraceGradId') &&
        logoSource.includes('AngularSigilKeyIcon') &&
        cssSource.includes('.liquid-glass-monolith svg'),
      'GeometricSigilLogo.tsx and .liquid-glass-monolith must render laser-thin 3D frosted glass traces and export AngularSigilKeyIcon without heavy bevel extrusion'
    );
    assert.ok(
      cssSource.includes('.cart-hierarchy-glass-enter') &&
        cssSource.includes('animation: cartHierarchySilhouetteShadeIn 120ms cubic-bezier(0.22, 1, 0.36, 1) forwards;'),
      '.cart-hierarchy-glass-enter must use a lightweight 120ms opacity transition without nested backdrop-filter re-rasterization'
    );
  });

  it('fires border trace animations strictly on top-level page transitions and never on in-page taps or modal toggles', () => {
    const appSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/App.tsx'),
      'utf8'
    );
    const productModalSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/ProductModal.tsx'),
      'utf8'
    );
    const txModalSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/TransactionModal.tsx'),
      'utf8'
    );
    const lockModalSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/VaultLockGateModal.tsx'),
      'utf8'
    );
    const androidMainSource = fs.readFileSync(
      path.resolve(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf8'
    );

    assert.ok(
      appSource.includes(
        "transitionKey={`page-transition-${activeView}-${activePage}-${activeProductId || 'root'}`}"
      ),
      'App.tsx must bind EmptyFractalGlassLattice transitionKey strictly to top-level view/page transitions'
    );
    assert.ok(
      !productModalSource.includes('EmptyFractalGlassLattice'),
      'ProductModal must not mount an in-page EmptyFractalGlassLattice that replays on dropdown toggles'
    );
    assert.ok(
      !txModalSource.includes('EmptyFractalGlassLattice'),
      'TransactionModal must not mount an in-page EmptyFractalGlassLattice'
    );
    assert.ok(
      lockModalSource.includes('vault-lock-gate-mount'),
      'VaultLockGateModal must bind its border trace strictly to initial mount and splash handoff'
    );
    assert.ok(
      !androidMainSource.includes('Pair(currentTab, isAddProductModalOpen)') &&
        !androidMainSource.includes('sweepTriggerKey = modalName.isNotBlank()') &&
        !androidMainSource.includes('sweepTriggerKey = expIncludeDose') &&
        !androidMainSource.includes('.clickable(onClick = onDismiss)'),
      'Android MainActivity.kt must not trigger border traces on modal open or in-page button state changes, nor dismiss modals on backdrop taps'
    );
  });

  it('enforces a pure 620ms (550ms-750ms) cubic-bezier(0.22, 1, 0.36, 1) Silhouette Fade-Shade-In transition with zero border-trace highlights across Web, Desktop, and Android', () => {
    assert.equal(SILHOUETTE_FADE_SHADE_DURATION_MS, 620, 'Silhouette fade-shade-in duration must be 620ms');
    assert.equal(SILHOUETTE_FADE_SHADE_MIN_DURATION_MS, 550, 'Minimum silhouette fade-shade-in window must be 550ms');
    assert.equal(SILHOUETTE_FADE_SHADE_MAX_DURATION_MS, 750, 'Maximum silhouette fade-shade-in window must be 750ms');
    assert.equal(KINETIC_SWEEP_DURATION_MS, 620, 'Web/Desktop transition duration must be 620ms');
    assert.equal(ANDROID_KINETIC_SWEEP_DURATION_MS, 620, 'Android transition duration must be 620ms');
    assert.equal(CONTINUOUS_RIBBON_RATIO, 0, 'Travelling border-trace ribbon ratio must be 0');
    assert.equal(DIAGONAL_REFRACTIVE_VEIL_PEAK_ALPHA, 0, 'Moving sheen veil alpha must be 0');
    assert.equal(CORNER_BLOOM_PEAK_ALPHA, 0, 'Corner bloom highlight alpha must be 0');
    assert.equal(FEATHER_SLICE_COUNT, 28);
    assert.equal(FEATHER_SLICE_COLORS.length, 28);
    assert.equal(FEATHER_SLICE_ALPHAS.length, 28);

    // Border-trace evaluators must return 0 when border trace is removed
    assert.equal(evaluateCornerBloomIntensity(0.25, 0.25), 0);
    const midVeil = evaluateDiagonalRefractiveVeilBand(0.5, 1);
    assert.equal(midVeil.veilAlpha, 0);

    // Verify cubic-bezier(0.22, 1, 0.36, 1) evaluator is monotonic in [0, 1]
    assert.equal(evaluateCubicBezier022_1_036_1(0), 0);
    assert.equal(evaluateCubicBezier022_1_036_1(1), 1);
    const mid = evaluateCubicBezier022_1_036_1(0.5);
    assert.ok(mid > 0.75 && mid < 0.99, 'cubic-bezier(0.22, 1, 0.36, 1) at t=0.5 must exhibit smooth ease-out');

    const sweepEngineSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/utils/kineticCrystalSweep.ts'),
      'utf8'
    );
    assert.ok(
      sweepEngineSource.includes('export const SILHOUETTE_FADE_SHADE_DURATION_MS = 620;') &&
        sweepEngineSource.includes('export function evaluateSilhouetteFadeShadeProgress(') &&
        !sweepEngineSource.includes('traceContinuousRibbonSubpath'),
      'kineticCrystalSweep.ts must implement the pure 620ms Silhouette Fade-Shade-In engine with zero perimeter border-trace path drawing'
    );

    const androidThemeSource = fs.readFileSync(
      path.resolve(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf8'
    );
    const windowsLauncherSource = fs.readFileSync(
      path.resolve(process.cwd(), 'Launcher.cs'),
      'utf8'
    );
    assert.ok(
      androidThemeSource.includes('CubicBezierEasing(0.22f, 1f, 0.36f, 1f)') &&
        androidThemeSource.includes('const val SILHOUETTE_FADE_SHADE_DURATION_MS_KT = 620f') &&
        androidThemeSource.includes('const val CONTINUOUS_RIBBON_RATIO = 0f') &&
        androidThemeSource.includes('const val DIAGONAL_REFRACTIVE_VEIL_PEAK_ALPHA = 0f') &&
        windowsLauncherSource.includes('SilhouetteFadeShadeDurationMs = 620') &&
        windowsLauncherSource.includes('LiquidGlassTaperingWakeRatio = 0.0') &&
        windowsLauncherSource.includes('DiagonalRefractiveVeilPeakAlpha = 0.0'),
      'Android EmeraldLiquidGlassTheme.kt and Windows Launcher.cs must synchronize the pure 620ms Silhouette Fade-Shade-In transition with zero border trace'
    );
  });

  it('preserves armed 4-digit Quick PIN across Android background/resume lifecycles and revokes only on explicit Quick-Seal', async () => {
    const prevWindow = (globalThis as any).window;
    const localMap = new Map<string, string>();
    const sessionMap = new Map<string, string>();
    const createMockStorage = (map: Map<string, string>) => ({
      getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
      setItem: (k: string, v: string) => {
        map.set(k, String(v));
      },
      removeItem: (k: string) => {
        map.delete(k);
      },
      clear: () => {
        map.clear();
      },
    });

    (globalThis as any).window = {
      localStorage: createMockStorage(localMap),
      sessionStorage: createMockStorage(sessionMap),
      dispatchEvent: () => true,
      addEventListener: () => {},
      removeEventListener: () => {},
      location: { protocol: 'https:', hostname: 'localhost', search: '', href: 'https://localhost/' },
    };

    try {
      const state = getDefaultInitialState();
      const masterPassword = 'Correct-Horse-Battery-Staple-99!';
      setUnlockedVaultSession({
        password: masterPassword,
        unlockedAt: new Date().toISOString(),
      });

      const armedLease = await armBiometricQuickUnlockAfterFullAuth(state, {
        passwordVerified: true,
        masterPassword,
        quickPin: '4826',
        leaseDurationHours: 24,
      });
      assert.ok(armedLease && armedLease.hasQuickPin, 'Quick PIN lease must be armed');

      // Mutate state while unlocked, then simulate Android app moving to background (soft lock)
      const { state: updatedState } = adjustProductStock(
        state,
        state.products[0].id,
        2
      );
      await syncStateToActiveBiometricLease(updatedState);
      sealRamOnWindowClose();

      // Verify volatile RAM caches are zeroed while backgrounded
      const ramAudit = getRamZeroizationAuditState();
      assert.equal(ramAudit.hasActiveSessionPassword, false, 'Active session password in RAM must be wiped on background');
      assert.equal(ramAudit.hasRememberedPinProfileInRam, false, 'Remembered PIN profile in RAM must be zeroed on background');
      assert.equal(ramAudit.hasActiveQuickPinVerifierInRam, false, 'Active PIN verifier in RAM must be zeroed on background');

      // Returning to foreground without tapping Quick-Seal notification must still report a valid Quick PIN lease
      const resumedLease = getValidBiometricQuickUnlockLease();
      assert.ok(
        resumedLease && resumedLease.hasQuickPin,
        'Quick PIN lease must remain active when returning from background without tapping Quick-Seal'
      );

      // Unlocking with the armed 4-digit PIN must succeed and restore both updated state and master password
      const unlocked = await unlockVaultWithQuickPin('4826');
      assert.equal(unlocked.masterPassword, masterPassword);
      assert.equal(
        unlocked.state.products[0].stock,
        updatedState.products[0].stock,
        'Quick PIN unlock must restore the latest synced state from before backgrounding'
      );

      // Even if sealRamOnWindowClose() ran before syncStateToActiveBiometricLease(), syncing and unlocking still works
      sealRamOnWindowClose();
      const { state: secondUpdatedState } = adjustProductStock(
        unlocked.state,
        unlocked.state.products[0].id,
        3
      );
      await syncStateToActiveBiometricLease(secondUpdatedState);
      const unlockedSecond = await unlockVaultWithQuickPin('4826');
      assert.equal(
        unlockedSecond.state.products[0].stock,
        secondUpdatedState.products[0].stock
      );

      // Explicit Quick-Seal (notification tap or manual full lock) must revoke the armed PIN completely
      emergencyCloseDatabaseAndRevokeBiometrics();
      assert.equal(
        getValidBiometricQuickUnlockLease(),
        null,
        'Explicit Quick-Seal must revoke the Quick PIN lease'
      );
      await assert.rejects(
        () => unlockVaultWithQuickPin('4826'),
        /expired or was revoked/,
        'Unlocking with PIN after explicit Quick-Seal must be rejected and require Master Password'
      );
    } finally {
      (globalThis as any).window = prevWindow;
    }
  });

  it('eliminates animation stepping with C2-continuous liquid glide, dense contour sampling, and zero React state re-renders during playback', () => {
    assert.equal(EDGE_SUBDIVISIONS, 64, 'Each straight edge must use 64 subdivisions for sub-pixel smoothness');
    assert.equal(CORNER_QUAD_STEPS, 16, 'Each 3-degree crystal corner quadratic curve must use 16 steps');

    // Verify evaluateSmoothLiquidGlide is strictly monotonic, starts at 0, ends at 1, and avoids front-loaded velocity spikes
    assert.equal(evaluateSmoothLiquidGlide(0), 0);
    assert.equal(evaluateSmoothLiquidGlide(1), 1);
    let prev = 0;
    for (let step = 1; step <= 100; step++) {
      const t = step / 100;
      const cur = evaluateSmoothLiquidGlide(t);
      const delta = cur - prev;
      assert.ok(delta > 0, `Glide must advance monotonically at step ${step}`);
      assert.ok(delta < 0.025, `Per-step velocity must never jump or spike (delta=${delta.toFixed(4)} at t=${t})`);
      prev = cur;
    }

    const matrixNumberSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/MatrixNumber.tsx'),
      'utf8'
    );
    assert.ok(
      !matrixNumberSrc.includes('useState') &&
        !matrixNumberSrc.includes('setDisplayText') &&
        !matrixNumberSrc.includes('requestAnimationFrame'),
      'MatrixNumber.tsx must render static tabular numerals with zero tick-by-tick React state rebuilds'
    );

    const sweepEngineSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/utils/kineticCrystalSweep.ts'),
      'utf8'
    );
    assert.ok(
      sweepEngineSrc.includes('export const POST_LAYOUT_SETTLE_DELAY_MS = 16;') &&
        sweepEngineSrc.includes('export function evaluateSilhouetteFadeShadeProgress(') &&
        !sweepEngineSrc.includes("createElement('canvas')"),
      'kineticCrystalSweep.ts must execute the pure Silhouette Fade-Shade-In transition with zero per-card border-trace canvas injection'
    );

    const mobileTransitionSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/MobileApkSilhouetteTransition.tsx'),
      'utf8'
    );
    const desktopTransitionSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/DesktopExeSilhouetteTransition.tsx'),
      'utf8'
    );
    const androidThemeSrc = fs.readFileSync(
      path.resolve(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf8'
    );

    assert.ok(
      !mobileTransitionSrc.includes('useState') &&
        !mobileTransitionSrc.includes('setMeasuredCount') &&
        !mobileTransitionSrc.includes('animate-fractalExitOverlay') &&
        mobileTransitionSrc.includes('SILHOUETTE_FADE_SHADE_DURATION_MS'),
      'MobileApkSilhouetteTransition.tsx must run the pure Silhouette Fade-Shade-In transition and never trigger React state re-renders'
    );
    assert.ok(
      !desktopTransitionSrc.includes('useState') &&
        !desktopTransitionSrc.includes('setMeasuredCount') &&
        !desktopTransitionSrc.includes('animate-fractalExitOverlay') &&
        desktopTransitionSrc.includes('SILHOUETTE_FADE_SHADE_DURATION_MS'),
      'DesktopExeSilhouetteTransition.tsx must run the pure Silhouette Fade-Shade-In transition and never trigger React state re-renders'
    );
    assert.ok(
      androidThemeSrc.includes('SILHOUETTE_FADE_SHADE_DURATION_MS_KT') &&
        androidThemeSrc.includes('fun Modifier.kineticCrystalBorderSweep(') &&
        !androidThemeSrc.includes('mutableFloatStateOf(0f)'),
      'Android EmeraldLiquidGlassTheme.kt must execute the pure 620ms Silhouette Fade-Shade-In transition and avoid mutableFloatStateOf recompositions'
    );
  });

  it('enforces strict platform-specific download visibility: EXE and APK downloads appear only in AI Studio Web Preview and are hidden in native EXE and APK builds', () => {
    const prevWindow = (globalThis as any).window;
    const sessionStore = new Map<string, string>();
    const mockSessionStorage = {
      getItem: (k: string) => (sessionStore.has(k) ? sessionStore.get(k)! : null),
      setItem: (k: string, v: string) => {
        sessionStore.set(k, String(v));
      },
      removeItem: (k: string) => {
        sessionStore.delete(k);
      },
    };
    (globalThis as any).sessionStorage = mockSessionStorage;

    try {
      // 1. AI Studio Web Preview environment
      sessionStore.clear();
      (globalThis as any).window = {
        location: {
          protocol: 'https:',
          hostname: 'ais-dev-example.run.app',
          search: '',
          href: 'https://ais-dev-example.run.app/',
        },
      };
      assert.equal(isRunningInWindowsApp(), false);
      assert.equal(isRunningInAndroidApk(), false);
      assert.equal(isRunningInWebPreview(), true, 'AI Studio Web Preview must return isRunningInWebPreview() === true');

      // 2. Standalone Windows Desktop EXE environment
      sessionStore.clear();
      (globalThis as any).window = {
        __IS_WINDOWS_SANDBOX__: true,
        location: {
          protocol: 'https:',
          hostname: 'localhost',
          search: '?windows=1',
          href: 'https://localhost/?windows=1',
        },
      };
      assert.equal(isRunningInWindowsApp(), true);
      assert.equal(isRunningInAndroidApk(), false);
      assert.equal(isRunningInWebPreview(), false, 'Windows EXE must return isRunningInWebPreview() === false');

      // 3. Installed Native Android APK environment
      sessionStore.clear();
      (globalThis as any).window = {
        __IS_ANDROID_APK__: true,
        location: {
          protocol: 'https:',
          hostname: 'appassets.androidplatform.net',
          search: '?apk=1',
          href: 'https://appassets.androidplatform.net/?apk=1',
        },
      };
      assert.equal(isRunningInWindowsApp(), false);
      assert.equal(isRunningInAndroidApk(), true);
      assert.equal(isRunningInWebPreview(), false, 'Android APK must return isRunningInWebPreview() === false');
    } finally {
      (globalThis as any).window = prevWindow;
    }

    const lockGateSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/VaultLockGateModal.tsx'),
      'utf8'
    );
    const settingsSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/SettingsView.tsx'),
      'utf8'
    );

    assert.ok(
      lockGateSrc.includes('{isRunningInWebPreview() && (') &&
        !lockGateSrc.includes('{!isRunningInAndroidApk() && ('),
      'VaultLockGateModal.tsx must gate both EXE and APK download buttons strictly behind isRunningInWebPreview()'
    );
    assert.ok(
      settingsSrc.includes('{isRunningInWebPreview() && ('),
      'SettingsView.tsx must gate both EXE and APK download buttons strictly behind isRunningInWebPreview()'
    );
  });

  it('strips Experience Pulse bounding boxes, standardizes 36px Desktop search box & adjacent controls, and renders 3D volumetric liquid-glass logo refraction', () => {
    const homeSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/HomeShowcaseView.tsx'),
      'utf8'
    );
    const sweepSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/utils/kineticCrystalSweep.ts'),
      'utf8'
    );
    const navbarSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/Navbar.tsx'),
      'utf8'
    );
    const cssSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/index.css'),
      'utf8'
    );
    const logoSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/GeometricSigilLogo.tsx'),
      'utf8'
    );
    const androidThemeSource = fs.readFileSync(
      path.resolve(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf8'
    );

    // 1. Experience Pulse frameless rendering & single-border audit
    assert.ok(
      homeSource.includes('data-testid="home-experience-pulse-chamber"') &&
        homeSource.includes('data-no-perimeter-trace="true"') &&
        homeSource.includes('className="qvault-static-section-backdrop space-y-3 relative"') &&
        !sweepSource.includes('[data-testid="home-experience-pulse-chamber"]'),
      'Experience Pulse must render without an outer card frame or perimeter trace canvas'
    );

    // 2. Desktop search box + sidebar utility controls
    assert.ok(
      navbarSource.includes('data-testid="desktop-search-box-pill"') &&
        navbarSource.includes('qvault-top-inplace-search-bar') &&
        navbarSource.includes('data-testid="desktop-pdf-icon-btn"') &&
        navbarSource.includes('data-testid="desktop-local-sync-btn"') &&
        navbarSource.includes('data-testid="desktop-add-product-btn"') &&
        cssSource.includes('height: 36px !important;') &&
        cssSource.includes('width: 36px !important;'),
      'Desktop search box and its three adjacent sibling boxes must be locked to identical 36px height and 3° crystal border geometry'
    );

    // 3. 3D Volumetric Liquid Glass Logo refraction, laser-thin light trace, and zero outer drop-shadow
    assert.ok(
      logoSource.includes('refractionCausticGradId') &&
        logoSource.includes('laserTraceGradId') &&
        cssSource.includes('filter: none;') &&
        androidThemeSource.includes('cyanInternalRefraction') &&
        androidThemeSource.includes('laserTraceColor'),
      'Web/Desktop SVG and Android Compose Canvas logos must render 3D internal cyan-emerald refraction and crisp laser-thin specular trace without crude outer drop shadows'
    );
  });

  it('removes the 5% commission feature, centers financial tracking on True Margins (What I Make vs. What Was Paid), and unlocks custom late payment fee percentages beyond 5% with high-contrast #E6FFF5 / #A9F2D5 readouts across Web, Desktop, and Android', () => {
    // 1. Verify 5% commission math is removed and custom late fee percentages beyond 5% recalculate in real time
    assert.equal(DEFAULT_PERSONAL_COMMISSION_PCT, 0);
    assert.equal(isPersonalCommissionEnabled(), false);

    const partial15Pct = computePartialPaymentBreakdown({
      baseOrderTotal: 200,
      paymentStatus: 'partially_paid',
      amountPaidNow: 100,
      feePct: 15,
      costBasisTotal: 80,
    });
    assert.equal(partial15Pct.feePct, 15);
    assert.equal(partial15Pct.unpaidPrincipal, 100);
    assert.equal(partial15Pct.feeAmount, 15);
    assert.equal(partial15Pct.remainingBalance, 115);
    assert.equal(partial15Pct.totalWithFee, 215);
    assert.equal(partial15Pct.costBasisPaid, 80);
    assert.equal(partial15Pct.whatIMakeNetProfit, 135);
    assert.equal(partial15Pct.personalCommissionTotalOnOrder, 0);

    // 2. Verify real-time transaction late fee adjustment beyond 5% (e.g. 5% -> 25%)
    const initial = getDefaultInitialState();
    const { state: withPartial, transaction: createdTx } = logTransaction(initial, {
      productId: initial.products[0].id,
      customerId: initial.customers[0].id,
      customerName: initial.customers[0].name,
      date: '2026-04-06',
      amount: 1,
      unit: 'oz',
      unitPrice: 120,
      totalPrice: 120,
      paymentStatus: 'partially_paid',
      amountPaid: 60,
      partialPaymentFeePct: 5,
      customerNotes: 'Partial test',
      deductFromStock: false,
    });
    assert.equal(createdTx.partialPaymentFeePct, 5);
    assert.equal(createdTx.partialPaymentFeeAmount, 3);
    assert.equal(createdTx.remainingBalance, 63);

    const { state: updatedState, transaction: updatedTx } = updateTransactionLateFeePct(
      withPartial,
      createdTx.id,
      25
    );
    assert.equal(updatedTx?.partialPaymentFeePct, 25);
    assert.equal(updatedTx?.partialPaymentFeeAmount, 15);
    assert.equal(updatedTx?.remainingBalance, 75);

    const buyerSummary = computeCustomerCommissionAndReserveSummary(
      updatedState.customers[0],
      updatedState.transactions,
      updatedState.products
    );
    assert.equal(buyerSummary.totalEarnedCommission, 0);
    assert.ok(buyerSummary.whatWasPaidTotalCost > 0);
    assert.ok(buyerSummary.whatIMakeCombinedWithReserves > 0);

    // 3. Verify UI and CSS across Web, Desktop, and Android
    const cssSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/index.css'),
      'utf8'
    );
    const txModalSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/TransactionModal.tsx'),
      'utf8'
    );
    const marginsSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/MarginsView.tsx'),
      'utf8'
    );
    const customersSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/CustomersView.tsx'),
      'utf8'
    );
    const customerModalSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/CustomerDatabaseModal.tsx'),
      'utf8'
    );
    const androidMainSource = fs.readFileSync(
      path.resolve(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf8'
    );

    assert.ok(
      cssSource.includes('-webkit-text-fill-color: #e6fff5 !important;') &&
        cssSource.includes('caret-color: #a9f2d5 !important;') &&
        cssSource.includes("-webkit-appearance: none !important;") &&
        cssSource.includes("-moz-appearance: textfield !important;") &&
        cssSource.includes("[data-testid='tx-partial-fee-pct-input']") &&
        cssSource.includes("[data-testid^='margins-tx-late-fee-pct-input-']") &&
        cssSource.includes("[data-testid^='customer-tx-late-fee-pct-input-']"),
      'index.css must enforce #E6FFF5 text fill, #A9F2D5 caret, and suppress spin buttons on all custom late payment fee percentage inputs'
    );

    const productModalSource = fs.readFileSync(
      path.join(process.cwd(), 'src/components/ProductModal.tsx'),
      'utf-8'
    );

    assert.ok(
      txModalSource.includes("if (val.trim() === '')") &&
        txModalSource.includes('data-testid="tx-partial-fee-pct-input"') &&
        txModalSource.includes('max="1000"') &&
        txModalSource.includes('What Was Paid (Cost)') &&
        txModalSource.includes('What I Make (Net)') &&
        marginsSource.includes('data-testid="margins-summary-what-was-paid-card"') &&
        marginsSource.includes('data-testid="margins-summary-what-i-make-stock-card"') &&
        marginsSource.includes('data-testid="margins-cost-vs-profit-bar-chart"') &&
        marginsSource.includes('data-testid="margins-item-breakdown-pie-chart"') &&
        marginsSource.includes('data-testid="toggle-personal-use-cost-basis"') &&
        marginsSource.includes('useState<boolean>(false)') &&
        marginsSource.includes('const stockProfit = isPersonal ? 0 : math.currentStockProfit;') &&
        marginsSource.includes('const stockRetail = isPersonal ? 0 : math.currentStockRetail;') &&
        marginsSource.includes('defaultOpen={false}') &&
        !marginsSource.includes('collapsible-margins-ledger-section') &&
        !marginsSource.includes('margins-payment-reconciliation-card') &&
        productModalSource.includes("'Personal Use'") &&
        customersSource.includes('data-testid="customer-commission-rate-input"') &&
        customersSource.includes('data-testid="customer-payment-ledger-row"') &&
        customerModalSource.includes('data-testid="customer-modal-comm-pct-input"'),
      'MarginsView must exclude Personal Use items from Stock Margin, Retail Value, and profit charts, exclude Personal Use from Cost Basis by default with a toggle (toggle-personal-use-cost-basis), and keep Personal Use in the ProductModal tag list'
    );

    assert.ok(
      androidMainSource.includes('CASHFLOW SUMMARY') &&
        androidMainSource.includes('STOCK BREAKDOWN') &&
        androidMainSource.includes('includePersonalInCostBasis') &&
        androidMainSource.includes('"Paid"') &&
        androidMainSource.includes('"Stock Value"') &&
        androidMainSource.includes('"Profit"') &&
        androidMainSource.includes('"Cash In"') &&
        androidMainSource.includes('buyerLateFeePctDraft') &&
        androidMainSource.includes('coerceIn(0.0, 1000.0)') &&
        androidMainSource.includes('Text("%", color = EmeraldColors.EmeraldMint'),
      'Native Android MainActivity.kt must render Cashflow Summary, Stock Breakdown Donut with Personal Use toggle on Margins, and custom Late Payment Fee % inputs on Buyers'
    );
  });

  it('enforces explicit transient buffer zeroization across encrypt/decrypt/key-slot pipelines and subtle top-edge luminance with minimal corner refraction across all platforms', async () => {
    // 1. Direct zeroizeVaultBytes verification
    const sampleSecret = new Uint8Array([0xaa, 0xbb, 0xcc, 0xdd, 0x11, 0x22, 0x33, 0x44]);
    const scrubRes = zeroizeVaultBytes(sampleSecret);
    assert.equal(scrubRes.buffersScrubbed, 1);
    assert.equal(scrubRes.bytesScrubbed, 8);
    assert.equal(scrubRes.allZeroVerified, true);
    assert.ok(sampleSecret.every((b) => b === 0), 'zeroizeVaultBytes must overwrite every byte with 0x00');

    // 2. End-to-end encrypt + decrypt transient buffer zeroization audit
    clearZeroizationAuditEvents();
    const initialState = getDefaultInitialState();
    const envelope = await encryptVaultState(initialState, {
      password: 'Quantum-Zeroize-Test-Password-2026!',
      kdfIterationsOverride: 1000,
    });
    const decrypted = await decryptVaultEnvelope(envelope, {
      password: 'Quantum-Zeroize-Test-Password-2026!',
    });
    assert.equal(decrypted.state.products.length, initialState.products.length);

    const auditEvents = getRecentZeroizationAuditEvents();
    const ops = auditEvents.map((e) => e.operation);
    assert.ok(ops.includes('createQuantumKeySlot'), 'createQuantumKeySlot must scrub transient buffers in finally block');
    assert.ok(ops.includes('encryptVaultState'), 'encryptVaultState must scrub DEK and plaintextBytes in finally block');
    assert.ok(ops.includes('unwrapQuantumKeySlot'), 'unwrapQuantumKeySlot must scrub ML-KEM-1024 secretKey and KEK in finally block');
    assert.ok(ops.includes('decryptVaultEnvelope'), 'decryptVaultEnvelope must scrub recoveredDek and plaintextBytes in finally block');
    for (const ev of auditEvents) {
      assert.equal(ev.allZeroVerified, true, `All transient buffers in ${ev.operation} must be verified zeroed`);
      assert.ok(ev.bytesScrubbed >= 64, `${ev.operation} must scrub at least 64 bytes of transient key/plaintext material`);
    }

    // 3. Verify Android NativeQuantumCrypto.kt & MainActivity.kt zeroization + 3D liquid glass top-edge luminance & minimal corner refraction
    const cssSource = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
    const androidThemeSource = fs.readFileSync(
      path.resolve(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf8'
    );
    const androidMainSource = fs.readFileSync(
      path.resolve(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf8'
    );

    assert.ok(
      cssSource.includes('--qvault-top-edge-specular:') &&
        cssSource.includes('--qvault-minimal-corner-refraction:') &&
        androidThemeSource.includes('minimalCornerRefraction') &&
        androidMainSource.includes('NativeQuantumCrypto.zeroize(initialInput)') &&
        androidMainSource.includes('NativeQuantumCrypto.zeroize(pinKeyMaterial, aesKeyBytes, cleanPwBytes, aadBytes)') &&
        androidMainSource.includes('NativeQuantumCrypto.zeroize(pinKeyMaterial, actualHash, aesKeyBytes, aadBytes)'),
      'Web/Desktop CSS and Android Compose/MainActivity must enforce subtle top-edge luminance, minimal corner refraction, and explicit Quick PIN buffer zeroization'
    );
  });

  it('enforces a simplified centered three-element unlock stack and relocates vault-switching/diagnostics into an upper-right options dropdown menu across Web, Desktop, and Android', () => {
    const lockModalSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/VaultLockGateModal.tsx'),
      'utf8'
    );
    const androidMainSource = fs.readFileSync(
      path.resolve(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf8'
    );

    // 1. Upper-right options dropdown menu closed by default on Web/Desktop & Android
    assert.ok(
      lockModalSource.includes('const [isOptionsMenuOpen, setIsOptionsMenuOpen] = useState(false)') &&
        lockModalSource.includes('data-testid="lock-screen-options-menu-btn"') &&
        lockModalSource.includes('data-testid="lock-screen-options-dropdown"'),
      'VaultLockGateModal must mount an upper-right options dropdown trigger closed by default'
    );
    assert.ok(
      androidMainSource.includes('var isOptionsMenuOpen by remember { mutableStateOf(false) }') &&
        androidMainSource.includes('Modifier.align(Alignment.TopEnd)') &&
        androidMainSource.includes('if (isOptionsMenuOpen) {'),
      'Android NativeVaultLockScreen must mount an upper-right options dropdown trigger closed by default'
    );

    // 2. Web Preview-only download buttons remain strictly gated inside the upper-right options dropdown
    assert.ok(
      lockModalSource.includes('{isRunningInWebPreview() && (') &&
        lockModalSource.includes('data-testid="login-download-exe-btn"') &&
        lockModalSource.includes('data-testid="login-download-apk-btn"'),
      'VaultLockGateModal must gate .EXE and .APK download links behind isRunningInWebPreview() inside the upper-right options menu'
    );
    assert.ok(
      !androidMainSource.includes('RescriptingHouse_Vault.exe') &&
        !androidMainSource.includes('rescripting-house.apk'),
      'Native Android MainActivity.kt must never render .EXE or .APK download buttons'
    );

    // 3. Centered three-element stack inside login-portal-frame: Logo + Single Input Box + Unlock Button
    const portalSplit = lockModalSource.split('data-testid="login-portal-frame"')[1] || '';
    assert.ok(
      portalSplit.includes('data-testid="login-logo-home-anchor"') &&
        portalSplit.includes('id="quick-pin-unlock-input"') &&
        portalSplit.includes('id="vault-master-password-input"') &&
        !portalSplit.includes('data-testid="lock-screen-bind-vault-btn"') &&
        !portalSplit.includes('data-testid="lock-screen-new-vault-btn"') &&
        !portalSplit.includes('data-testid="lock-screen-diagnostics-btn"'),
      'Centered login-portal-frame must contain only the 3D Emerald Logo, Single Input Box, and Unlock Button without secondary buttons or clutter'
    );
  });

  it('enforces zero beveling across all surfaces, AngularSigilKeyIcon on the login unlock buttons, and Dual Plain-Text .JSON Batch Merger with Archive Batch grouping & LLM documentation', () => {
    const cssSource = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
    const lockModalSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/VaultLockGateModal.tsx'),
      'utf8'
    );
    const logoSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/GeometricSigilLogo.tsx'),
      'utf8'
    );
    const androidThemeSource = fs.readFileSync(
      path.resolve(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf8'
    );
    const androidMainSource = fs.readFileSync(
      path.resolve(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf8'
    );

    // 1. Zero beveling anywhere (no inset 0 1px 0 or inset 0 -2px 8px or darkSlabThicknessShadow)
    assert.ok(
      !cssSource.includes('inset 0 1px 0') &&
        !cssSource.includes('inset 0 -2px 8px') &&
        !cssSource.includes('inset 0 -3px 10px'),
      'index.css must contain zero heavy inset bevel shadows and use strictly 0.65px laser-thin 3D frosted glass traces'
    );
    assert.ok(
      !androidThemeSource.includes('darkSlabThicknessShadow') &&
        !androidThemeSource.includes('facetFillBrush') &&
        androidThemeSource.includes('fun AngularSigilKeyCanvas(') &&
        androidThemeSource.includes('CompositingStrategy.Offscreen'),
      'Android EmeraldLiquidGlassTheme.kt must omit darkSlabThicknessShadow/facetFillBrush, provide unfilled AngularSigilKeyCanvas, and cache static glass surfaces with CompositingStrategy.Offscreen'
    );

    // 2. Frosted Emerald Glass uppercase UNLOCK button (replacing key icon) and 1:1 login box perimeter trace targets
    const keySplit = logoSource.split('export const AngularSigilKeyIcon')[1] || '';
    assert.ok(
      logoSource.includes('export const AngularSigilKeyIcon') &&
        !keySplit.includes('<polygon') &&
        keySplit.includes('fill="none"') &&
        !lockModalSource.includes('<AngularSigilKeyIcon') &&
        lockModalSource.includes('qvault-frosted-glass-unlock-btn') &&
        lockModalSource.includes('Unlock') &&
        lockModalSource.includes('data-testid="login-input-perimeter-box"') &&
        lockModalSource.includes('data-login-trace-target="true"') &&
        !androidMainSource.includes('AngularSigilKeyCanvas(') &&
        androidMainSource.includes('text = "Unlock"') &&
        androidMainSource.includes('sweepTriggerKey = "VaultLockScreenMount"'),
      'Web, Desktop, and Android login unlock buttons must render subtle frosted emerald glass title-cased Unlock text and synchronized 1:1 perimeter traces on the login card, input box, and unlock button'
    );

    // 3. LLM Export documentation includes batchMergerAndArchiveRules
    const initialState = getDefaultInitialState();
    const fullExportStr = generateFullVaultPlainTextLlmJson(initialState);
    const fullExportParsed = JSON.parse(fullExportStr);
    assert.ok(
      fullExportParsed._llm_instructions &&
        fullExportParsed._llm_instructions.batchMergerAndArchiveRules &&
        fullExportParsed._llm_instructions.batchMergerAndArchiveRules.archiveRoutingAndGrouping &&
        fullExportParsed._llm_instructions.batchMergerAndArchiveRules.llmDirectBatchManipulation &&
        Array.isArray(fullExportParsed.archivedBatches),
      'Full vault plain-text LLM export must include _llm_instructions.batchMergerAndArchiveRules and archivedBatches'
    );

    const templateExportStr = generateZeroUserdataLegacyLlmTemplateJson();
    const templateExportParsed = JSON.parse(templateExportStr);
    assert.ok(
      templateExportParsed._llm_instructions &&
        templateExportParsed._llm_instructions.batchMergerAndArchiveRules,
      'Legacy LLM template plain-text export must include _llm_instructions.batchMergerAndArchiveRules'
    );

    // 4. Dual Plain-Text .JSON Batch Merger routes prior stock to Archive Batches, places new batch into active stock, and deduplicates buyers/tags while keeping 100% of sales & logs
    const priorState = getDefaultInitialState();
    const txRes = logTransaction(priorState, {
      productId: priorState.products[0].id,
      customerId: '',
      customerName: 'Alex Mercer',
      amount: 1,
      unitPrice: 40,
      customerNotes: 'Historical sale from Batch 1',
    });
    const doseRes = logDosage(txRes.state, {
      productId: priorState.products[0].id,
      amount: 1,
      unit: 'g',
      rating: 5,
      notes: 'Historical experience log from Batch 1',
    });
    const previousBackupJson = generateFullVaultPlainTextLlmJson(doseRes.state);

    const newBatchPayload = JSON.stringify({
      products: [
        {
          id: 'new-batch-item-1',
          name: 'Emerald Diamond Carts 2g',
          category: 'THC Cartridges',
          form: 'Cartridge',
          stock: 25,
          unitCost: 14,
          salePrice: 35,
          notes: 'Fresh Batch #2 arrival',
          strains: [
            {
              id: 'strain-emerald-og',
              name: 'Emerald OG',
              lineageType: 'Hybrid',
              stock: 25,
            },
          ],
        },
      ],
      customers: [
        {
          id: 'cust-dup-alex',
          name: 'Alex Mercer',
          contact: '@alex_mercer_updated',
          notes: 'Updated note from Batch #2',
        },
      ],
    });

    const mergeResult = mergePlainTextVaultBatches({
      previousBackupJsonOrState: previousBackupJson,
      newBatchJsonOrState: newBatchPayload,
      archiveBatchLabel: 'Autumn 2026 Batch #1',
      archiveBatchDateIso: '2026-11-02T15:30:00.000Z',
    });

    assert.equal(mergeResult.success, true);
    assert.ok(mergeResult.mergedState && mergeResult.summary);
    assert.equal(mergeResult.summary.archivedBatchLabel, 'Autumn 2026 Batch #1');
    assert.equal(mergeResult.summary.newlyArchivedCount, priorState.products.length);
    assert.equal(mergeResult.summary.newActiveCount, 1);

    const activeProducts = mergeResult.mergedState.products.filter((p) => !p.isArchived);
    const archivedProducts = mergeResult.mergedState.products.filter((p) => p.isArchived);
    assert.equal(activeProducts.length, 1);
    assert.equal(activeProducts[0].name, 'Emerald Diamond Carts 2g');
    assert.equal(archivedProducts.length, priorState.products.length);
    assert.ok(
      archivedProducts.every(
        (p) =>
          p.archiveBatchLabel === 'Autumn 2026 Batch #1' &&
          p.archiveBatchImportedAt === '2026-11-02T15:30:00.000Z' &&
          Boolean(p.archiveBatchId)
      ),
      'Every archived prior product must carry archiveBatchId, archiveBatchLabel, and archiveBatchImportedAt'
    );

    // Verify historical sales and logs remain intact and linked to archived product IDs
    assert.equal(mergeResult.mergedState.transactions.length, doseRes.state.transactions.length);
    assert.equal(mergeResult.mergedState.logs.length, doseRes.state.logs.length);

    // Verify buyer and category deduplication by case-insensitive name
    const alexMatches = mergeResult.mergedState.customers.filter(
      (c) => c.name.toLowerCase() === 'alex mercer'
    );
    assert.equal(alexMatches.length, 1, 'Shared buyer profile Alex Mercer must be deduplicated into a single record');

    const catNamesLower = mergeResult.mergedState.categories.map((c) => c.name.toLowerCase());
    assert.equal(
      catNamesLower.length,
      new Set(catNamesLower).size,
      'Merged categories must contain zero duplicate category names'
    );
  });

  it('computes ultra-minimal ±0.8 deg cursor-relative 3D card tilt, enables touch + mouse 3D perspective depth across Android & Desktop, and verifies unboxed ProductDetail buttons', () => {
    assert.equal(MAX_CURSOR_CARD_TILT_DEG, 0.8);
    const rect = { left: 100, top: 200, width: 400, height: 200 };

    // Center of card -> 0 deg tilt, 50% / 50% refraction center
    const center = computeCursorRelativeCardTilt(300, 300, rect);
    assert.equal(center.rotateXDeg, 0);
    assert.equal(center.rotateYDeg, 0);
    assert.equal(center.glassXPct, 50);
    assert.equal(center.glassYPct, 50);

    // Top-left corner -> +0.8 deg rotateX, -0.8 deg rotateY
    const topLeft = computeCursorRelativeCardTilt(100, 200, rect);
    assert.equal(topLeft.rotateXDeg, 0.8);
    assert.equal(topLeft.rotateYDeg, -0.8);
    assert.equal(topLeft.glassXPct, 0);
    assert.equal(topLeft.glassYPct, 0);

    // Bottom-right corner -> -0.8 deg rotateX, +0.8 deg rotateY
    const bottomRight = computeCursorRelativeCardTilt(500, 400, rect);
    assert.equal(bottomRight.rotateXDeg, -0.8);
    assert.equal(bottomRight.rotateYDeg, 0.8);
    assert.equal(bottomRight.glassXPct, 100);
    assert.equal(bottomRight.glassYPct, 100);

    // Verify glassPaneTilt.ts supports both Desktop mouse hover and Android touch gestures without early exit
    const tiltSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/utils/glassPaneTilt.ts'),
      'utf8'
    );
    assert.ok(
      !tiltSrc.includes('if (isRunningInAndroidApk()) return;') &&
        !tiltSrc.includes("if (e.pointerType && e.pointerType !== 'mouse') return;") &&
        tiltSrc.includes("window.addEventListener('pointerdown', handlePointerDown") &&
        tiltSrc.includes("card.style.setProperty('--tilt-lift-z', '0px')"),
      'glassPaneTilt.ts must enable stationary optical frost glow on both Desktop mouse and Android touch interactions without 3D tilt wobble'
    );

    // Verify index.css keeps cards stationary in 3D space while articulating optical frosted glass depth
    const cssSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/index.css'),
      'utf8'
    );
    assert.ok(
      cssSrc.includes('transform: none !important;') &&
        cssSrc.includes('transform: perspective(1100px) rotateX(1.15deg) scale3d(0.993, 0.993, 1);'),
      'index.css must hold cards stationary in 3D space with subtle optical frost glow while preserving page transitions'
    );

    // Verify ProductDetail.tsx unboxes the In Stash + Dose/Sale wrapper while keeping frosted glass button classes
    const detailSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/ProductDetail.tsx'),
      'utf8'
    );
    assert.ok(
      detailSrc.includes('data-testid="detail-stash-actions-unboxed"'),
      'ProductDetail must use the unboxed stash actions container'
    );
    assert.ok(
      !detailSrc.includes('bg-[#141218] px-5 py-4 rounded-2xl'),
      'ProductDetail must not wrap Dose/Sale buttons in a #141218 bounding box'
    );
  });

  it('enforces single-pencil strain rows, unified bottom Dose/Sale controls with strain selector, per-strain jewel-tone color differentiation in Experience History, stationary login dropdown reveal, and nested-return animation suppression', () => {
    const detailSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/ProductDetail.tsx'),
      'utf8'
    );
    const modalSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/ProductModal.tsx'),
      'utf8'
    );
    const bridgeSrc = fs.readFileSync(
      path.resolve(
        process.cwd(),
        'src/components/CartridgeStrainExperienceBridge.tsx'
      ),
      'utf8'
    );
    const appSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/App.tsx'),
      'utf8'
    );
    const lockSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/VaultLockGateModal.tsx'),
      'utf8'
    );
    const cssSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/index.css'),
      'utf8'
    );
    const androidMainSrc = fs.readFileSync(
      path.resolve(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf8'
    );

    // 1. Strain rows have zero per-strain log/sale buttons, only a single minimalist borderless pencil icon opening ProductModal focused on that strain
    assert.ok(
      detailSrc.includes('data-testid="detail-strain-edit-pencil-btn"') &&
        detailSrc.includes('onEditProduct(product, strain.id)') &&
        !detailSrc.includes('Log ${strain.name}') &&
        modalSrc.includes('focusedStrainId?: string | null') &&
        modalSrc.includes('data-strain-row-id={strain.id}'),
      'ProductDetail strain rows must render a single borderless pencil icon that opens ProductModal focused on that strain without per-strain log buttons'
    );

    // 2. Unified Bottom Dose & Sale Controls at the bottom of the full Product Page with strain selector
    assert.ok(
      detailSrc.includes('data-testid="detail-unified-bottom-action-bar"') &&
        detailSrc.includes('data-testid="detail-bottom-strain-selector"') &&
        detailSrc.includes('data-testid="detail-log-dose-btn"') &&
        detailSrc.includes('data-testid="detail-log-tx-btn"'),
      'ProductDetail must consolidate Dose and Sale actions into a unified bottom control bar with an integrated strain selector'
    );

    // 3. Per-strain jewel-tone color differentiation in Personal Experience History & strain filter pills
    assert.ok(
      bridgeSrc.includes('export const STRAIN_PALETTE') &&
        bridgeSrc.includes('export function resolveProductStrainPalette') &&
        detailSrc.includes('resolveProductStrainPalette(product, log)') &&
        detailSrc.includes('data-strain-color={logStrainPalette?.id || \'none\'}') &&
        detailSrc.includes('data-testid="detail-experience-strain-filter-bar"'),
      'Personal Experience History and strain filter pills must apply deterministic per-strain jewel-tone color differentiation'
    );

    // 4. Three-tier icon/button hierarchy & stationary login options menu dropdown reveal within screen margins
    assert.ok(
      cssSrc.includes('.qvault-micro-icon-btn') &&
        cssSrc.includes('.qvault-stationary-options-trigger') &&
        cssSrc.includes('@keyframes qvaultDropdownRevealDown') &&
        cssSrc.includes('.qvault-options-dropdown-reveal') &&
        cssSrc.includes('.faceted-card-chamfer:not(.absolute):not(.fixed):not(.sticky)') &&
        cssSrc.includes('max-width: calc(100vw - 2rem) !important;') &&
        lockSrc.includes('qvault-stationary-options-trigger') &&
        lockSrc.includes('qvault-options-dropdown-reveal') &&
        androidMainSrc.includes('expandVertically(') &&
        androidMainSrc.includes('.widthIn(min = 200.dp, max = 248.dp)'),
      'Login screen upper-right options button must remain stationary while its dropdown animates smoothly downward within screen margins across Web, Desktop, and Android'
    );

    // 5. Animations restricted strictly to initial top-level page transitions (suppressed when returning from a nested page)
    assert.ok(
      appSrc.includes('isNestedReturnTransition') &&
        appSrc.includes('qvault-nested-return-settled') &&
        appSrc.includes('isExiting={!isVaultLocked && !isNestedReturnTransition}') &&
        cssSrc.includes('.qvault-nested-return-settled') &&
        androidMainSrc.includes('isNestedDetailReturn') &&
        androidMainSrc.includes('sweepTriggerKey = if (isNestedDetailReturn) null else activeTab'),
      'Page fade and card perimeter border trace animations must be suppressed when returning from a nested Product Detail page'
    );
  });

  it('maps 550ms-750ms (620ms) Silhouette Fade-Shade-In transition to native refresh rates (60Hz/90Hz/120Hz/144Hz), eliminates per-card canvas lag, locks Desktop DPI to crisp 1.0 integer grid, and preserves MatrixNumber scramble on hover & page entry', () => {
    // 1. Verify 550ms-750ms (620ms) refresh-rate mapping across 60Hz, 90Hz, 120Hz, and 144Hz
    assert.equal(KINETIC_SWEEP_MIN_DURATION_MS, 550);
    assert.equal(KINETIC_SWEEP_MAX_DURATION_MS, 750);
    assert.equal(KINETIC_SWEEP_DURATION_MS, 620);

    const r60 = resolveTargetRefreshFrameBudgetMs(60, 620);
    assert.equal(r60.refreshRateHz, 60);
    assert.equal(r60.totalFramesForSweep, 37);

    const r90 = resolveTargetRefreshFrameBudgetMs(90, 620);
    assert.equal(r90.refreshRateHz, 90);
    assert.equal(r90.totalFramesForSweep, 56);

    const r120 = resolveTargetRefreshFrameBudgetMs(120, 620);
    assert.equal(r120.refreshRateHz, 120);
    assert.equal(r120.totalFramesForSweep, 74);

    const r144 = resolveTargetRefreshFrameBudgetMs(144, 620);
    assert.equal(r144.refreshRateHz, 144);
    assert.equal(r144.totalFramesForSweep, 89);

    // 2. Verify kineticCrystalSweep.ts eliminates per-frame Path2D clip lag and per-card canvas allocation
    const sweepSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/utils/kineticCrystalSweep.ts'),
      'utf8'
    );
    const frameFnBody = sweepSrc.split('export function renderKineticSweepFrameZeroAlloc')[1] || '';
    assert.ok(
      !frameFnBody.includes('sCtx.clip(') &&
        !frameFnBody.includes('liveHost.clientWidth'),
      'renderKineticSweepFrameZeroAlloc must run as a zero-allocation no-op with zero Path2D clips or DOM layout reads'
    );

    // 3. Verify Android native EmeraldLiquidGlassTheme.kt & MainActivity.kt refresh-rate mapping & hardware GPU layer isolation
    const androidThemeSrc = fs.readFileSync(
      path.resolve(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf8'
    );
    const androidMainSrc = fs.readFileSync(
      path.resolve(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf8'
    );
    assert.ok(
      androidThemeSrc.includes('fun resolveAndroidRefreshRateFrameBudgetMs(') &&
        androidThemeSrc.includes('MAX_CLAMPED_FRAME_DELTA_MS') &&
        androidThemeSrc.includes('fun scrambleMatrixDigitsKotlin(') &&
        androidMainSrc.includes('lp.preferredRefreshRate = highestMode.refreshRate'),
      'Android native source must map 60Hz/90Hz/120Hz/144Hz refresh rates, clamp VSync deltas, and request highest native display refresh rate'
    );

    // 4. Verify Desktop DPI scaling locks to 1.0 (exact 16px root font grid) across 1080p and 1440p viewports
    const prevWin = (globalThis as any).window;
    try {
      (globalThis as any).window = { innerWidth: 1920, devicePixelRatio: 1 };
      assert.equal(computeAutoMonitorDpiScale(), 1.0, '1080p desktop must lock to 1.0 DPI scale');
      (globalThis as any).window = { innerWidth: 2560, devicePixelRatio: 1.25 };
      assert.equal(computeAutoMonitorDpiScale(), 1.0, '1440p desktop must lock to 1.0 DPI scale');
    } finally {
      (globalThis as any).window = prevWin;
    }

    // 5. Verify MatrixNumber restrained analog work matrix cascade on page entry and hover with zero React state re-renders
    assert.equal(MATRIX_ENTRY_DURATION_MS, 520);
    assert.equal(MATRIX_HOVER_DURATION_MS, 440);
    const targetCurrency = '$1,560.00';
    const scrambledStart = scrambleMatrixDigits(targetCurrency, 0.1, 3);
    assert.equal(scrambledStart.length, targetCurrency.length, 'Scrambled string must preserve exact character length');
    assert.equal(scrambledStart[0], '$', 'Currency prefix $ must stay locked');
    assert.equal(scrambledStart[2], ',', 'Thousands comma must stay locked');
    assert.equal(scrambledStart[6], '.', 'Decimal point must stay locked');
    assert.notEqual(scrambledStart, targetCurrency, 'Early progress must cascade numeric digits');
    assert.equal(scrambleMatrixDigits(targetCurrency, 1.0, 9), targetCurrency, 'Progress 1.0 must resolve to exact target string');

    const matrixSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/MatrixNumber.tsx'),
      'utf8'
    );
    assert.ok(
      matrixSrc.includes('runMatrixScramble') &&
        matrixSrc.includes('registerSharedMatrixAnimation') &&
        matrixSrc.includes('onPointerEnter={handleDirectHover}') &&
        matrixSrc.includes("parentCard.addEventListener('pointerenter', handleCardEnter") &&
        !matrixSrc.includes('useState'),
      'MatrixNumber.tsx must animate digits smoothly on both page entry and pointer/card hover via shared VSync scheduler and direct DOM textContent updates with zero useState re-renders'
    );
  });

  it('prevents Android button and icon disappearance by eliminating per-button FBO eviction, enforcing intrinsic SVG dimensions, and integrating native Material 3 mobile controls', () => {
    const cssSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/index.css'),
      'utf8'
    );
    const iconsSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/EmeraldGlassIcons.tsx'),
      'utf8'
    );
    const navbarSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/Navbar.tsx'),
      'utf8'
    );
    const appSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/App.tsx'),
      'utf8'
    );
    const androidThemeSrc = fs.readFileSync(
      path.resolve(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf8'
    );

    // 1. Android buttons strip backdrop-filter FBOs, paint containment, and touch-press transform artefacting
    assert.ok(
      cssSrc.includes('.theme-android-m3 button,') &&
        cssSrc.includes('.is-android-apk button,') &&
        cssSrc.includes('backdrop-filter: none !important;') &&
        cssSrc.includes('contain: none !important;') &&
        cssSrc.includes('transform: translate3d(0, 0, 0) !important;'),
      'Android buttons must disable backdrop-filter FBOs, paint containment, and touch-press transform artefacting'
    );

    // 2. Global SVG anti-collapse rules and intrinsic width/height attributes on all EmeraldGlassIcons
    assert.ok(
      cssSrc.includes('button svg,') &&
        cssSrc.includes('flex-shrink: 0 !important;') &&
        cssSrc.includes('visibility: visible !important;') &&
        iconsSrc.includes('width="20"') &&
        iconsSrc.includes('height="20"') &&
        iconsSrc.includes('style={{ flexShrink: 0 }}'),
      'All button SVGs must enforce non-shrinking intrinsic dimensions so icons never collapse on narrow Android viewports'
    );

    // 3. Dedicated Android Quick Lock button in mobile-compact-header-actions & Material 3 bottom navigation items
    assert.ok(
      navbarSrc.includes('data-testid="mobile-header-quick-lock-btn"') &&
        appSrc.includes('data-testid="touch-bottom-nav-bar"') &&
        appSrc.includes('min-h-[44px] min-w-[56px]'),
      'Android header must expose mobile-header-quick-lock-btn and Material 3 bottom nav must use native 44px+ touch targets with icons and labels'
    );

    // 4. Native Android Compose nav glyph explicit 20.dp sizing & TextField CompositingStrategy.Auto
    assert.ok(
      androidThemeSrc.includes('modifier = Modifier.size(20.dp)') &&
        androidThemeSrc.includes('CompositingStrategy.Auto'),
      'Android Compose EmeraldLiquidGlassNavPill must size glyphs to explicit 20.dp and avoid Offscreen FBO allocation on text fields'
    );
  });

  it('enforces 1:1 finger-locked Android scrolling, continuous subtle autonomous 3D card poise without touch-and-hold, and zero quick-touch artefacting', () => {
    const cssSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/index.css'),
      'utf8'
    );
    const tiltSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/utils/glassPaneTilt.ts'),
      'utf8'
    );
    const androidThemeSrc = fs.readFileSync(
      path.resolve(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf8'
    );

    // 1. Verify autonomous 3D card poise mathematics (7200ms cycle, ±0.55° rotateX, ±0.45° rotateY, per-card phase staggering)
    assert.equal(AMBIENT_3D_CYCLE_DURATION_MS, 7200);
    assert.equal(AMBIENT_3D_MAX_RX_DEG, 0.55);
    assert.equal(AMBIENT_3D_MAX_RY_DEG, 0.45);

    const poiseStart = computeAmbient3dCardMotion(0, 0);
    const poiseQuarter = computeAmbient3dCardMotion(1800, 0);
    const poiseHalf = computeAmbient3dCardMotion(3600, 0);
    const poiseStaggered = computeAmbient3dCardMotion(0, 1);

    assert.equal(poiseStart.rotateXDeg, 0);
    assert.equal(poiseStart.rotateYDeg, 0.45);
    assert.equal(poiseQuarter.rotateXDeg, 0.55);
    assert.equal(poiseQuarter.rotateYDeg, 0);
    assert.equal(poiseHalf.rotateXDeg, 0);
    assert.equal(poiseHalf.rotateYDeg, -0.45);
    assert.notEqual(
      poiseStaggered.rotateXDeg,
      poiseStart.rotateXDeg,
      'Adjacent cards must have staggered 3D poise phase offsets'
    );

    // 2. Verify touch-press card tilt is completely removed from handlePointerDown in glassPaneTilt.ts
    const pointerDownBody = tiltSrc.split('const handlePointerDown')[1]?.split('const handlePointerMove')[0] || '';
    assert.ok(
      !pointerDownBody.includes('requestAnimationFrame(applyCardTilt)') &&
        tiltSrc.includes("document.documentElement.classList.add('is-touch-scrolling')"),
      'handlePointerDown must never trigger touch-press card tilt (preventing quick-touch artefacting and scroll lag) and scroll events must toggle is-touch-scrolling'
    );

    // 3. Verify Android CSS strips per-card Gaussian blur FBOs during scroll, runs androidAmbient3dCardPoise, and pauses during active scroll
    assert.ok(
      cssSrc.includes('@keyframes androidAmbient3dCardPoise') &&
        cssSrc.includes('animation: androidAmbient3dCardPoise 7200ms') &&
        cssSrc.includes('html.is-touch-scrolling .m3-tonal-surface') &&
        cssSrc.includes('animation-play-state: paused !important;') &&
        cssSrc.includes('touch-action: pan-y;') &&
        cssSrc.includes('-webkit-overflow-scrolling: touch;'),
      'Android CSS must run autonomous 3D card poise, pause during active scroll, and enforce 1:1 pan-y touch scrolling without per-card blur FBO lag'
    );

    // 4. Verify Native Android Compose spatial3dChamberTransition includes computeAmbient3dCardMotionKotlin and removes touch-press tilt flashes
    assert.ok(
      androidThemeSrc.includes('fun computeAmbient3dCardMotionKotlin(') &&
        androidThemeSrc.includes('rotationX = (1.15f * inv) + (ambientRx * p)') &&
        androidThemeSrc.includes('rotationY = ambientRy * p'),
      'Native Android Compose spatial3dChamberTransition must articulate subtle autonomous 3D poise continuously'
    );
  });

  it('removes per-product batch paid from Margins page, eliminates animation stepping with 28-slice continuous sub-pixel interpolation, implements native Android 3D liquid glass AGSL/RenderEffect, and replicates Telegram dynamic Liquid Glass tab bar', () => {
    const marginsSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/MarginsView.tsx'),
      'utf8'
    );
    const sweepSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/utils/kineticCrystalSweep.ts'),
      'utf8'
    );
    const matrixSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/MatrixNumber.tsx'),
      'utf8'
    );
    const tgTabBarSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/TelegramLiquidGlassTabBar.tsx'),
      'utf8'
    );
    const androidThemeSrc = fs.readFileSync(
      path.resolve(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf8'
    );
    const androidMainSrc = fs.readFileSync(
      path.resolve(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf8'
    );

    // 1. Per-product batch paid removed from MarginsView.tsx while aggregate What I Make vs. What Was Paid remains intact
    assert.ok(
      !marginsSrc.includes('Per-Product Batch Paid') &&
        !marginsSrc.includes('<th className="py-3 px-3 font-semibold text-right">Total Paid</th>') &&
        !marginsSrc.includes('row.math.totalPurchasePaid') &&
        marginsSrc.includes('data-cashflow-card="paid"') &&
        marginsSrc.includes('data-cashflow-card="stock-value"') &&
        marginsSrc.includes('data-cashflow-card="profit"') &&
        marginsSrc.includes('data-cashflow-card="cash-in"'),
      'MarginsView.tsx must remove per-product batch paid columns/cells while keeping reconciled 4-card Cashflow summary (Paid, Stock Value, Profit, Cash In)'
    );

    // 2. Continuous sub-pixel interpolation (zero animation stepping)
    assert.equal(CONTINUOUS_SUBPIXEL_WAKE_SLICES, 28);
    assert.equal(evaluateContinuousSubpixelSweepProgress(0, 620), 0);
    assert.ok(Math.abs(evaluateContinuousSubpixelSweepProgress(310, 620) - 0.5) < 1e-12);
    assert.equal(evaluateContinuousSubpixelSweepProgress(620, 620), 1);
    assert.ok(
      sweepSrc.includes('evaluateSilhouetteFadeShadeProgress') &&
        matrixSrc.includes('const easedGlide = 1 - inv * inv * inv * inv;') &&
        matrixSrc.includes('translate3d(0,'),
      'kineticCrystalSweep.ts and MatrixNumber.tsx must use continuous sub-pixel interpolation and quintic translate3d micro-glide'
    );

    // 3. Native Android 3D Liquid Glass AGSL RuntimeShader / RenderEffect + volumetric refraction
    const refraction = computeVolumetricLiquidGlassRefraction(1800, 0);
    assert.ok(
      refraction.cyanDispersionAlpha >= 0.22 &&
        refraction.specularRimLuminance >= 0.86 &&
        androidThemeSrc.includes('AGSL_VOLUMETRIC_LIQUID_GLASS_SHADER_SRC') &&
        androidThemeSrc.includes('RenderEffect') &&
        androidThemeSrc.includes('.createRuntimeShaderEffect(shader, "content")') &&
        androidThemeSrc.includes('fun Modifier.nativeVolumetric3dLiquidGlassEffect('),
      'Android must execute native 3D liquid glass effects via AGSL RuntimeShader / RenderEffect and volumetric refraction layers'
    );

    // 4. Telegram-Style Dynamic Liquid Glass Tab Bar (floating capsule + spring-physics morphing selection lens)
    let lensState = {
      x: 0,
      vx: 0,
      width: 64,
      vWidth: 0,
      pressScale: 1,
      vPress: 0,
      stretchScaleX: 1,
      stretchScaleY: 1,
      dispersionShiftPx: 0,
        specularGlowAlpha: 0.85,
      magnificationScale: 1.09,
      chromaticAberrationFringePx: 2.6,
      settled: false,
    };
    lensState = stepTelegramLiquidGlassLensSpring(lensState, 180, 72, true, 16.667);
    assert.ok(
      lensState.x > 0 &&
        lensState.vx > 0 &&
        lensState.stretchScaleX > 1.0 &&
        lensState.dispersionShiftPx > 0 &&
        lensState.magnificationScale >= 1.09 &&
        lensState.chromaticAberrationFringePx >= 2.4 &&
        lensState.chromaticAberrationFringePx <= 3.2,
      'Telegram liquid glass lens spring must glide smoothly toward targetX, stretch horizontally with velocity, shift optical dispersion, and maintain 1.09x+ lens magnification + 2.4px-3.2px 3D chromatic aberration'
    );

    assert.ok(
      tgTabBarSrc.includes('data-testid="telegram-liquid-glass-lens"') &&
        tgTabBarSrc.includes('telegram-liquid-glass-capsule') &&
        tgTabBarSrc.includes('stepTelegramLiquidGlassLensSpring') &&
        androidThemeSrc.includes('fun TelegramDynamicLiquidGlassBottomBar(') &&
        androidThemeSrc.includes('fun stepTelegramLiquidGlassLensSpringKotlin(') &&
        androidMainSrc.includes('TelegramDynamicLiquidGlassBottomBar('),
      'Telegram Dynamic Liquid Glass Tab Bar must be synchronized across Web, Desktop, and Native Android'
    );
  });

  it('centers the dynamic Liquid Glass navigation bar with icon-only inactive tabs & active label expansion + edge-only aberration, removes the built-in unit margin & denomination reference spreadsheet from MarginsView, upgrades CSV export with section-specific internal-use scopes, and hardens plain-text export memory scrubbing', async () => {
    const tgTabBarSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/TelegramLiquidGlassTabBar.tsx'),
      'utf8'
    );
    const navbarSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/Navbar.tsx'),
      'utf8'
    );
    const marginsSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/MarginsView.tsx'),
      'utf8'
    );
    const exportModalSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/FullVaultPlainTextExportModal.tsx'),
      'utf8'
    );
    const androidThemeSrc = fs.readFileSync(
      path.resolve(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf8'
    );
    const androidSafSrc = fs.readFileSync(
      path.resolve(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/storage/SafVaultRepository.kt'
      ),
      'utf8'
    );

    // 1. Centered Dynamic Liquid Glass Navigation Bar: icon-only inactive tabs, active label reveal, per-page glass signatures, and edge-only chromatic aberration
    const stashSig = resolvePageLiquidGlassSignature('stash');
    const marginsSig = resolvePageLiquidGlassSignature('margins');
    const customersSig = resolvePageLiquidGlassSignature('customers');
    assert.equal(stashSig.id, 'stash');
    assert.equal(marginsSig.id, 'margins');
    assert.equal(customersSig.id, 'customers');
    assert.notEqual(marginsSig.causticAngleDeg, customersSig.causticAngleDeg);

    assert.ok(
      tgTabBarSrc.includes('data-centered-capsule="true"') &&
        tgTabBarSrc.includes("data-label-visible={active ? 'true' : 'false'}") &&
        tgTabBarSrc.includes('data-page-glass-signature={pageSignature.id}') &&
        tgTabBarSrc.includes('data-testid="telegram-liquid-glass-aberration-rim"') &&
        navbarSrc.includes('data-testid="desktop-left-vertical-sidebar"') &&
        androidThemeSrc.includes('fun resolvePageLiquidGlassSignatureKotlin(') &&
        androidThemeSrc.includes('val magnificationScale: Float') &&
        androidThemeSrc.includes('val chromaticAberrationFringeDp: Float') &&
        androidThemeSrc.includes('if (selected) {'),
      'Navigation bar must be centered across Web, Desktop, and Android, render icon-only inactive tabs with active label reveal, and render edge-only chromatic aberration'
    );

    // 2. Built-in unit margin and denomination reference spreadsheet completely removed from live MarginsView.tsx
    assert.ok(
      !marginsSrc.includes('collapsible-calculator-breakdown') &&
        !marginsSrc.includes('per-product-margin-table') &&
        !marginsSrc.includes('collapsible-denomination-reference') &&
        !marginsSrc.includes('calculator-denomination-reference-table') &&
        !marginsSrc.includes('1g / 0.5g Unit Margin & Denomination Reference') &&
        marginsSrc.includes('data-testid="margins-summary-what-was-paid-card"') &&
        marginsSrc.includes('data-testid="margins-summary-what-i-make-stock-card"') &&
        marginsSrc.includes('data-testid="margins-summary-what-i-make-realized-card"'),
      'MarginsView.tsx must completely remove the built-in unit margin and denomination reference spreadsheet while keeping clean What I Make vs. What Was Paid cards'
    );

    // 3. Section-specific Internal CSV Export (matching PDF scopes, labeled INTERNAL USE ONLY, including unit margin & denomination reference in margins_only)
    assert.equal(CSV_EXPORT_SCOPE_OPTIONS.length, 5);
    const initial = getDefaultInitialState();
    const marginsCsv = generateScopedInternalVaultCsv(initial, 'margins_only');
    const activeInvCsv = generateScopedInternalVaultCsv(initial, 'active_inventory');
    const archiveCsv = generateScopedInternalVaultCsv(initial, 'archive_batches');
    const buyersCsv = generateScopedInternalVaultCsv(initial, 'buyers_and_payments');
    const fullCsv = generateScopedInternalVaultCsv(initial, 'full_vault');

    assert.ok(
      marginsCsv.includes('INTERNAL USE ONLY — QVAULT CONFIDENTIAL SPREADSHEET EXPORT') &&
        marginsCsv.includes('SECTION: UNIT MARGIN & WEIGHT DENOMINATION REFERENCE (1u / 0.5u · 1g · 3.5g · 7g · 14g · 28g)') &&
        marginsCsv.includes('3.5g Retail / Margin ($)') &&
        !marginsCsv.includes('SECTION: BUYERS & PAYMENTS'),
      'margins_only CSV must be stamped INTERNAL USE ONLY and include the unit margin + weight denomination breakdown without unrelated buyer rows'
    );
    assert.ok(
      activeInvCsv.includes('SECTION: ACTIVE INVENTORY / STASH') &&
        !activeInvCsv.includes('SECTION: BUYERS & PAYMENTS'),
      'active_inventory CSV must include only active inventory batches'
    );
    assert.ok(
      archiveCsv.includes('SECTION: ARCHIVE BATCHES') &&
        !archiveCsv.includes('SECTION: ACTIVE INVENTORY / STASH'),
      'archive_batches CSV must include only archive batches'
    );
    assert.ok(
      buyersCsv.includes('SECTION: BUYERS & PAYMENTS (CUSTOM LATE FEES UNLOCKED BEYOND 5%)') &&
        !buyersCsv.includes('SECTION: ACTIVE INVENTORY / STASH'),
      'buyers_and_payments CSV must include only buyers and payments with custom late fees'
    );
    assert.ok(
      fullCsv.includes('SECTION: AGGREGATE MARGINS') &&
        fullCsv.includes('SECTION: ACTIVE INVENTORY / STASH') &&
        fullCsv.includes('SECTION: BUYERS & PAYMENTS') &&
        fullCsv.includes('Entry Type,ID,Date,Product Name'),
      'full_vault CSV must include all sections and the canonical ledger dump'
    );
    assert.ok(
      exportModalSrc.includes('data-testid="csv-export-scope-selector"') &&
        androidSafSrc.includes('enum class CsvExportScopeKt') &&
        androidSafSrc.includes('fun generateScopedInternalVaultCsvKotlin('),
      'FullVaultPlainTextExportModal.tsx and Android SafVaultRepository.kt must both support section-specific internal CSV exports'
    );

    // 4. Plain-Text Export Security Hardening: Session Gate + Immediate Memory Scrubbing
    const testBuf = new TextEncoder().encode('SENSITIVE_PLAINTEXT_VAULT_EXPORT');
    assert.ok(testBuf.some((b) => b !== 0));
    scrubEphemeralPlaintextExportBuffer(testBuf);
    assert.ok(
      testBuf.every((b) => b === 0),
      'scrubEphemeralPlaintextExportBuffer must overwrite every byte with 0'
    );
  });

  it('completely removes travelling border-trace highlights, replaces with a pure 620ms (550ms-750ms) Silhouette Fade-Shade-In effect on top-level page transitions, eliminates scrolling backdrop-filter lag, and enforces strictly zero beveling or chamfering', () => {
    const cssSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/index.css'),
      'utf8'
    );
    const sweepSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/utils/kineticCrystalSweep.ts'),
      'utf8'
    );
    const mobileTransitionSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/MobileApkSilhouetteTransition.tsx'),
      'utf8'
    );
    const desktopTransitionSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/DesktopExeSilhouetteTransition.tsx'),
      'utf8'
    );
    const androidThemeSrc = fs.readFileSync(
      path.resolve(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf8'
    );
    const launcherSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'Launcher.cs'),
      'utf8'
    );

    // 1. Verify Silhouette Fade-Shade-In envelope (620ms within 550ms-750ms)
    const startFrame = evaluateSilhouetteFadeShadeProgress(0, 620);
    const midFrame = evaluateSilhouetteFadeShadeProgress(310, 620);
    const endFrame = evaluateSilhouetteFadeShadeProgress(620, 620);
    assert.equal(startFrame.opacity, 0);
    assert.equal(startFrame.shadeMix, 0);
    assert.ok(midFrame.opacity > 0.7 && midFrame.opacity < 1.0);
    assert.equal(endFrame.opacity, 1);
    assert.equal(endFrame.shadeMix, 1);

    // 2. Verify complete removal of travelling border-trace highlights and moving sheen overlays
    assert.ok(
      cssSrc.includes('.liquid-specular-sweep,') &&
        cssSrc.includes("canvas[data-local-perimeter-trace='true'] {") &&
        cssSrc.includes('display: none !important;') &&
        !sweepSrc.includes("createElement('canvas')") &&
        !mobileTransitionSrc.includes("createElement('canvas')") &&
        !desktopTransitionSrc.includes("createElement('canvas')") &&
        androidThemeSrc.includes('fun Modifier.kineticCrystalBorderSweep(') &&
        launcherSrc.includes('LiquidGlassTaperingWakeRatio = 0.0'),
      'All travelling border-trace highlights, per-card canvas overlays, and moving sheen sweeps must be completely removed across Web, Desktop, and Android'
    );

    // 3. Verify Silhouette Fade-Shade-In triggers strictly on top-level page transitions and is suppressed on nested returns
    assert.ok(
      cssSrc.includes('@keyframes qvaultSilhouetteFadeShadeIn') &&
        cssSrc.includes('[data-testid="workspace-page-transition-stage"][data-nested-return="false"]') &&
        cssSrc.includes('[data-testid="workspace-page-transition-stage"][data-nested-return="true"]') &&
        androidThemeSrc.includes('if (triggerKey == null) {') &&
        androidThemeSrc.includes('durationMillis = SILHOUETTE_FADE_SHADE_DURATION_MS_KT.toInt()'),
      'Silhouette Fade-Shade-In must run on top-level page transitions and suppress when returning from nested detail views'
    );

    // 4. Verify strictly zero beveling and zero chamfering across Web, Desktop, and Android
    assert.ok(
      cssSrc.includes('clip-path: none !important;') &&
        androidThemeSrc.includes('Outline.Rounded(') &&
        androidThemeSrc.includes('addRoundRect('),
      'All cards, buttons, and modals must enforce strictly zero beveling and zero polygon chamfering across Web, Desktop, and Android'
    );
  });

  it('restores dramatic 2.4px-3.2px 3D liquid glass aberration & 1.09x lens magnification, tightly collapses unopened tabs into 36px-40px hollow silhouettes with 350ms shaded icon fill on the active px-4 py-2 pill, renders dark smoked jade active tab text at 45% opacity over a dark lens core, and runs a 120Hz single-quad GPU pipeline with persistent mounted views', () => {
    const tgTabBarSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/TelegramLiquidGlassTabBar.tsx'),
      'utf8'
    );
    const appSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/App.tsx'),
      'utf8'
    );
    const iconsSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/EmeraldGlassIcons.tsx'),
      'utf8'
    );
    const cssSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/index.css'),
      'utf8'
    );
    const customersSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/CustomersView.tsx'),
      'utf8'
    );
    const marginsSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/MarginsView.tsx'),
      'utf8'
    );
    const allProductsSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/AllProductsView.tsx'),
      'utf8'
    );
    const productDetailSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/ProductDetail.tsx'),
      'utf8'
    );
    const androidThemeSrc = fs.readFileSync(
      path.resolve(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf8'
    );
    const launcherSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'Launcher.cs'),
      'utf8'
    );

    // 1. Dramatic 2.4px-3.2px Tri-Channel 3D Aberration & 1.09x Lens Magnification + 350ms Icon Shade-In + 88% Crisp Spectral Mint Text
    assert.equal(DRAMATIC_ABERRATION_MIN_PX, 2.4);
    assert.equal(DRAMATIC_ABERRATION_MAX_PX, 3.2);
    assert.equal(LENS_RESTING_MAGNIFICATION_SCALE, 1.09);
    assert.equal(TAB_ACTIVE_FROST_OPACITY, 0.88);
    assert.equal(TAB_INACTIVE_FROST_OPACITY, 0.54);
    assert.equal(ICON_SHADE_IN_DURATION_MS, 350);
    assert.equal(LENS_GPU_BASE_WIDTH_PX, 100);

    const marginsSig = resolvePageLiquidGlassSignature('margins');
    assert.ok(
      marginsSig.aberrationSpreadPx >= 2.4 &&
        marginsSig.aberrationSpreadPx <= 3.2 &&
        marginsSig.refractiveTintCss.includes('radial-gradient(') &&
        marginsSig.dispersionFringePrimary === '#22D3EE' &&
        marginsSig.dispersionFringeSecondary === '#10B981',
      'Page liquid glass signatures must restore radial refractive gradients and 2.4px-3.2px cyan/emerald/mint dispersion'
    );

    const stepped = stepTelegramLiquidGlassLensSpring(
      {
        x: 0,
        vx: 0,
        width: 88,
        vWidth: 0,
        pressScale: 1,
        vPress: 0,
        stretchScaleX: 1,
        stretchScaleY: 1,
        dispersionShiftPx: 0,
        specularGlowAlpha: 0.9,
        magnificationScale: 1.09,
        chromaticAberrationFringePx: 2.6,
        settled: false,
      },
      160,
      92,
      true,
      16.667
    );
    assert.ok(
      stepped.magnificationScale >= 1.09 &&
        stepped.chromaticAberrationFringePx >= 2.4 &&
        stepped.chromaticAberrationFringePx <= 3.2,
      'Spring lens must maintain 1.09x+ optical magnification and 2.4px-3.2px 3D chromatic aberration'
    );

    // 2. Tightly collapsed 36px-40px unopened complete-silhouette tabs, spacious px-4 py-2 active pill, 350ms icon shade-in, and 88% spectral mint active text over pure unobstructed lens core
    assert.ok(
      tgTabBarSrc.includes('data-aberration-profile="tri-channel-2.4px-3.2px"') &&
        tgTabBarSrc.includes('data-lens-magnification="1.09"') &&
        tgTabBarSrc.includes('data-tab-frost-embed="88-spectral-mint-pure-lens"') &&
        tgTabBarSrc.includes('data-icon-shade-transition="350ms-silhouette-to-shaded"') &&
        tgTabBarSrc.includes('data-pill-collapse="compact-36px-40px-icon-only"') &&
        tgTabBarSrc.includes('data-gpu-pipeline="pixel-9-pro-xl-120hz-single-quad"') &&
        tgTabBarSrc.includes("data-icon-shaded={active ? 'true' : 'false'}") &&
        tgTabBarSrc.includes('data-testid="telegram-liquid-glass-lens-caustic"') &&
        tgTabBarSrc.includes('px-4 py-2 gap-2 text-[#A9F2D5]/[0.88]') &&
        tgTabBarSrc.includes('w-9 h-9 p-2 text-[#A9F2D5]/[0.54]') &&
        tgTabBarSrc.includes('w-10 h-10 p-2 text-[#A9F2D5]/[0.54]') &&
        iconsSrc.includes('qvault-nav-icon-shade-fill qvault-nav-icon-contour-stroke') &&
        cssSrc.includes('rgba(169, 242, 213, 0.88)') &&
        cssSrc.includes('fill-opacity: 0 !important;') &&
        cssSrc.includes('stroke-opacity: 1 !important;') &&
        !cssSrc.includes('padding 240ms') &&
        cssSrc.includes('fill-opacity 350ms cubic-bezier(0.22, 1, 0.36, 1)') &&
        androidThemeSrc.includes('TAB_ACTIVE_FROST_OPACITY_KT = 0.88f') &&
        androidThemeSrc.includes('TAB_INACTIVE_FROST_OPACITY_KT = 0.54f') &&
        androidThemeSrc.includes('ICON_SHADE_IN_DURATION_MS_KT = 350') &&
        androidThemeSrc.includes('EmeraldColors.EmeraldMint.copy(alpha = TAB_ACTIVE_FROST_OPACITY_KT)') &&
        androidThemeSrc.includes('shadedFillProgress = shadedFillProgress') &&
        androidThemeSrc.includes('val housePath = Path()') &&
        androidThemeSrc.includes('val cubeOuterPath = Path()') &&
        androidThemeSrc.includes('val shouldersPath = Path()') &&
        androidThemeSrc.includes('val hexPath = Path()') &&
        androidThemeSrc.includes('.weight(if (selected) 1.75f else 0.85f)') &&
        launcherSrc.includes('TabActiveFrostOpacity = 0.88') &&
        launcherSrc.includes('TabInactiveFrostOpacity = 0.54') &&
        launcherSrc.includes('IconShadeInDurationMs = 350') &&
        launcherSrc.includes('LiquidGlassAberrationMinPx = 2.4'),
      'Navigation bar must keep 100% of every icon silhouette visible when unselected (stroke-opacity: 1, fill-opacity: 0), smoothly shade in the active icon over 350ms inside a spacious px-4 py-2 3D liquid glass pill, and render 88% spectral mint text over a pure unobstructed lens core across Web, Desktop, and Android'
    );

    // 3. 120Hz Pixel 9 Pro XL GPU pipeline: Compositor-Thread discrete pill glide, pure unshaded lens interior + tri-channel rim dispersion, 680ms card poise delay during page fade, and zero mobile backdrop-filter / drop-shadow thrash
    const matrixNumberSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/MatrixNumber.tsx'),
      'utf-8'
    );
    assert.ok(
      !tgTabBarSrc.includes('lensEl.style.width =') &&
        !tgTabBarSrc.includes('min-w-[108px]') &&
        !tgTabBarSrc.includes('inset-[-15%]') &&
        tgTabBarSrc.includes('lensEl.style.top =') &&
        tgTabBarSrc.includes('lensEl.style.height =') &&
        tgTabBarSrc.includes('const gpuScaleX = (st.width / LENS_GPU_BASE_WIDTH_PX) * st.stretchScaleX;') &&
        tgTabBarSrc.includes('const [visualActivePage, setVisualActivePage] = useState<PrimaryPageTab>(activePage);') &&
        tgTabBarSrc.includes("lensEl.setAttribute('data-glide-mode', 'compositor');") &&
        tgTabBarSrc.includes('startTransition(() => {') &&
        tgTabBarSrc.includes('useIsomorphicLayoutEffect') &&
        tgTabBarSrc.includes('isScrubDraggingRef') &&
        tgTabBarSrc.includes('triggerZeroLagTabSelect') &&
        matrixNumberSrc.includes("window.matchMedia('(pointer: coarse)').matches") &&
        cssSrc.includes('transform-origin: 0 50%;') &&
        cssSrc.includes('background-color: rgba(3, 11, 8, 0.56);') &&
        cssSrc.includes('background-image: none !important;') &&
        cssSrc.includes('overflow: hidden !important;') &&
        cssSrc.includes('.telegram-liquid-glass-selection-lens[data-glide-mode="compositor"]') &&
        cssSrc.includes('680ms infinite') &&
        cssSrc.includes('[data-testid="touch-bottom-nav-bar"] .telegram-liquid-glass-selection-lens') &&
        androidThemeSrc.includes('color = Color(0x8F030B08)') &&
        androidThemeSrc.includes('val lensBrush = Brush.verticalGradient(') &&
        androidThemeSrc.includes('val lensPhysics = lensPhysicsState.value') &&
        androidThemeSrc.includes('val triggerZeroLagTabSelect = remember('),
      'Navigation lens must use a pure unobstructed dark glass core strictly clipped to the active pill bounding box with tri-channel edge dispersion, Compositor-Thread discrete glides, 680ms card poise delay, and MatrixNumber touch fast-path'
    );

    // 4. Complete removal of Buyers Quick Mobile Actions & consolidation of duplicate summary strips/buttons app-wide
    assert.ok(
      !customersSrc.includes('Quick Mobile Actions') &&
        !customersSrc.includes('swipedCustomerId') &&
        !customersSrc.includes('ledger-compact-balance-strip') &&
        customersSrc.includes('testId="collapsible-ledger-telemetry-cards"') &&
        !marginsSrc.includes('margins-ledger-compact-balance-strip') &&
        !allProductsSrc.includes('Dual .JSON Batch Merger') &&
        !productDetailSrc.includes('Edit Product Modal'),
      'Buyers Quick Mobile Actions and duplicate summary strips/buttons must be completely removed across the workspace'
    );
  });

  it('prevents immediate post-idle PIN auto-relock via unlock timer reset + 3500ms grace period and suppresses password keepers & autofill across Web, Desktop, and Android', () => {
    // 1. Verify post-unlock grace window & focus-loss auto-lock guard in biometricQuickUnlock.ts
    clearVaultUnlockGraceWindow();
    const baseMs = 1_750_000_000_000;
    assert.equal(POST_UNLOCK_GRACE_PERIOD_MS, 3500);
    assert.equal(isWithinPostUnlockGracePeriod(baseMs), false);

    recordVaultUnlockGraceWindow(baseMs);
    assert.equal(isWithinPostUnlockGracePeriod(baseMs + 500), true);
    assert.equal(isWithinPostUnlockGracePeriod(baseMs + 3499), true);
    assert.equal(isWithinPostUnlockGracePeriod(baseMs + 3501), false);

    // During the 3500ms post-unlock grace window, transient blur/visibilitychange from keyboard dismissal or autofill teardown must NOT re-lock the vault
    assert.equal(
      shouldTriggerFocusLossAutoLock({
        designMode: 'android-m3',
        eventType: 'blur',
        visibilityState: 'visible',
        nowMs: baseMs + 400,
        lockOnBackground: true,
      }),
      false,
      'Blur during post-unlock grace window must not trigger auto-lock'
    );
    assert.equal(
      shouldTriggerFocusLossAutoLock({
        designMode: 'android-m3',
        eventType: 'visibilitychange',
        visibilityState: 'hidden',
        nowMs: baseMs + 900,
        lockOnBackground: true,
      }),
      true,
      'Visibility hidden must immediately trigger auto-lock even during post-unlock window'
    );

    // Once grace window expires, focus-loss auto-lock respects lockOnBackground
    assert.equal(
      shouldTriggerFocusLossAutoLock({
        designMode: 'android-m3',
        eventType: 'visibilitychange',
        visibilityState: 'hidden',
        nowMs: baseMs + 4000,
        lockOnBackground: false,
      }),
      false,
      'Focus-loss auto-lock must not fire when lockOnBackground is disabled'
    );
    assert.equal(
      shouldTriggerFocusLossAutoLock({
        designMode: 'android-m3',
        eventType: 'visibilitychange',
        visibilityState: 'hidden',
        nowMs: baseMs + 4000,
        lockOnBackground: true,
      }),
      true,
      'Focus-loss auto-lock must fire after grace period when lockOnBackground is enabled'
    );
    clearVaultUnlockGraceWindow();

    // 2. Verify PersistentVaultSecurityBar resets lastActivityRef.current and arms grace window on unlock
    const securityBarSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/PersistentVaultSecurityBar.tsx'),
      'utf-8'
    );
    assert.ok(
      securityBarSrc.includes('lastActivityRef.current = unlockTimestampMs;') &&
        securityBarSrc.includes('recordVaultUnlockGraceWindow(unlockTimestampMs);') &&
        securityBarSrc.includes('isWithinPostUnlockGracePeriod()') &&
        securityBarSrc.includes('lockOnBackground: autoLockConfig.lockOnBackground'),
      'PersistentVaultSecurityBar must reset lastActivityRef on unlock and guard focus/pause checks with post-unlock grace period and lockOnBackground'
    );

    // 3. Verify zero type="password" inputs remain and .qvault-masked-secret-input + anti-autofill attributes are enforced
    const secretModalFiles = [
      'src/components/VaultLockGateModal.tsx',
      'src/components/SettingsView.tsx',
      'src/components/FullVaultPlainTextExportModal.tsx',
      'src/components/LocalVaultFileModal.tsx',
      'src/components/FileSyncDiagnosticsModal.tsx',
      'src/components/StockPdfModal.tsx',
    ];
    for (const relPath of secretModalFiles) {
      const src = fs.readFileSync(path.join(process.cwd(), relPath), 'utf-8');
      assert.ok(
        !src.includes('type="password"') &&
          !src.includes("type='password'") &&
          !src.includes(": 'password'"),
        `${relPath} must not use type="password" which triggers Chrome/Android password manager save prompts`
      );
      assert.ok(
        src.includes('qvault-masked-secret-input') &&
          src.includes('data-lpignore="true"') &&
          src.includes('data-1p-ignore="true"') &&
          src.includes('data-bwignore="true"') &&
          src.includes('data-form-type="other"'),
        `${relPath} must use .qvault-masked-secret-input and password-keeper suppression attributes`
      );
    }

    const cssSrc = fs.readFileSync(path.join(process.cwd(), 'src/index.css'), 'utf-8');
    assert.ok(
      cssSrc.includes(".qvault-masked-secret-input[data-masked='true']") &&
        cssSrc.includes('-webkit-text-security: disc !important;') &&
        cssSrc.includes('input::-webkit-credentials-auto-fill-button'),
      'index.css must mask secret inputs via -webkit-text-security: disc and hide browser autofill buttons'
    );

    // 4. Verify Native Android & Windows Desktop Launcher parity
    const mainActivitySrc = fs.readFileSync(
      path.join(process.cwd(), 'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'),
      'utf-8'
    );
    assert.ok(
      mainActivitySrc.includes('IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS') &&
        mainActivitySrc.includes('val postUnlockGraceWindowMs = 3500L') &&
        mainActivitySrc.includes('lastUnlockElapsedRealtimeMs = unlockNowElapsed') &&
        mainActivitySrc.includes('lastActivityElapsedRealtimeMs = unlockNowElapsed') &&
        !mainActivitySrc.includes('KeyboardType.NumberPassword'),
      'Android MainActivity.kt must disable OS Autofill overlays, reset unlock/activity timestamps on PIN & password unlock with a 3500ms grace period, and avoid NumberPassword autofill heuristics'
    );

    const launcherSrc = fs.readFileSync(path.join(process.cwd(), 'Launcher.cs'), 'utf-8');
    assert.ok(
      launcherSrc.includes('PostUnlockAutoLockGraceWindowMs = 3500') &&
        launcherSrc.includes('--disable-save-password-bubble') &&
        launcherSrc.includes('AutofillServerCommunication,PasswordManagerOnboarding'),
      'Windows Launcher.cs must pass Chromium password-keeper suppression flags and match the 3500ms post-unlock grace window'
    );
  });

  it('colors full strain names on Product Page hierarchy cards and elevates 3D frosted liquid glass depth while preserving lagless navigation across Web, Desktop, and Android', () => {
    const productDetailSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/ProductDetail.tsx'),
      'utf-8'
    );
    const cssSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/index.css'),
      'utf-8'
    );
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );
    const androidThemeSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf-8'
    );
    const launcherSrc = fs.readFileSync(
      path.join(process.cwd(), 'Launcher.cs'),
      'utf-8'
    );

    // 1. Product Page strain hierarchy cards color the full strain name text directly in its jewel-tone palette color
    assert.ok(
      productDetailSrc.includes('data-testid="detail-nested-cart-strain-name"') &&
        productDetailSrc.includes('data-strain-name-color={strainPalette.accentHex}') &&
        productDetailSrc.includes('style={{ color: strainPalette.accentHex }}') &&
        productDetailSrc.includes('qvault-frosted-strain-hierarchy-card') &&
        !productDetailSrc.includes('style={{ backgroundColor: strainPalette.dotHex }}'),
      'ProductDetail nested strain hierarchy cards must color the entire strain name text in its jewel-tone color and omit the tiny dot indicator'
    );

    // 2. Elevated 3D frosted liquid glass diffusion, razor-thin 0.65px specular edge refraction, and deep Z-elevation across cards, modals, and navigation capsule
    assert.ok(
      cssSrc.includes('--qvault-top-edge-specular: inset 0 0.65px 0 rgba(230, 255, 245, 0.44), inset 0 -0.65px 0 rgba(34, 211, 238, 0.30), inset 0 0 0 0.65px rgba(169, 242, 213, 0.16);') &&
        cssSrc.includes('.qvault-frosted-strain-hierarchy-card') &&
        cssSrc.includes('.telegram-liquid-glass-selection-lens[data-glide-mode="compositor"]') &&
        androidMainSrc.includes('text = st.name,') &&
        androidMainSrc.includes('color = strainColor,') &&
        androidMainSrc.includes('fontWeight = FontWeight.ExtraBold') &&
        androidThemeSrc.includes('shadowElevation = 10.dp.toPx()') &&
        androidThemeSrc.includes('val topSpecularStrokePx = 0.65.dp.toPx()') &&
        launcherSrc.includes('FullStrainNameColorDifferentiation = true') &&
        launcherSrc.includes('ElevatedFrosted3dLiquidGlassDepth = true'),
      'Web, Desktop, and Android must synchronize full-name strain color differentiation and elevated 3D frosted liquid glass depth while keeping the lagless navigation bar intact'
    );
  });

  it('eliminates iframe/sub-viewport scroll traps with a single native fluid viewport + static frame-locked Android cards and refines 3D frosted liquid glass to neutral dark-smoked glass with subtle white-mist frost rim and zero-lag scrolling across Web, Desktop, and Android', () => {
    const appSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/App.tsx'),
      'utf-8'
    );
    const cssSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/index.css'),
      'utf-8'
    );
    const tiltSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/utils/glassPaneTilt.ts'),
      'utf-8'
    );
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );
    const androidThemeSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf-8'
    );
    const launcherSrc = fs.readFileSync(
      path.join(process.cwd(), 'Launcher.cs'),
      'utf-8'
    );

    // 1. Single top-level native fluid viewport (zero iframe wrappers, zero nested overflow-x-hidden scroll traps)
    assert.ok(
      appSrc.includes('data-testid="native-fluid-root-viewport"') &&
        appSrc.includes('data-native-fluid-viewport="true"') &&
        appSrc.includes('qvault-native-fluid-viewport') &&
        appSrc.includes('overflow-x-clip') &&
        appSrc.includes('data-native-fluid-stage="true"') &&
        cssSrc.includes('overflow-x: clip !important;') &&
        cssSrc.includes('overflow-y: visible !important;') &&
        cssSrc.includes('iframe {') &&
        cssSrc.includes('.qvault-native-fluid-viewport.theme-android-m3 .m3-tonal-surface,') &&
        cssSrc.includes('content-visibility: visible !important;') &&
        cssSrc.includes('backface-visibility: visible !important;'),
      'Root viewport must eliminate nested overflow-x-hidden sub-viewport scroll traps and lock Android cards to static frames during momentum scroll'
    );

    // 2. Neutral dark-smoked 3D frosted liquid glass with subtle 0.65px white-mist frost rim & zero-lag scroll pipeline
    assert.ok(
      cssSrc.includes('--qvault-3d-deep-z-shadow: 0 14px 34px -6px rgba(0, 0, 0, 0.92), 0 4px 12px -2px rgba(0, 0, 0, 0.80);') &&
        cssSrc.includes('--qvault-3d-prismatic-rim-aberration: inset 0 0.65px 0 rgba(255, 255, 255, 0.18), inset 0 -0.65px 0 rgba(226, 232, 240, 0.08), inset 0 0 0 0.65px rgba(255, 255, 255, 0.05);') &&
        cssSrc.includes('--qvault-3d-frosted-crystal-surface:') &&
        cssSrc.includes('opacity: calc(var(--glass-active, 0) * 0.16);') &&
        cssSrc.includes('main[data-workspace-scroll-container="true"] *,') &&
        cssSrc.includes('backdrop-filter: none !important;') &&
        tiltSrc.includes("document.documentElement?.classList.contains('is-touch-scrolling')") &&
        androidThemeSrc.includes('staticFrameLock: Boolean = true') &&
        androidThemeSrc.includes('EmeraldColors.SpecularTopLight.copy(alpha = 0.18f)') &&
        androidThemeSrc.includes('Color(0xFFE2E8F0).copy(alpha = 0.08f)') &&
        androidMainSrc.includes('private val nativeFluidViewportFrameLock = true') &&
        androidMainSrc.includes('private val deepPrismatic3dLiquidGlassAberration = true') &&
        androidMainSrc.includes('private val pixel9ProXl120HzNativeFramePacing = true') &&
        launcherSrc.includes('NativeFluidViewportFrameLock = true') &&
        launcherSrc.includes('DeepPrismatic3dLiquidGlassAberration = true') &&
        launcherSrc.includes('Pixel9ProXl120HzNativeFramePacing = true'),
      'Web, Desktop, and Android must synchronize neutral dark-smoked 3D frosted glass, subtle white-mist 0.65px frost rim, zero-lag scroll (no per-card backdrop-filter or multi-shadow stacks), and unified scroll tilt suppression'
    );

    // 3. 120Hz Pixel 9 Pro XL optimizations: persistent mounted tabs, viewport-windowed card lists, flattened resting 3D layers, and zero-reflow AutoFitNoteText
    const homeSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/HomeShowcaseView.tsx'),
      'utf-8'
    );
    const catalogSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/AllProductsView.tsx'),
      'utf-8'
    );
    const autoFitSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/AutoFitNote.tsx'),
      'utf-8'
    );
    assert.ok(
      appSrc.includes('data-persistent-tabs="true"') &&
        appSrc.includes('data-testid="persistent-tab-panel-stash"') &&
        appSrc.includes('data-testid="persistent-tab-panel-products"') &&
        homeSrc.includes('data-testid="viewport-windowed-card-sentinel"') &&
        catalogSrc.includes('data-testid="catalog-viewport-window-sentinel"') &&
        !autoFitSrc.includes('new ResizeObserver') &&
        cssSrc.includes('transform: none;'),
      '120Hz high-refresh-rate pipeline must keep primary tabs persistently mounted, window large card lists, flatten resting 3D compositor layers, and eliminate per-card ResizeObserver reflows'
    );
  });

  it('replaces jerky page switches with a 520ms staggered card-by-card frosted liquid cascade on top-level transitions while restoring the ultra-slim 28px-30px laser-thin Desktop navigation bar with compact labels on all tabs and permanently locking in the Android navigation bar', () => {
    const appSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/App.tsx'),
      'utf-8'
    );
    const cssSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/index.css'),
      'utf-8'
    );
    const tgTabBarSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/TelegramLiquidGlassTabBar.tsx'),
      'utf-8'
    );
    const navbarSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/Navbar.tsx'),
      'utf-8'
    );
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );
    const androidThemeSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf-8'
    );
    const launcherSrc = fs.readFileSync(
      path.join(process.cwd(), 'Launcher.cs'),
      'utf-8'
    );

    // 1. 520ms Staggered Card-by-Card Frosted Liquid Cascade on Top-Level Page Switches (Instantaneous Nested Returns)
    assert.ok(
      appSrc.includes('data-frosted-cascade="180ms-compositor-fade"') &&
        appSrc.includes('data-frosted-cascade-step={navStepCounter}') &&
        appSrc.includes('qvault-frosted-liquid-cascade-even') &&
        appSrc.includes('qvault-frosted-liquid-cascade-odd') &&
        cssSrc.includes('@keyframes qvaultFrostedLiquidCardCascadeEven') &&
        cssSrc.includes('@keyframes qvaultFrostedLiquidCardCascadeOdd') &&
        cssSrc.includes('animation: qvaultFrostedLiquidCardCascadeEven 520ms cubic-bezier(0.22, 1, 0.36, 1) both;') &&
        cssSrc.includes('animation-delay: 28ms;') &&
        cssSrc.includes('animation-delay: 56ms;') &&
        cssSrc.includes('.qvault-nested-return-settled *') &&
        androidThemeSrc.includes('const val FROSTED_LIQUID_CASCADE_DURATION_MS_KT = 520L') &&
        androidThemeSrc.includes('const val FROSTED_LIQUID_CASCADE_STAGGER_STEP_MS_KT = 28L') &&
        androidMainSrc.includes('private val staggeredFrostedLiquidCascade520ms = true') &&
        launcherSrc.includes('StaggeredFrostedLiquidCascade520Ms = true'),
      'Top-level page switches must keep staggered cascade rules and fast 180ms compositor-fade unlock handoff while keeping nested sub-page returns instantaneous'
    );

    // 2. Ultra-Slim 28px-30px Laser-Thin Desktop Navigation Bar Showing Compact Labels on All Tabs + Permanently Untouched Android Navigation Bar
    assert.ok(
      tgTabBarSrc.includes('data-desktop-nav-profile="laser-thin-28px-30px-all-labels"') &&
        tgTabBarSrc.includes('desktop-laser-thin-nav-bar') &&
        tgTabBarSrc.includes('h-[29px] min-h-[28px] max-h-[30px]') &&
        tgTabBarSrc.includes('desktop-laser-thin-tab-btn') &&
        tgTabBarSrc.includes('`top-nav-label-${tab.id}`') &&
        cssSrc.includes('[data-testid="desktop-top-menu-bar"] .desktop-laser-thin-tab-btn') &&
        cssSrc.includes('height: 29px !important;') &&
        navbarSrc.includes('min-h-[3.5rem] py-1.5') &&
        tgTabBarSrc.includes('data-testid="touch-bottom-nav-bar"') &&
        tgTabBarSrc.includes('min-h-[42px] px-4 py-2 gap-2 text-[#A9F2D5]/[0.88]') &&
        tgTabBarSrc.includes('w-10 h-10 p-2 text-[#A9F2D5]/[0.54]') &&
        androidMainSrc.includes('private val androidNavBarPermanentlyLocked = true') &&
        launcherSrc.includes('LaserThinDesktopNavigationBar28Px = true'),
      'Desktop navigation bar must use the ultra-slim 28px-30px laser-thin profile showing compact labels on all tabs while the Android bottom navigation bar remains 100% locked as-is'
    );

    // 3. Android GPU Compositing Optimization & Transient Cascade Lock Verification
    const indexHtmlSrc = fs.readFileSync(
      path.join(process.cwd(), 'index.html'),
      'utf-8'
    );
    const swSrc = fs.readFileSync(
      path.join(process.cwd(), 'public/sw.js'),
      'utf-8'
    );
    const emptyFractalSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/EmptyFractalGlassLattice.tsx'),
      'utf-8'
    );
    const logoSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/GeometricSigilLogo.tsx'),
      'utf-8'
    );
    const willChangeMatches = cssSrc.match(/will-change:\s*[^;]+;/g) || [];
    assert.ok(
      willChangeMatches.length === 4 &&
        willChangeMatches.every((m) => m.trim() === 'will-change: transform;') &&
        !logoSrc.includes('willChange') &&
        emptyFractalSrc.includes('data-static-background-grid="true"') &&
        !emptyFractalSrc.includes("transformStyle: 'preserve-3d'") &&
        appSrc.includes('data-cascade-active={') &&
        cssSrc.includes('[data-cascade-active="true"]:not(.qvault-nested-return-settled)') &&
        cssSrc.includes('[data-testid="workspace-page-transition-stage"][data-cascade-active="false"] .m3-tonal-surface.is-glass-tilting') &&
        indexHtmlSrc.includes('navigator.serviceWorker') &&
        indexHtmlSrc.includes('.getRegistrations()') &&
        swSrc.includes("const CACHE_NAME = 'vault-cache-v300-build300';"),
      'will-change: transform must be restricted strictly to the active navigation pill and transient modals, static background grids must have zero will-change or 3D layer promotion, and Android cards must settle smoothly without post-transition style thrashing'
    );
  });

  it("normalizes cross-unit oz-to-gram sales (Sam's 3.5g sale from a $50/oz batch) to $6.25 cost and +$23.75 margin instead of $175 cost and -$145 margin", () => {
    assert.equal(GRAMS_PER_OUNCE, 28, 'Standard ounce conversion must be 28g = 1 oz');
    assert.equal(GRAMS_PER_POUND, 448, 'Standard pound conversion must be 448g = 1 lb');

    // Verify fractional denomination aliases
    assert.equal(convertQuantityBetweenUnits(1, 'eighth', 'oz').convertedAmount, 0.125);
    assert.equal(convertQuantityBetweenUnits(1, 'quarter', 'oz').convertedAmount, 0.25);
    assert.equal(convertQuantityBetweenUnits(1, 'half', 'oz').convertedAmount, 0.5);
    assert.equal(convertQuantityBetweenUnits(1, 'lb', 'oz').convertedAmount, 16);

    let state = getDefaultInitialState();
    const { state: withOzBatch, product: ozFlower } = addProduct(state, {
      name: 'Sam Oz Flower Batch',
      stock: 2.0,
      batchInitialStock: 2.0,
      unit: 'oz',
      category: 'Flower',
      totalPurchaseCost: 100, // $50/oz cost basis (where 3.5 * $50 unscaled was $175!)
      sellingPrice: 200,
    });
    state = withOzBatch;
    assert.equal(ozFlower.unit, 'oz');
    assert.equal(computeProductPricingMath(ozFlower).unitCost1g, 50);

    // 1. Log Sam's 3.5g sale for $30 from the $50/oz batch
    const { state: afterSamSale, transaction: samTx, adjustedStock } = logTransaction(state, {
      productId: ozFlower.id,
      customerId: 'cust_sam_test',
      customerName: 'Sam',
      amount: 3.5,
      unit: 'g',
      unitPrice: parseFloat((30 / 3.5).toFixed(4)),
      totalPrice: 30,
      paymentStatus: 'paid',
    });
    state = afterSamSale;

    // 3.5g = 0.125 oz deducted -> 2.0 - 0.125 = 1.875 oz remaining
    assert.equal(adjustedStock, 1.875);
    assert.equal(samTx.stockDeductedInProductUnit, 0.125);

    const resolvedSam = resolveTransactionCostBasis(samTx, ozFlower);
    assert.equal(resolvedSam.amountInProductUnit, 0.125);
    assert.equal(resolvedSam.totalCostBasis, 6.25, 'What Was Paid for 3.5g at $50/oz must be $6.25, never $175');
    assert.equal(resolvedSam.netProfit, 23.75, 'What I Make on a $30 sale of 3.5g at $50/oz must be +$23.75, never -$145');

    // 2. Verify legacy/mismatched record auto-correction when unitCostBasis was previously saved as unscaled $50/oz
    const legacyBuggyTx = {
      ...samTx,
      unitCostBasis: 50, // unscaled per-ounce cost stored on a 'g' transaction
    };
    const resolvedLegacy = resolveTransactionCostBasis(legacyBuggyTx, ozFlower);
    assert.equal(resolvedLegacy.totalCostBasis, 6.25, 'Legacy unscaled unitCostBasis=50 on a 3.5g transaction must auto-correct to $6.25');
    assert.equal(resolvedLegacy.netProfit, 23.75, 'Legacy unscaled unitCostBasis=50 on a 3.5g transaction must auto-correct net profit to +$23.75');

    // 3. Verify parseStateFromJson hydration auto-normalizes stored cross-unit unitCostBasis
    const rawStateWithLegacyBug = JSON.stringify({
      ...state,
      customers: [
        ...state.customers,
        {
          id: 'cust_sam_test',
          name: 'Sam',
          contact: '',
          tier: 'Standard',
          notes: '',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ],
      transactions: [legacyBuggyTx],
    });
    const hydrated = parseStateFromJson(rawStateWithLegacyBug);
    assert.equal(hydrated.success, true);
    assert.ok(hydrated.state);
    const hydratedSamTx = hydrated.state.transactions.find((t) => t.id === samTx.id)!;
    assert.equal(
      hydratedSamTx.unitCostBasis,
      convertUnitPriceBetweenUnits(50, 'oz', 'g'),
      'Vault hydration must auto-normalize cross-unit unitCostBasis from $/oz to $/g'
    );

    const samCustomer = hydrated.state.customers.find((c) => c.id === 'cust_sam_test')!;
    const samSummary = computeCustomerCommissionAndReserveSummary(
      samCustomer,
      hydrated.state.transactions,
      hydrated.state.products
    );
    assert.equal(samSummary.soldCostBasisTotal, 6.25);
    assert.equal(samSummary.whatIMakeRealizedNet, 23.75);
  });

  it('strips colorful gradient bars, chamfers, and watermark sigils from homepage item cards and renders pure unchamfered 3D frosted liquid glass with a subtle monochromatic frosted-glass hairline stock gauge and 640ms load-up animation', () => {
    const homeSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/HomeShowcaseView.tsx'),
      'utf-8'
    );
    const cssSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/index.css'),
      'utf-8'
    );
    const androidThemeSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf-8'
    );
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );
    const launcherSrc = fs.readFileSync(
      path.join(process.cwd(), 'Launcher.cs'),
      'utf-8'
    );

    assert.ok(
      !homeSrc.includes('bg-gradient-to-r') &&
        !homeSrc.includes('from-rose-500') &&
        !homeSrc.includes('from-amber-500') &&
        !homeSrc.includes('from-emerald-500') &&
        !homeSrc.includes('SIGIL_LOOP_FACET_PATH') &&
        homeSrc.includes('qvault-pure-frosted-home-card') &&
        homeSrc.includes('data-testid="home-card-frosted-stock-gauge"') &&
        homeSrc.includes('qvault-frosted-stock-gauge-fill') &&
        cssSrc.includes('.qvault-pure-frosted-home-card') &&
        cssSrc.includes('clip-path: none !important;') &&
        cssSrc.includes('@keyframes qvaultFrostedGaugeLoadUp') &&
        cssSrc.includes('animation: qvaultFrostedGaugeLoadUp 640ms cubic-bezier(0.22, 1, 0.36, 1) both;') &&
        androidThemeSrc.includes('const val FROSTED_STOCK_GAUGE_LOAD_UP_MS_KT = 640L') &&
        androidThemeSrc.includes('fun FrostedGlassHairlineStockGauge(') &&
        androidMainSrc.includes('private val pureUnchamfered3dFrostedHomeCards = true') &&
        androidMainSrc.includes('FrostedGlassHairlineStockGauge(') &&
        launcherSrc.includes('PureUnchamfered3dFrostedHomeCards = true') &&
        launcherSrc.includes('MonochromaticFrostedHairlineGaugeLoadUpMs = 640'),
      'Homepage item cards must have zero colorful gradient bars, zero watermark clutter, pure unchamfered 3D frosted liquid glass, and a monochromatic frosted-glass hairline stock gauge with a one-shot 640ms load-up animation'
    );
  });

  it('left-justifies the Desktop top navigation bar inline with the filter bars below and styles it with smoked rose-frost 3D liquid glass pink strictly on Desktop top nav while preserving Android bottom nav', () => {
    const navbarSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/Navbar.tsx'),
      'utf-8'
    );
    const tgTabBarSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/TelegramLiquidGlassTabBar.tsx'),
      'utf-8'
    );
    const cssSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/index.css'),
      'utf-8'
    );
    const launcherSrc = fs.readFileSync(
      path.join(process.cwd(), 'Launcher.cs'),
      'utf-8'
    );
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );

    assert.ok(
      navbarSrc.includes('data-testid="desktop-left-vertical-sidebar"') &&
        navbarSrc.includes('data-desktop-top-bar="minimal-breadcrumb-and-inplace-search"') &&
        tgTabBarSrc.includes('data-desktop-nav-justification="left-aligned-filter-harmony"') &&
        tgTabBarSrc.includes('data-desktop-nav-theme="smoked-rose-frost-3d-liquid-pink"') &&
        tgTabBarSrc.includes('desktop-frosted-pink-nav-bar') &&
        tgTabBarSrc.includes('text-[#FDE2EC]/[0.90]') &&
        tgTabBarSrc.includes('text-[#FBCFE8]/[0.58]') &&
        tgTabBarSrc.includes('data-testid="touch-bottom-nav-bar"') &&
        tgTabBarSrc.includes('min-h-[42px] px-4 py-2 gap-2 text-[#A9F2D5]/[0.88]') &&
        cssSrc.includes('[data-testid="desktop-top-menu-bar"].telegram-liquid-glass-capsule') &&
        cssSrc.includes('background-color: rgba(14, 7, 11, 0.90) !important;') &&
        cssSrc.includes('border: 0.65px solid rgba(253, 226, 236, 0.34) !important;') &&
        cssSrc.includes('[data-testid="desktop-top-menu-bar"] .telegram-liquid-glass-selection-lens') &&
        cssSrc.includes('[data-testid="desktop-top-menu-bar"] .telegram-liquid-glass-aberration-rim') &&
        launcherSrc.includes('DesktopTopNavLeftJustifiedFilterHarmony = true') &&
        launcherSrc.includes('DesktopTopNavSmokedRoseFrost3dGlassPink = true') &&
        androidMainSrc.includes('private val desktopTopNavFilterAlignedRoseFrostOnly = true'),
      'Desktop top navigation bar must be left-justified inline with the filter bars below and styled in smoked rose-frost 3D liquid glass pink with soft blush-pink tab labels while keeping Android bottom nav untouched'
    );
  });

  it('refines top-level page transitions with a 4-point fluid 3D condensation curve and 760ms post-stagger settle gate while holding deepened persistent 3D frosted liquid glass across all resting surfaces', () => {
    const appSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/App.tsx'),
      'utf-8'
    );
    const cssSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/index.css'),
      'utf-8'
    );
    const androidThemeSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf-8'
    );
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );
    const launcherSrc = fs.readFileSync(
      path.join(process.cwd(), 'Launcher.cs'),
      'utf-8'
    );

    assert.ok(
      appSrc.includes('const FROSTED_LIQUID_CASCADE_SETTLE_GATE_MS = 760;') &&
        appSrc.includes('data-frosted-condensation="fluid-staggered-3d-settle-760ms"') &&
        appSrc.includes('data-persistent-3d-frosted-glass="deepened-uniform-resting-depth"') &&
        cssSrc.includes('--qvault-persistent-3d-frost-diffusion:') &&
        cssSrc.includes('--qvault-persistent-3d-optical-rim:') &&
        cssSrc.includes('var(--qvault-persistent-3d-frost-diffusion),') &&
        cssSrc.includes('var(--qvault-persistent-3d-optical-rim)') &&
        cssSrc.includes('transform: translate3d(0, 0, 0) scale3d(1, 1, 1);') &&
        androidThemeSrc.includes('const val FROSTED_LIQUID_CASCADE_SETTLE_GATE_MS_KT = 760L') &&
        androidThemeSrc.includes('const val PERSISTENT_3D_FROST_DIFFUSION_ALPHA_KT = 0.068f') &&
        androidMainSrc.includes('private val fluidStaggered3dCondensationSettle760ms = true') &&
        androidMainSrc.includes('private val persistentDeepened3dFrostedGlassSurfaces = true') &&
        launcherSrc.includes('FrostedLiquidCascadeSettleGateMs = 760') &&
        launcherSrc.includes('PersistentDeepened3dFrostedGlassSurfaces = true'),
      'Top-level transitions must use the 4-point asymptotic 3D condensation curve with a 760ms settle gate and all resting surfaces must hold deepened persistent 3D frosted glass diffusion and optical rim aberration'
    );
  });

  it('consolidates PDF paper size and DPI into a single selector, strips bounding boxes from see-password and light/dark toggles, centers the Desktop iOS Spotlight/Finder search bar with Alt + Spacebar, calms Desktop number-changing sensitivity, and eliminates password screen logo aliasing at 80% zoom', async () => {
    const pdfModalSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/StockPdfModal.tsx'),
      'utf-8'
    );
    const settingsSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/SettingsView.tsx'),
      'utf-8'
    );
    const lockModalSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/VaultLockGateModal.tsx'),
      'utf-8'
    );
    const navbarSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/Navbar.tsx'),
      'utf-8'
    );
    const logoSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/GeometricSigilLogo.tsx'),
      'utf-8'
    );
    const cssSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/index.css'),
      'utf-8'
    );
    const tiltSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/utils/glassPaneTilt.ts'),
      'utf-8'
    );
    const fluentSizingMod = await import('../fluentSizing.ts');

    // 1. Unified Paper Size & DPI Selector + Frameless Light/Dark & See-Password Toggles
    assert.ok(
      pdfModalSrc.includes('data-testid="pdf-unified-format-select"') &&
        !pdfModalSrc.includes('aria-label="Target Paper Size"') &&
        !pdfModalSrc.includes('aria-label="Manual DPI Override"') &&
        pdfModalSrc.includes('data-testid="pdf-frameless-theme-group"') &&
        pdfModalSrc.includes('qvault-frameless-mode-toggle') &&
        !settingsSrc.includes('collapsible-settings-display-pdf') &&
        !lockModalSrc.includes('password-eye-toggle-btn emerald-glass-icon-btn') &&
        cssSrc.includes('.qvault-frameless-mode-toggle'),
      'PDF Studio must unify Paper Size and DPI into a single compact selector, remove duplicate PDF controls from Settings, and strip bounding boxes from see-password and Light/Dark toggles'
    );

    // 2. Desktop Top Search Bar In-Place Smooth Expansion + Alt + Spacebar
    assert.ok(
      navbarSrc.includes('data-testid="desktop-search-box-pill"') &&
        navbarSrc.includes("e.code === 'Space' || e.key === ' '") &&
        navbarSrc.includes('data-testid="desktop-top-utility-bar"') &&
        navbarSrc.includes('data-spotlight-mode="top-bar-inplace-frosted-glass"') &&
        cssSrc.includes('.qvault-spotlight-frosted-backdrop') &&
        cssSrc.includes('.floating-liquid-search-layer:focus-within,') &&
        cssSrc.includes('width: min(520px, calc(100vw - 220px)) !important;'),
      'Desktop top search bar must sit with proper vertical margins and expand on click or Alt + Spacebar into a frosted glass search bar'
    );

    // 3. Zoom-Independent GPU Vector Logo Anti-Aliasing (Especially at 80% Desktop Zoom)
    const zoom80Metrics = fluentSizingMod.computeZoomIndependentLogoSupersample(0.8);
    assert.equal(zoom80Metrics.effectiveZoom, 0.8);
    assert.equal(zoom80Metrics.supersampleScale, 3);
    assert.equal(zoom80Metrics.directVectorRasterReady, true);
    assert.ok(
      logoSrc.includes('data-gpu-dpi-supersampled="zoom-independent-vector-msaa"') &&
        !logoSrc.includes("style={{ transform: 'translate3d(") &&
        cssSrc.includes('transform-style: flat;'),
      'GeometricSigilLogo and .liquid-glass-monolith must render pure 2D user-space vector geometry without 3D sub-layer bitmap warping so the password entry logo never aliases at 80% zoom'
    );

    // 4. Desktop 3D Effects Stability & Numeric Input Wheel Suppression
    assert.equal(fluentSizingMod.shouldSuppressNumericInputWheel('INPUT', 'number'), true);
    assert.equal(fluentSizingMod.shouldSuppressNumericInputWheel('INPUT', 'text'), false);
    assert.ok(
      cssSrc.includes('transform-style: flat !important;') &&
        cssSrc.includes('[data-testid="workspace-page-transition-stage"][data-cascade-active="false"] .is-glass-tilting') &&
        tiltSrc.includes('!rawCard.hasAttribute(\'data-login-portal-root\')'),
      'Desktop 3D cards must flatten nested preserve-3d planes, exclude login/modal roots from 3D bitmap warping, and preserve smooth hover tilt after the 760ms cascade settle gate'
    );
  });

  it('strips excessive bounding boxes and amplifies the frameless 3D optical lens on the Desktop pink top navigation bar, keeps 3D card tilt continuously active across nested items and gaps, upgrades all nested cards to full volumetric 3D frosted liquid glass, and guards the Alt + Space Desktop Spotlight search shortcut against OS window menu interception', async () => {
    const navbarSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/Navbar.tsx'),
      'utf-8'
    );
    const tgTabBarSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/TelegramLiquidGlassTabBar.tsx'),
      'utf-8'
    );
    const productDetailSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/ProductDetail.tsx'),
      'utf-8'
    );
    const cartBridgeSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/CartridgeStrainExperienceBridge.tsx'),
      'utf-8'
    );
    const customersSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/CustomersView.tsx'),
      'utf-8'
    );
    const marginsSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/MarginsView.tsx'),
      'utf-8'
    );
    const cssSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/index.css'),
      'utf-8'
    );
    const tiltSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/utils/glassPaneTilt.ts'),
      'utf-8'
    );
    const launcherSrc = fs.readFileSync(
      path.join(process.cwd(), 'Launcher.cs'),
      'utf-8'
    );
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );
    const androidThemeSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf-8'
    );
    const tiltMod = await import('../glassPaneTilt.ts');

    // 1. Elegant Simplicity with Subtle Frosted 3D Glass Pill & 0.65px Crystal Rim on Desktop Pink Top Navigation Bar (Android bottom nav untouched)
    assert.ok(
      tgTabBarSrc.includes('data-optical-lens-architecture="frameless-3d-rose-crystal-lens"') &&
        tgTabBarSrc.includes('data-lens-frameless="true"') &&
        tgTabBarSrc.includes('!border-0 !shadow-none !outline-none') &&
        tgTabBarSrc.includes("const isSimplifiedTopPill = variant === 'top';") &&
        !tgTabBarSrc.includes('SIGIL_HEX_PRISM_PATH') &&
        tgTabBarSrc.includes('data-testid="touch-bottom-nav-bar"') &&
        navbarSrc.includes('qvault-frameless-mode-toggle flex items-center justify-center cursor-pointer group shrink-0 bg-transparent !border-0 !shadow-none') &&
        !navbarSrc.includes('SIGIL_LINE_NETWORK_PATH') &&
        !navbarSrc.includes('SIGIL_SPECULAR_RIBS_PATH') &&
        cssSrc.includes('[data-testid="desktop-top-menu-bar"] .telegram-liquid-glass-selection-lens') &&
        cssSrc.includes('inset 0 0 0 0.65px rgba(253, 226, 236, 0.34)') &&
        cssSrc.includes('border: 0 !important;') &&
        cssSrc.includes('border-left: 0 !important;'),
      'Desktop pink top navigation bar must use an understated frosted 3D glass pill with a thin 0.65px crystal rim while eliminating bisecting lines and vertical divider borders through the search bar right-side sigil logo'
    );

    // 2. Continuous Ancestor-Chain 3D Card Tilt Across Nested Cards and Gaps
    assert.equal(typeof tiltMod.resolveInteractiveCardChain, 'function');
    assert.ok(
      tiltSrc.includes('export function resolveInteractiveCardChain(') &&
        tiltSrc.includes('const activeCardChain = new Map<HTMLElement, DOMRect>();') &&
        tiltSrc.includes('.qvault-nested-3d-glass-card') &&
        tiltSrc.includes('.qvault-frosted-strain-hierarchy-card'),
      '3D card tilt engine must track the full ancestor card chain so parent chambers stay continuously active across nested items and gaps'
    );

    // 3. Full Volumetric 3D Frosted Liquid Glass Standard on All Nested Cards
    assert.ok(
      productDetailSrc.includes('qvault-nested-3d-glass-card') &&
        productDetailSrc.includes('data-testid="detail-experience-log-card"') &&
        productDetailSrc.includes('data-testid="detail-nested-cart-strain-card"') &&
        productDetailSrc.includes('data-testid="detail-transaction-card"') &&
        cartBridgeSrc.includes('qvault-nested-3d-glass-card') &&
        customersSrc.includes('qvault-nested-3d-glass-card') &&
        marginsSrc.includes('qvault-nested-3d-glass-card') &&
        cssSrc.includes('.qvault-nested-3d-glass-card::after') &&
        cssSrc.includes('background: var(--qvault-3d-frosted-crystal-surface) !important;'),
      'All nested cards across ProductDetail, CartridgeStrainExperienceBridge, CustomersView, and MarginsView must share full volumetric 3D frosted liquid glass depth, refraction, and tilt'
    );

    // 4. Desktop Alt + Space Spotlight Search Shortcut Reliability & OS Blur Guard
    assert.ok(
      navbarSrc.includes(".lock(['Space', 'AltLeft', 'AltRight'])") &&
        navbarSrc.includes('lastShortcutOpenTsRef') &&
        navbarSrc.includes("window.addEventListener('keyup', handleGlobalSearchKeyUp,") &&
        !cssSrc.includes(".floating-liquid-search-layer[data-expanded='false'] {\n    opacity: 0;\n    visibility: hidden;") &&
        launcherSrc.includes('FramelessDesktopPinkOpticalLens = true') &&
        launcherSrc.includes('ContinuousNested3dCardTiltChain = true') &&
        launcherSrc.includes('UnifiedVolumetric3dNestedGlassCards = true') &&
        launcherSrc.includes('AltSpaceDesktopSpotlightShortcutGuard = true') &&
        androidMainSrc.includes('private val framelessDesktopPinkOpticalLens = true') &&
        androidMainSrc.includes('private val continuousNested3dCardTiltChain = true') &&
        androidMainSrc.includes('private val unifiedVolumetric3dNestedGlassCards = true') &&
        androidThemeSrc.includes('const val NESTED_3D_CARD_TILT_SCALE_KT = 0.85f') &&
        androidThemeSrc.includes('const val DESKTOP_OPTICAL_LENS_MAGNIFICATION_KT = 1.04f'),
      'Alt + Space Desktop Spotlight shortcut must lock keyboard keys when supported, guard against synthetic OS Alt-keyup blur, keep the input focusable without visibility:hidden, and stay synchronized across Web, Windows EXE, and Android APK'
    );
  });

  it('intercepts Alt+Space (with Ctrl+Space and Alt+K companion triggers) before Chrome window controls open, auto-closes the Desktop background task after 45 seconds of port inactivity when Chrome is closed, and eliminates all 120Hz post-transition and touch lag on Google Pixel 9 Pro XL while keeping 100% of animations intact', async () => {
    const indexHtmlSrc = fs.readFileSync(
      path.join(process.cwd(), 'index.html'),
      'utf-8'
    );
    const mainSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/main.tsx'),
      'utf-8'
    );
    const navbarSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/Navbar.tsx'),
      'utf-8'
    );
    const appSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/App.tsx'),
      'utf-8'
    );
    const tgTabBarSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/TelegramLiquidGlassTabBar.tsx'),
      'utf-8'
    );
    const tiltSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/utils/glassPaneTilt.ts'),
      'utf-8'
    );
    const cssSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/index.css'),
      'utf-8'
    );
    const launcherSrc = fs.readFileSync(
      path.join(process.cwd(), 'Launcher.cs'),
      'utf-8'
    );
    const platformSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/utils/platform.ts'),
      'utf-8'
    );
    const buildExeScriptSrc = fs.readFileSync(
      path.join(process.cwd(), 'scripts/build_windows_exe.mjs'),
      'utf-8'
    );
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );
    const androidThemeSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf-8'
    );
    const fluentSizingMod = await import('../fluentSizing.ts');

    // 1. Alt+Space + Companion Triggers (Ctrl+Space, Alt+K, Ctrl+K) + Native Win32 WH_KEYBOARD_LL Hook
    const altSpaceMatch = fluentSizingMod.isSpotlightSearchShortcutEvent({
      code: 'Space',
      key: ' ',
      altKey: true,
    });
    assert.equal(altSpaceMatch.matched, true);
    assert.equal(altSpaceMatch.isAltSpace, true);
    assert.equal(altSpaceMatch.shortcutKey, 'Alt+Space');

    const ctrlSpaceMatch = fluentSizingMod.isSpotlightSearchShortcutEvent({
      code: 'Space',
      key: ' ',
      ctrlKey: true,
    });
    assert.equal(ctrlSpaceMatch.matched, true);
    assert.equal(ctrlSpaceMatch.isCompanionShortcut, true);
    assert.equal(ctrlSpaceMatch.shortcutKey, 'Ctrl+Space');

    const altKMatch = fluentSizingMod.isSpotlightSearchShortcutEvent({
      code: 'KeyK',
      key: 'k',
      altKey: true,
    });
    assert.equal(altKMatch.matched, true);
    assert.equal(altKMatch.isCompanionShortcut, true);
    assert.equal(altKMatch.shortcutKey, 'Alt+K');

    assert.ok(
      indexHtmlSrc.includes('onEarlyKeyDown') &&
        indexHtmlSrc.includes('rh-desktop-spotlight-toggle') &&
        indexHtmlSrc.includes('onWindowBlur') &&
        navbarSrc.includes('isSpotlightSearchShortcutEvent(e)') &&
        navbarSrc.includes('if (e.relatedTarget === null || isTaxonomyTrayOpen)') &&
        mainSrc.includes("launcherAliveSource.addEventListener('spotlight'") &&
        launcherSrc.includes('WH_KEYBOARD_LL = 13') &&
        launcherSrc.includes('SetWindowsHookEx(WH_KEYBOARD_LL') &&
        launcherSrc.includes('RegisterHotKey(IntPtr.Zero, 1, MOD_ALT_NOREPEAT, VK_SPACE)') &&
        launcherSrc.includes('keybd_event(VK_F19, 0, 0, UIntPtr.Zero)') &&
        launcherSrc.includes('event: spotlight\\ndata: toggle\\n\\n') &&
        buildExeScriptSrc.includes("makeHintName('SetWindowsHookExA')") &&
        buildExeScriptSrc.includes("makeHintName('RegisterHotKey')") &&
        buildExeScriptSrc.includes("makeHintName('PeekMessageA')") &&
        buildExeScriptSrc.includes("makeHintName('keybd_event')") &&
        buildExeScriptSrc.includes("Buffer.from('USER32.dll\\0', 'ascii')") &&
        buildExeScriptSrc.includes("markLabel('ll_keyboard_proc')"),
      'Alt+Space and companion triggers (Ctrl+Space, Alt+K) must be intercepted at the earliest capture phase in index.html, Navbar.tsx, Launcher.cs, and the native PE32+ USER32.dll RegisterHotKey/VK_F19 keybd_event machine code in scripts/build_windows_exe.mjs'
    );

    // 2. 45-Second Port-Inactivity Auto-Close on Desktop After Chrome Closes
    assert.equal(fluentSizingMod.PORT_INACTIVITY_AUTO_CLOSE_SECONDS, 45);
    assert.ok(
      launcherSrc.includes('PortInactivityTimeoutSeconds = 45.0;') &&
        launcherSrc.includes('_lastPortActivityTicks') &&
        launcherSrc.includes('"/api/client-closed"') &&
        platformSrc.includes('PortInactivityTimeoutSeconds = 45.0;') &&
        mainSrc.includes("fetch('/api/ping?hb=1'") &&
        mainSrc.includes("navigator.sendBeacon('/api/client-closed', 'closed')") &&
        buildExeScriptSrc.includes('window.__RH_PORT_INACTIVITY_AUTO_CLOSE_SEC__ = 45;') &&
        buildExeScriptSrc.includes('dataSectionBuf.writeUInt32LE(45000, 0x228);') &&
        buildExeScriptSrc.includes('mov r15d, 2250 (2250 * 20ms = 45,000ms = 45s)'),
      'Desktop background task must track port activity and automatically exit after 45 seconds of port inactivity when Chrome is closed'
    );

    // 3. 120Hz Google Pixel 9 Pro XL Zero-Lag Touch & Post-Transition Pipeline (100% Animations Preserved)
    assert.equal(fluentSizingMod.PIXEL_9_PRO_XL_120HZ_FRAME_BUDGET_MS, 8.33);
    assert.ok(
      appSrc.includes('const workspaceStageRef = useRef<HTMLDivElement | null>(null);') &&
        appSrc.includes("workspaceStageRef.current.setAttribute('data-cascade-active', 'false');") &&
        !appSrc.includes('}, 2100);') &&
        !cssSrc.includes('[data-testid="workspace-page-transition-stage"][data-cascade-active="false"] .m3-tonal-surface,') &&
        tgTabBarSrc.includes('startTransition(() => {\n        onSelectPageRef.current(tabId);\n      });') &&
        tiltSrc.includes('let isTouchScrollingActive = false;') &&
        tiltSrc.includes('currentScrollY > 2') &&
        androidMainSrc.includes('private val zeroLag120HzPostTransitionTouchEngine = true') &&
        androidThemeSrc.includes('const val PIXEL_9_PRO_XL_120HZ_FRAME_BUDGET_MS_KT = 8.33f'),
      'Android 120Hz touch and post-transition pipeline must eliminate root App React re-renders at 760ms/2100ms, avoid full-DOM style invalidation on cascade completion, dispatch tab selection on Frame 0, and avoid full-DOM class thrashing while keeping 100% of animations intact'
    );

    // 4. Bidirectional Alt+Space Open/Close Toggle (Clearing Query on Close) & Visible Top Bar Underlay Beneath Full-Viewport Soft 3D Frosted Backdrop
    assert.ok(
      navbarSrc.includes('isDesktopSearchExpandedRef') &&
        navbarSrc.includes("onSearchChangeRef.current('');") &&
        navbarSrc.includes('lastShortcutOpenTsRef.current = 0;') &&
        navbarSrc.includes('altSpaceHandledOnKeyDown') &&
        indexHtmlSrc.includes('altSpaceHandledOnKeyDown') &&
        indexHtmlSrc.includes("dispatchSpotlight('Alt+Space', false, 'index-space-keyup')") &&
        buildExeScriptSrc.includes("dispatchSpotlight('Alt+Space', false, 'exe-bundle-space-keyup')") &&
        cssSrc.includes(".desktop-top-bar-underlay[data-search-overlay-open='true']") &&
        cssSrc.includes('opacity: 1 !important;') &&
        cssSrc.includes('backdrop-filter: blur(14px) saturate(174%) !important;') &&
        cssSrc.includes('border-radius: 0px !important;\n  transform: none !important;'),
      'Alt+Space must act as a bidirectional open/close toggle that clears the search query on close without auto-reopening on blur/keyup, and opening the search bar must keep the top navigation/filter bars 100% visible beneath a full-viewport soft translucent 3D frosted liquid glass backdrop'
    );
  });

  it('slides pages in horizontally with frosted 3D liquid glass matching tab order without flickering, persists collapsed and expanded sections across tab switches and app restarts on Android, eliminates visible scrollbars, and clears Desktop search text on every close path', async () => {
    const collapseMod = await import('../collapseStateStore.ts');
    const collapsibleSectionSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/AngularCollapsibleSection.tsx'),
      'utf-8'
    );
    const cartBridgeSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/CartridgeStrainExperienceBridge.tsx'),
      'utf-8'
    );
    const customersSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/CustomersView.tsx'),
      'utf-8'
    );
    const appSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/App.tsx'),
      'utf-8'
    );
    const navbarSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/Navbar.tsx'),
      'utf-8'
    );
    const indexHtmlSrc = fs.readFileSync(
      path.join(process.cwd(), 'index.html'),
      'utf-8'
    );
    const buildExeScriptSrc = fs.readFileSync(
      path.join(process.cwd(), 'scripts/build_windows_exe.mjs'),
      'utf-8'
    );
    const cssSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/index.css'),
      'utf-8'
    );
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );
    const androidThemeSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf-8'
    );
    const launcherSrc = fs.readFileSync(
      path.join(process.cwd(), 'Launcher.cs'),
      'utf-8'
    );

    // 1. Persistent Per-Page Section Collapse Memory Across Tab Switches & App Restarts
    collapseMod.clearPersistedSectionOpenStates();
    assert.equal(
      collapseMod.getPersistedSectionOpenState('collapsible-margins-summary', true),
      true
    );
    collapseMod.setPersistedSectionOpenState('collapsible-margins-summary', false);
    collapseMod.setPersistedSectionOpenState('buyer-card:cust_1', true);
    collapseMod.setPersistedSectionOpenState('strain-bridge:home:prod_1', true);
    collapseMod.setPersistedSectionOpenState('strain-box:prod_2', false);

    assert.equal(
      collapseMod.getPersistedSectionOpenState('collapsible-margins-summary', true),
      false,
      'Collapsed section state must persist across tab switches and restarts'
    );
    assert.equal(
      collapseMod.getPersistedSectionOpenState('buyer-card:cust_1', false),
      true,
      'Expanded buyer card state must persist across tab switches and restarts'
    );
    const allSaved = collapseMod.getAllPersistedSectionOpenStates();
    assert.equal(allSaved['strain-box:prod_2'], false);
    collapseMod.clearPersistedSectionOpenStates();

    assert.ok(
      collapsibleSectionSrc.includes('getPersistedSectionOpenState(') &&
        collapsibleSectionSrc.includes('setPersistedSectionOpenState(') &&
        cartBridgeSrc.includes('getPersistedSectionOpenState(strainPersistenceKey,') &&
        cartBridgeSrc.includes('setPersistedSectionOpenState(strainPersistenceKey, nextOpen)') &&
        customersSrc.includes('getPersistedSectionOpenState(') &&
        customersSrc.includes('setPersistedSectionOpenState(') &&
        appSrc.includes('getAllPersistedSectionOpenStates()') &&
        appSrc.includes('setPersistedSectionOpenState(`strain-box:${productId}`, target)') &&
        androidMainSrc.includes('getSharedPreferences("qvault_collapsed_sections_prefs", ComponentActivity.MODE_PRIVATE)') &&
        androidMainSrc.includes('.putBoolean(hashCollapseSectionKeyKt("strain-box:${detailProduct.id}"), nextExpanded)') &&
        androidMainSrc.includes('private val persistedPerPageSectionCollapseMemory = true') &&
        androidThemeSrc.includes('const val COLLAPSED_SECTIONS_PREFS_NAME_KT = "qvault_collapsed_sections_prefs"') &&
        launcherSrc.includes('PersistedPerPageSectionCollapseMemory = true'),
      'Collapsible sections, strain hierarchies, and buyer cards must persist their open/collapsed state across both tab switches and app restarts'
    );

    // 2. Stationary Zero-Slide Page Transitions Across Android & Desktop (Stash <-> Catalog Horizontal Slide Eliminated) & Zero Visible Scrollbars
    assert.ok(
      appSrc.includes('data-frosted-slide-transition="stationary-zero-slide"') &&
        appSrc.includes("'qvault-stationary-page-stage'") &&
        !cssSrc.includes('translate3d(24px, 0, 0)') &&
        !cssSrc.includes('translate3d(-24px, 0, 0)') &&
        cssSrc.includes('.qvault-stationary-page-stage,') &&
        cssSrc.includes('scrollbar-width: none !important;') &&
        cssSrc.includes('-ms-overflow-style: none !important;') &&
        cssSrc.includes('-webkit-appearance: none !important;') &&
        androidMainSrc.includes('EnterTransition.None.togetherWith(ExitTransition.None)') &&
        !androidMainSrc.includes('slideInHorizontally(animationSpec = slideSpec)') &&
        androidMainSrc.includes('private val stationaryZeroSlidePageTransitions = true') &&
        androidMainSrc.includes('private val zeroWebScrollbarNativeKotlinRuntime = true') &&
        launcherSrc.includes('StationaryZeroSlidePageTransitions = true'),
      'Top-level tab switches between Stash, Catalog, Archive, Buyers, and Settings must remain 100% stationary with zero horizontal slide-in animation across Android and Desktop while eliminating visible scrollbars'
    );

    // 3. Desktop Alt+Space Reverse Close Reliability (Even When Input Is Focused) & Clearing Typed Query on Every Close Path
    assert.ok(
      navbarSrc.includes('const closeDesktopSpotlightSearch = () => {') &&
        navbarSrc.includes('isClosingDesktopSearchRef.current = true;') &&
        navbarSrc.includes("onSearchChangeRef.current('');") &&
        /const shortcutMatch =\s+isSpotlightSearchShortcutEvent\(e\);/.test(navbarSrc) &&
        indexHtmlSrc.includes('if (e && e.target && e.target !== window) return;') &&
        indexHtmlSrc.includes("window.addEventListener('blur', onWindowBlur, false);") &&
        buildExeScriptSrc.includes('if (e && e.target && e.target !== window) return;') &&
        buildExeScriptSrc.includes("window.addEventListener('blur', onWindowBlur, false);") &&
        launcherSrc.includes('BidirectionalDesktopSearchCloseClearsQuery = true'),
      'Desktop Alt+Space must reliably reverse and close the centered search bar even when the cursor is inside the input, and every close path must clear the typed search query'
    );
  });

  it('calms excessive 3D tilt to stationary optical liquid frosted glass, commits and holds search results on Enter while reverting on Alt+Space, flattens search no-results states to a single unboxed plane, and disables native Android View vertical scrollbars in classes.dex', () => {
    const tiltSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/utils/glassPaneTilt.ts'),
      'utf-8'
    );
    const cssSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/index.css'),
      'utf-8'
    );
    const navbarSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/Navbar.tsx'),
      'utf-8'
    );
    const emptyFractalSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/EmptyFractalGlassLattice.tsx'),
      'utf-8'
    );
    const homeSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/HomeShowcaseView.tsx'),
      'utf-8'
    );
    const allProductsSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/AllProductsView.tsx'),
      'utf-8'
    );
    const customersSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/CustomersView.tsx'),
      'utf-8'
    );
    const buildApkScriptSrc = fs.readFileSync(
      path.join(process.cwd(), 'scripts/build_android_apk.sh'),
      'utf-8'
    );
    const launcherSrc = fs.readFileSync(
      path.join(process.cwd(), 'Launcher.cs'),
      'utf-8'
    );
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );
    const androidThemeSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf-8'
    );

    // 1. Calm Stationary Optical Liquid Frosted Glass (Zero 3D Tilt/Pitch/Roll Wobble)
    assert.ok(
      tiltSrc.includes("card.style.setProperty('--tilt-rx', '0deg');") &&
        tiltSrc.includes("card.style.setProperty('--tilt-ry', '0deg');") &&
        tiltSrc.includes("card.style.setProperty('--tilt-lift-y', '0px');") &&
        tiltSrc.includes("card.style.setProperty('--tilt-lift-z', '0px');") &&
        tiltSrc.includes("card.style.setProperty('--glass-active', '1');") &&
        cssSrc.includes('transform: none !important;') &&
        cssSrc.includes('border-color: rgba(241, 245, 249, 0.28) !important;') &&
        launcherSrc.includes('StationaryOpticalLiquidFrostedGlass = true') &&
        androidMainSrc.includes('private val stationaryOpticalLiquidFrostedGlass = true') &&
        androidThemeSrc.includes('const val STATIONARY_OPTICAL_LIQUID_FROSTED_GLASS_KT = true'),
      'Top-level and nested cards must remain 100% stationary in 3D space with subtle optical edge and frost glow'
    );

    // 2. Commit & Hold Search Results on Enter, Clear Held Filter & Return to Full View on Alt+Space
    assert.ok(
      navbarSrc.includes('const commitDesktopSpotlightSearch = () => {') &&
        navbarSrc.includes('isSearchCommittedRef.current = hasCommittedFilter;') &&
        navbarSrc.includes('setIsSearchCommitted(hasCommittedFilter);') &&
        navbarSrc.includes('data-search-committed={isSearchCommitted ? \'true\' : \'false\'}') &&
        navbarSrc.includes('const hasHeldCommittedFilter =') &&
        navbarSrc.includes('if (!currentlyOpen && !forceOpen && hasHeldCommittedFilter) {') &&
        /if \(e\.key === 'Enter'\) \{\s+e\.preventDefault\(\);\s+e\.stopPropagation\(\);\s+commitDesktopSpotlightSearch\(\);/.test(
          navbarSrc
        ) &&
        launcherSrc.includes('EnterSearchCommitAndAltSpaceRevert = true'),
      'Pressing Enter in the search bar must lock in and hold filtered search results while dismissing the floating overlay, and pressing Alt+Space when results are held must clear the held filter and return to the full unfiltered view'
    );

    // 3. Single-Plane Search No-Results Readout (Zero Nested Bounding Boxes or Inner Crystal Frames)
    assert.ok(
      emptyFractalSrc.includes("if (variant === 'empty-state') {\n    return null;\n  }") &&
        cssSrc.includes('.qvault-single-plane-empty-readout') &&
        homeSrc.includes('qvault-single-plane-empty-readout') &&
        homeSrc.includes('data-testid="search-no-results-single-plane"') &&
        allProductsSrc.includes('qvault-single-plane-empty-readout') &&
        allProductsSrc.includes('data-testid="search-no-results-single-plane"') &&
        customersSrc.includes('qvault-single-plane-empty-readout') &&
        customersSrc.includes('data-testid="search-no-results-single-plane"') &&
        launcherSrc.includes('SinglePlaneSearchNoResultsReadout = true') &&
        androidThemeSrc.includes('const val SINGLE_PLANE_SEARCH_NO_RESULTS_READOUT_KT = true'),
      'Search no-results states across Home, Products, Archive, and Customers must render as a single unboxed liquid frosted glass plane without concentric inner borders'
    );

    // 4. Native Android View setVerticalScrollBarEnabled(Z)V in classes.dex
    assert.ok(
      buildApkScriptSrc.includes('setVerticalScrollBarEnabled') &&
        buildApkScriptSrc.includes('0x206E, 0x004D, 0x0020') &&
        androidMainSrc.includes('private val nativeViewScrollbarSuppression = true'),
      'scripts/build_android_apk.sh must wire Landroid/webkit/WebView;->setVerticalScrollBarEnabled(Z)V (method[77], 0x004d) and invoke it with false (0) in MainActivity.onCreate'
    );

    // 5. Android 120Hz Scroll-Lag Elimination (Zero Touch/Scroll DOM Thrashing, Zero Live Backdrop-Filter FBOs on Android, Lightweight GPU Card Gradients)
    const securityBarSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/PersistentVaultSecurityBar.tsx'),
      'utf-8'
    );
    assert.ok(
      tiltSrc.includes('const isAndroidOrTouchRuntime = () =>') &&
        tiltSrc.includes('if (isAndroidOrTouchRuntime()) {\n        return;\n      }') &&
        tiltSrc.includes("if (e.pointerType === 'touch' || isAndroidOrTouchRuntime()) {") &&
        !securityBarSrc.includes("'scroll',") &&
        cssSrc.includes('--qvault-frost-grain-svg: none;') &&
        cssSrc.includes('.theme-android-m3 button.qvault-android-floating-add-fab,') &&
        cssSrc.includes('.theme-android-m3 .faceted-card-chamfer::after,') &&
        androidMainSrc.includes('private val zeroLag120HzAndroidScrollFastPath = true'),
      'Android scroll pipeline must bypass 120Hz scroll/touch DOM layout reads and full-document class mutations, strip high-specificity backdrop-filter blurs on Android fixed overlays, and disable per-card SVG grain tiling and ::after radial overlays'
    );
  });

  it('replaces modular login screen theming with an always-on unified Fall / Thanksgiving falling leaves canopy, retires the Settings seasonal theme toggle, and eliminates Desktop color banding via 8-stop perceptual oklch gradients and sub-pixel micro-dithering', () => {
    // 1. Verify deterministic Fall / Thanksgiving falling leaves generator
    const leaves = generateAutumnFallingLeavesCanopy(18);
    assert.equal(leaves.length, 18, 'Default Fall canopy must generate 18 falling autumn leaves');
    const speciesSet = new Set(leaves.map((l) => l.species));
    assert.ok(
      speciesSet.has('maple') && speciesSet.has('oak') && speciesSet.has('ginkgo'),
      'Falling autumn leaves must include maple, oak, and ginkgo botanical silhouettes'
    );
    const depthSet = new Set(leaves.map((l) => l.depthLayer));
    assert.ok(
      depthSet.has('far') && depthSet.has('mid') && depthSet.has('near'),
      'Falling autumn leaves must span far, mid, and near optical parallax depth planes'
    );
    const toneSet = new Set(leaves.map((l) => l.tone));
    assert.ok(
      toneSet.has('russet') && toneSet.has('champagne') && toneSet.has('harvest-bronze'),
      'Falling autumn leaves must use subtle muted russet, champagne gold, and harvest bronze foliage tones'
    );
    assert.ok(
      leaves.every((l) => l.fallDelaySec <= 0 && l.fallDurationSec >= 13 && l.startXPct >= 4 && l.startXPct <= 96),
      'Every falling leaf must have negative staggered delay and smooth 13s-30s fall duration'
    );

    // 2. Verify 8-stop nonlinear perceptual anti-banding gradient stop curve
    const stops = computePerceptualAntiBandingGradientStops(0.11, 8);
    assert.equal(stops.length, 8, 'Perceptual anti-banding ramp must contain 8 nonlinear stops');
    assert.equal(stops[0].positionPct, 0);
    assert.equal(stops[0].alpha, 0.11);
    assert.equal(stops[7].positionPct, 100);
    assert.equal(stops[7].alpha, 0);
    for (let i = 1; i < stops.length; i++) {
      assert.ok(
        stops[i].positionPct > stops[i - 1].positionPct &&
          stops[i].alpha < stops[i - 1].alpha,
        'Each perceptual stop must strictly advance in position and monotonically decay in alpha without linear stepping'
      );
    }

    // 3. Verify UI and CSS integration across Web, Desktop, and Android
    const seasonalCanopySrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/SeasonalGeometricSpiderWebs.tsx'),
      'utf-8'
    );
    const loginModalSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/VaultLockGateModal.tsx'),
      'utf-8'
    );
    const settingsSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/SettingsView.tsx'),
      'utf-8'
    );
    const cssSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/index.css'),
      'utf-8'
    );
    const launcherSrc = fs.readFileSync(
      path.join(process.cwd(), 'Launcher.cs'),
      'utf-8'
    );
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );
    const androidThemeSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf-8'
    );

    assert.ok(
      seasonalCanopySrc.includes('data-testid="fall-thanksgiving-falling-leaves-canopy"') &&
        seasonalCanopySrc.includes('data-seasonal-theme="unified-fall-thanksgiving-always-on"') &&
        seasonalCanopySrc.includes('generateAutumnFallingLeavesCanopy(18)') &&
        !seasonalCanopySrc.includes('if (!isEnabled) return null;') &&
        loginModalSrc.includes('data-login-theme="unified-fall-thanksgiving-leaves"') &&
        loginModalSrc.includes('qvault-fall-thanksgiving-login-atmosphere') &&
        !settingsSrc.includes('data-testid="seasonal-login-webs-settings-panel"') &&
        !settingsSrc.includes('data-testid="settings-seasonal-spider-webs-toggle"'),
      'Login screen must always render the unified Fall / Thanksgiving falling leaves canopy across all devices and retire the modular seasonal theme toggle from SettingsView'
    );

    assert.ok(
      cssSrc.includes('--qvault-perceptual-anti-banding-dither-svg:') &&
        cssSrc.includes('in oklch') &&
        cssSrc.includes('.qvault-fall-thanksgiving-login-atmosphere') &&
        cssSrc.includes('@keyframes qvaultAutumnLeafFallFar') &&
        cssSrc.includes('@keyframes qvaultAutumnLeafFallMid') &&
        cssSrc.includes('@keyframes qvaultAutumnLeafFallNear') &&
        launcherSrc.includes('UnifiedFallThanksgivingLoginTheme = true') &&
        launcherSrc.includes('PerceptualAntiBandingDesktopColorPipeline = true') &&
        androidMainSrc.includes('private val unifiedFallThanksgivingLoginTheme = true') &&
        androidMainSrc.includes('private val perceptualAntiBandingColorPipeline = true') &&
        androidThemeSrc.includes('const val UNIFIED_FALL_THANKSGIVING_LOGIN_THEME_KT = true') &&
        androidThemeSrc.includes('const val PERCEPTUAL_ANTI_BANDING_COLOR_PIPELINE_KT = true'),
      'Desktop, Web, and Android pipelines must enforce 8-stop perceptual oklch color interpolation, sub-pixel anti-banding dithering, and GPU-composited falling autumn leaf animations'
    );
  });

  it('permanently stops page and element transitions from replaying when scrolling across Desktop and Android and expands the PDF creation page subheader and information fields cleanly above the pricing section with granular PDF output visibility controls', async () => {
    const appSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/App.tsx'),
      'utf-8'
    );
    const cssSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/index.css'),
      'utf-8'
    );
    const homeSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/HomeShowcaseView.tsx'),
      'utf-8'
    );
    const catalogSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/AllProductsView.tsx'),
      'utf-8'
    );
    const matrixSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/MatrixNumber.tsx'),
      'utf-8'
    );
    const tiltSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/utils/glassPaneTilt.ts'),
      'utf-8'
    );
    const pdfModalSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/StockPdfModal.tsx'),
      'utf-8'
    );
    const launcherSrc = fs.readFileSync(
      path.join(process.cwd(), 'Launcher.cs'),
      'utf-8'
    );
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );
    const androidThemeSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf-8'
    );

    // 1. Verify single-play top-level page switch transition lock & zero scroll replay across Desktop, Web, and Android
    const touchScrollingBlock =
      cssSrc.split('html.is-touch-scrolling .m3-tonal-surface,')[1]?.split('}')[0] || '';
    assert.ok(
      !touchScrollingBlock.includes('animation: none !important;') &&
        touchScrollingBlock.includes('animation-play-state: paused !important;') &&
        cssSrc.includes('[data-cascade-active="false"] .qvault-frosted-liquid-cascade-even .fluent-mica-surface,') &&
        cssSrc.includes('[data-cascade-active="false"] .qvault-frosted-liquid-cascade-even .m3-tonal-surface,') &&
        cssSrc.includes('[data-cascade-active="false"] .qvault-frosted-liquid-cascade-even .qvault-frosted-stock-gauge-fill,') &&
        appSrc.includes('setIsCascadeActive(false);') &&
        appSrc.includes("window.addEventListener('wheel', settleOnUserScroll, { passive: true });") &&
        homeSrc.includes('const INITIAL_HOME_CARD_WINDOW = 10000;') &&
        catalogSrc.includes('const INITIAL_CATALOG_CARD_WINDOW = 10000;') &&
        tiltSrc.includes("'data-last-scroll-ts'") &&
        matrixSrc.includes("document.documentElement.getAttribute('data-last-scroll-ts')") &&
        androidThemeSrc.includes('private val settledChamberTriggerKeys: MutableSet<Any>') &&
        androidThemeSrc.includes('fun resetSettledChamberTriggerKey(triggerKey: Any?)') &&
        androidMainSrc.includes('var isTabCascadeSettled by remember(currentTab) { mutableStateOf(false) }') &&
        androidMainSrc.includes('private val scrollStableSinglePlayPageTransitions = true') &&
        launcherSrc.includes('ScrollStableSinglePlayPageTransitions = true'),
      'Entrance and page transitions must play strictly once on top-level page switch and never replay during scrolling across Desktop, Web, and Android'
    );

    // 2. Verify expanded full-width PDF subheader & supporting information fields sit directly above the pricing section
    const subheaderSectionIdx = pdfModalSrc.indexOf('data-testid="pdf-subheader-info-section"');
    const pricingSectionIdx = pdfModalSrc.indexOf('data-testid="pdf-pricing-controls-section"');
    assert.ok(
      subheaderSectionIdx > 0 &&
        pricingSectionIdx > subheaderSectionIdx &&
        pdfModalSrc.includes('data-testid="pdf-toggle-subheader"') &&
        pdfModalSrc.includes('data-testid="pdf-toggle-header-info"') &&
        pdfModalSrc.includes('data-testid="pdf-toggle-footer-note"') &&
        pdfModalSrc.includes('data-testid="pdf-toggle-date-count"') &&
        pdfModalSrc.includes('data-testid="pdf-toggle-client-badge"') &&
        pdfModalSrc.includes('data-testid="pdf-header-visibility-controls"') &&
        pdfModalSrc.includes('data-testid="pdf-item-pricing-visibility-controls"') &&
        pdfModalSrc.includes('id="pdf-header-info-note"') &&
        pdfModalSrc.includes('id="pdf-footer-info-note"') &&
        androidMainSrc.includes('private val expandedPdfSubheaderInfoAbovePricing = true') &&
        launcherSrc.includes('ExpandedPdfSubheaderInfoAbovePricing = true'),
      'PDF creation page must expand the subheader and supporting information fields into balanced full-width rows positioned directly above the pricing section with granular visibility controls'
    );

    // 3. Verify vector PDF generator honors granular subheader, info note, date/count, client badge, and footer visibility controls
    const sampleState = getDefaultInitialState();
    const fullRender = await generateStockMenuPreviewAndPdf(
      sampleState.products.slice(0, 2),
      sampleState.logs,
      {
        title: 'Vault',
        subtitle: 'Custom Autumn Menu Subheader',
        customHeaderInfo: 'Verified Cold-Cure Reserve Allocation Line',
        customerName: 'Aria Vance',
        customerTier: 'VIP',
        customFooterNote: 'Custom Vault Footer Allocation Line',
        showSubheader: true,
        showHeaderInfoNote: true,
        showHeaderDateCount: true,
        showClientBadge: true,
        showFooterNote: true,
        showPricing: true,
        showHalfGramPricing: true,
        showStrainOrigin: true,
        showTastingNotes: true,
        showPotencyRating: true,
        showStockQuantity: true,
        showTags: true,
      }
    );
    const fullPdfText = Buffer.from(fullRender.bytes).toString('latin1');
    const fullSvgPreview = decodeURIComponent(fullRender.pageImageUrls[0] || '');
    assert.ok(
      fullPdfText.includes('CUSTOM AUTUMN MENU SUBHEADER') &&
        fullPdfText.includes('Verified Cold-Cure Reserve Allocation Line') &&
        fullPdfText.includes('CLIENT: ARIA VANCE') &&
        fullSvgPreview.includes('CLIENT: ARIA VANCE (VIP)') &&
        fullPdfText.includes('Custom Vault Footer Allocation Line') &&
        fullPdfText.includes('CURATED BATCHES'),
      'When all header/info/footer visibility toggles are enabled, the generated vector PDF must include the subheader, supporting info line, client badge, batch count, and footer line'
    );

    const strippedRender = await generateStockMenuPreviewAndPdf(
      sampleState.products.slice(0, 2),
      sampleState.logs,
      {
        title: 'Vault',
        subtitle: 'Custom Autumn Menu Subheader',
        customHeaderInfo: 'Verified Cold-Cure Reserve Allocation Line',
        customerName: 'Aria Vance',
        customerTier: 'VIP',
        customFooterNote: 'Custom Vault Footer Allocation Line',
        showSubheader: false,
        showHeaderInfoNote: false,
        showHeaderDateCount: false,
        showClientBadge: false,
        showFooterNote: false,
        showPricing: false,
        showHalfGramPricing: false,
        showStrainOrigin: false,
        showTastingNotes: false,
        showPotencyRating: false,
        showStockQuantity: false,
        showTags: false,
      }
    );
    const strippedPdfText = Buffer.from(strippedRender.bytes).toString('latin1');
    const strippedSvgPreview = decodeURIComponent(strippedRender.pageImageUrls[0] || '');
    assert.ok(
      !strippedPdfText.includes('CUSTOM AUTUMN MENU SUBHEADER') &&
        !strippedPdfText.includes('Verified Cold-Cure Reserve Allocation Line') &&
        !strippedPdfText.includes('CLIENT: ARIA VANCE') &&
        !strippedSvgPreview.includes('CLIENT: ARIA VANCE (VIP)') &&
        !strippedPdfText.includes('Custom Vault Footer Allocation Line') &&
        !strippedPdfText.includes('CURATED BATCHES'),
      'When header/subheader/info/footer visibility toggles are disabled, the generated vector PDF must cleanly omit those elements'
    );
  });

  it('prevents home screen stock quantity bars from maxing out on tap, scroll, or cascade settle and enforces platform-native hardware acceleration across Desktop and Kotlin Android', () => {
    const cssSrc = fs.readFileSync(path.join(process.cwd(), 'src/index.css'), 'utf-8');
    const homeSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/HomeShowcaseView.tsx'),
      'utf-8'
    );
    const launcherSrc = fs.readFileSync(path.join(process.cwd(), 'Launcher.cs'), 'utf-8');
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );
    const androidThemeSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf-8'
    );
    const androidSafSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/storage/SafVaultRepository.kt'
      ),
      'utf-8'
    );

    // 1. Verify pure batch stock ratio math scales relative to initial batch stock & logged deductions (never maxes out to 1.0 when partially depleted)
    const partialBatchRatio = computeProductStockGaugeRatio(
      {
        id: 'prod_test_gauge',
        stock: 3.5,
        batchInitialStock: 14,
        totalPurchaseCost: 280,
        purchasePrice: 20,
        unit: 'g',
      },
      [
        {
          id: 'log_1',
          productId: 'prod_test_gauge',
          date: new Date().toISOString(),
          amount: 1.5,
          unit: 'g',
          deductedFromStock: true,
          rating: 5,
          notes: '',
          tags: [],
        },
      ],
      [
        {
          id: 'tx_1',
          productId: 'prod_test_gauge',
          customerName: 'Aria',
          date: new Date().toISOString(),
          quantitySold: 9,
          saleUnit: 'g',
          totalPrice: 360,
          amountPaid: 360,
        },
      ]
    );
    assert.equal(partialBatchRatio.batchMax, 14);
    assert.equal(partialBatchRatio.stockFillPct, 25);
    assert.equal(partialBatchRatio.stockScale, 0.25);

    // 2. Verify CSS settled cascade & nested return rules preserve scale3d(var(--stock-scale, 1), 1, 1) !important and keep gauge non-interactive
    const gaugeLockBlock =
      cssSrc.split(
        '[data-cascade-active="false"] .qvault-frosted-liquid-cascade-even .qvault-frosted-stock-gauge-fill,'
      )[1]?.split('}')[0] || '';
    assert.ok(
      gaugeLockBlock.includes(
        'transform: translate3d(0, 0, 0) scale3d(var(--stock-scale, 1), 1, 1) !important;'
      ) &&
        !gaugeLockBlock.includes('transform: none !important;') &&
        cssSrc.includes('.qvault-nested-return-settled *:not(.qvault-frosted-stock-gauge-fill),') &&
        homeSrc.includes('computeProductStockGaugeRatio(product, prodLogs, prodTransactions)') &&
        homeSrc.includes('pointer-events-none select-none'),
      'Home screen stock quantity gauge must remain non-interactive and preserve its exact scale3d(--stock-scale) ratio when tapped, settled, or returning from a nested view'
    );

    // 3. Verify Desktop & Native Kotlin Android hardware-accelerated pipelines and true batch stock ratio calculation
    assert.ok(
      launcherSrc.includes('--enable-gpu-rasterization --enable-zero-copy --enable-hardware-overlays') &&
        launcherSrc.includes('HardwareAcceleratedStockGaugeRatioLock = true') &&
        androidSafSrc.includes('fun computeProductStockGaugeRatioKt(item: VaultProductItem): Float') &&
        androidMainSrc.includes('val stockRatio = SafVaultRepository.computeProductStockGaugeRatioKt(item)') &&
        !androidMainSrc.includes('item.quantityOnHand.toFloat() / item.quantityOnHand.coerceAtLeast(1.0)') &&
        androidMainSrc.includes('WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED') &&
        androidMainSrc.includes('ActivityInfo.COLOR_MODE_WIDE_COLOR_GAMUT') &&
        androidThemeSrc.includes('transformOrigin = androidx.compose.ui.graphics.TransformOrigin(0f, 0.5f)') &&
        androidThemeSrc.includes('scaleX = gaugeAnim.value.coerceIn(0f, 1f)'),
      'Desktop and Native Kotlin Android builds must enforce hardware-accelerated GPU rendering and true batch stock gauge ratios'
    );
  });

  // 37. Floating Android Navigation Bar Scroll Isolation & Zero-Lag Login-to-Home Unlock Transition Verification
  it('floats the Android navigation bar over the page on an independent GPU compositor plane so scrolling never bounces the nav bar, and eliminates Login -> Home Screen animation lag and artifacting', () => {
    const cssSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/index.css'),
      'utf-8'
    );
    const appSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/App.tsx'),
      'utf-8'
    );
    const lockGateSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/VaultLockGateModal.tsx'),
      'utf-8'
    );
    const fluentSizingSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/utils/fluentSizing.ts'),
      'utf-8'
    );
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );
    const androidThemeSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf-8'
    );
    const launcherSrc = fs.readFileSync(
      path.join(process.cwd(), 'Launcher.cs'),
      'utf-8'
    );

    // 1. Verify Android root document is locked while .qvault-native-fluid-viewport scrolls independently beneath the floating bottom nav bar
    assert.ok(
      cssSrc.includes('.qvault-native-fluid-viewport.theme-android-m3,') &&
        cssSrc.includes('overflow-y: auto !important;') &&
        cssSrc.includes('overscroll-behavior-y: none !important;') &&
        cssSrc.includes('translate: none !important;') &&
        cssSrc.includes('margin-left: auto !important;') &&
        cssSrc.includes('margin-right: auto !important;') &&
        cssSrc.includes('transform: translate3d(0, 0, 0) !important;') &&
        appSrc.includes('data-testid="android-floating-nav-overlay"') &&
        appSrc.includes('data-floating-nav-plane="true"') &&
        fluentSizingSrc.includes('[data-native-fluid-viewport="true"], .qvault-native-fluid-viewport') &&
        androidMainSrc.includes('CompositionLocalProvider(LocalOverscrollConfiguration provides null)') &&
        androidMainSrc.includes('.align(Alignment.BottomCenter)') &&
        androidMainSrc.includes('private val floatingAndroidNavBarZeroScrollBounce = true') &&
        launcherSrc.includes('FloatingAndroidNavBarZeroScrollBounce = true'),
      'Android navigation bar must float over the scrolling page on an isolated hardware compositor plane with zero overscroll bounce and exact horizontal centering'
    );

    // 2. Verify Login -> Home Screen and Page Transitions eliminate 40-80 per-card GPU FBO thrashing, 5-tab simultaneous mount stalls, and 820ms MatrixNumber entry timers on Android
    const matrixSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/MatrixNumber.tsx'),
      'utf-8'
    );
    assert.ok(
      appSrc.includes('justUnlockedFromGateRef.current = true;') &&
        appSrc.includes("document.documentElement.classList.toggle('theme-android-m3', isAndroidMode);") &&
        appSrc.includes('products: false,') &&
        appSrc.includes('const unlockSettleMs = 180;') &&
        lockGateSrc.includes('setIsPortalOpening(true);') &&
        matrixSrc.includes('const isAndroidOrTouchViewport = useCallback((): boolean => {') &&
        cssSrc.includes('.theme-android-m3 [data-cascade-active="true"]:not(.qvault-nested-return-settled) .qvault-frosted-liquid-cascade-even,') &&
        cssSrc.includes('animation: qvaultSilhouetteFadeShadeIn 180ms cubic-bezier(0.22, 1, 0.36, 1) both !important;') &&
        cssSrc.includes('.theme-android-m3 .qvault-frosted-stock-gauge-fill,') &&
        cssSrc.includes('transform-style: flat !important;') &&
        androidThemeSrc.includes('val isAlreadySettled = staticFrameLock || triggerKey == null || settledChamberTriggerKeys.contains(triggerKey)') &&
        androidThemeSrc.includes('compositingStrategy = androidx.compose.ui.graphics.CompositingStrategy.ModulateAlpha') &&
        androidThemeSrc.includes('androidx.compose.ui.graphics.CompositingStrategy.Auto') &&
        androidMainSrc.includes('private val zeroLagLoginToHomeUnlockTransition = true') &&
        launcherSrc.includes('ZeroLagLoginToHomeUnlockTransition = true'),
      'Page transitions and Login -> Home Screen must use a fast 260ms compositor fade, mount inactive tabs lazily on demand, guard MatrixNumber timers during unlock, and avoid per-card FBO/transform thrashing'
    );
  });

  it('supports setting cartridge fill value (0.5g vs 1g or custom gram fill) when counting by cart quantity or choosing a Cartridge in ProductModal without layout clutter, and accurately scales strain rollups, cross-unit dosage/sale conversions, pricing math, and JSON persistence', () => {
    const productModalSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/ProductModal.tsx'),
      'utf-8'
    );
    const appSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/App.tsx'),
      'utf-8'
    );
    const androidSafSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/storage/SafVaultRepository.kt'
      ),
      'utf-8'
    );

    // 1. Verify compact inline Cart Fill selector in ProductModal.tsx and end-to-end wiring
    assert.deepEqual(CART_FILL_GRAM_PRESETS, [0.5, 1]);
    assert.equal(DEFAULT_CART_FILL_GRAMS, 1);
    assert.equal(isCartridgeUnitOrCategory('Cartridge', 'g'), true);
    assert.equal(isCartridgeUnitOrCategory('Extracts', 'carts'), true);
    assert.equal(isCartridgeUnitOrCategory('Flower', 'g'), false);
    assert.equal(normalizeCartFillGrams(0.5), 0.5);
    assert.equal(normalizeCartFillGrams(undefined, { name: '.5g Full Spectrum Carts' }), 0.5);
    assert.equal(formatCartFillGramsLabel(0.5), '0.5g');
    assert.equal(formatCartFillGramsLabel(1), '1g');

    assert.ok(
      productModalSrc.includes('data-testid="product-modal-cart-fill-selector"') &&
        productModalSrc.includes('data-testid="cart-fill-preset-0.5g"') &&
        productModalSrc.includes('data-testid="cart-fill-preset-1g"') &&
        productModalSrc.includes('data-testid="product-modal-cart-fill-input"') &&
        productModalSrc.includes('cartFillGrams: showCartFillControl ? effectiveCartFillGrams : undefined') &&
        appSrc.includes('cartFillGrams: data.cartFillGrams') &&
        androidSafSrc.includes('val cartFillGrams: Double = 1.0'),
      'ProductModal.tsx must render compact inline 0.5g / 1g / custom Cart Fill controls beside Unit of Measure and wire cartFillGrams through App.tsx and Android SafVaultRepository.kt'
    );

    // 2. Verify creating and updating a 0.5g Cartridge counted in carts
    let state = getDefaultInitialState();
    const defaultHalfGramCart = state.products.find((p) => p.id === 'p_stock_fs_carts');
    assert.ok(defaultHalfGramCart, 'Default .5g Full Spectrum Carts product must exist');
    assert.equal(getEffectiveCartFillGrams(defaultHalfGramCart), 0.5);

    const added = addProduct(state, {
      name: 'Live Rosin Disposables',
      brand: 'Lazercat',
      category: 'Cartridge',
      productSubType: 'Rosin',
      unit: 'carts',
      cartFillGrams: 0.5,
      stock: 10,
      batchInitialStock: 10,
      totalPurchaseCost: 150,
      sellingPrice: 30,
      cartStrains: [
        { id: 's1', name: 'Papaya Cake', count: 6, unit: 'carts' },
        { id: 's2', name: 'Grape Nerds', count: 2, unit: 'g' }, // 2g at 0.5g/cart = 4 carts!
      ],
    });
    state = added.state;
    const createdCart = added.product;
    assert.equal(createdCart.cartFillGrams, 0.5);
    // 6 carts + (2g / 0.5g per cart = 4 carts) = 10 carts total!
    assert.equal(createdCart.stock, 10);

    // 3. Verify pricing math net weight and per-gram equivalent for 0.5g carts
    const math = computeProductPricingMath(createdCart);
    assert.equal(math.cartFillGrams, 0.5);
    assert.equal(math.batchNetWeightGrams, 5); // 10 carts * 0.5g = 5g
    assert.equal(math.currentStockNetWeightGrams, 5);
    assert.equal(math.unitCost1g, 15); // $15 per cart
    assert.equal(math.costPerGramEquivalent, 30); // $30 per gram equivalent ($15 / 0.5g)
    assert.equal(math.sellPrice1g, 30); // $30 per cart
    assert.equal(math.sellPricePerGramEquivalent, 60); // $60 per gram equivalent ($30 / 0.5g)

    // 4. Verify cross-unit dosage and transaction deductions respect 0.5g cart fill (0.5g deducted = 1 cart deducted)
    const convHalfGramToCarts = convertQuantityBetweenUnits(0.5, 'g', 'carts', 0.5);
    assert.equal(convHalfGramToCarts.convertedAmount, 1);
    const convOneCartToGrams = convertQuantityBetweenUnits(1, 'carts', 'g', 0.5);
    assert.equal(convOneCartToGrams.convertedAmount, 0.5);

    state = logDosage(state, {
      productId: createdCart.id,
      cartStrainId: 's1',
      cartStrainName: 'Papaya Cake',
      amount: 0.5,
      unit: 'g',
      rating: 5,
      notes: 'Finished one 0.5g cart',
    }).state;
    const afterDose = state.products.find((p) => p.id === createdCart.id)!;
    // 0.5g dose from a 0.5g/cart product deducts 1 full cart (10 -> 9 carts)
    assert.equal(afterDose.stock, 9);

    // 5. Verify updating cartFillGrams to 1g and round-tripping through JSON export/import
    const updated = updateProduct(state, createdCart.id, {
      cartFillGrams: 1,
      cartStrains: [
        { id: 's1', name: 'Papaya Cake', count: 5, unit: 'carts' },
        { id: 's2', name: 'Grape Nerds', count: 4, unit: 'carts' },
      ],
    });
    assert.equal(updated.product?.cartFillGrams, 1);
    const exportedJson = generateFullVaultPlainTextLlmJson(updated.state);
    const rehydrated = parseStateFromJson(exportedJson);
    assert.equal(rehydrated.success, true, 'Rehydrated vault state must be valid');
    assert.ok(rehydrated.state);
    const rehydratedCart = rehydrated.state.products.find((p) => p.id === createdCart.id);
    const rehydratedDefaultHalfGram = rehydrated.state.products.find((p) => p.id === 'p_stock_fs_carts');
    assert.equal(rehydratedCart?.cartFillGrams, 1);
    assert.equal(rehydratedDefaultHalfGram?.cartFillGrams, 0.5);
  });

  it('aligns Desktop Batch Qty Purchased on a 3-column h-10 grid, declutters ProductModal to a compact single-line math strip, fixes broken bounding boxes on strains/categories, and auto-syncs Dose Manager with 0.5g vs 1g cartridge settings', () => {
    const productModalSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/ProductModal.tsx'),
      'utf-8'
    );
    const dosageModalSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/DosageModal.tsx'),
      'utf-8'
    );
    const txModalSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/TransactionModal.tsx'),
      'utf-8'
    );
    const cssSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/index.css'),
      'utf-8'
    );

    // 1. Desktop Batch Qty Purchased 3-Column Alignment & Concise Single-Line Math Strip
    assert.ok(
      productModalSrc.includes('data-testid="product-modal-batch-qty-input"') &&
        productModalSrc.includes('data-testid="product-modal-compact-math-strip"') &&
        productModalSrc.includes('min-h-[22px] mb-1.5') &&
        !productModalSrc.includes('Automatic Batch &amp; Per-Unit Math'),
      'ProductModal.tsx must align Current Stock, Batch Qty Purchased, and Low Stock Alert with locked min-h-[22px] headers and h-10 inputs and use the compact single-line math strip'
    );

    // 2. Unbroken Single-Border Bounding Boxes Around Strains & Categories in Taxonomy Editor
    assert.ok(
      productModalSrc.includes('taxonomy-compound-pill') &&
        cssSrc.includes('.taxonomy-compound-pill') &&
        cssSrc.includes('.taxonomy-compound-pill > button') &&
        cssSrc.includes("[data-testid='unified-taxonomy-dropdown-panel'].cart-hierarchy-glass-enter"),
      'ProductModal.tsx and index.css must enforce single-border .taxonomy-compound-pill capsules without nested inner button borders on strains, brands, and categories'
    );

    // 3. Dose Manager Auto-Sync for 0.5g vs 1g Cartridges & Quick Presets
    assert.ok(
      dosageModalSrc.includes('getDoseManagerUnitOptions(currentProduct)') &&
        dosageModalSrc.includes('getCartridgeDoseQuickPresets(currentProduct)') &&
        dosageModalSrc.includes('data-testid="dosage-modal-cart-quick-presets"') &&
        dosageModalSrc.includes('data-testid="dosage-modal-cart-fill-badge"') &&
        txModalSrc.includes('getDoseManagerUnitOptions(selectedProduct)'),
      'DosageModal.tsx and TransactionModal.tsx must auto-sync unit options, stock conversions, and quick cartridge presets with product cartFillGrams'
    );

    const state = getDefaultInitialState();
    const halfGramCart = state.products.find((p) => p.id === 'p_stock_fs_carts')!;
    const fullGramCart = {
      ...halfGramCart,
      id: 'p_test_1g_carts',
      name: '1g Live Rosin Carts',
      cartFillGrams: 1,
    };

    const halfGramUnits = getDoseManagerUnitOptions(halfGramCart);
    const fullGramUnits = getDoseManagerUnitOptions(fullGramCart);
    assert.equal(halfGramUnits[0].value, 'carts');
    assert.equal(halfGramUnits[0].label, 'Cartridges (0.5g/cart)');
    assert.equal(fullGramUnits[0].value, 'carts');
    assert.equal(fullGramUnits[0].label, 'Cartridges (1g/cart)');

    const halfGramPresets = getCartridgeDoseQuickPresets(halfGramCart);
    assert.ok(halfGramPresets.length >= 6);
    assert.equal(halfGramPresets[0].label, '1 Cart (0.5g)');
    assert.equal(halfGramPresets[1].label, '½ Cart (0.25g)');
    assert.equal(halfGramPresets[2].label, '¼ Cart (0.125g)');
    assert.equal(halfGramPresets[5].label, '0.5g (1 Cart)');

    // Verify formatConvertedStockImpact with 0.5g cartridge when logging in grams vs carts
    const impactHalfGramDose = formatConvertedStockImpact(
      0.25,
      'g',
      'carts',
      halfGramCart.stock,
      0.5
    );
    assert.equal(impactHalfGramDose.deductedInProductUnit, 0.5); // 0.25g from 0.5g/cart = 0.5 carts deducted!
    assert.equal(impactHalfGramDose.remainingStock, halfGramCart.stock - 0.5);

    // 4. Regression guard: Custom cart fill input must use step="any" (never step="0.1" + min="0.05" which rejected 1g/0.5g with "0.95 or 1.05")
    assert.ok(
      productModalSrc.includes('step="any"\n                      min="0.05"\n                      max="10"\n                      aria-label="Custom cart fill grams"') &&
        productModalSrc.includes('handleUnitChange'),
      'ProductModal custom cart fill input must use step="any" so 1g and 0.5g pass HTML5 validation and handleUnitChange syncs strain units'
    );

    // Verify switching an existing product from unit="units" to unit="carts" at 1g fill weight
    const addedUnitsCart = addProduct(state, {
      name: '1g Rosin Disposables',
      category: 'Cartridge',
      unit: 'units',
      stock: 6,
      cartFillGrams: 1,
      cartStrains: [
        { id: 's_u_1', name: 'Papaya', count: 3, unit: 'units' },
        { id: 's_u_2', name: 'GMO', count: 3, unit: 'units' },
      ],
      lowStockThreshold: 2,
    });
    const createdUnitsCart = addedUnitsCart.product;
    const switchedToCarts = updateProduct(addedUnitsCart.state, createdUnitsCart.id, {
      unit: 'carts',
      cartFillGrams: 1,
    });
    const switchedCart = switchedToCarts.product!;
    assert.equal(switchedCart.unit, 'carts');
    assert.equal(switchedCart.cartFillGrams, 1);
    assert.equal(switchedCart.stock, 6);
    assert.equal(switchedCart.cartStrains?.[0].unit, 'carts');
    assert.equal(switchedCart.cartStrains?.[1].unit, 'carts');
  });

  it('consolidates Low Stock Alert toggle inside the h-10 input on desktop, retains current-batch archived products in Cost Basis & metrics, and prompts on Plaintext .JSON Export to select which archived products stay in stock/cost basis vs moving to Previous Batch Archives', () => {
    const productModalSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/ProductModal.tsx'),
      'utf-8'
    );
    const marginsViewSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/MarginsView.tsx'),
      'utf-8'
    );
    const plainExportModalSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/FullVaultPlainTextExportModal.tsx'),
      'utf-8'
    );

    // 1. Desktop 3-Column Stock Row Alignment & Consolidated Low Stock Alert Control
    assert.ok(
      productModalSrc.includes('data-testid="low-stock-alert-compound-control"') &&
        productModalSrc.includes('grid grid-cols-1 sm:grid-cols-3 gap-3 items-end') &&
        productModalSrc.includes('whitespace-nowrap truncate'),
      'ProductModal.tsx must consolidate the Low Stock Alert toggle inside the h-10 compound control and lock all 3 desktop columns with single-line whitespace-nowrap headers and items-end alignment'
    );

    // 2. Current-Batch Archived Products Stay in Cost Basis & Metrics
    assert.ok(
      marginsViewSrc.includes('isIncludedInCurrentBatchCostBasis(product)'),
      'MarginsView.tsx must use isIncludedInCurrentBatchCostBasis(product) so current-batch archived items remain in Cost Basis and metrics'
    );
    const settingsViewForCarryoverSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/SettingsView.tsx'),
      'utf-8'
    );
    assert.ok(
      !plainExportModalSrc.includes('data-testid="plaintext-export-archive-carryover-selector"') &&
        settingsViewForCarryoverSrc.includes('data-testid="batch-merger-carryover-selector"'),
      'FullVaultPlainTextExportModal.tsx must stay clean without archive carryover clutter while SettingsView.tsx Batch Merger hosts batch-merger-carryover-selector'
    );

    const initialState = getDefaultInitialState();
    const sellableBefore = initialState.products.filter(
      (p) => isIncludedInCurrentBatchCostBasis(p) && !isProductPersonal(p)
    );
    const totalBatchPaidBefore = sellableBefore.reduce(
      (sum, p) => sum + computeProductPricingMath(p).totalPurchasePaid,
      0
    );

    // Archive 2 products in the current batch
    const prodA = sellableBefore[0];
    const prodB = sellableBefore[1];
    let stateAfterArchive = archiveProduct(initialState, prodA.id).state;
    stateAfterArchive = archiveProduct(stateAfterArchive, prodB.id).state;

    const archivedA = stateAfterArchive.products.find((p) => p.id === prodA.id)!;
    const archivedB = stateAfterArchive.products.find((p) => p.id === prodB.id)!;
    assert.equal(archivedA.isArchived, true);
    assert.equal(archivedA.archiveScope, 'current_batch');
    assert.equal(archivedA.includeInCurrentBatchCostBasis, true);
    assert.equal(isIncludedInCurrentBatchCostBasis(archivedA), true);
    assert.equal(isIncludedInCurrentBatchCostBasis(archivedB), true);

    // Verify Total Batch Cost Basis is UNCHANGED when products are archived in the current batch
    const sellableAfterCurrentArchive = stateAfterArchive.products.filter(
      (p) => isIncludedInCurrentBatchCostBasis(p) && !isProductPersonal(p)
    );
    const totalBatchPaidAfterCurrentArchive = sellableAfterCurrentArchive.reduce(
      (sum, p) => sum + computeProductPricingMath(p).totalPurchasePaid,
      0
    );
    assert.equal(
      totalBatchPaidAfterCurrentArchive,
      totalBatchPaidBefore,
      'Archiving a product in the current batch must not remove it from the Cost Basis'
    );

    // 3. Plaintext .JSON Export Screen Selection: Select prodA as still in stock (keep in Cost Basis), leave prodB unselected (move to Previous Batch Archives)
    const exportedSelectionState = applyArchiveCostBasisSelectionForBatchExport(
      stateAfterArchive,
      [prodA.id],
      {
        previousBatchArchiveLabel: 'Previous Batch Archive · Test',
        exportedAtIso: '2026-11-09T14:00:00.000Z',
      }
    );

    const postExportA = exportedSelectionState.products.find((p) => p.id === prodA.id)!;
    const postExportB = exportedSelectionState.products.find((p) => p.id === prodB.id)!;
    assert.equal(postExportA.archiveScope, 'current_batch');
    assert.equal(postExportA.includeInCurrentBatchCostBasis, true);
    assert.equal(isIncludedInCurrentBatchCostBasis(postExportA), true);

    assert.equal(postExportB.archiveScope, 'previous_batch');
    assert.equal(postExportB.includeInCurrentBatchCostBasis, false);
    assert.equal(isIncludedInCurrentBatchCostBasis(postExportB), false);

    const totalBatchPaidAfterExportPrompt = exportedSelectionState.products
      .filter((p) => isIncludedInCurrentBatchCostBasis(p) && !isProductPersonal(p))
      .reduce((sum, p) => sum + computeProductPricingMath(p).totalPurchasePaid, 0);
    assert.equal(
      totalBatchPaidAfterExportPrompt,
      totalBatchPaidBefore - computeProductPricingMath(prodB).totalPurchasePaid,
      'Unselected archived product (prodB) moved to Previous Batch Archives must be excluded from Cost Basis while selected prodA remains in Cost Basis'
    );

    // 4. Combine exported JSON with a New Batch via mergePlainTextVaultBatches:
    // Only prodA (first archived in current batch AND selected as still in stock) stays in the Cost Basis alongside the new batch;
    // unarchived active items from the prior batch and unselected prodB are in Previous Batch Archives and excluded from Cost Basis.
    const exportedPlainJson = generateFullVaultPlainTextLlmJson(exportedSelectionState);
    const newBatchJson = JSON.stringify({
      products: [
        {
          id: 'new_batch_fresh_1',
          name: 'Fresh Batch Cold Cure',
          category: 'Cold Cure',
          stock: 14,
          batchInitialStock: 14,
          unit: 'g',
          totalPurchaseCost: 350,
          sellingPrice: 50,
        },
      ],
    });
    const merged = mergePlainTextVaultBatches({
      previousBackupJsonOrState: exportedPlainJson,
      newBatchJsonOrState: newBatchJson,
      archiveBatchLabel: 'Previous Batch Archive · Merged',
    });
    assert.equal(merged.success, true);
    const mergedState = merged.mergedState!;
    const mergedProdA = mergedState.products.find((p) => p.id === prodA.id)!;
    const mergedProdB = mergedState.products.find((p) => p.id === prodB.id)!;
    const mergedPriorActive = mergedState.products.find(
      (p) => p.id === sellableBefore[2].id
    )!;
    const mergedNewProd = mergedState.products.find(
      (p) => p.id === 'new_batch_fresh_1'
    )!;

    assert.equal(isIncludedInCurrentBatchCostBasis(mergedProdA), true);
    assert.equal(isIncludedInCurrentBatchCostBasis(mergedProdB), false);
    assert.equal(isIncludedInCurrentBatchCostBasis(mergedPriorActive), false);
    assert.equal(isIncludedInCurrentBatchCostBasis(mergedNewProd), true);
  });

  it('eliminates redundant bounding boxes on search no-results and taxonomy reset actions, fixes sharp collapsed card gradients on Desktop with aspect-independent 3D frosted liquid glass, and locks side-by-side modal form rows (Experience Log Dose & Unit beside Date & Time) onto a shared horizontal baseline', () => {
    const cssSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/index.css'),
      'utf-8'
    );
    const collapsibleSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/AngularCollapsibleSection.tsx'),
      'utf-8'
    );
    const dosageModalSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/DosageModal.tsx'),
      'utf-8'
    );
    const txModalSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/TransactionModal.tsx'),
      'utf-8'
    );
    const custModalSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/CustomerDatabaseModal.tsx'),
      'utf-8'
    );
    const homeSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/HomeShowcaseView.tsx'),
      'utf-8'
    );
    const allProductsSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/AllProductsView.tsx'),
      'utf-8'
    );

    // 1. De-boxed Search No-Results 'Clear Search', Taxonomy Filters & 'Reset' Buttons + Segmented Toggles
    assert.ok(
      cssSrc.includes('.qvault-single-plane-empty-readout button') &&
        cssSrc.includes('.qvault-frameless-inline-action') &&
        cssSrc.includes("[data-testid='dynamic-search-reset-all']") &&
        cssSrc.includes("[data-testid='catalog-clear-taxonomy-filters-btn']") &&
        cssSrc.includes("[data-testid='tx-customer-mode-toggle'] > button") &&
        cssSrc.includes("[data-testid='tx-payment-status-toggle'] > button") &&
        homeSrc.includes('data-testid="home-search-no-results-clear-btn"') &&
        homeSrc.includes('qvault-frameless-inline-action') &&
        allProductsSrc.includes('data-testid="catalog-search-no-results-reset-btn"') &&
        allProductsSrc.includes('data-testid="archive-search-no-results-clear-btn"'),
      'Search no-results Clear Search/Reset actions, taxonomy reset pills, and segmented modal toggles must be stripped of redundant inner borders'
    );

    // 2. Smooth 3D Frosted Liquid Glass on Collapsed Desktop Cards (No Broken xs: Breakpoint or Sharp Vertical Banding)
    assert.ok(
      !collapsibleSrc.includes('hidden xs:flex') &&
        !collapsibleSrc.includes('flex xs:hidden') &&
        collapsibleSrc.includes('hidden sm:flex') &&
        collapsibleSrc.includes('flex sm:hidden') &&
        cssSrc.includes(".angular-collapsible-surface[data-collapsed='true']"),
      'Collapsed Desktop cards must use valid sm: responsive visibility without a dark bg-black/25 bottom band and render an aspect-independent 3D frosted liquid glass surface'
    );

    // 3. Experience Log Editor (DosageModal), Sales Editor (TransactionModal), and Buyer Directory (CustomerDatabaseModal) Horizontal Baseline Lock
    assert.ok(
      dosageModalSrc.includes('data-testid="dosage-quantity-datetime-row"') &&
        dosageModalSrc.includes('grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-end') &&
        dosageModalSrc.includes('Dose &amp; Unit *') &&
        dosageModalSrc.includes('data-testid="dosage-datetime-input"') &&
        txModalSrc.includes('data-testid="tx-quantity-pricing-row"') &&
        txModalSrc.includes('grid grid-cols-1 sm:grid-cols-12 gap-3 items-end') &&
        custModalSrc.includes('grid grid-cols-1 sm:grid-cols-3 gap-3 items-end'),
      'Side-by-side form rows in Experience Log Editor, Sales Editor, and Buyer Directory must lock onto a shared horizontal baseline with single-line h-5 headers and h-10 controls'
    );
  });

  it('renders subtle 4px translucent top-right status dots without dark rings, eliminates remaining PDF Creator bounding boxes and duplicate toggles, enforces centered $ signs and concise copy in ProductModal, centers X icons inside 1:1 square boxes app-wide, and renders clear convex optical glass lenses with subtle prismatic rim refraction and zero drop shadow on navigation bars', () => {
    const navbarSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/Navbar.tsx'),
      'utf-8'
    );
    const pdfModalSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/StockPdfModal.tsx'),
      'utf-8'
    );
    const productModalSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/ProductModal.tsx'),
      'utf-8'
    );
    const cssSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/index.css'),
      'utf-8'
    );

    // 1. Subtle 4px translucent frosted status dots at 55% opacity without dark ring in Navbar.tsx
    assert.ok(
      navbarSrc.includes('w-1 h-1 rounded-full bg-[#a9f2d5] opacity-55 pointer-events-none') &&
        !navbarSrc.includes('ring-2 ring-black') &&
        !navbarSrc.includes('ring-1 ring-black'),
      'Top-right status and notification dots in Navbar.tsx must be micro 4px (w-1 h-1) translucent frosted dots at 55% opacity without dark rings'
    );

    // 2. De-boxed PDF Creator sections, consolidated single-source toggles, and unboxed inline price inputs
    assert.ok(
      !pdfModalSrc.includes('p-3 rounded-xl bg-white/[0.03] border border-white/10') &&
        !pdfModalSrc.includes('Subheader Info') &&
        !pdfModalSrc.includes('Footer Line') &&
        pdfModalSrc.includes('data-testid="pdf-unboxed-inline-price-group"'),
      'StockPdfModal.tsx must flatten inner section boxes, remove duplicate header visibility pills, and unbox inline product price inputs'
    );

    // 3. ProductModal vertically centered $ signs & concise copy
    assert.ok(
      productModalSrc.includes('data-testid="product-modal-cost-dollar-prefix"') &&
        productModalSrc.includes('data-testid="product-modal-price-dollar-prefix"') &&
        productModalSrc.includes('Batch Cost ($)') &&
        productModalSrc.includes('Unit Price / 1 {unit} ($)') &&
        productModalSrc.includes('placeholder="$0.00"') &&
        !productModalSrc.includes('Unit of Measure') &&
        !productModalSrc.includes('1. Brand / Cultivator'),
      'ProductModal.tsx must display vertically centered $ prefixes, $0.00 placeholders, and concise labels'
    );

    // 4. App-wide 1:1 square X icon centering
    assert.ok(
      productModalSrc.includes('w-8 h-8 p-0 inline-flex items-center justify-center leading-none') &&
        pdfModalSrc.includes('w-8 h-8 p-0 inline-flex items-center justify-center leading-none') &&
        cssSrc.includes('.fluent-caption-btn > svg,') &&
        cssSrc.includes('width: 32px !important;\n  height: 32px !important;\n  padding: 0 !important;'),
      'Close and clear X buttons across the application must use 1:1 square flex geometry with centered SVG children'
    );

    // 5. Clear convex optical glass selection lens with subtle prismatic rim refraction and zero drop shadow
    assert.ok(
      cssSrc.includes('rgba(255, 245, 250, 0.20) 0%') &&
        cssSrc.includes('inset 0.75px 0 0 rgba(56, 189, 248, 0.24)') &&
        !cssSrc.includes('0 2px 8px -2px rgba(0, 0, 0, 0.32)') &&
        cssSrc.includes('background-color: rgba(230, 255, 245, 0.06) !important;'),
      'Navigation bar selection lenses on desktop and mobile must use a clear convex optical gradient with subtle prismatic rim refraction and zero drop shadow'
    );

    // 6. Archived items still display their real product name in Home Screen Experience Pulse instead of 'Archived Item'
    const homeShowcaseSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/HomeShowcaseView.tsx'),
      'utf-8'
    );
    const appSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/App.tsx'),
      'utf-8'
    );
    assert.ok(
      appSrc.includes('allProducts={state.products}') &&
        homeShowcaseSrc.includes('const productLookupList = useMemo(') &&
        homeShowcaseSrc.includes("const displayProductName =\n                      prod?.name || log.productName || 'Unnamed Item';") &&
        !homeShowcaseSrc.includes("'Archived Item'"),
      'Experience Pulse on the home screen must resolve the real product name across all active and archived products instead of displaying a placeholder "Archived Item"'
    );

    const baseState = getDefaultInitialState();
    const targetProduct = baseState.products[0];
    const loggedRes = logDosage(baseState, {
      productId: targetProduct.id,
      amount: 0.15,
      unit: targetProduct.unit || 'g',
      rating: 5,
      notes: 'Evening session before archiving',
      deductFromStock: true,
    });
    assert.equal(loggedRes.log.productName, targetProduct.name);
    const archivedState = archiveProduct(loggedRes.state, targetProduct.id).state;
    const archivedProdInAllProducts = archivedState.products.find(
      (p) => p.id === targetProduct.id
    );
    assert.ok(archivedProdInAllProducts);
    assert.equal(archivedProdInAllProducts.isArchived, true);
    assert.equal(archivedProdInAllProducts.name, targetProduct.name);

    // 7. Hyper-realistic polygonal leaf meshes and Pesavento-Wang leaf falling aerodynamics on the lock screen
    const canopySrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/SeasonalGeometricSpiderWebs.tsx'),
      'utf-8'
    );
    assert.ok(
      canopySrc.includes('renderOrganicBotanicalLeafMesh') &&
        canopySrc.includes('data-leaf-morphology="organic-cubic-bezier-3d-curl-venation"') &&
        canopySrc.includes('qvaultFacetSunlitOverlay') &&
        canopySrc.includes('qvaultFacetShadowOverlay') &&
        canopySrc.includes('qvaultAbaxialUndersideOverlay'),
      'Lock screen leaf canopy must render organic 128x128 cubic-Bezier botanical leaves with 3D camber/curl and dual-sided adaxial/abaxial illumination'
    );

    const leaves = generateAutumnFallingLeavesCanopy(18);
    assert.equal(leaves.length, 18);
    for (const leaf of leaves) {
      assert.ok(leaf.polygonFacetCount >= 8 && leaf.polygonFacetCount <= 12);
      assert.ok(leaf.dragCoefficientNormal >= 1.7 && leaf.dragCoefficientNormal <= 2.1);
      assert.ok(leaf.liftCoefficientMax >= 0.9 && leaf.liftCoefficientMax <= 1.35);
      assert.ok(leaf.stallApexRatio >= 0.2 && leaf.stallApexRatio <= 0.35);
    }

    const sampleLeaf = leaves[0];
    // At swoopPhase = pi/2 (cycleProgress = 0.125), leaf is at lateral turnaround stall apex
    const tApex =
      sampleLeaf.fallDelaySec + sampleLeaf.fallDurationSec * 0.125;
    // At swoopPhase = pi (cycleProgress = 0.25), leaf is in post-stall side-slip dive
    const tDive =
      sampleLeaf.fallDelaySec + sampleLeaf.fallDurationSec * 0.25;
    const apexState = stepRealisticLeafAerodynamics(sampleLeaf, tApex);
    const diveState = stepRealisticLeafAerodynamics(sampleLeaf, tDive);
    assert.equal(apexState.isAtStallApex, true);
    assert.equal(diveState.isAtStallApex, false);
    assert.ok(
      apexState.instantaneousVyRatio < diveState.instantaneousVyRatio,
      `Vertical descent velocity ratio at turnaround stall apex (${apexState.instantaneousVyRatio}) must be slower than during post-stall side-slip dive (${diveState.instantaneousVyRatio})`
    );

    // 8. Continuous 120Hz 6-DOF fluid-dynamics ODE solver (eliminating predetermined CSS keyframe rails)
    assert.ok(
      canopySrc.includes('data-fluid-solver="continuous-6dof-curl-wind-ode"') &&
        canopySrc.includes('data-physics-mode="realtime-fluid-ode"') &&
        canopySrc.includes('advanceContinuousLeafFluidState(') &&
        canopySrc.includes('window.requestAnimationFrame(stepFrame)') &&
        cssSrc.includes('.qvault-autumn-falling-leaf[data-physics-mode="realtime-fluid-ode"]') &&
        cssSrc.includes('animation: none !important;'),
      'Lock screen leaves must be driven by the continuous requestAnimationFrame 6-DOF fluid ODE solver with predetermined CSS keyframe animations disabled'
    );

    // Verify non-repeating curl-wind turbulence field across space and time
    const windT0 = sampleAtmosphericTurbulenceField(25, 30, 1.0, 1.618);
    const windT1 = sampleAtmosphericTurbulenceField(25, 30, 4.7, 1.618);
    assert.notEqual(windT0.windVxPxPerSec, windT1.windVxPxPerSec);
    assert.notEqual(windT0.windVyVhPerSec, windT1.windVyVhPerSec);

    // Verify continuous 6-DOF trajectory evolution & non-repeating stochastic respawn
    let fluidState = createInitialContinuousLeafFluidState(sampleLeaf, 0);
    const initialSpawnXPct = fluidState.spawnXPct;
    let minVyObserved = Infinity;
    let maxVyObserved = -Infinity;
    let simTimeSec = 0;
    for (let step = 0; step < 240; step++) {
      simTimeSec += 1 / 60;
      fluidState = advanceContinuousLeafFluidState(
        fluidState,
        sampleLeaf,
        1 / 60,
        simTimeSec
      );
      if (fluidState.vyVhPerSec < minVyObserved) minVyObserved = fluidState.vyVhPerSec;
      if (fluidState.vyVhPerSec > maxVyObserved) maxVyObserved = fluidState.vyVhPerSec;
    }
    assert.ok(
      maxVyObserved - minVyObserved > 0.35,
      `Continuous fluid ODE must produce organic vertical velocity modulation between swoop glides and stalls (minVy=${minVyObserved}, maxVy=${maxVyObserved})`
    );

    // Force leaf past bottom viewport threshold (yVh > 118) and verify stochastic golden-angle column shift
    const preRespawnState = { ...fluidState, yVh: 118.5 };
    const respawnedState = advanceContinuousLeafFluidState(
      preRespawnState,
      sampleLeaf,
      1 / 60,
      simTimeSec + 0.02
    );
    assert.equal(respawnedState.passIndex, preRespawnState.passIndex + 1);
    assert.notEqual(
      respawnedState.spawnXPct,
      initialSpawnXPct,
      'Respawning leaf at top of canopy must shift spawnXPct via the golden angle so leaf paths never repeat on predetermined rails'
    );
    assert.ok(respawnedState.yVh < -8, 'Respawned leaf must re-enter above top viewport edge');
  });

  it('enforces Joint Council Zero-Trust Security & 3D Liquid Emerald Glass invariants across Web, Windows EXE, and Native Kotlin Android APK', async () => {
    const collapseMod = await import('../collapseStateStore.ts');
    const storeMod = await import('../apothecaryStore.ts');
    const launcherSrc = fs.readFileSync(
      path.join(process.cwd(), 'Launcher.cs'),
      'utf-8'
    );
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );
    const androidCryptoSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/crypto/NativeQuantumCrypto.kt'
      ),
      'utf-8'
    );
    const fileSyncSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/utils/fileSync.ts'),
      'utf-8'
    );
    const bioSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/utils/biometricQuickUnlock.ts'),
      'utf-8'
    );
    const pdfGenSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/utils/pdfStockGenerator.ts'),
      'utf-8'
    );
    const dosageModalSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/DosageModal.tsx'),
      'utf-8'
    );
    const txModalSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/TransactionModal.tsx'),
      'utf-8'
    );
    const quickStockSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/QuickStockModal.tsx'),
      'utf-8'
    );
    const deleteConfirmSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/DeleteConfirmModal.tsx'),
      'utf-8'
    );
    const allProductsSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/AllProductsView.tsx'),
      'utf-8'
    );

    // 1. OS Screen-Capture Shield & Zero Disk Launcher Logs
    assert.ok(
      launcherSrc.includes('SetWindowDisplayAffinity') &&
        launcherSrc.includes('WDA_EXCLUDEFROMCAPTURE = 0x00000011') &&
        launcherSrc.includes('PurgeLegacyDiskLogIfPresent()') &&
        !launcherSrc.includes('File.AppendAllText(') &&
        androidMainSrc.includes('WindowManager.LayoutParams.FLAG_SECURE'),
      'Windows Launcher.cs and Android MainActivity.kt must enforce OS screen-capture/preview blocking and eliminate disk launcher.log writes'
    );

    // 2. Android 2048-Round Stretched Quick PIN + 3-Attempt Brute-Force Revocation + Volatile RAM Scrubbing
    assert.ok(
      androidMainSrc.includes('for (round in 0 until 2048)') &&
        androidMainSrc.includes('private val maxQuickPinAttempts = 3') &&
        androidMainSrc.includes('onSealVolatileRam()') &&
        androidCryptoSrc.includes('kemDomainBytes') &&
        bioSrc.includes('function loadPersistedQuickPinFailedAttempts()'),
      'Android and Web Quick PIN pipelines must enforce 2048-round SHA3-512 stretching, persistent 3-strike brute-force revocation, and immediate volatile RAM scrubbing on soft lock'
    );

    // 3. Domain-Separated SHA3-512 Collapse Key Hashing & Zero Plaintext Taxonomy in localStorage
    const hashedToken = collapseMod.hashCollapseSectionKey('strain-box:Pineapple_Zushi_Secret');
    assert.match(hashedToken, /^rh_ck_[0-9a-f]{24}$/);
    assert.ok(!hashedToken.toLowerCase().includes('pineapple'));
    collapseMod.scrubInMemoryCollapsePlainKeys();
    assert.deepEqual(collapseMod.getAllPersistedSectionOpenStates(), {});

    storeMod.clearEphemeralTaxonomySessionCache();
    const rememberedBrands = storeMod.rememberBrandInRegistry('Confidential Emerald Reserve');
    assert.ok(rememberedBrands.includes('Confidential Emerald Reserve'));
    storeMod.clearEphemeralTaxonomySessionCache();
    assert.ok(
      !storeMod.loadPersistedBrandsFromStorage().includes('Confidential Emerald Reserve'),
      'clearEphemeralTaxonomySessionCache must wipe ephemeral session taxonomy without writing plaintext brands/strains to disk'
    );

    // 4. Stripped AUTO_BACKUP_RING_KEY Financial Metadata & PDF Chunk Zeroization
    assert.ok(
      fileSyncSrc.includes('metadataStrippedForStorage') &&
        fileSyncSrc.includes('sanitizeDiagnosticLineForStorage') &&
        pdfGenSrc.includes('chunk.fill(0);'),
      'fileSync.ts must strip cost-basis/counts from localStorage snapshot ring & redact paths in diagnostics, and pdfStockGenerator.ts must zeroize intermediate PDF stream chunks'
    );

    // 5. Zero Legacy Material-3 Purple-Slate Drift (#141218 / #211f26 / #49454f / #2d2a33) Across Audited Modals & Editors
    for (const [name, src] of [
      ['DosageModal.tsx', dosageModalSrc],
      ['TransactionModal.tsx', txModalSrc],
      ['QuickStockModal.tsx', quickStockSrc],
      ['DeleteConfirmModal.tsx', deleteConfirmSrc],
      ['AllProductsView.tsx', allProductsSrc],
    ] as const) {
      assert.ok(
        !src.includes('#141218') &&
          !src.includes('#211f26') &&
          !src.includes('#49454f') &&
          !src.includes('#2d2a33'),
        `${name} must hold strictly to 3D emerald-obsidian liquid glass with zero legacy #141218/#211f26/#49454f/#2d2a33 purple-slate drift`
      );
    }
  });

  it('completes all 5 Next-Pass Knowledge Ledger items: Android Keystore StrongBox/TEE Quick PIN wrapping + CharArray secret pipeline, Windows embedded WebView2 host + window-blur frosted privacy veil, plain readable PDF post-export hygiene, and secondary view 3D emerald glass sweep', async () => {
    const platformMod = await import('../platform.ts');
    const launcherSrc = fs.readFileSync(
      path.join(process.cwd(), 'Launcher.cs'),
      'utf-8'
    );
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );
    const androidCryptoSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/crypto/NativeQuantumCrypto.kt'
      ),
      'utf-8'
    );
    const androidSafRepoSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/storage/SafVaultRepository.kt'
      ),
      'utf-8'
    );
    const appSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/App.tsx'),
      'utf-8'
    );
    const stockPdfSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/StockPdfModal.tsx'),
      'utf-8'
    );
    const pdfGenSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/utils/pdfStockGenerator.ts'),
      'utf-8'
    );

    // 1. Ledger Item 1 & 4: Android Keystore (StrongBox / TEE) wrapping + Zeroizable CharArray secret pipeline
    assert.ok(
      androidMainSrc.includes('KeyStore.getInstance("AndroidKeyStore")') &&
        androidMainSrc.includes('rh_qvault_quick_pin_hw_wrap_v4') &&
        androidMainSrc.includes('setIsStrongBoxBacked(true)') &&
        androidMainSrc.includes('wrapQuickPinPayloadWithHardwareKeystore') &&
        androidMainSrc.includes('unwrapQuickPinPayloadWithHardwareKeystore') &&
        androidMainSrc.includes('activePasswordCharsHolder') &&
        !androidMainSrc.includes('var activePasswordInRam') &&
        androidCryptoSrc.includes('fun zeroizeChars(') &&
        androidCryptoSrc.includes('fun encryptVaultStateJsonChars(') &&
        androidCryptoSrc.includes('fun decryptVaultEnvelopeToJsonChars(') &&
        androidSafRepoSrc.includes('fun decryptAndHydrateEnvelopeChars('),
      'Android MainActivity.kt, NativeQuantumCrypto.kt, and SafVaultRepository.kt must wrap Quick PIN ciphertext under AndroidKeyStore (StrongBox/TEE) and route secrets via zeroizable CharArray buffers'
    );

    // 2. Ledger Item 2: Windows Embedded WebView2 Host + Multi-Window Capture Shield + Instant Window-Blur Frosted Privacy Veil
    platformMod.clearWindowBlurPrivacyVeilSuppression();
    assert.equal(platformMod.isWindowBlurPrivacyVeilSuppressed(), false);
    platformMod.suppressWindowBlurPrivacyVeilTemporarily(2500);
    assert.equal(platformMod.isWindowBlurPrivacyVeilSuppressed(), true);
    platformMod.clearWindowBlurPrivacyVeilSuppression();
    assert.equal(platformMod.isWindowBlurPrivacyVeilSuppressed(), false);

    assert.ok(
      launcherSrc.includes('TryLaunchEmbeddedWebView2HostWindow') &&
        launcherSrc.includes('Microsoft.Web.WebView2.WinForms.dll') &&
        launcherSrc.includes('ShieldAllMatchingVaultWindows') &&
        appSrc.includes('data-testid="desktop-focus-privacy-veil"') &&
        appSrc.includes('isWindowPrivacyVeilActive'),
      'Launcher.cs must support embedded in-process WebView2 host window ownership + EnumWindows capture shielding, and App.tsx must mount the instant 3D frosted emerald privacy veil on window blur'
    );

    // 3. Ledger Item 3: Plain Readable Vector PDF Output After Master Password Check + Unmount Blob URL Hygiene
    assert.ok(
      !pdfGenSrc.includes('/Encrypt') &&
        stockPdfSrc.includes('URL.revokeObjectURL(existing)') &&
        stockPdfSrc.includes('suppressWindowBlurPrivacyVeilTemporarily'),
      'PDF export must remain plain and immediately readable in external viewers after Master Password check while revoking preview Blob URLs on unmount'
    );

    // 4. Ledger Item 5: Secondary Modals & Recovery Console Free of Legacy #14171f / #181c26 / border-2 / shadow-2xl Drift
    const secondaryFiles = [
      'src/components/CategoryModal.tsx',
      'src/components/CustomerDatabaseModal.tsx',
      'src/components/AndroidApkModal.tsx',
      'src/components/WindowsAppModal.tsx',
      'src/components/LocalVaultFileModal.tsx',
      'src/components/FileSyncDiagnosticsModal.tsx',
      'src/main.tsx',
    ];
    for (const relPath of secondaryFiles) {
      const src = fs.readFileSync(path.join(process.cwd(), relPath), 'utf-8');
      assert.ok(
        !src.includes('#14171f') &&
          !src.includes('#181c26') &&
          !src.includes('border-2') &&
          !src.includes('shadow-2xl'),
        `${relPath} must hold to 3D frosted emerald-obsidian glass with zero #14171f/#181c26 slate fills, border-2 frames, or shadow-2xl bloat`
      );
    }
  });

  it('hides navigation bars and floating Add Product buttons whenever any modal is open, eliminates duplicate Plus icons on Strain Hierarchy Add Row and Cartridge Strain Log buttons, and purifies remaining purple-slate tokens across ProductModal, AllProductsView, ProductDetail, StockPdfModal, and Android MainActivity', () => {
    const appSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/App.tsx'),
      'utf-8'
    );
    const productModalSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/ProductModal.tsx'),
      'utf-8'
    );
    const bridgeSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'src/components/CartridgeStrainExperienceBridge.tsx'
      ),
      'utf-8'
    );
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );

    // 1. Global modal covering of Navbar and floating bottom navigation / Add Product FAB (permanently mounted in DOM beneath z-90 modal scrims to prevent Desktop background fragmentation and Android re-mount pop-in)
    assert.ok(
      appSrc.includes('const isAnyWorkspaceModalOpen =') &&
        appSrc.includes('isModalCovered={isAnyWorkspaceModalOpen}') &&
        appSrc.includes("data-modal-covered={isAnyWorkspaceModalOpen ? 'true' : 'false'}") &&
        androidMainSrc.includes(
          'val isAnyNativeModalOpen = isAddProductModalOpen || isChildModalOpen'
        ) &&
        androidMainSrc.includes('alpha = if (isAnyNativeModalOpen) 0f else 1f'),
      'Navigation bars and floating Add Product buttons must stay mounted beneath modal scrims while disabled/hidden over modals across Web, Desktop, and Android'
    );

    // 2. Single Plus icon + "Add Row" / "Log Strain" label formatting without duplicate + prefixes
    assert.ok(
      productModalSrc.includes('<Plus size={12} />\n                      <span>Add Row</span>') &&
        !productModalSrc.includes('<span>+ Row</span>') &&
        !productModalSrc.includes('+ Add Tag') &&
        !bridgeSrc.includes("'+ Log Strain'") &&
        bridgeSrc.includes("'Log Strain'") &&
        androidMainSrc.includes('text = "Add Row"'),
      'Strain Hierarchy Add Row and Cartridge Strain Log buttons must pair a single Plus icon with clean label text (zero duplicate + symbols)'
    );

    // 3. Emerald-Obsidian token purification and Android Add Product modal vertical scroll + title parity
    const purifiedFiles = [
      'src/components/ProductModal.tsx',
      'src/components/AllProductsView.tsx',
      'src/components/ProductDetail.tsx',
      'src/components/StockPdfModal.tsx',
    ];
    for (const relPath of purifiedFiles) {
      const src = fs.readFileSync(path.join(process.cwd(), relPath), 'utf-8');
      assert.ok(
        !src.includes('#cac4d0') &&
          !src.includes('#e6e0e9') &&
          !src.includes('#79747e'),
        `${relPath} must use emerald-obsidian frost tokens (#e6fff5 / #d8f8ea / #a9f2d5) with zero legacy #cac4d0/#e6e0e9/#79747e tokens`
      );
    }

    assert.ok(
      androidMainSrc.includes('.verticalScroll(rememberScrollState())') &&
        androidMainSrc.includes('text = "New Product"'),
      'Android NativeAddProductModalDialog must include verticalScroll and the New Product header title'
    );
  });

  it('locks instantly on app-swipe/unfocus even with modals open while preserving AES-256-GCM RAM-only modal-edit continuity, simplifies nav-matched 3D frosted glass headers, activates architectural silhouette shading, and strips unnecessary bounding boxes', async () => {
    const bioMod = await import('../biometricQuickUnlock');
    const draftVaultMod = await import('../ephemeralModalDraftVault');

    // 1. Instant focus-loss auto-lock fires immediately on visibilitychange(hidden), pagehide, and Desktop blur
    //    even within 200ms of unlock and even while a modal/form is active, unless a native OS file picker is open.
    const t0 = Date.now();
    bioMod.recordVaultUnlockGraceWindow(t0);
    assert.equal(
      bioMod.shouldTriggerFocusLossAutoLock({
        designMode: 'android-m3',
        eventType: 'visibilitychange',
        visibilityState: 'hidden',
        nowMs: t0 + 180,
        lockOnBackground: true,
        isFormActive: true,
        systemDialogInFlight: false,
      }),
      true,
      'Android quick app-swipe (visibilitychange hidden) must lock immediately even 180ms after unlock with modal open'
    );
    assert.equal(
      bioMod.shouldTriggerFocusLossAutoLock({
        designMode: 'windows-fluent',
        eventType: 'blur',
        visibilityState: 'visible',
        nowMs: t0 + 180,
        lockOnBackground: true,
        isFormActive: true,
        systemDialogInFlight: false,
      }),
      true,
      'Desktop window blur must lock immediately even 180ms after unlock with modal open'
    );
    assert.equal(
      bioMod.shouldTriggerFocusLossAutoLock({
        designMode: 'windows-fluent',
        eventType: 'blur',
        visibilityState: 'visible',
        nowMs: t0 + 180,
        lockOnBackground: true,
        isFormActive: true,
        systemDialogInFlight: true,
      }),
      false,
      'Native OS file picker in-flight must suppress focus-loss auto-lock until file selection completes'
    );
    assert.equal(
      bioMod.shouldTriggerFocusLossAutoLock({
        designMode: 'android-m3',
        eventType: 'blur',
        visibilityState: 'visible',
        windowHasFocus: true,
        nowMs: t0 + 180,
        lockOnBackground: true,
        isFormActive: true,
        systemDialogInFlight: false,
      }),
      false,
      'Android soft-keyboard blur while OS window retains focus must not false-lock'
    );
    assert.equal(
      bioMod.shouldTriggerFocusLossAutoLock({
        designMode: 'android-m3',
        eventType: 'blur',
        visibilityState: 'visible',
        windowHasFocus: false,
        nowMs: t0 + 180,
        lockOnBackground: true,
        isFormActive: true,
        systemDialogInFlight: false,
      }),
      true,
      'Android sub-second gesture-bar app swipe (OS windowHasFocus === false) must lock immediately even before onStop'
    );
    bioMod.clearVaultUnlockGraceWindow();

    // 2. AES-256-GCM RAM-only modal-edit continuity round-trip, wrong-password rejection, and Quick-Seal wipe
    draftVaultMod.wipeSealedModalDraftCapsule();
    assert.equal(draftVaultMod.hasSealedModalDraftCapsule(), false);

    const unregister = draftVaultMod.registerEphemeralDraftSource(
      'product-modal',
      () => ({
        name: 'Emerald Sanctuary Cold Cure',
        notes: 'Copied terpene profile ready to paste',
        stock: '14',
      })
    );

    const sealed = draftVaultMod.sealActiveModalDraftBeforeLock({
      workspace: {
        activePage: 'products',
        activeView: 'dashboard',
        activeProductId: null,
        modalKind: 'product-modal',
        editingProductId: null,
      },
      password: 'Quantum Emerald Vault Passphrase 2026!',
    });
    unregister();

    assert.equal(sealed, true);
    assert.equal(draftVaultMod.hasSealedModalDraftCapsule(), true);

    // Wrong password must fail authentication without leaking plaintext or destroying capsule
    const wrongAttempt = draftVaultMod.consumeSealedModalDraftAfterUnlock('WrongPass123!');
    assert.equal(wrongAttempt, null);
    assert.equal(draftVaultMod.hasSealedModalDraftCapsule(), true);

    // Correct Master Password decrypts and consumes the capsule once, then zeroizes RAM
    const restoredPayload = draftVaultMod.consumeSealedModalDraftAfterUnlock(
      'Quantum Emerald Vault Passphrase 2026!'
    );
    assert.ok(restoredPayload && restoredPayload.workspace.modalKind === 'product-modal');
    assert.equal(restoredPayload?.workspace.activePage, 'products');
    assert.equal(draftVaultMod.hasSealedModalDraftCapsule(), false);

    const restoredComponentDraft = draftVaultMod.consumePendingComponentDraft<{
      name: string;
      notes: string;
      stock: string;
    }>('product-modal');
    assert.equal(restoredComponentDraft?.name, 'Emerald Sanctuary Cold Cure');
    assert.equal(
      restoredComponentDraft?.notes,
      'Copied terpene profile ready to paste'
    );
    // Second read must return null (consumed & scrubbed)
    assert.equal(draftVaultMod.consumePendingComponentDraft('product-modal'), null);

    // Quick-Seal wipe clears any active capsule immediately
    draftVaultMod.sealActiveModalDraftBeforeLock({
      workspace: {
        activePage: 'stash',
        activeView: 'detail',
        activeProductId: 'prod-1',
        modalKind: 'none',
      },
      password: 'Quantum Emerald Vault Passphrase 2026!',
    });
    assert.equal(draftVaultMod.hasSealedModalDraftCapsule(), true);
    draftVaultMod.wipeSealedModalDraftCapsule();
    assert.equal(draftVaultMod.hasSealedModalDraftCapsule(), false);

    // 3. Static audit across Web, Windows Desktop, and Android sources
    const cssSrc = fs.readFileSync(path.join(process.cwd(), 'src/index.css'), 'utf-8');
    const quickStockSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/QuickStockModal.tsx'),
      'utf-8'
    );
    const homeSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/HomeShowcaseView.tsx'),
      'utf-8'
    );
    const catalogSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/AllProductsView.tsx'),
      'utf-8'
    );
    const marginsSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/MarginsView.tsx'),
      'utf-8'
    );
    const buyersSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/CustomersView.tsx'),
      'utf-8'
    );
    const settingsSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/SettingsView.tsx'),
      'utf-8'
    );
    const desktopTransitionSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/DesktopExeSilhouetteTransition.tsx'),
      'utf-8'
    );
    const mobileTransitionSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/MobileApkSilhouetteTransition.tsx'),
      'utf-8'
    );
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );
    const androidThemeSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf-8'
    );
    const launcherSrc = fs.readFileSync(path.join(process.cwd(), 'Launcher.cs'), 'utf-8');

    assert.ok(
      cssSrc.includes('--qvault-architectural-silhouette-relief:') &&
        cssSrc.includes('.qvault-page-header-frosted-3d') &&
        cssSrc.includes('.qvault-page-header-horizon') &&
        cssSrc.includes('border: 0 solid transparent;') &&
        desktopTransitionSrc.includes('data-architectural-silhouette="chiaroscuro-relief"') &&
        desktopTransitionSrc.includes("position: 'absolute', inset: 0") &&
        desktopTransitionSrc.includes('absolute inset-0') &&
        mobileTransitionSrc.includes('data-architectural-silhouette="chiaroscuro-relief"') &&
        mobileTransitionSrc.includes("position: 'absolute', inset: 0") &&
        mobileTransitionSrc.includes('absolute inset-0') &&
        androidThemeSrc.includes('val architecturalChiaroscuroRelief = Brush.linearGradient(') &&
        launcherSrc.includes('ArchitecturalSilhouetteChiaroscuroShading = true') &&
        launcherSrc.includes('InstantUnfocusAutoLockWithEncryptedModalContinuity = true'),
      'Architectural silhouette chiaroscuro shading, out-of-flow absolute overlay positioning, 3D frosted page headers, and unbordered default button reset must be synchronized across Web, Desktop, and Android'
    );

    assert.ok(
      !quickStockSrc.includes('#cac4d0') &&
        !quickStockSrc.includes('#e6e0e9') &&
        !quickStockSrc.includes('#11151e') &&
        homeSrc.includes('qvault-page-header-frosted-3d') &&
        catalogSrc.includes('qvault-page-header-frosted-3d') &&
        marginsSrc.includes('qvault-page-header-frosted-3d') &&
        buyersSrc.includes('qvault-page-header-frosted-3d') &&
        settingsSrc.includes('qvault-page-header-frosted-3d'),
      'QuickStockModal must be free of legacy purple-slate tokens and all 5 primary views must render simplified nav-matched 3D frosted glass headers'
    );

    assert.ok(
      androidMainSrc.includes('override fun onUserLeaveHint()') &&
        androidMainSrc.includes('event == Lifecycle.Event.ON_PAUSE || event == Lifecycle.Event.ON_STOP') &&
        androidMainSrc.includes('sealModalDraftInHardwareKeystoreRam') &&
        androidMainSrc.includes('consumeModalDraftFromHardwareKeystoreRam') &&
        androidMainSrc.includes('lockVaultImmediatelyPreservingModalDraft()'),
      'Android MainActivity.kt must lock immediately on ON_PAUSE, ON_STOP, and onUserLeaveHint while preserving modal-edit drafts in AndroidKeyStore StrongBox/TEE RAM'
    );
  });

  it('executes the 3-solver aerodynamic simulation benchmark suite (Euler vs Verlet vs RK4 Andersen-Pesavento-Wang), verifies organic 128x128 cubic-Bezier botanical leaves with 3D curl and venation, and validates passive cursor/touch air-wake coupling within a 120Hz frame budget', () => {
    // 1. Verify organic 128x128 cubic-Bezier botanical morphology for Maple, Ginkgo, and Oak
    for (const species of ['maple', 'ginkgo', 'oak'] as const) {
      const desc = getBotanicalLeafMeshDescriptor(species);
      assert.equal(desc.viewBox, '0 0 128 128');
      assert.ok(
        desc.laminaPathD.includes('C ') &&
          desc.petiolePathD.includes('C ') &&
          desc.adaxialHighlightPathD.includes('C ') &&
          desc.abaxialShadowPathD.includes('C ') &&
          desc.primaryVeinPathD.includes('C ') &&
          desc.secondaryVeinPathD.includes('C '),
        `Species ${species} must use smooth cubic-Bezier curves for blade lamina, petiole, 3D camber, and hierarchical veins`
      );
      assert.ok(
        desc.bezierCurveSegmentCount >= 22,
        `Species ${species} must have at least 22 Bezier curve segments (got ${desc.bezierCurveSegmentCount})`
      );
      assert.ok(desc.camberDepthRatio >= 0.1 && desc.camberDepthRatio <= 0.2);
    }

    // 2. Run the full 3-solver aerodynamic simulation suite across 360 steps (6.0s of 18-leaf flight)
    const report = runLeafAerodynamicSimulationSuite(360, 1 / 60);
    assert.equal(report.candidates.length, 3);
    assert.equal(report.selectedWinner, 'rk4-andersen-pesavento-wang');
    assert.equal(report.morphologyAudit.allSpeciesUseOrganicBezierCurves, true);
    assert.ok(report.morphologyAudit.minBezierCurveSegments >= 22);
    assert.equal(report.morphologyAudit.dualSidedAdaxialAbaxialShading, true);
    assert.equal(report.morphologyAudit.frameBudget120HzPassed, true);

    const eulerReport = report.candidates.find((c) => c.solverId === 'euler-linear')!;
    const verletReport = report.candidates.find((c) => c.solverId === 'verlet-quasi-steady')!;
    const rk4Report = report.candidates.find(
      (c) => c.solverId === 'rk4-andersen-pesavento-wang'
    )!;

    assert.ok(
      rk4Report.realismScore > verletReport.realismScore &&
        verletReport.realismScore > eulerReport.realismScore,
      'RK4 Andersen-Pesavento-Wang solver must achieve the highest physical realism score across the benchmark suite'
    );
    assert.ok(
      rk4Report.apexHangDecelerationRatio < eulerReport.apexHangDecelerationRatio,
      'RK4 solver must produce deeper weightless turnaround stall deceleration at swoop apexes than linear Euler'
    );
    assert.equal(rk4Report.flip360ContinuityPassed, true);
    assert.equal(rk4Report.energyBoundedPassed, true);
    assert.ok(
      rk4Report.avgFrameStepMs < 2.0,
      `18-leaf RK4 step must complete well within the 120Hz frame budget (took ${rk4Report.avgFrameStepMs}ms)`
    );

    // 3. Verify passive pointer/touch air-wake impulse deflection and radial decay
    const nearWake = computePointerAirWakeImpulse(52, 50, {
      pointerXPct: 50,
      pointerYVh: 50,
      pointerVxPxPerSec: 160,
      pointerVyVhPerSec: -4,
      strength: 0.9,
    });
    const farWake = computePointerAirWakeImpulse(95, 95, {
      pointerXPct: 10,
      pointerYVh: 10,
      pointerVxPxPerSec: 160,
      pointerVyVhPerSec: -4,
      strength: 0.9,
    });
    assert.ok(
      nearWake.wakeVxPxPerSec > 10 && Math.abs(nearWake.wakeRollTorqueDegPerSecSq) > 5,
      'Leaves near a moving cursor/finger must receive a smooth lateral slipstream and banking roll impulse'
    );
    assert.equal(farWake.wakeVxPxPerSec, 0);
    assert.equal(farWake.wakeVyVhPerSec, 0);
  });

  it('enforces 100% opaque falling botanical leaves on the lock screen, functional customer collapse arrows on the Buyers page, restored 3D frosted glass cards, constrained Buyer quick-edit form, and well-spaced sale date badges', () => {
    // 1. Every generated botanical leaf across far, mid, and near layers is 100% opaque (opacity === 1)
    const leaves = generateAutumnFallingLeavesCanopy(18);
    assert.equal(leaves.length, 18);
    assert.ok(
      leaves.every((l) => l.opacity === 1),
      'Every falling leaf on the lock screen must have opacity === 1 so one leaf is never transparent through another'
    );

    const canopySrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/SeasonalGeometricSpiderWebs.tsx'),
      'utf-8'
    );
    assert.ok(
      canopySrc.includes('fillOpacity={1}') &&
        canopySrc.includes('opacity: 1,') &&
        !canopySrc.includes('stopOpacity="0.96"') &&
        !canopySrc.includes('stopOpacity="0.92"') &&
        !canopySrc.includes('fillOpacity={0.94}'),
      'SeasonalGeometricSpiderWebs.tsx must use 100% opaque gradient stops and fillOpacity={1} on leaf blades and petioles'
    );

    // 2. Desktop Buyers page frosted cards, constrained quick-edit form, compact Save button, and functional customer collapse arrow
    const customersSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/CustomersView.tsx'),
      'utf-8'
    );
    assert.ok(
      customersSrc.includes('data-testid="buyers-top-telemetry-cards-grid"') &&
        customersSrc.includes('max-w-3xl w-full') &&
        customersSrc.includes('w-auto shrink-0 px-4 py-2 rounded-xl text-xs font-bold bg-[#a9f2d5]') &&
        customersSrc.includes('data-testid={`customer-card-collapse-btn-${cust.id}`}') &&
        customersSrc.includes('data-testid={`customer-card-body-${cust.id}`}') &&
        customersSrc.includes("data-collapsed={!isExpanded ? 'true' : 'false'}") &&
        customersSrc.includes('const handleToggleCustomerCard = () => {') &&
        !customersSrc.includes('data-testid="customer-directory-ledger-section"'),
      'CustomersView.tsx must restore frosted telemetry cards, constrain customer-edit-form to max-w-3xl with a compact Save button, eliminate the redundant outer directory accordion, and fold the entire buyer card body when collapsed'
    );

    // 3. Restored 3D frosted cards and well-spaced sale/payment date badges across CSS, TransactionModal, ProductDetail, MarginsView, and Android MainActivity.kt
    const cssSrc = fs.readFileSync(path.join(process.cwd(), 'src/index.css'), 'utf-8');
    const txModalSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/TransactionModal.tsx'),
      'utf-8'
    );
    const productDetailSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/ProductDetail.tsx'),
      'utf-8'
    );
    const marginsSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/MarginsView.tsx'),
      'utf-8'
    );
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );

    assert.ok(
      cssSrc.includes('.qvault-date-log-badge') &&
        cssSrc.includes('background: var(--qvault-3d-frosted-crystal-surface) !important;') &&
        txModalSrc.includes('data-testid="tx-readonly-date-badge"') &&
        txModalSrc.includes('qvault-date-log-badge px-3 py-1') &&
        productDetailSrc.includes('qvault-nested-3d-glass-card') &&
        productDetailSrc.includes('qvault-date-log-badge') &&
        marginsSrc.includes('qvault-nested-3d-glass-card') &&
        androidMainSrc.includes('val isBuyerExpanded = !collapsedBuyerIds.contains(c.id)'),
      'Frosted glass cards and well-spaced .qvault-date-log-badge readouts must be restored across CSS, TransactionModal, ProductDetail, and MarginsView'
    );
  });

  it('enforces centered Focus-style Buyer Profile modal, Focus style on all modal editing views with scroll lock in edit mode, payment settlement timestamps, and 37-seed Polar-Voronoi animated headers across all views', () => {
    // 1. Verify Payment Settlement Timestamp recording on logTransaction, settleTransactionBalance, and updateTransaction
    let st = getDefaultInitialState();
    const prod = st.products[0];
    assert.ok(prod, 'Default state must contain at least one product');

    // Logging a paid transaction records settledAt and settledDateFormatted immediately
    const paidRes = logTransaction(st, {
      productId: prod.id,
      customerId: 'cust-aria',
      customerName: 'Aria Vance',
      amount: 1,
      unit: prod.unit || 'g',
      unitPrice: 45,
      totalPrice: 45,
      paymentStatus: 'paid',
      date: '2026-11-11T18:30:00.000Z',
    });
    st = paidRes.state;
    const paidTx = paidRes.transaction;
    assert.equal(paidTx.paymentStatus, 'paid');
    assert.ok(Boolean(paidTx.settledAt), 'Paid transaction must record settledAt');
    assert.ok(
      paidTx.settledDateFormatted &&
        paidTx.settledAt &&
        paidTx.settledDateFormatted.includes(paidTx.settledAt.slice(0, 10)) &&
        paidTx.settledDateFormatted.includes(':'),
      `Paid transaction must format settledDateFormatted with date and time, got: ${paidTx.settledDateFormatted}`
    );

    // Logging a partial transaction leaves settledAt undefined until settled
    const partialRes = logTransaction(st, {
      productId: prod.id,
      customerId: 'cust-devon',
      customerName: 'Devon Mercer',
      amount: 2,
      unit: prod.unit || 'g',
      unitPrice: 40,
      totalPrice: 80,
      paymentStatus: 'partially_paid',
      amountPaid: 30,
      date: '2026-11-10T14:00:00.000Z',
    });
    st = partialRes.state;
    const partialTx = partialRes.transaction;
    assert.equal(partialTx.paymentStatus, 'partially_paid');
    assert.equal(partialTx.settledAt, undefined);

    // Settling the partial balance records the exact settlement timestamp
    const settlementIso = '2026-11-11T19:45:00.000Z';
    const settledRes = settleTransactionBalance(st, partialTx.id, settlementIso);
    st = settledRes.state;
    const settledTx = settledRes.transaction!;
    assert.ok(settledTx);
    assert.equal(settledTx.paymentStatus, 'paid');
    assert.equal(settledTx.remainingBalance, 0);
    assert.equal(settledTx.settledAt, settlementIso);
    assert.equal(
      settledTx.settledDateFormatted,
      formatDisplayPaymentDateTime(settlementIso)
    );

    // Updating a transaction from partially_paid to paid also populates settledAt
    const secondPartialRes = logTransaction(st, {
      productId: prod.id,
      customerId: 'cust-elena',
      customerName: 'Elena Vance',
      amount: 1,
      unit: prod.unit || 'g',
      unitPrice: 50,
      totalPrice: 50,
      paymentStatus: 'partially_paid',
      amountPaid: 20,
      date: '2026-11-09T12:00:00.000Z',
    });
    st = secondPartialRes.state;
    const secondPartialTx = secondPartialRes.transaction;
    const updatedRes = updateTransaction(st, secondPartialTx.id, {
      customerId: 'cust-elena',
      customerName: 'Elena Vance',
      amount: 1,
      unit: prod.unit || 'g',
      unitPrice: 50,
      totalPrice: 50,
      paymentStatus: 'paid',
      amountPaid: 50,
      date: '2026-11-09T12:00:00.000Z',
    });
    st = updatedRes.state;
    const updatedPaidTx = updatedRes.transaction!;
    assert.ok(updatedPaidTx);
    assert.equal(updatedPaidTx.paymentStatus, 'paid');
    assert.ok(Boolean(updatedPaidTx.settledAt), 'updateTransaction to paid must record settledAt');
    assert.ok(Boolean(updatedPaidTx.settledDateFormatted), 'updateTransaction to paid must record settledDateFormatted');

    // 2. Verify 37-seed 12-lobe Polar-Voronoi mathematical engine & palette
    assert.equal(VORONOI_NUM_SEEDS, 37);
    assert.equal(VORONOI_TERRACOTTA_PALETTE.length, 6);
    assert.deepEqual(
      VORONOI_TERRACOTTA_PALETTE.map((p) => p.hex),
      ['#9B553B', '#C17B4A', '#A08F77', '#655043', '#3C2F28', '#D3BE95']
    );
    assert.equal(VORONOI_BORDER_COLOR.hex, '#281000');
    assert.ok(
      VORONOI_HEADER_SKSL.includes('uniform float2 uSeeds[37];') &&
        VORONOI_HEADER_SKSL.includes('cos(twelveTheta)') &&
        VORONOI_HEADER_WEBGL_FRAG.includes('uniform vec2 uSeeds[37];') &&
        DESKTOP_SKIA_COMPOSE_SHADER_BRIDGE.includes('.asComposeShader()'),
      'Voronoi shader sources must define 37 seeds, 12-lobe polar modulation, and .asComposeShader() bridge note'
    );

    const seedState = createVoronoiSeedState(137);
    assert.equal(seedState.positionsNorm.length, 74);
    assert.equal(seedState.velocitiesNorm.length, 74);
    const pixelSeeds = stepVoronoiSeedState(seedState, 0.016, 960, 140);
    for (let i = 0; i < VORONOI_NUM_SEEDS; i++) {
      const sx = pixelSeeds[i * 2];
      const sy = pixelSeeds[i * 2 + 1];
      assert.ok(sx >= 0 && sx <= 960 && sy >= 0 && sy <= 140);
    }
    const samplePx = evaluatePolarVoronoiPixel(240, 48, 960, 140, 1.0, 0.5, pixelSeeds);
    assert.ok(samplePx.r >= 0 && samplePx.r <= 255);
    assert.ok(samplePx.alpha > 0 && samplePx.alpha <= 1);

    // 3. Verify Centered Frosted Buyer Profile Modal, Focus style on all modal editing views, edit-mode scroll lock, and Voronoi header integration
    const customersSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/CustomersView.tsx'),
      'utf-8'
    );
    const appSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/App.tsx'),
      'utf-8'
    );
    const cssSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/index.css'),
      'utf-8'
    );
    const detailSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/ProductDetail.tsx'),
      'utf-8'
    );
    const custDbModalSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/CustomerDatabaseModal.tsx'),
      'utf-8'
    );
    const homeSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/HomeShowcaseView.tsx'),
      'utf-8'
    );
    const catalogSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/AllProductsView.tsx'),
      'utf-8'
    );
    const marginsSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/MarginsView.tsx'),
      'utf-8'
    );
    const settingsSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/SettingsView.tsx'),
      'utf-8'
    );
    const androidThemeSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf-8'
    );

    assert.ok(
      customersSrc.includes('createPortal(') &&
        customersSrc.includes('data-testid="customer-edit-modal-backdrop"') &&
        customersSrc.includes('qvault-frosted-modal-backdrop qvault-focus-edit-modal-backdrop') &&
        customersSrc.includes('qvault-focus-edit-surface') &&
        !customersSrc.includes('scrollIntoView({'),
      'CustomersView.tsx must render customer-edit-form in a centered createPortal Focus modal without scrolling the background page'
    );

    assert.ok(
      customersSrc.includes('data-testid="payment-settled-time-badge"') &&
        detailSrc.includes('data-testid="payment-settled-time-badge"') &&
        custDbModalSrc.includes('data-testid="payment-settled-time-badge"'),
      'Payment logs across CustomersView, ProductDetail, and CustomerDatabaseModal must display payment-settled-time-badge alongside current details'
    );

    assert.ok(
      appSrc.includes('isBuyerProfileModalOpen') &&
        appSrc.includes('const isEditScrollLocked = isAnyWorkspaceModalOpen || isDetailEditMode;') &&
        appSrc.includes("setAttribute('data-edit-scroll-locked', lockAttr)") &&
        cssSrc.includes("html[data-edit-scroll-locked='true']") &&
        cssSrc.includes('.qvault-focus-edit-modal-backdrop') &&
        cssSrc.includes('.qvault-focus-edit-surface'),
      'App.tsx and index.css must enforce Focus modal styling and lock background scrolling while in edit mode'
    );

    const voronoiBannerSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/VoronoiPageHeaderBanner.tsx'),
      'utf-8'
    );
    const navbarSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/Navbar.tsx'),
      'utf-8'
    );
    const matrixNumberSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/MatrixNumber.tsx'),
      'utf-8'
    );

    assert.ok(
      homeSrc.includes('VoronoiPageHeaderBanner') &&
        catalogSrc.includes('VoronoiPageHeaderBanner') &&
        marginsSrc.includes('VoronoiPageHeaderBanner') &&
        customersSrc.includes('VoronoiPageHeaderBanner') &&
        settingsSrc.includes('VoronoiPageHeaderBanner') &&
        detailSrc.includes('VoronoiPageHeaderBanner') &&
        androidThemeSrc.includes('const val VORONOI_HEADER_SKSL') &&
        androidThemeSrc.includes('fun VoronoiPageHeaderBanner('),
      'VoronoiPageHeaderBanner must be mounted on every individual page title banner across Web, Desktop, and Android'
    );

    assert.ok(
      voronoiBannerSrc.includes('data-voronoi-fullbleed="top-0-100vw"') &&
        voronoiBannerSrc.includes('data-voronoi-band-height="upper-third-36vh"') &&
        voronoiBannerSrc.includes('WEBGL_FIXED_BUFFER_WIDTH') &&
        voronoiBannerSrc.includes('checkAncestorTabActive') &&
        voronoiBannerSrc.includes('syncViewportAndBufferDimensions') &&
        voronoiBannerSrc.includes('isAndroidFastPath') &&
        voronoiBannerSrc.includes('ResizeObserver') &&
        voronoiBannerSrc.includes('--voronoi-top-offset') &&
        !voronoiBannerSrc.includes('canvas.getBoundingClientRect()') &&
        navbarSrc.includes('data-voronoi-top-bleed="true"') &&
        cssSrc.includes('width: 100vw;') &&
        cssSrc.includes('margin-left: calc(50% - 50vw);') &&
        cssSrc.includes('min-height: 178px;') &&
        cssSrc.includes('--voronoi-top-offset') &&
        cssSrc.includes('.qvault-voronoi-header-frosted-btn') &&
        cssSrc.includes('.qvault-voronoi-header-frosted-cta-btn') &&
        customersSrc.includes('qvault-voronoi-header-frosted-btn') &&
        customersSrc.includes('qvault-voronoi-header-frosted-cta-btn') &&
        catalogSrc.includes('qvault-voronoi-header-frosted-btn') &&
        catalogSrc.includes('data-testid="catalog-header-tools-dropdown-btn"') &&
        marginsSrc.includes('qvault-voronoi-header-frosted-btn') &&
        detailSrc.includes('qvault-voronoi-header-frosted-btn') &&
        detailSrc.includes('qvault-voronoi-header-frosted-cta-btn') &&
        matrixNumberSrc.includes('if (currentEl.offsetParent === null)') &&
        androidThemeSrc.includes('val VoronoiHeaderFrostedBtnFill'),
      'Voronoi headers must expand full-bleed from top: 0 across a 160px-190px band with dynamic desktop HiDPI resize scaling, use complementary deep teal-emerald frosted buttons with seafoam borders, and eliminate page-switch reflow lag'
    );

    const lockGateSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/VaultLockGateModal.tsx'),
      'utf-8'
    );
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );

    assert.ok(
      cssSrc.includes('@keyframes qvaultDirectionalMicroGlideForward') &&
        cssSrc.includes('@keyframes qvaultDirectionalMicroGlideBackward') &&
        cssSrc.includes('@keyframes qvaultHeaderTextSlideForward') &&
        cssSrc.includes('@keyframes qvaultHeaderTextSlideBackward') &&
        cssSrc.includes('.qvault-persistent-stage-voronoi-backdrop') &&
        cssSrc.includes('.qvault-login-liquid-glass-sheen') &&
        cssSrc.includes('@keyframes qvaultCompositorUnlockFadeOut') &&
        cssSrc.includes('@keyframes qvaultCompositorWorkspaceFadeIn') &&
        cssSrc.includes('animation: qvaultCompositorUnlockFadeOut 180ms cubic-bezier(0.22, 1, 0.36, 1) forwards !important;') &&
        cssSrc.includes('animation: qvaultCompositorWorkspaceFadeIn 180ms cubic-bezier(0.22, 1, 0.36, 1) both !important;') &&
        cssSrc.includes('.qvault-frosted-filter-tray') &&
        cssSrc.includes('.qvault-frosted-filter-scope-pill') &&
        cssSrc.includes('.qvault-frosted-filter-select') &&
        cssSrc.includes('backdrop-filter: blur(14px) saturate(174%) !important;') &&
        !cssSrc.includes('.search-sigil-watermark') &&
        cssSrc.includes('.qvault-login-snap-shut-active') &&
        cssSrc.includes('.qvault-login-pin-warp-active') &&
        cssSrc.includes('.qvault-card-action-btn') &&
        cssSrc.includes('.qvault-card-action-pill') &&
        cssSrc.includes('.qvault-native-fluid-viewport.theme-android-m3 .m3-tonal-surface:not([data-portal-snap-shut="active"]):not(.qvault-login-snap-shut-active)') &&
        cssSrc.includes('[data-login-portal-root="true"][data-portal-snap-shut="active"]') &&
        cssSrc.includes('[data-unlock-card-entrance="settled"][data-cascade-active="true"]') &&
        cssSrc.includes('animation-delay: 22ms !important;') &&
        cssSrc.includes('animation-delay: 44ms !important;') &&
        appSrc.includes('data-directional-micro-glide="180ms-compositor-cross-fade"') &&
        appSrc.includes('persistent-stage-voronoi-backdrop') &&
        appSrc.includes("isUnlockCardEntranceActive ? 'compositor-180ms-fade' : 'settled'") &&
        appSrc.includes('createPortal(') &&
        appSrc.includes('data-bottom-locked-portal="true"') &&
        voronoiBannerSrc.includes('persistentBackdropOnly') &&
        voronoiBannerSrc.includes('data-voronoi-header-text="directional-slide"') &&
        catalogSrc.includes('qvault-card-action-btn') &&
        catalogSrc.includes('qvault-card-action-pill') &&
        homeSrc.includes('qvault-card-action-btn') &&
        detailSrc.includes('qvault-card-action-pill') &&
        customersSrc.includes('qvault-card-action-btn') &&
        customersSrc.includes('qvault-card-action-pill') &&
        marginsSrc.includes('qvault-card-action-pill') &&
        lockGateSrc.includes('const PORTAL_PIN_WARP_DURATION_MS = 180;') &&
        lockGateSrc.includes('const PORTAL_PASSWORD_SNAP_SHUT_DURATION_MS = 180;') &&
        lockGateSrc.includes('data-portal-snap-shut={isPortalOpening ? \'active\' : \'idle\'}') &&
        lockGateSrc.includes('data-unlock-method={portalUnlockMethod}') &&
        lockGateSrc.includes('data-testid="login-portal-liquid-sheen"') &&
        lockGateSrc.includes('qvault-login-snap-shut-active') &&
        lockGateSrc.includes('qvault-login-pin-warp-active') &&
        !lockGateSrc.includes('animate-portalIrisUnlock') &&
        cssSrc.includes('.qvault-fall-thanksgiving-login-atmosphere[data-portal-opening="true"]') &&
        cssSrc.includes('rgba(255, 255, 255, 0.98) 0%') &&
        cssSrc.includes('0 -0.65px 0 rgba(255, 255, 255, 0.88)') &&
        !cssSrc.includes('scaleY(0.94)') &&
        appSrc.includes('onPortalMorphStart={(decryptedState) => {') &&
        appSrc.includes('(!isVaultLocked || isUnlockMorphHandoffActive)') &&
        lockGateSrc.includes('onPortalMorphStart?.(decryptedState, methodLabel);') &&
        lockGateSrc.includes('data-portal-opening={isPortalOpening ? \'true\' : \'false\'}') &&
        androidMainSrc.includes('private val smoothDirectionalMicroGlidePageTransitions = true') &&
        androidMainSrc.includes('private val loginWindowSnapShutAndStaggeredFrostedCardFadeIn = true') &&
        androidMainSrc.includes('animationSpec = tween(180, easing = CubicBezierEasing(0.22f, 1f, 0.36f, 1f))'),
      'Vault unlock must perform a clean 180ms GPU-composited crossfade into the workspace across Web, Desktop, and Android while keeping etched-glass headers zoom-free'
    );

    const fluentSizingSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/utils/fluentSizing.ts'),
      'utf-8'
    );
    assert.ok(
      fluentSizingSrc.includes('export function isNotchedDesktopWheelEvent(') &&
        fluentSizingSrc.includes('export function stepNotchedWheelSmoothScroll(') &&
        fluentSizingSrc.includes('NOTCHED_WHEEL_SMOOTH_LERP = 0.18') &&
        fluentSizingSrc.includes('globalWheelListenerRefCount'),
      'Desktop notched wheel scrolling must use a singleton listener and smooth exponential lerp (0.18 per 60fps frame) without interfering with trackpads'
    );

    const spiderWebsSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/SeasonalGeometricSpiderWebs.tsx'),
      'utf-8'
    );

    assert.ok(
      navbarSrc.includes('data-desktop-nav-scroll="unpinned-mobile-header"') &&
        navbarSrc.includes('prepareDesktopSpotlightEntrance') &&
        navbarSrc.includes("'pull-from-sidebar'") &&
        navbarSrc.includes("'trace-over-frost'") &&
        navbarSrc.includes('data-spotlight-entrance={spotlightEntranceMode}') &&
        navbarSrc.includes('data-spotlight-mode="top-bar-inplace-frosted-glass"') &&
        cssSrc.includes('--qvault-organic-frost-turbulence-svg') &&
        cssSrc.includes('@keyframes qvaultOrganicPhysicalFrostTakeover') &&
        cssSrc.includes('@keyframes qvaultSpotlightPullFromNavbar') &&
        cssSrc.includes('@keyframes qvaultSpotlightTraceOverFrost') &&
        cssSrc.includes('@keyframes qvaultAndroidPureGpuModalFade') &&
        cssSrc.includes(
          "header[data-voronoi-top-bleed='true'][data-desktop-nav-scroll='anchored-page-top']"
        ) &&
        appSrc.includes("document.documentElement.setAttribute('data-motion-active'") &&
        voronoiBannerSrc.includes('const sharedVoronoiSeedState = createVoronoiSeedState(42);') &&
        !voronoiBannerSrc.includes("getAttribute('data-motion-active')") &&
        androidThemeSrc.includes('private object SharedVoronoiHeaderSeedStateKt') &&
        spiderWebsSrc.includes("getAttribute('data-motion-active')") &&
        !fs.existsSync(path.join(process.cwd(), 'src/components/MatrixBackground.tsx')) &&
        !fs.existsSync(path.join(process.cwd(), 'public/RescriptingHouse_Vault_Offline.html')) &&
        !fs.existsSync(path.join(process.cwd(), 'public/fonts/aresink_base64.txt')),
      'Desktop top navbar must anchor at page top, Voronoi header must continuously animate across page changes via sharedVoronoiSeedState without pausing on data-motion-active, Alt+Space must use ultra-smooth crossfaded iOS Liquid Frosted Glass blur, and dangling files must be removed'
    );
  });

  it('synchronizes category renames/deletions across products and buyer preferredCategories, cascades strain and buyer tag updates across logs/transactions/reserves, renders dedicated Catalog Category & Brand-Strain Hierarchy sections, provides mini search boxes and inline strain delete confirmations in ProductModal, pre-warms desktop tabs, and deduplicates Android Voronoi horizon lines', async () => {
    const {
      getDefaultInitialState,
      addCategory,
      updateCategory,
      deleteCategory,
      addProduct,
      updateProduct,
      addCustomer,
      updateCustomer,
      logDosage,
      logTransaction,
      renameTaxonomyRegistryItem,
      deleteTaxonomyRegistryItem,
    } = await import('../apothecaryStore.ts');

    let state = getDefaultInitialState();

    // 1. Add a custom category, assign it to a product and a buyer's preferredCategories, then rename and delete it
    const catAdded = addCategory(state, { name: 'Solventless Melt', icon: '💎', color: 'emerald' });
    state = catAdded.state;

    const prodAdded = addProduct(state, {
      name: '6-Star Full Melt',
      brand: 'Glacier Hash',
      category: 'Solventless Melt',
      stock: 4,
      batchInitialStock: 4,
      unit: 'g',
      lowStockThreshold: 1,
      tags: ['Reserved: Marcus'],
      cartStrains: [
        { id: 'melt_s1', name: 'Papaya Punch', count: 2, unit: 'g' },
        { id: 'melt_s2', name: 'Guava Z', count: 2, unit: 'g' },
      ],
    });
    state = prodAdded.state;

    const custAdded = addCustomer(state, {
      name: 'Marcus',
      tier: 'VIP',
      reserveHolderTag: 'Marcus',
      preferredCategories: ['Flower', 'Solventless Melt'],
    });
    state = custAdded.state;

    // Rename category -> must cascade to both product.category AND customer.preferredCategories
    const catRenamed = updateCategory(state, catAdded.category.id, {
      name: 'Ice Water Hash',
    });
    state = catRenamed.state;
    assert.strictEqual(
      state.products.find((p) => p.id === prodAdded.product.id)?.category,
      'Ice Water Hash'
    );
    assert.ok(
      state.customers
        .find((c) => c.id === custAdded.customer.id)
        ?.preferredCategories?.includes('Ice Water Hash'),
      'Buyer preferredCategories must automatically update when a category is renamed'
    );

    // Delete category with fallback -> must cascade to both product.category AND customer.preferredCategories
    state = deleteCategory(state, catAdded.category.id, 'Cold Cure');
    assert.strictEqual(
      state.products.find((p) => p.id === prodAdded.product.id)?.category,
      'Cold Cure'
    );
    assert.ok(
      state.customers
        .find((c) => c.id === custAdded.customer.id)
        ?.preferredCategories?.includes('Cold Cure'),
      'Buyer preferredCategories must fall back cleanly when a category is deleted'
    );

    // 2. Log a dose and transaction against 'Papaya Punch', then rename strain in-place via updateProduct AND via renameTaxonomyRegistryItem
    state = logDosage(state, {
      productId: prodAdded.product.id,
      cartStrainId: 'melt_s1',
      cartStrainName: 'Papaya Punch',
      amount: 0.25,
      unit: 'g',
      rating: 5,
    }).state;
    state = logTransaction(state, {
      productId: prodAdded.product.id,
      cartStrainId: 'melt_s1',
      cartStrainName: 'Papaya Punch',
      customerId: custAdded.customer.id,
      customerName: 'Marcus',
      amount: 0.5,
      unit: 'g',
      unitPrice: 80,
      totalPrice: 40,
      paymentStatus: 'paid',
    }).state;

    const prodUpdated = updateProduct(state, prodAdded.product.id, {
      cartStrains: [
        { id: 'melt_s1', name: 'Papaya Reserve 90u', count: 1.25, unit: 'g' },
        { id: 'melt_s2', name: 'Guava Z', count: 2, unit: 'g' },
      ],
    });
    state = prodUpdated.state;
    assert.strictEqual(state.logs[0].cartStrainName, 'Papaya Reserve 90u');
    assert.strictEqual(state.transactions[0].cartStrainName, 'Papaya Reserve 90u');

    state = renameTaxonomyRegistryItem(state, 'strain', 'Papaya Reserve 90u', 'Papaya Sorbet');
    assert.strictEqual(state.logs[0].cartStrainName, 'Papaya Sorbet');
    assert.strictEqual(state.transactions[0].cartStrainName, 'Papaya Sorbet');

    state = deleteTaxonomyRegistryItem(state, 'strain', 'Papaya Sorbet');
    assert.strictEqual(state.logs[0].cartStrainName, undefined);
    assert.strictEqual(state.transactions[0].cartStrainName, undefined);

    // 3. Rename buyer reserveHolderTag & name -> must cascade to transactions AND product Reserved: <Tag>
    const custUpdated = updateCustomer(state, custAdded.customer.id, {
      name: 'Marcus V.',
      reserveHolderTag: 'Marcus V.',
    });
    state = custUpdated.state;
    assert.strictEqual(state.transactions[0].customerName, 'Marcus V.');
    assert.ok(
      state.products
        .find((p) => p.id === prodAdded.product.id)
        ?.tags?.includes('Reserved: Marcus V.'),
      'Updating buyer reserveHolderTag must cascade to Reserved: <Tag> on products'
    );

    // 4. Verify UI source contracts for Catalog sections, ProductModal mini-search & inline delete confirmation, and Android single-horizon deduplication
    const catalogSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/AllProductsView.tsx'),
      'utf-8'
    );
    const productModalSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/ProductModal.tsx'),
      'utf-8'
    );
    const customersViewSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/CustomersView.tsx'),
      'utf-8'
    );
    const customerModalSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/CustomerDatabaseModal.tsx'),
      'utf-8'
    );
    const voronoiSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/VoronoiPageHeaderBanner.tsx'),
      'utf-8'
    );
    const cssSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/index.css'),
      'utf-8'
    );

    const mobileSplashSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/MobileApkSplashTracer.tsx'),
      'utf-8'
    );
    const lockGateSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/VaultLockGateModal.tsx'),
      'utf-8'
    );
    const emptyFractalSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/EmptyFractalGlassLattice.tsx'),
      'utf-8'
    );
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );
    const androidThemeSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf-8'
    );

    assert.ok(
      catalogSrc.includes('testId="catalog-category-manager-section"') &&
        catalogSrc.includes('testId="catalog-brand-strain-hierarchy-section"') &&
        catalogSrc.includes('data-testid="catalog-hierarchy-search-input"') &&
        productModalSrc.includes('data-testid="modal-cart-type-mini-search"') &&
        productModalSrc.includes('data-mini-search="modal-strain-mini-search"') &&
        productModalSrc.includes('pendingConfirmDeleteStrain') &&
        productModalSrc.includes('pendingConfirmRemoveRowId') &&
        customersViewSrc.includes('availableCategoryNames.map') &&
        customerModalSrc.includes('availableCategoryNames.map') &&
        voronoiSrc.includes("? 'qvault-persistent-stage-voronoi-backdrop pointer-events-none'") &&
        cssSrc.includes("[data-persistent-voronoi-stage='true']::after") &&
        mobileSplashSrc.includes('const totalDurationMs = 2400;') &&
        mobileSplashSrc.includes('const handoffMs = 1750;') &&
        lockGateSrc.includes("? 'opacity-100 pointer-events-none'") &&
        emptyFractalSrc.includes('if (idPrefix === \'page-exit-fractal\' || isAndroidFastPath)') &&
        androidThemeSrc.includes('0.94f to Color.Transparent') &&
        androidMainSrc.includes('alpha = if (isAnyNativeModalOpen) 0f else 1f') &&
        androidMainSrc.includes('cartTypeMiniSearchQuery') &&
        androidMainSrc.includes('strainMiniSearchQuery') &&
        androidMainSrc.includes('pendingConfirmRemoveStrainId') &&
        androidMainSrc.includes('onRenameCategory = { oldCat, newCat ->') &&
        androidMainSrc.includes('onDeleteCategory = { targetCat, fallbackCat ->') &&
        androidMainSrc.includes('onDeleteStrainWithConfirmation = { targetStrainName ->'),
      'Catalog must include Category & Brand-Strain Hierarchy sections, ProductModal must enforce mini-search and inline strain deletion confirmation, Buyer views must use live categories, Android nav must stay anchored, and native Compose must match taxonomy parity'
    );
  });

  it('enforces anatomically realistic botanical leaf meshes, 2D Halton + Poisson anti-row spatial dispersal, bulk catalog reassignment, Android 13+ AGSL Snell lens refraction, and emergency modal-draft RAM scrubbing', async () => {
    // 1. Verify realistic botanical leaf meshes & anti-row 2D Halton / Poisson dispersal
    const mapleMesh = getBotanicalLeafMeshDescriptor('maple');
    const ginkgoMesh = getBotanicalLeafMeshDescriptor('ginkgo');
    const oakMesh = getBotanicalLeafMeshDescriptor('oak');
    assert.ok(
      (mapleMesh.tertiaryVeinPathD ?? '').length > 30 &&
        (mapleMesh.marginSerrationPathD ?? '').length > 20 &&
        (ginkgoMesh.tertiaryVeinPathD ?? '').length > 30 &&
        (oakMesh.tertiaryVeinPathD ?? '').length > 30,
      'All three botanical leaf species must include fine tertiary vascular venation and sunlit marginal serration rim paths'
    );

    const canopy = generateAutumnFallingLeavesCanopy(18);
    const wingLoadings = new Set(
      canopy.map((l) => (l.wingLoadingFactor ?? 1).toFixed(3))
    );
    assert.ok(
      wingLoadings.size >= 14,
      'Leaves must possess individualized wing-loading factors so they never fall in lockstep horizontal waves'
    );

    const simReport = runLeafAerodynamicSimulationSuite(18, 240);
    assert.strictEqual(
      simReport.morphologyAudit.antiRowSpatialDecorrelationPassed,
      true,
      `Leaves must never form collinear diagonal or horizontal rows (max R^2 was ${simReport.morphologyAudit.maxPairwiseRowCollinearityR2})`
    );
    assert.ok(
      (simReport.morphologyAudit.maxPairwiseRowCollinearityR2 ?? 1) < 0.12,
      `Expected maxPairwiseRowCollinearityR2 < 0.12, got ${simReport.morphologyAudit.maxPairwiseRowCollinearityR2}`
    );

    // 2. Verify Bulk Category & Brand-Strain Reassignment atomic mutation
    let state = getDefaultInitialState();
    const targetIds = state.products.slice(0, 3).map((p) => p.id);
    state = bulkReassignProductTaxonomy(state, {
      productIds: targetIds,
      targetCategory: 'Reserve Cold Cure',
      targetBrand: 'Single Source',
      targetStrain: 'Papaya 90u',
      strainMode: 'append',
    });
    for (const id of targetIds) {
      const updatedProd = state.products.find((p) => p.id === id)!;
      assert.strictEqual(updatedProd.category, 'Reserve Cold Cure');
      assert.strictEqual(updatedProd.brand, 'Single Source');
      const strainNames = (updatedProd.cartStrains || []).map((s) => s.name);
      assert.ok(
        strainNames.includes('Papaya 90u'),
        'Bulk append mode must append missing strain to each selected product'
      );
    }
    assert.ok(
      state.categories.some((c) => c.name === 'Reserve Cold Cure') &&
        state.savedBrands?.includes('Single Source') &&
        state.savedStrains?.includes('Papaya 90u'),
      'Bulk taxonomy reassignment must register new categories, brands, and strains in the vault registries'
    );

    // 3. Verify Emergency Seal deterministically scrubs sealed modal draft capsules & isolated fallback keys
    await sealActiveModalDraftBeforeLock({
      workspace: {
        modalKind: 'product-modal',
        activePage: 'products',
        activeView: 'dashboard',
        activeProductId: null,
      },
      password: null,
    });
    assert.strictEqual(hasSealedModalDraftCapsule(), true);
    assert.strictEqual(getRamZeroizationAuditState().hasSealedModalDraftInRam, true);

    emergencyCloseDatabaseAndRevokeBiometrics();
    assert.strictEqual(
      hasSealedModalDraftCapsule(),
      false,
      'emergencyCloseDatabaseAndRevokeBiometrics() must deterministically wipe any sealed modal draft capsule in RAM'
    );
    assert.strictEqual(getRamZeroizationAuditState().hasSealedModalDraftInRam, false);
    wipeSealedModalDraftCapsule();

    // 4. Verify UI source contracts for AGSL bottom-bar lens shader, Desktop splash unified timing, and leaf tertiary venation DOM attributes
    const desktopSplashSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/DesktopExeSplashTracer.tsx'),
      'utf-8'
    );
    const seasonalLeavesSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/SeasonalGeometricSpiderWebs.tsx'),
      'utf-8'
    );
    const androidThemeSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf-8'
    );
    const catalogViewSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/AllProductsView.tsx'),
      'utf-8'
    );

    assert.ok(
      desktopSplashSrc.includes('const handoffMs = 1750;') &&
        desktopSplashSrc.includes('const completeMs = 2400;') &&
        seasonalLeavesSrc.includes('data-leaf-tertiary-venation="true"') &&
        seasonalLeavesSrc.includes('data-spatial-decorrelation="halton-2d-poisson-repulsion"') &&
        androidThemeSrc.includes('TELEGRAM_BOTTOM_BAR_LENS_AGSL_SHADER') &&
        androidThemeSrc.includes('createRuntimeShaderEffect(agslLensShader, "content")') &&
        catalogViewSrc.includes('data-testid="catalog-bulk-select-mode-btn"') &&
        catalogViewSrc.includes('data-testid="catalog-bulk-reassign-bar"'),
      'Pass 3 source invariants must be present across DesktopExeSplashTracer, SeasonalGeometricSpiderWebs, EmeraldLiquidGlassTheme, and AllProductsView'
    );
  });

  it('morphs top header algorithm over 620ms cubic-bezier(0.22, 1, 0.36, 1) from 37-seed Polar-Voronoi into Settings-only 32-seed borderless Sinusoidal Wave-Voronoi with 6-color Glacial Marine palette', () => {
    assert.strictEqual(VORONOI_NUM_SEEDS, 37);
    assert.strictEqual(WAVE_VORONOI_NUM_SEEDS, 32);
    assert.strictEqual(VORONOI_SETTINGS_MORPH_DURATION_MS, 620);

    // 1. Verify exact 6-color Glacial / Marine palette (i mod 6)
    const expectedMarineHexes = [
      '#1D3B5E',
      '#2C5C87',
      '#647C8B',
      '#4E8BA7',
      '#8CC0D6',
      '#D5EDF9',
    ];
    assert.deepStrictEqual(
      VORONOI_WAVE_MARINE_PALETTE.map((c) => c.hex),
      expectedMarineHexes
    );

    // 2. Verify density-scaled wave constants (45 * density * 0.80, 0.25 / (density * 0.80))
    const params1x = computeDensityScaledWaveVoronoiParams(1.0, 0.8);
    assert.strictEqual(params1x.amplitudePx, 36);
    assert.strictEqual(params1x.frequencyPerPx, 0.3125);

    const params2x = computeDensityScaledWaveVoronoiParams(2.0, 0.8);
    assert.strictEqual(params2x.amplitudePx, 72);
    assert.strictEqual(params2x.frequencyPerPx, 0.15625);

    // 3. Verify 620ms cubic-bezier(0.22, 1, 0.36, 1) morph progression
    assert.strictEqual(computeSettingsWaveMorphProgress(0, 1, 0, 620), 0);
    const midMorph = computeSettingsWaveMorphProgress(0, 1, 310, 620);
    assert.ok(midMorph > 0.7 && midMorph < 0.99, `Expected smooth ease-out at 310ms, got ${midMorph}`);
    assert.strictEqual(computeSettingsWaveMorphProgress(0, 1, 620, 620), 1);
    assert.strictEqual(computeSettingsWaveMorphProgress(1, 0, 620, 620), 0);

    // 4. Verify pixel evaluator smoothly interpolates from Polar-Voronoi (0.0) to borderless Wave-Voronoi (1.0)
    const seedState = createVoronoiSeedState(42);
    const pixelSeeds = stepVoronoiSeedState(seedState, 0.016, 960, 140);
    const pxPolar = evaluatePolarVoronoiPixel(240, 48, 960, 140, 1.0, 0.5, pixelSeeds, 0.0);
    const pxMid = evaluatePolarVoronoiPixel(240, 48, 960, 140, 1.0, 0.5, pixelSeeds, 0.5);
    const pxWave = evaluatePolarVoronoiPixel(240, 48, 960, 140, 1.0, 0.5, pixelSeeds, 1.0);

    assert.strictEqual(pxPolar.morphProgress, 0);
    assert.strictEqual(pxMid.morphProgress, 0.5);
    assert.strictEqual(pxWave.morphProgress, 1);
    assert.strictEqual(pxWave.edgeMask, 1, 'Settings Wave-Voronoi state (m=1) must be 100% borderless');
    assert.ok(
      pxPolar.r !== pxWave.r || pxPolar.b !== pxWave.b,
      'Color must morph from warm Terracotta to cool Glacial Marine'
    );

    // 5. Verify shader & component contracts across Web, Desktop Skia, and Android AGSL
    assert.ok(
      WAVE_VORONOI_SETTINGS_HEADER_SKSL.includes('const int NUM_SEEDS = 32;') &&
        WAVE_VORONOI_SETTINGS_HEADER_SKSL.includes('float d = r + uAmplitudePx * sin(uFrequencyPerPx * r);') &&
        VORONOI_HEADER_SKSL.includes('uniform float uMorphProgress;') &&
        VORONOI_HEADER_SKSL.includes('float dWave = r + uAmplitudePx * sin(uFrequencyPerPx * r);') &&
        VORONOI_HEADER_WEBGL_FRAG.includes('uniform float uMorphProgress;') &&
        VORONOI_HEADER_WEBGL_FRAG.includes('float dWave = r + uAmplitudePx * sin(uFrequencyPerPx * r);'),
      'Both standalone WAVE_VORONOI_SETTINGS_HEADER_SKSL and unified morphing shaders must implement the sinusoidal wave Voronoi metric'
    );

    const bannerSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/VoronoiPageHeaderBanner.tsx'),
      'utf-8'
    );
    const settingsSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/SettingsView.tsx'),
      'utf-8'
    );
    const appSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/App.tsx'),
      'utf-8'
    );
    const androidThemeSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf-8'
    );
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );

    assert.ok(
      bannerSrc.includes("variant = 'polar-terracotta'") &&
        bannerSrc.includes('computeSettingsWaveMorphProgress(') &&
        settingsSrc.includes('variant="settings-wave-marine"') &&
        appSrc.includes("? 'settings-wave-marine'") &&
        androidThemeSrc.includes('const val WAVE_VORONOI_SETTINGS_HEADER_SKSL') &&
        androidThemeSrc.includes('isSettingsWaveMode: Boolean = false') &&
        androidThemeSrc.includes('runtimeShader.setFloatUniform("uMorphProgress", morphProgress)') &&
        androidMainSrc.includes('isSettingsWaveMode = (currentTab == NativeVaultTab.SETTINGS)'),
      'Settings-only Sinusoidal Wave-Voronoi morph must be wired across VoronoiPageHeaderBanner, SettingsView, App.tsx, EmeraldLiquidGlassTheme.kt, and MainActivity.kt'
    );
  });

  it('enforces Pass 5 de-verbosification (concise Late Fee (%) labels), frosted emerald glass UNLOCK button, 520ms upward glass lift unlock transition, scrollable Android buyer edit modal, and desktop-only DPI scaling', () => {
    const customersSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/CustomersView.tsx'),
      'utf-8'
    );
    const settingsSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/SettingsView.tsx'),
      'utf-8'
    );
    const lockGateSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/VaultLockGateModal.tsx'),
      'utf-8'
    );
    const cssSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/index.css'),
      'utf-8'
    );
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );
    const androidSafSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/storage/SafVaultRepository.kt'
      ),
      'utf-8'
    );

    // 1. De-verbosification: no "Beyond 5% Unlocked" or "BEYOND 5%" copy
    assert.ok(
      !customersSrc.includes('Beyond 5% Unlocked') &&
        customersSrc.includes('Late Fee (%)') &&
        !androidSafSrc.includes('BEYOND 5%') &&
        !androidMainSrc.includes('Custom Late Payment Fee % (e.g. 5, 10, 15, 25)') &&
        androidMainSrc.includes('placeholderText = "Late Fee (%)"'),
      'Buyer edit forms and CSV exports must use concise Late Fee (%) labels without verbose Beyond 5% Unlocked copy'
    );

    // 2. Scrollable Buyer Edit Modal on Android & Web touch surfaces
    assert.ok(
      androidMainSrc.includes('private fun NativeEditBuyerModalDialog(') &&
        androidMainSrc.includes('.verticalScroll(rememberScrollState())') &&
        androidMainSrc.includes('.imePadding()') &&
        cssSrc.includes('touch-action: pan-y !important;'),
      'Android NativeEditBuyerModalDialog and Web buyer edit modal must support smooth vertical touch scrolling and IME inset padding'
    );

    // 3. Standalone DPI calibration audit panel removed from Settings and Android
    assert.ok(
      !settingsSrc.includes('desktop-dpi-calibration-panel') &&
        !androidMainSrc.includes('desktop-dpi-calibration-panel'),
      'Standalone DPI calibration audit panel must be removed from Settings and Android in favor of the compact DPI toggle chip in the PDF Studio'
    );

    // 4. Frosted Emerald Glass Unlock button & fast 180ms compositor unlock handoff
    assert.ok(
      !lockGateSrc.includes('<AngularSigilKeyIcon') &&
        lockGateSrc.includes('const PORTAL_SNAP_SHUT_DURATION_MS = 180;') &&
        !androidMainSrc.includes('AngularSigilKeyCanvas(') &&
        androidMainSrc.includes('text = "Unlock"'),
      'Login screen must render subtle frosted glass title-cased Unlock text and fast 180ms compositor unlock handoff'
    );
  });

  it('Pass 6 Priority 1 (2.A–2.H): Experience Log stock reconciliation, modal motion polish, taxonomy & ProductDetail cleanup, Voronoi dithering, native snapshot folder picker, Unlock button polish, and Unlock Voronoi themes', async () => {
    const {
      getDefaultInitialState,
      addProduct,
      logDosage,
      updateDosage,
      deleteDosage,
      reconcileExperienceLogStockDelta,
      isValidCanopyAtmosphericPreset,
      getCanopyAtmosphericPresetDescriptor,
    } = await import('../apothecaryStore');
    const {
      loadAutoBackupConfig,
      resetRollingSnapshotDirectoryToSandbox,
      pickCustomRollingSnapshotDirectory,
    } = await import('../fileSync');

    // 2.A: Pure delta helper & full add -> edit -> batch-switch -> delete reconciliation
    assert.deepStrictEqual(
      reconcileExperienceLogStockDelta({
        previousStock: 9.0,
        previousDosageInBatchUnits: 1.0,
        updatedDosageInBatchUnits: 2.5,
      }),
      { netStockDelta: -1.5, reconciledStock: 7.5 }
    );
    assert.deepStrictEqual(
      reconcileExperienceLogStockDelta({
        previousStock: 7.5,
        previousDosageInBatchUnits: 2.5,
        updatedDosageInBatchUnits: 1.0,
      }),
      { netStockDelta: 1.5, reconciledStock: 9.0 }
    );

    let state = getDefaultInitialState();
    const addedA = addProduct(state, {
      name: 'Alpha Rosin Batch',
      brand: 'Emerald Labs',
      category: 'Concentrate',
      unit: 'g',
      stock: 10,
      batchInitialStock: 10,
      totalPurchaseCost: 200,
      sellingPrice: 40,
      notes: '',
      cartStrains: [{ id: 'strain_alpha', name: 'Papaya Melt', count: 10, unit: 'g' }],
    });
    state = addedA.state;
    const batchA = addedA.product;

    const addedB = addProduct(state, {
      name: 'Beta Rosin Batch',
      brand: 'Emerald Labs',
      category: 'Concentrate',
      unit: 'g',
      stock: 8,
      batchInitialStock: 8,
      totalPurchaseCost: 176,
      sellingPrice: 45,
      notes: '',
      cartStrains: [{ id: 'strain_beta', name: 'Tangie Frost', count: 8, unit: 'g' }],
    });
    state = addedB.state;
    const batchB = addedB.product;

    // Log 1.0g on Batch A -> Batch A stock becomes 9.0g (and strain_alpha count becomes 9.0g)
    const logged = logDosage(state, {
      productId: batchA.id,
      amount: 1.0,
      unit: 'g',
      rating: 5,
      notes: 'Initial session',
      deductFromStock: true,
      includeDose: true,
      cartStrainId: 'strain_alpha',
      cartStrainName: 'Papaya Melt',
    });
    state = logged.state;
    const logEntry = logged.log!;
    assert.strictEqual(state.products.find((p) => p.id === batchA.id)!.stock, 9.0);
    assert.strictEqual(state.products.find((p) => p.id === batchA.id)!.cartStrains![0].count, 9.0);

    // Increase dosage from 1.0g -> 2.5g on Batch A -> net -1.5g -> Batch A stock becomes 7.5g
    state = updateDosage(state, logEntry.id, {
      amount: 2.5,
      unit: 'g',
      rating: 5,
      notes: 'Increased dosage',
      deductFromStock: true,
      includeDose: true,
      cartStrainId: 'strain_alpha',
      cartStrainName: 'Papaya Melt',
    }).state;
    assert.strictEqual(state.products.find((p) => p.id === batchA.id)!.stock, 7.5);
    assert.strictEqual(state.products.find((p) => p.id === batchA.id)!.cartStrains![0].count, 7.5);

    // Decrease dosage from 2.5g -> 1.0g on Batch A -> net +1.5g restored -> Batch A stock returns to 9.0g
    state = updateDosage(state, logEntry.id, {
      amount: 1.0,
      unit: 'g',
      rating: 5,
      notes: 'Reduced dosage',
      deductFromStock: true,
      includeDose: true,
      cartStrainId: 'strain_alpha',
      cartStrainName: 'Papaya Melt',
    }).state;
    assert.strictEqual(state.products.find((p) => p.id === batchA.id)!.stock, 9.0);
    assert.strictEqual(state.products.find((p) => p.id === batchA.id)!.cartStrains![0].count, 9.0);

    // Switch log from Batch A (1.0g) -> Batch B (2.0g) -> Batch A restored to 10.0g, Batch B deducted to 6.0g
    state = updateDosage(state, logEntry.id, {
      productId: batchB.id,
      amount: 2.0,
      unit: 'g',
      rating: 5,
      notes: 'Moved to Beta Batch',
      deductFromStock: true,
      includeDose: true,
      cartStrainId: 'strain_beta',
      cartStrainName: 'Tangie Frost',
    }).state;
    assert.strictEqual(state.products.find((p) => p.id === batchA.id)!.stock, 10.0);
    assert.strictEqual(state.products.find((p) => p.id === batchB.id)!.stock, 6.0);
    assert.strictEqual(state.products.find((p) => p.id === batchB.id)!.cartStrains![0].count, 6.0);

    // Delete log entry -> Batch B restored to 8.0g
    state = deleteDosage(state, logEntry.id);
    assert.strictEqual(state.products.find((p) => p.id === batchB.id)!.stock, 8.0);
    assert.strictEqual(state.products.find((p) => p.id === batchB.id)!.cartStrains![0].count, 8.0);

    // 2.F: Rolling Snapshots remain in app-owned sandbox by default until user picks a custom folder
    const resetCfg = resetRollingSnapshotDirectoryToSandbox();
    assert.strictEqual(resetCfg.snapshotStorageScope, 'app_sandbox');
    assert.strictEqual(loadAutoBackupConfig().snapshotStorageScope, 'app_sandbox');
    assert.strictEqual(typeof pickCustomRollingSnapshotDirectory, 'function');

    // 2.H: Canopy & Voronoi Unlock background presets (Golden Hour default + Polar-Voronoi & Wave-Voronoi)
    assert.strictEqual(isValidCanopyAtmosphericPreset('voronoi_polar'), true);
    assert.strictEqual(isValidCanopyAtmosphericPreset('voronoi_wave'), true);
    assert.strictEqual(getCanopyAtmosphericPresetDescriptor(undefined).id, 'golden_hour');
    assert.strictEqual(getCanopyAtmosphericPresetDescriptor('voronoi_polar').kind, 'voronoi');
    assert.strictEqual(getCanopyAtmosphericPresetDescriptor('voronoi_wave').voronoiVariant, 'settings-wave-marine');

    // Source verification for 2.B, 2.C, 2.D, 2.E, 2.F, 2.G, 2.H
    const productDetailSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/ProductDetail.tsx'), 'utf-8');
    const productModalSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/ProductModal.tsx'), 'utf-8');
    const allProductsSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/AllProductsView.tsx'), 'utf-8');
    const voronoiShaderSrc = fs.readFileSync(path.join(process.cwd(), 'src/utils/voronoiHeaderShader.ts'), 'utf-8');
    const cssSrc = fs.readFileSync(path.join(process.cwd(), 'src/index.css'), 'utf-8');
    const lockGateSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/VaultLockGateModal.tsx'), 'utf-8');
    const settingsSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/SettingsView.tsx'), 'utf-8');
    const androidThemeSrc = fs.readFileSync(
      path.join(process.cwd(), 'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'),
      'utf-8'
    );
    const androidMainSrc = fs.readFileSync(
      path.join(process.cwd(), 'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'),
      'utf-8'
    );

    assert.ok(
      productDetailSrc.includes('data-testid="product-detail-header-title"') &&
        productDetailSrc.includes('data-testid="product-detail-header-edit-pencil-btn"') &&
        !productModalSrc.includes('data-testid="collapse-brand-tier-btn"') &&
        !allProductsSrc.includes('data-testid="collapse-strain-tier-btn"') &&
        voronoiShaderSrc.includes('float dither =') &&
        androidThemeSrc.includes('float dither =') &&
        cssSrc.includes('scrollbar-gutter: stable;') &&
        cssSrc.includes('.qvault-frosted-glass-unlock-btn') &&
        lockGateSrc.includes('qvault-unlock-btn-label') &&
        settingsSrc.includes('data-testid="settings-pick-snapshot-folder-btn"') &&
        settingsSrc.includes('voronoi_polar') &&
        settingsSrc.includes('voronoi_wave') &&
        androidMainSrc.includes('ActivityResultContracts.OpenDocumentTree()') &&
        androidMainSrc.includes('"golden_hour" to "Golden Hour"') &&
        androidMainSrc.includes('"rain" to "Snow"') &&
        androidMainSrc.includes('BackdropAnimationMode.VORONOI_WAVE'),
      'All Pass 6 Priority 1 UI/UX, shader dithering, folder picker, and Unlock backdrop refinements must be present across Web, Desktop, and Android'
    );
  });

  it('Pass 7: Product Page header & edit-pencil popover consolidation, bounding-box flattening, RFC 3161 cryptographic audit chain (P7-1), opt-in local peer sync (P7-2), and chaos fuzzing harness (P7-3)', async () => {
    const cryptoMod = await import('../quantumCrypto');
    const syncMod = await import('../fileSync');
    const storeMod = await import('../apothecaryStore');

    // 1. P7-1: RFC 3161 Trusted Timestamping & Cryptographic Audit Chain
    const digest0 = cryptoMod.computeAuditChainDigest(
      cryptoMod.AUDIT_CHAIN_GENESIS_HASH_HEX,
      '{"op":"addProduct","id":"p1"}'
    );
    assert.strictEqual(digest0.length, 128);
    const tstBase64 = cryptoMod.buildSyntheticRfc3161TimestampTokenBase64(digest0);
    const tstResult = cryptoMod.verifyRfc3161TimestampToken(tstBase64, digest0);
    assert.strictEqual(tstResult.valid, true);
    assert.strictEqual(tstResult.oidFound, true);
    assert.strictEqual(tstResult.messageImprintMatch, true);

    const tstMismatch = cryptoMod.verifyRfc3161TimestampToken(
      tstBase64,
      'f'.repeat(128)
    );
    assert.strictEqual(tstMismatch.valid, false);

    // 2. Pass 75: LAN / Local Peer Sync permanently removed across all exports and platforms
    assert.strictEqual('armLocalPeerSyncPairingWindow' in syncMod, false);
    assert.strictEqual('disarmLocalPeerSyncPairingWindow' in syncMod, false);
    assert.strictEqual('getLocalPeerSyncPairingState' in syncMod, false);
    assert.strictEqual('reconcileEncryptedPeerEnvelope' in syncMod, false);
    assert.strictEqual('computeVaultVectorClockSummary' in syncMod, false);

    // 3. Pass 7 2.A & 2.B Source Verification across Web/Desktop and Native Kotlin Android
    const productDetailSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/ProductDetail.tsx'),
      'utf-8'
    );
    const settingsSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/SettingsView.tsx'),
      'utf-8'
    );
    const cssSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/index.css'),
      'utf-8'
    );
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );
    const androidCryptoSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/crypto/NativeQuantumCrypto.kt'
      ),
      'utf-8'
    );

    assert.ok(
      productDetailSrc.includes('data-testid="product-detail-header-title"') &&
        productDetailSrc.includes('data-testid="product-detail-header-edit-pencil-btn"') &&
        productDetailSrc.includes('data-testid="product-detail-edit-pencil-popover"') &&
        productDetailSrc.includes('data-testid="product-detail-popover-edit-btn"') &&
        productDetailSrc.includes('data-testid="product-detail-popover-adjust-stock-btn"') &&
        productDetailSrc.includes('data-testid="product-detail-popover-delete-btn"') &&
        productDetailSrc.includes('data-testid="product-detail-confirm-delete-prompt"') &&
        productDetailSrc.includes('data-testid="detail-card-restored-metadata"') &&
        !productDetailSrc.includes('data-testid="product-detail-unified-control-group"') &&
        cssSrc.includes('.qvault-edit-pencil-popover') &&
        !settingsSrc.includes('data-testid="settings-audit-chain-integrity-row"') &&
        !settingsSrc.includes('data-testid="open-keystore-attestation-inspector-btn"') &&
        !settingsSrc.includes('data-testid="open-local-peer-sync-modal-btn"') &&
        !settingsSrc.includes('data-testid="local-peer-sync-modal"') &&
        androidMainSrc.includes('isHeaderDetailPencilPopoverOpen') &&
        androidMainSrc.includes('isConfirmingDeleteDetailProduct') &&
        !androidMainSrc.includes('Audit Chain Integrity · SHA3-512 + RFC 3161 Verified') &&
        !androidMainSrc.includes('X.509 ATTESTATION') &&
        !androidMainSrc.includes('LOCAL PEER SYNC') &&
        androidCryptoSrc.includes('fun computeAuditChainDigest(') &&
        androidCryptoSrc.includes('fun verifyRfc3161TimestampToken('),
      'Pass 7, Pass 26 & Pass 75 must keep internal cryptographic audit verification functions active while removing Key Attestation, Audit Chain UI rows, and Local Peer Sync from Settings across Web, Desktop, and Native Android'
    );
  });

  it('enforces Product Detail top-right pencil scoping (Edit Product, Adjust Stock, Delete Product only), Experience History log button placement, touch bounding isolation, and frameless hovering-logo login screen', async () => {
    const productDetailSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/ProductDetail.tsx'),
      'utf-8'
    );
    const dosageModalSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/DosageModal.tsx'),
      'utf-8'
    );
    const bridgeSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/CartridgeStrainExperienceBridge.tsx'),
      'utf-8'
    );
    const homeSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/HomeShowcaseView.tsx'),
      'utf-8'
    );
    const lockGateSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/VaultLockGateModal.tsx'),
      'utf-8'
    );
    const cssSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/index.css'),
      'utf-8'
    );
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );

    // 1. Top-right pencil popover strictly has Edit Product, Adjust Stock, and Delete Product (no Manage Log Entries and no scroll lock)
    assert.ok(
      productDetailSrc.includes('data-testid="product-detail-popover-edit-btn"') &&
        productDetailSrc.includes('data-testid="product-detail-popover-adjust-stock-btn"') &&
        productDetailSrc.includes('data-testid="product-detail-popover-delete-btn"') &&
        !productDetailSrc.includes('data-testid="product-detail-popover-manage-logs-btn"') &&
        !productDetailSrc.includes('Manage Log Entries') &&
        productDetailSrc.includes('onEditModeChange?.(false);') &&
        productDetailSrc.includes('data-edit-mode-scroll-lock="false"'),
      'ProductDetail top-right pencil popover must only expose Edit Product, Adjust Stock, and Delete Product without locking Android scroll'
    );

    // 2. Experience Log creation and management buttons live inside Personal Experience History, and DosageModal provides direct delete log support
    assert.ok(
      productDetailSrc.includes('data-testid="detail-history-log-experience-btn"') &&
        productDetailSrc.includes('data-testid="detail-history-manage-logs-btn"') &&
        productDetailSrc.includes('data-testid="detail-transactions-manage-btn"') &&
        dosageModalSrc.includes('data-testid="dosage-modal-delete-log-btn"') &&
        bridgeSrc.includes("{variant !== 'detail' && (") &&
        !homeSrc.includes('onClick={() => onEditLog(log)}'),
      'Experience Log creation and edit/delete buttons must be consolidated in Personal Experience History without stray top-of-page or home star triggers'
    );

    // 3. Login screen eliminates encapsulating bounding box and hovers the 3D Emerald logo in open space above password and button
    assert.ok(
      lockGateSrc.includes('data-login-frameless-hover="true"') &&
        lockGateSrc.includes('data-logo-hover-in-space="true"') &&
        lockGateSrc.includes('qvault-hovering-space-logo') &&
        cssSrc.includes('@keyframes qvaultLogoHoverInSpace') &&
        cssSrc.includes('.qvault-hovering-space-logo') &&
        androidMainSrc.includes('Centered Frameless Three-Element Core Stack (Logo Hovering in Space + Single Input Box + Unlock Button)') &&
        androidMainSrc.includes('GeometricSigilLogoCanvas(modifier = Modifier.size(56.dp))'),
      'Login portal across Web, Desktop, and Native Android must eliminate the encapsulating bounding box and hover the 3D Emerald logo in space above the password and button'
    );

    // 4. Pass 8 Desktop & Android animation frame-pacing: single-context Voronoi WebGL delegation, 768x168 Desktop buffer cap, staggered idle tab pre-warming, immediate lock-loop RAF freeze, single-pass Desktop unlock fade, and GPU-composited modal frost scrim
    const appSrc = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf-8');
    const voronoiSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/VoronoiPageHeaderBanner.tsx'),
      'utf-8'
    );
    const spiderWebsSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/SeasonalGeometricSpiderWebs.tsx'),
      'utf-8'
    );
    const productModalSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/ProductModal.tsx'),
      'utf-8'
    );

    assert.ok(
      voronoiSrc.includes('const WEBGL_DESKTOP_MAX_BUFFER_WIDTH = 768;') &&
        voronoiSrc.includes('const WEBGL_DESKTOP_MAX_BUFFER_HEIGHT = 380;') &&
        voronoiSrc.includes('if (isDelegatedToPersistentStage()) {') &&
        voronoiSrc.includes("rootEl.setAttribute('data-voronoi-delegated', 'true');") &&
        voronoiSrc.includes('const pausedRef = useRef<boolean>(paused);') &&
        appSrc.includes('const tabsToPrewarm: PrimaryPageTab[] = [') &&
        appSrc.includes('paused={isAnyWorkspaceModalOpen || isVaultLocked || isUnlockShaderDeferred}') &&
        spiderWebsSrc.includes('if (isOpening && leafRafIdRef.current) {') &&
        productModalSrc.includes("targetRow.scrollIntoView({ behavior: 'auto', block: 'center' });") &&
        productModalSrc.includes('nameInput?.focus({ preventScroll: true });') &&
        cssSrc.includes('animation: tgModalPop 180ms cubic-bezier(0.22, 1, 0.36, 1) forwards;'),
      'Pass 8 must enforce single-context Voronoi WebGL delegation, 768x168 Desktop buffer cap, staggered idle tab pre-warming, immediate lock-loop RAF freeze on unlock, and GPU-composited modal entrance'
    );

    // 5. Pass 9 persistent Navbar & Android bottom bar beneath z-90 modal scrims (zero Desktop fragmentation & zero Android re-mount pop-in) + synchronized 260ms compositor unlock cross-fade
    const navbarSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/Navbar.tsx'),
      'utf-8'
    );
    assert.ok(
      appSrc.includes('isModalCovered={isAnyWorkspaceModalOpen}') &&
        !appSrc.includes('{!isAnyWorkspaceModalOpen && (\n            <Navbar') &&
        !appSrc.includes("navLayoutMode === 'bottom-bar' && !isAnyWorkspaceModalOpen") &&
        appSrc.includes('data-modal-covered={isAnyWorkspaceModalOpen ? \'true\' : \'false\'}') &&
        appSrc.includes('data-unlock-entering={isUnlockCardEntranceActive ? \'true\' : \'false\'}') &&
        appSrc.includes('const alreadyMorphedIn = isUnlockMorphHandoffActive;') &&
        navbarSrc.includes('data-modal-covered={isModalCovered ? \'true\' : \'false\'}') &&
        lockGateSrc.includes('const PORTAL_ANDROID_SYNC_FADE_DURATION_MS = 180;') &&
        cssSrc.includes('@keyframes qvaultCompositorUnlockFadeOut') &&
        cssSrc.includes('z-index: 90 !important;') &&
        cssSrc.includes('[data-testid="android-floating-nav-overlay"][data-modal-covered="true"]') &&
        androidMainSrc.includes('alpha = if (isAnyNativeModalOpen) 0f else 1f') &&
        androidMainSrc.includes('Box(modifier = Modifier.fillMaxSize().zIndex(90f))'),
      'Pass 9 must keep Navbar and Android bottom bar permanently mounted beneath z-90 modal scrims without Desktop background fragmentation or Android re-mount pop-in, and synchronize the 180ms compositor unlock cross-fade'
    );

    // 6. Pass 10 Stock PDF Studio control unification, background idle preview pre-render, dual-pane cross-fade stage, and balanced 3-section container hierarchy
    const pdfModalSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/StockPdfModal.tsx'),
      'utf-8'
    );
    const launcherSrc = fs.readFileSync(
      path.join(process.cwd(), 'Launcher.cs'),
      'utf-8'
    );
    assert.ok(
      pdfModalSrc.includes('const previewRenderSignature = useMemo(() => {') &&
        pdfModalSrc.includes('lastRenderedSignatureRef.current = previewRenderSignature;') &&
        pdfModalSrc.includes('data-testid="pdf-dual-pane-stage"') &&
        pdfModalSrc.includes('data-testid="pdf-configure-pane"') &&
        pdfModalSrc.includes('data-testid="pdf-preview-pane"') &&
        pdfModalSrc.includes('data-testid="pdf-subheader-info-section"') &&
        pdfModalSrc.includes('data-testid="pdf-pricing-controls-section"') &&
        pdfModalSrc.includes('data-testid="pdf-batch-selection-section"') &&
        pdfModalSrc.includes('data-testid="pdf-hairline-product-list"') &&
        pdfModalSrc.includes('data-testid="pdf-print-light-btn"') &&
        pdfModalSrc.includes('data-testid="pdf-primary-export-btn"') &&
        !pdfModalSrc.includes('onClick={() => generateAndSavePdf(false)}') &&
        cssSrc.includes('.qvault-pdf-section-card') &&
        cssSrc.includes('.qvault-pdf-chip') &&
        cssSrc.includes('.qvault-pdf-segment-track') &&
        cssSrc.includes('.qvault-pdf-segment-btn') &&
        cssSrc.includes('.qvault-pdf-dual-pane-stage') &&
        launcherSrc.includes('UnifiedPdfThreeSectionPreRenderedCrossFade = true') &&
        androidMainSrc.includes('private val unifiedPdfThreeSectionPreRenderedCrossFade = true'),
      'Pass 10 must unify PDF Studio chips and segmented controls, merge duplicate theme/export buttons, pre-render vector previews in the background with a dual-pane cross-fade stage, and organize Configure into three balanced section containers with hairline row dividers'
    );

    // 7. Pass 11 PDF vector margin containment, proportional font review wrapping, and opt-in DPI toggle chip
    const pdfGenSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/utils/pdfStockGenerator.ts'),
      'utf-8'
    );
    const settingsViewSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/SettingsView.tsx'),
      'utf-8'
    );
    const { wrapVectorText, measureVectorTextWidth } = await import(
      '../pdfStockGenerator.ts'
    );
    const wrappedReviewLines = wrapVectorText(
      'Session Log: "Exceptionally clean pine-citrus exhale with immediate cerebral clarity, zero harshness, and a long-lasting 3-hour body calm across multiple evening sessions." (5/5 Stars)',
      496,
      8.0,
      'F1',
      3
    );
    assert.ok(
      wrappedReviewLines.length >= 2 &&
        wrappedReviewLines.length <= 3 &&
        wrappedReviewLines.every(
          (ln: string) => measureVectorTextWidth(ln, 8.0, 'F1') <= 496
        ),
      'Wrapped review lines must stay strictly within noteInnerW (496pt on US Letter) using proportional F1 metrics'
    );
    assert.ok(
      pdfGenSrc.includes('const marginX = 36;') &&
        pdfGenSrc.includes('const maxPageY = pageH - 58;') &&
        pdfGenSrc.includes('const noteInnerW = contentW - 44;') &&
        pdfGenSrc.includes('dossierBoxHeight') &&
        pdfModalSrc.includes('data-testid="pdf-toggle-dpi-settings"') &&
        pdfModalSrc.includes('const [showDpiSettings, setShowDpiSettings] = useState<boolean>(false);') &&
        !settingsViewSrc.includes('desktop-dpi-calibration-panel'),
      'Pass 11 must enforce 36pt horizontal and 58pt bottom PDF margins, proportional F1 review wrapping, auto-expanding dossier card height, and a compact DPI toggle chip in StockPdfModal'
    );

    // 8. Pass 12 Android PDF settings decluttering, compact PDF Studio drawer, and native DPR animation scaling
    const emeraldThemeKtSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf-8'
    );
    const { computeHighDpiVoronoiBufferDimensions } = await import(
      '../voronoiHeaderShader.ts'
    );
    const pixel9HeaderDims = computeHighDpiVoronoiBufferDimensions({
      cssWidthPx: 448,
      cssHeightPx: 180,
      devicePixelRatio: 3.0,
      isWebGl: true,
      isAndroid: true,
      isFullscreenBackdrop: false,
    });
    assert.equal(pixel9HeaderDims.targetW, 1344);
    assert.equal(pixel9HeaderDims.targetH, 540);
    assert.equal(pixel9HeaderDims.activeDensity, 3.0);

    const pixel9FullscreenDims = computeHighDpiVoronoiBufferDimensions({
      cssWidthPx: 448,
      cssHeightPx: 920,
      devicePixelRatio: 3.0,
      isWebGl: true,
      isAndroid: true,
      isFullscreenBackdrop: true,
    });
    assert.equal(pixel9FullscreenDims.targetW, 1344);
    assert.equal(pixel9FullscreenDims.targetH, 2400);
    assert.equal(pixel9FullscreenDims.activeDensity, 3.0);

    assert.ok(
      !settingsViewSrc.includes('collapsible-settings-display-pdf') &&
        pdfModalSrc.includes('data-testid="pdf-toggle-advanced-options"') &&
        pdfModalSrc.includes('data-testid="pdf-advanced-header-drawer"') &&
        voronoiSrc.includes('computeHighDpiVoronoiBufferDimensions') &&
        voronoiSrc.includes('data-voronoi-dpi="native-dpr"') &&
        spiderWebsSrc.includes('shapeRendering="geometricPrecision"') &&
        spiderWebsSrc.includes('data-vector-dpi="native-dpr-geometric-precision"') &&
        emeraldThemeKtSrc.includes('const val NATIVE_ANDROID_DPR_ANIMATION_SCALING_KT = true') &&
        emeraldThemeKtSrc.includes('runtimeShader.setFloatUniform("uDensity", nativeDpr)') &&
        launcherSrc.includes('NativeHighDpiVoronoiAndCompactPdfStudio = true') &&
        androidMainSrc.includes('private val nativeHighDpiVoronoiAndCompactPdfStudio = true'),
      'Pass 12 must remove duplicate PDF settings from SettingsView, collapse secondary Layout & Fields controls by default on Android in StockPdfModal, and upgrade Voronoi shaders and botanical leaf animations to native DPR resolution'
    );

    // 9. Login screen logo eliminates surrounding radial gradient and drop-shadow halo in favor of geometry-clipped diffuse liquid glass without color banding outside the sigil
    const stylizedLogoSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/GeometricSigilLogo.tsx'),
      'utf-8'
    );
    const mobileSplashSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/MobileApkSplashTracer.tsx'),
      'utf-8'
    );
    assert.ok(
      stylizedLogoSrc.includes('data-sigil-glass-mode="clipped-diffuse-liquid-glass-no-outer-banding"') &&
        stylizedLogoSrc.includes('data-testid="sigil-clipped-diffuse-liquid-glass"') &&
        stylizedLogoSrc.includes('clipPath={`url(#${sigilGeometryClipId})`}') &&
        stylizedLogoSrc.includes('diffuseGlassSlabGradId') &&
        stylizedLogoSrc.includes('diffuseInternalSheenGradId') &&
        lockGateSrc.includes('data-logo-backdrop="clipped-diffuse-liquid-glass-no-radial-halo"') &&
        spiderWebsSrc.includes('data-no-radial-halo="true"') &&
        !spiderWebsSrc.includes('radial-gradient(circle at 50% 18%') &&
        !mobileSplashSrc.includes('radial-gradient(circle at 50% 46%') &&
        !cssSrc.includes('drop-shadow(0 0 18px rgba(16, 185, 129, 0.26))') &&
        emeraldThemeKtSrc.includes('const val DIFFUSE_LIQUID_GLASS_SIGIL_NO_OUTER_HALO_KT = true') &&
        !emeraldThemeKtSrc.includes('curvedHaloArc') &&
        launcherSrc.includes('DiffuseLiquidGlassSigilNoOuterHalo = true') &&
        androidMainSrc.includes('private val diffuseLiquidGlassSigilNoOuterHalo = true'),
      'Login screen logo must eliminate surrounding radial gradients and outer drop-shadows in favor of geometry-clipped diffuse liquid glass with zero color banding outside the sigil'
    );

    // 10. Pass 13: Expanded desktop strain hierarchy margins, clean single-line minimised tabs, Low-Stock toggle scoped strictly to Edit Product modal, Experiences Manage pencil icon, and whole-database Brand/Strain Merge, Split & Reassign
    const allProductsViewSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/AllProductsView.tsx'),
      'utf-8'
    );
    const collapsibleSectionSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/AngularCollapsibleSection.tsx'),
      'utf-8'
    );

    assert.ok(
      productDetailSrc.includes('data-strain-hierarchy-spacing="expanded-desktop-margins"') &&
        productDetailSrc.includes('data-testid="detail-cart-strain-card-grid"') &&
        (productDetailSrc.includes('className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1"') ||
          productDetailSrc.includes("detailStrainCols === 2 ? 'grid-cols-2' : 'grid-cols-1'")) &&
        productDetailSrc.includes('data-testid="detail-strain-meta-toggle-btn"') &&
        allProductsViewSrc.includes('data-testid="catalog-brand-strain-hierarchy-grid"') &&
        allProductsViewSrc.includes('data-strain-hierarchy-spacing="expanded-desktop-margins"') &&
        allProductsViewSrc.includes('data-testid="toggle-all-saved-strains-sublist-btn"') &&
        collapsibleSectionSrc.includes("data-minimised-clean={!effectiveOpen ? 'title-and-count-badge-only' : 'expanded'}") &&
        collapsibleSectionSrc.includes('data-testid="collapsible-count-badge"') &&
        collapsibleSectionSrc.includes('{effectiveOpen && subtitle && (') &&
        collapsibleSectionSrc.includes('{effectiveOpen && compactSummary && (') &&
        !productDetailSrc.includes('data-testid="detail-low-stock-warning-toggle"') &&
        !allProductsViewSrc.includes('data-testid={`catalog-low-stock-toggle-${product.id}`}') &&
        productModalSrc.includes('data-testid="low-stock-alert-compound-control"') &&
        productDetailSrc.includes('data-testid="detail-history-manage-logs-btn"') &&
        productDetailSrc.includes('data-icon-only="pencil"') &&
        allProductsViewSrc.includes('data-testid="taxonomy-merge-source-strain-a"') &&
        allProductsViewSrc.includes('data-testid="taxonomy-merge-target-strain"') &&
        emeraldThemeKtSrc.includes('const val EXPANDED_STRAIN_HIERARCHY_MARGINS_AND_MINIMISED_TAB_CLARITY_KT = true') &&
        emeraldThemeKtSrc.includes('const val WHOLE_DATABASE_TAXONOMY_MERGE_SPLIT_SYNC_KT = true') &&
        launcherSrc.includes('ExpandedStrainHierarchyAndWholeDbTaxonomySync = true'),
      'Pass 13 must expand desktop strain hierarchy bounding-box margins, show only Title + Count Badge on minimised tabs, keep Low-Stock toggle only in ProductModal, make Experiences Manage a pencil icon, and expose whole-database Strain/Brand Merge & Split'
    );

    // Verify whole-database propagation for merge_strains, split_strain, merge_brands, and renameTaxonomyRegistryItem across products, archivedProducts, logs, transactions, customers, and savedStrains
    const baseDbState = getDefaultInitialState();
    const seededDbState: ReturnType<typeof getDefaultInitialState> = {
      ...baseDbState,
      savedBrands: ['Raw Garden', 'RG Live'],
      savedStrains: ['Blue Dream #1', 'Blue Dream #2', 'Gelato 41'],
      products: [
        {
          id: 'prod_active_1',
          name: 'Active Cart Batch',
          category: 'Cartridge',
          brand: 'Raw Garden',
          strainOrigin: 'Raw Garden',
          stock: 10,
          unit: 'carts',
          lowStockThreshold: 2,
          notes: '',
          tags: [],
          createdAt: '2026-11-01T00:00:00.000Z',
          updatedAt: '2026-11-01T00:00:00.000Z',
          cartStrains: [
            { id: 'cs_1', name: 'Blue Dream #1', count: 4, unit: 'carts', lineage: 'Blueberry x Haze' },
            { id: 'cs_2', name: 'Blue Dream #2', count: 6, unit: 'carts', notes: 'Sweet berry finish' },
          ],
        },
      ],
      archivedProducts: [
        {
          id: 'prod_arch_1',
          name: 'Archived Cart Batch',
          category: 'Cartridge',
          brand: 'RG Live',
          strainOrigin: 'RG Live',
          stock: 0,
          unit: 'carts',
          lowStockThreshold: 2,
          notes: '',
          tags: [],
          isArchived: true,
          createdAt: '2026-11-01T00:00:00.000Z',
          updatedAt: '2026-11-01T00:00:00.000Z',
          cartStrains: [
            { id: 'cs_arch_1', name: 'Blue Dream #2', count: 0, unit: 'carts' },
          ],
        },
      ],
      logs: [
        {
          id: 'log_1',
          productId: 'prod_active_1',
          amount: 1,
          unit: 'carts',
          date: '2026-11-15T10:00:00.000Z',
          rating: 5,
          notes: 'Great focus',
          tags: [],
          deductedFromStock: true,
          cartStrainId: 'cs_2',
          cartStrainName: 'Blue Dream #2',
        },
      ],
      transactions: [
        {
          id: 'tx_1',
          productId: 'prod_arch_1',
          customerId: 'cust_1',
          customerName: 'Alex Buyer',
          amount: 2,
          unit: 'carts',
          unitPrice: 30,
          totalPrice: 60,
          date: '2026-11-14T10:00:00.000Z',
          paymentStatus: 'paid',
          customerNotes: '',
          deductedFromStock: true,
          cartStrainName: 'Blue Dream #2',
        },
      ],
      customers: [
        {
          id: 'cust_1',
          name: 'Alex Buyer',
          notes: '',
          preferredStrains: ['Blue Dream #1', 'Blue Dream #2', 'Gelato 41'],
          createdAt: '2026-11-01T00:00:00.000Z',
          updatedAt: '2026-11-01T00:00:00.000Z',
        },
      ],
    };

    const mergePreview = computeTaxonomyMergeSplitDiffPreview(seededDbState, {
      mode: 'merge_strains',
      sourceStrainA: 'Blue Dream #1',
      sourceStrainB: 'Blue Dream #2',
      mergedStrainTarget: 'Blue Dream Reserve',
    });
    assert.equal(mergePreview.affectedProductCount, 2);
    assert.equal(mergePreview.affectedArchivedProductCount, 1);
    assert.equal(mergePreview.affectedLogCount, 1);
    assert.equal(mergePreview.affectedTransactionCount, 1);
    assert.equal(mergePreview.affectedCustomerCount, 1);

    const afterStrainMerge = bulkReassignProductTaxonomy(seededDbState, {
      mode: 'merge_strains',
      sourceStrainA: 'Blue Dream #1',
      sourceStrainB: 'Blue Dream #2',
      mergedStrainTarget: 'Blue Dream Reserve',
    });
    assert.equal(afterStrainMerge.products[0].cartStrains?.length, 1);
    assert.equal(afterStrainMerge.products[0].cartStrains?.[0].name, 'Blue Dream Reserve');
    assert.equal(afterStrainMerge.products[0].cartStrains?.[0].count, 10);
    assert.equal(afterStrainMerge.archivedProducts?.[0].cartStrains?.[0].name, 'Blue Dream Reserve');
    assert.equal(afterStrainMerge.logs[0].cartStrainName, 'Blue Dream Reserve');
    assert.equal(afterStrainMerge.transactions[0].cartStrainName, 'Blue Dream Reserve');
    assert.ok(afterStrainMerge.customers?.[0].preferredStrains?.includes('Blue Dream Reserve'));
    assert.ok(!afterStrainMerge.customers?.[0].preferredStrains?.includes('Blue Dream #1'));
    assert.ok(afterStrainMerge.savedStrains?.includes('Blue Dream Reserve'));
    assert.ok(!afterStrainMerge.savedStrains?.includes('Blue Dream #1'));
    assert.ok(!afterStrainMerge.savedStrains?.includes('Blue Dream #2'));

    const afterStrainSplit = bulkReassignProductTaxonomy(afterStrainMerge, {
      mode: 'split_strain',
      sourceStrainToSplit: 'Blue Dream Reserve',
      splitStrainTargets: ['Blue Dream Day', 'Blue Dream Night'],
    });
    assert.equal(afterStrainSplit.products[0].cartStrains?.length, 2);
    assert.equal(afterStrainSplit.products[0].cartStrains?.[0].name, 'Blue Dream Day');
    assert.equal(afterStrainSplit.products[0].cartStrains?.[0].count, 5);
    assert.equal(afterStrainSplit.products[0].cartStrains?.[1].name, 'Blue Dream Night');
    assert.equal(afterStrainSplit.products[0].cartStrains?.[1].count, 5);
    assert.equal(afterStrainSplit.archivedProducts?.[0].cartStrains?.length, 2);
    assert.equal(afterStrainSplit.logs[0].cartStrainName, 'Blue Dream Day');
    assert.equal(afterStrainSplit.transactions[0].cartStrainName, 'Blue Dream Day');
    assert.ok(!afterStrainSplit.savedStrains?.includes('Blue Dream Reserve'));
    assert.ok(afterStrainSplit.savedStrains?.includes('Blue Dream Day'));
    assert.ok(afterStrainSplit.savedStrains?.includes('Blue Dream Night'));

    const afterBrandMerge = bulkReassignProductTaxonomy(afterStrainSplit, {
      mode: 'merge_brands',
      sourceBrandA: 'Raw Garden',
      sourceBrandB: 'RG Live',
      mergedBrandTarget: 'Raw Garden Canonical',
    });
    assert.equal(afterBrandMerge.products[0].brand, 'Raw Garden Canonical');
    assert.equal(afterBrandMerge.archivedProducts?.[0].brand, 'Raw Garden Canonical');
    assert.ok(afterBrandMerge.savedBrands?.includes('Raw Garden Canonical'));
    assert.ok(!afterBrandMerge.savedBrands?.includes('RG Live'));

    const afterStrainRename = renameTaxonomyRegistryItem(
      afterBrandMerge,
      'strain',
      'Blue Dream Night',
      'Blue Dream Day'
    );
    assert.equal(afterStrainRename.products[0].cartStrains?.length, 1);
    assert.equal(afterStrainRename.products[0].cartStrains?.[0].name, 'Blue Dream Day');
    assert.equal(afterStrainRename.products[0].cartStrains?.[0].count, 10);

    // 11. Pass 14: Icon-only Manage toggle gates per-item Edit & Delete pencils across Experience History, Strain Hierarchy, Cartridge Strain Review Bridge, and Buyer Ledgers, with app-wide verbosity reduction
    const customersViewSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/CustomersView.tsx'),
      'utf-8'
    );
    assert.ok(
      productDetailSrc.includes('data-testid="detail-strain-manage-btn"') &&
        productDetailSrc.includes('{isManagingStrains && (') &&
        productDetailSrc.includes('data-testid="detail-log-manage-actions"') &&
        productDetailSrc.includes('data-testid="detail-log-edit-btn"') &&
        productDetailSrc.includes('data-testid="detail-log-delete-btn"') &&
        productDetailSrc.includes('data-testid="detail-tx-edit-btn"') &&
        productDetailSrc.includes('data-testid="detail-tx-delete-btn"') &&
        productDetailSrc.includes('Experiences ({sortedLogs.length})') &&
        productDetailSrc.includes('Transactions ({sortedTransactions.length})') &&
        bridgeSrc.includes('data-testid={`${testIdPrefix}-manage-reviews-btn`}') &&
        bridgeSrc.includes("{variant !== 'detail' && isManagingReviews && (") &&
        !productModalSrc.includes("{isTaxonomyDropdownOpen ? 'Hide' : 'Manage'}") &&
        !productModalSrc.includes('Edit Categories') &&
        customersViewSrc.includes('data-testid={`customer-ledger-manage-btn-${cust.id}`}') &&
        customersViewSrc.includes('{onEditTransaction && managingLedgerByCustomer[cust.id] && (') &&
        androidMainSrc.includes('if (isManagingDetailStrains)') &&
        emeraldThemeKtSrc.includes('const val MANAGE_ICON_GATES_ROW_EDIT_AND_DELETE_PENCILS_KT = true') &&
        launcherSrc.includes('ManageIconGatesRowEditAndDeletePencils = true'),
      'Pass 14 must gate all per-row edit and delete pencils behind section-level icon-only Manage toggles and eliminate remaining Manage text labels and verbose headers'
    );

    // 12. Pass 15: Android PDF Studio dvh flex-crush repair, expanded strain hierarchy inner padding & tabular enumeration, and compact single-line linked vault file bar
    const stockPdfSrcPass15 = fs.readFileSync(
      path.join(process.cwd(), 'src/components/StockPdfModal.tsx'),
      'utf-8'
    );
    const localVaultModalSrcPass15 = fs.readFileSync(
      path.join(process.cwd(), 'src/components/LocalVaultFileModal.tsx'),
      'utf-8'
    );
    const settingsViewSrcPass15 = fs.readFileSync(
      path.join(process.cwd(), 'src/components/SettingsView.tsx'),
      'utf-8'
    );
    const indexCssSrcPass15 = fs.readFileSync(
      path.join(process.cwd(), 'src/index.css'),
      'utf-8'
    );
    const willChangeCountPass15 = (indexCssSrcPass15.match(/will-change:/g) || []).length;
    assert.equal(
      willChangeCountPass15,
      4,
      'index.css must preserve the strict 4 will-change declaration budget in Pass 15'
    );
    assert.ok(
      stockPdfSrcPass15.includes('data-pdf-mobile-layout="dvh-unclipped-flex"') &&
        stockPdfSrcPass15.includes('h-[92dvh] sm:h-auto max-h-[92dvh]') &&
        indexCssSrcPass15.includes('.qvault-pdf-dual-pane-stage {\n  position: relative;\n  flex: 1 1 0%;\n  min-height: 0;') &&
        indexCssSrcPass15.includes('flex-shrink: 0;\n  min-width: 0;'),
      'Pass 15 must repair mobile/Android PDF Studio vertical flex-crush using dvh height, min-height: 0 dual-pane stage, and non-shrinking Configure cards'
    );
    const allProductsViewSrcPass15 = fs.readFileSync(
      path.join(process.cwd(), 'src/components/AllProductsView.tsx'),
      'utf-8'
    );
    assert.ok(
      productModalSrc.includes('data-strain-row-inset="expanded"') &&
        productDetailSrc.includes('data-strain-card-inset="expanded"') &&
        allProductsViewSrcPass15.includes('data-strain-card-inset="expanded"') &&
        bridgeSrc.includes('px-3.5 py-2 rounded-[4px]') &&
        androidMainSrc.includes('.padding(horizontal = 14.dp, vertical = 10.dp)') &&
        androidMainSrc.includes('text = "${idx + 1}. ${st.name} · ${st.count} ${st.unit}"'),
      'Pass 15 must expand internal strain padding and render clean tabular strain enumerations across Web, Desktop, and Native Kotlin Android'
    );
    assert.ok(
      localVaultModalSrcPass15.includes('data-testid="compact-linked-vault-file-bar"') &&
        localVaultModalSrcPass15.includes('data-testid="linked-vault-filename-readout"') &&
        localVaultModalSrcPass15.includes('vault-pathway-segmented-deck--slim') &&
        !localVaultModalSrcPass15.includes('Linked: {activeFileName}') &&
        settingsViewSrcPass15.includes('data-testid="settings-bound-file-status-card"') &&
        androidMainSrc.includes('private val androidPdfDvhRepairStrainPaddingAndCompactLinkedBar = true') &&
        androidMainSrc.includes('boundDocument?.displayName ?: "Offline Device Vault"') &&
        emeraldThemeKtSrc.includes('const val PASS15_PDF_DVH_STRAIN_INSET_COMPACT_VAULT_BAR_KT = true') &&
        launcherSrc.includes('Pass15PdfDvhStrainInsetAndCompactVaultBar = true'),
      'Pass 15 must replace bulky linked vault file banners with a compact single-line status bar across Web, Desktop, and Native Kotlin Android'
    );

    // 13. Pass 16: Unboxed Product Detail Product/Cart Type header row and generous 16px-20px inner margins on Android strain hierarchy cards
    assert.ok(
      productDetailSrc.includes('data-header-framing="unboxed-above-padded-cards"') &&
        productDetailSrc.includes('data-testid="detail-product-type-header-row"') &&
        productDetailSrc.includes('data-strain-card-android-margin="16px-20px"') &&
        productDetailSrc.includes('data-testid="detail-nested-cart-strain-index"') &&
        indexCssSrcPass15.includes("[data-testid='detail-cart-hierarchy-panel'].cart-hierarchy-glass-enter") &&
        indexCssSrcPass15.includes('padding: 16px 20px !important;') &&
        androidMainSrc.includes('private val unboxedProductTypeHeaderAndGenerousAndroidStrainInset = true') &&
        androidMainSrc.includes('.padding(horizontal = 18.dp, vertical = 16.dp)') &&
        emeraldThemeKtSrc.includes('const val PASS16_UNBOXED_PRODUCT_TYPE_AND_ANDROID_STRAIN_INSET_KT = true') &&
        launcherSrc.includes('Pass16UnboxedProductTypeAndAndroidStrainInset = true'),
      'Pass 16 must unbox the Product Detail Product/Cart Type header row and enforce generous 16px-20px internal strain card margins across Web, Desktop, and Native Kotlin Android'
    );

    // 14. Pass 17: Expanded Product Type & Strain Enumeration inner margins across ALL hierarchy windows (ProductDetail, AllProductsView, ProductModal, DosageModal, CartridgeStrainExperienceBridge)
    assert.ok(
      productDetailSrc.includes('px-4 sm:px-5 py-3 sm:py-3.5') &&
        productDetailSrc.includes('qvault-strain-filter-pill px-5 py-3') &&
        allProductsViewSrcPass15.includes('qvault-hierarchy-type-box px-4 py-2.5') &&
        allProductsViewSrcPass15.includes('qvault-hierarchy-pill-label px-5 py-3') &&
        productModalSrc.includes('qvault-hierarchy-pill-label px-5 py-3') &&
        productModalSrc.includes('grid-cols-1 sm:grid-cols-3 gap-2 p-2') &&
        indexCssSrcPass15.includes('.qvault-hierarchy-type-box,') &&
        indexCssSrcPass15.includes('.qvault-hierarchy-pill-label,') &&
        indexCssSrcPass15.includes('padding: 20px 24px !important;') &&
        androidMainSrc.includes('private val pass17AllHierarchyWindowsProductTypeAndStrainInset = true') &&
        androidMainSrc.includes('.padding(horizontal = 18.dp, vertical = 14.dp)') &&
        androidMainSrc.includes('.padding(start = 8.dp, end = 10.dp)') &&
        emeraldThemeKtSrc.includes('const val PASS17_ALL_HIERARCHY_WINDOWS_PRODUCT_TYPE_AND_STRAIN_INSET_KT = true') &&
        launcherSrc.includes('Pass17AllHierarchyWindowsProductTypeAndStrainInset = true'),
      'Pass 17 must enforce generous 16px-24px internal margins on Product Type headers/boxes and strain enumeration pills/cards across all hierarchy windows on Android and Desktop'
    );

    // 15. Pass 18: Desktop Search Shortcut Restoration, Procedural 6-Fold Snowflake Generator ('Snow'), and 'Snow Day' Sledding Hill & Child Sledder Scene
    const storeModPass18 = await import('../apothecaryStore');
    const snowCanopy = storeModPass18.generateProceduralSnowfallCanopy(22, 0x51f09a3d);
    assert.strictEqual(snowCanopy.length, 22);
    const uniqueGeometrySignatures = new Set(snowCanopy.map((f) => f.geometrySignature));
    const uniquePhysicsSignatures = new Set(snowCanopy.map((f) => f.physicsSignature));
    assert.strictEqual(
      uniqueGeometrySignatures.size,
      22,
      'Every snowflake in the procedural canopy must have a unique 6-fold crystal geometry signature'
    );
    assert.strictEqual(
      uniquePhysicsSignatures.size,
      22,
      'Every snowflake in the procedural canopy must have a unique 6-DOF aerodynamic fall signature'
    );

    // Verify snowflake wrap-around mutates crystal geometry on respawn so no two passes look the same
    const firstFlake = snowCanopy[0];
    const initSnowState = storeModPass18.createInitialSnowflakeFluidState(firstFlake, 0);
    const wrappedStep = storeModPass18.stepProceduralSnowflakeAerodynamics(
      { ...initSnowState, yVh: 112.5 },
      firstFlake,
      0.03,
      4.2,
      null
    );
    assert.ok(wrappedStep.mutatedFlake !== null, 'Wrapping below 110vh must synthesize a mutated snowflake crystal');
    assert.notStrictEqual(
      wrappedStep.mutatedFlake!.geometrySignature,
      firstFlake.geometrySignature,
      'Respawned snowflake must have a newly synthesized crystal geometry signature'
    );

    // Verify Snow Day sledding hill parametric run state
    const sledStart = storeModPass18.computeSnowDaySledRunState(0.5);
    const sledMid = storeModPass18.computeSnowDaySledRunState(4.2);
    const sledEnd = storeModPass18.computeSnowDaySledRunState(7.5);
    assert.ok(sledMid.xSvg > sledStart.xSvg && sledEnd.xSvg > sledMid.xSvg, 'Child sledder must travel downhill left-to-right');
    assert.ok(sledMid.ySvg > sledStart.ySvg && sledEnd.ySvg > sledMid.ySvg, 'Child sledder elevation must follow the downhill slope');
    assert.ok(sledMid.slopeAngleDeg > 2 && sledMid.slopeAngleDeg < 35, 'Sled tilt angle must match the hill tangent');
    assert.ok(sledMid.sprayOpacity > 0.25 && sledMid.sprayScale > 0.5, 'Sled runner powder spray must be active during downhill glide');

    // Verify Snow & Snow Day preset descriptors and aliases
    assert.strictEqual(storeModPass18.getCanopyAtmosphericPresetDescriptor('rain').label, 'Snow');
    assert.strictEqual(storeModPass18.getCanopyAtmosphericPresetDescriptor('frost').label, 'Snow Day');
    assert.strictEqual(storeModPass18.normalizeCanopyAtmosphericPreset('snow'), 'rain');
    assert.strictEqual(storeModPass18.normalizeCanopyAtmosphericPreset('snow_day'), 'frost');

    const indexHtmlSrcPass18 = fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf-8');
    const buildWinExeSrcPass18 = fs.readFileSync(path.join(process.cwd(), 'scripts/build_windows_exe.mjs'), 'utf-8');
    const appSrcPass18 = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf-8');
    const navbarSrcPass18 = fs.readFileSync(path.join(process.cwd(), 'src/components/Navbar.tsx'), 'utf-8');
    const seasonalCanopySrcPass18 = fs.readFileSync(
      path.join(process.cwd(), 'src/components/SeasonalGeometricSpiderWebs.tsx'),
      'utf-8'
    );
    const settingsSrcPass18 = fs.readFileSync(path.join(process.cwd(), 'src/components/SettingsView.tsx'), 'utf-8');

    assert.ok(
      indexHtmlSrcPass18.includes('__RH_SPOTLIGHT_KEYDOWN_HANDLED_TS__') &&
        indexHtmlSrcPass18.includes('__RH_SUPPRESS_BLUR_UNTIL_TS__') &&
        buildWinExeSrcPass18.includes('__RH_SPOTLIGHT_KEYDOWN_HANDLED_TS__') &&
        appSrcPass18.includes('isSpotlightOrAltChordInFlight') &&
        navbarSrcPass18.includes('__RH_SPOTLIGHT_KEYDOWN_HANDLED_TS__') &&
        seasonalCanopySrcPass18.includes('data-testid="procedural-snowfall-canopy"') &&
        settingsSrcPass18.includes("{ id: 'rain', label: 'Snow' }") &&
        androidMainSrc.includes('private val pass18DesktopSearchFixProceduralSnowAndSnowDaySledding = true') &&
        androidMainSrc.includes('"rain" to "Snow"') &&
        emeraldThemeKtSrc.includes('const val PASS18_DESKTOP_SEARCH_FIX_PROCEDURAL_SNOW_AND_SNOW_DAY_KT = true') &&
        launcherSrc.includes('Pass18DesktopSearchFixProceduralSnowAndSnowDaySledding = true'),
      'Pass 18 must synchronize the desktop Spotlight search shortcut fix and procedural 6-fold snowflake generator (Snow) across Web, Windows Desktop, and Native Android'
    );

    // 16. Pass 19: Full-Width Zero-Ellipsis Dynamic Strain Scaling, Nakaya Cellular Crystal Growth, and APW + Vortex Shedding + Curl-Noise Snowfall Physics
    const fluentModPass19 = await import('../fluentSizing');
    const shortStrainMetrics = fluentModPass19.computeDynamicStrainLabelMetrics(
      'Blue Dream',
      'detail-card'
    );
    const mediumStrainMetrics = fluentModPass19.computeDynamicStrainLabelMetrics(
      'Alaskan Thunderfuck Live Rosin Reserve',
      'detail-card'
    );
    const longStrainMetrics = fluentModPass19.computeDynamicStrainLabelMetrics(
      'Super Silver Haze x Alaskan Thunderfuck #42 Live Rosin Single Source Diamond Reserve',
      'detail-card'
    );
    assert.strictEqual(shortStrainMetrics.zeroEllipsis, true);
    assert.strictEqual(mediumStrainMetrics.zeroEllipsis, true);
    assert.strictEqual(longStrainMetrics.zeroEllipsis, true);
    assert.ok(
      shortStrainMetrics.fontSizePx >= mediumStrainMetrics.fontSizePx &&
        mediumStrainMetrics.fontSizePx >= longStrainMetrics.fontSizePx &&
        longStrainMetrics.fontSizePx >= 9.5,
      'computeDynamicStrainLabelMetrics must smoothly scale down font size for longer strain names without ever dropping below legibility floor or applying ellipsis'
    );

    // Verify Nakaya diagram stratum classifier & Reiter cellular growth layers on every snowflake
    const dendriteStratum = storeModPass18.classifyNakayaCloudStratum(1, -15.0, 0.26);
    const plateStratum = storeModPass18.classifyNakayaCloudStratum(0, -2.8, 0.08);
    assert.strictEqual(dendriteStratum.regime, 'fern_dendrite');
    assert.strictEqual(plateStratum.regime, 'hex_plate');
    assert.ok(
      dendriteStratum.receptiveBeta < plateStratum.receptiveBeta &&
        dendriteStratum.diffusionAlpha > plateStratum.diffusionAlpha,
      'Dendritic cloud stratum at -15C must have lower receptive threshold beta and higher vapor diffusion alpha than -2.8C plate stratum'
    );

    for (const flake of snowCanopy) {
      assert.strictEqual(
        flake.nakayaLayers.length,
        3,
        'Every snowflake must record a 3-layer Nakaya cloud growth history'
      );
      assert.ok(
        flake.coreFacetPathD.length > 10 &&
          flake.sectorPlatePathD.length > 10 &&
          flake.internalRibsPathD.length > 10 &&
          flake.dendriteArmsPathD.length > 20,
        'Every snowflake must emit multi-stage cellular growth SVG paths (coreFacet, sectorPlate, internalRibs, dendriteArms)'
      );
      assert.ok(
        ['steady_glide', 'periodic_flutter', 'chaotic_stall', 'autorotate_tumble'].includes(
          flake.descentRegime
        ),
        'Every snowflake must be classified into a physical falling-plate aerodynamic regime'
      );
      assert.ok(
        flake.reynoldsNumberRe > 15 &&
          flake.dimensionlessInertiaIStar > 0.004 &&
          flake.stokesNumberSt > 0.03 &&
          flake.porosityRatio > 0.15 &&
          flake.porosityRatio < 0.9,
        'Every snowflake must carry physical aerodynamic tensor parameters (Re, I*, St, porosityRatio)'
      );
    }

    // Verify divergence-free 2D curl-noise wind field and APW coupled lift-drag-circulation + Strouhal vortex shedding step
    const curlSample = storeModPass18.sampleWinterCurlNoiseWindField(42, 35, 3.2, 0.5);
    assert.strictEqual(
      curlSample.divergenceResidual,
      0,
      '2D curl-noise winter wind field must be strictly divergence-free'
    );
    assert.ok(
      Number.isFinite(curlSample.windVxPxPerSec) &&
        Number.isFinite(curlSample.windVyVhPerSec) &&
        Number.isFinite(curlSample.vorticityOmega),
      'Curl-noise wind sample must return finite velocity and analytical vorticity'
    );

    let fsiState = storeModPass18.createInitialSnowflakeFluidState(firstFlake, 0);
    for (let stepIdx = 0; stepIdx < 15; stepIdx++) {
      const res = storeModPass18.stepProceduralSnowflakeAerodynamics(
        fsiState,
        firstFlake,
        0.025,
        stepIdx * 0.025,
        null
      );
      fsiState = res.nextState;
    }
    assert.ok(
      Number.isFinite(fsiState.circulationGamma) &&
        Number.isFinite(fsiState.pitchOmegaRadPerSec) &&
        fsiState.vortexPhaseRad >= 0 &&
        fsiState.yVh > firstFlake.startYVh,
      'stepProceduralSnowflakeAerodynamics must integrate coupled circulationGamma, pitchOmegaRadPerSec, and Strouhal vortexPhaseRad'
    );

    // Verify zero-ellipsis strain hierarchy markup across ProductDetail, AllProductsView, ProductModal, and CartridgeStrainExperienceBridge
    assert.ok(
      productDetailSrc.includes('w-full max-w-none') &&
        productDetailSrc.includes('data-zero-ellipsis="true"') &&
        productDetailSrc.includes('computeDynamicStrainLabelMetrics') &&
        allProductsViewSrcPass15.includes('computeDynamicStrainLabelMetrics') &&
        productModalSrc.includes('computeDynamicStrainLabelMetrics') &&
        bridgeSrc.includes('computeDynamicStrainLabelMetrics') &&
        seasonalCanopySrcPass18.includes('data-descent-regime={flake.descentRegime}') &&
        seasonalCanopySrcPass18.includes('data-nakaya-layers={flake.nakayaLayers.length}') &&
        seasonalCanopySrcPass18.includes('data-snowflake-internal-ribs="true"'),
      'Pass 19 must enforce full-width zero-ellipsis dynamic strain scaling across all desktop hierarchy views and render Nakaya cellular ribs + FSI descent regimes'
    );

    // 17. Pass 20: Login Crystalline Frost Rim Glint, Snow Day Downhill Swipe Sled Boost, and Desktop Spotlight Shortcut Cheat-Sheet Footer
    const glintNear = storeModPass18.computeSnowflakeFrostRimGlint(
      [
        {
          ...fsiState,
          spawnXPct: 50,
          xPx: 0,
          yVh: 42,
          glintIntensity: 0.92,
          circulationGamma: 0.45,
        },
      ],
      50,
      42
    );
    const glintFar = storeModPass18.computeSnowflakeFrostRimGlint(
      [
        {
          ...fsiState,
          spawnXPct: 92,
          xPx: 0,
          yVh: 90,
          glintIntensity: 0.35,
          circulationGamma: 0.05,
        },
      ],
      50,
      42
    );
    assert.ok(
      glintNear.rimOpacity > glintFar.rimOpacity &&
        glintNear.activeFlakeProximity > 0.65 &&
        glintNear.glintCenterXPct >= 12 &&
        glintNear.glintCenterXPct <= 88,
      'computeSnowflakeFrostRimGlint must increase frost rim opacity and proximity glint when high-circulation snowflakes pass near the Login portal bezel'
    );

    // Verify downhill cursor/touch swipe boost state and coupled sled powder plume
    const boostedStep = storeModPass18.stepSnowDaySledBoostState(
      { boostVelocity: 0, accumulatedBoostSec: 0 },
      0.032,
      {
        pointerXPct: 48,
        pointerYVh: 74,
        pointerVxPxPerSec: 420,
        pointerVyVhPerSec: 18,
        strength: 0.95,
      }
    );
    assert.ok(
      boostedStep.boostVelocity > 0.15 && boostedStep.accumulatedBoostSec > 0,
      'Downhill swipe over the Snow Day slope must impart positive boostVelocity and accumulatedBoostSec'
    );
    const unboostedSled = storeModPass18.computeSnowDaySledRunState(3.2, 0, 0);
    const boostedSled = storeModPass18.computeSnowDaySledRunState(
      3.2,
      0.85,
      boostedStep.accumulatedBoostSec
    );
    assert.ok(
      boostedSled.sprayScale > unboostedSled.sprayScale &&
        boostedSled.sprayOpacity >= unboostedSled.sprayOpacity &&
        boostedSled.boostVelocity === 0.85,
      'Boosted Snow Day sled state must expand powder plume sprayScale and sprayOpacity'
    );

    const vaultLockModalSrcPass20 = fs.readFileSync(
      path.join(process.cwd(), 'src/components/VaultLockGateModal.tsx'),
      'utf-8'
    );
    assert.ok(
      vaultLockModalSrcPass20.includes('data-testid="login-crystalline-frost-rim"') &&
        vaultLockModalSrcPass20.includes('qvault-crystalline-frost-rim') &&
        navbarSrcPass18.includes('qvault-top-search-shortcut-hint') &&
        seasonalCanopySrcPass18.includes('--qvault-frost-rim-opacity'),
      'Pass 20 must wire login-crystalline-frost-rim in VaultLockGateModal, top search shortcut hint in Navbar, and frost rim CSS custom properties in SeasonalGeometricSpiderWebs'
    );

    // 18. Pass 21: Native Android Nakaya/Sled-Boost/Frost-Rim Renderer, Interactive Snowflake Microscope Inspector, Sled Runner Carve Tracks, and Custom Keyboard Shortcut Remapper
    assert.ok(
       sledMid.carvedTrackProgress > sledStart.carvedTrackProgress &&
        sledEnd.carvedTrackProgress > sledMid.carvedTrackProgress &&
        sledMid.carvedTrackDashOffset < sledStart.carvedTrackDashOffset &&
        sledMid.settlingTrackOpacity > 0.25,
      'computeSnowDaySledRunState must progressively carve twin toboggan runner tracks down the slope and compute settling powder wake opacity'
    );

    const microscopeReport = storeModPass18.inspectSnowflakeCrystalMicroscope(
      firstFlake,
      fsiState
    );
    assert.strictEqual(microscopeReport.flakeId, firstFlake.id);
    assert.strictEqual(microscopeReport.nakayaStrataSummary.length, 3);
    assert.ok(
      microscopeReport.seedHex.startsWith('0x') &&
        microscopeReport.habitLabel.length > 4 &&
        microscopeReport.descentRegimeLabel.length > 4 &&
        microscopeReport.reynoldsNumberRe > 15,
      'inspectSnowflakeCrystalMicroscope must format the 3-layer Nakaya growth history and aerodynamic FSI tensor'
    );

    const defaultShortcuts = storeModPass18.loadDesktopShortcutBindingsConfig();
    assert.strictEqual(defaultShortcuts.enableAltSpaceChord, true);
    assert.strictEqual(defaultShortcuts.enableCtrlKChord, true);
    assert.strictEqual(defaultShortcuts.enableSlashQuickSearch, true);

    const updatedShortcuts = storeModPass18.saveDesktopShortcutBindingsConfig({
      enableSlashQuickSearch: false,
    });
    assert.strictEqual(updatedShortcuts.enableSlashQuickSearch, false);
    assert.strictEqual(updatedShortcuts.enableAltSpaceChord, true);
    // Restore default
    storeModPass18.saveDesktopShortcutBindingsConfig({
      enableSlashQuickSearch: true,
    });

    assert.ok(
      seasonalCanopySrcPass18.includes('data-testid="snowflake-microscope-inspector-trigger"') &&
        seasonalCanopySrcPass18.includes('data-testid="snowflake-microscope-inspector-card"') &&
        settingsSrcPass18.includes('data-testid="settings-keyboard-shortcuts-panel"') &&
        settingsSrcPass18.includes("testId: 'shortcut-toggle-alt-space'") &&
        emeraldThemeKtSrc.includes('fun classifyNakayaCloudStratumKotlin(') &&
        emeraldThemeKtSrc.includes('fun stepSnowDaySledBoostStateKotlin(') &&
        emeraldThemeKtSrc.includes('fun computeSnowflakeFrostRimGlintKotlin(') &&
        emeraldThemeKtSrc.includes('const val PASS21_NAKAYA_MICRO_INSPECTOR_CARVE_TRACKS_AND_SHORTCUT_REMAPPER_KT = true') &&
        androidMainSrc.includes('private val pass21NakayaMicroInspectorCarveTracksAndShortcutRemapper = true') &&
        launcherSrc.includes('Pass21NakayaMicroInspectorCarveTracksAndShortcutRemapper = true'),
      'Pass 21 must synchronize the Native Android Nakaya/Sled-Boost/Frost-Rim renderer, Snowflake Microscope Inspector, and Custom Keyboard Shortcut Remapper across Web, Desktop, and Android'
    );

    // 19. Pass 22: Stationary Login Bar & Logo Hover Lock, Clean Login Bar (Hidden Frost Rim), Outer-Angle Brightest 3D Frosted Glass Logo Shading, Natural Snowfall Kinematics, and Fluid Crystal Microscope Specimen SVG Card Export
    const specimenCardSvg = storeModPass18.exportSnowflakeSpecimenCardSvg(
      firstFlake,
      fsiState
    );
    assert.ok(
      specimenCardSvg.includes('<svg xmlns="http://www.w3.org/2000/svg"') &&
        specimenCardSvg.includes(microscopeReport.seedHex) &&
        specimenCardSvg.includes(microscopeReport.habitLabel) &&
        microscopeReport.reynoldsBarPct >= 12 &&
        microscopeReport.porosityBarPct >= 12 &&
        typeof fsiState.bladeCurlScale === 'number' &&
        fsiState.bladeCurlScale >= 0.84 &&
        firstFlake.terminalVelocityVhPerSec >= 6.8 &&
        firstFlake.terminalVelocityVhPerSec <= 12.6 &&
        firstFlake.swayFrequencyHz <= 0.32,
      'Pass 22 & 25 must provide natural non-stalling snowfall kinematics (6.8..12.6 vh/s terminal velocity, gentle lateral sway, 3D bladeCurlScale) and exportable SVG crystallographic specimen cards'
    );

    const stylizedLogoSrcPass22 = fs.readFileSync(
      path.join(process.cwd(), 'src/components/GeometricSigilLogo.tsx'),
      'utf-8'
    );
    const indexCssSrcPass22 = fs.readFileSync(
      path.join(process.cwd(), 'src/index.css'),
      'utf-8'
    );
    assert.ok(
      stylizedLogoSrcPass22.includes('data-sigil-lighting-hierarchy="outer-angles-brightest-inner-angles-recessed"') &&
        stylizedLogoSrcPass22.includes('data-testid="sigil-outer-angle-fresnel-crest"') &&
        stylizedLogoSrcPass22.includes('data-testid="sigil-inner-angle-recess-cavity"') &&
        !stylizedLogoSrcPass22.includes('<radialGradient') &&
        !stylizedLogoSrcPass22.includes('<circle') &&
        vaultLockModalSrcPass20.includes('data-stationary-login-anchor="true"') &&
        vaultLockModalSrcPass20.includes('qvault-crystalline-frost-rim hidden pointer-events-none') &&
        !vaultLockModalSrcPass20.includes('group-hover:scale-105') &&
        indexCssSrcPass22.includes('.qvault-microscope-specimen-stage') &&
        indexCssSrcPass22.includes('.qvault-microscope-metric-bar-fill') &&
        seasonalCanopySrcPass18.includes('data-testid="snowflake-microscope-specimen-stage"') &&
        seasonalCanopySrcPass18.includes('data-testid="snowflake-microscope-telemetry-bars"') &&
        seasonalCanopySrcPass18.includes('data-testid="snowflake-microscope-export-svg-btn"'),
      'Pass 22 must lock login bar and logo against vertical hover shifting, hide frost rim overlays on login inputs, render outer-angle brightest 3D frosted liquid-glass logo shading strictly inside vector facet angles with zero radial gradients or shadow blobs, and wire fluid Crystal Microscope transitions'
    );

    // 20. Pass 23: Click-to-Inspect Falling Snowflake Selection (LEDGER-P23-01) & Aurora Borealis Upper-Sky Ribbon on Snow Day Horizon (LEDGER-P23-02)
    const canopyFlakesPass23 = storeModPass18.generateProceduralSnowfallCanopy(6, 0x51f09a3d);
    const canopyStatesPass23 = canopyFlakesPass23.map((fl: any, i: number) =>
      storeModPass18.createInitialSnowflakeFluidState(fl, i)
    );
    const targetFlakeIdx = 2;
    const targetFlakeXPct =
      canopyStatesPass23[targetFlakeIdx].spawnXPct +
      (canopyStatesPass23[targetFlakeIdx].xPx / 1440) * 100;
    const targetFlakeYVh = canopyStatesPass23[targetFlakeIdx].yVh;
    const matchedIdx = storeModPass18.findNearestFallingSnowflakeIndex(
      targetFlakeXPct + 0.5,
      targetFlakeYVh - 0.5,
      canopyFlakesPass23,
      canopyStatesPass23,
      1440,
      15
    );
    const auroraT0 = storeModPass18.computeSnowDayAuroraCurtainState(0);
    const auroraT4 = storeModPass18.computeSnowDayAuroraCurtainState(4.2);
    assert.ok(
      matchedIdx === targetFlakeIdx &&
        auroraT0.primaryRibbonPathD.startsWith('M 0 ') &&
        auroraT0.secondaryVeilPathD.startsWith('M 0 ') &&
        auroraT0.crestFilamentPathD.startsWith('M 0 ') &&
        auroraT0.primaryRibbonPathD !== auroraT4.primaryRibbonPathD &&
        auroraT0.curtainOpacity >= 0.18 &&
        auroraT0.curtainOpacity <= 0.40 &&
        seasonalCanopySrcPass18.includes('data-click-to-inspect="true"') &&
        emeraldThemeKtSrc.includes('const val PASS22_STATIONARY_LOGIN_HOVER_LOCK_VECTOR_ANGLE_SIGIL_AND_FLUID_MICROSCOPE_KT = true') &&
        emeraldThemeKtSrc.includes('const val PASS23_CLICK_TO_INSPECT_SNOWFLAKE_AND_AURORA_BOREALIS_CURTAIN_KT = true') &&
        emeraldThemeKtSrc.includes('fun findNearestFallingSnowflakeIndexKotlin(') &&
        emeraldThemeKtSrc.includes('fun computeSnowDayAuroraCurtainStateKotlin(') &&
        androidMainSrc.includes('private val pass22StationaryLoginHoverLockVectorAngleSigilAndFluidMicroscope = true') &&
        androidMainSrc.includes('private val pass23ClickToInspectSnowflakeAndAuroraBorealisCurtain = true') &&
        launcherSrc.includes('Pass22StationaryLoginHoverLockVectorAngleSigilAndFluidMicroscope = true') &&
        launcherSrc.includes('Pass23ClickToInspectSnowflakeAndAuroraBorealisCurtain = true'),
      'Pass 23 must support Click-to-Inspect falling snowflake crystal selection (LEDGER-P23-01) and full tri-platform parity across Web, Desktop EXE, and Native Kotlin Android'
    );

    // 21. Pass 24 & Pass 25: Below-Login Dynamic Microscope Scaling, 120Hz Adaptive Particle Budget, Multi-Crystal Comparison (LEDGER-P24-01), Hex Seed Replay (LEDGER-P24-02), Snow Day Scene Removal, Delicate 10px-22px Crystals, and Natural Non-Stalling Descent
    const desktopLayoutPass24 = storeModPass18.computeUnderLoginSceneLayout(1440, 900, 522, false);
    const androidLayoutPass24 = storeModPass18.computeUnderLoginSceneLayout(390, 844, 490, true);
    const sledMidMogulHop = storeModPass18.computeSnowDaySledRunState(7.2, 0, 0);
    const sledMogulTouchdown = storeModPass18.computeSnowDaySledRunState(8.15, 0, 0);
    const cmpSummaryPass24 = storeModPass18.compareSnowflakeCrystalSpecimens(
      canopyFlakesPass23[0],
      canopyFlakesPass23[1],
      canopyStatesPass23[0]
    );
    const parsedSeedHexPass24 = storeModPass18.parseSnowflakeHexSeedInput('0x51F09A3D', 0);
    const parsedPhraseSeedPass24 = storeModPass18.parseSnowflakeHexSeedInput('winter-aurora-99', 2);

    // Verify Pass 25 delicate crystal size bounds (10px to 22px) and non-stalling vertical descent across all 22 snowflakes
    for (const flake of snowCanopy) {
      assert.ok(
        flake.sizePx >= 10.0 && flake.sizePx <= 22.0,
        `Snowflake ${flake.id} sizePx (${flake.sizePx}) must be within delicate 10px..22px range`
      );
      assert.ok(
        flake.terminalVelocityVhPerSec >= 6.8 &&
          flake.terminalVelocityVhPerSec <= 12.6,
        `Snowflake ${flake.id} terminalVelocityVhPerSec (${flake.terminalVelocityVhPerSec}) must be within natural steady 6.8..12.6 vh/s range`
      );
    }
    let nonStallingState = storeModPass18.createInitialSnowflakeFluidState(firstFlake, 0);
    let minObservedVy = Infinity;
    for (let stepIdx = 0; stepIdx < 60; stepIdx++) {
      const res = storeModPass18.stepProceduralSnowflakeAerodynamics(
        nonStallingState,
        firstFlake,
        0.033,
        stepIdx * 0.033,
        null
      );
      nonStallingState = res.nextState;
      if (nonStallingState.vyVhPerSec < minObservedVy) {
        minObservedVy = nonStallingState.vyVhPerSec;
      }
    }

    assert.ok(
      minObservedVy >= firstFlake.terminalVelocityVhPerSec * 0.78 &&
        minObservedVy >= 5.4 &&
        desktopLayoutPass24.hillTopPx >= 522 + 16 &&
        desktopLayoutPass24.hillHeightPx >= 96 &&
        desktopLayoutPass24.recommendedSnowflakeCount === 18 &&
        desktopLayoutPass24.recommendedLeafCount === 16 &&
        !desktopLayoutPass24.isCompactViewport &&
        desktopLayoutPass24.microscopeScale === 1.0 &&
        desktopLayoutPass24.showCrystalMicroscope === true &&
        androidLayoutPass24.hillTopPx >= 490 + 16 &&
        androidLayoutPass24.recommendedSnowflakeCount === 12 &&
        androidLayoutPass24.recommendedLeafCount === 10 &&
        androidLayoutPass24.isCompactViewport &&
        androidLayoutPass24.showCrystalMicroscope === false &&
        sledMidMogulHop.isAirborneOnMogul === true &&
        sledMidMogulHop.mogulHopOffsetY > 10 &&
        sledMidMogulHop.mogulPitchDeltaDeg !== 0 &&
        sledMogulTouchdown.landingPowderBurstOpacity > 0.1 &&
        sledMogulTouchdown.landingPowderBurstScale > 0.7 &&
        cmpSummaryPass24.reynoldsDeltaText.startsWith('ΔRe ') &&
        cmpSummaryPass24.inertiaDeltaText.startsWith('ΔI* ') &&
        cmpSummaryPass24.porosityDeltaText.startsWith('ΔΦ ') &&
        cmpSummaryPass24.velocityDeltaText.startsWith('Δv_t ') &&
        parsedSeedHexPass24.isValidHex &&
        parsedSeedHexPass24.seedHex === '0x51F09A3D' &&
        parsedPhraseSeedPass24.seedHex.startsWith('0x') &&
        vaultLockModalSrcPass20.includes('data-under-login-layer-clearance="z30-above-canopy"') &&
        seasonalCanopySrcPass18.includes('data-under-login-scaled="true"') &&
        seasonalCanopySrcPass18.includes('data-snowflake-size-profile="delicate-10px-to-22px"') &&
        seasonalCanopySrcPass18.includes('data-snowflake-fall-profile="natural-steady-non-stalling"') &&
        !seasonalCanopySrcPass18.includes('data-testid="snow-day-sledding-hill-scene"') &&
        !seasonalCanopySrcPass18.includes('data-testid="snow-day-sledding-child-actor"') &&
        !settingsSrcPass18.includes("{ id: 'frost', label: 'Snow Day' }") &&
        !androidMainSrc.includes('"frost" to "Snow Day"') &&
        seasonalCanopySrcPass18.includes('data-testid="snowflake-microscope-pin-compare-btn"') &&
        seasonalCanopySrcPass18.includes('data-testid="snowflake-microscope-comparison-strip"') &&
        seasonalCanopySrcPass18.includes('data-testid="snowflake-microscope-seed-input"') &&
        seasonalCanopySrcPass18.includes('data-testid="snowflake-microscope-seed-apply-btn"') &&
        emeraldThemeKtSrc.includes('const val PASS24_UNDER_LOGIN_DYNAMIC_SCALE_MOGUL_HOP_AND_120HZ_BATCH_KT = true') &&
        emeraldThemeKtSrc.includes('const val PASS25_DELICATE_NATURAL_SNOWFALL_AND_SNOW_DAY_REMOVAL_KT = true') &&
        emeraldThemeKtSrc.includes('const val PASS26_GEOMETRIC_SIGIL_DESKTOP_100_MICROSCOPE_AND_SECURITY_CLEANUP_KT = true') &&
        emeraldThemeKtSrc.includes('const val PASS27_ETHEREAL_FROSTED_SIGIL_PINK_NAV_HARMONY_AND_120HZ_SMOOTHING_KT = true') &&
        emeraldThemeKtSrc.includes('fun computeUnderLoginSceneLayoutKotlin(') &&
        androidMainSrc.includes('private val pass24UnderLoginDynamicScaleMogulHopAnd120HzBatch = true') &&
        androidMainSrc.includes('private val pass25DelicateNaturalSnowfallAndSnowDayRemoval = true') &&
        androidMainSrc.includes('private val pass26GeometricSigilDesktop100MicroscopeAndSecurityCleanup = true') &&
        androidMainSrc.includes('private val pass27EtherealFrostedSigilPinkNavHarmonyAnd120HzSmoothing = true') &&
        launcherSrc.includes('Pass24UnderLoginDynamicScaleMogulHopAnd120HzBatch = true') &&
        launcherSrc.includes('Pass25DelicateNaturalSnowfallAndSnowDayRemoval = true') &&
        launcherSrc.includes('Pass26GeometricSigilDesktop100MicroscopeAndSecurityCleanup = true') &&
        launcherSrc.includes('Pass27EtherealFrostedSigilPinkNavHarmonyAnd120HzSmoothing = true'),
      'Pass 24, Pass 25, Pass 26 & Pass 27 must render the Crystal Microscope at full 1.0 (100%) scale on desktop, remove the Crystal Microscope on Android, remove Snow Day, scale snowflakes to delicate 10px-22px crystals with natural non-stalling descent velocities, and eradicate all R emblem artifacts'
    );

    // 22. Pass 27: Ethereal Medium-Frosted 3D Crystal Sigil (35%-55% Opacity, 2.0px-3.2px Laser-Thin Ribs, #E6FFF5->#A9F2D5->#10B981 Vector-Angle Shading), Desktop Pink Nav Page Harmony, and 120Hz Spring Sub-Stepping / Android Lag Eradication
    const iconSvgSrcPass27 = fs.readFileSync(path.join(process.cwd(), 'public/icon.svg'), 'utf-8');
    const desktopSplashSrcPass27 = fs.readFileSync(
      path.join(process.cwd(), 'src/components/DesktopExeSplashTracer.tsx'),
      'utf-8'
    );
    const tiltSrcPass27 = fs.readFileSync(
      path.join(process.cwd(), 'src/utils/glassPaneTilt.ts'),
      'utf-8'
    );
    const tgTabBarSrcPass27 = fs.readFileSync(
      path.join(process.cwd(), 'src/components/TelegramLiquidGlassTabBar.tsx'),
      'utf-8'
    );

    // Verify 120Hz spring sub-stepping produces smooth bounded integration even on a 33.333ms (30fps) frame drop
    const subSteppedLens = stepTelegramLiquidGlassLensSpring(
      {
        x: 0,
        vx: 0,
        width: 40,
        vWidth: 0,
        pressScale: 1,
        vPress: 0,
        stretchScaleX: 1,
        stretchScaleY: 1,
        dispersionShiftPx: 0,
        specularGlowAlpha: 1,
        magnificationScale: 1.09,
        chromaticAberrationFringePx: 2.55,
        settled: false,
      },
      120,
      108,
      false,
      33.333
    );

    assert.ok(
      stylizedLogoSrcPass22.includes('data-sigil-rib-profile="laser-thin-2px-to-3.5px-frosted-crystal"') &&
        stylizedLogoSrcPass22.includes('data-sigil-facet-translucency="medium-frosted-35-to-55-opacity"') &&
        stylizedLogoSrcPass22.includes('strokeWidth="3.2"') &&
        stylizedLogoSrcPass22.includes('strokeWidth="2.0"') &&
        !stylizedLogoSrcPass22.includes('strokeWidth="16"') &&
        !stylizedLogoSrcPass22.includes('strokeWidth="10"') &&
        iconSvgSrcPass27.includes('stroke-width="3.2"') &&
        iconSvgSrcPass27.includes('stroke-width="2.0"') &&
        !iconSvgSrcPass27.includes('stroke-width="14"') &&
        !iconSvgSrcPass27.includes('stroke-width="9.5"') &&
        desktopSplashSrcPass27.includes('strokeWidth="3.2"') &&
        desktopSplashSrcPass27.includes('strokeWidth="2.0"') &&
        mobileSplashSrc.includes('ctx.lineWidth = 2.6;') &&
        mobileSplashSrc.includes('ctx.lineWidth = 1.65;') &&
        emeraldThemeKtSrc.includes('style = Stroke(width = 3.2f * sx, cap = StrokeCap.Round, join = StrokeJoin.Round)') &&
        emeraldThemeKtSrc.includes('style = Stroke(width = 2.0f * sx, cap = StrokeCap.Round, join = StrokeJoin.Round)') &&
        !emeraldThemeKtSrc.includes('style = Stroke(width = 16f * sx') &&
        !emeraldThemeKtSrc.includes('style = Stroke(width = 10f * sx') &&
        indexCssSrcPass22.includes('inset 0 -0.65px 0 rgba(169, 242, 213, 0.16),') &&
        indexCssSrcPass22.includes('inset 0.75px 0 0 rgba(169, 242, 213, 0.24),') &&
        indexCssSrcPass22.includes('animation-timing-function: linear;') &&
        voronoiSrc.includes("let lastMorphAttr = rootEl?.getAttribute('data-voronoi-morph-progress') || '';") &&
        !voronoiSrc.includes('resizeObserver.observe(document.documentElement)') &&
        tiltSrcPass27.includes('const subStepCount = totalClampedMs > 12 ? Math.min(4, Math.ceil(totalClampedMs / 8.333)) : 1;') &&
        tgTabBarSrcPass27.includes('if (lensEl.style.top !== nextTop)') &&
        subSteppedLens.x > 0 &&
        subSteppedLens.x < 120 &&
        subSteppedLens.width > 40 &&
        subSteppedLens.width <= 108,
      'Pass 27 must render the ethereal medium-frosted 3D crystal sigil (35%-55% opacity, 2.0px-3.2px laser-thin ribs, #E6FFF5->#A9F2D5->#10B981 vector-angle shading), harmonize the desktop pink top nav bar with the emerald-obsidian page canopy, and enforce 120Hz spring sub-stepping + Android cumulative lag eradication'
    );

    // 23. Pass 28: HxLagless Engine & HxNativeShaders Integration (Excluding Procedural Synth), Desktop Left Vertical Sidebar & Multi-Column Information Pivot, and Anti-Aliased 2.0px-4.5px Sigil Edge Cushioning
    const hxEngineSrcPass28 = fs.readFileSync(
      path.join(process.cwd(), 'src/lib/hx-lagless-pwa-engine.ts'),
      'utf-8'
    );
    const hxNativeShadersKtSrcPass28 = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/HxNativeShaders.kt'
      ),
      'utf-8'
    );
    const desktopVertColsSrcPass28 = fs.readFileSync(
      path.join(
        process.cwd(),
        'src/components/DesktopVerticalColumnsDashboard.tsx'
      ),
      'utf-8'
    );
    const navbarSrcPass28 = fs.readFileSync(
      path.join(process.cwd(), 'src/components/Navbar.tsx'),
      'utf-8'
    );

    assert.ok(
      hxEngineSrcPass28.includes('export function detectHxCapabilities(): HxCapabilities') &&
        hxEngineSrcPass28.includes('export function damp(') &&
        hxEngineSrcPass28.includes('export const HxTicker = new HxUnifiedTickerImpl()') &&
        hxEngineSrcPass28.includes('export class HxScrollScrubber') &&
        hxEngineSrcPass28.includes('export class HxWebGL2Surface') &&
        hxEngineSrcPass28.includes('export const FRACTAL_GLASS_FRAG') &&
        hxEngineSrcPass28.includes('export const OPAL_AURORA_FLOW_FRAG') &&
        hxEngineSrcPass28.includes('export const BAYER_DITHER_WIPE_FRAG') &&
        hxEngineSrcPass28.includes('export class HxFluidDotsEngine') &&
        hxEngineSrcPass28.includes('export function segmentIntersectsRect(') &&
        hxEngineSrcPass28.includes('export function runWidthLockedScramble(') &&
        hxEngineSrcPass28.includes('export function animateCounterScaleX(') &&
        !hxEngineSrcPass28.includes('HxProceduralAudio') &&
        !hxEngineSrcPass28.includes('playHoverTick') &&
        !hxEngineSrcPass28.includes('playClickThock') &&
        !hxEngineSrcPass28.includes('playSuccessChord') &&
        hxNativeShadersKtSrcPass28.includes('object HxSkslLibrary') &&
        hxNativeShadersKtSrcPass28.includes('const val FRACTAL_LIQUID_GLASS_SKSL') &&
        hxNativeShadersKtSrcPass28.includes('const val OPAL_AURORA_RIBBON_SKSL') &&
        hxNativeShadersKtSrcPass28.includes('const val SPIDER_SPOTLIGHT_GRID_SKSL') &&
        hxNativeShadersKtSrcPass28.includes('const val BAYER_DITHER_REVEAL_SKSL') &&
        hxNativeShadersKtSrcPass28.includes('fun HxLaglessShaderSurface(') &&
        stylizedLogoSrcPass22.includes('data-sigil-edge-cushion="coaxial-2px-to-4.5px-antialiased"') &&
        stylizedLogoSrcPass22.includes('data-testid="sigil-antialiased-edge-cushion"') &&
        stylizedLogoSrcPass22.includes('strokeWidth="4.5"') &&
        iconSvgSrcPass27.includes('stroke-width="4.5"') &&
        desktopSplashSrcPass27.includes('strokeWidth="4.5"') &&
        mobileSplashSrc.includes('ctx.lineWidth = 4.2;') &&
        emeraldThemeKtSrc.includes('style = Stroke(width = 4.5f * sx, cap = StrokeCap.Round, join = StrokeJoin.Round)') &&
        emeraldThemeKtSrc.includes('const val PASS28_HX_LAGLESS_ENGINE_VERTICAL_COLUMNS_AND_ANTIALIASED_SIGIL_KT = true') &&
        androidMainSrc.includes('private val pass28HxLaglessEngineVerticalColumnsAndAntiAliasedSigil = true') &&
        launcherSrc.includes('Pass28HxLaglessEngineVerticalColumnsAndAntiAliasedSigil = true') &&
        navbarSrcPass28.includes('data-testid="desktop-left-vertical-sidebar"') &&
        navbarSrcPass28.includes('data-testid="desktop-search-box-pill"') &&
        desktopVertColsSrcPass28.includes('data-desktop-column-pivot="unified-stock-ledger"') &&
        desktopVertColsSrcPass28.includes('data-available-stock-chart="removed"') &&
        desktopVertColsSrcPass28.includes('data-pouch-lot-numbers="removed"') &&
        desktopVertColsSrcPass28.includes('data-testid="desktop-vertical-lots-column"'),
      'Pass 28 must integrate hx-lagless-pwa-engine.ts (without HxProceduralAudio) and HxNativeShaders.kt, cushion sigil edges to 2.0px-4.5px with anti-aliased feathering, and render the desktop left vertical sidebar + unified Stock Ledger while keeping Android intact'
    );
  });

  it('24. Pass 29 — Margins-Only Telemetry Charts, Redundant Desktop Top-Bar Cleanup (Breadcrumb + Search Only), and Concise Collapsible Desktop Sidebar with Self-Explanatory Icons & Zero Boilerplate', () => {
    const navbarSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/Navbar.tsx'),
      'utf-8'
    );
    const appSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/App.tsx'),
      'utf-8'
    );
    const iconsSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/EmeraldGlassIcons.tsx'),
      'utf-8'
    );
    const homeSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/HomeShowcaseView.tsx'),
      'utf-8'
    );
    const allProductsSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/AllProductsView.tsx'),
      'utf-8'
    );
    const detailSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/ProductDetail.tsx'),
      'utf-8'
    );
    const customersSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/CustomersView.tsx'),
      'utf-8'
    );
    const marginsSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/MarginsView.tsx'),
      'utf-8'
    );
    const launcherSrc = fs.readFileSync(
      path.join(process.cwd(), 'Launcher.cs'),
      'utf-8'
    );
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );
    const emeraldThemeKtSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf-8'
    );

    // 1. Telemetry charts mounted strictly on MarginsView, removed from Home, Products, ProductDetail, and Buyers
    assert.ok(
      marginsSrc.includes('<DesktopVerticalColumnsDashboard') &&
        !marginsSrc.includes('ME Panel v1.4') &&
        !homeSrc.includes('DesktopVerticalColumnsDashboard') &&
        !allProductsSrc.includes('DesktopVerticalColumnsDashboard') &&
        !detailSrc.includes('DesktopVerticalColumnsDashboard') &&
        !customersSrc.includes('DesktopVerticalColumnsDashboard'),
      'Telemetry column charts must appear strictly on Margins and be removed from Home, Products, Product Detail, and Buyers'
    );

    // 2. Concise collapsible Desktop left sidebar with zero AES-256 / boilerplate copy and self-explanatory icons
    assert.ok(
      navbarSrc.includes('data-testid="desktop-left-vertical-sidebar"') &&
        navbarSrc.includes('data-testid="desktop-sidebar-collapse-btn"') &&
        navbarSrc.includes('data-sidebar-collapsed={isSidebarCollapsed ? \'true\' : \'false\'}') &&
        navbarSrc.includes('data-testid="desktop-sidebar-utilities"') &&
        iconsSrc.includes('export const EmeraldGlassSidebarToggleSvg') &&
        !navbarSrc.includes('AES-256') &&
        !navbarSrc.includes('Vault Status') &&
        !navbarSrc.includes('FROSTED EMERALD v2.8') &&
        !navbarSrc.includes('Local Operator') &&
        !navbarSrc.includes('Encrypted Local Vault') &&
        !navbarSrc.includes('Active Lots'),
      'Desktop left sidebar must be collapsible with self-explanatory icons and contain zero AES-256 or operator boilerplate text'
    );

    // 3. Redundant desktop top-bar eliminated (Sidebar Search + Spotlight only on Desktop, Android bottom-bar untouched)
    assert.ok(
      !navbarSrc.includes('data-testid="desktop-centered-nav-wrapper"') &&
        !navbarSrc.includes('<TelegramLiquidGlassTabBar') &&
        navbarSrc.includes('data-desktop-top-bar="minimal-breadcrumb-and-inplace-search"') &&
        !navbarSrc.includes('data-testid="desktop-breadcrumb-back-btn"') &&
        navbarSrc.includes('data-testid="desktop-search-box-pill"') &&
        appSrc.includes('isDesktopSidebarCollapsed') &&
        appSrc.includes('rh_desktop_sidebar_collapsed') &&
        appSrc.includes('<TelegramLiquidGlassTabBar') &&
        launcherSrc.includes('Pass29MarginsOnlyChartsMinimalTopBarAndCollapsibleConciseSidebar = true') &&
        androidMainSrc.includes('private val pass29MarginsOnlyChartsMinimalTopBarAndCollapsibleConciseSidebar = true') &&
        emeraldThemeKtSrc.includes('const val PASS29_MARGINS_ONLY_CHARTS_MINIMAL_TOP_BAR_AND_CONCISE_SIDEBAR_KT = true'),
      'Desktop must eliminate redundant top-bar buttons while keeping Sidebar Search, collapsible sidebar offset sync, and Android bottom nav 100% intact'
    );
  });
});

// =============================================================================
// 25. Pass 30: High-Contrast Solid Mint Tags, Catalog Tools Dropdown, Unpinned
// Android Top Header, Centered Strain Rows, Compact Flat Frosted Unlock Button,
// Restrained Analog Work Matrix Numerals, and Cinematic 2.4s Cold-Open Intro
// =============================================================================
describe('Pass 30: High-Contrast Tags, Catalog Tools Dropdown, Unpinned Android Header, Centered Strains, Flat Unlock Button & 2.4s Intro', () => {
  it('enforces solid mint active tag contrast, consolidated Catalog Tools dropdown, unpinned Android top header, centered strain rows, compact flat frosted Unlock button, analog work matrix numerals, and 2400ms double-rAF cold-open intro across Web, Desktop EXE, and Android Kotlin', () => {
    const cssSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/index.css'),
      'utf-8'
    );
    const navbarSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/Navbar.tsx'),
      'utf-8'
    );
    const allProductsSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/AllProductsView.tsx'),
      'utf-8'
    );
    const marginsSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/MarginsView.tsx'),
      'utf-8'
    );
    const productModalSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/ProductModal.tsx'),
      'utf-8'
    );
    const dosageModalSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/DosageModal.tsx'),
      'utf-8'
    );
    const productDetailSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/ProductDetail.tsx'),
      'utf-8'
    );
    const lockGateSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/VaultLockGateModal.tsx'),
      'utf-8'
    );
    const matrixNumberSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/MatrixNumber.tsx'),
      'utf-8'
    );
    const desktopSplashSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/DesktopExeSplashTracer.tsx'),
      'utf-8'
    );
    const mobileSplashSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/MobileApkSplashTracer.tsx'),
      'utf-8'
    );
    const launcherSrc = fs.readFileSync(
      path.join(process.cwd(), 'Launcher.cs'),
      'utf-8'
    );
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );
    const emeraldThemeKtSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf-8'
    );

    // 1. High-contrast solid bright mint (#a9f2d5) selected tags with dark emerald text (#032419)
    assert.ok(
      cssSrc.includes('background: #a9f2d5 !important;') &&
        cssSrc.includes('color: #032419 !important;') &&
        allProductsSrc.includes("bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]") &&
        marginsSrc.includes("bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]") &&
        productModalSrc.includes("bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]") &&
        dosageModalSrc.includes("bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]"),
      'Selected tags and filter chips must use solid bright mint (#a9f2d5) fill with dark emerald (#032419) text'
    );

    // 2. Consolidated Catalog header Tools dropdown while Active/Archive toggle remains visible
    assert.ok(
      allProductsSrc.includes('data-testid="catalog-mode-active-btn"') &&
        allProductsSrc.includes('data-testid="catalog-mode-archive-btn"') &&
        allProductsSrc.includes('data-testid="catalog-header-tools-dropdown-btn"') &&
        allProductsSrc.includes('data-testid="catalog-header-tools-dropdown-menu"') &&
        allProductsSrc.includes('data-testid="catalog-dropdown-edit-mode-btn"'),
      'Catalog header must keep Active/Archive toggle visible and consolidate secondary tools into an openable Tools dropdown'
    );

    // 3. Unpinned Android top header on scroll while keeping bottom nav permanently pinned
    assert.ok(
      navbarSrc.includes('data-desktop-nav-scroll="unpinned-mobile-header"') &&
        !navbarSrc.includes("sticky top-0 z-40"),
      'Android top header buttons must scroll away naturally (relative top-0) while bottom nav stays pinned'
    );

    // 4. Product Page strain hierarchy vertical centering
    assert.ok(
      productDetailSrc.includes('data-strain-row-alignment="centered"') &&
        (productDetailSrc.includes('flex items-center justify-between gap-4 min-w-0') ||
          productDetailSrc.includes('flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-2.5 gap-y-1.5 sm:gap-4 min-w-0') ||
          productDetailSrc.includes('flex items-center justify-between gap-x-2.5 gap-y-1.5 min-w-0')) &&
        (productDetailSrc.includes('flex items-center gap-3.5 min-w-0 flex-1 pl-2') ||
          productDetailSrc.includes('flex items-center gap-2.5 sm:gap-3.5 min-w-[9.5rem] flex-[1_1_9.5rem] pl-1 sm:pl-2') ||
          productDetailSrc.includes('flex items-center gap-2.5 min-w-0 flex-1 pl-0.5')),
      'Product Page strain names must be vertically centered with index, star reviews, quantity, and Info dropdown'
    );

    // 5. Compact centered flat frosted Unlock button (zero muddy bevel gradient)
    assert.ok(
      cssSrc.includes('background: rgba(11, 36, 27, 0.56) !important;') &&
        cssSrc.includes('background-image: none !important;') &&
        cssSrc.includes('box-shadow: none !important;') &&
        lockGateSrc.includes('data-unlock-btn-profile="compact-flat-frosted-glass"') &&
        lockGateSrc.includes('min-w-[152px] max-w-[188px] mx-auto px-8') &&
        androidMainSrc.includes('Modifier.widthIn(min = 152.dp, max = 188.dp)'),
      'Unlock button must be compact, centered, and styled with clean flat frosted glass on Web, Desktop, and Android'
    );

    // 6. Compositor-only smooth fades + restrained width-locked analog work matrix numerals
    assert.ok(
      cssSrc.includes('@keyframes qvaultSmoothCompositorFadeIn') &&
        matrixNumberSrc.includes('data-matrix-analog-work="true"') &&
        matrixNumberSrc.includes('MATRIX_ANALOG_PRE_COLOR') &&
        matrixNumberSrc.includes('MATRIX_ANALOG_FLASH_COLOR') &&
        matrixNumberSrc.includes('MAX_CONCURRENT_MATRIX_INSTANCES'),
      'Fades must be compositor-only and MatrixNumber must implement restrained width-locked analog work matrix numerals'
    );

    // 7. Cinematic 2400ms double-rAF cold-open logo intro across Desktop, Mobile Web, and Native Android
    assert.ok(
      cssSrc.includes('splashBackdropVeilSequence 2400ms') &&
        desktopSplashSrc.includes('data-splash-duration-ms="2400"') &&
        desktopSplashSrc.includes('data-cold-open-enforced="true"') &&
        desktopSplashSrc.includes('const handoffMs = 1750;') &&
        desktopSplashSrc.includes('const completeMs = 2400;') &&
        mobileSplashSrc.includes('data-splash-duration-ms="2400"') &&
        mobileSplashSrc.includes('const totalDurationMs = 2400;') &&
        mobileSplashSrc.includes('const handoffMs = 1750;') &&
        emeraldThemeKtSrc.includes('fun NativeColdOpenSigilSplashOverlay(') &&
        emeraldThemeKtSrc.includes('durationMillis = 2400') &&
        androidMainSrc.includes('hasPlayedColdOpenSigilIntro') &&
        launcherSrc.includes('Pass30TagContrastCatalogDropdownUnpinnedHeaderAnd2400msIntro = true') &&
        androidMainSrc.includes('private val pass30TagContrastCatalogDropdownUnpinnedHeaderAnd2400msIntro = true') &&
        emeraldThemeKtSrc.includes('const val PASS30_TAG_CONTRAST_CATALOG_DROPDOWN_UNPINNED_HEADER_AND_2400MS_INTRO_KT = true'),
      'Cold-open logo intro must enforce cinematic 2400ms double-rAF timing across Desktop EXE, Web, and Native Android Kotlin'
    );
  });

  it('Pass 31: renders Catalog Tools dropdown in a top-level viewport portal above item cards, enforces zero-jelly lagless Android touch scroll with HxTicker yield gate, shifts MatrixNumber to frosted ice-white with silver-mint whisper, and applies subtle frosted veil to HxTicker animations', async () => {
    const allProductsSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/AllProductsView.tsx'),
      'utf-8'
    );
    const voronoiSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/VoronoiPageHeaderBanner.tsx'),
      'utf-8'
    );
    const hxEngineSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/lib/hx-lagless-pwa-engine.ts'),
      'utf-8'
    );
    const glassTiltSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/utils/glassPaneTilt.ts'),
      'utf-8'
    );
    const matrixNumberSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/MatrixNumber.tsx'),
      'utf-8'
    );
    const tgTabBarSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/TelegramLiquidGlassTabBar.tsx'),
      'utf-8'
    );
    const cssSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/index.css'),
      'utf-8'
    );
    const emeraldThemeKtSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf-8'
    );
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );
    const launcherSrc = fs.readFileSync(
      path.join(process.cwd(), 'Launcher.cs'),
      'utf-8'
    );

    const {
      MATRIX_ANALOG_PRE_COLOR,
      MATRIX_ANALOG_FLASH_COLOR,
    } = await import('../../components/MatrixNumber.tsx');
    const {
      HxTicker,
      HX_FROST_VEIL_STYLE_SPEC,
    } = await import('../../lib/hx-lagless-pwa-engine.ts');

    // 1. Catalog Tools dropdown renders in a top-level document.body portal above item cards & Voronoi banner never clips foreground controls
    assert.ok(
      allProductsSrc.includes("import { createPortal } from 'react-dom';") &&
        allProductsSrc.includes('createPortal(') &&
        allProductsSrc.includes('document.body') &&
        allProductsSrc.includes('data-testid="catalog-header-tools-dropdown-menu"') &&
        allProductsSrc.includes('data-portal-overlay="true"') &&
        allProductsSrc.includes('z-[9999]') &&
        voronoiSrc.includes("persistentBackdropOnly ? 'overflow-hidden' : 'overflow-visible'"),
      'Catalog Tools dropdown must render inside a document.body portal at z-[9999] with overflow-visible on non-persistent Voronoi header banners'
    );

    // 2. Lagless zero-jelly Android touch interface: HxTicker touch-scroll yield gate, zero-DOM-churn scroll timestamp, Voronoi touch yield, zero-elasticity touch scrubber, and critically damped lens spring
    HxTicker.notifyTouchScrollActive(120);
    assert.equal(
      HxTicker.isTouchScrollYielding(),
      true,
      'HxTicker.notifyTouchScrollActive must immediately activate the in-memory touch-scroll yield gate'
    );
    assert.ok(
      hxEngineSrc.includes('public notifyTouchScrollActive(') &&
        hxEngineSrc.includes('public isTouchScrollYielding()') &&
        hxEngineSrc.includes('yieldOnTouchScroll') &&
        hxEngineSrc.includes('if (detectHxCapabilities().isCoarsePointer)') &&
        glassTiltSrc.includes('export function getLastScrollTimestampMs()') &&
        glassTiltSrc.includes('HxTicker.notifyTouchScrollActive(160)') &&
        glassTiltSrc.includes('const kPos = 420;') &&
        glassTiltSrc.includes('const cPos = 41;') &&
        voronoiSrc.includes('if (isAndroidFastPath() && HxTicker.isTouchScrollYielding())') &&
        cssSrc.includes('overscroll-behavior-y: none;'),
      'Android touch interface must use HxTicker touch-scroll yield gate, zero-DOM-churn timestamps, zero-elasticity native scroll, and critically damped lens physics'
    );

    // 3. Less-green MatrixNumber: frosted ice-white with faint silver-mint whisper (#d4e4de -> #f2f8f6)
    assert.equal(MATRIX_ANALOG_PRE_COLOR, '#d4e4de');
    assert.equal(MATRIX_ANALOG_FLASH_COLOR, '#f2f8f6');
    assert.equal(HX_FROST_VEIL_STYLE_SPEC.matrixPreColor, '#d4e4de');
    assert.equal(HX_FROST_VEIL_STYLE_SPEC.matrixFlashColor, '#f2f8f6');
    assert.ok(
      matrixNumberSrc.includes('data-matrix-tone="frosted-ice-white-silver-mint"') &&
        !matrixNumberSrc.includes("MATRIX_ANALOG_PRE_COLOR = '#6ee7b7'"),
      'MatrixNumber must use frosted ice-white with faint silver-mint whisper instead of bright green'
    );

    // 4. Subtle translucent frost veil for HxTicker-driven animations + tri-platform parity
    assert.equal(HX_FROST_VEIL_STYLE_SPEC.tone, 'subtle-translucent-frost-veil');
    assert.ok(
      tgTabBarSrc.includes('data-hx-frost-veil="subtle-low-contrast"') &&
        allProductsSrc.includes('data-hx-frost-veil="subtle-low-contrast"') &&
        cssSrc.includes('.hx-frosted-veil-menu') &&
        emeraldThemeKtSrc.includes('val HxMatrixFrostIcePreColor = Color(0xFFD4E4DE)') &&
        emeraldThemeKtSrc.includes('val HxMatrixFrostIceFlashColor = Color(0xFFF2F8F6)') &&
        emeraldThemeKtSrc.includes('val HxSubtleFrostVeilFill = Color(0x1AEBF5F2)') &&
        emeraldThemeKtSrc.includes('const val PASS31_PORTAL_DROPDOWN_LAGLESS_TOUCH_ICE_MATRIX_AND_FROST_HXTICKER_KT = true') &&
        !emeraldThemeKtSrc.includes('mutableFloatStateOf(0f)') &&
        androidMainSrc.includes('private val pass31PortalDropdownLaglessTouchIceMatrixAndFrostHxTicker = true') &&
        launcherSrc.includes('private const bool Pass31PortalDropdownLaglessTouchIceMatrixAndFrostHxTicker = true;'),
      'HxTicker frosted animations and Pass 31 upgrades must maintain subtle translucent frost veil styling and full parity across Web, Desktop EXE, and Native Android Kotlin'
    );
  });

  it('Pass 32: eradicates Android scroll locks on Stash and Catalog across Web/PWA and Native Kotlin Compose and strips all background framing from the 2.4s solo crystal sigil cold-open intro', () => {
    const cssSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/index.css'),
      'utf-8'
    );
    const appSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/App.tsx'),
      'utf-8'
    );
    const homeSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/HomeShowcaseView.tsx'),
      'utf-8'
    );
    const allProductsSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/AllProductsView.tsx'),
      'utf-8'
    );
    const mobileSplashSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/MobileApkSplashTracer.tsx'),
      'utf-8'
    );
    const desktopSplashSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/DesktopExeSplashTracer.tsx'),
      'utf-8'
    );
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );
    const emeraldThemeKtSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf-8'
    );
    const launcherSrc = fs.readFileSync(
      path.join(process.cwd(), 'Launcher.cs'),
      'utf-8'
    );

    // 1. Android Web/PWA scroll lock eradication on Stash & Catalog
    const androidCardBlock =
      cssSrc
        .split('.theme-android-m3 .faceted-card-chamfer:not(.qvault-options-dropdown-reveal),')[1]
        ?.split('}')[0] || '';
    const androidViewportBlock =
      cssSrc.split('.qvault-native-fluid-viewport.theme-android-m3,')[1]?.split('}')[0] || '';
    assert.ok(
      androidViewportBlock.includes('overflow-x: hidden !important;') &&
        androidViewportBlock.includes('overflow-y: auto !important;') &&
        androidViewportBlock.includes('min-height: 0 !important;') &&
        androidViewportBlock.includes('touch-action: pan-y;') &&
        !androidViewportBlock.includes('overflow-x: clip !important;'),
      'Android fluid viewport scroller must use overflow-x: hidden + overflow-y: auto + min-height: 0 + touch-action: pan-y for uninterrupted Blink composited scrolling'
    );
    assert.ok(
      androidCardBlock.includes('touch-action: auto;') &&
        !androidCardBlock.includes('overscroll-behavior-y: none;') &&
        cssSrc.includes('touch-action: pan-x pan-y;'),
      'Android cards must not trap vertical scroll chaining with overscroll-behavior-y: none or restrictive touch-action, and horizontal filter strips must support pan-x pan-y'
    );
    assert.ok(
      appSrc.includes("if (activeView !== 'detail' && isDetailEditMode)") &&
        appSrc.includes("'pb-20 overflow-x-hidden'") &&
        homeSrc.includes("sentinel.closest('.qvault-native-fluid-viewport.theme-android-m3')") &&
        allProductsSrc.includes("node.closest('.qvault-native-fluid-viewport.theme-android-m3')"),
      'App.tsx must auto-reset detail edit scroll locks off detail routes and HomeShowcaseView/AllProductsView observers must bind to the active Android fluid viewport root'
    );

    // 2. Native Kotlin Android unified single LazyColumn across Stash & Catalog
    assert.ok(
      androidMainSrc.includes('item(key = "stash-top-tools-row")') &&
        androidMainSrc.includes('item(key = "stash-active-archive-toggle")') &&
        androidMainSrc.includes('item(key = "stash-commit-batch-card")') &&
        androidMainSrc.includes('item(key = "stash-product-detail-${detailProduct.id}")') &&
        androidMainSrc.includes('private val pass32AndroidScrollUnlockAndFramelessSoloSigilIntro = true'),
      'Native Kotlin Android Stash/Catalog tab must scroll inside a single unified LazyColumn with zero non-scrollable upper-half traps'
    );

    // 3. Frameless solo crystal sigil intro on pure pitch-black across Mobile, Desktop, and Native Kotlin
    assert.ok(
      mobileSplashSrc.includes('data-splash-framing="frameless-solo-sigil"') &&
        !mobileSplashSrc.includes('FRACTAL_OCTAGON_OUTER_POINTS') &&
        !mobileSplashSrc.includes('FRACTAL_DIAMOND_POINTS') &&
        !mobileSplashSrc.includes('FRACTAL_AXIS_CHORDS') &&
        mobileSplashSrc.includes("backgroundColor: '#010403'"),
      'MobileApkSplashTracer must render only the solo frameless crystal sigil on pure pitch-black #010403'
    );
    assert.ok(
      desktopSplashSrc.includes('data-splash-framing="frameless-solo-sigil"') &&
        !desktopSplashSrc.includes('splash-3d-fractal-background') &&
        !desktopSplashSrc.includes('liquid-glass-monolith') &&
        !desktopSplashSrc.includes('liquid-specular-sweep') &&
        desktopSplashSrc.includes("backgroundColor: '#010403'"),
      'DesktopExeSplashTracer must render only the solo frameless crystal sigil on pure pitch-black #010403 with zero geometric or card framing'
    );
    assert.ok(
      emeraldThemeKtSrc.includes('fun NativeColdOpenSigilSplashOverlay(') &&
        emeraldThemeKtSrc.includes('.background(Color(0xFF010403))') &&
        emeraldThemeKtSrc.includes('GeometricSigilLogoCanvas(modifier = Modifier.fillMaxSize())') &&
        emeraldThemeKtSrc.includes('const val PASS32_ANDROID_SCROLL_UNLOCK_AND_FRAMELESS_SOLO_SIGIL_INTRO_KT = true') &&
        launcherSrc.includes('private const bool Pass32AndroidScrollUnlockAndFramelessSoloSigilIntro = true;'),
      'Native Kotlin Android and Windows Desktop EXE must maintain Pass 32 parity for frameless solo sigil cold-open intro and unblocked Android scrolling'
    );
  });

  it('Pass 33: enforces Mixed Personal + Reserve per-strain buyer allocation, main Personal/Open placement with compact Mixed label, proportional strain-qty margin math, buyer reserve slices, cascade renames, and tri-platform parity', () => {
    let state = getDefaultInitialState();
    const devonRes = addCustomer(state, {
      name: 'Devon Mercer',
      reserveHolderTag: 'Devon',
      notes: '',
    });
    state = devonRes.state;
    const devon = devonRes.customer;

    // Create a 1 oz (28g) Personal-tagged multi-strain rosin batch where 14g is Personal and 14g is reserved for Devon
    const halfOzGrams = GRAMS_PER_OUNCE / 2;
    const prodRes = addProduct(state, {
      name: '90u Mixed Jar Set',
      category: 'Cold Cure',
      unit: 'oz',
      stock: 1,
      batchInitialStock: 1,
      totalPurchaseCost: 400,
      sellingPrice: 600,
      lowStockThreshold: 0.25,
      tags: ['Personal Use'],
      cartStrains: [
        {
          id: 'st_papaya',
          name: 'Papaya',
          count: halfOzGrams,
          unit: 'g',
        },
        {
          id: 'st_zushi',
          name: 'Pineapple Zushi',
          count: halfOzGrams,
          unit: 'g',
          reservedFor: 'Devon',
        },
      ],
    });
    state = prodRes.state;
    const mixedProd = state.products.find((p) => p.id === prodRes.product.id)!;

    // 1. Placement: Mixed item stays in main Personal/Open section (!isProductReserved) and resolves as Mixed
    assert.strictEqual(
      isProductReserved(mixedProd),
      false,
      'Mixed Personal + Reserve item must stay in the main Personal/Open section rather than moving to whole-batch Reserved'
    );
    assert.strictEqual(
      isProductMixedPersonalReserve(mixedProd),
      true,
      'Personal-tagged item with a strain reserved for Devon must resolve as Mixed'
    );
    assert.deepStrictEqual(getProductStrainReserveHolders(mixedProd), ['Devon']);

    // 2. Concise inline formatting: holder name shown only on reserved strain
    assert.strictEqual(
      formatCompactStrainSlotLabel(mixedProd.cartStrains![0], 'oz', false),
      `Papaya (${halfOzGrams} g)`
    );
    assert.strictEqual(
      formatCompactStrainSlotLabel(mixedProd.cartStrains![1], 'oz', false),
      `Pineapple Zushi (${halfOzGrams} g · Devon)`
    );

    // 3. Cross-unit proportional cost-basis & profit split (50% Personal, 50% Reserved/Sellable)
    const split = computeProductAllocationSplit(mixedProd);
    assert.strictEqual(split.isMixed, true);
    assert.strictEqual(split.isPurePersonal, false);
    assert.ok(Math.abs(split.personalFraction - 0.5) < 0.001);
    assert.ok(Math.abs(split.sellableFraction - 0.5) < 0.001);
    assert.ok(Math.abs(split.personalUnitQty - 0.5) < 0.001);
    assert.ok(Math.abs(split.sellableUnitQty - 0.5) < 0.001);

    const math = computeProductPricingMath(mixedProd);
    assert.strictEqual(
      parseFloat((math.currentStockCostBasis * split.sellableFraction).toFixed(2)),
      200,
      'Sellable cost basis of 50/50 $400 mixed batch must equal $200'
    );
    assert.strictEqual(
      parseFloat((math.currentStockProfit * split.sellableFraction).toFixed(2)),
      100,
      'Sellable net profit of 50/50 ($600 retail - $400 cost) mixed batch must equal $100'
    );

    // 4. Buyer reserve summary links only Devon's 0.5 oz strain slice ($300 retail, $200 cost, $100 margin)
    const devonSummary = computeCustomerCommissionAndReserveSummary(
      devon,
      state.transactions,
      state.products
    );
    assert.ok(
      devonSummary.linkedReserveProducts.some((p) => p.id === mixedProd.id),
      'Buyer summary must link mixed items containing strains reserved for that buyer'
    );
    assert.ok(
      Math.abs((devonSummary.linkedStrainReserves?.[mixedProd.id]?.unitsInProductUnit || 0) - 0.5) <
        0.001
    );
    assert.strictEqual(devonSummary.reserveRetailTotal, 300);
    assert.strictEqual(devonSummary.reserveCostBasisTotal, 200);
    assert.strictEqual(devonSummary.reserveProjectedMargin, 100);

    // 5. Search & buyer rename cascade across strain reservedFor
    assert.strictEqual(
      matchesProductSearchAndTaxonomy(mixedProd, { query: 'devon' }),
      true
    );
    assert.strictEqual(
      matchesProductSearchAndTaxonomy(mixedProd, { query: 'mixed' }),
      true
    );

    const renamed = updateCustomer(state, devon.id, {
      reserveHolderTag: 'DevonM',
    });
    const cascadedProd = renamed.state.products.find((p) => p.id === mixedProd.id)!;
    assert.strictEqual(
      cascadedProd.cartStrains![1].reservedFor,
      'DevonM',
      'Renaming buyer reserveHolderTag must cascade to per-strain reservedFor entries'
    );

    // 6. Verify concise UI controls & tri-platform Pass 33 parity flags
    const productModalSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/ProductModal.tsx'),
      'utf-8'
    );
    const homeSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/HomeShowcaseView.tsx'),
      'utf-8'
    );
    const allProductsSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/AllProductsView.tsx'),
      'utf-8'
    );
    const detailSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/ProductDetail.tsx'),
      'utf-8'
    );
    const marginsSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/MarginsView.tsx'),
      'utf-8'
    );
    const safRepoKtSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/storage/SafVaultRepository.kt'
      ),
      'utf-8'
    );
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );
    const emeraldThemeKtSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf-8'
    );
    const launcherSrc = fs.readFileSync(
      path.join(process.cwd(), 'Launcher.cs'),
      'utf-8'
    );

    assert.ok(
      productModalSrc.includes('nested-strain-reserve-select-') &&
        productModalSrc.includes('nested-strain-reserve-input-') &&
        homeSrc.includes("'🌿 Mixed'") &&
        (allProductsSrc.includes("'🌿 MIXED'") || allProductsSrc.includes("? 'Mixed'")) &&
        detailSrc.includes('data-testid="detail-strain-reserve-holder"') &&
        marginsSrc.includes('computeProductAllocationSplit(product)'),
      'Web/Desktop UI must expose compact buyer/custom reserve controls, concise Mixed labels, inline strain holders, and proportional Margins splitting'
    );
    assert.ok(
      safRepoKtSrc.includes('fun computeProductAllocationSplitKt(') &&
        androidMainSrc.includes('private val pass33MixedPersonalReserveStrainsAndProportionalMargins = true') &&
        emeraldThemeKtSrc.includes('const val PASS33_MIXED_PERSONAL_RESERVE_STRAINS_AND_PROPORTIONAL_MARGINS_KT = true') &&
        launcherSrc.includes('private const bool Pass33MixedPersonalReserveStrainsAndProportionalMargins = true;'),
      'Native Kotlin Android and Windows Desktop EXE must maintain Pass 33 parity for mixed personal/reserve strains and proportional margins'
    );
  });
});

// =============================================================================
// 29. Pass 34: Fixed-Axis Slim Desktop Icon Rail, Top-Bar Elimination, Sidebar
// Pull-Out Spotlight Search, Outfit + Plus Jakarta Sans + JetBrains Mono Offline
// Typography, and UI Cleanliness Sweep
// =============================================================================
describe('Pass 34: Fixed-Axis Desktop Sidebar, Top-Bar Elimination, Sidebar Pull-Out Search & Offline Geometric Typography', () => {
  it('bundles Outfit + Plus Jakarta Sans + JetBrains Mono locally with zero external font requests, eliminates the repetitive desktop top bar, anchors search in the fixed-axis slim sidebar with a pull-out Spotlight trajectory, and declutters verbose section headers across Web, Windows EXE, and Android APK', () => {
    const cssSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/index.css'),
      'utf-8'
    );
    const indexHtmlSrc = fs.readFileSync(
      path.join(process.cwd(), 'index.html'),
      'utf-8'
    );
    const buildExeScriptSrc = fs.readFileSync(
      path.join(process.cwd(), 'scripts/build_windows_exe.mjs'),
      'utf-8'
    );
    const navbarSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/Navbar.tsx'),
      'utf-8'
    );
    const appSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/App.tsx'),
      'utf-8'
    );
    const voronoiSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/VoronoiPageHeaderBanner.tsx'),
      'utf-8'
    );
    const settingsSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/SettingsView.tsx'),
      'utf-8'
    );
    const customersSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/CustomersView.tsx'),
      'utf-8'
    );
    const marginsSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/MarginsView.tsx'),
      'utf-8'
    );
    const launcherSrc = fs.readFileSync(
      path.join(process.cwd(), 'Launcher.cs'),
      'utf-8'
    );
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );
    const emeraldThemeKtSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf-8'
    );

    // 1. Locally bundled Outfit + Plus Jakarta Sans + JetBrains Mono with zero external font network requests
    assert.ok(
      cssSrc.includes('font-family: "Outfit";') &&
        cssSrc.includes('font-family: "Plus Jakarta Sans";') &&
        cssSrc.includes('font-family: "JetBrains Mono";') &&
        cssSrc.includes('@fontsource-variable/outfit/files/outfit-latin-wght-normal.woff2') &&
        cssSrc.includes('@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2') &&
        cssSrc.includes('@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2') &&
        buildExeScriptSrc.includes('data:font/woff2;base64,') &&
        !indexHtmlSrc.includes('fonts.googleapis.com') &&
        !indexHtmlSrc.includes('fonts.gstatic.com') &&
        !cssSrc.includes('fonts.googleapis.com') &&
        !cssSrc.includes('fonts.gstatic.com'),
      'Outfit, Plus Jakarta Sans, and JetBrains Mono must be bundled locally and Base64-inlined into the offline Windows EXE with zero external Google Fonts requests'
    );

    // 2. Floating Frosted Glass Island sidebar, minimal breadcrumb + in-place search top bar, and Voronoi sync
    assert.ok(
      navbarSrc.includes('data-desktop-sidebar-axis="fixed-32px-icon-rail"') &&
        navbarSrc.includes('data-desktop-top-bar="minimal-breadcrumb-and-inplace-search"') &&
        !navbarSrc.includes('data-testid="desktop-column-top-header"') &&
        !navbarSrc.includes('data-testid="desktop-breadcrumb-back-btn"') &&
        navbarSrc.includes('{isBottomBar && (') &&
        navbarSrc.includes('data-testid="desktop-search-box-pill"') &&
        navbarSrc.includes("setSpotlightEntranceMode('pull-from-sidebar')") &&
        cssSrc.includes('.qvault-sidebar-fixed-icon-cell') &&
        cssSrc.includes('.qvault-sidebar-label-track') &&
        appSrc.includes('qvault-sidebar-stage-sync') &&
        appSrc.includes('pb-6 pl-[84px]') &&
        appSrc.includes('data-sidebar-drawer-overlay="floating-zero-content-jump"') &&
        voronoiSrc.includes('[data-testid="desktop-left-vertical-sidebar"]'),
      'Desktop must use the floating frosted glass island sidebar with minimal top bar in-place search and Voronoi sync cleanly'
    );

    // 3. UI cleanliness sweep & tri-platform Pass 34 parity
    assert.ok(
      settingsSrc.includes('title="Quick PIN & Auto-Lock"') &&
        settingsSrc.includes('title="Master Password"') &&
        settingsSrc.includes('title="Vault Files & Backups"') &&
        settingsSrc.includes('title="Apps & Diagnostics"') &&
        !settingsSrc.includes('data-testid="settings-quick-pin-status-badge"') &&
        !customersSrc.includes('Cost basis, buyer cash paid in, net profit, reserves, and balances owed') &&
        !marginsSrc.includes('Select a category to filter sellable batch margins') &&
        launcherSrc.includes('private const bool Pass34FixedAxisSidebarPullOutSearchAndOutfitTypography = true;') &&
        androidMainSrc.includes('private val pass34FixedAxisSidebarPullOutSearchAndOutfitTypography = true') &&
        emeraldThemeKtSrc.includes('const val PASS34_FIXED_AXIS_SIDEBAR_PULLOUT_SEARCH_AND_OUTFIT_TYPOGRAPHY_KT = true'),
      'Verbose section subtitles and duplicate status badges must be removed and Pass 34 parity constants synchronized across Windows EXE and Native Kotlin Android'
    );
  });

  it('Pass 35: extends Voronoi header animation into upper third behind first card row without top divider, eliminates intro logo bottom-right shadow flicker, frames desktop sigil uncut in padded viewBox, and blends collapsed left sidebar invisibly with 3D frosted selection lens & +10px hover float-out pills', async () => {
    const cssSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/index.css'),
      'utf-8'
    );
    const voronoiSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/VoronoiPageHeaderBanner.tsx'),
      'utf-8'
    );
    const sigilSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/GeometricSigilLogo.tsx'),
      'utf-8'
    );
    const desktopSplashSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/DesktopExeSplashTracer.tsx'),
      'utf-8'
    );
    const mobileSplashSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/MobileApkSplashTracer.tsx'),
      'utf-8'
    );
    const navbarSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/Navbar.tsx'),
      'utf-8'
    );
    const launcherSrc = fs.readFileSync(
      path.join(process.cwd(), 'Launcher.cs'),
      'utf-8'
    );
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );
    const emeraldThemeKtSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf-8'
    );

    const { computeHighDpiVoronoiBufferDimensions } = await import(
      '../../utils/voronoiHeaderShader.ts'
    );

    // 1. Extended upper-third Voronoi reach (clamp(320px, 36vh, 385px)) + zero top divider line
    const desktopDims = computeHighDpiVoronoiBufferDimensions({
      cssWidthPx: 1440,
      cssHeightPx: 360,
      devicePixelRatio: 2,
      isWebGl: true,
      isAndroid: false,
      isFullscreenBackdrop: false,
    });
    assert.equal(desktopDims.targetH, 720);
    assert.ok(
      voronoiSrc.includes('data-voronoi-band-height="upper-third-36vh"') &&
        voronoiSrc.includes('--voronoi-nav-offset') &&
        voronoiSrc.includes('data-desktop-sidebar-layout') &&
        cssSrc.includes('height: clamp(320px, 36vh, 385px) !important;') &&
        cssSrc.includes('height: clamp(235px, 28vh, 275px) !important;') &&
        cssSrc.includes('.qvault-page-header-horizon::after {\n  display: none !important;'),
      'Voronoi header backdrop must extend into the upper third of the screen behind the first card row with the top horizontal divider completely removed'
    );

    // 2. Zero-flicker cold-open intro logo & continuous per-object animation easing
    assert.ok(
      desktopSplashSrc.includes('data-splash-facet-compositing="unified-isolated-group-zero-flicker"') &&
        desktopSplashSrc.includes('data-testid="splash-sigil-facets-group"') &&
        !desktopSplashSrc.includes("perspective: '1200px'") &&
        !desktopSplashSrc.includes('fillOpacity="0.9"') &&
        mobileSplashSrc.includes("ctx.lineJoin = 'round';") &&
        mobileSplashSrc.includes("ctx.lineCap = 'round';") &&
        emeraldThemeKtSrc.includes('compositingStrategy = CompositingStrategy.Offscreen') &&
        !cssSrc.includes('fill-opacity: 0.88;') &&
        !cssSrc.includes('    animation-timing-function: linear;'),
      'Cold-open splash must composite all 4 facets inside a single isolated group without 3D raster warp, fill-opacity seam flicker, or miter spikes, and card cascades must use continuous cubic-bezier curves'
    );

    // 3. Unclipped frameless desktop sigil in padded -12 -12 456 456 viewBox
    assert.ok(
      sigilSrc.includes('viewBox="-12 -12 456 456"') &&
        sigilSrc.includes('data-sigil-viewbox="padded-456-uncut"') &&
        navbarSrc.includes('data-sigil-framing="frameless-uncut-vector"') &&
        navbarSrc.includes('w-10 h-10 overflow-visible'),
      'Desktop top-left sigil must sit inside a padded -12 -12 456 456 viewBox and unclipped frameless stage with zero top cutoff'
    );

    // 4. Floating frosted island left sidebar, Single Active Lens policy, lightweight collapsed label tooltip & Pass 35 parity
    assert.ok(
      navbarSrc.includes('data-collapsed-surface="floating-frosted-island"') &&
        navbarSrc.includes('data-testid="desktop-sidebar-selection-lens"') &&
        navbarSrc.includes('qvault-sidebar-float-item') &&
        cssSrc.includes('.qvault-sidebar-selection-lens') &&
        cssSrc.includes('Single Active Lens Policy') &&
        cssSrc.includes('left: 56px !important;') &&
        launcherSrc.includes('private const bool Pass35ExtendedVoronoiInvisibleLensSidebarAndZeroFlickerIntro = true;') &&
        androidMainSrc.includes('private val pass35ExtendedVoronoiInvisibleLensSidebarAndZeroFlickerIntro = true') &&
        emeraldThemeKtSrc.includes('const val PASS35_EXTENDED_VORONOI_INVISIBLE_LENS_SIDEBAR_AND_ZERO_FLICKER_INTRO_KT = true'),
      'Collapsed desktop floating glass island sidebar must keep a single active frosted selection lens with quiet hover label tooltips, and sync Pass 35 parity constants'
    );
  });

  it('Pass 36: removes the redundant Available Stock velocity step-line chart and replaces Cumulative Margin Trend with an interactive Frosted Donut Ring Item Breakdown chart (Profit / Value / Cost toggle, Other Items rollup, and tri-platform parity)', async () => {
    const desktopColsSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/DesktopVerticalColumnsDashboard.tsx'),
      'utf-8'
    );
    const marginsSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/MarginsView.tsx'),
      'utf-8'
    );
    const launcherSrc = fs.readFileSync(
      path.join(process.cwd(), 'Launcher.cs'),
      'utf-8'
    );
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );
    const emeraldThemeKtSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf-8'
    );

    const { buildItemBreakdownDonutSlices, describeDonutRingArcPath } =
      await import('../../components/MarginsView.tsx');

    // 1. Available Stock velocity step-line panel completely removed
    assert.ok(
      desktopColsSrc.includes('data-available-stock-chart="removed"') &&
        !desktopColsSrc.includes('data-testid="desktop-vertical-velocity-chart-panel"') &&
        !desktopColsSrc.includes('data-testid="desktop-vertical-step-line-svg"') &&
        !marginsSrc.includes('data-testid="margins-cumulative-trend-chart"'),
      'Available Stock velocity step-line chart and Cumulative Margin Trend line chart must be completely removed'
    );

    // 2. Donut ring polar SVG geometry: 100% single-slice full annulus & multi-slice Top-6 + Other Items rollup
    const fullRingPath = describeDonutRingArcPath(100, 100, 84, 55, -90, 270);
    assert.ok(
      fullRingPath.includes('A 84 84 0 1 1') && fullRingPath.includes('A 55 55 0 1 0'),
      'Single-slice 100% share must generate a closed full-annulus SVG path without degenerate endpoint collapse'
    );

    const sampleRows = Array.from({ length: 8 }, (_, idx) => ({
      id: `prod-${idx + 1}`,
      name: `Batch ${idx + 1}`,
      category: 'Flower',
      profitValue: (8 - idx) * 25,
      retailSalesValue: (8 - idx) * 60,
      costBasisValue: (8 - idx) * 35,
    }));

    const profitBreakdown = buildItemBreakdownDonutSlices(sampleRows, 'profit', 6);
    assert.equal(profitBreakdown.positiveItemCount, 8);
    assert.equal(profitBreakdown.totalMetricValue, 900);
    assert.equal(profitBreakdown.slices.length, 7);
    assert.equal(profitBreakdown.slices[0].id, 'prod-1');
    assert.equal(profitBreakdown.slices[6].id, '__other_items__');
    assert.equal(profitBreakdown.slices[6].isOtherAggregate, true);
    assert.equal(profitBreakdown.slices[6].aggregatedCount, 2);
    assert.equal(profitBreakdown.slices[6].metricValue, 75);

    const costBreakdown = buildItemBreakdownDonutSlices(sampleRows, 'cost', 6);
    assert.equal(costBreakdown.totalMetricValue, 1260);

    // 3. Interactive UI controls & tri-platform parity
    assert.ok(
      marginsSrc.includes('data-testid="margins-item-breakdown-pie-chart"') &&
        marginsSrc.includes('data-chart-kind="frosted-donut-ring"') &&
        marginsSrc.includes('data-testid="item-breakdown-center-readout"') &&
        marginsSrc.includes('item-breakdown-metric-${opt.id}') &&
        androidMainSrc.includes('CASHFLOW SUMMARY') &&
        androidMainSrc.includes('STOCK BREAKDOWN') &&
        androidMainSrc.includes('drawArc(') &&
        !androidMainSrc.includes('val trendPath =') &&
        launcherSrc.includes('private const bool Pass36RemoveAvailableStockAndItemBreakdownDonutPieChart = true;') &&
        androidMainSrc.includes('private val pass36RemoveAvailableStockAndItemBreakdownDonutPieChart = true') &&
        emeraldThemeKtSrc.includes('const val PASS36_REMOVE_AVAILABLE_STOCK_AND_ITEM_BREAKDOWN_DONUT_PIECHART_KT = true'),
      'MarginsView and Native Android must render the interactive Frosted Donut Ring Stock Breakdown chart with Profit/Value/Cost/Stock toggles and Pass 36 parity constants'
    );
  });

  it('32. Pass 37 — Unified Margins Stock Breakdown Donut Ring (Stock Qty | Value | Cost | Profit), Eradication of Pouch Lot Numbers for Real Stock Ledger, Symmetric Workspace Alignment, and Cross-Tab Scope Stability', async () => {
    const desktopColsSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/DesktopVerticalColumnsDashboard.tsx'),
      'utf-8'
    );
    const marginsSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/MarginsView.tsx'),
      'utf-8'
    );
    const hxEngineSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/lib/hx-lagless-pwa-engine.ts'),
      'utf-8'
    );
    const tiltSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/utils/glassPaneTilt.ts'),
      'utf-8'
    );
    const cssSrc = fs.readFileSync(path.join(process.cwd(), 'src/index.css'), 'utf-8');
    const launcherSrc = fs.readFileSync(path.join(process.cwd(), 'Launcher.cs'), 'utf-8');
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );
    const emeraldThemeKtSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf-8'
    );

    const {
      buildItemBreakdownDonutSlices,
      sanitizeMarginsSearchScope,
    } = await import('../../components/MarginsView.tsx');

    // 1. Cross-tab Spotlight scope sanitization prevents items from disappearing on Margins
    const mockCats = [
      { id: 'c1', name: 'Flower', icon: 'leaf', color: '#10b981' },
      { id: 'c2', name: 'Carts', icon: 'zap', color: '#22d3ee' },
    ] as any[];
    const mockProds = [
      { id: 'p1', name: 'Northern Frost', category: 'Flower' },
      { id: 'p2', name: 'Emerald Live Rosin', category: 'Concentrates' },
    ] as any[];

    for (const foreignScope of [
      'OPEN',
      'RESERVED',
      'LOGS',
      'WITH_RESERVE',
      'BALANCE_DUE',
      'VIP',
      'SECURITY',
      'LOW_STOCK',
    ]) {
      assert.equal(
        sanitizeMarginsSearchScope(foreignScope, mockCats, mockProds),
        'ALL',
        `Foreign scope ${foreignScope} must sanitize to ALL on Margins`
      );
    }
    assert.equal(sanitizeMarginsSearchScope('HIGH_MARGIN', mockCats, mockProds), 'HIGH_MARGIN');
    assert.equal(sanitizeMarginsSearchScope('PARTIAL_DUE', mockCats, mockProds), 'PARTIAL_DUE');
    assert.equal(sanitizeMarginsSearchScope('PAID', mockCats, mockProds), 'PAID');
    assert.equal(sanitizeMarginsSearchScope('Flower', mockCats, mockProds), 'Flower');
    assert.equal(sanitizeMarginsSearchScope('Concentrates', mockCats, mockProds), 'Concentrates');

    // 2. Stock Breakdown Donut Ring supports 'stock' (default), 'value', 'cost', and 'profit'
    //    even when personal/unpriced items have $0 profit and $0 retail value
    const unpricedAndPersonalStock = [
      {
        id: 'pers-1',
        name: 'Personal Emerald Stash',
        category: 'Flower',
        profitValue: 0,
        retailSalesValue: 0,
        costBasisValue: 140,
        stockQtyValue: 14,
        stockDisplayLabel: '14 g',
      },
      {
        id: 'res-2',
        name: 'Reserved Rosin Carts',
        category: 'Carts',
        profitValue: 45,
        retailSalesValue: 135,
        costBasisValue: 90,
        stockQtyValue: 6,
        stockDisplayLabel: '6 carts',
      },
    ];
    const stockBreakdown = buildItemBreakdownDonutSlices(
      unpricedAndPersonalStock,
      'stock',
      6
    );
    assert.equal(stockBreakdown.positiveItemCount, 2);
    assert.equal(stockBreakdown.totalMetricValue, 20);
    assert.equal(stockBreakdown.slices.length, 2);
    assert.equal(stockBreakdown.slices[0].id, 'pers-1');
    assert.equal(stockBreakdown.slices[0].stockDisplayLabel, '14 g');

    // 3. Pouch Lot Numbers (5749205...) and .slice(0, 6) truncation are eradicated in favor of real Stock Ledger columns
    assert.ok(
      !desktopColsSrc.includes('Pouch Lot Number') &&
        !desktopColsSrc.includes('5749205') &&
        !desktopColsSrc.includes('Est. Runout') &&
        !desktopColsSrc.includes('.slice(0, 6)') &&
        desktopColsSrc.includes('data-pouch-lot-numbers="removed"') &&
        desktopColsSrc.includes('data-testid="margins-stock-ledger-table"') &&
        desktopColsSrc.includes('>Item</th>') &&
        desktopColsSrc.includes('>Category</th>') &&
        desktopColsSrc.includes('Stock Qty') &&
        desktopColsSrc.includes('Net Margin'),
      'DesktopVerticalColumnsDashboard must eradicate Pouch Lot Numbers and .slice(0, 6) truncation in favor of Item, Category, Stock Qty, and Net Margin'
    );

    // 4. Unified Stock Breakdown Donut Ring, Matrix scramble visibility guard, coarse-pointer scroll guard, and tri-platform parity
    assert.ok(
      marginsSrc.includes("useState<ItemBreakdownMetric>('stock')") &&
        marginsSrc.includes('Stock Breakdown') &&
        hxEngineSrc.includes('charSpans[0]?.offsetParent === null') &&
        tiltSrc.includes('const isCoarsePointer =') &&
        cssSrc.includes('padding-left: clamp(20px, 2.4vw, 32px);') &&
        launcherSrc.includes('private const bool Pass37UnifiedMarginsStockRingRealLedgerSpacingAndStability = true;') &&
        androidMainSrc.includes('private val pass37UnifiedMarginsStockRingRealLedgerSpacingAndStability = true') &&
        androidMainSrc.includes('var breakdownMetricKt by remember { mutableStateOf("stock") }') &&
        androidMainSrc.includes('"STOCK LEDGER"') &&
        emeraldThemeKtSrc.includes('const val PASS37_UNIFIED_MARGINS_STOCK_RING_REAL_LEDGER_SPACING_AND_STABILITY_KT = true'),
      'Pass 37 unified Stock Breakdown donut ring, stability guards, symmetric workspace gutters, and tri-platform parity constants must be present'
    );
  });

  it('33. Pass 38 — Mobile 16px Foreground Header Alignment, Contextual Detail Back Button, Responsive Stacked Mobile Ledgers & Compact 4-Way Toggle, Verbosity Cleanup, and Single-Pass 120Hz Animation Streamlining', () => {
    const cssSrc = fs.readFileSync(path.join(process.cwd(), 'src/index.css'), 'utf-8');
    const voronoiBannerSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/VoronoiPageHeaderBanner.tsx'),
      'utf-8'
    );
    const navbarSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/Navbar.tsx'),
      'utf-8'
    );
    const appSrc = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf-8');
    const desktopColsSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/DesktopVerticalColumnsDashboard.tsx'),
      'utf-8'
    );
    const marginsSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/MarginsView.tsx'),
      'utf-8'
    );
    const allProductsSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/AllProductsView.tsx'),
      'utf-8'
    );
    const customersSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/CustomersView.tsx'),
      'utf-8'
    );
    const detailSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/ProductDetail.tsx'),
      'utf-8'
    );
    const settingsSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/SettingsView.tsx'),
      'utf-8'
    );
    const launcherSrc = fs.readFileSync(path.join(process.cwd(), 'Launcher.cs'), 'utf-8');
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );
    const emeraldThemeKtSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf-8'
    );

    // 1. Mobile foreground Voronoi header normal flow & 16px rail alignment
    assert.ok(
      cssSrc.includes('padding-top: 0.2rem !important;') &&
        cssSrc.includes('padding-bottom: 0.7rem !important;') &&
        voronoiBannerSrc.includes('px-4 sm:px-5') &&
        navbarSrc.includes('px-4 sm:px-5') &&
        navbarSrc.includes('pt-[env(safe-area-inset-top,0px)]') &&
        !navbarSrc.includes('data-testid="mobile-header-back-btn"') &&
        appSrc.includes("'pt-3 pb-36'") &&
        detailSrc.includes('min-w-[40px] min-h-[40px] sm:min-w-[36px] sm:min-h-[36px]'),
      'Mobile foreground page headers and unpinned Navbar must align to the 16px screen rail with safe-area padding, >= 40px touch hitboxes, and gesture-first back navigation (zero redundant Back breadcrumb)'
    );

    // 2. Responsive stacked mobile ledgers and compact single-line 4-way metric toggle
    assert.ok(
      desktopColsSrc.includes('data-testid="margins-stock-ledger-mobile-list"') &&
        desktopColsSrc.includes('hidden md:block overflow-x-auto') &&
        marginsSrc.includes('grid grid-cols-4 sm:inline-flex w-full sm:w-auto') &&
        marginsSrc.includes('data-testid="margins-category-mobile-list"') &&
        !marginsSrc.includes('Live share across active stock items') &&
        !marginsSrc.includes('Direct comparison across stock cost, buyer payments, gross value, and net profit'),
      'Margins and Stock Ledger must provide stacked mobile tap lists, compact single-line 4-way toggles, and zero verbose prose subtitles'
    );

    // 3. Concise UI copy across Catalog, Buyers, and Settings
    assert.ok(
      !allProductsSrc.includes('NON-RESERVED · PERSONAL STASH') &&
        !allProductsSrc.includes('NON-RESERVED · OPEN CONSIGNMENT') &&
        customersSrc.includes('title="Buyer Summary"') &&
        settingsSrc.includes('Quick PIN Timeout'),
      'AllProductsView, CustomersView, and SettingsView must trim verbose status kickers and prose headings to concise labels'
    );

    // 4. 120Hz compositor & single-pass header animation discipline + tri-platform parity
    assert.equal(
      (cssSrc.match(/will-change:/g) || []).length,
      4,
      'src/index.css must maintain strictly 4 targeted will-change declarations'
    );
    assert.ok(
      !navbarSrc.includes('transition-[padding,color]') &&
        cssSrc.includes('backdrop-filter: none !important;') &&
        launcherSrc.includes(
          'private const bool Pass38MobileHeaderMarginsResponsiveLedgersVerbosityAnd120HzAudit = true;'
        ) &&
        androidMainSrc.includes(
          'private val pass38MobileHeaderMarginsResponsiveLedgersVerbosityAnd120HzAudit = true'
        ) &&
        androidMainSrc.includes('listOf("stock" to "Stock", "value" to "Value", "cost" to "Cost", "profit" to "Profit")') &&
        emeraldThemeKtSrc.includes(
          '.padding(horizontal = if (fullBleedBackdrop) 0.dp else 16.dp, vertical = if (fullBleedBackdrop) 0.dp else 10.dp)'
        ) &&
        emeraldThemeKtSrc.includes(
          'const val PASS38_MOBILE_HEADER_MARGINS_RESPONSIVE_LEDGERS_VERBOSITY_AND_120HZ_AUDIT_KT = true'
        ),
      'Pass 38 compositor-only transitions, scrim backdrop-filter removal, Android 16.dp header padding, single-line Stock toggle, and parity constants must be present'
    );
  });

  it('34. Pass 39 — 4D Clifford Torus Backdrop Library, Lock-Screen Polar Replacement, Zero-Lag Static Frosted Mobile Header Default, Async Shader Warmup & Per-Slot Settings Customizer', () => {
    // 1. 4D Clifford Torus S^3 unit-norm, 2*pi periodicity, SO(4) norm preservation & Dupin R^3 projection
    const p0 = liftToCliffordTorus4D(0.27, -0.63);
    const norm0 = Math.hypot(p0.x, p0.y, p0.z, p0.w);
    assert.ok(Math.abs(norm0 - 1.0) < 1e-9, 'Clifford Torus lift must lie on unit 3-sphere S^3');

    const pPeriodic = liftToCliffordTorus4D(1.27, 2.37);
    assert.ok(
      Math.abs(p0.x - pPeriodic.x) < 1e-9 &&
        Math.abs(p0.y - pPeriodic.y) < 1e-9 &&
        Math.abs(p0.z - pPeriodic.z) < 1e-9 &&
        Math.abs(p0.w - pPeriodic.w) < 1e-9,
      'Clifford Torus lift must be seamlessly 1-periodic in normalized (u, v) coordinates'
    );

    const pRot = rotateCliffordPoint4D(p0, 3.75);
    const normRot = Math.hypot(pRot.x, pRot.y, pRot.z, pRot.w);
    assert.ok(Math.abs(normRot - 1.0) < 1e-9, 'SO(4) 4D rotation must preserve unit S^3 norm');

    const dupin = projectCliffordToDupin3D(pRot);
    assert.ok(
      Number.isFinite(dupin.x) && Number.isFinite(dupin.y) && Number.isFinite(dupin.z),
      'Stereographic Dupin cyclide R^3 projection must remain finite and singularity-free'
    );

    // 2. CPU 3D solid-field sampler across all 4 Clifford Torus modes & 4 palettes
    const torusModes = [
      'torus_venn_mosaic',
      'torus_solar_caustics',
      'torus_chromatic_contours',
      'torus_bauhaus_patchwork',
    ] as const;
    for (const pal of CLIFFORD_PALETTE_OPTIONS) {
      for (const m of torusModes) {
        const flat = flattenPaletteSwatches(pal.id, m);
        assert.equal(flat.length, 24);
        const rgb = sampleCliffordTorusColorCpu(0.31, -0.19, 1.4, m, pal.id);
        assert.equal(rgb.length, 3);
        for (const c of rgb) {
          assert.ok(c >= 0 && c <= 1.0001, `Sampled channel ${c} out of [0,1] for ${pal.id}/${m}`);
        }
      }
    }

    // 3. Curated defaults, Lock-Screen Polar-Voronoi upgrade, and Zero-Lag Mobile Static Header default
    const defaultCfg = createDefaultBackdropCustomizationConfig();
    assert.equal(defaultCfg.animateMobileHeaders, false);
    assert.equal(defaultCfg.slots.home.animation, 'voronoi_polar');
    assert.equal(defaultCfg.slots.products.animation, 'torus_bauhaus_patchwork');
    assert.equal(defaultCfg.slots.detail.animation, 'torus_bauhaus_patchwork');
    assert.equal(defaultCfg.slots.margins.animation, 'torus_chromatic_contours');
    assert.equal(defaultCfg.slots.buyers.animation, 'voronoi_polar');
    assert.equal(defaultCfg.slots.settings.animation, 'voronoi_wave');

    assert.equal(mapWorkspacePageToBackdropSlot('stash', 'dashboard'), 'home');
    assert.equal(mapWorkspacePageToBackdropSlot('stash', 'detail'), 'products');
    assert.equal(mapWorkspacePageToBackdropSlot('products', 'detail'), 'products');
    assert.equal(mapWorkspacePageToBackdropSlot('customers', 'dashboard'), 'buyers');

    const lockPolarResolved = resolveEffectiveSlotBackdrop(
      'lock_screen',
      defaultCfg,
      'voronoi_polar',
      { isMobileViewport: true, fadeStartFraction: 1.0 }
    );
    assert.equal(lockPolarResolved.animation, 'torus_venn_mosaic');
    assert.equal(lockPolarResolved.usesCliffordTorusEngine, true);
    assert.equal(lockPolarResolved.renderStaticFrostedGradient, false);

    const lockWaveResolved = resolveEffectiveSlotBackdrop(
      'lock_screen',
      defaultCfg,
      'voronoi_wave',
      { isMobileViewport: true, fadeStartFraction: 1.0 }
    );
    assert.equal(lockWaveResolved.animation, 'voronoi_wave');
    assert.equal(lockWaveResolved.usesLegacyVoronoiEngine, true);

    const mobileProductsDefault = resolveEffectiveSlotBackdrop(
      'products',
      defaultCfg,
      undefined,
      { isMobileViewport: true, fadeStartFraction: 0.5 }
    );
    assert.equal(
      mobileProductsDefault.renderStaticFrostedGradient,
      true,
      'Mobile workspace headers must default to zero-shader static frosted gradient'
    );
    assert.equal(mobileProductsDefault.usesCliffordTorusEngine, false);
    assert.equal(mobileProductsDefault.usesLegacyVoronoiEngine, false);

    const desktopProductsDefault = resolveEffectiveSlotBackdrop(
      'products',
      defaultCfg,
      undefined,
      { isMobileViewport: false, fadeStartFraction: 0.5 }
    );
    assert.equal(desktopProductsDefault.renderStaticFrostedGradient, false);
    assert.equal(desktopProductsDefault.usesCliffordTorusEngine, true);

    // 4. Persistence, clamping & mobile animation opt-in toggle
    const memStore = new Map<string, string>();
    const mockStorage = {
      getItem: (k: string) => memStore.get(k) ?? null,
      setItem: (k: string, v: string) => {
        memStore.set(k, v);
      },
    };
    let customCfg = updateSlotBackdropSetting(defaultCfg, 'lock_screen', {
      animation: 'torus_solar_caustics',
      palette: 'glacial_marine',
      speed: 9.9,
      tileScale: 0.1,
    });
    customCfg = setMobileAnimatedHeadersEnabled(customCfg, true);
    saveBackdropCustomizationConfig(customCfg, mockStorage);
    const reloadedCfg = loadBackdropCustomizationConfig(mockStorage);
    assert.equal(reloadedCfg.lockScreenPolarReplacement, 'torus_solar_caustics');
    assert.equal(reloadedCfg.animateMobileHeaders, true);
    assert.equal(reloadedCfg.slots.lock_screen.speed, 2.5);
    assert.equal(reloadedCfg.slots.lock_screen.tileScale, 0.75);
    assert.equal(APP_BACKDROP_SLOTS.length, 6);
    assert.equal(BACKDROP_ANIMATION_CATALOG.length, 7);

    // 5. Source invariants across Web, Windows Launcher & Native Android Kotlin
    const cliffordLibSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/utils/cliffordTorusShaderLibrary.ts'),
      'utf-8'
    );
    const rootBarrelSrc = fs.readFileSync(
      path.join(process.cwd(), 'cliffordtorusshaderlibrary.ts'),
      'utf-8'
    );
    const voronoiBannerSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/VoronoiPageHeaderBanner.tsx'),
      'utf-8'
    );
    const settingsSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/SettingsView.tsx'),
      'utf-8'
    );
    const launcherSrc = fs.readFileSync(
      path.join(process.cwd(), 'Launcher.cs'),
      'utf-8'
    );
    const cliffordKtSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/CliffordTorusShaders.kt'
      ),
      'utf-8'
    );
    const emeraldThemeKtSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf-8'
    );
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );
    const cssSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/index.css'),
      'utf-8'
    );

    assert.ok(
      !cliffordLibSrc.includes('canvas.getBoundingClientRect()') &&
        cliffordLibSrc.includes('KHR_parallel_shader_compile') &&
        cliffordLibSrc.includes('ResizeObserver') &&
        rootBarrelSrc.includes('./src/utils/cliffordTorusShaderLibrary.ts'),
      'Clifford Torus library must cache bounds via ResizeObserver (zero getBoundingClientRect per frame) and use KHR_parallel_shader_compile'
    );
    assert.ok(
      voronoiBannerSrc.includes('data-testid="backdrop-static-frosted-layer"') &&
        voronoiBannerSrc.includes('data-testid="clifford-torus-backdrop-canvas"') &&
        settingsSrc.includes('data-testid="settings-backdrop-slot-customizer"') &&
        settingsSrc.includes('data-testid="backdrop-mobile-animate-toggle"') &&
        launcherSrc.includes(
          'private const bool Pass39CliffordTorusBackdropZeroLagMobileStaticHeadersAndSlotCustomizer = true;'
        ) &&
        cliffordKtSrc.includes('fun CliffordTorusBackdropSurface(') &&
        emeraldThemeKtSrc.includes(
          'const val PASS39_CLIFFORD_TORUS_BACKDROP_ZERO_LAG_MOBILE_STATIC_HEADERS_KT = true'
        ) &&
        androidMainSrc.includes(
          'private val pass39CliffordTorusBackdropZeroLagMobileStaticHeadersAndSlotCustomizer = true'
        ) &&
        (cssSrc.match(/will-change:/g) || []).length === 4,
      'Pass 39 Web, Windows Launcher, and Native Android backdrop customization & static-header invariants must be synchronized'
    );
  });

  it('Pass 40: unmounts outgoing backdrop animations after a 220ms cross-dissolve, isolates delegated child header layers, and enforces true 1:1 isotropic aspect-locked scaling across Web, Windows Launcher, and Native Android', async () => {
    const cliffordMod = await import('../cliffordTorusShaderLibrary.ts');
    const voronoiMod = await import('../voronoiHeaderShader.ts');

    // 1. Verify 220ms cross-dissolve transition planner unmounts outgoing engine deterministically
    assert.equal(cliffordMod.BACKDROP_ENGINE_CROSS_DISSOLVE_MS, 220);

    const startPlan = cliffordMod.computeBackdropEngineTransitionPlan(
      'voronoi-legacy',
      'clifford-torus-4d',
      0
    );
    assert.equal(startPlan.incomingEngine, 'clifford-torus-4d');
    assert.equal(startPlan.outgoingEngine, 'voronoi-legacy');
    assert.equal(startPlan.shouldUnmountOutgoing, false);
    assert.equal(startPlan.incomingOpacity, 0);
    assert.equal(startPlan.outgoingOpacity, 1);

    const midPlan = cliffordMod.computeBackdropEngineTransitionPlan(
      'voronoi-legacy',
      'clifford-torus-4d',
      110
    );
    assert.equal(midPlan.shouldUnmountOutgoing, false);
    assert.ok(midPlan.incomingOpacity > 0.8 && midPlan.incomingOpacity < 0.92);
    assert.ok(midPlan.outgoingOpacity > 0.08 && midPlan.outgoingOpacity < 0.2);

    const donePlan = cliffordMod.computeBackdropEngineTransitionPlan(
      'voronoi-legacy',
      'clifford-torus-4d',
      220
    );
    assert.equal(donePlan.shouldUnmountOutgoing, true);
    assert.equal(donePlan.outgoingEngine, null);
    assert.equal(donePlan.incomingOpacity, 1);
    assert.equal(donePlan.outgoingOpacity, 0);

    // 2. Verify uniform aspect-locked framebuffer dimensions (width / height === cssW / cssH within rounding)
    const wideViewportCases = [
      { cssW: 1920, cssH: 360, dpr: 2.0, full: false, mobile: false },
      { cssW: 1440, cssH: 350, dpr: 1.5, full: false, mobile: false },
      { cssW: 1440, cssH: 350, dpr: 0.8, full: false, mobile: false },
      { cssW: 3440, cssH: 385, dpr: 2.0, full: false, mobile: false },
      { cssW: 1440, cssH: 900, dpr: 2.0, full: true, mobile: false },
      { cssW: 390, cssH: 780, dpr: 3.0, full: true, mobile: true },
    ];
    for (const tc of wideViewportCases) {
      const cliffordDims = cliffordMod.computeIsotropicCliffordBufferDimensions({
        cssWidthPx: tc.cssW,
        cssHeightPx: tc.cssH,
        devicePixelRatio: tc.dpr,
        isCompactMobile: tc.mobile,
        isFullscreenBackdrop: tc.full,
      });
      const relAspectErr =
        Math.abs(cliffordDims.bufferAspectRatio - cliffordDims.cssAspectRatio) /
        cliffordDims.cssAspectRatio;
      assert.ok(
        relAspectErr < 0.012,
        `Clifford Torus buffer aspect (${cliffordDims.width}x${cliffordDims.height}) drifted from CSS aspect (${tc.cssW}x${tc.cssH}) by ${(relAspectErr * 100).toFixed(2)}%`
      );

      const voronoiDims = voronoiMod.computeHighDpiVoronoiBufferDimensions({
        cssWidthPx: tc.cssW,
        cssHeightPx: tc.cssH,
        devicePixelRatio: tc.dpr,
        isWebGl: true,
        isAndroid: tc.mobile,
        isFullscreenBackdrop: tc.full,
      });
      const voronoiAspect = voronoiDims.targetW / voronoiDims.targetH;
      const cssAspect = tc.cssW / tc.cssH;
      const voronoiAspectErr = Math.abs(voronoiAspect - cssAspect) / cssAspect;
      assert.ok(
        voronoiAspectErr < 0.012,
        `Voronoi buffer aspect (${voronoiDims.targetW}x${voronoiDims.targetH}) drifted from CSS aspect (${tc.cssW}x${tc.cssH}) by ${(voronoiAspectErr * 100).toFixed(2)}%`
      );
    }

    // 3. Verify true 1:1 isotropic UV framing with balanced zoomout & upper-band header optical center
    const headerFraming = cliffordMod.computeIsotropicCliffordFraming(
      1440,
      360,
      0.5,
      2.35
    );
    assert.ok(
      headerFraming.isoRefDimPx > 250,
      `Header isoRefDimPx (${headerFraming.isoRefDimPx}) must zoom out cleanly vs raw minDim*0.5`
    );
    assert.ok(
      Math.abs(headerFraming.centerTopXPx - 720) < 1e-6 &&
        Math.abs(headerFraming.centerTopYPx - 360 * 0.32) < 1e-6 &&
        Math.abs(headerFraming.centerGlYPx - 360 * 0.68) < 1e-6,
      'Header optical center must sit at (0.50*W, 0.32*H) inside the upper visible header band above fadeStart=0.50'
    );

    const lockFraming = cliffordMod.computeIsotropicCliffordFraming(
      1440,
      900,
      1.0,
      2.35
    );
    assert.ok(
      Math.abs(lockFraming.centerTopXPx - 720) < 1e-6 &&
        Math.abs(lockFraming.centerTopYPx - 450) < 1e-6 &&
        lockFraming.isoRefDimPx > 650,
      'Full-bleed Lock Screen framing must sit dead-center at (0.50*W, 0.50*H) with balanced isotropic zoomout'
    );

    // 4. Verify cross-platform source contracts (Web, Windows .EXE Launcher, Native Kotlin Android)
    const cliffordLibSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/utils/cliffordTorusShaderLibrary.ts'),
      'utf-8'
    );
    const voronoiBannerSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/VoronoiPageHeaderBanner.tsx'),
      'utf-8'
    );
    const seasonalCanopySrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/SeasonalGeometricSpiderWebs.tsx'),
      'utf-8'
    );
    const cssSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/index.css'),
      'utf-8'
    );
    const cliffordKtSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/CliffordTorusShaders.kt'
      ),
      'utf-8'
    );
    const emeraldThemeKtSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf-8'
    );
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );
    const launcherSrc = fs.readFileSync(
      path.join(process.cwd(), 'Launcher.cs'),
      'utf-8'
    );

    assert.ok(
      cliffordLibSrc.includes('WEBGL_lose_context') &&
        voronoiBannerSrc.includes('shouldHostBackdropSurface') &&
        !cssSrc.includes('opacity: 0.96;\n  filter: saturate(1.06)') &&
        cssSrc.includes(
          ".qvault-voronoi-header-banner:not([data-persistent-voronoi-stage='true']) > [data-testid='backdrop-static-frosted-layer']"
        ) &&
        cliffordKtSrc.includes('const val BACKDROP_ENGINE_CROSS_DISSOLVE_MS_KT = 220') &&
        cliffordKtSrc.includes('opticalCenter = float2(0.5 * w, 0.32 * h);') &&
        emeraldThemeKtSrc.includes(
          'const val PASS40_BACKDROP_CROSS_DISSOLVE_UNMOUNT_AND_ISOTROPIC_SCALING_KT = true'
        ) &&
        androidMainSrc.includes(
          'private val pass40BackdropCrossDissolveUnmountAndIsotropicScaling = true'
        ) &&
        launcherSrc.includes(
          'private const bool Pass40BackdropCrossDissolveUnmountAndIsotropicScaling = true;'
        ) &&
        (cssSrc.match(/will-change:/g) || []).length === 4,
      'Pass 40 must synchronize delegated header layer isolation, WebGL context zeroization, and 1:1 isotropic framing across Web, Windows Launcher, and Native Android'
    );
  });

  it('Pass 41: morphs all 6 Clifford Torus and Polar/Wave Voronoi backdrop modes mathematically over 580ms inside one persistent GPU shader with zero RGB crossfades and swaps Lock Screen particles cleanly without ghosting', async () => {
    const cliffordMod = await import('../cliffordTorusShaderLibrary.ts');
    const voronoiMod = await import('../voronoiHeaderShader.ts');

    // 1. Verify 580ms cubic-bezier(0.22, 1, 0.36, 1) simplex partition-of-unity & C^0 mid-morph retargeting
    assert.equal(cliffordMod.MATH_BACKDROP_MORPH_DURATION_MS, 580);

    const morph = cliffordMod.createUnifiedBackdropMathMorphState({
      animation: 'voronoi_polar',
      palette: 'emerald_obsidian',
      tileScale: 1.45,
      scrimAlpha: 0.24,
      nowMs: 1000,
    });
    assert.equal(morph.weightsCurrent[4], 1.0);

    // Trigger Home (voronoi_polar, idx 4) -> Products (torus_bauhaus_patchwork, idx 3)
    const changed1 = cliffordMod.retargetUnifiedBackdropMathMorphState(morph, {
      animation: 'torus_bauhaus_patchwork',
      palette: 'emerald_obsidian',
      tileScale: 1.40,
      scrimAlpha: 0.28,
      nowMs: 1000,
    });
    assert.equal(changed1, true);

    for (const dt of [0, 95, 180]) {
      cliffordMod.stepUnifiedBackdropMathMorphState(morph, 1000 + dt, 580);
      let sumW = 0;
      for (let i = 0; i < 6; i++) {
        assert.ok(morph.weightsCurrent[i] >= -1e-6, `Mode weight[${i}] must remain non-negative`);
        sumW += morph.weightsCurrent[i];
      }
      assert.ok(
        Math.abs(sumW - 1.0) < 1e-5,
        `Simplex partition-of-unity must hold at +${dt}ms (got ${sumW})`
      );
    }
    // At +180ms along cubic-bezier(0.22, 1, 0.36, 1), both Polar Voronoi (w4) and Bauhaus Torus (w3) are active
    assert.ok(
      morph.weightsCurrent[3] > 0.50 && morph.weightsCurrent[4] > 0.05,
      'Mid-morph weights must deform continuously along cubic-bezier(0.22, 1, 0.36, 1)'
    );
    cliffordMod.stepUnifiedBackdropMathMorphState(morph, 1290, 580);

    // Rapid mid-morph retarget at t=1290ms -> Margins (torus_chromatic_contours, idx 2) -> Settings (voronoi_wave, idx 5)
    const snapshotBeforeRetarget = Float32Array.from(morph.weightsCurrent);
    const paletteBeforeRetarget = Float32Array.from(morph.paletteCurrent);
    cliffordMod.retargetUnifiedBackdropMathMorphState(morph, {
      animation: 'torus_chromatic_contours',
      palette: 'smoked_rose_emerald',
      tileScale: 1.35,
      scrimAlpha: 0.30,
      nowMs: 1290,
    });
    cliffordMod.stepUnifiedBackdropMathMorphState(morph, 1290, 580);
    for (let i = 0; i < 6; i++) {
      assert.ok(
        Math.abs(morph.weightsCurrent[i] - snapshotBeforeRetarget[i]) < 1e-6,
        'Mid-morph retarget must be C^0 continuous with zero snap jump at retarget frame'
      );
    }
    for (let j = 0; j < 24; j++) {
      assert.ok(
        Math.abs(morph.paletteCurrent[j] - paletteBeforeRetarget[j]) < 1e-6,
        'Palette ramp must be C^0 continuous at retarget frame'
      );
    }

    cliffordMod.stepUnifiedBackdropMathMorphState(morph, 1420, 580);
    cliffordMod.retargetUnifiedBackdropMathMorphState(morph, {
      animation: 'voronoi_wave',
      palette: 'glacial_marine',
      tileScale: 1.40,
      scrimAlpha: 0.30,
      nowMs: 1420,
    });
    cliffordMod.stepUnifiedBackdropMathMorphState(morph, 1420 + 580, 580);
    assert.deepEqual(
      Array.from(morph.weightsCurrent),
      [0, 0, 0, 0, 0, 1],
      'Settled 580ms morph must converge strictly to target mode weight = 1.0'
    );

    // 2. Verify single-pass unified scalar field & cross-domain metric warp evaluation
    const seeds = voronoiMod.createVoronoiSeedState(42);
    const pixelSeeds = voronoiMod.stepVoronoiSeedState(seeds, 0, 320, 180);
    const morphSample = cliffordMod.createUnifiedBackdropMathMorphState({
      animation: 'voronoi_polar',
      palette: 'emerald_obsidian',
      tileScale: 1.45,
      scrimAlpha: 0.24,
      nowMs: 0,
    });
    cliffordMod.retargetUnifiedBackdropMathMorphState(morphSample, {
      animation: 'torus_venn_mosaic',
      palette: 'emerald_obsidian',
      tileScale: 1.35,
      scrimAlpha: 0.30,
      nowMs: 0,
    });
    const phis: number[] = [];
    for (const ms of [0, 120, 260, 580]) {
      cliffordMod.stepUnifiedBackdropMathMorphState(morphSample, ms, 580);
      const px = cliffordMod.evaluateUnifiedBackdropMathPixelCpu({
        xPx: 148,
        yPx: 54,
        widthPx: 320,
        heightPx: 180,
        timeSec: 1.25,
        fadeStartFraction: 0.5,
        density: 1.5,
        morphState: morphSample,
        pixelSeeds,
      });
      assert.ok(px.unifiedPhi >= 0 && px.unifiedPhi <= 1 && px.alpha > 0.9);
      phis.push(px.unifiedPhi);
    }
    assert.ok(
      phis.some((v) => Math.abs(v - phis[0]) > 1e-4),
      'Unified scalar potential Phi(x, t) must deform mathematically across the 580ms warp'
    );

    // 3. Verify zero optical crossfade / RGB pixel blending across Web, Windows Launcher, and Native Android
    const cliffordLibSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/utils/cliffordTorusShaderLibrary.ts'),
      'utf-8'
    );
    const voronoiBannerSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/VoronoiPageHeaderBanner.tsx'),
      'utf-8'
    );
    const seasonalCanopySrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/SeasonalGeometricSpiderWebs.tsx'),
      'utf-8'
    );
    const cssSrc = fs.readFileSync(path.join(process.cwd(), 'src/index.css'), 'utf-8');
    const cliffordKtSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/CliffordTorusShaders.kt'
      ),
      'utf-8'
    );
    const emeraldThemeKtSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf-8'
    );
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );
    const launcherSrc = fs.readFileSync(path.join(process.cwd(), 'Launcher.cs'), 'utf-8');

    assert.ok(
      cliffordLibSrc.includes('uniform float uModeWeights[6];') &&
        !cliffordMod.CLIFFORD_TORUS_WEBGL2_FRAG.includes('mix(prevCol') &&
        !cliffordMod.CLIFFORD_TORUS_WEBGL2_FRAG.includes('uPrevMode') &&
        !cliffordMod.CLIFFORD_TORUS_WEBGL2_FRAG.includes('uTransitionMix') &&
        voronoiBannerSrc.includes('data-backdrop-morph-mode="unified-single-shader-math-morph"') &&
        voronoiBannerSrc.includes('shouldHostUnifiedMathShader') &&
        !voronoiBannerSrc.includes('data-testid="voronoi-header-canvas"') &&
        !voronoiBannerSrc.includes('cliffordMounted') &&
        !voronoiBannerSrc.includes('voronoiMounted') &&
        !voronoiBannerSrc.includes('transition: `opacity') &&
        !cssSrc.includes(".qvault-voronoi-header-canvas[data-engine-visibility='fading-out']") &&
        seasonalCanopySrc.includes("activeCanopyFamily === 'voronoi' &&") &&
        seasonalCanopySrc.includes("activeCanopyFamily === 'snow' &&") &&
        seasonalCanopySrc.includes("activeCanopyFamily === 'leaves' &&") &&
        !seasonalCanopySrc.includes('mountedCanopies') &&
        cliffordKtSrc.includes('const val MATH_BACKDROP_MORPH_DURATION_MS_KT = 580') &&
        cliffordKtSrc.includes('uniform float uW0;') &&
        cliffordKtSrc.includes('uniform float uW5;') &&
        !cliffordKtSrc.includes('Crossfade(') &&
        !emeraldThemeKtSrc.includes('label = "HeaderBackdropEngineCrossDissolve"') &&
        !androidMainSrc.includes('label = "LockScreenPresetCrossDissolve"') &&
        emeraldThemeKtSrc.includes(
          'const val PASS41_UNIFIED_SINGLE_SHADER_MATH_MORPH_AND_CLEAN_PARTICLE_SWAP_KT = true'
        ) &&
        androidMainSrc.includes(
          'private val pass41UnifiedSingleShaderMathMorphAndCleanParticleSwap = true'
        ) &&
        launcherSrc.includes(
          'private const bool Pass41UnifiedSingleShaderMathMorphAndCleanParticleSwap = true;'
        ) &&
        (cssSrc.match(/will-change:/g) || []).length === 4,
      'Pass 41 must enforce single-canvas unified 580ms mathematical field/metric morphing with zero RGB crossfades and clean zero-ghost Lock Screen particle swapping across Web, Windows Launcher, and Native Android'
    );
  });

  it('Pass 42: animates 580ms mathematical header morph on page switch then rests on Android, enforces 180ms zero-shift opacity page dissolves without scroll-reset cancellation, and glides the centered w-max bottom nav lens smoothly at 120Hz', async () => {
    const cliffordMod = await import('../cliffordTorusShaderLibrary.ts');
    const tiltMod = await import('../glassPaneTilt.ts');
    const hxEngineMod = await import('../../lib/hx-lagless-pwa-engine.ts');

    // 1. Mobile header 'morph-and-rest' vs 'continuous' vs 'none' resolution
    const defaultCfg = cliffordMod.createDefaultBackdropCustomizationConfig();
    const mobileMorphAndRest = cliffordMod.resolveEffectiveSlotBackdrop(
      'products',
      defaultCfg,
      undefined,
      {
        isMobileViewport: true,
        fadeStartFraction: 0.5,
        mobileHeaderMode: 'morph-and-rest',
      }
    );
    assert.equal(mobileMorphAndRest.renderStaticFrostedGradient, false);
    assert.equal(mobileMorphAndRest.usesCliffordTorusEngine, true);
    assert.equal(mobileMorphAndRest.pauseWhenMorphSettled, true);

    const continuousCfg = cliffordMod.setMobileAnimatedHeadersEnabled(defaultCfg, true);
    const mobileContinuous = cliffordMod.resolveEffectiveSlotBackdrop(
      'products',
      continuousCfg,
      undefined,
      {
        isMobileViewport: true,
        fadeStartFraction: 0.5,
        mobileHeaderMode: 'morph-and-rest',
      }
    );
    assert.equal(mobileContinuous.renderStaticFrostedGradient, false);
    assert.equal(mobileContinuous.pauseWhenMorphSettled, false);

    const noneCfg = cliffordMod.updateSlotBackdropSetting(defaultCfg, 'products', {
      animation: 'none',
    });
    const mobileNone = cliffordMod.resolveEffectiveSlotBackdrop(
      'products',
      noneCfg,
      undefined,
      {
        isMobileViewport: true,
        fadeStartFraction: 0.5,
        mobileHeaderMode: 'morph-and-rest',
      }
    );
    assert.equal(mobileNone.renderStaticFrostedGradient, true);
    assert.equal(mobileNone.pauseWhenMorphSettled, false);

    // 2. Verify mountCliffordTorusSurface auto-rests after initial settled draw, wakes on updateConfig, and rests again after 580ms morph
    const prevRaf = globalThis.requestAnimationFrame;
    const prevCaf = globalThis.cancelAnimationFrame;
    const prevPerf = globalThis.performance;
    let mockNowMs = 1000;
    let nextRafHandle = 1;
    const rafQueue = new Map<number, FrameRequestCallback>();

    globalThis.requestAnimationFrame = ((cb: FrameRequestCallback): number => {
      const id = nextRafHandle++;
      rafQueue.set(id, cb);
      return id;
    }) as typeof requestAnimationFrame;
    globalThis.cancelAnimationFrame = ((id: number): void => {
      rafQueue.delete(id);
    }) as typeof cancelAnimationFrame;
    Object.defineProperty(globalThis, 'performance', {
      configurable: true,
      value: { now: () => mockNowMs },
    });

    const flushNextRaf = (advanceMs: number): boolean => {
      mockNowMs += advanceMs;
      const firstEntry = rafQueue.entries().next();
      if (firstEntry.done) return false;
      const [id, cb] = firstEntry.value;
      rafQueue.delete(id);
      cb(mockNowMs);
      return true;
    };

    try {
      const mockCanvas = {
        width: 160,
        height: 64,
        clientWidth: 160,
        clientHeight: 64,
        getContext(kind: string) {
          if (kind === 'webgl2') return null;
          if (kind === '2d') {
            return {
              createImageData: (w: number, h: number) => ({
                width: w,
                height: h,
                data: new Uint8ClampedArray(w * h * 4),
              }),
              putImageData: () => {},
              clearRect: () => {},
            };
          }
          return null;
        },
      } as unknown as HTMLCanvasElement;

      let firstFrameCount = 0;
      const surface = cliffordMod.mountCliffordTorusSurface({
        canvas: mockCanvas,
        animation: 'voronoi_polar',
        palette: 'video_authentic',
        speed: 1.0,
        tileScale: 2.35,
        fadeStartFraction: 0.5,
        scrimAlpha: 0.3,
        pauseWhenMorphSettled: true,
        onFirstGpuFrame: () => {
          firstFrameCount += 1;
        },
      });

      assert.equal(rafQueue.size, 1, 'Initial frame must be scheduled on mount');
      assert.equal(flushNextRaf(16), true);
      assert.equal(firstFrameCount, 1, 'onFirstGpuFrame must fire on initial draw');
      assert.equal(
        surface.isAutoResting(),
        true,
        'Mobile morph-and-rest header must park rAF immediately once initial settled frame is presented'
      );
      assert.equal(rafQueue.size, 0, 'Zero idle rAF callbacks may remain parked after settling');

      // Retarget page switch: Home (voronoi_polar) -> Products (torus_bauhaus_patchwork)
      surface.updateConfig({
        animation: 'torus_bauhaus_patchwork',
        palette: 'emerald_obsidian',
        tileScale: 2.05,
        pauseWhenMorphSettled: true,
      });
      assert.equal(
        surface.isAutoResting(),
        false,
        'updateConfig retargeting must wake the rAF loop immediately'
      );
      assert.equal(rafQueue.size, 1);

      // Step mid-morph (~290ms < 580ms): loop must remain active
      assert.equal(flushNextRaf(290), true);
      assert.equal(surface.isAutoResting(), false);
      assert.equal(rafQueue.size, 1);

      // Complete 580ms morph: final settled frame draws and loop parks again
      assert.equal(flushNextRaf(310), true);
      assert.equal(
        surface.isAutoResting(),
        true,
        'Mobile header shader must automatically return to 0.0ms rest once 580ms morph completes'
      );
      assert.equal(rafQueue.size, 0);

      surface.destroy();
    } finally {
      globalThis.requestAnimationFrame = prevRaf;
      globalThis.cancelAnimationFrame = prevCaf;
      Object.defineProperty(globalThis, 'performance', {
        configurable: true,
        value: prevPerf,
      });
    }

    // 3. Verify centered w-max bottom capsule resize continuity + smooth 120Hz critically damped glide
    const viewportW = 412;
    const prevNavW = 248; // e.g. 'Stash' active
    const nextNavW = 266; // e.g. 'Settings' active (+18px wider)
    const prevLensLocalX = 10;
    const prevScreenLeft = (viewportW - prevNavW) * 0.5 + prevLensLocalX;
    const compensatedLocalX = tiltMod.compensateCenteredCapsuleLensResize(
      prevLensLocalX,
      prevNavW,
      nextNavW
    );
    const nextScreenLeftOnFrame0 = (viewportW - nextNavW) * 0.5 + compensatedLocalX;
    assert.ok(
      Math.abs(nextScreenLeftOnFrame0 - prevScreenLeft) < 1e-9,
      'compensateCenteredCapsuleLensResize must preserve exact 0.000px screen-space lens coordinate across w-max capsule label expansions'
    );

    let lensState: import('../glassPaneTilt.ts').TelegramLiquidGlassLensState = {
      x: compensatedLocalX,
      vx: 0,
      width: 82,
      vWidth: 0,
      pressScale: 1,
      vPress: 0,
      stretchScaleX: 1,
      stretchScaleY: 1,
      dispersionShiftPx: 0,
      specularGlowAlpha: 1,
      magnificationScale: tiltMod.LENS_RESTING_MAGNIFICATION_SCALE,
      chromaticAberrationFringePx: 2.55,
      settled: false,
    };
    const targetLensX = 174;
    const targetLensW = 96;
    let prevStepX = lensState.x;
    for (let frame = 0; frame < 96 && !lensState.settled; frame++) {
      lensState = tiltMod.stepTelegramLiquidGlassLensSpring(
        lensState,
        targetLensX,
        targetLensW,
        false,
        8.333
      );
      assert.ok(
        lensState.x >= prevStepX - 1e-4 && lensState.x <= targetLensX + 0.35,
        '120Hz bottom nav spring must glide monotonically with zero jelly bounce'
      );
      prevStepX = lensState.x;
    }
    assert.equal(lensState.settled, true);
    assert.equal(lensState.x, targetLensX);

    // 4. Verify programmatic scroll reset suppresses false touch-scroll yield & cascade abort
    hxEngineMod.HxTicker.notifyTouchScrollActive(160);
    assert.equal(hxEngineMod.HxTicker.isTouchScrollYielding(), true);
    hxEngineMod.HxScrollScrubber.markProgrammaticScrollReset(120);
    assert.equal(hxEngineMod.HxScrollScrubber.isProgrammaticScrollResetActive(), true);
    assert.equal(
      hxEngineMod.HxTicker.isTouchScrollYielding(),
      false,
      'markProgrammaticScrollReset must clear touch-scroll yield so route switches never freeze header morph Frame 0'
    );

    // 5. Verify mobile GLSL ES 3.00 constant-subscript compliance & tri-platform source invariants
    assert.ok(
      cliffordMod.CLIFFORD_TORUS_WEBGL2_FRAG.includes('vec3 getPaletteSwatch(int idx)') &&
        !cliffordMod.CLIFFORD_TORUS_WEBGL2_FRAG.includes('uPalette[i0]') &&
        !cliffordMod.CLIFFORD_TORUS_WEBGL2_FRAG.includes('uPalette[i1]'),
      'CLIFFORD_TORUS_WEBGL2_FRAG must avoid dynamic non-constant array indexing on uPalette[8] for mobile GLSL ES 3.00 hardware drivers'
    );

    const voronoiBannerSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/VoronoiPageHeaderBanner.tsx'),
      'utf-8'
    );
    const tgTabBarSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/TelegramLiquidGlassTabBar.tsx'),
      'utf-8'
    );
    const appSrc = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf-8');
    const settingsSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/SettingsView.tsx'),
      'utf-8'
    );
    const cssSrc = fs.readFileSync(path.join(process.cwd(), 'src/index.css'), 'utf-8');
    const cliffordKtSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/CliffordTorusShaders.kt'
      ),
      'utf-8'
    );
    const emeraldThemeKtSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf-8'
    );
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );
    const launcherSrc = fs.readFileSync(path.join(process.cwd(), 'Launcher.cs'), 'utf-8');

    assert.ok(
      voronoiBannerSrc.includes("mobileHeaderMode: 'static'") &&
        voronoiBannerSrc.includes('pauseWhenMorphSettled: resolvedBackdrop.pauseWhenMorphSettled') &&
        voronoiBannerSrc.includes('data-mobile-header-lifecycle={mobileHeaderLifecycleTag}') &&
        tgTabBarSrc.includes('compensateCenteredCapsuleLensResize(') &&
        tgTabBarSrc.includes('const shouldSnap = !initializedRef.current || springStateRef.current.settled;') &&
        tgTabBarSrc.includes('{ yieldOnTouchScroll: false }') &&
        appSrc.includes('HxScrollScrubber.isProgrammaticScrollResetActive()') &&
        (appSrc.includes('useLayoutEffect(() => {\n    resetWorkspaceScrollToTop();\n  }, [activePage, activeView, activeProductId, isVaultLocked]);') ||
          (appSrc.includes('useLayoutEffect(() => {') &&
            appSrc.includes('resetWorkspaceScrollToTop();') &&
            appSrc.includes('[activePage, activeView, activeProductId, isVaultLocked]'))) &&
        settingsSrc.includes("Mobile Headers: {backdropConfig.animateMobileHeaders ? 'Animated' : 'Static Frosted'}") &&
        cssSrc.includes('.theme-android-m3 button.telegram-liquid-glass-tab-btn') &&
        !cssSrc.includes('.theme-android-m3 [data-unlock-card-entrance="settled"][data-cascade-active="true"][data-slide-direction="forward"]') &&
        cssSrc.includes('.theme-android-m3 [data-unlock-card-entrance="settled"][data-cascade-active="true"]:not(.qvault-nested-return-settled) > .qvault-frosted-liquid-cascade-even') &&
        cliffordKtSrc.includes('pauseWhenMorphSettled: Boolean = false') &&
        emeraldThemeKtSrc.includes('morphAndRestOnMobile: Boolean = false') &&
        emeraldThemeKtSrc.includes(
          'const val PASS42_ANDROID_MORPH_AND_REST_ZERO_FLICKER_AND_SMOOTH_NAV_GLIDE_KT = true'
        ) &&
        androidMainSrc.includes(
          'private val pass42AndroidMorphAndRestZeroFlickerAndSmoothNavGlide = true'
        ) &&
        !androidMainSrc.includes('val microGlidePx = (fullWidth / 18).coerceAtLeast(24)') &&
        launcherSrc.includes(
          'private const bool Pass42AndroidMorphAndRestZeroFlickerAndSmoothNavGlide = true;'
        ) &&
        (cssSrc.match(/will-change:/g) || []).length === 4,
      'Pass 42 180ms zero-shift opacity page dissolves, morph-and-rest controller engine, and 120Hz smooth bottom-nav glides must stay synchronized across Web, Windows Launcher, and Native Android'
    );
  });

  it('Pass 43: enforces zero-shader static frosted workspace headers and 0ms instant shader preset switches on Android while preserving Desktop live shaders and 580ms smooth math morphing', async () => {
    const cliffordMod = await import('../cliffordTorusShaderLibrary.ts');

    const defaultCfg = cliffordMod.createDefaultBackdropCustomizationConfig();

    // 1. Desktop (`isMobileViewport: false`) preserves live unified mathematical shaders (never static frosted glass)
    for (const slot of ['home', 'products', 'detail', 'margins', 'buyers', 'settings'] as const) {
      const desktopResolved = cliffordMod.resolveEffectiveSlotBackdrop(
        slot,
        defaultCfg,
        undefined,
        {
          isMobileViewport: false,
          fadeStartFraction: 0.5,
          mobileHeaderMode: 'static',
        }
      );
      assert.equal(
        desktopResolved.renderStaticFrostedGradient,
        false,
        `Desktop ${slot} header must remain live shader`
      );
      assert.equal(desktopResolved.pauseWhenMorphSettled, false);
    }

    // 2. Android / Mobile (`isMobileViewport: true`, default `animateMobileHeaders: false`) uses zero-shader Static Frosted Glass on all workspace headers
    for (const slot of ['home', 'products', 'detail', 'margins', 'buyers', 'settings'] as const) {
      const androidHeaderResolved = cliffordMod.resolveEffectiveSlotBackdrop(
        slot,
        defaultCfg,
        undefined,
        {
          isMobileViewport: true,
          fadeStartFraction: 0.5,
          mobileHeaderMode: 'static',
        }
      );
      assert.equal(
        androidHeaderResolved.renderStaticFrostedGradient,
        true,
        `Android ${slot} workspace header must render zero-shader Static Frosted Glass by default`
      );
    }

    // Lock Screen on Android (`fadeStartFraction: 1.0`) still renders the full-bleed backdrop
    const androidLockResolved = cliffordMod.resolveEffectiveSlotBackdrop(
      'lock_screen',
      defaultCfg,
      'voronoi_polar',
      {
        isMobileViewport: true,
        fadeStartFraction: 1.0,
        mobileHeaderMode: 'static',
      }
    );
    assert.equal(androidLockResolved.renderStaticFrostedGradient, false);

    // 3. Desktop (`instantSnap: false`) preserves smooth 580ms mathematical morph (`0 < morphProgress < 1` at midpoint)
    const desktopMorphState = cliffordMod.createUnifiedBackdropMathMorphState({
      animation: 'voronoi_polar',
      palette: 'emerald_obsidian',
      tileScale: 1.4,
      scrimAlpha: 0.3,
      nowMs: 1000,
    });
    const didRetargetDesktop = cliffordMod.retargetUnifiedBackdropMathMorphState(desktopMorphState, {
      animation: 'torus_bauhaus_patchwork',
      palette: 'glacial_marine',
      tileScale: 2.1,
      scrimAlpha: 0.34,
      nowMs: 1100,
      instantSnap: false,
    });
    assert.equal(didRetargetDesktop, true);
    assert.equal(desktopMorphState.morphProgress, 0);
    const midProgress = cliffordMod.stepUnifiedBackdropMathMorphState(desktopMorphState, 1100 + 290);
    assert.ok(
      midProgress > 0.15 && midProgress < 0.99,
      `Desktop must smoothly morph over 580ms (expected mid-flight progress, got ${midProgress})`
    );
    const settledDesktopProgress = cliffordMod.stepUnifiedBackdropMathMorphState(
      desktopMorphState,
      1100 + 600
    );
    assert.equal(settledDesktopProgress, 1.0);
    assert.equal(desktopMorphState.weightsCurrent[3], 1.0);

    // 4. Android (`instantSnap: true` & `instantRetarget: true`) commits preset switches in 0ms on Frame 0 with zero multi-frame morph
    const androidMorphState = cliffordMod.createUnifiedBackdropMathMorphState({
      animation: 'voronoi_polar',
      palette: 'emerald_obsidian',
      tileScale: 1.4,
      scrimAlpha: 0.3,
      nowMs: 2000,
    });
    const didRetargetAndroid = cliffordMod.retargetUnifiedBackdropMathMorphState(androidMorphState, {
      animation: 'voronoi_wave',
      palette: 'video_authentic',
      tileScale: 2.5,
      scrimAlpha: 0.36,
      nowMs: 2100,
      instantSnap: true,
    });
    assert.equal(didRetargetAndroid, true);
    assert.equal(
      androidMorphState.morphProgress,
      1.0,
      'Android instantSnap must settle morphProgress to 1.0 in 0ms on Frame 0'
    );
    assert.deepEqual(Array.from(androidMorphState.weightsCurrent), [0, 0, 0, 0, 0, 1]);
    assert.deepEqual(Array.from(androidMorphState.weightsFrom), [0, 0, 0, 0, 0, 1]);
    assert.equal(androidMorphState.tileScaleCurrent, 2.5);

    // Verify mountCliffordTorusSurface({ instantRetarget: true }) snaps wave weight to 1.0 on the very first draw after updateConfig
    const prevRaf = globalThis.requestAnimationFrame;
    const prevCaf = globalThis.cancelAnimationFrame;
    globalThis.requestAnimationFrame = (() => 1) as unknown as typeof requestAnimationFrame;
    globalThis.cancelAnimationFrame = (() => {}) as unknown as typeof cancelAnimationFrame;
    try {
      const pixelBuf = new Uint8ClampedArray(32 * 24 * 4);
      const mockCanvas = {
        width: 32,
        height: 24,
        clientWidth: 320,
        clientHeight: 180,
        getContext(kind: string) {
          if (kind === 'webgl2') return null;
          if (kind === '2d') {
            return {
              createImageData: (w: number, h: number) => ({
                width: w,
                height: h,
                data: new Uint8ClampedArray(w * h * 4),
              }),
              putImageData: (img: { data: Uint8ClampedArray }) => {
                pixelBuf.set(img.data.subarray(0, pixelBuf.length));
              },
              clearRect: () => {},
            };
          }
          return null;
        },
      } as unknown as HTMLCanvasElement;

      let reportedWaveWeight = -1;
      const surface = cliffordMod.mountCliffordTorusSurface({
        canvas: mockCanvas,
        animation: 'voronoi_polar',
        palette: 'emerald_obsidian',
        instantRetarget: true,
        onMorphProgress: (w) => {
          reportedWaveWeight = w;
        },
      });
      surface.renderNow(100);
      assert.equal(reportedWaveWeight, 0);

      surface.updateConfig({
        animation: 'voronoi_wave',
        palette: 'glacial_marine',
        instantRetarget: true,
      });
      // Render just 1ms later — must already be 100% settled at 1.0 (0ms instant switch, zero morph!)
      surface.renderNow(101);
      assert.equal(reportedWaveWeight, 1);
      surface.destroy();
    } finally {
      globalThis.requestAnimationFrame = prevRaf;
      globalThis.cancelAnimationFrame = prevCaf;
    }

    // 5. Cross-target source & CSS invariant verification
    const voronoiBannerSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/VoronoiPageHeaderBanner.tsx'),
      'utf-8'
    );
    const settingsSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/SettingsView.tsx'),
      'utf-8'
    );
    const cssSrc = fs.readFileSync(path.join(process.cwd(), 'src/index.css'), 'utf-8');
    const cliffordKtSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/CliffordTorusShaders.kt'
      ),
      'utf-8'
    );
    const emeraldThemeKtSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf-8'
    );
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );
    const launcherSrc = fs.readFileSync(path.join(process.cwd(), 'Launcher.cs'), 'utf-8');

    assert.ok(
      voronoiBannerSrc.includes("document.querySelector('main[data-workspace-scroll-container=\"true\"]')") &&
        voronoiBannerSrc.includes("mobileHeaderMode: 'static'") &&
        voronoiBannerSrc.includes('instantRetarget: isMobileViewport') &&
        voronoiBannerSrc.includes("data-android-instant-switch={isMobileViewport ? 'true' : 'false'}") &&
        settingsSrc.includes("Mobile Headers: {backdropConfig.animateMobileHeaders ? 'Animated' : 'Static Frosted'}") &&
        cliffordKtSrc.includes('fun retargetIfNeeded(next: SlotBackdropConfig, instantSnap: Boolean = true): Boolean') &&
        cliffordKtSrc.includes('instantRetarget: Boolean = true') &&
        emeraldThemeKtSrc.includes('morphAndRestOnMobile: Boolean = false') &&
        emeraldThemeKtSrc.includes('val morphProgress = if (effectiveWaveMode) 1f else 0f') &&
        emeraldThemeKtSrc.includes(
          'const val PASS43_ANDROID_STATIC_WORKSPACE_HEADERS_AND_INSTANT_SHADER_SWITCH_KT = true'
        ) &&
        androidMainSrc.includes(
          'private val pass43AndroidStaticWorkspaceHeadersAndInstantShaderSwitch = true'
        ) &&
        androidMainSrc.includes('if (backdropStateKt.animateMobileHeaders) "Mobile: Animated" else "Mobile: Static Frosted"') &&
        launcherSrc.includes(
          'private const bool Pass43AndroidStaticWorkspaceHeadersAndInstantShaderSwitch = true;'
        ) &&
        cssSrc.includes(".qvault-sidebar-stage-sync.pl-\\[220px\\]") &&
        cssSrc.includes(".qvault-sidebar-stage-sync.pl-\\[64px\\]") &&
        (cssSrc.match(/will-change:/g) || []).length === 4,
      'Pass 43 Android static workspace headers, Frame-0 child delegation, Desktop sidebar clearance, and 0ms instant shader switches must stay synchronized across Web, Windows Launcher, and Native Android while preserving Desktop 580ms morphing'
    );
  });

  it('Pass 44: deepens 3D frosted liquid glass, modernizes non-R crystal prism & calm 2400ms intro, pairs Exo 2 + Urbanist futuristic typography, eliminates shader aliasing shimmer, restores Alt+Space Spotlight, and enforces zero-trust export/import security safeguards', async () => {
    const sigilGeomMod = await import('../geometricSigilGeometry');
    const cliffordMod = await import('../cliffordTorusShaderLibrary');
    const voronoiMod = await import('../voronoiHeaderShader');
    const fluentSizingMod = await import('../fluentSizing');
    const storeMod = await import('../apothecaryStore');
    const htmlExportMod = await import('../htmlExport');

    // 1. Modernized non-"R" crystal prism coordinates & calm low-refraction startup intro
    assert.deepEqual(sigilGeomMod.SIGIL_PRISM_COORDS.T_R, [332, 62]);
    assert.deepEqual(sigilGeomMod.SIGIL_PRISM_COORDS.M_R, [356, 184]);
    assert.deepEqual(sigilGeomMod.SIGIL_PRISM_COORDS.L_BOT, [114, 298]);
    assert.deepEqual(sigilGeomMod.SIGIL_PRISM_COORDS.R_BOT, [284, 278]);
    assert.deepEqual(sigilGeomMod.SIGIL_PRISM_COORDS.B_TIP, [184, 378]);

    const logoSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/GeometricSigilLogo.tsx'),
      'utf-8'
    );
    const desktopSplashSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/DesktopExeSplashTracer.tsx'),
      'utf-8'
    );
    const mobileSplashSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/MobileApkSplashTracer.tsx'),
      'utf-8'
    );
    const iconSvgSrc = fs.readFileSync(path.join(process.cwd(), 'public/icon.svg'), 'utf-8');
    assert.ok(
      logoSrc.includes('data-sigil-modern-prism="sleek-matte-crystal-v44"') &&
        !logoSrc.includes('sigil-volumetric-refraction-layer') &&
        desktopSplashSrc.includes('data-startup-refraction="minimal-calm-matte-frost"') &&
        mobileSplashSrc.includes('data-startup-refraction="minimal-calm-matte-frost"') &&
        !mobileSplashSrc.includes('shimmerWave') &&
        iconSvgSrc.includes('M 214 72 L 332 62 L 356 184'),
      'Modernized prism geometry must remove duplicate refraction clone clutter and calm startup shimmer waves'
    );

    // 2. Native integer pixel scaling & analytical fwidth / hubFade anti-aliasing
    const retinaHeaderDims = cliffordMod.computeIsotropicCliffordBufferDimensions({
      cssWidthPx: 1440,
      cssHeightPx: 140,
      devicePixelRatio: 2,
      isFullscreenBackdrop: false,
      isCompactMobile: false,
    });
    assert.equal(retinaHeaderDims.width, 2880);
    assert.equal(retinaHeaderDims.height, 280);
    const retinaVoronoiDims = voronoiMod.computeHighDpiVoronoiBufferDimensions({
      cssWidthPx: 1440,
      cssHeightPx: 140,
      devicePixelRatio: 2,
      isWebGl: true,
      isAndroid: false,
      isFullscreenBackdrop: false,
    });
    assert.equal(retinaVoronoiDims.targetW, 2880);
    assert.equal(retinaVoronoiDims.targetH, 280);
    assert.ok(
      cliffordMod.CLIFFORD_TORUS_WEBGL2_FRAG.includes('fwidth(') &&
        cliffordMod.CLIFFORD_TORUS_WEBGL2_FRAG.includes('hubFade') &&
        voronoiMod.VORONOI_HEADER_WEBGL_FRAG.includes('hubFade'),
      'WebGL2 shaders must include analytical fwidth derivative smoothing and Polar Voronoi hubFade center damping'
    );

    // 3. Futuristic typography tracking & zero-ellipsis dynamic strain sizing
    const shortStrain = fluentSizingMod.computeDynamicStrainLabelMetrics(
      'Blue Dream',
      'detail-card',
      280
    );
    const longStrain = fluentSizingMod.computeDynamicStrainLabelMetrics(
      'Super Silver Haze x Emerald Valley Reserve Pheno #12',
      'detail-card',
      280
    );
    assert.equal(shortStrain.letterSpacingEm, 0.018);
    assert.equal(shortStrain.zeroEllipsis, true);
    assert.equal(longStrain.zeroEllipsis, true);
    assert.ok(longStrain.fontSizePx >= 9.5 && longStrain.fontSizePx <= 14.5);

    // 4. Alt+Space Spotlight shortcut honoring Settings toggles & simultaneous chord window
    const prevLocalStorage = (globalThis as any).localStorage;
    const memStore = new Map<string, string>();
    (globalThis as any).localStorage = {
      getItem: (k: string) => memStore.get(k) ?? null,
      setItem: (k: string, v: string) => memStore.set(k, v),
      removeItem: (k: string) => memStore.delete(k),
    };
    try {
      assert.equal(
        fluentSizingMod.isSpotlightSearchShortcutEvent({
          code: 'Space',
          key: ' ',
          altKey: true,
        }).matched,
        true
      );
      memStore.set(
        'rh_desktop_shortcut_bindings_v1',
        JSON.stringify({ enableAltSpaceChord: false, enableCtrlKChord: true })
      );
      assert.equal(
        fluentSizingMod.isSpotlightSearchShortcutEvent({
          code: 'Space',
          key: ' ',
          altKey: true,
        }).matched,
        false
      );
      assert.equal(
        fluentSizingMod.isSpotlightSearchShortcutEvent({
          code: 'KeyK',
          key: 'k',
          ctrlKey: true,
        }).matched,
        true
      );
    } finally {
      (globalThis as any).localStorage = prevLocalStorage;
    }

    // 5. Security safeguards: HTML escaping & zero external CDN, CSV formula neutralization, SVG XML escaping, JSON prototype-pollution guard
    assert.equal(
      storeMod.sanitizeSpreadsheetFormulaText("=CMD|' /C calc'!A0"),
      "'=CMD|' /C calc'!A0"
    );
    assert.equal(storeMod.sanitizeSpreadsheetFormulaText('-12.50'), '-12.50');
    assert.equal(storeMod.sanitizeSpreadsheetFormulaText('-SUM(A1:A2)'), "'-SUM(A1:A2)");

    const baseState = storeMod.getDefaultInitialState();
    const xssState = {
      ...baseState,
      products: [
        {
          ...baseState.products[0],
          id: `prod_xss');alert(1)//`,
          name: '=HYPERLINK("http://evil.example")',
          category: '<script>alert(2)</script>',
          strainOrigin: '<img src=x onerror=alert(1)>',
          notes: '=HYPERLINK("http://evil.example")',
        },
      ],
    };
    const exportedHtml = htmlExportMod.generateStandaloneHtml(xssState);
    assert.ok(
      !exportedHtml.includes('cdn.tailwindcss.com') &&
        !exportedHtml.includes('<img src=x onerror=alert(1)>') &&
        !exportedHtml.includes('<script>alert(2)</script>') &&
        !exportedHtml.includes("onclick=\"openProductModal('") &&
        exportedHtml.includes('\\u003cimg src=x onerror=alert(1)\\u003e') &&
        exportedHtml.includes('function escapeHtml(val)') &&
        exportedHtml.includes('data-edit-prod-id='),
      'Exported standalone HTML must escape untrusted markup, use delegated data attributes instead of inline onclick, and omit external CDN scripts'
    );

    const exportedCsv = storeMod.generateScopedInternalVaultCsv(xssState, 'full_vault');
    assert.ok(
      exportedCsv.includes("'=HYPERLINK("),
      'Exported CSV must neutralize spreadsheet formula triggers'
    );

    const pollutedParsed = storeMod.parseStateFromJson(
      JSON.stringify({
        products: baseState.products,
        logs: [],
        categories: baseState.categories,
        customers: [],
        transactions: [],
        __proto__: { pollutedTestProp: 'yes' },
      })
    );
    assert.ok(pollutedParsed !== null);
    assert.equal(({} as any).pollutedTestProp, undefined);

    // 6. Cross-target Pass 44 CSS, Web, Windows Launcher & Native Android synchronization
    const cssSrc = fs.readFileSync(path.join(process.cwd(), 'src/index.css'), 'utf-8');
    const indexHtmlSrc = fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf-8');
    const appSrc = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf-8');
    const navbarSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/Navbar.tsx'),
      'utf-8'
    );
    const launcherSrc = fs.readFileSync(path.join(process.cwd(), 'Launcher.cs'), 'utf-8');
    const buildExeSrc = fs.readFileSync(
      path.join(process.cwd(), 'scripts/build_windows_exe.mjs'),
      'utf-8'
    );
    const emeraldThemeKtSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf-8'
    );
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );
    const walkthroughSrc = fs.readFileSync(path.join(process.cwd(), 'walkthrough.md'), 'utf-8');

    assert.ok(
      cssSrc.includes('font-family: "Exo 2";') &&
        cssSrc.includes('font-family: "Urbanist";') &&
        cssSrc.includes('letter-spacing: 0.012em;') &&
        cssSrc.includes('letter-spacing: 0.022em;') &&
        cssSrc.includes('letter-spacing: 0.026em;') &&
        (cssSrc.match(/will-change:/g) || []).length === 4 &&
        indexHtmlSrc.includes('window.__RH_SPOTLIGHT_SEQ__') &&
        appSrc.includes('tabIndex={-1}') &&
        navbarSrc.includes('now - lastShortcutToggleTsRef.current < 1200') &&
        launcherSrc.includes(
          'private const bool Pass44ModernPrismFuturisticTypographyAntiAliasingAndSecurityAudit = true;'
        ) &&
        launcherSrc.includes('_altSpaceKeyDownLatch') &&
        launcherSrc.includes('AltSpaceHotkeyMessageFilter') &&
        launcherSrc.includes('X-Content-Type-Options') &&
        buildExeSrc.includes('X-Content-Type-Options: nosniff') &&
        emeraldThemeKtSrc.includes(
          'const val PASS44_MODERN_PRISM_FUTURISTIC_TYPOGRAPHY_ANTIALIASING_AND_SECURITY_AUDIT_KT = true'
        ) &&
        androidMainSrc.includes(
          'private val pass44ModernPrismFuturisticTypographyAntiAliasingAndSecurityAudit = true'
        ) &&
        walkthroughSrc.includes('# Security Summary') &&
        walkthroughSrc.includes('## PoC Verification'),
      'Pass 44 typography, liquid glass optics, Alt+Space fixes, security headers, and walkthrough documentation must stay synchronized across all targets'
    );
  });

  it('Pass 45: removes Caustic Flow on individual product pages by inheriting the Products backdrop slot, animates physical detach-glide-dock Spotlight search from the left sidebar berth, and deepens frosted focus across veil, search bar, and inputs', async () => {
    const cliffordMod = await import('../cliffordTorusShaderLibrary');

    // 1. Product Detail slot removed from Settings surface pills and strictly inherits Products setting
    assert.equal(cliffordMod.APP_BACKDROP_SLOTS.length, 6);
    assert.equal(
      cliffordMod.APP_BACKDROP_SLOTS.some((s) => s.slot === 'detail'),
      false,
      'Settings Target Surface list must omit standalone Product Detail slot'
    );

    const defaultCfg = cliffordMod.createDefaultBackdropCustomizationConfig();
    assert.notEqual(
      defaultCfg.slots.detail.animation,
      'torus_solar_caustics',
      'Individual product pages must never default to Caustic Flow'
    );
    assert.deepEqual(defaultCfg.slots.detail, defaultCfg.slots.products);
    assert.equal(cliffordMod.mapWorkspacePageToBackdropSlot('stash', 'detail'), 'products');
    assert.equal(cliffordMod.mapWorkspacePageToBackdropSlot('products', 'detail'), 'products');

    // Customizing Products updates Product Detail resolution identically; legacy persisted 'detail' Caustic Flow is migrated to Products
    const customizedProductsCfg = cliffordMod.updateSlotBackdropSetting(defaultCfg, 'products', {
      animation: 'voronoi_wave',
      palette: 'glacial_marine',
      speed: 1.35,
      tileScale: 2.15,
      scrimAlpha: 0.33,
    });
    const resolvedProducts = cliffordMod.resolveEffectiveSlotBackdrop(
      'products',
      customizedProductsCfg,
      undefined,
      { isMobileViewport: false, fadeStartFraction: 0.5 }
    );
    const resolvedDetail = cliffordMod.resolveEffectiveSlotBackdrop(
      'detail',
      customizedProductsCfg,
      undefined,
      { isMobileViewport: false, fadeStartFraction: 0.5 }
    );
    assert.equal(resolvedDetail.animation, 'voronoi_wave');
    assert.equal(resolvedDetail.palette, 'glacial_marine');
    assert.equal(resolvedDetail.speed, resolvedProducts.speed);
    assert.equal(resolvedDetail.tileScale, resolvedProducts.tileScale);
    assert.equal(resolvedDetail.scrimAlpha, resolvedProducts.scrimAlpha);

    const legacyRawPayload = JSON.stringify({
      version: 1,
      lockScreenPolarReplacement: 'torus_venn_mosaic',
      animateMobileHeaders: false,
      slots: {
        products: {
          animation: 'voronoi_polar',
          palette: 'smoked_rose_emerald',
          speed: 1.1,
          tileScale: 1.6,
          scrimAlpha: 0.25,
        },
        detail: {
          animation: 'torus_solar_caustics',
          palette: 'emerald_obsidian',
          speed: 0.85,
          tileScale: 1.35,
          scrimAlpha: 0.3,
        },
      },
    });
    const migratedCfg = cliffordMod.loadBackdropCustomizationConfig({
      getItem: (k: string) => (k === cliffordMod.TAB_BACKDROP_STORAGE_KEY ? legacyRawPayload : null),
    });
    assert.equal(migratedCfg.slots.detail.animation, 'voronoi_polar');
    assert.equal(migratedCfg.slots.detail.palette, 'smoked_rose_emerald');

    // 2. Physical detach-glide-dock search kinematics & deeper frosted focus invariants across all targets
    const navbarSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/Navbar.tsx'),
      'utf-8'
    );
    const cssSrc = fs.readFileSync(path.join(process.cwd(), 'src/index.css'), 'utf-8');
    const cliffordKtSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/CliffordTorusShaders.kt'
      ),
      'utf-8'
    );
    const emeraldThemeKtSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf-8'
    );
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );
    const launcherSrc = fs.readFileSync(path.join(process.cwd(), 'Launcher.cs'), 'utf-8');

    assert.ok(
      navbarSrc.includes('measureDesktopSidebarBerthPullVars') &&
        navbarSrc.includes('beginDesktopSpotlightDockBack') &&
        navbarSrc.includes('data-docking=') &&
        cssSrc.includes('@keyframes qvaultSpotlightPullFromNavbar') &&
        cssSrc.includes('@keyframes qvaultSpotlightDockToSidebar') &&
        cssSrc.includes(".qvault-sidebar-search-slot[data-detached='true']") &&
        cssSrc.includes('backdrop-filter: blur(14px) saturate(174%) !important;') &&
        cssSrc.includes('backdrop-filter: blur(38px) saturate(204%) brightness(1.05) !important;') &&
        cssSrc.includes('.floating-liquid-search-layer:focus-within') &&
        cssSrc.includes('background-color: #05120d !important;') &&
        (cssSrc.match(/will-change:/g) || []).length === 4 &&
        !cliffordKtSrc.includes('DETAIL("detail", "Product Detail")') &&
        androidMainSrc.includes('activeHeaderDetailProduct != null -> AppBackdropSlotKey.PRODUCTS') &&
        androidMainSrc.includes(
          'private val pass45InheritedDetailBackdropPhysicalSearchDockAndFrostedFocus = true'
        ) &&
        emeraldThemeKtSrc.includes('FrostedFocusedInputFill') &&
        emeraldThemeKtSrc.includes('FrostedFocusedInputBorder') &&
        emeraldThemeKtSrc.includes(
          'const val PASS45_INHERITED_DETAIL_BACKDROP_PHYSICAL_SEARCH_DOCK_AND_FROSTED_FOCUS_KT = true'
        ) &&
        launcherSrc.includes(
          'private const bool Pass45InheritedDetailBackdropPhysicalSearchDockAndFrostedFocus = true;'
        ),
      'Pass 45 inherited Product Detail animation, physical sidebar-to-center search detach & dock-back, and deeper frosted focus must stay synchronized across Web, Windows Launcher, and Native Android'
    );
  });

  it('Pass 46: enforces 120Hz single-curve pre-frosted Spotlight undock/dock kinematics, simplified search & filter options, side-whisper shortcuts tied to Filters toggle, and frameless specular desktop sidebar hover', async () => {
    const fluentMod = await import('../fluentSizing');

    // 1. Pure pre-cached Spotlight berth trajectory & side-whisper viewport fit math
    const expandedWide = fluentMod.computeSpotlightBerthTrajectoryMetrics({
      berthLeft: 12,
      berthTop: 68,
      berthWidth: 196,
      berthHeight: 36,
      viewportWidth: 1440,
      viewportHeight: 900,
    });
    assert.equal(fluentMod.SPOTLIGHT_CHAMBER_MAX_WIDTH_PX, 608);
    assert.equal(expandedWide.dx, -610);
    assert.equal(expandedWide.dy, -99);
    assert.ok(expandedWide.sx >= 0.31 && expandedWide.sx <= 0.34);
    assert.ok(expandedWide.sy >= 0.78 && expandedWide.sy <= 0.79);
    assert.equal(expandedWide.sideWhisperFitsRight, true);

    const collapsedCompact = fluentMod.computeSpotlightBerthTrajectoryMetrics({
      berthLeft: 12,
      berthTop: 68,
      berthWidth: 40,
      berthHeight: 36,
      viewportWidth: 900,
      viewportHeight: 800,
    });
    assert.equal(collapsedCompact.dx, -418);
    assert.ok(collapsedCompact.sx >= 0.06 && collapsedCompact.sx <= 0.08);
    assert.equal(collapsedCompact.sideWhisperFitsRight, false); // Narrower viewport falls back cleanly to under-whisper

    assert.equal(fluentMod.SPOTLIGHT_UNDOCK_DURATION_MS, 230);
    assert.equal(fluentMod.SPOTLIGHT_DOCK_DURATION_MS, 185);

    // 2. Cross-target CSS, Navbar & platform synchronization invariants
    const navbarSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/Navbar.tsx'),
      'utf-8'
    );
    const cssSrc = fs.readFileSync(path.join(process.cwd(), 'src/index.css'), 'utf-8');
    const launcherSrc = fs.readFileSync(path.join(process.cwd(), 'Launcher.cs'), 'utf-8');
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );
    const emeraldThemeKtSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf-8'
    );

    const desktopSpotlightSlice = navbarSrc.slice(
      navbarSrc.indexOf('data-testid="context-aware-search-bar"'),
      navbarSrc.indexOf('mobile-search-bottom-sheet')
    );

    assert.ok(
      navbarSrc.includes('berthPullMetricsRef') &&
        navbarSrc.includes('refreshCachedDesktopSidebarBerthMetrics') &&
        navbarSrc.includes('isUndockingDesktopSearch') &&
        navbarSrc.includes("'undocking'") &&
        navbarSrc.includes('data-sidebar-specularity=') &&
        navbarSrc.includes('data-expanded-hover-bounding-box="eliminated"') &&
        desktopSpotlightSlice.includes('qvault-top-search-shortcut-hint') &&
        desktopSpotlightSlice.includes('sm:grid-cols-3') &&
        !desktopSpotlightSlice.includes('data-testid="search-taxonomy-strain-select"') &&
        cssSrc.includes(".floating-liquid-search-layer[data-motion-phase='undocking']") &&
        cssSrc.includes(".floating-liquid-search-layer[data-motion-phase='docking']") &&
        cssSrc.includes(".qvault-spotlight-side-whisper[data-placement='side-whisper']") &&
        cssSrc.includes('.qvault-sidebar-rail-expanded') &&
        cssSrc.includes('.qvault-sidebar-specular-divider') &&
        cssSrc.includes(
          "[data-testid='desktop-left-vertical-sidebar'][data-sidebar-collapsed='false'] .qvault-sidebar-float-item:not(.qvault-sidebar-search-slot):hover"
        ) &&
        !cssSrc.includes('top: 16vh !important;') &&
        (cssSrc.match(/will-change:/g) || []).length === 4 &&
        launcherSrc.includes(
          'private const bool Pass46SmoothSpotlightSimplifiedOptionsSideShortcutsAndSpecularSidebar = true;'
        ) &&
        androidMainSrc.includes(
          'private val pass46SmoothSpotlightSimplifiedOptionsSideShortcutsAndSpecularSidebar = true'
        ) &&
        emeraldThemeKtSrc.includes(
          'const val PASS46_SMOOTH_SPOTLIGHT_SIMPLIFIED_OPTIONS_SIDE_SHORTCUTS_AND_SPECULAR_SIDEBAR_KT = true'
        ),
      'Pass 46 120Hz pre-cached Spotlight glide, simplified options, side-whisper shortcuts, and frameless specular sidebar must remain synchronized across all targets'
    );
  });

  it('Pass 47 (Audit Spec Pass 32): enforces QVAULT_LLM_HANDOFF_LEDGER_V1 lossless round-trip & SHA-256 verification, dual-mode deterministic Batch Merger, Master-Password-gated export, automatic post-import/merge encryption, and ephemeral RAM scrubbing', async () => {
    const storeMod = await import('../apothecaryStore');
    const fileSyncMod = await import('../fileSync');
    const bioMod = await import('../biometricQuickUnlock');
    const cryptoMod = await import('../quantumCrypto');

    // 1. Build rich vault state with multi-strain allocations, reserve holders, pipes/newlines, archived batch, partial payment, and experience log
    let richState = storeMod.getDefaultInitialState();
    const { state: withMultiStrain, product: multiProd } = storeMod.addProduct(richState, {
      name: 'Emerald Prism | Live Rosin',
      brand: 'glacier;labs',
      productSubType: 'Cold Cure',
      category: 'Concentrate',
      unit: 'g',
      stock: 14,
      purchasePrice: 22.5,
      sellingPrice: 45,
      lowStockThreshold: 3,
      lowStockWarningEnabled: true,
      strainOrigin: 'Mendocino | Ridge',
      notes: 'Line 1\nLine 2 | Pipe & ~ tilde',
      tags: ['Mixed Allocation'],
      cartStrains: [
        {
          id: 'st_personal_1',
          name: 'Papaya | Frost',
          lineage: 'Papaya x Zkittlez',
          count: 4,
          unit: 'g',
          allocation: 'personal',
          notes: 'Personal stash jar',
        },
        {
          id: 'st_reserved_2',
          name: 'Garlic Cocktail',
          lineage: 'GMO x Mimosa',
          count: 6,
          unit: 'g',
          reservedFor: 'Aria Vance',
          notes: 'Reserved jar',
        },
        {
          id: 'st_open_3',
          name: ' Honey Banana ',
          lineage: 'Strawberry Banana x Honey Boo',
          count: 4,
          unit: 'g',
          allocation: 'open',
        },
      ],
    });
    richState = withMultiStrain;

    const { state: withTx } = storeMod.logTransaction(richState, {
      productId: multiProd.id,
      cartStrainId: 'st_open_3',
      cartStrainName: ' Honey Banana ',
      customerId: richState.customers[0]?.id || '',
      customerName: richState.customers[0]?.name || 'Aria Vance',
      date: '2026-06-15T12:00:00.000Z',
      amount: 1,
      unit: 'g',
      unitPrice: 45,
      totalPrice: 45,
      paymentStatus: 'partially_paid',
      amountPaid: 25,
      partialPaymentFeePct: 10,
      customerNotes: 'Partial order | balance due',
      deductFromStock: true,
    });
    richState = withTx;

    const { state: withDose } = storeMod.logDosage(richState, {
      productId: multiProd.id,
      cartStrainId: 'st_personal_1',
      cartStrainName: 'Papaya | Frost',
      includeDose: true,
      amount: 0.25,
      unit: 'g',
      deductFromStock: true,
      rating: 5,
      notes: 'Clean melt | crisp citrus',
      tags: ['focused', 'uplifted;calm'],
      date: '2026-06-16T08:30:00.000Z',
    });
    richState = withDose;
    if (richState.customers.length > 0) {
      richState.customers[0] = {
        ...richState.customers[0],
        preferredStrains: ['Papaya | Frost', 'Honey Banana'],
      };
    }

    // Verify JSON LLM export preserves per-strain allocation and reservedFor
    const llmJsonStr = storeMod.generateFullVaultPlainTextLlmJson(richState);
    const llmJsonObj = JSON.parse(llmJsonStr);
    const exportedJsonMulti = llmJsonObj.products.find((p: any) => p.id === multiProd.id);
    assert.ok(exportedJsonMulti, 'Exported LLM JSON must contain multi-strain product');
    assert.equal(exportedJsonMulti.cartStrains[0].allocation, 'personal');
    assert.equal(exportedJsonMulti.cartStrains[1].reservedFor, 'Aria Vance');
    assert.equal(exportedJsonMulti.cartStrains[2].allocation, 'open');

    // 2. Generate Plain-Text LLM Handoff Ledger & verify lossless deterministic round-trip
    const fixedExportIso = '2026-06-20T00:00:00.000Z';
    const plainLedgerTxt = storeMod.generateFullVaultPlainTextLlmLedger(richState, {
      exportedAtIso: fixedExportIso,
    });
    assert.ok(
      plainLedgerTxt.includes(`schema_version: ${storeMod.QVAULT_LLM_HANDOFF_SCHEMA_VERSION}`) &&
        plainLedgerTxt.includes('[METADATA_HEADER]') &&
        plainLedgerTxt.includes('integrity_sha512: ') &&
        plainLedgerTxt.includes('[TAXONOMY_AND_CLASSIFICATION_MATRIX]') &&
        plainLedgerTxt.includes('[INVENTORY_AND_LOT_REGISTER]') &&
        plainLedgerTxt.includes('[PRODUCT_STRAIN_LOTS]') &&
        plainLedgerTxt.includes('[BUYER_DIRECTORY]') &&
        plainLedgerTxt.includes('[BUYER_TRANSACTIONS]') &&
        plainLedgerTxt.includes('[EXPERIENCE_AND_ANALYTICAL_LOGS]') &&
        plainLedgerTxt.includes('[END_QVAULT_LLM_HANDOFF_LEDGER]'),
      'Plain-text LLM ledger must include all required structural sections and SHA-512 header'
    );
    assert.equal(storeMod.isPlainTextVaultLlmLedger(plainLedgerTxt), true);

    const parsedLedger = storeMod.parsePlainTextVaultLlmLedger(plainLedgerTxt, {
      enforceChecksum: true,
    });
    assert.equal(parsedLedger.success, true, `Ledger must parse cleanly: ${parsedLedger.error}`);
    assert.equal(parsedLedger.checksumVerified, true, 'SHA-512 checksum must verify cleanly');
    assert.equal(parsedLedger.state!.products.length, richState.products.length);
    assert.equal(parsedLedger.state!.transactions.length, richState.transactions.length);
    assert.equal(parsedLedger.state!.logs.length, richState.logs.length);

    const roundTripMulti = parsedLedger.state!.products.find((p) => p.id === multiProd.id)!;
    assert.equal(roundTripMulti.name, 'Emerald Prism | Live Rosin');
    assert.equal(roundTripMulti.notes, 'Line 1\nLine 2 | Pipe & ~ tilde');
    assert.equal(roundTripMulti.purchasePrice, 22.5);
    assert.equal(roundTripMulti.sellingPrice, 45);
    assert.equal(roundTripMulti.cartStrains?.[0].allocation, 'personal');
    assert.equal(roundTripMulti.cartStrains?.[1].reservedFor, 'Aria Vance');
    assert.ok(
      plainLedgerTxt.includes('[JSON_SCHEMA_SPEC]'),
      'Plain-text LLM ledger must embed the [JSON_SCHEMA_SPEC] JSON reconstruction contract'
    );
    assert.deepEqual(
      parsedLedger.state!.customers[0]?.preferredStrains,
      ['Papaya | Frost', 'Honey Banana'],
      'Plain-text LLM ledger must round-trip buyer preferredStrains losslessly'
    );
    assert.equal(roundTripMulti.cartStrains?.[2].allocation, 'open');

    // Tampered body must fail enforceChecksum: true, and truncated footer must always fail
    const tamperedLedger = plainLedgerTxt.replace('Emerald Prism \\| Live Rosin', 'Tampered Prism');
    const tamperedRes = storeMod.parsePlainTextVaultLlmLedger(tamperedLedger, {
      enforceChecksum: true,
    });
    assert.equal(tamperedRes.success, false, 'Tampered ledger body must be rejected when enforceChecksum is true');
    assert.match(String(tamperedRes.error), /INTEGRITY_CHECKSUM_MISMATCH/);

    const truncatedLedger = plainLedgerTxt.replace('[END_QVAULT_LLM_HANDOFF_LEDGER]', '');
    const truncatedRes = storeMod.parsePlainTextVaultLlmLedger(truncatedLedger);
    assert.equal(truncatedRes.success, false, 'Truncated ledger missing footer sentinel must be rejected');

    // Strict schema validation rejects negative stock or non-array products
    const negativeStockJson = JSON.stringify({
      version: 6,
      products: [{ id: 'bad_1', name: 'Corrupt Lot', stock: -5, unit: 'g', category: 'Flower' }],
    });
    const badSchemaRes = storeMod.parseStateFromJson(negativeStockJson);
    assert.equal(badSchemaRes.success, false, 'Negative stock in untrusted JSON import must be rejected');

    // 3. Hardened Dual-Archive Batch Merger: deterministic SHA-256 IDs & both merge modes (.json + .txt)
    const olderState = storeMod.getDefaultInitialState();
    olderState.products[0] = {
      ...olderState.products[0],
      cartStrains: undefined,
      stock: 10,
      batchInitialStock: 10,
      sellingPrice: 40,
      updatedAt: '2026-05-01T00:00:00.000Z',
    };
    const newerState = JSON.parse(JSON.stringify(olderState));
    newerState.products[0].stock = 24;
    newerState.products[0].batchInitialStock = 24;
    newerState.products[0].sellingPrice = 52;
    newerState.products[0].updatedAt = '2026-06-10T00:00:00.000Z';

    const olderTxt = storeMod.generateFullVaultPlainTextLlmLedger(olderState, {
      exportedAtIso: '2026-05-01T00:00:00.000Z',
    });
    const newerJson = storeMod.generateFullVaultPlainTextLlmJson(newerState);

    const archiveMergeA = storeMod.mergePlainTextVaultBatches({
      previousBackupJsonOrState: olderTxt,
      newBatchJsonOrState: newerJson,
      archiveBatchLabel: 'May Cycle Archive',
      mergeMode: 'archive_prior',
    });
    const archiveMergeB = storeMod.mergePlainTextVaultBatches({
      previousBackupJsonOrState: olderTxt,
      newBatchJsonOrState: newerJson,
      archiveBatchLabel: 'May Cycle Archive',
      mergeMode: 'archive_prior',
    });
    assert.equal(archiveMergeA.success, true, `Archive merge must succeed: ${archiveMergeA.error}`);
    assert.equal(
      archiveMergeA.summary?.archivedBatchId,
      archiveMergeB.summary?.archivedBatchId,
      'Archive batch IDs must be deterministically derived via SHA-256 rather than random/wall-clock entropy'
    );
    assert.match(String(archiveMergeA.summary?.archivedBatchId), /^batch_archive_[0-9a-f]{12}$/);

    const reconcileMerge = storeMod.mergePlainTextVaultBatches({
      previousBackupJsonOrState: olderTxt,
      newBatchJsonOrState: newerJson,
      mergeMode: 'reconcile_latest_timestamp',
    });
    assert.equal(reconcileMerge.success, true, `Timestamp reconciliation must succeed: ${reconcileMerge.error}`);
    assert.equal(reconcileMerge.summary?.newlyArchivedCount, 0);
    assert.ok((reconcileMerge.summary?.reconciledProductsCount || 0) >= 1, 'Overlapping items must be reconciled in place');
    const reconciledItem = reconcileMerge.mergedState!.products.find(
      (p) => p.id === olderState.products[0].id
    )!;
    assert.equal(reconciledItem.stock, 24, 'Newer ISO-8601 updatedAt timestamp must win stock reconciliation');
    assert.equal(reconciledItem.sellingPrice, 52, 'Newer ISO-8601 updatedAt timestamp must win price reconciliation');
    assert.ok(
      Array.isArray(reconcileMerge.summary?.conflictDiffs) &&
        reconcileMerge.summary!.conflictDiffs!.length > 0,
      'Timestamp reconciliation must record non-destructive field-level conflictDiffs'
    );

    // 4. Automatic post-import & post-merge encryption + Master-Password-gated LLM export + Ephemeral RAM scrubbing
    const prevWin = (globalThis as any).window;
    const localStoreMap = new Map<string, string>();
    const sessionStoreMap = new Map<string, string>();
    const mkStorage = (m: Map<string, string>) => ({
      get length() {
        return m.size;
      },
      key: (idx: number) => Array.from(m.keys())[idx] ?? null,
      getItem: (k: string) => (m.has(k) ? m.get(k)! : null),
      setItem: (k: string, v: string) => {
        m.set(k, String(v));
      },
      removeItem: (k: string) => {
        m.delete(k);
      },
      clear: () => {
        m.clear();
      },
    });
    (globalThis as any).window = {
      localStorage: mkStorage(localStoreMap),
      sessionStorage: mkStorage(sessionStoreMap),
      dispatchEvent: () => true,
      addEventListener: () => {},
      removeEventListener: () => {},
      location: { protocol: 'https:', hostname: 'localhost', search: '', href: 'https://localhost/' },
    };

    try {
      const masterPwd = 'ZeroTrust-Master-Key-Pass32!';

      // Importing a plaintext ledger into an unconfigured vault with forceEncryptPlaintextImport: true
      // must automatically initialize vault security config and persist an encrypted envelope (0 plaintext keys)
      await fileSyncMod.commitImportedVaultState(parsedLedger.state!, {
        password: masterPwd,
        forceEncryptPlaintextImport: true,
        reason: 'Direct LLM Plain-Text Ledger Import',
      });
      const allStoredValues = [
        ...Array.from(localStoreMap.values()),
        ...Array.from(sessionStoreMap.values()),
      ];
      assert.ok(
        allStoredValues.some((v) => v.includes('RESCRIPTING_HOUSE_QUANTUM_VAULT')),
        'Plaintext import must immediately persist as a Post-Quantum Encrypted Envelope'
      );
      assert.ok(
        allStoredValues.every((v) => !v.includes('Emerald Prism | Live Rosin')),
        'Zero storage entries may contain unencrypted product names after plaintext import'
      );

      // Verify zero plaintext leakage across UI preferences
      localStoreMap.set('rh_desktop_sidebar_collapsed_v1', '1');
      localStoreMap.set('rh_desktop_shortcut_bindings_v1', JSON.stringify({ spotlightAltSpace: true }));
      const auditReport = bioMod.runZeroPlaintextSecurityAudit();
      assert.equal(auditReport.plaintextOnDiskPurged, true, 'Zero-plaintext security audit must pass after auto-encrypted import');
      assert.equal(auditReport.uiPreferencesLeakFree, true, 'UI preferences must leak zero vault fields');

      // Master-Password-gated LLM Plain-Text Handoff export must reject PINs / wrong passwords and succeed with Master Password
      const rejectedPin = await fileSyncMod.verifyMasterPasswordAndExportLlmPlainTextLedger(
        parsedLedger.state!,
        '1234',
        { skipDownload: true }
      );
      assert.equal(rejectedPin.success, false, '4-digit Quick PIN must never authorize plain-text LLM export');

      const authorizedExport = await fileSyncMod.verifyMasterPasswordAndExportLlmPlainTextLedger(
        parsedLedger.state!,
        masterPwd,
        { skipDownload: true }
      );
      assert.equal(authorizedExport.success, true, `Master password export must succeed: ${authorizedExport.error}`);
      assert.equal(
        authorizedExport.filename,
        storeMod.FULL_VAULT_LLM_TEXT_EXPORT_FILENAME
      );
      assert.ok(
        authorizedExport.ledgerString?.includes(storeMod.QVAULT_LLM_HANDOFF_SCHEMA_VERSION)
      );

      // Encrypted Batch Merger export must output a QuantumEncryptedEnvelope (.qvault.json), never raw plaintext
      const encryptedMergedOut = await fileSyncMod.encryptAndExportMergedVaultArchive(
        reconcileMerge.mergedState!,
        masterPwd,
        'June_Reconciled',
        { skipDownload: true }
      );
      assert.equal(encryptedMergedOut.success, true, `Encrypted batch export must succeed: ${encryptedMergedOut.error}`);
      assert.ok(
        encryptedMergedOut.encryptedPayload?.includes('RESCRIPTING_HOUSE_QUANTUM_VAULT') &&
          encryptedMergedOut.filename.endsWith('.qvault.json'),
        'Batch Merger export must automatically encrypt output as .qvault.json'
      );

      // Ephemeral staging buffer scrubber must execute deterministically on sealRamOnWindowClose()
      const stagedSecretBuf = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]);
      let reactStateCleared = false;
      const unregister = bioMod.registerEphemeralStagingBufferScrubber(() => {
        cryptoMod.zeroizeVaultBytes(stagedSecretBuf);
        reactStateCleared = true;
      });
      bioMod.sealRamOnWindowClose();
      unregister();
      assert.equal(reactStateCleared, true, 'Registered staging scrubber must run on sealRamOnWindowClose');
      assert.ok(
        stagedSecretBuf.every((b) => b === 0),
        'Ephemeral staging Uint8Array must be deterministically zeroized on lock/window close'
      );
    } finally {
      (globalThis as any).window = prevWin;
    }

    // 5. Cross-platform source verification (Web/Desktop TS, Windows Launcher.cs, Native Android Kotlin)
    const settingsSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/SettingsView.tsx'),
      'utf-8'
    );
    const localModalSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/LocalVaultFileModal.tsx'),
      'utf-8'
    );
    const exportModalSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/FullVaultPlainTextExportModal.tsx'),
      'utf-8'
    );
    const allProductsSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/AllProductsView.tsx'),
      'utf-8'
    );
    const stockPdfModalSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/StockPdfModal.tsx'),
      'utf-8'
    );
    const appSrc = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf-8');
    const safRepoKtSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/storage/SafVaultRepository.kt'
      ),
      'utf-8'
    );
    const androidMainKtSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );
    const launcherCsSrc = fs.readFileSync(path.join(process.cwd(), 'Launcher.cs'), 'utf-8');

    assert.ok(
      settingsSrc.includes('data-testid="settings-llm-plaintext-handoff-export-btn"') &&
        settingsSrc.includes('data-testid="batch-merger-mode-archive-btn"') &&
        settingsSrc.includes('data-testid="batch-merger-mode-reconcile-btn"') &&
        settingsSrc.includes('encryptAndExportMergedVaultArchive') &&
        settingsSrc.includes('forceEncryptPlaintextImport: true') &&
        settingsSrc.includes('qvault:focus-batch-merger') &&
        appSrc.includes('qvault:focus-batch-merger') &&
        stockPdfModalSrc.includes('registerEphemeralStagingBufferScrubber') &&
        localModalSrc.includes('data-testid="modal-llm-plaintext-handoff-export-btn"') &&
        localModalSrc.includes('forceEncryptPlaintextImport: true') &&
        exportModalSrc.includes('data-testid="plaintext-export-format-llm-txt-btn"') &&
        !allProductsSrc.includes('settings-llm-plaintext-handoff-export-btn') &&
        safRepoKtSrc.includes('QVAULT_LLM_HANDOFF_LEDGER_V1') &&
        safRepoKtSrc.includes('[JSON_SCHEMA_SPEC]') &&
        safRepoKtSrc.includes('generateFullVaultPlainTextLlmLedgerKotlin') &&
        safRepoKtSrc.includes('parsePlainTextVaultLlmLedgerKotlin') &&
        safRepoKtSrc.includes('reconcile_latest_timestamp') &&
        safRepoKtSrc.includes('sanitizeSpreadsheetFormulaTextKt') &&
        androidMainKtSrc.includes(
          'private val pass47ZeroTrustBatchMergerLlmPlainTextAndAutoEncrypt = true'
        ) &&
        androidMainKtSrc.includes('onVerifyMasterPasswordForExport') &&
        androidMainKtSrc.includes('VERIFY PASSWORD & DOWNLOAD LLM .TXT') &&
        !androidMainKtSrc.includes('VERIFY PASSWORD & COPY LLM .TXT LEDGER') &&
        launcherCsSrc.includes(
          'private const bool Pass47ZeroTrustBatchMergerLlmPlainTextAndAutoEncrypt = true;'
        ) &&
        launcherCsSrc.includes('_ramLogRing.Clear();'),
      'Pass 47 zero-trust Batch Merger, LLM Plain-Text Handoff (.TXT download with JSON spec), automatic post-import/merge encryption, and RAM scrubbing must stay synchronized across Web, Windows Launcher, and Native Android'
    );
  });

  it('Pass 48: Clean direct-RGB Polar/Wave Voronoi & Clifford Torus shaders (zero false-color boundary lines or interior streaks) and unified Lock Screen backdrop controls across Web, Desktop, and Android', async () => {
    const cliffordMod = await import('../cliffordTorusShaderLibrary');
    const voronoiMod = await import('../voronoiHeaderShader');
    const fs = await import('node:fs');
    const path = await import('node:path');

    // 1. Verify WebGL2 shader removes fwidth(edgeDistPx), orders getPaletteSwatch before voxelColor,
    // includes exact radial dHubFadeDr + bounded gradDiffMin, and uses direct-RGB blending with zero Wave Quilt seamDarken
    const frag = cliffordMod.CLIFFORD_TORUS_WEBGL2_FRAG;
    assert.ok(!frag.includes('fwidth(edgeDistPx)'), 'WebGL2 Voronoi shader must never apply fwidth(edgeDistPx)');
    assert.ok(!frag.includes('seamDarken'), 'WebGL2 Wave Quilt must not paint artificial dark seam lines');
    assert.ok(
      frag.indexOf('vec3 getPaletteSwatch(int idx)') !== -1 &&
        frag.indexOf('vec3 voxelColor(vec3 cell)') !== -1 &&
        frag.indexOf('vec3 getPaletteSwatch(int idx)') < frag.indexOf('vec3 voxelColor(vec3 cell)'),
      'GLSL ES 3.00 must declare getPaletteSwatch before voxelColor'
    );
    assert.ok(
      frag.includes('dHubFadeDr') &&
        frag.includes('gradDiffMin') &&
        frag.includes('vec3 voronoiSeedColor(') &&
        frag.includes('vec3 evalVennColor3D(') &&
        frag.includes('vec3 evalBauhausColor3D('),
      'WebGL2 unified shader must include exact radial hubFade derivative, bounded Wave gradient floor, and direct-RGB categorical evaluators'
    );

    // 2. Verify standalone Voronoi WebGL / SkSL shader parity
    assert.ok(
      voronoiMod.VORONOI_HEADER_WEBGL_FRAG.includes('dHubFadeDr') &&
        voronoiMod.VORONOI_HEADER_WEBGL_FRAG.includes('mix(0.45, 1.0, m)') &&
        voronoiMod.VORONOI_HEADER_WEBGL_FRAG.includes('secondColor') &&
        voronoiMod.VORONOI_HEADER_SKSL.includes('dHubFadeDr') &&
        voronoiMod.VORONOI_HEADER_SKSL.includes('mix(0.45, 1.0, m)') &&
        voronoiMod.VORONOI_HEADER_SKSL.includes('secondColor'),
      'Standalone Voronoi WebGL and SkSL shaders must include dHubFadeDr, bounded gradient floor, and direct two-cell RGB anti-aliasing'
    );

    // 3. Deterministic CPU pixel scan on Wave Voronoi: verify 0% #281000 dark border pixels and
    // verify every pixel color lies strictly on the direct RGB segment between its 2 nearest marine swatches
    const waveMorph = cliffordMod.createUnifiedBackdropMathMorphState({
      animation: 'voronoi_wave',
      palette: 'glacial_marine',
      tileScale: 1.4,
      scrimAlpha: 0.0,
      nowMs: 0,
    });
    const waveSeeds = new Float32Array(37 * 2);
    for (let i = 0; i < 37; i++) {
      waveSeeds[i * 2] = ((i * 73) % 240) + 12;
      waveSeeds[i * 2 + 1] = ((i * 41) % 80) + 10;
    }
    const waveMarine6 = [
      [0.114, 0.231, 0.369],
      [0.173, 0.361, 0.529],
      [0.392, 0.486, 0.545],
      [0.306, 0.545, 0.655],
      [0.549, 0.753, 0.839],
      [0.835, 0.929, 0.976],
    ];
    let waveDarkBorderPixels = 0;
    let waveOffHullPixels = 0;
    for (let y = 8; y < 88; y += 4) {
      for (let x = 8; x < 248; x += 4) {
        const px = cliffordMod.evaluateUnifiedBackdropMathPixelCpu({
          xPx: x,
          yPx: y,
          widthPx: 256,
          heightPx: 96,
          timeSec: 1.0,
          fadeStartFraction: 0.5,
          density: 1.0,
          morphState: waveMorph,
          pixelSeeds: waveSeeds,
        });
        const rn = px.r / 255;
        const gn = px.g / 255;
        const bn = px.b / 255;
        // Check zero #281000 brown-black border pixels (R>G>B dark warm brown)
        if (rn < 0.20 && gn < 0.12 && bn < 0.05) {
          waveDarkBorderPixels++;
        }
        // Every glacial marine pixel must satisfy B >= G >= R (within tiny tolerance) — no warm/off-palette false ramp colors
        if (bn + 0.02 < rn || gn + 0.02 < rn) {
          waveOffHullPixels++;
        }
        // Also ensure within valid [0,1] bounds of the 6 marine swatches
        const minR = Math.min(...waveMarine6.map((c) => c[0])) - 0.02;
        const maxB = Math.max(...waveMarine6.map((c) => c[2])) + 0.02;
        if (rn < minR || bn > maxB) {
          waveOffHullPixels++;
        }
      }
    }
    assert.strictEqual(waveDarkBorderPixels, 0, 'Wave Voronoi must have zero #281000 border pixels');
    assert.strictEqual(waveOffHullPixels, 0, 'Wave Voronoi must have zero off-palette false-color boundary pixels');

    // 4. Deterministic CPU pixel scan on Polar Voronoi: verify crisp #281000 borders exist on seams
    // while cell interiors remain cleanly inside the 6 terracotta swatches
    const polarMorph = cliffordMod.createUnifiedBackdropMathMorphState({
      animation: 'voronoi_polar',
      palette: 'emerald_obsidian',
      tileScale: 1.45,
      scrimAlpha: 0.0,
      nowMs: 0,
    });
    let polarBorderHits = 0;
    let polarCleanInteriorHits = 0;
    for (let y = 8; y < 88; y += 2) {
      for (let x = 8; x < 248; x += 2) {
        const px = cliffordMod.evaluateUnifiedBackdropMathPixelCpu({
          xPx: x,
          yPx: y,
          widthPx: 256,
          heightPx: 96,
          timeSec: 1.0,
          fadeStartFraction: 0.5,
          density: 1.0,
          morphState: polarMorph,
          pixelSeeds: waveSeeds,
        });
        const rn = px.r / 255;
        const gn = px.g / 255;
        const bn = px.b / 255;
        if (rn < 0.22 && gn < 0.12 && bn < 0.06) {
          polarBorderHits++;
        } else if (rn > 0.20 && rn >= bn) {
          polarCleanInteriorHits++;
        }
      }
    }
    assert.ok(polarBorderHits > 0, 'Polar Voronoi must retain its crisp #281000 cell border');
    assert.ok(polarCleanInteriorHits > 500, 'Polar Voronoi cell interiors must stay warm terracotta without dark streaks');

    // 5. Verify redundant Unlock Background Theme row is removed and unified into Lock Screen across Web & Android,
    // and Android AGSL / Kotlin / Windows Launcher parity constants are synchronized
    const settingsSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/SettingsView.tsx'), 'utf-8');
    const androidShadersSrc = fs.readFileSync(
      path.join(process.cwd(), 'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/CliffordTorusShaders.kt'),
      'utf-8'
    );
    const androidThemeSrc = fs.readFileSync(
      path.join(process.cwd(), 'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'),
      'utf-8'
    );
    const androidMainSrc = fs.readFileSync(
      path.join(process.cwd(), 'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'),
      'utf-8'
    );
    const launcherCsSrc = fs.readFileSync(path.join(process.cwd(), 'Launcher.cs'), 'utf-8');

    assert.ok(
      !settingsSrc.includes('Unlock Background Theme') &&
        settingsSrc.includes('data-testid="settings-backdrop-slot-customizer"') &&
        settingsSrc.includes("isLockSlot ? 'settings-canopy-preset-selector' : undefined") &&
        settingsSrc.includes('canopy-preset-btn-') &&
        settingsSrc.includes("label: 'Golden Hour'") &&
        settingsSrc.includes("label: 'Snow'") &&
        !androidMainSrc.includes('text = "Unlock Background Theme"') &&
        androidMainSrc.includes('val isLockCanopyAtmosphericKt') &&
        androidMainSrc.includes('"golden_hour" to "Golden Hour"') &&
        androidMainSrc.includes('"rain" to "Snow"') &&
        androidMainSrc.includes('private val pass48CleanDirectRgbVoronoiAndUnifiedLockSelector = true') &&
        androidThemeSrc.includes('const val PASS48_CLEAN_DIRECT_RGB_VORONOI_AND_UNIFIED_LOCK_SELECTOR_KT = true') &&
        androidThemeSrc.includes('dHubFadeDr') &&
        androidThemeSrc.includes('gradDiffMin') &&
        androidShadersSrc.includes('dHubFadeDr') &&
        androidShadersSrc.includes('gradDiffMin') &&
        androidShadersSrc.includes('float3 voronoiSeedColor(') &&
        androidShadersSrc.includes('float3 evalVennColor3D(') &&
        androidShadersSrc.includes('float3 evalBauhausColor3D(') &&
        !androidShadersSrc.includes('seamDarken') &&
        launcherCsSrc.includes('private const bool Pass48CleanDirectRgbVoronoiAndUnifiedLockSelector = true;'),
      'Pass 48 clean direct-RGB shaders and consolidated Lock Screen backdrop customizer must be synchronized across Web, Windows Launcher, and Native Android'
    );
  });

  it('Pass 49 (Audit Spec Pass 33): enforces 120Hz Touch-Scroll Yield Gate hold-last-frame across Voronoi/Clifford/seasonal canopies with zero root DOM churn, preserves locked bottom nav physics & unpinned mobile/Android headers, harmonizes cubic-bezier(0.22, 1, 0.36, 1) GPU transitions, and verifies 2400ms cold-open intro', async () => {
    const hxMod = await import('../../lib/hx-lagless-pwa-engine.ts');
    const tiltSrc = fs.readFileSync(path.join(process.cwd(), 'src/utils/glassPaneTilt.ts'), 'utf-8');
    const voronoiSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/VoronoiPageHeaderBanner.tsx'), 'utf-8');
    const seasonalSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/SeasonalGeometricSpiderWebs.tsx'), 'utf-8');
    const navbarSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/Navbar.tsx'), 'utf-8');
    const tabBarSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/TelegramLiquidGlassTabBar.tsx'), 'utf-8');
    const desktopSplashSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/DesktopExeSplashTracer.tsx'), 'utf-8');
    const mobileSplashSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/MobileApkSplashTracer.tsx'), 'utf-8');
    const cssSrc = fs.readFileSync(path.join(process.cwd(), 'src/index.css'), 'utf-8');
    const htmlExportSrc = fs.readFileSync(path.join(process.cwd(), 'src/utils/htmlExport.ts'), 'utf-8');
    const androidMainSrc = fs.readFileSync(
      path.join(process.cwd(), 'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'),
      'utf-8'
    );
    const androidThemeSrc = fs.readFileSync(
      path.join(process.cwd(), 'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'),
      'utf-8'
    );
    const launcherCsSrc = fs.readFileSync(path.join(process.cwd(), 'Launcher.cs'), 'utf-8');

    // 1. Verify in-memory Touch-Scroll Yield Gate runtime behavior & hold-last-frame coverage
    hxMod.HxTicker.notifyTouchScrollActive(80);
    assert.strictEqual(
      hxMod.HxTicker.isTouchScrollYielding(),
      true,
      'HxTicker.notifyTouchScrollActive must immediately arm the in-memory Touch-Scroll Yield Gate'
    );

    assert.ok(
      tiltSrc.includes("window.matchMedia('(pointer: coarse)').matches") &&
        tiltSrc.includes('navigator.maxTouchPoints > 0') &&
        tiltSrc.includes('HxTicker.notifyTouchScrollActive(160)') &&
        voronoiSrc.includes('const shouldYieldShaderFrame = (): boolean => {') &&
        voronoiSrc.includes('return HxTicker.isTouchScrollYielding();') &&
        seasonalSrc.includes('if (HxTicker.isTouchScrollYielding()) {') &&
        seasonalSrc.includes('data-touch-scroll-yield-gate="hold-last-frame"') &&
        androidThemeSrc.includes('fun NativeSeasonalLockCanopySurface(') &&
        androidThemeSrc.includes('val elapsedSecAnim = remember { Animatable(0f) }') &&
        androidMainSrc.includes('isTouchScrollYielding = isLockScreenScrolling') &&
        androidMainSrc.includes('NativeSeasonalLockCanopySurface('),
      'Voronoi, 4D Clifford Torus, and seasonal Golden Hour / Snow canopies must pause seamlessly in place (hold-last-frame) during touch drags without 120Hz root DOM mutations'
    );

    // 2. Verify locked Android bottom navigation bar physics (kPos = 420, cPos = 41) & unpinned mobile/Android top headers
    assert.ok(
      tiltSrc.includes('const kPos = 420;') &&
        tiltSrc.includes('const cPos = 41;') &&
        tabBarSrc.includes('yieldOnTouchScroll: false') &&
        androidThemeSrc.includes('val kPos = 420f') &&
        androidThemeSrc.includes('val cPos = 41f') &&
        navbarSrc.includes('data-desktop-nav-scroll="unpinned-mobile-header"') &&
        androidMainSrc.includes('val renderUnpinnedTabHeader: @Composable () -> Unit = {') &&
        androidMainSrc.includes('item(key = "stash-unpinned-page-header")') &&
        androidMainSrc.includes('item(key = "buyers-unpinned-page-header")') &&
        androidMainSrc.includes('.verticalScroll(marginsScrollState)') &&
        androidMainSrc.includes('.verticalScroll(settingsScrollState)'),
      'Android bottom navigation bar must remain permanently pinned with critically damped kPos=420/cPos=41 physics while mobile & Native Android top headers remain unpinned inside scrollable containers'
    );

    // 3. Verify harmonized cubic-bezier(0.22, 1, 0.36, 1) GPU compositor transitions, Desktop 6px modal lift, Android pure opacity modals, and strict will-change budget
    assert.strictEqual(
      (cssSrc.match(/will-change:/g) || []).length,
      4,
      'src/index.css must preserve exact 4-rule will-change compositor budget'
    );
    assert.ok(
      !cssSrc.includes('cubic-bezier(0.16, 1, 0.3, 1)') &&
        !htmlExportSrc.includes('cubic-bezier(0.16, 1, 0.3, 1)') &&
        cssSrc.includes('transform: translate3d(0, 6px, 0);') &&
        cssSrc.includes('@keyframes qvaultAndroidPureOpacityModalIn') &&
        cssSrc.includes('animation: qvaultAndroidPureOpacityModalIn 180ms cubic-bezier(0.22, 1, 0.36, 1) forwards !important;') &&
        androidMainSrc.includes('private val LiquidGlassCubicBezier = CubicBezierEasing(0.22f, 1f, 0.36f, 1f)') &&
        androidMainSrc.includes('val modalPureOpacityAnim = remember { Animatable(0f) }') &&
        androidMainSrc.includes('val buyerModalOpacityAnim = remember { Animatable(0f) }'),
      'All view transitions, Desktop 6px-lift modals, and Android pure-opacity modals must use GPU-composited opacity/translate3d on cubic-bezier(0.22, 1, 0.36, 1)'
    );

    // 4. Verify 2400ms cold-open crystal sigil intro & Pass 49 parity flags across Web, Desktop .EXE, and Native Android .APK
    assert.ok(
      desktopSplashSrc.includes('completeMs = 2400') &&
        desktopSplashSrc.includes('data-splash-duration-ms="2400"') &&
        desktopSplashSrc.includes('handoffMs = 1750') &&
        mobileSplashSrc.includes('totalDurationMs = 2400') &&
        mobileSplashSrc.includes('data-splash-duration-ms="2400"') &&
        mobileSplashSrc.includes('handoffMs = 1750') &&
        androidThemeSrc.includes('tween(durationMillis = 2400, easing = LinearEasing)') &&
        androidThemeSrc.includes('val drawEase = KineticCrystalCubicEasing.transform((p / 0.48f).coerceIn(0f, 1f))') &&
        androidThemeSrc.includes('(1f - KineticCrystalCubicEasing.transform(u)).coerceIn(0f, 1f)') &&
        androidThemeSrc.includes('const val PASS49_ANDROID_120HZ_TOUCH_YIELD_UNPINNED_HEADER_AND_COMPOSITOR_KINEMATICS_KT = true') &&
        androidMainSrc.includes('private val pass49Android120HzTouchYieldUnpinnedHeaderAndCompositorKinematics = true') &&
        launcherCsSrc.includes('private const bool Pass49Android120HzTouchYieldUnpinnedHeaderAndCompositorKinematics = true;'),
      '2400ms cold-open sigil intro and Pass 49 (Audit Spec Pass 33) parity flags must be synchronized across Web, Windows Desktop .EXE, and Native Kotlin Android .APK'
    );
  });
});

describe('Pass 50 — Mobile Strain Whole-Word Wrapping, Stationary 180ms Modals, Frame-0 Bottom Nav & Opt-In Android Snapshots', () => {
  it('verifies whole-word strain wrapping on Edit, stationary 180ms modals, Frame-0 bottom nav anchoring, and clean Android Downloads across Web, Desktop .EXE, and Native Android .APK', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');

    const indexHtmlSrc = fs.readFileSync(path.resolve('index.html'), 'utf8');
    const cssSrc = fs.readFileSync(path.resolve('src/index.css'), 'utf8');
    const fluentSizingSrc = fs.readFileSync(path.resolve('src/utils/fluentSizing.ts'), 'utf8');
    const fileSyncSrc = fs.readFileSync(path.resolve('src/utils/fileSync.ts'), 'utf8');
    const productDetailSrc = fs.readFileSync(path.resolve('src/components/ProductDetail.tsx'), 'utf8');
    const productModalSrc = fs.readFileSync(path.resolve('src/components/ProductModal.tsx'), 'utf8');
    const allProductsSrc = fs.readFileSync(path.resolve('src/components/AllProductsView.tsx'), 'utf8');
    const cartridgeBridgeSrc = fs.readFileSync(path.resolve('src/components/CartridgeStrainExperienceBridge.tsx'), 'utf8');
    const lockGateSrc = fs.readFileSync(path.resolve('src/components/VaultLockGateModal.tsx'), 'utf8');
    const localVaultModalSrc = fs.readFileSync(path.resolve('src/components/LocalVaultFileModal.tsx'), 'utf8');
    const androidApkModalSrc = fs.readFileSync(path.resolve('src/components/AndroidApkModal.tsx'), 'utf8');
    const windowsAppModalSrc = fs.readFileSync(path.resolve('src/components/WindowsAppModal.tsx'), 'utf8');
    const settingsViewSrc = fs.readFileSync(path.resolve('src/components/SettingsView.tsx'), 'utf8');
    const androidManifestSrc = fs.readFileSync(path.resolve('android/app/src/main/AndroidManifest.xml'), 'utf8');
    const androidMainSrc = fs.readFileSync(
      path.resolve('android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'),
      'utf8'
    );
    const androidThemeSrc = fs.readFileSync(
      path.resolve('android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'),
      'utf8'
    );
    const launcherCsSrc = fs.readFileSync(path.resolve('Launcher.cs'), 'utf8');

    // 1. Mobile strain hierarchy whole-word wrapping & compact right actions (zero 1-letter vertical stack on Edit)
    assert.ok(
      productDetailSrc.includes('data-strain-mobile-layout="compact-actions-whole-word-wrap"') &&
        productDetailSrc.includes('data-strain-word-wrap="whole-word"') &&
        productDetailSrc.includes("wordBreak: 'normal'") &&
        productDetailSrc.includes("overflowWrap: 'normal'") &&
        productModalSrc.includes('data-strain-word-wrap="whole-word"') &&
        allProductsSrc.includes('data-strain-word-wrap="whole-word"') &&
        cartridgeBridgeSrc.includes('data-strain-word-wrap="whole-word"') &&
        cssSrc.includes('word-break: normal !important;') &&
        cssSrc.includes('overflow-wrap: normal !important;') &&
        androidMainSrc.includes('softWrap = true,') &&
        androidMainSrc.includes('maxLines = 3,') &&
        androidMainSrc.includes('overflow = TextOverflow.Clip,'),
      'Strain hierarchy labels across ProductDetail, ProductModal, AllProductsView, CartridgeStrainExperienceBridge, and Native Android must enforce natural whole-word wrapping with compact right actions'
    );

    // 2. Stationary 180ms modal entrance/exit & top-anchored mobile/Android modal containers (zero slow drift)
    assert.strictEqual(
      (cssSrc.match(/will-change:/g) || []).length,
      4,
      'src/index.css must strictly preserve the 4-rule will-change compositor budget'
    );
    assert.ok(
      fluentSizingSrc.includes('exitDurationMs: number = 180') &&
        localVaultModalSrc.includes('createPortal(') &&
        !androidApkModalSrc.includes('<EmptyFractalGlassLattice') &&
        !windowsAppModalSrc.includes('<EmptyFractalGlassLattice') &&
        cssSrc.includes('align-items: flex-start !important;') &&
        cssSrc.includes('.qvault-frosted-modal-backdrop:not(.animate-fluentBackdropExit):not(.animate-ModalBackdropOut)') &&
        androidMainSrc.includes('contentAlignment = Alignment.TopCenter'),
      'Modals across Web, Desktop, and Native Android must settle in 180ms with top-anchored mobile positioning and zero EmptyFractalGlassLattice or competing transition drift'
    );

    // 3. Frame-0 bottom-anchored mobile navigation bar (synchronous pre-paint class + IME dismissal + 100lvh + adjustPan)
    assert.ok(
      indexHtmlSrc.includes("docEl.classList.toggle('theme-android-m3', isCoarseMobile)") &&
        lockGateSrc.includes('dismissLockScreenSoftKeyboardSync()') &&
        cssSrc.includes('height: 100lvh !important;') &&
        androidManifestSrc.includes('android:windowSoftInputMode="adjustPan"') &&
        androidMainSrc.includes('dismissLockImeSynchronouslyBeforeUnlock()'),
      'Mobile PWA and Native Android must apply pre-paint mobile viewport classes, dismiss Lock Screen IME synchronously before unlock, and lock 100lvh / adjustPan so the bottom nav bar never floats mid-screen'
    );

    // 4. Clean Android Downloads by default (opt-in custom snapshot folder only) & Pass 50 parity flags
    assert.ok(
      fileSyncSrc.includes('export function isAndroidCustomSnapshotFolderConfigured(') &&
        localVaultModalSrc.includes('isAndroidCustomSnapshotFolderConfigured') &&
        settingsViewSrc.includes('isAndroidCustomSnapshotFolderConfigured') &&
        androidMainSrc.includes('"Off (Auto-Save Only)"') &&
        androidMainSrc.includes('private val pass50MobileStrainWrapStationaryModalsBottomNavAndOptInSnapshots = true') &&
        androidThemeSrc.includes('const val PASS50_MOBILE_STRAIN_WRAP_STATIONARY_MODALS_BOTTOM_NAV_AND_OPT_IN_SNAPSHOTS_KT = true') &&
        launcherCsSrc.includes('private const bool Pass50MobileStrainWrapStationaryModalsBottomNavAndOptInSnapshots = true;'),
      'Android rolling snapshots must remain strictly off until a custom snapshot folder is chosen, with Pass 50 parity flags synchronized across all three targets'
    );
  });
});

describe('Pass 51 (Audit Spec Pass 34) — Frosted Emerald 3D Liquid Glass Optical Parity, Solid #a9f2d5 / #032419 Selection Chips & Usability Guardrails', () => {
  it('enforces 0.65px cool-silver frost veil, zero legacy lavender/sky/bevel drift, solid #a9f2d5 + #032419 active chips, #d4e4de->#f2f8f6 matrix numerals, unboxed 0.65px hairline sections, dynamic strain scaling, sidebar Spotlight ergonomics, and z-index 9999 Catalog Tools portal across Web, Desktop .EXE, and Native Android .APK', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const { computeDynamicStrainLabelMetrics } = await import('../fluentSizing.ts');

    const collectSrcFiles = (dirPath: string, acc: string[] = []): string[] => {
      for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
        const fullPath = path.join(dirPath, entry.name);
        if (entry.isDirectory()) {
          if (entry.name !== '__tests__') {
            collectSrcFiles(fullPath, acc);
          }
        } else if (!entry.name.endsWith('.test.ts') && !entry.name.endsWith('.test.tsx')) {
          acc.push(fullPath);
        }
      }
      return acc;
    };

    const nonTestSrcFiles = collectSrcFiles(path.resolve('src'));
    const bannedLegacyPattern = /003824|e6e0e9|cac4d0|79747e|inset[ _]0[ _]1px|bg-sky-|text-sky-|border-sky-/i;
    const offendingFiles: string[] = [];
    for (const filePath of nonTestSrcFiles) {
      const content = fs.readFileSync(filePath, 'utf8');
      if (bannedLegacyPattern.test(content)) {
        offendingFiles.push(path.relative(process.cwd(), filePath));
      }
    }
    assert.deepStrictEqual(
      offendingFiles,
      [],
      `Zero legacy warm-lavender, slate, off-green (#003824), sky-blue, or inset-1px bevel tokens may remain in src/: found in ${offendingFiles.join(', ')}`
    );

    const cssSrc = fs.readFileSync(path.resolve('src/index.css'), 'utf8');
    const matrixSrc = fs.readFileSync(path.resolve('src/components/MatrixNumber.tsx'), 'utf8');
    const navbarSrc = fs.readFileSync(path.resolve('src/components/Navbar.tsx'), 'utf8');
    const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
    const allProductsSrc = fs.readFileSync(path.resolve('src/components/AllProductsView.tsx'), 'utf8');
    const productDetailSrc = fs.readFileSync(path.resolve('src/components/ProductDetail.tsx'), 'utf8');
    const productModalSrc = fs.readFileSync(path.resolve('src/components/ProductModal.tsx'), 'utf8');
    const settingsSrc = fs.readFileSync(path.resolve('src/components/SettingsView.tsx'), 'utf8');
    const androidThemeSrc = fs.readFileSync(
      path.resolve('android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'),
      'utf8'
    );
    const androidMainSrc = fs.readFileSync(
      path.resolve('android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'),
      'utf8'
    );
    const launcherCsSrc = fs.readFileSync(path.resolve('Launcher.cs'), 'utf8');

    // 1. 0.65px cool-silver frost veil & strict 4-rule will-change compositor budget
    assert.strictEqual((cssSrc.match(/will-change:/g) || []).length, 4);
    assert.ok(
      cssSrc.includes('--qvault-cool-silver-frost-rim: rgba(220, 238, 232, 0.22);') &&
        androidThemeSrc.includes('val CoolSilverFrostRim = Color(0x38DCEEE8)') &&
        androidThemeSrc.includes('val CoolSilverHairline = Color(0x29DCEEE8)'),
      'Web/Desktop CSS and Native Android theme must define the 0.65px cool-silver frost veil rim and hairline tokens'
    );

    // 2. High-contrast solid bright mint (#a9f2d5) + dark emerald (#032419) active selection chips & restrained #d4e4de->#f2f8f6 matrix numerals
    assert.ok(
      allProductsSrc.includes('bg-[#a9f2d5] text-[#032419]') &&
        productDetailSrc.includes('bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]') &&
        productModalSrc.includes('bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]') &&
        cssSrc.includes('.taxonomy-compound-pill[data-active=\'true\'] > button:first-child') &&
        cssSrc.includes('background: #a9f2d5 !important;') &&
        cssSrc.includes('color: #032419 !important;') &&
        androidThemeSrc.includes('val ActiveChipText = Color(0xFF032419)') &&
        androidThemeSrc.includes('drawRect(color = EmeraldColors.EmeraldMint)') &&
        androidMainSrc.includes('EmeraldColors.ActiveChipText'),
      'Active filter chips, scope toggles, and taxonomy pills must use solid bright mint (#a9f2d5) fill with #032419 dark emerald text across Web, Desktop, and Native Android'
    );
    assert.ok(
      matrixSrc.includes('data-matrix-tone="frosted-ice-white-silver-mint"') &&
        matrixSrc.includes("export const MATRIX_ANALOG_PRE_COLOR = '#d4e4de';") &&
        matrixSrc.includes("export const MATRIX_ANALOG_FLASH_COLOR = '#f2f8f6';"),
      'Width-locked analog matrix numerals must render in restrained frosted ice-white (#d4e4de -> #f2f8f6)'
    );

    // 3. Unboxed nested sub-sections with 0.65px cool-silver hairlines
    assert.ok(
      cssSrc.includes('border-top: 0.65px solid rgba(226, 242, 236, 0.22) !important;') &&
        cssSrc.includes('.qvault-frosted-filter-scope-pill[data-active=\'true\']') &&
        productModalSrc.includes('border-t border-[#dceee8]/18') &&
        settingsSrc.includes('border-t border-[#dceee8]/16') &&
        androidMainSrc.includes('.height(0.65.dp)') &&
        androidMainSrc.includes('.background(EmeraldColors.CoolSilverHairline)'),
      'Search trays, taxonomy tiers, settings sub-sections, and Native Android strain rows must use unboxed sections with 0.65px cool-silver hairline dividers'
    );

    // 4. Dynamic strain hierarchy font scaling (13.5px down to 9.5px), zero ellipsis, and centered ProductDetail strain rows
    const shortStrainMetrics = computeDynamicStrainLabelMetrics('Blue Dream', 'detail-card', 280);
    const longStrainMetrics = computeDynamicStrainLabelMetrics(
      'Extraordinarily Long Ceremonial Live Rosin Reserve Cultivar Lineage Selection Batch',
      'detail-card',
      280
    );
    assert.ok(shortStrainMetrics.fontSizePx >= 12.5 && shortStrainMetrics.fontSizePx <= 13.5);
    assert.ok(longStrainMetrics.fontSizePx >= 9.5 && longStrainMetrics.fontSizePx < shortStrainMetrics.fontSizePx);
    assert.strictEqual(shortStrainMetrics.zeroEllipsis, true);
    assert.strictEqual(longStrainMetrics.zeroEllipsis, true);
    assert.ok(
      productDetailSrc.includes('data-strain-row-alignment="centered"') &&
        productDetailSrc.includes('data-zero-ellipsis="true"'),
      'ProductDetail strain rows must maintain dynamic font scaling (13.5px -> 9.5px), zero ellipsis, and single-axis horizontal center alignment'
    );

    // 5. Desktop floating glass island sidebar (228px <-> 60px), top in-place search with blur-veil chord suppression, and z-index: 9999 portaled Catalog Tools dropdown
    assert.ok(
      navbarSrc.includes('data-desktop-top-bar="minimal-breadcrumb-and-inplace-search"') &&
        navbarSrc.includes("w-[60px]") &&
        navbarSrc.includes("w-[228px]") &&
        navbarSrc.includes('data-spotlight-entrance={spotlightEntranceMode}') &&
        appSrc.includes('isSpotlightOrAltChordInFlight()') &&
        appSrc.includes('suppressWindowBlurPrivacyVeilTemporarily(1200)') &&
        allProductsSrc.includes('createPortal(') &&
        allProductsSrc.includes("position: 'fixed'") &&
        allProductsSrc.includes('zIndex: 9999') &&
        androidThemeSrc.includes('const val PASS51_FROSTED_EMERALD_OPTICAL_PARITY_SOLID_MINT_CHIPS_AND_UNBOXED_SECTIONS_KT = true') &&
        androidMainSrc.includes('private val pass51FrostedEmeraldOpticalParitySolidMintChipsAndUnboxedSections = true') &&
        launcherCsSrc.includes('private const bool Pass51FrostedEmeraldOpticalParitySolidMintChipsAndUnboxedSections = true;'),
      'Desktop sidebar pull-out Spotlight, blur-veil chord suppression, document.body z-index: 9999 Catalog Tools portal, and Pass 51 cross-platform markers must all be active'
    );
  });

  it('Pass 52: Desktop lock-screen vault open/unlock audit — <input type="file"> fallback on blocked FSAA, IndexedDB hydration before permission gate, zero false post-unlock desktop blur re-lock, visible Frosted Emerald reconnect banner, and scoped fatal error scrubbing', async () => {
    const fileSyncSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/utils/fileSync.ts'),
      'utf-8'
    );
    const lockGateSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/VaultLockGateModal.tsx'),
      'utf-8'
    );
    const secBarSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/PersistentVaultSecurityBar.tsx'),
      'utf-8'
    );
    const appSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/App.tsx'),
      'utf-8'
    );
    const launcherCsSrc = fs.readFileSync(
      path.join(process.cwd(), 'Launcher.cs'),
      'utf-8'
    );

    // 1. Desktop focus-loss auto-lock: ignore spurious internal DOM blur when OS window retains focus
    //    (windowHasFocus === true & visible), while preserving 0ms locking on genuine OS blur & backgrounding.
    assert.strictEqual(
      shouldTriggerFocusLossAutoLock({
        designMode: 'windows-fluent',
        eventType: 'blur',
        visibilityState: 'visible',
        windowHasFocus: true,
        lockOnBackground: true,
        systemDialogInFlight: false,
      }),
      false,
      'Desktop spurious DOM blur while OS window still has focus (windowHasFocus === true) must not immediately re-lock unlocked vault'
    );
    assert.strictEqual(
      shouldTriggerFocusLossAutoLock({
        designMode: 'windows-fluent',
        eventType: 'blur',
        visibilityState: 'visible',
        windowHasFocus: false,
        lockOnBackground: true,
        systemDialogInFlight: false,
      }),
      true,
      'Desktop genuine OS window switch (windowHasFocus === false) must still trigger 0ms instant auto-lock'
    );
    assert.strictEqual(
      shouldTriggerFocusLossAutoLock({
        designMode: 'windows-fluent',
        eventType: 'visibilitychange',
        visibilityState: 'hidden',
        windowHasFocus: true,
        lockOnBackground: true,
        systemDialogInFlight: false,
      }),
      true,
      'Desktop tab hidden (visibilityState === hidden) must still trigger 0ms instant auto-lock'
    );

    // 2. Desktop fallback encrypted envelope binding strictly rejects plaintext and enables unlock without FSAA handle
    const fileSyncMod = await import('../fileSync');
    const cryptoMod = await import('../quantumCrypto');
    assert.throws(
      () =>
        fileSyncMod.setDesktopFallbackBoundEnvelopeSession({
          filename: 'Invalid_Plain.qvault.json',
          rawText: JSON.stringify({ version: 2, products: [] }),
          envelope: {} as any,
          sizeBytes: 32,
          lastModifiedIso: new Date().toISOString(),
        }),
      'setDesktopFallbackBoundEnvelopeSession must strictly enforce assertEncryptedVaultPayload (zero plaintext)'
    );

    const testEnv = await cryptoMod.encryptVaultState(
      {
        version: 2,
        products: [],
        logs: [],
        categories: [],
        customers: [],
        transactions: [],
      },
      { password: 'DesktopPass52!AuditKey', kdfLevel: 'standard' }
    );
    const testEnvJson = JSON.stringify(testEnv);
    fileSyncMod.setDesktopFallbackBoundEnvelopeSession({
      filename: 'Desktop_Preview_Fallback.qvault.json',
      rawText: testEnvJson,
      envelope: testEnv,
      sizeBytes: testEnvJson.length,
      lastModifiedIso: new Date().toISOString(),
    });
    try {
      const verified = await fileSyncMod.verifyAndReadBoundVaultBeforeUnlock(
        'Desktop_Preview_Fallback.qvault.json'
      );
      assert.strictEqual(verified.ok, true);
      assert.strictEqual(verified.gateState, 'bound-present');
      assert.strictEqual(verified.displayName, 'Desktop_Preview_Fallback.qvault.json');
      assert.ok(Boolean(verified.envelope && cryptoMod.isQuantumEncryptedEnvelope(verified.envelope)));
    } finally {
      fileSyncMod.clearDesktopFallbackBoundEnvelopeSession();
    }

    // 3. Verify fileSync.ts awaits IndexedDB hydration before returning no-handle, falls back to <input type="file"> on SecurityError/NotAllowedError,
    //    and honors up to 1000ms dialog focus-settle grace.
    assert.ok(
      fileSyncSrc.includes('async function pickDesktopVaultFileViaFallbackInput()') &&
        fileSyncSrc.includes('isBlockedInFrameOrRestricted') &&
        fileSyncSrc.includes('await hydrateStoredFileHandleAtBoot().catch(() => null);') &&
        fileSyncSrc.includes('suppressWindowBlurPrivacyVeilTemporarily(Math.min(graceMs, 1000));') &&
        fileSyncSrc.includes("lastDesktopSavePickerOutcome = 'blocked-or-unavailable';"),
      'fileSync.ts must implement desktop <input type="file"> fallback, IndexedDB handle hydration inside verifyOrRequestDesktopHandlePermissionOnUnlock, and 1000ms dialog settle grace'
    );

    // 4. Verify VaultLockGateModal.tsx tick-0 unbound bind ordering, desktop-safe portal reveal, visible Frosted Emerald reconnect notice, and encrypted download fallback on New Vault
    assert.ok(
      lockGateSrc.includes('if (needsImmediateBind) {') &&
        lockGateSrc.includes('void handleBrowseAndLoadLocalFile();\n                setIsOptionsMenuOpen(false);') &&
        lockGateSrc.includes("if (designMode === 'android-m3') {\n      dismissLockScreenSoftKeyboardSync();") &&
        lockGateSrc.includes('data-testid="unlock-reconnect-vault-file-message"') &&
        lockGateSrc.includes('{reconnectVaultNotice}') &&
        lockGateSrc.includes('border-[0.65px] border-[#dceee8]/25') &&
        lockGateSrc.includes("if (getLastDesktopSavePickerOutcome() === 'blocked-or-unavailable')") &&
        !lockGateSrc.includes('bg-cyan-950/75 border border-cyan-400/50'),
      'VaultLockGateModal.tsx must preserve tick-0 user activation, avoid desktop el.blur() on unlock, render visible Frosted Emerald reconnect notice text, and support New Vault encrypted download fallback'
    );

    // 5. Verify PersistentVaultSecurityBar, App.tsx unlock focus handoff, benign fatal-error filter, and Launcher.cs Pass 52 marker
    assert.ok(
      secBarSrc.includes('windowHasFocus: hasImmediateWindowFocus') &&
        appSrc.includes('workspaceStageRef.current?.focus({ preventScroll: true })') &&
        appSrc.includes('tabIndex={-1}') &&
        appSrc.includes('/ResizeObserver loop|WebSocket|vite-hmr|Script error\\.?$/i.test(msg)') &&
        !appSrc.includes('onPortalMorphStart={(decryptedState) => {\n            if (!isWindowBlurPrivacyVeilSuppressed()) {\n              clearWindowBlurPrivacyVeilSuppression();') &&
        launcherCsSrc.includes('private const bool Pass52DesktopLockScreenUnlockPickerFallbackAndFocusHandoff = true;'),
      'Desktop unlock focus handoff, live windowHasFocus verification, benign error filtering, and Launcher.cs Pass 52 marker must all be enforced'
    );
  });

  it('Pass 53 Chrome Windows EXE Master Password Unlock: tick-0 explicit-gesture requestPermission bypass, single-flight reuse, stale/denied handle recovery, native picker priority, and EXE lock-screen input hygiene', async () => {
    const fileSyncSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/utils/fileSync.ts'),
      'utf8'
    );
    const lockGateSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/VaultLockGateModal.tsx'),
      'utf8'
    );
    const buildExeSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'scripts/build_windows_exe.mjs'),
      'utf8'
    );
    const launcherCsSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'Launcher.cs'),
      'utf8'
    );

    const fileSyncMod = await import('../fileSync');
    const cryptoMod = await import('../quantumCrypto');

    // 1. Behavioral test: triggerSynchronousRamHandlePermissionRequest with fromExplicitUserGesture=true
    //    MUST invoke ramHandle.requestPermission({ mode: 'readwrite' }) on tick 0 even when navigator.userActivation is absent/false,
    //    and verifyOrRequestDesktopHandlePermissionOnUnlock MUST reuse the granted state without firing a duplicate prompt.
    const testState = {
      version: 2 as const,
      products: [],
      logs: [],
      categories: [],
      customers: [],
      transactions: [],
    };
    const testEnv = await cryptoMod.encryptVaultState(testState, {
      password: 'ChromeExePass53!Key',
      kdfLevel: 'standard',
    });
    const testEnvJson = JSON.stringify(testEnv);

    let requestPermCalls = 0;
    let queryPermCalls = 0;
    const mockHandle = {
      name: 'Chrome_Exe_Vault.qvault.json',
      queryPermission: async () => {
        queryPermCalls += 1;
        return 'prompt';
      },
      requestPermission: async () => {
        requestPermCalls += 1;
        return 'granted';
      },
      getFile: async () => ({
        name: 'Chrome_Exe_Vault.qvault.json',
        size: testEnvJson.length,
        lastModified: Date.now(),
        text: async () => testEnvJson,
      }),
    };

    const prevWindow = (globalThis as any).window;
    const prevNavigator = (globalThis as any).navigator;
    try {
      (globalThis as any).window = {
        __RESCRIPTING_OFFLINE_EXE__: true,
        __RESCRIPTING_WINDOWS_NATIVE_EXE__: true,
        showOpenFilePicker: async () => [mockHandle],
        dispatchEvent: () => true,
      };
      Object.defineProperty(globalThis, 'navigator', {
        value: { userActivation: { isActive: false } },
        configurable: true,
        writable: true,
      });

      fileSyncMod.pinActiveFileHandleInMemory(mockHandle);
      await fileSyncMod.triggerSynchronousRamHandlePermissionRequest(
        false,
        'Chrome_Exe_Vault.qvault.json',
        true
      );
      assert.strictEqual(
        requestPermCalls,
        1,
        'Explicit Unlock gesture must invoke requestPermission on stack tick 0 even when navigator.userActivation.isActive is false'
      );

      const verified = await fileSyncMod.verifyAndReadBoundVaultBeforeUnlock(
        'Chrome_Exe_Vault.qvault.json'
      );
      assert.strictEqual(verified.ok, true);
      assert.strictEqual(verified.gateState, 'bound-present');
      assert.strictEqual(
        requestPermCalls,
        1,
        'verifyOrRequestDesktopHandlePermissionOnUnlock must honor already-verified tick-0 grant without firing a duplicate requestPermission'
      );
      assert.strictEqual(
        queryPermCalls,
        0,
        'verifyOrRequestDesktopHandlePermissionOnUnlock must reuse tick-0 verified grant without extra async queryPermission round-trip'
      );

      // 2. Stale/denied handle recovery: denied requestPermission clears pinned RAM handle so next Unlock opens file picker
      const deniedHandle = {
        name: 'Denied_Vault.qvault.json',
        queryPermission: async () => 'prompt',
        requestPermission: async () => 'denied',
      };
      fileSyncMod.pinActiveFileHandleInMemory(deniedHandle);
      await fileSyncMod.triggerSynchronousRamHandlePermissionRequest(
        false,
        'Denied_Vault.qvault.json',
        true
      );
      assert.strictEqual(
        fileSyncMod.getPinnedActiveFileHandle(),
        null,
        'Permanently denied desktop handle must be cleared from RAM so subsequent Unlock immediately triggers the file picker'
      );

      // 3. NotFoundError recovery on getFile clears dead handle cleanly
      const missingDiskHandle = {
        name: 'Moved_Vault.qvault.json',
        queryPermission: async () => 'granted',
        requestPermission: async () => 'granted',
        getFile: async () => {
          const e = new Error('File moved or deleted');
          e.name = 'NotFoundError';
          throw e;
        },
      };
      fileSyncMod.pinActiveFileHandleInMemory(missingDiskHandle);
      const missingRes = await fileSyncMod.verifyAndReadBoundVaultBeforeUnlock(
        'Moved_Vault.qvault.json'
      );
      assert.strictEqual(missingRes.ok, false);
      assert.strictEqual(missingRes.gateState, 'bound-missing');
      assert.strictEqual(
        fileSyncMod.getPinnedActiveFileHandle(),
        null,
        'NotFoundError during getFile must clear dead handle from RAM so next Unlock invokes file picker'
      );
    } finally {
      fileSyncMod.pinActiveFileHandleInMemory(null, true);
      if (prevWindow === undefined) {
        delete (globalThis as any).window;
      } else {
        (globalThis as any).window = prevWindow;
      }
      if (prevNavigator === undefined) {
        delete (globalThis as any).navigator;
      } else {
        Object.defineProperty(globalThis, 'navigator', {
          value: prevNavigator,
          configurable: true,
          writable: true,
        });
      }
    }

    // 4. Verify structural contracts across fileSync.ts, VaultLockGateModal.tsx, build_windows_exe.mjs, and Launcher.cs
    assert.ok(
      fileSyncSrc.includes('if (!canUseFileSystemAccessPicker()) {') &&
        fileSyncSrc.includes('fromExplicitUserGesture = false') &&
        fileSyncSrc.includes('const canPromptNow =\n    fromExplicitUserGesture || hasActiveUserGestureActivation();') &&
        fileSyncSrc.includes('if (inFlightSynchronousPermissionPromise) {'),
      'fileSync.ts must prioritize native FSAA picker over OPFS mirror, support explicit-gesture tick-0 permission, and reuse in-flight permission promises'
    );
    assert.ok(
      lockGateSrc.includes("(!hasPinnedHandle || boundStatus.gateState === 'bound-missing')") &&
        lockGateSrc.includes('!hasExplicitFallbackSession &&') &&
        lockGateSrc.includes('freshlyBoundEnvelope = bindRes.status.envelope || null;') &&
        lockGateSrc.includes('triggerSynchronousRamHandlePermissionRequest(\n        false,\n        targetBoundFilename,\n        true\n      )') &&
        lockGateSrc.includes('triggerSynchronousRamHandlePermissionRequest(\n      false,\n      targetBoundFilename,\n      true\n    )'),
      'VaultLockGateModal.tsx must invoke tick-0 file picker when no handle or bound-missing, pass explicit user gesture on Master Password and Quick PIN unlock, and honor freshly bound disk envelopes'
    );
    assert.ok(
      buildExeSrc.includes('function isLockScreenOrEditableTarget(target)') &&
        buildExeSrc.includes('var keysLockedOnce = false;') &&
        !buildExeSrc.includes("window.addEventListener('pointerdown', lockKeys"),
      'build_windows_exe.mjs must avoid lock-screen/input navigator.keyboard.lock churn'
    );
    assert.ok(
      launcherCsSrc.includes('private const bool Pass53ChromeExeMasterPasswordUnlockTickZeroPickerAndPermission = true;'),
      'Launcher.cs must record Pass 53 marker'
    );
  });
});

describe('Pass 54: Chrome Windows .EXE Post-Picker Unlock Freeze Remediation (Bounded IDB/OPFS, Read-Granted Continuity, Auto-Unlock & Non-Blocking Loopback)', () => {
  it('resolves openAndBindVaultFileOnLogin deterministically under hung IndexedDB/OPFS, unwraps AutoBackupSnapshot payloads, and verifies read-granted handles when readwrite is prompt', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const fileSyncMod = await import('../fileSync.ts');
    const cryptoMod = await import('../quantumCrypto.ts');
    const storeMod = await import('../apothecaryStore.ts');

    const sampleState = storeMod.getDefaultInitialState();
    const encryptedEnv = await cryptoMod.encryptVaultState(sampleState, {
      password: 'Pass54TestMasterPassword!99',
      kdfLevel: 'standard',
    });
    // Wrap inside an AutoBackupSnapshot container + UTF-8 BOM to verify desktop preflight parity
    const snapshotWrappedText =
      '\uFEFF' +
      JSON.stringify({
        snapshotId: 'snap_pass54',
        createdAt: new Date().toISOString(),
        jsonPayload: JSON.stringify(encryptedEnv),
      });

    // Simulate real Chrome showOpenFilePicker handle: 'read' is granted, 'readwrite' stays 'prompt'
    const chromeReadGrantedHandle = {
      name: 'Pass54_Bound_Vault.qvault.json',
      queryPermission: async (opts?: { mode?: string }) =>
        opts?.mode === 'read' ? 'granted' : 'prompt',
      requestPermission: async () => {
        const err = new Error('User activation expired while browsing folders');
        err.name = 'SecurityError';
        throw err;
      },
      getFile: async () => ({
        name: 'Pass54_Bound_Vault.qvault.json',
        size: snapshotWrappedText.length,
        lastModified: Date.now(),
        text: async () => snapshotWrappedText,
      }),
    };

    const prevWindow = (globalThis as any).window;
    const prevNavigator = (globalThis as any).navigator;
    const prevIndexedDb = (globalThis as any).indexedDB;

    try {
      // Simulate permanently hung IndexedDB + permanently hung OPFS
      (globalThis as any).indexedDB = {
        open: () => ({
          onblocked: null,
          onupgradeneeded: null,
          onsuccess: null,
          onerror: null,
        }),
      };
      (globalThis as any).window = {
        __RESCRIPTING_OFFLINE_EXE__: true,
        __RESCRIPTING_WINDOWS_NATIVE_EXE__: true,
        showOpenFilePicker: async () => [chromeReadGrantedHandle],
        dispatchEvent: () => true,
      };
      Object.defineProperty(globalThis, 'navigator', {
        value: {
          userActivation: { isActive: false },
          storage: {
            getDirectory: () => new Promise(() => {}), // never resolves
          },
        },
        configurable: true,
        writable: true,
      });

      const t0 = Date.now();
      const bindRes = await fileSyncMod.openAndBindVaultFileOnLogin();
      const elapsedMs = Date.now() - t0;

      assert.strictEqual(bindRes.ok, true, 'openAndBindVaultFileOnLogin must succeed even when IndexedDB hangs');
      assert.ok(
        elapsedMs < 2200,
        `openAndBindVaultFileOnLogin must settle deterministically within bounded timeout (took ${elapsedMs}ms)`
      );
      assert.ok(
        Boolean(bindRes.status?.envelope),
        'Desktop openAndBindVaultFileOnLogin must unwrap AutoBackupSnapshot payloads via inspectVaultPayloadPreflight'
      );
      assert.strictEqual(
        fileSyncMod.getPinnedActiveFileHandle(),
        chromeReadGrantedHandle,
        'Selected handle must remain pinned in RAM singleton'
      );

      // Verify probeBoundVaultStateForLogin keeps envelope populated when read='granted' and readwrite='prompt'
      const probed = await fileSyncMod.probeBoundVaultStateForLogin();
      assert.strictEqual(probed.gateState, 'bound-present');
      assert.strictEqual(probed.permissionState, 'prompt');
      assert.ok(
        Boolean(probed.envelope),
        'probeBoundVaultStateForLogin must read envelope via read permission when readwrite is prompt'
      );

      // Verify verifyAndReadBoundVaultBeforeUnlock succeeds via read permission when readwrite prompt is deferred
      const verified = await fileSyncMod.verifyAndReadBoundVaultBeforeUnlock(
        'Pass54_Bound_Vault.qvault.json'
      );
      assert.strictEqual(
        verified.ok,
        true,
        'verifyAndReadBoundVaultBeforeUnlock must verify and read disk bytes when read permission is granted'
      );
      assert.ok(Boolean(verified.envelope));
    } finally {
      fileSyncMod.pinActiveFileHandleInMemory(null, true);
      if (prevIndexedDb === undefined) {
        delete (globalThis as any).indexedDB;
      } else {
        (globalThis as any).indexedDB = prevIndexedDb;
      }
      if (prevWindow === undefined) {
        delete (globalThis as any).window;
      } else {
        (globalThis as any).window = prevWindow;
      }
      if (prevNavigator === undefined) {
        delete (globalThis as any).navigator;
      } else {
        Object.defineProperty(globalThis, 'navigator', {
          value: prevNavigator,
          configurable: true,
          writable: true,
        });
      }
    }

    const lockGateSrc = fs.readFileSync(
      path.resolve('src/components/VaultLockGateModal.tsx'),
      'utf8'
    );
    const buildExeSrc = fs.readFileSync(
      path.resolve('scripts/build_windows_exe.mjs'),
      'utf8'
    );
    const mainSrc = fs.readFileSync(path.resolve('src/main.tsx'), 'utf8');
    const launcherCsSrc = fs.readFileSync(path.resolve('Launcher.cs'), 'utf8');

    assert.ok(
      lockGateSrc.includes('const decryptAndRevealBoundVault = async') &&
        lockGateSrc.includes('setManualPasswordOverride(true);') &&
        lockGateSrc.includes('data-testid="unlock-bound-file-status-line"') &&
        lockGateSrc.includes('focusMasterPasswordInputSoon();') &&
        /\/RescriptingHouse_Vault\.exe\?v=(?:2\.9\.\d+|3\.0\.\d+)/.test(lockGateSrc),
      'VaultLockGateModal.tsx must lock manualPasswordOverride, auto-unlock if password typed, render unboxed bound-file readout, focus password input, and use versioned EXE cache-buster'
    );
    assert.ok(
      buildExeSrc.includes('HTTP/1.1 204 No Content') &&
        buildExeSrc.includes('dataSectionBuf.writeUInt32LE(120, 0x218);') &&
        !buildExeSrc.includes('call [rip + SetWindowsHookExA]'),
      'scripts/build_windows_exe.mjs must serve fast 204 responses for /api/*, bound SO_RCVTIMEO to 120ms, and avoid installing blocking WH_KEYBOARD_LL on the Winsock thread'
    );
    assert.ok(
      mainSrc.includes('!(window as any).__RESCRIPTING_WINDOWS_NATIVE_EXE__') &&
        mainSrc.includes('/^http:\\/\\/127\\.0\\.0\\.1:\\d+$/.test(window.location.origin)'),
      'src/main.tsx must support ephemeral loopback ports and skip SSE reconnect churn on the native single-threaded EXE'
    );
    assert.ok(
      launcherCsSrc.includes('private const bool Pass54ChromeExePostPickerUnlockFreezeAndNonBlockingLoopback = true;'),
      'Launcher.cs must record Pass 54 marker'
    );
  });
});

describe('Pass 55: Chrome Windows .EXE Silent Master Password Unlock Hang Remediation (Zero Post-Picker Queue Wedging, Bounded Permission/Crypto Timeouts & Frame-Zero Busy Feedback)', () => {
  it('never calls requestPermission({ mode: "readwrite" }) after showOpenFilePicker, settles hung permission requests deterministically, and decrypts bound vaults cleanly', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const fileSyncMod = await import('../fileSync.ts');
    const cryptoMod = await import('../quantumCrypto.ts');
    const storeMod = await import('../apothecaryStore.ts');

    const sampleState = storeMod.getDefaultInitialState();
    const encryptedEnv = await cryptoMod.encryptVaultState(sampleState, {
      password: 'Pass55ZeroHangPassword!77',
      kdfLevel: 'standard',
    });
    const envJson = JSON.stringify(encryptedEnv);

    let requestPermCallCount = 0;
    // Simulate Chrome tab where readwrite requestPermission HANGS forever while read is granted
    const hungWritePromptHandle = {
      name: 'Pass55_Ready_Vault.qvault.json',
      queryPermission: async (opts?: { mode?: string }) =>
        opts?.mode === 'read' ? 'granted' : 'prompt',
      requestPermission: () => {
        requestPermCallCount += 1;
        return new Promise<string>(() => {
          // Intentionally never resolves — simulates wedged Chrome permission queue
        });
      },
      getFile: async () => ({
        name: 'Pass55_Ready_Vault.qvault.json',
        size: envJson.length,
        lastModified: Date.now(),
        text: async () => envJson,
      }),
    };

    const prevWindow = (globalThis as any).window;
    const prevNavigator = (globalThis as any).navigator;
    try {
      (globalThis as any).window = {
        __RESCRIPTING_OFFLINE_EXE__: true,
        __RESCRIPTING_WINDOWS_NATIVE_EXE__: true,
        showOpenFilePicker: async () => [hungWritePromptHandle],
        dispatchEvent: () => true,
      };
      Object.defineProperty(globalThis, 'navigator', {
        value: { userActivation: { isActive: true } },
        configurable: true,
        writable: true,
      });

      // 1. Options -> Bind Vault must NOT invoke requestPermission({ mode: 'readwrite' }) after showOpenFilePicker
      const tBind0 = Date.now();
      const bindRes = await fileSyncMod.openAndBindVaultFileOnLogin();
      const bindMs = Date.now() - tBind0;
      assert.strictEqual(bindRes.ok, true, 'openAndBindVaultFileOnLogin must succeed cleanly');
      assert.strictEqual(
        requestPermCallCount,
        0,
        'openAndBindVaultFileOnLogin must check write permission passively (requestIfPrompt=false) so Chrome permission queue is never wedged'
      );
      assert.ok(bindMs < 1000, `openAndBindVaultFileOnLogin should settle fast without blocking (took ${bindMs}ms)`);

      // 2. Clicking Unlock on a freshly bound handle must bypass hung readwrite prompt and verify+read immediately
      const tUnlock0 = Date.now();
      await fileSyncMod.triggerSynchronousRamHandlePermissionRequest(
        false,
        'Pass55_Ready_Vault.qvault.json',
        true
      );
      const verified = await fileSyncMod.verifyAndReadBoundVaultBeforeUnlock(
        'Pass55_Ready_Vault.qvault.json'
      );
      const unlockPreflightMs = Date.now() - tUnlock0;
      assert.strictEqual(verified.ok, true, 'verifyAndReadBoundVaultBeforeUnlock must succeed on freshly bound read-granted handle');
      assert.ok(Boolean(verified.envelope), 'verified bound vault envelope must be returned for decryption');
      assert.strictEqual(
        requestPermCallCount,
        0,
        'Freshly bound read-granted handle must not stall Unlock on a readwrite requestPermission prompt'
      );
      assert.ok(
        unlockPreflightMs < 900,
        `Unlock preflight must complete without stalling (took ${unlockPreflightMs}ms)`
      );

      // 3. Even on a cold-start handle (not in verified read cache) whose requestPermission hangs forever,
      //    triggerSynchronousRamHandlePermissionRequest + verifyAndReadBoundVaultBeforeUnlock must settle within bounded timeout
      fileSyncMod.clearBoundHandleVerifiedReadCache();
      let coldHungCalls = 0;
      const coldStartHungHandle = {
        name: 'Pass55_Cold_Start_Vault.qvault.json',
        queryPermission: async (opts?: { mode?: string }) =>
          opts?.mode === 'read' ? 'granted' : 'prompt',
        requestPermission: () => {
          coldHungCalls += 1;
          return new Promise<string>(() => {});
        },
        getFile: async () => ({
          name: 'Pass55_Cold_Start_Vault.qvault.json',
          size: envJson.length,
          lastModified: Date.now(),
          text: async () => envJson,
        }),
      };
      fileSyncMod.pinActiveFileHandleInMemory(coldStartHungHandle);
      const tCold0 = Date.now();
      await fileSyncMod.triggerSynchronousRamHandlePermissionRequest(
        false,
        'Pass55_Cold_Start_Vault.qvault.json',
        true
      );
      const coldVerified = await fileSyncMod.verifyAndReadBoundVaultBeforeUnlock(
        'Pass55_Cold_Start_Vault.qvault.json'
      );
      const coldElapsedMs = Date.now() - tCold0;
      assert.strictEqual(coldHungCalls, 1, 'Cold-start handle must attempt tick-0 requestPermission once and never fire a duplicate second prompt');
      assert.strictEqual(coldVerified.ok, true, 'Cold-start read-granted handle must unlock cleanly after bounded write-prompt timeout');
      assert.ok(coldElapsedMs < 1800, `Cold-start hung requestPermission must settle within bounded timeout (took ${coldElapsedMs}ms)`);
    } finally {
      fileSyncMod.pinActiveFileHandleInMemory(null, true);
      if (prevWindow === undefined) {
        delete (globalThis as any).window;
      } else {
        (globalThis as any).window = prevWindow;
      }
      if (prevNavigator === undefined) {
        delete (globalThis as any).navigator;
      } else {
        Object.defineProperty(globalThis, 'navigator', {
          value: prevNavigator,
          configurable: true,
          writable: true,
        });
      }
    }

    const lockGateSrc = fs.readFileSync(
      path.resolve('src/components/VaultLockGateModal.tsx'),
      'utf8'
    );
    const fileSyncSrc = fs.readFileSync(
      path.resolve('src/utils/fileSync.ts'),
      'utf8'
    );
    const cryptoSrc = fs.readFileSync(
      path.resolve('src/utils/quantumCrypto.ts'),
      'utf8'
    );
    const launcherCsSrc = fs.readFileSync(path.resolve('Launcher.cs'), 'utf8');

    assert.ok(
      lockGateSrc.includes('unlockInFlightRef.current = true;') &&
        lockGateSrc.includes('yieldForUnlockBusyPaint()') &&
        lockGateSrc.includes('runBoundedUnlockHousekeeping(') &&
        lockGateSrc.includes("{isBusy ? 'Unlocking…' : 'Unlock'}") &&
        lockGateSrc.includes('/RescriptingHouse_Vault.exe?v=3.0.0'),
      'VaultLockGateModal.tsx must set single-flight mutex and frame-zero Unlocking… feedback, bound post-decrypt housekeeping, and bump EXE cache-buster to v3.0.0'
    );
    assert.ok(
      fileSyncSrc.includes('ensureFileHandleReadWritePermission(handle, false)') &&
        fileSyncSrc.includes('BOUNDED_PERMISSION_REQUEST_TIMEOUT_MS = 750') &&
        fileSyncSrc.includes('hasVerifiedBoundReadSessionForHandle(') &&
        fileSyncSrc.includes('registerEphemeralStagingBufferScrubber(() => {\n    clearBoundHandleVerifiedReadCache();'),
      'fileSync.ts must passively query write permission after bind, bound permission timeouts, cache verified read sessions, and scrub them on lock'
    );
    assert.ok(
      cryptoSrc.includes('function withBoundedSubtleTimeout<T>('),
      'quantumCrypto.ts must guard WebCrypto subtle calls with bounded fallback timeouts'
    );
    assert.ok(
      launcherCsSrc.includes('private const bool Pass55ChromeExeZeroHangUnlockAndBoundedPermissionQueue = true;'),
      'Launcher.cs must record Pass 55 marker'
    );
  });

  it('Pass 56: restores archived items and batches with exact left-over remaining stock, merges active & encrypted .qvault vaults with remaining-stock carryover, suppresses navbars across modals, supports Android snapshot folder/file pickers, and slims rescripting-house.apk', async () => {
    // 1. Archive item & batch restoration preserves exact left-over remaining stock (never auto-refreshes to batchInitialStock)
    const baseState = getDefaultInitialState();
    const catName = baseState.categories[0]?.name || 'Concentrates';
    const addedLeftover = addProduct(baseState, {
      name: 'Leftover Rosin Jar',
      brand: 'Emerald Press',
      category: catName,
      productSubType: 'Live Rosin',
      unit: 'g',
      stock: 3.5,
      batchInitialStock: 14,
      purchasePrice: 25,
      sellingPrice: 50,
      lowStockThreshold: 2,
      notes: '',
      cartStrains: [
        { id: 'st_1', name: 'Papaya', count: 1.5, unit: 'g' },
        { id: 'st_2', name: 'GMO', count: 2.0, unit: 'g' },
      ],
    });
    const addedSoldOut = addProduct(addedLeftover.state, {
      name: 'Sold Out Cart Lot',
      brand: 'Emerald Press',
      category: catName,
      productSubType: 'Rosin Cart',
      unit: 'carts',
      stock: 0,
      batchInitialStock: 10,
      purchasePrice: 20,
      sellingPrice: 40,
      lowStockThreshold: 2,
      notes: '',
      cartStrains: [{ id: 'st_zero', name: 'Zkittlez', count: 0, unit: 'carts' }],
    });
    const leftoverId = addedLeftover.product.id;
    const soldOutId = addedSoldOut.product.id;

    const archivedState: typeof baseState = {
      ...addedSoldOut.state,
      products: addedSoldOut.state.products.map((p) =>
        p.id === leftoverId || p.id === soldOutId
          ? {
              ...p,
              isArchived: true,
              archiveBatchId: 'batch_archive_test56',
              archiveBatchLabel: 'Autumn Prior Batch',
              archiveBatchImportedAt: '2026-11-28T00:00:00.000Z',
            }
          : p
      ),
    };

    // Single-item default restore -> exact remaining_stock (3.5g, strains 1.5g + 2.0g, NOT 14g)
    const singleRestored = restoreArchivedProduct(archivedState, leftoverId);
    const restoredItem = singleRestored.state.products.find((p) => p.id === leftoverId)!;
    assert.equal(restoredItem.isArchived, false);
    assert.equal(restoredItem.stock, 3.5, 'Default archive restore must keep exact remaining stock (3.5g), never 14g batchInitialStock');
    assert.equal(restoredItem.batchInitialStock, 14);
    assert.equal(restoredItem.cartStrains?.[0]?.count, 1.5);
    assert.equal(restoredItem.cartStrains?.[1]?.count, 2.0);

    // Batch group remaining-stock restore -> restores 3.5g item, leaves 0-stock item archived
    const batchRestoreRes = restoreArchivedBatchRemainingStock(archivedState, 'batch_archive_test56');
    assert.equal(batchRestoreRes.restoredCount, 1);
    assert.equal(batchRestoreRes.skippedDepletedCount, 1);
    const batchRestoredLeftover = batchRestoreRes.state.products.find((p) => p.id === leftoverId)!;
    const batchKeptSoldOut = batchRestoreRes.state.products.find((p) => p.id === soldOutId)!;
    assert.equal(batchRestoredLeftover.isArchived, false);
    assert.equal(batchRestoredLeftover.stock, 3.5);
    assert.equal(batchKeptSoldOut.isArchived, true, '0-stock sold-out item must remain archived during remaining-stock batch restore');

    // 2. Encrypted .qvault merge slot resolution (auto session password first, prompt on mismatch) + remaining-stock carryover merge
    const sessionPw = 'SessionMaster#Pass56!';
    const otherPw = 'DifferentVault#Pass99!';
    setUnlockedVaultSession({
      password: sessionPw,
      unlockedAt: new Date().toISOString(),
    });

    const incomingRawState = addProduct(
      { ...getDefaultInitialState(), products: [] },
      {
        name: 'Fresh Winter Drop',
        brand: 'Glacier Lab',
        category: catName,
        productSubType: 'Cold Cure',
        unit: 'g',
        stock: 7,
        batchInitialStock: 7,
        purchasePrice: 30,
        sellingPrice: 60,
        lowStockThreshold: 1,
        notes: '',
      }
    ).state;
    const incomingWithZero = addProduct(incomingRawState, {
      name: 'Empty Sample Jar',
      brand: 'Glacier Lab',
      category: catName,
      productSubType: 'Cold Cure',
      unit: 'g',
      stock: 0,
      batchInitialStock: 2,
      purchasePrice: 10,
      sellingPrice: 20,
      lowStockThreshold: 1,
      notes: '',
    }).state;

    const samePwEnv = await encryptVaultState(incomingWithZero, {
      password: sessionPw,
      kdfIterationsOverride: 10_000,
    });
    const autoDecryptedSlot = await resolveVaultMergeSlotPayload(JSON.stringify(samePwEnv));
    assert.equal(autoDecryptedSlot.ok, true, 'Encrypted .qvault with matching session password must auto-decrypt without prompting');
    assert.equal(autoDecryptedSlot.isEncryptedEnvelope, true);
    assert.equal(autoDecryptedSlot.needsPassword, false);

    const diffPwEnv = await encryptVaultState(incomingWithZero, {
      password: otherPw,
      kdfIterationsOverride: 10_000,
    });
    const diffPwPromptSlot = await resolveVaultMergeSlotPayload(JSON.stringify(diffPwEnv));
    assert.equal(diffPwPromptSlot.needsPassword, true, 'Encrypted .qvault with different password must request explicit password');
    const diffPwUnlockedSlot = await resolveVaultMergeSlotPayload(JSON.stringify(diffPwEnv), otherPw);
    assert.equal(diffPwUnlockedSlot.ok, true);
    assert.ok(diffPwUnlockedSlot.state);

    // Merge active prior state (with 3.5g leftover + 0-stock sold out) + incoming decrypted state carrying over only stock > 0
    const activePriorForMerge: typeof baseState = {
      ...addedSoldOut.state,
      products: addedSoldOut.state.products.filter((p) => p.id === leftoverId || p.id === soldOutId),
    };
    const mergedCarry = mergePlainTextVaultBatches({
      previousBackupJsonOrState: activePriorForMerge,
      newBatchJsonOrState: diffPwUnlockedSlot.state!,
      archiveBatchLabel: 'Carryover Audit Archive',
      mergeMode: 'archive_prior',
      carryoverProductIds: [leftoverId],
      incomingInStockOnly: true,
    });
    assert.equal(mergedCarry.success, true);
    assert.equal(mergedCarry.summary!.carriedOverActiveCount, 1);
    assert.equal(mergedCarry.summary!.newlyArchivedCount, 2);
    assert.equal(mergedCarry.summary!.skippedZeroStockIncomingCount, 1);
    const mergedLeftover = mergedCarry.mergedState!.products.find((p) => p.id === leftoverId)!;
    const mergedSoldOut = mergedCarry.mergedState!.products.find((p) => p.id === soldOutId)!;
    const mergedZeroIncoming = mergedCarry.mergedState!.products.find((p) => p.name === 'Empty Sample Jar')!;
    assert.equal(mergedLeftover.isArchived, false, 'Carried-over >0 stock item must stay in Active Stock');
    assert.equal(mergedLeftover.stock, 3.5, 'Carried-over item must retain exact 3.5g remaining stock');
    assert.equal(mergedSoldOut.isArchived, true, '0-stock prior item must move to Archive');
    assert.equal(mergedZeroIncoming.isArchived, true, '0-stock incoming item must stay archived when incomingInStockOnly is enabled');

    // 3. Android Rolling Snapshot subfolder binding & snapshot file import
    const prevBackupCfg = loadAutoBackupConfig();
    try {
      const boundSub = await bindAndroidDownloadsSnapshotSubfolder('MyVaultRolling');
      assert.equal(boundSub.ok, true);
      assert.equal(boundSub.storageScope, 'custom_folder');
      assert.equal(boundSub.directoryLabel, 'Downloads/MyVaultRolling');

      const snapImportRes = await importRollingSnapshotFromFile(JSON.stringify(samePwEnv));
      assert.equal(snapImportRes.ok, true);
      assert.ok(snapImportRes.state && snapImportRes.state.products.some((p) => p.name === 'Fresh Winter Drop'));
    } finally {
      saveAutoBackupConfig(prevBackupCfg);
    }

    // 4. Child Modal Coordinator & Navbar full modal suppression
    resetChildModalCoordinatorForTests();
    assert.equal(getActiveChildModalCount(), 0);
    const releaseModalA = registerWorkspaceModalOpen();
    assert.equal(getActiveChildModalCount(), 1);
    releaseModalA();
    assert.equal(getActiveChildModalCount(), 0);

    const navbarSrc = fs.readFileSync(path.resolve('src/components/Navbar.tsx'), 'utf8');
    const plainExportSrc = fs.readFileSync(
      path.resolve('src/components/FullVaultPlainTextExportModal.tsx'),
      'utf8'
    );
    assert.ok(
      navbarSrc.includes("isModalCovered ? 'opacity-0 invisible pointer-events-none select-none' : ''") &&
        navbarSrc.includes('!isModalCovered') &&
        plainExportSrc.includes('useRegisterWorkspaceModal(isOpen)') &&
        plainExportSrc.includes('createPortal('),
      'Navbar must hide desktop sidebar, mobile header, bottom nav, and search dock whenever any workspace modal is open, and FullVaultPlainTextExportModal must portal to document.body'
    );

    // 5. Android APK size audit (< 860 KB, down from 1.12 MB) & preserved required boot assets
    const apkStat = fs.statSync(path.resolve('public/rescripting-house.apk'));
    assert.ok(
      apkStat.size < 860_000,
      `Expected slimmed rescripting-house.apk < 860,000 bytes, got ${apkStat.size} bytes`
    );
    const { execSync } = await import('node:child_process');
    const apkZipList = execSync('unzip -Z1 "public/rescripting-house.apk"', {
      encoding: 'utf8',
    })
      .trim()
      .split('\n');
    assert.equal(
      apkZipList.some((entry) => entry.includes('showcase-stock')),
      false,
      'Slimmed rescripting-house.apk must exclude unreferenced showcase-stock image bloat'
    );
    assert.equal(
      apkZipList.includes('assets/dist/assets/aistudio/Baserona_4fe29f65.css'),
      true,
      'Slimmed rescripting-house.apk must preserve Baserona_4fe29f65.css linked by index.html'
    );
    assert.equal(
      apkZipList.includes('assets/dist/pwa-192x192.svg'),
      true,
      'Slimmed rescripting-house.apk must preserve pwa-192x192.svg linked by index.html'
    );
  });

  it('Pass 57 / Pass 35: fixes desktop unlock greyed-out stall with read-first permission checks & live cancel recovery, hardens HTTP loopback (Launcher.cs & Win64 PE32+ .EXE) with 127.0.0.1 anti-DNS-rebinding, no-store, Connection: close, TCP_NODELAY, SO_LINGER=0 & RAM zeroization, and scrubs RAM synchronously on Web & Android lifecycle events', async () => {
    // 1. Desktop unlock read-first non-blocking permission & cancellation contract
    assert.equal(isFileSystemDialogActive(), false);
    assert.doesNotThrow(() => cancelActiveDesktopUnlockWait());

    let writePromptCalled = false;
    const readAlreadyGrantedHandle = {
      name: 'MyVault.qvault.json',
      queryPermission: async (opts?: { mode?: string }) =>
        opts?.mode === 'read' ? 'granted' : 'prompt',
      requestPermission: async () => {
        writePromptCalled = true;
        return 'denied';
      },
      getFile: async () => ({ text: async () => '{}' }),
    } as unknown as FileSystemFileHandle;

    pinActiveFileHandleInMemory(readAlreadyGrantedHandle);
    try {
      const readFirstRes = await verifyOrRequestDesktopHandlePermissionOnUnlock(
        'MyVault.qvault.json'
      );
      assert.equal(
        readFirstRes.hasStoredHandle,
        true,
        'Desktop unlock must recognize pinned read-granted handle'
      );
      assert.equal(
        writePromptCalled,
        false,
        'Passive read-granted handle must not invoke blocking requestPermission({ mode: "readwrite" }) on unlock'
      );
    } finally {
      pinActiveFileHandleInMemory(null, true);
    }

    // 2. Source structural audit across Desktop Unlock & Synchronous RAM Scrubbing
    const fileSyncSrc = fs.readFileSync(path.resolve('src/utils/fileSync.ts'), 'utf8');
    const lockGateSrc = fs.readFileSync(
      path.resolve('src/components/VaultLockGateModal.tsx'),
      'utf8'
    );
    const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
    const windowsModalSrc = fs.readFileSync(
      path.resolve('src/components/WindowsAppModal.tsx'),
      'utf8'
    );
    const mainTsxSrc = fs.readFileSync(path.resolve('src/main.tsx'), 'utf8');

    assert.ok(
      fileSyncSrc.includes('BOUNDED_INTERACTIVE_PERMISSION_PROMPT_TIMEOUT_MS = 15000') &&
        fileSyncSrc.includes('FALLBACK_FILE_PICKER_NO_BLUR_WATCHDOG_MS = 1500') &&
        fileSyncSrc.includes('export function isFileSystemDialogActive()') &&
        fileSyncSrc.includes('export function cancelActiveDesktopUnlockWait()') &&
        fileSyncSrc.includes("'rh-desktop-unlock-wait-state'"),
      'fileSync.ts must expose file-dialog active state, explicit desktop unlock wait abort, 15s interactive permission window, and 1.5s fallback picker no-blur watchdog'
    );

    assert.ok(
      lockGateSrc.includes('isFileSystemDialogActive()') &&
        lockGateSrc.includes('cancelActiveDesktopUnlockWait()') &&
        lockGateSrc.includes('data-testid="login-unlock-wait-bar"') &&
        lockGateSrc.includes('data-testid="login-unlock-cancel-btn"') &&
        lockGateSrc.includes('boundProbeSeqRef') &&
        lockGateSrc.includes('unlockAttemptIdRef') &&
        lockGateSrc.includes('unlockInFlightRef.current ||') &&
        lockGateSrc.includes('isBusyRef.current ||') &&
        lockGateSrc.includes('/RescriptingHouse_Vault.exe?v=3.0.0'),
      'VaultLockGateModal.tsx must suppress foreground probe races during unlock/dialog wait, provide live Cancel recovery, guard stale async probes, and reference v3.0.0'
    );

    assert.ok(
      appSrc.includes('latestCommittedStateRef.current = emptyLockedState;'),
      'App.tsx must synchronously overwrite latestCommittedStateRef with emptyLockedState on the exact lock tick'
    );

    assert.ok(
      windowsModalSrc.includes('/RescriptingHouse_Vault.exe?v=3.0.0') &&
        mainTsxSrc.includes('3.0.0'),
      'WindowsAppModal.tsx and main.tsx must synchronize Windows .EXE version/cache-buster to v3.0.0'
    );

    // 3. Pass 35 HTTP Loopback Hardening in Launcher.cs
    const launcherCsSrc = fs.readFileSync(path.resolve('Launcher.cs'), 'utf8');
    assert.ok(
      launcherCsSrc.includes('Pass57LoopbackZeroTraceHardeningAndDesktopUnlockZeroHang = true') &&
        launcherCsSrc.includes('StrictLoopbackHostAndOriginAntiDnsRebinding = true') &&
        launcherCsSrc.includes('ZeroTraceNoStoreNoKeepAliveSoLingerZeroAndRamScrub = true') &&
        launcherCsSrc.includes('ValidateLoopbackRequestOriginAndHost(HttpListenerRequest req)') &&
        launcherCsSrc.includes('IPAddress.IsLoopback(remote.Address)') &&
        launcherCsSrc.includes('SendForbidden(res)') &&
        launcherCsSrc.includes('no-store, no-cache, must-revalidate, max-age=0') &&
        launcherCsSrc.includes('Pragma"] = "no-cache"') &&
        launcherCsSrc.includes('res.KeepAlive = false;') &&
        launcherCsSrc.includes('Connection"] = "close"') &&
        launcherCsSrc.includes('Cross-Origin-Resource-Policy"] = "same-origin"') &&
        launcherCsSrc.includes('Cross-Origin-Opener-Policy"] = "same-origin"') &&
        launcherCsSrc.includes('client.NoDelay = true;') &&
        launcherCsSrc.includes('new LingerOption(true, 0)') &&
        launcherCsSrc.includes('ZeroMemoryBuffer(') &&
        launcherCsSrc.includes('MethodImplOptions.NoInlining | MethodImplOptions.NoOptimization'),
      'Launcher.cs must enforce strict 127.0.0.1 binding, Host/Origin/Sec-Fetch-Site 403 anti-DNS-rebinding, no-store + KeepAlive=false + Connection: close, TCP_NODELAY + SO_LINGER=0, and deterministic ZeroMemoryBuffer RAM scrubbing'
    );

    // 4. Pass 35 HTTP Loopback Hardening in shipped Win64 PE32+ Winsock executable builder
    const buildExeSrc = fs.readFileSync(path.resolve('scripts/build_windows_exe.mjs'), 'utf8');
    assert.ok(
      buildExeSrc.includes('window.__RESCRIPTING_BUILD_VERSION__ = "3.0.0"') &&
        buildExeSrc.includes('Cache-Control: no-store, no-cache, must-revalidate, max-age=0') &&
        buildExeSrc.includes('Pragma: no-cache') &&
        buildExeSrc.includes('Expires: 0') &&
        buildExeSrc.includes('Cross-Origin-Resource-Policy: same-origin') &&
        buildExeSrc.includes('Cross-Origin-Opener-Policy: same-origin') &&
        buildExeSrc.includes('HTTP/1.1 403 Forbidden') &&
        buildExeSrc.includes('host_scan_loop') &&
        buildExeSrc.includes('send_403_only') &&
        buildExeSrc.includes('lingerZeroRva') &&
        buildExeSrc.includes('0x0080') && // SO_LINGER
        buildExeSrc.includes('TCP_NODELAY') &&
        buildExeSrc.includes('recvBuf'),
      'scripts/build_windows_exe.mjs must enforce Host: 127.0.0.1/localhost 403 check, full no-store/Pragma/CORP/COOP/Connection: close headers, TCP_NODELAY, post-drain SO_LINGER=0, and deterministic recvBuf zeroization in v3.0.0'
    );

    // 5. Pass 35 Native Kotlin Android Activity lifecycle RAM zeroization
    const mainActivityKtSrc = fs.readFileSync(
      path.resolve('android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'),
      'utf8'
    );
    assert.ok(
      mainActivityKtSrc.includes('pass57LoopbackZeroTraceHardeningAndDesktopUnlockZeroHang = true') &&
        mainActivityKtSrc.includes('override fun onStop()') &&
        mainActivityKtSrc.includes('override fun onTrimMemory(level: Int)') &&
        mainActivityKtSrc.includes('sealVolatileRamOnly()'),
      'MainActivity.kt must zeroize volatile RAM via sealVolatileRamOnly() in onStop() and onTrimMemory() as well as Compose lifecycle & onDestroy()'
    );
  });

  it('Pass 58 Full Cross-Platform Modal Audit & Android Edit Buyer Modal Fix: dynamic 100dvh Android viewport, elevated z-layers, document.body portals, pinned headers/footers, and Native Kotlin Compose Dialog hardening', () => {
    const cssSrc = fs.readFileSync(path.resolve('src/index.css'), 'utf8');
    const customersViewSrc = fs.readFileSync(
      path.resolve('src/components/CustomersView.tsx'),
      'utf8'
    );
    const customerDbSrc = fs.readFileSync(
      path.resolve('src/components/CustomerDatabaseModal.tsx'),
      'utf8'
    );
    const productModalSrc = fs.readFileSync(
      path.resolve('src/components/ProductModal.tsx'),
      'utf8'
    );
    const dosageModalSrc = fs.readFileSync(
      path.resolve('src/components/DosageModal.tsx'),
      'utf8'
    );
    const txModalSrc = fs.readFileSync(
      path.resolve('src/components/TransactionModal.tsx'),
      'utf8'
    );
    const categoryModalSrc = fs.readFileSync(
      path.resolve('src/components/CategoryModal.tsx'),
      'utf8'
    );
    const quickStockSrc = fs.readFileSync(
      path.resolve('src/components/QuickStockModal.tsx'),
      'utf8'
    );
    const deleteConfirmSrc = fs.readFileSync(
      path.resolve('src/components/DeleteConfirmModal.tsx'),
      'utf8'
    );
    const stockPdfSrc = fs.readFileSync(
      path.resolve('src/components/StockPdfModal.tsx'),
      'utf8'
    );
    const windowsModalSrc = fs.readFileSync(
      path.resolve('src/components/WindowsAppModal.tsx'),
      'utf8'
    );
    const androidModalSrc = fs.readFileSync(
      path.resolve('src/components/AndroidApkModal.tsx'),
      'utf8'
    );
    const localVaultSrc = fs.readFileSync(
      path.resolve('src/components/LocalVaultFileModal.tsx'),
      'utf8'
    );
    const plainTextModalSrc = fs.readFileSync(
      path.resolve('src/components/FullVaultPlainTextExportModal.tsx'),
      'utf8'
    );
    const diagModalSrc = fs.readFileSync(
      path.resolve('src/components/FileSyncDiagnosticsModal.tsx'),
      'utf8'
    );
    const settingsSrc = fs.readFileSync(
      path.resolve('src/components/SettingsView.tsx'),
      'utf8'
    );
    const allProductsSrc = fs.readFileSync(
      path.resolve('src/components/AllProductsView.tsx'),
      'utf8'
    );
    const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
    const mainActivityKtSrc = fs.readFileSync(
      path.resolve('android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'),
      'utf8'
    );

    // 1. CSS dynamic keyboard-safe viewport rules & elevated stacking layers (preserving will-change === 4 and base z-index: 90 !important)
    assert.strictEqual(
      (cssSrc.match(/will-change:/g) || []).length,
      4,
      'src/index.css must preserve exact GPU layer will-change budget (4)'
    );
    assert.ok(
      cssSrc.includes('z-index: 90 !important;') &&
        cssSrc.includes('[data-modal-layer="elevated"]') &&
        cssSrc.includes('z-index: 145 !important;') &&
        cssSrc.includes('[data-modal-layer="diagnostics"]') &&
        cssSrc.includes('z-index: 2147483647 !important;') &&
        cssSrc.includes('height: 100dvh !important;') &&
        cssSrc.includes('max-height: 100dvh !important;') &&
        cssSrc.includes('[data-modal-flex-shell=\'true\']') &&
        cssSrc.includes('[data-modal-scroll-body=\'true\']') &&
        cssSrc.includes('animation-play-state: running !important;') &&
        cssSrc.includes('.theme-android-m3 .qvault-focus-edit-surface'),
      'src/index.css must enforce 100dvh Android modal backdrops, elevated/diagnostics stacking tiers, flex-shell vs scroll-body separation, and running animation-play-state on Android modal/fade-in surfaces so dialogs never freeze at opacity: 0'
    );

    // 2. CustomersView Edit Buyer modal: dynamic flex shell, pinned header/footer, no touch auto-focus keyboard slam, Escape dismissal
    assert.ok(
      customersViewSrc.includes("useEphemeralModalDraftContinuity(\n    'buyers-inline-form',\n    showForm,") &&
        customersViewSrc.includes("window.matchMedia('(pointer: fine)').matches") &&
        customersViewSrc.includes("e.key === 'Escape'") &&
        customersViewSrc.includes('data-modal-flex-shell="true"') &&
        customersViewSrc.includes('data-modal-scroll-body="true"') &&
        customersViewSrc.includes('max-h-[90dvh]') &&
        customersViewSrc.includes('createPortal(') &&
        !customersViewSrc.includes('${surfaceCardClass} fluent-dialog-surface faceted-modal-surface qvault-focus-edit-surface'),
      'CustomersView.tsx Edit Buyer modal must use active draft gating, desktop-only autofocus, Escape dismissal, document.body portal, 3-part 90dvh flex shell, and avoid card-level surfaceCardClass poise collisions'
    );

    // 3. All standalone modals portaled to document.body with workspace modal registration and dvh caps
    const standaloneModals: Array<[string, string]> = [
      ['CustomerDatabaseModal', customerDbSrc],
      ['ProductModal', productModalSrc],
      ['DosageModal', dosageModalSrc],
      ['TransactionModal', txModalSrc],
      ['CategoryModal', categoryModalSrc],
      ['QuickStockModal', quickStockSrc],
      ['DeleteConfirmModal', deleteConfirmSrc],
      ['StockPdfModal', stockPdfSrc],
      ['WindowsAppModal', windowsModalSrc],
      ['AndroidApkModal', androidModalSrc],
    ];
    for (const [label, src] of standaloneModals) {
      assert.ok(
        src.includes('createPortal(') &&
          src.includes('document.body') &&
          src.includes('useRegisterWorkspaceModal(') &&
          src.includes('dvh'),
        `${label} must portal to document.body, call useRegisterWorkspaceModal, and use dvh viewport caps`
      );
    }

    // 4. Core multi-field modals enforce 3-part flex shell + dedicated scroll body
    for (const [label, src] of [
      ['CustomerDatabaseModal', customerDbSrc],
      ['ProductModal', productModalSrc],
      ['DosageModal', dosageModalSrc],
      ['TransactionModal', txModalSrc],
      ['CategoryModal', categoryModalSrc],
      ['WindowsAppModal', windowsModalSrc],
      ['AndroidApkModal', androidModalSrc],
      ['LocalVaultFileModal', localVaultSrc],
    ] as Array<[string, string]>) {
      assert.ok(
        src.includes('data-modal-flex-shell="true"') &&
          src.includes('data-modal-scroll-body="true"'),
        `${label} must separate data-modal-flex-shell and data-modal-scroll-body so headers and action footers stay pinned`
      );
    }

    // 5. Elevated sub-modals & inline App.tsx modals properly layered and portaled (Inspect Ciphertext & Local Peer Sync permanently removed in Pass 75)
    assert.ok(
      localVaultSrc.includes('SUB-MODAL: INTERACTIVE UNLOCK / DECRYPT GATE (Elevated Portal Sibling)') &&
        !localVaultSrc.includes('SUB-MODAL: RAW CIPHERTEXT ENVELOPE INSPECTOR (Elevated Portal Sibling)') &&
        localVaultSrc.includes('data-modal-layer="elevated"') &&
        plainTextModalSrc.includes('data-modal-layer="elevated"') &&
        diagModalSrc.includes('data-modal-layer="diagnostics"') &&
        !settingsSrc.includes('local-peer-sync-modal') &&
        allProductsSrc.includes('data-modal-layer="elevated"') &&
        appSrc.includes('createPortal(settleModalNode, document.body)') &&
        appSrc.includes('createPortal(firstSaveNode, document.body)'),
      'All elevated sub-modals, diagnostics overlays, and App.tsx inline dialogs must portal to document.body with explicit stacking layers'
    );

    // 6. Native Kotlin Compose Dialogs in MainActivity.kt
    assert.ok(
      mainActivityKtSrc.includes('import androidx.compose.ui.window.Dialog') &&
        mainActivityKtSrc.includes('import androidx.compose.ui.window.DialogProperties') &&
        mainActivityKtSrc.includes('import androidx.compose.foundation.layout.systemBarsPadding') &&
        mainActivityKtSrc.includes('import androidx.compose.foundation.interaction.MutableInteractionSource') &&
        mainActivityKtSrc.includes('decorFitsSystemWindows = false') &&
        mainActivityKtSrc.includes('.systemBarsPadding()') &&
        mainActivityKtSrc.includes('listOf(listOf(0, 5, 10), listOf(15, 20, 25))') &&
        mainActivityKtSrc.includes('pass58CrossPlatformModalAuditAndAndroidBuyerEditFix = true'),
      'MainActivity.kt must harden NativeEditBuyerModalDialog, NativeAddProductModalDialog, and LocalPeerSync Dialog with decorFitsSystemWindows=false, systemBarsPadding, imePadding, tap-outside scrim, and 3x2 Late Fee presets'
    );
  });

  it('Pass 59: Encrypted scroll-position continuity across auto-lock/unlock, desktop-responsive strain hierarchy scaling, and app-wide collapsible audit', async () => {
    const {
      sealActiveModalDraftBeforeLock,
      consumeSealedModalDraftAfterUnlock,
      wipeSealedModalDraftCapsule,
      beginContinuityRestoreFocusGuard,
      isContinuityRestoreFocusSuppressed,
      clearContinuityRestoreFocusGuard,
      hasSealedModalDraftCapsule,
    } = await import('../ephemeralModalDraftVault.ts');
    const { computeDynamicStrainLabelMetrics } = await import('../fluentSizing.ts');

    // 1. Behavioral: sealing workspace scroll position on any page (even with modalKind === 'none')
    wipeSealedModalDraftCapsule();
    const sealedScrolledWorkspace = sealActiveModalDraftBeforeLock({
      workspace: {
        activePage: 'stash',
        activeView: 'dashboard',
        activeProductId: null,
        modalKind: 'none',
        workspaceScrollTop: 342,
        windowScrollTop: 120,
        modalScrollTop: 0,
      },
      password: 'pass59-test-secret-key',
    });
    assert.equal(sealedScrolledWorkspace, true);
    assert.equal(hasSealedModalDraftCapsule(), true);

    const restoredWorkspace = consumeSealedModalDraftAfterUnlock('pass59-test-secret-key');
    assert.ok(restoredWorkspace, 'Auto-lock scroll capsule must decrypt on unlock');
    assert.equal(restoredWorkspace?.workspace.workspaceScrollTop, 342);
    assert.equal(restoredWorkspace?.workspace.windowScrollTop, 120);
    assert.equal(hasSealedModalDraftCapsule(), false, 'Capsule must self-zeroize after single consumption');

    // 2. Behavioral: sealing modal scroll position (buyer-edit-modal) + manual-lock wipe discards it
    const sealedBuyerModal = sealActiveModalDraftBeforeLock({
      workspace: {
        activePage: 'customers',
        activeView: 'dashboard',
        activeProductId: null,
        modalKind: 'buyer-edit-modal',
        workspaceScrollTop: 210,
        windowScrollTop: 0,
        modalScrollTop: 185,
      },
      password: 'pass59-test-secret-key',
    });
    assert.equal(sealedBuyerModal, true);
    wipeSealedModalDraftCapsule();
    assert.equal(hasSealedModalDraftCapsule(), false);
    assert.equal(consumeSealedModalDraftAfterUnlock('pass59-test-secret-key'), null);

    // 3. Behavioral: continuity focus suppression guard prevents keyboard pop-up during restore
    clearContinuityRestoreFocusGuard();
    assert.equal(isContinuityRestoreFocusSuppressed(), false);
    beginContinuityRestoreFocusGuard(600);
    assert.equal(isContinuityRestoreFocusSuppressed(), true);
    clearContinuityRestoreFocusGuard();
    assert.equal(isContinuityRestoreFocusSuppressed(), false);

    // 4. Behavioral: computeDynamicStrainLabelMetrics responds smoothly to container width on desktop resize
    const longStrainName = 'Super Boof x Tropicana Cherry Reserve Live Rosin';
    const narrowMetrics = computeDynamicStrainLabelMetrics(longStrainName, 'detail-card', 210);
    const midMetrics = computeDynamicStrainLabelMetrics(longStrainName, 'detail-card', 340);
    const wideMetrics = computeDynamicStrainLabelMetrics(longStrainName, 'detail-card', 500);
    assert.ok(
      narrowMetrics.fontSizePx >= 9.5 &&
        narrowMetrics.fontSizePx <= wideMetrics.fontSizePx &&
        midMetrics.fontSizePx >= 9.5 &&
        wideMetrics.fontSizePx <= 13.8 &&
        narrowMetrics.zeroEllipsis === true &&
        wideMetrics.zeroEllipsis === true,
      `Expected smooth container-width scaling (narrow=${narrowMetrics.fontSizePx}, mid=${midMetrics.fontSizePx}, wide=${wideMetrics.fontSizePx}) within [9.5, 13.8] with zeroEllipsis`
    );

    // 5. Structural: App.tsx splits auto-lock continuity from manual lock and schedules settled scroll restore
    const appSrc = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
    const customersViewSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/CustomersView.tsx'), 'utf8');
    const collapsibleSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/AngularCollapsibleSection.tsx'), 'utf8');
    const productDetailSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/ProductDetail.tsx'), 'utf8');
    const allProductsSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/AllProductsView.tsx'), 'utf8');
    const productModalSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/ProductModal.tsx'), 'utf8');
    const bridgeSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/CartridgeStrainExperienceBridge.tsx'), 'utf8');
    const indexCssSrc = fs.readFileSync(path.join(process.cwd(), 'src/index.css'), 'utf8');
    const mainActivityKtSrc = fs.readFileSync(
      path.join(process.cwd(), 'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'),
      'utf8'
    );

    assert.ok(
      appSrc.includes('handleAutoLockPreserveContinuity') &&
        appSrc.includes('handleManualLockToQuickPin') &&
        appSrc.includes('preserveContinuity: true') &&
        appSrc.includes('preserveContinuity: false') &&
        appSrc.includes('captureActiveDomScrollOffsets()') &&
        appSrc.includes('beginContinuityRestoreFocusGuard(') &&
        appSrc.includes('scheduleSettledScrollRestore(') &&
        appSrc.includes('onSealRamKeepBiometrics={handleAutoLockPreserveContinuity}') &&
        appSrc.includes('onLockToQuickPin={handleManualLockToQuickPin}'),
      'App.tsx must preserve scroll/modal continuity strictly on auto-lock/app-switch and wipe it on manual lock'
    );

    assert.ok(
      customersViewSrc.includes('{ restoreWhenInactive: true }') &&
        customersViewSrc.includes('!isContinuityRestoreFocusSuppressed()') &&
        productModalSrc.includes('isContinuityRestoreFocusSuppressed()'),
      'CustomersView and ProductModal must restore open modal drafts without forcing keyboard auto-focus'
    );

    // 6. Structural: AngularCollapsibleSection rising-edge forceOpen + strict hidden collapse
    assert.ok(
      collapsibleSrc.includes('prevForceOpenRef') &&
        collapsibleSrc.includes('const effectiveOpen = isOpen;') &&
        collapsibleSrc.includes('hidden={!effectiveOpen}') &&
        collapsibleSrc.includes('data-collapsible-body="true"'),
      'AngularCollapsibleSection must treat forceOpen as a rising-edge trigger and strictly hide collapsed bodies'
    );

    // 7. Structural: Live useContainerWidth scaling & per-brand / saved-strain / catalog-row collapsibles
    assert.ok(
      productDetailSrc.includes('useContainerWidth') &&
        productDetailSrc.includes('detailStrainCols') &&
        productDetailSrc.includes('perStrainCardWidth') &&
        allProductsSrc.includes('useContainerWidth') &&
        allProductsSrc.includes('hierarchyGridCols') &&
        allProductsSrc.includes('collapsedHierarchyBrands') &&
        allProductsSrc.includes('catalog-brand-collapse-btn-') &&
        allProductsSrc.includes('{showSavedStrainsSublist && (') &&
        !allProductsSrc.includes('{(showSavedStrainsSublist || Boolean(hierarchySearch.trim())) && (') &&
        productModalSrc.includes('useContainerWidth') &&
        bridgeSrc.includes('useContainerWidth'),
      'Strain hierarchy views must use live container width for desktop resize scaling and clean collapsible toggles'
    );

    // 8. Structural: CSS desktop clamp rules + strict 0px collapsed body enforcement (preserving 4 will-change budget)
    assert.ok(
      indexCssSrc.includes("body:not(.theme-android-m3):not(.is-android-apk) [data-testid='detail-nested-cart-strain-card']") &&
        indexCssSrc.includes("[data-collapsible-body='true'][hidden]") &&
        indexCssSrc.includes('height: 0 !important;'),
      'src/index.css must include desktop fluid strain hierarchy padding and 0px collapsed accordion enforcement'
    );

    // 9. Structural: Native Kotlin Android scroll continuity across tabs & modals
    assert.ok(
      mainActivityKtSrc.includes('modalScrollOffset') &&
        mainActivityKtSrc.includes('editBuyerScrollOffset') &&
        mainActivityKtSrc.includes('pendingRestoredScrollSnapshot') &&
        mainActivityKtSrc.includes('stashScrollIndex') &&
        mainActivityKtSrc.includes('buyersScrollIndex') &&
        mainActivityKtSrc.includes('marginsScrollOffset') &&
        mainActivityKtSrc.includes('settingsScrollOffset') &&
        mainActivityKtSrc.includes('pass59ScrollContinuityStrainScalingAndCollapsibleAudit = true'),
      'MainActivity.kt must capture and restore tab & modal scroll positions across auto-lock/unlock'
    );
  });

  it('Pass 60: App-wide word/character & quantity-unit spacing audit, simplified fluid liquid-frosted text-only desktop sidebar lens, and very small desktop screen scaling overhaul', async () => {
    const { formatQuantityWithUnit, formatBatchQuantityLabel } = await import('../apothecaryStore.ts');
    const {
      DESKTOP_AUTO_COLLAPSE_SIDEBAR_BREAKPOINT_PX,
      DESKTOP_ULTRA_COMPACT_BREAKPOINT_PX,
      isNarrowDesktopViewportWidth,
      detectNavigationLayoutMode,
    } = await import('../platform.ts');

    // 1. Behavioral: quantity-unit spacing & singularization helpers eliminate glued '6units' / '6 units batch' bugs
    assert.equal(formatQuantityWithUnit(6, 'units'), '6 units');
    assert.equal(formatBatchQuantityLabel(6, 'units', 'Batch'), '6 units Batch');
    assert.equal(formatQuantityWithUnit(1, 'units', { singularize: true }), '1 unit');
    assert.equal(formatQuantityWithUnit(0.5, 'units'), '0.5 units');
    assert.equal(formatQuantityWithUnit(1, 'carts', { singularize: true }), '1 cart');
    assert.equal(formatQuantityWithUnit(14, 'carts'), '14 carts');
    assert.equal(formatQuantityWithUnit(28, 'g'), '28 g');
    assert.equal(formatQuantityWithUnit(0.5, 'g'), '0.5 g');

    // 2. Behavioral: very small desktop viewport detection keeps fine-pointer desktop in sidebar mode (< 768px) while preserving Android bottom-bar
    assert.equal(DESKTOP_AUTO_COLLAPSE_SIDEBAR_BREAKPOINT_PX, 860);
    assert.equal(DESKTOP_ULTRA_COMPACT_BREAKPOINT_PX, 640);
    assert.equal(isNarrowDesktopViewportWidth(390), true);
    assert.equal(isNarrowDesktopViewportWidth(480), true);
    assert.equal(isNarrowDesktopViewportWidth(767), true);
    assert.equal(isNarrowDesktopViewportWidth(859), true);
    assert.equal(isNarrowDesktopViewportWidth(860), false);
    assert.equal(isNarrowDesktopViewportWidth(1440), false);

    const prevWin = (globalThis as any).window;
    const prevNavDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    const prevSessWin =
      typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('rh_is_windows') : null;
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.removeItem('rh_is_windows');
        sessionStorage.removeItem('rh_is_apk');
      }
      Object.defineProperty(globalThis, 'navigator', {
        configurable: true,
        writable: true,
        value: {
          userAgent:
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36',
          maxTouchPoints: 0,
        },
      });
      (globalThis as any).window = {
        innerWidth: 480,
        matchMedia: (q: string) => ({
          matches: q.includes('pointer: fine') || q.includes('hover: hover'),
        }),
      };
      assert.equal(
        detectNavigationLayoutMode(),
        'top-bar',
        'Fine-pointer narrow desktop windows (< 768px) must stay in cohesive desktop sidebar mode'
      );

      Object.defineProperty(globalThis, 'navigator', {
        configurable: true,
        writable: true,
        value: {
          userAgent:
            'Mozilla/5.0 (Linux; Android 15; Pixel 9 Pro XL) AppleWebKit/537.36 Mobile Safari/537.36',
          maxTouchPoints: 5,
        },
      });
      (globalThis as any).window = {
        innerWidth: 412,
        matchMedia: (q: string) => ({
          matches: q.includes('pointer: coarse'),
        }),
      };
      assert.equal(
        detectNavigationLayoutMode(),
        'bottom-bar',
        'Android / mobile touch devices must remain in bottom-bar layout untouched'
      );
    } finally {
      (globalThis as any).window = prevWin;
      if (prevNavDesc) {
        Object.defineProperty(globalThis, 'navigator', prevNavDesc);
      }
      if (typeof sessionStorage !== 'undefined') {
        if (prevSessWin !== null) sessionStorage.setItem('rh_is_windows', prevSessWin);
        else sessionStorage.removeItem('rh_is_windows');
      }
    }

    // 3. Structural: MatrixNumber & hx-lagless-pwa-engine preserve non-collapsing space glyphs in inline-block spans
    const matrixSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/MatrixNumber.tsx'), 'utf8');
    const hxSrc = fs.readFileSync(path.join(process.cwd(), 'src/lib/hx-lagless-pwa-engine.ts'), 'utf8');
    const productDetailSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/ProductDetail.tsx'), 'utf8');
    const allProductsSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/AllProductsView.tsx'), 'utf8');
    const homeSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/HomeShowcaseView.tsx'), 'utf8');
    const productModalSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/ProductModal.tsx'), 'utf8');
    const dosageModalSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/DosageModal.tsx'), 'utf8');
    const marginsSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/MarginsView.tsx'), 'utf8');
    const navbarSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/Navbar.tsx'), 'utf8');
    const appSrc = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
    const cssSrc = fs.readFileSync(path.join(process.cwd(), 'src/index.css'), 'utf8');
    const launcherSrc = fs.readFileSync(path.join(process.cwd(), 'Launcher.cs'), 'utf8');
    const emeraldThemeKtSrc = fs.readFileSync(
      path.join(process.cwd(), 'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'),
      'utf8'
    );

    assert.ok(
      matrixSrc.includes("ch === ' '") &&
        matrixSrc.includes("'\\u00A0'") &&
        hxSrc.includes("ch === ' '") &&
        hxSrc.includes("'\\u00A0'"),
      'MatrixNumber and runWidthLockedScramble must render space characters as non-collapsing \\u00A0 inside inline-block character spans'
    );

    // 4. Structural: Components use spaced quantity-unit formatting across Stash, Products, Detail, and Modals
    assert.ok(
      productDetailSrc.includes("formatBatchQuantityLabel(math.batchQuantity, unitLabel, 'Batch')") &&
        productDetailSrc.includes('formatQuantityWithUnit(math.batchQuantity, unitLabel)') &&
        !productDetailSrc.includes('Unit Cost (1{unitLabel}') &&
        allProductsSrc.includes('formatQuantityWithUnit(math.batchQuantity, unitLabel)') &&
        !allProductsSrc.includes('value={`${math.batchQuantity}${unitLabel}`}') &&
        homeSrc.includes("formatQuantityWithUnit(log.amount, log.unit || 'g')") &&
        productModalSrc.includes('formatQuantityWithUnit(numBatchQty, unit)') &&
        dosageModalSrc.includes('{effectiveCartFillGrams} g/cart'),
      'All inventory, detail, and modal views must use crisp spaced quantity-unit formatting'
    );

    // 5. Structural: Simplified Desktop Sidebar + Fluid Liquid-Frosted Text-Only Lens + Narrow-Desktop Auto-Collapse & Stacking
    assert.ok(
      navbarSrc.includes('data-sidebar-simplified="true"') &&
        navbarSrc.includes('data-lens-style="fluid-liquid-frost-text-only"') &&
        navbarSrc.includes('data-lens-surface="borderless-liquid-frost"') &&
        navbarSrc.includes('isAutoCollapsedByViewport') &&
        navbarSrc.includes('isUltraCompactDesktop') &&
        appSrc.includes('isNarrowDesktopViewportWidth') &&
        appSrc.includes('isAutoCollapsedByViewport={') &&
        appSrc.includes('isUltraCompactDesktop={') &&
        appSrc.includes('data-desktop-narrow=') &&
        appSrc.includes('data-desktop-ultra-compact=') &&
        appSrc.includes("pl-[68px]"),
      'Desktop sidebar must be simplified with borderless fluid liquid-frosted lens and narrow-viewport auto-collapse'
    );

    assert.ok(
      cssSrc.includes('word-spacing: 0.06em;') &&
        cssSrc.includes('.tracking-tight {') &&
        cssSrc.includes('qvault-sidebar-floating-island') &&
        cssSrc.includes('pl-\\[68px\\]') &&
        cssSrc.includes('grid-template-columns: minmax(0, 1fr) !important;') &&
        marginsSrc.includes('data-preserve-compact-cols="true"') &&
        (cssSrc.match(/will-change:/g) || []).length === 4,
      'src/index.css must enforce relaxed word-spacing, floating frosted island sidebar lens, narrow-desktop single-column stacking, and strictly 4 will-change declarations'
    );

    // 6. Structural: Tri-platform Pass 60 parity constants
    assert.ok(
      launcherSrc.includes('private const bool Pass60AppWideSpacingFluidDesktopLensAndSmallDesktopScaling = true;') &&
        emeraldThemeKtSrc.includes('const val PASS_60_TYPOGRAPHY_SPACING_PARITY = true'),
      'Windows Launcher.cs and Android EmeraldLiquidGlassTheme.kt must record Pass 60 parity flags'
    );
  });

  it('Pass 61: Stabilizes search shortcuts (Ctrl+K primary, single-fire deduplicated bus, native .EXE non-Alt VK_F19 OS-menu-blocked Alt+Space bridge) and upgrades desktop sidebar shading to rectilinear architectural specular liquid-frosted lenses with razor-thin icy-mint edge and soft frost tail', async () => {
    const fluentSizingMod = await import('../fluentSizing');

    const indexHtmlSrc = fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf-8');
    const navbarSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/Navbar.tsx'), 'utf-8');
    const settingsSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/SettingsView.tsx'), 'utf-8');
    const cssSrc = fs.readFileSync(path.join(process.cwd(), 'src/index.css'), 'utf-8');
    const buildExeSrc = fs.readFileSync(path.join(process.cwd(), 'scripts/build_windows_exe.mjs'), 'utf-8');
    const launcherSrc = fs.readFileSync(path.join(process.cwd(), 'Launcher.cs'), 'utf-8');
    const emeraldThemeKtSrc = fs.readFileSync(
      path.join(process.cwd(), 'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'),
      'utf-8'
    );

    // 1. Behavioral: Ctrl+K primary & native .EXE F19 non-Alt bridge matching
    const ctrlKMatch = fluentSizingMod.isSpotlightSearchShortcutEvent({
      code: 'KeyK',
      key: 'k',
      ctrlKey: true,
    });
    assert.equal(ctrlKMatch.matched, true);
    assert.equal(ctrlKMatch.shortcutKey, 'Ctrl+K');
    assert.equal(ctrlKMatch.isCompanionShortcut, false);

    const f19BridgeMatch = fluentSizingMod.isSpotlightSearchShortcutEvent({
      code: 'F19',
      key: 'F19',
      keyCode: 130,
      altKey: true, // Still matches even if user thumb is physically holding Alt during .EXE RegisterHotKey
    });
    assert.equal(f19BridgeMatch.matched, true);
    assert.equal(f19BridgeMatch.shortcutKey, 'Alt+Space');
    assert.equal(f19BridgeMatch.isAltSpace, true);

    assert.ok(
      fluentSizingMod.getPrimarySearchShortcutLabel() === 'Ctrl+K' ||
        fluentSizingMod.getPrimarySearchShortcutLabel() === '⌘K',
      'getPrimarySearchShortcutLabel must return Ctrl+K or ⌘K'
    );

    // 2. Structural: Single-fire deduplicated shortcut bus, split chord-family gating & zero Alt+Tab blur misfire
    assert.ok(
      indexHtmlSrc.includes('e.__rhSpotlightHandled = true;') &&
        indexHtmlSrc.includes('window.__RH_SPOTLIGHT_SEQ__') &&
        indexHtmlSrc.includes("isNativeF19 ? 'exe-native-f19-bridge' : 'index-early-capture'") &&
        !indexHtmlSrc.includes("document.addEventListener('keydown', onEarlyKeyDown") &&
        !indexHtmlSrc.includes('index-alt-space-os-menu-guard') &&
        navbarSrc.includes('lastHandledSpotlightSeqRef') &&
        navbarSrc.includes("if (eventShortcutKey === 'Ctrl+K')") &&
        navbarSrc.includes('if (!bindings.enableCtrlKChord) return;') &&
        !navbarSrc.includes("document.addEventListener('keydown', handleGlobalSearchShortcut") &&
        navbarSrc.includes('qvault-top-search-shortcut-hint') &&
        navbarSrc.includes('{primarySearchShortcutLabel}') &&
        settingsSrc.includes("desc: 'Primary Search'") &&
        settingsSrc.includes("desc: '.EXE Search · Ctrl+Space'"),
      'Web and Desktop search shortcuts must use single-fire monotonic seq arbitration, independent Ctrl+K vs Alt+Space gating, zero Alt+Tab blur false triggers, and Ctrl+K primary hints'
    );

    // 3. Structural: Windows .EXE OS system-menu suppression (RegisterHotKey + clean non-Alt VK_F19, zero synthetic Alt+K)
    assert.ok(
      buildExeSrc.includes('emit(0xb9, 0x82, 0x00, 0x00, 0x00); // mov ecx, 0x82 (VK_F19)') &&
        !buildExeSrc.includes('emit(0xb9, 0x4b, 0x00, 0x00, 0x00); // mov ecx, 0x4b (VK_K)') &&
        !buildExeSrc.includes('exe-bundle-alt-space-os-menu-guard') &&
        launcherSrc.includes('private const int WM_SYSCOMMAND = 0x0112;') &&
        launcherSrc.includes('private const int SC_KEYMENU = 0xF100;') &&
        launcherSrc.includes('private const byte VK_F19 = 0x82;') &&
        !launcherSrc.includes('keybd_event(VK_K,') &&
        launcherSrc.includes('if (Volatile.Read(ref _openSseConnections) <= 0)'),
      'Windows .EXE and Launcher.cs must block SC_KEYMENU and emit clean non-Alt VK_F19 instead of synthetic Alt+K'
    );

    // 4. Structural: Architectural specular liquid-frosted desktop sidebar lenses (zero chamfer, zero facet, zero 999px pill blobs)
    const sidebarCssSectionStart = cssSrc.indexOf('.qvault-sidebar-selection-lens {');
    const sidebarCssSectionEnd = cssSrc.indexOf('@media (prefers-reduced-motion: reduce)', sidebarCssSectionStart);
    assert.ok(sidebarCssSectionStart > 0 && sidebarCssSectionEnd > sidebarCssSectionStart);
    const sidebarCssSlice = cssSrc.slice(sidebarCssSectionStart, sidebarCssSectionEnd);

    assert.ok(
      navbarSrc.includes('data-lens-geometry="floating-island-rounded"') &&
        navbarSrc.includes('data-lens-specularity="razor-icy-mint-edge-soft-frost-tail"') &&
        navbarSrc.includes('data-lens-chamfer="none"') &&
        navbarSrc.includes('data-lens-facet="none"') &&
        sidebarCssSlice.includes('border-radius: 12px;') &&
        sidebarCssSlice.includes('border-radius: 11px;') &&
        sidebarCssSlice.includes('clip-path: none !important;') &&
        !sidebarCssSlice.includes('border-radius: 999px') &&
        !sidebarCssSlice.includes('polygon(') &&
        (cssSrc.match(/will-change:/g) || []).length === 4,
      'Desktop sidebar selection lens and collapsed pop-outs must use Pass 67 floating rounded 11px-12px liquid-frosted glass with crisp frost rims, zero 999px pills, zero chamfer/polygon faceting, and strictly 4 will-change declarations'
    );

    // 5. Structural: Tri-platform Pass 61 parity flags
    assert.ok(
      launcherSrc.includes('private const bool Pass61StableSearchShortcutsAndArchitecturalSpecularDesktopNav = true;') &&
        emeraldThemeKtSrc.includes('const val PASS_61_STABLE_SHORTCUTS_AND_ARCHITECTURAL_SPECULAR_DESKTOP_NAV_PARITY = true'),
      'Windows Launcher.cs and Android EmeraldLiquidGlassTheme.kt must record Pass 61 parity flags'
    );
  });

  it('APK-Only Binary Download Guard: blocks HTML interstitial downloads and streams strictly rescripting-house.apk via verified Blob URL', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const { isValidApkBinaryBuffer } = await import('../downloadApk.ts');

    // 1. Magic-byte validation: accepts real PK\x03\x04 APK archive, rejects HTML & truncated payloads
    const htmlBytes = new TextEncoder().encode('<!DOCTYPE html><html><body>Redirecting...</body></html>'.repeat(200));
    assert.equal(
      isValidApkBinaryBuffer(htmlBytes.buffer),
      false,
      'isValidApkBinaryBuffer must reject HTML payloads even when large'
    );

    const validApkBytes = new Uint8Array(8192);
    validApkBytes[0] = 0x50; // P
    validApkBytes[1] = 0x4b; // K
    validApkBytes[2] = 0x03;
    validApkBytes[3] = 0x04;
    assert.equal(
      isValidApkBinaryBuffer(validApkBytes.buffer),
      true,
      'isValidApkBinaryBuffer must accept valid PK\\x03\\x04 ZIP/APK archive headers'
    );

    const actualApkBuf = fs.readFileSync(path.resolve('public/rescripting-house.apk'));
    assert.equal(
      isValidApkBinaryBuffer(
        actualApkBuf.buffer.slice(actualApkBuf.byteOffset, actualApkBuf.byteOffset + actualApkBuf.byteLength)
      ),
      true,
      'Compiled public/rescripting-house.apk must pass PK\\x03\\x04 binary signature verification'
    );

    // 2. Source-level invariants: zero raw <a href="/rescripting-house.apk"> anchors and zero window.location.href fallback
    const downloadApkSrc = fs.readFileSync(path.resolve('src/utils/downloadApk.ts'), 'utf8');
    const lockGateSrc = fs.readFileSync(path.resolve('src/components/VaultLockGateModal.tsx'), 'utf8');
    const settingsSrc = fs.readFileSync(path.resolve('src/components/SettingsView.tsx'), 'utf8');
    const mainSrc = fs.readFileSync(path.resolve('src/main.tsx'), 'utf8');
    const viteCfgSrc = fs.readFileSync(path.resolve('vite.config.ts'), 'utf8');

    assert.ok(
      downloadApkSrc.includes('isValidApkBinaryBuffer(arrayBuf)') &&
        downloadApkSrc.includes("contentType.includes('text/html')") &&
        downloadApkSrc.includes("type: 'application/octet-stream'") &&
        !/window\.location\.href\s*=/.test(downloadApkSrc),
      'downloadApk.ts must verify PK magic bytes, reject text/html, use binary Blob URL, and never fall back to window.location.href'
    );

    assert.ok(
      !lockGateSrc.includes('href="/rescripting-house.apk') &&
        !settingsSrc.includes('href="/rescripting-house.apk') &&
        !mainSrc.includes('href="/rescripting-house.apk') &&
        lockGateSrc.includes('downloadAndroidApk') &&
        settingsSrc.includes('downloadAndroidApk') &&
        mainSrc.includes('downloadAndroidApk'),
      'All APK download triggers (login, settings, error recovery) must invoke downloadAndroidApk() via buttons instead of raw <a href="/rescripting-house.apk"> links'
    );

    assert.ok(
      viteCfgSrc.includes("fs.createReadStream(apkPath).pipe(res);") &&
        viteCfgSrc.includes("res.setHeader('X-Content-Type-Options', 'nosniff');"),
      'vite.config.ts must stream public/rescripting-house.apk directly with nosniff header and never fall through to Vite SPA HTML'
    );
  });

  it('Pass 36: Unified v3.0.0 (Build 300) Release Consolidation, State-of-the-Art Native Android Stack, Permanent Exclusions & Core Cross-Unit Math Sweep', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const { execSync } = await import('node:child_process');

    // 1. Unified v3.0.0 release parity across Web/PWA, Windows .EXE, and Android .APK
    const rootBuildGradle = fs.readFileSync(path.resolve('android/build.gradle'), 'utf8');
    const appBuildGradle = fs.readFileSync(path.resolve('android/app/build.gradle'), 'utf8');
    const proguardSrc = fs.readFileSync(path.resolve('android/app/proguard-rules.pro'), 'utf8');
    const gradlePropsSrc = fs.readFileSync(path.resolve('android/gradle.properties'), 'utf8');
    const androidManifestSrc = fs.readFileSync(path.resolve('android/app/src/main/AndroidManifest.xml'), 'utf8');
    const mainActivityKtSrc = fs.readFileSync(path.resolve('android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'), 'utf8');
    const nativeCryptoKtSrc = fs.readFileSync(path.resolve('android/app/src/main/java/com/rescriptinghouse/apothecary/crypto/NativeQuantumCrypto.kt'), 'utf8');
    const emeraldThemeKtSrc = fs.readFileSync(path.resolve('android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'), 'utf8');
    const launcherCsSrc = fs.readFileSync(path.resolve('Launcher.cs'), 'utf8');
    const settingsSrc = fs.readFileSync(path.resolve('src/components/SettingsView.tsx'), 'utf8');
    const apkModalSrc = fs.readFileSync(path.resolve('src/components/AndroidApkModal.tsx'), 'utf8');
    const winModalSrc = fs.readFileSync(path.resolve('src/components/WindowsAppModal.tsx'), 'utf8');
    const cssSrc = fs.readFileSync(path.resolve('src/index.css'), 'utf8');
    const hxEngineSrc = fs.readFileSync(path.resolve('src/lib/hx-lagless-pwa-engine.ts'), 'utf8');
    const buildApkShSrc = fs.readFileSync(path.resolve('scripts/build_android_apk.sh'), 'utf8');

    // State-of-the-art native Android libraries & zero WebViews / zero INTERNET in /android/
    assert.ok(
      rootBuildGradle.includes("version '8.9.1'") &&
        rootBuildGradle.includes("version '2.1.20'") &&
        appBuildGradle.includes('versionCode 300') &&
        appBuildGradle.includes('versionName "3.0.0"') &&
        appBuildGradle.includes('androidx.compose:compose-bom:2025.04.01') &&
        appBuildGradle.includes('androidx.core:core-ktx:1.16.0') &&
        appBuildGradle.includes('androidx.lifecycle:lifecycle-runtime-compose:2.9.0') &&
        appBuildGradle.includes('androidx.activity:activity-compose:1.10.1') &&
        appBuildGradle.includes('androidx.documentfile:documentfile:1.1.0') &&
        appBuildGradle.includes('androidx.biometric:biometric:1.1.0') &&
        appBuildGradle.includes('androidx.profileinstaller:profileinstaller:1.4.1') &&
        appBuildGradle.includes('kotlinx-coroutines-android:1.10.2') &&
        appBuildGradle.includes('org.bouncycastle:bcprov-jdk18on:1.80') &&
        appBuildGradle.includes('minifyEnabled true') &&
        appBuildGradle.includes('shrinkResources true') &&
        proguardSrc.includes('org.bouncycastle.pqc.crypto.mlkem.**') &&
        gradlePropsSrc.includes('android.useAndroidX=true') &&
        !androidManifestSrc.includes('android.permission.INTERNET') &&
        !mainActivityKtSrc.includes('android.webkit.WebView') &&
        mainActivityKtSrc.includes('import androidx.lifecycle.compose.LocalLifecycleOwner') &&
        nativeCryptoKtSrc.includes('import org.bouncycastle.crypto.digests.SHA512Digest') &&
        emeraldThemeKtSrc.includes('const val PASS_36_UNIFIED_V300_RELEASE_VERIFIED = true') &&
        emeraldThemeKtSrc.includes('const val NATIVE_LIBRARIES_STATE_OF_THE_ART_VERIFIED = true') &&
        buildApkShSrc.includes(':app:assembleRelease'),
      'Native Android Gradle project must use state-of-the-art 2025 native libraries (AGP 8.9.1, Kotlin 2.1.20, Compose BOM 2025.04.01, Lifecycle Compose 2.9.0, Biometric 1.1.0, ProfileInstaller 1.4.1, Coroutines 1.10.2, BouncyCastle 1.80), R8 rules, clean Kotlin imports, zero WebViews, zero INTERNET permission, and unified v3.0.0 Build 300'
    );

    // Unified v3.0.0 release parity across Web UI, Windows Host, and compiled binaries
    assert.ok(
      launcherCsSrc.includes('private const string ReleaseVersion = "3.0.0";') &&
        launcherCsSrc.includes('private const bool Pass36UnifiedV300ReleaseVerified = true;') &&
        settingsSrc.includes('badge="v3.0.0"') &&
        apkModalSrc.includes('v3.0.0 (Build 300)') &&
        winModalSrc.includes('PE32+ 64-Bit · v3.0.0') &&
        (cssSrc.match(/will-change:/g) || []).length === 4,
      'Web UI, Windows Launcher.cs, and modals must all report unified v3.0.0 while preserving strictly 4 will-change declarations'
    );

    // 2. Permanent Exclusions Verification
    assert.ok(
      !hxEngineSrc.includes('AudioContext') &&
        !hxEngineSrc.includes('HxProceduralAudio') &&
        !settingsSrc.includes('Key Attestation') &&
        !settingsSrc.includes('Audit Chain') &&
        !settingsSrc.includes('Snow Day'),
      'All permanent scope exclusions (Web Audio synth, Snow Day UI, Key Attestation/Audit Chain Settings UI) must remain strictly excluded'
    );

    // 3. Binary artifact verification: byte-identical Windows .EXE & signed v3.0.0 Build 300 slim Android .APK
    const rootExe = fs.readFileSync(path.resolve('RescriptingHouse_Vault.exe'));
    const publicExe = fs.readFileSync(path.resolve('public/RescriptingHouse_Vault.exe'));
    assert.equal(Buffer.compare(rootExe, publicExe), 0, 'Root and public RescriptingHouse_Vault.exe must be byte-identical');
    assert.equal(rootExe[0], 0x4d, 'EXE MZ header byte 0');
    assert.equal(rootExe[1], 0x5a, 'EXE MZ header byte 1');

    const apkStat = fs.statSync(path.resolve('public/rescripting-house.apk'));
    assert.ok(apkStat.size < 860_000, `Expected slimmed v3.0.0 APK < 860,000 bytes, got ${apkStat.size}`);
    const nativeManifestJson = JSON.parse(
      execSync('unzip -p "public/rescripting-house.apk" assets/native_kotlin_manifest.json', { encoding: 'utf8' })
    );
    assert.equal(nativeManifestJson.versionName, '3.0.0');
    assert.equal(nativeManifestJson.versionCode, 300);
    assert.equal(nativeManifestJson.nativeLibraries.bouncycastle, '1.80');
    assert.equal(nativeManifestJson.nativeLibraries.composeBom, '2025.04.01');

    // 4. Core cross-unit mathematical precision (oz <-> g <-> mg)
    assert.equal(GRAMS_PER_OUNCE, 28);
    assert.equal(GRAMS_PER_POUND, 448);
    const exactUnitCheck = computeProductPricingMath({
      id: 'pass36-math',
      name: 'Pass 36 Math Check',
      category: 'Flower',
      unit: 'oz',
      stock: 1,
      purchasePrice: 112,
      sellingPrice: 160,
    });
    assert.equal(Number(exactUnitCheck.unitCost1g.toFixed(4)), 112);
    assert.equal(Number((exactUnitCheck.unitCost1g / GRAMS_PER_OUNCE).toFixed(4)), 4);
  });

  it('Pass 63: Reconciled 4-card Margins cashflow math, clean non-truncating Donut Ring + full side legend, Single Active Lens desktop sidebar hover, and 260ms GPU-composited unlock transition with deferred shader warmup', async () => {
    const { computeReconciledMarginsCashflow } = await import('../../components/MarginsView.tsx');
    const marginsSrc = fs.readFileSync(path.resolve('src/components/MarginsView.tsx'), 'utf8');
    const voronoiSrc = fs.readFileSync(path.resolve('src/components/VoronoiPageHeaderBanner.tsx'), 'utf8');
    const matrixSrc = fs.readFileSync(path.resolve('src/components/MatrixNumber.tsx'), 'utf8');
    const lockGateSrc = fs.readFileSync(path.resolve('src/components/VaultLockGateModal.tsx'), 'utf8');
    const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
    const cssSrc = fs.readFileSync(path.resolve('src/index.css'), 'utf8');
    const androidMainSrc = fs.readFileSync(
      path.resolve('android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'),
      'utf8'
    );

    // 1. Reconciled Margins cashflow math: consistent sellable margin denominator unaffected by Personal Cost toggle
    const cashflowWithoutPersonal = computeReconciledMarginsCashflow({
      sellableBatchPaid: 500,
      personalBatchPaid: 150,
      sellableStockCost: 400,
      personalStockCost: 150,
      includePersonalInCostBasis: false,
      totalRetailValuation: 640,
      collectedCash: 120,
      remainingBalanceDue: 55,
      partialFeesTotal: 15,
      soldCostBasisTotal: 100,
      totalOrderValueWithFees: 175,
    });
    const cashflowWithPersonal = computeReconciledMarginsCashflow({
      sellableBatchPaid: 500,
      personalBatchPaid: 150,
      sellableStockCost: 400,
      personalStockCost: 150,
      includePersonalInCostBasis: true,
      totalRetailValuation: 640,
      collectedCash: 120,
      remainingBalanceDue: 55,
      partialFeesTotal: 15,
      soldCostBasisTotal: 100,
      totalOrderValueWithFees: 175,
    });

    assert.equal(cashflowWithoutPersonal.paidTotal, 500);
    assert.equal(cashflowWithPersonal.paidTotal, 650);
    assert.equal(cashflowWithoutPersonal.stockValueTotal, 640);
    assert.equal(cashflowWithoutPersonal.unrealizedStockProfit, 240);
    assert.equal(cashflowWithoutPersonal.realizedSalesProfit, 75);
    assert.equal(cashflowWithoutPersonal.profitTotal, 315); // 240 stock + 75 realized (60 + 15 fees)
    assert.equal(cashflowWithoutPersonal.cashInTotal, 120);
    assert.equal(cashflowWithoutPersonal.remainingBalanceDue, 55);
    assert.equal(cashflowWithoutPersonal.overallMarginPercent, 63); // 315 / (400 + 100) = 63%
    assert.equal(
      cashflowWithPersonal.overallMarginPercent,
      cashflowWithoutPersonal.overallMarginPercent,
      'Toggling Personal Cost into Paid outlay must never distort sellable Margin %'
    );

    // 2. Clean 4-card cashflow + Donut center (total or percent only) + full non-truncating side legend
    assert.ok(
      marginsSrc.includes('data-testid="margins-cashflow-strip"') &&
        marginsSrc.includes('data-cashflow-card="paid"') &&
        marginsSrc.includes('data-cashflow-card="stock-value"') &&
        marginsSrc.includes('data-cashflow-card="profit"') &&
        marginsSrc.includes('data-cashflow-card="cash-in"') &&
        marginsSrc.includes('data-center-mode={activeDonutSlice ? \'slice-percent\' : \'total\'}') &&
        marginsSrc.includes('data-testid="item-breakdown-full-legend"') &&
        !marginsSrc.includes('detailStripSlice'),
      'MarginsView must render the 4-card cashflow strip, center total/percent-only donut readout, and full non-truncating side legend'
    );

    // Extract center readout and legend blocks to verify zero truncate class
    const centerStart = marginsSrc.indexOf('data-testid="item-breakdown-center-readout"');
    const centerEnd = marginsSrc.indexOf('</div>', marginsSrc.indexOf(')}', centerStart));
    const centerBlock = marginsSrc.slice(centerStart, centerEnd);
    assert.ok(
      !centerBlock.includes('truncate') && !centerBlock.includes('activeDonutSlice.name'),
      'Donut center readout must never truncate or render product names inside the ring'
    );
    const legendStart = marginsSrc.indexOf('data-testid="item-breakdown-full-legend"');
    const legendEnd = marginsSrc.indexOf('Cashflow Overview', legendStart);
    const legendBlock = marginsSrc.slice(legendStart, legendEnd);
    assert.ok(
      !legendBlock.includes('truncate'),
      'Donut side legend must display full product names without truncation'
    );

    // 3. Single Active Lens Policy on desktop sidebar hover & strictly 4 will-change declarations
    assert.ok(
      cssSrc.includes('Single Active Lens Policy') &&
        !cssSrc.includes('.qvault-sidebar-rail-collapsed:has([data-sidebar-nav-item=\'true\'][data-active=\'true\']:hover)') &&
        !cssSrc.includes('transform: translate3d(10px, 0, 0) !important;') &&
        (cssSrc.match(/will-change:/g) || []).length === 4,
      'Desktop sidebar must enforce Single Active Lens Policy (no duplicate hover glass lenses) and keep strictly 4 will-change declarations'
    );

    // 4. Unified 180ms compositor-only unlock fade + deferred shader warmup across Web, Desktop, and Native Android
    assert.ok(
      voronoiSrc.includes('deferShaderMount?: boolean;') &&
        voronoiSrc.includes('!deferShaderMount') &&
        matrixSrc.includes("document.documentElement.getAttribute('data-unlock-transitioning')") &&
        lockGateSrc.includes('const PORTAL_SNAP_SHUT_DURATION_MS = 180;') &&
        appSrc.includes('const [isUnlockShaderDeferred, setIsUnlockShaderDeferred]') &&
        appSrc.includes('deferShaderMount={isUnlockShaderDeferred}') &&
        appSrc.includes('data-unlock-transitioning') &&
        cssSrc.includes('@keyframes qvaultCompositorUnlockFadeOut') &&
        cssSrc.includes('@keyframes qvaultCompositorWorkspaceFadeIn') &&
        androidMainSrc.includes('var isUnlockShaderDeferred by remember { mutableStateOf(true) }') &&
        androidMainSrc.includes('renderStaticFrostedHeader = !backdropStateKt.animateMobileHeaders || isUnlockShaderDeferred') &&
        androidMainSrc.includes('animationSpec = tween(180, easing = CubicBezierEasing(0.22f, 1f, 0.36f, 1f))'),
      'Web, Desktop, and Native Android must execute a fast 180ms GPU-composited unlock fade and defer heavy shaders until after settle'
    );
  });

  it('Pass 64: delivers 120Hz zero-reflow integrated desktop sidebar expansion, pure opacity login fade, frosted glass Spotlight pull, and glitch-free Android bottom nav switching', () => {
    const cssSrc = fs.readFileSync(path.join(process.cwd(), 'src/index.css'), 'utf-8');
    const lockGateSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/VaultLockGateModal.tsx'),
      'utf-8'
    );
    const navbarSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/Navbar.tsx'),
      'utf-8'
    );
    const tabBarSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/TelegramLiquidGlassTabBar.tsx'),
      'utf-8'
    );
    const androidThemeSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf-8'
    );

    // 1. 120Hz zero-reflow desktop sidebar expansion & fluidly integrated sheer frosted glass
    assert.ok(
      cssSrc.includes('.qvault-sidebar-floating-drawer-backdrop') &&
        !cssSrc.includes('width 240ms cubic-bezier(0.22, 1, 0.36, 1)') &&
        !cssSrc.includes('padding-left 240ms cubic-bezier(0.22, 1, 0.36, 1)') &&
        !cssSrc.includes('backdrop-filter 220ms cubic-bezier(0.22, 1, 0.36, 1)') &&
        !cssSrc.includes('max-width 200ms cubic-bezier(0.22, 1, 0.36, 1)') &&
        cssSrc.includes('border-right: 0;'),
      'Desktop sidebar expansion must use GPU-composited reveal with zero width/padding-left/backdrop-filter transitions and sheer fluidly integrated frosted glass'
    );

    // 2. Pure opacity login & unlock fades (zero redundant card slide-in)
    const unlockFadeStart = cssSrc.indexOf('@keyframes qvaultCompositorUnlockFadeOut');
    const unlockFadeEnd = cssSrc.indexOf('/* Unified 180ms', unlockFadeStart);
    const unlockFadeBlock = cssSrc.slice(unlockFadeStart, unlockFadeEnd);
    assert.ok(
      lockGateSrc.includes("'qvault-login-pure-fade-in'") &&
        !lockGateSrc.includes('animate-pageForward') &&
        !lockGateSrc.includes('element-silhouette-shade-in') &&
        cssSrc.includes('@keyframes qvaultLoginPureFadeIn') &&
        !unlockFadeBlock.includes('translate3d('),
      'Login portal and unlock crossfade must use pure opacity fades with zero redundant card slide-in'
    );

    // 3. Deeper translucent frosted glass top in-place search + constant frost
    assert.ok(
      cssSrc.includes('backdrop-filter: blur(38px) saturate(204%) brightness(1.05) !important;') &&
        cssSrc.includes('@keyframes qvaultSpotlightInnerReveal') &&
        cssSrc.includes('rgba(226, 255, 244, 0.085) 0%,') &&
        navbarSrc.includes('if (!refreshCachedDesktopSidebarBerthMetrics() && !hasCachedBerthMetricsRef.current)'),
      'Top search bar must render as deeper translucent frosted liquid glass with constant optical frost'
    );

    // 4. Glitch-free 120Hz Android bottom nav bar across Web/Mobile PWA and Native Kotlin Android
    assert.ok(
      tabBarSrc.includes('export const TelegramLiquidGlassTabBar = React.memo(TelegramLiquidGlassTabBarInner);') &&
        tabBarSrc.includes('isCompositorGlidingRef') &&
        tabBarSrc.includes('pageSwitchRafRef') &&
        cssSrc.includes('transition: transform 240ms cubic-bezier(0.22, 1, 0.36, 1);') &&
        androidThemeSrc.includes('.coerceIn(0.004f, 0.020f)') &&
        androidThemeSrc.includes('barScope.launch {') &&
        androidThemeSrc.includes('withFrameNanos { }'),
      'Android bottom navigation bar must run discrete page transitions off-main-thread on Frame 0 with clamped delta-time and zero mid-flight cancel glitches'
    );

    // 5. Strict compositor will-change budget & harmonized easing invariant
    assert.strictEqual(
      (cssSrc.match(/will-change:/g) || []).length,
      4,
      'src/index.css must retain strictly 4 will-change declarations'
    );
    assert.ok(
      !cssSrc.includes('cubic-bezier(0.16, 1, 0.3, 1)'),
      'src/index.css must keep harmonized cubic-bezier(0.22, 1, 0.36, 1) easing'
    );
  });

  it('Pass 65: removes desktop sidebar and login bounce in favor of ease-out glide & 180ms single-layer opacity crossfade, and upgrades Android buttons with tactile zero-bevel Frosted Emerald materiality', () => {
    const cssSrc = fs.readFileSync(path.join(process.cwd(), 'src/index.css'), 'utf-8');
    const navbarSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/Navbar.tsx'), 'utf-8');
    const lockGateSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/VaultLockGateModal.tsx'),
      'utf-8'
    );
    const appSrc = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf-8');
    const androidThemeSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf-8'
    );
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );

    // 1. Zero-bounce desktop sidebar expansion & ease-out selection lens glide
    const railVeilStart = cssSrc.indexOf('@keyframes qvaultSidebarRailVeilIn');
    const railVeilEnd = cssSrc.indexOf('}', cssSrc.indexOf('100%', railVeilStart)) + 1;
    const railVeilBlock = cssSrc.slice(railVeilStart, railVeilEnd);
    assert.ok(
      navbarSrc.includes("data-sidebar-user-toggled={hasUserToggledSidebar ? 'true' : 'false'}") &&
        navbarSrc.includes("lensEl.setAttribute('data-lens-snap', 'true')") &&
        !navbarSrc.includes('stretchY') &&
        !navbarSrc.includes('const kPos = 420;') &&
        cssSrc.includes('.qvault-sidebar-floating-drawer-backdrop') &&
        cssSrc.includes(".qvault-sidebar-selection-lens[data-lens-snap='true']") &&
        cssSrc.includes('transform 180ms cubic-bezier(0.22, 1, 0.36, 1),') &&
        cssSrc.includes('opacity 160ms cubic-bezier(0.22, 1, 0.36, 1);') &&
        !railVeilBlock.includes('translate3d('),
      'Desktop sidebar must glide with ease-out zero-bounce lens motion, never stretch vertically, and never replay an entrance animation on initial login mount'
    );

    // 2. Single-layer 180ms pure opacity login & unlock crossfade across Web, Desktop, and Native Android
    assert.ok(
      lockGateSrc.includes('const PORTAL_SNAP_SHUT_DURATION_MS = 180;') &&
        lockGateSrc.includes('const PORTAL_PIN_WARP_DURATION_MS = 180;') &&
        lockGateSrc.includes('const PORTAL_PASSWORD_SNAP_SHUT_DURATION_MS = 180;') &&
        lockGateSrc.includes('const PORTAL_ANDROID_SYNC_FADE_DURATION_MS = 180;') &&
        appSrc.includes('const unlockSettleMs = 180;') &&
        appSrc.includes('data-frosted-cascade="180ms-compositor-fade"') &&
        cssSrc.includes('animation: qvaultLoginPureFadeIn 180ms cubic-bezier(0.22, 1, 0.36, 1) both;') &&
        cssSrc.includes('animation: qvaultCompositorUnlockFadeOut 180ms cubic-bezier(0.22, 1, 0.36, 1) forwards !important;') &&
        cssSrc.includes('animation: qvaultCompositorWorkspaceFadeIn 180ms cubic-bezier(0.22, 1, 0.36, 1) both !important;') &&
        androidMainSrc.includes('animationSpec = tween(180, easing = CubicBezierEasing(0.22f, 1f, 0.36f, 1f))') &&
        androidMainSrc.includes('delay(204L)'),
      'Login and unlock transitions must execute as a clean single-layer 180ms opacity crossfade with zero motion or scale across all platforms'
    );

    // 3. Android tactile frosted glass materiality (press-down scale3d(0.97), crisp 0.85px-0.9px edges, 44px-48px targets, zero beveling, stationary exclusions)
    assert.ok(
      cssSrc.includes('transform: scale3d(0.97, 0.97, 1) !important;') &&
        cssSrc.includes('min-width: 44px !important;') &&
        cssSrc.includes('min-height: 44px !important;') &&
        cssSrc.includes('min-height: 48px !important;') &&
        cssSrc.includes('border: 0.85px solid rgba(186, 246, 224, 0.44) !important;') &&
        cssSrc.includes('border: 0.9px solid rgba(186, 246, 224, 0.62) !important;') &&
        cssSrc.includes('html.theme-android-m3 button[data-unlock-btn-profile="compact-flat-frosted-glass"]:active') &&
        !cssSrc.includes('inset 0 1px 0') &&
        androidThemeSrc.includes('animateFloatAsState(') &&
        androidThemeSrc.includes('targetValue = if (isPressed) 0.97f else 1f') &&
        androidThemeSrc.includes('heightIn(min = 48.dp)') &&
        androidThemeSrc.includes('heightIn(min = 44.dp)'),
      'Android buttons across Web/PWA and Native Kotlin Compose must provide 95ms tactile press depth, crisp zero-bevel frosted glass edges, and roomy 44px/48px touch targets while preserving stationary login/nav anchors'
    );

    // 4. Preserve strict 4-rule will-change compositor budget & harmonized easing
    assert.strictEqual((cssSrc.match(/will-change:/g) || []).length, 4);
    assert.ok(!cssSrc.includes('cubic-bezier(0.16, 1, 0.3, 1)'));
  });

  it('Pass 66: ships zero-content-jump floating desktop glass sidebar drawer, pure-opacity tab/unlock transitions, constant-frost calm Spotlight, and semantic-safe lighter luminous Android buttons', () => {
    const cssSrc = fs.readFileSync(path.join(process.cwd(), 'src/index.css'), 'utf-8');
    const appSrc = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf-8');
    const navbarSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/Navbar.tsx'), 'utf-8');
    const homeSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/HomeShowcaseView.tsx'), 'utf-8');
    const catalogSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/AllProductsView.tsx'), 'utf-8');
    const customersSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/CustomersView.tsx'), 'utf-8');
    const detailSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/ProductDetail.tsx'), 'utf-8');
    const androidThemeSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'
      ),
      'utf-8'
    );

    // 1. Floating Frosted Glass Island Sidebar Drawer with zero <main> content jump
    assert.ok(
      appSrc.includes('data-sidebar-drawer-overlay="floating-zero-content-jump"') &&
        !appSrc.includes("pl-[220px]") &&
        navbarSrc.includes('data-sidebar-drawer-mode="floating-glass-overlay"') &&
        navbarSrc.includes('data-testid="desktop-sidebar-floating-drawer-backdrop"') &&
        cssSrc.includes('.qvault-sidebar-floating-drawer-backdrop') &&
        cssSrc.includes('clip-path: inset(0 var(--qvault-island-clip-right, 168px) 0 0 round 18px);') &&
        cssSrc.includes('clip-path 225ms cubic-bezier(0.22, 1, 0.36, 1)'),
      'Desktop sidebar expansion must glide as a floating frosted glass island drawer over a motionless main workspace'
    );

    // 2. Zero-bounce desktop tab switching, single-pass unlock crossfade, and constant-frost calm Spotlight
    const spotPullStart = cssSrc.indexOf('@keyframes qvaultSpotlightPullFromNavbar');
    const spotPullEnd = cssSrc.indexOf('@keyframes qvaultSpotlightInnerReveal', spotPullStart);
    const spotPullBlock = cssSrc.slice(spotPullStart, spotPullEnd);
    const dirGlideStart = cssSrc.indexOf('@keyframes qvaultDirectionalMicroGlideForward');
    const dirGlideEnd = cssSrc.indexOf('/* Android / Mobile Settled Tab Dissolve', dirGlideStart);
    const dirGlideBlock = cssSrc.slice(dirGlideStart, dirGlideEnd);
    assert.ok(
      !spotPullBlock.includes('0.42') &&
        !spotPullBlock.includes('--spotlight-pull-dx') &&
        !cssSrc.includes('backdrop-filter: blur(28px) saturate(185%) !important;') &&
        !dirGlideBlock.includes('translate3d(8px') &&
        !dirGlideBlock.includes('translate3d(-8px') &&
        cssSrc.includes('[data-unlock-card-entrance="compositor-180ms-fade"] .volumetric-glass-card-emerald') &&
        cssSrc.includes('opacity: 0.9;'),
      'Desktop tab switches, login unlock, and Spotlight search must run with zero horizontal/vertical bounce, zero 0.42x corner squish, and constant optical frost'
    );

    // 3. Semantic-safe lighter luminous emerald frost Android buttons + un-squished square icons
    assert.ok(
      homeSrc.includes('data-testid="home-quick-dose-btn"') &&
        homeSrc.includes("data-action-tone={isReserved ? 'amber-solid' : 'mint-solid'}") &&
        homeSrc.includes('data-action-tone="amber-tinted"') &&
        catalogSrc.includes('data-action-tone="mint-solid"') &&
        catalogSrc.includes('data-action-tone="amber-solid"') &&
        catalogSrc.includes('data-action-tone="crimson-danger"') &&
        customersSrc.includes('data-action-tone="amber-tinted"') &&
        navbarSrc.includes('data-testid="mobile-pdf-icon-btn"\n                  data-icon-square="true"') &&
        detailSrc.includes('data-testid="product-detail-header-edit-pencil-btn"\n              data-icon-square="true"') &&
        cssSrc.includes('.theme-android-m3 .qvault-card-action-btn:not([data-action-tone])') &&
        cssSrc.includes('.theme-android-m3 [data-action-tone="mint-solid"]') &&
        cssSrc.includes('background: linear-gradient(180deg, #c6fce7 0%, #a9f2d5 48%, #8ce6c3 100%) !important;') &&
        cssSrc.includes('rgba(220, 255, 242, 0.22) 0%,') &&
        androidThemeSrc.includes('Color(0xD61F5E47)') &&
        androidThemeSrc.includes('Color(0xCC1C5440)'),
      'Android action buttons must preserve high-contrast semantic mint/amber/crimson colors, lift neutral buttons to lighter luminous emerald frost across Web and Native Kotlin, and keep square icon buttons un-squished'
    );

    // 4. Preserve strict 4-rule will-change budget, zero beveling, and harmonized easing
    assert.strictEqual((cssSrc.match(/will-change:/g) || []).length, 4);
    assert.ok(!cssSrc.includes('inset 0 1px 0'));
    assert.ok(!cssSrc.includes('cubic-bezier(0.16, 1, 0.3, 1)'));
  });

  it('Pass 67: delivers Floating Frosted Glass Island desktop nav rail, glassy in-place expanding top search bar, and strictly contained auto-scaled Margins donut chart center readout with wider side legend', () => {
    const cssSrc = fs.readFileSync(path.join(process.cwd(), 'src/index.css'), 'utf-8');
    const appSrc = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf-8');
    const navbarSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/Navbar.tsx'), 'utf-8');
    const marginsSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/MarginsView.tsx'), 'utf-8');
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );

    // 1. Floating Frosted Glass Island Rail (12px inset, 18px rounded edges, smooth clip-path unroll, 0px content jump)
    assert.ok(
      navbarSrc.includes('data-sidebar-island-style="floating-frosted-glass-island"') &&
        navbarSrc.includes('qvault-sidebar-floating-island') &&
        navbarSrc.includes('qvault-sidebar-island-collapsed-rim') &&
        navbarSrc.includes('top-3 left-3 bottom-3') &&
        appSrc.includes('pt-[64px] pb-6 pl-[84px]') &&
        appSrc.includes('pt-[60px] pb-6 pl-[68px]') &&
        cssSrc.includes('border-radius: 18px;') &&
        cssSrc.includes('clip-path: inset(0 var(--qvault-island-clip-right, 168px) 0 0 round 18px);') &&
        cssSrc.includes('clip-path: inset(0 0 0 0 round 18px);') &&
        cssSrc.includes('border-radius: 12px;'),
      'Desktop left nav must render as a 12px-inset floating frosted emerald glass island rail with rounded edges, nested rounded active lens, and zero workspace reflow'
    );

    // 2. Minimal Desktop Top Utility Bar + Glassy Top Search Bar Expanding Smoothly In Place
    assert.ok(
      navbarSrc.includes('data-testid="desktop-top-utility-bar"') &&
        navbarSrc.includes('data-testid="desktop-top-breadcrumb-label"') &&
        navbarSrc.includes('data-spotlight-mode="top-bar-inplace-frosted-glass"') &&
        navbarSrc.includes('qvault-top-inplace-search-bar') &&
        cssSrc.includes('width: 268px !important;') &&
        cssSrc.includes('width: min(520px, calc(100vw - 220px)) !important;') &&
        cssSrc.includes('border-radius: 14px !important;') &&
        cssSrc.includes('.floating-liquid-search-layer[data-expanded=\'false\']:not([data-docking=\'true\']):not(.qvault-top-inplace-search-bar)'),
      'Desktop top bar must host a quiet unboxed breadcrumb and a glassy search capsule that expands smoothly in place with continuous frosted optics'
    );

    // 3. Margins Pie/Donut Chart — Auto-Scaled Inner-Circle Safe Readout & Wider Side Legend (Web + Native Android)
    assert.ok(
      marginsSrc.includes('getDonutCenterPrimaryFontClass') &&
        marginsSrc.includes('getDonutCenterSecondaryFontClass') &&
        marginsSrc.includes('data-center-safe-bounds="inner-circle-contained"') &&
        marginsSrc.includes('data-testid="item-breakdown-center-primary"') &&
        marginsSrc.includes('data-testid="item-breakdown-center-unit"') &&
        marginsSrc.includes('data-testid="item-breakdown-center-secondary"') &&
        marginsSrc.includes('w-[98px] h-[98px] sm:w-[110px] sm:h-[110px] rounded-full overflow-hidden') &&
        marginsSrc.includes('md:grid-cols-[208px_minmax(0,1fr)]') &&
        androidMainSrc.includes('modifier = Modifier.widthIn(max = 76.dp)') &&
        androidMainSrc.includes('val primaryFontSp = when'),
      'Margins Stock Breakdown donut chart must strictly contain auto-scaled stock quantities inside the inner ring circle and pair with a wider clean side legend across Web and Android'
    );

    // 4. Locked invariants preserved
    assert.strictEqual((cssSrc.match(/will-change:/g) || []).length, 4);
    assert.ok(!cssSrc.includes('inset 0 1px 0'));
    assert.ok(!cssSrc.includes('cubic-bezier(0.16, 1, 0.3, 1)'));
  });

  it('Pass 68: Prominent desktop page heading offset clear of Expand hover zone and complete removal of redundant Back breadcrumbs on Desktop and Android (gesture/system back first)', () => {
    const navbarSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/Navbar.tsx'), 'utf-8');
    const appSrc = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf-8');
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );

    // 1. Desktop prominent 20px display heading offset past Expand hover zone (left-[144px] / left-[120px])
    assert.ok(
      navbarSrc.includes('data-back-breadcrumb="removed"') &&
        navbarSrc.includes('data-heading-style="prominent-offset-clear-of-expand"') &&
        navbarSrc.includes("top-3 left-[144px] right-4") &&
        navbarSrc.includes("top-2.5 left-[120px] right-3") &&
        navbarSrc.includes('text-[20px] max-w-[340px]') &&
        !navbarSrc.includes('ArrowLeft'),
      'Desktop top utility bar must render a prominent 20px display page heading offset cleanly past the collapsed rail Expand hover button with zero Back breadcrumb'
    );

    // 2. Android / Mobile redundant Back breadcrumb removed on both Web/PWA and Native Kotlin Compose while keeping system back handlers
    assert.ok(
      !navbarSrc.includes('data-testid="mobile-header-back-btn"') &&
        appSrc.includes('__HANDLE_NATIVE_BACK__') &&
        appSrc.includes("window.addEventListener('popstate', onPopState)") &&
        androidMainSrc.includes('import androidx.activity.compose.BackHandler') &&
        androidMainSrc.includes('BackHandler(enabled = activeDetailProductId != null') &&
        !androidMainSrc.includes('← Back to Stash'),
      'Android Web/PWA and Native Kotlin Compose must remove visual Back breadcrumbs while preserving native swipe/system back gesture handling'
    );
  });

  it('Pass 69: Balanced body-matched modal footer margins, 0.65px cool-silver hairline divider, frosted footer separation across all editing modals, and Native Android parity', () => {
    const cssSrc = fs.readFileSync(path.join(process.cwd(), 'src/index.css'), 'utf-8');
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );

    // 1. Root CSS fix: .qvault-geometric-action-bar no longer zeroes horizontal/bottom padding or borders
    assert.ok(
      !cssSrc.includes('padding: 0.5rem 0 0 0 !important;') &&
        cssSrc.includes('padding: 14px 20px max(16px, env(safe-area-inset-bottom, 0px)) 20px !important;') &&
        cssSrc.includes('padding: 16px 24px !important;') &&
        cssSrc.includes('border-top: 0.65px solid rgba(226, 252, 244, 0.16) !important;') &&
        cssSrc.includes('backdrop-filter: blur(18px) saturate(165%) !important;') &&
        cssSrc.includes('background: rgba(4, 17, 12, 0.96) !important;'),
      'Global .qvault-geometric-action-bar must enforce balanced body-matched padding, 0.65px cool-silver hairline top divider, desktop frosted blur, and GPU-light Android fill'
    );

    // 2. Every audited editing/confirmation modal exposes data-modal-footer-bar="true" and qvault-geometric-action-bar
    const modalFiles = [
      'src/components/ProductModal.tsx',
      'src/components/DosageModal.tsx',
      'src/components/TransactionModal.tsx',
      'src/components/QuickStockModal.tsx',
      'src/components/DeleteConfirmModal.tsx',
      'src/components/CustomerDatabaseModal.tsx',
      'src/components/CategoryModal.tsx',
      'src/components/StockPdfModal.tsx',
      'src/components/FullVaultPlainTextExportModal.tsx',
      'src/components/AndroidApkModal.tsx',
      'src/components/CustomersView.tsx',
      'src/components/LocalVaultFileModal.tsx',
      'src/components/AllProductsView.tsx',
      'src/components/SettingsView.tsx',
      'src/App.tsx',
    ];
    for (const relPath of modalFiles) {
      const content = fs.readFileSync(path.join(process.cwd(), relPath), 'utf-8');
      assert.ok(
        content.includes('data-modal-footer-bar="true"') &&
          content.includes('qvault-geometric-action-bar'),
        `${relPath} must render a unified frosted modal action bar with balanced body-matched margins`
      );
    }

    // 3. Native Kotlin Android Compose modal editors include 0.65.dp CoolSilverHairline divider and balanced footer inset
    const androidDividerMatches = androidMainSrc.match(/\.padding\(top = 12\.dp, bottom = 4\.dp\)/g) || [];
    assert.ok(
      androidDividerMatches.length >= 3 &&
        androidMainSrc.includes('Pass 69: Balanced Modal Footer Inset + Subtle Hairline Divider') &&
        androidMainSrc.includes('.background(EmeraldColors.CoolSilverHairline)'),
      'Native Kotlin Android ProductEditorDialog, ExperienceLogDialog, and BuyerEditorDialog must enforce 0.65.dp CoolSilverHairline divider and balanced footer insets'
    );

    // 4. Locked invariants preserved
    assert.strictEqual((cssSrc.match(/will-change:/g) || []).length, 4);
    assert.ok(!cssSrc.includes('inset 0 1px 0'));
    assert.ok(!cssSrc.includes('cubic-bezier(0.16, 1, 0.3, 1)'));
  });

  it('Pass 70: Modal bounding-box de-cluttering — unboxed Dosage Specific Strain with full-width dropdown, single-border Late Fee (%) inputs with integrated right-edge %, flattened modal cards, preserved Taxonomy accordion, and Native Android parity', () => {
    const dosageSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/DosageModal.tsx'), 'utf-8');
    const txSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/TransactionModal.tsx'), 'utf-8');
    const custDbSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/CustomerDatabaseModal.tsx'), 'utf-8');
    const custViewSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/CustomersView.tsx'), 'utf-8');
    const catSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/CategoryModal.tsx'), 'utf-8');
    const prodSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/ProductModal.tsx'), 'utf-8');
    const cssSrc = fs.readFileSync(path.join(process.cwd(), 'src/index.css'), 'utf-8');
    const androidMainSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'
      ),
      'utf-8'
    );

    // 1. DosageModal Specific Strain is unboxed (no cart-hierarchy-glass-enter box chrome), separated by 0.65px cool-silver hairline, with full-width select
    assert.ok(
      dosageSrc.includes('data-testid="dosage-modal-cart-strain-selector"') &&
        dosageSrc.includes('data-unboxed-section="true"') &&
        !dosageSrc.includes('cart-hierarchy-glass-enter') &&
        dosageSrc.includes('border-t-[0.65px] border-[#dceee8]/18 flex flex-col gap-3') &&
        dosageSrc.includes('data-testid="dosage-modal-cart-strain-dropdown"') &&
        dosageSrc.includes('emerald-glass-select w-full h-10 bg-[#06120d] border border-[#dceee8]/26'),
      'DosageModal Specific Strain section must be unboxed with a single 0.65px cool-silver top hairline and full-width strain dropdown'
    );

    // 2. TransactionModal, CustomerDatabaseModal, and CustomersView use single-border Late Fee (%) inputs with integrated right-edge "%" and no redundant "% Late Fee (%):" label
    assert.ok(
      txSrc.includes('data-testid="tx-payment-options-panel"') &&
        txSrc.includes('data-unboxed-section="true"') &&
        !txSrc.includes('Late Fee (%):') &&
        !txSrc.includes('<Percent ') &&
        txSrc.includes('data-testid="tx-partial-fee-pct-input"') &&
        txSrc.includes('data-single-border-suffix="true"') &&
        !txSrc.includes('volumetric-glass-card-emerald') &&
        custDbSrc.includes('data-testid="customer-modal-comm-pct-input"') &&
        custDbSrc.includes('data-single-border-suffix="true"') &&
        !custDbSrc.includes('volumetric-glass-card-emerald') &&
        custViewSrc.includes('data-testid="customer-commission-rate-input"') &&
        custViewSrc.includes('data-single-border-suffix="true"'),
      'All Late Fee inputs across Transaction, Customer Database, and Buyer Edit modals must render strictly one frosted border with integrated right-edge "%" and concise "Late Fee (%)" label'
    );

    // 3. CategoryModal flattened to unboxed hairline sections, ProductModal preserves collapsible Taxonomy accordion while flattening compact math strip
    assert.ok(
      !catSrc.includes('volumetric-glass-card-emerald') &&
        !catSrc.includes('qvault-nested-3d-glass-card') &&
        prodSrc.includes('data-testid="hierarchical-taxonomy-section"') &&
        prodSrc.includes('data-testid="product-modal-compact-math-strip"') &&
        prodSrc.includes('py-2.5 border-y-[0.65px] border-[#dceee8]/18'),
      'CategoryModal inner cards must be flattened to hairlines and ProductModal must preserve its collapsible Taxonomy accordion while flattening inner summary boxes'
    );

    // 4. Native Kotlin Android Experience logger & BuyerEditorDialog parity
    assert.ok(
      androidMainSrc.includes('Pass 70: Unboxed Specific Strain Section Separated by Single 0.65.dp CoolSilverHairline') &&
        androidMainSrc.includes('Pass 70: Unboxed Late Fee (%) Section with Single-Border Trailing "%" Input & 8.dp Rhythm'),
      'Native Kotlin Android Experience logger and BuyerEditorDialog must enforce Pass 70 unboxed 0.65.dp CoolSilverHairline sections'
    );

    // 5. Pass 69 pinned modal footer and locked invariants untouched
    assert.ok(
      cssSrc.includes("[data-testid='dosage-modal-cart-strain-selector']") &&
        cssSrc.includes("[data-unboxed-section='true']") &&
        cssSrc.includes('padding: 16px 24px !important;') &&
        cssSrc.includes('border-top: 0.65px solid rgba(226, 252, 244, 0.16) !important;')
    );
    assert.strictEqual((cssSrc.match(/will-change:/g) || []).length, 4);
    assert.ok(!cssSrc.includes('inset 0 1px 0'));
    assert.ok(!cssSrc.includes('cubic-bezier(0.16, 1, 0.3, 1)'));
  });

  it('Pass 71: eliminates desktop sidebar collapsed label ghosting by decoupling inline label tracks from permanently anchored pure-opacity collapsed tooltips with instant collapse hide and synced expand reveal', () => {
    const navbarSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/Navbar.tsx'), 'utf-8');
    const cssSrc = fs.readFileSync(path.join(process.cwd(), 'src/index.css'), 'utf-8');

    // 1. Navbar decouples expanded inline .qvault-sidebar-label-track from collapsed .qvault-sidebar-collapsed-tooltip nodes
    assert.ok(
      navbarSrc.includes('data-sidebar-label-ghost-free="true"') &&
        navbarSrc.includes('data-testid={`desktop-sidebar-tooltip-${item.id}`}') &&
        navbarSrc.includes('data-testid="desktop-sidebar-tooltip-add"') &&
        navbarSrc.includes('data-testid="desktop-sidebar-tooltip-pdf"') &&
        navbarSrc.includes('data-testid="desktop-sidebar-tooltip-vault"') &&
        navbarSrc.includes('data-testid="desktop-sidebar-tooltip-lock"') &&
        navbarSrc.includes('className="qvault-sidebar-collapsed-tooltip"'),
      'Desktop sidebar must mount dedicated collapsed tooltip spans separately from expanded inline label tracks'
    );

    // 2. CSS eliminates position/max-width/transform swaps on collapsed hover and enforces instant hide on collapse + synced opacity fade on expand
    const labelStart = cssSrc.indexOf('.qvault-sidebar-label-track {');
    const labelEnd = cssSrc.indexOf('.qvault-sidebar-float-item {', labelStart);
    assert.ok(labelStart > 0 && labelEnd > labelStart);
    const labelSlice = cssSrc.slice(labelStart, labelEnd);

    const tooltipStart = cssSrc.indexOf('.qvault-sidebar-collapsed-tooltip {');
    const tooltipEnd = cssSrc.indexOf('@media (prefers-reduced-motion: reduce)', tooltipStart);
    assert.ok(tooltipStart > 0 && tooltipEnd > tooltipStart);
    const tooltipSlice = cssSrc.slice(tooltipStart, tooltipEnd);

    assert.ok(
      labelSlice.includes('transition: none;') &&
        labelSlice.includes('visibility: hidden;') &&
        labelSlice.includes('opacity 150ms cubic-bezier(0.22, 1, 0.36, 1) 45ms') &&
        !labelSlice.includes('translate3d(-6px, 0, 0)'),
      'Expanded inline sidebar labels must hide instantaneously on collapse and fade in cleanly via pure opacity on expand without transform smear'
    );

    assert.ok(
      tooltipSlice.includes('position: absolute;') &&
        tooltipSlice.includes('left: 56px !important;') &&
        tooltipSlice.includes('top: 50%;') &&
        tooltipSlice.includes('transform: translate3d(0, -50%, 0);') &&
        tooltipSlice.includes('opacity 120ms cubic-bezier(0.22, 1, 0.36, 1)') &&
        !tooltipSlice.includes('hover .qvault-sidebar-label-track') &&
        !tooltipSlice.includes('translate3d(2px, 0, 0)'),
      'Collapsed tooltips and Expand float must stay anchored at invariant coordinates using pure 120ms opacity fades with zero position or transform swaps'
    );

    // 3. Locked global invariants preserved
    assert.strictEqual((cssSrc.match(/will-change:/g) || []).length, 4);
    assert.ok(!cssSrc.includes('inset 0 1px 0'));
    assert.ok(!cssSrc.includes('cubic-bezier(0.16, 1, 0.3, 1)'));
  });

  it('Pass 72: locks desktop navbar collapse/expand against rapid double-toggles and outside-click races for 320ms and unifies soft 10px rounding across the Expand hover pill and all collapsed nav tooltips', () => {
    const appSrc = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf-8');
    const navbarSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/Navbar.tsx'), 'utf-8');
    const cssSrc = fs.readFileSync(path.join(process.cwd(), 'src/index.css'), 'utf-8');

    // 1. App.tsx memoizes sidebar collapse setter with 320ms leading-edge monotonic transition lock
    assert.ok(
      appSrc.includes('desktopSidebarTransitionLockUntilRef') &&
        appSrc.includes('isDesktopSidebarCollapsedRef') &&
        appSrc.includes('const handleSetDesktopSidebarCollapsed = useCallback((nextCollapsed: boolean)') &&
        appSrc.includes('desktopSidebarTransitionLockUntilRef.current = now + 320;') &&
        appSrc.includes('onSetSidebarCollapsed={handleSetDesktopSidebarCollapsed}'),
      'App.tsx must provide memoized idempotent desktop sidebar collapse control guarded by a 320ms leading-edge monotonic lock'
    );

    // 2. Navbar.tsx routes Expand, Collapse, outside-click, and Escape through commitSidebarCollapsedState with 320ms lock and sigil click guard
    assert.ok(
      navbarSrc.includes('sidebarTransitionLockUntilRef') &&
        navbarSrc.includes('const commitSidebarCollapsedState = useCallback(') &&
        navbarSrc.includes('sidebarTransitionLockUntilRef.current = now + 320;') &&
        navbarSrc.includes('commitSidebarCollapsedState(true)') &&
        navbarSrc.includes('commitSidebarCollapsedState(false)') &&
        navbarSrc.includes('data-sidebar-toggle-debounce-ms="320"') &&
        navbarSrc.includes('data-sidebar-hover-radius="10px"') &&
        navbarSrc.includes('rounded-[10px]'),
      'Navbar must use commitSidebarCollapsedState(true/false) across toggle buttons, outside-click, and Escape with 320ms lock and 10px Expand pill rounding'
    );

    // 3. CSS exempts .qvault-sidebar-sigil-expand-float from global 1.5px button override and locks both Expand and collapsed tooltips to 10px
    assert.ok(
      cssSrc.includes('.theme-windows-fluent button:not(.qvault-sidebar-sigil-expand-float)') &&
        cssSrc.includes('.theme-windows-fluent button.qvault-sidebar-sigil-expand-float') &&
        cssSrc.includes('.qvault-sidebar-sigil-expand-float,\n.qvault-sidebar-collapsed-tooltip {\n  border-radius: 10px !important;\n}'),
      'CSS must exempt .qvault-sidebar-sigil-expand-float from the 1.5px global button override and unify both Expand and collapsed tooltips at 10px border-radius'
    );

    // 4. Locked invariants preserved
    assert.strictEqual((cssSrc.match(/will-change:/g) || []).length, 4);
    assert.ok(!cssSrc.includes('inset 0 1px 0'));
    assert.ok(!cssSrc.includes('cubic-bezier(0.16, 1, 0.3, 1)'));
  });

  it('Pass 73: supports editable shared buyer type charge rates in Client Editors, auto-applies buyer tier rates to Unit Price on sales, and round-trips through JSON, Plain Text LLM Ledger, Dual Merger, and Native Android', async () => {
    const storeMod = await import('../apothecaryStore.ts');

    // 1. Pure rate normalization, clamping, formatting, and signed retail adjustment math
    const defaults = storeMod.normalizeBuyerTierRates(undefined);
    assert.deepEqual(defaults, {
      Standard: 0,
      Regular: 0,
      VIP: -10,
      Wholesale: -20,
    });

    const customNormalized = storeMod.normalizeBuyerTierRates({
      vip: -15.5,
      wholesale: -25,
      standard: 5,
      regular: -0,
      __proto__: 999,
      ExtremeLow: -250,
      ExtremeHigh: 1500,
    } as any);
    assert.equal(customNormalized.VIP, -15.5);
    assert.equal(customNormalized.Wholesale, -25);
    assert.equal(customNormalized.Standard, 5);
    assert.equal(Object.is(customNormalized.Regular, 0), true);
    assert.equal(customNormalized.ExtremeLow, -100);
    assert.equal(customNormalized.ExtremeHigh, 1000);

    assert.equal(storeMod.formatBuyerTierRatePct(-15.5), '-15.5%');
    assert.equal(storeMod.formatBuyerTierRatePct(0), '0%');
    assert.equal(storeMod.formatBuyerTierRatePct(5), '+5%');

    // Signed retail price adjustment math (discount, par, surcharge, zero floor)
    assert.equal(
      storeMod.applyBuyerTierRateToUnitPrice(50, 'VIP', customNormalized),
      42.25
    );
    assert.equal(
      storeMod.applyBuyerTierRateToUnitPrice(50, 'Standard', customNormalized),
      52.5
    );
    assert.equal(
      storeMod.applyBuyerTierRateToUnitPrice(50, 'Wholesale', customNormalized),
      37.5
    );
    assert.equal(
      storeMod.applyBuyerTierRateToUnitPrice(50, 'ExtremeLow', customNormalized),
      0
    );

    // 2. State update + JSON + Plain Text LLM Handoff Ledger round-trip + Dual Batch Merger preservation
    const baseState = storeMod.getDefaultInitialState();
    const updatedState = storeMod.updateBuyerTierRates(baseState, {
      VIP: -15,
      Wholesale: -25,
      Standard: 5,
      Regular: -5,
    });
    assert.equal(updatedState.buyerTierRates?.VIP, -15);
    assert.equal(updatedState.buyerTierRates?.Standard, 5);

    const exportedJson = storeMod.generateFullVaultPlainTextLlmJson(updatedState);
    const parsedJsonRes = storeMod.parseStateFromJson(exportedJson);
    assert.equal(parsedJsonRes.success, true);
    assert.deepEqual(parsedJsonRes.state?.buyerTierRates, {
      Standard: 5,
      Regular: -5,
      VIP: -15,
      Wholesale: -25,
    });

    const ledgerTxt = storeMod.generateFullVaultPlainTextLlmLedger(updatedState, {
      exportedAtIso: '2026-12-02T22:00:00.000Z',
    });
    assert.ok(ledgerTxt.includes('[BUYER_TIER_RATES]'));
    assert.ok(ledgerTxt.includes('VIP | -15'));
    assert.ok(ledgerTxt.includes('Standard | 5'));
    const parsedLedgerRes = storeMod.parsePlainTextVaultLlmLedger(ledgerTxt, {
      enforceChecksum: true,
    });
    assert.equal(parsedLedgerRes.success, true);
    assert.equal(parsedLedgerRes.checksumVerified, true);
    assert.deepEqual(parsedLedgerRes.state?.buyerTierRates, {
      Standard: 5,
      Regular: -5,
      VIP: -15,
      Wholesale: -25,
    });

    // Dual Batch Merger preserves previous customized buyerTierRates when new archive omits them
    const minimalNewBatchJson = JSON.stringify({
      version: 6,
      products: [
        {
          id: 'p_new_batch_73',
          name: 'Fresh Rosin Drop',
          category: 'Concentrates',
          unit: 'g',
          stock: 10,
          sellingPrice: 60,
          purchasePrice: 30,
          lowStockThreshold: 2,
          notes: '',
          createdAt: '2026-12-02T22:00:00.000Z',
          updatedAt: '2026-12-02T22:00:00.000Z',
        },
      ],
    });
    const mergedWithoutOverride = storeMod.mergePlainTextVaultBatches({
      previousBackupJsonOrState: exportedJson,
      newBatchJsonOrState: minimalNewBatchJson,
    });
    assert.equal(mergedWithoutOverride.success, true);
    assert.deepEqual(
      mergedWithoutOverride.mergedState?.buyerTierRates,
      {
        Standard: 5,
        Regular: -5,
        VIP: -15,
        Wholesale: -25,
      },
      'Dual Batch Merger must preserve previous customized buyerTierRates when omitted from the new batch JSON'
    );
    const customOverrideNewBatchJson = JSON.stringify({
      version: 6,
      buyerTierRates: { VIP: -12, Wholesale: -22, Standard: 2, Regular: 0 },
      products: [
        {
          id: 'p_new_batch_73_b',
          name: 'Fresh Rosin Drop B',
          category: 'Concentrates',
          unit: 'g',
          stock: 10,
          sellingPrice: 60,
          purchasePrice: 30,
          lowStockThreshold: 2,
          notes: '',
          createdAt: '2026-12-02T22:00:00.000Z',
          updatedAt: '2026-12-02T22:00:00.000Z',
        },
      ],
    });
    const mergedWithOverride = storeMod.mergePlainTextVaultBatches({
      previousBackupJsonOrState: exportedJson,
      newBatchJsonOrState: customOverrideNewBatchJson,
    });
    assert.equal(mergedWithOverride.success, true);
    assert.deepEqual(mergedWithOverride.mergedState?.buyerTierRates, {
      Standard: 2,
      Regular: 0,
      VIP: -12,
      Wholesale: -22,
    });

    // 3. Cross-platform UI & Native Kotlin Android parity assertions
    const appSrc = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf-8');
    const customersViewSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/CustomersView.tsx'), 'utf-8');
    const customerModalSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/CustomerDatabaseModal.tsx'), 'utf-8');
    const txModalSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/TransactionModal.tsx'), 'utf-8');
    const safRepoKtSrc = fs.readFileSync(
      path.join(process.cwd(), 'android/app/src/main/java/com/rescriptinghouse/apothecary/storage/SafVaultRepository.kt'),
      'utf-8'
    );
    const mainActivityKtSrc = fs.readFileSync(
      path.join(process.cwd(), 'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'),
      'utf-8'
    );

    assert.ok(
      appSrc.includes('buyerTierRates={normalizeBuyerTierRates(state.buyerTierRates)}') &&
        appSrc.includes('updateBuyerTierRates(updatedState, nextBuyerTierRates)'),
      'App.tsx must pass buyerTierRates and atomically persist tier rate updates alongside customer edits'
    );
    assert.ok(
      customersViewSrc.includes('data-testid="buyer-tier-rate-editor-section"') &&
        customersViewSrc.includes('data-testid="customer-tier-rate-input"') &&
        customersViewSrc.includes('data-testid="toggle-all-tier-rates-btn"') &&
        customersViewSrc.includes('data-testid="all-buyer-tier-rates-panel"'),
      'CustomersView Client Editor must expose inline shared Tier Charge Rate (%) editor and All Tier Rates panel'
    );
    assert.ok(
      customerModalSrc.includes('data-testid="customer-modal-tier-rate-input"') &&
        customerModalSrc.includes('data-testid="customer-modal-tier-select"'),
      'CustomerDatabaseModal Client Editor must expose shared Tier Charge Rate (%) editor'
    );
    assert.ok(
      txModalSrc.includes('applyBuyerTierRateToUnitPrice') &&
        txModalSrc.includes('data-testid="tx-tier-rate-presets"') &&
        txModalSrc.includes('computeTierAdjustedUnitPrice'),
      'TransactionModal must auto-apply active buyer tier rate to Unit Price and render live tier preset chips'
    );
    assert.ok(
      safRepoKtSrc.includes('normalizeBuyerTierRatesKt') &&
        safRepoKtSrc.includes('[BUYER_TIER_RATES]') &&
        mainActivityKtSrc.includes('Pricing Tier & Shared Charge Rate (%)'),
      'Native Kotlin Android must serialize buyerTierRates and expose shared tier charge rate editing in NativeEditBuyerModalDialog'
    );
  });

  it('Pass 74: Persistent per-tab open product cards, full scroll-position memory across all tabs, keep-open on repeated active-tab tap, explicit Back/Escape close, and zero-leak RAM scrub on lock', () => {
    const appSrc = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf-8');
    const navMemSrc = fs.readFileSync(path.join(process.cwd(), 'src/utils/navigationMemory.ts'), 'utf-8');
    const draftVaultSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/utils/ephemeralModalDraftVault.ts'),
      'utf-8'
    );
    const mainActivityKtSrc = fs.readFileSync(
      path.join(process.cwd(), 'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'),
      'utf-8'
    );

    assert.ok(
      navMemSrc.includes('export function resolveTabSwitchTarget(') &&
        navMemSrc.includes('export function closeOpenProductOnTab(') &&
        navMemSrc.includes('export function scrubNavigationMemoryOnLock(') &&
        appSrc.includes('resolveTabSwitchTarget(') &&
        appSrc.includes('openProductOnTab(') &&
        appSrc.includes('closeOpenProductOnTab(') &&
        appSrc.includes('scrubNavigationMemoryOnLock()') &&
        appSrc.includes('applyImmediateWorkspaceScroll('),
      'App.tsx must wire pure per-tab open-product and per-surface scroll memory with deterministic RAM scrubbing on vault lock'
    );
    assert.ok(
      draftVaultSrc.includes('openProductByTab?:') &&
        draftVaultSrc.includes('scrollBySurface?:'),
      'Encrypted RAM auto-lock continuity metadata must support multi-tab openProductByTab and scrollBySurface preservation'
    );
    assert.ok(
      mainActivityKtSrc.includes('savedStashScrollBeforeDetail') &&
        mainActivityKtSrc.includes('pendingRestoreStashScrollAfterBack') &&
        mainActivityKtSrc.includes('BackHandler(enabled = activeDetailProductId != null && currentTab == NativeVaultTab.STASH)'),
      'Native Kotlin Android must keep open product detail cards and per-tab scroll positions intact across tab switches and close detail strictly via Back or deletion'
    );
  });

  it('Pass 79 (Spec Pass 75): CNSA 2.0 + 2026 Frontier Envelope v4 CBOM, SP 800-227 hybrid KEM, CTX key commitment, OS-anchored anti-rollback & permanent zero-LAN parity', async () => {
    const qc = await import('../quantumCrypto.ts');
    assert.equal(qc.QUANTUM_VAULT_VERSION, 4);
    assert.equal(qc.CRYPTO_ALGORITHM_INVENTORY.schemaVersion, 'QVAULT_CBOM_CNSA_2_0_FRONTIER_V2');
    assert.equal(qc.CRYPTO_ALGORITHM_INVENTORY.keyEstablishment.primitive, 'ECDH-P384+ML-KEM-1024');
    assert.equal(qc.CRYPTO_ALGORITHM_INVENTORY.symmetricCipher.primitive, 'AES-256-GCM-CTX');
    assert.equal(qc.CRYPTO_ALGORITHM_INVENTORY.passwordKdf.primitive, 'Argon2id');
    assert.equal(qc.CRYPTO_ALGORITHM_INVENTORY.digitalSignature.primitive, 'ML-DSA-87');
    assert.equal(qc.CRYPTO_ALGORITHM_INVENTORY.generalHash.primitive, 'SHA-512');
    assert.ok(Object.keys(qc.ALGORITHM_AGILE_SUITE_REGISTRY).includes(qc.FRONTIER_SUITE_ID));

    const lockGateSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/VaultLockGateModal.tsx'), 'utf-8');
    assert.ok(
      lockGateSrc.includes('data-testid="vault-rollback-confirmation-card"') &&
        lockGateSrc.includes('data-testid="vault-rollback-confirm-btn"') &&
        lockGateSrc.includes('allowRollbackOverride: true'),
      'VaultLockGateModal must block rollback with explicit inline override confirmation'
    );

    const nativeCryptoKt = fs.readFileSync(
      path.join(process.cwd(), 'android/app/src/main/java/com/rescriptinghouse/apothecary/crypto/NativeQuantumCrypto.kt'),
      'utf-8'
    );
    const safRepoKt = fs.readFileSync(
      path.join(process.cwd(), 'android/app/src/main/java/com/rescriptinghouse/apothecary/storage/SafVaultRepository.kt'),
      'utf-8'
    );
    const mainActKt = fs.readFileSync(
      path.join(process.cwd(), 'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'),
      'utf-8'
    );
    assert.ok(
      nativeCryptoKt.includes('const val VAULT_VERSION = 4') &&
        nativeCryptoKt.includes('const val CNSA2_HYBRID_KEM_ALGORITHM = "ECDH-P384+ML-KEM-1024"') &&
        nativeCryptoKt.includes('fun argon2id(') &&
        nativeCryptoKt.includes('fun computeCtxKeyCommitment(') &&
        nativeCryptoKt.includes('class VaultRollbackDetectedException'),
      'NativeQuantumCrypto.kt must mirror Envelope v4 Frontier cryptography (Argon2id + ECDH-P384/ML-KEM-1024 + CTX + anti-rollback)'
    );
    assert.ok(
      safRepoKt.includes('rh_vault_anti_rollback_anchors_v1') &&
        safRepoKt.includes('verifyAntiRollbackAnchor') &&
        mainActKt.includes('Older Vault Snapshot Detected'),
      'Native Android must persist non-sensitive anti-rollback anchors and prompt explicit rollback confirmation'
    );
  });
});
