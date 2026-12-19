import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileText,
  Info,
  Play,
} from 'lucide-react';
import { CustomPageBlock, CustomPageVideoItem } from '@genz-lms/shared';
import { useSettings } from '../../contexts/SettingsContext';
import { usePageAccess } from '../../hooks/usePageAccess';
import { useMediaLibrary, usePublishedNodes, useRelationships } from '../../hooks/useLmsData';
import { KnowledgeGraphCanvas } from '../../components/knowledge/KnowledgeGraphCanvas';
import {
  SecureDocumentViewer,
  SecureThumbnail,
  SecureVideoPlayer,
} from '../../components/media/SecureMedia';
import { ProtectedSurface } from '../../components/security/ContentProtection';
import { Badge, Button, Card, EmptyState, Modal, PageHeader } from '../../components/ui/Primitives';

function renderBlock(
  block: CustomPageBlock,
  ctx: {
    mediaMap: Map<string, ReturnType<typeof useMediaLibrary>['media'][number]>;
    nodes: ReturnType<typeof usePublishedNodes>['nodes'];
    relationships: ReturnType<typeof useRelationships>['relationships'];
    onOpenVideo: (videos: CustomPageVideoItem[], index: number, sectionTitle: string) => void;
  }
) {
  switch (block.type) {
    case 'text':
      return (
        <Card key={block.id} className="p-6">
          {block.title && (
            <h2 className="font-display text-lg font-bold text-[#F8F7FB]">{block.title}</h2>
          )}
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#F1EEF8]/85">
            {block.body || ''}
          </p>
        </Card>
      );

    case 'callout': {
      const variant = block.variant || 'info';
      const styles =
        variant === 'warning'
          ? 'border-amber-400/35 bg-amber-500/10 text-amber-100'
          : variant === 'success'
            ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-100'
            : 'border-[#1CB5FF]/35 bg-[#1CB5FF]/10 text-[#E6F7FF]';
      const Icon =
        variant === 'warning' ? AlertCircle : variant === 'success' ? CheckCircle2 : Info;
      return (
        <div key={block.id} className={`flex items-start gap-3 rounded-2xl border p-5 ${styles}`}>
          <Icon className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            {block.title && <h3 className="font-display text-sm font-bold">{block.title}</h3>}
            {block.body && <p className="mt-1 whitespace-pre-line text-xs opacity-90">{block.body}</p>}
          </div>
        </div>
      );
    }

    case 'video_section': {
      const videos = block.videos || [];
      return (
        <Card key={block.id} className="space-y-4 p-6">
          <div>
            {block.title && (
              <h2 className="font-display text-lg font-bold text-[#F8F7FB]">{block.title}</h2>
            )}
            {block.body && (
              <p className="mt-1 text-xs text-[#F1EEF8]/70">{block.body}</p>
            )}
          </div>
          {videos.length === 0 ? (
            <p className="text-xs text-[#F1EEF8]/55">No videos added to this section yet.</p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {videos.map((vid, vIdx) => {
                const media = vid.mediaId ? ctx.mediaMap.get(vid.mediaId) : undefined;
                return (
                  <button
                    key={vid.id}
                    type="button"
                    onClick={() => ctx.onOpenVideo(videos, vIdx, block.title || 'Video Section')}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] text-left transition hover:border-[#1CB5FF]/50 hover:bg-white/[0.07] cursor-pointer"
                  >
                    <div className="relative h-40 w-full overflow-hidden bg-black/80">
                      <SecureThumbnail
                        media={media}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 flex items-center justify-center bg-black/35 transition group-hover:bg-black/20">
                        <span className="flex h-11 w-11 items-center justify-center rounded-full border border-white/30 bg-[#1CB5FF]/90 text-black shadow-lg transition group-hover:scale-110">
                          <Play className="ml-0.5 h-5 w-5 fill-current" />
                        </span>
                      </div>
                      {vid.duration && (
                        <span className="absolute bottom-2 right-2 rounded-md bg-black/80 px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                          {vid.duration}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-1 flex-col p-4">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#A98BFF]">
                        Video {vIdx + 1}
                      </span>
                      <h3 className="mt-1 line-clamp-2 font-display text-sm font-bold text-[#F8F7FB] group-hover:text-[#1CB5FF]">
                        {vid.title}
                      </h3>
                      {vid.description && (
                        <p className="mt-1 line-clamp-2 flex-1 text-xs text-[#F1EEF8]/65">
                          {vid.description}
                        </p>
                      )}
                      {vid.transcript && (
                        <span className="mt-2 inline-flex w-fit items-center gap-1 rounded-md border border-[#1CB5FF]/25 bg-[#1CB5FF]/10 px-2 py-0.5 text-[10px] font-medium text-[#1CB5FF]">
                          <FileText className="h-3 w-3" /> Transcript included
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </Card>
      );
    }

    case 'video': {
      const media = block.mediaId ? ctx.mediaMap.get(block.mediaId) : undefined;
      return (
        <Card key={block.id} className="space-y-3 p-5">
          {block.title && (
            <h2 className="font-display text-base font-bold text-[#F8F7FB]">{block.title}</h2>
          )}
          {media ? (
            <SecureVideoPlayer media={media} />
          ) : block.url ? (
            <ProtectedSurface className="overflow-hidden rounded-2xl">
              <video
                src={block.url}
                controls
                controlsList="nodownload noplaybackrate noremoteplayback"
                disablePictureInPicture
                disableRemotePlayback
                playsInline
                className="aspect-video w-full bg-black"
              />
            </ProtectedSurface>
          ) : (
            <p className="text-xs text-[#F1EEF8]/55">No video selected for this block.</p>
          )}
          {block.caption && <p className="text-xs text-[#F1EEF8]/65">{block.caption}</p>}
        </Card>
      );
    }

    case 'pdf': {
      const media = block.mediaId ? ctx.mediaMap.get(block.mediaId) : undefined;
      return (
        <Card key={block.id} className="space-y-3 p-5">
          {block.title && (
            <h2 className="font-display text-base font-bold text-[#F8F7FB]">{block.title}</h2>
          )}
          {media ? (
            <SecureDocumentViewer media={media} allowDownload={false} />
          ) : block.url ? (
            <ProtectedSurface className="overflow-hidden rounded-2xl">
              <iframe
                src={`${block.url}#toolbar=0&navpanes=0`}
                title={block.title || 'PDF Document'}
                className="h-[520px] w-full border-0 bg-[#080c1f]"
              />
            </ProtectedSurface>
          ) : (
            <p className="text-xs text-[#F1EEF8]/55">No PDF selected for this block.</p>
          )}
          {block.caption && <p className="text-xs text-[#F1EEF8]/65">{block.caption}</p>}
        </Card>
      );
    }

    case 'image': {
      const media = block.mediaId ? ctx.mediaMap.get(block.mediaId) : undefined;
      return (
        <Card key={block.id} className="space-y-3 p-5">
          {block.title && (
            <h2 className="font-display text-base font-bold text-[#F8F7FB]">{block.title}</h2>
          )}
          {media ? (
            <SecureDocumentViewer media={media} allowDownload={false} />
          ) : block.url ? (
            <ProtectedSurface className="flex justify-center overflow-hidden rounded-2xl bg-black/60 p-3">
              <img
                src={block.url}
                alt={block.title || block.caption || 'Page image'}
                draggable={false}
                className="max-h-[520px] rounded-xl object-contain"
              />
            </ProtectedSurface>
          ) : (
            <p className="text-xs text-[#F1EEF8]/55">No image selected for this block.</p>
          )}
          {block.caption && <p className="text-xs text-[#F1EEF8]/65">{block.caption}</p>}
        </Card>
      );
    }

    case 'graph': {
      const selectedIds = new Set(block.nodeIds || []);
      const subsetNodes = ctx.nodes.filter((n) => {
        if (selectedIds.size > 0 && !selectedIds.has(n.id)) return false;
        if (block.categoryId && n.categoryId !== block.categoryId) return false;
        return true;
      });
      const subsetNodeIds = new Set(subsetNodes.map((n) => n.id));
      const subsetRels = ctx.relationships.filter(
        (r) => subsetNodeIds.has(r.sourceNodeId) && subsetNodeIds.has(r.targetNodeId)
      );
      return (
        <Card key={block.id} className="space-y-3 p-5">
          {block.title && (
            <h2 className="font-display text-base font-bold text-[#F8F7FB]">{block.title}</h2>
          )}
          {subsetNodes.length === 0 ? (
            <p className="text-xs text-[#F1EEF8]/60">
              No published learning nodes match this graph subset.
            </p>
          ) : (
            <ProtectedSurface showWatermark={false} disableSelect={false}>
              <KnowledgeGraphCanvas nodes={subsetNodes} relationships={subsetRels} />
            </ProtectedSurface>
          )}
        </Card>
      );
    }

    case 'structure':
      return (
        <Card key={block.id} className="space-y-4 p-6">
          {block.title && (
            <h2 className="font-display text-lg font-bold text-[#F8F7FB]">{block.title}</h2>
          )}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(block.items || []).map((item, idx) => {
              const cardContent = (
                <div className="h-full rounded-xl border border-white/10 bg-white/[0.04] p-4 transition hover:border-[#1CB5FF]/45 hover:bg-white/[0.07]">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#1CB5FF]">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <h3 className="mt-1 font-display text-sm font-bold text-[#F8F7FB]">
                    {item.title}
                  </h3>
                  {item.description && (
                    <p className="mt-1 text-xs text-[#F1EEF8]/70">{item.description}</p>
                  )}
                </div>
              );
              if (item.linkTo && item.linkTo.startsWith('/')) {
                return (
                  <Link key={item.id} to={item.linkTo}>
                    {cardContent}
                  </Link>
                );
              }
              if (item.linkTo && /^https?:\/\//i.test(item.linkTo)) {
                return (
                  <a key={item.id} href={item.linkTo} target="_blank" rel="noopener noreferrer">
                    {cardContent}
                  </a>
                );
              }
              return <div key={item.id}>{cardContent}</div>;
            })}
          </div>
        </Card>
      );

    case 'links':
      return (
        <Card key={block.id} className="space-y-3 p-6">
          {block.title && (
            <h2 className="font-display text-base font-bold text-[#F8F7FB]">{block.title}</h2>
          )}
          <div className="flex flex-wrap gap-2.5">
            {(block.links || []).map((lk) =>
              lk.url.startsWith('/') ? (
                <Link
                  key={lk.id}
                  to={lk.url}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#1CB5FF]/40 bg-[#1CB5FF]/15 px-4 py-2 text-xs font-semibold text-[#1CB5FF] transition hover:bg-[#1CB5FF]/25"
                >
                  {lk.label}
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              ) : (
                <a
                  key={lk.id}
                  href={lk.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#1CB5FF]/40 bg-[#1CB5FF]/15 px-4 py-2 text-xs font-semibold text-[#1CB5FF] transition hover:bg-[#1CB5FF]/25"
                >
                  {lk.label}
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              )
            )}
          </div>
        </Card>
      );

    case 'stats':
      return (
        <Card key={block.id} className="space-y-4 p-6">
          {block.title && (
            <h2 className="font-display text-base font-bold text-[#F8F7FB]">{block.title}</h2>
          )}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {(block.stats || []).map((st) => (
              <div
                key={st.id}
                className="rounded-xl border border-white/10 bg-white/[0.04] p-4 text-center"
              >
                <p className="font-mono text-2xl font-bold text-[#1CB5FF]">{st.value}</p>
                <p className="mt-1 text-xs text-[#F1EEF8]/70">{st.label}</p>
              </div>
            ))}
          </div>
        </Card>
      );

    default:
      return null;
  }
}

export function CustomPage() {
  const { slug } = useParams<{ slug: string }>();
  const { siteContent } = useSettings();
  const { canAccessPage } = usePageAccess();
  const { media } = useMediaLibrary(false);
  const { nodes } = usePublishedNodes(false);
  const { relationships } = useRelationships();

  const mediaMap = useMemo(() => new Map(media.map((m) => [m.id, m])), [media]);
  const [activeVideoModal, setActiveVideoModal] = useState<{
    videos: CustomPageVideoItem[];
    index: number;
    sectionTitle: string;
  } | null>(null);

  const page = (siteContent.navigation.customPages || []).find(
    (p) => p.slug === slug && p.enabled
  );

  if (!page) {
    return (
      <EmptyState
        icon={<FileText className="h-6 w-6" />}
        title="Page not found"
        description="This page may have been removed or disabled by an administrator."
        action={
          <Link to="/dashboard" className="text-sm font-semibold text-[#1CB5FF] hover:underline">
            Back to Dashboard →
          </Link>
        }
      />
    );
  }

  if (!canAccessPage(`custom:${page.id}`)) {
    return (
      <EmptyState
        icon={<FileText className="h-6 w-6" />}
        title="Course Access Required"
        description="This page is only available to learners enrolled in a course that includes it."
        action={
          <Link to="/courses" className="text-sm font-semibold text-[#1CB5FF] hover:underline">
            Browse &amp; Apply for Courses →
          </Link>
        }
      />
    );
  }

  const blocks = page.blocks || [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={page.eyebrow || 'Page'}
        title={page.title || page.label}
        description={page.description || ''}
      />

      {page.body && (
        <Card className="p-6">
          <div className="whitespace-pre-line text-sm leading-relaxed text-[#F1EEF8]/85">
            {page.body}
          </div>
        </Card>
      )}

      {blocks.length > 0 ? (
        <div className="space-y-5">
          {blocks.map((block) =>
            renderBlock(block, {
              mediaMap,
              nodes,
              relationships,
              onOpenVideo: (videos, index, sectionTitle) =>
                setActiveVideoModal({ videos, index, sectionTitle }),
            })
          )}
        </div>
      ) : !page.body ? (
        <Card className="p-8 text-center text-xs text-[#F1EEF8]/55">
          No content blocks added to this page yet.
        </Card>
      ) : null}

      <Modal
        open={Boolean(activeVideoModal)}
        onClose={() => setActiveVideoModal(null)}
        title={
          activeVideoModal
            ? `${activeVideoModal.sectionTitle} — ${activeVideoModal.videos[activeVideoModal.index]?.title || ''}`
            : ''
        }
        maxWidth="max-w-5xl"
      >
        {activeVideoModal && (() => {
          const current = activeVideoModal.videos[activeVideoModal.index];
          if (!current) return null;
          const videoMedia = current.mediaId ? mediaMap.get(current.mediaId) : undefined;
          const hasPrev = activeVideoModal.index > 0;
          const hasNext = activeVideoModal.index < activeVideoModal.videos.length - 1;

          return (
            <div className="space-y-4">
              {videoMedia ? (
                <SecureVideoPlayer media={videoMedia} />
              ) : current.url ? (
                <ProtectedSurface className="overflow-hidden rounded-2xl">
                  <video
                    src={current.url}
                    controls
                    controlsList="nodownload noplaybackrate noremoteplayback"
                    disablePictureInPicture
                    disableRemotePlayback
                    playsInline
                    className="aspect-video w-full bg-black"
                  />
                </ProtectedSurface>
              ) : (
                <div className="flex aspect-video items-center justify-center rounded-2xl border border-white/10 bg-black/70 text-xs text-[#F1EEF8]/60">
                  No video source configured for this item.
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge variant="primary">
                    Video {activeVideoModal.index + 1} of {activeVideoModal.videos.length}
                  </Badge>
                  {current.duration && <Badge variant="neutral">{current.duration}</Badge>}
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!hasPrev}
                    onClick={() =>
                      setActiveVideoModal((prev) =>
                        prev ? { ...prev, index: Math.max(0, prev.index - 1) } : null
                      )
                    }
                  >
                    <ChevronLeft className="h-3.5 w-3.5" /> Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="cyan"
                    disabled={!hasNext}
                    onClick={() =>
                      setActiveVideoModal((prev) =>
                        prev
                          ? { ...prev, index: Math.min(prev.videos.length - 1, prev.index + 1) }
                          : null
                      )
                    }
                  >
                    Next <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              {current.description && (
                <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#A98BFF]">
                    Description
                  </h4>
                  <p className="mt-1.5 whitespace-pre-line text-sm text-[#F1EEF8]/85">
                    {current.description}
                  </p>
                </div>
              )}

              {current.transcript && (
                <ProtectedSurface showWatermark={false} className="rounded-xl border border-[#1CB5FF]/25 bg-[#080c1f]/90 p-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#1CB5FF]">
                    Transcript
                  </h4>
                  <div className="mt-2 max-h-60 overflow-y-auto whitespace-pre-line text-xs leading-relaxed text-[#F1EEF8]/80">
                    {current.transcript}
                  </div>
                </ProtectedSurface>
              )}
            </div>
          );
        })()}
      </Modal>
    </div>
  );
}
