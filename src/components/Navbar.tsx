import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  suppressWindowBlurPrivacyVeilTemporarily,
  type PlatformDesignMode,
  type NavigationLayoutMode,
} from '../utils/platform.ts';
import { GeometricSigilLogo } from './GeometricSigilLogo.tsx';
import {
  X,
  Check,
} from 'lucide-react';
import {
  EmeraldGlassHomeSvg,
  EmeraldGlassCatalogSvg,
  EmeraldGlassMarginsSvg,
  EmeraldGlassCustomersSvg,
  EmeraldGlassSettingsSvg,
  EmeraldGlassPdfStudioSvg,
  EmeraldGlassVaultFilesSvg,
  EmeraldGlassAddProductSvg,
  EmeraldGlassTaxonomySlidersSvg,
  EmeraldGlassSearchLensSvg,
  EmeraldGlassClearCloseSvg,
  CrimsonGlassQuickLockSvg,
  EmeraldGlassSidebarToggleSvg,
} from './EmeraldGlassIcons.tsx';
import { getValidBiometricQuickUnlockLease } from '../utils/biometricQuickUnlock.ts';
import {
  reEnableDesktopFileSavingFromUserGesture,
  getCurrentDesktopSaveUiStatus,
  recordDiagnosticLogoTap,
  type DesktopSaveUiStatusDetail,
} from '../utils/fileSync.ts';
import { EmeraldGlassChevron } from './AngularCollapsibleSection.tsx';
import {
  globalNotificationQueue,
  dispatchSaveCheckmarkPulseComplete,
} from '../utils/notificationCoordinator.ts';
import {
  isSpotlightSearchShortcutEvent,
  getPrimarySearchShortcutLabel,
  computeSpotlightBerthTrajectoryMetrics,
  SPOTLIGHT_UNDOCK_DURATION_MS,
  SPOTLIGHT_DOCK_DURATION_MS,
  type SpotlightBerthTrajectoryMetrics,
} from '../utils/fluentSizing.ts';
import {
  loadDesktopShortcutBindingsConfig,
  type GlobalTaxonomyIndex,
  type TaxonomySortOption,
} from '../utils/apothecaryStore.ts';
import { HxTicker } from '../lib/hx-lagless-pwa-engine.ts';

export type PrimaryPageTab =
  | 'stash'
  | 'products'
  | 'margins'
  | 'customers'
  | 'settings';

export interface SearchScopeChip {
  id: string;
  label: string;
  count?: number;
  tone?: 'emerald' | 'amber' | 'sky' | 'rose';
}

export type DynamicSearchScopeChip = SearchScopeChip;

interface NavbarProps {
  activePage: PrimaryPageTab;
  activeView?: 'dashboard' | 'detail';
  activeProductName?: string | null;
  onSelectPage: (page: PrimaryPageTab) => void;
  onNavigateHome?: () => void;
  canGoBack?: boolean;
  backLabel?: string;
  onNavigateBack?: () => void;
  onOpenNewProduct?: () => void;
  onNewProduct?: () => void;
  onOpenLocalVaultManager?: () => void;
  onOpenStockPdf: () => void;
  isLocalSyncActive?: boolean;
  localSyncLabel?: string;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  searchScopeChips?: SearchScopeChip[];
  activeSearchScope?: string;
  onSelectSearchScope?: (scopeId: string) => void;
  searchMatchCount?: number;
  searchTotalCount?: number;
  searchContextLabel?: string;
  searchPlaceholder?: string;
  designMode: PlatformDesignMode;
  navLayoutMode?: NavigationLayoutMode;
  customerCount?: number;
  productCount?: number;
  onQuickLock?: () => void;
  onEmergencyQuickSeal?: () => void;
  taxonomyIndex?: GlobalTaxonomyIndex;
  selectedBrand?: string;
  onSelectBrand?: (val: string) => void;
  selectedStrain?: string;
  onSelectStrain?: (val: string) => void;
  selectedProductType?: string;
  onSelectProductType?: (val: string) => void;
  selectedCreationOption?: string;
  onSelectCreationOption?: (val: string) => void;
  taxonomySort?: TaxonomySortOption;
  onSelectTaxonomySort?: (val: TaxonomySortOption) => void;
  onResetTaxonomyFilters?: () => void;
  isModalCovered?: boolean;
  isSidebarCollapsed?: boolean;
  isAutoCollapsedByViewport?: boolean;
  isUltraCompactDesktop?: boolean;
  onToggleSidebarCollapsed?: () => void;
  onSetSidebarCollapsed?: (collapsed: boolean) => void;
}

const DEFAULT_CONTEXT_META: Record<
  PrimaryPageTab,
  { badge: string; placeholder: string }
> = {
  stash: {
    badge: 'Home',
    placeholder: 'Search stash or logs...',
  },
  products: {
    badge: 'Products',
    placeholder: 'Search products, strains, #tags...',
  },
  margins: {
    badge: 'Margins',
    placeholder: 'Filter margins or buyers...',
  },
  customers: {
    badge: 'Buyers',
    placeholder: 'Filter buyers or reserves...',
  },
  settings: {
    badge: 'Settings',
    placeholder: 'Filter settings...',
  },
};

