import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Download,
  CheckCircle2,
  FileCode2,
} from 'lucide-react';
import type { ApothecaryState } from '../types.ts';
import {
  suppressWindowBlurPrivacyVeilTemporarily,
  registerEphemeralBlobUrl,
  revokeEphemeralBlobUrl,
} from '../utils/platform.ts';
import { useAnimatedModalLifecycle } from '../utils/fluentSizing.ts';
import { useRegisterWorkspaceModal } from '../utils/modalCoordinator.ts';
import { GeometricSigilLogo } from './GeometricSigilLogo.tsx';

interface WindowsAppModalProps {
  isOpen: boolean;
  onClose: () => void;
  state?: ApothecaryState;
  showToast?: (msg: string, isError?: boolean) => void;
  onShowToast?: (msg: string, isError?: boolean) => void;
}

export const WindowsAppModal: React.FC<WindowsAppModalProps> = ({
  isOpen,
  onClose,
  showToast,
  onShowToast,
}) => {
  const [downloading, setDownloading] = useState(false);
  useRegisterWorkspaceModal(isOpen);

  const notify = (msg: string, isError?: boolean) => {
    if (showToast) showToast(msg, isError);
    else if (onShowToast) onShowToast(msg, isError);
  };

  const { shouldRender, isClosing, requestClose } = useAnimatedModalLifecycle(
    isOpen,
    onClose,
    180
  );

  if (!shouldRender) return null;

  const handleDownloadExe = async () => {
    suppressWindowBlurPrivacyVeilTemporarily(5000);
    setDownloading(true);
    const exeUrl = `/RescriptingHouse_Vault.exe?v=3.0.0&t=${Date.now()}`;
    try {
      const response = await fetch(exeUrl, { cache: 'no-store' });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const arrayBuf = await response.arrayBuffer();
      const exeBlob = new Blob([arrayBuf], {
        type: 'application/octet-stream',
      });
      const blobUrl = registerEphemeralBlobUrl(window.URL.createObjectURL(exeBlob));
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = 'RescriptingHouse_Vault.exe';
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      setTimeout(() => {
        if (document.body.contains(link)) {
          document.body.removeChild(link);
        }
        revokeEphemeralBlobUrl(blobUrl);
      }, 4000);
      notify('Downloading RescriptingHouse_Vault.exe (v3.0.0)');
    } catch {
      const link = document.createElement('a');
      link.href = exeUrl;
      link.download = 'RescriptingHouse_Vault.exe';
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      setTimeout(() => {
        if (document.body.contains(link)) {
          document.body.removeChild(link);
        }
      }, 2000);
      notify('Downloading RescriptingHouse_Vault.exe (v3.0.0)');
    } finally {
      setDownloading(false);
    }
  };

  const handleDownloadStandaloneHtml = () => {
    suppressWindowBlurPrivacyVeilTemporarily(4500);
    const htmlUrl = `/RescriptingHouse_Vault_App.html?v=3.0.0&t=${Date.now()}`;
    const link = document.createElement('a');
    link.href = htmlUrl;
    link.download = 'RescriptingHouse_Vault_App.html';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    setTimeout(() => {
      if (document.body.contains(link)) {
        document.body.removeChild(link);
      }
    }, 2000);
    notify('Downloading Standalone Desktop Bundle (.HTML · v3.0.0)');
  };

  return createPortal(
    <div
      onClick={requestClose}
      role="dialog"
      aria-modal="true"
      aria-label="Windows Desktop App"
      className={`fixed inset-0 bg-[#030806] qvault-frosted-modal-backdrop z-50 flex items-center justify-center p-3 sm:p-4 ${
        isClosing ? 'animate-fluentBackdropExit' : 'animate-fadeIn'
      }`}
    >
      <div
        data-modal-flex-shell="true"
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full max-w-lg bg-[#030806] fluent-dialog-surface faceted-modal-surface border border-[#a9f2d5]/38 rounded-3xl text-[#e6fff5] overflow-hidden flex flex-col max-h-[90dvh] ${
          isClosing ? 'animate-fluentDialogExit' : 'animate-tgModal'
        }`}
      >

        {/* Top Bar */}
        <div className="px-5 sm:px-6 py-4 bg-[#061510]/90 border-b border-[#a9f2d5]/22 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="liquid-glass-monolith faceted-card-chamfer relative w-11 h-11 overflow-hidden flex items-center justify-center shrink-0">
              <div className="liquid-specular-sweep z-10" />
              <GeometricSigilLogo className="relative z-20 w-8.5 h-8.5" idPrefix="win-geom-glass" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#e6fff5] tracking-tight">
                Windows Desktop App
              </h2>
              <p className="text-[11px] text-[#a9f2d5] font-mono">
                RescriptingHouse_Vault.exe · PE32+ 64-Bit · v3.0.0
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={requestClose}
            aria-label="Close modal"
            className="w-8 h-8 p-0 inline-flex items-center justify-center leading-none rounded-full text-[#a9f2d5]/80 hover:text-[#e6fff5] hover:bg-[#a9f2d5]/15 transition cursor-pointer"
          >
            <X size={18} className="block m-auto" />
          </button>
        </div>

        {/* Body */}
        <div
          data-modal-scroll-body="true"
          className="p-5 sm:p-6 flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y space-y-4"
        >
          {/* Primary Download Card */}
          <div className="p-5 rounded-2xl volumetric-glass-card-emerald bg-[#071711]/82 border border-[#a9f2d5]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-bold text-[#e6fff5]">
                  RescriptingHouse_Vault.exe
                </h3>
                <span className="text-[11px] font-mono text-[#a9f2d5]">
                  · v3.0.0
                </span>
              </div>
              <p className="text-xs text-[#d8f8ea]/85 leading-relaxed">
                Standalone Windows 11/10 executable with embedded WebView2 host ownership, Win32 capture shield, window-blur privacy veil, Ctrl+K primary search, and OS-menu-blocked Alt+Space Spotlight search.
              </p>
            </div>

            <button
              onClick={handleDownloadExe}
              disabled={downloading}
              className="shrink-0 qvault-emerald-liquid-cta-btn px-5 py-3 text-xs disabled:opacity-50"
            >
              <Download size={16} />
              <span>
                {downloading ? 'Preparing...' : 'Download .EXE'}
              </span>
            </button>
          </div>

          {/* Security & Architecture Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div className="p-3 rounded-xl volumetric-glass-card-emerald qvault-nested-3d-glass-card bg-[#061510]/80 border border-[#a9f2d5]/22 space-y-0.5">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#a9f2d5] font-bold block">
                Win32 Shield + Blur Veil
              </span>
              <span className="text-[#d8f8ea]/85 text-[11px] block">
                Kernel-enforced screen-capture exclusion paired with instant frosted privacy veil on focus loss.
              </span>
            </div>
            <div className="p-3 rounded-xl volumetric-glass-card-emerald qvault-nested-3d-glass-card bg-[#061510]/80 border border-[#a9f2d5]/22 space-y-0.5">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#a9f2d5] font-bold block">
                Zero Disk Logs · Direct Sync
              </span>
              <span className="text-[#d8f8ea]/85 text-[11px] block">
                RAM-only ring diagnostics and atomic File System Access writes to your .qvault.json file.
              </span>
            </div>
          </div>

          {/* Launch Instructions */}
          <div className="p-4 rounded-xl volumetric-glass-card-emerald bg-[#061510]/80 border border-[#a9f2d5]/22 space-y-2.5">
            <div className="text-xs font-bold text-[#e6fff5] flex items-center gap-1.5">
              <CheckCircle2 size={14} className="text-[#a9f2d5]" />
              <span>Quick Start</span>
            </div>
            <ol className="text-xs text-[#d8f8ea]/85 space-y-1.5 list-decimal list-inside leading-relaxed">
              <li>
                Download <code className="text-[#a9f2d5]">RescriptingHouse_Vault.exe</code> above.
              </li>
              <li>
                Double-click the executable to launch your vault.
              </li>
              <li>
                If Windows SmartScreen appears on first launch, choose{' '}
                <strong>More info → Run anyway</strong>.
              </li>
            </ol>
          </div>

          {/* Direct Offline HTML Bundle Option */}
          <div className="flex items-center justify-between gap-3 pt-1 px-1 text-[11px] text-[#a9f2d5]/75">
            <span>Single-file browser bundle</span>
            <button
              type="button"
              onClick={handleDownloadStandaloneHtml}
              className="text-[11px] font-semibold text-[#a9f2d5] hover:text-[#e6fff5] underline underline-offset-4 flex items-center gap-1 cursor-pointer"
            >
              <FileCode2 size={12} />
              <span>Download .HTML (v3.0.0)</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
