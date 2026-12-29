import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { computeDynamicStrainLabelMetrics } from './fluentSizing.ts';
import {
  FROSTED_SHIFT_DURATION_MS,
  FROSTED_SHIFT_EASING,
  MATRIX_ANALOG_FLASH_COLOR,
  MATRIX_ANALOG_PRE_COLOR,
  MATRIX_ANALOG_PRE_OPACITY,
  MATRIX_ENTRY_DURATION_MS,
  MATRIX_ENTRY_SETTLE_DELAY_MS,
  MATRIX_HOVER_DURATION_MS,
  scrambleMatrixDigits,
} from '../components/MatrixNumber.tsx';

const ROOT = process.cwd();

test('Pass 77: package.json bundles DM Sans & Azeret Mono variable fonts and prunes all legacy fonts', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as {
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
  };
  const allDeps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
  assert.ok(allDeps['@fontsource-variable/dm-sans'], 'must depend on @fontsource-variable/dm-sans');
  assert.ok(allDeps['@fontsource-variable/azeret-mono'], 'must depend on @fontsource-variable/azeret-mono');

  const prunedPackages = [
    '@fontsource-variable/exo-2',
    '@fontsource-variable/urbanist',
    '@fontsource-variable/jetbrains-mono',
    '@fontsource-variable/outfit',
    '@fontsource-variable/plus-jakarta-sans',
    '@fontsource-variable/doto',
    '@fontsource/tiny5',
  ];
  for (const dep of prunedPackages) {
    assert.equal(allDeps[dep], undefined, `pruned legacy/excluded font package ${dep} must not be present`);
  }
});

test('Pass 77: src/index.css locks pure two-voice DM Sans (opsz) + Azeret Mono tokens, 500/400 weights, zero legacy fonts, and strictly 4 will-change rules', () => {
  const css = fs.readFileSync(path.join(ROOT, 'src/index.css'), 'utf8');
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

  assert.match(css, /font-family:\s*"DM Sans Variable"/, 'DM Sans Variable @font-face must be declared');
  assert.match(css, /dm-sans-latin-opsz-normal\.woff2/, 'DM Sans Variable must load local opsz woff2 binary');
  assert.match(css, /font-family:\s*"Azeret Mono Variable"/, 'Azeret Mono Variable @font-face must be declared');
  assert.match(css, /azeret-mono-latin-wght-normal\.woff2/, 'Azeret Mono Variable must load local woff2 binary');
  assert.match(css, /--font-display:\s*"DM Sans Variable",\s*"DM Sans",[^;]*sans-serif;/);
  assert.match(css, /--font-sans:\s*"DM Sans Variable",\s*"DM Sans",[^;]*sans-serif;/);
  assert.match(css, /--font-mono:\s*"Azeret Mono Variable",\s*"Azeret Mono",[^;]*monospace;/);
  assert.match(css, /font-optical-sizing:\s*auto;/);
  assert.match(css, /letter-spacing:\s*0\.001em;/);
  assert.match(css, /line-height:\s*1\.52;/);
  assert.match(css, /@keyframes qvault-frosted-fade-shift-in/);

  const forbidden = [
    'Exo 2',
    'Urbanist',
    'JetBrains Mono',
    'Outfit',
    'Plus Jakarta Sans',
    'Baserona',
    'Aresink',
    'Doto',
    'Tiny5',
    'fonts.googleapis.com',
    'fonts.gstatic.com',
  ];
  for (const token of forbidden) {
    assert.equal(css.includes(token), false, `src/index.css must not reference ${token}`);
    assert.equal(html.includes(token), false, `index.html must not reference ${token}`);
  }

  const willChangeMatches = css.match(/will-change\s*:/g) || [];
  assert.equal(willChangeMatches.length, 4, `src/index.css must maintain strictly 4 will-change declarations (found ${willChangeMatches.length})`);
  assert.equal(css.includes('inset 0 1px 0'), false, 'src/index.css must contain zero inset 0 1px 0 bevels');
});

