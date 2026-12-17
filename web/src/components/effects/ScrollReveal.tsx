import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export function ScrollReveal({
  children,
  className = '',
  delayMs = 0,
  initialVisible = false,
}: {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
  initialVisible?: boolean;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState<boolean>(initialVisible);

  useIsomorphicLayoutEffect(() => {
    if (visible) return;
    const el = ref.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    const vh = window.innerHeight || 800;
    if (rect.top < vh + 180) {
      setVisible(true);
      return;
    }

    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.boundingClientRect.top < window.innerHeight + 180) {
            setVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      {
        threshold: 0,
        rootMargin: '220px 0px 180px 0px',
      }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [visible]);

  const visibilityClass = visible
    ? 'opacity-100 translate-y-0'
    : 'opacity-0 translate-y-3';

  return (
    <div
      ref={ref}
      data-scroll-state={visible ? 'visible' : 'below'}
      style={delayMs > 0 && visible ? { transitionDelay: `${delayMs}ms` } : undefined}
      className={`transition-[opacity,transform] duration-300 ease-out motion-reduce:opacity-100 motion-reduce:translate-y-0 motion-reduce:transition-none ${visibilityClass} ${className}`}
    >
      {children}
    </div>
  );
}
