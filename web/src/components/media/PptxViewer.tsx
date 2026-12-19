import React, { useEffect, useState } from 'react';
import JSZip from 'jszip';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  FileText,
  Maximize2,
  Minimize2,
  Presentation,
} from 'lucide-react';
import { ProtectedSurface } from '../security/ContentProtection';
import { Button } from '../ui/Primitives';

interface ParsedSlide {
  index: number;
  title: string;
  paragraphs: string[];
  images: string[];
  tables: string[][][];
  notes: string;
}

function getElementsByLocalName(root: Document | Element, localName: string): Element[] {
  const result: Element[] = [];
  const all = root.getElementsByTagName('*');
  for (let i = 0; i < all.length; i++) {
    const el = all[i];
    if (el.localName === localName) {
      result.push(el);
    }
  }
  return result;
}

function extractParagraphsFromElement(el: Document | Element): string[] {
  const paragraphs: string[] = [];
  const pNodes = getElementsByLocalName(el, 'p');
  for (const p of pNodes) {
    const tNodes = getElementsByLocalName(p, 't');
    const text = tNodes
      .map((t) => t.textContent || '')
      .join('')
      .trim();
    if (text) paragraphs.push(text);
  }
  return paragraphs;
}

function mimeFromExt(fileName: string): string {
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  if (ext === 'png') return 'image/png';
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'gif') return 'image/gif';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'svg') return 'image/svg+xml';
  if (ext === 'bmp') return 'image/bmp';
  return 'application/octet-stream';
}

function resolveZipPath(baseDir: string, target: string): string {
  const parts = `${baseDir}/${target}`.split('/');
  const out: string[] = [];
  for (const part of parts) {
    if (!part || part === '.') continue;
    if (part === '..') out.pop();
    else out.push(part);
  }
  return out.join('/');
}

async function parsePptxBuffer(
  buffer: ArrayBuffer
): Promise<{ slides: ParsedSlide[]; objectUrls: string[] }> {
  const zip = await JSZip.loadAsync(buffer);
  const parser = new DOMParser();
  const objectUrls: string[] = [];

  // Locate slide XML files in numeric order
  const slidePaths = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => {
      const na = Number(a.match(/slide(\d+)\.xml/i)?.[1] || 0);
      const nb = Number(b.match(/slide(\d+)\.xml/i)?.[1] || 0);
      return na - nb;
    });

  const mediaUrlCache = new Map<string, string>();
  const slides: ParsedSlide[] = [];

  for (let idx = 0; idx < slidePaths.length; idx++) {
    const slidePath = slidePaths[idx];
    const slideNum = slidePath.match(/slide(\d+)\.xml/i)?.[1] || String(idx + 1);
    const xmlStr = await zip.files[slidePath].async('string');
    const doc = parser.parseFromString(xmlStr, 'application/xml');

    // Text shapes (sp)
    const textBlocks: string[] = [];
    const shapes = getElementsByLocalName(doc, 'sp');
    for (const sp of shapes) {
      const paras = extractParagraphsFromElement(sp);
      textBlocks.push(...paras);
    }

    // Tables (tbl)
    const tables: string[][][] = [];
    for (const tbl of getElementsByLocalName(doc, 'tbl')) {
      const rows: string[][] = [];
      for (const tr of getElementsByLocalName(tbl, 'tr')) {
        const cells: string[] = [];
        for (const tc of getElementsByLocalName(tr, 'tc')) {
          cells.push(extractParagraphsFromElement(tc).join(' '));
        }
        if (cells.length > 0) rows.push(cells);
      }
      if (rows.length > 0) tables.push(rows);
    }

    // Embedded images via relationship file
    const images: string[] = [];
    const relsPath = `ppt/slides/_rels/slide${slideNum}.xml.rels`;
    const relsFile = zip.files[relsPath];
    let notesPath = '';
    if (relsFile) {
      const relsXml = await relsFile.async('string');
      const relsDoc = parser.parseFromString(relsXml, 'application/xml');
      const rels = getElementsByLocalName(relsDoc, 'Relationship');
      for (const rel of rels) {
        const target = rel.getAttribute('Target') || '';
        const type = rel.getAttribute('Type') || '';
        if (!target || target.startsWith('http')) continue;
        const resolved = resolveZipPath('ppt/slides', target);
        if (type.includes('/image') && zip.files[resolved]) {
          let objUrl = mediaUrlCache.get(resolved);
          if (!objUrl) {
            const bytes = await zip.files[resolved].async('arraybuffer');
            const blob = new Blob([bytes], { type: mimeFromExt(resolved) });
            objUrl = URL.createObjectURL(blob);
            mediaUrlCache.set(resolved, objUrl);
            objectUrls.push(objUrl);
          }
          images.push(objUrl);
        } else if (type.includes('/notesSlide') && zip.files[resolved]) {
          notesPath = resolved;
        }
      }
    }

    // Speaker notes
    let notes = '';
    if (notesPath && zip.files[notesPath]) {
      const notesXml = await zip.files[notesPath].async('string');
      const notesDoc = parser.parseFromString(notesXml, 'application/xml');
      notes = extractParagraphsFromElement(notesDoc)
        .filter((line) => line !== slideNum)
        .join('\n');
    }

    const title = textBlocks[0] || `Slide ${idx + 1}`;
    const paragraphs = textBlocks.slice(1);

    slides.push({
      index: idx,
      title,
      paragraphs,
      images,
      tables,
      notes,
    });
  }

  return { slides, objectUrls };
}