test('Pass 77: MatrixNumber & hx-lagless-pwa-engine implement zero-scramble GPU Frosted Fade Shift-In with zero hover triggers', () => {
  assert.equal(FROSTED_SHIFT_DURATION_MS, 200);
  assert.equal(MATRIX_ENTRY_DURATION_MS, 200);
  assert.equal(MATRIX_HOVER_DURATION_MS, 0);
  assert.equal(MATRIX_ENTRY_SETTLE_DELAY_MS, 0);
  assert.equal(MATRIX_ANALOG_PRE_COLOR, '#d4e4de');
  assert.equal(MATRIX_ANALOG_FLASH_COLOR, '#f2f8f6');
  assert.equal(MATRIX_ANALOG_PRE_OPACITY, '0.45');
  assert.equal(FROSTED_SHIFT_EASING, 'cubic-bezier(0.22, 1, 0.36, 1)');

  // scrambleMatrixDigits must never mutate or randomly scramble numerals
  assert.equal(scrambleMatrixDigits('$1,482.50', 0.1, 3), '$1,482.50');
  assert.equal(scrambleMatrixDigits('98.4%', 0.5, 7), '98.4%');
  assert.equal(scrambleMatrixDigits('#01', 0, 0), '#01');

  const matrixSrc = fs.readFileSync(path.join(ROOT, 'src/components/MatrixNumber.tsx'), 'utf8');
  assert.equal(matrixSrc.includes('onPointerEnter'), false, 'MatrixNumber must not trigger on pointer hover');
  assert.equal(matrixSrc.includes("addEventListener('pointerenter'"), false, 'MatrixNumber must not attach card hover listener');
  assert.equal(matrixSrc.includes('ANALOG_MATRIX_GLYPHS'), false, 'MatrixNumber must not contain scramble glyph pools');
  assert.match(matrixSrc, /data-matrix-motion="frosted-fade-shift-in"/);
  assert.match(matrixSrc, /data-matrix-hover-enabled="false"/);
  assert.match(matrixSrc, /data-unlock-transitioning/);
  assert.match(matrixSrc, /isTouchScrollYielding/);
  assert.match(matrixSrc, /prefersReducedMotion/);

  const engineSrc = fs.readFileSync(path.join(ROOT, 'src/lib/hx-lagless-pwa-engine.ts'), 'utf8');
  assert.equal(engineSrc.includes('SCRAMBLE_GLYPHS'), false, 'hx-lagless-pwa-engine must retire SCRAMBLE_GLYPHS');
  assert.match(engineSrc, /translate3d\(0,\s*3px,\s*0\)/);
});

test('Pass 77: computeDynamicStrainLabelMetrics calibrates DM Sans optical widths with 13.5px->9.5px zero-ellipsis wrapping', () => {
  const shortDesktop = computeDynamicStrainLabelMetrics('Gelato 41', 'detail-card', 340);
  const mediumDesktop = computeDynamicStrainLabelMetrics('Strawberry Banana Sherbet', 'detail-card', 260);
  const longNarrow = computeDynamicStrainLabelMetrics(
    'Supercalifragilistic Blueberry Zkittlez Live Rosin Reserve',
    'filter-pill',
    180
  );

  assert.equal(shortDesktop.zeroEllipsis, true);
  assert.equal(mediumDesktop.zeroEllipsis, true);
  assert.equal(longNarrow.zeroEllipsis, true);
  assert.ok(shortDesktop.fontSizePx <= 13.5 && shortDesktop.fontSizePx >= 12.5);
  assert.ok(longNarrow.fontSizePx >= 9.5 && longNarrow.fontSizePx < shortDesktop.fontSizePx);
  assert.ok(shortDesktop.letterSpacingEm >= 0 && shortDesktop.letterSpacingEm <= 0.002);
  assert.ok(longNarrow.letterSpacingEm >= -0.006);
});

