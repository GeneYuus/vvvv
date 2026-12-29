export interface CartStrainEntry {
  id: string;
  name: string;
  lineage?: string;
  count?: number;
  unit?: string;
  cartFillGrams?: number;
  notes?: string;
  reservedFor?: string;
  allocation?: 'personal' | 'open';
}

export interface ArchivedBatchRecord {
  id: string;
  label: string;
  importedAt: string;
  sourceFileName?: string;
  productCount: number;
  notes?: string;
}

export interface Product {
  id: string;
  name: string;
  brand?: string;
  stock: number;
  batchInitialStock?: number;
  unit: string;
  category: string;
  productSubType?: string;
  cartType?: string;
  cartFillGrams?: number;
  cartStrains?: CartStrainEntry[];
  creationOptions?: string[];
  lowStockThreshold: number;
  lowStockWarningEnabled?: boolean;
  isArchived?: boolean;
  archivedAt?: string;
  archiveScope?: 'current_batch' | 'previous_batch';
  includeInCurrentBatchCostBasis?: boolean;
  archiveBatchId?: string;
  archiveBatchLabel?: string;
  archiveBatchImportedAt?: string;
  totalPurchaseCost?: number;
  purchasePrice?: number;
  sellingPrice?: number;
  strainOrigin?: string;
  notes: string;
  tags?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface DosageLog {
  id: string;
  productId: string;
  productName?: string;
  cartStrainId?: string;
  cartStrainName?: string;
  includeDose?: boolean;
  date: string;
  amount: number;
  unit: string;
  rating: number;
  notes: string;
  tags: string[];
  deductedFromStock: boolean;
  stockDeductedInProductUnit?: number;
}

export interface CategoryDefinition {
  id: string;
  name: string;
  icon: string;
  color: string;
}

export interface Customer {
  id: string;
  name: string;
  contact?: string;
  tier?: string;
  notes: string;
  commissionRatePct?: number;
  commissionPaidOut?: number;
  preferredCategories?: string[];
  preferredStrains?: string[];
  paymentPreference?: string;
  fulfillmentPreference?: string;
  reserveHolderTag?: string;
  createdAt: string;
  updatedAt: string;
}

export type PaymentStatus = 'paid' | 'partially_paid';

export interface CustomerTransaction {
  id: string;
  productId: string;
  cartStrainId?: string;
  cartStrainName?: string;
  customerId: string;
  customerName: string;
  date: string;
  paymentDateFormatted?: string;
  settledAt?: string;
  settledDateFormatted?: string;
  amount: number;
  unit: string;
  unitPrice: number;
  totalPrice: number;
  isCompReserve?: boolean;
  unitCostBasis?: number;
  paymentStatus?: PaymentStatus;
  amountPaid?: number;
  partialPaymentFeePct?: number;
  partialPaymentFeeAmount?: number;
  remainingBalance?: number;
  commissionRatePct?: number;
  commissionAmount?: number;
  personalCommissionSplitPct?: number;
  personalCommissionAmount?: number;
  customerNotes: string;
  deductedFromStock: boolean;
  stockDeductedInProductUnit?: number;
}

export type BuyerTierRatesMap = Record<string, number>;

export interface ApothecaryState {
  products: Product[];
  archivedProducts?: Product[];
  logs: DosageLog[];
  categories: CategoryDefinition[];
  customers: Customer[];
  buyerTierRates?: BuyerTierRatesMap;
  transactions: CustomerTransaction[];
  archivedBatches?: ArchivedBatchRecord[];
  savedBrands?: string[];
  savedCartTypes?: string[];
  savedStrains?: string[];
  savedCreationOptions?: string[];
  deletedTaxonomyTags?: {
    brands?: string[];
    cartTypes?: string[];
    strains?: string[];
  };
  auditChain?: Array<{
    id: string;
    index: number;
    timestamp: string;
    mutationType: string;
    summary: string;
    prevHashHex: string;
    mutationPayloadHashHex: string;
    chainDigestHex: string;
    rfc3161TokenBase64?: string;
  }>;
  auditChainValid?: boolean;
  version: number;
}




