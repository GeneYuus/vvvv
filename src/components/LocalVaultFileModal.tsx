import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { ApothecaryState } from '../types.ts';
import { isRunningInAndroidApk } from '../utils/platform.ts';
import {
  VaultSecurityConfig,
  KdfHardeningLevel,
  QuantumEncryptedEnvelope,
  loadVaultSecurityConfig,
  saveVaultSecurityConfig,
  getUnlockedVaultSession,
  setUnlockedVaultSession,
  analyzePasswordStrength,
  generateQuantumPassphrase,
  createPasswordVerifier,
  verifyPasswordAgainstConfig,
  decryptVaultEnvelope,
  saveLocalEncryptedVaultEnvelope,
  purgePlaintextFromLocalDisk,
} from '../utils/quantumCrypto.ts';
import {
  syncVaultToLocalFile,
  parseVaultSyncFileContent,
  linkLiveLocalSyncFile,
  openAndLinkExistingLocalSyncFile,
  pullFromLinkedLocalSyncFile,
  unlinkLiveLocalSyncFile,
  writeLiveLocalSyncFileIfLinked,
  hasLiveLocalSyncHandle,
  getLiveLocalSyncFilename,
  loadFileSyncMeta,
  setPreferEncryptedExport,
  loadAutoBackupConfig,
  saveAutoBackupConfig,
  loadRollingAutoBackups,
  createRollingAutoBackup,
  restoreRollingAutoBackup,
  deleteRollingAutoBackup,
  clearAllRollingAutoBackups,
  downloadRollingAutoBackup,
  readImportedVaultFileText,
  commitImportedVaultState,
  canUseFileSystemAccessPicker,
  triggerNativeFileInput,
  exportZeroUserdataLegacyLlmTemplate,
  flushPendingVaultSaveBeforeSwitch,
  readClipboardTextCrossPlatform,
  inspectPastedVaultTextPreview,
  getActiveFileEncryptionContext,
  requestImmediateDesktopWriteAccess,
  bindDroppedDataTransferFileHandle,
  clearStaleFileHandleIfFilenameMismatch,
  registerEphemeralStagingBufferScrubber,
  hasNativeAndroidSafBridge,
  isAndroidCustomSnapshotFolderConfigured,
  pickCustomRollingSnapshotDirectory,
  resetRollingSnapshotDirectoryToSandbox,
  bindAndroidDownloadsSnapshotSubfolder,
  importRollingSnapshotFromFile,
  type AutoBackupIntervalMinutes,
} from '../utils/fileSync.ts';
import { recoverSessionPasswordFromActiveLease } from '../utils/biometricQuickUnlock.ts';
import { useAnimatedModalLifecycle } from '../utils/fluentSizing.ts';
import { useRegisterWorkspaceModal } from '../utils/modalCoordinator.ts';
import { GeometricSigilLogo } from './GeometricSigilLogo.tsx';
import {
  FullVaultPlainTextExportModal,
  EmeraldGlassPlainTextExportSvg,
} from './FullVaultPlainTextExportModal.tsx';
import {
  EmeraldGlassSaveInPlaceSvg,
} from './EmeraldGlassIcons.tsx';
import { AngularCollapsibleSection } from './AngularCollapsibleSection.tsx';
import {
  HardDrive,
  FolderSync,
  FolderOpen,
  X,
  CheckCircle2,
  AlertTriangle,
  KeyRound,
  ShieldCheck,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  Sparkles,
  Copy,
  Cpu,
  Trash2,
  Download,
  Upload,
  FileCode2,
  Check,
  RotateCcw,
  Link2,
  Unlink,
  ArrowDownLeft,
  ClipboardPaste,
} from 'lucide-react';

interface LocalVaultFileModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentState: ApothecaryState;
  onRestoreState: (state: ApothecaryState) => void;
  showToast: (msg: string, isError?: boolean) => void;
  autoSyncEnabled: boolean;
  onToggleAutoSync: (enabled: boolean) => void;
  initialTab?: 'local' | 'password';
  initialPendingEnvelope?: QuantumEncryptedEnvelope | null;
  initialPendingFilename?: string | null;
  onClearPendingEnvelope?: () => void;
}

