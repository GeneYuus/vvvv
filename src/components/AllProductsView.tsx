import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import type {
  Product,
  CartStrainEntry,
  DosageLog,
  CustomerTransaction,
  Customer,
  CategoryDefinition,
  ArchivedBatchRecord,
} from '../types.ts';
import {
  computeProductPricingMath,
  formatCartFillGramsLabel,
  formatQuantityWithUnit,
  getEffectiveCartFillGrams,
  isCartridgeUnitOrCategory,
  isProductReserved,
  isProductPersonal,
  isProductMixedPersonalReserve,
  isProductLowStock,
  isIncludedInCurrentBatchCostBasis,
  getProductReserveHolder,
  getProductStrainReserveHolders,
  formatCompactStrainSlotLabel,
  matchesProductSearchAndTaxonomy,
  sortProductsByTaxonomyCriteria,
  getSavedBrandsRegistry,
  getSavedCartTypesRegistry,
  getSavedStrainsRegistry,
  rememberBrandInRegistry,
  rememberCartTypeInRegistry,
  rememberStrainsInRegistry,
  computeTaxonomyMergeSplitDiffPreview,
  type ArchiveRestoreMode,
  type CategoryInput,
  type TaxonomyLifecycleTier,
  type TaxonomySortOption,
  type TaxonomyMergeSplitMode,
  type BulkProductTaxonomyReassignmentInput,
} from '../utils/apothecaryStore.ts';
import type { PlatformDesignMode } from '../utils/platform.ts';
import { useEphemeralModalDraftContinuity } from '../utils/ephemeralModalDraftVault.ts';
import { useRegisterWorkspaceModal } from '../utils/modalCoordinator.ts';
import { MatrixNumber } from './MatrixNumber.tsx';
import { AutoFitNoteText, AutoFitNoteTextarea } from './AutoFitNote.tsx';
import { computeDynamicStrainLabelMetrics } from '../utils/fluentSizing.ts';
import { useContainerWidth } from '../hooks/useContainerWidth.ts';
import { EmptyFractalGlassLattice } from './EmptyFractalGlassLattice.tsx';
import {
  AngularCollapsibleSection,
  EmeraldGlassChevron,
} from './AngularCollapsibleSection.tsx';
import { VoronoiPageHeaderBanner } from './VoronoiPageHeaderBanner.tsx';
import {
  Edit2,
  Trash2,
  Check,
  X,
  PlusCircle,
  DollarSign,
  Star,
  Lock,
  Sparkles,
  Users,
  Layers,
  Archive,
  RotateCcw,
  Search,
  Bell,
  BellOff,
  ChevronDown,
  SlidersHorizontal,
} from 'lucide-react';
import {
  EmeraldGlassDoseDropperSvg,
  EmeraldGlassSaleLedgerSvg,
  EmeraldGlassEditPencilSvg,
  EmeraldGlassDeleteTrashSvg,
  EmeraldGlassArchiveBoxSvg,
  EmeraldGlassSaveInPlaceSvg,
  EmeraldGlassClearCloseSvg,
} from './EmeraldGlassIcons.tsx';

interface AllProductsViewProps {
  products: Product[];
  allProducts?: Product[];
  archivedProducts?: Product[];
  archivedBatches?: ArchivedBatchRecord[];
  allProductsCount: number;
  logs: DosageLog[];
  transactions: CustomerTransaction[];
  customers?: Customer[];
  categories: CategoryDefinition[];
  onOpenBatchMerger?: () => void;
  designMode: PlatformDesignMode;
  categoryFilter: string;
  onSelectCategoryFilter: (cat: string) => void;
  lowStockCount: number;
  tagFilter: string | null;
  onSelectTagFilter: (tag: string | null) => void;
  allProductTags: string[];
  searchQuery: string;
  onResetFilters: () => void;
  onOpenCategoryManager: () => void;
  onSelectProduct: (productId: string) => void;
  onEditProductModal: (product: Product) => void;
  onInlineSaveProduct: (productData: {
    id: string;
    name: string;
    brand?: string;
    stock: number;
    batchInitialStock: number;
    unit: string;
    category: string;
    productSubType?: string;
    cartType?: string;
    cartFillGrams?: number;
    cartStrains?: CartStrainEntry[];
    creationOptions?: string[];
    lowStockThreshold: number;
    lowStockWarningEnabled?: boolean;
    totalPurchaseCost?: number;
    purchasePrice?: number;
    sellingPrice?: number;
    strainOrigin?: string;
    notes?: string;
    tags?: string[];
  }) => void;
  onArchiveProduct?: (product: Product) => void;
  onRestoreArchivedProduct?: (
    productId: string,
    options: {
      mode: ArchiveRestoreMode;
      customStock?: number;
      lowStockWarningEnabled?: boolean;
    }
  ) => void;
  onRestoreArchivedBatchGroup?: (
    archiveBatchGroupId: string,
    batchLabel?: string
  ) => void;
  onToggleLowStockWarning?: (product: Product, enabled: boolean) => void;
  onDeleteProduct: (product: Product) => void;
  onQuickAdjustStock: (product: Product) => void;
  onLogDose: (productId: string, cartStrainId?: string) => void;
  onEditLog?: (log: DosageLog) => void;
  onLogTransaction: (productId: string) => void;
  onOpenStockPdf?: () => void;
  selectedBrand?: string;
  selectedStrain?: string;
  selectedProductType?: string;
  selectedCreationOption?: string;
  taxonomySort?: TaxonomySortOption;
  expandedStrainProductIds?: Record<string, boolean>;
  onToggleProductStrainBox?: (productId: string, nextOpen?: boolean) => void;
  onResetTaxonomyFilters?: () => void;
  savedBrands?: string[];
  savedCartTypes?: string[];
  savedStrains?: string[];
  onAddCategory?: (input: CategoryInput) => void;
  onUpdateCategory?: (id: string, input: Partial<CategoryInput>) => void;
  onDeleteCategory?: (id: string, fallbackCategoryName?: string) => void;
  onRenameTaxonomyItem?: (
    tier: TaxonomyLifecycleTier,
    oldName: string,
    newName: string
  ) => void;
  onDeleteTaxonomyItem?: (
    tier: TaxonomyLifecycleTier,
    targetName: string
  ) => void;
  onAddTaxonomyItem?: (tier: TaxonomyLifecycleTier, newName: string) => void;
  onBulkReassignTaxonomy?: (input: BulkProductTaxonomyReassignmentInput) => void;
}

const EMPTY_STRING_ARRAY: string[] = [];

