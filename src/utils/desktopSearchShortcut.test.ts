import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { isSpotlightSearchShortcutEvent } from './fluentSizing.ts';

describe('Pass 85: Desktop Search Shortcut Deadlock Remediation & Cross-Platform Bridge Contracts', () => {
  it('matches Ctrl+K, Cmd+K, Alt+Space, Ctrl+Space, Alt+K, and Windows .EXE VK_F19 including e.which fallbacks', () => {
    const ctrlK = isSpotlightSearchShortcutEvent({
      ctrlKey: true,
      code: 'KeyK',
      key: 'k',
    });
    assert.equal(ctrlK.matched, true);
    assert.equal(ctrlK.shortcutKey, 'Ctrl+K');

    const cmdK = isSpotlightSearchShortcutEvent({
      metaKey: true,
      key: 'K',
      shiftKey: false,
    });
    assert.equal(cmdK.matched, true);
    assert.equal(cmdK.shortcutKey, 'Ctrl+K');

    const ctrlKWhichOnly = isSpotlightSearchShortcutEvent({
      ctrlKey: true,
      which: 75,
    });
    assert.equal(ctrlKWhichOnly.matched, true);
    assert.equal(ctrlKWhichOnly.shortcutKey, 'Ctrl+K');

    const altSpace = isSpotlightSearchShortcutEvent({
      altKey: true,
      code: 'Space',
      key: ' ',
    });
    assert.equal(altSpace.matched, true);
    assert.equal(altSpace.shortcutKey, 'Alt+Space');
    assert.equal(altSpace.isAltSpace, true);

    const altSpaceWhichOnly = isSpotlightSearchShortcutEvent({
      altKey: true,
      which: 32,
    });
    assert.equal(altSpaceWhichOnly.matched, true);
    assert.equal(altSpaceWhichOnly.shortcutKey, 'Alt+Space');

    const f19WithAltHeld = isSpotlightSearchShortcutEvent({
      code: 'F19',
      key: 'F19',
      keyCode: 130,
      altKey: true,
    });
    assert.equal(f19WithAltHeld.matched, true);
    assert.equal(f19WithAltHeld.shortcutKey, 'Alt+Space');

    const f19WhichOnly = isSpotlightSearchShortcutEvent({
      which: 130,
      altKey: true,
    });
    assert.equal(f19WhichOnly.matched, true);
    assert.equal(f19WhichOnly.shortcutKey, 'Alt+Space');

    const ctrlSpace = isSpotlightSearchShortcutEvent({
      ctrlKey: true,
      code: 'Space',
      key: ' ',
    });
    assert.equal(ctrlSpace.matched, true);
    assert.equal(ctrlSpace.shortcutKey, 'Ctrl+Space');

    const altK = isSpotlightSearchShortcutEvent({
      altKey: true,
      code: 'KeyK',
      key: 'k',
    });
    assert.equal(altK.matched, true);
    assert.equal(altK.shortcutKey, 'Alt+K');

    const plainK = isSpotlightSearchShortcutEvent({
      code: 'KeyK',
      key: 'k',
    });
    assert.equal(plainK.matched, false);
  });

  it('prevents scope-chip shortcut deadlock and focus theft in Navbar.tsx', () => {
    const navbarSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/Navbar.tsx'),
      'utf-8'
    );

    assert.ok(
      navbarSrc.includes('const onSelectSearchScopeRef = useRef(onSelectSearchScope);'),
      'Navbar must track onSelectSearchScopeRef so closeDesktopSpotlightSearch always clears held scope filters'
    );
    assert.ok(
      navbarSrc.includes("onSelectSearchScopeRef.current('ALL');") &&
        navbarSrc.includes('activeTaxonomyCountRef.current = 0;'),
      'closeDesktopSpotlightSearch must synchronously reset activeSearchScope to ALL and clear activeTaxonomyCountRef to prevent permanent shortcut deadlock'
    );
    assert.ok(
      navbarSrc.includes('if (!searchQuery.trim() && activeFilterDrawerCount === 0)'),
      'Uncommitted filter reconciliation must track activeFilterDrawerCount (including scope chips)'
    );
    assert.ok(
      navbarSrc.includes('now - lastShortcutToggleTsRef.current < 260'),
      'native-win32-hook deduplication window must stay tight (260ms) so rapid open/close toggles are never swallowed'
    );
    assert.ok(
      /data-testid=\{`dynamic-search-scope-\$\{chip\.id\}`\}[\s\S]{0,120}onMouseDown=\{\(e\) => e\.preventDefault\(\)\}/.test(
        navbarSrc
      ),
      'Clicking scope chips inside the search filter tray must preserve keyboard focus on the search input'
    );
  });

  it('keeps Web index.html and Windows .EXE VK_F19 hardware scancode & lockKeys synchronized', () => {
    const indexHtmlSrc = fs.readFileSync(
      path.join(process.cwd(), 'index.html'),
      'utf-8'
    );
    const buildExeSrc = fs.readFileSync(
      path.join(process.cwd(), 'scripts/build_windows_exe.mjs'),
      'utf-8'
    );
    const cssSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/index.css'),
      'utf-8'
    );

    assert.ok(
      indexHtmlSrc.includes('e.which === 130') &&
        indexHtmlSrc.includes('e.which === 75') &&
        indexHtmlSrc.includes('e.which === 32'),
      'index.html early-capture script must include e.which fallbacks for F19, K, and Space'
    );
    assert.ok(
      buildExeSrc.includes('e.which === 130') &&
        buildExeSrc.includes('lockKeys(ev && ev.target);') &&
        buildExeSrc.includes('emit(0xb9, 0x82, 0x00, 0x00, 0x00); // mov ecx, 0x82 (VK_F19)') &&
        buildExeSrc.includes('emit(0xba, 0x6a, 0x00, 0x00, 0x00); // mov edx, 0x6a (PS/2 Set-1 / HID F19 scancode)'),
      'Windows .EXE bundle must wire lockKeys on pointerdown and emit VK_F19 with hardware scancode 0x6A'
    );
    assert.equal(
      (cssSrc.match(/will-change:/g) || []).length,
      4,
      'src/index.css must maintain strictly 4 will-change declarations'
    );
    assert.equal(
      (cssSrc.match(/inset 0 1px 0/g) || []).length,
      0,
      'src/index.css must maintain 0 inset 0 1px 0 bevels'
    );
    assert.equal(
      (cssSrc.match(/cubic-bezier\(0\.16,\s*1,\s*0\.3,\s*1\)/g) || []).length,
      0,
      'src/index.css must maintain 0 cubic-bezier(0.16, 1, 0.3, 1) curves'
    );
  });
});
