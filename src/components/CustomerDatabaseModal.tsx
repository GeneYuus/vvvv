import React, { useState, useMemo, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import type {
  Customer,
  CustomerTransaction,
  Product,
  CategoryDefinition,
} from '../types.ts';
import {
  BUYER_TIER_ORDER,
  DEFAULT_BUYER_TIER_RATES,
  normalizeBuyerTierRates,
  clampBuyerTierRatePct,
  getBuyerTierRatePct,
  formatBuyerTierRatePct,
  applyBuyerTierRateToUnitPrice,
  resolveCanonicalBuyerTierName,
  computeCustomerCommissionAndReserveSummary,
  CustomerInput,
  getDefaultPartialPaymentFeePct,
  formatDisplayPaymentDate,
  formatDisplayPaymentDateTime,
  PRODUCT_CATEGORIES,
  mergeUniqueStringsCaseInsensitive,
} from '../utils/apothecaryStore.ts';
import { useAnimatedModalLifecycle } from '../utils/fluentSizing.ts';
import { useRegisterWorkspaceModal } from '../utils/modalCoordinator.ts';
import { AutoFitNoteText, AutoFitNoteTextarea } from './AutoFitNote.tsx';
import {
  X,
  Users,
  UserPlus,
  Search,
  Edit2,
  Trash2,
  FileText,
  Clock,
  ChevronDown,
  ChevronUp,
  Package,
} from 'lucide-react';

interface CustomerDatabaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  customers: Customer[];
  buyerTierRates?: Record<string, number>;
  transactions: CustomerTransaction[];
  products: Product[];
  categories?: CategoryDefinition[];
  onAddCustomer: (
    data: CustomerInput,
    nextBuyerTierRates?: Record<string, number>
  ) => void;
  onUpdateCustomer: (
    id: string,
    data: Partial<CustomerInput>,
    nextBuyerTierRates?: Record<string, number>
  ) => void;
  onUpdateBuyerTierRates?: (nextRates: Record<string, number>) => void;
  onDeleteCustomer: (id: string) => void;
}

const EMPTY_CATEGORY_DEFS: CategoryDefinition[] = [];

