import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Eye, EyeOff } from 'lucide-react';
import {
  clearFileSyncDiagnosticLogs,
  copyFileSyncDiagnosticsToClipboard,
  exportFileSyncDiagnosticsDump,
  FILESYNC_DIAG_OPEN_EVENT,
  FILESYNC_DIAG_UPDATED_EVENT,
  getBuildStampInfo,
  getFileSyncDiagnosticLogs,
  MAX_FILESYNC_DIAG_LINES,
  registerEphemeralStagingBufferScrubber,
} from '../utils/fileSync.ts';
import {
  extractDomInputToUtf8Bytes,
  zeroizeVaultBytes,
} from '../utils/quantumCrypto.ts';
import { useRegisterWorkspaceModal } from '../utils/modalCoordinator.ts';

interface FileSyncDiagnosticsModalProps {
  isVaultLocked?: boolean;
}

export const FileSyncDiagnosticsModal: React.FC<
  FileSyncDiagnosticsModalProps
> = ({ isVaultLocked }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [lines, setLines] = useState<string[]>(() =>
    getFileSyncDiagnosticLogs()
  );
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>(
    'idle'
  );
  const [dumpFeedback, setDumpFeedback] = useState<string | null>(null);
  const [showDiagPassword, setShowDiagPassword] = useState(false);

  const masterPasswordInputRef = useRef<HTMLInputElement | null>(null);
  const prevVaultLockedRef = useRef<boolean | undefined>(isVaultLocked);

  useRegisterWorkspaceModal(isOpen);

  const scrubPasswordInputDom = useCallback(() => {
    if (masterPasswordInputRef.current) {
      masterPasswordInputRef.current.value = '';
    }
    setShowDiagPassword(false);
  }, []);

  const handleSafeClose = useCallback(() => {
    scrubPasswordInputDom();
    setDumpFeedback(null);
    setCopyStatus('idle');
    setIsOpen(false);
  }, [scrubPasswordInputDom]);

  useEffect(() => {
    const handleOpen = () => {
      setLines(getFileSyncDiagnosticLogs());
      scrubPasswordInputDom();
      setDumpFeedback(null);
      setCopyStatus('idle');
      setIsOpen(true);
    };
    const handleUpdate = () => {
      setLines(getFileSyncDiagnosticLogs());
    };

    window.addEventListener(FILESYNC_DIAG_OPEN_EVENT, handleOpen);
    window.addEventListener(FILESYNC_DIAG_UPDATED_EVENT, handleUpdate);
    return () => {
      window.removeEventListener(FILESYNC_DIAG_OPEN_EVENT, handleOpen);
      window.removeEventListener(FILESYNC_DIAG_UPDATED_EVENT, handleUpdate);
    };
  }, [scrubPasswordInputDom]);

  useEffect(() => {
    return registerEphemeralStagingBufferScrubber(() => {
      handleSafeClose();
    });
  }, [handleSafeClose]);

  useEffect(() => {
    const wasLocked = prevVaultLockedRef.current;
    prevVaultLockedRef.current = isVaultLocked;
    if (wasLocked === false && isVaultLocked === true) {
      handleSafeClose();
    }
  }, [isVaultLocked, handleSafeClose]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleSafeClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      scrubPasswordInputDom();
    };
  }, [isOpen, handleSafeClose, scrubPasswordInputDom]);

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  const stamp = getBuildStampInfo();

  const handleCopy = async () => {
    const pwBytes = extractDomInputToUtf8Bytes(masterPasswordInputRef.current, {
      trim: true,
    });
    setShowDiagPassword(false);
    try {
      const ok = await copyFileSyncDiagnosticsToClipboard('txt', pwBytes);
      setCopyStatus(ok ? 'copied' : 'failed');
      if (!ok) {
        setDumpFeedback('Enter Vault Master Password to copy diagnostics.');
        window.setTimeout(() => setDumpFeedback(null), 2600);
      }
      window.setTimeout(() => setCopyStatus('idle'), 1800);
    } finally {
      zeroizeVaultBytes(pwBytes);
    }
  };

  const handleDump = async (format: 'txt' | 'json') => {
    const pwBytes = extractDomInputToUtf8Bytes(masterPasswordInputRef.current, {
      trim: true,
    });
    setShowDiagPassword(false);
    try {
      const res = await exportFileSyncDiagnosticsDump(format, pwBytes);
      setDumpFeedback(
        res.success
          ? `Exported ${res.filename} (${res.method})`
          : res.error || `Export failed (${format})`
      );
      window.setTimeout(() => setDumpFeedback(null), 2600);
    } finally {
      zeroizeVaultBytes(pwBytes);
    }
  };

  const handleClear = () => {
    clearFileSyncDiagnosticLogs();
    setLines(getFileSyncDiagnosticLogs());
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Sync Diagnostics"
      data-modal-layer="diagnostics"
      data-testid="filesync-diagnostics-modal"
      className="fixed inset-0 z-[2147483647] bg-[#030806] qvault-frosted-modal-backdrop flex items-center justify-center p-3 sm:p-6"
      onClick={handleSafeClose}
    >
      <div
        data-modal-flex-shell="true"
        className="w-full max-w-4xl max-h-[90dvh] bg-[#030806] fluent-dialog-surface faceted-modal-surface border border-[#a9f2d5]/38 rounded-2xl flex flex-col overflow-hidden text-[#d8f8ea]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-[#a9f2d5]/22 bg-[#061510]/90 shrink-0">
          <div className="min-w-0">
            <div className="font-mono text-xs font-bold tracking-tight text-[#e6fff5] truncate">
              Sync Diagnostics ({lines.length}/{MAX_FILESYNC_DIAG_LINES})
            </div>
            <div className="font-mono text-[10px] text-[#a9f2d5]/75 truncate">
              {stamp.bundleHash} · {stamp.buildTime} · {stamp.nativeBridgeVersion}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <div className="relative flex items-center w-40">
              <input
                ref={masterPasswordInputRef}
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
                data-testid="filesync-diagnostics-master-password-input"
                aria-label="Vault Master Password for Diagnostics Export"
                placeholder="Password"
                className="qvault-masked-secret-input w-full bg-[#020604] border border-[#a9f2d5]/30 rounded-[3px] pl-2 pr-7 py-1 text-xs font-mono text-[#e6fff5] focus:outline-none focus:border-[#a9f2d5]"
              />
              <button
                type="button"
                data-testid="filesync-diagnostics-password-eye-toggle"
                aria-label={
                  showDiagPassword ? 'Hide Master Password' : 'Show Master Password'
                }
                onClick={() => setShowDiagPassword((prev) => !prev)}
                className="password-eye-toggle-btn text-[#a9f2d5]/80 hover:text-[#e6fff5] rounded p-0.5 transition-colors cursor-pointer"
              >
                {showDiagPassword ? <EyeOff size={12} /> : <Eye size={12} />}
              </button>
            </div>
            <button
              type="button"
              data-testid="filesync-diagnostics-copy-btn"
              onClick={handleCopy}
              className="px-3 py-1 rounded bg-[#a9f2d5] text-[#032419] font-mono text-xs font-bold cursor-pointer hover:brightness-105"
            >
              {copyStatus === 'copied'
                ? 'Copied'
                : copyStatus === 'failed'
                ? 'Copy Failed'
                : 'Copy'}
            </button>
            <button
              type="button"
              data-testid="filesync-diagnostics-dump-txt-btn"
              onClick={() => handleDump('txt')}
              className="px-2.5 py-1 rounded bg-[#a9f2d5]/15 border border-[#a9f2d5]/35 text-[#a9f2d5] font-mono text-xs font-semibold cursor-pointer hover:bg-[#a9f2d5]/25"
            >
              Dump .txt
            </button>
            <button
              type="button"
              data-testid="filesync-diagnostics-dump-json-btn"
              onClick={() => handleDump('json')}
              className="px-2.5 py-1 rounded bg-[#a9f2d5]/15 border border-[#a9f2d5]/35 text-[#a9f2d5] font-mono text-xs font-semibold cursor-pointer hover:bg-[#a9f2d5]/25"
            >
              Dump .json
            </button>
            <button
              type="button"
              data-testid="filesync-diagnostics-clear-btn"
              onClick={handleClear}
              className="px-2.5 py-1 rounded bg-[#a9f2d5]/10 border border-[#a9f2d5]/22 text-[#d8f8ea] font-mono text-xs cursor-pointer hover:bg-[#a9f2d5]/20"
            >
              Clear
            </button>
            <button
              type="button"
              data-testid="filesync-diagnostics-close-btn"
              onClick={handleSafeClose}
              className="px-2.5 py-1 rounded bg-[#a9f2d5]/10 border border-[#a9f2d5]/22 text-[#d8f8ea] font-mono text-xs cursor-pointer hover:bg-[#a9f2d5]/20"
            >
              Close
            </button>
          </div>
        </div>
        {dumpFeedback && (
          <div className="px-4 py-1.5 bg-[#0c261c] border-b border-[#a9f2d5]/20 font-mono text-[11px] text-[#a9f2d5]">
            {dumpFeedback}
          </div>
        )}
        <pre
          data-testid="filesync-diagnostics-log-list"
          className="flex-1 overflow-auto p-3 font-mono text-[11px] leading-relaxed whitespace-pre-wrap break-all select-text bg-[#020705]/90 text-[#b9f6de]"
        >
          {lines.length > 0
            ? lines.join('\n')
            : 'No diagnostic entries recorded in RAM.'}
        </pre>
      </div>
    </div>,
    document.body
  );
};


