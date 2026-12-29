import React, { useMemo, useState } from 'react';
import type {
  ApothecaryState,
  Product,
  CustomerTransaction,
  CategoryDefinition,
} from '../types.ts';
import {
  computeProductAllocationSplit,
  computeProductPricingMath,
  isIncludedInCurrentBatchCostBasis,
  resolveTransactionCostBasis,
} from '../utils/apothecaryStore.ts';
import type { PlatformDesignMode } from '../utils/platform.ts';
import { MatrixNumber } from './MatrixNumber.tsx';
import { AngularCollapsibleSection } from './AngularCollapsibleSection.tsx';
import { VoronoiPageHeaderBanner } from './VoronoiPageHeaderBanner.tsx';
import { DesktopVerticalColumnsDashboard } from './DesktopVerticalColumnsDashboard.tsx';
import {
  DollarSign,
  Scale,
  TrendingUp,
  FileSpreadsheet,
  Package,
  BarChart3,
  PieChart,
} from 'lucide-react';

export type ItemBreakdownMetric = 'stock' | 'profit' | 'value' | 'cost';

export interface ItemBreakdownInputRow {
  id: string;
  name: string;
  category: string;
  profitValue: number;
  retailSalesValue: number;
  costBasisValue: number;
  stockQtyValue?: number;
  stockDisplayLabel?: string;
}

export interface ItemBreakdownDonutSlice {
  id: string;
  productId: string | null;
  name: string;
  category: string;
  metricValue: number;
  costBasisValue: number;
  profitValue: number;
  retailSalesValue: number;
  stockQtyValue: number;
  stockDisplayLabel: string;
  sharePct: number;
  startAngleDeg: number;
  endAngleDeg: number;
  sweepDeg: number;
  color: string;
  isOtherAggregate: boolean;
  aggregatedCount: number;
}

export const ITEM_BREAKDOWN_MINERAL_PALETTE = [
  '#10B981', // Vibrant Emerald
  '#A9F2D5', // Ice Mint
  '#22D3EE', // Cyan Refraction
  '#34D399', // Seafoam Crystal
  '#38BDF8', // Sky Mineral
  '#F59E0B', // Warm Botanical Amber
] as const;

export const ITEM_BREAKDOWN_OTHER_COLOR = '#64748B';

function formatCleanMetricNumber(val: number): string {
  if (!Number.isFinite(val) || val <= 0) return '0';
  if (Math.abs(val - Math.round(val)) < 0.005) {
    return String(Math.round(val));
  }
  return parseFloat(val.toFixed(1)).toString();
}

/**
 * Sanitizes cross-tab Spotlight `searchScope` tokens so scopes originating on Home,
 * Products, Buyers, or Settings (`OPEN`, `RESERVED`, `LOGS`, `WITH_RESERVE`, `BALANCE_DUE`,
 * `VIP`, `SECURITY`, `LOW_STOCK`, etc.) never filter out items on Margins.
 */
export function sanitizeMarginsSearchScope(
  rawScope: string | undefined,
  categories: CategoryDefinition[],
  products: Product[]
): string {
  const trimmed = (rawScope || 'ALL').trim();
  if (!trimmed || trimmed.toUpperCase() === 'ALL') return 'ALL';
  const upper = trimmed.toUpperCase();
  if (
    upper === 'HIGH_MARGIN' ||
    upper === 'PARTIAL_DUE' ||
    upper === 'PAID'
  ) {
    return upper;
  }
  const lower = trimmed.toLowerCase();
  const matchesKnownCategory =
    categories.some((c) => c.name.trim().toLowerCase() === lower) ||
    products.some((p) => (p.category || '').trim().toLowerCase() === lower);
  return matchesKnownCategory ? trimmed : 'ALL';
}

export function describeDonutRingArcPath(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  startAngleDeg: number,
  endAngleDeg: number
): string {
  const sweepDeg = Math.max(0, endAngleDeg - startAngleDeg);
  if (sweepDeg <= 0.01) return '';

  // Single-item 100% full annulus without SVG degenerate endpoint seam
  if (sweepDeg >= 359.95) {
    return [
      `M ${cx} ${(cy - outerR).toFixed(2)}`,
      `A ${outerR} ${outerR} 0 1 1 ${cx} ${(cy + outerR).toFixed(2)}`,
      `A ${outerR} ${outerR} 0 1 1 ${cx} ${(cy - outerR).toFixed(2)}`,
      'Z',
      `M ${cx} ${(cy - innerR).toFixed(2)}`,
      `A ${innerR} ${innerR} 0 1 0 ${cx} ${(cy + innerR).toFixed(2)}`,
      `A ${innerR} ${innerR} 0 1 0 ${cx} ${(cy - innerR).toFixed(2)}`,
      'Z',
    ].join(' ');
  }

  const rad0 = (startAngleDeg * Math.PI) / 180;
  const rad1 = (endAngleDeg * Math.PI) / 180;
  const ox0 = cx + outerR * Math.cos(rad0);
  const oy0 = cy + outerR * Math.sin(rad0);
  const ox1 = cx + outerR * Math.cos(rad1);
  const oy1 = cy + outerR * Math.sin(rad1);
  const ix1 = cx + innerR * Math.cos(rad1);
  const iy1 = cy + innerR * Math.sin(rad1);
  const ix0 = cx + innerR * Math.cos(rad0);
  const iy0 = cy + innerR * Math.sin(rad0);
  const largeArc = sweepDeg > 180 ? 1 : 0;

  return [
    `M ${ox0.toFixed(2)} ${oy0.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${ox1.toFixed(2)} ${oy1.toFixed(2)}`,
    `L ${ix1.toFixed(2)} ${iy1.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${ix0.toFixed(2)} ${iy0.toFixed(2)}`,
    'Z',
  ].join(' ');
}

export function buildItemBreakdownDonutSlices(
  rows: ItemBreakdownInputRow[],
  metric: ItemBreakdownMetric,
  maxIndividualSlices = 6
): {
  slices: ItemBreakdownDonutSlice[];
  totalMetricValue: number;
  positiveItemCount: number;
} {
  const getMetricVal = (r: ItemBreakdownInputRow): number => {
    const raw =
      metric === 'stock'
        ? r.stockQtyValue ?? 0
        : metric === 'profit'
        ? r.profitValue
        : metric === 'value'
        ? r.retailSalesValue
        : r.costBasisValue;
    return Number.isFinite(raw) ? Math.max(0, raw) : 0;
  };

  const positiveRows = rows
    .map((r) => ({ row: r, val: getMetricVal(r) }))
    .filter((entry) => entry.val > 0.004)
    .sort((a, b) => b.val - a.val);

  const totalMetricValue = positiveRows.reduce((acc, e) => acc + e.val, 0);
  if (positiveRows.length === 0 || totalMetricValue <= 0) {
    return { slices: [], totalMetricValue: 0, positiveItemCount: 0 };
  }

  const shouldRollupOther = positiveRows.length > maxIndividualSlices + 1;
  const headEntries = shouldRollupOther
    ? positiveRows.slice(0, maxIndividualSlices)
    : positiveRows.slice(0, maxIndividualSlices + 1);
  const tailEntries = shouldRollupOther
    ? positiveRows.slice(maxIndividualSlices)
    : [];

  const rawGroups: Array<{
    id: string;
    productId: string | null;
    name: string;
    category: string;
    metricValue: number;
    costBasisValue: number;
    profitValue: number;
    retailSalesValue: number;
    stockQtyValue: number;
    stockDisplayLabel: string;
    color: string;
    isOtherAggregate: boolean;
    aggregatedCount: number;
  }> = headEntries.map((entry, idx) => {
    const rawStockVal = Math.max(0, entry.row.stockQtyValue ?? 0);
    return {
      id: entry.row.id,
      productId: entry.row.id,
      name: entry.row.name,
      category: entry.row.category,
      metricValue: entry.val,
      costBasisValue: Math.max(0, entry.row.costBasisValue),
      profitValue: entry.row.profitValue,
      retailSalesValue: Math.max(0, entry.row.retailSalesValue),
      stockQtyValue: rawStockVal,
      stockDisplayLabel:
        entry.row.stockDisplayLabel ||
        `${formatCleanMetricNumber(rawStockVal)} g`,
      color:
        ITEM_BREAKDOWN_MINERAL_PALETTE[
          idx % ITEM_BREAKDOWN_MINERAL_PALETTE.length
        ],
      isOtherAggregate: false,
      aggregatedCount: 1,
    };
  });

  if (tailEntries.length > 0) {
    const tailStockSum = tailEntries.reduce(
      (s, e) => s + Math.max(0, e.row.stockQtyValue ?? 0),
      0
    );
    rawGroups.push({
      id: '__other_items__',
      productId: null,
      name: `Other Items (${tailEntries.length})`,
      category: `${tailEntries.length} Batches`,
      metricValue: tailEntries.reduce((s, e) => s + e.val, 0),
      costBasisValue: tailEntries.reduce(
        (s, e) => s + Math.max(0, e.row.costBasisValue),
        0
      ),
      profitValue: tailEntries.reduce((s, e) => s + e.row.profitValue, 0),
      retailSalesValue: tailEntries.reduce(
        (s, e) => s + Math.max(0, e.row.retailSalesValue),
        0
      ),
      stockQtyValue: tailStockSum,
      stockDisplayLabel: `${formatCleanMetricNumber(tailStockSum)} g`,
      color: ITEM_BREAKDOWN_OTHER_COLOR,
      isOtherAggregate: true,
      aggregatedCount: tailEntries.length,
    });
  }

  let cursorDeg = -90;
  const slices: ItemBreakdownDonutSlice[] = rawGroups.map((g, idx) => {
    const shareRatio = g.metricValue / totalMetricValue;
    const sweepDeg =
      idx === rawGroups.length - 1
        ? Math.max(0, 270 - cursorDeg)
        : Math.max(2.5, shareRatio * 360);
    const startAngleDeg = cursorDeg;
    const endAngleDeg = Math.min(270, cursorDeg + sweepDeg);
    cursorDeg = endAngleDeg;

    return {
      ...g,
      sharePct: shareRatio * 100,
      startAngleDeg,
      endAngleDeg,
      sweepDeg: Math.max(0, endAngleDeg - startAngleDeg),
    };
  });

  return {
    slices,
    totalMetricValue: parseFloat(totalMetricValue.toFixed(2)),
    positiveItemCount: positiveRows.length,
  };
}

