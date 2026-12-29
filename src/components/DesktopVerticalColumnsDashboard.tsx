import React, { useState, useMemo, useRef } from 'react';
import type {
  Product,
  DosageLog,
  CustomerTransaction,
  Customer,
} from '../types.ts';
import {
  computeProductAllocationSplit,
  computeProductPricingMath,
  isProductReserved,
  getProductReserveHolder,
  resolveTransactionCostBasis,
} from '../utils/apothecaryStore.ts';
import {
  animateCounterScaleX,
  segmentIntersectsRect,
} from '../lib/hx-lagless-pwa-engine.ts';
import { ArrowUpRight, Layers } from 'lucide-react';

export type DesktopVerticalColumnsViewKind =
  | 'stash'
  | 'products'
  | 'detail'
  | 'margins'
  | 'customers';

export interface DesktopVerticalColumnsDashboardProps {
  viewKind: DesktopVerticalColumnsViewKind;
  titleLabel?: string;
  subtitleBadge?: string;
  products: Product[];
  archivedProducts?: Product[];
  activeProduct?: Product | null;
  logs?: DosageLog[];
  transactions?: CustomerTransaction[];
  customers?: Customer[];
  surfaceCardClass?: string;
  onBack?: () => void;
  onAddStock?: () => void;
  onOpenActivityLog?: () => void;
  onSelectProduct?: (productId: string) => void;
  onSelectCustomer?: (customerId: string) => void;
  displayMode?: 'grid' | 'list';
  onToggleDisplayMode?: (mode: 'grid' | 'list') => void;
}

function formatCleanQuantityNumber(val: number): string {
  if (!Number.isFinite(val) || val <= 0) return '0';
  if (Math.abs(val - Math.round(val)) < 0.005) {
    return String(Math.round(val));
  }
  return parseFloat(val.toFixed(2)).toString();
}

/**
 * Unified Stock & Margin Ledger (`Pass 37`)
 *
 * Renders a spaciously padded Frosted Emerald 3D Liquid Glass Stock Ledger (`Active` | `Inactive` toggle)
 * displaying real vault columns: `Item`, `Category`, `Stock Qty`, and `Net Margin` across all matching items.
 */
export const DesktopVerticalColumnsDashboard: React.FC<
  DesktopVerticalColumnsDashboardProps
