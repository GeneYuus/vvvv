import type {
  Product,
  DosageLog,
  CategoryDefinition,
} from '../types.ts';
import {
  computeProductPricingMath,
  isProductReserved,
  isProductPersonal,
} from './apothecaryStore.ts';
import {
  SIGIL_LOOP_FACET_PATH,
  SIGIL_INNER_APEX_FACET_PATH,
  SIGIL_LEFT_WING_FACET_PATH,
  SIGIL_RIGHT_WING_FACET_PATH,
  SIGIL_LINE_NETWORK_PATH,
  SIGIL_SPECULAR_RIBS_PATH,
} from './geometricSigilGeometry.ts';

export type PdfColorMode = 'dark' | 'light';
export type PdfRenderDpi = number;
export type PdfPaperSize = 'letter' | 'a4' | 'legal' | 'tabloid';
export type PdfDpiMode = 'auto' | 'manual';

export const LIGHT_THEME_PRINT_MEDIA_CSS =
  '@media print { background: white !important; color: black !important; }';

export interface PaperSizeSpec {
  id: PdfPaperSize;
  label: string;
  shortLabel: string;
  widthIn: number;
  heightIn: number;
  widthPt: number;
  heightPt: number;
}

export const PAPER_SIZE_SPECS: Record<PdfPaperSize, PaperSizeSpec> = {
  letter: {
    id: 'letter',
    label: 'US Letter (8.5 × 11 in)',
    shortLabel: 'Letter · 8.5×11"',
    widthIn: 8.5,
    heightIn: 11.0,
    widthPt: 612.0,
    heightPt: 792.0,
  },
  a4: {
    id: 'a4',
    label: 'ISO A4 (210 × 297 mm)',
    shortLabel: 'A4 · 210×297mm',
    widthIn: 8.2677,
    heightIn: 11.6929,
    widthPt: 595.28,
    heightPt: 841.89,
  },
  legal: {
    id: 'legal',
    label: 'US Legal (8.5 × 14 in)',
    shortLabel: 'Legal · 8.5×14"',
    widthIn: 8.5,
    heightIn: 14.0,
    widthPt: 612.0,
    heightPt: 1008.0,
  },
  tabloid: {
    id: 'tabloid',
    label: 'Tabloid / Ledger (11 × 17 in)',
    shortLabel: 'Tabloid · 11×17"',
    widthIn: 11.0,
    heightIn: 17.0,
    widthPt: 792.0,
    heightPt: 1224.0,
  },
};

export interface DynamicDpiResult {
  computedDpi: number;
  paperSize: PdfPaperSize;
  paperLabel: string;
  paperWidthIn: number;
  paperHeightIn: number;
  paperWidthPt: number;
  paperHeightPt: number;
  displayDpr: number;
  screenWidthPx: number;
  screenHeightPx: number;
  physicalScreenResolution: string;
  strokeScaleFactor: number;
  formulaSummary: string;
}

/**
 * Programmatically calculates the optimal dynamic DPI export setting based on
 * the target paper size's physical dimensions and the active display resolution.
 */
export function calculateDynamicExportDpi(
  paperSize: PdfPaperSize = 'letter',
  displayDpr?: number,
  screenWidthPx?: number,
  screenHeightPx?: number
): DynamicDpiResult {
  const spec = PAPER_SIZE_SPECS[paperSize] || PAPER_SIZE_SPECS.letter;

  const resolvedDpr =
    typeof displayDpr === 'number' && displayDpr > 0
      ? displayDpr
      : typeof window !== 'undefined' && window.devicePixelRatio
      ? window.devicePixelRatio
      : 1.0;

  const resolvedScreenW =
    typeof screenWidthPx === 'number' && screenWidthPx > 0
      ? screenWidthPx
      : typeof window !== 'undefined' && window.screen?.width
      ? window.screen.width
      : 1920;

  const resolvedScreenH =
    typeof screenHeightPx === 'number' && screenHeightPx > 0
      ? screenHeightPx
      : typeof window !== 'undefined' && window.screen?.height
      ? window.screen.height
      : 1080;

  // 1. Base print DPI derived from target paper physical area relative to standard US Letter (93.5 sq in)
  const letterAreaSqIn = 8.5 * 11.0;
  const targetAreaSqIn = spec.widthIn * spec.heightIn;
  const paperGeometryFactor = Math.sqrt(targetAreaSqIn / letterAreaSqIn);
  const basePaperDpi = 300 * paperGeometryFactor;

  // 2. Display resolution & pixel density factor (physical pixels vs 1080p reference)
  const physicalW = Math.round(resolvedScreenW * resolvedDpr);
  const physicalH = Math.round(resolvedScreenH * resolvedDpr);
  const physicalDiagonal = Math.hypot(physicalW, physicalH);
  const reference1080pDiagonal = Math.hypot(1920, 1080);

  const displayResolutionFactor = Math.pow(
    Math.max(0.85, physicalDiagonal / reference1080pDiagonal),
    0.32
  );
  const dprFactor = Math.pow(Math.max(1.0, resolvedDpr), 0.38);

  // 3. Combine paper geometry and display resolution into quantized 25-DPI steps (150..1200 DPI)
  const rawDpi = basePaperDpi * displayResolutionFactor * dprFactor;
  const computedDpi = Math.max(
    150,
    Math.min(1200, Math.round(rawDpi / 25) * 25)
  );

  // 4. Calibrate vector hairline stroke weight for high-DPI precision
  const strokeScaleFactor = Number(
    Math.max(0.65, Math.min(1.25, (300 / computedDpi) * 0.35 + 0.65)).toFixed(3)
  );

  return {
    computedDpi,
    paperSize: spec.id,
    paperLabel: spec.shortLabel,
    paperWidthIn: spec.widthIn,
    paperHeightIn: spec.heightIn,
    paperWidthPt: spec.widthPt,
    paperHeightPt: spec.heightPt,
    displayDpr: Number(resolvedDpr.toFixed(2)),
    screenWidthPx: resolvedScreenW,
    screenHeightPx: resolvedScreenH,
    physicalScreenResolution: `${physicalW}×${physicalH}px (${resolvedDpr.toFixed(2)}x DPR)`,
    strokeScaleFactor,
    formulaSummary: `${spec.shortLabel} (${targetAreaSqIn.toFixed(1)} in²) × ${physicalW}×${physicalH}px @ ${resolvedDpr.toFixed(2)}x DPR → ${computedDpi} DPI`,
  };
}

export interface PdfRenderPreferences {
  colorMode: PdfColorMode;
  dpiMode: PdfDpiMode;
  renderDpi: PdfRenderDpi;
  paperSize: PdfPaperSize;
  showTags: boolean;
}

export const PDF_PREFS_STORAGE_KEY = 're_vector_pdf_prefs_v1';
export const PDF_PREFS_EVENT = 're-vector-pdf-prefs-updated';

