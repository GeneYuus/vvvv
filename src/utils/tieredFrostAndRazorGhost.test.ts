import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const readText = (relPath: string): string =>
  fs.readFileSync(path.join(root, relPath), 'utf8');

test('Pass 82 CSS budget: strictly 4 will-change declarations, zero inset 0 1px 0 bevels, zero 0.16 easing curves', () => {
  const css = readText('src/index.css');
  const willChangeMatches = css.match(/will-change\s*:/g) ?? [];
  assert.equal(
    willChangeMatches.length,
    4,
    `Expected strictly 4 will-change declarations in src/index.css, found ${willChangeMatches.length}`
  );
  assert.equal(
    /inset\s+0\s+1px\s+0/.test(css),
    false,
    'src/index.css must contain zero inset 0 1px 0 bevel highlights'
  );
  assert.equal(
    /cubic-bezier\(\s*0\.16\s*,\s*1\s*,\s*0\.3\s*,\s*1\s*\)/.test(css),
    false,
    'src/index.css must contain zero cubic-bezier(0.16, 1, 0.3, 1) easing curves'
  );
});

test('Pass 82 Desktop 4/6/10px cascade, Tiered Modern Liquid Frost, and mineral sage-silver tokens', () => {
  const css = readText('src/index.css');
  const navbar = readText('src/components/Navbar.tsx');
  const catalog = readText('src/components/AllProductsView.tsx');

  // Mineral sage-silver & Tiered Modern Liquid Frost tokens
  assert.match(css, /--qvault-mineral-secondary:\s*#b9cfc5/);
  assert.match(css, /--qvault-mineral-muted:\s*#9eb6ab/);
  assert.match(css, /--qvault-mineral-hairline:\s*rgba\(185,\s*207,\s*197,\s*0\.22\)/);
  assert.match(css, /--qvault-frost-card-filter:\s*blur\(18px\)\s*saturate\(155%\)/);
  assert.match(css, /--qvault-frost-elevated-filter:\s*blur\(40px\)\s*saturate\(200%\)/);

  // Left Island Rail 10px + clip-path round 10px + constant blur(40px) saturate(200%) + 6px active lens + 4px tooltips/Expand
  assert.match(
    css,
    /\.qvault-sidebar-floating-drawer-backdrop\s*\{[\s\S]*?border-radius:\s*10px;[\s\S]*?backdrop-filter:\s*blur\(40px\)\s*saturate\(200%\);[\s\S]*?clip-path:\s*inset\(0 var\(--qvault-island-clip-right,\s*168px\) 0 0 round 10px\);/
  );
  assert.match(
    css,
    /\.qvault-sidebar-selection-lens\s*\{[\s\S]*?border-radius:\s*6px;/
  );
  assert.match(
    css,
    /\.qvault-sidebar-collapsed-tooltip\s*\{[\s\S]*?border-radius:\s*4px !important;/
  );
  assert.match(
    css,
    /\.qvault-sidebar-sigil-expand-float\s*\{[\s\S]*?border-radius:\s*4px !important;/
  );
  assert.match(navbar, /data-sidebar-hover-radius="4px"/);

  // Top Search Capsule & Portaled Tools Dropdown = 10px + constant blur(40px) saturate(200%)
  assert.match(
    css,
    /\.floating-liquid-search-layer\s*\{[\s\S]*?border-radius:\s*10px !important;[\s\S]*?backdrop-filter:\s*blur\(40px\)\s*saturate\(200%\) !important;/
  );
  assert.match(catalog, /hx-frosted-veil-menu w-56 rounded-\[10px\]/);

  // Desktop Razor Ghost Quiet Frosted Lift tokens
  assert.match(css, /--qvault-razor-rim-hover:\s*rgba\(169,\s*242,\s*213,\s*0\.55\)/);
  assert.match(css, /--qvault-razor-wash-hover:\s*rgba\(169,\s*242,\s*213,\s*0\.08\)/);
});

test('Pass 82 Sleek 4px optically centered Unlock button across CSS & VaultLockGateModal', () => {
  const css = readText('src/index.css');
  const modal = readText('src/components/VaultLockGateModal.tsx');

  // CSS contract: 4px radius (no 9999px pill), sleek 38px desktop height, 44px mobile touch height, leading-none & 0em tracking
  const unlockBlockStart = css.indexOf('/* Pass 82 — Sleek 4px Optically Centered Flat Frosted Emerald "Unlock" Button');
  assert.ok(unlockBlockStart >= 0, 'Pass 82 Unlock button CSS block must exist');
  const unlockSlice = css.slice(unlockBlockStart, unlockBlockStart + 3200);
  assert.match(unlockSlice, /border-radius:\s*4px !important;/);
  assert.equal(/border-radius:\s*9999px/.test(unlockSlice), false, 'Unlock button must not use 9999px pill radius');
  assert.match(unlockSlice, /height:\s*38px !important;/);
  assert.match(unlockSlice, /height:\s*44px !important;/);
  assert.match(unlockSlice, /line-height:\s*1 !important;/);
  assert.match(unlockSlice, /letter-spacing:\s*0em !important;/);
  assert.match(unlockSlice, /font-weight:\s*500 !important;/);

  // Modal JSX contract: zero phantom renderCrystallineFrostRim inside unlock buttons, leading-none + tracking-[0em], uncontrolled refs preserved
  assert.equal(
    modal.includes("renderCrystallineFrostRim('unlock-btn')"),
    false,
    'Unlock submit buttons must not contain phantom renderCrystallineFrostRim children'
  );
  assert.match(modal, /qvault-unlock-btn-label inline-flex items-center justify-center text-center font-sans text-\[13px\] font-medium leading-none tracking-\[0em\]/);
  assert.match(modal, /ref=\{passwordInputRef\}/);
  assert.match(modal, /ref=\{pinInputRef\}/);
});

test('Pass 82 Mobile/Android untouched container & pinned bottom nav boundary + 4.dp Luminous Outdoor-Ready Razor Ghost parity', () => {
  const css = readText('src/index.css');
  const themeKt = readText('android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt');
  const mainKt = readText('android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt');

  // Mobile/Android web CSS keeps 1.5px untouched container/modal radii & backdrop-filter: none while buttons sharpen to 4px
  assert.match(css, /\.theme-android-m3 \.faceted-modal-surface:not\(\[data-login-portal-root="true"\]\)[\s\S]*?border-radius:\s*1\.5px !important;[\s\S]*?backdrop-filter:\s*none !important;/);
  assert.match(css, /\.theme-android-m3 \.qvault-card-action-btn:not\(\[data-action-tone\]\)[\s\S]*?border-radius:\s*4px !important;[\s\S]*?border:\s*0\.85px solid/);

  // Native Kotlin Android tokens + 4.dp buttons + sleek 4.dp Unlock + untouched pinned bottom bar spring
  assert.match(themeKt, /val MineralSageSecondary = Color\(0xFFB9CFC5\)/);
  assert.match(themeKt, /val MineralSageMuted = Color\(0xFF9EB6AB\)/);
  assert.match(themeKt, /val MineralHairline = Color\(0x38B9CFC5\)/);
  assert.match(themeKt, /fun EmeraldLiquidGlassButton\([\s\S]*?cornerRadius: Dp = 4\.dp[\s\S]*?RoundedCornerShape\(resolvedCorner\)/);
  assert.match(themeKt, /fun EmeraldLiquidGlassSecondaryButton\([\s\S]*?cornerRadius: Dp = 4\.dp[\s\S]*?RoundedCornerShape\(resolvedCorner\)/);
  assert.match(themeKt, /420f/);
  assert.match(themeKt, /41f/);

  // MainActivity Unlock buttons use 4.dp, FontWeight.Medium, 0.sp neutral tracking, TextAlign.Center
  const unlockCornerMatches = mainKt.match(/cornerRadius = 4\.dp/g) ?? [];
  assert.ok(unlockCornerMatches.length >= 2, 'Both Quick PIN and Master Password Android Unlock buttons must use cornerRadius = 4.dp');
  assert.match(mainKt, /text = "Unlock"[\s\S]*?fontWeight = FontWeight\.Medium[\s\S]*?letterSpacing = 0\.sp[\s\S]*?textAlign = TextAlign\.Center/);
});
