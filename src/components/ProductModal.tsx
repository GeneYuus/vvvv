import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import type {
  Product,
  CategoryDefinition,
  CartStrainEntry,
  Customer,
} from '../types.ts';
import {
  computeProductPricingMath,
  computeProductStrainRollupStock,
  reconcileProductStrainsAndStock,
  isCartridgeCategory,
  isCartridgeUnitOrCategory,
  formatQuantityWithUnit,
  getEffectiveCartFillGrams,
  DEFAULT_CART_FILL_GRAMS,
  getCategoryProductTypePresets,
  normalizeProductTaxonomy,
  getSavedBrandsRegistry,
  rememberBrandInRegistry,
  getSavedCartTypesRegistry,
  rememberCartTypeInRegistry,
  getSavedStrainsRegistry,
  rememberStrainsInRegistry,
  loadDeletedTaxonomyTombstones,
  saveDeletedTaxonomyTombstones,
  mergeUniqueStringsCaseInsensitive,
  createId,
  type TaxonomyLifecycleTier,
} from '../utils/apothecaryStore.ts';
import {
  useAnimatedModalLifecycle,
  computeDynamicStrainLabelMetrics,
} from '../utils/fluentSizing.ts';
import {
  useEphemeralModalDraftContinuity,
  isContinuityRestoreFocusSuppressed,
} from '../utils/ephemeralModalDraftVault.ts';
import { useContainerWidth } from '../hooks/useContainerWidth.ts';
import { useRegisterWorkspaceModal } from '../utils/modalCoordinator.ts';
import { triggerSynchronousRamHandlePermissionRequest } from '../utils/fileSync.ts';
import { AutoFitNoteTextarea } from './AutoFitNote.tsx';
import { EmeraldGlassChevron } from './AngularCollapsibleSection.tsx';
import {
  X,
  Layers,
  Trash2,
  Calculator,
  Plus,
  Sparkles,
  Check,
  BookmarkCheck,
  Edit2,
  Search,
} from 'lucide-react';

interface ProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  categories?: CategoryDefinition[];
  customers?: Customer[];
  savedBrands?: string[];
  savedCartTypes?: string[];
  savedStrains?: string[];
  savedCreationOptions?: string[];
  onOpenCategoryManager?: () => void;
  onDeleteProduct?: (product: Product) => void;
  onRenameTaxonomyItem?: (
    tier: TaxonomyLifecycleTier,
    oldName: string,
    newName: string
  ) => void;
  onDeleteTaxonomyItem?: (
    tier: TaxonomyLifecycleTier,
    targetName: string
  ) => void;
  onSave: (productData: {
    id?: string;
    name: string;
    brand?: string;
    productSubType?: string;
    creationOptions?: string[];
    stock: number;
    batchInitialStock?: number;
    unit: string;
    category: string;
    cartType?: string;
    cartFillGrams?: number;
    cartStrains?: CartStrainEntry[];
    lowStockThreshold: number;
    lowStockWarningEnabled?: boolean;
    totalPurchaseCost?: number;
    purchasePrice?: number;
    sellingPrice?: number;
    strainOrigin?: string;
    notes?: string;
    tags?: string[];
  }) => void;
  initialProduct?: Product | null;
  focusedStrainId?: string | null;
}

const EMPTY_CATEGORIES: CategoryDefinition[] = [];
const EMPTY_CUSTOMERS: Customer[] = [];
const EMPTY_STRING_LIST: string[] = [];

const areStringArraysEqual = (a: string[], b: string[]): boolean =>
  a.length === b.length && a.every((val, idx) => val === b[idx]);

