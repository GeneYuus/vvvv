import React, { useState, useEffect } from 'react';
import type {
  Product,
  DosageLog,
  CustomerTransaction,
  CategoryDefinition,
} from '../types.ts';
import {
  computeProductPricingMath,
  convertQuantityBetweenUnits,
  convertUnitPriceBetweenUnits,
  DEFAULT_PERSONAL_COMMISSION_PCT,
  formatBatchQuantityLabel,
  formatCartFillGramsLabel,
  formatDisplayPaymentDate,
  formatDisplayPaymentDateTime,
  formatQuantityWithUnit,
  getEffectiveCartFillGrams,
  getStrainReserveHolder,
  isCartridgeUnitOrCategory,
  isProductLowStock,
  isProductMixedPersonalReserve,
  isProductPersonal,
  isStrainPersonal,
  isCartridgeCategory,
  normalizeUnitKey,
  resolveTransactionCostBasis,
} from '../utils/apothecaryStore.ts';
import { AutoFitNoteText } from './AutoFitNote.tsx';
import { computeDynamicStrainLabelMetrics } from '../utils/fluentSizing.ts';
import { useContainerWidth } from '../hooks/useContainerWidth.ts';
import { EmptyFractalGlassLattice } from './EmptyFractalGlassLattice.tsx';
import { VoronoiPageHeaderBanner } from './VoronoiPageHeaderBanner.tsx';
import {
  CartridgeStrainExperienceBridge,
  doesLogMatchCartStrain,
  resolveProductStrainPalette,
} from './CartridgeStrainExperienceBridge.tsx';
import {
  Edit2,
  Trash2,
  Scale,
  PlusCircle,
  Star,
  Clock,
  TrendingUp,
  DollarSign,
  Users,
  FileText,
  Check,
  Archive,
  RotateCcw,
  Bell,
  BellOff,
  CheckCircle2,
  Sparkles,
  ChevronUp,
  ChevronDown,
} from 'lucide-react';

interface ProductDetailProps {
  product: Product;
  logs: DosageLog[];
  transactions: CustomerTransaction[];
  categories?: CategoryDefinition[];
  searchQuery?: string;
  searchScope?: string;
  isStrainBoxOpen?: boolean;
  onToggleStrainBox?: (nextOpen: boolean) => void;
  onBack: () => void;
  onEditProduct: (product: Product, focusedStrainId?: string) => void;
  onDeleteProduct: (product: Product) => void;
  onAdjustStock: (product: Product) => void;
  onToggleLowStockWarning?: (product: Product, enabled: boolean) => void;
  onArchiveProduct?: (product: Product) => void;
  onRestoreArchivedProduct?: (product: Product) => void;
  onLogDose: (productId: string, cartStrainId?: string) => void;
  onEditLog: (log: DosageLog) => void;
  onDeleteLog: (log: DosageLog) => void;
  onLogTransaction: (productId: string) => void;
  onEditTransaction: (tx: CustomerTransaction) => void;
  onSettleTransactionBalance?: (transactionId: string) => void;
  onDeleteTransaction: (tx: CustomerTransaction) => void;
  onOpenCustomerDatabase: () => void;
  onEditModeChange?: (isEditing: boolean) => void;
}