export function loadPdfRenderPreferences(): PdfRenderPreferences {
  const defaultPaper: PdfPaperSize = 'letter';
  const autoDpi = calculateDynamicExportDpi(defaultPaper).computedDpi;

  if (typeof window === 'undefined') {
    return {
      colorMode: 'dark',
      dpiMode: 'auto',
      renderDpi: autoDpi,
      paperSize: defaultPaper,
      showTags: true,
    };
  }
  try {
    const raw = window.localStorage.getItem(PDF_PREFS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const paperSize: PdfPaperSize =
        parsed?.paperSize === 'a4' ||
        parsed?.paperSize === 'legal' ||
        parsed?.paperSize === 'tabloid' ||
        parsed?.paperSize === 'letter'
          ? parsed.paperSize
          : 'letter';
      const dpiMode: PdfDpiMode =
        parsed?.dpiMode === 'manual' ? 'manual' : 'auto';
      const dynamicDpi = calculateDynamicExportDpi(paperSize).computedDpi;
      const parsedDpi = Number(parsed?.renderDpi);
      const renderDpi =
        dpiMode === 'auto'
          ? dynamicDpi
          : Number.isFinite(parsedDpi) && parsedDpi >= 72 && parsedDpi <= 2400
          ? Math.round(parsedDpi)
          : dynamicDpi;

      return {
        colorMode: parsed?.colorMode === 'light' ? 'light' : 'dark',
        dpiMode,
        renderDpi,
        paperSize,
        showTags: typeof parsed?.showTags === 'boolean' ? parsed.showTags : true,
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    colorMode: 'dark',
    dpiMode: 'auto',
    renderDpi: autoDpi,
    paperSize: defaultPaper,
    showTags: true,
  };
}

export function savePdfRenderPreferences(
  partial: Partial<PdfRenderPreferences>
): PdfRenderPreferences {
  const current = loadPdfRenderPreferences();
  const nextPaperSize =
    partial.paperSize !== undefined ? partial.paperSize : current.paperSize;
  const nextDpiMode =
    partial.dpiMode !== undefined ? partial.dpiMode : current.dpiMode;
  const dynamicForPaper = calculateDynamicExportDpi(nextPaperSize).computedDpi;

  const nextRenderDpi =
    nextDpiMode === 'auto' && partial.renderDpi === undefined
      ? dynamicForPaper
      : partial.renderDpi !== undefined
      ? partial.renderDpi
      : current.renderDpi;

  const next: PdfRenderPreferences = {
    colorMode:
      partial.colorMode !== undefined ? partial.colorMode : current.colorMode,
    dpiMode: nextDpiMode,
    renderDpi: nextRenderDpi,
    paperSize: nextPaperSize,
    showTags:
      partial.showTags !== undefined ? partial.showTags : current.showTags,
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(PDF_PREFS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    window.dispatchEvent(new CustomEvent(PDF_PREFS_EVENT, { detail: next }));
  }
  return next;
}

export interface StockPdfOptions {
  brandTitle?: string;
  customerName?: string;
  customerTier?: string;
  customTitle?: string;
  customHeaderInfo?: string;
  customFooterNote?: string;
  includeSubheader?: boolean;
  includeHeaderInfoNote?: boolean;
  includeHeaderDateCount?: boolean;
  includeClientBadge?: boolean;
  includeFooterNote?: boolean;
  includePricing: boolean;
  includeHalfUnitPricing: boolean;
  includeStockQuantity: boolean;
  includeStrainOrigin: boolean;
  includeTags: boolean;
  includeNotes: boolean;
  includeRatings: boolean;
  priceMultiplier: number;
  customUnitPrices: Record<string, number>;
  customNotes?: Record<string, string>;
  themeStyle: 'amoled' | 'fluent' | 'light';
  colorMode?: PdfColorMode;
  dpiMode?: PdfDpiMode;
  renderDpi?: PdfRenderDpi;
  paperSize?: PdfPaperSize;
}

export interface FormattedPdfProductDossier {
  allocationLabel: string;
  isReserved: boolean;
  isPersonal: boolean;
  cleanBody: string;
  sessionQuote: string | null;
}

/**
 * Formats product notes into a clean, detailed, client-safe dossier for PDF menus:
 * - Removes private acquisition/wholesale cost parentheticals (e.g., "$80.00 paid", "@ $62.50/oz")
 * - Removes internal reserve-accounting lead-in sentences so tasting, terpene, and batch quality shine
 * - Extracts the latest experience log quote when available
 */
export function formatCleanPdfProductNote(
  product: Product,
  logs: DosageLog[] = [],
  customNoteOverride?: string
): FormattedPdfProductDossier {
  const reserved = isProductReserved(product);
  const personal = isProductPersonal(product);

  const holderTag = (product.tags || []).find((t) =>
    t.toLowerCase().startsWith('reserved:')
  );
  const holderName = holderTag ? holderTag.split(':')[1]?.trim() : '';

  const allocationLabel = personal
    ? 'PERSONAL STASH'
    : reserved
    ? holderName
      ? `RESERVED - ${holderName.toUpperCase()}`
      : 'RESERVED ALLOCATION'
    : 'AVAILABLE - NON-RESERVED';

  const prodLogs = logs.filter((l) => l.productId === product.id);
  const lastLog =
    prodLogs.length > 0
      ? [...prodLogs].sort(
          (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
        )[0]
      : null;

  const sessionQuote =
    lastLog && lastLog.notes && lastLog.notes.trim().length > 0
      ? `"${lastLog.notes.trim()}" (${lastLog.rating}/5 Stars)`
      : null;

  if (customNoteOverride !== undefined && customNoteOverride.trim().length > 0) {
    return {
      allocationLabel,
      isReserved: reserved,
      isPersonal: personal,
      cleanBody: customNoteOverride.trim(),
      sessionQuote,
    };
  }

  let raw = (product.notes || '').trim();
  if (raw) {
    const sentences = raw
      .split(/(?<=\.)\s+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const sensorySentences = sentences.filter((s) => {
      const hasDollarMath = /\$\d/.test(s) || /acquisition cost/i.test(s);
      const isInternalReservePrefix = /^Reserved for\s+/i.test(s);
      const isInternalSplitPrefix = /^(Merged|Split from|Remaining \d+oz)/i.test(s);
      return !(hasDollarMath || isInternalReservePrefix || isInternalSplitPrefix);
    });

    if (sensorySentences.length > 0) {
      raw = sensorySentences.join(' ');
    } else {
      raw = raw
        .replace(/\([^)]*(\$|paid|cost|corrected)[^)]*\)/gi, '')
        .replace(/\s{2,}/g, ' ')
        .trim();
    }
  }

  if (!raw || raw.length < 30) {
    const flavorTags = (product.tags || []).filter((t) => {
      const l = t.toLowerCase();
      return (
        l !== 'reserved' &&
        l !== 'non-reserved' &&
        !l.startsWith('reserved:') &&
        !l.includes('4oz set') &&
        l !== 'outside reserve' &&
        l !== 'personal use'
      );
    });
    const descriptor =
      flavorTags.length > 0
        ? `Curated ${product.category || 'botanical'} profile featuring ${flavorTags.join(', ')} characteristics.`
        : `Small-batch ${product.category || 'botanical'} selection stored in climate-controlled vault.`;
    raw = raw ? `${raw} ${descriptor}` : descriptor;
  }

  return {
    allocationLabel,
    isReserved: reserved,
    isPersonal: personal,
    cleanBody: raw,
    sessionQuote,
  };
}

interface RgbTuple {
  r: number;
  g: number;
  b: number;
  hex: string;
}

function hexToRgb(hex: string): RgbTuple {
  const clean = hex.replace('#', '').trim();
  const num = parseInt(clean, 16);
  const r = ((num >> 16) & 255) / 255;
  const g = ((num >> 8) & 255) / 255;
  const b = (num & 255) / 255;
  return { r, g, b, hex: `#${clean}` };
}

interface VectorPdfPalette {
  mode: PdfColorMode;
  pageBg: RgbTuple;
  headerBg: RgbTuple;
  headerBorder: RgbTuple;
  cardBg: RgbTuple;
  cardBorder: RgbTuple;
  noteBoxBg: RgbTuple;
  noteBoxBorder: RgbTuple;
  priceBoxBg: RgbTuple;
  priceBoxBorder: RgbTuple;
  primaryText: RgbTuple;
  secondaryText: RgbTuple;
  mutedText: RgbTuple;
  accentPrimary: RgbTuple;
  accentSecondary: RgbTuple;
  accentSoftBg: RgbTuple;
  reserveText: RgbTuple;
  reserveBg: RgbTuple;
  reserveBorder: RgbTuple;
  starActive: RgbTuple;
  starInactive: RgbTuple;
  logoBody: RgbTuple;
  logoBevel: RgbTuple;
  logoStroke: RgbTuple;
}

function getVectorPalette(mode: PdfColorMode): VectorPdfPalette {
  if (mode === 'light') {
    // Pure white background (#FFFFFF) and pure black ink (#000000) matching
    // @media print { background: white !important; color: black !important; }
    return {
      mode: 'light',
      pageBg: hexToRgb('#FFFFFF'),
      headerBg: hexToRgb('#FFFFFF'),
      headerBorder: hexToRgb('#000000'),
      cardBg: hexToRgb('#FFFFFF'),
      cardBorder: hexToRgb('#334155'),
      noteBoxBg: hexToRgb('#FFFFFF'),
      noteBoxBorder: hexToRgb('#475569'),
      priceBoxBg: hexToRgb('#F8FAFC'),
      priceBoxBorder: hexToRgb('#000000'),
      primaryText: hexToRgb('#000000'),
      secondaryText: hexToRgb('#111827'),
      mutedText: hexToRgb('#334155'),
      accentPrimary: hexToRgb('#000000'),
      accentSecondary: hexToRgb('#047857'),
      accentSoftBg: hexToRgb('#F1F5F9'),
      reserveText: hexToRgb('#000000'),
      reserveBg: hexToRgb('#FEF3C7'),
      reserveBorder: hexToRgb('#B45309'),
      starActive: hexToRgb('#000000'),
      starInactive: hexToRgb('#CBD5E1'),
      logoBody: hexToRgb('#000000'),
      logoBevel: hexToRgb('#047857'),
      logoStroke: hexToRgb('#000000'),
    };
  }

  return {
    mode: 'dark',
    pageBg: hexToRgb('#060A09'),
    headerBg: hexToRgb('#0B1310'),
    headerBorder: hexToRgb('#34D399'),
    cardBg: hexToRgb('#0D1613'),
    cardBorder: hexToRgb('#1E352D'),
    noteBoxBg: hexToRgb('#080E0C'),
    noteBoxBorder: hexToRgb('#284B3E'),
    priceBoxBg: hexToRgb('#0F221B'),
    priceBoxBorder: hexToRgb('#4ADE80'),
    primaryText: hexToRgb('#F1F7F4'),
    secondaryText: hexToRgb('#D5E3DC'),
    mutedText: hexToRgb('#8AA399'),
    accentPrimary: hexToRgb('#A9F2D5'),
    accentSecondary: hexToRgb('#34D399'),
    accentSoftBg: hexToRgb('#112921'),
    reserveText: hexToRgb('#FCD34D'),
    reserveBg: hexToRgb('#291D0A'),
    reserveBorder: hexToRgb('#F59E0B'),
    starActive: hexToRgb('#FBBF24'),
    starInactive: hexToRgb('#263832'),
    logoBody: hexToRgb('#0A1C16'),
    logoBevel: hexToRgb('#A9F2D5'),
    logoStroke: hexToRgb('#6EE7B7'),
  };
}

/**
 * Sanitizes and escapes text for ISO-32000 Type1 WinAnsi strings
 */
function sanitizePdfText(input: string): string {
  return (input || '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u00B7/g, '-')
    .replace(/\u2022/g, '*')
    .replace(/\u2605/g, 'Star')
    .replace(/[^\x20-\x7E]/g, '')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function escapeXml(input: string): string {
  return (input || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Accurately estimates rendered text width in PostScript points (1/72 inch)
 * across both ISO-32000 Type1 fonts (Helvetica/Courier) and Android/Windows SVG engines.
 */
export function measureVectorTextWidth(
  text: string,
  fontSizePt: number,
  fontKey: 'F1' | 'F2' | 'F3' | 'F4' = 'F1'
): number {
  const raw = (text || '').trim();
  if (!raw) return 0;

  if (fontKey === 'F3' || fontKey === 'F4') {
    // Courier / Monospace: 0.60 in PDF Type1, 0.615 safety factor for Android Roboto Mono / Windows Consolas
    return raw.length * fontSizePt * 0.615;
  }

  const boldFactor = fontKey === 'F2' ? 1.065 : 1.0;
  let total = 0;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if ('MW@#%&QGO'.includes(ch)) {
      total += fontSizePt * 0.72 * boldFactor;
    } else if (/[A-Z0-9$]/.test(ch)) {
      total += fontSizePt * 0.62 * boldFactor;
    } else if ('il1.,:;!|()[]\'" '.includes(ch)) {
      total += fontSizePt * 0.33 * boldFactor;
    } else {
      total += fontSizePt * 0.53 * boldFactor;
    }
  }
  return total;
}

/**
 * Truncates vector text cleanly with an ellipsis so it never overflows maxWidthPt
 */
export function truncateVectorTextToWidth(
  text: string,
  maxWidthPt: number,
  fontSizePt: number,
  fontKey: 'F1' | 'F2' | 'F3' | 'F4' = 'F1'
): string {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  if (measureVectorTextWidth(clean, fontSizePt, fontKey) <= maxWidthPt) {
    return clean;
  }

  let out = clean;
  while (
    out.length > 4 &&
    measureVectorTextWidth(`${out}...`, fontSizePt, fontKey) > maxWidthPt
  ) {
    out = out.slice(0, -1).trimEnd();
  }
  return `${out}...`;
}

/**
 * Formats a product quantity with guaranteed whitespace separation between number and unit,
 * and appends secondary ounce/gram conversions only when appropriate for weight units.
 */
export function formatPdfQuantityText(
  stock: number,
  unit?: string,
  includeSecondaryWeight = true
): string {
  const num = Number(stock) || 0;
  const cleanUnit = (unit || 'g').trim() || 'g';
  const lowerUnit = cleanUnit.toLowerCase();
  const baseQty = `${num.toFixed(1)} ${cleanUnit}`;

  if (!includeSecondaryWeight) {
    return baseQty;
  }

  if (lowerUnit === 'g' || lowerUnit === 'gram' || lowerUnit === 'grams') {
    const ozEq = (num / 28).toFixed(2);
    return `${num.toFixed(1)} g (${ozEq} oz)`;
  }

  if (lowerUnit === 'oz' || lowerUnit === 'ounce' || lowerUnit === 'ounces') {
    const gEq = (num * 28).toFixed(1);
    return `${num.toFixed(1)} oz (${gEq} g)`;
  }

  return baseQty;
}

/**
 * Normalizes unit label for per-unit pricing (e.g., 'units' -> 'unit', 'jars' -> 'jar', 'g' -> 'g')
 * and formats full + half-unit pricing with clean spacing around units and separators.
 */
export function formatPdfPriceText(
  unitPrice: number,
  halfUnitPrice: number,
  unit?: string,
  includeHalfUnitPricing = false
): string {
  const rawUnit = (unit || 'g').trim() || 'g';
  const lower = rawUnit.toLowerCase();
  const singularUnit =
    lower === 'units'
      ? 'unit'
      : lower === 'jars'
      ? 'jar'
      : lower === 'grams'
      ? 'g'
      : lower === 'ounces'
      ? 'oz'
      : rawUnit;

  const primary = `$${Number(unitPrice || 0).toFixed(2)} / ${singularUnit}`;
  if (!includeHalfUnitPricing) {
    return primary;
  }
  return `${primary}  |  0.5 ${singularUnit}: $${Number(halfUnitPrice || 0).toFixed(2)}`;
}

/**
 * Word-wraps a paragraph into lines based on estimated Type1 character width,
 * respecting the target fontKey ('F1'..'F4'), splitting unbroken long tokens,
 * and clamping every emitted line strictly within maxWidthPt.
 */
export function wrapVectorText(
  text: string,
  maxWidthPt: number,
  fontSizePt: number,
  fontKey: 'F1' | 'F2' | 'F3' | 'F4' = 'F1',
  maxLines?: number
): string[] {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (!clean || maxWidthPt <= 0) return [];

  // Use a 0.94 safety factor so both PDF Type1 fonts and SVG system fonts stay strictly inside maxWidthPt
  const effectiveMaxW = Math.max(36, maxWidthPt * 0.94);

  // Split any single unbroken token that exceeds effectiveMaxW into safe sub-tokens
  const rawWords = clean.split(' ');
  const safeWords: string[] = [];
  for (const rawWord of rawWords) {
    if (measureVectorTextWidth(rawWord, fontSizePt, fontKey) <= effectiveMaxW) {
      safeWords.push(rawWord);
    } else {
      let remaining = rawWord;
      while (
        remaining.length > 1 &&
        measureVectorTextWidth(remaining, fontSizePt, fontKey) > effectiveMaxW
      ) {
        let sliceLen = remaining.length - 1;
        while (
          sliceLen > 1 &&
          measureVectorTextWidth(
            `${remaining.slice(0, sliceLen)}-`,
            fontSizePt,
            fontKey
          ) > effectiveMaxW
        ) {
          sliceLen--;
        }
        safeWords.push(`${remaining.slice(0, sliceLen)}-`);
        remaining = remaining.slice(sliceLen);
      }
      if (remaining) safeWords.push(remaining);
    }
  }

  const lines: string[] = [];
  let current = '';

  for (const w of safeWords) {
    const candidate = current ? `${current} ${w}` : w;
    if (
      measureVectorTextWidth(candidate, fontSizePt, fontKey) > effectiveMaxW &&
      current
    ) {
      lines.push(
        truncateVectorTextToWidth(current, maxWidthPt, fontSizePt, fontKey)
      );
      current = w;
    } else {
      current = candidate;
    }
  }
  if (current) {
    lines.push(
      truncateVectorTextToWidth(current, maxWidthPt, fontSizePt, fontKey)
    );
  }

  if (typeof maxLines === 'number' && maxLines > 0 && lines.length > maxLines) {
    const overflowTail = lines.slice(maxLines - 1).join(' ');
    const clampedLast = truncateVectorTextToWidth(
      overflowTail,
      effectiveMaxW,
      fontSizePt,
      fontKey
    );
    return [...lines.slice(0, maxLines - 1), clampedLast];
  }

  return lines;
}

/**
 * Dual-Target All-Vector Page Builder:
 * Emits both ISO-32000-1 PDF vector content stream operators AND matching SVG vector elements
 * from a single top-left coordinate system (595.28 x 841.89 pt A4).
 */
class DualVectorCanvas {
  readonly width: number;
  readonly height: number;
  readonly renderDpi: number;
  readonly colorMode: PdfColorMode;
  readonly strokeScale: number;
  private pdfOps: string[] = [];
  private svgEls: string[] = [];

  constructor(
    widthPt = 612.0,
    heightPt = 792.0,
    renderDpi = 300,
    colorMode: PdfColorMode = 'dark',
    strokeScale = 1.0
  ) {
    this.width = widthPt;
    this.height = heightPt;
    this.renderDpi = renderDpi;
    this.colorMode = colorMode;
    this.strokeScale = strokeScale;
  }

  private pdfY(topY: number): number {
    return this.height - topY;
  }

  private fmt(n: number): string {
    return Number(n).toFixed(2);
  }

  drawRect(
    x: number,
    y: number,
    w: number,
    h: number,
    fill?: RgbTuple,
    stroke?: RgbTuple,
    lineWidth = 1,
    rx = 0
  ) {
    // 1. SVG Vector Output
    const fillAttr = fill ? fill.hex : 'none';
    const strokeAttr = stroke
      ? ` stroke="${stroke.hex}" stroke-width="${this.fmt(lineWidth)}"`
      : '';
    const rxAttr = rx > 0 ? ` rx="${this.fmt(rx)}" ry="${this.fmt(rx)}"` : '';
    this.svgEls.push(
      `<rect x="${this.fmt(x)}" y="${this.fmt(y)}" width="${this.fmt(
        w
      )}" height="${this.fmt(h)}" fill="${fillAttr}"${strokeAttr}${rxAttr} />`
    );

    // 2. Native ISO-32000 PDF Vector Path
    this.pdfOps.push('q');
    if (fill) {
      this.pdfOps.push(`${this.fmt(fill.r)} ${this.fmt(fill.g)} ${this.fmt(fill.b)} rg`);
    }
    if (stroke) {
      this.pdfOps.push(
        `${this.fmt(stroke.r)} ${this.fmt(stroke.g)} ${this.fmt(stroke.b)} RG`
      );
      this.pdfOps.push(`${this.fmt(lineWidth)} w`);
    }

    const r = Math.min(rx, w / 2, h / 2);
    if (r <= 0.2) {
      const py = this.pdfY(y + h);
      this.pdfOps.push(`${this.fmt(x)} ${this.fmt(py)} ${this.fmt(w)} ${this.fmt(h)} re`);
    } else {
      const k = 0.5522847498 * r;
      const x0 = x;
      const y0 = this.pdfY(y + h);
      const x1 = x + w;
      const y1 = this.pdfY(y);

      this.pdfOps.push(`${this.fmt(x0 + r)} ${this.fmt(y0)} m`);
      this.pdfOps.push(`${this.fmt(x1 - r)} ${this.fmt(y0)} l`);
      this.pdfOps.push(
        `${this.fmt(x1 - r + k)} ${this.fmt(y0)} ${this.fmt(x1)} ${this.fmt(
          y0 + r - k
        )} ${this.fmt(x1)} ${this.fmt(y0 + r)} c`
      );
      this.pdfOps.push(`${this.fmt(x1)} ${this.fmt(y1 - r)} l`);
      this.pdfOps.push(
        `${this.fmt(x1)} ${this.fmt(y1 - r + k)} ${this.fmt(
          x1 - r + k
        )} ${this.fmt(y1)} ${this.fmt(x1 - r)} ${this.fmt(y1)} c`
      );
      this.pdfOps.push(`${this.fmt(x0 + r)} ${this.fmt(y1)} l`);
      this.pdfOps.push(
        `${this.fmt(x0 + r - k)} ${this.fmt(y1)} ${this.fmt(x0)} ${this.fmt(
          y1 - r + k
        )} ${this.fmt(x0)} ${this.fmt(y1 - r)} c`
      );
      this.pdfOps.push(`${this.fmt(x0)} ${this.fmt(y0 + r)} l`);
      this.pdfOps.push(
        `${this.fmt(x0)} ${this.fmt(y0 + r - k)} ${this.fmt(
          x0 + r - k
        )} ${this.fmt(y0)} ${this.fmt(x0 + r)} ${this.fmt(y0)} c`
      );
      this.pdfOps.push('h');
    }

    if (fill && stroke) this.pdfOps.push('B');
    else if (fill) this.pdfOps.push('f');
    else if (stroke) this.pdfOps.push('S');
    else this.pdfOps.push('n');

    this.pdfOps.push('Q');
  }

  drawLine(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    stroke: RgbTuple,
    lineWidth = 0.75
  ) {
    this.svgEls.push(
      `<line x1="${this.fmt(x1)}" y1="${this.fmt(y1)}" x2="${this.fmt(
        x2
      )}" y2="${this.fmt(y2)}" stroke="${stroke.hex}" stroke-width="${this.fmt(
        lineWidth
      )}" />`
    );

    this.pdfOps.push('q');
    this.pdfOps.push(
      `${this.fmt(stroke.r)} ${this.fmt(stroke.g)} ${this.fmt(stroke.b)} RG`
    );
    this.pdfOps.push(`${this.fmt(lineWidth)} w`);
    this.pdfOps.push(
      `${this.fmt(x1)} ${this.fmt(this.pdfY(y1))} m ${this.fmt(x2)} ${this.fmt(
        this.pdfY(y2)
      )} l S`
    );
    this.pdfOps.push('Q');
  }

  /**
   * Renders the Geometric Sigil Monogram as 100% native vector paths in both PDF and SVG
   */
  drawBrutalistRMonolith(
    originX: number,
    originY: number,
    sizePt: number,
    palette: VectorPdfPalette
  ) {
    const scale = sizePt / 432;
    const isLight = this.colorMode === 'light';
    const borderHex = isLight ? '#04120c' : '#030d09';
    const rimHex = isLight ? '#047857' : '#a9f2d5';

    // 1. SVG Vector Group (Solid Translucent Facets + Luminous Dark Line Borders)
    this.svgEls.push(
      `<g transform="translate(${this.fmt(originX)}, ${this.fmt(
        originY
      )}) scale(${scale.toFixed(4)})">
        <path d="${SIGIL_LOOP_FACET_PATH}" fill="${palette.logoBody.hex}" fill-opacity="0.88" />
        <path d="${SIGIL_LEFT_WING_FACET_PATH}" fill="${palette.logoBody.hex}" fill-opacity="0.82" />
        <path d="${SIGIL_RIGHT_WING_FACET_PATH}" fill="${palette.logoBody.hex}" fill-opacity="0.84" />
        <path d="${SIGIL_INNER_APEX_FACET_PATH}" fill="${palette.logoBevel.hex}" fill-opacity="0.92" />
        <path d="${SIGIL_LINE_NETWORK_PATH}" fill="none" stroke="${rimHex}" stroke-width="22" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="0.55" />
        <path d="${SIGIL_LINE_NETWORK_PATH}" fill="none" stroke="${borderHex}" stroke-width="15" stroke-linecap="round" stroke-linejoin="round" />
        <path d="${SIGIL_SPECULAR_RIBS_PATH}" fill="none" stroke="${palette.logoBevel.hex}" stroke-width="3.5" stroke-linecap="round" stroke-opacity="0.85" />
      </g>`
    );

    // 2. Native PDF Vector Path Translation of the 432x432 Geometric Sigil
    const convertSvgPathToPdf = (svgPath: string) => {
      const tokens = svgPath.trim().split(/\s+/);
      const cmds: string[] = [];
      let i = 0;
      while (i < tokens.length) {
        const t = tokens[i];
        if (t === 'M' || t === 'L') {
          const px = originX + parseFloat(tokens[i + 1]) * scale;
          const py = this.pdfY(originY + parseFloat(tokens[i + 2]) * scale);
          cmds.push(`${this.fmt(px)} ${this.fmt(py)} ${t === 'M' ? 'm' : 'l'}`);
          i += 3;
        } else if (t === 'Z') {
          cmds.push('h');
          i += 1;
        } else {
          i += 1;
        }
      }
      return cmds.join(' ');
    };

    this.pdfOps.push('q');
    this.pdfOps.push('1 J 1 j'); // Round line cap & join

    // Fill 4 enclosed facets
    this.pdfOps.push(
      `${this.fmt(palette.logoBody.r)} ${this.fmt(
        palette.logoBody.g
      )} ${this.fmt(palette.logoBody.b)} rg`
    );
    this.pdfOps.push(
      `${convertSvgPathToPdf(SIGIL_LOOP_FACET_PATH)} ${convertSvgPathToPdf(
        SIGIL_LEFT_WING_FACET_PATH
      )} ${convertSvgPathToPdf(SIGIL_RIGHT_WING_FACET_PATH)} f`
    );

    this.pdfOps.push(
      `${this.fmt(palette.logoBevel.r)} ${this.fmt(
        palette.logoBevel.g
      )} ${this.fmt(palette.logoBevel.b)} rg`
    );
    this.pdfOps.push(`${convertSvgPathToPdf(SIGIL_INNER_APEX_FACET_PATH)} f`);

    // Outer luminous rim stroke
    this.pdfOps.push(
      `${this.fmt(palette.logoStroke.r)} ${this.fmt(
        palette.logoStroke.g
      )} ${this.fmt(palette.logoStroke.b)} RG`
    );
    this.pdfOps.push(`${this.fmt(Math.max(0.85, 20 * scale))} w`);
    this.pdfOps.push(`${convertSvgPathToPdf(SIGIL_LINE_NETWORK_PATH)} S`);

    // Inner dark obsidian structural line border
    const darkBorderRgb = isLight
      ? { r: 0.02, g: 0.08, b: 0.05 }
      : { r: 0.01, g: 0.05, b: 0.03 };
    this.pdfOps.push(
      `${this.fmt(darkBorderRgb.r)} ${this.fmt(darkBorderRgb.g)} ${this.fmt(
        darkBorderRgb.b
      )} RG`
    );
    this.pdfOps.push(`${this.fmt(Math.max(0.55, 13.5 * scale))} w`);
    this.pdfOps.push(`${convertSvgPathToPdf(SIGIL_LINE_NETWORK_PATH)} S`);

    this.pdfOps.push('Q');
  }

  /**
   * Renders a 5-point vector star at (cx, cy) with outer radius rOut
   */
  drawVectorStar(cx: number, cy: number, rOut: number, fill: RgbTuple) {
    const rIn = rOut * 0.44;
    const pts: Array<{ x: number; y: number }> = [];
    for (let i = 0; i < 10; i++) {
      const angle = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 === 0 ? rOut : rIn;
      pts.push({
        x: cx + Math.cos(angle) * r,
        y: cy + Math.sin(angle) * r,
      });
    }

    const svgPoints = pts.map((p) => `${this.fmt(p.x)},${this.fmt(p.y)}`).join(' ');
    this.svgEls.push(`<polygon points="${svgPoints}" fill="${fill.hex}" />`);

    this.pdfOps.push('q');
    this.pdfOps.push(`${this.fmt(fill.r)} ${this.fmt(fill.g)} ${this.fmt(fill.b)} rg`);
    pts.forEach((p, idx) => {
      this.pdfOps.push(
        `${this.fmt(p.x)} ${this.fmt(this.pdfY(p.y))} ${idx === 0 ? 'm' : 'l'}`
      );
    });
    this.pdfOps.push('h f Q');
  }

  /**
   * Draws native vector text using embedded PDF Type1 fonts:
   * - F1: Helvetica
   * - F2: Helvetica-Bold
   * - F3: Courier
   * - F4: Courier-Bold
   */
  drawText(
    text: string,
    x: number,
    baselineY: number,
    fontSize: number,
    color: RgbTuple,
    fontKey: 'F1' | 'F2' | 'F3' | 'F4' = 'F1',
    align: 'left' | 'right' | 'center' = 'left'
  ) {
    const raw = (text || '').trim();
    if (!raw) return;

    const isMono = fontKey === 'F3' || fontKey === 'F4';
    const isBold = fontKey === 'F2' || fontKey === 'F4';
    const estWidth = isMono
      ? raw.length * fontSize * 0.6
      : measureVectorTextWidth(raw, fontSize, fontKey);
    const drawX =
      align === 'right'
        ? x - estWidth
        : align === 'center'
        ? x - estWidth / 2
        : x;

    // 1. SVG Vector Text
    const svgFontFamily = isMono
      ? 'ui-monospace, SFMono-Regular, Consolas, monospace'
      : 'Segoe UI Variable Display, Inter, system-ui, -apple-system, sans-serif';
    const svgWeight = isBold ? '700' : '500';
    const svgAnchor =
      align === 'right' ? 'end' : align === 'center' ? 'middle' : 'start';
    const svgX = align === 'left' ? drawX : x;

    this.svgEls.push(
      `<text x="${this.fmt(svgX)}" y="${this.fmt(
        baselineY
      )}" fill="${color.hex}" font-family="${svgFontFamily}" font-size="${this.fmt(
        fontSize
      )}" font-weight="${svgWeight}" text-anchor="${svgAnchor}">${escapeXml(
        raw
      )}</text>`
    );

    // 2. Native ISO-32000 PDF Text Object
    const escaped = sanitizePdfText(raw);
    this.pdfOps.push('BT');
    this.pdfOps.push(`/${fontKey} ${this.fmt(fontSize)} Tf`);
    this.pdfOps.push(
      `${this.fmt(color.r)} ${this.fmt(color.g)} ${this.fmt(color.b)} rg`
    );
    this.pdfOps.push(
      `${this.fmt(drawX)} ${this.fmt(this.pdfY(baselineY))} Td`
    );
    this.pdfOps.push(`(${escaped}) Tj`);
    this.pdfOps.push('ET');
  }

  toPdfContentStream(): string {
    return this.pdfOps.join('\n') + '\n';
  }

  toSvgDataUrl(): string {
    // Scale SVG preview pixel dimensions proportionally to paper size & calculated DPI
    const previewDpi = Math.max(144, Math.min(360, Math.round(this.renderDpi * 0.55)));
    const pixelW = Math.round((this.width / 72) * previewDpi);
    const pixelH = Math.round((this.height / 72) * previewDpi);

    const printStyleTag = `<style>${LIGHT_THEME_PRINT_MEDIA_CSS} @media print { svg, .pdf-sheet-bg { background: white !important; fill: #FFFFFF !important; color: black !important; } text { fill: #000000 !important; color: black !important; } }</style>`;

    const svgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${this.fmt(
      this.width
    )} ${this.fmt(
      this.height
    )}" width="${pixelW}" height="${pixelH}" data-dpi="${
      this.renderDpi
    }" data-color-mode="${
      this.colorMode
    }" shape-rendering="geometricPrecision" text-rendering="geometricPrecision">${printStyleTag}${this.svgEls.join(
      ''
    )}</svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`;
  }
}

/**
 * Compiles all products & categories into multi-page DualVectorCanvas sheets
 */
function buildVectorStockPages(
  products: Product[],
  logs: DosageLog[],
  categories: CategoryDefinition[],
  options: StockPdfOptions
): DualVectorCanvas[] {
  const colorMode: PdfColorMode =
    options.colorMode || (options.themeStyle === 'light' ? 'light' : 'dark');
  const palette = getVectorPalette(colorMode);

  const paperSize: PdfPaperSize = options.paperSize || 'letter';
  const dynamicDpiInfo = calculateDynamicExportDpi(paperSize);
  const resolvedDpi =
    typeof options.renderDpi === 'number' && options.renderDpi >= 72
      ? options.renderDpi
      : dynamicDpiInfo.computedDpi;
  const pageW = dynamicDpiInfo.paperWidthPt;
  const pageH = dynamicDpiInfo.paperHeightPt;
  const strokeScale = dynamicDpiInfo.strokeScaleFactor;

  const marginX = 36;
  const contentW = pageW - marginX * 2;
  const maxPageY = pageH - 58;

  const grouped = new Map<string, Product[]>();
  for (const p of products) {
    const cat = p.category || 'Uncategorized';
    if (!grouped.has(cat)) grouped.set(cat, []);
    grouped.get(cat)!.push(p);
  }

  const orderedCategories: string[] = [];
  for (const c of categories) {
    if (grouped.has(c.name)) orderedCategories.push(c.name);
  }
  for (const k of grouped.keys()) {
    if (!orderedCategories.includes(k)) orderedCategories.push(k);
  }

  interface PreparedCard {
    product: Product;
    dossier: FormattedPdfProductDossier;
    noteLines: string[];
    quoteLines: string[];
    visibleTags: string[];
    avgRating: number | null;
    dossierBoxHeight: number;
    cardHeight: number;
  }

  const noteInnerW = contentW - 44;
  const preparedByCat = new Map<string, PreparedCard[]>();

  for (const catName of orderedCategories) {
    const items = grouped.get(catName) || [];
    const preparedList: PreparedCard[] = [];

    for (const p of items) {
      const customNote = options.customNotes?.[p.id];
      const dossier = formatCleanPdfProductNote(p, logs, customNote);
      const noteLines = options.includeNotes
        ? wrapVectorText(dossier.cleanBody, noteInnerW, 8.6, 'F1', 5)
        : [];
      const quoteLines =
        options.includeNotes && dossier.sessionQuote
          ? wrapVectorText(
              `Session Log: ${dossier.sessionQuote}`,
              noteInnerW,
              8.0,
              'F1',
              3
            )
          : [];

      const visibleTags = options.includeTags
        ? (p.tags || [])
            .filter(
              (t) =>
                t.toLowerCase() !== 'non-reserved' &&
                !t.toLowerCase().startsWith('reserved:')
            )
            .slice(0, 6)
        : [];

      const prodLogs = logs.filter((l) => l.productId === p.id);
      const avgRating =
        prodLogs.length > 0
          ? prodLogs.reduce((acc, l) => acc + l.rating, 0) / prodLogs.length
          : null;

      let h = 44; // Title + Quantity/Lineage row with generous breathing room
      if (visibleTags.length > 0) h += 18;
      const hasDossierBox =
        options.includeNotes && (noteLines.length > 0 || quoteLines.length > 0);
      const dossierBoxHeight = hasDossierBox
        ? 18 + noteLines.length * 11.5 + quoteLines.length * 11.0
        : 0;
      if (hasDossierBox) {
        h += dossierBoxHeight + 10;
      }
      preparedList.push({
        product: p,
        dossier,
        noteLines,
        quoteLines,
        visibleTags,
        avgRating,
        dossierBoxHeight,
        cardHeight: h,
      });
    }
    preparedByCat.set(catName, preparedList);
  }

  const pages: DualVectorCanvas[] = [];
  let page = new DualVectorCanvas(pageW, pageH, resolvedDpi, colorMode, strokeScale);
  let cursorY = 0;

  const startNewPage = (isFirstPage: boolean) => {
    page = new DualVectorCanvas(pageW, pageH, resolvedDpi, colorMode, strokeScale);
    pages.push(page);

    // Full-Bleed Vector Page Background
    page.drawRect(0, 0, page.width, page.height, palette.pageBg);

    if (isFirstPage) {
      const showSubheaderLine =
        options.includeSubheader !== false &&
        Boolean((options.customTitle || 'CURATED STOCK & BOTANICAL MENU').trim());
      const cleanHeaderInfo = (options.customHeaderInfo || '').trim();
      const showHeaderInfoLine =
        options.includeHeaderInfoNote !== false && cleanHeaderInfo.length > 0;
      const showDateBatchLine = options.includeHeaderDateCount !== false;
      const showRightClientBadge = options.includeClientBadge !== false;

      // Master Vector Header Card (expands smoothly when supporting header info note is included)
      const headerH = showHeaderInfoLine ? 94 : 82;
      page.drawRect(
        marginX,
        28,
        contentW,
        headerH,
        palette.headerBg,
        palette.headerBorder,
        1.1,
        10
      );

      // Vector Brutalist 'R' Monolith Logo
      page.drawRect(
        marginX + 14,
        42,
        46,
        46,
        palette.pageBg,
        palette.accentSecondary,
        0.9,
        8
      );
      page.drawBrutalistRMonolith(marginX + 18, 46, 38, palette);

      // Right-Aligned Client or Curated Menu Badge (Included when showRightClientBadge is enabled)
      const rawBadgeLabel = options.customerName
        ? `CLIENT: ${options.customerName.toUpperCase()}${
            options.customerTier ? ` (${options.customerTier.toUpperCase()})` : ''
          }`
        : 'CURATED MENU';
      const badgeLabel = truncateVectorTextToWidth(rawBadgeLabel, 195, 7.4, 'F4');
      const headerBadgeW = Math.max(
        118,
        Math.ceil(measureVectorTextWidth(badgeLabel, 7.4, 'F4') + 20)
      );
      const headerBadgeX = marginX + contentW - headerBadgeW - 14;

      // Brand Title, Subheader & Supporting Info Lines (clamped so they never collide with right-aligned header badge)
      const maxHeaderLeftW = showRightClientBadge
        ? Math.max(160, headerBadgeX - (marginX + 70) - 12)
        : Math.max(200, contentW - 84);
      page.drawText(
        truncateVectorTextToWidth(options.brandTitle || 'Vault', maxHeaderLeftW, 20, 'F2'),
        marginX + 70,
        58,
        20,
        palette.primaryText,
        'F2'
      );

      let headerLineY = 73;
      if (showSubheaderLine) {
        page.drawText(
          truncateVectorTextToWidth(
            (options.customTitle || 'CURATED STOCK & BOTANICAL MENU').toUpperCase(),
            maxHeaderLeftW,
            8.5,
            'F4'
          ),
          marginX + 70,
          headerLineY,
          8.5,
          palette.accentPrimary,
          'F4'
        );
        headerLineY += 13;
      }

      if (showHeaderInfoLine) {
        page.drawText(
          truncateVectorTextToWidth(cleanHeaderInfo, maxHeaderLeftW, 7.8, 'F1'),
          marginX + 70,
          headerLineY,
          7.8,
          palette.secondaryText,
          'F1'
        );
        headerLineY += 12.5;
      }

      if (showDateBatchLine) {
        const dateStr = new Date().toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        });
        page.drawText(
          truncateVectorTextToWidth(
            `${dateStr}  |  ${products.length} CURATED ${
              products.length === 1 ? 'BATCH' : 'BATCHES'
            }`,
            maxHeaderLeftW,
            7.5,
            'F3'
          ),
          marginX + 70,
          headerLineY,
          7.5,
          palette.mutedText,
          'F3'
        );
      }

      if (showRightClientBadge) {
        page.drawRect(
          headerBadgeX,
          44,
          headerBadgeW,
          24,
          palette.accentSoftBg,
          palette.accentSecondary,
          0.8,
          6
        );
        page.drawText(
          badgeLabel,
          headerBadgeX + headerBadgeW / 2,
          59,
          7.4,
          palette.accentPrimary,
          'F4',
          'center'
        );
      }

      cursorY = 28 + headerH + 14;
    } else {
      // Compact Continuation Header
      page.drawRect(
        marginX,
        26,
        contentW,
        34,
        palette.headerBg,
        palette.cardBorder,
        0.8,
        7
      );
      page.drawBrutalistRMonolith(marginX + 10, 32, 22, palette);
      const continuationSub =
        options.includeSubheader !== false
          ? `  —  ${(options.customTitle || 'Curated Stock Menu').toUpperCase()}`
          : '';
      page.drawText(
        truncateVectorTextToWidth(
          `${options.brandTitle || 'Vault'}${continuationSub} (CONTINUED)`,
          contentW - 52,
          9,
          'F2'
        ),
        marginX + 38,
        47,
        9,
        palette.primaryText,
        'F2'
      );
      cursorY = 72;
    }
  };

  startNewPage(true);

  for (const catName of orderedCategories) {
    const cards = preparedByCat.get(catName) || [];
    if (cards.length === 0) continue;

    const firstCardH = cards[0]?.cardHeight || 80;
    if (cursorY + 28 + firstCardH > maxPageY) {
      startNewPage(false);
    }

    // Category Section Banner with Precision Category Quantity Summary
    page.drawRect(
      marginX,
      cursorY,
      contentW,
      20,
      palette.accentSoftBg,
      palette.accentSecondary,
      0.75,
      5
    );
    const catLeftLabel = truncateVectorTextToWidth(
      `${catName.toUpperCase()}  (${cards.length} ${
        cards.length === 1 ? 'BATCH' : 'BATCHES'
      })`,
      options.includeStockQuantity ? contentW * 0.52 : contentW - 24,
      8.5,
      'F4'
    );
    page.drawText(
      catLeftLabel,
      marginX + 10,
      cursorY + 13.5,
      8.5,
      palette.accentPrimary,
      'F4'
    );

    if (options.includeStockQuantity) {
      // Summarize category stock accurately by weight (oz / g) and discrete units
      const weightItems = cards.filter((c) => {
        const u = (c.product.unit || 'g').toLowerCase();
        return (
          u === 'g' ||
          u === 'gram' ||
          u === 'grams' ||
          u === 'oz' ||
          u === 'ounce' ||
          u === 'ounces'
        );
      });
      const discreteItems = cards.filter((c) => {
        const u = (c.product.unit || 'g').toLowerCase();
        return !(
          u === 'g' ||
          u === 'gram' ||
          u === 'grams' ||
          u === 'oz' ||
          u === 'ounce' ||
          u === 'ounces'
        );
      });
      const summaryParts: string[] = [];
      if (weightItems.length > 0) {
        const totalGrams = weightItems.reduce((sum, c) => {
          const u = (c.product.unit || 'g').toLowerCase();
          const amt = Number(c.product.stock) || 0;
          return sum + (u.startsWith('oz') || u.startsWith('ounce') ? amt * 28 : amt);
        }, 0);
        const allOz = weightItems.every((c) =>
          (c.product.unit || 'g').toLowerCase().startsWith('oz')
        );
        summaryParts.push(
          `TOTAL: ${
            allOz
              ? formatPdfQuantityText(totalGrams / 28, 'oz', true)
              : formatPdfQuantityText(totalGrams, 'g', true)
          }`
        );
      }
      if (discreteItems.length > 0) {
        const totalUnits = discreteItems.reduce(
          (sum, c) => sum + (Number(c.product.stock) || 0),
          0
        );
        const unitName = discreteItems[0]?.product.unit || 'units';
        summaryParts.push(
          `${weightItems.length > 0 ? '+' : 'TOTAL:'} ${formatPdfQuantityText(
            totalUnits,
            unitName,
            false
          )}`
        );
      }
      const catSummaryText = summaryParts.join('  ');
      if (catSummaryText) {
        page.drawText(
          truncateVectorTextToWidth(catSummaryText, contentW * 0.44, 7.4, 'F4'),
          marginX + contentW - 10,
          cursorY + 13.3,
          7.4,
          palette.secondaryText,
          'F4',
          'right'
        );
      }
    }

    cursorY += 26;

    for (const item of cards) {
      if (cursorY + item.cardHeight > maxPageY) {
        startNewPage(false);
      }

      const {
        product,
        dossier,
        noteLines,
        quoteLines,
        visibleTags,
        avgRating,
        dossierBoxHeight,
        cardHeight,
      } = item;
      const math = computeProductPricingMath(product);
      const custom1g = options.customUnitPrices[product.id];
      const unit1gPrice =
        custom1g !== undefined
          ? custom1g
          : math.sellPrice1g * options.priceMultiplier;
      const halfUnitPrice = unit1gPrice * 0.5;
      const unitLabel = product.unit || 'g';

      // Outer Vector Product Card
      page.drawRect(
        marginX,
        cursorY,
        contentW,
        cardHeight,
        palette.cardBg,
        dossier.isReserved ? palette.reserveBorder : palette.cardBorder,
        dossier.isReserved ? 1.0 : 0.75,
        8
      );

      // Left Vertical Accent Bar
      page.drawRect(
        marginX + 1,
        cursorY + 4,
        3.2,
        cardHeight - 8,
        dossier.isReserved ? palette.reserveBorder : palette.accentSecondary,
        undefined,
        0,
        1.5
      );

      // =======================================================================
      // Row 1: Product Name + Allocation Badge + Right Pricing/Quantity Box
      // All textboxes are dynamically sized from exact character metrics so
      // they NEVER collide or overflow on any paper size.
      // =======================================================================
      const titleY = cursorY + 16.5;

      // 1. Right-Aligned Pricing Box
      let rightBoxLeftEdge = marginX + contentW - 10;
      if (options.includePricing) {
        const priceStr = formatPdfPriceText(
          unit1gPrice,
          halfUnitPrice,
          unitLabel,
          options.includeHalfUnitPricing
        );
        const priceTextW = measureVectorTextWidth(priceStr, 8.0, 'F4');
        const boxW = Math.max(96, Math.ceil(priceTextW + 20));
        const boxX = marginX + contentW - boxW - 10;
        rightBoxLeftEdge = boxX;

        page.drawRect(
          boxX,
          cursorY + 5.5,
          boxW,
          17.5,
          palette.priceBoxBg,
          palette.priceBoxBorder,
          0.75,
          5
        );
        page.drawText(
          priceStr,
          boxX + boxW / 2,
          cursorY + 16.8,
          8.0,
          palette.accentPrimary,
          'F4',
          'center'
        );
      }

      // 2. Allocation / Reserve Status Pill (Centered inside auto-sized pill)
      const allocFontPt = 6.6;
      const allocTextW = measureVectorTextWidth(
        dossier.allocationLabel,
        allocFontPt,
        'F4'
      );
      const allocBadgeW = Math.max(88, Math.ceil(allocTextW + 16));

      // 3. Product Name (clamped so it never runs under the Allocation Pill or Pricing Box)
      const availableLeftSpan = Math.max(
        110,
        rightBoxLeftEdge - (marginX + 12) - allocBadgeW - 18
      );
      const fittedProductName = truncateVectorTextToWidth(
        product.name,
        availableLeftSpan,
        11.2,
        'F2'
      );
      page.drawText(
        fittedProductName,
        marginX + 12,
        titleY,
        11.2,
        palette.primaryText,
        'F2'
      );

      const renderedNameW = measureVectorTextWidth(fittedProductName, 11.2, 'F2');
      const allocBadgeX = Math.min(
        rightBoxLeftEdge - allocBadgeW - 8,
        marginX + 12 + renderedNameW + 10
      );

      page.drawRect(
        allocBadgeX,
        cursorY + 6.2,
        allocBadgeW,
        13.5,
        dossier.isReserved ? palette.reserveBg : palette.accentSoftBg,
        dossier.isReserved ? palette.reserveBorder : palette.accentSecondary,
        0.6,
        4
      );
      page.drawText(
        dossier.allocationLabel,
        allocBadgeX + allocBadgeW / 2,
        cursorY + 15.1,
        allocFontPt,
        dossier.isReserved ? palette.reserveText : palette.accentPrimary,
        'F4',
        'center'
      );

      // =======================================================================
      // Row 2: Dedicated Quantity Textbox Pill + Lineage + Vector Star Rating
      // =======================================================================
      let row2CursorX = marginX + 12;
      const hasStarRating = options.includeRatings && avgRating !== null;
      const row2RightLimitX = hasStarRating
        ? marginX + contentW - 86
        : marginX + contentW - 12;

      if (options.includeStockQuantity) {
        const qtyLabel = `AVAILABLE: ${formatPdfQuantityText(
          product.stock,
          unitLabel,
          true
        )}`;
        const qtyFontPt = 7.1;
        const qtyTextW = measureVectorTextWidth(qtyLabel, qtyFontPt, 'F4');
        const qtyBoxW = Math.ceil(qtyTextW + 16);

        page.drawRect(
          row2CursorX,
          cursorY + 23.5,
          qtyBoxW,
          13.5,
          palette.noteBoxBg,
          palette.accentSecondary,
          0.6,
          4
        );
        page.drawText(
          qtyLabel,
          row2CursorX + qtyBoxW / 2,
          cursorY + 32.4,
          qtyFontPt,
          palette.accentPrimary,
          'F4',
          'center'
        );
        row2CursorX += qtyBoxW + 10;
      }

      const secondaryMetaRaw =
        options.includeStrainOrigin && product.strainOrigin
          ? `Lineage: ${product.strainOrigin}`
          : !options.includeStockQuantity
          ? `Category: ${product.category || 'Botanical'}`
          : product.category
          ? `Category: ${product.category}`
          : '';

      if (secondaryMetaRaw && row2RightLimitX - row2CursorX > 45) {
        const fittedMeta = truncateVectorTextToWidth(
          secondaryMetaRaw,
          row2RightLimitX - row2CursorX,
          8.1,
          'F1'
        );
        page.drawText(
          fittedMeta,
          row2CursorX,
          cursorY + 32.5,
          8.1,
          palette.secondaryText,
          'F1'
        );
      }

      if (hasStarRating && avgRating !== null) {
        const starBaseX = marginX + contentW - 76;
        const starCy = cursorY + 29.5;
        for (let s = 1; s <= 5; s++) {
          page.drawVectorStar(
            starBaseX + (s - 1) * 9.5,
            starCy,
            3.6,
            s <= Math.round(avgRating) ? palette.starActive : palette.starInactive
          );
        }
        page.drawText(
          `${avgRating.toFixed(1)}`,
          marginX + contentW - 12,
          cursorY + 32.5,
          7.8,
          palette.reserveText,
          'F4',
          'right'
        );
      }

      let innerY = cursorY + 40;

      // Optional Row 3: Vector Tag Pills (Centered & Precision-Padded)
      if (visibleTags.length > 0) {
        let tagX = marginX + 12;
        for (const tag of visibleTags) {
          const upperTag = tag.toUpperCase();
          const pillW = Math.ceil(measureVectorTextWidth(upperTag, 6.5, 'F4') + 14);
          if (tagX + pillW > marginX + contentW - 14) break;
          page.drawRect(
            tagX,
            innerY,
            pillW,
            13,
            palette.noteBoxBg,
            palette.cardBorder,
            0.55,
            3.5
          );
          page.drawText(
            upperTag,
            tagX + pillW / 2,
            innerY + 8.9,
            6.5,
            palette.mutedText,
            'F4',
            'center'
          );
          tagX += pillW + 5.5;
        }
        innerY += 17.5;
      }

      // Optional Row 4: Structured Vector Tasting & Batch Dossier Box (with Proportional Font Review Wrapping)
      if (options.includeNotes && (noteLines.length > 0 || quoteLines.length > 0)) {
        const boxH = dossierBoxHeight;
        page.drawRect(
          marginX + 10,
          innerY,
          contentW - 20,
          boxH,
          palette.noteBoxBg,
          palette.noteBoxBorder,
          0.6,
          5
        );

        page.drawText(
          'TASTING PROFILE & BATCH DOSSIER',
          marginX + 18,
          innerY + 10.5,
          6.6,
          palette.accentSecondary,
          'F4'
        );

        let textY = innerY + 21;
        for (const ln of noteLines) {
          page.drawText(
            truncateVectorTextToWidth(ln, noteInnerW, 8.6, 'F1'),
            marginX + 18,
            textY,
            8.6,
            palette.primaryText,
            'F1'
          );
          textY += 11.5;
        }
        for (const qln of quoteLines) {
          page.drawText(
            truncateVectorTextToWidth(qln, noteInnerW, 8.0, 'F1'),
            marginX + 18,
            textY,
            8.0,
            palette.reserveText,
            'F1'
          );
          textY += 11.0;
        }
      }

      cursorY += cardHeight + 7;
    }

    cursorY += 4;
  }

  // Stamp Clean Customer-Facing Vector Footer on Every Page (Date & Page Numbers Only)
  const totalPages = pages.length;
  const footerDateStr = new Date()
    .toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
    .toUpperCase();
  const footerLineY = pageH - 38;
  const footerTextY = pageH - 24;
  pages.forEach((p, idx) => {
    const rightFooterLabel = `${footerDateStr}  |  PAGE ${idx + 1} OF ${totalPages}`;
    const rightFooterW = measureVectorTextWidth(rightFooterLabel, 7.5, 'F4');
    const maxFooterLeftW = Math.max(140, contentW - rightFooterW - 18);

    p.drawLine(
      marginX,
      footerLineY,
      marginX + contentW,
      footerLineY,
      palette.cardBorder,
      0.7 * strokeScale
    );
    if (options.includeFooterNote !== false) {
      p.drawText(
        truncateVectorTextToWidth(
          options.customFooterNote ||
            'Private Client Allocation - Stored in Climate-Controlled Vault',
          maxFooterLeftW,
          7.8,
          'F1'
        ),
        marginX,
        footerTextY,
        7.8,
        palette.mutedText,
        'F1'
      );
    }
    p.drawText(
      rightFooterLabel,
      marginX + contentW,
      footerTextY,
      7.5,
      palette.accentPrimary,
      'F4',
      'right'
    );
  });

  return pages;
}

/**
 * Compiles DualVectorCanvas pages into a 100% Vector ISO-32000-1 PDF binary (Uint8Array)
 * with embedded standard Type1 font dictionaries (/F1..F4) and zero rasterization.
 */
export function buildVectorPdfBinaryFromPages(pages: DualVectorCanvas[]): Uint8Array {
  const defaultW = pages[0]?.width || 612.0;
  const defaultH = pages[0]?.height || 792.0;

  // Object IDs:
  // 1: Catalog
  // 2: Pages
  // 3: Font F1 (Helvetica)
  // 4: Font F2 (Helvetica-Bold)
  // 5: Font F3 (Courier)
  // 6: Font F4 (Courier-Bold)
  // For each page i (0..N-1):
  //   pageObjId = 7 + i * 2
  //   contentObjId = 8 + i * 2
  const totalObjects = 6 + pages.length * 2;
  const chunks: Uint8Array[] = [];
  const offsets: number[] = new Array(totalObjects + 1).fill(0);
  let byteOffset = 0;

  const encoder = new TextEncoder();
  const pushStr = (s: string) => {
    const b = encoder.encode(s);
    chunks.push(b);
    byteOffset += b.length;
  };

  pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

  offsets[1] = byteOffset;
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  offsets[2] = byteOffset;
  const kidsRefs = pages.map((_, i) => `${7 + i * 2} 0 R`).join(' ');
  pushStr(
    `2 0 obj\n<< /Type /Pages /Kids [ ${kidsRefs} ] /Count ${pages.length} >>\nendobj\n`
  );

  const fontDefs = [
    { id: 3, baseFont: 'Helvetica' },
    { id: 4, baseFont: 'Helvetica-Bold' },
    { id: 5, baseFont: 'Courier' },
    { id: 6, baseFont: 'Courier-Bold' },
  ];
  for (const f of fontDefs) {
    offsets[f.id] = byteOffset;
    pushStr(
      `${f.id} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /${f.baseFont} /Encoding /WinAnsiEncoding >>\nendobj\n`
    );
  }

  pages.forEach((p, i) => {
    const pageObjId = 7 + i * 2;
    const contentObjId = 8 + i * 2;
    const streamStr = p.toPdfContentStream();
    const streamBytes = encoder.encode(streamStr);

    const pageW = p.width || defaultW;
    const pageH = p.height || defaultH;
    offsets[pageObjId] = byteOffset;
    pushStr(
      `${pageObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [ 0 0 ${pageW.toFixed(
        2
      )} ${pageH.toFixed(
        2
      )} ] /UserUnit 1.0 /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R /F4 6 0 R >> >> /Contents ${contentObjId} 0 R >>\nendobj\n`
    );

    offsets[contentObjId] = byteOffset;
    pushStr(
      `${contentObjId} 0 obj\n<< /Length ${streamBytes.length} >>\nstream\n${streamStr}endstream\nendobj\n`
    );
  });

  const xrefOffset = byteOffset;
  pushStr(`xref\n0 ${totalObjects + 1}\n0000000000 65535 f \n`);
  for (let id = 1; id <= totalObjects; id++) {
    const padded = String(offsets[id]).padStart(10, '0');
    pushStr(`${padded} 00000 n \n`);
  }

  pushStr(
    `trailer\n<< /Size ${totalObjects + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
  );

  const result = new Uint8Array(byteOffset);
  try {
    let pos = 0;
    for (const chunk of chunks) {
      result.set(chunk, pos);
      pos += chunk.length;
    }
    return result;
  } finally {
    for (const chunk of chunks) {
      chunk.fill(0);
    }
    chunks.length = 0;
  }
}

export interface StockPdfItemOverride {
  included: boolean;
  customPrice1g?: number;
  customPriceHalfGram?: number;
  customNote?: string;
}

export interface StockMenuPdfConfig {
  title?: string;
  subtitle?: string;
  customHeaderInfo?: string;
  customerName?: string;
  customerTier?: string;
  showSubheader?: boolean;
  showHeaderInfoNote?: boolean;
  showHeaderDateCount?: boolean;
  showClientBadge?: boolean;
  showFooterNote?: boolean;
  showPricing: boolean;
  showHalfGramPricing: boolean;
  showStrainOrigin: boolean;
  showTastingNotes: boolean;
  showPotencyRating: boolean;
  showStockQuantity: boolean;
  showTags?: boolean;
  onlyInStock?: boolean;
  priceAdjustmentPercent?: number;
  customFooterNote?: string;
  overrides?: Record<string, StockPdfItemOverride>;
  categories?: CategoryDefinition[];
  themeStyle?: 'amoled' | 'fluent' | 'light';
  colorMode?: PdfColorMode;
  dpiMode?: PdfDpiMode;
  renderDpi?: PdfRenderDpi;
  paperSize?: PdfPaperSize;
}

/**
 * Generates an all-vector ISO-32000 multi-page PDF binary (Uint8Array),
 * resolution-independent SVG vector preview sheets in either Dark Vault or Light Print-Friendly mode,
 * and returns the programmatically calculated dynamic DPI metadata.
 */
export async function generateStockMenuPreviewAndPdf(
  products: Product[],
  logs: DosageLog[],
  config: StockMenuPdfConfig
): Promise<{
  bytes: Uint8Array;
  pageImageUrls: string[];
  dynamicDpiInfo: DynamicDpiResult;
  effectiveDpi: number;
  paperSize: PdfPaperSize;
  colorMode: PdfColorMode;
}> {
  const overrides = config.overrides || {};
  const filtered = products.filter((p) => {
    if (overrides[p.id] && overrides[p.id].included === false) {
      return false;
    }
    if (config.onlyInStock && (Number(p.stock) || 0) <= 0) {
      return false;
    }
    return true;
  });

  const customUnitPrices: Record<string, number> = {};
  const customNotes: Record<string, string> = {};
  for (const p of filtered) {
    const ov = overrides[p.id];
    if (
      ov &&
      typeof ov.customPrice1g === 'number' &&
      !Number.isNaN(ov.customPrice1g)
    ) {
      customUnitPrices[p.id] = ov.customPrice1g;
    }
    if (ov && typeof ov.customNote === 'string' && ov.customNote.trim().length > 0) {
      customNotes[p.id] = ov.customNote.trim();
    }
  }

  const multiplier =
    typeof config.priceAdjustmentPercent === 'number'
      ? Math.max(0, 1 + config.priceAdjustmentPercent / 100)
      : 1.0;

  const savedPrefs = loadPdfRenderPreferences();
  const resolvedColorMode: PdfColorMode =
    config.colorMode ||
    (config.themeStyle === 'light' ? 'light' : savedPrefs.colorMode);
  const resolvedPaperSize: PdfPaperSize =
    config.paperSize || savedPrefs.paperSize || 'letter';
  const resolvedDpiMode: PdfDpiMode =
    config.dpiMode || savedPrefs.dpiMode || 'auto';

  const dynamicDpiInfo = calculateDynamicExportDpi(resolvedPaperSize);
  const resolvedDpi: number =
    typeof config.renderDpi === 'number' && config.renderDpi >= 72
      ? config.renderDpi
      : resolvedDpiMode === 'auto'
      ? dynamicDpiInfo.computedDpi
      : savedPrefs.renderDpi || dynamicDpiInfo.computedDpi;

  const vectorPages = buildVectorStockPages(
    filtered,
    logs,
    config.categories || [],
    {
      brandTitle: config.title || 'Vault',
      customerName: config.customerName,
      customerTier: config.customerTier,
      customTitle: config.subtitle,
      customHeaderInfo: config.customHeaderInfo,
      customFooterNote: config.customFooterNote,
      includeSubheader: config.showSubheader !== false,
      includeHeaderInfoNote: config.showHeaderInfoNote !== false,
      includeHeaderDateCount: config.showHeaderDateCount !== false,
      includeClientBadge: config.showClientBadge !== false,
      includeFooterNote: config.showFooterNote !== false,
      includePricing: config.showPricing,
      includeHalfUnitPricing: config.showHalfGramPricing,
      includeStockQuantity: config.showStockQuantity,
      includeStrainOrigin: config.showStrainOrigin,
      includeTags: config.showTags ?? savedPrefs.showTags,
      includeNotes: config.showTastingNotes,
      includeRatings: config.showPotencyRating,
      priceMultiplier: multiplier,
      customUnitPrices,
      customNotes,
      themeStyle: config.themeStyle || 'amoled',
      colorMode: resolvedColorMode,
      dpiMode: resolvedDpiMode,
      renderDpi: resolvedDpi,
      paperSize: resolvedPaperSize,
    }
  );

  const pageImageUrls = vectorPages.map((vp) => vp.toSvgDataUrl());
  const bytes = buildVectorPdfBinaryFromPages(vectorPages);
  return {
    bytes,
    pageImageUrls,
    dynamicDpiInfo,
    effectiveDpi: resolvedDpi,
    paperSize: resolvedPaperSize,
    colorMode: resolvedColorMode,
  };
}

export async function generateStockMenuPdfBytes(
  products: Product[],
  logs: DosageLog[],
  config: StockMenuPdfConfig
): Promise<Uint8Array> {
  const { bytes } = await generateStockMenuPreviewAndPdf(products, logs, config);
  return bytes;
}

