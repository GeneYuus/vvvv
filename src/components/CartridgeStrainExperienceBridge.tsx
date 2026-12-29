import React, { useMemo, useState } from 'react';
import type { Product, DosageLog, CartStrainEntry } from '../types.ts';
import { isCartridgeCategory } from '../utils/apothecaryStore.ts';
import {
  getPersistedSectionOpenState,
  setPersistedSectionOpenState,
} from '../utils/collapseStateStore.ts';
import { computeDynamicStrainLabelMetrics } from '../utils/fluentSizing.ts';
import { useContainerWidth } from '../hooks/useContainerWidth.ts';
import {
  Sparkles,
  Star,
  PlusCircle,
  ChevronDown,
  ChevronUp,
  Clock,
  Edit2,
  Trash2,
  Check,
} from 'lucide-react';

interface CartridgeStrainExperienceBridgeProps {
  product: Product;
  logs: DosageLog[];
  variant?: 'card' | 'catalog' | 'detail';
  defaultExpanded?: boolean;
  isExpanded?: boolean;
  onToggleExpanded?: (nextExpanded: boolean) => void;
  activeStrainFilterId?: string;
  onActiveStrainFilterChange?: (strainId: string) => void;
  onLogStrainDose: (productId: string, cartStrainId?: string) => void;
  onEditLog?: (log: DosageLog) => void;
  onDeleteLog?: (log: DosageLog) => void;
  testIdPrefix?: string;
}

export interface StrainColorPaletteEntry {
  id: 'emerald' | 'cyan' | 'amber' | 'violet' | 'rose' | 'lime';
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
  activeBg: string;
  cardBg: string;
  cardBorder: string;
  cardLeftAccent: string;
  pillActiveBg: string;
  pillActiveText: string;
  pillActiveBorder: string;
  accentHex: string;
  dotHex: string;
}

export const STRAIN_PALETTE: StrainColorPaletteEntry[] = [
  {
    id: 'emerald',
    badgeBg: 'bg-[#a9f2d5]/16',
    badgeBorder: 'border-[#a9f2d5]/55',
    badgeText: 'text-[#a9f2d5]',
    activeBg: 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]',
    cardBg: 'bg-[#04120c]/75',
    cardBorder: 'border-[#dceee8]/22',
    cardLeftAccent: '',
    pillActiveBg: 'bg-[#a9f2d5]/20',
    pillActiveText: 'text-[#e6fff5]',
    pillActiveBorder: 'border-[#a9f2d5]/70',
    accentHex: '#a9f2d5',
    dotHex: '#a9f2d5',
  },
  {
    id: 'cyan',
    badgeBg: 'bg-cyan-400/16',
    badgeBorder: 'border-cyan-400/55',
    badgeText: 'text-cyan-300',
    activeBg: 'bg-cyan-300 text-slate-950 border-cyan-300',
    cardBg: 'bg-cyan-950/35',
    cardBorder: 'border-cyan-400/45',
    cardLeftAccent: 'border-l-2 border-l-cyan-300',
    pillActiveBg: 'bg-cyan-400/20',
    pillActiveText: 'text-cyan-100',
    pillActiveBorder: 'border-cyan-300/70',
    accentHex: '#67e8f9',
    dotHex: '#67e8f9',
  },
  {
    id: 'amber',
    badgeBg: 'bg-amber-400/16',
    badgeBorder: 'border-amber-400/55',
    badgeText: 'text-amber-300',
    activeBg: 'bg-amber-300 text-slate-950 border-amber-300',
    cardBg: 'bg-amber-950/35',
    cardBorder: 'border-amber-400/45',
    cardLeftAccent: 'border-l-2 border-l-amber-300',
    pillActiveBg: 'bg-amber-400/20',
    pillActiveText: 'text-amber-100',
    pillActiveBorder: 'border-amber-300/70',
    accentHex: '#fcd34d',
    dotHex: '#fcd34d',
  },
  {
    id: 'violet',
    badgeBg: 'bg-violet-400/16',
    badgeBorder: 'border-violet-400/55',
    badgeText: 'text-violet-300',
    activeBg: 'bg-violet-300 text-slate-950 border-violet-300',
    cardBg: 'bg-violet-950/35',
    cardBorder: 'border-violet-400/45',
    cardLeftAccent: 'border-l-2 border-l-violet-300',
    pillActiveBg: 'bg-violet-400/20',
    pillActiveText: 'text-violet-100',
    pillActiveBorder: 'border-violet-300/70',
    accentHex: '#c4b5fd',
    dotHex: '#c4b5fd',
  },
  {
    id: 'rose',
    badgeBg: 'bg-rose-400/16',
    badgeBorder: 'border-rose-400/55',
    badgeText: 'text-rose-300',
    activeBg: 'bg-rose-300 text-slate-950 border-rose-300',
    cardBg: 'bg-rose-950/35',
    cardBorder: 'border-rose-400/45',
    cardLeftAccent: 'border-l-2 border-l-rose-300',
    pillActiveBg: 'bg-rose-400/20',
    pillActiveText: 'text-rose-100',
    pillActiveBorder: 'border-rose-300/70',
    accentHex: '#fda4af',
    dotHex: '#fda4af',
  },
  {
    id: 'lime',
    badgeBg: 'bg-lime-400/16',
    badgeBorder: 'border-lime-400/55',
    badgeText: 'text-lime-300',
    activeBg: 'bg-lime-300 text-slate-950 border-lime-300',
    cardBg: 'bg-lime-950/35',
    cardBorder: 'border-lime-400/45',
    cardLeftAccent: 'border-l-2 border-l-lime-300',
    pillActiveBg: 'bg-lime-400/20',
    pillActiveText: 'text-lime-100',
    pillActiveBorder: 'border-lime-300/70',
    accentHex: '#bef264',
    dotHex: '#bef264',
  },
];