test('Pass 77: Native Android bundles valid variable DM Sans (opsz+wght) & Azeret Mono (wght) TTFs wired via FontVariation.Settings', () => {
  const dmSansPath = path.join(ROOT, 'android/app/src/main/res/font/dm_sans_variable.ttf');
  const azeretPath = path.join(ROOT, 'android/app/src/main/res/font/azeret_mono_variable.ttf');

  for (const [label, fp, mustHaveOpsz] of [
    ['dm_sans_variable.ttf', dmSansPath, true],
    ['azeret_mono_variable.ttf', azeretPath, false],
  ] as const) {
    assert.ok(fs.existsSync(fp), `${label} must exist in android res/font/`);
    const buf = fs.readFileSync(fp);
    assert.ok(buf.length > 50_000, `${label} must be a complete variable TrueType font`);
    // TrueType sfnt version 0x00010000
    assert.equal(buf.readUInt32BE(0), 0x00010000, `${label} must have valid TrueType sfnt header`);
    assert.ok(buf.includes(Buffer.from('fvar', 'ascii')), `${label} must contain variable fvar table`);
    assert.ok(buf.includes(Buffer.from('wght', 'ascii')), `${label} must support wght axis`);
    if (mustHaveOpsz) {
      assert.ok(buf.includes(Buffer.from('opsz', 'ascii')), `${label} must support opsz axis`);
    }
  }

  const themeKt = fs.readFileSync(
    path.join(ROOT, 'android/app/src/main/java/com/rescriptinghouse/apothecary/ui/EmeraldLiquidGlassTheme.kt'),
    'utf8'
  );
  assert.match(themeKt, /R\.font\.dm_sans_variable/);
  assert.match(themeKt, /R\.font\.azeret_mono_variable/);
  assert.match(themeKt, /FontVariation\.Settings\(/);
  assert.match(themeKt, /FontVariation\.opticalSizing\(/);
  assert.match(themeKt, /FontVariation\.weight\(500\)/);
  assert.match(themeKt, /FontVariation\.weight\(400\)/);
  assert.match(themeKt, /typography\s*=\s*QVaultTypography/);
  assert.match(themeKt, /fun FrostedFadeShiftInNumber\(/);
  assert.match(themeKt, /fontFeatureSettings\s*=\s*"tnum"/);

  const mainKt = fs.readFileSync(
    path.join(ROOT, 'android/app/src/main/java/com/rescriptinghouse/apothecary/MainActivity.kt'),
    'utf8'
  );
  assert.equal(mainKt.includes('FontFamily.Monospace'), false, 'MainActivity.kt must use AzeretMonoFontFamily instead of FontFamily.Monospace');
  assert.equal(mainKt.includes('FontFamily.SansSerif'), false, 'MainActivity.kt must use DmSansFontFamily instead of FontFamily.SansSerif');
});

test('Pass 77: Offline HTML export, Windows EXE builder, and Android APK builder eliminate all pruned legacy font references', () => {
  const htmlExport = fs.readFileSync(path.join(ROOT, 'src/utils/htmlExport.ts'), 'utf8');
  const winBuilder = fs.readFileSync(path.join(ROOT, 'scripts/build_windows_exe.mjs'), 'utf8');
  const apkBuilder = fs.readFileSync(path.join(ROOT, 'scripts/build_android_apk.sh'), 'utf8');

  assert.match(htmlExport, /DM Sans Variable/);
  assert.match(htmlExport, /Azeret Mono Variable/);
  assert.equal(htmlExport.includes('ARESINK'), false);
  assert.equal(htmlExport.includes('Exo 2'), false);
  assert.equal(htmlExport.includes('JetBrains Mono'), false);

  assert.equal(winBuilder.includes('Baserona_4fe29f65.css'), false, 'Windows EXE builder must not read pruned Baserona CSS');
  assert.equal(apkBuilder.includes('Baserona_4fe29f65.css'), false, 'Android APK builder must not keep pruned Baserona CSS');
  assert.equal(fs.existsSync(path.join(ROOT, 'public/assets/aistudio/Baserona_4fe29f65.css')), false);
  assert.equal(fs.existsSync(path.join(ROOT, 'src/utils/aresinkFont.ts')), false);
});
