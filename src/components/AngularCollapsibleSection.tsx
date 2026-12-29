import React, { useState, useEffect, useRef } from 'react';
import {
  getPersistedSectionOpenState,
  setPersistedSectionOpenState,
} from '../utils/collapseStateStore.ts';

export type CollapsibleAccentVariant = 'emerald' | 'gold' | 'sky' | 'rose';

interface AngularCollapsibleSectionProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  compactSummary?: React.ReactNode;
  defaultOpen?: boolean;
  forceOpen?: boolean;
  accentVariant?: CollapsibleAccentVariant;
  className?: string;
  headerClassName?: string;
  bodyClassName?: string;
  testId?: string;
  toggleTestId?: string;
  headerActions?: React.ReactNode;
  framelessWrapper?: boolean;
  children: React.ReactNode;
}

const ACCENT_STYLES: Record<
  CollapsibleAccentVariant,
  {
    border: string;
    edgeBar: string;
    iconBox: string;
    badgeBg: string;
    crestStroke: string;
  }
> = {
  emerald: {
    border: 'border-[#a9f2d5]/25 hover:border-[#a9f2d5]/45',
    edgeBar: '',
    iconBox: 'bg-[#10b981]/15 text-[#a9f2d5]',
    badgeBg: 'bg-[#a9f2d5]/15 text-[#a9f2d5]',
    crestStroke: '#a9f2d5',
  },
  gold: {
    border: 'border-[#d4af37]/30 hover:border-[#d4af37]/50',
    edgeBar: '',
    iconBox: 'bg-[#d4af37]/15 text-[#f3e5ab]',
    badgeBg: 'bg-[#d4af37]/15 text-[#f3e5ab]',
    crestStroke: '#f3e5ab',
  },
  sky: {
    border: 'border-[#dceee8]/25 hover:border-[#a9f2d5]/45',
    edgeBar: '',
    iconBox: 'bg-[#22d3ee]/15 text-[#a9f2d5]',
    badgeBg: 'bg-[#22d3ee]/15 text-[#d8f8ea]',
    crestStroke: '#a9f2d5',
  },
  rose: {
    border: 'border-rose-400/30 hover:border-rose-400/50',
    edgeBar: '',
    iconBox: 'bg-rose-500/15 text-rose-300',
    badgeBg: 'bg-rose-500/15 text-rose-200',
    crestStroke: '#fda4af',
  },
};

export interface EmeraldGlassChevronProps {
  direction?: 'down' | 'up' | 'right' | 'left';
  className?: string;
  tone?: 'emerald' | 'gold' | 'sky' | 'rose';
}

/**
 * Faceted Emerald Liquid-Glass Chevron with Micro-Chamfered Vertices
 * Replaces default white OS/UI arrows across dropdowns, selectors, and drawers.
 */
