import React, { useState, useMemo, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import type {
  Customer,
  CustomerTransaction,
  Product,
  CategoryDefinition,
} from '../types.ts';
import type { PlatformDesignMode } from '../utils/platform.ts';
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
  computeProductPricingMath,
  CustomerInput,
  getDefaultPartialPaymentFeePct,
  formatDisplayPaymentDate,
  formatDisplayPaymentDateTime,
  PRODUCT_CATEGORIES,
  mergeUniqueStringsCaseInsensitive,
  resolveTransactionCostBasis,
} from '../utils/apothecaryStore.ts';
import { MatrixNumber } from './MatrixNumber.tsx';
import { AutoFitNoteText, AutoFitNoteTextarea } from './AutoFitNote.tsx';
import { EmptyFractalGlassLattice } from './EmptyFractalGlassLattice.tsx';
import { AngularCollapsibleSection } from './AngularCollapsibleSection.tsx';
import { VoronoiPageHeaderBanner } from './VoronoiPageHeaderBanner.tsx';
import {
  getPersistedSectionOpenState,
  setPersistedSectionOpenState,
} from '../utils/collapseStateStore.ts';
import {
  useEphemeralModalDraftContinuity,
  isContinuityRestoreFocusSuppressed,
} from '../utils/ephemeralModalDraftVault.ts';
import { useRegisterWorkspaceModal } from '../utils/modalCoordinator.ts';
import {
  UserPlus,
  Edit2,
  Trash2,
  Check,
  ChevronDown,
  ChevronUp,
  Percent,
  DollarSign,
  Lock,
  CheckCircle2,
  Package,
  Calendar,
  Clock,
  AlertCircle,
  PlusCircle,
  X,
} from 'lucide-react';

interface CustomersViewProps {
  customers: Customer[];
  buyerTierRates?: Record<string, number>;
  transactions: CustomerTransaction[];
  products: Product[];
  categories?: CategoryDefinition[];
  designMode: PlatformDesignMode;
  searchQuery?: string;
  activeTierScope?: string;
  onSelectTierScope?: (tier: string) => void;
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
  onOpenStockPdfForCustomer?: (customerId?: string) => void;
  onSelectProduct?: (productId: string) => void;
  onLogPaymentForCustomer?: (customerId: string, productId?: string) => void;
  onEditTransaction?: (tx: CustomerTransaction) => void;
  onSettleTransactionBalance?: (transactionId: string) => void;
  onUpdateTransactionLateFeePct?: (transactionId: string, newFeePct: number) => void;
  onFormOpenChange?: (isOpen: boolean) => void;
}

const TIER_FILTERS = ['ALL', 'VIP', 'Regular', 'Standard', 'Wholesale'] as const;
const TIER_RATE_PRESETS = [-20, -10, -5, 0, 5, 10] as const;
const EMPTY_CATEGORY_DEFS: CategoryDefinition[] = [];