export function hashStrainPaletteIndex(seed: string): number {
  const clean = (seed || '').trim().toLowerCase();
  if (!clean) return 0;
  let hash = 0;
  for (let i = 0; i < clean.length; i++) {
    hash = (hash * 31 + clean.charCodeAt(i)) >>> 0;
  }
  return hash % STRAIN_PALETTE.length;
}

export function resolveProductStrainPalette(
  product: Pick<Product, 'cartStrains'> | null | undefined,
  strainOrLog:
    | CartStrainEntry
    | Pick<DosageLog, 'cartStrainId' | 'cartStrainName'>
    | string
    | null
    | undefined
): StrainColorPaletteEntry {
  const strains = product?.cartStrains || [];
  if (!strainOrLog) return STRAIN_PALETTE[0];

  if (typeof strainOrLog === 'string') {
    const idx = strains.findIndex(
      (s) =>
        s.id === strainOrLog ||
        s.name.trim().toLowerCase() === strainOrLog.trim().toLowerCase()
    );
    if (idx >= 0) return STRAIN_PALETTE[idx % STRAIN_PALETTE.length];
    return STRAIN_PALETTE[hashStrainPaletteIndex(strainOrLog)];
  }

  if ('name' in strainOrLog && 'id' in strainOrLog) {
    const idx = strains.findIndex(
      (s) =>
        s.id === strainOrLog.id ||
        s.name.trim().toLowerCase() === strainOrLog.name.trim().toLowerCase()
    );
    if (idx >= 0) return STRAIN_PALETTE[idx % STRAIN_PALETTE.length];
    return STRAIN_PALETTE[
      hashStrainPaletteIndex(strainOrLog.name || strainOrLog.id)
    ];
  }

  const logEntry = strainOrLog as Pick<
    DosageLog,
    'cartStrainId' | 'cartStrainName'
  >;
  if (logEntry.cartStrainId) {
    const idxById = strains.findIndex((s) => s.id === logEntry.cartStrainId);
    if (idxById >= 0) return STRAIN_PALETTE[idxById % STRAIN_PALETTE.length];
  }
  if (logEntry.cartStrainName) {
    const targetName = logEntry.cartStrainName.trim().toLowerCase();
    const idxByName = strains.findIndex(
      (s) => s.name.trim().toLowerCase() === targetName
    );
    if (idxByName >= 0) {
      return STRAIN_PALETTE[idxByName % STRAIN_PALETTE.length];
    }
    return STRAIN_PALETTE[hashStrainPaletteIndex(targetName)];
  }
  return STRAIN_PALETTE[0];
}

