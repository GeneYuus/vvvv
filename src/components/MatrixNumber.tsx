import React, { useEffect, useRef, useCallback } from 'react';
import { detectHxCapabilities } from '../utils/kineticCrystalSweep.ts';
import { getLastScrollTimestampMs } from '../utils/glassPaneTilt.ts';
import { HxTicker } from '../lib/hx-lagless-pwa-engine.ts';

interface MatrixNumberProps {
  value: string;
  className?: string;
  durationMs?: number;
  title?: string;
  /**
   * Optional filter/view key — triggers calm Frosted Fade Shift-In on view/filter transitions.
   */
  filterKey?: string | number;
}

export const FROSTED_SHIFT_DURATION_MS = 200;
export const MATRIX_ENTRY_DURATION_MS = FROSTED_SHIFT_DURATION_MS;
export const MATRIX_HOVER_DURATION_MS = 0;
export const MATRIX_ENTRY_SETTLE_DELAY_MS = 0;
export const MATRIX_ANALOG_PRE_COLOR = '#d4e4de';
export const MATRIX_ANALOG_FLASH_COLOR = '#f2f8f6';
export const MATRIX_ANALOG_PRE_OPACITY = '0.45';
export const FROSTED_SHIFT_EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';

const MAX_CONCURRENT_FROSTED_SHIFTS = 24;
let activeFrostedShiftCount = 0;

/**
 * Legacy-compatible pure formatter kept strictly free of random character scrambling.
 * Returns the exact target numeral immediately so character advance width stays 100% locked.
 */
export function scrambleMatrixDigits(
  target: string,
  _progress?: number,
  _tickSeed?: number
): string {
  return target || '';
}

function isSuppressedViewportState(): boolean {
  if (HxTicker.isTouchScrollYielding()) return true;
  if (Date.now() - getLastScrollTimestampMs() < 300) return true;
  if (typeof document !== 'undefined' && document.documentElement) {
    const root = document.documentElement;
    if (root.classList.contains('is-touch-scrolling')) return true;
    if (root.getAttribute('data-unlock-transitioning') === 'true') return true;
    const lastScrollAttr = Number(root.getAttribute('data-last-scroll-ts') || '0');
    if (lastScrollAttr > 0 && Date.now() - lastScrollAttr < 300) return true;
  }
  return false;
}

/**
 * Width-Locked GPU-Composited Frosted Fade Shift-In Numeral Renderer (`Azeret Mono` `tabular-nums`).
 *
 * - Replaces legacy digit-scramble loops with a calm, zero-debounce, zero-ghosting
 *   Frosted Fade Shift-In (`opacity: 0.45 -> 1.0`, `translate3d(0, 3px, 0) -> 0`,
 *   brief `#d4e4de -> #f2f8f6` ice-white luminance settle over `200ms cubic-bezier(0.22, 1, 0.36, 1)`).
 * - Triggers strictly on mount, value change, and filter change (zero pointer hover triggers).
 * - Strictly suppressed during `180ms` unlock fades, active touch scrolls, hidden persistent tabs,
 *   and `prefers-reduced-motion` (instant Frame-0 static snap).
 * - Zero `backdrop-filter` animation, zero added `will-change:`, zero per-character DOM fragmentation.
 */
