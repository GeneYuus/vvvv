import React, { useState, useEffect, useLayoutEffect, useMemo, useRef, useDeferredValue, useCallback } from 'react';
import { createPortal, flushSync } from 'react-dom';
import type {
  Product,
  CartStrainEntry,
  DosageLog,
  ApothecaryState,
  CustomerTransaction,
  PaymentStatus,
} from './types.ts';
import {
  loadStateFromStorage,
  saveStateToStorage,
  addProduct,
  updateProduct,
  deleteProduct,
  adjustProductStock,
  logDosage,
  updateDosage,
  deleteDosage,
  addCategory,
  updateCategory,
  deleteCategory,
  addCustomer,
  updateCustomer,
  deleteCustomer,
  updateBuyerTierRates,
  normalizeBuyerTierRates,
  CustomerInput,
  logTransaction,
  updateTransaction,
  settleTransactionBalance,
  updateTransactionLateFeePct,
  deleteTransaction,
  getDefaultInitialState,
  exportLogsToCsv,
  archiveProduct,
  restoreArchivedProduct,
  restoreArchivedBatchRemainingStock,
  isProductLowStock,
  isIncludedInCurrentBatchCostBasis,
  isProductReserved,
  getProductReserveHolder,
  computeProductPricingMath,
  computeCustomerCommissionAndReserveSummary,
  resolveTransactionCostBasis,
  matchesProductSearchAndTaxonomy,
  extractGlobalTaxonomyIndex,
  sortProductsByTaxonomyCriteria,
  renameTaxonomyRegistryItem,
  deleteTaxonomyRegistryItem,
  bulkReassignProductTaxonomy,
  rememberBrandInRegistry,
  rememberCartTypeInRegistry,
  rememberStrainsInRegistry,
  type ArchiveRestoreMode,
  type TaxonomySortOption,
} from './utils/apothecaryStore.ts';
import { useActiveChildModalCount } from './utils/modalCoordinator.ts';
import { Navbar, PrimaryPageTab, DynamicSearchScopeChip } from './components/Navbar.tsx';
import { ProductDetail } from './components/ProductDetail.tsx';
import { ProductModal } from './components/ProductModal.tsx';
import { DosageModal } from './components/DosageModal.tsx';
import { TransactionModal } from './components/TransactionModal.tsx';
import { CategoryModal } from './components/CategoryModal.tsx';
import { CustomerDatabaseModal } from './components/CustomerDatabaseModal.tsx';
import { QuickStockModal } from './components/QuickStockModal.tsx';
import { DeleteConfirmModal } from './components/DeleteConfirmModal.tsx';
import { LocalVaultFileModal } from './components/LocalVaultFileModal.tsx';
import { AndroidApkModal } from './components/AndroidApkModal.tsx';
import { WindowsAppModal } from './components/WindowsAppModal.tsx';
import { MarginsView } from './components/MarginsView.tsx';
import { CustomersView } from './components/CustomersView.tsx';
import { SettingsView } from './components/SettingsView.tsx';
import { HomeShowcaseView } from './components/HomeShowcaseView.tsx';
import { AllProductsView } from './components/AllProductsView.tsx';
import { VaultLockGateModal } from './components/VaultLockGateModal.tsx';
import { PersistentVaultSecurityBar } from './components/PersistentVaultSecurityBar.tsx';
import { SplashScreen, resetSplashBootLockForReplay } from './components/SplashScreen.tsx';
import { StockPdfModal } from './components/StockPdfModal.tsx';
import { FullVaultPlainTextExportModal } from './components/FullVaultPlainTextExportModal.tsx';
import { GeometricSigilLogo } from './components/GeometricSigilLogo.tsx';
import { EmptyFractalGlassLattice } from './components/EmptyFractalGlassLattice.tsx';
import { VoronoiPageHeaderBanner } from './components/VoronoiPageHeaderBanner.tsx';
import { mapWorkspacePageToBackdropSlot } from './utils/cliffordTorusShaderLibrary.ts';
import { Toast, type ToastStackItem } from './components/Toast.tsx';
import {
  encryptVaultState,
  loadVaultSecurityConfig,
  saveVaultSecurityConfig,
  createPasswordVerifier,
  getUnlockedVaultSession,
  setUnlockedVaultSession,
  saveLocalEncryptedVaultEnvelope,
  purgePlaintextFromLocalDisk,
  zeroizeSessionKeyCustody,
  type QuantumEncryptedEnvelope,
} from './utils/quantumCrypto.ts';
import {
  emergencyCloseDatabaseAndRevokeBiometrics,
  sealRamOnWindowClose,
  syncStateToActiveBiometricLease,
  VAULT_LOCK_BROADCAST_CHANNEL,
  runZeroPlaintextSecurityAudit,
  showPersistentVaultLockNotification,
  dismissPersistentVaultLockNotification,
  getValidBiometricQuickUnlockLease,
  recoverSessionPasswordFromActiveLease,
} from './utils/biometricQuickUnlock.ts';
import {
  syncVaultToLocalFile,
  parseVaultSyncFileContent,
  writeLiveLocalSyncFileIfLinked,
  hasLiveLocalSyncHandle,
  getLiveLocalSyncFilename,
  loadAutoBackupConfig,
  loadRollingAutoBackups,
  createRollingAutoBackup,
  readImportedVaultFileText,
  commitImportedVaultState,
  exportZeroUserdataLegacyLlmTemplate,
  registerLatestInMemoryVaultState,
  commitActiveVaultInPlaceAtomically,
  dispatchVaultDatabaseMutation,
  flushPendingVaultSaveBeforeSwitch,
  saveLocalEncryptedVaultMirror,
  broadcastLiveVaultState,
  subscribeToLiveVaultState,
  recordLocalStateMutationTimestamp,
  triggerSynchronousRamHandlePermissionRequest,
  seedDiagnosticVaultBaseline,
  dispatchDesktopSaveUiStatus,
  recordStoreMutationDiagnostic,
  flushSingleFlightVaultWriteQueue,
  wipeInMemoryFileSyncStateOnLock,
  hasNativeAndroidSafBridge,
  getActiveBoundPlaintextVaultSession,
  encryptAndWritePlaintextBoundVaultFile,
} from './utils/fileSync.ts';
import { FileSyncDiagnosticsModal } from './components/FileSyncDiagnosticsModal.tsx';
import {
  downloadFileUniversal,
  PlatformDesignMode,
  detectDefaultDesignMode,
  useNavigationLayoutMode,
  DESKTOP_ULTRA_COMPACT_BREAKPOINT_PX,
  isNarrowDesktopViewportWidth,
  VaultParityCore,
  isWindowBlurPrivacyVeilSuppressed,
  suppressWindowBlurPrivacyVeilTemporarily,
  clearWindowBlurPrivacyVeilSuppression,
  clearDomTextSelection,
  revokeAllEphemeralBlobUrls,
  wipeClipboardOnVaultLock,
} from './utils/platform.ts';
import {
  useFluentDpi,
  useContinuousSelfOptimization,
  resetWorkspaceScrollToTop,
} from './utils/fluentSizing.ts';
import { HxScrollScrubber } from './lib/hx-lagless-pwa-engine.ts';
import { useGlobalGlassPaneTilt } from './utils/glassPaneTilt.ts';
import {
  WifiOff,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';
import {
  EmeraldGlassAddProductSvg,
} from './components/EmeraldGlassIcons.tsx';
import { TelegramLiquidGlassTabBar } from './components/TelegramLiquidGlassTabBar.tsx';
import {
  globalNotificationQueue,
  dispatchForegroundToastVisibility,
  FOREGROUND_TOAST_DISPLAY_DURATION_MS,
} from './utils/notificationCoordinator.ts';
import {
  sealActiveModalDraftBeforeLock,
  consumeSealedModalDraftAfterUnlock,
  wipeSealedModalDraftCapsule,
  captureActiveDomScrollOffsets,
  beginContinuityRestoreFocusGuard,
  scheduleSettledScrollRestore,
  type EphemeralModalKind,
} from './utils/ephemeralModalDraftVault.ts';
import {
  getPersistedSectionOpenState,
  setPersistedSectionOpenState,
  getAllPersistedSectionOpenStates,
} from './utils/collapseStateStore.ts';
import {
  createEmptyNavigationMemory,
  getSavedSurfaceScrollOffset,
  recordSurfaceScrollOffset,
  openProductOnTab,
  resolveTabSwitchTarget,
  closeOpenProductOnTab,
  pruneDeletedProductFromNavigationMemory,
  scrubNavigationMemoryOnLock,
  type NavigationMemoryState,
  type NavScrollSnapshot,
} from './utils/navigationMemory.ts';

export default function App() {
  useGlobalGlassPaneTilt();
  useFluentDpi();
  const [state, setState] = useState<ApothecaryState>(() => ({
    version: 2,
    products: [],
    logs: [],
    categories: [],
    customers: [],
    transactions: [],
  }));
  const [isVaultLocked, setIsVaultLocked] = useState<boolean>(true);
  const [lockTeardownGeneration, setLockTeardownGeneration] = useState<number>(0);
  const [isWindowPrivacyVeilActive, setIsWindowPrivacyVeilActive] = useState<boolean>(false);
  const [lockFlushError, setLockFlushError] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<'dashboard' | 'detail'>('dashboard');
  const [activePage, setActivePage] = useState<PrimaryPageTab>('stash');
  const [activeProductId, setActiveProductId] = useState<string | null>(null);
  const [isDesktopSidebarCollapsed, setIsDesktopSidebarCollapsed] = useState<boolean>(() => {
    try {
      return typeof window !== 'undefined' ? window.localStorage.getItem('rh_desktop_sidebar_collapsed') !== 'false' : true;
    } catch {
      return true;
    }
  });
  const isDesktopSidebarCollapsedRef = useRef<boolean>(isDesktopSidebarCollapsed);
  isDesktopSidebarCollapsedRef.current = isDesktopSidebarCollapsed;
  const desktopSidebarTransitionLockUntilRef = useRef<number>(0);
  const [desktopViewportWidth, setDesktopViewportWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1440
  );
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let rafId: number | null = null;
    const syncViewportWidth = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        setDesktopViewportWidth(window.innerWidth);
      });
    };
    setDesktopViewportWidth(window.innerWidth);
    window.addEventListener('resize', syncViewportWidth, { passive: true });
    return () => {
      window.removeEventListener('resize', syncViewportWidth);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);
  const handleSetDesktopSidebarCollapsed = useCallback((nextCollapsed: boolean) => {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now < desktopSidebarTransitionLockUntilRef.current) {
      return;
    }
    if (isDesktopSidebarCollapsedRef.current === nextCollapsed) {
      return;
    }
    desktopSidebarTransitionLockUntilRef.current = now + 320;
    isDesktopSidebarCollapsedRef.current = nextCollapsed;
    setIsDesktopSidebarCollapsed(nextCollapsed);
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('rh_desktop_sidebar_collapsed', nextCollapsed ? 'true' : 'false');
      }
    } catch {
      // Non-fatal storage error
    }
  }, []);
  const handleToggleDesktopSidebarCollapsed = useCallback(() => {
    handleSetDesktopSidebarCollapsed(!isDesktopSidebarCollapsedRef.current);
  }, [handleSetDesktopSidebarCollapsed]);

  useEffect(() => {
    if (isVaultLocked || typeof window === 'undefined' || typeof document === 'undefined') {
      setIsWindowPrivacyVeilActive(false);
      return;
    }

    const onGlobalClickCapture = (ev: MouseEvent) => {
      const target = ev.target as HTMLElement | null;
      if (!target) return;
      if (
        target instanceof HTMLInputElement &&
        target.type === 'file'
      ) {
        suppressWindowBlurPrivacyVeilTemporarily(8000);
      }
    };

    const isSpotlightOrAltChordInFlight = () => {
      if (typeof window === 'undefined') return false;
      const w = window as any;
      if (Date.now() < Number(w.__RH_SUPPRESS_BLUR_UNTIL_TS__ || 0)) {
        return true;
      }
      const nowPerf =
        typeof performance !== 'undefined' ? performance.now() : Date.now();
      const lastKeydown = Math.max(
        Number(w.__RH_SPOTLIGHT_KEYDOWN_HANDLED_TS__ || 0),
        Number(w.__RH_EARLY_SPOTLIGHT_TS__ || 0),
        Number(w.__RH_ALT_CHORD_ARMED_TS__ || 0)
      );
      return lastKeydown > 0 && Math.abs(nowPerf - lastKeydown) < 1200;
    };

    const handleWindowBlur = () => {
      if (isWindowBlurPrivacyVeilSuppressed() || isSpotlightOrAltChordInFlight()) {
        return;
      }
      setIsWindowPrivacyVeilActive(true);
    };

    const handleWindowFocus = () => {
      if (!isSpotlightOrAltChordInFlight()) {
        clearWindowBlurPrivacyVeilSuppression();
      }
      setIsWindowPrivacyVeilActive(false);
    };

    const handleSpotlightDismissVeil = () => {
      suppressWindowBlurPrivacyVeilTemporarily(1200);
      setIsWindowPrivacyVeilActive(false);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        if (
          !isWindowBlurPrivacyVeilSuppressed() &&
          !isSpotlightOrAltChordInFlight()
        ) {
          setIsWindowPrivacyVeilActive(true);
        }
      } else if (document.hasFocus()) {
        if (!isSpotlightOrAltChordInFlight()) {
          clearWindowBlurPrivacyVeilSuppression();
        }
        setIsWindowPrivacyVeilActive(false);
      }
    };

    window.addEventListener('click', onGlobalClickCapture, true);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('focus', handleWindowFocus);
    window.addEventListener(
      'rh-desktop-spotlight-toggle',
      handleSpotlightDismissVeil
    );
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('click', onGlobalClickCapture, true);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('focus', handleWindowFocus);
      window.removeEventListener(
        'rh-desktop-spotlight-toggle',
        handleSpotlightDismissVeil
      );
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isVaultLocked]);
  const [expandedStrainProductIds, setExpandedStrainProductIds] = useState<
    Record<string, boolean>
  >(() => {
    const allPersisted = getAllPersistedSectionOpenStates();
    const initialMap: Record<string, boolean> = {};
    for (const [key, val] of Object.entries(allPersisted)) {
      if (key.startsWith('strain-box:')) {
        const prodId = key.slice('strain-box:'.length);
        if (prodId) {
          initialMap[prodId] = val;
        }
      }
    }
    return initialMap;
  });
  const handleToggleProductStrainBox = useCallback(
    (productId: string, nextOpen?: boolean) => {
      if (!productId) return;
      setExpandedStrainProductIds((prev) => {
        const current =
          productId in prev
            ? prev[productId]
            : getPersistedSectionOpenState(`strain-box:${productId}`, true);
        const target = typeof nextOpen === 'boolean' ? nextOpen : !current;
        setPersistedSectionOpenState(`strain-box:${productId}`, target);
        if (current === target && productId in prev) return prev;
        return {
          ...prev,
          [productId]: target,
        };
      });
    },
    []
  );
  useEffect(() => {
    if (isVaultLocked || state.products.length === 0) return;
    setExpandedStrainProductIds((prev) => {
      let mutated = false;
      const next = { ...prev };
      for (const p of state.products) {
        if (!p.id || p.id in next) continue;
        const persisted = getPersistedSectionOpenState(`strain-box:${p.id}`, true);
        if (persisted !== true) {
          next[p.id] = persisted;
          mutated = true;
        }
      }
      return mutated ? next : prev;
    });
  }, [isVaultLocked, state.products]);
  const [navDirection, setNavDirection] = useState<'forward' | 'backward'>('forward');
  const [navStepCounter, setNavStepCounter] = useState<number>(0);
  const [isNestedReturnTransition, setIsNestedReturnTransition] =
    useState<boolean>(false);
  const [isCascadeActive, setIsCascadeActive] = useState<boolean>(false);
  const [isUnlockCardEntranceActive, setIsUnlockCardEntranceActive] =
    useState<boolean>(false);
  const [isUnlockMorphHandoffActive, setIsUnlockMorphHandoffActive] =
    useState<boolean>(false);
  const [isUnlockShaderDeferred, setIsUnlockShaderDeferred] =
    useState<boolean>(false);
  const cascadeActiveTimerRef = useRef<number | null>(null);
  const unlockEntranceTimerRef = useRef<number | null>(null);
  const unlockShaderWarmupTimerRef = useRef<number | null>(null);
  const workspaceStageRef = useRef<HTMLDivElement | null>(null);
  useContinuousSelfOptimization(
    `${activeView}-${activePage}-${activeProductId || 'root'}-${navStepCounter}`
  );
  const [navHistoryStack, setNavHistoryStack] = useState<
    Array<{
      page: PrimaryPageTab;
      view: 'dashboard' | 'detail';
      productId: string | null;
      label: string;
    }>
  >([]);
  const navHistoryStackRef = useRef(navHistoryStack);
  navHistoryStackRef.current = navHistoryStack;
  const activePageRef = useRef(activePage);
  activePageRef.current = activePage;
  const activeViewRef = useRef(activeView);
  activeViewRef.current = activeView;
  const activeProductIdRef = useRef(activeProductId);
  activeProductIdRef.current = activeProductId;
  const lastBackNavigationTsRef = useRef<number>(0);
  const [viewExitDirection, setViewExitDirection] = useState<
    'forward' | 'backward' | null
  >(null);
  const [viewTransitionPhase, setViewTransitionPhase] = useState<'exit' | 'enter'>('enter');
  const viewTransitionTimerRef = useRef<number | null>(null);
  const viewExitPhaseTimerRef = useRef<number | null>(null);
  const pendingViewApplyRef = useRef<(() => void) | null>(null);

  // Consolidated Vault Unlock Status Banner (Integrated into PersistentVaultSecurityBar — eliminates duplicate bottom toast)
  const [unlockBannerMessage, setUnlockBannerMessage] = useState<string | null>(
    null
  );
  const unlockBannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const triggerConsolidatedUnlockBanner = (msg: string) => {
    if (unlockBannerTimerRef.current) {
      clearTimeout(unlockBannerTimerRef.current);
    }
    setUnlockBannerMessage(msg);
    unlockBannerTimerRef.current = setTimeout(() => {
      setUnlockBannerMessage(null);
      unlockBannerTimerRef.current = null;
    }, 6500);
  };

  // Splash Screen State — skips redundant loading screen once seen in session or when ?autostart=1 is set
  const [showSplash, setShowSplash] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      if (window.location.search.includes('autostart=1')) {
        return false;
      }
      try {
        if (window.sessionStorage?.getItem('hasSeenSplash') === 'true') {
          return false;
        }
      } catch {}
    }
    return true;
  });
  const [splashHandoffActive, setSplashHandoffActive] = useState<boolean>(false);

  // Unified Dark-Emerald Design System + Device-Aware Navigation Routing ('top-bar' on Mouse/Desktop EXE vs 'bottom-bar' on Touch/APK)
  const navLayoutMode = useNavigationLayoutMode();
  const [designMode, setDesignMode] = useState<PlatformDesignMode>(() =>
    detectDefaultDesignMode()
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    VaultParityCore.verifyFeatureContract();
    const syncNativeOsDesign = () => {
      const detected = detectDefaultDesignMode();
      setDesignMode((prev) => (prev === detected ? prev : detected));
    };
    window.addEventListener('resize', syncNativeOsDesign);
    return () => window.removeEventListener('resize', syncNativeOsDesign);
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined' || !document.documentElement) return;
    const isAndroidMode = designMode === 'android-m3';
    document.documentElement.classList.toggle('theme-android-m3', isAndroidMode);
    document.documentElement.classList.toggle('theme-windows-fluent', !isAndroidMode);
    document.body?.classList.toggle('theme-android-m3', isAndroidMode);
    document.body?.classList.toggle('theme-windows-fluent', !isAndroidMode);
  }, [designMode]);

  // Search & filter — decoupled via useDeferredValue so input keystrokes never block on list filtering
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [activeSearchScope, setActiveSearchScope] = useState<string>('ALL');

  // Modals state
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [focusedStrainIdForModal, setFocusedStrainIdForModal] = useState<
    string | null
  >(null);

  const [isDosageModalOpen, setIsDosageModalOpen] = useState(false);
  const [selectedProductIdForDose, setSelectedProductIdForDose] = useState<string>('');
  const [preselectedCartStrainIdForDose, setPreselectedCartStrainIdForDose] =
    useState<string | null>(null);
  const [editingLog, setEditingLog] = useState<DosageLog | null>(null);

  const [isTransactionModalOpen, setIsTransactionModalOpen] = useState(false);
  const [selectedProductIdForTx, setSelectedProductIdForTx] = useState<string>('');
  const [preselectedCustomerIdForTx, setPreselectedCustomerIdForTx] = useState<
    string | null
  >(null);
  const [editingTransaction, setEditingTransaction] =
    useState<CustomerTransaction | null>(null);

  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  const [isBuyerProfileModalOpen, setIsBuyerProfileModalOpen] = useState(false);
  const [isDetailEditMode, setIsDetailEditMode] = useState(false);

  const [isQuickStockOpen, setIsQuickStockOpen] = useState(false);
  const [productForStock, setProductForStock] = useState<Product | null>(null);

  const [isApkModalOpen, setIsApkModalOpen] = useState(false);
  const [isWindowsModalOpen, setIsWindowsModalOpen] = useState(false);
  const [isStockPdfOpen, setIsStockPdfOpen] = useState(false);
  const [isCsvExportAuthModalOpen, setIsCsvExportAuthModalOpen] =
    useState(false);
  const [stockPdfCustomerId, setStockPdfCustomerId] = useState<string | null>(
    null
  );

  const handleOpenStockPdf = (customerId?: string) => {
    setStockPdfCustomerId(customerId || null);
    setIsStockPdfOpen(true);
  };

  const [deleteModalState, setDeleteModalState] = useState<{
    isOpen: boolean;
    type: 'product' | 'log' | 'transaction';
    item: Product | DosageLog | CustomerTransaction | null;
  }>({ isOpen: false, type: 'product', item: null });

  // Mandatory Double Confirmation Modal State for Settling Partial Payment Balances
  const [pendingSettleTransaction, setPendingSettleTransaction] =
    useState<CustomerTransaction | null>(null);

  // First-Save Master Password Setup Modal for immediately hydrated plaintext .qvault / .json files
  const [isFirstSavePasswordModalOpen, setIsFirstSavePasswordModalOpen] =
    useState(false);
  const [firstSaveNewPassword, setFirstSaveNewPassword] = useState('');
  const [firstSaveConfirmPassword, setFirstSaveConfirmPassword] = useState('');
  const [firstSavePasswordHint, setFirstSavePasswordHint] = useState('');
  const [showFirstSavePasswords, setShowFirstSavePasswords] = useState(false);
  const [firstSaveError, setFirstSaveError] = useState<string | null>(null);
  const [isFirstSaveBusy, setIsFirstSaveBusy] = useState(false);

  // Toast & Stacked Non-Overlapping Toast Queue
  const [toast, setToast] = useState<{
    message: string;
    isError?: boolean;
    visible: boolean;
  }>({
    message: '',
    isError: false,
    visible: false,
  });
  const [toastStack, setToastStack] = useState<ToastStackItem[]>([]);
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastStackTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map()
  );
  const lastToastPushAtRef = useRef<number>(0);

  // Local Vault File & Auto-Backup Manager state
  const [isLocalVaultModalOpen, setIsLocalVaultModalOpen] = useState(false);
  const [pendingImportEnvelope, setPendingImportEnvelope] =
    useState<QuantumEncryptedEnvelope | null>(null);
  const [pendingImportFilename, setPendingImportFilename] = useState<
    string | null
  >(null);
  const [autoSyncEnabled, setAutoSyncEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('rh_local_autosync') !== 'false';
    } catch {
      return true;
    }
  });
  const syncTimeoutRef = useRef<any>(null);
  const encryptDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const encryptSeqRef = useRef<number>(0);
  const lastDispatchedMutationStateRef = useRef<ApothecaryState | null>(null);
  const [vaultStoreRevision, setVaultStoreRevision] = useState<number>(0);
  const vaultStoreRevisionRef = useRef<number>(0);
  const lastMutationReasonRef = useRef<string>('Committed Store Mutation');
  const latestCommittedStateRef = useRef<ApothecaryState>(state);
  latestCommittedStateRef.current = state;

  const handleToggleAutoSync = (enabled: boolean) => {
    setAutoSyncEnabled(enabled);
    try {
      localStorage.setItem('rh_local_autosync', String(enabled));
    } catch (_) {}
  };

  const handleRestoreFromLocalSync = (restoredState: ApothecaryState) => {
    if (isVaultLocked) return;
    setIsLocalVaultModalOpen(false);
    setPendingImportEnvelope(null);
    setPendingImportFilename(null);
    commitInventoryMutation(restoredState, 'Restored via Local Vault File Manager');
    showToast('Restored dispensary vault from local backup! 🌿');
  };

  // Offline detection & Reactive Live File Handle Sync Tick
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [, setFileSyncTick] = useState(0);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    const handleFileSyncUpdated = () => setFileSyncTick((t) => t + 1);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('re-file-sync-updated', handleFileSyncUpdated);
    window.addEventListener(
      'rh-vault-overwritten-in-place',
      handleFileSyncUpdated
    );
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('re-file-sync-updated', handleFileSyncUpdated);
      window.removeEventListener(
        'rh-vault-overwritten-in-place',
        handleFileSyncUpdated
      );
    };
  }, []);

  // Zero-Plaintext Audit & Immediate App-Close RAM Seal + Persistent Notification Listener
  useEffect(() => {
    runZeroPlaintextSecurityAudit();

    const handleWindowCloseSeal = () => {
      sealRamOnWindowClose();
    };

    const handlePageHideDeferredSeal = () => {
      queueMicrotask(() => {
        sealRamOnWindowClose();
      });
    };

    const handleInstantEmergencySeal = () => {
      void executeUnifiedVaultLock({
        revokePinLease: true,
        reason: 'Emergency Quick-Seal Flush',
      });
    };

    const handleHostAffinityTamperSeal = () => {
      latestHostAffinityTamperSealRef.current();
    };

    window.addEventListener('beforeunload', handleWindowCloseSeal);
    window.addEventListener('pagehide', handlePageHideDeferredSeal);
    window.addEventListener(
      'rh-host-affinity-tampered',
      handleHostAffinityTamperSeal
    );
    (window as any).__RESCRIPTING_EMERGENCY_LOCK__ = handleInstantEmergencySeal;
    (window as any).__rhEmergencyLockFromNotification = handleInstantEmergencySeal;

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        bc = new BroadcastChannel(VAULT_LOCK_BROADCAST_CHANNEL);
        bc.onmessage = (ev) => {
          if (ev.data?.type === 'EMERGENCY_SEAL_AND_REVOKE_BIOMETRICS') {
            clearDomTextSelection();
            revokeAllEphemeralBlobUrls();
            wipeClipboardOnVaultLock();
            zeroizeSessionKeyCustody();
            flushSync(() => {
              setState({
                version: 2,
                products: [],
                logs: [],
                categories: [],
                customers: [],
                transactions: [],
              });
              setIsVaultLocked(true);
            });
            flushSync(() => {
              setLockTeardownGeneration((gen) => gen + 1);
            });
          }
        };
      } catch {}
    }

    const onSwMessage = (ev: MessageEvent) => {
      if (ev.data?.type === 'EMERGENCY_SEAL_AND_REVOKE_BIOMETRICS') {
        handleInstantEmergencySeal();
      }
    };
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', onSwMessage);
    }

    const handleFatalErrorSeal = (ev?: Event) => {
      const errEvent = ev as ErrorEvent | undefined;
      const rejEvent = ev as PromiseRejectionEvent | undefined;
      const reason = rejEvent?.reason;
      const name = String(
        reason?.name || errEvent?.error?.name || ''
      );
      const msg = String(
        errEvent?.message || reason?.message || reason || ''
      );
      // Ignore benign non-fatal browser events (cancelled file pickers, ResizeObserver notices,
      // disabled HMR WebSockets) so background preview noise never wipes active unlock sessions.
      if (
        name === 'AbortError' ||
        /ResizeObserver loop|WebSocket|vite-hmr|Script error\.?$/i.test(msg)
      ) {
        return;
      }
      sealRamOnWindowClose();
    };
    window.addEventListener('error', handleFatalErrorSeal);
    window.addEventListener('unhandledrejection', handleFatalErrorSeal);

    return () => {
      window.removeEventListener('beforeunload', handleWindowCloseSeal);
      window.removeEventListener('pagehide', handlePageHideDeferredSeal);
      window.removeEventListener(
        'rh-host-affinity-tampered',
        handleHostAffinityTamperSeal
      );
      window.removeEventListener('error', handleFatalErrorSeal);
      window.removeEventListener('unhandledrejection', handleFatalErrorSeal);
      if (bc) bc.close();
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', onSwMessage);
      }
    };
  }, []);

  // Cross-Window / Desktop .EXE & APK Live Sync Subscription
  const isApplyingExternalSyncRef = useRef<boolean>(false);

  useEffect(() => {
    if (isVaultLocked) return;

    const unsubscribeLive = subscribeToLiveVaultState((incomingState) => {
      isApplyingExternalSyncRef.current = true;
      setState(incomingState);
      setTimeout(() => {
        isApplyingExternalSyncRef.current = false;
      }, 60);
    });

    return () => {
      unsubscribeLive();
    };
  }, [isVaultLocked]);

  // Track immediate login gate transition so heavy HKDF/SHA3/JSON.stringify/IPC sync
  // is deferred until after the 760ms Login -> Home Screen entrance animation settles.
  const justUnlockedFromGateRef = useRef<boolean>(false);

  // Keep in-memory state ref and Quick PIN lease synchronized while unlocked (Zero disk writes on unlock)
  useEffect(() => {
    if (isVaultLocked) return;
    registerLatestInMemoryVaultState(state);
    if (justUnlockedFromGateRef.current) {
      justUnlockedFromGateRef.current = false;
      const deferredTimer = window.setTimeout(() => {
        purgePlaintextFromLocalDisk();
      }, 820);
      return () => {
        window.clearTimeout(deferredTimer);
      };
    }
    purgePlaintextFromLocalDisk();
    syncStateToActiveBiometricLease(state).catch(() => {});
  }, [state, isVaultLocked]);

  // Section 4 Rolling Sync: Single subscription on the store revision counter (coalesces ~250ms, then enqueues newest snapshot into the single-flight write queue)
  useEffect(() => {
    if (isVaultLocked || vaultStoreRevision === 0) return;

    if (encryptDebounceRef.current) {
      clearTimeout(encryptDebounceRef.current);
      encryptDebounceRef.current = null;
    }

    encryptDebounceRef.current = setTimeout(() => {
      encryptDebounceRef.current = null;
      const latestSnapshot = latestCommittedStateRef.current;
      const reason = lastMutationReasonRef.current || `Store Revision #${vaultStoreRevision}`;
      const session = getUnlockedVaultSession();

      if (!isApplyingExternalSyncRef.current) {
        recordLocalStateMutationTimestamp();
        broadcastLiveVaultState(latestSnapshot);
        if (!session?.password) {
          // Vault was hydrated directly from a plaintext .qvault / .json export:
          // Prompt the user to establish a Master Password on their first save/mutation.
          setFirstSaveError(null);
          setIsFirstSavePasswordModalOpen(true);
          return;
        }
        commitActiveVaultInPlaceAtomically(latestSnapshot, {
          explicitPassword: session?.password,
          reason,
          trigger: 'autosave',
          autoBindHandleOnGesture: false,
        })
          .then((res) => {
            if (!res.success) {
              globalNotificationQueue.onPhysicalSaveFailed();
            }
          })
          .catch((err: any) => {
            globalNotificationQueue.onPhysicalSaveFailed();
            console.error(
              `[FileSync][WriteQueue] Unhandled rejection in commitActiveVaultInPlaceAtomically — err.name="${err?.name || 'Error'}" err.message="${err?.message || String(err)}"`
            );
            dispatchDesktopSaveUiStatus({
              status: 'error',
              error: `${err?.name || 'Error'}: ${err?.message || 'Auto-save failed'}`,
            });
          });
      }
    }, 250);

    return () => {
      if (encryptDebounceRef.current) {
        clearTimeout(encryptDebounceRef.current);
        encryptDebounceRef.current = null;
      }
    };
  }, [vaultStoreRevision, isVaultLocked]);

  // Item 4d: 15-minute background setInterval calling writeLiveLocalSyncFileIfLinked removed;
  // every store mutation goes through the single-flight write queue.

  const pushStackedToast = useCallback(
    (message: string, isError = false, explicitStaggerMs?: number) => {
      const now = Date.now();
      const elapsed = now - lastToastPushAtRef.current;
      const staggerMs =
        typeof explicitStaggerMs === 'number'
          ? explicitStaggerMs
          : elapsed < 350
            ? 120
            : 0;
      lastToastPushAtRef.current = now + staggerMs;

      const enqueueItem = () => {
        const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        setToast({ message, isError, visible: true });
        setToastStack((prev) => {
          const filtered = prev.filter((item) => item.message !== message);
          return [...filtered, { id, message, isError }].slice(-3);
        });
        dispatchForegroundToastVisibility(true);

        const dismissTimer = setTimeout(() => {
          toastStackTimersRef.current.delete(id);
          setToastStack((prev) => {
            const next = prev.filter((item) => item.id !== id);
            if (next.length === 0) {
              globalNotificationQueue.dismissActiveToast();
              setToast((curr) => ({ ...curr, visible: false }));
              dispatchForegroundToastVisibility(false);
            }
            return next;
          });
        }, FOREGROUND_TOAST_DISPLAY_DURATION_MS);

        toastStackTimersRef.current.set(id, dismissTimer);
      };

      if (staggerMs > 0) {
        const staggerTimer = setTimeout(enqueueItem, staggerMs);
        toastStackTimersRef.current.set(
          `stagger_${Date.now()}_${Math.random()}`,
          staggerTimer
        );
      } else {
        enqueueItem();
      }
    },
    []
  );

  const activateForegroundToastDisplay = useCallback(
    (message: string, isError = false) => {
      pushStackedToast(message, isError);
    },
    [pushStackedToast]
  );

  useEffect(() => {
    const handlePhysicalOverwriteStarted = (ev: Event) => {
      // On Android APK, never hide active stacked toasts when physical overwrite starts;
      // Android APK stacks the action toast and the save confirmation toast vertically.
      if (hasNativeAndroidSafBridge()) return;
      const custom = ev as CustomEvent<{ usedLiveHandle?: boolean }>;
      if (custom.detail?.usedLiveHandle !== true) return;
      // Ensure any prior foreground toast yields immediately while the emerald save checkmark pulses on Desktop
      if (toastTimeoutRef.current) {
        clearTimeout(toastTimeoutRef.current);
        toastTimeoutRef.current = null;
      }
      setToast((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      setToastStack([]);
      dispatchForegroundToastVisibility(false);
    };

    const handleSavePulseComplete = () => {
      const { dequeuedToast } =
        globalNotificationQueue.onSaveCheckmarkPulseCompleted();
      if (dequeuedToast && dequeuedToast.visible) {
        activateForegroundToastDisplay(
          dequeuedToast.message,
          dequeuedToast.isError
        );
      }
    };

    const handleSaveStatusEvent = (ev: Event) => {
      const custom = ev as CustomEvent<{ status?: string }>;
      if (
        custom.detail?.status === 'error' ||
        custom.detail?.status === 'permission-required'
      ) {
        globalNotificationQueue.onPhysicalSaveFailed();
      }
    };

    const handleAndroidApkVaultSaved = (ev: Event) => {
      const custom = ev as CustomEvent<{
        ok?: boolean;
        filename?: string;
        slotNumber?: number;
        usedSubfolderFallback?: boolean;
        error?: string;
      }>;
      const detail = custom.detail;
      if (!detail) return;
      if (detail.ok) {
        const slotTag =
          typeof detail.slotNumber === 'number'
            ? ` + Snapshot #${String(detail.slotNumber).padStart(2, '0')}`
            : '';
        const folderLabel = detail.usedSubfolderFallback
          ? 'Downloads/QVaultSnapshots'
          : 'Downloads & QVaultSnapshots';
        pushStackedToast(
          `Saved ${detail.filename || 'Vault'}${slotTag} (${folderLabel})`,
          false,
          120
        );
      } else if (detail.error) {
        pushStackedToast(`Save error: ${detail.error}`, true, 120);
      }
    };

    window.addEventListener(
      'rh-vault-overwritten-in-place',
      handlePhysicalOverwriteStarted
    );
    window.addEventListener(
      'rh-save-checkmark-pulse-complete',
      handleSavePulseComplete
    );
    window.addEventListener('rh-vault-save-status', handleSaveStatusEvent);
    window.addEventListener(
      'rh-android-apk-vault-saved',
      handleAndroidApkVaultSaved
    );
    return () => {
      window.removeEventListener(
        'rh-vault-overwritten-in-place',
        handlePhysicalOverwriteStarted
      );
      window.removeEventListener(
        'rh-save-checkmark-pulse-complete',
        handleSavePulseComplete
      );
      window.removeEventListener('rh-vault-save-status', handleSaveStatusEvent);
      window.removeEventListener(
        'rh-android-apk-vault-saved',
        handleAndroidApkVaultSaved
      );
      if (toastTimeoutRef.current) {
        clearTimeout(toastTimeoutRef.current);
        toastTimeoutRef.current = null;
      }
      toastStackTimersRef.current.forEach((timer) => clearTimeout(timer));
      toastStackTimersRef.current.clear();
    };
  }, [activateForegroundToastDisplay, pushStackedToast]);

  const showToast = (message: string, isError = false) => {
    // On Android APK, show the action toast immediately and stack the physical save/snapshot
    // confirmation toast below it (120ms stagger) without waiting for the desktop top-bar pulse.
    if (hasNativeAndroidSafBridge()) {
      pushStackedToast(message, isError, 0);
      return;
    }

    const awaitingPhysicalSave =
      !isError &&
      globalNotificationQueue.isAwaitingPhysicalSaveForCurrentTurn(
        vaultStoreRevisionRef.current
      );
    const decision = globalNotificationQueue.requestToast(message, isError, {
      awaitingPhysicalSave,
      revision: vaultStoreRevisionRef.current,
    });
    if (decision.action === 'staged-for-post-save') {
      if (toastTimeoutRef.current) {
        clearTimeout(toastTimeoutRef.current);
        toastTimeoutRef.current = null;
      }
      setToast((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      setToastStack([]);
      dispatchForegroundToastVisibility(false);
      return;
    }
    activateForegroundToastDisplay(
      decision.activeToast.message,
      decision.activeToast.isError
    );
  };

  const splashHandoffFiredRef = useRef<boolean>(false);

  const handleSplashShadeInHandoff = useCallback(() => {
    if (splashHandoffFiredRef.current) return;
    splashHandoffFiredRef.current = true;
    setSplashHandoffActive(true);
  }, []);

  const handleSplashComplete = useCallback(() => {
    setShowSplash(false);
    setSplashHandoffActive(false);
    if (typeof window !== 'undefined' && window.sessionStorage) {
      sessionStorage.setItem('hasSeenSplash', 'true');
    }
  }, []);

  // Active vs. Archived Products Partition
  const activeProducts = useMemo(
    () => state.products.filter((p) => !p.isArchived),
    [state.products]
  );

  const archivedProducts = useMemo(
    () => state.products.filter((p) => Boolean(p.isArchived)),
    [state.products]
  );

  // Active product calculation
  const activeProduct = useMemo(() => {
    if (!activeProductId) return null;
    return state.products.find((p) => p.id === activeProductId) || null;
  }, [state.products, activeProductId]);

  // Global Search-Integrated Taxonomy Filter & Sort State
  const [selectedBrandFilter, setSelectedBrandFilter] = useState<string>('');
  const [selectedStrainFilter, setSelectedStrainFilter] = useState<string>('');
  const [selectedProductTypeFilter, setSelectedProductTypeFilter] =
    useState<string>('');
  const [selectedCreationOptionFilter, setSelectedCreationOptionFilter] =
    useState<string>('');
  const [taxonomySort, setTaxonomySort] =
    useState<TaxonomySortOption>('default');

  const handleResetTaxonomyFilters = useCallback(() => {
    setSelectedBrandFilter('');
    setSelectedStrainFilter('');
    setSelectedProductTypeFilter('');
    setSelectedCreationOptionFilter('');
    setTaxonomySort('default');
  }, []);

  const globalTaxonomyIndex = useMemo(
    () =>
      extractGlobalTaxonomyIndex(
        activeProducts,
        state.savedBrands,
        state.savedCreationOptions,
        state.savedCartTypes,
        state.savedStrains
      ),
    [
      activeProducts,
      state.savedBrands,
      state.savedCreationOptions,
      state.savedCartTypes,
      state.savedStrains,
    ]
  );

  const logsByProductId = useMemo(() => {
    const map = new Map<string, DosageLog[]>();
    for (let i = 0; i < state.logs.length; i++) {
      const l = state.logs[i];
      const existing = map.get(l.productId);
      if (existing) {
        existing.push(l);
      } else {
        map.set(l.productId, [l]);
      }
    }
    return map;
  }, [state.logs]);

  const [mountedTabs, setMountedTabs] = useState<Record<PrimaryPageTab, boolean>>({
    stash: true,
    products: false,
    margins: false,
    customers: false,
    settings: false,
  });

  useEffect(() => {
    setMountedTabs((prev) =>
      prev[activePage] ? prev : { ...prev, [activePage]: true }
    );
  }, [activePage]);

  // Idle Tab Pre-Warming (Desktop & Android):
  // Once the unlock fade completes, silently pre-mount remaining primary tabs (including Settings)
  // across staggered idle slices so switching to Settings never incurs a cold React mount mid-morph.
  useEffect(() => {
    if (isVaultLocked || isUnlockMorphHandoffActive) return;
    const tabsToPrewarm: PrimaryPageTab[] = [
      'settings',
      'products',
      'customers',
      'margins',
    ];
    const timers: number[] = [];
    tabsToPrewarm.forEach((tab, idx) => {
      const t = window.setTimeout(() => {
        setMountedTabs((prev) => (prev[tab] ? prev : { ...prev, [tab]: true }));
      }, 140 + idx * 90);
      timers.push(t);
    });
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [isVaultLocked, isUnlockMorphHandoffActive]);

  // Filtering (operates on active, non-archived products using non-blocking deferredSearchQuery)
  const filteredProducts = useMemo(() => {
    const q = deferredSearchQuery.toLowerCase().trim();
    const matched = activeProducts.filter((p) => {
      const prodLogs = logsByProductId.get(p.id) || [];
      const matchesSearch = matchesProductSearchAndTaxonomy(
        p,
        {
          query: q,
          brand: selectedBrandFilter || null,
          strain: selectedStrainFilter || null,
          productType: selectedProductTypeFilter || null,
          creationOption: selectedCreationOptionFilter || null,
        },
        prodLogs
      );

      if (!matchesSearch) return false;

      if (tagFilter && (!p.tags || !p.tags.includes(tagFilter))) {
        return false;
      }

      if (categoryFilter === 'LOW_STOCK') {
        return isProductLowStock(p);
      }
      if (categoryFilter === 'OPEN') {
        return !isProductReserved(p);
      }
      if (categoryFilter === 'RESERVED') {
        return isProductReserved(p);
      }
      if (categoryFilter === 'ARCHIVED') {
        return true;
      }
      if (categoryFilter !== 'ALL') {
        return p.category.toLowerCase() === categoryFilter.toLowerCase();
      }
      return true;
    });
    return sortProductsByTaxonomyCriteria(matched, taxonomySort, state.logs);
  }, [
    activeProducts,
    deferredSearchQuery,
    categoryFilter,
    tagFilter,
    state.logs,
    selectedBrandFilter,
    selectedStrainFilter,
    selectedProductTypeFilter,
    selectedCreationOptionFilter,
    taxonomySort,
  ]);

  // All distinct product tags
  const allProductTags = useMemo(() => {
    const set = new Set<string>();
    activeProducts.forEach((p) => {
      p.tags?.forEach((t) => set.add(t));
    });
    return Array.from(set);
  }, [activeProducts]);

  const lowStockCount = useMemo(
    () => activeProducts.filter((p) => isProductLowStock(p)).length,
    [activeProducts]
  );

  // Context-Aware Dynamic Search Bar Scope Chips & Live Match Telemetry per View
  const handleSelectSearchScope = (scopeId: string) => {
    setActiveSearchScope(scopeId);
    if (activeView !== 'detail' && activePage === 'products') {
      setCategoryFilter(scopeId);
    }
  };

  const handleSelectCategoryFilter = (cat: string) => {
    setCategoryFilter(cat);
    if (activeView !== 'detail' && activePage === 'products') {
      setActiveSearchScope(cat);
    }
  };

  const {
    searchScopeChips,
    searchMatchCount,
    searchTotalCount,
  } = useMemo(() => {
    const q = deferredSearchQuery.trim().toLowerCase();

    if (activeView === 'detail' && activeProduct) {
      const prodLogs = state.logs.filter((l) => l.productId === activeProduct.id);
      const prodTxs = state.transactions.filter(
        (t) => t.productId === activeProduct.id
      );
      const partialTxs = prodTxs.filter(
        (t) =>
          t.paymentStatus === 'partially_paid' &&
          (Number(t.remainingBalance) || 0) > 0
      );
      const chips: DynamicSearchScopeChip[] = [
        {
          id: 'ALL',
          label: 'All Activity',
          count: prodLogs.length + prodTxs.length,
        },
        { id: 'LOGS', label: 'Experience Logs', count: prodLogs.length },
        { id: 'SALES', label: 'Customer Sales', count: prodTxs.length },
        {
          id: 'PARTIAL_DUE',
          label: 'Partial Balances',
          count: partialTxs.length,
          tone: 'amber',
        },
      ];

      const matchingLogs = prodLogs.filter((l) => {
        if (activeSearchScope === 'SALES' || activeSearchScope === 'PARTIAL_DUE')
          return false;
        if (!q) return true;
        return [
          `${l.amount} ${l.unit}`,
          `${l.rating}/5`,
          l.notes || '',
          ...(l.tags || []),
        ]
          .join(' ')
          .toLowerCase()
          .includes(q);
      });

      const matchingTxs = prodTxs.filter((t) => {
        if (activeSearchScope === 'LOGS') return false;
        const isPartial =
          t.paymentStatus === 'partially_paid' &&
          (Number(t.remainingBalance) || 0) > 0;
        if (activeSearchScope === 'PARTIAL_DUE' && !isPartial) return false;
        if (!q) return true;
        return [
          t.customerName,
          `${t.amount} ${t.unit}`,
          `$${t.totalPrice}`,
          t.customerNotes || '',
          t.paymentStatus,
        ]
          .join(' ')
          .toLowerCase()
          .includes(q);
      });

      return {
        searchScopeChips: chips,
        searchMatchCount: matchingLogs.length + matchingTxs.length,
        searchTotalCount: prodLogs.length + prodTxs.length,
      };
    }

    if (activePage === 'products') {
      const openCount = activeProducts.filter((p) => !isProductReserved(p)).length;
      const reservedCount = activeProducts.filter((p) =>
        isProductReserved(p)
      ).length;
      const chips: DynamicSearchScopeChip[] = [
        { id: 'ALL', label: 'All Stock', count: activeProducts.length },
        { id: 'OPEN', label: 'Open', count: openCount },
        {
          id: 'RESERVED',
          label: 'Reserved',
          count: reservedCount,
          tone: 'amber',
        },
        {
          id: 'LOW_STOCK',
          label: 'Low Stock',
          count: lowStockCount,
          tone: 'rose',
        },
        {
          id: 'ARCHIVED',
          label: 'Archived',
          count: archivedProducts.length,
          tone: 'amber',
        },
        ...state.categories.map((cat) => ({
          id: cat.name,
          label: `${cat.icon} ${cat.name}`,
          count: activeProducts.filter(
            (p) => p.category.toLowerCase() === cat.name.toLowerCase()
          ).length,
        })),
      ];

      if (categoryFilter === 'ARCHIVED') {
        const matchingArch = archivedProducts.filter((p) => {
          if (!q) return true;
          return [
            p.name,
            p.category,
            p.strainOrigin || '',
            p.notes || '',
            ...(p.tags || []),
          ]
            .join(' ')
            .toLowerCase()
            .includes(q);
        });
        return {
          searchScopeChips: chips,
          searchMatchCount: matchingArch.length,
          searchTotalCount: archivedProducts.length,
        };
      }

      return {
        searchScopeChips: chips,
        searchMatchCount: filteredProducts.length,
        searchTotalCount: activeProducts.length,
      };
    }

    if (activePage === 'margins') {
      const costBasisProducts = state.products.filter((p) =>
        isIncludedInCurrentBatchCostBasis(p)
      );
      const highMarginCount = costBasisProducts.filter((p) => {
        const m = computeProductPricingMath(p);
        return m.markupPct >= 30 || m.marginPer1g > 0;
      }).length;
      const partialProductCount = costBasisProducts.filter((p) =>
        state.transactions.some(
          (t) =>
            t.productId === p.id &&
            t.paymentStatus === 'partially_paid' &&
            (Number(t.remainingBalance) || 0) > 0
        )
      ).length;
      const paidProductCount = costBasisProducts.filter((p) =>
        state.transactions.some(
          (t) =>
            t.productId === p.id &&
            (t.paymentStatus === 'paid' ||
              (Number(t.remainingBalance) || 0) <= 0)
        )
      ).length;

      const chips: DynamicSearchScopeChip[] = [
        { id: 'ALL', label: 'All Ledger', count: costBasisProducts.length },
        { id: 'HIGH_MARGIN', label: 'High Margin', count: highMarginCount },
        {
          id: 'PARTIAL_DUE',
          label: 'Partial Due',
          count: partialProductCount,
          tone: 'amber',
        },
        { id: 'PAID', label: 'Settled Paid', count: paidProductCount },
      ];

      const matchingMarginProducts = costBasisProducts.filter((p) => {
        const m = computeProductPricingMath(p);
        if (
          activeSearchScope === 'HIGH_MARGIN' &&
          m.markupPct < 30 &&
          m.marginPer1g <= 0
        ) {
          return false;
        }
        if (activeSearchScope === 'PARTIAL_DUE') {
          const hasPartial = state.transactions.some(
            (t) =>
              t.productId === p.id &&
              t.paymentStatus === 'partially_paid' &&
              (Number(t.remainingBalance) || 0) > 0
          );
          if (!hasPartial) return false;
        }
        if (activeSearchScope === 'PAID') {
          const hasPaid = state.transactions.some(
            (t) =>
              t.productId === p.id &&
              (t.paymentStatus === 'paid' ||
                (Number(t.remainingBalance) || 0) <= 0)
          );
          if (!hasPaid) return false;
        }
        if (!q) return true;
        const relatedCustomers = state.transactions
          .filter((t) => t.productId === p.id)
          .map((t) => `${t.customerName} ${t.customerNotes || ''}`)
          .join(' ');
        return [
          p.name,
          p.category,
          p.strainOrigin || '',
          p.notes || '',
          relatedCustomers,
        ]
          .join(' ')
          .toLowerCase()
          .includes(q);
      });

      return {
        searchScopeChips: chips,
        searchMatchCount: matchingMarginProducts.length,
        searchTotalCount: costBasisProducts.length,
      };
    }

    if (activePage === 'customers') {
      const withReserveCount = state.customers.filter(
        (c) =>
          computeCustomerCommissionAndReserveSummary(
            c,
            state.transactions,
            state.products
          ).linkedReserveProducts.length > 0
      ).length;
      const balanceDueCount = state.customers.filter(
        (c) =>
          computeCustomerCommissionAndReserveSummary(
            c,
            state.transactions,
            state.products
          ).totalRemainingBalanceDue > 0
      ).length;

      const chips: DynamicSearchScopeChip[] = [
        { id: 'ALL', label: 'All Tiers', count: state.customers.length },
        {
          id: 'VIP',
          label: 'VIP',
          count: state.customers.filter(
            (c) => (c.tier || 'Standard').toLowerCase() === 'vip'
          ).length,
        },
        {
          id: 'Regular',
          label: 'Regular',
          count: state.customers.filter(
            (c) => (c.tier || 'Standard').toLowerCase() === 'regular'
          ).length,
        },
        {
          id: 'Standard',
          label: 'Standard',
          count: state.customers.filter(
            (c) => (c.tier || 'Standard').toLowerCase() === 'standard'
          ).length,
        },
        {
          id: 'Wholesale',
          label: 'Wholesale',
          count: state.customers.filter(
            (c) => (c.tier || 'Standard').toLowerCase() === 'wholesale'
          ).length,
        },
        {
          id: 'WITH_RESERVE',
          label: 'With Reserve',
          count: withReserveCount,
          tone: 'amber',
        },
        {
          id: 'BALANCE_DUE',
          label: 'Balance Due',
          count: balanceDueCount,
          tone: 'rose',
        },
      ];

      const matchingCustomers = state.customers.filter((c) => {
        if (activeSearchScope === 'WITH_RESERVE') {
          if (
            computeCustomerCommissionAndReserveSummary(
              c,
              state.transactions,
              state.products
            ).linkedReserveProducts.length === 0
          )
            return false;
        } else if (activeSearchScope === 'BALANCE_DUE') {
          if (
            computeCustomerCommissionAndReserveSummary(
              c,
              state.transactions,
              state.products
            ).totalRemainingBalanceDue <= 0
          )
            return false;
        } else if (activeSearchScope !== 'ALL') {
          if (
            (c.tier || 'Standard').toLowerCase() !==
            activeSearchScope.toLowerCase()
          )
            return false;
        }
        if (!q) return true;
        return [
          c.name,
          c.contact || '',
          c.tier || '',
          c.notes || '',
          c.reserveHolderTag || '',
          c.paymentPreference || '',
          c.fulfillmentPreference || '',
          ...(c.preferredCategories || []),
        ]
          .join(' ')
          .toLowerCase()
          .includes(q);
      });

      return {
        searchScopeChips: chips,
        searchMatchCount: matchingCustomers.length,
        searchTotalCount: state.customers.length,
      };
    }

    if (activePage === 'settings') {
      const chips: DynamicSearchScopeChip[] = [
        { id: 'ALL', label: 'All Settings', count: 5 },
        { id: 'SECURITY', label: 'Security & PIN', count: 2 },
        { id: 'DISPLAY_PDF', label: 'Display & PDF', count: 1, tone: 'sky' },
        { id: 'LOCAL_BACKUP', label: 'Local Files & Backup', count: 1 },
        { id: 'PLATFORMS', label: 'Platforms (.EXE/.APK)', count: 1 },
      ];
      const sectionDefs: Array<{
        scope: string;
        keywords: string;
      }> = [
        {
          scope: 'SECURITY',
          keywords:
            'quick lock 4-16 digit quick pin dynamic timeout biometric lease seal ram password',
        },
        {
          scope: 'SECURITY',
          keywords:
            'master password setup pbkdf2 ml-kem-1024 aes-256-gcm kdf hardening hint ram-only zero-plaintext security',
        },
        {
          scope: 'DISPLAY_PDF',
          keywords:
            'pdf menu print defaults dark light paper size letter a4 legal tabloid resolution 300 600 dpi desktop exe dynamic dpi scaling calibration 1080p 1440p 4k',
        },
        {
          scope: 'LOCAL_BACKUP',
          keywords:
            'agnostic local sync encrypted vault files qvault json backup export import restore rolling interval auto-backup snapshot preset offline manual file transfer legacy template generator llm schema markdown',
        },
        {
          scope: 'PLATFORMS',
          keywords:
            'about vault native platform downloads windows desktop exe android apk replay 3d intro',
        },
      ];
      const matchingSections = sectionDefs.filter((sec) => {
        if (activeSearchScope !== 'ALL' && sec.scope !== activeSearchScope)
          return false;
        if (!q) return true;
        return sec.keywords.includes(q);
      });
      return {
        searchScopeChips: chips,
        searchMatchCount: matchingSections.length,
        searchTotalCount: 5,
      };
    }

    // Default: Home ('stash')
    const openHomeCount = activeProducts.filter(
      (p) => !isProductReserved(p)
    ).length;
    const reservedHomeCount = activeProducts.filter((p) =>
      isProductReserved(p)
    ).length;
    const withLogsCount = activeProducts.filter((p) =>
      state.logs.some((l) => l.productId === p.id)
    ).length;

    const chips: DynamicSearchScopeChip[] = [
      { id: 'ALL', label: 'All Stash', count: activeProducts.length },
      { id: 'OPEN', label: 'Open Consignment', count: openHomeCount },
      {
        id: 'RESERVED',
        label: 'Reserved',
        count: reservedHomeCount,
        tone: 'amber',
      },
      { id: 'LOGS', label: 'With Logs', count: withLogsCount, tone: 'sky' },
    ];

    const matchingHome = activeProducts.filter((p) => {
      if (activeSearchScope === 'OPEN' && isProductReserved(p)) return false;
      if (activeSearchScope === 'RESERVED' && !isProductReserved(p))
        return false;
      if (
        activeSearchScope === 'LOGS' &&
        !state.logs.some((l) => l.productId === p.id)
      )
        return false;
      const prodLogs = state.logs.filter((l) => l.productId === p.id);
      return matchesProductSearchAndTaxonomy(
        p,
        {
          query: q,
          brand: selectedBrandFilter || null,
          strain: selectedStrainFilter || null,
          productType: selectedProductTypeFilter || null,
          creationOption: selectedCreationOptionFilter || null,
        },
        prodLogs
      );
    });

    return {
      searchScopeChips: chips,
      searchMatchCount: matchingHome.length,
      searchTotalCount: activeProducts.length,
    };
  }, [
    activeView,
    activePage,
    activeProduct,
    activeProducts,
    archivedProducts,
    filteredProducts,
    lowStockCount,
    categoryFilter,
    activeSearchScope,
    deferredSearchQuery,
    selectedBrandFilter,
    selectedStrainFilter,
    selectedProductTypeFilter,
    selectedCreationOptionFilter,
    state.logs,
    state.transactions,
    state.customers,
    state.categories,
    state.products,
  ]);

  const commitInventoryMutation = (
    nextState: ApothecaryState,
    reason: string
  ) => {
    // CRITICAL: Invoke synchronous RAM handle permission request on line 1 BEFORE React setState or any async call!
    triggerSynchronousRamHandlePermissionRequest(true);
    const revBefore = vaultStoreRevisionRef.current;
    const revAfter = revBefore + 1;
    vaultStoreRevisionRef.current = revAfter;
    globalNotificationQueue.markStoreMutationCommitted(revAfter);
    lastMutationReasonRef.current = reason;
    latestCommittedStateRef.current = nextState;
    lastDispatchedMutationStateRef.current = nextState;
    recordStoreMutationDiagnostic(reason, state, nextState, revBefore, revAfter);
    registerLatestInMemoryVaultState(nextState);
    setState(nextState);
    setVaultStoreRevision(revAfter);
  };

  // Category Handlers
  const handleAddCategory = (data: { name: string; icon: string; color: string }) => {
    const { state: nextState, category } = addCategory(state, data);
    commitInventoryMutation(nextState, `Added Category (${category.name})`);
    showToast(`Added category "${category.icon} ${category.name}".`);
  };

  const handleUpdateCategory = (
    id: string,
    data: { name: string; icon: string; color: string }
  ) => {
    const oldCat = state.categories.find((c) => c.id === id);
    const { state: nextState, category } = updateCategory(state, id, data);
    commitInventoryMutation(
      nextState,
      `Updated Category (${category?.name || id})`
    );
    if (oldCat && category && categoryFilter === oldCat.name) {
      setCategoryFilter(category.name);
    }
    showToast(`Updated category "${category?.name}".`);
  };

  const handleDeleteCategory = (id: string) => {
    const target = state.categories.find((c) => c.id === id);
    const affectedCount = target
      ? state.products.filter(
          (p) => p.category.toLowerCase() === target.name.toLowerCase()
        ).length
      : 0;
    const remaining = state.categories.filter((c) => c.id !== id);
    const fallbackName = remaining[0]?.name || 'Flower';
    const nextState = deleteCategory(state, id, fallbackName);
    commitInventoryMutation(
      nextState,
      `Removed Category (${target?.name || id})`
    );
    if (target && categoryFilter === target.name) {
      setCategoryFilter('ALL');
    }
    showToast(
      affectedCount > 0
        ? `Removed "${target?.name}" and moved ${affectedCount} ${
            affectedCount === 1 ? 'item' : 'items'
          } to "${fallbackName}".`
        : `Removed category "${target?.name}".`
    );
  };

  // Customer Database Handlers
  const handleAddCustomer = (
    data: CustomerInput,
    nextBuyerTierRates?: Record<string, number>
  ) => {
    const { state: addedState, customer } = addCustomer(state, data);
    const nextState = nextBuyerTierRates
      ? updateBuyerTierRates(addedState, nextBuyerTierRates)
      : addedState;
    commitInventoryMutation(nextState, `Added Customer (${customer.name})`);
    showToast(`Added customer "${customer.name}" to database.`);
  };

  const handleUpdateCustomer = (
    id: string,
    data: Partial<CustomerInput>,
    nextBuyerTierRates?: Record<string, number>
  ) => {
    const { state: updatedState, customer } = updateCustomer(state, id, data);
    const nextState = nextBuyerTierRates
      ? updateBuyerTierRates(updatedState, nextBuyerTierRates)
      : updatedState;
    commitInventoryMutation(
      nextState,
      `Updated Customer (${customer?.name || id})`
    );
    showToast(`Updated customer "${customer?.name}".`);
  };

  const handleUpdateBuyerTierRates = (nextBuyerTierRates: Record<string, number>) => {
    const nextState = updateBuyerTierRates(state, nextBuyerTierRates);
    commitInventoryMutation(nextState, 'Updated Buyer Tier Charge Rates');
    showToast('Updated buyer tier charge rates.');
  };

  const handleDeleteCustomer = (id: string) => {
    const target = state.customers.find((c) => c.id === id);
    const nextState = deleteCustomer(state, id);
    commitInventoryMutation(
      nextState,
      `Removed Customer (${target?.name || id})`
    );
    showToast(`Removed customer "${target?.name}".`);
  };

  // Product Handlers
  const handleOpenNewProduct = () => {
    setEditingProduct(null);
    setFocusedStrainIdForModal(null);
    setIsProductModalOpen(true);
  };

  const handleOpenEditProduct = (
    product: Product,
    focusedStrainId?: string
  ) => {
    setEditingProduct(product);
    setFocusedStrainIdForModal(focusedStrainId || null);
    setIsProductModalOpen(true);
  };

  const handleSaveProduct = (data: {
    id?: string;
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
    totalPurchaseCost?: number;
    purchasePrice?: number;
    sellingPrice?: number;
    strainOrigin?: string;
    notes?: string;
    tags?: string[];
  }) => {
    // CRITICAL: Synchronously acquire readwrite permission on the RAM-pinned FileSystemFileHandle
    // on line 1 of product creation/update BEFORE computing product state or calling setState!
    triggerSynchronousRamHandlePermissionRequest(true);
    if (data.id) {
      const { state: nextState, product } = updateProduct(state, data.id, {
        name: data.name,
        brand: data.brand,
        stock: data.stock,
        batchInitialStock: data.batchInitialStock,
        unit: data.unit,
        category: data.category,
        productSubType: data.productSubType,
        cartType: data.cartType,
        cartFillGrams: data.cartFillGrams,
        cartStrains: data.cartStrains,
        creationOptions: data.creationOptions,
        lowStockThreshold: data.lowStockThreshold,
        lowStockWarningEnabled: data.lowStockWarningEnabled,
        totalPurchaseCost: data.totalPurchaseCost,
        purchasePrice: data.purchasePrice,
        sellingPrice: data.sellingPrice,
        strainOrigin: data.strainOrigin,
        notes: data.notes,
        tags: data.tags,
      });
      commitInventoryMutation(
        nextState,
        `Updated Product (${product?.name || data.name})`
      );
      showToast(`Updated "${product?.name || 'Product'}".`);
    } else {
      const { state: nextState, product } = addProduct(state, {
        name: data.name,
        brand: data.brand,
        stock: data.stock,
        batchInitialStock: data.batchInitialStock,
        unit: data.unit,
        category: data.category,
        productSubType: data.productSubType,
        cartType: data.cartType,
        cartFillGrams: data.cartFillGrams,
        cartStrains: data.cartStrains,
        creationOptions: data.creationOptions,
        lowStockThreshold: data.lowStockThreshold,
        lowStockWarningEnabled: data.lowStockWarningEnabled,
        totalPurchaseCost: data.totalPurchaseCost,
        purchasePrice: data.purchasePrice,
        sellingPrice: data.sellingPrice,
        strainOrigin: data.strainOrigin,
        notes: data.notes,
        tags: data.tags,
      });
      commitInventoryMutation(nextState, `Added Product (${product.name})`);
      showToast(`Created new product "${product.name}"!`);
    }
  };

  const handleToggleLowStockWarning = (product: Product, enabled: boolean) => {
    const { state: nextState } = updateProduct(state, product.id, {
      lowStockWarningEnabled: enabled,
    });
    commitInventoryMutation(
      nextState,
      `Updated Low-Stock Alert (${product.name})`
    );
    showToast(
      enabled
        ? `Low-stock warning enabled for "${product.name}".`
        : `Low-stock warning muted for "${product.name}".`
    );
  };

  const handleArchiveProduct = (product: Product) => {
    const { state: nextState, product: archived } = archiveProduct(
      state,
      product.id
    );
    commitInventoryMutation(
      nextState,
      `Archived Product (${archived?.name || product.name})`
    );
    navMemoryRef.current = pruneDeletedProductFromNavigationMemory(
      navMemoryRef.current,
      product.id
    );
    if (activeProductId === product.id) {
      pendingScrollRestoreRef.current = getSavedSurfaceScrollOffset(
        navMemoryRef.current,
        activePage,
        'dashboard',
        null
      );
      setActiveProductId(null);
      setActiveView('dashboard');
    }
    showToast(
      `Moved "${archived?.name || product.name}" to the Sold-Out Product Archive.`
    );
  };

  const handleRestoreArchivedProduct = (
    productId: string,
    options?: {
      mode?: ArchiveRestoreMode;
      customStock?: number;
      lowStockWarningEnabled?: boolean;
    }
  ) => {
    const { state: nextState, product: restored } = restoreArchivedProduct(
      state,
      productId,
      options
    );
    commitInventoryMutation(
      nextState,
      `Restored Archived Product (${restored?.name || productId})`
    );
    if (restored) {
      showToast(
        `Restored "${restored.name}" (${restored.stock} ${restored.unit}) back to active inventory!`
      );
    }
  };

  const handleRestoreArchivedBatchGroup = (
    archiveBatchGroupId: string,
    batchLabel?: string
  ) => {
    const {
      state: nextState,
      restoredCount,
      skippedDepletedCount,
    } = restoreArchivedBatchRemainingStock(state, archiveBatchGroupId);
    if (restoredCount <= 0) {
      showToast(
        'No items with remaining stock above 0 in this archived batch.',
        true
      );
      return;
    }
    commitInventoryMutation(
      nextState,
      `Restored Remaining Stock from Batch (${batchLabel || archiveBatchGroupId})`
    );
    showToast(
      `Restored ${restoredCount} ${
        restoredCount === 1 ? 'item' : 'items'
      } at exact remaining stock${
        skippedDepletedCount > 0
          ? ` (${skippedDepletedCount} sold-out left archived)`
          : ''
      }!`
    );
  };

  const handleDeleteProductPrompt = (product: Product) => {
    setDeleteModalState({
      isOpen: true,
      type: 'product',
      item: product,
    });
  };

  // Quick Stock Handlers
  const handleOpenQuickStock = (product: Product) => {
    setProductForStock(product);
    setIsQuickStockOpen(true);
  };

  const handleApplyStockChange = (productId: string, delta: number) => {
    const { state: nextState, newStock } = adjustProductStock(state, productId, delta);
    const prod = state.products.find((p) => p.id === productId);
    commitInventoryMutation(
      nextState,
      `Adjusted Stock (${prod?.name || productId}: ${newStock.toFixed(1)} ${
        prod?.unit || 'g'
      })`
    );
    showToast(`Stock updated to ${newStock.toFixed(1)} ${prod?.unit || 'g'}.`);
  };

  // Dosage Experience Handlers
  const handleOpenLogDose = (productId?: string, cartStrainId?: string) => {
    const targetId = productId || (state.products[0] ? state.products[0].id : '');
    setSelectedProductIdForDose(targetId);
    setPreselectedCartStrainIdForDose(cartStrainId || null);
    setEditingLog(null);
    setIsDosageModalOpen(true);
  };

  const handleOpenEditLog = (log: DosageLog) => {
    setSelectedProductIdForDose(log.productId);
    setPreselectedCartStrainIdForDose(log.cartStrainId || null);
    setEditingLog(log);
    setIsDosageModalOpen(true);
  };

  const handleSaveDosage = (data: {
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
  }) => {
    if (data.logId) {
      const { state: nextState, log: updatedLog } = updateDosage(state, data.logId, {
        productId: data.productId,
        cartStrainId: data.cartStrainId ?? null,
        cartStrainName: data.cartStrainName ?? null,
        includeDose: data.includeDose,
        amount: data.amount,
        unit: data.unit,
        date: data.date,
        rating: data.rating,
        notes: data.notes,
        tags: data.tags,
        deductFromStock: data.deductFromStock,
      });
      commitInventoryMutation(
        nextState,
        updatedLog?.cartStrainName
          ? `Updated Experience Log (${updatedLog.cartStrainName})`
          : 'Updated Experience Log'
      );
      showToast(
        updatedLog?.cartStrainName
          ? `Experience log updated for "${updatedLog.cartStrainName}".`
          : 'Experience log updated.'
      );
    } else {
      const { state: nextState, log: createdLog } = logDosage(state, {
        productId: data.productId,
        cartStrainId: data.cartStrainId,
        cartStrainName: data.cartStrainName,
        includeDose: data.includeDose,
        amount: data.amount,
        unit: data.unit,
        date: data.date,
        rating: data.rating,
        notes: data.notes,
        tags: data.tags,
        deductFromStock: data.deductFromStock,
      });
      commitInventoryMutation(
        nextState,
        createdLog.cartStrainName
          ? `Logged Experience (${createdLog.cartStrainName})`
          : 'Logged Experience'
      );
      showToast(
        createdLog.cartStrainName
          ? `Logged experience review for "${createdLog.cartStrainName}".`
          : createdLog.includeDose === false
          ? 'Experience review logged (no dose).'
          : 'Dose logged successfully.'
      );
    }
  };

  const handleDeleteLogPrompt = (log: DosageLog) => {
    setDeleteModalState({
      isOpen: true,
      type: 'log',
      item: log,
    });
  };

  // Customer Transaction Handlers
  const handleOpenLogTransaction = (productId?: string, customerId?: string) => {
    const targetId = productId || (state.products[0] ? state.products[0].id : '');
    setSelectedProductIdForTx(targetId);
    setPreselectedCustomerIdForTx(customerId || null);
    setEditingTransaction(null);
    setIsTransactionModalOpen(true);
  };

  const handleOpenEditTransaction = (tx: CustomerTransaction) => {
    setSelectedProductIdForTx(tx.productId);
    setPreselectedCustomerIdForTx(tx.customerId || null);
    setEditingTransaction(tx);
    setIsTransactionModalOpen(true);
  };

  const handleSettleTransactionBalance = (transactionId: string) => {
    const foundTx = state.transactions.find((t) => t.id === transactionId);
    if (foundTx) {
      setPendingSettleTransaction(foundTx);
    }
  };

  const handleUpdateTransactionLateFeePct = (
    transactionId: string,
    newFeePct: number
  ) => {
    const { state: nextState, transaction } = updateTransactionLateFeePct(
      state,
      transactionId,
      newFeePct
    );
    if (transaction) {
      commitInventoryMutation(
        nextState,
        `Updated Late Fee Rate (${transaction.customerName}: ${transaction.partialPaymentFeePct ?? newFeePct}%)`
      );
    }
  };

  const confirmSettleTransactionBalance = () => {
    if (!pendingSettleTransaction) return;
    const { state: nextState, transaction } = settleTransactionBalance(
      state,
      pendingSettleTransaction.id
    );
    commitInventoryMutation(
      nextState,
      `Settled Balance (${transaction?.customerName || 'Customer'})`
    );
    setPendingSettleTransaction(null);
    if (transaction) {
      const prod = nextState.products.find((p) => p.id === transaction.productId);
      const resolvedCost = resolveTransactionCostBasis(transaction, prod);
      const costPaid = resolvedCost.totalCostBasis;
      const settledTotal = Number(
        transaction.amountPaid || transaction.totalPrice
      );
      const whatIMake = parseFloat((settledTotal - costPaid).toFixed(2));
      showToast(
        `Settled full balance for ${transaction.customerName} ($${settledTotal.toFixed(
          2
        )} paid in · What I Make: ${whatIMake >= 0 ? '+' : '-'}$${Math.abs(
          whatIMake
        ).toFixed(2)})!`
      );
    }
  };

  const handleSaveTransaction = (data: {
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
  }) => {
    let workingState = state;
    let finalCustomerId = data.customerId;
    let finalCustomerName = data.customerName;

    if (data.newCustomerData) {
      const added = addCustomer(workingState, data.newCustomerData);
      workingState = added.state;
      finalCustomerId = added.customer.id;
      finalCustomerName = added.customer.name;
    }

    if (data.transactionId) {
      const { state: nextState } = updateTransaction(workingState, data.transactionId, {
        cartStrainId: data.cartStrainId ?? null,
        cartStrainName: data.cartStrainName ?? null,
        customerId: finalCustomerId,
        customerName: finalCustomerName,
        date: data.date,
        amount: data.amount,
        unit: data.unit,
        unitPrice: data.unitPrice,
        totalPrice: data.totalPrice,
        paymentStatus: data.paymentStatus,
        amountPaid: data.amountPaid,
        partialPaymentFeePct: data.partialPaymentFeePct,
        personalCommissionSplitPct: data.personalCommissionSplitPct,
        customerNotes: data.customerNotes,
        isCompReserve: data.isCompReserve,
      });
      commitInventoryMutation(
        nextState,
        `Updated Sale (${finalCustomerName})`
      );
      showToast(`Updated payment & margin entry for ${finalCustomerName}.`);
    } else {
      const { state: nextState, transaction } = logTransaction(workingState, {
        productId: data.productId,
        cartStrainId: data.cartStrainId,
        cartStrainName: data.cartStrainName,
        customerId: finalCustomerId,
        customerName: finalCustomerName,
        date: data.date,
        amount: data.amount,
        unit: data.unit,
        unitPrice: data.unitPrice,
        totalPrice: data.totalPrice,
        paymentStatus: data.paymentStatus,
        amountPaid: data.amountPaid,
        partialPaymentFeePct: data.partialPaymentFeePct,
        personalCommissionSplitPct: data.personalCommissionSplitPct,
        customerNotes: data.customerNotes,
        deductFromStock: data.deductFromStock,
        isCompReserve: data.isCompReserve,
      });
      commitInventoryMutation(nextState, `Logged Sale (${finalCustomerName})`);
      showToast(
        transaction.isCompReserve
          ? `Logged $0.00 Comp Reserve for ${finalCustomerName} (unit cost basis preserved)!`
          : data.paymentStatus === 'partially_paid'
          ? `Logged $${data.amountPaid.toFixed(2)} partial payment for ${finalCustomerName} (Remaining: $${(
              transaction.remainingBalance || 0
            ).toFixed(2)})!`
          : `Marked $${data.totalPrice.toFixed(2)} payment as Paid for ${finalCustomerName}!`
      );
    }
  };

  const handleDeleteTransactionPrompt = (tx: CustomerTransaction) => {
    setDeleteModalState({
      isOpen: true,
      type: 'transaction',
      item: tx,
    });
  };

  const handleConfirmDelete = (refundStock: boolean) => {
    if (!deleteModalState.item) return;

    if (deleteModalState.type === 'product') {
      const prod = deleteModalState.item as Product;
      const nextState = deleteProduct(state, prod.id);
      commitInventoryMutation(nextState, `Deleted Product (${prod.name})`);
      showToast(`Deleted product "${prod.name}".`);
      navMemoryRef.current = pruneDeletedProductFromNavigationMemory(
        navMemoryRef.current,
        prod.id
      );
      if (activeProductId === prod.id) {
        pendingScrollRestoreRef.current = getSavedSurfaceScrollOffset(
          navMemoryRef.current,
          activePage,
          'dashboard',
          null
        );
        setActiveProductId(null);
        setActiveView('dashboard');
      }
    } else if (deleteModalState.type === 'log') {
      const log = deleteModalState.item as DosageLog;
      const nextState = deleteDosage(state, log.id, refundStock);
      commitInventoryMutation(nextState, 'Deleted Experience Log');
      showToast('Experience log deleted.');
    } else if (deleteModalState.type === 'transaction') {
      const tx = deleteModalState.item as CustomerTransaction;
      const nextState = deleteTransaction(state, tx.id, refundStock);
      commitInventoryMutation(
        nextState,
        `Deleted Sale (${tx.customerName || tx.id})`
      );
      showToast('Customer transaction deleted.');
    }

    setDeleteModalState({ isOpen: false, type: 'product', item: null });
  };

  const handleExportJson = async () => {
    try {
      const res = await syncVaultToLocalFile(state, {
        downloadCopy: true,
        trigger: 'manual_save',
      });
      if (res.success && res.overwroteInPlace) {
        showToast(
          `Saved encrypted vault (${res.filename}) & overwrote active file in place! 🛡️`
        );
      } else {
        if (
          res.error &&
          res.error.toLowerCase().includes('master password')
        ) {
          setIsLocalVaultModalOpen(true);
        }
        showToast(res.error || 'Failed to save encrypted sync file.', true);
      }
    } catch (err: any) {
      showToast(err?.message || 'Encrypted file sync export failed.', true);
    }
  };

  const handleExportLegacyTemplate = () => {
    const res = exportZeroUserdataLegacyLlmTemplate();
    if (res.success) {
      showToast(
        `Exported zero-userdata LLM schema template (${res.filename})!`
      );
    } else {
      showToast(
        res.error || 'Failed to export Legacy LLM schema template.',
        true
      );
    }
  };

  const handleImportJson = async (file: File) => {
    if (isVaultLocked) return;
    try {
      const content = await readImportedVaultFileText(file);
      const res = await parseVaultSyncFileContent(
        content,
        getUnlockedVaultSession()?.password
      );
      if (res.success && res.state) {
        if (!res.wasEncrypted) {
          let activePw = (getUnlockedVaultSession()?.password || '').trim();
          if (!activePw) {
            const leasePw = await recoverSessionPasswordFromActiveLease();
            if (leasePw) activePw = leasePw.trim();
          }
          if (activePw) {
            await commitImportedVaultState(res.state, {
              password: activePw,
              filename: file.name,
              reason: `Auto-Encrypted Imported ${file.name}`,
              writeInitialCreatedVault: true,
              forceEncryptPlaintextImport: true,
            });
            setState(res.state);
            showToast(
              `Imported & automatically encrypted "${file.name}" (${res.state.products.length} batches)!`
            );
            return;
          }
          setState(res.state);
          setIsFirstSavePasswordModalOpen(true);
          showToast(
            `Set a Master Password to immediately encrypt imported "${file.name}".`
          );
          return;
        }
        commitInventoryMutation(res.state, `Imported ${file.name}`);
        showToast(
          `Imported "${file.name}" (${res.state.products.length} batches) into bound vault!`
        );
        return;
      }
      if (res.needsPassword && res.envelope) {
        setPendingImportEnvelope(res.envelope);
        setPendingImportFilename(file.name);
        setIsLocalVaultModalOpen(true);
        showToast(
          `Encrypted "${file.name}" loaded — enter Master Password to decrypt.`
        );
        return;
      }
      showToast(res.error || 'Failed to parse local vault backup file.', true);
    } catch (err: any) {
      showToast(
        err?.message || 'Failed to read selected local vault backup file.',
        true
      );
    }
  };

  const handleExportCsv = () => {
    if (isVaultLocked) return;
    setIsCsvExportAuthModalOpen(true);
  };

  const [resetSampleConfirmPending, setResetSampleConfirmPending] = useState(false);

  const handleResetSample = () => {
    if (isVaultLocked) return;
    if (!resetSampleConfirmPending) {
      setResetSampleConfirmPending(true);
      showToast('Click "Reset to Dispensary Presets" again within 5s to confirm overwriting vault.');
      setTimeout(() => setResetSampleConfirmPending(false), 5000);
      return;
    }
    setResetSampleConfirmPending(false);
    const initial = getDefaultInitialState();
    commitInventoryMutation(initial, 'Reset to Dispensary Presets');
    showToast('Reset to dispensary presets.');
    navMemoryRef.current = scrubNavigationMemoryOnLock();
    pendingScrollRestoreRef.current = { workspaceScrollTop: 0, windowScrollTop: 0 };
    setActiveProductId(null);
    setActiveView('dashboard');
  };

  const isFluent = designMode === 'windows-fluent';

  const PAGE_TAB_ORDER: Record<PrimaryPageTab, number> = {
    stash: 0,
    products: 1,
    margins: 2,
    customers: 3,
    settings: 4,
  };

  const PAGE_LABELS: Record<PrimaryPageTab, string> = {
    stash: 'Home',
    products: 'All Products',
    margins: 'Margins',
    customers: 'Customers',
    settings: 'Settings',
  };

  const lastCascadeStartMsRef = useRef<number>(0);

  const runAnimatedViewTransition = (
    direction: 'forward' | 'backward',
    applyNextState: () => void,
    options?: { immediate?: boolean; isNestedReturn?: boolean }
  ) => {
    if (viewExitPhaseTimerRef.current) {
      window.clearTimeout(viewExitPhaseTimerRef.current);
      viewExitPhaseTimerRef.current = null;
    }
    if (pendingViewApplyRef.current) {
      const pending = pendingViewApplyRef.current;
      pendingViewApplyRef.current = null;
      pending();
    }
    if (viewTransitionTimerRef.current) {
      window.clearTimeout(viewTransitionTimerRef.current);
      viewTransitionTimerRef.current = null;
    }
    if (cascadeActiveTimerRef.current) {
      window.clearTimeout(cascadeActiveTimerRef.current);
      cascadeActiveTimerRef.current = null;
    }

    const nestedReturn = Boolean(options?.isNestedReturn);
    if (!nestedReturn) {
      lastCascadeStartMsRef.current =
        typeof performance !== 'undefined' ? performance.now() : Date.now();
    }
    setIsNestedReturnTransition(nestedReturn);
    setIsCascadeActive(!nestedReturn);
    if (workspaceStageRef.current) {
      workspaceStageRef.current.setAttribute(
        'data-cascade-active',
        nestedReturn ? 'false' : 'true'
      );
    }
    setNavDirection(direction);
    setViewExitDirection(null);
    setViewTransitionPhase('enter');
    if (!nestedReturn) {
      setNavStepCounter((c) => c + 1);
    }
    applyNextState();

    if (!nestedReturn) {
      // 220ms settle gate on Android (single-container 180ms fade) and 760ms on Desktop
      // (max 168ms delay + 520ms duration = 688ms) ensures cards settle at 100% equilibrium.
      // Synchronizing both workspaceStageRef attribute and isCascadeActive state guarantees
      // subsequent React re-renders or scroll events never re-enable data-cascade-active="true".
      const FROSTED_LIQUID_CASCADE_SETTLE_GATE_MS = 760;
      const effectiveCascadeSettleGateMs =
        designMode === 'android-m3' ? 220 : FROSTED_LIQUID_CASCADE_SETTLE_GATE_MS;
      const directionalSettleGateMs = justUnlockedFromGateRef.current
        ? 580
        : effectiveCascadeSettleGateMs;
      cascadeActiveTimerRef.current = window.setTimeout(() => {
        if (workspaceStageRef.current) {
          workspaceStageRef.current.setAttribute('data-cascade-active', 'false');
        }
        setIsCascadeActive(false);
        cascadeActiveTimerRef.current = null;
      }, directionalSettleGateMs);
    }
  };

  // Lock page cascade stationary immediately if user genuinely scrolls via wheel or touch;
  // ignore synthetic/programmatic scroll-to-top resets fired right at route switch
  useEffect(() => {
    if (typeof window === 'undefined' || !isCascadeActive) return;
    const settleOnUserScroll = () => {
      if (cascadeActiveTimerRef.current) {
        window.clearTimeout(cascadeActiveTimerRef.current);
        cascadeActiveTimerRef.current = null;
      }
      if (workspaceStageRef.current) {
        workspaceStageRef.current.setAttribute('data-cascade-active', 'false');
      }
      setIsCascadeActive(false);
    };
    const settleOnNativeScroll = () => {
      const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (
        HxScrollScrubber.isProgrammaticScrollResetActive() ||
        nowMs - lastCascadeStartMsRef.current < 90
      ) {
        return;
      }
      settleOnUserScroll();
    };
    window.addEventListener('wheel', settleOnUserScroll, { passive: true });
    window.addEventListener('touchmove', settleOnUserScroll, { passive: true });
    window.addEventListener('scroll', settleOnNativeScroll, { passive: true, capture: true });
    return () => {
      window.removeEventListener('wheel', settleOnUserScroll);
      window.removeEventListener('touchmove', settleOnUserScroll);
      window.removeEventListener('scroll', settleOnNativeScroll, true);
    };
  }, [isCascadeActive]);

  const skipNextScrollResetRef = useRef<boolean>(false);
  const navMemoryRef = useRef<NavigationMemoryState>(
    createEmptyNavigationMemory()
  );
  const pendingScrollRestoreRef = useRef<NavScrollSnapshot | null>(null);

  const getCurrentDomScrollSnapshot = (): NavScrollSnapshot => {
    const captured = captureActiveDomScrollOffsets();
    return {
      workspaceScrollTop: captured.workspaceScrollTop,
      windowScrollTop: captured.windowScrollTop,
    };
  };

  const applyImmediateWorkspaceScroll = (target: NavScrollSnapshot) => {
    const wsTop = Math.max(0, Math.round(target.workspaceScrollTop || 0));
    const winTop = Math.max(0, Math.round(target.windowScrollTop || 0));
    if (wsTop <= 0 && winTop <= 0) {
      resetWorkspaceScrollToTop();
      return;
    }
    HxScrollScrubber.markProgrammaticScrollReset(120);
    if (typeof document !== 'undefined') {
      const workspaceEl = document.querySelector<HTMLElement>(
        'main[data-workspace-scroll-container="true"]'
      );
      if (workspaceEl) {
        workspaceEl.scrollTop = wsTop;
      }
      if (document.documentElement) {
        document.documentElement.scrollTop = winTop;
      }
      if (document.body) {
        document.body.scrollTop = winTop;
      }
    }
    if (typeof window !== 'undefined') {
      try {
        window.scrollTo({
          top: winTop,
          left: 0,
          behavior: 'instant' as ScrollBehavior,
        });
      } catch {
        try {
          window.scrollTo(0, winTop);
        } catch {
          // Ignore in headless test environments
        }
      }
    }
    scheduleSettledScrollRestore({
      workspaceScrollTop: wsTop,
      windowScrollTop: winTop,
      modalScrollTop: 0,
    });
  };

  // Passive debounced scroll tracker so browser Back / popstate always restores the latest
  // per-surface scroll offset without adding any work during 120Hz touch flings.
  useEffect(() => {
    if (isVaultLocked || typeof window === 'undefined') return;
    let debounceTimer: number | null = null;
    const recordLiveScroll = () => {
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }
      debounceTimer = window.setTimeout(() => {
        debounceTimer = null;
        const snap = getCurrentDomScrollSnapshot();
        navMemoryRef.current = recordSurfaceScrollOffset(
          navMemoryRef.current,
          activePageRef.current,
          activeViewRef.current,
          activeProductIdRef.current,
          snap
        );
      }, 90);
    };
    window.addEventListener('scroll', recordLiveScroll, {
      passive: true,
      capture: true,
    });
    return () => {
      window.removeEventListener('scroll', recordLiveScroll, true);
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }
    };
  }, [isVaultLocked]);

  // Synchronous pre-paint Scroll Restoration whenever primary tab, detail view, or lock state changes
  // (Restores saved per-surface scroll position; resets to top when locked or on brand-new surfaces)
  useLayoutEffect(() => {
    if (skipNextScrollResetRef.current) {
      skipNextScrollResetRef.current = false;
      return;
    }
    if (isVaultLocked) {
      pendingScrollRestoreRef.current = null;
      resetWorkspaceScrollToTop();
      return;
    }
    const target =
      pendingScrollRestoreRef.current ??
      getSavedSurfaceScrollOffset(
        navMemoryRef.current,
        activePage,
        activeView,
        activeProductId
      );
    pendingScrollRestoreRef.current = null;
    applyImmediateWorkspaceScroll(target);
  }, [activePage, activeView, activeProductId, isVaultLocked]);

  // Item 1 — Single shared lock function for both Quick Lock and Auto-Lock:
  // (1) Flushes the single-flight write queue before wiping keys,
  // (2) Wipes keys, session, and decrypted state from memory,
  // (3) Transitions to the locked screen (and surfaces any write flush error on the lock screen).
  const isLockingRef = useRef<boolean>(false);

  const executeUnifiedVaultLock = async (options: {
    revokePinLease: boolean;
    preserveContinuity?: boolean;
    reason: string;
  }) => {
    if (isLockingRef.current) return;
    isLockingRef.current = true;
    try {
      const stateSnapshot = latestCommittedStateRef.current || state;
      const activePw = getUnlockedVaultSession()?.password;
      const shouldPreserveContinuity =
        !options.revokePinLease && options.preserveContinuity === true;

      if (!shouldPreserveContinuity) {
        wipeSealedModalDraftCapsule();
      } else {
        const scrollOffsets = captureActiveDomScrollOffsets();
        const syncedNavMemory = recordSurfaceScrollOffset(
          navMemoryRef.current,
          activePage,
          activeView,
          activeProductId,
          {
            workspaceScrollTop: scrollOffsets.workspaceScrollTop,
            windowScrollTop: scrollOffsets.windowScrollTop,
          }
        );
        const activeModalKind: EphemeralModalKind = isProductModalOpen
          ? 'product-modal'
          : isQuickStockOpen
          ? 'quick-stock-modal'
          : isDosageModalOpen
          ? 'dosage-modal'
          : isTransactionModalOpen
          ? 'transaction-modal'
          : isCategoryModalOpen
          ? 'category-modal'
          : isCustomerModalOpen
          ? 'customer-modal'
          : isBuyerProfileModalOpen
          ? 'buyer-edit-modal'
          : isStockPdfOpen
          ? 'stock-pdf-modal'
          : isLocalVaultModalOpen
          ? 'local-vault-modal'
          : 'none';

        sealActiveModalDraftBeforeLock({
          workspace: {
            activePage,
            activeView,
            activeProductId,
            modalKind: activeModalKind,
            editingProductId: editingProduct?.id || null,
            focusedStrainId: focusedStrainIdForModal || null,
            quickStockProductId: productForStock?.id || null,
            dosageProductId: selectedProductIdForDose || null,
            dosagePreselectedStrainId: preselectedCartStrainIdForDose || null,
            editingLogId: editingLog?.id || null,
            txProductId: selectedProductIdForTx || null,
            txPreselectedCustomerId: preselectedCustomerIdForTx || null,
            editingTransactionId: editingTransaction?.id || null,
            stockPdfCustomerId: stockPdfCustomerId || null,
            workspaceScrollTop: scrollOffsets.workspaceScrollTop,
            windowScrollTop: scrollOffsets.windowScrollTop,
            modalScrollTop: scrollOffsets.modalScrollTop,
            openProductByTab: { ...syncedNavMemory.openProductByTab },
            scrollBySurface: { ...syncedNavMemory.scrollBySurface },
          },
          password: activePw,
        });
      }

      if (encryptDebounceRef.current) {
        clearTimeout(encryptDebounceRef.current);
        encryptDebounceRef.current = null;
      }

      const emptyLockedState: ApothecaryState = {
        version: 2,
        products: [],
        logs: [],
        categories: [],
        customers: [],
        transactions: [],
      };
      latestCommittedStateRef.current = emptyLockedState;

      // 0ms Synchronous Double-Buffered UI Lock & React Fiber Alternate Teardown:
      // Commit 1 synchronously clears decrypted state and mounts the lock gate;
      // Commit 2 rotates React's double-buffered alternate Fiber tree so zero decrypted props linger in RAM.
      clearDomTextSelection();
      revokeAllEphemeralBlobUrls();
      wipeClipboardOnVaultLock();
      navMemoryRef.current = scrubNavigationMemoryOnLock();
      pendingScrollRestoreRef.current = null;
      runAnimatedViewTransition(
        'backward',
        () => {
          flushSync(() => {
            setSearchQuery('');
            setCategoryFilter('ALL');
            setSelectedBrandFilter('');
            setSelectedStrainFilter('');
            setSelectedProductTypeFilter('');
            setSelectedCreationOptionFilter('');
            setIsLocalVaultModalOpen(false);
            setIsStockPdfOpen(false);
            setIsProductModalOpen(false);
            setIsDosageModalOpen(false);
            setIsTransactionModalOpen(false);
            setIsQuickStockOpen(false);
            setIsCategoryModalOpen(false);
            setIsCustomerModalOpen(false);
            setIsBuyerProfileModalOpen(false);
            setIsDetailEditMode(false);
            setIsCsvExportAuthModalOpen(false);
            setPendingSettleTransaction(null);
            setExpandedStrainProductIds({});
            setActiveProductId(null);
            setActiveView('dashboard');
            setState(emptyLockedState);
            setIsVaultLocked(true);
          });
          flushSync(() => {
            setLockTeardownGeneration((gen) => gen + 1);
          });
        },
        { immediate: true }
      );

      if (!options.revokePinLease) {
        await syncStateToActiveBiometricLease(stateSnapshot).catch(() => {});
      }

      const flushRes = await flushSingleFlightVaultWriteQueue(
        stateSnapshot,
        activePw,
        options.reason
      ).catch((err: any) => ({
        ok: false,
        error: err?.message || 'Failed to flush pending vault save before lock.',
      }));

      if (!flushRes.ok && flushRes.error) {
        setLockFlushError(flushRes.error);
      } else {
        setLockFlushError(null);
      }

      wipeInMemoryFileSyncStateOnLock();
      zeroizeSessionKeyCustody();
      if (options.revokePinLease) {
        emergencyCloseDatabaseAndRevokeBiometrics();
        dismissPersistentVaultLockNotification().catch(() => {});
        showToast(
          'Full Seal complete: active session revoked & Master Password required.'
        );
      } else {
        sealRamOnWindowClose({
          preserveSealedDraftCapsule: shouldPreserveContinuity,
        });
        const lease = getValidBiometricQuickUnlockLease();
        if (lease && lease.hasQuickPin) {
          showPersistentVaultLockNotification(lease, 'pin-locked').catch(
            () => {}
          );
          showToast('Locked to Quick PIN screen.');
        } else {
          dismissPersistentVaultLockNotification().catch(() => {});
          showToast('Vault locked. Master Password required.');
        }
      }
    } finally {
      isLockingRef.current = false;
    }
  };

  // Auto-lock / app-switch handler: seals scroll position & open modal drafts in RAM AES-256-GCM
  const handleAutoLockPreserveContinuity = () => {
    void executeUnifiedVaultLock({
      revokePinLease: false,
      preserveContinuity: true,
      reason: 'Pre-Lock Write Queue Flush (Auto-Lock Continuity)',
    });
  };

  // Manual Lock to Quick PIN: deliberately discards scroll/modal continuity for a clean top-of-page unlock
  const handleManualLockToQuickPin = () => {
    void executeUnifiedVaultLock({
      revokePinLease: false,
      preserveContinuity: false,
      reason: 'Pre-Lock Write Queue Flush (Manual Quick PIN Lock)',
    });
  };

  const handleFullSealAndRevokeBiometrics = () => {
    void executeUnifiedVaultLock({
      revokePinLease: true,
      preserveContinuity: false,
      reason: 'Pre-Lock Write Queue Flush (Full Seal)',
    });
  };
  const latestHostAffinityTamperSealRef = useRef<() => void>(() => {});
  latestHostAffinityTamperSealRef.current = handleFullSealAndRevokeBiometrics;

  const pushNavHistory = (
    page: PrimaryPageTab,
    view: 'dashboard' | 'detail',
    productId: string | null
  ) => {
    try {
      if (typeof window !== 'undefined' && window.history?.pushState) {
        window.history.pushState(
          { rePage: page, reView: view, reProductId: productId },
          ''
        );
      }
    } catch {
      // Ignore history security errors in sandboxed iframes
    }
  };

  const recordCurrentToStack = () => {
    const currentProd = activeProductId
      ? state.products.find((p) => p.id === activeProductId)
      : null;
    const currentLabel =
      activeView === 'detail' && currentProd
        ? currentProd.name
        : PAGE_LABELS[activePage] || 'Home';
    const nextStack = [
      ...navHistoryStackRef.current.slice(-18),
      {
        page: activePage,
        view: activeView,
        productId: activeProductId,
        label: currentLabel,
      },
    ];
    navHistoryStackRef.current = nextStack;
    setNavHistoryStack(nextStack);
  };

  const handleSelectPage = (page: PrimaryPageTab) => {
    const currentScroll = getCurrentDomScrollSnapshot();
    const validProductIds = state.products.map((p) => p.id);
    const resolved = resolveTabSwitchTarget(
      navMemoryRef.current,
      activePage,
      activeView,
      activeProductId,
      page,
      validProductIds,
      currentScroll
    );
    navMemoryRef.current = resolved.nextMemory;
    if (resolved.isNoOp) {
      return;
    }

    const prevIdx = PAGE_TAB_ORDER[activePage] ?? 0;
    const nextIdx = PAGE_TAB_ORDER[page] ?? 0;
    const direction: 'forward' | 'backward' =
      nextIdx < prevIdx ? 'backward' : 'forward';

    recordCurrentToStack();
    if (isUnlockCardEntranceActive) {
      setIsUnlockCardEntranceActive(false);
    }
    pendingScrollRestoreRef.current = resolved.restoreScroll;
    runAnimatedViewTransition(
      direction,
      () => {
        setMountedTabs((prev) =>
          prev[page] ? prev : { ...prev, [page]: true }
        );
        setActiveProductId(resolved.nextProductId);
        setActiveView(resolved.nextView);
        setActivePage(resolved.nextPage);
        setActiveSearchScope(
          resolved.nextView === 'dashboard' && resolved.nextPage === 'products'
            ? categoryFilter
            : 'ALL'
        );
        pushNavHistory(
          resolved.nextPage,
          resolved.nextView,
          resolved.nextProductId
        );
      },
      { isNestedReturn: false }
    );
  };

  const handleNavigateHome = () => {
    if (activePage === 'stash') {
      // Confirmed UX decision: when already on Home with an open product card,
      // keep the product card open (close strictly via Back or Escape).
      if (activeView === 'detail' && activeProductId) {
        return;
      }
      if (
        searchQuery ||
        categoryFilter !== 'ALL' ||
        tagFilter ||
        activeSearchScope !== 'ALL'
      ) {
        setSearchQuery('');
        setCategoryFilter('ALL');
        setTagFilter(null);
        setActiveSearchScope('ALL');
      }
      return;
    }
    handleSelectPage('stash');
  };

  const handleSelectProduct = (productId: string) => {
    if (activeView === 'detail' && activeProductId === productId) return;
    const currentScroll = getCurrentDomScrollSnapshot();
    const opened = openProductOnTab(navMemoryRef.current, activePage, productId, {
      currentView: activeView,
      currentProductId: activeProductId,
      currentScroll,
    });
    navMemoryRef.current = opened.nextMemory;
    pendingScrollRestoreRef.current = opened.restoreScroll;
    recordCurrentToStack();
    runAnimatedViewTransition('forward', () => {
      setActiveProductId(productId);
      setActiveView('detail');
      setActiveSearchScope('ALL');
      pushNavHistory(activePage, 'detail', productId);
    });
  };

  const replaceNavHistory = (
    page: PrimaryPageTab,
    view: 'dashboard' | 'detail',
    productId: string | null
  ) => {
    try {
      if (typeof window !== 'undefined' && window.history?.replaceState) {
        window.history.replaceState(
          { rePage: page, reView: view, reProductId: productId },
          ''
        );
      }
    } catch {
      // Ignore history security errors in sandboxed iframes
    }
  };

  const handleBackFromDetail = () => {
    const now = Date.now();
    if (now - lastBackNavigationTsRef.current < 60) return;
    lastBackNavigationTsRef.current = now;

    // Explicitly close the active tab's open product card and return to this
    // tab's saved scroll position (even if the user switched tabs while it was open).
    const closed = closeOpenProductOnTab(
      navMemoryRef.current,
      activePage,
      activeProductId
    );
    navMemoryRef.current = closed.nextMemory;
    pendingScrollRestoreRef.current = closed.restoreScroll;

    const currentStack = navHistoryStackRef.current;
    const nextStack =
      currentStack.length > 0 &&
      currentStack[currentStack.length - 1]?.page === activePage &&
      currentStack[currentStack.length - 1]?.view === 'dashboard'
        ? currentStack.slice(0, -1)
        : currentStack;
    navHistoryStackRef.current = nextStack;

    runAnimatedViewTransition(
      'backward',
      () => {
        setNavHistoryStack(nextStack);
        setActiveProductId(null);
        setActiveView('dashboard');
        setActivePage(closed.nextPage);
        replaceNavHistory(closed.nextPage, 'dashboard', null);
      },
      { isNestedReturn: true }
    );
  };

  const canGoBackShortcut =
    activeView === 'detail' ||
    navHistoryStack.length > 0 ||
    activePage !== 'stash';

  const canGoBack = canGoBackShortcut;

  const previousStackEntry =
    navHistoryStack.length > 0
      ? navHistoryStack[navHistoryStack.length - 1]
      : null;

  const backLabel =
    activeView === 'detail'
      ? `Back to ${
          PAGE_LABELS[activePage] || previousStackEntry?.label || 'Catalog'
        } (Alt+Left)`
      : previousStackEntry
      ? `Back to ${previousStackEntry.label}`
      : 'Back to Home';

  const handleNavigateBack = () => {
    if (activeView === 'detail') {
      handleBackFromDetail();
      return;
    }
    const now = Date.now();
    if (now - lastBackNavigationTsRef.current < 60) return;
    lastBackNavigationTsRef.current = now;

    const currentScroll = getCurrentDomScrollSnapshot();
    navMemoryRef.current = recordSurfaceScrollOffset(
      navMemoryRef.current,
      activePage,
      activeView,
      activeProductId,
      currentScroll
    );

    const currentStack = navHistoryStackRef.current;
    if (currentStack.length > 0) {
      const target = currentStack[currentStack.length - 1];
      const nextStack = currentStack.slice(0, -1);
      navHistoryStackRef.current = nextStack;
      const validIds = new Set(state.products.map((p) => p.id));
      const targetProdId =
        target.view === 'detail' && target.productId && validIds.has(target.productId)
          ? target.productId
          : null;
      const targetView: 'dashboard' | 'detail' = targetProdId ? 'detail' : 'dashboard';
      navMemoryRef.current = {
        ...navMemoryRef.current,
        openProductByTab: {
          ...navMemoryRef.current.openProductByTab,
          [target.page]: targetProdId,
        },
      };
      pendingScrollRestoreRef.current = getSavedSurfaceScrollOffset(
        navMemoryRef.current,
        target.page,
        targetView,
        targetProdId
      );
      runAnimatedViewTransition(
        'backward',
        () => {
          setNavHistoryStack(nextStack);
          setActivePage(target.page);
          setActiveView(targetView);
          setActiveProductId(targetProdId);
          replaceNavHistory(target.page, targetView, targetProdId);
        },
        { isNestedReturn: false }
      );
      return;
    }
    if (activePage !== 'stash') {
      handleSelectPage('stash');
    }
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      if (!window.history.state || !window.history.state.rePage) {
        window.history.replaceState(
          { rePage: activePage, reView: activeView, reProductId: activeProductId },
          ''
        );
      }
    } catch {
      // Ignore
    }

    const onNativeBack = (): boolean => {
      if (isVaultLocked) return false;
      // Close any open modal first on native backflow
      if (pendingSettleTransaction) {
        setPendingSettleTransaction(null);
        return true;
      }
      if (isTransactionModalOpen) {
        setIsTransactionModalOpen(false);
        return true;
      }
      if (isProductModalOpen) {
        setIsProductModalOpen(false);
        return true;
      }
      if (isDosageModalOpen) {
        setIsDosageModalOpen(false);
        return true;
      }
      if (isQuickStockOpen) {
        setIsQuickStockOpen(false);
        return true;
      }
      if (isCategoryModalOpen) {
        setIsCategoryModalOpen(false);
        return true;
      }
      if (isCustomerModalOpen) {
        setIsCustomerModalOpen(false);
        return true;
      }
      if (isLocalVaultModalOpen) {
        setIsLocalVaultModalOpen(false);
        return true;
      }
      if (isStockPdfOpen) {
        setIsStockPdfOpen(false);
        return true;
      }
      if (canGoBackShortcut) {
        handleNavigateBack();
        return true;
      }
      return false;
    };

    const onPopState = (e: PopStateEvent) => {
      if (isVaultLocked) return;
      const now = Date.now();
      if (now - lastBackNavigationTsRef.current < 50) return;
      lastBackNavigationTsRef.current = now;

      const curPage = activePageRef.current;
      const curView = activeViewRef.current;
      const curProdId = activeProductIdRef.current;

      const st = e.state;
      if (st && st.rePage) {
        const targetPage = st.rePage as PrimaryPageTab;
        const rawTargetView = (st.reView as 'dashboard' | 'detail') || 'dashboard';
        const rawTargetProdId = (st.reProductId as string | null) || null;
        const validIds = new Set(
          (latestCommittedStateRef.current?.products || state.products).map(
            (p) => p.id
          )
        );
        const targetProdId =
          rawTargetView === 'detail' &&
          rawTargetProdId &&
          validIds.has(rawTargetProdId)
            ? rawTargetProdId
            : null;
        const targetView: 'dashboard' | 'detail' = targetProdId
          ? 'detail'
          : 'dashboard';
        if (
          targetPage === curPage &&
          targetView === curView &&
          targetProdId === curProdId
        ) {
          return;
        }
        const prevIdx = PAGE_TAB_ORDER[curPage] ?? 0;
        const nextIdx = PAGE_TAB_ORDER[targetPage] ?? 0;
        const isGoingBack =
          (curView === 'detail' && targetView === 'dashboard') ||
          nextIdx <= prevIdx;

        if (isGoingBack && navHistoryStackRef.current.length > 0) {
          const nextStack = navHistoryStackRef.current.slice(0, -1);
          navHistoryStackRef.current = nextStack;
          setNavHistoryStack(nextStack);
        }

        const isReturningFromNested =
          curView === 'detail' &&
          targetView === 'dashboard' &&
          targetPage === curPage;
        if (isReturningFromNested) {
          const closed = closeOpenProductOnTab(
            navMemoryRef.current,
            curPage,
            curProdId
          );
          navMemoryRef.current = closed.nextMemory;
          pendingScrollRestoreRef.current = closed.restoreScroll;
        } else {
          navMemoryRef.current = recordSurfaceScrollOffset(
            navMemoryRef.current,
            curPage,
            curView,
            curProdId,
            getCurrentDomScrollSnapshot()
          );
          navMemoryRef.current = {
            ...navMemoryRef.current,
            openProductByTab: {
              ...navMemoryRef.current.openProductByTab,
              [targetPage]: targetProdId,
            },
          };
          pendingScrollRestoreRef.current = getSavedSurfaceScrollOffset(
            navMemoryRef.current,
            targetPage,
            targetView,
            targetProdId
          );
        }
        runAnimatedViewTransition(
          isGoingBack ? 'backward' : 'forward',
          () => {
            setActivePage(targetPage);
            setActiveView(targetView);
            setActiveProductId(targetProdId);
          },
          { isNestedReturn: isReturningFromNested }
        );
      } else if (curView === 'detail') {
        lastBackNavigationTsRef.current = 0;
        handleBackFromDetail();
      } else if (curPage !== 'stash') {
        handleSelectPage('stash');
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isVaultLocked) return;
      const target = e.target as HTMLElement | null;
      const tagName = target?.tagName?.toLowerCase();
      const isEditable =
        tagName === 'input' ||
        tagName === 'textarea' ||
        tagName === 'select' ||
        Boolean(target?.isContentEditable);

      if (e.altKey && e.key === 'ArrowLeft') {
        e.preventDefault();
        onNativeBack();
      } else if (e.key === 'Backspace' && !isEditable && canGoBackShortcut) {
        e.preventDefault();
        onNativeBack();
      } else if (e.key === 'Escape' && !isEditable) {
        if (onNativeBack()) {
          e.preventDefault();
        }
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (isVaultLocked) return;
      // Support hardware Mouse Back Button (XButton1 / button === 3)
      if (e.button === 3) {
        if (onNativeBack()) {
          e.preventDefault();
          e.stopPropagation();
        }
      }
    };

    if (!isVaultLocked) {
      (window as any).__HANDLE_NATIVE_BACK__ = onNativeBack;
    }

    window.addEventListener('popstate', onPopState);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('auxclick', onMouseUp);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('auxclick', onMouseUp);
      if ((window as any).__HANDLE_NATIVE_BACK__ === onNativeBack) {
        delete (window as any).__HANDLE_NATIVE_BACK__;
      }
    };
  }, [
    activePage,
    activeView,
    activeProductId,
    navHistoryStack,
    isVaultLocked,
    canGoBackShortcut,
    pendingSettleTransaction,
    isTransactionModalOpen,
    isProductModalOpen,
    isDosageModalOpen,
    isQuickStockOpen,
    isCategoryModalOpen,
    isCustomerModalOpen,
    isLocalVaultModalOpen,
    isStockPdfOpen,
  ]);

  const activeChildModalCount = useActiveChildModalCount();

  const isAnyWorkspaceModalOpen =
    activeChildModalCount > 0 ||
    isProductModalOpen ||
    isDosageModalOpen ||
    isTransactionModalOpen ||
    isCategoryModalOpen ||
    isCustomerModalOpen ||
    isBuyerProfileModalOpen ||
    isQuickStockOpen ||
    deleteModalState.isOpen ||
    isLocalVaultModalOpen ||
    isStockPdfOpen ||
    isCsvExportAuthModalOpen ||
    isApkModalOpen ||
    isWindowsModalOpen ||
    Boolean(pendingSettleTransaction) ||
    isFirstSavePasswordModalOpen;

  useEffect(() => {
    if (activeView !== 'detail' && isDetailEditMode) {
      setIsDetailEditMode(false);
    }
  }, [activeView, activePage, isDetailEditMode]);

  const isEditScrollLocked = isAnyWorkspaceModalOpen || isDetailEditMode;

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const lockAttr = isEditScrollLocked ? 'true' : 'false';
    document.documentElement?.setAttribute('data-edit-scroll-locked', lockAttr);
    document.body?.setAttribute('data-edit-scroll-locked', lockAttr);
    return () => {
      document.documentElement?.setAttribute('data-edit-scroll-locked', 'false');
      document.body?.setAttribute('data-edit-scroll-locked', 'false');
    };
  }, [isEditScrollLocked]);

  useEffect(() => {
    if (typeof document === 'undefined' || !document.documentElement) return;
    document.documentElement.setAttribute(
      'data-unlock-transitioning',
      isUnlockCardEntranceActive || isUnlockShaderDeferred ? 'true' : 'false'
    );
    if (isCascadeActive || isUnlockCardEntranceActive) {
      document.documentElement.setAttribute('data-motion-active', 'true');
      return;
    }
    if (isAnyWorkspaceModalOpen) {
      document.documentElement.setAttribute('data-motion-active', 'true');
      const timer = window.setTimeout(() => {
        document.documentElement?.setAttribute('data-motion-active', 'false');
      }, 240);
      return () => window.clearTimeout(timer);
    }
    document.documentElement.setAttribute('data-motion-active', 'false');
  }, [
    isCascadeActive,
    isUnlockCardEntranceActive,
    isUnlockShaderDeferred,
    isAnyWorkspaceModalOpen,
  ]);

  return (
    <div
      data-testid="native-fluid-root-viewport"
      data-native-fluid-viewport="true"
      data-lock-teardown-gen={lockTeardownGeneration}
      data-edit-scroll-locked={isEditScrollLocked ? 'true' : 'false'}
      className={`qvault-native-fluid-viewport ${
        isFluent ? 'theme-windows-fluent' : 'theme-android-m3'
      } ${
        navLayoutMode === 'bottom-bar'
          ? 'pb-20 overflow-x-hidden'
          : 'min-h-screen overflow-x-clip'
      } flex flex-col antialiased selection:bg-[#a9f2d5] selection:text-[#032419] relative`}
    >
      {/* Hardware-Accelerated 1200ms 3D Fractal & 5-Stroke Flowery Sigil Launch Trace */}
      {showSplash && (
        <SplashScreen
          designMode={designMode}
          onStartShadeInHandoff={handleSplashShadeInHandoff}
          onComplete={handleSplashComplete}
        />
      )}

      {/* Full-Screen Zero-Plaintext Vault Setup / Lock Gate */}
      {isVaultLocked && (
        <VaultLockGateModal
          designMode={designMode}
          currentState={state}
          isSplashActive={showSplash && !splashHandoffActive}
          lockFlushError={lockFlushError}
          onPlaintextNotice={(notice) => showToast(notice)}
          onOpenWindowsApp={() => setIsWindowsModalOpen(true)}
          onOpenAndroidApk={() => setIsApkModalOpen(true)}
          onPortalMorphStart={(decryptedState) => {
            if (
              typeof document === 'undefined' ||
              document.visibilityState === 'visible'
            ) {
              suppressWindowBlurPrivacyVeilTemporarily(
                designMode === 'windows-fluent' ? 1100 : 250
              );
            }
            setLockFlushError(null);
            latestCommittedStateRef.current = decryptedState;
            justUnlockedFromGateRef.current = true;
            setState(decryptedState);
            setMountedTabs((prev) => ({
              ...prev,
              [activePage]: true,
            }));
            setIsUnlockMorphHandoffActive(true);
            setIsUnlockCardEntranceActive(true);
            setIsUnlockShaderDeferred(true);
            setIsCascadeActive(false);
            if (unlockEntranceTimerRef.current) {
              window.clearTimeout(unlockEntranceTimerRef.current);
            }
            if (unlockShaderWarmupTimerRef.current) {
              window.clearTimeout(unlockShaderWarmupTimerRef.current);
            }
            const unlockSettleMs = 180;
            unlockEntranceTimerRef.current = window.setTimeout(() => {
              setIsUnlockCardEntranceActive(false);
              setIsCascadeActive(false);
              if (workspaceStageRef.current) {
                workspaceStageRef.current.setAttribute('data-cascade-active', 'false');
              }
              unlockEntranceTimerRef.current = null;
            }, unlockSettleMs);
            unlockShaderWarmupTimerRef.current = window.setTimeout(() => {
              window.requestAnimationFrame(() => {
                setIsUnlockShaderDeferred(false);
              });
              unlockShaderWarmupTimerRef.current = null;
            }, unlockSettleMs + 24);
          }}
          onUnlockSuccess={(decryptedState, methodLabel) => {
            const alreadyMorphedIn = isUnlockMorphHandoffActive;
            if (
              typeof document === 'undefined' ||
              document.visibilityState === 'visible'
            ) {
              suppressWindowBlurPrivacyVeilTemporarily(
                designMode === 'windows-fluent' ? 650 : 200
              );
            }
            setLockFlushError(null);
            setIsUnlockMorphHandoffActive(false);
            latestCommittedStateRef.current = decryptedState;
            justUnlockedFromGateRef.current = true;
            const restoredContinuity = consumeSealedModalDraftAfterUnlock(
              getUnlockedVaultSession()?.password
            );
            const targetActivePage = restoredContinuity?.workspace.activePage ?? activePage;
            setMountedTabs((prev) => ({
              ...prev,
              [targetActivePage]: true,
            }));
            const applyUnlockedWorkspaceState = () => {
              const hasRestoredScroll = Boolean(
                restoredContinuity &&
                  ((restoredContinuity.workspace.workspaceScrollTop || 0) > 0 ||
                    (restoredContinuity.workspace.windowScrollTop || 0) > 0 ||
                    (restoredContinuity.workspace.modalScrollTop || 0) > 0)
              );
              if (restoredContinuity) {
                beginContinuityRestoreFocusGuard(950);
                if (hasRestoredScroll) {
                  skipNextScrollResetRef.current = true;
                }
              }
              setState(decryptedState);
              setIsCascadeActive(false);
              setIsVaultLocked(false);
              if (designMode === 'windows-fluent' && !restoredContinuity) {
                window.requestAnimationFrame(() => {
                  try {
                    workspaceStageRef.current?.focus({ preventScroll: true });
                  } catch {
                    // ignore focus transfer restrictions
                  }
                });
              }
              if (restoredContinuity) {
                const ws = restoredContinuity.workspace;
                const validUnlockedIds = new Set(
                  decryptedState.products.map((p) => p.id)
                );
                const sanitizedOpenByTab: NavigationMemoryState['openProductByTab'] = {};
                if (ws.openProductByTab) {
                  (
                    Object.entries(ws.openProductByTab) as [
                      PrimaryPageTab,
                      string | null | undefined,
                    ][]
                  ).forEach(([tabKey, prodId]) => {
                    sanitizedOpenByTab[tabKey] =
                      prodId && validUnlockedIds.has(prodId) ? prodId : null;
                  });
                }
                const restoredDetailValid =
                  ws.activeView === 'detail' &&
                  Boolean(ws.activeProductId) &&
                  validUnlockedIds.has(ws.activeProductId as string);
                sanitizedOpenByTab[ws.activePage] = restoredDetailValid
                  ? ws.activeProductId
                  : null;
                navMemoryRef.current = {
                  openProductByTab: sanitizedOpenByTab,
                  scrollBySurface: ws.scrollBySurface
                    ? { ...ws.scrollBySurface }
                    : {},
                };
                setActivePage(ws.activePage);
                if (restoredDetailValid && ws.activeProductId) {
                  setActiveProductId(ws.activeProductId);
                  setActiveView('detail');
                } else {
                  setActiveProductId(null);
                  setActiveView('dashboard');
                }

                if (ws.modalKind === 'product-modal') {
                  const matchedProd = ws.editingProductId
                    ? decryptedState.products.find((p) => p.id === ws.editingProductId) || null
                    : null;
                  setEditingProduct(matchedProd);
                  setFocusedStrainIdForModal(ws.focusedStrainId || null);
                  setIsProductModalOpen(true);
                } else if (ws.modalKind === 'quick-stock-modal') {
                  const matchedStockProd = ws.quickStockProductId
                    ? decryptedState.products.find((p) => p.id === ws.quickStockProductId) || null
                    : null;
                  if (matchedStockProd) {
                    setProductForStock(matchedStockProd);
                    setIsQuickStockOpen(true);
                  }
                } else if (ws.modalKind === 'dosage-modal') {
                  const matchedLog = ws.editingLogId
                    ? decryptedState.logs.find((l) => l.id === ws.editingLogId) || null
                    : null;
                  setSelectedProductIdForDose(
                    ws.dosageProductId || decryptedState.products[0]?.id || ''
                  );
                  setPreselectedCartStrainIdForDose(ws.dosagePreselectedStrainId || null);
                  setEditingLog(matchedLog);
                  setIsDosageModalOpen(true);
                } else if (ws.modalKind === 'transaction-modal') {
                  const matchedTx = ws.editingTransactionId
                    ? decryptedState.transactions.find((t) => t.id === ws.editingTransactionId) ||
                      null
                    : null;
                  setSelectedProductIdForTx(
                    ws.txProductId || decryptedState.products[0]?.id || ''
                  );
                  setPreselectedCustomerIdForTx(ws.txPreselectedCustomerId || null);
                  setEditingTransaction(matchedTx);
                  setIsTransactionModalOpen(true);
                } else if (ws.modalKind === 'category-modal') {
                  setIsCategoryModalOpen(true);
                } else if (ws.modalKind === 'customer-modal') {
                  setIsCustomerModalOpen(true);
                } else if (ws.modalKind === 'stock-pdf-modal') {
                  setStockPdfCustomerId(ws.stockPdfCustomerId || null);
                  setIsStockPdfOpen(true);
                } else if (ws.modalKind === 'local-vault-modal') {
                  setIsLocalVaultModalOpen(true);
                }

                if (hasRestoredScroll) {
                  scheduleSettledScrollRestore({
                    workspaceScrollTop: ws.workspaceScrollTop,
                    windowScrollTop: ws.windowScrollTop,
                    modalScrollTop: ws.modalScrollTop,
                  });
                }
              }
              triggerConsolidatedUnlockBanner(`Unlocked via ${methodLabel}`);
              if (typeof window !== 'undefined' && !restoredContinuity) {
                window.requestAnimationFrame(() => {
                  const stageEl = document.querySelector<HTMLElement>(
                    'main[data-workspace-scroll-container="true"]'
                  );
                  stageEl?.focus({ preventScroll: true });
                });
              }
            };
            if (alreadyMorphedIn) {
              applyUnlockedWorkspaceState();
            } else {
              runAnimatedViewTransition('forward', applyUnlockedWorkspaceState, {
                immediate: true,
              });
            }
            window.setTimeout(() => {
              seedDiagnosticVaultBaseline(decryptedState, methodLabel);
              showPersistentVaultLockNotification(
                getValidBiometricQuickUnlockLease()
              ).catch(() => {});
            }, 820);
          }}
        />
      )}

      {/* Headless Zero-Height Vault Security & Native Notification Controller */}
      <PersistentVaultSecurityBar
        designMode={designMode}
        isVaultArmed={loadVaultSecurityConfig().isConfigured}
        isVaultLocked={isVaultLocked}
        isFormActive={isAnyWorkspaceModalOpen}
        unlockBannerMessage={unlockBannerMessage}
        onDismissUnlockBanner={() => setUnlockBannerMessage(null)}
        onNotify={showToast}
        onInstantCloseAndRevokeBiometrics={handleFullSealAndRevokeBiometrics}
        onSealRamKeepBiometrics={handleAutoLockPreserveContinuity}
        onConfigureVaultSecurity={() => handleSelectPage('settings')}
      />

      {/* Complete Pre-Authentication Visual Isolation:
          Do not mount or render the underlying dashboard, navigation chrome, or inventory modals
          while the vault is locked or unbound, except during the active liquid-glass unlock morph handoff. */}
      {(!isVaultLocked || isUnlockMorphHandoffActive) && (
        <>
          {/* Unified Dark-Emerald Command Bar / Device-Aware Top Menu Bar (Permanently mounted beneath full-screen modal scrims so Desktop background/Voronoi never fragments) */}
          <Navbar
            activePage={activePage}
            activeView={activeView}
            activeProductName={activeProduct?.name || null}
            isModalCovered={isAnyWorkspaceModalOpen}
            onSelectPage={handleSelectPage}
            onNavigateHome={handleNavigateHome}
            canGoBack={canGoBack}
            backLabel={backLabel}
            onNavigateBack={handleNavigateBack}
            onOpenNewProduct={handleOpenNewProduct}
            onOpenStockPdf={() => handleOpenStockPdf()}
            onOpenLocalVaultManager={() => {
              if (!isVaultLocked) {
                setIsLocalVaultModalOpen(true);
              }
            }}
            isLocalSyncActive={hasLiveLocalSyncHandle()}
            localSyncLabel={
              hasLiveLocalSyncHandle()
                ? getLiveLocalSyncFilename() || 'Bound Vault File'
                : 'No Bound Vault File'
            }
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            searchScopeChips={searchScopeChips}
            activeSearchScope={activeSearchScope}
            onSelectSearchScope={handleSelectSearchScope}
            searchMatchCount={searchMatchCount}
            searchTotalCount={searchTotalCount}
            designMode={designMode}
            navLayoutMode={navLayoutMode}
            isSidebarCollapsed={
              isDesktopSidebarCollapsed ||
              (navLayoutMode === 'top-bar' &&
                isNarrowDesktopViewportWidth(desktopViewportWidth))
            }
            isAutoCollapsedByViewport={
              navLayoutMode === 'top-bar' &&
              isNarrowDesktopViewportWidth(desktopViewportWidth)
            }
            isUltraCompactDesktop={
              navLayoutMode === 'top-bar' &&
              desktopViewportWidth > 0 &&
              desktopViewportWidth < DESKTOP_ULTRA_COMPACT_BREAKPOINT_PX
            }
            onToggleSidebarCollapsed={handleToggleDesktopSidebarCollapsed}
            onSetSidebarCollapsed={handleSetDesktopSidebarCollapsed}
            customerCount={state.customers.length}
            productCount={activeProducts.length}
            taxonomyIndex={globalTaxonomyIndex}
            selectedBrand={selectedBrandFilter}
            onSelectBrand={setSelectedBrandFilter}
            selectedStrain={selectedStrainFilter}
            onSelectStrain={setSelectedStrainFilter}
            selectedProductType={selectedProductTypeFilter}
            onSelectProductType={setSelectedProductTypeFilter}
            selectedCreationOption={selectedCreationOptionFilter}
            onSelectCreationOption={setSelectedCreationOptionFilter}
            taxonomySort={taxonomySort}
            onSelectTaxonomySort={setTaxonomySort}
            onResetTaxonomyFilters={handleResetTaxonomyFilters}
            onQuickLock={() => {
              const freshLease = getValidBiometricQuickUnlockLease();
              const freshRem = freshLease
                ? Math.max(0, Date.parse(freshLease.expiresAt) - Date.now())
                : 0;
              if (freshLease && freshLease.hasQuickPin && freshRem > 0) {
                handleManualLockToQuickPin();
              } else {
                handleFullSealAndRevokeBiometrics();
              }
            }}
            onEmergencyQuickSeal={handleFullSealAndRevokeBiometrics}
          />

          {/* Offline Status Warning */}
          {!isOnline && (
            <div className="bg-amber-950/80 border-b border-amber-600/50 text-amber-200 text-xs py-2 px-4 flex items-center justify-center gap-2 z-10">
              <WifiOff size={14} />
              <span>Offline mode active — All changes are preserved locally.</span>
            </div>
          )}

      {/* Main Container with Local Border-Trace Overlays & Smooth Foreground Opacity Fade */}
      <main
        tabIndex={-1}
        data-workspace-scroll-container="true"
        data-native-fluid-stage="true"
        data-edit-scroll-locked={isEditScrollLocked ? 'true' : 'false'}
        data-desktop-narrow={
          navLayoutMode === 'top-bar' &&
          isNarrowDesktopViewportWidth(desktopViewportWidth)
            ? 'true'
            : 'false'
        }
        data-desktop-ultra-compact={
          navLayoutMode === 'top-bar' &&
          desktopViewportWidth > 0 &&
          desktopViewportWidth < DESKTOP_ULTRA_COMPACT_BREAKPOINT_PX
            ? 'true'
            : 'false'
        }
        data-sidebar-drawer-overlay="floating-zero-content-jump"
        className={`relative outline-none qvault-native-fluid-stage fluent-dpi-container qvault-3d-perspective-stage qvault-sidebar-stage-sync ${
          navLayoutMode === 'bottom-bar'
            ? 'pt-3 pb-36'
            : navLayoutMode === 'top-bar' &&
              desktopViewportWidth > 0 &&
              desktopViewportWidth < DESKTOP_ULTRA_COMPACT_BREAKPOINT_PX
            ? 'pt-[60px] pb-6 pl-[68px]'
            : 'pt-[64px] pb-6 pl-[84px]'
        } flex-1 z-10 ${
          showSplash && !splashHandoffActive
            ? 'opacity-0 pointer-events-none'
            : 'opacity-100'
        }`}
      >
        <EmptyFractalGlassLattice
          variant="exit-refraction"
          designMode={designMode}
          isExiting={!isVaultLocked && !isNestedReturnTransition}
          transitionPhase="enter"
          transitionKey={`page-transition-${activeView}-${activePage}-${activeProductId || 'root'}`}
          className="!fixed inset-0 !z-[45]"
          idPrefix="page-exit-fractal"
        />

        {/* Persistent Top-of-Stage Voronoi & 4D Clifford Torus Backdrop — Deferred until after 180ms unlock settle */}
        <VoronoiPageHeaderBanner
          persistentBackdropOnly
          paused={isAnyWorkspaceModalOpen || isVaultLocked || isUnlockShaderDeferred}
          deferShaderMount={isUnlockShaderDeferred}
          slot={mapWorkspacePageToBackdropSlot(activePage, activeView)}
          variant={
            activeView !== 'detail' && activePage === 'settings'
              ? 'settings-wave-marine'
              : 'polar-terracotta'
          }
          testId="persistent-stage-voronoi-backdrop"
        />

        <div
          ref={workspaceStageRef}
          tabIndex={-1}
          data-testid="workspace-page-transition-stage"
          data-persistent-tabs="true"
          data-frosted-cascade="180ms-compositor-fade"
          data-frosted-slide-transition="stationary-zero-slide"
          data-directional-micro-glide="180ms-compositor-cross-fade"
          data-unlock-card-entrance={
            isUnlockCardEntranceActive ? 'compositor-180ms-fade' : 'settled'
          }
          data-slide-direction={navDirection}
          data-frosted-condensation="fluid-staggered-3d-settle-760ms"
          data-persistent-3d-frosted-glass="deepened-uniform-resting-depth"
          data-frosted-cascade-step={navStepCounter}
          data-cascade-active={
            isCascadeActive && !isNestedReturnTransition ? 'true' : 'false'
          }
          data-nested-return={isNestedReturnTransition ? 'true' : 'false'}
          className={`outline-none ${
            isNestedReturnTransition
              ? 'qvault-nested-return-settled'
              : 'qvault-stationary-page-stage'
          }`}
        >
          {activeView === 'detail' && activeProduct && (
            <div
              data-testid="detail-view-cascade-stage"
              data-nested-return="false"
              className={
                navStepCounter % 2 === 0
                  ? 'qvault-frosted-liquid-cascade-even'
                  : 'qvault-frosted-liquid-cascade-odd'
              }
            >
              <ProductDetail
                product={activeProduct}
                logs={logsByProductId.get(activeProduct.id) || []}
                transactions={state.transactions.filter(
                  (t) => t.productId === activeProduct.id
                )}
                categories={state.categories}
                searchQuery={deferredSearchQuery}
                searchScope={activeSearchScope}
                onBack={handleBackFromDetail}
                onEditProduct={handleOpenEditProduct}
                onDeleteProduct={handleDeleteProductPrompt}
                onAdjustStock={handleOpenQuickStock}
                onLogDose={handleOpenLogDose}
                onEditLog={handleOpenEditLog}
                onDeleteLog={handleDeleteLogPrompt}
                onLogTransaction={handleOpenLogTransaction}
                onEditTransaction={handleOpenEditTransaction}
                onDeleteTransaction={handleDeleteTransactionPrompt}
                onSettleTransactionBalance={handleSettleTransactionBalance}
                onToggleLowStockWarning={handleToggleLowStockWarning}
                onArchiveProduct={handleArchiveProduct}
                onRestoreArchivedProduct={(prod) =>
                  handleRestoreArchivedProduct(prod.id, { mode: 'remaining_stock' })
                }
                onOpenCustomerDatabase={() => handleSelectPage('customers')}
                onEditModeChange={setIsDetailEditMode}
                isStrainBoxOpen={expandedStrainProductIds[activeProduct.id] ?? true}
                onToggleStrainBox={(nextOpen) =>
                  handleToggleProductStrainBox(activeProduct.id, nextOpen)
                }
              />
            </div>
          )}

          {(mountedTabs.products || activePage === 'products') && (
            <div
              data-testid="persistent-tab-panel-products"
              data-tab-active={
                activeView !== 'detail' && activePage === 'products'
                  ? 'true'
                  : 'false'
              }
              data-nested-return={isNestedReturnTransition ? 'true' : 'false'}
              className={
                activeView !== 'detail' && activePage === 'products'
                  ? isNestedReturnTransition
                    ? 'block qvault-nested-return-settled'
                    : navStepCounter % 2 === 0
                    ? 'block qvault-frosted-liquid-cascade-even'
                    : 'block qvault-frosted-liquid-cascade-odd'
                  : 'hidden'
              }
            >
              <AllProductsView
                products={filteredProducts}
                allProducts={state.products}
                allProductsCount={activeProducts.length}
                archivedProducts={archivedProducts}
                archivedBatches={state.archivedBatches}
                onOpenBatchMerger={() => {
                  setActiveSearchScope('BACKUPS');
                  handleSelectPage('settings');
                  if (typeof window !== 'undefined') {
                    window.dispatchEvent(
                      new CustomEvent('qvault:focus-batch-merger')
                    );
                  }
                  window.setTimeout(() => {
                    if (typeof window !== 'undefined') {
                      window.dispatchEvent(
                        new CustomEvent('qvault:focus-batch-merger')
                      );
                    }
                    const el = document.querySelector(
                      '[data-testid="dual-json-batch-merger-panel"]'
                    );
                    if (el && typeof el.scrollIntoView === 'function') {
                      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }
                  }, 90);
                }}
                logs={state.logs}
                transactions={state.transactions}
                customers={state.customers}
                categories={state.categories}
                designMode={designMode}
                categoryFilter={categoryFilter}
                onSelectCategoryFilter={handleSelectCategoryFilter}
                lowStockCount={lowStockCount}
                tagFilter={tagFilter}
                onSelectTagFilter={setTagFilter}
                allProductTags={allProductTags}
                searchQuery={deferredSearchQuery}
                onResetFilters={() => {
                  setSearchQuery('');
                  setCategoryFilter('ALL');
                  setTagFilter(null);
                  setActiveSearchScope('ALL');
                  handleResetTaxonomyFilters();
                }}
                selectedBrand={selectedBrandFilter}
                selectedStrain={selectedStrainFilter}
                selectedProductType={selectedProductTypeFilter}
                selectedCreationOption={selectedCreationOptionFilter}
                taxonomySort={taxonomySort}
                onResetTaxonomyFilters={handleResetTaxonomyFilters}
                onOpenCategoryManager={() => setIsCategoryModalOpen(true)}
                onSelectProduct={handleSelectProduct}
                onEditProductModal={handleOpenEditProduct}
                onInlineSaveProduct={(data) => handleSaveProduct(data)}
                onDeleteProduct={handleDeleteProductPrompt}
                onQuickAdjustStock={handleOpenQuickStock}
                onLogDose={handleOpenLogDose}
                onEditLog={handleOpenEditLog}
                onLogTransaction={handleOpenLogTransaction}
                onArchiveProduct={handleArchiveProduct}
                onRestoreArchivedProduct={handleRestoreArchivedProduct}
                onRestoreArchivedBatchGroup={handleRestoreArchivedBatchGroup}
                onToggleLowStockWarning={handleToggleLowStockWarning}
                expandedStrainProductIds={expandedStrainProductIds}
                onToggleProductStrainBox={handleToggleProductStrainBox}
                savedBrands={state.savedBrands}
                savedCartTypes={state.savedCartTypes}
                savedStrains={state.savedStrains}
                onAddCategory={(input) =>
                  handleAddCategory({
                    name: input.name,
                    icon: input.icon || '✨',
                    color: input.color || 'emerald',
                  })
                }
                onUpdateCategory={(id, input) => {
                  const existingCat = state.categories.find((c) => c.id === id);
                  handleUpdateCategory(id, {
                    name: input.name ?? existingCat?.name ?? '',
                    icon: input.icon ?? existingCat?.icon ?? '✨',
                    color: input.color ?? existingCat?.color ?? 'emerald',
                  });
                }}
                onDeleteCategory={(id) => handleDeleteCategory(id)}
                onRenameTaxonomyItem={(tier, oldName, newName) => {
                  const nextState = renameTaxonomyRegistryItem(
                    state,
                    tier,
                    oldName,
                    newName
                  );
                  commitInventoryMutation(
                    nextState,
                    `Renamed ${tier} "${oldName}" to "${newName}"`
                  );
                  if (
                    tier === 'brand' &&
                    selectedBrandFilter.toLowerCase() === oldName.toLowerCase()
                  ) {
                    setSelectedBrandFilter(newName);
                  } else if (
                    tier === 'cartType' &&
                    selectedProductTypeFilter.toLowerCase() ===
                      oldName.toLowerCase()
                  ) {
                    setSelectedProductTypeFilter(newName);
                  } else if (
                    tier === 'strain' &&
                    selectedStrainFilter.toLowerCase() === oldName.toLowerCase()
                  ) {
                    setSelectedStrainFilter(newName);
                  }
                  showToast(`Renamed ${tier} "${oldName}" → "${newName}".`);
                }}
                onDeleteTaxonomyItem={(tier, targetName) => {
                  const nextState = deleteTaxonomyRegistryItem(
                    state,
                    tier,
                    targetName
                  );
                  commitInventoryMutation(
                    nextState,
                    `Deleted ${tier} "${targetName}"`
                  );
                  if (
                    tier === 'brand' &&
                    selectedBrandFilter.toLowerCase() ===
                      targetName.toLowerCase()
                  ) {
                    setSelectedBrandFilter('');
                  } else if (
                    tier === 'cartType' &&
                    selectedProductTypeFilter.toLowerCase() ===
                      targetName.toLowerCase()
                  ) {
                    setSelectedProductTypeFilter('');
                  } else if (
                    tier === 'strain' &&
                    selectedStrainFilter.toLowerCase() ===
                      targetName.toLowerCase()
                  ) {
                    setSelectedStrainFilter('');
                  }
                  showToast(
                    `Removed ${tier} "${targetName}" from global taxonomy.`
                  );
                }}
                onAddTaxonomyItem={(tier, newName) => {
                  const clean = newName.trim();
                  if (!clean) return;
                  if (tier === 'brand') {
                    const nextBrands = rememberBrandInRegistry(
                      clean,
                      state.savedBrands
                    );
                    commitInventoryMutation(
                      { ...state, savedBrands: nextBrands },
                      `Added brand "${clean}"`
                    );
                  } else if (tier === 'cartType') {
                    const nextTypes = rememberCartTypeInRegistry(
                      clean,
                      state.savedCartTypes
                    );
                    commitInventoryMutation(
                      { ...state, savedCartTypes: nextTypes },
                      `Added product type "${clean}"`
                    );
                  } else if (tier === 'strain') {
                    const nextStrains = rememberStrainsInRegistry(
                      [clean],
                      state.savedStrains
                    );
                    commitInventoryMutation(
                      { ...state, savedStrains: nextStrains },
                      `Added strain "${clean}"`
                    );
                  }
                  showToast(`Saved ${tier} "${clean}" to catalog registry.`);
                }}
                onBulkReassignTaxonomy={(input) => {
                  const nextState = bulkReassignProductTaxonomy(state, input);
                  const count =
                    (input.productIds?.length || 0) ||
                    (nextState !== state ? 1 : 0);
                  if (count > 0 || nextState !== state) {
                    commitInventoryMutation(
                      nextState,
                      `Bulk reassigned taxonomy across ${count} item(s)`
                    );
                    const mergedBrand = (
                      input.mergedBrandTarget ||
                      input.targetBrand ||
                      ''
                    ).trim();
                    if (
                      input.mode === 'merge_brands' &&
                      mergedBrand &&
                      selectedBrandFilter &&
                      [input.sourceBrandA, input.sourceBrandB, input.sourceBrandToMerge]
                        .map((b) => String(b || '').trim().toLowerCase())
                        .includes(selectedBrandFilter.toLowerCase())
                    ) {
                      setSelectedBrandFilter(mergedBrand);
                    }
                    const mergedStrain = (
                      input.mergedStrainTarget ||
                      input.targetStrain ||
                      ''
                    ).trim();
                    if (
                      input.mode === 'merge_strains' &&
                      mergedStrain &&
                      selectedStrainFilter &&
                      [input.sourceStrainA, input.sourceStrainB, input.sourceStrainToMerge]
                        .map((s) => String(s || '').trim().toLowerCase())
                        .includes(selectedStrainFilter.toLowerCase())
                    ) {
                      setSelectedStrainFilter(mergedStrain);
                    }
                    showToast(
                      `Updated taxonomy across vault database.`
                    );
                  }
                }}
              />
            </div>
          )}

          {(mountedTabs.margins || activePage === 'margins') && (
            <div
              data-testid="persistent-tab-panel-margins"
              data-tab-active={
                activeView !== 'detail' && activePage === 'margins'
                  ? 'true'
                  : 'false'
              }
              data-nested-return={isNestedReturnTransition ? 'true' : 'false'}
              className={
                activeView !== 'detail' && activePage === 'margins'
                  ? isNestedReturnTransition
                    ? 'block qvault-nested-return-settled'
                    : navStepCounter % 2 === 0
                    ? 'block qvault-frosted-liquid-cascade-even'
                    : 'block qvault-frosted-liquid-cascade-odd'
                  : 'hidden'
              }
            >
              <MarginsView
                state={state}
                designMode={designMode}
                searchQuery={deferredSearchQuery}
                searchScope={activeSearchScope}
                onExportCsv={handleExportCsv}
                onSelectProduct={handleSelectProduct}
                onEditTransaction={handleOpenEditTransaction}
                onSettleTransactionBalance={handleSettleTransactionBalance}
                onUpdateTransactionLateFeePct={handleUpdateTransactionLateFeePct}
              />
            </div>
          )}

          {(mountedTabs.customers || activePage === 'customers') && (
            <div
              data-testid="persistent-tab-panel-customers"
              data-tab-active={
                activeView !== 'detail' && activePage === 'customers'
                  ? 'true'
                  : 'false'
              }
              data-nested-return={isNestedReturnTransition ? 'true' : 'false'}
              className={
                activeView !== 'detail' && activePage === 'customers'
                  ? isNestedReturnTransition
                    ? 'block qvault-nested-return-settled'
                    : navStepCounter % 2 === 0
                    ? 'block qvault-frosted-liquid-cascade-even'
                    : 'block qvault-frosted-liquid-cascade-odd'
                  : 'hidden'
              }
            >
              <CustomersView
                customers={state.customers}
                buyerTierRates={normalizeBuyerTierRates(state.buyerTierRates)}
                transactions={state.transactions}
                products={state.products}
                categories={state.categories}
                designMode={designMode}
                searchQuery={deferredSearchQuery}
                activeTierScope={activeSearchScope}
                onSelectTierScope={setActiveSearchScope}
                onAddCustomer={handleAddCustomer}
                onUpdateCustomer={handleUpdateCustomer}
                onUpdateBuyerTierRates={handleUpdateBuyerTierRates}
                onDeleteCustomer={handleDeleteCustomer}
                onOpenStockPdfForCustomer={(custId) => handleOpenStockPdf(custId)}
                onSelectProduct={handleSelectProduct}
                onLogPaymentForCustomer={(custId, prodId) =>
                  handleOpenLogTransaction(prodId, custId)
                }
                onEditTransaction={handleOpenEditTransaction}
                onSettleTransactionBalance={handleSettleTransactionBalance}
                onUpdateTransactionLateFeePct={handleUpdateTransactionLateFeePct}
                onFormOpenChange={setIsBuyerProfileModalOpen}
              />
            </div>
          )}

          {(mountedTabs.settings || activePage === 'settings') && (
            <div
              data-testid="persistent-tab-panel-settings"
              data-tab-active={
                activeView !== 'detail' && activePage === 'settings'
                  ? 'true'
                  : 'false'
              }
              data-nested-return={isNestedReturnTransition ? 'true' : 'false'}
              className={
                activeView !== 'detail' && activePage === 'settings'
                  ? isNestedReturnTransition
                    ? 'block qvault-nested-return-settled'
                    : navStepCounter % 2 === 0
                    ? 'block qvault-frosted-liquid-cascade-even'
                    : 'block qvault-frosted-liquid-cascade-odd'
                  : 'hidden'
              }
            >
              <SettingsView
                state={state}
                designMode={designMode}
                searchQuery={deferredSearchQuery}
                searchScope={activeSearchScope}
                onOpenLocalVaultManager={() => setIsLocalVaultModalOpen(true)}
                onOpenWindowsApp={() => setIsWindowsModalOpen(true)}
                onOpenAndroidApk={() => setIsApkModalOpen(true)}
                onExportJson={handleExportJson}
                onExportLegacyTemplate={handleExportLegacyTemplate}
                onImportJson={handleImportJson}
                onResetSample={handleResetSample}
                onRestoreState={(restored) => {
                  commitInventoryMutation(restored, 'Restored via Settings');
                }}
                isLocalSyncActive={Boolean(hasLiveLocalSyncHandle() || autoSyncEnabled)}
                localSyncLabel={getLiveLocalSyncFilename() || 'Local Auto-Backup Active'}
                showToast={showToast}
                onReplayIntro={() => {
                  resetSplashBootLockForReplay();
                  splashHandoffFiredRef.current = false;
                  setSplashHandoffActive(false);
                  setShowSplash(true);
                }}
                onLockToQuickPin={handleManualLockToQuickPin}
              />
            </div>
          )}

          {(mountedTabs.stash || activePage === 'stash') && (
            <div
              data-testid="persistent-tab-panel-stash"
              data-tab-active={
                activeView !== 'detail' && activePage === 'stash'
                  ? 'true'
                  : 'false'
              }
              data-nested-return={isNestedReturnTransition ? 'true' : 'false'}
              className={
                activeView !== 'detail' && activePage === 'stash'
                  ? isNestedReturnTransition
                    ? 'block qvault-nested-return-settled'
                    : navStepCounter % 2 === 0
                    ? 'block qvault-frosted-liquid-cascade-even'
                    : 'block qvault-frosted-liquid-cascade-odd'
                  : 'hidden'
              }
            >
              <HomeShowcaseView
                products={activeProducts}
                allProducts={state.products}
                logs={state.logs}
                transactions={state.transactions}
                categories={state.categories}
                savedBrands={state.savedBrands}
                savedCreationOptions={state.savedCreationOptions}
                designMode={designMode}
                searchQuery={deferredSearchQuery}
                searchScope={activeSearchScope}
                onSearchChange={setSearchQuery}
                onSelectProduct={handleSelectProduct}
                onLogDose={(id, strainId) => handleOpenLogDose(id, strainId)}
                onLogTransaction={(id) => handleOpenLogTransaction(id)}
                onEditLog={handleOpenEditLog}
                onNavigateAllProducts={() => handleSelectPage('products')}
                selectedBrand={selectedBrandFilter}
                selectedStrain={selectedStrainFilter}
                selectedProductType={selectedProductTypeFilter}
                selectedCreationOption={selectedCreationOptionFilter}
                taxonomySort={taxonomySort}
                onResetTaxonomyFilters={handleResetTaxonomyFilters}
                expandedStrainProductIds={expandedStrainProductIds}
                onToggleProductStrainBox={handleToggleProductStrainBox}
              />
            </div>
          )}
        </div>
      </main>

      {/* Touch Device & Android APK Floating Overlay Plane: Permanently mounted beneath z-[90] modal scrims so closing modals never causes bottom bar pop-in */}
      {navLayoutMode === 'bottom-bar' && (
        typeof document !== 'undefined' && document.body ? (
          createPortal(
            <div
              data-testid="android-floating-nav-overlay"
              data-floating-nav-plane="true"
              data-bottom-locked-portal="true"
              data-modal-covered={isAnyWorkspaceModalOpen ? 'true' : 'false'}
              data-unlock-entering={isUnlockCardEntranceActive ? 'true' : 'false'}
              aria-hidden={isAnyWorkspaceModalOpen ? 'true' : undefined}
              style={{
                position: 'fixed',
                top: 'auto',
                bottom: 0,
                left: 0,
                right: 0,
                height: 0,
                overflow: 'visible',
                transform: 'none',
              }}
              className={`fixed inset-x-0 bottom-0 top-auto h-0 overflow-visible pointer-events-none z-[40] qvault-android-bottom-nav-portal ${
                isVaultLocked && !isUnlockMorphHandoffActive
                  ? 'opacity-0 invisible pointer-events-none'
                  : isAnyWorkspaceModalOpen
                  ? 'opacity-0 invisible pointer-events-none'
                  : 'opacity-100 visible'
              }`}
            >
              <button
                type="button"
                data-testid="mobile-fab-add-product"
                onClick={(e) => {
                  e.stopPropagation();
                  handleOpenNewProduct();
                }}
                onTouchStart={(e) => e.stopPropagation()}
                aria-label="Add new product"
                title="Add new product"
                className={`qvault-emerald-liquid-cta-btn qvault-android-floating-add-fab !p-0 !fixed right-5 bottom-20 z-[40] w-14 h-14 flex items-center justify-center cursor-pointer ${
                  isAnyWorkspaceModalOpen ? 'pointer-events-none' : 'pointer-events-auto'
                }`}
              >
                <EmeraldGlassAddProductSvg className="w-6 h-6 shrink-0 pointer-events-none" />
              </button>

              {/* Telegram Dynamic Liquid Glass Bottom Navigation (data-testid="touch-bottom-nav-bar", min-h-[44px] min-w-[56px]) */}
              <TelegramLiquidGlassTabBar
                variant="bottom"
                activePage={activePage}
                onSelectPage={handleSelectPage}
                productCount={activeProducts.length}
                customerCount={state.customers.length}
              />
            </div>,
            document.body
          )
        ) : null
      )}

      {/* Minimal Quiet Footer */}
      <footer className="mt-12 py-4 border-0 bg-[#030806] text-center text-xs text-[#d8f8ea]/60 z-10">
        <div className="fluent-dpi-container flex items-center justify-center">
          <div className="liquid-glass-monolith relative w-6 h-6 rounded-[4px] overflow-hidden flex items-center justify-center shrink-0">
            <div className="liquid-specular-sweep z-10" />
            <GeometricSigilLogo className="relative z-20 w-5 h-5" idPrefix="footer-geom" />
          </div>
        </div>
      </footer>

      {/* Modals */}
      <ProductModal
        isOpen={isProductModalOpen}
        onClose={() => {
          setIsProductModalOpen(false);
          setFocusedStrainIdForModal(null);
        }}
        categories={state.categories}
        customers={state.customers}
        savedBrands={state.savedBrands}
        savedCartTypes={state.savedCartTypes}
        savedStrains={state.savedStrains}
        savedCreationOptions={state.savedCreationOptions}
        onRenameTaxonomyItem={(tier, oldName, newName) => {
          const nextState = renameTaxonomyRegistryItem(
            state,
            tier,
            oldName,
            newName
          );
          commitInventoryMutation(
            nextState,
            `Renamed ${tier} "${oldName}" to "${newName}"`
          );
          if (
            tier === 'brand' &&
            selectedBrandFilter.toLowerCase() === oldName.toLowerCase()
          ) {
            setSelectedBrandFilter(newName);
          } else if (
            tier === 'cartType' &&
            selectedProductTypeFilter.toLowerCase() === oldName.toLowerCase()
          ) {
            setSelectedProductTypeFilter(newName);
          } else if (
            tier === 'strain' &&
            selectedStrainFilter.toLowerCase() === oldName.toLowerCase()
          ) {
            setSelectedStrainFilter(newName);
          }
          showToast(`Renamed ${tier} "${oldName}" → "${newName}".`);
        }}
        onDeleteTaxonomyItem={(tier, targetName) => {
          const nextState = deleteTaxonomyRegistryItem(state, tier, targetName);
          commitInventoryMutation(
            nextState,
            `Deleted ${tier} "${targetName}"`
          );
          if (
            tier === 'brand' &&
            selectedBrandFilter.toLowerCase() === targetName.toLowerCase()
          ) {
            setSelectedBrandFilter('');
          } else if (
            tier === 'cartType' &&
            selectedProductTypeFilter.toLowerCase() === targetName.toLowerCase()
          ) {
            setSelectedProductTypeFilter('');
          } else if (
            tier === 'strain' &&
            selectedStrainFilter.toLowerCase() === targetName.toLowerCase()
          ) {
            setSelectedStrainFilter('');
          }
          showToast(`Removed ${tier} "${targetName}" from global taxonomy.`);
        }}
        onOpenCategoryManager={() => {
          setIsProductModalOpen(false);
          setIsCategoryModalOpen(true);
        }}
        onDeleteProduct={handleDeleteProductPrompt}
        onSave={handleSaveProduct}
        initialProduct={editingProduct}
        focusedStrainId={focusedStrainIdForModal}
      />

      <DosageModal
        isOpen={isDosageModalOpen}
        onClose={() => setIsDosageModalOpen(false)}
        products={state.products}
        selectedProductId={selectedProductIdForDose}
        preselectedCartStrainId={preselectedCartStrainIdForDose}
        onSave={handleSaveDosage}
        onDeleteLog={handleDeleteLogPrompt}
        initialLog={editingLog}
      />

      <TransactionModal
        isOpen={isTransactionModalOpen}
        onClose={() => setIsTransactionModalOpen(false)}
        products={state.products}
        customers={state.customers}
        buyerTierRates={normalizeBuyerTierRates(state.buyerTierRates)}
        selectedProductId={selectedProductIdForTx}
        preselectedCustomerId={preselectedCustomerIdForTx}
        initialTransaction={editingTransaction}
        onSaveTransaction={handleSaveTransaction}
      />

      <CategoryModal
        isOpen={isCategoryModalOpen}
        onClose={() => setIsCategoryModalOpen(false)}
        categories={state.categories}
        products={state.products}
        onAddCategory={handleAddCategory}
        onUpdateCategory={handleUpdateCategory}
        onDeleteCategory={handleDeleteCategory}
      />

      <CustomerDatabaseModal
        isOpen={isCustomerModalOpen}
        onClose={() => setIsCustomerModalOpen(false)}
        customers={state.customers}
        buyerTierRates={normalizeBuyerTierRates(state.buyerTierRates)}
        transactions={state.transactions}
        products={state.products}
        categories={state.categories}
        onAddCustomer={handleAddCustomer}
        onUpdateCustomer={handleUpdateCustomer}
        onUpdateBuyerTierRates={handleUpdateBuyerTierRates}
        onDeleteCustomer={handleDeleteCustomer}
      />

      <QuickStockModal
        isOpen={isQuickStockOpen}
        onClose={() => setIsQuickStockOpen(false)}
        product={productForStock}
        onApplyStockChange={handleApplyStockChange}
      />

      <DeleteConfirmModal
        isOpen={deleteModalState.isOpen}
        onClose={() =>
          setDeleteModalState({ isOpen: false, type: 'product', item: null })
        }
        title={
          deleteModalState.type === 'product'
            ? 'Delete Product?'
            : deleteModalState.type === 'transaction'
            ? 'Delete Customer Transaction?'
            : 'Delete Dosage Log?'
        }
        description={
          deleteModalState.type === 'product'
            ? `Are you sure you want to permanently delete "${
                (deleteModalState.item as Product)?.name
              }"?`
            : deleteModalState.type === 'transaction'
            ? 'Are you sure you want to delete this customer transaction record?'
            : 'Are you sure you want to delete this recorded dosage experience?'
        }
        isLogDelete={
          deleteModalState.type === 'log' || deleteModalState.type === 'transaction'
        }
        onConfirm={handleConfirmDelete}
      />

      <LocalVaultFileModal
        isOpen={isLocalVaultModalOpen}
        onClose={() => {
          setIsLocalVaultModalOpen(false);
          setPendingImportEnvelope(null);
          setPendingImportFilename(null);
        }}
        currentState={state}
        onRestoreState={handleRestoreFromLocalSync}
        showToast={showToast}
        autoSyncEnabled={autoSyncEnabled}
        onToggleAutoSync={handleToggleAutoSync}
        initialPendingEnvelope={pendingImportEnvelope}
        initialPendingFilename={pendingImportFilename}
        onClearPendingEnvelope={() => {
          setPendingImportEnvelope(null);
          setPendingImportFilename(null);
        }}
      />

          <StockPdfModal
            isOpen={isStockPdfOpen}
            onClose={() => setIsStockPdfOpen(false)}
            products={activeProducts}
            logs={state.logs}
            categories={state.categories}
            customers={state.customers}
            designMode={designMode}
            initialCustomerId={stockPdfCustomerId}
            showToast={showToast}
          />

          <FullVaultPlainTextExportModal
            isOpen={isCsvExportAuthModalOpen}
            onClose={() => setIsCsvExportAuthModalOpen(false)}
            state={state}
            showToast={showToast}
            exportFormat="csv"
          />
        </>
      )}

      <AndroidApkModal
        isOpen={isApkModalOpen}
        onClose={() => setIsApkModalOpen(false)}
      />

      <WindowsAppModal
        isOpen={isWindowsModalOpen}
        onClose={() => setIsWindowsModalOpen(false)}
        state={state}
        showToast={showToast}
      />

      {/* Mandatory Double Confirmation Modal for Settling Partial Payment Balances */}
      {pendingSettleTransaction && (() => {
        const settleProd = state.products.find(
          (p) => p.id === pendingSettleTransaction.productId
        );
        const resolvedSettleCost = resolveTransactionCostBasis(
          pendingSettleTransaction,
          settleProd
        );
        const settleWhatWasPaidCost = resolvedSettleCost.totalCostBasis;
        const settleLateFeeAmt =
          Number(pendingSettleTransaction.partialPaymentFeeAmount) || 0;
        const settleLateFeePct =
          pendingSettleTransaction.partialPaymentFeePct ?? 5;
        const settleGrossWithLateFee = resolvedSettleCost.grossRevenueWithFee;
        const settleWhatIMakeNet = resolvedSettleCost.netProfit;

        const settleModalNode = (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirm Partial Balance Settlement"
            data-modal-layer="elevated"
            onClick={() => setPendingSettleTransaction(null)}
            className="fixed inset-0 bg-[#030806] qvault-frosted-modal-backdrop qvault-focus-edit-modal-backdrop z-[145] flex items-center justify-center p-3 sm:p-4 animate-fadeIn"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              data-testid="confirm-settle-balance-modal"
              className="fluent-dialog-surface faceted-modal-surface qvault-focus-edit-surface w-full max-w-md max-h-[90dvh] overflow-hidden flex flex-col border border-[#a9f2d5]/38 animate-tgModal"
            >
              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div className="flex items-center gap-2 text-sm font-bold text-[#e6fff5]">
                  <ShieldCheck size={16} className="text-[#a9f2d5]" />
                  <span>Confirm Partial Balance Settlement</span>
                </div>
              </div>
              <p className="text-xs text-[#a9f2d5]/90">
                Verify buyer, custom late fee ({settleLateFeePct}%), What Was Paid (cost basis), and What I Make (net profit) before marking this partial balance as{' '}
                <strong className="text-[#e6fff5]">Paid in Full</strong>.
              </p>
              <div className="grid grid-cols-2 gap-2.5 text-xs font-mono tabular-nums">
                <div className="p-3 rounded-xl volumetric-glass-card-emerald bg-[#061510]/90 border border-[#a9f2d5]/38">
                  <span className="text-[10px] font-sans font-bold uppercase text-[#a9f2d5] block">
                    Buyer &amp; Product
                  </span>
                  <span className="text-sm font-bold text-[#e6fff5] block truncate">
                    {pendingSettleTransaction.customerName}
                  </span>
                  <span className="text-[10px] text-[#a9f2d5] block truncate">
                    {settleProd?.name || 'Product'}
                  </span>
                </div>
                <div className="p-3 rounded-xl volumetric-glass-card-emerald bg-[#061510]/90 border border-[#a9f2d5]/38">
                  <span className="text-[10px] font-sans font-bold uppercase text-[#a9f2d5] block">
                    What Was Paid (Cost)
                  </span>
                  <span className="text-base font-black text-[#e6fff5] block">
                    ${settleWhatWasPaidCost.toFixed(2)}
                  </span>
                  <span className="text-[10px] text-[#a9f2d5] block">
                    Gross Return: ${settleGrossWithLateFee.toFixed(2)}
                  </span>
                </div>
                <div className="p-3 rounded-xl volumetric-glass-card-amber bg-[#191306]/85 border border-amber-400/40">
                  <span className="text-[10px] font-sans font-bold uppercase text-amber-200 block">
                    Remaining Balance Settled
                  </span>
                  <span className="text-base font-black text-[#e6fff5] block">
                    ${(Number(pendingSettleTransaction.remainingBalance) || 0).toFixed(2)}
                  </span>
                  <span className="text-[10px] text-amber-300 block">
                    Incl. +{settleLateFeePct}% late fee (${settleLateFeeAmt.toFixed(2)})
                  </span>
                </div>
                <div className="p-3 rounded-xl volumetric-glass-card-emerald bg-[#092218]/90 border border-[#a9f2d5]/55">
                  <span className="text-[10px] font-sans font-bold uppercase text-[#e6fff5] block">
                    What I Make (Net Margin)
                  </span>
                  <span className="text-base font-black text-[#a9f2d5] block">
                    {settleWhatIMakeNet >= 0 ? '+' : '-'}$
                    {Math.abs(settleWhatIMakeNet).toFixed(2)}
                  </span>
                  <span className="text-[10px] text-[#e6fff5] block">
                    Realized profit after cost
                  </span>
                </div>
              </div>
              </div>
              <div
                data-modal-footer-bar="true"
                className="shrink-0 qvault-geometric-action-bar flex items-center justify-end gap-2.5"
              >
                <button
                  type="button"
                  onClick={() => setPendingSettleTransaction(null)}
                  className="qvault-obsidian-ghost-cancel-btn px-4 py-2 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  data-testid="confirm-settle-balance-btn"
                  onClick={confirmSettleTransactionBalance}
                  className="qvault-emerald-liquid-cta-btn px-5 py-2 font-black text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 size={14} />
                  <span>
                    Confirm &amp; Settle $
                    {(Number(pendingSettleTransaction.remainingBalance) || 0).toFixed(2)}
                  </span>
                </button>
              </div>
            </div>
          </div>
        );
        return typeof document !== 'undefined' && document.body
          ? createPortal(settleModalNode, document.body)
          : settleModalNode;
      })()}

      {/* First-Save Master Password Setup Modal for Hydrated Plaintext .qvault / .json Imports */}
      {isFirstSavePasswordModalOpen &&
        (() => {
          const firstSaveNode = (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Set Master Password for Vault Save"
          data-modal-layer="elevated"
          onClick={() => {
            if (!isFirstSaveBusy) setIsFirstSavePasswordModalOpen(false);
          }}
          className="fixed inset-0 bg-[#030806] qvault-frosted-modal-backdrop qvault-focus-edit-modal-backdrop z-[145] flex items-center justify-center p-3 sm:p-4 animate-fadeIn"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              setFirstSaveError(null);
              const cleanPw = firstSaveNewPassword.trim();
              if (cleanPw.length < 8) {
                setFirstSaveError('Master Password must be at least 8 characters.');
                return;
              }
              if (cleanPw !== firstSaveConfirmPassword.trim()) {
                setFirstSaveError('Master Password and confirmation do not match.');
                return;
              }
              setIsFirstSaveBusy(true);
              try {
                const encRes = await encryptAndWritePlaintextBoundVaultFile(
                  latestCommittedStateRef.current,
                  cleanPw,
                  firstSavePasswordHint.trim()
                );
                if (!encRes.ok || !encRes.envelope) {
                  setFirstSaveError(
                    encRes.error || 'Failed to encrypt and save bound vault file.'
                  );
                  return;
                }
                const verifier = createPasswordVerifier(cleanPw);
                saveVaultSecurityConfig({
                  isConfigured: true,
                  securityMode: 'password_only',
                  kdfLevel: 'high',
                  passwordHint: firstSavePasswordHint.trim(),
                  passwordVerificationHash: verifier.hash,
                  passwordVerificationSalt: verifier.salt,
                  registeredYubiKeys: [],
                  ramOnlyMode: true,
                  updatedAt: new Date().toISOString(),
                });
                setUnlockedVaultSession({
                  password: cleanPw,
                  unlockedAt: new Date().toISOString(),
                });
                setIsFirstSavePasswordModalOpen(false);
                setFirstSaveNewPassword('');
                setFirstSaveConfirmPassword('');
                setFirstSavePasswordHint('');
                showToast(
                  `Encrypted & Saved "${
                    encRes.filename ||
                    getActiveBoundPlaintextVaultSession()?.filename ||
                    getLiveLocalSyncFilename() ||
                    'Vault'
                  }" in place`
                );
              } catch (err: any) {
                setFirstSaveError(
                  err?.message || 'Failed to encrypt and save plaintext vault.'
                );
              } finally {
                setIsFirstSaveBusy(false);
              }
            }}
            data-testid="first-save-password-modal"
            className="fluent-dialog-surface faceted-modal-surface qvault-focus-edit-surface w-full max-w-sm max-h-[90dvh] overflow-hidden flex flex-col border border-[#a9f2d5]/45 animate-tgModal"
          >
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-center pb-1">
              <div className="w-11 h-11 rounded-[6px] bg-[#06140f]/60 border border-[#a9f2d5]/45 flex items-center justify-center">
                <GeometricSigilLogo className="w-7 h-7" idPrefix="first-save-gate-sigil" />
              </div>
            </div>
            {firstSaveError && (
              <div className="p-2.5 rounded-[4px] bg-red-950/60 border border-red-500/40 text-xs text-red-200 font-semibold text-center">
                {firstSaveError}
              </div>
            )}
            <div className="space-y-3">
              <div>
                <span className="block text-[10px] font-bold uppercase tracking-wider text-[#a9f2d5] mb-1">
                  Password
                </span>
                <div className="relative flex items-center">
                  <input
                    type={showFirstSavePasswords ? 'text' : 'password'}
                    value={firstSaveNewPassword}
                    onChange={(e) => setFirstSaveNewPassword(e.target.value)}
                    placeholder="Password"
                    aria-label="Password"
                    autoFocus
                    className="w-full pl-3.5 pr-10 py-2.5 rounded-[4px] bg-black/55 border border-[#a9f2d5]/38 text-sm text-white focus:outline-none focus:border-[#e6fff5]"
                  />
                  <button
                    type="button"
                    data-testid="first-save-unified-password-eye-toggle"
                    aria-label={showFirstSavePasswords ? 'Hide password' : 'Show password'}
                    onClick={() => setShowFirstSavePasswords((prev) => !prev)}
                    className="password-eye-toggle-btn absolute right-2.5 p-1 text-[#a9f2d5] hover:text-[#e6fff5] cursor-pointer"
                  >
                    <svg
                      viewBox="0 0 20 20"
                      fill="none"
                      aria-hidden="true"
                      className="w-4 h-4"
                    >
                      <path
                        d="M2 10C4.2 5.4 7.3 3.5 10 3.5C12.7 3.5 15.8 5.4 18 10C15.8 14.6 12.7 16.5 10 16.5C7.3 16.5 4.2 14.6 2 10Z"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <circle
                        cx="10"
                        cy="10"
                        r="2.4"
                        stroke="currentColor"
                        strokeWidth="1.5"
                      />
                      {!showFirstSavePasswords && (
                        <line
                          x1="3.6"
                          y1="16.4"
                          x2="16.4"
                          y2="3.6"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                        />
                      )}
                    </svg>
                  </button>
                </div>
              </div>
              <div>
                <span className="block text-[10px] font-bold uppercase tracking-wider text-[#a9f2d5] mb-1">
                  Confirm
                </span>
                <input
                  type={showFirstSavePasswords ? 'text' : 'password'}
                  value={firstSaveConfirmPassword}
                  onChange={(e) => setFirstSaveConfirmPassword(e.target.value)}
                  placeholder="Confirm"
                  aria-label="Confirm"
                  className="w-full px-3.5 py-2.5 rounded-[4px] bg-black/55 border border-[#a9f2d5]/38 text-sm text-white focus:outline-none focus:border-[#e6fff5]"
                />
              </div>
            </div>
            </div>
            <div
              data-modal-footer-bar="true"
              className="shrink-0 qvault-geometric-action-bar flex items-center justify-end gap-2.5"
            >
              <button
                type="submit"
                disabled={isFirstSaveBusy || firstSaveNewPassword.trim().length < 8}
                className="qvault-emerald-liquid-cta-btn w-full py-2.5 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 size={14} />
                <span>Unlock</span>
              </button>
            </div>
          </form>
        </div>
          );
          return typeof document !== 'undefined' && document.body
            ? createPortal(firstSaveNode, document.body)
            : firstSaveNode;
        })()}

      <Toast
        message={toast.message}
        isError={toast.isError}
        visible={toast.visible}
        items={toastStack}
      />
      <FileSyncDiagnosticsModal isVaultLocked={isVaultLocked} />

      {!isVaultLocked && isWindowPrivacyVeilActive && (
        <div
          data-testid="desktop-focus-privacy-veil"
          onPointerDown={() => {
            clearWindowBlurPrivacyVeilSuppression();
            setIsWindowPrivacyVeilActive(false);
          }}
          onClick={() => {
            clearWindowBlurPrivacyVeilSuppression();
            setIsWindowPrivacyVeilActive(false);
          }}
          className="fixed inset-0 z-[2147483640] bg-[#030806]/88 backdrop-blur-2xl flex items-center justify-center select-none cursor-pointer"
          aria-label="Privacy Shield Active"
        >
          <div className="w-16 h-16 rounded-2xl volumetric-glass-card-emerald bg-[#061510]/85 border border-[#a9f2d5]/32 flex items-center justify-center">
            <GeometricSigilLogo className="w-10 h-10" idPrefix="focus-privacy-veil-emblem" />
          </div>
        </div>
      )}
    </div>
  );
}
