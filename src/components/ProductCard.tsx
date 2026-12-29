import React from 'react';
import type { Product, DosageLog, CategoryDefinition, CustomerTransaction } from '../types.ts';
import { isProductLowStock } from '../utils/apothecaryStore.ts';
import {
  AlertCircle,
  Star,
} from 'lucide-react';
import { EmeraldGlassChevron } from './AngularCollapsibleSection.tsx';
import {
  EmeraldGlassDoseDropperSvg,
  EmeraldGlassSaleLedgerSvg,
} from './EmeraldGlassIcons.tsx';

interface ProductCardProps {
  product: Product;
  logs: DosageLog[];
  transactions?: CustomerTransaction[];
  categories?: CategoryDefinition[];
  onSelect: (productId: string) => void;
  onLogDose: (productId: string, cartStrainId?: string) => void;
  onEditLog?: (log: DosageLog) => void;
  onLogTransaction?: (productId: string) => void;
  onQuickAdjust: (product: Product) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  logs,
  transactions = [],
  categories = [],
  onSelect,
  onLogDose,
  onLogTransaction,
  onQuickAdjust,
}) => {
  const isLow = isProductLowStock(product);
  const effectiveProductType = (
    product.productSubType ||
    product.cartType ||
    ''
  ).trim();
  const hasAssignedStrains =
    Array.isArray(product.cartStrains) && product.cartStrains.length > 0;
  const strainNamesSummary = hasAssignedStrains
    ? product.cartStrains!
        .map((s) => {
          const name = (s.name || '').trim();
          if (!name) return '';
          return s.count !== undefined
            ? `${name} (${s.count} ${s.unit || product.unit || 'g'})`
            : name;
        })
        .filter(Boolean)
        .join(' · ')
    : '';
  const prodLogs = logs.filter((l) => l.productId === product.id);
  const prodTxs = transactions.filter((t) => t.productId === product.id);
  const avgRating =
    prodLogs.length > 0
      ? (prodLogs.reduce((acc, l) => acc + l.rating, 0) / prodLogs.length).toFixed(1)
      : null;

  const getCategoryTheme = (cat: string) => {
    const found = categories.find((c) => c.name.toLowerCase() === (cat || '').toLowerCase());
    const icon =
      found?.icon ||
      (cat === 'Cold Cure'
        ? '🧪'
        : cat === 'Cartridge'
        ? '🔋'
        : cat === 'Mushrooms'
        ? '🍄'
        : '🌿');
    const colorKey =
      found?.color ||
      (cat === 'Cold Cure'
        ? 'amber'
        : cat === 'Cartridge'
        ? 'cyan'
        : cat === 'Mushrooms'
        ? 'purple'
        : 'emerald');

    switch (colorKey) {
      case 'amber':
        return {
          icon,
          border: 'border-amber-400/40',
          bg: 'bg-amber-950/40',
          text: 'text-amber-300',
        };
      case 'cyan':
        return {
          icon,
          border: 'border-cyan-400/40',
          bg: 'bg-cyan-950/40',
          text: 'text-cyan-300',
        };
      case 'purple':
        return {
          icon,
          border: 'border-purple-400/40',
          bg: 'bg-purple-950/40',
          text: 'text-purple-300',
        };
      case 'rose':
        return {
          icon,
          border: 'border-rose-400/40',
          bg: 'bg-rose-950/40',
          text: 'text-rose-300',
        };
      case 'blue':
        return {
          icon,
          border: 'border-blue-400/40',
          bg: 'bg-blue-950/40',
          text: 'text-blue-300',
        };
      case 'emerald':
      default:
        return {
          icon,
          border: 'border-emerald-400/40',
          bg: 'bg-emerald-950/40',
          text: 'text-emerald-300',
        };
    }
  };

  const catTheme = getCategoryTheme(product.category);

  const hasBuy =
    product.purchasePrice !== undefined &&
    product.purchasePrice !== null &&
    product.purchasePrice > 0;
  const hasSell =
    product.sellingPrice !== undefined &&
    product.sellingPrice !== null &&
    product.sellingPrice > 0;
  const marginPerUnit = hasBuy && hasSell ? product.sellingPrice! - product.purchasePrice! : null;
  const marginPercent =
    hasBuy && hasSell && product.purchasePrice! > 0
      ? ((marginPerUnit! / product.purchasePrice!) * 100).toFixed(0)
      : null;

  return (
    <div className="volumetric-glass-card-emerald glass-pane-3d element-silhouette-shade-in rounded-xl p-5 border border-[#dceee8]/24 hover:border-[#a9f2d5]/55 tg-card-spring flex flex-col justify-between relative group">
      <div className="relative z-10">
        {/* Top unboxed category & alert metadata */}
        <div className="flex items-center justify-between gap-2 mb-2 text-xs">
          <span
            className={`font-bold tracking-wider uppercase text-[11px] ${catTheme.text} flex items-center gap-1.5`}
          >
            <span>{catTheme.icon}</span>
            <span>{product.category || 'Flower'}</span>
          </span>
          {isLow && (
            <span className="text-[11px] font-bold text-[#ffb4ab] flex items-center gap-1">
              <AlertCircle size={11} /> Low Stock
            </span>
          )}
        </div>

        {/* Title */}
        <h3
          onClick={() => onSelect(product.id)}
          className="text-lg font-bold text-[#e6fff5] hover:text-[#a9f2d5] cursor-pointer transition line-clamp-1 mb-1"
        >
          {product.name}
        </h3>

        {/* Hierarchical Taxonomy Metadata Line: Brand · Product Type */}
        {(product.brand ||
          effectiveProductType ||
          (!hasAssignedStrains && product.strainOrigin)) && (
          <div
            data-testid="product-card-taxonomy-line"
            data-zero-ellipsis="true"
            data-strain-word-wrap="whole-word"
            className="flex flex-wrap items-center gap-1.5 text-xs text-[#a9f2d5]/90 font-medium mb-2.5"
          >
            {product.brand && (
              <span className="font-bold text-[#a9f2d5]">{product.brand}</span>
            )}
            {effectiveProductType && (
              <>
                {product.brand && (
                  <span aria-hidden="true" className="text-white/25">
                    ·
                  </span>
                )}
                <span className="text-[#e6fff5]/90">{effectiveProductType}</span>
              </>
            )}
            {!product.brand &&
              !effectiveProductType &&
              !hasAssignedStrains &&
              product.strainOrigin && (
                <span data-zero-ellipsis="true" data-strain-word-wrap="whole-word" className="text-[#a9f2d5]/85">
                  {product.strainOrigin}
                </span>
              )}
          </div>
        )}

        {/* Conditional Strain Summary in Place of Notes (Zero Inner Borders), with Graceful Fallback to Notes */}
        {hasAssignedStrains && strainNamesSummary ? (
          <div className="volumetric-note-well mb-3">
            <p className="text-xs font-mono tabular-nums text-[#E6FFF5]/90 leading-relaxed">
              {strainNamesSummary}
            </p>
          </div>
        ) : product.notes && product.notes.trim() ? (
          <div className="volumetric-note-well mb-3">
            <p className="text-xs text-[#d8f8ea]/80 whitespace-pre-wrap line-clamp-2 leading-relaxed">
              {product.notes}
            </p>
          </div>
        ) : null}

        {/* Creation Options & Product Tags (Clean unboxed metadata with typographic separator) */}
        {((product.creationOptions && product.creationOptions.length > 0) ||
          (product.tags && product.tags.length > 0)) && (
          <div className="flex flex-wrap items-center gap-1.5 mb-3 text-[11px] text-[#a9f2d5]/80">
            {[...(product.creationOptions || []), ...(product.tags || [])]
              .filter(
                (val, i, arr) =>
                  arr.findIndex((x) => x.toLowerCase() === val.toLowerCase()) === i
              )
              .map((tag, i) => (
                <React.Fragment key={tag}>
                  {i > 0 && (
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

      {/* Stock display & action buttons */}
      <div className="relative z-10 pt-3 border-t border-[#dceee8]/16">
        <div className="flex items-baseline justify-between mb-3">
          <div
            className="cursor-pointer group-hover:scale-105 transition-transform"
            onClick={() => onQuickAdjust(product)}
            title="Click to adjust stock"
          >
            <span
              className={`text-3xl font-black tracking-tight font-mono tabular-nums ${
                isLow ? 'text-[#ffb4ab]' : 'text-[#a9f2d5]'
              }`}
            >
              {Number(product.stock).toFixed(1)}
            </span>
            <span className="text-xs font-bold text-[#d8f8ea]/85 ml-1">
              {product.unit || 'g'}
            </span>
          </div>

          <div className="text-right text-xs text-[#d8f8ea]/80 space-y-0.5">
            {avgRating ? (
              <span className="text-amber-300 font-bold flex items-center justify-end gap-1 font-mono tabular-nums">
                <Star size={12} className="fill-amber-300 text-amber-300 inline" /> {avgRating}{' '}
                <span className="text-[#d8f8ea]/75 font-normal text-[11px]">
                  ({prodLogs.length})
                </span>
              </span>
            ) : (
              <span className="opacity-60 text-[11px] block">No doses yet</span>
            )}
            {prodTxs.length > 0 && (
              <span className="text-[10px] text-emerald-300 font-semibold block">
                {prodTxs.length} {prodTxs.length === 1 ? 'sale' : 'sales'} logged
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            title="Log Dose"
            aria-label="Log Dose"
            onClick={() => onLogDose(product.id)}
            className="rounded-lg bg-[#a9f2d5] text-[#032419] hover:brightness-105 py-2 px-2 transition flex items-center justify-center cursor-pointer"
          >
            <EmeraldGlassDoseDropperSvg className="w-4 h-4" />
          </button>
          {onLogTransaction && (
            <button
              type="button"
              title="Log Sale"
              aria-label="Log Sale"
              onClick={() => onLogTransaction(product.id)}
              className="rounded-lg bg-amber-400/90 text-amber-950 hover:brightness-105 py-2 px-2 transition flex items-center justify-center cursor-pointer"
            >
              <EmeraldGlassSaleLedgerSvg className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            title="Product Details"
            aria-label="Product Details"
            onClick={() => onSelect(product.id)}
            className="rounded-lg bg-[#06120d] hover:bg-[#0b2219] text-[#a9f2d5] border border-[#dceee8]/24 py-2 px-2 transition flex items-center justify-center cursor-pointer"
          >
            <EmeraldGlassChevron direction="right" className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
