import React, { useEffect, useRef, useMemo } from 'react';
import {
  computeDynamicNoteMetrics,
  getEffectiveFluentDpiScale,
  type NoteContainerVariant,
  type DynamicNoteMetrics,
} from '../utils/fluentSizing.ts';

interface AutoFitNoteTextProps {
  text?: string | null;
  fallbackText?: string;
  variant?: NoteContainerVariant;
  className?: string;
  maxHeightPx?: number;
  showMetricsBadge?: boolean;
  showAuditBadge?: boolean;
  prefixNode?: React.ReactNode;
  italicQuote?: boolean;
  onMetricsChange?: (metrics: DynamicNoteMetrics) => void;
  onMetricsComputed?: (metrics: DynamicNoteMetrics) => void;
}

/**
 * Dynamically resizes note text inside cards, detail views, and customer profiles
 * using ResizeObserver + character-density and scrollHeight fitting so the text
 * is always readable yet fits its container cleanly across all DPI scales.
 */
export const AutoFitNoteText: React.FC<AutoFitNoteTextProps> = React.memo(({
  text,
  fallbackText = '',
  variant = 'card',
  className = '',
  maxHeightPx,
  showMetricsBadge: _showMetricsBadge = false,
  showAuditBadge: _showAuditBadge = false,
  prefixNode,
  italicQuote = false,
  onMetricsChange,
  onMetricsComputed,
}) => {
  const effectiveScale = useMemo(() => getEffectiveFluentDpiScale(), []);
  const defaultWidth =
    variant === 'detail' || variant === 'editor'
      ? 520
      : variant === 'catalog-row'
      ? 440
      : 320;

  const displayString = useMemo(() => {
    const clean = (text || '')
      .replace(/\\n/g, '\n')
      .replace(/\r\n/g, '\n')
      .trim();
    if (!clean) return fallbackText;
    return italicQuote ? `"${clean}"` : clean;
  }, [text, fallbackText, italicQuote]);

  const baseMetrics = useMemo(
    () =>
      computeDynamicNoteMetrics(
        displayString,
        defaultWidth,
        variant,
        effectiveScale
      ),
    [displayString, defaultWidth, variant, effectiveScale]
  );

  const resolvedMaxHeightPx = useMemo(() => {
    if (!maxHeightPx) return undefined;
    const dampedScale = 1 + (effectiveScale - 1) * 0.45;
    return Math.round(maxHeightPx * dampedScale);
  }, [maxHeightPx, effectiveScale]);

  const finalFontSizePx = baseMetrics.fontSizePx;

  useEffect(() => {
    if (!onMetricsChange && !onMetricsComputed) return;
    const resolved = {
      ...baseMetrics,
      fontSizePx: finalFontSizePx,
    };
    if (onMetricsChange) onMetricsChange(resolved);
    if (onMetricsComputed) onMetricsComputed(resolved);
  }, [baseMetrics, finalFontSizePx, onMetricsChange, onMetricsComputed]);

  if (!displayString) return null;

  return (
    <div
      data-autofit-note="true"
      className={`relative w-full min-w-0 max-w-full overflow-x-hidden ${className}`}
      style={
        resolvedMaxHeightPx
          ? {
              maxHeight: `${resolvedMaxHeightPx}px`,
              overflowY: 'hidden',
            }
          : undefined
      }
    >
      <p
        style={{
          fontSize: `${finalFontSizePx}px`,
          lineHeight: baseMetrics.lineHeight,
          letterSpacing: `${baseMetrics.letterSpacingEm}em`,
          whiteSpace: 'pre-wrap',
          overflowWrap: 'anywhere',
          wordBreak: 'break-word',
        }}
        className={`fluent-dynamic-note-text whitespace-pre-wrap ${italicQuote ? 'italic' : ''}`}
      >
        {prefixNode && (
          <span className="inline-flex items-center mr-1.5 align-middle">
            {prefixNode}
          </span>
        )}
        <span className="whitespace-pre-wrap">{displayString}</span>
      </p>
    </div>
  );
});

interface AutoFitNoteTextareaProps
  extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange'> {
  value: string;
  onChange: (nextValue: string) => void;
  minRows?: number;
  maxRows?: number;
  showLiveFitIndicator?: boolean;
}

/**
 * Native Windows 11 Fluent 2 bottom-accented TextBox for notes that dynamically
 * scales both its font size and row height silently so multi-sentence notes remain
 * readable and fit without awkward scrolling or diagnostic clutter.
 */
export const AutoFitNoteTextarea: React.FC<AutoFitNoteTextareaProps> = ({
  value,
  onChange,
  minRows = 2,
  maxRows = 7,
  className = '',
  showLiveFitIndicator: _showLiveFitIndicator = false,
  ...rest
}) => {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const effectiveScale = useMemo(() => getEffectiveFluentDpiScale(), []);
  const boxWidth = 420;

  const metrics = useMemo(
    () => computeDynamicNoteMetrics(value, boxWidth, 'editor', effectiveScale),
    [value, boxWidth, effectiveScale]
  );

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const linePx = metrics.fontSizePx * metrics.lineHeight;
    const minH = Math.round(minRows * linePx + 18);
    const maxH = Math.round(maxRows * linePx + 22);
    const nextH = Math.min(maxH, Math.max(minH, el.scrollHeight + 2));
    el.style.height = `${nextH}px`;
  }, [value, metrics.fontSizePx, metrics.lineHeight, minRows, maxRows]);

  return (
    <div className="relative w-full" data-autofit-note="true">
      <textarea
        ref={textareaRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={{
          fontSize: `${metrics.fontSizePx}px`,
          lineHeight: metrics.lineHeight,
        }}
        className={`fluent-input w-full bg-[#020604] border border-[#a9f2d5]/28 rounded-[2px] px-3.5 py-2.5 text-[#e6fff5] placeholder-[#a9f2d5]/45 focus:outline-none focus:border-[#a9f2d5] transition-[border-color] duration-150 resize-y ${className}`}
        {...rest}
      />
    </div>
  );
};