export const AllProductsView: React.FC<AllProductsViewProps> = ({
  products,
  allProducts,
  archivedProducts = [],
  archivedBatches = [],
  allProductsCount,
  logs,
  transactions,
  customers = [],
  categories,
  onOpenBatchMerger,
  designMode,
  categoryFilter,
  onSelectCategoryFilter,
  lowStockCount,
  tagFilter,
  onSelectTagFilter,
  allProductTags,
  searchQuery,
  onResetFilters,
  onOpenCategoryManager,
  onSelectProduct,
  onEditProductModal,
  onInlineSaveProduct,
  onArchiveProduct,
  onRestoreArchivedProduct,
  onRestoreArchivedBatchGroup,
  onToggleLowStockWarning,
  onDeleteProduct,
  onQuickAdjustStock,
  onLogDose,
  onEditLog,
  onLogTransaction,
  selectedBrand = '',
  selectedStrain = '',
  selectedProductType = '',
  selectedCreationOption = '',
  taxonomySort = 'default',
  expandedStrainProductIds = {},
  onToggleProductStrainBox,
  onResetTaxonomyFilters,
  savedBrands = EMPTY_STRING_ARRAY,
  savedCartTypes = EMPTY_STRING_ARRAY,
  savedStrains = EMPTY_STRING_ARRAY,
  onAddCategory,
  onUpdateCategory,
  onDeleteCategory,
  onRenameTaxonomyItem,
  onDeleteTaxonomyItem,
  onAddTaxonomyItem,
  onBulkReassignTaxonomy,
}) => {
  const isFluent = designMode === 'windows-fluent';
  const surfaceCardClass = isFluent ? 'fluent-mica-surface' : 'm3-tonal-surface';

  // Active Inventory vs. Sold-Out Product Archive Toggle
  const [catalogViewMode, setCatalogViewMode] = useState<'active' | 'archive'>(
    categoryFilter === 'ARCHIVED' ? 'archive' : 'active'
  );
  const [restoreSettingsById, setRestoreSettingsById] = useState<
    Record<
      string,
      {
        mode: ArchiveRestoreMode;
        customStock: string;
        lowStockWarningEnabled: boolean;
      }
    >
  >({});

  useEffect(() => {
    if (categoryFilter === 'ARCHIVED' && catalogViewMode !== 'archive') {
      setCatalogViewMode('archive');
    } else if (
      categoryFilter !== 'ARCHIVED' &&
      categoryFilter !== 'ALL' &&
      catalogViewMode === 'archive'
    ) {
      // Allow category chips inside archive or top navbar to filter archive or switch
    }
  }, [categoryFilter]);

  // Edit Mode state — Delete buttons are ONLY revealed when Edit Mode is active or when inline-editing a specific item
  const [isCatalogEditMode, setIsCatalogEditMode] = useState(false);
  const [inlineEditId, setInlineEditId] = useState<string | null>(null);
  const [isCatalogToolsMenuOpen, setIsCatalogToolsMenuOpen] = useState(false);
  const catalogToolsBtnRef = useRef<HTMLButtonElement | null>(null);
  const catalogToolsMenuRef = useRef<HTMLDivElement | null>(null);
  const [toolsDropdownPos, setToolsDropdownPos] = useState<{
    top: number;
    right: number;
  } | null>(null);

  const updateCatalogToolsDropdownPos = useCallback(() => {
    if (typeof window === 'undefined' || !catalogToolsBtnRef.current) return;
    const rect = catalogToolsBtnRef.current.getBoundingClientRect();
    const top = Math.min(window.innerHeight - 210, Math.max(8, rect.bottom + 6));
    const maxRight = Math.max(8, window.innerWidth - 232);
    const right = Math.min(maxRight, Math.max(8, window.innerWidth - rect.right));
    setToolsDropdownPos({ top, right });
  }, []);

  useEffect(() => {
    if (!isCatalogToolsMenuOpen) return;
    updateCatalogToolsDropdownPos();
    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      const inButton = catalogToolsBtnRef.current?.contains(target) ?? false;
      const inMenu = catalogToolsMenuRef.current?.contains(target) ?? false;
      if (!inButton && !inMenu) {
        setIsCatalogToolsMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsCatalogToolsMenuOpen(false);
      }
    };
    const handleViewportDismiss = () => {
      setIsCatalogToolsMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, { passive: true });
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', updateCatalogToolsDropdownPos, { passive: true });
    window.addEventListener('scroll', handleViewportDismiss, {
      capture: true,
      passive: true,
    });
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', updateCatalogToolsDropdownPos);
      window.removeEventListener('scroll', handleViewportDismiss, true);
    };
  }, [isCatalogToolsMenuOpen, updateCatalogToolsDropdownPos]);

  // Multi-Select Bulk Category & Brand-Strain Reassignment Mode State
  const [isBulkSelectMode, setIsBulkSelectMode] = useState(false);
  const [selectedBulkProductIds, setSelectedBulkProductIds] = useState<
    Record<string, boolean>
  >({});
  const [bulkTargetCategory, setBulkTargetCategory] = useState('');
  const [bulkBrandSearch, setBulkBrandSearch] = useState('');
  const [bulkTargetBrand, setBulkTargetBrand] = useState('');
  const [bulkStrainSearch, setBulkStrainSearch] = useState('');
  const [bulkTargetStrain, setBulkTargetStrain] = useState('');
  const [bulkStrainMode, setBulkStrainMode] = useState<'append' | 'replace'>(
    'append'
  );

  // Interactive Taxonomy Merge & Split Diff Previewer Wizard State (Pass 6 & Pass 13 Full-Database Sync)
  const [showTaxonomyDiffWizard, setShowTaxonomyDiffWizard] = useState(false);
  useRegisterWorkspaceModal(Boolean(showTaxonomyDiffWizard && onBulkReassignTaxonomy));
  const [diffWizardMode, setDiffWizardMode] =
    useState<TaxonomyMergeSplitMode>('merge_brands');
  const [sourceBrandA, setSourceBrandA] = useState('');
  const [sourceBrandB, setSourceBrandB] = useState('');
  const [mergedBrandTarget, setMergedBrandTarget] = useState('');
  const [sourceStrainA, setSourceStrainA] = useState('');
  const [sourceStrainB, setSourceStrainB] = useState('');
  const [mergedStrainTarget, setMergedStrainTarget] = useState('');
  const [sourceStrainToSplit, setSourceStrainToSplit] = useState('');
  const [splitStrainTargetsInput, setSplitStrainTargetsInput] = useState('');
  const [showSavedStrainsSublist, setShowSavedStrainsSublist] =
    useState<boolean>(false);
  const [collapsedHierarchyBrands, setCollapsedHierarchyBrands] = useState<
    Record<string, boolean>
  >({});
  const [expandedCatalogRowStrainIds, setExpandedCatalogRowStrainIds] =
    useState<Record<string, boolean>>({});
  const { ref: hierarchyGridRef, width: hierarchyContainerWidth } =
    useContainerWidth<HTMLDivElement>(780);
  const hierarchyGridCols = hierarchyContainerWidth >= 740 ? 2 : 1;
  const perBrandHierarchyWidth = Math.max(
    220,
    Math.floor(
      (hierarchyContainerWidth - (hierarchyGridCols === 2 ? 40 : 24)) /
        hierarchyGridCols
    )
  );

  const selectedBulkIdList = useMemo(
    () =>
      Object.entries(selectedBulkProductIds)
        .filter(([, checked]) => Boolean(checked))
        .map(([id]) => id),
    [selectedBulkProductIds]
  );

  const toggleBulkProductSelection = (productId: string) => {
    setSelectedBulkProductIds((prev) => ({
      ...prev,
      [productId]: !prev[productId],
    }));
  };

  // Client Reserve Holder Sub-Filter inside the Reserved Consignment Section
  const [selectedReserveHolder, setSelectedReserveHolder] = useState<string>('ALL');
  const selectedBrandFilter = selectedBrand;
  const selectedStrainFilter = selectedStrain;
  const selectedProductTypeFilter = selectedProductType;
  const selectedCreationOptionFilter = selectedCreationOption;
  const sortBy = taxonomySort;
  const [isSectionTransitioning, setIsSectionTransitioning] = useState(false);
  const transitionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const activeCatalogTaxonomyCount = [
    selectedBrandFilter,
    selectedStrainFilter,
    selectedProductTypeFilter,
    selectedCreationOptionFilter,
    sortBy !== 'default' ? sortBy : '',
  ].filter(Boolean).length;

  // Inline Edit Form State
  const [editName, setEditName] = useState('');
  const [editBrand, setEditBrand] = useState('');
  const [editCategory, setEditCategory] = useState('Flower');
  const [editStock, setEditStock] = useState('0');
  const [editBatchQty, setEditBatchQty] = useState('1');
  const [editUnit, setEditUnit] = useState('g');
  const [editLowStockWarningEnabled, setEditLowStockWarningEnabled] = useState(true);
  const [editTotalPaid, setEditTotalPaid] = useState('');
  const [editSellPerUnit, setEditSellPerUnit] = useState('');
  const [editNotes, setEditNotes] = useState('');

  // Dedicated Catalog Category Manager Section State
  const [newCatName, setNewCatName] = useState('');
  const [newCatIcon, setNewCatIcon] = useState('🌿');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingCatName, setEditingCatName] = useState('');
  const [editingCatIcon, setEditingCatIcon] = useState('🌿');
  const [pendingDeleteCatId, setPendingDeleteCatId] = useState<string | null>(null);

  // Dedicated Catalog Brand-Strain Hierarchy Section State
  const [hierarchySearch, setHierarchySearch] = useState('');
  const prevHierarchySearchActiveRef = useRef<boolean>(false);
  useEffect(() => {
    const isActive = Boolean(hierarchySearch.trim());
    if (isActive && !prevHierarchySearchActiveRef.current) {
      setShowSavedStrainsSublist(true);
      setCollapsedHierarchyBrands({});
    }
    prevHierarchySearchActiveRef.current = isActive;
  }, [hierarchySearch]);
  const [newBrandInput, setNewBrandInput] = useState('');
  const [newCartTypeInput, setNewCartTypeInput] = useState('');
  const [newStrainInput, setNewStrainInput] = useState('');
  const [editingHierarchyItem, setEditingHierarchyItem] = useState<{
    tier: TaxonomyLifecycleTier;
    oldName: string;
    draftName: string;
  } | null>(null);
  const [pendingConfirmDeleteCatalogStrain, setPendingConfirmDeleteCatalogStrain] =
    useState<string | null>(null);

  const databaseProducts = useMemo(
    () => (allProducts && allProducts.length > 0 ? allProducts : products),
    [allProducts, products]
  );

  const allDatabaseProducts = useMemo(
    () => [...databaseProducts, ...archivedProducts],
    [databaseProducts, archivedProducts]
  );

  const catalogBrandsList = useMemo(
    () => getSavedBrandsRegistry({ savedBrands, products: allDatabaseProducts }),
    [savedBrands, allDatabaseProducts]
  );
  const catalogCartTypesList = useMemo(
    () =>
      getSavedCartTypesRegistry({ savedCartTypes, products: allDatabaseProducts }),
    [savedCartTypes, allDatabaseProducts]
  );
  const catalogStrainsList = useMemo(
    () => getSavedStrainsRegistry({ savedStrains, products: allDatabaseProducts }),
    [savedStrains, allDatabaseProducts]
  );

  const brandStrainHierarchyGroups = useMemo(() => {
    const q = hierarchySearch.trim().toLowerCase();
    const groupsMap = new Map<
      string,
      {
        brandName: string;
        productCount: number;
        types: Set<string>;
        strains: Set<string>;
      }
    >();

    for (const b of catalogBrandsList) {
      if (!b.trim()) continue;
      groupsMap.set(b.toLowerCase(), {
        brandName: b,
        productCount: 0,
        types: new Set<string>(),
        strains: new Set<string>(),
      });
    }

    for (const p of allDatabaseProducts) {
      const bName = (p.brand || p.strainOrigin || 'Unbranded').trim();
      const bKey = bName.toLowerCase();
      let grp = groupsMap.get(bKey);
      if (!grp) {
        grp = {
          brandName: bName,
          productCount: 0,
          types: new Set<string>(),
          strains: new Set<string>(),
        };
        groupsMap.set(bKey, grp);
      }
      grp.productCount += 1;
      const pType = (p.productSubType || p.cartType || '').trim();
      if (pType) grp.types.add(pType);
      if (Array.isArray(p.cartStrains)) {
        for (const s of p.cartStrains) {
          if (s.name && s.name.trim()) grp.strains.add(s.name.trim());
        }
      }
    }

    return Array.from(groupsMap.values())
      .map((g) => ({
        brandName: g.brandName,
        productCount: g.productCount,
        types: Array.from(g.types),
        strains: Array.from(g.strains),
      }))
      .filter((g) => {
        if (!q) return true;
        return (
          g.brandName.toLowerCase().includes(q) ||
          g.types.some((t) => t.toLowerCase().includes(q)) ||
          g.strains.some((s) => s.toLowerCase().includes(q))
        );
      });
  }, [catalogBrandsList, allDatabaseProducts, hierarchySearch]);

  useEphemeralModalDraftContinuity(
    'catalog-inline-edit',
    true,
    () =>
      inlineEditId
        ? {
            catalogViewMode,
            isCatalogEditMode,
            inlineEditId,
            editName,
            editBrand,
            editCategory,
            editStock,
            editBatchQty,
            editUnit,
            editLowStockWarningEnabled,
            editTotalPaid,
            editSellPerUnit,
            editNotes,
          }
        : null,
    (draft) => {
      if (!draft || !draft.inlineEditId) return;
      setCatalogViewMode(draft.catalogViewMode);
      setIsCatalogEditMode(draft.isCatalogEditMode);
      setInlineEditId(draft.inlineEditId);
      setEditName(draft.editName);
      setEditBrand(draft.editBrand);
      setEditCategory(draft.editCategory);
      setEditStock(draft.editStock);
      setEditBatchQty(draft.editBatchQty);
      setEditUnit(draft.editUnit);
      setEditLowStockWarningEnabled(draft.editLowStockWarningEnabled);
      setEditTotalPaid(draft.editTotalPaid);
      setEditSellPerUnit(draft.editSellPerUnit);
      setEditNotes(draft.editNotes);
    }
  );

  useEphemeralModalDraftContinuity(
    'taxonomy-diff-wizard',
    showTaxonomyDiffWizard,
    () =>
      showTaxonomyDiffWizard
        ? {
            diffWizardMode,
            sourceBrandA,
            sourceBrandB,
            mergedBrandTarget,
            sourceStrainA,
            sourceStrainB,
            mergedStrainTarget,
            sourceStrainToSplit,
            splitStrainTargetsInput,
          }
        : null,
    (draft) => {
      if (!draft) return;
      setShowTaxonomyDiffWizard(true);
      setDiffWizardMode(draft.diffWizardMode || 'merge_brands');
      setSourceBrandA(draft.sourceBrandA || '');
      setSourceBrandB(draft.sourceBrandB || '');
      setMergedBrandTarget(draft.mergedBrandTarget || '');
      setSourceStrainA(draft.sourceStrainA || '');
      setSourceStrainB(draft.sourceStrainB || '');
      setMergedStrainTarget(draft.mergedStrainTarget || '');
      setSourceStrainToSplit(draft.sourceStrainToSplit || '');
      setSplitStrainTargetsInput(draft.splitStrainTargetsInput || '');
    },
    { restoreWhenInactive: true }
  );

  const taxonomyDiffPreviewInput = useMemo<BulkProductTaxonomyReassignmentInput>(() => {
    const splitTargets = splitStrainTargetsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    return {
      mode: diffWizardMode,
      productIds: selectedBulkIdList,
      targetCategory: bulkTargetCategory || undefined,
      targetBrand: bulkTargetBrand || undefined,
      targetStrain: bulkTargetStrain || undefined,
      strainMode: bulkStrainMode,
      sourceBrandA: sourceBrandA.trim() || undefined,
      sourceBrandB: sourceBrandB.trim() || undefined,
      mergedBrandTarget: mergedBrandTarget.trim() || undefined,
      sourceStrainA: sourceStrainA.trim() || undefined,
      sourceStrainB: sourceStrainB.trim() || undefined,
      mergedStrainTarget: mergedStrainTarget.trim() || undefined,
      sourceStrainToSplit: sourceStrainToSplit.trim() || undefined,
      splitStrainTargets: splitTargets.length > 0 ? splitTargets : undefined,
    };
  }, [
    diffWizardMode,
    selectedBulkIdList,
    bulkTargetCategory,
    bulkTargetBrand,
    bulkTargetStrain,
    bulkStrainMode,
    sourceBrandA,
    sourceBrandB,
    mergedBrandTarget,
    sourceStrainA,
    sourceStrainB,
    mergedStrainTarget,
    sourceStrainToSplit,
    splitStrainTargetsInput,
  ]);

  const taxonomyDiffPreview = useMemo(
    () =>
      computeTaxonomyMergeSplitDiffPreview(
        {
          products: databaseProducts,
          archivedProducts,
          logs,
          transactions,
          customers,
        },
        taxonomyDiffPreviewInput
      ),
    [
      databaseProducts,
      archivedProducts,
      logs,
      transactions,
      customers,
      taxonomyDiffPreviewInput,
    ]
  );

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
    };
  }, []);

  const triggerSectionGlassMorph = (applyFn: () => void) => {
    if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
    // Execute state update immediately (0ms input delay) with non-blocking 3D glass refraction overlay
    applyFn();
    setIsSectionTransitioning(true);
    transitionTimerRef.current = setTimeout(() => {
      setIsSectionTransitioning(false);
      transitionTimerRef.current = null;
    }, 150);
  };

  const startInlineEdit = (product: Product) => {
    const math = computeProductPricingMath(product);
    setInlineEditId(product.id);
    setEditName(product.name);
    setEditBrand(product.brand || product.strainOrigin || '');
    setEditCategory(product.category || 'Flower');
    setEditStock(String(product.stock));
    setEditBatchQty(String(math.batchQuantity));
    setEditUnit(product.unit || 'g');
    setEditLowStockWarningEnabled(product.lowStockWarningEnabled !== false);
    setEditTotalPaid(
      math.totalPurchasePaid > 0 ? String(math.totalPurchasePaid) : ''
    );
    setEditSellPerUnit(
      product.sellingPrice !== undefined ? String(product.sellingPrice) : ''
    );
    setEditNotes(product.notes || '');
  };

  const cancelInlineEdit = () => {
    setInlineEditId(null);
  };

  const commitInlineEdit = (product: Product) => {
    const trimmed = editName.trim();
    if (!trimmed) return;
    const stockNum = Math.max(0, parseFloat(editStock) || 0);
    const batchNum = Math.max(
      0.01,
      parseFloat(editBatchQty) || stockNum || 1
    );
    const totalPaidNum =
      editTotalPaid !== '' && !isNaN(parseFloat(editTotalPaid))
        ? Math.max(0, parseFloat(editTotalPaid))
        : undefined;
    const sellUnitNum =
      editSellPerUnit !== '' && !isNaN(parseFloat(editSellPerUnit))
        ? Math.max(0, parseFloat(editSellPerUnit))
        : undefined;
    const derivedUnitCost =
      totalPaidNum !== undefined && batchNum > 0
        ? parseFloat((totalPaidNum / batchNum).toFixed(4))
        : undefined;

    onInlineSaveProduct({
      id: product.id,
      name: trimmed,
      brand: editBrand.trim() || undefined,
      stock: stockNum,
      batchInitialStock: batchNum,
      unit: editUnit,
      category: editCategory,
      productSubType: product.productSubType || product.cartType,
      cartType: product.cartType || product.productSubType,
      cartFillGrams: product.cartFillGrams,
      cartStrains: product.cartStrains,
      creationOptions: product.creationOptions,
      lowStockThreshold: product.lowStockThreshold ?? 5.0,
      lowStockWarningEnabled: editLowStockWarningEnabled,
      totalPurchaseCost: totalPaidNum,
      purchasePrice: derivedUnitCost,
      sellingPrice: sellUnitNum,
      strainOrigin: editBrand.trim() || product.strainOrigin,
      notes: editNotes.trim(),
      tags: product.tags,
    });
    setInlineEditId(null);
  };

  const getCategoryIcon = (cat: string) => {
    const found = categories.find(
      (c) => c.name.toLowerCase() === (cat || '').toLowerCase()
    );
    return (
      found?.icon ||
      (cat === 'Cold Cure'
        ? '🧪'
        : cat === 'Cartridge'
        ? '🔋'
        : cat === 'Mushrooms'
        ? '🍄'
        : '🌿')
    );
  };

  const logsByProductId = useMemo(() => {
    const map = new Map<string, DosageLog[]>();
    for (let i = 0; i < logs.length; i++) {
      const l = logs[i];
      const existing = map.get(l.productId);
      if (existing) {
        existing.push(l);
      } else {
        map.set(l.productId, [l]);
      }
    }
    return map;
  }, [logs]);

  const txsByProductId = useMemo(() => {
    const map = new Map<string, CustomerTransaction[]>();
    for (let i = 0; i < transactions.length; i++) {
      const t = transactions[i];
      const existing = map.get(t.productId);
      if (existing) {
        existing.push(t);
      } else {
        map.set(t.productId, [t]);
      }
    }
    return map;
  }, [transactions]);

  // Partition products into Non-Reserved vs. Reserved Consignment sets
  const {
    nonReservedProducts,
    reservedProducts,
    filteredReservedProducts,
    reserveHolderNames,
    nonReservedStats,
    reservedStats,
  } = useMemo(() => {
    const nonRes: Product[] = [];
    const res: Product[] = [];
    const holdersSet = new Set<string>();

    const taxonomyFiltered = products.filter((p) =>
      matchesProductSearchAndTaxonomy(
        p,
        {
          brand: selectedBrandFilter || null,
          strain: selectedStrainFilter || null,
          productType: selectedProductTypeFilter || null,
          creationOption: selectedCreationOptionFilter || null,
        },
        logsByProductId.get(p.id) || []
      )
    );
    const sortedList = sortProductsByTaxonomyCriteria(taxonomyFiltered, sortBy, logs);

    sortedList.forEach((p) => {
      if (isProductReserved(p)) {
        res.push(p);
        const holder = getProductReserveHolder(p);
        if (holder) holdersSet.add(holder);
      } else {
        nonRes.push(p);
        for (const sh of getProductStrainReserveHolders(p)) {
          holdersSet.add(sh);
        }
      }
    });

    const filteredNonRes =
      selectedReserveHolder === 'ALL'
        ? nonRes
        : nonRes.filter((p) =>
            getProductStrainReserveHolders(p).some(
              (h) => h.toLowerCase() === selectedReserveHolder.toLowerCase()
            )
          );

    const filteredRes =
      selectedReserveHolder === 'ALL'
        ? res
        : res.filter(
            (p) =>
              (getProductReserveHolder(p) || '').toLowerCase() ===
              selectedReserveHolder.toLowerCase()
          );

    const calcSectionStats = (list: Product[]) => {
      let totalCost = 0;
      let totalRetail = 0;
      let totalProfit = 0;
      list.forEach((item) => {
        const m = computeProductPricingMath(item);
        totalCost += m.currentStockCostBasis;
        totalRetail += m.currentStockRetail;
        totalProfit += m.currentStockProfit;
      });
      return {
        count: list.length,
        totalCost: parseFloat(totalCost.toFixed(2)),
        totalRetail: parseFloat(totalRetail.toFixed(2)),
        totalProfit: parseFloat(totalProfit.toFixed(2)),
      };
    };

    return {
      nonReservedProducts: filteredNonRes,
      reservedProducts: res,
      filteredReservedProducts: filteredRes,
      reserveHolderNames: Array.from(holdersSet),
      nonReservedStats: calcSectionStats(filteredNonRes),
      reservedStats: calcSectionStats(filteredRes),
    };
  }, [
    products,
    selectedReserveHolder,
    selectedBrandFilter,
    selectedStrainFilter,
    selectedProductTypeFilter,
    selectedCreationOptionFilter,
    sortBy,
    logs,
    logsByProductId,
  ]);

  const activeFilterKey = `${categoryFilter}-${tagFilter || ''}-${searchQuery}-${selectedReserveHolder}-${selectedBrandFilter}-${selectedStrainFilter}-${selectedProductTypeFilter}-${selectedCreationOptionFilter}-${sortBy}-${catalogViewMode}`;

  const filteredArchivedProducts = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return archivedProducts.filter((p) => {
      if (
        categoryFilter !== 'ALL' &&
        categoryFilter !== 'LOW_STOCK' &&
        categoryFilter !== 'ARCHIVED' &&
        categoryFilter !== 'OPEN' &&
        categoryFilter !== 'RESERVED' &&
        p.category.toLowerCase() !== categoryFilter.toLowerCase()
      ) {
        return false;
      }
      return matchesProductSearchAndTaxonomy(
        p,
        {
          query: q,
          brand: selectedBrandFilter || null,
          strain: selectedStrainFilter || null,
          productType: selectedProductTypeFilter || null,
          creationOption: selectedCreationOptionFilter || null,
        },
        logsByProductId.get(p.id) || []
      );
    });
  }, [
    archivedProducts,
    searchQuery,
    categoryFilter,
    selectedBrandFilter,
    selectedStrainFilter,
    selectedProductTypeFilter,
    selectedCreationOptionFilter,
    logsByProductId,
  ]);

  const groupedArchiveBatches = useMemo(() => {
    const groupsMap = new Map<
      string,
      {
        groupId: string;
        label: string;
        importedDate: string;
        items: Product[];
        totalBatchPaid: number;
        salesCount: number;
        totalSalesRevenue: number;
        totalCommissions: number;
        logsCount: number;
      }
    >();

    // Pre-seed known batch groups from archivedBatches metadata so order is preserved
    archivedBatches.forEach((b) => {
      if (!groupsMap.has(b.id)) {
        groupsMap.set(b.id, {
          groupId: b.id,
          label: b.label || 'Archived Batch',
          importedDate: (b.importedAt || '').slice(0, 10),
          items: [],
          totalBatchPaid: 0,
          salesCount: 0,
          totalSalesRevenue: 0,
          totalCommissions: 0,
          logsCount: 0,
        });
      }
    });

    filteredArchivedProducts.forEach((prod) => {
      const inCurrentCostBasis = isIncludedInCurrentBatchCostBasis(prod);
      const key =
        prod.archiveBatchId ||
        prod.archiveBatchLabel ||
        (inCurrentCostBasis ? 'current_batch_archive' : 'prior_archived_stock');
      const resolvedDate = (
        prod.archiveBatchImportedAt ||
        prod.archivedAt ||
        prod.updatedAt ||
        ''
      ).slice(0, 10);
      const resolvedLabel =
        prod.archiveBatchLabel ||
        (inCurrentCostBasis
          ? `Current Batch Archive (In Cost Basis)${resolvedDate ? ` · ${resolvedDate}` : ''}`
          : resolvedDate
          ? `Previous Batch Archive · ${resolvedDate}`
          : 'Previous Batch Archive');

      let group = groupsMap.get(key);
      if (!group) {
        group = {
          groupId: key,
          label: resolvedLabel,
          importedDate: resolvedDate,
          items: [],
          totalBatchPaid: 0,
          salesCount: 0,
          totalSalesRevenue: 0,
          totalCommissions: 0,
          logsCount: 0,
        };
        groupsMap.set(key, group);
      }
      group.items.push(prod);
      const math = computeProductPricingMath(prod);
      group.totalBatchPaid += math.totalPurchasePaid;

      const prodTxs = txsByProductId.get(prod.id) || [];
      group.salesCount += prodTxs.length;
      prodTxs.forEach((t) => {
        group.totalSalesRevenue += Number(t.totalPrice) || 0;
        group.totalCommissions +=
          Number(t.personalCommissionAmount ?? t.commissionAmount) || 0;
      });

      const prodLogs = logsByProductId.get(prod.id) || [];
      group.logsCount += prodLogs.length;
    });

    return Array.from(groupsMap.values()).filter((g) => g.items.length > 0);
  }, [filteredArchivedProducts, archivedBatches, txsByProductId, logsByProductId]);

  const INITIAL_CATALOG_CARD_WINDOW = 10000;
  const CATALOG_CARD_WINDOW_STEP = 10000;
  const [visibleCatalogWindowCount, setVisibleCatalogWindowCount] = useState<number>(
    INITIAL_CATALOG_CARD_WINDOW
  );
  const catalogSentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setVisibleCatalogWindowCount(INITIAL_CATALOG_CARD_WINDOW);
  }, [activeFilterKey]);

  useEffect(() => {
    const maxLen = Math.max(nonReservedProducts.length, filteredReservedProducts.length);
    if (visibleCatalogWindowCount >= maxLen) return;
    const node = catalogSentinelRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const scrollRoot =
      node.closest('.qvault-native-fluid-viewport.theme-android-m3') ||
      node.closest('.is-android-apk .qvault-native-fluid-viewport') ||
      null;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisibleCatalogWindowCount((prev) =>
            Math.min(maxLen, prev + CATALOG_CARD_WINDOW_STEP)
          );
        }
      },
      { root: scrollRoot, rootMargin: '640px 0px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [
    visibleCatalogWindowCount,
    nonReservedProducts.length,
    filteredReservedProducts.length,
  ]);

  const windowedNonReservedProducts = useMemo(
    () => nonReservedProducts.slice(0, visibleCatalogWindowCount),
    [nonReservedProducts, visibleCatalogWindowCount]
  );

  const windowedReservedProducts = useMemo(
    () => filteredReservedProducts.slice(0, visibleCatalogWindowCount),
    [filteredReservedProducts, visibleCatalogWindowCount]
  );

  const getRestoreConfig = (product: Product) => {
    const existing = restoreSettingsById[product.id];
    const defaultBatch = String(
      product.batchInitialStock && product.batchInitialStock > 0
        ? product.batchInitialStock
        : 1
    );
    return (
      existing || {
        mode: 'remaining_stock' as const,
        customStock: defaultBatch,
        lowStockWarningEnabled: product.lowStockWarningEnabled !== false,
      }
    );
  };

  const updateRestoreConfig = (
    product: Product,
    partial: Partial<{
      mode: ArchiveRestoreMode;
      customStock: string;
      lowStockWarningEnabled: boolean;
    }>
  ) => {
    const current = getRestoreConfig(product);
    setRestoreSettingsById((prev) => ({
      ...prev,
      [product.id]: { ...current, ...partial },
    }));
  };

  const renderProductRow = (product: Product, sectionVariant: 'non-reserved' | 'reserved') => {
    const isReservedItem = sectionVariant === 'reserved';
    const reserveHolder = isReservedItem ? getProductReserveHolder(product) : null;
    const isMixedBatch = !isReservedItem && isProductMixedPersonalReserve(product);
    const isPersonalStash =
      !isReservedItem && !isMixedBatch && isProductPersonal(product);
    const isInlineEditing = inlineEditId === product.id;
    const showDeleteButton = isCatalogEditMode || isInlineEditing;
    const isLow = isProductLowStock(product);
    const isSoldOut = (Number(product.stock) || 0) <= 0;
    const lowStockEnabled = product.lowStockWarningEnabled !== false;
    const math = computeProductPricingMath(product);
    const unitLabel = product.unit || 'g';
    const prodLogs = logsByProductId.get(product.id) || [];
    const prodTxs = txsByProductId.get(product.id) || [];
    const avgRating =
      prodLogs.length > 0
        ? (
            prodLogs.reduce((acc, l) => acc + l.rating, 0) / prodLogs.length
          ).toFixed(1)
        : null;

    const previewMath = isInlineEditing
      ? computeProductPricingMath({
          stock: parseFloat(editStock) || 0,
          batchInitialStock:
            parseFloat(editBatchQty) || parseFloat(editStock) || 1,
          totalPurchaseCost:
            editTotalPaid !== '' ? parseFloat(editTotalPaid) : undefined,
          sellingPrice:
            editSellPerUnit !== '' ? parseFloat(editSellPerUnit) : undefined,
        })
      : math;

    return (
      <div
        key={product.id}
        data-testid={
          isReservedItem ? 'catalog-reserved-card' : 'catalog-non-reserved-card'
        }
        data-glass-tilt={isInlineEditing ? undefined : 'true'}
        data-silhouette-target="true"
        className={`relative overflow-hidden rounded-[5px] p-4 sm:p-5 transition border ${
          isInlineEditing
            ? 'glass-pane-3d volumetric-glass-card-emerald border-[#a9f2d5]/45'
            : isReservedItem
            ? 'glass-pane-3d volumetric-glass-card-amber border-amber-400/35 hover:border-amber-300/65'
            : 'glass-pane-3d volumetric-glass-card-emerald border-[#a9f2d5]/30 hover:border-[#a9f2d5]/60'
        }`}
      >
        {isInlineEditing ? (
          /* Inline Quick-Edit Form — Frameless Controls Inside Single Frosted Card */
          <div data-active-form="true" className="space-y-4 animate-fadeIn">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-[#a9f2d5]/15">
              <span className="text-xs font-bold text-[#a9f2d5]">
                Quick Edit · {product.name}
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {onArchiveProduct && (
                  <button
                    type="button"
                    title={`Archive ${product.name}`}
                    aria-label={`Archive ${product.name}`}
                    onClick={() => {
                      setInlineEditId(null);
                      onArchiveProduct(product);
                    }}
                    className="qvault-micro-icon-btn p-1.5 rounded-[3px] text-amber-300 hover:text-amber-200 inline-flex items-center justify-center cursor-pointer"
                  >
                    <EmeraldGlassArchiveBoxSvg className="w-3.5 h-3.5 text-amber-300" />
                  </button>
                )}
                <button
                  type="button"
                  title="Open Full Modal Editor"
                  aria-label="Open Full Modal Editor"
                  onClick={() => onEditProductModal(product)}
                  className="qvault-micro-icon-btn p-1.5 rounded-[3px] text-[#d8f8ea] hover:text-white inline-flex items-center justify-center cursor-pointer"
                >
                  <EmeraldGlassEditPencilSvg className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title={`Delete ${product.name}`}
                  aria-label={`Delete ${product.name}`}
                  onClick={() => onDeleteProduct(product)}
                  className="qvault-micro-icon-danger-btn p-1.5 rounded-[3px] text-[#ffb4ab] inline-flex items-center justify-center cursor-pointer"
                >
                  <EmeraldGlassDeleteTrashSvg className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3 items-end">
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#d8f8ea] mb-1">
                  Product Name
                </label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full bg-[#020604] border border-[#a9f2d5]/30 rounded-[3px] px-2.5 py-2 text-xs text-[#e6fff5] focus:outline-none focus:border-[#a9f2d5]"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-[#a9f2d5] mb-1">
                  Brand
                </label>
                <input
                  type="text"
                  value={editBrand}
                  onChange={(e) => setEditBrand(e.target.value)}
                  placeholder="e.g. Emerald Reserve"
                  className="w-full bg-[#020604] border border-[#a9f2d5]/35 rounded-[3px] px-2.5 py-2 text-xs text-[#e6fff5] focus:outline-none focus:border-[#a9f2d5]"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-[#d8f8ea] mb-1">
                  Category
                </label>
                <select
                  value={editCategory}
                  onChange={(e) => setEditCategory(e.target.value)}
                  className="emerald-glass-select w-full bg-[#020604] border border-[#a9f2d5]/30 rounded-[3px] px-2.5 py-2 text-xs text-[#e6fff5] focus:outline-none focus:border-[#a9f2d5]"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-[#d8f8ea] mb-1">
                  Stock / Batch ({editUnit})
                </label>
                {product.cartStrains && product.cartStrains.length > 0 ? (
                  <div
                    title="Auto-calculated from strain quantities"
                    className="w-full border-b border-[#a9f2d5]/25 px-1 py-2 text-xs font-mono tabular-nums text-[#E6FFF5] flex items-center justify-between"
                  >
                    <span>
                      {Number(product.stock).toFixed(2).replace(/\.00$/, '')} {editUnit}
                    </span>
                    <span className="text-[10px] text-[#A9F2D5]">
                      {product.cartStrains.length} strains
                    </span>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={editStock}
                      onChange={(e) => setEditStock(e.target.value)}
                      title="Current Stock"
                      className="w-full bg-[#020604] border border-[#a9f2d5]/30 rounded-[3px] px-2.5 py-2 text-xs font-mono tabular-nums text-[#e6fff5] focus:outline-none focus:border-[#a9f2d5]"
                    />
                    <input
                      type="number"
                      step="any"
                      min="0.01"
                      value={editBatchQty}
                      onChange={(e) => setEditBatchQty(e.target.value)}
                      title="Batch Qty Purchased"
                      className="w-full bg-[#020604] border border-[#a9f2d5]/30 rounded-[3px] px-2.5 py-2 text-xs font-mono tabular-nums text-[#d8f8ea] focus:outline-none focus:border-[#a9f2d5]"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-amber-300 mb-1">
                  Total Paid ($)
                </label>
                <div className="relative flex items-center">
                  <span className="pointer-events-none select-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] font-mono font-bold text-amber-300 leading-none">
                    $
                  </span>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={editTotalPaid}
                    onChange={(e) => setEditTotalPaid(e.target.value)}
                    placeholder="0.00"
                    className="w-full bg-[#020604] border border-amber-400/45 rounded-[3px] pl-5 pr-2.5 py-2 text-xs font-mono tabular-nums text-[#e6fff5] focus:outline-none focus:border-amber-300"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-[#a9f2d5] mb-1">
                  Sell / 1{editUnit} ($)
                </label>
                <div className="relative flex items-center">
                  <span className="pointer-events-none select-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] font-mono font-bold text-[#a9f2d5] leading-none">
                    $
                  </span>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={editSellPerUnit}
                    onChange={(e) => setEditSellPerUnit(e.target.value)}
                    placeholder="0.00"
                    className="w-full bg-[#020604] border border-[#a9f2d5]/45 rounded-[3px] pl-5 pr-2.5 py-2 text-xs font-mono tabular-nums text-[#e6fff5] focus:outline-none focus:border-[#a9f2d5]"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-[#d8f8ea] mb-1">
                Notes
              </label>
              <AutoFitNoteTextarea
                value={editNotes}
                onChange={setEditNotes}
                minRows={2}
                maxRows={5}
                placeholder="Batch notes, reserve breakdown, terpene profile..."
              />
            </div>

            {/* Live Automatic Math Preview */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10 text-xs font-mono tabular-nums">
              <div className="flex flex-wrap items-center gap-4 text-[#d8f8ea]">
                <span>
                  Unit Cost:{' '}
                  <strong className="text-white">
                    ${previewMath.unitCost1g.toFixed(2)}/1{editUnit}
                  </strong>{' '}
                  (0.5{editUnit}: ${previewMath.unitCostHalfGram.toFixed(2)})
                </span>
                <span>
                  Retail:{' '}
                  <strong className="text-[#a9f2d5]">
                    ${previewMath.sellPrice1g.toFixed(2)}/1{editUnit}
                  </strong>{' '}
                  (0.5{editUnit}: ${previewMath.sellPriceHalfGram.toFixed(2)})
                </span>
                <span
                  className={
                    previewMath.marginPer1g >= 0
                      ? 'text-emerald-400 font-bold'
                      : 'text-rose-400 font-bold'
                  }
                >
                  Margin:{' '}
                  {previewMath.marginPer1g >= 0
                    ? `+$${previewMath.marginPer1g.toFixed(2)}/1${editUnit}`
                    : `-$${Math.abs(previewMath.marginPer1g).toFixed(2)}/1${editUnit}`}{' '}
                  (0.5{editUnit}:{' '}
                  {previewMath.marginPerHalfGram >= 0
                    ? `+$${previewMath.marginPerHalfGram.toFixed(2)}`
                    : `-$${Math.abs(previewMath.marginPerHalfGram).toFixed(2)}`}
                  )
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  title="Cancel Inline Edit"
                  aria-label="Cancel Inline Edit"
                  onClick={cancelInlineEdit}
                  className="qvault-card-action-btn bg-white/[0.06] hover:bg-white/15 border-white/15 text-[#d8f8ea] hover:text-white cursor-pointer transition"
                >
                  <EmeraldGlassClearCloseSvg className="w-4 h-4 shrink-0" />
                </button>
                <button
                  type="button"
                  data-action-tone="mint-solid"
                  title="Save Changes"
                  aria-label="Save Changes"
                  onClick={() => commitInlineEdit(product)}
                  className="qvault-card-action-btn bg-[#a9f2d5] border-[#e6fff5]/60 text-[#032419] hover:brightness-105 cursor-pointer transition"
                >
                  <EmeraldGlassSaveInPlaceSvg className="w-4 h-4 shrink-0" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Concise Product Row / Card with Stark Consignment Attribution */
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 glass-depth-layer">
            <div className="space-y-1 flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#d8f8ea]">
                <span
                  className={`font-semibold text-[11px] ${
                    isReservedItem || isMixedBatch
                      ? 'text-amber-300'
                      : 'text-[#a9f2d5]'
                  }`}
                >
                  {isReservedItem
                    ? `Reserved · ${reserveHolder || 'Client'}`
                    : isMixedBatch
                    ? 'Mixed'
                    : isPersonalStash
                    ? 'Personal'
                    : 'Open'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-white">
                  {getCategoryIcon(product.category)} {product.category}
                </span>
                {product.strainOrigin && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span data-zero-ellipsis="true" className="break-words">
                      {product.strainOrigin}
                    </span>
                  </>
                )}
                {avgRating && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-300 font-bold flex items-center gap-0.5 font-mono tabular-nums">
                      <Star size={11} className="fill-amber-300 text-amber-300" />
                      <MatrixNumber
                        value={`${avgRating} (${prodLogs.length})`}
                        filterKey={activeFilterKey}
                        durationMs={700}
                      />
                    </span>
                  </>
                )}
                {prodTxs.length > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-emerald-300 font-mono tabular-nums">
                      <MatrixNumber
                        value={`${prodTxs.length}`}
                        filterKey={activeFilterKey}
                        durationMs={700}
                      />{' '}
                      {prodTxs.length === 1 ? 'sale' : 'sales'}
                    </span>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {isBulkSelectMode && (
                  <label
                    className="inline-flex items-center gap-1.5 cursor-pointer select-none"
                    title={`Select ${product.name} for bulk taxonomy reassignment`}
                  >
                    <input
                      type="checkbox"
                      data-testid={`catalog-bulk-checkbox-${product.id}`}
                      checked={Boolean(selectedBulkProductIds[product.id])}
                      onChange={() => toggleBulkProductSelection(product.id)}
                      className="w-4 h-4 accent-[#10b981] rounded cursor-pointer"
                    />
                  </label>
                )}
                <h3
                  onClick={() =>
                    isBulkSelectMode
                      ? toggleBulkProductSelection(product.id)
                      : onSelectProduct(product.id)
                  }
                  className={`text-base sm:text-lg font-bold text-white cursor-pointer transition truncate ${
                    isReservedItem
                      ? 'hover:text-amber-300'
                      : 'hover:text-[#a9f2d5]'
                  }`}
                >
                  {product.name}
                </h3>
                {isSoldOut ? (
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-md bg-rose-950/80 text-rose-200">
                    Sold Out
                  </span>
                ) : isLow ? (
                  <span className="text-[11px] font-bold text-[#ffb4ab]">
                    Low Stock
                  </span>
                ) : null}
              </div>

              {/* Automatic Pricing & Margin Summary Line */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono tabular-nums text-[#d8f8ea]/85 pt-0.5">
                <span>
                  Total Paid:{' '}
                  <strong className="text-white">
                    <MatrixNumber
                      value={`$${math.totalPurchasePaid.toFixed(2)}`}
                      filterKey={activeFilterKey}
                      durationMs={700}
                    />
                  </strong>{' '}
                  (
                  <MatrixNumber
                    value={formatQuantityWithUnit(math.batchQuantity, unitLabel)}
                    filterKey={activeFilterKey}
                    durationMs={700}
                  />
                  {isCartridgeUnitOrCategory(product.category, product.unit)
                    ? ` @ ${formatCartFillGramsLabel(getEffectiveCartFillGrams(product))}/cart`
                    : ''}
                  )
                </span>
                <span>
                  Unit Cost:{' '}
                  <strong className="text-[#e6fff5]">
                    <MatrixNumber
                      value={`$${math.unitCost1g.toFixed(2)} / ${formatQuantityWithUnit(1, unitLabel, { singularize: true })}`}
                      filterKey={activeFilterKey}
                      durationMs={700}
                    />
                  </strong>{' '}
                  ·{' '}
                  <MatrixNumber
                    value={`$${math.unitCostHalfGram.toFixed(2)} / ${formatQuantityWithUnit(0.5, unitLabel)}`}
                    filterKey={activeFilterKey}
                    durationMs={700}
                  />
                </span>
                <span>
                  Sell:{' '}
                  <strong
                    className={
                      isReservedItem ? 'text-amber-300' : 'text-[#a9f2d5]'
                    }
                  >
                    ${math.sellPrice1g.toFixed(2)} /{' '}
                    {formatQuantityWithUnit(1, unitLabel, { singularize: true })}
                  </strong>{' '}
                  · ${math.sellPriceHalfGram.toFixed(2)} /{' '}
                  {formatQuantityWithUnit(0.5, unitLabel)}
                </span>
                {math.sellPrice1g > 0 && math.unitCost1g > 0 && (
                  <span
                    className={`font-bold ${
                      math.marginPer1g >= 0
                        ? 'text-emerald-400'
                        : 'text-rose-400'
                    }`}
                  >
                    Margin:{' '}
                    <MatrixNumber
                      value={`${
                        math.marginPer1g >= 0
                          ? `+$${math.marginPer1g.toFixed(2)} / ${formatQuantityWithUnit(1, unitLabel, { singularize: true })}`
                          : `-$${Math.abs(math.marginPer1g).toFixed(2)} / ${formatQuantityWithUnit(1, unitLabel, { singularize: true })}`
                      } (${formatQuantityWithUnit(0.5, unitLabel)}: ${
                        math.marginPerHalfGram >= 0
                          ? `+$${math.marginPerHalfGram.toFixed(2)}`
                          : `-$${Math.abs(math.marginPerHalfGram).toFixed(2)}`
                      })`}
                      filterKey={activeFilterKey}
                      durationMs={700}
                    />
                  </span>
                )}
              </div>

              {/* Unboxed Hierarchical Taxonomy Line (Brand -> Product Type -> Creation Options) */}
              {(product.brand ||
                product.productSubType ||
                product.cartType ||
                (product.creationOptions && product.creationOptions.length > 0)) && (
                <div
                  data-testid="catalog-row-taxonomy-metadata"
                  className="pt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#a9f2d5]/90 leading-snug"
                >
                  {product.brand && (
                    <span className="font-extrabold uppercase tracking-wider text-[#a9f2d5]">
                      {product.brand}
                    </span>
                  )}
                  {(product.productSubType || product.cartType) && (
                    <span className="font-semibold text-white/90">
                      {product.brand ? '· ' : ''}
                      {product.productSubType || product.cartType}
                    </span>
                  )}
                  {product.creationOptions && product.creationOptions.length > 0 && (
                    <span className="text-[10px] text-[#a9f2d5]/75 font-semibold">
                      · {product.creationOptions.map((opt) => `#${opt}`).join(' ')}
                    </span>
                  )}
                </div>
              )}

              {/* Toggleable Strain Summary in Place of Duplicate Inline Dump — Zero Extra Inner Borders */}
              {product.cartStrains && product.cartStrains.length > 0 ? (
                <div
                  data-testid="catalog-row-strain-summary-slot"
                  className="pt-1 max-w-3xl text-[11px] sm:text-xs font-mono text-[#E6FFF5]/90 leading-snug flex flex-wrap items-center gap-2"
                >
                  {(() => {
                    const isRowExpanded = Boolean(
                      expandedCatalogRowStrainIds[product.id]
                    );
                    return (
                      <>
                        <button
                          type="button"
                          data-testid={`catalog-row-strain-toggle-${product.id}`}
                          aria-expanded={isRowExpanded}
                          onClick={() =>
                            setExpandedCatalogRowStrainIds((prev) => ({
                              ...prev,
                              [product.id]: !prev[product.id],
                            }))
                          }
                          className="qvault-frameless-inline-action text-[10px] font-bold uppercase tracking-wider text-[#a9f2d5] hover:text-white inline-flex items-center gap-1 cursor-pointer bg-transparent border-0 p-0"
                        >
                          <span>
                            Strains ({product.cartStrains.length})
                          </span>
                          <EmeraldGlassChevron
                            direction={isRowExpanded ? 'up' : 'down'}
                            className="w-3 h-3"
                          />
                        </button>
                        {isRowExpanded && (
                          <span
                            data-collapsible-body="true"
                            data-collapsed="false"
                            data-testid={`catalog-row-strain-list-${product.id}`}
                            className="text-[#E6FFF5]/90"
                          >
                            {product.cartStrains
                              .map((s) =>
                                formatCompactStrainSlotLabel(
                                  s,
                                  unitLabel,
                                  isMixedBatch && !isProductPersonal(product)
                                )
                              )
                              .filter(Boolean)
                              .join(' · ')}
                          </span>
                        )}
                      </>
                    );
                  })()}
                </div>
              ) : product.notes ? (
                <AutoFitNoteText
                  text={product.notes}
                  variant="catalog-row"
                  maxHeightPx={68}
                  className="text-[#cbd5e1]/90 pt-1 max-w-3xl"
                />
              ) : null}
            </div>

            {/* Right Stock Count & Action Controls */}
            <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2 pt-2 lg:pt-0 shrink-0">
              <button
                type="button"
                onClick={() => onQuickAdjustStock(product)}
                title="Click to adjust stock"
                className="qvault-card-action-pill bg-white/[0.05] hover:bg-white/[0.11] border-white/15 font-mono tabular-nums text-left cursor-pointer transition"
              >
                <span
                  className={`text-base font-black leading-none ${
                    isLow
                      ? 'text-[#ffb4ab]'
                      : isReservedItem
                      ? 'text-amber-300'
                      : 'text-[#a9f2d5]'
                  }`}
                >
                  {Number(product.stock).toFixed(1)}
                </span>
                <span className="text-xs font-bold text-[#d8f8ea] leading-none">
                  {unitLabel}
                </span>
              </button>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  data-action-tone="mint-solid"
                  title="Log Dose"
                  aria-label="Log Dose"
                  onClick={() => onLogDose(product.id)}
                  className="qvault-card-action-btn bg-[#a9f2d5]/90 border-[#e6fff5]/55 text-[#032419] hover:brightness-105 cursor-pointer transition"
                >
                  <EmeraldGlassDoseDropperSvg className="w-4 h-4 shrink-0" />
                </button>

                <button
                  type="button"
                  data-action-tone="amber-solid"
                  title="Log Sale"
                  aria-label="Log Sale"
                  onClick={() => onLogTransaction(product.id)}
                  className="qvault-card-action-btn bg-amber-400/90 border-amber-200/60 text-amber-950 hover:brightness-105 cursor-pointer transition"
                >
                  <EmeraldGlassSaleLedgerSvg className="w-4 h-4 shrink-0" />
                </button>

                {isSoldOut && onArchiveProduct && (
                  <button
                    type="button"
                    data-action-tone="amber-tinted"
                    title={`Archive sold-out product ${product.name}`}
                    aria-label={`Archive sold-out product ${product.name}`}
                    onClick={() => onArchiveProduct(product)}
                    data-testid={`archive-sold-out-btn-${product.id}`}
                    className="qvault-card-action-btn bg-amber-400/20 hover:bg-amber-400/35 text-amber-200 border-amber-400/45 cursor-pointer transition"
                  >
                    <EmeraldGlassArchiveBoxSvg className="w-4 h-4 shrink-0 text-amber-300" />
                  </button>
                )}

                <button
                  type="button"
                  title="Edit Product"
                  aria-label="Edit Product"
                  onClick={() => startInlineEdit(product)}
                  className="qvault-card-action-btn bg-white/[0.06] backdrop-blur-xl hover:bg-white/15 text-[#e6fff5] border-white/15 cursor-pointer transition"
                >
                  <EmeraldGlassEditPencilSvg className="w-4 h-4 shrink-0" />
                </button>

                {showDeleteButton && (
                  <button
                    type="button"
                    data-action-tone="crimson-danger"
                    title={`Delete ${product.name}`}
                    onClick={() => onDeleteProduct(product)}
                    aria-label={`Delete ${product.name}`}
                    className="qvault-card-action-btn bg-[#410002]/60 hover:bg-[#410002] text-[#ffb4ab] border-[#93000a] cursor-pointer transition animate-fadeIn"
                  >
                    <EmeraldGlassDeleteTrashSvg className="w-4 h-4 shrink-0" />
                  </button>
                )}

                <button
                  type="button"
                  title={`Details for ${product.name}`}
                  onClick={() => onSelectProduct(product.id)}
                  aria-label={`Details for ${product.name}`}
                  className="qvault-card-action-btn bg-white/[0.05] hover:bg-white/15 text-[#a9f2d5] border-[#a9f2d5]/25 cursor-pointer transition"
                >
                  <EmeraldGlassChevron direction="right" className="w-4 h-4 shrink-0" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Header, Active vs. Sold-Out Archive Toggle & Master Edit Toggle */}
      <VoronoiPageHeaderBanner
        testId="voronoi-header-catalog"
        seedOffset={53}
        className="qvault-page-header-horizon pb-2.5"
      >
      <div className="flex flex-wrap items-center justify-between gap-2.5 w-full">
        <div className="flex items-baseline gap-2">
          <h1 className="text-xl sm:text-2xl font-medium qvault-page-header-frosted-3d tracking-[0em]">
            {catalogViewMode === 'archive' ? 'Archive' : 'Catalog'}
          </h1>
          <span className="text-xs font-mono font-semibold text-[#a9f2d5]/80 tabular-nums">
            {catalogViewMode === 'archive' ? (
              <>
                (
                <MatrixNumber
                  value={`${filteredArchivedProducts.length}`}
                  filterKey={activeFilterKey}
                  durationMs={700}
                />
                )
              </>
            ) : (
              <>
                (
                <MatrixNumber
                  value={`${products.length}`}
                  filterKey={activeFilterKey}
                  durationMs={700}
                />
                {products.length !== allProductsCount && (
                  <>
                    {' / '}
                    <MatrixNumber
                      value={`${allProductsCount}`}
                      filterKey={activeFilterKey}
                      durationMs={700}
                    />
                  </>
                )}
                )
              </>
            )}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {/* Active Stock vs. Archive Batch Section Switcher — Single-Line Mobile & Desktop */}
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              data-testid="catalog-mode-active-btn"
              data-active={catalogViewMode === 'active' ? 'true' : 'false'}
              data-action-tone={catalogViewMode === 'active' ? 'mint-solid' : undefined}
              onClick={() =>
                triggerSectionGlassMorph(() => setCatalogViewMode('active'))
              }
              className={`qvault-card-action-pill text-xs font-bold whitespace-nowrap shrink-0 transition cursor-pointer ${
                catalogViewMode === 'active'
                  ? 'bg-[#a9f2d5] text-[#032419] border border-[#a9f2d5]'
                  : 'qvault-voronoi-header-frosted-btn text-[#d8f8ea] border-[#a9f2d5]/40 hover:text-white'
              }`}
            >
              <span className="sm:hidden">Active ({allProductsCount})</span>
              <span className="hidden sm:inline">Active Stock ({allProductsCount})</span>
            </button>
            <button
              type="button"
              data-testid="catalog-mode-archive-btn"
              data-active={catalogViewMode === 'archive' ? 'true' : 'false'}
              data-action-tone={catalogViewMode === 'archive' ? 'mint-solid' : undefined}
              onClick={() =>
                triggerSectionGlassMorph(() => setCatalogViewMode('archive'))
              }
              className={`qvault-card-action-pill text-xs font-bold transition cursor-pointer ${
                catalogViewMode === 'archive'
                  ? 'bg-[#a9f2d5] text-[#032419] border border-[#a9f2d5]'
                  : 'qvault-voronoi-header-frosted-btn text-[#d8f8ea] border-[#a9f2d5]/40 hover:text-white'
              }`}
            >
              <Archive
                size={14}
                className={`shrink-0 ${
                  catalogViewMode === 'archive' ? 'text-[#032419]' : 'text-[#a9f2d5]'
                }`}
              />
              <span>Archive ({archivedProducts.length})</span>
            </button>
          </div>

          {/* Consolidated Catalog Tools Dropdown (Rendered in Top-Level Viewport Portal Above Item Cards) */}
          <div className="relative">
            <button
              ref={catalogToolsBtnRef}
              type="button"
              data-testid="catalog-header-tools-dropdown-btn"
              data-action-tone={
                isCatalogToolsMenuOpen || isBulkSelectMode || isCatalogEditMode
                  ? 'mint-solid'
                  : undefined
              }
              aria-haspopup="menu"
              aria-expanded={isCatalogToolsMenuOpen}
              onClick={() => {
                setIsCatalogToolsMenuOpen((prev) => {
                  const next = !prev;
                  if (next) {
                    updateCatalogToolsDropdownPos();
                  }
                  return next;
                });
              }}
              className={`qvault-card-action-pill text-xs font-bold transition cursor-pointer ${
                isCatalogToolsMenuOpen || isBulkSelectMode || isCatalogEditMode
                  ? 'bg-[#a9f2d5] text-[#032419] border border-[#a9f2d5]'
                  : 'qvault-voronoi-header-frosted-btn text-[#e6fff5] border-[#a9f2d5]/40 hover:text-white'
              }`}
            >
              <SlidersHorizontal size={13} className="shrink-0" />
              <span>
                {isBulkSelectMode
                  ? `Tools · Bulk (${selectedBulkIdList.length})`
                  : isCatalogEditMode
                    ? 'Tools · Editing'
                    : 'Tools'}
              </span>
              <ChevronDown
                size={13}
                className={`shrink-0 transition-transform duration-150 ${
                  isCatalogToolsMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {isCatalogToolsMenuOpen &&
              typeof document !== 'undefined' &&
              createPortal(
                <div
                  ref={catalogToolsMenuRef}
                  role="menu"
                  data-testid="catalog-header-tools-dropdown-menu"
                  data-portal-overlay="true"
                  data-hx-frost-veil="subtle-low-contrast"
                  style={{
                    position: 'fixed',
                    top: `${toolsDropdownPos?.top ?? 88}px`,
                    right: `${toolsDropdownPos?.right ?? 16}px`,
                    zIndex: 9999,
                  }}
                  className="hx-frosted-veil-menu w-56 rounded-[10px] bg-[#04110c]/[0.88] border border-[#b9cfc5]/25 py-1.5 z-[9999] shadow-[0_18px_42px_rgba(0,0,0,0.68)]"
                >
                  {catalogViewMode === 'active' && (
                    <button
                      type="button"
                      role="menuitem"
                      data-testid="catalog-dropdown-edit-mode-btn"
                      onClick={() => {
                        setIsCatalogEditMode((prev) => !prev);
                        if (isCatalogEditMode) setInlineEditId(null);
                        setIsCatalogToolsMenuOpen(false);
                      }}
                      className={`w-full px-3.5 py-2 text-left text-xs font-semibold flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        isCatalogEditMode
                          ? 'bg-[#a9f2d5] text-[#032419] font-bold'
                          : 'text-[#e6fff5] hover:bg-[#dceee8]/10'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2">
                        {isCatalogEditMode ? (
                          <Check size={14} className="shrink-0" />
                        ) : (
                          <EmeraldGlassEditPencilSvg className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>{isCatalogEditMode ? 'Done Editing' : 'Edit Products'}</span>
                      </span>
                      {isCatalogEditMode && (
                        <span className="text-[10px] font-extrabold uppercase tracking-wider">
                          On
                        </span>
                      )}
                    </button>
                  )}

                  {onBulkReassignTaxonomy && catalogViewMode === 'active' && (
                    <button
                      type="button"
                      role="menuitem"
                      data-testid="catalog-bulk-select-mode-btn"
                      onClick={() => {
                        setIsBulkSelectMode((prev) => {
                          const next = !prev;
                          if (!next) {
                            setSelectedBulkProductIds({});
                          }
                          return next;
                        });
                        setIsCatalogToolsMenuOpen(false);
                      }}
                      className={`w-full px-3.5 py-2 text-left text-xs font-semibold flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        isBulkSelectMode
                          ? 'bg-[#a9f2d5] text-[#032419] font-bold'
                          : 'text-[#e6fff5] hover:bg-[#dceee8]/10'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2">
                        <Check size={14} className="shrink-0" />
                        <span>
                          {isBulkSelectMode
                            ? `Bulk Reassign (${selectedBulkIdList.length})`
                            : 'Bulk Reassign'}
                        </span>
                      </span>
                      {isBulkSelectMode && (
                        <span className="text-[10px] font-extrabold uppercase tracking-wider">
                          On
                        </span>
                      )}
                    </button>
                  )}

                  {onBulkReassignTaxonomy && (
                    <button
                      type="button"
                      role="menuitem"
                      data-testid="open-taxonomy-diff-wizard-btn"
                      onClick={() => {
                        setShowTaxonomyDiffWizard(true);
                        setIsCatalogToolsMenuOpen(false);
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs font-semibold text-[#e6fff5] hover:bg-[#dceee8]/10 flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <Sparkles size={14} className="text-[#d4e4de] shrink-0" />
                      <span>Taxonomy Diff</span>
                    </button>
                  )}

                  {onOpenBatchMerger && (
                    <button
                      type="button"
                      role="menuitem"
                      data-testid="inventory-open-batch-merger-btn"
                      onClick={() => {
                        setIsCatalogToolsMenuOpen(false);
                        onOpenBatchMerger();
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs font-semibold text-[#e6fff5] hover:bg-[#dceee8]/10 flex items-center gap-2 cursor-pointer transition-colors border-t border-[#dceee8]/14 mt-1 pt-2"
                    >
                      <Layers size={14} className="text-[#d4e4de] shrink-0" />
                      <span>Merge .JSON Batches</span>
                    </button>
                  )}
                </div>,
                document.body
              )}
          </div>
        </div>
      </div>
      </VoronoiPageHeaderBanner>

      {catalogViewMode === 'active' && isBulkSelectMode && onBulkReassignTaxonomy && (
        <div
          data-testid="catalog-bulk-reassign-bar"
          className={`${surfaceCardClass} p-4 border border-[#a9f2d5]/45 space-y-3 animate-fadeIn`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#a9f2d5]/20">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-[#a9f2d5]">
                Bulk Reassign
              </span>
              <span className="text-xs font-mono tabular-nums text-[#e6fff5]">
                ({selectedBulkIdList.length} selected)
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                data-testid="catalog-bulk-select-all-btn"
                onClick={() => {
                  const nextMap: Record<string, boolean> = {};
                  for (const p of products) {
                    nextMap[p.id] = true;
                  }
                  setSelectedBulkProductIds(nextMap);
                }}
                className="px-2.5 py-1 rounded-[4px] bg-white/10 hover:bg-white/15 text-[11px] font-bold text-[#e6fff5] cursor-pointer"
              >
                Select All ({products.length})
              </button>
              <button
                type="button"
                data-testid="catalog-bulk-clear-selection-btn"
                onClick={() => setSelectedBulkProductIds({})}
                className="px-2.5 py-1 rounded-[4px] bg-black/40 hover:bg-white/10 text-[11px] font-bold text-[#d8f8ea] cursor-pointer"
              >
                Clear
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-start">
            {/* 1. Target Category Selector */}
            <div className="space-y-1">
              <label className="block text-[11px] font-semibold text-[#a9f2d5]">
                Category
              </label>
              <select
                data-testid="catalog-bulk-category-select"
                value={bulkTargetCategory}
                onChange={(e) => setBulkTargetCategory(e.target.value)}
                className="emerald-glass-select w-full bg-[#020604] border border-[#a9f2d5]/35 rounded-[4px] px-2.5 py-1.5 text-xs text-[#e6fff5] focus:outline-none focus:border-[#a9f2d5]"
              >
                <option value="">Keep Existing</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.name}>
                    {cat.icon} {cat.name}
                  </option>
                ))}
              </select>
            </div>

            {/* 2. Mini-Search Brand Selector */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-1">
                <label className="block text-[11px] font-semibold text-[#a9f2d5]">
                  Brand
                </label>
                {bulkTargetBrand && (
                  <button
                    type="button"
                    onClick={() => setBulkTargetBrand('')}
                    className="text-[10px] text-amber-300 hover:underline cursor-pointer"
                  >
                    Target: {bulkTargetBrand} ×
                  </button>
                )}
              </div>
              <div className="relative">
                <Search
                  size={12}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#a9f2d5]/60 pointer-events-none"
                />
                <input
                  type="text"
                  data-testid="catalog-bulk-brand-search-input"
                  value={bulkBrandSearch}
                  onChange={(e) => setBulkBrandSearch(e.target.value)}
                  placeholder="Search or type target brand..."
                  className="w-full bg-[#020604] border border-[#a9f2d5]/35 rounded-[4px] pl-7 pr-2.5 py-1.5 text-xs text-[#e6fff5] focus:outline-none focus:border-[#a9f2d5]"
                />
              </div>
              <div className="flex flex-wrap items-center gap-1 max-h-20 overflow-y-auto pt-0.5">
                {bulkBrandSearch.trim() &&
                  !catalogBrandsList.some(
                    (b) =>
                      b.toLowerCase() === bulkBrandSearch.trim().toLowerCase()
                  ) && (
                    <button
                      type="button"
                      onClick={() => setBulkTargetBrand(bulkBrandSearch.trim())}
                      className="px-2 py-0.5 rounded-[3px] bg-emerald-500/25 border border-[#a9f2d5]/50 text-[10px] font-bold text-[#e6fff5] cursor-pointer"
                    >
                      + Use &ldquo;{bulkBrandSearch.trim()}&rdquo;
                    </button>
                  )}
                {catalogBrandsList
                  .filter(
                    (b) =>
                      bulkTargetBrand.toLowerCase() === b.toLowerCase() ||
                      (bulkBrandSearch.trim().length > 0 &&
                        b
                          .toLowerCase()
                          .includes(bulkBrandSearch.trim().toLowerCase()))
                  )
                  .slice(0, 8)
                  .map((b) => {
                    const active =
                      bulkTargetBrand.toLowerCase() === b.toLowerCase();
                    return (
                      <button
                        key={b}
                        type="button"
                        data-testid={`catalog-bulk-brand-pill-${b
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, '-')}`}
                        onClick={() => setBulkTargetBrand(active ? '' : b)}
                        className={`px-2 py-0.5 rounded-[3px] text-[10px] font-bold cursor-pointer border transition ${
                          active
                            ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                            : 'bg-black/40 text-[#d8f8ea] border-white/15 hover:border-[#a9f2d5]/45'
                        }`}
                      >
                        {b}
                      </button>
                    );
                  })}
              </div>
            </div>

            {/* 3. Mini-Search Strain Selector */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-1">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#a9f2d5]">
                  3. Reassign Strain (Mini Search)
                </label>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      setBulkStrainMode((m) =>
                        m === 'append' ? 'replace' : 'append'
                      )
                    }
                    className="text-[10px] font-mono text-[#a9f2d5] bg-black/40 px-1.5 py-0.5 rounded border border-[#a9f2d5]/30 cursor-pointer"
                    title="Toggle between appending strain or replacing existing strains"
                  >
                    Mode: {bulkStrainMode === 'append' ? 'Append' : 'Replace'}
                  </button>
                  {bulkTargetStrain && (
                    <button
                      type="button"
                      onClick={() => setBulkTargetStrain('')}
                      className="text-[10px] text-amber-300 hover:underline cursor-pointer"
                    >
                      {bulkTargetStrain} ×
                    </button>
                  )}
                </div>
              </div>
              <div className="relative">
                <Search
                  size={12}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#a9f2d5]/60 pointer-events-none"
                />
                <input
                  type="text"
                  data-testid="catalog-bulk-strain-search-input"
                  value={bulkStrainSearch}
                  onChange={(e) => setBulkStrainSearch(e.target.value)}
                  placeholder="Search or type target strain..."
                  className="w-full bg-[#020604] border border-[#a9f2d5]/35 rounded-[4px] pl-7 pr-2.5 py-1.5 text-xs text-[#e6fff5] focus:outline-none focus:border-[#a9f2d5]"
                />
              </div>
              <div className="flex flex-wrap items-center gap-1 max-h-20 overflow-y-auto pt-0.5">
                {bulkStrainSearch.trim() &&
                  !catalogStrainsList.some(
                    (s) =>
                      s.toLowerCase() === bulkStrainSearch.trim().toLowerCase()
                  ) && (
                    <button
                      type="button"
                      onClick={() =>
                        setBulkTargetStrain(bulkStrainSearch.trim())
                      }
                      className="px-2 py-0.5 rounded-[3px] bg-emerald-500/25 border border-[#a9f2d5]/50 text-[10px] font-bold text-[#e6fff5] cursor-pointer"
                    >
                      + Use &ldquo;{bulkStrainSearch.trim()}&rdquo;
                    </button>
                  )}
                {catalogStrainsList
                  .filter(
                    (s) =>
                      !bulkStrainSearch.trim() ||
                      s
                        .toLowerCase()
                        .includes(bulkStrainSearch.trim().toLowerCase())
                  )
                  .slice(0, 8)
                  .map((s) => {
                    const active =
                      bulkTargetStrain.toLowerCase() === s.toLowerCase();
                    return (
                      <button
                        key={s}
                        type="button"
                        data-testid={`catalog-bulk-strain-pill-${s
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, '-')}`}
                        onClick={() => setBulkTargetStrain(active ? '' : s)}
                        className={`px-2 py-0.5 rounded-[3px] text-[10px] font-bold cursor-pointer border transition ${
                          active
                            ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                            : 'bg-black/40 text-[#d8f8ea] border-white/15 hover:border-[#a9f2d5]/45'
                        }`}
                      >
                        {s}
                      </button>
                    );
                  })}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#a9f2d5]/15">
            <span className="text-[11px] text-[#d8f8ea]/80">
              {selectedBulkIdList.length === 0
                ? 'Check one or more product cards below to enable atomic bulk reassignment.'
                : `Ready to update ${selectedBulkIdList.length} ${
                    selectedBulkIdList.length === 1 ? 'product' : 'products'
                  }${bulkTargetCategory ? ` · Category → ${bulkTargetCategory}` : ''}${
                    bulkTargetBrand ? ` · Brand → ${bulkTargetBrand}` : ''
                  }${bulkTargetStrain ? ` · Strain → ${bulkTargetStrain}` : ''}`}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="bulk-bar-open-diff-preview-btn"
                onClick={() => {
                  setDiffWizardMode('bulk_reassign');
                  setShowTaxonomyDiffWizard(true);
                }}
                className="px-3 py-1.5 rounded-[4px] bg-white/10 hover:bg-white/15 border border-[#a9f2d5]/35 text-[#e6fff5] text-xs font-bold cursor-pointer transition"
              >
                Preview Diff
              </button>
              <button
                type="button"
                data-testid="catalog-bulk-apply-btn"
                disabled={
                  selectedBulkIdList.length === 0 ||
                  (!bulkTargetCategory && !bulkTargetBrand && !bulkTargetStrain)
                }
                onClick={() => {
                  onBulkReassignTaxonomy({
                    productIds: selectedBulkIdList,
                    targetCategory: bulkTargetCategory || undefined,
                    targetBrand: bulkTargetBrand || undefined,
                    targetStrain: bulkTargetStrain || undefined,
                    strainMode: bulkStrainMode,
                  });
                  setSelectedBulkProductIds({});
                  setBulkTargetCategory('');
                  setBulkTargetBrand('');
                  setBulkTargetStrain('');
                }}
                className="px-3.5 py-1.5 rounded-[4px] bg-[#a9f2d5] disabled:opacity-40 text-[#032419] text-xs font-extrabold cursor-pointer disabled:cursor-not-allowed transition"
              >
                Apply to Selected ({selectedBulkIdList.length})
              </button>
            </div>
          </div>
        </div>
      )}

      {catalogViewMode === 'archive' ? (
        <div
          data-testid="sold-out-product-archive-section"
          className="space-y-4 animate-fadeIn"
        >
          {/* Dedicated Archive Batch Header & Category Scope Bar */}
          <div className={`${surfaceCardClass} p-4 sm:p-5 border border-[#22d3ee]/35 space-y-3.5`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-[4px] bg-[#22d3ee]/10 flex items-center justify-center text-[#a9f2d5] shrink-0">
                  <Archive size={18} />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-[#e6fff5] tracking-tight uppercase">
                    Archive Batch Vault ({filteredArchivedProducts.length} Items · {groupedArchiveBatches.length}{' '}
                    {groupedArchiveBatches.length === 1 ? 'Batch Group' : 'Batch Groups'})
                  </h2>
                  <p className="text-xs text-[#a9f2d5]/80 mt-0.5">
                    Grouped by batch import label and date with full historical stock counts, nested strains, client sales, payments, commissions, and experience records.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-center">
                <button
                  type="button"
                  onClick={() => {
                    setCatalogViewMode('active');
                    if (categoryFilter === 'ARCHIVED') {
                      onSelectCategoryFilter('ALL');
                    }
                  }}
                  className="px-3.5 py-2 rounded-[4px] bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white cursor-pointer"
                >
                  Switch to Active Stock
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
              <div className="flex items-center gap-1.5 overflow-x-auto hide-scroll">
                <button
                  type="button"
                  data-active={
                    categoryFilter === 'ALL' || categoryFilter === 'ARCHIVED'
                      ? 'true'
                      : 'false'
                  }
                  onClick={() => onSelectCategoryFilter('ALL')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer border transition ${
                    categoryFilter === 'ALL' || categoryFilter === 'ARCHIVED'
                      ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                      : 'bg-[#06140f]/80 text-[#d8f8ea]/85 border-[#a9f2d5]/24 hover:bg-[#0b2219] hover:text-white'
                  }`}
                >
                  All Categories ({archivedProducts.length})
                </button>
                {categories.map((cat) => {
                  const isActive =
                    categoryFilter.toLowerCase() === cat.name.toLowerCase();
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      data-active={isActive ? 'true' : 'false'}
                      onClick={() => onSelectCategoryFilter(cat.name)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap flex items-center gap-1 cursor-pointer border transition ${
                        isActive
                          ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                          : 'bg-[#06140f]/80 text-[#d8f8ea]/85 border-[#a9f2d5]/24 hover:bg-[#0b2219] hover:text-white'
                      }`}
                    >
                      <span>{cat.icon}</span>
                      <span>{cat.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {filteredArchivedProducts.length === 0 ? (
            <div
              data-testid="search-no-results-single-plane"
              data-no-glass-tilt="true"
              className="qvault-single-plane-empty-readout text-center py-10 px-6 space-y-2"
            >
              <EmptyFractalGlassLattice
                variant="empty-state"
                idPrefix="archive-empty-fractal"
              />
              <h3 className="text-base font-bold text-white">
                {archivedProducts.length === 0
                  ? 'No Sold-Out Products in Archive'
                  : 'No archived items match your search'}
              </h3>
              <p className="text-xs text-[#d8f8ea] max-w-md mx-auto">
                {archivedProducts.length === 0
                  ? 'When a product reaches 0 stock, tap the "Archive" button on its card to move it here and keep your active inventory clean.'
                  : `No archived products matched "${searchQuery}".`}
              </p>
              {searchQuery && (
                <button
                  type="button"
                  data-testid="archive-search-no-results-clear-btn"
                  onClick={onResetFilters}
                  className="qvault-frameless-inline-action text-xs font-bold text-[#a9f2d5] hover:underline cursor-pointer bg-transparent border-0 p-0 pt-1"
                >
                  Clear Search
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-5">
              {groupedArchiveBatches.map((batchGroup) => {
                const inStockBatchItemsCount = batchGroup.items.filter(
                  (p) =>
                    (Number(p.stock) || 0) > 0 ||
                    (Array.isArray(p.cartStrains) &&
                      p.cartStrains.some((s) => (Number(s.count) || 0) > 0))
                ).length;

                return (
                <div
                  key={batchGroup.groupId}
                  data-testid={`archive-batch-group-${batchGroup.groupId}`}
                  className={`${surfaceCardClass} p-4 sm:p-5 border border-[#a9f2d5]/28 space-y-3.5`}
                >
                  {/* Batch Import Group Header */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-white/10">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span className="text-[#a9f2d5] text-xs font-mono font-bold uppercase tracking-wider">
                        {batchGroup.label}
                      </span>
                      {batchGroup.importedDate && (
                        <span className="text-xs font-mono text-[#a9f2d5]/85">
                          · Imported / Archived {batchGroup.importedDate}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums text-[#e6fff5]/90">
                      <span>
                        Items: <strong className="text-[#a9f2d5]">{batchGroup.items.length}</strong>
                      </span>
                      <span>·</span>
                      <span>
                        Batch Cost:{' '}
                        <strong className="text-white">
                          ${batchGroup.totalBatchPaid.toFixed(2)}
                        </strong>
                      </span>
                      <span>·</span>
                      <span>
                        Sales:{' '}
                        <strong className="text-emerald-300">
                          {batchGroup.salesCount} (${batchGroup.totalSalesRevenue.toFixed(2)})
                        </strong>
                      </span>
                      {batchGroup.totalCommissions > 0 && (
                        <>
                          <span>·</span>
                          <span>
                            Commissions:{' '}
                            <strong className="text-cyan-300">
                              +${batchGroup.totalCommissions.toFixed(2)}
                            </strong>
                          </span>
                        </>
                      )}
                      <span>·</span>
                      <span>
                        Logs: <strong className="text-[#a9f2d5]">{batchGroup.logsCount}</strong>
                      </span>
                      {onRestoreArchivedBatchGroup && inStockBatchItemsCount > 0 && (
                        <button
                          type="button"
                          data-testid={`restore-archive-batch-remaining-btn-${batchGroup.groupId}`}
                          onClick={() =>
                            onRestoreArchivedBatchGroup(
                              batchGroup.groupId,
                              batchGroup.label
                            )
                          }
                          className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#a9f2d5] hover:brightness-105 text-[#032419] font-sans font-bold text-xs inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition shrink-0"
                          title="Restore all items in this archived batch that still have remaining stock above zero at their exact left-over quantities"
                        >
                          <RotateCcw size={12} className="shrink-0" />
                          <span>
                            Restore Remaining Stock ({inStockBatchItemsCount})
                          </span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="space-y-3">
                    {batchGroup.items.map((archProd) => {
                      const math = computeProductPricingMath(archProd);
                      const cfg = getRestoreConfig(archProd);
                      const originalBatchQty =
                        archProd.batchInitialStock && archProd.batchInitialStock > 0
                          ? archProd.batchInitialStock
                          : 28;
                      const u = archProd.unit || 'g';
                      const prodTxs = transactions.filter(
                        (t) => t.productId === archProd.id
                      );
                      const prodLogs = logs.filter(
                        (l) => l.productId === archProd.id
                      );
                      const prodSalesTotal = prodTxs.reduce(
                        (acc, t) => acc + (Number(t.totalPrice) || 0),
                        0
                      );

                      return (
                        <div
                          key={archProd.id}
                          data-testid={`archived-product-card-${archProd.id}`}
                          className="pt-3.5 first:pt-0 border-t first:border-t-0 border-[#a9f2d5]/18 space-y-3 transition-all"
                        >
                          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                            <div className="space-y-1.5 min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-[#a9f2d5] text-[10px] font-bold uppercase tracking-wider">
                                  Archived Batch ·
                                </span>
                                <span className="text-base font-bold text-[#e6fff5]">
                                  {archProd.name}
                                </span>
                                <span className="text-xs text-[#d8f8ea]">
                                  · {archProd.category}
                                </span>
                                {archProd.brand && (
                                  <span className="text-xs font-bold text-[#a9f2d5]">
                                    · {archProd.brand}
                                  </span>
                                )}
                                {archProd.strainOrigin && (
                                  <span className="text-xs text-[#a9f2d5]/80">
                                    · {archProd.strainOrigin}
                                  </span>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums text-[#e6fff5]/85">
                                <span>
                                  Original Batch:{' '}
                                  <strong className="text-[#a9f2d5]">
                                    {originalBatchQty} {u}
                                  </strong>
                                </span>
                                <span>·</span>
                                <span>
                                  Ending Stock:{' '}
                                  <strong className="text-white">
                                    {Number(archProd.stock).toFixed(1)} {u}
                                  </strong>
                                </span>
                                <span>·</span>
                                <span>
                                  Batch Paid:{' '}
                                  <strong className="text-white">
                                    ${math.totalPurchasePaid.toFixed(2)}
                                  </strong>
                                </span>
                                <span>·</span>
                                <span>
                                  Unit Cost:{' '}
                                  <strong className="text-[#d8f8ea]">
                                    ${math.unitCost1g.toFixed(2)}/1{u}
                                  </strong>
                                </span>
                                <span>·</span>
                                <span>
                                  Retail:{' '}
                                  <strong className="text-[#a9f2d5]">
                                    ${math.sellPrice1g.toFixed(2)}/1{u}
                                  </strong>
                                </span>
                                {prodTxs.length > 0 && (
                                  <>
                                    <span>·</span>
                                    <span className="text-emerald-300">
                                      {prodTxs.length} {prodTxs.length === 1 ? 'Sale' : 'Sales'} ($
                                      {prodSalesTotal.toFixed(2)})
                                    </span>
                                  </>
                                )}
                                {prodLogs.length > 0 && (
                                  <>
                                    <span>·</span>
                                    <span className="text-cyan-300">
                                      {prodLogs.length} {prodLogs.length === 1 ? 'Log' : 'Logs'}
                                    </span>
                                  </>
                                )}
                                {archProd.archivedAt && (
                                  <>
                                    <span>·</span>
                                    <span className="text-[11px] text-[#d8f8ea]/70">
                                      Archived {archProd.archivedAt.slice(0, 10)}
                                    </span>
                                  </>
                                )}
                              </div>

                              {archProd.cartStrains && archProd.cartStrains.length > 0 && (
                                <div className="pt-1 text-[11px] font-mono text-[#e6fff5]/90">
                                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#a9f2d5]/80 mr-1.5">
                                    Strains:
                                  </span>
                                  {archProd.cartStrains
                                    .map((s) =>
                                      s.count !== undefined
                                        ? `${s.name} (${s.count} ${s.unit || u})`
                                        : s.name
                                    )
                                    .join(' · ')}
                                </div>
                              )}

                              {archProd.notes && (
                                <AutoFitNoteText
                                  text={archProd.notes}
                                  variant="compact"
                                  className="text-[#cbd5e1]/85 pt-0.5"
                                />
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 self-end lg:self-start shrink-0">
                              <button
                                type="button"
                                onClick={() => onSelectProduct(archProd.id)}
                                className="qvault-card-action-pill bg-white/[0.06] hover:bg-white/15 text-[#a9f2d5] border-[#a9f2d5]/25 text-xs font-bold cursor-pointer transition"
                                title="Inspect full batch history, sales, and experience logs"
                              >
                                History
                              </button>
                              <button
                                type="button"
                                data-action-tone="crimson-danger"
                                onClick={() => onDeleteProduct(archProd)}
                                className="qvault-card-action-btn bg-black/30 hover:bg-rose-950/60 text-[#d8f8ea] hover:text-rose-300 border-white/10 cursor-pointer transition"
                                title="Permanently delete from archive"
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </div>

                    {/* Toggleable Archive Restoration Settings Bar (Unboxed Hairline Row) */}
                    <div className="pt-2.5 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-amber-200 mr-1">
                          Restore Mode:
                        </span>
                        <button
                          type="button"
                          data-testid={`restore-mode-remaining-${archProd.id}`}
                          onClick={() =>
                            updateRestoreConfig(archProd, {
                              mode: 'remaining_stock',
                            })
                          }
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer border transition ${
                            cfg.mode === 'remaining_stock'
                              ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                              : 'bg-[#06140f]/80 text-[#d8f8ea] border-[#dceee8]/20 hover:text-white'
                          }`}
                        >
                          Remaining Stock (
                          {parseFloat(Number(archProd.stock || 0).toFixed(2))} {u})
                        </button>

                        <button
                          type="button"
                          data-testid={`restore-mode-batch-${archProd.id}`}
                          onClick={() =>
                            updateRestoreConfig(archProd, {
                              mode: 'original_batch',
                            })
                          }
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer border transition ${
                            cfg.mode === 'original_batch'
                              ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                              : 'bg-[#06140f]/80 text-[#d8f8ea] border-[#dceee8]/20 hover:text-white'
                          }`}
                        >
                          Original Batch ({originalBatchQty} {u})
                        </button>

                        <button
                          type="button"
                          data-testid={`restore-mode-custom-${archProd.id}`}
                          onClick={() =>
                            updateRestoreConfig(archProd, { mode: 'custom' })
                          }
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer border transition ${
                            cfg.mode === 'custom'
                              ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                              : 'bg-[#06140f]/80 text-[#d8f8ea] border-[#dceee8]/20 hover:text-white'
                          }`}
                        >
                          Custom Stock Qty
                        </button>

                        {cfg.mode === 'custom' && (
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              step="any"
                              min="0.1"
                              value={cfg.customStock}
                              onChange={(e) =>
                                updateRestoreConfig(archProd, {
                                  customStock: e.target.value,
                                })
                              }
                              data-testid={`restore-custom-qty-input-${archProd.id}`}
                              className="w-20 bg-black/60 border border-[#a9f2d5]/45 rounded-lg px-2.5 py-1 text-xs font-mono font-bold text-[#e6fff5] focus:outline-none focus:border-[#a9f2d5]"
                            />
                            <span className="text-xs font-mono text-[#a9f2d5]">
                              {u}
                            </span>
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() =>
                            updateRestoreConfig(archProd, {
                              lowStockWarningEnabled: !cfg.lowStockWarningEnabled,
                            })
                          }
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 whitespace-nowrap cursor-pointer border transition ${
                            cfg.lowStockWarningEnabled
                              ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                              : 'bg-[#06140f]/80 text-[#d8f8ea]/75 border-[#dceee8]/20'
                          }`}
                          title="Toggle whether low-stock alerts are enabled once restored"
                        >
                          {cfg.lowStockWarningEnabled ? (
                            <>
                              <Bell size={11} />
                              <span>Low-Stock Alert: ON</span>
                            </>
                          ) : (
                            <>
                              <BellOff size={11} />
                              <span>Low-Stock Alert: OFF</span>
                            </>
                          )}
                        </button>
                      </div>

                      {onRestoreArchivedProduct && (
                        <button
                          type="button"
                          data-testid={`restore-archived-btn-${archProd.id}`}
                          onClick={() => {
                            const parsedCustom = parseFloat(cfg.customStock);
                            onRestoreArchivedProduct(archProd.id, {
                              mode: cfg.mode,
                              customStock:
                                !isNaN(parsedCustom) && parsedCustom > 0
                                  ? parsedCustom
                                  : originalBatchQty,
                              lowStockWarningEnabled: cfg.lowStockWarningEnabled,
                            });
                          }}
                          className="min-h-[40px] px-4 py-2 rounded-xl bg-[#a9f2d5] hover:brightness-105 text-[#032419] font-bold text-xs flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition shrink-0"
                        >
                          <RotateCcw size={13} />
                          <span>
                            Restore to Active Stock (
                            {cfg.mode === 'remaining_stock'
                              ? `${parseFloat(Number(archProd.stock || 0).toFixed(2))} ${u}`
                              : cfg.mode === 'custom'
                              ? `${parseFloat(cfg.customStock) || originalBatchQty} ${u}`
                              : `${originalBatchQty} ${u}`}
                            )
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Collapsible Inventory KPI Summary & Category/Tag Management Drawer */}
          <AngularCollapsibleSection
            testId="collapsible-inventory-kpi-drawer"
            title="Summary & Filters"
            badge={categoryFilter === 'ALL' ? `${allProductsCount} Batches` : categoryFilter}
            defaultOpen={isFluent}
            forceOpen={Boolean(
              searchQuery.trim() ||
                categoryFilter !== 'ALL' ||
                tagFilter !== null
            )}
            accentVariant="emerald"
            compactSummary={
              <span>
                Open <strong className="text-[#a9f2d5]">${nonReservedStats.totalRetail.toFixed(0)}</strong> · Res <strong className="text-amber-300">${reservedStats.totalRetail.toFixed(0)}</strong>
                {lowStockCount > 0 && (
                  <>
                    {' · '}Low <strong className="text-[#ffb4ab]">{lowStockCount}</strong>
                  </>
                )}
              </span>
            }
          >
            {/* Compact Inventory KPI Summary Row inside Drawer (Unboxed Hairline Columns inside Bordered Accordion) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono tabular-nums pb-2 border-b border-[#a9f2d5]/15">
              <div className="py-0.5 sm:pr-2">
                <span className="text-[10px] uppercase text-[#d8f8ea]/75 block">
                  Open Stash Retail
                </span>
                <span className="text-sm font-black text-[#a9f2d5]">
                  ${nonReservedStats.totalRetail.toFixed(2)}
                </span>
                <span className="text-[10px] text-[#d8f8ea]/65 block">
                  {nonReservedStats.count} open batches
                </span>
              </div>
              <div className="py-0.5 sm:pl-3.5 sm:border-l border-[#a9f2d5]/18">
                <span className="text-[10px] uppercase text-[#d8f8ea]/75 block">
                  Reserved Escrow Retail
                </span>
                <span className="text-sm font-black text-amber-300">
                  ${reservedStats.totalRetail.toFixed(2)}
                </span>
                <span className="text-[10px] text-[#d8f8ea]/65 block">
                  {reservedStats.count} reserved batches
                </span>
              </div>
              <div className="py-0.5 sm:pl-3.5 sm:border-l border-[#a9f2d5]/18">
                <span className="text-[10px] uppercase text-[#d8f8ea]/75 block">
                  Combined Cost Basis
                </span>
                <span className="text-sm font-black text-white">
                  ${(nonReservedStats.totalCost + reservedStats.totalCost).toFixed(2)}
                </span>
                <span className="text-[10px] text-[#d8f8ea]/65 block">
                  Active inventory paid
                </span>
              </div>
              <div className="py-0.5 sm:pl-3.5 sm:border-l border-[#a9f2d5]/18">
                <span className="text-[10px] uppercase text-[#d8f8ea]/75 block">
                  Low Stock Alerts
                </span>
                <span className="text-sm font-black text-[#ffb4ab]">
                  {lowStockCount} {lowStockCount === 1 ? 'Batch' : 'Batches'}
                </span>
                <span className="text-[10px] text-[#d8f8ea]/65 block">
                  {archivedProducts.length} in Sold-Out Archive
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto w-full pb-1 hide-scroll pt-1">
              <button
                type="button"
                data-active={categoryFilter === 'ALL' ? 'true' : 'false'}
                onClick={() => onSelectCategoryFilter('ALL')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer border transition ${
                  categoryFilter === 'ALL'
                    ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                    : 'bg-[#06140f]/80 text-[#d8f8ea]/85 border-[#a9f2d5]/24 hover:bg-[#0b2219] hover:text-white'
                }`}
              >
                All (
                <MatrixNumber
                  value={`${allProductsCount}`}
                  filterKey={activeFilterKey}
                  durationMs={520}
                />
                )
              </button>

              {categories.map((cat) => {
                const isActive =
                  categoryFilter.toLowerCase() === cat.name.toLowerCase();
                return (
                  <button
                    key={cat.id}
                    type="button"
                    data-active={isActive ? 'true' : 'false'}
                    onClick={() => onSelectCategoryFilter(cat.name)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap flex items-center gap-1.5 shrink-0 cursor-pointer border transition ${
                      isActive
                        ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                        : 'bg-[#06140f]/80 text-[#d8f8ea]/85 border-[#a9f2d5]/24 hover:bg-[#0b2219] hover:text-white'
                    }`}
                  >
                    <span>{cat.icon}</span>
                    <span>{cat.name}</span>
                  </button>
                );
              })}

              <button
                type="button"
                data-active={categoryFilter === 'LOW_STOCK' ? 'true' : 'false'}
                onClick={() => onSelectCategoryFilter('LOW_STOCK')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer border transition ${
                  categoryFilter === 'LOW_STOCK'
                    ? 'bg-[#ffb4ab] text-[#410002] border-[#ffb4ab]'
                    : 'bg-[#06140f]/80 text-[#ffb4ab] hover:bg-[#1a0d0e] border-[#ffb4ab]/30'
                }`}
              >
                Low Stock (
                <MatrixNumber
                  value={`${lowStockCount}`}
                  filterKey={activeFilterKey}
                  durationMs={520}
                />
                )
              </button>

              <button
                type="button"
                onClick={onOpenCategoryManager}
                className="px-2.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 bg-[#06140f]/80 hover:bg-[#0b2219] border border-[#a9f2d5]/30 text-[#a9f2d5] cursor-pointer transition"
              >
                + Category
              </button>
            </div>

            {/* Consignment Chamber Mode Selector + Tag Strip */}
            <div className="pt-2.5 flex items-center gap-1.5 overflow-x-auto hide-scroll">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#d8f8ea] mr-1 shrink-0">
                View:
              </span>
              <button
                type="button"
                data-active={
                  !tagFilter ||
                  (tagFilter !== 'Non-Reserved' && tagFilter !== 'Reserved')
                    ? 'true'
                    : 'false'
                }
                onClick={() =>
                  triggerSectionGlassMorph(() => onSelectTagFilter(null))
                }
                className={`px-3 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition border ${
                  !tagFilter ||
                  (tagFilter !== 'Non-Reserved' && tagFilter !== 'Reserved')
                    ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                    : 'bg-[#06140f]/80 text-[#d8f8ea]/85 border-[#a9f2d5]/24 hover:bg-[#0b2219] hover:text-white'
                }`}
              >
                All Sections ({nonReservedProducts.length + reservedProducts.length})
              </button>
              <button
                type="button"
                data-active={tagFilter === 'Non-Reserved' ? 'true' : 'false'}
                onClick={() =>
                  triggerSectionGlassMorph(() =>
                    onSelectTagFilter(
                      tagFilter === 'Non-Reserved' ? null : 'Non-Reserved'
                    )
                  )
                }
                className={`px-3 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition border ${
                  tagFilter === 'Non-Reserved'
                    ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                    : 'bg-[#06140f]/80 text-[#d8f8ea]/85 border-[#a9f2d5]/24 hover:bg-[#0b2219] hover:text-white'
                }`}
              >
                Open Stash ({nonReservedProducts.length})
              </button>
              <button
                type="button"
                data-active={tagFilter === 'Reserved' ? 'true' : 'false'}
                onClick={() =>
                  triggerSectionGlassMorph(() =>
                    onSelectTagFilter(tagFilter === 'Reserved' ? null : 'Reserved')
                  )
                }
                className={`px-3 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition border ${
                  tagFilter === 'Reserved'
                    ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                    : 'bg-[#06140f]/80 text-[#d8f8ea]/85 border-[#a9f2d5]/24 hover:bg-[#0b2219] hover:text-white'
                }`}
              >
                Reserved ({reservedProducts.length})
              </button>
              {tagFilter &&
                tagFilter !== 'Non-Reserved' &&
                tagFilter !== 'Reserved' && (
                  <button
                    type="button"
                    onClick={() => onSelectTagFilter(null)}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[#ffb4ab] text-[#410002] border border-[#ffb4ab] shrink-0 cursor-pointer"
                  >
                    Clear (#{tagFilter}) &times;
                  </button>
                )}
              <span className="text-white/15 mx-1 shrink-0">|</span>
              {allProductTags
                .filter((t) => t !== 'Non-Reserved' && t !== 'Reserved')
                .map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    data-active={tagFilter === tag ? 'true' : 'false'}
                    onClick={() =>
                      onSelectTagFilter(tagFilter === tag ? null : tag)
                    }
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer border transition ${
                      tagFilter === tag
                        ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                        : 'bg-[#06140f]/80 text-[#d8f8ea]/85 border-[#a9f2d5]/24 hover:bg-[#0b2219] hover:text-white'
                    }`}
                  >
                    #{tag}
                  </button>
                ))}
            </div>

            {activeCatalogTaxonomyCount > 0 && (
              <div className="pt-2 border-t border-[#dceee8]/15 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#a9f2d5]">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] uppercase tracking-wider text-[#d8f8ea]">
                    Active Filters:
                  </span>
                  <span>
                    {[
                      selectedBrandFilter,
                      selectedStrainFilter,
                      selectedProductTypeFilter,
                      selectedCreationOptionFilter ? `#${selectedCreationOptionFilter}` : '',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </div>
                {onResetTaxonomyFilters && (
                  <button
                    type="button"
                    data-testid="catalog-clear-taxonomy-filters-btn"
                    onClick={onResetTaxonomyFilters}
                    className="qvault-frameless-inline-action px-2 py-0.5 rounded-[4px] text-[10px] font-extrabold uppercase tracking-wider bg-[#ffb4ab]/15 text-[#ffb4ab] hover:bg-[#ffb4ab]/25 cursor-pointer transition"
                  >
                    Reset
                  </button>
                )}
              </div>
            )}
          </AngularCollapsibleSection>

          {/* =================================================================
              DEDICATED CATALOG SECTION: CATEGORY MANAGEMENT
              ================================================================= */}
          <AngularCollapsibleSection
            testId="catalog-category-manager-section"
            title="Categories"
            icon={<Layers size={15} />}
            badge={`${categories.length}`}
            defaultOpen={false}
            accentVariant="emerald"
            compactSummary={
              <span>
                {categories.map((c) => c.name).slice(0, 3).join(', ')}
                {categories.length > 3 ? ` +${categories.length - 3}` : ''}
              </span>
            }
          >
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-[#a9f2d5]/15">
                <p className="text-xs text-[#d8f8ea]/85">
                  Syncs across products and buyer profiles.
                </p>
                <button
                  type="button"
                  onClick={onOpenCategoryManager}
                  className="qvault-frameless-inline-action text-xs font-bold text-[#a9f2d5] hover:underline shrink-0 cursor-pointer"
                >
                  Full Modal
                </button>
              </div>

              {/* Quick-Create Category Row */}
              {onAddCategory && (
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1 bg-[#040c09] border border-[#a9f2d5]/30 rounded-[4px] px-2 py-1">
                    {['🌿', '🧪', '🔋', '🍄', '💎', '🍫', '💧', '✨'].map((ico) => (
                      <button
                        key={ico}
                        type="button"
                        onClick={() => setNewCatIcon(ico)}
                        className={`w-6 h-6 rounded-[3px] text-xs flex items-center justify-center cursor-pointer transition ${
                          newCatIcon === ico
                            ? 'bg-[#a9f2d5]/25 border border-[#a9f2d5]'
                            : 'hover:bg-white/10'
                        }`}
                      >
                        {ico}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    data-testid="catalog-new-category-name-input"
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && newCatName.trim()) {
                        e.preventDefault();
                        onAddCategory({
                          name: newCatName.trim(),
                          icon: newCatIcon,
                          color: 'emerald',
                        });
                        setNewCatName('');
                      }
                    }}
                    placeholder="New category name (e.g. Edibles, Hash Rosin)..."
                    className="flex-1 min-w-[180px] h-9 rounded-[4px] bg-[#06110c] border border-[#a9f2d5]/35 px-3 text-xs text-white placeholder-[#a9f2d5]/45 focus:outline-none focus:border-[#a9f2d5]"
                  />
                  <button
                    type="button"
                    data-testid="catalog-add-category-btn"
                    onClick={() => {
                      if (!newCatName.trim()) return;
                      onAddCategory({
                        name: newCatName.trim(),
                        icon: newCatIcon,
                        color: 'emerald',
                      });
                      setNewCatName('');
                    }}
                    className="qvault-emerald-liquid-cta-btn !h-9 !min-h-0 !px-3 !py-0 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <PlusCircle size={13} />
                    <span>Add Category</span>
                  </button>
                </div>
              )}

              {/* Live Category Rows with Inline Rename & Delete (Unboxed 0.65px Hairline Dividers) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-1 pt-1 border-t border-[#dceee8]/16">
                {categories.map((cat) => {
                  const slug = cat.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
                  const itemCount = products.filter(
                    (p) => p.category.toLowerCase() === cat.name.toLowerCase()
                  ).length;
                  const isEditingThisCat = editingCatId === cat.id;
                  const isConfirmingCatDelete = pendingDeleteCatId === cat.id;

                  return (
                    <div
                      key={cat.id}
                      data-testid={`catalog-category-item-${slug}`}
                      className="border-b border-[#dceee8]/16 px-1.5 py-2 flex items-center justify-between gap-2"
                    >
                      {isEditingThisCat ? (
                        <div className="flex items-center gap-1.5 w-full">
                          <input
                            type="text"
                            value={editingCatIcon}
                            onChange={(e) => setEditingCatIcon(e.target.value)}
                            className="w-8 h-7 rounded-[3px] bg-[#06110c] border border-[#a9f2d5]/40 text-center text-xs text-white"
                          />
                          <input
                            type="text"
                            data-testid={`catalog-category-rename-input-${slug}`}
                            value={editingCatName}
                            onChange={(e) => setEditingCatName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && editingCatName.trim()) {
                                e.preventDefault();
                                onUpdateCategory?.(cat.id, {
                                  name: editingCatName.trim(),
                                  icon: editingCatIcon || cat.icon,
                                });
                                setEditingCatId(null);
                              } else if (e.key === 'Escape') {
                                setEditingCatId(null);
                              }
                            }}
                            className="flex-1 min-w-0 h-7 rounded-[3px] bg-[#06110c] border border-[#a9f2d5]/50 px-2 text-xs text-white focus:outline-none"
                          />
                          <button
                            type="button"
                            data-testid={`catalog-category-rename-save-${slug}`}
                            onClick={() => {
                              if (editingCatName.trim()) {
                                onUpdateCategory?.(cat.id, {
                                  name: editingCatName.trim(),
                                  icon: editingCatIcon || cat.icon,
                                });
                              }
                              setEditingCatId(null);
                            }}
                            className="p-1 text-[#a9f2d5] hover:text-white cursor-pointer"
                            title="Save category rename"
                          >
                            <Check size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingCatId(null)}
                            className="p-1 text-[#d8f8ea]/70 hover:text-white cursor-pointer"
                            title="Cancel"
                          >
                            <X size={13} />
                          </button>
                        </div>
                      ) : isConfirmingCatDelete ? (
                        <div className="flex items-center justify-between gap-1.5 w-full text-[11px] font-bold text-[#ffb4ab]">
                          <span>
                            Delete &ldquo;{cat.name}&rdquo;?
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              data-testid={`catalog-category-confirm-delete-${slug}`}
                              onClick={() => {
                                onDeleteCategory?.(cat.id);
                                setPendingDeleteCatId(null);
                              }}
                              className="px-2 py-0.5 rounded-[3px] bg-[#ffb4ab] text-[#410002] font-extrabold cursor-pointer"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingDeleteCatId(null)}
                              className="px-2 py-0.5 rounded-[3px] bg-black/50 text-[#e6fff5] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-sm shrink-0">{cat.icon}</span>
                            <span className="text-xs font-bold text-[#e6fff5]">
                              {cat.name}
                            </span>
                            <span className="text-[10px] font-mono text-[#a9f2d5]/80 shrink-0 tabular-nums">
                              ({itemCount})
                            </span>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {onUpdateCategory && (
                              <button
                                type="button"
                                data-testid={`catalog-category-edit-btn-${slug}`}
                                onClick={() => {
                                  setEditingCatId(cat.id);
                                  setEditingCatName(cat.name);
                                  setEditingCatIcon(cat.icon);
                                  setPendingDeleteCatId(null);
                                }}
                                className="p-1 text-[#a9f2d5]/80 hover:text-[#a9f2d5] cursor-pointer"
                                title={`Rename ${cat.name}`}
                              >
                                <Edit2 size={12} />
                              </button>
                            )}
                            {onDeleteCategory && categories.length > 1 && (
                              <button
                                type="button"
                                data-testid={`catalog-category-delete-btn-${slug}`}
                                onClick={() => {
                                  setPendingDeleteCatId(cat.id);
                                  setEditingCatId(null);
                                }}
                                className="p-1 text-[#ffb4ab]/80 hover:text-[#ffb4ab] cursor-pointer"
                                title={`Delete ${cat.name}`}
                              >
                                <Trash2 size={12} />
                              </button>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </AngularCollapsibleSection>

          {/* =================================================================
              DEDICATED CATALOG SECTION: BRAND & STRAIN HIERARCHY MANAGER
              ================================================================= */}
          <AngularCollapsibleSection
            testId="catalog-brand-strain-hierarchy-section"
            title="Brand & Strain Hierarchy"
            icon={<Sparkles size={15} />}
            badge={`${catalogBrandsList.length} · ${catalogStrainsList.length}`}
            defaultOpen={false}
            accentVariant="emerald"
            compactSummary={
              <span>
                {catalogBrandsList.length} Brands · {catalogCartTypesList.length} Types · {catalogStrainsList.length} Strains
              </span>
            }
          >
            <div className="space-y-3.5">
              {/* Hierarchy Search Bar */}
              <div className="relative flex items-center">
                <Search
                  size={13}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#a9f2d5]/70"
                />
                <input
                  type="text"
                  data-testid="catalog-hierarchy-search-input"
                  value={hierarchySearch}
                  onChange={(e) => setHierarchySearch(e.target.value)}
                  placeholder="Search brands, cart/product types, or strains across hierarchy..."
                  className="w-full h-9 rounded-[4px] bg-[#06110c] border border-[#a9f2d5]/35 pl-8 pr-3 text-xs text-white placeholder-[#a9f2d5]/45 focus:outline-none focus:border-[#a9f2d5]"
                />
              </div>

              {/* Inline Rename Bar for Brand / Cart Type / Strain */}
              {editingHierarchyItem && (
                <div
                  data-testid="catalog-hierarchy-rename-bar"
                  className="p-2.5 rounded-[4px] bg-[#071a13] border border-[#a9f2d5]/55 flex flex-wrap items-center gap-2"
                >
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#a9f2d5]">
                    Rename {editingHierarchyItem.tier} &ldquo;{editingHierarchyItem.oldName}&rdquo;:
                  </span>
                  <input
                    type="text"
                    data-testid="catalog-hierarchy-rename-input"
                    value={editingHierarchyItem.draftName}
                    onChange={(e) =>
                      setEditingHierarchyItem((prev) =>
                        prev ? { ...prev, draftName: e.target.value } : null
                      )
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const cleanNew = editingHierarchyItem.draftName.trim();
                        if (cleanNew && cleanNew !== editingHierarchyItem.oldName) {
                          onRenameTaxonomyItem?.(
                            editingHierarchyItem.tier,
                            editingHierarchyItem.oldName,
                            cleanNew
                          );
                        }
                        setEditingHierarchyItem(null);
                      } else if (e.key === 'Escape') {
                        setEditingHierarchyItem(null);
                      }
                    }}
                    className="flex-1 min-w-[140px] rounded-[4px] bg-[#040c09] border border-[#a9f2d5]/50 px-2.5 py-1 text-xs text-white focus:outline-none"
                  />
                  <button
                    type="button"
                    data-testid="catalog-hierarchy-rename-save-btn"
                    onClick={() => {
                      const cleanNew = editingHierarchyItem.draftName.trim();
                      if (cleanNew && cleanNew !== editingHierarchyItem.oldName) {
                        onRenameTaxonomyItem?.(
                          editingHierarchyItem.tier,
                          editingHierarchyItem.oldName,
                          cleanNew
                        );
                      }
                      setEditingHierarchyItem(null);
                    }}
                    className="qvault-emerald-liquid-cta-btn !min-h-0 px-2.5 py-1 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Check size={11} />
                    <span>Save</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingHierarchyItem(null)}
                    className="qvault-obsidian-ghost-cancel-btn !min-h-0 !px-2.5 !py-1 text-[11px] font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}

              {/* Quick-Add Inputs for Brand, Cart/Product Type, and Strain */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    data-testid="catalog-add-brand-input"
                    value={newBrandInput}
                    onChange={(e) => setNewBrandInput(e.target.value)}
                    placeholder="New Brand..."
                    className="flex-1 min-w-0 h-8 rounded-[4px] bg-[#040c09] border border-[#a9f2d5]/30 px-2.5 text-xs text-white placeholder-[#a9f2d5]/40 focus:outline-none focus:border-[#a9f2d5]"
                  />
                  <button
                    type="button"
                    data-testid="catalog-add-brand-btn"
                    onClick={() => {
                      const clean = newBrandInput.trim();
                      if (!clean) return;
                      rememberBrandInRegistry(clean, catalogBrandsList);
                      onAddTaxonomyItem?.('brand', clean);
                      setNewBrandInput('');
                    }}
                    className="px-2.5 h-8 rounded-[4px] bg-[#a9f2d5]/15 hover:bg-[#a9f2d5]/25 border border-[#a9f2d5]/40 text-xs font-bold text-[#a9f2d5] cursor-pointer shrink-0"
                  >
                    + Brand
                  </button>
                </div>

                <div className="flex gap-1.5">
                  <input
                    type="text"
                    data-testid="catalog-add-cart-type-input"
                    value={newCartTypeInput}
                    onChange={(e) => setNewCartTypeInput(e.target.value)}
                    placeholder="New Cart/Product Type..."
                    className="flex-1 min-w-0 h-8 rounded-[4px] bg-[#040c09] border border-[#a9f2d5]/30 px-2.5 text-xs text-white placeholder-[#a9f2d5]/40 focus:outline-none focus:border-[#a9f2d5]"
                  />
                  <button
                    type="button"
                    data-testid="catalog-add-cart-type-btn"
                    onClick={() => {
                      const clean = newCartTypeInput.trim();
                      if (!clean) return;
                      rememberCartTypeInRegistry(clean, catalogCartTypesList);
                      onAddTaxonomyItem?.('cartType', clean);
                      setNewCartTypeInput('');
                    }}
                    className="px-2.5 h-8 rounded-[4px] bg-[#a9f2d5]/15 hover:bg-[#a9f2d5]/25 border border-[#a9f2d5]/40 text-xs font-bold text-[#a9f2d5] cursor-pointer shrink-0"
                  >
                    + Type
                  </button>
                </div>

                <div className="flex gap-1.5">
                  <input
                    type="text"
                    data-testid="catalog-add-strain-input"
                    value={newStrainInput}
                    onChange={(e) => setNewStrainInput(e.target.value)}
                    placeholder="New Strain..."
                    className="flex-1 min-w-0 h-8 rounded-[4px] bg-[#040c09] border border-[#a9f2d5]/30 px-2.5 text-xs text-white placeholder-[#a9f2d5]/40 focus:outline-none focus:border-[#a9f2d5]"
                  />
                  <button
                    type="button"
                    data-testid="catalog-add-strain-btn"
                    onClick={() => {
                      const clean = newStrainInput.trim();
                      if (!clean) return;
                      rememberStrainsInRegistry([clean], catalogStrainsList);
                      onAddTaxonomyItem?.('strain', clean);
                      setNewStrainInput('');
                    }}
                    className="px-2.5 h-8 rounded-[4px] bg-[#a9f2d5]/15 hover:bg-[#a9f2d5]/25 border border-[#a9f2d5]/40 text-xs font-bold text-[#a9f2d5] cursor-pointer shrink-0"
                  >
                    + Strain
                  </button>
                </div>
              </div>

              {/* Brand -> Type -> Strain Hierarchy Cards (Container-Width Responsive Reflow & Per-Brand Collapse) */}
              <div
                ref={hierarchyGridRef}
                data-testid="catalog-brand-strain-hierarchy-grid"
                data-strain-hierarchy-spacing="expanded-desktop-margins"
                data-hierarchy-cols={hierarchyGridCols}
                className={`grid gap-3.5 sm:gap-4 pt-1 ${
                  hierarchyGridCols === 2 ? 'grid-cols-2' : 'grid-cols-1'
                }`}
              >
                {brandStrainHierarchyGroups.map((grp) => {
                  const brandSlug = grp.brandName
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, '-');
                  const isBrandCollapsed = Boolean(
                    collapsedHierarchyBrands[grp.brandName]
                  );
                  return (
                    <div
                      key={grp.brandName}
                      data-testid={`catalog-brand-hierarchy-card-${brandSlug}`}
                      data-strain-card-inset="expanded"
                      data-zero-ellipsis="true"
                      className={`border-t border-[#dceee8]/18 p-4 sm:p-5 min-w-0 ${
                        isBrandCollapsed ? '' : 'space-y-3.5'
                      }`}
                    >
                      <div className={`flex items-center justify-between gap-2.5 px-1 min-w-0 ${isBrandCollapsed ? 'pb-0' : 'pb-2.5 border-b border-[#dceee8]/14'}`}>
                        <button
                          type="button"
                          data-testid={`catalog-brand-collapse-btn-${brandSlug}`}
                          aria-expanded={!isBrandCollapsed}
                          onClick={() =>
                            setCollapsedHierarchyBrands((prev) => ({
                              ...prev,
                              [grp.brandName]: !prev[grp.brandName],
                            }))
                          }
                          className="flex items-center gap-2 min-w-0 flex-1 text-left bg-transparent border-0 p-0 cursor-pointer group"
                        >
                          <EmeraldGlassChevron
                            direction={isBrandCollapsed ? 'down' : 'up'}
                            className="w-3.5 h-3.5 shrink-0"
                          />
                          <span
                            data-zero-ellipsis="true"
                            data-strain-word-wrap="whole-word"
                            className="text-xs font-bold text-[#a9f2d5] group-hover:text-white transition"
                          >
                            {grp.brandName}
                          </span>
                          <span className="text-[10px] font-mono text-[#d8f8ea]/70 shrink-0 tabular-nums">
                            {grp.productCount}{' '}
                            {grp.productCount === 1 ? 'batch' : 'batches'}
                            {isBrandCollapsed && grp.strains.length > 0
                              ? ` · ${grp.strains.length} ${grp.strains.length === 1 ? 'strain' : 'strains'}`
                              : ''}
                          </span>
                        </button>
                        {grp.brandName !== 'Unbranded' && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                setEditingHierarchyItem({
                                  tier: 'brand',
                                  oldName: grp.brandName,
                                  draftName: grp.brandName,
                                })
                              }
                              className="p-1.5 text-[#a9f2d5]/75 hover:text-[#a9f2d5] cursor-pointer"
                              title={`Rename brand ${grp.brandName}`}
                            >
                              <Edit2 size={11} />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onDeleteTaxonomyItem?.('brand', grp.brandName)
                              }
                              className="p-1.5 text-[#ffb4ab]/75 hover:text-[#ffb4ab] cursor-pointer"
                              title={`Delete brand ${grp.brandName}`}
                            >
                              <Trash2 size={11} />
                            </button>
                          </div>
                        )}
                      </div>

                      <div
                        data-testid={`catalog-brand-hierarchy-body-${brandSlug}`}
                        data-collapsible-body="true"
                        data-collapsed={isBrandCollapsed ? 'true' : 'false'}
                        hidden={isBrandCollapsed}
                        className={isBrandCollapsed ? 'hidden' : 'space-y-3.5'}
                      >
                      {grp.types.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 text-[11px] min-w-0 px-0.5">
                          <span className="text-[10px] font-mono uppercase text-[#d8f8ea]/70 mr-1 shrink-0">
                            Types:
                          </span>
                          {grp.types.map((tName) => {
                            const typeMetrics = computeDynamicStrainLabelMetrics(
                              tName,
                              'taxonomy-manager',
                              Math.max(170, Math.floor(perBrandHierarchyWidth * 0.65))
                            );
                            return (
                              <span
                                key={tName}
                                data-zero-ellipsis="true"
                                className="qvault-hierarchy-type-box px-4 py-2.5 rounded-[5px] bg-white/[0.05] border border-[#a9f2d5]/25 text-[#e6fff5] inline-flex items-center gap-2 min-w-0 max-w-full"
                              >
                                <span
                                  data-zero-ellipsis="true"
                                  data-strain-word-wrap="whole-word"
                                  style={{
                                    fontSize: `${typeMetrics.fontSizePx}px`,
                                    lineHeight: typeMetrics.lineHeight,
                                    letterSpacing: `${typeMetrics.letterSpacingEm}em`,
                                    whiteSpace: 'normal',
                                    wordBreak: 'normal',
                                    overflowWrap: 'normal',
                                  }}
                                  className="font-semibold pl-0.5"
                                >
                                  {tName}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingHierarchyItem({
                                      tier: 'cartType',
                                      oldName: tName,
                                      draftName: tName,
                                    })
                                  }
                                  className="p-1 text-[#a9f2d5]/80 hover:text-[#a9f2d5] cursor-pointer shrink-0 inline-flex items-center justify-center"
                                  title={`Rename type ${tName}`}
                                >
                                  <Edit2 size={10} />
                                </button>
                              </span>
                            );
                          })}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 pt-1 min-w-0 px-0.5">
                        <span className="text-[10px] font-mono uppercase text-[#a9f2d5]/80 mr-1 shrink-0">
                          Strains:
                        </span>
                        {grp.strains.length === 0 ? (
                          <span className="text-[11px] text-[#d8f8ea]/50 italic">
                            None assigned
                          </span>
                        ) : (
                          grp.strains.map((sName, sIdx) => {
                            const sSlug = sName
                              .toLowerCase()
                              .replace(/[^a-z0-9]+/g, '-');
                            const isConfirmingStrain =
                              pendingConfirmDeleteCatalogStrain?.toLowerCase() ===
                              sName.toLowerCase();
                            const strainMetrics =
                              computeDynamicStrainLabelMetrics(
                                sName,
                                'taxonomy-manager',
                                Math.max(180, Math.floor(perBrandHierarchyWidth * 0.7))
                              );
                            return (
                              <div
                                key={sName}
                                data-zero-ellipsis="true"
                                className="taxonomy-compound-pill inline-flex items-center min-w-0 max-w-full"
                              >
                                {isConfirmingStrain ? (
                                  <div
                                    data-testid={`catalog-confirm-delete-strain-${sSlug}`}
                                    className="px-3.5 py-2 bg-[#410002]/90 text-[#ffb4ab] text-[10px] font-bold inline-flex flex-wrap items-center gap-2 min-w-0"
                                  >
                                    <span>
                                      Delete &ldquo;{sName}&rdquo;?
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onDeleteTaxonomyItem?.('strain', sName);
                                        setPendingConfirmDeleteCatalogStrain(null);
                                      }}
                                      className="px-2 py-1 rounded-[3px] bg-[#ffb4ab] text-[#410002] font-extrabold cursor-pointer shrink-0"
                                    >
                                      Confirm
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPendingConfirmDeleteCatalogStrain(null)
                                      }
                                      className="px-2 py-1 rounded-[3px] bg-black/50 text-[#e6fff5] cursor-pointer shrink-0"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <>
                                    <span
                                      data-zero-ellipsis="true"
                                      className="qvault-hierarchy-pill-label px-5 py-3 text-[11px] font-bold text-[#e6fff5] inline-flex items-center gap-2 min-w-0 max-w-full"
                                    >
                                      <span className="font-mono tabular-nums text-[10px] text-[#a9f2d5]/85 shrink-0 pl-0.5">
                                        {sIdx + 1}.
                                      </span>
                                      <span
                                        data-zero-ellipsis="true"
                                        data-strain-word-wrap="whole-word"
                                        style={{
                                          fontSize: `${strainMetrics.fontSizePx}px`,
                                          lineHeight: strainMetrics.lineHeight,
                                          letterSpacing: `${strainMetrics.letterSpacingEm}em`,
                                          whiteSpace: 'normal',
                                          wordBreak: 'normal',
                                          overflowWrap: 'normal',
                                        }}
                                        className="pr-0.5"
                                      >
                                        {sName}
                                      </span>
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setEditingHierarchyItem({
                                          tier: 'strain',
                                          oldName: sName,
                                          draftName: sName,
                                        })
                                      }
                                      className="px-2.5 py-2.5 text-[#a9f2d5]/75 hover:text-[#a9f2d5] cursor-pointer shrink-0 inline-flex items-center justify-center"
                                      title={`Rename strain ${sName}`}
                                    >
                                      <Edit2 size={10} />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPendingConfirmDeleteCatalogStrain(sName)
                                      }
                                      className="px-2.5 py-2.5 text-[#ffb4ab]/75 hover:text-[#ffb4ab] cursor-pointer shrink-0 inline-flex items-center justify-center"
                                      title={`Delete strain ${sName}`}
                                    >
                                      <Trash2 size={10} />
                                    </button>
                                  </>
                                )}
                              </div>
                            );
                          })
                        )}
                      </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Global Saved Strain Registry Strip (Collapsed Behind Toggle Instead of Inline Dump — Pass 13) */}
              {catalogStrainsList.length > 0 && (
                <div className="pt-3.5 border-t border-white/10 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      data-testid="toggle-all-saved-strains-sublist-btn"
                      aria-expanded={showSavedStrainsSublist}
                      onClick={() => setShowSavedStrainsSublist((prev) => !prev)}
                      className="ultra-mini-taxonomy-toggle-btn font-mono text-[10px] font-bold uppercase tracking-wider text-[#a9f2d5] px-3 py-1.5 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>
                        {showSavedStrainsSublist
                          ? `Hide Saved Strains (${catalogStrainsList.length})`
                          : `Saved Strains (${catalogStrainsList.length})`}
                      </span>
                      <EmeraldGlassChevron
                        direction={showSavedStrainsSublist ? 'up' : 'down'}
                        className="w-3 h-3"
                      />
                    </button>
                  </div>
                  {showSavedStrainsSublist && (
                    <div
                      data-testid="catalog-saved-strains-sublist-body"
                      data-collapsible-body="true"
                      data-collapsed="false"
                      className="flex flex-wrap gap-2.5 pr-1 animate-fadeIn"
                    >
                      {catalogStrainsList
                        .filter(
                          (s) =>
                            !hierarchySearch.trim() ||
                            s
                              .toLowerCase()
                              .includes(hierarchySearch.trim().toLowerCase())
                        )
                        .map((savedStrain, regIdx) => {
                          const sSlug = savedStrain
                            .toLowerCase()
                            .replace(/[^a-z0-9]+/g, '-');
                          const isConfirming =
                            pendingConfirmDeleteCatalogStrain?.toLowerCase() ===
                            savedStrain.toLowerCase();
                          const regStrainMetrics =
                            computeDynamicStrainLabelMetrics(
                              savedStrain,
                              'taxonomy-manager',
                              Math.max(180, Math.floor(hierarchyContainerWidth * 0.45))
                            );
                          return (
                            <div
                              key={savedStrain}
                              data-zero-ellipsis="true"
                              className="taxonomy-compound-pill inline-flex items-stretch min-w-0 max-w-full"
                            >
                              {isConfirming ? (
                                  <div
                                    data-testid={`catalog-registry-confirm-delete-strain-${sSlug}`}
                                    className="px-4 py-2.5 bg-[#410002]/90 text-[#ffb4ab] text-[10px] font-bold inline-flex flex-wrap items-center gap-2 min-w-0"
                                  >
                                    <span data-strain-word-wrap="whole-word">
                                      Delete &ldquo;{savedStrain}&rdquo;?
                                    </span>
                                    <button
                                      type="button"
                                      data-testid={`catalog-registry-confirm-delete-btn-${sSlug}`}
                                      onClick={() => {
                                        onDeleteTaxonomyItem?.('strain', savedStrain);
                                        setPendingConfirmDeleteCatalogStrain(null);
                                      }}
                                      className="px-2 py-1 rounded-[3px] bg-[#ffb4ab] text-[#410002] font-extrabold cursor-pointer shrink-0"
                                    >
                                      Confirm
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPendingConfirmDeleteCatalogStrain(null)
                                      }
                                      className="px-2 py-1 rounded-[3px] bg-black/50 text-[#e6fff5] cursor-pointer shrink-0"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <>
                                    <span
                                      data-zero-ellipsis="true"
                                      className="qvault-hierarchy-pill-label px-5 py-3 text-[11px] font-bold text-[#e6fff5] inline-flex items-center gap-2.5 min-w-0 max-w-full"
                                    >
                                      <span className="font-mono tabular-nums text-[10px] text-[#a9f2d5]/85 shrink-0 pl-1">
                                        {regIdx + 1}.
                                      </span>
                                      <span
                                        data-zero-ellipsis="true"
                                        data-strain-word-wrap="whole-word"
                                        style={{
                                          fontSize: `${regStrainMetrics.fontSizePx}px`,
                                          lineHeight: regStrainMetrics.lineHeight,
                                          letterSpacing: `${regStrainMetrics.letterSpacingEm}em`,
                                          whiteSpace: 'normal',
                                          wordBreak: 'normal',
                                          overflowWrap: 'normal',
                                        }}
                                        className="pr-0.5"
                                      >
                                        {savedStrain}
                                      </span>
                                    </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setEditingHierarchyItem({
                                        tier: 'strain',
                                        oldName: savedStrain,
                                        draftName: savedStrain,
                                      })
                                    }
                                    className="px-3 py-3 text-[#a9f2d5]/75 hover:text-[#a9f2d5] cursor-pointer shrink-0 inline-flex items-center justify-center"
                                    title={`Rename ${savedStrain}`}
                                  >
                                    <Edit2 size={10} />
                                  </button>
                                  <button
                                    type="button"
                                    data-testid={`catalog-registry-delete-strain-btn-${sSlug}`}
                                    onClick={() =>
                                      setPendingConfirmDeleteCatalogStrain(
                                        savedStrain
                                      )
                                    }
                                    className="px-3 py-3 text-[#ffb4ab]/75 hover:text-[#ffb4ab] cursor-pointer shrink-0 inline-flex items-center justify-center"
                                    title={`Delete ${savedStrain}`}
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
                </div>
              )}
            </div>
          </AngularCollapsibleSection>

          {/* Dual-Section Consignment Container (100% Static Background During Transitions) */}
          {products.length === 0 ? (
            <div
              data-testid="search-no-results-single-plane"
              data-no-glass-tilt="true"
              className="qvault-single-plane-empty-readout text-center py-10 px-6 space-y-2"
            >
              <EmptyFractalGlassLattice
                variant="empty-state"
                idPrefix="products-empty-fractal"
              />
              <h2 className="text-base font-bold text-white">
                No matching products
              </h2>
              <p className="text-xs text-[#d8f8ea]">
                {searchQuery
                  ? `No items matching "${searchQuery}".`
                  : 'Your current filter returned no products.'}
              </p>
              <button
                type="button"
                data-testid="catalog-search-no-results-reset-btn"
                onClick={onResetFilters}
                className="qvault-frameless-inline-action text-xs font-bold text-[#a9f2d5] hover:underline cursor-pointer bg-transparent border-0 p-0 pt-1"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="relative space-y-6">

              {/* Section I: Open & Personal Stash */}
              {nonReservedProducts.length > 0 && tagFilter !== 'Reserved' && (
                <AngularCollapsibleSection
                  testId="collapsible-non-reserved-section"
                  title="Open Stash"
                  icon={<Sparkles size={15} />}
                  badge={`${nonReservedStats.count}`}
                  defaultOpen={true}
                  forceOpen={Boolean(searchQuery.trim())}
                  accentVariant="emerald"
                  framelessWrapper={true}
                  compactSummary={
                    <span>
                      Cost <strong className="text-white">${nonReservedStats.totalCost.toFixed(2)}</strong> · Retail <strong className="text-[#a9f2d5]">${nonReservedStats.totalRetail.toFixed(2)}</strong>
                    </span>
                  }
                >
                  <div
                    data-testid="non-reserved-consignment-section"
                    className="space-y-3"
                  >
                    {windowedNonReservedProducts.map((product) =>
                      renderProductRow(product, 'non-reserved')
                    )}
                  </div>
                </AngularCollapsibleSection>
              )}

              {/* Section II: Reserved Allocations */}
              {reservedProducts.length > 0 && tagFilter !== 'Non-Reserved' && (
                <AngularCollapsibleSection
                  testId="collapsible-reserved-section"
                  title="Reserved"
                  icon={<Lock size={15} />}
                  badge={`${reservedStats.count}`}
                  defaultOpen={true}
                  forceOpen={Boolean(searchQuery.trim())}
                  accentVariant="gold"
                  framelessWrapper={true}
                  compactSummary={
                    <span>
                      Escrow <strong className="text-white">${reservedStats.totalCost.toFixed(2)}</strong> · Retail <strong className="text-amber-300">${reservedStats.totalRetail.toFixed(2)}</strong>
                    </span>
                  }
                >
                  <div
                    data-testid="reserved-consignment-section"
                    className="space-y-4"
                  >
                    {/* Client Reserve Holder Sub-Filter Bar */}
                    {reserveHolderNames.length > 0 && (
                      <div className="flex items-center gap-2 overflow-x-auto pb-1 hide-scroll">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1 shrink-0">
                          <Users size={11} />
                          <span>Reserve Holder:</span>
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            triggerSectionGlassMorph(() =>
                              setSelectedReserveHolder('ALL')
                            )
                          }
                          className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition border ${
                            selectedReserveHolder === 'ALL'
                              ? 'bg-amber-300 text-slate-950 border-amber-300'
                              : 'bg-black/35 text-[#d8f8ea] border-white/10 hover:text-white'
                          }`}
                        >
                          All Reserve Holders ({reservedProducts.length})
                        </button>
                        {reserveHolderNames.map((holder) => {
                          const holderCount = reservedProducts.filter(
                            (p) =>
                              (getProductReserveHolder(p) || '').toLowerCase() ===
                              holder.toLowerCase()
                          ).length;
                          const isSelected =
                            selectedReserveHolder.toLowerCase() ===
                            holder.toLowerCase();
                          return (
                            <button
                              key={holder}
                              type="button"
                              onClick={() =>
                                triggerSectionGlassMorph(() =>
                                  setSelectedReserveHolder(
                                    isSelected ? 'ALL' : holder
                                  )
                                )
                              }
                              className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition border ${
                                isSelected
                                  ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                                  : 'bg-[#06140f]/80 text-[#d8f8ea] border-[#dceee8]/22 hover:border-[#a9f2d5]/50 hover:text-white'
                              }`}
                            >
                              {holder} Reserve ({holderCount})
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <div className="space-y-3">
                      {windowedReservedProducts.map((product) =>
                        renderProductRow(product, 'reserved')
                      )}
                    </div>
                  </div>
                </AngularCollapsibleSection>
              )}

              {(visibleCatalogWindowCount < nonReservedProducts.length ||
                visibleCatalogWindowCount < filteredReservedProducts.length) && (
                <div
                  ref={catalogSentinelRef}
                  data-testid="catalog-viewport-window-sentinel"
                  className="py-3 flex justify-center"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setVisibleCatalogWindowCount((prev) =>
                        Math.min(
                          Math.max(
                            nonReservedProducts.length,
                            filteredReservedProducts.length
                          ),
                          prev + CATALOG_CARD_WINDOW_STEP
                        )
                      )
                    }
                    className="px-4 py-1.5 rounded-[5px] text-[11px] font-bold text-[#a9f2d5] bg-[#040d0a] border border-white/10 hover:border-[#a9f2d5]/40 cursor-pointer"
                  >
                    Show Remaining Batches
                  </button>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Interactive Taxonomy Merge & Split Diff Previewer Wizard Modal (Pass 6 Workstream A) */}
      {showTaxonomyDiffWizard &&
        onBulkReassignTaxonomy &&
        (typeof document !== 'undefined' && document.body
          ? createPortal(
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Taxonomy Merge and Split Diff Preview"
                data-modal-layer="elevated"
                data-testid="taxonomy-merge-split-diff-modal"
                className="fixed inset-0 z-[145] flex items-center justify-center p-3 sm:p-4 bg-[#030806]/90 qvault-frosted-modal-backdrop animate-fadeIn"
                onClick={() => setShowTaxonomyDiffWizard(false)}
              >
                <div
                  className="fluent-dialog-surface faceted-modal-surface qvault-focus-edit-surface w-full max-w-3xl max-h-[90dvh] overflow-hidden flex flex-col rounded-[6px] bg-[#030a07] border border-[#dceee8]/25 text-[#e6fff5]"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y p-5 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#dceee8]/16">
                    <div className="flex items-center gap-2">
                      <Layers size={16} className="text-[#a9f2d5] shrink-0" />
                      <h3 className="text-sm font-extrabold uppercase tracking-wider text-white">
                        Taxonomy Merge &amp; Split Diff Preview
                      </h3>
                    </div>
                    <button
                      type="button"
                      data-testid="close-taxonomy-diff-wizard-btn"
                      onClick={() => setShowTaxonomyDiffWizard(false)}
                      className="p-1 rounded-[4px] text-[#a9f2d5] hover:bg-white/10 cursor-pointer"
                      aria-label="Close Taxonomy Diff Preview"
                    >
                      <X size={16} />
                    </button>
                  </div>

            {/* Mode Selector */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {(
                [
                  { id: 'merge_brands', label: 'Merge Brands' },
                  { id: 'merge_strains', label: 'Merge Strains' },
                  { id: 'split_strain', label: 'Split Strain' },
                  { id: 'bulk_reassign', label: 'Bulk Reassign' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`taxonomy-diff-mode-${tab.id}`}
                  onClick={() => setDiffWizardMode(tab.id)}
                  className={`py-1.5 px-2.5 rounded-[4px] text-xs font-bold border cursor-pointer transition ${
                    diffWizardMode === tab.id
                      ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                      : 'bg-[#06140f]/80 text-[#d8f8ea] border-[#dceee8]/20 hover:border-[#a9f2d5]/45'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Mode Configuration Inputs */}
            {diffWizardMode === 'merge_brands' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#a9f2d5] mb-1">
                    Source Brand A
                  </label>
                  <input
                    type="text"
                    data-testid="taxonomy-merge-source-brand-a"
                    list="catalog-brand-datalist"
                    value={sourceBrandA}
                    onChange={(e) => setSourceBrandA(e.target.value)}
                    placeholder="e.g. Raw Garden"
                    className="w-full bg-[#020604] border border-white/20 rounded-[4px] px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#a9f2d5]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#a9f2d5] mb-1">
                    Source Brand B (Optional)
                  </label>
                  <input
                    type="text"
                    data-testid="taxonomy-merge-source-brand-b"
                    list="catalog-brand-datalist"
                    value={sourceBrandB}
                    onChange={(e) => setSourceBrandB(e.target.value)}
                    placeholder="e.g. RG Live"
                    className="w-full bg-[#020604] border border-white/20 rounded-[4px] px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#a9f2d5]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#a9f2d5] mb-1">
                    Merged Target Brand
                  </label>
                  <input
                    type="text"
                    data-testid="taxonomy-merge-target-brand"
                    list="catalog-brand-datalist"
                    value={mergedBrandTarget}
                    onChange={(e) => setMergedBrandTarget(e.target.value)}
                    placeholder="e.g. Raw Garden Reserve"
                    className="w-full bg-[#020604] border border-white/20 rounded-[4px] px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#a9f2d5]"
                  />
                </div>
                <datalist id="catalog-brand-datalist">
                  {catalogBrandsList.map((b) => (
                    <option key={b} value={b} />
                  ))}
                </datalist>
              </div>
            )}

            {diffWizardMode === 'merge_strains' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#a9f2d5] mb-1">
                    Source Strain A
                  </label>
                  <input
                    type="text"
                    data-testid="taxonomy-merge-source-strain-a"
                    list="catalog-strain-datalist"
                    value={sourceStrainA}
                    onChange={(e) => setSourceStrainA(e.target.value)}
                    placeholder="e.g. Blue Dream #1"
                    className="w-full bg-[#020604] border border-white/20 rounded-[4px] px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#a9f2d5]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#a9f2d5] mb-1">
                    Source Strain B (Optional)
                  </label>
                  <input
                    type="text"
                    data-testid="taxonomy-merge-source-strain-b"
                    list="catalog-strain-datalist"
                    value={sourceStrainB}
                    onChange={(e) => setSourceStrainB(e.target.value)}
                    placeholder="e.g. Blue Dream #2"
                    className="w-full bg-[#020604] border border-white/20 rounded-[4px] px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#a9f2d5]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#a9f2d5] mb-1">
                    Merged Target Strain
                  </label>
                  <input
                    type="text"
                    data-testid="taxonomy-merge-target-strain"
                    list="catalog-strain-datalist"
                    value={mergedStrainTarget}
                    onChange={(e) => setMergedStrainTarget(e.target.value)}
                    placeholder="e.g. Blue Dream"
                    className="w-full bg-[#020604] border border-white/20 rounded-[4px] px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#a9f2d5]"
                  />
                </div>
                <datalist id="catalog-strain-datalist">
                  {catalogStrainsList.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              </div>
            )}

            {diffWizardMode === 'split_strain' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#a9f2d5] mb-1">
                    Source Strain to Split
                  </label>
                  <input
                    type="text"
                    data-testid="taxonomy-split-source-strain"
                    list="catalog-strain-datalist"
                    value={sourceStrainToSplit}
                    onChange={(e) => setSourceStrainToSplit(e.target.value)}
                    placeholder="e.g. Blue Dream"
                    className="w-full bg-[#020604] border border-white/20 rounded-[4px] px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#a9f2d5]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#a9f2d5] mb-1">
                    Target Split Strains (Comma-Separated)
                  </label>
                  <input
                    type="text"
                    data-testid="taxonomy-split-target-strains"
                    value={splitStrainTargetsInput}
                    onChange={(e) => setSplitStrainTargetsInput(e.target.value)}
                    placeholder="e.g. Blue Dream #1, Blue Dream #2"
                    className="w-full bg-[#020604] border border-white/20 rounded-[4px] px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#a9f2d5]"
                  />
                </div>
                <datalist id="catalog-strain-datalist">
                  {catalogStrainsList.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              </div>
            )}

            {diffWizardMode === 'bulk_reassign' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#a9f2d5] mb-1">
                    Target Category
                  </label>
                  <select
                    data-testid="taxonomy-bulk-diff-category"
                    value={bulkTargetCategory}
                    onChange={(e) => setBulkTargetCategory(e.target.value)}
                    className="w-full bg-[#020604] border border-white/20 rounded-[4px] px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#a9f2d5]"
                  >
                    <option value="">(Unchanged)</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#a9f2d5] mb-1">
                    Target Brand
                  </label>
                  <input
                    type="text"
                    data-testid="taxonomy-bulk-diff-brand"
                    value={bulkTargetBrand}
                    onChange={(e) => setBulkTargetBrand(e.target.value)}
                    placeholder="Target brand..."
                    className="w-full bg-[#020604] border border-white/20 rounded-[4px] px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#a9f2d5]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#a9f2d5] mb-1">
                    Target Strain
                  </label>
                  <input
                    type="text"
                    data-testid="taxonomy-bulk-diff-strain"
                    value={bulkTargetStrain}
                    onChange={(e) => setBulkTargetStrain(e.target.value)}
                    placeholder="Target strain..."
                    className="w-full bg-[#020604] border border-white/20 rounded-[4px] px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#a9f2d5]"
                  />
                </div>
              </div>
            )}

            {/* Side-by-Side Diff Summary & Tables (Unboxed 0.65px Hairline Sections) */}
            <div className="space-y-3 pt-3 border-t border-[#dceee8]/16">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums pb-2.5 border-b border-[#dceee8]/16">
                <span>
                  Products Affected:{' '}
                  <strong className="text-[#a9f2d5]">
                    {taxonomyDiffPreview.productDiffs.length}
                  </strong>
                  {taxonomyDiffPreview.affectedArchivedProductCount > 0
                    ? ` (${taxonomyDiffPreview.affectedArchivedProductCount} archived)`
                    : ''}
                </span>
                <span>
                  Experience Logs:{' '}
                  <strong className="text-[#a9f2d5]">
                    {taxonomyDiffPreview.affectedLogCount}
                  </strong>
                </span>
                <span>
                  Receipts Synced:{' '}
                  <strong className="text-amber-300">
                    {taxonomyDiffPreview.transactionDiffs.length}
                  </strong>
                </span>
                {taxonomyDiffPreview.affectedCustomerCount > 0 && (
                  <span>
                    Buyers:{' '}
                    <strong className="text-cyan-300">
                      {taxonomyDiffPreview.affectedCustomerCount}
                    </strong>
                  </span>
                )}
              </div>

              {taxonomyDiffPreview.productDiffs.length === 0 &&
              taxonomyDiffPreview.transactionDiffs.length === 0 &&
              taxonomyDiffPreview.affectedLogCount === 0 &&
              taxonomyDiffPreview.affectedCustomerCount === 0 ? (
                <div className="text-xs text-[#d8f8ea]/70 py-4 text-center">
                  Enter source and target taxonomy fields above to preview affected products, archived batches, experience logs, buyers, and historical receipts.
                </div>
              ) : (
                <div className="space-y-3">
                  {taxonomyDiffPreview.productDiffs.length > 0 && (
                    <div
                      data-testid="taxonomy-diff-product-table"
                      className="border-b border-[#dceee8]/16 overflow-x-auto max-h-48"
                    >
                      <table className="w-full text-left text-xs font-mono tabular-nums">
                        <thead className="border-b border-[#dceee8]/16 text-[#a9f2d5] uppercase text-[10px]">
                          <tr>
                            <th className="px-2.5 py-1.5">Product</th>
                            <th className="px-2.5 py-1.5">Before</th>
                            <th className="px-2.5 py-1.5">After</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#dceee8]/12">
                          {taxonomyDiffPreview.productDiffs.map((row) => (
                            <tr key={row.productId}>
                              <td className="px-2.5 py-1.5 font-sans font-bold text-white">
                                {row.productName}
                              </td>
                              <td className="px-2.5 py-1.5 text-rose-300">
                                {row.beforeBrand || '—'} ·{' '}
                                {row.beforeStrains.join(', ') || '—'}
                              </td>
                              <td className="px-2.5 py-1.5 text-[#a9f2d5]">
                                {row.afterBrand || '—'} ·{' '}
                                {row.afterStrains.join(', ') || '—'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {taxonomyDiffPreview.transactionDiffs.length > 0 && (
                    <div
                      data-testid="taxonomy-diff-transaction-table"
                      className="border-b border-[#dceee8]/16 overflow-x-auto max-h-40"
                    >
                      <table className="w-full text-left text-xs font-mono tabular-nums">
                        <thead className="border-b border-[#dceee8]/16 text-amber-300 uppercase text-[10px]">
                          <tr>
                            <th className="px-2.5 py-1.5">Receipt Item</th>
                            <th className="px-2.5 py-1.5">Date</th>
                            <th className="px-2.5 py-1.5">Before Strain</th>
                            <th className="px-2.5 py-1.5">After Strain</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#dceee8]/12">
                          {taxonomyDiffPreview.transactionDiffs.map((tx) => (
                            <tr key={tx.transactionId}>
                              <td className="px-2.5 py-1.5 font-sans font-bold text-white">
                                {tx.productName}
                              </td>
                              <td className="px-2.5 py-1.5 text-[#d8f8ea]/75">
                                {tx.date.slice(0, 10)}
                              </td>
                              <td className="px-2.5 py-1.5 text-rose-300">
                                {tx.beforeStrain}
                              </td>
                              <td className="px-2.5 py-1.5 text-[#a9f2d5]">
                                {tx.afterStrain}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
            </div>

            <div
              data-modal-footer-bar="true"
              className="shrink-0 qvault-geometric-action-bar flex items-center justify-end gap-2.5"
            >
              <button
                type="button"
                onClick={() => setShowTaxonomyDiffWizard(false)}
                className="px-3 py-1.5 rounded-[4px] bg-white/10 hover:bg-white/15 text-xs font-bold text-[#d8f8ea] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                data-testid="commit-taxonomy-diff-btn"
                disabled={
                  taxonomyDiffPreview.productDiffs.length === 0 &&
                  taxonomyDiffPreview.transactionDiffs.length === 0 &&
                  taxonomyDiffPreview.affectedLogCount === 0 &&
                  taxonomyDiffPreview.affectedCustomerCount === 0
                }
                onClick={() => {
                  onBulkReassignTaxonomy(taxonomyDiffPreviewInput);
                  setShowTaxonomyDiffWizard(false);
                  setSourceBrandA('');
                  setSourceBrandB('');
                  setMergedBrandTarget('');
                  setSourceStrainA('');
                  setSourceStrainB('');
                  setMergedStrainTarget('');
                  setSourceStrainToSplit('');
                  setSplitStrainTargetsInput('');
                }}
                className="px-3.5 py-1.5 rounded-[4px] bg-[#a9f2d5] disabled:opacity-40 text-[#032419] text-xs font-extrabold cursor-pointer disabled:cursor-not-allowed transition"
              >
                Commit Changes ({taxonomyDiffPreview.productDiffs.length})
              </button>
              </div>
                </div>
              </div>,
              document.body
            )
          : null)}
    </div>
  );
};
