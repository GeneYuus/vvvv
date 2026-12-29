import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createEmptyNavigationMemory,
  getNavigationSurfaceKey,
  openProductOnTab,
  resolveTabSwitchTarget,
  closeOpenProductOnTab,
  pruneDeletedProductFromNavigationMemory,
  recordSurfaceScrollOffset,
  scrubNavigationMemoryOnLock,
} from './navigationMemory';

const VALID_IDS = new Set(['prod-home-a', 'prod-catalog-b', 'prod-margins-c']);

test('Homepage open product card stays open across tab switches with scroll offsets preserved', () => {
  let mem = createEmptyNavigationMemory();

  // 1. User scrolls Home to y=340 and opens Product A
  const openHome = openProductOnTab(mem, 'stash', 'prod-home-a', {
    currentView: 'dashboard',
    currentProductId: null,
    currentScroll: { workspaceScrollTop: 340, windowScrollTop: 340 },
  });
  mem = openHome.nextMemory;
  assert.deepEqual(openHome.restoreScroll, { workspaceScrollTop: 0, windowScrollTop: 0 });
  assert.equal(mem.openProductByTab.stash, 'prod-home-a');

  // 2. User scrolls inside Product A to y=215, then switches to Buyers tab
  const toBuyers = resolveTabSwitchTarget(
    mem,
    'stash',
    'detail',
    'prod-home-a',
    'customers',
    VALID_IDS,
    { workspaceScrollTop: 215, windowScrollTop: 215 }
  );
  mem = toBuyers.nextMemory;
  assert.equal(toBuyers.isNoOp, false);
  assert.equal(toBuyers.nextPage, 'customers');
  assert.equal(toBuyers.nextView, 'dashboard');
  assert.equal(toBuyers.nextProductId, null);
  assert.deepEqual(toBuyers.restoreScroll, { workspaceScrollTop: 0, windowScrollTop: 0 });

  // 3. User scrolls Buyers to y=480, then returns to Home
  const backToHome = resolveTabSwitchTarget(
    mem,
    'customers',
    'dashboard',
    null,
    'stash',
    VALID_IDS,
    { workspaceScrollTop: 480, windowScrollTop: 480 }
  );
  mem = backToHome.nextMemory;
  assert.equal(backToHome.isNoOp, false);
  assert.equal(backToHome.nextPage, 'stash');
  assert.equal(backToHome.nextView, 'detail');
  assert.equal(backToHome.nextProductId, 'prod-home-a');
  assert.deepEqual(backToHome.restoreScroll, { workspaceScrollTop: 215, windowScrollTop: 215 });

  // 4. Tapping Home a second time keeps Product A open (close only via Back or Escape)
  const tapHomeAgain = resolveTabSwitchTarget(
    mem,
    'stash',
    'detail',
    'prod-home-a',
    'stash',
    VALID_IDS,
    { workspaceScrollTop: 260, windowScrollTop: 260 }
  );
  mem = tapHomeAgain.nextMemory;
  assert.equal(tapHomeAgain.isNoOp, true);
  assert.equal(tapHomeAgain.nextView, 'detail');
  assert.equal(tapHomeAgain.nextProductId, 'prod-home-a');

  // 5. Explicit Back / Escape closes Product A and restores Home grid scroll offset (340)
  const closed = closeOpenProductOnTab(mem, 'stash', 'prod-home-a');
  mem = closed.nextMemory;
  assert.equal(closed.nextPage, 'stash');
  assert.equal(closed.nextView, 'dashboard');
  assert.equal(closed.nextProductId, null);
  assert.deepEqual(closed.restoreScroll, { workspaceScrollTop: 340, windowScrollTop: 340 });
  assert.equal(mem.openProductByTab.stash, null);

  // 6. Switching back to Buyers restores Buyers scroll offset (480)
  const returnBuyers = resolveTabSwitchTarget(
    mem,
    'stash',
    'dashboard',
    null,
    'customers',
    VALID_IDS,
    { workspaceScrollTop: 340, windowScrollTop: 340 }
  );
  assert.equal(returnBuyers.nextView, 'dashboard');
  assert.deepEqual(returnBuyers.restoreScroll, { workspaceScrollTop: 480, windowScrollTop: 480 });
});

