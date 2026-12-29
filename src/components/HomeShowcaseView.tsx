import React, { useState, useEffect, useRef, useMemo } from 'react';
import type { Product, DosageLog, CategoryDefinition, CustomerTransaction } from '../types.ts';
import type { PlatformDesignMode } from '../utils/platform.ts';
import {
  computeProductPricingMath,
  computeProductStockGaugeRatio,
  formatCartFillGramsLabel,
  formatQuantityWithUnit,
  getEffectiveCartFillGrams,
  isCartridgeUnitOrCategory,
  isProductReserved,
  isProductPersonal,
  isProductMixedPersonalReserve,
  isProductLowStock,
  getProductReserveHolder,
  formatCompactStrainSlotLabel,
  matchesProductSearchAndTaxonomy,
  sortProductsByTaxonomyCriteria,
  type TaxonomySortField,
  type TaxonomySortOption,
} from '../utils/apothecaryStore.ts';
import { MatrixNumber } from './MatrixNumber.tsx';
import { AutoFitNoteText } from './AutoFitNote.tsx';
import { EmptyFractalGlassLattice } from './EmptyFractalGlassLattice.tsx';
import { EmeraldGlassChevron } from './AngularCollapsibleSection.tsx';
import { VoronoiPageHeaderBanner } from './VoronoiPageHeaderBanner.tsx';
import {
  Star,
  Clock,
  Activity,
  Lock,
  Sparkles,
} from 'lucide-react';
import {
  EmeraldGlassDoseDropperSvg,
  EmeraldGlassSaleLedgerSvg,
} from './EmeraldGlassIcons.tsx';

interface HomeShowcaseViewProps {
  products: Product[];
  allProducts?: Product[];
  logs: DosageLog[];
  transactions?: CustomerTransaction[];
  categories: CategoryDefinition[];
  savedBrands?: string[];
  savedCreationOptions?: string[];
  designMode: PlatformDesignMode;
  searchQuery?: string;
  searchScope?: string;
  selectedBrand?: string;
  selectedStrain?: string;
  selectedProductType?: string;
  selectedCreationOption?: string;
  taxonomySort?: TaxonomySortOption;
  expandedStrainProductIds?: Record<string, boolean>;
  onToggleProductStrainBox?: (productId: string, nextOpen?: boolean) => void;
  onResetTaxonomyFilters?: () => void;
  onSearchChange?: (query: string) => void;
  onSelectProduct: (productId: string) => void;
  onLogDose: (productId: string, cartStrainId?: string) => void;
  onLogTransaction?: (productId: string) => void;
  onEditLog: (log: DosageLog) => void;
  onNavigateAllProducts: () => void;
  onOpenStockPdf?: () => void;
  onOpenCategoryManager?: () => void;
}

interface TiltCardProps {
  product: Product;
  logs: DosageLog[];
  transactions?: CustomerTransaction[];
  categories: CategoryDefinition[];
  index?: number;
  isFluent: boolean;
  filterKey: string;
  isStrainBoxOpen?: boolean;
  onToggleStrainBox?: (nextOpen: boolean) => void;
  onSelectProduct: (productId: string) => void;
  onLogDose: (productId: string, cartStrainId?: string) => void;
  onEditLog?: (log: DosageLog) => void;
  onLogTransaction?: (productId: string) => void;
}

const INITIAL_HOME_CARD_WINDOW = 10000;
const HOME_CARD_WINDOW_STEP = 10000;