export interface ReconciledMarginsCashflow {
  paidTotal: number;
  activeStockCost: number;
  soldCostBasis: number;
  compReserveCostBasis: number;
  compReserveCount: number;
  personalBatchPaid: number;
  stockValueTotal: number;
  sellableStockCost: number;
  unrealizedStockProfit: number;
  realizedSalesProfit: number;
  profitTotal: number;
  overallMarginPercent: number;
  cashInTotal: number;
  remainingBalanceDue: number;
  partialFeesTotal: number;
  totalOrderValueWithFees: number;
  realizedSalesMarginPercent: number;
}

export function computeReconciledMarginsCashflow(input: {
  sellableBatchPaid: number;
  personalBatchPaid: number;
  sellableStockCost: number;
  personalStockCost: number;
  includePersonalInCostBasis: boolean;
  totalRetailValuation: number;
  collectedCash: number;
  remainingBalanceDue: number;
  partialFeesTotal: number;
  soldCostBasisTotal: number;
  totalOrderValueWithFees: number;
  compReserveCostBasisTotal?: number;
  compReserveCount?: number;
  paidSoldCostBasisTotal?: number;
  paidOrderValueWithFees?: number;
}): ReconciledMarginsCashflow {
  const paidTotal = input.includePersonalInCostBasis
    ? input.sellableBatchPaid + input.personalBatchPaid
    : input.sellableBatchPaid;
  const activeStockCost = input.includePersonalInCostBasis
    ? input.sellableStockCost + input.personalStockCost
    : input.sellableStockCost;
  const unrealizedStockProfit =
    input.totalRetailValuation - input.sellableStockCost;

  // Comp / Free Reserves keep exact unit cost basis inside soldCostBasis & paidTotal,
  // while paid retail margin percentages compute strictly over paid retail transactions.
  const compReserveCostBasis = Math.max(0, input.compReserveCostBasisTotal ?? 0);
  const compReserveCount = Math.max(0, input.compReserveCount ?? 0);
  const paidSoldCostBasis =
    input.paidSoldCostBasisTotal !== undefined
      ? Math.max(0, input.paidSoldCostBasisTotal)
      : Math.max(0, input.soldCostBasisTotal - compReserveCostBasis);
  const paidOrderValue =
    input.paidOrderValueWithFees !== undefined
      ? Math.max(0, input.paidOrderValueWithFees)
      : input.totalOrderValueWithFees;

  const realizedSalesProfit =
    input.totalOrderValueWithFees - input.soldCostBasisTotal;
  const paidRealizedSalesProfit = paidOrderValue - paidSoldCostBasis;
  const profitTotal = unrealizedStockProfit + realizedSalesProfit;

  // Always compute sellable margin % against the matching paid sellable cost basis
  // so Personal Use outlay and $0.00 Comp Reserves never corrupt paid retail margin percentages.
  const sellablePaidMarginDenominator =
    input.sellableStockCost + paidSoldCostBasis;
  const sellablePaidMarginNumerator =
    unrealizedStockProfit + paidRealizedSalesProfit;
  const overallMarginPercent =
    sellablePaidMarginDenominator > 0.005
      ? (sellablePaidMarginNumerator / sellablePaidMarginDenominator) * 100
      : 0;
  const realizedSalesMarginPercent =
    paidSoldCostBasis > 0.005
      ? (paidRealizedSalesProfit / paidSoldCostBasis) * 100
      : 0;

  return {
    paidTotal: parseFloat(paidTotal.toFixed(2)),
    activeStockCost: parseFloat(activeStockCost.toFixed(2)),
    soldCostBasis: parseFloat(input.soldCostBasisTotal.toFixed(2)),
    compReserveCostBasis: parseFloat(compReserveCostBasis.toFixed(2)),
    compReserveCount,
    personalBatchPaid: parseFloat(input.personalBatchPaid.toFixed(2)),
    stockValueTotal: parseFloat(input.totalRetailValuation.toFixed(2)),
    sellableStockCost: parseFloat(input.sellableStockCost.toFixed(2)),
    unrealizedStockProfit: parseFloat(unrealizedStockProfit.toFixed(2)),
    realizedSalesProfit: parseFloat(realizedSalesProfit.toFixed(2)),
    profitTotal: parseFloat(profitTotal.toFixed(2)),
    overallMarginPercent: parseFloat(overallMarginPercent.toFixed(1)),
    cashInTotal: parseFloat(input.collectedCash.toFixed(2)),
    remainingBalanceDue: parseFloat(input.remainingBalanceDue.toFixed(2)),
    partialFeesTotal: parseFloat(input.partialFeesTotal.toFixed(2)),
    totalOrderValueWithFees: parseFloat(input.totalOrderValueWithFees.toFixed(2)),
    realizedSalesMarginPercent: parseFloat(realizedSalesMarginPercent.toFixed(1)),
  };
}

interface MarginsViewProps {
  state: ApothecaryState;
  designMode: PlatformDesignMode;
  searchQuery?: string;
  searchScope?: string;
  onExportCsv: () => void;
  onSelectProduct: (productId: string) => void;
  onEditTransaction?: (tx: CustomerTransaction) => void;
  onSettleTransactionBalance?: (transactionId: string) => void;
  onUpdateTransactionLateFeePct?: (transactionId: string, newFeePct: number) => void;
}

