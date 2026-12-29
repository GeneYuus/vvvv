import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import type { Product, Customer, CustomerTransaction, PaymentStatus } from '../types.ts';
import {
  BUYER_TIER_ORDER,
  normalizeBuyerTierRates,
  getBuyerTierRatePct,
  formatBuyerTierRatePct,
  applyBuyerTierRateToUnitPrice,
  resolveCanonicalBuyerTierName,
  computeProductPricingMath,
  computePartialPaymentBreakdown,
  DEFAULT_PARTIAL_PAYMENT_FEE_PCT,
  getDefaultPartialPaymentFeePct,
  saveDefaultPartialPaymentFeePct,
  formatDisplayPaymentDate,
  formatStandardPaymentDate,
  getDoseManagerUnitOptions,
  normalizeCartFillGrams,
  convertQuantityBetweenUnits,
  convertUnitPriceBetweenUnits,
  formatConvertedStockImpact,
  normalizeUnitKey,
  resolveCartStrainForProduct,
} from '../utils/apothecaryStore.ts';
import { useAnimatedModalLifecycle } from '../utils/fluentSizing.ts';
import { useEphemeralModalDraftContinuity } from '../utils/ephemeralModalDraftVault.ts';
import { useRegisterWorkspaceModal } from '../utils/modalCoordinator.ts';
import { AutoFitNoteText, AutoFitNoteTextarea } from './AutoFitNote.tsx';
import {
  X,
  DollarSign,
  UserPlus,
  Users,
  FileText,
  TrendingUp,
  ArrowRightLeft,
  CheckCircle2,
  Calendar,
  Lock,
  ShieldCheck,
} from 'lucide-react';

interface PendingTransactionPayload {
  transactionId?: string;
  productId: string;
  cartStrainId?: string;
  cartStrainName?: string;
  customerId: string;
  customerName: string;
  date: string;
  amount: number;
  unit: string;
  unitPrice: number;
  totalPrice: number;
  paymentStatus: PaymentStatus;
  amountPaid: number;
  partialPaymentFeePct: number;
  personalCommissionSplitPct: number;
  customerNotes: string;
  deductFromStock: boolean;
  isCompReserve?: boolean;
  newCustomerData?: {
    name: string;
    contact?: string;
    tier?: string;
    commissionRatePct?: number;
    notes?: string;
  };
}

interface TransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  products: Product[];
  customers: Customer[];
  buyerTierRates?: Record<string, number>;
  selectedProductId: string;
  preselectedCustomerId?: string | null;
  initialTransaction?: CustomerTransaction | null;
  onSaveTransaction: (data: PendingTransactionPayload) => void;
}