const KineticTiltProductCard: React.FC<TiltCardProps> = React.memo(({
  product,
  logs: prodLogs,
  transactions: prodTransactions = [],
  categories,
  isFluent: _isFluent,
  filterKey,
  onSelectProduct,
  onLogDose,
  onLogTransaction,
}) => {
  const isReserved = isProductReserved(product);
  const reserveHolder = isReserved ? getProductReserveHolder(product) : null;
  const isMixed = !isReserved && isProductMixedPersonalReserve(product);
  const isPersonal = !isReserved && !isMixed && isProductPersonal(product);

  const avgRating = useMemo(
    () =>
      prodLogs.length > 0
        ? (
            prodLogs.reduce((acc, l) => acc + l.rating, 0) / prodLogs.length
          ).toFixed(1)
        : null,
    [prodLogs]
  );

  const lastLog = useMemo(
    () =>
      prodLogs.length > 0
        ? [...prodLogs].sort(
            (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
          )[0]
        : null,
    [prodLogs]
  );

  const foundCat = categories.find(
    (c) => c.name.toLowerCase() === (product.category || '').toLowerCase()
  );
  const catIcon =
    foundCat?.icon ||
    (product.category === 'Cold Cure'
      ? '🧪'
      : product.category === 'Cartridge'
      ? '🔋'
      : product.category === 'Mushrooms'
      ? '🍄'
      : '🌿');

  const isLow = isProductLowStock(product);
  const { stockScale } = useMemo(
    () => computeProductStockGaugeRatio(product, prodLogs, prodTransactions),
    [product, prodLogs, prodTransactions]
  );

  const math = computeProductPricingMath(product);
  const marginPct =
    math.sellPrice1g > 0 && math.unitCost1g > 0
      ? Math.round(
          ((math.sellPrice1g - math.unitCost1g) / math.sellPrice1g) * 100
        )
      : null;

  const hasCustomNote = Boolean(
    (lastLog?.notes && lastLog.notes.trim()) ||
      (product.notes && product.notes.trim())
  );

  const effectiveProductType = (
    product.productSubType ||
    product.cartType ||
    ''
  ).trim();
  const hasAssignedStrains =
    Array.isArray(product.cartStrains) && product.cartStrains.length > 0;
  const strainSlotSummary = useMemo(() => {
    if (!Array.isArray(product.cartStrains) || product.cartStrains.length === 0) {
      return '';
    }
    const defaultUnit = product.unit || 'g';
    const showExplicitPersonal = isMixed && !isProductPersonal(product);
    return product.cartStrains
      .map((s) =>
        formatCompactStrainSlotLabel(s, defaultUnit, showExplicitPersonal)
      )
      .filter(Boolean)
      .join(' · ');
  }, [product, isMixed]);

  return (
    <div
      data-glass-tilt="true"
      data-testid={
        isReserved ? 'home-reserved-glass-card' : 'home-non-reserved-glass-card'
      }
      data-mixed-batch={isMixed ? 'true' : undefined}
      className={`animate-slideUpFade glass-pane-3d qvault-pure-frosted-home-card relative overflow-hidden p-3.5 sm:p-5 flex flex-col justify-between group border transition ${
        isReserved
          ? 'volumetric-glass-card-amber'
          : 'volumetric-glass-card-emerald'
      }`}
    >
      <div className="relative z-10 space-y-2 sm:space-y-2.5 glass-depth-layer">
        {/* Clean Unboxed Metadata Header with Stark Consignment Attribution */}
        <div className="flex items-center justify-between gap-2 text-xs text-[#d8f8ea]">
          <div className="flex items-center gap-1.5 truncate">
            <span
              className={`font-bold uppercase tracking-wider text-[10px] ${
                isReserved || isMixed ? 'text-amber-300' : 'text-[#a9f2d5]'
              }`}
            >
              {isReserved
                ? `🔒 ${reserveHolder || 'Reserved'}`
                : isMixed
                ? '🌿 Mixed'
                : isPersonal
                ? '🌿 Personal'
                : '✨ Open'}
            </span>
            <span aria-hidden="true" className="text-white/25">
              ·
            </span>
            <span>{catIcon}</span>
            <span className="font-semibold text-white">{product.category}</span>
            {avgRating && (
              <>
                <span aria-hidden="true" className="text-white/25">
                  ·
                </span>
                <span className="text-amber-300 font-bold flex items-center gap-0.5 font-mono tabular-nums">
                  <Star size={11} className="fill-amber-300 text-amber-300" />
                  <MatrixNumber
                    value={avgRating}
                    filterKey={filterKey}
                    durationMs={700}
                  />
                </span>
              </>
            )}
          </div>

          {/* Essential Stock Quantity — kept instant and steady */}
          <span
            className={`font-mono tabular-nums text-xs font-bold ${
              isLow
                ? 'text-[#ffb4ab]'
                : isReserved
                ? 'text-amber-300'
                : 'text-[#a9f2d5]'
            }`}
          >
            {Number(product.stock).toFixed(1)}
            {product.unit || 'g'}
          </span>
        </div>

        {/* Title */}
        <div className="flex items-baseline justify-between gap-2">
          <h3
            onClick={() => onSelectProduct(product.id)}
            className={`font-display text-base sm:text-[17px] font-semibold tracking-tight text-white transition-colors cursor-pointer line-clamp-1 ${
              isReserved
                ? 'group-hover:text-amber-300'
                : 'group-hover:text-[#a9f2d5]'
            }`}
          >
            {product.name}
          </h3>
          {marginPct !== null && (
            <span
              className={`text-[11px] font-mono tabular-nums shrink-0 ${
                isReserved ? 'text-amber-300/90' : 'text-[#a9f2d5]/85'
              }`}
            >
              <MatrixNumber
                value={`${marginPct >= 0 ? '+' : ''}${marginPct}%`}
                filterKey={filterKey}
                durationMs={700}
              />
            </span>
          )}
        </div>

        {/* Clean Unboxed Hierarchical Taxonomy Metadata Line: Brand · Product Type · Cart Fill */}
        {(product.brand ||
          effectiveProductType ||
          isCartridgeUnitOrCategory(product.category, product.unit) ||
          (!hasAssignedStrains && product.strainOrigin)) && (
          <div
            data-testid="home-card-taxonomy-line"
            data-zero-ellipsis="true"
            data-strain-word-wrap="whole-word"
            className="flex flex-wrap items-center gap-1.5 text-xs text-[#d8f8ea]/90"
          >
            {product.brand && (
              <span
                className={`font-bold ${
                  isReserved ? 'text-amber-200' : 'text-[#a9f2d5]'
                }`}
              >
                {product.brand}
              </span>
            )}
            {effectiveProductType && (
              <>
                {product.brand && (
                  <span aria-hidden="true" className="text-white/25">
                    ·
                  </span>
                )}
                <span className="font-medium text-white/90">
                  {effectiveProductType}
                </span>
              </>
            )}
            {isCartridgeUnitOrCategory(product.category, product.unit) && (
              <>
                {(product.brand || effectiveProductType) && (
                  <span aria-hidden="true" className="text-white/25">
                    ·
                  </span>
                )}
                <span
                  data-testid="home-card-cart-fill-label"
                  className="font-mono text-[#a9f2d5]/90"
                >
                  {formatCartFillGramsLabel(getEffectiveCartFillGrams(product))}/cart
                </span>
              </>
            )}
            {!product.brand &&
              !effectiveProductType &&
              !hasAssignedStrains &&
              product.strainOrigin && (
                <span data-zero-ellipsis="true" data-strain-word-wrap="whole-word" className="text-[#d8f8ea]/80">
                  {product.strainOrigin}
                </span>
              )}
          </div>
        )}

        {/* Monochromatic Frosted-Glass Hairline Stock Gauge (Non-Interactive, GPU-Composited scale3d, Zero Tap Max-Out) */}
        <div
          className="pt-0.5 sm:pt-1 pointer-events-none select-none"
          data-testid="home-card-frosted-stock-gauge-track"
          aria-hidden="true"
        >
          <div className="qvault-frosted-stock-gauge-track pointer-events-none select-none">
            <div
              data-testid="home-card-frosted-stock-gauge"
              data-stock-scale={stockScale}
              style={
                {
                  '--stock-scale': stockScale,
                  transform: `translate3d(0, 0, 0) scale3d(${stockScale}, 1, 1)`,
                } as React.CSSProperties
              }
              className={`qvault-frosted-stock-gauge-fill pointer-events-none select-none ${
                isLow
                  ? 'qvault-frosted-stock-gauge-low'
                  : isReserved
                  ? 'qvault-frosted-stock-gauge-reserved'
                  : 'qvault-frosted-stock-gauge-open'
              }`}
            />
          </div>
        </div>

        {/* Conditional Strain Summary in Place of Notes (Zero Extra Inner Borders), with Graceful Fallback to Notes */}
        {hasAssignedStrains && strainSlotSummary ? (
          <div
            data-testid="home-card-volumetric-note-well"
            onClick={() => onSelectProduct(product.id)}
            className="volumetric-note-well cursor-pointer"
          >
            <p
              data-testid="home-card-strain-summary-slot"
              className="text-xs font-mono tabular-nums text-[#E6FFF5]/90 hover:text-[#A9F2D5] transition-colors leading-relaxed py-0.5"
            >
              {strainSlotSummary}
            </p>
          </div>
        ) : (
          hasCustomNote && (
            <div
              data-testid="home-card-volumetric-note-well"
              className="volumetric-note-well"
            >
              <AutoFitNoteText
                text={lastLog?.notes || product.notes}
                fallbackText=""
                italicQuote={Boolean(lastLog?.notes)}
                variant="card"
                maxHeightPx={96}
                className="text-[#cbd5e1] max-sm:min-h-0 sm:min-h-[2.35rem] py-0.5"
              />
            </div>
          )
        )}

        {/* Unboxed Creation Options & Terpene Tags */}
        {((product.creationOptions && product.creationOptions.length > 0) ||
          (product.tags && product.tags.length > 0)) && (
          <div
            className={`flex flex-wrap items-center gap-1.5 text-[11px] pt-0.5 ${
              isReserved ? 'text-amber-200/80' : 'text-[#a9f2d5]/80'
            }`}
          >
            {[
              ...(product.creationOptions || []),
              ...(product.tags || []),
            ]
              .filter(
                (val, i, arr) =>
                  arr.findIndex((x) => x.toLowerCase() === val.toLowerCase()) === i
              )
              .slice(0, 5)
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

      {/* Concise Experience & Settlement Actions — Uniform 36px 3D Frosted Glass Squares */}
      <div className="relative z-10 pt-2.5 mt-2 sm:pt-3 sm:mt-3 flex items-center justify-end gap-1.5">
        <button
          type="button"
          data-testid="home-quick-dose-btn"
          data-action-tone={isReserved ? 'amber-solid' : 'mint-solid'}
          title="Log Dose"
          aria-label="Log Dose"
          onClick={() => onLogDose(product.id)}
          className={`qvault-card-action-btn transition cursor-pointer ${
            isReserved
              ? 'bg-amber-300/95 border-amber-100/60 text-slate-950 hover:brightness-105'
              : 'bg-[#a9f2d5] border-[#a9f2d5] text-[#032419] hover:brightness-105'
          }`}
        >
          <EmeraldGlassDoseDropperSvg className="w-4 h-4 shrink-0" />
        </button>

        {onLogTransaction && (
          <button
            type="button"
            data-testid="home-log-settlement-btn"
            data-action-tone="amber-tinted"
            title="Log Customer Sale or Partial Payment Settlement"
            aria-label="Log Customer Sale or Partial Payment Settlement"
            onClick={() => onLogTransaction(product.id)}
            className="qvault-card-action-btn bg-amber-400/15 hover:bg-amber-400/25 text-amber-200 border-amber-400/35 cursor-pointer transition"
          >
            <EmeraldGlassSaleLedgerSvg className="w-4 h-4 shrink-0" />
          </button>
        )}

        <button
          type="button"
          title="Inspect Item"
          aria-label="Inspect Item"
          onClick={() => onSelectProduct(product.id)}
          className="qvault-card-action-btn bg-white/[0.05] hover:bg-white/12 text-[#a9f2d5] border-[#a9f2d5]/25 cursor-pointer transition"
        >
          <EmeraldGlassChevron direction="right" className="w-4 h-4 shrink-0" />
        </button>
      </div>
    </div>
  );
});

export const HomeShowcaseView: React.FC<HomeShowcaseViewProps> = ({
  products,
  allProducts,
  logs,
  transactions = [],
  categories,
  designMode,
  searchQuery = '',
  searchScope = 'ALL',
  selectedBrand = '',
  selectedStrain = '',
  selectedProductType = '',
  selectedCreationOption = '',
  taxonomySort = 'default',
  expandedStrainProductIds = {},
  onToggleProductStrainBox,
  onResetTaxonomyFilters,
  onSearchChange,
  onSelectProduct,
  onLogDose,
  onLogTransaction,
  onEditLog,
  onNavigateAllProducts,
}) => {
  const isFluent = designMode === 'windows-fluent';
  const surfaceCardClass = isFluent ? 'fluent-mica-surface' : 'm3-tonal-surface';
  void expandedStrainProductIds;
  void onToggleProductStrainBox;

  const activeSearch = searchQuery;
  const handleUpdateSearch = (nextVal: string) => {
    if (onSearchChange) {
      onSearchChange(nextVal);
    }
  };

  const normalizedQuery = activeSearch.trim().toLowerCase();

  const activeTaxonomyFilterCount = [
    selectedBrand,
    selectedStrain,
    selectedProductType,
    selectedCreationOption,
    taxonomySort && taxonomySort !== 'default' ? taxonomySort : '',
  ].filter(Boolean).length;

  const hasActiveTaxonomyFilters = activeTaxonomyFilterCount > 0;

  const handleClearTaxonomyFilters = () => {
    if (onResetTaxonomyFilters) {
      onResetTaxonomyFilters();
    }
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

  const transactionsByProductId = useMemo(() => {
    const map = new Map<string, CustomerTransaction[]>();
    for (let i = 0; i < transactions.length; i++) {
      const tx = transactions[i];
      const existing = map.get(tx.productId);
      if (existing) {
        existing.push(tx);
      } else {
        map.set(tx.productId, [tx]);
      }
    }
    return map;
  }, [transactions]);

  const productLookupList = useMemo(
    () => (allProducts && allProducts.length > 0 ? allProducts : products),
    [allProducts, products]
  );

  const matchingProducts = useMemo(() => {
    const filtered = products.filter((p) => {
      if (p.isArchived) return false;
      if (searchScope === 'OPEN' && isProductReserved(p)) return false;
      if (searchScope === 'RESERVED' && !isProductReserved(p)) return false;
      const prodLogs = logsByProductId.get(p.id) || [];
      if (searchScope === 'LOGS') {
        if (prodLogs.length === 0) return false;
      }

      if (
        !matchesProductSearchAndTaxonomy(
          p,
          {
            searchQuery: activeSearch,
            selectedBrand: selectedBrand || null,
            selectedStrain: selectedStrain || null,
            selectedProductType: selectedProductType || null,
            selectedCreationOption: selectedCreationOption || null,
          },
          prodLogs
        )
      ) {
        // Also check if reserveHolder or log notes matched the raw query
        if (
          normalizedQuery &&
          !selectedBrand &&
          !selectedStrain &&
          !selectedProductType &&
          !selectedCreationOption
        ) {
          const extraHay = [
            getProductReserveHolder(p) || '',
            ...prodLogs.map((l) => l.notes || ''),
          ]
            .join(' ')
            .toLowerCase();
          if (extraHay.includes(normalizedQuery)) {
            return true;
          }
        }
        return false;
      }

      return true;
    });

    if (taxonomySort && taxonomySort !== 'default') {
      return sortProductsByTaxonomyCriteria(filtered, taxonomySort, logs);
    }
    const fallbackSort: TaxonomySortField = 'updatedAt';
    return sortProductsByTaxonomyCriteria(filtered, fallbackSort, 'desc');
  }, [
    products,
    logs,
    logsByProductId,
    activeSearch,
    normalizedQuery,
    searchScope,
    selectedBrand,
    selectedStrain,
    selectedProductType,
    selectedCreationOption,
    taxonomySort,
  ]);

  // Split into Non-Reserved (Open Consignment & Personal) and Reserved (Client Allocations)
  const { nonReservedHomeProducts, reservedHomeProducts } = useMemo(() => {
    const nonRes: Product[] = [];
    const res: Product[] = [];
    matchingProducts.forEach((p) => {
      if (isProductReserved(p)) {
        res.push(p);
      } else {
        nonRes.push(p);
      }
    });
    return {
      nonReservedHomeProducts: nonRes,
      reservedHomeProducts: res,
    };
  }, [matchingProducts]);

  // Viewport-windowed card rendering for 120Hz scrolling on Pixel 9 Pro XL
  const [visibleCardBudget, setVisibleCardBudget] = useState<number>(INITIAL_HOME_CARD_WINDOW);
  const windowSentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setVisibleCardBudget(INITIAL_HOME_CARD_WINDOW);
  }, [
    normalizedQuery,
    searchScope,
    selectedBrand,
    selectedStrain,
    selectedProductType,
    selectedCreationOption,
    taxonomySort,
  ]);

  useEffect(() => {
    const totalCount = nonReservedHomeProducts.length + reservedHomeProducts.length;
    if (visibleCardBudget >= totalCount) return;
    const sentinel = windowSentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === 'undefined') {
      setVisibleCardBudget(totalCount);
      return;
    }
    const scrollRoot =
      sentinel.closest('.qvault-native-fluid-viewport.theme-android-m3') ||
      sentinel.closest('.is-android-apk .qvault-native-fluid-viewport') ||
      null;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisibleCardBudget((prev) => Math.min(totalCount, prev + HOME_CARD_WINDOW_STEP));
        }
      },
      { root: scrollRoot, rootMargin: '480px 0px' }
    );
    io.observe(sentinel);
    return () => io.disconnect();
  }, [visibleCardBudget, nonReservedHomeProducts.length, reservedHomeProducts.length]);

  const windowedNonReservedHomeProducts = useMemo(
    () => nonReservedHomeProducts.slice(0, visibleCardBudget),
    [nonReservedHomeProducts, visibleCardBudget]
  );
  const remainingWindowBudget = Math.max(
    0,
    visibleCardBudget - windowedNonReservedHomeProducts.length
  );
  const windowedReservedHomeProducts = useMemo(
    () => reservedHomeProducts.slice(0, Math.max(INITIAL_HOME_CARD_WINDOW, remainingWindowBudget)),
    [reservedHomeProducts, remainingWindowBudget]
  );

  // Subtle, concise Experience Pulse limited to 5 recent sessions (filtered by top search query if active)
  const recentExperiences = useMemo(() => {
    const baseLogs = !normalizedQuery
      ? logs
      : logs.filter((l) => {
          const prod = productLookupList.find((p) => p.id === l.productId);
          const hay = [
            prod?.name || l.productName || '',
            prod?.brand || '',
            prod?.category || '',
            prod?.productSubType || '',
            prod?.cartType || '',
            l.cartStrainName || '',
            l.notes || '',
            ...(l.tags || []),
          ]
            .join(' ')
            .toLowerCase();
          return hay.includes(normalizedQuery);
        });
    return [...baseLogs]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 5);
  }, [logs, productLookupList, normalizedQuery]);

  const formatRelativeDate = (isoString: string) => {
    try {
      const d = new Date(isoString);
      const diffMs = Date.now() - d.getTime();
      const diffHours = Math.floor(diffMs / 3600000);
      if (diffHours < 1) return 'Just now';
      if (diffHours < 24) return `${diffHours}h ago`;
      const diffDays = Math.floor(diffHours / 24);
      if (diffDays <= 7) return `${diffDays}d ago`;
      return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    } catch {
      return isoString;
    }
  };

  const activeFilterKey = `${normalizedQuery}|${selectedBrand}|${selectedStrain}|${selectedProductType}|${selectedCreationOption}|${taxonomySort}`;

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Concise Nav-Matched Page Header with Animated Polar-Voronoi Terracotta & Ochre Backdrop */}
      <VoronoiPageHeaderBanner
        testId="voronoi-header-stash"
        seedOffset={19}
        className="qvault-page-header-horizon pb-2.5"
      >
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-xl sm:text-2xl font-medium qvault-page-header-frosted-3d tracking-[0em]">
            Stash
          </h1>
          <span className="text-xs font-mono font-semibold text-[#a9f2d5]/80 tabular-nums">
            <MatrixNumber
              value={`${matchingProducts.length}`}
              filterKey={activeFilterKey}
              durationMs={700}
            />{' '}
            active
          </span>
        </div>
      </VoronoiPageHeaderBanner>

      {/* Main Layout: Dual-Section Stash Grid + Conditional Experience Pulse (Collapsed when empty) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
        {/* Stash Grid Column (expands to 12 cols when Experience Pulse is empty) */}
        <div
          className={`${
            recentExperiences.length > 0 ? 'lg:col-span-8' : 'lg:col-span-12'
          } space-y-4 sm:space-y-5`}
        >
          {matchingProducts.length === 0 ? (
            <div
              data-testid="search-no-results-single-plane"
              data-no-glass-tilt="true"
              className="qvault-single-plane-empty-readout p-8 text-center space-y-2.5"
            >
              <EmptyFractalGlassLattice
                variant="empty-state"
                idPrefix="home-empty-stash"
              />
              <p className="text-sm font-semibold text-white">
                {normalizedQuery || hasActiveTaxonomyFilters
                  ? 'No matching products'
                  : 'No products in your stash yet'}
              </p>
              {(normalizedQuery || hasActiveTaxonomyFilters) && (
                <button
                  type="button"
                  data-testid="home-search-no-results-clear-btn"
                  onClick={() => {
                    handleUpdateSearch('');
                    handleClearTaxonomyFilters();
                  }}
                  className="qvault-frameless-inline-action text-xs font-bold text-[#a9f2d5] hover:underline cursor-pointer bg-transparent border-0 p-0"
                >
                  Clear Search
                </button>
              )}
            </div>
          ) : (
            <>
              {/* SECTION I: NON-RESERVED · OPEN CONSIGNMENT & PERSONAL VAULT (Solid #030806 Backdrop Behind Leaf Cards) */}
              {nonReservedHomeProducts.length > 0 && (
                <section
                  data-testid="home-non-reserved-section"
                  data-no-perimeter-trace="true"
                  className="qvault-static-section-backdrop space-y-3 sm:space-y-4"
                >
                  <div className="flex items-center justify-between px-1 pt-0.5 pb-1">
                    <div className="flex items-center gap-2">
                      <Sparkles size={15} className="text-[#a9f2d5]" />
                      <h2 className="font-display text-[13px] sm:text-sm font-semibold text-white tracking-tight">
                        Open Stash
                      </h2>
                    </div>
                    <span className="text-xs font-mono font-medium tabular-nums text-[#a9f2d5]">
                      <MatrixNumber
                        value={`${nonReservedHomeProducts.length}`}
                        filterKey={activeFilterKey}
                        durationMs={700}
                      />{' '}
                      open
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-3.5">
                    {windowedNonReservedHomeProducts.map((product) => (
                      <KineticTiltProductCard
                        key={product.id}
                        product={product}
                        logs={logsByProductId.get(product.id) || []}
                        transactions={transactionsByProductId.get(product.id) || []}
                        categories={categories}
                        isFluent={isFluent}
                        filterKey={activeFilterKey}
                        onSelectProduct={onSelectProduct}
                        onLogDose={onLogDose}
                        onLogTransaction={onLogTransaction}
                      />
                    ))}
                  </div>
                </section>
              )}

              {/* SECTION II: RESERVED · CLIENT CONSIGNMENT ALLOCATIONS (Solid #030806 Backdrop Behind Leaf Cards) */}
              {reservedHomeProducts.length > 0 && (
                <section
                  data-testid="home-reserved-section"
                  data-no-perimeter-trace="true"
                  className="qvault-static-section-backdrop space-y-3 sm:space-y-4"
                >
                  <div className="flex items-center justify-between px-1 pt-0.5 pb-1">
                    <div className="flex items-center gap-2">
                      <Lock size={15} className="text-amber-300" />
                      <h2 className="font-display text-[13px] sm:text-sm font-semibold text-amber-300 tracking-tight">
                        Reserved
                      </h2>
                    </div>
                    <span className="text-xs font-mono font-medium tabular-nums text-amber-300">
                      <MatrixNumber
                        value={`${reservedHomeProducts.length}`}
                        filterKey={activeFilterKey}
                        durationMs={700}
                      />{' '}
                      reserved
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-3.5">
                    {windowedReservedHomeProducts.map((product) => (
                      <KineticTiltProductCard
                        key={product.id}
                        product={product}
                        logs={logsByProductId.get(product.id) || []}
                        transactions={transactionsByProductId.get(product.id) || []}
                        categories={categories}
                        isFluent={isFluent}
                        filterKey={normalizedQuery || 'all'}
                        onSelectProduct={onSelectProduct}
                        onLogDose={onLogDose}
                        onLogTransaction={onLogTransaction}
                      />
                    ))}
                  </div>
                </section>
              )}

              <div
                ref={windowSentinelRef}
                data-testid="viewport-windowed-card-sentinel"
                className="h-1 w-full pointer-events-none"
                aria-hidden="true"
              />
            </>
          )}
        </div>

        {/* Right 4 Columns: Experience Pulse — Frameless Floating Section (Collapsed Completely Until First Entry) */}
        {recentExperiences.length > 0 && (
          <div className="lg:col-span-4">
            <section
              data-testid="home-experience-pulse-chamber"
              data-no-perimeter-trace="true"
              className="qvault-static-section-backdrop space-y-3 relative"
            >
              <div className="flex items-center justify-between px-1 pt-0.5 pb-1 relative z-10">
                <div className="flex items-center gap-1.5">
                  <Activity size={13} className="text-[#a9f2d5]" />
                  <h2 className="text-xs sm:text-sm font-bold text-[#E6FFF5] uppercase tracking-wider">
                    Experience Pulse
                  </h2>
                </div>
                <span className="text-xs text-[#a9f2d5] font-mono font-bold tabular-nums">
                  <MatrixNumber
                    value={`${logs.length}`}
                    filterKey={normalizedQuery || 'all'}
                    durationMs={700}
                  />{' '}
                  {logs.length === 1 ? 'log' : 'logs'}
                </span>
              </div>

              <div className="relative z-10 space-y-2">
                <div className="space-y-2">
                  {recentExperiences.map((log) => {
                    const prod = productLookupList.find((p) => p.id === log.productId);
                    const displayProductName =
                      prod?.name || log.productName || 'Unnamed Item';

                    return (
                      <div
                        key={log.id}
                        data-testid={`experience-pulse-row-${log.id}`}
                        className="py-1.5 first:pt-0.5 last:pb-0.5 flex flex-col gap-1 group !border-0 !bg-transparent !shadow-none"
                      >
                        <div className="flex items-center justify-between gap-2 min-w-0 !border-0 !bg-transparent">
                          <div className="flex items-center gap-1.5 min-w-0 truncate !border-0 !bg-transparent">
                            <span
                              role="link"
                              tabIndex={0}
                              data-testid={`experience-pulse-product-name-${log.id}`}
                              onClick={() => prod && onSelectProduct(prod.id)}
                              onKeyDown={(e) => {
                                if ((e.key === 'Enter' || e.key === ' ') && prod) {
                                  e.preventDefault();
                                  onSelectProduct(prod.id);
                                }
                              }}
                              className="text-xs font-semibold text-white hover:text-[#a9f2d5] transition-colors truncate cursor-pointer !border-0 !bg-transparent !p-0 !shadow-none !outline-none focus:outline-none"
                            >
                              {displayProductName}
                            </span>
                            {log.cartStrainName && (
                              <>
                                <span aria-hidden="true" className="text-white/25 text-[10px]">
                                  ·
                                </span>
                                <span
                                  data-testid={`experience-pulse-strain-name-${log.id}`}
                                  className="text-[10px] font-bold font-mono text-[#a9f2d5] shrink-0 !border-0 !bg-transparent !p-0 !shadow-none"
                                >
                                  {log.cartStrainName}
                                </span>
                              </>
                            )}
                            <span aria-hidden="true" className="text-white/20 text-[10px]">
                              ·
                            </span>
                            <span className="font-mono tabular-nums text-[11px] font-semibold text-[#a9f2d5]/90 shrink-0 !border-0 !bg-transparent !p-0 !shadow-none">
                              {log.includeDose !== false && Number(log.amount) > 0
                                ? formatQuantityWithUnit(log.amount, log.unit || 'g')
                                : 'No Dose'}
                            </span>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 !border-0 !bg-transparent">
                            <span className="text-[10px] text-[#d8f8ea]/65 flex items-center gap-0.5 font-mono tabular-nums !border-0 !bg-transparent !p-0">
                              <Clock size={9} />
                              <MatrixNumber
                                value={formatRelativeDate(log.date)}
                                filterKey={normalizedQuery || 'all'}
                                durationMs={700}
                              />
                            </span>
                            <span className="inline-flex items-center gap-0.5 !p-0 !border-0 !bg-transparent !shadow-none text-[10px] font-mono font-bold text-amber-300 tabular-nums">
                              <Star size={9} className="fill-amber-300 text-amber-300" />
                              <MatrixNumber
                                value={`${log.rating}/5`}
                                filterKey={normalizedQuery || 'all'}
                                durationMs={700}
                              />
                            </span>
                          </div>
                        </div>

                        {log.notes && (
                          <p className="text-[11px] text-[#d8f8ea]/75 line-clamp-1 italic !border-0 !bg-transparent !p-0">
                            "{log.notes}"
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
};