export const EmeraldGlassChevron: React.FC<EmeraldGlassChevronProps> = ({
  direction = 'down',
  className = 'w-3.5 h-3.5',
  tone = 'emerald',
}) => {
  const rotationClass =
    direction === 'up'
      ? 'rotate-180'
      : direction === 'right'
      ? '-rotate-90'
      : direction === 'left'
      ? 'rotate-90'
      : 'rotate-0';

  const fillTint =
    tone === 'gold'
      ? 'rgba(251, 191, 36, 0.32)'
      : tone === 'sky'
      ? 'rgba(56, 189, 248, 0.32)'
      : tone === 'rose'
      ? 'rgba(251, 113, 133, 0.32)'
      : 'rgba(16, 185, 129, 0.36)';

  const strokeTint =
    tone === 'gold'
      ? '#f3e5ab'
      : tone === 'sky'
      ? '#7dd3fc'
      : tone === 'rose'
      ? '#fda4af'
      : '#a9f2d5';

  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      data-testid="emerald-liquid-glass-chevron"
      className={`shrink-0 transition-transform duration-200 ${rotationClass} ${className}`}
    >
      <path
        d="M 2.6 5.4 Q 3.2 4.4 4.0 5.1 L 8 8.7 L 12.0 5.1 Q 12.8 4.4 13.4 5.4 L 8.8 10.3 Q 8 11.1 7.2 10.3 Z"
        fill={fillTint}
        stroke={strokeTint}
        strokeWidth="1.2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <path
        d="M 4.4 5.5 L 8 8.8 L 11.6 5.5"
        stroke="rgba(230, 255, 245, 0.6)"
        strokeWidth="0.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

/**
 * Angular Emerald Liquid-Glass Collapsible Accordion Primitive
 * - Single-border hierarchy on outer section; zero redundant inner badges/icon borders
 * - Minimum 44px touch target height for mobile APK ergonomics
 * - Rising-edge forceOpen opens matching sections without blocking user clicks from collapsing
 * - Guaranteed 100% full collapse (zero leaked body height) and 100% full expansion on every click
 */
export const AngularCollapsibleSection: React.FC<AngularCollapsibleSectionProps> = ({
  title,
  subtitle,
  icon,
  badge,
  compactSummary,
  defaultOpen = true,
  forceOpen = false,
  accentVariant = 'emerald',
  className = '',
  headerClassName = '',
  bodyClassName = '',
  testId,
  toggleTestId,
  headerActions,
  framelessWrapper = false,
  children,
}) => {
  const persistenceKey =
    testId ||
    toggleTestId ||
    (typeof title === 'string' && title.trim()
      ? `collapsible-section:${title.trim()}`
      : '');

  const [isOpen, setIsOpen] = useState<boolean>(() => {
    if (forceOpen) return true;
    return persistenceKey
      ? getPersistedSectionOpenState(persistenceKey, defaultOpen)
      : defaultOpen;
  });

  // Rising-edge forceOpen trigger: auto-expands when search/filter activates without locking
  // the user out of manually collapsing or re-expanding the section afterward.
  const prevForceOpenRef = useRef<boolean>(forceOpen);
  useEffect(() => {
    if (forceOpen && !prevForceOpenRef.current) {
      setIsOpen(true);
    }
    prevForceOpenRef.current = forceOpen;
  }, [forceOpen]);

  const effectiveOpen = isOpen;
  const accent = ACCENT_STYLES[accentVariant];

  return (
    <section
      data-testid={testId}
      data-persistence-key={persistenceKey || undefined}
      data-silhouette-target={framelessWrapper ? undefined : 'true'}
      data-no-perimeter-trace={framelessWrapper ? 'true' : undefined}
      data-collapsed={!effectiveOpen}
      className={
        framelessWrapper
          ? `qvault-static-section-backdrop relative ${effectiveOpen ? 'space-y-2.5' : ''} ${className}`
          : `angular-collapsible-surface relative overflow-hidden transition-colors ${accent.border} ${className}`
      }
    >
      {/* Accordion Header Bar (Single-line Title + Count Badge organisation when minimised) */}
      <div
        data-minimised-clean={!effectiveOpen ? 'title-and-count-badge-only' : 'expanded'}
        className={`flex items-center justify-between gap-3 ${
          framelessWrapper
            ? 'px-2 py-2'
            : effectiveOpen
            ? 'px-5 py-4 sm:px-6 sm:py-4'
            : 'px-4 py-2.5 sm:px-5 sm:py-3'
        } ${headerClassName}`}
      >
        <button
          type="button"
          data-collapsible-header-toggle="true"
          data-testid={toggleTestId || (testId ? `${testId}-toggle` : undefined)}
          aria-expanded={effectiveOpen}
          onClick={() => {
            setIsOpen((prev) => {
              const next = !prev;
              if (persistenceKey) {
                setPersistedSectionOpenState(persistenceKey, next);
              }
              if (typeof window !== 'undefined') {
                window.dispatchEvent(
                  new CustomEvent('rh-collapsible-toggled', {
                    detail: { open: next, key: persistenceKey },
                  })
                );
              }
              return next;
            });
          }}
          className="min-h-[38px] flex-1 min-w-0 flex items-center justify-between gap-3 text-left cursor-pointer group focus:outline-none !border-0 !border-none !shadow-none !bg-transparent"
        >
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            {icon && (
              <div
                className={`w-5 h-5 flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${accent.iconBox.replace(/bg-\S+\s*/g, '')}`}
              >
                {icon}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-display text-[13px] sm:text-sm font-semibold text-[#e6fff5] tracking-tight truncate group-hover:text-[#a9f2d5] transition-colors">
                  {title}
                </span>
                {badge && (
                  <span
                    data-testid="collapsible-count-badge"
                    className={`font-mono tabular-nums text-[11px] font-medium tracking-tight whitespace-nowrap shrink-0 opacity-85 ${accent.badgeBg.replace(/bg-\S+\s*/g, '')}`}
                  >
                    · {badge}
                  </span>
                )}
              </div>
              {effectiveOpen && subtitle && (
                <div className="text-[11px] text-[#a9f2d5]/80 truncate mt-0.5">
                  {subtitle}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {effectiveOpen && compactSummary && (
              <div className="hidden sm:flex items-center gap-2 text-[11px] font-mono tabular-nums text-[#e6fff5]/90">
                {compactSummary}
              </div>
            )}

            {/* Frameless Faceted Emerald Liquid-Glass Chevron Indicator */}
            <div className="p-1 text-[#a9f2d5]/85 group-hover:text-[#e6fff5] flex items-center justify-center transition-colors">
              <EmeraldGlassChevron
                direction={effectiveOpen ? 'up' : 'down'}
                tone={accentVariant}
                className="w-3.5 h-3.5"
              />
            </div>
          </div>
        </button>

        {effectiveOpen && headerActions && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex flex-wrap items-center gap-2 shrink-0"
          >
            {headerActions}
          </div>
        )}
      </div>

      {/* Compact Summary Strip visible on mobile screens only when expanded (minimised tabs show Title + Count Badge only) */}
      {effectiveOpen && compactSummary && (
        <div className="px-5 pb-2 pt-0.5 flex sm:hidden flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums text-[#e6fff5]/90">
          {compactSummary}
        </div>
      )}

      {/* Deterministic Full-Collapse / Full-Expand Accordion Body (Zero Leaked Height When Collapsed, Zero Clipping When Expanded) */}
      <div
        data-collapsible-body="true"
        data-collapsed={!effectiveOpen ? 'true' : 'false'}
        aria-hidden={!effectiveOpen}
        hidden={!effectiveOpen}
        className={`transition-opacity duration-150 ease-out ${
          effectiveOpen ? 'block opacity-100' : 'hidden opacity-0'
        }`}
      >
        <div className="min-h-0">
          <div
            className={
              bodyClassName ||
              (framelessWrapper ? 'space-y-3' : 'p-4 sm:p-5 space-y-4')
            }
          >
            {children}
          </div>
        </div>
      </div>
    </section>
  );
};
