import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import type { Product } from '../types.ts';
import { useAnimatedModalLifecycle } from '../utils/fluentSizing.ts';
import { useEphemeralModalDraftContinuity } from '../utils/ephemeralModalDraftVault.ts';
import { useRegisterWorkspaceModal } from '../utils/modalCoordinator.ts';
import { X } from 'lucide-react';

interface QuickStockModalProps {
  isOpen: boolean;
  onClose: () => void;
  product: Product | null;
  onApplyStockChange: (productId: string, delta: number) => void;
}

export const QuickStockModal: React.FC<QuickStockModalProps> = ({
  isOpen,
  onClose,
  product,
  onApplyStockChange,
}) => {
  const [delta, setDelta] = useState('0');
  const [cachedProduct, setCachedProduct] = useState<Product | null>(product);

  useEffect(() => {
    setDelta('0');
    if (product) setCachedProduct(product);
  }, [isOpen, product]);

  useEphemeralModalDraftContinuity(
    'quick-stock-modal',
    Boolean(isOpen && (product || cachedProduct)),
    () => ({ delta }),
    (restored) => {
      if (restored.delta !== undefined) {
        setDelta(restored.delta);
      }
    }
  );

  useRegisterWorkspaceModal(Boolean(isOpen && product));

  const { shouldRender, isClosing, requestClose } = useAnimatedModalLifecycle(
    Boolean(isOpen && product),
    onClose,
    180
  );

  const activeProduct = product || cachedProduct;
  if (!shouldRender || !activeProduct) return null;

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(delta);
    if (!isNaN(val) && val !== 0) {
      onApplyStockChange(activeProduct.id, val);
    }
    requestClose();
  };

  const addDelta = (val: number) => {
    const current = parseFloat(delta) || 0;
    setDelta((current + val).toFixed(1));
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Adjust stock for ${activeProduct.name}`}
      data-testid="quick-stock-modal-backdrop"
      onClick={requestClose}
      className={`fixed inset-0 qvault-frosted-modal-backdrop z-50 flex items-center justify-center p-3 sm:p-4 ${
        isClosing ? 'animate-fluentBackdropExit' : 'animate-fadeIn'
      }`}
    >
      <div
        data-testid="quick-stock-modal-surface"
        className={`fluent-dialog-surface faceted-modal-surface w-full max-w-sm max-h-[90dvh] overflow-hidden flex flex-col ${
          isClosing ? 'animate-fluentDialogExit' : 'animate-tgModal'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <form onSubmit={handleApply} className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y p-5 sm:p-6 space-y-4">
            <div className="flex justify-between items-start gap-3">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-[#e6fff5] tracking-tight leading-snug truncate">
                  {activeProduct.name}
                </h3>
                <p className="text-xs text-[#a9f2d5] font-mono tabular-nums mt-0.5">
                  {activeProduct.stock.toFixed(1)} {activeProduct.unit} on hand
                </p>
              </div>
              <button
                type="button"
                onClick={requestClose}
                aria-label="Close dialog"
                data-testid="quick-stock-close-btn"
                className="qvault-micro-icon-btn w-7 h-7 p-0 shrink-0 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="quick-stock-delta-input"
                className="block text-[11px] font-semibold text-[#d8f8ea]"
              >
                Adjust ({activeProduct.unit})
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => addDelta(-5)}
                  className="px-2.5 py-2 bg-[#06140f]/80 hover:bg-[#0b2219] text-[#ffb4ab] border border-[#a9f2d5]/24 text-xs font-mono tabular-nums font-bold cursor-pointer shrink-0"
                >
                  -5
                </button>
                <button
                  type="button"
                  onClick={() => addDelta(-1)}
                  className="px-2.5 py-2 bg-[#06140f]/80 hover:bg-[#0b2219] text-[#ffb4ab] border border-[#a9f2d5]/24 text-xs font-mono tabular-nums font-bold cursor-pointer shrink-0"
                >
                  -1
                </button>
                <input
                  id="quick-stock-delta-input"
                  type="number"
                  step="0.5"
                  value={delta}
                  onChange={(e) => setDelta(e.target.value)}
                  aria-label="Stock adjustment delta"
                  className="w-full text-center py-2 font-mono tabular-nums font-bold text-[#e6fff5] text-sm focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => addDelta(1)}
                  className="px-2.5 py-2 bg-[#06140f]/80 hover:bg-[#0b2219] text-[#a9f2d5] border border-[#a9f2d5]/24 text-xs font-mono tabular-nums font-bold cursor-pointer shrink-0"
                >
                  +1
                </button>
                <button
                  type="button"
                  onClick={() => addDelta(5)}
                  className="px-2.5 py-2 bg-[#06140f]/80 hover:bg-[#0b2219] text-[#a9f2d5] border border-[#a9f2d5]/24 text-xs font-mono tabular-nums font-bold cursor-pointer shrink-0"
                >
                  +5
                </button>
              </div>
            </div>
          </div>

          <div
            data-modal-footer-bar="true"
            className="shrink-0 qvault-geometric-action-bar flex items-center justify-end gap-2.5"
          >
            <button
              type="button"
              onClick={requestClose}
              className="qvault-obsidian-ghost-cancel-btn text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="qvault-emerald-liquid-cta-btn text-xs"
            >
              Apply
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};
