import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { ApothecaryState } from '../types.ts';
import {
  loadVaultSecurityConfig,
  extractDomInputToUtf8Bytes,
  zeroizeVaultBytes,
  bytesToUtf8,
  getAuthBackoffStatus,
  recordAuthFailure,
  resetAuthBackoff,
} from '../utils/quantumCrypto.ts';
import {
  CSV_EXPORT_SCOPE_OPTIONS,
  type CsvExportScope,
} from '../utils/apothecaryStore.ts';
import {
  verifyMasterPasswordAndExportFullVaultPlainText,
  verifyMasterPasswordAndExportLlmPlainTextLedger,
  verifyMasterPasswordAndExportCsv,
  FULL_VAULT_PLAINTEXT_EXPORT_FILENAME,
  FULL_VAULT_LLM_TEXT_EXPORT_FILENAME,
  registerEphemeralStagingBufferScrubber,
} from '../utils/fileSync.ts';
import { useRegisterWorkspaceModal } from '../utils/modalCoordinator.ts';
import { EmeraldGlassChevron } from './AngularCollapsibleSection.tsx';
import { Eye, EyeOff, X, AlertTriangle, ShieldCheck } from 'lucide-react';

interface FullVaultPlainTextExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  state: ApothecaryState;
  showToast: (msg: string, isError?: boolean) => void;
  exportFormat?: 'json' | 'llm_text' | 'csv';
  defaultCsvScope?: CsvExportScope;
  onUpdateState?: (nextState: ApothecaryState) => void;
  onExportSuccess?: (
    filename: string,
    exportedString: string,
    updatedState?: ApothecaryState
  ) => void;
}

/**
 * Custom-designed Emerald Liquid-Glass Decryption & LLM Schema Export Emblem SVG
 */
