import { useEffect, useRef, useState } from 'react';

/**
 * Lightweight ResizeObserver-backed container width hook.
 * Tracks live container width across desktop window resizes and sidebar
 * collapse/expand (224px <-> 68px) with rAF throttling and zero forced sync layout.
 */
export function useContainerWidth<T extends HTMLElement = HTMLDivElement>(
  fallbackWidthPx: number = 360
): {
  ref: React.RefObject<T | null>;
  width: number;
} {
  const ref = useRef<T | null>(null);
  const [width, setWidth] = useState<number>(fallbackWidthPx);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window === 'undefined') return;

    let rafId: number | null = null;
    const measure = () => {
      rafId = null;
      const node = ref.current;
      if (!node) return;
      const next = Math.round(node.getBoundingClientRect().width);
      if (next > 0) {
        setWidth((prev) => (Math.abs(prev - next) >= 2 ? next : prev));
      }
    };

    const scheduleMeasure = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(measure);
    };

    // Initial passive measurement
    scheduleMeasure();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) {
          scheduleMeasure();
          return;
        }
        const next = Math.round(entry.contentRect.width);
        if (next > 0) {
          if (rafId !== null) {
            window.cancelAnimationFrame(rafId);
            rafId = null;
          }
          rafId = window.requestAnimationFrame(() => {
            rafId = null;
            setWidth((prev) => (Math.abs(prev - next) >= 2 ? next : prev));
          });
        }
      });
      ro.observe(el);
    }

    window.addEventListener('resize', scheduleMeasure, { passive: true });
    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      ro?.disconnect();
      window.removeEventListener('resize', scheduleMeasure);
    };
  }, []);

  return { ref, width };
}