export function doesLogMatchCartStrain(
  log: DosageLog,
  strain: CartStrainEntry
): boolean {
  if (log.cartStrainId && log.cartStrainId === strain.id) {
    return true;
  }
  if (
    log.cartStrainName &&
    log.cartStrainName.trim().toLowerCase() === strain.name.trim().toLowerCase()
  ) {
    return true;
  }
  return false;
}

export const CartridgeStrainExperienceBridge: React.FC<
  CartridgeStrainExperienceBridgeProps
> = ({
  product,
  logs,
  variant = 'card',
  defaultExpanded = false,
  isExpanded,
  onToggleExpanded,
  activeStrainFilterId,
  onActiveStrainFilterChange,
  onLogStrainDose,
  onEditLog,
  onDeleteLog,
  testIdPrefix = 'cart-strain-bridge',
}) => {
  const strainPersistenceKey = `strain-bridge:${variant}:${product.id}`;
  const [internalStrainId, setInternalStrainId] = useState<string>('ALL');
  const [isManagingReviews, setIsManagingReviews] = useState<boolean>(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(() =>
    variant === 'detail'
      ? getPersistedSectionOpenState(strainPersistenceKey, true)
      : getPersistedSectionOpenState(strainPersistenceKey, defaultExpanded)
  );

  const effectiveDrawerOpen =
    isExpanded !== undefined ? isExpanded : isDrawerOpen;

  const setEffectiveDrawerOpen = (nextOpen: boolean) => {
    setIsDrawerOpen(nextOpen);
    setPersistedSectionOpenState(strainPersistenceKey, nextOpen);
    if (onToggleExpanded) {
      onToggleExpanded(nextOpen);
    }
  };

  const selectedStrainId =
    activeStrainFilterId !== undefined ? activeStrainFilterId : internalStrainId;

  const setSelectedStrainId = (nextId: string) => {
    if (onActiveStrainFilterChange) {
      onActiveStrainFilterChange(nextId);
    } else {
      setInternalStrainId(nextId);
    }
  };

  const effectiveProductType = (
    product.productSubType ||
    product.cartType ||
    ''
  ).trim();
  const strains = useMemo(
    () => (Array.isArray(product.cartStrains) ? product.cartStrains : []),
    [product.cartStrains]
  );
  const hasCartHierarchy = Boolean(
    effectiveProductType || strains.length > 0
  );

  const productLogs = useMemo(
    () =>
      logs
        .filter((l) => l.productId === product.id)
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
    [logs, product.id]
  );

  const strainMetrics = useMemo(() => {
    const map = new Map<
      string,
      {
        strain: CartStrainEntry;
        logs: DosageLog[];
        avgRating: string | null;
        palette: (typeof STRAIN_PALETTE)[number];
      }
    >();

    strains.forEach((strain, idx) => {
      const matching = productLogs.filter((l) => doesLogMatchCartStrain(l, strain));
      const avgRating =
        matching.length > 0
          ? (
              matching.reduce((sum, item) => sum + item.rating, 0) / matching.length
            ).toFixed(1)
          : null;
      map.set(strain.id, {
        strain,
        logs: matching,
        avgRating,
        palette: STRAIN_PALETTE[idx % STRAIN_PALETTE.length],
      });
    });

    return map;
  }, [strains, productLogs]);

  const activeStrainObj =
    selectedStrainId !== 'ALL' ? strainMetrics.get(selectedStrainId)?.strain : undefined;

  const displayedLogs = useMemo(() => {
    if (selectedStrainId === 'ALL') {
      return productLogs;
    }
    const metric = strainMetrics.get(selectedStrainId);
    return metric ? metric.logs : [];
  }, [selectedStrainId, productLogs, strainMetrics]);

  const { ref: bridgeContainerRef, width: bridgeContainerWidth } =
    useContainerWidth<HTMLDivElement>(520);
  const bridgePillWidth = Math.max(
    170,
    Math.min(340, Math.floor(bridgeContainerWidth * 0.55))
  );

  if (!hasCartHierarchy) return null;

  const unitLabel = product.unit || (isCartridgeCategory(product.category) ? 'carts' : 'g');

  const handleSelectStrainPill = (strainId: string) => {
    setSelectedStrainId(strainId);
    setIsDrawerOpen(true);
    setEffectiveDrawerOpen(true);
  };

  const formatShortDate = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return iso;
    }
  };

  return (
    <div
      ref={bridgeContainerRef}
      data-testid={testIdPrefix}
      data-glass-tilt="true"
      data-no-perimeter-trace="true"
      onClick={(e) => e.stopPropagation()}
      className={
        variant === 'detail'
          ? 'element-silhouette-shade-in architectural-sharp-edge pt-2 text-[11px] text-[#e6fff5] space-y-3 min-w-0'
          : 'cart-hierarchy-glass-enter qvault-nested-3d-glass-card volumetric-glass-card-emerald element-silhouette-shade-in architectural-sharp-edge rounded-[4px] p-3.5 sm:p-4 bg-[#05100c]/95 border border-[#dceee8]/22 text-[11px] text-[#e6fff5] space-y-3 min-w-0'
      }
    >
      {/* Top Header: Brand · Product/Cart Type + Quick Strain Log Button */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <Sparkles size={12} className="text-[#a9f2d5] shrink-0" />
          {product.brand && (
            <span className="font-bold uppercase tracking-wider text-white">
              {product.brand}
            </span>
          )}
          {product.brand && effectiveProductType && (
            <span aria-hidden="true" className="text-white/30">
              ·
            </span>
          )}
          {effectiveProductType && (
            <span className="font-bold uppercase tracking-wider text-[#a9f2d5]">
              {effectiveProductType}
            </span>
          )}
          {(product.brand || effectiveProductType) && strains.length > 0 && (
            <span aria-hidden="true" className="text-white/30">
              ·
            </span>
          )}
          {strains.length > 0 && (
            <span className="font-mono tabular-nums text-[#d8f8ea]/80">
              {strains.length} {strains.length === 1 ? 'strain' : 'strains'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {variant !== 'detail' && strains.length > 0 && (
            <button
              type="button"
              data-testid={`${testIdPrefix}-log-btn`}
              onClick={() =>
                onLogStrainDose(
                  product.id,
                  activeStrainObj ? activeStrainObj.id : strains[0]?.id
                )
              }
              title={
                activeStrainObj
                  ? `Log experience for ${activeStrainObj.name}`
                  : 'Log strain-specific cartridge experience'
              }
              className="px-2.5 py-1 rounded-[4px] bg-[#a9f2d5] hover:brightness-105 text-[#032419] border border-[#a9f2d5] font-bold text-[10px] inline-flex items-center gap-1 transition cursor-pointer"
            >
              <PlusCircle size={11} className="shrink-0" />
              <span data-zero-ellipsis="true" data-strain-word-wrap="whole-word">
                {activeStrainObj ? `Log ${activeStrainObj.name}` : 'Log Strain'}
              </span>
            </button>
          )}

          {variant !== 'detail' && strains.length > 0 && (
            <button
              type="button"
              data-testid={`${testIdPrefix}-drawer-toggle`}
              aria-expanded={effectiveDrawerOpen}
              onClick={(e) => {
                e.stopPropagation();
                setEffectiveDrawerOpen(!effectiveDrawerOpen);
              }}
              className="ultra-mini-taxonomy-toggle-btn font-mono tabular-nums text-[10px] inline-flex items-center gap-1"
              title="Toggle nested strain experience reviews"
            >
              <span>
                {effectiveDrawerOpen
                  ? `Hide (${displayedLogs.length})`
                  : `Reviews (${displayedLogs.length})`}
              </span>
              {effectiveDrawerOpen ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
            </button>
          )}

          {variant !== 'detail' &&
            effectiveDrawerOpen &&
            displayedLogs.length > 0 &&
            (onEditLog || onDeleteLog) && (
              <button
                type="button"
                data-testid={`${testIdPrefix}-manage-reviews-btn`}
                data-icon-only="pencil"
                title={
                  isManagingReviews
                    ? 'Done managing strain reviews'
                    : 'Manage strain reviews'
                }
                aria-label={
                  isManagingReviews
                    ? 'Done managing strain reviews'
                    : 'Manage strain reviews'
                }
                onClick={(e) => {
                  e.stopPropagation();
                  setIsManagingReviews((prev) => !prev);
                }}
                className={`qvault-micro-icon-btn w-6 h-6 min-w-[24px] min-h-[24px] p-0 rounded-[3px] inline-flex items-center justify-center cursor-pointer transition ${
                  isManagingReviews
                    ? 'bg-[#a9f2d5]/20 text-white border-[#a9f2d5]/60'
                    : 'bg-white/[0.04] text-[#d8f8ea] hover:text-white border-white/15'
                }`}
              >
                {isManagingReviews ? (
                  <Check size={11} className="text-[#a9f2d5]" />
                ) : (
                  <Edit2 size={11} className="text-[#a9f2d5]" />
                )}
              </button>
            )}
        </div>
      </div>

      {/* Interactive Cart Strain Selector Bar + Accessible Dropdown */}
      {strains.length > 0 && (
        <div className="space-y-2.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <button
              type="button"
              data-testid={`${testIdPrefix}-strain-pill-ALL`}
              onClick={() => handleSelectStrainPill('ALL')}
              className={`px-3.5 py-2 rounded-[4px] border text-[11px] font-bold transition cursor-pointer inline-flex items-center gap-1.5 ${
                selectedStrainId === 'ALL'
                  ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                  : 'bg-[#081712] text-[#d8f8ea]/85 border-[#dceee8]/22 hover:border-[#a9f2d5]/55 hover:text-[#e6fff5]'
              }`}
            >
              <span>All</span>
              <span className="font-mono tabular-nums opacity-85">
                ({productLogs.length})
              </span>
            </button>

            {strains.map((strain, idx) => {
              const metric = strainMetrics.get(strain.id);
              const isSelected = selectedStrainId === strain.id;
              const logCount = metric?.logs.length || 0;
              const avgRating = metric?.avgRating;
              const bridgePillMetrics = computeDynamicStrainLabelMetrics(
                strain.name,
                'bridge-pill',
                bridgePillWidth
              );

              return (
                <button
                  type="button"
                  key={strain.id}
                  data-testid={`${testIdPrefix}-strain-pill-${strain.id}`}
                  data-zero-ellipsis="true"
                  onClick={() => handleSelectStrainPill(strain.id)}
                  className={`qvault-strain-filter-pill px-5 py-3 rounded-[5px] border text-[11px] font-semibold transition cursor-pointer inline-flex items-center gap-2.5 min-w-0 max-w-full text-left ${
                    isSelected
                      ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                      : 'bg-[#081712]/90 text-[#e6fff5] border-[#dceee8]/22 hover:border-[#a9f2d5]/60'
                  }`}
                >
                  <span className="font-mono tabular-nums text-[10px] opacity-80 shrink-0 pl-1">
                    {idx + 1}.
                  </span>
                  <span
                    data-zero-ellipsis="true"
                    data-strain-word-wrap="whole-word"
                    style={{
                      fontSize: `${bridgePillMetrics.fontSizePx}px`,
                      lineHeight: bridgePillMetrics.lineHeight,
                      letterSpacing: `${bridgePillMetrics.letterSpacingEm}em`,
                      whiteSpace: 'normal',
                      wordBreak: 'normal',
                      overflowWrap: 'normal',
                    }}
                    className="font-bold"
                  >
                    {strain.name}
                  </span>
                  {strain.count !== undefined && (
                    <span
                      className={`font-mono tabular-nums text-[10px] ${
                        isSelected ? 'opacity-90 font-bold' : 'text-[#a9f2d5]'
                      }`}
                    >
                      {strain.count}{' '}
                      {(strain.unit || unitLabel) === 'carts'
                        ? 'u'
                        : strain.unit || unitLabel}
                    </span>
                  )}
                  {avgRating && (
                    <span
                      className={`inline-flex items-center gap-0.5 font-mono tabular-nums text-[10px] font-bold ${
                        isSelected ? 'opacity-95' : 'text-amber-300'
                      }`}
                    >
                      <Star
                        size={9}
                        className={
                          isSelected
                            ? 'fill-current'
                            : 'fill-amber-300 text-amber-300'
                        }
                      />
                      {avgRating}
                      <span className="opacity-75">({logCount})</span>
                    </span>
                  )}
                </button>
              );
            })}

            {strains.length > 2 && (
              <select
                aria-label="Filter cartridge experience reviews by strain"
                data-testid={`${testIdPrefix}-strain-select`}
                value={selectedStrainId}
                onChange={(e) => {
                  setSelectedStrainId(e.target.value);
                  setIsDrawerOpen(true);
                  setEffectiveDrawerOpen(true);
                }}
                className="ml-auto bg-[#081712] border border-[#a9f2d5]/35 rounded-[4px] px-2 py-1 text-[10px] font-bold text-[#a9f2d5] focus:outline-none focus:border-[#a9f2d5] cursor-pointer"
              >
                <option value="ALL">All Strains ({productLogs.length})</option>
                {strains.map((s) => {
                  const m = strainMetrics.get(s.id);
                  return (
                    <option key={s.id} value={s.id}>
                      {s.name}
                      {s.count !== undefined
                        ? ` · ${s.count} ${s.unit || unitLabel}`
                        : ''}{' '}
                      ({m?.logs.length || 0})
                    </option>
                  );
                })}
              </select>
            )}
          </div>
        </div>
      )}

      {/* Collapsible Strain Metadata & Individual Experience Review Drawer */}
      {effectiveDrawerOpen && strains.length > 0 && (
        <div
          data-testid={`${testIdPrefix}-review-drawer`}
          data-no-perimeter-trace="true"
          className="element-silhouette-shade-in pt-2.5 border-t border-[#a9f2d5]/20 space-y-2.5"
        >
          {/* Active Strain Metadata Strip when a specific strain is selected (Strictly Unboxed Wrapper) */}
          {activeStrainObj && (
            <div className="py-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="space-y-0.5 min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-bold text-white">
                    {activeStrainObj.name}
                  </span>
                  {activeStrainObj.lineage && (
                    <span className="text-[10px] text-[#a9f2d5]/85">
                      · {activeStrainObj.lineage}
                    </span>
                  )}
                  {activeStrainObj.count !== undefined && (
                    <span className="font-mono tabular-nums text-[10px] font-bold text-[#a9f2d5]">
                      · {activeStrainObj.count} {activeStrainObj.unit || unitLabel}
                    </span>
                  )}
                </div>
                {activeStrainObj.notes && (
                  <p className="text-[10px] text-[#cbd5e1] whitespace-pre-wrap leading-relaxed">
                    {activeStrainObj.notes}
                  </p>
                )}
              </div>

              {variant !== 'detail' && (
                <button
                  type="button"
                  onClick={() => onLogStrainDose(product.id, activeStrainObj.id)}
                  className="px-2.5 py-1 rounded-[1.5px] bg-[#071a13]/85 hover:bg-[#0b261c] text-[#e6fff5] border border-[#e6fff5]/30 hover:border-[#e6fff5]/55 font-bold text-[10px] inline-flex items-center gap-1 shrink-0 self-start sm:self-center cursor-pointer transition"
                >
                  <PlusCircle size={11} className="text-[#a9f2d5]" />
                  <span>Log {activeStrainObj.name}</span>
                </button>
              )}
            </div>
          )}

          {/* Individual Experience Reviews List — Collapsed Completely Until First Review */}
          {displayedLogs.length > 0 && (
            <div className="space-y-2.5 max-h-56 overflow-y-auto pr-0.5">
              {displayedLogs
                .slice(0, variant === 'detail' ? 20 : 5)
                .map((log) => {
                  const matchedStrainEntry = strains.find((s) =>
                    doesLogMatchCartStrain(log, s)
                  );
                  const strainLabel =
                    matchedStrainEntry?.name || log.cartStrainName || 'General Batch';
                  const badgePalette = resolveProductStrainPalette(
                    product,
                    matchedStrainEntry || log
                  );

                  return (
                    <div
                      key={log.id}
                      data-testid={`${testIdPrefix}-review-item-${log.id}`}
                      data-strain-color={badgePalette.id}
                      className="py-2.5 border-b border-[#dceee8]/16 last:border-b-0 flex items-start justify-between gap-2.5 transition"
                    >
                      <div className="space-y-1 flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                          <span
                            className={`font-bold ${badgePalette.badgeText}`}
                          >
                            {strainLabel}
                          </span>
                          <span aria-hidden="true" className="text-white/25">
                            ·
                          </span>
                          <span className="text-amber-300 font-mono tabular-nums font-bold inline-flex items-center gap-0.5">
                            <Star size={10} className="fill-amber-300 text-amber-300" />
                            {log.rating}/5
                          </span>
                          <span aria-hidden="true" className="text-white/25">
                            ·
                          </span>
                          <span className="font-mono tabular-nums font-semibold text-[#e6fff5]">
                            {log.includeDose !== false && Number(log.amount) > 0
                              ? `${log.amount} ${log.unit}`
                              : 'No Dose'}
                          </span>
                          <span aria-hidden="true" className="text-white/25">
                            ·
                          </span>
                          <span className="font-mono tabular-nums text-[#d8f8ea]/70 inline-flex items-center gap-0.5">
                            <Clock size={9} />
                            {formatShortDate(log.date)}
                          </span>
                        </div>

                        {log.notes && (
                          <p className="text-[11px] text-[#e6fff5]/90 whitespace-pre-wrap leading-relaxed">
                            {log.notes}
                          </p>
                        )}

                        {log.tags && log.tags.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1 text-[10px] text-[#a9f2d5]/80">
                            {log.tags.map((t, idx) => (
                              <React.Fragment key={t}>
                                {idx > 0 && (
                                  <span aria-hidden="true" className="text-white/25">
                                    ·
                                  </span>
                                )}
                                <span>#{t}</span>
                              </React.Fragment>
                            ))}
                          </div>
                        )}
                      </div>

                      {variant !== 'detail' && isManagingReviews && (
                        <div className="flex items-center gap-1 shrink-0 animate-fadeIn">
                          {onEditLog && (
                            <button
                              type="button"
                              onClick={() => onEditLog(log)}
                              title="Edit strain review"
                              className="qvault-micro-icon-btn p-1 rounded-[3px] cursor-pointer"
                            >
                              <Edit2 size={11} />
                            </button>
                          )}
                          {onDeleteLog && (
                            <button
                              type="button"
                              onClick={() => onDeleteLog(log)}
                              title="Delete strain review"
                              className="qvault-micro-icon-danger-btn p-1 rounded-[3px] cursor-pointer"
                            >
                              <Trash2 size={11} />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