export const CustomersView: React.FC<CustomersViewProps> = ({
  customers,
  buyerTierRates,
  transactions,
  products,
  categories = EMPTY_CATEGORY_DEFS,
  designMode,
  searchQuery = '',
  activeTierScope,
  onSelectTierScope,
  onAddCustomer,
  onUpdateCustomer,
  onDeleteCustomer,
  onOpenStockPdfForCustomer,
  onSelectProduct,
  onLogPaymentForCustomer,
  onEditTransaction,
  onSettleTransactionBalance,
  onUpdateTransactionLateFeePct,
  onFormOpenChange,
}) => {
  const normalizedBuyerTierRates = useMemo(
    () => normalizeBuyerTierRates(buyerTierRates),
    [buyerTierRates]
  );
  const isFluent = designMode === 'windows-fluent';
  const surfaceCardClass = isFluent ? 'fluent-mica-surface' : 'm3-tonal-surface';

  const [localTierFilter, setLocalTierFilter] = useState<string>('ALL');
  const rawTierFilter =
    activeTierScope !== undefined ? activeTierScope : localTierFilter;
  const tierFilter = useMemo(() => {
    const trimmed = (rawTierFilter || 'ALL').trim();
    if (!trimmed || trimmed === 'ALL') return 'ALL';
    const upper = trimmed.toUpperCase();
    if (upper === 'WITH_RESERVE' || upper === 'BALANCE_DUE') return upper;
    const knownTiers = new Set([
      'vip',
      'regular',
      'standard',
      'wholesale',
      ...customers.map((c) => (c.tier || 'Standard').trim().toLowerCase()),
    ]);
    return knownTiers.has(trimmed.toLowerCase()) ? trimmed : 'ALL';
  }, [rawTierFilter, customers]);
  const search = searchQuery;
  const [showForm, setShowForm] = useState(false);
  useRegisterWorkspaceModal(showForm);
  const [editingCustomerId, setEditingCustomerId] = useState<string | null>(null);
  const [expandedCustomerMap, setExpandedCustomerMap] = useState<
    Record<string, boolean>
  >({});
  const [managingLedgerByCustomer, setManagingLedgerByCustomer] = useState<
    Record<string, boolean>
  >({});
  const [isFilterTransitioning, setIsFilterTransitioning] = useState(false);
  const filterTransitionRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const formContainerRef = useRef<HTMLFormElement | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  // Customer Form State (Shared Buyer Tier Rates & Custom Late Payment Fee %)
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [tier, setTier] = useState('Standard');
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

  useEphemeralModalDraftContinuity(
    'buyers-inline-form',
    showForm,
    () =>
      showForm
        ? {
            showForm,
            editingCustomerId,
            name,
            contact,
            tier,
            tierRateDrafts,
            showAllTierRates,
            commissionRatePct,
            preferredCategories,
            paymentPreference,
            fulfillmentPreference,
            reserveHolderTag,
            notes,
          }
        : null,
    (draft) => {
      if (!draft || !draft.showForm) return;
      setShowForm(true);
      setEditingCustomerId(draft.editingCustomerId);
      setName(draft.name);
      setContact(draft.contact);
      setTier(draft.tier);
      if (draft.tierRateDrafts && typeof draft.tierRateDrafts === 'object') {
        setTierRateDrafts(draft.tierRateDrafts);
      }
      if (typeof draft.showAllTierRates === 'boolean') {
        setShowAllTierRates(draft.showAllTierRates);
      }
      setCommissionRatePct(draft.commissionRatePct);
      setPreferredCategories(draft.preferredCategories);
      setPaymentPreference(draft.paymentPreference);
      setFulfillmentPreference(draft.fulfillmentPreference);
      setReserveHolderTag(draft.reserveHolderTag);
      setNotes(draft.notes);
    },
    { restoreWhenInactive: true }
  );

  useEffect(() => {
    return () => {
      if (filterTransitionRef.current) clearTimeout(filterTransitionRef.current);
    };
  }, []);

  useEffect(() => {
    onFormOpenChange?.(showForm);
  }, [showForm, onFormOpenChange]);

  // Focus buyer name input on fine-pointer desktop only so mobile/Android never slams the soft keyboard over the modal on open
  useEffect(() => {
    if (!showForm) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setShowForm(false);
        setEditingCustomerId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    const isFinePointerDesktop =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: fine)').matches &&
      window.innerWidth >= 768;
    let timer: ReturnType<typeof setTimeout> | null = null;
    if (isFinePointerDesktop && !isContinuityRestoreFocusSuppressed()) {
      timer = setTimeout(() => {
        if (!isContinuityRestoreFocusSuppressed()) {
          nameInputRef.current?.focus({ preventScroll: true });
        }
      }, 60);
    }
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (timer) clearTimeout(timer);
    };
  }, [showForm, editingCustomerId]);

  const triggerFilterMorph = (nextTier: string) => {
    if (nextTier === tierFilter) return;
    if (filterTransitionRef.current) clearTimeout(filterTransitionRef.current);
    if (onSelectTierScope) {
      onSelectTierScope(nextTier);
    } else {
      setLocalTierFilter(nextTier);
    }
    setIsFilterTransitioning(true);
    filterTransitionRef.current = setTimeout(() => {
      setIsFilterTransitioning(false);
      filterTransitionRef.current = null;
    }, 150);
  };

  const activeFilterKey = `${tierFilter}-${search}-${isFilterTransitioning ? '1' : '0'}`;

  const filteredCustomers = useMemo(() => {
    const q = search.toLowerCase().trim();
    return customers.filter((c) => {
      if (tierFilter === 'WITH_RESERVE') {
        const summary = computeCustomerCommissionAndReserveSummary(
          c,
          transactions,
          products
        );
        if (summary.linkedReserveProducts.length === 0) return false;
      } else if (tierFilter === 'BALANCE_DUE') {
        const summary = computeCustomerCommissionAndReserveSummary(
          c,
          transactions,
          products
        );
        if (summary.totalRemainingBalanceDue <= 0) return false;
      } else if (tierFilter !== 'ALL') {
        const matchesTier =
          (c.tier || 'Standard').toLowerCase() === tierFilter.toLowerCase();
        if (!matchesTier) return false;
      }

      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.contact && c.contact.toLowerCase().includes(q)) ||
        (c.tier && c.tier.toLowerCase().includes(q)) ||
        (c.notes && c.notes.toLowerCase().includes(q)) ||
        (c.reserveHolderTag && c.reserveHolderTag.toLowerCase().includes(q)) ||
        (c.paymentPreference &&
          c.paymentPreference.toLowerCase().includes(q)) ||
        (c.fulfillmentPreference &&
          c.fulfillmentPreference.toLowerCase().includes(q)) ||
        (c.preferredCategories || []).some((cat) =>
          cat.toLowerCase().includes(q)
        )
      );
    });
  }, [customers, transactions, products, search, tierFilter]);

  // Global True Margins ("What I Make vs. What Was Paid") & Reserve Telemetry across filtered customers
  const globalLedgerSummary = useMemo(() => {
    let totalWhatWasPaidCost = 0;
    let totalBuyerPaidIn = 0;
    let totalWhatIMakeRealized = 0;
    let totalWhatIMakeWithReserves = 0;
    let totalReservedValue = 0;
    let totalRemainingBalances = 0;

    filteredCustomers.forEach((cust) => {
      const summary = computeCustomerCommissionAndReserveSummary(
        cust,
        transactions,
        products
      );
      totalWhatWasPaidCost += summary.whatWasPaidTotalCost;
      totalBuyerPaidIn += summary.totalCollectedPaid;
      totalWhatIMakeRealized += summary.whatIMakeRealizedNet;
      totalWhatIMakeWithReserves += summary.whatIMakeCombinedWithReserves;
      totalReservedValue += summary.reserveRetailTotal;
      totalRemainingBalances += summary.totalRemainingBalanceDue;
    });

    return {
      totalWhatWasPaidCost: parseFloat(totalWhatWasPaidCost.toFixed(2)),
      totalBuyerPaidIn: parseFloat(totalBuyerPaidIn.toFixed(2)),
      totalWhatIMakeRealized: parseFloat(totalWhatIMakeRealized.toFixed(2)),
      totalWhatIMakeWithReserves: parseFloat(totalWhatIMakeWithReserves.toFixed(2)),
      totalReservedValue: parseFloat(totalReservedValue.toFixed(2)),
      totalRemainingBalances: parseFloat(totalRemainingBalances.toFixed(2)),
    };
  }, [filteredCustomers, transactions, products]);

  const openNewForm = () => {
    const defaultLateFeePct = getDefaultPartialPaymentFeePct();
    setEditingCustomerId(null);
    setName('');
    setContact('');
    setTier('VIP');
    setTierRateDrafts(buildTierRateDraftStrings(normalizedBuyerTierRates));
    setShowAllTierRates(false);
    setCommissionRatePct(String(defaultLateFeePct));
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
    const cleanName = name.trim();
    if (!cleanName) {
      setError('Customer name is required to save this profile.');
      nameInputRef.current?.focus();
      return;
    }

    const parsedRate = parseFloat(commissionRatePct);
    const safeRate = !isNaN(parsedRate)
      ? Math.max(0, Math.min(1000, parsedRate))
      : getDefaultPartialPaymentFeePct();

    const nextTierRates = resolveDraftTierRatesNumbers();

    const payload: CustomerInput = {
      name: cleanName,
      contact: contact.trim(),
      tier: resolveCanonicalBuyerTierName(tier),
      commissionRatePct: safeRate,
      commissionPaidOut: 0,
      preferredCategories,
      paymentPreference: paymentPreference.trim(),
      fulfillmentPreference: fulfillmentPreference.trim(),
      reserveHolderTag: reserveHolderTag.trim() || cleanName,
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
    setError(null);
  };

  const getProductName = (productId: string) => {
    const found = products.find((p) => p.id === productId);
    return found ? found.name : 'Archived Product';
  };

  const getProductById = (productId: string) =>
    products.find((p) => p.id === productId);

  return (
    <div className="space-y-6 pb-28 md:pb-8">
      {/* Header with Animated Polar-Voronoi Terracotta & Ochre Backdrop */}
      <VoronoiPageHeaderBanner
        testId="voronoi-header-buyers"
        seedOffset={137}
        className="qvault-page-header-horizon pb-2.5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-baseline gap-2">
            <h1 className="text-xl sm:text-2xl font-medium qvault-page-header-frosted-3d tracking-[0em]">
              Buyers
            </h1>
            <span className="text-xs font-mono font-semibold text-[#a9f2d5]/80 tabular-nums">
              (
              <MatrixNumber
                value={`${filteredCustomers.length}`}
                filterKey={activeFilterKey}
                durationMs={700}
              />
              )
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {onLogPaymentForCustomer && customers.length > 0 && (
              <button
                type="button"
                onClick={() => onLogPaymentForCustomer(customers[0].id)}
                className="qvault-card-action-pill qvault-voronoi-header-frosted-btn text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition"
              >
                <DollarSign size={14} className="text-[#a9f2d5] shrink-0" />
                <span>Log Payment</span>
              </button>
            )}
            <button
              type="button"
              data-testid="new-buyer-profile-btn"
              onClick={openNewForm}
              className="qvault-card-action-pill qvault-voronoi-header-frosted-cta-btn text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition"
            >
              <UserPlus size={14} className="text-[#a9f2d5] shrink-0" />
              <span>New Buyer</span>
            </button>
          </div>
        </div>
      </VoronoiPageHeaderBanner>

      {/* Single Authoritative 5-Card Frosted Telemetry Grid */}
      <AngularCollapsibleSection
        testId="collapsible-ledger-telemetry-cards"
        title="Buyer Summary"
        badge={`${customers.length}`}
        defaultOpen={true}
        forceOpen={Boolean(search.trim())}
        accentVariant="gold"
        compactSummary={
          <span className="font-mono tabular-nums text-[#a9f2d5]">
            Paid <strong className="text-[#e6fff5]">${globalLedgerSummary.totalWhatWasPaidCost.toFixed(2)}</strong> · Net <strong className="text-[#a9f2d5]">+${globalLedgerSummary.totalWhatIMakeWithReserves.toFixed(2)}</strong>
          </span>
        }
      >
        <div
          data-testid="buyers-top-telemetry-cards-grid"
          className="grid grid-cols-2 lg:grid-cols-5 gap-3 font-mono tabular-nums"
        >
          <div
            data-silhouette-target="true"
            className="p-3.5 rounded-xl volumetric-glass-card-emerald bg-[#061510]/85 border border-[#a9f2d5]/35 space-y-1"
          >
            <div className="text-[10px] font-sans font-bold uppercase tracking-wider text-[#a9f2d5] flex items-center gap-1.5">
              <DollarSign size={11} className="text-[#a9f2d5]" />
              <span>What Was Paid (Cost)</span>
            </div>
            <div className="text-base sm:text-lg font-black text-[#e6fff5]">
              <MatrixNumber
                value={`$${globalLedgerSummary.totalWhatWasPaidCost.toFixed(2)}`}
                filterKey={activeFilterKey}
                durationMs={700}
              />
            </div>
          </div>

          <div
            data-silhouette-target="true"
            className="p-3.5 rounded-xl volumetric-glass-card-emerald bg-[#061510]/85 border border-[#a9f2d5]/35 space-y-1"
          >
            <div className="text-[10px] font-sans font-bold uppercase tracking-wider text-[#a9f2d5] flex items-center gap-1.5">
              <CheckCircle2 size={11} className="text-[#a9f2d5]" />
              <span>What Buyers Paid In</span>
            </div>
            <div className="text-base sm:text-lg font-black text-[#e6fff5]">
              <MatrixNumber
                value={`$${globalLedgerSummary.totalBuyerPaidIn.toFixed(2)}`}
                filterKey={activeFilterKey}
                durationMs={700}
              />
            </div>
          </div>

          <div
            data-silhouette-target="true"
            className="p-3.5 rounded-xl volumetric-glass-card-emerald bg-[#071a12]/90 border border-[#a9f2d5]/45 space-y-1"
          >
            <div className="text-[10px] font-sans font-bold uppercase tracking-wider text-[#e6fff5] flex items-center gap-1.5">
              <Percent size={11} className="text-[#a9f2d5]" />
              <span>What I Make (Realized)</span>
            </div>
            <div className="text-base sm:text-lg font-black text-[#a9f2d5]">
              <MatrixNumber
                value={`${globalLedgerSummary.totalWhatIMakeRealized >= 0 ? '+' : '-'}$${Math.abs(globalLedgerSummary.totalWhatIMakeRealized).toFixed(2)}`}
                filterKey={activeFilterKey}
                durationMs={700}
              />
            </div>
          </div>

          <div
            data-silhouette-target="true"
            className="p-3.5 rounded-xl volumetric-glass-card-amber bg-[#0a1813]/85 border border-[#22d3ee]/40 space-y-1"
          >
            <div className="text-[10px] font-sans font-bold uppercase tracking-wider text-amber-200 flex items-center gap-1.5">
              <Lock size={11} className="text-amber-300" />
              <span>Linked Reserve Sets</span>
            </div>
            <div className="text-base sm:text-lg font-black text-[#e6fff5]">
              <MatrixNumber
                value={`$${globalLedgerSummary.totalReservedValue.toFixed(2)}`}
                filterKey={activeFilterKey}
                durationMs={700}
              />
            </div>
          </div>

          <div
            data-silhouette-target="true"
            className="p-3.5 rounded-xl volumetric-glass-card-amber bg-[#0b1913]/85 border border-[#a9f2d5]/35 space-y-1 col-span-2 lg:col-span-1"
          >
            <div className="text-[10px] font-sans font-bold uppercase tracking-wider text-amber-200 flex items-center gap-1.5">
              <AlertCircle size={11} className="text-amber-300" />
              <span>Partial Balances Owed</span>
            </div>
            <div className="text-base sm:text-lg font-black text-[#e6fff5]">
              <MatrixNumber
                value={`$${globalLedgerSummary.totalRemainingBalances.toFixed(2)}`}
                filterKey={activeFilterKey}
                durationMs={700}
              />
            </div>
          </div>
        </div>
      </AngularCollapsibleSection>

      {/* Centered Frosted Buyer Profile Modal (Overriding Scroll Position with Focus Edit Style) */}
      {showForm &&
        (typeof document !== 'undefined'
          ? createPortal(
              <div
                data-testid="customer-edit-modal-backdrop"
                onClick={() => {
                  setShowForm(false);
                  setEditingCustomerId(null);
                }}
                className="fixed inset-0 bg-[#030806] qvault-frosted-modal-backdrop qvault-focus-edit-modal-backdrop z-[120] flex items-center justify-center p-2.5 sm:p-4 animate-fadeIn"
              >
                <form
                  ref={formContainerRef}
                  onSubmit={handleSubmit}
                  onClick={(e) => e.stopPropagation()}
                  role="dialog"
                  aria-modal="true"
                  aria-label={editingCustomerId ? 'Edit Buyer' : 'New Buyer'}
                  data-active-form="true"
                  data-modal-flex-shell="true"
                  data-testid="customer-edit-form"
                  className="fluent-dialog-surface faceted-modal-surface qvault-focus-edit-surface bg-[#04110c]/98 max-w-3xl w-full rounded-2xl border border-[#a9f2d5]/40 animate-tgModal relative z-30 flex flex-col overflow-hidden max-h-[90dvh]"
                >
                  {/* Pinned Modal Header */}
                  <div className="px-4 sm:px-6 py-3.5 border-b border-white/10 bg-[#04110c]/95 flex items-center justify-between gap-2 shrink-0">
                    <div className="text-sm sm:text-base font-bold text-[#e6fff5] truncate">
                      {editingCustomerId ? 'Edit Buyer' : 'New Buyer'}
                    </div>
                    <button
                      type="button"
                      aria-label="Close buyer dialog"
                      onClick={() => {
                        setShowForm(false);
                        setEditingCustomerId(null);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#04100b] border border-[#dceee8]/22 hover:border-[#a9f2d5]/55 text-xs font-semibold text-[#d8f8ea] hover:text-white cursor-pointer transition flex items-center gap-1 shrink-0"
                    >
                      <X size={13} />
                      <span>Close</span>
                    </button>
                  </div>

                  {/* Dedicated Scrollable Form Body (Keyboard-Safe on Android & Desktop) */}
                  <div
                    data-modal-scroll-body="true"
                    className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y p-4 sm:p-6 space-y-4"
                  >

          {error && (
            <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-rose-200 text-xs">
              {error}
            </div>
          )}

          {/* Buyer Identity Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] font-semibold text-[#e6fff5] mb-1.5">
                Buyer Name *
              </label>
              <input
                ref={nameInputRef}
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Client name or alias"
                data-testid="customer-name-input"
                className="w-full h-10 bg-[#030806] border border-[#a9f2d5]/35 focus:border-[#a9f2d5] rounded-xl px-3.5 text-xs text-[#e6fff5] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#e6fff5] mb-1.5">
                Contact / Handle
              </label>
              <input
                type="text"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="Signal, Telegram, or reserve title"
                data-testid="customer-contact-input"
                className="w-full h-10 bg-[#030806] border border-[#a9f2d5]/35 focus:border-[#a9f2d5] rounded-xl px-3.5 text-xs text-[#e6fff5] focus:outline-none"
              />
            </div>
          </div>

          {/* Buyer Pricing Tier & Shared Charge Rate (%) Section — Unboxed on 0.65px Cool-Silver Hairline */}
          <div
            data-testid="buyer-tier-rate-editor-section"
            data-unboxed-section="true"
            className="pt-3.5 border-t-[0.65px] border-[#dceee8]/18 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-start">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="buyer-modal-tier-select"
                  className="block text-[11px] font-semibold text-[#e6fff5]"
                >
                  Pricing Tier
                </label>
                <select
                  id="buyer-modal-tier-select"
                  value={activeCanonicalTier}
                  onChange={(e) => setTier(e.target.value)}
                  data-testid="customer-tier-select"
                  className="w-full h-10 bg-[#030806] border border-[#a9f2d5]/35 focus:border-[#a9f2d5] rounded-xl px-3.5 text-xs text-[#e6fff5] focus:outline-none"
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
                <p
                  data-testid="customer-tier-rate-preview"
                  className="text-[11px] text-[#d8f8ea]/75 font-mono tabular-nums"
                >
                  Shared {activeCanonicalTier} rate · $100 retail → $
                  {activeTierSampleRetail.toFixed(2)}
                </p>
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="buyer-modal-tier-rate-input"
                    className="block text-[11px] font-semibold text-[#a9f2d5]"
                  >
                    {activeCanonicalTier} Charge Rate (%)
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowAllTierRates((prev) => !prev)}
                    aria-expanded={showAllTierRates}
                    data-testid="toggle-all-tier-rates-btn"
                    className="text-[11px] font-semibold text-[#a9f2d5]/90 hover:text-[#e6fff5] cursor-pointer transition whitespace-nowrap"
                  >
                    {showAllTierRates ? 'Hide All Tiers' : 'All Tier Rates'}
                  </button>
                </div>
                <div className="relative flex items-center h-10">
                  <input
                    id="buyer-modal-tier-rate-input"
                    type="number"
                    step="0.5"
                    min="-100"
                    max="1000"
                    placeholder="0"
                    value={activeTierDraftStr}
                    onChange={(e) =>
                      updateSingleTierRateDraft(activeCanonicalTier, e.target.value)
                    }
                    data-testid="customer-tier-rate-input"
                    data-single-border-suffix="true"
                    className="w-full h-10 bg-[#030806] border border-[#a9f2d5]/55 focus:border-[#e6fff5] rounded-xl pl-3.5 pr-8 text-xs font-mono tabular-nums font-bold text-[#e6fff5] placeholder-[#a9f2d5]/55 focus:outline-none"
                  />
                  <span className="pointer-events-none select-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono tabular-nums font-bold text-[#a9f2d5] leading-none">
                    %
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  {TIER_RATE_PRESETS.map((preset) => {
                    const isActive = activeTierResolvedPct === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() =>
                          updateSingleTierRateDraft(activeCanonicalTier, String(preset))
                        }
                        data-testid={`tier-rate-preset-${preset}`}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-mono tabular-nums font-bold border cursor-pointer transition ${
                          isActive
                            ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                            : 'bg-[#030806] text-[#a9f2d5] border-[#dceee8]/22 hover:bg-[#a9f2d5]/15'
                        }`}
                      >
                        {formatBuyerTierRatePct(preset)}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {showAllTierRates && (
              <div
                data-testid="all-buyer-tier-rates-panel"
                data-unboxed-section="true"
                className="pt-3 border-t-[0.65px] border-[#dceee8]/14 space-y-2.5 animate-fadeIn"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[#d8f8ea]/85">
                    All Shared Buyer Type Rates (Retail Adjustment)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setTierRateDrafts(
                        buildTierRateDraftStrings(DEFAULT_BUYER_TIER_RATES)
                      )
                    }
                    data-testid="reset-all-tier-rates-btn"
                    className="text-[11px] font-semibold text-[#d8f8ea]/75 hover:text-[#e6fff5] cursor-pointer transition whitespace-nowrap"
                  >
                    Reset Defaults
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {BUYER_TIER_ORDER.map((tierOption) => {
                    const rawVal =
                      tierRateDrafts[tierOption] ??
                      String(getBuyerTierRatePct(tierOption, normalizedBuyerTierRates));
                    const numericVal = clampBuyerTierRatePct(
                      rawVal,
                      getBuyerTierRatePct(tierOption, normalizedBuyerTierRates)
                    );
                    const samplePrice = applyBuyerTierRateToUnitPrice(100, tierOption, {
                      ...normalizedBuyerTierRates,
                      [tierOption]: numericVal,
                    });
                    const isSelectedTier = activeCanonicalTier === tierOption;
                    return (
                      <div key={tierOption} className="flex flex-col gap-1">
                        <label
                          htmlFor={`all-tier-rate-input-${tierOption}`}
                          className={`text-[11px] font-semibold ${
                            isSelectedTier ? 'text-[#a9f2d5]' : 'text-[#d8f8ea]/85'
                          }`}
                        >
                          {tierOption}
                        </label>
                        <div className="relative flex items-center h-9">
                          <input
                            id={`all-tier-rate-input-${tierOption}`}
                            type="number"
                            step="0.5"
                            min="-100"
                            max="1000"
                            value={rawVal}
                            onChange={(e) =>
                              updateSingleTierRateDraft(tierOption, e.target.value)
                            }
                            data-testid={`all-tier-rate-input-${tierOption}`}
                            data-single-border-suffix="true"
                            className={`w-full h-9 bg-[#030806] border rounded-xl pl-3 pr-7 text-xs font-mono tabular-nums font-bold text-[#e6fff5] focus:outline-none ${
                              isSelectedTier
                                ? 'border-[#a9f2d5]/65 focus:border-[#e6fff5]'
                                : 'border-[#dceee8]/24 focus:border-[#a9f2d5]'
                            }`}
                          />
                          <span className="pointer-events-none select-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-mono tabular-nums font-bold text-[#a9f2d5] leading-none">
                            %
                          </span>
                        </div>
                        <span className="text-[10px] font-mono tabular-nums text-[#d8f8ea]/65">
                          $100 → ${samplePrice.toFixed(2)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Late Fee (%) & Linked Reserve Tag Row */}
          <div className="pt-3.5 border-t-[0.65px] border-[#dceee8]/18 grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-start">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="buyer-modal-commission-rate-input"
                className="block text-[11px] font-semibold text-[#a9f2d5]"
              >
                Late Fee (%)
              </label>
              <div className="relative flex items-center h-10">
                <input
                  id="buyer-modal-commission-rate-input"
                  type="number"
                  step="0.5"
                  min="0"
                  max="1000"
                  placeholder="5"
                  value={commissionRatePct}
                  onChange={(e) => setCommissionRatePct(e.target.value)}
                  data-testid="customer-commission-rate-input"
                  data-single-border-suffix="true"
                  className="w-full h-10 bg-[#030806] border border-[#a9f2d5]/55 focus:border-[#e6fff5] rounded-xl pl-3.5 pr-8 text-xs font-mono tabular-nums font-bold text-[#e6fff5] placeholder-[#a9f2d5]/55 focus:outline-none"
                />
                <span className="pointer-events-none select-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono tabular-nums font-bold text-[#a9f2d5] leading-none">
                  %
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {[0, 5, 10, 15, 20, 25].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setCommissionRatePct(String(preset))}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-mono tabular-nums font-bold border cursor-pointer transition ${
                      Number(commissionRatePct) === preset
                        ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                        : 'bg-[#030806] text-[#a9f2d5] border-[#dceee8]/22 hover:bg-[#a9f2d5]/15'
                    }`}
                  >
                    {preset}%
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="block text-[11px] font-semibold text-amber-300">
                Linked Reserve Tag
              </label>
              <input
                type="text"
                value={reserveHolderTag}
                onChange={(e) => setReserveHolderTag(e.target.value)}
                placeholder="Matches Reserved: <Tag>"
                className="w-full h-10 bg-[#030806] border border-amber-400/35 focus:border-amber-300 rounded-xl px-3.5 text-xs text-[#e6fff5] focus:outline-none"
              />
            </div>
          </div>

          {/* Buyer Preferences Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] font-semibold text-[#e6fff5] mb-1.5">
                Payment Preference
              </label>
              <input
                type="text"
                value={paymentPreference}
                onChange={(e) => setPaymentPreference(e.target.value)}
                placeholder="Direct Settlement"
                className="w-full h-10 bg-[#030806] border border-[#a9f2d5]/35 focus:border-[#a9f2d5] rounded-xl px-3.5 text-xs text-[#e6fff5] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#e6fff5] mb-1.5">
                Packaging Preference
              </label>
              <input
                type="text"
                value={fulfillmentPreference}
                onChange={(e) => setFulfillmentPreference(e.target.value)}
                placeholder="Sealed 4oz Reserve Set"
                className="w-full h-10 bg-[#030806] border border-[#a9f2d5]/35 focus:border-[#a9f2d5] rounded-xl px-3.5 text-xs text-[#e6fff5] focus:outline-none"
              />
            </div>
          </div>

          {/* Preferred Product Categories Selector (Live Synced with Application Categories) */}
          <div>
            <label className="block text-[11px] font-semibold text-[#e6fff5] mb-1.5">
              Preferred Categories
            </label>
            <div
              className="flex flex-wrap items-center gap-2"
              data-testid="buyer-preferred-categories-selector"
            >
              {availableCategoryNames.map((cat) => {
                const isSelected = preferredCategories.some(
                  (c) => c.trim().toLowerCase() === cat.trim().toLowerCase()
                );
                return (
                  <button
                    key={cat}
                    type="button"
                    data-testid={`buyer-preferred-cat-chip-${cat
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, '-')}`}
                    onClick={() => togglePreferredCategory(cat)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition ${
                      isSelected
                        ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                        : 'bg-[#030806] text-[#d8f8ea]/80 border-[#dceee8]/22 hover:text-white hover:border-[#a9f2d5]/55'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#e6fff5] mb-1.5">
              Buyer Notes
            </label>
            <AutoFitNoteTextarea
              value={notes}
              onChange={setNotes}
              minRows={2}
              maxRows={5}
              placeholder="Preferred strains, reserve allocations, or delivery notes..."
            />
          </div>

                  </div>

                  {/* Pinned Action Bar (Always Reachable Above Android Soft Keyboard) */}
                  <div
                    data-modal-footer-bar="true"
                    className="qvault-geometric-action-bar flex items-center justify-end gap-3 shrink-0"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setShowForm(false);
                        setEditingCustomerId(null);
                      }}
                      className="w-auto shrink-0 px-4 py-2 rounded-xl bg-[#04100b] border border-[#dceee8]/22 hover:border-[#a9f2d5]/55 text-xs font-semibold text-[#d8f8ea] hover:text-white cursor-pointer transition"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      data-testid="save-buyer-profile-btn"
                      className="w-auto shrink-0 px-4 py-2 rounded-xl text-xs font-bold bg-[#a9f2d5] text-[#032419] hover:brightness-105 shadow-md cursor-pointer transition"
                    >
                      {editingCustomerId ? 'Save Buyer' : 'Save Buyer'}
                    </button>
                  </div>
                </form>
              </div>,
              document.body
            )
          : null)}

      {/* Direct Single-Elevation Buyer Cards List (Zero Redundant Outer Accordion or Duplicate Tier Filter Row) */}
      <div data-testid="buyers-direct-cards-list" className="space-y-3">
        {/* Customer List with Single-Elevation Frosted Liquid Glass Cards */}
        {filteredCustomers.length === 0 ? (
          <div
            data-testid="search-no-results-single-plane"
            data-no-glass-tilt="true"
            className="qvault-single-plane-empty-readout p-8 text-center space-y-2"
          >
            <EmptyFractalGlassLattice
              variant="empty-state"
              idPrefix="customers-empty-fractal"
            />
            <div className="text-sm font-bold text-[#e6fff5]">
              No buyer profiles matching filter
            </div>
            <p className="text-xs text-[#a9f2d5]/75">
              Use the New Buyer Profile button above to add a client and track What I Make vs. What Was Paid.
            </p>
          </div>
        ) : (
          <div className="relative flex flex-col gap-3.5 pt-1 box-border">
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
              const isExpanded =
                Boolean(search.trim()) ||
                (cust.id in expandedCustomerMap
                  ? expandedCustomerMap[cust.id]
                  : getPersistedSectionOpenState(`buyer-card:${cust.id}`, true));
              const hasLinkedReserves = summary.linkedReserveProducts.length > 0;

              const handleToggleCustomerCard = () => {
                const currentOpen =
                  cust.id in expandedCustomerMap
                    ? expandedCustomerMap[cust.id]
                    : getPersistedSectionOpenState(`buyer-card:${cust.id}`, true);
                const nextExpanded = !currentOpen;
                setPersistedSectionOpenState(
                  `buyer-card:${cust.id}`,
                  nextExpanded
                );
                setExpandedCustomerMap((prev) => ({
                  ...prev,
                  [cust.id]: nextExpanded,
                }));
              };

              return (
                <div
                  key={cust.id}
                  data-testid="customer-commission-card"
                  data-customer-id={cust.id}
                  data-collapsed={!isExpanded ? 'true' : 'false'}
                  data-glass-tilt="true"
                  className={`${surfaceCardClass} relative p-4 sm:p-5 flex flex-col gap-3.5 box-border transition-colors ${
                    hasLinkedReserves
                      ? 'border-[#22d3ee]/45'
                      : 'border-[#a9f2d5]/38'
                  }`}
                >
                  {/* Top Buyer Header + Touch-Isolated Action Bar */}
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div
                      onClick={handleToggleCustomerCard}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleToggleCustomerCard();
                        }
                      }}
                      aria-expanded={isExpanded}
                      className="space-y-1 flex-1 min-w-0 cursor-pointer select-none focus:outline-none"
                    >
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-bold text-[#e6fff5]">
                        <span className="text-base">{cust.name}</span>
                        <span
                          data-testid={`customer-tier-rate-label-${cust.id}`}
                          className="text-xs font-bold text-[#a9f2d5] font-mono tabular-nums"
                        >
                          · {resolveCanonicalBuyerTierName(cust.tier || 'Standard')} (
                          {formatBuyerTierRatePct(
                            getBuyerTierRatePct(cust.tier, normalizedBuyerTierRates)
                          )}
                          )
                        </span>
                        <span className="text-xs font-mono tabular-nums text-[#d8f8ea]/90">
                          · Paid In: <strong className="text-[#e6fff5]">${summary.totalCollectedPaid.toFixed(2)}</strong>
                        </span>
                        <span className="text-xs font-mono tabular-nums text-[#a9f2d5]">
                          · What I Make: {summary.whatIMakeCombinedWithReserves >= 0 ? '+' : '-'}$
                          {Math.abs(summary.whatIMakeCombinedWithReserves).toFixed(2)} ({summary.whatIMakeMarginPct.toFixed(1)}%)
                        </span>
                        <span className="text-xs font-mono tabular-nums text-amber-300">
                          · Late Fee Rate: {summary.defaultLateFeePct}%
                        </span>
                        {summary.totalRemainingBalanceDue > 0 && (
                          <span className="text-xs font-mono tabular-nums text-rose-300">
                            · Balance Owed: ${summary.totalRemainingBalanceDue.toFixed(2)}
                          </span>
                        )}
                        {cust.contact && (
                          <span className="text-xs font-normal text-[#d8f8ea]/80">
                            · {cust.contact}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Right Actions (Uniform 36px 3D Frosted Glass Pills & Squares) */}
                    <div className="flex flex-wrap items-center gap-1.5 self-stretch sm:self-end lg:self-center justify-end shrink-0 relative z-20">
                      {onLogPaymentForCustomer && (
                        <button
                          type="button"
                          onClick={() =>
                            onLogPaymentForCustomer(
                              cust.id,
                              summary.linkedReserveProducts[0]?.id
                            )
                          }
                          data-testid={`log-payment-btn-${cust.id}`}
                          data-action-tone="amber-tinted"
                          className="qvault-card-action-pill bg-amber-400/18 hover:bg-amber-400/28 border-amber-400/35 text-xs font-bold text-amber-200 cursor-pointer transition"
                          title={`Log payment or partial payment for ${cust.name}`}
                        >
                          <PlusCircle size={14} className="text-amber-300 shrink-0" />
                          <span>Log Payment</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => openEditForm(cust)}
                        data-testid={`edit-customer-btn-${cust.id}`}
                        data-icon-only="pencil"
                        aria-label={`Edit ${cust.name}`}
                        className="qvault-card-action-btn w-8 h-8 min-w-[32px] min-h-[32px] p-0 bg-white/[0.06] hover:bg-white/14 border-[#a9f2d5]/30 text-xs font-bold text-[#e6fff5] hover:text-white inline-flex items-center justify-center cursor-pointer transition"
                        title="Edit buyer profile & custom late fee rate"
                      >
                        <Edit2 size={14} className="shrink-0" />
                      </button>

                      <button
                        type="button"
                        data-testid={`customer-card-collapse-btn-${cust.id}`}
                        aria-label={`${isExpanded ? 'Collapse' : 'Expand'} ${cust.name}`}
                        aria-expanded={isExpanded}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleCustomerCard();
                        }}
                        className="qvault-card-action-btn bg-white/[0.06] hover:bg-white/14 border-[#a9f2d5]/30 text-xs font-mono font-bold text-[#a9f2d5] hover:text-white cursor-pointer transition"
                        title={isExpanded ? `Collapse ${cust.name} details` : `Expand ${cust.name} details`}
                      >
                        {isExpanded ? (
                          <ChevronUp size={16} />
                        ) : (
                          <ChevronDown size={16} />
                        )}
                      </button>

                      <button
                        type="button"
                        data-action-tone="crimson-danger"
                        onClick={() => onDeleteCustomer(cust.id)}
                        aria-label={`Delete ${cust.name}`}
                        className="qvault-card-action-btn bg-rose-950/40 hover:bg-rose-950/65 border-rose-400/35 hover:border-rose-400/55 text-rose-200 hover:text-rose-100 cursor-pointer transition"
                        title="Delete customer"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>

                  {/* Collapsible Buyer Body — Folds Entirely When Collapsed on Desktop & Mobile */}
                  {isExpanded && (
                    <div
                      data-testid={`customer-card-body-${cust.id}`}
                      className="space-y-3.5 pt-3 border-t border-[#a9f2d5]/15 animate-fadeIn"
                    >
                      {/* Buyer Preferences & Notes Metadata */}
                      {Boolean(
                        cust.preferredCategories?.length ||
                          cust.paymentPreference ||
                          cust.fulfillmentPreference ||
                          cust.notes
                      ) && (
                        <div className="space-y-1">
                          {(cust.preferredCategories?.length ||
                            cust.paymentPreference ||
                            cust.fulfillmentPreference) && (
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#d8f8ea]/85">
                              {cust.preferredCategories &&
                                cust.preferredCategories.length > 0 && (
                                  <span className="text-[#a9f2d5] font-semibold">
                                    Preferences: {cust.preferredCategories.join(', ')}
                                  </span>
                                )}
                              {cust.paymentPreference && (
                                <>
                                  <span aria-hidden="true" className="text-white/25">
                                    ·
                                  </span>
                                  <span>Payment: {cust.paymentPreference}</span>
                                </>
                              )}
                              {cust.fulfillmentPreference && (
                                <>
                                  <span aria-hidden="true" className="text-white/25">
                                    ·
                                  </span>
                                  <span>Fulfillment: {cust.fulfillmentPreference}</span>
                                </>
                              )}
                            </div>
                          )}

                          {cust.notes && (
                            <AutoFitNoteText
                              text={cust.notes}
                              variant="customer"
                              className="text-[#cbd5e1] pt-0.5 max-w-3xl"
                            />
                          )}
                        </div>
                      )}

                      {/* True Margins ("What I Make vs. What Was Paid") 6-Card Frosted Telemetry Grid for Buyer */}
                      <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 text-xs font-mono tabular-nums">
                        <div className="p-3 rounded-xl volumetric-glass-card-emerald bg-[#061510]/85 border border-[#a9f2d5]/30">
                          <span className="block text-[10px] font-sans font-bold text-[#a9f2d5] uppercase">
                            What Was Paid
                          </span>
                          <span className="block text-sm font-black text-[#e6fff5] mt-0.5">
                            <MatrixNumber
                              value={`$${summary.whatWasPaidTotalCost.toFixed(2)}`}
                              filterKey={activeFilterKey}
                              durationMs={700}
                            />
                          </span>
                        </div>

                        <div className="p-3 rounded-xl volumetric-glass-card-emerald bg-[#061510]/85 border border-[#a9f2d5]/30">
                          <span className="block text-[10px] font-sans font-bold text-[#a9f2d5] uppercase">
                            Paid In ({custTxs.length})
                          </span>
                          <span className="block text-sm font-black text-[#e6fff5] mt-0.5">
                            <MatrixNumber
                              value={`$${summary.totalCollectedPaid.toFixed(2)}`}
                              filterKey={activeFilterKey}
                              durationMs={700}
                            />
                          </span>
                        </div>

                        <div className="p-3 rounded-xl volumetric-glass-card-emerald bg-[#071a12]/90 border border-[#a9f2d5]/40">
                          <span className="block text-[10px] font-sans font-bold text-[#e6fff5] uppercase">
                            What I Make
                          </span>
                          <span className="block text-sm font-black text-[#a9f2d5] mt-0.5">
                            <MatrixNumber
                              value={`${summary.whatIMakeRealizedNet >= 0 ? '+' : '-'}$${Math.abs(summary.whatIMakeRealizedNet).toFixed(2)}`}
                              filterKey={activeFilterKey}
                              durationMs={700}
                            />
                          </span>
                        </div>

                        <div className="p-3 rounded-xl volumetric-glass-card-emerald bg-[#071a12]/90 border border-[#a9f2d5]/40">
                          <span className="block text-[10px] font-sans font-bold text-[#e6fff5] uppercase">
                            +Reserves Net
                          </span>
                          <span className="block text-sm font-black text-[#e6fff5] mt-0.5">
                            <MatrixNumber
                              value={`${summary.whatIMakeCombinedWithReserves >= 0 ? '+' : '-'}$${Math.abs(summary.whatIMakeCombinedWithReserves).toFixed(2)}`}
                              filterKey={activeFilterKey}
                              durationMs={700}
                            />
                          </span>
                        </div>

                        <div className="p-3 rounded-xl volumetric-glass-card-amber bg-[#0a1813]/85 border border-[#22d3ee]/35">
                          <span className="block text-[10px] font-sans font-bold text-amber-200 uppercase">
                            Reserve Set
                          </span>
                          <span className="block text-sm font-black text-[#e6fff5] mt-0.5">
                            <MatrixNumber
                              value={`${summary.totalReservedUnits}${summary.reservePrimaryUnit}`}
                              filterKey={activeFilterKey}
                              durationMs={700}
                            />{' '}
                            ·{' '}
                            <MatrixNumber
                              value={`$${summary.reserveRetailTotal.toFixed(2)}`}
                              filterKey={activeFilterKey}
                              durationMs={700}
                            />
                          </span>
                        </div>

                        <div className="p-3 rounded-xl volumetric-glass-card-amber bg-[#0b1913]/85 border border-[#a9f2d5]/30">
                          <span className="block text-[10px] font-sans font-bold text-amber-200 uppercase">
                            Balance Owed
                          </span>
                          <span className="block text-sm font-black text-[#e6fff5] mt-0.5">
                            <MatrixNumber
                              value={`$${summary.totalRemainingBalanceDue.toFixed(2)}`}
                              filterKey={activeFilterKey}
                              durationMs={700}
                            />
                          </span>
                        </div>
                      </div>

                      {/* Linked Reserve Batches Frosted Cards */}
                      {hasLinkedReserves && (
                        <div className="pt-3 border-t border-amber-400/20 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-amber-300 uppercase tracking-wider">
                            <span className="flex items-center gap-1.5">
                              <Package size={12} />
                              <span>
                                Linked Reserve Consignment Batches (
                                {summary.linkedReserveProducts.length})
                              </span>
                            </span>
                            <span className="font-mono tabular-nums text-[#e6fff5]">
                              What Was Paid (Cost): ${summary.reserveCostBasisTotal.toFixed(2)} ·
                              Gross Return: ${summary.reserveRetailTotal.toFixed(2)} ·
                              What I Make: +${summary.reserveProjectedMargin.toFixed(2)}
                            </span>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                            {summary.linkedReserveProducts.map((resProd) => {
                              const strainSlice =
                                summary.linkedStrainReserves?.[resProd.id];
                              const displayQty = strainSlice
                                ? strainSlice.unitsInProductUnit
                                : Number(resProd.stock);
                              const displayUnit = strainSlice
                                ? strainSlice.unit
                                : resProd.unit;
                              return (
                                <div
                                  key={resProd.id}
                                  onClick={() =>
                                    onSelectProduct && onSelectProduct(resProd.id)
                                  }
                                  className="p-3 rounded-xl volumetric-glass-card-amber bg-[#0a1813]/85 border border-amber-400/35 hover:border-amber-300/65 flex items-center justify-between gap-3 text-xs cursor-pointer transition"
                                >
                                  <div className="min-w-0 space-y-0.5">
                                    <div className="font-bold text-[#e6fff5] truncate">
                                      {resProd.name}
                                    </div>
                                    <div className="text-[10px] text-[#a9f2d5]/80 truncate">
                                      {strainSlice?.strainSummary
                                        ? `${strainSlice.strainSummary} · `
                                        : `${resProd.category} · `}
                                      ${Number(resProd.sellingPrice || 0).toFixed(2)}/
                                      {resProd.unit}
                                    </div>
                                  </div>
                                  <span className="font-mono tabular-nums font-bold text-amber-300 shrink-0">
                                    {displayQty.toFixed(1)}
                                    {displayUnit}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Per-Buyer Payment & True Margin Frosted Ledger Cards */}
                      {custTxs.length > 0 && (
                        <div
                          data-testid={`customer-tx-accordion-${cust.id}`}
                          className="pt-3 border-t border-[#a9f2d5]/18 space-y-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-bold text-[#e6fff5] tracking-tight">
                              Ledger ({custTxs.length})
                              <span className="font-mono text-[10px] uppercase tracking-wider text-[#a9f2d5]/85 ml-1.5">
                                ·{' '}
                                {summary.partiallyPaidCount > 0
                                  ? `${summary.partiallyPaidCount} Partial Due`
                                  : 'Settled'}
                              </span>
                            </span>
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] font-mono tabular-nums text-[#e6fff5]/90">
                                Paid In: <strong className="text-[#e6fff5]">${summary.totalCollectedPaid.toFixed(2)}</strong>
                                {' · '}What I Make: <strong className="text-[#a9f2d5]">+${summary.whatIMakeRealizedNet.toFixed(2)}</strong>
                                {summary.totalRemainingBalanceDue > 0 && (
                                  <>
                                    {' · '}Owed: <strong className="text-amber-300">${summary.totalRemainingBalanceDue.toFixed(2)}</strong>
                                  </>
                                )}
                              </span>
                              {onEditTransaction && (
                                <button
                                  type="button"
                                  data-testid={`customer-ledger-manage-btn-${cust.id}`}
                                  data-icon-only="pencil"
                                  title={
                                    managingLedgerByCustomer[cust.id]
                                      ? 'Done managing ledger entries'
                                      : 'Manage ledger entries'
                                  }
                                  aria-label={
                                    managingLedgerByCustomer[cust.id]
                                      ? 'Done managing ledger entries'
                                      : 'Manage ledger entries'
                                  }
                                  onClick={() =>
                                    setManagingLedgerByCustomer((prev) => ({
                                      ...prev,
                                      [cust.id]: !prev[cust.id],
                                    }))
                                  }
                                  className={`qvault-micro-icon-btn w-7 h-7 min-w-[28px] min-h-[28px] p-0 rounded-[3px] inline-flex items-center justify-center cursor-pointer transition ${
                                    managingLedgerByCustomer[cust.id]
                                      ? 'bg-[#a9f2d5]/20 text-white border-[#a9f2d5]/60'
                                      : 'bg-white/[0.04] text-[#d8f8ea] hover:text-white border-white/15'
                                  }`}
                                >
                                  {managingLedgerByCustomer[cust.id] ? (
                                    <Check size={12} className="text-[#a9f2d5]" />
                                  ) : (
                                    <Edit2 size={12} className="text-[#a9f2d5]" />
                                  )}
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="space-y-2.5">
                            {custTxs.map((tx) => {
                              const isPartial =
                                tx.paymentStatus === 'partially_paid' &&
                                (Number(tx.remainingBalance) || 0) > 0;
                              const paidSoFar =
                                tx.amountPaid !== undefined
                                  ? Number(tx.amountPaid)
                                  : Number(tx.totalPrice) || 0;
                              const feeAmt = Number(tx.partialPaymentFeeAmount) || 0;
                              const feePct =
                                tx.partialPaymentFeePct !== undefined
                                  ? Number(tx.partialPaymentFeePct)
                                  : summary.defaultLateFeePct;
                              const remBal = isPartial
                                ? Number(tx.remainingBalance) || 0
                                : 0;
                              const resolvedCost = resolveTransactionCostBasis(
                                tx,
                                getProductById(tx.productId)
                              );
                              const txCostPaid = resolvedCost.totalCostBasis;
                              const txWhatIMake = resolvedCost.netProfit;

                              return (
                                <div
                                  key={tx.id}
                                  data-testid="customer-payment-ledger-row"
                                  className="qvault-nested-3d-glass-card p-3.5 sm:p-4 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                                >
                                  <div className="space-y-1.5">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="font-bold text-[#e6fff5]">
                                        {getProductName(tx.productId)}
                                      </span>
                                      <span className="text-[#a9f2d5] font-mono tabular-nums">
                                        {tx.amount} {tx.unit} @ ${tx.unitPrice.toFixed(2)}
                                      </span>
                                      <span aria-hidden="true" className="text-white/25">
                                        ·
                                      </span>
                                      <span
                                        className={`text-[10px] font-bold uppercase tracking-wider ${
                                          isPartial
                                            ? 'text-amber-300'
                                            : 'text-[#a9f2d5]'
                                        }`}
                                      >
                                        {isPartial ? 'Partially Paid' : 'Paid in Full'}
                                      </span>
                                    </div>

                                    {/* Simultaneous True Margin ("What I Make vs. What Was Paid") Breakdown Row */}
                                    <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[11px] font-mono tabular-nums text-[#e6fff5]">
                                      <span className="text-[#a9f2d5]">
                                        What Was Paid (Cost):{' '}
                                        <strong className="text-[#e6fff5]">
                                          ${txCostPaid.toFixed(2)}
                                        </strong>
                                      </span>
                                      <span className="text-[#a9f2d5]">
                                        Order Gross:{' '}
                                        <strong className="text-[#e6fff5]">
                                          ${tx.totalPrice.toFixed(2)}
                                        </strong>
                                      </span>
                                      <span className="text-[#a9f2d5]">
                                        Buyer Paid In:{' '}
                                        <strong className="text-[#e6fff5]">
                                          ${paidSoFar.toFixed(2)}
                                        </strong>
                                      </span>
                                      {feeAmt > 0 && (
                                        <span className="text-amber-300">
                                          +{feePct}% Late Fee: ${feeAmt.toFixed(2)}
                                        </span>
                                      )}
                                      {isPartial && (
                                        <span className="text-amber-300 font-bold">
                                          Balance Owed: ${remBal.toFixed(2)}
                                        </span>
                                      )}
                                      <span className="text-[#a9f2d5] font-bold">
                                        What I Make:{' '}
                                        <strong className="text-[#e6fff5]">
                                          {txWhatIMake >= 0 ? '+' : '-'}$
                                          {Math.abs(txWhatIMake).toFixed(2)}
                                        </strong>
                                      </span>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[10px] text-[#d8f8ea] font-mono">
                                      <span className="qvault-date-log-badge px-2.5 py-1">
                                        <Calendar size={11} className="text-[#a9f2d5] shrink-0" />
                                        <span>
                                          Logged Date:{' '}
                                          {formatDisplayPaymentDate(
                                            tx.paymentDateFormatted || tx.date
                                          )}
                                        </span>
                                      </span>
                                      {!isPartial && (
                                        <span
                                          data-testid="payment-settled-time-badge"
                                          className="qvault-date-log-badge px-2.5 py-1 text-[#a9f2d5]"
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
                                        variant="compact"
                                        className="text-[#e6fff5]/85 mt-0.5"
                                      />
                                    )}
                                  </div>

                                  <div className="flex flex-wrap items-center gap-2 self-end sm:self-center shrink-0">
                                    {isPartial && onUpdateTransactionLateFeePct && (
                                      <div className="flex items-center gap-2">
                                        <span className="text-[10px] font-bold uppercase text-[#a9f2d5] whitespace-nowrap">
                                          Late Fee (%)
                                        </span>
                                        <div className="relative flex items-center w-16 h-8 shrink-0">
                                          <input
                                            type="number"
                                            step="0.5"
                                            min="0"
                                            max="1000"
                                            aria-label={`Adjust late payment fee percentage for ${cust.name}`}
                                            data-testid={`customer-tx-late-fee-pct-input-${tx.id}`}
                                            data-single-border-suffix="true"
                                            value={feePct}
                                            onChange={(e) => {
                                              const parsed = parseFloat(e.target.value);
                                              if (!isNaN(parsed) && parsed >= 0) {
                                                onUpdateTransactionLateFeePct(tx.id, parsed);
                                              } else if (e.target.value === '') {
                                                onUpdateTransactionLateFeePct(tx.id, 0);
                                              }
                                            }}
                                            className="w-full h-8 bg-[#020604] border border-[#a9f2d5]/45 focus:border-[#e6fff5] rounded-lg pl-2 pr-5 text-xs font-mono tabular-nums font-bold text-[#e6fff5] focus:outline-none text-right"
                                          />
                                          <span className="pointer-events-none select-none absolute right-2 top-1/2 -translate-y-1/2 text-[11px] font-mono tabular-nums font-bold text-[#a9f2d5] leading-none">
                                            %
                                          </span>
                                        </div>
                                      </div>
                                    )}
                                    {isPartial && onSettleTransactionBalance && (
                                      <button
                                        type="button"
                                        onClick={() => onSettleTransactionBalance(tx.id)}
                                        className="px-3 py-1.5 rounded-lg bg-emerald-400 text-emerald-950 font-bold text-[11px] hover:brightness-105 cursor-pointer transition"
                                      >
                                        Settle ${remBal.toFixed(2)}
                                      </button>
                                    )}
                                    {onEditTransaction && managingLedgerByCustomer[cust.id] && (
                                      <button
                                        type="button"
                                        onClick={() => onEditTransaction(tx)}
                                        className="w-7 h-7 min-w-[28px] min-h-[28px] p-0 rounded-[3px] bg-[#04100b] border border-[#a9f2d5]/30 hover:border-[#a9f2d5]/60 text-[#e6fff5] inline-flex items-center justify-center cursor-pointer transition animate-fadeIn"
                                        title="Edit payment entry"
                                      >
                                        <Edit2 size={12} />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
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
    </div>
  );
};
