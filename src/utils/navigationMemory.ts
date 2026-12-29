export type NavPrimaryTab =
  | 'stash'
  | 'products'
  | 'margins'
  | 'customers'
  | 'settings';

export type NavViewKind = 'dashboard' | 'detail';

export interface NavScrollSnapshot {
  workspaceScrollTop: number;
  windowScrollTop: number;
}

export interface NavigationMemoryState {
  /** Per-tab remembered open product card ID (null when tab is on its main dashboard/grid). */
  openProductByTab: Partial<Record<NavPrimaryTab, string | null>>;
  /** Per-surface remembered vertical scroll positions keyed by "tab:<page>" or "detail:<page>:<productId>". */
  scrollBySurface: Record<string, NavScrollSnapshot>;
}

export interface TabSwitchResolution {
  nextMemory: NavigationMemoryState;
  nextPage: NavPrimaryTab;
  nextView: NavViewKind;
  nextProductId: string | null;
  restoreScroll: NavScrollSnapshot;
  isNoOp: boolean;
}

export interface CloseProductResolution {
  nextMemory: NavigationMemoryState;
  nextPage: NavPrimaryTab;
  nextView: 'dashboard';
  nextProductId: null;
  restoreScroll: NavScrollSnapshot;
}

export const ZERO_SCROLL_SNAPSHOT: Readonly<NavScrollSnapshot> = Object.freeze({
  workspaceScrollTop: 0,
  windowScrollTop: 0,
});

export function createEmptyNavigationMemory(): NavigationMemoryState {
  return {
    openProductByTab: {},
    scrollBySurface: {},
  };
}

export function sanitizeScrollSnapshot(
  snapshot?: Partial<NavScrollSnapshot> | null
): NavScrollSnapshot {
  const ws = Number(snapshot?.workspaceScrollTop ?? 0);
  const win = Number(snapshot?.windowScrollTop ?? 0);
  return {
    workspaceScrollTop: Number.isFinite(ws) && ws > 0 ? Math.round(ws) : 0,
    windowScrollTop: Number.isFinite(win) && win > 0 ? Math.round(win) : 0,
  };
}

export function getNavigationSurfaceKey(
  page: NavPrimaryTab,
  view: NavViewKind,
  productId: string | null
): string {
  if (view === 'detail' && productId) {
    return `detail:${page}:${productId}`;
  }
  return `tab:${page}`;
}

export function getSavedSurfaceScrollOffset(
  memory: NavigationMemoryState,
  page: NavPrimaryTab,
  view: NavViewKind,
  productId: string | null
): NavScrollSnapshot {
  const key = getNavigationSurfaceKey(page, view, productId);
  return sanitizeScrollSnapshot(memory.scrollBySurface[key]);
}

export function recordSurfaceScrollOffset(
  memory: NavigationMemoryState,
  page: NavPrimaryTab,
  view: NavViewKind,
  productId: string | null,
  snapshot?: Partial<NavScrollSnapshot> | null
): NavigationMemoryState {
  const key = getNavigationSurfaceKey(page, view, productId);
  const clean = sanitizeScrollSnapshot(snapshot);
  const prev = memory.scrollBySurface[key];
  if (
    prev &&
    prev.workspaceScrollTop === clean.workspaceScrollTop &&
    prev.windowScrollTop === clean.windowScrollTop
  ) {
    return memory;
  }
  return {
    openProductByTab: { ...memory.openProductByTab },
    scrollBySurface: {
      ...memory.scrollBySurface,
      [key]: clean,
    },
  };
}

/**
 * Opens a product detail card on the active tab, preserving the parent tab's
 * scroll offset (or current detail scroll offset if switching directly between
 * two products) and remembering that product for the tab.
 */
export function openProductOnTab(
  memory: NavigationMemoryState,
  page: NavPrimaryTab,
  productId: string,
  options?: {
    currentView?: NavViewKind;
    currentProductId?: string | null;
    currentScroll?: Partial<NavScrollSnapshot> | null;
  }
): {
  nextMemory: NavigationMemoryState;
  restoreScroll: NavScrollSnapshot;
} {
  let nextMemory: NavigationMemoryState = {
    openProductByTab: { ...memory.openProductByTab },
    scrollBySurface: { ...memory.scrollBySurface },
  };

  if (options?.currentScroll) {
    const prevView = options.currentView ?? 'dashboard';
    const prevProdId = options.currentProductId ?? null;
    nextMemory = recordSurfaceScrollOffset(
      nextMemory,
      page,
      prevView,
      prevProdId,
      options.currentScroll
    );
  }

  nextMemory = {
    openProductByTab: {
      ...nextMemory.openProductByTab,
      [page]: productId,
    },
    scrollBySurface: nextMemory.scrollBySurface,
  };

  const restoreScroll = getSavedSurfaceScrollOffset(
    nextMemory,
    page,
    'detail',
    productId
  );

  return { nextMemory, restoreScroll };
}

/**
 * Resolves switching to `targetPage`:
 * - Captures current scroll position before leaving.
 * - Remembers any open product card on `currentPage`.
 * - If tapping the already-active tab while a product card is open:
 *   keeps the product card open (`isNoOp: true`, close strictly via Back/Escape).
 * - When switching to another tab: restores that tab's remembered open product
 *   card (if still present in `validProductIds`) and its saved scroll offset.
 */