export const MatrixNumber: React.FC<MatrixNumberProps> = React.memo(
  ({
    value,
    className = '',
    durationMs = FROSTED_SHIFT_DURATION_MS,
    title,
    filterKey,
  }) => {
    const spanRef = useRef<HTMLSpanElement | null>(null);
    const activeCancelRef = useRef<(() => void) | null>(null);
    const latestValueRef = useRef<string>(value);
    latestValueRef.current = value;

    const stopActiveShift = useCallback(() => {
      if (activeCancelRef.current !== null) {
        activeCancelRef.current();
        activeCancelRef.current = null;
      }
    }, []);

    const triggerFrostedFadeShiftIn = useCallback(
      (requestedDurationMs: number) => {
        if (typeof window === 'undefined') return;
        const el = spanRef.current;
        const targetVal = latestValueRef.current;
        if (!el || !targetVal) return;

        stopActiveShift();

        const caps = detectHxCapabilities();
        if (
          caps.prefersReducedMotion ||
          isSuppressedViewportState() ||
          el.offsetParent === null
        ) {
          el.textContent = targetVal;
          el.setAttribute('data-matrix-animating', 'false');
          return;
        }

        // Skip off-screen numerals to preserve 120Hz compositor headroom
        if (typeof el.getBoundingClientRect === 'function') {
          const box = el.getBoundingClientRect();
          const vh = window.innerHeight || 900;
          if (box.height > 0 && (box.top > vh * 1.08 || box.bottom < -32)) {
            el.textContent = targetVal;
            el.setAttribute('data-matrix-animating', 'false');
            return;
          }
        }

        const isCompactViewport = window.innerWidth > 0 && window.innerWidth < 768;
        const maxBudget = isCompactViewport ? 12 : MAX_CONCURRENT_FROSTED_SHIFTS;
        if (activeFrostedShiftCount >= maxBudget) {
          el.textContent = targetVal;
          el.setAttribute('data-matrix-animating', 'false');
          return;
        }

        const effectiveDuration = Math.min(
          220,
          Math.max(140, Math.round(requestedDurationMs || FROSTED_SHIFT_DURATION_MS))
        );

        let released = false;
        activeFrostedShiftCount++;
        el.setAttribute('data-matrix-animating', 'true');

        const cleanup = () => {
          if (released) return;
          released = true;
          activeFrostedShiftCount = Math.max(0, activeFrostedShiftCount - 1);
          const liveEl = spanRef.current;
          if (liveEl) {
            liveEl.classList.remove('qvault-frosted-numeral-shift');
            liveEl.style.opacity = '';
            liveEl.style.transform = '';
            liveEl.style.color = '';
            liveEl.setAttribute('data-matrix-animating', 'false');
          }
        };

        if (typeof el.animate === 'function') {
          const anim = el.animate(
            [
              {
                opacity: 0.45,
                transform: 'translate3d(0, 3px, 0)',
                color: MATRIX_ANALOG_PRE_COLOR,
              },
              {
                opacity: 1,
                transform: 'translate3d(0, 0, 0)',
                color: MATRIX_ANALOG_FLASH_COLOR,
                offset: 0.68,
              },
              {
                opacity: 1,
                transform: 'translate3d(0, 0, 0)',
              },
            ],
            {
              duration: effectiveDuration,
              easing: FROSTED_SHIFT_EASING,
              fill: 'none',
            }
          );

          const onDone = () => {
            cleanup();
            if (activeCancelRef.current === cancel) {
              activeCancelRef.current = null;
            }
          };
          anim.addEventListener('finish', onDone, { once: true });
          anim.addEventListener('cancel', onDone, { once: true });

          const cancel = () => {
            try {
              anim.cancel();
            } catch {
              // ignore already-settled animation
            }
            cleanup();
          };
          activeCancelRef.current = cancel;
        } else {
          // CSS keyframe fallback for engines without Web Animations API
          el.classList.remove('qvault-frosted-numeral-shift');
          void el.offsetWidth;
          el.classList.add('qvault-frosted-numeral-shift');
          const timerId = window.setTimeout(() => {
            cleanup();
            if (activeCancelRef.current === cancel) {
              activeCancelRef.current = null;
            }
          }, effectiveDuration + 16);

          const cancel = () => {
            window.clearTimeout(timerId);
            cleanup();
          };
          activeCancelRef.current = cancel;
        }
      },
      [stopActiveShift]
    );

    // Trigger calm Frosted Fade Shift-In strictly on mount, value change, or filter change
    useEffect(() => {
      const el = spanRef.current;
      if (el) {
        el.textContent = value;
      }
      if (isSuppressedViewportState()) {
        return () => {
          stopActiveShift();
        };
      }
      triggerFrostedFadeShiftIn(durationMs);
      return () => {
        stopActiveShift();
      };
    }, [value, filterKey, durationMs, triggerFrostedFadeShiftIn, stopActiveShift]);

    return (
      <span
        ref={spanRef}
        title={title}
        data-matrix-static="true"
        data-matrix-motion="frosted-fade-shift-in"
        data-matrix-hover-enabled="false"
        data-matrix-tone="frosted-ice-white-silver-mint"
        className={`font-mono tabular-nums inline-block select-all ${className}`}
      >
        {value}
      </span>
    );
  }
);

MatrixNumber.displayName = 'MatrixNumber';
