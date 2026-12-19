import React, { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertCircle, ArrowUpRight, CheckCircle2, FileText, Info } from 'lucide-react';
import { CustomPageBlock } from '@genz-lms/shared';
import { useSettings } from '../../contexts/SettingsContext';
import { usePageAccess } from '../../hooks/usePageAccess';
import { useMediaLibrary, usePublishedNodes, useRelationships } from '../../hooks/useLmsData';
import { KnowledgeGraphCanvas } from '../../components/knowledge/KnowledgeGraphCanvas';
import { SecureDocumentViewer, SecureVideoPlayer } from '../../components/media/SecureMedia';
import { ProtectedSurface } from '../../components/security/ContentProtection';
import { Card, EmptyState, PageHeader } from '../../components/ui/Primitives';

function renderBlock(
  block: CustomPageBlock,
  ctx: {
    mediaMap: Map<string, ReturnType<typeof useMediaLibrary>['media'][number]>;
    nodes: ReturnType<typeof usePublishedNodes>['nodes'];
    relationships: ReturnType<typeof useRelationships>['relationships'];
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
          {blocks.map((block) => renderBlock(block, { mediaMap, nodes, relationships }))}
        </div>
      ) : !page.body ? (
        <Card className="p-8 text-center text-xs text-[#F1EEF8]/55">
          No content blocks added to this page yet.
        </Card>
      ) : null}
    </div>
  );
}