export function PptxViewer({
  src,
  fileName,
}: {
  src: string;
  fileName: string;
}) {
  const [slides, setSlides] = useState<ParsedSlide[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showNotes, setShowNotes] = useState(false);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let urlsToRevoke: string[] = [];

    setLoading(true);
    setError(null);
    setCurrentIdx(0);

    fetch(src)
      .then(async (res) => {
        if (!res.ok) throw new Error(`Failed to load presentation (${res.status})`);
        return res.arrayBuffer();
      })
      .then((buf) => parsePptxBuffer(buf))
      .then(({ slides: parsed, objectUrls }) => {
        if (cancelled) {
          objectUrls.forEach((u) => URL.revokeObjectURL(u));
          return;
        }
        urlsToRevoke = objectUrls;
        if (parsed.length === 0) {
          setError('No slides found in this presentation file.');
        } else {
          setSlides(parsed);
        }
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          const isLegacyPpt = /\.ppt$/i.test(fileName) && !/\.pptx$/i.test(fileName);
          setError(
            isLegacyPpt
              ? 'Legacy binary .ppt format cannot be previewed directly in the browser. Please re-save/upload as .pptx for inline viewing.'
              : err instanceof Error
                ? err.message
                : 'Unable to parse presentation.'
          );
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
      urlsToRevoke.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [src, fileName]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ') {
        setCurrentIdx((i) => Math.min(slides.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        setCurrentIdx((i) => Math.max(0, i - 1));
      }
    };
    if (slides.length > 0) {
      window.addEventListener('keydown', onKey);
      return () => window.removeEventListener('keydown', onKey);
    }
    return undefined;
  }, [slides.length]);

  if (loading) {
    return (
      <div className="flex aspect-video w-full flex-col items-center justify-center rounded-2xl bg-[#080c1f] text-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#1CB5FF] border-t-transparent" />
        <p className="mt-3 text-xs font-medium text-[#A98BFF]">Loading slides privately...</p>
      </div>
    );
  }

  if (error || slides.length === 0) {
    return (
      <div className="flex aspect-video w-full flex-col items-center justify-center rounded-2xl border border-amber-400/30 bg-[#080c1f] p-6 text-center">
        <AlertCircle className="h-8 w-8 text-amber-400" />
        <p className="mt-2 text-sm font-semibold text-[#F8F7FB]">Presentation preview unavailable</p>
        <p className="mt-1 max-w-md text-xs text-[#F1EEF8]/70">{error || 'No slides found.'}</p>
      </div>
    );
  }

  const slide = slides[currentIdx] || slides[0];

  return (
    <div className={`space-y-3 ${expanded ? 'fixed inset-4 z-[9990] flex flex-col rounded-2xl border border-[#7B42F6]/45 bg-[#050816] p-4 shadow-2xl' : ''}`}>
      {/* Slide Canvas inside ProtectedSurface */}
      <ProtectedSurface className={expanded ? 'flex-1 overflow-auto rounded-2xl' : 'rounded-2xl'}>
        <div
          className={`flex flex-col justify-between rounded-2xl border border-white/15 bg-gradient-to-br from-[#0d132e] via-[#090d22] to-[#120b24] p-6 sm:p-10 ${
            expanded ? 'min-h-full' : 'min-h-[360px] sm:min-h-[420px]'
          }`}
        >
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-3">
              <div className="flex items-center gap-2.5">
                <Presentation className="h-5 w-5 shrink-0 text-[#1CB5FF]" />
                <h3 className="font-display text-lg font-bold text-[#F8F7FB] sm:text-2xl">
                  {slide.title}
                </h3>
              </div>
              <span className="shrink-0 rounded-full border border-[#1CB5FF]/35 bg-[#1CB5FF]/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#1CB5FF]">
                {currentIdx + 1} / {slides.length}
              </span>
            </div>

            {slide.paragraphs.length > 0 && (
              <ul className="space-y-2.5 text-sm leading-relaxed text-[#F1EEF8]/90 sm:text-base">
                {slide.paragraphs.map((line, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#1CB5FF]" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            )}

            {slide.tables.map((rows, tIdx) => (
              <div key={tIdx} className="overflow-x-auto rounded-xl border border-white/15">
                <table className="w-full text-left text-xs">
                  <tbody>
                    {rows.map((cells, rIdx) => (
                      <tr
                        key={rIdx}
                        className={rIdx === 0 ? 'bg-[#1CB5FF]/15 font-semibold text-white' : 'border-t border-white/10 text-[#F1EEF8]/85'}
                      >
                        {cells.map((cell, cIdx) => (
                          <td key={cIdx} className="px-3 py-2">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}

            {slide.images.length > 0 && (
              <div
                className={`grid gap-3 ${
                  slide.images.length === 1 ? 'grid-cols-1' : 'sm:grid-cols-2'
                }`}
              >
                {slide.images.map((imgUrl, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-black/50 p-2"
                  >
                    <img
                      src={imgUrl}
                      alt={`Slide ${currentIdx + 1} visual ${i + 1}`}
                      draggable={false}
                      className="max-h-64 rounded-lg object-contain"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </ProtectedSurface>

      {/* Navigation Controls */}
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
            disabled={currentIdx >= slides.length - 1}
            onClick={() => setCurrentIdx((i) => Math.min(slides.length - 1, i + 1))}
          >
            Next <ChevronRight className="h-3.5 w-3.5" />
          </Button>
          <span className="ml-2 font-mono text-xs text-[#F1EEF8]/70">
            Slide {currentIdx + 1} of {slides.length}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {slide.notes && (
            <Button
              type="button"
              size="sm"
              variant={showNotes ? 'secondary' : 'ghost'}
              onClick={() => setShowNotes((v) => !v)}
            >
              <FileText className="h-3.5 w-3.5" /> Notes
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setExpanded((v) => !v)}
            title={expanded ? 'Exit Fullscreen' : 'Expand Slides'}
          >
            {expanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </Button>
        </div>
      </div>

      {/* Quick Slide Jump Pills */}
      {slides.length > 1 && (
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {slides.map((s) => (
            <button
              key={s.index}
              type="button"
              onClick={() => setCurrentIdx(s.index)}
              className={`shrink-0 cursor-pointer rounded-lg border px-2.5 py-1 font-mono text-[11px] font-semibold transition ${
                s.index === currentIdx
                  ? 'border-[#1CB5FF] bg-[#1CB5FF]/20 text-[#1CB5FF]'
                  : 'border-white/10 bg-white/[0.04] text-[#F1EEF8]/65 hover:bg-white/[0.1]'
              }`}
            >
              {s.index + 1}
            </button>
          ))}
        </div>
      )}

      {/* Speaker Notes Drawer */}
      {showNotes && slide.notes && (
        <div className="rounded-xl border border-[#A98BFF]/30 bg-[#7B42F6]/10 p-3 text-xs text-[#F1EEF8]/85">
          <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-[#A98BFF]">
            Speaker Notes
          </p>
          <p className="whitespace-pre-line">{slide.notes}</p>
        </div>
      )}
    </div>
  );
}
export default PptxViewer;
