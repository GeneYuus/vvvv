import React, { useState, useEffect, useRef } from 'react';
import type { ApothecaryState } from '../types.ts';
import {
  downloadFileUniversal,
  isRunningInAndroidApk,
  isRunningInWebPreview,
  suppressWindowBlurPrivacyVeilTemporarily,
  type PlatformDesignMode,
} from '../utils/platform.ts';
import { downloadAndroidApk } from '../utils/downloadApk.ts';
import {
  loadVaultSecurityConfig,
  saveVaultSecurityConfig,
  loadLocalEncryptedVaultEnvelope,
  saveLocalEncryptedVaultEnvelope,
  encryptVaultState,
  decryptVaultEnvelope,
  isQuantumEncryptedEnvelope,
  createPasswordVerifier,
  verifyPasswordAgainstConfig,
  getUnlockedVaultSession,
  setUnlockedVaultSession,
  purgePlaintextFromLocalDisk,
  resetVaultSecurityAndCredentials,
  generateQuantumPassphrase,
  extractDomInputToUtf8Bytes,
  zeroizeVaultBytes,
  bytesToUtf8,
  getAuthBackoffStatus,
  recordAuthFailure,
  resetAuthBackoff,
  computeVaultIdHash,
  getNextMonotonicRevisionForVault,
  isVaultRollbackDetectedError,
  QuantumEncryptedEnvelope,
} from '../utils/quantumCrypto.ts';
import {
  getDefaultInitialState,
  loadCanopyAtmosphericPreset,
  CANOPY_PRESET_CHANGED_EVENT,
  type CanopyAtmosphericPreset,
} from '../utils/apothecaryStore.ts';
import {
  parseVaultSyncFileContent,
  readImportedVaultFileText,
  commitImportedVaultState,
  canUseFileSystemAccessPicker,
  readClipboardTextCrossPlatform,
  inspectPastedVaultTextPreview,
  requestImmediateDesktopWriteAccess,
  reEnableDesktopFileSavingFromUserGesture,
  bindDroppedDataTransferFileHandle,
  recordDiagnosticLogoTap,
  openFileSyncDiagnosticsModal,
  probeBoundVaultStateForLogin,
  verifyAndReadBoundVaultBeforeUnlock,
  openAndBindVaultFileOnLogin,
  migrateLegacyDeviceVaultToFile,
  encryptAndWritePlaintextBoundVaultFile,
  clearInMemoryVaultSessionForRebind,
  invokeAndroidCreateVaultDocument,
  getPinnedActiveFileHandle,
  getLastDesktopSavePickerOutcome,
  getDesktopFallbackBoundEnvelopeSession,
  setDesktopFallbackBoundEnvelopeSession,
  triggerSynchronousRamHandlePermissionRequest,
  hasNativeAndroidSafBridge,
  getFileSyncStatus,
  logFileSyncDiag,
  setActiveBoundPlaintextVaultSession,
  isFileSystemDialogActive,
  cancelActiveDesktopUnlockWait,
  BoundVaultLoginStatus,
} from '../utils/fileSync.ts';
import {
  getValidBiometricQuickUnlockLease,
  unlockVaultWithBiometrics,
  armBiometricQuickUnlockAfterFullAuth,
  emergencyCloseDatabaseAndRevokeBiometrics,
  showPersistentVaultLockNotification,
  resetFirstUnlockAutoLockPopupState,
  formatLivePinTimeoutCountdown,
  formatDynamicTimeoutPresetLabel,
  getQuickPinAttemptsRemaining,
  loadPreferredDynamicTimeoutHours,
  savePreferredDynamicTimeoutHours,
  hasRememberedQuickPin,
  isValidQuickPin,
  VAULT_LOCK_BROADCAST_CHANNEL,
  MAX_QUICK_PIN_ATTEMPTS,
  MAX_BIOMETRIC_LEASE_HOURS,
} from '../utils/biometricQuickUnlock.ts';
import { GeometricSigilLogo } from './GeometricSigilLogo.tsx';
import { EmptyFractalGlassLattice } from './EmptyFractalGlassLattice.tsx';
import { SeasonalGeometricSpiderWebs } from './SeasonalGeometricSpiderWebs.tsx';
import { MatrixNumber } from './MatrixNumber.tsx';
import {
  Lock,
  ShieldCheck,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Database,
  FolderOpen,
  ClipboardPaste,
  Terminal,
} from 'lucide-react';

interface VaultLockGateModalProps {
  designMode: PlatformDesignMode;
  currentState: ApothecaryState;
  isSplashActive?: boolean;
  lockFlushError?: string | null;
  onPlaintextNotice?: (notice: string) => void;
  onOpenLocalVaultManager?: () => void;
  onOpenWindowsApp?: () => void;
  onOpenAndroidApk?: () => void;
  onPortalMorphStart?: (decryptedState: ApothecaryState, methodLabel: string) => void;
  onUnlockSuccess: (decryptedState: ApothecaryState, methodLabel: string) => void;
}

type LoginStep = 'unified-unlock' | 'new-database';

interface SelectedVaultSource {
  type: 'file';
  label: string;
  sublabel?: string;
  envelope?: QuantumEncryptedEnvelope | null;
  unencryptedState?: ApothecaryState | null;
}

// ============================================================================
// CUSTOM-DESIGNED EMERALD LIQUID-GLASS ARCHITECTURAL SVG ICONS
// Slightly rounded micro-chamfered geometry, dual-stop emerald refraction,
// and internal specular facets for a distraction-free login entry point.
// ============================================================================

const EmeraldGlassVaultArchiveSvg: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none ${className}`}
  >
    <rect
      x="2.5"
      y="3.5"
      width="15"
      height="13"
      rx="2.2"
      fill="rgba(16, 185, 129, 0.22)"
      stroke="#a9f2d5"
      strokeWidth="1.35"
    />
    <path
      d="M 2.8 8.2 H 17.2"
      stroke="rgba(169, 242, 213, 0.65)"
      strokeWidth="1.15"
      strokeLinecap="round"
    />
    <rect
      x="7.4"
      y="10.6"
      width="5.2"
      height="2.6"
      rx="0.9"
      fill="rgba(169, 242, 213, 0.35)"
      stroke="#e6fff5"
      strokeWidth="1.1"
    />
  </svg>
);

const EmeraldGlassClipboardSvg: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none ${className}`}
  >
    <rect
      x="4"
      y="4.5"
      width="12"
      height="13"
      rx="2"
      fill="rgba(16, 185, 129, 0.2)"
      stroke="currentColor"
      strokeWidth="1.35"
    />
    <rect
      x="7.2"
      y="2.4"
      width="5.6"
      height="3.2"
      rx="1"
      fill="#061812"
      stroke="currentColor"
      strokeWidth="1.25"
    />
    <path
      d="M 7.2 9.6 H 12.8 M 7.2 12.8 H 11.2"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
    />
  </svg>
);

const EmeraldGlassImportVaultSvg: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none ${className}`}
  >
    <path
      d="M 3 6.2 Q 3 4.5 4.7 4.5 H 8.1 L 9.8 6.3 H 15.3 Q 17 6.3 17 8 V 14.8 Q 17 16.5 15.3 16.5 H 4.7 Q 3 16.5 3 14.8 Z"
      fill="rgba(16, 185, 129, 0.22)"
      stroke="#a9f2d5"
      strokeWidth="1.35"
      strokeLinejoin="round"
    />
    <path
      d="M 10 13.8 V 8.6 M 7.8 10.6 L 10 8.4 L 12.2 10.6"
      stroke="#e6fff5"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const EmeraldGlassDeviceVaultSvg: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none ${className}`}
  >
    <rect
      x="3"
      y="4"
      width="14"
      height="12"
      rx="2.2"
      fill="rgba(16, 185, 129, 0.22)"
      stroke="#a9f2d5"
      strokeWidth="1.35"
    />
    <circle
      cx="10"
      cy="10"
      r="2.8"
      fill="rgba(169, 242, 213, 0.28)"
      stroke="#e6fff5"
      strokeWidth="1.25"
    />
    <path
      d="M 10 5.6 V 7.2 M 10 12.8 V 14.4 M 5.6 10 H 7.2 M 12.8 10 H 14.4"
      stroke="#a9f2d5"
      strokeWidth="1.2"
      strokeLinecap="round"
    />
  </svg>
);

const EmeraldGlassCreateVaultSvg: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none ${className}`}
  >
    <rect
      x="3.2"
      y="3.2"
      width="13.6"
      height="13.6"
      rx="2.4"
      fill="rgba(16, 185, 129, 0.22)"
      stroke="#a9f2d5"
      strokeWidth="1.35"
    />
    <path
      d="M 10 6.5 V 13.5 M 6.5 10 H 13.5"
      stroke="#e6fff5"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </svg>
);

const EmeraldGlassQuickSealSvg: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none ${className}`}
  >
    <path
      d="M 10 2.6 L 15.8 5.1 V 9.8 C 15.8 13.4 13.3 16.2 10 17.4 C 6.7 16.2 4.2 13.4 4.2 9.8 V 5.1 Z"
      fill="rgba(244, 63, 94, 0.26)"
      stroke="#fda4af"
      strokeWidth="1.35"
      strokeLinejoin="round"
    />
    <path
      d="M 10 7.2 V 10.6 M 10 13.1 H 10.01"
      stroke="#ffe4e6"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </svg>
);

const EmeraldGlassMasterKeySvg: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none ${className}`}
  >
    <circle
      cx="6.8"
      cy="10"
      r="3.4"
      fill="rgba(16, 185, 129, 0.25)"
      stroke="#a9f2d5"
      strokeWidth="1.35"
    />
    <path
      d="M 10.2 10 H 16.8 M 14.2 10 V 12.6 M 16.4 10 V 13.2"
      stroke="#e6fff5"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const EmeraldGlassPinPadSvg: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none ${className}`}
  >
    <rect
      x="3.5"
      y="3.5"
      width="5.2"
      height="5.2"
      rx="1.2"
      fill="rgba(16, 185, 129, 0.25)"
      stroke="#a9f2d5"
      strokeWidth="1.25"
    />
    <rect
      x="11.3"
      y="3.5"
      width="5.2"
      height="5.2"
      rx="1.2"
      fill="rgba(16, 185, 129, 0.25)"
      stroke="#a9f2d5"
      strokeWidth="1.25"
    />
    <rect
      x="3.5"
      y="11.3"
      width="5.2"
      height="5.2"
      rx="1.2"
      fill="rgba(16, 185, 129, 0.25)"
      stroke="#a9f2d5"
      strokeWidth="1.25"
    />
    <rect
      x="11.3"
      y="11.3"
      width="5.2"
      height="5.2"
      rx="1.2"
      fill="rgba(169, 242, 213, 0.38)"
      stroke="#e6fff5"
      strokeWidth="1.25"
    />
  </svg>
);

const EmeraldGlassSparkKeySvg: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none ${className}`}
  >
    <path
      d="M 10 2.5 L 11.7 7.6 L 16.8 9.3 L 11.7 11 L 10 16.1 L 8.3 11 L 3.2 9.3 L 8.3 7.6 Z"
      fill="rgba(16, 185, 129, 0.28)"
      stroke="#a9f2d5"
      strokeWidth="1.3"
      strokeLinejoin="round"
    />
    <circle cx="15.5" cy="4.5" r="1.1" fill="#e6fff5" />
  </svg>
);

const EmeraldGlassWindowsExeSvg: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none ${className}`}
  >
    <rect
      x="2.5"
      y="3.2"
      width="15"
      height="10.4"
      rx="1.8"
      fill="rgba(16, 185, 129, 0.22)"
      stroke="#a9f2d5"
      strokeWidth="1.3"
    />
    <path
      d="M 10 3.4 V 13.4 M 2.7 8.4 H 17.3 M 6.8 16.6 H 13.2 M 10 13.6 V 16.6"
      stroke="#e6fff5"
      strokeWidth="1.2"
      strokeLinecap="round"
    />
  </svg>
);

const EmeraldGlassAndroidApkSvg: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none ${className}`}
  >
    <rect
      x="5.2"
      y="2.4"
      width="9.6"
      height="15.2"
      rx="2"
      fill="rgba(16, 185, 129, 0.22)"
      stroke="#a9f2d5"
      strokeWidth="1.3"
    />
    <path
      d="M 8.2 4.6 H 11.8 M 9.1 15.2 H 10.9"
      stroke="#e6fff5"
      strokeWidth="1.3"
      strokeLinecap="round"
    />
  </svg>
);

const EmeraldGlassEyeToggleSvg: React.FC<{
  visible: boolean;
  className?: string;
}> = ({ visible, className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none ${className}`}
  >
    <path
      d="M 2.2 10 Q 6.2 4.6 10 4.6 Q 13.8 4.6 17.8 10 Q 13.8 15.4 10 15.4 Q 6.2 15.4 2.2 10 Z"
      fill="rgba(16, 185, 129, 0.14)"
      stroke="#a9f2d5"
      strokeWidth="1.3"
      strokeLinejoin="round"
    />
    <circle
      cx="10"
      cy="10"
      r="2.4"
      fill={visible ? '#e6fff5' : 'rgba(169, 242, 213, 0.35)'}
      stroke="#e6fff5"
      strokeWidth="1.15"
    />
    {!visible && (
      <path
        d="M 4.2 15.8 L 15.8 4.2"
        stroke="#e6fff5"
        strokeWidth="1.35"
        strokeLinecap="round"
      />
    )}
  </svg>
);

