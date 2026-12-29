import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import type {
  Product,
  DosageLog,
  CategoryDefinition,
  Customer,
} from '../types.ts';
import {
  downloadBinaryUniversal,
  scrubEphemeralPlaintextExportBuffer,
  suppressWindowBlurPrivacyVeilTemporarily,
  registerEphemeralBlobUrl,
  revokeEphemeralBlobUrl,
  type PlatformDesignMode,
} from '../utils/platform.ts';
import {
  extractDomInputToUtf8Bytes,
  zeroizeVaultBytes,
  bytesToUtf8,
  getAuthBackoffStatus,
  recordAuthFailure,
  resetAuthBackoff,
} from '../utils/quantumCrypto.ts';
import {
  computeProductPricingMath,
  isProductReserved,
  isProductPersonal,
} from '../utils/apothecaryStore.ts';
import {
  generateStockMenuPdfBytes,
  generateStockMenuPreviewAndPdf,
  formatCleanPdfProductNote,
  formatPdfQuantityText,
  loadPdfRenderPreferences,
  savePdfRenderPreferences,
  calculateDynamicExportDpi,
  PAPER_SIZE_SPECS,
  LIGHT_THEME_PRINT_MEDIA_CSS,
  type StockPdfItemOverride,
  type PdfColorMode,
  type PdfRenderDpi,
  type PdfPaperSize,
  type PdfDpiMode,
} from '../utils/pdfStockGenerator.ts';
import { GeometricSigilLogo } from './GeometricSigilLogo.tsx';
import { useAnimatedModalLifecycle } from '../utils/fluentSizing.ts';
import { useRegisterWorkspaceModal } from '../utils/modalCoordinator.ts';
import { AutoFitNoteTextarea } from './AutoFitNote.tsx';
import {
  verifyMasterPasswordForPlaintextExport,
  registerEphemeralStagingBufferScrubber,
} from '../utils/fileSync.ts';
import {
  X,
  Download,
  EyeOff,
  CheckSquare,
  Square,
  RefreshCw,
  Sliders,
  Eye,
  ZoomIn,
  ZoomOut,
  Sun,
  Moon,
  Printer,
} from 'lucide-react';

interface StockPdfModalProps {
  isOpen: boolean;
  onClose: () => void;
  products: Product[];
  logs: DosageLog[];
  categories: CategoryDefinition[];
  customers: Customer[];
  designMode: PlatformDesignMode;
  initialCustomerId?: string | null;
  showToast: (msg: string, isError?: boolean) => void;
}

const PAPER_SIZE_OPTIONS: PdfPaperSize[] = ['letter', 'a4', 'legal', 'tabloid'];
const MANUAL_DPI_PRESETS: number[] = [150, 300, 450, 600, 1200];