export const LocalVaultFileModal: React.FC<LocalVaultFileModalProps> = ({
  isOpen,
  onClose,
  currentState,
  onRestoreState,
  showToast,
  autoSyncEnabled,
  onToggleAutoSync,
  initialTab = 'local',
  initialPendingEnvelope = null,
  initialPendingFilename = null,
  onClearPendingEnvelope,
}) => {
  const [activeTab, setActiveTab] = useState<'local' | 'password'>(initialTab);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [showPastePanel, setShowPastePanel] = useState(false);
  const [pasteJsonText, setPasteJsonText] = useState('');

  // Local Sync & Snapshot state
  const [liveFileName, setLiveFileName] = useState<string | null>(() =>
    getLiveLocalSyncFilename()
  );
  const [isLiveHandleActive, setIsLiveHandleActive] = useState<boolean>(() =>
    hasLiveLocalSyncHandle()
  );
  const [syncMeta, setSyncMeta] = useState(() => loadFileSyncMeta());
  const [autoBackupCfg, setAutoBackupCfg] = useState(() => loadAutoBackupConfig());
  const [rollingBackups, setRollingBackups] = useState(() =>
    loadRollingAutoBackups()
  );

  // Security configuration & unlocked session
  const [securityConfig, setSecurityConfig] = useState<VaultSecurityConfig>(() =>
    loadVaultSecurityConfig()
  );
  const [unlockedSession, setUnlockedSession] = useState(() =>
    getUnlockedVaultSession()
  );

  // Password system tab state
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
  const [copiedPassphrase, setCopiedPassphrase] = useState(false);

  // Interactive Encrypt / Decrypt Unlock Prompt state
  const [unlockPrompt, setUnlockPrompt] = useState<{
    isOpen: boolean;
    action:
      | 'encrypt_local_file'
      | 'decrypt_local_file'
      | 'encrypt_imported_plaintext'
      | 'unlock_session';
    pendingEnvelope?: QuantumEncryptedEnvelope | null;
    pendingFilename?: string;
  }>({
    isOpen: false,
    action: 'unlock_session',
  });
  const [promptPassword, setPromptPassword] = useState('');
  const [promptShowPw, setPromptShowPw] = useState(false);
  const pendingPlaintextAutoEncryptRef = useRef<{
    state: ApothecaryState;
    filename: string;
  } | null>(null);

  const [isFullPlainTextExportOpen, setIsFullPlainTextExportOpen] =
    useState(false);
  const [plainTextExportFormat, setPlainTextExportFormat] = useState<
    'llm_text' | 'json'
  >('llm_text');
  const [showAndroidSubfolderPrompt, setShowAndroidSubfolderPrompt] =
    useState(false);
  const [androidSubfolderDraft, setAndroidSubfolderDraft] = useState<string>(
    () => loadAutoBackupConfig().snapshotSubfolder || 'QVaultSnapshots'
  );

  useRegisterWorkspaceModal(isOpen);

  const localEncryptedFileInputRef = useRef<HTMLInputElement>(null);
  const snapshotFileInputRef = useRef<HTMLInputElement>(null);
  const pasteTextareaRef = useRef<HTMLTextAreaElement>(null);

  const refreshLocalSyncTelemetry = () => {
    setLiveFileName(getLiveLocalSyncFilename());
    setIsLiveHandleActive(hasLiveLocalSyncHandle());
    setSyncMeta(loadFileSyncMeta());
    setAutoBackupCfg(loadAutoBackupConfig());
    setRollingBackups(loadRollingAutoBackups());
  };

  useEffect(() => {
    if (isOpen) {
      setErrorMessage(null);
      setStatusBanner(null);
      const freshCfg = loadVaultSecurityConfig();
      setSecurityConfig(freshCfg);
      setPasswordHintInput(freshCfg.passwordHint || '');
      setKdfLevelInput(freshCfg.kdfLevel || 'high');
      const sess = getUnlockedVaultSession();
      setUnlockedSession(sess);
      refreshLocalSyncTelemetry();
      // Item 4a: Opening LocalVaultFileModal is not a mutation; do not write to disk on modal open.
      if (initialPendingEnvelope) {
        setActiveTab('local');
        setUnlockPrompt({
          isOpen: true,
          action: 'decrypt_local_file',
          pendingEnvelope: initialPendingEnvelope,
          pendingFilename: initialPendingFilename || 'Imported_Vault.qvault.json',
        });
      }
    }
  }, [isOpen, initialPendingEnvelope, initialPendingFilename]);

  useEffect(() => {
    const onAutoBackupEvent = () => refreshLocalSyncTelemetry();
    window.addEventListener('re-auto-backup-updated', onAutoBackupEvent);
    return () =>
      window.removeEventListener('re-auto-backup-updated', onAutoBackupEvent);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    return registerEphemeralStagingBufferScrubber(() => {
      setPasteJsonText('');
      setPromptPassword('');
      setCurrentPasswordInput('');
      setNewPassword('');
      setConfirmPassword('');
      pendingPlaintextAutoEncryptRef.current = null;
    });
  }, [isOpen]);

  const updateAndPersistConfig = (next: VaultSecurityConfig) => {
    setSecurityConfig(next);
    saveVaultSecurityConfig(next);
  };

  // ============================================================================
  // LIVE LINKED LOCAL FILE SYNC HANDLERS
  // ============================================================================

  const ensureMasterPasswordReadyForExport = async (
    explicitPw?: string
  ): Promise<string | null> => {
    const freshCfg = loadVaultSecurityConfig();
    const freshSession = getUnlockedVaultSession();
    const activeCtx = getActiveFileEncryptionContext();
    let pw = (
      explicitPw ||
      activeCtx?.password ||
      freshSession?.password ||
      ''
    ).trim();

    if (!pw) {
      const leasePw = await recoverSessionPasswordFromActiveLease();
      if (leasePw) pw = leasePw.trim();
    }

    if (!freshCfg.isConfigured && !pw) {
      const msg =
        'Master Password must be configured before exporting or linking local backup files. Please set your Master Password below.';
      setActiveTab('password');
      setErrorMessage(msg);
      showToast(msg, true);
      return null;
    }

    if (!pw) {
      setUnlockPrompt({
        isOpen: true,
        action: 'encrypt_local_file',
      });
      return null;
    }

    return pw;
  };

  const handleCreateAndLinkFile = async () => {
    setErrorMessage(null);
    setStatusBanner(null);
    const preflightHandlePromise = requestImmediateDesktopWriteAccess(
      liveFileName,
      true
    );
    const pw = await ensureMasterPasswordReadyForExport();
    if (!pw) return;

    setLoading(true);
    try {
      await preflightHandlePromise;
      const res = await linkLiveLocalSyncFile(currentState, pw);
      refreshLocalSyncTelemetry();
      if (res.success) {
        const msg = res.linked
          ? `Linked live encrypted sync file (${res.filename}) — edits auto-encrypt & save directly!`
          : `Exported Post-Quantum encrypted sync file (${res.filename})!`;
        setStatusBanner(msg);
        showToast(msg);
      } else if (res.error && res.error !== 'File selection cancelled.') {
        setErrorMessage(res.error);
        showToast(res.error, true);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleOpenAndLinkExistingFile = async () => {
    setErrorMessage(null);
    setStatusBanner(null);
    if (!canUseFileSystemAccessPicker()) {
      triggerNativeFileInput(localEncryptedFileInputRef.current);
      return;
    }
    setLoading(true);
    try {
      // Invoke openAndLinkExistingLocalSyncFile synchronously on the click tick so showOpenFilePicker
      // preserves transient user activation (pre-switch flush happens after the handle is picked).
      const res = await openAndLinkExistingLocalSyncFile(unlockedSession?.password);
      refreshLocalSyncTelemetry();
      if (res.success && res.state) {
        onRestoreState(res.state);
        const msg = res.linked
          ? `Opened & linked "${res.filename}" for continuous two-way encrypted sync!`
          : `Loaded vault from "${res.filename}"!`;
        setStatusBanner(msg);
        showToast(msg);
      } else if (res.needsPassword && res.envelope) {
        setUnlockPrompt({
          isOpen: true,
          action: 'decrypt_local_file',
          pendingEnvelope: res.envelope,
          pendingFilename: res.filename,
        });
      } else if (res.error === 'USE_FILE_INPUT_FALLBACK') {
        triggerNativeFileInput(localEncryptedFileInputRef.current);
      } else if (res.error && res.error !== 'File selection cancelled.') {
        setErrorMessage(res.error);
        showToast(res.error, true);
      }
    } finally {
      setLoading(false);
    }
  };

  const handlePushToLinkedFile = async () => {
    setErrorMessage(null);
    setStatusBanner(null);
    // Synchronously acquire or verify readwrite permission on the click gesture tick before async password recovery
    const preflightHandlePromise = requestImmediateDesktopWriteAccess(
      liveFileName,
      true
    );
    const pw = await ensureMasterPasswordReadyForExport();
    if (!pw) return;

    setLoading(true);
    try {
      await preflightHandlePromise;
      const res = await syncVaultToLocalFile(currentState, {
        explicitPassword: pw,
        downloadCopy: false,
        promptForHandleIfMissing: true,
        trigger: 'manual_save',
      });
      refreshLocalSyncTelemetry();
      if (res.success && res.overwroteInPlace) {
        const msg = res.usedLiveHandle
          ? `Overwrote linked encrypted file in place (${res.filename})!`
          : `Saved & overwrote local vault file (${res.filename})!`;
        setStatusBanner(msg);
        showToast(msg);
      } else if (
        res.error &&
        res.error !== 'File save cancelled.' &&
        res.error !== 'File overwrite cancelled.'
      ) {
        setErrorMessage(res.error);
        showToast(res.error, true);
      }
    } finally {
      setLoading(false);
    }
  };

  const handlePullFromLinkedFile = async () => {
    setLoading(true);
    setErrorMessage(null);
    setStatusBanner(null);
    try {
      const res = await pullFromLinkedLocalSyncFile(unlockedSession?.password);
      refreshLocalSyncTelemetry();
      if (res.success && res.state) {
        onRestoreState(res.state);
        const msg = `Pulled latest vault state (${res.state.products.length} batches) from linked local file!`;
        setStatusBanner(msg);
        showToast(msg);
      } else if (res.needsPassword && res.envelope) {
        setUnlockPrompt({
          isOpen: true,
          action: 'decrypt_local_file',
          pendingEnvelope: res.envelope,
          pendingFilename: getLiveLocalSyncFilename() || 'Linked .qvault.json',
        });
      } else if (res.error) {
        setErrorMessage(res.error);
        showToast(res.error, true);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleUnlinkFile = () => {
    unlinkLiveLocalSyncFile();
    refreshLocalSyncTelemetry();
    const msg = 'Unlinked live local file handle. Rolling local snapshots remain active.';
    setStatusBanner(msg);
    showToast(msg);
  };

  const handleToggleEncryptedExport = () => {
    setPreferEncryptedExport(true);
    setSyncMeta(loadFileSyncMeta());
    if (!securityConfig.isConfigured) {
      setActiveTab('password');
      showToast(
        'Configure your Master Password to enable encrypted local exports.'
      );
      return;
    }
    showToast(
      'Zero-Plaintext Policy Active: All local exports are strictly encrypted (.qvault.json).'
    );
  };

  // ============================================================================
  // DRAG-AND-DROP / BROWSE / CLIPBOARD LOCAL FILE IMPORT & EXPORT
  // ============================================================================

  const processImportedText = async (
    content: string,
    filename: string,
    preAcquiredWritePromise?: Promise<any | null>
  ) => {
    setErrorMessage(null);
    setStatusBanner(null);
    const desktopWriteReadyPromise =
      preAcquiredWritePromise ||
      (unlockedSession?.password
        ? requestImmediateDesktopWriteAccess(filename, true)
        : Promise.resolve(null));
    setLoading(true);
    try {
      await flushPendingVaultSaveBeforeSwitch(
        currentState,
        unlockedSession?.password
      ).catch(() => {});

      const parsed = await parseVaultSyncFileContent(
        content,
        unlockedSession?.password
      );
      if (parsed.success && parsed.state) {
        await desktopWriteReadyPromise;
        setShowPastePanel(false);
        setPasteJsonText('');

        if (!parsed.wasEncrypted) {
          let effectivePw = (
            unlockedSession?.password ||
            getActiveFileEncryptionContext()?.password ||
            ''
          ).trim();
          if (!effectivePw) {
            const recovered = await recoverSessionPasswordFromActiveLease();
            if (recovered) effectivePw = recovered.trim();
          }

          if (!effectivePw) {
            pendingPlaintextAutoEncryptRef.current = {
              state: parsed.state,
              filename,
            };
            const freshCfg = loadVaultSecurityConfig();
            if (freshCfg.isConfigured) {
              setUnlockPrompt({
                isOpen: true,
                action: 'encrypt_imported_plaintext',
                pendingFilename: filename,
              });
              showToast(
                'Enter your Master Password to automatically encrypt the imported plain-text vault.'
              );
            } else {
              setActiveTab('password');
              const msg =
                'Set a Vault Master Password below to automatically encrypt your imported plain-text data.';
              setStatusBanner(msg);
              showToast(msg);
            }
            return;
          }

          await commitImportedVaultState(parsed.state, {
            password: effectivePw,
            filename,
            reason: `Auto-Encrypted Imported ${filename}`,
            skipPreSwitchFlush: true,
            writeInitialCreatedVault: true,
            forceEncryptPlaintextImport: true,
          });
          onRestoreState(parsed.state);
          refreshLocalSyncTelemetry();
          const encryptedMsg = `Imported & automatically encrypted "${filename}" (${parsed.state.products.length} batches)!`;
          setStatusBanner(encryptedMsg);
          showToast(encryptedMsg);
          return;
        }

        await commitImportedVaultState(parsed.state, {
          password: unlockedSession?.password,
          envelope: parsed.envelope,
          filename,
          reason: `Imported ${filename}`,
          skipPreSwitchFlush: true,
        });
        onRestoreState(parsed.state);
        refreshLocalSyncTelemetry();
        const msg = `Decrypted & restored "${filename}" (${parsed.state.products.length} batches)!`;
        setStatusBanner(msg);
        showToast(msg);
        return;
      }
      if (parsed.needsPassword && parsed.envelope) {
        setShowPastePanel(false);
        setPasteJsonText('');
        setUnlockPrompt({
          isOpen: true,
          action: 'decrypt_local_file',
          pendingEnvelope: parsed.envelope,
          pendingFilename: filename,
        });
        return;
      }
      const errMsg = parsed.error || `Could not parse "${filename}".`;
      setErrorMessage(errMsg);
      showToast(errMsg, true);
    } catch (err: any) {
      const errMsg = err?.message || 'Failed to read local vault file.';
      setErrorMessage(errMsg);
      showToast(errMsg, true);
    } finally {
      setLoading(false);
    }
  };

  const processImportedFile = async (file: File) => {
    setErrorMessage(null);
    setStatusBanner(null);
    const targetName = file.name || 'Imported_Vault.qvault.json';
    const desktopWriteReadyPromise = unlockedSession?.password
      ? requestImmediateDesktopWriteAccess(targetName, true)
      : Promise.resolve(null);
    setLoading(true);
    try {
      await flushPendingVaultSaveBeforeSwitch(
        currentState,
        unlockedSession?.password
      ).catch(() => {});
      const content = await readImportedVaultFileText(file);
      await processImportedText(
        content,
        targetName,
        desktopWriteReadyPromise
      );
    } catch (err: any) {
      const errMsg = err?.message || 'Failed to read local vault file.';
      setErrorMessage(errMsg);
      showToast(errMsg, true);
      setLoading(false);
    }
  };

  const handlePasteFromClipboard = async () => {
    setErrorMessage(null);
    setStatusBanner(null);
    setShowPastePanel(true);

    const focusReviewBox = () => {
      setTimeout(() => {
        pasteTextareaRef.current?.focus();
      }, 30);
    };

    const clipRes = await readClipboardTextCrossPlatform();
    if (clipRes.success && clipRes.text) {
      setPasteJsonText(clipRes.text);
      const preview = inspectPastedVaultTextPreview(clipRes.text);
      const msg = preview.isValid
        ? `Clipboard loaded for manual review: ${preview.badgeLabel}. Verify below and click "Import Pasted Backup".`
        : 'Clipboard text loaded into the review box below — please verify the JSON structure before importing.';
      setStatusBanner(msg);
      showToast('Clipboard loaded into review box — verify & click Import.');
      focusReviewBox();
      return;
    }

    focusReviewBox();
    if (clipRes.error) {
      setStatusBanner(clipRes.error);
      showToast(
        clipRes.permissionDenied
          ? 'Review box focused — press Ctrl+V or Long-Press -> Paste.'
          : 'Clipboard is empty — paste your JSON into the review box below.'
      );
    }
  };

  const handleImportLocalEncryptedFile = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    clearStaleFileHandleIfFilenameMismatch(file.name);
    processImportedFile(file);
    if (localEncryptedFileInputRef.current) {
      localEncryptedFileInputRef.current.value = '';
    }
  };

  const handleDropZoneDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    const dropHandlePromise = bindDroppedDataTransferFileHandle(
      e.dataTransfer,
      file?.name
    );
    if (file) {
      await dropHandlePromise;
      processImportedFile(file);
    }
  };

  const executeExportLocalEncryptedFile = async (password?: string) => {
    setErrorMessage(null);
    const pw = await ensureMasterPasswordReadyForExport(password);
    if (!pw) return;

    setLoading(true);
    try {
      const res = await syncVaultToLocalFile(currentState, {
        explicitPassword: pw,
        forcePortableUnencrypted: false,
        downloadCopy: true,
        trigger: 'manual_save',
      });
      refreshLocalSyncTelemetry();
      if (res.success) {
        const msg = `Exported encrypted copy (${res.filename}) & updated active vault in place!`;
        setStatusBanner(msg);
        showToast(msg);
      } else if (res.error && res.error !== 'File save cancelled.') {
        setErrorMessage(res.error);
        showToast(res.error, true);
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to export encrypted local vault file.');
    } finally {
      setLoading(false);
    }
  };

  // ============================================================================
  // ROLLING SNAPSHOT HANDLERS
  // ============================================================================

  const handleCreateManualSnapshot = async () => {
    setErrorMessage(null);
    const pw = await ensureMasterPasswordReadyForExport();
    if (!pw) return;
    try {
      const snap = await createRollingAutoBackup(
        currentState,
        'Manual Snapshot',
        true
      );
      refreshLocalSyncTelemetry();
      const msg = `Saved encrypted rolling snapshot (${snap.itemCount} batches · $${snap.totalCostBasis.toFixed(2)})!`;
      setStatusBanner(msg);
      showToast(msg);
    } catch (err: any) {
      const errMsg =
        err?.message || 'Master Password required to save encrypted snapshot.';
      setErrorMessage(errMsg);
      showToast(errMsg, true);
    }
  };

  const handleRestoreSnapshot = async (snapshotId: string) => {
    await createRollingAutoBackup(
      currentState,
      'Pre-Restore Safety Snapshot',
      true
    );
    const res = await restoreRollingAutoBackup(
      snapshotId,
      unlockedSession?.password
    );
    if (res.success && res.state) {
      await commitImportedVaultState(res.state, {
        password: unlockedSession?.password,
        reason: 'Restored Rolling Snapshot',
      });
      onRestoreState(res.state);
      refreshLocalSyncTelemetry();
      const msg = 'Restored vault from rolling local snapshot!';
      setStatusBanner(msg);
      showToast(msg);
    } else {
      setErrorMessage(res.error || 'Could not restore snapshot.');
      showToast(res.error || 'Could not restore snapshot.', true);
    }
  };

  // ============================================================================
  // PROMPT EXECUTION FOR LOCKED ENVELOPES
  // ============================================================================

  const handleExecuteUnlockPrompt = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const pwToUse = promptPassword || unlockedSession?.password || '';
    if (!pwToUse.trim()) {
      setErrorMessage('Please enter the Vault Master Password for this file.');
      return;
    }

    if (
      unlockPrompt.action !== 'decrypt_local_file' &&
      securityConfig.passwordVerificationHash &&
      !verifyPasswordAgainstConfig(pwToUse, securityConfig)
    ) {
      setErrorMessage('Incorrect Vault Master Password.');
      return;
    }

    const newSession = {
      password: pwToUse,
      unlockedAt: new Date().toISOString(),
    };
    setUnlockedSession(newSession);
    setUnlockedVaultSession(newSession);

    const currentAction = unlockPrompt.action;
    const pendingEnv = unlockPrompt.pendingEnvelope;
    const pendingName = unlockPrompt.pendingFilename;

    // Request OS file write access synchronously on the user's unlock gesture before async decryption
    const desktopWriteReadyPromise = requestImmediateDesktopWriteAccess(
      pendingName,
      currentAction === 'decrypt_local_file'
    );

    setUnlockPrompt({ isOpen: false, action: 'unlock_session' });
    setPromptPassword('');
    onClearPendingEnvelope?.();

    if (currentAction === 'encrypt_local_file') {
      await desktopWriteReadyPromise;
      await executeExportLocalEncryptedFile(pwToUse);
    } else if (currentAction === 'decrypt_local_file' && pendingEnv) {
      setLoading(true);
      try {
        const { state: decryptedState } = await decryptVaultEnvelope(
          pendingEnv,
          {
            password: pwToUse,
          }
        );
        await desktopWriteReadyPromise;
        await commitImportedVaultState(decryptedState, {
          password: pwToUse,
          envelope: pendingEnv,
          filename: pendingName || 'Vault_Sync.qvault.json',
          reason: `Decrypted & Imported ${pendingName || 'Vault_Sync.qvault.json'}`,
        });
        setSecurityConfig(loadVaultSecurityConfig());
        onRestoreState(decryptedState);
        refreshLocalSyncTelemetry();
        const msg = `Decrypted & restored "${pendingName || 'Vault_Sync.qvault.json'}" (${decryptedState.products.length} batches)!`;
        setStatusBanner(msg);
        showToast(msg);
      } catch (err: any) {
        setErrorMessage(
          err?.message || 'Decryption failed: Invalid Vault Master Password.'
        );
        showToast('Decryption failed: Invalid password.', true);
      } finally {
        setLoading(false);
      }
    } else if (
      currentAction === 'encrypt_imported_plaintext' &&
      pendingPlaintextAutoEncryptRef.current
    ) {
      const staged = pendingPlaintextAutoEncryptRef.current;
      pendingPlaintextAutoEncryptRef.current = null;
      setLoading(true);
      try {
        await desktopWriteReadyPromise;
        await commitImportedVaultState(staged.state, {
          password: pwToUse,
          filename: staged.filename,
          reason: `Auto-Encrypted Imported ${staged.filename}`,
          skipPreSwitchFlush: true,
          writeInitialCreatedVault: true,
          forceEncryptPlaintextImport: true,
        });
        setSecurityConfig(loadVaultSecurityConfig());
        onRestoreState(staged.state);
        refreshLocalSyncTelemetry();
        const msg = `Imported & automatically encrypted "${staged.filename}" (${staged.state.products.length} batches)!`;
        setStatusBanner(msg);
        showToast(msg);
      } catch (err: any) {
        setErrorMessage(
          err?.message || 'Failed to encrypt imported plain-text vault.'
        );
        showToast('Failed to encrypt imported vault.', true);
      } finally {
        setLoading(false);
      }
    } else {
      showToast('Vault session unlocked in memory!');
    }
  };

  // ============================================================================
  // PASSWORD SYSTEM CONFIGURATION HANDLERS
  // ============================================================================

  const handleSavePasswordConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setStatusBanner(null);

    if (
      securityConfig.isConfigured &&
      securityConfig.passwordVerificationHash
    ) {
      if (!verifyPasswordAgainstConfig(currentPasswordInput, securityConfig)) {
        setErrorMessage(
          'Current Vault Master Password is incorrect. Enter your existing password to update.'
        );
        return;
      }
    }

    if (newPassword.length < 8) {
      setErrorMessage(
        'New Vault Master Password must be at least 8 characters long.'
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMessage('New password and confirmation do not match.');
      return;
    }

    const verifier = createPasswordVerifier(newPassword);
    const updated: VaultSecurityConfig = {
      ...securityConfig,
      isConfigured: true,
      securityMode: 'password_only',
      registeredYubiKeys: [],
      passwordHint: passwordHintInput.trim(),
      passwordVerificationHash: verifier.hash,
      passwordVerificationSalt: verifier.salt,
      kdfLevel: kdfLevelInput,
      updatedAt: new Date().toISOString(),
    };

    updateAndPersistConfig(updated);

    const newSess = {
      password: newPassword,
      unlockedAt: new Date().toISOString(),
    };
    setUnlockedSession(newSess);
    setUnlockedVaultSession(newSess);

    const targetStateToEncrypt =
      pendingPlaintextAutoEncryptRef.current?.state || currentState;
    const pendingImportedName =
      pendingPlaintextAutoEncryptRef.current?.filename || undefined;
    pendingPlaintextAutoEncryptRef.current = null;

    try {
      purgePlaintextFromLocalDisk();
      await commitImportedVaultState(targetStateToEncrypt, {
        password: newPassword,
        kdfLevel: updated.kdfLevel,
        passwordHint: updated.passwordHint,
        securityMode: 'password_only',
        filename: pendingImportedName,
        reason: pendingImportedName
          ? `Auto-Encrypted Imported ${pendingImportedName}`
          : 'Master Password Re-Encrypted Bound Vault',
        skipPreSwitchFlush: true,
        writeInitialCreatedVault: true,
        forceEncryptPlaintextImport: true,
      });
      onRestoreState(targetStateToEncrypt);
      refreshLocalSyncTelemetry();
    } catch {
      // ignore
    }

    setCurrentPasswordInput('');
    setNewPassword('');
    setConfirmPassword('');
    setStatusBanner(
      pendingImportedName
        ? `Encrypted & imported "${pendingImportedName}" with your new Master Password!`
        : 'Vault Master Password configured & Post-Quantum ML-KEM-1024 envelope armed!'
    );
    showToast(
      pendingImportedName
        ? `Imported & encrypted "${pendingImportedName}"!`
        : 'Vault Master Password saved!'
    );
  };

  const handleGeneratePassphrase = () => {
    const generated = generateQuantumPassphrase(5);
    setNewPassword(generated);
    setConfirmPassword(generated);
    setShowPasswords(true);
  };

  const handleCopyPassphrase = () => {
    if (!newPassword) return;
    navigator.clipboard?.writeText(newPassword);
    setCopiedPassphrase(true);
    setTimeout(() => setCopiedPassphrase(false), 2000);
  };

  const { shouldRender, isClosing } = useAnimatedModalLifecycle(
    isOpen,
    onClose,
    180
  );
  if (!shouldRender) return null;

  const pwStrength = analyzePasswordStrength(newPassword);
  const isAndroidRuntime =
    hasNativeAndroidSafBridge() || isRunningInAndroidApk();
  const isCustomSnapshotFolderActive =
    isAndroidCustomSnapshotFolderConfigured(autoBackupCfg);

  const modalNode = (
    <div
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Local Vault File Manager"
      className={`fixed inset-0 bg-[#030806] qvault-frosted-modal-backdrop z-[70] flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto ${
        isClosing ? 'animate-ModalBackdropOut' : 'animate-fadeIn'
      }`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        data-testid="local-sync-manager-modal"
        data-modal-flex-shell="true"
        className={`fluent-dialog-surface faceted-modal-surface w-full max-w-2xl overflow-hidden my-auto max-h-[92dvh] flex flex-col border border-[#a9f2d5]/38 ${
          isClosing ? 'animate-tgModalOut' : 'animate-tgModal'
        }`}
      >
        {/* Header: Concise Single-Line Title (No Duplicate Linked File Pill or Multi-Line Prose) */}
        <div className="px-4 py-3 border-b border-[#a9f2d5]/22 flex items-center justify-between gap-3 bg-[#061510]/90 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="liquid-glass-monolith relative w-8 h-8 rounded-lg overflow-hidden flex items-center justify-center shrink-0">
              <div className="liquid-specular-sweep z-10 pointer-events-none" />
              <GeometricSigilLogo
                className="relative z-20 w-6 h-6 pointer-events-none"
                idPrefix="local-sync-modal-sigil"
              />
            </div>
            <h2 className="text-sm sm:text-base font-bold text-white leading-tight truncate">
              Local Vault File Manager
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Local Vault File Manager"
            className="w-8 h-8 p-0 inline-flex items-center justify-center leading-none rounded-full hover:bg-white/10 text-[#d8f8ea] hover:text-white cursor-pointer shrink-0"
          >
            <X size={18} className="block m-auto" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="grid grid-cols-2 border-b border-[#dceee8]/16 bg-[#05100c] shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('local')}
            className={`py-2.5 px-2.5 text-xs font-bold flex items-center justify-center gap-1.5 border-b-2 transition cursor-pointer whitespace-nowrap truncate ${
              activeTab === 'local'
                ? 'border-[#a9f2d5] text-[#a9f2d5] bg-[#a9f2d5]/10'
                : 'border-transparent text-[#d8f8ea] hover:text-white'
            }`}
          >
            <FolderSync size={13} className="shrink-0" />
            <span className="truncate">Local Vault &amp; Snapshots</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('password')}
            className={`py-2.5 px-2.5 text-xs font-bold flex items-center justify-center gap-1.5 border-b-2 transition cursor-pointer whitespace-nowrap truncate ${
              activeTab === 'password'
                ? 'border-[#a9f2d5] text-[#a9f2d5] bg-[#a9f2d5]/10'
                : 'border-transparent text-[#d8f8ea] hover:text-white'
            }`}
          >
            <KeyRound size={13} className="shrink-0" />
            <span className="truncate">Master Password</span>
          </button>
        </div>

        {/* Body Content */}
        <div
          data-modal-scroll-body="true"
          className="p-3.5 sm:p-5 space-y-4 overflow-y-auto overscroll-contain touch-pan-y flex-1 min-h-0 min-w-0"
        >
          {/* Status / Error Alerts */}
          {errorMessage && (
            <div className="p-3.5 rounded-2xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200 flex items-start gap-2.5">
              <AlertTriangle size={16} className="text-rose-400 shrink-0 mt-0.5" />
              <div className="flex-1 leading-relaxed">{errorMessage}</div>
              <button
                type="button"
                onClick={() => setErrorMessage(null)}
                className="w-6 h-6 p-0 inline-flex items-center justify-center leading-none text-rose-300 hover:text-white cursor-pointer shrink-0"
              >
                <X size={14} className="block m-auto" />
              </button>
            </div>
          )}

          {statusBanner && (
            <div className="p-3.5 rounded-2xl bg-emerald-950/50 border border-emerald-500/40 text-xs text-emerald-200 flex items-start gap-2.5">
              <CheckCircle2
                size={16}
                className="text-emerald-400 shrink-0 mt-0.5"
              />
              <div className="flex-1 leading-relaxed">{statusBanner}</div>
              <button
                type="button"
                onClick={() => setStatusBanner(null)}
                className="w-6 h-6 p-0 inline-flex items-center justify-center leading-none text-emerald-300 hover:text-white cursor-pointer shrink-0"
              >
                <X size={14} className="block m-auto" />
              </button>
            </div>
          )}

          {/* ===================================================================
              TAB 1: ACTIVE VAULT & COLLAPSIBLE USE-CASE FILE SECTIONS
              =================================================================== */}
          {activeTab === 'local' && (
            <div className="space-y-3 min-w-0">
              {/* Hidden native inputs kept mounted outside collapsed accordions */}
              <input
                ref={localEncryptedFileInputRef}
                data-testid="modal-local-file-input"
                type="file"
                accept=".json,.qvault,.rhvault,.txt,application/json,text/plain,application/octet-stream,*/*"
                onClick={(e) => e.stopPropagation()}
                onChange={handleImportLocalEncryptedFile}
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
                    onRestoreState(res.state);
                    refreshLocalSyncTelemetry();
                    const msg = `Restored rolling snapshot "${res.filename}" (${res.state.products.length} batches)!`;
                    setStatusBanner(msg);
                    showToast(msg);
                  } else if (res.needsPassword) {
                    await processImportedFile(file);
                  } else if (res.error) {
                    setErrorMessage(res.error);
                    showToast(res.error, true);
                  }
                }}
                className="sr-only"
              />

              {/* 1. ACTIVE VAULT & SYNC (Expanded by Default) */}
              <div
                data-testid="compact-linked-vault-file-bar"
                className="p-3 sm:p-3.5 rounded-xl volumetric-glass-card-emerald bg-[#071711]/82 border border-[#a9f2d5]/28 space-y-2.5 min-w-0"
              >
                <div className="flex items-center justify-between gap-1.5 sm:gap-2 min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0 flex-1">
                    <HardDrive size={13} className="text-[#a9f2d5] shrink-0" />
                    <span
                      data-testid="linked-vault-filename-readout"
                      title={
                        isLiveHandleActive && liveFileName
                          ? liveFileName
                          : 'Offline Device Vault'
                      }
                      className="font-mono text-[11px] sm:text-xs font-bold text-[#e6fff5] truncate min-w-0"
                    >
                      {isLiveHandleActive && liveFileName
                        ? liveFileName
                        : 'Offline Device Vault'}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                    <button
                      type="button"
                      data-testid="push-to-local-file-btn"
                      title="Save Active Vault In-Place"
                      aria-label="Manual Save Backup Trigger — Overwrite Active Vault In-Place"
                      onClick={handlePushToLinkedFile}
                      disabled={loading}
                      className="w-6.5 h-6.5 sm:w-7 sm:h-7 p-0 rounded-[4px] bg-[#a9f2d5]/15 hover:bg-[#a9f2d5]/25 border border-[#a9f2d5]/40 text-[#a9f2d5] inline-flex items-center justify-center cursor-pointer transition shrink-0"
                    >
                      <EmeraldGlassSaveInPlaceSvg className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      data-testid="toggle-local-autosave-btn"
                      title="Toggle automatic in-place save"
                      onClick={() => onToggleAutoSync(!autoSyncEnabled)}
                      className={`h-6.5 sm:h-7 px-1.5 sm:px-2.5 rounded-[4px] font-mono text-[9.5px] sm:text-[10px] font-bold border transition cursor-pointer whitespace-nowrap shrink-0 ${
                        autoSyncEnabled
                          ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                          : 'bg-black/40 text-[#d8f8ea] border-white/15'
                      }`}
                    >
                      <span className="sm:hidden">
                        {autoSyncEnabled ? 'Auto-Save' : 'Manual'}
                      </span>
                      <span className="hidden sm:inline">
                        Auto-Save: {autoSyncEnabled ? 'ON' : 'OFF'}
                      </span>
                    </button>

                    <button
                      type="button"
                      data-testid="toggle-encrypted-export-mode-btn"
                      title={
                        securityConfig.isConfigured
                          ? 'CNSA 2.0 ML-KEM-1024 + ML-DSA-87 + AES-256-GCM'
                          : 'Set Master Password'
                      }
                      onClick={handleToggleEncryptedExport}
                      className={`h-6.5 sm:h-7 px-1.5 sm:px-2.5 rounded-[4px] font-mono text-[9.5px] sm:text-[10px] font-bold border transition cursor-pointer whitespace-nowrap shrink-0 ${
                        securityConfig.isConfigured
                          ? 'bg-[#a9f2d5]/16 text-[#a9f2d5] border-[#a9f2d5]/40'
                          : 'bg-amber-500/20 text-amber-200 border-amber-400/40'
                      }`}
                    >
                      {securityConfig.isConfigured ? 'Encrypted' : 'Set PW'}
                    </button>
                  </div>
                </div>

                {/* Slim Three-Action Segmented Vault Pathway Row */}
                <div
                  data-testid="modal-vault-pathway-deck"
                  className="vault-pathway-segmented-deck vault-pathway-segmented-deck--slim"
                >
                  <button
                    type="button"
                    data-testid="open-existing-local-sync-file-btn"
                    data-pathway="import-predone-qvault"
                    onClick={handleOpenAndLinkExistingFile}
                    disabled={loading}
                    title="Open existing encrypted .json or .qvault.json vault"
                    className="vault-pathway-segment-btn disabled:opacity-50"
                  >
                    <FolderSync size={13} className="text-[#a9f2d5] shrink-0" />
                    <span className="text-[11px] font-bold truncate">
                      Import
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="revert-to-device-vault-modal-btn"
                    data-pathway="revert-device-vault"
                    data-active={!isLiveHandleActive ? 'true' : 'false'}
                    onClick={handleUnlinkFile}
                    disabled={loading}
                    title="Use on-device encrypted vault"
                    className="vault-pathway-segment-btn disabled:opacity-50"
                  >
                    <RotateCcw size={13} className="text-[#a9f2d5] shrink-0" />
                    <span className="text-[11px] font-bold truncate">
                      Device
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="link-new-local-sync-file-btn"
                    data-pathway="create-new-vault"
                    onClick={handleCreateAndLinkFile}
                    disabled={loading}
                    title="Create and link a new encrypted vault file"
                    className="vault-pathway-segment-btn disabled:opacity-50"
                  >
                    <Link2 size={13} className="text-[#a9f2d5] shrink-0" />
                    <span className="text-[11px] font-bold truncate">
                      New
                    </span>
                  </button>
                </div>

                {(isLiveHandleActive || Boolean(syncMeta.lastSyncedFilename)) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#dceee8]/16">
                    {isLiveHandleActive && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          data-testid="pull-from-local-file-btn"
                          onClick={handlePullFromLinkedFile}
                          disabled={loading}
                          className="h-6 px-2.5 rounded-[4px] bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-emerald-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition whitespace-nowrap"
                        >
                          <ArrowDownLeft size={11} />
                          <span>Pull</span>
                        </button>

                        <button
                          type="button"
                          data-testid="unlink-local-file-btn"
                          onClick={handleUnlinkFile}
                          className="h-6 px-2 rounded-[4px] bg-rose-950/50 hover:bg-rose-900/60 border border-rose-500/30 text-rose-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition whitespace-nowrap"
                        >
                          <Unlink size={11} />
                          <span>Unlink</span>
                        </button>
                      </div>
                    )}

                    {syncMeta.lastSyncedFilename && (
                      <span className="text-[10px] text-[#d8f8ea]/75 font-mono truncate max-w-full ml-auto tabular-nums">
                        Saved: {syncMeta.lastSyncedFilename}
                        {syncMeta.lastSyncedAt
                          ? ` (${new Date(syncMeta.lastSyncedAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })})`
                          : ''}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* 2. IMPORT & RESTORE (Collapsed by Default) */}
              <AngularCollapsibleSection
                testId="local-modal-section-import-restore"
                title="Import & Restore"
                icon={<Upload size={14} />}
                badge=".json · .txt"
                defaultOpen={false}
                accentVariant="emerald"
                bodyClassName="p-3.5 space-y-3"
              >
                <div
                  data-testid="modal-local-file-dropzone"
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setIsDragOver(true);
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setIsDragOver(false);
                  }}
                  onDrop={handleDropZoneDrop}
                  onClick={handleOpenAndLinkExistingFile}
                  className={`p-3.5 rounded-xl border border-dashed text-center cursor-pointer transition ${
                    isDragOver
                      ? 'border-[#a9f2d5] bg-[#a9f2d5]/15'
                      : 'border-[#a9f2d5]/30 hover:border-[#a9f2d5]/60 bg-[#04100b]/75'
                  }`}
                >
                  <div className="flex flex-col items-center justify-center gap-1">
                    <Upload size={16} className="text-[#a9f2d5]" />
                    <div className="text-xs font-bold text-[#e6fff5]">
                      Drop Vault File or Click to Browse
                    </div>
                    <div className="text-[10.5px] text-[#a9f2d5]/75 font-mono">
                      Encrypted .json / .qvault.json · LLM .txt
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    data-testid="vault-modal-load-snapshot-file-btn"
                    onClick={() => snapshotFileInputRef.current?.click()}
                    disabled={loading}
                    className="py-2 px-3 rounded-lg bg-[#06140f]/80 hover:bg-[#0b2219] border border-[#dceee8]/20 text-xs font-bold text-[#e6fff5] flex items-center justify-center gap-1.5 cursor-pointer transition"
                  >
                    <Upload size={13} className="text-[#a9f2d5] shrink-0" />
                    <span>Load Snapshot File</span>
                  </button>

                  <button
                    type="button"
                    data-testid="modal-toggle-paste-backup-btn"
                    onClick={() => {
                      if (!showPastePanel) {
                        handlePasteFromClipboard();
                      } else {
                        setShowPastePanel(false);
                      }
                    }}
                    disabled={loading}
                    className={`py-2 px-3 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                      showPastePanel
                        ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                        : 'bg-[#06140f]/80 hover:bg-[#0b2219] border-[#dceee8]/20 text-[#e6fff5]'
                    }`}
                  >
                    <ClipboardPaste size={13} className="shrink-0" />
                    <span>Paste / Clipboard</span>
                  </button>
                </div>

                {showPastePanel && (() => {
                  const pastePreview = inspectPastedVaultTextPreview(pasteJsonText);
                  return (
                    <div
                      data-testid="modal-paste-backup-panel"
                      className="pt-3 border-t border-[#dceee8]/18 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-xs font-bold text-[#a9f2d5] flex items-center gap-1.5">
                          <ClipboardPaste size={13} />
                          <span>Clipboard Import</span>
                        </span>
                        <div className="flex items-center gap-1.5">
                          {pasteJsonText.trim() && (
                            <button
                              type="button"
                              onClick={() => setPasteJsonText('')}
                              className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-[#d8f8ea] cursor-pointer"
                            >
                              Clear
                            </button>
                          )}
                          <button
                            type="button"
                            data-testid="modal-read-device-clipboard-btn"
                            onClick={handlePasteFromClipboard}
                            className="px-2.5 py-1 rounded-lg bg-[#a9f2d5]/15 hover:bg-[#a9f2d5]/25 border border-[#a9f2d5]/30 text-[11px] font-bold text-[#a9f2d5] cursor-pointer"
                          >
                            Read Clipboard
                          </button>
                        </div>
                      </div>

                      <div
                        data-testid="modal-paste-preview-status"
                        className={`py-1.5 border-y text-[11px] font-mono ${
                          pastePreview.kind === 'empty'
                            ? 'border-[#dceee8]/16 text-[#d8f8ea]/80'
                            : pastePreview.isValid
                            ? 'border-[#a9f2d5]/35 text-emerald-200'
                            : 'border-amber-500/40 text-amber-200'
                        }`}
                      >
                        <div className="font-bold">{pastePreview.badgeLabel}</div>
                        <div className="opacity-90 mt-0.5">{pastePreview.detailText}</div>
                      </div>

                      <textarea
                        ref={pasteTextareaRef}
                        data-testid="modal-paste-backup-textarea"
                        value={pasteJsonText}
                        onChange={(e) => setPasteJsonText(e.target.value)}
                        rows={4}
                        placeholder="Paste encrypted .json, .qvault.json, or LLM .txt content..."
                        className="w-full rounded-xl bg-[#030806] border border-[#dceee8]/18 px-3 py-2 text-xs font-mono text-white placeholder:text-white/30 focus:outline-none focus:border-[#a9f2d5]"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setShowPastePanel(false);
                            setPasteJsonText('');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-semibold text-[#d8f8ea] cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          data-testid="modal-paste-backup-submit-btn"
                          disabled={!pasteJsonText.trim() || loading}
                          onClick={() =>
                            processImportedText(
                              pasteJsonText.trim(),
                              'Pasted_Vault_Backup.json'
                            )
                          }
                          className="px-3.5 py-1.5 rounded-lg bg-[#a9f2d5] hover:brightness-105 disabled:opacity-40 text-[#032419] font-bold text-xs cursor-pointer"
                        >
                          Import
                        </button>
                      </div>
                    </div>
                  );
                })()}
              </AngularCollapsibleSection>

              {/* 3. EXPORT & LLM HANDOFF (Collapsed by Default) */}
              <AngularCollapsibleSection
                testId="local-modal-section-export-handoff"
                title="Export & LLM Handoff"
                icon={<Download size={14} />}
                defaultOpen={false}
                accentVariant="emerald"
                bodyClassName="p-3.5"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    data-testid="export-local-vault-file-btn"
                    onClick={() => executeExportLocalEncryptedFile()}
                    disabled={loading}
                    className="py-2.5 px-3 rounded-lg bg-[#06140f]/80 hover:bg-[#0b2219] border border-[#dceee8]/20 text-xs font-bold text-[#e6fff5] flex items-center justify-between gap-2 cursor-pointer transition"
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
                    data-testid="modal-export-legacy-template-btn"
                    onClick={() => {
                      const res = exportZeroUserdataLegacyLlmTemplate();
                      if (res.success) {
                        const msg = `Exported LLM schema template (${res.filename})!`;
                        setStatusBanner(msg);
                        showToast(msg);
                      } else {
                        const err =
                          res.error || 'Could not export LLM Schema Template.';
                        setErrorMessage(err);
                        showToast(err, true);
                      }
                    }}
                    disabled={loading}
                    className="py-2.5 px-3 rounded-lg bg-[#06140f]/80 hover:bg-[#0b2219] border border-[#dceee8]/20 text-xs font-bold text-[#a9f2d5] flex items-center justify-between gap-2 cursor-pointer transition"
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
                    data-testid="modal-llm-plaintext-handoff-export-btn"
                    onClick={() => {
                      setPlainTextExportFormat('llm_text');
                      setIsFullPlainTextExportOpen(true);
                    }}
                    disabled={loading}
                    className="py-2.5 px-3 rounded-lg bg-[#06140f]/80 hover:bg-[#0b2219] border border-[#a9f2d5]/35 text-xs font-bold text-[#e6fff5] flex items-center justify-between gap-2 cursor-pointer transition"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <EmeraldGlassPlainTextExportSvg className="w-4 h-4 shrink-0 text-[#a9f2d5]" />
                      <span className="truncate">LLM Plain Text (.txt)</span>
                    </span>
                    <span className="font-mono text-[10px] text-[#a9f2d5] shrink-0">
                      Password
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="modal-full-vault-plaintext-export-btn"
                    onClick={() => {
                      setPlainTextExportFormat('json');
                      setIsFullPlainTextExportOpen(true);
                    }}
                    disabled={loading}
                    className="py-2.5 px-3 rounded-lg bg-[#06140f]/80 hover:bg-amber-950/35 border border-amber-400/35 text-xs font-bold text-amber-200 flex items-center justify-between gap-2 cursor-pointer transition"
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

              {/* 4. ROLLING SNAPSHOTS (Collapsed by Default) */}
              <AngularCollapsibleSection
                testId="local-modal-section-rolling-snapshots"
                title="Rolling Snapshots"
                icon={<RotateCcw size={14} />}
                badge={`${rollingBackups.length}/25`}
                defaultOpen={false}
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
                        : 'bg-black/40 text-[#d8f8ea] border-white/15'
                    }`}
                  >
                    {autoBackupCfg.enabled ? 'Auto-Backup ON' : 'Auto-Backup OFF'}
                  </button>

                  {([5, 15, 30, 60] as AutoBackupIntervalMinutes[]).map(
                    (mins) => (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => {
                          const next = saveAutoBackupConfig({
                            intervalMinutes: mins,
                            enabled: true,
                          });
                          setAutoBackupCfg(next);
                          showToast(
                            `Auto-backup interval set to every ${mins} minutes.`
                          );
                        }}
                        className={`px-2 py-1 rounded-lg text-[11px] font-mono font-bold border cursor-pointer transition ${
                          autoBackupCfg.intervalMinutes === mins
                            ? 'bg-[#a9f2d5] text-[#032419] border-[#a9f2d5]'
                            : 'bg-black/30 text-[#d8f8ea] border-white/10 hover:text-white'
                        }`}
                      >
                        {mins}m
                      </button>
                    )
                  )}

                  <button
                    type="button"
                    onClick={handleCreateManualSnapshot}
                    className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/12 border border-white/15 text-[11px] font-bold text-[#a9f2d5] cursor-pointer transition"
                  >
                    + Snapshot
                  </button>

                  {rollingBackups.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        clearAllRollingAutoBackups();
                        refreshLocalSyncTelemetry();
                        showToast('Cleared rolling snapshot history.');
                      }}
                      className="px-2 py-1 rounded-lg bg-rose-950/40 hover:bg-rose-900/50 border border-rose-500/30 text-[11px] font-semibold text-rose-200 cursor-pointer transition ml-auto"
                    >
                      Clear
                    </button>
                  )}
                </div>

                {rollingBackups.length === 0 ? (
                  <div className="pt-2.5 border-t border-[#dceee8]/16 text-xs text-[#d8f8ea]/75">
                    No snapshots yet.
                  </div>
                ) : (
                  <div className="divide-y divide-[#dceee8]/16 border-t border-[#dceee8]/18 max-h-48 overflow-y-auto pr-1">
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
                            <span aria-hidden="true" className="text-[#dceee8]/35">
                              ·
                            </span>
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
                            {snap.itemCount} batches · {snap.transactionCount ?? 0} sales · $
                            {snap.totalCostBasis.toFixed(2)}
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
                                showToast(`Downloaded encrypted ${res.filename}`);
                              } else if (res.error) {
                                showToast(res.error, true);
                              }
                            }}
                            className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/12 border border-white/10 text-white font-semibold text-[11px] cursor-pointer transition"
                          >
                            Export
                          </button>
                          <button
                            type="button"
                            aria-label="Delete snapshot"
                            onClick={() => {
                              setRollingBackups(
                                deleteRollingAutoBackup(snap.id)
                              );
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
                  testId="local-modal-section-snapshot-folder"
                  title="Folder Target"
                  icon={<FolderOpen size={13} />}
                  badge={
                    isCustomSnapshotFolderActive
                      ? autoBackupCfg.customSnapshotDirectoryLabel ||
                        autoBackupCfg.vaultFolder ||
                        'Custom'
                      : isAndroidRuntime
                      ? 'Off'
                      : 'Sandbox'
                  }
                  defaultOpen={false}
                  accentVariant="emerald"
                  bodyClassName="p-3 space-y-2.5"
                >
                  <div
                    data-testid="vault-modal-snapshot-folder-status"
                    className="flex flex-wrap items-center justify-between gap-2"
                  >
                    <span className="font-mono text-[11px] text-[#a9f2d5] truncate">
                      {isCustomSnapshotFolderActive
                        ? autoBackupCfg.customSnapshotDirectoryLabel ||
                          autoBackupCfg.vaultFolder ||
                          'Custom Folder'
                        : isAndroidRuntime
                        ? 'Off (Active Vault Auto-Save Only)'
                        : 'App-Owned Sandbox'}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        data-testid="vault-modal-pick-snapshot-folder-btn"
                        onClick={async () => {
                          const winAny = typeof window !== 'undefined' ? (window as any) : null;
                          const hasNativeDirPicker = Boolean(
                            winAny &&
                              (typeof winAny.showDirectoryPicker === 'function' ||
                                typeof winAny.VaultBridge?.pickSnapshotDirectoryTree === 'function' ||
                                typeof winAny.AndroidNativeApp?.pickSnapshotDirectoryTree === 'function' ||
                                typeof winAny.RescriptingAndroidBridge?.pickSnapshotDirectoryTree === 'function')
                          );
                          if (isAndroidRuntime && !hasNativeDirPicker) {
                            setAndroidSubfolderDraft(
                              loadAutoBackupConfig().snapshotSubfolder || 'QVaultSnapshots'
                            );
                            setShowAndroidSubfolderPrompt((v) => !v);
                            return;
                          }
                          const res = await pickCustomRollingSnapshotDirectory(
                            currentState
                          );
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
                        className="px-2.5 py-1 rounded-lg bg-[#a9f2d5]/15 hover:bg-[#a9f2d5]/25 border border-[#a9f2d5]/40 text-[11px] font-bold text-[#a9f2d5] cursor-pointer transition whitespace-nowrap"
                      >
                        Choose Folder
                      </button>
                      {isCustomSnapshotFolderActive && (
                        <button
                          type="button"
                          data-testid="vault-modal-disable-snapshot-folder-btn"
                          onClick={() => {
                            const next = resetRollingSnapshotDirectoryToSandbox();
                            setAutoBackupCfg(next);
                            setShowAndroidSubfolderPrompt(false);
                            showToast(
                              isAndroidRuntime
                                ? 'Android rolling snapshot files turned off.'
                                : 'Rolling snapshots restored to App-Owned Sandbox.'
                            );
                          }}
                          className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/12 border border-white/15 text-[11px] font-semibold text-[#d8f8ea] hover:text-white cursor-pointer transition whitespace-nowrap"
                        >
                          {isAndroidRuntime ? 'Turn Off' : 'Use Sandbox'}
                        </button>
                      )}
                    </div>
                  </div>

                  {showAndroidSubfolderPrompt && (
                    <div
                      data-testid="vault-modal-android-subfolder-bar"
                      className="pt-2 border-t border-[#dceee8]/16 flex flex-wrap items-center gap-2"
                    >
                      <span className="text-[11px] font-mono text-[#a9f2d5]">
                        Downloads/
                      </span>
                      <input
                        type="text"
                        value={androidSubfolderDraft}
                        onChange={(e) => setAndroidSubfolderDraft(e.target.value)}
                        placeholder="QVaultSnapshots"
                        className="flex-1 min-w-[140px] bg-[#020805] border border-[#dceee8]/24 focus:border-[#a9f2d5] rounded-lg px-2.5 py-1 text-xs font-mono text-[#e6fff5] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await bindAndroidDownloadsSnapshotSubfolder(
                            androidSubfolderDraft,
                            currentState
                          );
                          refreshLocalSyncTelemetry();
                          setShowAndroidSubfolderPrompt(false);
                          if (res.ok) {
                            showToast(
                              `Rolling snapshots bound to "${res.directoryLabel}".`
                            );
                          } else if (res.error) {
                            showToast(res.error, true);
                          }
                        }}
                        className="px-3 py-1 rounded-lg bg-[#a9f2d5] text-[#032419] text-[11px] font-bold cursor-pointer"
                      >
                        Bind
                      </button>
                    </div>
                  )}
                </AngularCollapsibleSection>
              </AngularCollapsibleSection>
            </div>
          )}

          {/* ===================================================================
              TAB 2: VAULT MASTER PASSWORD & KEY HARDENING
              =================================================================== */}
          {activeTab === 'password' && (
            <form
              onSubmit={handleSavePasswordConfig}
              autoComplete="off"
              data-lpignore="true"
              data-1p-ignore="true"
              data-bwignore="true"
              data-form-type="other"
              className="space-y-4"
            >
              <div className="px-3.5 py-2.5 rounded-xl volumetric-glass-card-emerald bg-[#071711]/82 border border-[#a9f2d5]/28 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <KeyRound size={15} className="text-[#a9f2d5]" />
                  <h3 className="text-xs font-bold text-[#e6fff5]">
                    Vault Master Password
                  </h3>
                </div>
                <span className="text-[10.5px] font-mono text-[#a9f2d5]">
                  ML-KEM-1024 · ML-DSA-87 · SHA-512
                </span>
              </div>

              {securityConfig.isConfigured &&
                securityConfig.passwordVerificationHash && (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[#d8f8ea]">
                      Current Vault Master Password
                    </label>
                    <input
                      type="text"
                      data-masked={showPasswords ? 'false' : 'true'}
                      autoComplete="off"
                      autoCorrect="off"
                      autoCapitalize="off"
                      spellCheck={false}
                      data-lpignore="true"
                      data-1p-ignore="true"
                      data-bwignore="true"
                      data-form-type="other"
                      aria-autocomplete="none"
                      value={currentPasswordInput}
                      onChange={(e) => setCurrentPasswordInput(e.target.value)}
                      placeholder="Enter current vault password to authorize changes..."
                      className="qvault-masked-secret-input w-full bg-[#030806] border border-[#a9f2d5]/30 focus:border-[#a9f2d5] rounded-xl px-3.5 py-2.5 text-xs text-[#e6fff5] focus:outline-none"
                    />
                  </div>
                )}

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-[#e6fff5]">
                    {securityConfig.isConfigured
                      ? 'New Vault Master Password'
                      : 'Create Vault Master Password'}
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleGeneratePassphrase}
                      className="text-[11px] text-[#a9f2d5] hover:underline flex items-center gap-1 font-semibold cursor-pointer"
                    >
                      <Sparkles size={12} />
                      <span>Generate Quantum Passphrase</span>
                    </button>
                    {newPassword && (
                      <button
                        type="button"
                        onClick={handleCopyPassphrase}
                        className="text-[11px] text-[#d8f8ea]/80 hover:text-[#e6fff5] flex items-center gap-1 cursor-pointer"
                      >
                        {copiedPassphrase ? (
                          <Check size={12} className="text-emerald-400" />
                        ) : (
                          <Copy size={12} />
                        )}
                        <span>{copiedPassphrase ? 'Copied' : 'Copy'}</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="relative flex items-center w-full">
                  <input
                    type="text"
                    data-masked={showPasswords ? 'false' : 'true'}
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    data-lpignore="true"
                    data-1p-ignore="true"
                    data-bwignore="true"
                    data-form-type="other"
                    aria-autocomplete="none"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter a high-entropy password or diceware passphrase..."
                    className="qvault-masked-secret-input w-full bg-[#030806] border border-[#a9f2d5]/30 focus:border-[#a9f2d5] rounded-xl pl-3.5 pr-12 py-2.5 text-xs text-[#e6fff5] font-mono focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label={showPasswords ? 'Hide Master Password' : 'Show Master Password'}
                    onClick={() => setShowPasswords(!showPasswords)}
                    className="password-eye-toggle-btn text-[#a9f2d5]/80 hover:text-[#e6fff5] rounded-lg transition-colors cursor-pointer"
                  >
                    {showPasswords ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              {/* Entropy Meter */}
              {newPassword && (
                <div className="p-3 rounded-xl bg-[#030806] border border-[#a9f2d5]/22 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#d8f8ea]">
                      Strength:{' '}
                      <strong
                        className={
                          pwStrength.score >= 3
                            ? 'text-emerald-300'
                            : pwStrength.score === 2
                            ? 'text-amber-300'
                            : 'text-rose-300'
                        }
                      >
                        {pwStrength.label}
                      </strong>
                    </span>
                    <span className="font-mono text-[11px] text-[#a9f2d5]/85">
                      {pwStrength.entropyBits} bits ({pwStrength.postQuantumBits}{' '}
                      bits post-Grover)
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-[#061510] rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        pwStrength.score >= 4
                          ? 'bg-emerald-400 w-full'
                          : pwStrength.score === 3
                          ? 'bg-[#a9f2d5] w-3/4'
                          : pwStrength.score === 2
                          ? 'bg-amber-400 w-2/4'
                          : 'bg-rose-400 w-1/4'
                      }`}
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#e6fff5]">
                  Confirm Vault Master Password
                </label>
                <input
                  type="text"
                  data-masked={showPasswords ? 'false' : 'true'}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  data-lpignore="true"
                  data-1p-ignore="true"
                  data-bwignore="true"
                  data-form-type="other"
                  aria-autocomplete="none"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your Vault Master Password..."
                  className="qvault-masked-secret-input w-full bg-[#030806] border border-[#a9f2d5]/30 focus:border-[#a9f2d5] rounded-xl px-3.5 py-2.5 text-xs text-[#e6fff5] font-mono focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#d8f8ea]">
                    Optional Password Hint (Public Metadata)
                  </label>
                  <input
                    type="text"
                    value={passwordHintInput}
                    onChange={(e) => setPasswordHintInput(e.target.value)}
                    placeholder="e.g. Emerald notebook phrase"
                    className="w-full bg-[#030806] border border-[#a9f2d5]/30 focus:border-[#a9f2d5] rounded-xl px-3.5 py-2 text-xs text-[#e6fff5] focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#d8f8ea] flex items-center gap-1">
                    <Cpu size={13} className="text-[#a9f2d5]" />
                    <span>PBKDF2-SHA512 KDF Hardening</span>
                  </label>
                  <select
                    value={kdfLevelInput}
                    onChange={(e) =>
                      setKdfLevelInput(e.target.value as KdfHardeningLevel)
                    }
                    className="w-full bg-[#030806] border border-[#a9f2d5]/30 focus:border-[#a9f2d5] rounded-xl px-3 py-2 text-xs text-[#e6fff5] focus:outline-none"
                  >
                    <option value="standard">Standard (210,000 rounds)</option>
                    <option value="high">High (600,000 rounds)</option>
                    <option value="paranoid">
                      Paranoid Quantum-Hardened (1,000,000 rounds)
                    </option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 px-4 rounded-full bg-[#a9f2d5] hover:brightness-105 text-[#032419] font-bold text-xs flex items-center justify-center gap-2 shadow-md cursor-pointer transition"
              >
                <ShieldCheck size={16} />
                <span>
                  {securityConfig.isConfigured
                    ? 'Update Vault Master Password'
                    : 'Save & Arm Vault Master Password'}
                </span>
              </button>
            </form>
          )}
        </div>
      </div>

      {/* =====================================================================
          SUB-MODAL: INTERACTIVE UNLOCK / DECRYPT GATE (Elevated Portal Sibling)
          ===================================================================== */}
      {unlockPrompt.isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Unlock Vault File"
          data-modal-layer="elevated"
          onClick={() =>
            setUnlockPrompt({ isOpen: false, action: 'unlock_session' })
          }
          className="fixed inset-0 bg-[#030806] qvault-frosted-modal-backdrop z-[145] flex items-center justify-center p-3 sm:p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleExecuteUnlockPrompt}
            autoComplete="off"
            data-lpignore="true"
            data-1p-ignore="true"
            data-bwignore="true"
            data-form-type="other"
            className="w-full max-w-md max-h-[90dvh] overflow-hidden flex flex-col rounded-3xl volumetric-glass-card-emerald bg-[#05110c]/95 border border-[#a9f2d5]/38"
          >
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#a9f2d5]/15 border border-[#a9f2d5]/30 flex items-center justify-center text-[#a9f2d5]">
                  <Lock size={18} />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-[#e6fff5]">
                    Unlock Vault File
                  </h4>
                  <p className="text-[11px] text-[#a9f2d5]/80">
                    {unlockPrompt.pendingFilename ||
                      'ML-KEM-1024 + AES-256-GCM'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close Unlock Vault File dialog"
                onClick={() =>
                  setUnlockPrompt({ isOpen: false, action: 'unlock_session' })
                }
                className="w-7 h-7 p-0 inline-flex items-center justify-center leading-none rounded-md text-[#a9f2d5]/80 hover:text-[#e6fff5] hover:bg-[#a9f2d5]/15 cursor-pointer"
              >
                <X size={16} className="block m-auto" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#e6fff5]">
                Master Password
              </label>
              <div className="relative flex items-center w-full">
                <input
                  type="text"
                  data-masked={promptShowPw ? 'false' : 'true'}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  data-lpignore="true"
                  data-1p-ignore="true"
                  data-bwignore="true"
                  data-form-type="other"
                  aria-autocomplete="none"
                  value={promptPassword}
                  onChange={(e) => setPromptPassword(e.target.value)}
                  placeholder="Enter Master Password..."
                  className="qvault-masked-secret-input w-full bg-[#020805] border border-[#a9f2d5]/30 focus:border-[#a9f2d5] rounded-xl pl-3.5 pr-12 py-2.5 text-xs text-[#e6fff5] font-mono focus:outline-none"
                />
                <button
                  type="button"
                  aria-label={promptShowPw ? 'Hide Vault Master Password' : 'Show Vault Master Password'}
                  onClick={() => setPromptShowPw(!promptShowPw)}
                  className="password-eye-toggle-btn text-[#a9f2d5]/80 hover:text-[#e6fff5] rounded-lg transition-colors cursor-pointer"
                >
                  {promptShowPw ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
              {(unlockPrompt.pendingEnvelope?.passwordHint ||
                securityConfig.passwordHint) && (
                <p className="text-[11px] text-[#a9f2d5]">
                  Hint:{' '}
                  {unlockPrompt.pendingEnvelope?.passwordHint ||
                    securityConfig.passwordHint}
                </p>
              )}
            </div>
            </div>

            <div
              data-modal-footer-bar="true"
              className="shrink-0 qvault-geometric-action-bar flex items-center gap-2.5"
            >
              <button
                type="button"
                onClick={() =>
                  setUnlockPrompt({ isOpen: false, action: 'unlock_session' })
                }
                className="flex-1 qvault-obsidian-ghost-cancel-btn text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 qvault-emerald-liquid-cta-btn text-xs"
              >
                <Unlock size={14} />
                <span>Decrypt</span>
              </button>
            </div>
          </form>
        </div>
      )}

      <FullVaultPlainTextExportModal
        isOpen={isFullPlainTextExportOpen}
        onClose={() => setIsFullPlainTextExportOpen(false)}
        state={currentState}
        showToast={showToast}
        exportFormat={plainTextExportFormat}
        onUpdateState={onRestoreState}
        onExportSuccess={(filename) => {
          setStatusBanner(
            `Authenticated & exported plain-text vault handoff (${filename})!`
          );
        }}
      />
    </div>
  );

  if (typeof document !== 'undefined' && document.body) {
    return createPortal(modalNode, document.body);
  }
  return modalNode;
};