export function resolveTabSwitchTarget(
  memory: NavigationMemoryState,
  currentPage: NavPrimaryTab,
  currentView: NavViewKind,
  currentProductId: string | null,
  targetPage: NavPrimaryTab,
  validProductIds: ReadonlySet<string> | ReadonlyArray<string>,
  currentScroll?: Partial<NavScrollSnapshot> | null
): TabSwitchResolution {
  const validSet =
    validProductIds instanceof Set
      ? validProductIds
      : new Set<string>(validProductIds);

  let nextMemory: NavigationMemoryState = {
    openProductByTab: {
      ...memory.openProductByTab,
      [currentPage]:
        currentView === 'detail' && currentProductId && validSet.has(currentProductId)
          ? currentProductId
          : null,
    },
    scrollBySurface: { ...memory.scrollBySurface },
  };

  if (currentScroll) {
    nextMemory = recordSurfaceScrollOffset(
      nextMemory,
      currentPage,
      currentView,
      currentProductId,
      currentScroll
    );
  }

  // Confirmed UX decision: tapping the active tab (including Home / crystal sigil)
  // while a product card is open MUST keep that product card open; close only via Back or Escape.
  if (targetPage === currentPage) {
    const stayDetail =
      currentView === 'detail' &&
      Boolean(currentProductId) &&
      validSet.has(currentProductId as string);
    const nextView: NavViewKind = stayDetail ? 'detail' : 'dashboard';
    const nextProductId = stayDetail ? currentProductId : null;
    return {
      nextMemory,
      nextPage: currentPage,
      nextView,
      nextProductId,
      restoreScroll: getSavedSurfaceScrollOffset(
        nextMemory,
        currentPage,
        nextView,
        nextProductId
      ),
      isNoOp: true,
    };
  }

  const rememberedProdId = nextMemory.openProductByTab[targetPage] || null;
  if (rememberedProdId && validSet.has(rememberedProdId)) {
    return {
      nextMemory,
      nextPage: targetPage,
      nextView: 'detail',
      nextProductId: rememberedProdId,
      restoreScroll: getSavedSurfaceScrollOffset(
        nextMemory,
        targetPage,
        'detail',
        rememberedProdId
      ),
      isNoOp: false,
    };
  }

  // Stale/deleted product ID on target tab — prune cleanly and land on target tab's main view
  if (rememberedProdId) {
    nextMemory = {
      openProductByTab: {
        ...nextMemory.openProductByTab,
        [targetPage]: null,
      },
      scrollBySurface: nextMemory.scrollBySurface,
    };
  }

  return {
    nextMemory,
    nextPage: targetPage,
    nextView: 'dashboard',
    nextProductId: null,
    restoreScroll: getSavedSurfaceScrollOffset(
      nextMemory,
      targetPage,
      'dashboard',
      null
    ),
    isNoOp: false,
  };
}

/**
 * Explicitly closes the open product card on `activePage` (via Back / Escape),
 * clearing its remembered detail scroll offset so a future fresh open starts at 0,
 * and returning the parent tab's saved scroll offset.
 */
export function closeOpenProductOnTab(
  memory: NavigationMemoryState,
  activePage: NavPrimaryTab,
  activeProductId: string | null
): CloseProductResolution {
  const nextScroll = { ...memory.scrollBySurface };
  if (activeProductId) {
    delete nextScroll[getNavigationSurfaceKey(activePage, 'detail', activeProductId)];
  }
  const nextMemory: NavigationMemoryState = {
    openProductByTab: {
      ...memory.openProductByTab,
      [activePage]: null,
    },
    scrollBySurface: nextScroll,
  };
  return {
    nextMemory,
    nextPage: activePage,
    nextView: 'dashboard',
    nextProductId: null,
    restoreScroll: getSavedSurfaceScrollOffset(
      nextMemory,
      activePage,
      'dashboard',
      null
    ),
  };
}

/**
 * Removes all references to a deleted product across every tab's open-card memory
 * and detail scroll cache.
 */
export function pruneDeletedProductFromNavigationMemory(
  memory: NavigationMemoryState,
  deletedProductId: string
): NavigationMemoryState {
  if (!deletedProductId) return memory;
  const nextOpen: Partial<Record<NavPrimaryTab, string | null>> = {
    ...memory.openProductByTab,
  };
  let changed = false;
  (Object.keys(nextOpen) as NavPrimaryTab[]).forEach((tab) => {
    if (nextOpen[tab] === deletedProductId) {
      nextOpen[tab] = null;
      changed = true;
    }
  });
  const suffix = `:${deletedProductId}`;
  const nextScroll: Record<string, NavScrollSnapshot> = {};
  Object.entries(memory.scrollBySurface).forEach(([key, val]) => {
    if (key.startsWith('detail:') && key.endsWith(suffix)) {
      changed = true;
      return;
    }
    nextScroll[key] = val;
  });
  if (!changed) return memory;
  return {
    openProductByTab: nextOpen,
    scrollBySurface: nextScroll,
  };
}

/**
 * Zero-trust volatile RAM scrub executed on vault lock, full seal, or window close.
 */
export function scrubNavigationMemoryOnLock(): NavigationMemoryState {
  return createEmptyNavigationMemory();
}
