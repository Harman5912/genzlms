import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FileText,
  Film,
  Image as ImageIcon,
  Info,
  Layers,
  Link2,
  Paperclip,
  Play,
  Presentation,
} from 'lucide-react';
import {
  CustomPageAttachment,
  CustomPageAttachmentKind,
  CustomPageBlock,
  CustomPageStructureItem,
  CustomPageVideoItem,
  MediaItem,
} from '@genz-lms/shared';
import { useSettings } from '../../contexts/SettingsContext';
import { usePageAccess } from '../../hooks/usePageAccess';
import { useMediaLibrary, usePublishedNodes, useRelationships } from '../../hooks/useLmsData';
import { KnowledgeGraphCanvas } from '../../components/knowledge/KnowledgeGraphCanvas';
import { AssignmentBlock } from '../../components/lms/AssignmentBlock';
import {
  SecureDocumentViewer,
  SecureThumbnail,
  SecureVideoPlayer,
} from '../../components/media/SecureMedia';
import { ProtectedSurface } from '../../components/security/ContentProtection';
import { Badge, Button, Card, EmptyState, Modal, PageHeader } from '../../components/ui/Primitives';

interface StructureViewerState {
  sectionTitle: string;
  items: CustomPageStructureItem[];
  index: number;
  /** null = primary media of the item; otherwise the attachment currently previewed */
  activeAttachment: CustomPageAttachment | null;
}

function AttachmentIcon({ kind, className = 'h-3.5 w-3.5' }: { kind: CustomPageAttachmentKind; className?: string }) {
  switch (kind) {
    case 'video':
      return <Film className={className} />;
    case 'ppt':
      return <Presentation className={className} />;
    case 'pdf':
    case 'doc':
      return <FileText className={className} />;
    case 'image':
      return <ImageIcon className={className} />;
    default:
      return <Link2 className={className} />;
  }
}

