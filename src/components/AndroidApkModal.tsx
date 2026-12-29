import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Smartphone,
  Download,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { downloadAndroidApk } from '../utils/downloadApk.ts';
import { useIsAndroidApk } from '../utils/platform.ts';
import { useAnimatedModalLifecycle } from '../utils/fluentSizing.ts';
import { useRegisterWorkspaceModal } from '../utils/modalCoordinator.ts';
import { GeometricSigilLogo } from './GeometricSigilLogo.tsx';

interface AndroidApkModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AndroidApkModal: React.FC<AndroidApkModalProps> = ({ isOpen, onClose }) => {
  const isApk = useIsAndroidApk();
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  useRegisterWorkspaceModal(isOpen);

  const { shouldRender, isClosing, requestClose } = useAnimatedModalLifecycle(
    isOpen,
    onClose,
    180
  );

  if (!shouldRender) return null;

  const handleDownload = async () => {
    try {
      setDownloadError(null);
      setDownloading(true);
      await downloadAndroidApk();
    } catch (err) {
      setDownloadError(
        err instanceof Error ? err.message : 'Unable to verify and download APK binary.'
      );
    } finally {
      setTimeout(() => setDownloading(false), 1200);
    }
  };

  return createPortal(
    <div
      onClick={requestClose}
      role="dialog"
      aria-modal="true"
      aria-label="Android App"
      className={`fixed inset-0 bg-[#030806] qvault-frosted-modal-backdrop z-50 flex items-center justify-center p-3 sm:p-4 ${
        isClosing ? 'animate-fluentBackdropExit' : 'animate-fadeIn'
      }`}
    >
      <div
        data-modal-flex-shell="true"
        className={`relative bg-[#030806] fluent-dialog-surface faceted-modal-surface border border-[#a9f2d5]/38 rounded-3xl max-w-md w-full max-h-[90dvh] overflow-hidden flex flex-col text-[#e6fff5] ${
          isClosing ? 'animate-fluentDialogExit' : 'animate-tgModal'
        }`}
        onClick={(e) => e.stopPropagation()}
      >

        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-[#a9f2d5]/22 flex justify-between items-center bg-[#061510]/90 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#a9f2d5]/15 border border-[#a9f2d5]/35 flex items-center justify-center text-[#a9f2d5]">
              <Smartphone size={17} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#e6fff5] leading-tight">
                Android App
              </h2>
              <span className="text-[10px] text-[#a9f2d5] font-mono">
                rescripting-house.apk · v3.0.0 (Build 300) · Native Kotlin
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={requestClose}
            aria-label="Close dialog"
            className="w-8 h-8 p-0 inline-flex items-center justify-center leading-none text-[#a9f2d5]/80 hover:text-[#e6fff5] rounded-full hover:bg-[#a9f2d5]/15 transition cursor-pointer"
          >
            <X size={18} className="block m-auto" />
          </button>
        </div>

        {/* Content */}
        <div
          data-modal-scroll-body="true"
          className="p-5 sm:p-6 space-y-4 text-xs flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y"
        >
          {/* Hero Banner */}
          <div className="p-4 rounded-2xl volumetric-glass-card-emerald bg-[#071711]/82 border border-[#a9f2d5]/28 text-center relative overflow-hidden">
            <div className="liquid-glass-monolith faceted-card-chamfer relative w-16 h-16 overflow-hidden mx-auto flex items-center justify-center mb-2.5">
              <div className="liquid-specular-sweep z-10" />
              <GeometricSigilLogo className="relative z-20 w-12 h-12" idPrefix="apk-geom-glass" />
            </div>
            <h3
              style={{ textShadow: '0 2px 14px rgba(169, 242, 213, 0.2)' }}
              className="font-bold text-base uppercase text-[#e6fff5] tracking-[0.22em] whitespace-nowrap"
            >
              Vault
            </h3>
            <p className="text-[11px] text-[#d8f8ea]/85 mt-1 leading-relaxed">
              Native Kotlin &amp; Jetpack Compose build with 120Hz fluidity, StrongBox/TEE Keystore Quick PIN protection, zeroized CharArray secrets, and ML-KEM-1024 + AES-256-GCM parity.
            </p>
          </div>

          {/* Build Capabilities */}
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="p-3 rounded-xl volumetric-glass-card-emerald qvault-nested-3d-glass-card bg-[#061510]/80 border border-[#a9f2d5]/22 space-y-0.5">
              <span className="text-[10px] font-mono font-bold text-[#a9f2d5] uppercase block">
                StrongBox + FLAG_SECURE
              </span>
              <span className="text-[#d8f8ea]/85 block">
                Hardware-wrapped Quick PIN keys, CharArray RAM scrubbing, and OS screenshot shield.
              </span>
            </div>
            <div className="p-3 rounded-xl volumetric-glass-card-emerald qvault-nested-3d-glass-card bg-[#061510]/80 border border-[#a9f2d5]/22 space-y-0.5">
              <span className="text-[10px] font-mono font-bold text-[#a9f2d5] uppercase block">
                120Hz Native Compose
              </span>
              <span className="text-[#d8f8ea]/85 block">
                Instant touch response, single-play page transitions, and Scoped Storage SAF sync.
              </span>
            </div>
          </div>

          {isApk && (
            <div className="p-3.5 rounded-xl volumetric-glass-card-emerald bg-[#071c14]/85 border border-[#a9f2d5]/40 text-center space-y-1.5">
              <div className="w-8 h-8 rounded-full bg-[#a9f2d5]/20 text-[#a9f2d5] mx-auto flex items-center justify-center">
                <CheckCircle2 size={20} />
              </div>
              <div className="font-bold text-[#e6fff5] text-xs">
                Installed on Android
              </div>
              <p className="text-[11px] text-[#d8f8ea]/85">
                Running <strong className="text-[#a9f2d5]">Vault v3.0.0 (Build 300)</strong>.
              </p>
            </div>
          )}

          {/* Primary Download Button */}
          <button
            type="button"
            onClick={handleDownload}
            disabled={downloading}
            className="w-full qvault-emerald-liquid-cta-btn py-3.5 px-4 text-sm disabled:opacity-70"
          >
            <Download size={18} className={downloading ? 'animate-bounce' : ''} />
            <span>
              {downloading
                ? 'Downloading APK...'
                : 'Download rescripting-house.apk (v3.0.0)'}
            </span>
          </button>
          {downloadError && (
            <p className="text-[11px] text-rose-300 text-center font-mono">
              {downloadError}
            </p>
          )}

          {/* Installation Instructions */}
          <div className="space-y-2 volumetric-glass-card-emerald bg-[#061510]/80 p-4 rounded-xl border border-[#a9f2d5]/22">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#a9f2d5] block mb-1">
              Quick Install
            </span>
            <ol className="text-[11px] text-[#d8f8ea]/85 space-y-1.5 list-decimal list-inside leading-relaxed">
              <li>
                Download <strong>rescripting-house.apk</strong> above.
              </li>
              <li>
                Open <code className="text-[#e6fff5]">rescripting-house.apk</code> from Downloads to install or update in place.
              </li>
              <li>
                Unlock or bind your <code className="text-[#e6fff5]">.qvault.json</code> file via Android Storage.
              </li>
            </ol>
          </div>

          <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-950/30 border border-amber-500/30 text-[11px] text-amber-200/90 leading-relaxed">
            <AlertCircle size={15} className="shrink-0 text-amber-400 mt-0.5" />
            <div>
              <strong className="text-[#e6fff5]">In-Place Upgrade:</strong> Updates cleanly over prior installs without modifying your encrypted vault file.
            </div>
          </div>
        </div>

        {/* Footer */}
        <div
          data-modal-footer-bar="true"
          className="shrink-0 qvault-geometric-action-bar flex justify-end"
        >
          <button
            type="button"
            onClick={requestClose}
            className="qvault-obsidian-ghost-cancel-btn text-xs"
          >
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
