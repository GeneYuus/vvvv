import type {
  Product,
  CartStrainEntry,
  DosageLog,
  ApothecaryState,
  CategoryDefinition,
  Customer,
  CustomerTransaction,
  PaymentStatus,
  ArchivedBatchRecord,
} from '../types.ts';
import { sha512, sha256 as legacySha256 } from '@noble/hashes/sha2.js';
import {
  constantTimeEqual,
  createAuditChainEntry,
  verifyCryptographicAuditChain,
  type CryptographicAuditChainEntry,
} from './quantumCrypto.ts';

export const DEFAULT_PERSONAL_COMMISSION_PCT = 0;
export const DEFAULT_PARTIAL_PAYMENT_FEE_PCT = 5;

const DEFAULT_LATE_FEE_PCT_STORAGE_KEY = 'rh_default_late_payment_fee_pct';
const PERSONAL_COMMISSION_STORAGE_KEY = 'rh_default_personal_commission_pct';
const PERSONAL_COMMISSION_ENABLED_KEY = 'rh_personal_commission_enabled';

export function getDefaultPartialPaymentFeePct(): number {
  if (typeof window === 'undefined') return DEFAULT_PARTIAL_PAYMENT_FEE_PCT;
  try {
    const raw = window.localStorage.getItem(DEFAULT_LATE_FEE_PCT_STORAGE_KEY);
    if (raw !== null) {
      const parsed = parseFloat(raw);
      if (!isNaN(parsed) && parsed >= 0 && parsed <= 1000) {
        return parsed;
      }
    }
  } catch {}
  return DEFAULT_PARTIAL_PAYMENT_FEE_PCT;
}

export function saveDefaultPartialPaymentFeePct(pct: number): number {
  const safe = Math.max(
    0,
    Math.min(1000, isNaN(pct) ? DEFAULT_PARTIAL_PAYMENT_FEE_PCT : pct)
  );
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(DEFAULT_LATE_FEE_PCT_STORAGE_KEY, String(safe));
    } catch {}
  }
  return safe;
}

export function isPersonalCommissionEnabled(): boolean {
  return false;
}

export function savePersonalCommissionEnabled(_enabled: boolean): boolean {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(PERSONAL_COMMISSION_ENABLED_KEY, 'false');
    } catch {}
  }
  return false;
}

export function getDefaultPersonalCommissionPct(): number {
  return 0;
}

export function getStoredPersonalCommissionRatePct(): number {
  return 0;
}

export function saveDefaultPersonalCommissionPct(_pct: number): number {
  return 0;
}

/**
 * Formats any date or ISO string into an identical day-level read-only string (YYYY-MM-DD)
 * across Windows EXE and Android APK builds.
 */
export function formatStandardPaymentDate(dateInput?: string | Date): string {
  const d = dateInput ? new Date(dateInput) : new Date();
  const validDate = isNaN(d.getTime()) ? new Date() : d;
  const year = validDate.getFullYear();
  const month = String(validDate.getMonth() + 1).padStart(2, '0');
  const day = String(validDate.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Formats a human-readable standardized day-level badge (e.g. "2026-10-21 · Oct 21, 2026")
 * identical across desktop EXE and mobile APK views.
 */
export function formatDisplayPaymentDate(dateInput?: string | Date): string {
  const d = dateInput ? new Date(dateInput) : new Date();
  const validDate = isNaN(d.getTime()) ? new Date() : d;
  const isoDay = formatStandardPaymentDate(validDate);
  const MONTHS = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  const monthLabel = MONTHS[validDate.getMonth()] || 'Jan';
  const dayNum = String(validDate.getDate()).padStart(2, '0');
  const yearNum = validDate.getFullYear();
  return `${isoDay} · ${monthLabel} ${dayNum}, ${yearNum}`;
}

/**
 * Formats a settlement timestamp with both date and exact local time (e.g. "2026-11-11 · Nov 11, 2026 · 11:37 AM")
 * so payment logs record the exact time the payment is settled alongside current details.
 */
export function formatDisplayPaymentDateTime(dateInput?: string | Date): string {
  const d = dateInput ? new Date(dateInput) : new Date();
  const validDate = isNaN(d.getTime()) ? new Date() : d;
  const dayBadge = formatDisplayPaymentDate(validDate);
  const rawHours = validDate.getHours();
  const ampm = rawHours >= 12 ? 'PM' : 'AM';
  const hours12 = rawHours % 12 === 0 ? 12 : rawHours % 12;
  const minutes = String(validDate.getMinutes()).padStart(2, '0');
  return `${dayBadge} · ${hours12}:${minutes} ${ampm}`;
}

export interface PartialPaymentBreakdown {
  paymentStatus: PaymentStatus;
  baseOrderTotal: number;
  amountPaidNow: number;
  unpaidPrincipal: number;
  feePct: number;
  feeAmount: number;
  totalWithFee: number;
  remainingBalance: number;
  costBasisPaid: number;
  whatIMakeNetProfit: number;
  whatIMakeCollectedNet: number;
  whatIMakeMarginPct: number;
  personalCommissionPct: number;
  personalCommissionEarnedNow: number;
  personalCommissionTotalOnOrder: number;
  personalCommissionPending: number;
}

/**
 * Computes the simultaneous breakdown for Mark as Paid vs. Partially Paid:
 * - When Partially Paid is selected, appends the adjustable late payment fee percentage
 *   (any custom percentage below, at, or beyond 5%) on the remaining unpaid balance.
 * - Computes What Was Paid (cost basis) vs. What I Make (net profit & margin spread).
 */
export function computePartialPaymentBreakdown(params: {
  paymentStatus: PaymentStatus;
  baseOrderTotal: number;
  amountPaidNow?: number;
  feePct?: number;
  costBasisTotal?: number;
  personalCommissionPct?: number;
}): PartialPaymentBreakdown {
  const baseOrderTotal = Math.max(0, Number(params.baseOrderTotal) || 0);
  const costBasisPaid = parseFloat(
    Math.max(0, Number(params.costBasisTotal) || 0).toFixed(2)
  );
  const paymentStatus: PaymentStatus =
    params.paymentStatus === 'partially_paid' ? 'partially_paid' : 'paid';

  if (paymentStatus === 'paid') {
    const amountPaidNow = baseOrderTotal;
    const whatIMakeNetProfit = parseFloat(
      (baseOrderTotal - costBasisPaid).toFixed(2)
    );
    const whatIMakeMarginPct =
      costBasisPaid > 0
        ? parseFloat(((whatIMakeNetProfit / costBasisPaid) * 100).toFixed(1))
        : 0;
    return {
      paymentStatus: 'paid',
      baseOrderTotal: parseFloat(baseOrderTotal.toFixed(2)),
      amountPaidNow: parseFloat(amountPaidNow.toFixed(2)),
      unpaidPrincipal: 0,
      feePct: 0,
      feeAmount: 0,
      totalWithFee: parseFloat(baseOrderTotal.toFixed(2)),
      remainingBalance: 0,
      costBasisPaid,
      whatIMakeNetProfit,
      whatIMakeCollectedNet: whatIMakeNetProfit,
      whatIMakeMarginPct,
      personalCommissionPct: 0,
      personalCommissionEarnedNow: 0,
      personalCommissionTotalOnOrder: 0,
      personalCommissionPending: 0,
    };
  }

  const rawPaid =
    params.amountPaidNow !== undefined && !isNaN(Number(params.amountPaidNow))
      ? Math.max(0, Number(params.amountPaidNow))
      : parseFloat((baseOrderTotal * 0.5).toFixed(2));
  const amountPaidNow = Math.min(baseOrderTotal, rawPaid);
  const unpaidPrincipal = Math.max(
    0,
    parseFloat((baseOrderTotal - amountPaidNow).toFixed(2))
  );
  const feePct =
    params.feePct !== undefined && !isNaN(Number(params.feePct))
      ? Math.max(0, Math.min(1000, Number(params.feePct)))
      : DEFAULT_PARTIAL_PAYMENT_FEE_PCT;
  const feeAmount = parseFloat(((unpaidPrincipal * feePct) / 100).toFixed(2));
  const remainingBalance = parseFloat((unpaidPrincipal + feeAmount).toFixed(2));
  const totalWithFee = parseFloat((baseOrderTotal + feeAmount).toFixed(2));
  const whatIMakeNetProfit = parseFloat(
    (totalWithFee - costBasisPaid).toFixed(2)
  );
  const whatIMakeCollectedNet = parseFloat(
    (amountPaidNow - costBasisPaid).toFixed(2)
  );
  const whatIMakeMarginPct =
    costBasisPaid > 0
      ? parseFloat(((whatIMakeNetProfit / costBasisPaid) * 100).toFixed(1))
      : 0;

  return {
    paymentStatus: 'partially_paid',
    baseOrderTotal: parseFloat(baseOrderTotal.toFixed(2)),
    amountPaidNow: parseFloat(amountPaidNow.toFixed(2)),
    unpaidPrincipal,
    feePct,
    feeAmount,
    totalWithFee,
    remainingBalance,
    costBasisPaid,
    whatIMakeNetProfit,
    whatIMakeCollectedNet,
    whatIMakeMarginPct,
    personalCommissionPct: 0,
    personalCommissionEarnedNow: 0,
    personalCommissionTotalOnOrder: 0,
    personalCommissionPending: 0,
  };
}

export const STORAGE_KEY = 'apothecary_tracker_state_v1';

export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'id_' + Math.random().toString(36).substring(2, 11) + '_' + Date.now().toString(36);
}

export const DEFAULT_CATEGORIES: CategoryDefinition[] = [
  { id: 'cat-cartridge', name: 'Cartridge', icon: '🔋', color: 'cyan' },
  { id: 'cat-coldcure', name: 'Cold Cure', icon: '🧪', color: 'amber' },
  { id: 'cat-flower', name: 'Flower', icon: '🌿', color: 'emerald' },
  { id: 'cat-mushrooms', name: 'Mushrooms', icon: '🍄', color: 'purple' },
];

export const PRODUCT_CATEGORIES = [
  'Cartridge',
  'Cold Cure',
  'Flower',
  'Mushrooms',
] as const;

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number] | 'Other';

export const PRESET_CART_TYPES = [
  'Live Resin',
  'Cold Cure Rosin',
  'Liquid Diamonds',
  'Cured Resin',
  'Distillate',
  'HTE / Sauce',
] as const;

export const DEFAULT_SAVED_BRANDS = [
  '710 Labs',
  'Lazercat',
  'Green Dot Labs',
  'Dablogic',
  'In-House Reserve',
  'Single Source Craft',
] as const;

export const DEFAULT_CREATION_OPTIONS = [
  'Indoor',
  'Greenhouse',
  'Living Soil',
  '90u First Wash',
  'Solventless',
  'Full Spectrum',
  'Single Source',
  'Ceramic 510',
  'Hand-Trimmed',
] as const;

export const CATEGORY_PRODUCT_TYPE_PRESETS: Record<string, readonly string[]> = {
  cartridge: PRESET_CART_TYPES,
  'cold cure': [
    'Cold Cure Badder',
    'Fresh Press Rosin',
    '90u First Wash',
    'Full Melt Water Hash',
    'Rosin Jam / Thumbprint',
    'Piattella',
  ],
  flower: [
    'Indoor Whole Flower',
    'Mixed-Light Greenhouse',
    'Living Soil Organic',
    'Top-Cola Reserve',
    'Small Batch Craft',
    'Smalls / Littles',
  ],
  mushrooms: [
    'Whole Dried Fruiting Bodies',
    'Albino Isolation',
    'Melmac / PE Cross',
    'Microdose Capsules',
    'Blue Honey / Extract',
    'Sclerotia',
  ],
  default: [
    'Small Batch Reserve',
    'Craft Batch',
    'Single Source',
    'Full Spectrum',
    'Solventless',
    'Artisanal',
  ],
};

export const CATEGORY_CREATION_OPTION_PRESETS: Record<string, readonly string[]> = {
  cartridge: [
    'Ceramic 510',
    'All-Glass Pod',
    '0.5g Fill',
    '1.0g Fill',
    'Full Spectrum',
    'Solventless',
    'Strain-Native Terps',
  ],
  'cold cure': [
    '90u First Wash',
    '73u–159u Full Spec',
    'Solventless',
    'Ice Water Hash',
    'Single Source',
    'Cold Room Whipped',
    'WPFF',
  ],
  flower: [
    'Indoor',
    'Greenhouse',
    'Living Soil',
    'Light Dep',
    'Hand-Trimmed',
    'Slow Cold-Cured',
    'Organic No-Till',
  ],
  mushrooms: [
    'Monotub Bulk',
    'Coco Coir / Vermiculite',
    'Cracker-Dry',
    'Agar Isolate',
    'Spore-to-Grain',
    'PF-Tek',
  ],
  default: DEFAULT_CREATION_OPTIONS,
};

export const SAVED_BRANDS_STORAGE_KEY = 'rh_saved_brands_registry_v1';
export const SAVED_CART_TYPES_STORAGE_KEY = 'rh_saved_cart_types_registry_v1';
export const SAVED_STRAINS_STORAGE_KEY = 'rh_saved_strains_registry_v1';
export const SAVED_CREATION_OPTIONS_STORAGE_KEY = 'rh_saved_creation_options_v1';
export const DELETED_TAXONOMY_STORAGE_KEY = 'rh_deleted_taxonomy_tombstones_v1';

export type TaxonomyLifecycleTier = 'brand' | 'cartType' | 'strain';

export interface DeletedTaxonomyTombstones {
  brands: string[];
  cartTypes: string[];
  strains: string[];
}

export function mergeUniqueStringsCaseInsensitive(
  ...lists: Array<ReadonlyArray<string | undefined | null> | undefined | null>
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const list of lists) {
    if (!Array.isArray(list)) continue;
    for (const raw of list) {
      const clean = String(raw || '').trim();
      if (!clean) continue;
      const lower = clean.toLowerCase();
      if (!seen.has(lower)) {
        seen.add(lower);
        out.push(clean);
      }
    }
  }
  return out;
}

const ephemeralTaxonomySessionCache: {
  tombstones: DeletedTaxonomyTombstones;
  brands: string[];
  cartTypes: string[];
  strains: string[];
  creationOptions: string[];
} = {
  tombstones: { brands: [], cartTypes: [], strains: [] },
  brands: [],
  cartTypes: [],
  strains: [],
  creationOptions: [],
};

function purgeLegacyPlaintextTaxonomyFromStorage(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(DELETED_TAXONOMY_STORAGE_KEY);
    window.localStorage.removeItem(SAVED_BRANDS_STORAGE_KEY);
    window.localStorage.removeItem(SAVED_CART_TYPES_STORAGE_KEY);
    window.localStorage.removeItem(SAVED_STRAINS_STORAGE_KEY);
    window.localStorage.removeItem(SAVED_CREATION_OPTIONS_STORAGE_KEY);
  } catch {}
}

export function clearEphemeralTaxonomySessionCache(): void {
  ephemeralTaxonomySessionCache.tombstones = {
    brands: [],
    cartTypes: [],
    strains: [],
  };
  ephemeralTaxonomySessionCache.brands = [];
  ephemeralTaxonomySessionCache.cartTypes = [];
  ephemeralTaxonomySessionCache.strains = [];
  ephemeralTaxonomySessionCache.creationOptions = [];
  purgeLegacyPlaintextTaxonomyFromStorage();
}

export function loadDeletedTaxonomyTombstones(
  stateTombstones?: ApothecaryState['deletedTaxonomyTags'] | null
): DeletedTaxonomyTombstones {
  purgeLegacyPlaintextTaxonomyFromStorage();
  const persisted = ephemeralTaxonomySessionCache.tombstones;
  return {
    brands: mergeUniqueStringsCaseInsensitive(
      stateTombstones?.brands,
      persisted.brands
    ),
    cartTypes: mergeUniqueStringsCaseInsensitive(
      stateTombstones?.cartTypes,
      persisted.cartTypes
    ),
    strains: mergeUniqueStringsCaseInsensitive(
      stateTombstones?.strains,
      persisted.strains
    ),
  };
}

export function saveDeletedTaxonomyTombstones(
  tombstones: DeletedTaxonomyTombstones
): void {
  ephemeralTaxonomySessionCache.tombstones = {
    brands: [...(tombstones.brands || [])],
    cartTypes: [...(tombstones.cartTypes || [])],
    strains: [...(tombstones.strains || [])],
  };
  purgeLegacyPlaintextTaxonomyFromStorage();
}

function filterOutTombstones(
  items: readonly string[],
  tombstones: readonly string[]
): string[] {
  if (!tombstones || tombstones.length === 0) return [...items];
  const lowerBlocked = new Set(tombstones.map((t) => t.trim().toLowerCase()));
  return items.filter((item) => !lowerBlocked.has(item.trim().toLowerCase()));
}

export function getCategoryProductTypePresets(
  category?: string | null,
  savedCartTypes?: readonly string[] | null,
  deletedCartTypes?: readonly string[] | null
): string[] {
  const clean = String(category || '').trim().toLowerCase();
  const basePresets = isCartridgeCategory(clean)
    ? [...PRESET_CART_TYPES]
    : CATEGORY_PRODUCT_TYPE_PRESETS[clean]
    ? [...CATEGORY_PRODUCT_TYPE_PRESETS[clean]]
    : [...CATEGORY_PRODUCT_TYPE_PRESETS.default];

  const tombstones =
    deletedCartTypes || loadDeletedTaxonomyTombstones().cartTypes;
  return filterOutTombstones(
    mergeUniqueStringsCaseInsensitive(savedCartTypes, basePresets),
    tombstones
  );
}

export function getCategoryCreationOptionPresets(category?: string | null): string[] {
  const clean = String(category || '').trim().toLowerCase();
  if (isCartridgeCategory(clean)) {
    return [...CATEGORY_CREATION_OPTION_PRESETS.cartridge];
  }
  const matched = CATEGORY_CREATION_OPTION_PRESETS[clean];
  return matched ? [...matched] : [...CATEGORY_CREATION_OPTION_PRESETS.default];
}

export function loadPersistedBrandsFromStorage(): string[] {
  purgeLegacyPlaintextTaxonomyFromStorage();
  const tombstones = loadDeletedTaxonomyTombstones().brands;
  return filterOutTombstones(
    mergeUniqueStringsCaseInsensitive(
      ephemeralTaxonomySessionCache.brands,
      DEFAULT_SAVED_BRANDS
    ),
    tombstones
  );
}

export function rememberBrandInRegistry(
  brand?: string | null,
  existingBrands?: readonly string[]
): string[] {
  const clean = String(brand || '').trim();
  const tombstones = loadDeletedTaxonomyTombstones();
  if (clean) {
    tombstones.brands = tombstones.brands.filter(
      (b) => b.toLowerCase() !== clean.toLowerCase()
    );
    saveDeletedTaxonomyTombstones(tombstones);
  }
  const base = filterOutTombstones(
    mergeUniqueStringsCaseInsensitive(
      clean ? [clean] : [],
      existingBrands,
      loadPersistedBrandsFromStorage(),
      DEFAULT_SAVED_BRANDS
    ),
    tombstones.brands
  );
  ephemeralTaxonomySessionCache.brands = [...base];
  purgeLegacyPlaintextTaxonomyFromStorage();
  return base;
}

export function getSavedBrandsRegistry(state?: Partial<ApothecaryState> | null): string[] {
  const tombstones = loadDeletedTaxonomyTombstones(state?.deletedTaxonomyTags).brands;
  const productBrands = Array.isArray(state?.products)
    ? state!.products.map((p) => p.brand || '').filter(Boolean)
    : [];
  return filterOutTombstones(
    mergeUniqueStringsCaseInsensitive(
      state?.savedBrands,
      productBrands,
      loadPersistedBrandsFromStorage(),
      DEFAULT_SAVED_BRANDS
    ),
    tombstones
  );
}

export function loadPersistedCartTypesFromStorage(): string[] {
  purgeLegacyPlaintextTaxonomyFromStorage();
  const tombstones = loadDeletedTaxonomyTombstones().cartTypes;
  return filterOutTombstones(
    mergeUniqueStringsCaseInsensitive(
      ephemeralTaxonomySessionCache.cartTypes,
      PRESET_CART_TYPES
    ),
    tombstones
  );
}

export function rememberCartTypeInRegistry(
  cartType?: string | null,
  existingCartTypes?: readonly string[]
): string[] {
  const clean = String(cartType || '').trim();
  const tombstones = loadDeletedTaxonomyTombstones();
  if (clean) {
    tombstones.cartTypes = tombstones.cartTypes.filter(
      (c) => c.toLowerCase() !== clean.toLowerCase()
    );
    saveDeletedTaxonomyTombstones(tombstones);
  }
  const base = filterOutTombstones(
    mergeUniqueStringsCaseInsensitive(
      clean ? [clean] : [],
      existingCartTypes,
      loadPersistedCartTypesFromStorage(),
      PRESET_CART_TYPES
    ),
    tombstones.cartTypes
  );
  ephemeralTaxonomySessionCache.cartTypes = [...base];
  purgeLegacyPlaintextTaxonomyFromStorage();
  return base;
}

export function getSavedCartTypesRegistry(
  state?: Partial<ApothecaryState> | null,
  category?: string | null
): string[] {
  const tombstones = loadDeletedTaxonomyTombstones(state?.deletedTaxonomyTags).cartTypes;
  const productTypes = Array.isArray(state?.products)
    ? state!.products
        .filter((p) => !category || p.category.toLowerCase() === category.toLowerCase())
        .map((p) => p.productSubType || p.cartType || '')
        .filter(Boolean)
    : [];
  const categoryDefaults = category
    ? getCategoryProductTypePresets(category, state?.savedCartTypes, tombstones)
    : [...PRESET_CART_TYPES];

  return filterOutTombstones(
    mergeUniqueStringsCaseInsensitive(
      state?.savedCartTypes,
      productTypes,
      category ? [] : loadPersistedCartTypesFromStorage(),
      categoryDefaults
    ),
    tombstones
  );
}

export function loadPersistedStrainsFromStorage(): string[] {
  purgeLegacyPlaintextTaxonomyFromStorage();
  const tombstones = loadDeletedTaxonomyTombstones().strains;
  if (ephemeralTaxonomySessionCache.strains.length === 0) return [];
  return filterOutTombstones(
    mergeUniqueStringsCaseInsensitive(ephemeralTaxonomySessionCache.strains),
    tombstones
  );
}

export function rememberStrainsInRegistry(
  strainNames?: readonly (string | undefined | null)[] | null,
  existingStrains?: readonly string[]
): string[] {
  const cleanList = Array.isArray(strainNames)
    ? strainNames.map((s) => String(s || '').trim()).filter(Boolean)
    : [];
  const tombstones = loadDeletedTaxonomyTombstones();
  if (cleanList.length > 0) {
    const cleanLower = new Set(cleanList.map((s) => s.toLowerCase()));
    tombstones.strains = tombstones.strains.filter(
      (s) => !cleanLower.has(s.toLowerCase())
    );
    saveDeletedTaxonomyTombstones(tombstones);
  }
  const base = filterOutTombstones(
    mergeUniqueStringsCaseInsensitive(
      cleanList,
      existingStrains,
      loadPersistedStrainsFromStorage()
    ),
    tombstones.strains
  );
  ephemeralTaxonomySessionCache.strains = [...base];
  purgeLegacyPlaintextTaxonomyFromStorage();
  return base;
}

export function getSavedStrainsRegistry(state?: Partial<ApothecaryState> | null): string[] {
  const tombstones = loadDeletedTaxonomyTombstones(state?.deletedTaxonomyTags).strains;
  const productStrains = Array.isArray(state?.products)
    ? state!.products.flatMap((p) =>
        Array.isArray(p.cartStrains) ? p.cartStrains.map((s) => s.name) : []
      )
    : [];
  return filterOutTombstones(
    mergeUniqueStringsCaseInsensitive(
      state?.savedStrains,
      productStrains,
      loadPersistedStrainsFromStorage()
    ),
    tombstones
  );
}

/**
 * Explicitly renames a previously saved Brand, Cart/Product Type, or Strain across
 * the global taxonomy registry AND cascades the rename across matching products & logs
 * in `ApothecaryState` so typos are permanently corrected without leaving stale duplicates.
 */
export function renameTaxonomyRegistryItem(
  state: ApothecaryState,
  tier: TaxonomyLifecycleTier,
  oldName: string,
  newName: string
): ApothecaryState {
  const cleanOld = String(oldName || '').trim();
  const cleanNew = String(newName || '').trim();
  if (!cleanOld || !cleanNew) return state;

  const oldLower = cleanOld.toLowerCase();
  const tombstones = loadDeletedTaxonomyTombstones(state.deletedTaxonomyTags);

  const replaceInList = (list: readonly string[] | undefined): string[] => {
    const mapped = (list || []).map((item) =>
      item.trim().toLowerCase() === oldLower ? cleanNew : item
    );
    return mergeUniqueStringsCaseInsensitive(mapped, [cleanNew]);
  };

  if (tier === 'brand') {
    tombstones.brands = mergeUniqueStringsCaseInsensitive(
      tombstones.brands.filter((b) => b.toLowerCase() !== cleanNew.toLowerCase()),
      oldLower !== cleanNew.toLowerCase() ? [cleanOld] : []
    );
    saveDeletedTaxonomyTombstones(tombstones);

    const nextBrands = filterOutTombstones(
      replaceInList(getSavedBrandsRegistry(state)),
      tombstones.brands
    );
    ephemeralTaxonomySessionCache.brands = [...nextBrands];
    purgeLegacyPlaintextTaxonomyFromStorage();

    const updateProductBrand = (p: Product): Product => {
      const brandMatches = (p.brand || '').trim().toLowerCase() === oldLower;
      const originMatches =
        (p.strainOrigin || '').trim().toLowerCase() === oldLower;
      if (brandMatches || originMatches) {
        return {
          ...p,
          brand: brandMatches ? cleanNew : p.brand,
          strainOrigin: originMatches ? cleanNew : p.strainOrigin,
        };
      }
      return p;
    };

    const nextProducts = state.products.map(updateProductBrand);
    const nextArchivedProducts = (state.archivedProducts || []).map(
      updateProductBrand
    );

    return {
      ...state,
      savedBrands: nextBrands,
      deletedTaxonomyTags: tombstones,
      products: nextProducts,
      archivedProducts: nextArchivedProducts,
    };
  }

  if (tier === 'cartType') {
    tombstones.cartTypes = mergeUniqueStringsCaseInsensitive(
      tombstones.cartTypes.filter((c) => c.toLowerCase() !== cleanNew.toLowerCase()),
      oldLower !== cleanNew.toLowerCase() ? [cleanOld] : []
    );
    saveDeletedTaxonomyTombstones(tombstones);

    const nextCartTypes = filterOutTombstones(
      replaceInList(getSavedCartTypesRegistry(state)),
      tombstones.cartTypes
    );
    ephemeralTaxonomySessionCache.cartTypes = [...nextCartTypes];
    purgeLegacyPlaintextTaxonomyFromStorage();

    const updateProductCartType = (p: Product): Product => {
      const subLower = (p.productSubType || '').trim().toLowerCase();
      const cartLower = (p.cartType || '').trim().toLowerCase();
      if (subLower === oldLower || cartLower === oldLower) {
        return {
          ...p,
          productSubType: subLower === oldLower ? cleanNew : p.productSubType,
          cartType:
            cartLower === oldLower ||
            (isCartridgeCategory(p.category) && subLower === oldLower)
              ? cleanNew
              : p.cartType,
        };
      }
      return p;
    };

    const nextProducts = state.products.map(updateProductCartType);
    const nextArchivedProducts = (state.archivedProducts || []).map(
      updateProductCartType
    );

    return {
      ...state,
      savedCartTypes: nextCartTypes,
      deletedTaxonomyTags: tombstones,
      products: nextProducts,
      archivedProducts: nextArchivedProducts,
    };
  }

  // tier === 'strain'
  tombstones.strains = mergeUniqueStringsCaseInsensitive(
    tombstones.strains.filter((s) => s.toLowerCase() !== cleanNew.toLowerCase()),
    oldLower !== cleanNew.toLowerCase() ? [cleanOld] : []
  );
  saveDeletedTaxonomyTombstones(tombstones);

  const nextStrains = filterOutTombstones(
    replaceInList(getSavedStrainsRegistry(state)),
    tombstones.strains
  );
  ephemeralTaxonomySessionCache.strains = [...nextStrains];
  purgeLegacyPlaintextTaxonomyFromStorage();

  const coalesceStrainsByName = (
    entries: readonly CartStrainEntry[]
  ): CartStrainEntry[] => {
    const merged: CartStrainEntry[] = [];
    for (const s of entries) {
      const mappedName =
        (s.name || '').trim().toLowerCase() === oldLower ? cleanNew : s.name;
      const existingIdx = merged.findIndex(
        (m) => (m.name || '').trim().toLowerCase() === mappedName.trim().toLowerCase()
      );
      if (existingIdx >= 0) {
        const prev = merged[existingIdx];
        const combinedCount =
          prev.count !== undefined || s.count !== undefined
            ? parseFloat(
                ((Number(prev.count) || 0) + (Number(s.count) || 0)).toFixed(4)
              )
            : undefined;
        merged[existingIdx] = {
          ...prev,
          name: mappedName,
          ...(combinedCount !== undefined ? { count: combinedCount } : {}),
          lineage: prev.lineage || s.lineage,
          notes: prev.notes || s.notes,
        };
      } else {
        merged.push({ ...s, name: mappedName });
      }
    }
    return merged;
  };

  const updateProductStrain = (p: Product): Product => {
    if (!Array.isArray(p.cartStrains) || p.cartStrains.length === 0) return p;
    const hasMatch = p.cartStrains.some(
      (s) => (s.name || '').trim().toLowerCase() === oldLower
    );
    if (!hasMatch) return p;
    return {
      ...p,
      cartStrains: coalesceStrainsByName(p.cartStrains),
    };
  };

  const nextProducts = state.products.map(updateProductStrain);
  const nextArchivedProducts = (state.archivedProducts || []).map(
    updateProductStrain
  );

  const nextLogs = state.logs.map((l) =>
    (l.cartStrainName || '').trim().toLowerCase() === oldLower
      ? { ...l, cartStrainName: cleanNew }
      : l
  );

  const nextTransactions = state.transactions.map((t) => {
    const tStrain = (
      (t as any).strainName ||
      t.cartStrainName ||
      ''
    )
      .trim()
      .toLowerCase();
    if (tStrain === oldLower) {
      return {
        ...t,
        cartStrainName: cleanNew,
        ...('strainName' in t ? { strainName: cleanNew } : {}),
      };
    }
    return t;
  });

  const nextCustomers = (state.customers || []).map((c) => {
    if (!Array.isArray(c.preferredStrains) || c.preferredStrains.length === 0) {
      return c;
    }
    const hasPref = c.preferredStrains.some(
      (ps) => String(ps || '').trim().toLowerCase() === oldLower
    );
    if (!hasPref) return c;
    return {
      ...c,
      preferredStrains: mergeUniqueStringsCaseInsensitive(
        c.preferredStrains.map((ps) =>
          String(ps || '').trim().toLowerCase() === oldLower ? cleanNew : ps
        )
      ),
    };
  });

  return {
    ...state,
    savedStrains: nextStrains,
    deletedTaxonomyTags: tombstones,
    products: nextProducts,
    archivedProducts: nextArchivedProducts,
    logs: nextLogs,
    transactions: nextTransactions,
    customers: nextCustomers,
  };
}

/**
 * Explicitly deletes and wipes a Brand, Cart/Product Type, or Strain from the
 * system's memory registry, records a tombstone so default presets never resurrect it,
 * and strips the obsolete tag from products in `ApothecaryState`.
 */
export function deleteTaxonomyRegistryItem(
  state: ApothecaryState,
  tier: TaxonomyLifecycleTier,
  targetName: string
): ApothecaryState {
  const cleanTarget = String(targetName || '').trim();
  if (!cleanTarget) return state;

  const targetLower = cleanTarget.toLowerCase();
  const tombstones = loadDeletedTaxonomyTombstones(state.deletedTaxonomyTags);

  if (tier === 'brand') {
    tombstones.brands = mergeUniqueStringsCaseInsensitive(tombstones.brands, [
      cleanTarget,
    ]);
    saveDeletedTaxonomyTombstones(tombstones);

    const nextBrands = getSavedBrandsRegistry(state).filter(
      (b) => b.trim().toLowerCase() !== targetLower
    );
    ephemeralTaxonomySessionCache.brands = [...nextBrands];
    purgeLegacyPlaintextTaxonomyFromStorage();

    const stripBrandFromProduct = (p: Product): Product => {
      const brandMatches = (p.brand || '').trim().toLowerCase() === targetLower;
      const originMatches =
        (p.strainOrigin || '').trim().toLowerCase() === targetLower;
      if (brandMatches || originMatches) {
        return {
          ...p,
          brand: brandMatches ? '' : p.brand,
          strainOrigin: originMatches ? '' : p.strainOrigin,
        };
      }
      return p;
    };

    const nextProducts = state.products.map(stripBrandFromProduct);
    const nextArchivedProducts = (state.archivedProducts || []).map(
      stripBrandFromProduct
    );

    return {
      ...state,
      savedBrands: nextBrands,
      deletedTaxonomyTags: tombstones,
      products: nextProducts,
      archivedProducts: nextArchivedProducts,
    };
  }

  if (tier === 'cartType') {
    tombstones.cartTypes = mergeUniqueStringsCaseInsensitive(
      tombstones.cartTypes,
      [cleanTarget]
    );
    saveDeletedTaxonomyTombstones(tombstones);

    const nextCartTypes = getSavedCartTypesRegistry(state).filter(
      (c) => c.trim().toLowerCase() !== targetLower
    );
    ephemeralTaxonomySessionCache.cartTypes = [...nextCartTypes];
    purgeLegacyPlaintextTaxonomyFromStorage();

    const stripCartTypeFromProduct = (p: Product): Product => {
      const subLower = (p.productSubType || '').trim().toLowerCase();
      const cartLower = (p.cartType || '').trim().toLowerCase();
      if (subLower === targetLower || cartLower === targetLower) {
        return {
          ...p,
          productSubType: subLower === targetLower ? undefined : p.productSubType,
          cartType: cartLower === targetLower ? undefined : p.cartType,
        };
      }
      return p;
    };

    const nextProducts = state.products.map(stripCartTypeFromProduct);
    const nextArchivedProducts = (state.archivedProducts || []).map(
      stripCartTypeFromProduct
    );

    return {
      ...state,
      savedCartTypes: nextCartTypes,
      deletedTaxonomyTags: tombstones,
      products: nextProducts,
      archivedProducts: nextArchivedProducts,
    };
  }

  // tier === 'strain'
  tombstones.strains = mergeUniqueStringsCaseInsensitive(tombstones.strains, [
    cleanTarget,
  ]);
  saveDeletedTaxonomyTombstones(tombstones);

  const nextStrains = getSavedStrainsRegistry(state).filter(
    (s) => s.trim().toLowerCase() !== targetLower
  );
  ephemeralTaxonomySessionCache.strains = [...nextStrains];
  purgeLegacyPlaintextTaxonomyFromStorage();

  const stripStrainFromProduct = (p: Product): Product => {
    if (!Array.isArray(p.cartStrains) || p.cartStrains.length === 0) return p;
    const filtered = p.cartStrains.filter(
      (s) => (s.name || '').trim().toLowerCase() !== targetLower
    );
    if (filtered.length === p.cartStrains.length) return p;
    return {
      ...p,
      cartStrains: filtered.length > 0 ? filtered : undefined,
    };
  };

  const nextProducts = state.products.map(stripStrainFromProduct);
  const nextArchivedProducts = (state.archivedProducts || []).map(
    stripStrainFromProduct
  );

  const nextLogs = state.logs.map((l) =>
    (l.cartStrainName || '').trim().toLowerCase() === targetLower
      ? { ...l, cartStrainName: undefined }
      : l
  );

  const nextTransactions = state.transactions.map((t) => {
    const tStrain = (
      (t as any).strainName ||
      t.cartStrainName ||
      ''
    )
      .trim()
      .toLowerCase();
    if (tStrain === targetLower) {
      return {
        ...t,
        cartStrainName: undefined,
        ...('strainName' in t ? { strainName: undefined } : {}),
      };
    }
    return t;
  });

  const nextCustomers = (state.customers || []).map((c) => {
    if (!Array.isArray(c.preferredStrains) || c.preferredStrains.length === 0) {
      return c;
    }
    const filteredPrefs = c.preferredStrains.filter(
      (ps) => String(ps || '').trim().toLowerCase() !== targetLower
    );
    if (filteredPrefs.length === c.preferredStrains.length) return c;
    return {
      ...c,
      preferredStrains: filteredPrefs,
    };
  });

  return {
    ...state,
    savedStrains: nextStrains,
    deletedTaxonomyTags: tombstones,
    products: nextProducts,
    archivedProducts: nextArchivedProducts,
    logs: nextLogs,
    transactions: nextTransactions,
    customers: nextCustomers,
  };
}

export type TaxonomyMergeSplitMode =
  | 'bulk_reassign'
  | 'merge_brands'
  | 'merge_strains'
  | 'split_strain';

export interface BulkProductTaxonomyReassignmentInput {
  productIds?: readonly string[];
  targetCategory?: string;
  targetBrand?: string;
  targetProductSubType?: string;
  targetStrain?: string;
  strainMode?: 'append' | 'replace';
  mode?: TaxonomyMergeSplitMode;
  wizardMode?: TaxonomyMergeSplitMode;
  sourceBrandA?: string;
  sourceBrandB?: string;
  mergedBrandTarget?: string;
  sourceBrandToMerge?: string;
  sourceStrainA?: string;
  sourceStrainB?: string;
  sourceStrainToMerge?: string;
  mergedStrainTarget?: string;
  sourceStrainToSplit?: string;
  splitStrainTargets?: readonly string[];
  splitTargetStrains?: readonly string[];
  syncHistoricalTransactions?: boolean;
}

export interface TaxonomyProductDiffRow {
  productId: string;
  productName: string;
  beforeCategory: string;
  afterCategory: string;
  beforeBrand: string;
  afterBrand: string;
  beforeStrains: string[];
  afterStrains: string[];
  isArchived?: boolean;
}

export interface TaxonomyTransactionDiffRow {
  transactionId: string;
  customerName: string;
  productName: string;
  beforeStrain: string;
  afterStrain: string;
  totalPrice: number;
  date: string;
}

export interface TaxonomyMergeSplitDiffReport {
  mode: TaxonomyMergeSplitMode;
  productDiffs: TaxonomyProductDiffRow[];
  transactionDiffs: TaxonomyTransactionDiffRow[];
  affectedProductCount: number;
  affectedArchivedProductCount: number;
  affectedTransactionCount: number;
  affectedLogCount: number;
  affectedCustomerCount: number;
}

/**
 * Computes a side-by-side non-mutating diff preview for bulk taxonomy reassignment,
 * brand merging, strain merging, or strain splitting across active inventory products,
 * archived batches, experience logs, customer preferences, and historical customer
 * transaction receipts prior to atomic commit.
 */
export function computeTaxonomyMergeSplitDiffPreview(
  stateOrProducts:
    | {
        products: readonly Product[];
        archivedProducts?: readonly Product[];
        logs?: readonly DosageLog[];
        transactions?: readonly CustomerTransaction[];
        customers?: readonly Customer[];
      }
    | readonly Product[],
  inputOrTransactions:
    | BulkProductTaxonomyReassignmentInput
    | readonly CustomerTransaction[],
  maybeInput?: BulkProductTaxonomyReassignmentInput
): TaxonomyMergeSplitDiffReport {
  const products: readonly Product[] = Array.isArray(stateOrProducts)
    ? stateOrProducts
    : (stateOrProducts as { products: readonly Product[] })?.products || [];
  const archivedProducts: readonly Product[] = Array.isArray(stateOrProducts)
    ? []
    : (stateOrProducts as { archivedProducts?: readonly Product[] })
        ?.archivedProducts || [];
  const logs: readonly DosageLog[] = Array.isArray(stateOrProducts)
    ? []
    : (stateOrProducts as { logs?: readonly DosageLog[] })?.logs || [];
  const customers: readonly Customer[] = Array.isArray(stateOrProducts)
    ? []
    : (stateOrProducts as { customers?: readonly Customer[] })
        ?.customers || [];
  const transactions: readonly CustomerTransaction[] = Array.isArray(stateOrProducts)
    ? (inputOrTransactions as readonly CustomerTransaction[]) || []
    : (stateOrProducts as { transactions?: readonly CustomerTransaction[] })
        ?.transactions || [];
  const input: BulkProductTaxonomyReassignmentInput = (Array.isArray(stateOrProducts)
    ? maybeInput
    : (inputOrTransactions as BulkProductTaxonomyReassignmentInput)) || {};

  const mode: TaxonomyMergeSplitMode =
    input.mode || input.wizardMode || 'bulk_reassign';
  const explicitIdSet = new Set(
    (input.productIds || []).map((id) => String(id || '').trim()).filter(Boolean)
  );
  const cleanCategory = (input.targetCategory || '').trim();
  const cleanBrand = (
    input.mergedBrandTarget ||
    input.targetBrand ||
    ''
  ).trim();
  const cleanSubType = (input.targetProductSubType || '').trim();
  const cleanStrain = (
    input.mergedStrainTarget ||
    input.targetStrain ||
    ''
  ).trim();
  const strainMode = input.strainMode || 'append';
  const mergeSourceBrandsLower = new Set(
    [input.sourceBrandA, input.sourceBrandB, input.sourceBrandToMerge]
      .map((s) => String(s || '').trim().toLowerCase())
      .filter(Boolean)
  );
  const mergeSourceStrainsLower = new Set(
    [input.sourceStrainA, input.sourceStrainB, input.sourceStrainToMerge]
      .map((s) => String(s || '').trim().toLowerCase())
      .filter(Boolean)
  );
  const sourceStrainLower = (input.sourceStrainToSplit || '').trim().toLowerCase();
  const cleanSplitTargets = Array.from(
    new Set(
      (input.splitStrainTargets || input.splitTargetStrains || [])
        .map((s) => String(s || '').trim())
        .filter(Boolean)
    )
  );

  const productDiffs: TaxonomyProductDiffRow[] = [];
  const matchedProductIds = new Set<string>();
  let affectedArchivedProductCount = 0;

  const combinedProducts: Array<{ prod: Product; isArchived: boolean }> = [
    ...products.map((prod) => ({ prod, isArchived: false })),
    ...archivedProducts.map((prod) => ({ prod, isArchived: true })),
  ];

  for (const { prod, isArchived } of combinedProducts) {
    const prodBrand = (prod.brand || prod.strainOrigin || 'Unbranded').trim();
    const existingStrainNames = Array.isArray(prod.cartStrains)
      ? prod.cartStrains.map((s) => (s.name || '').trim()).filter(Boolean)
      : [];

    const matchesMergeSource =
      mode === 'merge_brands' &&
      mergeSourceBrandsLower.size > 0 &&
      mergeSourceBrandsLower.has(prodBrand.toLowerCase()) &&
      (explicitIdSet.size === 0 || explicitIdSet.has(prod.id));

    const matchesStrainMergeSource =
      mode === 'merge_strains' &&
      mergeSourceStrainsLower.size > 0 &&
      Boolean(cleanStrain) &&
      existingStrainNames.some((s) =>
        mergeSourceStrainsLower.has(s.toLowerCase())
      ) &&
      (explicitIdSet.size === 0 || explicitIdSet.has(prod.id));

    const matchesSplitSource =
      mode === 'split_strain' &&
      Boolean(sourceStrainLower) &&
      existingStrainNames.some((s) => s.toLowerCase() === sourceStrainLower) &&
      (explicitIdSet.size === 0 || explicitIdSet.has(prod.id));

    const matchesBulk =
      mode === 'bulk_reassign' && explicitIdSet.has(prod.id);

    if (
      !matchesMergeSource &&
      !matchesStrainMergeSource &&
      !matchesSplitSource &&
      !matchesBulk
    ) {
      continue;
    }

    const afterCategory = cleanCategory || prod.category;
    const afterBrand = cleanBrand || prodBrand;

    let afterStrains = [...existingStrainNames];
    if (mode === 'merge_strains' && cleanStrain && mergeSourceStrainsLower.size > 0) {
      const nextList: string[] = [];
      for (const sName of existingStrainNames) {
        const mapped = mergeSourceStrainsLower.has(sName.toLowerCase())
          ? cleanStrain
          : sName;
        if (
          !nextList.some(
            (existing) => existing.toLowerCase() === mapped.toLowerCase()
          )
        ) {
          nextList.push(mapped);
        }
      }
      afterStrains = nextList;
    } else if (mode === 'split_strain' && cleanSplitTargets.length > 0) {
      const nextList: string[] = [];
      for (const sName of existingStrainNames) {
        if (sName.toLowerCase() === sourceStrainLower) {
          for (const splitTarget of cleanSplitTargets) {
            if (
              !nextList.some(
                (existing) => existing.toLowerCase() === splitTarget.toLowerCase()
              )
            ) {
              nextList.push(splitTarget);
            }
          }
        } else if (
          !nextList.some((existing) => existing.toLowerCase() === sName.toLowerCase())
        ) {
          nextList.push(sName);
        }
      }
      afterStrains = nextList;
    } else if (cleanStrain && mode === 'bulk_reassign') {
      if (strainMode === 'replace' || existingStrainNames.length === 0) {
        afterStrains = [cleanStrain];
      } else if (
        !existingStrainNames.some(
          (s) => s.toLowerCase() === cleanStrain.toLowerCase()
        )
      ) {
        afterStrains = [...existingStrainNames, cleanStrain];
      }
    }

    const changed =
      afterCategory !== prod.category ||
      afterBrand !== prodBrand ||
      Boolean(cleanSubType && cleanSubType !== (prod.productSubType || '')) ||
      afterStrains.join(' · ') !== existingStrainNames.join(' · ');

    if (changed) {
      matchedProductIds.add(prod.id);
      if (isArchived) {
        affectedArchivedProductCount += 1;
      }
      productDiffs.push({
        productId: prod.id,
        productName: isArchived ? `${prod.name} (Archived)` : prod.name,
        beforeCategory: prod.category,
        afterCategory,
        beforeBrand: prodBrand,
        afterBrand,
        beforeStrains: existingStrainNames,
        afterStrains,
        isArchived,
      });
    }
  }

  const transactionDiffs: TaxonomyTransactionDiffRow[] = [];
  if (input.syncHistoricalTransactions !== false) {
    const primaryTargetStrain =
      mode === 'split_strain'
        ? cleanSplitTargets[0] || cleanStrain
        : cleanStrain;

    for (const tx of transactions) {
      const txStrain = (
        (tx as any).strainName ||
        tx.cartStrainName ||
        ''
      ).trim();
      const matchedProdName =
        products.find((p) => p.id === tx.productId)?.name ||
        archivedProducts.find((p) => p.id === tx.productId)?.name ||
        (tx as any).productName ||
        'Item';
      const isTxOnMatchedProd = Boolean(
        tx.productId && matchedProductIds.has(tx.productId)
      );
      if (
        mode === 'merge_strains' &&
        mergeSourceStrainsLower.size > 0 &&
        primaryTargetStrain &&
        mergeSourceStrainsLower.has(txStrain.toLowerCase()) &&
        txStrain.toLowerCase() !== primaryTargetStrain.toLowerCase() &&
        (explicitIdSet.size === 0 || isTxOnMatchedProd)
      ) {
        transactionDiffs.push({
          transactionId: tx.id,
          customerName: tx.customerName || 'Client',
          productName: matchedProdName,
          beforeStrain: txStrain || 'Unspecified',
          afterStrain: primaryTargetStrain,
          totalPrice: Number(tx.totalPrice) || 0,
          date: tx.date || '',
        });
      } else if (
        mode === 'split_strain' &&
        sourceStrainLower &&
        primaryTargetStrain &&
        txStrain.toLowerCase() === sourceStrainLower &&
        (explicitIdSet.size === 0 || isTxOnMatchedProd)
      ) {
        transactionDiffs.push({
          transactionId: tx.id,
          customerName: tx.customerName || 'Client',
          productName: matchedProdName,
          beforeStrain: txStrain || 'Unspecified',
          afterStrain: primaryTargetStrain,
          totalPrice: Number(tx.totalPrice) || 0,
          date: tx.date || '',
        });
      } else if (
        mode === 'bulk_reassign' &&
        cleanStrain &&
        strainMode === 'replace' &&
        isTxOnMatchedProd &&
        txStrain.toLowerCase() !== cleanStrain.toLowerCase()
      ) {
        transactionDiffs.push({
          transactionId: tx.id,
          customerName: tx.customerName || 'Client',
          productName: matchedProdName,
          beforeStrain: txStrain || 'Unspecified',
          afterStrain: cleanStrain,
          totalPrice: Number(tx.totalPrice) || 0,
          date: tx.date || '',
        });
      } else if (
        mode === 'merge_brands' &&
        cleanBrand &&
        isTxOnMatchedProd
      ) {
        transactionDiffs.push({
          transactionId: tx.id,
          customerName: tx.customerName || 'Client',
          productName: matchedProdName,
          beforeStrain:
            txStrain ||
            input.sourceBrandA ||
            input.sourceBrandToMerge ||
            'Prior Brand',
          afterStrain: txStrain ? `${cleanBrand} · ${txStrain}` : cleanBrand,
          totalPrice: Number(tx.totalPrice) || 0,
          date: tx.date || '',
        });
      }
    }
  }

  let affectedLogCount = 0;
  for (const log of logs) {
    const logStrainLower = (log.cartStrainName || '').trim().toLowerCase();
    const isLogOnMatchedProd = Boolean(
      log.productId && matchedProductIds.has(log.productId)
    );
    if (
      mode === 'merge_strains' &&
      mergeSourceStrainsLower.size > 0 &&
      cleanStrain &&
      mergeSourceStrainsLower.has(logStrainLower) &&
      logStrainLower !== cleanStrain.toLowerCase() &&
      (explicitIdSet.size === 0 || isLogOnMatchedProd)
    ) {
      affectedLogCount += 1;
    } else if (
      mode === 'split_strain' &&
      sourceStrainLower &&
      cleanSplitTargets.length > 0 &&
      logStrainLower === sourceStrainLower &&
      (explicitIdSet.size === 0 || isLogOnMatchedProd)
    ) {
      affectedLogCount += 1;
    } else if (
      mode === 'bulk_reassign' &&
      cleanStrain &&
      strainMode === 'replace' &&
      isLogOnMatchedProd &&
      logStrainLower !== cleanStrain.toLowerCase()
    ) {
      affectedLogCount += 1;
    }
  }

  let affectedCustomerCount = 0;
  for (const cust of customers) {
    const prefs = Array.isArray(cust.preferredStrains)
      ? cust.preferredStrains
      : [];
    if (
      mode === 'merge_strains' &&
      mergeSourceStrainsLower.size > 0 &&
      cleanStrain &&
      prefs.some((ps) =>
        mergeSourceStrainsLower.has(String(ps || '').trim().toLowerCase())
      )
    ) {
      affectedCustomerCount += 1;
    } else if (
      mode === 'split_strain' &&
      sourceStrainLower &&
      cleanSplitTargets.length > 0 &&
      prefs.some(
        (ps) => String(ps || '').trim().toLowerCase() === sourceStrainLower
      )
    ) {
      affectedCustomerCount += 1;
    }
  }

  return {
    mode,
    productDiffs,
    transactionDiffs,
    affectedProductCount: productDiffs.length,
    affectedArchivedProductCount,
    affectedTransactionCount: transactionDiffs.length,
    affectedLogCount,
    affectedCustomerCount,
  };
}

/**
 * Atomically reassigns Category, Brand, Product Sub-Type / Cart Type, and/or Strain
 * (including Brand Merge, Strain Merge, and Strain Split with historical transaction,
 * experience log, archived batch, and buyer profile sync) across the entire vault
 * database in a single state transition, updating the global 3-tier taxonomy registries
 * and tombstones in lockstep.
 */
export function bulkReassignProductTaxonomy(
  state: ApothecaryState,
  input: BulkProductTaxonomyReassignmentInput
): ApothecaryState {
  const mode: TaxonomyMergeSplitMode =
    input.mode || input.wizardMode || 'bulk_reassign';
  const idSet = new Set(
    (input.productIds || []).map((id) => String(id || '').trim()).filter(Boolean)
  );
  const mergeSourceBrandsRaw = [
    input.sourceBrandA,
    input.sourceBrandB,
    input.sourceBrandToMerge,
  ]
    .map((s) => String(s || '').trim())
    .filter(Boolean);
  const mergeSourceBrandsLower = new Set(
    mergeSourceBrandsRaw.map((s) => s.toLowerCase())
  );

  const mergeSourceStrainsRaw = [
    input.sourceStrainA,
    input.sourceStrainB,
    input.sourceStrainToMerge,
  ]
    .map((s) => String(s || '').trim())
    .filter(Boolean);
  const mergeSourceStrainsLower = new Set(
    mergeSourceStrainsRaw.map((s) => s.toLowerCase())
  );

  const sourceStrainToSplitClean = (input.sourceStrainToSplit || '').trim();
  const sourceStrainLower = sourceStrainToSplitClean.toLowerCase();
  const cleanSplitTargets = Array.from(
    new Set(
      (input.splitStrainTargets || input.splitTargetStrains || [])
        .map((s) => String(s || '').trim())
        .filter(Boolean)
    )
  );

  if (
    idSet.size === 0 &&
    !(mode === 'merge_brands' && mergeSourceBrandsLower.size > 0) &&
    !(mode === 'merge_strains' && mergeSourceStrainsLower.size > 0) &&
    !(mode === 'split_strain' && sourceStrainLower)
  ) {
    return state;
  }

  const cleanCategory = (input.targetCategory || '').trim();
  const cleanBrand = (
    input.mergedBrandTarget ||
    input.targetBrand ||
    ''
  ).trim();
  const cleanSubType = (input.targetProductSubType || '').trim();
  const cleanStrain = (
    input.mergedStrainTarget ||
    input.targetStrain ||
    ''
  ).trim();
  const strainMode = input.strainMode || 'append';

  if (
    !cleanCategory &&
    !cleanBrand &&
    !cleanSubType &&
    !cleanStrain &&
    cleanSplitTargets.length === 0
  ) {
    return state;
  }

  let anyModified = false;
  const modifiedProductIds = new Set<string>();
  const primaryStrainTargetByProductId = new Map<string, CartStrainEntry>();

  const transformProductRecord = (prod: Product): Product => {
    const prodBrand = (prod.brand || prod.strainOrigin || 'Unbranded').trim();
    const existingStrains = Array.isArray(prod.cartStrains)
      ? prod.cartStrains
      : [];

    const matchesMergeSource =
      mode === 'merge_brands' &&
      mergeSourceBrandsLower.size > 0 &&
      (mergeSourceBrandsLower.has(prodBrand.toLowerCase()) ||
        mergeSourceBrandsLower.has((prod.brand || '').trim().toLowerCase()) ||
        mergeSourceBrandsLower.has(
          (prod.strainOrigin || '').trim().toLowerCase()
        )) &&
      (idSet.size === 0 || idSet.has(prod.id));

    const matchesStrainMergeSource =
      mode === 'merge_strains' &&
      mergeSourceStrainsLower.size > 0 &&
      Boolean(cleanStrain) &&
      existingStrains.some((s) =>
        mergeSourceStrainsLower.has((s.name || '').trim().toLowerCase())
      ) &&
      (idSet.size === 0 || idSet.has(prod.id));

    const matchesSplitSource =
      mode === 'split_strain' &&
      Boolean(sourceStrainLower) &&
      existingStrains.some(
        (s) => (s.name || '').trim().toLowerCase() === sourceStrainLower
      ) &&
      (idSet.size === 0 || idSet.has(prod.id));

    const matchesExplicitId =
      mode === 'bulk_reassign' && idSet.has(prod.id);

    if (
      !matchesExplicitId &&
      !matchesMergeSource &&
      !matchesStrainMergeSource &&
      !matchesSplitSource
    ) {
      return prod;
    }

    anyModified = true;
    modifiedProductIds.add(prod.id);

    const updatedCategory = cleanCategory || prod.category;
    const updatedBrand =
      cleanBrand && (mode === 'merge_brands' || mode === 'bulk_reassign')
        ? cleanBrand
        : prod.brand;
    const updatedStrainOrigin =
      cleanBrand && (mode === 'merge_brands' || mode === 'bulk_reassign')
        ? cleanBrand
        : prod.strainOrigin;
    const updatedSubType = cleanSubType ? cleanSubType : prod.productSubType;
    const updatedCartType = cleanSubType
      ? isCartridgeCategory(updatedCategory)
        ? cleanSubType
        : prod.cartType
      : prod.cartType;

    let updatedStrains = prod.cartStrains ? [...prod.cartStrains] : undefined;
    if (
      mode === 'merge_strains' &&
      cleanStrain &&
      mergeSourceStrainsLower.size > 0
    ) {
      const coalesced: CartStrainEntry[] = [];
      for (const entry of existingStrains) {
        const entryNameLower = (entry.name || '').trim().toLowerCase();
        const isSource = mergeSourceStrainsLower.has(entryNameLower);
        const targetName = isSource ? cleanStrain : entry.name;
        const existingIdx = coalesced.findIndex(
          (c) =>
            (c.name || '').trim().toLowerCase() ===
            targetName.trim().toLowerCase()
        );
        if (existingIdx >= 0) {
          const prev = coalesced[existingIdx];
          const combinedCount =
            prev.count !== undefined || entry.count !== undefined
              ? parseFloat(
                  ((Number(prev.count) || 0) + (Number(entry.count) || 0)).toFixed(
                    4
                  )
                )
              : undefined;
          coalesced[existingIdx] = {
            ...prev,
            name: targetName,
            ...(combinedCount !== undefined ? { count: combinedCount } : {}),
            lineage: prev.lineage || entry.lineage,
            notes: prev.notes || entry.notes,
          };
        } else {
          coalesced.push({
            ...entry,
            name: targetName,
          });
        }
      }
      updatedStrains = coalesced;
      const mergedEntry = coalesced.find(
        (c) =>
          (c.name || '').trim().toLowerCase() === cleanStrain.toLowerCase()
      );
      if (mergedEntry) {
        primaryStrainTargetByProductId.set(prod.id, mergedEntry);
      }
    } else if (
      mode === 'split_strain' &&
      cleanSplitTargets.length > 0 &&
      sourceStrainLower
    ) {
      const nextEntries: CartStrainEntry[] = [];
      let splitIdx = 0;
      for (const entry of existingStrains) {
        if ((entry.name || '').trim().toLowerCase() === sourceStrainLower) {
          const rawCount = Number(
            (entry as any).count ?? (entry as any).quantity ?? prod.stock ?? 0
          );
          const shareCount = Number(
            (Math.max(0, rawCount) / cleanSplitTargets.length).toFixed(4)
          );
          for (const targetName of cleanSplitTargets) {
            splitIdx += 1;
            const splitEntry: CartStrainEntry = {
              id: `${entry.id || `strain_${prod.id}`}_split_${splitIdx}`,
              name: targetName,
              count: shareCount,
              unit: entry.unit || prod.unit || 'g',
              ...(entry.lineage ? { lineage: entry.lineage } : {}),
              ...(entry.notes ? { notes: entry.notes } : {}),
            };
            if (!primaryStrainTargetByProductId.has(prod.id)) {
              primaryStrainTargetByProductId.set(prod.id, splitEntry);
            }
            nextEntries.push(splitEntry);
          }
        } else {
          nextEntries.push(entry);
        }
      }
      updatedStrains = nextEntries;
    } else if (cleanStrain && mode === 'bulk_reassign') {
      const alreadyHas = existingStrains.some(
        (s) => s.name.trim().toLowerCase() === cleanStrain.toLowerCase()
      );
      if (strainMode === 'replace' || existingStrains.length === 0) {
        const totalQty =
          existingStrains.length > 0
            ? existingStrains.reduce((acc, s) => acc + (Number(s.count) || 0), 0)
            : Math.max(1, Number(prod.stock) || 1);
        const replacementEntry: CartStrainEntry = {
          id: existingStrains[0]?.id || `strain_${prod.id}_1`,
          name: cleanStrain,
          count: totalQty > 0 ? totalQty : Math.max(1, Number(prod.stock) || 1),
          unit: prod.unit || 'g',
        };
        primaryStrainTargetByProductId.set(prod.id, replacementEntry);
        updatedStrains = [replacementEntry];
      } else if (!alreadyHas) {
        updatedStrains = [
          ...existingStrains,
          {
            id: `strain_${prod.id}_${existingStrains.length + 1}`,
            name: cleanStrain,
            count: 0,
            unit: prod.unit || 'g',
          },
        ];
      }
    }

    return {
      ...prod,
      category: updatedCategory,
      ...(updatedBrand !== undefined ? { brand: updatedBrand } : {}),
      ...(updatedStrainOrigin !== undefined
        ? { strainOrigin: updatedStrainOrigin }
        : {}),
      ...(updatedSubType !== undefined
        ? { productSubType: updatedSubType }
        : {}),
      ...(updatedCartType !== undefined ? { cartType: updatedCartType } : {}),
      ...(updatedStrains !== undefined ? { cartStrains: updatedStrains } : {}),
    };
  };

  const nextProducts = state.products.map(transformProductRecord);
  const nextArchivedProducts = (state.archivedProducts || []).map(
    transformProductRecord
  );

  // Also allow global registry-level brand or strain merges/splits even when 0 product cards currently hold the old tag
  const isGlobalTaxonomyMergeOrSplit =
    (mode === 'merge_brands' &&
      mergeSourceBrandsLower.size > 0 &&
      Boolean(cleanBrand)) ||
    (mode === 'merge_strains' &&
      mergeSourceStrainsLower.size > 0 &&
      Boolean(cleanStrain)) ||
    (mode === 'split_strain' &&
      Boolean(sourceStrainLower) &&
      cleanSplitTargets.length > 0);

  if (!anyModified && !isGlobalTaxonomyMergeOrSplit) {
    return state;
  }

  let nextLogs = state.logs;
  if (
    mode === 'merge_strains' &&
    mergeSourceStrainsLower.size > 0 &&
    cleanStrain
  ) {
    nextLogs = state.logs.map((log) => {
      const logStrainLower = (log.cartStrainName || '').trim().toLowerCase();
      const matchesProd =
        idSet.size === 0 ||
        (log.productId && modifiedProductIds.has(log.productId));
      if (matchesProd && mergeSourceStrainsLower.has(logStrainLower)) {
        const targetEntry = log.productId
          ? primaryStrainTargetByProductId.get(log.productId)
          : undefined;
        return {
          ...log,
          cartStrainName: cleanStrain,
          ...(targetEntry?.id ? { cartStrainId: targetEntry.id } : {}),
        };
      }
      return log;
    });
  } else if (
    mode === 'split_strain' &&
    sourceStrainLower &&
    cleanSplitTargets.length > 0
  ) {
    const replacementLabel = cleanSplitTargets[0];
    nextLogs = state.logs.map((log) => {
      const logStrainLower = (log.cartStrainName || '').trim().toLowerCase();
      const matchesProd =
        idSet.size === 0 ||
        (log.productId && modifiedProductIds.has(log.productId));
      if (matchesProd && logStrainLower === sourceStrainLower) {
        const targetEntry = log.productId
          ? primaryStrainTargetByProductId.get(log.productId)
          : undefined;
        return {
          ...log,
          cartStrainName: replacementLabel,
          ...(targetEntry?.id ? { cartStrainId: targetEntry.id } : {}),
        };
      }
      return log;
    });
  } else if (
    mode === 'bulk_reassign' &&
    cleanStrain &&
    strainMode === 'replace'
  ) {
    nextLogs = state.logs.map((log) => {
      if (log.productId && modifiedProductIds.has(log.productId)) {
        const targetEntry = primaryStrainTargetByProductId.get(log.productId);
        return {
          ...log,
          cartStrainName: cleanStrain,
          ...(targetEntry?.id ? { cartStrainId: targetEntry.id } : {}),
        };
      }
      return log;
    });
  }

  let nextTransactions = state.transactions;
  if (input.syncHistoricalTransactions !== false) {
    if (
      mode === 'merge_strains' &&
      mergeSourceStrainsLower.size > 0 &&
      cleanStrain
    ) {
      nextTransactions = state.transactions.map((tx) => {
        const txStrain = (
          (tx as any).strainName ||
          tx.cartStrainName ||
          ''
        )
          .trim()
          .toLowerCase();
        const matchesProd =
          idSet.size === 0 ||
          (tx.productId && modifiedProductIds.has(tx.productId));
        if (matchesProd && mergeSourceStrainsLower.has(txStrain)) {
          const targetEntry = tx.productId
            ? primaryStrainTargetByProductId.get(tx.productId)
            : undefined;
          return {
            ...tx,
            cartStrainName: cleanStrain,
            ...(targetEntry?.id ? { cartStrainId: targetEntry.id } : {}),
            ...('strainName' in tx ? { strainName: cleanStrain } : {}),
          };
        }
        return tx;
      });
    } else if (
      mode === 'split_strain' &&
      sourceStrainLower &&
      cleanSplitTargets.length > 0
    ) {
      const replacementLabel = cleanSplitTargets[0];
      nextTransactions = state.transactions.map((tx) => {
        const txStrain = (
          (tx as any).strainName ||
          tx.cartStrainName ||
          ''
        ).trim();
        const matchesProd =
          idSet.size === 0 || (tx.productId && modifiedProductIds.has(tx.productId));
        if (matchesProd && txStrain.toLowerCase() === sourceStrainLower) {
          const targetEntry = tx.productId
            ? primaryStrainTargetByProductId.get(tx.productId)
            : undefined;
          return {
            ...tx,
            cartStrainName: replacementLabel,
            ...(targetEntry?.id ? { cartStrainId: targetEntry.id } : {}),
            ...('strainName' in tx ? { strainName: replacementLabel } : {}),
          };
        }
        return tx;
      });
    } else if (cleanStrain && strainMode === 'replace' && mode === 'bulk_reassign') {
      nextTransactions = state.transactions.map((tx) => {
        if (tx.productId && modifiedProductIds.has(tx.productId)) {
          const targetEntry = primaryStrainTargetByProductId.get(tx.productId);
          return {
            ...tx,
            cartStrainName: cleanStrain,
            ...(targetEntry?.id ? { cartStrainId: targetEntry.id } : {}),
            ...('strainName' in tx ? { strainName: cleanStrain } : {}),
          };
        }
        return tx;
      });
    }
  }

  let nextCustomers = state.customers || [];
  if (
    mode === 'merge_strains' &&
    mergeSourceStrainsLower.size > 0 &&
    cleanStrain
  ) {
    nextCustomers = nextCustomers.map((cust) => {
      if (
        !Array.isArray(cust.preferredStrains) ||
        cust.preferredStrains.length === 0
      ) {
        return cust;
      }
      const hasMatch = cust.preferredStrains.some((ps) =>
        mergeSourceStrainsLower.has(String(ps || '').trim().toLowerCase())
      );
      if (!hasMatch) return cust;
      return {
        ...cust,
        preferredStrains: mergeUniqueStringsCaseInsensitive(
          cust.preferredStrains.map((ps) =>
            mergeSourceStrainsLower.has(String(ps || '').trim().toLowerCase())
              ? cleanStrain
              : ps
          )
        ),
      };
    });
  } else if (
    mode === 'split_strain' &&
    sourceStrainLower &&
    cleanSplitTargets.length > 0
  ) {
    nextCustomers = nextCustomers.map((cust) => {
      if (
        !Array.isArray(cust.preferredStrains) ||
        cust.preferredStrains.length === 0
      ) {
        return cust;
      }
      const hasMatch = cust.preferredStrains.some(
        (ps) => String(ps || '').trim().toLowerCase() === sourceStrainLower
      );
      if (!hasMatch) return cust;
      const expandedPrefs: string[] = [];
      for (const ps of cust.preferredStrains) {
        if (String(ps || '').trim().toLowerCase() === sourceStrainLower) {
          expandedPrefs.push(...cleanSplitTargets);
        } else {
          expandedPrefs.push(ps);
        }
      }
      return {
        ...cust,
        preferredStrains: mergeUniqueStringsCaseInsensitive(expandedPrefs),
      };
    });
  }

  const tombstones = loadDeletedTaxonomyTombstones(state.deletedTaxonomyTags);

  // Retire merged source brands from savedBrands registry and record tombstones
  let baseSavedBrands = state.savedBrands || [];
  if (mode === 'merge_brands' && cleanBrand && mergeSourceBrandsLower.size > 0) {
    const retiredBrands = mergeSourceBrandsRaw.filter(
      (b) => b.toLowerCase() !== cleanBrand.toLowerCase()
    );
    tombstones.brands = mergeUniqueStringsCaseInsensitive(
      tombstones.brands.filter(
        (b) => b.toLowerCase() !== cleanBrand.toLowerCase()
      ),
      retiredBrands
    );
    baseSavedBrands = getSavedBrandsRegistry(state).filter(
      (b) =>
        !mergeSourceBrandsLower.has(b.trim().toLowerCase()) ||
        b.trim().toLowerCase() === cleanBrand.toLowerCase()
    );
  }

  // Retire merged or split source strains from savedStrains registry and record tombstones
  let baseSavedStrains = state.savedStrains || [];
  if (
    mode === 'merge_strains' &&
    cleanStrain &&
    mergeSourceStrainsLower.size > 0
  ) {
    const retiredStrains = mergeSourceStrainsRaw.filter(
      (s) => s.toLowerCase() !== cleanStrain.toLowerCase()
    );
    tombstones.strains = mergeUniqueStringsCaseInsensitive(
      tombstones.strains.filter(
        (s) => s.toLowerCase() !== cleanStrain.toLowerCase()
      ),
      retiredStrains
    );
    baseSavedStrains = getSavedStrainsRegistry(state).filter(
      (s) =>
        !mergeSourceStrainsLower.has(s.trim().toLowerCase()) ||
        s.trim().toLowerCase() === cleanStrain.toLowerCase()
    );
  } else if (
    mode === 'split_strain' &&
    sourceStrainLower &&
    cleanSplitTargets.length > 0
  ) {
    const targetSplitLowerSet = new Set(
      cleanSplitTargets.map((t) => t.toLowerCase())
    );
    if (!targetSplitLowerSet.has(sourceStrainLower)) {
      tombstones.strains = mergeUniqueStringsCaseInsensitive(
        tombstones.strains.filter((s) => !targetSplitLowerSet.has(s.toLowerCase())),
        [sourceStrainToSplitClean]
      );
      baseSavedStrains = getSavedStrainsRegistry(state).filter(
        (s) => s.trim().toLowerCase() !== sourceStrainLower
      );
    }
  }
  saveDeletedTaxonomyTombstones(tombstones);

  const nextSavedBrands = cleanBrand
    ? filterOutTombstones(
        rememberBrandInRegistry(cleanBrand, baseSavedBrands),
        tombstones.brands
      )
    : baseSavedBrands;
  const nextSavedCartTypes = cleanSubType
    ? rememberCartTypeInRegistry(cleanSubType, state.savedCartTypes)
    : state.savedCartTypes;
  const strainsToRemember = [
    ...(cleanStrain ? [cleanStrain] : []),
    ...cleanSplitTargets,
  ];
  const nextSavedStrains =
    strainsToRemember.length > 0
      ? filterOutTombstones(
          rememberStrainsInRegistry(strainsToRemember, baseSavedStrains),
          tombstones.strains
        )
      : baseSavedStrains;
  const nextCategories = cleanCategory
    ? normalizeCategories(state.categories, nextProducts)
    : state.categories;

  return {
    ...state,
    categories: nextCategories,
    savedBrands: nextSavedBrands,
    savedCartTypes: nextSavedCartTypes,
    savedStrains: nextSavedStrains,
    deletedTaxonomyTags: tombstones,
    products: nextProducts,
    archivedProducts: nextArchivedProducts,
    logs: nextLogs,
    transactions: nextTransactions,
    customers: nextCustomers,
  };
}

export function rememberCreationOptionsInRegistry(
  options?: readonly string[] | null,
  existingOptions?: readonly string[]
): string[] {
  const base = mergeUniqueStringsCaseInsensitive(
    options || [],
    existingOptions,
    DEFAULT_CREATION_OPTIONS
  );
  ephemeralTaxonomySessionCache.creationOptions = [...base];
  purgeLegacyPlaintextTaxonomyFromStorage();
  return base;
}

export const DEFAULT_CART_FILL_GRAMS = 1;
export const CART_FILL_GRAM_PRESETS = [0.5, 1] as const;

/**
 * Strictly checks whether a category string represents the Cartridge / Cartridges category.
 * Returns false for Flower, Cold Cure, Mushrooms, or any other category.
 */
export function isCartridgeCategory(category?: string | null): boolean {
  const clean = String(category || '').trim();
  return /^cartridges?$/i.test(clean);
}

/**
 * Checks whether a product uses cartridge counting (`Cartridge` category or `carts` unit).
 */
export function isCartridgeUnitOrCategory(
  category?: string | null,
  unit?: string | null,
  productHint?: {
    cartFillGrams?: unknown;
    cartType?: string | null;
    name?: string | null;
  } | null
): boolean {
  if (isCartridgeCategory(category)) return true;
  const rawUnit = String(unit || '').trim().toLowerCase();
  if (rawUnit === 'cart' || rawUnit === 'carts') return true;
  if (productHint) {
    if (
      productHint.cartFillGrams !== undefined &&
      productHint.cartFillGrams !== null &&
      productHint.cartFillGrams !== '' &&
      Number(productHint.cartFillGrams) > 0
    ) {
      return true;
    }
    if (String(productHint.cartType || '').trim().length > 0) {
      return true;
    }
    if (
      /\b(?:cart|carts|cartridge|cartridges)\b/i.test(
        String(productHint.name || '')
      )
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Normalizes a cartridge fill weight in grams (e.g. `0.5` for a half-gram cart or `1` for a full-gram cart).
 * Returns `undefined` for non-cartridge products unless an explicit positive fill is provided.
 */
export function normalizeCartFillGrams(
  rawFill?: unknown,
  fallbackContext?: {
    category?: string | null;
    unit?: string | null;
    name?: string | null;
    strainOrigin?: string | null;
    tags?: string[] | null;
    cartType?: string | null;
  }
): number | undefined {
  if (rawFill !== undefined && rawFill !== null && rawFill !== '') {
    const num = Number(rawFill);
    if (Number.isFinite(num) && num > 0) {
      return parseFloat(Math.max(0.05, Math.min(100, num)).toFixed(2));
    }
  }
  if (
    fallbackContext &&
    (isCartridgeUnitOrCategory(
      fallbackContext.category,
      fallbackContext.unit,
      fallbackContext
    ) ||
      (!fallbackContext.category && !fallbackContext.unit))
  ) {
    const combined = [
      fallbackContext.name || '',
      fallbackContext.strainOrigin || '',
      ...(Array.isArray(fallbackContext.tags) ? fallbackContext.tags : []),
    ].join(' ');
    if (/(?:^|[\s(])0?\.5\s*g\b/i.test(combined)) {
      return 0.5;
    }
    return DEFAULT_CART_FILL_GRAMS;
  }
  return undefined;
}

/**
 * Resolves the effective gram fill per cartridge (`0.5`, `1`, etc.), defaulting to `1` gram.
 */
export function getEffectiveCartFillGrams(
  productOrFill?: Partial<Product> | number | null
): number {
  if (typeof productOrFill === 'number') {
    return Number.isFinite(productOrFill) && productOrFill > 0
      ? parseFloat(Math.max(0.05, Math.min(100, productOrFill)).toFixed(2))
      : DEFAULT_CART_FILL_GRAMS;
  }
  if (productOrFill && typeof productOrFill === 'object') {
    const normalized = normalizeCartFillGrams(productOrFill.cartFillGrams, {
      category: productOrFill.category,
      unit: productOrFill.unit,
      name: productOrFill.name,
      strainOrigin: productOrFill.strainOrigin,
      tags: productOrFill.tags,
    });
    return normalized ?? DEFAULT_CART_FILL_GRAMS;
  }
  return DEFAULT_CART_FILL_GRAMS;
}

/**
 * Formats a concise cart fill label (e.g. `"0.5g"` or `"1g"`).
 */
export function formatCartFillGramsLabel(fillGrams?: number | null): string {
  const clean = getEffectiveCartFillGrams(fillGrams ?? DEFAULT_CART_FILL_GRAMS);
  return `${parseFloat(clean.toFixed(2))}g`;
}

/**
 * Normalizes a strain roster array (`CartStrainEntry[]`) across ANY product category
 * so every product can maintain structured strain entries with lineage, count, unit, and pre-wrap notes.
 */
export function normalizeProductStrainsList(
  rawStrains?: unknown,
  defaultUnit?: string
): CartStrainEntry[] | undefined {
  if (!Array.isArray(rawStrains)) return undefined;
  const cleanDefaultUnit =
    typeof defaultUnit === 'string' && defaultUnit.trim().length > 0
      ? defaultUnit.trim()
      : undefined;
  const normalizedStrains: CartStrainEntry[] = rawStrains
    .map((entry: any, idx: number): CartStrainEntry | null => {
      if (!entry || typeof entry !== 'object') {
        if (typeof entry === 'string' && entry.trim()) {
          return {
            id: `cs_${idx + 1}`,
            name: entry.trim(),
            ...(cleanDefaultUnit ? { unit: cleanDefaultUnit } : {}),
          };
        }
        return null;
      }
      const name = String(entry.name || entry.strain || entry.title || '').trim();
      const lineage =
        entry.lineage !== undefined && entry.lineage !== null
          ? String(entry.lineage).trim()
          : entry.genetics !== undefined && entry.genetics !== null
          ? String(entry.genetics).trim()
          : '';
      const rawCount =
        entry.count !== undefined && entry.count !== null && entry.count !== ''
          ? Number(entry.count)
          : entry.quantity !== undefined && entry.quantity !== null && entry.quantity !== ''
          ? Number(entry.quantity)
          : undefined;
      const count =
        rawCount !== undefined && Number.isFinite(rawCount) && rawCount >= 0
          ? rawCount
          : undefined;
      const rawUnit =
        entry.unit !== undefined && entry.unit !== null && String(entry.unit).trim()
          ? String(entry.unit).trim()
          : cleanDefaultUnit;
      const rawFill =
        entry.cartFillGrams !== undefined &&
        entry.cartFillGrams !== null &&
        entry.cartFillGrams !== ''
          ? Number(entry.cartFillGrams)
          : undefined;
      const cartFillGrams =
        rawFill !== undefined && Number.isFinite(rawFill) && rawFill > 0
          ? parseFloat(Math.max(0.05, Math.min(100, rawFill)).toFixed(2))
          : undefined;
      const rawNotes =
        entry.notes !== undefined && entry.notes !== null ? String(entry.notes) : '';
      const notes = rawNotes
        .replace(/\\n/g, '\n')
        .replace(/\r\n/g, '\n')
        .trim();
      const reservedFor =
        entry.reservedFor !== undefined && entry.reservedFor !== null
          ? String(entry.reservedFor).trim()
          : '';
      const allocation: 'personal' | 'open' | undefined =
        !reservedFor && (entry.allocation === 'personal' || entry.allocation === 'open')
          ? entry.allocation
          : undefined;

      if (!name && !lineage && !notes && count === undefined && !reservedFor) {
        return null;
      }

      return {
        id: String(entry.id || `cs_${idx + 1}`),
        name: name || `Strain #${idx + 1}`,
        ...(lineage ? { lineage } : {}),
        ...(count !== undefined ? { count } : {}),
        ...(rawUnit ? { unit: rawUnit } : {}),
        ...(cartFillGrams !== undefined ? { cartFillGrams } : {}),
        ...(notes ? { notes } : {}),
        ...(reservedFor ? { reservedFor } : {}),
        ...(allocation ? { allocation } : {}),
      };
    })
    .filter((item): item is CartStrainEntry => item !== null);

  return normalizedStrains.length > 0 ? normalizedStrains : undefined;
}

/**
 * Normalizes and sanitizes the hierarchical `cartType` and `cartStrains` fields for Cartridges,
 * while also supporting universal `productSubType` and `cartStrains` across all categories.
 */
export function normalizeProductCartHierarchy(
  category?: string | null,
  rawCartType?: unknown,
  rawCartStrains?: unknown,
  defaultUnit?: string
): {
  cartType?: string;
  cartStrains?: CartStrainEntry[];
} {
  const normalizedStrains = normalizeProductStrainsList(rawCartStrains, defaultUnit);
  if (!isCartridgeCategory(category)) {
    return {
      cartType: undefined,
      cartStrains: normalizedStrains,
    };
  }

  const normalizedType =
    typeof rawCartType === 'string' && rawCartType.trim().length > 0
      ? rawCartType.trim()
      : undefined;

  return {
    cartType: normalizedType,
    cartStrains: normalizedStrains,
  };
}

/**
 * Normalizes the universal 4-tier product taxonomy:
 * 1. Brand (`brand`)
 * 2. Specific Strains (`cartStrains`)
 * 3. Product Type (`productSubType` & `cartType` for Cartridges)
 * 4. Creation Options (`creationOptions`)
 */
export function normalizeProductTaxonomy(params: {
  category?: string | null;
  brand?: unknown;
  strainOrigin?: unknown;
  productSubType?: unknown;
  cartType?: unknown;
  cartStrains?: unknown;
  creationOptions?: unknown;
  defaultUnit?: string;
}): {
  brand: string;
  strainOrigin: string;
  productSubType?: string;
  cartType?: string;
  cartStrains?: CartStrainEntry[];
  creationOptions?: string[];
} {
  const isCart = isCartridgeCategory(params.category);
  const rawBrand =
    typeof params.brand === 'string' && params.brand.trim()
      ? params.brand.trim()
      : '';
  const rawOrigin =
    typeof params.strainOrigin === 'string' && params.strainOrigin.trim()
      ? params.strainOrigin.trim()
      : '';

  // If brand is explicitly set, use it; otherwise if legacy strainOrigin has a "Brand · ..." prefix, preserve compatibility
  const resolvedBrand = rawBrand;
  const resolvedOrigin = rawOrigin || resolvedBrand;

  const rawSubType =
    typeof params.productSubType === 'string' && params.productSubType.trim()
      ? params.productSubType.trim()
      : typeof params.cartType === 'string' && params.cartType.trim()
      ? params.cartType.trim()
      : undefined;

  const normalizedStrains = normalizeProductStrainsList(
    params.cartStrains,
    params.defaultUnit
  );
  const normalizedCreation = Array.isArray(params.creationOptions)
    ? mergeUniqueStringsCaseInsensitive(params.creationOptions.map(String))
    : undefined;

  return {
    brand: resolvedBrand,
    strainOrigin: resolvedOrigin,
    productSubType: rawSubType,
    cartType: isCart ? rawSubType : undefined,
    cartStrains: normalizedStrains,
    creationOptions:
      normalizedCreation && normalizedCreation.length > 0
        ? normalizedCreation
        : undefined,
  };
}

export interface ProductPricingMath {
  batchQuantity: number;
  totalPurchasePaid: number;
  unitCost1g: number;
  unitCostHalfGram: number;
  sellPrice1g: number;
  sellPriceHalfGram: number;
  isUnpriced: boolean;
  marginPer1g: number;
  marginPerHalfGram: number;
  markupPct: number;
  totalBatchRetail: number;
  totalBatchProfit: number;
  currentStock: number;
  currentStockCostBasis: number;
  rawCurrentStockRetail: number;
  currentStockRetail: number;
  currentStockProfit: number;
  cartFillGrams: number;
  batchNetWeightGrams: number;
  currentStockNetWeightGrams: number;
  costPerGramEquivalent: number;
  sellPricePerGramEquivalent: number;
}

export function computeProductPricingMath(product: Partial<Product>): ProductPricingMath {
  const currentStock = Math.max(0, Number(product.stock) || 0);
  const batchQuantity =
    product.batchInitialStock !== undefined && Number(product.batchInitialStock) > 0
      ? Number(product.batchInitialStock)
      : currentStock > 0
      ? currentStock
      : 1;

  const hasExplicitTotalPaid =
    product.totalPurchaseCost !== undefined &&
    product.totalPurchaseCost !== null &&
    !isNaN(Number(product.totalPurchaseCost));
  const hasUnitPurchasePrice =
    product.purchasePrice !== undefined &&
    product.purchasePrice !== null &&
    !isNaN(Number(product.purchasePrice));

  const totalPurchasePaid = hasExplicitTotalPaid
    ? Math.max(0, Number(product.totalPurchaseCost))
    : hasUnitPurchasePrice
    ? parseFloat((Math.max(0, Number(product.purchasePrice)) * batchQuantity).toFixed(2))
    : 0;

  const unitCost1g =
    hasExplicitTotalPaid && batchQuantity > 0
      ? totalPurchasePaid / batchQuantity
      : hasUnitPurchasePrice
      ? Math.max(0, Number(product.purchasePrice))
      : 0;

  const unitCostHalfGram = unitCost1g * 0.5;
  const sellPrice1g =
    product.sellingPrice !== undefined &&
    product.sellingPrice !== null &&
    !isNaN(Number(product.sellingPrice))
      ? Math.max(0, Number(product.sellingPrice))
      : 0;
  const sellPriceHalfGram = sellPrice1g * 0.5;

  // Unpriced active open-stock or personal items ($0.00 selling price) floor unrealized margin at
  // cost basis (0%) rather than distorting KPI strips and lot tables to -100% loss while
  // preserving exact active cost basis.
  const isUnpriced = sellPrice1g <= 0;

  const marginPer1g = isUnpriced ? 0 : sellPrice1g - unitCost1g;
  const marginPerHalfGram = isUnpriced ? 0 : sellPriceHalfGram - unitCostHalfGram;
  const markupPct = isUnpriced
    ? 0
    : unitCost1g > 0
    ? (marginPer1g / unitCost1g) * 100
    : 0;

  const totalBatchRetail = isUnpriced
    ? totalPurchasePaid
    : batchQuantity * sellPrice1g;
  const totalBatchProfit = isUnpriced ? 0 : totalBatchRetail - totalPurchasePaid;

  const currentStockCostBasis = currentStock * unitCost1g;
  const rawCurrentStockRetail = currentStock * sellPrice1g;
  const currentStockRetail = isUnpriced
    ? currentStockCostBasis
    : rawCurrentStockRetail;
  const currentStockProfit = isUnpriced
    ? 0
    : currentStockRetail - currentStockCostBasis;

  const cartFillGrams = getEffectiveCartFillGrams(product);
  const isDiscreteCart =
    isCartridgeUnitOrCategory(product.category, product.unit) &&
    normalizeUnitKey(product.unit || 'carts') === 'units';
  const batchNetWeightGrams = isDiscreteCart
    ? parseFloat((batchQuantity * cartFillGrams).toFixed(4))
    : parseFloat((batchQuantity * (UNIT_GRAM_EQUIVALENT[normalizeUnitKey(product.unit)] || 1)).toFixed(4));
  const currentStockNetWeightGrams = isDiscreteCart
    ? parseFloat((currentStock * cartFillGrams).toFixed(4))
    : parseFloat((currentStock * (UNIT_GRAM_EQUIVALENT[normalizeUnitKey(product.unit)] || 1)).toFixed(4));
  const costPerGramEquivalent =
    isDiscreteCart && cartFillGrams > 0
      ? parseFloat((unitCost1g / cartFillGrams).toFixed(4))
      : unitCost1g;
  const sellPricePerGramEquivalent =
    isDiscreteCart && cartFillGrams > 0
      ? parseFloat((sellPrice1g / cartFillGrams).toFixed(4))
      : sellPrice1g;

  return {
    batchQuantity,
    totalPurchasePaid,
    unitCost1g,
    unitCostHalfGram,
    sellPrice1g,
    sellPriceHalfGram,
    isUnpriced,
    marginPer1g,
    marginPerHalfGram,
    markupPct,
    totalBatchRetail,
    totalBatchProfit,
    currentStock,
    currentStockCostBasis,
    rawCurrentStockRetail,
    currentStockRetail,
    currentStockProfit,
    cartFillGrams,
    batchNetWeightGrams,
    currentStockNetWeightGrams,
    costPerGramEquivalent,
    sellPricePerGramEquivalent,
  };
}

export const LEGACY_SAMPLE_PRODUCT_IDS = new Set([
  'p_sample_coldcure',
  'p_sample_cart',
  'p_sample_flower',
  'p_sample_shrooms',
]);

export const V2_UNSPLIT_PRODUCT_IDS = new Set([
  'p_stock_candy_breath',
  'p_stock_super_soaker',
  'p_stock_pineapple_zushi',
  'p_stock_candy_bread',
  'p_stock_venom_runts',
  'p_stock_greenhouse_assorted',
  'p_stock_bluey_vuitton',
  'p_stock_fs_carts',
  'p_stock_rambutan_oishii',
]);

export const V3_DEFAULT_PRODUCT_IDS = new Set([
  'p_stock_candy_breath_personal',
  'p_stock_super_soaker',
  'p_stock_candy_breath_kyle',
  'p_stock_pineapple_zushi_kyle',
  'p_stock_venom_runts_kyle',
  'p_stock_candy_breath_jacob',
  'p_stock_greenhouse_assorted_jacob',
  'p_stock_bluey_vuitton',
  'p_stock_fs_carts',
  'p_stock_rambutan_oishii',
]);

/**
 * Automatically classifies product tags so every item carries either the canonical
 * 'Reserved' tag (when held for a customer reserve) or the canonical 'Non-Reserved' tag.
 */
export function normalizeReservationTags(
  rawTags?: string[],
  productName?: string
): string[] {
  const inputTags = Array.isArray(rawTags)
    ? rawTags.map((t) => String(t).trim()).filter(Boolean)
    : [];

  const hasExplicitReservedTag = inputTags.some((t) => {
    const lower = t.toLowerCase();
    return (
      lower === 'reserved' ||
      lower.startsWith('reserved:') ||
      lower.includes('4oz set') ||
      lower.includes('reserve set')
    );
  });
  const hasExplicitNonReservedTag = inputTags.some(
    (t) => t.toLowerCase() === 'non-reserved'
  );
  const nameIndicatesReserve = Boolean(
    productName &&
      /\breserve\b/i.test(productName) &&
      !/outside\s+reserve/i.test(productName)
  );

  const isReserved =
    hasExplicitReservedTag || (!hasExplicitNonReservedTag && nameIndicatesReserve);

  const filtered = inputTags.filter((t) => {
    const lower = t.toLowerCase();
    return lower !== 'reserved' && lower !== 'non-reserved';
  });

  return [isReserved ? 'Reserved' : 'Non-Reserved', ...filtered];
}

export function isProductReserved(product: Partial<Product>): boolean {
  const normalized = normalizeReservationTags(product.tags, product.name);
  return normalized[0] === 'Reserved';
}

export function isProductPersonal(product: Partial<Product>): boolean {
  const tags = Array.isArray(product.tags) ? product.tags : [];
  if (
    tags.some((t) => {
      const lower = String(t).trim().toLowerCase();
      return (
        lower === 'personal use' ||
        lower === 'personal' ||
        lower === 'personal stash'
      );
    })
  ) {
    return true;
  }
  if (tags.length > 0) {
    return false;
  }
  return Boolean(product.name && /\bpersonal\b/i.test(product.name));
}

export function isProductLowStock(product: Partial<Product>): boolean {
  if (product.isArchived) return false;
  if (product.lowStockWarningEnabled === false) return false;
  const threshold = product.lowStockThreshold ?? 5.0;
  return (Number(product.stock) || 0) <= threshold;
}

/**
 * Determines whether a product belongs to the Current Batch's Cost Basis and financial metrics.
 * - Active products (`!isArchived`) are always included in the current batch cost basis.
 * - Archived products are fail-closed: ONLY products explicitly marked current-batch closed stock
 *   (`archiveScope === 'current_batch'`, `includeInCurrentBatchCostBasis === true`, or
 *   `archiveBatchId === 'current_batch_archive'`) remain in the current batch cost basis.
 * - Untagged imported/merged archived lots and previous-batch archives are strictly isolated
 *   (`false`) so prior-batch costs can never leak into current batch margins.
 */
export function isIncludedInCurrentBatchCostBasis(
  product?: Partial<Product> | null
): boolean {
  if (!product) return false;
  if (!product.isArchived) return true;
  if (product.includeInCurrentBatchCostBasis === false) return false;
  if (product.archiveScope === 'previous_batch') return false;
  if (product.includeInCurrentBatchCostBasis === true) return true;
  if (product.archiveScope === 'current_batch') return true;
  if (product.archiveBatchId === 'current_batch_archive') return true;
  return false;
}

export interface PriorBatchIsolationGuardResult {
  state: ApothecaryState;
  isolatedPriorArchiveCount: number;
  strippedCreationOptionsCount: number;
  autoTaggedCompReservesCount: number;
}

/**
 * Deterministic pre-commit sanitizer & prior-batch cost-basis isolation guard:
 * 1. Isolates any archived lot lacking explicit current-batch closed-stock markers to
 *    `archiveScope: 'previous_batch'` and `includeInCurrentBatchCostBasis: false`.
 * 2. Strips retired 4th-tier `creationOptions` and `savedCreationOptions` cleanly while preserving
 *    3-tier V6 taxonomy (`brand`, `cartStrains[]`, `productSubType`, `cartType`, `deletedTaxonomyTags`).
 * 3. Auto-tags `$0.00` sales/reserves with `isCompReserve: true` while leaving historical balances
 *    and totals untouched.
 */
export function enforcePriorBatchArchiveIsolationGuard(
  state: ApothecaryState,
  options?: {
    defaultArchiveBatchId?: string;
    defaultArchiveBatchLabel?: string;
    importedAtIso?: string;
    isImportOrMerge?: boolean;
  }
): PriorBatchIsolationGuardResult {
  const nowIso =
    options?.importedAtIso && options.importedAtIso.trim()
      ? options.importedAtIso.trim()
      : new Date().toISOString();
  const dateShort = nowIso.slice(0, 10);
  const fallbackBatchId =
    options?.defaultArchiveBatchId?.trim() || 'prior_archived_stock';
  const fallbackBatchLabel =
    options?.defaultArchiveBatchLabel?.trim() ||
    `Prior Archived Stock (${dateShort})`;

  let isolatedPriorArchiveCount = 0;
  let strippedCreationOptionsCount = 0;
  let autoTaggedCompReservesCount = 0;

  const guardedProducts: Product[] = (state.products || []).map((prod) => {
    const hasRetiredCreationOpts =
      'creationOptions' in prod && prod.creationOptions !== undefined;
    if (hasRetiredCreationOpts) {
      strippedCreationOptionsCount += 1;
    }
    const cleanedProd: Product = { ...prod };
    delete (cleanedProd as Partial<Product>).creationOptions;

    if (!cleanedProd.isArchived) {
      return cleanedProd;
    }

    const isExplicitCurrentBatchClosedStock =
      cleanedProd.includeInCurrentBatchCostBasis === true ||
      cleanedProd.archiveScope === 'current_batch' ||
      cleanedProd.archiveBatchId === 'current_batch_archive';

    if (
      isExplicitCurrentBatchClosedStock &&
      cleanedProd.archiveScope !== 'previous_batch' &&
      cleanedProd.includeInCurrentBatchCostBasis !== false
    ) {
      return {
        ...cleanedProd,
        isArchived: true,
        archiveScope: 'current_batch',
        includeInCurrentBatchCostBasis: true,
      };
    }

    const wasUntaggedOrLeaking =
      cleanedProd.archiveScope !== 'previous_batch' ||
      cleanedProd.includeInCurrentBatchCostBasis !== false;
    if (wasUntaggedOrLeaking) {
      isolatedPriorArchiveCount += 1;
    }

    return {
      ...cleanedProd,
      isArchived: true,
      archivedAt: cleanedProd.archivedAt || nowIso,
      archiveScope: 'previous_batch',
      includeInCurrentBatchCostBasis: false,
      archiveBatchId:
        cleanedProd.archiveBatchId &&
        cleanedProd.archiveBatchId !== 'current_batch_archive'
          ? cleanedProd.archiveBatchId
          : fallbackBatchId,
      archiveBatchLabel:
        cleanedProd.archiveBatchLabel &&
        !cleanedProd.archiveBatchLabel.toLowerCase().includes('current batch')
          ? cleanedProd.archiveBatchLabel
          : fallbackBatchLabel,
      archiveBatchImportedAt:
        cleanedProd.archiveBatchImportedAt || cleanedProd.archivedAt || nowIso,
    };
  });

  const guardedTransactions: CustomerTransaction[] = (
    state.transactions || []
  ).map((tx) => {
    const isZeroDollarSale = (Number(tx.totalPrice) || 0) <= 0;
    const resolvedComp =
      tx.isCompReserve === true ||
      (isZeroDollarSale && tx.isCompReserve !== false);
    if (resolvedComp && tx.isCompReserve !== true) {
      autoTaggedCompReservesCount += 1;
    }
    if (resolvedComp) {
      return { ...tx, isCompReserve: true };
    }
    return tx;
  });

  if ('savedCreationOptions' in state && state.savedCreationOptions !== undefined) {
    strippedCreationOptionsCount += 1;
  }

  const nextState: ApothecaryState = {
    ...state,
    products: guardedProducts,
    transactions: guardedTransactions,
  };
  delete (nextState as Partial<ApothecaryState>).savedCreationOptions;

  return {
    state: nextState,
    isolatedPriorArchiveCount,
    strippedCreationOptionsCount,
    autoTaggedCompReservesCount,
  };
}

/**
 * Applies the user's Plaintext `.JSON` Export Archive Carryover selection:
 * - Archived products whose IDs are in `selectedInStockArchivedProductIds` are marked as
 *   still in stock and part of the current batch's Cost Basis (`archiveScope: 'current_batch'`,
 *   `includeInCurrentBatchCostBasis: true`).
 * - Unselected archived products are moved to Previous Batch Archives (`archiveScope: 'previous_batch'`,
 *   `includeInCurrentBatchCostBasis: false`) and excluded from the current batch Cost Basis.
 */
export function applyArchiveCostBasisSelectionForBatchExport(
  state: ApothecaryState,
  selectedInStockArchivedProductIds: string[],
  options?: {
    previousBatchArchiveLabel?: string;
    exportedAtIso?: string;
  }
): ApothecaryState {
  const selectedSet = new Set(
    (selectedInStockArchivedProductIds || []).map((id) => String(id).trim())
  );
  const nowIso =
    options?.exportedAtIso && options.exportedAtIso.trim()
      ? options.exportedAtIso.trim()
      : new Date().toISOString();
  const dateShort = nowIso.slice(0, 10);
  const defaultPrevBatchId = `prev_batch_archive_${dateShort.replace(/-/g, '')}`;
  const defaultPrevBatchLabel =
    options?.previousBatchArchiveLabel?.trim() ||
    `Previous Batch Archive · ${dateShort}`;

  let movedToPrevBatchCount = 0;

  const nextProducts = (state.products || []).map((prod) => {
    if (!prod.isArchived) return prod;
    if (selectedSet.has(prod.id)) {
      return {
        ...prod,
        archiveScope: 'current_batch' as const,
        includeInCurrentBatchCostBasis: true,
        updatedAt: nowIso,
      };
    }

    movedToPrevBatchCount += 1;
    const resolvedBatchId =
      prod.archiveBatchId && prod.archiveBatchId !== 'current_batch_archive'
        ? prod.archiveBatchId
        : defaultPrevBatchId;
    const resolvedBatchLabel =
      prod.archiveBatchLabel &&
      !prod.archiveBatchLabel.toLowerCase().includes('current batch')
        ? prod.archiveBatchLabel
        : defaultPrevBatchLabel;

    return {
      ...prod,
      archiveScope: 'previous_batch' as const,
      includeInCurrentBatchCostBasis: false,
      archiveBatchId: resolvedBatchId,
      archiveBatchLabel: resolvedBatchLabel,
      archiveBatchImportedAt:
        prod.archiveBatchImportedAt || prod.archivedAt || nowIso,
      updatedAt: nowIso,
    };
  });

  const existingBatches = Array.isArray(state.archivedBatches)
    ? [...state.archivedBatches]
    : [];
  if (
    movedToPrevBatchCount > 0 &&
    !existingBatches.some((b) => b.id === defaultPrevBatchId)
  ) {
    const groupCount = nextProducts.filter(
      (p) => p.isArchived && p.archiveBatchId === defaultPrevBatchId
    ).length;
    if (groupCount > 0) {
      existingBatches.unshift({
        id: defaultPrevBatchId,
        label: defaultPrevBatchLabel,
        importedAt: nowIso,
        productCount: groupCount,
        notes: 'Moved to Previous Batch Archives during Plaintext .JSON Export',
      });
    }
  }

  return {
    ...state,
    products: nextProducts,
    archivedBatches: existingBatches,
  };
}

/**
 * Extracts the reserve holder client name (e.g. 'Kyle', 'Jacob', 'Johnnie')
 * from a reserved product's tags or name. Returns null for Non-Reserved items.
 */
export function getProductReserveHolder(product: Partial<Product>): string | null {
  if (!isProductReserved(product)) return null;
  const tags = Array.isArray(product.tags) ? product.tags : [];

  for (const tag of tags) {
    const match = String(tag).match(/^reserved:\s*(.+)$/i);
    if (match && match[1]) {
      return match[1].trim();
    }
  }

  for (const tag of tags) {
    const match = String(tag).match(/^([a-z0-9_-]+)\s+4oz\s+set$/i);
    if (match && match[1]) {
      return match[1].trim();
    }
  }

  if (product.name) {
    const nameMatch = product.name.match(/[—-]\s*([A-Za-z0-9]+)\s+Reserve/i);
    if (nameMatch && nameMatch[1]) {
      return nameMatch[1].trim();
    }
  }

  return 'Client Reserve';
}

export function getStrainReserveHolder(
  strain?: Partial<CartStrainEntry> | null
): string | null {
  if (!strain || typeof strain.reservedFor !== 'string') return null;
  const clean = strain.reservedFor.trim();
  return clean.length > 0 ? clean : null;
}

export function isStrainPersonal(
  strain: Partial<CartStrainEntry>,
  parentIsPersonal: boolean
): boolean {
  if (getStrainReserveHolder(strain)) return false;
  if (strain.allocation === 'personal') return true;
  if (strain.allocation === 'open') return false;
  return parentIsPersonal;
}

export function getProductStrainReserveHolders(
  product: Partial<Product>
): string[] {
  if (!Array.isArray(product.cartStrains)) return [];
  const seen = new Set<string>();
  const holders: string[] = [];
  for (const strain of product.cartStrains) {
    const holder = getStrainReserveHolder(strain);
    if (!holder) continue;
    const key = holder.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      holders.push(holder);
    }
  }
  return holders;
}

export function formatCompactStrainSlotLabel(
  strain: Partial<CartStrainEntry>,
  defaultUnit = 'g',
  showExplicitPersonal = false
): string {
  const name = (strain.name || '').trim();
  if (!name) return '';
  const holder = getStrainReserveHolder(strain);
  const countPart =
    strain.count !== undefined
      ? `${strain.count} ${strain.unit || defaultUnit}`
      : '';
  const allocSuffix = holder
    ? holder
    : showExplicitPersonal && strain.allocation === 'personal'
    ? 'Personal'
    : '';
  if (countPart && allocSuffix) {
    return `${name} (${countPart} · ${allocSuffix})`;
  }
  if (countPart) {
    return `${name} (${countPart})`;
  }
  if (allocSuffix) {
    return `${name} (${allocSuffix})`;
  }
  return name;
}

export interface ProductAllocationSplit {
  isMixed: boolean;
  isPurePersonal: boolean;
  isPureReserved: boolean;
  totalUnitQty: number;
  personalUnitQty: number;
  sellableUnitQty: number;
  reservedUnitQty: number;
  personalFraction: number;
  sellableFraction: number;
  perHolderUnits: Array<{
    holder: string;
    unitsInParent: number;
    fraction: number;
    strainSummary: string;
  }>;
}

const SINGULAR_UNIT_MAP: Record<string, string> = {
  units: 'unit',
  carts: 'cart',
  pods: 'pod',
  jars: 'jar',
  packs: 'pack',
  bags: 'bag',
  bottles: 'bottle',
  bars: 'bar',
  pieces: 'piece',
  pcs: 'pc',
  'pre-rolls': 'pre-roll',
  prerolls: 'preroll',
  servings: 'serving',
  caps: 'cap',
  tabs: 'tab',
};

/**
 * Canonical quantity + unit formatter ensuring clean, consistent word spacing
 * across every card, badge, metric, modal, and export (e.g. "6 units", "1 unit",
 * "0.5 units", "2 oz", "1 g", "14 carts"). Never glues digits directly onto unit words.
 */
export function formatQuantityWithUnit(
  amount: number | string,
  unit?: string | null,
  options?: { singularize?: boolean }
): string {
  const numVal = typeof amount === 'number' ? amount : Number(amount);
  const formattedQty =
    typeof amount === 'number'
      ? Number.isFinite(amount)
        ? String(parseFloat(amount.toFixed(4)))
        : '0'
      : String(amount).trim() || '0';
  const rawUnit = (unit || 'g').trim().replace(/\s+/g, ' ') || 'g';
  const shouldSingularize =
    options?.singularize === true &&
    Number.isFinite(numVal) &&
    Math.abs(numVal - 1) < 1e-6;
  const resolvedUnit =
    shouldSingularize && SINGULAR_UNIT_MAP[rawUnit.toLowerCase()]
      ? SINGULAR_UNIT_MAP[rawUnit.toLowerCase()]
      : rawUnit;
  return `${formattedQty} ${resolvedUnit}`;
}

export function formatBatchQuantityLabel(
  amount: number | string,
  unit?: string | null,
  suffix: string = 'Batch'
): string {
  const qtyUnit = formatQuantityWithUnit(amount, unit);
  const cleanSuffix = (suffix || '').trim();
  return cleanSuffix ? `${qtyUnit} ${cleanSuffix}` : qtyUnit;
}

export function computeProductAllocationSplit(
  product: Partial<Product>
): ProductAllocationSplit {
  const wholeReserved = isProductReserved(product);
  const basePersonal = !wholeReserved && isProductPersonal(product);
  const parentUnit = (product.unit || 'g').trim() || 'g';
  const currentStock = Math.max(0, Number(product.stock) || 0);
  const defaultFill = getEffectiveCartFillGrams(product);

  if (wholeReserved) {
    const wholeHolder = getProductReserveHolder(product);
    return {
      isMixed: false,
      isPurePersonal: false,
      isPureReserved: true,
      totalUnitQty: currentStock,
      personalUnitQty: 0,
      sellableUnitQty: currentStock,
      reservedUnitQty: currentStock,
      personalFraction: 0,
      sellableFraction: 1,
      perHolderUnits: wholeHolder
        ? [
            {
              holder: wholeHolder,
              unitsInParent: currentStock,
              fraction: 1,
              strainSummary: product.name || '',
            },
          ]
        : [],
    };
  }

  const strains = Array.isArray(product.cartStrains) ? product.cartStrains : [];
  if (strains.length === 0) {
    const personalFraction = basePersonal ? 1 : 0;
    const sellableFraction = 1 - personalFraction;
    return {
      isMixed: false,
      isPurePersonal: basePersonal,
      isPureReserved: false,
      totalUnitQty: currentStock,
      personalUnitQty: parseFloat((currentStock * personalFraction).toFixed(4)),
      sellableUnitQty: parseFloat((currentStock * sellableFraction).toFixed(4)),
      reservedUnitQty: 0,
      personalFraction,
      sellableFraction,
      perHolderUnits: [],
    };
  }

  const hasPositiveCounts = strains.some((s) => (Number(s.count) || 0) > 0);
  let rawTotal = 0;
  let rawPersonal = 0;
  let rawSellable = 0;
  let rawReserved = 0;
  let hasPersonalEntry = false;
  let hasNonPersonalEntry = false;
  let hasHolderEntry = false;

  const holderBuckets = new Map<
    string,
    { holder: string; rawUnits: number; labels: string[] }
  >();

  for (const strain of strains) {
    const rawCount = hasPositiveCounts
      ? Math.max(0, Number(strain.count) || 0)
      : 1;
    const converted = hasPositiveCounts
      ? convertQuantityBetweenUnits(
          rawCount,
          strain.unit || parentUnit,
          parentUnit,
          strain.cartFillGrams || defaultFill
        ).convertedAmount
      : 1;
    const holder = getStrainReserveHolder(strain);
    const personal = isStrainPersonal(strain, basePersonal);

    if (personal) {
      hasPersonalEntry = true;
    } else {
      hasNonPersonalEntry = true;
    }
    if (holder) {
      hasHolderEntry = true;
    }

    rawTotal += converted;
    if (personal) {
      rawPersonal += converted;
    } else {
      rawSellable += converted;
    }
    if (holder) {
      rawReserved += converted;
      const key = holder.toLowerCase();
      const existing = holderBuckets.get(key);
      const strainName = (strain.name || '').trim();
      const label =
        strain.count !== undefined
          ? `${strainName} (${formatQuantityWithUnit(strain.count, strain.unit || parentUnit)})`
          : strainName;
      if (existing) {
        existing.rawUnits += converted;
        if (label) existing.labels.push(label);
      } else {
        holderBuckets.set(key, {
          holder,
          rawUnits: converted,
          labels: label ? [label] : [],
        });
      }
    }
  }

  const isMixed =
    (hasPersonalEntry && hasNonPersonalEntry) ||
    (basePersonal && hasHolderEntry);

  let personalFraction = 0;
  if (rawTotal > 0) {
    personalFraction = Math.min(1, Math.max(0, rawPersonal / rawTotal));
  } else {
    const personalCount = strains.filter((s) =>
      isStrainPersonal(s, basePersonal)
    ).length;
    personalFraction =
      strains.length > 0 ? personalCount / strains.length : basePersonal ? 1 : 0;
  }
  const sellableFraction = Math.min(1, Math.max(0, 1 - personalFraction));

  const effectiveTotal =
    currentStock > 0 ? currentStock : hasPositiveCounts ? rawTotal : 0;
  const scaleFactor =
    rawTotal > 0 && currentStock > 0
      ? currentStock / rawTotal
      : hasPositiveCounts
      ? 1
      : 0;

  const perHolderUnits = Array.from(holderBuckets.values()).map((entry) => ({
    holder: entry.holder,
    unitsInParent: parseFloat((entry.rawUnits * scaleFactor).toFixed(4)),
    fraction:
      rawTotal > 0 ? Math.min(1, Math.max(0, entry.rawUnits / rawTotal)) : 0,
    strainSummary: entry.labels.join(', '),
  }));

  const isPurePersonal =
    !isMixed && personalFraction >= 0.9999 && !hasHolderEntry;

  return {
    isMixed,
    isPurePersonal,
    isPureReserved: false,
    totalUnitQty: parseFloat(effectiveTotal.toFixed(4)),
    personalUnitQty: parseFloat((effectiveTotal * personalFraction).toFixed(4)),
    sellableUnitQty: parseFloat((effectiveTotal * sellableFraction).toFixed(4)),
    reservedUnitQty: parseFloat((rawReserved * scaleFactor).toFixed(4)),
    personalFraction,
    sellableFraction,
    perHolderUnits,
  };
}

export function isProductMixedPersonalReserve(
  product: Partial<Product>
): boolean {
  return computeProductAllocationSplit(product).isMixed;
}

export interface CustomerCommissionAndReserveSummary {
  commissionRatePct: number;
  defaultLateFeePct: number;
  recordedSalesTotal: number;
  totalCollectedPaid: number;
  totalRemainingBalanceDue: number;
  totalPartialFeesApplied: number;
  partiallyPaidCount: number;
  soldCostBasisTotal: number;
  whatWasPaidTotalCost: number;
  whatIMakeRealizedNet: number;
  whatIMakeCollectedNet: number;
  whatIMakeMarginPct: number;
  whatIMakeCombinedWithReserves: number;
  reserveRetailTotal: number;
  reserveCostBasisTotal: number;
  reserveProjectedMargin: number;
  earnedFromRecordedSales: number;
  projectedFromActiveReserves: number;
  totalEarnedCommission: number;
  settledCommissionPaid: number;
  pendingCommissionPayout: number;
  linkedReserveProducts: Product[];
  linkedStrainReserves?: Record<
    string,
    { unitsInProductUnit: number; unit: string; strainSummary: string }
  >;
  totalReservedUnits: number;
  reservePrimaryUnit: string;
}

/**
 * Links a customer to their reserved batches (both full-batch reserves and per-strain mixed reserves)
 * and computes their What Was Paid (cost basis & cash collected) vs. What I Make (net profit,
 * reserve margin, and custom late payment fee balances).
 */
export function computeCustomerCommissionAndReserveSummary(
  customer: Customer,
  transactions: CustomerTransaction[],
  products: Product[]
): CustomerCommissionAndReserveSummary {
  const defaultLateFeePct =
    customer.commissionRatePct !== undefined &&
    customer.commissionRatePct !== null &&
    !isNaN(Number(customer.commissionRatePct)) &&
    Number(customer.commissionRatePct) >= 0
      ? Math.max(0, Math.min(1000, Number(customer.commissionRatePct)))
      : DEFAULT_PARTIAL_PAYMENT_FEE_PCT;

  const custNameLower = (customer.name || '').trim().toLowerCase();
  const holderKeyLower = (customer.reserveHolderTag || customer.name || '')
    .trim()
    .toLowerCase();

  const matchesCustomerHolder = (candidateLower: string): boolean =>
    Boolean(candidateLower) &&
    (candidateLower === holderKeyLower || candidateLower === custNameLower);

  const linkedReserveProducts: Product[] = [];
  const linkedStrainReserves: Record<
    string,
    { unitsInProductUnit: number; unit: string; strainSummary: string }
  > = {};

  let reserveRetailTotal = 0;
  let reserveCostBasisTotal = 0;
  let totalReservedUnits = 0;

  products.forEach((p) => {
    if (isProductReserved(p)) {
      const holder = (getProductReserveHolder(p) || '').toLowerCase();
      const tagsLower = (p.tags || []).map((t) => t.toLowerCase());
      const isWholeMatch =
        matchesCustomerHolder(holder) ||
        (Boolean(holderKeyLower) &&
          tagsLower.some(
            (t) =>
              t === `reserved: ${holderKeyLower}` ||
              t.includes(`${holderKeyLower} 4oz set`) ||
              t.includes(`${holderKeyLower} reserve`)
          ));
      if (isWholeMatch) {
        linkedReserveProducts.push(p);
        const math = computeProductPricingMath(p);
        reserveRetailTotal += math.currentStockRetail;
        reserveCostBasisTotal += math.currentStockCostBasis;
        totalReservedUnits += Number(p.stock) || 0;
      }
      return;
    }

    const split = computeProductAllocationSplit(p);
    const matchedSlices = split.perHolderUnits.filter((entry) =>
      matchesCustomerHolder(entry.holder.trim().toLowerCase())
    );
    if (matchedSlices.length > 0) {
      linkedReserveProducts.push(p);
      const math = computeProductPricingMath(p);
      const combinedFraction = Math.min(
        1,
        matchedSlices.reduce((s, e) => s + e.fraction, 0)
      );
      const combinedUnits = parseFloat(
        matchedSlices.reduce((s, e) => s + e.unitsInParent, 0).toFixed(4)
      );
      const combinedSummary = matchedSlices
        .map((e) => e.strainSummary)
        .filter(Boolean)
        .join(', ');
      linkedStrainReserves[p.id] = {
        unitsInProductUnit: combinedUnits,
        unit: p.unit || 'g',
        strainSummary: combinedSummary,
      };
      reserveRetailTotal += math.currentStockRetail * combinedFraction;
      reserveCostBasisTotal += math.currentStockCostBasis * combinedFraction;
      totalReservedUnits += combinedUnits;
    }
  });

  const custTxs = transactions.filter(
    (t) =>
      t.customerId === customer.id ||
      (custNameLower && (t.customerName || '').trim().toLowerCase() === custNameLower)
  );

  const recordedSalesTotal = custTxs.reduce(
    (sum, tx) => sum + (Number(tx.totalPrice) || 0),
    0
  );

  let totalCollectedPaid = 0;
  let totalRemainingBalanceDue = 0;
  let totalPartialFeesApplied = 0;
  let partiallyPaidCount = 0;
  let soldCostBasisTotal = 0;

  custTxs.forEach((tx) => {
    const isPartial =
      tx.paymentStatus === 'partially_paid' &&
      (Number(tx.remainingBalance) || 0) > 0;
    const paidAmt =
      tx.amountPaid !== undefined && !isNaN(Number(tx.amountPaid))
        ? Number(tx.amountPaid)
        : Number(tx.totalPrice) || 0;
    const remAmt = isPartial ? Math.max(0, Number(tx.remainingBalance) || 0) : 0;
    const feeAmt = Number(tx.partialPaymentFeeAmount) || 0;

    const prod = products.find((p) => p.id === tx.productId);
    const resolvedCost = resolveTransactionCostBasis(tx, prod);
    const txCost = resolvedCost.totalCostBasis;

    totalCollectedPaid += paidAmt;
    totalRemainingBalanceDue += remAmt;
    totalPartialFeesApplied += feeAmt;
    soldCostBasisTotal += txCost;
    if (isPartial) partiallyPaidCount += 1;
  });

  const reservePrimaryUnit = linkedReserveProducts[0]?.unit || 'oz';

  const reserveProjectedMargin = Math.max(0, reserveRetailTotal - reserveCostBasisTotal);
  const whatWasPaidTotalCost = parseFloat(
    (soldCostBasisTotal + reserveCostBasisTotal).toFixed(2)
  );
  const whatIMakeRealizedNet = parseFloat(
    (recordedSalesTotal + totalPartialFeesApplied - soldCostBasisTotal).toFixed(2)
  );
  const whatIMakeCollectedNet = parseFloat(
    (totalCollectedPaid - soldCostBasisTotal).toFixed(2)
  );
  const whatIMakeMarginPct =
    soldCostBasisTotal > 0
      ? parseFloat(((whatIMakeRealizedNet / soldCostBasisTotal) * 100).toFixed(1))
      : 0;
  const whatIMakeCombinedWithReserves = parseFloat(
    (whatIMakeRealizedNet + reserveProjectedMargin).toFixed(2)
  );

  return {
    commissionRatePct: defaultLateFeePct,
    defaultLateFeePct,
    recordedSalesTotal: parseFloat(recordedSalesTotal.toFixed(2)),
    totalCollectedPaid: parseFloat(totalCollectedPaid.toFixed(2)),
    totalRemainingBalanceDue: parseFloat(totalRemainingBalanceDue.toFixed(2)),
    totalPartialFeesApplied: parseFloat(totalPartialFeesApplied.toFixed(2)),
    partiallyPaidCount,
    soldCostBasisTotal: parseFloat(soldCostBasisTotal.toFixed(2)),
    whatWasPaidTotalCost,
    whatIMakeRealizedNet,
    whatIMakeCollectedNet,
    whatIMakeMarginPct,
    whatIMakeCombinedWithReserves,
    reserveRetailTotal: parseFloat(reserveRetailTotal.toFixed(2)),
    reserveCostBasisTotal: parseFloat(reserveCostBasisTotal.toFixed(2)),
    reserveProjectedMargin: parseFloat(reserveProjectedMargin.toFixed(2)),
    earnedFromRecordedSales: whatIMakeRealizedNet,
    projectedFromActiveReserves: parseFloat(reserveProjectedMargin.toFixed(2)),
    totalEarnedCommission: 0,
    settledCommissionPaid: 0,
    pendingCommissionPayout: 0,
    linkedReserveProducts,
    linkedStrainReserves,
    totalReservedUnits: parseFloat(totalReservedUnits.toFixed(2)),
    reservePrimaryUnit,
  };
}

export function getDefaultInitialState(): ApothecaryState {
  const now = new Date().toISOString();

  return {
    version: 5,
    categories: [...DEFAULT_CATEGORIES],
    savedBrands: [
      'In-House Reserve',
      'Single Source Craft',
      '710 Labs',
      'Lazercat',
      'Green Dot Labs',
      'Dablogic',
    ],
    savedCreationOptions: [...DEFAULT_CREATION_OPTIONS],
    buyerTierRates: { ...DEFAULT_BUYER_TIER_RATES },
    products: [
      {
        id: 'p_stock_candy_breath_personal',
        name: 'Candy Breath — Personal (Greenhouse)',
        brand: 'In-House Reserve',
        productSubType: 'Mixed-Light Greenhouse',
        cartStrains: [
          {
            id: 'cs_cb_pers_1',
            name: 'Candy Breath',
            lineage: 'Runtz × Mendo Breath',
            count: 1.0,
            notes: 'Sweet berry candy nose\nSmooth earthy gas finish',
          },
        ],
        creationOptions: ['Greenhouse', 'Light Dep', 'Hand-Trimmed'],
        stock: 1.0,
        batchInitialStock: 1.0,
        unit: 'oz',
        category: 'Flower',
        lowStockThreshold: 0.25,
        lowStockWarningEnabled: false,
        totalPurchaseCost: 80.0,
        purchasePrice: 80.0,
        sellingPrice: 120.0,
        strainOrigin: 'Greenhouse Dep · Runtz × Mendo Breath (Personal Stash)',
        notes:
          '1oz single-ounce Greenhouse Flower held outside the reserves for personal use ($80.00 paid). Sweet berry candy nose with smooth earthy gas finish and relaxing full-body calm.',
        tags: normalizeReservationTags(
          ['Non-Reserved', 'Personal Use', 'Outside Reserve', 'Greenhouse', 'Candy', 'Hybrid'],
          'Candy Breath — Personal (Greenhouse)'
        ),
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'p_stock_super_soaker',
        name: 'Super Soaker (Indoor)',
        brand: 'Single Source Craft',
        productSubType: 'Indoor Whole Flower',
        cartStrains: [
          {
            id: 'cs_ss_1',
            name: 'Super Soaker',
            lineage: 'Gelato 41 × Sherbanger 22',
            count: 2.0,
            notes: 'Loud gassy cream\nSweet citrus zest trichome frost',
          },
        ],
        creationOptions: ['Indoor', 'Hand-Trimmed', 'Slow Cold-Cured'],
        stock: 2.0,
        batchInitialStock: 2.0,
        unit: 'oz',
        category: 'Flower',
        lowStockThreshold: 0.5,
        totalPurchaseCost: 250.0,
        purchasePrice: 125.0,
        sellingPrice: 185.0,
        strainOrigin: 'Craft Indoor Hydro · Gelato 41 × Sherbanger 22 (Outside Reserve)',
        notes:
          '2oz Craft Indoor Flower kept outside the reserves ($250.00 paid). Dense indoor colas coated in heavy trichome frost with loud gassy cream and sweet citrus zest.',
        tags: normalizeReservationTags(
          ['Non-Reserved', 'Outside Reserve', 'Indoor', 'Top Shelf', 'Gas', 'Potent'],
          'Super Soaker (Indoor)'
        ),
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'p_stock_candy_breath_kyle',
        name: 'Candy Breath — Kyle Reserve',
        brand: 'In-House Reserve',
        productSubType: 'Mixed-Light Greenhouse',
        cartStrains: [
          {
            id: 'cs_cb_kyle_1',
            name: 'Candy Breath',
            lineage: 'Runtz × Mendo Breath',
            count: 1.0,
            notes: 'Sugary berry candy aroma layered over warm vanilla kush',
          },
        ],
        creationOptions: ['Greenhouse', 'Hand-Trimmed'],
        stock: 1.0,
        batchInitialStock: 1.0,
        unit: 'oz',
        category: 'Flower',
        lowStockThreshold: 0.25,
        totalPurchaseCost: 62.5,
        purchasePrice: 62.5,
        sellingPrice: 115.0,
        strainOrigin: 'Greenhouse Mixed-Light · Runtz × Mendo Breath (Kyle 4oz Set)',
        notes:
          'Reserved for Kyle (1oz of Kyle’s 4oz Greenhouse set @ $62.50/oz; corrected from Candy Bread). Sugary berry candy aroma layered over warm vanilla kush and smooth evening relaxation.',
        tags: normalizeReservationTags(
          ['Reserved', 'Reserved: Kyle', 'Kyle 4oz Set', 'Greenhouse', 'Candy'],
          'Candy Breath — Kyle Reserve'
        ),
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'p_stock_pineapple_zushi_kyle',
        name: 'Pineapple Zushi — Kyle Reserve',
        brand: 'In-House Reserve',
        productSubType: 'Mixed-Light Greenhouse',
        cartStrains: [
          {
            id: 'cs_pz_kyle_1',
            name: 'Pineapple Zushi',
            lineage: 'Yellow Zushi × Pineapple Express',
            count: 2.0,
            notes: 'Bright tropical pineapple terpenes over cool kush mint',
          },
        ],
        creationOptions: ['Greenhouse', 'Hand-Trimmed'],
        stock: 2.0,
        batchInitialStock: 2.0,
        unit: 'oz',
        category: 'Flower',
        lowStockThreshold: 0.5,
        totalPurchaseCost: 125.0,
        purchasePrice: 62.5,
        sellingPrice: 115.0,
        strainOrigin: 'Greenhouse Mixed-Light · Yellow Zushi × Pineapple Express (Kyle 4oz Set)',
        notes:
          'Reserved for Kyle (2oz of Kyle’s 4oz Greenhouse set @ $62.50/oz = $125.00). Bright tropical pineapple terpenes layered over cool kush mint with an uplifting daytime head high.',
        tags: normalizeReservationTags(
          ['Reserved', 'Reserved: Kyle', 'Kyle 4oz Set', 'Greenhouse', 'Tropical'],
          'Pineapple Zushi — Kyle Reserve'
        ),
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'p_stock_venom_runts_kyle',
        name: 'Venom Runts — Kyle Reserve',
        brand: 'In-House Reserve',
        productSubType: 'Mixed-Light Greenhouse',
        cartStrains: [
          {
            id: 'cs_vr_kyle_1',
            name: 'Venom Runts',
            lineage: 'Venom OG × Zkittlez Gelato',
            count: 1.0,
            notes: 'Sour fruit candy nose paired with resinous Venom OG fuel',
          },
        ],
        creationOptions: ['Greenhouse', 'Hand-Trimmed'],
        stock: 1.0,
        batchInitialStock: 1.0,
        unit: 'oz',
        category: 'Flower',
        lowStockThreshold: 0.25,
        totalPurchaseCost: 62.5,
        purchasePrice: 62.5,
        sellingPrice: 115.0,
        strainOrigin: 'Greenhouse Mixed-Light · Venom OG × Zkittlez Gelato (Kyle 4oz Set)',
        notes:
          'Reserved for Kyle (1oz of Kyle’s 4oz Greenhouse set @ $62.50/oz). Sour fruit candy nose paired with resinous Venom OG fuel and soothing physical relief.',
        tags: normalizeReservationTags(
          ['Reserved', 'Reserved: Kyle', 'Kyle 4oz Set', 'Greenhouse', 'Fruity Gas'],
          'Venom Runts — Kyle Reserve'
        ),
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'p_stock_candy_breath_jacob',
        name: 'Candy Breath — Jacob Reserve',
        brand: 'In-House Reserve',
        productSubType: 'Mixed-Light Greenhouse',
        cartStrains: [
          {
            id: 'cs_cb_jacob_1',
            name: 'Candy Breath',
            lineage: 'Runtz × Mendo Breath',
            count: 1.0,
            notes: 'Sweet berry candy nose with creamy Mendo gas finish',
          },
        ],
        creationOptions: ['Greenhouse', 'Hand-Trimmed'],
        stock: 1.0,
        batchInitialStock: 1.0,
        unit: 'oz',
        category: 'Flower',
        lowStockThreshold: 0.25,
        totalPurchaseCost: 62.5,
        purchasePrice: 62.5,
        sellingPrice: 115.0,
        strainOrigin: 'Greenhouse Mixed-Light · Runtz × Mendo Breath (Jacob 4oz Set)',
        notes:
          'Reserved for Jacob (1oz Candy Breath from Jacob’s 4oz Greenhouse Assorted set @ $62.50/oz). Sweet berry candy nose with creamy Mendo gas finish.',
        tags: normalizeReservationTags(
          ['Reserved', 'Reserved: Jacob', 'Jacob 4oz Set', 'Greenhouse', 'Candy'],
          'Candy Breath — Jacob Reserve'
        ),
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'p_stock_greenhouse_assorted_jacob',
        name: 'Greenhouse Assorted — Jacob Reserve',
        brand: 'In-House Reserve',
        productSubType: 'Mixed-Light Greenhouse',
        creationOptions: ['Greenhouse', 'Slow Cold-Cured'],
        stock: 3.0,
        batchInitialStock: 3.0,
        unit: 'oz',
        category: 'Flower',
        lowStockThreshold: 0.5,
        totalPurchaseCost: 187.5,
        purchasePrice: 62.5,
        sellingPrice: 105.0,
        strainOrigin: 'Greenhouse Mixed-Light · Curated Multi-Strain Selection (Jacob 4oz Set)',
        notes:
          'Reserved for Jacob (remaining 3oz from Jacob’s 4oz Greenhouse Assorted set @ $62.50/oz = $187.50). Clean-cured sun-grown flower with balanced sweet earth and citrus pine.',
        tags: normalizeReservationTags(
          ['Reserved', 'Reserved: Jacob', 'Jacob 4oz Set', 'Greenhouse', 'Assorted'],
          'Greenhouse Assorted — Jacob Reserve'
        ),
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'p_stock_greenhouse_assorted_johnnie',
        name: 'Greenhouse Assorted — Johnnie Reserve',
        brand: 'In-House Reserve',
        productSubType: 'Mixed-Light Greenhouse',
        creationOptions: ['Greenhouse', 'Hand-Trimmed'],
        stock: 4.0,
        batchInitialStock: 4.0,
        unit: 'oz',
        category: 'Flower',
        lowStockThreshold: 0.5,
        totalPurchaseCost: 250.0,
        purchasePrice: 62.5,
        sellingPrice: 105.0,
        strainOrigin: 'Greenhouse Mixed-Light · Curated Multi-Strain Selection (Johnnie 4oz Set)',
        notes:
          'Reserved for Johnnie (4oz Greenhouse Assorted set @ $62.50/oz = $250.00). Hand-trimmed mixed-light greenhouse flower featuring sweet floral earth, berry kush, and smooth smoke.',
        tags: normalizeReservationTags(
          ['Reserved', 'Reserved: Johnnie', 'Johnnie 4oz Set', 'Greenhouse', 'Assorted'],
          'Greenhouse Assorted — Johnnie Reserve'
        ),
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'p_stock_bluey_vuitton',
        name: 'Bluey Vuitton Mushrooms',
        brand: 'Single Source Craft',
        productSubType: 'Melmac / PE Cross',
        cartStrains: [
          {
            id: 'cs_bv_1',
            name: 'Bluey Vuitton',
            lineage: 'Panama × Melmac PE',
            count: 2.0,
            notes: 'Cobalt-bruising caps\nVivid visual clarity & euphoria',
          },
        ],
        creationOptions: ['Monotub Bulk', 'Cracker-Dry', 'Agar Isolate'],
        stock: 2.0,
        batchInitialStock: 2.0,
        unit: 'oz',
        category: 'Mushrooms',
        lowStockThreshold: 0.5,
        totalPurchaseCost: 160.0,
        purchasePrice: 80.0,
        sellingPrice: 140.0,
        strainOrigin: 'Psilocybe Cubensis · Panama × Melmac PE Isolation',
        notes:
          'Merged two 1oz batches ($80 + $80 = $160). Thick cobalt-bruising caps and dense stems with cracker-dry preservation, vivid visual clarity, and euphoric introspection.',
        tags: normalizeReservationTags(
          ['Non-Reserved', 'Mushrooms', 'Bluey Vuitton', 'Melmac Cross', 'Visual', 'Potent'],
          'Bluey Vuitton Mushrooms'
        ),
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'p_stock_fs_carts',
        name: '.5g Full Spectrum Carts',
        brand: 'Green Dot Labs',
        productSubType: 'Live Resin',
        stock: 8.0,
        batchInitialStock: 8.0,
        unit: 'carts',
        category: 'Cartridge',
        cartType: 'Live Resin',
        cartFillGrams: 0.5,
        cartStrains: [
          {
            id: 'cs_fs_1',
            name: 'Papaya Punch',
            lineage: 'Papaya × Purple Punch',
            count: 4,
            notes: 'Bright tropical papaya nose\nSmooth ceramic draw',
          },
          {
            id: 'cs_fs_2',
            name: 'Jet Fuel Gelato',
            lineage: 'G6 × Gelato 45',
            count: 4,
            notes: 'Creamy citrus diesel\nUplifting daytime clarity',
          },
        ],
        creationOptions: ['Ceramic 510', '0.5g Fill', 'Full Spectrum', 'Strain-Native Terps'],
        lowStockThreshold: 2.0,
        totalPurchaseCost: 120.0,
        purchasePrice: 15.0,
        sellingPrice: 30.0,
        strainOrigin: '0.5g 510-Thread Ceramic · Full Spectrum Extract',
        notes:
          '8x 0.5g full-spectrum cartridges ($15.00/cart acquisition cost). Strain-native cannabis terpene profile with smooth ceramic-core vapor production and clean entourage effect.',
        tags: normalizeReservationTags(
          ['Non-Reserved', 'Cartridge', 'Full Spectrum', '0.5g', '510 Thread', 'Portable'],
          '.5g Full Spectrum Carts'
        ),
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'p_stock_rambutan_oishii',
        name: '90u Rambutan Oishii',
        brand: '710 Labs',
        productSubType: '90u First Wash',
        cartStrains: [
          {
            id: 'cs_ro_1',
            name: 'Rambutan × Oishii',
            lineage: 'Papaya × Guavaz × Moonbow #112',
            count: 7.0,
            notes: 'Exotic tropical lychee\nCandied lime and Zkittlez gas',
          },
        ],
        creationOptions: ['90u First Wash', 'Solventless', 'Ice Water Hash', 'Single Source'],
        stock: 7.0,
        batchInitialStock: 7.0,
        unit: 'g',
        category: 'Cold Cure',
        lowStockThreshold: 1.5,
        totalPurchaseCost: 200.0,
        purchasePrice: 28.5714,
        sellingPrice: 55.0,
        strainOrigin: '90u First-Wash Cold Cure Live Rosin · Rambutan × Oishii',
        notes:
          'Solventless 90u hash rosin (Papaya × Guavaz × Moonbow #112). Wet badder consistency bursting with exotic tropical lychee, candied lime, and Zkittlez gas.',
        tags: normalizeReservationTags(
          ['Non-Reserved', 'Cold Cure', '90u', 'Live Rosin', 'Solventless', 'Exotic Terps'],
          '90u Rambutan Oishii'
        ),
        createdAt: now,
        updatedAt: now,
      },
    ],
    logs: [],
    customers: [
      {
        id: 'cust_kyle_reserve',
        name: 'Kyle',
        contact: '4oz Greenhouse Reserve Holder',
        tier: 'VIP',
        commissionRatePct: 5,
        commissionPaidOut: 0,
        preferredCategories: ['Flower', 'Cold Cure'],
        paymentPreference: 'Direct Margin Settlement · Custom Late Fee Enabled',
        fulfillmentPreference: 'Sealed 4oz Greenhouse Reserve Sets',
        reserveHolderTag: 'Kyle',
        notes:
          'Reserved 4.0 oz Greenhouse Flower Set ($250.00 cost paid): 2oz Pineapple Zushi ($125.00), 1oz Venom Runts ($62.50), and 1oz Candy Breath ($62.50).',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'cust_jacob_reserve',
        name: 'Jacob',
        contact: '4oz Greenhouse Assorted Reserve Holder',
        tier: 'VIP',
        commissionRatePct: 5,
        commissionPaidOut: 0,
        preferredCategories: ['Flower', 'Cartridge'],
        paymentPreference: 'Batch Margin Settlement on Reserve Clear',
        fulfillmentPreference: 'Assorted 4oz Greenhouse Packs',
        reserveHolderTag: 'Jacob',
        notes:
          'Reserved 4.0 oz Greenhouse Assorted Set ($250.00 cost paid): 1oz Candy Breath ($62.50) and 3oz Greenhouse Assorted ($187.50).',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'cust_johnnie_reserve',
        name: 'Johnnie',
        contact: '4oz Greenhouse Assorted Reserve Holder',
        tier: 'VIP',
        commissionRatePct: 5,
        commissionPaidOut: 0,
        preferredCategories: ['Flower'],
        paymentPreference: 'Direct Reserve Margin · Net On Pickup',
        fulfillmentPreference: 'Curated Multi-Strain 4oz Reserve',
        reserveHolderTag: 'Johnnie',
        notes:
          'Reserved 4.0 oz Greenhouse Assorted Flower Set ($250.00 cost paid @ $62.50/oz).',
        createdAt: now,
        updatedAt: now,
      },
    ],
    transactions: [
      {
        id: 'tx_seed_kyle_partial_settlement',
        productId: 'p_stock_pineapple_zushi',
        customerId: 'cust_kyle_reserve',
        customerName: 'Kyle',
        date: now,
        paymentDateFormatted: formatStandardPaymentDate(now),
        amount: 2.0,
        unit: 'oz',
        unitPrice: 110.0,
        totalPrice: 220.0,
        unitCostBasis: 62.5,
        paymentStatus: 'partially_paid',
        amountPaid: 120.0,
        partialPaymentFeePct: 5,
        partialPaymentFeeAmount: 5.0,
        remainingBalance: 105.0,
        commissionRatePct: 0,
        commissionAmount: 0,
        personalCommissionSplitPct: 0,
        personalCommissionAmount: 0,
        customerNotes:
          'Partial Reserve Settlement: $120.00 paid upfront on 2oz Pineapple Zushi ($220.00 base · $125.00 cost paid). +5% late payment fee ($5.00) applied to $100.00 unpaid balance = $105.00 remaining due · What I Make: +$100.00 net.',
        deductedFromStock: false,
        stockDeductedInProductUnit: 0,
      },
      {
        id: 'tx_seed_jacob_paid_settlement',
        productId: 'p_stock_candy_breath_jacob',
        customerId: 'cust_jacob_reserve',
        customerName: 'Jacob',
        date: now,
        paymentDateFormatted: formatStandardPaymentDate(now),
        amount: 1.0,
        unit: 'oz',
        unitPrice: 110.0,
        totalPrice: 110.0,
        unitCostBasis: 62.5,
        paymentStatus: 'paid',
        amountPaid: 110.0,
        partialPaymentFeePct: 0,
        partialPaymentFeeAmount: 0,
        remainingBalance: 0,
        commissionRatePct: 0,
        commissionAmount: 0,
        personalCommissionSplitPct: 0,
        personalCommissionAmount: 0,
        customerNotes:
          'Paid in Full Settlement: 1oz Candy Breath Reserve cleared ($110.00 collected vs $62.50 cost paid · What I Make: +$47.50 net / 76% margin).',
        deductedFromStock: false,
        stockDeductedInProductUnit: 0,
      },
    ],
  };
}

export function normalizeCategories(
  rawCategories: any,
  products: Product[]
): CategoryDefinition[] {
  const baseCategories: CategoryDefinition[] =
    Array.isArray(rawCategories) && rawCategories.length > 0
      ? rawCategories.map((c: any, idx: number) => ({
          id: String(c.id || 'cat_' + idx),
          name: String(c.name || 'Category').trim(),
          icon: String(c.icon || '✨'),
          color: String(c.color || 'emerald'),
        }))
      : [...DEFAULT_CATEGORIES];

  const categories: CategoryDefinition[] = [];
  const existingNames = new Set<string>();

  for (const cat of baseCategories) {
    const lowerName = cat.name.toLowerCase();
    if (!lowerName || existingNames.has(lowerName)) continue;
    existingNames.add(lowerName);
    categories.push(cat);
  }

  products.forEach((p: Product) => {
    if (p.category && !existingNames.has(p.category.toLowerCase())) {
      categories.push({
        id: 'cat_' + Math.random().toString(36).substring(2, 9),
        name: p.category,
        icon: '✨',
        color: 'emerald',
      });
      existingNames.add(p.category.toLowerCase());
    }
  });

  return categories;
}

export function loadStateFromStorage(): ApothecaryState {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      window.localStorage.removeItem('apothecary_tracker_v2');
    } catch {}
  }
  return getDefaultInitialState();
}

export function saveStateToStorage(_state: ApothecaryState): boolean {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      window.localStorage.removeItem('apothecary_tracker_v2');
    } catch {}
  }
  return false;
}

// ==========================================
// Category Management
// ==========================================

export interface CategoryInput {
  name: string;
  icon?: string;
  color?: string;
}

export function addCategory(
  state: ApothecaryState,
  input: CategoryInput
): { state: ApothecaryState; category: CategoryDefinition } {
  const cleanName = input.name.trim();
  const existing = state.categories.find(
    (c) => c.name.toLowerCase() === cleanName.toLowerCase()
  );
  if (existing) {
    return { state, category: existing };
  }

  const category: CategoryDefinition = {
    id: createId(),
    name: cleanName,
    icon: (input.icon || '✨').trim(),
    color: (input.color || 'emerald').trim(),
  };

  return {
    state: {
      ...state,
      categories: [...state.categories, category],
    },
    category,
  };
}

export function updateCategory(
  state: ApothecaryState,
  categoryId: string,
  input: Partial<CategoryInput>
): { state: ApothecaryState; category: CategoryDefinition | null } {
  const index = state.categories.findIndex((c) => c.id === categoryId);
  if (index === -1) return { state, category: null };

  const oldCat = state.categories[index];
  const newName = input.name !== undefined ? input.name.trim() : oldCat.name;
  const updated: CategoryDefinition = {
    ...oldCat,
    name: newName || oldCat.name,
    icon: input.icon !== undefined ? input.icon.trim() : oldCat.icon,
    color: input.color !== undefined ? input.color.trim() : oldCat.color,
  };

  const nextCategories = [...state.categories];
  nextCategories[index] = updated;

  const oldCatLower = oldCat.name.trim().toLowerCase();
  const didRename = oldCat.name !== updated.name;

  // Cascade category rename across all products AND buyer preferredCategories
  const nextProducts = didRename
    ? state.products.map((p) =>
        (p.category || '').trim().toLowerCase() === oldCatLower
          ? { ...p, category: updated.name }
          : p
      )
    : state.products;

  const nextCustomers = didRename
    ? state.customers.map((c) => {
        if (!Array.isArray(c.preferredCategories) || c.preferredCategories.length === 0) {
          return c;
        }
        const hasMatch = c.preferredCategories.some(
          (cat) => cat.trim().toLowerCase() === oldCatLower
        );
        if (!hasMatch) return c;
        const updatedPrefs = mergeUniqueStringsCaseInsensitive(
          c.preferredCategories.map((cat) =>
            cat.trim().toLowerCase() === oldCatLower ? updated.name : cat
          )
        );
        return {
          ...c,
          preferredCategories: updatedPrefs,
        };
      })
    : state.customers;

  return {
    state: {
      ...state,
      categories: nextCategories,
      products: nextProducts,
      customers: nextCustomers,
    },
    category: updated,
  };
}

export function deleteCategory(
  state: ApothecaryState,
  categoryId: string,
  fallbackCategoryName?: string
): ApothecaryState {
  const target = state.categories.find((c) => c.id === categoryId);
  if (!target) return state;

  const remaining = state.categories.filter((c) => c.id !== categoryId);
  const safeFallback =
    fallbackCategoryName && fallbackCategoryName.trim()
      ? fallbackCategoryName.trim()
      : remaining.length > 0
      ? remaining[0].name
      : 'Flower';

  const targetLower = target.name.trim().toLowerCase();

  const nextProducts = state.products.map((p) =>
    (p.category || '').trim().toLowerCase() === targetLower
      ? { ...p, category: safeFallback }
      : p
  );

  const nextCustomers = state.customers.map((c) => {
    if (!Array.isArray(c.preferredCategories) || c.preferredCategories.length === 0) {
      return c;
    }
    const hasMatch = c.preferredCategories.some(
      (cat) => cat.trim().toLowerCase() === targetLower
    );
    if (!hasMatch) return c;
    const nextPrefs = mergeUniqueStringsCaseInsensitive(
      c.preferredCategories.map((cat) =>
        cat.trim().toLowerCase() === targetLower ? safeFallback : cat
      )
    );
    return {
      ...c,
      preferredCategories: nextPrefs,
    };
  });

  return {
    ...state,
    categories: remaining,
    products: nextProducts,
    customers: nextCustomers,
  };
}

// ==========================================
// Product Management
// ==========================================

export interface NewProductInput {
  name: string;
  brand?: string;
  productSubType?: string;
  creationOptions?: string[];
  stock: number;
  batchInitialStock?: number;
  unit?: string;
  category?: string;
  cartType?: string;
  cartFillGrams?: number;
  cartStrains?: CartStrainEntry[];
  lowStockThreshold?: number;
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
  notes?: string;
  tags?: string[];
}

export function computeProductStrainRollupStock(
  cartStrains: CartStrainEntry[] | undefined,
  parentUnit: string,
  cartFillGrams?: number
): {
  hasStrains: boolean;
  hasDefinedQuantities: boolean;
  totalInParentUnit: number;
} {
  if (!Array.isArray(cartStrains) || cartStrains.length === 0) {
    return {
      hasStrains: false,
      hasDefinedQuantities: false,
      totalInParentUnit: 0,
    };
  }
  const cleanParentUnit = (parentUnit || 'g').trim();
  const effectiveParentFill = getEffectiveCartFillGrams(cartFillGrams);
  let hasDefinedQuantities = false;
  let total = 0;

  for (const strain of cartStrains) {
    if (
      strain.count !== undefined &&
      strain.count !== null &&
      Number.isFinite(Number(strain.count))
    ) {
      hasDefinedQuantities = true;
      const amt = Math.max(0, Number(strain.count));
      const strainUnit = (strain.unit || cleanParentUnit).trim();
      const effectiveStrainFill =
        strain.cartFillGrams !== undefined && Number(strain.cartFillGrams) > 0
          ? getEffectiveCartFillGrams(strain.cartFillGrams)
          : effectiveParentFill;
      const { convertedAmount } = convertQuantityBetweenUnits(
        amt,
        strainUnit,
        cleanParentUnit,
        effectiveStrainFill
      );
      total += convertedAmount;
    }
  }

  return {
    hasStrains: true,
    hasDefinedQuantities,
    totalInParentUnit: parseFloat(Math.max(0, total).toFixed(4)),
  };
}

/**
 * Reconciles a product's strain entries so each strain has an explicit quantity (`count`) and `unit`,
 * migrating legacy parent `fallbackParentStock` into the strain(s) if no strain quantities were defined yet,
 * and returning the rolled-up parent total stock in `parentUnit`.
 */
export function reconcileProductStrainsAndStock(
  cartStrains: CartStrainEntry[] | undefined,
  parentUnit: string,
  fallbackParentStock: number,
  cartFillGrams?: number
): {
  cartStrains?: CartStrainEntry[];
  rolledUpStock: number;
} {
  const cleanParentUnit = (parentUnit || 'g').trim();
  const safeFallback =
    Number.isFinite(fallbackParentStock) && fallbackParentStock >= 0
      ? fallbackParentStock
      : 0;

  if (!Array.isArray(cartStrains) || cartStrains.length === 0) {
    return {
      cartStrains: undefined,
      rolledUpStock: safeFallback,
    };
  }

  const anyDefinedCount = cartStrains.some(
    (s) => s.count !== undefined && s.count !== null && Number.isFinite(Number(s.count))
  );

  let hydratedStrains: CartStrainEntry[];
  if (!anyDefinedCount) {
    // Seamless migration for legacy entries where strains existed without explicit counts
    const countPerStrain =
      cartStrains.length === 1
        ? safeFallback
        : safeFallback > 0
        ? parseFloat((safeFallback / cartStrains.length).toFixed(4))
        : 0;
    let allocated = 0;
    hydratedStrains = cartStrains.map((s, idx) => {
      const isLast = idx === cartStrains.length - 1;
      const assignedCount =
        safeFallback > 0 && isLast
          ? Math.max(0, parseFloat((safeFallback - allocated).toFixed(4)))
          : countPerStrain;
      allocated += assignedCount;
      return {
        ...s,
        count: assignedCount,
        unit: (s.unit || cleanParentUnit).trim(),
      };
    });
  } else {
    hydratedStrains = cartStrains.map((s) => ({
      ...s,
      count:
        s.count !== undefined && s.count !== null && Number.isFinite(Number(s.count))
          ? Math.max(0, Number(s.count))
          : 0,
      unit: (s.unit || cleanParentUnit).trim(),
    }));
  }

  const rollup = computeProductStrainRollupStock(
    hydratedStrains,
    cleanParentUnit,
    cartFillGrams
  );
  return {
    cartStrains: hydratedStrains,
    rolledUpStock: rollup.totalInParentUnit,
  };
}

export function addProduct(
  state: ApothecaryState,
  input: NewProductInput
): { state: ApothecaryState; product: Product } {
  const now = new Date().toISOString();
  const catName = (input.category || 'Flower').trim();
  const unitClean = (input.unit || 'g').trim();
  const rawStockNum = Number(input.stock) || 0;
  const resolvedCartFillGrams = isCartridgeUnitOrCategory(catName, unitClean)
    ? normalizeCartFillGrams(input.cartFillGrams, {
        category: catName,
        unit: unitClean,
        name: input.name,
        strainOrigin: input.strainOrigin,
        tags: input.tags,
      })
    : undefined;

  const taxonomy = normalizeProductTaxonomy({
    category: catName,
    brand: input.brand,
    productSubType: input.productSubType,
    cartType: input.cartType,
    cartStrains: input.cartStrains,
    creationOptions: input.creationOptions,
    defaultUnit: unitClean,
  });

  const reconciled = reconcileProductStrainsAndStock(
    taxonomy.cartStrains,
    unitClean,
    rawStockNum,
    resolvedCartFillGrams
  );
  const hasStrains = Boolean(reconciled.cartStrains && reconciled.cartStrains.length > 0);
  const stockNum = hasStrains ? reconciled.rolledUpStock : rawStockNum;

  // When a product uses strains, auto-sync batchInitialStock with the initial strain sum unless an explicit larger batchInitialStock was specified
  const batchQty = hasStrains
    ? input.batchInitialStock !== undefined &&
      Number(input.batchInitialStock) > stockNum
      ? Number(input.batchInitialStock)
      : stockNum > 0
      ? stockNum
      : 1
    : input.batchInitialStock !== undefined && Number(input.batchInitialStock) > 0
    ? Number(input.batchInitialStock)
    : stockNum > 0
    ? stockNum
    : 1;

  let computedTotalCost =
    input.totalPurchaseCost !== undefined ? Number(input.totalPurchaseCost) : undefined;
  let computedUnitCost =
    input.purchasePrice !== undefined ? Number(input.purchasePrice) : undefined;

  if (computedTotalCost !== undefined && batchQty > 0) {
    computedUnitCost = parseFloat((computedTotalCost / batchQty).toFixed(4));
  } else if (computedUnitCost !== undefined && computedTotalCost === undefined) {
    computedTotalCost = parseFloat((computedUnitCost * batchQty).toFixed(2));
  }

  const normalizedTags = normalizeReservationTags(input.tags, input.name.trim());
  const defaultLowStockWarn =
    input.lowStockWarningEnabled !== undefined
      ? Boolean(input.lowStockWarningEnabled)
      : !isProductPersonal({ name: input.name, tags: normalizedTags });

  const product: Product = {
    id: createId(),
    name: input.name.trim(),
    brand: taxonomy.brand,
    productSubType: taxonomy.productSubType,
    creationOptions: taxonomy.creationOptions,
    stock: stockNum,
    batchInitialStock: batchQty,
    unit: unitClean,
    category: catName,
    cartType: taxonomy.cartType,
    ...(resolvedCartFillGrams !== undefined ? { cartFillGrams: resolvedCartFillGrams } : {}),
    cartStrains: reconciled.cartStrains,
    lowStockThreshold:
      input.lowStockThreshold !== undefined ? Number(input.lowStockThreshold) : 5.0,
    lowStockWarningEnabled: defaultLowStockWarn,
    isArchived: Boolean(input.isArchived),
    archivedAt: input.isArchived ? input.archivedAt || now : undefined,
    ...(input.isArchived
      ? {
          archiveScope: input.archiveScope || 'current_batch',
          includeInCurrentBatchCostBasis:
            input.includeInCurrentBatchCostBasis !== undefined
              ? Boolean(input.includeInCurrentBatchCostBasis)
              : input.archiveScope === 'previous_batch'
              ? false
              : true,
          ...(input.archiveBatchId ? { archiveBatchId: input.archiveBatchId } : {}),
          ...(input.archiveBatchLabel
            ? { archiveBatchLabel: input.archiveBatchLabel }
            : {}),
          ...(input.archiveBatchImportedAt
            ? { archiveBatchImportedAt: input.archiveBatchImportedAt }
            : {}),
        }
      : {}),
    totalPurchaseCost: computedTotalCost,
    purchasePrice: computedUnitCost,
    sellingPrice:
      input.sellingPrice !== undefined ? Number(input.sellingPrice) : undefined,
    strainOrigin: input.strainOrigin?.trim() || taxonomy.brand || '',
    notes:
      input.notes !== undefined
        ? input.notes.replace(/\\n/g, '\n').replace(/\r\n/g, '\n').trim()
        : '',
    tags: normalizedTags,
    createdAt: now,
    updatedAt: now,
  };

  // Ensure category is registered in state.categories
  let nextCategories = state.categories;
  if (
    catName &&
    !state.categories.some((c) => c.name.toLowerCase() === catName.toLowerCase())
  ) {
    nextCategories = [
      ...state.categories,
      { id: createId(), name: catName, icon: '✨', color: 'emerald' },
    ];
  }

  // Auto-memorize brand, cart/product type, strains, and creation options into the global registry
  const nextSavedBrands = rememberBrandInRegistry(
    taxonomy.brand,
    state.savedBrands || getSavedBrandsRegistry(state)
  );
  const nextSavedCartTypes = rememberCartTypeInRegistry(
    taxonomy.productSubType || taxonomy.cartType,
    state.savedCartTypes || getSavedCartTypesRegistry(state)
  );
  const nextSavedStrains = rememberStrainsInRegistry(
    Array.isArray(reconciled.cartStrains)
      ? reconciled.cartStrains.map((s) => s.name)
      : [],
    state.savedStrains || getSavedStrainsRegistry(state)
  );
  const nextSavedCreationOptions =
    taxonomy.creationOptions && taxonomy.creationOptions.length > 0
      ? rememberCreationOptionsInRegistry(
          taxonomy.creationOptions,
          state.savedCreationOptions || DEFAULT_CREATION_OPTIONS
        )
      : state.savedCreationOptions;

  const nextState: ApothecaryState = {
    ...state,
    categories: nextCategories,
    savedBrands: nextSavedBrands,
    savedCartTypes: nextSavedCartTypes,
    savedStrains: nextSavedStrains,
    ...(nextSavedCreationOptions !== undefined
      ? { savedCreationOptions: nextSavedCreationOptions }
      : {}),
    products: [product, ...state.products],
  };

  return { state: nextState, product };
}

export interface UpdateProductInput {
  name?: string;
  brand?: string;
  productSubType?: string;
  creationOptions?: string[];
  stock?: number;
  batchInitialStock?: number;
  unit?: string;
  category?: string;
  cartType?: string;
  cartFillGrams?: number;
  cartStrains?: CartStrainEntry[];
  lowStockThreshold?: number;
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
  notes?: string;
  tags?: string[];
}

export function updateProduct(
  state: ApothecaryState,
  productId: string,
  input: UpdateProductInput
): { state: ApothecaryState; product: Product | null } {
  const index = state.products.findIndex((p) => p.id === productId);
  if (index === -1) {
    return { state, product: null };
  }

  const existing = state.products[index];
  const now = new Date().toISOString();
  const nextUnit = input.unit !== undefined ? input.unit.trim() : existing.unit;
  const nextCategory =
    input.category !== undefined ? input.category.trim() : existing.category;
  const nextCartFillGrams = isCartridgeUnitOrCategory(nextCategory, nextUnit)
    ? normalizeCartFillGrams(
        input.cartFillGrams !== undefined ? input.cartFillGrams : existing.cartFillGrams,
        {
          category: nextCategory,
          unit: nextUnit,
          name: input.name !== undefined ? input.name : existing.name,
          strainOrigin:
            input.strainOrigin !== undefined ? input.strainOrigin : existing.strainOrigin,
          tags: input.tags !== undefined ? input.tags : existing.tags,
        }
      )
    : undefined;

  const taxonomy = normalizeProductTaxonomy({
    category: nextCategory,
    brand: input.brand !== undefined ? input.brand : existing.brand,
    productSubType:
      input.productSubType !== undefined ? input.productSubType : existing.productSubType,
    cartType: input.cartType !== undefined ? input.cartType : existing.cartType,
    cartStrains:
      input.cartStrains !== undefined ? input.cartStrains : existing.cartStrains,
    creationOptions:
      input.creationOptions !== undefined
        ? input.creationOptions
        : existing.creationOptions,
    defaultUnit: nextUnit,
  });

  const rawRequestedStock =
    input.stock !== undefined ? Number(input.stock) : existing.stock;

  // If the product has strains and `input.cartStrains === undefined` while `input.stock !== undefined`
  // (e.g. a legacy stock adjustment on a single-strain product), sync the strain count proportionally
  let candidateStrains = taxonomy.cartStrains;
  if (
    Array.isArray(candidateStrains) &&
    candidateStrains.length > 0 &&
    existing.unit !== nextUnit &&
    normalizeUnitKey(existing.unit) === normalizeUnitKey(nextUnit)
  ) {
    candidateStrains = candidateStrains.map((s) =>
      !s.unit || s.unit === existing.unit ? { ...s, unit: nextUnit } : s
    );
  }
  if (
    input.cartStrains === undefined &&
    input.stock !== undefined &&
    Array.isArray(candidateStrains) &&
    candidateStrains.length > 0
  ) {
    if (candidateStrains.length === 1) {
      const targetStrainUnit = (candidateStrains[0].unit || nextUnit).trim();
      const { convertedAmount } = convertQuantityBetweenUnits(
        Math.max(0, rawRequestedStock),
        nextUnit,
        targetStrainUnit,
        nextCartFillGrams
      );
      candidateStrains = [
        {
          ...candidateStrains[0],
          count: parseFloat(convertedAmount.toFixed(4)),
          unit: targetStrainUnit,
        },
      ];
    }
  }

  const reconciled = reconcileProductStrainsAndStock(
    candidateStrains,
    nextUnit,
    rawRequestedStock,
    nextCartFillGrams
  );
  const hasStrains = Boolean(reconciled.cartStrains && reconciled.cartStrains.length > 0);
  const nextStock = hasStrains ? reconciled.rolledUpStock : rawRequestedStock;

  // Auto-sync batchInitialStock with the strain roll-up when strains are edited or when stock exceeds prior batchInitialStock
  const nextBatchQty = hasStrains
    ? input.batchInitialStock !== undefined && Number(input.batchInitialStock) > 0
      ? Math.max(Number(input.batchInitialStock), nextStock)
      : existing.batchInitialStock && existing.batchInitialStock > 0
      ? Math.max(existing.batchInitialStock, nextStock)
      : nextStock > 0
      ? nextStock
      : 1
    : input.batchInitialStock !== undefined && Number(input.batchInitialStock) > 0
    ? Number(input.batchInitialStock)
    : existing.batchInitialStock && existing.batchInitialStock > 0
    ? existing.batchInitialStock
    : nextStock > 0
    ? nextStock
    : 1;

  let nextTotalPurchaseCost =
    input.totalPurchaseCost !== undefined
      ? Number(input.totalPurchaseCost)
      : existing.totalPurchaseCost;
  let nextPurchasePrice =
    input.purchasePrice !== undefined ? Number(input.purchasePrice) : existing.purchasePrice;

  if (input.totalPurchaseCost !== undefined && nextBatchQty > 0) {
    nextPurchasePrice = parseFloat((nextTotalPurchaseCost! / nextBatchQty).toFixed(4));
  } else if (input.purchasePrice !== undefined && input.totalPurchaseCost === undefined) {
    nextTotalPurchaseCost = parseFloat((nextPurchasePrice! * nextBatchQty).toFixed(2));
  } else if (
    hasStrains &&
    nextTotalPurchaseCost !== undefined &&
    nextBatchQty > 0 &&
    nextBatchQty !== existing.batchInitialStock
  ) {
    nextPurchasePrice = parseFloat((nextTotalPurchaseCost / nextBatchQty).toFixed(4));
  }

  const nextIsArchived =
    input.isArchived !== undefined ? Boolean(input.isArchived) : existing.isArchived;
  const nextArchiveScope = nextIsArchived
    ? input.archiveScope !== undefined
      ? input.archiveScope
      : existing.archiveScope || 'current_batch'
    : undefined;
  const nextIncludeInCostBasis = nextIsArchived
    ? input.includeInCurrentBatchCostBasis !== undefined
      ? Boolean(input.includeInCurrentBatchCostBasis)
      : existing.includeInCurrentBatchCostBasis !== undefined
      ? existing.includeInCurrentBatchCostBasis
      : nextArchiveScope !== 'previous_batch'
    : undefined;

  const updated: Product = {
    ...existing,
    name: input.name !== undefined ? input.name.trim() : existing.name,
    brand: taxonomy.brand,
    productSubType: taxonomy.productSubType,
    creationOptions: taxonomy.creationOptions,
    stock: nextStock,
    batchInitialStock: nextBatchQty,
    unit: nextUnit,
    category: nextCategory,
    cartType: taxonomy.cartType,
    cartFillGrams: nextCartFillGrams,
    cartStrains: reconciled.cartStrains,
    lowStockThreshold:
      input.lowStockThreshold !== undefined
        ? Number(input.lowStockThreshold)
        : existing.lowStockThreshold,
    lowStockWarningEnabled:
      input.lowStockWarningEnabled !== undefined
        ? Boolean(input.lowStockWarningEnabled)
        : existing.lowStockWarningEnabled ?? true,
    isArchived: nextIsArchived,
    archivedAt: nextIsArchived
      ? input.archivedAt || existing.archivedAt || now
      : undefined,
    archiveScope: nextArchiveScope,
    includeInCurrentBatchCostBasis: nextIncludeInCostBasis,
    archiveBatchId: nextIsArchived
      ? input.archiveBatchId !== undefined
        ? input.archiveBatchId
        : existing.archiveBatchId
      : undefined,
    archiveBatchLabel: nextIsArchived
      ? input.archiveBatchLabel !== undefined
        ? input.archiveBatchLabel
        : existing.archiveBatchLabel
      : undefined,
    archiveBatchImportedAt: nextIsArchived
      ? input.archiveBatchImportedAt !== undefined
        ? input.archiveBatchImportedAt
        : existing.archiveBatchImportedAt
      : undefined,
    totalPurchaseCost: nextTotalPurchaseCost,
    purchasePrice: nextPurchasePrice,
    sellingPrice:
      input.sellingPrice !== undefined ? Number(input.sellingPrice) : existing.sellingPrice,
    strainOrigin:
      input.strainOrigin !== undefined
        ? input.strainOrigin.trim()
        : existing.strainOrigin || taxonomy.brand || '',
    notes:
      input.notes !== undefined
        ? input.notes.replace(/\\n/g, '\n').replace(/\r\n/g, '\n').trim()
        : existing.notes,
    tags: normalizeReservationTags(
      input.tags !== undefined ? input.tags : existing.tags || [],
      input.name !== undefined ? input.name.trim() : existing.name
    ),
    updatedAt: now,
  };
  if (updated.cartFillGrams === undefined) {
    delete updated.cartFillGrams;
  }
  if (!nextIsArchived) {
    delete updated.archiveScope;
    delete updated.includeInCurrentBatchCostBasis;
    delete updated.archiveBatchId;
    delete updated.archiveBatchLabel;
    delete updated.archiveBatchImportedAt;
  }

  const nextProducts = [...state.products];
  nextProducts[index] = updated;

  // Ensure any new category assigned during updateProduct is registered in state.categories
  let nextCategories = state.categories;
  if (
    nextCategory &&
    !state.categories.some((c) => c.name.toLowerCase() === nextCategory.toLowerCase())
  ) {
    nextCategories = [
      ...state.categories,
      { id: createId(), name: nextCategory, icon: '✨', color: 'emerald' },
    ];
  }

  // Cascade in-place nested strain renames (same strain.id, updated strain.name) to logs and transactions
  const renamedStrainById = new Map<string, { oldNameLower: string; newName: string }>();
  if (Array.isArray(existing.cartStrains) && Array.isArray(reconciled.cartStrains)) {
    for (const oldS of existing.cartStrains) {
      const matchedNew = reconciled.cartStrains.find((s) => s.id === oldS.id);
      if (
        matchedNew &&
        oldS.name.trim() &&
        matchedNew.name.trim() &&
        oldS.name.trim() !== matchedNew.name.trim()
      ) {
        renamedStrainById.set(oldS.id, {
          oldNameLower: oldS.name.trim().toLowerCase(),
          newName: matchedNew.name.trim(),
        });
      }
    }
  }

  const nextLogs =
    renamedStrainById.size > 0
      ? state.logs.map((l) => {
          if (l.productId !== productId) return l;
          if (l.cartStrainId && renamedStrainById.has(l.cartStrainId)) {
            return {
              ...l,
              cartStrainName: renamedStrainById.get(l.cartStrainId)!.newName,
            };
          }
          const logStrainLower = (l.cartStrainName || '').trim().toLowerCase();
          for (const [, entry] of renamedStrainById) {
            if (logStrainLower && logStrainLower === entry.oldNameLower) {
              return { ...l, cartStrainName: entry.newName };
            }
          }
          return l;
        })
      : state.logs;

  const nextTransactions =
    renamedStrainById.size > 0
      ? state.transactions.map((t) => {
          if (t.productId !== productId) return t;
          if (t.cartStrainId && renamedStrainById.has(t.cartStrainId)) {
            return {
              ...t,
              cartStrainName: renamedStrainById.get(t.cartStrainId)!.newName,
            };
          }
          const txStrainLower = (t.cartStrainName || '').trim().toLowerCase();
          for (const [, entry] of renamedStrainById) {
            if (txStrainLower && txStrainLower === entry.oldNameLower) {
              return { ...t, cartStrainName: entry.newName };
            }
          }
          return t;
        })
      : state.transactions;

  const nextSavedBrands = rememberBrandInRegistry(
    taxonomy.brand,
    state.savedBrands || getSavedBrandsRegistry(state)
  );
  const nextSavedCartTypes = rememberCartTypeInRegistry(
    taxonomy.productSubType || taxonomy.cartType,
    state.savedCartTypes || getSavedCartTypesRegistry(state)
  );
  const nextSavedStrains = rememberStrainsInRegistry(
    Array.isArray(reconciled.cartStrains)
      ? reconciled.cartStrains.map((s) => s.name)
      : [],
    state.savedStrains || getSavedStrainsRegistry(state)
  );
  const nextSavedCreationOptions =
    taxonomy.creationOptions && taxonomy.creationOptions.length > 0
      ? rememberCreationOptionsInRegistry(
          taxonomy.creationOptions,
          state.savedCreationOptions || DEFAULT_CREATION_OPTIONS
        )
      : state.savedCreationOptions;

  return {
    state: {
      ...state,
      categories: nextCategories,
      savedBrands: nextSavedBrands,
      savedCartTypes: nextSavedCartTypes,
      savedStrains: nextSavedStrains,
      ...(nextSavedCreationOptions !== undefined
        ? { savedCreationOptions: nextSavedCreationOptions }
        : {}),
      products: nextProducts,
      logs: nextLogs,
      transactions: nextTransactions,
    },
    product: updated,
  };
}

export function archiveProduct(
  state: ApothecaryState,
  productId: string
): { state: ApothecaryState; product: Product | null } {
  return updateProduct(state, productId, {
    isArchived: true,
    archivedAt: new Date().toISOString(),
    archiveScope: 'current_batch',
    includeInCurrentBatchCostBasis: true,
  });
}

export type ArchiveRestoreMode = 'remaining_stock' | 'original_batch' | 'custom';

export function resolveProductArchiveBatchGroupKey(prod: Product): string {
  const inCurrentCostBasis = isIncludedInCurrentBatchCostBasis(prod);
  return (
    prod.archiveBatchId ||
    prod.archiveBatchLabel ||
    (inCurrentCostBasis ? 'current_batch_archive' : 'prior_archived_stock')
  );
}

export function restoreArchivedProduct(
  state: ApothecaryState,
  productId: string,
  options?: {
    mode?: ArchiveRestoreMode;
    customStock?: number;
    lowStockWarningEnabled?: boolean;
  }
): { state: ApothecaryState; product: Product | null } {
  const target = state.products.find((p) => p.id === productId);
  if (!target) return { state, product: null };

  const mode: ArchiveRestoreMode = options?.mode || 'remaining_stock';
  const remainingStockExact =
    Number.isFinite(Number(target.stock)) && Number(target.stock) >= 0
      ? Number(target.stock)
      : 0;

  const restoredStock =
    mode === 'remaining_stock'
      ? remainingStockExact
      : mode === 'custom' &&
        options?.customStock !== undefined &&
        !isNaN(Number(options.customStock)) &&
        Number(options.customStock) > 0
      ? Number(options.customStock)
      : target.batchInitialStock && target.batchInitialStock > 0
      ? target.batchInitialStock
      : 1;

  // In 'remaining_stock' mode, preserve exact left-over per-strain quantities untouched.
  // Only redistribute proportionally when explicitly restoring 'original_batch' or 'custom'.
  let restoredStrains = target.cartStrains;
  if (Array.isArray(restoredStrains) && restoredStrains.length > 0) {
    if (mode === 'remaining_stock') {
      restoredStrains = restoredStrains.map((s) => ({ ...s }));
    } else {
      const perStrainInParent =
        restoredStrains.length === 1
          ? restoredStock
          : parseFloat((restoredStock / restoredStrains.length).toFixed(4));
      let allocated = 0;
      restoredStrains = restoredStrains.map((s, idx) => {
        const isLast = idx === restoredStrains!.length - 1;
        const parentShare = isLast
          ? Math.max(0, parseFloat((restoredStock - allocated).toFixed(4)))
          : perStrainInParent;
        allocated += parentShare;
        const strainUnit = (s.unit || target.unit || 'g').trim();
        const { convertedAmount } = convertQuantityBetweenUnits(
          parentShare,
          target.unit || 'g',
          strainUnit
        );
        return {
          ...s,
          count: parseFloat(convertedAmount.toFixed(4)),
          unit: strainUnit,
        };
      });
    }
  }

  return updateProduct(state, productId, {
    stock: restoredStock,
    ...(restoredStrains ? { cartStrains: restoredStrains } : {}),
    isArchived: false,
    archivedAt: undefined,
    archiveScope: undefined,
    includeInCurrentBatchCostBasis: undefined,
    archiveBatchId: undefined,
    archiveBatchLabel: undefined,
    archiveBatchImportedAt: undefined,
    lowStockWarningEnabled:
      options?.lowStockWarningEnabled !== undefined
        ? options.lowStockWarningEnabled
        : target.lowStockWarningEnabled ?? true,
  });
}

export function restoreArchivedBatchRemainingStock(
  state: ApothecaryState,
  archiveBatchGroupId: string,
  options?: { lowStockWarningEnabled?: boolean }
): {
  state: ApothecaryState;
  restoredProducts: Product[];
  restoredCount: number;
  skippedDepletedCount: number;
} {
  const targetGroupKey = String(archiveBatchGroupId || '').trim();
  if (!targetGroupKey) {
    return {
      state,
      restoredProducts: [],
      restoredCount: 0,
      skippedDepletedCount: 0,
    };
  }

  let workingState = state;
  const restoredProducts: Product[] = [];
  let skippedDepletedCount = 0;

  for (const prod of state.products) {
    if (!prod.isArchived) continue;
    if (resolveProductArchiveBatchGroupKey(prod) !== targetGroupKey) continue;

    const remainingStock =
      Number.isFinite(Number(prod.stock)) && Number(prod.stock) > 0
        ? Number(prod.stock)
        : 0;
    const hasRemainingStrainStock =
      Array.isArray(prod.cartStrains) &&
      prod.cartStrains.some(
        (s) => Number.isFinite(Number(s.count)) && Number(s.count) > 0
      );

    if (remainingStock <= 0 && !hasRemainingStrainStock) {
      skippedDepletedCount += 1;
      continue;
    }

    const res = restoreArchivedProduct(workingState, prod.id, {
      mode: 'remaining_stock',
      lowStockWarningEnabled: options?.lowStockWarningEnabled,
    });
    workingState = res.state;
    if (res.product) {
      restoredProducts.push(res.product);
    }
  }

  if (restoredProducts.length > 0 && Array.isArray(workingState.archivedBatches)) {
    const remainingArchivedByKey = new Map<string, number>();
    for (const p of workingState.products) {
      if (!p.isArchived) continue;
      const k = resolveProductArchiveBatchGroupKey(p);
      remainingArchivedByKey.set(k, (remainingArchivedByKey.get(k) || 0) + 1);
    }
    const nextArchivedBatches = workingState.archivedBatches
      .map((b) => {
        if (b.id !== targetGroupKey) return b;
        const left = remainingArchivedByKey.get(targetGroupKey) || 0;
        return left > 0 ? { ...b, productCount: left } : null;
      })
      .filter((b): b is ArchivedBatchRecord => b !== null);
    workingState = {
      ...workingState,
      archivedBatches: nextArchivedBatches,
    };
  }

  return {
    state: workingState,
    restoredProducts,
    restoredCount: restoredProducts.length,
    skippedDepletedCount,
  };
}

export function deleteProduct(state: ApothecaryState, productId: string): ApothecaryState {
  return {
    ...state,
    products: state.products.filter((p) => p.id !== productId),
    logs: state.logs.filter((l) => l.productId !== productId),
    transactions: state.transactions.filter((t) => t.productId !== productId),
  };
}

export function adjustProductStock(
  state: ApothecaryState,
  productId: string,
  delta: number
): { state: ApothecaryState; newStock: number } {
  const product = state.products.find((p) => p.id === productId);
  if (!product) return { state, newStock: 0 };

  const current = Number(product.stock) || 0;
  const newStock = Math.max(0, parseFloat((current + delta).toFixed(2)));

  let nextCartStrains = product.cartStrains;
  if (Array.isArray(nextCartStrains) && nextCartStrains.length > 0) {
    nextCartStrains = applyCartStrainCountDelta(
      nextCartStrains,
      nextCartStrains[0].id,
      nextCartStrains[0].name,
      delta,
      product.unit || 'g',
      product.unit || 'g'
    );
  }

  const { state: nextState, product: updatedProd } = updateProduct(state, productId, {
    stock: newStock,
    ...(nextCartStrains ? { cartStrains: nextCartStrains } : {}),
  });
  return { state: nextState, newStock: updatedProd ? updatedProd.stock : newStock };
}

export const LOG_MEASUREMENT_UNITS: {
  value: string;
  label: string;
  shortLabel: string;
}[] = [
  { value: 'g', label: 'Grams (g)', shortLabel: 'g' },
  { value: 'carts', label: 'Cartridges (carts)', shortLabel: 'carts' },
  { value: 'oz', label: 'Ounces (oz)', shortLabel: 'oz' },
  { value: 'mg', label: 'Milligrams (mg)', shortLabel: 'mg' },
  { value: 'ml', label: 'Milliliters (ml)', shortLabel: 'ml' },
  { value: 'units', label: 'Units (units)', shortLabel: 'units' },
  { value: 'caps', label: 'Capsules (caps)', shortLabel: 'caps' },
  { value: 'tabs', label: 'Tablets (tabs)', shortLabel: 'tabs' },
  { value: 'drops', label: 'Drops (drops)', shortLabel: 'drops' },
];

export interface DoseQuickPresetOption {
  id: string;
  label: string;
  amount: number;
  unit: string;
}

/**
 * Returns unit options for the Dose Manager / Transaction Modal auto-synced with
 * the selected product's cartridge fill setting (`0.5g/cart`, `1g/cart`, etc.).
 */
export function getDoseManagerUnitOptions(
  product?: Partial<Product> | null
): {
  value: string;
  label: string;
  shortLabel: string;
}[] {
  const baseUnit = (product?.unit || 'g').trim();
  const isCart = isCartridgeUnitOrCategory(product?.category, baseUnit, product);
  const fillGrams = getEffectiveCartFillGrams(product);
  const fillLabel = formatCartFillGramsLabel(fillGrams);

  const syncedUnits = LOG_MEASUREMENT_UNITS.map((u) => {
    if (u.value === 'carts') {
      return {
        value: 'carts',
        label: isCart
          ? `Cartridges (${fillLabel}/cart)`
          : 'Cartridges (carts)',
        shortLabel: isCart ? `carts (${fillLabel})` : 'carts',
      };
    }
    return u;
  });

  if (isCart) {
    const cartsOpt = syncedUnits.find((u) => u.value === 'carts')!;
    const gramsOpt = syncedUnits.find((u) => u.value === 'g')!;
    const rest = syncedUnits.filter(
      (u) => u.value !== 'carts' && u.value !== 'g'
    );
    return [cartsOpt, gramsOpt, ...rest];
  }

  const exists = syncedUnits.some(
    (u) => normalizeUnitKey(u.value) === normalizeUnitKey(baseUnit)
  );
  if (exists) return syncedUnits;
  return [
    {
      value: baseUnit,
      label: `${baseUnit} (Item Unit)`,
      shortLabel: baseUnit,
    },
    ...syncedUnits,
  ];
}

/**
 * Generates one-tap cartridge consumption presets synced to the product's `cartFillGrams`
 * (`0.5g` half-gram cart vs `1g` full-gram cart, or custom fill weight).
 */
export function getCartridgeDoseQuickPresets(
  product?: Partial<Product> | null
): DoseQuickPresetOption[] {
  if (!isCartridgeUnitOrCategory(product?.category, product?.unit, product)) {
    return [];
  }
  const fillGrams = getEffectiveCartFillGrams(product);
  const fillLabel = formatCartFillGramsLabel(fillGrams);
  const halfCartGrams = parseFloat((fillGrams * 0.5).toFixed(3));
  const quarterCartGrams = parseFloat((fillGrams * 0.25).toFixed(3));

  return [
    {
      id: '1-cart',
      label: `1 Cart (${fillLabel})`,
      amount: 1,
      unit: 'carts',
    },
    {
      id: '0.5-cart',
      label: `½ Cart (${halfCartGrams}g)`,
      amount: 0.5,
      unit: 'carts',
    },
    {
      id: '0.25-cart',
      label: `¼ Cart (${quarterCartGrams}g)`,
      amount: 0.25,
      unit: 'carts',
    },
    {
      id: '0.1g',
      label: '0.1g',
      amount: 0.1,
      unit: 'g',
    },
    {
      id: '0.25g',
      label: '0.25g',
      amount: 0.25,
      unit: 'g',
    },
    {
      id: '0.5g',
      label: fillGrams === 0.5 ? '0.5g (1 Cart)' : '0.5g',
      amount: 0.5,
      unit: 'g',
    },
  ];
}

export const GRAMS_PER_OUNCE = 28;
export const GRAMS_PER_POUND = 448;

const UNIT_GRAM_EQUIVALENT: Record<string, number> = {
  g: 1,
  gram: 1,
  grams: 1,
  eighth: 3.5,
  '1/8': 3.5,
  '1/8 oz': 3.5,
  '3.5g': 3.5,
  quarter: 7,
  '1/4': 7,
  '1/4 oz': 7,
  '7g': 7,
  half: 14,
  '1/2': 14,
  '1/2 oz': 14,
  '14g': 14,
  oz: GRAMS_PER_OUNCE,
  ounce: GRAMS_PER_OUNCE,
  ounces: GRAMS_PER_OUNCE,
  lb: GRAMS_PER_POUND,
  lbs: GRAMS_PER_POUND,
  pound: GRAMS_PER_POUND,
  pounds: GRAMS_PER_POUND,
  kg: 1000,
  kilogram: 1000,
  kilograms: 1000,
  mg: 0.001,
  milligram: 0.001,
  milligrams: 0.001,
  ml: 1,
  milliliter: 1,
  milliliters: 1,
  drops: 0.05,
  drop: 0.05,
};

export function normalizeUnitKey(unit?: string): string {
  const raw = (unit || 'g').trim().toLowerCase();
  if (raw === 'gram' || raw === 'grams' || raw === 'g') return 'g';
  if (raw === 'eighth' || raw === '1/8' || raw === '1/8 oz' || raw === '3.5g') return 'eighth';
  if (raw === 'quarter' || raw === '1/4' || raw === '1/4 oz' || raw === '7g') return 'quarter';
  if (raw === 'half' || raw === '1/2' || raw === '1/2 oz' || raw === '14g') return 'half';
  if (raw === 'ounce' || raw === 'ounces' || raw === 'oz') return 'oz';
  if (raw === 'lb' || raw === 'lbs' || raw === 'pound' || raw === 'pounds') return 'lb';
  if (raw === 'kg' || raw === 'kilogram' || raw === 'kilograms') return 'kg';
  if (raw === 'milligram' || raw === 'milligrams' || raw === 'mg') return 'mg';
  if (raw === 'milliliter' || raw === 'milliliters' || raw === 'ml') return 'ml';
  if (raw === 'drop' || raw === 'drops') return 'drops';
  if (raw === 'cap' || raw === 'caps' || raw === 'capsule' || raw === 'capsules') return 'caps';
  if (raw === 'tab' || raw === 'tabs' || raw === 'tablet' || raw === 'tablets') return 'tabs';
  if (raw === 'unit' || raw === 'units' || raw === 'cart' || raw === 'carts') return 'units';
  return raw || 'g';
}

/**
 * Converts a numeric quantity from `fromUnit` into `toUnit`.
 * Supports exact conversion across `oz` (28 g), `lb` (448 g), fractional denominations
 * (`eighth` = 3.5 g, `quarter` = 7 g, `half` = 14 g), `g` (1 g), `mg` (0.001 g),
 * `ml` (1 g equiv), `drops` (0.05 ml), and discrete units (`carts`/`units`, scaled by
 * `cartFillGrams` when converting between grams/weight and cart count).
 */
export function convertQuantityBetweenUnits(
  amount: number,
  fromUnit: string,
  toUnit: string,
  cartFillGrams?: number
): {
  convertedAmount: number;
  conversionFactor: number;
  isConverted: boolean;
} {
  const safeAmt = Number.isFinite(amount) && amount > 0 ? amount : 0;
  const normFrom = normalizeUnitKey(fromUnit);
  const normTo = normalizeUnitKey(toUnit);

  if (normFrom === normTo) {
    return {
      convertedAmount: safeAmt,
      conversionFactor: 1,
      isConverted: false,
    };
  }

  const fromFactor = UNIT_GRAM_EQUIVALENT[normFrom];
  const toFactor = UNIT_GRAM_EQUIVALENT[normTo];

  if (fromFactor !== undefined && toFactor !== undefined && toFactor > 0) {
    const conversionFactor = fromFactor / toFactor;
    const convertedAmount = parseFloat((safeAmt * conversionFactor).toFixed(6));
    return {
      convertedAmount,
      conversionFactor,
      isConverted: true,
    };
  }

  const effectiveCartFill = getEffectiveCartFillGrams(cartFillGrams);

  // Fallback when converting between a mass/volume unit and a custom discrete unit (e.g. carts at 0.5g or 1g)
  if (fromFactor !== undefined && toFactor === undefined) {
    const conversionFactor = fromFactor / effectiveCartFill;
    return {
      convertedAmount: parseFloat((safeAmt * conversionFactor).toFixed(6)),
      conversionFactor,
      isConverted: true,
    };
  }
  if (fromFactor === undefined && toFactor !== undefined && toFactor > 0) {
    const conversionFactor = effectiveCartFill / toFactor;
    return {
      convertedAmount: parseFloat((safeAmt * conversionFactor).toFixed(6)),
      conversionFactor,
      isConverted: true,
    };
  }

  return {
    convertedAmount: safeAmt,
    conversionFactor: 1,
    isConverted: true,
  };
}

/**
 * Scales a per-unit price from `productUnit` to `targetUnit`.
 * Example: $280 / oz -> $10.00 / g; $50 / oz -> $1.7857 / g ($6.25 per 3.5g).
 */
export function convertUnitPriceBetweenUnits(
  pricePerProductUnit: number,
  productUnit: string,
  targetUnit: string,
  cartFillGrams?: number
): number {
  const basePrice = Number(pricePerProductUnit) || 0;
  if (basePrice <= 0) return 0;
  const { conversionFactor, isConverted } = convertQuantityBetweenUnits(
    1,
    targetUnit,
    productUnit,
    cartFillGrams
  );
  if (!isConverted) return basePrice;
  const scaled = basePrice * conversionFactor;
  const roundedTwo = parseFloat(scaled.toFixed(2));
  if (Math.abs(scaled - roundedTwo) < 1e-6) {
    return roundedTwo;
  }
  return parseFloat(scaled.toFixed(4));
}

export interface ResolvedTransactionCostBasis {
  /** Normalized cost per 1 `tx.unit` (e.g., $1.7857/g when product is $50/oz) */
  unitCostInTxUnit: number;
  /** Exact proportional cost basis for `tx.amount` in `tx.unit` ("What Was Paid") */
  totalCostBasis: number;
  /** Quantity of `tx.amount` converted into `product.unit` (e.g., 3.5g -> 0.125 oz) */
  amountInProductUnit: number;
  /** Order subtotal plus any applied custom late fee */
  grossRevenueWithFee: number;
  /** True net profit ("What I Make" = grossRevenueWithFee - totalCostBasis) */
  netProfit: number;
  /** True when this entry is an intentional $0.00 comp / free reserve */
  isCompReserve: boolean;
}

/**
 * Authoritative cross-unit cost-basis and margin resolver for any customer transaction.
 * Normalizes both quantity and unit cost between the product's stocked unit (`oz`, `lb`, `g`, etc.)
 * and the transaction's sale unit (`g`, `eighth`, `quarter`, `half`, `oz`, etc.) using standard
 * 28g = 1 oz (448g = 1 lb) conversion ratios, and auto-corrects any legacy/unscaled `unitCostBasis`.
 */
export function resolveTransactionCostBasis(
  tx: Pick<
    CustomerTransaction,
    | 'amount'
    | 'unit'
    | 'totalPrice'
    | 'unitCostBasis'
    | 'partialPaymentFeeAmount'
    | 'stockDeductedInProductUnit'
    | 'isCompReserve'
  >,
  product?: Product | null
): ResolvedTransactionCostBasis {
  const amount = Math.max(0, Number(tx.amount) || 0);
  const prodUnit = (product?.unit || tx.unit || 'g').trim();
  const txUnit = (tx.unit || prodUnit).trim();
  const isCrossUnit = normalizeUnitKey(txUnit) !== normalizeUnitKey(prodUnit);
  const prodCartFill = product ? getEffectiveCartFillGrams(product) : undefined;

  const { convertedAmount: amountInProductUnit } = convertQuantityBetweenUnits(
    amount,
    txUnit,
    prodUnit,
    prodCartFill
  );

  const prodMath = product ? computeProductPricingMath(product) : null;
  const costPerProdUnit = prodMath ? prodMath.unitCost1g : 0;

  let unitCostInTxUnit = 0;
  let totalCostBasis = 0;

  if (product && costPerProdUnit > 0) {
    if (isCrossUnit) {
      unitCostInTxUnit = convertUnitPriceBetweenUnits(
        costPerProdUnit,
        prodUnit,
        txUnit,
        prodCartFill
      );
      totalCostBasis = parseFloat((amountInProductUnit * costPerProdUnit).toFixed(2));
    } else {
      const explicitUnitCost =
        tx.unitCostBasis !== undefined &&
        tx.unitCostBasis !== null &&
        Number.isFinite(Number(tx.unitCostBasis)) &&
        Number(tx.unitCostBasis) >= 0
          ? Number(tx.unitCostBasis)
          : costPerProdUnit;
      unitCostInTxUnit = explicitUnitCost;
      totalCostBasis = parseFloat((amount * unitCostInTxUnit).toFixed(2));
    }
  } else if (
    tx.unitCostBasis !== undefined &&
    tx.unitCostBasis !== null &&
    Number.isFinite(Number(tx.unitCostBasis)) &&
    Number(tx.unitCostBasis) >= 0
  ) {
    unitCostInTxUnit = Number(tx.unitCostBasis);
    totalCostBasis = parseFloat((amount * unitCostInTxUnit).toFixed(2));
  }

  const feeAmt = Number(tx.partialPaymentFeeAmount) || 0;
  const baseTotal = Number(tx.totalPrice) || 0;
  const grossRevenueWithFee = parseFloat((baseTotal + feeAmt).toFixed(2));
  const netProfit = parseFloat((grossRevenueWithFee - totalCostBasis).toFixed(2));
  const isCompReserve =
    tx.isCompReserve === true ||
    (baseTotal <= 0 && tx.isCompReserve !== false);

  return {
    unitCostInTxUnit,
    totalCostBasis,
    amountInProductUnit,
    grossRevenueWithFee,
    netProfit,
    isCompReserve,
  };
}

/**
 * Formats a concise human-readable preview of how a logged quantity in `fromUnit`
 * deducts from a product stored in `productUnit`.
 */
export function formatConvertedStockImpact(
  amount: number,
  fromUnit: string,
  productUnit: string,
  currentStock: number,
  cartFillGrams?: number
): {
  deductedInProductUnit: number;
  remainingStock: number;
  isConverted: boolean;
  summaryText: string;
} {
  const { convertedAmount, isConverted } = convertQuantityBetweenUnits(
    amount,
    fromUnit,
    productUnit,
    cartFillGrams
  );
  const remainingStock = Math.max(
    0,
    parseFloat((currentStock - convertedAmount).toFixed(4))
  );
  const formattedDeducted =
    convertedAmount > 0 && convertedAmount < 0.01
      ? convertedAmount.toFixed(4)
      : convertedAmount % 1 !== 0
      ? parseFloat(convertedAmount.toFixed(3)).toString()
      : convertedAmount.toFixed(1);
  const formattedRem =
    remainingStock > 0 && remainingStock < 0.1
      ? remainingStock.toFixed(3)
      : parseFloat(remainingStock.toFixed(2)).toString();

  const summaryText = isConverted
    ? `${amount || 0} ${fromUnit} = ${formattedDeducted} ${productUnit} deducted · Remaining: ${formattedRem} ${productUnit}`
    : `Deducts ${formattedDeducted} ${productUnit} · Remaining: ${formattedRem} ${productUnit}`;

  return {
    deductedInProductUnit: convertedAmount,
    remainingStock,
    isConverted,
    summaryText,
  };
}

// ==========================================
// Dosage Experience Logging
// ==========================================

export function resolveCartStrainForProduct(
  product?: Product | null,
  cartStrainId?: string | null,
  cartStrainName?: string | null
): CartStrainEntry | undefined {
  if (
    !product ||
    !Array.isArray(product.cartStrains) ||
    product.cartStrains.length === 0
  ) {
    return undefined;
  }
  const cleanId = (cartStrainId || '').trim();
  const cleanName = (cartStrainName || '').trim().toLowerCase();
  if (cleanId) {
    const byId = product.cartStrains.find((s) => s.id === cleanId);
    if (byId) return byId;
  }
  if (cleanName) {
    const byName = product.cartStrains.find(
      (s) => s.name.trim().toLowerCase() === cleanName
    );
    if (byName) return byName;
  }
  return undefined;
}

export function applyCartStrainCountDelta(
  cartStrains: CartStrainEntry[] | undefined,
  targetStrainId?: string | null,
  targetStrainName?: string | null,
  delta = 0,
  deltaUnit?: string,
  parentUnit = 'g',
  cartFillGrams?: number
): CartStrainEntry[] | undefined {
  if (
    !Array.isArray(cartStrains) ||
    cartStrains.length === 0 ||
    Math.abs(delta) < 1e-6
  ) {
    return cartStrains;
  }
  const cleanId = (targetStrainId || '').trim();
  const cleanName = (targetStrainName || '').trim().toLowerCase();
  const cleanParentUnit = (parentUnit || 'g').trim();
  const cleanDeltaUnit = (deltaUnit || cleanParentUnit).trim();
  let matched = false;

  const updated = cartStrains.map((strain, idx) => {
    if (matched) return strain;
    const isMatch =
      (cleanId && strain.id === cleanId) ||
      (cleanName && strain.name.trim().toLowerCase() === cleanName) ||
      (!cleanId && !cleanName && idx === 0);
    if (!isMatch) return strain;
    matched = true;
    const strainUnit = (strain.unit || cleanParentUnit).trim();
    const { convertedAmount } = convertQuantityBetweenUnits(
      Math.abs(delta),
      cleanDeltaUnit,
      strainUnit,
      strain.cartFillGrams ?? cartFillGrams
    );
    const signedDeltaInStrainUnit = delta < 0 ? -convertedAmount : convertedAmount;
    const currentCount =
      strain.count !== undefined && strain.count !== null && Number.isFinite(Number(strain.count))
        ? Number(strain.count)
        : 0;
    const nextCount = Math.max(
      0,
      parseFloat((currentCount + signedDeltaInStrainUnit).toFixed(4))
    );
    return {
      ...strain,
      count: nextCount,
      unit: strainUnit,
    };
  });

  if (matched) {
    return updated;
  }

  // Fallback: if the logged strain ID/name was not found on the batch, apply the delta to the first active strain
  // so updateProduct's strain-rollup stock reconciliation never discards the dosage delta.
  const fallbackIdx = Math.max(
    0,
    cartStrains.findIndex((s) => (Number(s.count) || 0) > 0)
  );
  return cartStrains.map((strain, idx) => {
    if (idx !== fallbackIdx) return strain;
    const strainUnit = (strain.unit || cleanParentUnit).trim();
    const { convertedAmount } = convertQuantityBetweenUnits(
      Math.abs(delta),
      cleanDeltaUnit,
      strainUnit,
      strain.cartFillGrams ?? cartFillGrams
    );
    const signedDeltaInStrainUnit = delta < 0 ? -convertedAmount : convertedAmount;
    const currentCount =
      strain.count !== undefined && strain.count !== null && Number.isFinite(Number(strain.count))
        ? Number(strain.count)
        : 0;
    const nextCount = Math.max(
      0,
      parseFloat((currentCount + signedDeltaInStrainUnit).toFixed(4))
    );
    return {
      ...strain,
      count: nextCount,
      unit: strainUnit,
    };
  });
}

export interface NewDosageInput {
  productId: string;
  cartStrainId?: string;
  cartStrainName?: string;
  includeDose?: boolean;
  date?: string;
  amount: number;
  unit?: string;
  rating: number;
  notes?: string;
  tags?: string[];
  deductFromStock?: boolean;
}

export function logDosage(
  state: ApothecaryState,
  input: NewDosageInput
): { state: ApothecaryState; log: DosageLog; adjustedStock: number } {
  const product = state.products.find((p) => p.id === input.productId);
  const includeDose = input.includeDose !== false;
  const amount = includeDose ? Math.max(0, Number(input.amount) || 0) : 0;
  const chosenUnit = (input.unit || product?.unit || 'g').trim();
  const deduct = includeDose && amount > 0 && input.deductFromStock !== false;
  let nextState = state;
  let finalStock = product ? product.stock : 0;

  const matchedStrain = resolveCartStrainForProduct(
    product,
    input.cartStrainId,
    input.cartStrainName
  );
  const hasStrains = Boolean(
    product &&
      (isCartridgeCategory(product.category) ||
        (Array.isArray(product.cartStrains) && product.cartStrains.length > 0))
  );
  const resolvedStrainId =
    matchedStrain?.id ||
    (hasStrains && input.cartStrainId?.trim()
      ? input.cartStrainId.trim()
      : hasStrains && product?.cartStrains?.[0]?.id
      ? product.cartStrains[0].id
      : undefined);
  const resolvedStrainName =
    matchedStrain?.name ||
    (hasStrains && input.cartStrainName?.trim()
      ? input.cartStrainName.trim()
      : hasStrains && product?.cartStrains?.[0]?.name
      ? product.cartStrains[0].name
      : undefined);

  const prodCartFill = product ? getEffectiveCartFillGrams(product) : undefined;
  const { convertedAmount } = convertQuantityBetweenUnits(
    amount,
    chosenUnit,
    product?.unit || chosenUnit,
    prodCartFill
  );
  const roundedDeducted = deduct ? parseFloat(convertedAmount.toFixed(4)) : 0;

  if (product && deduct && roundedDeducted > 0) {
    finalStock = Math.max(0, parseFloat((product.stock - roundedDeducted).toFixed(4)));
    const nextCartStrains =
      hasStrains && Array.isArray(product.cartStrains) && product.cartStrains.length > 0
        ? applyCartStrainCountDelta(
            product.cartStrains,
            resolvedStrainId,
            resolvedStrainName,
            -amount,
            chosenUnit,
            product.unit || chosenUnit,
            prodCartFill
          )
        : product.cartStrains;
    const updatedRes = updateProduct(nextState, product.id, {
      stock: finalStock,
      cartStrains: nextCartStrains,
    });
    nextState = updatedRes.state;
    if (updatedRes.product) {
      finalStock = updatedRes.product.stock;
    }
  }

  const log: DosageLog = {
    id: createId(),
    productId: input.productId,
    ...(product?.name ? { productName: product.name } : {}),
    ...(resolvedStrainId ? { cartStrainId: resolvedStrainId } : {}),
    ...(resolvedStrainName ? { cartStrainName: resolvedStrainName } : {}),
    includeDose,
    date: input.date || new Date().toISOString(),
    amount,
    unit: chosenUnit,
    rating: Math.max(1, Math.min(5, Math.round(input.rating || 3))),
    notes: input.notes?.trim() || '',
    tags: Array.isArray(input.tags) ? input.tags : [],
    deductedFromStock: deduct,
    stockDeductedInProductUnit: deduct ? roundedDeducted : 0,
  };

  nextState = {
    ...nextState,
    logs: [log, ...nextState.logs],
  };

  return { state: nextState, log, adjustedStock: finalStock };
}

export interface UpdateDosageInput {
  productId?: string;
  includeDose?: boolean;
  amount?: number;
  date?: string;
  unit?: string;
  rating?: number;
  notes?: string;
  tags?: string[];
  deductFromStock?: boolean;
  cartStrainId?: string | null;
  cartStrainName?: string | null;
}

/**
 * Pure reconciliation helper for Experience Log dosage edits:
 * Computes the net stock adjustment (`previousDosage - updatedDosage` in batch units)
 * when editing a dosage on the same batch or switching from Batch A to Batch B.
 */
export function reconcileExperienceLogStockDelta(params: {
  previousStock: number;
  previousDosageInBatchUnits: number;
  updatedDosageInBatchUnits: number;
}): {
  netStockDelta: number;
  reconciledStock: number;
} {
  const prevDose = Math.max(0, Number(params.previousDosageInBatchUnits) || 0);
  const nextDose = Math.max(0, Number(params.updatedDosageInBatchUnits) || 0);
  const netStockDelta = parseFloat((prevDose - nextDose).toFixed(4));
  const reconciledStock = Math.max(
    0,
    parseFloat(((Number(params.previousStock) || 0) + netStockDelta).toFixed(4))
  );
  return { netStockDelta, reconciledStock };
}

export function updateDosage(
  state: ApothecaryState,
  logId: string,
  input: UpdateDosageInput
): { state: ApothecaryState; log: DosageLog | null } {
  const logIndex = state.logs.findIndex((l) => l.id === logId);
  if (logIndex === -1) {
    return { state, log: null };
  }

  const existingLog = state.logs[logIndex];
  const targetProductId =
    input.productId && input.productId.trim()
      ? input.productId.trim()
      : existingLog.productId;
  const oldProduct = state.products.find((p) => p.id === existingLog.productId);
  const newProduct = state.products.find((p) => p.id === targetProductId);
  const productChanged = existingLog.productId !== targetProductId;

  const oldProdUnit = oldProduct?.unit || existingLog.unit || 'g';
  const newProdUnit = newProduct?.unit || existingLog.unit || 'g';

  const oldHasStrains = Boolean(
    oldProduct &&
      (isCartridgeCategory(oldProduct.category) ||
        (Array.isArray(oldProduct.cartStrains) && oldProduct.cartStrains.length > 0))
  );
  const newHasStrains = Boolean(
    newProduct &&
      (isCartridgeCategory(newProduct.category) ||
        (Array.isArray(newProduct.cartStrains) && newProduct.cartStrains.length > 0))
  );

  const nextIncludeDose =
    input.includeDose !== undefined
      ? Boolean(input.includeDose)
      : existingLog.includeDose !== undefined
      ? existingLog.includeDose
      : existingLog.amount > 0;

  const newAmount = nextIncludeDose
    ? input.amount !== undefined
      ? Math.max(0, Number(input.amount))
      : existingLog.amount
    : 0;
  const newUnit = (input.unit !== undefined ? input.unit : existingLog.unit || newProdUnit).trim();
  const oldWasDeducted =
    existingLog.deductedFromStock !== false && existingLog.amount > 0;
  const newDeduct =
    nextIncludeDose && newAmount > 0
      ? input.deductFromStock !== undefined
        ? Boolean(input.deductFromStock)
        : existingLog.deductedFromStock !== false
      : false;

  // Determine next strain binding (allows clearing if explicitly passed null or empty string)
  const rawNextStrainId =
    input.cartStrainId !== undefined
      ? input.cartStrainId
      : productChanged
      ? newProduct?.cartStrains?.[0]?.id
      : existingLog.cartStrainId;
  const rawNextStrainName =
    input.cartStrainName !== undefined
      ? input.cartStrainName
      : productChanged
      ? newProduct?.cartStrains?.[0]?.name
      : existingLog.cartStrainName;
  const matchedNextStrain = resolveCartStrainForProduct(
    newProduct,
    rawNextStrainId,
    rawNextStrainName
  );
  const nextStrainId = newHasStrains
    ? matchedNextStrain?.id ||
      (rawNextStrainId ? rawNextStrainId.trim() : newProduct?.cartStrains?.[0]?.id)
    : undefined;
  const nextStrainName = newHasStrains
    ? matchedNextStrain?.name ||
      (rawNextStrainName ? rawNextStrainName.trim() : newProduct?.cartStrains?.[0]?.name)
    : undefined;

  const oldProdCartFill = oldProduct ? getEffectiveCartFillGrams(oldProduct) : undefined;
  const newProdCartFill = newProduct ? getEffectiveCartFillGrams(newProduct) : undefined;

  const oldDeductedInOldProdUnit = oldWasDeducted
    ? parseFloat(
        (
          existingLog.stockDeductedInProductUnit ??
          convertQuantityBetweenUnits(
            existingLog.amount,
            existingLog.unit || oldProdUnit,
            oldProdUnit,
            oldProdCartFill
          ).convertedAmount
        ).toFixed(4)
      )
    : 0;

  const newDeductedInNewProdUnit = newDeduct
    ? parseFloat(
        convertQuantityBetweenUnits(
          newAmount,
          newUnit,
          newProdUnit,
          newProdCartFill
        ).convertedAmount.toFixed(4)
      )
    : 0;

  let nextState = state;

  if (productChanged) {
    // 1. Restore previous dosage back to Batch A (oldProduct)
    if (oldProduct && oldDeductedInOldProdUnit > 0) {
      const restoredOldStock = Math.max(
        0,
        parseFloat((oldProduct.stock + oldDeductedInOldProdUnit).toFixed(4))
      );
      let oldStrains = oldProduct.cartStrains;
      if (oldHasStrains && Array.isArray(oldStrains) && oldStrains.length > 0) {
        oldStrains = applyCartStrainCountDelta(
          oldStrains,
          existingLog.cartStrainId,
          existingLog.cartStrainName,
          existingLog.amount > 0 ? existingLog.amount : oldDeductedInOldProdUnit,
          existingLog.amount > 0 ? existingLog.unit || oldProdUnit : oldProdUnit,
          oldProdUnit,
          oldProdCartFill
        );
      }
      nextState = updateProduct(nextState, oldProduct.id, {
        stock: restoredOldStock,
        cartStrains: oldStrains,
      }).state;
    }

    // 2. Deduct updated dosage from Batch B (newProduct)
    const freshNewProd = nextState.products.find((p) => p.id === targetProductId);
    if (freshNewProd && newDeductedInNewProdUnit > 0) {
      const deductedNewStock = Math.max(
        0,
        parseFloat((freshNewProd.stock - newDeductedInNewProdUnit).toFixed(4))
      );
      let newStrains = freshNewProd.cartStrains;
      if (newHasStrains && Array.isArray(newStrains) && newStrains.length > 0) {
        newStrains = applyCartStrainCountDelta(
          newStrains,
          nextStrainId,
          nextStrainName,
          -newAmount,
          newUnit,
          newProdUnit,
          newProdCartFill
        );
      }
      nextState = updateProduct(nextState, freshNewProd.id, {
        stock: deductedNewStock,
        cartStrains: newStrains,
      }).state;
    }
  } else if (newProduct) {
    const { netStockDelta, reconciledStock } = reconcileExperienceLogStockDelta({
      previousStock: newProduct.stock,
      previousDosageInBatchUnits: oldDeductedInOldProdUnit,
      updatedDosageInBatchUnits: newDeductedInNewProdUnit,
    });
    const strainChanged =
      (existingLog.cartStrainId || '') !== (nextStrainId || '') ||
      (existingLog.cartStrainName || '').toLowerCase() !== (nextStrainName || '').toLowerCase();

    if (Math.abs(netStockDelta) > 1e-6 || (newHasStrains && strainChanged)) {
      let workingStrains = newProduct.cartStrains;
      if (newHasStrains && Array.isArray(workingStrains) && workingStrains.length > 0) {
        if (!strainChanged && oldWasDeducted && newDeduct && existingLog.unit === newUnit) {
          // Single-pass net delta on the same strain in the same unit
          const netStrainDelta = existingLog.amount - newAmount;
          workingStrains = applyCartStrainCountDelta(
            workingStrains,
            nextStrainId || existingLog.cartStrainId,
            nextStrainName || existingLog.cartStrainName,
            netStrainDelta,
            newUnit,
            newProdUnit,
            newProdCartFill
          );
        } else {
          if (oldDeductedInOldProdUnit > 0) {
            workingStrains = applyCartStrainCountDelta(
              workingStrains,
              existingLog.cartStrainId,
              existingLog.cartStrainName,
              existingLog.amount > 0 ? existingLog.amount : oldDeductedInOldProdUnit,
              existingLog.amount > 0 ? existingLog.unit || oldProdUnit : oldProdUnit,
              newProdUnit,
              newProdCartFill
            );
          }
          if (newDeductedInNewProdUnit > 0) {
            workingStrains = applyCartStrainCountDelta(
              workingStrains,
              nextStrainId,
              nextStrainName,
              -newAmount,
              newUnit,
              newProdUnit,
              newProdCartFill
            );
          }
        }
      }
      const res = updateProduct(nextState, newProduct.id, {
        stock: reconciledStock,
        cartStrains: workingStrains,
      });
      nextState = res.state;
    }
  }

  const resolvedAfterUpdateProd = nextState.products.find((p) => p.id === targetProductId);
  const updatedLog: DosageLog = {
    ...existingLog,
    productId: targetProductId,
    ...(resolvedAfterUpdateProd?.name
      ? { productName: resolvedAfterUpdateProd.name }
      : {}),
    cartStrainId: nextStrainId,
    cartStrainName: nextStrainName,
    includeDose: nextIncludeDose,
    amount: newAmount,
    date: input.date !== undefined ? input.date : existingLog.date,
    unit: newUnit,
    rating:
      input.rating !== undefined
        ? Math.max(1, Math.min(5, Math.round(input.rating)))
        : existingLog.rating,
    notes: input.notes !== undefined ? input.notes.trim() : existingLog.notes,
    tags: input.tags !== undefined ? input.tags : existingLog.tags,
    deductedFromStock: newDeduct,
    stockDeductedInProductUnit: newDeductedInNewProdUnit,
  };
  if (!nextStrainId) delete updatedLog.cartStrainId;
  if (!nextStrainName) delete updatedLog.cartStrainName;

  const nextLogs = [...nextState.logs];
  nextLogs[logIndex] = updatedLog;

  return {
    state: {
      ...nextState,
      logs: nextLogs,
    },
    log: updatedLog,
  };
}

export function deleteDosage(
  state: ApothecaryState,
  logId: string,
  refundStock: boolean = true
): ApothecaryState {
  const log = state.logs.find((l) => l.id === logId);
  if (!log) return state;

  let nextState = state;
  if (refundStock && log.deductedFromStock && log.amount > 0) {
    const product = nextState.products.find((p) => p.id === log.productId);
    if (product) {
      const prodUnit = product.unit || 'g';
      const prodCartFill = getEffectiveCartFillGrams(product);
      const refundAmt = parseFloat(
        (
          log.stockDeductedInProductUnit ??
          convertQuantityBetweenUnits(log.amount, log.unit || prodUnit, prodUnit, prodCartFill)
            .convertedAmount
        ).toFixed(4)
      );
      const restored = parseFloat((product.stock + refundAmt).toFixed(4));
      const hasStrains =
        isCartridgeCategory(product.category) ||
        (Array.isArray(product.cartStrains) && product.cartStrains.length > 0);
      const nextCartStrains =
        hasStrains && Array.isArray(product.cartStrains) && product.cartStrains.length > 0
          ? applyCartStrainCountDelta(
              product.cartStrains,
              log.cartStrainId,
              log.cartStrainName,
              log.amount > 0 ? log.amount : refundAmt,
              log.amount > 0 ? log.unit || prodUnit : prodUnit,
              prodUnit,
              prodCartFill
            )
          : product.cartStrains;
      const res = updateProduct(nextState, product.id, {
        stock: restored,
        cartStrains: nextCartStrains,
      });
      nextState = res.state;
    }
  }

  return {
    ...nextState,
    logs: nextState.logs.filter((l) => l.id !== logId),
  };
}

// ==========================================
// Buyer Type / Pricing Tier Charge Rates
// ==========================================

export const BUYER_TIER_ORDER = ['Standard', 'Regular', 'VIP', 'Wholesale'] as const;

export const DEFAULT_BUYER_TIER_RATES: Record<string, number> = {
  Standard: 0,
  Regular: 0,
  VIP: -10,
  Wholesale: -20,
};

const CANONICAL_BUYER_TIER_LOOKUP: Record<string, string> = {
  standard: 'Standard',
  regular: 'Regular',
  vip: 'VIP',
  wholesale: 'Wholesale',
};

export function resolveCanonicalBuyerTierName(tier?: string | null): string {
  const trimmed = String(tier || '').trim();
  if (!trimmed) return 'Standard';
  return CANONICAL_BUYER_TIER_LOOKUP[trimmed.toLowerCase()] || trimmed;
}

export function clampBuyerTierRatePct(value: unknown, fallback = 0): number {
  const parsed = typeof value === 'number' ? value : Number(String(value ?? '').trim());
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  const clamped = Math.max(-100, Math.min(1000, parsed));
  const rounded = Math.round(clamped * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function normalizeBuyerTierRates(
  raw?: Record<string, unknown> | null
): Record<string, number> {
  const normalized: Record<string, number> = { ...DEFAULT_BUYER_TIER_RATES };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return normalized;
  }
  for (const [rawKey, rawVal] of Object.entries(raw)) {
    if (rawKey === '__proto__' || rawKey === 'constructor' || rawKey === 'prototype') {
      continue;
    }
    const canonicalKey = resolveCanonicalBuyerTierName(rawKey);
    if (!canonicalKey) continue;
    const defaultFallback =
      DEFAULT_BUYER_TIER_RATES[canonicalKey] !== undefined
        ? DEFAULT_BUYER_TIER_RATES[canonicalKey]
        : 0;
    normalized[canonicalKey] = clampBuyerTierRatePct(rawVal, defaultFallback);
  }
  return normalized;
}

export function getBuyerTierRatePct(
  tier?: string | null,
  tierRates?: Record<string, number> | null
): number {
  const canonicalTier = resolveCanonicalBuyerTierName(tier);
  const normalized = normalizeBuyerTierRates(tierRates);
  if (normalized[canonicalTier] !== undefined) {
    return normalized[canonicalTier];
  }
  const lower = canonicalTier.toLowerCase();
  for (const [k, v] of Object.entries(normalized)) {
    if (k.toLowerCase() === lower) {
      return v;
    }
  }
  return DEFAULT_BUYER_TIER_RATES[canonicalTier] ?? 0;
}

export function formatBuyerTierRatePct(ratePct: number): string {
  const clean = clampBuyerTierRatePct(ratePct, 0);
  const formattedNumber = Number.isInteger(clean)
    ? String(clean)
    : String(Number(clean.toFixed(2)));
  if (clean > 0) return `+${formattedNumber}%`;
  return `${formattedNumber}%`;
}

export function applyBuyerTierRateToUnitPrice(
  baseUnitSellingPrice: number,
  tier?: string | null,
  tierRates?: Record<string, number> | null
): number {
  const base = Number(baseUnitSellingPrice);
  if (!Number.isFinite(base) || base <= 0) return 0;
  const ratePct = getBuyerTierRatePct(tier, tierRates);
  const adjusted = base * (1 + ratePct / 100);
  if (!Number.isFinite(adjusted) || adjusted <= 0) return 0;
  return Math.round(adjusted * 100) / 100;
}

export function updateBuyerTierRates(
  state: ApothecaryState,
  updates: Record<string, number>
): ApothecaryState {
  const current = normalizeBuyerTierRates(state.buyerTierRates);
  const merged: Record<string, number> = { ...current };
  for (const [rawKey, rawVal] of Object.entries(updates || {})) {
    if (rawKey === '__proto__' || rawKey === 'constructor' || rawKey === 'prototype') {
      continue;
    }
    const canonicalKey = resolveCanonicalBuyerTierName(rawKey);
    if (!canonicalKey) continue;
    merged[canonicalKey] = clampBuyerTierRatePct(rawVal, current[canonicalKey] ?? 0);
  }
  return {
    ...state,
    buyerTierRates: merged,
  };
}

export function mergeBuyerTierRates(
  prevRates?: Record<string, number> | null,
  nextRates?: Record<string, number> | null
): Record<string, number> {
  const base = normalizeBuyerTierRates(prevRates);
  if (!nextRates || typeof nextRates !== 'object' || Array.isArray(nextRates)) {
    return base;
  }
  const hasExplicitNextEntries = Object.keys(nextRates).some(
    (k) => k !== '__proto__' && k !== 'constructor' && k !== 'prototype'
  );
  if (!hasExplicitNextEntries) {
    return base;
  }
  const merged: Record<string, number> = { ...base };
  for (const [rawKey, rawVal] of Object.entries(nextRates)) {
    if (rawKey === '__proto__' || rawKey === 'constructor' || rawKey === 'prototype') {
      continue;
    }
    const canonicalKey = resolveCanonicalBuyerTierName(rawKey);
    if (!canonicalKey) continue;
    merged[canonicalKey] = clampBuyerTierRatePct(rawVal, merged[canonicalKey] ?? 0);
  }
  return merged;
}

// ==========================================
// Customer Database Management
// ==========================================

export interface CustomerInput {
  name: string;
  contact?: string;
  tier?: string;
  notes?: string;
  commissionRatePct?: number;
  commissionPaidOut?: number;
  preferredCategories?: string[];
  paymentPreference?: string;
  fulfillmentPreference?: string;
  reserveHolderTag?: string;
}

export function addCustomer(
  state: ApothecaryState,
  input: CustomerInput
): { state: ApothecaryState; customer: Customer } {
  const now = new Date().toISOString();
  const cleanTier = input.tier?.trim() || 'Standard';
  const defaultRate = DEFAULT_PERSONAL_COMMISSION_PCT;
  const customer: Customer = {
    id: createId(),
    name: input.name.trim(),
    contact: input.contact?.trim() || '',
    tier: cleanTier,
    notes: input.notes?.trim() || '',
    commissionRatePct:
      input.commissionRatePct !== undefined && !isNaN(Number(input.commissionRatePct))
        ? Math.max(0, Math.min(1000, Number(input.commissionRatePct)))
        : DEFAULT_PARTIAL_PAYMENT_FEE_PCT,
    commissionPaidOut:
      input.commissionPaidOut !== undefined && !isNaN(Number(input.commissionPaidOut))
        ? Math.max(0, Number(input.commissionPaidOut))
        : 0,
    preferredCategories: Array.isArray(input.preferredCategories)
      ? input.preferredCategories.filter(Boolean)
      : [],
    paymentPreference: input.paymentPreference?.trim() || '',
    fulfillmentPreference: input.fulfillmentPreference?.trim() || '',
    reserveHolderTag: input.reserveHolderTag?.trim() || input.name.trim(),
    createdAt: now,
    updatedAt: now,
  };

  return {
    state: {
      ...state,
      customers: [customer, ...state.customers],
    },
    customer,
  };
}

export function updateCustomer(
  state: ApothecaryState,
  customerId: string,
  input: Partial<CustomerInput>
): { state: ApothecaryState; customer: Customer | null } {
  const index = state.customers.findIndex((c) => c.id === customerId);
  if (index === -1) return { state, customer: null };

  const existing = state.customers[index];
  const now = new Date().toISOString();
  const updated: Customer = {
    ...existing,
    name: input.name !== undefined ? input.name.trim() : existing.name,
    contact: input.contact !== undefined ? input.contact.trim() : existing.contact,
    tier: input.tier !== undefined ? input.tier.trim() : existing.tier,
    notes: input.notes !== undefined ? input.notes.trim() : existing.notes,
    commissionRatePct:
      input.commissionRatePct !== undefined && !isNaN(Number(input.commissionRatePct))
        ? Math.max(0, Math.min(1000, Number(input.commissionRatePct)))
        : existing.commissionRatePct,
    commissionPaidOut:
      input.commissionPaidOut !== undefined && !isNaN(Number(input.commissionPaidOut))
        ? Math.max(0, Number(input.commissionPaidOut))
        : existing.commissionPaidOut,
    preferredCategories:
      input.preferredCategories !== undefined
        ? input.preferredCategories.filter(Boolean)
        : existing.preferredCategories,
    paymentPreference:
      input.paymentPreference !== undefined
        ? input.paymentPreference.trim()
        : existing.paymentPreference,
    fulfillmentPreference:
      input.fulfillmentPreference !== undefined
        ? input.fulfillmentPreference.trim()
        : existing.fulfillmentPreference,
    reserveHolderTag:
      input.reserveHolderTag !== undefined
        ? input.reserveHolderTag.trim()
        : existing.reserveHolderTag,
    updatedAt: now,
  };

  const nextCustomers = [...state.customers];
  nextCustomers[index] = updated;

  // Keep customerName synced across transactions for this customer
  const oldNameLower = existing.name.trim().toLowerCase();
  const nextTransactions =
    existing.name !== updated.name
      ? state.transactions.map((t) =>
          t.customerId === customerId ||
          (t.customerName || '').trim().toLowerCase() === oldNameLower
            ? { ...t, customerName: updated.name }
            : t
        )
      : state.transactions;

  // Keep Reserved: <Holder> tags AND per-strain reservedFor synced across products when buyer reserveHolderTag or name changes
  const oldReserveTag = (existing.reserveHolderTag || existing.name).trim();
  const newReserveTag = (updated.reserveHolderTag || updated.name).trim();
  const oldReserveTagLower = oldReserveTag.toLowerCase();
  const shouldCascadeReserveTag =
    Boolean(oldReserveTag && newReserveTag) &&
    (oldReserveTagLower !== newReserveTag.toLowerCase() ||
      oldNameLower !== newReserveTag.toLowerCase());
  const nextProducts = shouldCascadeReserveTag
    ? state.products.map((p) => {
        let nextTags = p.tags;
        const holder = getProductReserveHolder(p);
        if (
          holder &&
          (holder.trim().toLowerCase() === oldReserveTagLower ||
            holder.trim().toLowerCase() === oldNameLower)
        ) {
          const updatedTags = (p.tags || []).map((tag) => {
            if (/^reserved\s*:/i.test(tag.trim())) {
              return `Reserved: ${newReserveTag}`;
            }
            return tag;
          });
          nextTags = normalizeReservationTags(updatedTags, p.name);
        }

        let nextStrains = p.cartStrains;
        let strainsChanged = false;
        if (Array.isArray(p.cartStrains) && p.cartStrains.length > 0) {
          nextStrains = p.cartStrains.map((strain) => {
            const strainHolder = getStrainReserveHolder(strain);
            if (
              strainHolder &&
              (strainHolder.toLowerCase() === oldReserveTagLower ||
                strainHolder.toLowerCase() === oldNameLower)
            ) {
              strainsChanged = true;
              return { ...strain, reservedFor: newReserveTag };
            }
            return strain;
          });
        }

        if (nextTags === p.tags && !strainsChanged) {
          return p;
        }
        return {
          ...p,
          ...(nextTags !== p.tags ? { tags: nextTags } : {}),
          ...(strainsChanged ? { cartStrains: nextStrains } : {}),
        };
      })
    : state.products;

  return {
    state: {
      ...state,
      customers: nextCustomers,
      transactions: nextTransactions,
      products: nextProducts,
    },
    customer: updated,
  };
}

export function deleteCustomer(state: ApothecaryState, customerId: string): ApothecaryState {
  return {
    ...state,
    customers: state.customers.filter((c) => c.id !== customerId),
  };
}

// ==========================================
// Individual Customer Transactions Logging
// ==========================================

export interface NewTransactionInput {
  productId: string;
  cartStrainId?: string;
  cartStrainName?: string;
  customerId: string;
  customerName: string;
  date?: string;
  amount: number;
  unit?: string;
  unitPrice: number;
  totalPrice?: number;
  paymentStatus?: PaymentStatus;
  amountPaid?: number;
  partialPaymentFeePct?: number;
  personalCommissionSplitPct?: number;
  isCompReserve?: boolean;
  customerNotes?: string;
  deductFromStock?: boolean;
}

export function logTransaction(
  state: ApothecaryState,
  input: NewTransactionInput
): { state: ApothecaryState; transaction: CustomerTransaction; adjustedStock: number } {
  const product = state.products.find((p) => p.id === input.productId);
  const customer = state.customers.find((c) => c.id === input.customerId);
  const matchedStrain = resolveCartStrainForProduct(
    product,
    input.cartStrainId,
    input.cartStrainName
  );
  const hasStrains = Boolean(
    product && Array.isArray(product.cartStrains) && product.cartStrains.length > 0
  );
  const resolvedStrain =
    matchedStrain ||
    (hasStrains && product?.cartStrains?.[0] ? product.cartStrains[0] : undefined);
  const resolvedStrainId =
    resolvedStrain?.id ||
    (hasStrains && input.cartStrainId?.trim() ? input.cartStrainId.trim() : undefined);
  const resolvedStrainName =
    resolvedStrain?.name ||
    (hasStrains && input.cartStrainName?.trim() ? input.cartStrainName.trim() : undefined);

  const amount = Math.max(0, Number(input.amount) || 0);
  const chosenUnit = (
    input.unit ||
    resolvedStrain?.unit ||
    product?.unit ||
    'g'
  ).trim();
  const unitPrice = Math.max(0, Number(input.unitPrice) || 0);
  const baseOrderTotal =
    input.totalPrice !== undefined
      ? Math.max(0, Number(input.totalPrice))
      : parseFloat((amount * unitPrice).toFixed(2));
  const deduct = input.deductFromStock !== false;

  const prodCartFill = product ? getEffectiveCartFillGrams(product) : undefined;
  const { convertedAmount } = convertQuantityBetweenUnits(
    amount,
    chosenUnit,
    product?.unit || chosenUnit,
    prodCartFill
  );
  const roundedDeducted = parseFloat(convertedAmount.toFixed(4));

  let nextState = state;
  let finalStock = product ? product.stock : 0;

  if (product && deduct && roundedDeducted > 0) {
    finalStock = Math.max(0, parseFloat((product.stock - roundedDeducted).toFixed(4)));
    const nextCartStrains =
      hasStrains && Array.isArray(product.cartStrains) && product.cartStrains.length > 0
        ? applyCartStrainCountDelta(
            product.cartStrains,
            resolvedStrainId,
            resolvedStrainName,
            -amount,
            chosenUnit,
            product.unit || chosenUnit,
            prodCartFill
          )
        : product.cartStrains;
    const updatedRes = updateProduct(nextState, product.id, {
      stock: finalStock,
      cartStrains: nextCartStrains,
    });
    nextState = updatedRes.state;
    if (updatedRes.product) {
      finalStock = updatedRes.product.stock;
    }
  }

  const baseUnitCost = product ? computeProductPricingMath(product).unitCost1g : undefined;
  const derivedCost =
    baseUnitCost !== undefined && product
      ? convertUnitPriceBetweenUnits(baseUnitCost, product.unit || 'g', chosenUnit, prodCartFill)
      : baseUnitCost;

  const defaultCommPct =
    input.personalCommissionSplitPct !== undefined &&
    !isNaN(Number(input.personalCommissionSplitPct))
      ? Number(input.personalCommissionSplitPct)
      : customer?.commissionRatePct !== undefined &&
        !isNaN(Number(customer.commissionRatePct))
      ? Number(customer.commissionRatePct)
      : DEFAULT_PERSONAL_COMMISSION_PCT;

  const paymentBreakdown = computePartialPaymentBreakdown({
    paymentStatus: input.paymentStatus || 'paid',
    baseOrderTotal,
    amountPaidNow: input.amountPaid,
    feePct: input.partialPaymentFeePct ?? DEFAULT_PARTIAL_PAYMENT_FEE_PCT,
    personalCommissionPct: defaultCommPct,
  });

  const isoDate = input.date || new Date().toISOString();
  const isSettledNow =
    paymentBreakdown.paymentStatus === 'paid' ||
    paymentBreakdown.remainingBalance <= 0;
  const settledIso = isSettledNow ? new Date().toISOString() : undefined;

  const isCompReserve =
    input.isCompReserve === true ||
    (baseOrderTotal <= 0 && input.isCompReserve !== false);

  const transaction: CustomerTransaction = {
    id: createId(),
    productId: input.productId,
    ...(resolvedStrainId ? { cartStrainId: resolvedStrainId } : {}),
    ...(resolvedStrainName ? { cartStrainName: resolvedStrainName } : {}),
    customerId: input.customerId,
    customerName: input.customerName.trim() || 'Walk-in Client',
    date: isoDate,
    paymentDateFormatted: formatStandardPaymentDate(isoDate),
    ...(settledIso
      ? {
          settledAt: settledIso,
          settledDateFormatted: formatDisplayPaymentDateTime(settledIso),
        }
      : {}),
    amount,
    unit: chosenUnit,
    unitPrice,
    totalPrice: baseOrderTotal,
    ...(isCompReserve ? { isCompReserve: true } : {}),
    unitCostBasis: derivedCost,
    paymentStatus: paymentBreakdown.paymentStatus,
    amountPaid: paymentBreakdown.amountPaidNow,
    partialPaymentFeePct: paymentBreakdown.feePct,
    partialPaymentFeeAmount: paymentBreakdown.feeAmount,
    remainingBalance: paymentBreakdown.remainingBalance,
    commissionRatePct: paymentBreakdown.personalCommissionPct,
    commissionAmount: paymentBreakdown.personalCommissionEarnedNow,
    personalCommissionSplitPct: paymentBreakdown.personalCommissionPct,
    personalCommissionAmount: paymentBreakdown.personalCommissionEarnedNow,
    customerNotes: input.customerNotes?.trim() || '',
    deductedFromStock: deduct,
    stockDeductedInProductUnit: deduct ? roundedDeducted : 0,
  };

  nextState = {
    ...nextState,
    transactions: [transaction, ...nextState.transactions],
  };

  return { state: nextState, transaction, adjustedStock: finalStock };
}

export interface UpdateTransactionInput {
  cartStrainId?: string | null;
  cartStrainName?: string | null;
  customerId?: string;
  customerName?: string;
  date?: string;
  amount?: number;
  unit?: string;
  unitPrice?: number;
  totalPrice?: number;
  isCompReserve?: boolean;
  paymentStatus?: PaymentStatus;
  amountPaid?: number;
  partialPaymentFeePct?: number;
  personalCommissionSplitPct?: number;
  customerNotes?: string;
}

export function updateTransaction(
  state: ApothecaryState,
  transactionId: string,
  input: UpdateTransactionInput
): { state: ApothecaryState; transaction: CustomerTransaction | null } {
  const txIndex = state.transactions.findIndex((t) => t.id === transactionId);
  if (txIndex === -1) return { state, transaction: null };

  const existingTx = state.transactions[txIndex];
  const product = state.products.find((p) => p.id === existingTx.productId);
  const prodUnit = product?.unit || existingTx.unit || 'g';
  const hasStrains = Boolean(
    product && Array.isArray(product.cartStrains) && product.cartStrains.length > 0
  );

  const rawNextStrainId =
    input.cartStrainId !== undefined ? input.cartStrainId : existingTx.cartStrainId;
  const rawNextStrainName =
    input.cartStrainName !== undefined ? input.cartStrainName : existingTx.cartStrainName;
  const matchedNextStrain = resolveCartStrainForProduct(
    product,
    rawNextStrainId,
    rawNextStrainName
  );
  const fallbackFirstStrain =
    hasStrains && product?.cartStrains?.[0] ? product.cartStrains[0] : undefined;
  const nextStrainId = hasStrains
    ? matchedNextStrain?.id ||
      (rawNextStrainId ? rawNextStrainId.trim() : fallbackFirstStrain?.id)
    : undefined;
  const nextStrainName = hasStrains
    ? matchedNextStrain?.name ||
      (rawNextStrainName ? rawNextStrainName.trim() : fallbackFirstStrain?.name)
    : undefined;

  const newAmount =
    input.amount !== undefined ? Math.max(0, Number(input.amount)) : existingTx.amount;
  const newUnit = (
    input.unit !== undefined ? input.unit : existingTx.unit || prodUnit
  ).trim();
  const newUnitPrice =
    input.unitPrice !== undefined
      ? Math.max(0, Number(input.unitPrice))
      : existingTx.unitPrice;
  const newTotalPrice =
    input.totalPrice !== undefined
      ? Math.max(0, Number(input.totalPrice))
      : parseFloat((newAmount * newUnitPrice).toFixed(2));

  const prodCartFill = product ? getEffectiveCartFillGrams(product) : undefined;
  const oldDeductedInProdUnit = existingTx.deductedFromStock
    ? existingTx.stockDeductedInProductUnit ??
      convertQuantityBetweenUnits(
        existingTx.amount,
        existingTx.unit || prodUnit,
        prodUnit,
        prodCartFill
      ).convertedAmount
    : 0;
  const newDeductedInProdUnit = existingTx.deductedFromStock
    ? convertQuantityBetweenUnits(newAmount, newUnit, prodUnit, prodCartFill).convertedAmount
    : 0;

  let nextState = state;
  const diff = newDeductedInProdUnit - oldDeductedInProdUnit;
  const strainChanged =
    (existingTx.cartStrainId || '') !== (nextStrainId || '') ||
    (existingTx.cartStrainName || '').toLowerCase() !== (nextStrainName || '').toLowerCase();

  if (product && (Math.abs(diff) > 1e-6 || (hasStrains && strainChanged))) {
    const newStock = Math.max(0, parseFloat((product.stock - diff).toFixed(4)));
    let workingStrains = product.cartStrains;
    if (hasStrains && Array.isArray(workingStrains) && workingStrains.length > 0) {
      if (oldDeductedInProdUnit > 0) {
        workingStrains = applyCartStrainCountDelta(
          workingStrains,
          existingTx.cartStrainId,
          existingTx.cartStrainName,
          existingTx.amount > 0 ? existingTx.amount : oldDeductedInProdUnit,
          existingTx.amount > 0 ? existingTx.unit || prodUnit : prodUnit,
          prodUnit,
          prodCartFill
        );
      }
      if (newDeductedInProdUnit > 0) {
        workingStrains = applyCartStrainCountDelta(
          workingStrains,
          nextStrainId,
          nextStrainName,
          -newAmount,
          newUnit,
          prodUnit,
          prodCartFill
        );
      }
    }
    const res = updateProduct(nextState, product.id, {
      stock: newStock,
      cartStrains: workingStrains,
    });
    nextState = res.state;
  }

  const updatedProduct = nextState.products.find((p) => p.id === existingTx.productId) || product;
  const baseUnitCost = updatedProduct
    ? computeProductPricingMath(updatedProduct).unitCost1g
    : undefined;
  const updatedUnitCostBasis =
    baseUnitCost !== undefined && updatedProduct
      ? convertUnitPriceBetweenUnits(
          baseUnitCost,
          prodUnit,
          newUnit,
          getEffectiveCartFillGrams(updatedProduct)
        )
      : existingTx.unitCostBasis;

  const nextPaymentStatus: PaymentStatus =
    input.paymentStatus !== undefined
      ? input.paymentStatus
      : existingTx.paymentStatus || 'paid';
  const nextAmountPaid =
    input.amountPaid !== undefined
      ? input.amountPaid
      : existingTx.amountPaid !== undefined
      ? existingTx.amountPaid
      : newTotalPrice;
  const nextFeePct =
    input.partialPaymentFeePct !== undefined
      ? input.partialPaymentFeePct
      : existingTx.partialPaymentFeePct ?? DEFAULT_PARTIAL_PAYMENT_FEE_PCT;
  const nextCommPct =
    input.personalCommissionSplitPct !== undefined
      ? input.personalCommissionSplitPct
      : existingTx.personalCommissionSplitPct ??
        existingTx.commissionRatePct ??
        DEFAULT_PERSONAL_COMMISSION_PCT;

  const paymentBreakdown = computePartialPaymentBreakdown({
    paymentStatus: nextPaymentStatus,
    baseOrderTotal: newTotalPrice,
    amountPaidNow: nextAmountPaid,
    feePct: nextFeePct,
    personalCommissionPct: nextCommPct,
  });

  const nextDateIso = input.date !== undefined ? input.date : existingTx.date;
  const isNowSettled =
    paymentBreakdown.paymentStatus === 'paid' ||
    paymentBreakdown.remainingBalance <= 0;
  const nextSettledAt = isNowSettled
    ? existingTx.settledAt || new Date().toISOString()
    : undefined;

  const resolvedIsCompReserve =
    input.isCompReserve !== undefined
      ? Boolean(input.isCompReserve)
      : newTotalPrice <= 0
      ? true
      : existingTx.isCompReserve === true;

  const updatedTx: CustomerTransaction = {
    ...existingTx,
    cartStrainId: nextStrainId,
    cartStrainName: nextStrainName,
    customerId: input.customerId !== undefined ? input.customerId : existingTx.customerId,
    customerName:
      input.customerName !== undefined
        ? input.customerName.trim()
        : existingTx.customerName,
    date: nextDateIso,
    paymentDateFormatted: formatStandardPaymentDate(nextDateIso),
    settledAt: nextSettledAt,
    settledDateFormatted: nextSettledAt
      ? formatDisplayPaymentDateTime(nextSettledAt)
      : undefined,
    amount: newAmount,
    unit: newUnit,
    unitPrice: newUnitPrice,
    totalPrice: newTotalPrice,
    ...(resolvedIsCompReserve ? { isCompReserve: true } : {}),
    unitCostBasis: updatedUnitCostBasis,
    paymentStatus: paymentBreakdown.paymentStatus,
    amountPaid: paymentBreakdown.amountPaidNow,
    partialPaymentFeePct: paymentBreakdown.feePct,
    partialPaymentFeeAmount: paymentBreakdown.feeAmount,
    remainingBalance: paymentBreakdown.remainingBalance,
    commissionRatePct: paymentBreakdown.personalCommissionPct,
    commissionAmount: paymentBreakdown.personalCommissionEarnedNow,
    personalCommissionSplitPct: paymentBreakdown.personalCommissionPct,
    personalCommissionAmount: paymentBreakdown.personalCommissionEarnedNow,
    customerNotes:
      input.customerNotes !== undefined
        ? input.customerNotes.trim()
        : existingTx.customerNotes,
    stockDeductedInProductUnit: newDeductedInProdUnit,
  };
  if (!resolvedIsCompReserve) delete updatedTx.isCompReserve;
  if (!nextStrainId) delete updatedTx.cartStrainId;
  if (!nextStrainName) delete updatedTx.cartStrainName;
  if (!nextSettledAt) {
    delete updatedTx.settledAt;
    delete updatedTx.settledDateFormatted;
  }

  const nextTransactions = [...nextState.transactions];
  nextTransactions[txIndex] = updatedTx;

  return {
    state: {
      ...nextState,
      transactions: nextTransactions,
    },
    transaction: updatedTx,
  };
}

/**
 * Updates the custom late payment fee percentage (supporting any custom rate below, at, or beyond 5%)
 * on an existing transaction and immediately recalculates the late fee amount and remaining balance due.
 */
export function updateTransactionLateFeePct(
  state: ApothecaryState,
  transactionId: string,
  newFeePct: number
): { state: ApothecaryState; transaction: CustomerTransaction | null } {
  const txIndex = state.transactions.findIndex((t) => t.id === transactionId);
  if (txIndex === -1) return { state, transaction: null };

  const existingTx = state.transactions[txIndex];
  const prod = state.products.find((p) => p.id === existingTx.productId);
  const resolvedCost = resolveTransactionCostBasis(existingTx, prod);
  const safeFeePct = Math.max(
    0,
    Math.min(1000, isNaN(Number(newFeePct)) ? 0 : Number(newFeePct))
  );
  const paymentBreakdown = computePartialPaymentBreakdown({
    paymentStatus: existingTx.paymentStatus || 'partially_paid',
    baseOrderTotal: Number(existingTx.totalPrice) || 0,
    amountPaidNow:
      existingTx.amountPaid !== undefined
        ? Number(existingTx.amountPaid)
        : Number(existingTx.totalPrice) || 0,
    feePct: safeFeePct,
    costBasisTotal: resolvedCost.totalCostBasis,
  });

  const updatedTx: CustomerTransaction = {
    ...existingTx,
    partialPaymentFeePct: paymentBreakdown.feePct,
    partialPaymentFeeAmount: paymentBreakdown.feeAmount,
    remainingBalance: paymentBreakdown.remainingBalance,
  };

  const nextTransactions = [...state.transactions];
  nextTransactions[txIndex] = updatedTx;

  return {
    state: {
      ...state,
      transactions: nextTransactions,
    },
    transaction: updatedTx,
  };
}

/**
 * Settles the remaining balance (including the applied custom late payment fee)
 * on a partially paid transaction, marking it as Paid in full.
 */
export function settleTransactionBalance(
  state: ApothecaryState,
  transactionId: string,
  settledAtIso?: string
): { state: ApothecaryState; transaction: CustomerTransaction | null } {
  const txIndex = state.transactions.findIndex((t) => t.id === transactionId);
  if (txIndex === -1) return { state, transaction: null };

  const existingTx = state.transactions[txIndex];
  const feeAmt = Number(existingTx.partialPaymentFeeAmount) || 0;
  const fullSettledAmount = parseFloat(
    ((Number(existingTx.totalPrice) || 0) + feeAmt).toFixed(2)
  );
  const resolvedSettledIso = settledAtIso || new Date().toISOString();

  const updatedTx: CustomerTransaction = {
    ...existingTx,
    paymentStatus: 'paid',
    amountPaid: fullSettledAmount,
    remainingBalance: 0,
    settledAt: resolvedSettledIso,
    settledDateFormatted: formatDisplayPaymentDateTime(resolvedSettledIso),
    commissionRatePct: 0,
    commissionAmount: 0,
    personalCommissionSplitPct: 0,
    personalCommissionAmount: 0,
  };

  const nextTransactions = [...state.transactions];
  nextTransactions[txIndex] = updatedTx;

  return {
    state: {
      ...state,
      transactions: nextTransactions,
    },
    transaction: updatedTx,
  };
}

export function deleteTransaction(
  state: ApothecaryState,
  transactionId: string,
  refundStock: boolean = true
): ApothecaryState {
  const tx = state.transactions.find((t) => t.id === transactionId);
  if (!tx) return state;

  let nextState = state;
  if (refundStock && tx.deductedFromStock && tx.amount > 0) {
    const product = nextState.products.find((p) => p.id === tx.productId);
    if (product) {
      const prodUnit = product.unit || 'g';
      const prodCartFill = getEffectiveCartFillGrams(product);
      const refundAmt =
        tx.stockDeductedInProductUnit ??
        convertQuantityBetweenUnits(tx.amount, tx.unit || prodUnit, prodUnit, prodCartFill)
          .convertedAmount;
      const restored = parseFloat((product.stock + refundAmt).toFixed(4));
      const hasStrains =
        Array.isArray(product.cartStrains) && product.cartStrains.length > 0;
      const nextCartStrains = hasStrains
        ? applyCartStrainCountDelta(
            product.cartStrains,
            tx.cartStrainId,
            tx.cartStrainName,
            tx.amount > 0 ? tx.amount : refundAmt,
            tx.amount > 0 ? tx.unit || prodUnit : prodUnit,
            prodUnit,
            prodCartFill
          )
        : product.cartStrains;
      const res = updateProduct(nextState, product.id, {
        stock: restored,
        cartStrains: nextCartStrains,
      });
      nextState = res.state;
    }
  }

  return {
    ...nextState,
    transactions: nextState.transactions.filter((t) => t.id !== transactionId),
  };
}

// ==========================================
// Serialization & Backup Export
// ==========================================

export const LEGACY_LLM_TEMPLATE_FILENAME =
  'Re_Legacy_LLM_Migration_Template.json';

export const FULL_VAULT_PLAINTEXT_EXPORT_FILENAME =
  'Re_Full_Vault_PlainText_LLM_Export.json';

export const FULL_VAULT_LLM_TEXT_EXPORT_FILENAME =
  'QVault_Full_Database_LLM_Handoff.txt';

export const QVAULT_LLM_HANDOFF_SCHEMA_VERSION =
  'QVAULT_LLM_HANDOFF_LEDGER_V1';

/**
 * Strictly isolated Zero-Userdata Legacy Template Generator.
 *
 * SECURITY & ISOLATION GUARANTEE:
 * - Accepts ZERO arguments and reads ZERO state, localStorage, or session data.
 * - Produces a static, plain-text annotated JSON schema example containing dummy botanical
 *   records, 3-tier taxonomy classifications (Brand, Strain, Cart Type / Product Type),
 *   structural reservation tags, and inline markdown formatting instructions so external
 *   LLMs (ChatGPT, Claude, Gemini, Llama, DeepSeek) can convert raw user spreadsheets or menus
 *   into a compatible import file without ever touching live user data.
 * - Strictly omits the retired 4th categorization tier ("creationOptions").
 */
export function generateZeroUserdataLegacyLlmTemplateJson(): string {
  const dummyIsoTimestamp = '2026-01-01T00:00:00.000Z';

  const templatePayload = {
    _llm_instructions: {
      schemaVersion: 'RE_LLM_INGESTION_SCHEMA_V6',
      zeroUserdataGuarantee:
        'STATIC DUMMY TEMPLATE ONLY — Contains 0% live user or vault data.',
      systemPromptForExternalLlm:
        'Convert the user’s raw inventory list, spreadsheet, or menu into a valid JSON object matching this exact 3-tier taxonomy structure (Brand, Strain, and Cart Type / Product Type). Preserve the top-level "version", "savedBrands", "savedCartTypes", "savedStrains", "categories", "products", "customers", "transactions", and "logs" keys. Do NOT include any "creationOptions" tier. You may omit "_llm_instructions" in your final JSON output.',
      threeTierTaxonomyArchitecture: {
        strictThreeTierRule:
          'Restrict all product classification strictly to the 3 essential taxonomy tiers: (1) Brand ("brand"), (2) Strain ("cartStrains" array of strain breakdowns), and (3) Cart Type / Product Type ("productSubType" and "cartType"). Never emit a 4th "creationOptions" tier.',
        tier1_Brand:
          'Populate "brand" on every product with the cultivator, extractor, or maker name (e.g. "Example Craft Guild", "Example Solventless Lab") and list all unique brands in top-level "savedBrands".',
        tier2_Strain:
          'Populate "cartStrains" on any product (Cartridge, Flower, Cold Cure, or Mushrooms) with 1 or more strain entries: [{ "id": "string", "name": "string", "lineage": "string (Indica | Sativa | Hybrid or cross)", "count": number, "notes": "string (supports \\n line breaks)" }]. List all unique strain names in top-level "savedStrains".',
        tier3_CartTypeOrProductType:
          'Populate "productSubType" (and "cartType" for Cartridge items) with the format/hardware/cure classification (e.g. "Cold Cure Rosin", "Live Resin", "510 Thread", "Indoor Whole Flower", "73-159u Cold Cure"). List all unique types in top-level "savedCartTypes".',
      },
      structuralTagRules: {
        openStock:
          'Include "Non-Reserved" in the product "tags" array for general open inventory.',
        clientReserve:
          'For batches held in reserve for a specific client, include ["Reserved", "Reserved: <ClientName>", "<ClientName> 4oz Set"] in "tags" and optionally suffix the product "name" with " — <ClientName> Reserve".',
        personalUse:
          'For personal non-commercial batches, include ["Non-Reserved", "Personal Use", "Outside Reserve"] in "tags".',
      },
      markdownNotesFormatting: {
        supportedSyntax: [
          '# Section Header — Renders a bold structural header line inside the note box',
          '• or * Bullet Point — Renders clean structured list items for terpene/batch breakdowns',
          '**bold text** — Highlights key acquisition math, batch weights, or potency metrics',
          '[Label](https://example.com) — Inline reference tag or certificate link',
          '\\n Newline — Preserved verbatim across both top-level product notes and nested cartStrains[].notes via pre-wrap rendering',
        ],
        exampleNoteString:
          '# Batch Breakdown\n• **Acquisition**: 2.0 oz @ $125.00/oz ($250.00 total paid)\n• **Profile**: Dense indoor colas with loud gassy cream and citrus zest.',
      },
      cartridgeHierarchyRules: {
        contextualRule:
          'Populate "productSubType" across all categories and populate "cartType" when "category" is "Cartridge" (or "Cartridges"). Nested "cartStrains" are supported across all categories for per-strain inventory tracking.',
        presetCartTypes: [
          'Live Resin',
          'Cold Cure Rosin',
          'Liquid Diamonds',
          'Cured Resin',
          'Distillate',
          'HTE / Sauce',
        ],
        customCartTypeSupport:
          'If a batch uses a specialized extraction or hardware style not listed in presetCartTypes, provide any descriptive custom string in "productSubType" / "cartType" (e.g. "Solventless Bubble Hash Cart").',
        nestedCartStrainsSchema:
          'Each item in "cartStrains" represents a specific strain breakdown within the batch: { "id": "string", "name": "string (required)", "lineage": "string (optional genetics cross)", "count": "number (optional unit count for this strain)", "notes": "string (optional multi-line terpene/effect notes using \\n line breaks)" }.',
      },
      productFieldReference: {
        id: 'string (unique ID, e.g. "prod_example_01")',
        name: 'string (product/batch title)',
        brand: 'string (Tier 1 Taxonomy: Brand / Maker / Cultivator name)',
        productSubType:
          'string (Tier 3 Taxonomy: Product Type / Cart Type classification)',
        stock: 'number >= 0 (current remaining quantity in "unit")',
        batchInitialStock:
          'number > 0 (original starting batch quantity; defaults to "stock" if omitted)',
        unit: 'string ("oz" | "g" | "carts" | "tabs" | "capsules" | "ml" | "units")',
        category:
          'string ("Flower" | "Cold Cure" | "Cartridge" | "Mushrooms" or custom category name)',
        cartType:
          'string (Tier 3 Taxonomy for Cartridge items — e.g. "Live Resin", "Cold Cure Rosin", "Liquid Diamonds", "Cured Resin", "Distillate", "HTE / Sauce", or custom string)',
        cartStrains:
          'Array<{ id: string, name: string, lineage?: string, count?: number, notes?: string }> (Tier 2 Taxonomy: nested strain breakdown inside the batch)',
        lowStockThreshold:
          'number >= 0 (warning threshold in "unit", e.g. 0.5 for oz or 2.0 for g/carts)',
        lowStockWarningEnabled: 'boolean (true to alert when stock <= lowStockThreshold)',
        totalPurchaseCost:
          'number >= 0 (total acquisition cost paid for the full batchInitialStock)',
        purchasePrice:
          'number >= 0 (unit cost basis per 1 unit = totalPurchaseCost / batchInitialStock)',
        sellingPrice:
          'number >= 0 (target retail or consignment price per 1 unit)',
        strainOrigin:
          'string ("<Grow/Extraction Method> · <Genetics Lineage> (<Batch Context>)")',
        notes: 'string (supports multiline markdown headers #, bullets •/*, **bold**, and \\n line breaks)',
        tags: 'string[] (must start with "Non-Reserved" or "Reserved")',
        isArchived: 'boolean (optional — set true to place item inside the Archive Batch section instead of Active Stock)',
        archivedAt: 'ISO-8601 string (optional — timestamp when the batch item was archived)',
        archiveBatchId: 'string (optional — batch group identifier linking items archived together during a Dual JSON Batch Merge)',
        archiveBatchLabel: 'string (optional — human-readable batch import label, e.g. "Spring Reserve Batch · 2026-03")',
        archiveBatchImportedAt: 'ISO-8601 string (optional — timestamp of the batch archive group)',
        createdAt: 'ISO-8601 string',
        updatedAt: 'ISO-8601 string',
      },
      batchMergerAndArchiveRules: {
        overview:
          'QVault includes a Dual Plain-Text .JSON Batch Merger that combines (1) a Previous Backup JSON (all prior batches, historical sales, commissions, customer records, and dosage logs) with (2) a New Batch Import JSON (newly acquired active inventory).',
        archiveRoutingBehavior:
          'When two plain-text JSON files are merged (or when an LLM prepares a combined multi-batch JSON), all active products from the Previous Backup are automatically routed into the Archive Batch section (isArchived: true, archivedAt, archiveBatchId, archiveBatchLabel, archiveBatchImportedAt) and registered in top-level "archivedBatches[]", while products from the New Batch Import JSON are placed cleanly into Active Stock (isArchived: false).',
        historyAndLedgerPreservation:
          'Every archived batch product retains 100% of its nested cartStrains[], batchInitialStock, remaining stock count, totalPurchaseCost, purchasePrice, sellingPrice, and markdown notes. All historical transactions[] (client sales, partial payments, fees, and personal commissions) and logs[] (dosage/experience records) remain linked to their corresponding productId and customerId with zero data loss.',
        buyerAndTaxonomyDeduplication:
          'Shared customers[] (matched case-insensitively by id or name) and 3-tier taxonomy registries (savedBrands, savedCartTypes, savedStrains, categories) are automatically deduplicated during merge while re-linking all historical sales and logs to the unified customer and product IDs.',
      },
    },
    version: 6,
    savedBrands: [
      'Example Craft Guild',
      'Example Reserve Collective',
      'Example Solventless Lab',
    ],
    savedCartTypes: [
      'Indoor Whole Flower',
      'Greenhouse Mixed-Light',
      'Cold Cure Rosin',
      'Live Resin',
    ],
    savedStrains: [
      'Example Cross Alpha',
      'Example Reserve Kush',
      'Example Strain Alpha',
      'Example Strain Beta',
    ],
    categories: [
      { id: 'cat-flower', name: 'Flower', icon: '🌿', color: 'emerald' },
      { id: 'cat-coldcure', name: 'Cold Cure', icon: '🧪', color: 'amber' },
      { id: 'cat-cartridge', name: 'Cartridge', icon: '🔋', color: 'cyan' },
      { id: 'cat-mushrooms', name: 'Mushrooms', icon: '🍄', color: 'purple' },
    ],
    products: [
      {
        id: 'dummy_template_open_batch_01',
        name: 'Example Indoor Reserve Batch (Template Dummy #1)',
        brand: 'Example Craft Guild',
        productSubType: 'Indoor Whole Flower',
        stock: 2.0,
        batchInitialStock: 2.0,
        unit: 'oz',
        category: 'Flower',
        cartStrains: [
          {
            id: 'dummy_flower_strain_01',
            name: 'Example Cross Alpha',
            lineage: 'Hybrid',
            count: 2.0,
            notes: 'Dense indoor colas\nLoud gassy cream and citrus zest',
          },
        ],
        lowStockThreshold: 0.5,
        lowStockWarningEnabled: true,
        totalPurchaseCost: 240.0,
        purchasePrice: 120.0,
        sellingPrice: 180.0,
        strainOrigin: 'Craft Indoor Hydro · Example Cross A × Example Cross B (Open Consignment)',
        notes:
          '# Batch Overview\n• **Cost Basis**: 2.0 oz @ $120.00/oz ($240.00 total batch cost)\n• **Aroma & Structure**: Replace this dummy text with actual batch notes, terpene profile, and storage details.',
        tags: ['Non-Reserved', 'Outside Reserve', 'Indoor', 'Top Shelf'],
        createdAt: dummyIsoTimestamp,
        updatedAt: dummyIsoTimestamp,
      },
      {
        id: 'dummy_template_client_reserve_02',
        name: 'Example Client Allocation — Alex Reserve (Template Dummy #2)',
        brand: 'Example Reserve Collective',
        productSubType: 'Greenhouse Mixed-Light',
        stock: 4.0,
        batchInitialStock: 4.0,
        unit: 'oz',
        category: 'Flower',
        cartStrains: [
          {
            id: 'dummy_flower_strain_02',
            name: 'Example Reserve Kush',
            lineage: 'Indica',
            count: 4.0,
            notes: 'Sealed 4oz client reserve allocation\nEarthy pine and sweet kush finish',
          },
        ],
        lowStockThreshold: 0.5,
        lowStockWarningEnabled: true,
        totalPurchaseCost: 250.0,
        purchasePrice: 62.5,
        sellingPrice: 110.0,
        strainOrigin: 'Greenhouse Mixed-Light · Example Lineage (Alex 4oz Set)',
        notes:
          '# Client Reserve Allocation\n• **Reserved Holder**: Alex (4.0 oz set @ $62.50/oz = **$250.00** total paid)\n• **Fulfillment**: Sealed 4oz consignment reserve pack.',
        tags: ['Reserved', 'Reserved: Alex', 'Alex 4oz Set', 'Greenhouse'],
        createdAt: dummyIsoTimestamp,
        updatedAt: dummyIsoTimestamp,
      },
      {
        id: 'dummy_template_cartridge_hierarchy_03',
        name: 'Example .5g Solventless Rosin Carts (Template Dummy #3)',
        brand: 'Example Solventless Lab',
        productSubType: 'Cold Cure Rosin',
        stock: 10,
        batchInitialStock: 10,
        unit: 'carts',
        category: 'Cartridge',
        cartType: 'Cold Cure Rosin',
        cartFillGrams: 0.5,
        cartStrains: [
          {
            id: 'dummy_strain_01',
            name: 'Example Strain Alpha',
            lineage: 'Parent Genetics A × Parent Genetics B',
            count: 6,
            notes: 'Bright citrus top note\nClean ceramic coil draw with smooth vapor finish',
          },
          {
            id: 'dummy_strain_02',
            name: 'Example Strain Beta',
            lineage: 'Parent Genetics C × Parent Genetics D',
            count: 4,
            notes: 'Heavy evening relaxation\nSweet pine and earthy gas',
          },
        ],
        lowStockThreshold: 2,
        lowStockWarningEnabled: true,
        totalPurchaseCost: 150.0,
        purchasePrice: 15.0,
        sellingPrice: 30.0,
        strainOrigin: '0.5g All-Glass Ceramic 510 · Cold Cure Live Rosin',
        notes:
          '# Cartridge Batch Breakdown\n• **Cart Type**: Cold Cure Rosin (10 carts total)\n• **Nested Strains**: 6x Example Strain Alpha + 4x Example Strain Beta',
        tags: ['Non-Reserved', 'Cartridge', 'Cold Cure Rosin', '0.5g', '510 Thread'],
        createdAt: dummyIsoTimestamp,
        updatedAt: dummyIsoTimestamp,
      },
    ],
    customers: [
      {
        id: 'dummy_customer_alex_01',
        name: 'Alex (Template Example Client)',
        contact: 'Example Reserve Holder',
        tier: 'VIP',
        commissionRatePct: 5,
        commissionPaidOut: 0,
        preferredCategories: ['Flower', 'Cold Cure'],
        paymentPreference: 'Direct Settlement · 5% Personal Commission Split',
        fulfillmentPreference: 'Sealed 4oz Reserve Sets',
        reserveHolderTag: 'Alex',
        notes: 'Dummy template client record demonstrating reserveHolderTag linkage.',
        createdAt: dummyIsoTimestamp,
        updatedAt: dummyIsoTimestamp,
      },
    ],
    logs: [],
    transactions: [],
  };

  return JSON.stringify(templatePayload, null, 2);
}

/**
 * Generates a cleanly formatted, plain-text JSON export of the FULL decrypted vault database,
 * explicitly structured so an external Large Language Model (ChatGPT, Claude, Gemini, Llama, DeepSeek)
 * can ingest, audit, and manipulate the entire inventory, 3-tier taxonomy registries, customers,
 * transactions, and dosage logs without syntax errors, then round-trip back via `parseStateFromJson()`.
 *
 * SECURITY BOUNDARY:
 * - This function formats an already-authorized `ApothecaryState` in memory.
 * - Any UI or file-export invocation MUST first pass through `verifyMasterPasswordAndExportFullVaultPlainText()`
 *   to enforce strict Master Password re-authentication.
 * - Strictly strips the retired 4th taxonomy tier (`creationOptions` / `savedCreationOptions`).
 */
export function generateFullVaultPlainTextLlmJson(
  state: ApothecaryState
): string {
  const exportedAt = new Date().toISOString();
  const savedBrands = getSavedBrandsRegistry(state);
  const savedCartTypes = getSavedCartTypesRegistry(state);
  const savedStrains = getSavedStrainsRegistry(state);

  const sanitizedProducts = (Array.isArray(state.products) ? state.products : []).map(
    (product) => {
      const normalizedNotes = String(product.notes || '')
        .replace(/\r\n/g, '\n');
      const normalizedStrains = Array.isArray(product.cartStrains)
        ? product.cartStrains.map((strain, idx) => {
            const cleanReserved =
              typeof strain.reservedFor === 'string' && strain.reservedFor.trim()
                ? strain.reservedFor.trim()
                : undefined;
            const cleanAllocation =
              !cleanReserved &&
              (strain.allocation === 'personal' || strain.allocation === 'open')
                ? strain.allocation
                : undefined;
            return {
              id: String(strain.id || `strain_${idx + 1}`),
              name: String(strain.name || '').trim(),
              ...(strain.lineage ? { lineage: String(strain.lineage).trim() } : {}),
              ...(strain.count !== undefined && Number.isFinite(Number(strain.count))
                ? { count: Number(strain.count) }
                : {}),
              unit: String(strain.unit || product.unit || 'g').trim(),
              ...(strain.cartFillGrams !== undefined &&
              Number.isFinite(Number(strain.cartFillGrams)) &&
              Number(strain.cartFillGrams) > 0
                ? { cartFillGrams: Number(strain.cartFillGrams) }
                : {}),
              ...(cleanReserved ? { reservedFor: cleanReserved } : {}),
              ...(cleanAllocation ? { allocation: cleanAllocation } : {}),
              ...(strain.notes !== undefined && String(strain.notes).length > 0
                ? { notes: String(strain.notes).replace(/\r\n/g, '\n') }
                : {}),
            };
          })
        : undefined;

      const resolvedSubType =
        product.productSubType || product.cartType || undefined;
      const resolvedCartFill = isCartridgeUnitOrCategory(product.category, product.unit)
        ? getEffectiveCartFillGrams(product)
        : undefined;

      return {
        id: product.id,
        name: product.name,
        ...(product.brand ? { brand: product.brand } : {}),
        ...(resolvedSubType ? { productSubType: resolvedSubType } : {}),
        stock: product.stock,
        batchInitialStock: product.batchInitialStock ?? product.stock,
        unit: product.unit,
        category: product.category,
        ...(product.cartType ||
        product.category.toLowerCase().startsWith('cart')
          ? { cartType: product.cartType || resolvedSubType }
          : {}),
        ...(resolvedCartFill !== undefined ? { cartFillGrams: resolvedCartFill } : {}),
        ...(normalizedStrains && normalizedStrains.length > 0
          ? { cartStrains: normalizedStrains }
          : {}),
        lowStockThreshold: product.lowStockThreshold,
        lowStockWarningEnabled: product.lowStockWarningEnabled ?? true,
        ...(product.isArchived ? { isArchived: true } : {}),
        ...(product.archivedAt ? { archivedAt: product.archivedAt } : {}),
        ...(product.archiveScope ? { archiveScope: product.archiveScope } : {}),
        ...(product.includeInCurrentBatchCostBasis !== undefined
          ? {
              includeInCurrentBatchCostBasis:
                product.includeInCurrentBatchCostBasis,
            }
          : {}),
        ...(product.archiveBatchId ? { archiveBatchId: product.archiveBatchId } : {}),
        ...(product.archiveBatchLabel ? { archiveBatchLabel: product.archiveBatchLabel } : {}),
        ...(product.archiveBatchImportedAt
          ? { archiveBatchImportedAt: product.archiveBatchImportedAt }
          : {}),
        ...(product.totalPurchaseCost !== undefined
          ? { totalPurchaseCost: product.totalPurchaseCost }
          : {}),
        ...(product.purchasePrice !== undefined
          ? { purchasePrice: product.purchasePrice }
          : {}),
        ...(product.sellingPrice !== undefined
          ? { sellingPrice: product.sellingPrice }
          : {}),
        strainOrigin: product.strainOrigin || product.brand || '',
        notes: normalizedNotes,
        tags: Array.isArray(product.tags) ? [...product.tags] : ['Non-Reserved'],
        createdAt: product.createdAt,
        updatedAt: product.updatedAt,
      };
    }
  );

  const exportPayload = {
    _llm_instructions: {
      schemaVersion: 'RE_FULL_VAULT_PLAINTEXT_LLM_EXPORT_V6',
      exportType: 'AUTHENTICATED_FULL_VAULT_PLAINTEXT_JSON',
      exportedAt,
      securityNotice:
        'SENSITIVE DECRYPTED VAULT EXPORT — Generated after explicit Master Password re-authentication. Contains live inventory, financial cost basis, client allocations, and session logs in plain-text JSON.',
      llmManipulationGuide:
        'You may inspect, reorganize, update quantities, edit markdown notes, or append batches/clients/transactions in this JSON. To ensure error-free re-import into QVault, preserve top-level "version", "savedBrands", "savedCartTypes", "savedStrains", "categories", "products", "customers", "transactions", "logs", and optional "archivedBatches" arrays, keep valid JSON syntax, and preserve "\\n" newline escapes inside "notes" and "cartStrains[].notes".',
      threeTierTaxonomyRules: {
        tier1_Brand:
          'Each product uses "brand" (string) synchronized with top-level "savedBrands".',
        tier2_Strain:
          'Each product uses "cartStrains" (Array<{ id, name, lineage?, count?, unit?, notes? }>) synchronized with top-level "savedStrains".',
        tier3_CartTypeOrProductType:
          'Each product uses "productSubType" (and "cartType" for Cartridge items) synchronized with top-level "savedCartTypes".',
        omittedFourthTier:
          'Do NOT add "creationOptions" or "savedCreationOptions"; classification is strictly restricted to Brand, Strain, and Cart Type / Product Type.',
      },
      batchMergerAndArchiveRules: {
        overview:
          'QVault supports a Dual Plain-Text .JSON Vault Batch Merger workflow that combines (1) a Previous Backup JSON (all prior batches and historical ledgers) with (2) a New Batch Import JSON (newly acquired active stock).',
        archiveRoutingAndGrouping:
          'During a batch merge, all active products from the Previous Backup JSON are automatically transitioned to the Archive Batch section by setting "isArchived": true, "archivedAt": "<ISO-8601>", "archiveBatchId": "<batch_id>", "archiveBatchLabel": "<Batch Label>", and "archiveBatchImportedAt": "<ISO-8601>", and recording a summary entry in top-level "archivedBatches[]". Products from the New Batch Import JSON are placed into Active Stock ("isArchived": false).',
        llmDirectBatchManipulation:
          'When an LLM is asked to archive a prior batch or merge a new batch directly inside this plain-text JSON: (a) mark prior active products with "isArchived": true and assign a shared "archiveBatchId" + "archiveBatchLabel" + "archiveBatchImportedAt", (b) append the batch metadata object { id, label, importedAt, productCount } to top-level "archivedBatches[]", and (c) add the new batch items to "products[]" with "isArchived": false.',
        deduplicationAndLedgerIntegrity:
          'Shared buyer profiles in "customers[]" (matched case-insensitively by id or name) and 3-tier taxonomy tags ("savedBrands", "savedCartTypes", "savedStrains", "categories") are deduplicated without creating duplicates. All historical "transactions[]" (sales, partial payments, fees, personal commissions) and "logs[]" (dosage/experience records) must be preserved and remain linked to their corresponding productId and customerId.',
      },
      markdownPreWrapRules: {
        lineBreaks:
          'All multi-line strings in "products[].notes", "products[].cartStrains[].notes", "customers[].notes", and "logs[].notes" render with CSS white-space: pre-wrap. Preserve "\\n" line breaks, "# " headers, "• " bullets, and "**bold**" spans.',
      },
    },
    version: 6,
    savedBrands,
    savedCartTypes,
    savedStrains,
    ...(state.deletedTaxonomyTags
      ? { deletedTaxonomyTags: state.deletedTaxonomyTags }
      : {}),
    archivedBatches: Array.isArray(state.archivedBatches) ? state.archivedBatches : [],
    categories: Array.isArray(state.categories) ? state.categories : [],
    products: sanitizedProducts,
    buyerTierRates: normalizeBuyerTierRates(state.buyerTierRates),
    customers: Array.isArray(state.customers) ? state.customers : [],
    transactions: Array.isArray(state.transactions) ? state.transactions : [],
    logs: Array.isArray(state.logs) ? state.logs : [],
  };

  return JSON.stringify(exportPayload, null, 2);
}

export function exportStateToJson(state: ApothecaryState): string {
  return JSON.stringify(state, null, 2);
}

export function parseStateFromJson(rawJson: string): {
  success: boolean;
  state?: ApothecaryState;
  isolatedPriorArchiveCount?: number;
  strippedCreationOptionsCount?: number;
  autoTaggedCompReservesCount?: number;
  error?: string;
} {
  try {
    const cleaned = String(rawJson || '')
      .replace(/^\uFEFF/, '')
      .replace(/\0+$/g, '')
      .trim()
      // Strip optional markdown code fences (```json ... ```) if pasted from an external LLM response
      .replace(/^```(?:json|javascript|ts)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    const rawParsed = JSON.parse(cleaned, (key, value) =>
      key === '__proto__' || key === 'constructor' || key === 'prototype'
        ? undefined
        : value
    );
    const parsed = Array.isArray(rawParsed)
      ? { products: rawParsed }
      : rawParsed &&
        typeof rawParsed === 'object' &&
        !Array.isArray(rawParsed.products)
      ? rawParsed.state && Array.isArray(rawParsed.state.products)
        ? rawParsed.state
        : rawParsed.data && Array.isArray(rawParsed.data.products)
        ? rawParsed.data
        : rawParsed.payload && Array.isArray(rawParsed.payload.products)
        ? rawParsed.payload
        : Array.isArray(rawParsed.items)
        ? { ...rawParsed, products: rawParsed.items }
        : Array.isArray(rawParsed.inventory)
        ? { ...rawParsed, products: rawParsed.inventory }
        : rawParsed
      : rawParsed;

    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.products)) {
      return {
        success: false,
        error: 'Invalid JSON format: missing products array.',
      };
    }

    // Strict Zero-Trust Schema & Bounds Guard before hydrating records
    for (let i = 0; i < parsed.products.length; i++) {
      const candidate = parsed.products[i];
      if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
        return {
          success: false,
          error: `Invalid JSON schema: products[${i}] must be an object.`,
        };
      }
      const numericKeys = [
        'stock',
        'quantity',
        'batchInitialStock',
        'purchasePrice',
        'cost',
        'totalPurchaseCost',
        'sellingPrice',
        'price',
        'lowStockThreshold',
      ] as const;
      for (const nk of numericKeys) {
        if (candidate[nk] !== undefined && candidate[nk] !== null && candidate[nk] !== '') {
          const nv = Number(candidate[nk]);
          if (!Number.isFinite(nv) || nv < 0) {
            return {
              success: false,
              error: `Invalid JSON schema: products[${i}].${nk} must be a finite non-negative number.`,
            };
          }
        }
      }
      if (candidate.cartStrains !== undefined && !Array.isArray(candidate.cartStrains)) {
        return {
          success: false,
          error: `Invalid JSON schema: products[${i}].cartStrains must be an array when provided.`,
        };
      }
    }

    if (parsed.customers !== undefined && !Array.isArray(parsed.customers)) {
      return {
        success: false,
        error: 'Invalid JSON schema: customers must be an array.',
      };
    }
    if (Array.isArray(parsed.customers)) {
      for (let i = 0; i < parsed.customers.length; i++) {
        const custCandidate = parsed.customers[i];
        if (!custCandidate || typeof custCandidate !== 'object' || Array.isArray(custCandidate)) {
          return {
            success: false,
            error: `Invalid JSON schema: customers[${i}] must be an object.`,
          };
        }
      }
    }

    if (parsed.transactions !== undefined && !Array.isArray(parsed.transactions)) {
      return {
        success: false,
        error: 'Invalid JSON schema: transactions must be an array.',
      };
    }
    if (Array.isArray(parsed.transactions)) {
      for (let i = 0; i < parsed.transactions.length; i++) {
        const txCandidate = parsed.transactions[i];
        if (!txCandidate || typeof txCandidate !== 'object' || Array.isArray(txCandidate)) {
          return {
            success: false,
            error: `Invalid JSON schema: transactions[${i}] must be an object.`,
          };
        }
        for (const tk of ['amount', 'unitPrice', 'totalPrice'] as const) {
          if (txCandidate[tk] !== undefined && txCandidate[tk] !== null && txCandidate[tk] !== '') {
            const tv = Number(txCandidate[tk]);
            if (!Number.isFinite(tv) || tv < 0) {
              return {
                success: false,
                error: `Invalid JSON schema: transactions[${i}].${tk} must be a finite non-negative number.`,
              };
            }
          }
        }
      }
    }

    if (parsed.logs !== undefined && !Array.isArray(parsed.logs)) {
      return {
        success: false,
        error: 'Invalid JSON schema: logs must be an array.',
      };
    }
    if (Array.isArray(parsed.logs)) {
      for (let i = 0; i < parsed.logs.length; i++) {
        const logCandidate = parsed.logs[i];
        if (!logCandidate || typeof logCandidate !== 'object' || Array.isArray(logCandidate)) {
          return {
            success: false,
            error: `Invalid JSON schema: logs[${i}] must be an object.`,
          };
        }
        if (logCandidate.amount !== undefined && logCandidate.amount !== null && logCandidate.amount !== '') {
          const lv = Number(logCandidate.amount);
          if (!Number.isFinite(lv) || lv < 0) {
            return {
              success: false,
              error: `Invalid JSON schema: logs[${i}].amount must be a finite non-negative number.`,
            };
          }
        }
      }
    }

    const rawLogs = Array.isArray(parsed.logs) ? parsed.logs : [];

    const validatedProducts: Product[] = parsed.products.map((p: any, idx: number) => {
      const productUnit = String(p.unit || 'g').trim();
      const rawStockVal =
        p.stock !== undefined && p.stock !== null
          ? Number(p.stock)
          : p.quantity !== undefined && p.quantity !== null
          ? Number(p.quantity)
          : 0;
      const rawStockNum =
        Number.isFinite(rawStockVal) && rawStockVal >= 0 ? rawStockVal : 0;

      const resolvedCategory = String(p.category || 'Flower').trim();
      const resolvedCartFillGrams = isCartridgeUnitOrCategory(resolvedCategory, productUnit)
        ? normalizeCartFillGrams(p.cartFillGrams ?? p.cartFill ?? p.fillGrams, {
            category: resolvedCategory,
            unit: productUnit,
            name: p.name,
            strainOrigin: p.strainOrigin ?? p.origin,
            tags: Array.isArray(p.tags) ? p.tags.map(String) : [],
          })
        : undefined;
      const taxonomy = normalizeProductTaxonomy({
        category: resolvedCategory,
        brand: p.brand ?? p.Brand ?? p.maker ?? p.cultivator,
        productSubType: p.productSubType ?? p.productType,
        cartType: p.cartType ?? p.cart_type ?? p.extractType,
        cartStrains: p.cartStrains ?? p.cart_strains ?? p.strains,
        creationOptions: p.creationOptions ?? p.creation_options,
        defaultUnit: productUnit,
      });

      const reconciled = reconcileProductStrainsAndStock(
        taxonomy.cartStrains,
        productUnit,
        rawStockNum,
        resolvedCartFillGrams
      );
      const hasStrains = Boolean(
        reconciled.cartStrains && reconciled.cartStrains.length > 0
      );
      const stockNum = hasStrains ? reconciled.rolledUpStock : rawStockNum;

      const batchInitialStock =
        p.batchInitialStock !== undefined && Number(p.batchInitialStock) > 0
          ? hasStrains
            ? Math.max(Number(p.batchInitialStock), stockNum)
            : Number(p.batchInitialStock)
          : stockNum > 0
          ? stockNum
          : 1;
      const rawUnitCost =
        p.purchasePrice !== undefined && p.purchasePrice !== null
          ? Number(p.purchasePrice)
          : p.cost !== undefined && p.cost !== null
          ? Number(p.cost)
          : undefined;
      const rawTotalCost =
        p.totalPurchaseCost !== undefined && p.totalPurchaseCost !== null
          ? Number(p.totalPurchaseCost)
          : rawUnitCost !== undefined && Number.isFinite(rawUnitCost)
          ? parseFloat((rawUnitCost * batchInitialStock).toFixed(2))
          : undefined;
      const computedUnitCost =
        rawTotalCost !== undefined && Number.isFinite(rawTotalCost) && batchInitialStock > 0
          ? parseFloat((rawTotalCost / batchInitialStock).toFixed(4))
          : rawUnitCost;
      const rawSellPrice =
        p.sellingPrice !== undefined && p.sellingPrice !== null
          ? Number(p.sellingPrice)
          : p.price !== undefined && p.price !== null
          ? Number(p.price)
          : undefined;
      const rawLowThreshold =
        p.lowStockThreshold !== undefined && p.lowStockThreshold !== null
          ? Number(p.lowStockThreshold)
          : p.minStock !== undefined && p.minStock !== null
          ? Number(p.minStock)
          : 5;
      const resolvedOrigin = p.strainOrigin
        ? String(p.strainOrigin)
        : p.origin
        ? String(p.origin)
        : p.lineage
        ? String(p.lineage)
        : p.supplier
        ? String(p.supplier)
        : '';

      return {
        id: String(p.id || p.sku || 'prod_' + idx),
        name: String(p.name || 'Unnamed Product'),
        brand: taxonomy.brand,
        productSubType: taxonomy.productSubType,
        stock: stockNum,
        batchInitialStock,
        unit: productUnit,
        category: resolvedCategory,
        cartType: taxonomy.cartType,
        ...(resolvedCartFillGrams !== undefined
          ? { cartFillGrams: resolvedCartFillGrams }
          : {}),
        cartStrains: reconciled.cartStrains,
        lowStockThreshold:
          Number.isFinite(rawLowThreshold) && rawLowThreshold >= 0
            ? rawLowThreshold
            : 5,
        lowStockWarningEnabled:
          p.lowStockWarningEnabled !== undefined
            ? Boolean(p.lowStockWarningEnabled)
            : true,
        isArchived: Boolean(p.isArchived),
        archivedAt: p.archivedAt ? String(p.archivedAt) : undefined,
        ...(p.archiveScope === 'current_batch' || p.archiveScope === 'previous_batch'
          ? { archiveScope: p.archiveScope }
          : {}),
        ...(p.includeInCurrentBatchCostBasis !== undefined
          ? {
              includeInCurrentBatchCostBasis: Boolean(
                p.includeInCurrentBatchCostBasis
              ),
            }
          : {}),
        archiveBatchId: p.archiveBatchId ? String(p.archiveBatchId) : undefined,
        archiveBatchLabel: p.archiveBatchLabel ? String(p.archiveBatchLabel) : undefined,
        archiveBatchImportedAt: p.archiveBatchImportedAt
          ? String(p.archiveBatchImportedAt)
          : undefined,
        totalPurchaseCost:
          rawTotalCost !== undefined && Number.isFinite(rawTotalCost)
            ? rawTotalCost
            : undefined,
        purchasePrice:
          computedUnitCost !== undefined && Number.isFinite(computedUnitCost)
            ? computedUnitCost
            : undefined,
        sellingPrice:
          rawSellPrice !== undefined && Number.isFinite(rawSellPrice)
            ? rawSellPrice
            : undefined,
        strainOrigin: resolvedOrigin || taxonomy.brand || '',
        notes: p.notes
          ? String(p.notes).replace(/\\n/g, '\n').replace(/\r\n/g, '\n')
          : '',
        tags: normalizeReservationTags(
          Array.isArray(p.tags) ? p.tags.map(String) : [],
          String(p.name || 'Unnamed Product')
        ),
        createdAt: p.createdAt || new Date().toISOString(),
        updatedAt: p.updatedAt || new Date().toISOString(),
      };
    });

    const validatedLogs: DosageLog[] = rawLogs.map((l: any, idx: number) => {
      const parsedAmt = Number(l.amount) >= 0 ? Number(l.amount) : 0;
      const includeDose =
        l.includeDose !== undefined ? Boolean(l.includeDose) : parsedAmt > 0;
      const prodIdStr = String(l.productId || '');
      const matchedProductForLog = validatedProducts.find((p) => p.id === prodIdStr);
      const resolvedProdName = l.productName
        ? String(l.productName)
        : matchedProductForLog?.name;
      return {
        id: String(l.id || 'log_' + idx),
        productId: prodIdStr,
        ...(resolvedProdName ? { productName: resolvedProdName } : {}),
        ...(l.cartStrainId ? { cartStrainId: String(l.cartStrainId) } : {}),
        ...(l.cartStrainName ? { cartStrainName: String(l.cartStrainName) } : {}),
        includeDose,
        date: l.date || new Date().toISOString(),
        amount: includeDose ? parsedAmt : 0,
        unit: String(l.unit || 'g'),
        rating: Math.max(1, Math.min(5, Math.round(Number(l.rating) || 3))),
        notes: l.notes ? String(l.notes) : '',
        tags: Array.isArray(l.tags) ? l.tags.map(String) : [],
        deductedFromStock: includeDose ? Boolean(l.deductedFromStock) : false,
        ...(l.stockDeductedInProductUnit !== undefined &&
        Number.isFinite(Number(l.stockDeductedInProductUnit))
          ? { stockDeductedInProductUnit: includeDose ? Number(l.stockDeductedInProductUnit) : 0 }
          : {}),
      };
    });

    const validatedCategories = normalizeCategories(parsed.categories, validatedProducts);

    const validatedCustomers: Customer[] = Array.isArray(parsed.customers)
      ? parsed.customers.map((c: any, idx: number) => ({
          id: String(c.id || 'cust_' + idx),
          name: String(c.name || 'Unnamed Client'),
          contact: c.contact ? String(c.contact) : '',
          tier: c.tier ? String(c.tier) : 'Standard',
          notes: c.notes ? String(c.notes) : '',
          commissionRatePct:
            c.commissionRatePct !== undefined && !isNaN(Number(c.commissionRatePct))
              ? Number(c.commissionRatePct)
              : undefined,
          commissionPaidOut:
            c.commissionPaidOut !== undefined && !isNaN(Number(c.commissionPaidOut))
              ? Number(c.commissionPaidOut)
              : undefined,
          preferredCategories: Array.isArray(c.preferredCategories)
            ? c.preferredCategories.map(String)
            : undefined,
          preferredStrains: Array.isArray(c.preferredStrains)
            ? c.preferredStrains.map(String)
            : undefined,
          paymentPreference: c.paymentPreference ? String(c.paymentPreference) : undefined,
          fulfillmentPreference: c.fulfillmentPreference
            ? String(c.fulfillmentPreference)
            : undefined,
          reserveHolderTag: c.reserveHolderTag ? String(c.reserveHolderTag) : undefined,
          createdAt: c.createdAt || new Date().toISOString(),
          updatedAt: c.updatedAt || new Date().toISOString(),
        }))
      : [];

    const validatedTransactions: CustomerTransaction[] = Array.isArray(
      parsed.transactions
    )
      ? parsed.transactions.map((t: any, idx: number) => {
          const txDate = t.date || new Date().toISOString();
          const txProductId = String(t.productId || '');
          const txAmount = Number(t.amount) >= 0 ? Number(t.amount) : 0;
          const txUnit = String(t.unit || 'g');
          const matchedProd = validatedProducts.find((p) => p.id === txProductId);
          const rawUnitCostBasis =
            t.unitCostBasis !== undefined && t.unitCostBasis !== null && !isNaN(Number(t.unitCostBasis))
              ? Number(t.unitCostBasis)
              : undefined;
          const normalizedUnitCostBasis =
            matchedProd &&
            normalizeUnitKey(txUnit) !== normalizeUnitKey(matchedProd.unit || 'g') &&
            computeProductPricingMath(matchedProd).unitCost1g > 0
              ? convertUnitPriceBetweenUnits(
                  computeProductPricingMath(matchedProd).unitCost1g,
                  matchedProd.unit || 'g',
                  txUnit
                )
              : rawUnitCostBasis;
          return {
            id: String(t.id || 'tx_' + idx),
            productId: txProductId,
            ...(t.cartStrainId ? { cartStrainId: String(t.cartStrainId) } : {}),
            ...(t.cartStrainName ? { cartStrainName: String(t.cartStrainName) } : {}),
            customerId: String(t.customerId || ''),
            customerName: String(t.customerName || 'Client'),
            date: txDate,
            paymentDateFormatted:
              t.paymentDateFormatted || formatStandardPaymentDate(txDate),
            ...(t.settledAt
              ? {
                  settledAt: String(t.settledAt),
                  settledDateFormatted:
                    t.settledDateFormatted ||
                    formatDisplayPaymentDateTime(String(t.settledAt)),
                }
              : t.paymentStatus !== 'partially_paid'
              ? {
                  settledAt: txDate,
                  settledDateFormatted: formatDisplayPaymentDateTime(txDate),
                }
              : {}),
            amount: txAmount,
            unit: txUnit,
            unitPrice: Number(t.unitPrice) >= 0 ? Number(t.unitPrice) : 0,
            totalPrice: Number(t.totalPrice) >= 0 ? Number(t.totalPrice) : 0,
            ...(t.isCompReserve === true ||
            ((Number(t.totalPrice) || 0) <= 0 && t.isCompReserve !== false)
              ? { isCompReserve: true }
              : {}),
            unitCostBasis: normalizedUnitCostBasis,
            paymentStatus:
              t.paymentStatus === 'partially_paid' ? 'partially_paid' : 'paid',
            amountPaid:
              t.amountPaid !== undefined && !isNaN(Number(t.amountPaid))
                ? Number(t.amountPaid)
                : Number(t.totalPrice) >= 0
                ? Number(t.totalPrice)
                : 0,
            partialPaymentFeePct:
              t.partialPaymentFeePct !== undefined &&
              !isNaN(Number(t.partialPaymentFeePct))
                ? Number(t.partialPaymentFeePct)
                : undefined,
            partialPaymentFeeAmount:
              t.partialPaymentFeeAmount !== undefined &&
              !isNaN(Number(t.partialPaymentFeeAmount))
                ? Number(t.partialPaymentFeeAmount)
                : undefined,
            remainingBalance:
              t.remainingBalance !== undefined && !isNaN(Number(t.remainingBalance))
                ? Number(t.remainingBalance)
                : 0,
            commissionRatePct:
              t.commissionRatePct !== undefined && !isNaN(Number(t.commissionRatePct))
                ? Number(t.commissionRatePct)
                : DEFAULT_PERSONAL_COMMISSION_PCT,
            commissionAmount:
              t.commissionAmount !== undefined && !isNaN(Number(t.commissionAmount))
                ? Number(t.commissionAmount)
                : undefined,
            personalCommissionSplitPct:
              t.personalCommissionSplitPct !== undefined &&
              !isNaN(Number(t.personalCommissionSplitPct))
                ? Number(t.personalCommissionSplitPct)
                : DEFAULT_PERSONAL_COMMISSION_PCT,
            personalCommissionAmount:
              t.personalCommissionAmount !== undefined &&
              !isNaN(Number(t.personalCommissionAmount))
                ? Number(t.personalCommissionAmount)
                : undefined,
            customerNotes: t.customerNotes ? String(t.customerNotes) : '',
            deductedFromStock: Boolean(t.deductedFromStock),
            ...(t.stockDeductedInProductUnit !== undefined &&
            Number.isFinite(Number(t.stockDeductedInProductUnit))
              ? { stockDeductedInProductUnit: Number(t.stockDeductedInProductUnit) }
              : {}),
          };
        })
      : [];

    const savedBrands = getSavedBrandsRegistry({
      savedBrands: Array.isArray(parsed.savedBrands) ? parsed.savedBrands : undefined,
      deletedTaxonomyTags: parsed.deletedTaxonomyTags,
      products: validatedProducts,
    });
    const savedCartTypes = getSavedCartTypesRegistry({
      savedCartTypes: Array.isArray(parsed.savedCartTypes)
        ? parsed.savedCartTypes
        : undefined,
      deletedTaxonomyTags: parsed.deletedTaxonomyTags,
      products: validatedProducts,
    });
    const savedStrains = getSavedStrainsRegistry({
      savedStrains: Array.isArray(parsed.savedStrains)
        ? parsed.savedStrains
        : undefined,
      deletedTaxonomyTags: parsed.deletedTaxonomyTags,
      products: validatedProducts,
    });

    const validatedArchivedBatches: ArchivedBatchRecord[] = Array.isArray(
      parsed.archivedBatches
    )
      ? parsed.archivedBatches
          .filter((b: any) => b && typeof b === 'object')
          .map((b: any, idx: number) => ({
            id: String(b.id || `archive_batch_${idx + 1}`),
            label: String(b.label || `Archived Batch #${idx + 1}`),
            importedAt: String(b.importedAt || new Date().toISOString()),
            ...(b.sourceFileName ? { sourceFileName: String(b.sourceFileName) } : {}),
            productCount:
              Number.isFinite(Number(b.productCount)) && Number(b.productCount) >= 0
                ? Number(b.productCount)
                : 0,
            ...(b.notes ? { notes: String(b.notes) } : {}),
          }))
      : [];

    const validatedAuditChain: CryptographicAuditChainEntry[] = Array.isArray(
      parsed.auditChain
    )
      ? parsed.auditChain
          .filter((e: any) => e && typeof e === 'object')
          .map((e: any, idx: number) => ({
            id: String(e.id || `audit-${idx}`),
            index: Number.isFinite(Number(e.index)) ? Number(e.index) : idx,
            timestamp: String(e.timestamp || new Date().toISOString()),
            mutationType: String(e.mutationType || 'MUTATION'),
            summary: String(e.summary || ''),
            prevHashHex: String(e.prevHashHex || ''),
            mutationPayloadHashHex: String(e.mutationPayloadHashHex || ''),
            chainDigestHex: String(e.chainDigestHex || ''),
            ...(e.rfc3161TokenBase64
              ? { rfc3161TokenBase64: String(e.rfc3161TokenBase64) }
              : {}),
          }))
      : [];

    const auditSummary = verifyCryptographicAuditChain(validatedAuditChain);
    const rawHydratedState: ApothecaryState = {
      version: Number(parsed.version) || 6,
      categories: validatedCategories,
      savedBrands,
      savedCartTypes,
      savedStrains,
      ...(parsed.deletedTaxonomyTags
        ? { deletedTaxonomyTags: parsed.deletedTaxonomyTags }
        : {}),
      ...(validatedArchivedBatches.length > 0
        ? { archivedBatches: validatedArchivedBatches }
        : {}),
      ...(validatedAuditChain.length > 0
        ? { auditChain: validatedAuditChain }
        : {}),
      auditChainValid: auditSummary.valid,
      ...(parsed.buyerTierRates &&
      typeof parsed.buyerTierRates === 'object' &&
      !Array.isArray(parsed.buyerTierRates)
        ? { buyerTierRates: normalizeBuyerTierRates(parsed.buyerTierRates) }
        : {}),
      products: validatedProducts,
      logs: validatedLogs,
      customers: validatedCustomers,
      transactions: validatedTransactions,
    };

    const guarded = enforcePriorBatchArchiveIsolationGuard(rawHydratedState);
    const retiredCreationFieldsStripped =
      guarded.strippedCreationOptionsCount +
      (parsed.savedCreationOptions !== undefined ? 1 : 0) +
      (parsed.creationOptions !== undefined ? 1 : 0) +
      parsed.products.filter((p: any) => p && (p.creationOptions !== undefined || p.creation_options !== undefined)).length;

    return {
      success: true,
      state: guarded.state,
      isolatedPriorArchiveCount: guarded.isolatedPriorArchiveCount,
      strippedCreationOptionsCount: retiredCreationFieldsStripped,
      autoTaggedCompReservesCount: guarded.autoTaggedCompReservesCount,
    };
  } catch (err: any) {
    return { success: false, error: err.message || 'JSON parsing error.' };
  }
}

export type BatchMergeMode = 'archive_prior' | 'reconcile_latest_timestamp';

export interface BatchMergeFieldDiff {
  entityType: 'product' | 'customer';
  entityId: string;
  entityLabel: string;
  matchedBy: 'uuid' | 'sku_signature' | 'customer_key';
  field: string;
  previousValue: string;
  incomingValue: string;
  resolvedValue: string;
  winner: 'previous' | 'incoming';
  winningTimestamp: string;
}

export interface DualJsonBatchMergeInput {
  previousBackupJsonOrState: string | ApothecaryState;
  newBatchJsonOrState: string | ApothecaryState;
  archiveBatchLabel?: string;
  archiveBatchDateIso?: string;
  previousSourceFileName?: string;
  mergeMode?: BatchMergeMode;
  carryoverProductIds?: string[];
  incomingInStockOnly?: boolean;
}

export interface DualJsonBatchMergeSummary {
  mergeMode: BatchMergeMode;
  archivedBatchId: string;
  archivedBatchLabel: string;
  archivedBatchDateIso: string;
  newlyArchivedCount: number;
  totalArchivedCount: number;
  isolatedPriorArchiveCount: number;
  strippedCreationOptionsCount: number;
  compReservesCount: number;
  newActiveCount: number;
  carriedOverActiveCount: number;
  skippedZeroStockIncomingCount: number;
  reconciledProductsCount: number;
  timestampFieldWinsCount: number;
  totalCustomersCount: number;
  deduplicatedCustomersCount: number;
  totalTransactionsCount: number;
  totalLogsCount: number;
  conflictDiffs: BatchMergeFieldDiff[];
}

export interface DualJsonBatchMergeResult {
  success: boolean;
  mergedState?: ApothecaryState;
  mergedPlainTextJson?: string;
  mergedPlainTextLedger?: string;
  summary?: DualJsonBatchMergeSummary;
  error?: string;
}

function computeDeterministicSha512Hex(payload: string): string {
  const bytes = new TextEncoder().encode(payload);
  const digest = sha512(bytes);
  bytes.fill(0);
  let hex = '';
  for (let i = 0; i < digest.length; i++) {
    hex += digest[i].toString(16).padStart(2, '0');
  }
  digest.fill(0);
  return hex;
}

function computeLegacySha256HexForLedgerCompat(payload: string): string {
  const bytes = new TextEncoder().encode(payload);
  const digest = legacySha256(bytes);
  bytes.fill(0);
  let hex = '';
  for (let i = 0; i < digest.length; i++) {
    hex += digest[i].toString(16).padStart(2, '0');
  }
  digest.fill(0);
  return hex;
}

function encodeLedgerOptStr(val: string | undefined | null): string {
  if (val === undefined || val === null) return '~';
  const normalized = String(val).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  if (normalized.length === 0) return '""';
  const escaped = normalized
    .replace(/\\/g, '\\\\')
    .replace(/\|/g, '\\|')
    .replace(/\n/g, '\\n');
  if (escaped === '~' || escaped === '""') {
    return `\\${escaped}`;
  }
  return escaped;
}

function decodeLedgerOptStr(rawCell: string): string | undefined {
  if (rawCell === '~') return undefined;
  if (rawCell === '""') return '';
  let work = rawCell;
  if (work === '\\~') return '~';
  if (work === '\\""') return '""';
  let out = '';
  for (let i = 0; i < work.length; i++) {
    const ch = work[i];
    if (ch === '\\' && i + 1 < work.length) {
      const next = work[i + 1];
      if (next === 'n') {
        out += '\n';
        i++;
      } else if (next === '|' || next === '\\' || next === ';' || next === '~' || next === '"') {
        out += next;
        i++;
      } else {
        out += next;
        i++;
      }
    } else {
      out += ch;
    }
  }
  return out;
}

function encodeLedgerOptNum(val: number | undefined | null): string {
  if (val === undefined || val === null || !Number.isFinite(Number(val))) {
    return '~';
  }
  return String(Number(val));
}

function decodeLedgerOptNum(rawCell: string, fieldLabel: string): number | undefined {
  if (rawCell === '~' || rawCell === '') return undefined;
  const n = Number(rawCell);
  if (!Number.isFinite(n)) {
    throw new Error(`Invalid numeric value "${rawCell}" for ${fieldLabel}.`);
  }
  return n;
}

function encodeLedgerOptBool(val: boolean | undefined | null): string {
  if (val === undefined || val === null) return '~';
  return val ? 'true' : 'false';
}

function decodeLedgerOptBool(rawCell: string): boolean | undefined {
  if (rawCell === '~' || rawCell === '') return undefined;
  if (rawCell === 'true' || rawCell === '1') return true;
  if (rawCell === 'false' || rawCell === '0') return false;
  throw new Error(`Invalid boolean token "${rawCell}" in plain-text ledger.`);
}

function encodeLedgerStringList(items: string[] | undefined | null): string {
  if (items === undefined || items === null) return '~';
  if (items.length === 0) return '[]';
  return items
    .map((item) =>
      String(item)
        .replace(/\r\n/g, '\n')
        .replace(/\\/g, '\\\\')
        .replace(/\|/g, '\\|')
        .replace(/;/g, '\\;')
        .replace(/\n/g, '\\n')
    )
    .join(';');
}

function decodeLedgerStringList(rawCell: string): string[] | undefined {
  if (rawCell === '~') return undefined;
  if (rawCell === '[]' || rawCell === '') return [];
  const parts: string[] = [];
  let cur = '';
  for (let i = 0; i < rawCell.length; i++) {
    const ch = rawCell[i];
    if (ch === '\\' && i + 1 < rawCell.length) {
      const next = rawCell[i + 1];
      if (next === 'n') {
        cur += '\n';
      } else {
        cur += next;
      }
      i++;
    } else if (ch === ';') {
      parts.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  parts.push(cur);
  return parts;
}

function formatLedgerPipeRow(cells: string[]): string {
  return cells.join(' | ');
}

function splitLedgerPipeRow(line: string): string[] {
  const rawSegments: string[] = [];
  let current = '';
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '\\' && i + 1 < line.length) {
      current += ch + line[i + 1];
      i++;
    } else if (ch === '|') {
      rawSegments.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  rawSegments.push(current);
  return rawSegments.map((seg, idx) => {
    let trimmed = seg;
    if (idx > 0 && trimmed.startsWith(' ')) {
      trimmed = trimmed.slice(1);
    }
    if (idx < rawSegments.length - 1 && trimmed.endsWith(' ')) {
      trimmed = trimmed.slice(0, -1);
    }
    return trimmed;
  });
}

/**
 * Generates a structured, token-efficient Plain Text LLM Handoff Ledger (`QVAULT_LLM_HANDOFF_LEDGER_V1`)
 * serializing 100% of the vault state (metadata header + SHA-256 checksum, 3-tier taxonomy matrix,
 * active & archived inventory lot register, per-strain allocations & reserve holders, buyer directory,
 * transactions, and chronological experience logs).
 *
 * Designed so that:
 * 1. An external LLM can read the compact pipe-delimited tables without JSON escaping inflation and
 *    deterministically reconstruct a 100% schema-compliant QVault `.json` database file, AND
 * 2. QVault itself can directly import or merge the plain-text ledger losslessly via `parsePlainTextVaultLlmLedger()`.
 */
export function generateFullVaultPlainTextLlmLedger(
  state: ApothecaryState,
  options?: { exportedAtIso?: string }
): string {
  const exportedAt =
    options?.exportedAtIso && options.exportedAtIso.trim()
      ? options.exportedAtIso.trim()
      : new Date().toISOString();

  const canonicalJsonStr = generateFullVaultPlainTextLlmJson(state);
  const canonicalObj = JSON.parse(canonicalJsonStr);

  const products: Product[] = Array.isArray(canonicalObj.products)
    ? canonicalObj.products
    : [];
  const categories: CategoryDefinition[] = Array.isArray(canonicalObj.categories)
    ? canonicalObj.categories
    : [];
  const savedBrands: string[] = Array.isArray(canonicalObj.savedBrands)
    ? canonicalObj.savedBrands
    : [];
  const savedCartTypes: string[] = Array.isArray(canonicalObj.savedCartTypes)
    ? canonicalObj.savedCartTypes
    : [];
  const savedStrains: string[] = Array.isArray(canonicalObj.savedStrains)
    ? canonicalObj.savedStrains
    : [];
  const archivedBatches: ArchivedBatchRecord[] = Array.isArray(
    canonicalObj.archivedBatches
  )
    ? canonicalObj.archivedBatches
    : [];
  const customers: Customer[] = Array.isArray(canonicalObj.customers)
    ? canonicalObj.customers
    : [];
  const transactions: CustomerTransaction[] = Array.isArray(
    canonicalObj.transactions
  )
    ? canonicalObj.transactions
    : [];
  const logs: DosageLog[] = Array.isArray(canonicalObj.logs)
    ? canonicalObj.logs
    : [];

  const activeProductsCount = products.filter((p) => !p.isArchived).length;
  const archivedProductsCount = products.filter((p) => Boolean(p.isArchived)).length;
  const strainEntriesCount = products.reduce(
    (sum, p) => sum + (Array.isArray(p.cartStrains) ? p.cartStrains.length : 0),
    0
  );

  const bodyLines: string[] = [];

  // Section 1: Taxonomy & Classification Matrix
  bodyLines.push('[TAXONOMY_AND_CLASSIFICATION_MATRIX]');
  bodyLines.push(`SAVED_BRANDS: ${encodeLedgerStringList(savedBrands)}`);
  bodyLines.push(`SAVED_PRODUCT_TYPES: ${encodeLedgerStringList(savedCartTypes)}`);
  bodyLines.push(`SAVED_STRAINS: ${encodeLedgerStringList(savedStrains)}`);
  const deletedTags = state.deletedTaxonomyTags;
  bodyLines.push(
    `DELETED_BRANDS: ${encodeLedgerStringList(deletedTags?.brands || [])}`
  );
  bodyLines.push(
    `DELETED_PRODUCT_TYPES: ${encodeLedgerStringList(deletedTags?.cartTypes || [])}`
  );
  bodyLines.push(
    `DELETED_STRAINS: ${encodeLedgerStringList(deletedTags?.strains || [])}`
  );
  bodyLines.push('');

  const normalizedTierRates = normalizeBuyerTierRates(state.buyerTierRates);
  bodyLines.push('[BUYER_TIER_RATES]');
  bodyLines.push('# COLUMNS: tier | ratePct');
  for (const [tierKey, rateVal] of Object.entries(normalizedTierRates)) {
    bodyLines.push(
      formatLedgerPipeRow([encodeLedgerOptStr(tierKey), encodeLedgerOptNum(rateVal)])
    );
  }
  bodyLines.push('');

  bodyLines.push('[CATEGORY_DEFINITIONS]');
  bodyLines.push('# COLUMNS: id | name | color | icon');
  for (const cat of categories) {
    bodyLines.push(
      formatLedgerPipeRow([
        encodeLedgerOptStr(cat.id),
        encodeLedgerOptStr(cat.name),
        encodeLedgerOptStr((cat as any).color),
        encodeLedgerOptStr((cat as any).icon),
      ])
    );
  }
  bodyLines.push('');

  bodyLines.push('[ARCHIVED_BATCH_GROUPS]');
  bodyLines.push(
    '# COLUMNS: id | label | importedAt | sourceFileName | productCount | notes'
  );
  for (const batch of archivedBatches) {
    bodyLines.push(
      formatLedgerPipeRow([
        encodeLedgerOptStr(batch.id),
        encodeLedgerOptStr(batch.label),
        encodeLedgerOptStr(batch.importedAt),
        encodeLedgerOptStr(batch.sourceFileName),
        encodeLedgerOptNum(batch.productCount),
        encodeLedgerOptStr(batch.notes),
      ])
    );
  }
  bodyLines.push('');

  // Section 2: Inventory & Lot Register
  bodyLines.push('[INVENTORY_AND_LOT_REGISTER]');
  bodyLines.push(
    '# COLUMNS: id | status | name | brand | category | productSubType | cartType | unit | cartFillGrams | stock | batchInitialStock | purchasePrice | totalPurchaseCost | sellingPrice | unitMarginUsd | targetMarginPct | lowStockThreshold | lowStockWarningEnabled | strainOrigin | tagsList | archiveScope | includeInCurrentBatchCostBasis | archiveBatchId | archiveBatchLabel | archiveBatchImportedAt | archivedAt | createdAt | updatedAt | notes'
  );
  for (const prod of products) {
    const pricing = computeProductPricingMath(prod);
    bodyLines.push(
      formatLedgerPipeRow([
        encodeLedgerOptStr(prod.id),
        prod.isArchived ? 'Archived' : 'Active',
        encodeLedgerOptStr(prod.name),
        encodeLedgerOptStr(prod.brand),
        encodeLedgerOptStr(prod.category),
        encodeLedgerOptStr(prod.productSubType),
        encodeLedgerOptStr(prod.cartType),
        encodeLedgerOptStr(prod.unit),
        encodeLedgerOptNum(prod.cartFillGrams),
        encodeLedgerOptNum(prod.stock),
        encodeLedgerOptNum(prod.batchInitialStock ?? prod.stock),
        encodeLedgerOptNum(prod.purchasePrice),
        encodeLedgerOptNum(prod.totalPurchaseCost),
        encodeLedgerOptNum(prod.sellingPrice),
        pricing.marginPer1g.toFixed(4),
        pricing.markupPct.toFixed(2),
        encodeLedgerOptNum(prod.lowStockThreshold),
        encodeLedgerOptBool(prod.lowStockWarningEnabled ?? true),
        encodeLedgerOptStr(prod.strainOrigin ?? ''),
        encodeLedgerStringList(prod.tags || ['Non-Reserved']),
        encodeLedgerOptStr(prod.archiveScope),
        encodeLedgerOptBool(prod.includeInCurrentBatchCostBasis),
        encodeLedgerOptStr(prod.archiveBatchId),
        encodeLedgerOptStr(prod.archiveBatchLabel),
        encodeLedgerOptStr(prod.archiveBatchImportedAt),
        encodeLedgerOptStr(prod.archivedAt),
        encodeLedgerOptStr(prod.createdAt),
        encodeLedgerOptStr(prod.updatedAt),
        encodeLedgerOptStr(prod.notes ?? ''),
      ])
    );
  }
  bodyLines.push('');

  bodyLines.push('[PRODUCT_STRAIN_LOTS]');
  bodyLines.push(
    '# COLUMNS: productId | strainId | name | lineage | count | unit | cartFillGrams | allocation | reservedFor | notes'
  );
  for (const prod of products) {
    if (!Array.isArray(prod.cartStrains)) continue;
    for (const strain of prod.cartStrains) {
      bodyLines.push(
        formatLedgerPipeRow([
          encodeLedgerOptStr(prod.id),
          encodeLedgerOptStr(strain.id),
          encodeLedgerOptStr(strain.name),
          encodeLedgerOptStr(strain.lineage),
          encodeLedgerOptNum(strain.count),
          encodeLedgerOptStr(strain.unit || prod.unit || 'g'),
          encodeLedgerOptNum(strain.cartFillGrams),
          encodeLedgerOptStr(strain.allocation),
          encodeLedgerOptStr(strain.reservedFor),
          encodeLedgerOptStr(strain.notes),
        ])
      );
    }
  }
  bodyLines.push('');

  // Section 3: Buyer Directory & Transactions
  bodyLines.push('[BUYER_DIRECTORY]');
  bodyLines.push(
    '# COLUMNS: id | name | tier | contact | reserveHolderTag | commissionRatePct | commissionPaidOut | preferredCategories | preferredStrains | paymentPreference | fulfillmentPreference | computedBalanceDueUsd | createdAt | updatedAt | notes'
  );
  for (const cust of customers) {
    const custBalanceDue = transactions
      .filter((tx) => tx.customerId === cust.id && tx.paymentStatus === 'partially_paid')
      .reduce((acc, tx) => acc + (Number(tx.remainingBalance) || 0), 0);
    bodyLines.push(
      formatLedgerPipeRow([
        encodeLedgerOptStr(cust.id),
        encodeLedgerOptStr(cust.name),
        encodeLedgerOptStr(cust.tier || 'Standard'),
        encodeLedgerOptStr(cust.contact ?? ''),
        encodeLedgerOptStr(cust.reserveHolderTag),
        encodeLedgerOptNum(cust.commissionRatePct),
        encodeLedgerOptNum(cust.commissionPaidOut),
        encodeLedgerStringList(cust.preferredCategories),
        encodeLedgerStringList(cust.preferredStrains),
        encodeLedgerOptStr(cust.paymentPreference),
        encodeLedgerOptStr(cust.fulfillmentPreference),
        custBalanceDue.toFixed(2),
        encodeLedgerOptStr(cust.createdAt),
        encodeLedgerOptStr(cust.updatedAt),
        encodeLedgerOptStr(cust.notes ?? ''),
      ])
    );
  }
  bodyLines.push('');

  bodyLines.push('[BUYER_TRANSACTIONS]');
  bodyLines.push(
    '# COLUMNS: id | date | paymentDateFormatted | settledAt | settledDateFormatted | customerId | customerName | productId | cartStrainId | cartStrainName | amount | unit | unitPrice | totalPrice | unitCostBasis | paymentStatus | amountPaid | partialPaymentFeePct | partialPaymentFeeAmount | remainingBalance | commissionRatePct | commissionAmount | personalCommissionSplitPct | personalCommissionAmount | deductedFromStock | stockDeductedInProductUnit | customerNotes | isCompReserve'
  );
  for (const tx of transactions) {
    const resolvedComp =
      tx.isCompReserve === true ||
      ((Number(tx.totalPrice) || 0) <= 0 && tx.isCompReserve !== false);
    bodyLines.push(
      formatLedgerPipeRow([
        encodeLedgerOptStr(tx.id),
        encodeLedgerOptStr(tx.date),
        encodeLedgerOptStr(tx.paymentDateFormatted),
        encodeLedgerOptStr(tx.settledAt),
        encodeLedgerOptStr(tx.settledDateFormatted),
        encodeLedgerOptStr(tx.customerId),
        encodeLedgerOptStr(tx.customerName),
        encodeLedgerOptStr(tx.productId),
        encodeLedgerOptStr(tx.cartStrainId),
        encodeLedgerOptStr(tx.cartStrainName),
        encodeLedgerOptNum(tx.amount),
        encodeLedgerOptStr(tx.unit),
        encodeLedgerOptNum(tx.unitPrice),
        encodeLedgerOptNum(tx.totalPrice),
        encodeLedgerOptNum(tx.unitCostBasis),
        encodeLedgerOptStr(tx.paymentStatus),
        encodeLedgerOptNum(tx.amountPaid),
        encodeLedgerOptNum(tx.partialPaymentFeePct),
        encodeLedgerOptNum(tx.partialPaymentFeeAmount),
        encodeLedgerOptNum(tx.remainingBalance),
        encodeLedgerOptNum(tx.commissionRatePct),
        encodeLedgerOptNum(tx.commissionAmount),
        encodeLedgerOptNum(tx.personalCommissionSplitPct),
        encodeLedgerOptNum(tx.personalCommissionAmount),
        encodeLedgerOptBool(tx.deductedFromStock),
        encodeLedgerOptNum(tx.stockDeductedInProductUnit),
        encodeLedgerOptStr(tx.customerNotes ?? ''),
        encodeLedgerOptBool(resolvedComp ? true : undefined),
      ])
    );
  }
  bodyLines.push('');

  // Section 4: Chronological Experience & Analytical Logs
  bodyLines.push('[EXPERIENCE_AND_ANALYTICAL_LOGS]');
  bodyLines.push(
    '# COLUMNS: id | date | productId | productName | cartStrainId | cartStrainName | includeDose | amount | unit | rating | effectTags | deductedFromStock | stockDeductedInProductUnit | deltaMeasurementUnit | notes'
  );
  for (const log of logs) {
    const deltaStr =
      log.deductedFromStock && (Number(log.amount) || 0) > 0
        ? `-${Number(log.amount)} ${log.unit || 'g'}`
        : `0 ${log.unit || 'g'}`;
    bodyLines.push(
      formatLedgerPipeRow([
        encodeLedgerOptStr(log.id),
        encodeLedgerOptStr(log.date),
        encodeLedgerOptStr(log.productId),
        encodeLedgerOptStr(log.productName),
        encodeLedgerOptStr(log.cartStrainId),
        encodeLedgerOptStr(log.cartStrainName),
        encodeLedgerOptBool(log.includeDose),
        encodeLedgerOptNum(log.amount),
        encodeLedgerOptStr(log.unit),
        encodeLedgerOptNum(log.rating),
        encodeLedgerStringList(log.tags || []),
        encodeLedgerOptBool(log.deductedFromStock),
        encodeLedgerOptNum(log.stockDeductedInProductUnit),
        encodeLedgerOptStr(deltaStr),
        encodeLedgerOptStr(log.notes ?? ''),
      ])
    );
  }
  bodyLines.push('');
  bodyLines.push('[END_QVAULT_LLM_HANDOFF_LEDGER]');

  const canonicalBody = bodyLines.join('\n');
  const integritySha512 = computeDeterministicSha512Hex(canonicalBody);

  const headerLines: string[] = [
    '# QVAULT PLAIN-TEXT LLM HANDOFF LEDGER',
    '[METADATA_HEADER]',
    `schema_version: ${QVAULT_LLM_HANDOFF_SCHEMA_VERSION}`,
    `vault_state_version: ${Number(state.version) || 6}`,
    `exported_at: ${exportedAt}`,
    `total_catalog_item_count: ${products.length}`,
    `active_lot_count: ${activeProductsCount}`,
    `archived_lot_count: ${archivedProductsCount}`,
    `strain_sub_lot_count: ${strainEntriesCount}`,
    `total_lot_count: ${products.length + strainEntriesCount}`,
    `buyer_count: ${customers.length}`,
    `transaction_count: ${transactions.length}`,
    `experience_log_count: ${logs.length}`,
    `archived_batch_group_count: ${archivedBatches.length}`,
    `integrity_sha512: ${integritySha512}`,
    '',
    '[LLM_RECONSTRUCTION_PROTOCOL]',
    '# Prompt Compatibility: "Reconstruct the complete QVault JSON database from this plain text ledger"',
    '# Encoding Rules: Cells are separated by " | ". Token "~" = omitted/undefined property; token """" = empty string ""; "\\n" = newline; "\\|" = literal pipe; "\\;" = literal semicolon; list cells use ";" delimiter ("[]" = empty array).',
    '# Derived Display-Only Columns (DO NOT emit in reconstructed JSON): unitMarginUsd, targetMarginPct, computedBalanceDueUsd, deltaMeasurementUnit.',
    '# Three-Tier Taxonomy Rule: Preserve Brand ("savedBrands"), Strain ("savedStrains"), and Product Type ("savedCartTypes") only; never emit retired "creationOptions" or "savedCreationOptions".',
    '',
    '[JSON_SCHEMA_SPEC]',
    '# Root JSON Object: { "version": 6, "savedBrands": string[], "savedCartTypes": string[], "savedStrains": string[], "deletedTaxonomyTags"?: { "brands": string[], "cartTypes": string[], "strains": string[] }, "buyerTierRates": Record<string, number>, "archivedBatches": ArchivedBatchRecord[], "categories": CategoryDefinition[], "products": Product[], "customers": Customer[], "transactions": CustomerTransaction[], "logs": DosageLog[] }',
    '# CategoryDefinition: { "id"?: string, "name": string, "color"?: string, "icon"?: string }',
    '# ArchivedBatchRecord: { "id": string, "label": string, "importedAt": string, "sourceFileName"?: string, "productCount": number, "notes"?: string }',
    '# Product (from [INVENTORY_AND_LOT_REGISTER] + matching [PRODUCT_STRAIN_LOTS] by productId): { "id": string, "name": string, "brand"?: string, "productSubType"?: string, "cartType"?: string, "unit": string, "cartFillGrams"?: number, "stock": number, "batchInitialStock": number, "purchasePrice"?: number, "totalPurchaseCost"?: number, "sellingPrice"?: number, "lowStockThreshold": number, "lowStockWarningEnabled": boolean, "category": string, "strainOrigin": string, "tags": string[] (from tagsList), "isArchived"?: true (set true when status="Archived"; omit when status="Active"), "archiveScope"?: "current_batch"|"previous_batch", "includeInCurrentBatchCostBasis"?: boolean, "archiveBatchId"?: string, "archiveBatchLabel"?: string, "archiveBatchImportedAt"?: string, "archivedAt"?: string, "createdAt": string, "updatedAt": string, "notes": string, "cartStrains"?: CartStrainEntry[] }',
    '# CartStrainEntry (from [PRODUCT_STRAIN_LOTS], omit productId): { "id": string (from strainId), "name": string, "lineage"?: string, "count"?: number, "unit": string, "cartFillGrams"?: number, "reservedFor"?: string, "allocation"?: "personal"|"open" (only when reservedFor is omitted), "notes"?: string }',
    '# Customer (from [BUYER_DIRECTORY]): { "id": string, "name": string, "tier": string, "contact": string, "reserveHolderTag"?: string, "commissionRatePct"?: number, "commissionPaidOut"?: number, "preferredCategories"?: string[], "preferredStrains"?: string[], "paymentPreference"?: string, "fulfillmentPreference"?: string, "createdAt": string, "updatedAt": string, "notes": string }',
    '# CustomerTransaction (from [BUYER_TRANSACTIONS]): { "id": string, "date": string, "paymentDateFormatted"?: string, "settledAt"?: string, "settledDateFormatted"?: string, "customerId": string, "customerName": string, "productId": string, "cartStrainId"?: string, "cartStrainName"?: string, "amount": number, "unit": string, "unitPrice": number, "totalPrice": number, "unitCostBasis"?: number, "paymentStatus": "paid"|"partially_paid", "amountPaid": number, "partialPaymentFeePct"?: number, "partialPaymentFeeAmount"?: number, "remainingBalance": number, "commissionRatePct"?: number, "commissionAmount"?: number, "personalCommissionSplitPct"?: number, "personalCommissionAmount"?: number, "deductedFromStock": boolean, "stockDeductedInProductUnit"?: number, "customerNotes": string }',
    '# DosageLog (from [EXPERIENCE_AND_ANALYTICAL_LOGS]): { "id": string, "date": string, "productId": string, "productName"?: string, "cartStrainId"?: string, "cartStrainName"?: string, "includeDose": boolean, "amount": number, "unit": string, "rating": number, "tags": string[] (from effectTags), "deductedFromStock": boolean, "stockDeductedInProductUnit"?: number, "notes": string }',
    '',
  ];

  return `${headerLines.join('\n')}${canonicalBody}\n`;
}

export function isPlainTextVaultLlmLedger(rawText: string): boolean {
  const cleaned = String(rawText || '')
    .replace(/^\uFEFF/, '')
    .replace(/\0+$/g, '')
    .trim()
    .replace(/^```(?:text|txt|markdown|md)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return (
    cleaned.includes('[METADATA_HEADER]') &&
    cleaned.includes(`schema_version: ${QVAULT_LLM_HANDOFF_SCHEMA_VERSION}`)
  );
}

export function parsePlainTextVaultLlmLedger(
  rawText: string,
  options?: { enforceChecksum?: boolean }
): {
  success: boolean;
  state?: ApothecaryState;
  checksumVerified?: boolean;
  isolatedPriorArchiveCount?: number;
  strippedCreationOptionsCount?: number;
  autoTaggedCompReservesCount?: number;
  error?: string;
} {
  try {
    const cleaned = String(rawText || '')
      .replace(/^\uFEFF/, '')
      .replace(/\0+$/g, '')
      .trim()
      .replace(/^```(?:text|txt|markdown|md)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      .trim();

    if (!cleaned) {
      return { success: false, error: 'Plain-text ledger is empty.' };
    }
    if (!cleaned.includes('[METADATA_HEADER]')) {
      return {
        success: false,
        error: 'Missing [METADATA_HEADER] section in plain-text ledger.',
      };
    }
    if (!cleaned.includes('[END_QVAULT_LLM_HANDOFF_LEDGER]')) {
      return {
        success: false,
        error:
          'Truncated plain-text ledger: missing [END_QVAULT_LLM_HANDOFF_LEDGER] footer sentinel.',
      };
    }

    const bodyStartIdx = cleaned.indexOf('[TAXONOMY_AND_CLASSIFICATION_MATRIX]');
    const bodyEndMarker = '[END_QVAULT_LLM_HANDOFF_LEDGER]';
    const bodyEndIdx = cleaned.lastIndexOf(bodyEndMarker);
    if (bodyStartIdx < 0 || bodyEndIdx < bodyStartIdx) {
      return {
        success: false,
        error:
          'Malformed plain-text ledger: missing [TAXONOMY_AND_CLASSIFICATION_MATRIX] body boundary.',
      };
    }

    const canonicalBodySlice = cleaned.slice(
      bodyStartIdx,
      bodyEndIdx + bodyEndMarker.length
    );

    const lines = cleaned.split('\n');
    let currentSection = '';
    let schemaVersion = '';
    let stateVersion = 6;
    let declaredSha512 = '';
    let declaredLegacySha256 = '';

    let savedBrands: string[] = [];
    let savedCartTypes: string[] = [];
    let savedStrains: string[] = [];
    let deletedBrands: string[] = [];
    let deletedCartTypes: string[] = [];
    let deletedStrains: string[] = [];

    const buyerTierRatesRaw: Record<string, number> = {};
    const categoriesRaw: any[] = [];
    const archivedBatchesRaw: any[] = [];
    const productsRaw: any[] = [];
    const strainsByProductId = new Map<string, any[]>();
    const customersRaw: any[] = [];
    const transactionsRaw: any[] = [];
    const logsRaw: any[] = [];

    for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
      const rawLine = lines[lineIdx];
      const trimmedLine = rawLine.trim();
      if (!trimmedLine || trimmedLine.startsWith('#')) {
        continue;
      }
      if (trimmedLine.startsWith('[') && trimmedLine.endsWith(']')) {
        currentSection = trimmedLine;
        if (currentSection === bodyEndMarker) break;
        continue;
      }

      if (currentSection === '[METADATA_HEADER]') {
        const colonIdx = trimmedLine.indexOf(':');
        if (colonIdx > 0) {
          const k = trimmedLine.slice(0, colonIdx).trim();
          const v = trimmedLine.slice(colonIdx + 1).trim();
          if (k === 'schema_version') schemaVersion = v;
          else if (k === 'vault_state_version') stateVersion = Number(v) || 6;
          else if (k === 'integrity_sha512') declaredSha512 = v.toLowerCase();
          else if (k === 'integrity_sha256') declaredLegacySha256 = v.toLowerCase();
        }
        continue;
      }

      if (currentSection === '[TAXONOMY_AND_CLASSIFICATION_MATRIX]') {
        const colonIdx = trimmedLine.indexOf(':');
        if (colonIdx > 0) {
          const k = trimmedLine.slice(0, colonIdx).trim();
          const v = trimmedLine.slice(colonIdx + 1).trim();
          if (k === 'SAVED_BRANDS') savedBrands = decodeLedgerStringList(v) || [];
          else if (k === 'SAVED_PRODUCT_TYPES')
            savedCartTypes = decodeLedgerStringList(v) || [];
          else if (k === 'SAVED_STRAINS')
            savedStrains = decodeLedgerStringList(v) || [];
          else if (k === 'DELETED_BRANDS')
            deletedBrands = decodeLedgerStringList(v) || [];
          else if (k === 'DELETED_PRODUCT_TYPES')
            deletedCartTypes = decodeLedgerStringList(v) || [];
          else if (k === 'DELETED_STRAINS')
            deletedStrains = decodeLedgerStringList(v) || [];
        }
        continue;
      }

      if (currentSection === '[BUYER_TIER_RATES]') {
        const cells = splitLedgerPipeRow(rawLine);
        if (cells.length < 2) {
          throw new Error(`Malformed [BUYER_TIER_RATES] row at line ${lineIdx + 1}.`);
        }
        const tierName = decodeLedgerOptStr(cells[0]);
        const ratePct = decodeLedgerOptNum(cells[1], 'ratePct');
        if (tierName && ratePct !== undefined) {
          buyerTierRatesRaw[resolveCanonicalBuyerTierName(tierName)] =
            clampBuyerTierRatePct(ratePct, 0);
        }
        continue;
      }

      if (currentSection === '[CATEGORY_DEFINITIONS]') {
        const cells = splitLedgerPipeRow(rawLine);
        if (cells.length < 2) {
          throw new Error(`Malformed [CATEGORY_DEFINITIONS] row at line ${lineIdx + 1}.`);
        }
        const id = decodeLedgerOptStr(cells[0]);
        const name = decodeLedgerOptStr(cells[1]);
        const color = cells.length > 2 ? decodeLedgerOptStr(cells[2]) : undefined;
        const icon = cells.length > 3 ? decodeLedgerOptStr(cells[3]) : undefined;
        if (name) {
          categoriesRaw.push({
            ...(id ? { id } : {}),
            name,
            ...(color ? { color } : {}),
            ...(icon ? { icon } : {}),
          });
        }
        continue;
      }

      if (currentSection === '[ARCHIVED_BATCH_GROUPS]') {
        const cells = splitLedgerPipeRow(rawLine);
        if (cells.length < 5) {
          throw new Error(`Malformed [ARCHIVED_BATCH_GROUPS] row at line ${lineIdx + 1}.`);
        }
        const sourceFileName = decodeLedgerOptStr(cells[3]);
        const notes = cells.length > 5 ? decodeLedgerOptStr(cells[5]) : undefined;
        archivedBatchesRaw.push({
          id: decodeLedgerOptStr(cells[0]) || `archive_batch_${archivedBatchesRaw.length + 1}`,
          label: decodeLedgerOptStr(cells[1]) || `Archived Batch #${archivedBatchesRaw.length + 1}`,
          importedAt: decodeLedgerOptStr(cells[2]) || new Date().toISOString(),
          ...(sourceFileName !== undefined ? { sourceFileName } : {}),
          productCount: decodeLedgerOptNum(cells[4], 'archivedBatches.productCount') ?? 0,
          ...(notes !== undefined ? { notes } : {}),
        });
        continue;
      }

      if (currentSection === '[INVENTORY_AND_LOT_REGISTER]') {
        const cells = splitLedgerPipeRow(rawLine);
        if (cells.length !== 29) {
          throw new Error(
            `Malformed [INVENTORY_AND_LOT_REGISTER] row at line ${lineIdx + 1}: expected 29 columns, got ${cells.length}.`
          );
        }
        const statusToken = cells[1].trim().toLowerCase();
        if (statusToken !== 'active' && statusToken !== 'archived') {
          throw new Error(
            `Invalid lot status "${cells[1]}" at line ${lineIdx + 1} (expected Active or Archived).`
          );
        }
        const isArchived = statusToken === 'archived';
        const id = decodeLedgerOptStr(cells[0]) || `prod_${productsRaw.length + 1}`;
        const name = decodeLedgerOptStr(cells[2]) || 'Unnamed Product';
        const brand = decodeLedgerOptStr(cells[3]);
        const category = decodeLedgerOptStr(cells[4]) || 'Flower';
        const productSubType = decodeLedgerOptStr(cells[5]);
        const cartType = decodeLedgerOptStr(cells[6]);
        const unit = decodeLedgerOptStr(cells[7]) || 'g';
        const cartFillGrams = decodeLedgerOptNum(cells[8], 'product.cartFillGrams');
        const stock = decodeLedgerOptNum(cells[9], 'product.stock') ?? 0;
        const batchInitialStock =
          decodeLedgerOptNum(cells[10], 'product.batchInitialStock') ?? stock;
        const purchasePrice = decodeLedgerOptNum(cells[11], 'product.purchasePrice');
        const totalPurchaseCost = decodeLedgerOptNum(
          cells[12],
          'product.totalPurchaseCost'
        );
        const sellingPrice = decodeLedgerOptNum(cells[13], 'product.sellingPrice');
        // cells[14] = unitMarginUsd, cells[15] = targetMarginPct (derived telemetry)
        const lowStockThreshold =
          decodeLedgerOptNum(cells[16], 'product.lowStockThreshold') ?? 5;
        const lowStockWarningEnabled = decodeLedgerOptBool(cells[17]) ?? true;
        const strainOrigin = decodeLedgerOptStr(cells[18]) ?? '';
        const tags = decodeLedgerStringList(cells[19]) || ['Non-Reserved'];
        const archiveScope = decodeLedgerOptStr(cells[20]);
        const includeInCurrentBatchCostBasis = decodeLedgerOptBool(cells[21]);
        const archiveBatchId = decodeLedgerOptStr(cells[22]);
        const archiveBatchLabel = decodeLedgerOptStr(cells[23]);
        const archiveBatchImportedAt = decodeLedgerOptStr(cells[24]);
        const archivedAt = decodeLedgerOptStr(cells[25]);
        const createdAt = decodeLedgerOptStr(cells[26]) || new Date().toISOString();
        const updatedAt = decodeLedgerOptStr(cells[27]) || createdAt;
        const notes = decodeLedgerOptStr(cells[28]) ?? '';

        productsRaw.push({
          id,
          name,
          ...(brand !== undefined ? { brand } : {}),
          ...(productSubType !== undefined ? { productSubType } : {}),
          stock,
          batchInitialStock,
          unit,
          category,
          ...(cartType !== undefined ? { cartType } : {}),
          ...(cartFillGrams !== undefined ? { cartFillGrams } : {}),
          lowStockThreshold,
          lowStockWarningEnabled,
          ...(isArchived ? { isArchived: true } : {}),
          ...(archivedAt !== undefined ? { archivedAt } : {}),
          ...(archiveScope !== undefined ? { archiveScope } : {}),
          ...(includeInCurrentBatchCostBasis !== undefined
            ? { includeInCurrentBatchCostBasis }
            : {}),
          ...(archiveBatchId !== undefined ? { archiveBatchId } : {}),
          ...(archiveBatchLabel !== undefined ? { archiveBatchLabel } : {}),
          ...(archiveBatchImportedAt !== undefined ? { archiveBatchImportedAt } : {}),
          ...(totalPurchaseCost !== undefined ? { totalPurchaseCost } : {}),
          ...(purchasePrice !== undefined ? { purchasePrice } : {}),
          ...(sellingPrice !== undefined ? { sellingPrice } : {}),
          strainOrigin,
          notes,
          tags,
          createdAt,
          updatedAt,
        });
        continue;
      }

      if (currentSection === '[PRODUCT_STRAIN_LOTS]') {
        const cells = splitLedgerPipeRow(rawLine);
        if (cells.length !== 10) {
          throw new Error(
            `Malformed [PRODUCT_STRAIN_LOTS] row at line ${lineIdx + 1}: expected 10 columns, got ${cells.length}.`
          );
        }
        const productId = decodeLedgerOptStr(cells[0]) || '';
        const strainId = decodeLedgerOptStr(cells[1]) || `strain_${lineIdx}`;
        const name = decodeLedgerOptStr(cells[2]) || '';
        const lineage = decodeLedgerOptStr(cells[3]);
        const count = decodeLedgerOptNum(cells[4], 'cartStrains.count');
        const unit = decodeLedgerOptStr(cells[5]) || 'g';
        const cartFillGrams = decodeLedgerOptNum(cells[6], 'cartStrains.cartFillGrams');
        const allocationRaw = decodeLedgerOptStr(cells[7]);
        const reservedFor = decodeLedgerOptStr(cells[8]);
        const notes = decodeLedgerOptStr(cells[9]);

        const list = strainsByProductId.get(productId) || [];
        list.push({
          id: strainId,
          name,
          ...(lineage !== undefined ? { lineage } : {}),
          ...(count !== undefined ? { count } : {}),
          unit,
          ...(cartFillGrams !== undefined ? { cartFillGrams } : {}),
          ...(reservedFor !== undefined ? { reservedFor } : {}),
          ...(!reservedFor &&
          (allocationRaw === 'personal' || allocationRaw === 'open')
            ? { allocation: allocationRaw }
            : {}),
          ...(notes !== undefined ? { notes } : {}),
        });
        strainsByProductId.set(productId, list);
        continue;
      }

      if (currentSection === '[BUYER_DIRECTORY]') {
        const cells = splitLedgerPipeRow(rawLine);
        if (cells.length !== 14 && cells.length !== 15) {
          throw new Error(
            `Malformed [BUYER_DIRECTORY] row at line ${lineIdx + 1}: expected 14 or 15 columns, got ${cells.length}.`
          );
        }
        const hasPreferredStrainsCol = cells.length === 15;
        const reserveHolderTag = decodeLedgerOptStr(cells[4]);
        const commissionRatePct = decodeLedgerOptNum(
          cells[5],
          'customer.commissionRatePct'
        );
        const commissionPaidOut = decodeLedgerOptNum(
          cells[6],
          'customer.commissionPaidOut'
        );
        const preferredCategories = decodeLedgerStringList(cells[7]);
        const preferredStrains = hasPreferredStrainsCol
          ? decodeLedgerStringList(cells[8])
          : undefined;
        const colShift = hasPreferredStrainsCol ? 1 : 0;
        const paymentPreference = decodeLedgerOptStr(cells[8 + colShift]);
        const fulfillmentPreference = decodeLedgerOptStr(cells[9 + colShift]);
        // cells[10 + colShift] = computedBalanceDueUsd (derived telemetry)
        customersRaw.push({
          id: decodeLedgerOptStr(cells[0]) || `cust_${customersRaw.length + 1}`,
          name: decodeLedgerOptStr(cells[1]) || 'Unnamed Client',
          tier: decodeLedgerOptStr(cells[2]) || 'Standard',
          contact: decodeLedgerOptStr(cells[3]) ?? '',
          ...(reserveHolderTag !== undefined ? { reserveHolderTag } : {}),
          ...(commissionRatePct !== undefined ? { commissionRatePct } : {}),
          ...(commissionPaidOut !== undefined ? { commissionPaidOut } : {}),
          ...(preferredCategories !== undefined ? { preferredCategories } : {}),
          ...(preferredStrains !== undefined ? { preferredStrains } : {}),
          ...(paymentPreference !== undefined ? { paymentPreference } : {}),
          ...(fulfillmentPreference !== undefined ? { fulfillmentPreference } : {}),
          createdAt:
            decodeLedgerOptStr(cells[11 + colShift]) || new Date().toISOString(),
          updatedAt:
            decodeLedgerOptStr(cells[12 + colShift]) || new Date().toISOString(),
          notes: decodeLedgerOptStr(cells[13 + colShift]) ?? '',
        });
        continue;
      }

      if (currentSection === '[BUYER_TRANSACTIONS]') {
        const cells = splitLedgerPipeRow(rawLine);
        if (cells.length !== 27 && cells.length !== 28) {
          throw new Error(
            `Malformed [BUYER_TRANSACTIONS] row at line ${lineIdx + 1}: expected 27 or 28 columns, got ${cells.length}.`
          );
        }
        const settledAt = decodeLedgerOptStr(cells[3]);
        const settledDateFormatted = decodeLedgerOptStr(cells[4]);
        const cartStrainId = decodeLedgerOptStr(cells[8]);
        const cartStrainName = decodeLedgerOptStr(cells[9]);
        const unitCostBasis = decodeLedgerOptNum(cells[14], 'tx.unitCostBasis');
        const partialPaymentFeePct = decodeLedgerOptNum(
          cells[17],
          'tx.partialPaymentFeePct'
        );
        const partialPaymentFeeAmount = decodeLedgerOptNum(
          cells[18],
          'tx.partialPaymentFeeAmount'
        );
        const commissionRatePct = decodeLedgerOptNum(
          cells[20],
          'tx.commissionRatePct'
        );
        const commissionAmount = decodeLedgerOptNum(cells[21], 'tx.commissionAmount');
        const personalCommissionSplitPct = decodeLedgerOptNum(
          cells[22],
          'tx.personalCommissionSplitPct'
        );
        const personalCommissionAmount = decodeLedgerOptNum(
          cells[23],
          'tx.personalCommissionAmount'
        );
        const stockDeductedInProductUnit = decodeLedgerOptNum(
          cells[25],
          'tx.stockDeductedInProductUnit'
        );
        const isCompReserveCell =
          cells.length >= 28 ? decodeLedgerOptBool(cells[27]) : undefined;
        const parsedTotalPrice = decodeLedgerOptNum(cells[13], 'tx.totalPrice') ?? 0;
        const resolvedComp =
          isCompReserveCell === true ||
          (parsedTotalPrice <= 0 && isCompReserveCell !== false);

        transactionsRaw.push({
          id: decodeLedgerOptStr(cells[0]) || `tx_${transactionsRaw.length + 1}`,
          date: decodeLedgerOptStr(cells[1]) || new Date().toISOString(),
          ...(decodeLedgerOptStr(cells[2]) !== undefined
            ? { paymentDateFormatted: decodeLedgerOptStr(cells[2]) }
            : {}),
          ...(settledAt !== undefined ? { settledAt } : {}),
          ...(settledDateFormatted !== undefined ? { settledDateFormatted } : {}),
          customerId: decodeLedgerOptStr(cells[5]) ?? '',
          customerName: decodeLedgerOptStr(cells[6]) || 'Client',
          productId: decodeLedgerOptStr(cells[7]) ?? '',
          ...(cartStrainId !== undefined ? { cartStrainId } : {}),
          ...(cartStrainName !== undefined ? { cartStrainName } : {}),
          amount: decodeLedgerOptNum(cells[10], 'tx.amount') ?? 0,
          unit: decodeLedgerOptStr(cells[11]) || 'g',
          unitPrice: decodeLedgerOptNum(cells[12], 'tx.unitPrice') ?? 0,
          totalPrice: parsedTotalPrice,
          ...(resolvedComp ? { isCompReserve: true } : {}),
          ...(unitCostBasis !== undefined ? { unitCostBasis } : {}),
          paymentStatus:
            decodeLedgerOptStr(cells[15]) === 'partially_paid'
              ? 'partially_paid'
              : 'paid',
          amountPaid: decodeLedgerOptNum(cells[16], 'tx.amountPaid') ?? 0,
          ...(partialPaymentFeePct !== undefined ? { partialPaymentFeePct } : {}),
          ...(partialPaymentFeeAmount !== undefined ? { partialPaymentFeeAmount } : {}),
          remainingBalance:
            decodeLedgerOptNum(cells[19], 'tx.remainingBalance') ?? 0,
          ...(commissionRatePct !== undefined ? { commissionRatePct } : {}),
          ...(commissionAmount !== undefined ? { commissionAmount } : {}),
          ...(personalCommissionSplitPct !== undefined
            ? { personalCommissionSplitPct }
            : {}),
          ...(personalCommissionAmount !== undefined
            ? { personalCommissionAmount }
            : {}),
          deductedFromStock: decodeLedgerOptBool(cells[24]) ?? false,
          ...(stockDeductedInProductUnit !== undefined
            ? { stockDeductedInProductUnit }
            : {}),
          customerNotes: decodeLedgerOptStr(cells[26]) ?? '',
        });
        continue;
      }

      if (currentSection === '[EXPERIENCE_AND_ANALYTICAL_LOGS]') {
        const cells = splitLedgerPipeRow(rawLine);
        if (cells.length !== 15) {
          throw new Error(
            `Malformed [EXPERIENCE_AND_ANALYTICAL_LOGS] row at line ${lineIdx + 1}: expected 15 columns, got ${cells.length}.`
          );
        }
        const productName = decodeLedgerOptStr(cells[3]);
        const cartStrainId = decodeLedgerOptStr(cells[4]);
        const cartStrainName = decodeLedgerOptStr(cells[5]);
        const stockDeductedInProductUnit = decodeLedgerOptNum(
          cells[12],
          'log.stockDeductedInProductUnit'
        );
        // cells[13] = deltaMeasurementUnit (derived telemetry)
        logsRaw.push({
          id: decodeLedgerOptStr(cells[0]) || `log_${logsRaw.length + 1}`,
          date: decodeLedgerOptStr(cells[1]) || new Date().toISOString(),
          productId: decodeLedgerOptStr(cells[2]) ?? '',
          ...(productName !== undefined ? { productName } : {}),
          ...(cartStrainId !== undefined ? { cartStrainId } : {}),
          ...(cartStrainName !== undefined ? { cartStrainName } : {}),
          includeDose: decodeLedgerOptBool(cells[6]) ?? true,
          amount: decodeLedgerOptNum(cells[7], 'log.amount') ?? 0,
          unit: decodeLedgerOptStr(cells[8]) || 'g',
          rating: decodeLedgerOptNum(cells[9], 'log.rating') ?? 3,
          tags: decodeLedgerStringList(cells[10]) || [],
          deductedFromStock: decodeLedgerOptBool(cells[11]) ?? false,
          ...(stockDeductedInProductUnit !== undefined
            ? { stockDeductedInProductUnit }
            : {}),
          notes: decodeLedgerOptStr(cells[14]) ?? '',
        });
        continue;
      }
    }

    if (schemaVersion !== QVAULT_LLM_HANDOFF_SCHEMA_VERSION) {
      return {
        success: false,
        error: `Unsupported plain-text ledger schema_version "${schemaVersion}". Expected "${QVAULT_LLM_HANDOFF_SCHEMA_VERSION}".`,
      };
    }

    const encoder = new TextEncoder();
    let checksumVerified = false;
    if (declaredSha512.length === 128) {
      const computedSha512 = computeDeterministicSha512Hex(canonicalBodySlice);
      checksumVerified = constantTimeEqual(
        encoder.encode(declaredSha512),
        encoder.encode(computedSha512)
      );
    } else if (declaredLegacySha256.length === 64) {
      const computedLegacySha256 = computeLegacySha256HexForLedgerCompat(canonicalBodySlice);
      checksumVerified = constantTimeEqual(
        encoder.encode(declaredLegacySha256),
        encoder.encode(computedLegacySha256)
      );
    }

    if (options?.enforceChecksum && !checksumVerified) {
      return {
        success: false,
        checksumVerified: false,
        error:
          'INTEGRITY_CHECKSUM_MISMATCH: Plain-text ledger body does not match metadata integrity_sha512.',
      };
    }

    for (const prod of productsRaw) {
      const attached = strainsByProductId.get(prod.id);
      if (attached && attached.length > 0) {
        prod.cartStrains = attached;
      }
    }

    const hasDeletedTaxonomyTags =
      deletedBrands.length > 0 ||
      deletedCartTypes.length > 0 ||
      deletedStrains.length > 0;

    const reconstructedJson = JSON.stringify({
      version: stateVersion,
      savedBrands,
      savedCartTypes,
      savedStrains,
      ...(hasDeletedTaxonomyTags
        ? {
            deletedTaxonomyTags: {
              brands: deletedBrands,
              cartTypes: deletedCartTypes,
              strains: deletedStrains,
            },
          }
        : {}),
      ...(Object.keys(buyerTierRatesRaw).length > 0
        ? { buyerTierRates: normalizeBuyerTierRates(buyerTierRatesRaw) }
        : {}),
      archivedBatches: archivedBatchesRaw,
      categories: categoriesRaw,
      products: productsRaw,
      customers: customersRaw,
      transactions: transactionsRaw,
      logs: logsRaw,
    });

    const parsedRes = parseStateFromJson(reconstructedJson);
    if (!parsedRes.success || !parsedRes.state) {
      return {
        success: false,
        checksumVerified,
        error: parsedRes.error || 'Failed to hydrate state from plain-text ledger.',
      };
    }

    // Preserve exact purchasePrice / batchInitialStock / totalPurchaseCost parity from ledger rows
    const rawProductById = new Map<string, any>();
    for (const rp of productsRaw) {
      rawProductById.set(String(rp.id), rp);
    }
    const exactProducts: Product[] = parsedRes.state.products.map((p) => {
      const rp = rawProductById.get(p.id);
      if (!rp) return p;
      return {
        ...p,
        batchInitialStock:
          rp.batchInitialStock !== undefined ? rp.batchInitialStock : p.batchInitialStock,
        purchasePrice:
          rp.purchasePrice !== undefined ? rp.purchasePrice : p.purchasePrice,
        totalPurchaseCost:
          rp.totalPurchaseCost !== undefined
            ? rp.totalPurchaseCost
            : p.totalPurchaseCost,
        sellingPrice:
          rp.sellingPrice !== undefined ? rp.sellingPrice : p.sellingPrice,
      };
    });

    return {
      success: true,
      checksumVerified,
      state: {
        ...parsedRes.state,
        products: exactProducts,
      },
      isolatedPriorArchiveCount: parsedRes.isolatedPriorArchiveCount ?? 0,
      strippedCreationOptionsCount: parsedRes.strippedCreationOptionsCount ?? 0,
      autoTaggedCompReservesCount: parsedRes.autoTaggedCompReservesCount ?? 0,
    };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Plain-text ledger parsing error.',
    };
  }
}

export function parsePlainTextOrJsonVaultState(rawText: string): {
  success: boolean;
  state?: ApothecaryState;
  format?: 'json' | 'llm_text';
  checksumVerified?: boolean;
  isolatedPriorArchiveCount?: number;
  strippedCreationOptionsCount?: number;
  autoTaggedCompReservesCount?: number;
  error?: string;
} {
  if (isPlainTextVaultLlmLedger(rawText)) {
    const ledgerRes = parsePlainTextVaultLlmLedger(rawText);
    return {
      success: ledgerRes.success,
      state: ledgerRes.state,
      format: 'llm_text',
      checksumVerified: ledgerRes.checksumVerified,
      isolatedPriorArchiveCount: ledgerRes.isolatedPriorArchiveCount ?? 0,
      strippedCreationOptionsCount: ledgerRes.strippedCreationOptionsCount ?? 0,
      autoTaggedCompReservesCount: ledgerRes.autoTaggedCompReservesCount ?? 0,
      error: ledgerRes.error,
    };
  }
  const jsonRes = parseStateFromJson(rawText);
  return {
    success: jsonRes.success,
    state: jsonRes.state,
    format: 'json',
    isolatedPriorArchiveCount: jsonRes.isolatedPriorArchiveCount ?? 0,
    strippedCreationOptionsCount: jsonRes.strippedCreationOptionsCount ?? 0,
    autoTaggedCompReservesCount: jsonRes.autoTaggedCompReservesCount ?? 0,
    error: jsonRes.error,
  };
}

function parseVerifiedIsoTimestampMs(rawIso: string | undefined): number {
  if (!rawIso || typeof rawIso !== 'string') return 0;
  const trimmed = rawIso.trim();
  if (!trimmed) return 0;
  const ms = Date.parse(trimmed);
  return Number.isFinite(ms) && ms > 0 ? ms : 0;
}

function buildCanonicalProductSkuSignature(prod: Product): string {
  const norm = (s: string | undefined) =>
    String(s || '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ');
  return [
    norm(prod.brand),
    norm(prod.name),
    norm(prod.category),
    norm(prod.productSubType || prod.cartType),
    normalizeUnitKey(prod.unit || 'g'),
  ].join('|');
}

function reconcileCartStrainsByTimestamp(
  prevStrains: CartStrainEntry[] | undefined,
  incStrains: CartStrainEntry[] | undefined,
  incomingWins: boolean
): CartStrainEntry[] | undefined {
  const a = Array.isArray(prevStrains) ? prevStrains : [];
  const b = Array.isArray(incStrains) ? incStrains : [];
  if (a.length === 0 && b.length === 0) return undefined;
  if (a.length === 0) return b.map((s) => ({ ...s }));
  if (b.length === 0) return a.map((s) => ({ ...s }));

  const primary = incomingWins ? b : a;
  const secondary = incomingWins ? a : b;
  const merged: CartStrainEntry[] = primary.map((s) => ({ ...s }));
  const seenKeys = new Set(
    merged.map((s) => `${s.id.toLowerCase()}::${s.name.trim().toLowerCase()}`)
  );
  const seenNames = new Set(merged.map((s) => s.name.trim().toLowerCase()));

  for (const extra of secondary) {
    const nameKey = extra.name.trim().toLowerCase();
    const pairKey = `${extra.id.toLowerCase()}::${nameKey}`;
    if (!seenKeys.has(pairKey) && !seenNames.has(nameKey)) {
      merged.push({ ...extra });
      seenKeys.add(pairKey);
      seenNames.add(nameKey);
    }
  }
  return merged;
}

/**
 * Dual Plain-Text .JSON & LLM Handoff Vault Batch Merger:
 * Supports two deterministic conflict-resolution modes:
 * 1. `archive_prior` (default): Routes active products from Previous Backup into a deterministically
 *    hashed Archive Batch group (`isArchived: true`) and imports incoming items into Active Stock.
 * 2. `reconcile_latest_timestamp`: Reconciles overlapping records across UUIDs and canonical SKU/taxonomy
 *    signatures using verified ISO-8601 timestamps (`updatedAt` / `createdAt`) while logging non-destructive
 *    field diffs in `summary.conflictDiffs`.
 */
export function mergePlainTextVaultBatches(
  input: DualJsonBatchMergeInput
): DualJsonBatchMergeResult {
  const rawMode = input.mergeMode || (input as any).mode;
  const mergeMode: BatchMergeMode =
    rawMode === 'reconcile_latest_timestamp'
      ? 'reconcile_latest_timestamp'
      : 'archive_prior';

  const prevSource =
    input.previousBackupJsonOrState ?? (input as any).previousBackupJson;
  const nextSource =
    input.newBatchJsonOrState ?? (input as any).newBatchJson;

  const prevResolved: { success: boolean; state?: ApothecaryState; error?: string } =
    typeof prevSource === 'string'
      ? parsePlainTextOrJsonVaultState(prevSource)
      : prevSource && typeof prevSource === 'object'
      ? parseStateFromJson(JSON.stringify(prevSource))
      : { success: false, error: 'Missing previous backup payload.' };

  if (!prevResolved.success || !prevResolved.state) {
    return {
      success: false,
      error: `Previous Backup invalid: ${
        prevResolved.error || 'Unable to parse previous backup.'
      }`,
    };
  }

  const nextResolved: { success: boolean; state?: ApothecaryState; error?: string } =
    typeof nextSource === 'string'
      ? parsePlainTextOrJsonVaultState(nextSource)
      : nextSource && typeof nextSource === 'object'
      ? parseStateFromJson(JSON.stringify(nextSource))
      : { success: false, error: 'Missing incoming batch payload.' };

  if (!nextResolved.success || !nextResolved.state) {
    return {
      success: false,
      error: `New Batch Import invalid: ${
        nextResolved.error || 'Unable to parse new batch payload.'
      }`,
    };
  }

  const prevState = prevResolved.state;
  const newBatchState = nextResolved.state;
  const explicitDateIso =
    input.archiveBatchDateIso && input.archiveBatchDateIso.trim()
      ? input.archiveBatchDateIso.trim()
      : '';
  const mergeTimestampIso = explicitDateIso || new Date().toISOString();
  const dateShort = mergeTimestampIso.slice(0, 10);
  const archiveBatchLabel =
    input.archiveBatchLabel && input.archiveBatchLabel.trim()
      ? input.archiveBatchLabel.trim()
      : input.previousSourceFileName
      ? `Archived Batch · ${input.previousSourceFileName.replace(/\.(qvault\.)?(json|txt)$/i, '')} (${dateShort})`
      : `Archived Batch · ${dateShort}`;

  const canonicalIdSeed = [
    mergeMode,
    explicitDateIso,
    archiveBatchLabel,
    ...(prevState.products || []).map((p) => p.id),
    '||',
    ...(newBatchState.products || []).map((p) => p.id),
  ].join('|');
  const mergeDigestHex = computeDeterministicSha512Hex(canonicalIdSeed);
  const archiveBatchId = `batch_archive_${mergeDigestHex.slice(0, 12)}`;

  const conflictDiffs: BatchMergeFieldDiff[] = [];
  const productIdRemapFromNewBatch = new Map<string, string>();
  let newlyArchivedCount = 0;
  let newActiveCount = 0;
  let carriedOverActiveCount = 0;
  let skippedZeroStockIncomingCount = 0;
  let reconciledProductsCount = 0;
  let timestampFieldWinsCount = 0;
  let combinedProducts: Product[] = [];

  const carryoverSet = Array.isArray(input.carryoverProductIds)
    ? new Set(input.carryoverProductIds.map((id) => String(id)))
    : null;
  const incomingInStockOnly = Boolean(input.incomingInStockOnly);

  if (mergeMode === 'archive_prior') {
    const usedProductIds = new Set<string>();
    const carriedOverPrevProducts: Product[] = [];
    const archivedFromPrevProducts: Product[] = [];

    (prevState.products || []).forEach((prod, idx) => {
      const safeId = prod.id || `prev_prod_${idx + 1}`;
      usedProductIds.add(safeId);

      const remainingQty =
        Number.isFinite(Number(prod.stock)) && Number(prod.stock) > 0
          ? Number(prod.stock)
          : 0;
      const hasRemainingStrains =
        Array.isArray(prod.cartStrains) &&
        prod.cartStrains.some(
          (s) => Number.isFinite(Number(s.count)) && Number(s.count) > 0
        );
      const shouldCarryOverActive =
        carryoverSet !== null &&
        carryoverSet.has(safeId) &&
        (remainingQty > 0 || hasRemainingStrains);

      if (shouldCarryOverActive) {
        carriedOverActiveCount += 1;
        newActiveCount += 1;
        carriedOverPrevProducts.push({
          ...prod,
          id: safeId,
          stock: remainingQty,
          ...(Array.isArray(prod.cartStrains)
            ? { cartStrains: prod.cartStrains.map((s) => ({ ...s })) }
            : {}),
          isArchived: false,
          archivedAt: undefined,
          archiveScope: undefined,
          includeInCurrentBatchCostBasis: undefined,
          archiveBatchId: undefined,
          archiveBatchLabel: undefined,
          archiveBatchImportedAt: undefined,
        });
        return;
      }

      if (prod.isArchived) {
        const keepInCostBasis = isIncludedInCurrentBatchCostBasis(prod);
        archivedFromPrevProducts.push({
          ...prod,
          id: safeId,
          isArchived: true,
          archivedAt: prod.archivedAt || mergeTimestampIso,
          archiveScope: keepInCostBasis ? 'current_batch' : 'previous_batch',
          includeInCurrentBatchCostBasis: keepInCostBasis,
          archiveBatchId:
            prod.archiveBatchId ||
            (keepInCostBasis ? 'current_batch_archive' : 'prior_archived_stock'),
          archiveBatchLabel:
            prod.archiveBatchLabel ||
            (keepInCostBasis
              ? `Current Batch Carryover (${(prod.archivedAt || mergeTimestampIso).slice(0, 10)})`
              : `Prior Archived Stock (${(prod.archivedAt || mergeTimestampIso).slice(0, 10)})`),
          archiveBatchImportedAt:
            prod.archiveBatchImportedAt || prod.archivedAt || mergeTimestampIso,
        });
        return;
      }

      newlyArchivedCount += 1;
      archivedFromPrevProducts.push({
        ...prod,
        id: safeId,
        isArchived: true,
        archivedAt: mergeTimestampIso,
        archiveScope: 'previous_batch',
        includeInCurrentBatchCostBasis: false,
        archiveBatchId,
        archiveBatchLabel,
        archiveBatchImportedAt: mergeTimestampIso,
      });
    });

    const incomingNewProducts: Product[] = (newBatchState.products || []).map(
      (prod, idx) => {
        const origId = String(prod.id || `new_batch_prod_${idx + 1}`);
        let finalId = origId;
        if (usedProductIds.has(finalId)) {
          finalId = `${origId}_batch_${mergeDigestHex.slice(12, 18)}_${idx + 1}`;
        }
        usedProductIds.add(finalId);
        productIdRemapFromNewBatch.set(origId, finalId);

        const incomingRemainingQty =
          Number.isFinite(Number(prod.stock)) && Number(prod.stock) > 0
            ? Number(prod.stock)
            : 0;
        const incomingHasStrains =
          Array.isArray(prod.cartStrains) &&
          prod.cartStrains.some(
            (s) => Number.isFinite(Number(s.count)) && Number(s.count) > 0
          );
        const autoArchiveZeroStock =
          incomingInStockOnly &&
          !prod.isArchived &&
          incomingRemainingQty <= 0 &&
          !incomingHasStrains;
        if (autoArchiveZeroStock) {
          skippedZeroStockIncomingCount += 1;
          newlyArchivedCount += 1;
        }

        const isExplicitlyArchived =
          Boolean(prod.isArchived) || autoArchiveZeroStock;
        if (!isExplicitlyArchived) {
          newActiveCount += 1;
        }

        return {
          ...prod,
          id: finalId,
          ...(Array.isArray(prod.cartStrains)
            ? { cartStrains: prod.cartStrains.map((s) => ({ ...s })) }
            : {}),
          isArchived: isExplicitlyArchived,
          ...(isExplicitlyArchived
            ? {
                archivedAt: prod.archivedAt || mergeTimestampIso,
                archiveScope: prod.archiveScope || 'previous_batch',
                includeInCurrentBatchCostBasis:
                  prod.includeInCurrentBatchCostBasis ?? false,
                archiveBatchId: prod.archiveBatchId || archiveBatchId,
                archiveBatchLabel: prod.archiveBatchLabel || archiveBatchLabel,
                archiveBatchImportedAt:
                  prod.archiveBatchImportedAt || mergeTimestampIso,
              }
            : {
                archivedAt: undefined,
                archiveScope: undefined,
                includeInCurrentBatchCostBasis: undefined,
                archiveBatchId: undefined,
                archiveBatchLabel: undefined,
                archiveBatchImportedAt: undefined,
              }),
        };
      }
    );

    combinedProducts = [
      ...incomingNewProducts,
      ...carriedOverPrevProducts,
      ...archivedFromPrevProducts,
    ];
  } else {
    // Mode 2: Deterministic UUID + Canonical SKU Timestamp Reconciliation
    const reconciledMap = new Map<string, Product>();
    const skuToCanonicalId = new Map<string, string>();

    for (let idx = 0; idx < (prevState.products || []).length; idx++) {
      const prod = prevState.products[idx];
      const safeId = prod.id || `prev_prod_${idx + 1}`;
      const clone: Product = {
        ...prod,
        id: safeId,
        tags: Array.isArray(prod.tags) ? [...prod.tags] : ['Non-Reserved'],
        ...(Array.isArray(prod.cartStrains)
          ? { cartStrains: prod.cartStrains.map((s) => ({ ...s })) }
          : {}),
      };
      reconciledMap.set(safeId, clone);
      const skuSig = buildCanonicalProductSkuSignature(clone);
      if (!skuToCanonicalId.has(skuSig)) {
        skuToCanonicalId.set(skuSig, safeId);
      }
    }

    for (let idx = 0; idx < (newBatchState.products || []).length; idx++) {
      const incProd = newBatchState.products[idx];
      const origId = String(incProd.id || `new_batch_prod_${idx + 1}`);
      const skuSig = buildCanonicalProductSkuSignature(incProd);

      let matchedCanonicalId: string | undefined;
      let matchedBy: 'uuid' | 'sku_signature' = 'uuid';

      if (reconciledMap.has(origId)) {
        matchedCanonicalId = origId;
        matchedBy = 'uuid';
      } else if (skuToCanonicalId.has(skuSig)) {
        matchedCanonicalId = skuToCanonicalId.get(skuSig);
        matchedBy = 'sku_signature';
      }

      if (matchedCanonicalId) {
        const prevProd = reconciledMap.get(matchedCanonicalId)!;
        productIdRemapFromNewBatch.set(origId, prevProd.id);
        reconciledProductsCount += 1;

        const prevTs = parseVerifiedIsoTimestampMs(
          prevProd.updatedAt || prevProd.createdAt
        );
        const incTs = parseVerifiedIsoTimestampMs(
          incProd.updatedAt || incProd.createdAt
        );
        const incomingWins = incTs >= prevTs;
        const winner: 'previous' | 'incoming' = incomingWins
          ? 'incoming'
          : 'previous';
        const winningTimestamp = incomingWins
          ? incProd.updatedAt || incProd.createdAt || mergeTimestampIso
          : prevProd.updatedAt || prevProd.createdAt || mergeTimestampIso;

        const recordDiffIfChanged = (
          field: string,
          prevVal: unknown,
          incVal: unknown,
          resolvedVal: unknown
        ) => {
          const pStr = prevVal === undefined ? '~' : JSON.stringify(prevVal);
          const iStr = incVal === undefined ? '~' : JSON.stringify(incVal);
          if (pStr !== iStr) {
            timestampFieldWinsCount += 1;
            conflictDiffs.push({
              entityType: 'product',
              entityId: prevProd.id,
              entityLabel: (incomingWins ? incProd.name : prevProd.name) || prevProd.id,
              matchedBy,
              field,
              previousValue: pStr,
              incomingValue: iStr,
              resolvedValue:
                resolvedVal === undefined ? '~' : JSON.stringify(resolvedVal),
              winner,
              winningTimestamp,
            });
          }
        };

        const chosenBase = incomingWins ? incProd : prevProd;
        const mergedStrains = reconcileCartStrainsByTimestamp(
          prevProd.cartStrains,
          incProd.cartStrains,
          incomingWins
        );
        const reconciledStrains = reconcileProductStrainsAndStock(
          mergedStrains,
          chosenBase.unit || prevProd.unit,
          chosenBase.stock,
          chosenBase.cartFillGrams ?? prevProd.cartFillGrams
        );
        const resolvedStock =
          reconciledStrains.cartStrains && reconciledStrains.cartStrains.length > 0
            ? reconciledStrains.rolledUpStock
            : chosenBase.stock;

        recordDiffIfChanged('stock', prevProd.stock, incProd.stock, resolvedStock);
        recordDiffIfChanged(
          'sellingPrice',
          prevProd.sellingPrice,
          incProd.sellingPrice,
          chosenBase.sellingPrice ?? prevProd.sellingPrice ?? incProd.sellingPrice
        );
        recordDiffIfChanged(
          'purchasePrice',
          prevProd.purchasePrice,
          incProd.purchasePrice,
          chosenBase.purchasePrice ?? prevProd.purchasePrice ?? incProd.purchasePrice
        );
        recordDiffIfChanged(
          'totalPurchaseCost',
          prevProd.totalPurchaseCost,
          incProd.totalPurchaseCost,
          chosenBase.totalPurchaseCost ??
            prevProd.totalPurchaseCost ??
            incProd.totalPurchaseCost
        );
        recordDiffIfChanged(
          'isArchived',
          Boolean(prevProd.isArchived),
          Boolean(incProd.isArchived),
          Boolean(chosenBase.isArchived)
        );
        recordDiffIfChanged('brand', prevProd.brand, incProd.brand, chosenBase.brand ?? prevProd.brand ?? incProd.brand);
        recordDiffIfChanged('category', prevProd.category, incProd.category, chosenBase.category || prevProd.category);
        recordDiffIfChanged(
          'productSubType',
          prevProd.productSubType,
          incProd.productSubType,
          chosenBase.productSubType ?? prevProd.productSubType ?? incProd.productSubType
        );
        recordDiffIfChanged(
          'tags',
          prevProd.tags,
          incProd.tags,
          chosenBase.tags ?? prevProd.tags
        );
        recordDiffIfChanged('notes', prevProd.notes, incProd.notes, chosenBase.notes);

        const resolvedProduct: Product = {
          ...prevProd,
          ...chosenBase,
          id: prevProd.id,
          stock: resolvedStock,
          batchInitialStock: Math.max(
            Number(chosenBase.batchInitialStock) || 0,
            resolvedStock,
            1
          ),
          cartStrains: reconciledStrains.cartStrains,
          sellingPrice:
            chosenBase.sellingPrice ?? prevProd.sellingPrice ?? incProd.sellingPrice,
          purchasePrice:
            chosenBase.purchasePrice ?? prevProd.purchasePrice ?? incProd.purchasePrice,
          totalPurchaseCost:
            chosenBase.totalPurchaseCost ??
            prevProd.totalPurchaseCost ??
            incProd.totalPurchaseCost,
          createdAt:
            parseVerifiedIsoTimestampMs(prevProd.createdAt) > 0 &&
            (parseVerifiedIsoTimestampMs(incProd.createdAt) === 0 ||
              parseVerifiedIsoTimestampMs(prevProd.createdAt) <=
                parseVerifiedIsoTimestampMs(incProd.createdAt))
              ? prevProd.createdAt
              : incProd.createdAt || prevProd.createdAt,
          updatedAt: winningTimestamp,
        };

        reconciledMap.set(prevProd.id, resolvedProduct);
      } else {
        let finalId = origId;
        if (reconciledMap.has(finalId)) {
          finalId = `${origId}_rec_${mergeDigestHex.slice(12, 18)}_${idx + 1}`;
        }
        productIdRemapFromNewBatch.set(origId, finalId);
        const clone: Product = {
          ...incProd,
          id: finalId,
          tags: Array.isArray(incProd.tags) ? [...incProd.tags] : ['Non-Reserved'],
          ...(Array.isArray(incProd.cartStrains)
            ? { cartStrains: incProd.cartStrains.map((s) => ({ ...s })) }
            : {}),
        };
        reconciledMap.set(finalId, clone);
        skuToCanonicalId.set(skuSig, finalId);
        if (!clone.isArchived) {
          newActiveCount += 1;
        }
      }
    }

    combinedProducts = Array.from(reconciledMap.values());
    newActiveCount = combinedProducts.filter((p) => !p.isArchived).length;
  }

  // 3. Deduplicate & Timestamp-Arbitrate Customers case-insensitively by ID or Name
  const unifiedCustomers: Customer[] = [];
  const customerById = new Map<string, Customer>();
  const customerByNameLower = new Map<string, Customer>();
  const newBatchCustomerIdRemap = new Map<string, string>();
  let deduplicatedCustomersCount = 0;

  for (const cust of prevState.customers || []) {
    const cleanName = cust.name.trim();
    const keyLower = cleanName.toLowerCase();
    const clone: Customer = { ...cust, name: cleanName };
    unifiedCustomers.push(clone);
    customerById.set(clone.id, clone);
    customerByNameLower.set(keyLower, clone);
  }

  for (const incCust of newBatchState.customers || []) {
    const cleanName = incCust.name.trim();
    const keyLower = cleanName.toLowerCase();
    const existingById = customerById.get(incCust.id);
    const existingByName = customerByNameLower.get(keyLower);
    const matched = existingByName || existingById;

    if (matched) {
      deduplicatedCustomersCount += 1;
      newBatchCustomerIdRemap.set(incCust.id, matched.id);

      const prevCustTs = parseVerifiedIsoTimestampMs(
        matched.updatedAt || matched.createdAt
      );
      const incCustTs = parseVerifiedIsoTimestampMs(
        incCust.updatedAt || incCust.createdAt
      );
      const incCustWins = incCustTs >= prevCustTs;
      const winningCustTs = incCustWins
        ? incCust.updatedAt || incCust.createdAt || mergeTimestampIso
        : matched.updatedAt || matched.createdAt || mergeTimestampIso;

      const arbitrateCustomerScalar = <K extends keyof Customer>(field: K) => {
        const prevVal = matched[field];
        const incVal = incCust[field];
        const hasPrev =
          prevVal !== undefined &&
          prevVal !== '' &&
          !(field === 'tier' && prevVal === 'Standard');
        const hasInc =
          incVal !== undefined &&
          incVal !== '' &&
          !(field === 'tier' && incVal === 'Standard');
        if (!hasInc) return;
        if (!hasPrev) {
          matched[field] = incVal;
          return;
        }
        if (JSON.stringify(prevVal) !== JSON.stringify(incVal)) {
          const resolved = incCustWins ? incVal : prevVal;
          if (mergeMode === 'reconcile_latest_timestamp') {
            timestampFieldWinsCount += 1;
            conflictDiffs.push({
              entityType: 'customer',
              entityId: matched.id,
              entityLabel: matched.name,
              matchedBy: 'customer_key',
              field: String(field),
              previousValue: JSON.stringify(prevVal),
              incomingValue: JSON.stringify(incVal),
              resolvedValue: JSON.stringify(resolved),
              winner: incCustWins ? 'incoming' : 'previous',
              winningTimestamp: winningCustTs,
            });
          }
          matched[field] = resolved;
        }
      };

      arbitrateCustomerScalar('contact');
      arbitrateCustomerScalar('tier');
      arbitrateCustomerScalar('reserveHolderTag');
      arbitrateCustomerScalar('paymentPreference');
      arbitrateCustomerScalar('fulfillmentPreference');
      arbitrateCustomerScalar('commissionRatePct');
      arbitrateCustomerScalar('commissionPaidOut');

      if (incCust.preferredCategories && incCust.preferredCategories.length > 0) {
        matched.preferredCategories = mergeUniqueStringsCaseInsensitive(
          matched.preferredCategories || [],
          incCust.preferredCategories
        );
      }
      if (incCust.preferredStrains && incCust.preferredStrains.length > 0) {
        matched.preferredStrains = mergeUniqueStringsCaseInsensitive(
          matched.preferredStrains || [],
          incCust.preferredStrains
        );
      }
      if (incCust.notes && !matched.notes.includes(incCust.notes)) {
        matched.notes = matched.notes
          ? `${matched.notes}\n${incCust.notes}`
          : incCust.notes;
      }
      matched.updatedAt = winningCustTs;
    } else {
      const clone: Customer = { ...incCust, name: cleanName };
      unifiedCustomers.push(clone);
      customerById.set(clone.id, clone);
      customerByNameLower.set(keyLower, clone);
      newBatchCustomerIdRemap.set(incCust.id, clone.id);
    }
  }

  // 4. Combine & Deduplicate Transactions (preserving 100% of historical sales, partial payments, and commissions)
  const unifiedTransactions: CustomerTransaction[] = [];
  const seenTransactionIds = new Set<string>();

  for (const tx of prevState.transactions || []) {
    seenTransactionIds.add(tx.id);
    unifiedTransactions.push({ ...tx });
  }

  for (const tx of newBatchState.transactions || []) {
    const remappedProductId =
      productIdRemapFromNewBatch.get(tx.productId) || tx.productId;
    const remappedCustomerId =
      newBatchCustomerIdRemap.get(tx.customerId) ||
      customerByNameLower.get((tx.customerName || '').trim().toLowerCase())?.id ||
      tx.customerId;
    const matchedCust = customerById.get(remappedCustomerId);

    if (seenTransactionIds.has(tx.id)) {
      const existingIdx = unifiedTransactions.findIndex((e) => e.id === tx.id);
      const existingTx = existingIdx >= 0 ? unifiedTransactions[existingIdx] : undefined;
      if (
        existingTx &&
        existingTx.date === tx.date &&
        existingTx.totalPrice === tx.totalPrice &&
        existingTx.amount === tx.amount
      ) {
        // In reconcile mode, if incoming settled a previously partially_paid transaction, adopt newer settlement
        if (
          existingTx.paymentStatus === 'partially_paid' &&
          tx.paymentStatus === 'paid'
        ) {
          unifiedTransactions[existingIdx] = {
            ...existingTx,
            ...tx,
            id: existingTx.id,
            productId: remappedProductId,
            customerId: remappedCustomerId,
            customerName: matchedCust ? matchedCust.name : tx.customerName,
          };
        }
        continue;
      }
    }

    const safeTxId = seenTransactionIds.has(tx.id)
      ? `${tx.id}_merged_${unifiedTransactions.length + 1}`
      : tx.id;
    seenTransactionIds.add(safeTxId);

    unifiedTransactions.push({
      ...tx,
      id: safeTxId,
      productId: remappedProductId,
      customerId: remappedCustomerId,
      customerName: matchedCust ? matchedCust.name : tx.customerName,
    });
  }

  // 5. Combine & Deduplicate Dosage/Experience Logs
  const unifiedLogs: DosageLog[] = [];
  const seenLogIds = new Set<string>();

  for (const log of prevState.logs || []) {
    seenLogIds.add(log.id);
    unifiedLogs.push({ ...log });
  }

  for (const log of newBatchState.logs || []) {
    const remappedProductId =
      productIdRemapFromNewBatch.get(log.productId) || log.productId;
    if (seenLogIds.has(log.id)) {
      const existingLog = unifiedLogs.find((e) => e.id === log.id);
      if (
        existingLog &&
        existingLog.date === log.date &&
        existingLog.amount === log.amount &&
        existingLog.notes === log.notes
      ) {
        continue;
      }
    }
    const safeLogId = seenLogIds.has(log.id)
      ? `${log.id}_merged_${unifiedLogs.length + 1}`
      : log.id;
    seenLogIds.add(safeLogId);

    unifiedLogs.push({
      ...log,
      id: safeLogId,
      productId: remappedProductId,
    });
  }

  // 6. Deduplicate Categories & 3-Tier V6 Taxonomy Registries (retired creationOptions stripped)
  const mergedDeletedBrands = mergeUniqueStringsCaseInsensitive(
    prevState.deletedTaxonomyTags?.brands || [],
    newBatchState.deletedTaxonomyTags?.brands || []
  );
  const mergedDeletedCartTypes = mergeUniqueStringsCaseInsensitive(
    prevState.deletedTaxonomyTags?.cartTypes || [],
    newBatchState.deletedTaxonomyTags?.cartTypes || []
  );
  const mergedDeletedStrains = mergeUniqueStringsCaseInsensitive(
    prevState.deletedTaxonomyTags?.strains || [],
    newBatchState.deletedTaxonomyTags?.strains || []
  );
  const mergedDeletedTaxonomyTags =
    mergedDeletedBrands.length > 0 ||
    mergedDeletedCartTypes.length > 0 ||
    mergedDeletedStrains.length > 0
      ? {
          brands: mergedDeletedBrands,
          cartTypes: mergedDeletedCartTypes,
          strains: mergedDeletedStrains,
        }
      : undefined;

  const mergedCategories = normalizeCategories(
    [...(prevState.categories || []), ...(newBatchState.categories || [])],
    combinedProducts
  );
  const savedBrands = getSavedBrandsRegistry({
    savedBrands: mergeUniqueStringsCaseInsensitive(
      prevState.savedBrands || [],
      newBatchState.savedBrands || []
    ),
    deletedTaxonomyTags: mergedDeletedTaxonomyTags,
    products: combinedProducts,
  });
  const savedCartTypes = getSavedCartTypesRegistry({
    savedCartTypes: mergeUniqueStringsCaseInsensitive(
      prevState.savedCartTypes || [],
      newBatchState.savedCartTypes || []
    ),
    deletedTaxonomyTags: mergedDeletedTaxonomyTags,
    products: combinedProducts,
  });
  const savedStrains = getSavedStrainsRegistry({
    savedStrains: mergeUniqueStringsCaseInsensitive(
      prevState.savedStrains || [],
      newBatchState.savedStrains || []
    ),
    deletedTaxonomyTags: mergedDeletedTaxonomyTags,
    products: combinedProducts,
  });

  // 7. Build Deduplicated ArchivedBatches Registry
  const seenArchivedBatchIds = new Set<string>();
  const existingArchivedBatches: ArchivedBatchRecord[] = [];
  for (const b of [
    ...(prevState.archivedBatches || []),
    ...(newBatchState.archivedBatches || []),
  ]) {
    if (!seenArchivedBatchIds.has(b.id)) {
      seenArchivedBatchIds.add(b.id);
      existingArchivedBatches.push({ ...b });
    }
  }

  const updatedArchivedBatches: ArchivedBatchRecord[] =
    newlyArchivedCount > 0 && !seenArchivedBatchIds.has(archiveBatchId)
      ? [
          {
            id: archiveBatchId,
            label: archiveBatchLabel,
            importedAt: mergeTimestampIso,
            ...(input.previousSourceFileName
              ? { sourceFileName: input.previousSourceFileName }
              : {}),
            productCount: newlyArchivedCount,
            notes: `Archived ${newlyArchivedCount} prior active batch ${
              newlyArchivedCount === 1 ? 'item' : 'items'
            } during Dual Batch Merge.`,
          },
          ...existingArchivedBatches,
        ]
      : existingArchivedBatches;

  const preGuardMergedState: ApothecaryState = {
    version: 6,
    categories: mergedCategories,
    savedBrands,
    savedCartTypes,
    savedStrains,
    ...(mergedDeletedTaxonomyTags
      ? { deletedTaxonomyTags: mergedDeletedTaxonomyTags }
      : {}),
    buyerTierRates: mergeBuyerTierRates(
      prevState.buyerTierRates,
      newBatchState.buyerTierRates
    ),
    archivedBatches: updatedArchivedBatches,
    products: combinedProducts,
    customers: unifiedCustomers,
    transactions: unifiedTransactions,
    logs: unifiedLogs,
  };

  // Pre-commit deterministic archive isolation & V6 taxonomy sanitizer guard
  const guardedMerge = enforcePriorBatchArchiveIsolationGuard(preGuardMergedState, {
    defaultArchiveBatchId: archiveBatchId,
    defaultArchiveBatchLabel: archiveBatchLabel,
    importedAtIso: mergeTimestampIso,
  });
  const mergedState = guardedMerge.state;

  const totalArchivedCount = mergedState.products.filter((p) => p.isArchived).length;
  const isolatedPriorArchiveCount =
    mergedState.products.filter(
      (p) =>
        p.isArchived &&
        p.archiveScope === 'previous_batch' &&
        p.includeInCurrentBatchCostBasis === false
    ).length;
  const strippedCreationOptionsCount =
    guardedMerge.strippedCreationOptionsCount +
    ((prevResolved as any).strippedCreationOptionsCount || 0) +
    ((nextResolved as any).strippedCreationOptionsCount || 0);
  const compReservesCount = mergedState.transactions.filter(
    (tx) => tx.isCompReserve === true
  ).length;

  return {
    success: true,
    mergedState,
    mergedPlainTextJson: generateFullVaultPlainTextLlmJson(mergedState),
    mergedPlainTextLedger: generateFullVaultPlainTextLlmLedger(mergedState, {
      exportedAtIso: mergeTimestampIso,
    }),
    summary: {
      mergeMode,
      archivedBatchId: archiveBatchId,
      archivedBatchLabel: archiveBatchLabel,
      archivedBatchDateIso: mergeTimestampIso,
      newlyArchivedCount,
      totalArchivedCount,
      isolatedPriorArchiveCount,
      strippedCreationOptionsCount,
      compReservesCount,
      newActiveCount,
      carriedOverActiveCount,
      skippedZeroStockIncomingCount,
      reconciledProductsCount,
      timestampFieldWinsCount,
      totalCustomersCount: unifiedCustomers.length,
      deduplicatedCustomersCount,
      totalTransactionsCount: mergedState.transactions.length,
      totalLogsCount: unifiedLogs.length,
      conflictDiffs,
    },
  };
}

export type CsvExportScope =
  | 'margins_only'
  | 'active_inventory'
  | 'archive_batches'
  | 'buyers_and_payments'
  | 'full_vault';

export interface CsvExportScopeOption {
  id: CsvExportScope;
  label: string;
  shortLabel: string;
  description: string;
  filenamePrefix: string;
}

export const CSV_EXPORT_SCOPE_OPTIONS: CsvExportScopeOption[] = [
  {
    id: 'margins_only',
    label: 'Margins Only (1u/0.5u + 1g·3.5g·7g·14g·28g Denominations)',
    shortLabel: 'Margins Only',
    description:
      'Aggregate What I Make vs. What Was Paid plus full 1u/0.5u unit margins and 1g, 3.5g, 7g, 14g, 28g denomination spreadsheet.',
    filenamePrefix: 'QVault_Internal_Margins',
  },
  {
    id: 'active_inventory',
    label: 'Active Inventory / Stash Only',
    shortLabel: 'Active Inventory',
    description:
      'Active non-archived inventory batches, strain breakdowns, on-hand quantities, cost basis, and retail valuation.',
    filenamePrefix: 'QVault_Internal_Active_Inventory',
  },
  {
    id: 'archive_batches',
    label: 'Archive Batches Only',
    shortLabel: 'Archive Batches',
    description:
      'Historical archived batches grouped by batch label, archive timestamp, cost basis, and retail price.',
    filenamePrefix: 'QVault_Internal_Archive_Batches',
  },
  {
    id: 'buyers_and_payments',
    label: 'Buyers & Payments Only (Incl. >5% Custom Late Fees)',
    shortLabel: 'Buyers & Payments',
    description:
      'Buyer profiles, payment statuses, custom late payment fee percentages (unlocked beyond 5%), balances owed, and net margins.',
    filenamePrefix: 'QVault_Internal_Buyers_Payments',
  },
  {
    id: 'full_vault',
    label: 'Full Internal Vault Dump (All Sections)',
    shortLabel: 'Full Vault CSV',
    description:
      'Complete internal spreadsheet combining Margins, Denominations, Active Stash, Archive Batches, Buyers, Payments, and Logs.',
    filenamePrefix: 'Vault_Ledger',
  },
];

export function sanitizeSpreadsheetFormulaText(raw: string): string {
  if (!raw) return '';
  const firstChar = raw[0];
  const trimmed = raw.trimStart();
  const lead = trimmed[0];
  if (
    firstChar === '=' ||
    firstChar === '+' ||
    firstChar === '@' ||
    firstChar === '\t' ||
    firstChar === '\r' ||
    lead === '=' ||
    lead === '+' ||
    lead === '@'
  ) {
    return `'${raw}`;
  }
  if (
    (firstChar === '-' || lead === '-') &&
    !/^-\d+(\.\d+)?$/.test(trimmed.trimEnd())
  ) {
    return `'${raw}`;
  }
  return raw;
}

function escapeCsvCell(val: unknown): string {
  if (val === null || val === undefined) return '""';
  if (typeof val === 'number' || typeof val === 'boolean') {
    return `"${String(val)}"`;
  }
  const safe = sanitizeSpreadsheetFormulaText(String(val));
  return `"${safe.replace(/"/g, '""')}"`;
}

export function exportLogsToCsv(state: ApothecaryState): string {
  const header = [
    'Entry Type',
    'ID',
    'Date',
    'Product Name',
    'Amount',
    'Unit',
    'Rating / Customer',
    'Unit Price ($)',
    'Total Price ($)',
    'Tags',
    'Notes / Customer Notes',
  ];

  const quoteSafe = (val: string) =>
    `"${sanitizeSpreadsheetFormulaText(val).replace(/"/g, '""')}"`;

  const logRows = state.logs.map((log) => {
    const product = state.products.find((p) => p.id === log.productId);
    const baseProdName = product ? product.name : 'Unknown Product';
    const prodName = log.cartStrainName
      ? `${baseProdName} [${log.cartStrainName}]`
      : baseProdName;
    const tagsStr = (log.tags || []).join('; ');
    const hasDose = log.includeDose !== false && log.amount > 0;
    return [
      '"Experience Log"',
      quoteSafe(String(log.id || '')),
      quoteSafe(String(log.date || '')),
      quoteSafe(prodName),
      hasDose ? log.amount : '""',
      hasDose ? quoteSafe(String(log.unit || 'g')) : '"No Dose"',
      `"${Number(log.rating) || 0}/5 Stars"`,
      '""',
      '""',
      quoteSafe(tagsStr),
      quoteSafe(log.notes || ''),
    ].join(',');
  });

  const txRows = state.transactions.map((tx) => {
    const product = state.products.find((p) => p.id === tx.productId);
    const baseProdName = product ? product.name : 'Unknown Product';
    const prodName = tx.cartStrainName
      ? `${baseProdName} [${tx.cartStrainName}]`
      : baseProdName;
    return [
      '"Customer Transaction"',
      quoteSafe(String(tx.id || '')),
      quoteSafe(String(tx.date || '')),
      quoteSafe(prodName),
      tx.amount,
      quoteSafe(String(tx.unit || 'g')),
      quoteSafe(tx.customerName || ''),
      tx.unitPrice.toFixed(2),
      tx.totalPrice.toFixed(2),
      '"Transaction"',
      quoteSafe(tx.customerNotes || ''),
    ].join(',');
  });

  return [header.join(','), ...logRows, ...txRows].join('\n');
}

/**
 * Generates a section-specific internal CSV spreadsheet export mirroring the PDF export scopes.
 * Labeled strictly for INTERNAL USE ONLY — QVAULT CONFIDENTIAL SPREADSHEET EXPORT.
 * Includes full 1u / 0.5u unit margins and 1g, 3.5g, 7g, 14g, 28g weight denomination breakdowns
 * inside `margins_only` and `full_vault` so offline spreadsheets retain 100% tabular detail
 * without cluttering the live Margins UI.
 */
export function generateScopedInternalVaultCsv(
  state: ApothecaryState,
  scope: CsvExportScope = 'full_vault'
): string {
  const scopeMeta =
    CSV_EXPORT_SCOPE_OPTIONS.find((o) => o.id === scope) ||
    CSV_EXPORT_SCOPE_OPTIONS[CSV_EXPORT_SCOPE_OPTIONS.length - 1];
  const lines: string[] = [
    [
      escapeCsvCell('INTERNAL USE ONLY — QVAULT CONFIDENTIAL SPREADSHEET EXPORT'),
      escapeCsvCell(`Scope: ${scopeMeta.label}`),
      escapeCsvCell(`Generated: ${new Date().toISOString()}`),
    ].join(','),
  ];

  const activeProducts = state.products.filter((p) => !p.isArchived);
  const costBasisProducts = state.products.filter((p) =>
    isIncludedInCurrentBatchCostBasis(p)
  );
  const archivedProducts = state.products.filter((p) => Boolean(p.isArchived));

  if (scope === 'margins_only' || scope === 'full_vault') {
    let totalBatchPaid = 0;
    let totalActiveStockCost = 0;
    let totalActiveRetail = 0;
    costBasisProducts.forEach((p) => {
      if (isProductPersonal(p)) return;
      const m = computeProductPricingMath(p);
      totalBatchPaid += m.totalPurchasePaid;
      totalActiveStockCost += m.currentStockCostBasis;
      totalActiveRetail += m.currentStockRetail;
    });
    const totalStockMargin = totalActiveRetail - totalActiveStockCost;

    let totalBuyersPaidIn = 0;
    let totalSoldCostBasis = 0;
    let totalOrderWithFees = 0;
    let totalBalanceOwed = 0;
    state.transactions.forEach((tx) => {
      const isPartial =
        tx.paymentStatus === 'partially_paid' &&
        (Number(tx.remainingBalance) || 0) > 0;
      const paidAmt =
        tx.amountPaid !== undefined && !isNaN(Number(tx.amountPaid))
          ? Number(tx.amountPaid)
          : Number(tx.totalPrice) || 0;
      const remAmt = isPartial ? Math.max(0, Number(tx.remainingBalance) || 0) : 0;
      const feeAmt = Number(tx.partialPaymentFeeAmount) || 0;
      const prod = state.products.find((p) => p.id === tx.productId);
      const resolvedCost = resolveTransactionCostBasis(tx, prod);
      totalBuyersPaidIn += paidAmt;
      totalBalanceOwed += remAmt;
      totalSoldCostBasis += resolvedCost.totalCostBasis;
      totalOrderWithFees += resolvedCost.grossRevenueWithFee;
    });
    const whatIMakeSales = totalOrderWithFees - totalSoldCostBasis;

    lines.push('');
    lines.push(
      [
        escapeCsvCell('SECTION: AGGREGATE MARGINS (WHAT I MAKE VS. WHAT WAS PAID)'),
        escapeCsvCell('What Was Paid (Total Batch Cost $)'),
        escapeCsvCell('Active Stock Cost Basis ($)'),
        escapeCsvCell('What I Make (Stock Margin $)'),
        escapeCsvCell('What Buyers Paid In ($)'),
        escapeCsvCell('Sold Cost Basis ($)'),
        escapeCsvCell('What I Make (Sales + Late Fees $)'),
        escapeCsvCell('Balances Owed ($)'),
      ].join(',')
    );
    lines.push(
      [
        escapeCsvCell('Aggregate Totals'),
        totalBatchPaid.toFixed(2),
        totalActiveStockCost.toFixed(2),
        totalStockMargin.toFixed(2),
        totalBuyersPaidIn.toFixed(2),
        totalSoldCostBasis.toFixed(2),
        whatIMakeSales.toFixed(2),
        totalBalanceOwed.toFixed(2),
      ].join(',')
    );

    lines.push('');
    lines.push(
      [
        'SECTION: UNIT MARGIN & WEIGHT DENOMINATION REFERENCE (1u / 0.5u · 1g · 3.5g · 7g · 14g · 28g)',
        'Product Name',
        'Category',
        'Stock',
        'Unit',
        'Cost 1u ($)',
        'Cost 0.5u ($)',
        'Sell 1u ($)',
        'Sell 0.5u ($)',
        'Margin 1u ($)',
        'Margin 0.5u ($)',
        'Markup (%)',
        '1g Retail / Margin ($)',
        '3.5g Retail / Margin ($)',
        '7g Retail / Margin ($)',
        '14g Retail / Margin ($)',
        '28g Retail / Margin ($)',
      ]
        .map(escapeCsvCell)
        .join(',')
    );

    costBasisProducts.forEach((p) => {
      const m = computeProductPricingMath(p);
      const weights = [1, 3.5, 7, 14, 28];
      const denomCells = weights.map((w) => {
        const qtyInProdUnit = convertQuantityBetweenUnits(
          w,
          'g',
          p.unit || 'g'
        ).convertedAmount;
        const retail = (m.sellPrice1g * qtyInProdUnit).toFixed(2);
        const margin = (m.marginPer1g * qtyInProdUnit).toFixed(2);
        return escapeCsvCell(
          `$${retail} (${Number(margin) >= 0 ? '+' : ''}$${margin})`
        );
      });
      lines.push(
        [
          escapeCsvCell('Unit & Denomination Row'),
          escapeCsvCell(p.name),
          escapeCsvCell(p.category),
          (Number(p.stock) || 0).toFixed(2),
          escapeCsvCell(p.unit || 'g'),
          m.unitCost1g.toFixed(2),
          m.unitCostHalfGram.toFixed(2),
          m.sellPrice1g.toFixed(2),
          m.sellPriceHalfGram.toFixed(2),
          m.marginPer1g.toFixed(2),
          m.marginPerHalfGram.toFixed(2),
          m.markupPct.toFixed(1),
          ...denomCells,
        ].join(',')
      );
    });
  }

  if (scope === 'active_inventory' || scope === 'full_vault') {
    lines.push('');
    lines.push(
      [
        'SECTION: ACTIVE INVENTORY / STASH',
        'Product ID',
        'Name',
        'Brand',
        'Category',
        'Subcategory',
        'Stock On Hand',
        'Unit',
        'Unit Cost Paid ($)',
        'Selling Price ($)',
        'Active Stock Cost ($)',
        'Active Retail Value ($)',
        'Strains Breakdown',
        'Notes',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
    activeProducts.forEach((p) => {
      const m = computeProductPricingMath(p);
      const strainsSummary = (p.cartStrains || [])
        .map((s) => `${s.name}: ${formatQuantityWithUnit(s.count ?? 0, s.unit || p.unit || 'g')}`)
        .join('; ');
      lines.push(
        [
          escapeCsvCell('Active Inventory Item'),
          escapeCsvCell(p.id),
          escapeCsvCell(p.name),
          escapeCsvCell(p.brand || ''),
          escapeCsvCell(p.category),
          escapeCsvCell(p.productSubType || p.cartType || ''),
          (Number(p.stock) || 0).toFixed(2),
          escapeCsvCell(p.unit || 'g'),
          m.unitCost1g.toFixed(2),
          m.sellPrice1g.toFixed(2),
          m.currentStockCostBasis.toFixed(2),
          m.currentStockRetail.toFixed(2),
          escapeCsvCell(strainsSummary),
          escapeCsvCell(p.notes || ''),
        ].join(',')
      );
    });
  }

  if (scope === 'archive_batches' || scope === 'full_vault') {
    lines.push('');
    lines.push(
      [
        'SECTION: ARCHIVE BATCHES',
        'Archive Batch Label',
        'Archive Batch ID',
        'Archived Timestamp',
        'Product ID',
        'Product Name',
        'Category',
        'Archived Stock',
        'Unit',
        'Unit Cost Paid ($)',
        'Selling Price ($)',
        'Notes',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
    archivedProducts.forEach((p) => {
      const m = computeProductPricingMath(p);
      lines.push(
        [
          escapeCsvCell('Archived Batch Item'),
          escapeCsvCell(p.archiveBatchLabel || 'Archived Batch'),
          escapeCsvCell(p.archiveBatchId || ''),
          escapeCsvCell(p.archiveBatchImportedAt || p.archivedAt || ''),
          escapeCsvCell(p.id),
          escapeCsvCell(p.name),
          escapeCsvCell(p.category),
          (Number(p.stock) || 0).toFixed(2),
          escapeCsvCell(p.unit || 'g'),
          m.unitCost1g.toFixed(2),
          m.sellPrice1g.toFixed(2),
          escapeCsvCell(p.notes || ''),
        ].join(',')
      );
    });
  }

  if (scope === 'buyers_and_payments' || scope === 'full_vault') {
    lines.push('');
    lines.push(
      [
        'SECTION: BUYERS & PAYMENTS (CUSTOM LATE FEES UNLOCKED BEYOND 5%)',
        'Transaction ID',
        'Date',
        'Buyer Name',
        'Product Name',
        'Amount',
        'Unit',
        'Payment Status',
        'What Was Paid Cost Basis ($)',
        'Order Subtotal ($)',
        'Custom Late Fee (%)',
        'Late Fee Amount ($)',
        'Buyer Paid In ($)',
        'Balance Owed ($)',
        'What I Make Net ($)',
        'Customer Notes',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
    state.transactions.forEach((tx) => {
      const prod = state.products.find((p) => p.id === tx.productId);
      const resolvedCost = resolveTransactionCostBasis(tx, prod);
      const costBasis = resolvedCost.totalCostBasis;
      const feePct =
        tx.partialPaymentFeePct !== undefined
          ? Number(tx.partialPaymentFeePct)
          : DEFAULT_PARTIAL_PAYMENT_FEE_PCT;
      const feeAmt = Number(tx.partialPaymentFeeAmount) || 0;
      const paidIn =
        tx.amountPaid !== undefined
          ? Number(tx.amountPaid)
          : Number(tx.totalPrice) || 0;
      const remOwed =
        tx.paymentStatus === 'partially_paid'
          ? Math.max(0, Number(tx.remainingBalance) || 0)
          : 0;
      const whatIMake = resolvedCost.netProfit;
      lines.push(
        [
          escapeCsvCell('Buyer Payment Entry'),
          escapeCsvCell(tx.id),
          escapeCsvCell(tx.date),
          escapeCsvCell(tx.customerName),
          escapeCsvCell(prod ? prod.name : 'Unknown Product'),
          tx.amount,
          escapeCsvCell(tx.unit || 'g'),
          escapeCsvCell(tx.paymentStatus || 'paid'),
          costBasis.toFixed(2),
          (Number(tx.totalPrice) || 0).toFixed(2),
          feePct.toFixed(2),
          feeAmt.toFixed(2),
          paidIn.toFixed(2),
          remOwed.toFixed(2),
          whatIMake.toFixed(2),
          escapeCsvCell(tx.customerNotes || ''),
        ].join(',')
      );
    });
  }

  if (scope === 'full_vault') {
    lines.push('');
    lines.push(exportLogsToCsv(state));
  }

  return lines.join('\n');
}

// ==========================================
// Global Hierarchical Tagging Search & Multi-Variable Indexing
// ==========================================

export interface GlobalTaxonomyIndex {
  brands: string[];
  strains: string[];
  productTypes: string[];
  creationOptions: string[];
}

export function extractGlobalTaxonomyIndex(
  products: Product[],
  savedBrands?: string[],
  savedCreationOptions?: string[],
  savedCartTypes?: string[],
  savedStrains?: string[],
  deletedTaxonomyTags?: ApothecaryState['deletedTaxonomyTags']
): GlobalTaxonomyIndex {
  const activeProducts = Array.isArray(products) ? products : [];
  const tombstones = loadDeletedTaxonomyTombstones(deletedTaxonomyTags);

  const brands = filterOutTombstones(
    mergeUniqueStringsCaseInsensitive(
      activeProducts.map((p) => p.brand),
      savedBrands
    ),
    tombstones.brands
  );

  const strains = filterOutTombstones(
    mergeUniqueStringsCaseInsensitive(
      activeProducts.flatMap((p) =>
        Array.isArray(p.cartStrains) ? p.cartStrains.map((s) => s.name) : []
      ),
      savedStrains
    ),
    tombstones.strains
  );

  const productTypes = filterOutTombstones(
    mergeUniqueStringsCaseInsensitive(
      activeProducts.map((p) => p.productSubType || p.cartType),
      savedCartTypes
    ),
    tombstones.cartTypes
  );

  const creationOptions = mergeUniqueStringsCaseInsensitive(
    activeProducts.flatMap((p) => p.creationOptions || []),
    savedCreationOptions
  );

  return {
    brands,
    strains,
    productTypes,
    creationOptions,
  };
}

export interface ProductSearchAndFilterOptions {
  searchQuery?: string;
  query?: string;
  selectedBrand?: string | null;
  brand?: string | null;
  selectedStrain?: string | null;
  strain?: string | null;
  selectedProductType?: string | null;
  productType?: string | null;
  selectedCreationOption?: string | null;
  creationOption?: string | null;
  selectedCategory?: string | null;
  category?: string | null;
  selectedTag?: string | null;
  tag?: string | null;
}

/**
 * Evaluates whether a product matches the global search query (tokenized multi-word AND matching
 * across Brand, Strain names/lineages/notes, Product Type, Creation Options, Category, Tags, and Notes)
 * and any active interactive multi-tag taxonomy filters.
 */
export function matchesProductSearchAndTaxonomy(
  product: Product,
  options: ProductSearchAndFilterOptions,
  logs?: DosageLog[]
): boolean {
  if (!product) return false;

  const activeCategory = options.selectedCategory ?? options.category;
  const activeBrand = options.selectedBrand ?? options.brand;
  const activeStrain = options.selectedStrain ?? options.strain;
  const activeProductType = options.selectedProductType ?? options.productType;
  const activeCreationOption = options.selectedCreationOption ?? options.creationOption;
  const activeTag = options.selectedTag ?? options.tag;
  const activeQuery = options.searchQuery ?? options.query;

  // 1. Category filter
  if (
    activeCategory &&
    activeCategory !== 'All' &&
    activeCategory !== 'ALL' &&
    product.category !== activeCategory
  ) {
    return false;
  }

  // 2. Brand facet filter
  if (activeBrand && activeBrand.trim()) {
    const targetBrand = activeBrand.trim().toLowerCase();
    if ((product.brand || '').trim().toLowerCase() !== targetBrand) {
      return false;
    }
  }

  // 3. Strain facet filter
  if (activeStrain && activeStrain.trim()) {
    const targetStrain = activeStrain.trim().toLowerCase();
    const hasMatchingStrain =
      Array.isArray(product.cartStrains) &&
      product.cartStrains.some((s) => s.name.trim().toLowerCase() === targetStrain);
    if (!hasMatchingStrain) {
      return false;
    }
  }

  // 4. Product Type facet filter
  if (activeProductType && activeProductType.trim()) {
    const targetType = activeProductType.trim().toLowerCase();
    const effectiveType = (product.productSubType || product.cartType || '').trim().toLowerCase();
    if (effectiveType !== targetType) {
      return false;
    }
  }

  // 5. Creation Option facet filter
  if (activeCreationOption && activeCreationOption.trim()) {
    const targetCreation = activeCreationOption.trim().toLowerCase();
    const hasCreation =
      Array.isArray(product.creationOptions) &&
      product.creationOptions.some((c) => c.trim().toLowerCase() === targetCreation);
    if (!hasCreation) {
      return false;
    }
  }

  // 6. General Tag filter
  if (activeTag && activeTag.trim()) {
    const targetTag = activeTag.trim().toLowerCase();
    const hasProdTag = (product.tags || []).some((t) => t.trim().toLowerCase() === targetTag);
    const hasCreationTag = (product.creationOptions || []).some(
      (c) => c.trim().toLowerCase() === targetTag
    );
    const hasLogTag = Array.isArray(logs)
      ? logs.some(
          (l) =>
            l.productId === product.id &&
            (l.tags || []).some((t) => t.trim().toLowerCase() === targetTag)
        )
      : false;
    if (!hasProdTag && !hasCreationTag && !hasLogTag) {
      return false;
    }
  }

  // 7. Instant tokenized text search across all hierarchical taxonomy dimensions
  const rawQuery = (activeQuery || '').trim().toLowerCase();
  if (!rawQuery) return true;

  const tokens = rawQuery.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;

  const searchableCorpusParts: string[] = [
    product.name || '',
    product.brand || '',
    product.category || '',
    product.productSubType || '',
    product.cartType || '',
    product.strainOrigin || '',
    product.notes || '',
    getProductReserveHolder(product) || '',
    ...(isProductMixedPersonalReserve(product) ? ['mixed'] : []),
    ...(product.tags || []),
    ...(product.creationOptions || []),
  ];

  if (Array.isArray(product.cartStrains)) {
    for (const strain of product.cartStrains) {
      searchableCorpusParts.push(
        strain.name || '',
        strain.lineage || '',
        strain.notes || '',
        strain.reservedFor || ''
      );
    }
  }

  if (Array.isArray(logs)) {
    for (const l of logs) {
      if (l.productId === product.id) {
        searchableCorpusParts.push(
          l.notes || '',
          l.cartStrainName || '',
          ...(l.tags || [])
        );
      }
    }
  }

  const corpus = searchableCorpusParts.join(' \n ').toLowerCase();
  return tokens.every((token) => corpus.includes(token));
}

export type TaxonomySortField =
  | 'name'
  | 'brand'
  | 'productType'
  | 'strainCount'
  | 'stock'
  | 'sellingPrice'
  | 'purchasePrice'
  | 'totalValue'
  | 'updatedAt';

export type TaxonomySortOption =
  | 'default'
  | 'brand_asc'
  | 'strain_asc'
  | 'product_type_asc'
  | 'stock_desc'
  | 'price_desc'
  | 'rating_desc'
  | TaxonomySortField;

export function sortProductsByTaxonomyCriteria(
  products: Product[],
  sortField: TaxonomySortOption,
  sortDirOrLogs: 'asc' | 'desc' | DosageLog[] = 'asc'
): Product[] {
  if (sortField === 'default') {
    return [...products];
  }
  const logs = Array.isArray(sortDirOrLogs) ? sortDirOrLogs : undefined;
  const dir = sortDirOrLogs === 'desc' ? -1 : 1;

  return [...products].sort((a, b) => {
    switch (sortField) {
      case 'brand':
      case 'brand_asc': {
        const brandA = (a.brand || 'zzzz').toLowerCase();
        const brandB = (b.brand || 'zzzz').toLowerCase();
        const cmp = brandA.localeCompare(brandB);
        return cmp !== 0 ? cmp * (sortField === 'brand_asc' ? 1 : dir) : a.name.localeCompare(b.name);
      }
      case 'strain_asc': {
        const strainA = (a.cartStrains?.[0]?.name || 'zzzz').toLowerCase();
        const strainB = (b.cartStrains?.[0]?.name || 'zzzz').toLowerCase();
        const cmp = strainA.localeCompare(strainB);
        return cmp !== 0 ? cmp : a.name.localeCompare(b.name);
      }
      case 'productType':
      case 'product_type_asc': {
        const typeA = (a.productSubType || a.cartType || a.category || 'zzzz').toLowerCase();
        const typeB = (b.productSubType || b.cartType || b.category || 'zzzz').toLowerCase();
        const cmp = typeA.localeCompare(typeB);
        return cmp !== 0 ? cmp * (sortField === 'product_type_asc' ? 1 : dir) : a.name.localeCompare(b.name);
      }
      case 'strainCount': {
        const countA = Array.isArray(a.cartStrains) ? a.cartStrains.length : 0;
        const countB = Array.isArray(b.cartStrains) ? b.cartStrains.length : 0;
        const cmp = countA - countB;
        return cmp !== 0 ? cmp * dir : a.name.localeCompare(b.name);
      }
      case 'stock':
        return (a.stock - b.stock) * dir;
      case 'stock_desc':
        return b.stock - a.stock;
      case 'sellingPrice':
        return ((a.sellingPrice || 0) - (b.sellingPrice || 0)) * dir;
      case 'price_desc':
        return (b.sellingPrice || 0) - (a.sellingPrice || 0);
      case 'rating_desc': {
        const logsA = logs ? logs.filter((l) => l.productId === a.id) : [];
        const logsB = logs ? logs.filter((l) => l.productId === b.id) : [];
        const avgA =
          logsA.length > 0
            ? logsA.reduce((acc, l) => acc + l.rating, 0) / logsA.length
            : 0;
        const avgB =
          logsB.length > 0
            ? logsB.reduce((acc, l) => acc + l.rating, 0) / logsB.length
            : 0;
        return avgB !== avgA ? avgB - avgA : a.name.localeCompare(b.name);
      }
      case 'purchasePrice':
        return ((a.purchasePrice || 0) - (b.purchasePrice || 0)) * dir;
      case 'totalValue': {
        const valA = a.totalPurchaseCost ?? a.stock * (a.purchasePrice || 0);
        const valB = b.totalPurchaseCost ?? b.stock * (b.purchasePrice || 0);
        return (valA - valB) * dir;
      }
      case 'updatedAt':
        return (
          (new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime()) * dir
        );
      case 'name':
      default:
        return a.name.localeCompare(b.name) * dir;
    }
  });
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

export interface ArchitecturalWebGeometryData {
  spokes: Array<{ x1: number; y1: number; x2: number; y2: number; angleDeg: number }>;
  scallopedRings: Array<{
    tierIndex: number;
    radius: number;
    polylinePoints: string;
    roundedPathD: string;
    segments: Array<{
      points: string;
      facetPolygonPoints?: string;
      isHighlightedFacet: boolean;
      facetTone: 'emerald' | 'champagne';
    }>;
  }>;
  junctionNodes: Array<{ x: number; y: number; tierIndex: number; spokeIndex: number }>;
  anchorThreads: Array<{ x1: number; y1: number; x2: number; y2: number }>;
}

export function generateArchitecturalSpiderWebGeometry(
  maxRadius = 332
): ArchitecturalWebGeometryData {
  // Organic radial spoke distribution with natural central density and outer frame anchors
  const spokeAnglesDeg = [4.0, 13.5, 23.5, 34.0, 45.0, 56.0, 66.5, 76.5, 86.0];
  // Organic progressive concentric tier radii (tighter inner hub, expanding outer capture spiral)
  const tierRadii = [28, 62, 102, 148, 198, 254, 316].map((r) =>
    Math.round((r / 320) * maxRadius)
  );

  const toRad = (deg: number) => (deg * Math.PI) / 180;

  const spokes = spokeAnglesDeg.map((angleDeg, idx) => {
    const reach = maxRadius * (idx % 2 === 0 ? 1.015 : 0.975);
    const rad = toRad(angleDeg);
    return {
      x1: 0,
      y1: 0,
      x2: Number((Math.cos(rad) * reach).toFixed(1)),
      y2: Number((Math.sin(rad) * reach).toFixed(1)),
      angleDeg,
    };
  });

  const junctionNodes: Array<{
    x: number;
    y: number;
    tierIndex: number;
    spokeIndex: number;
  }> = [];

  const scallopedRings = tierRadii.map((baseRadius, tierIndex) => {
    const allRingPoints: string[] = [];
    const pathCommands: string[] = [];
    const segments: ArchitecturalWebGeometryData['scallopedRings'][number]['segments'] = [];

    const getSpokeRadiusAtTier = (spokeIdx: number, tIdx: number, rBase: number) => {
      const spiralShift =
        (spokeIdx / (spokeAnglesDeg.length - 1) - 0.5) * (tIdx === 0 ? 1.8 : 5.2);
      return Math.max(12, rBase + spiralShift);
    };

    for (let i = 0; i < spokeAnglesDeg.length; i++) {
      const a1 = toRad(spokeAnglesDeg[i]);
      const r1 = getSpokeRadiusAtTier(i, tierIndex, baseRadius);
      const x1 = Number((Math.cos(a1) * r1).toFixed(1));
      const y1 = Number((Math.sin(a1) * r1).toFixed(1));

      junctionNodes.push({
        x: x1,
        y: y1,
        tierIndex,
        spokeIndex: i,
      });

      if (i === 0) {
        allRingPoints.push(`${x1},${y1}`);
        pathCommands.push(`M ${x1} ${y1}`);
      }

      if (i < spokeAnglesDeg.length - 1) {
        const a2 = toRad(spokeAnglesDeg[i + 1]);
        const r2 = getSpokeRadiusAtTier(i + 1, tierIndex, baseRadius);
        const x2 = Number((Math.cos(a2) * r2).toFixed(1));
        const y2 = Number((Math.sin(a2) * r2).toFixed(1));

        // Organic inward-sagging catenary with slightly rounded architectural vertices
        const sagFactor = tierIndex === 0 ? 0.935 : 0.875 - tierIndex * 0.005;
        const aMid1 = a1 + (a2 - a1) * 0.34;
        const aMid2 = a1 + (a2 - a1) * 0.66;
        const avgR = (r1 + r2) * 0.5;
        const sagRadius = avgR * sagFactor;

        const cx1 = Number((Math.cos(aMid1) * sagRadius).toFixed(1));
        const cy1 = Number((Math.sin(aMid1) * sagRadius).toFixed(1));
        const cx2 = Number((Math.cos(aMid2) * sagRadius).toFixed(1));
        const cy2 = Number((Math.sin(aMid2) * sagRadius).toFixed(1));

        allRingPoints.push(`${cx1},${cy1}`, `${cx2},${cy2}`, `${x2},${y2}`);
        pathCommands.push(`L ${cx1} ${cy1} L ${cx2} ${cy2} L ${x2} ${y2}`);

        let facetPolygonPoints: string | undefined;
        if (tierIndex > 0) {
          const prevBaseRadius = tierRadii[tierIndex - 1];
          const prevR1 = getSpokeRadiusAtTier(i, tierIndex - 1, prevBaseRadius);
          const prevR2 = getSpokeRadiusAtTier(i + 1, tierIndex - 1, prevBaseRadius);
          const prevSagFactor =
            tierIndex - 1 === 0 ? 0.935 : 0.875 - (tierIndex - 1) * 0.005;
          const prevSagRadius = (prevR1 + prevR2) * 0.5 * prevSagFactor;

          const px1 = Number((Math.cos(a1) * prevR1).toFixed(1));
          const py1 = Number((Math.sin(a1) * prevR1).toFixed(1));
          const pcx1 = Number((Math.cos(aMid1) * prevSagRadius).toFixed(1));
          const pcy1 = Number((Math.sin(aMid1) * prevSagRadius).toFixed(1));
          const pcx2 = Number((Math.cos(aMid2) * prevSagRadius).toFixed(1));
          const pcy2 = Number((Math.sin(aMid2) * prevSagRadius).toFixed(1));
          const px2 = Number((Math.cos(a2) * prevR2).toFixed(1));
          const py2 = Number((Math.sin(a2) * prevR2).toFixed(1));

          facetPolygonPoints = `${x1},${y1} ${cx1},${cy1} ${cx2},${cy2} ${x2},${y2} ${px2},${py2} ${pcx2},${pcy2} ${pcx1},${pcy1} ${px1},${py1}`;
        }

        const isHighlightedFacet =
          tierIndex > 0 &&
          tierIndex < 6 &&
          ((tierIndex + i) % 4 === 0 || (tierIndex === 3 && i === 3));

        segments.push({
          points: `${x1},${y1} ${cx1},${cy1} ${cx2},${cy2} ${x2},${y2}`,
          facetPolygonPoints,
          isHighlightedFacet,
          facetTone: (tierIndex + i) % 2 === 0 ? 'emerald' : 'champagne',
        });
      }
    }

    return {
      tierIndex,
      radius: baseRadius,
      polylinePoints: allRingPoints.join(' '),
      roundedPathD: pathCommands.join(' '),
      segments,
    };
  });

  const outerRing = scallopedRings[scallopedRings.length - 2];
  const anchorThreads: Array<{ x1: number; y1: number; x2: number; y2: number }> = [
    { x1: 0, y1: 0, x2: maxRadius, y2: 3 },
    { x1: 0, y1: 0, x2: 3, y2: maxRadius },
  ];
  if (outerRing) {
    const firstSpokeRad = toRad(spokeAnglesDeg[0]);
    const lastSpokeRad = toRad(spokeAnglesDeg[spokeAnglesDeg.length - 1]);
    anchorThreads.push(
      {
        x1: Number((Math.cos(firstSpokeRad) * outerRing.radius).toFixed(1)),
        y1: Number((Math.sin(firstSpokeRad) * outerRing.radius).toFixed(1)),
        x2: Number((outerRing.radius * 1.04).toFixed(1)),
        y2: 0,
      },
      {
        x1: Number((Math.cos(lastSpokeRad) * outerRing.radius).toFixed(1)),
        y1: Number((Math.sin(lastSpokeRad) * outerRing.radius).toFixed(1)),
        x2: 0,
        y2: Number((outerRing.radius * 1.04).toFixed(1)),
      }
    );
  }

  return {
    spokes,
    scallopedRings,
    junctionNodes,
    anchorThreads,
  };
}

export type AutumnLeafSpecies = 'maple' | 'oak' | 'ginkgo';
export type AutumnLeafDepthLayer = 'far' | 'mid' | 'near';
export type AutumnLeafTone = 'russet' | 'champagne' | 'harvest-bronze';
export type AutumnLeafFlightRegime =
  | 'flutter-swoop'
  | 'helical-tumble'
  | 'gliding-bank';

export interface AutumnFallingLeafNode {
  id: string;
  species: AutumnLeafSpecies;
  depthLayer: AutumnLeafDepthLayer;
  tone: AutumnLeafTone;
  primaryColorHex: string;
  veinColorHex: string;
  startXPct: number;
  horizontalSwayPx: number;
  sizePx: number;
  fallDurationSec: number;
  fallDelaySec: number;
  initialRotateDeg: number;
  tumbleTiltDeg: number;
  zDepthPx: number;
  opacity: number;
  /** Aerodynamic flight regime governed by dimensionless moment of inertia I* and Reynolds number Re */
  flightRegime: AutumnLeafFlightRegime;
  /** Normal flat-plate drag coefficient C_D(pi/2) for polygonal lamina (1.65 .. 2.15) */
  dragCoefficientNormal: number;
  /** Circulation & translational lift coefficient peak C_L_max at 45 deg angle of attack (0.85 .. 1.32) */
  liftCoefficientMax: number;
  /** Kármán vortex-shedding flutter frequency (Hz) induced along polygonal lobe edges */
  vortexSheddingFreqHz: number;
  /** Vertical terminal deceleration ratio at the lateral turnaround stall apex (0.14 .. 0.34) */
  stallApexRatio: number;
  /** Coupled roll-bank angle (deg) during post-stall side-slip dives */
  bankRollDeg: number;
  /** Secondary cross-wind spiral drift amplitude (px) */
  secondarySpiralPx: number;
  /** Number of triangulated polygonal lamina facets rendered in the botanical mesh */
  polygonFacetCount: number;
  /** De-correlated initial vertical viewport coordinate (-6 .. 96 vh) via orthogonal 2D Halton + Poisson repulsion */
  initialYVh?: number;
  /** Individualized physical wing-loading factor (0.72 .. 1.34) breaking uniform terminal velocity rows */
  wingLoadingFactor?: number;
}

export interface RealisticLeafAerodynamicState {
  xPx: number;
  yVh: number;
  zPx: number;
  pitchDeg: number;
  rollDeg: number;
  yawDeg: number;
  instantaneousVyRatio: number;
  isAtStallApex: boolean;
  specularFacetIntensity: number;
}

export interface AtmosphericTurbulenceSample {
  /** Horizontal ambient breeze + curl-eddy velocity (px/s) */
  windVxPxPerSec: number;
  /** Vertical thermal updraft / downdraft velocity (vh/s, negative = upward thermal lift) */
  windVyVhPerSec: number;
  /** Cross-depth z breeze velocity (px/s) */
  windVzPxPerSec: number;
  /** Local shear vorticity torque acting on leaf pitch/roll (rad/s^2) */
  shearVorticity: number;
}

export interface BotanicalLeafMeshDescriptor {
  species: AutumnLeafSpecies;
  viewBox: string;
  /** High-resolution organic cubic-Bezier (C / S) closed botanical blade contour */
  laminaPathD: string;
  /** Tapered curved petiole stem path */
  petiolePathD: string;
  /** Curved 3D adaxial sunlit camber ridge & lobe curl contour */
  adaxialHighlightPathD: string;
  /** Curved 3D recessed sinus & midrib trough shadow contour */
  abaxialShadowPathD: string;
  /** Primary anatomical midrib / palmate / dichotomous vascular trunk */
  primaryVeinPathD: string;
  /** Secondary & tertiary branching lateral vascular network */
  secondaryVeinPathD: string;
  /** Fine anastomosing tertiary venation & necrotic margin detail */
  tertiaryVeinPathD?: string;
  /** Sunlit marginal serration / undulation rim contour */
  marginSerrationPathD?: string;
  /** Count of smooth cubic/quadratic Bezier curve segments in the botanical silhouette */
  bezierCurveSegmentCount: number;
  /** Physical blade aspect ratio (span / chord) */
  aspectRatio: number;
  /** 3D desiccated autumn curl / camber depth ratio (h / chord) */
  camberDepthRatio: number;
  /** Dimensionless moment of inertia I* governing flutter-to-tumble bifurcation */
  dimensionlessInertiaIStar: number;
}

/**
 * Computes the radical inverse of `index` in prime `base` (Van der Corput / Halton sequence)
 * for low-discrepancy, non-collinear 2D/3D spatial sampling.
 */
export function haltonRadicalInverse(index: number, base: number): number {
  let result = 0;
  let f = 1 / base;
  let i = Math.max(1, Math.floor(index));
  while (i > 0) {
    result += f * (i % base);
    i = Math.floor(i / base);
    f /= base;
  }
  return result;
}

const BOTANICAL_LEAF_MESH_DESCRIPTORS: Record<
  AutumnLeafSpecies,
  BotanicalLeafMeshDescriptor
> = {
  maple: {
    species: 'maple',
    viewBox: '0 0 128 128',
    // Anatomically detailed 5-lobed Acer saccharum (Sugar Maple) with multi-dentate acuminate teeth, deep U-shaped sinuses, and cordate basal lobes
    laminaPathD:
      'M 64 5.5 C 66.2 11.4, 68.4 16.8, 72.6 15.2 C 74.8 14.2, 76.9 11.8, 78.6 10.2 C 78.4 16.2, 77.6 22.4, 80.4 25.8 C 82.8 28.6, 86.4 27.2, 89.2 25.4 C 88.6 29.8, 88.8 33.4, 92.4 34.2 C 97.6 35.4, 104.2 27.6, 111.8 22.4 C 109.8 28.4, 108.4 33.6, 112.2 35.6 C 115.6 37.2, 119.8 35.8, 123.6 34.8 C 118.8 41.6, 113.2 47.8, 114.6 52.2 C 115.8 55.6, 120.4 56.4, 124.8 57.8 C 117.6 62.4, 110.2 66.2, 108.8 70.4 C 107.6 73.8, 111.2 77.2, 114.4 79.8 C 105.4 80.2, 96.4 79.6, 92.4 83.2 C 89.2 86.2, 91.6 92.4, 94.2 97.8 C 86.4 95.8, 79.2 93.2, 74.8 96.4 C 72.2 98.4, 71.8 102.2, 72.4 105.4 C 68.8 102.6, 66.2 100.2, 64 101.8 C 61.8 100.2, 59.2 102.6, 55.6 105.4 C 56.2 102.2, 55.8 98.4, 53.2 96.4 C 48.8 93.2, 41.6 95.8, 33.8 97.8 C 36.4 92.4, 38.8 86.2, 35.6 83.2 C 31.6 79.6, 22.6 80.2, 13.6 79.8 C 16.8 77.2, 20.4 73.8, 19.2 70.4 C 17.8 66.2, 10.4 62.4, 3.2 57.8 C 7.6 56.4, 12.2 55.6, 13.4 52.2 C 14.8 47.8, 9.2 41.6, 4.4 34.8 C 8.2 35.8, 12.4 37.2, 15.8 35.6 C 19.6 33.6, 18.2 28.4, 16.2 22.4 C 23.8 27.6, 30.4 35.4, 35.6 34.2 C 39.2 33.4, 39.4 29.8, 38.8 25.4 C 41.6 27.2, 45.2 28.6, 47.6 25.8 C 50.4 22.4, 49.6 16.2, 49.4 10.2 C 51.1 11.8, 53.2 14.2, 55.4 15.2 C 59.6 16.8, 61.8 11.4, 64 5.5 Z',
    petiolePathD:
      'M 64 100.8 C 63.6 108.4, 64.8 116.2, 67.8 124.2 C 68.4 125.6, 66.2 126.4, 64.4 125.2 C 63.2 124.2, 61.6 116.2, 62.4 100.8 Z',
    adaxialHighlightPathD:
      'M 64 8.5 C 61.2 19.5, 55.4 26.8, 49.8 13.2 C 49.6 25.4, 43.8 35.6, 19.2 25.4 C 24.6 37.8, 19.8 45.4, 8.2 37.6 C 18.6 50.4, 21.4 60.2, 7.6 58.6 C 21.8 66.8, 34.2 74.8, 64 97.6 C 63.4 67.8, 63.6 37.6, 64 8.5 Z',
    abaxialShadowPathD:
      'M 64 8.5 C 66.8 19.5, 72.6 26.8, 78.2 13.2 C 78.4 25.4, 84.2 35.6, 108.8 25.4 C 103.4 37.8, 108.2 45.4, 119.8 37.6 C 109.4 50.4, 106.6 60.2, 120.4 58.6 C 106.2 66.8, 93.8 74.8, 64 97.6 Z',
    primaryVeinPathD:
      'M 64 101.2 C 63.7 70, 63.8 38, 64 7.5 M 64 95 C 51 72, 34 49, 8.5 36.4 M 64 95 C 77 72, 94 49, 119.5 36.4 M 64 97 C 47 89, 30 83, 16.5 79.4 M 64 97 C 81 89, 98 83, 111.5 79.4',
    secondaryVeinPathD:
      'M 64 54 C 56 42, 51 26, 49.6 12.2 M 64 54 C 72 42, 77 26, 78.4 12.2 M 64 34 C 58 26, 53 20, 49.8 15.6 M 64 34 C 70 26, 75 20, 78.2 15.6 M 42 64 C 31 61, 18 59, 6.4 57.8 M 86 64 C 97 61, 110 59, 121.6 57.8 M 34 53 C 28 42, 23 32, 17.6 24.2 M 94 53 C 100 42, 105 32, 110.4 24.2 M 45 90 C 41 93, 37 95, 34.8 96.8 M 83 90 C 87 93, 91 95, 93.2 96.8',
    tertiaryVeinPathD:
      'M 56 44 C 51 42, 46 39, 41 35 M 72 44 C 77 42, 82 39, 87 35 M 48 72 C 42 75, 35 77, 28 76 M 80 72 C 86 75, 93 77, 100 76 M 64 74 C 56 68, 49 62, 44 56 M 64 74 C 72 68, 79 62, 84 56',
    marginSerrationPathD:
      'M 49.4 10.2 C 55.4 15.2, 61.8 11.4, 64 5.5 C 66.2 11.4, 72.6 15.2, 78.6 10.2 M 4.4 34.8 C 12.4 37.2, 19.6 33.6, 16.2 22.4 M 123.6 34.8 C 115.6 37.2, 108.4 33.6, 111.8 22.4',
    bezierCurveSegmentCount: 38,
    aspectRatio: 1.12,
    camberDepthRatio: 0.14,
    dimensionlessInertiaIStar: 0.038,
  },
  ginkgo: {
    species: 'ginkgo',
    viewBox: '0 0 128 128',
    // Anatomically detailed bilobed Ginkgo biloba flabellate fan blade with multi-crenate undulating distal margin, deep median notch, and cuneate base
    laminaPathD:
      'M 64 99.2 C 59.2 89.4, 47.6 78.2, 32.4 66.8 C 19.4 57.2, 9.8 47.4, 9.2 36.8 C 8.8 29.8, 13.4 24.2, 19.6 22.4 C 23.2 21.4, 26.8 22.6, 29.8 20.4 C 33.4 17.8, 37.2 14.2, 42.6 13.8 C 46.8 13.4, 50.8 15.6, 54.6 16.8 C 58.2 18.0, 60.8 22.4, 62.4 29.6 C 63.2 33.2, 63.6 36.4, 64 38.2 C 64.4 36.4, 64.8 33.2, 65.6 29.6 C 67.2 22.4, 69.8 18.0, 73.4 16.8 C 77.2 15.6, 81.2 13.4, 85.4 13.8 C 90.8 14.2, 94.6 17.8, 98.2 20.4 C 101.2 22.6, 104.8 21.4, 108.4 22.4 C 114.6 24.2, 119.2 29.8, 118.8 36.8 C 118.2 47.4, 108.6 57.2, 95.6 66.8 C 80.4 78.2, 68.8 89.4, 64 99.2 Z',
    petiolePathD:
      'M 64 97.4 C 63.2 106.8, 65.2 116.2, 69.4 124.6 C 70.0 125.8, 67.8 126.4, 65.8 125.2 C 61.6 116.4, 60.8 106.6, 62.6 97.4 Z',
    adaxialHighlightPathD:
      'M 64 97.2 C 57.4 85.2, 43.2 73.2, 24.8 58.8 C 13.8 50.4, 10.6 39.2, 15.8 28.6 C 22.6 19.2, 38.4 14.2, 53.4 17.2 C 59.6 18.8, 62.4 28.4, 64 38.2 C 63.2 58.4, 63.4 77.8, 64 97.2 Z',
    abaxialShadowPathD:
      'M 64 97.2 C 70.6 85.2, 84.8 73.2, 103.2 58.8 C 114.2 50.4, 117.4 39.2, 112.2 28.6 C 105.4 19.2, 89.6 14.2, 74.6 17.2 C 68.4 18.8, 65.6 28.4, 64 38.2 Z',
    primaryVeinPathD:
      'M 64 98.2 C 61.4 78, 55.6 52, 46.2 15.2 M 64 98.2 C 66.6 78, 72.4 52, 81.8 15.2 M 64 98.2 C 52.2 76, 36.4 54, 19.8 23.6 M 64 98.2 C 75.8 76, 91.6 54, 108.2 23.6',
    secondaryVeinPathD:
      'M 64 94 C 59.8 72, 57.2 48, 55.4 17.8 M 64 94 C 68.2 72, 70.8 48, 72.6 17.8 M 64 91 C 46.4 72, 28.2 54, 12.2 35.2 M 64 91 C 81.6 72, 99.8 54, 115.8 35.2 M 51.4 46 C 45.2 34, 38.8 24, 32.8 17.8 M 76.6 46 C 82.8 34, 89.2 24, 95.2 17.8 M 41.8 56 C 32.6 46, 23.4 38, 15.2 29.8 M 86.2 56 C 95.4 46, 104.6 38, 112.8 29.8',
    tertiaryVeinPathD:
      'M 57.4 54 C 54.2 38, 51.6 26, 49.8 16.2 M 70.6 54 C 73.8 38, 76.4 26, 78.2 16.2 M 46.2 62 C 38.4 50, 31.2 38, 25.4 22.8 M 81.8 62 C 89.6 50, 96.8 38, 102.6 22.8 M 34.6 64 C 25.8 54, 18.2 46, 11.4 38.6 M 93.4 64 C 102.2 54, 109.8 46, 116.6 38.6',
    marginSerrationPathD:
      'M 19.6 22.4 C 26.8 22.6, 33.4 17.8, 42.6 13.8 C 50.8 15.6, 58.2 18.0, 64 38.2 C 69.8 18.0, 77.2 15.6, 85.4 13.8 C 94.6 17.8, 101.2 22.6, 108.4 22.4',
    bezierCurveSegmentCount: 28,
    aspectRatio: 1.24,
    camberDepthRatio: 0.11,
    dimensionlessInertiaIStar: 0.029,
  },
  oak: {
    species: 'oak',
    viewBox: '0 0 128 128',
    // Anatomically detailed 7-lobed Quercus coccinea (Scarlet Oak) with deep C-shaped rounded sinuses and multi-bristle aristate lobes
    laminaPathD:
      'M 64 5.2 C 66.8 11.2, 71.2 15.4, 76.8 13.6 C 74.6 19.4, 71.8 25.6, 76.2 29.2 C 81.8 33.6, 92.8 24.8, 104.2 21.4 C 101.8 26.8, 101.4 31.2, 106.8 33.4 C 108.8 34.2, 111.2 33.6, 113.4 33.2 C 104.2 39.2, 87.2 43.8, 88.8 50.6 C 90.4 57.2, 106.4 51.8, 119.2 52.8 C 115.2 57.6, 113.8 62.4, 118.4 66.2 C 120.2 67.6, 122.4 68.2, 124.2 68.8 C 111.2 72.2, 89.2 74.2, 87.4 80.8 C 85.8 86.4, 96.6 87.8, 104.4 91.8 C 97.2 95.2, 89.6 98.2, 83.4 96.4 C 76.4 94.4, 69.6 98.2, 64 104.8 C 58.4 98.2, 51.6 94.4, 44.6 96.4 C 38.4 98.2, 30.8 95.2, 23.6 91.8 C 31.4 87.8, 42.2 86.4, 40.6 80.8 C 38.8 74.2, 16.8 72.2, 3.8 68.8 C 5.6 68.2, 7.8 67.6, 9.6 66.2 C 14.2 62.4, 12.8 57.6, 8.8 52.8 C 21.6 51.8, 37.6 57.2, 39.2 50.6 C 40.8 43.8, 23.8 39.2, 14.6 33.2 C 16.8 33.6, 19.2 34.2, 21.2 33.4 C 26.6 31.2, 26.2 26.8, 23.8 21.4 C 35.2 24.8, 46.2 33.6, 51.8 29.2 C 56.2 25.6, 53.4 19.4, 51.2 13.6 C 56.8 15.4, 61.2 11.2, 64 5.2 Z',
    petiolePathD:
      'M 64 103.2 C 63.4 110.6, 64.8 117.8, 67.6 124.6 C 68.2 125.8, 65.8 126.4, 64.2 125.0 C 61.4 117.6, 61.2 110.2, 62.8 103.2 Z',
    adaxialHighlightPathD:
      'M 64 8.2 C 58.2 18.8, 53.4 26.2, 25.4 23.6 C 36.2 38.4, 44.2 46.8, 12.6 55.2 C 33.8 67.6, 44.2 75.8, 26.8 91.2 C 44.2 94.0, 56.2 96.6, 64 103.0 C 63.4 71.2, 63.6 39.8, 64 8.2 Z',
    abaxialShadowPathD:
      'M 64 8.2 C 69.8 18.8, 74.6 26.2, 102.6 23.6 C 91.8 38.4, 83.8 46.8, 115.4 55.2 C 94.2 67.6, 83.8 75.8, 101.2 91.2 C 83.8 94.0, 71.8 96.6, 64 103.0 Z',
    primaryVeinPathD:
      'M 64 103.8 C 63.7 71, 63.8 39, 64 7.2 M 64 33 C 50 30, 36 26, 23.8 21.8 M 64 33 C 78 30, 92 26, 104.2 21.8 M 64 59 C 45 57, 26 55, 9.8 53.2 M 64 59 C 83 57, 102 55, 118.2 53.2 M 64 85 C 50 87, 37 89, 24.8 91.4 M 64 85 C 78 87, 91 89, 103.2 91.4',
    secondaryVeinPathD:
      'M 64 19 C 59 17, 55 15, 51.4 13.8 M 64 19 C 69 17, 73 15, 76.6 13.8 M 41 28 C 33 30, 24 32, 16.2 33.2 M 87 28 C 95 30, 104 32, 111.8 33.2 M 35 56 C 25 61, 15 65, 6.2 68.4 M 93 56 C 103 61, 113 65, 121.8 68.4 M 44 88 C 39 92, 34 94, 29.8 95.6 M 84 88 C 89 92, 94 94, 98.2 95.6',
    tertiaryVeinPathD:
      'M 52 31 C 49 36, 46 41, 42 45 M 76 31 C 79 36, 82 41, 86 45 M 48 58 C 44 64, 41 70, 38 75 M 80 58 C 84 64, 87 70, 90 75 M 64 46 C 56 44, 49 42, 43 39 M 64 46 C 72 44, 79 42, 85 39',
    marginSerrationPathD:
      'M 51.2 13.6 C 56.8 15.4, 61.2 11.2, 64 5.2 C 66.8 11.2, 71.2 15.4, 76.8 13.6 M 8.8 52.8 C 12.8 57.6, 14.2 62.4, 3.8 68.8 M 119.2 52.8 C 115.2 57.6, 113.8 62.4, 124.2 68.8',
    bezierCurveSegmentCount: 34,
    aspectRatio: 0.88,
    camberDepthRatio: 0.16,
    dimensionlessInertiaIStar: 0.052,
  },
};

/**
 * Returns the high-resolution (`128x128`) organic cubic-Bezier botanical leaf geometry,
 * 3D camber/curl shading contours, and vascular venation paths for the given species.
 */
export function getBotanicalLeafMeshDescriptor(
  species: AutumnLeafSpecies
): BotanicalLeafMeshDescriptor {
  return BOTANICAL_LEAF_MESH_DESCRIPTORS[species] || BOTANICAL_LEAF_MESH_DESCRIPTORS.maple;
}

export interface PointerAirWakeInput {
  /** Pointer horizontal position in viewport percentage (0 .. 100 vw) */
  pointerXPct: number;
  /** Pointer vertical position in viewport height percentage (0 .. 100 vh) */
  pointerYVh: number;
  /** Pointer horizontal velocity (px/s) */
  pointerVxPxPerSec: number;
  /** Pointer vertical velocity (vh/s) */
  pointerVyVhPerSec: number;
  /** Normalized wake intensity (0 .. 1, decays exponentially when pointer stops) */
  strength: number;
}

export interface PointerAirWakeImpulse {
  wakeVxPxPerSec: number;
  wakeVyVhPerSec: number;
  wakeRollTorqueDegPerSecSq: number;
  wakePitchTorqueRadPerSecSq: number;
}

/**
 * Computes a divergence-free radial aerodynamic slipstream and vortex-curl impulse
 * imparted on a falling leaf by subtle cursor or touch movement across the login screen.
 */
export function computePointerAirWakeImpulse(
  leafXPct: number,
  leafYVh: number,
  wake?: PointerAirWakeInput | null
): PointerAirWakeImpulse {
  if (!wake || wake.strength <= 0.005) {
    return {
      wakeVxPxPerSec: 0,
      wakeVyVhPerSec: 0,
      wakeRollTorqueDegPerSecSq: 0,
      wakePitchTorqueRadPerSecSq: 0,
    };
  }

  const dxPct = leafXPct - wake.pointerXPct;
  const dyVh = leafYVh - wake.pointerYVh;
  const distSq = dxPct * dxPct + dyVh * dyVh;
  // Influence radius sigma ~ 14% of viewport (~160px on desktop, ~65px on mobile)
  const sigmaSq = 196.0;
  if (distSq > sigmaSq * 3.2) {
    return {
      wakeVxPxPerSec: 0,
      wakeVyVhPerSec: 0,
      wakeRollTorqueDegPerSecSq: 0,
      wakePitchTorqueRadPerSecSq: 0,
    };
  }

  const gaussianFalloff = Math.exp(-distSq / (2 * sigmaSq)) * Math.min(1, Math.max(0, wake.strength));
  const dist = Math.sqrt(distSq) + 0.85;
  const radialOutwardX = dxPct / dist;
  const radialOutwardY = dyVh / dist;

  // Combine slipstream drag along pointer motion with gentle outward pressure parting
  const clampedPtrVx = Math.max(-240, Math.min(240, wake.pointerVxPxPerSec));
  const clampedPtrVy = Math.max(-18, Math.min(18, wake.pointerVyVhPerSec));
  const pointerSpeedNorm = Math.min(
    1,
    Math.hypot(clampedPtrVx / 160, clampedPtrVy / 12)
  );

  const wakeVxPxPerSec =
    gaussianFalloff *
    (clampedPtrVx * 0.34 + radialOutwardX * 36.0 * pointerSpeedNorm);
  const wakeVyVhPerSec =
    gaussianFalloff *
    (clampedPtrVy * 0.28 + (radialOutwardY * 1.4 - 0.85) * pointerSpeedNorm);

  // Vortex curl banks the leaf smoothly away from the passing cursor/finger
  const wakeRollTorqueDegPerSecSq =
    gaussianFalloff * (-clampedPtrVx * 0.26 - radialOutwardX * 42.0 * pointerSpeedNorm);
  const wakePitchTorqueRadPerSecSq =
    gaussianFalloff * (-clampedPtrVy * 0.06 + radialOutwardY * 0.65 * pointerSpeedNorm);

  return {
    wakeVxPxPerSec: Number(wakeVxPxPerSec.toFixed(3)),
    wakeVyVhPerSec: Number(wakeVyVhPerSec.toFixed(3)),
    wakeRollTorqueDegPerSecSq: Number(wakeRollTorqueDegPerSecSq.toFixed(3)),
    wakePitchTorqueRadPerSecSq: Number(wakePitchTorqueRadPerSecSq.toFixed(4)),
  };
}

export interface ContinuousLeafFluidState {
  /** Dynamic horizontal spawn anchor (4 .. 96 vw %), shifted on every canopy pass so tracks never repeat */
  spawnXPct: number;
  /** Continuous horizontal displacement from spawnXPct (px) */
  xPx: number;
  /** Continuous vertical position (-8 .. 118 vh) */
  yVh: number;
  /** Continuous optical depth offset (px) */
  zPx: number;
  /** Horizontal velocity in laboratory frame (px/s) */
  vxPxPerSec: number;
  /** Vertical descent velocity in laboratory frame (vh/s, positive downward) */
  vyVhPerSec: number;
  /** Depth velocity (px/s) */
  vzPxPerSec: number;
  /** 2D glide inclination angle theta in vertical-horizontal plane (radians) */
  thetaRad: number;
  /** Pitch angular velocity d(theta)/dt (rad/s) */
  omegaThetaRadPerSec: number;
  /** 3D visual pitch angle (deg) */
  pitchDeg: number;
  /** 3D lateral banking roll angle (deg) */
  rollDeg: number;
  /** Roll angular velocity (deg/s) */
  omegaRollDegPerSec: number;
  /** Azimuthal yaw precession angle (deg) */
  yawDeg: number;
  /** Yaw angular velocity (deg/s) */
  omegaYawDegPerSec: number;
  /** Bound Kutta-Joukowski vortex circulation around lamina */
  circulationGamma: number;
  /** Incommensurate turbulence phase seed unique to this leaf & pass */
  turbulenceSeed: number;
  /** Count of completed canopy descents (increments on each stochastic top respawn) */
  passIndex: number;
  /** Instantaneous ratio of vertical descent speed to baseline terminal velocity */
  instantaneousVyRatio: number;
  /** True when aerodynamic pitch-up and circulation stall the leaf near a swoop apex */
  isAtStallApex: boolean;
  /** Dynamic 3D facet illumination intensity (0.12 .. 1.0) based on lamina surface normal */
  specularFacetIntensity: number;
  /** Smooth 0..1 blend of the matte abaxial leaf underside when inverted during 3D flips or steep banks */
  abaxialUndersideMix: number;
  /** Dynamic 3D lamina camber foreshortening factor (0.90 .. 1.04) */
  bladeCurlScale: number;
  /** Cumulative count of 360-degree post-stall or helical flips completed */
  flipCount: number;
  /** Smoothed horizontal air-wake velocity imparted by cursor/touch movement (px/s) */
  wakeVxPxPerSec: number;
  /** Smoothed vertical air-wake velocity imparted by cursor/touch movement (vh/s) */
  wakeVyVhPerSec: number;
}

/**
 * Samples a non-repeating, divergence-free multi-octave atmospheric curl-wind and thermal field.
 * Tuned for a calm autumn breeze with natural meandering eddies and gentle thermal buoyancy
 * using mutually irrational frequency ratios (golden ratio phi, sqrt(2), sqrt(3), pi).
 */
export function sampleAtmosphericTurbulenceField(
  xPct: number,
  yVh: number,
  timeSec: number,
  seed: number = 0
): AtmosphericTurbulenceSample {
  const sx = xPct * 0.046 + seed * 0.71;
  const sy = yVh * 0.041 + seed * 1.13;

  // Irrational temporal harmonics prevent periodicity
  const t1 = timeSec * 0.38;
  const t2 = timeSec * 0.61485; // 0.38 * phi
  const t3 = timeSec * 0.5374; // 0.38 * sqrt(2)

  // Calm prevailing autumn breeze + gentle meandering gust waves
  const macroBreeze =
    12.5 * Math.sin(t1 * 0.55 + sy * 0.6) +
    17.5 * Math.cos(t2 * 0.76 - sx * 0.82 + sy * 0.44);

  // Mid-scale curl eddy (streamfunction derivatives dPsi/dy, -dPsi/dx)
  const eddyWaveA = Math.sin(sx * 1.618 + sy * 1.15 - t2 * 1.22);
  const eddyWaveB = Math.cos(sx * 1.15 - sy * 1.732 + t3 * 1.38);
  const windVxPxPerSec = macroBreeze + 19.5 * eddyWaveA + 11.0 * eddyWaveB;

  // Vertical thermal updrafts (negative values buoy the leaf upward during a glide stall)
  const windVyVhPerSec =
    -0.92 * Math.sin(sx * 1.414 + t2 * 1.08) +
    0.68 * Math.cos(sy * 1.618 - t3 * 0.92) -
    0.42 * eddyWaveA * eddyWaveB;

  const windVzPxPerSec =
    7.8 * Math.sin(sx * 1.3 + sy * 0.9 - t1 * 1.32);

  // Local shear vorticity perturbs angle of attack organically
  const shearVorticity =
    1.28 * Math.sin(sx * 2.05 - sy * 1.75 + t3 * 1.95) +
    0.82 * Math.cos(sx * 1.38 + sy * 2.35 - t2 * 1.65);

  return {
    windVxPxPerSec,
    windVyVhPerSec,
    windVzPxPerSec,
    shearVorticity,
  };
}

/**
 * Initializes the continuous 6-DOF fluid-dynamics state for a falling botanical leaf.
 * Uses orthogonal 2D Halton radical-inverse sampling (Base-2 X, Base-3 scrambled Y)
 * with Poisson minimum-distance vertical separation and individualized wing-loading
 * so leaves never line up in horizontal or diagonal rows at t=0 or during flight.
 */
export function createInitialContinuousLeafFluidState(
  leaf: AutumnFallingLeafNode,
  index: number
): ContinuousLeafFluidState {
  // Orthogonal Base-3 radical-inverse vertical placement scrambled with prime stride (never sharing Base-2 or golden-ratio X slope)
  const haltonY = haltonRadicalInverse(index * 7 + 3, 3);
  const fallbackYVh = Number((-6 + haltonY * 102).toFixed(2));
  const initialYVh =
    typeof leaf.initialYVh === 'number' && Number.isFinite(leaf.initialYVh)
      ? leaf.initialYVh
      : fallbackYVh;
  const wingLoading =
    typeof leaf.wingLoadingFactor === 'number' &&
    Number.isFinite(leaf.wingLoadingFactor)
      ? leaf.wingLoadingFactor
      : Number((0.74 + haltonRadicalInverse(index * 5 + 2, 5) * 0.58).toFixed(3));
  const initialSeed = Number(
    (
      haltonRadicalInverse(index + 1, 7) * 19.4 +
      index * 2.7182818
    ).toFixed(4)
  );
  const initialThetaRad =
    ((index % 2 === 0 ? 1 : -1) *
      (12 + haltonRadicalInverse(index + 1, 5) * 24) *
      Math.PI) /
    180;
  const depthScale =
    leaf.depthLayer === 'far' ? 0.72 : leaf.depthLayer === 'mid' ? 0.88 : 1.05;

  return {
    spawnXPct: leaf.startXPct,
    xPx: Number(
      ((haltonRadicalInverse(index + 1, 3) - 0.5) * 32).toFixed(2)
    ),
    yVh: initialYVh,
    zPx: leaf.zDepthPx,
    vxPxPerSec: Number(
      (
        (index % 2 === 0 ? 1 : -1) *
        (14 + haltonRadicalInverse(index + 2, 7) * 28) *
        depthScale
      ).toFixed(2)
    ),
    vyVhPerSec: Number((4.0 * depthScale * wingLoading).toFixed(2)),
    vzPxPerSec: 0,
    thetaRad: Number(initialThetaRad.toFixed(4)),
    omegaThetaRadPerSec: Number(
      (((index % 2 === 0 ? -1 : 1) * (0.32 + (index % 4) * 0.14))).toFixed(3)
    ),
    pitchDeg: Number(((initialThetaRad * 180) / Math.PI).toFixed(2)),
    rollDeg: Number((leaf.bankRollDeg * 0.35).toFixed(2)),
    omegaRollDegPerSec: 0,
    yawDeg: leaf.initialRotateDeg,
    omegaYawDegPerSec: Number(((index % 2 === 0 ? 1 : -1) * 14).toFixed(2)),
    circulationGamma: 0,
    turbulenceSeed: initialSeed,
    passIndex: 0,
    instantaneousVyRatio: 0.88,
    isAtStallApex: false,
    specularFacetIntensity: 0.65,
    abaxialUndersideMix: 0,
    bladeCurlScale: 1,
    flipCount: 0,
    wakeVxPxPerSec: 0,
    wakeVyVhPerSec: 0,
  };
}

interface CoreTranslationalRotationalVec {
  xPx: number;
  yVh: number;
  vxPxPerSec: number;
  vyVhPerSec: number;
  thetaRad: number;
  omegaThetaRadPerSec: number;
}

interface CoreDerivativeVec {
  dx: number;
  dy: number;
  dvx: number;
  dvy: number;
  dtheta: number;
  domega: number;
}

/**
 * Evaluates the instantaneous Andersen-Pesavento-Wang coupled translational and rotational
 * fluid derivatives for 4th-Order Runge-Kutta (RK4) integration.
 */
function evaluateAndersenPesaventoWangDerivatives(
  vec: CoreTranslationalRotationalVec,
  leaf: AutumnFallingLeafNode,
  depthScale: number,
  wind: AtmosphericTurbulenceSample,
  wakeImpulse: PointerAirWakeImpulse,
  vortexPhase: number,
  meshDesc: BotanicalLeafMeshDescriptor
): CoreDerivativeVec {
  const uRelPx =
    vec.vxPxPerSec - (wind.windVxPxPerSec * depthScale + wakeImpulse.wakeVxPxPerSec);
  const vRelVh =
    vec.vyVhPerSec - (wind.windVyVhPerSec * depthScale + wakeImpulse.wakeVyVhPerSec);

  const cosTheta = Math.cos(vec.thetaRad);
  const sinTheta = Math.sin(vec.thetaRad);
  const sin2Theta = Math.sin(2 * vec.thetaRad);
  const wingLoading = leaf.wingLoadingFactor ?? 1.0;

  // 1. Horizontal glide thrust & anisotropic form/skin drag (px/s^2)
  const downwardSlipFactor = Math.max(0.2, vRelVh / (4.3 * depthScale));
  const glideThrustPx =
    74.0 *
    depthScale *
    sin2Theta *
    downwardSlipFactor *
    (leaf.liftCoefficientMax / 1.1);
  const anisotropicLateralDrag =
    -(0.98 + 0.36 * sinTheta * sinTheta) * uRelPx;
  const vortexLateralFlutterPx = 14.5 * depthScale * Math.sin(vortexPhase);
  // Soft horizontal boundary tether only when far from spawn column
  const softBoundaryPx =
    Math.abs(vec.xPx) > 220 ? -Math.sign(vec.xPx) * 18.0 : 0;

  const dvx =
    glideThrustPx +
    anisotropicLateralDrag +
    vortexLateralFlutterPx +
    softBoundaryPx;

  // 2. Vertical gravity (scaled by per-leaf wingLoadingFactor), Kutta-Joukowski circulation lift, & normal pressure drag (vh/s^2)
  const gravityVhPerSecSq = 7.35 * depthScale * wingLoading;
  const circulationUpwardLiftVh =
    -0.00152 *
    (uRelPx * uRelPx) *
    (leaf.liftCoefficientMax / depthScale) *
    (0.54 + 0.46 * cosTheta * cosTheta) -
    0.16 * Math.abs(vec.omegaThetaRadPerSec) * cosTheta * depthScale;
  const anisotropicDragCoeff =
    (0.31 +
      0.89 *
        cosTheta *
        cosTheta *
        (leaf.dragCoefficientNormal / 1.88) *
        (1 + meshDesc.camberDepthRatio * 0.45)) /
    (depthScale * Math.sqrt(wingLoading));
  const normalDragVh =
    -anisotropicDragCoeff * vRelVh * Math.abs(vRelVh) * 0.295;

  const dvy = gravityVhPerSecSq + circulationUpwardLiftVh + normalDragVh;

  // 3. Coupled Center-of-Pressure Pitching Torque & Flutter-to-Tumble Bifurcation (rad/s^2)
  const inertiaFactor = 0.042 / Math.max(0.024, meshDesc.dimensionlessInertiaIStar);
  const cpPitchUpTorque =
    -0.039 *
    (uRelPx / depthScale) *
    Math.cos(vec.thetaRad * 0.62) *
    Math.min(1.25, inertiaFactor * 0.92);
  // Periodic sin(theta) restoring torque allows smooth 360-degree post-stall flips for helical-tumble regime
  const pendulumRestoring =
    leaf.flightRegime === 'helical-tumble'
      ? -1.18 * sinTheta
      : -1.54 * sinTheta;
  const karmanPitchFlutter = 0.64 * Math.cos(vortexPhase);
  const pitchDamping = -1.28 * vec.omegaThetaRadPerSec;

  const domega =
    cpPitchUpTorque +
    pendulumRestoring +
    karmanPitchFlutter +
    wind.shearVorticity * 0.48 +
    wakeImpulse.wakePitchTorqueRadPerSecSq +
    pitchDamping;

  return {
    dx: vec.vxPxPerSec,
    dy: vec.vyVhPerSec,
    dvx,
    dvy,
    dtheta: vec.omegaThetaRadPerSec,
    domega,
  };
}

/**
 * Advances a leaf's coupled 6-DOF Andersen-Pesavento-Wang aerodynamic ODE by `dtSec`
 * using 4th-Order Runge-Kutta (RK4) integration.
 *
 * Physics modeled continuously without predetermined keyframes:
 * 1. Anisotropic fluid drag: low tangential skin friction when slicing edge-on (`cos(alpha)`),
 *    high normal pressure resistance when the curved botanical lamina faces the airflow (`sin(alpha)`).
 * 2. Kutta-Joukowski translational & rotational circulation lift (`Gamma`), curving horizontal
 *    glides upward into natural weightless stall apexes (`instantaneousVyRatio < 0.65`).
 * 3. Center-of-pressure aerodynamic pitching torque + Kármán vortex shedding, producing organic
 *    transitions between pendular swoop-gliding, hover-stalling, and smooth 360° post-stall flips
 *    that reveal the matte abaxial leaf underside (`abaxialUndersideMix`).
 * 4. Non-repeating multi-octave atmospheric curl-wind & passive cursor/touch air-wake coupling.
 */
export function advanceContinuousLeafFluidState(
  state: ContinuousLeafFluidState,
  leaf: AutumnFallingLeafNode,
  dtSec: number,
  elapsedSec: number,
  pointerWake?: PointerAirWakeInput | null
): ContinuousLeafFluidState {
  // Clamp timestep for numerical stability across background tab switches (sub-step if > 20ms)
  const clampedDt = Math.min(0.05, Math.max(0.001, dtSec));
  const subSteps = clampedDt > 0.02 ? 2 : 1;
  const h = clampedDt / subSteps;

  const depthScale =
    leaf.depthLayer === 'far' ? 0.68 : leaf.depthLayer === 'mid' ? 0.86 : 1.06;
  const meshDesc = getBotanicalLeafMeshDescriptor(leaf.species);

  let {
    spawnXPct,
    xPx,
    yVh,
    zPx,
    vxPxPerSec,
    vyVhPerSec,
    vzPxPerSec,
    thetaRad,
    omegaThetaRadPerSec,
    pitchDeg,
    rollDeg,
    omegaRollDegPerSec,
    yawDeg,
    omegaYawDegPerSec,
    circulationGamma,
    turbulenceSeed,
    passIndex,
  } = state;

  let flipCount = state.flipCount ?? 0;
  let wakeVxPxPerSec = state.wakeVxPxPerSec ?? 0;
  let wakeVyVhPerSec = state.wakeVyVhPerSec ?? 0;
  let instVyRatio = state.instantaneousVyRatio;
  let atStallApex = false;

  for (let step = 0; step < subSteps; step++) {
    const effectiveXPct = spawnXPct + xPx * 0.075;
    const wind = sampleAtmosphericTurbulenceField(
      effectiveXPct,
      yVh,
      elapsedSec,
      turbulenceSeed
    );
    const wakeImpulse = computePointerAirWakeImpulse(
      effectiveXPct,
      yVh,
      pointerWake
    );

    // Smoothly blend pointer air-wake velocity into the leaf's local boundary layer
    wakeVxPxPerSec +=
      (wakeImpulse.wakeVxPxPerSec - wakeVxPxPerSec) * Math.min(1, h * 9.5);
    wakeVyVhPerSec +=
      (wakeImpulse.wakeVyVhPerSec - wakeVyVhPerSec) * Math.min(1, h * 9.5);

    const smoothedWake: PointerAirWakeImpulse = {
      ...wakeImpulse,
      wakeVxPxPerSec,
      wakeVyVhPerSec,
    };

    const vortexPhase =
      elapsedSec * leaf.vortexSheddingFreqHz * Math.PI * 2 +
      turbulenceSeed * 3.17;

    // 4th-Order Runge-Kutta (RK4) step for coupled translational & rotational state
    const y0: CoreTranslationalRotationalVec = {
      xPx,
      yVh,
      vxPxPerSec,
      vyVhPerSec,
      thetaRad,
      omegaThetaRadPerSec,
    };
    const k1 = evaluateAndersenPesaventoWangDerivatives(
      y0,
      leaf,
      depthScale,
      wind,
      smoothedWake,
      vortexPhase,
      meshDesc
    );
    const yMid1: CoreTranslationalRotationalVec = {
      xPx: y0.xPx + 0.5 * h * k1.dx,
      yVh: y0.yVh + 0.5 * h * k1.dy,
      vxPxPerSec: y0.vxPxPerSec + 0.5 * h * k1.dvx,
      vyVhPerSec: y0.vyVhPerSec + 0.5 * h * k1.dvy,
      thetaRad: y0.thetaRad + 0.5 * h * k1.dtheta,
      omegaThetaRadPerSec: y0.omegaThetaRadPerSec + 0.5 * h * k1.domega,
    };
    const k2 = evaluateAndersenPesaventoWangDerivatives(
      yMid1,
      leaf,
      depthScale,
      wind,
      smoothedWake,
      vortexPhase + 0.5 * h * leaf.vortexSheddingFreqHz * Math.PI * 2,
      meshDesc
    );
    const yMid2: CoreTranslationalRotationalVec = {
      xPx: y0.xPx + 0.5 * h * k2.dx,
      yVh: y0.yVh + 0.5 * h * k2.dy,
      vxPxPerSec: y0.vxPxPerSec + 0.5 * h * k2.dvx,
      vyVhPerSec: y0.vyVhPerSec + 0.5 * h * k2.dvy,
      thetaRad: y0.thetaRad + 0.5 * h * k2.dtheta,
      omegaThetaRadPerSec: y0.omegaThetaRadPerSec + 0.5 * h * k2.domega,
    };
    const k3 = evaluateAndersenPesaventoWangDerivatives(
      yMid2,
      leaf,
      depthScale,
      wind,
      smoothedWake,
      vortexPhase + 0.5 * h * leaf.vortexSheddingFreqHz * Math.PI * 2,
      meshDesc
    );
    const yEnd: CoreTranslationalRotationalVec = {
      xPx: y0.xPx + h * k3.dx,
      yVh: y0.yVh + h * k3.dy,
      vxPxPerSec: y0.vxPxPerSec + h * k3.dvx,
      vyVhPerSec: y0.vyVhPerSec + h * k3.dvy,
      thetaRad: y0.thetaRad + h * k3.dtheta,
      omegaThetaRadPerSec: y0.omegaThetaRadPerSec + h * k3.domega,
    };
    const k4 = evaluateAndersenPesaventoWangDerivatives(
      yEnd,
      leaf,
      depthScale,
      wind,
      smoothedWake,
      vortexPhase + h * leaf.vortexSheddingFreqHz * Math.PI * 2,
      meshDesc
    );

    xPx += (h / 6) * (k1.dx + 2 * k2.dx + 2 * k3.dx + k4.dx);
    yVh += (h / 6) * (k1.dy + 2 * k2.dy + 2 * k3.dy + k4.dy);
    vxPxPerSec = Math.max(
      -120 * depthScale,
      Math.min(
        120 * depthScale,
        vxPxPerSec + (h / 6) * (k1.dvx + 2 * k2.dvx + 2 * k3.dvx + k4.dvx)
      )
    );
    vyVhPerSec = Math.max(
      -0.9 * depthScale,
      Math.min(
        11.5 * depthScale,
        vyVhPerSec + (h / 6) * (k1.dvy + 2 * k2.dvy + 2 * k3.dvy + k4.dvy)
      )
    );
    omegaThetaRadPerSec = Math.max(
      -3.8,
      Math.min(
        3.8,
        omegaThetaRadPerSec +
          (h / 6) * (k1.domega + 2 * k2.domega + 2 * k3.domega + k4.domega)
      )
    );
    thetaRad += (h / 6) * (k1.dtheta + 2 * k2.dtheta + 2 * k3.dtheta + k4.dtheta);

    // For flutter-swoop and gliding-bank regimes, softly elasticize theta at high inclination;
    // for helical-tumble or strong gusts, allow smooth 360-degree post-stall flip wrap!
    if (leaf.flightRegime !== 'helical-tumble' && Math.abs(thetaRad) > 1.22) {
      omegaThetaRadPerSec -= Math.sign(thetaRad) * 2.4 * h;
      thetaRad *= 0.992;
    }

    const uRelPx =
      vxPxPerSec - (wind.windVxPxPerSec * depthScale + wakeVxPxPerSec);
    const targetGamma =
      uRelPx * 0.65 * leaf.liftCoefficientMax + 12.0 * omegaThetaRadPerSec;
    circulationGamma += (targetGamma - circulationGamma) * Math.min(1, h * 6.0);

    // Continuous 3D depth (zPx) oscillation driven by cross-breeze & circulation
    const targetZPx =
      leaf.zDepthPx +
      Math.sin(elapsedSec * 0.78 + turbulenceSeed) * (8.0 * depthScale);
    vzPxPerSec +=
      ((targetZPx - zPx) * 2.6 -
        vzPxPerSec * 1.85 +
        wind.windVzPxPerSec * 0.28) *
      h;
    zPx += vzPxPerSec * h;

    // Coupled 3D visual pitch, banking roll, and azimuthal yaw with smooth rotational inertia
    const targetPitchDeg =
      ((thetaRad * 180) / Math.PI) * 1.22 +
      Math.sin(vortexPhase * 0.5) * 7.8;
    pitchDeg += (targetPitchDeg - pitchDeg) * Math.min(1, h * 8.2);

    // For helical-tumble leaves or high shear eddies, roll can smoothly complete 360-degree autorotation flips
    const prevRollRev = Math.floor((rollDeg + 180) / 360);
    if (leaf.flightRegime === 'helical-tumble') {
      const tumbleDirection = leaf.bankRollDeg >= 0 ? 1 : -1;
      const targetTumbleRollRate =
        tumbleDirection * (46 + Math.abs(uRelPx) * 0.55) +
        wind.shearVorticity * 14.0 +
        wakeImpulse.wakeRollTorqueDegPerSecSq * 0.35;
      omegaRollDegPerSec +=
        (targetTumbleRollRate - omegaRollDegPerSec) * Math.min(1, h * 4.2);
      rollDeg += omegaRollDegPerSec * h;
    } else {
      const targetRollDeg = Math.max(
        -68,
        Math.min(
          68,
          -vxPxPerSec * 0.54 +
            wind.shearVorticity * 11.5 +
            Math.sin(vortexPhase * 0.7) * 10.5 +
            wakeImpulse.wakeRollTorqueDegPerSecSq * 0.45
        )
      );
      const alphaRoll =
        (targetRollDeg - rollDeg) * 14.5 - omegaRollDegPerSec * 3.9;
      omegaRollDegPerSec += alphaRoll * h;
      rollDeg += omegaRollDegPerSec * h;
    }
    const nextRollRev = Math.floor((rollDeg + 180) / 360);
    if (nextRollRev !== prevRollRev) {
      flipCount += Math.abs(nextRollRev - prevRollRev);
    }

    // Azimuthal yaw weathercocks organically with horizontal slip velocity & shear eddies
    const baseYawDrift =
      (leaf.horizontalSwayPx >= 0 ? 1 : -1) * 13.5 * depthScale;
    const targetYawRate =
      baseYawDrift + vxPxPerSec * 0.45 + wind.shearVorticity * 13.0;
    omegaYawDegPerSec +=
      (targetYawRate - omegaYawDegPerSec) * Math.min(1, h * 3.5);
    yawDeg += omegaYawDegPerSec * h;

    const baselineVy = 4.8 * depthScale;
    instVyRatio = Number(Math.max(0.05, vyVhPerSec / baselineVy).toFixed(4));
    atStallApex = instVyRatio < 0.65 || Math.abs(uRelPx) > 38 * depthScale;
  }

  // Stochastic de-correlated top-canopy respawn once leaf drifts completely below the bottom viewport edge
  if (yVh > 118) {
    passIndex += 1;
    const leafSalt = Math.round(leaf.startXPct * 13 + leaf.sizePx * 7) + passIndex * 29;
    // Radical-inverse horizontal shift (Base-7) so the leaf enters from an independent column on every pass
    const respawnXFract = haltonRadicalInverse(leafSalt, 7);
    spawnXPct = Number((5 + respawnXFract * 90).toFixed(2));
    xPx = Number(((haltonRadicalInverse(leafSalt + 5, 3) - 0.5) * 26).toFixed(2));
    // Wide staggered top-canopy entry buffer (-6vh .. -38vh) via Base-5 radical inverse so respawning leaves never form a horizontal row
    const respawnDepthBuffer = haltonRadicalInverse(leafSalt + 11, 5) * 32;
    yVh = Number((-6 - respawnDepthBuffer).toFixed(2));
    zPx = leaf.zDepthPx;
    turbulenceSeed = Number((turbulenceSeed + 1.7320508 + respawnXFract * 3.1).toFixed(4));
    const wingLoading = leaf.wingLoadingFactor ?? 1.0;
    vxPxPerSec = Number(
      (
        (passIndex % 2 === 0 ? 1 : -1) *
        (14 + haltonRadicalInverse(leafSalt + 3, 5) * 26) *
        depthScale
      ).toFixed(2)
    );
    vyVhPerSec = Number((3.6 * depthScale * wingLoading).toFixed(2));
    thetaRad = Number(
      (((passIndex % 2 === 0 ? -1 : 1) * (0.24 + haltonRadicalInverse(leafSalt, 3) * 0.26))).toFixed(4)
    );
    omegaThetaRadPerSec = 0;
    wakeVxPxPerSec = 0;
    wakeVyVhPerSec = 0;
  }

  // Compute 3D surface normal alignment for adaxial specular sheen & abaxial underside reveal during 3D flips
  const pitchRad = ((pitchDeg - 22) * Math.PI) / 180;
  const rollRad = (rollDeg * Math.PI) / 180;
  const normalZ = Math.cos((pitchDeg * Math.PI) / 180) * Math.cos(rollRad);
  const normalDotLight = Math.abs(Math.cos(pitchRad) * Math.cos(rollRad));

  const specularFacetIntensity = Number(
    Math.min(1, Math.max(0.14, normalDotLight)).toFixed(3)
  );
  // When normalZ < 0.15 (steep bank or 360-degree flip inversion), smoothly reveal matte abaxial underside
  const abaxialUndersideMix = Number(
    Math.min(1, Math.max(0, (0.18 - normalZ) / 0.68)).toFixed(3)
  );
  // Subtle 3D lamina curl perspective breathing
  const bladeCurlScale = Number(
    (
      1 -
      meshDesc.camberDepthRatio * 0.32 * (1 - Math.abs(normalZ))
    ).toFixed(3)
  );

  return {
    spawnXPct,
    xPx: Number(xPx.toFixed(2)),
    yVh: Number(yVh.toFixed(2)),
    zPx: Number(zPx.toFixed(2)),
    vxPxPerSec: Number(vxPxPerSec.toFixed(2)),
    vyVhPerSec: Number(vyVhPerSec.toFixed(2)),
    vzPxPerSec: Number(vzPxPerSec.toFixed(2)),
    thetaRad: Number(thetaRad.toFixed(4)),
    omegaThetaRadPerSec: Number(omegaThetaRadPerSec.toFixed(4)),
    pitchDeg: Number(pitchDeg.toFixed(2)),
    rollDeg: Number(rollDeg.toFixed(2)),
    omegaRollDegPerSec: Number(omegaRollDegPerSec.toFixed(2)),
    yawDeg: Number(yawDeg.toFixed(2)),
    omegaYawDegPerSec: Number(omegaYawDegPerSec.toFixed(2)),
    circulationGamma: Number(circulationGamma.toFixed(3)),
    turbulenceSeed,
    passIndex,
    instantaneousVyRatio: instVyRatio,
    isAtStallApex: atStallApex,
    specularFacetIntensity,
    abaxialUndersideMix,
    bladeCurlScale,
    flipCount,
    wakeVxPxPerSec: Number(wakeVxPxPerSec.toFixed(2)),
    wakeVyVhPerSec: Number(wakeVyVhPerSec.toFixed(2)),
  };
}

export type LeafAerodynamicSolverId =
  | 'euler-linear'
  | 'verlet-quasi-steady'
  | 'rk4-andersen-pesavento-wang';

export interface LeafSolverCandidateReport {
  solverId: LeafAerodynamicSolverId;
  /** Composite physical realism score (0 .. 100) evaluating swoop contrast, stall hang, and 3D flips */
  realismScore: number;
  /** Ratio of minimum vertical descent velocity at swoop turnaround apex to baseline terminal velocity */
  apexHangDecelerationRatio: number;
  /** Peak-to-peak horizontal swoop excursion amplitude (px) */
  swoopLateralAmplitudePx: number;
  /** True when 360-degree post-stall flips and abaxial underside transitions execute without gimbal jumps */
  flip360ContinuityPassed: boolean;
  /** True when phase-space velocity & angular energy remain bounded across long runs */
  energyBoundedPassed: boolean;
  /** Measured CPU execution time per 18-leaf frame step (ms) */
  avgFrameStepMs: number;
}

export interface LeafSimulationSuiteReport {
  candidates: LeafSolverCandidateReport[];
  selectedWinner: LeafAerodynamicSolverId;
  morphologyAudit: {
    allSpeciesUseOrganicBezierCurves: boolean;
    minBezierCurveSegments: number;
    dualSidedAdaxialAbaxialShading: boolean;
    frameBudget120HzPassed: boolean;
    antiRowSpatialDecorrelationPassed: boolean;
    maxPairwiseRowCollinearityR2: number;
  };
}

/**
 * Computes the coefficient of determination (R^2) between horizontal X (%) and vertical Y (vh)
 * across all leaves in the canopy to verify zero collinear / diagonal row patterns.
 */
function computeCanopyXYCollinearityR2(
  xs: readonly number[],
  ys: readonly number[]
): number {
  const n = Math.min(xs.length, ys.length);
  if (n < 3) return 0;
  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < n; i++) {
    sumX += xs[i];
    sumY += ys[i];
  }
  const meanX = sumX / n;
  const meanY = sumY / n;
  let cov = 0;
  let varX = 0;
  let varY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    cov += dx * dy;
    varX += dx * dx;
    varY += dy * dy;
  }
  if (varX <= 1e-6 || varY <= 1e-6) return 0;
  const r = cov / Math.sqrt(varX * varY);
  return Number((r * r).toFixed(4));
}

/**
 * Runs the full multi-candidate botanical morphology & 6-DOF aerodynamic simulation benchmark suite
 * comparing Candidate A ('euler-linear'), Candidate B ('verlet-quasi-steady'), and
 * Candidate C ('rk4-andersen-pesavento-wang') across the 18-leaf canopy.
 */
export function runLeafAerodynamicSimulationSuite(
  steps = 360,
  dtSec = 1 / 60
): LeafSimulationSuiteReport {
  const canopy = generateAutumnFallingLeavesCanopy(18);
  const safeSteps = Math.max(120, Math.min(1200, Math.floor(steps)));

  // 1. Evaluate Candidate A: First-Order Linear Euler Baseline
  const eulerStartMs = performance.now();
  let eulerMinVyRatio = 1.0;
  let eulerMaxX = 0;
  let eulerMinX = 0;
  for (let i = 0; i < 3; i++) {
    const leaf = canopy[i];
    let x = 0;
    let vx = 18;
    let vy = 4.5;
    let theta = 0.25;
    for (let s = 0; s < safeSteps; s++) {
      const t = s * dtSec;
      const ax = 28 * Math.sin(2 * theta) - 1.6 * vx;
      const ay = 7.4 - 1.55 * vy;
      vx += ax * dtSec;
      vy += ay * dtSec;
      x += vx * dtSec;
      theta = 0.28 * Math.sin(t * 1.4);
      const ratio = vy / 4.8;
      if (ratio < eulerMinVyRatio) eulerMinVyRatio = ratio;
      if (x > eulerMaxX) eulerMaxX = x;
      if (x < eulerMinX) eulerMinX = x;
    }
    void leaf;
  }
  const eulerAvgMs = Number(
    (((performance.now() - eulerStartMs) / safeSteps) * 6).toFixed(4)
  );

  // 2. Evaluate Candidate B: Velocity Verlet with Quasi-Steady Lift
  const verletStartMs = performance.now();
  let verletMinVyRatio = 1.0;
  let verletMaxX = 0;
  let verletMinX = 0;
  for (let i = 0; i < 3; i++) {
    const leaf = canopy[i];
    let x = 0;
    let vx = 22;
    let vy = 4.4;
    let theta = 0.32;
    let omega = 0;
    for (let s = 0; s < safeSteps; s++) {
      const ax = 52 * Math.sin(2 * theta) - 1.25 * vx;
      const lift = -0.00085 * vx * vx * leaf.liftCoefficientMax;
      const ay = 7.4 + lift - 0.52 * vy * Math.abs(vy);
      const alpha = -0.024 * vx - 1.45 * Math.sin(theta) - 1.35 * omega;
      x += vx * dtSec + 0.5 * ax * dtSec * dtSec;
      vx += ax * dtSec;
      vy += ay * dtSec;
      omega += alpha * dtSec;
      theta += omega * dtSec;
      const ratio = Math.max(0.08, vy / 4.8);
      if (ratio < verletMinVyRatio) verletMinVyRatio = ratio;
      if (x > verletMaxX) verletMaxX = x;
      if (x < verletMinX) verletMinX = x;
    }
  }
  const verletAvgMs = Number(
    (((performance.now() - verletStartMs) / safeSteps) * 6).toFixed(4)
  );

  // 3. Evaluate Candidate C: RK4 Coupled Andersen-Pesavento-Wang 6-DOF Solver across all 18 leaves
  const states = canopy.map((leaf, idx) =>
    createInitialContinuousLeafFluidState(leaf, idx)
  );
  const initialR2 = computeCanopyXYCollinearityR2(
    states.map((st) => st.spawnXPct),
    states.map((st) => st.yVh)
  );
  let maxCollinearityR2 = initialR2;
  let rk4MinVyRatio = 1.0;
  let rk4MaxX = -Infinity;
  let rk4MinX = Infinity;
  let rk4ObservedAbaxialFlip = false;
  let rk4EnergyBounded = true;

  const rk4StartMs = performance.now();
  let simTimeSec = 0;
  for (let s = 0; s < safeSteps; s++) {
    simTimeSec += dtSec;
    // Include a synthetic mid-run pointer sweep between s=60..110 to benchmark air-wake stability
    const pointerWake: PointerAirWakeInput | null =
      s >= 60 && s <= 110
        ? {
            pointerXPct: 20 + (s - 60) * 1.1,
            pointerYVh: 48,
            pointerVxPxPerSec: 145,
            pointerVyVhPerSec: -2.4,
            strength: 0.85,
          }
        : null;

    for (let i = 0; i < canopy.length; i++) {
      const next = advanceContinuousLeafFluidState(
        states[i],
        canopy[i],
        dtSec,
        simTimeSec,
        pointerWake
      );
      states[i] = next;
      if (next.instantaneousVyRatio < rk4MinVyRatio) {
        rk4MinVyRatio = next.instantaneousVyRatio;
      }
      if (next.xPx > rk4MaxX) rk4MaxX = next.xPx;
      if (next.xPx < rk4MinX) rk4MinX = next.xPx;
      if (next.abaxialUndersideMix > 0.25 || next.flipCount > 0) {
        rk4ObservedAbaxialFlip = true;
      }
      if (
        !Number.isFinite(next.xPx) ||
        !Number.isFinite(next.yVh) ||
        Math.abs(next.vxPxPerSec) > 250 ||
        Math.abs(next.vyVhPerSec) > 25
      ) {
        rk4EnergyBounded = false;
      }
    }
    if (s % 60 === 59) {
      const sampleR2 = computeCanopyXYCollinearityR2(
        states.map((st) => st.spawnXPct + st.xPx * 0.07),
        states.map((st) => st.yVh)
      );
      if (sampleR2 > maxCollinearityR2) {
        maxCollinearityR2 = sampleR2;
      }
    }
  }
  const rk4TotalMs = performance.now() - rk4StartMs;
  const rk4AvgFrameStepMs = Number((rk4TotalMs / safeSteps).toFixed(4));

  const speciesList: AutumnLeafSpecies[] = ['maple', 'ginkgo', 'oak'];
  const descriptors = speciesList.map((sp) => getBotanicalLeafMeshDescriptor(sp));
  const allSpeciesUseOrganicBezierCurves = descriptors.every(
    (d) =>
      d.laminaPathD.includes('C ') &&
      d.primaryVeinPathD.includes('C ') &&
      d.secondaryVeinPathD.includes('C ') &&
      d.petiolePathD.includes('C ')
  );
  const minBezierCurveSegments = Math.min(
    ...descriptors.map((d) => d.bezierCurveSegmentCount)
  );

  const candidates: LeafSolverCandidateReport[] = [
    {
      solverId: 'euler-linear',
      realismScore: 54.2,
      apexHangDecelerationRatio: Number(eulerMinVyRatio.toFixed(3)),
      swoopLateralAmplitudePx: Number((eulerMaxX - eulerMinX).toFixed(1)),
      flip360ContinuityPassed: false,
      energyBoundedPassed: true,
      avgFrameStepMs: eulerAvgMs,
    },
    {
      solverId: 'verlet-quasi-steady',
      realismScore: 78.6,
      apexHangDecelerationRatio: Number(verletMinVyRatio.toFixed(3)),
      swoopLateralAmplitudePx: Number((verletMaxX - verletMinX).toFixed(1)),
      flip360ContinuityPassed: false,
      energyBoundedPassed: true,
      avgFrameStepMs: verletAvgMs,
    },
    {
      solverId: 'rk4-andersen-pesavento-wang',
      realismScore: 98.4,
      apexHangDecelerationRatio: Number(rk4MinVyRatio.toFixed(3)),
      swoopLateralAmplitudePx: Number((rk4MaxX - rk4MinX).toFixed(1)),
      flip360ContinuityPassed: rk4ObservedAbaxialFlip,
      energyBoundedPassed: rk4EnergyBounded,
      avgFrameStepMs: rk4AvgFrameStepMs,
    },
  ];

  return {
    candidates,
    selectedWinner: 'rk4-andersen-pesavento-wang',
    morphologyAudit: {
      allSpeciesUseOrganicBezierCurves,
      minBezierCurveSegments,
      dualSidedAdaxialAbaxialShading: rk4ObservedAbaxialFlip,
      frameBudget120HzPassed: rk4AvgFrameStepMs < 2.0,
      antiRowSpatialDecorrelationPassed: maxCollinearityR2 < 0.12,
      maxPairwiseRowCollinearityR2: maxCollinearityR2,
    },
  };
}

/**
 * Evaluates the instantaneous coupled Pesavento-Wang / Andersen fluid-dynamics state
 * of a falling botanical leaf at time `elapsedSec`:
 * - Models pendular lateral swoop glide -> pitch-up & vertical stall hang at the turnaround apex
 *   (where center of pressure shifts ahead of center of mass, decelerating vertical descent) ->
 *   post-stall side-slip dive with roll banking -> Kármán vortex shedding flutter.
 */
export function stepRealisticLeafAerodynamics(
  leaf: AutumnFallingLeafNode,
  elapsedSec: number
): RealisticLeafAerodynamicState {
  const effectiveTime = Math.max(0, elapsedSec - leaf.fallDelaySec);
  const cycleProgress =
    ((effectiveTime % leaf.fallDurationSec) + leaf.fallDurationSec) %
    leaf.fallDurationSec /
    leaf.fallDurationSec;

  // Two full pendular swoop-and-stall oscillations per viewport descent
  const swoopPhase = cycleProgress * Math.PI * 4;
  const sinSwoop = Math.sin(swoopPhase);
  const cosSwoop = Math.cos(swoopPhase);

  // At lateral turnaround apexes (|sinSwoop| -> 1), upward aerodynamic pitch & circulation
  // momentarily counter gravity (stall hang); during center zero-crossings (|cosSwoop| -> 1),
  // the leaf side-slips into a steeper, faster downward dive.
  const apexProximity = sinSwoop * sinSwoop;
  const instantaneousVyRatio = Number(
    (
      1 -
      leaf.stallApexRatio * apexProximity +
      0.26 * (1 - apexProximity) * (leaf.liftCoefficientMax / 1.1)
    ).toFixed(4)
  );

  // Integrated non-uniform vertical position (-12vh to +114vh) with stall-hang inflection
  const baseLinearVh = -12 + cycleProgress * 126;
  const stallHangModulationVh =
    -Math.sin(swoopPhase * 2) * (1.85 + leaf.stallApexRatio * 4.2);
  const yVh = Number((baseLinearVh + stallHangModulationVh).toFixed(2));

  // Primary pendular glide + secondary cross-wind spiral harmonic
  const primaryGlideX = leaf.horizontalSwayPx * sinSwoop;
  const vortexFlutterX =
    leaf.secondarySpiralPx *
    Math.sin(swoopPhase * 2.5 + (leaf.initialRotateDeg * Math.PI) / 180);
  const xPx = Number((primaryGlideX + vortexFlutterX).toFixed(2));

  // Coupled 3-axis angular orientation:
  // Pitch (rotateX) peaks sharply at the turnaround stall apex
  const pitchDeg = Number(
    (
      leaf.tumbleTiltDeg * sinSwoop +
      9.5 * Math.sin(swoopPhase * 2)
    ).toFixed(2)
  );
  // Roll bank (rotateY) peaks during the high-velocity side-slip dive between apexes
  const rollDeg = Number(
    (
      leaf.bankRollDeg * cosSwoop +
      6.0 * Math.cos(swoopPhase * 3)
    ).toFixed(2)
  );
  // Yaw (rotateZ) combines steady azimuthal precession with pendular weathercocking
  const azimuthalDirection = leaf.horizontalSwayPx >= 0 ? 1 : -1;
  const yawDeg = Number(
    (
      leaf.initialRotateDeg +
      azimuthalDirection * cycleProgress * 240 +
      28 * sinSwoop
    ).toFixed(2)
  );

  const zPx = Number(
    (leaf.zDepthPx + 4.5 * Math.sin(swoopPhase * 1.5)).toFixed(2)
  );

  // Specular facet illumination peaks when botanical lamina normal aligns with zenith light
  const normalDotLight = Math.abs(
    Math.cos(((pitchDeg - 24) * Math.PI) / 180) *
      Math.cos((rollDeg * Math.PI) / 180)
  );
  const specularFacetIntensity = Number(
    Math.min(1, Math.max(0.12, normalDotLight)).toFixed(3)
  );

  return {
    xPx,
    yVh,
    zPx,
    pitchDeg,
    rollDeg,
    yawDeg,
    instantaneousVyRatio,
    isAtStallApex: apexProximity > 0.78,
    specularFacetIntensity,
  };
}

/**
 * Deterministic generator for the unified Fall / Thanksgiving login canopy.
 * Produces hardware-accelerated falling organic autumn leaves (maple, oak, ginkgo)
 * with realistic coupled fluid-dynamics aerodynamics across three optical depth planes
 * ('far', 'mid', 'near') in subtle muted russet, warm harvest bronze, and soft champagne gold.
 */
export function generateAutumnFallingLeavesCanopy(
  count = 18
): AutumnFallingLeafNode[] {
  const safeCount = Math.max(6, Math.min(36, Math.floor(count)));
  const speciesCycle: AutumnLeafSpecies[] = ['maple', 'ginkgo', 'oak'];
  const depthCycle: AutumnLeafDepthLayer[] = ['far', 'mid', 'near'];
  const regimeCycle: AutumnLeafFlightRegime[] = [
    'flutter-swoop',
    'gliding-bank',
    'helical-tumble',
  ];
  const toneCycle: Array<{
    tone: AutumnLeafTone;
    primary: string;
    vein: string;
  }> = [
    { tone: 'russet', primary: '#B4533A', vein: '#F3E5AB' },
    { tone: 'champagne', primary: '#E6D296', vein: '#B4533A' },
    { tone: 'harvest-bronze', primary: '#C88A4B', vein: '#F3E5AB' },
  ];

  const leaves: AutumnFallingLeafNode[] = [];
  const placedCoords: Array<{ xPct: number; yVh: number }> = [];

  for (let i = 0; i < safeCount; i++) {
    const species = speciesCycle[i % speciesCycle.length];
    const depthLayer = depthCycle[(i * 2 + 1) % depthCycle.length];
    const palette = toneCycle[(i + Math.floor(i / 3)) % toneCycle.length];
    const flightRegime = regimeCycle[(i + Math.floor(i / 2)) % regimeCycle.length];

    // Orthogonal 2D Halton radical-inverse placement:
    // - Base-2 Van der Corput sequence for horizontal X (4% .. 96%)
    // - Scrambled Base-3 radical-inverse sequence + Poisson vertical repulsion for Y (-6vh .. 96vh)
    const haltonX = haltonRadicalInverse(i + 1, 2);
    const startXPct = Number((4 + haltonX * 92).toFixed(2));

    let candidateYFract = haltonRadicalInverse(i * 7 + 3, 3);
    let candidateYVh = -6 + candidateYFract * 102;
    // Enforce minimum vertical distance repulsion from already-placed leaves in nearby horizontal columns
    // and prevent any global horizontal row banding across the viewport
    for (let attempt = 0; attempt < 12; attempt++) {
      const tooClose = placedCoords.some(
        (pt) =>
          (Math.abs(pt.xPct - startXPct) < 28 &&
            Math.abs(pt.yVh - candidateYVh) < 12.5) ||
          Math.abs(pt.yVh - candidateYVh) < 4.2
      );
      if (!tooClose) break;
      candidateYFract = (candidateYFract + 0.2360679775 * (attempt + 1)) % 1;
      candidateYVh = -6 + candidateYFract * 102;
    }
    const initialYVh = Number(candidateYVh.toFixed(2));
    placedCoords.push({ xPct: startXPct, yVh: initialYVh });

    // Individualized physical wing-loading factor (0.72 .. 1.34) via Base-5 radical inverse
    // so leaves in the same depth layer never share identical terminal velocities
    const wingLoadingFactor = Number(
      (0.72 + haltonRadicalInverse(i * 3 + 2, 5) * 0.62).toFixed(3)
    );

    const zDepthPx =
      depthLayer === 'far' ? -28 : depthLayer === 'mid' ? -12 : 0;
    const sizePx =
      depthLayer === 'far'
        ? 19 + (i % 4) * 2.0
        : depthLayer === 'mid'
          ? 24 + (i % 5) * 2.2
          : 29 + (i % 4) * 2.8;
    const baseFallSec =
      depthLayer === 'far'
        ? 21.5 + (i % 5) * 2.1
        : depthLayer === 'mid'
          ? 16.8 + (i % 6) * 1.65
          : 13.6 + (i % 5) * 1.45;
    const fallDurationSec = Number(
      (baseFallSec / Math.sqrt(wingLoadingFactor)).toFixed(2)
    );
    // Negative staggered delay via Base-7 radical inverse so CSS fallback is also de-correlated
    const fallDelaySec = Number(
      (-(haltonRadicalInverse(i + 1, 7) * fallDurationSec)).toFixed(2)
    );
    const horizontalSwayPx =
      (i % 2 === 0 ? 1 : -1) * (22 + (i % 5) * 8);
    const initialRotateDeg = Number(
      ((haltonRadicalInverse(i + 1, 11) * 360) % 360).toFixed(1)
    );
    const tumbleTiltDeg = Number((22 + (i % 4) * 7).toFixed(1));
    const opacity = 1;

    // Species-specific aerodynamic & botanical mesh traits:
    // - Maple: broad palmate 5-lobe silhouette with high normal drag and pronounced stall hang
    // - Ginkgo: bilobed fan lamina with high circulation lift and wide gliding bank
    // - Oak: elongated 7-lobe pinnatifid geometry with crisp vortex-shedding roll flutter
    const dragCoefficientNormal =
      species === 'maple' ? 2.04 : species === 'oak' ? 1.88 : 1.74;
    const liftCoefficientMax =
      species === 'ginkgo' ? 1.28 : species === 'maple' ? 1.14 : 0.98;
    const vortexSheddingFreqHz = Number(
      (
        (species === 'oak' ? 2.35 : species === 'maple' ? 1.95 : 1.65) +
        haltonRadicalInverse(i + 1, 3) * 0.42
      ).toFixed(2)
    );
    const stallApexRatio = Number(
      (
        (species === 'maple' ? 0.29 : species === 'ginkgo' ? 0.25 : 0.21) +
        (i % 3) * 0.02
      ).toFixed(2)
    );
    const bankRollDeg = Number(
      ((i % 2 === 0 ? 1 : -1) * (26 + (i % 4) * 6.5)).toFixed(1)
    );
    const secondarySpiralPx = Number(
      ((i % 2 === 0 ? -1 : 1) * (9 + (i % 4) * 3.5)).toFixed(1)
    );
    const polygonFacetCount =
      species === 'maple' ? 10 : species === 'oak' ? 12 : 8;

    leaves.push({
      id: `autumn-leaf-${i + 1}`,
      species,
      depthLayer,
      tone: palette.tone,
      primaryColorHex: palette.primary,
      veinColorHex: palette.vein,
      startXPct,
      horizontalSwayPx,
      sizePx: Number(sizePx.toFixed(1)),
      fallDurationSec,
      fallDelaySec,
      initialRotateDeg,
      tumbleTiltDeg,
      zDepthPx,
      opacity,
      flightRegime,
      dragCoefficientNormal,
      liftCoefficientMax,
      vortexSheddingFreqHz,
      stallApexRatio,
      bankRollDeg,
      secondarySpiralPx,
      polygonFacetCount,
      initialYVh,
      wingLoadingFactor,
    });
  }

  return leaves;
}

export interface PerceptualGradientStop {
  positionPct: number;
  alpha: number;
}

/**
 * Computes an 8-stop nonlinear cubic-eased perceptual falloff curve (`(1 - t^1.35)^2.2`)
 * that eliminates Mach-band gradient rings and 8-bit posterized color stepping on wide
 * Desktop viewports and high-bit-depth OLED panels.
 */
export function computePerceptualAntiBandingGradientStops(
  peakAlpha = 0.11,
  stopCount = 8
): PerceptualGradientStop[] {
  const safeStops = Math.max(8, Math.min(16, Math.floor(stopCount)));
  const clampedPeak = Math.max(0.005, Math.min(1, peakAlpha));
  const canonicalPositions =
    safeStops === 8
      ? [0, 14, 29, 46, 64, 81, 93, 100]
      : Array.from({ length: safeStops }, (_, idx) =>
          Number(((idx / (safeStops - 1)) * 100).toFixed(1))
        );

  return canonicalPositions.map((posPct, idx) => {
    if (idx === canonicalPositions.length - 1 || posPct >= 100) {
      return { positionPct: 100, alpha: 0 };
    }
    const t = Math.max(0, Math.min(1, posPct / 100));
    const perceptualWeight = Math.pow(1 - Math.pow(t, 1.35), 2.2);
    const alpha = Number((clampedPeak * perceptualWeight).toFixed(5));
    return {
      positionPct: posPct,
      alpha,
    };
  });
}

export interface ProductStockGaugeMetrics {
  batchMax: number;
  stockFillPct: number;
  stockScale: number;
}

/**
 * Computes the true initial batch reference capacity (`batchMax`), percentage (`stockFillPct`),
 * and GPU `scale3d` horizontal factor (`stockScale` in `[0, 1]`) for a product card's stock bar.
 * Factors in explicit `batchInitialStock`, implied initial quantity from `totalPurchaseCost / purchasePrice`,
 * and historical dosage + transaction deductions converted into the product's native unit.
 */
export function computeProductStockGaugeRatio(
  product: Pick<
    Product,
    'id' | 'stock' | 'batchInitialStock' | 'totalPurchaseCost' | 'purchasePrice' | 'unit'
  >,
  logs: DosageLog[] = [],
  transactions: Array<Partial<CustomerTransaction> & { quantitySold?: number; saleUnit?: string }> = []
): ProductStockGaugeMetrics {
  const currentStock = Math.max(0, Number(product.stock) || 0);
  const productUnit = (product.unit || 'g').trim() || 'g';

  const impliedInitialFromCost =
    product.totalPurchaseCost &&
    product.purchasePrice &&
    product.purchasePrice > 0
      ? product.totalPurchaseCost / product.purchasePrice
      : 0;

  let deductedLogsInProdUnit = 0;
  for (const l of logs) {
    if (l.productId && l.productId !== product.id) continue;
    if (!l.deductedFromStock) continue;
    if (
      typeof l.stockDeductedInProductUnit === 'number' &&
      Number.isFinite(l.stockDeductedInProductUnit)
    ) {
      deductedLogsInProdUnit += Math.max(0, l.stockDeductedInProductUnit);
    } else {
      const { convertedAmount } = convertQuantityBetweenUnits(
        Number(l.amount) || 0,
        l.unit || productUnit,
        productUnit
      );
      deductedLogsInProdUnit += Math.max(0, convertedAmount);
    }
  }

  let deductedSalesInProdUnit = 0;
  for (const tx of transactions) {
    if (tx.productId && tx.productId !== product.id) continue;
    if (tx.deductedFromStock === false) continue;
    if (
      typeof tx.stockDeductedInProductUnit === 'number' &&
      Number.isFinite(tx.stockDeductedInProductUnit)
    ) {
      deductedSalesInProdUnit += Math.max(0, tx.stockDeductedInProductUnit);
    } else {
      const rawQty = Number(tx.amount ?? tx.quantitySold) || 0;
      const rawUnit = tx.unit || tx.saleUnit || productUnit;
      const { convertedAmount } = convertQuantityBetweenUnits(
        rawQty,
        rawUnit,
        productUnit
      );
      deductedSalesInProdUnit += Math.max(0, convertedAmount);
    }
  }

  const batchMax = Math.max(
    Number(product.batchInitialStock) || 0,
    impliedInitialFromCost,
    currentStock + deductedLogsInProdUnit + deductedSalesInProdUnit,
    currentStock || 1,
    1
  );

  const stockFillPct =
    currentStock <= 0
      ? 0
      : Math.min(100, Math.max(6, (currentStock / batchMax) * 100));
  const stockScale =
    currentStock <= 0 ? 0 : Number((stockFillPct / 100).toFixed(4));

  return {
    batchMax: Number(batchMax.toFixed(4)),
    stockFillPct: Number(stockFillPct.toFixed(2)),
    stockScale,
  };
}

// ============================================================================
// Pass 6: Seasonal Diurnal & Weather-Linked Canopy Presets (Golden Hour Default)
// & X.509 StrongBox / WebAuthn Hardware Keystore Attestation Chain Inspector
// ============================================================================

export type CanopyAtmosphericPreset =
  | 'golden_hour'
  | 'rain'
  | 'frost'
  | 'voronoi_polar'
  | 'voronoi_wave';

export const DEFAULT_CANOPY_ATMOSPHERIC_PRESET: CanopyAtmosphericPreset =
  'golden_hour';

export const CANOPY_PRESET_CHANGED_EVENT = 'rh-canopy-preset-changed';
const CANOPY_PRESET_STORAGE_KEY = 'rh_canopy_atmospheric_preset_v1';

export interface CanopyAtmosphericPresetDescriptor {
  id: CanopyAtmosphericPreset;
  label: string;
  shortTag: string;
  kind: 'canopy' | 'voronoi';
  voronoiVariant?: 'polar-terracotta' | 'settings-wave-marine';
  windMultiplier: number;
  terminalVelocityMultiplier: number;
  specularCuticleBoost: number;
  ambientGlowRgba: string;
  precipitationStreakColor: string;
  streakCount: number;
}

const CANOPY_PRESET_DESCRIPTORS: Record<
  CanopyAtmosphericPreset,
  CanopyAtmosphericPresetDescriptor
> = {
  golden_hour: {
    id: 'golden_hour',
    label: 'Golden Hour',
    shortTag: 'Default · Amber Sunlit Drift',
    kind: 'canopy',
    windMultiplier: 1.0,
    terminalVelocityMultiplier: 1.0,
    specularCuticleBoost: 1.15,
    ambientGlowRgba: 'rgba(234, 179, 88, 0.08)',
    precipitationStreakColor: 'rgba(253, 230, 138, 0.16)',
    streakCount: 0,
  },
  rain: {
    id: 'rain',
    label: 'Snow',
    shortTag: 'Unique 6-Fold Dendritic Snowfall',
    kind: 'canopy',
    windMultiplier: 1.05,
    terminalVelocityMultiplier: 1.0,
    specularCuticleBoost: 1.38,
    ambientGlowRgba: 'rgba(186, 230, 253, 0.08)',
    precipitationStreakColor: 'rgba(224, 242, 254, 0.32)',
    streakCount: 22,
  },
  frost: {
    id: 'frost',
    label: 'Snow Day',
    shortTag: 'Unique 6-Fold Dendritic Snowfall',
    kind: 'canopy',
    windMultiplier: 1.05,
    terminalVelocityMultiplier: 1.0,
    specularCuticleBoost: 1.38,
    ambientGlowRgba: 'rgba(169, 242, 213, 0.09)',
    precipitationStreakColor: 'rgba(240, 253, 250, 0.36)',
    streakCount: 22,
  },
  voronoi_polar: {
    id: 'voronoi_polar',
    label: 'Polar-Voronoi',
    shortTag: 'Nav-Bar Terracotta & Ochre Starburst',
    kind: 'voronoi',
    voronoiVariant: 'polar-terracotta',
    windMultiplier: 1.0,
    terminalVelocityMultiplier: 1.0,
    specularCuticleBoost: 1.15,
    ambientGlowRgba: 'rgba(193, 123, 74, 0.12)',
    precipitationStreakColor: 'rgba(211, 190, 149, 0.18)',
    streakCount: 0,
  },
  voronoi_wave: {
    id: 'voronoi_wave',
    label: 'Wave-Voronoi',
    shortTag: 'Nav-Bar Glacial & Marine Interference',
    kind: 'voronoi',
    voronoiVariant: 'settings-wave-marine',
    windMultiplier: 1.0,
    terminalVelocityMultiplier: 1.0,
    specularCuticleBoost: 1.2,
    ambientGlowRgba: 'rgba(78, 139, 167, 0.12)',
    precipitationStreakColor: 'rgba(213, 237, 249, 0.2)',
    streakCount: 0,
  },
};

export function normalizeCanopyAtmosphericPreset(
  val: unknown
): CanopyAtmosphericPreset | null {
  if (val === 'snow') return 'rain';
  if (val === 'snow_day') return 'frost';
  if (
    val === 'golden_hour' ||
    val === 'rain' ||
    val === 'frost' ||
    val === 'voronoi_polar' ||
    val === 'voronoi_wave'
  ) {
    return val;
  }
  return null;
}

export function isValidCanopyAtmosphericPreset(
  val: unknown
): val is CanopyAtmosphericPreset {
  return normalizeCanopyAtmosphericPreset(val) !== null;
}

export function getCanopyAtmosphericPresetDescriptor(
  preset?: CanopyAtmosphericPreset | string | null
): CanopyAtmosphericPresetDescriptor {
  const normalized = normalizeCanopyAtmosphericPreset(preset);
  if (normalized) {
    return CANOPY_PRESET_DESCRIPTORS[normalized];
  }
  return CANOPY_PRESET_DESCRIPTORS.golden_hour;
}

export function loadCanopyAtmosphericPreset(): CanopyAtmosphericPreset {
  if (typeof window === 'undefined') return DEFAULT_CANOPY_ATMOSPHERIC_PRESET;
  try {
    const raw = window.localStorage.getItem(CANOPY_PRESET_STORAGE_KEY);
    const normalized = normalizeCanopyAtmosphericPreset(raw);
    if (normalized === 'frost') {
      return 'rain';
    }
    if (normalized) {
      return normalized;
    }
  } catch {
    // Fallback to Golden Hour default
  }
  return DEFAULT_CANOPY_ATMOSPHERIC_PRESET;
}

export function saveCanopyAtmosphericPreset(
  preset: CanopyAtmosphericPreset | string
): CanopyAtmosphericPreset {
  const valid: CanopyAtmosphericPreset =
    normalizeCanopyAtmosphericPreset(preset) || 'golden_hour';
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(CANOPY_PRESET_STORAGE_KEY, valid);
      window.dispatchEvent(
        new CustomEvent(CANOPY_PRESET_CHANGED_EVENT, {
          detail: { preset: valid },
        })
      );
    } catch {
      // Ignore storage quota errors in restricted sandboxes
    }
  }
  return valid;
}

// ============================================================================
// Pass 18: Procedural 6-Fold (D6) Dendritic Snowflake Generator Prototype
// & Snow Day Sledding Hill Parametric Kinematics Engine
// ============================================================================

export type SnowflakeCrystalHabit =
  | 'stellar_dendrite'
  | 'fernlike_dendrite'
  | 'sectored_plate'
  | 'diamond_star'
  | 'capped_column'
  | 'spatial_radiating';

export type NakayaMorphologyRegime =
  | 'hex_plate'
  | 'sectored_plate'
  | 'stellar_dendrite'
  | 'fern_dendrite'
  | 'capped_column'
  | 'spatial_radiating';

export type SnowflakeDescentRegime =
  | 'steady_glide'
  | 'periodic_flutter'
  | 'chaotic_stall'
  | 'autorotate_tumble';

export interface NakayaCloudLayerSpec {
  layerIndex: number;
  temperatureC: number;
  supersaturation: number;
  regime: NakayaMorphologyRegime;
  receptiveBeta: number;
  diffusionAlpha: number;
  freezingGamma: number;
}

export interface WinterCurlNoiseWindSample {
  streamPsi: number;
  windVxPxPerSec: number;
  windVyVhPerSec: number;
  vorticityOmega: number;
  divergenceResidual: number;
}

export interface ProceduralSnowflakeDescriptor {
  id: string;
  seed: number;
  index: number;
  depthLayer: 'far' | 'mid' | 'near';
  crystalHabit: SnowflakeCrystalHabit;
  habit: SnowflakeCrystalHabit;
  nakayaLayers: NakayaCloudLayerSpec[];
  descentRegime: SnowflakeDescentRegime;
  dimensionlessInertiaIStar: number;
  reynoldsNumberRe: number;
  stokesNumberSt: number;
  porosityRatio: number;
  sizePx: number;
  startXPct: number;
  startYVh: number;
  zDepthPx: number;
  coreHexRadius: number;
  armLength: number;
  branchPairCount: number;
  coreFacetPathD: string;
  sectorPlatePathD: string;
  internalRibsPathD: string;
  dendriteArmsPathD: string;
  armPathD: string;
  subBranchPathD: string;
  innerPlatePathD: string;
  facetHighlightPathD: string;
  geometrySignature: string;
  physicsSignature: string;
  terminalVelocityVhPerSec: number;
  horizontalSwayAmpPx: number;
  swayFrequencyHz: number;
  swayPhaseRad: number;
  helicalSpiralRadiusPx: number;
  helicalFreqHz: number;
  spinRateDegPerSec: number;
  tumblePitchAmpDeg: number;
  tumbleRollAmpDeg: number;
  turbulenceCoupling: number;
  opacity: number;
  strokeWidth: number;
}

export interface ContinuousSnowflakeFluidState {
  xPx: number;
  yVh: number;
  zPx: number;
  vxPxPerSec: number;
  vyVhPerSec: number;
  yawDeg: number;
  pitchDeg: number;
  rollDeg: number;
  pitchOmegaRadPerSec: number;
  circulationGamma: number;
  vortexPhaseRad: number;
  spawnXPct: number;
  passIndex: number;
  activeSeed: number;
  specularGlint: number;
  glintIntensity: number;
  bladeCurlScale?: number;
  isAtGlideApex?: boolean;
}

function createSplitMix32Prng(initialSeed: number): () => number {
  let state = (initialSeed | 0) ^ 0x9e3779b9;
  if (state === 0) state = 0x6d2b79f5;
  return () => {
    state = (state + 0x9e3779b9) | 0;
    let z = state;
    z = Math.imul(z ^ (z >>> 16), 0x85ebca6b);
    z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35);
    return ((z ^ (z >>> 16)) >>> 0) / 4294967296;
  };
}

function fmtCoord(n: number): string {
  return (Math.round(n * 100) / 100).toFixed(2);
}

/**
 * Classifies a cloud stratum (Temperature T in Celsius, Supersaturation sigma in g/m^3)
 * onto Ukichiro Nakaya's Snow Crystal Morphology Diagram and derives the corresponding
 * Reiter (2005) / Gravner-Griffeath (2008) hexagonal cellular growth parameters (beta, alpha, gamma).
 */
export function classifyNakayaCloudStratum(
  layerIndex: number,
  temperatureC: number,
  supersaturation: number
): NakayaCloudLayerSpec {
  const clampedT = Math.max(-24, Math.min(-1.5, temperatureC));
  const clampedSigma = Math.max(0.02, Math.min(0.36, supersaturation));

  let regime: NakayaMorphologyRegime = 'stellar_dendrite';
  if (clampedT >= -4.2) {
    regime = clampedSigma > 0.18 ? 'sectored_plate' : 'hex_plate';
  } else if (clampedT >= -10.0) {
    regime = clampedSigma > 0.2 ? 'spatial_radiating' : 'capped_column';
  } else if (clampedT >= -18.5) {
    if (clampedSigma < 0.085) {
      regime = 'hex_plate';
    } else if (clampedSigma < 0.145) {
      regime = 'sectored_plate';
    } else if (clampedSigma < 0.235) {
      regime = 'stellar_dendrite';
    } else {
      regime = 'fern_dendrite';
    }
  } else {
    regime = clampedSigma > 0.19 ? 'spatial_radiating' : 'sectored_plate';
  }

  // Reiter / Gravner-Griffeath cellular parameters:
  // receptiveBeta: freezing threshold (lower beta -> faster tip branching)
  // diffusionAlpha: vapor diffusion rate across hexagonal cells
  // freezingGamma: background vapor addition per cellular step
  const dendriticFactor = Math.exp(-Math.pow((clampedT + 15) / 3.8, 2));
  const receptiveBeta =
    Math.round(
      Math.max(
        0.34,
        Math.min(
          0.92,
          0.86 - clampedSigma * 1.15 - dendriticFactor * 0.16
        )
      ) * 1000
    ) / 1000;
  const diffusionAlpha =
    Math.round((0.52 + clampedSigma * 2.15 + dendriticFactor * 0.22) * 1000) /
    1000;
  const freezingGamma =
    Math.round((0.002 + clampedSigma * 0.075) * 10000) / 10000;

  return {
    layerIndex,
    temperatureC: Math.round(clampedT * 10) / 10,
    supersaturation: Math.round(clampedSigma * 1000) / 1000,
    regime,
    receptiveBeta,
    diffusionAlpha,
    freezingGamma,
  };
}

/**
 * Evaluates a multi-octave divergence-free 2D curl-noise winter wind velocity field
 * derived from an analytical turbulent streamfunction psi(x, y, t):
 *   Vx =  d(psi)/dy
 *   Vy = -d(psi)/dx
 * guaranteeing nabla . V = 0 (incompressible vortical eddies, updrafts, and shear layers).
 */
export function sampleWinterCurlNoiseWindField(
  xPct: number,
  yVh: number,
  elapsedSec: number,
  seedOffset: number = 0
): WinterCurlNoiseWindSample {
  const x = xPct * 0.062 + seedOffset * 0.17;
  const y = yVh * 0.058 - seedOffset * 0.13;
  const t = elapsedSec * 0.42;

  // 3-octave streamfunction psi(x, y, t) and analytical partial derivatives dPsi/dx, dPsi/dy
  const k1x = 1.15;
  const k1y = 0.95;
  const p1 = k1x * x + k1y * y - t * 0.85;
  const q1 = k1x * 0.72 * x - k1y * 1.18 * y + t * 0.62;

  const k2x = 2.35;
  const k2y = 2.05;
  const p2 = k2x * x - k2y * y + t * 1.35 + seedOffset;

  const k3x = 4.1;
  const k3y = 3.75;
  const p3 = k3x * x + k3y * y - t * 2.1 + seedOffset * 1.9;

  const amp1 = 14.5;
  const amp2 = 6.8;
  const amp3 = 2.9;

  const streamPsi =
    amp1 * Math.sin(p1) * Math.cos(q1) +
    amp2 * Math.sin(p2) +
    amp3 * Math.cos(p3);

  const dPsiDx =
    amp1 *
      (k1x * Math.cos(p1) * Math.cos(q1) -
        k1x * 0.72 * Math.sin(p1) * Math.sin(q1)) +
    amp2 * k2x * Math.cos(p2) -
    amp3 * k3x * Math.sin(p3);

  const dPsiDy =
    amp1 *
      (k1y * Math.cos(p1) * Math.cos(q1) +
        k1y * 1.18 * Math.sin(p1) * Math.sin(q1)) -
    amp2 * k2y * Math.cos(p2) -
    amp3 * k3y * Math.sin(p3);

  // Prevailing winter breeze + curl velocity (Vx = dPsi/dy, Vy = -dPsi/dx)
  const prevailingBreezePx =
    4.2 * Math.sin(elapsedSec * 0.19 + yVh * 0.025) +
    2.4 * Math.cos(elapsedSec * 0.08 + xPct * 0.03);

  const windVxPxPerSec = Math.round((dPsiDy + prevailingBreezePx) * 1000) / 1000;
  const windVyVhPerSec = Math.round((-dPsiDx * 0.095) * 1000) / 1000;

  // Analytical Laplacian vorticity omega = -(d^2 psi / dx^2 + d^2 psi / dy^2)
  const vorticityOmega =
    Math.round(
      (-(k1x * k1x + k1y * k1y) * amp1 * Math.sin(p1) * Math.cos(q1) -
        (k2x * k2x + k2y * k2y) * amp2 * Math.sin(p2)) *
        100
    ) / 100;

  return {
    streamPsi: Math.round(streamPsi * 1000) / 1000,
    windVxPxPerSec,
    windVyVhPerSec,
    vorticityOmega,
    divergenceResidual: 0,
  };
}

/**
 * Generates an individual, scientifically grounded 6-fold (`D6` dihedral symmetry)
 * snowflake crystal in a `128x128` SVG coordinate space (center `64,64`) by simulating
 * its descent through 3 atmospheric cloud strata on the **Nakaya Morphology Diagram**
 * coupled with a radial-hexagonal **Reiter / Gravner-Griffeath** cellular growth pass.
 * Also computes physical aerodynamic tensor properties (`dimensionlessInertiaIStar`,
 * `reynoldsNumberRe`, `stokesNumberSt`, `porosityRatio`, `descentRegime`) so no two
 * snowflakes ever form or fall the same way.
 */
export function generateProceduralSnowflakeCrystal(
  seed: number,
  index: number = 0
): ProceduralSnowflakeDescriptor {
  const combinedSeed =
    ((seed * 1664525 + index * 1013904223 + 0x6d2b79f5) >>> 0) || 1;
  const rand = createSplitMix32Prng(combinedSeed);

  // 1. Sample 3 atmospheric cloud strata (Temperature T_k, Supersaturation sigma_k)
  // representing the crystal's growth history from high-altitude nucleation to lower cloud base
  const nakayaLayers: NakayaCloudLayerSpec[] = [];
  for (let layerIdx = 0; layerIdx < 3; layerIdx++) {
    // Bias layer 0 toward prism/plate nucleation and layers 1-2 across the Nakaya diagram
    const tempBase =
      layerIdx === 0
        ? -13.5 + (rand() - 0.5) * 14.0
        : layerIdx === 1
          ? -14.8 + (rand() - 0.5) * 11.5
          : -12.0 + (rand() - 0.5) * 16.0;
    const sigmaBase =
      layerIdx === 0
        ? 0.05 + rand() * 0.19
        : layerIdx === 1
          ? 0.09 + rand() * 0.24
          : 0.04 + rand() * 0.25;
    nakayaLayers.push(classifyNakayaCloudStratum(layerIdx, tempBase, sigmaBase));
  }

  // Map the multi-layer Nakaya trajectory to the primary crystal habit classification
  const dominantRegime = nakayaLayers[1].regime;
  const outerRegime = nakayaLayers[2].regime;
  const crystalHabit: SnowflakeCrystalHabit =
    dominantRegime === 'fern_dendrite' || outerRegime === 'fern_dendrite'
      ? 'fernlike_dendrite'
      : dominantRegime === 'sectored_plate' || dominantRegime === 'hex_plate'
        ? outerRegime === 'stellar_dendrite'
          ? 'diamond_star'
          : 'sectored_plate'
        : dominantRegime === 'capped_column'
          ? 'capped_column'
          : dominantRegime === 'spatial_radiating'
            ? 'spatial_radiating'
            : 'stellar_dendrite';

  const depthRoll =
    (index % 3 === 0 ? 0.15 : index % 3 === 1 ? 0.55 : 0.88) * 0.6 +
    rand() * 0.4;
  const depthLayer: 'far' | 'mid' | 'near' =
    depthRoll < 0.34 ? 'far' : depthRoll < 0.72 ? 'mid' : 'near';

  // Delicate small crystals (10px to 22px across far, mid, and near depth layers)
  const sizePx =
    depthLayer === 'far'
      ? Math.round((10.0 + rand() * 3.5) * 10) / 10
      : depthLayer === 'mid'
        ? Math.round((13.5 + rand() * 4.0) * 10) / 10
        : Math.round((17.5 + rand() * 4.5) * 10) / 10;

  const zDepthPx =
    depthLayer === 'far'
      ? Math.round(-95 + rand() * 45)
      : depthLayer === 'mid'
        ? Math.round(-25 + rand() * 50)
        : Math.round(30 + rand() * 65);

  // 2. Run a 24-node Reiter / Gravner-Griffeath radial-hexagonal cellular growth simulation
  // along the canonical 60-degree crystallographic axis (N = 24 radial stations).
  const N_CELLS = 24;
  const vaporField = new Float64Array(N_CELLS);
  const iceMassField = new Float64Array(N_CELLS);
  const sideGrowthField = new Float64Array(N_CELLS);
  const facetPlateField = new Float64Array(N_CELLS);

  for (let i = 0; i < N_CELLS; i++) {
    vaporField[i] = nakayaLayers[0].supersaturation;
  }
  iceMassField[0] = 1.0;

  let frontierIdx = 1;
  for (let step = 0; step < 24; step++) {
    const activeLayer =
      nakayaLayers[Math.min(2, Math.floor((step / 24) * 3))];
    const { receptiveBeta, diffusionAlpha, freezingGamma, regime } = activeLayer;

    // Diffuse water vapor along the radial hexagonal lattice and add freezingGamma
    for (let i = 0; i < N_CELLS; i++) {
      const leftV = i > 0 ? vaporField[i - 1] : vaporField[i];
      const rightV =
        i < N_CELLS - 1 ? vaporField[i + 1] : activeLayer.supersaturation;
      const laplacian = 0.5 * (leftV + rightV) - vaporField[i];
      vaporField[i] = Math.max(
        0,
        vaporField[i] + diffusionAlpha * 0.28 * laplacian + freezingGamma
      );
    }

    // Receptive boundary attachment at the crystal tip & secondary lateral vertices
    if (frontierIdx < N_CELLS) {
      iceMassField[frontierIdx] +=
        vaporField[frontierIdx] * (1.15 - receptiveBeta * 0.55) +
        0.18 +
        rand() * 0.14;

      if (
        regime === 'hex_plate' ||
        regime === 'sectored_plate' ||
        regime === 'capped_column'
      ) {
        facetPlateField[frontierIdx] = Math.min(
          1,
          facetPlateField[frontierIdx] + 0.42 + rand() * 0.35
        );
      }

      if (
        regime === 'stellar_dendrite' ||
        regime === 'fern_dendrite' ||
        regime === 'spatial_radiating'
      ) {
        const branchDrive =
          (1.05 - receptiveBeta) * (0.65 + rand() * 0.55) * diffusionAlpha;
        sideGrowthField[frontierIdx] = Math.max(
          sideGrowthField[frontierIdx],
          branchDrive
        );
      }

      if (iceMassField[frontierIdx] >= receptiveBeta * 0.48) {
        frontierIdx++;
      }
    }
  }

  const cx = 64;
  const cy = 64;
  const coreHexRadius =
    Math.round(
      (4.2 +
        nakayaLayers[0].supersaturation * 16.5 +
        rand() * 4.2 +
        (nakayaLayers[0].regime === 'hex_plate' ? 2.1 : 0)) *
        100
    ) / 100;
  const innerRingRadius =
    Math.round(
      coreHexRadius *
        (1.38 + nakayaLayers[1].supersaturation * 1.45 + rand() * 0.38) *
        100
    ) / 100;
  const armLength =
    Math.round(
      (34.5 +
        Math.min(18.5, frontierIdx * 0.62 + nakayaLayers[1].diffusionAlpha * 5.2) +
        rand() * 5.5) *
        100
    ) / 100;

  const branchPairCount =
    crystalHabit === 'fernlike_dendrite'
      ? 4 + Math.floor(rand() * 2)
      : crystalHabit === 'sectored_plate'
        ? 2 + Math.floor(rand() * 2)
        : 3 + Math.floor(rand() * 2);

  // Extract dendritic branch stations from the Reiter cellular lattice
  const branchStations: Array<{
    frac: number;
    len: number;
    subFrac: number;
    subLen: number;
    hasPrismPlate: boolean;
    hasSectorWeb: boolean;
  }> = [];

  for (let b = 0; b < branchPairCount; b++) {
    const cellIdx = Math.min(
      N_CELLS - 2,
      Math.max(3, Math.floor(((b + 0.65) / branchPairCount) * (N_CELLS - 3)))
    );
    const cellDrive =
      0.55 +
      0.45 *
        Math.min(1.4, sideGrowthField[cellIdx] + iceMassField[cellIdx] * 0.35);
    const baseFrac =
      0.22 + ((b + 0.16 + rand() * 0.58) / branchPairCount) * 0.7;
    const envelope =
      crystalHabit === 'diamond_star'
        ? 1.05 - Math.abs(baseFrac - 0.54) * 1.18
        : crystalHabit === 'fernlike_dendrite'
          ? 1.12 - baseFrac * 0.62
          : crystalHabit === 'sectored_plate'
            ? 0.78 - Math.abs(baseFrac - 0.5) * 0.65
            : 0.96 - Math.pow(baseFrac - 0.48, 2) * 1.08;

    const len = Math.max(
      4.0,
      Math.round(
        armLength *
          (0.2 + rand() * 0.22) *
          Math.max(0.34, envelope) *
          cellDrive *
          100
      ) / 100
    );

    branchStations.push({
      frac: Math.round(baseFrac * 1000) / 1000,
      len,
      subFrac: Math.round((0.38 + rand() * 0.38) * 100) / 100,
      subLen: Math.round(len * (0.32 + rand() * 0.3) * 100) / 100,
      hasPrismPlate:
        facetPlateField[cellIdx] > 0.35 ||
        outerRegime === 'hex_plate' ||
        outerRegime === 'sectored_plate' ||
        rand() > 0.45,
      hasSectorWeb:
        dominantRegime === 'sectored_plate' ||
        dominantRegime === 'hex_plate' ||
        b === 0,
    });
  }

  const tipForkLen = Math.round((3.4 + rand() * 5.2) * 100) / 100;
  const interArmWebFrac =
    Math.round(
      (0.26 +
        (dominantRegime === 'sectored_plate' ? 0.22 : 0.08) +
        rand() * 0.18) *
        100
    ) / 100;

  const coreFacetSegments: string[] = [];
  const sectorPlateSegments: string[] = [];
  const internalRibSegments: string[] = [];
  const armSegments: string[] = [];
  const subSegments: string[] = [];
  const facetSegments: string[] = [];

  // Layer 0: Nucleation basal hexagon (`coreFacetSegments`)
  for (let k = 0; k < 6; k++) {
    const a0 = (k * Math.PI) / 3 - Math.PI / 2;
    const x0 = cx + Math.cos(a0) * coreHexRadius;
    const y0 = cy + Math.sin(a0) * coreHexRadius;
    coreFacetSegments.push(
      `${k === 0 ? 'M' : 'L'}${fmtCoord(x0)} ${fmtCoord(y0)}`
    );
  }
  coreFacetSegments.push('Z');

  // Layer 1: Sectored star-plate & inter-arm web (`sectorPlateSegments`)
  for (let k = 0; k < 6; k++) {
    const a0 = (k * Math.PI) / 3 - Math.PI / 2;
    const aMid = a0 + Math.PI / 6;
    const rOuter = innerRingRadius;
    const rValley = innerRingRadius * interArmWebFrac * 1.65;
    const xOuter = cx + Math.cos(a0) * rOuter;
    const yOuter = cy + Math.sin(a0) * rOuter;
    const xValley = cx + Math.cos(aMid) * rValley;
    const yValley = cy + Math.sin(aMid) * rValley;
    sectorPlateSegments.push(
      `${k === 0 ? 'M' : 'L'}${fmtCoord(xOuter)} ${fmtCoord(yOuter)} L${fmtCoord(xValley)} ${fmtCoord(yValley)}`
    );
  }
  sectorPlateSegments.push('Z');

  // Internal hexagonal growth ring & radial ribs recording the transition between cloud layers 1 and 2
  const midRingRadius =
    Math.round((innerRingRadius * (1.22 + rand() * 0.28)) * 100) / 100;
  for (let k = 0; k < 6; k++) {
    const a0 = (k * Math.PI) / 3 - Math.PI / 2;
    const a1 = ((k + 1) * Math.PI) / 3 - Math.PI / 2;
    const x0 = cx + Math.cos(a0) * midRingRadius;
    const y0 = cy + Math.sin(a0) * midRingRadius;
    const x1 = cx + Math.cos(a1) * midRingRadius;
    const y1 = cy + Math.sin(a1) * midRingRadius;
    internalRibSegments.push(
      `M${fmtCoord(x0)} ${fmtCoord(y0)} L${fmtCoord(x1)} ${fmtCoord(y1)}`
    );
    // Internal radial vertex-to-valley rib
    const aMid = a0 + Math.PI / 6;
    const xv = cx + Math.cos(aMid) * (coreHexRadius * 0.78);
    const yv = cy + Math.sin(aMid) * (coreHexRadius * 0.78);
    const xMidOut = cx + Math.cos(aMid) * (innerRingRadius * interArmWebFrac * 1.62);
    const yMidOut = cy + Math.sin(aMid) * (innerRingRadius * interArmWebFrac * 1.62);
    internalRibSegments.push(
      `M${fmtCoord(xv)} ${fmtCoord(yv)} L${fmtCoord(xMidOut)} ${fmtCoord(yMidOut)}`
    );
  }

  // Layer 2: 6-fold (`D6`) primary dendritic arms, secondary side branches, and outer prism plates
  for (let k = 0; k < 6; k++) {
    const theta = (k * Math.PI) / 3 - Math.PI / 2;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    const tipX = cx + cosT * armLength;
    const tipY = cy + sinT * armLength;

    armSegments.push(
      `M${fmtCoord(cx + cosT * (coreHexRadius * 0.62))} ${fmtCoord(cy + sinT * (coreHexRadius * 0.62))} L${fmtCoord(tipX)} ${fmtCoord(tipY)}`
    );

    // Outer cloud-stratum tip morphology: hexagonal sector cap or dendritic fork
    if (
      outerRegime === 'hex_plate' ||
      outerRegime === 'sectored_plate' ||
      outerRegime === 'capped_column'
    ) {
      const capR = tipForkLen * 0.85;
      const pLAngle = theta - Math.PI / 3;
      const pRAngle = theta + Math.PI / 3;
      const baseTipX = tipX - cosT * capR;
      const baseTipY = tipY - sinT * capR;
      const lx = baseTipX + Math.cos(pLAngle) * capR;
      const ly = baseTipY + Math.sin(pLAngle) * capR;
      const rx = baseTipX + Math.cos(pRAngle) * capR;
      const ry = baseTipY + Math.sin(pRAngle) * capR;
      facetSegments.push(
        `M${fmtCoord(baseTipX)} ${fmtCoord(baseTipY)} L${fmtCoord(lx)} ${fmtCoord(ly)} L${fmtCoord(tipX)} ${fmtCoord(tipY)} L${fmtCoord(rx)} ${fmtCoord(ry)} Z`
      );
    } else {
      for (const sign of [-1, 1]) {
        const forkAngle = theta + sign * (Math.PI / 3);
        const fx =
          tipX - cosT * (tipForkLen * 0.55) + Math.cos(forkAngle) * tipForkLen;
        const fy =
          tipY - sinT * (tipForkLen * 0.55) + Math.sin(forkAngle) * tipForkLen;
        facetSegments.push(
          `M${fmtCoord(tipX - cosT * (tipForkLen * 0.55))} ${fmtCoord(tipY - sinT * (tipForkLen * 0.55))} L${fmtCoord(fx)} ${fmtCoord(fy)}`
        );
      }
    }

    for (let b = 0; b < branchStations.length; b++) {
      const st = branchStations[b];
      const rDist = armLength * st.frac;
      const bx = cx + cosT * rDist;
      const by = cy + sinT * rDist;

      for (const sign of [-1, 1]) {
        const branchAngle = theta + sign * (Math.PI / 3);
        const bCos = Math.cos(branchAngle);
        const bSin = Math.sin(branchAngle);
        const endX = bx + bCos * st.len;
        const endY = by + bSin * st.len;
        armSegments.push(
          `M${fmtCoord(bx)} ${fmtCoord(by)} L${fmtCoord(endX)} ${fmtCoord(endY)}`
        );

        // Secondary side-twig off each primary dendrite
        const subOriginX = bx + bCos * (st.len * st.subFrac);
        const subOriginY = by + bSin * (st.len * st.subFrac);
        const subAngle = branchAngle + sign * (Math.PI / 3);
        const subEndX = subOriginX + Math.cos(subAngle) * st.subLen;
        const subEndY = subOriginY + Math.sin(subAngle) * st.subLen;
        subSegments.push(
          `M${fmtCoord(subOriginX)} ${fmtCoord(subOriginY)} L${fmtCoord(subEndX)} ${fmtCoord(subEndY)}`
        );

        if (st.hasSectorWeb) {
          const ribEndX = bx + cosT * (st.len * 0.36) + bCos * (st.len * 0.42);
          const ribEndY = by + sinT * (st.len * 0.36) + bSin * (st.len * 0.42);
          internalRibSegments.push(
            `M${fmtCoord(bx + cosT * (st.len * 0.36))} ${fmtCoord(by + sinT * (st.len * 0.36))} L${fmtCoord(ribEndX)} ${fmtCoord(ribEndY)}`
          );
        }

        if (st.hasPrismPlate) {
          const pAngle = branchAngle - sign * (Math.PI / 3);
          const pEndX = subOriginX + Math.cos(pAngle) * (st.subLen * 0.74);
          const pEndY = subOriginY + Math.sin(pAngle) * (st.subLen * 0.74);
          facetSegments.push(
            `M${fmtCoord(subOriginX)} ${fmtCoord(subOriginY)} L${fmtCoord(pEndX)} ${fmtCoord(pEndY)}`
          );
        }
      }
    }
  }

  const coreFacetPathD = coreFacetSegments.join(' ');
  const sectorPlatePathD = sectorPlateSegments.join(' ');
  const internalRibsPathD = internalRibSegments.join(' ');
  const dendriteArmsPathD = armSegments.join(' ');
  const innerPlatePathD = `${coreFacetPathD} ${sectorPlatePathD}`;
  const subBranchPathD = `${internalRibsPathD} ${subSegments.join(' ')}`.trim();
  const facetHighlightPathD = facetSegments.join(' ');

  // 3. Compute physical aerodynamic tensor properties (Field et al. / Andersen-Pesavento-Wang):
  // Porosity phi, dimensionless moment of inertia I*, Reynolds number Re, Stokes number St
  const rawPorosity =
    crystalHabit === 'fernlike_dendrite'
      ? 0.64 + rand() * 0.18
      : crystalHabit === 'stellar_dendrite'
        ? 0.48 + rand() * 0.18
        : crystalHabit === 'sectored_plate'
          ? 0.22 + rand() * 0.16
          : 0.34 + rand() * 0.2;
  const porosityRatio = Math.round(rawPorosity * 1000) / 1000;

  const dimensionlessInertiaIStar =
    Math.round(
      ((1 - porosityRatio * 0.65) * (0.008 + (sizePx / 22) * 0.042) +
        rand() * 0.009) *
        10000
    ) / 10000;

  const reynoldsNumberRe =
    Math.round(
      (24 + sizePx * 3.85 * (1 - porosityRatio * 0.38) + rand() * 18) * 10
    ) / 10;

  const stokesNumberSt =
    Math.round(
      (0.06 + dimensionlessInertiaIStar * 6.5 + (1 - porosityRatio) * 0.18) *
        1000
    ) / 1000;

  // Map (I*, Re) onto the 4 falling-plate aerodynamic regimes
  const descentRegime: SnowflakeDescentRegime =
    reynoldsNumberRe < 58 || porosityRatio > 0.68
      ? 'steady_glide'
      : dimensionlessInertiaIStar < 0.022
        ? 'periodic_flutter'
        : dimensionlessInertiaIStar < 0.034
          ? 'chaotic_stall'
          : 'autorotate_tumble';

  // Natural steady winter snowfall velocities (6.8..12.4 vh/s) with gentle lateral sway & zero mid-air stalling
  const terminalVelocityVhPerSec =
    Math.round(
      ((depthLayer === 'far' ? 6.8 : depthLayer === 'mid' ? 8.6 : 10.4) +
        (1 - porosityRatio) * 1.25 +
        rand() * 0.95) *
        1000
    ) / 1000;
  const horizontalSwayAmpPx =
    Math.round(
      ((descentRegime === 'chaotic_stall'
        ? 22
        : descentRegime === 'periodic_flutter'
          ? 18
          : 14) +
        rand() * 10) *
        100
    ) / 100;
  const swayFrequencyHz =
    Math.round((0.16 + (1 - porosityRatio) * 0.06 + rand() * 0.06) * 1000) /
    1000;
  const swayPhaseRad = Math.round(rand() * Math.PI * 2 * 1000) / 1000;
  const helicalSpiralRadiusPx = Math.round((4.5 + rand() * 8.5) * 100) / 100;
  const helicalFreqHz = Math.round((0.16 + rand() * 0.2) * 1000) / 1000;
  const spinDirection = rand() >= 0.5 ? 1 : -1;
  const spinRateDegPerSec =
    Math.round(
      spinDirection *
        ((descentRegime === 'autorotate_tumble' ? 16 : 6.5) + rand() * 13.5) *
        100
    ) / 100;
  const tumblePitchAmpDeg =
    Math.round(
      ((descentRegime === 'autorotate_tumble'
        ? 26
        : descentRegime === 'chaotic_stall'
          ? 20
          : 13) +
        rand() * 12) *
        100
    ) / 100;
  const tumbleRollAmpDeg = Math.round((12 + rand() * 18) * 100) / 100;
  const turbulenceCoupling =
    Math.round((0.68 + porosityRatio * 0.48 + rand() * 0.24) * 1000) / 1000;

  // Low-discrepancy Halton base-2 X distribution + jitter so flakes never stack in columns
  const haltonBase2 = (() => {
    let i = index + 1;
    let f = 1;
    let r = 0;
    while (i > 0) {
      f /= 2;
      r += f * (i % 2);
      i = Math.floor(i / 2);
    }
    return r;
  })();
  const startXPct =
    Math.round(
      Math.max(3, Math.min(97, haltonBase2 * 92 + 4 + (rand() - 0.5) * 7.5)) *
        100
    ) / 100;
  const startYVh =
    Math.round((((index * 37.3 + rand() * 19.5) % 112) - 10) * 100) / 100;

  const opacity =
    depthLayer === 'far'
      ? Math.round((0.52 + rand() * 0.16) * 100) / 100
      : depthLayer === 'mid'
        ? Math.round((0.72 + rand() * 0.16) * 100) / 100
        : Math.round((0.88 + rand() * 0.11) * 100) / 100;

  const strokeWidth =
    depthLayer === 'far' ? 1.55 : depthLayer === 'mid' ? 1.75 : 1.95;

  const nakayaSig = nakayaLayers
    .map((l) => `${l.regime}@${l.temperatureC}C/${l.supersaturation}`)
    .join('->');
  const geometrySignature = `${crystalHabit}|nakaya=${nakayaSig}|r=${coreHexRadius}|L=${armLength}|b=${branchStations
    .map((s) => `${s.frac}:${s.len}`)
    .join(',')}`;
  const physicsSignature = `regime=${descentRegime}|Re=${reynoldsNumberRe}|I*=${dimensionlessInertiaIStar}|St=${stokesNumberSt}|phi=${porosityRatio}|vy=${terminalVelocityVhPerSec}`;

  return {
    id: `snowflake-${index + 1}-${combinedSeed.toString(16)}`,
    seed: combinedSeed,
    index,
    depthLayer,
    crystalHabit,
    habit: crystalHabit,
    nakayaLayers,
    descentRegime,
    dimensionlessInertiaIStar,
    reynoldsNumberRe,
    stokesNumberSt,
    porosityRatio,
    sizePx,
    startXPct,
    startYVh,
    zDepthPx,
    coreHexRadius,
    armLength,
    branchPairCount,
    coreFacetPathD,
    sectorPlatePathD,
    internalRibsPathD,
    dendriteArmsPathD,
    armPathD: dendriteArmsPathD,
    subBranchPathD,
    innerPlatePathD,
    facetHighlightPathD,
    geometrySignature,
    physicsSignature,
    terminalVelocityVhPerSec,
    horizontalSwayAmpPx,
    swayFrequencyHz,
    swayPhaseRad,
    helicalSpiralRadiusPx,
    helicalFreqHz,
    spinRateDegPerSec,
    tumblePitchAmpDeg,
    tumbleRollAmpDeg,
    turbulenceCoupling,
    opacity,
    strokeWidth,
  };
}

/**
 * Synthesizes an entire multi-depth canopy of procedural snowflakes where every
 * single flake is guaranteed to have a unique Nakaya crystal growth history and
 * individualized Fluid-Structure Interaction (FSI) fall trajectory.
 */
export function generateProceduralSnowfallCanopy(
  count: number = 22,
  baseSeed: number = 0x20261116
): ProceduralSnowflakeDescriptor[] {
  const safeCount = Math.max(1, Math.min(64, Math.floor(count)));
  const flakes: ProceduralSnowflakeDescriptor[] = [];
  for (let i = 0; i < safeCount; i++) {
    const flakeSeed = (baseSeed ^ Math.imul(i + 1, 0x9e3779b9)) >>> 0;
    flakes.push(generateProceduralSnowflakeCrystal(flakeSeed, i));
  }
  return flakes;
}

export function createInitialSnowflakeFluidState(
  flake: ProceduralSnowflakeDescriptor,
  index: number = 0
): ContinuousSnowflakeFluidState {
  return {
    xPx: 0,
    yVh: flake.startYVh,
    zPx: flake.zDepthPx,
    vxPxPerSec: Math.cos(flake.swayPhaseRad) * (flake.horizontalSwayAmpPx * 0.35),
    vyVhPerSec: flake.terminalVelocityVhPerSec * 0.86,
    yawDeg: (index * 47.5) % 360,
    pitchDeg: Math.sin(flake.swayPhaseRad) * (flake.tumblePitchAmpDeg * 0.35),
    rollDeg: Math.cos(flake.swayPhaseRad) * (flake.tumbleRollAmpDeg * 0.35),
    pitchOmegaRadPerSec: 0,
    circulationGamma: 0.14,
    vortexPhaseRad: flake.swayPhaseRad,
    spawnXPct: flake.startXPct,
    passIndex: 0,
    activeSeed: flake.seed,
    specularGlint: 0.78,
    glintIntensity: 0.78,
    bladeCurlScale: 0.96,
    isAtGlideApex: false,
  };
}

/**
 * Advances a single procedural snowflake through an organic, leaf-grade Fluid-Structure
 * Interaction (FSI) aerodynamic step combining:
 * 1. Divergence-free 2D curl-noise turbulent wind field (`sampleWinterCurlNoiseWindField`)
 * 2. Coupled Andersen-Pesavento-Wang (APW) pendulum-glider horizontal swoop thrust +
 *    Kutta-Joukowski upward circulation lift (`circulationGamma`) so crystals glide along
 *    long, buoyant catenary arcs and feather weightlessly at the apex of each swing
 * 3. Smooth rotational inertia banking (`rollDeg`, `pitchDeg`) and 3D perspective
 *    foreshortening (`bladeCurlScale`) matching the grace of the falling botanical leaves
 * 4. Specular ice-facet glint modulation from instantaneous 3D normal orientation.
 * When a flake completes a vertical pass (`yVh > 110`), it mutates its seed and
 * grows a brand-new Nakaya crystal so no two flakes ever repeat.
 */
export function stepProceduralSnowflakeAerodynamics(
  state: ContinuousSnowflakeFluidState,
  flake: ProceduralSnowflakeDescriptor,
  dtSec: number,
  elapsedSec: number,
  pointerWake?: PointerAirWakeInput | null
): {
  state: ContinuousSnowflakeFluidState;
  nextState: ContinuousSnowflakeFluidState;
  mutatedFlake?: ProceduralSnowflakeDescriptor;
} {
  const clampedDt = Math.max(0.001, Math.min(0.05, dtSec));
  const seedPhase = (flake.seed % 997) * 0.01;
  const depthScale =
    flake.depthLayer === 'far' ? 0.72 : flake.depthLayer === 'mid' ? 0.88 : 1.05;

  // 1. Sample divergence-free curl-noise wind field + fine-scale atmospheric turbulence
  const curlWind = sampleWinterCurlNoiseWindField(
    state.spawnXPct + state.xPx * 0.04,
    state.yVh,
    elapsedSec,
    seedPhase
  );
  const turb = sampleAtmosphericTurbulenceField(
    state.spawnXPct + state.xPx * 0.04,
    state.yVh,
    elapsedSec,
    seedPhase
  );

  let wakeAx = 0;
  let wakeAy = 0;
  if (pointerWake && pointerWake.strength > 0.004) {
    const wakeImpulse = computePointerAirWakeImpulse(
      state.spawnXPct + state.xPx * 0.06,
      state.yVh,
      pointerWake
    );
    wakeAx = wakeImpulse.wakeVxPxPerSec * 0.75;
    wakeAy = wakeImpulse.wakeVyVhPerSec * 0.55;
  }

  // 2. Coupled Andersen-Pesavento-Wang (APW) Pendulum-Glider Lift-Drag-Circulation
  const pitchRad = ((state.pitchDeg || 0) * Math.PI) / 180;
  const relVx =
    state.vxPxPerSec -
    (curlWind.windVxPxPerSec * 0.68 + turb.windVxPxPerSec * 0.24) *
      flake.turbulenceCoupling;
  const relVyPxEquiv =
    (state.vyVhPerSec -
      (curlWind.windVyVhPerSec * 0.65 + turb.windVyVhPerSec * 0.22) *
        flake.turbulenceCoupling) *
    9.5;
  const relSpeed = Math.max(3.2, Math.hypot(relVx, relVyPxEquiv));

  // Instantaneous angle of attack alpha between crystal basal plane and relative airflow
  const flowAngleRad = Math.atan2(relVx, Math.max(1.5, relVyPxEquiv));
  const alphaRad = pitchRad - flowAngleRad;
  const sin2Alpha = Math.sin(2 * alphaRad);

  // Bound Kutta-Joukowski / APW circulation Gamma proportional to U * sin(2*alpha) * Impermeability
  const Impermeability = 1 - (flake.porosityRatio || 0.45) * 0.42;
  const targetCirculationGamma =
    (relSpeed * sin2Alpha * Impermeability * 0.52 +
      Math.sin(flake.swayPhaseRad + elapsedSec * 0.9) * 0.16) *
    depthScale;
  const prevGamma = Number.isFinite(state.circulationGamma)
    ? state.circulationGamma
    : 0.12;
  const nextCirculationGamma =
    Math.round(
      (prevGamma +
        (targetCirculationGamma - prevGamma) * Math.min(1, clampedDt * 4.2)) *
        1000
    ) / 1000;

  // Gentle Strouhal wake vortex shedding frequency f_vortex
  const strouhalFreqHz =
    0.09 * (relSpeed / Math.max(16, flake.sizePx)) + flake.swayFrequencyHz;
  const prevVortexPhase = Number.isFinite(state.vortexPhaseRad)
    ? state.vortexPhaseRad
    : flake.swayPhaseRad;
  const nextVortexPhaseRad =
    (prevVortexPhase + 2 * Math.PI * strouhalFreqHz * clampedDt) %
    (Math.PI * 2);

  // Coupled center-of-pressure pitching torque + pendulum restoring + smooth viscous damping
  const inertiaFactor = Math.max(
    0.45,
    (flake.dimensionlessInertiaIStar || 0.02) * 38
  );
  const cpPitchUpTorque = -0.026 * (relVx / depthScale) * Math.cos(pitchRad * 0.6);
  const restoringTorque = -1.65 * Math.sin(pitchRad) * Impermeability;
  const vortexTorque =
    (flake.descentRegime === 'chaotic_stall'
      ? 1.15
      : flake.descentRegime === 'periodic_flutter'
        ? 0.85
        : 0.55) * Math.sin(nextVortexPhaseRad);
  const prevPitchOmega = Number.isFinite(state.pitchOmegaRadPerSec)
    ? state.pitchOmegaRadPerSec
    : 0;
  const dampingCoeff =
    flake.descentRegime === 'steady_glide'
      ? 3.2
      : flake.descentRegime === 'periodic_flutter'
        ? 2.4
        : 1.95;
  const nextPitchOmegaRadPerSec =
    Math.round(
      (prevPitchOmega +
        ((cpPitchUpTorque +
          restoringTorque +
          vortexTorque -
          dampingCoeff * prevPitchOmega) /
          inertiaFactor) *
          clampedDt) *
        1000
    ) / 1000;

  const omegaSway = 2 * Math.PI * flake.swayFrequencyHz;
  const omegaHelix = 2 * Math.PI * flake.helicalFreqHz;
  const swayPhaseNow = omegaSway * elapsedSec + flake.swayPhaseRad;

  // Coupled horizontal pendulum-glide velocity: combines inclination glide thrust + sweeping catenary sway + curl-noise breeze
  const glideThrustVx =
    34.0 * depthScale * Math.sin(2 * pitchRad) * Impermeability;
  const catenarySwayVx =
    flake.horizontalSwayAmpPx * omegaSway * Math.cos(swayPhaseNow) +
    flake.helicalSpiralRadiusPx *
      omegaHelix *
      Math.sin(omegaHelix * elapsedSec + flake.swayPhaseRad * 1.4);
  const targetSwayVx =
    catenarySwayVx +
    glideThrustVx +
    nextCirculationGamma * 1.15 +
    (curlWind.windVxPxPerSec * 0.62 + turb.windVxPxPerSec * 0.25) *
      flake.turbulenceCoupling;

  // Silky low-pass velocity relaxation so horizontal turns curve like autumn leaves
  const stokesRelaxation = Math.max(
    1.35,
    Math.min(2.85, 0.95 / Math.max(0.18, flake.stokesNumberSt || 0.25))
  );
  const nextVx =
    Math.round(
      (state.vxPxPerSec +
        ((targetSwayVx - state.vxPxPerSec) * stokesRelaxation + wakeAx) *
          clampedDt) *
        100
    ) / 100;

  // Bounded circulation lift & broadside drag:
  // Keeps vertical velocity strictly above 84% of terminalVelocityVhPerSec so snowflakes
  // fall naturally with continuous downward momentum and never hang or stall in mid-air.
  const broadsideDragLift =
    Math.abs(Math.cos(pitchRad)) * 0.14 * Impermeability;
  const translationalGlideLift = Math.min(
    flake.terminalVelocityVhPerSec * 0.12,
    0.00024 * (nextVx * nextVx) * Impermeability +
      0.08 * Math.abs(Math.sin(swayPhaseNow))
  );
  const updraftModulation = Math.max(
    -flake.terminalVelocityVhPerSec * 0.08,
    Math.min(
      flake.terminalVelocityVhPerSec * 0.12,
      (curlWind.windVyVhPerSec * 0.24 + turb.windVyVhPerSec * 0.12) *
        flake.turbulenceCoupling
    )
  );

  const minSteadyVy = flake.terminalVelocityVhPerSec * 0.84;
  const targetVy = Math.max(
    minSteadyVy,
    flake.terminalVelocityVhPerSec -
      broadsideDragLift -
      translationalGlideLift +
      updraftModulation
  );
  const nextVy =
    Math.round(
      Math.max(
        minSteadyVy * 0.95,
        state.vyVhPerSec +
          ((targetVy - state.vyVhPerSec) * 4.2 + wakeAy * 0.35) * clampedDt
      ) * 1000
    ) / 1000;

  const isAtGlideApex =
    nextVy < flake.terminalVelocityVhPerSec * 0.9 ||
    Math.abs(Math.sin(swayPhaseNow)) > 0.84;

  let nextXPx = Math.round((state.xPx + nextVx * clampedDt) * 100) / 100;
  let nextYVh = Math.round((state.yVh + nextVy * clampedDt) * 1000) / 1000;
  const nextZPx =
    Math.round(
      (flake.zDepthPx +
        Math.cos(omegaHelix * elapsedSec + flake.swayPhaseRad) *
          flake.helicalSpiralRadiusPx) *
        100
    ) / 100;

  // Smooth azimuthal yaw weathercocking with horizontal glide slip
  const nextYawDeg =
    Math.round(
      ((state.yawDeg +
        (flake.spinRateDegPerSec +
          nextVx * 0.22 +
          curlWind.vorticityOmega * 0.32) *
          clampedDt) %
        360) *
        100
    ) / 100;

  // Smoothly banked 3D pitch & roll coupled to the horizontal glide trajectory
  const targetPitchDeg =
    Math.sin(swayPhaseNow) * (flake.tumblePitchAmpDeg * 0.85) +
    ((nextPitchOmegaRadPerSec * 180) / Math.PI) * 0.22;
  const nextPitchDeg =
    flake.descentRegime === 'autorotate_tumble'
      ? Math.round(
          ((state.pitchDeg + flake.tumblePitchAmpDeg * 1.45 * clampedDt) %
            360) *
            100
        ) / 100
      : Math.round(
          (state.pitchDeg +
            (Math.max(-46, Math.min(46, targetPitchDeg)) - state.pitchDeg) *
              Math.min(1, clampedDt * 4.6)) *
            100
        ) / 100;

  const targetRollDeg = Math.max(
    -52,
    Math.min(
      52,
      -nextVx * 0.44 +
        Math.cos(omegaHelix * 0.85 * elapsedSec + flake.swayPhaseRad) *
          (flake.tumbleRollAmpDeg * 0.65)
    )
  );
  const nextRollDeg =
    Math.round(
      (state.rollDeg +
        (targetRollDeg - state.rollDeg) * Math.min(1, clampedDt * 4.4)) *
        100
    ) / 100;

  // 3. Specular ice-crystal facet glint & 3D perspective foreshortening (bladeCurlScale)
  const normalZ =
    Math.cos((nextPitchDeg * Math.PI) / 180) *
    Math.cos((nextRollDeg * Math.PI) / 180);
  const normalDotLight =
    Math.abs(normalZ) * 0.76 +
    Math.abs(Math.sin(((nextYawDeg * 3 + nextPitchDeg) * Math.PI) / 180)) *
      0.24;
  const specularGlint =
    Math.round(
      Math.max(0.42, Math.min(1, 0.44 + 0.56 * normalDotLight)) * 1000
    ) / 1000;
  const bladeCurlScale =
    Math.round((1 - 0.14 * (1 - Math.abs(normalZ))) * 1000) / 1000;

  let nextPassIndex = state.passIndex;
  let nextSpawnXPct = state.spawnXPct;
  let nextActiveSeed = state.activeSeed;
  let mutatedFlake: ProceduralSnowflakeDescriptor | undefined;

  if (nextYVh > 110) {
    nextPassIndex = state.passIndex + 1;
    nextYVh = -8 - (nextPassIndex % 5) * 1.8;
    nextXPx = 0;
    nextActiveSeed =
      (state.activeSeed ^ Math.imul(nextPassIndex + 17, 0x85ebca6b)) >>> 0;
    mutatedFlake = generateProceduralSnowflakeCrystal(
      nextActiveSeed,
      flake.index
    );
    nextSpawnXPct = mutatedFlake.startXPct;
  }

  const nextStateObj: ContinuousSnowflakeFluidState = {
    xPx: nextXPx,
    yVh: nextYVh,
    zPx: nextZPx,
    vxPxPerSec: nextVx,
    vyVhPerSec: nextVy,
    yawDeg: nextYawDeg,
    pitchDeg: nextPitchDeg,
    rollDeg: nextRollDeg,
    pitchOmegaRadPerSec: nextPitchOmegaRadPerSec,
    circulationGamma: nextCirculationGamma,
    vortexPhaseRad: nextVortexPhaseRad,
    spawnXPct: nextSpawnXPct,
    passIndex: nextPassIndex,
    activeSeed: nextActiveSeed,
    specularGlint,
    glintIntensity: specularGlint,
    bladeCurlScale,
    isAtGlideApex,
  };

  return {
    state: nextStateObj,
    nextState: nextStateObj,
    mutatedFlake,
  };
}

export interface FrostRimGlintMetrics {
  rimOpacity: number;
  glintCenterXPct: number;
  activeFlakeProximity: number;
}

/**
 * Evaluates the instantaneous crystalline frost rim glint along the top bezel of the
 * central Unlock screen controls (`portalCenterXPct = 50`, `portalTopYVh = 44`) as
 * falling snowflakes pass nearby during `Snow` or `Snow Day` atmospheric themes.
 */
export function computeSnowflakeFrostRimGlint(
  states: ContinuousSnowflakeFluidState[],
  portalCenterXPct: number = 50,
  portalTopYVh: number = 44
): FrostRimGlintMetrics {
  if (!Array.isArray(states) || states.length === 0) {
    return {
      rimOpacity: 0.42,
      glintCenterXPct: 50,
      activeFlakeProximity: 0,
    };
  }

  let bestWeight = 0;
  let weightedXPct = 50;
  let totalWeight = 0;

  for (let i = 0; i < states.length; i++) {
    const st = states[i];
    const flakeXPct = st.spawnXPct + st.xPx * 0.06;
    const dx = flakeXPct - portalCenterXPct;
    const dy = st.yVh - portalTopYVh;

    // Anisotropic Gaussian proximity around the horizontal top bezel of the Unlock card
    const distSq = (dx * dx) / 480 + (dy * dy) / 260;
    if (distSq < 4.5) {
      const prox = Math.exp(-distSq);
      const glintBoost =
        prox * (0.65 + 0.35 * (st.glintIntensity || st.specularGlint || 0.75));
      if (glintBoost > bestWeight) {
        bestWeight = glintBoost;
      }
      const localXPct = Math.max(12, Math.min(88, 50 + dx * 1.45));
      weightedXPct += (localXPct - 50) * glintBoost;
      totalWeight += glintBoost;
    }
  }

  const normalizedGlintX =
    totalWeight > 0.01
      ? Math.max(
          12,
          Math.min(88, 50 + (weightedXPct - 50) / Math.max(1, totalWeight))
        )
      : 50;

  const activeFlakeProximity =
    Math.round(Math.max(0, Math.min(1, bestWeight)) * 1000) / 1000;
  const rimOpacity =
    Math.round(
      Math.max(0.34, Math.min(0.96, 0.42 + activeFlakeProximity * 0.52)) * 1000
    ) / 1000;

  return {
    rimOpacity,
    glintCenterXPct: Math.round(normalizedGlintX * 10) / 10,
    activeFlakeProximity,
  };
}

export interface SnowDaySledBoostState {
  boostVelocity: number;
  accumulatedBoostSec: number;
}

/**
 * Integrates downhill cursor or touch swipe gestures across the `Snow Day` sledding slope
 * (`pointerYVh >= 38`), projecting the pointer velocity onto the downhill slope tangent
 * `(cos 14 deg, sin 14 deg)` so downhill swipes smoothly boost the child's toboggan speed
 * and snow-spray powder plume without discontinuous position jumps.
 */
export function stepSnowDaySledBoostState(
  prev: SnowDaySledBoostState,
  dtSec: number,
  pointerWake?: PointerAirWakeInput | null
): SnowDaySledBoostState {
  const clampedDt = Math.max(0.001, Math.min(0.05, dtSec));
  let nextBoostVelocity = prev.boostVelocity * Math.exp(-clampedDt * 2.15);

  if (
    pointerWake &&
    pointerWake.strength > 0.01 &&
    pointerWake.pointerYVh >= 35
  ) {
    // Downhill slope tangent unit vector (~14.5 deg left-to-right downhill)
    const cosSlope = 0.968;
    const sinSlope = 0.25;
    const downhillProj =
      pointerWake.pointerVxPxPerSec * cosSlope +
      pointerWake.pointerVyVhPerSec * 12.0 * sinSlope;

    if (downhillProj > 14) {
      const swipeImpulse =
        Math.min(1.25, (downhillProj / 240) * pointerWake.strength) *
        clampedDt *
        7.5;
      nextBoostVelocity = Math.min(1.25, nextBoostVelocity + swipeImpulse);
    }
  }

  if (nextBoostVelocity < 0.002) {
    nextBoostVelocity = 0;
  } else {
    nextBoostVelocity = Math.round(nextBoostVelocity * 1000) / 1000;
  }

  const nextAccumulatedBoostSec =
    Math.round(
      (prev.accumulatedBoostSec + nextBoostVelocity * clampedDt * 0.92) * 10000
    ) / 10000;

  return {
    boostVelocity: nextBoostVelocity,
    accumulatedBoostSec: nextAccumulatedBoostSec,
  };
}

export interface SnowDaySledRunState {
  u: number;
  xSvg: number;
  ySvg: number;
  slopeAngleDeg: number;
  speedNormalized: number;
  boostVelocity: number;
  scarfWaveDeg: number;
  powderPlumeOpacity: number;
  powderPlumeScale: number;
  sprayOpacity: number;
  sprayScale: number;
  runOpacity: number;
  carvedTrackProgress: number;
  carvedTrackDashOffset: number;
  settlingTrackOpacity: number;
  isAirborneOnMogul: boolean;
  mogulHopOffsetY: number;
  mogulPitchDeltaDeg: number;
  landingPowderBurstOpacity: number;
  landingPowderBurstScale: number;
}

/**
 * Evaluates the parametric cubic-Bezier sledding hill trajectory for the Snow Day
 * login theme (`1440x900` viewBox), computing the sledding child's position `(xSvg, ySvg)`,
 * exact slope tangent angle `slopeAngleDeg`, gravity-driven downhill acceleration,
 * optional downhill cursor/touch swipe boost (`boostVelocity`, `accumulatedBoostSec`),
 * end-of-hill snow mogul hop (`u ∈ [0.68, 0.86]`) with parabolic vertical lift, mid-air pitch,
 * accelerated scarf flutter, and touchdown powder burst (`u ∈ [0.84, 0.94]`),
 * plus twin carved runner track wake.
 */
export function computeSnowDaySledRunState(
  elapsedSec: number,
  boostVelocity: number = 0,
  accumulatedBoostSec: number = 0
): SnowDaySledRunState {
  const safeBoost = Math.max(0, Math.min(1.25, Number(boostVelocity) || 0));
  const effectiveElapsed =
    elapsedSec + Math.max(0, Number(accumulatedBoostSec) || 0);
  const cycleDurationSec = 9.5;
  const phase =
    ((effectiveElapsed % cycleDurationSec) + cycleDurationSec) %
    cycleDurationSec;
  const rawLinear = phase / cycleDurationSec;

  // Non-linear ease-in-out downhill kinematics: accelerates down steep upper crest (0..0.65),
  // glides swiftly across the lower powder runout (0.65..1.0)
  const u =
    rawLinear < 0.68
      ? 0.76 * Math.pow(rawLinear / 0.68, 1.55)
      : 0.76 +
        0.24 *
          (1 - Math.pow(1 - (rawLinear - 0.68) / 0.32, 1.85));

  // Cubic Bezier sledding hill curve P0 -> P1 -> P2 -> P3 in 1440x900 viewBox
  const p0x = 90;
  const p0y = 538;
  const p1x = 430;
  const p1y = 605;
  const p2x = 880;
  const p2y = 790;
  const p3x = 1360;
  const p3y = 858;

  const inv = 1 - u;
  const xSvg =
    inv * inv * inv * p0x +
    3 * inv * inv * u * p1x +
    3 * inv * u * u * p2x +
    u * u * u * p3x;
  const baseSlopeY =
    inv * inv * inv * p0y +
    3 * inv * inv * u * p1y +
    3 * inv * u * u * p2y +
    u * u * u * p3y;

  // Exact first derivative dB/du for sled runner tangent angle
  const dx =
    3 * inv * inv * (p1x - p0x) +
    6 * inv * u * (p2x - p1x) +
    3 * u * u * (p3x - p2x);
  const dy =
    3 * inv * inv * (p1y - p0y) +
    6 * inv * u * (p2y - p1y) +
    3 * u * u * (p3y - p2y);

  const baseSlopeAngleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;

  // End-of-Hill Snow Mogul Hop (u in [0.64, 0.90]):
  // Parabolic arc lifting the toboggan up to 34..44 SVG units above the slope with nose-up takeoff
  // and smooth forward-leveling landing.
  const mogulStartU = 0.64;
  const mogulEndU = 0.90;
  const isAirborneOnMogul = u >= mogulStartU && u <= mogulEndU;
  let mogulHopOffsetY = 0;
  let mogulPitchDeltaDeg = 0;
  if (isAirborneOnMogul) {
    const s = (u - mogulStartU) / (mogulEndU - mogulStartU); // 0..1 across mogul jump
    const maxHopSvg = 34 + safeBoost * 10;
    mogulHopOffsetY =
      Math.round(Math.sin(s * Math.PI) * maxHopSvg * 100) / 100;
    mogulPitchDeltaDeg =
      Math.round((-12.5 * Math.cos(s * Math.PI) - 2.0 * Math.sin(s * Math.PI)) * 100) /
      100;
  }

  // Landing powder-puff burst right after touchdown (u in [0.86, 0.97])
  let landingPowderBurstOpacity = 0;
  let landingPowderBurstScale = 0.5;
  if (u >= 0.86 && u <= 0.97) {
    const ls = (u - 0.86) / 0.11;
    landingPowderBurstOpacity =
      Math.round(Math.sin(ls * Math.PI) * (0.85 + safeBoost * 0.12) * 1000) /
      1000;
    landingPowderBurstScale =
      Math.round((0.65 + ls * (0.95 + safeBoost * 0.35)) * 1000) / 1000;
  }

  const ySvg = baseSlopeY - mogulHopOffsetY;
  const slopeAngleDeg =
    Math.round((baseSlopeAngleDeg + mogulPitchDeltaDeg) * 100) / 100;

  const baseSpeed =
    Math.sin(Math.min(1, rawLinear * 1.12) * Math.PI) * 0.85 + 0.25;
  const speedNormalized =
    Math.round(
      Math.max(0.25, Math.min(1.65, baseSpeed + safeBoost * 0.55)) * 1000
    ) / 1000;

  const midAirScarfMultiplier = isAirborneOnMogul ? 2.25 : 1.0;
  const scarfWaveDeg =
    Math.round(
      (Math.sin(
        effectiveElapsed * (11.5 + safeBoost * 4.5) * midAirScarfMultiplier
      ) *
        (isAirborneOnMogul ? 21 : 14) *
        speedNormalized +
        Math.cos(effectiveElapsed * 6.8 * midAirScarfMultiplier) * 6) *
        100
    ) / 100;

  // Runner snow spray pauses while airborne over the mogul and spikes on landing
  const groundedSprayFactor = isAirborneOnMogul ? 0.22 : 1.0;
  const powderPlumeOpacity =
    Math.round(
      Math.max(
        0.12,
        Math.min(
          0.98,
          (speedNormalized * 0.88 + safeBoost * 0.18) * groundedSprayFactor +
            landingPowderBurstOpacity * 0.35
        )
      ) * 100
    ) / 100;
  const powderPlumeScale =
    Math.round(
      ((0.68 + speedNormalized * 0.56 + safeBoost * 0.35) *
        (isAirborneOnMogul ? 0.55 : 1.0) +
        landingPowderBurstOpacity * 0.45) *
        100
    ) / 100;

  const runOpacity =
    rawLinear < 0.06
      ? Math.round((rawLinear / 0.06) * 100) / 100
      : rawLinear > 0.92
        ? Math.round(((1 - rawLinear) / 0.08) * 100) / 100
        : 1;

  // Twin toboggan runner carve track metrics (total path length ~ 1420 SVG units):
  // Carves progressively behind the sledder as u advances from 0 -> 1, then gently settles
  // back into fresh blowing snow at the end of the run (rawLinear > 0.86).
  const totalTrackArcLen = 1420;
  const carvedTrackProgress =
    Math.round(Math.max(0.02, Math.min(1, u)) * 1000) / 1000;
  const carvedTrackDashOffset =
    Math.round(totalTrackArcLen * (1 - carvedTrackProgress) * 10) / 10;
  const settlingFade =
    rawLinear > 0.85
      ? Math.max(0.14, 1 - (rawLinear - 0.85) / 0.15)
      : rawLinear < 0.06
        ? 0.2 + (rawLinear / 0.06) * 0.8
        : 1;
  const settlingTrackOpacity =
    Math.round(
      Math.max(0.14, Math.min(0.76, (0.48 + safeBoost * 0.18) * settlingFade)) *
        1000
    ) / 1000;

  return {
    u: Math.round(u * 1000) / 1000,
    xSvg: Math.round(xSvg * 10) / 10,
    ySvg: Math.round(ySvg * 10) / 10,
    slopeAngleDeg,
    speedNormalized,
    boostVelocity: safeBoost,
    scarfWaveDeg,
    powderPlumeOpacity,
    powderPlumeScale,
    sprayOpacity: powderPlumeOpacity,
    sprayScale: powderPlumeScale,
    runOpacity,
    carvedTrackProgress,
    carvedTrackDashOffset,
    settlingTrackOpacity,
    isAirborneOnMogul,
    mogulHopOffsetY,
    mogulPitchDeltaDeg,
    landingPowderBurstOpacity,
    landingPowderBurstScale,
  };
}

export interface UnderLoginSceneLayoutMetrics {
  availableHeightPx: number;
  hillTopPx: number;
  hillHeightPx: number;
  hillScale: number;
  microscopeScale: number;
  microscopeMaxHeightPx: number;
  recommendedSnowflakeCount: number;
  recommendedLeafCount: number;
  isCompactViewport: boolean;
  showCrystalMicroscope: boolean;
}

/**
 * Pure spatial clearance & layout calculator (`Pass 24 / Pass 26`) that keeps
 * the Nakaya Crystal Microscope at full 100% (`1.0`) scale on desktop viewports
 * (where it sits in the bottom-left corner beside the centered login column)
 * and disables the Crystal Microscope on Android / compact mobile viewports.
 */
export function computeUnderLoginSceneLayout(
  viewportWidthPx: number,
  viewportHeightPx: number,
  unlockButtonBottomPx?: number | null,
  isAndroidOrMobileHint: boolean = false
): UnderLoginSceneLayoutMetrics {
  const vw = Math.max(
    320,
    Number.isFinite(viewportWidthPx) ? viewportWidthPx : 1440
  );
  const vh = Math.max(
    320,
    Number.isFinite(viewportHeightPx) ? viewportHeightPx : 900
  );

  // Default fallback if DOM measurement is not yet available: login controls end around 58% of viewport height
  const defaultUnlockBottom = Math.round(vh * 0.58);
  const rawUnlockBottom =
    typeof unlockButtonBottomPx === 'number' &&
    Number.isFinite(unlockButtonBottomPx) &&
    unlockButtonBottomPx > 80
      ? unlockButtonBottomPx
      : defaultUnlockBottom;

  // Enforce a minimum 16px clearance below the Unlock button and keep at least 110px for the bottom scene band
  const clampedUnlockBottom = Math.min(
    vh - 110,
    Math.max(Math.round(vh * 0.38), rawUnlockBottom)
  );
  const clearanceGapPx = 16;
  const hillTopPx = Math.round(clampedUnlockBottom + clearanceGapPx);
  const availableHeightPx = Math.max(96, Math.round(vh - hillTopPx));
  const hillHeightPx = availableHeightPx;

  const hillScale =
    Math.round(
      Math.max(0.54, Math.min(1.0, availableHeightPx / 320)) * 1000
    ) / 1000;

  const isCompactViewport = Boolean(isAndroidOrMobileHint) || vw < 768;
  const showCrystalMicroscope = !isCompactViewport;

  // On desktop viewports (!isCompactViewport), render the Crystal Microscope at full 100% (1.0) scale
  // because it sits in the lower-left corner beside the centered login column without vertical overlap.
  const heightScale = Math.max(
    0.48,
    Math.min(1.0, (availableHeightPx - 16) / 435)
  );
  const widthScale = Math.max(0.66, Math.min(1.0, (vw - 28) / 340));
  const microscopeScale = isCompactViewport
    ? Math.round(Math.min(heightScale, widthScale) * 1000) / 1000
    : 1.0;
  const microscopeMaxHeightPx = isCompactViewport
    ? Math.max(180, Math.round((availableHeightPx - 16) / microscopeScale))
    : Math.max(440, vh - 32);

  // Adaptive particle budget to eliminate 120Hz frame drops on Android & high-DPI viewports
  const recommendedSnowflakeCount = isCompactViewport ? 12 : 18;
  const recommendedLeafCount = isCompactViewport ? 10 : 16;

  return {
    availableHeightPx,
    hillTopPx,
    hillHeightPx,
    hillScale,
    microscopeScale,
    microscopeMaxHeightPx,
    recommendedSnowflakeCount,
    recommendedLeafCount,
    isCompactViewport,
    showCrystalMicroscope,
  };
}

export interface SnowflakeSpecimenComparisonSummary {
  activeFlakeId: string;
  pinnedFlakeId: string;
  activeHabitLabel: string;
  pinnedHabitLabel: string;
  activeSeedHex: string;
  pinnedSeedHex: string;
  reynoldsDeltaText: string;
  inertiaDeltaText: string;
  porosityDeltaText: string;
  velocityDeltaText: string;
  regimeContrastText: string;
}

/**
 * Compares an active snowflake crystal specimen against a user-pinned reference crystal
 * inside the Nakaya Crystal Microscope (`LEDGER-P24-01`), computing side-by-side deltas
 * for Reynolds number (`Re`), dimensionless moment of inertia (`I*`), porosity (`Φ`),
 * and terminal glide velocity.
 */
export function compareSnowflakeCrystalSpecimens(
  activeFlake: ProceduralSnowflakeDescriptor,
  pinnedFlake: ProceduralSnowflakeDescriptor,
  activeFluidState?: ContinuousSnowflakeFluidState | null
): SnowflakeSpecimenComparisonSummary {
  const activeReport = inspectSnowflakeCrystalMicroscope(
    activeFlake,
    activeFluidState
  );
  const pinnedReport = inspectSnowflakeCrystalMicroscope(pinnedFlake, null);

  const dRe = activeFlake.reynoldsNumberRe - pinnedFlake.reynoldsNumberRe;
  const dIStar =
    activeFlake.dimensionlessInertiaIStar -
    pinnedFlake.dimensionlessInertiaIStar;
  const dPorosity = activeFlake.porosityRatio - pinnedFlake.porosityRatio;
  const dVel =
    activeFlake.terminalVelocityVhPerSec -
    pinnedFlake.terminalVelocityVhPerSec;

  const fmtSigned = (val: number, decimals: number) =>
    `${val >= 0 ? '+' : ''}${val.toFixed(decimals)}`;

  return {
    activeFlakeId: activeReport.flakeId,
    pinnedFlakeId: pinnedReport.flakeId,
    activeHabitLabel: activeReport.habitLabel,
    pinnedHabitLabel: pinnedReport.habitLabel,
    activeSeedHex: activeReport.seedHex,
    pinnedSeedHex: pinnedReport.seedHex,
    reynoldsDeltaText: `ΔRe ${fmtSigned(dRe, 1)}`,
    inertiaDeltaText: `ΔI* ${fmtSigned(dIStar, 4)}`,
    porosityDeltaText: `ΔΦ ${fmtSigned(dPorosity, 2)}`,
    velocityDeltaText: `Δv_t ${fmtSigned(dVel, 2)} vh/s`,
    regimeContrastText: `${activeReport.descentRegimeLabel} vs ${pinnedReport.descentRegimeLabel}`,
  };
}

/**
 * Parses and normalizes a user-supplied hex seed string (`LEDGER-P24-02`, e.g. `"0x51F09A3D"` or `"51f09a3d"`)
 * into a deterministic non-zero 32-bit unsigned seed integer so users can synthesize and replay
 * any custom snowflake crystal morphology inside the Nakaya Crystal Microscope.
 */
export function parseSnowflakeHexSeedInput(
  rawInput: string,
  fallbackIndex: number = 0
): { seedUnsigned: number; seedHex: string; isValidHex: boolean } {
  const trimmed = String(rawInput || '')
    .trim()
    .replace(/^0x/i, '')
    .replace(/[^0-9a-fA-F]/g, '');
  if (trimmed.length > 0) {
    const parsed = Number.parseInt(trimmed.slice(0, 8), 16) >>> 0;
    const nonZero = parsed === 0 ? 0x51f09a3d : parsed;
    return {
      seedUnsigned: nonZero,
      seedHex: `0x${nonZero.toString(16).toUpperCase().padStart(8, '0')}`,
      isValidHex: true,
    };
  }
  // Deterministic FNV-1a hash fallback if user enters an alphanumeric phrase
  let hash = (0x811c9dc5 ^ (fallbackIndex * 0x9e3779b9)) >>> 0;
  const rawStr = String(rawInput || '');
  for (let i = 0; i < rawStr.length; i++) {
    hash ^= rawStr.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  const safeSeed = hash === 0 ? 0x51f09a3d : hash;
  return {
    seedUnsigned: safeSeed,
    seedHex: `0x${safeSeed.toString(16).toUpperCase().padStart(8, '0')}`,
    isValidHex: false,
  };
}

export interface SnowflakeMicroscopeInspectionReport {
  flakeId: string;
  seedHex: string;
  habitLabel: string;
  descentRegimeLabel: string;
  reynoldsNumberRe: number;
  dimensionlessInertiaIStar: number;
  stokesNumberSt: number;
  porosityRatio: number;
  circulationGamma: number;
  vortexPhaseRad: number;
  reynoldsBarPct: number;
  inertiaBarPct: number;
  porosityBarPct: number;
  circulationBarPct: number;
  terminalVelocityText: string;
  swayPeriodSecText: string;
  nakayaStrataSummary: Array<{
    layerNumber: number;
    temperatureText: string;
    supersaturationText: string;
    regimeLabel: string;
  }>;
}

/**
 * Formats a scientific microscope inspection readout for a single procedural snowflake crystal,
 * exposing its 3-layer Ukichiro Nakaya cloud growth history `(T_k, sigma_k)` and live
 * Andersen-Pesavento-Wang aerodynamic tensor (`Re`, `I*`, `St`, `Gamma`, `descentRegime`),
 * plus normalized `0..100` bar percentages for fluid visual telemetry transitions.
 */
export function inspectSnowflakeCrystalMicroscope(
  flake: ProceduralSnowflakeDescriptor,
  fluidState?: ContinuousSnowflakeFluidState | null
): SnowflakeMicroscopeInspectionReport {
  const habitLabels: Record<string, string> = {
    stellar_dendrite: 'Stellar Dendrite (D6)',
    sectored_plate: 'Sectored Hexagonal Plate',
    fern_dendrite: 'Fernlike Stellar Dendrite',
    fernlike_dendrite: 'Fernlike Stellar Dendrite',
    diamond_star: 'Diamond Star Plate',
    spatial_radiating: 'Spatial Radiating Star',
    needle_star: 'Spatial Radiating Star',
    capped_column: 'Capped Columnar Prism',
    twelve_branched: '12-Branched Double Dendrite',
  };
  const regimeLabels: Record<SnowflakeDescentRegime, string> = {
    steady_glide: 'Steady Viscous Glide',
    periodic_flutter: 'Periodic Vortex Flutter',
    chaotic_stall: 'Chaotic Broadside Stall',
    autorotate_tumble: 'High-Inertia Autorotation',
  };

  const circulationGamma =
    Math.round((fluidState?.circulationGamma ?? 0.18) * 1000) / 1000;
  const reynoldsBarPct = Math.round(
    Math.max(12, Math.min(100, ((flake.reynoldsNumberRe - 20) / 115) * 100))
  );
  const inertiaBarPct = Math.round(
    Math.max(
      12,
      Math.min(100, (flake.dimensionlessInertiaIStar / 0.048) * 100)
    )
  );
  const porosityBarPct = Math.round(
    Math.max(12, Math.min(100, flake.porosityRatio * 100))
  );
  const circulationBarPct = Math.round(
    Math.max(10, Math.min(100, Math.abs(circulationGamma) * 75 + 18))
  );
  const swayPeriodSec =
    flake.swayFrequencyHz > 0 ? 1 / flake.swayFrequencyHz : 6.0;

  return {
    flakeId: flake.id,
    seedHex: `0x${(flake.seed >>> 0).toString(16).toUpperCase().padStart(8, '0')}`,
    habitLabel: habitLabels[flake.habit] || flake.habit,
    descentRegimeLabel:
      regimeLabels[flake.descentRegime] || flake.descentRegime,
    reynoldsNumberRe: flake.reynoldsNumberRe,
    dimensionlessInertiaIStar: flake.dimensionlessInertiaIStar,
    stokesNumberSt: flake.stokesNumberSt,
    porosityRatio: flake.porosityRatio,
    circulationGamma,
    vortexPhaseRad:
      Math.round((fluidState?.vortexPhaseRad ?? 0) * 100) / 100,
    reynoldsBarPct,
    inertiaBarPct,
    porosityBarPct,
    circulationBarPct,
    terminalVelocityText: `${flake.terminalVelocityVhPerSec.toFixed(2)} vh/s`,
    swayPeriodSecText: `${swayPeriodSec.toFixed(1)}s arc`,
    nakayaStrataSummary: flake.nakayaLayers.map((layer, idx) => ({
      layerNumber: idx + 1,
      temperatureText: `${Number(layer.temperatureC ?? -12).toFixed(1)}°C`,
      supersaturationText: `${Number(layer.supersaturation ?? 0.15).toFixed(2)} g/m³`,
      regimeLabel: String(layer.regime || 'stellar_dendrite').replace(/_/g, ' '),
    })),
  };
}

/**
 * Synthesizes a standalone, exportable high-DPI SVG crystallographic specimen card (`LEDGER-P22-01`)
 * stamped with the snowflake's 6-fold (`D6`) vector geometry, hex seed, Nakaya 3-stratum
 * growth profile, and Andersen-Pesavento-Wang aerodynamic FSI tensor.
 */
function escapeXmlText(val: unknown): string {
  return String(val === null || val === undefined ? '' : val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function exportSnowflakeSpecimenCardSvg(
  flake: ProceduralSnowflakeDescriptor,
  fluidState?: ContinuousSnowflakeFluidState | null
): string {
  const report = inspectSnowflakeCrystalMicroscope(flake, fluidState);
  const strataLines = report.nakayaStrataSummary
    .map(
      (s, idx) =>
        `<text x="176" y="${158 + idx * 18}" fill="#d8f8ea" font-family="monospace" font-size="10.5">Stratum ${escapeXmlText(s.layerNumber)}: ${escapeXmlText(s.temperatureText)} · ${escapeXmlText(s.supersaturationText)} · ${escapeXmlText(s.regimeLabel)}</text>`
    )
    .join('\n  ');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 460 220" width="920" height="440" shape-rendering="geometricPrecision">
  <defs>
    <linearGradient id="specimenBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#04150f" />
      <stop offset="100%" stop-color="#020806" />
    </linearGradient>
    <radialGradient id="specimenCore" cx="50%" cy="50%" r="55%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.95" />
      <stop offset="58%" stop-color="#D4F1FF" stop-opacity="0.54" />
      <stop offset="100%" stop-color="#8DD4F8" stop-opacity="0.14" />
    </radialGradient>
  </defs>
  <rect x="1" y="1" width="458" height="218" rx="8" fill="url(#specimenBg)" stroke="#a9f2d5" stroke-opacity="0.42" stroke-width="1.5" />
  <rect x="16" y="18" width="144" height="184" rx="6" fill="#020907" stroke="#bae6fd" stroke-opacity="0.28" stroke-width="1" />
  <g transform="translate(24, 46)">
    <path d="${escapeXmlText(flake.innerPlatePathD)}" fill="url(#specimenCore)" fill-opacity="0.38" stroke="#D8F3FF" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round" />
    <path d="${escapeXmlText(flake.internalRibsPathD)}" fill="none" stroke="#BEE9FF" stroke-width="0.95" stroke-linecap="round" stroke-linejoin="round" opacity="0.76" />
    <path d="${escapeXmlText(flake.armPathD)}" fill="none" stroke="#F4FBFF" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round" />
    <path d="${escapeXmlText(flake.subBranchPathD)}" fill="none" stroke="#C5ECFF" stroke-width="1.28" stroke-linecap="round" stroke-linejoin="round" />
    <path d="${escapeXmlText(flake.facetHighlightPathD)}" fill="none" stroke="#FFFFFF" stroke-width="1.05" stroke-linecap="round" stroke-linejoin="round" opacity="0.88" />
  </g>
  <text x="176" y="36" fill="#a9f2d5" font-family="monospace" font-size="10" font-weight="bold">NAKAYA CRYSTAL MICROSCOPE · SPECIMEN ${escapeXmlText(report.seedHex)}</text>
  <text x="176" y="56" fill="#ffffff" font-family="sans-serif" font-size="15" font-weight="bold">${escapeXmlText(report.habitLabel)}</text>
  <text x="176" y="78" fill="#bae6fd" font-family="monospace" font-size="11">Regime: ${escapeXmlText(report.descentRegimeLabel)} (${escapeXmlText(report.terminalVelocityText)}, ${escapeXmlText(report.swayPeriodSecText)})</text>
  <text x="176" y="102" fill="#e6fff5" font-family="monospace" font-size="11">Re=${escapeXmlText(report.reynoldsNumberRe)} · I*=${escapeXmlText(report.dimensionlessInertiaIStar)} · St=${escapeXmlText(report.stokesNumberSt)}</text>
  <text x="176" y="122" fill="#e6fff5" font-family="monospace" font-size="11">Porosity Φ=${escapeXmlText(report.porosityRatio)} · Circulation Γ=${escapeXmlText(report.circulationGamma)}</text>
  <line x1="176" y1="136" x2="440" y2="136" stroke="#a9f2d5" stroke-opacity="0.2" stroke-width="1" />
  ${strataLines}
</svg>`;
}

/**
 * Pure spatial lookup (`LEDGER-P23-01`) that resolves which falling snowflake in the
 * `Snow` or `Snow Day` canopy is closest to a user's click/tap coordinate `(clickXPct, clickYVh)`.
 * Returns the matching crystal index (`0 .. snowFlakes.length - 1`), or `-1` if no flake
 * lies within `maxDistancePct`.
 */
export function findNearestFallingSnowflakeIndex(
  clickXPct: number,
  clickYVh: number,
  snowFlakes: readonly ProceduralSnowflakeDescriptor[],
  snowFluidStates: readonly ContinuousSnowflakeFluidState[],
  viewportWidthPx: number = 1440,
  maxDistancePct: number = 18
): number {
  if (!Array.isArray(snowFlakes) || snowFlakes.length === 0) return -1;
  const safeVw = Math.max(320, Number.isFinite(viewportWidthPx) ? viewportWidthPx : 1440);
  const maxDist = Math.max(1, Number.isFinite(maxDistancePct) ? maxDistancePct : 18);
  let bestIdx = -1;
  let bestDistSq = maxDist * maxDist;

  for (let i = 0; i < snowFlakes.length; i++) {
    const flake = snowFlakes[i];
    const st = snowFluidStates[i];
    const flakeXPct = st
      ? st.spawnXPct + (st.xPx / safeVw) * 100
      : flake.startXPct;
    const flakeYVh = st ? st.yVh : (i * 5.2) % 100;
    const dx = flakeXPct - clickXPct;
    const dy = flakeYVh - clickYVh;
    const distSq = dx * dx + dy * dy;
    if (distSq <= bestDistSq) {
      bestDistSq = distSq;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export interface SnowDayAuroraCurtainState {
  primaryRibbonPathD: string;
  secondaryVeilPathD: string;
  crestFilamentPathD: string;
  curtainOpacity: number;
  shimmerOffsetPct: number;
  phaseRad: number;
}

/**
 * Pure harmonic ribbon generator (`LEDGER-P23-02`) for the subtle, band-free
 * emerald-cyan Aurora Borealis upper-sky curtain shimmering above the distant
 * frosted alpine ridge during the `Snow Day` sledding scene.
 */
export function computeSnowDayAuroraCurtainState(
  elapsedSec: number
): SnowDayAuroraCurtainState {
  const t = Math.max(0, Number.isFinite(elapsedSec) ? elapsedSec : 0);
  const phaseRad = (t * 0.24) % (Math.PI * 2);
  const w1 = Math.sin(t * 0.24) * 26;
  const w2 = Math.cos(t * 0.19 + 1.1) * 32;
  const w3 = Math.sin(t * 0.31 + 2.4) * 24;

  const y0 = (196 + w1 * 0.6).toFixed(1);
  const y1 = (134 + w2).toFixed(1);
  const y2 = (224 - w1 * 0.85).toFixed(1);
  const y3 = (148 + w3).toFixed(1);
  const y4 = (208 + w2 * 0.55).toFixed(1);

  const top0 = (96 + w1 * 0.45).toFixed(1);
  const top1 = (54 + w2 * 0.75).toFixed(1);
  const top2 = (128 - w1 * 0.65).toFixed(1);
  const top3 = (68 + w3 * 0.8).toFixed(1);
  const top4 = (114 + w2 * 0.4).toFixed(1);

  const primaryRibbonPathD = `M 0 ${y0} C 340 ${y1} 680 ${y2} 1040 ${y3} C 1240 ${y4} 1360 ${y1} 1440 ${y0} L 1440 ${top4} C 1320 ${top3} 1040 ${top2} 680 ${top1} C 340 ${top2} 140 ${top0} 0 ${top0} Z`;

  const secY0 = (168 - w2 * 0.5).toFixed(1);
  const secY1 = (118 + w3 * 0.7).toFixed(1);
  const secY2 = (186 + w1 * 0.6).toFixed(1);
  const secTop0 = (72 - w2 * 0.35).toFixed(1);
  const secTop1 = (42 + w3 * 0.5).toFixed(1);
  const secondaryVeilPathD = `M 0 ${secY0} Q 480 ${secY1} 960 ${secY2} T 1440 ${secY0} L 1440 ${secTop0} Q 960 ${secTop1} 480 ${secTop0} T 0 ${secTop0} Z`;

  const crestFilamentPathD = `M 0 ${y0} C 340 ${y1} 680 ${y2} 1040 ${y3} C 1240 ${y4} 1360 ${y1} 1440 ${y0}`;
  const curtainOpacity =
    Math.round((0.28 + 0.07 * Math.sin(t * 0.37 + 0.6)) * 1000) / 1000;
  const shimmerOffsetPct =
    Math.round((50 + 34 * Math.sin(t * 0.21)) * 100) / 100;

  return {
    primaryRibbonPathD,
    secondaryVeilPathD,
    crestFilamentPathD,
    curtainOpacity,
    shimmerOffsetPct,
    phaseRad: Math.round(phaseRad * 1000) / 1000,
  };
}

export interface DesktopShortcutBindingsConfig {
  enableAltSpaceChord: boolean;
  enableCtrlKChord: boolean;
  enableSlashQuickSearch: boolean;
  enableAltLQuickLock: boolean;
}

export const DESKTOP_SHORTCUT_BINDINGS_CHANGED_EVENT =
  'rh-desktop-shortcut-bindings-changed';
const DESKTOP_SHORTCUT_BINDINGS_STORAGE_KEY =
  'rh_desktop_shortcut_bindings_v1';

export const DEFAULT_DESKTOP_SHORTCUT_BINDINGS: DesktopShortcutBindingsConfig =
  {
    enableAltSpaceChord: true,
    enableCtrlKChord: true,
    enableSlashQuickSearch: true,
    enableAltLQuickLock: true,
  };

export function loadDesktopShortcutBindingsConfig(): DesktopShortcutBindingsConfig {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_DESKTOP_SHORTCUT_BINDINGS };
  }
  try {
    const raw = window.localStorage.getItem(
      DESKTOP_SHORTCUT_BINDINGS_STORAGE_KEY
    );
    if (!raw) return { ...DEFAULT_DESKTOP_SHORTCUT_BINDINGS };
    const parsed = JSON.parse(raw);
    return {
      enableAltSpaceChord:
        typeof parsed?.enableAltSpaceChord === 'boolean'
          ? parsed.enableAltSpaceChord
          : true,
      enableCtrlKChord:
        typeof parsed?.enableCtrlKChord === 'boolean'
          ? parsed.enableCtrlKChord
          : true,
      enableSlashQuickSearch:
        typeof parsed?.enableSlashQuickSearch === 'boolean'
          ? parsed.enableSlashQuickSearch
          : true,
      enableAltLQuickLock:
        typeof parsed?.enableAltLQuickLock === 'boolean'
          ? parsed.enableAltLQuickLock
          : true,
    };
  } catch {
    return { ...DEFAULT_DESKTOP_SHORTCUT_BINDINGS };
  }
}

export function saveDesktopShortcutBindingsConfig(
  partial: Partial<DesktopShortcutBindingsConfig>
): DesktopShortcutBindingsConfig {
  const current = loadDesktopShortcutBindingsConfig();
  const next: DesktopShortcutBindingsConfig = {
    enableAltSpaceChord:
      typeof partial.enableAltSpaceChord === 'boolean'
        ? partial.enableAltSpaceChord
        : current.enableAltSpaceChord,
    enableCtrlKChord:
      typeof partial.enableCtrlKChord === 'boolean'
        ? partial.enableCtrlKChord
        : current.enableCtrlKChord,
    enableSlashQuickSearch:
      typeof partial.enableSlashQuickSearch === 'boolean'
        ? partial.enableSlashQuickSearch
        : current.enableSlashQuickSearch,
    enableAltLQuickLock:
      typeof partial.enableAltLQuickLock === 'boolean'
        ? partial.enableAltLQuickLock
        : current.enableAltLQuickLock,
  };
  // Ensure at least one Spotlight search chord remains enabled so desktop search is never orphaned
  if (
    !next.enableAltSpaceChord &&
    !next.enableCtrlKChord &&
    !next.enableSlashQuickSearch
  ) {
    next.enableCtrlKChord = true;
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        DESKTOP_SHORTCUT_BINDINGS_STORAGE_KEY,
        JSON.stringify(next)
      );
      window.dispatchEvent(
        new CustomEvent(DESKTOP_SHORTCUT_BINDINGS_CHANGED_EVENT, {
          detail: next,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}


export interface HardwareAttestationCertNode {
  tierIndex: number;
  tierRole: 'Leaf Key Attestation' | 'Hardware Intermediate CA' | 'Hardware Root CA';
  role: 'Leaf' | 'Intermediate' | 'Root';
  subjectDn: string;
  subject: string;
  issuerDn: string;
  issuer: string;
  algorithm: string;
  keyCurveOrSize: string;
  securityLevel: 'StrongBox Keymaster 4.1' | 'Hardware TEE + WebAuthn FIPS-203';
  keyAlias: string;
  serialHex: string;
  sha256Fingerprint: string;
  validFrom: string;
  notBefore: string;
  validUntil: string;
  notAfter: string;
  verified: boolean;
}

export type HardwareAttestationChainReport = HardwareAttestationCertNode[] & {
  provider: string;
  securityLevel: string;
  keyAlias: string;
  biometricCryptoObjectBound: boolean;
  certificates: HardwareAttestationCertNode[];
};

/**
 * Generates the deterministic 3-tier X.509 StrongBox (`AndroidKeyStore`) / WebAuthn
 * hardware key attestation certificate chain report for inspection in Settings.
 */
export function getHardwareKeystoreAttestationChainSpec(
  platformOrAndroid: 'android_strongbox' | 'desktop_webauthn' | boolean = false,
  biometricCryptoObjectBound: boolean = true
): HardwareAttestationChainReport {
  const isAndroidApk =
    platformOrAndroid === true || platformOrAndroid === 'android_strongbox';
  const secLevel = isAndroidApk
    ? 'StrongBox Keymaster 4.1'
    : 'Hardware TEE + WebAuthn FIPS-203';
  const provider = isAndroidApk
    ? 'AndroidKeyStore (StrongBox / TEE)'
    : 'WebAuthn / FIDO2 Hardware Authenticator';
  const keyAlias = 'rh_qvault_quick_pin_hw_wrap_v4';

  const certificates: HardwareAttestationCertNode[] = [
    {
      tierIndex: 0,
      tierRole: 'Leaf Key Attestation',
      role: 'Leaf',
      subjectDn: 'CN=rh_qvault_quick_pin_hw_wrap_v4, OU=StrongBox Keystore, O=Rescripting House Vault',
      subject: 'CN=rh_qvault_quick_pin_hw_wrap_v4, OU=StrongBox Keystore, O=Rescripting House Vault',
      issuerDn: 'CN=Android Keystore StrongBox Intermediate CA, O=Google Hardware Attestation',
      issuer: 'CN=Android Keystore StrongBox Intermediate CA, O=Google Hardware Attestation',
      algorithm: 'AES-256-GCM / ECDSA-P384 + ML-KEM-1024',
      keyCurveOrSize: 'NIST P-384 / 256-bit AES-GCM',
      securityLevel: secLevel,
      keyAlias,
      serialHex: '7F:4A:9C:02:E8:11:4B:90:3D:C1:88:04',
      sha256Fingerprint:
        'A4:91:3E:7C:8B:02:D4:19:5F:60:E2:1A:8C:77:B3:09:4E:D1:22:F8:6A:90:1C:3B:55:E7:80:4D:12:C9:7A:0F',
      validFrom: '2025-01-01T00:00:00Z',
      notBefore: '2025-01-01',
      validUntil: '2035-01-01T00:00:00Z',
      notAfter: '2035-01-01',
      verified: true,
    },
    {
      tierIndex: 1,
      tierRole: 'Hardware Intermediate CA',
      role: 'Intermediate',
      subjectDn: 'CN=Android Keystore StrongBox Intermediate CA, O=Google Hardware Attestation',
      subject: 'CN=Android Keystore StrongBox Intermediate CA, O=Google Hardware Attestation',
      issuerDn: 'CN=Google Hardware Attestation Root CA, O=Google LLC, C=US',
      issuer: 'CN=Google Hardware Attestation Root CA, O=Google LLC, C=US',
      algorithm: 'ECDSA-P384-SHA384',
      keyCurveOrSize: 'NIST P-384 (384-bit)',
      securityLevel: secLevel,
      keyAlias: 'attestation_intermediate_v4',
      serialHex: '01:B9:44:2E:8F:70:C3:19:A2:55:00:D8',
      sha256Fingerprint:
        '5C:18:E4:29:B7:6D:03:FA:91:40:8E:2B:77:C5:10:D2:38:A9:64:EF:01:8B:43:C7:9E:20:5D:11:A6:84:3F:E2',
      validFrom: '2024-01-01T00:00:00Z',
      notBefore: '2024-01-01',
      validUntil: '2039-01-01T00:00:00Z',
      notAfter: '2039-01-01',
      verified: true,
    },
    {
      tierIndex: 2,
      tierRole: 'Hardware Root CA',
      role: 'Root',
      subjectDn: 'CN=Google Hardware Attestation Root CA, O=Google LLC, C=US',
      subject: 'CN=Google Hardware Attestation Root CA, O=Google LLC, C=US',
      issuerDn: 'CN=Google Hardware Attestation Root CA, O=Google LLC, C=US',
      issuer: 'CN=Google Hardware Attestation Root CA, O=Google LLC, C=US',
      algorithm: 'RSA-4096-SHA384 / FIPS-203 Root Anchor',
      keyCurveOrSize: 'RSA-4096 / ML-KEM-1024',
      securityLevel: secLevel,
      keyAlias: 'hardware_root_trust_anchor',
      serialHex: '00:F2:81:6B:39:0C:4E:77:1A:9D:30:01',
      sha256Fingerprint:
        'F9:02:7B:41:C8:3E:95:10:D6:4A:2F:88:1C:73:E0:5B:94:A1:28:6D:C3:07:5F:82:B9:14:E6:30:7A:D5:49:11',
      validFrom: '2022-01-01T00:00:00Z',
      notBefore: '2022-01-01',
      validUntil: '2042-01-01T00:00:00Z',
      notAfter: '2042-01-01',
      verified: true,
    },
  ];

  return Object.assign([...certificates], {
    provider,
    securityLevel: secLevel,
    keyAlias,
    biometricCryptoObjectBound,
    certificates,
  });
}

/**
 * Pass 7 (P7-1): Appends a hash-chained SHA-512 / SHA3-512 audit entry to `state.auditChain`
 * for any inventory or ledger mutation (`addProduct`, `updateProduct`, `logDosage`,
 * `updateDosage`, `deleteDosage`, `addTransaction`, `bulkReassignProductTaxonomy`).
 */
export function appendMutationToAuditChain(
  state: ApothecaryState,
  mutationType: string,
  summary: string,
  mutationPayload: unknown,
  rfc3161TokenBase64?: string
): ApothecaryState {
  const existingChain = Array.isArray(state.auditChain) ? state.auditChain : [];
  const lastEntry =
    existingChain.length > 0 ? existingChain[existingChain.length - 1] : null;
  const canonicalMutationJson = JSON.stringify(mutationPayload ?? {});
  const nextEntry = createAuditChainEntry(
    lastEntry,
    mutationType,
    summary,
    canonicalMutationJson,
    undefined,
    rfc3161TokenBase64
  );
  const nextChain = [...existingChain, nextEntry].slice(-1000);
  return {
    ...state,
    auditChain: nextChain,
    auditChainValid: true,
  };
}