export const Navbar: React.FC<NavbarProps> = ({
  activePage,
  activeView = 'dashboard',
  activeProductName = null,
  onSelectPage,
  onNavigateHome,
  onOpenNewProduct,
  onNewProduct,
  onOpenLocalVaultManager,
  onOpenStockPdf,
  isLocalSyncActive = false,
  localSyncLabel,
  searchQuery,
  onSearchChange,
  searchScopeChips = [],
  activeSearchScope = 'ALL',
  onSelectSearchScope,
  searchMatchCount,
  searchTotalCount,
  searchContextLabel,
  searchPlaceholder,
  designMode,
  navLayoutMode = 'top-bar',
  customerCount,
  productCount,
  onQuickLock,
  onEmergencyQuickSeal,
  taxonomyIndex,
  selectedBrand = '',
  onSelectBrand,
  selectedStrain = '',
  onSelectStrain,
  selectedProductType = '',
  onSelectProductType,
  selectedCreationOption = '',
  onSelectCreationOption,
  taxonomySort = 'default',
  onSelectTaxonomySort,
  onResetTaxonomyFilters,
  isModalCovered = false,
  isSidebarCollapsed = false,
  isAutoCollapsedByViewport = false,
  isUltraCompactDesktop = false,
  onToggleSidebarCollapsed,
  onSetSidebarCollapsed,
}) => {
  const isFluent = designMode === 'windows-fluent';
  const showTopMenuBar = navLayoutMode === 'top-bar';
  const isBottomBar = navLayoutMode === 'bottom-bar';
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [isTaxonomyTrayOpen, setIsTaxonomyTrayOpen] = useState(false);
  const [isMobileSearchSheetOpen, setIsMobileSearchSheetOpen] = useState(false);
  const [isSearchCommitted, setIsSearchCommitted] = useState(false);
  const [hasActivePinLease, setHasActivePinLease] = useState<boolean>(() => {
    const l = getValidBiometricQuickUnlockLease();
    return Boolean(l && l.hasQuickPin && Date.parse(l.expiresAt) > Date.now());
  });
  const [liveHandleSavePulse, setLiveHandleSavePulse] = useState(false);
  const [liveHandleSavedFile, setLiveHandleSavedFile] = useState<string | null>(
    null
  );
  const [saveUiStatus, setSaveUiStatus] = useState<DesktopSaveUiStatusDetail>(
    () => getCurrentDesktopSaveUiStatus()
  );
  const savePulseTimeoutRef = useRef<number | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const mobileSheetInputRef = useRef<HTMLInputElement | null>(null);
  const desktopSearchPillRef = useRef<HTMLDivElement | null>(null);
  const desktopHeaderRef = useRef<HTMLElement | null>(null);
  const sidebarLensRef = useRef<HTMLDivElement | null>(null);
  const sidebarNavItemRefs = useRef<Record<PrimaryPageTab, HTMLButtonElement | null>>({
    stash: null,
    products: null,
    margins: null,
    customers: null,
    settings: null,
  });
  const sidebarLensSpringRef = useRef<{
    y: number;
    vy: number;
    initialized: boolean;
  }>({ y: 0, vy: 0, initialized: false });
  const [spotlightEntranceMode, setSpotlightEntranceMode] = useState<
    'pull-from-sidebar' | 'pull-from-navbar' | 'trace-over-frost'
  >('pull-from-sidebar');
  const [spotlightPullVars, setSpotlightPullVars] =
    useState<SpotlightBerthTrajectoryMetrics>({
      dx: -420,
      dy: -60,
      sx: 0.28,
      sy: 0.75,
      sideWhisperFitsRight: true,
    });
  const [isUndockingDesktopSearch, setIsUndockingDesktopSearch] =
    useState<boolean>(false);
  const [isClosingDesktopSearch, setIsClosingDesktopSearch] =
    useState<boolean>(false);
  const [showSpotlightShortcutHints, setShowSpotlightShortcutHints] =
    useState<boolean>(true);
  const thumbTouchStartYRef = useRef<number | null>(null);
  const lastShortcutOpenTsRef = useRef<number>(0);
  const lastShortcutToggleTsRef = useRef<number>(0);
  const lastHandledSpotlightSeqRef = useRef<number>(0);
  const altSpaceSuppressedRef = useRef<boolean>(false);
  const primarySearchShortcutLabel = getPrimarySearchShortcutLabel();
  const isDesktopSearchExpandedRef = useRef<boolean>(false);
  const isUndockingDesktopSearchRef = useRef<boolean>(false);
  const isClosingDesktopSearchRef = useRef<boolean>(false);
  const isSearchCommittedRef = useRef<boolean>(false);
  const undockingSearchTimerRef = useRef<number | null>(null);
  const closingSearchTimerRef = useRef<number | null>(null);
  const berthPullMetricsRef = useRef<SpotlightBerthTrajectoryMetrics>({
    dx: -420,
    dy: -60,
    sx: 0.28,
    sy: 0.75,
    sideWhisperFitsRight: true,
  });
  const hasCachedBerthMetricsRef = useRef<boolean>(false);
  const onSearchChangeRef = useRef(onSearchChange);
  onSearchChangeRef.current = onSearchChange;
  const searchQueryRef = useRef(searchQuery);
  searchQueryRef.current = searchQuery;
  const onResetTaxonomyFiltersRef = useRef(onResetTaxonomyFilters);
  onResetTaxonomyFiltersRef.current = onResetTaxonomyFilters;
  const onSelectSearchScopeRef = useRef(onSelectSearchScope);
  onSelectSearchScopeRef.current = onSelectSearchScope;
  const activeTaxonomyCountRef = useRef<number>(0);
  const isModalCoveredRef = useRef<boolean>(isModalCovered);
  isModalCoveredRef.current = isModalCovered;

  const refreshCachedDesktopSidebarBerthMetrics = () => {
    if (typeof window === 'undefined' || isBottomBar) return false;
    const pillEl = desktopSearchPillRef.current;
    const rect = pillEl?.getBoundingClientRect();
    if (rect && rect.width > 0 && rect.height > 0) {
      berthPullMetricsRef.current = computeSpotlightBerthTrajectoryMetrics({
        berthLeft: rect.left,
        berthTop: rect.top,
        berthWidth: rect.width,
        berthHeight: rect.height,
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
      });
      hasCachedBerthMetricsRef.current = true;
      return true;
    }
    return false;
  };

  // Passively cache sidebar berth coordinates off the hot keydown/click frame so Spotlight undock/dock triggers with 0ms layout read
  useEffect(() => {
    if (typeof window === 'undefined' || isBottomBar || !showTopMenuBar) return;
    let rafId = window.requestAnimationFrame(() => {
      refreshCachedDesktopSidebarBerthMetrics();
    });
    const settleTimer = window.setTimeout(() => {
      refreshCachedDesktopSidebarBerthMetrics();
    }, 260);
    const onViewportResize = () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        const updated = refreshCachedDesktopSidebarBerthMetrics();
        if (updated && isDesktopSearchExpandedRef.current) {
          const m = berthPullMetricsRef.current;
          setSpotlightPullVars((prev) =>
            prev.sideWhisperFitsRight === m.sideWhisperFitsRight &&
            prev.dx === m.dx &&
            prev.dy === m.dy
              ? prev
              : m
          );
        }
      });
    };
    window.addEventListener('resize', onViewportResize, { passive: true });
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && desktopSearchPillRef.current) {
      ro = new ResizeObserver(() => {
        if (!isDesktopSearchExpandedRef.current && !isClosingDesktopSearchRef.current) {
          refreshCachedDesktopSidebarBerthMetrics();
        }
      });
      ro.observe(desktopSearchPillRef.current);
    }
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.clearTimeout(settleTimer);
      window.removeEventListener('resize', onViewportResize);
      ro?.disconnect();
    };
  }, [isBottomBar, showTopMenuBar, isSidebarCollapsed]);

  const measureDesktopSidebarBerthPullVars = () => {
    if (typeof window === 'undefined' || isBottomBar) return false;
    // Always refresh from the live sidebar berth rect so pull-from-place starts at exact current coordinates
    if (!refreshCachedDesktopSidebarBerthMetrics() && !hasCachedBerthMetricsRef.current) {
      return false;
    }
    const m = berthPullMetricsRef.current;
    setSpotlightPullVars((prev) =>
      prev.dx === m.dx &&
      prev.dy === m.dy &&
      prev.sx === m.sx &&
      prev.sy === m.sy &&
      prev.sideWhisperFitsRight === m.sideWhisperFitsRight
        ? prev
        : m
    );
    return true;
  };

  const prepareDesktopSpotlightEntrance = () => {
    if (typeof window === 'undefined' || isBottomBar) return;
    if (closingSearchTimerRef.current !== null) {
      window.clearTimeout(closingSearchTimerRef.current);
      closingSearchTimerRef.current = null;
    }
    if (undockingSearchTimerRef.current !== null) {
      window.clearTimeout(undockingSearchTimerRef.current);
      undockingSearchTimerRef.current = null;
    }
    isClosingDesktopSearchRef.current = false;
    setIsClosingDesktopSearch(false);
    isUndockingDesktopSearchRef.current = true;
    setIsUndockingDesktopSearch(true);
    if (measureDesktopSidebarBerthPullVars()) {
      setSpotlightEntranceMode('pull-from-sidebar');
    } else {
      setSpotlightPullVars({
        dx: 0,
        dy: 0,
        sx: 0.96,
        sy: 0.96,
        sideWhisperFitsRight: window.innerWidth >= 1020,
      });
      setSpotlightEntranceMode('trace-over-frost');
    }
    undockingSearchTimerRef.current = window.setTimeout(() => {
      isUndockingDesktopSearchRef.current = false;
      setIsUndockingDesktopSearch(false);
      undockingSearchTimerRef.current = null;
    }, SPOTLIGHT_UNDOCK_DURATION_MS);
  };

  const beginDesktopSpotlightDockBack = () => {
    measureDesktopSidebarBerthPullVars();
    if (undockingSearchTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(undockingSearchTimerRef.current);
      undockingSearchTimerRef.current = null;
    }
    isUndockingDesktopSearchRef.current = false;
    setIsUndockingDesktopSearch(false);
    isClosingDesktopSearchRef.current = true;
    setIsClosingDesktopSearch(true);
    if (closingSearchTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(closingSearchTimerRef.current);
    }
    if (typeof window !== 'undefined') {
      closingSearchTimerRef.current = window.setTimeout(() => {
        isClosingDesktopSearchRef.current = false;
        setIsClosingDesktopSearch(false);
        closingSearchTimerRef.current = null;
      }, SPOTLIGHT_DOCK_DURATION_MS);
    }
  };

  const commitDesktopSpotlightSearch = () => {
    const hasCommittedFilter =
      searchQueryRef.current.trim().length > 0 ||
      activeTaxonomyCountRef.current > 0;
    isSearchCommittedRef.current = hasCommittedFilter;
    setIsSearchCommitted(hasCommittedFilter);
    beginDesktopSpotlightDockBack();
    lastShortcutOpenTsRef.current = 0;
    isDesktopSearchExpandedRef.current = false;
    setIsTaxonomyTrayOpen(false);
    setIsSearchFocused(false);
    searchInputRef.current?.blur();
  };

  const closeDesktopSpotlightSearch = () => {
    const isInputActive =
      typeof document !== 'undefined' &&
      searchInputRef.current !== null &&
      document.activeElement === searchInputRef.current;
    const wasExpanded =
      isDesktopSearchExpandedRef.current || isInputActive;
    isSearchCommittedRef.current = false;
    setIsSearchCommitted(false);
    if (wasExpanded) {
      beginDesktopSpotlightDockBack();
    } else if (!isClosingDesktopSearchRef.current) {
      setIsClosingDesktopSearch(false);
    }
    lastShortcutOpenTsRef.current = 0;
    isDesktopSearchExpandedRef.current = false;
    activeTaxonomyCountRef.current = 0;
    onSearchChangeRef.current('');
    if (onSelectSearchScopeRef.current) {
      onSelectSearchScopeRef.current('ALL');
    }
    if (onResetTaxonomyFiltersRef.current) {
      onResetTaxonomyFiltersRef.current();
    }
    setIsTaxonomyTrayOpen(false);
    setIsSearchFocused(false);
    searchInputRef.current?.blur();
  };

  useEffect(() => {
    const handleLiveOverwriteConfirm = (ev: Event) => {
      const custom = ev as CustomEvent<{
        filename?: string;
        usedLiveHandle?: boolean;
        updatedAt?: string;
      }>;
      // Trigger strictly and ONLY when the atomic overwrite physically completed on the active file handle or C# loopback replace
      if (custom.detail?.usedLiveHandle !== true) return;
      const savedName = custom.detail?.filename || null;
      if (savedName) {
        setLiveHandleSavedFile(savedName);
      }
      setSaveUiStatus((prev) => ({
        ...prev,
        status: 'saved',
        filename: savedName || prev.filename,
        error: undefined,
      }));
      const pulsePlan = globalNotificationQueue.onPhysicalSaveSucceeded();
      setLiveHandleSavePulse(true);
      if (savePulseTimeoutRef.current !== null) {
        window.clearTimeout(savePulseTimeoutRef.current);
      }
      savePulseTimeoutRef.current = window.setTimeout(() => {
        setLiveHandleSavePulse(false);
        savePulseTimeoutRef.current = null;
        dispatchSaveCheckmarkPulseComplete(savedName);
      }, pulsePlan.pulseDurationMs);
    };

    const handleSaveStatusEvent = (ev: Event) => {
      const custom = ev as CustomEvent<DesktopSaveUiStatusDetail>;
      if (!custom.detail) return;
      setSaveUiStatus(custom.detail);
      if (
        custom.detail.status === 'permission-required' ||
        custom.detail.status === 'error'
      ) {
        if (savePulseTimeoutRef.current !== null) {
          window.clearTimeout(savePulseTimeoutRef.current);
          savePulseTimeoutRef.current = null;
        }
        setLiveHandleSavePulse(false);
        globalNotificationQueue.onPhysicalSaveFailed();
      }
    };

    const handleForegroundToastVisibility = (ev: Event) => {
      const custom = ev as CustomEvent<{ visible?: boolean }>;
      if (custom.detail?.visible === true) {
        if (savePulseTimeoutRef.current !== null) {
          window.clearTimeout(savePulseTimeoutRef.current);
          savePulseTimeoutRef.current = null;
        }
        setLiveHandleSavePulse(false);
      }
    };

    window.addEventListener(
      'rh-vault-overwritten-in-place',
      handleLiveOverwriteConfirm
    );
    window.addEventListener('rh-vault-save-status', handleSaveStatusEvent);
    window.addEventListener(
      'rh-foreground-toast-visibility',
      handleForegroundToastVisibility
    );
    return () => {
      window.removeEventListener(
        'rh-vault-overwritten-in-place',
        handleLiveOverwriteConfirm
      );
      window.removeEventListener('rh-vault-save-status', handleSaveStatusEvent);
      window.removeEventListener(
        'rh-foreground-toast-visibility',
        handleForegroundToastVisibility
      );
      if (savePulseTimeoutRef.current !== null) {
        window.clearTimeout(savePulseTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const syncLeaseState = () => {
      const l = getValidBiometricQuickUnlockLease();
      setHasActivePinLease(
        Boolean(l && l.hasQuickPin && Date.parse(l.expiresAt) > Date.now())
      );
    };
    syncLeaseState();
    window.addEventListener('rh-quick-pin-lease-updated', syncLeaseState);
    window.addEventListener('rh-emergency-quick-seal', syncLeaseState);
    return () => {
      window.removeEventListener('rh-quick-pin-lease-updated', syncLeaseState);
      window.removeEventListener('rh-emergency-quick-seal', syncLeaseState);
    };
  }, []);

  const handleAddProduct = onOpenNewProduct || onNewProduct || (() => {});
  const handleLogoHomeClick = () => {
    setIsMobileSearchSheetOpen(false);
    setIsTaxonomyTrayOpen(false);
    if (onNavigateHome) {
      onNavigateHome();
    } else {
      onSelectPage('stash');
    }
  };

  const [hasUserToggledSidebar, setHasUserToggledSidebar] = useState(false);
  const prevSidebarCollapsedRef = useRef<boolean>(isSidebarCollapsed);
  const sidebarTransitionLockUntilRef = useRef<number>(0);

  const commitSidebarCollapsedState = useCallback(
    (targetCollapsed: boolean) => {
      const now =
        typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (now < sidebarTransitionLockUntilRef.current) {
        return false;
      }
      if (targetCollapsed === isSidebarCollapsed) {
        return false;
      }
      sidebarTransitionLockUntilRef.current = now + 320;
      setHasUserToggledSidebar(true);
      if (onSetSidebarCollapsed) {
        onSetSidebarCollapsed(targetCollapsed);
      } else {
        onToggleSidebarCollapsed?.();
      }
      return true;
    },
    [isSidebarCollapsed, onSetSidebarCollapsed, onToggleSidebarCollapsed]
  );

  // 120Hz Pure GPU-Composited Ease-Out Glide for Desktop Sidebar Selection Lens (Zero Spring Bounce, Zero ScaleY Stretch)
  useEffect(() => {
    if (!showTopMenuBar) return;
    const targetBtn = sidebarNavItemRefs.current[activePage];
    const fallbackIdx = ['stash', 'products', 'margins', 'customers', 'settings'].indexOf(
      activePage
    );
    const targetY =
      targetBtn && targetBtn.offsetTop >= 0
        ? targetBtn.offsetTop
        : Math.max(0, fallbackIdx) * 40;
    const lensEl = sidebarLensRef.current;
    const sp = sidebarLensSpringRef.current;
    const collapseChanged = prevSidebarCollapsedRef.current !== isSidebarCollapsed;
    prevSidebarCollapsedRef.current = isSidebarCollapsed;

    const shouldSnapSilently = !sp.initialized || collapseChanged || Math.abs(targetY - sp.y) < 0.25;
    sp.y = targetY;
    sp.vy = 0;
    sp.initialized = true;

    if (!lensEl) return;

    if (shouldSnapSilently) {
      lensEl.setAttribute('data-lens-snap', 'true');
      lensEl.style.transform = `translate3d(0, ${targetY.toFixed(2)}px, 0) scale3d(1, 1, 1)`;
      const rafId = window.requestAnimationFrame(() => {
        sidebarLensRef.current?.removeAttribute('data-lens-snap');
      });
      return () => window.cancelAnimationFrame(rafId);
    }

    lensEl.removeAttribute('data-lens-snap');
    lensEl.style.transform = `translate3d(0, ${targetY.toFixed(2)}px, 0) scale3d(1, 1, 1)`;
  }, [activePage, showTopMenuBar, isSidebarCollapsed]);

  const activeTaxonomyCount = [
    selectedBrand,
    selectedStrain,
    selectedProductType,
    taxonomySort && taxonomySort !== 'default' ? taxonomySort : '',
  ].filter(Boolean).length;
  const hasNonDefaultScope = Boolean(
    activeSearchScope && activeSearchScope !== 'ALL'
  );
  const activeFilterDrawerCount =
    activeTaxonomyCount + (hasNonDefaultScope ? 1 : 0);
  const hasFilterDrawerOptions = Boolean(
    taxonomyIndex || (searchScopeChips.length > 0 && onSelectSearchScope)
  );
  activeTaxonomyCountRef.current = activeFilterDrawerCount;

  const hasActiveFilter =
    searchQuery.trim().length > 0 ||
    hasNonDefaultScope ||
    activeTaxonomyCount > 0;

  const isDesktopSearchExpanded = isSearchFocused || isTaxonomyTrayOpen;
  isDesktopSearchExpandedRef.current = isDesktopSearchExpanded;

  // Dismiss expanded floating desktop glass drawer on outside click or Escape (when no modal/Spotlight is open)
  useEffect(() => {
    if (
      !showTopMenuBar ||
      isSidebarCollapsed ||
      (!onToggleSidebarCollapsed && !onSetSidebarCollapsed) ||
      isModalCovered ||
      isDesktopSearchExpanded
    ) {
      return;
    }
    const handleOutsideDrawerPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (
        target.closest('[data-testid="desktop-left-vertical-sidebar"]') ||
        target.closest('[data-testid="context-aware-search-bar"]') ||
        target.closest('[data-portal-overlay="true"]') ||
        target.closest('[role="dialog"]') ||
        target.closest('[role="menu"]')
      ) {
        return;
      }
      commitSidebarCollapsedState(true);
    };
    const handleDrawerEscape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      const activeEl = document.activeElement as HTMLElement | null;
      if (
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.tagName === 'SELECT' ||
          activeEl.isContentEditable)
      ) {
        return;
      }
      commitSidebarCollapsedState(true);
    };
    document.addEventListener('pointerdown', handleOutsideDrawerPointerDown, true);
    window.addEventListener('keydown', handleDrawerEscape);
    return () => {
      document.removeEventListener('pointerdown', handleOutsideDrawerPointerDown, true);
      window.removeEventListener('keydown', handleDrawerEscape);
    };
  }, [
    showTopMenuBar,
    isSidebarCollapsed,
    onToggleSidebarCollapsed,
    onSetSidebarCollapsed,
    commitSidebarCollapsedState,
    isModalCovered,
    isDesktopSearchExpanded,
  ]);

  const hasQuery = Boolean(
    searchQuery.trim() || activeFilterDrawerCount > 0
  );

  const isSearchActive =
    isDesktopSearchExpanded || isMobileSearchSheetOpen || hasActiveFilter;

  const resolvedContextBadge =
    searchContextLabel ||
    (activeView === 'detail'
      ? 'Detail'
      : DEFAULT_CONTEXT_META[activePage]?.badge || 'Vault');

  const resolvedPlaceholder =
    searchPlaceholder ||
    (activeView === 'detail' && activeProductName
      ? `Filter ${activeProductName} logs, buyer sales, or notes...`
      : DEFAULT_CONTEXT_META[activePage]?.placeholder || 'Search vault...');

  // Focus mobile bottom-sheet input automatically when opened
  useEffect(() => {
    if (!isMobileSearchSheetOpen) return;
    const rafId = requestAnimationFrame(() => {
      mobileSheetInputRef.current?.focus();
    });
    return () => cancelAnimationFrame(rafId);
  }, [isMobileSearchSheetOpen]);

  // Whenever the Desktop search bar is closed WITHOUT committing via Enter,
  // clear any uncommitted typed text so it does not persist accidentally;
  // when committed via Enter (isSearchCommittedRef.current === true), hold the filtered results until Alt+Space resets.
  useEffect(() => {
    if (isBottomBar || isDesktopSearchExpanded) return;
    if (!searchQuery.trim() && activeFilterDrawerCount === 0) {
      isSearchCommittedRef.current = false;
      setIsSearchCommitted(false);
      return;
    }
    if (searchQuery && !isSearchCommittedRef.current) {
      onSearchChangeRef.current('');
    }
  }, [isDesktopSearchExpanded, isBottomBar, searchQuery, activeFilterDrawerCount]);

  // Focus Desktop Spotlight search input whenever expanded state transitions to true,
  // reclaim input focus when window focus returns, and close on outside pointerdown
  useEffect(() => {
    if (!isDesktopSearchExpanded || isBottomBar) return;
    isClosingDesktopSearchRef.current = false;
    const rafId = requestAnimationFrame(() => {
      if (isDesktopSearchExpandedRef.current && !isClosingDesktopSearchRef.current) {
        searchInputRef.current?.focus({ preventScroll: true });
      }
    });

    const handleWindowRefocus = () => {
      if (!isDesktopSearchExpandedRef.current || isClosingDesktopSearchRef.current) {
        return;
      }
      requestAnimationFrame(() => {
        if (isDesktopSearchExpandedRef.current && !isClosingDesktopSearchRef.current) {
          searchInputRef.current?.focus({ preventScroll: true });
        }
      });
    };

    const handleOutsidePointerDown = (e: PointerEvent) => {
      const now =
        typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (now - lastShortcutOpenTsRef.current < 320) {
        searchInputRef.current?.focus({ preventScroll: true });
        return;
      }
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (
        target.closest('[data-testid="context-aware-search-bar"]') ||
        target.closest('[data-testid="navbar-search-trigger-btn"]') ||
        target.closest('[data-testid="desktop-search-box-pill"]')
      ) {
        return;
      }
      closeDesktopSpotlightSearch();
    };

    window.addEventListener('focus', handleWindowRefocus);
    document.addEventListener('pointerdown', handleOutsidePointerDown, true);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('focus', handleWindowRefocus);
      document.removeEventListener('pointerdown', handleOutsidePointerDown, true);
    };
  }, [isDesktopSearchExpanded, isBottomBar]);

  // Global keyboard shortcut: Ctrl+K / Cmd+K (primary), native .EXE Alt+Space (OS menu blocked), Ctrl+Space, Alt+K, or '/' toggles centered Spotlight search
  useEffect(() => {
    let altSoloDownTs = 0;
    let altSoloClean = false;
    let altSpaceHandledOnKeyDown = false;

    const tryLockDesktopSpotlightShortcutKeys = () => {
      if (isBottomBar || typeof navigator === 'undefined') return;
      const navWithKeyboard = navigator as Navigator & {
        keyboard?: { lock?: (keyCodes?: string[]) => Promise<void> };
      };
      if (typeof navWithKeyboard.keyboard?.lock === 'function') {
        navWithKeyboard.keyboard
          .lock(['Space', 'AltLeft', 'AltRight'])
          .catch(() => {});
      }
    };

    const toggleDesktopSpotlightSearch = (forceOpen: boolean = false) => {
      if (isModalCoveredRef.current) {
        return;
      }
      const now =
        typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (now - lastShortcutToggleTsRef.current < 160) {
        return;
      }
      lastShortcutToggleTsRef.current = now;
      if (typeof window !== 'undefined') {
        const w = window as any;
        w.__RH_SPOTLIGHT_KEYDOWN_HANDLED_TS__ = now;
        w.__RH_SUPPRESS_BLUR_UNTIL_TS__ = Math.max(
          Number(w.__RH_SUPPRESS_BLUR_UNTIL_TS__ || 0),
          Date.now() + 1200
        );
      }
      suppressWindowBlurPrivacyVeilTemporarily(1200);

      if (isBottomBar) {
        setIsMobileSearchSheetOpen((prev) => {
          const next = forceOpen ? true : !prev;
          if (!next) {
            onSearchChangeRef.current('');
          }
          return next;
        });
        return;
      }

      const isInputCurrentlyFocused =
        typeof document !== 'undefined' &&
        searchInputRef.current !== null &&
        document.activeElement === searchInputRef.current;
      const currentlyOpen =
        isDesktopSearchExpandedRef.current || isInputCurrentlyFocused;
      const hasHeldCommittedFilter =
        isSearchCommittedRef.current ||
        searchQueryRef.current.trim().length > 0 ||
        activeTaxonomyCountRef.current > 0;

      // When search results are held on screen (after pressing Enter) and the search bar is closed,
      // pressing Ctrl+K or Alt+Space immediately clears the held search filter and returns to the full unfiltered view.
      if (!currentlyOpen && !forceOpen && hasHeldCommittedFilter) {
        closeDesktopSpotlightSearch();
        return;
      }

      const next = forceOpen ? true : !currentlyOpen;

      if (next) {
        isDesktopSearchExpandedRef.current = true;
        prepareDesktopSpotlightEntrance();
        isClosingDesktopSearchRef.current = false;
        lastShortcutOpenTsRef.current = now;
        setIsSearchFocused(true);
        searchInputRef.current?.focus({ preventScroll: true });
        requestAnimationFrame(() => {
          if (
            isDesktopSearchExpandedRef.current &&
            !isClosingDesktopSearchRef.current
          ) {
            searchInputRef.current?.focus({ preventScroll: true });
          }
        });
      } else {
        closeDesktopSpotlightSearch();
      }
    };

    const handleGlobalSearchShortcut = (e: KeyboardEvent) => {
      if (isModalCoveredRef.current) return;
      if ((e as KeyboardEvent & { __rhSpotlightHandled?: boolean }).__rhSpotlightHandled) {
        return;
      }
      const now =
        typeof performance !== 'undefined' ? performance.now() : Date.now();
      const isAltOnly =
        (e.key === 'Alt' ||
          e.code === 'AltLeft' ||
          e.code === 'AltRight' ||
          e.keyCode === 18) &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.shiftKey;
      if (isAltOnly) {
        if (!e.repeat && loadDesktopShortcutBindingsConfig().enableAltSpaceChord) {
          altSoloDownTs = now;
          altSoloClean = true;
          altSpaceHandledOnKeyDown = false;
          if (typeof window !== 'undefined') {
            const w = window as any;
            w.__RH_ALT_CHORD_ARMED_TS__ = now;
            w.__RH_SUPPRESS_BLUR_UNTIL_TS__ = Math.max(
              Number(w.__RH_SUPPRESS_BLUR_UNTIL_TS__ || 0),
              Date.now() + 1200
            );
          }
          suppressWindowBlurPrivacyVeilTemporarily(1200);
        }
        return;
      }

      const isPrimarySpace = e.code === 'Space' || e.key === ' ';
      const isSpaceKey =
        isPrimarySpace || e.key === '\u00a0' || e.keyCode === 32;
      const shortcutMatch = isSpotlightSearchShortcutEvent(e);

      if (!isSpaceKey && !isAltOnly) {
        altSoloClean = false;
      }

      if (shortcutMatch.matched) {
        altSoloClean = false;
        altSpaceHandledOnKeyDown = true;
        (e as KeyboardEvent & { __rhSpotlightHandled?: boolean }).__rhSpotlightHandled = true;
        if (typeof window !== 'undefined') {
          const w = window as any;
          w.__RH_SPOTLIGHT_KEYDOWN_HANDLED_TS__ = now;
          w.__RH_SUPPRESS_BLUR_UNTIL_TS__ = Math.max(
            Number(w.__RH_SUPPRESS_BLUR_UNTIL_TS__ || 0),
            Date.now() + 1200
          );
        }
        suppressWindowBlurPrivacyVeilTemporarily(1200);
        altSpaceSuppressedRef.current =
          shortcutMatch.isAltSpace ||
          shortcutMatch.shortcutKey === 'Alt+K';
        e.preventDefault();
        e.stopPropagation();
        if (typeof e.stopImmediatePropagation === 'function') {
          e.stopImmediatePropagation();
        }
        if (e.repeat) {
          return;
        }
        const earlyTs =
          typeof window !== 'undefined'
            ? Number(
                (window as unknown as { __RH_EARLY_SPOTLIGHT_TS__?: number })
                  .__RH_EARLY_SPOTLIGHT_TS__ || 0
              )
            : 0;
        if (earlyTs > 0 && Math.abs(now - earlyTs) < 120) {
          return;
        }
        toggleDesktopSpotlightSearch(false);
        return;
      }
      if (
        e.key === 'Escape' &&
        !isBottomBar &&
        isDesktopSearchExpandedRef.current
      ) {
        e.preventDefault();
        e.stopPropagation();
        closeDesktopSpotlightSearch();
        return;
      }
      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (!loadDesktopShortcutBindingsConfig().enableSlashQuickSearch) {
          return;
        }
        const target = e.target as HTMLElement | null;
        const tag = target?.tagName?.toLowerCase();
        if (
          tag === 'input' ||
          tag === 'textarea' ||
          tag === 'select' ||
          target?.isContentEditable
        ) {
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        toggleDesktopSpotlightSearch(true);
      }
    };

    const handleGlobalSearchKeyUp = (e: KeyboardEvent) => {
      if (isModalCoveredRef.current) return;
      if ((e as KeyboardEvent & { __rhSpotlightHandled?: boolean }).__rhSpotlightHandled) {
        return;
      }
      const isSpaceKey =
        e.code === 'Space' ||
        e.key === ' ' ||
        e.key === '\u00a0' ||
        e.keyCode === 32;
      const isAltKey =
        e.key === 'Alt' ||
        e.code === 'AltLeft' ||
        e.code === 'AltRight' ||
        e.keyCode === 18;
      const isAltOrSpaceKey = isAltKey || isSpaceKey;
      const now =
        typeof performance !== 'undefined' ? performance.now() : Date.now();
      const globalKeydownHandledTs =
        typeof window !== 'undefined'
          ? Math.max(
              Number((window as any).__RH_SPOTLIGHT_KEYDOWN_HANDLED_TS__ || 0),
              Number((window as any).__RH_EARLY_SPOTLIGHT_TS__ || 0),
              lastShortcutToggleTsRef.current
            )
          : lastShortcutToggleTsRef.current;
      const alreadyHandledOnKeyDown =
        altSpaceHandledOnKeyDown ||
        (globalKeydownHandledTs > 0 && now - globalKeydownHandledTs < 950);

      if (
        isSpaceKey &&
        loadDesktopShortcutBindingsConfig().enableAltSpaceChord &&
        !alreadyHandledOnKeyDown &&
        (e.altKey ||
          e.getModifierState?.('Alt') ||
          (altSoloClean && now - altSoloDownTs < 1800))
      ) {
        altSoloClean = false;
        altSpaceHandledOnKeyDown = true;
        altSpaceSuppressedRef.current = true;
        e.preventDefault();
        e.stopPropagation();
        if (typeof e.stopImmediatePropagation === 'function') {
          e.stopImmediatePropagation();
        }
        if (now - lastShortcutToggleTsRef.current > 220) {
          toggleDesktopSpotlightSearch(false);
        }
        return;
      }

      if (isAltKey) {
        altSoloClean = false;
        altSpaceHandledOnKeyDown = false;
      }

      if (
        isAltOrSpaceKey &&
        (altSpaceSuppressedRef.current ||
          alreadyHandledOnKeyDown ||
          now - lastShortcutToggleTsRef.current < 950)
      ) {
        e.preventDefault();
        e.stopPropagation();
        if (typeof e.stopImmediatePropagation === 'function') {
          e.stopImmediatePropagation();
        }
        if (isAltKey) {
          altSpaceSuppressedRef.current = false;
        }
        if (
          !isBottomBar &&
          isDesktopSearchExpandedRef.current &&
          now - lastShortcutOpenTsRef.current < 950
        ) {
          requestAnimationFrame(() => {
            if (isDesktopSearchExpandedRef.current) {
              searchInputRef.current?.focus({ preventScroll: true });
            }
          });
        }
      }
    };

    const handleHostSpotlightEvent = (ev: Event) => {
      if (isModalCoveredRef.current) return;
      const custom = ev as CustomEvent<{
        seq?: number;
        shortcutKey?: string;
        forceOpen?: boolean;
        source?: string;
      }>;
      const bindings = loadDesktopShortcutBindingsConfig();
      const eventShortcutKey = custom.detail?.shortcutKey || '';
      if (eventShortcutKey === 'Ctrl+K') {
        if (!bindings.enableCtrlKChord) return;
      } else if (eventShortcutKey === '/') {
        if (!bindings.enableSlashQuickSearch) return;
      } else {
        if (!bindings.enableAltSpaceChord) return;
      }

      const eventSeq = Number(custom.detail?.seq || 0);
      if (eventSeq > 0 && eventSeq === lastHandledSpotlightSeqRef.current) {
        return;
      }
      if (eventSeq > 0) {
        lastHandledSpotlightSeqRef.current = eventSeq;
      }

      const now =
        typeof performance !== 'undefined' ? performance.now() : Date.now();
      altSoloClean = false;
      altSpaceHandledOnKeyDown = true;
      altSpaceSuppressedRef.current = eventShortcutKey !== 'Ctrl+K';
      if (typeof window !== 'undefined') {
        const w = window as any;
        w.__RH_SPOTLIGHT_KEYDOWN_HANDLED_TS__ = now;
        w.__RH_SUPPRESS_BLUR_UNTIL_TS__ = Math.max(
          Number(w.__RH_SUPPRESS_BLUR_UNTIL_TS__ || 0),
          Date.now() + 1200
        );
      }
      suppressWindowBlurPrivacyVeilTemporarily(1200);
      if (
        custom.detail?.source === 'native-win32-hook' &&
        now - lastShortcutToggleTsRef.current < 260
      ) {
        return;
      }
      toggleDesktopSpotlightSearch(Boolean(custom.detail?.forceOpen));
    };

    const handleWindowBlurShortcutReset = () => {
      altSoloClean = false;
      altSoloDownTs = 0;
      altSpaceHandledOnKeyDown = false;
      altSpaceSuppressedRef.current = false;
    };

    window.addEventListener('keydown', handleGlobalSearchShortcut, {
      capture: true,
      passive: false,
    });
    window.addEventListener('keyup', handleGlobalSearchKeyUp, {
      capture: true,
      passive: false,
    });
    window.addEventListener('blur', handleWindowBlurShortcutReset, false);
    window.addEventListener(
      'rh-desktop-spotlight-toggle',
      handleHostSpotlightEvent
    );
    window.addEventListener('pointerdown', tryLockDesktopSpotlightShortcutKeys, {
      passive: true,
      once: true,
    });
    return () => {
      window.removeEventListener('keydown', handleGlobalSearchShortcut, true);
      window.removeEventListener('keyup', handleGlobalSearchKeyUp, true);
      window.removeEventListener('blur', handleWindowBlurShortcutReset, false);
      window.removeEventListener(
        'rh-desktop-spotlight-toggle',
        handleHostSpotlightEvent
      );
      window.removeEventListener(
        'pointerdown',
        tryLockDesktopSpotlightShortcutKeys
      );
    };
  }, [isBottomBar]);

  const navItems: {
    id: PrimaryPageTab;
    label: string;
    count?: number;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'stash',
      label: 'Home',
      icon: <EmeraldGlassHomeSvg className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'products',
      label: 'Products',
      count: productCount,
      icon: <EmeraldGlassCatalogSvg className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'margins',
      label: 'Margins',
      icon: <EmeraldGlassMarginsSvg className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'customers',
      label: 'Customers',
      count: customerCount,
      icon: <EmeraldGlassCustomersSvg className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: <EmeraldGlassSettingsSvg className="w-4 h-4 shrink-0" />,
    },
  ];

  useEffect(() => {
    if (!isModalCovered) return;
    isDesktopSearchExpandedRef.current = false;
    isUndockingDesktopSearchRef.current = false;
    isClosingDesktopSearchRef.current = false;
    setIsUndockingDesktopSearch(false);
    setIsClosingDesktopSearch(false);
    setIsSearchFocused(false);
    setIsTaxonomyTrayOpen(false);
    setIsMobileSearchSheetOpen(false);
  }, [isModalCovered]);

  const activeScopeChipObj = searchScopeChips.find(
    (c) => c.id === activeSearchScope
  );

  const toggleOrOpenDesktopSearchFromSidebar = () => {
    if (isDesktopSearchExpandedRef.current) {
      closeDesktopSpotlightSearch();
      return;
    }
    prepareDesktopSpotlightEntrance();
    isClosingDesktopSearchRef.current = false;
    const now =
      typeof performance !== 'undefined' ? performance.now() : Date.now();
    lastShortcutOpenTsRef.current = now;
    isDesktopSearchExpandedRef.current = true;
    setIsSearchFocused(true);
    searchInputRef.current?.focus({ preventScroll: true });
    requestAnimationFrame(() => {
      if (
        isDesktopSearchExpandedRef.current &&
        !isClosingDesktopSearchRef.current
      ) {
        searchInputRef.current?.focus({ preventScroll: true });
      }
    });
  };

  return (
    <>
      {/* Desktop Floating Frosted Emerald Glass Island Navigation Rail (Pass 67 — 12px Inset, Soft Rounded Crystal Edges, Zero Reflow & Zero Bounce) */}
      {showTopMenuBar && (
        <aside
          data-testid="desktop-left-vertical-sidebar"
          data-desktop-sidebar-pivot="left-vertical-sidebar-and-column-panels"
          data-desktop-sidebar-axis="fixed-32px-icon-rail"
          data-desktop-top-bar="minimal-breadcrumb-and-inplace-search"
          data-sidebar-island-style="floating-frosted-glass-island"
          data-sidebar-simplified="true"
          data-lens-style="fluid-liquid-frost-text-only"
          data-lens-geometry="floating-island-rounded"
          data-lens-specularity="razor-icy-mint-edge-soft-frost-tail"
          data-lens-chamfer="none"
          data-lens-facet="none"
          data-sidebar-collapsed={isSidebarCollapsed ? 'true' : 'false'}
          data-sidebar-user-toggled={hasUserToggledSidebar ? 'true' : 'false'}
          data-sidebar-auto-collapsed={isAutoCollapsedByViewport ? 'true' : 'false'}
          data-sidebar-ultra-compact={isUltraCompactDesktop ? 'true' : 'false'}
          data-sidebar-specularity={
            isSidebarCollapsed
              ? 'collapsed-floating-glass-island'
              : 'expanded-floating-glass-island'
          }
          data-expanded-hover-bounding-box="eliminated"
          data-collapsed-surface="floating-frosted-island"
          data-sidebar-drawer-mode="floating-glass-overlay"
          data-sidebar-label-ghost-free="true"
          data-sidebar-toggle-debounce-ms="320"
          data-sidebar-hover-radius="4px"
          data-modal-covered={isModalCovered ? 'true' : 'false'}
          aria-hidden={isModalCovered ? 'true' : undefined}
          aria-label="Navigation"
          className={`qvault-sidebar-rail qvault-sidebar-floating-island fixed z-40 flex flex-col justify-between py-3 select-none overflow-visible ${
            isUltraCompactDesktop
              ? 'top-2.5 left-2 bottom-2.5'
              : 'top-3 left-3 bottom-3'
          } ${
            isSidebarCollapsed
              ? isUltraCompactDesktop
                ? 'w-[52px] px-[6px]'
                : 'w-[60px] px-[10px]'
              : 'w-[228px] px-[10px] qvault-sidebar-rail-expanded'
          } ${isModalCovered ? 'opacity-0 invisible pointer-events-none select-none' : ''}`}
        >
          {/* Floating Frosted Emerald Glass Island Backdrop Plane — Smooth 120Hz Clip-Path Unroll Over Workspace With Zero Reflow */}
          <div
            aria-hidden="true"
            data-testid="desktop-sidebar-floating-drawer-backdrop"
            className="qvault-sidebar-floating-drawer-backdrop pointer-events-none"
          />
          {/* Resting Collapsed Island Perimeter Rim & Ambient Elevation Shadow */}
          <div
            aria-hidden="true"
            className="qvault-sidebar-island-collapsed-rim pointer-events-none"
          />

          {/* Top Frameless Uncut Crystal Sigil & Primary Navigation */}
          <div className="relative z-10 min-w-0 overflow-visible">
            <div className="group/sigil relative h-11 mb-3 flex items-center justify-between overflow-visible">
              <div className="relative w-10 h-10 shrink-0 flex items-center justify-center overflow-visible">
                <button
                  type="button"
                  data-testid="desktop-sidebar-logo-btn"
                  data-sigil-framing="frameless-uncut-vector"
                  onClick={() => {
                    const now =
                      typeof performance !== 'undefined'
                        ? performance.now()
                        : Date.now();
                    if (now < sidebarTransitionLockUntilRef.current) return;
                    if (recordDiagnosticLogoTap()) return;
                    setIsSearchFocused(false);
                    handleLogoHomeClick();
                  }}
                  title="Home"
                  aria-label="Home"
                  tabIndex={isSidebarCollapsed && !isAutoCollapsedByViewport ? -1 : 0}
                  className={`relative w-10 h-10 overflow-visible flex items-center justify-center shrink-0 cursor-pointer bg-transparent !border-0 !shadow-none p-0 ${
                    isSidebarCollapsed && !isAutoCollapsedByViewport
                      ? 'transition-opacity duration-[120ms] group-hover/sigil:opacity-0 group-focus-within/sigil:opacity-0 group-hover/sigil:pointer-events-none'
                      : 'transition-[transform,opacity] duration-150 hover:scale-105 opacity-100'
                  }`}
                >
                  <GeometricSigilLogo
                    className="relative z-20 w-8 h-8 pointer-events-none overflow-visible"
                    idPrefix="sidebar-sigil"
                  />
                </button>

                {isSidebarCollapsed && !isAutoCollapsedByViewport && (onToggleSidebarCollapsed || onSetSidebarCollapsed) && (
                  <button
                    type="button"
                    data-testid="desktop-sidebar-collapse-btn"
                    onClick={() => commitSidebarCollapsedState(false)}
                    title="Expand sidebar"
                    aria-label="Expand sidebar"
                    aria-expanded={false}
                    className="qvault-sidebar-sigil-expand-float absolute top-0.5 left-0 h-9 rounded-[10px] flex items-center text-[#e6fff5] opacity-0 pointer-events-none group-hover/sigil:opacity-100 group-hover/sigil:pointer-events-auto focus-visible:opacity-100 focus-visible:pointer-events-auto cursor-pointer p-0"
                  >
                    <span className="qvault-sidebar-fixed-icon-cell text-[#a9f2d5]">
                      <EmeraldGlassSidebarToggleSvg
                        className="w-4 h-4"
                        collapsed={true}
                      />
                    </span>
                    <span className="font-display text-[12.5px] font-medium pr-3.5 whitespace-nowrap">
                      Expand
                    </span>
                  </button>
                )}
              </div>

              {!isSidebarCollapsed && (onToggleSidebarCollapsed || onSetSidebarCollapsed) && (
                <button
                  type="button"
                  data-testid="desktop-sidebar-collapse-btn"
                  onClick={() => commitSidebarCollapsedState(true)}
                  title="Collapse sidebar"
                  aria-label="Collapse sidebar"
                  aria-expanded={true}
                  className="qvault-sidebar-label-track qvault-sidebar-collapse-trigger w-8 h-8 flex items-center justify-center text-slate-400/90 hover:text-[#e6fff5] cursor-pointer bg-transparent !border-0 !shadow-none transition-colors shrink-0"
                >
                  <EmeraldGlassSidebarToggleSvg
                    className="w-4 h-4"
                    collapsed={false}
                  />
                </button>
              )}
            </div>

            {/* Primary Vertical Navigation (Rounded Liquid-Frosted Selection Lens + Frameless Hover) */}
            <nav
              data-testid="desktop-sidebar-primary-nav"
              className="relative flex flex-col gap-1 overflow-visible"
            >
              {/* 120Hz Spring-Driven Architectural Specular Liquid-Frosted Selection Lens (Zero Chamfer / Zero Facet) */}
              <div
                ref={sidebarLensRef}
                aria-hidden="true"
                data-testid="desktop-sidebar-selection-lens"
                data-lens-surface="borderless-liquid-frost"
                data-lens-geometry="architectural-rectilinear"
                data-lens-specularity="razor-icy-mint-edge-soft-frost-tail"
                data-lens-detail-dim={activeView === 'detail' ? 'true' : 'false'}
                className="qvault-sidebar-selection-lens pointer-events-none absolute top-0 left-0 h-9 z-0"
              >
                <div className="qvault-sidebar-lens-caustic pointer-events-none absolute inset-0" />
                <div className="qvault-sidebar-lens-aberration pointer-events-none absolute inset-0" />
              </div>

              {navItems.map((item) => {
                const isItemActive =
                  activeView !== 'detail' && activePage === item.id;
                const oneWordLabel =
                  item.id === 'stash'
                    ? 'Home'
                    : item.id === 'products'
                    ? 'Products'
                    : item.id === 'margins'
                    ? 'Margins'
                    : item.id === 'customers'
                    ? 'Buyers'
                    : 'Settings';
                const tooltipText =
                  typeof item.count === 'number'
                    ? `${oneWordLabel} (${item.count})`
                    : oneWordLabel;
                return (
                  <button
                    key={item.id}
                    ref={(el) => {
                      sidebarNavItemRefs.current[item.id] = el;
                    }}
                    type="button"
                    data-testid={`desktop-sidebar-nav-${item.id}`}
                    data-active={isItemActive ? 'true' : 'false'}
                    title={isSidebarCollapsed ? undefined : tooltipText}
                    aria-label={tooltipText}
                    onClick={() => {
                      setIsSearchFocused(false);
                      setIsTaxonomyTrayOpen(false);
                      onSelectPage(item.id);
                    }}
                    className={`group/navitem qvault-sidebar-float-item relative z-10 w-full h-9 p-0 text-[12.5px] font-medium cursor-pointer bg-transparent flex items-center whitespace-nowrap ${
                      isItemActive
                        ? 'text-[#f4fffb] font-semibold'
                        : 'text-slate-400/85 hover:text-[#e6fff5]'
                    }`}
                  >
                    <span
                      className={`qvault-sidebar-fixed-icon-cell transition-colors duration-150 ${
                        isItemActive
                          ? 'text-[#e6fff5]'
                          : 'text-slate-400/80 group-hover/navitem:text-[#c7f9e5]'
                      }`}
                    >
                      {item.icon}
                    </span>
                    <span className="qvault-sidebar-label-track flex-1 flex items-center justify-between gap-2.5 pr-3 min-w-0">
                      <span className="font-display truncate">
                        {oneWordLabel}
                      </span>
                      {typeof item.count === 'number' && (
                        <span
                          className={`text-[11px] font-mono tabular-nums transition-colors duration-150 ${
                            isItemActive
                              ? 'text-[#a9f2d5]'
                              : 'text-slate-500 group-hover/navitem:text-[#a9f2d5]/90'
                          }`}
                        >
                          {item.count}
                        </span>
                      )}
                    </span>
                    {isSidebarCollapsed && (
                      <span
                        aria-hidden="true"
                        data-testid={`desktop-sidebar-tooltip-${item.id}`}
                        className="qvault-sidebar-collapsed-tooltip"
                      >
                        <span className="font-display">{oneWordLabel}</span>
                        {typeof item.count === 'number' && (
                          <span
                            className={`text-[11px] font-mono tabular-nums ${
                              isItemActive ? 'text-[#a9f2d5]' : 'text-[#a9f2d5]/75'
                            }`}
                          >
                            {item.count}
                          </span>
                        )}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Minimal Bottom Sidebar Utility Controls */}
          <div
            data-testid="desktop-sidebar-utilities"
            className="relative z-10 pt-2 space-y-0.5 overflow-visible"
          >
            <button
              type="button"
              data-testid="desktop-add-product-btn"
              data-utility-accent="mint"
              onClick={handleAddProduct}
              title={isSidebarCollapsed ? undefined : 'Add Item'}
              aria-label="Add Item"
              className="group/navutil qvault-sidebar-float-item relative w-full h-9 p-0 text-[12.5px] font-medium cursor-pointer bg-transparent text-[#c8f7e4] hover:text-[#ffffff] whitespace-nowrap flex items-center"
            >
              <span className="qvault-sidebar-fixed-icon-cell text-[#a9f2d5] group-hover/navutil:text-[#e6fff5] transition-colors duration-150">
                <EmeraldGlassAddProductSvg className="w-4 h-4 shrink-0" />
              </span>
              <span className="qvault-sidebar-label-track font-display pr-3 truncate">
                Add
              </span>
              {isSidebarCollapsed && (
                <span
                  aria-hidden="true"
                  data-testid="desktop-sidebar-tooltip-add"
                  className="qvault-sidebar-collapsed-tooltip font-display"
                >
                  Add
                </span>
              )}
            </button>

            <button
              type="button"
              data-testid="desktop-pdf-icon-btn"
              onClick={onOpenStockPdf}
              title={isSidebarCollapsed ? undefined : 'PDF Studio'}
              aria-label="PDF Studio"
              className="group/navutil qvault-sidebar-float-item relative w-full h-9 p-0 text-[12.5px] font-medium cursor-pointer bg-transparent text-slate-400/85 hover:text-[#e6fff5] whitespace-nowrap flex items-center"
            >
              <span className="qvault-sidebar-fixed-icon-cell text-[#a9f2d5]/80 group-hover/navutil:text-[#c7f9e5] transition-colors duration-150">
                <EmeraldGlassPdfStudioSvg className="w-4 h-4 shrink-0" />
              </span>
              <span className="qvault-sidebar-label-track font-display pr-3 truncate">
                PDF
              </span>
              {isSidebarCollapsed && (
                <span
                  aria-hidden="true"
                  data-testid="desktop-sidebar-tooltip-pdf"
                  className="qvault-sidebar-collapsed-tooltip font-display"
                >
                  PDF
                </span>
              )}
            </button>

            {onOpenLocalVaultManager && (
              <button
                type="button"
                data-testid="desktop-local-sync-btn"
                onClick={onOpenLocalVaultManager}
                title={
                  isSidebarCollapsed
                    ? undefined
                    : isLocalSyncActive
                    ? `Vault (${localSyncLabel || 'Linked'})`
                    : 'Vault Files'
                }
                aria-label="Vault Files"
                data-active={isLocalSyncActive ? 'true' : 'false'}
                className="group/navutil qvault-sidebar-float-item relative w-full h-9 p-0 text-[12.5px] font-medium cursor-pointer bg-transparent text-slate-400/85 hover:text-[#e6fff5] whitespace-nowrap flex items-center"
              >
                <span className="qvault-sidebar-fixed-icon-cell relative text-[#a9f2d5]/80 group-hover/navutil:text-[#c7f9e5] transition-colors duration-150">
                  <EmeraldGlassVaultFilesSvg className="w-4 h-4 shrink-0" />
                </span>
                <span className="qvault-sidebar-label-track font-display pr-3 truncate">
                  Vault
                </span>
                {isSidebarCollapsed && (
                  <span
                    aria-hidden="true"
                    data-testid="desktop-sidebar-tooltip-vault"
                    className="qvault-sidebar-collapsed-tooltip font-display"
                  >
                    Vault
                  </span>
                )}
              </button>
            )}

            {(onQuickLock || onEmergencyQuickSeal) && (
              <button
                type="button"
                data-testid="desktop-sidebar-quick-lock-btn"
                data-lock-variant="crimson-pill"
                onClick={() => {
                  if (onQuickLock) onQuickLock();
                  else if (onEmergencyQuickSeal) onEmergencyQuickSeal();
                }}
                title={isSidebarCollapsed ? undefined : 'Lock Vault'}
                aria-label="Lock Vault"
                className="group/navutil qvault-sidebar-float-item relative w-full h-9 p-0 text-[12.5px] font-medium cursor-pointer bg-transparent text-rose-200/85 hover:text-rose-100 whitespace-nowrap flex items-center"
              >
                <span className="qvault-sidebar-fixed-icon-cell">
                  <CrimsonGlassQuickLockSvg
                    className="w-4 h-4 shrink-0"
                    isPinArmed={hasActivePinLease}
                  />
                </span>
                <span className="qvault-sidebar-label-track font-display pr-3 truncate">
                  Lock
                </span>
                {isSidebarCollapsed && (
                  <span
                    aria-hidden="true"
                    data-testid="desktop-sidebar-tooltip-lock"
                    className="qvault-sidebar-collapsed-tooltip font-display"
                  >
                    Lock
                  </span>
                )}
              </button>
            )}
          </div>
        </aside>
      )}

      {/* Mobile / Android Compact Unpinned Header Only (Desktop Top Bar Completely Eliminated in Pass 34) */}
      {isBottomBar && (
        <header
          ref={desktopHeaderRef}
          data-voronoi-top-bleed="true"
          data-modal-covered={isModalCovered ? 'true' : 'false'}
          aria-hidden={isModalCovered ? 'true' : undefined}
          data-desktop-nav-scroll="unpinned-mobile-header"
          className={`relative top-0 z-30 border-0 bg-[#030806] pt-[env(safe-area-inset-top,0px)] transition-colors duration-150 ease-out w-full box-border ${
            isModalCovered ? 'opacity-0 invisible pointer-events-none select-none' : ''
          } ${isFluent ? 'fluent-acrylic-header' : 'm3-app-bar'}`}
        >
          <div className="fluent-dpi-container max-w-7xl w-full mx-auto px-4 sm:px-5 box-border">
            <div className="relative flex items-center justify-between gap-2 sm:gap-3 min-w-0 min-h-[3.5rem] py-1.5">
              {/* Zone 1: Android/Mobile Sigil Home Anchor + Contextual Detail Back Button */}
              <div className="relative z-40 flex items-center gap-2 shrink-0 min-w-0">
                <button
                  type="button"
                  data-testid="navbar-logo-home-anchor"
                  onClick={() => {
                    if (recordDiagnosticLogoTap()) {
                      return;
                    }
                    setIsSearchFocused(false);
                    handleLogoHomeClick();
                  }}
                  title="Home"
                  aria-label="Return to Vault Home"
                  className="qvault-frameless-mode-toggle flex items-center justify-center cursor-pointer group shrink-0 bg-transparent !border-0 !shadow-none min-w-[40px] min-h-[40px] p-0 focus:outline-none"
                >
                  <div className="liquid-glass-monolith faceted-btn-chamfer relative w-9 h-9 overflow-hidden flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105">
                    <div className="liquid-specular-sweep z-10 pointer-events-none" />
                    <GeometricSigilLogo
                      className="relative z-20 w-7 h-7 pointer-events-none"
                      idPrefix="navbar-sigil"
                    />
                  </div>
                </button>
              </div>

              {/* Zone 3: Decluttered Android Compact Icon-Only Header */}
              <div
                data-testid="mobile-compact-header-actions"
                className="flex items-center gap-1.5 justify-end min-w-0"
              >
                {hasActiveFilter && (
                  <button
                    type="button"
                    data-testid="mobile-header-clear-search-btn"
                    onClick={() => {
                      onSearchChange('');
                      if (onSelectSearchScope) onSelectSearchScope('ALL');
                      if (onResetTaxonomyFilters) onResetTaxonomyFilters();
                    }}
                    title="Clear active search & taxonomy filter"
                    aria-label="Clear active search filter"
                    className="qvault-voronoi-header-frosted-btn h-9 px-2.5 rounded-xl border border-[#a9f2d5]/35 bg-[#a9f2d5]/12 text-[#a9f2d5] hover:text-white text-[11px] font-mono font-bold inline-flex items-center justify-center gap-1 cursor-pointer shrink-0"
                  >
                    <span className="max-w-[84px] truncate">
                      {searchQuery.trim()
                        ? searchQuery.trim()
                        : activeTaxonomyCount > 0
                        ? `${activeTaxonomyCount} tag${activeTaxonomyCount > 1 ? 's' : ''}`
                        : activeScopeChipObj?.label || activeSearchScope}
                    </span>
                    <EmeraldGlassClearCloseSvg className="w-3.5 h-3.5 shrink-0" />
                  </button>
                )}

                <button
                  type="button"
                  data-testid="mobile-pdf-icon-btn"
                  data-icon-square="true"
                  onClick={onOpenStockPdf}
                  title="Open PDF Studio"
                  aria-label="Stock PDF Studio"
                  className="qvault-voronoi-header-frosted-btn w-10 h-10 rounded-xl border border-[#a9f2d5]/25 bg-white/[0.04] hover:bg-white/[0.1] text-[#a9f2d5] inline-flex items-center justify-center cursor-pointer shrink-0 transition"
                >
                  <EmeraldGlassPdfStudioSvg className="w-4 h-4 shrink-0" />
                </button>

                {onOpenLocalVaultManager && (
                  <button
                    type="button"
                    data-testid="mobile-local-sync-icon-btn"
                    data-icon-square="true"
                    onClick={onOpenLocalVaultManager}
                    title={
                      isLocalSyncActive
                        ? `Local Vault File Active (${localSyncLabel || 'Auto-Backup Linked'})`
                        : 'Open Local Vault File Manager'
                    }
                    aria-label="Local Vault File Manager"
                    className={`qvault-voronoi-header-frosted-btn relative w-10 h-10 rounded-xl border inline-flex items-center justify-center cursor-pointer shrink-0 transition ${
                      isLocalSyncActive
                        ? 'bg-[#a9f2d5]/15 border-[#a9f2d5]/45 text-[#a9f2d5]'
                        : 'bg-white/[0.04] border-white/12 text-[#cbd5e1] hover:text-white'
                    }`}
                  >
                    <EmeraldGlassVaultFilesSvg className="w-4 h-4 shrink-0" />
                    {isLocalSyncActive && (
                      <span
                        aria-hidden="true"
                        className="absolute top-1.5 right-1.5 w-1 h-1 rounded-full bg-[#a9f2d5] opacity-55 pointer-events-none"
                      />
                    )}
                  </button>
                )}

                {(onQuickLock || onEmergencyQuickSeal) && (
                  <button
                    type="button"
                    data-testid="mobile-header-quick-lock-btn"
                    data-pin-armed={hasActivePinLease ? 'true' : 'false'}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (e.shiftKey) {
                        if (onEmergencyQuickSeal) onEmergencyQuickSeal();
                      } else if (onQuickLock) {
                        onQuickLock();
                      } else if (onEmergencyQuickSeal) {
                        onEmergencyQuickSeal();
                      }
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (onEmergencyQuickSeal) {
                        onEmergencyQuickSeal();
                      } else if (onQuickLock) {
                        onQuickLock();
                      }
                    }}
                    title={
                      hasActivePinLease
                        ? 'Quick Lock — Tap: Lock to Quick PIN · Long-Press: Emergency Seal'
                        : 'Quick Lock — Tap to Seal Vault'
                    }
                    aria-label="Quick Lock Vault"
                    className="relative w-10 h-10 rounded-[4px] border border-rose-300/35 bg-[#1f070d] hover:bg-[#2b0a12] text-[#ffe4e6] inline-flex items-center justify-center cursor-pointer shrink-0 transition"
                  >
                    <CrimsonGlassQuickLockSvg
                      className="w-4 h-4 shrink-0 pointer-events-none"
                      isPinArmed={hasActivePinLease}
                    />
                    {hasActivePinLease && (
                      <span
                        aria-hidden="true"
                        className="absolute top-1.5 right-1.5 w-1 h-1 rounded-full bg-[#a9f2d5] opacity-55 pointer-events-none"
                      />
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        </header>
      )}

      {/* Minimal Desktop Top Utility Bar: Prominent Offset Page Heading (Left, Clear of Expand Hover Zone) + Glassy In-Place Expanding Search Capsule (Right) */}
      {!isBottomBar && showTopMenuBar && (
        <div
          data-testid="desktop-top-utility-bar"
          data-back-breadcrumb="removed"
          data-modal-covered={isModalCovered ? 'true' : 'false'}
          aria-hidden={isModalCovered ? 'true' : undefined}
          className={`qvault-desktop-top-utility-bar fixed z-[45] pointer-events-none flex items-start justify-between gap-4 ${
            isUltraCompactDesktop
              ? 'top-2.5 left-[120px] right-3'
              : 'top-3 left-[144px] right-4'
          } ${isModalCovered ? 'opacity-0 invisible pointer-events-none select-none' : ''}`}
        >
          {/* Left Zone: Prominent Display Page Heading Offset Safely Clear of Collapsed Rail Expand Hover */}
          <div
            className={`h-[42px] flex items-center min-w-0 select-none transition-opacity duration-180 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              !isSidebarCollapsed ? 'opacity-0 pointer-events-none' : 'opacity-100 pointer-events-auto'
            }`}
          >
            <h1
              data-testid="desktop-top-breadcrumb-label"
              data-heading-style="prominent-offset-clear-of-expand"
              className={`font-display leading-none font-medium tracking-[0em] text-[#ecfff7]/95 whitespace-nowrap truncate ${
                isUltraCompactDesktop
                  ? 'text-[18px] max-w-[200px]'
                  : 'text-[20px] max-w-[340px]'
              }`}
            >
              {activeView === 'detail'
                ? activeProductName || 'Item Detail'
                : activePage === 'stash'
                ? 'Home'
                : activePage === 'products'
                ? 'Products'
                : activePage === 'margins'
                ? 'Margins'
                : activePage === 'customers'
                ? 'Buyers'
                : 'Settings'}
            </h1>
          </div>

          {/* Right Zone: Glassy Top Search Capsule Expanding Smoothly In Place + Docked Frosted Filter Shelf */}
          <div
            ref={desktopSearchPillRef}
            data-testid="context-aware-search-bar"
            data-spotlight-mode="top-bar-inplace-frosted-glass"
            data-spotlight-entrance={spotlightEntranceMode}
            data-motion-phase={
              isDesktopSearchExpanded
                ? isUndockingDesktopSearch
                  ? 'undocking'
                  : 'open'
                : isClosingDesktopSearch
                  ? 'docking'
                  : 'docked'
            }
            data-docking={
              isClosingDesktopSearch && !isDesktopSearchExpanded
                ? 'true'
                : 'false'
            }
            data-search-state={isSearchActive ? 'active' : 'idle'}
            data-search-committed={isSearchCommitted ? 'true' : 'false'}
            data-expanded={isDesktopSearchExpanded ? 'true' : 'false'}
            data-taxonomy-open={isTaxonomyTrayOpen ? 'true' : 'false'}
            data-has-query={hasQuery ? 'true' : 'false'}
            role="search"
            className="qvault-top-inplace-search-bar floating-liquid-search-layer pointer-events-auto relative flex flex-col shrink-0"
          >
            <div
              data-testid="desktop-search-box-pill"
              data-has-query={hasQuery ? 'true' : 'false'}
              onClick={() => {
                if (!isDesktopSearchExpandedRef.current) {
                  isClosingDesktopSearchRef.current = false;
                  const now =
                    typeof performance !== 'undefined'
                      ? performance.now()
                      : Date.now();
                  lastShortcutOpenTsRef.current = now;
                  isDesktopSearchExpandedRef.current = true;
                  setIsSearchFocused(true);
                }
                searchInputRef.current?.focus({ preventScroll: true });
              }}
              className="qvault-search-chamber-shell relative w-full overflow-hidden rounded-[inherit] cursor-text"
            >
              {/* Single-Line Frosted Glass Search Chamber */}
              <div className="search-chamber-inner relative z-10 flex items-center justify-between w-full min-h-[42px] min-w-0">
                <div className="inline-flex items-center gap-2 shrink-0 select-none pl-0.5">
                  <button
                    type="button"
                    data-testid="navbar-search-trigger-btn"
                    aria-label={`Search (${primarySearchShortcutLabel})`}
                    title={`Search (${primarySearchShortcutLabel}, Ctrl+Space, or /)`}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleOrOpenDesktopSearchFromSidebar();
                    }}
                    className="inline-flex items-center justify-center w-6 h-6 shrink-0 text-[#a9f2d5] hover:text-[#e6fff5] bg-transparent border-0 p-0 cursor-pointer transition-colors"
                  >
                    <EmeraldGlassSearchLensSvg className="w-4 h-4 shrink-0" />
                  </button>
                  {isDesktopSearchExpanded && (
                    <>
                      <span className="font-display text-[11.5px] font-medium tracking-[0.02em] text-[#a9f2d5]/82 whitespace-nowrap">
                        {resolvedContextBadge}
                      </span>
                      <span
                        aria-hidden="true"
                        className="text-[#a9f2d5]/34 text-xs select-none"
                      >
                        ·
                      </span>
                    </>
                  )}
                </div>

                {/* Always-Mounted Input — Expands Smoothly In Place On Focus */}
                <input
                  ref={searchInputRef}
                  type="text"
                  data-testid="navbar-dynamic-search-input"
                  data-no-glass-tilt="true"
                  value={searchQuery}
                  onFocus={() => {
                    if (isClosingDesktopSearchRef.current) {
                      searchInputRef.current?.blur();
                      return;
                    }
                    isDesktopSearchExpandedRef.current = true;
                    setIsSearchFocused(true);
                  }}
                  onBlur={(e) => {
                    if (
                      isClosingDesktopSearchRef.current ||
                      !isDesktopSearchExpandedRef.current
                    ) {
                      return;
                    }
                    const now =
                      typeof performance !== 'undefined'
                        ? performance.now()
                        : Date.now();
                    if (
                      isDesktopSearchExpandedRef.current &&
                      now - lastShortcutOpenTsRef.current < 450
                    ) {
                      requestAnimationFrame(() => {
                        if (
                          isDesktopSearchExpandedRef.current &&
                          !isClosingDesktopSearchRef.current
                        ) {
                          searchInputRef.current?.focus({
                            preventScroll: true,
                          });
                        }
                      });
                      return;
                    }
                    if (e.relatedTarget === null || isTaxonomyTrayOpen) {
                      return;
                    }
                    const container = e.currentTarget.closest(
                      '[data-testid="context-aware-search-bar"]'
                    );
                    if (
                      container &&
                      e.relatedTarget instanceof Node &&
                      container.contains(e.relatedTarget)
                    ) {
                      return;
                    }
                    closeDesktopSpotlightSearch();
                  }}
                  onChange={(e) => onSearchChange(e.target.value)}
                  onKeyDown={(e) => {
                    const shortcutMatch =
                      isSpotlightSearchShortcutEvent(e);
                    if (shortcutMatch.matched) {
                      e.preventDefault();
                      e.stopPropagation();
                      const now =
                        typeof performance !== 'undefined'
                          ? performance.now()
                          : Date.now();
                      lastShortcutToggleTsRef.current = now;
                      closeDesktopSpotlightSearch();
                      return;
                    }
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      e.stopPropagation();
                      commitDesktopSpotlightSearch();
                      return;
                    }
                    if (e.key === 'Escape') {
                      e.preventDefault();
                      e.stopPropagation();
                      closeDesktopSpotlightSearch();
                    }
                  }}
                  placeholder={
                    isDesktopSearchExpanded
                      ? resolvedPlaceholder
                      : `Search ${resolvedContextBadge.toLowerCase()}...`
                  }
                  aria-label="Search apothecary registry"
                  className="bg-transparent border-0 text-[13px] leading-normal text-[#f2fbf7] placeholder-[#a9f2d5]/52 focus:outline-none focus:ring-0 flex-1 w-full min-w-0 opacity-100"
                />

                {/* Right Controls: Shortcut Hint at Rest; Match Count, Clear & Filters When Active */}
                <div className="search-chamber-controls shrink-0 flex items-center gap-1.5">
                  {!isDesktopSearchExpanded && !hasQuery && (
                    <kbd className="qvault-top-search-shortcut-hint font-mono text-[10.5px] text-[#a9f2d5]/62 select-none px-1.5 py-0.5 rounded-[5px]">
                      {primarySearchShortcutLabel}
                    </kbd>
                  )}

                  {searchMatchCount !== undefined &&
                    (isDesktopSearchExpanded || hasQuery) && (
                      <span
                        data-testid="dynamic-search-match-count"
                        className="font-mono tabular-nums text-[11px] text-[#a9f2d5]/82 whitespace-nowrap select-none px-1"
                        title="Matching items in active view"
                      >
                        {searchTotalCount !== undefined &&
                        searchMatchCount !== searchTotalCount
                          ? `${searchMatchCount}/${searchTotalCount}`
                          : searchMatchCount}
                      </span>
                    )}

                  {(searchQuery || activeFilterDrawerCount > 0) && (
                    <button
                      type="button"
                      data-testid="dynamic-search-clear-btn"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSearchChange('');
                        if (onSelectSearchScope) {
                          onSelectSearchScope('ALL');
                        }
                        if (onResetTaxonomyFilters) {
                          onResetTaxonomyFilters();
                        }
                        if (isSearchFocused) {
                          searchInputRef.current?.focus({
                            preventScroll: true,
                          });
                        }
                      }}
                      aria-label="Clear search query"
                      title="Clear search & filters"
                      className="qvault-micro-icon-btn w-6 h-6 p-0 inline-flex items-center justify-center leading-none cursor-pointer"
                    >
                      <EmeraldGlassClearCloseSvg className="w-3.5 h-3.5 block m-auto" />
                    </button>
                  )}

                  {hasFilterDrawerOptions &&
                    (isDesktopSearchExpanded || activeFilterDrawerCount > 0) && (
                      <button
                        type="button"
                        data-testid="ultra-mini-taxonomy-toggle-btn"
                        data-active={
                          isTaxonomyTrayOpen || activeFilterDrawerCount > 0
                            ? 'true'
                            : 'false'
                        }
                        aria-label="Toggle search filters"
                        aria-expanded={isTaxonomyTrayOpen}
                        aria-controls="search-integrated-taxonomy-tray"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={(e) => {
                          e.stopPropagation();
                          isDesktopSearchExpandedRef.current = true;
                          setIsSearchFocused(true);
                          setIsTaxonomyTrayOpen((prev) => !prev);
                        }}
                        title={
                          isTaxonomyTrayOpen ? 'Hide filters' : 'Filters'
                        }
                        className="ultra-mini-taxonomy-toggle-btn shrink-0"
                      >
                        <EmeraldGlassTaxonomySlidersSvg className="w-3.5 h-3.5 shrink-0 text-[#a9f2d5]" />
                        {activeFilterDrawerCount > 0 && (
                          <span
                            data-testid="ultra-mini-taxonomy-active-badge"
                            className="font-mono tabular-nums text-[10px] font-bold text-[#e6fff5] leading-none"
                          >
                            {activeFilterDrawerCount}
                          </span>
                        )}
                      </button>
                    )}
                </div>
              </div>

              {/* Docked Single-Plane Frosted Glass Filter Shelf (Shown When Filters Toggle Is Active) */}
              {hasFilterDrawerOptions && isTaxonomyTrayOpen && (
                <div
                  id="search-integrated-taxonomy-tray"
                  data-testid="search-integrated-taxonomy-tray"
                  onClick={(e) => e.stopPropagation()}
                  className="search-integrated-taxonomy-tray qvault-frosted-filter-tray relative z-20 w-full px-3.5 py-2.5 flex flex-col gap-2"
                >
                  {searchScopeChips.length > 0 && onSelectSearchScope && (
                    <div
                      data-testid="dynamic-search-scope-bar"
                      className="qvault-frosted-filter-scope-row flex items-center justify-between gap-2 w-full"
                    >
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        {searchScopeChips.map((chip) => {
                          const isActiveChip = activeSearchScope === chip.id;
                          return (
                            <button
                              key={chip.id}
                              type="button"
                              data-testid={`dynamic-search-scope-${chip.id}`}
                              data-active={isActiveChip ? 'true' : 'false'}
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => onSelectSearchScope(chip.id)}
                              className="qvault-frosted-filter-scope-pill px-2.5 py-1 text-[11px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                            >
                              <span>{chip.label}</span>
                              {chip.count !== undefined && (
                                <span className="font-mono tabular-nums text-[10px] opacity-75">
                                  {chip.count}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {(searchQuery || activeFilterDrawerCount > 0) && (
                        <button
                          type="button"
                          data-testid="dynamic-search-reset-all"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => {
                            onSearchChange('');
                            onSelectSearchScope('ALL');
                            if (onResetTaxonomyFilters) onResetTaxonomyFilters();
                          }}
                          className="qvault-frameless-inline-action text-[10.5px] font-medium text-[#a9f2d5]/85 hover:text-[#e6fff5] shrink-0 cursor-pointer whitespace-nowrap"
                        >
                          Reset
                        </button>
                      )}
                    </div>
                  )}

                  {taxonomyIndex && (
                    <div className="qvault-frosted-taxonomy-grid grid grid-cols-1 sm:grid-cols-3 gap-2 w-full items-center">
                      <select
                        data-testid="search-taxonomy-brand-select"
                        aria-label="Filter by Brand"
                        value={selectedBrand}
                        onChange={(e) =>
                          onSelectBrand && onSelectBrand(e.target.value)
                        }
                        className="emerald-glass-select qvault-frosted-filter-select px-2.5 py-1 text-[11px] font-medium text-[#e6fff5] focus:outline-none"
                      >
                        <option value="">
                          Brand · All ({taxonomyIndex.brands.length})
                        </option>
                        {taxonomyIndex.brands.map((b) => (
                          <option key={b} value={b}>
                            {b}
                          </option>
                        ))}
                      </select>

                      <select
                        data-testid="search-taxonomy-product-type-select"
                        aria-label="Filter by Product Type"
                        value={selectedProductType}
                        onChange={(e) =>
                          onSelectProductType &&
                          onSelectProductType(e.target.value)
                        }
                        className="emerald-glass-select qvault-frosted-filter-select px-2.5 py-1 text-[11px] font-medium text-[#e6fff5] focus:outline-none"
                      >
                        <option value="">
                          Type · All ({taxonomyIndex.productTypes.length})
                        </option>
                        {taxonomyIndex.productTypes.map((pt) => (
                          <option key={pt} value={pt}>
                            {pt}
                          </option>
                        ))}
                      </select>

                      <select
                        data-testid="search-taxonomy-sort-select"
                        aria-label="Sort Results"
                        value={taxonomySort}
                        onChange={(e) =>
                          onSelectTaxonomySort &&
                          onSelectTaxonomySort(
                            e.target.value as TaxonomySortOption
                          )
                        }
                        className="emerald-glass-select qvault-frosted-filter-select px-2.5 py-1 text-[11px] font-medium text-[#a9f2d5] focus:outline-none"
                      >
                        <option value="default">Sort · Default</option>
                        <option value="brand_asc">Sort · Brand A–Z</option>
                        <option value="strain_asc">Sort · Strain A–Z</option>
                        <option value="product_type_asc">
                          Sort · Type A–Z
                        </option>
                        <option value="stock_desc">Sort · Highest Stock</option>
                        <option value="price_desc">Sort · Highest Price</option>
                        <option value="rating_desc">Sort · Top Rated</option>
                      </select>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          OUT-OF-THE-WAY THUMB-ZONE MOBILE SEARCH DOCK (ANDROID APK / TOUCH)
          Relocated away from the top header into the lower-left thumb zone
          (fixed left-3.5 bottom-[4.5rem] z-30) so it requires zero vertical
          reaching and stays out of the central scrolling path.
          Supports BOTH upward-swipe gesture (deltaY <= -16px) AND instant single tap
          (zero long-press or hold required).
          ===================================================================== */}
      {isBottomBar && !isMobileSearchSheetOpen && !isModalCovered && (
        <div
          data-testid="mobile-thumb-zone-search-dock"
          onClick={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          className="fixed left-3.5 bottom-[4.5rem] z-30 no-print isolate pointer-events-auto"
        >
          <button
            type="button"
            data-testid="mobile-search-sheet-trigger"
            onClick={(e) => {
              e.stopPropagation();
              setIsMobileSearchSheetOpen(true);
            }}
            onTouchStart={(e) => {
              e.stopPropagation();
              if (e.touches && e.touches.length > 0) {
                thumbTouchStartYRef.current = e.touches[0].clientY;
              }
            }}
            onTouchEnd={(e) => {
              e.stopPropagation();
              if (
                thumbTouchStartYRef.current !== null &&
                e.changedTouches &&
                e.changedTouches.length > 0
              ) {
                const deltaY =
                  e.changedTouches[0].clientY - thumbTouchStartYRef.current;
                thumbTouchStartYRef.current = null;
                if (deltaY <= -16) {
                  e.preventDefault();
                  setIsMobileSearchSheetOpen(true);
                }
              }
            }}
            title={`Search ${resolvedContextBadge} (Tap or swipe up)`}
            aria-label={`Search ${resolvedContextBadge}`}
            aria-expanded={isMobileSearchSheetOpen}
            className={`thumb-zone-search-pill faceted-btn-chamfer h-11 rounded-[2.5px] border inline-flex items-center justify-center gap-1.5 cursor-pointer transition shrink-0 ${
              hasActiveFilter
                ? 'px-3 bg-[#030806] border-[#e6fff5] text-[#e6fff5]'
                : 'px-2.5 bg-[#030806] border-[#a9f2d5]/48 text-[#a9f2d5] hover:border-[#e6fff5]'
            }`}
          >
            <EmeraldGlassSearchLensSvg className="w-4 h-4 shrink-0 text-[#a9f2d5]" />
            {hasActiveFilter && (
              <span className="text-[11px] font-bold tracking-wide text-[#e6fff5]">
                {searchQuery.trim()
                  ? searchQuery.trim().slice(0, 10)
                  : activeTaxonomyCount > 0
                  ? `${activeTaxonomyCount} Tag${activeTaxonomyCount > 1 ? 's' : ''}`
                  : activeScopeChipObj?.label || 'Filtered'}
              </span>
            )}
            <EmeraldGlassChevron
              direction="up"
              className="w-3 h-3 opacity-80"
            />
          </button>
        </div>
      )}

      {/* =====================================================================
          THUMB-ZONE MOBILE SEARCH BOTTOM SHEET OVERLAY (ANDROID / TOUCH)
          Anchored in the natural thumb arc with 3D Liquid Glass & 5-Stroke
          Silhouette watermark, scope chips, integrated taxonomy filter tray,
          and non-blocking live input.
          ===================================================================== */}
      {isBottomBar && isMobileSearchSheetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${resolvedContextBadge} Search`}
          data-testid="mobile-search-bottom-sheet"
          onClick={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          className="fixed inset-0 z-[130] bg-[#030806] qvault-frosted-modal-backdrop flex flex-col justify-end no-print animate-fadeIn"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            style={{ perspective: '900px', transformStyle: 'preserve-3d' }}
            className="fluent-dialog-surface faceted-modal-surface relative w-full max-w-lg mx-auto rounded-t-3xl bg-[#030806] border-t border-x border-[#a9f2d5]/38 p-4 pb-6 space-y-3.5 overflow-hidden"
          >
            {/* Specular Sweep inside Mobile Search Sheet (Zero Logo Watermark Clutter) */}
            <div className="liquid-specular-sweep pointer-events-none opacity-60" />

            {/* Bottom Sheet Grab Handle */}
            <div className="w-10 h-1 rounded-full bg-white/20 mx-auto" />

            {/* Sheet Header: Context Badge, Match Count & Reset / Done Actions */}
            <div className="relative z-10 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-bold uppercase tracking-wider text-[#a9f2d5]">
                  {resolvedContextBadge} Search
                </span>
                {searchMatchCount !== undefined && (
                  <span
                    data-testid="mobile-search-sheet-match-count"
                    className="font-mono tabular-nums text-[11px] font-semibold text-[#d8f8ea]/85"
                  >
                    ·{' '}
                    {searchTotalCount !== undefined &&
                    searchMatchCount !== searchTotalCount
                      ? `${searchMatchCount}/${searchTotalCount}`
                      : `${searchMatchCount} matches`}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {hasActiveFilter && (
                  <button
                    type="button"
                    data-testid="mobile-search-sheet-reset-btn"
                    onClick={() => {
                      onSearchChange('');
                      if (onSelectSearchScope) onSelectSearchScope('ALL');
                      if (onResetTaxonomyFilters) onResetTaxonomyFilters();
                      mobileSheetInputRef.current?.focus();
                    }}
                    className="faceted-btn-chamfer px-2.5 py-1 bg-white/[0.06] hover:bg-white/[0.12] border border-[#dceee8]/20 text-[11px] font-semibold text-[#e6fff5] hover:text-white cursor-pointer"
                  >
                    Reset
                  </button>
                )}
                <button
                  type="button"
                  data-testid="mobile-search-sheet-done-btn"
                  onClick={() => setIsMobileSearchSheetOpen(false)}
                  className="faceted-btn-chamfer px-3 py-1 bg-[#a9f2d5] text-[#032419] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Check size={12} />
                  <span>Done</span>
                </button>
              </div>
            </div>

            {/* Search-Integrated Cohesive Frosted Filter & Sort Tray inside Mobile Search Sheet (Shown Only When Clicking Filter Slider Icon) */}
            {hasFilterDrawerOptions && isTaxonomyTrayOpen && (
              <div
                id="search-integrated-taxonomy-tray"
                data-testid="search-integrated-taxonomy-tray"
                className="search-integrated-taxonomy-tray qvault-frosted-filter-tray relative z-10 p-2.5 flex flex-col gap-2"
              >
                {searchScopeChips.length > 0 && onSelectSearchScope && (
                  <div
                    data-testid="mobile-search-sheet-scopes"
                    className="qvault-frosted-filter-scope-row flex flex-wrap items-center gap-1.5"
                  >
                    {searchScopeChips.map((chip) => {
                      const isActiveChip = activeSearchScope === chip.id;
                      return (
                        <button
                          key={chip.id}
                          type="button"
                          data-testid={`mobile-search-scope-${chip.id}`}
                          data-active={isActiveChip ? 'true' : 'false'}
                          onClick={() => onSelectSearchScope(chip.id)}
                          className="qvault-frosted-filter-scope-pill faceted-btn-chamfer min-h-[32px] px-2.5 py-1 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition"
                        >
                          <span>{chip.label}</span>
                          {chip.count !== undefined && (
                            <span className="qvault-frosted-filter-scope-count font-mono tabular-nums text-[10px]">
                              {chip.count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

                {taxonomyIndex && (
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      data-testid="search-taxonomy-brand-select"
                      aria-label="Filter by Brand"
                      value={selectedBrand}
                      onChange={(e) => onSelectBrand && onSelectBrand(e.target.value)}
                      className="emerald-glass-select qvault-frosted-filter-select faceted-btn-chamfer px-2.5 py-1.5 text-xs text-[#e6fff5] focus:outline-none"
                    >
                      <option value="">
                        All Brands ({taxonomyIndex.brands.length})
                      </option>
                      {taxonomyIndex.brands.map((b) => (
                        <option key={b} value={b}>
                          Brand: {b}
                        </option>
                      ))}
                    </select>

                    <select
                      data-testid="search-taxonomy-strain-select"
                      aria-label="Filter by Strain"
                      value={selectedStrain}
                      onChange={(e) => onSelectStrain && onSelectStrain(e.target.value)}
                      className="emerald-glass-select qvault-frosted-filter-select faceted-btn-chamfer px-2.5 py-1.5 text-xs text-[#e6fff5] focus:outline-none"
                    >
                      <option value="">
                        All Strains ({taxonomyIndex.strains.length})
                      </option>
                      {taxonomyIndex.strains.map((s) => (
                        <option key={s} value={s}>
                          Strain: {s}
                        </option>
                      ))}
                    </select>

                    <select
                      data-testid="search-taxonomy-product-type-select"
                      aria-label="Filter by Product Type"
                      value={selectedProductType}
                      onChange={(e) =>
                        onSelectProductType && onSelectProductType(e.target.value)
                      }
                      className="emerald-glass-select qvault-frosted-filter-select faceted-btn-chamfer px-2.5 py-1.5 text-xs text-[#e6fff5] focus:outline-none"
                    >
                      <option value="">
                        All Types ({taxonomyIndex.productTypes.length})
                      </option>
                      {taxonomyIndex.productTypes.map((pt) => (
                        <option key={pt} value={pt}>
                          Type: {pt}
                        </option>
                      ))}
                    </select>

                    <select
                      data-testid="search-taxonomy-sort-select"
                      aria-label="Sort Products By Taxonomy"
                      value={taxonomySort}
                      onChange={(e) =>
                        onSelectTaxonomySort &&
                        onSelectTaxonomySort(e.target.value as TaxonomySortOption)
                      }
                      className="emerald-glass-select qvault-frosted-filter-select faceted-btn-chamfer px-2.5 py-1.5 text-xs font-bold text-[#a9f2d5] focus:outline-none"
                    >
                      <option value="default">Sort: Vault Default</option>
                      <option value="brand_asc">Sort: Brand (A → Z)</option>
                      <option value="strain_asc">Sort: Strain (A → Z)</option>
                      <option value="product_type_asc">
                        Sort: Product Type (A → Z)
                      </option>
                      <option value="stock_desc">Sort: Highest Stock</option>
                      <option value="price_desc">Sort: Highest Retail Price</option>
                      <option value="rating_desc">
                        Sort: Highest Experience Rating
                      </option>
                    </select>
                  </div>
                )}
              </div>
            )}

            {/* Thumb-Zone Search Input Chamber with Compact 26px Emerald Glass Hierarchy Square & Separated Hitboxes */}
            <div className="relative z-10 flex items-center justify-between gap-2 faceted-input-chamfer bg-[#030806]/85 border border-[#a9f2d5]/38 px-3 py-2">
              <span
                onClick={() => mobileSheetInputRef.current?.focus()}
                className="inline-flex items-center justify-center shrink-0 text-[#a9f2d5] cursor-text"
              >
                <EmeraldGlassSearchLensSvg className="w-4 h-4 shrink-0" />
              </span>
              <input
                ref={mobileSheetInputRef}
                type="text"
                data-testid="mobile-search-sheet-input"
                data-no-glass-tilt="true"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    setIsMobileSearchSheetOpen(false);
                  } else if (e.key === 'Escape') {
                    e.stopPropagation();
                    setIsMobileSearchSheetOpen(false);
                  }
                }}
                placeholder={resolvedPlaceholder}
                aria-label="Search inventory"
                className="flex-1 min-w-0 h-[28px] bg-transparent border-0 px-1.5 text-sm text-white placeholder-[#94a3b8] focus:outline-none focus:ring-0"
              />
              <div className="shrink-0 flex items-center gap-2 pl-2">
                {searchQuery && (
                  <button
                    type="button"
                    data-testid="mobile-search-clear-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSearchChange('');
                      mobileSheetInputRef.current?.focus();
                    }}
                    aria-label="Clear search query"
                    className="faceted-btn-chamfer w-[26px] h-[26px] p-0 inline-flex items-center justify-center leading-none bg-white/10 text-white hover:bg-white/20 cursor-pointer shrink-0"
                  >
                    <EmeraldGlassClearCloseSvg className="w-3.5 h-3.5 block m-auto" />
                  </button>
                )}
                {hasFilterDrawerOptions && (
                  <button
                    type="button"
                    data-testid="ultra-mini-taxonomy-toggle-btn"
                    data-active={
                      isTaxonomyTrayOpen || activeFilterDrawerCount > 0
                        ? 'true'
                        : 'false'
                    }
                    aria-expanded={isTaxonomyTrayOpen}
                    aria-controls="search-integrated-taxonomy-tray"
                    aria-label="Toggle search filters and sort"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsTaxonomyTrayOpen((prev) => !prev);
                    }}
                    title="Toggle search filters & sort tray"
                    className="ultra-mini-taxonomy-toggle-btn ultra-mini-taxonomy-mobile-square faceted-btn-chamfer relative shrink-0"
                  >
                    <EmeraldGlassTaxonomySlidersSvg className="w-3.5 h-3.5 pointer-events-none text-[#a9f2d5]" />
                    {activeFilterDrawerCount > 0 && (
                      <span
                        data-testid="ultra-mini-taxonomy-active-badge"
                        className="absolute -top-1 -right-1 min-w-[13px] h-[13px] px-0.5 rounded-[1.5px] bg-[#a9f2d5] text-[#032419] font-mono text-[8px] font-extrabold inline-flex items-center justify-center leading-none border border-[#032419]"
                      >
                        {activeFilterDrawerCount}
                      </span>
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          PERMANENT FLOATING BOTTOM-RIGHT RED QUICK LOCK ICON (DESKTOP .EXE)
          + SUBTLE EMERALD CHECKMARK BADGE FOR VERIFIED LIVE FILE HANDLE OVERWRITES
          Relocated completely out of the top header into an isolated, self-explanatory
          floating crimson liquid-glass icon in the bottom-right corner of the window.
          Click: Locks to 4-Digit Quick PIN (if lease active) or Master Password.
          Shift+Click or Right-Click: Immediate Emergency Quick-Seal (wipes PIN lease & forces Master Password).
          ===================================================================== */}
      {!isBottomBar && (
        <>
          {typeof document !== 'undefined' &&
            document.body &&
            createPortal(
              <>
                {saveUiStatus.status === 'permission-required' && (
                  <button
                    type="button"
                    data-testid="desktop-reenable-saving-badge"
                    onClick={() => {
                      console.log(
                        '[FileSync][BadgeClick] Click arrived at desktop-reenable-saving-badge button'
                      );
                      void reEnableDesktopFileSavingFromUserGesture();
                    }}
                    title={
                      saveUiStatus.error ||
                      (saveUiStatus.filename
                        ? `Click to grant write permission and save ${saveUiStatus.filename}`
                        : 'Click to grant write permission and re-enable auto-saving')
                    }
                    className="!fixed right-[5rem] bottom-[1rem] z-[2147483646] pointer-events-auto no-print inline-flex items-center gap-1.5 h-8 px-2.5 max-w-[calc(100vw-6.5rem)] whitespace-nowrap overflow-hidden rounded-[4px] border border-amber-400/70 bg-[#171104]/95 text-amber-200 text-[11px] font-semibold tracking-tight shadow-[0_6px_18px_rgba(0,0,0,0.65)] hover:border-amber-300 hover:text-amber-100 cursor-pointer"
                  >
                    <span
                      aria-hidden="true"
                      className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0 pointer-events-none"
                    />
                    <span className="whitespace-nowrap overflow-hidden text-ellipsis pointer-events-none">
                      {saveUiStatus.error &&
                      saveUiStatus.error.startsWith('Permission not granted')
                        ? saveUiStatus.error
                        : 'Click to re-enable saving'}
                    </span>
                  </button>
                )}

                {saveUiStatus.status === 'error' && (
                  <button
                    type="button"
                    data-testid="desktop-save-error-badge"
                    onClick={() => {
                      console.log(
                        '[FileSync][BadgeClick] Click arrived at desktop-save-error-badge button'
                      );
                      void reEnableDesktopFileSavingFromUserGesture();
                    }}
                    title={
                      saveUiStatus.error
                        ? `Save failed: ${saveUiStatus.error} — Click to retry`
                        : 'Save failed — Click to retry'
                    }
                    className="!fixed right-[5rem] bottom-[1rem] z-[2147483646] pointer-events-auto no-print inline-flex items-center gap-1.5 h-8 px-2.5 max-w-[calc(100vw-6.5rem)] whitespace-nowrap overflow-hidden rounded-[4px] border border-rose-500/70 bg-[#1c040b]/95 text-rose-200 text-[11px] font-semibold tracking-tight shadow-[0_6px_18px_rgba(0,0,0,0.65)] hover:border-rose-400 hover:text-rose-100 cursor-pointer"
                  >
                    <span
                      aria-hidden="true"
                      className="w-1.5 h-1.5 rounded-full bg-rose-400 shrink-0 pointer-events-none"
                    />
                    <span className="whitespace-nowrap overflow-hidden text-ellipsis pointer-events-none">
                      {saveUiStatus.error || 'Save error — Click to retry'}
                    </span>
                  </button>
                )}

                <div
                  data-testid="live-handle-save-checkmark-badge"
                  data-notification-lane="desktop-bottom-right-lane-2"
                  data-active={
                    liveHandleSavePulse &&
                    saveUiStatus.status !== 'permission-required' &&
                    saveUiStatus.status !== 'error'
                      ? 'true'
                      : 'false'
                  }
                  aria-live="polite"
                  aria-hidden={
                    !liveHandleSavePulse ||
                    saveUiStatus.status === 'permission-required' ||
                    saveUiStatus.status === 'error'
                  }
                  title={
                    liveHandleSavedFile
                      ? `Saved in place to ${liveHandleSavedFile}`
                      : 'Saved in place to active vault file'
                  }
                  className={`!fixed right-[5rem] bottom-[1.125rem] z-[2147483646] no-print pointer-events-none select-none inline-flex items-center justify-center w-7 h-7 rounded-[4px] border border-[#dceee8]/28 bg-[#051510]/95 text-[#a9f2d5] shadow-[0_6px_18px_rgba(0,0,0,0.62)] transition-[opacity,transform] duration-200 ${
                    liveHandleSavePulse &&
                    saveUiStatus.status !== 'permission-required' &&
                    saveUiStatus.status !== 'error'
                      ? 'opacity-100 scale-100'
                      : 'opacity-0 scale-95'
                  }`}
                >
                  <svg
                    viewBox="0 0 20 20"
                    fill="none"
                    aria-hidden="true"
                    className="w-3.5 h-3.5 text-[#34d399]"
                  >
                    <path
                      d="M4.5 10.5L8.25 14.25L15.75 6.25"
                      stroke="currentColor"
                      strokeWidth="2.25"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              </>,
              document.body
            )}

          <button
            type="button"
            data-testid="desktop-frame-quick-lock-btn"
            data-notification-lane="desktop-bottom-right-lane-1"
            data-floating-position="bottom-right"
            data-pin-armed={hasActivePinLease ? 'true' : 'false'}
            aria-label="Quick Lock Vault (Click to lock to PIN; Shift-click or Right-click for Emergency Seal)"
            title={
              hasActivePinLease
                ? 'Quick Lock — Click: Lock to Quick PIN · Shift+Click or Right-Click: Emergency Seal (Master Password)'
                : 'Quick Lock — Click / Shift+Click / Right-Click: Emergency Seal (Master Password)'
            }
            onClick={(e) => {
              e.stopPropagation();
              if (e.shiftKey) {
                if (onEmergencyQuickSeal) onEmergencyQuickSeal();
              } else if (onQuickLock) {
                onQuickLock();
              } else if (onEmergencyQuickSeal) {
                onEmergencyQuickSeal();
              }
            }}
            onContextMenu={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (onEmergencyQuickSeal) {
                onEmergencyQuickSeal();
              } else if (onQuickLock) {
                onQuickLock();
              }
            }}
            className="desktop-frame-quick-lock-btn faceted-btn-chamfer fixed bottom-5 right-5 z-50 no-print"
          >
            <CrimsonGlassQuickLockSvg
              className="w-5 h-5 shrink-0 pointer-events-none"
              isPinArmed={hasActivePinLease}
            />
            {hasActivePinLease && (
              <span
                aria-hidden="true"
                className="absolute top-1.5 right-1.5 w-1 h-1 rounded-full bg-[#a9f2d5] opacity-55 pointer-events-none"
              />
            )}
          </button>
        </>
      )}
    </>
  );
};