> = ({
  viewKind,
  titleLabel = 'Stock Ledger',
  products,
  archivedProducts,
  activeProduct = null,
  transactions = [],
  surfaceCardClass = 'fluent-mica-surface',
  onSelectProduct,
}) => {
  const [lotTab, setLotTab] = useState<'active' | 'inactive'>('active');
  const [hoveredRowId, setHoveredRowId] = useState<string | null>(null);
  const lastPointerRef = useRef<{ x: number; y: number } | null>(null);
  const rowRefs = useRef<Map<string, HTMLTableRowElement>>(new Map());
  const toggleOuterRef = useRef<HTMLDivElement | null>(null);
  const toggleInnerRef = useRef<HTMLDivElement | null>(null);

  const { activeItems, inactiveItems } = useMemo(() => {
    if (viewKind === 'detail' && activeProduct) {
      return activeProduct.isArchived
        ? { activeItems: [] as Product[], inactiveItems: [activeProduct] }
        : { activeItems: [activeProduct], inactiveItems: [] as Product[] };
    }
    const activeList = products.filter((p) => !p.isArchived);
    const inactiveList =
      archivedProducts !== undefined
        ? archivedProducts
        : products.filter((p) => Boolean(p.isArchived));
    return { activeItems: activeList, inactiveItems: inactiveList };
  }, [viewKind, activeProduct, products, archivedProducts]);

  const displayedItems = lotTab === 'active' ? activeItems : inactiveItems;

  const ledgerRows = useMemo(() => {
    return displayedItems.map((prod) => {
      const math = computeProductPricingMath(prod);
      const split = computeProductAllocationSplit(prod);
      const isPurePersonal = split.isPurePersonal;
      const sellableFraction = split.sellableFraction;

      const stockProfit = isPurePersonal
        ? 0
        : math.currentStockProfit * sellableFraction;
      const prodTxs = transactions.filter((t) => t.productId === prod.id);
      const realizedProfit = isPurePersonal
        ? 0
        : prodTxs.reduce(
            (sum, t) => sum + resolveTransactionCostBasis(t, prod).netProfit,
            0
          );
      const netMarginTotal = stockProfit + realizedProfit;
      const markupPct = isPurePersonal ? 0 : math.markupPct;

      const currentStock = Math.max(0, Number(prod.stock) || 0);
      const initialBatch =
        prod.batchInitialStock !== undefined &&
        Number(prod.batchInitialStock) > currentStock + 0.005
          ? Number(prod.batchInitialStock)
          : null;
      const unitLabel = (prod.unit || 'g').trim() || 'g';
      const stockQtyLabel = initialBatch
        ? `${formatCleanQuantityNumber(currentStock)} / ${formatCleanQuantityNumber(
            initialBatch
          )} ${unitLabel}`
        : `${formatCleanQuantityNumber(currentStock)} ${unitLabel}`;

      let allocationNote: string | null = null;
      if (isProductReserved(prod)) {
        const holder = getProductReserveHolder(prod);
        allocationNote = holder ? `Reserved: ${holder}` : 'Reserved';
      } else if (split.isMixed) {
        const holders = split.perHolderUnits.map((h) => h.holder).filter(Boolean);
        allocationNote =
          holders.length > 0 ? `Mixed · ${holders.join(', ')}` : 'Mixed';
      } else if (isPurePersonal) {
        allocationNote = 'Personal';
      }

      return {
        product: prod,
        category: prod.category || 'Uncategorized',
        allocationNote,
        isPurePersonal,
        isUnpriced: math.isUnpriced,
        stockQtyLabel,
        netMarginTotal,
        markupPct,
      };
    });
  }, [displayedItems, transactions]);

  const handleToggleLotTab = (nextTab: 'active' | 'inactive') => {
    if (nextTab === lotTab) return;
    if (toggleOuterRef.current && toggleInnerRef.current) {
      animateCounterScaleX(
        toggleOuterRef.current,
        toggleInnerRef.current,
        136,
        142,
        0.22
      );
    }
    setLotTab(nextTab);
  };

  // Fast pointer-sweep row detection using Liang-Barsky segmentIntersectsRect
  const handleLedgerPointerMove = (
    e: React.PointerEvent<HTMLTableSectionElement>
  ) => {
    const prev = lastPointerRef.current;
    const cur = { x: e.clientX, y: e.clientY };
    lastPointerRef.current = cur;
    if (!prev) return;
    rowRefs.current.forEach((rowEl, rowId) => {
      const rect = rowEl.getBoundingClientRect();
      if (segmentIntersectsRect(prev.x, prev.y, cur.x, cur.y, rect)) {
        setHoveredRowId(rowId);
      }
    });
  };

  return (
    <section
      data-testid={`desktop-vertical-columns-dashboard-${viewKind}`}
      data-desktop-column-pivot="unified-stock-ledger"
      data-available-stock-chart="removed"
      data-pouch-lot-numbers="removed"
      className="qvault-desktop-vertical-columns-root select-none"
    >
      <div
        data-silhouette-target="true"
        data-testid="desktop-vertical-lots-column"
        className={`${surfaceCardClass} tg-card-spring p-4 sm:p-6`}
      >
        {/* Spacious Card Header with Unboxed Counts & High-Contrast Active | Inactive Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4 mb-4 sm:mb-5">
          <div className="min-w-0">
            <div className="text-sm font-bold text-[#E6FFF5] tracking-tight flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#a9f2d5] shrink-0" />
              <span>{titleLabel}</span>
            </div>
            <p className="text-xs text-[#a9f2d5]/75 mt-0.5 font-mono tabular-nums">
              {activeItems.length} active
              <span aria-hidden="true"> · </span>
              {inactiveItems.length} inactive
            </p>
          </div>

          <div
            ref={toggleOuterRef}
            data-testid="desktop-vertical-lots-toggle"
            role="group"
            aria-label="Stock ledger status filter"
            className="inline-flex items-center rounded-md border border-[#a9f2d5]/24 bg-[#04100b]/85 p-1"
          >
            <div ref={toggleInnerRef} className="inline-flex items-center gap-1">
              <button
                type="button"
                data-testid="desktop-lots-tab-active"
                data-active={lotTab === 'active' ? 'true' : 'false'}
                onClick={() => handleToggleLotTab('active')}
                className={`min-h-[36px] px-3 sm:px-3.5 py-1.5 rounded-[4px] text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  lotTab === 'active'
                    ? 'bg-[#a9f2d5] text-[#032419]'
                    : 'text-[#d8f8ea]/80 hover:text-white bg-transparent'
                }`}
              >
                Active ({activeItems.length})
              </button>
              <button
                type="button"
                data-testid="desktop-lots-tab-inactive"
                data-active={lotTab === 'inactive' ? 'true' : 'false'}
                onClick={() => handleToggleLotTab('inactive')}
                className={`min-h-[36px] px-3 sm:px-3.5 py-1.5 rounded-[4px] text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  lotTab === 'inactive'
                    ? 'bg-[#a9f2d5] text-[#032419]'
                    : 'text-[#d8f8ea]/80 hover:text-white bg-transparent'
                }`}
              >
                Inactive ({inactiveItems.length})
              </button>
            </div>
          </div>
        </div>

        {/* Real Vault Columns: Stacked Thumb-Friendly Rows on Mobile (<768px) + Multi-Column Table on Desktop */}
        {ledgerRows.length === 0 ? (
          <div
            data-testid="margins-stock-ledger-empty"
            className="py-8 sm:py-10 px-4 text-center border-t border-[#a9f2d5]/14 text-xs text-[#d8f8ea]/75"
          >
            {lotTab === 'active'
              ? 'No active stock items match the current filter.'
              : 'No archived items match the current filter.'}
          </div>
        ) : (
          <>
            {/* Mobile Stacked Two-Zone Tap Rows (<768px) — Zero Horizontal Clipping */}
            <div
              data-testid="margins-stock-ledger-mobile-list"
              className="md:hidden divide-y divide-white/[0.08] border-t border-[#a9f2d5]/16"
            >
              {ledgerRows.map((row) => {
                const marginPositive = row.netMarginTotal >= 0;
                return (
                  <button
                    key={row.product.id}
                    type="button"
                    data-testid={`mobile-lot-row-${row.product.id}`}
                    data-unpriced-lot={row.isUnpriced ? 'true' : 'false'}
                    onClick={() => onSelectProduct?.(row.product.id)}
                    className="w-full min-h-[58px] py-3 px-1 flex items-center justify-between gap-3 text-left hover:bg-[#a9f2d5]/[0.06] active:bg-[#a9f2d5]/[0.10] transition-colors cursor-pointer"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-semibold text-[#E6FFF5] truncate">
                        {row.product.name}
                      </span>
                      <span className="block text-[11px] text-[#a9f2d5]/80 truncate mt-0.5">
                        {row.category}
                        {row.allocationNote ? ` · ${row.allocationNote}` : ''}
                      </span>
                    </span>

                    <span className="shrink-0 text-right font-mono tabular-nums">
                      <span className="block text-xs font-bold text-[#E6FFF5] whitespace-nowrap">
                        {row.stockQtyLabel}
                      </span>
                      <span className="inline-flex items-center justify-end gap-1 text-[11px] mt-0.5 whitespace-nowrap">
                        {row.isUnpriced ? (
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              data-testid={`mobile-lot-unpriced-tag-${row.product.id}`}
                              className="px-1.5 py-0.5 rounded-[3px] border border-[#dceee8]/25 bg-[#06140f]/80 text-[10px] font-sans font-semibold text-[#a9f2d5]"
                            >
                              Unpriced
                            </span>
                            <span className="text-[#d8f8ea]/85 font-bold">
                              0%
                            </span>
                          </span>
                        ) : row.isPurePersonal ? (
                          <span className="text-[#a9f2d5]/75 font-sans font-medium">
                            Personal
                          </span>
                        ) : (
                          <span
                            className={`font-bold ${
                              marginPositive ? 'text-emerald-300' : 'text-rose-300'
                            }`}
                          >
                            {marginPositive ? '+' : '-'}$
                            {Math.abs(row.netMarginTotal).toFixed(2)}
                            <span className="text-[#a9f2d5]/75 font-normal">
                              {' '}
                              · {row.markupPct.toFixed(0)}%
                            </span>
                          </span>
                        )}
                        <ArrowUpRight
                          aria-hidden="true"
                          className="w-3.5 h-3.5 text-[#a9f2d5]/60 shrink-0"
                        />
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Desktop Aligned Multi-Column Ledger Table (>=768px) */}
            <div className="hidden md:block overflow-x-auto">
              <table
                data-testid="margins-stock-ledger-table"
                className="w-full text-left border-collapse"
              >
                <thead>
                  <tr className="border-b border-[#a9f2d5]/18 text-xs font-semibold text-[#a9f2d5]/85">
                    <th className="py-3 pl-2 pr-4 font-semibold">Item</th>
                    <th className="py-3 px-4 font-semibold">Category</th>
                    <th className="py-3 px-4 text-right font-semibold whitespace-nowrap">
                      Stock Qty
                    </th>
                    <th className="py-3 pl-4 pr-2 text-right font-semibold whitespace-nowrap">
                      Net Margin
                    </th>
                  </tr>
                </thead>
                <tbody
                  onPointerMove={handleLedgerPointerMove}
                  onPointerLeave={() => setHoveredRowId(null)}
                  className="divide-y divide-white/[0.07] text-xs"
                >
                  {ledgerRows.map((row) => {
                    const isHovered = hoveredRowId === row.product.id;
                    const marginPositive = row.netMarginTotal >= 0;

                    return (
                      <tr
                        key={row.product.id}
                        ref={(el) => {
                          if (el) rowRefs.current.set(row.product.id, el);
                          else rowRefs.current.delete(row.product.id);
                        }}
                        data-testid={`desktop-lot-row-${row.product.id}`}
                        data-unpriced-lot={row.isUnpriced ? 'true' : 'false'}
                        onMouseEnter={() => setHoveredRowId(row.product.id)}
                        onClick={() => onSelectProduct?.(row.product.id)}
                        className={`transition-colors cursor-pointer ${
                          isHovered
                            ? 'bg-[#a9f2d5]/[0.07]'
                            : 'hover:bg-[#a9f2d5]/[0.05]'
                        }`}
                      >
                        <td className="py-3.5 pl-2 pr-4 min-w-[180px]">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className="font-semibold text-[#E6FFF5]">
                              {row.product.name}
                            </span>
                            {row.allocationNote && (
                              <span className="text-[11px] text-[#a9f2d5]/75">
                                · {row.allocationNote}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-[#d8f8ea]/85 whitespace-nowrap">
                          {row.category}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-[#E6FFF5] whitespace-nowrap">
                          {row.stockQtyLabel}
                        </td>
                        <td className="py-3.5 pl-4 pr-2 text-right font-mono tabular-nums whitespace-nowrap">
                          <span className="inline-flex items-center justify-end gap-2">
                            {row.isUnpriced ? (
                              <span className="inline-flex items-center gap-2">
                                <span
                                  data-testid={`lot-unpriced-tag-${row.product.id}`}
                                  className="px-1.5 py-0.5 rounded-[3px] border border-[#dceee8]/25 bg-[#06140f]/80 text-[10px] font-sans font-semibold text-[#a9f2d5]"
                                >
                                  Unpriced
                                </span>
                                <span className="text-[#d8f8ea]/85 font-bold">
                                  0% at cost
                                </span>
                              </span>
                            ) : row.isPurePersonal ? (
                              <span className="text-[#a9f2d5]/70 font-sans font-medium">
                                Personal
                              </span>
                            ) : (
                              <span
                                className={`font-bold ${
                                  marginPositive
                                    ? 'text-emerald-300'
                                    : 'text-rose-300'
                                }`}
                              >
                                {marginPositive ? '+' : '-'}$
                                {Math.abs(row.netMarginTotal).toFixed(2)}
                                <span className="text-[#a9f2d5]/75 font-normal">
                                  {' '}
                                  · {row.markupPct.toFixed(0)}%
                                </span>
                              </span>
                            )}
                            <ArrowUpRight
                              aria-hidden="true"
                              className="w-3.5 h-3.5 text-[#a9f2d5]/60 shrink-0"
                            />
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </section>
  );
};