test('Independent open product cards remembered simultaneously on Home and Products tabs', () => {
  let mem = createEmptyNavigationMemory();

  // Open Product A on Home
  mem = openProductOnTab(mem, 'stash', 'prod-home-a', {
    currentView: 'dashboard',
    currentScroll: { workspaceScrollTop: 120, windowScrollTop: 0 },
  }).nextMemory;

  // Switch to Products (while Product A scrolled to 95)
  let sw = resolveTabSwitchTarget(
    mem,
    'stash',
    'detail',
    'prod-home-a',
    'products',
    VALID_IDS,
    { workspaceScrollTop: 95, windowScrollTop: 0 }
  );
  mem = sw.nextMemory;
  assert.equal(sw.nextPage, 'products');
  assert.equal(sw.nextView, 'dashboard');

  // Scroll Products to 510 and open Product B
  mem = openProductOnTab(mem, 'products', 'prod-catalog-b', {
    currentView: 'dashboard',
    currentScroll: { workspaceScrollTop: 510, windowScrollTop: 0 },
  }).nextMemory;

  // Switch back to Home (while Product B scrolled to 180)
  sw = resolveTabSwitchTarget(
    mem,
    'products',
    'detail',
    'prod-catalog-b',
    'stash',
    VALID_IDS,
    { workspaceScrollTop: 180, windowScrollTop: 0 }
  );
  mem = sw.nextMemory;
  assert.equal(sw.nextView, 'detail');
  assert.equal(sw.nextProductId, 'prod-home-a');
  assert.deepEqual(sw.restoreScroll, { workspaceScrollTop: 95, windowScrollTop: 0 });

  // Switch back to Products -> Product B still open at 180
  sw = resolveTabSwitchTarget(
    mem,
    'stash',
    'detail',
    'prod-home-a',
    'products',
    VALID_IDS,
    { workspaceScrollTop: 110, windowScrollTop: 0 }
  );
  mem = sw.nextMemory;
  assert.equal(sw.nextView, 'detail');
  assert.equal(sw.nextProductId, 'prod-catalog-b');
  assert.deepEqual(sw.restoreScroll, { workspaceScrollTop: 180, windowScrollTop: 0 });

  // Closing Product B on Products returns to Products scroll 510 without closing Home's Product A
  const closedProd = closeOpenProductOnTab(mem, 'products', 'prod-catalog-b');
  mem = closedProd.nextMemory;
  assert.deepEqual(closedProd.restoreScroll, { workspaceScrollTop: 510, windowScrollTop: 0 });
  assert.equal(mem.openProductByTab.stash, 'prod-home-a');
  assert.equal(mem.openProductByTab.products, null);
});

test('Deleted product pruning and volatile RAM lock scrub clear stale open-card state safely', () => {
  let mem = createEmptyNavigationMemory();
  mem = openProductOnTab(mem, 'stash', 'prod-home-a', {
    currentScroll: { workspaceScrollTop: 200, windowScrollTop: 200 },
  }).nextMemory;
  mem = recordSurfaceScrollOffset(mem, 'stash', 'detail', 'prod-home-a', {
    workspaceScrollTop: 150,
    windowScrollTop: 150,
  });

  const pruned = pruneDeletedProductFromNavigationMemory(mem, 'prod-home-a');
  assert.equal(pruned.openProductByTab.stash, null);
  assert.equal(
    pruned.scrollBySurface[getNavigationSurfaceKey('stash', 'detail', 'prod-home-a')],
    undefined
  );
  assert.deepEqual(
    pruned.scrollBySurface[getNavigationSurfaceKey('stash', 'dashboard', null)],
    { workspaceScrollTop: 200, windowScrollTop: 200 }
  );

  // Even without explicit prune, resolveTabSwitchTarget validates against validProductIds
  const swMissing = resolveTabSwitchTarget(
    mem,
    'customers',
    'dashboard',
    null,
    'stash',
    new Set(['prod-catalog-b']),
    { workspaceScrollTop: 50, windowScrollTop: 50 }
  );
  assert.equal(swMissing.nextView, 'dashboard');
  assert.equal(swMissing.nextProductId, null);
  assert.deepEqual(swMissing.restoreScroll, { workspaceScrollTop: 200, windowScrollTop: 200 });

  // Vault lock deterministic scrub
  const scrubbed = scrubNavigationMemoryOnLock();
  assert.deepEqual(scrubbed.openProductByTab, {});
  assert.deepEqual(scrubbed.scrollBySurface, {});
});