export const EmeraldGlassPlainTextExportSvg: React.FC<{ className?: string }> = ({
  className = 'w-5 h-5',
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <linearGradient
        id="emeraldPlainExportGrad"
        x1="2"
        y1="2"
        x2="22"
        y2="22"
        gradientUnits="userSpaceOnUse"
      >
        <stop offset="0%" stopColor="#a9f2d5" stopOpacity="0.95" />
        <stop offset="52%" stopColor="#34d399" stopOpacity="0.65" />
        <stop offset="100%" stopColor="#065f46" stopOpacity="0.45" />
      </linearGradient>
    </defs>
    <path
      d="M6.5 2.75H14.2L19.25 7.8V19.25C19.25 20.35 18.35 21.25 17.25 21.25H6.5C5.4 21.25 4.5 20.35 4.5 19.25V4.75C4.5 3.65 4.5 2.75 6.5 2.75Z"
      fill="rgba(16,185,129,0.14)"
      stroke="url(#emeraldPlainExportGrad)"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    <path
      d="M14 2.9V7.5C14 7.78 14.22 8 14.5 8H19.1"
      stroke="#a9f2d5"
      strokeWidth="1.35"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M9.2 11.2C8.4 11.2 8.1 11.65 8.1 12.25V13.1C8.1 13.55 7.75 13.85 7.3 13.85C7.75 13.85 8.1 14.15 8.1 14.6V15.45C8.1 16.05 8.4 16.5 9.2 16.5"
      stroke="#a9f2d5"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M14.5 11.2C15.3 11.2 15.6 11.65 15.6 12.25V13.1C15.6 13.55 15.95 13.85 16.4 13.85C15.95 13.85 15.6 14.15 15.6 14.6V15.45C15.6 16.05 15.3 16.5 14.5 16.5"
      stroke="#a9f2d5"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="11.85" cy="12.75" r="0.9" fill="#a9f2d5" />
    <circle cx="11.85" cy="15.05" r="0.9" fill="#34d399" />
  </svg>
);

export const FullVaultPlainTextExportModal: React.FC<
  FullVaultPlainTextExportModalProps
> = ({
  isOpen,
  onClose,
  state,
  showToast,
  exportFormat = 'json',
  defaultCsvScope = 'full_vault',
  onUpdateState,
  onExportSuccess,
}) => {
  useRegisterWorkspaceModal(isOpen);

  const masterPasswordInputRef = useRef<HTMLInputElement | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [selectedCsvScope, setSelectedCsvScope] =
    useState<CsvExportScope>(defaultCsvScope);
  const [selectedVaultFormat, setSelectedVaultFormat] = useState<
    'llm_text' | 'json'
  >(exportFormat === 'llm_text' ? 'llm_text' : 'json');
  const [isDecrypting, setIsDecrypting] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const isCsv = exportFormat === 'csv';
  const isLlmText = !isCsv && selectedVaultFormat === 'llm_text';
  void loadVaultSecurityConfig;
  void FULL_VAULT_PLAINTEXT_EXPORT_FILENAME;
  void FULL_VAULT_LLM_TEXT_EXPORT_FILENAME;
  void onUpdateState;

  useEffect(() => {
    if (isOpen) {
      if (masterPasswordInputRef.current) masterPasswordInputRef.current.value = '';
      setShowPassword(false);
      setSelectedCsvScope(defaultCsvScope);
      setSelectedVaultFormat(exportFormat === 'llm_text' ? 'llm_text' : 'json');
      setIsDecrypting(false);
      setErrorBanner(null);
    }
  }, [isOpen, defaultCsvScope, exportFormat]);

  useEffect(() => {
    if (!isOpen) return;
    return registerEphemeralStagingBufferScrubber(() => {
      if (masterPasswordInputRef.current) masterPasswordInputRef.current.value = '';
      setShowPassword(false);
      setErrorBanner(null);
    });
  }, [isOpen]);

  const handleSafeClose = () => {
    if (masterPasswordInputRef.current) masterPasswordInputRef.current.value = '';
    setShowPassword(false);
    setErrorBanner(null);
    onClose();
  };

  if (!isOpen) return null;

  const handleConfirmAuthenticatedExport = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorBanner(null);

    const backoff = getAuthBackoffStatus();
    if (backoff.locked) {
      const waitSec = Math.max(1, Math.ceil(backoff.remainingMs / 1000));
      setErrorBanner(`Too many attempts. Wait ${waitSec}s before trying again.`);
      return;
    }

    const pwBytes = extractDomInputToUtf8Bytes(masterPasswordInputRef.current, {
      trim: true,
    });
    const cleanPw = bytesToUtf8(pwBytes);
    if (!cleanPw) {
      zeroizeVaultBytes(pwBytes);
      setErrorBanner(
        'Enter your Vault Master Password to authorize plain-text vault decryption.'
      );
      return;
    }

    if (/^\d{4,16}$/.test(cleanPw) && cleanPw.length < 8) {
      zeroizeVaultBytes(pwBytes);
      setErrorBanner(
        'Quick PINs are not permitted for plain-text exports. Please enter your full Vault Master Password.'
      );
      return;
    }

    setIsDecrypting(true);
    try {
      if (isCsv) {
        const res = await verifyMasterPasswordAndExportCsv(state, cleanPw, {
          scope: selectedCsvScope,
        });
        if (!res.success || !res.csvString) {
          recordAuthFailure();
          const msg =
            res.error ||
            'Master Password verification failed. Plain-text CSV export aborted.';
          setErrorBanner(msg);
          showToast(msg, true);
          return;
        }
        resetAuthBackoff();
        const successMsg = `Authenticated & exported Internal CSV (${res.filename})!`;
        showToast(successMsg);
        if (onExportSuccess) {
          onExportSuccess(res.filename, res.csvString, state);
        }
        onClose();
        return;
      }

      if (isLlmText) {
        const res = await verifyMasterPasswordAndExportLlmPlainTextLedger(
          state,
          cleanPw
        );

        if (!res.success || !res.ledgerString) {
          recordAuthFailure();
          const msg =
            res.error ||
            'Master Password verification failed. Plain-text LLM ledger export aborted.';
          setErrorBanner(msg);
          showToast(msg, true);
          return;
        }

        resetAuthBackoff();
        const successMsg = `Authenticated & exported Plain-Text LLM Handoff ledger (${res.filename})!`;
        showToast(successMsg);
        if (onExportSuccess) {
          onExportSuccess(res.filename, res.ledgerString, state);
        }
        onClose();
        return;
      }

      const res = await verifyMasterPasswordAndExportFullVaultPlainText(
        state,
        cleanPw
      );

      if (!res.success || !res.jsonString) {
        recordAuthFailure();
        const msg =
          res.error ||
          'Master Password verification failed. Plain-text export aborted.';
        setErrorBanner(msg);
        showToast(msg, true);
        return;
      }

      resetAuthBackoff();
      const successMsg = `Authenticated & exported full plain-text LLM database (${res.filename})!`;
      showToast(successMsg);
      if (onExportSuccess) {
        onExportSuccess(res.filename, res.jsonString, state);
      }
      onClose();
    } catch (err: any) {
      recordAuthFailure();
      const msg =
        err?.message ||
        'Master Password verification failed. Plain-text export aborted.';
      setErrorBanner(msg);
      showToast(msg, true);
    } finally {
      zeroizeVaultBytes(pwBytes);
      setIsDecrypting(false);
    }
  };

  const modalNode = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={
        isCsv
          ? 'Internal CSV Export'
          : isLlmText
          ? 'Export LLM Plain-Text Ledger'
          : 'Export Plain-Text JSON'
      }
      data-testid="full-vault-plaintext-auth-modal"
      data-portaled-body="true"
      data-modal-layer="elevated"
      className="fixed inset-0 z-[145] bg-[#030806]/92 qvault-frosted-modal-backdrop overflow-y-auto overscroll-contain flex items-start sm:items-center justify-center p-4 pt-8 sm:pt-4 pb-8"
      onClick={handleSafeClose}
    >
      <form
        autoComplete="off"
        data-lpignore="true"
        data-1p-ignore="true"
        data-bwignore="true"
        data-form-type="other"
        onSubmit={handleConfirmAuthenticatedExport}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[calc(100dvh-2.5rem)] overflow-hidden flex flex-col rounded-2xl volumetric-liquid-glass-chamber architectural-sharp-edge border border-[#dceee8]/24 bg-[#030806] shadow-2xl"
      >
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y p-5 sm:p-6 space-y-4">
        {/* Clean Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-emerald-950/70 border border-[#a9f2d5]/40 flex items-center justify-center text-[#a9f2d5] shrink-0">
              <EmeraldGlassPlainTextExportSvg className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[#e6fff5] tracking-tight truncate">
                {isCsv
                  ? 'Internal CSV Export'
                  : isLlmText
                  ? 'Export LLM Plain-Text (.TXT)'
                  : 'Export Plain-Text (.JSON)'}
              </h3>
              <div className="text-[11px] font-mono text-[#a9f2d5]/85 truncate">
                {isCsv
                  ? 'Select spreadsheet scope & enter Master Password'
                  : 'Enter Master Password · Buffer scrubbed on dispatch'}
              </div>
            </div>
          </div>

          <button
            type="button"
            data-testid="close-full-vault-plaintext-auth-modal-btn"
            aria-label="Close Plain-Text Export gate"
            onClick={handleSafeClose}
            className="w-10 h-10 p-0 inline-flex items-center justify-center leading-none rounded-lg text-[#d8f8ea]/80 hover:text-[#e6fff5] hover:bg-white/10 transition cursor-pointer shrink-0"
          >
            <X size={16} className="block m-auto" />
          </button>
        </div>

        {/* Clean Format Selector for Vault Plain-Text Export (LLM Plain-Text .txt vs Plain-Text .json) */}
        {!isCsv && (
          <div
            data-testid="plaintext-export-format-selector"
            className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#04100b] border border-[#dceee8]/20"
          >
            <button
              type="button"
              data-testid="plaintext-export-format-llm-txt-btn"
              data-active={isLlmText ? 'true' : 'false'}
              onClick={() => setSelectedVaultFormat('llm_text')}
              className={`min-h-[40px] py-2 px-3 rounded-lg text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                isLlmText
                  ? 'bg-[#a9f2d5] text-[#032419]'
                  : 'text-[#d8f8ea]/85 hover:text-white hover:bg-white/5'
              }`}
            >
              LLM Plain Text (.txt)
            </button>
            <button
              type="button"
              data-testid="plaintext-export-format-json-btn"
              data-active={!isLlmText ? 'true' : 'false'}
              onClick={() => setSelectedVaultFormat('json')}
              className={`min-h-[40px] py-2 px-3 rounded-lg text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                !isLlmText
                  ? 'bg-[#a9f2d5] text-[#032419]'
                  : 'text-[#d8f8ea]/85 hover:text-white hover:bg-white/5'
              }`}
            >
              Plain-Text JSON (.json)
            </button>
          </div>
        )}

        {/* Section-Specific Internal CSV Scope Selector */}
        {isCsv && (
          <div
            data-testid="csv-export-scope-selector"
            className="space-y-1.5"
          >
            <div className="grid grid-cols-1 gap-1.5">
              {CSV_EXPORT_SCOPE_OPTIONS.map((opt) => {
                const active = selectedCsvScope === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`csv-scope-option-${opt.id}`}
                    data-active={active ? 'true' : 'false'}
                    onClick={() => setSelectedCsvScope(opt.id)}
                    className={`w-full text-left px-3 py-2.5 rounded-lg border text-xs transition cursor-pointer ${
                      active
                        ? 'bg-[#a9f2d5] border-[#a9f2d5] text-[#032419] font-bold'
                        : 'bg-[#04100b]/85 border-[#dceee8]/22 text-[#d8f8ea] hover:border-[#a9f2d5]/45'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span>{opt.label}</span>
                      {active && (
                        <span className="text-[10px] font-mono uppercase text-[#032419]/85">
                          Selected
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {errorBanner && (
          <div
            data-testid="full-vault-plaintext-auth-error"
            className="p-2.5 rounded-xl bg-rose-950/60 border border-rose-500/45 text-xs text-rose-200 font-medium flex items-start gap-2"
          >
            <AlertTriangle size={14} className="text-rose-300 shrink-0 mt-0.5" />
            <span>{errorBanner}</span>
          </div>
        )}

        {/* High-Contrast Password Input + 44x44px Inline Eye Toggle */}
        <div className="space-y-1.5">
          <label
            htmlFor="full-vault-plaintext-master-password-input"
            className="block text-[11px] font-semibold text-[#d8f8ea]/90"
          >
            Vault Master Password
          </label>
          <div className="relative flex items-center w-full">
            <input
              ref={masterPasswordInputRef}
              id="full-vault-plaintext-master-password-input"
              data-testid="full-vault-plaintext-master-password-input"
              aria-label="Password"
              type="text"
              data-masked={showPassword ? 'false' : 'true'}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              data-lpignore="true"
              data-1p-ignore="true"
              data-bwignore="true"
              data-form-type="other"
              aria-autocomplete="none"
              defaultValue=""
              placeholder="Password"
              disabled={isDecrypting}
              className="qvault-masked-secret-input w-full min-h-[46px] bg-[#020604] border border-[#a9f2d5]/45 focus:border-[#a9f2d5] rounded-xl pl-3.5 pr-12 py-2.5 text-sm text-[#e6fff5] placeholder:text-[#d8f8ea]/40 font-mono focus:outline-none"
            />
            <button
              type="button"
              data-testid="full-vault-plaintext-password-eye-toggle"
              aria-label={
                showPassword ? 'Hide Master Password' : 'Show Master Password'
              }
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setShowPassword((prev) => !prev)}
              className="password-eye-toggle-btn min-w-[40px] min-h-[40px] text-[#a9f2d5] hover:text-[#e6fff5] rounded-lg transition-colors cursor-pointer"
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>
        </div>

        {/* Action Buttons */}
        <div
          data-modal-footer-bar="true"
          className="shrink-0 qvault-geometric-action-bar flex items-center gap-2.5"
        >
          <button
            type="button"
            data-testid="cancel-full-vault-plaintext-export-btn"
            onClick={handleSafeClose}
            disabled={isDecrypting}
            className="flex-1 min-h-[44px] qvault-obsidian-ghost-cancel-btn text-xs"
          >
            Cancel
          </button>

          <button
            type="submit"
            data-testid="confirm-full-vault-plaintext-export-btn"
            disabled={isDecrypting}
            className="flex-[1.45] min-h-[44px] qvault-emerald-liquid-cta-btn text-xs"
          >
            <ShieldCheck size={14} className="shrink-0" />
            <span className="whitespace-nowrap">
              {isDecrypting
                ? 'Exporting...'
                : isCsv
                ? 'Export CSV'
                : isLlmText
                ? 'Export LLM .TXT'
                : 'Export JSON'}
            </span>
            <EmeraldGlassChevron direction="right" className="w-3 h-3 shrink-0" />
          </button>
        </div>
      </form>
    </div>
  );

  return typeof document !== 'undefined' && document.body
    ? createPortal(modalNode, document.body)
    : modalNode;
};
