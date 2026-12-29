import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import type { Product, DosageLog } from '../types.ts';
import {
  getDoseManagerUnitOptions,
  getCartridgeDoseQuickPresets,
  isCartridgeUnitOrCategory,
  getEffectiveCartFillGrams,
  convertQuantityBetweenUnits,
  formatConvertedStockImpact,
  normalizeUnitKey,
} from '../utils/apothecaryStore.ts';
import { useAnimatedModalLifecycle } from '../utils/fluentSizing.ts';
import { useEphemeralModalDraftContinuity } from '../utils/ephemeralModalDraftVault.ts';
import { useRegisterWorkspaceModal } from '../utils/modalCoordinator.ts';
import { AutoFitNoteTextarea } from './AutoFitNote.tsx';
import { X, Star, ArrowRightLeft, Sparkles, Trash2 } from 'lucide-react';

interface DosageModalProps {
  isOpen: boolean;
  onClose: () => void;
  products: Product[];
  selectedProductId: string;
  preselectedCartStrainId?: string | null;
  initialLog?: DosageLog | null;
  onDeleteLog?: (log: DosageLog) => void;
  onSave: (data: {
    logId?: string;
    productId: string;
    cartStrainId?: string;
    cartStrainName?: string;
    includeDose?: boolean;
    amount: number;
    unit: string;
    date: string;
    rating: number;
    notes: string;
    tags: string[];
    deductFromStock: boolean;
  }) => void;
}

const COMMON_TAGS = [
  'Relaxing',
  'Focus',
  'Energy',
  'Calm',
  'Sleep',
  'Pain Relief',
  'Euphoric',
  'Uplifting',
  'Digestive',
  'Anxiolytic',
  'Evening',
  'Morning',
];