export const TransactionModal: React.FC<TransactionModalProps> = ({
  isOpen,
  onClose,
  products,
  customers,
  buyerTierRates,
  selectedProductId,
  preselectedCustomerId,
  initialTransaction,
  onSaveTransaction,
}) => {
  const normalizedBuyerTierRates = useMemo(
    () => normalizeBuyerTierRates(buyerTierRates),
    [buyerTierRates]
  );
  const [productId, setProductId] = useState(selectedProductId);
  const [selectedStrainId, setSelectedStrainId] = useState<string>('');
  const [customerMode, setCustomerMode] = useState<'existing' | 'new'>('existing');
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerContact, setNewCustomerContact] = useState('');
  const [newCustomerTier, setNewCustomerTier] = useState('Standard');

  const [amount, setAmount] = useState('1.0');
  const [selectedUnit, setSelectedUnit] = useState('g');
  const [unitPrice, setUnitPrice] = useState('');
  const [totalPrice, setTotalPrice] = useState('');

  // Payment Status & Adjustable Late Payment Fee State (Uncapped Beyond 5%)
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('paid');
  const [amountPaidInput, setAmountPaidInput] = useState('');
  const [partialFeePctInput, setPartialFeePctInput] = useState(() =>
    String(getDefaultPartialPaymentFeePct())
  );

  // Auto-captured read-only date
  const [capturedIsoDate, setCapturedIsoDate] = useState('');
  const [customerNotes, setCustomerNotes] = useState('');
  const [deductFromStock, setDeductFromStock] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Mandatory Double Confirmation Step State
  const [pendingConfirmPayload, setPendingConfirmPayload] =
    useState<PendingTransactionPayload | null>(null);

  useEphemeralModalDraftContinuity(
    'transaction-modal',
    isOpen,
    () => ({
      productId,
      selectedStrainId,
      customerMode,
      selectedCustomerId,
      newCustomerName,
      newCustomerContact,
      newCustomerTier,
      amount,
      selectedUnit,
      unitPrice,
      totalPrice,
      paymentStatus,
      amountPaidInput,
      partialFeePctInput,
      capturedIsoDate,
      customerNotes,
      deductFromStock,
    }),
    (restored) => {
      if (restored.productId) setProductId(restored.productId);
      if (restored.selectedStrainId !== undefined) setSelectedStrainId(restored.selectedStrainId);
      if (restored.customerMode) setCustomerMode(restored.customerMode);
      if (restored.selectedCustomerId !== undefined) setSelectedCustomerId(restored.selectedCustomerId);
      if (restored.newCustomerName !== undefined) setNewCustomerName(restored.newCustomerName);
      if (restored.newCustomerContact !== undefined) {
        setNewCustomerContact(restored.newCustomerContact);
      }
      if (restored.newCustomerTier) setNewCustomerTier(restored.newCustomerTier);
      if (restored.amount !== undefined) setAmount(restored.amount);
      if (restored.selectedUnit) setSelectedUnit(restored.selectedUnit);
      if (restored.unitPrice !== undefined) setUnitPrice(restored.unitPrice);
      if (restored.totalPrice !== undefined) setTotalPrice(restored.totalPrice);
      if (restored.paymentStatus) setPaymentStatus(restored.paymentStatus);
      if (restored.amountPaidInput !== undefined) setAmountPaidInput(restored.amountPaidInput);
      if (restored.partialFeePctInput !== undefined) {
        setPartialFeePctInput(restored.partialFeePctInput);
      }
      if (restored.capturedIsoDate) setCapturedIsoDate(restored.capturedIsoDate);
      if (restored.customerNotes !== undefined) setCustomerNotes(restored.customerNotes);
      if (restored.deductFromStock !== undefined) setDeductFromStock(restored.deductFromStock);
    }
  );

  const selectedProduct = products.find((p) => p.id === productId) || products[0];
  const baseProductUnit = selectedProduct?.unit || 'g';
  const effectiveCartFillGrams = useMemo(
    () => normalizeCartFillGrams(selectedProduct?.cartFillGrams),
    [selectedProduct?.cartFillGrams]
  );
  const availableStrains = useMemo(
    () =>
      Array.isArray(selectedProduct?.cartStrains)
        ? selectedProduct.cartStrains
        : [],
    [selectedProduct]
  );
  const hasStrains = availableStrains.length > 0;
  const activeStrain = useMemo(
    () =>
      hasStrains
        ? availableStrains.find((s) => s.id === selectedStrainId) ||
          availableStrains[0]
        : undefined,
    [hasStrains, availableStrains, selectedStrainId]
  );

  useEffect(() => {
    if (!isOpen) return;

    setPendingConfirmPayload(null);

    const targetProdId = initialTransaction
      ? initialTransaction.productId
      : selectedProductId || products[0]?.id || '';
    const prod = products.find((p) => p.id === targetProdId) || products[0];
    setProductId(targetProdId);

    const prodStrains = Array.isArray(prod?.cartStrains) ? prod.cartStrains : [];
    const defaultLateFeeRate = getDefaultPartialPaymentFeePct();

    if (initialTransaction) {
      const matchedTxStrain = resolveCartStrainForProduct(
        prod,
        initialTransaction.cartStrainId,
        initialTransaction.cartStrainName
      );
      setSelectedStrainId(
        matchedTxStrain?.id || prodStrains[0]?.id || ''
      );
      setCustomerMode('existing');
      setSelectedCustomerId(initialTransaction.customerId || '');
      setNewCustomerName(initialTransaction.customerName || '');
      setAmount(String(initialTransaction.amount));
      setSelectedUnit(
        initialTransaction.unit ||
          matchedTxStrain?.unit ||
          prod?.unit ||
          'g'
      );
      setUnitPrice(String(initialTransaction.unitPrice));
      setTotalPrice(String(initialTransaction.totalPrice));
      const initStatus: PaymentStatus =
        initialTransaction.paymentStatus === 'partially_paid'
          ? 'partially_paid'
          : 'paid';
      setPaymentStatus(initStatus);
      setAmountPaidInput(
        initialTransaction.amountPaid !== undefined
          ? String(initialTransaction.amountPaid)
          : String(initialTransaction.totalPrice)
      );
      setPartialFeePctInput(
        String(
          initialTransaction.partialPaymentFeePct !== undefined &&
            initialTransaction.partialPaymentFeePct > 0
            ? initialTransaction.partialPaymentFeePct
            : defaultLateFeeRate
        )
      );
      setCustomerNotes(initialTransaction.customerNotes || '');
      setDeductFromStock(initialTransaction.deductedFromStock);
      setCapturedIsoDate(initialTransaction.date || new Date().toISOString());
    } else {
      const firstStrain = prodStrains[0];
      setSelectedStrainId(firstStrain?.id || '');
      const targetCust =
        (preselectedCustomerId &&
          customers.find((c) => c.id === preselectedCustomerId)) ||
        customers[0] ||
        null;

      if (targetCust) {
        setCustomerMode('existing');
        setSelectedCustomerId(targetCust.id);
        const custLateFeeRate =
          targetCust.commissionRatePct !== undefined &&
          targetCust.commissionRatePct >= 0
            ? targetCust.commissionRatePct
            : defaultLateFeeRate;
        setPartialFeePctInput(String(custLateFeeRate));
      } else {
        setCustomerMode('new');
        setSelectedCustomerId('');
        setPartialFeePctInput(String(defaultLateFeeRate));
      }
      setNewCustomerName('');
      setNewCustomerContact('');
      setNewCustomerTier('Standard');
      setAmount('1.0');
      const initUnit = (firstStrain?.unit || prod?.unit || 'g').trim();
      setSelectedUnit(initUnit);
      const initTier = targetCust
        ? resolveCanonicalBuyerTierName(targetCust.tier || 'Standard')
        : 'Standard';
      const baseSell = prod?.sellingPrice ? prod.sellingPrice : 0;
      const scaledRetailPrice =
        baseSell > 0
          ? convertUnitPriceBetweenUnits(
              baseSell,
              prod?.unit || 'g',
              initUnit,
              prod?.cartFillGrams
            )
          : 0;
      const defaultPrice =
        scaledRetailPrice > 0
          ? applyBuyerTierRateToUnitPrice(
              scaledRetailPrice,
              initTier,
              normalizedBuyerTierRates
            )
          : 0;
      setUnitPrice(defaultPrice > 0 ? String(defaultPrice) : '');
      const defaultTotalStr = defaultPrice > 0 ? defaultPrice.toFixed(2) : '';
      setTotalPrice(defaultTotalStr);
      setPaymentStatus('paid');
      setAmountPaidInput(defaultTotalStr);
      setCustomerNotes('');
      setDeductFromStock(true);
      setCapturedIsoDate(new Date().toISOString());
    }
    setError(null);
  }, [
    isOpen,
    initialTransaction,
    selectedProductId,
    preselectedCustomerId,
    products,
    customers,
    normalizedBuyerTierRates,
  ]);

  const handleLateFeePctInputChange = (val: string) => {
    setPartialFeePctInput(val);
    if (val.trim() === '') {
      return;
    }
    const num = parseFloat(val);
    if (!isNaN(num) && num >= 0) {
      saveDefaultPartialPaymentFeePct(num);
    }
  };

  const unitOptions = useMemo(
    () => getDoseManagerUnitOptions(selectedProduct),
    [selectedProduct]
  );

  const numAmt = parseFloat(amount) || 0;
  const stockImpact = useMemo(
    () =>
      formatConvertedStockImpact(
        numAmt,
        selectedUnit,
        baseProductUnit,
        selectedProduct?.stock || 0,
        effectiveCartFillGrams
      ),
    [
      numAmt,
      selectedUnit,
      baseProductUnit,
      selectedProduct?.stock,
      effectiveCartFillGrams,
    ]
  );

  const numTotal = parseFloat(totalPrice) || 0;
  const parsedAmountPaid = parseFloat(amountPaidInput);
  const parsedFeePct = parseFloat(partialFeePctInput);
  const customLateFeePct = !isNaN(parsedFeePct)
    ? Math.max(0, Math.min(1000, parsedFeePct))
    : DEFAULT_PARTIAL_PAYMENT_FEE_PCT;

  const prodMath = selectedProduct ? computeProductPricingMath(selectedProduct) : null;
  const rawCostBasisPerProdUnit = prodMath ? prodMath.unitCost1g : 0;
  const costBasisPerSelectedUnit = convertUnitPriceBetweenUnits(
    rawCostBasisPerProdUnit,
    baseProductUnit,
    selectedUnit,
    effectiveCartFillGrams
  );
  const totalCost = parseFloat(
    (stockImpact.deductedInProductUnit * rawCostBasisPerProdUnit).toFixed(2)
  );

  const liveBreakdown = useMemo(
    () =>
      computePartialPaymentBreakdown({
        paymentStatus,
        baseOrderTotal: numTotal,
        amountPaidNow: !isNaN(parsedAmountPaid) ? parsedAmountPaid : numTotal * 0.5,
        feePct: customLateFeePct,
        costBasisTotal: totalCost,
      }),
    [paymentStatus, numTotal, parsedAmountPaid, customLateFeePct, totalCost]
  );

  useRegisterWorkspaceModal(isOpen);

  const { shouldRender, isClosing, requestClose } = useAnimatedModalLifecycle(
    isOpen,
    onClose,
    180
  );

  if (!shouldRender) return null;

  const syncTotalAndPaid = (nextTotalStr: string) => {
    setTotalPrice(nextTotalStr);
    const nextNum = parseFloat(nextTotalStr) || 0;
    if (paymentStatus === 'paid') {
      setAmountPaidInput(nextTotalStr);
    } else if (!amountPaidInput || parseFloat(amountPaidInput) > nextNum) {
      setAmountPaidInput((nextNum * 0.5).toFixed(2));
    }
  };

  const handleAmountChange = (val: string) => {
    setAmount(val);
    const parsedAmt = parseFloat(val);
    const parsedUnit = parseFloat(unitPrice);
    if (!isNaN(parsedAmt) && !isNaN(parsedUnit)) {
      syncTotalAndPaid((parsedAmt * parsedUnit).toFixed(2));
    }
  };

  const handleUnitPriceChange = (val: string) => {
    setUnitPrice(val);
    const parsedAmt = parseFloat(amount);
    const parsedUnit = parseFloat(val);
    if (!isNaN(parsedAmt) && !isNaN(parsedUnit)) {
      syncTotalAndPaid((parsedAmt * parsedUnit).toFixed(2));
    }
  };

  const activeBuyerTier =
    customerMode === 'new'
      ? resolveCanonicalBuyerTierName(newCustomerTier)
      : resolveCanonicalBuyerTierName(
          customers.find((c) => c.id === selectedCustomerId)?.tier || 'Standard'
        );

  const activeBuyerTierRatePct = getBuyerTierRatePct(
    activeBuyerTier,
    normalizedBuyerTierRates
  );

  const computeTierAdjustedUnitPrice = (
    prod: Product | undefined,
    targetUnit: string,
    targetTier: string
  ): number => {
    if (!prod || prod.sellingPrice === undefined || prod.sellingPrice <= 0) {
      return 0;
    }
    const scaledRetail = convertUnitPriceBetweenUnits(
      prod.sellingPrice,
      prod.unit || 'g',
      targetUnit,
      prod.cartFillGrams
    );
    return applyBuyerTierRateToUnitPrice(
      scaledRetail,
      targetTier,
      normalizedBuyerTierRates
    );
  };

  const handleUnitSelectChange = (nextUnit: string, overrideTier?: string) => {
    setSelectedUnit(nextUnit);
    if (
      selectedProduct &&
      selectedProduct.sellingPrice !== undefined &&
      selectedProduct.sellingPrice > 0
    ) {
      const adjustedPrice = computeTierAdjustedUnitPrice(
        selectedProduct,
        nextUnit,
        overrideTier ?? activeBuyerTier
      );
      setUnitPrice(String(adjustedPrice));
      const parsedAmt = parseFloat(amount);
      if (!isNaN(parsedAmt)) {
        syncTotalAndPaid((parsedAmt * adjustedPrice).toFixed(2));
      }
    }
  };

  const handleProductChange = (newProdId: string) => {
    setProductId(newProdId);
    const prod = products.find((p) => p.id === newProdId);
    if (prod) {
      const firstStrain =
        Array.isArray(prod.cartStrains) && prod.cartStrains.length > 0
          ? prod.cartStrains[0]
          : undefined;
      setSelectedStrainId(firstStrain?.id || '');
      const nextUnit = (firstStrain?.unit || prod.unit || 'g').trim();
      setSelectedUnit(nextUnit);
      if (prod.sellingPrice !== undefined) {
        const adjustedPrice = computeTierAdjustedUnitPrice(
          prod,
          nextUnit,
          activeBuyerTier
        );
        const priceStr = String(adjustedPrice);
        setUnitPrice(priceStr);
        const parsedAmt = parseFloat(amount);
        if (!isNaN(parsedAmt)) {
          syncTotalAndPaid((parsedAmt * adjustedPrice).toFixed(2));
        }
      }
    }
  };

  const handleStrainChange = (nextStrainId: string, overrideTier?: string) => {
    setSelectedStrainId(nextStrainId);
    const chosenStrain = availableStrains.find((s) => s.id === nextStrainId);
    if (chosenStrain) {
      const nextUnit = (chosenStrain.unit || baseProductUnit).trim();
      handleUnitSelectChange(nextUnit, overrideTier);
    } else if (overrideTier) {
      const adjustedPrice = computeTierAdjustedUnitPrice(
        selectedProduct,
        selectedUnit,
        overrideTier
      );
      if (adjustedPrice > 0) {
        handleUnitPriceChange(String(adjustedPrice));
      }
    }
  };

  const handleSelectPaymentStatus = (nextStatus: PaymentStatus) => {
    setPaymentStatus(nextStatus);
    if (nextStatus === 'paid') {
      setAmountPaidInput(numTotal > 0 ? numTotal.toFixed(2) : '0.00');
    } else {
      const currentPaid = parseFloat(amountPaidInput);
      if (isNaN(currentPaid) || currentPaid >= numTotal || currentPaid <= 0) {
        setAmountPaidInput(numTotal > 0 ? (numTotal * 0.5).toFixed(2) : '0.00');
      }
    }
  };

  const scaledBaseSellingPrice = selectedProduct?.sellingPrice
    ? convertUnitPriceBetweenUnits(
        selectedProduct.sellingPrice,
        baseProductUnit,
        selectedUnit,
        effectiveCartFillGrams
      )
    : 0;

  const applyTierRateForName = (tierName: string) => {
    const baseSell = scaledBaseSellingPrice || parseFloat(unitPrice) || 0;
    if (baseSell <= 0) return;
    const adjusted = applyBuyerTierRateToUnitPrice(
      baseSell,
      tierName,
      normalizedBuyerTierRates
    );
    handleUnitPriceChange(String(adjusted));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      setError('Please enter a valid quantity greater than 0.');
      return;
    }

    const parsedUnit = unitPrice.trim() === '' ? 0 : parseFloat(unitPrice);
    if (isNaN(parsedUnit) || parsedUnit < 0) {
      setError('Please enter a valid selling price ($0.00 or greater).');
      return;
    }
    const numUnitPrice = parsedUnit;

    const finalOrderTotal =
      totalPrice !== '' && !isNaN(parseFloat(totalPrice))
        ? Math.max(0, parseFloat(totalPrice))
        : parseFloat((numAmount * numUnitPrice).toFixed(2));
    const isCompReserve = finalOrderTotal <= 0;

    if (paymentStatus === 'partially_paid') {
      const paidVal = parseFloat(amountPaidInput);
      if (isNaN(paidVal) || paidVal < 0) {
        setError('Please enter a valid partial payment amount.');
        return;
      }
      if (paidVal >= finalOrderTotal && finalOrderTotal > 0) {
        setError(
          'Partial payment must be less than the total order amount, or switch to Mark as Paid.'
        );
        return;
      }
    }

    let finalCustomerId = selectedCustomerId;
    let finalCustomerName = '';
    let newCustomerData:
      | {
          name: string;
          contact?: string;
          tier?: string;
          commissionRatePct?: number;
          notes?: string;
        }
      | undefined;

    if (customerMode === 'new') {
      if (!newCustomerName.trim()) {
        setError('Please enter the customer name.');
        return;
      }
      finalCustomerName = newCustomerName.trim();
      newCustomerData = {
        name: finalCustomerName,
        contact: newCustomerContact.trim(),
        tier: newCustomerTier,
        commissionRatePct: customLateFeePct,
        notes: customerNotes.trim(),
      };
    } else {
      const found = customers.find((c) => c.id === selectedCustomerId);
      if (!found && initialTransaction) {
        finalCustomerName = initialTransaction.customerName;
      } else if (!found) {
        setError('Please select a customer or add a new customer.');
        return;
      } else {
        finalCustomerName = found.name;
      }
    }

    const isoDate = capturedIsoDate || new Date().toISOString();

    setError(null);
    setPendingConfirmPayload({
      transactionId: initialTransaction?.id,
      productId,
      ...(hasStrains && activeStrain
        ? {
            cartStrainId: activeStrain.id,
            cartStrainName: activeStrain.name,
          }
        : {}),
      customerId: finalCustomerId,
      customerName: finalCustomerName,
      date: isoDate,
      amount: numAmount,
      unit: selectedUnit || baseProductUnit,
      unitPrice: numUnitPrice,
      totalPrice: finalOrderTotal,
      paymentStatus: isCompReserve ? 'paid' : liveBreakdown.paymentStatus,
      amountPaid: isCompReserve ? 0 : liveBreakdown.amountPaidNow,
      partialPaymentFeePct:
        !isCompReserve && liveBreakdown.paymentStatus === 'partially_paid'
          ? customLateFeePct
          : 0,
      personalCommissionSplitPct: 0,
      customerNotes: customerNotes.trim(),
      deductFromStock,
      isCompReserve,
      newCustomerData,
    });
  };

  const handleConfirmAndSave = () => {
    if (!pendingConfirmPayload) return;
    onSaveTransaction(pendingConfirmPayload);
    setPendingConfirmPayload(null);
    requestClose();
  };

  const netProfit = liveBreakdown.totalWithFee - totalCost;
  const marginSpreadPct =
    totalCost > 0 ? parseFloat(((netProfit / totalCost) * 100).toFixed(1)) : 0;

  const quickPresets =
    normalizeUnitKey(selectedUnit) === 'oz'
      ? [0.125, 0.25, 0.5, 1.0, 2.0, 4.0]
      : normalizeUnitKey(selectedUnit) === 'mg'
      ? [50, 100, 250, 500, 1000]
      : [0.5, 1.0, 2.0, 3.5, 7.0, 14.0, 28.0];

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
        className={`relative fluent-dialog-surface faceted-modal-surface w-full max-w-xl overflow-hidden flex flex-col max-h-[92dvh] ${
          isClosing ? 'animate-fluentDialogExit' : 'animate-tgModal'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-[#dceee8]/16 flex justify-between items-center bg-[#040c09]/85 shrink-0">
          <div className="flex items-center gap-2">
            <DollarSign size={18} className="text-cyan-300" />
            <div>
              <h2 className="text-base font-bold text-[#e6fff5]">
                {pendingConfirmPayload
                  ? 'Confirm Payment & Margin'
                  : initialTransaction
                  ? 'Edit Sale & Margin'
                  : 'Log Sale & Margin'}
              </h2>
              <p className="text-[11px] text-[#d8f8ea]/75">
                {pendingConfirmPayload
                  ? 'Review Cost Basis, Late Fee & Net Margin'
                  : 'Cost Basis vs. Net Margin · Custom Late Fee'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={requestClose}
            aria-label="Close dialog"
            className="fluent-caption-btn fluent-caption-close w-8 h-8 p-0 inline-flex items-center justify-center leading-none text-[#d8f8ea]/80 hover:text-white rounded-md transition cursor-pointer"
          >
            <X size={18} className="block m-auto" />
          </button>
        </div>

        {pendingConfirmPayload ? (
          /* MANDATORY DOUBLE CONFIRMATION VIEW BEFORE FINALIZING PAYMENT */
          <div
            data-testid="tx-double-confirmation-modal"
            className="flex flex-col flex-1 min-h-0 overflow-hidden animate-fadeIn"
          >
            <div
              data-modal-scroll-body="true"
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y p-5 sm:p-6 space-y-4"
            >
            <div data-unboxed-section="true" className="space-y-3.5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#a9f2d5]">
                <ShieldCheck size={16} />
                <span>Verify Payment &amp; Margin Details (What I Make vs. What Was Paid)</span>
              </div>
              <p className="text-xs text-[#d8f8ea]/85">
                Please review and confirm the buyer, payment status, custom late payment fee, What Was Paid (cost basis), and What I Make (net profit margin) before saving to the vault.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-3 pt-3 border-t border-[#dceee8]/16 text-xs font-mono tabular-nums">
                <div className="pb-2.5 border-b border-[#dceee8]/14">
                  <span className="text-[10px] uppercase text-[#a9f2d5]/80 block">
                    Buyer
                  </span>
                  <span className="text-sm font-bold text-[#E6FFF5]">
                    {pendingConfirmPayload.customerName}
                  </span>
                </div>

                <div className="pb-2.5 border-b border-[#dceee8]/14">
                  <span className="text-[10px] uppercase text-[#a9f2d5]/80 block">
                    Product &amp; Quantity
                  </span>
                  <span className="text-sm font-bold text-[#E6FFF5]">
                    {selectedProduct?.name || 'Product'}
                    {pendingConfirmPayload.cartStrainName
                      ? ` [${pendingConfirmPayload.cartStrainName}]`
                      : ''}{' '}
                    ({pendingConfirmPayload.amount} {pendingConfirmPayload.unit})
                  </span>
                </div>

                <div className="pb-2.5 border-b border-[#dceee8]/14">
                  <span className="text-[10px] uppercase text-[#a9f2d5]/80 block">
                    Payment Status
                  </span>
                  <span
                    className={`text-sm font-bold ${
                      pendingConfirmPayload.paymentStatus === 'partially_paid'
                        ? 'text-cyan-300'
                        : 'text-[#A9F2D5]'
                    }`}
                  >
                    {pendingConfirmPayload.paymentStatus === 'partially_paid'
                      ? `Partially Paid (${customLateFeePct}% Late Fee)`
                      : 'Marked as Paid in Full'}
                  </span>
                </div>

                <div className="pb-2.5 border-b border-[#dceee8]/14">
                  <span className="text-[10px] uppercase text-[#a9f2d5]/80 block">
                    Payment Date (Read-Only)
                  </span>
                  <span className="text-sm font-bold text-[#A9F2D5]">
                    {formatDisplayPaymentDate(pendingConfirmPayload.date)}
                  </span>
                </div>

                <div className="pb-2.5 border-b border-[#dceee8]/14">
                  <span className="text-[10px] uppercase text-[#A9F2D5] block">
                    What Buyer Pays In Now
                  </span>
                  <span className="text-base font-black text-[#E6FFF5]">
                    ${liveBreakdown.amountPaidNow.toFixed(2)}
                  </span>
                  <span className="text-[10px] text-[#A9F2D5]/85 block">
                    Base Order: ${liveBreakdown.baseOrderTotal.toFixed(2)}
                  </span>
                </div>

                <div className="pb-2.5 border-b border-[#dceee8]/14">
                  <span className="text-[10px] uppercase text-[#A9F2D5] block">
                    Late Fee ({liveBreakdown.feePct}%) &amp; Balance Owed
                  </span>
                  <span className="text-base font-black text-[#E6FFF5]">
                    Due: ${liveBreakdown.remainingBalance.toFixed(2)}
                  </span>
                  <span className="text-[10px] text-[#A9F2D5]/85 block">
                    Late Fee Applied: +${liveBreakdown.feeAmount.toFixed(2)}
                  </span>
                </div>

                <div className="pt-1 sm:col-span-2 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] uppercase text-[#A9F2D5] block">
                      What Was Paid (Cost Basis) vs. What I Make (Net Profit)
                    </span>
                    <span className="text-xs text-[#E6FFF5] font-bold">
                      What Was Paid: ${totalCost.toFixed(2)} · Gross Return: ${liveBreakdown.totalWithFee.toFixed(2)}
                    </span>
                  </div>
                  <div className="text-right">
                    {pendingConfirmPayload.isCompReserve ? (
                      <>
                        <span
                          data-testid="tx-confirm-comp-reserve-badge"
                          className="text-sm font-black text-[#A9F2D5] block"
                        >
                          Comp Reserve ($0.00)
                        </span>
                        <span className="text-[10px] font-bold text-[#d8f8ea]/80 block">
                          Unit cost basis preserved · Excluded from paid retail %
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="text-base font-black text-[#E6FFF5] block">
                          What I Make: {netProfit >= 0 ? '+' : '-'}${Math.abs(netProfit).toFixed(2)}
                        </span>
                        <span className="text-[10px] font-bold text-[#A9F2D5] block">
                          {marginSpreadPct >= 0 ? `+${marginSpreadPct}%` : `${marginSpreadPct}%`} Margin Spread
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>

            </div>

            <div
              data-modal-footer-bar="true"
              className="shrink-0 qvault-geometric-action-bar flex items-center justify-end gap-3"
            >
              <button
                type="button"
                data-testid="tx-double-confirm-back-btn"
                onClick={() => setPendingConfirmPayload(null)}
                className="qvault-obsidian-ghost-cancel-btn text-xs"
              >
                &larr; Back to Edit
              </button>
              <button
                type="button"
                data-testid="tx-double-confirm-save-btn"
                onClick={handleConfirmAndSave}
                className="qvault-emerald-liquid-cta-btn text-xs"
              >
                <CheckCircle2 size={14} />
                <span>Confirm &amp; Save Payment</span>
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="flex flex-col flex-1 min-h-0 overflow-hidden"
          >
            <div
              data-modal-scroll-body="true"
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y p-5 sm:p-6 space-y-4"
            >
            {error && (
              <div className="bg-[#410002] border border-[#93000a] text-[#ffb4ab] px-4 py-2.5 rounded-xl text-xs font-medium">
                {error}
              </div>
            )}

            {/* Clean Read-Only System Current Date Stamp (Unboxed on 0.65px Cool-Silver Hairline) */}
            <div
              data-testid="tx-readonly-date-banner"
              className="pb-3 border-b border-[#dceee8]/16 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2 text-xs text-[#d8f8ea]">
                <Calendar size={14} className="text-[#a9f2d5] shrink-0" />
                <span className="font-semibold">Payment Date</span>
              </div>
              <span
                data-testid="tx-readonly-date-badge"
                aria-label="Payment entry date (read-only)"
                data-iso-day={formatStandardPaymentDate(capturedIsoDate)}
                className="qvault-date-log-badge px-3 py-1 font-mono text-xs font-bold text-[#a9f2d5]"
              >
                <Lock size={10} className="opacity-70 shrink-0" />
                <span>{formatDisplayPaymentDate(capturedIsoDate)}</span>
              </span>
            </div>

            {/* Product Selector */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#d8f8ea] mb-1.5">
                Product *
              </label>
              <select
                value={productId}
                onChange={(e) => handleProductChange(e.target.value)}
                disabled={Boolean(initialTransaction)}
                className="emerald-glass-select w-full bg-[#06120d] border border-[#dceee8]/28 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-[#a9f2d5] disabled:opacity-60"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({parseFloat(Number(p.stock).toFixed(3))} {p.unit} in stock • Std
                    Retail: ${p.sellingPrice?.toFixed(2) || '0.00'}/{p.unit})
                  </option>
                ))}
              </select>
            </div>

            {/* Strain Selector (when product has a strain hierarchy) */}
            {hasStrains && activeStrain && (
              <div
                data-testid="tx-modal-strain-selector-panel"
                className="py-3 border-y border-[#dceee8]/16 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-[#A9F2D5]">
                    Strain Sold *
                  </label>
                  <span className="text-[11px] font-mono tabular-nums text-[#E6FFF5]">
                    Strain Stock: {activeStrain.count ?? 0}{' '}
                    {activeStrain.unit || baseProductUnit}
                  </span>
                </div>
                <select
                  data-testid="tx-modal-strain-selector"
                  value={activeStrain.id}
                  onChange={(e) => handleStrainChange(e.target.value)}
                  className="emerald-glass-select w-full bg-[#06100c] border border-[#a9f2d5]/40 rounded-xl px-3.5 py-2.5 text-xs font-mono tabular-nums text-[#E6FFF5] focus:outline-none focus:border-[#a9f2d5]"
                >
                  {availableStrains.map((strain) => {
                    const sUnit = strain.unit || baseProductUnit;
                    const sCount = strain.count ?? 0;
                    const sHolder = (strain.reservedFor || '').trim();
                    return (
                      <option key={strain.id} value={strain.id}>
                        {strain.name}
                        {strain.lineage ? ` (${strain.lineage})` : ''} — {sCount} {sUnit}
                        {sHolder ? ` · ${sHolder}` : ''}
                      </option>
                    );
                  })}
                </select>
                {deductFromStock && numAmt > 0 && (
                  <div
                    data-testid="tx-modal-strain-deduction-preview"
                    className="text-[11px] font-mono tabular-nums text-[#A9F2D5]/90 flex items-center justify-between"
                  >
                    <span>
                      Target Strain: <strong className="text-[#E6FFF5]">{activeStrain.name}</strong>
                    </span>
                    <span>
                      {(() => {
                        const sUnit = activeStrain.unit || baseProductUnit;
                        const sCurrent = activeStrain.count ?? 0;
                        const { convertedAmount } = convertQuantityBetweenUnits(
                          numAmt,
                          selectedUnit,
                          sUnit,
                          effectiveCartFillGrams
                        );
                        const sRem = Math.max(
                          0,
                          parseFloat((sCurrent - convertedAmount).toFixed(4))
                        );
                        return `${sCurrent} ${sUnit} → ${sRem} ${sUnit} remaining`;
                      })()}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Customer Selector or Quick Add — Unboxed on 0.65px Cool-Silver Hairline */}
            <div className="py-3 border-b border-[#dceee8]/16 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold uppercase tracking-wider text-[#a9f2d5] flex items-center gap-1.5">
                  <Users size={14} />
                  <span>Buyer *</span>
                </label>

                {!initialTransaction && (
                  <div
                    data-testid="tx-customer-mode-toggle"
                    className="flex items-center gap-1"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setCustomerMode('existing');
                        const foundCust = customers.find((c) => c.id === selectedCustomerId);
                        const targetTier = resolveCanonicalBuyerTierName(
                          foundCust?.tier || 'Standard'
                        );
                        const adjusted = computeTierAdjustedUnitPrice(
                          selectedProduct,
                          selectedUnit,
                          targetTier
                        );
                        if (adjusted > 0) {
                          handleUnitPriceChange(String(adjusted));
                        }
                      }}
                      className={`px-2.5 py-1 rounded-[5px] text-[11px] font-bold border transition cursor-pointer ${
                        customerMode === 'existing'
                          ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                          : 'bg-[#06120d] text-[#d8f8ea]/80 border-[#dceee8]/22 hover:text-white'
                      }`}
                    >
                      Directory ({customers.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomerMode('new');
                        const adjusted = computeTierAdjustedUnitPrice(
                          selectedProduct,
                          selectedUnit,
                          resolveCanonicalBuyerTierName(newCustomerTier)
                        );
                        if (adjusted > 0) {
                          handleUnitPriceChange(String(adjusted));
                        }
                      }}
                      className={`px-2.5 py-1 rounded-[5px] text-[11px] font-bold border flex items-center gap-1 transition cursor-pointer ${
                        customerMode === 'new'
                          ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                          : 'bg-[#06120d] text-[#d8f8ea]/80 border-[#dceee8]/22 hover:text-white'
                      }`}
                    >
                      <UserPlus size={11} /> New Buyer
                    </button>
                  </div>
                )}
              </div>

              {customerMode === 'existing' ? (
                <div>
                  <select
                    value={selectedCustomerId}
                    data-testid="tx-buyer-select"
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setSelectedCustomerId(nextId);
                      const foundCust = customers.find((c) => c.id === nextId);
                      if (foundCust) {
                        const nextTier = resolveCanonicalBuyerTierName(
                          foundCust.tier || 'Standard'
                        );
                        if (
                          foundCust.commissionRatePct !== undefined &&
                          foundCust.commissionRatePct >= 0
                        ) {
                          setPartialFeePctInput(String(foundCust.commissionRatePct));
                        }
                        let matchedStrainId: string | null = null;
                        if (availableStrains.length > 0) {
                          const targetKey = (
                            foundCust.reserveHolderTag ||
                            foundCust.name ||
                            ''
                          )
                            .trim()
                            .toLowerCase();
                          const custNameKey = (foundCust.name || '')
                            .trim()
                            .toLowerCase();
                          const matchedStrain = availableStrains.find((st) => {
                            const h = (st.reservedFor || '').trim().toLowerCase();
                            return Boolean(h) && (h === targetKey || h === custNameKey);
                          });
                          if (matchedStrain) {
                            matchedStrainId = matchedStrain.id;
                            handleStrainChange(matchedStrain.id, nextTier);
                          }
                        }
                        if (!matchedStrainId) {
                          const adjusted = computeTierAdjustedUnitPrice(
                            selectedProduct,
                            selectedUnit,
                            nextTier
                          );
                          if (adjusted > 0) {
                            handleUnitPriceChange(String(adjusted));
                          }
                        }
                      }
                    }}
                    className="emerald-glass-select w-full h-10 bg-[#030806] border border-[#dceee8]/28 rounded-xl px-3.5 text-xs text-[#E6FFF5] focus:outline-none focus:border-[#a9f2d5]"
                  >
                    {customers.map((c) => {
                      const cTier = resolveCanonicalBuyerTierName(c.tier || 'Standard');
                      const cRateLabel = formatBuyerTierRatePct(
                        getBuyerTierRatePct(cTier, normalizedBuyerTierRates)
                      );
                      return (
                        <option key={c.id} value={c.id}>
                          {c.name} • [{cTier} {cRateLabel}]{' '}
                          {c.commissionRatePct !== undefined
                            ? `• ${c.commissionRatePct}% Late Fee`
                            : `• ${DEFAULT_PARTIAL_PAYMENT_FEE_PCT}% Late Fee`}{' '}
                          {c.contact ? `(${c.contact})` : ''}
                        </option>
                      );
                    })}
                  </select>
                  {customers.find((c) => c.id === selectedCustomerId)?.notes && (
                    <AutoFitNoteText
                      text={customers.find((c) => c.id === selectedCustomerId)?.notes}
                      variant="customer"
                      italicQuote={true}
                      className="text-[#cbd5e1]/85 mt-1.5"
                    />
                  )}
                </div>
              ) : (
                <div className="space-y-2.5">
                  <input
                    type="text"
                    value={newCustomerName}
                    onChange={(e) => setNewCustomerName(e.target.value)}
                    placeholder="Buyer Name or Handle *"
                    className="w-full h-10 bg-[#06120d] border border-[#dceee8]/28 rounded-xl px-3.5 text-xs text-white placeholder-[#d8f8ea]/40 focus:outline-none focus:border-[#a9f2d5]"
                  />
                  <div className="grid grid-cols-2 gap-2 items-end">
                    <input
                      type="text"
                      value={newCustomerContact}
                      onChange={(e) => setNewCustomerContact(e.target.value)}
                      placeholder="Phone / Handle"
                      className="w-full h-10 bg-[#06120d] border border-[#dceee8]/28 rounded-xl px-3.5 text-xs text-white placeholder-[#d8f8ea]/40 focus:outline-none focus:border-[#a9f2d5]"
                    />
                    <select
                      value={resolveCanonicalBuyerTierName(newCustomerTier)}
                      data-testid="tx-new-buyer-tier-select"
                      onChange={(e) => {
                        const nextTier = resolveCanonicalBuyerTierName(e.target.value);
                        setNewCustomerTier(nextTier);
                        const adjusted = computeTierAdjustedUnitPrice(
                          selectedProduct,
                          selectedUnit,
                          nextTier
                        );
                        if (adjusted > 0) {
                          handleUnitPriceChange(String(adjusted));
                        }
                      }}
                      className="emerald-glass-select w-full h-10 bg-[#06120d] border border-[#dceee8]/28 rounded-xl px-3 text-xs text-white focus:outline-none focus:border-[#a9f2d5]"
                    >
                      {BUYER_TIER_ORDER.map((tierOption) => (
                        <option key={tierOption} value={tierOption}>
                          {tierOption} Tier (
                          {formatBuyerTierRatePct(
                            getBuyerTierRatePct(tierOption, normalizedBuyerTierRates)
                          )}
                          )
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </div>

            {/* Quick Quantity Increments Adapted to Selected Unit */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="text-[#d8f8ea]/80 font-semibold mr-1">
                  Quick Qty:
                </span>
                {quickPresets.map((qtyPreset) => {
                  const isSelected = parseFloat(amount) === qtyPreset;
                  return (
                    <button
                      key={qtyPreset}
                      type="button"
                      onClick={() => handleAmountChange(String(qtyPreset))}
                      className={`px-2.5 py-1 rounded-lg font-mono tabular-nums font-bold border transition cursor-pointer ${
                        isSelected
                          ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                          : 'bg-[#06120d] hover:bg-[#0b2219] text-[#d8f8ea] border-[#dceee8]/22'
                      }`}
                    >
                      {qtyPreset} {selectedUnit}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quantity + Unit Dropdown & Customer-Specific Selling Price */}
            <div
              data-testid="tx-quantity-pricing-row"
              className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
            >
              <div className="sm:col-span-6 min-w-0">
                <label className="h-5 flex items-center text-[11px] font-semibold uppercase tracking-wider text-[#d8f8ea] mb-1.5 whitespace-nowrap truncate">
                  Quantity &amp; Unit *
                </label>
                <div className="flex items-stretch gap-1.5 h-10">
                  <input
                    type="number"
                    step="any"
                    min="0.001"
                    required
                    value={amount}
                    onChange={(e) => handleAmountChange(e.target.value)}
                    data-testid="tx-amount-input"
                    className="w-full h-10 bg-[#06120d] border border-[#a9f2d5]/32 rounded-xl px-3.5 text-sm font-mono tabular-nums font-bold text-white focus:outline-none focus:border-[#a9f2d5]"
                  />
                  <select
                    value={selectedUnit}
                    onChange={(e) => handleUnitSelectChange(e.target.value)}
                    aria-label="Transaction quantity unit"
                    data-testid="tx-unit-select"
                    className="emerald-glass-select h-10 bg-[#071711] border border-[#a9f2d5]/32 hover:border-[#a9f2d5]/60 rounded-xl px-2.5 text-xs font-mono font-bold text-[#a9f2d5] focus:outline-none focus:border-[#a9f2d5] cursor-pointer shrink-0"
                  >
                    {unitOptions.map((u) => (
                      <option key={u.value} value={u.value}>
                        {u.shortLabel}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="sm:col-span-3 min-w-0">
                <label className="h-5 flex items-center text-[11px] font-semibold uppercase tracking-wider text-cyan-300 mb-1.5 whitespace-nowrap truncate">
                  Unit Price ($) *
                </label>
                <div className="relative flex items-center h-10">
                  <span className="pointer-events-none select-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono font-bold text-cyan-300 leading-none">
                    $
                  </span>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    required
                    value={unitPrice}
                    onChange={(e) => handleUnitPriceChange(e.target.value)}
                    placeholder="0.00"
                    className="w-full h-10 bg-[#06120d] border border-cyan-400/50 rounded-xl pl-6 pr-2.5 text-sm font-mono tabular-nums font-bold text-cyan-200 focus:outline-none focus:border-cyan-300"
                  />
                </div>
              </div>

              <div className="sm:col-span-3 min-w-0">
                <label className="h-5 flex items-center text-[11px] font-semibold uppercase tracking-wider text-[#a9f2d5] mb-1.5 whitespace-nowrap truncate">
                  Base Total ($)
                </label>
                <div className="relative flex items-center h-10">
                  <span className="pointer-events-none select-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono font-bold text-[#a9f2d5] leading-none">
                    $
                  </span>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={totalPrice}
                    onChange={(e) => syncTotalAndPaid(e.target.value)}
                    placeholder="0.00"
                    className="w-full h-10 bg-[#06120d] border border-[#a9f2d5]/35 rounded-xl pl-6 pr-2.5 text-sm font-mono tabular-nums font-bold text-[#a9f2d5] focus:outline-none focus:border-[#a9f2d5]"
                  />
                </div>
              </div>
            </div>

            {/* Quick Customer Pricing Presets (Live Synced with Vault Buyer Tier Charge Rates) */}
            {scaledBaseSellingPrice > 0 && (
              <div
                data-testid="tx-tier-rate-presets"
                className="flex flex-wrap items-center gap-1.5 text-[11px]"
              >
                <span className="text-[#d8f8ea]/75 mr-1">
                  Tier Rate ({activeBuyerTier}{' '}
                  {formatBuyerTierRatePct(activeBuyerTierRatePct)}):
                </span>
                {BUYER_TIER_ORDER.map((tierOption) => {
                  const tierRatePct = getBuyerTierRatePct(
                    tierOption,
                    normalizedBuyerTierRates
                  );
                  const tierPrice = applyBuyerTierRateToUnitPrice(
                    scaledBaseSellingPrice,
                    tierOption,
                    normalizedBuyerTierRates
                  );
                  const parsedCurrentUnit = parseFloat(unitPrice);
                  const isActiveMatch =
                    activeBuyerTier === tierOption &&
                    Number.isFinite(parsedCurrentUnit) &&
                    Math.abs(parsedCurrentUnit - tierPrice) < 0.005;
                  return (
                    <button
                      key={tierOption}
                      type="button"
                      onClick={() => applyTierRateForName(tierOption)}
                      data-testid={`tx-tier-preset-${tierOption}`}
                      className={`px-2.5 py-1 rounded-lg border font-mono tabular-nums cursor-pointer transition ${
                        isActiveMatch
                          ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5] font-bold'
                          : 'bg-[#06120d] hover:bg-[#0b2219] text-[#d8f8ea] border-[#dceee8]/22'
                      }`}
                    >
                      {tierOption} {formatBuyerTierRatePct(tierRatePct)} ($
                      {tierPrice.toFixed(2)})
                    </button>
                  );
                })}
                {costBasisPerSelectedUnit > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      handleUnitPriceChange(String(costBasisPerSelectedUnit.toFixed(2)))
                    }
                    className="px-2.5 py-1 rounded-lg bg-[#06120d] hover:bg-[#0b2219] text-emerald-300 border border-emerald-500/30 font-mono tabular-nums cursor-pointer"
                  >
                    At Cost (${costBasisPerSelectedUnit.toFixed(2)}/1 {selectedUnit})
                  </button>
                )}
              </div>
            )}

            {/* STREAMLINED PAYMENT OPTIONS, ADJUSTABLE LATE FEE (%) BEYOND 5% & WHAT I MAKE VS. WHAT WAS PAID MARGINS */}
            <div
              data-testid="tx-payment-options-panel"
              data-unboxed-section="true"
              className="pt-4 border-t-[0.65px] border-[#dceee8]/18 space-y-3.5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-[#E6FFF5] flex items-center gap-1.5">
                    <CheckCircle2 size={14} className="text-[#a9f2d5]" />
                    <span>Payment Status &amp; Late Fee (%)</span>
                  </div>
                  <p className="text-[11px] text-[#A9F2D5]/80 mt-0.5">
                    Mark as Paid or Partially Paid
                  </p>
                </div>

                <div
                  data-testid="tx-payment-status-toggle"
                  className="grid grid-cols-2 gap-1.5"
                >
                  <button
                    type="button"
                    data-testid="toggle-mark-as-paid"
                    onClick={() => handleSelectPaymentStatus('paid')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                      paymentStatus === 'paid'
                        ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                        : 'bg-[#030806] text-[#e6fff5]/80 border-[#dceee8]/22 hover:text-[#e6fff5] hover:border-[#a9f2d5]/55'
                    }`}
                  >
                    Mark as Paid
                  </button>
                  <button
                    type="button"
                    data-testid="toggle-partially-paid"
                    onClick={() => handleSelectPaymentStatus('partially_paid')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                      paymentStatus === 'partially_paid'
                        ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                        : 'bg-[#030806] text-[#e6fff5]/80 border-[#dceee8]/22 hover:text-[#e6fff5] hover:border-[#a9f2d5]/55'
                    }`}
                  >
                    Partially Paid
                  </button>
                </div>
              </div>

              {/* Adjustable Late Payment Fee Percentage Control — Single-Border Input with Integrated Right-Edge "%" */}
              <div
                data-testid="tx-late-fee-control"
                className="flex flex-col gap-2 pt-3 border-t-[0.65px] border-[#dceee8]/16"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="tx-partial-fee-pct-input"
                    className="text-[11px] font-bold uppercase tracking-wider text-[#A9F2D5]"
                  >
                    Late Fee (%)
                  </label>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[0, 5, 10, 15, 20, 25].map((presetPct) => {
                      const isPresetActive = Math.abs(customLateFeePct - presetPct) < 0.01;
                      return (
                        <button
                          key={presetPct}
                          type="button"
                          data-testid={`tx-late-fee-preset-${presetPct}`}
                          onClick={() => {
                            handleLateFeePctInputChange(String(presetPct));
                            if (presetPct > 0 && paymentStatus === 'paid') {
                              handleSelectPaymentStatus('partially_paid');
                            }
                          }}
                          className={`px-2.5 py-1 rounded-md text-[10px] font-mono tabular-nums font-bold border transition cursor-pointer ${
                            isPresetActive
                              ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                              : 'bg-[#030806] text-[#E6FFF5] border-[#dceee8]/24 hover:border-[#a9f2d5]/70'
                          }`}
                        >
                          {presetPct}%
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <div className="relative flex items-center w-28 h-10 shrink-0">
                    <input
                      id="tx-partial-fee-pct-input"
                      type="number"
                      step="0.5"
                      min="0"
                      max="1000"
                      placeholder="5"
                      value={partialFeePctInput}
                      onChange={(e) => handleLateFeePctInputChange(e.target.value)}
                      data-testid="tx-partial-fee-pct-input"
                      data-single-border-suffix="true"
                      className="w-full h-10 bg-[#030806] border border-[#a9f2d5]/55 focus:border-[#E6FFF5] rounded-xl pl-3 pr-7 text-right text-xs font-mono tabular-nums font-bold text-[#E6FFF5] placeholder-[#A9F2D5]/60 focus:outline-none"
                    />
                    <span className="pointer-events-none select-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono tabular-nums text-[#A9F2D5] font-bold leading-none">
                      %
                    </span>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-[#A9F2D5] font-bold">
                    (+${liveBreakdown.feeAmount.toFixed(2)} Fee)
                  </span>
                </div>
              </div>

              {paymentStatus === 'partially_paid' && (
                <div className="space-y-3 pt-2 border-t border-[#a9f2d5]/20 animate-fadeIn">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                    <div className="min-w-0">
                      <label className="h-5 flex items-center text-[10px] font-bold uppercase tracking-wider text-[#A9F2D5] mb-1 whitespace-nowrap truncate">
                        Amount Paid Now ($) *
                      </label>
                      <div className="relative flex items-center h-10">
                        <span className="pointer-events-none select-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono font-bold text-[#A9F2D5] leading-none">
                          $
                        </span>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          max={numTotal > 0 ? numTotal : undefined}
                          value={amountPaidInput}
                          onChange={(e) => setAmountPaidInput(e.target.value)}
                          data-testid="tx-amount-paid-input"
                          className="w-full h-10 bg-[#030806] border border-[#a9f2d5]/55 focus:border-[#E6FFF5] rounded-xl pl-6 pr-3 text-xs font-mono tabular-nums font-bold text-[#E6FFF5] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="flex flex-col justify-end min-w-0">
                      <span className="h-5 flex items-center text-[10px] font-bold uppercase tracking-wider text-[#A9F2D5] mb-1 whitespace-nowrap truncate">
                        Balance Owed (Incl. {liveBreakdown.feePct}% Fee)
                      </span>
                      <div className="h-10 px-3 rounded-xl bg-[#030806] border border-[#a9f2d5]/45 flex items-center justify-between font-mono tabular-nums">
                        <span className="text-xs font-black text-[#E6FFF5]">
                          ${liveBreakdown.remainingBalance.toFixed(2)} Due
                        </span>
                        <span className="text-[11px] font-bold text-[#A9F2D5]">
                          (${liveBreakdown.unpaidPrincipal.toFixed(2)} + ${liveBreakdown.feeAmount.toFixed(2)})
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Quick Partial Deposit Presets */}
                  {numTotal > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="text-[#A9F2D5]/85">Quick Deposit:</span>
                      {[0.25, 0.5, 0.75].map((ratio) => {
                        const presetAmt = (numTotal * ratio).toFixed(2);
                        return (
                          <button
                            key={ratio}
                            type="button"
                            onClick={() => setAmountPaidInput(presetAmt)}
                            className="px-2 py-0.5 rounded-lg bg-[#030806] hover:bg-[#092218] text-[#A9F2D5] border border-[#a9f2d5]/35 font-mono tabular-nums cursor-pointer"
                          >
                            {Math.round(ratio * 100)}% (${presetAmt})
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Unboxed Metric Columns on 0.65px Cool-Silver Hairline: What Was Paid vs. What I Make */}
              <div
                data-testid="tx-simultaneous-breakdown"
                className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-[#dceee8]/18 text-xs font-mono tabular-nums"
              >
                <div className="py-1 pr-2">
                  <span className="text-[10px] uppercase text-[#A9F2D5] block">
                    What Was Paid (Cost)
                  </span>
                  <span className="text-sm font-black text-[#E6FFF5] block">
                    ${totalCost.toFixed(2)}
                  </span>
                  <span className="text-[10px] text-[#A9F2D5] block">
                    Paid In: ${liveBreakdown.amountPaidNow.toFixed(2)}
                  </span>
                </div>

                <div className="py-1 pr-2">
                  <span className="text-[10px] uppercase text-[#A9F2D5] block">
                    Late Fee ({liveBreakdown.feePct}%)
                  </span>
                  <span className="text-sm font-black text-[#E6FFF5] block">
                    +${liveBreakdown.feeAmount.toFixed(2)}
                  </span>
                  <span className="text-[10px] text-[#A9F2D5] block">
                    on ${liveBreakdown.unpaidPrincipal.toFixed(2)} unpaid
                  </span>
                </div>

                <div className="py-1 pr-2">
                  <span className="text-[10px] uppercase text-[#A9F2D5] block">
                    Balance Owed
                  </span>
                  <span className="text-sm font-black text-[#E6FFF5] block">
                    ${liveBreakdown.remainingBalance.toFixed(2)}
                  </span>
                  <span className="text-[10px] text-[#A9F2D5] block">
                    {liveBreakdown.remainingBalance > 0
                      ? `Incl. ${liveBreakdown.feePct}% fee`
                      : 'Settled in full'}
                  </span>
                </div>

                <div className="py-1">
                  <span className="text-[10px] uppercase text-[#A9F2D5] block">
                    {liveBreakdown.baseOrderTotal <= 0
                      ? 'Comp / Free Reserve'
                      : 'What I Make (Net)'}
                  </span>
                  {liveBreakdown.baseOrderTotal <= 0 ? (
                    <>
                      <span
                        data-testid="tx-comp-reserve-badge"
                        className="text-sm font-black text-[#a9f2d5] block"
                      >
                        Comp ($0.00)
                      </span>
                      <span className="text-[10px] text-[#d8f8ea]/80 block">
                        Auto-tagged · Cost preserved
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="text-sm font-black text-[#a9f2d5] block">
                        {netProfit >= 0 ? '+' : '-'}${Math.abs(netProfit).toFixed(2)}
                      </span>
                      <span className="text-[10px] text-[#A9F2D5] block">
                        {totalCost > 0
                          ? `${marginSpreadPct >= 0 ? '+' : ''}${marginSpreadPct}% Margin`
                          : `Gross: $${liveBreakdown.totalWithFee.toFixed(2)}`}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Live Unit Conversion & Stock Deduction Readout */}
            {selectedProduct && numAmt > 0 && (
              <div
                data-testid="tx-unit-conversion-preview"
                className="py-2 border-t border-[#dceee8]/16 flex items-center justify-between gap-2 text-xs font-mono tabular-nums"
              >
                <div className="flex items-center gap-2 text-[#a9f2d5]">
                  <ArrowRightLeft size={13} className="shrink-0" />
                  <span>{stockImpact.summaryText}</span>
                </div>
                {stockImpact.isConverted && (
                  <span className="text-[11px] text-[#e6fff5]/75 shrink-0">
                    Base: {baseProductUnit}
                  </span>
                )}
              </div>
            )}

            {/* Live Profit Summary Bar */}
            {numTotal > 0 && (
              <div className="py-2 border-t border-[#dceee8]/16 flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
                <span className="text-[#e6fff5]/85">
                  Cost ({numAmt} {selectedUnit} @ ${costBasisPerSelectedUnit.toFixed(2)}/1{' '}
                  {selectedUnit}):{' '}
                  <strong className="text-[#e6fff5]">${totalCost.toFixed(2)}</strong>
                </span>
                <span
                  className={`font-bold flex items-center gap-1 ${
                    netProfit >= 0 ? 'text-[#a9f2d5]' : 'text-rose-300'
                  }`}
                >
                  <TrendingUp size={13} />
                  Net Profit:{' '}
                  {netProfit >= 0
                    ? `+$${netProfit.toFixed(2)}`
                    : `-$${Math.abs(netProfit).toFixed(2)}`}
                </span>
              </div>
            )}

            {/* Customer Notes Section within Transaction */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#d8f8ea] mb-1.5 flex items-center gap-1.5">
                <FileText size={13} className="text-amber-300" />
                <span>Sale &amp; Payment Notes</span>
              </label>
              <AutoFitNoteTextarea
                minRows={2}
                maxRows={5}
                value={customerNotes}
                onChange={setCustomerNotes}
                placeholder="Record payment method, partial balance due date, delivery notes, or buyer preferences..."
              />
            </div>

            {!initialTransaction && (
              <label className="flex items-center gap-2.5 py-2.5 border-t border-[#dceee8]/16 cursor-pointer">
                <input
                  type="checkbox"
                  checked={deductFromStock}
                  onChange={(e) => setDeductFromStock(e.target.checked)}
                  className="w-4 h-4 accent-[#a9f2d5] rounded"
                />
                <span className="text-xs font-medium text-[#e6fff5] font-mono tabular-nums">
                  Deduct{' '}
                  {stockImpact.isConverted
                    ? `${parseFloat(stockImpact.deductedInProductUnit.toFixed(4))} ${baseProductUnit} (${amount || 0} ${selectedUnit})`
                    : `${amount || 0} ${selectedUnit}`}{' '}
                  from stash
                </span>
              </label>
            )}

            </div>

            {/* Pinned Keyboard-Safe Architectural Geometric Action Bar for APK & EXE */}
            <div
              data-modal-footer-bar="true"
              className="shrink-0 qvault-geometric-action-bar flex items-center justify-end gap-3"
            >
              <button
                type="button"
                onClick={requestClose}
                className="qvault-obsidian-ghost-cancel-btn w-auto shrink-0 px-4 py-2 text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                data-testid="tx-submit-btn"
                className="qvault-emerald-liquid-cta-btn w-auto shrink-0 px-4 py-2 text-xs"
              >
                {initialTransaction
                  ? 'Review & Save Changes'
                  : paymentStatus === 'partially_paid'
                  ? `Review Partial Payment ($${liveBreakdown.amountPaidNow.toFixed(2)})`
                  : `Review & Mark as Paid ($${liveBreakdown.amountPaidNow.toFixed(2)})`}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
};