export const ProductModal: React.FC<ProductModalProps> = ({
  isOpen,
  onClose,
  categories = EMPTY_CATEGORIES,
  customers = EMPTY_CUSTOMERS,
  savedBrands = EMPTY_STRING_LIST,
  savedCartTypes = EMPTY_STRING_LIST,
  savedStrains = EMPTY_STRING_LIST,
  savedCreationOptions = EMPTY_STRING_LIST,
  onOpenCategoryManager,
  onDeleteProduct,
  onRenameTaxonomyItem,
  onDeleteTaxonomyItem,
  onSave,
  initialProduct,
  focusedStrainId = null,
}) => {
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [memorizedBrands, setMemorizedBrands] = useState<string[]>([]);
  const [memorizedCartTypes, setMemorizedCartTypes] = useState<string[]>([]);
  const [memorizedStrains, setMemorizedStrains] = useState<string[]>([]);
  const [brandMemorizedFlash, setBrandMemorizedFlash] = useState(false);
  const [category, setCategory] = useState('Flower');
  const [unit, setUnit] = useState('g');
  const [cartFillGrams, setCartFillGrams] = useState<string>('1');
  const [stock, setStock] = useState('0');
  const [batchInitialStock, setBatchInitialStock] = useState('');
  const [threshold, setThreshold] = useState('5.0');
  const [lowStockWarningEnabled, setLowStockWarningEnabled] = useState<boolean>(true);
  const [totalPurchasePaid, setTotalPurchasePaid] = useState('');
  const [sellingPricePerUnit, setSellingPricePerUnit] = useState('');
  const [notes, setNotes] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [productSubType, setProductSubType] = useState<string>('');
  const [isCustomProductType, setIsCustomProductType] = useState<boolean>(false);
  const [customProductType, setCustomProductType] = useState<string>('');
  const [cartStrains, setCartStrains] = useState<CartStrainEntry[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Unified Emerald Liquid-Glass Taxonomy Dropdown State (Persists while open; only closes via explicit Collapse button)
  const [isTaxonomyDropdownOpen, setIsTaxonomyDropdownOpen] = useState<boolean>(false);
  const [activeSubDropdown, setActiveSubDropdown] = useState<
    'brand' | 'cartType' | 'strain' | null
  >(null);
  const {
    ref: taxonomyDropdownContainerRef,
    width: taxonomyContainerWidth,
  } = useContainerWidth<HTMLDivElement>(480);
  const effectiveTaxonomyWidth = Math.max(220, taxonomyContainerWidth);
  const taxonomyPresetCols = effectiveTaxonomyWidth >= 460 ? 2 : 1;
  const taxonomyPresetWidth = Math.max(
    180,
    Math.floor((effectiveTaxonomyWidth - (taxonomyPresetCols === 2 ? 48 : 32)) / taxonomyPresetCols)
  );
  const lastHydratedModalKeyRef = useRef<string>('');

  // Inline Edit/Rename state for Global Taxonomy Lifecycle Management
  const [editingTaxonomyTarget, setEditingTaxonomyTarget] = useState<{
    tier: TaxonomyLifecycleTier;
    originalValue: string;
    draftValue: string;
  } | null>(null);
  const [quickStrainInput, setQuickStrainInput] = useState<string>('');
  const [cartTypeSearchQuery, setCartTypeSearchQuery] = useState<string>('');
  const [pendingConfirmDeleteStrain, setPendingConfirmDeleteStrain] = useState<
    string | null
  >(null);
  const [pendingConfirmRemoveRowId, setPendingConfirmRemoveRowId] = useState<
    string | null
  >(null);
  const [customReserveStrainIds, setCustomReserveStrainIds] = useState<
    Record<string, boolean>
  >({});

  const buyerHolderOptions = useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const c of customers) {
      const label = (c.reserveHolderTag || c.name || '').trim();
      if (!label) continue;
      const key = label.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        out.push(label);
      }
    }
    return out;
  }, [customers]);

  const isProductPersonalSelected = useMemo(
    () =>
      tags.some((t) => {
        const lower = t.trim().toLowerCase();
        return (
          lower === 'personal use' ||
          lower === 'personal' ||
          lower === 'personal stash'
        );
      }),
    [tags]
  );

  useEphemeralModalDraftContinuity(
    'product-modal',
    isOpen,
    () => ({
      name,
      brand,
      category,
      unit,
      cartFillGrams,
      stock,
      batchInitialStock,
      threshold,
      lowStockWarningEnabled,
      totalPurchasePaid,
      sellingPricePerUnit,
      notes,
      tags,
      tagInput,
      productSubType,
      isCustomProductType,
      customProductType,
      cartStrains,
      quickStrainInput,
      isTaxonomyDropdownOpen,
      activeSubDropdown,
    }),
    (restored) => {
      setName(restored.name ?? '');
      setBrand(restored.brand ?? '');
      if (restored.category) setCategory(restored.category);
      if (restored.unit) setUnit(restored.unit);
      if (restored.cartFillGrams !== undefined) setCartFillGrams(restored.cartFillGrams);
      if (restored.stock !== undefined) setStock(restored.stock);
      if (restored.batchInitialStock !== undefined) setBatchInitialStock(restored.batchInitialStock);
      if (restored.threshold !== undefined) setThreshold(restored.threshold);
      if (restored.lowStockWarningEnabled !== undefined) {
        setLowStockWarningEnabled(restored.lowStockWarningEnabled);
      }
      if (restored.totalPurchasePaid !== undefined) setTotalPurchasePaid(restored.totalPurchasePaid);
      if (restored.sellingPricePerUnit !== undefined) {
        setSellingPricePerUnit(restored.sellingPricePerUnit);
      }
      if (restored.notes !== undefined) setNotes(restored.notes);
      if (Array.isArray(restored.tags)) setTags(restored.tags);
      if (restored.tagInput !== undefined) setTagInput(restored.tagInput);
      if (restored.productSubType !== undefined) setProductSubType(restored.productSubType);
      if (restored.isCustomProductType !== undefined) {
        setIsCustomProductType(restored.isCustomProductType);
      }
      if (restored.customProductType !== undefined) {
        setCustomProductType(restored.customProductType);
      }
      if (Array.isArray(restored.cartStrains)) setCartStrains(restored.cartStrains);
      if (restored.quickStrainInput !== undefined) {
        setQuickStrainInput(restored.quickStrainInput);
      }
      if (typeof restored.isTaxonomyDropdownOpen === 'boolean') {
        setIsTaxonomyDropdownOpen(restored.isTaxonomyDropdownOpen);
      }
      if (restored.activeSubDropdown !== undefined) {
        setActiveSubDropdown(restored.activeSubDropdown);
      }
    }
  );

  const SUGGESTED_PRODUCT_TAGS = [
    'Personal Use',
    'Greenhouse',
    'Indoor',
    'Exotic Terps',
    'Live Rosin',
    '90u',
    'Solventless',
    'Full Spectrum',
    'Bluey Vuitton',
    'Top Shelf',
    'Hybrid',
    'Indica Leaning',
    'Daytime',
    'Evening',
    'Gas',
    'Sweet',
  ];

  const categoryOptions =
    categories.length > 0
      ? categories.map((c) => c.name)
      : ['Cartridge', 'Cold Cure', 'Flower', 'Mushrooms'];

  const availableProductTypeOptions = useMemo(() => {
    const tombstones = loadDeletedTaxonomyTombstones();
    const deletedSet = new Set(
      (tombstones.cartTypes || []).map((v) => v.toLowerCase())
    );
    return mergeUniqueStringsCaseInsensitive(
      getCategoryProductTypePresets(category),
      memorizedCartTypes,
      savedCartTypes
    ).filter((item) => !deletedSet.has(item.toLowerCase()));
  }, [category, memorizedCartTypes, savedCartTypes]);

  const availableSavedStrains = useMemo(() => {
    const tombstones = loadDeletedTaxonomyTombstones();
    const deletedSet = new Set(
      (tombstones.strains || []).map((v) => v.toLowerCase())
    );
    return mergeUniqueStringsCaseInsensitive(
      memorizedStrains,
      savedStrains,
      cartStrains.map((s) => s.name)
    ).filter((item) => !deletedSet.has(item.toLowerCase()));
  }, [memorizedStrains, savedStrains, cartStrains]);

  const filteredCartTypeOptions = useMemo(() => {
    const q = cartTypeSearchQuery.trim().toLowerCase();
    if (!q) {
      return availableProductTypeOptions.filter(
        (preset) =>
          !isCustomProductType &&
          productSubType.trim() &&
          preset.toLowerCase() === productSubType.trim().toLowerCase()
      );
    }
    return availableProductTypeOptions.filter((preset) =>
      preset.toLowerCase().includes(q)
    );
  }, [
    availableProductTypeOptions,
    cartTypeSearchQuery,
    isCustomProductType,
    productSubType,
  ]);

  const filteredSavedStrains = useMemo(() => {
    const q = quickStrainInput.trim().toLowerCase();
    if (!q) {
      return availableSavedStrains.filter((savedStrain) =>
        cartStrains.some(
          (s) => s.name.trim().toLowerCase() === savedStrain.toLowerCase()
        )
      );
    }
    return availableSavedStrains.filter((savedStrain) =>
      savedStrain.toLowerCase().includes(q)
    );
  }, [availableSavedStrains, quickStrainInput, cartStrains]);

  useEffect(() => {
    const productContext = initialProduct ? [initialProduct] : [];
    const nextBrands = getSavedBrandsRegistry({
      savedBrands,
      products: productContext,
    });
    setMemorizedBrands((prev) =>
      areStringArraysEqual(prev, nextBrands) ? prev : nextBrands
    );
    const nextCartTypes = getSavedCartTypesRegistry({
      savedCartTypes,
      products: productContext,
    });
    setMemorizedCartTypes((prev) =>
      areStringArraysEqual(prev, nextCartTypes) ? prev : nextCartTypes
    );
    const nextStrains = getSavedStrainsRegistry({
      savedStrains,
      products: productContext,
    });
    setMemorizedStrains((prev) =>
      areStringArraysEqual(prev, nextStrains) ? prev : nextStrains
    );

    if (!isOpen) {
      lastHydratedModalKeyRef.current = '';
      return;
    }

    const modalKey = `open-${initialProduct?.id || 'new'}-${focusedStrainId || ''}`;
    if (lastHydratedModalKeyRef.current === modalKey) {
      // Preserve active form inputs and expanded Strain Hierarchy box state across parent re-renders
      return;
    }
    lastHydratedModalKeyRef.current = modalKey;

    if (initialProduct) {
      const math = computeProductPricingMath(initialProduct);
      const initCat = initialProduct.category || categoryOptions[0] || 'Flower';
      const presetsForCat = getCategoryProductTypePresets(initCat);
      const existingBrand = (initialProduct.brand || '').trim();
      const existingSubType = (
        initialProduct.productSubType ||
        initialProduct.cartType ||
        ''
      ).trim();

      const initCartFill = getEffectiveCartFillGrams(initialProduct);
      setName(initialProduct.name);
      setBrand(existingBrand);
      setCategory(initCat);
      setUnit(initialProduct.unit || 'g');
      setCartFillGrams(String(initCartFill));
      setStock(String(initialProduct.stock));
      setBatchInitialStock(String(math.batchQuantity));
      setThreshold(String(initialProduct.lowStockThreshold ?? 5.0));
      setLowStockWarningEnabled(initialProduct.lowStockWarningEnabled !== false);
      setTotalPurchasePaid(
        math.totalPurchasePaid > 0 ? String(math.totalPurchasePaid) : ''
      );
      setSellingPricePerUnit(
        initialProduct.sellingPrice !== undefined
          ? String(initialProduct.sellingPrice)
          : ''
      );
      setNotes(initialProduct.notes || '');
      setTags(initialProduct.tags ? [...initialProduct.tags] : []);

      const isPreset = presetsForCat.some(
        (p) => p.toLowerCase() === existingSubType.toLowerCase()
      );
      if (existingSubType && !isPreset) {
        setIsCustomProductType(true);
        setCustomProductType(existingSubType);
        setProductSubType(existingSubType);
      } else {
        setIsCustomProductType(false);
        setCustomProductType('');
        setProductSubType(existingSubType);
      }

      const reconciledInit = reconcileProductStrainsAndStock(
        initialProduct.cartStrains,
        initialProduct.unit || 'g',
        initialProduct.stock,
        initCartFill
      );
      const hydratedStrains = Array.isArray(reconciledInit.cartStrains)
        ? reconciledInit.cartStrains.map((s) => ({ ...s }))
        : [];
      setCartStrains(hydratedStrains);

      if (hydratedStrains.length > 0 || focusedStrainId) {
        setIsTaxonomyDropdownOpen(true);
        setActiveSubDropdown('strain');
      } else {
        setIsTaxonomyDropdownOpen(false);
        setActiveSubDropdown(null);
      }
    } else {
      const defaultCat = categoryOptions.includes('Flower')
        ? 'Flower'
        : categoryOptions[0] || 'Flower';
      setName('');
      setBrand('');
      setCategory(defaultCat);
      setUnit(isCartridgeCategory(defaultCat) ? 'carts' : 'g');
      setCartFillGrams('1');
      setStock('');
      setBatchInitialStock('');
      setThreshold('5.0');
      setLowStockWarningEnabled(true);
      setTotalPurchasePaid('');
      setSellingPricePerUnit('');
      setNotes('');
      setTags([]);
      setProductSubType('');
      setIsCustomProductType(false);
      setCustomProductType('');
      setCartStrains([]);
      setIsTaxonomyDropdownOpen(false);
      setActiveSubDropdown(null);
    }
    setEditingTaxonomyTarget(null);
    setQuickStrainInput('');
    setCartTypeSearchQuery('');
    setPendingConfirmDeleteStrain(null);
    setPendingConfirmRemoveRowId(null);
    setTagInput('');
    setBrandMemorizedFlash(false);
    setError(null);
  }, [initialProduct, isOpen, savedBrands, savedCartTypes, savedStrains, focusedStrainId]);

  useEffect(() => {
    if (!isOpen || !focusedStrainId) return;
    setIsTaxonomyDropdownOpen(true);
    setActiveSubDropdown('strain');
    if (isContinuityRestoreFocusSuppressed()) return;
    const focusTimer = window.setTimeout(() => {
      if (isContinuityRestoreFocusSuppressed()) return;
      const targetRow = document.querySelector<HTMLElement>(
        `[data-strain-row-id="${focusedStrainId}"]`
      );
      if (targetRow) {
        targetRow.scrollIntoView({ behavior: 'auto', block: 'center' });
        const nameInput = targetRow.querySelector<HTMLInputElement>(
          'input[data-testid^="nested-strain-name-"]'
        );
        nameInput?.focus({ preventScroll: true });
      }
    }, 190);
    return () => window.clearTimeout(focusTimer);
  }, [isOpen, focusedStrainId]);

  const showCartFillControl = isCartridgeUnitOrCategory(category, unit);
  const effectiveCartFillGrams = getEffectiveCartFillGrams(
    parseFloat(cartFillGrams) || DEFAULT_CART_FILL_GRAMS
  );

  const hasStrains = cartStrains.length > 0;
  const strainRollup = useMemo(
    () =>
      computeProductStrainRollupStock(
        cartStrains,
        unit,
        showCartFillControl ? effectiveCartFillGrams : undefined
      ),
    [cartStrains, unit, showCartFillControl, effectiveCartFillGrams]
  );

  // Automatic Parent Roll-Up: when strains are present, product total stock and batchInitialStock sync from strain quantities
  useEffect(() => {
    if (!isOpen) return;
    if (cartStrains.length > 0) {
      const rolled = String(strainRollup.totalInParentUnit);
      setStock(rolled);
      setBatchInitialStock((prevBatch) => {
        if (!initialProduct) return rolled;
        const parsedPrev = parseFloat(prevBatch);
        if (isNaN(parsedPrev) || parsedPrev <= 0) return rolled;
        return String(Math.max(parsedPrev, strainRollup.totalInParentUnit));
      });
    }
  }, [isOpen, cartStrains.length, strainRollup.totalInParentUnit, initialProduct]);

  useRegisterWorkspaceModal(isOpen);

  const { shouldRender, isClosing, requestClose } = useAnimatedModalLifecycle(
    isOpen,
    onClose,
    180
  );

  if (!shouldRender) return null;

  const isCartridge = isCartridgeCategory(category);

  const handleUnitChange = (nextUnit: string) => {
    const prevUnit = unit;
    setUnit(nextUnit);
    if (cartStrains.length > 0 && prevUnit !== nextUnit) {
      setCartStrains((prev) =>
        prev.map((s) =>
          !s.unit || s.unit === prevUnit ? { ...s, unit: nextUnit } : s
        )
      );
    }
  };

  const handleCategoryChange = (nextCat: string) => {
    setCategory(nextCat);
    const nextPresets = getCategoryProductTypePresets(nextCat);
    if (
      productSubType &&
      !isCustomProductType &&
      !nextPresets.includes(productSubType) &&
      !memorizedCartTypes.includes(productSubType)
    ) {
      setProductSubType('');
    }
    if (
      isCartridgeCategory(nextCat) &&
      !initialProduct &&
      (unit === 'g' || unit === 'units')
    ) {
      handleUnitChange('carts');
    }
  };

  const handleSelectSavedBrand = (selected: string) => {
    setBrand((prev) => (prev === selected ? '' : selected));
  };

  const handleManualMemorizeBrand = () => {
    const clean = brand.trim();
    if (!clean) return;
    const updated = rememberBrandInRegistry(clean, memorizedBrands);
    setMemorizedBrands(updated);
    setBrandMemorizedFlash(true);
    window.setTimeout(() => setBrandMemorizedFlash(false), 1600);
  };

  const handleSelectPresetProductType = (preset: string) => {
    setIsCustomProductType(false);
    setCustomProductType('');
    setProductSubType((prev) => (prev === preset ? '' : preset));
  };

  const handleActivateCustomProductType = () => {
    setIsCustomProductType(true);
    setProductSubType(customProductType.trim());
  };

  const handleMemorizeCustomCartType = () => {
    const clean = customProductType.trim();
    if (!clean) return;
    const updated = rememberCartTypeInRegistry(clean, memorizedCartTypes);
    setMemorizedCartTypes(updated);
    setProductSubType(clean);
    setIsCustomProductType(false);
    setCustomProductType('');
  };

  const handleQuickToggleSavedStrain = (strainName: string) => {
    const clean = strainName.trim();
    if (!clean) return;
    const exists = cartStrains.some(
      (s) => s.name.trim().toLowerCase() === clean.toLowerCase()
    );
    if (exists) {
      setCartStrains((prev) =>
        prev.filter((s) => s.name.trim().toLowerCase() !== clean.toLowerCase())
      );
    } else {
      const seedCount =
        cartStrains.length === 0 && parseFloat(stock) > 0
          ? parseFloat(stock)
          : 1;
      setCartStrains((prev) => [
        ...prev,
        {
          id: createId(),
          name: clean,
          lineage: '',
          count: seedCount,
          unit,
          notes: '',
        },
      ]);
      setMemorizedStrains((prev) => rememberStrainsInRegistry([clean], prev));
    }
  };

  const handleQuickAddStrainFromInput = (
    e?: React.KeyboardEvent | React.MouseEvent
  ) => {
    if (e && 'key' in e && e.key !== 'Enter') return;
    if (e) e.preventDefault();
    const clean = quickStrainInput.trim();
    if (!clean) return;
    if (
      !cartStrains.some(
        (s) => s.name.trim().toLowerCase() === clean.toLowerCase()
      )
    ) {
      const seedCount =
        cartStrains.length === 0 && parseFloat(stock) > 0
          ? parseFloat(stock)
          : 1;
      setCartStrains((prev) => [
        ...prev,
        {
          id: createId(),
          name: clean,
          lineage: '',
          count: seedCount,
          unit,
          notes: '',
        },
      ]);
    }
    setMemorizedStrains((prev) => rememberStrainsInRegistry([clean], prev));
    setQuickStrainInput('');
  };

  const handleStartEditTaxonomyItem = (
    tier: TaxonomyLifecycleTier,
    value: string
  ) => {
    setEditingTaxonomyTarget({
      tier,
      originalValue: value,
      draftValue: value,
    });
  };

  const handleCommitEditTaxonomyItem = () => {
    if (!editingTaxonomyTarget) return;
    const { tier, originalValue, draftValue } = editingTaxonomyTarget;
    const cleanOld = originalValue.trim();
    const cleanNew = draftValue.trim();
    if (!cleanOld || !cleanNew || cleanOld === cleanNew) {
      setEditingTaxonomyTarget(null);
      return;
    }
    const oldLower = cleanOld.toLowerCase();

    if (tier === 'brand') {
      setMemorizedBrands((prev) =>
        mergeUniqueStringsCaseInsensitive(
          prev.map((b) => (b.toLowerCase() === oldLower ? cleanNew : b))
        )
      );
      if (brand.trim().toLowerCase() === oldLower) {
        setBrand(cleanNew);
      }
    } else if (tier === 'cartType') {
      setMemorizedCartTypes((prev) =>
        mergeUniqueStringsCaseInsensitive(
          [cleanNew],
          prev.map((c) => (c.toLowerCase() === oldLower ? cleanNew : c))
        )
      );
      if (productSubType.trim().toLowerCase() === oldLower) {
        setProductSubType(cleanNew);
      }
      if (customProductType.trim().toLowerCase() === oldLower) {
        setCustomProductType(cleanNew);
      }
    } else if (tier === 'strain') {
      setMemorizedStrains((prev) =>
        mergeUniqueStringsCaseInsensitive(
          [cleanNew],
          prev.map((s) => (s.toLowerCase() === oldLower ? cleanNew : s))
        )
      );
      setCartStrains((prev) =>
        prev.map((s) =>
          s.name.trim().toLowerCase() === oldLower ? { ...s, name: cleanNew } : s
        )
      );
    }

    if (onRenameTaxonomyItem) {
      onRenameTaxonomyItem(tier, cleanOld, cleanNew);
    }
    setEditingTaxonomyTarget(null);
  };

  const handleDeleteTaxonomyItemClick = (
    tier: TaxonomyLifecycleTier,
    targetValue: string
  ) => {
    const cleanTarget = targetValue.trim();
    if (!cleanTarget) return;
    const targetLower = cleanTarget.toLowerCase();
    const tombstones = loadDeletedTaxonomyTombstones();

    if (tier === 'brand') {
      saveDeletedTaxonomyTombstones({
        ...tombstones,
        brands: mergeUniqueStringsCaseInsensitive(tombstones.brands, [cleanTarget]),
      });
      setMemorizedBrands((prev) =>
        prev.filter((b) => b.toLowerCase() !== targetLower)
      );
      if (brand.trim().toLowerCase() === targetLower) {
        setBrand('');
      }
    } else if (tier === 'cartType') {
      saveDeletedTaxonomyTombstones({
        ...tombstones,
        cartTypes: mergeUniqueStringsCaseInsensitive(tombstones.cartTypes, [
          cleanTarget,
        ]),
      });
      setMemorizedCartTypes((prev) =>
        prev.filter((c) => c.toLowerCase() !== targetLower)
      );
      if (productSubType.trim().toLowerCase() === targetLower) {
        setProductSubType('');
      }
      if (customProductType.trim().toLowerCase() === targetLower) {
        setCustomProductType('');
      }
    } else if (tier === 'strain') {
      saveDeletedTaxonomyTombstones({
        ...tombstones,
        strains: mergeUniqueStringsCaseInsensitive(tombstones.strains, [
          cleanTarget,
        ]),
      });
      setMemorizedStrains((prev) =>
        prev.filter((s) => s.toLowerCase() !== targetLower)
      );
      setCartStrains((prev) =>
        prev.filter((s) => s.name.trim().toLowerCase() !== targetLower)
      );
    }

    if (onDeleteTaxonomyItem) {
      onDeleteTaxonomyItem(tier, cleanTarget);
    }
    if (
      editingTaxonomyTarget &&
      editingTaxonomyTarget.tier === tier &&
      editingTaxonomyTarget.originalValue.toLowerCase() === targetLower
    ) {
      setEditingTaxonomyTarget(null);
    }
  };

  const handleAddCartStrain = () => {
    const seedCount =
      cartStrains.length === 0 && parseFloat(stock) > 0
        ? parseFloat(stock)
        : 1;
    setCartStrains((prev) => [
      ...prev,
      {
        id: createId(),
        name: '',
        lineage: '',
        count: seedCount,
        unit,
        notes: '',
      },
    ]);
  };

  const handleUpdateCartStrain = (
    id: string,
    field: keyof CartStrainEntry,
    value: string | number | undefined
  ) => {
    setCartStrains((prev) =>
      prev.map((s) => (s.id === id ? { ...s, [field]: value } : s))
    );
  };

  const handleSetStrainAllocation = (
    id: string,
    next: { reservedFor?: string; allocation?: 'personal' | 'open' }
  ) => {
    setCartStrains((prev) =>
      prev.map((s) =>
        s.id === id
          ? {
              ...s,
              reservedFor: next.reservedFor,
              allocation: next.allocation,
            }
          : s
      )
    );
  };

  const handleRemoveCartStrain = (id: string) => {
    setCartStrains((prev) => prev.filter((s) => s.id !== id));
  };

  const numStock = hasStrains ? strainRollup.totalInParentUnit : parseFloat(stock);
  const validStock = !isNaN(numStock) && numStock > 0 ? numStock : 0;
  const numBatchQty = hasStrains
    ? initialProduct &&
      batchInitialStock !== '' &&
      !isNaN(parseFloat(batchInitialStock)) &&
      parseFloat(batchInitialStock) > validStock
      ? parseFloat(batchInitialStock)
      : validStock > 0
      ? validStock
      : 1
    : batchInitialStock !== '' &&
      !isNaN(parseFloat(batchInitialStock)) &&
      parseFloat(batchInitialStock) > 0
    ? parseFloat(batchInitialStock)
    : validStock > 0
    ? validStock
    : 1;

  const numTotalPaid =
    totalPurchasePaid !== '' && !isNaN(parseFloat(totalPurchasePaid))
      ? Math.max(0, parseFloat(totalPurchasePaid))
      : undefined;
  const numSellUnit =
    sellingPricePerUnit !== '' && !isNaN(parseFloat(sellingPricePerUnit))
      ? Math.max(0, parseFloat(sellingPricePerUnit))
      : undefined;

  const liveMath = computeProductPricingMath({
    category,
    unit,
    cartFillGrams: showCartFillControl ? effectiveCartFillGrams : undefined,
    stock: validStock,
    batchInitialStock: numBatchQty,
    totalPurchaseCost: numTotalPaid,
    sellingPrice: numSellUnit,
  });

  const handleStockInputChange = (val: string) => {
    setStock(val);
    if (!initialProduct || batchInitialStock === '' || batchInitialStock === stock) {
      setBatchInitialStock(val);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // CRITICAL: Synchronously invoke handle.requestPermission({ mode: 'readwrite' }) on the RAM-pinned
    // FileSystemFileHandle on line 1 of the submit event BEFORE any validation, state updates, or async calls!
    triggerSynchronousRamHandlePermissionRequest(true);
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Product name is required.');
      return;
    }
    if (isNaN(numStock) || numStock < 0) {
      setError('Please enter a valid stock quantity (0 or greater).');
      return;
    }
    const numThresh = parseFloat(threshold) || 5.0;
    const finalBatchQty = numBatchQty > 0 ? numBatchQty : Math.max(1, numStock);
    const derivedUnitCost =
      numTotalPaid !== undefined && finalBatchQty > 0
        ? parseFloat((numTotalPaid / finalBatchQty).toFixed(4))
        : undefined;

    const resolvedProductTypeVal = isCustomProductType
      ? customProductType.trim()
      : productSubType.trim();

    const normalizedTaxonomy = normalizeProductTaxonomy({
      category,
      brand: brand.trim(),
      productSubType: resolvedProductTypeVal,
      cartType: isCartridge ? resolvedProductTypeVal : undefined,
      cartStrains,
      defaultUnit: unit,
    });

    if (normalizedTaxonomy.brand) {
      rememberBrandInRegistry(normalizedTaxonomy.brand, memorizedBrands);
    }
    if (normalizedTaxonomy.productSubType) {
      rememberCartTypeInRegistry(
        normalizedTaxonomy.productSubType,
        memorizedCartTypes
      );
    }
    if (normalizedTaxonomy.cartStrains && normalizedTaxonomy.cartStrains.length > 0) {
      rememberStrainsInRegistry(
        normalizedTaxonomy.cartStrains.map((s) => s.name),
        memorizedStrains
      );
    }

    onSave({
      id: initialProduct ? initialProduct.id : undefined,
      name: trimmedName,
      brand: normalizedTaxonomy.brand,
      productSubType: normalizedTaxonomy.productSubType,
      category,
      cartType: normalizedTaxonomy.cartType,
      cartFillGrams: showCartFillControl ? effectiveCartFillGrams : undefined,
      cartStrains: normalizedTaxonomy.cartStrains,
      unit,
      stock: numStock,
      batchInitialStock: finalBatchQty,
      lowStockThreshold: numThresh,
      lowStockWarningEnabled,
      totalPurchaseCost: numTotalPaid,
      purchasePrice: derivedUnitCost,
      sellingPrice: numSellUnit,
      strainOrigin:
        normalizedTaxonomy.brand || initialProduct?.strainOrigin || '',
      notes: notes.replace(/\\n/g, '\n').replace(/\r\n/g, '\n').trim(),
      tags,
    });
    requestClose();
  };

  const toggleTag = (tag: string) => {
    if (tag.toLowerCase() === 'personal use') {
      const hasPersonal = tags.some((t) => {
        const lower = t.trim().toLowerCase();
        return (
          lower === 'personal use' ||
          lower === 'personal' ||
          lower === 'personal stash'
        );
      });
      if (hasPersonal) {
        setTags(
          tags.filter((t) => {
            const lower = t.trim().toLowerCase();
            return (
              lower !== 'personal use' &&
              lower !== 'personal' &&
              lower !== 'personal stash'
            );
          })
        );
      } else {
        setTags([...tags, 'Personal Use']);
      }
      return;
    }
    if (tags.includes(tag)) {
      setTags(tags.filter((t) => t !== tag));
    } else {
      setTags([...tags, tag]);
    }
  };

  const handleAddCustomTag = (e: React.KeyboardEvent | React.MouseEvent) => {
    if ('key' in e && e.key !== 'Enter') return;
    e.preventDefault();
    const clean = tagInput.trim().replace(/^#/, '');
    if (clean && !tags.includes(clean)) {
      setTags([...tags, clean]);
      setTagInput('');
    }
  };

  const resolvedActiveTypeSummary =
    (isCustomProductType ? customProductType.trim() : productSubType.trim()) ||
    'No Cart/Product Type';

  return createPortal(
    <div
      onClick={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      className={`fixed inset-0 bg-[#030806] qvault-frosted-modal-backdrop z-50 flex items-center justify-center p-3 sm:p-4 ${
        isClosing ? 'animate-fluentBackdropExit' : 'animate-fadeIn'
      }`}
    >
      <div
        data-active-form="true"
        data-silhouette-target="true"
        data-modal-flex-shell="true"
        role="dialog"
        aria-modal="true"
        className={`relative fluent-dialog-surface faceted-modal-surface w-full max-w-2xl overflow-hidden flex flex-col max-h-[92dvh] ${
          isClosing ? 'animate-fluentDialogExit' : 'animate-tgModal'
        }`}
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
      >
        <div className="px-5 sm:px-6 py-3.5 border-b border-[#a9f2d5]/20 flex justify-between items-center bg-[#04110c]/85 shrink-0">
          <h2 className="text-base sm:text-lg font-bold text-[#e6fff5]">
            {initialProduct ? 'Edit Product' : 'New Product'}
          </h2>
          <button
            type="button"
            onClick={requestClose}
            aria-label="Close dialog"
            className="fluent-caption-btn fluent-caption-close w-8 h-8 p-0 inline-flex items-center justify-center leading-none text-[#d8f8ea] hover:text-white rounded-md transition cursor-pointer"
          >
            <X size={18} className="block m-auto" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
          <div
            data-modal-scroll-body="true"
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y p-4 sm:p-6 space-y-3.5"
          >
          {error && (
            <div className="bg-[#410002] border border-[#93000a] text-[#ffb4ab] px-4 py-2.5 rounded-md text-xs font-medium">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#d8f8ea] mb-1.5">
              Product Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Papaya 90u, Blue Dream Cart, Golden Teacher"
              className="w-full h-10 bg-[#08130e] border border-[#a9f2d5]/30 rounded-[5px] px-3.5 text-sm text-white placeholder-[#a9f2d5]/40 focus:outline-none focus:border-[#a9f2d5] transition"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-start">
            <div>
              <div className="flex items-center justify-between gap-1.5 min-h-[22px] mb-1.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#d8f8ea]">
                  Category *
                </label>
                {onOpenCategoryManager && (
                  <button
                    type="button"
                    data-icon-only="pencil"
                    title="Manage categories"
                    aria-label="Manage categories"
                    onClick={onOpenCategoryManager}
                    className="qvault-micro-icon-btn w-6 h-6 min-w-[24px] min-h-[24px] p-0 rounded-[3px] inline-flex items-center justify-center text-[#a9f2d5] hover:text-white cursor-pointer"
                  >
                    <Edit2 size={11} />
                  </button>
                )}
              </div>
              <select
                data-testid="product-modal-category-select"
                value={category}
                onChange={(e) => handleCategoryChange(e.target.value)}
                className="emerald-glass-select w-full h-10 bg-[#08130e] border border-[#a9f2d5]/30 rounded-[5px] px-3.5 text-xs sm:text-sm text-white focus:outline-none focus:border-[#a9f2d5]"
              >
                {categoryOptions.map((catName) => (
                  <option key={catName} value={catName}>
                    {catName}
                  </option>
                ))}
                {!categoryOptions.includes(category) && category && (
                  <option value={category}>{category}</option>
                )}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between gap-1.5 min-h-[22px] mb-1.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#d8f8ea]">
                  Unit
                </label>
                {showCartFillControl && (
                  <span
                    data-testid="product-modal-cart-fill-label"
                    className="text-[10px] font-mono uppercase tracking-wider text-[#a9f2d5]"
                  >
                    Fill: {effectiveCartFillGrams}g/cart
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <select
                  data-testid="product-modal-unit-select"
                  value={unit}
                  onChange={(e) => handleUnitChange(e.target.value)}
                  className="emerald-glass-select flex-1 min-w-0 h-10 bg-[#08130e] border border-[#a9f2d5]/30 rounded-[5px] px-3 text-xs sm:text-sm text-white focus:outline-none focus:border-[#a9f2d5]"
                >
                  <option value="oz">ounces (oz)</option>
                  <option value="g">grams (g)</option>
                  <option value="carts">cartridges (carts)</option>
                  <option value="mg">milligrams (mg)</option>
                  <option value="ml">milliliters (ml)</option>
                  <option value="drops">drops</option>
                  <option value="capsules">capsules</option>
                  <option value="units">units</option>
                </select>

                {showCartFillControl && (
                  <div
                    data-testid="product-modal-cart-fill-selector"
                    className="flex items-center gap-1 h-10 bg-[#08130e] border border-[#a9f2d5]/35 rounded-[5px] px-1 shrink-0"
                    title="Cartridge fill weight in grams (0.5g half-gram or 1g full-gram)"
                  >
                    <button
                      type="button"
                      data-testid="cart-fill-preset-0.5g"
                      onClick={() => setCartFillGrams('0.5')}
                      className={`px-2 py-1 rounded-[3px] text-xs font-mono font-bold tabular-nums transition cursor-pointer ${
                        effectiveCartFillGrams === 0.5
                          ? 'bg-[#a9f2d5] text-[#032419]'
                          : 'text-[#d8f8ea] hover:text-white'
                      }`}
                    >
                      0.5g
                    </button>
                    <button
                      type="button"
                      data-testid="cart-fill-preset-1g"
                      onClick={() => setCartFillGrams('1')}
                      className={`px-2 py-1 rounded-[3px] text-xs font-mono font-bold tabular-nums transition cursor-pointer ${
                        effectiveCartFillGrams === 1
                          ? 'bg-[#a9f2d5] text-[#032419]'
                          : 'text-[#d8f8ea] hover:text-white'
                      }`}
                    >
                      1g
                    </button>
                    <input
                      type="number"
                      step="any"
                      min="0.05"
                      max="10"
                      aria-label="Custom cart fill grams"
                      data-testid="product-modal-cart-fill-input"
                      value={cartFillGrams}
                      onChange={(e) => setCartFillGrams(e.target.value)}
                      className="w-11 h-7 bg-[#040b08] border border-[#a9f2d5]/25 rounded-[3px] px-1 text-xs font-mono tabular-nums text-center text-[#E6FFF5] focus:outline-none focus:border-[#a9f2d5]"
                    />
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* =====================================================================
              UNIFIED EMERALD LIQUID-GLASS TAXONOMY DROPDOWN SYSTEM
              Strictly 3 Essential Classifications (Brand, Cart/Product Type, Specific Strains).
              Single-border compound capsules prevent broken/overlapping bounding boxes.
              ===================================================================== */}
          <div
            ref={taxonomyDropdownContainerRef}
            data-testid="hierarchical-taxonomy-section"
            data-no-perimeter-trace="true"
            data-dropdown-open={isTaxonomyDropdownOpen ? 'true' : 'false'}
            data-active-subdropdown={activeSubDropdown || 'none'}
            onClick={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            className="volumetric-liquid-glass-chamber rounded-[6px] overflow-hidden"
          >
            {/* Unified Collapsed/Expanded Dropdown Trigger Bar */}
            <button
              type="button"
              data-testid="unified-taxonomy-dropdown-trigger"
              aria-expanded={isTaxonomyDropdownOpen}
              aria-controls="unified-taxonomy-dropdown-panel"
              onClick={() =>
                setIsTaxonomyDropdownOpen((prev) => {
                  const next = !prev;
                  if (!next) {
                    setActiveSubDropdown(null);
                    setEditingTaxonomyTarget(null);
                  }
                  return next;
                })
              }
              className="w-full px-5 py-3.5 flex items-center justify-between gap-3.5 text-left bg-[#06130e]/90 hover:bg-[#091c15] cursor-pointer transition"
            >
              <div className="min-w-0 flex-1 flex flex-wrap items-center gap-2.5 pl-0.5">
                <div className="flex items-center gap-2 shrink-0">
                  <Sparkles size={13} className="text-[#a9f2d5] shrink-0" />
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#a9f2d5]">
                    Taxonomy
                  </span>
                </div>
                <span className="text-white/30" aria-hidden="true">·</span>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums text-[#e6fff5]">
                  <span className="font-semibold text-white">
                    {resolvedActiveTypeSummary}
                  </span>
                  <span className="text-white/30" aria-hidden="true">·</span>
                  <span className="font-semibold text-[#d8f8ea]">
                    {cartStrains.length}{' '}
                    {cartStrains.length === 1 ? 'Strain' : 'Strains'}
                  </span>
                </div>
              </div>

              <div
                data-icon-only="pencil"
                className="flex items-center gap-2 shrink-0 pr-0.5"
              >
                {isTaxonomyDropdownOpen ? (
                  <Check size={12} className="text-[#a9f2d5] shrink-0" />
                ) : (
                  <Edit2 size={12} className="text-[#a9f2d5] shrink-0" />
                )}
                <EmeraldGlassChevron
                  direction={isTaxonomyDropdownOpen ? 'up' : 'down'}
                  className="w-4 h-4"
                />
              </div>
            </button>

            {/* Unified Dropdown Panel */}
            <div
              id="unified-taxonomy-dropdown-panel"
              data-testid="unified-taxonomy-dropdown-panel"
              data-collapsible-body="true"
              data-collapsed={isTaxonomyDropdownOpen ? 'false' : 'true'}
              data-no-perimeter-trace="true"
              hidden={!isTaxonomyDropdownOpen}
              aria-hidden={!isTaxonomyDropdownOpen}
              className={
                isTaxonomyDropdownOpen
                  ? 'cart-hierarchy-glass-enter element-silhouette-shade-in p-4 sm:p-5 border-t-[0.65px] border-[#dceee8]/16 space-y-4 relative z-10'
                  : 'hidden'
              }
            >
              {/* Sub-Dropdown Selector Tabs (Unboxed with 0.65px Hairline Divider & Solid Bright Mint Active State) */}
              <div
                className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-2 pb-3 border-b border-[#dceee8]/18"
                data-testid="unified-taxonomy-subdropdown-tabs"
              >
                <button
                  type="button"
                  data-testid="taxonomy-tab-brand"
                  aria-expanded={activeSubDropdown === 'brand'}
                  onClick={() =>
                    setActiveSubDropdown((prev) =>
                      prev === 'brand' ? null : 'brand'
                    )
                  }
                  className={`px-4 py-3 rounded-[5px] text-[11px] font-bold flex items-center justify-between gap-2.5 cursor-pointer border transition ${
                    activeSubDropdown === 'brand'
                      ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                      : 'bg-[#07130e] text-[#d8f8ea] border-[#dceee8]/18 hover:text-white'
                  }`}
                >
                  <span className="truncate pl-1">
                    1. Brand ({memorizedBrands.length})
                  </span>
                  <EmeraldGlassChevron
                    direction={activeSubDropdown === 'brand' ? 'up' : 'down'}
                    className="w-3 h-3"
                  />
                </button>

                <button
                  type="button"
                  data-testid="taxonomy-tab-cartType"
                  aria-expanded={activeSubDropdown === 'cartType'}
                  onClick={() =>
                    setActiveSubDropdown((prev) =>
                      prev === 'cartType' ? null : 'cartType'
                    )
                  }
                  className={`px-4 py-3 rounded-[5px] text-[11px] font-bold flex items-center justify-between gap-2.5 cursor-pointer border transition ${
                    activeSubDropdown === 'cartType'
                      ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                      : 'bg-[#07130e] text-[#d8f8ea] border-[#dceee8]/18 hover:text-white'
                  }`}
                >
                  <span className="truncate pl-1">
                    2. Type ({availableProductTypeOptions.length})
                  </span>
                  <EmeraldGlassChevron
                    direction={activeSubDropdown === 'cartType' ? 'up' : 'down'}
                    className="w-3 h-3"
                  />
                </button>

                <button
                  type="button"
                  data-testid="taxonomy-tab-strain"
                  aria-expanded={activeSubDropdown === 'strain'}
                  onClick={() =>
                    setActiveSubDropdown((prev) =>
                      prev === 'strain' ? null : 'strain'
                    )
                  }
                  className={`px-4 py-3 rounded-[5px] text-[11px] font-bold flex items-center justify-between gap-2.5 cursor-pointer border transition ${
                    activeSubDropdown === 'strain'
                      ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                      : 'bg-[#07130e] text-[#d8f8ea] border-[#dceee8]/18 hover:text-white'
                  }`}
                >
                  <span className="truncate pl-1">
                    3. Strains ({cartStrains.length}/{availableSavedStrains.length})
                  </span>
                  <EmeraldGlassChevron
                    direction={activeSubDropdown === 'strain' ? 'up' : 'down'}
                    className="w-3 h-3"
                  />
                </button>
              </div>

              {/* Inline Rename Bar when Editing any Saved Brand, Cart Type, or Strain */}
              {editingTaxonomyTarget && (
                <div
                  data-testid="taxonomy-inline-rename-bar"
                  className="element-silhouette-shade-in p-2.5 rounded-[4px] bg-[#071a13] border border-[#a9f2d5]/55 flex flex-wrap items-center gap-2"
                >
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#a9f2d5]">
                    Rename {editingTaxonomyTarget.tier} &ldquo;{editingTaxonomyTarget.originalValue}&rdquo;:
                  </span>
                  <input
                    type="text"
                    data-testid="taxonomy-inline-rename-input"
                    value={editingTaxonomyTarget.draftValue}
                    onChange={(e) =>
                      setEditingTaxonomyTarget((prev) =>
                        prev ? { ...prev, draftValue: e.target.value } : null
                      )
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleCommitEditTaxonomyItem();
                      } else if (e.key === 'Escape') {
                        e.stopPropagation();
                        setEditingTaxonomyTarget(null);
                      }
                    }}
                    className="flex-1 min-w-[140px] rounded-[4px] bg-[#040c09] border border-[#a9f2d5]/50 px-2.5 py-1 text-xs text-white focus:outline-none focus:border-[#a9f2d5]"
                  />
                  <button
                    type="button"
                    data-testid="taxonomy-inline-rename-save-btn"
                    onClick={handleCommitEditTaxonomyItem}
                    className="qvault-emerald-liquid-cta-btn !min-h-0 px-2.5 py-1 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Check size={11} />
                    <span>Save</span>
                  </button>
                  <button
                    type="button"
                    data-testid="taxonomy-inline-rename-cancel-btn"
                    onClick={() => setEditingTaxonomyTarget(null)}
                    className="qvault-obsidian-ghost-cancel-btn !min-h-0 !px-2.5 !py-1 text-[11px] font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}

              {/* Tier 1: Brand Field + Saved Brands Quick-Selects */}
              <div
                data-collapsible-body="true"
                data-collapsed={activeSubDropdown === 'brand' ? 'false' : 'true'}
                hidden={activeSubDropdown !== 'brand'}
                className={
                  activeSubDropdown === 'brand'
                    ? 'space-y-3 element-silhouette-shade-in pt-3.5 border-t border-[#dceee8]/18'
                    : 'hidden'
                }
                data-testid="brand-taxonomy-tier"
              >
                <div className="flex items-center justify-between gap-2 px-0.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#a9f2d5]">
                    1. Brand
                  </label>
                  {brandMemorizedFlash && (
                    <span className="text-[10px] font-mono font-bold text-[#a9f2d5] flex items-center gap-1">
                      <BookmarkCheck size={12} /> Saved
                    </span>
                  )}
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    data-testid="product-modal-brand-input"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="Search or enter brand..."
                    className="flex-1 h-9 rounded-[4px] bg-[#06110c] border border-[#a9f2d5]/35 px-3 text-xs text-white placeholder-[#a9f2d5]/40 focus:outline-none focus:border-[#a9f2d5]"
                  />
                  {brand.trim() &&
                    !memorizedBrands.some(
                      (b) => b.toLowerCase() === brand.trim().toLowerCase()
                    ) && (
                      <button
                        type="button"
                        data-testid="product-modal-memorize-brand-btn"
                        onClick={handleManualMemorizeBrand}
                        className="qvault-emerald-liquid-cta-btn !h-9 !min-h-0 !px-3 !py-0 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                      >
                        <BookmarkCheck size={13} />
                        <span>Save Brand</span>
                      </button>
                    )}
                </div>

                {memorizedBrands.length > 0 && brand.trim().length > 0 && (
                  <div
                    className="flex flex-wrap gap-2.5 max-h-32 overflow-y-auto pr-1"
                    data-testid="saved-brands-quick-select-bar"
                  >
                    {memorizedBrands
                      .filter((b) =>
                        b.toLowerCase().includes(brand.trim().toLowerCase())
                      )
                      .map((savedBrand) => {
                      const slug = savedBrand
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, '-');
                      const isSelected =
                        brand.trim().toLowerCase() === savedBrand.toLowerCase();
                      return (
                        <div
                          key={savedBrand}
                          data-active={isSelected ? 'true' : 'false'}
                          className="taxonomy-compound-pill inline-flex items-stretch transition"
                        >
                          <button
                            type="button"
                            data-testid={`saved-brand-pill-${slug}`}
                            onClick={() => handleSelectSavedBrand(savedBrand)}
                            className={`qvault-hierarchy-pill-label px-4 py-2.5 text-[11px] font-bold inline-flex items-center gap-2 cursor-pointer ${
                              isSelected ? 'text-[#032419]' : 'text-[#e6fff5]'
                            }`}
                          >
                            <span className="pl-0.5">{savedBrand}</span>
                            {isSelected && <Check size={11} strokeWidth={3} />}
                          </button>
                          <button
                            type="button"
                            aria-label={`Edit brand ${savedBrand}`}
                            title={`Rename "${savedBrand}" across vault`}
                            data-testid={`taxonomy-manage-edit-btn-brand-${slug}`}
                            onClick={() =>
                              handleStartEditTaxonomyItem('brand', savedBrand)
                            }
                            className="px-2.5 py-2.5 text-[#a9f2d5]/75 hover:text-[#a9f2d5] hover:bg-white/[0.04] cursor-pointer inline-flex items-center justify-center"
                          >
                            <Edit2 size={10} />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete brand ${savedBrand}`}
                            title={`Delete "${savedBrand}" from vault memory`}
                            data-testid={`taxonomy-manage-delete-btn-brand-${slug}`}
                            onClick={() =>
                              handleDeleteTaxonomyItemClick('brand', savedBrand)
                            }
                            className="px-2.5 py-2.5 text-[#ffb4ab]/75 hover:text-[#ffb4ab] hover:bg-white/[0.04] cursor-pointer inline-flex items-center justify-center"
                          >
                            <Trash2 size={10} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Tier 2: Category-Aware Product Type / Cart Type Classification */}
              <div
                data-collapsible-body="true"
                data-collapsed={activeSubDropdown === 'cartType' ? 'false' : 'true'}
                hidden={activeSubDropdown !== 'cartType'}
                className={
                  activeSubDropdown === 'cartType'
                    ? 'space-y-3 element-silhouette-shade-in pt-3.5 border-t border-[#dceee8]/18'
                    : 'hidden'
                }
                data-testid="cart-type-hierarchy-section"
              >
                <div className="flex items-center justify-between gap-2 px-0.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#a9f2d5]">
                    2. {isCartridge ? 'Cart / Extraction Type' : `${category} Type`}
                  </label>
                </div>

                {/* Mini Search Box for Cart / Product Types */}
                <div className="relative flex items-center gap-2">
                  <Search
                    size={13}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#a9f2d5]/70"
                  />
                  <input
                    type="text"
                    data-testid="modal-cart-type-mini-search"
                    value={cartTypeSearchQuery}
                    onChange={(e) => setCartTypeSearchQuery(e.target.value)}
                    placeholder={`Search ${availableProductTypeOptions.length} saved ${
                      isCartridge ? 'cart types' : `${category.toLowerCase()} types`
                    }...`}
                    className="flex-1 h-9 rounded-[4px] bg-[#06110c] border border-[#a9f2d5]/35 pl-8 pr-3 text-xs text-white placeholder-[#a9f2d5]/45 focus:outline-none focus:border-[#a9f2d5]"
                  />
                </div>

                <div
                  className={`grid gap-2.5 ${
                    taxonomyPresetCols === 2 ? 'grid-cols-2' : 'grid-cols-1'
                  }`}
                >
                  {filteredCartTypeOptions.map((preset) => {
                    const slug = preset
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, '-');
                    const isActive =
                      !isCustomProductType && productSubType === preset;
                    const presetMetrics = computeDynamicStrainLabelMetrics(
                      preset,
                      'modal-pill',
                      taxonomyPresetWidth
                    );
                    return (
                      <div
                        key={preset}
                        data-active={isActive ? 'true' : 'false'}
                        data-zero-ellipsis="true"
                        className="taxonomy-compound-pill flex items-stretch justify-between transition"
                      >
                        <button
                          type="button"
                          data-active={isActive ? 'true' : 'false'}
                          data-zero-ellipsis="true"
                          aria-pressed={isActive}
                          data-testid={`cart-type-preset-${slug}`}
                          onClick={() => {
                            handleSelectPresetProductType(preset);
                            setCartTypeSearchQuery('');
                          }}
                          className={`cart-type-preset-btn qvault-hierarchy-pill-label flex-1 min-w-0 px-5 py-3 text-xs font-bold text-left flex items-center justify-between gap-2.5 cursor-pointer ${
                            isActive ? 'text-[#032419]' : 'text-[#e6fff5]'
                          }`}
                        >
                          <span
                            data-zero-ellipsis="true"
                            style={{
                              fontSize: `${presetMetrics.fontSizePx}px`,
                              lineHeight: presetMetrics.lineHeight,
                              letterSpacing: `${presetMetrics.letterSpacingEm}em`,
                              whiteSpace: 'normal',
                              overflowWrap: 'normal',
                              wordBreak: 'normal',
                            }}
                            className="pl-0.5"
                          >
                            {preset}
                          </span>
                          {isActive && (
                            <Check size={12} strokeWidth={3} className="shrink-0" />
                          )}
                        </button>
                        <button
                          type="button"
                          aria-label={`Edit cart type ${preset}`}
                          title={`Rename "${preset}"`}
                          data-testid={`taxonomy-manage-edit-btn-cartType-${slug}`}
                          onClick={() =>
                            handleStartEditTaxonomyItem('cartType', preset)
                          }
                          className="px-3 py-3 text-[#a9f2d5]/75 hover:text-[#a9f2d5] hover:bg-white/[0.04] cursor-pointer shrink-0 inline-flex items-center justify-center"
                        >
                          <Edit2 size={11} />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete cart type ${preset}`}
                          title={`Delete "${preset}" from system memory`}
                          data-testid={`taxonomy-manage-delete-btn-cartType-${slug}`}
                          onClick={() =>
                            handleDeleteTaxonomyItemClick('cartType', preset)
                          }
                          className="px-3 py-3 text-[#ffb4ab]/75 hover:text-[#ffb4ab] hover:bg-white/[0.04] cursor-pointer shrink-0 inline-flex items-center justify-center"
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>
                    );
                  })}

                  {cartTypeSearchQuery.trim() &&
                    !filteredCartTypeOptions.some(
                      (opt) =>
                        opt.toLowerCase() ===
                        cartTypeSearchQuery.trim().toLowerCase()
                    ) && (
                      <button
                        type="button"
                        data-testid="memorize-custom-cart-type-btn"
                        onClick={() => {
                          const clean = cartTypeSearchQuery.trim();
                          setCustomProductType(clean);
                          setProductSubType(clean);
                          handleSelectPresetProductType(clean);
                          setCartTypeSearchQuery('');
                        }}
                        className="qvault-emerald-liquid-cta-btn !h-9 !min-h-0 !px-3 !py-0 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <BookmarkCheck size={13} />
                        <span>Use &ldquo;{cartTypeSearchQuery.trim()}&rdquo;</span>
                      </button>
                    )}
                </div>

                {!cartTypeSearchQuery.trim() && !productSubType.trim() && !isCustomProductType && (
                  <p className="text-[11px] font-mono text-[#d8f8ea]/65">
                    Search above to select or create a {isCartridge ? 'cart type' : 'product type'}.
                  </p>
                )}
              </div>

              {/* Tier 3: Specific Strains Roster & Mini Search Box */}
              <div
                data-collapsible-body="true"
                data-collapsed={activeSubDropdown === 'strain' ? 'false' : 'true'}
                hidden={activeSubDropdown !== 'strain'}
                className={
                  activeSubDropdown === 'strain'
                    ? 'space-y-3.5 element-silhouette-shade-in pt-3.5 border-t border-[#dceee8]/18 min-w-0'
                    : 'hidden'
                }
                data-testid="strain-taxonomy-tier"
              >
                <div className="flex items-center justify-between gap-2 px-1">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-[#a9f2d5] tabular-nums">
                    3. Strains ({cartStrains.length})
                  </span>
                </div>

                {/* Mini Strain Search & Quick-Add Box */}
                <div className="flex gap-2 items-center relative min-w-0">
                  <div className="relative flex-1 min-w-0 flex items-center">
                    <Search
                      size={13}
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#a9f2d5]/70"
                    />
                    <input
                      type="text"
                      data-testid="quick-add-strain-registry-input"
                      data-mini-search="modal-strain-mini-search"
                      value={quickStrainInput}
                      onChange={(e) => setQuickStrainInput(e.target.value)}
                      onKeyDown={handleQuickAddStrainFromInput}
                      placeholder={`Search ${availableSavedStrains.length} saved strains or type new...`}
                      className="w-full min-w-0 h-9 rounded-[4px] bg-[#06110c] border border-[#a9f2d5]/35 pl-8 pr-3 text-xs text-white placeholder-[#a9f2d5]/45 focus:outline-none focus:border-[#a9f2d5]"
                    />
                  </div>
                  <button
                    type="button"
                    data-testid="quick-add-strain-registry-btn"
                    onClick={handleQuickAddStrainFromInput}
                    className="qvault-emerald-liquid-cta-btn !h-9 !min-h-0 !px-3 !py-0 text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                      <Plus size={12} />
                      <span>Add Row</span>
                  </button>
                </div>

                {filteredSavedStrains.length > 0 && (
                  <div
                    className="flex flex-wrap gap-2.5 max-h-36 overflow-y-auto pr-1"
                    data-testid="saved-strains-quick-select-bar"
                  >
                    {filteredSavedStrains.map((savedStrain, savedIdx) => {
                      const slug = savedStrain
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, '-');
                      const isAssigned = cartStrains.some(
                        (s) =>
                          s.name.trim().toLowerCase() ===
                          savedStrain.toLowerCase()
                      );
                      const isPendingConfirmDelete =
                        pendingConfirmDeleteStrain?.toLowerCase() ===
                        savedStrain.toLowerCase();
                      const modalPillMetrics = computeDynamicStrainLabelMetrics(
                        savedStrain,
                        'modal-pill',
                        Math.max(180, Math.floor(effectiveTaxonomyWidth * 0.65))
                      );

                      return (
                        <div
                          key={savedStrain}
                          data-active={isAssigned ? 'true' : 'false'}
                          data-zero-ellipsis="true"
                          data-confirming-delete={
                            isPendingConfirmDelete ? 'true' : 'false'
                          }
                          className="taxonomy-compound-pill inline-flex items-stretch transition max-w-full"
                        >
                          {isPendingConfirmDelete ? (
                            <div
                              data-testid={`confirm-delete-strain-overlay-${slug}`}
                              className="px-4 py-2.5 bg-[#410002]/90 text-[#ffb4ab] text-[10px] font-bold inline-flex items-center gap-2"
                            >
                              <span>Delete &ldquo;{savedStrain}&rdquo;?</span>
                              <button
                                type="button"
                                data-testid={`confirm-delete-strain-pill-${slug}`}
                                onClick={() => {
                                  handleDeleteTaxonomyItemClick(
                                    'strain',
                                    savedStrain
                                  );
                                  setPendingConfirmDeleteStrain(null);
                                }}
                                className="px-2 py-1 rounded-[3px] bg-[#ffb4ab] text-[#410002] font-extrabold cursor-pointer"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                data-testid={`cancel-delete-strain-pill-${slug}`}
                                onClick={() =>
                                  setPendingConfirmDeleteStrain(null)
                                }
                                className="px-2 py-1 rounded-[3px] bg-black/50 text-[#e6fff5] hover:text-white cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <>
                              <button
                                type="button"
                                data-testid={`saved-strain-pill-${slug}`}
                                data-zero-ellipsis="true"
                                onClick={() =>
                                  handleQuickToggleSavedStrain(savedStrain)
                                }
                                className={`qvault-hierarchy-pill-label px-5 py-3 text-[11px] font-bold inline-flex items-center gap-2.5 min-w-0 max-w-full cursor-pointer text-left ${
                                  isAssigned ? 'text-[#032419]' : 'text-[#e6fff5]'
                                }`}
                              >
                                <span
                                  className={`font-mono tabular-nums text-[10px] shrink-0 pl-1 ${
                                    isAssigned
                                      ? 'text-[#032419]/80'
                                      : 'text-[#a9f2d5]/85'
                                  }`}
                                >
                                  {savedIdx + 1}.
                                </span>
                                <span
                                  data-zero-ellipsis="true"
                                  style={{
                                    fontSize: `${modalPillMetrics.fontSizePx}px`,
                                    lineHeight: modalPillMetrics.lineHeight,
                                    letterSpacing: `${modalPillMetrics.letterSpacingEm}em`,
                                    whiteSpace: 'normal',
                                    overflowWrap: 'normal',
                                    wordBreak: 'normal',
                                  }}
                                  className="pr-0.5"
                                >
                                  {savedStrain}
                                </span>
                                {isAssigned && (
                                  <Check size={11} strokeWidth={3} className="shrink-0" />
                                )}
                              </button>
                              <button
                                type="button"
                                aria-label={`Edit strain ${savedStrain}`}
                                title={`Rename "${savedStrain}" across vault`}
                                data-testid={`taxonomy-manage-edit-btn-strain-${slug}`}
                                onClick={() =>
                                  handleStartEditTaxonomyItem('strain', savedStrain)
                                }
                                className="px-3 py-3 text-[#a9f2d5]/75 hover:text-[#a9f2d5] hover:bg-white/[0.04] cursor-pointer inline-flex items-center justify-center shrink-0"
                              >
                                <Edit2 size={10} />
                              </button>
                              <button
                                type="button"
                                aria-label={`Delete strain ${savedStrain}`}
                                title={`Confirm delete "${savedStrain}" from system memory`}
                                data-testid={`taxonomy-manage-delete-btn-strain-${slug}`}
                                onClick={() =>
                                  setPendingConfirmDeleteStrain(savedStrain)
                                }
                                className="px-3 py-3 text-[#ffb4ab]/75 hover:text-[#ffb4ab] hover:bg-white/[0.04] cursor-pointer inline-flex items-center justify-center shrink-0"
                              >
                                <Trash2 size={10} />
                              </button>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {cartStrains.length > 0 && (
                  <div className="space-y-3 pt-1.5 min-w-0">
                    {cartStrains.map((strain, idx) => {
                      const isRowPendingRemove =
                        pendingConfirmRemoveRowId === strain.id;
                      const trimmedHolder = (strain.reservedFor || '').trim();
                      const matchedSavedHolder = trimmedHolder
                        ? buyerHolderOptions.find(
                            (h) => h.toLowerCase() === trimmedHolder.toLowerCase()
                          ) || null
                        : null;
                      const showCustomHolderInput = Boolean(
                        customReserveStrainIds[strain.id] ||
                          (trimmedHolder && !matchedSavedHolder)
                      );
                      const effectiveSelectValue = showCustomHolderInput
                        ? 'custom'
                        : matchedSavedHolder
                        ? `buyer:${matchedSavedHolder}`
                        : strain.allocation === 'personal'
                        ? 'personal'
                        : strain.allocation === 'open'
                        ? 'open'
                        : isProductPersonalSelected
                        ? 'personal'
                        : 'open';
                      const rowLabelText = `Strain #${idx + 1}${
                        strain.name.trim() ? ` · ${strain.name.trim()}` : ''
                      }${trimmedHolder ? ` · ${trimmedHolder}` : ''}`;
                      const rowMetrics = computeDynamicStrainLabelMetrics(
                        rowLabelText,
                        'modal-row',
                        Math.max(200, effectiveTaxonomyWidth - 48)
                      );
                      return (
                        <div
                          key={strain.id}
                          data-testid="nested-cart-strain-row"
                          data-strain-row-id={strain.id}
                          data-strain-row-inset="expanded"
                          data-zero-ellipsis="true"
                          className="element-silhouette-shade-in rounded-[6px] p-5 sm:p-5 bg-[#050c09]/95 border border-[#a9f2d5]/28 space-y-3.5 min-w-0"
                        >
                          <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-2.5 gap-y-1.5 px-1.5 py-0.5 min-w-0">
                            <span
                              data-zero-ellipsis="true"
                              data-strain-word-wrap="whole-word"
                              style={{
                                fontSize: `${rowMetrics.fontSizePx}px`,
                                lineHeight: rowMetrics.lineHeight,
                                letterSpacing: `${rowMetrics.letterSpacingEm}em`,
                                whiteSpace: 'normal',
                                wordBreak: 'normal',
                                overflowWrap: 'normal',
                              }}
                              className="font-mono font-bold uppercase tracking-wider text-[#a9f2d5] tabular-nums min-w-[8.5rem] flex-[1_1_8.5rem]"
                            >
                              {rowLabelText}
                            </span>
                            {isRowPendingRemove ? (
                              <div
                                data-testid={`confirm-remove-nested-strain-row-${idx}`}
                                className="inline-flex flex-wrap items-center gap-1.5 bg-[#410002]/85 rounded-[4px] px-2.5 py-1.5 text-[10px] font-bold text-[#ffb4ab] shrink-0 ml-auto"
                              >
                                <span>
                                  Remove &ldquo;{strain.name.trim() || `#${idx + 1}`}&rdquo;?
                                </span>
                                <button
                                  type="button"
                                  data-testid={`confirm-remove-nested-strain-btn-${idx}`}
                                  onClick={() => {
                                    handleRemoveCartStrain(strain.id);
                                    setPendingConfirmRemoveRowId(null);
                                  }}
                                  className="px-2 py-0.5 rounded-[3px] bg-[#ffb4ab] text-[#410002] font-extrabold cursor-pointer"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  data-testid={`cancel-remove-nested-strain-btn-${idx}`}
                                  onClick={() => setPendingConfirmRemoveRowId(null)}
                                  className="px-2 py-0.5 rounded-[3px] bg-black/50 text-[#e6fff5] hover:text-white cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                aria-label={`Remove nested strain ${idx + 1}`}
                                data-testid={`request-remove-nested-strain-btn-${idx}`}
                                onClick={() => setPendingConfirmRemoveRowId(strain.id)}
                                className="rounded-[4px] px-3 py-1.5 bg-[#410002]/45 hover:bg-[#410002]/85 text-[#ffb4ab] border-0 text-[10px] font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                              >
                                <Trash2 size={11} />
                                <span>Remove</span>
                              </button>
                            )}
                          </div>

                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 min-w-0">
                          <div className="sm:col-span-4">
                            <label className="block text-[10px] uppercase tracking-wider text-[#d8f8ea]/80 mb-1">
                              Strain Name *
                            </label>
                            <input
                              type="text"
                              data-testid={`nested-strain-name-${idx}`}
                              value={strain.name}
                              onChange={(e) =>
                                handleUpdateCartStrain(
                                  strain.id,
                                  'name',
                                  e.target.value
                                )
                              }
                              placeholder="e.g. Pineapple Zushi"
                              className="w-full rounded-[4px] bg-[#0a1410] border border-[#a9f2d5]/30 px-2.5 py-1.5 text-xs text-white placeholder-[#a9f2d5]/40 focus:outline-none focus:border-[#a9f2d5]"
                            />
                          </div>

                          <div className="sm:col-span-4">
                            <label className="block text-[10px] uppercase tracking-wider text-[#d8f8ea]/80 mb-1">
                              Lineage
                            </label>
                            <input
                              type="text"
                              data-testid={`nested-strain-lineage-${idx}`}
                              value={strain.lineage || ''}
                              onChange={(e) =>
                                handleUpdateCartStrain(
                                  strain.id,
                                  'lineage',
                                  e.target.value
                                )
                              }
                              placeholder="e.g. Pineapple Express × Zushi"
                              className="w-full rounded-[4px] bg-[#0a1410] border border-[#a9f2d5]/30 px-2.5 py-1.5 text-xs text-white placeholder-[#a9f2d5]/40 focus:outline-none focus:border-[#a9f2d5]"
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <label className="block text-[10px] uppercase tracking-wider text-[#d8f8ea]/80 mb-1">
                              Qty *
                            </label>
                            <input
                              type="number"
                              step="any"
                              min="0"
                              data-testid={`nested-strain-count-${idx}`}
                              value={
                                strain.count !== undefined ? String(strain.count) : ''
                              }
                              onChange={(e) =>
                                handleUpdateCartStrain(
                                  strain.id,
                                  'count',
                                  e.target.value === ''
                                    ? 0
                                    : Math.max(0, parseFloat(e.target.value) || 0)
                                )
                              }
                              placeholder="e.g. 2"
                              className="w-full rounded-[4px] bg-[#0a1410] border border-[#a9f2d5]/30 px-2.5 py-1.5 text-xs font-mono tabular-nums text-[#E6FFF5] placeholder-[#a9f2d5]/40 focus:outline-none focus:border-[#a9f2d5]"
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <label className="block text-[10px] uppercase tracking-wider text-[#d8f8ea]/80 mb-1">
                              Unit
                            </label>
                            <select
                              data-testid={`nested-strain-unit-${idx}`}
                              value={strain.unit || unit}
                              onChange={(e) =>
                                handleUpdateCartStrain(
                                  strain.id,
                                  'unit',
                                  e.target.value
                                )
                              }
                              className="emerald-glass-select w-full rounded-[4px] bg-[#0a1410] border border-[#a9f2d5]/30 px-2 py-1.5 text-xs font-mono tabular-nums text-[#A9F2D5] focus:outline-none focus:border-[#a9f2d5]"
                            >
                              <option value="oz">oz</option>
                              <option value="g">g</option>
                              <option value="carts">carts</option>
                              <option value="mg">mg</option>
                              <option value="ml">ml</option>
                              <option value="drops">drops</option>
                              <option value="capsules">caps</option>
                              <option value="units">units</option>
                            </select>
                          </div>
                        </div>

                        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 min-w-0">
                          <label className="text-[10px] uppercase tracking-wider text-[#d8f8ea]/80 shrink-0">
                            For
                          </label>
                          <select
                            data-testid={`nested-strain-reserve-select-${idx}`}
                            value={effectiveSelectValue}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val === 'personal') {
                                setCustomReserveStrainIds((prev) => ({
                                  ...prev,
                                  [strain.id]: false,
                                }));
                                handleSetStrainAllocation(strain.id, {
                                  reservedFor: undefined,
                                  allocation: 'personal',
                                });
                              } else if (val === 'open') {
                                setCustomReserveStrainIds((prev) => ({
                                  ...prev,
                                  [strain.id]: false,
                                }));
                                handleSetStrainAllocation(strain.id, {
                                  reservedFor: undefined,
                                  allocation: 'open',
                                });
                              } else if (val.startsWith('buyer:')) {
                                const pickedHolder = val.slice('buyer:'.length);
                                setCustomReserveStrainIds((prev) => ({
                                  ...prev,
                                  [strain.id]: false,
                                }));
                                handleSetStrainAllocation(strain.id, {
                                  reservedFor: pickedHolder,
                                  allocation: undefined,
                                });
                              } else if (val === 'custom') {
                                setCustomReserveStrainIds((prev) => ({
                                  ...prev,
                                  [strain.id]: true,
                                }));
                                if (matchedSavedHolder) {
                                  handleSetStrainAllocation(strain.id, {
                                    reservedFor: '',
                                    allocation: undefined,
                                  });
                                }
                              }
                            }}
                            className="emerald-glass-select rounded-[4px] bg-[#0a1410] border border-[#a9f2d5]/30 px-2.5 py-1.5 text-xs text-[#E6FFF5] focus:outline-none focus:border-[#a9f2d5]"
                          >
                            <option value="personal">Personal</option>
                            <option value="open">Open</option>
                            {buyerHolderOptions.map((holder) => (
                              <option key={holder} value={`buyer:${holder}`}>
                                {holder}
                              </option>
                            ))}
                            <option value="custom">Custom name…</option>
                          </select>
                          {showCustomHolderInput && (
                            <input
                              type="text"
                              data-testid={`nested-strain-reserve-input-${idx}`}
                              value={strain.reservedFor || ''}
                              onChange={(e) =>
                                handleSetStrainAllocation(strain.id, {
                                  reservedFor: e.target.value,
                                  allocation: undefined,
                                })
                              }
                              placeholder="Person's name..."
                              className="flex-1 min-w-[130px] rounded-[4px] bg-[#0a1410] border border-amber-300/40 px-2.5 py-1.5 text-xs text-amber-200 placeholder-[#a9f2d5]/40 focus:outline-none focus:border-amber-300"
                            />
                          )}
                        </div>

                        <div>
                          <label className="block text-[10px] uppercase tracking-wider text-[#d8f8ea]/80 mb-1">
                            Strain Notes
                          </label>
                          <textarea
                            rows={2}
                            data-testid={`nested-strain-notes-${idx}`}
                            value={strain.notes || ''}
                            onChange={(e) =>
                              handleUpdateCartStrain(
                                strain.id,
                                'notes',
                                e.target.value
                              )
                            }
                            placeholder="Terpene profile & strain notes..."
                            className="w-full rounded-[4px] bg-[#0a1410] border border-[#a9f2d5]/30 px-2.5 py-1.5 text-xs text-white placeholder-[#a9f2d5]/40 whitespace-pre-wrap focus:outline-none focus:border-[#a9f2d5] resize-y"
                          />
                        </div>
                      </div>
                    );
                  })}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 3-Column Stock Row with Locked Single-Line Header Rows & Consolidated 40px Controls on Desktop */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div className="min-w-0">
              <div className="flex items-center justify-between gap-1.5 h-5 min-h-[22px] mb-1.5">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#d8f8ea] whitespace-nowrap truncate">
                  Current Stock ({unit}) *
                </label>
              </div>
              {hasStrains ? (
                <div
                  data-testid="product-modal-strain-rollup-stock"
                  title={`Auto summed from ${cartStrains.length} strain ${cartStrains.length === 1 ? 'entry' : 'entries'}`}
                  className="w-full h-10 bg-[#08130e] border border-[#a9f2d5]/30 rounded-[5px] px-3 flex items-center justify-between gap-1.5"
                >
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#A9F2D5] truncate">
                    {cartStrains.length}{' '}
                    {cartStrains.length === 1 ? 'strain' : 'strains'}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      data-testid="product-modal-strain-rollup-value"
                      className="text-sm font-bold font-mono tabular-nums text-[#E6FFF5]"
                    >
                      {numStock} {unit}
                    </span>
                    {showCartFillControl && unit === 'carts' && (
                      <span
                        data-testid="product-modal-cart-net-grams"
                        className="text-[10px] font-mono tabular-nums text-[#a9f2d5]"
                      >
                        ({liveMath.currentStockNetWeightGrams} g)
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <div className="relative flex items-center w-full h-10">
                  <input
                    type="number"
                    step="any"
                    min="0"
                    required
                    value={stock}
                    onChange={(e) => handleStockInputChange(e.target.value)}
                    placeholder="e.g. 28.0"
                    className={`w-full h-10 bg-[#08130e] border border-[#a9f2d5]/30 rounded-[5px] pl-3.5 ${
                      showCartFillControl && unit === 'carts' ? 'pr-16' : 'pr-3.5'
                    } text-sm text-white font-mono tabular-nums placeholder-[#a9f2d5]/40 focus:outline-none focus:border-[#a9f2d5]`}
                  />
                  {showCartFillControl && unit === 'carts' && (
                    <span
                      data-testid="product-modal-cart-net-grams"
                      className="pointer-events-none absolute right-2.5 text-[10px] font-mono tabular-nums text-[#a9f2d5]"
                    >
                      = {liveMath.currentStockNetWeightGrams} g
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="min-w-0">
              <div className="flex items-center justify-between gap-1.5 h-5 min-h-[22px] mb-1.5">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#d8f8ea] whitespace-nowrap truncate">
                  Batch Qty ({unit})
                </label>
              </div>
              <input
                type="number"
                step="any"
                min="0.01"
                data-testid="product-modal-batch-qty-input"
                value={batchInitialStock}
                onChange={(e) => setBatchInitialStock(e.target.value)}
                placeholder={stock || '28.0'}
                className="w-full h-10 bg-[#08130e] border border-[#a9f2d5]/30 rounded-[5px] px-3.5 text-sm text-white font-mono tabular-nums placeholder-[#a9f2d5]/40 focus:outline-none focus:border-[#a9f2d5]"
              />
            </div>

            <div className="min-w-0">
              <div className="flex items-center justify-between gap-1.5 h-5 min-h-[22px] mb-1.5">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#d8f8ea] whitespace-nowrap truncate">
                  Low Stock Alert ({unit})
                </label>
              </div>
              <div
                data-testid="low-stock-alert-compound-control"
                className="flex items-center w-full h-10 bg-[#08130e] border border-[#a9f2d5]/30 rounded-[5px] overflow-hidden focus-within:border-[#a9f2d5]"
              >
                <input
                  type="number"
                  step="any"
                  min="0"
                  disabled={!lowStockWarningEnabled}
                  value={threshold}
                  onChange={(e) => setThreshold(e.target.value)}
                  className="flex-1 min-w-0 h-full bg-transparent px-3 text-sm text-white font-mono tabular-nums focus:outline-none disabled:opacity-45"
                />
                <button
                  type="button"
                  data-testid="toggle-low-stock-warning-btn"
                  onClick={() => setLowStockWarningEnabled((prev) => !prev)}
                  className={`h-full px-2.5 text-[10px] font-mono font-bold uppercase tracking-wider transition cursor-pointer shrink-0 ${
                    lowStockWarningEnabled
                      ? 'bg-[#a9f2d5] text-[#032419]'
                      : 'bg-white/5 text-[#d8f8ea]/70 hover:text-white'
                  }`}
                  title="Toggle low stock alert warning on or off for this product"
                >
                  {lowStockWarningEnabled ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>
          </div>

          {/* Pricing Details: Batch Cost ($) & Unit Price ($) with Vertically Centered Currency Prefixes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-start">
            <div>
              <div className="flex items-center justify-between gap-1.5 min-h-[22px] mb-1.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#67e8f9]">
                  Batch Cost ($)
                </label>
                <span className="text-[10px] font-mono tabular-nums text-[#d8f8ea]/75">
                  ${liveMath.unitCost1g.toFixed(2)}/{unit} · {formatQuantityWithUnit(numBatchQty, unit)}
                  {showCartFillControl && unit === 'carts'
                    ? ` (${liveMath.batchNetWeightGrams} g)`
                    : ''}
                </span>
              </div>
              <div className="relative flex items-center">
                <span
                  data-testid="product-modal-cost-dollar-prefix"
                  className="pointer-events-none select-none absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-mono font-bold text-[#67e8f9] leading-none"
                >
                  $
                </span>
                <input
                  type="number"
                  step="any"
                  min="0"
                  aria-label="Batch Cost ($)"
                  value={totalPurchasePaid}
                  onChange={(e) => setTotalPurchasePaid(e.target.value)}
                  placeholder="$0.00"
                  className="w-full h-10 bg-[#08130e] border border-[#22d3ee]/40 rounded-[5px] pl-7 pr-3.5 text-sm text-white font-mono tabular-nums placeholder-[#a9f2d5]/40 focus:outline-none focus:border-[#67e8f9]"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-1.5 min-h-[22px] mb-1.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#a9f2d5]">
                  Unit Price / 1 {unit} ($)
                </label>
                <span className="text-[10px] font-mono tabular-nums text-[#a9f2d5]/85">
                  {showCartFillControl && unit === 'carts'
                    ? `$${liveMath.sellPricePerGramEquivalent.toFixed(2)}/g · ${effectiveCartFillGrams} g/cart`
                    : `${formatQuantityWithUnit(0.5, unit)}: $${liveMath.sellPriceHalfGram.toFixed(2)}`}
                </span>
              </div>
              <div className="relative flex items-center">
                <span
                  data-testid="product-modal-price-dollar-prefix"
                  className="pointer-events-none select-none absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-mono font-bold text-[#a9f2d5] leading-none"
                >
                  $
                </span>
                <input
                  type="number"
                  step="any"
                  min="0"
                  aria-label={`Unit Price / 1 ${unit} ($)`}
                  value={sellingPricePerUnit}
                  onChange={(e) => setSellingPricePerUnit(e.target.value)}
                  placeholder="$0.00"
                  className="w-full h-10 bg-[#08130e] border border-[#a9f2d5]/40 rounded-[5px] pl-7 pr-3.5 text-sm text-white font-mono tabular-nums placeholder-[#a9f2d5]/40 focus:outline-none focus:border-[#a9f2d5]"
                />
              </div>
            </div>
          </div>

          {/* Compact Single-Line Live Math Strip — Unboxed on 0.65px Cool-Silver Hairline */}
          {(numTotalPaid !== undefined || numSellUnit !== undefined) && (
            <div
              data-testid="product-modal-compact-math-strip"
              data-unboxed-section="true"
              className="py-2.5 border-y-[0.65px] border-[#dceee8]/18 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs font-mono tabular-nums"
            >
              <div className="flex items-center gap-1.5 text-[#a9f2d5]">
                <Calculator size={13} className="shrink-0" />
                <span className="text-[#d8f8ea]">Cost:</span>
                <strong className="text-white">
                  ${liveMath.unitCost1g.toFixed(2)}/{unit}
                </strong>
                {showCartFillControl && unit === 'carts' && (
                  <span className="text-[11px] text-[#d8f8ea]/75">
                    (${liveMath.costPerGramEquivalent.toFixed(2)}/g)
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-[#d8f8ea]">Retail:</span>
                <strong className="text-[#a9f2d5]">
                  ${liveMath.sellPrice1g.toFixed(2)}/{unit}
                </strong>
                <span className="text-[11px] text-[#a9f2d5]/80">
                  {showCartFillControl && unit === 'carts'
                    ? `(${effectiveCartFillGrams} g/cart · $${liveMath.sellPricePerGramEquivalent.toFixed(2)}/g)`
                    : `(${formatQuantityWithUnit(0.5, unit)}: $${liveMath.sellPriceHalfGram.toFixed(2)})`}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-[#d8f8ea]">Margin:</span>
                <strong
                  className={
                    liveMath.marginPer1g >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }
                >
                  {liveMath.marginPer1g >= 0
                    ? `+$${liveMath.marginPer1g.toFixed(2)}`
                    : `-$${Math.abs(liveMath.marginPer1g).toFixed(2)}`}
                  /{unit}
                </strong>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-[#d8f8ea]">Batch Profit:</span>
                <strong
                  className={
                    liveMath.totalBatchProfit >= 0
                      ? 'text-emerald-400'
                      : 'text-rose-400'
                  }
                >
                  {liveMath.totalBatchProfit >= 0
                    ? `+$${liveMath.totalBatchProfit.toFixed(2)}`
                    : `-$${Math.abs(liveMath.totalBatchProfit).toFixed(2)}`}
                </strong>
                <span className="text-[11px] text-[#d8f8ea]/75">
                  ({liveMath.markupPct.toFixed(0)}%)
                </span>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#d8f8ea] mb-1.5">
              Notes &amp; Effects
            </label>
            <AutoFitNoteTextarea
              minRows={2}
              maxRows={6}
              value={notes}
              onChange={setNotes}
              placeholder="Aroma, expected profile, reserve allocation, storage tips..."
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#d8f8ea] mb-1.5">
              Tags
            </label>
            <div className="space-y-2">
              <div className="flex flex-wrap gap-1.5">
                {SUGGESTED_PRODUCT_TAGS.map((tag) => {
                  const isSelected = tags.includes(tag);
                  return (
                    <button
                      type="button"
                      key={tag}
                      data-active={isSelected ? 'true' : 'false'}
                      onClick={() => toggleTag(tag)}
                      className={`rounded-[4px] px-2.5 py-1 text-xs font-bold transition cursor-pointer border ${
                        isSelected
                          ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                          : 'bg-[#06140f]/80 text-[#d8f8ea]/85 hover:bg-[#0b2219] hover:text-white border-[#a9f2d5]/24'
                      }`}
                    >
                      #{tag}
                    </button>
                  );
                })}
              </div>

              <div className="flex gap-2 pt-1 items-center">
                <input
                  type="text"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={handleAddCustomTag}
                  placeholder="Custom tag..."
                  className="flex-1 h-9 bg-[#08130e] border border-[#a9f2d5]/30 rounded-[4px] px-3 text-xs text-white placeholder-[#a9f2d5]/40 focus:outline-none focus:border-[#a9f2d5]"
                />
                <button
                  type="button"
                  onClick={handleAddCustomTag}
                  className="qvault-emerald-liquid-cta-btn !h-9 !min-h-0 !px-3 !py-0 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Plus size={12} />
                  <span>Add Tag</span>
                </button>
              </div>
            </div>
          </div>

          </div>

          <div
            data-modal-footer-bar="true"
            className="shrink-0 qvault-geometric-action-bar flex items-center justify-between gap-3"
          >
            {initialProduct && onDeleteProduct ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onDeleteProduct(initialProduct);
                }}
                className="qvault-crimson-liquid-danger-btn text-xs"
              >
                <Trash2 size={14} />
                <span>Delete Product</span>
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={requestClose}
                className="qvault-obsidian-ghost-cancel-btn text-xs sm:text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="qvault-emerald-liquid-cta-btn text-xs sm:text-sm"
              >
                {initialProduct ? 'Save Changes' : 'Create Product'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};

