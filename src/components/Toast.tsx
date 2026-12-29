import React from 'react';
import { CheckCircle2, AlertTriangle } from 'lucide-react';
import {
  useNavigationLayoutMode,
  type NavigationLayoutMode,
} from '../utils/platform.ts';

export interface ToastStackItem {
  id: string;
  message: string;
  isError?: boolean;
}

interface ToastProps {
  message: string;
  isError?: boolean;
  visible: boolean;
  items?: ToastStackItem[];
  navLayoutMode?: NavigationLayoutMode;
}

/**
 * Discrete, non-intrusive architectural save/status notification indicator.
 * Supports stacked, staggered non-overlapping notifications (`flex-col gap-2`)
 * so action confirmations (e.g. "Created new product...") and physical disk/snapshot
 * save confirmations stack cleanly on top of each other and never overlap.
 */
export const Toast: React.FC<ToastProps> = ({
  message,
  isError,
  visible,
  items,
  navLayoutMode,
}) => {
  const detectedMode = useNavigationLayoutMode();
  const effectiveMode = navLayoutMode || detectedMode;
  const isMobileApkLayout = effectiveMode === 'bottom-bar';

  const activeItems: ToastStackItem[] =
    items && items.length > 0
      ? items
      : visible && message
        ? [{ id: 'primary-toast', message, isError }]
        : [];

  if (activeItems.length === 0) return null;

  return (
    <div
      data-testid="vault-status-toast-stack"
      data-layout-mode={effectiveMode}
      data-notification-lane={
        isMobileApkLayout ? 'mobile-top-right' : 'desktop-bottom-right-lane-3'
      }
      className={`fixed z-50 flex flex-col items-end gap-2 pointer-events-none select-none ${
        isMobileApkLayout ? 'top-3 right-3' : 'bottom-5 right-[7.5rem]'
      }`}
    >
      {activeItems.map((item, idx) => (
        <div
          key={item.id}
          role="status"
          aria-live="polite"
          data-testid={
            idx === 0 ? 'vault-status-toast' : `vault-status-toast-${idx}`
          }
          data-layout-mode={effectiveMode}
          className={`flex items-center gap-1.5 pointer-events-none select-none animate-toastDiscreteCorner ${
            isMobileApkLayout
              ? 'max-w-[270px] px-2.5 py-1.5 rounded-[4px] text-[11px] leading-tight'
              : 'max-w-xs px-3 py-1.5 rounded-[5px] text-xs leading-snug'
          } font-medium border ${
            item.isError
              ? 'bg-[#2a0608]/95 text-[#ffb4ab] border-rose-500/45 shadow-[0_10px_24px_-8px_rgba(0,0,0,0.78)]'
              : 'bg-[#07140f]/95 text-[#e6fff5] border-[#dceee8]/28 shadow-[0_10px_24px_-8px_rgba(0,0,0,0.78)]'
          }`}
        >
          {item.isError ? (
            <AlertTriangle
              size={isMobileApkLayout ? 12 : 14}
              className="text-[#ffb4ab] shrink-0"
            />
          ) : (
            <CheckCircle2
              size={isMobileApkLayout ? 12 : 14}
              className="text-[#a9f2d5] shrink-0"
            />
          )}
          <span className="truncate">{item.message}</span>
        </div>
      ))}
    </div>
  );
};