export const MarginsView: React.FC<MarginsViewProps> = ({
  state,
  designMode,
  searchQuery = '',
  searchScope = 'ALL',
  onExportCsv,
  onSelectProduct,
}) => {
  const isFluent = designMode === 'windows-fluent';
  const surfaceCardClass = isFluent ? 'fluent-mica-surface' : 'm3-tonal-surface';
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('ALL');
  // Exclude Personal Use from Cost Basis by default so outlay & margins reflect sellable batches cleanly
  const [includePersonalInCostBasis, setIncludePersonalInCostBasis] = useState<boolean>(false);
  // Default Stock Breakdown Donut Ring to 'stock' (Stock Qty) so every in-stock item appears immediately
  const [breakdownMetric, setBreakdownMetric] = useState<ItemBreakdownMetric>('stock');
  const [activeSliceId, setActiveSliceId] = useState<string | null>(null);

  const effectiveSearchScope = useMemo(
    () =>
      sanitizeMarginsSearchScope(
        searchScope,
        state.categories,
        state.products
      ),
    [searchScope, state.categories, state.products]
  );

  const productBreakdowns = useMemo(() => {
    return state.products
      .filter((product: Product) => isIncludedInCurrentBatchCostBasis(product))
      .map((product: Product) => {
        const baseMath = computeProductPricingMath(product);
        const split = computeProductAllocationSplit(product);
        const isPersonal = split.isPurePersonal;
        const sellableFraction = split.sellableFraction;
        const personalFraction = split.personalFraction;
        const math = split.isMixed
          ? {
              ...baseMath,
              currentStockRetail: baseMath.currentStockRetail * sellableFraction,
              currentStockProfit: baseMath.currentStockProfit * sellableFraction,
            }
          : baseMath;
        const buyUnit = math.unitCost1g;
        const buyHalfUnit = math.unitCostHalfGram;
        const sellUnit = math.sellPrice1g;
        const sellHalfUnit = math.sellPriceHalfGram;
        // Pure Personal items never contribute to profit; Mixed items contribute proportionally by sellable/reserved strain qty
        const unitProfit = isPersonal ? 0 : math.marginPer1g;
        const halfUnitProfit = isPersonal ? 0 : math.marginPerHalfGram;
        const markupPct = isPersonal ? '0' : math.markupPct.toFixed(0);
        const sellableStockCostPortion = baseMath.currentStockCostBasis * sellableFraction;
        const personalStockCostPortion = baseMath.currentStockCostBasis * personalFraction;
        const sellableBatchPaidPortion = baseMath.totalPurchasePaid * sellableFraction;
        const personalBatchPaidPortion = baseMath.totalPurchasePaid * personalFraction;
        const stockCost = isPersonal ? baseMath.currentStockCostBasis : sellableStockCostPortion;
        const stockRetail = isPersonal ? 0 : math.currentStockRetail;
        const stockProfit = isPersonal ? 0 : math.currentStockProfit;

        const productTxs = state.transactions.filter((t) => t.productId === product.id);
        const realizedSales = productTxs.reduce((sum, t) => sum + (t.totalPrice || 0), 0);
        const soldUnits = productTxs.reduce(
          (sum, t) => sum + resolveTransactionCostBasis(t, product).amountInProductUnit,
          0
        );
        const realizedProfit = isPersonal
          ? 0
          : productTxs.reduce((sum, t) => {
              return sum + resolveTransactionCostBasis(t, product).netProfit;
            }, 0);

        const rawCurrentStock = Math.max(0, Number(product.stock) || 0);
        const unitStr = (product.unit || 'g').trim() || 'g';
        const normalizedStockGrams =
          baseMath.currentStockNetWeightGrams > 0
            ? baseMath.currentStockNetWeightGrams
            : rawCurrentStock;

        return {
          product,
          math,
          split,
          isPersonal,
          buyUnit,
          buyHalfUnit,
          sellUnit,
          sellHalfUnit,
          unitProfit,
          halfUnitProfit,
          markupPct,
          stockCost,
          sellableStockCostPortion,
          personalStockCostPortion,
          sellableBatchPaidPortion,
          personalBatchPaidPortion,
          stockRetail,
          stockProfit,
          realizedSales,
          soldUnits,
          realizedProfit,
          txCount: productTxs.length,
          rawCurrentStock,
          unitStr,
          normalizedStockGrams,
          stockDisplayLabel: `${formatCleanMetricNumber(rawCurrentStock)} ${unitStr}`,
        };
      });
  }, [state.products, state.transactions]);

  const normalizedSearch = searchQuery.trim().toLowerCase();

  const matchesCategoryAndSearch = useMemo(() => {
    return (product: Product, markupPctStr?: string): boolean => {
      if (
        selectedCategoryFilter !== 'ALL' &&
        (product.category || '').toLowerCase() !==
          selectedCategoryFilter.toLowerCase()
      ) {
        return false;
      }

      if (effectiveSearchScope === 'HIGH_MARGIN') {
        const sp = computeProductAllocationSplit(product);
        const m = computeProductPricingMath(product);
        if (sp.isPurePersonal || (m.markupPct < 30 && m.marginPer1g <= 0)) {
          return false;
        }
      } else if (effectiveSearchScope === 'PARTIAL_DUE') {
        const hasPartial = state.transactions.some(
          (t) =>
            t.productId === product.id &&
            t.paymentStatus === 'partially_paid' &&
            (Number(t.remainingBalance) || 0) > 0
        );
        if (!hasPartial) return false;
      } else if (effectiveSearchScope === 'PAID') {
        const hasPaid = state.transactions.some(
          (t) =>
            t.productId === product.id &&
            (t.paymentStatus === 'paid' ||
              (Number(t.remainingBalance) || 0) <= 0)
        );
        if (!hasPaid) return false;
      } else if (effectiveSearchScope !== 'ALL') {
        if (
          (product.category || '').toLowerCase() !==
          effectiveSearchScope.toLowerCase()
        ) {
          return false;
        }
      }

      if (!normalizedSearch) return true;
      const relatedCustomers = state.transactions
        .filter((t) => t.productId === product.id)
        .map((t) => `${t.customerName} ${t.customerNotes || ''}`)
        .join(' ');
      const hay = [
        product.name,
        product.category,
        product.strainOrigin || '',
        product.notes || '',
        ...(product.tags || []),
        markupPctStr || '',
        relatedCustomers,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(normalizedSearch);
    };
  }, [
    selectedCategoryFilter,
    effectiveSearchScope,
    normalizedSearch,
    state.transactions,
  ]);

  const filteredBreakdowns = useMemo(() => {
    return productBreakdowns.filter((b) =>
      matchesCategoryAndSearch(b.product, `${b.markupPct}%`)
    );
  }, [productBreakdowns, matchesCategoryAndSearch]);

  // Filtered Active vs. Archived Ledger Products (Zero 6-row cap, zero scope-leak disappearance)
  const filteredActiveLedgerProducts = useMemo(
    () =>
      state.products.filter(
        (p) => !p.isArchived && matchesCategoryAndSearch(p)
      ),
    [state.products, matchesCategoryAndSearch]
  );

  const filteredArchivedLedgerProducts = useMemo(
    () =>
      state.products.filter(
        (p) => Boolean(p.isArchived) && matchesCategoryAndSearch(p)
      ),
    [state.products, matchesCategoryAndSearch]
  );

  // Separate Sellable vs. Personal Use breakdowns
  const sellableBreakdowns = useMemo(
    () => filteredBreakdowns.filter((b) => !b.isPersonal),
    [filteredBreakdowns]
  );

  const sellableInStockCount = useMemo(
    () =>
      sellableBreakdowns.filter(
        (b) => !b.product.isArchived && b.rawCurrentStock > 0
      ).length,
    [sellableBreakdowns]
  );

  const filteredTransactions = useMemo(() => {
    return state.transactions.filter((tx) => {
      const prod = state.products.find((p) => p.id === tx.productId);
      // Prior-batch archived products are strictly isolated from current batch margins & cost basis
      if (prod && !isIncludedInCurrentBatchCostBasis(prod)) {
        return false;
      }
      // Pure Personal Use items are excluded from profit/margin calculations; Mixed items include buyer transactions
      if (prod && computeProductAllocationSplit(prod).isPurePersonal) {
        return false;
      }
      if (
        selectedCategoryFilter !== 'ALL' &&
        (prod?.category || '').toLowerCase() !== selectedCategoryFilter.toLowerCase()
      ) {
        return false;
      }
      const isPartial =
        tx.paymentStatus === 'partially_paid' &&
        (Number(tx.remainingBalance) || 0) > 0;
      if (effectiveSearchScope === 'PARTIAL_DUE' && !isPartial) return false;
      if (effectiveSearchScope === 'PAID' && isPartial) return false;

      if (!normalizedSearch) return true;
      const hay = [
        tx.customerName,
        prod?.name || '',
        prod?.category || '',
        tx.customerNotes || '',
        tx.paymentStatus,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(normalizedSearch);
    });
  }, [
    state.transactions,
    state.products,
    selectedCategoryFilter,
    effectiveSearchScope,
    normalizedSearch,
  ]);

  // Sellable vs. Personal Use cost basis figures (prorated across Mixed batches by strain quantity)
  const sellableBatchPaid = useMemo(
    () =>
      filteredBreakdowns.reduce((acc, b) => acc + b.sellableBatchPaidPortion, 0),
    [filteredBreakdowns]
  );

  const personalBatchPaid = useMemo(
    () =>
      filteredBreakdowns.reduce((acc, b) => acc + b.personalBatchPaidPortion, 0),
    [filteredBreakdowns]
  );

  const sellableStockCost = useMemo(
    () =>
      filteredBreakdowns.reduce((acc, b) => acc + b.sellableStockCostPortion, 0),
    [filteredBreakdowns]
  );

  const personalStockCost = useMemo(
    () =>
      filteredBreakdowns.reduce((acc, b) => acc + b.personalStockCostPortion, 0),
    [filteredBreakdowns]
  );

  // Profit and Retail Valuation strictly exclude Personal Use items at all times
  const totalRetailValuation = useMemo(
    () => sellableBreakdowns.reduce((acc, b) => acc + b.stockRetail, 0),
    [sellableBreakdowns]
  );

  const totalTransactions = filteredTransactions.length;

  const matrixFilterKey = `${selectedCategoryFilter}-${includePersonalInCostBasis ? 'incl-personal' : 'sellable-only'}`;

  const cashflow = useMemo(() => {
    let collectedCash = 0;
    let remainingBalanceDue = 0;
    let partialFeesTotal = 0;
    let soldCostBasisTotal = 0;
    let totalOrderValueWithFees = 0;
    let compReserveCostBasisTotal = 0;
    let compReserveCount = 0;
    let paidSoldCostBasisTotal = 0;
    let paidOrderValueWithFees = 0;

    filteredTransactions.forEach((tx) => {
      const isPartial =
        tx.paymentStatus === 'partially_paid' &&
        (Number(tx.remainingBalance) || 0) > 0;
      const paidAmt =
        tx.amountPaid !== undefined && !isNaN(Number(tx.amountPaid))
          ? Number(tx.amountPaid)
          : Number(tx.totalPrice) || 0;
      const remAmt = isPartial ? Math.max(0, Number(tx.remainingBalance) || 0) : 0;
      const feeAmt = Number(tx.partialPaymentFeeAmount) || 0;
      const baseTotal = Number(tx.totalPrice) || 0;

      const prod = state.products.find((p) => p.id === tx.productId);
      const resolvedCost = resolveTransactionCostBasis(tx, prod);
      const txCost = resolvedCost.totalCostBasis;

      collectedCash += paidAmt;
      remainingBalanceDue += remAmt;
      partialFeesTotal += feeAmt;
      soldCostBasisTotal += txCost;
      totalOrderValueWithFees += baseTotal + feeAmt;

      if (resolvedCost.isCompReserve) {
        compReserveCostBasisTotal += txCost;
        compReserveCount += 1;
      } else {
        paidSoldCostBasisTotal += txCost;
        paidOrderValueWithFees += baseTotal + feeAmt;
      }
    });

    return computeReconciledMarginsCashflow({
      sellableBatchPaid,
      personalBatchPaid,
      sellableStockCost,
      personalStockCost,
      includePersonalInCostBasis,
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
    });
  }, [
    filteredTransactions,
    state.products,
    sellableBatchPaid,
    personalBatchPaid,
    sellableStockCost,
    personalStockCost,
    includePersonalInCostBasis,
    totalRetailValuation,
  ]);

  const totalUnrealizedProfit = cashflow.unrealizedStockProfit;

  const categoryBreakdowns = useMemo(() => {
    return state.categories.map((cat) => {
      const allCatItems = productBreakdowns.filter(
        (b) => b.product.category.toLowerCase() === cat.name.toLowerCase()
      );
      const sellableCatItems = allCatItems.filter((b) => !b.isPersonal);
      const sellableCost = allCatItems.reduce(
        (s, i) => s + i.sellableStockCostPortion,
        0
      );
      const personalCost = allCatItems.reduce(
        (s, i) => s + i.personalStockCostPortion,
        0
      );
      const cost = includePersonalInCostBasis
        ? sellableCost + personalCost
        : sellableCost;
      const retail = sellableCatItems.reduce((s, i) => s + i.stockRetail, 0);
      // Profit strictly excludes Personal Use strain share
      const profit = retail - sellableCost;
      const realized = sellableCatItems.reduce((s, i) => s + i.realizedSales, 0);
      return {
        category: cat,
        count: sellableCatItems.length,
        totalCountWithPersonal: allCatItems.length,
        cost,
        retail,
        profit,
        realized,
      };
    });
  }, [state.categories, productBreakdowns, includePersonalInCostBasis]);

  // Top sellable product margin bars for the Cashflow Breakdown visual card (Personal Use always excluded)
  const topProductMarginBars = useMemo(() => {
    return [...sellableBreakdowns]
      .map((item) => {
        const totalCost = Math.max(
          item.stockCost + item.soldUnits * item.buyUnit,
          item.sellableBatchPaidPortion
        );
        const totalProfit = item.stockProfit + item.realizedProfit;
        const totalValue = item.stockRetail + item.realizedSales;
        return {
          id: item.product.id,
          name: item.product.name,
          category: item.product.category,
          stockCost: item.stockCost,
          stockProfit: Math.max(0, item.stockProfit),
          realizedProfit: Math.max(0, item.realizedProfit),
          totalCost,
          totalProfit,
          totalValue: Math.max(totalValue, totalCost + Math.max(0, totalProfit), 1),
          markupPct: item.math.markupPct,
        };
      })
      .filter((b) => b.totalCost > 0 || b.totalProfit > 0 || b.totalValue > 1)
      .sort((a, b) => b.totalProfit - a.totalProfit)
      .slice(0, 5);
  }, [sellableBreakdowns]);

  // Determine whether all active stock items share a single common unit (e.g. all 'g' or all 'carts')
  const stockUnitSummary = useMemo(() => {
    const activeStockItems = filteredBreakdowns.filter(
      (b) => !b.product.isArchived && b.rawCurrentStock > 0
    );
    const uniqueUnits = Array.from(
      new Set(activeStockItems.map((b) => b.unitStr.toLowerCase()))
    );
    const hasUniformUnit = uniqueUnits.length === 1;
    const commonUnitLabel = hasUniformUnit
      ? activeStockItems[0]?.unitStr || 'g'
      : 'g eq.';
    return { hasUniformUnit, commonUnitLabel };
  }, [filteredBreakdowns]);

  // Stock Breakdown Donut Ring Slices (Stock Qty | Value | Cost | Profit)
  const itemBreakdownData = useMemo(() => {
    const sourceItems =
      breakdownMetric === 'stock'
        ? filteredBreakdowns.filter((b) => !b.product.isArchived && b.rawCurrentStock > 0)
        : breakdownMetric === 'cost' && includePersonalInCostBasis
        ? filteredBreakdowns
        : sellableBreakdowns;

    const inputRows: ItemBreakdownInputRow[] = sourceItems.map((item) => {
      const livePlusSoldCost =
        breakdownMetric === 'cost' && includePersonalInCostBasis
          ? item.sellableStockCostPortion +
            item.personalStockCostPortion +
            item.soldUnits * item.buyUnit
          : item.stockCost + item.soldUnits * item.buyUnit;
      const fallbackBatchCost = includePersonalInCostBasis
        ? item.sellableBatchPaidPortion + item.personalBatchPaidPortion
        : item.sellableBatchPaidPortion;
      const itemCostBasis = Math.max(livePlusSoldCost, fallbackBatchCost);

      const itemProfit = item.isPersonal
        ? 0
        : Math.max(0, item.stockProfit) + Math.max(0, item.realizedProfit);
      const itemValue = item.isPersonal
        ? 0
        : Math.max(0, item.stockRetail) + Math.max(0, item.realizedSales);
      const itemStockCompareQty = stockUnitSummary.hasUniformUnit
        ? item.rawCurrentStock
        : item.normalizedStockGrams;

      return {
        id: item.product.id,
        name: item.product.name,
        category: item.product.category,
        profitValue: itemProfit,
        retailSalesValue: itemValue,
        costBasisValue: Math.max(0, itemCostBasis),
        stockQtyValue: Math.max(0, itemStockCompareQty),
        stockDisplayLabel: item.stockDisplayLabel,
      };
    });

    return buildItemBreakdownDonutSlices(inputRows, breakdownMetric, 6);
  }, [
    breakdownMetric,
    includePersonalInCostBasis,
    filteredBreakdowns,
    sellableBreakdowns,
    stockUnitSummary.hasUniformUnit,
  ]);

  const compareMax = Math.max(
    cashflow.paidTotal,
    cashflow.stockValueTotal,
    Math.max(0, cashflow.profitTotal),
    cashflow.cashInTotal,
    1
  );

  // Exact 4-column visual reconciliation matching the 4 top cashflow cards
  const comparisonColumns = [
    {
      id: 'paid',
      label: 'Paid',
      sublabel: includePersonalInCostBasis ? 'All Batches' : 'Sellable',
      value: cashflow.paidTotal,
      color: '#22D3EE',
    },
    {
      id: 'stock-value',
      label: 'Stock Value',
      sublabel: 'On Hand',
      value: cashflow.stockValueTotal,
      color: '#38BDF8',
    },
    {
      id: 'profit',
      label: 'Profit',
      sublabel: `${cashflow.overallMarginPercent.toFixed(1)}% Margin`,
      value: Math.max(0, cashflow.profitTotal),
      signedValue: cashflow.profitTotal,
      color: '#10B981',
    },
    {
      id: 'cash-in',
      label: 'Cash In',
      sublabel: cashflow.remainingBalanceDue > 0.005 ? `$${cashflow.remainingBalanceDue.toFixed(0)} Owed` : 'Collected',
      value: cashflow.cashInTotal,
      color: '#A9F2D5',
    },
  ];

  const activeDonutSlice = useMemo(() => {
    if (!activeSliceId) return null;
    return (
      itemBreakdownData.slices.find((s) => s.id === activeSliceId) || null
    );
  }, [activeSliceId, itemBreakdownData.slices]);

  const formatRingPrimaryValue = (
    slice: ItemBreakdownDonutSlice | null
  ): string => {
    if (breakdownMetric === 'stock') {
      if (slice && !slice.isOtherAggregate) {
        return slice.stockDisplayLabel;
      }
      const val = slice ? slice.metricValue : itemBreakdownData.totalMetricValue;
      return `${formatCleanMetricNumber(val)} ${stockUnitSummary.commonUnitLabel}`;
    }
    const currencyVal = slice
      ? slice.metricValue
      : itemBreakdownData.totalMetricValue;
    return `$${Math.round(currencyVal).toLocaleString()}`;
  };

  const getDonutCenterPrimaryFontClass = (text: string): string => {
    const len = text.trim().length;
    if (len <= 5) return 'text-[19px] sm:text-[21px]';
    if (len <= 7) return 'text-[16px] sm:text-[18px]';
    if (len <= 9) return 'text-[13.5px] sm:text-[15px]';
    return 'text-[11.5px] sm:text-[12.5px]';
  };

  const getDonutCenterSecondaryFontClass = (text: string): string => {
    const len = text.trim().length;
    if (len <= 10) return 'text-[10.5px] sm:text-[11px]';
    if (len <= 14) return 'text-[9.5px] sm:text-[10px]';
    return 'text-[8.5px] sm:text-[9px]';
  };

  const donutCenterDisplay = useMemo(() => {
    const itemCountText = `${itemBreakdownData.positiveItemCount} ${
      itemBreakdownData.positiveItemCount === 1 ? 'item' : 'items'
    }`;
    if (activeDonutSlice) {
      const primary = `${activeDonutSlice.sharePct.toFixed(1)}%`;
      const secondary = formatRingPrimaryValue(activeDonutSlice);
      return {
        primary,
        unitCaption: null as string | null,
        secondary,
      };
    }
    if (breakdownMetric === 'stock') {
      return {
        primary: formatCleanMetricNumber(itemBreakdownData.totalMetricValue),
        unitCaption: stockUnitSummary.commonUnitLabel,
        secondary: itemCountText,
      };
    }
    return {
      primary: `$${Math.round(itemBreakdownData.totalMetricValue).toLocaleString()}`,
      unitCaption: null as string | null,
      secondary: itemCountText,
    };
  }, [
    activeDonutSlice,
    breakdownMetric,
    itemBreakdownData.totalMetricValue,
    itemBreakdownData.positiveItemCount,
    stockUnitSummary.commonUnitLabel,
  ]);

  const formatSignedCompact = (val: number): string =>
    `${val >= 0 ? '+' : '-'}$${Math.abs(val).toFixed(0)}`;

  return (
    <div className="space-y-4 sm:space-y-6 pb-4">
      {/* Aligned Page Header — Flush Left/Right Rail With Cards Below */}
      <VoronoiPageHeaderBanner
        testId="voronoi-header-margins"
        seedOffset={89}
        className="qvault-page-header-horizon"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 w-full">
          <h1 className="text-xl sm:text-[26px] font-medium qvault-page-header-frosted-3d tracking-[0em]">
            Margins
          </h1>

          <button
            type="button"
            title="Export Ledger CSV"
            onClick={onExportCsv}
            className="nav-auto-btn qvault-card-action-pill qvault-voronoi-header-frosted-btn text-xs font-bold cursor-pointer"
          >
            <FileSpreadsheet size={14} className="shrink-0 text-[#a9f2d5]" />
            <span className="nav-auto-label">Export CSV</span>
          </button>
        </div>
      </VoronoiPageHeaderBanner>

      {/* Unified Filter & Personal Cost Toolbar */}
      <div
        data-testid="margins-filter-toolbar"
        className="flex flex-wrap items-center justify-between gap-3 py-0.5"
      >
        <div className="flex items-center gap-2 overflow-x-auto hide-scroll py-0.5 max-w-full">
          <button
            type="button"
            data-active={selectedCategoryFilter === 'ALL' ? 'true' : 'false'}
            onClick={() => setSelectedCategoryFilter('ALL')}
            className={`px-3.5 py-2 rounded-[4px] text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
              selectedCategoryFilter === 'ALL'
                ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                : 'bg-[#06140f]/80 text-[#d8f8ea]/85 border-[#a9f2d5]/24 hover:bg-[#0b2219] hover:text-white'
            }`}
          >
            All Categories ({filteredActiveLedgerProducts.length > 0 || selectedCategoryFilter === 'ALL' ? state.products.filter((p) => !p.isArchived).length : productBreakdowns.length})
          </button>
          {categoryBreakdowns.map((item) => {
            const active =
              selectedCategoryFilter.toLowerCase() ===
              item.category.name.toLowerCase();
            return (
              <button
                key={item.category.id}
                type="button"
                data-active={active ? 'true' : 'false'}
                onClick={() =>
                  setSelectedCategoryFilter(active ? 'ALL' : item.category.name)
                }
                className={`px-3.5 py-2 rounded-[4px] text-xs font-bold whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer border transition-colors ${
                  active
                    ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                    : 'bg-[#06140f]/80 text-[#d8f8ea]/85 border-[#a9f2d5]/24 hover:bg-[#0b2219] hover:text-white'
                }`}
              >
                <span>{item.category.icon}</span>
                <span>{item.category.name}</span>
                <span className="opacity-80 font-mono tabular-nums">
                  ({item.totalCountWithPersonal})
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          data-testid="toggle-personal-use-cost-basis"
          aria-pressed={includePersonalInCostBasis}
          onClick={() => setIncludePersonalInCostBasis((prev) => !prev)}
          className={`px-3.5 py-2 rounded-[4px] text-xs font-mono tabular-nums font-bold whitespace-nowrap shrink-0 border transition-colors cursor-pointer inline-flex items-center gap-2 ${
            includePersonalInCostBasis
              ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
              : 'bg-[#06140f]/80 text-[#d8f8ea]/90 border-[#a9f2d5]/26 hover:bg-[#0b2219] hover:text-white'
          }`}
          title="Toggle whether Personal Use cost is included in Paid capital outlay; sellable margin % always stays accurate"
        >
          <span>
            {includePersonalInCostBasis
              ? 'Personal Cost: Included'
              : 'Personal Cost: Excluded'}
          </span>
          <span className="opacity-80">(${cashflow.personalBatchPaid.toFixed(0)})</span>
        </button>
      </div>

      {/* Primary 4-Card Reconciled Cashflow Strip: Paid · Stock Value · Profit · Cash In */}
      <div
        data-testid="margins-cashflow-strip"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 sm:gap-5 items-stretch"
      >
        {/* 1. PAID */}
        <div
          data-silhouette-target="true"
          data-testid="margins-summary-what-was-paid-card"
          data-cashflow-card="paid"
          className={`${surfaceCardClass} tg-card-spring p-4 sm:p-6 flex flex-col justify-between gap-2`}
        >
          <div className="text-xs font-semibold text-[#A9F2D5] flex items-center gap-2">
            <Scale size={14} className="text-[#22D3EE] shrink-0" />
            <span>Paid</span>
          </div>
          <div className="text-2xl sm:text-[28px] font-extrabold text-[#E6FFF5] font-mono tabular-nums tracking-tight leading-none py-0.5">
            <MatrixNumber
              value={`$${cashflow.paidTotal.toFixed(2)}`}
              filterKey={matrixFilterKey}
              durationMs={520}
            />
          </div>
          <div className="text-xs text-[#d8f8ea]/80 font-mono tabular-nums">
            Stock cost{' '}
            <span className="text-[#E6FFF5] font-semibold">
              ${cashflow.activeStockCost.toFixed(0)}
            </span>{' '}
            · Sold ${cashflow.soldCostBasis.toFixed(0)}
          </div>
        </div>

        {/* 2. STOCK VALUE */}
        <div
          data-silhouette-target="true"
          data-testid="margins-summary-what-i-make-stock-card"
          data-cashflow-card="stock-value"
          className={`${surfaceCardClass} tg-card-spring p-4 sm:p-6 flex flex-col justify-between gap-2`}
        >
          <div className="text-xs font-semibold text-[#A9F2D5] flex items-center gap-2">
            <Package size={14} className="text-[#38BDF8] shrink-0" />
            <span>Stock Value</span>
          </div>
          <div className="text-2xl sm:text-[28px] font-extrabold text-[#E6FFF5] font-mono tabular-nums tracking-tight leading-none py-0.5">
            <MatrixNumber
              value={`$${cashflow.stockValueTotal.toFixed(2)}`}
              filterKey={matrixFilterKey}
              durationMs={520}
            />
          </div>
          <div className="text-xs text-[#d8f8ea]/80 font-mono tabular-nums">
            {sellableInStockCount}{' '}
            {sellableInStockCount === 1 ? 'item' : 'items'} on hand · Margin{' '}
            <span className="text-emerald-300 font-semibold">
              {formatSignedCompact(cashflow.unrealizedStockProfit)}
            </span>
          </div>
        </div>

        {/* 3. PROFIT */}
        <div
          data-silhouette-target="true"
          data-testid="margins-summary-what-i-make-realized-card"
          data-cashflow-card="profit"
          className={`${surfaceCardClass} tg-card-spring p-4 sm:p-6 flex flex-col justify-between gap-2`}
        >
          <div className="text-xs font-semibold text-[#A9F2D5] flex items-center gap-2">
            <TrendingUp size={14} className="text-emerald-400 shrink-0" />
            <span>Profit</span>
          </div>
          <div className="text-2xl sm:text-[28px] font-extrabold text-[#E6FFF5] font-mono tabular-nums tracking-tight leading-none py-0.5">
            <MatrixNumber
              value={
                cashflow.profitTotal >= 0
                  ? `+$${cashflow.profitTotal.toFixed(2)}`
                  : `-$${Math.abs(cashflow.profitTotal).toFixed(2)}`
              }
              filterKey={matrixFilterKey}
              durationMs={520}
            />
          </div>
          <div className="text-xs text-[#d8f8ea]/80 font-mono tabular-nums">
            <span className="text-emerald-300 font-semibold">
              {cashflow.overallMarginPercent.toFixed(1)}%
            </span>{' '}
            margin · Sales {formatSignedCompact(cashflow.realizedSalesProfit)}
          </div>
        </div>

        {/* 4. CASH IN */}
        <div
          data-silhouette-target="true"
          data-testid="margins-summary-buyers-paid-in-card"
          data-cashflow-card="cash-in"
          className={`${surfaceCardClass} tg-card-spring p-4 sm:p-6 flex flex-col justify-between gap-2`}
        >
          <div className="text-xs font-semibold text-[#A9F2D5] flex items-center gap-2">
            <DollarSign size={14} className="text-[#A9F2D5] shrink-0" />
            <span>Cash In</span>
          </div>
          <div className="text-2xl sm:text-[28px] font-extrabold text-[#E6FFF5] font-mono tabular-nums tracking-tight leading-none py-0.5">
            <MatrixNumber
              value={`$${cashflow.cashInTotal.toFixed(2)}`}
              filterKey={matrixFilterKey}
              durationMs={520}
            />
          </div>
          <div className="text-xs text-[#d8f8ea]/80 font-mono tabular-nums">
            {cashflow.remainingBalanceDue > 0.005 ? (
              <span className="text-amber-300 font-semibold">
                ${cashflow.remainingBalanceDue.toFixed(2)} owed
              </span>
            ) : (
              <span className="text-emerald-300 font-semibold">All paid</span>
            )}{' '}
            · {totalTransactions} {totalTransactions === 1 ? 'sale' : 'sales'}
          </div>
        </div>
      </div>

      {/* Unified 2-Column Visual Analytics Grid: Clean Stock Breakdown Donut + Reconciled Cashflow Overview */}
      <div
        data-testid="margins-visual-charts-grid"
        className="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-5 items-stretch"
      >
        {/* Left Lead Card (6 cols): Clean Frosted Donut Ring (Center: Total or % Only · Right: Full Non-Truncating Legend) */}
        <div
          data-silhouette-target="true"
          data-testid="margins-item-breakdown-pie-chart"
          data-chart-kind="frosted-donut-ring"
          className={`xl:col-span-6 ${surfaceCardClass} tg-card-spring p-4 sm:p-6 flex flex-col justify-between gap-5 min-w-0 overflow-hidden`}
          onMouseLeave={() => setActiveSliceId(null)}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="text-sm font-bold tracking-tight text-[#E6FFF5] flex items-center gap-2 min-w-0">
              <PieChart size={15} className="text-emerald-400 shrink-0" />
              <span>Stock Breakdown</span>
            </div>

            {/* Compact Single-Line 4-Metric Segmented Toggle */}
            <div
              role="group"
              aria-label="Stock breakdown metric"
              data-preserve-compact-cols="true"
              className="grid grid-cols-4 sm:inline-flex w-full sm:w-auto items-center rounded-md border border-[#a9f2d5]/24 bg-[#04100b]/85 p-1 gap-0.5"
            >
              {(
                [
                  { id: 'stock', label: 'Stock Qty', mobileLabel: 'Stock' },
                  { id: 'value', label: 'Value', mobileLabel: 'Value' },
                  { id: 'cost', label: 'Cost', mobileLabel: 'Cost' },
                  { id: 'profit', label: 'Profit', mobileLabel: 'Profit' },
                ] as const
              ).map((opt) => {
                const isActive = breakdownMetric === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`item-breakdown-metric-${opt.id}`}
                    data-active={isActive ? 'true' : 'false'}
                    onClick={() => {
                      setBreakdownMetric(opt.id);
                      setActiveSliceId(null);
                    }}
                    className={`min-h-[34px] px-2 sm:px-2.5 py-1 rounded-[4px] text-[11px] sm:text-xs font-bold whitespace-nowrap shrink-0 text-center cursor-pointer transition-colors ${
                      isActive
                        ? 'bg-[#a9f2d5] text-[#032419]'
                        : 'text-[#d8f8ea]/80 hover:text-white bg-transparent'
                    }`}
                  >
                    <span className="sm:hidden">{opt.mobileLabel}</span>
                    <span className="hidden sm:inline">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Clean Donut Ring + Full Non-Truncating Side Legend */}
          {itemBreakdownData.slices.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 px-6 text-center border-y border-[#a9f2d5]/14">
              <div className="w-36 h-36 rounded-full border-[14px] border-[#a9f2d5]/14 flex items-center justify-center mb-3">
                <span className="text-sm font-mono tabular-nums font-bold text-[#a9f2d5]/80">
                  {breakdownMetric === 'stock' ? '0 g' : '$0'}
                </span>
              </div>
              <p className="text-xs text-[#d8f8ea]/80 max-w-xs">
                {breakdownMetric === 'profit'
                  ? 'No items have positive net profit yet. Switch to Stock Qty or Cost to inspect active stock items.'
                  : breakdownMetric === 'value'
                  ? 'No sellable retail value recorded yet. Switch to Stock Qty or Cost to inspect active stock items.'
                  : 'No stock items match the active category or search filter.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-[208px_minmax(0,1fr)] gap-5 xl:gap-6 items-center flex-1 py-1 min-w-0">
              {/* Frosted Donut Ring SVG — Auto-Scaled Center Readout Strictly Contained Inside Inner Circle */}
              <div className="flex items-center justify-center shrink-0">
                <div className="relative w-[184px] h-[184px] sm:w-[208px] sm:h-[208px] flex items-center justify-center shrink-0">
                  <svg
                    viewBox="0 0 200 200"
                    className="w-full h-full select-none"
                    role="img"
                    aria-label="Stock Breakdown Donut Chart"
                  >
                    <circle
                      cx="100"
                      cy="100"
                      r="90.5"
                      fill="none"
                      stroke="rgba(220, 238, 232, 0.22)"
                      strokeWidth="0.65"
                    />
                    <circle
                      cx="100"
                      cy="100"
                      r="59.5"
                      fill="rgba(3, 10, 7, 0.76)"
                      stroke="rgba(220, 238, 232, 0.18)"
                      strokeWidth="0.65"
                    />

                    {itemBreakdownData.slices.map((slice) => {
                      const d = describeDonutRingArcPath(
                        100,
                        100,
                        88,
                        62,
                        slice.startAngleDeg,
                        slice.endAngleDeg
                      );
                      if (!d) return null;
                      const isHovered = activeSliceId === slice.id;
                      const isDimmed =
                        activeSliceId !== null && activeSliceId !== slice.id;

                      return (
                        <path
                          key={slice.id}
                          d={d}
                          fillRule="evenodd"
                          data-testid={`item-breakdown-donut-slice-${slice.id}`}
                          fill={slice.color}
                          fillOpacity={isDimmed ? 0.34 : isHovered ? 1 : 0.9}
                          stroke="#030a07"
                          strokeWidth={1.6}
                          className={`transition-opacity duration-150 ${
                            slice.productId ? 'cursor-pointer' : 'cursor-default'
                          }`}
                          onMouseEnter={() => setActiveSliceId(slice.id)}
                          onClick={() => {
                            setActiveSliceId(slice.id);
                            if (slice.productId) {
                              onSelectProduct(slice.productId);
                            }
                          }}
                        />
                      );
                    })}
                  </svg>

                  {/* Center Readout: Strictly Bounded Circular Safe-Zone With Auto-Scaled Typography */}
                  <div
                    data-testid="item-breakdown-center-readout"
                    data-center-mode={activeDonutSlice ? 'slice-percent' : 'total'}
                    data-center-safe-bounds="inner-circle-contained"
                    className="pointer-events-none absolute inset-0 m-auto w-[98px] h-[98px] sm:w-[110px] sm:h-[110px] rounded-full overflow-hidden flex flex-col items-center justify-center px-1.5 text-center"
                  >
                    <span
                      data-testid="item-breakdown-center-primary"
                      className={`${getDonutCenterPrimaryFontClass(
                        donutCenterDisplay.primary
                      )} font-extrabold font-mono tabular-nums text-[#E6FFF5] tracking-tight leading-none max-w-full whitespace-nowrap`}
                    >
                      {donutCenterDisplay.primary}
                    </span>
                    {donutCenterDisplay.unitCaption && (
                      <span
                        data-testid="item-breakdown-center-unit"
                        className="text-[10px] sm:text-[10.5px] font-mono tabular-nums font-semibold text-[#a9f2d5] leading-tight mt-0.5 max-w-full whitespace-nowrap"
                      >
                        {donutCenterDisplay.unitCaption}
                      </span>
                    )}
                    <span
                      data-testid="item-breakdown-center-secondary"
                      className={`${getDonutCenterSecondaryFontClass(
                        donutCenterDisplay.secondary
                      )} font-mono tabular-nums text-[#a9f2d5]/82 leading-tight ${
                        donutCenterDisplay.unitCaption ? 'mt-0.5' : 'mt-1.5'
                      } max-w-full whitespace-nowrap`}
                    >
                      {donutCenterDisplay.secondary}
                    </span>
                  </div>
                </div>
              </div>

              {/* Wider Full Non-Truncating Side Legend — Full Readable Names + Clean Tabular Share % & Value */}
              <div
                data-testid="item-breakdown-full-legend"
                className="space-y-1.5 min-w-0 w-full overflow-hidden"
              >
                {itemBreakdownData.slices.map((slice) => {
                  const isHovered = activeSliceId === slice.id;
                  const rowMetricText =
                    breakdownMetric === 'stock'
                      ? slice.isOtherAggregate
                        ? `${formatCleanMetricNumber(slice.metricValue)} ${stockUnitSummary.commonUnitLabel}`
                        : slice.stockDisplayLabel
                      : `$${Math.round(slice.metricValue).toLocaleString()}`;

                  return (
                    <button
                      key={slice.id}
                      type="button"
                      data-testid={`item-breakdown-legend-row-${slice.id}`}
                      onMouseEnter={() => setActiveSliceId(slice.id)}
                      onFocus={() => setActiveSliceId(slice.id)}
                      onClick={() => {
                        setActiveSliceId(slice.id);
                        if (slice.productId) {
                          onSelectProduct(slice.productId);
                        }
                      }}
                      className={`w-full px-2.5 py-2 rounded-[6px] flex items-start justify-between gap-3 text-left transition-colors min-w-0 ${
                        slice.productId ? 'cursor-pointer' : 'cursor-default'
                      } ${
                        isHovered
                          ? 'bg-white/[0.06] text-white'
                          : 'bg-transparent text-[#d8f8ea]/90 hover:bg-white/[0.04] hover:text-white'
                      }`}
                    >
                      <span className="inline-flex items-start gap-2.5 min-w-0 flex-1">
                        <span
                          aria-hidden="true"
                          style={{ backgroundColor: slice.color }}
                          className="w-2.5 h-2.5 rounded-[2px] shrink-0 mt-1"
                        />
                        <span className="text-xs font-semibold leading-snug break-words min-w-0">
                          {slice.name}
                        </span>
                      </span>
                      <span className="text-xs font-mono tabular-nums text-[#E6FFF5] whitespace-nowrap shrink-0 text-right pt-0.5">
                        {rowMetricText}
                        <span className="text-[#a9f2d5]/80">
                          {' '}
                          · {slice.sharePct.toFixed(0)}%
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right Card (6 cols): Reconciled Cashflow Breakdown (Synced 1:1 to Paid · Stock Value · Profit · Cash In) */}
        <div
          data-silhouette-target="true"
          data-testid="margins-cost-vs-profit-bar-chart"
          className={`xl:col-span-6 ${surfaceCardClass} tg-card-spring p-4 sm:p-6 flex flex-col justify-between gap-5`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="text-sm font-bold tracking-tight text-[#E6FFF5] flex items-center gap-2">
              <BarChart3 size={15} className="text-[#22D3EE] shrink-0" />
              <span>Cashflow Overview</span>
            </div>
            <div className="text-xs font-mono tabular-nums text-[#d8f8ea]/85">
              Margin:{' '}
              <strong className="text-emerald-300">
                {cashflow.overallMarginPercent.toFixed(1)}%
              </strong>
            </div>
          </div>

          {/* 4-Column Vertical Bar Comparison Aligned 1:1 With Top Cashflow Cards */}
          <div>
            <div
              data-preserve-compact-cols="true"
              className="grid grid-cols-4 gap-3 sm:gap-5 items-end h-36 sm:h-40 pt-4 px-2 sm:px-4 border-b border-[#a9f2d5]/18"
            >
              {comparisonColumns.map((col) => {
                const heightPct = Math.max(
                  8,
                  Math.min(100, Math.round((col.value / compareMax) * 100))
                );
                const displayVal =
                  col.signedValue !== undefined
                    ? `${col.signedValue >= 0 ? '+' : '-'}$${Math.abs(col.signedValue).toFixed(0)}`
                    : `$${col.value.toFixed(0)}`;
                return (
                  <div
                    key={col.id}
                    className="flex flex-col items-center justify-end h-full"
                  >
                    <span className="text-[11px] font-mono tabular-nums font-bold text-[#E6FFF5] mb-1.5 whitespace-nowrap">
                      {displayVal}
                    </span>
                    <div className="w-full max-w-[48px] h-24 sm:h-28 flex items-end justify-center bg-white/[0.04] rounded-t-[4px] px-1 pt-1">
                      <div
                        style={{
                          height: `${heightPct}%`,
                          backgroundColor: col.color,
                        }}
                        className="w-full rounded-t-[3px] transition-[height] duration-200"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            <div
              data-preserve-compact-cols="true"
              className="grid grid-cols-4 gap-3 sm:gap-5 pt-2.5 px-1 text-center"
            >
              {comparisonColumns.map((col) => (
                <div key={col.id} className="leading-snug min-w-0">
                  <div className="text-[11px] font-semibold text-[#E6FFF5]">
                    {col.label}
                  </div>
                  <div className="text-[10px] text-[#A9F2D5]/70 mt-0.5">
                    {col.sublabel}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Top Sellable Products Cost vs. Profit Split Bars */}
          {topProductMarginBars.length > 0 && (
            <div className="space-y-2.5 pt-4 border-t border-[#a9f2d5]/16">
              <div className="flex items-center justify-between text-xs font-semibold text-[#A9F2D5]/85">
                <span>Top Profit Contributors</span>
                <span className="font-mono text-[11px] text-[#d8f8ea]/75">
                  Cost · Profit
                </span>
              </div>
              <div className="space-y-2">
                {topProductMarginBars.map((bar) => {
                  const costSharePct = Math.max(
                    8,
                    Math.min(92, Math.round((bar.totalCost / bar.totalValue) * 100))
                  );
                  const profitSharePct = Math.max(8, 100 - costSharePct);
                  return (
                    <div
                      key={bar.id}
                      onClick={() => onSelectProduct(bar.id)}
                      className="space-y-1 cursor-pointer group"
                    >
                      <div className="flex items-baseline justify-between gap-3 text-xs">
                        <span className="font-semibold text-[#E6FFF5] group-hover:text-[#A9F2D5] transition-colors leading-snug break-words">
                          {bar.name}
                        </span>
                        <span className="font-mono tabular-nums text-[11px] text-[#d8f8ea]/85 whitespace-nowrap shrink-0">
                          ${bar.totalCost.toFixed(0)} ·{' '}
                          <strong className="text-emerald-300">
                            {formatSignedCompact(bar.totalProfit)}
                          </strong>
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-white/[0.06] overflow-hidden flex">
                        <div
                          style={{ width: `${costSharePct}%` }}
                          className="h-full bg-cyan-400/80"
                        />
                        <div
                          style={{ width: `${profitSharePct}%` }}
                          className="h-full bg-emerald-400/90"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Unified Active / Inactive Stock Ledger (Replaces Duplicate Top Dashboard & Fabricated Pouch Lot Numbers) */}
      <DesktopVerticalColumnsDashboard
        viewKind="margins"
        titleLabel="Stock Ledger"
        products={filteredActiveLedgerProducts}
        archivedProducts={filteredArchivedLedgerProducts}
        transactions={state.transactions}
        surfaceCardClass={surfaceCardClass}
        onSelectProduct={onSelectProduct}
      />

      {/* Collapsible Category Margin Breakdown (Stacked Mobile Tap Rows + Desktop Grid) */}
      <AngularCollapsibleSection
        testId="collapsible-category-margin-summary"
        title="Category Margins"
        badge={`${categoryBreakdowns.length}`}
        defaultOpen={false}
        forceOpen={Boolean(normalizedSearch || selectedCategoryFilter !== 'ALL')}
        accentVariant="gold"
        compactSummary={
          <span>
            Retail{' '}
            <strong className="text-white">
              ${totalRetailValuation.toFixed(2)}
            </strong>{' '}
            · Net{' '}
            <strong className="text-emerald-400">
              +${totalUnrealizedProfit.toFixed(2)}
            </strong>
          </span>
        }
      >
        {/* Mobile Stacked Category Tap Rows (<768px) */}
        <div
          data-testid="margins-category-mobile-list"
          className="md:hidden divide-y divide-white/[0.08] pt-1"
        >
          {categoryBreakdowns.map((item) => {
            const isSelected =
              selectedCategoryFilter.toLowerCase() ===
              item.category.name.toLowerCase();
            return (
              <button
                key={item.category.id}
                type="button"
                onClick={() =>
                  setSelectedCategoryFilter(
                    isSelected ? 'ALL' : item.category.name
                  )
                }
                className={`w-full min-h-[56px] py-3 px-2 rounded-lg flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#a9f2d5]/[0.12] ring-1 ring-[#a9f2d5]/50'
                    : 'hover:bg-white/[0.04]'
                }`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-bold text-white truncate">
                    {item.category.icon} {item.category.name}
                  </span>
                  <span className="block text-[11px] text-[#a9f2d5]/80 font-mono tabular-nums mt-0.5">
                    {item.count} sellable · Cost ${item.cost.toFixed(0)}
                  </span>
                </span>
                <span className="shrink-0 text-right font-mono tabular-nums">
                  <span className="block text-xs font-bold text-white">
                    ${item.retail.toFixed(2)}
                  </span>
                  <span
                    className={`block text-[11px] font-bold mt-0.5 ${
                      item.profit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {item.profit >= 0
                      ? `+$${item.profit.toFixed(2)}`
                      : `-$${Math.abs(item.profit).toFixed(2)}`}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {/* Desktop Category Breakdown — Crisp 0.65px Mineral Sage-Silver Hairlines (Zero Nested Sub-Boxes) */}
        <div className="hidden md:grid md:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-4 pt-2 border-t-[0.65px] border-[#b9cfc5]/22">
          {categoryBreakdowns.map((item) => {
            const isSelected =
              selectedCategoryFilter.toLowerCase() ===
              item.category.name.toLowerCase();
            return (
              <div
                key={item.category.id}
                onClick={() =>
                  setSelectedCategoryFilter(
                    isSelected ? 'ALL' : item.category.name
                  )
                }
                className={`py-3.5 px-3 rounded-[4px] border-t-[0.65px] transition-colors ${
                  isSelected
                    ? 'border-[#a9f2d5]/65 bg-[#a9f2d5]/[0.08]'
                    : 'border-[#b9cfc5]/22 hover:bg-[#a9f2d5]/[0.04] hover:border-[#a9f2d5]/40'
                } space-y-2 cursor-pointer`}
              >
                <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#e6fff5]">
                  <span>
                    {item.category.icon} {item.category.name}
                  </span>
                  <span className="text-[11px] text-[#9eb6ab] font-normal font-mono tabular-nums">
                    {item.count} sellable
                  </span>
                </div>
                <div className="flex items-baseline justify-between text-xs pt-1">
                  <span className="text-[#b9cfc5]">Retail</span>
                  <span className="font-mono tabular-nums font-semibold text-[#e6fff5]">
                    ${item.retail.toFixed(2)}
                  </span>
                </div>
                <div className="flex items-baseline justify-between text-xs">
                  <span className="text-[#b9cfc5]">
                    {includePersonalInCostBasis
                      ? 'Cost (Incl. Personal)'
                      : 'Cost'}
                  </span>
                  <span className="font-mono tabular-nums text-[#d8f8ea]">
                    ${item.cost.toFixed(2)}
                  </span>
                </div>
                <div className="flex items-baseline justify-between text-xs pt-1.5 border-t-[0.65px] border-[#b9cfc5]/20">
                  <span className="text-[#b9cfc5]">Margin</span>
                  <span
                    className={`font-mono tabular-nums font-bold ${
                      item.profit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {item.profit >= 0
                      ? `+$${item.profit.toFixed(2)}`
                      : `-$${Math.abs(item.profit).toFixed(2)}`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </AngularCollapsibleSection>
    </div>
  );
};