export const DosageModal: React.FC<DosageModalProps> = ({
  isOpen,
  onClose,
  products,
  selectedProductId,
  preselectedCartStrainId,
  initialLog,
  onDeleteLog,
  onSave,
}) => {
  const [productId, setProductId] = useState(selectedProductId);
  const [selectedStrainId, setSelectedStrainId] = useState<string>('');
  const [includeDose, setIncludeDose] = useState<boolean>(true);
  const [amount, setAmount] = useState('');
  const [selectedUnit, setSelectedUnit] = useState('g');
  const [date, setDate] = useState('');
  const [rating, setRating] = useState(4);
  const [notes, setNotes] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [deduct, setDeduct] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEphemeralModalDraftContinuity(
    'dosage-modal',
    isOpen,
    () => ({
      productId,
      selectedStrainId,
      includeDose,
      amount,
      selectedUnit,
      date,
      rating,
      notes,
      tags,
      deduct,
    }),
    (restored) => {
      if (restored.productId) setProductId(restored.productId);
      if (restored.selectedStrainId !== undefined) setSelectedStrainId(restored.selectedStrainId);
      if (restored.includeDose !== undefined) setIncludeDose(restored.includeDose);
      if (restored.amount !== undefined) setAmount(restored.amount);
      if (restored.selectedUnit) setSelectedUnit(restored.selectedUnit);
      if (restored.date !== undefined) setDate(restored.date);
      if (typeof restored.rating === 'number') setRating(restored.rating);
      if (restored.notes !== undefined) setNotes(restored.notes);
      if (Array.isArray(restored.tags)) setTags(restored.tags);
      if (restored.deduct !== undefined) setDeduct(restored.deduct);
    }
  );

  const currentProduct = products.find((p) => p.id === productId) || products[0];
  const baseProductUnit = currentProduct?.unit || 'g';
  const isCartProduct = Boolean(
    currentProduct &&
      isCartridgeUnitOrCategory(
        currentProduct.category,
        currentProduct.unit,
        currentProduct
      )
  );
  const effectiveCartFillGrams = useMemo(
    () => getEffectiveCartFillGrams(currentProduct),
    [currentProduct]
  );
  const hasStrains = Boolean(
    currentProduct &&
      Array.isArray(currentProduct.cartStrains) &&
      currentProduct.cartStrains.length > 0
  );
  const availableCartStrains = useMemo(
    () =>
      hasStrains && Array.isArray(currentProduct?.cartStrains)
        ? currentProduct.cartStrains
        : [],
    [hasStrains, currentProduct?.cartStrains]
  );

  useEffect(() => {
    if (selectedProductId) {
      setProductId(selectedProductId);
    }
  }, [selectedProductId]);

  useEffect(() => {
    if (initialLog) {
      setProductId(initialLog.productId);
      const hasLoggedDose =
        initialLog.includeDose !== undefined
          ? Boolean(initialLog.includeDose)
          : initialLog.amount > 0;
      setIncludeDose(hasLoggedDose);
      setAmount(hasLoggedDose ? String(initialLog.amount) : '');
      const prod = products.find((p) => p.id === initialLog.productId);
      setSelectedUnit(initialLog.unit || prod?.unit || 'g');
      if (prod && prod.cartStrains?.length) {
        const matched =
          prod.cartStrains.find((s) => s.id === initialLog.cartStrainId) ||
          prod.cartStrains.find(
            (s) =>
              initialLog.cartStrainName &&
              s.name.trim().toLowerCase() ===
                initialLog.cartStrainName.trim().toLowerCase()
          );
        setSelectedStrainId(matched ? matched.id : '');
      } else {
        setSelectedStrainId('');
      }
      try {
        const d = new Date(initialLog.date);
        d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
        setDate(d.toISOString().slice(0, 16));
      } catch {
        setDate('');
      }
      setRating(initialLog.rating);
      setNotes(initialLog.notes || '');
      setTags(initialLog.tags || []);
      setDeduct(hasLoggedDose ? initialLog.deductedFromStock !== false : true);
    } else {
      setIncludeDose(true);
      setAmount('');
      const prod =
        products.find((p) => p.id === (selectedProductId || productId)) || products[0];
      if (prod && prod.cartStrains?.length) {
        const preselected =
          preselectedCartStrainId &&
          prod.cartStrains.some((s) => s.id === preselectedCartStrainId)
            ? preselectedCartStrainId
            : prod.cartStrains[0].id;
        setSelectedStrainId(preselected);
        const targetStrain = prod.cartStrains.find((s) => s.id === preselected);
        setSelectedUnit(targetStrain?.unit || prod?.unit || 'g');
      } else {
        setSelectedStrainId('');
        setSelectedUnit(prod?.unit || 'g');
      }
      const now = new Date();
      now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
      setDate(now.toISOString().slice(0, 16));
      setRating(4);
      setNotes('');
      setTags([]);
      setDeduct(true);
    }
    setError(null);
  }, [initialLog, isOpen, selectedProductId, preselectedCartStrainId]);

  const unitOptions = useMemo(
    () => getDoseManagerUnitOptions(currentProduct),
    [currentProduct]
  );

  const cartQuickPresets = useMemo(
    () => getCartridgeDoseQuickPresets(currentProduct),
    [currentProduct]
  );

  const parsedAmount = includeDose ? parseFloat(amount) || 0 : 0;
  const stockImpact = useMemo(
    () =>
      formatConvertedStockImpact(
        parsedAmount,
        selectedUnit,
        baseProductUnit,
        currentProduct?.stock || 0,
        effectiveCartFillGrams
      ),
    [
      parsedAmount,
      selectedUnit,
      baseProductUnit,
      currentProduct?.stock,
      effectiveCartFillGrams,
    ]
  );

  const selectedStrainEntry = useMemo(
    () => availableCartStrains.find((s) => s.id === selectedStrainId),
    [availableCartStrains, selectedStrainId]
  );

  useRegisterWorkspaceModal(isOpen);

  const { shouldRender, isClosing, requestClose } = useAnimatedModalLifecycle(
    isOpen,
    onClose,
    180
  );

  if (!shouldRender) return null;

  const handleProductSelectChange = (nextProdId: string) => {
    setProductId(nextProdId);
    const nextProd = products.find((p) => p.id === nextProdId);
    if (nextProd) {
      if (nextProd.cartStrains?.length) {
        const firstStrain = nextProd.cartStrains[0];
        setSelectedStrainId(firstStrain.id);
        setSelectedUnit(firstStrain.unit || nextProd.unit || 'g');
      } else {
        setSelectedStrainId('');
        setSelectedUnit(nextProd.unit || 'g');
      }
    }
  };

  const handleSelectStrainId = (strainId: string) => {
    setSelectedStrainId(strainId);
    const found = availableCartStrains.find((s) => s.id === strainId);
    if (found && found.unit) {
      setSelectedUnit(found.unit);
    }
  };

  const toggleTag = (tag: string) => {
    if (tags.includes(tag)) {
      setTags(tags.filter((t) => t !== tag));
    } else {
      setTags([...tags, tag]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = includeDose ? parseFloat(amount) : 0;
    if (includeDose && (isNaN(numAmount) || numAmount <= 0)) {
      setError('Please enter a valid amount greater than 0, or toggle off Dose.');
      return;
    }
    if (!productId) {
      setError('Please select a product.');
      return;
    }

    const isoDate = date ? new Date(date).toISOString() : new Date().toISOString();

    onSave({
      logId: initialLog ? initialLog.id : undefined,
      productId,
      cartStrainId:
        hasStrains && selectedStrainEntry ? selectedStrainEntry.id : undefined,
      cartStrainName:
        hasStrains && selectedStrainEntry ? selectedStrainEntry.name : undefined,
      includeDose,
      amount: includeDose ? numAmount : 0,
      unit: selectedUnit || baseProductUnit,
      date: isoDate,
      rating,
      notes: notes.trim(),
      tags,
      deductFromStock: includeDose ? deduct : false,
    });
    requestClose();
  };

  return createPortal(
    <div
      onClick={requestClose}
      className={`fixed inset-0 bg-[#030806] qvault-frosted-modal-backdrop z-50 flex items-center justify-center p-3 sm:p-4 ${
        isClosing ? 'animate-fluentBackdropExit' : 'animate-fadeIn'
      }`}
    >
      <div
        data-active-form="true"
        data-modal-flex-shell="true"
        role="dialog"
        aria-modal="true"
        className={`fluent-dialog-surface faceted-modal-surface w-full max-w-lg overflow-hidden flex flex-col max-h-[90dvh] ${
          isClosing ? 'animate-fluentDialogExit' : 'animate-tgModal'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 sm:px-6 py-4 border-b border-[#dceee8]/16 flex justify-between items-center bg-[#04100b]/85 shrink-0">
          <h2 className="text-lg font-bold text-[#e6fff5]">
            {initialLog ? 'Edit Experience Log' : 'Log Experience'}
          </h2>
          <button
            type="button"
            onClick={requestClose}
            aria-label="Close dialog"
            className="fluent-caption-btn fluent-caption-close w-8 h-8 p-0 inline-flex items-center justify-center leading-none text-[#d8f8ea]/80 hover:text-[#e6fff5] rounded-md transition cursor-pointer"
          >
            <X size={18} className="block m-auto" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
          <div
            data-modal-scroll-body="true"
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y p-5 sm:p-6 space-y-4"
          >
          {error && (
            <div className="bg-[#410002] border border-[#93000a] text-[#ffb4ab] px-4 py-2.5 rounded-xl text-xs font-medium">
              {error}
            </div>
          )}

          {/* Product selector — Unboxed section aligned to modal body rail */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1.5">
                <label className="block text-[11px] font-semibold text-[#d8f8ea]/85 uppercase tracking-wider">
                  Item
                </label>
                {isCartProduct && (
                  <span
                    data-testid="dosage-modal-cart-fill-badge"
                    className="text-[11px] font-mono tabular-nums font-semibold text-[#a9f2d5]"
                  >
                    · Fill: {effectiveCartFillGrams} g/cart
                  </span>
                )}
              </div>
              {products.length > 1 ? (
                <select
                  value={productId}
                  onChange={(e) => handleProductSelectChange(e.target.value)}
                  className="emerald-glass-select w-full h-10 bg-[#06120d] border border-[#dceee8]/24 rounded-lg px-3.5 py-2 text-xs font-bold text-[#a9f2d5] focus:outline-none focus:border-[#a9f2d5]"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({parseFloat(Number(p.stock).toFixed(3))} {p.unit}
                      {isCartridgeUnitOrCategory(p.category, p.unit, p)
                        ? ` · ${getEffectiveCartFillGrams(p)} g/cart`
                        : ''}
                      )
                    </option>
                  ))}
                </select>
              ) : (
                <div className="font-bold text-sm text-[#a9f2d5] truncate">
                  {currentProduct ? currentProduct.name : 'Unknown Product'}
                </div>
              )}
            </div>

            {currentProduct && (
              <div className="text-right pl-3 shrink-0 font-mono tabular-nums">
                <div className="text-[11px] font-sans text-[#d8f8ea]/75 uppercase tracking-wider">
                  In Stock
                </div>
                <div className="text-sm font-extrabold text-[#e6fff5]">
                  {parseFloat(Number(currentProduct.stock).toFixed(3))}{' '}
                  {currentProduct.unit}
                </div>
              </div>
            )}
          </div>

          {/* Conditionally Rendered Nested Strain Selector — Unboxed section separated by single 0.65px cool-silver top hairline */}
          {hasStrains && availableCartStrains.length > 0 && (
            <div
              data-testid="dosage-modal-cart-strain-selector"
              data-unboxed-section="true"
              className="element-silhouette-shade-in pt-4 border-t-[0.65px] border-[#dceee8]/18 flex flex-col gap-3"
            >
              <div className="flex flex-col gap-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#a9f2d5] flex items-center gap-2">
                  <Sparkles size={12} className="shrink-0" />
                  <span>
                    Specific Strain (
                    {currentProduct?.productSubType ||
                      currentProduct?.cartType ||
                      currentProduct?.category ||
                      'Nested Batch'}
                    )
                  </span>
                </label>

                <select
                  aria-label="Select cartridge strain for this experience review"
                  data-testid="dosage-modal-cart-strain-dropdown"
                  value={selectedStrainId}
                  onChange={(e) => handleSelectStrainId(e.target.value)}
                  className="emerald-glass-select w-full h-10 bg-[#06120d] border border-[#dceee8]/26 rounded-lg px-3.5 py-2 text-xs font-mono tabular-nums font-bold text-[#a9f2d5] focus:outline-none focus:border-[#a9f2d5] cursor-pointer"
                >
                  {availableCartStrains.map((strain) => {
                    const sUnit = strain.unit || baseProductUnit;
                    return (
                      <option key={strain.id} value={strain.id}>
                        {strain.name}
                        {strain.count !== undefined
                          ? ` (${strain.count} ${sUnit})`
                          : ''}
                      </option>
                    );
                  })}
                  <option value="">General Batch (No Specific Strain)</option>
                </select>
              </div>

              {/* Interactive Strain Option Chips */}
              <div className="flex flex-wrap gap-2">
                {availableCartStrains.map((strain) => {
                  const isActive = selectedStrainId === strain.id;
                  const sUnit = strain.unit || baseProductUnit;
                  return (
                    <button
                      type="button"
                      key={strain.id}
                      data-testid={`dosage-modal-strain-option-${strain.id}`}
                      onClick={() => handleSelectStrainId(strain.id)}
                      className={`px-3.5 py-2 rounded-[5px] border text-xs font-semibold transition cursor-pointer flex items-center gap-2 ${
                        isActive
                          ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5] font-bold'
                          : 'bg-[#081712] text-[#e6fff5] border-[#dceee8]/22 hover:border-[#a9f2d5]/60'
                      }`}
                    >
                      <span>{strain.name}</span>
                      {strain.count !== undefined && (
                        <span
                          className={`font-mono tabular-nums text-[10px] ${
                            isActive ? 'text-[#032419]/85 font-bold' : 'text-[#a9f2d5]'
                          }`}
                        >
                          [{strain.count} {sUnit}]
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {selectedStrainEntry && (
                <div className="text-[11px] text-[#d8f8ea]/85 flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="truncate">
                    <strong className="text-[#e6fff5]">{selectedStrainEntry.name}</strong>
                    {selectedStrainEntry.lineage
                      ? ` · ${selectedStrainEntry.lineage}`
                      : ''}
                  </div>
                  {includeDose &&
                    selectedStrainEntry.count !== undefined &&
                    deduct &&
                    parsedAmount > 0 && (
                      <span className="font-mono tabular-nums text-[10px] text-[#a9f2d5]">
                        {(() => {
                          const sUnit = selectedStrainEntry.unit || baseProductUnit;
                          const { convertedAmount } = convertQuantityBetweenUnits(
                            parsedAmount,
                            selectedUnit,
                            sUnit,
                            effectiveCartFillGrams
                          );
                          const nextVal = Math.max(
                            0,
                            parseFloat(
                              (Number(selectedStrainEntry.count) - convertedAmount).toFixed(3)
                            )
                          );
                          return `Strain count: ${selectedStrainEntry.count} → ${nextVal} ${sUnit}`;
                        })()}
                      </span>
                    )}
                </div>
              )}
            </div>
          )}

          {/* Optional Dose Toggle Switch — Unboxed section separated by 0.65px cool-silver hairline */}
          <div className="pt-4 pb-4 border-t-[0.65px] border-b-[0.65px] border-[#dceee8]/18 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#E6FFF5] block">
                  Include Dose Quantity
                </span>
                <span className="text-[11px] text-[#d8f8ea]/75">
                  {includeDose
                    ? 'Log dose amount & sync stock'
                    : 'Rating, tags & notes only'}
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={includeDose}
                data-testid="dosage-modal-include-dose-toggle"
                onClick={() => setIncludeDose((prev) => !prev)}
                className={`px-3 py-1.5 rounded-[4px] border text-xs font-mono tabular-nums font-bold transition cursor-pointer shrink-0 ${
                  includeDose
                    ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                    : 'bg-[#06140f]/80 text-[#d8f8ea]/80 border-[#dceee8]/20 hover:border-[#a9f2d5]/50'
                }`}
              >
                <span>{includeDose ? 'Dose ON' : 'Dose OFF'}</span>
              </button>
            </div>

            {includeDose && (
              <div
                data-testid="dosage-modal-dose-input-well"
                className="space-y-3 pt-1"
              >
                {isCartProduct && cartQuickPresets.length > 0 && (
                  <div
                    data-testid="dosage-modal-cart-quick-presets"
                    className="flex flex-wrap items-center gap-1.5"
                  >
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#d8f8ea]/80 mr-0.5">
                      Quick Presets ({effectiveCartFillGrams} g/cart):
                    </span>
                    {cartQuickPresets.map((preset) => {
                      const isPresetActive =
                        parseFloat(amount) === preset.amount &&
                        normalizeUnitKey(selectedUnit) ===
                          normalizeUnitKey(preset.unit);
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          data-testid={`dosage-cart-preset-${preset.id}`}
                          onClick={() => {
                            setAmount(String(preset.amount));
                            setSelectedUnit(preset.unit);
                          }}
                          className={`px-2 py-1 rounded-[4px] text-[11px] font-mono tabular-nums font-bold transition cursor-pointer border ${
                            isPresetActive
                              ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                              : 'bg-[#06140f] text-[#a9f2d5] border-[#dceee8]/24 hover:border-[#a9f2d5]/70'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                )}

                <div
                  data-testid="dosage-quantity-datetime-row"
                  className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-end"
                >
                  <div className="min-w-0">
                    <label className="h-5 flex items-center text-[11px] font-bold uppercase tracking-wider text-[#d8f8ea]/85 mb-1.5 whitespace-nowrap truncate">
                      Dose &amp; Unit *
                    </label>
                    <div className="grid grid-cols-[minmax(84px,1fr)_minmax(108px,1.15fr)] items-center gap-2 h-10">
                      <input
                        type="number"
                        step="any"
                        min="0"
                        required={includeDose}
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        placeholder="e.g. 1.0"
                        data-testid="dosage-amount-input"
                        className="w-full h-10 bg-[#06120d] border border-[#dceee8]/24 rounded-xl px-3 text-xs text-[#E6FFF5] font-mono tabular-nums placeholder-[#d8f8ea]/35 focus:outline-none focus:border-[#a9f2d5]"
                      />
                      <select
                        value={selectedUnit}
                        onChange={(e) => setSelectedUnit(e.target.value)}
                        aria-label="Unit of measurement for quantity used"
                        data-testid="dosage-unit-select"
                        className="w-full h-10 bg-[#06100c] border border-[#dceee8]/26 hover:border-[#a9f2d5]/60 rounded-xl px-2.5 text-xs font-mono font-bold text-[#a9f2d5] focus:outline-none focus:border-[#a9f2d5] cursor-pointer truncate"
                      >
                        {unitOptions.map((u) => (
                          <option key={u.value} value={u.value}>
                            {u.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="min-w-0">
                    <label className="h-5 flex items-center text-[11px] font-bold uppercase tracking-wider text-[#d8f8ea]/85 mb-1.5 whitespace-nowrap truncate">
                      Date &amp; Time
                    </label>
                    <input
                      type="datetime-local"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      data-testid="dosage-datetime-input"
                      className="w-full h-10 bg-[#06120d] border border-[#dceee8]/24 rounded-xl px-3 text-[#e6fff5] focus:outline-none focus:border-[#a9f2d5] text-xs"
                    />
                  </div>
                </div>

                {/* Live Unit Conversion & Stock Deduction Readout — Unboxed */}
                {currentProduct && parsedAmount > 0 && (
                  <div
                    data-testid="dosage-unit-conversion-preview"
                    className="py-1.5 flex items-center justify-between gap-2 text-xs font-mono tabular-nums"
                  >
                    <div className="flex items-center gap-2 text-[#a9f2d5]">
                      <ArrowRightLeft size={13} className="shrink-0" />
                      <span>{stockImpact.summaryText}</span>
                    </div>
                    {stockImpact.isConverted && (
                      <span className="text-[11px] text-[#d8f8ea]/75 shrink-0">
                        Base: {baseProductUnit}
                        {isCartProduct ? ` (${effectiveCartFillGrams} g/cart)` : ''}
                      </span>
                    )}
                  </div>
                )}

                <div className="flex items-center gap-2.5 pt-0.5">
                  <input
                    type="checkbox"
                    id="deduct-checkbox"
                    checked={deduct}
                    onChange={(e) => setDeduct(e.target.checked)}
                    className="w-4 h-4 accent-[#a9f2d5] rounded cursor-pointer"
                  />
                  <label
                    htmlFor="deduct-checkbox"
                    className="text-xs text-[#d8f8ea]/85 cursor-pointer"
                  >
                    {hasStrains && selectedStrainEntry
                      ? `Auto-deduct from batch & "${selectedStrainEntry.name}" strain stock`
                      : 'Auto-deduct from batch stock'}
                  </label>
                </div>
              </div>
            )}

            {!includeDose && (
              <div>
                <label className="h-5 flex items-center text-[11px] font-bold uppercase tracking-wider text-[#d8f8ea]/85 mb-1.5 whitespace-nowrap truncate">
                  Date &amp; Time
                </label>
                <input
                  type="datetime-local"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full h-10 bg-[#06120d] border border-[#dceee8]/24 rounded-xl px-3 text-[#e6fff5] focus:outline-none focus:border-[#a9f2d5] text-xs"
                />
              </div>
            )}
          </div>

          <div className="pb-4 border-b border-[#dceee8]/16">
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#d8f8ea]/85 mb-1.5">
              Rating
            </label>
            <div className="flex items-center justify-between py-1">
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    type="button"
                    key={star}
                    onClick={() => setRating(star)}
                    className="p-1 hover:scale-110 transition !border-0 !bg-transparent !shadow-none cursor-pointer"
                    aria-label={`Rate ${star} stars`}
                  >
                    <Star
                      size={22}
                      className={
                        star <= rating
                          ? 'fill-amber-300 text-amber-300'
                          : 'text-[#a9f2d5]/25'
                      }
                    />
                  </button>
                ))}
              </div>
              <span className="text-xs font-bold font-mono tabular-nums text-[#a9f2d5]">
                {rating} / 5
              </span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#d8f8ea]/85 mb-1.5">
              Effects
            </label>
            <div className="flex flex-wrap gap-1.5">
              {COMMON_TAGS.map((tag) => {
                const isSelected = tags.includes(tag);
                return (
                  <button
                    type="button"
                    key={tag}
                    data-active={isSelected ? 'true' : 'false'}
                    onClick={() => toggleTag(tag)}
                    className={`px-3 py-1 rounded-[4px] text-xs font-bold transition cursor-pointer border ${
                      isSelected
                        ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                        : 'bg-[#06140f]/80 text-[#d8f8ea]/85 hover:bg-[#0b2219] hover:text-[#e6fff5] border-[#dceee8]/22'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#d8f8ea]/85 mb-1.5">
              Notes
            </label>
            <AutoFitNoteTextarea
              minRows={3}
              maxRows={6}
              value={notes}
              onChange={setNotes}
              placeholder="Onset, clarity, relaxation, duration..."
            />
          </div>

          </div>

          <div
            data-modal-footer-bar="true"
            className="shrink-0 qvault-geometric-action-bar flex items-center justify-between gap-3"
          >
            {initialLog && onDeleteLog ? (
              <button
                type="button"
                data-testid="dosage-modal-delete-log-btn"
                onClick={() => {
                  onDeleteLog(initialLog);
                  requestClose();
                }}
                className="qvault-micro-icon-danger-btn h-10 px-3 rounded-[4px] text-xs font-bold text-[#ffb4ab] inline-flex items-center gap-1.5 cursor-pointer transition"
              >
                <Trash2 size={14} />
                <span>Delete</span>
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center justify-end gap-3 ml-auto">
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
                {initialLog ? 'Update Experience' : 'Save Experience'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};