export const ProductDetail: React.FC<ProductDetailProps> = ({
  product,
  logs,
  transactions,
  categories = [],
  searchQuery = '',
  searchScope = 'ALL',
  isStrainBoxOpen,
  onToggleStrainBox,
  onBack,
  onEditProduct,
  onDeleteProduct,
  onAdjustStock,
  onToggleLowStockWarning,
  onArchiveProduct,
  onRestoreArchivedProduct,
  onLogDose,
  onEditLog,
  onDeleteLog,
  onLogTransaction,
  onEditTransaction,
  onSettleTransactionBalance,
  onDeleteTransaction,
  onOpenCustomerDatabase,
  onEditModeChange,
}) => {
  const [isEditMode, setIsEditMode] = useState(false);
  const [isHeaderPencilPopoverOpen, setIsHeaderPencilPopoverOpen] = useState(false);
  const [isConfirmingDeleteProduct, setIsConfirmingDeleteProduct] = useState(false);
  const headerPencilPopoverRef = React.useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setIsHeaderPencilPopoverOpen(false);
    setIsConfirmingDeleteProduct(false);
  }, [product.id]);

  useEffect(() => {
    if (!isHeaderPencilPopoverOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        headerPencilPopoverRef.current &&
        !headerPencilPopoverRef.current.contains(event.target as Node)
      ) {
        setIsHeaderPencilPopoverOpen(false);
        setIsConfirmingDeleteProduct(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsHeaderPencilPopoverOpen(false);
        setIsConfirmingDeleteProduct(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isHeaderPencilPopoverOpen]);

  const [isManagingStrains, setIsManagingStrains] = useState(false);
  const [isManagingTransactions, setIsManagingTransactions] = useState(false);

  useEffect(() => {
    setIsEditMode(false);
    setIsManagingStrains(false);
    setIsManagingTransactions(false);
  }, [product.id]);

  useEffect(() => {
    onEditModeChange?.(false);
    return () => {
      onEditModeChange?.(false);
    };
  }, [onEditModeChange]);
  const [selectedStrainFilterId, setSelectedStrainFilterId] =
    useState<string>('ALL');
  const [localStrainBoxOpen, setLocalStrainBoxOpen] = useState<boolean>(true);
  const [expandedStrainMetaIds, setExpandedStrainMetaIds] = useState<
    Record<string, boolean>
  >({});

  const { ref: strainHierarchyRef, width: strainHierarchyWidth } =
    useContainerWidth<HTMLDivElement>(760);
  const detailStrainCols = strainHierarchyWidth >= 680 ? 2 : 1;
  const perStrainCardWidth = Math.max(
    200,
    Math.floor(
      (strainHierarchyWidth - (detailStrainCols === 2 ? 40 : 24)) /
        detailStrainCols
    )
  );
  const detailFilterPillWidth = Math.max(
    180,
    Math.min(360, Math.floor(strainHierarchyWidth * 0.48))
  );

  const effectiveStrainBoxOpen =
    isStrainBoxOpen !== undefined ? isStrainBoxOpen : localStrainBoxOpen;

  const handleToggleStrainBox = (nextOpen: boolean) => {
    setLocalStrainBoxOpen(nextOpen);
    if (!nextOpen) {
      setIsManagingStrains(false);
      setExpandedStrainMetaIds({});
    }
    if (onToggleStrainBox) {
      onToggleStrainBox(nextOpen);
    }
  };

  const isLow = isProductLowStock(product);
  const isCartridge = isCartridgeCategory(product.category);
  const effectiveProductType = (
    product.productSubType ||
    product.cartType ||
    ''
  ).trim();
  const hasCartHierarchy = Boolean(
    effectiveProductType ||
      (product.cartStrains && product.cartStrains.length > 0)
  );
  const lowStockEnabled = product.lowStockWarningEnabled !== false;
  const isSoldOut = (Number(product.stock) || 0) <= 0;
  const normalizedSearch = searchQuery.trim().toLowerCase();

  const sortedLogs = [...logs]
    .filter((l) => {
      if (searchScope === 'SALES' || searchScope === 'PARTIAL_DUE') return false;
      if (
        selectedStrainFilterId !== 'ALL' &&
        product.cartStrains &&
        product.cartStrains.length > 0
      ) {
        const targetStrain = product.cartStrains.find(
          (s) => s.id === selectedStrainFilterId
        );
        if (targetStrain && !doesLogMatchCartStrain(l, targetStrain)) {
          return false;
        }
      }
      if (!normalizedSearch) return true;
      const hay = [
        `${l.amount} ${l.unit}`,
        `${l.rating}/5`,
        l.cartStrainName || '',
        l.notes || '',
        ...(l.tags || []),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(normalizedSearch);
    })
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const sortedTransactions = [...transactions]
    .filter((t) => {
      if (searchScope === 'LOGS') return false;
      const isPartial =
        t.paymentStatus === 'partially_paid' &&
        (Number(t.remainingBalance) || 0) > 0;
      if (searchScope === 'PARTIAL_DUE' && !isPartial) return false;
      if (!normalizedSearch) return true;
      const hay = [
        t.customerName,
        `${t.amount} ${t.unit}`,
        `$${t.totalPrice}`,
        t.customerNotes || '',
        t.paymentStatus,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(normalizedSearch);
    })
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const formatDate = (isoString: string) => {
    try {
      const d = new Date(isoString);
      return (
        d.toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }) +
        ' · ' +
        d.toLocaleTimeString(undefined, {
          hour: '2-digit',
          minute: '2-digit',
        })
      );
    } catch {
      return isoString;
    }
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

  const math = computeProductPricingMath(product);
  const unitLabel = product.unit || 'g';

  const realizedSalesRevenue = sortedTransactions.reduce(
    (acc, t) => acc + t.totalPrice,
    0
  );
  const realizedUnitsSold = sortedTransactions.reduce((acc, t) => {
    const converted =
      t.stockDeductedInProductUnit ??
      convertQuantityBetweenUnits(t.amount, t.unit || unitLabel, unitLabel, product.cartFillGrams).convertedAmount;
    return acc + converted;
  }, 0);

  return (
    <div
      data-edit-mode-scroll-lock="false"
      className="space-y-4 sm:space-y-5"
    >
      {/* Header Strictly Limited to Product Name + Small Edit Pencil Icon (Pass 7 2.A) */}
      <VoronoiPageHeaderBanner
        testId="voronoi-header-product-detail"
        seedOffset={311}
        className="qvault-page-header-horizon pb-2.5 overflow-visible"
      >
        <div className="flex items-center justify-between gap-3 w-full">
          <h1
            data-testid="product-detail-header-title"
            className="text-xl sm:text-3xl font-medium text-white tracking-[0em] truncate"
          >
            {product.name}
          </h1>

          <div ref={headerPencilPopoverRef} className="relative shrink-0 z-30">
            <button
              type="button"
              data-testid="product-detail-header-edit-pencil-btn"
              data-icon-square="true"
              aria-label={`Actions for ${product.name}`}
              aria-expanded={isHeaderPencilPopoverOpen}
              aria-haspopup="menu"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                setIsHeaderPencilPopoverOpen((prev) => {
                  const next = !prev;
                  if (!next) setIsConfirmingDeleteProduct(false);
                  return next;
                });
              }}
              className={`qvault-micro-icon-btn w-10 h-10 sm:w-9 sm:h-9 min-w-[40px] min-h-[40px] sm:min-w-[36px] sm:min-h-[36px] p-0 rounded-[4px] inline-flex items-center justify-center cursor-pointer transition ${
                isHeaderPencilPopoverOpen
                  ? 'qvault-voronoi-header-frosted-cta-btn border-[#22d3ee]/60 text-[#e6fff5] bg-emerald-400/20'
                  : 'qvault-voronoi-header-frosted-btn text-[#a9f2d5] hover:text-white'
              }`}
              title="Edit, Adjust Stock, or Delete Product"
            >
              <Edit2 size={14} strokeWidth={1.75} />
            </button>

            {isHeaderPencilPopoverOpen && (
              <div
                role="menu"
                data-testid="product-detail-edit-pencil-popover"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
                className="qvault-edit-pencil-popover absolute right-0 top-full mt-2 w-56 rounded-[6px] p-1.5 z-50 flex flex-col gap-1"
              >
                <button
                  type="button"
                  role="menuitem"
                  data-testid="product-detail-popover-edit-btn"
                  onClick={() => {
                    setIsHeaderPencilPopoverOpen(false);
                    setIsConfirmingDeleteProduct(false);
                    onEditProduct(product);
                  }}
                  className="w-full px-3 py-2 rounded-[4px] text-left text-xs font-semibold text-[#e6fff5] hover:bg-emerald-400/15 inline-flex items-center gap-2.5 cursor-pointer transition"
                >
                  <Edit2 size={13} className="text-[#a9f2d5] shrink-0" />
                  <span>Edit Product</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  data-testid="product-detail-popover-adjust-stock-btn"
                  onClick={() => {
                    setIsHeaderPencilPopoverOpen(false);
                    setIsConfirmingDeleteProduct(false);
                    onAdjustStock(product);
                  }}
                  className="w-full px-3 py-2 rounded-[4px] text-left text-xs font-semibold text-[#e6fff5] hover:bg-emerald-400/15 inline-flex items-center gap-2.5 cursor-pointer transition"
                >
                  <Scale size={13} className="text-[#22d3ee] shrink-0" />
                  <span>Adjust Stock</span>
                </button>

                {!isConfirmingDeleteProduct ? (
                  <button
                    type="button"
                    role="menuitem"
                    data-testid="product-detail-popover-delete-btn"
                    onClick={() => setIsConfirmingDeleteProduct(true)}
                    className="w-full px-3 py-2 rounded-[4px] text-left text-xs font-semibold text-[#ffb4ab] hover:bg-[#410002]/60 inline-flex items-center gap-2.5 cursor-pointer transition"
                  >
                    <Trash2 size={13} className="text-[#ffb4ab] shrink-0" />
                    <span>Delete Product</span>
                  </button>
                ) : (
                  <div
                    data-testid="product-detail-confirm-delete-prompt"
                    className="p-2.5 rounded-[4px] bg-[#410002]/80 border border-[#93000a] space-y-2 animate-fadeIn"
                  >
                    <p className="text-[11px] font-semibold text-[#ffb4ab] leading-snug">
                      Delete <span className="font-bold text-white">{product.name}</span> permanently?
                    </p>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        data-testid="product-detail-confirm-delete-yes-btn"
                        onClick={() => {
                          setIsHeaderPencilPopoverOpen(false);
                          setIsConfirmingDeleteProduct(false);
                          onDeleteProduct(product);
                        }}
                        className="flex-1 h-7 px-2.5 rounded-[3px] bg-[#93000a] hover:bg-[#b40010] text-white text-[11px] font-bold cursor-pointer transition"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        data-testid="product-detail-confirm-delete-cancel-btn"
                        onClick={() => setIsConfirmingDeleteProduct(false)}
                        className="h-7 px-2.5 rounded-[3px] bg-white/10 hover:bg-white/15 text-[#d8f8ea] text-[11px] font-semibold cursor-pointer transition"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </VoronoiPageHeaderBanner>

      {/* Main Product Overview Card — Single Outer Liquid-Glass Boundary with Restored Metadata Inside Card Body (Pass 7 2.A & 2.B) */}
      <div
        data-glass-tilt="true"
        className="volumetric-liquid-glass-chamber rounded-[6px] p-5 sm:p-6"
      >
        <div className="relative z-10 flex flex-col md:flex-row md:justify-between md:items-start gap-5">
          <div className="flex-1 space-y-3">
            {/* Restored Product Metadata & Inline Low-Stock/Archive Controls Inside Main Card Body (Pass 7 2.A) */}
            <div
              data-testid="detail-card-restored-metadata"
              className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/[0.07]"
            >
              <div className="inline-flex flex-wrap items-center gap-2 text-xs text-[#d8f8ea]">
                <span>{getCategoryIcon(product.category)}</span>
                <span className="font-semibold text-white">
                  {product.category || 'Flower'}
                </span>
                {product.brand && (
                  <span className="text-[#a9f2d5] font-bold">
                    · {product.brand}
                  </span>
                )}
                {effectiveProductType && (
                  <span className="text-[#a9f2d5] font-semibold">
                    · {effectiveProductType}
                  </span>
                )}
                {isCartridgeUnitOrCategory(product.category, product.unit) && (
                  <span
                    data-testid="detail-cart-fill-badge"
                    className="text-[#a9f2d5] font-mono"
                  >
                    · {formatCartFillGramsLabel(getEffectiveCartFillGrams(product))}/cart
                  </span>
                )}
                {!product.brand && product.strainOrigin && (
                  <span
                    data-zero-ellipsis="true"
                    data-strain-word-wrap="whole-word"
                    className="text-[#a9f2d5]"
                  >
                    · {product.strainOrigin}
                  </span>
                )}
                {isProductMixedPersonalReserve(product) && (
                  <span
                    data-testid="detail-mixed-batch-kicker"
                    className="text-amber-300 font-semibold"
                  >
                    · Mixed
                  </span>
                )}
                {isLow && (
                  <span className="text-[#ffb4ab] font-bold">
                    · Low Stock (≤{' '}
                    {formatQuantityWithUnit(product.lowStockThreshold ?? 5.0, unitLabel)})
                  </span>
                )}
              </div>

              <div className="inline-flex flex-wrap items-center gap-2">
                {product.isArchived && onRestoreArchivedProduct ? (
                  <button
                    type="button"
                    data-testid="detail-restore-remaining-stock-btn"
                    onClick={() => onRestoreArchivedProduct(product)}
                    className="h-7 px-2.5 rounded-[3px] bg-emerald-400/15 text-[#e6fff5] hover:bg-emerald-400/25 text-[11px] font-bold inline-flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <RotateCcw size={12} className="text-[#a9f2d5] shrink-0" />
                    <span>
                      Restore Remaining Stock (
                      {formatQuantityWithUnit(
                        parseFloat(Number(product.stock || 0).toFixed(2)),
                        unitLabel
                      )}
                      )
                    </span>
                  </button>
                ) : (
                  isSoldOut &&
                  onArchiveProduct && (
                    <button
                      type="button"
                      onClick={() => onArchiveProduct(product)}
                      data-testid="detail-archive-sold-out-btn"
                      className="h-7 px-2.5 rounded-[3px] bg-white/[0.06] text-[#d8f8ea] hover:text-white text-[11px] font-bold inline-flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <Archive size={12} className="text-[#a9f2d5] shrink-0" />
                      <span>Archive Sold-Out</span>
                    </button>
                  )
                )}
              </div>
            </div>

            {/* Hierarchical Product Type & Specific Strains Breakdown in Experience Viewer (Unboxed Header & Generous 20px-28px Android Card Margins — Pass 17) */}
            {hasCartHierarchy && (
              <div
                ref={strainHierarchyRef}
                data-testid="detail-cart-hierarchy-panel"
                data-no-perimeter-trace="true"
                data-strain-hierarchy-spacing="expanded-desktop-margins"
                data-header-framing="unboxed-above-padded-cards"
                data-zero-ellipsis="true"
                data-strain-cols={detailStrainCols}
                onClick={(e) => e.stopPropagation()}
                className="cart-hierarchy-glass-enter element-silhouette-shade-in pt-4 pb-2 px-2 sm:px-3 w-full max-w-none space-y-4"
              >
                <div className="relative z-20 space-y-4">
                  <div
                    data-testid="detail-product-type-header-row"
                    className="flex flex-wrap items-center justify-between gap-3.5 px-4 sm:px-5 py-3 sm:py-3.5"
                  >
                    <div className="flex items-center gap-3 min-w-0 pl-1">
                      <Sparkles size={13} className="text-[#a9f2d5] shrink-0" />
                      <span className="text-xs font-bold uppercase tracking-wider text-[#a9f2d5]">
                        {isCartridge ? 'Cart Type' : 'Product Type'}:{' '}
                        {effectiveProductType || `${product.category} Batch`}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5 pr-1">
                      {product.cartStrains && product.cartStrains.length > 0 && (
                        <>
                          <span className="text-[11px] font-mono tabular-nums text-[#d8f8ea]">
                            {product.cartStrains.length}{' '}
                            {product.cartStrains.length === 1 ? 'strain' : 'strains'}
                          </span>
                          <button
                            type="button"
                            data-testid="detail-strain-manage-btn"
                            data-icon-only="pencil"
                            title={isManagingStrains ? 'Done managing strains' : 'Manage strains'}
                            aria-label={isManagingStrains ? 'Done managing strains' : 'Manage strains'}
                            onClick={(e) => {
                              e.stopPropagation();
                              setIsManagingStrains((prev) => !prev);
                            }}
                            className={`qvault-micro-icon-btn w-7 h-7 min-w-[28px] min-h-[28px] p-0 rounded-[3px] inline-flex items-center justify-center cursor-pointer transition relative z-30 ${
                              isManagingStrains
                                ? 'bg-[#a9f2d5]/20 text-white border-[#a9f2d5]/60'
                                : 'bg-white/[0.04] text-[#d8f8ea] hover:text-white border-white/15'
                            }`}
                          >
                            {isManagingStrains ? (
                              <Check size={12} className="text-[#a9f2d5] shrink-0" />
                            ) : (
                              <Edit2 size={12} strokeWidth={1.6} className="text-[#a9f2d5] shrink-0" />
                            )}
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        data-testid="detail-strain-hierarchy-collapse-btn"
                        data-active={effectiveStrainBoxOpen ? 'true' : 'false'}
                        aria-expanded={effectiveStrainBoxOpen}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleStrainBox(!effectiveStrainBoxOpen);
                        }}
                        style={{
                          touchAction: 'manipulation',
                          transform: 'none',
                        }}
                        className="ultra-mini-taxonomy-toggle-btn font-mono inline-flex items-center justify-center gap-1 min-h-[28px] px-2.5 py-1 relative z-30 cursor-pointer select-none"
                      >
                        <span>
                          {effectiveStrainBoxOpen ? 'Hide' : 'Show'}
                        </span>
                        {effectiveStrainBoxOpen ? (
                          <ChevronUp size={12} />
                        ) : (
                          <ChevronDown size={12} />
                        )}
                      </button>
                    </div>
                  </div>

                  {effectiveStrainBoxOpen && (
                    <>
                      {product.cartStrains && product.cartStrains.length > 0 && (
                        <div
                          data-testid="detail-cart-strain-card-grid"
                          data-collapsible-body="true"
                          data-collapsed="false"
                          className={`grid gap-3.5 sm:gap-4 pt-1 ${
                            detailStrainCols === 2 ? 'grid-cols-2' : 'grid-cols-1'
                          }`}
                        >
                          {product.cartStrains.map((strain, idx) => {
                            const strainLogs = logs.filter((l) =>
                              doesLogMatchCartStrain(l, strain)
                            );
                            const strainAvg =
                              strainLogs.length > 0
                                ? (
                                    strainLogs.reduce((acc, l) => acc + l.rating, 0) /
                                    strainLogs.length
                                  ).toFixed(1)
                                : null;
                            const isFiltered = selectedStrainFilterId === strain.id;
                            const strainPalette = resolveProductStrainPalette(
                              product,
                              strain
                            );
                            const hasExtraMeta = Boolean(
                              (strain.lineage && strain.lineage.trim()) ||
                                (strain.notes && strain.notes.trim())
                            );
                            const isMetaOpen = Boolean(
                              expandedStrainMetaIds[strain.id]
                            );
                            const strainLabelMetrics =
                              computeDynamicStrainLabelMetrics(
                                strain.name,
                                'detail-card',
                                perStrainCardWidth
                              );

                            return (
                              <div
                                key={strain.id}
                                data-testid="detail-nested-cart-strain-card"
                                data-strain-card-inset="expanded"
                                data-strain-card-android-margin="16px-20px"
                                data-glass-tilt="true"
                                data-strain-color={strainPalette.id}
                                data-strain-accent-hex={strainPalette.accentHex}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedStrainFilterId((prev) =>
                                    prev === strain.id ? 'ALL' : strain.id
                                  );
                                }}
                                style={{
                                  borderLeftWidth: '2.5px',
                                  borderLeftColor: strainPalette.accentHex,
                                }}
                                className={`qvault-frosted-strain-hierarchy-card qvault-nested-3d-glass-card px-6 py-5 sm:px-6 sm:py-5 rounded-[6px] border-l-[3px] transition cursor-pointer space-y-3 min-w-0 ${
                                  isFiltered
                                    ? 'ring-1 ring-[#a9f2d5]/55'
                                    : 'hover:brightness-110'
                                }`}
                              >
                                <div
                                  data-strain-row-alignment="centered"
                                  data-strain-mobile-layout="compact-actions-whole-word-wrap"
                                  className={`flex items-center justify-between gap-x-2.5 gap-y-1.5 min-w-0 ${
                                    perStrainCardWidth >= 380
                                      ? 'flex-nowrap gap-3.5'
                                      : 'flex-wrap'
                                  }`}
                                >
                                  <div className="flex items-center gap-2.5 min-w-0 flex-1 pl-0.5">
                                    <span
                                      data-testid="detail-nested-cart-strain-index"
                                      className="font-mono tabular-nums text-xs font-bold leading-none opacity-85 shrink-0 inline-flex items-center min-w-[22px] pl-0.5"
                                      style={{ color: strainPalette.accentHex }}
                                    >
                                      {idx + 1}.
                                    </span>
                                    <span
                                      data-testid="detail-nested-cart-strain-name"
                                      data-zero-ellipsis="true"
                                      data-strain-word-wrap="whole-word"
                                      data-dynamic-font-px={strainLabelMetrics.fontSizePx}
                                      data-strain-name-color={strainPalette.accentHex}
                                      style={{
                                        color: strainPalette.accentHex,
                                        fontSize: `${strainLabelMetrics.fontSizePx}px`,
                                        lineHeight: strainLabelMetrics.lineHeight,
                                        letterSpacing: `${strainLabelMetrics.letterSpacingEm}em`,
                                        whiteSpace: 'normal',
                                        wordBreak: 'normal',
                                        overflowWrap: 'normal',
                                      }}
                                      className={`font-extrabold min-w-0 flex-1 ${strainPalette.badgeText}`}
                                    >
                                      {strain.name}
                                    </span>
                                  </div>
                                  <div className="flex items-center flex-wrap justify-end gap-1.5 sm:gap-2.5 shrink-0 ml-auto pr-0.5 sm:pr-1">
                                    {(() => {
                                      const strainHolder = getStrainReserveHolder(strain);
                                      if (strainHolder) {
                                        return (
                                          <span
                                            data-testid="detail-strain-reserve-holder"
                                            className="text-[11px] font-semibold text-amber-300 whitespace-nowrap"
                                          >
                                            {strainHolder}
                                          </span>
                                        );
                                      }
                                      if (
                                        isProductMixedPersonalReserve(product) &&
                                        isStrainPersonal(
                                          strain,
                                          isProductPersonal(product)
                                        )
                                      ) {
                                        return (
                                          <span
                                            data-testid="detail-strain-personal-label"
                                            className="text-[10px] font-semibold text-[#a9f2d5]/80 whitespace-nowrap"
                                          >
                                            Personal
                                          </span>
                                        );
                                      }
                                      return null;
                                    })()}
                                    {strainAvg && (
                                      <span className="text-[10px] font-mono tabular-nums font-bold text-amber-300 inline-flex items-center gap-0.5 whitespace-nowrap">
                                        <Star
                                          size={10}
                                          className="fill-amber-300 text-amber-300 shrink-0"
                                        />
                                        {strainAvg} ({strainLogs.length})
                                      </span>
                                    )}
                                    {strain.count !== undefined && (
                                      <span
                                        className={`text-[11px] font-mono tabular-nums font-bold whitespace-nowrap ${strainPalette.badgeText}`}
                                        style={{ color: strainPalette.accentHex }}
                                      >
                                        {strain.count} {strain.unit || unitLabel}
                                      </span>
                                    )}
                                    {hasExtraMeta && (
                                      <button
                                        type="button"
                                        data-testid="detail-strain-meta-toggle-btn"
                                        aria-expanded={isMetaOpen}
                                        onPointerDown={(e) => e.stopPropagation()}
                                        onTouchStart={(e) => e.stopPropagation()}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setExpandedStrainMetaIds((prev) => ({
                                            ...prev,
                                            [strain.id]: !prev[strain.id],
                                          }));
                                        }}
                                        title={
                                          isMetaOpen
                                            ? 'Hide strain notes & lineage'
                                            : 'Show strain notes & lineage'
                                        }
                                        className="qvault-micro-icon-btn px-1.5 h-7 min-h-[28px] text-[10px] font-mono inline-flex items-center gap-0.5 rounded-[3px] relative z-30 shrink-0 cursor-pointer whitespace-nowrap"
                                      >
                                        <span>{isMetaOpen ? 'Hide' : 'Info'}</span>
                                        {isMetaOpen ? (
                                          <ChevronUp size={10} />
                                        ) : (
                                          <ChevronDown size={10} />
                                        )}
                                      </button>
                                    )}
                                    {isManagingStrains && (
                                      <button
                                        type="button"
                                        data-testid="detail-strain-edit-pencil-btn"
                                        data-strain-id={strain.id}
                                        onPointerDown={(e) => e.stopPropagation()}
                                        onTouchStart={(e) => e.stopPropagation()}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          onEditProduct(product, strain.id);
                                        }}
                                        title={`Edit ${strain.name} strain details`}
                                        aria-label={`Edit ${strain.name} strain details`}
                                        className="qvault-micro-icon-btn w-7 h-7 min-w-[28px] min-h-[28px] p-0 inline-flex items-center justify-center rounded-[3px] relative z-30 shrink-0 cursor-pointer animate-fadeIn"
                                      >
                                        <Edit2 size={12} strokeWidth={1.6} />
                                      </button>
                                    )}
                                  </div>
                                </div>
                                {hasExtraMeta && isMetaOpen && (
                                  <div className="pt-1 border-t border-white/10 space-y-1 animate-fadeIn">
                                    {strain.lineage && (
                                      <div className="text-[11px] text-[#d8f8ea]/85">
                                        {strain.lineage}
                                      </div>
                                    )}
                                    {strain.notes && (
                                      <div className="text-[11px] text-[#cbd5e1] whitespace-pre-wrap">
                                        {strain.notes}
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                      {/* Consolidated <CartridgeStrainExperienceBridge into unified strain hierarchy grid */}
                    </>
                  )}
                </div>
              </div>
            )}

            {product.notes && (
              <div className="volumetric-note-well max-w-2xl">
                <AutoFitNoteText
                  text={product.notes}
                  variant="detail"
                  className="text-[#e2e8f0]"
                />
              </div>
            )}

            {((product.creationOptions && product.creationOptions.length > 0) ||
              (product.tags && product.tags.length > 0)) && (
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#a9f2d5]/85">
                {[...(product.creationOptions || []), ...(product.tags || [])]
                  .filter(
                    (val, i, arr) =>
                      arr.findIndex((x) => x.toLowerCase() === val.toLowerCase()) === i
                  )
                  .map((tag, idx) => (
                    <React.Fragment key={tag}>
                      {idx > 0 && (
                        <span aria-hidden="true" className="text-white/25">
                          ·
                        </span>
                      )}
                      <span>#{tag}</span>
                    </React.Fragment>
                  ))}
              </div>
            )}
          </div>

          {/* Compact Current Stock Readout (Strictly Unboxed inside Bordered Product Overview Card; Dose/Sale consolidated at bottom) */}
          <div
            data-testid="detail-stash-actions-unboxed"
            className="flex flex-col justify-center items-start md:items-end shrink-0 min-w-0 sm:min-w-[160px]"
          >
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#d8f8ea]/75">
              In Stash ({formatBatchQuantityLabel(math.batchQuantity, unitLabel, 'Batch')})
            </span>
            <div className="flex items-baseline gap-1.5 font-mono tabular-nums">
              <span
                className={`text-3xl sm:text-4xl font-black ${
                  isLow ? 'text-[#ffb4ab]' : 'text-[#a9f2d5]'
                }`}
              >
                {Number(product.stock).toFixed(1)}
              </span>
              <span className="text-xs font-bold text-[#d8f8ea]">{unitLabel}</span>
            </div>
          </div>
        </div>

        {/* Automatic Batch Paid vs. Per-Unit (1g & 0.5g) Margin Strip */}
        <div className="mt-5 pt-3 grid grid-cols-2 sm:grid-cols-5 gap-3 font-mono tabular-nums">
          <div>
            <span className="text-[10px] font-sans font-bold uppercase tracking-wider text-[#a9f2d5]/65 block">
              Total Batch Paid
            </span>
            <span className="text-sm sm:text-base font-bold text-white">
              {math.totalPurchasePaid > 0
                ? `$${math.totalPurchasePaid.toFixed(2)}`
                : 'Not set'}
            </span>
            <span className="text-[10px] font-sans text-[#d8f8ea]/60 block">
              for {formatQuantityWithUnit(math.batchQuantity, unitLabel)} entered
            </span>
          </div>

          <div>
            <span className="text-[10px] font-sans font-bold uppercase tracking-wider text-[#a9f2d5]/65 block">
              Unit Cost ({formatQuantityWithUnit(1, unitLabel, { singularize: true })} /{' '}
              {formatQuantityWithUnit(0.5, unitLabel)})
            </span>
            <span className="text-sm sm:text-base font-bold text-[#e6fff5]">
              {math.unitCost1g > 0 ? `$${math.unitCost1g.toFixed(2)} / ${unitLabel}` : '—'}
            </span>
            <span className="text-[10px] text-[#d8f8ea]/70 block">
              {formatQuantityWithUnit(0.5, unitLabel)}: ${math.unitCostHalfGram.toFixed(2)}
            </span>
          </div>

          <div>
            <span className="text-[10px] font-sans font-bold uppercase tracking-wider text-[#a9f2d5]/65 block">
              Selling Price ({formatQuantityWithUnit(1, unitLabel, { singularize: true })} /{' '}
              {formatQuantityWithUnit(0.5, unitLabel)})
            </span>
            <span className="text-sm sm:text-base font-bold text-[#a9f2d5]">
              {math.sellPrice1g > 0
                ? `$${math.sellPrice1g.toFixed(2)} / ${unitLabel}`
                : 'Not set'}
            </span>
            <span className="text-[10px] text-[#a9f2d5]/75 block">
              {formatQuantityWithUnit(0.5, unitLabel)}: ${math.sellPriceHalfGram.toFixed(2)}
            </span>
          </div>

          <div>
            <span className="text-[10px] font-sans font-bold uppercase tracking-wider text-[#a9f2d5]/65 block">
              Unit Margin ({formatQuantityWithUnit(1, unitLabel, { singularize: true })} /{' '}
              {formatQuantityWithUnit(0.5, unitLabel)})
            </span>
            <span
              className={`text-sm sm:text-base font-bold flex items-center gap-1 ${
                math.marginPer1g >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              <TrendingUp size={13} />
              {math.sellPrice1g > 0 && math.unitCost1g > 0
                ? `${math.marginPer1g >= 0 ? '+' : '-'}$${Math.abs(
                    math.marginPer1g
                  ).toFixed(2)}`
                : '—'}
            </span>
            <span className="text-[10px] text-[#d8f8ea]/70 block">
              {formatQuantityWithUnit(0.5, unitLabel)}:{' '}
              {math.sellPrice1g > 0 && math.unitCost1g > 0
                ? `${math.marginPerHalfGram >= 0 ? '+' : '-'}$${Math.abs(
                    math.marginPerHalfGram
                  ).toFixed(2)} (${math.markupPct.toFixed(0)}%)`
                : '—'}
            </span>
          </div>

          <div>
            <span className="text-[10px] font-sans font-bold uppercase tracking-wider text-amber-300/80 block">
              Realized Sales
            </span>
            <span className="text-sm sm:text-base font-bold text-emerald-400">
              ${realizedSalesRevenue.toFixed(2)}
            </span>
            <span className="text-[10px] font-sans text-[#d8f8ea]/60 block">
              {formatQuantityWithUnit(realizedUnitsSold.toFixed(1), unitLabel)} sold (
              {sortedTransactions.length} tx)
            </span>
          </div>
        </div>
      </div>

      {/* Conditional Experience History & Customer Transactions (Collapsed Completely When Empty) */}
      {(logs.length > 0 || sortedTransactions.length > 0) && (
        <div
          className={`grid grid-cols-1 ${
            logs.length > 0 && sortedTransactions.length > 0
              ? 'lg:grid-cols-2'
              : ''
          } gap-5`}
        >
          {/* Column 1: Personal Experience & Dosage History (Rendered only when logs.length > 0) */}
          {logs.length > 0 && (
            <div
              data-glass-tilt="true"
              className="volumetric-liquid-glass-chamber p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-white">
                  Experiences ({sortedLogs.length})
                </h3>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {selectedStrainFilterId !== 'ALL' && (
                    <button
                      type="button"
                      onClick={() => setSelectedStrainFilterId('ALL')}
                      className="qvault-micro-icon-btn text-[11px] font-mono px-2 py-1 cursor-pointer"
                    >
                      All
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="detail-history-log-experience-btn"
                    onClick={() =>
                      onLogDose(
                        product.id,
                        selectedStrainFilterId !== 'ALL'
                          ? selectedStrainFilterId
                          : undefined
                      )
                    }
                    className="qvault-card-action-pill h-7 px-2.5 rounded-[3px] bg-emerald-400/15 hover:bg-emerald-400/25 border-[#a9f2d5]/40 text-[#e6fff5] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition"
                  >
                    <PlusCircle size={12} className="text-[#a9f2d5] shrink-0" />
                    <span>Log</span>
                  </button>
                  <button
                    type="button"
                    data-testid="detail-history-manage-logs-btn"
                    data-icon-only="pencil"
                    title={isEditMode ? 'Done managing experiences' : 'Manage experiences'}
                    aria-label={isEditMode ? 'Done managing experiences' : 'Manage experiences'}
                    onClick={() => setIsEditMode((prev) => !prev)}
                    className={`qvault-micro-icon-btn w-7 h-7 min-w-[28px] min-h-[28px] p-0 rounded-[3px] inline-flex items-center justify-center cursor-pointer transition ${
                      isEditMode
                        ? 'bg-[#a9f2d5]/20 text-white border-[#a9f2d5]/60'
                        : 'bg-white/[0.04] text-[#d8f8ea] hover:text-white border-white/15'
                    }`}
                  >
                    {isEditMode ? (
                      <Check size={13} className="text-[#a9f2d5] shrink-0" />
                    ) : (
                      <Edit2 size={13} strokeWidth={1.6} className="text-[#a9f2d5] shrink-0" />
                    )}
                  </button>
                </div>
              </div>

              {/* Strain Filter Strip inside Experience History Column (Color-coded for all multi-strain products) */}
              {product.cartStrains && product.cartStrains.length > 0 && (
                <div
                  data-testid="detail-experience-strain-filter-bar"
                  className="element-silhouette-shade-in flex flex-wrap items-center gap-2.5 pb-1.5 min-w-0"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedStrainFilterId('ALL')}
                    className={`qvault-strain-filter-pill px-5 py-3 rounded-[5px] border text-[11px] font-bold transition cursor-pointer tabular-nums ${
                      selectedStrainFilterId === 'ALL'
                        ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                        : 'bg-[#08130e] text-[#d8f8ea] border-[#dceee8]/22 hover:border-[#a9f2d5]/55'
                    }`}
                  >
                    All ({logs.length})
                  </button>
                  {product.cartStrains.map((strain, idx) => {
                    const countForStrain = logs.filter((l) =>
                      doesLogMatchCartStrain(l, strain)
                    ).length;
                    const isSelected = selectedStrainFilterId === strain.id;
                    const strainPalette = resolveProductStrainPalette(product, strain);
                    const pillLabelMetrics = computeDynamicStrainLabelMetrics(
                      `${strain.name} (${countForStrain})`,
                      'filter-pill',
                      detailFilterPillWidth
                    );
                    return (
                      <button
                        type="button"
                        key={strain.id}
                        data-strain-color={strainPalette.id}
                        data-zero-ellipsis="true"
                        data-active={isSelected ? 'true' : 'false'}
                        onClick={() => setSelectedStrainFilterId(strain.id)}
                        className={`qvault-strain-filter-pill px-5 py-3 rounded-[5px] border text-[11px] font-semibold inline-flex items-center gap-3 min-w-0 max-w-full transition cursor-pointer text-left ${
                          isSelected
                            ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                            : `bg-[#08130e]/90 ${strainPalette.badgeText} ${strainPalette.badgeBorder} hover:border-[#a9f2d5]/60`
                        }`}
                      >
                        <span className="font-mono tabular-nums text-[10px] opacity-85 shrink-0 pl-1">
                          {idx + 1}.
                        </span>
                        <span
                          data-zero-ellipsis="true"
                          data-strain-word-wrap="whole-word"
                          style={{
                            fontSize: `${pillLabelMetrics.fontSizePx}px`,
                            lineHeight: pillLabelMetrics.lineHeight,
                            letterSpacing: `${pillLabelMetrics.letterSpacingEm}em`,
                            whiteSpace: 'normal',
                            wordBreak: 'normal',
                            overflowWrap: 'normal',
                          }}
                          className="pr-0.5 font-bold"
                        >
                          {strain.name} ({countForStrain})
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {sortedLogs.length > 0 && (
                <div className="space-y-2.5">
                  {sortedLogs.map((log) => {
                    const logStrainPalette =
                      log.cartStrainName || log.cartStrainId
                        ? resolveProductStrainPalette(product, log)
                        : null;
                    return (
                      <div
                        key={log.id}
                        data-testid="detail-experience-log-card"
                        data-glass-tilt="true"
                        data-strain-color={logStrainPalette?.id || 'none'}
                        style={
                          logStrainPalette
                            ? {
                                borderLeftWidth: '3px',
                                borderLeftColor: logStrainPalette.accentHex,
                              }
                            : undefined
                        }
                        className={`p-3.5 rounded-[4px] qvault-nested-3d-glass-card ${
                          logStrainPalette ? 'border-l-[3px]' : ''
                        } flex items-start justify-between gap-3`}
                      >
                        <div className="space-y-1 flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            {log.cartStrainName && (
                              <span
                                data-testid="detail-log-cart-strain-badge"
                                data-strain-color={logStrainPalette?.id || 'emerald'}
                                style={
                                  logStrainPalette
                                    ? {
                                        color: logStrainPalette.accentHex,
                                      }
                                    : undefined
                                }
                                className={`text-[11px] font-extrabold tracking-wide ${
                                  logStrainPalette
                                    ? logStrainPalette.badgeText
                                    : 'text-[#a9f2d5]'
                                }`}
                              >
                                {log.cartStrainName}
                              </span>
                            )}
                            {log.includeDose !== false && Number(log.amount) > 0 ? (
                              <>
                                <span className="font-mono tabular-nums font-bold text-white">
                                  {log.amount} {log.unit}
                                </span>
                                {normalizeUnitKey(log.unit) !==
                                  normalizeUnitKey(unitLabel) && (
                                  <span className="font-mono tabular-nums text-[11px] text-[#a9f2d5]/85">
                                    (={' '}
                                    {parseFloat(
                                      (
                                        log.stockDeductedInProductUnit ??
                                        convertQuantityBetweenUnits(
                                          log.amount,
                                          log.unit,
                                          unitLabel,
                                          product.cartFillGrams
                                        ).convertedAmount
                                      ).toFixed(3)
                                    )}{' '}
                                    {unitLabel})
                                  </span>
                                )}
                              </>
                            ) : (
                              <span
                                data-testid="detail-log-no-dose-badge"
                                className="font-mono tabular-nums text-[11px] text-[#A9F2D5]/85"
                              >
                                No Dose
                              </span>
                            )}
                            <span aria-hidden="true" className="text-white/25">
                              ·
                            </span>
                            <span className="text-amber-300 font-bold flex items-center gap-0.5">
                              <Star
                                size={11}
                                className="fill-amber-300 text-amber-300"
                              />
                              {log.rating}/5
                            </span>
                            <span aria-hidden="true" className="text-white/25">
                              ·
                            </span>
                            <span className="qvault-date-log-badge px-2.5 py-0.5 text-[11px] text-[#d8f8ea]/85 font-mono">
                              <Clock size={11} className="text-[#a9f2d5] shrink-0" />
                              <span>{formatDate(log.date)}</span>
                            </span>
                          </div>
                          {log.notes && (
                            <AutoFitNoteText
                              text={log.notes}
                              variant="detail"
                              className="text-[#e6fff5] pt-0.5"
                            />
                          )}
                          {log.tags && log.tags.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#a9f2d5]/80">
                              {log.tags.map((t, i) => (
                                <React.Fragment key={t}>
                                  {i > 0 && <span aria-hidden="true">·</span>}
                                  <span>#{t}</span>
                                </React.Fragment>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Per-row Edit & Delete icons revealed only when Manage pencil icon (isEditMode) is active */}
                        {isEditMode && (
                          <div
                            data-testid="detail-log-manage-actions"
                            className="flex items-center gap-1.5 shrink-0 animate-fadeIn"
                          >
                            <button
                              type="button"
                              data-testid="detail-log-edit-btn"
                              onClick={() => onEditLog(log)}
                              title="Edit experience"
                              aria-label="Edit experience log"
                              className="qvault-micro-icon-btn w-7 h-7 min-w-[28px] min-h-[28px] p-0 rounded-[3px] inline-flex items-center justify-center text-xs cursor-pointer"
                            >
                              <Edit2 size={13} strokeWidth={1.6} />
                            </button>
                            <button
                              type="button"
                              data-testid="detail-log-delete-btn"
                              onClick={() => onDeleteLog(log)}
                              title="Delete log"
                              aria-label="Delete experience log"
                              className="qvault-micro-icon-danger-btn w-7 h-7 min-w-[28px] min-h-[28px] p-0 rounded-[3px] inline-flex items-center justify-center text-xs cursor-pointer"
                            >
                              <Trash2 size={13} strokeWidth={1.6} />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Column 2: Customer Transactions & Custom Pricing (Rendered only when sortedTransactions.length > 0) */}
          {sortedTransactions.length > 0 && (
            <div
              data-glass-tilt="true"
              className="volumetric-liquid-glass-chamber p-5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">
                  Transactions ({sortedTransactions.length})
                </h3>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onOpenCustomerDatabase}
                    className="ultra-mini-taxonomy-toggle-btn !normal-case !tracking-normal !text-[11px] !font-semibold !px-2.5 !py-1 !h-auto text-[#d8f8ea] hover:text-white flex items-center gap-1 cursor-pointer"
                  >
                    <Users size={12} /> Clients
                  </button>
                  <button
                    type="button"
                    data-testid="detail-transactions-manage-btn"
                    data-icon-only="pencil"
                    title={isManagingTransactions ? 'Done managing transactions' : 'Manage transactions'}
                    aria-label={isManagingTransactions ? 'Done managing transactions' : 'Manage transactions'}
                    onClick={() => setIsManagingTransactions((prev) => !prev)}
                    className={`qvault-micro-icon-btn w-7 h-7 min-w-[28px] min-h-[28px] p-0 rounded-[3px] inline-flex items-center justify-center cursor-pointer transition ${
                      isManagingTransactions
                        ? 'bg-[#a9f2d5]/20 text-white border-[#a9f2d5]/60'
                        : 'bg-white/[0.04] text-[#d8f8ea] hover:text-white border-white/15'
                    }`}
                  >
                    {isManagingTransactions ? (
                      <Check size={13} className="text-[#a9f2d5] shrink-0" />
                    ) : (
                      <Edit2 size={13} strokeWidth={1.6} className="text-[#a9f2d5] shrink-0" />
                    )}
                  </button>
                </div>
              </div>

              <div className="space-y-2.5">
                {sortedTransactions.map((tx) => {
                  const txUnit = tx.unit || unitLabel;
                  const resolvedCost = resolveTransactionCostBasis(tx, product);
                  const unitCost = resolvedCost.unitCostInTxUnit;
                  const costBasis = resolvedCost.totalCostBasis;
                  const isUnitDiff =
                    normalizeUnitKey(txUnit) !== normalizeUnitKey(unitLabel);
                  const convertedTxQty =
                    tx.stockDeductedInProductUnit ??
                    resolvedCost.amountInProductUnit;

                  const isPartial =
                    tx.paymentStatus === 'partially_paid' &&
                    (Number(tx.remainingBalance) || 0) > 0;
                  const feeAmt = Number(tx.partialPaymentFeeAmount) || 0;
                  const feePct =
                    tx.partialPaymentFeePct !== undefined
                      ? Number(tx.partialPaymentFeePct)
                      : 5;
                  const txWhatIMake = resolvedCost.netProfit;
                  const txStrainPalette =
                    tx.cartStrainName || tx.cartStrainId
                      ? resolveProductStrainPalette(product, {
                          cartStrainId: tx.cartStrainId,
                          cartStrainName: tx.cartStrainName,
                        })
                      : null;

                  return (
                    <div
                      key={tx.id}
                      data-testid="detail-transaction-card"
                      data-glass-tilt="true"
                      className="p-3.5 rounded-[4px] qvault-nested-3d-glass-card flex items-start justify-between gap-3"
                    >
                      <div className="space-y-1 flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums">
                          <span className="font-sans font-bold text-[#e6fff5]">
                            {tx.customerName}
                          </span>
                          {tx.cartStrainName && (
                            <span
                              data-testid="detail-tx-cart-strain-badge"
                              style={
                                txStrainPalette
                                  ? {
                                      color: txStrainPalette.accentHex,
                                    }
                                  : undefined
                              }
                              className={`font-sans text-[11px] font-extrabold tracking-wide ${
                                txStrainPalette
                                  ? txStrainPalette.badgeText
                                  : 'text-[#a9f2d5]'
                              }`}
                            >
                              {tx.cartStrainName}
                            </span>
                          )}
                          <span aria-hidden="true" className="text-white/25">
                            ·
                          </span>
                          <span className="font-bold text-[#e6fff5]">
                            ${tx.totalPrice.toFixed(2)}
                          </span>
                          <span className="text-[#a9f2d5]">
                            ({tx.amount} {txUnit}
                            {isUnitDiff
                              ? ` = ${parseFloat(convertedTxQty.toFixed(3))} ${unitLabel}`
                              : ''}{' '}
                            @ ${tx.unitPrice.toFixed(2)}/{txUnit})
                          </span>
                          <span
                            className={`text-[10px] font-bold uppercase tracking-wider ${
                              isPartial
                                ? 'text-amber-300'
                                : 'text-[#a9f2d5]'
                            }`}
                          >
                            {isPartial
                              ? `Partial (Due $${Number(tx.remainingBalance).toFixed(2)}${feeAmt > 0 ? ` · +${feePct}% Fee` : ''})`
                              : 'Paid'}
                          </span>
                          <span className="text-[#a9f2d5]">
                            What Was Paid:{' '}
                            <strong className="text-[#e6fff5]">
                              ${costBasis.toFixed(2)}
                            </strong>
                          </span>
                          <span
                            className={`font-bold ${
                              txWhatIMake >= 0 ? 'text-[#a9f2d5]' : 'text-rose-400'
                            }`}
                          >
                            What I Make:{' '}
                            <strong className="text-[#e6fff5]">
                              {txWhatIMake >= 0
                                ? `+$${txWhatIMake.toFixed(2)}`
                                : `-$${Math.abs(txWhatIMake).toFixed(2)}`}
                            </strong>
                          </span>
                        </div>
                        <div className="pt-0.5 text-[11px] text-[#d8f8ea]/85 flex flex-wrap items-center gap-2 font-mono">
                          <span className="qvault-date-log-badge px-2.5 py-0.5">
                            <Clock size={11} className="text-[#a9f2d5] shrink-0" />
                            <span>
                              {formatDisplayPaymentDate(
                                tx.paymentDateFormatted || tx.date
                              )}
                            </span>
                          </span>
                          {!isPartial && (
                            <span
                              data-testid="payment-settled-time-badge"
                              className="qvault-date-log-badge px-2.5 py-0.5 text-[#a9f2d5]"
                            >
                              <Clock size={11} className="text-[#a9f2d5] shrink-0" />
                              <span>
                                Settled:{' '}
                                {tx.settledDateFormatted ||
                                  formatDisplayPaymentDateTime(
                                    tx.settledAt || tx.date
                                  )}
                              </span>
                            </span>
                          )}
                        </div>
                        {tx.customerNotes && (
                          <AutoFitNoteText
                            text={tx.customerNotes}
                            variant="detail"
                            prefixNode={
                              <FileText size={11} className="text-amber-300 shrink-0" />
                            }
                            className="text-[#e6fff5] pt-0.5"
                          />
                        )}
                      </div>

                      {/* Tier 3 Inline Micro-Utilities: per-row Edit & Delete revealed only when Manage pencil icon is toggled on */}
                      {(isPartial && onSettleTransactionBalance) ||
                      isEditMode ||
                      isManagingTransactions ? (
                        <div className="flex items-center gap-1.5 shrink-0">
                          {isPartial && onSettleTransactionBalance && (
                            <button
                              type="button"
                              onClick={() => onSettleTransactionBalance(tx.id)}
                              className="h-7 min-h-[28px] px-2 rounded-[3px] bg-emerald-400/20 border border-emerald-400/50 text-[#e6fff5] font-bold text-[11px] inline-flex items-center gap-1 hover:bg-emerald-400 hover:text-emerald-950 cursor-pointer transition"
                              title="Settle remaining partial balance"
                            >
                              <CheckCircle2 size={12} />
                              <span>Settle ${Number(tx.remainingBalance).toFixed(2)}</span>
                            </button>
                          )}
                          {(isEditMode || isManagingTransactions) && (
                            <>
                              <button
                                type="button"
                                data-testid="detail-tx-edit-btn"
                                onClick={() => onEditTransaction(tx)}
                                title="Edit transaction"
                                aria-label={`Edit transaction for ${tx.customerName}`}
                                className="qvault-micro-icon-btn w-7 h-7 min-w-[28px] min-h-[28px] p-0 rounded-[3px] inline-flex items-center justify-center text-xs cursor-pointer animate-fadeIn"
                              >
                                <Edit2 size={13} strokeWidth={1.6} />
                              </button>
                              <button
                                type="button"
                                data-testid="detail-tx-delete-btn"
                                onClick={() => onDeleteTransaction(tx)}
                                title="Delete transaction"
                                aria-label={`Delete transaction for ${tx.customerName}`}
                                className="qvault-micro-icon-danger-btn w-7 h-7 min-w-[28px] min-h-[28px] p-0 rounded-[3px] inline-flex items-center justify-center text-xs cursor-pointer animate-fadeIn"
                              >
                                <Trash2 size={13} strokeWidth={1.6} />
                              </button>
                            </>
                          )}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Unified Bottom Dose & Sale Control Bar (with Strain Selector for multi-strain products) */}
      <div
        data-testid="detail-unified-bottom-action-bar"
        className="pt-2 pb-1 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3"
      >
        {product.cartStrains && product.cartStrains.length > 0 && (
          <div className="flex items-center gap-2 min-w-0 sm:max-w-xs">
            <label
              htmlFor="detail-bottom-strain-selector"
              className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#a9f2d5]/85 whitespace-nowrap"
            >
              Strain:
            </label>
            <select
              id="detail-bottom-strain-selector"
              data-testid="detail-bottom-strain-selector"
              value={selectedStrainFilterId}
              onChange={(e) => setSelectedStrainFilterId(e.target.value)}
              className="flex-1 min-w-[140px] h-9 px-2.5 rounded-[4px] bg-[#06110c] border border-[#a9f2d5]/35 text-xs font-semibold text-[#e6fff5] focus:outline-none focus:border-[#a9f2d5] cursor-pointer"
            >
              <option value="ALL">All / Select in Modal ({product.cartStrains.length})</option>
              {product.cartStrains.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                  {s.count !== undefined ? ` (${s.count} ${s.unit || unitLabel})` : ''}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="flex items-center gap-3 flex-1 sm:justify-end">
          <button
            type="button"
            data-testid="detail-log-dose-btn"
            onClick={() =>
              onLogDose(
                product.id,
                selectedStrainFilterId !== 'ALL' ? selectedStrainFilterId : undefined
              )
            }
            className="flex-1 sm:flex-initial sm:min-w-[168px] qvault-emerald-liquid-cta-btn !min-h-[38px] !py-2 !px-4 text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer whitespace-nowrap"
          >
            <PlusCircle size={14} className="text-[#a9f2d5]" strokeWidth={1.75} />
            <span>Dose</span>
          </button>
          <button
            type="button"
            data-testid="detail-log-tx-btn"
            onClick={() => onLogTransaction(product.id)}
            className="flex-1 sm:flex-initial sm:min-w-[168px] qvault-emerald-liquid-cta-btn !min-h-[38px] !py-2 !px-4 text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer whitespace-nowrap"
          >
            <DollarSign size={14} className="text-[#22d3ee]" strokeWidth={1.75} />
            <span>Sale</span>
          </button>
        </div>
      </div>
    </div>
  );
};
