import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface InteractiveMarqueeProps {
  children: React.ReactNode;
  speed?: number;
  ariaLabel?: string;
  className?: string;
}

export function InteractiveMarquee({
  children,
  speed = 36,
  ariaLabel = 'Interactive slider',
  className = '',
}: InteractiveMarqueeProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const loopPeriodRef = useRef(0);
  const posRef = useRef(0);
  const pausedUntilRef = useRef(0);
  const isHoveredRef = useRef(false);
  const isTouchingRef = useRef(false);
  const isDraggingRef = useRef(false);
  const isVisibleRef = useRef(true);
  const didDragRef = useRef(false);
  const dragStartXRef = useRef(0);
  const dragStartScrollRef = useRef(0);
  const lastWrittenScrollRef = useRef<number | null>(null);
  const [dragging, setDragging] = useState(false);

  const setProgrammaticScroll = (el: HTMLDivElement, left: number) => {
    lastWrittenScrollRef.current = left;
    el.scrollLeft = left;
  };

  useEffect(() => {
    const el = scrollerRef.current;
    const track = trackRef.current;
    if (!el || !track) return;

    const updateLoopPeriod = () => {
      const gap = parseFloat(window.getComputedStyle(track).columnGap || '20') || 20;
      loopPeriodRef.current = Math.max(0, (track.scrollWidth + gap) / 2);
    };
    updateLoopPeriod();

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(updateLoopPeriod);
      resizeObserver.observe(track);
      resizeObserver.observe(el);
    }

    let intersectionObserver: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            isVisibleRef.current = entry.isIntersecting;
          }
        },
        { rootMargin: '120px 0px' }
      );
      intersectionObserver.observe(el);
    }

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) {
      return () => {
        resizeObserver?.disconnect();
        intersectionObserver?.disconnect();
      };
    }

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      const period = loopPeriodRef.current;
      if (
        isVisibleRef.current &&
        !document.hidden &&
        period > 0 &&
        !isTouchingRef.current &&
        !isDraggingRef.current &&
        !isHoveredRef.current &&
        now >= pausedUntilRef.current
      ) {
        let next = posRef.current + speed * dt;
        if (next >= period) {
          next -= period;
        }
        posRef.current = next;
        setProgrammaticScroll(el, next);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
    };
  }, [speed]);

  const pauseAutoBriefly = (ms = 1800) => {
    pausedUntilRef.current = performance.now() + ms;
  };

  const handleScroll = () => {
    const el = scrollerRef.current;
    if (!el) return;
    const current = el.scrollLeft;

    if (
      lastWrittenScrollRef.current !== null &&
      Math.abs(current - lastWrittenScrollRef.current) <= 2
    ) {
      return;
    }

    lastWrittenScrollRef.current = null;
    let nextPos = current;
    const period = loopPeriodRef.current;

    if (period > 0 && !isTouchingRef.current && !isDraggingRef.current) {
      if (nextPos >= period) {
        nextPos -= period;
        setProgrammaticScroll(el, nextPos);
      }
    }

    posRef.current = nextPos;
    pauseAutoBriefly(2000);
  };

  const handleTouchStart = () => {
    isTouchingRef.current = true;
    const el = scrollerRef.current;
    if (el) posRef.current = el.scrollLeft;
    pauseAutoBriefly(3000);
  };

  const handleTouchEnd = () => {
    isTouchingRef.current = false;
    pauseAutoBriefly(2200);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const el = scrollerRef.current;
    if (!el) return;

    isDraggingRef.current = true;
    didDragRef.current = false;
    setDragging(true);
    dragStartXRef.current = e.clientX;
    dragStartScrollRef.current = el.scrollLeft;
    posRef.current = el.scrollLeft;
    pauseAutoBriefly(2000);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    const el = scrollerRef.current;
    if (!el) return;

    const deltaX = e.clientX - dragStartXRef.current;
    if (Math.abs(deltaX) > 6) {
      didDragRef.current = true;
    }

    const period = loopPeriodRef.current;
    let nextScroll = dragStartScrollRef.current - deltaX;

    if (period > 0) {
      while (nextScroll < 0) nextScroll += period;
      while (nextScroll >= period) nextScroll -= period;
    }

    setProgrammaticScroll(el, nextScroll);
    posRef.current = nextScroll;
  };

  const endDrag = () => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    setDragging(false);
    pauseAutoBriefly(1600);
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (didDragRef.current) {
      e.preventDefault();
      e.stopPropagation();
      didDragRef.current = false;
    }
  };

  const nudgeScroll = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;

    pauseAutoBriefly(2000);
    const period = loopPeriodRef.current || el.scrollWidth / 2;
    const step = Math.min(340, Math.max(220, el.clientWidth * 0.45));
    let target = el.scrollLeft + direction * step;

    if (period > 0) {
      if (target < 0) {
        target += period;
        setProgrammaticScroll(el, el.scrollLeft + period);
      } else if (target >= period) {
        const overflow = el.scrollLeft - period;
        if (overflow >= 0) {
          setProgrammaticScroll(el, overflow);
          target = overflow + step;
        }
      }
    }

    el.scrollTo({ left: target, behavior: 'smooth' });
  };

  return (
    <div
      className={`relative group/slider ${className}`}
      onMouseEnter={() => {
        isHoveredRef.current = true;
      }}
      onMouseLeave={() => {
        isHoveredRef.current = false;
        endDrag();
      }}
    >
      <button
        type="button"
        aria-label={`Scroll ${ariaLabel} left`}
        onClick={() => nudgeScroll(-1)}
        className="hidden sm:flex absolute left-1.5 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-[#060814]/85 hover:bg-purple-600/80 border border-purple-300/40 text-white items-center justify-center backdrop-blur-md shadow-[0_0_20px_rgba(0,0,0,0.8)] opacity-75 group-hover/slider:opacity-100 transition-all cursor-pointer"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>

      <button
        type="button"
        aria-label={`Scroll ${ariaLabel} right`}
        onClick={() => nudgeScroll(1)}
        className="hidden sm:flex absolute right-1.5 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-[#060814]/85 hover:bg-purple-600/80 border border-purple-300/40 text-white items-center justify-center backdrop-blur-md shadow-[0_0_20px_rgba(0,0,0,0.8)] opacity-75 group-hover/slider:opacity-100 transition-all cursor-pointer"
      >
        <ChevronRight className="w-4 h-4" />
      </button>

      <div
        ref={scrollerRef}
        role="region"
        aria-label={ariaLabel}
        tabIndex={0}
        onScroll={handleScroll}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onClickCapture={handleClickCapture}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') {
            e.preventDefault();
            nudgeScroll(-1);
          } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            nudgeScroll(1);
          }
        }}
        style={{ WebkitOverflowScrolling: 'touch' }}
        className={`marquee-wrapper overflow-x-auto overscroll-x-contain no-scrollbar py-3 px-2 sm:px-12 touch-pan-x select-none focus:outline-none ${
          dragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        <div ref={trackRef} className="flex w-max gap-5">
          {children}
        </div>
      </div>
    </div>
  );
}
