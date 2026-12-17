import React, { useEffect, useRef, useState } from 'react';

interface ParsedStat {
  prefix: string;
  target: number;
  suffix: string;
  useCommas: boolean;
  decimals: number;
}

function parseStatValue(raw: string): ParsedStat | null {
  const match = /^([^\d.-]*)(\d[\d,]*(?:\.\d+)?)(.*)$/.exec((raw || '').trim());
  if (!match) return null;
  const numStr = match[2];
  const numeric = Number(numStr.replace(/,/g, ''));
  if (!Number.isFinite(numeric)) return null;
  const dotIdx = numStr.indexOf('.');
  return {
    prefix: match[1] || '',
    target: numeric,
    suffix: match[3] || '',
    useCommas: numStr.includes(','),
    decimals: dotIdx >= 0 ? numStr.length - dotIdx - 1 : 0,
  };
}

function formatStatNumber(val: number, parsed: ParsedStat): string {
  const fixed = val.toFixed(parsed.decimals);
  if (!parsed.useCommas) {
    return `${parsed.prefix}${fixed}${parsed.suffix}`;
  }
  const [intPart, decPart] = fixed.split('.');
  const withCommas = Number(intPart).toLocaleString('en-US');
  return `${parsed.prefix}${withCommas}${decPart ? `.${decPart}` : ''}${parsed.suffix}`;
}

/**
 * Counts up smoothly from 0 to the target stat value when scrolled into view,
 * honoring prefers-reduced-motion.
 */
export function AnimatedStatValue({
  value,
  durationMs = 950,
}: {
  value: string | number;
  durationMs?: number;
}) {
  const strValue = String(value);
  const parsed = parseStatValue(strValue);
  const elRef = useRef<HTMLSpanElement | null>(null);
  const hasAnimatedRef = useRef(false);
  const [display, setDisplay] = useState<string>(() =>
    parsed ? formatStatNumber(0, parsed) : strValue
  );

  useEffect(() => {
    const el = elRef.current;
    const targetInfo = parseStatValue(strValue);
    if (!el || !targetInfo) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      queueMicrotask(() => setDisplay(strValue));
      return;
    }

    hasAnimatedRef.current = false;
    let rafId = 0;

    const runCountUp = () => {
      cancelAnimationFrame(rafId);
      const start = performance.now();
      let lastUpdate = 0;

      const step = (now: number) => {
        const elapsed = now - start;
        const progress = Math.min(1, elapsed / durationMs);
        if (progress < 1 && now - lastUpdate < 32) {
          rafId = requestAnimationFrame(step);
          return;
        }
        lastUpdate = now;
        const eased = 1 - Math.pow(1 - progress, 3);
        const current = targetInfo.target * eased;
        setDisplay(formatStatNumber(current, targetInfo));
        if (progress < 1) {
          rafId = requestAnimationFrame(step);
        } else {
          setDisplay(strValue);
        }
      };

      rafId = requestAnimationFrame(step);
    };

    if (typeof IntersectionObserver === 'undefined') {
      runCountUp();
      return () => cancelAnimationFrame(rafId);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && !hasAnimatedRef.current) {
            hasAnimatedRef.current = true;
            runCountUp();
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.1, rootMargin: '100px 0px' }
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(rafId);
    };
  }, [strValue, durationMs]);

  return <span ref={elRef}>{parsed ? display : strValue}</span>;
}
