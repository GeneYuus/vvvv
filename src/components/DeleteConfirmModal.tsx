import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useAnimatedModalLifecycle } from '../utils/fluentSizing.ts';
import { useRegisterWorkspaceModal } from '../utils/modalCoordinator.ts';
import { AlertTriangle } from 'lucide-react';

interface DeleteConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description: string;
  isLogDelete?: boolean;
  onConfirm: (refundStock: boolean) => void;
}

export const DeleteConfirmModal: React.FC<DeleteConfirmModalProps> = ({
  isOpen,
  onClose,
  title,
  description,
  isLogDelete = false,
  onConfirm,
}) => {
  const [refundStock, setRefundStock] = useState(true);

  useRegisterWorkspaceModal(isOpen);

  const { shouldRender, isClosing, requestClose } = useAnimatedModalLifecycle(
    isOpen,
    onClose,
    180
  );

  if (!shouldRender) return null;

  return createPortal(
    <div
      onClick={requestClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      data-modal-layer="elevated"
      className={`fixed inset-0 bg-[#030806] qvault-frosted-modal-backdrop z-[145] flex items-center justify-center p-3 sm:p-4 ${
        isClosing ? 'animate-fluentBackdropExit' : 'animate-fadeIn'
      }`}
    >
      <div
        className={`fluent-dialog-surface faceted-modal-surface border border-[#93000a]/75 w-full max-w-sm max-h-[90dvh] overflow-hidden flex flex-col ${
          isClosing ? 'animate-fluentDialogExit' : 'animate-tgModal'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y p-5 sm:p-6">
          <div className="flex items-center gap-2.5 mb-3">
            <AlertTriangle size={18} className="text-[#ffb4ab] shrink-0" />
            <h3 className="text-base font-bold text-[#ffb4ab]">{title}</h3>
          </div>

          <p className="text-xs text-[#d8f8ea]/85 leading-relaxed">{description}</p>

          {isLogDelete && (
            <div className="flex items-center gap-2 mt-4 py-2.5 border-y border-[#dceee8]/16">
              <input
                type="checkbox"
                id="refund-check"
                checked={refundStock}
                onChange={(e) => setRefundStock(e.target.checked)}
                className="w-4 h-4 accent-[#a9f2d5] rounded cursor-pointer"
              />
              <label htmlFor="refund-check" className="text-xs text-[#e6fff5] cursor-pointer">
                Return dose to stock
              </label>
            </div>
          )}
        </div>

        <div
          data-modal-footer-bar="true"
          className="shrink-0 qvault-geometric-action-bar flex items-center justify-end gap-2.5"
        >
          <button
            type="button"
            onClick={requestClose}
            className="qvault-obsidian-ghost-cancel-btn text-xs"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm(refundStock);
              requestClose();
            }}
            className="qvault-crimson-liquid-danger-btn text-xs"
          >
            Delete
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

