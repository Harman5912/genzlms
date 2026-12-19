import React, { useEffect, useRef, useState } from 'react';
import { PPTXViewer } from 'pptxviewjs';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { ProtectedSurface } from '../security/ContentProtection';
import { Button } from '../ui/Primitives';

export function PptxViewer({
  src,
  fileName,
}: {
  src: string;
  fileName: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewerRef = useRef<PPTXViewer | null>(null);

  const [slideCount, setSlideCount] = useState(0);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [rendering, setRendering] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);

  // Load the .pptx file into PptxViewJS once per src
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setSlideCount(0);
    setCurrentIdx(0);

    if (viewerRef.current) {
      viewerRef.current.destroy();
      viewerRef.current = null;
    }

    fetch(src)
      .then(async (res) => {
        if (!res.ok) throw new Error(`Failed to load presentation (${res.status})`);
        return res.arrayBuffer();
      })
      .then(async (arrayBuffer) => {
        if (cancelled) return;
        const viewer = new PPTXViewer({
          canvas: canvasRef.current,
          backgroundColor: '#ffffff',
          slideSizeMode: 'fit',
          enableThumbnails: false,
        });
        await viewer.loadFile(arrayBuffer);
        if (cancelled) {
          viewer.destroy();
          return;
        }
        const count = viewer.getSlideCount();
        if (count === 0) {
          viewer.destroy();
          setError('No slides found in this presentation file.');
          setLoading(false);
          return;
        }
        viewerRef.current = viewer;
        setSlideCount(count);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          const isLegacyPpt = /\.ppt$/i.test(fileName) && !/\.pptx$/i.test(fileName);
          setError(
            isLegacyPpt
              ? 'Legacy binary .ppt format cannot be rendered directly in the browser. Please re-save/upload as .pptx for exact slide viewing.'
              : err instanceof Error
                ? err.message
                : 'Unable to render presentation.'
          );
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
      if (viewerRef.current) {
        viewerRef.current.destroy();
        viewerRef.current = null;
      }
    };
  }, [src, fileName]);

  // Render the active slide onto the HTML5 canvas whenever slide index or expanded mode changes
  useEffect(() => {
    const viewer = viewerRef.current;
    const canvas = canvasRef.current;
    if (!viewer || !canvas || slideCount === 0 || loading) return;

    let cancelled = false;
    setRendering(true);
    viewer.setCanvas(canvas);
    viewer
      .renderSlide(currentIdx, canvas, { quality: 'high' })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to render slide.');
        }
      })
      .finally(() => {
        if (!cancelled) setRendering(false);
      });

    return () => {
      cancelled = true;
    };
  }, [currentIdx, slideCount, loading, expanded]);

  // Keyboard navigation
  useEffect(() => {
    if (slideCount === 0) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        setCurrentIdx((i) => Math.min(slideCount - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setCurrentIdx((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [slideCount]);

  if (error) {
    return (
      <div className="flex aspect-video w-full flex-col items-center justify-center rounded-2xl border border-amber-400/30 bg-[#080c1f] p-6 text-center">
        <AlertCircle className="h-8 w-8 text-amber-400" />
        <p className="mt-2 text-sm font-semibold text-[#F8F7FB]">Presentation preview unavailable</p>
        <p className="mt-1 max-w-md text-xs text-[#F1EEF8]/70">{error}</p>
      </div>
    );
  }

  return (
    <div
      className={`space-y-3 ${
        expanded
          ? 'fixed inset-4 z-[9990] flex flex-col rounded-2xl border border-[#7B42F6]/45 bg-[#050816] p-4 shadow-2xl'
          : ''
      }`}
    >
      {/* Real Pixel-Accurate PowerPoint Slide Stage */}
      <ProtectedSurface
        className={`relative flex items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-black ${
          expanded ? 'flex-1' : 'aspect-video w-full'
        }`}
      >
        <canvas
          ref={canvasRef}
          width={1280}
          height={720}
          className={`h-full w-full object-contain bg-white transition-opacity duration-150 ${
            loading ? 'opacity-0' : rendering ? 'opacity-80' : 'opacity-100'
          }`}
        />
        {loading && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#080c1f] text-center">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#1CB5FF] border-t-transparent" />
            <p className="mt-3 text-xs font-medium text-[#A98BFF]">
              Rendering PowerPoint slides...
            </p>
          </div>
        )}
      </ProtectedSurface>

      {/* Slide Controls */}
      {slideCount > 0 && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#080c1f]/90 px-3 py-2">
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Prev
              </Button>
              <Button
                type="button"
                size="sm"
                variant="cyan"
                disabled={currentIdx >= slideCount - 1}
                onClick={() => setCurrentIdx((i) => Math.min(slideCount - 1, i + 1))}
              >
                Next <ChevronRight className="h-3.5 w-3.5" />
              </Button>
              <span className="ml-2 font-mono text-xs text-[#F1EEF8]/75">
                Slide {currentIdx + 1} / {slideCount}
              </span>
            </div>

            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setExpanded((v) => !v)}
              title={expanded ? 'Exit Fullscreen' : 'Fullscreen Slides'}
            >
              {expanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </Button>
          </div>

          {slideCount > 1 && (
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {Array.from({ length: slideCount }, (_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setCurrentIdx(idx)}
                  className={`shrink-0 cursor-pointer rounded-lg border px-2.5 py-1 font-mono text-[11px] font-semibold transition ${
                    idx === currentIdx
                      ? 'border-[#1CB5FF] bg-[#1CB5FF]/20 text-[#1CB5FF]'
                      : 'border-white/10 bg-white/[0.04] text-[#F1EEF8]/65 hover:bg-white/[0.1]'
                  }`}
                >
                  {idx + 1}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default PptxViewer;