export const CustomerDatabaseModal: React.FC<CustomerDatabaseModalProps> = ({
  isOpen,
  onClose,
  customers,
  buyerTierRates,
  transactions,
  products,
  categories = EMPTY_CATEGORY_DEFS,
  onAddCustomer,
  onUpdateCustomer,
  onDeleteCustomer,
}) => {
  const normalizedBuyerTierRates = useMemo(
    () => normalizeBuyerTierRates(buyerTierRates),
    [buyerTierRates]
  );
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingCustomerId, setEditingCustomerId] = useState<string | null>(null);
  const [expandedCustomerId, setExpandedCustomerId] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement | null>(null);

  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [tier, setTier] = useState('VIP');
  const [tierRateDrafts, setTierRateDrafts] = useState<Record<string, string>>(() => ({
    Standard: String(DEFAULT_BUYER_TIER_RATES.Standard),
    Regular: String(DEFAULT_BUYER_TIER_RATES.Regular),
    VIP: String(DEFAULT_BUYER_TIER_RATES.VIP),
    Wholesale: String(DEFAULT_BUYER_TIER_RATES.Wholesale),
  }));
  const [showAllTierRates, setShowAllTierRates] = useState(false);
  const [commissionRatePct, setCommissionRatePct] = useState(() =>
    String(getDefaultPartialPaymentFeePct())
  );
  const [preferredCategories, setPreferredCategories] = useState<string[]>([
    'Flower',
  ]);
  const [paymentPreference, setPaymentPreference] = useState('');
  const [fulfillmentPreference, setFulfillmentPreference] = useState('');
  const [reserveHolderTag, setReserveHolderTag] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const buildTierRateDraftStrings = (sourceRates: Record<string, number>) => {
    const normalized = normalizeBuyerTierRates(sourceRates);
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(normalized)) {
      out[k] = String(v);
    }
    return out;
  };

  const resolveDraftTierRatesNumbers = (): Record<string, number> => {
    const resolved: Record<string, number> = { ...normalizedBuyerTierRates };
    for (const [k, rawStr] of Object.entries(tierRateDrafts)) {
      const canonical = resolveCanonicalBuyerTierName(k);
      resolved[canonical] = clampBuyerTierRatePct(
        rawStr,
        normalizedBuyerTierRates[canonical] ?? 0
      );
    }
    return resolved;
  };

  const updateSingleTierRateDraft = (tierKey: string, nextVal: string) => {
    const canonical = resolveCanonicalBuyerTierName(tierKey);
    setTierRateDrafts((prev) => ({
      ...prev,
      [canonical]: nextVal,
    }));
  };

  const activeCanonicalTier = resolveCanonicalBuyerTierName(tier);
  const activeTierDraftStr =
    tierRateDrafts[activeCanonicalTier] ??
    String(getBuyerTierRatePct(activeCanonicalTier, normalizedBuyerTierRates));
  const activeTierResolvedPct = clampBuyerTierRatePct(
    activeTierDraftStr,
    getBuyerTierRatePct(activeCanonicalTier, normalizedBuyerTierRates)
  );
  const activeTierSampleRetail = applyBuyerTierRateToUnitPrice(100, activeCanonicalTier, {
    ...normalizedBuyerTierRates,
    [activeCanonicalTier]: activeTierResolvedPct,
  });

  useEffect(() => {
    if (showForm && formRef.current) {
      const timer = setTimeout(() => {
        formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [showForm, editingCustomerId]);

  const filteredCustomers = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.contact && c.contact.toLowerCase().includes(q)) ||
        (c.tier && c.tier.toLowerCase().includes(q)) ||
        (c.notes && c.notes.toLowerCase().includes(q)) ||
        (c.paymentPreference &&
          c.paymentPreference.toLowerCase().includes(q)) ||
        (c.fulfillmentPreference &&
          c.fulfillmentPreference.toLowerCase().includes(q))
    );
  }, [customers, search]);

  const availableCategoryNames = useMemo(() => {
    const baseNames =
      categories.length > 0
        ? categories.map((c) => c.name)
        : [...PRODUCT_CATEGORIES];
    const productCatNames = products.map((p) => p.category).filter(Boolean);
    return mergeUniqueStringsCaseInsensitive(
      baseNames,
      productCatNames,
      preferredCategories
    );
  }, [categories, products, preferredCategories]);

  useRegisterWorkspaceModal(isOpen);

  const { shouldRender, isClosing, requestClose } = useAnimatedModalLifecycle(
    isOpen,
    onClose,
    180
  );

  if (!shouldRender) return null;

  const openNewForm = () => {
    setEditingCustomerId(null);
    setName('');
    setContact('');
    setTier('VIP');
    setTierRateDrafts(buildTierRateDraftStrings(normalizedBuyerTierRates));
    setShowAllTierRates(false);
    setCommissionRatePct(String(getDefaultPartialPaymentFeePct()));
    setPreferredCategories(['Flower']);
    setPaymentPreference('Direct Margin Settlement · Custom Late Fee Rate');
    setFulfillmentPreference('Sealed 4oz Reserve Set');
    setReserveHolderTag('');
    setNotes('');
    setError(null);
    setShowForm(true);
  };

  const openEditForm = (cust: Customer) => {
    const summary = computeCustomerCommissionAndReserveSummary(
      cust,
      transactions,
      products
    );
    setEditingCustomerId(cust.id);
    setName(cust.name);
    setContact(cust.contact || '');
    setTier(resolveCanonicalBuyerTierName(cust.tier || 'Standard'));
    setTierRateDrafts(buildTierRateDraftStrings(normalizedBuyerTierRates));
    setShowAllTierRates(false);
    setCommissionRatePct(String(summary.defaultLateFeePct));
    setPreferredCategories(
      cust.preferredCategories && cust.preferredCategories.length > 0
        ? cust.preferredCategories
        : ['Flower']
    );
    setPaymentPreference(cust.paymentPreference || '');
    setFulfillmentPreference(cust.fulfillmentPreference || '');
    setReserveHolderTag(cust.reserveHolderTag || cust.name);
    setNotes(cust.notes || '');
    setError(null);
    setShowForm(true);
  };

  const togglePreferredCategory = (catName: string) => {
    setPreferredCategories((prev) =>
      prev.includes(catName)
        ? prev.filter((c) => c !== catName)
        : [...prev, catName]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Customer name is required.');
      return;
    }

    const nextTierRates = resolveDraftTierRatesNumbers();

    const payload: CustomerInput = {
      name: name.trim(),
      contact: contact.trim(),
      tier: resolveCanonicalBuyerTierName(tier),
      commissionRatePct: Math.max(
        0,
        Math.min(1000, parseFloat(commissionRatePct) || 0)
      ),
      commissionPaidOut: 0,
      preferredCategories,
      paymentPreference: paymentPreference.trim(),
      fulfillmentPreference: fulfillmentPreference.trim(),
      reserveHolderTag: reserveHolderTag.trim() || name.trim(),
      notes: notes.trim(),
    };

    if (editingCustomerId) {
      onUpdateCustomer(editingCustomerId, payload, nextTierRates);
    } else {
      onAddCustomer(payload, nextTierRates);
    }
    setShowForm(false);
    setEditingCustomerId(null);
    setShowAllTierRates(false);
  };

  const totalRevenue = transactions.reduce(
    (acc, t) => acc + (t.totalPrice || 0),
    0
  );

  return createPortal(
    <div
      onClick={requestClose}
      role="dialog"
      aria-modal="true"
      aria-label="Buyers and Reserves"
      className={`fixed inset-0 bg-[#030806] qvault-frosted-modal-backdrop z-50 flex items-center justify-center p-3 sm:p-4 ${
        isClosing ? 'animate-fluentBackdropExit' : 'animate-fadeIn'
      }`}
    >
      <div
        data-modal-flex-shell="true"
        onClick={(e) => e.stopPropagation()}
        className={`relative bg-[#030806] fluent-dialog-surface faceted-modal-surface rounded-3xl border border-[#a9f2d5]/38 w-full max-w-3xl overflow-hidden flex flex-col max-h-[90dvh] ${
          isClosing ? 'animate-fluentDialogExit' : 'animate-tgModal'
        }`}
      >

        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-[#a9f2d5]/25 flex justify-between items-center bg-[#061510]/90 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#071c14] border border-[#a9f2d5]/35 flex items-center justify-center text-[#a9f2d5]">
              <Users size={16} />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#e6fff5] leading-tight">
                Buyers &amp; Reserves
              </h2>
              <span className="text-[11px] text-[#a9f2d5]">
                {customers.length} buyers · ${totalRevenue.toFixed(2)} sales
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={requestClose}
            aria-label="Close dialog"
            className="w-8 h-8 p-0 inline-flex items-center justify-center leading-none text-[#a9f2d5]/80 hover:text-[#e6fff5] rounded-full hover:bg-[#a9f2d5]/15 transition cursor-pointer"
          >
            <X size={18} className="block m-auto" />
          </button>
        </div>

        {/* Body */}
        <div
          data-modal-scroll-body="true"
          className="p-4 sm:p-6 overflow-y-auto overscroll-contain touch-pan-y space-y-5 flex-1 min-h-0"
        >
          {/* Top Search + Add Customer Bar */}
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search size={14} className="absolute left-3.5 top-3 text-[#a9f2d5]/75" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search buyers, tiers, or reserves..."
                className="w-full bg-[#030806] border border-[#a9f2d5]/35 rounded-full pl-9 pr-4 py-2 text-xs text-[#e6fff5] placeholder-[#a9f2d5]/45 focus:outline-none focus:border-[#a9f2d5]"
              />
            </div>
            <button
              type="button"
              onClick={openNewForm}
              className="bg-[#a9f2d5] hover:brightness-105 text-[#032419] font-bold text-xs px-4 py-2 rounded-full flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
            >
              <UserPlus size={14} />
              <span>Add Buyer</span>
            </button>
          </div>

          {/* Add / Edit Customer Form — Unboxed on 0.65px Cool-Silver Hairline */}
          {showForm && (
            <form
              ref={formRef}
              onSubmit={handleSubmit}
              data-unboxed-section="true"
              className="pt-4 pb-5 border-y-[0.65px] border-[#dceee8]/18 space-y-4 animate-fadeIn"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#a9f2d5]">
                  {editingCustomerId ? 'Edit Buyer' : 'New Buyer'}
                </span>
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="px-2.5 py-1 rounded-lg bg-[#030806] border border-[#a9f2d5]/25 text-xs text-[#d8f8ea]/80 hover:text-[#e6fff5] cursor-pointer"
                >
                  Cancel
                </button>
              </div>

              {error && (
                <div className="text-xs text-[#ffb4ab] bg-[#410002] border border-[#93000a] px-3.5 py-2.5 rounded-xl">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                <div className="min-w-0">
                  <label className="h-5 flex items-center text-[10px] font-bold uppercase text-[#d8f8ea] mb-1 whitespace-nowrap truncate">
                    Buyer Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Kyle"
                    className="w-full h-10 bg-[#030806] border border-[#a9f2d5]/35 rounded-xl px-3.5 text-xs text-[#e6fff5] focus:outline-none focus:border-[#a9f2d5]"
                  />
                </div>
                <div className="min-w-0">
                  <label className="h-5 flex items-center text-[10px] font-bold uppercase text-[#d8f8ea] mb-1 whitespace-nowrap truncate">
                    Contact / Role
                  </label>
                  <input
                    type="text"
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                    placeholder="Phone, Signal, or Role"
                    className="w-full h-10 bg-[#030806] border border-[#a9f2d5]/35 rounded-xl px-3.5 text-xs text-[#e6fff5] focus:outline-none focus:border-[#a9f2d5]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
                <div className="min-w-0">
                  <label className="h-5 flex items-center text-[10px] font-bold uppercase text-[#d8f8ea] mb-1 whitespace-nowrap truncate">
                    Pricing Tier
                  </label>
                  <select
                    value={activeCanonicalTier}
                    onChange={(e) => setTier(e.target.value)}
                    data-testid="customer-modal-tier-select"
                    className="w-full h-10 bg-[#030806] border border-[#a9f2d5]/35 rounded-xl px-3.5 text-xs text-[#e6fff5] focus:outline-none focus:border-[#a9f2d5]"
                  >
                    {BUYER_TIER_ORDER.map((tierOption) => {
                      const draftRate = clampBuyerTierRatePct(
                        tierRateDrafts[tierOption],
                        getBuyerTierRatePct(tierOption, normalizedBuyerTierRates)
                      );
                      return (
                        <option key={tierOption} value={tierOption}>
                          {tierOption} ({formatBuyerTierRatePct(draftRate)})
                        </option>
                      );
                    })}
                  </select>
                  <p className="mt-1 text-[10px] font-mono tabular-nums text-[#d8f8ea]/70">
                    Shared {activeCanonicalTier} rate · $100 retail → $
                    {activeTierSampleRetail.toFixed(2)}
                  </p>
                </div>

                <div className="min-w-0">
                  <div className="h-5 flex items-center justify-between gap-2 mb-1">
                    <label className="text-[10px] font-bold uppercase text-[#a9f2d5] whitespace-nowrap truncate">
                      {activeCanonicalTier} Charge Rate (%)
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowAllTierRates((prev) => !prev)}
                      className="text-[10px] font-semibold text-[#a9f2d5]/90 hover:text-[#e6fff5] cursor-pointer whitespace-nowrap"
                    >
                      {showAllTierRates ? 'Hide All' : 'All Tiers'}
                    </button>
                  </div>
                  <div className="relative flex items-center h-10">
                    <input
                      type="number"
                      step="0.5"
                      min="-100"
                      max="1000"
                      placeholder="0"
                      value={activeTierDraftStr}
                      onChange={(e) =>
                        updateSingleTierRateDraft(activeCanonicalTier, e.target.value)
                      }
                      data-testid="customer-modal-tier-rate-input"
                      data-single-border-suffix="true"
                      className="w-full h-10 bg-[#030806] border border-[#a9f2d5]/55 focus:border-[#e6fff5] rounded-xl pl-3.5 pr-8 text-xs font-mono tabular-nums font-bold text-[#e6fff5] placeholder-[#a9f2d5]/55 focus:outline-none"
                    />
                    <span className="pointer-events-none select-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono tabular-nums font-bold text-[#a9f2d5] leading-none">
                      %
                    </span>
                  </div>
                </div>
              </div>

              {showAllTierRates && (
                <div
                  data-unboxed-section="true"
                  className="pt-2.5 border-t-[0.65px] border-[#dceee8]/16 grid grid-cols-2 sm:grid-cols-4 gap-2.5"
                >
                  {BUYER_TIER_ORDER.map((tierOption) => {
                    const rawVal =
                      tierRateDrafts[tierOption] ??
                      String(getBuyerTierRatePct(tierOption, normalizedBuyerTierRates));
                    return (
                      <div key={tierOption} className="min-w-0">
                        <label className="block text-[10px] font-bold uppercase text-[#d8f8ea]/80 mb-1">
                          {tierOption}
                        </label>
                        <div className="relative flex items-center h-9">
                          <input
                            type="number"
                            step="0.5"
                            min="-100"
                            max="1000"
                            value={rawVal}
                            onChange={(e) =>
                              updateSingleTierRateDraft(tierOption, e.target.value)
                            }
                            data-single-border-suffix="true"
                            className="w-full h-9 bg-[#030806] border border-[#dceee8]/24 focus:border-[#a9f2d5] rounded-xl pl-3 pr-7 text-xs font-mono tabular-nums font-bold text-[#e6fff5] focus:outline-none"
                          />
                          <span className="pointer-events-none select-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-mono tabular-nums font-bold text-[#a9f2d5] leading-none">
                            %
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <div className="min-w-0">
                  <label className="h-5 flex items-center text-[10px] font-bold uppercase text-[#a9f2d5] mb-1 whitespace-nowrap truncate">
                    Late Fee (%)
                  </label>
                  <div className="relative flex items-center h-10">
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      max="1000"
                      placeholder="5"
                      value={commissionRatePct}
                      onChange={(e) => setCommissionRatePct(e.target.value)}
                      data-testid="customer-modal-comm-pct-input"
                      data-single-border-suffix="true"
                      className="w-full h-10 bg-[#030806] border border-[#a9f2d5]/55 focus:border-[#e6fff5] rounded-xl pl-3.5 pr-8 text-xs font-mono tabular-nums font-bold text-[#e6fff5] placeholder-[#a9f2d5]/55 focus:outline-none"
                    />
                    <span className="pointer-events-none select-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono tabular-nums font-bold text-[#a9f2d5] leading-none">
                      %
                    </span>
                  </div>
                </div>
                <div className="min-w-0">
                  <label className="h-5 flex items-center text-[10px] font-bold uppercase text-[#d8f8ea] mb-1 whitespace-nowrap truncate">
                    Payment Pref
                  </label>
                  <input
                    type="text"
                    value={paymentPreference}
                    onChange={(e) => setPaymentPreference(e.target.value)}
                    placeholder="Direct Settlement"
                    className="w-full h-10 bg-[#030806] border border-[#a9f2d5]/35 rounded-xl px-3.5 text-xs text-[#e6fff5] focus:outline-none focus:border-[#a9f2d5]"
                  />
                </div>
                <div className="min-w-0">
                  <label className="h-5 flex items-center text-[10px] font-bold uppercase text-amber-300 mb-1 whitespace-nowrap truncate">
                    Reserve Tag Link
                  </label>
                  <input
                    type="text"
                    value={reserveHolderTag}
                    onChange={(e) => setReserveHolderTag(e.target.value)}
                    placeholder="Kyle / Jacob / Johnnie"
                    className="w-full h-10 bg-[#030806] border border-[#a9f2d5]/35 rounded-xl px-3.5 text-xs text-[#e6fff5] focus:outline-none focus:border-amber-300"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-[#d8f8ea] mb-1.5">
                  Categories
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {availableCategoryNames.map((cat) => {
                    const active = preferredCategories.some(
                      (c) => c.trim().toLowerCase() === cat.trim().toLowerCase()
                    );
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => togglePreferredCategory(cat)}
                        className={`px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer border transition ${
                          active
                            ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                            : 'bg-[#030806] text-[#d8f8ea]/80 border-[#dceee8]/22 hover:border-[#a9f2d5]/55'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-[#d8f8ea] mb-1.5">
                  Notes
                </label>
                <AutoFitNoteTextarea
                  value={notes}
                  onChange={setNotes}
                  minRows={2}
                  maxRows={5}
                  placeholder="Preferred strains, pricing terms, delivery notes..."
                  className="w-full bg-[#030806] border border-[#a9f2d5]/35 rounded-xl px-3.5 py-2.5 text-[#e6fff5] focus:outline-none focus:border-[#a9f2d5]"
                />
              </div>

              <div className="pt-3 border-t border-[#a9f2d5]/15 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setEditingCustomerId(null);
                  }}
                  className="qvault-obsidian-ghost-cancel-btn w-auto shrink-0 px-4 py-2 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="qvault-emerald-liquid-cta-btn w-auto shrink-0 px-4 py-2 text-xs"
                >
                  {editingCustomerId ? 'Save Changes' : 'Save Buyer'}
                </button>
              </div>
            </form>
          )}

          {/* Customer Cards List */}
          {filteredCustomers.length === 0 ? (
            <div className="text-center py-8 px-4">
              <p className="text-xs text-[#d8f8ea]/75">
                No buyers found.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#dceee8]/16">
              {filteredCustomers.map((cust) => {
                const custTxs = transactions.filter(
                  (t) =>
                    t.customerId === cust.id ||
                    t.customerName.toLowerCase() === cust.name.toLowerCase()
                );
                const summary = computeCustomerCommissionAndReserveSummary(
                  cust,
                  transactions,
                  products
                );
                const isExpanded = expandedCustomerId === cust.id;

                return (
                  <div
                    key={cust.id}
                    data-unboxed-section="true"
                    className="py-4 first:pt-1 transition"
                  >
                    <div className="space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-bold text-[#e6fff5]">
                              {cust.name}
                            </span>
                            <span className="text-xs font-bold text-[#a9f2d5]">
                              · {resolveCanonicalBuyerTierName(cust.tier || 'Standard')} (
                              {formatBuyerTierRatePct(
                                getBuyerTierRatePct(cust.tier, normalizedBuyerTierRates)
                              )}
                              ) · {summary.defaultLateFeePct}% late fee
                            </span>
                            {cust.contact && (
                              <span className="text-[11px] text-[#d8f8ea]/80">
                                · {cust.contact}
                              </span>
                            )}
                          </div>
                          {cust.notes && (
                            <AutoFitNoteText
                              text={cust.notes}
                              variant="customer-note"
                              className="text-[#d8f8ea]/90"
                            />
                          )}
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-2 border-t sm:border-t-0 border-[#a9f2d5]/20 pt-2 sm:pt-0">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedCustomerId(isExpanded ? null : cust.id)
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-[#061510] hover:bg-[#0b231b] text-[#a9f2d5] border border-[#a9f2d5]/35 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                          >
                            <span>Ledger</span>
                            {isExpanded ? (
                              <ChevronUp size={12} />
                            ) : (
                              <ChevronDown size={12} />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditForm(cust)}
                            aria-label={`Edit customer ${cust.name}`}
                            className="p-1.5 rounded-lg bg-[#061510] hover:bg-[#0b231b] text-[#d8f8ea] hover:text-white border border-[#a9f2d5]/35 cursor-pointer"
                          >
                            <Edit2 size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteCustomer(cust.id)}
                            aria-label={`Delete customer ${cust.name}`}
                            className="p-1.5 rounded-lg bg-[#061510] hover:bg-[#410002] text-[#ffb4ab] border border-[#93000a]/60 cursor-pointer"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>

                      {/* Compact True Margin ("What I Make vs. What Was Paid") & Reserve Metrics Row */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono tabular-nums pt-2 border-t border-[#a9f2d5]/15">
                        <div>
                          <span className="text-[10px] text-[#a9f2d5] block">
                            What Was Paid (Cost)
                          </span>
                          <span className="font-bold text-[#e6fff5]">
                            ${summary.whatWasPaidTotalCost.toFixed(2)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-[#a9f2d5] block">
                            Buyer Paid In
                          </span>
                          <span className="font-bold text-[#e6fff5]">
                            ${summary.totalCollectedPaid.toFixed(2)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-[#a9f2d5] block">
                            What I Make (Net)
                          </span>
                          <span className="font-bold text-[#a9f2d5]">
                            {summary.whatIMakeCombinedWithReserves >= 0 ? '+' : '-'}$
                            {Math.abs(summary.whatIMakeCombinedWithReserves).toFixed(2)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-amber-300 block">
                            Reserve Set
                          </span>
                          <span className="font-bold text-[#e6fff5]">
                            {summary.linkedReserveProducts.length} items ($
                            {summary.reserveRetailTotal.toFixed(2)})
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Expandable Customer Transactions & Reserve Batches List — Unboxed on 0.65px Cool-Silver Hairlines */}
                    {isExpanded && (
                      <div className="border-t border-[#dceee8]/18 px-4 py-3.5 space-y-3">
                        {summary.linkedReserveProducts.length > 0 && (
                          <div className="space-y-1.5 pb-2.5 border-b border-[#dceee8]/16">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1">
                              <Package size={11} />
                              <span>
                                Reserved ({summary.linkedReserveProducts.length})
                              </span>
                            </div>
                            <div className="divide-y divide-[#dceee8]/14">
                              {summary.linkedReserveProducts.map((rp) => (
                                <div
                                  key={rp.id}
                                  className="py-2 flex items-center justify-between text-xs"
                                >
                                  <span className="font-bold text-white truncate">
                                    {rp.name}
                                  </span>
                                  <span className="font-mono tabular-nums text-amber-300 shrink-0 ml-2">
                                    {Number(rp.stock).toFixed(1)}
                                    {rp.unit}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        <div className="text-[10px] font-bold uppercase tracking-wider text-[#d8f8ea] mb-1">
                          Sales · {cust.name}
                        </div>
                        {custTxs.length === 0 ? (
                          <p className="text-xs text-[#a9f2d5]/70 italic">
                            No sales recorded yet.
                          </p>
                        ) : (
                          <div className="divide-y divide-[#dceee8]/16">
                            {custTxs.map((tx) => {
                              const prod = products.find(
                                (p) => p.id === tx.productId
                              );
                              return (
                                <div
                                  key={tx.id}
                                  className="py-2.5 first:pt-1 last:pb-0.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                                >
                                  <div className="space-y-0.5">
                                    <div className="font-bold text-white flex items-center gap-2">
                                      <span>{prod?.name || 'Product'}</span>
                                      <span className="text-[#a9f2d5] font-mono tabular-nums">
                                        {tx.amount} {tx.unit} @ $
                                        {tx.unitPrice.toFixed(2)}/{tx.unit}
                                      </span>
                                    </div>
                                    {tx.customerNotes && (
                                      <div className="text-amber-200/90 flex items-start gap-1">
                                        <FileText
                                          size={11}
                                          className="shrink-0 mt-1"
                                        />
                                        <AutoFitNoteText
                                          text={tx.customerNotes}
                                          variant="customer-note"
                                          className="text-amber-200/90 flex-1"
                                        />
                                      </div>
                                    )}
                                    <div className="pt-0.5 text-[10px] text-[#d8f8ea] flex flex-wrap items-center gap-1.5 font-mono">
                                      <span className="qvault-date-log-badge px-2.5 py-0.5">
                                        <Clock size={10} className="text-[#a9f2d5] shrink-0" />
                                        <span>
                                          {formatDisplayPaymentDate(
                                            tx.paymentDateFormatted || tx.date
                                          )}
                                        </span>
                                      </span>
                                      {tx.paymentStatus !== 'partially_paid' && (
                                        <span
                                          data-testid="payment-settled-time-badge"
                                          className="qvault-date-log-badge px-2.5 py-0.5 text-[#a9f2d5]"
                                        >
                                          <Clock size={10} className="text-[#a9f2d5] shrink-0" />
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
                                  </div>
                                  <div className="text-right font-mono tabular-nums">
                                    <div className="font-black text-amber-300 text-sm">
                                      ${tx.totalPrice.toFixed(2)}
                                    </div>
                                    {tx.paymentStatus === 'partially_paid' &&
                                      (Number(tx.remainingBalance) || 0) > 0 && (
                                        <div className="text-[10px] text-rose-300 font-bold">
                                          Due: ${Number(tx.remainingBalance).toFixed(2)}
                                        </div>
                                      )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div
          data-modal-footer-bar="true"
          className="shrink-0 qvault-geometric-action-bar flex justify-end"
        >
          <button
            type="button"
            onClick={requestClose}
            className="qvault-obsidian-ghost-cancel-btn text-xs"
          >
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