function MediaSurface({
  media,
  url,
  kind,
  title,
  compact = false,
}: {
  media?: MediaItem;
  url?: string;
  kind?: CustomPageAttachmentKind;
  title: string;
  compact?: boolean;
}) {
  if (media) {
    if (media.mediaType === 'video') return <SecureVideoPlayer media={media} />;
    return <SecureDocumentViewer media={media} allowDownload={false} />;
  }
  if (!url) {
    return (
      <div
        className={`flex items-center justify-center rounded-2xl border border-white/10 bg-black/70 text-xs text-[#F1EEF8]/55 ${
          compact ? 'h-48' : 'aspect-video'
        }`}
      >
        No media attached
      </div>
    );
  }
  if (kind === 'video' || /\.(mp4|webm|mov)(\?|$)/i.test(url)) {
    return (
      <ProtectedSurface className="overflow-hidden rounded-2xl">
        <video
          src={url}
          controls
          controlsList="nodownload noplaybackrate noremoteplayback"
          disablePictureInPicture
          disableRemotePlayback
          playsInline
          className="aspect-video w-full bg-black"
        />
      </ProtectedSurface>
    );
  }
  if (kind === 'image' || /\.(png|jpe?g|webp|gif)(\?|$)/i.test(url)) {
    return (
      <ProtectedSurface className="flex justify-center overflow-hidden rounded-2xl bg-black/60 p-2">
        <img
          src={url}
          alt={title}
          draggable={false}
          className={`${compact ? 'max-h-56' : 'max-h-[520px]'} rounded-xl object-contain`}
        />
      </ProtectedSurface>
    );
  }
  if (kind === 'ppt' || /\.(pptx?|ppsx?)(\?|$)/i.test(url) || /docs\.google\.com\/presentation/i.test(url)) {
    // Google Slides URL -> native embed
    if (/docs\.google\.com\/presentation/i.test(url)) {
      const embedUrl = url.includes('/embed')
        ? url
        : url.replace(/\/(edit|view|preview).*$/i, '/embed?start=false&loop=false&delayms=5000');
      return (
        <ProtectedSurface className="overflow-hidden rounded-2xl">
          <iframe
            src={embedUrl}
            title={title}
            allowFullScreen
            className={`${compact ? 'h-64' : 'h-[520px]'} w-full border-0 bg-[#080c1f]`}
          />
        </ProtectedSurface>
      );
    }
    // Public external .ppt / .pptx URL -> Microsoft Office Online Viewer
    const officeEmbed = `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(url)}`;
    return (
      <ProtectedSurface className="overflow-hidden rounded-2xl">
        <iframe
          src={officeEmbed}
          title={title}
          className={`${compact ? 'h-64' : 'h-[520px]'} w-full border-0 bg-[#080c1f]`}
        />
      </ProtectedSurface>
    );
  }
  if (kind === 'pdf' || /\.pdf(\?|$)/i.test(url)) {
    return (
      <ProtectedSurface className="overflow-hidden rounded-2xl">
        <iframe
          src={`${url}${url.includes('#') ? '' : '#toolbar=0&navpanes=0'}`}
          title={title}
          className={`${compact ? 'h-64' : 'h-[520px]'} w-full border-0 bg-[#080c1f]`}
        />
      </ProtectedSurface>
    );
  }
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-white/10 bg-black/50 p-6 text-center text-xs text-[#F1EEF8]/75">
      <AttachmentIcon kind={kind || 'link'} className="h-8 w-8 text-[#1CB5FF]" />
      {url.startsWith('/') ? (
        <Link to={url} className="font-semibold text-[#1CB5FF] hover:underline">
          Open {title} →
        </Link>
      ) : (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 font-semibold text-[#1CB5FF] hover:underline"
        >
          Open {title} <ArrowUpRight className="h-3.5 w-3.5" />
        </a>
      )}
    </div>
  );
}

function renderBlock(
  block: CustomPageBlock,
  ctx: {
    pageSlug: string;
    mediaMap: Map<string, MediaItem>;
    nodes: ReturnType<typeof usePublishedNodes>['nodes'];
    relationships: ReturnType<typeof useRelationships>['relationships'];
    onOpenVideo: (videos: CustomPageVideoItem[], index: number, sectionTitle: string) => void;
    onOpenStructure: (state: StructureViewerState) => void;
  }
) {
  switch (block.type) {
    case 'assignment':
      return <AssignmentBlock key={block.id} block={block} pageSlug={ctx.pageSlug} />;

    case 'structure': {
      const items = block.items || [];
      const splitItems = items.filter((it) => (it.layout || 'split') === 'split');
      const cardItems = items.filter((it) => it.layout === 'card');
      const stackedItems = items.filter((it) => it.layout === 'stacked');

      const renderAttachmentChips = (item: CustomPageStructureItem, itemIdx: number) => {
        const atts = item.attachments || [];
        if (atts.length === 0) return null;
        return (
          <div className="flex flex-wrap gap-2 pt-1">
            {atts.map((att) => {
              const isExternalOnly = !att.mediaId && att.url && att.kind === 'link';
              if (isExternalOnly && att.url) {
                return att.url.startsWith('/') ? (
                  <Link
                    key={att.id}
                    to={att.url}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.05] px-2.5 py-1 text-[11px] font-medium text-[#F1EEF8]/85 transition hover:border-[#1CB5FF]/50 hover:text-[#1CB5FF]"
                  >
                    <AttachmentIcon kind={att.kind} />
                    {att.label}
                  </Link>
                ) : (
                  <a
                    key={att.id}
                    href={att.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.05] px-2.5 py-1 text-[11px] font-medium text-[#F1EEF8]/85 transition hover:border-[#1CB5FF]/50 hover:text-[#1CB5FF]"
                  >
                    <AttachmentIcon kind={att.kind} />
                    {att.label}
                    <ArrowUpRight className="h-3 w-3 opacity-70" />
                  </a>
                );
              }
              return (
                <button
                  key={att.id}
                  type="button"
                  onClick={() =>
                    ctx.onOpenStructure({
                      sectionTitle: block.title || 'Structure',
                      items,
                      index: itemIdx,
                      activeAttachment: att,
                    })
                  }
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#1CB5FF]/35 bg-[#1CB5FF]/10 px-2.5 py-1 text-[11px] font-semibold text-[#1CB5FF] transition hover:bg-[#1CB5FF]/20"
                >
                  <AttachmentIcon kind={att.kind} />
                  {att.label}
                </button>
              );
            })}
          </div>
        );
      };

      return (
        <Card key={block.id} className="space-y-5 p-6">
          <div>
            {block.title && (
              <h2 className="font-display text-xl font-bold text-[#F8F7FB]">{block.title}</h2>
            )}
            {block.body && (
              <p className="mt-1.5 whitespace-pre-line text-sm text-[#F1EEF8]/75">{block.body}</p>
            )}
          </div>

          {items.length === 0 ? (
            <p className="text-xs text-[#F1EEF8]/55">No items added to this structure yet.</p>
          ) : (
            <div className="space-y-5">
              {/* Side-by-side Split Items (Video/Media left, Description + Attachments right) */}
              {splitItems.map((item) => {
                const realIdx = items.indexOf(item);
                const media = item.mediaId ? ctx.mediaMap.get(item.mediaId) : undefined;
                const hasMedia = Boolean(media || item.url);
                return (
                  <div
                    key={item.id}
                    className={`grid gap-5 rounded-2xl border border-white/10 bg-white/[0.03] p-4 ${
                      hasMedia ? 'lg:grid-cols-[1.15fr_1fr]' : ''
                    }`}
                  >
                    {hasMedia && (
                      <div className="min-w-0">
                        {media && media.mediaType === 'video' ? (
                          <SecureVideoPlayer media={media} />
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              ctx.onOpenStructure({
                                sectionTitle: block.title || 'Structure',
                                items,
                                index: realIdx,
                                activeAttachment: null,
                              })
                            }
                            className="group relative block h-56 w-full overflow-hidden rounded-2xl border border-white/10 bg-black/75 cursor-pointer"
                          >
                            <SecureThumbnail
                              media={media}
                              className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                            />
                            <div className="absolute inset-0 flex items-center justify-center bg-black/35 transition group-hover:bg-black/20">
                              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#1CB5FF]/90 text-black shadow-lg">
                                {item.mediaType === 'video' ? (
                                  <Play className="ml-0.5 h-5 w-5 fill-current" />
                                ) : (
                                  <AttachmentIcon kind={item.mediaType || 'doc'} className="h-5 w-5" />
                                )}
                              </span>
                            </div>
                          </button>
                        )}
                      </div>
                    )}
                    <div className="flex flex-col justify-between gap-3">
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#1CB5FF]">
                            {String(realIdx + 1).padStart(2, '0')}
                          </span>
                          {item.mediaType && (
                            <Badge variant="primary">
                              <AttachmentIcon kind={item.mediaType} className="mr-1 h-3 w-3" />
                              {item.mediaType}
                            </Badge>
                          )}
                          {item.duration && <Badge variant="neutral">{item.duration}</Badge>}
                        </div>
                        <h3 className="font-display text-lg font-bold text-[#F8F7FB]">
                          {item.title}
                        </h3>
                        {item.description && (
                          <p className="whitespace-pre-line text-sm text-[#F1EEF8]/80">
                            {item.description}
                          </p>
                        )}
                        {renderAttachmentChips(item, realIdx)}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <Button
                          size="sm"
                          variant="cyan"
                          onClick={() =>
                            ctx.onOpenStructure({
                              sectionTitle: block.title || 'Structure',
                              items,
                              index: realIdx,
                              activeAttachment: null,
                            })
                          }
                        >
                          Open Full View
                        </Button>
                        {item.body && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-[#A98BFF]">
                            <FileText className="h-3 w-3" /> Notes / Transcript included
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Card Grid Items */}
              {cardItems.length > 0 && (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {cardItems.map((item) => {
                    const realIdx = items.indexOf(item);
                    const media = item.mediaId ? ctx.mediaMap.get(item.mediaId) : undefined;
                    return (
                      <div
                        key={item.id}
                        className="group flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] transition hover:border-[#1CB5FF]/45 hover:bg-white/[0.06]"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            ctx.onOpenStructure({
                              sectionTitle: block.title || 'Structure',
                              items,
                              index: realIdx,
                              activeAttachment: null,
                            })
                          }
                          className="relative h-40 w-full overflow-hidden bg-black/75 text-left cursor-pointer"
                        >
                          <SecureThumbnail
                            media={media}
                            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                          />
                          <div className="absolute inset-0 flex items-center justify-center bg-black/30 transition group-hover:bg-black/15">
                            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1CB5FF]/90 text-black shadow">
                              {item.mediaType === 'video' ? (
                                <Play className="ml-0.5 h-4 w-4 fill-current" />
                              ) : (
                                <AttachmentIcon kind={item.mediaType || 'doc'} className="h-4 w-4" />
                              )}
                            </span>
                          </div>
                          {item.duration && (
                            <span className="absolute bottom-2 right-2 rounded bg-black/80 px-2 py-0.5 font-mono text-[10px] text-white">
                              {item.duration}
                            </span>
                          )}
                        </button>
                        <div className="flex flex-1 flex-col gap-2 p-4">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[10px] font-bold text-[#1CB5FF]">
                              {String(realIdx + 1).padStart(2, '0')}
                            </span>
                            {(item.attachments?.length || 0) > 0 && (
                              <span className="inline-flex items-center gap-1 text-[10px] text-[#A98BFF]">
                                <Paperclip className="h-3 w-3" /> {item.attachments?.length}
                              </span>
                            )}
                          </div>
                          <h3 className="font-display text-sm font-bold text-[#F8F7FB]">
                            {item.title}
                          </h3>
                          {item.description && (
                            <p className="line-clamp-2 flex-1 text-xs text-[#F1EEF8]/70">
                              {item.description}
                            </p>
                          )}
                          {renderAttachmentChips(item, realIdx)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Stacked Full-Width Items */}
              {stackedItems.map((item) => {
                const realIdx = items.indexOf(item);
                const media = item.mediaId ? ctx.mediaMap.get(item.mediaId) : undefined;
                return (
                  <div
                    key={item.id}
                    className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.03] p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-bold text-[#1CB5FF]">
                          {String(realIdx + 1).padStart(2, '0')}
                        </span>
                        <h3 className="font-display text-lg font-bold text-[#F8F7FB]">
                          {item.title}
                        </h3>
                        {item.duration && <Badge variant="neutral">{item.duration}</Badge>}
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          ctx.onOpenStructure({
                            sectionTitle: block.title || 'Structure',
                            items,
                            index: realIdx,
                            activeAttachment: null,
                          })
                        }
                      >
                        Large View
                      </Button>
                    </div>
                    <MediaSurface
                      media={media}
                      url={item.url}
                      kind={item.mediaType}
                      title={item.title}
                    />
                    {item.description && (
                      <p className="whitespace-pre-line text-sm text-[#F1EEF8]/80">
                        {item.description}
                      </p>
                    )}
                    {renderAttachmentChips(item, realIdx)}
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      );
    }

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
            {block.body && <p className="mt-1 text-xs text-[#F1EEF8]/70">{block.body}</p>}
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
                        <span className="flex h-11 w-11 items-center justify-center rounded-full border border-white/30 bg-[#1CB5FF]/90 text-black shadow-lg">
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
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </Card>
      );
    }

    case 'video':
    case 'pdf':
    case 'image': {
      const media = block.mediaId ? ctx.mediaMap.get(block.mediaId) : undefined;
      return (
        <Card key={block.id} className="space-y-3 p-5">
          {block.title && (
            <h2 className="font-display text-base font-bold text-[#F8F7FB]">{block.title}</h2>
          )}
          <MediaSurface
            media={media}
            url={block.url}
            kind={block.type}
            title={block.title || block.type}
          />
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
            <p className="text-xs text-[#F1EEF8]/60">No published learning nodes match this graph subset.</p>
          ) : (
            <ProtectedSurface showWatermark={false} disableSelect={false}>
              <KnowledgeGraphCanvas nodes={subsetNodes} relationships={subsetRels} />
            </ProtectedSurface>
          )}
        </Card>
      );
    }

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
  const [expandedSections, setExpandedSections] = useState<Set<string>>(() => new Set());
  const [activeVideoModal, setActiveVideoModal] = useState<{
    videos: CustomPageVideoItem[];
    index: number;
    sectionTitle: string;
  } | null>(null);
  const [structureModal, setStructureModal] = useState<StructureViewerState | null>(null);

  const toggleSection = (id: string) => {
    setExpandedSections((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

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
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#F1EEF8]/55">
              {blocks.length} section{blocks.length === 1 ? '' : 's'}
            </span>
            <button
              type="button"
              onClick={() =>
                setExpandedSections(
                  expandedSections.size === blocks.length
                    ? new Set()
                    : new Set(blocks.map((b) => b.id))
                )
              }
              className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1 text-xs font-medium text-[#A98BFF] hover:bg-white/[0.09] cursor-pointer"
            >
              {expandedSections.size === blocks.length ? 'Collapse All' : 'Expand All'}
            </button>
          </div>
          {blocks.map((block, idx) => {
            const isOpen = expandedSections.has(block.id);
            const metaLabel =
              block.type === 'structure'
                ? `${(block.items || []).length} item${(block.items || []).length === 1 ? '' : 's'}`
                : block.type === 'assignment'
                  ? block.dueDate
                    ? `Due ${block.dueDate}`
                    : 'Assignment'
                  : block.type === 'video_section'
                    ? `${(block.videos || []).length} video${(block.videos || []).length === 1 ? '' : 's'}`
                    : block.type;
            return (
              <div
                key={block.id}
                className="overflow-hidden rounded-2xl border border-[#7B42F6]/30 bg-[#080c1f]/80"
              >
                <button
                  type="button"
                  onClick={() => toggleSection(block.id)}
                  className="flex w-full cursor-pointer items-center justify-between gap-3 px-5 py-4 text-left transition hover:bg-white/[0.04]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {isOpen ? (
                      <ChevronDown className="h-5 w-5 shrink-0 text-[#1CB5FF]" />
                    ) : (
                      <ChevronRight className="h-5 w-5 shrink-0 text-[#F1EEF8]/55" />
                    )}
                    {block.type === 'assignment' ? (
                      <ClipboardList className="h-4 w-4 shrink-0 text-amber-300" />
                    ) : (
                      <Layers className="h-4 w-4 shrink-0 text-[#1CB5FF]" />
                    )}
                    <span className="truncate font-display text-base font-bold text-[#F8F7FB]">
                      {block.title || `Section ${idx + 1}`}
                    </span>
                  </div>
                  <Badge variant={block.type === 'assignment' ? 'warning' : 'primary'}>
                    {metaLabel}
                  </Badge>
                </button>
                {isOpen && (
                  <div className="border-t border-white/10 p-4 sm:p-5">
                    {renderBlock(block, {
                      pageSlug: page.slug,
                      mediaMap,
                      nodes,
                      relationships,
                      onOpenVideo: (videos, index, sectionTitle) =>
                        setActiveVideoModal({ videos, index, sectionTitle }),
                      onOpenStructure: (state) => setStructureModal(state),
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : !page.body ? (
        <Card className="p-8 text-center text-xs text-[#F1EEF8]/55">
          No structures added to this page yet.
        </Card>
      ) : null}

      {/* Large Unified Structure Viewer Modal (Video / PPT / PDF / Image + Attachments Switcher) */}
      <Modal
        open={Boolean(structureModal)}
        onClose={() => setStructureModal(null)}
        title={
          structureModal
            ? `${structureModal.sectionTitle} — ${structureModal.items[structureModal.index]?.title || ''}`
            : ''
        }
        maxWidth="max-w-5xl"
      >
        {structureModal && (() => {
          const item = structureModal.items[structureModal.index];
          if (!item) return null;
          const activeAtt = structureModal.activeAttachment;
          const showingMedia = activeAtt
            ? activeAtt.mediaId
              ? mediaMap.get(activeAtt.mediaId)
              : undefined
            : item.mediaId
              ? mediaMap.get(item.mediaId)
              : undefined;
          const showingUrl = activeAtt ? activeAtt.url : item.url;
          const showingKind = activeAtt ? activeAtt.kind : item.mediaType;
          const showingTitle = activeAtt ? activeAtt.label : item.title;
          const hasPrev = structureModal.index > 0;
          const hasNext = structureModal.index < structureModal.items.length - 1;

          return (
            <div className="space-y-4">
              {/* Switcher between Primary Media & Attached PDFs/PPTs/Links */}
              {(item.attachments?.length || 0) > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setStructureModal((s) => (s ? { ...s, activeAttachment: null } : null))}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      !activeAtt
                        ? 'bg-[#1CB5FF] text-black'
                        : 'border border-white/15 bg-white/[0.04] text-[#F1EEF8]/80 hover:bg-white/[0.1]'
                    }`}
                  >
                    <AttachmentIcon kind={item.mediaType || 'video'} />
                    Main: {item.title}
                  </button>
                  {item.attachments?.map((att) => (
                    <button
                      key={att.id}
                      type="button"
                      onClick={() =>
                        setStructureModal((s) => (s ? { ...s, activeAttachment: att } : null))
                      }
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        activeAtt?.id === att.id
                          ? 'bg-[#7B42F6] text-white'
                          : 'border border-white/15 bg-white/[0.04] text-[#F1EEF8]/80 hover:bg-white/[0.1]'
                      }`}
                    >
                      <AttachmentIcon kind={att.kind} />
                      {att.label}
                    </button>
                  ))}
                </div>
              )}

              <MediaSurface
                media={showingMedia}
                url={showingUrl}
                kind={showingKind}
                title={showingTitle}
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge variant="primary">
                    Item {structureModal.index + 1} of {structureModal.items.length}
                  </Badge>
                  {item.duration && <Badge variant="neutral">{item.duration}</Badge>}
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!hasPrev}
                    onClick={() =>
                      setStructureModal((prev) =>
                        prev
                          ? { ...prev, index: Math.max(0, prev.index - 1), activeAttachment: null }
                          : null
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
                      setStructureModal((prev) =>
                        prev
                          ? {
                              ...prev,
                              index: Math.min(prev.items.length - 1, prev.index + 1),
                              activeAttachment: null,
                            }
                          : null
                      )
                    }
                  >
                    Next <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              {item.description && (
                <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#A98BFF]">
                    Description
                  </h4>
                  <p className="mt-1.5 whitespace-pre-line text-sm text-[#F1EEF8]/85">
                    {item.description}
                  </p>
                </div>
              )}

              {item.body && (
                <ProtectedSurface showWatermark={false} className="rounded-xl border border-[#1CB5FF]/25 bg-[#080c1f]/90 p-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#1CB5FF]">
                    Notes / Transcript
                  </h4>
                  <div className="mt-2 max-h-60 overflow-y-auto whitespace-pre-line text-xs leading-relaxed text-[#F1EEF8]/80">
                    {item.body}
                  </div>
                </ProtectedSurface>
              )}
            </div>
          );
        })()}
      </Modal>

      {/* Legacy Video Section Modal */}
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
              <MediaSurface
                media={videoMedia}
                url={current.url}
                kind="video"
                title={current.title}
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Badge variant="primary">
                  Video {activeVideoModal.index + 1} of {activeVideoModal.videos.length}
                </Badge>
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
