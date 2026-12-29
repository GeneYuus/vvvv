import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import type { ApothecaryState } from '../types.ts';
import {
  isRunningInWebPreview,
  isRunningInAndroidApk,
  type PlatformDesignMode,
} from '../utils/platform.ts';
import { downloadAndroidApk } from '../utils/downloadApk.ts';
import {
  ShieldCheck,
  Lock,
  KeyRound,
  Cpu,
  Monitor,
  Smartphone,
  HardDrive,
  Download,
  Upload,
  RefreshCw,
  Sparkles,
  Eye,
  EyeOff,
  RotateCcw,
  FileText,
  FileCode2,
  Trash2,
  Layers,
  FolderOpen,
  CheckCircle2,
  Check,
  X,
} from 'lucide-react';
import {
  mergePlainTextVaultBatches,
  computeProductPricingMath,
  loadCanopyAtmosphericPreset,
  saveCanopyAtmosphericPreset,
  loadDesktopShortcutBindingsConfig,
  saveDesktopShortcutBindingsConfig,
  getHardwareKeystoreAttestationChainSpec,
  type CanopyAtmosphericPreset,
  type DesktopShortcutBindingsConfig,
  type BatchMergeMode,
  type DualJsonBatchMergeSummary,
} from '../utils/apothecaryStore.ts';
import {
  EmeraldGlassSaveInPlaceSvg,
} from './EmeraldGlassIcons.tsx';
import { VoronoiPageHeaderBanner } from './VoronoiPageHeaderBanner.tsx';
import {
  APP_BACKDROP_SLOTS,
  BACKDROP_ANIMATION_CATALOG,
  BACKDROP_CONFIG_CHANGED_EVENT,
  CLIFFORD_PALETTE_OPTIONS,
  isCliffordTorusMode,
  loadBackdropCustomizationConfig,
  resetBackdropCustomizationConfig,
  saveBackdropCustomizationConfig,
  setMobileAnimatedHeadersEnabled,
  updateSlotBackdropSetting,
  type AppBackdropSlot,
  type BackdropCustomizationConfig,
} from '../utils/cliffordTorusShaderLibrary.ts';
import {
  loadVaultSecurityConfig,
  saveVaultSecurityConfig,
  getUnlockedVaultSession,
  setUnlockedVaultSession,
  analyzePasswordStrength,
  generateQuantumPassphrase,
  createPasswordVerifier,
  verifyPasswordAgainstConfig,
  saveLocalEncryptedVaultEnvelope,
  purgePlaintextFromLocalDisk,
  encryptVaultState,
  resetVaultSecurityAndCredentials,
  verifyCryptographicAuditChain,
  extractDomInputToUtf8Bytes,
  zeroizeVaultBytes,
  KdfHardeningLevel,
} from '../utils/quantumCrypto.ts';
import {
  emergencyCloseDatabaseAndRevokeBiometrics,
  runZeroPlaintextSecurityAudit,
  formatLeaseCountdown,
  DYNAMIC_TIMEOUT_PRESETS,
  loadPreferredDynamicTimeoutHours,
  configureOrUpdateQuickPinInSettings,
  isValidQuickPin,
  loadAutoLockTaskConfig,
  saveAutoLockTaskConfig,
} from '../utils/biometricQuickUnlock.ts';
import {
  linkLiveLocalSyncFile,
  openAndLinkExistingLocalSyncFile,
  writeLiveLocalSyncFileIfLinked,
  syncVaultToLocalFile,
  commitImportedVaultState,
  readImportedVaultFileText,
  saveLocalEncryptedVaultMirror,
  hasLiveLocalSyncHandle,
  getLiveLocalSyncFilename,
  loadFileSyncMeta,
  loadAutoBackupConfig,
  saveAutoBackupConfig,
  loadRollingAutoBackups,
  createRollingAutoBackup,
  restoreRollingAutoBackup,
  deleteRollingAutoBackup,
  downloadRollingAutoBackup,
  canUseFileSystemAccessPicker,
  triggerNativeFileInput,
  exportZeroUserdataLegacyLlmTemplate,
  requestImmediateDesktopWriteAccess,
  clearStaleFileHandleIfFilenameMismatch,
  getBuildStampInfo,
  getFileSyncDiagnosticLogs,
  clearFileSyncDiagnosticLogs,
  copyFileSyncDiagnosticsToClipboard,
  exportFileSyncDiagnosticsDump,
  openFileSyncDiagnosticsModal,
  getDiagnosticStoreRevision,
  MAX_FILESYNC_DIAG_LINES,
  FILESYNC_DIAG_UPDATED_EVENT,
  getEffectiveAndroidVaultRelativePath,
  getEffectiveSnapshotSubfolderPath,
  relocateActiveVaultFolderAndSaveNow,
  pickCustomRollingSnapshotDirectory,
  resetRollingSnapshotDirectoryToSandbox,
  hasNativeAndroidSafBridge,
  isAndroidCustomSnapshotFolderConfigured,
  encryptAndExportMergedVaultArchive,
  registerEphemeralStagingBufferScrubber,
  resolveVaultMergeSlotPayload,
  bindAndroidDownloadsSnapshotSubfolder,
  importRollingSnapshotFromFile,
  type AutoBackupIntervalMinutes,
} from '../utils/fileSync.ts';
import { useRegisterWorkspaceModal } from '../utils/modalCoordinator.ts';
import { GeometricSigilLogo } from './GeometricSigilLogo.tsx';
import { AngularCollapsibleSection } from './AngularCollapsibleSection.tsx';
import {
  FullVaultPlainTextExportModal,
  EmeraldGlassPlainTextExportSvg,
} from './FullVaultPlainTextExportModal.tsx';
interface SettingsViewProps {
  state: ApothecaryState;
  designMode: PlatformDesignMode;
  searchQuery?: string;
  searchScope?: string;
  onChangeDesignMode?: (mode: PlatformDesignMode) => void;
  onOpenLocalVaultManager: () => void;
  onOpenWindowsApp: () => void;
  onOpenAndroidApk: () => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  onResetSample: () => void;
  onRestoreState?: (restored: ApothecaryState) => void;
  isLocalSyncActive: boolean;
  localSyncLabel?: string | null;
  showToast: (msg: string, isError?: boolean) => void;
  onOpenStockPdf?: () => void;
  onReplayIntro?: () => void;
  onOpenCategoryManager?: () => void;
  onLockToQuickPin?: () => void;
  onExportLegacyTemplate?: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  state,
  designMode,
  searchQuery = '',
  searchScope = 'ALL',
  onOpenLocalVaultManager,
  onOpenWindowsApp,
  onOpenAndroidApk,
  onExportJson,
  onImportJson,
  onResetSample,
  onRestoreState,
  showToast,
  onReplayIntro,
  onLockToQuickPin,
  onExportLegacyTemplate,
}) => {
  const isFluent = designMode === 'windows-fluent';
  const surfaceCardClass = isFluent ? 'fluent-mica-surface' : 'm3-tonal-surface';

  const [securityConfig, setSecurityConfig] = useState(() => loadVaultSecurityConfig());
  const [unlockedSession, setUnlockedSession] = useState(() => getUnlockedVaultSession());
  const [canopyPreset, setCanopyPreset] = useState<CanopyAtmosphericPreset>(() =>
    loadCanopyAtmosphericPreset()
  );
  const [backdropConfig, setBackdropConfig] =
    useState<BackdropCustomizationConfig>(() =>
      loadBackdropCustomizationConfig()
    );
  const [selectedBackdropSlot, setSelectedBackdropSlot] =
    useState<AppBackdropSlot>('lock_screen');
  const [shortcutBindings, setShortcutBindings] =
    useState<DesktopShortcutBindingsConfig>(() =>
      loadDesktopShortcutBindingsConfig()
    );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncBackdropCfg = (evt: Event) => {
      const customEvt = evt as CustomEvent<{ config?: BackdropCustomizationConfig }>;
      setBackdropConfig(customEvt.detail?.config ?? loadBackdropCustomizationConfig());
    };
    window.addEventListener(BACKDROP_CONFIG_CHANGED_EVENT, syncBackdropCfg);
    return () => window.removeEventListener(BACKDROP_CONFIG_CHANGED_EVENT, syncBackdropCfg);
  }, []);

  // Concise Master Password form state
  const [currentPasswordInput, setCurrentPasswordInput] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordHintInput, setPasswordHintInput] = useState(
    securityConfig.passwordHint || ''
  );
  const [kdfLevelInput, setKdfLevelInput] = useState<KdfHardeningLevel>(
    securityConfig.kdfLevel || 'high'
  );
  const [showPasswords, setShowPasswords] = useState(false);

  // 4-Digit Quick PIN & Dynamic Timeout state (configured exclusively in Settings)
  const [quickPinInput, setQuickPinInput] = useState('');
  const [showQuickPin, setShowQuickPin] = useState(false);
  const [selectedTimeoutHours, setSelectedTimeoutHours] = useState<number>(() =>
    loadPreferredDynamicTimeoutHours()
  );
  const [savingQuickPin, setSavingQuickPin] = useState(false);
  const [autoLockTaskCfg, setAutoLockTaskCfg] = useState(() =>
    loadAutoLockTaskConfig()
  );

  const [syncingNow, setSyncingNow] = useState(false);
  const [isFullPlainTextExportOpen, setIsFullPlainTextExportOpen] =
    useState(false);
  const [plainTextExportFormat, setPlainTextExportFormat] = useState<
    'llm_text' | 'json'
  >('llm_text');
  const diagExportPasswordInputRef = useRef<HTMLInputElement | null>(null);
  const [showDiagPassword, setShowDiagPassword] = useState(false);
  useEffect(() => {
    const scrubDiagInput = () => {
      if (diagExportPasswordInputRef.current) {
        diagExportPasswordInputRef.current.value = '';
      }
      setShowDiagPassword(false);
    };
    const unregister = registerEphemeralStagingBufferScrubber(scrubDiagInput);
    return () => {
      unregister();
      scrubDiagInput();
    };
  }, []);
  const [auditReport, setAuditReport] = useState(() =>
    runZeroPlaintextSecurityAudit()
  );
  const [liveFileName, setLiveFileName] = useState<string | null>(() =>
    getLiveLocalSyncFilename()
  );

  // Dual Encrypted .QVAULT / Plain-Text .JSON / LLM .TXT Vault Batch Merger State
  const [batchMergerMode, setBatchMergerMode] =
    useState<BatchMergeMode>('archive_prior');
  const [batchMergerPrevMode, setBatchMergerPrevMode] = useState<
    'active_vault' | 'file_or_paste'
  >('active_vault');
  const [batchMergerNewMode, setBatchMergerNewMode] = useState<
    'active_vault' | 'file_or_paste'
  >('file_or_paste');
  const [batchMergerPrevJson, setBatchMergerPrevJson] = useState('');
  const [batchMergerPrevFilename, setBatchMergerPrevFilename] = useState('');
  const [batchMergerPrevSlotPw, setBatchMergerPrevSlotPw] = useState('');
  const [showPrevSlotPw, setShowPrevSlotPw] = useState(false);
  const [prevSlotResolution, setPrevSlotResolution] = useState<{
    ok: boolean;
    state?: ApothecaryState;
    isEncryptedEnvelope: boolean;
    needsPassword: boolean;
    unlockedWithSessionPassword?: boolean;
    strippedCreationOptionsCount?: number;
    formatLabel: string;
    error?: string;
  } | null>(null);

  const [batchMergerNewJson, setBatchMergerNewJson] = useState('');
  const [batchMergerNewFilename, setBatchMergerNewFilename] = useState('');
  const [batchMergerNewSlotPw, setBatchMergerNewSlotPw] = useState('');
  const [showNewSlotPw, setShowNewSlotPw] = useState(false);
  const [newSlotResolution, setNewSlotResolution] = useState<{
    ok: boolean;
    state?: ApothecaryState;
    isEncryptedEnvelope: boolean;
    needsPassword: boolean;
    unlockedWithSessionPassword?: boolean;
    strippedCreationOptionsCount?: number;
    formatLabel: string;
    error?: string;
  } | null>(null);

  const [selectedCarryoverIds, setSelectedCarryoverIds] = useState<string[]>([]);
  const [incomingInStockOnly, setIncomingInStockOnly] = useState<boolean>(true);
  const [forceOpenBackupMerger, setForceOpenBackupMerger] = useState(false);

  // Android Snapshot Folder & Snapshot File Import Modals
  const [isAndroidSnapshotFolderModalOpen, setIsAndroidSnapshotFolderModalOpen] =
    useState(false);
  const [androidSnapshotSubfolderInput, setAndroidSnapshotSubfolderInput] =
    useState<string>(
      () => loadAutoBackupConfig().snapshotSubfolder || 'QVaultSnapshots'
    );
  const [pendingSnapshotImportFile, setPendingSnapshotImportFile] =
    useState<File | null>(null);
  const [pendingSnapshotPassword, setPendingSnapshotPassword] = useState('');
  const [showPendingSnapshotPw, setShowPendingSnapshotPw] = useState(false);
  const [pendingSnapshotError, setPendingSnapshotError] = useState<
    string | null
  >(null);
  const snapshotFileInputRef = useRef<HTMLInputElement>(null);

  useRegisterWorkspaceModal(
    isAndroidSnapshotFolderModalOpen ||
      Boolean(pendingSnapshotImportFile)
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onFocusMerger = () => {
      setForceOpenBackupMerger(true);
    };
    window.addEventListener('qvault:focus-batch-merger', onFocusMerger);
    return () =>
      window.removeEventListener('qvault:focus-batch-merger', onFocusMerger);
  }, []);
  const [batchMergerLabel, setBatchMergerLabel] = useState(
    () => `Archived Batch · ${new Date().toISOString().slice(0, 10)}`
  );
  const [batchMergerSummary, setBatchMergerSummary] =
    useState<DualJsonBatchMergeSummary | null>(null);
  const [batchMergerError, setBatchMergerError] = useState<string | null>(null);
  const prevBatchFileInputRef = useRef<HTMLInputElement>(null);
  const newBatchFileInputRef = useRef<HTMLInputElement>(null);
  const [syncMeta, setSyncMeta] = useState(() => loadFileSyncMeta());
  const [autoBackupCfg, setAutoBackupCfg] = useState(() => loadAutoBackupConfig());
  const [vaultFolderDraft, setVaultFolderDraft] = useState<string>(
    () => loadAutoBackupConfig().vaultFolder || ''
  );
  const [snapshotSubfolderDraft, setSnapshotSubfolderDraft] = useState<string>(
    () => loadAutoBackupConfig().snapshotSubfolder || 'QVaultSnapshots'
  );
  const [relocatingFolder, setRelocatingFolder] = useState(false);
  const [rollingBackups, setRollingBackups] = useState(() =>
    loadRollingAutoBackups()
  );
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [diagLinesCount, setDiagLinesCount] = useState<number>(
    () => getFileSyncDiagnosticLogs().length
  );
  const buildStamp = getBuildStampInfo();

  // Auto-resolve Slot 1 uploaded/pasted vault payload (plain .json, LLM .txt, or encrypted .qvault)
  useEffect(() => {
    let cancelled = false;
    if (!batchMergerPrevJson.trim()) {
      setPrevSlotResolution(null);
      return;
    }
    void resolveVaultMergeSlotPayload(batchMergerPrevJson).then((res) => {
      if (!cancelled) {
        setPrevSlotResolution(res);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [batchMergerPrevJson]);

  // Auto-resolve Slot 2 uploaded/pasted vault payload (plain .json, LLM .txt, or encrypted .qvault)
  useEffect(() => {
    let cancelled = false;
    if (!batchMergerNewJson.trim()) {
      setNewSlotResolution(null);
      return;
    }
    void resolveVaultMergeSlotPayload(batchMergerNewJson).then((res) => {
      if (!cancelled) {
        setNewSlotResolution(res);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [batchMergerNewJson]);

  const effectivePrevMergeState: ApothecaryState | null =
    batchMergerPrevMode === 'active_vault'
      ? state
      : prevSlotResolution?.ok && prevSlotResolution.state
      ? prevSlotResolution.state
      : null;

  const effectiveNewMergeState: ApothecaryState | null =
    batchMergerNewMode === 'active_vault'
      ? state
      : newSlotResolution?.ok && newSlotResolution.state
      ? newSlotResolution.state
      : null;

  const prevStateSignature = useMemo(() => {
    if (!effectivePrevMergeState) return 'none';
    return [
      batchMergerPrevMode,
      batchMergerPrevFilename,
      ...effectivePrevMergeState.products.map(
        (p) => `${p.id}:${Number(p.stock || 0)}:${Boolean(p.isArchived)}`
      ),
    ].join('|');
  }, [effectivePrevMergeState, batchMergerPrevMode, batchMergerPrevFilename]);

  // Automatically pre-select all items with remaining stock > 0 in Slot 1 for carryover
  useEffect(() => {
    if (!effectivePrevMergeState) {
      setSelectedCarryoverIds([]);
      return;
    }
    const autoIds = effectivePrevMergeState.products
      .filter(
        (p) =>
          (Number(p.stock) || 0) > 0 ||
          (Array.isArray(p.cartStrains) &&
            p.cartStrains.some((s) => (Number(s.count) || 0) > 0))
      )
      .map((p) => p.id);
    setSelectedCarryoverIds(autoIds);
  }, [prevStateSignature]);

  useEffect(() => {
    return registerEphemeralStagingBufferScrubber(() => {
      setBatchMergerPrevJson('');
      setBatchMergerPrevFilename('');
      setBatchMergerPrevSlotPw('');
      setPrevSlotResolution(null);
      setBatchMergerNewJson('');
      setBatchMergerNewFilename('');
      setBatchMergerNewSlotPw('');
      setNewSlotResolution(null);
      setPendingSnapshotImportFile(null);
      setPendingSnapshotPassword('');
      if (diagExportPasswordInputRef.current) {
        diagExportPasswordInputRef.current.value = '';
      }
      setShowDiagPassword(false);
      setQuickPinInput('');
    });
  }, []);

  useEffect(() => {
    const refreshBackups = () => {
      const latestCfg = loadAutoBackupConfig();
      setAutoBackupCfg(latestCfg);
      setVaultFolderDraft(latestCfg.vaultFolder || '');
      setSnapshotSubfolderDraft(latestCfg.snapshotSubfolder || 'QVaultSnapshots');
      setRollingBackups(loadRollingAutoBackups());
    };
    const refreshDiag = () => {
      setDiagLinesCount(getFileSyncDiagnosticLogs().length);
    };
    window.addEventListener('re-auto-backup-updated', refreshBackups);
    window.addEventListener(FILESYNC_DIAG_UPDATED_EVENT, refreshDiag);
    return () => {
      window.removeEventListener('re-auto-backup-updated', refreshBackups);
      window.removeEventListener(FILESYNC_DIAG_UPDATED_EVENT, refreshDiag);
    };
  }, []);

  const handleApplyAndSaveVaultFolder = async () => {
    const freshCfg = loadVaultSecurityConfig();
    const freshSess = getUnlockedVaultSession();
    if (!freshCfg.isConfigured || !freshSess?.password) {
      const updatedCfg = saveAutoBackupConfig({
        vaultFolder: vaultFolderDraft,
        snapshotSubfolder: snapshotSubfolderDraft,
      });
      setAutoBackupCfg(updatedCfg);
      setVaultFolderDraft(updatedCfg.vaultFolder || '');
      setSnapshotSubfolderDraft(
        updatedCfg.snapshotSubfolder || 'QVaultSnapshots'
      );
      showToast(
        `Folder path updated to Downloads/${getEffectiveSnapshotSubfolderPath(
          updatedCfg
        )}/. Unlock Master Password to write active vault immediately.`
      );
      return;
    }

    setRelocatingFolder(true);
    try {
      const res = await relocateActiveVaultFolderAndSaveNow(
        vaultFolderDraft,
        snapshotSubfolderDraft,
        state,
        freshSess.password
      );
      setAutoBackupCfg(res.config);
      setVaultFolderDraft(res.config.vaultFolder || '');
      setSnapshotSubfolderDraft(
        res.config.snapshotSubfolder || 'QVaultSnapshots'
      );
      setRollingBackups(loadRollingAutoBackups());
      setSyncMeta(loadFileSyncMeta());
      setLiveFileName(getLiveLocalSyncFilename());
      if (res.success) {
        showToast(
          `Saved active vault (${res.activeSavedPath}) & snapshot (${res.snapshotSavedPath})!`
        );
      } else {
        showToast(
          res.error || 'Failed to write vault to configured folder.',
          true
        );
      }
    } catch (err: any) {
      showToast(
        err?.message || 'Failed to save active vault to new folder.',
        true
      );
    } finally {
      setRelocatingFolder(false);
    }
  };

  const handleCreateManualSnapshot = async () => {
    try {
      const snap = await createRollingAutoBackup(state, 'Manual Snapshot', true);
      setRollingBackups(loadRollingAutoBackups());
      setAutoBackupCfg(loadAutoBackupConfig());
      showToast(
        `Saved encrypted snapshot (${snap.itemCount} batches · $${snap.totalCostBasis.toFixed(
          2
        )})!`
      );
    } catch (err: any) {
      showToast(
        err?.message ||
          'Master Password must be configured and unlocked to save encrypted snapshots.',
        true
      );
    }
  };

  const handleRestoreSnapshot = async (snapshotId: string) => {
    await createRollingAutoBackup(state, 'Pre-Restore Safety Snapshot', true).catch(
      () => {}
    );
    const res = await restoreRollingAutoBackup(
      snapshotId,
      unlockedSession?.password
    );
    if (res.success && res.state) {
      if (onRestoreState) {
        onRestoreState(res.state);
      }
      setRollingBackups(loadRollingAutoBackups());
      showToast('Restored vault from encrypted rolling snapshot!');
    } else if (res.needsPassword) {
      onOpenLocalVaultManager();
      showToast(
        'Enter your Master Password in Local Vault File Manager to restore this encrypted snapshot.'
      );
    } else {
      showToast(res.error || 'Could not restore snapshot.', true);
    }
  };

  const pwAnalysis = analyzePasswordStrength(newPassword);

  const handleLinkLiveLocalFile = async () => {
    const res = await linkLiveLocalSyncFile(state);
    setLiveFileName(getLiveLocalSyncFilename());
    setSyncMeta(loadFileSyncMeta());
    if (res.success) {
      showToast(
        res.linked
          ? `Linked live encrypted sync file (${res.filename}) — edits auto-encrypt & save immediately!`
          : `Saved encrypted local sync file (${res.filename})!`
      );
    } else if (res.error && res.error !== 'File selection cancelled.') {
      showToast(res.error, true);
    }
  };

  const handleOneClickFullBackupSync = async () => {
    const preflightHandlePromise = requestImmediateDesktopWriteAccess(
      liveFileName,
      true
    );
    const freshCfg = loadVaultSecurityConfig();
    const freshSess = getUnlockedVaultSession();
    if (!freshCfg.isConfigured || !freshSess?.password) {
      showToast(
        'Configure and unlock your Master Password first before saving local backups.',
        true
      );
      return;
    }

    setSyncingNow(true);
    try {
      await preflightHandlePromise;
      await saveLocalEncryptedVaultMirror(state);
      const res = await syncVaultToLocalFile(state, {
        explicitPassword: freshSess.password,
        downloadCopy: false,
        promptForHandleIfMissing: true,
        trigger: 'manual_save',
      });
      setRollingBackups(loadRollingAutoBackups());
      setSyncMeta(loadFileSyncMeta());
      if (res.success && res.overwroteInPlace) {
        showToast(
          res.usedLiveHandle
            ? `Overwrote linked vault (${res.filename}) in place!`
            : `Saved & overwrote local vault (${res.filename})!`
        );
      } else if (
        res.error &&
        res.error !== 'File save cancelled.' &&
        res.error !== 'File overwrite cancelled.'
      ) {
        showToast(res.error || 'Failed to save encrypted vault.', true);
      }
    } catch (err: any) {
      showToast(
        err?.message || 'Failed to save encrypted full backup.',
        true
      );
    } finally {
      setSyncingNow(false);
    }
  };

  const handleOpenAndLinkExistingFile = async () => {
    if (!canUseFileSystemAccessPicker()) {
      triggerNativeFileInput(fileInputRef.current);
      return;
    }
    const res = await openAndLinkExistingLocalSyncFile(unlockedSession?.password);
    setLiveFileName(getLiveLocalSyncFilename());
    setSyncMeta(loadFileSyncMeta());
    if (res.success && res.state) {
      if (onRestoreState) onRestoreState(res.state);
      showToast(
        res.linked
          ? `Opened & linked "${res.filename}" for continuous encrypted local overwrite!`
          : `Restored vault from "${res.filename}"!`
      );
    } else if (res.needsPassword) {
      onOpenLocalVaultManager();
      showToast('Enter your Master Password in Local Vault File Manager to unlock this file.');
    } else if (res.error === 'USE_FILE_INPUT_FALLBACK') {
      triggerNativeFileInput(fileInputRef.current);
    } else if (res.error && res.error !== 'File selection cancelled.') {
      showToast(res.error, true);
    }
  };

  const persistRamEnvelopeIfActive = async (
    cfg: typeof securityConfig,
    pw?: string
  ) => {
    try {
      const effectivePw = pw || getUnlockedVaultSession()?.password;
      if (!effectivePw) return;
      purgePlaintextFromLocalDisk();
      await commitImportedVaultState(state, {
        password: effectivePw,
        kdfLevel: cfg.kdfLevel,
        passwordHint: cfg.passwordHint,
        securityMode: 'password_only',
        reason: 'Settings Master Password Updated',
        skipPreSwitchFlush: true,
        writeInitialCreatedVault: true,
      });
      if (onRestoreState) {
        onRestoreState(state);
      }
    } catch {
      // Ignore if credentials not yet armed
    }
  };

  const handleSaveVaultPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      securityConfig.isConfigured &&
      securityConfig.passwordVerificationHash &&
      !verifyPasswordAgainstConfig(currentPasswordInput, securityConfig)
    ) {
      showToast('Current Vault Master Password is incorrect.', true);
      return;
    }
    if (newPassword.length < 8) {
      showToast('Vault Master Password must be at least 8 characters.', true);
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast('New password and confirmation do not match.', true);
      return;
    }

    const verifier = createPasswordVerifier(newPassword);
    const updated = {
      ...securityConfig,
      isConfigured: true,
      securityMode: 'password_only' as const,
      registeredYubiKeys: [],
      passwordHint: passwordHintInput.trim(),
      passwordVerificationHash: verifier.hash,
      passwordVerificationSalt: verifier.salt,
      kdfLevel: kdfLevelInput,
      updatedAt: new Date().toISOString(),
    };
    saveVaultSecurityConfig(updated);
    setSecurityConfig(updated);

    const nextSess = {
      password: newPassword,
      unlockedAt: new Date().toISOString(),
    };
    setUnlockedSession(nextSess);
    setUnlockedVaultSession(nextSess);
    setCurrentPasswordInput('');
    setNewPassword('');
    setConfirmPassword('');
    await persistRamEnvelopeIfActive(updated, newPassword);
    setAuditReport(runZeroPlaintextSecurityAudit());
    showToast('Vault Master Password saved & ML-KEM-1024 key armed!');
  };

  const handleToggleRamOnly = async (enabled: boolean) => {
    const updated = {
      ...securityConfig,
      ramOnlyMode: enabled,
      updatedAt: new Date().toISOString(),
    };
    saveVaultSecurityConfig(updated);
    setSecurityConfig(updated);
    if (enabled) {
      await persistRamEnvelopeIfActive(updated);
      purgePlaintextFromLocalDisk();
      setAuditReport(runZeroPlaintextSecurityAudit());
      showToast('RAM-Only Zero-Plaintext Mode enabled — plaintext purged from local disk.');
    } else {
      showToast('Standard local persistence restored.');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      clearStaleFileHandleIfFilenameMismatch(file.name);
      onImportJson(file);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };



  const handleResetCredentials = () => {
    resetVaultSecurityAndCredentials();
    setSecurityConfig(loadVaultSecurityConfig());
    setUnlockedSession(null);
    setAuditReport(runZeroPlaintextSecurityAudit());
    showToast('Master Password reset. You can create a new Master Password now.');
  };

  const handleSaveQuickPinSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = quickPinInput.replace(/\D/g, '').slice(0, 16);
    if (!isValidQuickPin(cleaned)) {
      showToast('Please enter a 4 to 16 digit numeric Quick PIN.', true);
      return;
    }
    setSavingQuickPin(true);
    try {
      await configureOrUpdateQuickPinInSettings(state, {
        quickPin: cleaned,
        leaseDurationHours: selectedTimeoutHours,
      });
      setQuickPinInput('');
      setAuditReport(runZeroPlaintextSecurityAudit());
      showToast(
        'Quick PIN & timeout lease armed! Locking or backgrounding now transitions to the Quick PIN screen.'
      );
    } catch (err: any) {
      showToast(
        err?.message || 'Failed to configure Quick PIN.',
        true
      );
    } finally {
      setSavingQuickPin(false);
    }
  };

  const handleClearQuickPinSettings = async () => {
    setSavingQuickPin(true);
    try {
      await configureOrUpdateQuickPinInSettings(state, {
        clearPin: true,
        leaseDurationHours: selectedTimeoutHours,
      });
      setQuickPinInput('');
      setAuditReport(runZeroPlaintextSecurityAudit());
      showToast(
        'Quick PIN cleared. Locking now requires your Master Password.'
      );
    } catch (err: any) {
      showToast(err?.message || 'Failed to clear Quick PIN.', true);
    } finally {
      setSavingQuickPin(false);
    }
  };

  const handleSelectTimeoutPreset = async (hours: number, label: string) => {
    setSelectedTimeoutHours(hours);
    try {
      const updatedLease = await configureOrUpdateQuickPinInSettings(state, {
        leaseDurationHours: hours,
      });
      setAuditReport(runZeroPlaintextSecurityAudit());
      showToast(
        updatedLease
          ? `Quick PIN timeout updated to ${label}.`
          : `Default PIN timeout set to ${label} (configure a 4–16 digit PIN to arm).`
      );
    } catch {
      // ignore if session not armed
    }
  };

  const handleToggleWindowBlurAutoLock = (enabled: boolean) => {
    const next = saveAutoLockTaskConfig({
      enabled: true,
      lockOnBackground: enabled,
    });
    setAutoLockTaskCfg(next);
    showToast(
      enabled
        ? 'Instant Window-Blur & Background Auto-Lock enabled.'
        : 'Window-Blur Auto-Lock paused (idle timer remains active).'
    );
  };

  const normalizedSearch = searchQuery.trim().toLowerCase();

  const matchesSettingsSection = (
    sectionScope: 'SECURITY' | 'DISPLAY_PDF' | 'LOCAL_BACKUP' | 'PLATFORMS',
    keywords: string
  ) => {
    if (searchScope && searchScope !== 'ALL' && searchScope !== sectionScope) {
      return false;
    }
    if (!normalizedSearch) return true;
    return keywords.toLowerCase().includes(normalizedSearch);
  };

  const showQuickPinSection = matchesSettingsSection(
    'SECURITY',
    'quick lock 4-16 digit quick pin dynamic timeout biometric lease seal ram password window blur auto-lock'
  );
  const showMasterPasswordSection = matchesSettingsSection(
    'SECURITY',
    'master password setup pbkdf2 ml-kem-1024 aes-256-gcm kdf hardening hint ram-only zero-plaintext security'
  );
  const showLocalBackupSection = matchesSettingsSection(
    'LOCAL_BACKUP',
    'local vault file manager overwrite in place encrypted vault files qvault json backup export import restore rolling interval auto-backup snapshot preset legacy llm template'
  );
  const showPlatformsSection = matchesSettingsSection(
    'PLATFORMS',
    'about vault native platform downloads windows desktop exe android apk replay 3d intro diagnostics filesync log dump txt json copy clear bundlehash build stamp'
  );

  return (
    <div className="space-y-6">
      {/* Page Title with Animated Sinusoidal Wave-Voronoi Glacial Marine Backdrop (Morphs from Polar-Voronoi over 620ms) */}
      <VoronoiPageHeaderBanner
        testId="voronoi-header-settings"
        variant="settings-wave-marine"
        seedOffset={199}
        className="qvault-page-header-horizon pb-2.5"
      >
        <h1 className="text-xl sm:text-2xl font-medium qvault-page-header-frosted-3d tracking-[0em]">
          Settings
        </h1>
      </VoronoiPageHeaderBanner>

      {/* SECTION 0: QUICK PIN & AUTO-LOCK */}
      {showQuickPinSection && (
      <AngularCollapsibleSection
        testId="collapsible-settings-security"
        title="Quick PIN & Auto-Lock"
        icon={<ShieldCheck size={16} />}
        badge={
          auditReport.hasQuickPin || auditReport.hasRememberedQuickPin
            ? 'Quick PIN Armed'
            : 'Master Password Only'
        }
        defaultOpen={true}
        forceOpen={Boolean(normalizedSearch)}
        accentVariant="emerald"
      >
      <div
        data-testid="settings-ambient-smart-lock-section"
        className="space-y-4"
      >

        {/* Quick PIN (4–16 Digits) & Dynamic Timeout Configuration Panel — Unboxed Inside Accordion */}
        <form
          onSubmit={handleSaveQuickPinSettings}
          autoComplete="off"
          data-lpignore="true"
          data-1p-ignore="true"
          data-bwignore="true"
          data-form-type="other"
          data-testid="settings-quick-pin-config-form"
          className="pt-1 space-y-3.5"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 items-end">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="settings-quick-pin-input"
                  className="block text-xs font-bold text-[#e6fff5]"
                >
                  {auditReport.hasQuickPin || auditReport.hasRememberedQuickPin
                    ? 'Update Quick PIN (4–16 Digits)'
                    : 'Configure Quick PIN (4–16 Digits)'}
                </label>
                <span className="text-[10px] font-mono text-[#a9f2d5]">
                  {quickPinInput.length > 0
                    ? `${quickPinInput.length} / 16 digits`
                    : '4–16 digits'}
                </span>
              </div>
              <div className="relative flex items-center w-full">
                <input
                  id="settings-quick-pin-input"
                  data-testid="settings-quick-pin-input"
                  type="text"
                  data-masked={showQuickPin ? 'false' : 'true'}
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  data-lpignore="true"
                  data-1p-ignore="true"
                  data-bwignore="true"
                  data-form-type="other"
                  aria-autocomplete="none"
                  maxLength={16}
                  value={quickPinInput}
                  onChange={(e) =>
                    setQuickPinInput(e.target.value.replace(/\D/g, '').slice(0, 16))
                  }
                  placeholder={
                    auditReport.hasQuickPin || auditReport.hasRememberedQuickPin
                      ? 'Enter new 4–16 digit PIN to update...'
                      : 'Enter 4–16 digit PIN (e.g. 482910)...'
                  }
                  className="qvault-masked-secret-input w-full min-h-[42px] bg-[#020604] border border-[#a9f2d5]/45 focus:border-[#e6fff5] rounded-xl pl-3.5 pr-12 py-2 text-sm text-[#e6fff5] font-mono font-bold tracking-[0.22em] placeholder:tracking-normal placeholder:font-sans placeholder:font-normal placeholder:text-[#d8f8ea]/50 focus:outline-none focus:ring-1 focus:ring-[#a9f2d5]/50"
                />
                <button
                  type="button"
                  data-testid="settings-quick-pin-visibility-toggle"
                  aria-label={showQuickPin ? 'Hide Quick PIN' : 'Show Quick PIN'}
                  onClick={() => setShowQuickPin((v) => !v)}
                  className="password-eye-toggle-btn text-[#a9f2d5] hover:text-[#e6fff5] rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
                >
                  {showQuickPin ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                data-testid="settings-save-quick-pin-btn"
                disabled={savingQuickPin || !isValidQuickPin(quickPinInput)}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#a9f2d5] hover:brightness-105 disabled:opacity-45 text-[#032419] font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
              >
                <KeyRound size={14} />
                <span>
                  {savingQuickPin
                    ? 'Arming PIN...'
                    : auditReport.hasQuickPin || auditReport.hasRememberedQuickPin
                    ? 'Update Quick PIN'
                    : 'Save & Arm Quick PIN'}
                </span>
              </button>

              {onLockToQuickPin && (
                <button
                  type="button"
                  data-testid="settings-lock-to-pin-now-btn"
                  onClick={onLockToQuickPin}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#a9f2d5]/15 hover:bg-[#a9f2d5]/25 border border-[#a9f2d5]/35 text-[#a9f2d5] font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
                >
                  <Lock size={13} />
                  <span>Lock to PIN Now</span>
                </button>
              )}

              {(auditReport.hasQuickPin || auditReport.hasRememberedQuickPin) && (
                <button
                  type="button"
                  data-testid="settings-clear-quick-pin-btn"
                  disabled={savingQuickPin}
                  onClick={handleClearQuickPinSettings}
                  className="min-h-[42px] px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-rose-950/60 border border-[#dceee8]/18 hover:border-rose-500/40 text-xs font-semibold text-[#d8f8ea] hover:text-rose-200 cursor-pointer transition"
                >
                  Clear PIN
                </button>
              )}
            </div>
          </div>

          {/* Dynamic Timeout Preset Selector */}
          <div className="pt-2 border-t border-[#dceee8]/16 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#d8f8ea]">
                Quick PIN Timeout
              </span>
              <span className="font-mono text-[11px] text-[#a9f2d5]">
                {auditReport.biometricLeaseValid && auditReport.hasQuickPin
                  ? `${formatLeaseCountdown(auditReport.biometricLeaseRemainingMs)} left`
                  : auditReport.hasRememberedQuickPin
                  ? 'Arms on unlock'
                  : 'Unarmed'}
              </span>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {DYNAMIC_TIMEOUT_PRESETS.map((preset) => {
                const isSelected =
                  Math.abs(selectedTimeoutHours - preset.durationHours) < 0.01;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    data-testid={`settings-timeout-preset-${preset.id}`}
                    onClick={() =>
                      handleSelectTimeoutPreset(preset.durationHours, preset.label)
                    }
                    className={`min-h-[36px] py-1.5 px-2.5 rounded-lg border text-xs font-mono font-bold transition cursor-pointer ${
                      isSelected
                        ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                        : 'bg-[#06140f]/80 hover:bg-[#0b2219] text-[#d8f8ea] border-[#dceee8]/20'
                    }`}
                  >
                    {preset.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Instant Window-Blur & Background Auto-Lock Toggle */}
          <label className="pt-2.5 border-t border-white/10 min-h-[40px] flex items-center justify-between gap-3 cursor-pointer">
            <span className="text-xs font-bold text-white">
              Auto-Lock on Blur &amp; Background
            </span>
            <input
              type="checkbox"
              data-testid="settings-window-blur-autolock-toggle"
              aria-label="Instant Window-Blur and Background Auto-Lock"
              checked={autoLockTaskCfg.lockOnBackground}
              onChange={(e) => handleToggleWindowBlurAutoLock(e.target.checked)}
              className="accent-[#a9f2d5] w-5 h-5 shrink-0 cursor-pointer"
            />
          </label>

          {/* Pass 48: Unified Per-Slot Backdrop & Header Customizer (Lock Screen merges Golden Hour & Snow with shader modes) */}
          {(() => {
            const activeSlotSetting = backdropConfig.slots[selectedBackdropSlot];
            const isLockSlot = selectedBackdropSlot === 'lock_screen';
            const isLockCanopyAtmospheric =
              isLockSlot && (canopyPreset === 'golden_hour' || canopyPreset === 'rain');
            const availableModes = isLockSlot
              ? BACKDROP_ANIMATION_CATALOG.filter((m) => m.id !== 'voronoi_polar')
              : BACKDROP_ANIMATION_CATALOG;
            const effectiveSelectedModeId =
              isLockSlot && activeSlotSetting.animation === 'voronoi_polar'
                ? backdropConfig.lockScreenPolarReplacement
                : activeSlotSetting.animation;

            return (
              <div
                data-testid="settings-backdrop-slot-customizer"
                className="pt-3 border-t border-[#dceee8]/16 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white">
                    Backdrop &amp; Header Customizer
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      data-testid="backdrop-mobile-animate-toggle"
                      aria-pressed={backdropConfig.animateMobileHeaders}
                      onClick={() => {
                        const nextEnabled = !backdropConfig.animateMobileHeaders;
                        const nextCfg = setMobileAnimatedHeadersEnabled(
                          backdropConfig,
                          nextEnabled
                        );
                        setBackdropConfig(nextCfg);
                        saveBackdropCustomizationConfig(nextCfg);
                        showToast(
                          nextEnabled
                            ? 'Mobile header animations enabled (instant switch, zero morph).'
                            : 'Mobile headers set to zero-lag static frosted glass.'
                        );
                      }}
                      className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition ${
                        backdropConfig.animateMobileHeaders
                          ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                          : 'bg-[#06140f]/80 hover:bg-[#0b2219] text-[#d8f8ea] border-[#dceee8]/20'
                      }`}
                    >
                      Mobile Headers: {backdropConfig.animateMobileHeaders ? 'Animated' : 'Static Frosted'}
                    </button>
                    <button
                      type="button"
                      data-testid="backdrop-reset-defaults-btn"
                      onClick={() => {
                        const fresh = resetBackdropCustomizationConfig();
                        setBackdropConfig(fresh);
                        showToast('Backdrop slots reset to curated defaults.');
                      }}
                      className="min-h-[32px] px-2.5 py-1 rounded-lg border border-[#dceee8]/20 bg-[#06140f]/80 hover:bg-[#0b2219] text-[#d8f8ea] text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition"
                    >
                      Reset Defaults
                    </button>
                  </div>
                </div>

                {/* Target Slot Selector */}
                <div className="space-y-1">
                  <span className="text-[11px] font-medium text-[#d8f8ea]/80 block">
                    Target Surface
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {APP_BACKDROP_SLOTS.map(({ slot: slotKey, label }) => {
                      const isSlotActive = selectedBackdropSlot === slotKey;
                      return (
                        <button
                          key={slotKey}
                          type="button"
                          data-testid={`backdrop-slot-btn-${slotKey}`}
                          onClick={() => setSelectedBackdropSlot(slotKey)}
                          className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition ${
                            isSlotActive
                              ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                              : 'bg-[#06140f]/80 hover:bg-[#0b2219] text-[#d8f8ea] border-[#dceee8]/20'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Animation Engine & Mode Selector */}
                <div className="space-y-1">
                  <span className="text-[11px] font-medium text-[#d8f8ea]/80 block">
                    Animation Mode
                  </span>
                  <div
                    data-testid={isLockSlot ? 'settings-canopy-preset-selector' : undefined}
                    className="flex flex-wrap items-center gap-1.5"
                  >
                    {availableModes
                      .filter((m) => m.id !== 'none')
                      .map((modeDesc) => {
                        const isModeActive =
                          !isLockCanopyAtmospheric && effectiveSelectedModeId === modeDesc.id;
                        return (
                          <button
                            key={modeDesc.id}
                            type="button"
                            data-testid={`backdrop-mode-btn-${modeDesc.id}`}
                            onClick={() => {
                              const nextCfg = updateSlotBackdropSetting(
                                backdropConfig,
                                selectedBackdropSlot,
                                { animation: modeDesc.id }
                              );
                              setBackdropConfig(nextCfg);
                              saveBackdropCustomizationConfig(nextCfg);
                              if (isLockSlot) {
                                if (isCliffordTorusMode(modeDesc.id)) {
                                  const saved = saveCanopyAtmosphericPreset('voronoi_polar');
                                  setCanopyPreset(saved);
                                } else if (modeDesc.id === 'voronoi_wave') {
                                  const saved = saveCanopyAtmosphericPreset('voronoi_wave');
                                  setCanopyPreset(saved);
                                }
                              }
                            }}
                            className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition ${
                              isModeActive
                                ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                                : 'bg-[#06140f]/80 hover:bg-[#0b2219] text-[#d8f8ea] border-[#dceee8]/20'
                            }`}
                          >
                            {modeDesc.shortLabel}
                          </button>
                        );
                      })}

                    {isLockSlot &&
                      (
                        [
                          { id: 'golden_hour', label: 'Golden Hour' },
                          { id: 'rain', label: 'Snow' },
                        ] as const
                      ).map((canopyOpt) => {
                        const isCanopyActive = canopyPreset === canopyOpt.id;
                        return (
                          <button
                            key={canopyOpt.id}
                            type="button"
                            data-testid={`canopy-preset-btn-${canopyOpt.id}`}
                            onClick={() => {
                              const saved = saveCanopyAtmosphericPreset(canopyOpt.id);
                              setCanopyPreset(saved);
                              showToast(`Lock Screen background set to ${canopyOpt.label}.`);
                            }}
                            className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition ${
                              isCanopyActive
                                ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                                : 'bg-[#06140f]/80 hover:bg-[#0b2219] text-[#d8f8ea] border-[#dceee8]/20'
                            }`}
                          >
                            {canopyOpt.label}
                          </button>
                        );
                      })}

                    {availableModes
                      .filter((m) => m.id === 'none')
                      .map((modeDesc) => {
                        const isModeActive =
                          !isLockCanopyAtmospheric && effectiveSelectedModeId === modeDesc.id;
                        return (
                          <button
                            key={modeDesc.id}
                            type="button"
                            data-testid={`backdrop-mode-btn-${modeDesc.id}`}
                            onClick={() => {
                              const nextCfg = updateSlotBackdropSetting(
                                backdropConfig,
                                selectedBackdropSlot,
                                { animation: modeDesc.id }
                              );
                              setBackdropConfig(nextCfg);
                              saveBackdropCustomizationConfig(nextCfg);
                              if (isLockSlot) {
                                const saved = saveCanopyAtmosphericPreset('voronoi_polar');
                                setCanopyPreset(saved);
                              }
                            }}
                            className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition ${
                              isModeActive
                                ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                                : 'bg-[#06140f]/80 hover:bg-[#0b2219] text-[#d8f8ea] border-[#dceee8]/20'
                            }`}
                          >
                            {modeDesc.shortLabel}
                          </button>
                        );
                      })}
                  </div>
                </div>

                {/* Palette + Speed & Tile Scale Controls (hidden for atmospheric Golden Hour / Snow canopies) */}
                {isLockCanopyAtmospheric ? (
                  <p className="text-[11px] text-[#d8f8ea]/75">
                    {canopyPreset === 'golden_hour' ? 'Golden Hour' : 'Snow'} uses native atmospheric particle lighting.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                    <div className="md:col-span-6 space-y-1">
                      <span className="text-[11px] font-medium text-[#d8f8ea]/80 block">
                        Color Palette
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {CLIFFORD_PALETTE_OPTIONS.map((pal) => {
                          const isPalActive = activeSlotSetting.palette === pal.id;
                          return (
                            <button
                              key={pal.id}
                              type="button"
                              data-testid={`backdrop-palette-btn-${pal.id}`}
                              onClick={() => {
                                const nextCfg = updateSlotBackdropSetting(
                                  backdropConfig,
                                  selectedBackdropSlot,
                                  { palette: pal.id }
                                );
                                setBackdropConfig(nextCfg);
                                saveBackdropCustomizationConfig(nextCfg);
                              }}
                              className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition ${
                                isPalActive
                                  ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                                  : 'bg-[#06140f]/80 hover:bg-[#0b2219] text-[#d8f8ea] border-[#dceee8]/20'
                              }`}
                            >
                              <span
                                aria-hidden="true"
                                className="inline-flex items-center overflow-hidden rounded-sm border border-black/30 w-4 h-2.5 shrink-0"
                              >
                                <span
                                  className="flex-1 h-full"
                                  style={{ backgroundColor: pal.previewHex[0] }}
                                />
                                <span
                                  className="flex-1 h-full"
                                  style={{ backgroundColor: pal.previewHex[1] }}
                                />
                                <span
                                  className="flex-1 h-full"
                                  style={{ backgroundColor: pal.previewHex[2] }}
                                />
                              </span>
                              <span>{pal.shortLabel}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="md:col-span-3 space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-medium text-[#d8f8ea]/80">Speed</span>
                        <span className="font-mono tabular-nums text-[#d8f8ea]">
                          {activeSlotSetting.speed.toFixed(2)}x
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.25}
                        max={2.5}
                        step={0.05}
                        data-testid="backdrop-speed-slider"
                        value={activeSlotSetting.speed}
                        onChange={(e) => {
                          const nextSpeed = parseFloat(e.target.value);
                          const nextCfg = updateSlotBackdropSetting(
                            backdropConfig,
                            selectedBackdropSlot,
                            { speed: nextSpeed }
                          );
                          setBackdropConfig(nextCfg);
                          saveBackdropCustomizationConfig(nextCfg);
                        }}
                        className="w-full accent-[#a9f2d5] cursor-pointer"
                      />
                    </div>

                    <div className="md:col-span-3 space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-medium text-[#d8f8ea]/80">Tile Scale</span>
                        <span className="font-mono tabular-nums text-[#d8f8ea]">
                          {activeSlotSetting.tileScale.toFixed(2)}x
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.75}
                        max={5.0}
                        step={0.05}
                        data-testid="backdrop-tilescale-slider"
                        value={activeSlotSetting.tileScale}
                        onChange={(e) => {
                          const nextScale = parseFloat(e.target.value);
                          const nextCfg = updateSlotBackdropSetting(
                            backdropConfig,
                            selectedBackdropSlot,
                            { tileScale: nextScale }
                          );
                          setBackdropConfig(nextCfg);
                          saveBackdropCustomizationConfig(nextCfg);
                        }}
                        className="w-full accent-[#a9f2d5] cursor-pointer"
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* Pass 21 (LEDGER-P21-04): Custom Keyboard Shortcut Inspector & Secondary Chord Remapper (Unboxed Hairline Grid) */}
          <div
            data-testid="settings-keyboard-shortcuts-panel"
            className="pt-2.5 border-t border-[#dceee8]/16 space-y-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-white">
                Keyboard Shortcuts
              </span>
              <span className="font-mono text-[10px] text-[#d8f8ea]/80">
                Enter: Hold · Esc: Clear
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(
                [
                  {
                    key: 'enableCtrlKChord',
                    testId: 'shortcut-toggle-ctrl-k',
                    chord: 'Ctrl+K / ⌘K',
                    desc: 'Primary Search',
                  },
                  {
                    key: 'enableAltSpaceChord',
                    testId: 'shortcut-toggle-alt-space',
                    chord: 'Alt+Space',
                    desc: '.EXE Search · Ctrl+Space',
                  },
                  {
                    key: 'enableSlashQuickSearch',
                    testId: 'shortcut-toggle-slash-search',
                    chord: '/ Key',
                    desc: 'Quick Search Focus',
                  },
                  {
                    key: 'enableAltLQuickLock',
                    testId: 'shortcut-toggle-alt-l-lock',
                    chord: 'Alt+L',
                    desc: 'Instant Vault Lock',
                  },
                ] as const
              ).map((item) => {
                const enabled = shortcutBindings[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    data-testid={item.testId}
                    aria-pressed={enabled}
                    onClick={() => {
                      const updated = saveDesktopShortcutBindingsConfig({
                        [item.key]: !enabled,
                      });
                      setShortcutBindings(updated);
                      showToast(
                        `${item.chord} (${item.desc}) ${
                          updated[item.key] ? 'enabled' : 'disabled'
                        }.`
                      );
                    }}
                    className={`py-2 px-2.5 rounded-lg border text-left cursor-pointer transition flex flex-col justify-between gap-1 ${
                      enabled
                        ? 'bg-[#a9f2d5] border-[#a9f2d5] text-[#032419]'
                        : 'bg-[#06140f]/80 border-[#dceee8]/18 text-[#d8f8ea]/65 hover:bg-[#0b2219]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className={`font-mono text-[10px] font-bold ${enabled ? 'text-[#032419]' : 'text-[#a9f2d5]'}`}>
                        {item.chord}
                      </span>
                      <span
                        className={`font-mono text-[9.5px] font-extrabold uppercase ${
                          enabled ? 'text-[#032419]' : 'text-[#d8f8ea]/50'
                        }`}
                      >
                        {enabled ? 'Active' : 'Muted'}
                      </span>
                    </div>
                    <span className={`text-[10.5px] font-semibold truncate ${enabled ? 'text-[#032419]/90' : ''}`}>
                      {item.desc}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

        </form>

        <div className="pt-3 border-t border-[#a9f2d5]/18 grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-center text-xs">
          <div className="py-0.5 space-y-0.5">
            <span className="text-[11px] text-[#d8f8ea]/80 font-semibold block">
              PIN Session
            </span>
            <span className="font-bold text-white block font-mono tabular-nums">
              {auditReport.biometricLeaseValid && auditReport.hasQuickPin
                ? `Active (${formatLeaseCountdown(auditReport.biometricLeaseRemainingMs)} left)`
                : 'Master Password Gate'}
            </span>
          </div>

          <div className="py-0.5 sm:pl-3.5 sm:border-l border-[#a9f2d5]/18 flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[#d8f8ea]/85">
              Emergency Seal
            </span>
            <button
              type="button"
              data-testid="settings-emergency-quick-seal-btn"
              onClick={() => {
                if (typeof (window as any).__RESCRIPTING_EMERGENCY_LOCK__ === 'function') {
                  (window as any).__RESCRIPTING_EMERGENCY_LOCK__();
                } else {
                  emergencyCloseDatabaseAndRevokeBiometrics();
                  setAuditReport(runZeroPlaintextSecurityAudit());
                  showToast(
                    'Quick-Seal activated: Quick PIN lease wiped & Master Password required.'
                  );
                }
              }}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-rose-950/70 hover:bg-rose-900/80 border border-rose-500/40 text-rose-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition"
            >
              <Lock size={13} />
              <span>Quick-Seal</span>
            </button>
          </div>
        </div>
      </div>
      </AngularCollapsibleSection>
      )}

      {/* SECTION 1: MASTER PASSWORD */}
      {showMasterPasswordSection && (
      <AngularCollapsibleSection
        testId="collapsible-settings-master-password"
        title="Master Password"
        icon={<Lock size={16} />}
        defaultOpen={isFluent}
        forceOpen={Boolean(normalizedSearch)}
        accentVariant="gold"
      >
      <div className="space-y-4">
        {securityConfig.isConfigured && (
          <div className="flex items-center justify-end flex-wrap gap-2">
            <button
              type="button"
              onClick={handleResetCredentials}
              className="text-[11px] font-bold text-amber-300 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw size={12} />
              <span>Reset Password</span>
            </button>
          </div>
        )}

        <form
          onSubmit={handleSaveVaultPassword}
          autoComplete="off"
          data-lpignore="true"
          data-1p-ignore="true"
          data-bwignore="true"
          data-form-type="other"
          className="space-y-3"
        >
          {securityConfig.isConfigured && securityConfig.passwordVerificationHash && (
            <div className="space-y-1">
              <label className="block text-[11px] font-semibold text-[#d8f8ea]">
                Current Vault Master Password
              </label>
              <input
                type="text"
                data-masked={showPasswords ? 'false' : 'true'}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                data-lpignore="true"
                data-1p-ignore="true"
                data-bwignore="true"
                data-form-type="other"
                aria-autocomplete="none"
                value={currentPasswordInput}
                onChange={(e) => setCurrentPasswordInput(e.target.value)}
                placeholder="Enter current vault password to update..."
                className="qvault-masked-secret-input w-full bg-black/30 border border-[#dceee8]/20 focus:border-[#a9f2d5] rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none"
              />
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="block text-[11px] font-semibold text-white">
                  {securityConfig.isConfigured ? 'New Master Password' : 'Create Master Password'}
                </label>
                <button
                  type="button"
                  onClick={() => {
                    const phrase = generateQuantumPassphrase(4);
                    setNewPassword(phrase);
                    setConfirmPassword(phrase);
                    setShowPasswords(true);
                  }}
                  className="text-[11px] text-[#a9f2d5] hover:underline flex items-center gap-1 font-semibold cursor-pointer"
                >
                  <Sparkles size={11} />
                  <span>Generate Passphrase</span>
                </button>
              </div>
              <div className="relative flex items-center w-full">
                <input
                  type="text"
                  data-masked={showPasswords ? 'false' : 'true'}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  data-lpignore="true"
                  data-1p-ignore="true"
                  data-bwignore="true"
                  data-form-type="other"
                  aria-autocomplete="none"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter Master Password (8+ chars)..."
                  className="qvault-masked-secret-input w-full bg-black/30 border border-[#dceee8]/20 focus:border-[#a9f2d5] rounded-xl pl-3.5 pr-12 py-2 text-xs text-white font-mono focus:outline-none"
                />
                <button
                  type="button"
                  aria-label={showPasswords ? 'Hide Master Password' : 'Show Master Password'}
                  onClick={() => setShowPasswords(!showPasswords)}
                  className="password-eye-toggle-btn text-[#d8f8ea] hover:text-white rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
                >
                  {showPasswords ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-semibold text-white">
                Confirm Master Password
              </label>
              <input
                type="text"
                data-masked={showPasswords ? 'false' : 'true'}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                data-lpignore="true"
                data-1p-ignore="true"
                data-bwignore="true"
                data-form-type="other"
                aria-autocomplete="none"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm Master Password..."
                className="qvault-masked-secret-input w-full bg-black/30 border border-[#dceee8]/20 focus:border-[#a9f2d5] rounded-xl px-3.5 py-2 text-xs text-white font-mono focus:outline-none"
              />
            </div>
          </div>

          {newPassword && (
            <div className="pt-2 border-t border-[#dceee8]/16 space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#d8f8ea]">
                  Strength: <strong className="text-[#a9f2d5]">{pwAnalysis.label}</strong>
                </span>
                <span className="font-mono text-[10px] text-[#d8f8ea]">
                  {pwAnalysis.entropyBits} bits ({pwAnalysis.postQuantumBits} bits PQ)
                </span>
              </div>
              <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#a9f2d5] transition-all"
                  style={{ width: `${Math.max(10, (pwAnalysis.score / 4) * 100)}%` }}
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-[#d8f8ea] mb-1">
                Password Hint (Optional)
              </label>
              <input
                type="text"
                value={passwordHintInput}
                onChange={(e) => setPasswordHintInput(e.target.value)}
                placeholder="e.g. Green ledger"
                className="w-full bg-black/30 border border-[#dceee8]/20 focus:border-[#a9f2d5] rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#d8f8ea] mb-1">
                KDF Hardening
              </label>
              <select
                value={kdfLevelInput}
                onChange={(e) => setKdfLevelInput(e.target.value as KdfHardeningLevel)}
                className="w-full bg-[#030806] border border-[#a9f2d5]/30 focus:border-[#a9f2d5] rounded-xl px-3 py-2 text-xs text-[#e6fff5] focus:outline-none"
              >
                <option value="standard">Standard (210k rounds)</option>
                <option value="high">High (600k rounds)</option>
                <option value="paranoid">Paranoid (1M rounds)</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            className="w-full bg-[#a9f2d5] hover:brightness-105 text-[#032419] rounded-xl font-bold text-xs py-2.5 px-4 flex items-center justify-center gap-2 cursor-pointer transition"
          >
            <ShieldCheck size={15} />
            <span>
              {securityConfig.isConfigured
                ? 'Update Vault Master Password'
                : 'Save Vault Master Password'}
            </span>
          </button>
        </form>

        {/* RAM-Only Zero-Plaintext Mode Toggle */}
        <div className="pt-3 border-t border-[#dceee8]/16 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-white flex items-center gap-1.5">
              <Cpu size={14} className="text-[#a9f2d5]" />
              <span>RAM-Only Zero-Plaintext Mode</span>
            </div>
            <p className="text-[11px] text-[#d8f8ea]/75">
              Purges plaintext from local storage; stores only ML-KEM-1024 ciphertext at rest.
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleToggleRamOnly(!securityConfig.ramOnlyMode)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold border transition shrink-0 cursor-pointer ${
              securityConfig.ramOnlyMode
                ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                : 'bg-[#06140f]/80 text-[#d8f8ea] border-[#dceee8]/20 hover:border-[#a9f2d5]/50'
            }`}
          >
            {securityConfig.ramOnlyMode ? 'RAM-Only ON' : 'Enable RAM-Only'}
          </button>
        </div>
      </div>
      </AngularCollapsibleSection>
      )}

      {/* SECTION 2: VAULT FILES & BACKUPS */}
      {showLocalBackupSection && (
      <AngularCollapsibleSection
        testId="collapsible-settings-local-backup"
        title="Vault Files & Backups"
        icon={<HardDrive size={16} />}
        badge={`${rollingBackups.length}/25 Snapshots`}
        defaultOpen={isFluent}
        forceOpen={
          Boolean(normalizedSearch) ||
          searchScope === 'BACKUPS' ||
          forceOpenBackupMerger
        }
        accentVariant="emerald"
      >
      <div className="space-y-3">
        {/* Hidden file inputs kept mounted outside collapsed accordions */}
        <input
          ref={fileInputRef}
          data-testid="settings-file-input"
          type="file"
          accept=".json,.qvault,.rhvault,.txt,application/json,text/plain,application/octet-stream,*/*"
          onClick={(e) => e.stopPropagation()}
          onChange={handleFileChange}
          className="sr-only"
        />
        <input
          ref={snapshotFileInputRef}
          type="file"
          accept=".json,.qvault,.rhvault,application/json"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            const res = await importRollingSnapshotFromFile(file);
            if (res.ok && res.state) {
              await commitImportedVaultState(res.state, {
                reason: `Restored Snapshot File (${res.filename})`,
              });
              onRestoreState?.(res.state);
              setRollingBackups(loadRollingAutoBackups());
              showToast(
                `Restored rolling snapshot "${res.filename}" (${res.state.products.length} items)!`
              );
            } else if (res.needsPassword) {
              setPendingSnapshotImportFile(file);
              setPendingSnapshotPassword('');
              setPendingSnapshotError(null);
            } else if (res.error) {
              showToast(res.error, true);
            }
          }}
          className="sr-only"
        />

        {/* 1. ACTIVE VAULT & SYNC (Always Expanded When Section Open) */}
        <div
          data-testid="settings-bound-file-status-card"
          className="pb-3 border-b border-[#dceee8]/16 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 min-w-0"
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <HardDrive size={14} className="text-[#a9f2d5] shrink-0" />
            <span className="font-mono text-xs font-bold text-[#e6fff5] truncate min-w-0">
              {liveFileName && hasLiveLocalSyncHandle()
                ? liveFileName
                : 'Offline Device Vault'}
            </span>
            {syncMeta.lastSyncedAt && (
              <span className="hidden md:inline text-[11px] font-mono text-[#a9f2d5]/80 shrink-0 tabular-nums">
                ·{' '}
                {new Date(syncMeta.lastSyncedAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0 ml-auto">
            <button
              type="button"
              data-testid="settings-manual-save-backup-btn"
              title={
                hasLiveLocalSyncHandle()
                  ? 'Save Active Vault In-Place'
                  : 'Bind a vault file for in-place auto-save'
              }
              aria-label="Manual Save Backup Trigger — Overwrite Active Vault In-Place"
              onClick={handleOneClickFullBackupSync}
              disabled={syncingNow}
              className="w-8 h-8 p-0 rounded-[4px] bg-[#06140f]/80 hover:bg-[#0b2219] border border-[#dceee8]/22 text-[#a9f2d5] inline-flex items-center justify-center cursor-pointer transition shrink-0"
            >
              <EmeraldGlassSaveInPlaceSvg
                className={`w-4 h-4 ${syncingNow ? 'animate-spin' : ''}`}
              />
            </button>

            <button
              type="button"
              onClick={handleLinkLiveLocalFile}
              onContextMenu={(e) => {
                e.preventDefault();
                handleOpenAndLinkExistingFile();
              }}
              className="h-8 px-3 rounded-[4px] bg-[#a9f2d5] hover:brightness-105 text-[#032419] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap shrink-0"
            >
              <RefreshCw size={12} />
              <span>
                {liveFileName && hasLiveLocalSyncHandle() ? 'Rebind' : 'Bind'}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenLocalVaultManager}
              className="h-8 px-3 rounded-[4px] bg-[#06140f]/80 hover:bg-[#0b2219] border border-[#dceee8]/22 text-xs font-bold text-[#e6fff5] inline-flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap shrink-0"
            >
              <HardDrive size={12} className="text-[#a9f2d5]" />
              <span>Files</span>
            </button>
          </div>
        </div>

        {/* 2. IMPORT & RESTORE (Collapsed by Default) */}
        <AngularCollapsibleSection
          testId="settings-files-section-import-restore"
          title="Import & Restore"
          icon={<Upload size={14} />}
          badge=".json · .txt"
          defaultOpen={false}
          forceOpen={Boolean(
            normalizedSearch &&
              (normalizedSearch.includes('import') ||
                normalizedSearch.includes('restore') ||
                normalizedSearch.includes('decrypt'))
          )}
          accentVariant="emerald"
          bodyClassName="p-3.5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="settings-import-backup-btn"
              onClick={handleOpenAndLinkExistingFile}
              className="py-2.5 px-3 rounded-[5px] bg-[#06140f]/80 hover:bg-[#0b2219] border border-[#dceee8]/20 text-xs font-bold text-[#e6fff5] flex items-center justify-between gap-2 cursor-pointer transition"
            >
              <span className="flex items-center gap-2 min-w-0">
                <Upload size={14} className="text-amber-300 shrink-0" />
                <span className="truncate">Import / Decrypt Backup</span>
              </span>
              <span className="font-mono text-[10px] text-[#a9f2d5] shrink-0">
                .json
              </span>
            </button>

            <button
              type="button"
              data-testid="settings-load-snapshot-file-btn"
              onClick={() => snapshotFileInputRef.current?.click()}
              className="py-2.5 px-3 rounded-[5px] bg-[#06140f]/80 hover:bg-[#0b2219] border border-[#dceee8]/20 text-xs font-bold text-[#e6fff5] flex items-center justify-between gap-2 cursor-pointer transition"
            >
              <span className="flex items-center gap-2 min-w-0">
                <RotateCcw size={14} className="text-[#a9f2d5] shrink-0" />
                <span className="truncate">Load Snapshot File</span>
              </span>
              <span className="font-mono text-[10px] text-[#d8f8ea]/75 shrink-0">
                Snapshot
              </span>
            </button>
          </div>
        </AngularCollapsibleSection>

        {/* 3. EXPORT & LLM HANDOFF (Collapsed by Default) */}
        <AngularCollapsibleSection
          testId="settings-files-section-export-handoff"
          title="Export & LLM Handoff"
          icon={<Download size={14} />}
          defaultOpen={false}
          forceOpen={Boolean(
            normalizedSearch &&
              (normalizedSearch.includes('export') ||
                normalizedSearch.includes('llm') ||
                normalizedSearch.includes('plain') ||
                normalizedSearch.includes('template'))
          )}
          accentVariant="emerald"
          bodyClassName="p-3.5"
        >
          <div
            data-testid="settings-file-management-grid"
            className="grid grid-cols-1 sm:grid-cols-2 gap-2"
          >
            <button
              type="button"
              onClick={() => {
                onExportJson();
                setTimeout(() => setSyncMeta(loadFileSyncMeta()), 300);
              }}
              className="py-2.5 px-3 rounded-[5px] bg-[#06140f]/80 hover:bg-[#0b2219] border border-[#dceee8]/20 text-xs font-bold text-[#e6fff5] flex items-center justify-between gap-2 cursor-pointer transition"
            >
              <span className="flex items-center gap-2 min-w-0">
                <Download size={14} className="text-[#a9f2d5] shrink-0" />
                <span className="truncate">Export Encrypted Copy</span>
              </span>
              <span className="font-mono text-[10px] text-[#a9f2d5] shrink-0">
                .json
              </span>
            </button>

            <button
              type="button"
              data-testid="settings-export-legacy-template-btn"
              onClick={() => {
                if (onExportLegacyTemplate) {
                  onExportLegacyTemplate();
                  return;
                }
                const res = exportZeroUserdataLegacyLlmTemplate();
                if (res.success) {
                  showToast(
                    `Exported LLM schema template (${res.filename})!`
                  );
                } else {
                  showToast(
                    res.error || 'Could not export LLM Schema Template.',
                    true
                  );
                }
              }}
              className="py-2.5 px-3 rounded-[5px] bg-[#06140f]/80 hover:bg-[#0b2219] border border-[#dceee8]/20 text-xs font-bold text-[#a9f2d5] flex items-center justify-between gap-2 cursor-pointer transition"
            >
              <span className="flex items-center gap-2 min-w-0">
                <FileCode2 size={14} className="text-[#a9f2d5] shrink-0" />
                <span className="truncate">LLM Schema Template</span>
              </span>
              <span className="font-mono text-[10px] text-[#d8f8ea]/75 shrink-0">
                0-data
              </span>
            </button>

            <button
              type="button"
              data-testid="settings-llm-plaintext-handoff-export-btn"
              onClick={() => {
                setPlainTextExportFormat('llm_text');
                setIsFullPlainTextExportOpen(true);
              }}
              className="py-2.5 px-3 rounded-[5px] bg-[#06140f]/80 hover:bg-[#0b2219] border border-[#a9f2d5]/30 text-xs font-bold text-[#e6fff5] flex items-center justify-between gap-2 cursor-pointer transition"
            >
              <span className="flex items-center gap-2 min-w-0">
                <EmeraldGlassPlainTextExportSvg className="w-4 h-4 shrink-0 text-[#a9f2d5]" />
                <span className="truncate">LLM Plain-Text (.txt)</span>
              </span>
              <span className="font-mono text-[10px] text-[#a9f2d5] shrink-0">
                Password
              </span>
            </button>

            <button
              type="button"
              data-testid="settings-full-vault-plaintext-export-btn"
              onClick={() => {
                setPlainTextExportFormat('json');
                setIsFullPlainTextExportOpen(true);
              }}
              className="py-2.5 px-3 rounded-[5px] bg-[#06140f]/80 hover:bg-amber-950/35 border border-amber-400/35 text-xs font-bold text-amber-200 flex items-center justify-between gap-2 cursor-pointer transition"
            >
              <span className="flex items-center gap-2 min-w-0">
                <EmeraldGlassPlainTextExportSvg className="w-4 h-4 shrink-0" />
                <span className="truncate">Plain-Text JSON (.json)</span>
              </span>
              <span className="font-mono text-[10px] text-amber-200 shrink-0">
                Password
              </span>
            </button>
          </div>
        </AngularCollapsibleSection>

        {/* 4. DUAL BATCH MERGER (Collapsed by Default; Auto-Opens via Catalog Tools / Search) */}
        <AngularCollapsibleSection
          testId="settings-files-section-batch-merger"
          title="Dual Batch Merger"
          icon={<Layers size={14} />}
          badge=".json · .txt"
          defaultOpen={false}
          forceOpen={
            forceOpenBackupMerger ||
            Boolean(normalizedSearch && normalizedSearch.includes('merge'))
          }
          accentVariant="emerald"
          bodyClassName="p-3.5"
        >
        <div
          data-testid="dual-json-batch-merger-panel"
          className="space-y-3 min-w-0 overflow-hidden"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">

            <div
              data-testid="batch-merger-mode-selector"
              className="inline-flex flex-wrap items-center p-1 rounded-lg bg-[#04100b]/85 border border-[#dceee8]/20 gap-1 max-w-full"
            >
              <button
                type="button"
                data-testid="batch-merger-mode-archive-btn"
                data-active={batchMergerMode === 'archive_prior' ? 'true' : 'false'}
                onClick={() => setBatchMergerMode('archive_prior')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold whitespace-nowrap cursor-pointer transition ${
                  batchMergerMode === 'archive_prior'
                    ? 'bg-[#a9f2d5] text-[#032419]'
                    : 'text-[#d8f8ea]/80 hover:text-[#e6fff5]'
                }`}
              >
                Carry Remaining &amp; Archive Prior
              </button>
              <button
                type="button"
                data-testid="batch-merger-mode-reconcile-btn"
                data-active={
                  batchMergerMode === 'reconcile_latest_timestamp'
                    ? 'true'
                    : 'false'
                }
                onClick={() => setBatchMergerMode('reconcile_latest_timestamp')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold whitespace-nowrap cursor-pointer transition ${
                  batchMergerMode === 'reconcile_latest_timestamp'
                    ? 'bg-[#a9f2d5] text-[#032419]'
                    : 'text-[#d8f8ea]/80 hover:text-[#e6fff5]'
                }`}
              >
                Reconcile Latest Timestamp
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-0 lg:divide-x lg:divide-[#dceee8]/16 pt-2 border-t border-[#dceee8]/16 min-w-0">
            {/* Slot 1: Base / Prior Vault */}
            <div className="space-y-2.5 lg:pr-4 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                <span className="text-[11px] font-bold text-[#a9f2d5] whitespace-nowrap">
                  1. Base / Prior Vault
                </span>
                <div className="inline-flex items-center p-0.5 rounded-[4px] bg-[#04100b]/85 border border-[#dceee8]/20 gap-0.5 max-w-full">
                  <button
                    type="button"
                    data-testid="batch-merger-prev-active-btn"
                    onClick={() => {
                      setBatchMergerPrevMode('active_vault');
                      if (batchMergerNewMode === 'active_vault') {
                        setBatchMergerNewMode('file_or_paste');
                      }
                    }}
                    className={`px-2 py-0.5 rounded-[3px] text-[10px] font-bold whitespace-nowrap cursor-pointer transition ${
                      batchMergerPrevMode === 'active_vault'
                        ? 'bg-[#a9f2d5] text-[#032419]'
                        : 'text-[#d8f8ea]/80 hover:text-[#e6fff5]'
                    }`}
                  >
                    Current Vault ({state.products.filter((p) => !p.isArchived).length})
                  </button>
                  <button
                    type="button"
                    data-testid="batch-merger-prev-file-mode-btn"
                    onClick={() => setBatchMergerPrevMode('file_or_paste')}
                    className={`px-2 py-0.5 rounded-[3px] text-[10px] font-bold whitespace-nowrap cursor-pointer transition ${
                      batchMergerPrevMode === 'file_or_paste'
                        ? 'bg-[#a9f2d5] text-[#032419]'
                        : 'text-[#d8f8ea]/80 hover:text-[#e6fff5]'
                    }`}
                  >
                    Load File (.QVAULT / .JSON / .TXT)
                  </button>
                </div>
              </div>

              {batchMergerPrevMode === 'active_vault' ? (
                <div className="py-1.5 text-[11px] text-[#e6fff5]/90 font-mono space-y-1 min-w-0">
                  <div className="truncate">
                    Source: <strong className="text-[#a9f2d5]">Current Unlocked Vault</strong>
                    {liveFileName ? ` (${liveFileName})` : ''}
                  </div>
                  <div className="text-[#d8f8ea]/75 leading-relaxed">
                    {batchMergerMode === 'archive_prior'
                      ? `${selectedCarryoverIds.length} in-stock item${selectedCarryoverIds.length === 1 ? '' : 's'} stay active at exact remaining stock · sold-out items move to Archive · ${state.transactions.length} sales · ${state.logs.length} logs.`
                      : `${state.products.length} items reconciled by UUID/SKU & verified ISO-8601 timestamp · ${state.customers.length} buyers · ${state.transactions.length} sales.`}
                  </div>
                </div>
              ) : (
                <div className="space-y-2 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                    <button
                      type="button"
                      data-testid="batch-merger-load-prev-file-btn"
                      onClick={() => prevBatchFileInputRef.current?.click()}
                      className="px-2.5 py-1.5 rounded-[4px] bg-[#06140f]/80 hover:bg-[#0b2219] border border-[#dceee8]/22 text-[11px] font-bold text-[#e6fff5] flex items-center gap-1.5 cursor-pointer min-w-0 max-w-full"
                    >
                      <Upload size={12} className="text-[#a9f2d5] shrink-0" />
                      <span className="truncate">
                        {batchMergerPrevFilename || 'Choose .QVAULT, .JSON, or .TXT'}
                      </span>
                    </button>
                    {batchMergerPrevJson && (
                      <button
                        type="button"
                        onClick={() => {
                          setBatchMergerPrevJson('');
                          setBatchMergerPrevFilename('');
                          setBatchMergerPrevSlotPw('');
                          setPrevSlotResolution(null);
                        }}
                        className="text-[10px] text-rose-300 hover:underline cursor-pointer shrink-0"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <input
                    ref={prevBatchFileInputRef}
                    type="file"
                    accept=".qvault,.rhvault,.json,.txt,application/json,text/plain"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const text = await readImportedVaultFileText(f);
                      setBatchMergerPrevSlotPw('');
                      setBatchMergerPrevJson(text);
                      setBatchMergerPrevFilename(f.name);
                      e.target.value = '';
                    }}
                    className="sr-only"
                  />

                  {prevSlotResolution?.isEncryptedEnvelope ? (
                    <div
                      data-testid="batch-merger-prev-encrypted-status"
                      className="pt-2 border-t border-[#dceee8]/14 space-y-2 text-[11px] min-w-0"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5 font-mono">
                        <span className="text-[#a9f2d5] font-bold truncate">
                          {prevSlotResolution.formatLabel}
                        </span>
                        {prevSlotResolution.ok && prevSlotResolution.state ? (
                          <span className="text-emerald-300 tabular-nums">
                            Ready ({prevSlotResolution.state.products.length} items)
                          </span>
                        ) : (
                          <span className="text-amber-300">Password Required</span>
                        )}
                      </div>
                      {prevSlotResolution.needsPassword && (
                        <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5 min-w-0">
                          <div className="relative flex items-center flex-1 min-w-0">
                            <input
                              type="text"
                              data-masked={showPrevSlotPw ? 'false' : 'true'}
                              autoComplete="off"
                              autoCorrect="off"
                              autoCapitalize="none"
                              spellCheck={false}
                              data-lpignore="true"
                              data-1p-ignore="true"
                              data-bwignore="true"
                              data-form-type="other"
                              aria-autocomplete="none"
                              aria-label="Password for Base Encrypted Vault"
                              data-testid="batch-merger-prev-password-input"
                              value={batchMergerPrevSlotPw}
                              onChange={(e) => setBatchMergerPrevSlotPw(e.target.value)}
                              placeholder="Enter file password..."
                              className="qvault-masked-secret-input w-full bg-[#030b08] border border-[#dceee8]/24 focus:border-[#a9f2d5] rounded-[4px] pl-2.5 pr-9 py-1.5 text-xs font-mono text-[#e6fff5] focus:outline-none"
                            />
                            <button
                              type="button"
                              aria-label={showPrevSlotPw ? 'Hide file password' : 'Show file password'}
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => setShowPrevSlotPw((v) => !v)}
                              className="password-eye-toggle-btn text-[#d8f8ea]/80 hover:text-white rounded p-1 cursor-pointer"
                            >
                              {showPrevSlotPw ? <EyeOff size={13} /> : <Eye size={13} />}
                            </button>
                          </div>
                          <button
                            type="button"
                            data-testid="batch-merger-prev-unlock-btn"
                            onClick={async () => {
                              const unlocked = await resolveVaultMergeSlotPayload(
                                batchMergerPrevJson,
                                batchMergerPrevSlotPw
                              );
                              setPrevSlotResolution(unlocked);
                              if (!unlocked.ok && unlocked.error) {
                                showToast(unlocked.error, true);
                              }
                            }}
                            className="px-2.5 py-1.5 rounded-[4px] bg-[#a9f2d5] text-[#032419] font-bold text-[11px] whitespace-nowrap cursor-pointer shrink-0"
                          >
                            Unlock File
                          </button>
                        </div>
                      )}
                      {prevSlotResolution.error && !prevSlotResolution.ok && (
                        <div className="text-[11px] text-rose-300">
                          {prevSlotResolution.error}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <textarea
                        data-testid="batch-merger-prev-textarea"
                        value={batchMergerPrevJson}
                        onChange={(e) => setBatchMergerPrevJson(e.target.value)}
                        rows={3}
                        placeholder="Or paste Base .json or LLM Plain-Text .txt ledger here..."
                        className="w-full rounded-[4px] bg-[#030b08] border border-[#dceee8]/22 px-2.5 py-1.5 text-[11px] font-mono text-[#e6fff5] focus:outline-none"
                      />
                      {prevSlotResolution && (
                        <div className="text-[10.5px] font-mono text-[#d8f8ea]/80 truncate">
                          {prevSlotResolution.ok && prevSlotResolution.state
                            ? `${prevSlotResolution.formatLabel} · ${prevSlotResolution.state.products.length} items ready`
                            : prevSlotResolution.error}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Slot 2: Incoming / Target Vault (.qvault, .json, .txt, or Current Vault) */}
            <div className="space-y-2.5 pt-3 border-t border-[#dceee8]/16 lg:pt-0 lg:border-t-0 lg:pl-4 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                <span className="text-[11px] font-bold text-[#a9f2d5] whitespace-nowrap">
                  2. Incoming / Target Vault
                </span>
                <div className="inline-flex items-center p-0.5 rounded-[4px] bg-[#04100b]/85 border border-[#dceee8]/20 gap-0.5 max-w-full">
                  <button
                    type="button"
                    data-testid="batch-merger-new-active-btn"
                    onClick={() => {
                      setBatchMergerNewMode('active_vault');
                      if (batchMergerPrevMode === 'active_vault') {
                        setBatchMergerPrevMode('file_or_paste');
                      }
                    }}
                    className={`px-2 py-0.5 rounded-[3px] text-[10px] font-bold whitespace-nowrap cursor-pointer transition ${
                      batchMergerNewMode === 'active_vault'
                        ? 'bg-[#a9f2d5] text-[#032419]'
                        : 'text-[#d8f8ea]/80 hover:text-[#e6fff5]'
                    }`}
                  >
                    Current Vault ({state.products.filter((p) => !p.isArchived).length})
                  </button>
                  <button
                    type="button"
                    data-testid="batch-merger-new-file-mode-btn"
                    onClick={() => setBatchMergerNewMode('file_or_paste')}
                    className={`px-2 py-0.5 rounded-[3px] text-[10px] font-bold whitespace-nowrap cursor-pointer transition ${
                      batchMergerNewMode === 'file_or_paste'
                        ? 'bg-[#a9f2d5] text-[#032419]'
                        : 'text-[#d8f8ea]/80 hover:text-[#e6fff5]'
                    }`}
                  >
                    Load File (.QVAULT / .JSON / .TXT)
                  </button>
                </div>
              </div>

              {batchMergerNewMode === 'active_vault' ? (
                <div className="py-1.5 text-[11px] text-[#e6fff5]/90 font-mono space-y-1 min-w-0">
                  <div className="truncate">
                    Target: <strong className="text-[#a9f2d5]">Current Unlocked Vault</strong>
                    {liveFileName ? ` (${liveFileName})` : ''}
                  </div>
                  <div className="text-[#d8f8ea]/75 leading-relaxed">
                    Merges Base Vault items directly into your currently active unlocked inventory ({state.products.filter((p) => !p.isArchived).length} active items).
                  </div>
                </div>
              ) : (
                <div className="space-y-2 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                    <button
                      type="button"
                      data-testid="batch-merger-load-new-file-btn"
                      onClick={() => newBatchFileInputRef.current?.click()}
                      className="px-2.5 py-1.5 rounded-[4px] bg-[#06140f]/80 hover:bg-[#0b2219] border border-[#dceee8]/24 text-[11px] font-bold text-[#e6fff5] flex items-center gap-1.5 cursor-pointer min-w-0 max-w-full"
                    >
                      <Upload size={12} className="text-[#a9f2d5] shrink-0" />
                      <span className="truncate">
                        {batchMergerNewFilename || 'Select Incoming .QVAULT, .JSON, or .TXT'}
                      </span>
                    </button>
                    {batchMergerNewJson && (
                      <button
                        type="button"
                        onClick={() => {
                          setBatchMergerNewJson('');
                          setBatchMergerNewFilename('');
                          setBatchMergerNewSlotPw('');
                          setNewSlotResolution(null);
                        }}
                        className="text-[10px] text-rose-300 hover:underline cursor-pointer shrink-0"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <input
                    ref={newBatchFileInputRef}
                    type="file"
                    accept=".qvault,.rhvault,.json,.txt,application/json,text/plain"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const text = await readImportedVaultFileText(f);
                      setBatchMergerNewSlotPw('');
                      setBatchMergerNewJson(text);
                      setBatchMergerNewFilename(f.name);
                      e.target.value = '';
                    }}
                    className="sr-only"
                  />

                  {newSlotResolution?.isEncryptedEnvelope ? (
                    <div
                      data-testid="batch-merger-new-encrypted-status"
                      className="pt-2 border-t border-[#dceee8]/14 space-y-2 text-[11px] min-w-0"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5 font-mono">
                        <span className="text-[#a9f2d5] font-bold truncate">
                          {newSlotResolution.formatLabel}
                        </span>
                        {newSlotResolution.ok && newSlotResolution.state ? (
                          <span className="text-emerald-300 tabular-nums">
                            Ready ({newSlotResolution.state.products.length} items)
                          </span>
                        ) : (
                          <span className="text-amber-300">Password Required</span>
                        )}
                      </div>
                      {newSlotResolution.needsPassword && (
                        <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5 min-w-0">
                          <div className="relative flex items-center flex-1 min-w-0">
                            <input
                              type="text"
                              data-masked={showNewSlotPw ? 'false' : 'true'}
                              autoComplete="off"
                              autoCorrect="off"
                              autoCapitalize="none"
                              spellCheck={false}
                              data-lpignore="true"
                              data-1p-ignore="true"
                              data-bwignore="true"
                              data-form-type="other"
                              aria-autocomplete="none"
                              aria-label="Password for Incoming Encrypted Vault"
                              data-testid="batch-merger-new-password-input"
                              value={batchMergerNewSlotPw}
                              onChange={(e) => setBatchMergerNewSlotPw(e.target.value)}
                              placeholder="Enter file password..."
                              className="qvault-masked-secret-input w-full bg-[#030b08] border border-[#dceee8]/24 focus:border-[#a9f2d5] rounded-[4px] pl-2.5 pr-9 py-1.5 text-xs font-mono text-[#e6fff5] focus:outline-none"
                            />
                            <button
                              type="button"
                              aria-label={showNewSlotPw ? 'Hide incoming file password' : 'Show incoming file password'}
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => setShowNewSlotPw((v) => !v)}
                              className="password-eye-toggle-btn text-[#d8f8ea]/80 hover:text-white rounded p-1 cursor-pointer"
                            >
                              {showNewSlotPw ? <EyeOff size={13} /> : <Eye size={13} />}
                            </button>
                          </div>
                          <button
                            type="button"
                            data-testid="batch-merger-new-unlock-btn"
                            onClick={async () => {
                              const unlocked = await resolveVaultMergeSlotPayload(
                                batchMergerNewJson,
                                batchMergerNewSlotPw
                              );
                              setNewSlotResolution(unlocked);
                              if (!unlocked.ok && unlocked.error) {
                                showToast(unlocked.error, true);
                              }
                            }}
                            className="px-2.5 py-1.5 rounded-[4px] bg-[#a9f2d5] text-[#032419] font-bold text-[11px] whitespace-nowrap cursor-pointer shrink-0"
                          >
                            Unlock File
                          </button>
                        </div>
                      )}
                      {newSlotResolution.error && !newSlotResolution.ok && (
                        <div className="text-[11px] text-rose-300">
                          {newSlotResolution.error}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <textarea
                        data-testid="batch-merger-new-textarea"
                        value={batchMergerNewJson}
                        onChange={(e) => setBatchMergerNewJson(e.target.value)}
                        rows={3}
                        placeholder="Paste incoming .json or QVAULT_LLM_HANDOFF_LEDGER_V1 .txt here..."
                        className="w-full rounded-[4px] bg-[#030b08] border border-[#dceee8]/22 px-2.5 py-1.5 text-[11px] font-mono text-[#e6fff5] focus:outline-none"
                      />
                      {newSlotResolution && (
                        <div className="text-[10.5px] font-mono text-[#d8f8ea]/80 truncate">
                          {newSlotResolution.ok && newSlotResolution.state
                            ? `${newSlotResolution.formatLabel} · ${newSlotResolution.state.products.length} items ready`
                            : newSlotResolution.error}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Remaining-Stock Carryover Selector (Relocated from Plain-Text Export Modal) */}
          {batchMergerMode === 'archive_prior' && effectivePrevMergeState && (
            <div
              data-testid="batch-merger-carryover-selector"
              className="pt-3 border-t border-[#dceee8]/16 space-y-2 min-w-0"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                <div className="min-w-0">
                  <span className="text-[11px] font-bold text-[#a9f2d5]">
                    Remaining-Stock Carryover ({selectedCarryoverIds.length} kept active · exact left-over stock)
                  </span>
                  <p className="text-[10.5px] text-[#d8f8ea]/75">
                    Checked items carry into Active Stock at the exact stock they were left with. Unchecked &amp; 0-stock items move to Archive.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    data-testid="batch-merger-select-instock-btn"
                    onClick={() => {
                      const inStockIds = effectivePrevMergeState.products
                        .filter(
                          (p) =>
                            (Number(p.stock) || 0) > 0 ||
                            (Array.isArray(p.cartStrains) &&
                              p.cartStrains.some((s) => (Number(s.count) || 0) > 0))
                        )
                        .map((p) => p.id);
                      setSelectedCarryoverIds(inStockIds);
                    }}
                    className="px-2 py-1 rounded-[4px] bg-[#a9f2d5]/15 hover:bg-[#a9f2d5]/25 border border-[#a9f2d5]/35 text-[10px] font-bold text-[#a9f2d5] whitespace-nowrap cursor-pointer"
                  >
                    In-Stock (&gt; 0)
                  </button>
                  <button
                    type="button"
                    data-testid="batch-merger-archive-all-prior-btn"
                    onClick={() => setSelectedCarryoverIds([])}
                    className="px-2 py-1 rounded-[4px] bg-[#06140f]/80 hover:bg-[#0b2219] border border-[#dceee8]/20 text-[10px] font-semibold text-[#d8f8ea] whitespace-nowrap cursor-pointer"
                  >
                    Archive All Prior
                  </button>
                  <button
                    type="button"
                    data-testid="batch-merger-skip-zero-incoming-toggle"
                    onClick={() => setIncomingInStockOnly((v) => !v)}
                    className={`px-2 py-1 rounded-[4px] border text-[10px] font-bold whitespace-nowrap cursor-pointer transition ${
                      incomingInStockOnly
                        ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                        : 'bg-[#06140f]/80 text-[#d8f8ea] border-[#dceee8]/20'
                    }`}
                  >
                    {incomingInStockOnly
                      ? 'Incoming: In-Stock (> 0) Only'
                      : 'Incoming: Include 0-Stock'}
                  </button>
                </div>
              </div>

              {(() => {
                const carryoverCandidates = effectivePrevMergeState.products.filter(
                  (p) =>
                    (Number(p.stock) || 0) > 0 ||
                    (Array.isArray(p.cartStrains) &&
                      p.cartStrains.some((s) => (Number(s.count) || 0) > 0))
                );
                if (carryoverCandidates.length === 0) {
                  return (
                    <div className="text-[11px] font-mono text-[#d8f8ea]/70">
                      All items in Base Vault have 0 remaining stock and will stay in Archive.
                    </div>
                  );
                }
                return (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-40 overflow-y-auto pr-1 pt-1">
                    {carryoverCandidates.map((item) => {
                      const isChecked = selectedCarryoverIds.includes(item.id);
                      const math = computeProductPricingMath(item);
                      return (
                        <label
                          key={item.id}
                          className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[4px] border text-[11px] cursor-pointer min-w-0 transition ${
                            isChecked
                              ? 'bg-[#a9f2d5]/12 border-[#a9f2d5]/40 text-[#e6fff5]'
                              : 'bg-[#04100b]/70 border-[#dceee8]/14 text-[#d8f8ea]/75'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => {
                                setSelectedCarryoverIds((prev) =>
                                  prev.includes(item.id)
                                    ? prev.filter((id) => id !== item.id)
                                    : [...prev, item.id]
                                );
                              }}
                              className="accent-[#a9f2d5] shrink-0"
                            />
                            <span className="font-semibold truncate min-w-0">
                              {item.brand ? `${item.brand} · ` : ''}
                              {item.name}
                            </span>
                          </div>
                          <span className="font-mono text-[10px] text-[#a9f2d5] tabular-nums whitespace-nowrap shrink-0">
                            {item.stock} {item.unit} left · ${(math.currentStockCostBasis ?? 0).toFixed(2)}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1 min-w-0">
            <div className="flex items-center gap-2 flex-1 max-w-md min-w-0">
              <label className="text-[11px] font-bold text-[#a9f2d5] whitespace-nowrap shrink-0">
                Archive Batch Label:
              </label>
              <input
                type="text"
                data-testid="batch-merger-label-input"
                value={batchMergerLabel}
                onChange={(e) => setBatchMergerLabel(e.target.value)}
                disabled={batchMergerMode === 'reconcile_latest_timestamp'}
                placeholder="Archived Batch · YYYY-MM-DD"
                className="w-full min-w-0 rounded-[3px] bg-[#020604] border border-[#a9f2d5]/30 px-2.5 py-1 text-xs font-mono text-[#e6fff5] disabled:opacity-45"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="batch-merger-apply-btn"
                disabled={
                  !effectivePrevMergeState ||
                  !effectiveNewMergeState ||
                  (batchMergerPrevMode === 'active_vault' &&
                    batchMergerNewMode === 'active_vault')
                }
                onClick={async () => {
                  setBatchMergerError(null);
                  if (!effectivePrevMergeState || !effectiveNewMergeState) {
                    setBatchMergerError(
                      'Select or unlock valid vaults in both Slot 1 and Slot 2 before merging.'
                    );
                    return;
                  }
                  const res = mergePlainTextVaultBatches({
                    previousBackupJsonOrState: effectivePrevMergeState,
                    newBatchJsonOrState: effectiveNewMergeState,
                    mergeMode: batchMergerMode,
                    archiveBatchLabel: batchMergerLabel.trim(),
                    previousSourceFileName:
                      batchMergerPrevFilename || liveFileName || undefined,
                    carryoverProductIds:
                      batchMergerMode === 'archive_prior'
                        ? selectedCarryoverIds
                        : undefined,
                    incomingInStockOnly,
                  });
                  if (!res.success || !res.mergedState || !res.summary) {
                    setBatchMergerError(res.error || 'Batch merge failed.');
                    showToast(res.error || 'Batch merge failed.', true);
                    return;
                  }
                  const slotStrippedCount =
                    (batchMergerPrevMode !== 'active_vault'
                      ? prevSlotResolution?.strippedCreationOptionsCount || 0
                      : 0) +
                    (batchMergerNewMode !== 'active_vault'
                      ? newSlotResolution?.strippedCreationOptionsCount || 0
                      : 0);
                  const enrichedSummary = {
                    ...res.summary,
                    strippedCreationOptionsCount:
                      (res.summary.strippedCreationOptionsCount || 0) +
                      slotStrippedCount,
                  };
                  try {
                    setBatchMergerSummary(enrichedSummary);
                    if (onRestoreState) {
                      onRestoreState(res.mergedState);
                    }
                    await commitImportedVaultState(res.mergedState, {
                      writeInitialCreatedVault: true,
                      forceEncryptPlaintextImport: true,
                      reason:
                        batchMergerMode === 'reconcile_latest_timestamp'
                          ? 'Dual Batch Merge (Timestamp Reconciled & Encrypted)'
                          : `Dual Batch Merge (${res.summary.archivedBatchLabel})`,
                    });
                    const isolatedSuffix =
                      res.summary.isolatedPriorArchiveCount > 0
                        ? ` · Isolated ${res.summary.isolatedPriorArchiveCount} prior archive${res.summary.isolatedPriorArchiveCount === 1 ? '' : 's'} from batch cost basis`
                        : '';
                    showToast(
                      batchMergerMode === 'reconcile_latest_timestamp'
                        ? `Reconciled ${res.summary.reconciledProductsCount || 0} overlapping items (${res.summary.timestampFieldWinsCount || 0} timestamp wins)${isolatedSuffix} & encrypted into active vault.`
                        : `Merged ${res.summary.newActiveCount} active items (${res.summary.carriedOverActiveCount || 0} carried at exact remaining stock), archived ${res.summary.newlyArchivedCount} prior items${isolatedSuffix}, & encrypted into vault.`
                    );
                  } finally {
                    setBatchMergerPrevJson('');
                    setBatchMergerPrevFilename('');
                    setBatchMergerPrevSlotPw('');
                    setPrevSlotResolution(null);
                    setBatchMergerNewJson('');
                    setBatchMergerNewFilename('');
                    setBatchMergerNewSlotPw('');
                    setNewSlotResolution(null);
                  }
                }}
                className="px-3.5 py-1.5 rounded-[4px] bg-[#a9f2d5] hover:brightness-105 text-[#032419] font-bold text-xs whitespace-nowrap cursor-pointer transition disabled:opacity-45"
              >
                Merge &amp; Encrypt Into Vault
              </button>

              <button
                type="button"
                data-testid="batch-merger-export-json-btn"
                disabled={
                  !effectivePrevMergeState ||
                  !effectiveNewMergeState ||
                  (batchMergerPrevMode === 'active_vault' &&
                    batchMergerNewMode === 'active_vault')
                }
                onClick={async () => {
                  setBatchMergerError(null);
                  if (!effectivePrevMergeState || !effectiveNewMergeState) {
                    setBatchMergerError(
                      'Select or unlock valid vaults in both Slot 1 and Slot 2 before exporting.'
                    );
                    return;
                  }
                  const res = mergePlainTextVaultBatches({
                    previousBackupJsonOrState: effectivePrevMergeState,
                    newBatchJsonOrState: effectiveNewMergeState,
                    mergeMode: batchMergerMode,
                    archiveBatchLabel: batchMergerLabel.trim(),
                    previousSourceFileName:
                      batchMergerPrevFilename || liveFileName || undefined,
                    carryoverProductIds:
                      batchMergerMode === 'archive_prior'
                        ? selectedCarryoverIds
                        : undefined,
                    incomingInStockOnly,
                  });
                  if (!res.success || !res.mergedState || !res.summary) {
                    setBatchMergerError(res.error || 'Batch merge export failed.');
                    showToast(res.error || 'Batch merge export failed.', true);
                    return;
                  }
                  try {
                    const exportRes = await encryptAndExportMergedVaultArchive(
                      res.mergedState
                    );
                    if (!exportRes.success) {
                      setBatchMergerError(
                        exportRes.error ||
                          'Master Password required to encrypt merged archive.'
                      );
                      showToast(
                        exportRes.error ||
                          'Master Password required to encrypt merged archive.',
                        true
                      );
                      return;
                    }
                    const slotStrippedCount =
                      (batchMergerPrevMode !== 'active_vault'
                        ? prevSlotResolution?.strippedCreationOptionsCount || 0
                        : 0) +
                      (batchMergerNewMode !== 'active_vault'
                        ? newSlotResolution?.strippedCreationOptionsCount || 0
                        : 0);
                    setBatchMergerSummary({
                      ...res.summary,
                      strippedCreationOptionsCount:
                        (res.summary.strippedCreationOptionsCount || 0) +
                        slotStrippedCount,
                    });
                    const isolatedSuffix =
                      res.summary.isolatedPriorArchiveCount > 0
                        ? ` (${res.summary.isolatedPriorArchiveCount} prior archive${res.summary.isolatedPriorArchiveCount === 1 ? '' : 's'} isolated)`
                        : '';
                    showToast(
                      `Encrypted & exported merged archive (${exportRes.filename})${isolatedSuffix}!`
                    );
                  } finally {
                    setBatchMergerPrevJson('');
                    setBatchMergerPrevFilename('');
                    setBatchMergerPrevSlotPw('');
                    setPrevSlotResolution(null);
                    setBatchMergerNewJson('');
                    setBatchMergerNewFilename('');
                    setBatchMergerNewSlotPw('');
                    setNewSlotResolution(null);
                  }
                }}
                className="px-3.5 py-1.5 rounded-[4px] bg-[#22d3ee]/15 hover:bg-[#22d3ee]/25 border border-[#22d3ee]/45 text-[#e6fff5] font-bold text-xs whitespace-nowrap cursor-pointer transition disabled:opacity-45"
              >
                Export Encrypted (.json)
              </button>
            </div>
          </div>

          {batchMergerError && (
            <div
              data-testid="batch-merger-error-banner"
              className="p-2.5 rounded-[3px] bg-rose-950/60 border border-rose-500/45 text-xs text-rose-200 font-semibold"
            >
              {batchMergerError}
            </div>
          )}

          {batchMergerSummary && (
            <div
              data-testid="batch-merger-summary-banner"
              className="p-2.5 rounded-[3px] bg-emerald-950/50 border border-[#a9f2d5]/35 text-xs font-mono text-[#e6fff5] space-y-1"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                {batchMergerSummary.mergeMode === 'reconcile_latest_timestamp' ? (
                  <span>
                    Reconciled{' '}
                    <strong className="text-[#a9f2d5]">
                      {batchMergerSummary.reconciledProductsCount || 0}
                    </strong>{' '}
                    Overlapping ·{' '}
                    <strong className="text-cyan-300">
                      {batchMergerSummary.timestampFieldWinsCount || 0}
                    </strong>{' '}
                    Timestamp Field Wins ·{' '}
                    <strong>{batchMergerSummary.newActiveCount}</strong> Active
                  </span>
                ) : (
                  <span>
                    Merged{' '}
                    <strong className="text-[#a9f2d5]">
                      {batchMergerSummary.newActiveCount}
                    </strong>{' '}
                    Active
                    {batchMergerSummary.carriedOverActiveCount ? (
                      <>
                        {' '}
                        (<strong>{batchMergerSummary.carriedOverActiveCount}</strong>{' '}
                        carried)
                      </>
                    ) : null}{' '}
                    · Archived{' '}
                    <strong className="text-cyan-300">
                      {batchMergerSummary.newlyArchivedCount}
                    </strong>{' '}
                    under <strong>{batchMergerSummary.archivedBatchLabel}</strong>
                  </span>
                )}
                <span className="text-[#a9f2d5]/85 tabular-nums">
                  {batchMergerSummary.totalCustomersCount} Clients (
                  {batchMergerSummary.deduplicatedCustomersCount} deduplicated) ·{' '}
                  {batchMergerSummary.totalTransactionsCount} Sales ·{' '}
                  {batchMergerSummary.totalLogsCount} Logs
                </span>
              </div>
              {(batchMergerSummary.isolatedPriorArchiveCount > 0 ||
                batchMergerSummary.strippedCreationOptionsCount > 0 ||
                batchMergerSummary.compReservesCount > 0) && (
                <div
                  data-testid="batch-merger-guardrails-summary"
                  className="text-[11px] text-[#a9f2d5]/90 pt-1 border-t border-[#dceee8]/14 flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums"
                >
                  {batchMergerSummary.isolatedPriorArchiveCount > 0 && (
                    <span data-testid="batch-merger-isolated-prior-count">
                      Isolated{' '}
                      <strong>{batchMergerSummary.isolatedPriorArchiveCount}</strong>{' '}
                      prior archived lot
                      {batchMergerSummary.isolatedPriorArchiveCount === 1 ? '' : 's'} from
                      current batch cost basis
                    </span>
                  )}
                  {batchMergerSummary.strippedCreationOptionsCount > 0 && (
                    <span data-testid="batch-merger-stripped-taxonomy-count">
                      Sanitized{' '}
                      <strong>{batchMergerSummary.strippedCreationOptionsCount}</strong>{' '}
                      retired V5 field
                      {batchMergerSummary.strippedCreationOptionsCount === 1 ? '' : 's'}
                    </span>
                  )}
                  {batchMergerSummary.compReservesCount > 0 && (
                    <span data-testid="batch-merger-comp-reserves-count">
                      <strong>{batchMergerSummary.compReservesCount}</strong> Comp Reserve
                      {batchMergerSummary.compReservesCount === 1 ? '' : 's'} ($0.00)
                    </span>
                  )}
                </div>
              )}
              {batchMergerSummary.conflictDiffs &&
                batchMergerSummary.conflictDiffs.length > 0 && (
                  <div
                    data-testid="batch-merger-conflict-diffs-summary"
                    className="text-[11px] text-[#d8f8ea]/85 pt-1 border-t border-[#dceee8]/14"
                  >
                    Logged {batchMergerSummary.conflictDiffs.length} deterministic timestamp conflict resolution{batchMergerSummary.conflictDiffs.length === 1 ? '' : 's'} (latest: {batchMergerSummary.conflictDiffs[0].entityLabel} · {batchMergerSummary.conflictDiffs[0].field}).
                  </div>
                )}
            </div>
          )}
        </div>
        </AngularCollapsibleSection>

        {/* 5. ROLLING SNAPSHOTS (Collapsed by Default) */}
        <AngularCollapsibleSection
          testId="settings-files-section-rolling-snapshots"
          title="Rolling Snapshots"
          icon={<RotateCcw size={14} />}
          badge={`${rollingBackups.length}/25`}
          defaultOpen={false}
          forceOpen={Boolean(
            normalizedSearch &&
              (normalizedSearch.includes('snapshot') ||
                normalizedSearch.includes('folder') ||
                normalizedSearch.includes('rolling'))
          )}
          accentVariant="emerald"
          bodyClassName="p-3.5 space-y-3"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                const next = saveAutoBackupConfig({
                  enabled: !autoBackupCfg.enabled,
                });
                setAutoBackupCfg(next);
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition ${
                autoBackupCfg.enabled
                  ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                  : 'bg-[#06140f]/80 text-[#d8f8ea] border-[#dceee8]/20'
              }`}
            >
              {autoBackupCfg.enabled ? 'Auto-Backup ON' : 'Auto-Backup OFF'}
            </button>

            {([5, 15, 30, 60] as AutoBackupIntervalMinutes[]).map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => {
                  const next = saveAutoBackupConfig({
                    intervalMinutes: mins,
                    enabled: true,
                  });
                  setAutoBackupCfg(next);
                  showToast(`Auto-backup interval set to every ${mins} minutes.`);
                }}
                className={`px-2 py-1 rounded-lg text-[11px] font-mono font-bold border cursor-pointer transition ${
                  autoBackupCfg.intervalMinutes === mins
                    ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                    : 'bg-[#06140f]/80 text-[#d8f8ea] border-[#dceee8]/18 hover:text-white'
                }`}
              >
                {mins}m
              </button>
            ))}

            <button
              type="button"
              onClick={handleCreateManualSnapshot}
              className="px-3 py-1 rounded-lg bg-[#06140f]/80 hover:bg-[#0b2219] border border-[#dceee8]/20 text-[11px] font-bold text-[#a9f2d5] cursor-pointer transition"
            >
              + Snapshot
            </button>
          </div>

          {rollingBackups.length === 0 ? (
            <div className="pt-2.5 border-t border-[#dceee8]/14 text-xs text-[#d8f8ea]/75">
              No snapshots yet.
            </div>
          ) : (
            <div className="divide-y divide-[#dceee8]/14 border-t border-[#dceee8]/14 max-h-56 overflow-y-auto pr-1">
              {rollingBackups.map((snap) => (
                <div
                  key={snap.id}
                  className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono text-[10px] font-bold text-[#a9f2d5] tabular-nums">
                        v{snap.versionNumber || 1}
                      </span>
                      <span aria-hidden="true" className="text-[#dceee8]/40">·</span>
                      <span className="font-mono font-bold text-white tabular-nums">
                        {new Date(snap.createdAt).toLocaleString([], {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                      <span className="text-[11px] text-[#a9f2d5] font-semibold">
                        · {snap.reason}
                      </span>
                    </div>
                    <div className="text-[10.5px] text-[#d8f8ea]/75 font-mono tabular-nums">
                      {snap.itemCount} batches · {snap.transactionCount ?? 0} sales · ${snap.totalCostBasis.toFixed(2)}
                      {snap.androidSnapshotPath ? ` · ${snap.androidSnapshotPath}` : ''}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleRestoreSnapshot(snap.id)}
                      className="px-2.5 py-1 rounded-lg bg-[#a9f2d5] text-[#032419] font-bold text-[11px] cursor-pointer hover:brightness-105 transition"
                    >
                      Restore
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const res = downloadRollingAutoBackup(snap);
                        if (res.success) {
                          showToast(`Downloaded ${res.filename}`);
                        }
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#06140f]/80 hover:bg-[#0b2219] border border-[#dceee8]/18 text-white font-semibold text-[11px] cursor-pointer transition"
                    >
                      Export
                    </button>
                    <button
                      type="button"
                      aria-label="Delete snapshot"
                      onClick={() => {
                        setRollingBackups(deleteRollingAutoBackup(snap.id));
                      }}
                      className="p-1.5 rounded-lg text-[#d8f8ea]/60 hover:text-rose-300 hover:bg-rose-950/40 cursor-pointer transition"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Nested Collapsible Folder Target (Tucked Out of Sight Until Needed) */}
          <AngularCollapsibleSection
            testId="settings-files-section-snapshot-folder"
            title="Folder Target"
            icon={<FolderOpen size={13} />}
            badge={
              isAndroidCustomSnapshotFolderConfigured(autoBackupCfg) &&
              autoBackupCfg.customSnapshotDirectoryLabel
                ? autoBackupCfg.customSnapshotDirectoryLabel
                : hasNativeAndroidSafBridge() || isRunningInAndroidApk()
                ? 'Off'
                : 'Sandbox'
            }
            defaultOpen={false}
            forceOpen={Boolean(normalizedSearch && normalizedSearch.includes('folder'))}
            accentVariant="emerald"
            bodyClassName="p-3 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <CheckCircle2 size={13} className="text-[#a9f2d5] shrink-0" />
                <span
                  data-testid="settings-snapshot-storage-scope-badge"
                  className="font-mono text-[11px] font-bold text-[#a9f2d5] truncate"
                >
                  {isAndroidCustomSnapshotFolderConfigured(autoBackupCfg) &&
                  autoBackupCfg.customSnapshotDirectoryLabel
                    ? `Custom Folder: ${autoBackupCfg.customSnapshotDirectoryLabel}`
                    : hasNativeAndroidSafBridge() || isRunningInAndroidApk()
                    ? 'Off (Active Vault Auto-Save Only)'
                    : 'App-Owned Sandbox (Default)'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  data-testid="settings-pick-snapshot-folder-btn"
                  onClick={async () => {
                    const winAny = typeof window !== 'undefined' ? (window as any) : null;
                    const hasNativeDirPicker = Boolean(
                      winAny &&
                        (typeof winAny.showDirectoryPicker === 'function' ||
                          typeof winAny.VaultBridge?.pickSnapshotDirectoryTree === 'function' ||
                          typeof winAny.AndroidNativeApp?.pickSnapshotDirectoryTree === 'function' ||
                          typeof winAny.RescriptingAndroidBridge?.pickSnapshotDirectoryTree === 'function')
                    );
                    if (
                      (hasNativeAndroidSafBridge() || isRunningInAndroidApk()) &&
                      !hasNativeDirPicker
                    ) {
                      setAndroidSnapshotSubfolderInput(
                        loadAutoBackupConfig().snapshotSubfolder || 'QVaultSnapshots'
                      );
                      setIsAndroidSnapshotFolderModalOpen(true);
                      return;
                    }
                    const res = await pickCustomRollingSnapshotDirectory(state);
                    setAutoBackupCfg(loadAutoBackupConfig());
                    setRollingBackups(loadRollingAutoBackups());
                    if (res.ok) {
                      showToast(
                        `Rolling snapshots bound to folder "${res.directoryLabel}".`
                      );
                    } else if (!res.cancelled && res.error) {
                      showToast(res.error, true);
                    }
                  }}
                  className="px-2.5 py-1 rounded-[4px] bg-[#a9f2d5]/15 hover:bg-[#a9f2d5]/25 border border-[#a9f2d5]/40 text-[11px] font-bold text-[#a9f2d5] inline-flex items-center gap-1.5 cursor-pointer transition"
                >
                  <FolderOpen size={12} />
                  <span>Choose Folder...</span>
                </button>

                {autoBackupCfg.snapshotStorageScope === 'custom_folder' && (
                  <button
                    type="button"
                    data-testid="settings-reset-snapshot-sandbox-btn"
                    onClick={() => {
                      const next = resetRollingSnapshotDirectoryToSandbox();
                      setAutoBackupCfg(next);
                      setVaultFolderDraft('');
                      showToast(
                        hasNativeAndroidSafBridge() || isRunningInAndroidApk()
                          ? 'Android rolling snapshot files turned off.'
                          : 'Rolling snapshots restored to App-Owned Sandbox.'
                      );
                    }}
                    className="px-2.5 py-1 rounded-[4px] bg-[#06140f]/80 hover:bg-[#0b2219] border border-[#dceee8]/20 text-[11px] font-semibold text-[#d8f8ea] hover:text-white cursor-pointer transition"
                  >
                    {hasNativeAndroidSafBridge() || isRunningInAndroidApk()
                      ? 'Turn Off'
                      : 'Use Sandbox'}
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-[#dceee8]/14">
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-white">
                  Custom Subfolder
                </label>
                <input
                  type="text"
                  aria-label="Active Vault Folder"
                  data-testid="settings-vault-folder-input"
                  value={vaultFolderDraft}
                  onChange={(e) => setVaultFolderDraft(e.target.value)}
                  placeholder="Blank = App Sandbox"
                  className="w-full bg-black/40 border border-[#dceee8]/20 focus:border-[#a9f2d5] rounded-lg px-2.5 py-1.5 text-[11px] font-mono text-white focus:outline-none"
                />
                <div className="text-[10px] text-[#d8f8ea]/80 font-mono truncate">
                  {getEffectiveAndroidVaultRelativePath(liveFileName, {
                    ...autoBackupCfg,
                    vaultFolder: vaultFolderDraft,
                    snapshotSubfolder: snapshotSubfolderDraft,
                  })}
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-white">
                  Snapshot Ring Label
                </label>
                <input
                  type="text"
                  aria-label="Downloads Snapshot Subfolder"
                  data-testid="settings-snapshot-subfolder-input"
                  value={snapshotSubfolderDraft}
                  onChange={(e) => setSnapshotSubfolderDraft(e.target.value)}
                  placeholder="QVaultSnapshots"
                  className="w-full bg-black/40 border border-[#dceee8]/20 focus:border-[#a9f2d5] rounded-lg px-2.5 py-1.5 text-[11px] font-mono text-white focus:outline-none"
                />
                <div className="text-[10px] text-[#d8f8ea]/80 font-mono truncate">
                  {getEffectiveSnapshotSubfolderPath({
                    ...autoBackupCfg,
                    vaultFolder: vaultFolderDraft,
                    snapshotSubfolder: snapshotSubfolderDraft,
                  })}
                  /
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                data-testid="settings-apply-vault-folder-btn"
                disabled={relocatingFolder}
                onClick={handleApplyAndSaveVaultFolder}
                className="px-3 py-1.5 rounded-lg bg-[#a9f2d5] hover:brightness-105 text-[#032419] font-bold text-[11px] cursor-pointer transition disabled:opacity-50"
              >
                {relocatingFolder ? 'Saving...' : 'Apply Folder Settings'}
              </button>
            </div>
          </AngularCollapsibleSection>
        </AngularCollapsibleSection>

        {/* 6. MAINTENANCE (Collapsed by Default) */}
        <AngularCollapsibleSection
          testId="settings-files-section-maintenance"
          title="Maintenance"
          icon={<RefreshCw size={14} />}
          defaultOpen={false}
          forceOpen={Boolean(normalizedSearch && normalizedSearch.includes('reset'))}
          accentVariant="rose"
          bodyClassName="p-3.5"
        >
          <button
            type="button"
            onClick={onResetSample}
            className="w-full sm:w-auto py-2 px-3.5 rounded-[5px] bg-[#06140f]/80 hover:bg-rose-950/40 border border-rose-500/35 text-xs font-bold text-rose-300 inline-flex items-center gap-2 cursor-pointer transition"
          >
            <RefreshCw size={13} className="shrink-0" />
            <span>Reset Sample Presets</span>
          </button>
        </AngularCollapsibleSection>
      </div>
      </AngularCollapsibleSection>
      )}

      {/* SECTION 4: APPS & DIAGNOSTICS */}
      {showPlatformsSection && (
      <AngularCollapsibleSection
        testId="collapsible-settings-platforms"
        title="Apps & Diagnostics"
        icon={<Monitor size={16} />}
        badge="v3.0.0"
        defaultOpen={isFluent}
        forceOpen={Boolean(normalizedSearch)}
        accentVariant="gold"
      >
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="liquid-glass-monolith relative w-13 h-13 rounded-2xl overflow-hidden flex items-center justify-center shrink-0">
              <div className="liquid-specular-sweep z-10" />
              <GeometricSigilLogo className="relative z-20 w-10 h-10" idPrefix="about-sigil" />
            </div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-[#a9f2d5] tabular-nums">
                v3.0.0
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onReplayIntro && (
              <button
                type="button"
                onClick={onReplayIntro}
                className="px-3.5 py-2 rounded-xl bg-[#06140f]/80 hover:bg-[#0b2219] border border-[#dceee8]/20 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer transition"
              >
                <Sparkles size={14} className="text-[#a9f2d5]" />
                <span>Replay 3D Intro</span>
              </button>
            )}
          </div>
        </div>

        {isRunningInWebPreview() && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-[#dceee8]/16">
            <button
              type="button"
              data-testid="settings-download-exe-btn"
              onClick={onOpenWindowsApp}
              className="p-4 rounded-xl bg-[#06140f]/80 hover:bg-[#0b2219] border border-[#dceee8]/22 text-left flex items-center justify-between gap-3 cursor-pointer transition"
            >
              <div className="flex items-center gap-3">
                <Monitor size={18} className="text-[#a9f2d5] shrink-0" />
                <div>
                  <div className="text-xs font-bold text-white">
                    Windows Desktop Application (.EXE · v3.0.0)
                  </div>
                  <div className="text-[11px] text-[#d8f8ea]/80">
                    Chromium-Enforced Loopback Launcher (Chrome / Edge / Brave) · Synchronous File System Access API
                  </div>
                </div>
              </div>
              <Download size={15} className="text-[#a9f2d5] shrink-0" />
            </button>

            <button
              type="button"
              data-testid="settings-download-apk-btn"
              onClick={(e) => {
                if (e.shiftKey) {
                  onOpenAndroidApk();
                  return;
                }
                void downloadAndroidApk().catch((err) => {
                  console.error('Android APK download failed:', err);
                });
              }}
              className="p-4 rounded-xl bg-[#06140f]/80 hover:bg-[#0b2219] border border-[#a9f2d5]/35 text-left flex items-center justify-between gap-3 cursor-pointer transition"
            >
              <div className="flex items-center gap-3">
                <Smartphone size={18} className="text-[#a9f2d5] shrink-0" />
                <div>
                  <div className="text-xs font-bold text-white">
                    Download APK · Native Android (.APK · v3.0.0)
                  </div>
                  <div className="text-[11px] text-[#d8f8ea]/80">
                    100% Native Kotlin &amp; Jetpack Compose · Scoped Storage (SAF) Atomic I/O · ML-KEM-1024 Parity
                  </div>
                </div>
              </div>
              <Download size={15} className="text-[#a9f2d5] shrink-0" />
            </button>
          </div>
        )}

        {/* Section 6: Background Activity & FileSync Diagnostics Dump Controls (Unboxed 0.65px Hairline Section) */}
        <div
          data-testid="settings-filesync-diagnostics-card"
          className="pt-4 border-t border-[#dceee8]/16 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold text-[#a9f2d5] font-mono">
                [FileSync] Background Activity &amp; Build Stamp Diagnostics ({diagLinesCount}/{MAX_FILESYNC_DIAG_LINES} lines)
              </h3>
              <p className="text-[11px] text-[#d8f8ea]/80 font-mono mt-0.5">
                bundleHash={buildStamp.bundleHash} · buildTime={buildStamp.buildTime} · bridge={buildStamp.nativeBridgeVersion} · storeRev={getDiagnosticStoreRevision()}
              </p>
            </div>
            <button
              type="button"
              data-testid="settings-diag-open-modal-btn"
              onClick={() => openFileSyncDiagnosticsModal()}
              className="px-3 py-1.5 rounded-lg bg-[#06140f]/80 hover:bg-[#0b2219] border border-[#dceee8]/20 font-mono text-xs font-bold text-white cursor-pointer transition"
            >
              Open Live Log
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex items-center w-44">
              <input
                ref={diagExportPasswordInputRef}
                type="text"
                defaultValue=""
                data-masked={showDiagPassword ? 'false' : 'true'}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                data-lpignore="true"
                data-1p-ignore="true"
                data-bwignore="true"
                data-form-type="other"
                aria-autocomplete="none"
                data-testid="settings-diag-master-password-input"
                aria-label="Vault Master Password for Diagnostics Export"
                placeholder="Password"
                className="qvault-masked-secret-input w-full bg-[#020604] border border-[#dceee8]/22 rounded-[1.5px] pl-2.5 pr-8 py-1.5 text-xs font-mono text-[#e6fff5] focus:outline-none"
              />
              <button
                type="button"
                data-testid="settings-diag-password-eye-toggle"
                aria-label={
                  showDiagPassword ? 'Hide Master Password' : 'Show Master Password'
                }
                onClick={() => setShowDiagPassword((prev) => !prev)}
                className="password-eye-toggle-btn text-[#d8f8ea] hover:text-white rounded p-1 transition-colors cursor-pointer"
              >
                {showDiagPassword ? <EyeOff size={13} /> : <Eye size={13} />}
              </button>
            </div>
            <button
              type="button"
              data-testid="settings-diag-copy-btn"
              onClick={async () => {
                const pwBytes = extractDomInputToUtf8Bytes(
                  diagExportPasswordInputRef.current,
                  { trim: true }
                );
                setShowDiagPassword(false);
                try {
                  const ok = await copyFileSyncDiagnosticsToClipboard(
                    'txt',
                    pwBytes
                  );
                  showToast(
                    ok
                      ? `Copied ${diagLinesCount} FileSync diagnostic lines to clipboard!`
                      : 'Enter your Vault Master Password to copy FileSync diagnostics.',
                    !ok
                  );
                } finally {
                  zeroizeVaultBytes(pwBytes);
                }
              }}
              className="px-3.5 py-2 rounded-lg bg-[#a9f2d5] hover:brightness-105 text-[#032419] font-mono text-xs font-bold cursor-pointer transition"
            >
              Copy
            </button>

            <button
              type="button"
              data-testid="settings-diag-dump-txt-btn"
              onClick={async () => {
                const pwBytes = extractDomInputToUtf8Bytes(
                  diagExportPasswordInputRef.current,
                  { trim: true }
                );
                setShowDiagPassword(false);
                try {
                  const res = await exportFileSyncDiagnosticsDump(
                    'txt',
                    pwBytes
                  );
                  showToast(
                    res.success
                      ? `Exported ${res.filename} (${res.method})!`
                      : res.error || 'Failed to export .txt diagnostics.',
                    !res.success
                  );
                } finally {
                  zeroizeVaultBytes(pwBytes);
                }
              }}
              className="px-3.5 py-2 rounded-lg bg-[#a9f2d5]/15 hover:bg-[#a9f2d5]/25 border border-[#a9f2d5]/35 text-[#a9f2d5] font-mono text-xs font-bold cursor-pointer transition"
            >
              Dump .txt
            </button>

            <button
              type="button"
              data-testid="settings-diag-dump-json-btn"
              onClick={async () => {
                const pwBytes = extractDomInputToUtf8Bytes(
                  diagExportPasswordInputRef.current,
                  { trim: true }
                );
                setShowDiagPassword(false);
                try {
                  const res = await exportFileSyncDiagnosticsDump(
                    'json',
                    pwBytes
                  );
                  showToast(
                    res.success
                      ? `Exported ${res.filename} (${res.method})!`
                      : res.error || 'Failed to export .json diagnostics.',
                    !res.success
                  );
                } finally {
                  zeroizeVaultBytes(pwBytes);
                }
              }}
              className="px-3.5 py-2 rounded-lg bg-[#a9f2d5]/15 hover:bg-[#a9f2d5]/25 border border-[#a9f2d5]/35 text-[#a9f2d5] font-mono text-xs font-bold cursor-pointer transition"
            >
              Dump .json
            </button>

            <button
              type="button"
              data-testid="settings-diag-clear-btn"
              onClick={() => {
                clearFileSyncDiagnosticLogs();
                setDiagLinesCount(0);
                showToast('Cleared FileSync diagnostic ring buffer.');
              }}
              className="px-3 py-2 rounded-lg bg-[#06140f]/80 hover:bg-rose-950/50 border border-[#dceee8]/18 hover:border-rose-500/40 text-xs font-mono text-[#d8f8ea] hover:text-rose-200 cursor-pointer transition"
            >
              Clear
            </button>
          </div>
        </div>
      </div>
      </AngularCollapsibleSection>
      )}

      <FullVaultPlainTextExportModal
        isOpen={isFullPlainTextExportOpen}
        onClose={() => setIsFullPlainTextExportOpen(false)}
        state={state}
        showToast={showToast}
        exportFormat={plainTextExportFormat}
        onUpdateState={onRestoreState}
      />

      {/* Portaled Android Snapshot Subfolder Selector & Snapshot File Unlock Modals */}
      {isAndroidSnapshotFolderModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Choose Android Snapshot Folder"
            data-modal-layer="elevated"
            data-testid="android-snapshot-folder-modal"
            className="fixed inset-0 z-[145] flex items-center justify-center qvault-frosted-modal-backdrop p-3 sm:p-4"
            onClick={() => setIsAndroidSnapshotFolderModalOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="fluent-dialog-surface faceted-modal-surface w-full max-w-md max-h-[90dvh] overflow-hidden flex flex-col rounded-2xl border border-[#dceee8]/28 bg-[#04110c]/96 text-[#e6fff5] shadow-2xl"
            >
              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-[#dceee8]/16 pb-3">
                <h3 className="text-sm font-bold text-white">
                  Choose Android Snapshot Folder
                </h3>
                <button
                  type="button"
                  aria-label="Close Android Snapshot Folder Modal"
                  onClick={() => setIsAndroidSnapshotFolderModalOpen(false)}
                  className="w-8 h-8 rounded-lg hover:bg-white/10 inline-flex items-center justify-center text-[#d8f8ea] cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
              <p className="text-xs text-[#d8f8ea]/85 leading-relaxed">
                Select or enter a dedicated subfolder inside <code className="text-[#a9f2d5]">Downloads/</code> for encrypted 25-slot rolling snapshots (<code className="text-[#a9f2d5]">_slot01..25.qvault.json</code>).
              </p>
              <div className="flex flex-wrap gap-1.5">
                {['QVaultSnapshots', 'QVaultBackups', 'VaultArchiveRing'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setAndroidSnapshotSubfolderInput(preset)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-mono font-bold border cursor-pointer transition ${
                      androidSnapshotSubfolderInput.trim() === preset
                        ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                        : 'bg-[#06140f]/80 text-[#d8f8ea] border-[#dceee8]/20'
                    }`}
                  >
                    Downloads/{preset}
                  </button>
                ))}
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-[#d8f8ea]">
                  Downloads Subfolder Name
                </label>
                <input
                  type="text"
                  data-testid="android-snapshot-subfolder-modal-input"
                  value={androidSnapshotSubfolderInput}
                  onChange={(e) => setAndroidSnapshotSubfolderInput(e.target.value)}
                  placeholder="QVaultSnapshots"
                  className="w-full bg-[#020705] border border-[#dceee8]/24 focus:border-[#a9f2d5] rounded-xl px-3 py-2 text-xs font-mono text-[#e6fff5] focus:outline-none"
                />
              </div>
              </div>
              <div
                data-modal-footer-bar="true"
                className="shrink-0 qvault-geometric-action-bar flex items-center justify-end gap-2.5"
              >
                <button
                  type="button"
                  onClick={() => setIsAndroidSnapshotFolderModalOpen(false)}
                  className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-[#dceee8]/18 text-xs font-semibold text-[#d8f8ea] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  data-testid="android-snapshot-folder-confirm-btn"
                  onClick={async () => {
                    const res = await bindAndroidDownloadsSnapshotSubfolder(
                      androidSnapshotSubfolderInput,
                      state
                    );
                    setAutoBackupCfg(loadAutoBackupConfig());
                    setSnapshotSubfolderDraft(
                      loadAutoBackupConfig().snapshotSubfolder || 'QVaultSnapshots'
                    );
                    setRollingBackups(loadRollingAutoBackups());
                    setIsAndroidSnapshotFolderModalOpen(false);
                    if (res.ok) {
                      showToast(
                        `Rolling snapshots bound to "${res.directoryLabel}".`
                      );
                    } else if (res.error) {
                      showToast(res.error, true);
                    }
                  }}
                  className="px-4 py-2 rounded-xl bg-[#a9f2d5] hover:brightness-105 text-[#032419] text-xs font-bold cursor-pointer"
                >
                  Bind Snapshot Folder
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {pendingSnapshotImportFile &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Unlock Snapshot File"
            data-modal-layer="elevated"
            data-testid="snapshot-file-unlock-modal"
            className="fixed inset-0 z-[145] flex items-center justify-center qvault-frosted-modal-backdrop p-3 sm:p-4"
            onClick={() => setPendingSnapshotImportFile(null)}
          >
            <form
              onClick={(e) => e.stopPropagation()}
              onSubmit={async (e) => {
                e.preventDefault();
                if (!pendingSnapshotImportFile) return;
                const res = await importRollingSnapshotFromFile(
                  pendingSnapshotImportFile,
                  pendingSnapshotPassword
                );
                if (res.ok && res.state) {
                  await commitImportedVaultState(res.state, {
                    password: pendingSnapshotPassword.trim(),
                    reason: `Restored Snapshot File (${res.filename})`,
                  });
                  onRestoreState?.(res.state);
                  setRollingBackups(loadRollingAutoBackups());
                  setPendingSnapshotImportFile(null);
                  setPendingSnapshotPassword('');
                  setPendingSnapshotError(null);
                  showToast(
                    `Decrypted & restored snapshot "${res.filename}" (${res.state.products.length} items)!`
                  );
                } else {
                  setPendingSnapshotError(
                    res.error || 'Incorrect password for this snapshot file.'
                  );
                }
              }}
              autoComplete="off"
              data-lpignore="true"
              data-1p-ignore="true"
              data-bwignore="true"
              data-form-type="other"
              className="fluent-dialog-surface faceted-modal-surface w-full max-w-md max-h-[90dvh] overflow-hidden flex flex-col rounded-2xl border border-[#dceee8]/28 bg-[#04110c]/96 text-[#e6fff5] shadow-2xl"
            >
              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-[#dceee8]/16 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Unlock Snapshot File
                  </h3>
                  <p className="text-[11px] font-mono text-[#a9f2d5] truncate">
                    {pendingSnapshotImportFile.name}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close Snapshot Unlock Modal"
                  onClick={() => setPendingSnapshotImportFile(null)}
                  className="w-8 h-8 rounded-lg hover:bg-white/10 inline-flex items-center justify-center text-[#d8f8ea] cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
              <div className="relative flex items-center w-full">
                <input
                  type="text"
                  data-masked={showPendingSnapshotPw ? 'false' : 'true'}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  data-lpignore="true"
                  data-1p-ignore="true"
                  data-bwignore="true"
                  data-form-type="other"
                  aria-autocomplete="none"
                  aria-label="Password for Snapshot File"
                  value={pendingSnapshotPassword}
                  onChange={(e) => setPendingSnapshotPassword(e.target.value)}
                  placeholder="Enter snapshot password..."
                  autoFocus
                  className="qvault-masked-secret-input w-full bg-[#020705] border border-[#dceee8]/26 focus:border-[#a9f2d5] rounded-xl pl-3.5 pr-11 py-2.5 text-xs font-mono text-[#e6fff5] focus:outline-none"
                />
                <button
                  type="button"
                  aria-label={showPendingSnapshotPw ? 'Hide password' : 'Show password'}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setShowPendingSnapshotPw((v) => !v)}
                  className="password-eye-toggle-btn text-[#d8f8ea]/80 hover:text-white rounded-lg p-1.5 cursor-pointer"
                >
                  {showPendingSnapshotPw ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
              {pendingSnapshotError && (
                <div className="text-xs text-rose-300 font-semibold">
                  {pendingSnapshotError}
                </div>
              )}
              </div>
              <div
                data-modal-footer-bar="true"
                className="shrink-0 qvault-geometric-action-bar flex items-center justify-end gap-2.5"
              >
                <button
                  type="button"
                  onClick={() => setPendingSnapshotImportFile(null)}
                  className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-[#dceee8]/18 text-xs font-semibold text-[#d8f8ea] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#a9f2d5] hover:brightness-105 text-[#032419] text-xs font-bold cursor-pointer"
                >
                  Unlock &amp; Restore
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}
    </div>
  );
};