const EmeraldGlassOptionsMenuSvg: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none ${className}`}
  >
    <rect
      x="3.2"
      y="4.4"
      width="13.6"
      height="2.2"
      rx="1"
      fill="rgba(16, 185, 129, 0.25)"
      stroke="#e6fff5"
      strokeWidth="1.15"
    />
    <rect
      x="3.2"
      y="8.9"
      width="13.6"
      height="2.2"
      rx="1"
      fill="rgba(16, 185, 129, 0.25)"
      stroke="#a9f2d5"
      strokeWidth="1.15"
    />
    <rect
      x="3.2"
      y="13.4"
      width="13.6"
      height="2.2"
      rx="1"
      fill="rgba(16, 185, 129, 0.25)"
      stroke="#e6fff5"
      strokeWidth="1.15"
    />
  </svg>
);

export const VaultLockGateModal: React.FC<VaultLockGateModalProps> = ({
  designMode,
  currentState,
  isSplashActive = false,
  lockFlushError = null,
  onPlaintextNotice,
  onOpenLocalVaultManager: _onOpenLocalVaultManager,
  onOpenWindowsApp,
  onOpenAndroidApk,
  onPortalMorphStart,
  onUnlockSuccess,
}) => {
  const isFluent = designMode === 'windows-fluent';
  const [isOptionsMenuOpen, setIsOptionsMenuOpen] = useState(false);
  const optionsMenuContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOptionsMenuOpen) return;
    const handleOutsidePointerDown = (e: PointerEvent) => {
      if (
        optionsMenuContainerRef.current &&
        !optionsMenuContainerRef.current.contains(e.target as Node)
      ) {
        setIsOptionsMenuOpen(false);
      }
    };
    const handleEscKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOptionsMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', handleOutsidePointerDown);
    window.addEventListener('keydown', handleEscKey);
    return () => {
      document.removeEventListener('pointerdown', handleOutsidePointerDown);
      window.removeEventListener('keydown', handleEscKey);
    };
  }, [isOptionsMenuOpen]);

  const [securityConfig, setSecurityConfig] = useState(() =>
    loadVaultSecurityConfig()
  );
  const [validLease, setValidLease] = useState(() =>
    getValidBiometricQuickUnlockLease()
  );
  const [boundStatus, setBoundStatus] = useState<BoundVaultLoginStatus>(() => {
    const syncMeta = getFileSyncStatus();
    const initialLease = getValidBiometricQuickUnlockLease();
    const isAndroidEnv = hasNativeAndroidSafBridge() || isRunningInAndroidApk();
    const hasInitialBound = Boolean(
      syncMeta.linkedFileName || (initialLease && initialLease.hasQuickPin)
    );
    const initialName =
      syncMeta.linkedFileName ||
      (initialLease && initialLease.hasQuickPin
        ? 'Re_Vault_Active.qvault.json'
        : null);
    return {
      gateState: hasInitialBound ? 'bound-present' : 'unbound',
      platform: isAndroidEnv ? 'android' : 'desktop',
      displayName: initialName,
      decodedPath: initialName,
      sizeBytes: null,
      lastModifiedIso: syncMeta.lastSyncedAt || initialLease?.issuedAt || null,
      permissionState: isAndroidEnv ? 'android-saf' : 'prompt',
      envelope: loadLocalEncryptedVaultEnvelope(),
      unencryptedState: null,
      hasLegacyDeviceVault: Boolean(loadLocalEncryptedVaultEnvelope()),
    };
  });
  const [remainingMs, setRemainingMs] = useState<number>(() =>
    validLease ? Math.max(0, Date.parse(validLease.expiresAt) - Date.now()) : 0
  );
  const [pinAttemptsRemaining, setPinAttemptsRemaining] = useState<number>(() =>
    getQuickPinAttemptsRemaining()
  );

  // Unified Single-Screen Local Unlock Architecture
  const [currentStep, setCurrentStep] = useState<LoginStep>('unified-unlock');
  const [stepDirection, setStepDirection] = useState<'forward' | 'backward'>(
    'forward'
  );
  const [stepExitDirection, setStepExitDirection] = useState<
    'forward' | 'backward' | null
  >(null);
  const stepTransitionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  const [selectedSource, setSelectedSource] = useState<SelectedVaultSource>(
    () => ({
      type: 'file',
      label: 'Unbound Vault File',
      sublabel: 'Open or create a .qvault.json file to continue',
      envelope: null,
      unencryptedState: null,
    })
  );

  // OS-anchored whole-file anti-rollback override confirmation state.
  // Secret credential bytes are NEVER placed in React state; they live strictly in a
  // zeroized Uint8Array ref cleared on confirm, cancel, or unmount.
  const [pendingRollbackChallenge, setPendingRollbackChallenge] = useState<{
    expectedRevision: number;
    observedRevision: number;
    reason: string;
    targetEnvelope: QuantumEncryptedEnvelope | null;
    rawText?: string;
    resolvedName: string;
    mode: 'password' | 'pin';
  } | null>(null);
  const rollbackOverrideSecretBytesRef = useRef<Uint8Array | null>(null);

  const clearPendingRollbackChallenge = () => {
    if (rollbackOverrideSecretBytesRef.current) {
      zeroizeVaultBytes(rollbackOverrideSecretBytesRef.current);
      rollbackOverrideSecretBytesRef.current = null;
    }
    setPendingRollbackChallenge(null);
  };

  useEffect(() => {
    return () => {
      if (rollbackOverrideSecretBytesRef.current) {
        zeroizeVaultBytes(rollbackOverrideSecretBytesRef.current);
        rollbackOverrideSecretBytesRef.current = null;
      }
    };
  }, []);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [isPortalOpening, setIsPortalOpening] = useState(false);
  const portalSnapShutTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  // Uncontrolled zero-string Master Password & Quick PIN (4-16 digits) DOM refs
  const [isQuickPinValid, setIsQuickPinValid] = useState(false);
  const [showQuickPinUnlock, setShowQuickPinUnlock] = useState(false);
  const [pinErrorShake, setPinErrorShake] = useState<boolean>(false);
  const pinInputRef = useRef<HTMLInputElement | null>(null);
  const passwordInputRef = useRef<HTMLInputElement | null>(null);
  const newPasswordInputRef = useRef<HTMLInputElement | null>(null);
  const confirmPasswordInputRef = useRef<HTMLInputElement | null>(null);
  const plaintextNewPasswordInputRef = useRef<HTMLInputElement | null>(null);
  const plaintextConfirmPasswordInputRef = useRef<HTMLInputElement | null>(null);
  const unlockInFlightRef = useRef<boolean>(false);
  const isBusyRef = useRef<boolean>(false);
  const boundProbeSeqRef = useRef<number>(0);
  const unlockAttemptIdRef = useRef<number>(0);

  const clearAllSecretDomInputs = () => {
    if (passwordInputRef.current) passwordInputRef.current.value = '';
    if (pinInputRef.current) pinInputRef.current.value = '';
    if (newPasswordInputRef.current) newPasswordInputRef.current.value = '';
    if (confirmPasswordInputRef.current) confirmPasswordInputRef.current.value = '';
    if (plaintextNewPasswordInputRef.current) plaintextNewPasswordInputRef.current.value = '';
    if (plaintextConfirmPasswordInputRef.current) plaintextConfirmPasswordInputRef.current.value = '';
    setIsQuickPinValid(false);
  };

  const focusMasterPasswordInputSoon = () => {
    if (typeof window === 'undefined') return;
    window.requestAnimationFrame(() => {
      passwordInputRef.current?.focus();
    });
    window.setTimeout(() => {
      passwordInputRef.current?.focus();
    }, 65);
  };

  // New Database Setup fields (passwords kept strictly out of React state)
  const [newVaultFilename, setNewVaultFilename] = useState(
    'Re_Vault_Active.qvault.json'
  );
  const [passwordHint, setPasswordHint] = useState('');
  const [plaintextQuickPin, setPlaintextQuickPin] = useState('');
  const [showNewPasswords, setShowNewPasswords] = useState(false);
  const [startEmptyDatabase, setStartEmptyDatabase] = useState(false);

  const [selectedLeaseHours] = useState<number>(() =>
    loadPreferredDynamicTimeoutHours()
  );
  const [isBusy, setIsBusy] = useState(false);
  const [desktopUnlockWaitMessage, setDesktopUnlockWaitMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reconnectVaultNotice, setReconnectVaultNotice] = useState<string | null>(
    null
  );
  isBusyRef.current = isBusy;
  const [canopyPreset, setCanopyPreset] = useState<CanopyAtmosphericPreset>(() =>
    loadCanopyAtmosphericPreset()
  );

  useEffect(() => {
    const syncPreset = (ev?: Event) => {
      const custom = ev as
        | CustomEvent<{ preset?: CanopyAtmosphericPreset } | CanopyAtmosphericPreset>
        | undefined;
      const next =
        typeof custom?.detail === 'string'
          ? custom.detail
          : custom?.detail?.preset || loadCanopyAtmosphericPreset();
      setCanopyPreset(next);
    };
    window.addEventListener(CANOPY_PRESET_CHANGED_EVENT, syncPreset);
    return () => {
      window.removeEventListener(CANOPY_PRESET_CHANGED_EVENT, syncPreset);
    };
  }, []);

  const isWinterFrostRimActive =
    canopyPreset === 'rain' || canopyPreset === 'frost';

  const renderCrystallineFrostRim = (slotId: 'input' | 'unlock-btn') => (
    <span
      data-testid="login-crystalline-frost-rim"
      data-frost-rim-slot={slotId}
      data-frost-rim-active={isWinterFrostRimActive ? 'true' : 'false'}
      aria-hidden="true"
      className="qvault-crystalline-frost-rim hidden pointer-events-none"
    />
  );

  const refreshBoundVaultStatus = async () => {
    const seq = ++boundProbeSeqRef.current;
    const status = await probeBoundVaultStateForLogin();
    if (seq !== boundProbeSeqRef.current) {
      return status;
    }
    setBoundStatus(status);
    if (status.gateState === 'bound-present' && status.displayName) {
      setSelectedSource((prev) => ({
        ...prev,
        type: 'file',
        label: status.displayName || prev.label,
        sublabel: status.decodedPath || prev.sublabel,
        envelope: status.envelope ?? prev.envelope,
        unencryptedState: status.envelope ? null : (status.unencryptedState ?? prev.unencryptedState),
      }));
    }
    return status;
  };

  useEffect(() => {
    refreshBoundVaultStatus().catch(() => {});
    const onSyncUpdated = () => {
      if (unlockInFlightRef.current || isFileSystemDialogActive()) {
        return;
      }
      refreshBoundVaultStatus().catch(() => {});
    };
    const onDesktopUnlockWaitState = (ev: Event) => {
      const detail = (ev as CustomEvent<{ waiting?: boolean; message?: string | null }>).detail;
      setDesktopUnlockWaitMessage(detail?.waiting ? detail.message || 'Waiting for browser dialog…' : null);
    };
    window.addEventListener('re-file-sync-updated', onSyncUpdated);
    window.addEventListener('rh-desktop-unlock-wait-state', onDesktopUnlockWaitState);
    return () => {
      window.removeEventListener('re-file-sync-updated', onSyncUpdated);
      window.removeEventListener('rh-desktop-unlock-wait-state', onDesktopUnlockWaitState);
      cancelActiveDesktopUnlockWait();
    };
  }, []);

  // Strictly mutually exclusive 4-Digit Quick PIN vs Master Password screen state
  // Only eligible when a bound vault file is present (`bound-present`)
  const isPinScreenEligible = Boolean(
    boundStatus.gateState === 'bound-present' &&
      validLease &&
      validLease.hasQuickPin === true &&
      Boolean(validLease.quickPinSaltBase64) &&
      remainingMs > 0 &&
      pinAttemptsRemaining > 0
  );
  const [manualPasswordOverride, setManualPasswordOverride] = useState(false);
  const [displayedAuthMode, setDisplayedAuthMode] = useState<
    'pin-only' | 'password-only'
  >(() => (isPinScreenEligible ? 'pin-only' : 'password-only'));
  const [isAuthModeExiting, setIsAuthModeExiting] = useState(false);
  const authModeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const switchAuthModeWithTransition = (
    nextMode: 'pin-only' | 'password-only',
    overridePassword: boolean
  ) => {
    setManualPasswordOverride(overridePassword);
    if (nextMode === displayedAuthMode) return;
    if (authModeTimerRef.current) {
      clearTimeout(authModeTimerRef.current);
    }
    setDisplayedAuthMode(nextMode);
    setIsAuthModeExiting(true);
    authModeTimerRef.current = setTimeout(() => {
      setIsAuthModeExiting(false);
      authModeTimerRef.current = null;
    }, 320);
  };

  useEffect(() => {
    const targetMode: 'pin-only' | 'password-only' =
      isPinScreenEligible && !manualPasswordOverride
        ? 'pin-only'
        : 'password-only';

    if (targetMode === displayedAuthMode) return;

    setDisplayedAuthMode(targetMode);
    setIsAuthModeExiting(true);
    if (!isPinScreenEligible && remainingMs <= 0 && !errorMsg && validLease) {
      setErrorMsg(
        'Quick PIN timeout expired. Switched automatically to Master Password screen.'
      );
    }
    const timer = setTimeout(() => {
      setIsAuthModeExiting(false);
    }, 600);

    return () => clearTimeout(timer);
  }, [
    isPinScreenEligible,
    manualPasswordOverride,
    displayedAuthMode,
    remainingMs,
    errorMsg,
    validLease,
  ]);

  const [isSplashShadeInActive, setIsSplashShadeInActive] = useState<boolean>(false);
  const prevSplashActiveRef = useRef<boolean>(isSplashActive);

  useEffect(() => {
    if (prevSplashActiveRef.current && !isSplashActive) {
      setIsSplashShadeInActive(true);
      const timer = setTimeout(() => {
        setIsSplashShadeInActive(false);
      }, 600);
      prevSplashActiveRef.current = isSplashActive;
      return () => clearTimeout(timer);
    }
    prevSplashActiveRef.current = isSplashActive;
  }, [isSplashActive]);

  useEffect(() => {
    if (
      boundStatus.gateState === 'bound-present' &&
      displayedAuthMode === 'pin-only' &&
      validLease?.hasQuickPin &&
      !isSplashActive
    ) {
      const focusTimer = setTimeout(() => {
        pinInputRef.current?.focus();
      }, 60);
      return () => clearTimeout(focusTimer);
    }
  }, [
    boundStatus.gateState,
    displayedAuthMode,
    validLease?.hasQuickPin,
    isSplashActive,
  ]);

  const navigateToStep = (
    nextStep: LoginStep,
    direction: 'forward' | 'backward',
    skipHistoryPush = false
  ) => {
    if (nextStep === currentStep) return;
    if (stepTransitionTimerRef.current) {
      clearTimeout(stepTransitionTimerRef.current);
    }
    setStepDirection(direction);
    setCurrentStep(nextStep);
    setStepExitDirection(direction);

    if (!skipHistoryPush && typeof window !== 'undefined') {
      try {
        window.history?.pushState({ rhLoginStep: nextStep }, '');
      } catch {
        // Ignore history restrictions in sandboxed environments
      }
    }

    stepTransitionTimerRef.current = setTimeout(() => {
      setStepExitDirection(null);
      stepTransitionTimerRef.current = null;
    }, 600);
  };

  useEffect(() => {
    return () => {
      if (stepTransitionTimerRef.current) {
        clearTimeout(stepTransitionTimerRef.current);
      }
      if (authModeTimerRef.current) {
        clearTimeout(authModeTimerRef.current);
      }
      if (portalSnapShutTimerRef.current) {
        clearTimeout(portalSnapShutTimerRef.current);
      }
    };
  }, []);

  // Live 1-second dynamic timeout watchdog + instant Quick-Seal revocation listener for the 4-Digit Quick PIN screen
  useEffect(() => {
    const syncLeaseState = () => {
      const current = getValidBiometricQuickUnlockLease();
      setValidLease(current);
      setPinAttemptsRemaining(getQuickPinAttemptsRemaining());
      setRemainingMs(
        current ? Math.max(0, Date.parse(current.expiresAt) - Date.now()) : 0
      );
    };

    const handleEmergencyQuickSeal = () => {
      setValidLease(null);
      setRemainingMs(0);
      clearAllSecretDomInputs();
      setManualPasswordOverride(true);
      setDisplayedAuthMode('password-only');
      setErrorMsg(
        'Quick-Seal activated — Quick PIN lease wiped. Master Password required.'
      );
    };

    const onForegroundResume = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return;
      }
      syncLeaseState();
      // Never race against an active Unlock click, busy decryption, or OS file/permission dialog.
      if (
        unlockInFlightRef.current ||
        isBusyRef.current ||
        isFileSystemDialogActive()
      ) {
        return;
      }
      refreshBoundVaultStatus().catch(() => {});
    };

    const timer = setInterval(syncLeaseState, 1000);
    window.addEventListener('rh-quick-pin-lease-updated', syncLeaseState);
    window.addEventListener('rh-emergency-quick-seal', handleEmergencyQuickSeal);
    window.addEventListener('focus', onForegroundResume);
    document.addEventListener('visibilitychange', onForegroundResume);

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        bc = new BroadcastChannel(VAULT_LOCK_BROADCAST_CHANNEL);
        bc.onmessage = (ev) => {
          if (ev.data?.type === 'EMERGENCY_SEAL_AND_REVOKE_BIOMETRICS') {
            handleEmergencyQuickSeal();
          }
        };
      } catch {
        // Ignore BroadcastChannel errors
      }
    }

    const onSwMessage = (ev: MessageEvent) => {
      if (ev.data?.type === 'EMERGENCY_SEAL_AND_REVOKE_BIOMETRICS') {
        handleEmergencyQuickSeal();
      }
    };
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', onSwMessage);
    }

    return () => {
      clearInterval(timer);
      window.removeEventListener('rh-quick-pin-lease-updated', syncLeaseState);
      window.removeEventListener(
        'rh-emergency-quick-seal',
        handleEmergencyQuickSeal
      );
      window.removeEventListener('focus', onForegroundResume);
      document.removeEventListener('visibilitychange', onForegroundResume);
      if (bc) bc.close();
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', onSwMessage);
      }
    };
  }, []);

  // Support invisible native backflow navigation (popstate, Mouse Back button XButton1, Escape, Alt+Left, Android hardware back)
  useEffect(() => {
    const handleStepBack = (fromPopState = false): boolean => {
      if (currentStep !== 'unified-unlock') {
        setErrorMsg(null);
        navigateToStep('unified-unlock', 'backward', fromPopState);
        return true;
      }
      return false;
    };

    (window as any).__VAULT_LOGIN_STEP_BACK__ = () => handleStepBack(false);

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tagName = target?.tagName?.toLowerCase();
      const isEditable =
        tagName === 'input' ||
        tagName === 'textarea' ||
        tagName === 'select' ||
        Boolean(target?.isContentEditable);

      if (e.key === 'Escape' || (e.altKey && e.key === 'ArrowLeft')) {
        if (currentStep !== 'unified-unlock') {
          e.preventDefault();
          handleStepBack(false);
        }
      } else if (
        e.key === 'Backspace' &&
        !isEditable &&
        currentStep !== 'unified-unlock'
      ) {
        e.preventDefault();
        handleStepBack(false);
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 3 && currentStep !== 'unified-unlock') {
        e.preventDefault();
        e.stopPropagation();
        handleStepBack(false);
      }
    };

    const onPopState = () => {
      if (currentStep !== 'unified-unlock') {
        handleStepBack(true);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('auxclick', onMouseUp);
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('auxclick', onMouseUp);
      window.removeEventListener('popstate', onPopState);
      if ((window as any).__VAULT_LOGIN_STEP_BACK__) {
        delete (window as any).__VAULT_LOGIN_STEP_BACK__;
      }
    };
  }, [currentStep]);

  const PORTAL_SNAP_SHUT_DURATION_MS = 180;
  const PORTAL_PIN_WARP_DURATION_MS = 180;
  const PORTAL_PASSWORD_SNAP_SHUT_DURATION_MS = 180;
  const PORTAL_ANDROID_SYNC_FADE_DURATION_MS = 180;
  const [portalUnlockMethod, setPortalUnlockMethod] = useState<'pin' | 'password'>('password');

  const dismissLockScreenSoftKeyboardSync = () => {
    if (typeof document === 'undefined') return;
    try {
      const releaseInput = (el: Element | null) => {
        if (!el || !(el instanceof HTMLElement)) return;
        if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
          const prevReadOnly = el.readOnly;
          el.readOnly = true;
          el.blur();
          el.readOnly = prevReadOnly;
        } else {
          el.blur();
        }
      };
      releaseInput(document.activeElement);
      const loginInputs = document.querySelectorAll(
        '[data-login-portal-root="true"] input, [data-login-portal-root="true"] textarea'
      );
      loginInputs.forEach((node) => releaseInput(node));
      if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
        window.scrollTo(0, 0);
      }
    } catch {
      // ignore focus cleanup errors in non-DOM test harnesses
    }
  };

  const completeWithPortalReveal = (
    decryptedState: ApothecaryState,
    methodLabel: string,
    unlockMethod: 'pin' | 'password' = 'password'
  ) => {
    // Only dismiss soft-keyboard IME inputs on mobile/Android; on Desktop, calling el.blur()
    // immediately before unmounting the lock screen causes spurious window blur events.
    if (designMode === 'android-m3') {
      dismissLockScreenSoftKeyboardSync();
    } else if (
      typeof document === 'undefined' ||
      document.visibilityState === 'visible'
    ) {
      suppressWindowBlurPrivacyVeilTemporarily(900);
    }
    setPortalUnlockMethod(unlockMethod);
    if (typeof document !== 'undefined') {
      const portalEl = document.querySelector(
        '[data-login-portal-root="true"]'
      ) as HTMLElement | null;
      if (portalEl) {
        portalEl.classList.remove('is-glass-tilting');
        portalEl.removeAttribute('data-tilting');
      }
    }
    setIsPortalOpening(true);
    try {
      onPortalMorphStart?.(decryptedState, methodLabel);
    } catch {
      // keep reveal deterministic even if optional morph hook throws
    }
    if (portalSnapShutTimerRef.current) {
      clearTimeout(portalSnapShutTimerRef.current);
    }
    const revealDurationMs =
      designMode === 'android-m3'
        ? PORTAL_ANDROID_SYNC_FADE_DURATION_MS
        : unlockMethod === 'pin'
          ? PORTAL_PIN_WARP_DURATION_MS
          : PORTAL_PASSWORD_SNAP_SHUT_DURATION_MS;
    portalSnapShutTimerRef.current = setTimeout(() => {
      portalSnapShutTimerRef.current = null;
      try {
        onUnlockSuccess(decryptedState, methodLabel);
      } catch (err: any) {
        setIsPortalOpening(false);
        setIsBusy(false);
        unlockInFlightRef.current = false;
        setErrorMsg(err?.message || 'Unable to open workspace. Please try unlocking again.');
      }
    }, revealDurationMs);
  };

  const handleCancelActiveUnlockAttempt = () => {
    unlockAttemptIdRef.current += 1;
    cancelActiveDesktopUnlockWait();
    unlockInFlightRef.current = false;
    setDesktopUnlockWaitMessage(null);
    setIsPortalOpening(false);
    setIsBusy(false);
    setErrorMsg(null);
    focusMasterPasswordInputSoon();
  };

  const [showPasteBackupPanel, setShowPasteBackupPanel] = useState(false);
  const [pasteBackupJson, setPasteBackupJson] = useState('');

  // ============================================================================
  // UNIFIED LOCAL FILE & CLIPBOARD LOADER (DRAG-AND-DROP, FILE PICKER, OR PASTE)
  // ============================================================================

  const runBoundedUnlockHousekeeping = async (
    operation: () => Promise<unknown>,
    timeoutMs: number
  ): Promise<void> => {
    await new Promise<void>((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(finish, timeoutMs);
      try {
        Promise.resolve(operation()).then(finish, finish);
      } catch {
        finish();
      }
    });
  };

  const yieldForUnlockBusyPaint = (): Promise<void> =>
    new Promise((resolve) => {
      if (
        typeof window !== 'undefined' &&
        typeof window.requestAnimationFrame === 'function'
      ) {
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          resolve();
        };
        const fallback = setTimeout(finish, 32);
        window.requestAnimationFrame(() => {
          clearTimeout(fallback);
          finish();
        });
      } else {
        setTimeout(resolve, 0);
      }
    });

  const decryptAndRevealBoundVault = async (params: {
    targetEnvelope: QuantumEncryptedEnvelope | null;
    rawText?: string;
    cleanPassword: string;
    resolvedName: string;
    allowRollbackOverride?: boolean;
  }) => {
    const {
      targetEnvelope,
      rawText,
      cleanPassword,
      resolvedName,
      allowRollbackOverride = false,
    } = params;
    let decryptedState: ApothecaryState | null = null;

    if (targetEnvelope) {
      // Argon2id / legacy KDF runs ONLY after the bound file is read successfully and ML-DSA-87 verifies.
      // The decrypted vault ALWAYS comes from the bound file, never from localStorage/IndexedDB/OPFS.
      const res = await decryptVaultEnvelope(targetEnvelope, {
        password: cleanPassword,
        allowRollbackOverride,
      });
      decryptedState = res.state;

      const verifier = createPasswordVerifier(cleanPassword);
      const updatedConfig = {
        isConfigured: true,
        securityMode: 'password_only' as const,
        kdfLevel: targetEnvelope.kdfLevel || ('high' as const),
        passwordHint:
          targetEnvelope.passwordHint || securityConfig.passwordHint || '',
        passwordVerificationHash: verifier.hash,
        passwordVerificationSalt: verifier.salt,
        registeredYubiKeys: [],
        ramOnlyMode: true,
        updatedAt: new Date().toISOString(),
      };
      saveVaultSecurityConfig(updatedConfig);
      setSecurityConfig(updatedConfig);
    } else if (rawText) {
      const parsed = await parseVaultSyncFileContent(rawText, cleanPassword);
      if (!parsed.success || !parsed.state) {
        throw new Error(
          parsed.error ||
            'Bound file could not be decrypted with the provided Master Password.'
        );
      }
      decryptedState = parsed.state;
    } else {
      throw new Error(
        'No bound vault file envelope found. Please Open or Locate your .qvault.json file.'
      );
    }

    purgePlaintextFromLocalDisk();
    setUnlockedVaultSession({
      password: cleanPassword,
      unlockedAt: new Date().toISOString(),
    });

    // Section 3: commitImportedVaultState adopts encryption metadata and purges legacy storage WITHOUT writing on unlock.
    await runBoundedUnlockHousekeeping(
      () =>
        commitImportedVaultState(decryptedState!, {
          password: cleanPassword,
          envelope: targetEnvelope || undefined,
          filename: resolvedName,
          reason: `Unlocked Bound Vault (${resolvedName})`,
          skipPreSwitchFlush: true,
          writeInitialCreatedVault: false,
        }),
      1500
    );

    savePreferredDynamicTimeoutHours(selectedLeaseHours);
    await runBoundedUnlockHousekeeping(
      () =>
        armBiometricQuickUnlockAfterFullAuth(decryptedState!, {
          passwordVerified: true,
          masterPassword: cleanPassword,
          leaseDurationHours: Math.min(
            MAX_BIOMETRIC_LEASE_HOURS,
            selectedLeaseHours
          ),
        }),
      1200
    );

    completeWithPortalReveal(decryptedState, `Unlocked ${resolvedName}`);
  };

  const processLoadedLocalVaultText = async (
    text: string,
    sourceName: string
  ) => {
    setErrorMsg(null);
    setReconnectVaultNotice(null);
    setIsBusy(true);
    try {
      clearInMemoryVaultSessionForRebind();
      const parsed = await parseVaultSyncFileContent(text);

      // 1. Pre-flight detected a valid plaintext .qvault / .json export:
      // Security Lockdown: Stage the hydrated plaintext state and route directly to the
      // Mandatory Master Password Creation + Optional 4-Digit Quick PIN Gate BEFORE unlocking.
      if (parsed.success && parsed.state && !parsed.wasEncrypted) {
        setActiveBoundPlaintextVaultSession({
          filename: sourceName,
          decodedPath: sourceName,
          rawText: text,
          state: parsed.state,
          sizeBytes: text.length,
          lastModifiedIso: new Date().toISOString(),
          requiresPasswordOnNextSave: true,
        });
        purgePlaintextFromLocalDisk();
        setManualPasswordOverride(true);
        setSelectedSource({
          type: 'file',
          label: sourceName,
          sublabel: `Plaintext Vault (${parsed.state.products.length} batches) — Create Master Password to encrypt before unlocking`,
          envelope: null,
          unencryptedState: parsed.state,
        });
        setShowPasteBackupPanel(false);
        setPasteBackupJson('');
        setDisplayedAuthMode('password-only');
        await refreshBoundVaultStatus();
        navigateToStep('unified-unlock', 'forward', true);
        return;
      }

      // 2. If the file is an encrypted .qvault.json / .rhvault.json needing a Master Password:
      const env = parsed.envelope || isQuantumEncryptedEnvelope(text);
      if (env) {
        setManualPasswordOverride(true);
        setSelectedSource({
          type: 'file',
          label: sourceName,
          sublabel: env.passwordHint
            ? `Hint: ${env.passwordHint}`
            : 'Encrypted .qvault.json File — Enter Master Password below',
          envelope: env,
          unencryptedState: null,
        });
        setShowPasteBackupPanel(false);
        setPasteBackupJson('');
        setDisplayedAuthMode('password-only');
        await refreshBoundVaultStatus();
        navigateToStep('unified-unlock', 'forward', true);

        const typedPwBytes = extractDomInputToUtf8Bytes(passwordInputRef.current, { trim: true });
        if (typedPwBytes.byteLength > 0) {
          try {
            const backoff = getAuthBackoffStatus();
            if (backoff.locked) {
              const waitSec = Math.max(1, Math.ceil(backoff.remainingMs / 1000));
              setErrorMsg(`Too many attempts. Wait ${waitSec}s before trying again.`);
            } else {
              await decryptAndRevealBoundVault({
                targetEnvelope: env,
                rawText: text,
                cleanPassword: bytesToUtf8(typedPwBytes),
                resolvedName: sourceName,
              });
              resetAuthBackoff();
              return;
            }
          } catch (err: any) {
            if (isVaultRollbackDetectedError(err)) {
              clearPendingRollbackChallenge();
              rollbackOverrideSecretBytesRef.current = new Uint8Array(typedPwBytes);
              setPendingRollbackChallenge({
                expectedRevision: err.expectedRevision,
                observedRevision: err.observedRevision,
                reason: err.reason,
                targetEnvelope: env,
                resolvedName: sourceName,
                mode: 'password',
              });
              setErrorMsg(null);
              return;
            }
            recordAuthFailure();
            setErrorMsg('Authentication failed. Check your Master Password and try again.');
          } finally {
            zeroizeVaultBytes(typedPwBytes);
          }
        }
        focusMasterPasswordInputSoon();
        return;
      }

      setErrorMsg(
        parsed.error ||
          'Unrecognized file format. Select a valid .qvault.json, .rhvault.json, or .json vault file.'
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to read selected local file.');
    } finally {
      setIsBusy(false);
    }
  };

  const [clipboardStatusNote, setClipboardStatusNote] = useState<string | null>(null);

  const handlePasteFromClipboard = async () => {
    setErrorMsg(null);
    setClipboardStatusNote(null);
    setShowPasteBackupPanel(true);

    const clipResult = await readClipboardTextCrossPlatform();
    if (clipResult.success && clipResult.text) {
      setPasteBackupJson(clipResult.text);
      const preview = inspectPastedVaultTextPreview(clipResult.text);
      setClipboardStatusNote(
        preview.isValid
          ? `Clipboard read via ${clipResult.source.toUpperCase()} — ${preview.badgeLabel}`
          : `Clipboard read (${clipResult.text.length.toLocaleString()} chars) — ${preview.badgeLabel}`
      );
      return;
    }

    setClipboardStatusNote(
      clipResult.error ||
        'Direct clipboard read blocked by environment. Long-press or press Ctrl+V inside the box below.'
    );
  };

  const handleBrowseAndLoadLocalFile = async () => {
    const bindPromise = openAndBindVaultFileOnLogin();
    setErrorMsg(null);
    setReconnectVaultNotice(null);
    setIsBusy(true);
    try {
      const res = await bindPromise;

      if (res.cancelled || res.error === 'File selection cancelled.') {
        await refreshBoundVaultStatus().catch(() => {});
        return;
      }
      if (res.ok && res.status) {
        const fname = res.status.displayName || 'Bound_Vault.qvault.json';
        setBoundStatus(res.status);
        setManualPasswordOverride(true);
        if (res.status.unencryptedState && !res.status.envelope) {
          // Security Lockdown: Force Master Password creation + optional 4-Digit Quick PIN
          // BEFORE initializing the active unlocked vault state.
          purgePlaintextFromLocalDisk();
          setSelectedSource({
            type: 'file',
            label: fname,
            sublabel: `Plaintext Vault (${res.status.unencryptedState.products.length} batches) — Create Master Password to encrypt in place before unlocking`,
            envelope: null,
            unencryptedState: res.status.unencryptedState,
          });
          setShowPasteBackupPanel(false);
          setPasteBackupJson('');
          setDisplayedAuthMode('password-only');
          navigateToStep('unified-unlock', 'forward', true);
          void refreshBoundVaultStatus().catch(() => {});
          return;
        }
        setSelectedSource({
          type: 'file',
          label: fname,
          sublabel: res.status.decodedPath
            ? `${res.status.decodedPath}${
                res.status.envelope?.passwordHint
                  ? ` · Hint: ${res.status.envelope.passwordHint}`
                  : ''
              }`
            : res.status.envelope?.passwordHint
            ? `Hint: ${res.status.envelope.passwordHint}`
            : 'Bound .qvault.json File — Enter Master Password below',
          envelope: res.status.envelope,
          unencryptedState: res.status.unencryptedState,
        });
        setShowPasteBackupPanel(false);
        setPasteBackupJson('');
        setDisplayedAuthMode('password-only');
        navigateToStep('unified-unlock', 'forward', true);
        void refreshBoundVaultStatus().catch(() => {});

        const typedPasswordBytes = extractDomInputToUtf8Bytes(passwordInputRef.current, { trim: true });
        if (typedPasswordBytes.byteLength > 0 && res.status.envelope) {
          try {
            const backoff = getAuthBackoffStatus();
            if (backoff.locked) {
              const waitSec = Math.max(1, Math.ceil(backoff.remainingMs / 1000));
              setErrorMsg(`Too many attempts. Wait ${waitSec}s before trying again.`);
            } else {
              await decryptAndRevealBoundVault({
                targetEnvelope: res.status.envelope,
                rawText: undefined,
                cleanPassword: bytesToUtf8(typedPasswordBytes),
                resolvedName: fname,
              });
              resetAuthBackoff();
              return;
            }
          } catch (unlockErr: any) {
            if (isVaultRollbackDetectedError(unlockErr)) {
              clearPendingRollbackChallenge();
              rollbackOverrideSecretBytesRef.current = new Uint8Array(typedPasswordBytes);
              setPendingRollbackChallenge({
                expectedRevision: unlockErr.expectedRevision,
                observedRevision: unlockErr.observedRevision,
                reason: unlockErr.reason,
                targetEnvelope: res.status.envelope,
                resolvedName: fname,
                mode: 'password',
              });
              setErrorMsg(null);
              return;
            }
            recordAuthFailure();
            logFileSyncDiag(
              'ERROR',
              'Unlock',
              `Auto-unlock after Bind Vault failed: ${
                unlockErr?.message || String(unlockErr)
              }`
            );
            setErrorMsg('Authentication failed. Check your Master Password and try again.');
          } finally {
            zeroizeVaultBytes(typedPasswordBytes);
          }
        }
        focusMasterPasswordInputSoon();
        return;
      }
      await refreshBoundVaultStatus().catch(() => {});
      if (res.error) {
        setErrorMsg(res.error);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to bind vault file.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleMigrateLegacyVaultToFile = async () => {
    setErrorMsg(null);
    setReconnectVaultNotice(null);
    setIsBusy(true);
    const migPwBytes = extractDomInputToUtf8Bytes(passwordInputRef.current, { trim: true });
    try {
      const mig = await migrateLegacyDeviceVaultToFile(
        migPwBytes.byteLength > 0 ? bytesToUtf8(migPwBytes) : undefined
      );
      const latestStatus = await refreshBoundVaultStatus();
      if (!mig.ok) {
        if (!mig.cancelled && mig.error && mig.error !== 'File selection cancelled.') {
          setErrorMsg(mig.error);
        }
        return;
      }
      if (mig.filename) {
        setSelectedSource({
          type: 'file',
          label: mig.filename,
          sublabel:
            latestStatus.decodedPath ||
            'Migrated Legacy Vault File — Enter Master Password to unlock',
          envelope: mig.envelope || latestStatus.envelope || null,
          unencryptedState: null,
        });
        setDisplayedAuthMode('password-only');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Legacy vault migration failed.');
    } finally {
      zeroizeVaultBytes(migPwBytes);
      setIsBusy(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDraggingFile) setIsDraggingFile(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingFile(false);
  };

  const handleDropFile = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingFile(false);
    if (hasNativeAndroidSafBridge()) {
      setErrorMsg(
        'On Android APK, please use "Open vault file..." to bind via the native SAF bridge.'
      );
      return;
    }
    const file = e.dataTransfer?.files?.[0];
    const dropHandlePromise = bindDroppedDataTransferFileHandle(
      e.dataTransfer,
      file?.name
    );
    if (file) {
      const boundHandle = await dropHandlePromise;
      if (!boundHandle) {
        setErrorMsg(
          'Browser did not provide a writable FileSystemFileHandle on drop. Please click "Open vault file..." to bind the file.'
        );
        return;
      }
      const text = await readImportedVaultFileText(file);
      await processLoadedLocalVaultText(
        text,
        boundHandle.name || file.name || 'Bound_Vault.qvault.json'
      );
    }
  };

  // ============================================================================
  // UNIFIED MASTER PASSWORD & SMART LOCK UNLOCK HANDLERS (SINGLE SOURCE OF TRUTH)
  // ============================================================================

  const handleMasterPasswordUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (unlockInFlightRef.current) {
      return;
    }
    const backoff = getAuthBackoffStatus();
    if (backoff.locked) {
      const waitSec = Math.max(1, Math.ceil(backoff.remainingMs / 1000));
      setErrorMsg(`Too many attempts. Wait ${waitSec}s before trying again.`);
      return;
    }

    let targetBoundFilename =
      boundStatus.displayName || selectedSource.label || undefined;
    const cleanPasswordBytes = extractDomInputToUtf8Bytes(passwordInputRef.current, {
      trim: true,
    });
    const isAndroidPlatform =
      hasNativeAndroidSafBridge() || isRunningInAndroidApk();
    const hasPinnedHandle = Boolean(getPinnedActiveFileHandle());
    const hasExplicitFallbackSession = Boolean(
      getDesktopFallbackBoundEnvelopeSession()
    );
    const needsImmediateBind =
      !isAndroidPlatform &&
      (!hasPinnedHandle || boundStatus.gateState === 'bound-missing') &&
      !hasExplicitFallbackSession &&
      !selectedSource.envelope;

    // If unbound/missing handle on desktop and no explicit file is staged, invoke the file picker
    // synchronously on stack tick 0 before any await so Chrome never drops transient user activation.
    if (cleanPasswordBytes.byteLength === 0) {
      zeroizeVaultBytes(cleanPasswordBytes);
      setErrorMsg(null);
      setReconnectVaultNotice(null);
      if (boundStatus.gateState !== 'bound-present' || needsImmediateBind) {
        await handleBrowseAndLoadLocalFile();
        return;
      }
      setErrorMsg('Please enter your Master Password.');
      return;
    }

    const attemptId = ++unlockAttemptIdRef.current;
    unlockInFlightRef.current = true;
    setErrorMsg(null);
    setReconnectVaultNotice(null);
    setDesktopUnlockWaitMessage(null);
    setIsBusy(true);

    let freshlyBoundEnvelope: QuantumEncryptedEnvelope | null = null;
    let freshlyBoundPermissionGranted = false;
    let bindPromise: ReturnType<typeof openAndBindVaultFileOnLogin> | null = null;
    let syncPermPromise: Promise<any | null> | null = null;

    if (needsImmediateBind) {
      bindPromise = openAndBindVaultFileOnLogin();
    } else {
      // Synchronously verify/request permission on the bound FileSystemFileHandle on the first tick of the Unlock gesture
      syncPermPromise = triggerSynchronousRamHandlePermissionRequest(
        false,
        targetBoundFilename,
        true
      );
    }

    try {
      if (bindPromise) {
        const bindRes = await bindPromise;
        if (attemptId !== unlockAttemptIdRef.current) {
          return;
        }
        if (bindRes.cancelled || !bindRes.ok || !bindRes.status) {
          void refreshBoundVaultStatus().catch(() => {});
          if (bindRes.error && bindRes.error !== 'File selection cancelled.') {
            setErrorMsg(bindRes.error);
          }
          return;
        }
        if (bindRes.status.unencryptedState && !bindRes.status.envelope) {
          purgePlaintextFromLocalDisk();
          setSelectedSource({
            type: 'file',
            label: bindRes.status.displayName || 'Bound_Vault.qvault.json',
            sublabel: 'Plaintext Vault',
            envelope: null,
            unencryptedState: bindRes.status.unencryptedState,
          });
          return;
        }
        freshlyBoundEnvelope = bindRes.status.envelope || null;
        freshlyBoundPermissionGranted =
          bindRes.status.permissionState === 'granted';
        targetBoundFilename =
          bindRes.status.displayName || targetBoundFilename;
      } else if (syncPermPromise) {
        await syncPermPromise.catch(() => null);
        if (attemptId !== unlockAttemptIdRef.current) {
          return;
        }
      }

      // Allow Chrome to paint the immediate "Unlocking…" busy state before disk verification / PBKDF2 runs
      await yieldForUnlockBusyPaint();
      if (attemptId !== unlockAttemptIdRef.current) {
        return;
      }

      // Section 2 & 3: Inside the Unlock gesture, BEFORE PBKDF2:
      // Verify permission and read bound file bytes from disk. If the user JUST selected and read
      // an encrypted file via openAndBindVaultFileOnLogin in this Unlock click, proceed cleanly even if
      // follow-up write permission remained 'prompt' after browsing folders.
      const verifiedRead =
        freshlyBoundEnvelope && freshlyBoundPermissionGranted
          ? {
              ok: true,
              gateState: 'bound-present' as const,
              filename: targetBoundFilename || 'Re_Vault_Active.qvault.json',
              displayName: targetBoundFilename || 'Re_Vault_Active.qvault.json',
              envelope: freshlyBoundEnvelope,
              rawText: undefined as string | undefined,
              error: undefined as string | undefined,
            }
          : await verifyAndReadBoundVaultBeforeUnlock(targetBoundFilename);

      if (attemptId !== unlockAttemptIdRef.current) {
        return;
      }

      const localFallbackEnvelope =
        freshlyBoundEnvelope ||
        selectedSource.envelope ||
        (!isAndroidPlatform && canUseFileSystemAccessPicker()
          ? null
          : loadLocalEncryptedVaultEnvelope());

      if (!verifiedRead.ok && !localFallbackEnvelope) {
        await refreshBoundVaultStatus().catch(() => {});
        if (verifiedRead.gateState === 'bound-missing') {
          setErrorMsg(verifiedRead.error || 'File not found — Locate...');
        } else {
          setReconnectVaultNotice(
            verifiedRead.error ||
              'Reconnect vault file — Write permission is required before unlocking.'
          );
        }
        return;
      }

      const targetEnvelope =
        verifiedRead.envelope ||
        (verifiedRead.rawText
          ? isQuantumEncryptedEnvelope(verifiedRead.rawText)
          : null) ||
        localFallbackEnvelope;

      const resolvedName =
        verifiedRead.displayName ||
        boundStatus.displayName ||
        selectedSource.label ||
        'Re_Vault_Active.qvault.json';

      await decryptAndRevealBoundVault({
        targetEnvelope,
        rawText: verifiedRead.rawText,
        cleanPassword: bytesToUtf8(cleanPasswordBytes),
        resolvedName,
      });
      clearPendingRollbackChallenge();
      resetAuthBackoff();
    } catch (err: any) {
      if (attemptId !== unlockAttemptIdRef.current) {
        return;
      }
      if (isVaultRollbackDetectedError(err)) {
        clearPendingRollbackChallenge();
        rollbackOverrideSecretBytesRef.current = new Uint8Array(cleanPasswordBytes);
        const rollbackEnvelope =
          freshlyBoundEnvelope ||
          selectedSource.envelope ||
          boundStatus.envelope ||
          loadLocalEncryptedVaultEnvelope();
        setPendingRollbackChallenge({
          expectedRevision: err.expectedRevision,
          observedRevision: err.observedRevision,
          reason: err.reason,
          targetEnvelope: rollbackEnvelope,
          resolvedName:
            targetBoundFilename ||
            boundStatus.displayName ||
            selectedSource.label ||
            'Re_Vault_Active.qvault.json',
          mode: 'password',
        });
        setErrorMsg(null);
        return;
      }
      recordAuthFailure();
      logFileSyncDiag(
        'ERROR',
        'Unlock',
        `Master Password decryption failed: ${err?.message || String(err)}`
      );
      setErrorMsg(
        'Authentication failed. Check your Master Password or vault file and try again.'
      );
    } finally {
      zeroizeVaultBytes(cleanPasswordBytes);
      if (attemptId === unlockAttemptIdRef.current) {
        unlockInFlightRef.current = false;
        setDesktopUnlockWaitMessage(null);
        setIsBusy(false);
      }
    }
  };

  const handleEncryptPlaintextBoundVault = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setReconnectVaultNotice(null);

    const plaintextState =
      boundStatus.unencryptedState || selectedSource.unencryptedState;
    if (!plaintextState) {
      setErrorMsg('No plaintext vault state staged for encryption.');
      return;
    }

    const newPwBytes = extractDomInputToUtf8Bytes(plaintextNewPasswordInputRef.current, {
      trim: true,
    });
    const confirmPwBytes = extractDomInputToUtf8Bytes(
      plaintextConfirmPasswordInputRef.current,
      { trim: true }
    );
    const cleanNewPw = bytesToUtf8(newPwBytes);
    const cleanConfirmPw = bytesToUtf8(confirmPwBytes);
    if (cleanNewPw.length < 8) {
      zeroizeVaultBytes(newPwBytes, confirmPwBytes);
      setErrorMsg('Master Password must be at least 8 characters.');
      return;
    }
    if (cleanNewPw !== cleanConfirmPw) {
      zeroizeVaultBytes(newPwBytes, confirmPwBytes);
      setErrorMsg('Master Password and confirmation do not match.');
      return;
    }

    if (unlockInFlightRef.current) {
      zeroizeVaultBytes(newPwBytes, confirmPwBytes);
      return;
    }
    unlockInFlightRef.current = true;
    setIsBusy(true);
    try {
      await yieldForUnlockBusyPaint();
      const encRes = await encryptAndWritePlaintextBoundVaultFile(
        plaintextState,
        cleanNewPw,
        passwordHint.trim()
      );
      if (!encRes.ok || !encRes.decryptedState || !encRes.envelope) {
        setErrorMsg(
          encRes.error ||
            'Failed to encrypt, write, and verify the bound vault file.'
        );
        return;
      }

      const verifier = createPasswordVerifier(cleanNewPw);
      const newConfig = {
        isConfigured: true,
        securityMode: 'password_only' as const,
        kdfLevel: 'high' as const,
        passwordHint: passwordHint.trim(),
        passwordVerificationHash: verifier.hash,
        passwordVerificationSalt: verifier.salt,
        registeredYubiKeys: [],
        ramOnlyMode: true,
        updatedAt: new Date().toISOString(),
      };
      saveVaultSecurityConfig(newConfig);
      setSecurityConfig(newConfig);
      setUnlockedVaultSession({
        password: cleanNewPw,
        unlockedAt: new Date().toISOString(),
      });

      const resolvedName =
        encRes.filename ||
        boundStatus.displayName ||
        selectedSource.label ||
        'Re_Vault_Active.qvault.json';

      await runBoundedUnlockHousekeeping(
        () =>
          commitImportedVaultState(encRes.decryptedState!, {
            password: cleanNewPw,
            envelope: encRes.envelope!,
            filename: resolvedName,
            reason: `Encrypted & Verified Plaintext Vault (${resolvedName})`,
            skipPreSwitchFlush: true,
            writeInitialCreatedVault: false,
          }),
        1500
      );

      const optionalPin = plaintextQuickPin.trim();
      await runBoundedUnlockHousekeeping(
        () =>
          armBiometricQuickUnlockAfterFullAuth(encRes.decryptedState!, {
            passwordVerified: true,
            masterPassword: cleanNewPw,
            quickPin: isValidQuickPin(optionalPin) ? optionalPin : undefined,
            leaseDurationHours: Math.min(
              MAX_BIOMETRIC_LEASE_HOURS,
              selectedLeaseHours
            ),
          }),
        1200
      );

      if (onPlaintextNotice) {
        onPlaintextNotice(
          `Plaintext vault "${resolvedName}" was encrypted in place with ML-KEM-1024 + PBKDF2 and verified.${
            isValidQuickPin(optionalPin) ? ' Quick PIN armed.' : ''
          }`
        );
      }

      resetAuthBackoff();
      completeWithPortalReveal(
        encRes.decryptedState,
        `Encrypted & Verified ${resolvedName}`
      );
    } catch (err: any) {
      setErrorMsg(
        err?.message || 'Failed to encrypt and verify plaintext vault file.'
      );
    } finally {
      zeroizeVaultBytes(newPwBytes, confirmPwBytes);
      unlockInFlightRef.current = false;
      setIsBusy(false);
    }
  };

  const handleQuickPinUnlock = async () => {
    if (unlockInFlightRef.current) {
      return;
    }
    const backoff = getAuthBackoffStatus();
    if (backoff.locked) {
      const waitSec = Math.max(1, Math.ceil(backoff.remainingMs / 1000));
      setErrorMsg(`Too many attempts. Wait ${waitSec}s before trying again.`);
      return;
    }
    const targetBoundFilename =
      boundStatus.displayName || selectedSource.label || undefined;
    const syncPermPromise = triggerSynchronousRamHandlePermissionRequest(
      false,
      targetBoundFilename,
      true
    );
    const pinBytes = extractDomInputToUtf8Bytes(pinInputRef.current, { trim: true });
    setIsQuickPinValid(false);
    const candidatePin = bytesToUtf8(pinBytes);
    if (!isValidQuickPin(candidatePin)) {
      zeroizeVaultBytes(pinBytes);
      setErrorMsg('Please enter your Quick PIN (4–16 digits).');
      return;
    }

    unlockInFlightRef.current = true;
    setErrorMsg(null);
    setReconnectVaultNotice(null);
    setIsBusy(true);

    try {
      await syncPermPromise.catch(() => null);
      await yieldForUnlockBusyPaint();

      // Section 2 & 3: Verify permission and read bound file BEFORE PBKDF2
      const verifiedRead = await verifyAndReadBoundVaultBeforeUnlock(
        targetBoundFilename
      );
      const activePinLease = getValidBiometricQuickUnlockLease();
      if (!verifiedRead.ok && !(activePinLease && activePinLease.hasQuickPin)) {
        await refreshBoundVaultStatus().catch(() => {});
        if (verifiedRead.gateState === 'bound-missing') {
          setErrorMsg(verifiedRead.error || 'File not found — Locate...');
        } else {
          setReconnectVaultNotice(
            verifiedRead.error ||
              'Reconnect vault file — Write permission is required before unlocking.'
          );
        }
        return;
      }

      const { state: leaseFallbackState, lease, masterPassword } =
        await unlockVaultWithBiometrics({
          quickPin: candidatePin,
          enforceBackoff: true,
        });
      purgePlaintextFromLocalDisk();
      const resolvedPw = (
        masterPassword ||
        getUnlockedVaultSession()?.password ||
        ''
      ).trim();

      // Section 2 & 3: Decrypt strictly from the bound file read via getFile() when available
      let boundDecryptedState = leaseFallbackState;
      const diskEnvelope =
        verifiedRead.envelope ||
        (verifiedRead.rawText
          ? isQuantumEncryptedEnvelope(verifiedRead.rawText)
          : null);
      if (diskEnvelope && resolvedPw) {
        const diskDecrypted = await decryptVaultEnvelope(diskEnvelope, {
          password: resolvedPw,
        });
        boundDecryptedState = diskDecrypted.state;
      }

      setUnlockedVaultSession({
        password: resolvedPw,
        unlockedAt: new Date().toISOString(),
      });

      const resolvedName =
        verifiedRead.displayName ||
        boundStatus.displayName ||
        selectedSource.label ||
        'Re_Vault_Active.qvault.json';

      if (resolvedPw) {
        await runBoundedUnlockHousekeeping(
          () =>
            commitImportedVaultState(boundDecryptedState, {
              password: resolvedPw,
              envelope: diskEnvelope || undefined,
              filename: resolvedName,
              reason: `Unlocked via ${lease.platformLabel} (${resolvedName})`,
              skipPreSwitchFlush: true,
              writeInitialCreatedVault: false,
            }),
          1500
        );
      }
      clearPendingRollbackChallenge();
      completeWithPortalReveal(
        boundDecryptedState,
        `Unlocked ${resolvedName} via ${lease.platformLabel}`,
        'pin'
      );
    } catch (err: any) {
      if (isVaultRollbackDetectedError(err)) {
        clearPendingRollbackChallenge();
        rollbackOverrideSecretBytesRef.current = new Uint8Array(pinBytes);
        setPendingRollbackChallenge({
          expectedRevision: err.expectedRevision,
          observedRevision: err.observedRevision,
          reason: err.reason,
          targetEnvelope:
            selectedSource.envelope ||
            boundStatus.envelope ||
            loadLocalEncryptedVaultEnvelope(),
          resolvedName:
            boundStatus.displayName ||
            selectedSource.label ||
            'Re_Vault_Active.qvault.json',
          mode: 'pin',
        });
        setErrorMsg(null);
        return;
      }
      const updatedLease = getValidBiometricQuickUnlockLease();
      const updatedRem = updatedLease
        ? Math.max(0, Date.parse(updatedLease.expiresAt) - Date.now())
        : 0;
      setValidLease(updatedLease);
      setRemainingMs(updatedRem);
      setPinAttemptsRemaining(getQuickPinAttemptsRemaining());
      if (pinInputRef.current) pinInputRef.current.value = '';
      setIsQuickPinValid(false);
      setPinErrorShake(true);
      setTimeout(() => setPinErrorShake(false), 420);
      setErrorMsg(
        err?.message ||
          'Incorrect Quick PIN. Please try again.'
      );
      setTimeout(() => {
        pinInputRef.current?.focus();
      }, 60);
    } finally {
      zeroizeVaultBytes(pinBytes);
      unlockInFlightRef.current = false;
      setIsBusy(false);
    }
  };

  const handleConfirmRollbackOverride = async () => {
    if (!pendingRollbackChallenge || unlockInFlightRef.current) return;
    const challenge = pendingRollbackChallenge;
    const secretBytes = rollbackOverrideSecretBytesRef.current
      ? new Uint8Array(rollbackOverrideSecretBytesRef.current)
      : null;

    clearPendingRollbackChallenge();
    unlockInFlightRef.current = true;
    setErrorMsg(null);
    setIsBusy(true);

    try {
      await yieldForUnlockBusyPaint();
      if (challenge.mode === 'password') {
        const cleanPassword = secretBytes ? bytesToUtf8(secretBytes) : '';
        if (!cleanPassword) {
          setErrorMsg('Please re-enter your Master Password to confirm rollback.');
          return;
        }
        await decryptAndRevealBoundVault({
          targetEnvelope: challenge.targetEnvelope,
          rawText: challenge.rawText,
          cleanPassword,
          resolvedName: challenge.resolvedName,
          allowRollbackOverride: true,
        });
        resetAuthBackoff();
      } else {
        const cleanPin = secretBytes ? bytesToUtf8(secretBytes) : '';
        const lease = getValidBiometricQuickUnlockLease();
        if (!lease || !cleanPin) {
          setErrorMsg('Please re-enter your Quick PIN to confirm rollback.');
          return;
        }
        const { state: leaseFallbackState, masterPassword } =
          await unlockVaultWithBiometrics({
            quickPin: cleanPin,
            enforceBackoff: false,
          });
        const resolvedPw = (
          masterPassword ||
          getUnlockedVaultSession()?.password ||
          ''
        ).trim();
        let boundDecryptedState = leaseFallbackState;
        if (challenge.targetEnvelope && resolvedPw) {
          const diskDecrypted = await decryptVaultEnvelope(
            challenge.targetEnvelope,
            {
              password: resolvedPw,
              allowRollbackOverride: true,
            }
          );
          boundDecryptedState = diskDecrypted.state;
        }
        setUnlockedVaultSession({
          password: resolvedPw,
          unlockedAt: new Date().toISOString(),
        });
        if (resolvedPw) {
          await runBoundedUnlockHousekeeping(
            () =>
              commitImportedVaultState(boundDecryptedState, {
                password: resolvedPw,
                envelope: challenge.targetEnvelope || undefined,
                filename: challenge.resolvedName,
                reason: `Unlocked Rollback Snapshot (${challenge.resolvedName})`,
                skipPreSwitchFlush: true,
                writeInitialCreatedVault: false,
              }),
            1500
          );
        }
        completeWithPortalReveal(
          boundDecryptedState,
          `Unlocked ${challenge.resolvedName} (Rollback Confirmed)`,
          'pin'
        );
      }
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
          'Authentication failed while confirming rollback snapshot.'
      );
    } finally {
      zeroizeVaultBytes(secretBytes);
      unlockInFlightRef.current = false;
      setIsBusy(false);
    }
  };

  // ============================================================================
  // CREATE NEW VAULT FILE HANDLER
  // ============================================================================

  const handleOpenNewDatabaseFlow = () => {
    setErrorMsg(null);
    setReconnectVaultNotice(null);
    clearAllSecretDomInputs();
    setPasswordHint('');
    navigateToStep('new-database', 'forward');
  };

  const handleCreateNewDatabase = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setReconnectVaultNotice(null);

    const newPwBytes = extractDomInputToUtf8Bytes(newPasswordInputRef.current, {
      trim: true,
    });
    const confirmPwBytes = extractDomInputToUtf8Bytes(
      confirmPasswordInputRef.current,
      { trim: true }
    );
    const cleanNewPw = bytesToUtf8(newPwBytes);
    const cleanConfirmPw = bytesToUtf8(confirmPwBytes);

    if (cleanNewPw.length < 8) {
      zeroizeVaultBytes(newPwBytes, confirmPwBytes);
      setErrorMsg('Master Password must be at least 8 characters.');
      return;
    }
    if (cleanNewPw !== cleanConfirmPw) {
      zeroizeVaultBytes(newPwBytes, confirmPwBytes);
      setErrorMsg('Master Password and confirmation do not match.');
      return;
    }

    const sanitizedName = (
      newVaultFilename.trim() || 'Re_Vault_Active.qvault.json'
    ).endsWith('.json')
      ? newVaultFilename.trim()
      : `${newVaultFilename.trim()}.qvault.json`;

    // Section 2: Require binding a real target file on the synchronous submit gesture;
    // if showSaveFilePicker is blocked/unavailable (e.g. embedded preview or non-FSAA browser),
    // fall back cleanly to downloading the encrypted .qvault.json archive and binding the encrypted mirror.
    let boundHandle: any = null;
    let useDesktopEncryptedDownloadFallback = false;
    if (!hasNativeAndroidSafBridge() && !isRunningInAndroidApk()) {
      boundHandle = await requestImmediateDesktopWriteAccess(
        sanitizedName,
        true
      );
      if (!boundHandle && !getPinnedActiveFileHandle()) {
        if (getLastDesktopSavePickerOutcome() === 'blocked-or-unavailable') {
          useDesktopEncryptedDownloadFallback = true;
        } else {
          zeroizeVaultBytes(newPwBytes, confirmPwBytes);
          setErrorMsg(
            'File creation cancelled. You must bind a .qvault.json file on disk to create a vault.'
          );
          return;
        }
      }
    } else {
      const parsed = await invokeAndroidCreateVaultDocument(sanitizedName);
      if (!parsed || parsed.cancelled) {
        zeroizeVaultBytes(newPwBytes, confirmPwBytes);
        return;
      }
      if (parsed.ok === false || !parsed.uri) {
        zeroizeVaultBytes(newPwBytes, confirmPwBytes);
        const errText =
          parsed?.error || 'Native Android SAF bridge not installed in this APK build.';
        logFileSyncDiag('ERROR', 'Bind', errText);
        setErrorMsg(errText);
        return;
      }
    }

    if (unlockInFlightRef.current) {
      zeroizeVaultBytes(newPwBytes, confirmPwBytes);
      return;
    }
    unlockInFlightRef.current = true;
    setIsBusy(true);
    try {
      await yieldForUnlockBusyPaint();
      resetVaultSecurityAndCredentials();
      const baseState = getDefaultInitialState();
      const targetState: ApothecaryState = startEmptyDatabase
        ? {
            ...baseState,
            products: [],
            logs: [],
            transactions: [],
            customers: [],
          }
        : currentState?.products?.length
        ? currentState
        : baseState;

      const verifier = createPasswordVerifier(cleanNewPw);
      const newConfig = {
        isConfigured: true,
        securityMode: 'password_only' as const,
        kdfLevel: 'high' as const,
        passwordHint: passwordHint.trim(),
        passwordVerificationHash: verifier.hash,
        passwordVerificationSalt: verifier.salt,
        registeredYubiKeys: [],
        ramOnlyMode: true,
        updatedAt: new Date().toISOString(),
      };

      saveVaultSecurityConfig(newConfig);
      setSecurityConfig(newConfig);

      const finalFilename = boundHandle?.name || sanitizedName;
      const createdVaultIdHash = computeVaultIdHash(finalFilename);
      const createdRevision = getNextMonotonicRevisionForVault(createdVaultIdHash);

      const envelope = await encryptVaultState(targetState, {
        password: cleanNewPw,
        securityMode: 'password_only',
        kdfLevel: newConfig.kdfLevel,
        passwordHint: newConfig.passwordHint,
        vaultIdHash: createdVaultIdHash,
        monotonicRevision: createdRevision,
      });

      purgePlaintextFromLocalDisk();

      setUnlockedVaultSession({
        password: cleanNewPw,
        unlockedAt: new Date().toISOString(),
      });

      if (useDesktopEncryptedDownloadFallback) {
        const encryptedPayloadJson = JSON.stringify(envelope, null, 2);
        setDesktopFallbackBoundEnvelopeSession({
          filename: finalFilename,
          rawText: encryptedPayloadJson,
          envelope,
          sizeBytes: encryptedPayloadJson.length,
          lastModifiedIso: new Date().toISOString(),
        });
        downloadFileUniversal(
          encryptedPayloadJson,
          finalFilename,
          'application/json'
        );
      }
      await runBoundedUnlockHousekeeping(
        () =>
          commitImportedVaultState(targetState, {
            password: cleanNewPw,
            envelope,
            filename: finalFilename,
            reason: `Created New Bound Vault (${finalFilename})`,
            skipPreSwitchFlush: true,
            writeInitialCreatedVault: !useDesktopEncryptedDownloadFallback,
          }),
        6000
      );

      await runBoundedUnlockHousekeeping(() => refreshBoundVaultStatus(), 1000);

      savePreferredDynamicTimeoutHours(selectedLeaseHours);
      await runBoundedUnlockHousekeeping(
        () =>
          armBiometricQuickUnlockAfterFullAuth(targetState, {
            passwordVerified: true,
            masterPassword: cleanNewPw,
            leaseDurationHours: Math.min(
              MAX_BIOMETRIC_LEASE_HOURS,
              selectedLeaseHours
            ),
          }),
        1200
      );

      resetFirstUnlockAutoLockPopupState();

      completeWithPortalReveal(
        targetState,
        `Created Bound Vault (${finalFilename})`
      );
    } catch (err: any) {
      setErrorMsg(
        err?.message || 'Failed to initialize new database. Please try again.'
      );
    } finally {
      zeroizeVaultBytes(newPwBytes, confirmPwBytes);
      unlockInFlightRef.current = false;
      setIsBusy(false);
    }
  };

  const isAnyScreenExiting = Boolean(
    stepExitDirection ||
      isAuthModeExiting ||
      isPortalOpening
  );

  const totalLeaseMs = validLease
    ? Math.max(
        1000,
        Date.parse(validLease.expiresAt) - Date.parse(validLease.issuedAt)
      )
    : 1;
  const leaseProgressPct = validLease
    ? Math.min(100, Math.max(3, Math.round((remainingMs / totalLeaseMs) * 100)))
    : 0;

  const stepAnimationClass =
    stepDirection === 'backward'
      ? 'animate-glassStep3dBackward'
      : 'animate-glassStep3d';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Vault Login"
      data-login-theme="unified-fall-thanksgiving-leaves"
      data-portal-opening={isPortalOpening ? 'true' : 'false'}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDropFile}
      style={{ perspective: '1350px' }}
      className={`qvault-fall-thanksgiving-login-atmosphere fixed inset-0 z-50 flex flex-col items-center justify-center p-4 bg-[#030806] overflow-y-auto ${
        isSplashActive
          ? 'opacity-100 pointer-events-none'
          : isPortalOpening
          ? 'opacity-100 pointer-events-none'
          : 'opacity-100'
      }`}
    >
      {/* =====================================================================
          UNIFIED FALL / THANKSGIVING FALLING AUTUMN LEAVES CANOPY LAYER
          (Always-on across Web, Desktop, and Android; strictly decoupled from DOM)
          ===================================================================== */}
      <SeasonalGeometricSpiderWebs isOpening={isPortalOpening} />

      {/* =====================================================================
          UPPER-RIGHT CORNER OPTIONS DROPDOWN MENU (CLOSED BY DEFAULT)
          Houses all secondary vault-binding, PIN/Master Password seal switching,
          diagnostics, and Web Preview-exclusive .EXE / .APK download actions.
          ===================================================================== */}
      <div
        ref={optionsMenuContainerRef}
        data-testid="lock-screen-options-anchor"
        style={{ position: 'fixed', top: '1rem', right: '1rem' }}
        className="fixed top-4 right-4 z-40 w-10 h-10"
      >
        <button
          type="button"
          data-testid="lock-screen-options-menu-btn"
          aria-label="Unlock Screen Options"
          aria-expanded={isOptionsMenuOpen}
          aria-haspopup="menu"
          title="Options"
          onClick={() => setIsOptionsMenuOpen((prev) => !prev)}
          style={{ transform: 'none' }}
          className="qvault-stationary-options-trigger emerald-glass-icon-btn faceted-btn-chamfer w-10 h-10 bg-[#030806] border border-[#a9f2d5]/40 cursor-pointer"
        >
          <EmeraldGlassOptionsMenuSvg className="w-4 h-4" />
        </button>

        {isOptionsMenuOpen && (
          <div
            role="menu"
            data-testid="lock-screen-options-dropdown"
            style={{
              position: 'absolute',
              top: 'calc(100% + 8px)',
              right: 0,
              left: 'auto',
              width: 'min(15rem, calc(100vw - 2rem))',
              maxWidth: 'calc(100vw - 2rem)',
              maxHeight: 'calc(100dvh - 5rem)',
            }}
            className="qvault-options-dropdown-reveal absolute top-[calc(100%+8px)] right-0 w-60 max-w-[calc(100vw-2rem)] max-h-[calc(100dvh-5rem)] overflow-y-auto z-50 faceted-card-chamfer bg-[#030806] border border-[#a9f2d5]/45 p-2 space-y-1.5 shadow-[0_16px_38px_rgba(0,0,0,0.95)]"
          >
            {boundStatus.displayName && (
              <div
                data-testid="login-bound-vault-card"
                className="faceted-card-chamfer bg-[#020604] border border-[#a9f2d5]/25 px-2.5 py-1.5 flex items-center gap-2 font-mono text-[11px] text-[#a9f2d5] truncate"
              >
                <FolderOpen size={12} className="shrink-0 text-[#a9f2d5]" />
                <span className="truncate">{boundStatus.displayName}</span>
              </div>
            )}

            <button
              type="button"
              role="menuitem"
              data-testid="unified-local-file-dropzone"
              data-pathway="open-vault-file"
              onClick={() => {
                // Trigger file picker synchronously before closing menu to preserve user activation
                void handleBrowseAndLoadLocalFile();
                setIsOptionsMenuOpen(false);
              }}
              className="w-full min-h-[38px] faceted-btn-chamfer bg-[#06140f]/60 hover:bg-[#0b1f18] border border-[#a9f2d5]/30 px-3 py-2 flex items-center gap-2.5 text-left text-xs font-semibold text-[#e6fff5] cursor-pointer"
            >
              <EmeraldGlassImportVaultSvg className="w-4 h-4 shrink-0" />
              <span>Bind Vault</span>
            </button>

            <button
              type="button"
              role="menuitem"
              data-testid="pathway-create-new-vault-btn"
              data-pathway="create-new-vault"
              onClick={() => {
                setIsOptionsMenuOpen(false);
                handleOpenNewDatabaseFlow();
              }}
              className="w-full min-h-[38px] faceted-btn-chamfer bg-[#06140f]/60 hover:bg-[#0b1f18] border border-[#a9f2d5]/30 px-3 py-2 flex items-center gap-2.5 text-left text-xs font-semibold text-[#e6fff5] cursor-pointer"
            >
              <EmeraldGlassCreateVaultSvg className="w-4 h-4 shrink-0" />
              <span>New Vault</span>
            </button>

            {boundStatus.hasLegacyDeviceVault &&
              boundStatus.gateState === 'unbound' && (
                <button
                  type="button"
                  role="menuitem"
                  data-testid="login-migrate-legacy-vault-btn"
                  disabled={isBusy}
                  onClick={() => {
                    setIsOptionsMenuOpen(false);
                    handleMigrateLegacyVaultToFile();
                  }}
                  className="w-full min-h-[38px] faceted-btn-chamfer bg-[#06140f]/60 hover:bg-[#0b1f18] border border-[#a9f2d5]/30 px-3 py-2 flex items-center gap-2.5 text-left text-xs font-semibold text-[#e6fff5] cursor-pointer disabled:opacity-50"
                >
                  <EmeraldGlassVaultArchiveSvg className="w-4 h-4 shrink-0" />
                  <span>Save Legacy Vault</span>
                </button>
              )}

            {displayedAuthMode === 'pin-only' &&
              validLease &&
              validLease.hasQuickPin &&
              remainingMs > 0 && (
                <>
                  <button
                    type="button"
                    role="menuitem"
                    data-testid="switch-to-master-password-btn"
                    onClick={() => {
                      setIsOptionsMenuOpen(false);
                      if (pinInputRef.current) pinInputRef.current.value = '';
                      setIsQuickPinValid(false);
                      setErrorMsg(null);
                      switchAuthModeWithTransition('password-only', true);
                    }}
                    className="w-full min-h-[38px] faceted-btn-chamfer bg-[#06140f]/60 hover:bg-[#0b1f18] border border-[#a9f2d5]/30 px-3 py-2 flex items-center gap-2.5 text-left text-xs font-semibold text-[#e6fff5] cursor-pointer"
                  >
                    <EmeraldGlassMasterKeySvg className="w-4 h-4 shrink-0" />
                    <span>Password</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    data-testid="pin-screen-quick-seal-btn"
                    onClick={() => {
                      setIsOptionsMenuOpen(false);
                      emergencyCloseDatabaseAndRevokeBiometrics();
                    }}
                    className="w-full min-h-[38px] faceted-btn-chamfer bg-rose-950/65 hover:bg-rose-900/70 border border-rose-400/45 px-3 py-2 flex items-center gap-2.5 text-left text-xs font-semibold text-rose-100 cursor-pointer"
                  >
                    <EmeraldGlassQuickSealSvg className="w-4 h-4 shrink-0" />
                    <span>Quick-Seal</span>
                  </button>
                </>
              )}

            {displayedAuthMode === 'password-only' && isPinScreenEligible && (
              <button
                type="button"
                role="menuitem"
                data-testid="switch-to-quick-pin-btn"
                onClick={() => {
                  setIsOptionsMenuOpen(false);
                  setErrorMsg(null);
                  switchAuthModeWithTransition('pin-only', false);
                }}
                className="w-full min-h-[38px] faceted-btn-chamfer bg-[#06140f]/60 hover:bg-[#0b1f18] border border-[#a9f2d5]/30 px-3 py-2 flex items-center gap-2.5 text-left text-xs font-semibold text-[#e6fff5] cursor-pointer"
              >
                <EmeraldGlassPinPadSvg className="w-4 h-4 shrink-0" />
                <span>PIN</span>
              </button>
            )}

            <button
              type="button"
              role="menuitem"
              data-testid="toggle-paste-backup-btn"
              data-active={showPasteBackupPanel ? 'true' : 'false'}
              onClick={() => {
                setIsOptionsMenuOpen(false);
                setShowPasteBackupPanel((prev) => !prev);
              }}
              className="w-full min-h-[38px] faceted-btn-chamfer bg-[#06140f]/60 hover:bg-[#0b1f18] border border-[#a9f2d5]/30 px-3 py-2 flex items-center gap-2.5 text-left text-xs font-semibold text-[#e6fff5] cursor-pointer"
            >
              <EmeraldGlassClipboardSvg className="w-4 h-4 shrink-0 text-[#a9f2d5]" />
              <span>Paste Backup</span>
            </button>

            <button
              type="button"
              role="menuitem"
              data-testid="login-open-diagnostics-btn"
              onClick={() => {
                setIsOptionsMenuOpen(false);
                openFileSyncDiagnosticsModal();
              }}
              className="w-full min-h-[38px] faceted-btn-chamfer bg-[#06140f]/60 hover:bg-[#0b1f18] border border-[#a9f2d5]/30 px-3 py-2 flex items-center gap-2.5 text-left text-xs font-semibold text-[#e6fff5] cursor-pointer"
            >
              <Terminal className="w-4 h-4 shrink-0 text-[#a9f2d5]" />
              <span>Diagnostics</span>
            </button>

            {isRunningInWebPreview() && (
              <div className="pt-1.5 border-t border-white/10 grid grid-cols-2 gap-1.5">
                <a
                  href="/RescriptingHouse_Vault.exe?v=3.0.0"
                  download="RescriptingHouse_Vault.exe"
                  data-testid="login-download-exe-btn"
                  title="Download Windows Desktop (.EXE) Build"
                  aria-label="Download Windows Desktop (.EXE) Build"
                  onClick={(e) => {
                    setIsOptionsMenuOpen(false);
                    if (onOpenWindowsApp && e.shiftKey) {
                      e.preventDefault();
                      onOpenWindowsApp();
                      return;
                    }
                    e.currentTarget.href = `/RescriptingHouse_Vault.exe?v=3.0.0&t=${Date.now()}`;
                  }}
                  className="emerald-glass-icon-btn faceted-btn-chamfer min-h-[36px] px-2.5 gap-1.5 justify-center"
                >
                  <EmeraldGlassWindowsExeSvg className="w-3.5 h-3.5 shrink-0" />
                  <span className="text-[11px] font-bold tracking-wide text-[#e6fff5]">
                    EXE
                  </span>
                </a>

                <button
                  type="button"
                  data-testid="login-download-apk-btn"
                  title="Download Native Android (.APK)"
                  aria-label="Download Native Android (.APK)"
                  onClick={(e) => {
                    setIsOptionsMenuOpen(false);
                    if (onOpenAndroidApk && e.shiftKey) {
                      onOpenAndroidApk();
                      return;
                    }
                    void downloadAndroidApk().catch((err) => {
                      console.error('Android APK download failed:', err);
                    });
                  }}
                  className="emerald-glass-icon-btn faceted-btn-chamfer min-h-[36px] px-2.5 gap-1.5 justify-center cursor-pointer"
                >
                  <EmeraldGlassAndroidApkSvg className="w-3.5 h-3.5 shrink-0" />
                  <span className="text-[11px] font-bold tracking-wide text-[#e6fff5]">
                    APK
                  </span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* =====================================================================
          FOREGROUND 3D GLASS PORTAL CARD — STRICT THREE-ELEMENT CENTERED STACK
          1. Sculpted 3D Emerald Liquid Glass Logo
          2. Single High-Contrast Input Box (PIN or Master Password, never both)
          3. Tactile 3D Emerald Liquid Glass Unlock Button
          ===================================================================== */}
      <div
        data-under-login-layer-clearance="z30-above-canopy"
        className={`relative z-30 w-full max-w-sm my-auto ${
          isPortalOpening
            ? 'pointer-events-none'
            : 'qvault-login-pure-fade-in'
        }`}
      >
        <div
          data-testid="login-portal-frame"
          data-login-portal-root="true"
          data-login-frameless-hover="true"
          data-portal-snap-shut={isPortalOpening ? 'active' : 'idle'}
          data-unlock-method={portalUnlockMethod}
          data-no-perimeter-trace="true"
          className={`relative overflow-visible w-full box-border ${
            isPortalOpening
              ? portalUnlockMethod === 'pin'
                ? 'qvault-login-snap-shut-active qvault-login-pin-warp-active '
                : 'qvault-login-snap-shut-active '
              : ''
          }px-2 sm:px-4 py-4 flex flex-col items-center gap-7 bg-transparent border-0 shadow-none`}
        >
          {/* Sleek Diagonal Liquid-Glass Specular Sheen (Hidden in frameless hover mode) */}
          <div
            data-testid="login-portal-liquid-sheen"
            aria-hidden="true"
            className="qvault-login-liquid-glass-sheen hidden"
          />

          {/* 3D Content & UI Card Perimeter Trace Overlay disabled on frameless outer container */}
          <EmptyFractalGlassLattice
            variant="exit-refraction"
            designMode={designMode}
            isExiting={false}
            transitionPhase="enter"
            transitionKey={`vault-lock-gate-mount-${isSplashActive && !isSplashShadeInActive ? 'splash' : 'ready'}-${currentStep}-${displayedAuthMode}`}
            idPrefix="login-step-exit-fractal"
          />

          {/* ELEMENT 1: Centered Sculpted 3D Emerald Liquid Glass Logo Hovering in Open Space */}
          <button
            type="button"
            data-testid="login-logo-home-anchor"
            onClick={() => {
              if (recordDiagnosticLogoTap()) {
                return;
              }
              if (currentStep !== 'unified-unlock') {
                setErrorMsg(null);
                navigateToStep('unified-unlock', 'backward');
              }
            }}
            title={
              currentStep !== 'unified-unlock'
                ? 'Return to Unlock'
                : 'Vault'
            }
            aria-label="Vault Home"
            data-stationary-login-anchor="true"
            className={`mx-auto mb-1 flex items-center justify-center bg-transparent border-0 p-0 focus:outline-none ${
              currentStep !== 'unified-unlock'
                ? 'cursor-pointer'
                : 'cursor-default'
            }`}
          >
            <div
              data-testid="login-fluid-glass-emblem"
              data-logo-hover-in-space="true"
              data-stationary-login-emblem="true"
              data-logo-backdrop="clipped-diffuse-liquid-glass-no-radial-halo"
              data-no-perimeter-trace="true"
              data-gpu-dpi-supersampled="zoom-independent-vector-msaa"
              className="qvault-hovering-space-logo relative w-20 h-20 flex items-center justify-center shrink-0"
            >
              <GeometricSigilLogo
                className="relative z-20 w-16 h-16 pointer-events-none"
                idPrefix="lock-gate-sigil"
              />
            </div>
          </button>

          {lockFlushError && (
            <div
              data-testid="lock-flush-error-banner"
              className="w-full faceted-chamber-chamfer bg-rose-950/75 border border-rose-500/60 p-2.5 text-xs text-rose-100 flex items-center gap-2 animate-fadeIn"
            >
              <AlertTriangle size={14} className="text-rose-400 shrink-0" />
              <span className="truncate">{lockFlushError}</span>
            </div>
          )}

          {errorMsg && (
            <div className="w-full faceted-chamber-chamfer bg-rose-950/60 border border-rose-500/40 p-2.5 text-xs text-rose-200 flex items-center gap-2 animate-fadeIn">
              <AlertTriangle size={14} className="text-rose-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {pendingRollbackChallenge && (
            <div
              data-testid="vault-rollback-confirmation-card"
              className="w-full rounded-[2px] bg-[#16080b]/90 border-[0.65px] border-rose-400/45 p-3 text-xs text-rose-100 flex flex-col gap-2.5 animate-fadeIn backdrop-blur-md"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle size={15} className="text-rose-400 shrink-0 mt-0.5" />
                <div className="flex-1 text-left space-y-1">
                  <div className="font-semibold text-[#ffe4e8]">
                    Older Vault Snapshot Detected
                  </div>
                  <p className="text-[11px] leading-snug text-rose-100/85">
                    This device last verified revision{' '}
                    <span className="font-mono font-semibold text-[#ffe4e8]">
                      #{pendingRollbackChallenge.expectedRevision}
                    </span>
                    , but this file is revision{' '}
                    <span className="font-mono font-semibold text-[#ffe4e8]">
                      #{pendingRollbackChallenge.observedRevision}
                    </span>
                    . Confirm only if you intentionally restored an older backup.
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  data-testid="vault-rollback-cancel-btn"
                  disabled={isBusy}
                  onClick={() => clearPendingRollbackChallenge()}
                  className="px-3 min-h-[34px] rounded-[2px] border-[0.65px] border-[#dceee8]/25 bg-[#04140e]/85 text-[11px] font-medium text-[#d4e4de] hover:text-[#ecfff8] cursor-pointer disabled:opacity-45"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  data-testid="vault-rollback-confirm-btn"
                  disabled={isBusy}
                  onClick={() => {
                    void handleConfirmRollbackOverride();
                  }}
                  className="px-3 min-h-[34px] rounded-[2px] border-[0.65px] border-rose-300/45 bg-rose-900/75 text-[11px] font-semibold text-[#ffe4e8] hover:bg-rose-800/85 cursor-pointer disabled:opacity-45"
                >
                  Confirm Rollback &amp; Unlock
                </button>
              </div>
            </div>
          )}

          {reconnectVaultNotice && (
            <div
              data-testid="unlock-reconnect-vault-file-banner"
              className="w-full rounded-[2px] bg-[#061812]/90 border-[0.65px] border-[#dceee8]/25 p-2.5 text-xs text-[#e6fff5] flex items-center justify-between gap-2.5 animate-fadeIn backdrop-blur-md"
            >
              <AlertTriangle size={15} className="text-[#a9f2d5] shrink-0" />
              <span
                data-testid="unlock-reconnect-vault-file-message"
                className="flex-1 text-left leading-snug text-[#d4e4de]"
              >
                {reconnectVaultNotice}
              </span>
              <button
                type="button"
                data-testid="unlock-reconnect-vault-file-btn"
                title="Reconnect vault file"
                aria-label="Reconnect vault file"
                onClick={async () => {
                  const hasPinned = Boolean(getPinnedActiveFileHandle());
                  if (hasPinned) {
                    const granted =
                      await reEnableDesktopFileSavingFromUserGesture();
                    if (granted) {
                      setReconnectVaultNotice(null);
                      setErrorMsg(null);
                      await refreshBoundVaultStatus();
                      return;
                    }
                  }
                  await handleBrowseAndLoadLocalFile();
                }}
                className="qvault-emerald-liquid-cta-btn shrink-0 w-10 h-10 !p-0 flex items-center justify-center cursor-pointer"
              >
                <FolderOpen size={15} />
              </button>
            </div>
          )}

          {currentStep === 'unified-unlock' && (
            <div
              key={`step-unified-unlock-${displayedAuthMode}`}
              className={`w-full space-y-4 ${stepAnimationClass}`}
            >
              {showPasteBackupPanel && (
                <div
                  data-testid="vault-lock-paste-panel"
                  data-silhouette-target="true"
                  className="p-3 faceted-chamber-chamfer bg-[#030806] border border-[#a9f2d5]/30 space-y-2.5 animate-fadeIn"
                >
                  <div className="flex items-center justify-between gap-2">
                    <ClipboardPaste size={14} className="text-[#a9f2d5]" />
                    <button
                      type="button"
                      data-testid="vault-lock-read-clipboard-btn"
                      title="Read Clipboard"
                      aria-label="Read Clipboard"
                      onClick={handlePasteFromClipboard}
                      className="emerald-glass-icon-btn faceted-btn-chamfer w-8 h-8 cursor-pointer"
                    >
                      <EmeraldGlassClipboardSvg className="w-4 h-4" />
                    </button>
                  </div>
                  <textarea
                    data-testid="vault-lock-paste-textarea"
                    value={pasteBackupJson}
                    onChange={(e) => setPasteBackupJson(e.target.value)}
                    rows={3}
                    placeholder=".qvault.json / .json"
                    aria-label="Paste backup JSON"
                    className="w-full faceted-input-chamfer bg-[#020604] border border-white/15 px-3 py-2 text-xs font-mono text-white placeholder:text-white/30 focus:outline-none focus:border-[#a9f2d5]"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      title="Load Pasted Backup"
                      aria-label="Load Pasted Backup"
                      data-testid="vault-lock-paste-submit-btn"
                      disabled={!pasteBackupJson.trim() || isBusy}
                      onClick={() =>
                        processLoadedLocalVaultText(
                          pasteBackupJson.trim(),
                          'Pasted_Vault_Backup.qvault.json'
                        )
                      }
                      className="qvault-emerald-liquid-cta-btn w-full min-h-[42px] !p-0 flex items-center justify-center cursor-pointer disabled:opacity-40"
                    >
                      <CheckCircle2 size={16} />
                    </button>
                  </div>
                </div>
              )}

              <div
                data-testid="locked-geometry-auth-chamber"
                className="w-full flex flex-col justify-center box-border"
              >
                {Boolean(
                  (boundStatus.unencryptedState && !boundStatus.envelope) ||
                    (selectedSource.unencryptedState && !selectedSource.envelope)
                ) ? (
                  /* -----------------------------------------------------------
                     PLAINTEXT IMPORT ENCRYPTION GATE
                     Single eye icon in primary password well governs BOTH fields!
                     ----------------------------------------------------------- */
                  <form
                    data-testid="plaintext-vault-encryption-required-screen"
                    autoComplete="off"
                    data-lpignore="true"
                    data-1p-ignore="true"
                    data-bwignore="true"
                    data-form-type="other"
                    onSubmit={handleEncryptPlaintextBoundVault}
                    className="w-full flex flex-col space-y-3.5"
                  >
                    <div className="space-y-2.5">
                      <div
                        data-testid="login-input-perimeter-box"
                        data-silhouette-target="true"
                        data-login-trace-target="true"
                        className="relative flex items-center w-full rounded-[1.5px]"
                      >
                        {renderCrystallineFrostRim('input')}
                        <input
                          ref={plaintextNewPasswordInputRef}
                          type="text"
                          data-masked={showNewPasswords ? 'false' : 'true'}
                          defaultValue=""
                          placeholder="Password"
                          aria-label="Password"
                          autoComplete="off"
                          autoCorrect="off"
                          autoCapitalize="none"
                          spellCheck={false}
                          data-lpignore="true"
                          data-1p-ignore="true"
                          data-bwignore="true"
                          data-form-type="other"
                          aria-autocomplete="none"
                          autoFocus
                          className="qvault-masked-secret-input w-full min-h-[46px] faceted-input-chamfer bg-[#020604] border border-[#a9f2d5]/40 px-3.5 pr-11 py-2.5 text-xs text-[#e6fff5] placeholder-[#a9f2d5]/55 focus:outline-none focus:border-[#e6fff5]"
                        />
                        <button
                          type="button"
                          data-testid="unified-password-eye-toggle"
                          onClick={() => setShowNewPasswords((prev) => !prev)}
                          title={showNewPasswords ? 'Hide password' : 'Show password'}
                          aria-label={showNewPasswords ? 'Hide password' : 'Show password'}
                          className="password-eye-toggle-btn text-[#a9f2d5] hover:text-[#e6fff5] cursor-pointer"
                        >
                          <EmeraldGlassEyeToggleSvg
                            visible={showNewPasswords}
                            className="w-4 h-4"
                          />
                        </button>
                      </div>
                      <div
                        data-silhouette-target="true"
                        data-login-trace-target="true"
                        className="relative flex items-center w-full rounded-[1.5px]"
                      >
                        <input
                          ref={plaintextConfirmPasswordInputRef}
                          type="text"
                          data-masked={showNewPasswords ? 'false' : 'true'}
                          defaultValue=""
                          placeholder="Confirm"
                          aria-label="Confirm"
                          autoComplete="off"
                          autoCorrect="off"
                          autoCapitalize="none"
                          spellCheck={false}
                          data-lpignore="true"
                          data-1p-ignore="true"
                          data-bwignore="true"
                          data-form-type="other"
                          aria-autocomplete="none"
                          className="qvault-masked-secret-input w-full min-h-[46px] faceted-input-chamfer bg-[#020604] border border-[#a9f2d5]/40 px-3.5 py-2.5 text-xs text-[#e6fff5] placeholder-[#a9f2d5]/55 focus:outline-none focus:border-[#e6fff5]"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      data-silhouette-target="true"
                      data-login-trace-target="true"
                      disabled={isBusy}
                      title="Unlock"
                      aria-label="Unlock"
                      data-unlock-btn-profile="compact-flat-frosted-glass"
                      className="qvault-emerald-liquid-cta-btn qvault-frosted-glass-unlock-btn relative w-auto min-w-[128px] max-w-[164px] mx-auto px-6 h-[38px] max-sm:h-[44px] inline-flex items-center justify-center text-center cursor-pointer disabled:opacity-50"
                    >
                      <span className="qvault-unlock-btn-label inline-flex items-center justify-center text-center font-sans text-[13px] font-medium leading-none tracking-[0em] text-[#ecfff8] antialiased">
                        {isBusy ? 'Unlocking…' : 'Unlock'}
                      </span>
                    </button>
                  </form>
                ) : displayedAuthMode === 'pin-only' &&
                  validLease &&
                  validLease.hasQuickPin &&
                  remainingMs > 0 ? (
                  /* -----------------------------------------------------------
                     ELEMENT 2 + 3 (QUICK PIN MODE):
                     Single PIN Input Box + Tactile 3D Emerald Glass Unlock Button
                     ----------------------------------------------------------- */
                  <form
                    data-testid="exclusive-quick-pin-screen"
                    autoComplete="off"
                    data-lpignore="true"
                    data-1p-ignore="true"
                    data-bwignore="true"
                    data-form-type="other"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (isValidQuickPin(pinInputRef.current?.value || '')) {
                        void handleQuickPinUnlock();
                      }
                    }}
                    className={`w-full flex flex-col gap-4 min-w-0 transition-transform ${
                      pinErrorShake ? 'translate-x-1' : ''
                    }`}
                  >
                    <div
                      data-testid="login-input-perimeter-box"
                      data-silhouette-target="true"
                      data-login-trace-target="true"
                      className="relative w-full min-w-0 flex items-center rounded-[1.5px]"
                    >
                      {renderCrystallineFrostRim('input')}
                      <input
                        id="quick-pin-unlock-input"
                        ref={pinInputRef}
                        data-testid="quick-pin-unlock-input"
                        type="text"
                        data-masked={showQuickPinUnlock ? 'false' : 'true'}
                        inputMode="numeric"
                        pattern="[0-9]*"
                        autoComplete="one-time-code"
                        autoCorrect="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        data-lpignore="true"
                        data-1p-ignore="true"
                        data-bwignore="true"
                        data-form-type="other"
                        aria-autocomplete="none"
                        maxLength={16}
                        autoFocus={!isSplashActive && isFluent}
                        defaultValue=""
                        onInput={(e) => {
                          const el = e.currentTarget;
                          const digits = el.value.replace(/\D/g, '').slice(0, 16);
                          if (el.value !== digits) {
                            el.value = digits;
                          }
                          const valid = isValidQuickPin(digits);
                          setIsQuickPinValid((prev) => (prev === valid ? prev : valid));
                        }}
                        placeholder="PIN"
                        aria-label="PIN"
                        className="qvault-masked-secret-input w-full min-h-[46px] box-border faceted-input-chamfer bg-[#020604] border border-[#a9f2d5]/45 focus:border-[#e6fff5] pl-3.5 pr-11 py-2.5 font-mono text-sm font-bold tracking-[0.22em] text-[#e6fff5] placeholder:tracking-normal placeholder:font-sans placeholder:font-normal placeholder:text-[#a9f2d5]/55 focus:outline-none"
                      />
                      <button
                        type="button"
                        data-testid="quick-pin-unlock-eye-toggle"
                        onClick={() => setShowQuickPinUnlock((prev) => !prev)}
                        title={showQuickPinUnlock ? 'Hide PIN' : 'Show PIN'}
                        aria-label={showQuickPinUnlock ? 'Hide PIN' : 'Show PIN'}
                        className="password-eye-toggle-btn text-[#a9f2d5] hover:text-[#e6fff5] cursor-pointer"
                      >
                        <EmeraldGlassEyeToggleSvg
                          visible={showQuickPinUnlock}
                          className="w-4 h-4"
                        />
                      </button>
                    </div>

                    <button
                      type="submit"
                      data-testid="login-pin-unlock-submit-btn"
                      data-silhouette-target="true"
                      data-login-trace-target="true"
                      data-silhouette-tier="control"
                      title="Unlock"
                      aria-label="Unlock"
                      disabled={isBusy || !isQuickPinValid}
                      data-unlock-btn-profile="compact-flat-frosted-glass"
                      className="qvault-emerald-liquid-cta-btn qvault-frosted-glass-unlock-btn relative w-auto min-w-[128px] max-w-[164px] mx-auto px-6 h-[38px] max-sm:h-[44px] inline-flex items-center justify-center text-center cursor-pointer disabled:opacity-45"
                    >
                      <span className="qvault-unlock-btn-label inline-flex items-center justify-center text-center font-sans text-[13px] font-medium leading-none tracking-[0em] text-[#ecfff8] antialiased">
                        {isBusy ? 'Unlocking…' : 'Unlock'}
                      </span>
                    </button>
                  </form>
                ) : (
                  /* -----------------------------------------------------------
                     ELEMENT 2 + 3 (MASTER PASSWORD MODE):
                     Single Master Password Input Box + Tactile 3D Unlock Button
                     ----------------------------------------------------------- */
                  <form
                    data-testid="exclusive-master-password-screen"
                    autoComplete="off"
                    data-lpignore="true"
                    data-1p-ignore="true"
                    data-bwignore="true"
                    data-form-type="other"
                    onSubmit={handleMasterPasswordUnlock}
                    className="w-full flex flex-col gap-4"
                  >
                    {(selectedSource.envelope ||
                      (boundStatus.gateState === 'bound-present' &&
                        boundStatus.displayName)) && (
                      <div
                        data-testid="unlock-bound-file-status-line"
                        className="w-full flex items-center justify-center gap-1.5 text-[11px] text-[#d4e4de]/90 truncate select-none"
                      >
                        <span className="font-mono text-[#a9f2d5] truncate max-w-[16rem]">
                          {selectedSource.label &&
                          selectedSource.label !== 'Unbound Vault File'
                            ? selectedSource.label
                            : boundStatus.displayName}
                        </span>
                        <span aria-hidden="true" className="text-[#dceee8]/45">
                          ·
                        </span>
                        <span className="font-sans text-[#dceee8]/75 whitespace-nowrap">
                          Ready to unlock
                        </span>
                      </div>
                    )}
                    <div
                      data-testid="login-input-perimeter-box"
                      data-silhouette-target="true"
                      data-login-trace-target="true"
                      className="relative flex items-center w-full rounded-[4px]"
                    >
                      {renderCrystallineFrostRim('input')}
                      <input
                        id="vault-master-password-input"
                        ref={passwordInputRef}
                        data-testid="vault-master-password-input"
                        type="text"
                        data-masked={showNewPasswords ? 'false' : 'true'}
                        defaultValue=""
                        placeholder="Password"
                        aria-label="Password"
                        autoFocus={!isSplashActive && isFluent}
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        data-lpignore="true"
                        data-1p-ignore="true"
                        data-bwignore="true"
                        data-form-type="other"
                        aria-autocomplete="none"
                        className="qvault-masked-secret-input w-full min-h-[46px] faceted-input-chamfer bg-[#020604] border border-[#a9f2d5]/40 px-3.5 pr-11 py-3 text-xs text-[#e6fff5] placeholder-[#a9f2d5]/55 focus:outline-none focus:border-[#e6fff5]"
                      />
                      <button
                        type="button"
                        data-testid="unified-password-eye-toggle"
                        onClick={() => setShowNewPasswords((prev) => !prev)}
                        title={showNewPasswords ? 'Hide password' : 'Show password'}
                        aria-label={showNewPasswords ? 'Hide password' : 'Show password'}
                        className="password-eye-toggle-btn text-[#a9f2d5] hover:text-[#e6fff5] cursor-pointer"
                      >
                        <EmeraldGlassEyeToggleSvg
                          visible={showNewPasswords}
                          className="w-4 h-4"
                        />
                      </button>
                    </div>

                    <button
                      type="submit"
                      data-testid="login-unlock-submit-btn"
                      data-silhouette-target="true"
                      data-login-trace-target="true"
                      data-silhouette-tier="control"
                      title="Unlock"
                      aria-label="Unlock"
                      disabled={isBusy}
                      data-unlock-btn-profile="compact-flat-frosted-glass"
                      className="qvault-emerald-liquid-cta-btn qvault-frosted-glass-unlock-btn relative w-auto min-w-[128px] max-w-[164px] mx-auto px-6 h-[38px] max-sm:h-[44px] inline-flex items-center justify-center text-center cursor-pointer disabled:opacity-50"
                    >
                      <span className="qvault-unlock-btn-label inline-flex items-center justify-center text-center font-sans text-[13px] font-medium leading-none tracking-[0em] text-[#ecfff8] antialiased">
                        {isBusy ? 'Unlocking…' : 'Unlock'}
                      </span>
                    </button>
                    {isBusy && desktopUnlockWaitMessage && (
                      <div
                        data-testid="login-unlock-wait-bar"
                        className="w-full flex flex-col items-center gap-1.5 text-center"
                      >
                        <span className="text-[11px] font-sans text-[#dceee8]/80">
                          {desktopUnlockWaitMessage}
                        </span>
                        <button
                          type="button"
                          data-testid="login-unlock-cancel-btn"
                          onClick={handleCancelActiveUnlockAttempt}
                          className="text-[11px] font-semibold text-[#a9f2d5] hover:text-[#e6fff5] underline underline-offset-4 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </form>
                )}
              </div>
            </div>
          )}

          {/* ===================================================================
              HYPER-MINIMALIST NEW DATABASE VIEW (LAUNCHED FROM UPPER-RIGHT MENU)
              Single eye toggle in primary password well governs BOTH fields!
              =================================================================== */}
          {currentStep === 'new-database' && (
            <form
              key="step-new-database"
              autoComplete="off"
              data-lpignore="true"
              data-1p-ignore="true"
              data-bwignore="true"
              data-form-type="other"
              onSubmit={handleCreateNewDatabase}
              className={`w-full space-y-3.5 ${stepAnimationClass}`}
            >
              <div className="flex items-center justify-between gap-2">
                <Database size={14} className="text-[#a9f2d5]" />
                <button
                  type="button"
                  data-testid="new-db-generate-passphrase-btn"
                  onClick={() => {
                    const gen = generateQuantumPassphrase(4);
                    if (newPasswordInputRef.current) newPasswordInputRef.current.value = gen;
                    if (confirmPasswordInputRef.current) confirmPasswordInputRef.current.value = gen;
                    setShowNewPasswords(true);
                  }}
                  title="Generate High-Entropy Passphrase"
                  aria-label="Generate High-Entropy Passphrase"
                  className="emerald-glass-icon-btn faceted-btn-chamfer w-8 h-8"
                >
                  <EmeraldGlassSparkKeySvg className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2.5">
                <input
                  type="text"
                  value={newVaultFilename}
                  onChange={(e) => setNewVaultFilename(e.target.value)}
                  placeholder="Re_Vault_Active.qvault.json"
                  aria-label="Vault File Name"
                  autoComplete="off"
                  data-lpignore="true"
                  data-1p-ignore="true"
                  data-bwignore="true"
                  className="w-full min-h-[42px] faceted-input-chamfer bg-[#020604] border border-[#a9f2d5]/35 px-3.5 py-2 text-xs font-mono text-[#e6fff5] placeholder-[#a9f2d5]/55 focus:outline-none focus:border-[#e6fff5]"
                />

                <div className="relative flex items-center w-full">
                  <input
                    ref={newPasswordInputRef}
                    type="text"
                    data-masked={showNewPasswords ? 'false' : 'true'}
                    defaultValue=""
                    placeholder="Password"
                    aria-label="Password"
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    data-lpignore="true"
                    data-1p-ignore="true"
                    data-bwignore="true"
                    data-form-type="other"
                    aria-autocomplete="none"
                    className="qvault-masked-secret-input w-full min-h-[44px] faceted-input-chamfer bg-[#020604] border border-[#a9f2d5]/35 px-3.5 pr-11 py-2.5 text-xs text-[#e6fff5] placeholder-[#a9f2d5]/55 focus:outline-none focus:border-[#e6fff5]"
                  />
                  <button
                    type="button"
                    data-testid="unified-password-eye-toggle"
                    onClick={() => setShowNewPasswords((prev) => !prev)}
                    title={showNewPasswords ? 'Hide password' : 'Show password'}
                    aria-label={showNewPasswords ? 'Hide password' : 'Show password'}
                    className="password-eye-toggle-btn text-[#a9f2d5] hover:text-[#e6fff5] cursor-pointer"
                  >
                    <EmeraldGlassEyeToggleSvg
                      visible={showNewPasswords}
                      className="w-4 h-4"
                    />
                  </button>
                </div>

                <div className="relative flex items-center w-full">
                  <input
                    ref={confirmPasswordInputRef}
                    type="text"
                    data-masked={showNewPasswords ? 'false' : 'true'}
                    defaultValue=""
                    placeholder="Confirm"
                    aria-label="Confirm"
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    data-lpignore="true"
                    data-1p-ignore="true"
                    data-bwignore="true"
                    data-form-type="other"
                    aria-autocomplete="none"
                    className="qvault-masked-secret-input w-full min-h-[44px] faceted-input-chamfer bg-[#020604] border border-[#a9f2d5]/35 px-3.5 py-2.5 text-xs text-[#e6fff5] placeholder-[#a9f2d5]/55 focus:outline-none focus:border-[#e6fff5]"
                  />
                </div>
              </div>

              <button
                type="submit"
                data-testid="login-create-db-submit-btn"
                data-login-trace-target="true"
                data-silhouette-target="true"
                data-silhouette-tier="control"
                title="Unlock"
                aria-label="Unlock"
                disabled={isBusy}
                data-unlock-btn-profile="compact-flat-frosted-glass"
                className="qvault-emerald-liquid-cta-btn qvault-frosted-glass-unlock-btn w-auto min-w-[128px] max-w-[164px] mx-auto px-6 h-[38px] max-sm:h-[44px] inline-flex items-center justify-center text-center cursor-pointer disabled:opacity-50"
              >
                <span className="qvault-unlock-btn-label inline-flex items-center justify-center text-center font-sans text-[13px] font-medium leading-none tracking-[0em] text-[#ecfff8] antialiased">
                  Unlock
                </span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