export const StockPdfModal: React.FC<StockPdfModalProps> = ({
  isOpen,
  onClose,
  products,
  logs,
  categories,
  customers,
  designMode,
  initialCustomerId = null,
  showToast,
}) => {
  const isFluent = designMode === 'windows-fluent';

  const [activeTab, setActiveTab] = useState<'configure' | 'preview'>('configure');
  const [title, setTitle] = useState('Vault');
  const [subtitle, setSubtitle] = useState('Curated Stock & Botanical Menu');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(
    initialCustomerId || ''
  );

  // Sync with persisted Light/Dark, Paper Size, Dynamic DPI & Tags preferences
  const initialPrefs = useMemo(() => loadPdfRenderPreferences(), []);
  const [pdfColorMode, setPdfColorMode] = useState<PdfColorMode>(
    initialPrefs.colorMode
  );
  const [paperSize, setPaperSize] = useState<PdfPaperSize>(
    initialPrefs.paperSize
  );
  const [dpiMode, setDpiMode] = useState<PdfDpiMode>(initialPrefs.dpiMode);
  const [manualDpi, setManualDpi] = useState<PdfRenderDpi>(
    initialPrefs.renderDpi
  );
  const [showTags, setShowTags] = useState<boolean>(initialPrefs.showTags);

  // Live programmatic dynamic DPI calculation from target paper size & display resolution
  const [displayMetrics, setDisplayMetrics] = useState(() => ({
    dpr: typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
    width: typeof window !== 'undefined' ? window.screen?.width || 1920 : 1920,
    height: typeof window !== 'undefined' ? window.screen?.height || 1080 : 1080,
  }));

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const updateDisplayMetrics = () => {
      setDisplayMetrics({
        dpr: window.devicePixelRatio || 1,
        width: window.screen?.width || window.innerWidth || 1920,
        height: window.screen?.height || window.innerHeight || 1080,
      });
    };
    window.addEventListener('resize', updateDisplayMetrics);
    return () => window.removeEventListener('resize', updateDisplayMetrics);
  }, []);

  const dynamicDpiInfo = useMemo(
    () =>
      calculateDynamicExportDpi(
        paperSize,
        displayMetrics.dpr,
        displayMetrics.width,
        displayMetrics.height
      ),
    [paperSize, displayMetrics]
  );

  const effectiveDpi =
    dpiMode === 'auto' ? dynamicDpiInfo.computedDpi : manualDpi;

  const [showSubheader, setShowSubheader] = useState<boolean>(true);
  const [customHeaderInfo, setCustomHeaderInfo] = useState<string>(
    'Climate-Controlled Vault Allocation · Verified Batch Inventory'
  );
  const [showHeaderInfoNote, setShowHeaderInfoNote] = useState<boolean>(true);
  const [showHeaderDateCount, setShowHeaderDateCount] = useState<boolean>(true);
  const [showClientBadge, setShowClientBadge] = useState<boolean>(true);
  const [showFooterNote, setShowFooterNote] = useState<boolean>(true);
  const [showPricing, setShowPricing] = useState<boolean>(true);
  const [showHalfGramPricing, setShowHalfGramPricing] = useState<boolean>(true);
  const [showStrainOrigin, setShowStrainOrigin] = useState<boolean>(true);
  const [showTastingNotes, setShowTastingNotes] = useState<boolean>(true);
  const [showPotencyRating, setShowPotencyRating] = useState<boolean>(true);
  const [showStockQuantity, setShowStockQuantity] = useState<boolean>(true);
  const [onlyInStock] = useState<boolean>(true);
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [reservationFilter, setReservationFilter] = useState<
    'ALL' | 'NON_RESERVED' | 'RESERVED'
  >('NON_RESERVED');
  const [excludePersonal, setExcludePersonal] = useState<boolean>(true);
  const [discountPercent, setDiscountPercent] = useState<number>(0);
  const [customFooterNote, setCustomFooterNote] = useState<string>(
    'Private Client Allocation · Stored in Climate-Controlled Vault'
  );

  const [overrides, setOverrides] = useState<
    Record<string, StockPdfItemOverride>
  >({});

  const [pagePreviewUrls, setPagePreviewUrls] = useState<string[]>([]);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const [previewZoom, setPreviewZoom] = useState<number>(100);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const exportPasswordInputRef = useRef<HTMLInputElement | null>(null);
  const [showExportPassword, setShowExportPassword] = useState<boolean>(false);
  const [showDpiSettings, setShowDpiSettings] = useState<boolean>(false);
  const [showAdvancedLayoutOptions, setShowAdvancedLayoutOptions] =
    useState<boolean>(() => designMode === 'windows-fluent');
  const lastRenderedSignatureRef = useRef<string>('');

  const handleSelectColorMode = (mode: PdfColorMode) => {
    setPdfColorMode(mode);
    savePdfRenderPreferences({ colorMode: mode });
  };

  const handleSelectPaperSize = (nextPaper: PdfPaperSize) => {
    setPaperSize(nextPaper);
    const nextAutoDpi = calculateDynamicExportDpi(
      nextPaper,
      displayMetrics.dpr,
      displayMetrics.width,
      displayMetrics.height
    ).computedDpi;
    if (dpiMode === 'auto') {
      setManualDpi(nextAutoDpi);
      savePdfRenderPreferences({
        paperSize: nextPaper,
        dpiMode: 'auto',
        renderDpi: nextAutoDpi,
      });
    } else {
      savePdfRenderPreferences({ paperSize: nextPaper });
    }
  };

  const handleSelectAutoDpi = () => {
    setDpiMode('auto');
    setManualDpi(dynamicDpiInfo.computedDpi);
    savePdfRenderPreferences({
      dpiMode: 'auto',
      renderDpi: dynamicDpiInfo.computedDpi,
    });
  };

  const handleSelectManualDpi = (dpi: number) => {
    setDpiMode('manual');
    setManualDpi(dpi);
    savePdfRenderPreferences({
      dpiMode: 'manual',
      renderDpi: dpi,
    });
  };

  const handleToggleTags = (next: boolean) => {
    setShowTags(next);
    savePdfRenderPreferences({ showTags: next });
  };

  // Sync saved preferences and customer preset when modal opens
  useEffect(() => {
    if (exportPasswordInputRef.current) {
      exportPasswordInputRef.current.value = '';
    }
    setShowExportPassword(false);
    if (!isOpen) return;
    const latestPrefs = loadPdfRenderPreferences();
    setPdfColorMode(latestPrefs.colorMode);
    setPaperSize(latestPrefs.paperSize);
    setDpiMode(latestPrefs.dpiMode);
    setManualDpi(latestPrefs.renderDpi);
    setShowTags(latestPrefs.showTags);
    setShowAdvancedLayoutOptions(designMode === 'windows-fluent');
    setActiveTab('configure');

    if (initialCustomerId) {
      setSelectedCustomerId(initialCustomerId);
      const found = customers.find((c) => c.id === initialCustomerId);
      if (found) {
        if (found.tier === 'VIP') {
          setDiscountPercent(10);
        } else if (found.tier === 'Medical') {
          setDiscountPercent(15);
        } else {
          setDiscountPercent(0);
        }
      }
    } else {
      setSelectedCustomerId('');
      setDiscountPercent(0);
    }
  }, [isOpen, initialCustomerId, customers]);

  // Initialize per-item overrides when products or discount change
  useEffect(() => {
    setOverrides((prev) => {
      const next: Record<string, StockPdfItemOverride> = {};
      for (const p of products) {
        const math = computeProductPricingMath(p);
        const existing = prev[p.id];
        const factor = Math.max(0, 1 - discountPercent / 100);
        const base1g = parseFloat((math.sellPrice1g * factor).toFixed(2));
        const baseHalf = parseFloat((math.sellPriceHalfGram * factor).toFixed(2));
        next[p.id] = {
          included:
            existing !== undefined
              ? existing.included
              : onlyInStock
              ? (Number(p.stock) || 0) > 0
              : true,
          customPrice1g: base1g,
          customPriceHalfGram: baseHalf,
          customNote: existing?.customNote,
        };
      }
      return next;
    });
  }, [products, discountPercent, onlyInStock]);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) || null,
    [customers, selectedCustomerId]
  );

  const nonReservedCount = useMemo(
    () =>
      products.filter(
        (p) => !isProductReserved(p) && (!excludePersonal || !isProductPersonal(p))
      ).length,
    [products, excludePersonal]
  );

  const reservedCount = useMemo(
    () =>
      products.filter(
        (p) => isProductReserved(p) && (!excludePersonal || !isProductPersonal(p))
      ).length,
    [products, excludePersonal]
  );

  const personalCount = useMemo(
    () => products.filter((p) => isProductPersonal(p)).length,
    [products]
  );

  const visibleProducts = useMemo(() => {
    return products.filter((p) => {
      if (excludePersonal && isProductPersonal(p)) return false;
      if (reservationFilter === 'NON_RESERVED' && isProductReserved(p)) return false;
      if (reservationFilter === 'RESERVED' && !isProductReserved(p)) return false;
      if (
        categoryFilter !== 'ALL' &&
        p.category.toLowerCase() !== categoryFilter.toLowerCase()
      ) {
        return false;
      }
      return true;
    });
  }, [products, categoryFilter, reservationFilter, excludePersonal]);

  const includedProducts = useMemo(() => {
    return visibleProducts.filter((p) => overrides[p.id]?.included !== false);
  }, [visibleProducts, overrides]);

  // Deterministic render signature (independent of activeTab so background pre-render stays warm on tab switch)
  const previewRenderSignature = useMemo(() => {
    const productKey = visibleProducts
      .map((p) => {
        const ov = overrides[p.id];
        return `${p.id}:${p.stock}:${ov?.included !== false ? 1 : 0}:${ov?.customPrice1g ?? ''}:${ov?.customPriceHalfGram ?? ''}:${ov?.customNote ?? ''}`;
      })
      .join('|');
    return [
      productKey,
      logs.length,
      categories.length,
      isFluent ? 'fluent' : 'amoled',
      pdfColorMode,
      dpiMode,
      effectiveDpi,
      paperSize,
      title.trim() || 'Vault',
      subtitle.trim() || 'Curated Stock & Botanical Menu',
      customHeaderInfo,
      selectedCustomer?.id || '',
      showSubheader ? 1 : 0,
      showHeaderInfoNote ? 1 : 0,
      showHeaderDateCount ? 1 : 0,
      showClientBadge ? 1 : 0,
      showFooterNote ? 1 : 0,
      showPricing ? 1 : 0,
      showHalfGramPricing ? 1 : 0,
      showStrainOrigin ? 1 : 0,
      showTastingNotes ? 1 : 0,
      showPotencyRating ? 1 : 0,
      showStockQuantity ? 1 : 0,
      showTags ? 1 : 0,
      customFooterNote,
    ].join('::');
  }, [
    visibleProducts,
    overrides,
    logs.length,
    categories.length,
    isFluent,
    pdfColorMode,
    dpiMode,
    effectiveDpi,
    paperSize,
    title,
    subtitle,
    customHeaderInfo,
    selectedCustomer,
    showSubheader,
    showHeaderInfoNote,
    showHeaderDateCount,
    showClientBadge,
    showFooterNote,
    showPricing,
    showHalfGramPricing,
    showStrainOrigin,
    showTastingNotes,
    showPotencyRating,
    showStockQuantity,
    showTags,
    customFooterNote,
  ]);

  // Background Idle Pre-Render & Live Sheet Compiler:
  // Pre-renders vector SVG sheets while editing in Configure so switching to Preview is instant and zero-jerk.
  useEffect(() => {
    if (!isOpen) return;
    if (
      lastRenderedSignatureRef.current === previewRenderSignature &&
      pagePreviewUrls.length > 0
    ) {
      return;
    }

    let cancelled = false;
    let idleHandle: number | null = null;
    const delayMs = activeTab === 'preview' ? 35 : 140;

    const runPreviewBuild = async () => {
      if (cancelled) return;
      setIsGenerating(true);
      try {
        const { bytes, pageImageUrls } = await generateStockMenuPreviewAndPdf(
          visibleProducts,
          logs,
          {
            title: title.trim() || 'Vault',
            subtitle: subtitle.trim() || 'Curated Stock & Botanical Menu',
            customHeaderInfo,
            customerName: selectedCustomer?.name || undefined,
            customerTier: selectedCustomer?.tier || undefined,
            showSubheader,
            showHeaderInfoNote,
            showHeaderDateCount,
            showClientBadge,
            showFooterNote,
            showPricing,
            showHalfGramPricing,
            showStrainOrigin,
            showTastingNotes,
            showPotencyRating,
            showStockQuantity,
            showTags,
            onlyInStock: false,
            priceAdjustmentPercent: 0,
            customFooterNote,
            overrides,
            categories,
            themeStyle:
              pdfColorMode === 'light'
                ? 'light'
                : isFluent
                ? 'fluent'
                : 'amoled',
            colorMode: pdfColorMode,
            dpiMode,
            renderDpi: effectiveDpi,
            paperSize,
          }
        );
        if (cancelled) {
          scrubEphemeralPlaintextExportBuffer(bytes);
          return;
        }
        lastRenderedSignatureRef.current = previewRenderSignature;
        setPagePreviewUrls(pageImageUrls);
        const blob = new Blob([bytes as unknown as BlobPart], {
          type: 'application/pdf',
        });
        scrubEphemeralPlaintextExportBuffer(bytes);
        const nextUrl = registerEphemeralBlobUrl(URL.createObjectURL(blob));
        setPdfPreviewUrl((old) => {
          if (old) revokeEphemeralBlobUrl(old);
          return nextUrl;
        });
      } catch (err) {
        console.error('Failed to generate PDF preview:', err);
      } finally {
        if (!cancelled) setIsGenerating(false);
      }
    };

    const timer = setTimeout(() => {
      if (
        activeTab === 'configure' &&
        typeof window !== 'undefined' &&
        'requestIdleCallback' in window
      ) {
        idleHandle = (window as any).requestIdleCallback(
          () => {
            void runPreviewBuild();
          },
          { timeout: 240 }
        );
      } else {
        void runPreviewBuild();
      }
    }, delayMs);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (
        idleHandle !== null &&
        typeof window !== 'undefined' &&
        'cancelIdleCallback' in window
      ) {
        (window as any).cancelIdleCallback(idleHandle);
      }
    };
  }, [
    isOpen,
    activeTab,
    previewRenderSignature,
    pagePreviewUrls.length,
    visibleProducts,
    logs,
    categories,
    isFluent,
    pdfColorMode,
    dpiMode,
    effectiveDpi,
    paperSize,
    title,
    subtitle,
    customHeaderInfo,
    selectedCustomer,
    showSubheader,
    showHeaderInfoNote,
    showHeaderDateCount,
    showClientBadge,
    showFooterNote,
    showPricing,
    showHalfGramPricing,
    showStrainOrigin,
    showTastingNotes,
    showPotencyRating,
    showStockQuantity,
    showTags,
    customFooterNote,
    overrides,
  ]);

  useEffect(() => {
    if (!isOpen && pdfPreviewUrl) {
      revokeEphemeralBlobUrl(pdfPreviewUrl);
      setPdfPreviewUrl(null);
      setPagePreviewUrls([]);
      lastRenderedSignatureRef.current = '';
    }
  }, [isOpen, pdfPreviewUrl]);

  useEffect(() => {
    const scrubPdfStagingState = () => {
      if (exportPasswordInputRef.current) exportPasswordInputRef.current.value = '';
      setShowExportPassword(false);
      setPagePreviewUrls([]);
      lastRenderedSignatureRef.current = '';
      setPdfPreviewUrl((existing) => {
        if (existing) {
          revokeEphemeralBlobUrl(existing);
        }
        return null;
      });
    };
    const unregister = registerEphemeralStagingBufferScrubber(scrubPdfStagingState);
    return () => {
      unregister();
      scrubPdfStagingState();
    };
  }, []);

  useRegisterWorkspaceModal(isOpen);

  const { shouldRender, isClosing, requestClose } = useAnimatedModalLifecycle(
    isOpen,
    onClose,
    180
  );

  if (!shouldRender) return null;

  const handleCustomerChange = (custId: string) => {
    setSelectedCustomerId(custId);
    const found = customers.find((c) => c.id === custId);
    if (!found) {
      setDiscountPercent(0);
      return;
    }
    if (found.tier === 'VIP') {
      setDiscountPercent(10);
    } else if (found.tier === 'Medical') {
      setDiscountPercent(15);
    } else {
      setDiscountPercent(0);
    }
  };

  const toggleProductIncluded = (productId: string) => {
    setOverrides((prev) => ({
      ...prev,
      [productId]: {
        ...prev[productId],
        included: !(prev[productId]?.included ?? true),
      },
    }));
  };

  const updateProductCustomPrice = (
    productId: string,
    field: 'customPrice1g' | 'customPriceHalfGram',
    rawVal: string
  ) => {
    const num = parseFloat(rawVal);
    const clean = !isNaN(num) && num >= 0 ? num : 0;
    setOverrides((prev) => {
      const current = prev[productId] || { included: true };
      const updated: StockPdfItemOverride = {
        ...current,
        [field]: clean,
      };
      if (field === 'customPrice1g') {
        updated.customPriceHalfGram = parseFloat((clean * 0.5).toFixed(2));
      }
      return {
        ...prev,
        [productId]: updated,
      };
    });
  };

  const updateProductCustomNote = (productId: string, noteVal: string) => {
    setOverrides((prev) => {
      const current = prev[productId] || { included: true };
      return {
        ...prev,
        [productId]: {
          ...current,
          customNote: noteVal,
        },
      };
    });
  };

  const handleSelectAllVisible = (include: boolean) => {
    setOverrides((prev) => {
      const next = { ...prev };
      for (const p of visibleProducts) {
        next[p.id] = {
          ...(next[p.id] || {}),
          included: include,
        };
      }
      return next;
    });
  };

  const handlePrintLightSheet = async () => {
    const backoff = getAuthBackoffStatus();
    if (backoff.locked) {
      const waitSec = Math.max(1, Math.ceil(backoff.remainingMs / 1000));
      showToast(`Too many attempts. Wait ${waitSec}s before trying again.`, true);
      return;
    }
    const pwBytes = extractDomInputToUtf8Bytes(exportPasswordInputRef.current, {
      trim: true,
    });
    try {
      const authRes = await verifyMasterPasswordForPlaintextExport(
        bytesToUtf8(pwBytes)
      );
      if (!authRes.valid) {
        recordAuthFailure();
        showToast(
          authRes.error ||
            'Enter your Vault Master Password to authorize printing plain-text stock sheets.',
          true
        );
        return;
      }
      resetAuthBackoff();
    } finally {
      zeroizeVaultBytes(pwBytes);
    }
    setShowExportPassword(false);
    // Switch to Light Print theme with @media print { background: white !important; color: black !important; }
    handleSelectColorMode('light');
    if (activeTab !== 'preview') {
      setActiveTab('preview');
    }
    showToast(
      `Prepared Light Print sheet (${PAPER_SIZE_SPECS[paperSize].shortLabel} · ${effectiveDpi} DPI · @media print active)`
    );
    setTimeout(() => {
      if (typeof window !== 'undefined' && typeof window.print === 'function') {
        suppressWindowBlurPrivacyVeilTemporarily(6000);
        window.print();
      }
    }, 220);
  };

  const generateAndSavePdf = async (overrideShowPricing?: boolean) => {
    const backoff = getAuthBackoffStatus();
    if (backoff.locked) {
      const waitSec = Math.max(1, Math.ceil(backoff.remainingMs / 1000));
      showToast(`Too many attempts. Wait ${waitSec}s before trying again.`, true);
      return;
    }
    const pwBytes = extractDomInputToUtf8Bytes(exportPasswordInputRef.current, {
      trim: true,
    });
    try {
      const authRes = await verifyMasterPasswordForPlaintextExport(
        bytesToUtf8(pwBytes)
      );
      if (!authRes.valid) {
        recordAuthFailure();
        showToast(
          authRes.error ||
            'Enter your Vault Master Password to authorize exporting plain-text PDF menus.',
          true
        );
        return;
      }
      resetAuthBackoff();
    } finally {
      zeroizeVaultBytes(pwBytes);
    }
    const effectiveShowPricing =
      overrideShowPricing !== undefined ? overrideShowPricing : showPricing;
    if (overrideShowPricing !== undefined) {
      setShowPricing(overrideShowPricing);
    }
    setIsGenerating(true);
    let pdfExportBuffer: Uint8Array | null = null;
    try {
      const bytes = await generateStockMenuPdfBytes(visibleProducts, logs, {
        title: title.trim() || 'Vault',
        subtitle: subtitle.trim() || 'Curated Stock & Botanical Menu',
        customHeaderInfo,
        customerName: selectedCustomer?.name || undefined,
        customerTier: selectedCustomer?.tier || undefined,
        showSubheader,
        showHeaderInfoNote,
        showHeaderDateCount,
        showClientBadge,
        showFooterNote,
        showPricing: effectiveShowPricing,
        showHalfGramPricing,
        showStrainOrigin,
        showTastingNotes,
        showPotencyRating,
        showStockQuantity,
        showTags,
        onlyInStock: false,
        priceAdjustmentPercent: 0,
        customFooterNote,
        overrides,
        categories,
        themeStyle:
          pdfColorMode === 'light'
            ? 'light'
            : isFluent
            ? 'fluent'
            : 'amoled',
        colorMode: pdfColorMode,
        dpiMode,
        renderDpi: effectiveDpi,
        paperSize,
      });
      pdfExportBuffer = bytes;

      const dateSlug = new Date().toISOString().slice(0, 10);
      const customerSlug = selectedCustomer
        ? `_${selectedCustomer.name.replace(/[^a-zA-Z0-9]+/g, '_')}`
        : '';
      const modeSlug = pdfColorMode === 'light' ? '_LightPrint' : '_DarkVault';
      const paperSlug = `_${paperSize.toUpperCase()}`;
      const dpiSlug = `_${effectiveDpi}DPI`;
      const filename = `Vault_StockMenu${customerSlug}${modeSlug}${paperSlug}${dpiSlug}_${dateSlug}.pdf`;

      const res = downloadBinaryUniversal(filename, bytes, 'application/pdf');
      if (res.success) {
        showToast(
          `Exported ${filename} (${includedProducts.length} items · ${
            PAPER_SIZE_SPECS[paperSize].shortLabel
          } · ${pdfColorMode === 'light' ? 'Light Print' : 'Dark Vault'} · ${effectiveDpi} DPI)`
        );
      } else {
        showToast(res.error || 'Failed to save PDF.', true);
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to generate PDF.', true);
    } finally {
      scrubEphemeralPlaintextExportBuffer(pdfExportBuffer);
      if (exportPasswordInputRef.current) exportPasswordInputRef.current.value = '';
      setShowExportPassword(false);
      setIsGenerating(false);
    }
  };

  const paperAspectStyle = `${PAPER_SIZE_SPECS[paperSize].widthPt} / ${PAPER_SIZE_SPECS[paperSize].heightPt}`;

  return createPortal(
    <div
      onClick={requestClose}
      role="dialog"
      aria-modal="true"
      aria-label="Stock PDF Studio"
      className={`fixed inset-0 z-50 bg-black/88 qvault-frosted-modal-backdrop backdrop-blur-xl flex items-center justify-center p-1.5 sm:p-4 ${
        isClosing ? 'animate-fluentBackdropExit' : 'animate-fadeIn'
      }`}
    >
      {/* Inject @media print { background: white !important; color: black !important; } for Light Theme */}
      {pdfColorMode === 'light' && (
        <style data-pdf-light-print-rules="true">
          {`${LIGHT_THEME_PRINT_MEDIA_CSS}
          .pdf-print-light-sheet, .pdf-print-light-sheet svg {
            background: white !important;
            color: black !important;
          }`}
        </style>
      )}

      <div
        onClick={(e) => e.stopPropagation()}
        data-modal-flex-shell="true"
        data-pdf-mobile-layout="dvh-unclipped-flex"
        className={`w-full max-w-5xl h-[92dvh] sm:h-auto max-h-[92dvh] flex flex-col overflow-hidden faceted-modal-surface border ${
          isFluent
            ? 'bg-[#090c12]/96 fluent-dialog-surface border-white/15 shadow-[0_24px_80px_rgba(0,0,0,0.85)]'
            : 'bg-black border-[#a9f2d5]/25 shadow-[0_24px_80px_rgba(0,0,0,0.95)]'
        } ${isClosing ? 'animate-fluentDialogExit' : 'animate-tgModal'}`}
      >
        {/* Unified Command Header: Unclipped Responsive Mobile Two-Row / Desktop Single-Row Strip */}
        <div className="px-2.5 sm:px-4 py-2 border-b border-white/10 bg-black shrink-0 no-print">
          <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-2 gap-y-1.5 min-w-0">
            {/* Left (Order 1): Pure Fractal Sigil Emblem + Concise Tabular Metric */}
            <div className="order-1 flex items-center gap-2 min-w-0 shrink-0 sm:shrink">
              <div className="liquid-glass-monolith faceted-btn-chamfer relative w-7 h-7 sm:w-8 sm:h-8 overflow-hidden flex items-center justify-center shrink-0">
                <div className="liquid-specular-sweep z-10 pointer-events-none" />
                <GeometricSigilLogo
                  className="relative z-20 w-5.5 h-5.5 sm:w-6.5 sm:h-6.5 pointer-events-none"
                  idPrefix="pdf-modal-geom"
                />
              </div>
              <span className="hidden md:inline text-xs font-mono font-bold text-[#a9f2d5] truncate tabular-nums">
                {includedProducts.length}/{visibleProducts.length} ·{' '}
                {PAPER_SIZE_SPECS[paperSize].shortLabel} ·{' '}
                {pdfColorMode === 'light' ? 'Light' : 'Dark'}
                {showDpiSettings ? ` · ${effectiveDpi} DPI` : ''}
              </span>
              {isGenerating && (
                <RefreshCw
                  size={12}
                  aria-label="Pre-rendering vector sheet"
                  className="animate-spin text-[#a9f2d5]/80 shrink-0"
                />
              )}
            </div>

            {/* Workspace Tabs + Close (Order 2 on mobile top-right, Order 3 on desktop far-right) */}
            <div className="order-2 sm:order-3 flex items-center gap-1.5 shrink-0 ml-auto sm:ml-0">
              <div
                role="tablist"
                aria-label="PDF Studio Workspace Tabs"
                className="qvault-pdf-segment-track shrink-0"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'configure'}
                  onClick={() => setActiveTab('configure')}
                  className="qvault-pdf-segment-btn"
                >
                  <Sliders size={12} />
                  <span>Configure</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'preview'}
                  onClick={() => setActiveTab('preview')}
                  className="qvault-pdf-segment-btn"
                >
                  <Eye size={12} />
                  <span>Preview</span>
                </button>
              </div>

              <button
                type="button"
                onClick={requestClose}
                aria-label="Close Stock PDF Studio"
                className="w-8 h-8 p-0 inline-flex items-center justify-center leading-none rounded-[4px] text-[#d8f8ea] hover:text-white hover:bg-white/10 transition cursor-pointer shrink-0"
              >
                <X size={18} className="block m-auto" />
              </button>
            </div>

            {/* Theme + DPI + Paper Format Controls (Order 3 full-width compact row on mobile, Order 2 inline on desktop) */}
            <div className="order-3 sm:order-2 w-full sm:w-auto flex items-center justify-between sm:justify-end gap-1.5 sm:gap-2 min-w-0 sm:ml-auto pt-1 sm:pt-0 border-t border-white/[0.06] sm:border-t-0">
              <div className="flex items-center gap-1.5 shrink-0">
                <div
                  role="group"
                  aria-label="PDF Color Mode"
                  data-testid="pdf-frameless-theme-group"
                  className="flex items-center gap-0.5 sm:gap-1 p-0 bg-transparent border-0 shrink-0"
                >
                  <button
                    type="button"
                    data-testid="pdf-toggle-dark"
                    onClick={() => handleSelectColorMode('dark')}
                    aria-pressed={pdfColorMode === 'dark'}
                    title="Dark PDF mode"
                    className={`qvault-frameless-mode-toggle px-1.5 sm:px-2 py-1 text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition whitespace-nowrap ${
                      pdfColorMode === 'dark'
                        ? 'text-[#a9f2d5]'
                        : 'text-[#d8f8ea]/70 hover:text-white'
                    }`}
                  >
                    <Moon size={12} />
                    <span className="hidden sm:inline">Dark</span>
                  </button>
                  <button
                    type="button"
                    data-testid="pdf-toggle-light"
                    onClick={() => handleSelectColorMode('light')}
                    aria-pressed={pdfColorMode === 'light'}
                    title="Light PDF mode"
                    className={`qvault-frameless-mode-toggle px-1.5 sm:px-2 py-1 text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition whitespace-nowrap ${
                      pdfColorMode === 'light'
                        ? 'text-[#e6fff5]'
                        : 'text-[#d8f8ea]/70 hover:text-white'
                    }`}
                  >
                    <Sun size={12} />
                    <span className="hidden sm:inline">Light</span>
                  </button>
                </div>

                <button
                  type="button"
                  data-testid="pdf-toggle-dpi-settings"
                  aria-pressed={showDpiSettings}
                  onClick={() => setShowDpiSettings((prev) => !prev)}
                  title="Toggle DPI settings in the PDF generator"
                  className="qvault-pdf-chip tabular-nums"
                >
                  <span>DPI</span>
                </button>
              </div>

              <select
                data-testid="pdf-unified-format-select"
                aria-label="PDF Page Size & DPI Format"
                title={showDpiSettings ? dynamicDpiInfo.formulaSummary : PAPER_SIZE_SPECS[paperSize].label}
                value={
                  showDpiSettings
                    ? `${paperSize}:${dpiMode === 'auto' ? 'auto' : manualDpi}`
                    : `${paperSize}:auto`
                }
                onChange={(e) => {
                  const [rawPaper, rawDpi] = e.target.value.split(':');
                  const nextPaper = (
                    PAPER_SIZE_OPTIONS.includes(rawPaper as PdfPaperSize)
                      ? rawPaper
                      : paperSize
                  ) as PdfPaperSize;
                  if (nextPaper !== paperSize) {
                    handleSelectPaperSize(nextPaper);
                  }
                  if (showDpiSettings) {
                    if (rawDpi === 'auto') {
                      handleSelectAutoDpi();
                    } else {
                      const parsedDpi = Number(rawDpi);
                      if (Number.isFinite(parsedDpi) && parsedDpi > 0) {
                        handleSelectManualDpi(parsedDpi);
                      }
                    }
                  }
                }}
                className="emerald-glass-select rounded-[4px] bg-[#020604] border border-[#a9f2d5]/32 h-7 px-2 text-xs font-mono font-bold text-[#e6fff5] focus:outline-none focus:border-[#a9f2d5] cursor-pointer tabular-nums min-w-0 max-w-[210px] sm:max-w-none"
              >
                {showDpiSettings
                  ? PAPER_SIZE_OPTIONS.map((sz) => {
                      const autoDpiForSize =
                        calculateDynamicExportDpi(sz).computedDpi;
                      const shortLbl = PAPER_SIZE_SPECS[sz].shortLabel;
                      return (
                        <optgroup
                          key={sz}
                          label={shortLbl}
                          className="bg-[#05110d] text-[#a9f2d5]"
                        >
                          <option
                            value={`${sz}:auto`}
                            className="bg-[#05110d] text-[#e6fff5]"
                          >
                            {shortLbl} · Auto ({autoDpiForSize} DPI)
                          </option>
                          {MANUAL_DPI_PRESETS.map((dpi) => (
                            <option
                              key={`${sz}:${dpi}`}
                              value={`${sz}:${dpi}`}
                              className="bg-[#05110d] text-white"
                            >
                              {shortLbl} · {dpi} DPI
                            </option>
                          ))}
                        </optgroup>
                      );
                    })
                  : PAPER_SIZE_OPTIONS.map((sz) => (
                      <option
                        key={sz}
                        value={`${sz}:auto`}
                        className="bg-[#05110d] text-[#e6fff5]"
                      >
                        {PAPER_SIZE_SPECS[sz].shortLabel}
                      </option>
                    ))}
              </select>
            </div>
          </div>
        </div>

        {/* Dual-Pane Cross-Fade Workspace Stage: Keeps Configure & Pre-Rendered Preview Mounted */}
        <div
          data-testid="pdf-dual-pane-stage"
          className="qvault-pdf-dual-pane-stage"
        >
          {/* Pane 1: Configure Workspace Structured into Three Clean Section Containers */}
          <div
            data-testid="pdf-configure-pane"
            data-pane-active={activeTab === 'configure' ? 'true' : 'false'}
            aria-hidden={activeTab !== 'configure'}
            className="qvault-pdf-pane-layer overflow-y-auto p-2.5 sm:p-4 space-y-2.5 sm:space-y-3 no-print"
          >
            {/* Section Container 1: Document Header, Subheader & Supporting Information */}
            <section
              data-testid="pdf-subheader-info-section"
              className="qvault-pdf-section-card shrink-0 p-3 sm:p-3.5 space-y-2"
            >
              {/* Primary Compact Row: Brand Header Input + Layout & Fields Drawer Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-1 min-w-[130px] sm:min-w-[170px]">
                  <label
                    htmlFor="pdf-header-title"
                    className="text-[11px] font-mono font-bold text-[#a9f2d5] uppercase tracking-wider shrink-0"
                  >
                    Header
                  </label>
                  <input
                    id="pdf-header-title"
                    aria-label="Brand Header"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Title"
                    className="w-full min-w-0 h-7 bg-black/80 border border-white/15 rounded-[4px] px-2.5 text-xs text-white focus:outline-none focus:border-[#a9f2d5]"
                  />
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    data-testid="pdf-toggle-advanced-options"
                    aria-pressed={showAdvancedLayoutOptions}
                    onClick={() => setShowAdvancedLayoutOptions((prev) => !prev)}
                    title="Expand or collapse secondary header, footer, and batch field options"
                    className="qvault-pdf-chip tabular-nums"
                  >
                    <span>Layout &amp; Fields</span>
                    <span>{showAdvancedLayoutOptions ? '▾' : '▸'}</span>
                  </button>
                </div>
              </div>

              {/* Collapsible Secondary Header, Subheader, Footer & Metadata Controls (Collapsed by Default on Android) */}
              <div
                data-testid="pdf-advanced-header-drawer"
                className={
                  showAdvancedLayoutOptions
                    ? 'space-y-2.5 pt-2 border-t border-white/10'
                    : 'hidden'
                }
              >
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="pdf-toggle-subheader"
                    onClick={() => setShowSubheader((prev) => !prev)}
                    aria-pressed={showSubheader}
                    title="Include or omit the subheader line on the generated PDF"
                    className="qvault-pdf-chip shrink-0"
                  >
                    Subheader
                  </button>
                  <input
                    id="pdf-header-subtitle"
                    aria-label="Subtitle"
                    type="text"
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                    placeholder="Subheader (e.g. Curated Stock & Botanical Menu)"
                    className={`w-full h-7 bg-black/80 border border-white/15 rounded-[4px] px-2.5 text-xs text-white focus:outline-none focus:border-[#a9f2d5] transition ${
                      showSubheader ? 'opacity-100' : 'opacity-45'
                    }`}
                  />
                </div>

                {/* Row 2: Supporting Information & Footer Note */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center pt-2 border-t border-white/10">
                  <div className="md:col-span-6 flex items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="pdf-toggle-header-info"
                      onClick={() => setShowHeaderInfoNote((prev) => !prev)}
                      aria-pressed={showHeaderInfoNote}
                      title="Include or omit the supporting information line beneath the subheader on the PDF"
                      className="qvault-pdf-chip shrink-0"
                    >
                      Info Line
                    </button>
                    <input
                      id="pdf-header-info-note"
                      aria-label="PDF Header Information Line"
                      type="text"
                      value={customHeaderInfo}
                      onChange={(e) => setCustomHeaderInfo(e.target.value)}
                      placeholder="Supporting info beneath subheader..."
                      className={`w-full h-7 bg-black/80 border border-white/15 rounded-[4px] px-2.5 text-xs text-white focus:outline-none focus:border-[#a9f2d5] transition ${
                        showHeaderInfoNote ? 'opacity-100' : 'opacity-45'
                      }`}
                    />
                  </div>

                  <div className="md:col-span-6 flex items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="pdf-toggle-footer-note"
                      onClick={() => setShowFooterNote((prev) => !prev)}
                      aria-pressed={showFooterNote}
                      title="Include or omit the footer allocation line on each PDF page"
                      className="qvault-pdf-chip shrink-0"
                    >
                      Footer Info
                    </button>
                    <input
                      id="pdf-footer-info-note"
                      type="text"
                      value={customFooterNote}
                      onChange={(e) => setCustomFooterNote(e.target.value)}
                      placeholder="Footer allocation note..."
                      aria-label="PDF Footer Note"
                      className={`w-full h-7 bg-black/80 border border-white/15 rounded-[4px] px-2.5 text-xs text-white focus:outline-none focus:border-[#a9f2d5] transition ${
                        showFooterNote ? 'opacity-100' : 'opacity-45'
                      }`}
                    />
                  </div>
                </div>

                {/* Row 3: Header Metadata Chips */}
                <div
                  data-testid="pdf-header-visibility-controls"
                  className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2"
                >
                  <span className="text-[11px] font-mono text-[#d8f8ea]/80">
                    Header Metadata
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="pdf-toggle-date-count"
                      onClick={() => setShowHeaderDateCount((p) => !p)}
                      aria-pressed={showHeaderDateCount}
                      className="qvault-pdf-chip"
                    >
                      Date &amp; Count
                    </button>
                    <button
                      type="button"
                      data-testid="pdf-toggle-client-badge"
                      onClick={() => setShowClientBadge((p) => !p)}
                      aria-pressed={showClientBadge}
                      className="qvault-pdf-chip"
                    >
                      Client Badge
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Section Container 2: Client Tier, Discount & Field Visibility */}
            <section
              data-testid="pdf-pricing-controls-section"
              className="qvault-pdf-section-card shrink-0 p-3 sm:p-3.5 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                {/* Target Customer Preset */}
                <div className="flex-1 min-w-[140px] sm:min-w-[200px]">
                  <select
                    id="pdf-customer-select"
                    aria-label="Client Tier Preset"
                    value={selectedCustomerId}
                    onChange={(e) => handleCustomerChange(e.target.value)}
                    className="emerald-glass-select w-full h-7 bg-black/80 border border-white/15 rounded-[4px] px-2.5 text-xs text-white focus:outline-none focus:border-[#a9f2d5]"
                  >
                    <option value="">Standard Retail</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.tier || 'Standard'})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Uniform Discount Segmented Switcher */}
                <div
                  role="group"
                  aria-label="Global Discount Preset"
                  className="qvault-pdf-segment-track"
                >
                  {[0, 5, 10, 15, 20].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      aria-pressed={discountPercent === pct}
                      onClick={() => setDiscountPercent(pct)}
                      className="qvault-pdf-segment-btn tabular-nums"
                    >
                      {pct === 0 ? 'Full' : `-${pct}%`}
                    </button>
                  ))}
                </div>
              </div>

              {/* Uniform Field Visibility Chip Strip (Collapsed by Default on Android unless Layout & Fields is expanded) */}
              <div
                data-testid="pdf-item-pricing-visibility-controls"
                className={
                  showAdvancedLayoutOptions
                    ? 'pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2'
                    : 'hidden'
                }
              >
                <span className="text-[11px] font-mono text-[#d8f8ea]/80">
                  Batch Fields
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowPricing((p) => !p)}
                    aria-pressed={showPricing}
                    className="qvault-pdf-chip"
                  >
                    Pricing
                  </button>

                  {showPricing && (
                    <button
                      type="button"
                      onClick={() => setShowHalfGramPricing((p) => !p)}
                      aria-pressed={showHalfGramPricing}
                      className="qvault-pdf-chip"
                    >
                      0.5g
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setShowStockQuantity((p) => !p)}
                    aria-pressed={showStockQuantity}
                    className="qvault-pdf-chip"
                  >
                    Qty
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowStrainOrigin((p) => !p)}
                    aria-pressed={showStrainOrigin}
                    className="qvault-pdf-chip"
                  >
                    Lineage
                  </button>

                  <button
                    type="button"
                    onClick={() => handleToggleTags(!showTags)}
                    aria-pressed={showTags}
                    className="qvault-pdf-chip"
                  >
                    Tags
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowTastingNotes((p) => !p)}
                    aria-pressed={showTastingNotes}
                    className="qvault-pdf-chip"
                  >
                    Notes
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowPotencyRating((p) => !p)}
                    aria-pressed={showPotencyRating}
                    className="qvault-pdf-chip"
                  >
                    Ratings
                  </button>
                </div>
              </div>
            </section>

            {/* Section Container 3: Batch Selection Filters & Hairline-Divided Checklist */}
            <section
              data-testid="pdf-batch-selection-section"
              className="qvault-pdf-section-card shrink-0 p-3 sm:p-3.5 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <div
                    role="group"
                    aria-label="Reservation Scope"
                    className="qvault-pdf-segment-track"
                  >
                    <button
                      type="button"
                      aria-pressed={reservationFilter === 'NON_RESERVED'}
                      onClick={() => setReservationFilter('NON_RESERVED')}
                      className="qvault-pdf-segment-btn tabular-nums"
                    >
                      Open ({nonReservedCount})
                    </button>
                    <button
                      type="button"
                      aria-pressed={reservationFilter === 'ALL'}
                      onClick={() => setReservationFilter('ALL')}
                      className="qvault-pdf-segment-btn tabular-nums"
                    >
                      All ({nonReservedCount + reservedCount})
                    </button>
                    <button
                      type="button"
                      aria-pressed={reservationFilter === 'RESERVED'}
                      onClick={() => setReservationFilter('RESERVED')}
                      className="qvault-pdf-segment-btn tabular-nums"
                    >
                      Reserved ({reservedCount})
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setExcludePersonal((prev) => !prev)}
                    aria-pressed={excludePersonal}
                    className="qvault-pdf-chip tabular-nums"
                  >
                    <EyeOff size={12} />
                    <span>Hide Personal ({personalCount})</span>
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleSelectAllVisible(true)}
                    className="qvault-pdf-chip"
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectAllVisible(false)}
                    className="qvault-pdf-chip"
                  >
                    Clear
                  </button>
                </div>
              </div>

              {/* Uniform Category Filter Strip */}
              <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-white/10 pb-0.5">
                <button
                  type="button"
                  aria-pressed={categoryFilter === 'ALL'}
                  onClick={() => setCategoryFilter('ALL')}
                  className="qvault-pdf-chip tabular-nums"
                >
                  All ({visibleProducts.length})
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    aria-pressed={
                      categoryFilter.toLowerCase() === cat.name.toLowerCase()
                    }
                    onClick={() => setCategoryFilter(cat.name)}
                    className="qvault-pdf-chip"
                  >
                    <span>{cat.icon}</span>
                    <span>{cat.name}</span>
                  </button>
                ))}
              </div>

              {/* Hairline-Divided Product Checklist & Unboxed Inline Price / Note Overrides */}
              <div
                data-testid="pdf-hairline-product-list"
                className="divide-y divide-white/10 border-t border-white/10 max-h-[240px] sm:max-h-[360px] overflow-y-auto pr-1"
              >
                {visibleProducts.map((p) => {
                  const math = computeProductPricingMath(p);
                  const ov = overrides[p.id] || {
                    included: true,
                    customPrice1g: math.sellPrice1g,
                    customPriceHalfGram: math.sellPriceHalfGram,
                  };
                  const isIncluded = ov.included !== false;
                  const dossier = formatCleanPdfProductNote(
                    p,
                    logs,
                    ov.customNote
                  );
                  const reserved = isProductReserved(p);

                  return (
                    <div
                      key={p.id}
                      className={`py-2.5 px-1 transition space-y-1.5 ${
                        isIncluded ? 'opacity-100' : 'opacity-45'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => toggleProductIncluded(p.id)}
                          className="flex items-center gap-2 text-left min-w-0 flex-1 cursor-pointer"
                        >
                          {isIncluded ? (
                            <CheckSquare
                              size={15}
                              className="text-[#a9f2d5] shrink-0"
                            />
                          ) : (
                            <Square
                              size={15}
                              className="text-[#d8f8ea]/50 shrink-0"
                            />
                          )}
                          <div className="min-w-0 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className="text-xs font-bold text-white truncate">
                              {p.name}
                            </span>
                            <span className="text-[11px] text-[#d8f8ea]/80 tabular-nums">
                              · {p.category}
                            </span>
                            <span className="text-[11px] font-mono font-semibold text-[#a9f2d5] tabular-nums whitespace-nowrap">
                              ·{' '}
                              {formatPdfQuantityText(
                                p.stock,
                                p.unit || 'g',
                                true
                              )}
                            </span>
                            {reserved && (
                              <span className="text-[10px] font-semibold text-amber-300">
                                · Reserved
                              </span>
                            )}
                          </div>
                        </button>

                        {showPricing && isIncluded && (
                          <div
                            data-testid="pdf-unboxed-inline-price-group"
                            className="flex flex-wrap items-center gap-2.5 shrink-0 self-end sm:self-center"
                          >
                            <div className="flex items-center gap-1 border-b border-white/20 focus-within:border-[#a9f2d5] px-1 py-0.5">
                              <span className="text-[10px] font-mono text-[#d8f8ea] whitespace-nowrap">
                                1{' '}
                                {p.unit === 'units'
                                  ? 'unit'
                                  : p.unit === 'jars'
                                  ? 'jar'
                                  : p.unit || 'g'}{' '}
                                $
                              </span>
                              <input
                                type="number"
                                step="1"
                                min="0"
                                aria-label={`${p.name} 1g price`}
                                value={ov.customPrice1g ?? math.sellPrice1g}
                                onChange={(e) =>
                                  updateProductCustomPrice(
                                    p.id,
                                    'customPrice1g',
                                    e.target.value
                                  )
                                }
                                className="w-14 bg-transparent border-0 text-xs font-mono font-bold text-[#a9f2d5] focus:outline-none text-right tabular-nums"
                              />
                            </div>
                            {showHalfGramPricing && (
                              <div className="flex items-center gap-1 px-1 py-0.5">
                                <span className="text-[10px] font-mono text-[#d8f8ea] whitespace-nowrap">
                                  0.5g $
                                </span>
                                <span className="text-xs font-mono font-semibold text-white tabular-nums">
                                  {(
                                    ov.customPriceHalfGram ??
                                    math.sellPriceHalfGram
                                  ).toFixed(2)}
                                </span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {showTastingNotes && isIncluded && (
                        <div className="w-full pl-6">
                          <AutoFitNoteTextarea
                            aria-label={`${p.name} PDF tasting note`}
                            value={
                              ov.customNote !== undefined
                                ? ov.customNote
                                : dossier.cleanBody
                            }
                            onChange={(val) =>
                              updateProductCustomNote(p.id, val)
                            }
                            minRows={1}
                            maxRows={2}
                            placeholder="Note..."
                            className="w-full bg-black/45 border border-white/10 focus:border-[#a9f2d5]/50 rounded-[4px] px-2.5 py-1 text-[#e6fff5] focus:outline-none"
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Pane 2: Pre-Rendered All-Vector Sheet Preview Layer (Zero-Jerk Cross-Fade) */}
          <div
            data-testid="pdf-preview-pane"
            data-pane-active={activeTab === 'preview' ? 'true' : 'false'}
            aria-hidden={activeTab !== 'preview'}
            className="qvault-pdf-pane-layer bg-[#050709]"
          >
            <div className="px-4 sm:px-5 py-2 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-[#d8f8ea] no-print">
              <span className="font-mono tabular-nums">
                {pagePreviewUrls.length}{' '}
                {pagePreviewUrls.length === 1 ? 'page' : 'pages'} ·{' '}
                {PAPER_SIZE_SPECS[paperSize].shortLabel} ·{' '}
                {pdfColorMode === 'light' ? 'Light' : 'Dark'}
                {showDpiSettings ? ` · ${effectiveDpi} DPI` : ''}
              </span>

              <div className="flex flex-wrap items-center gap-2 ml-auto">
                <div className="qvault-pdf-segment-track">
                  <button
                    type="button"
                    aria-label="Zoom out preview"
                    onClick={() => setPreviewZoom((z) => Math.max(70, z - 15))}
                    className="qvault-pdf-segment-btn px-2"
                  >
                    <ZoomOut size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewZoom(100)}
                    className="qvault-pdf-segment-btn tabular-nums"
                  >
                    {previewZoom}%
                  </button>
                  <button
                    type="button"
                    aria-label="Zoom in preview"
                    onClick={() => setPreviewZoom((z) => Math.min(145, z + 15))}
                    className="qvault-pdf-segment-btn px-2"
                  >
                    <ZoomIn size={13} />
                  </button>
                </div>
              </div>
            </div>

            <div
              className={`flex-1 overflow-y-auto p-3 sm:p-5 flex flex-col items-center gap-5 pdf-printable-canvas ${
                pdfColorMode === 'light' ? 'pdf-print-light-sheet' : ''
              }`}
            >
              {pagePreviewUrls.length > 0 ? (
                pagePreviewUrls.map((dataUrl, idx) => (
                  <div
                    key={idx}
                    style={{
                      width: `${Math.min(100, previewZoom)}%`,
                      maxWidth: `${Math.round(780 * (previewZoom / 100))}px`,
                    }}
                    className="w-full transition-opacity duration-150 flex flex-col items-center gap-1.5"
                  >
                    <div
                      style={{ aspectRatio: paperAspectStyle }}
                      className={`w-full rounded-[6px] overflow-hidden border shadow-[0_20px_60px_rgba(0,0,0,0.9)] ${
                        pdfColorMode === 'light'
                          ? 'bg-white border-slate-300 pdf-print-light-sheet'
                          : 'bg-black border-[#a9f2d5]/25'
                      }`}
                    >
                      <img
                        src={dataUrl}
                        alt={`Page ${idx + 1} of ${pagePreviewUrls.length}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain block select-none"
                      />
                    </div>
                    <span className="text-[11px] font-mono text-[#d8f8ea]/70 tabular-nums no-print">
                      {idx + 1}/{pagePreviewUrls.length} ·{' '}
                      {PAPER_SIZE_SPECS[paperSize].shortLabel}
                      {showDpiSettings ? ` · ${effectiveDpi} DPI` : ''}
                    </span>
                  </div>
                ))
              ) : (
                <div
                  style={{
                    width: `${Math.min(100, previewZoom)}%`,
                    maxWidth: `${Math.round(780 * (previewZoom / 100))}px`,
                    aspectRatio: paperAspectStyle,
                  }}
                  className="w-full rounded-[6px] border border-[#a9f2d5]/20 bg-black/70 flex flex-col items-center justify-center gap-2"
                >
                  <RefreshCw size={18} className="animate-spin text-[#a9f2d5]" />
                  <span className="text-[11px] font-mono text-[#d8f8ea]/75">
                    Rendering vector sheet...
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Distilled Bottom Export Bar: Compact Pinned Safe-Area Bar with Password Gate + Print Light + Primary Export CTA */}
        <div
          data-modal-footer-bar="true"
          className="shrink-0 qvault-geometric-action-bar flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 no-print"
        >
          <div className="flex items-center gap-2 min-w-0 flex-1 sm:flex-initial">
            <span className="hidden md:inline text-[11px] font-mono text-[#d8f8ea]/80 tabular-nums whitespace-nowrap">
              {includedProducts.length} items ·{' '}
              {PAPER_SIZE_SPECS[paperSize].shortLabel} ·{' '}
              {showPricing ? 'Priced' : 'No Prices'}
              {showDpiSettings ? ` · ${effectiveDpi} DPI` : ''}
            </span>
            <div className="relative flex items-center w-full sm:w-44 min-w-[104px] max-w-[180px] sm:max-w-none">
              <input
                ref={exportPasswordInputRef}
                type="text"
                data-masked={showExportPassword ? 'false' : 'true'}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                data-lpignore="true"
                data-1p-ignore="true"
                data-bwignore="true"
                data-form-type="other"
                aria-autocomplete="none"
                data-testid="pdf-export-master-password-input"
                aria-label="Vault Master Password for PDF Export"
                defaultValue=""
                placeholder="Password"
                className="qvault-masked-secret-input w-full min-w-0 bg-[#020604] border border-[#e6fff5]/22 rounded-[4px] pl-2.5 pr-7 py-1.5 text-xs font-mono text-[#e6fff5] focus:outline-none"
              />
              <button
                type="button"
                data-testid="pdf-export-password-eye-toggle"
                aria-label={
                  showExportPassword
                    ? 'Hide Master Password'
                    : 'Show Master Password'
                }
                onClick={() => setShowExportPassword((prev) => !prev)}
                className="password-eye-toggle-btn text-[#d8f8ea] hover:text-white rounded p-1 transition-colors cursor-pointer"
              >
                {showExportPassword ? <EyeOff size={13} /> : <Eye size={13} />}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 ml-auto">
            <button
              type="button"
              data-testid="pdf-print-light-btn"
              disabled={isGenerating || includedProducts.length === 0}
              onClick={handlePrintLightSheet}
              title="Switch to Light theme and open print dialog"
              className="qvault-obsidian-ghost-cancel-btn text-xs whitespace-nowrap !px-2.5 sm:!px-3"
            >
              <Printer size={13} className="shrink-0" />
              <span>Print Light</span>
            </button>

            <button
              type="button"
              data-testid="pdf-primary-export-btn"
              disabled={isGenerating || includedProducts.length === 0}
              onClick={() => generateAndSavePdf()}
              className="qvault-emerald-liquid-cta-btn text-xs whitespace-nowrap !px-2.5 sm:!px-3.5"
            >
              <Download size={13} className="shrink-0" />
              <span>
                Export {pdfColorMode === 'light' ? 'Light' : 'Dark'} PDF
                {showDpiSettings ? ` (${effectiveDpi} DPI)` : ''}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
