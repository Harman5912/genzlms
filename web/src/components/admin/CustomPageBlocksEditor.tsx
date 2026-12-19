import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  BarChart3,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ClipboardList,
  FileText,
  Film,
  Image as ImageIcon,
  Layers,
  Link2,
  ListVideo,
  Network,
  Paperclip,
  Plus,
  Trash2,
  Type,
} from 'lucide-react';
import {
  AssignmentFileType,
  CustomPageAttachment,
  CustomPageAttachmentKind,
  CustomPageBlock,
  CustomPageBlockType,
  CustomPageStructureItem,
  CustomPageVideoItem,
  MediaItem,
} from '@genz-lms/shared';

const ASSIGNMENT_FILE_OPTIONS: Array<{ value: AssignmentFileType; label: string }> = [
  { value: 'ppt', label: 'PPT / Slides' },
  { value: 'pdf', label: 'PDF' },
  { value: 'video', label: 'Video' },
  { value: 'image', label: 'Screenshots / Images' },
  { value: 'doc', label: 'Docs / Sheets' },
  { value: 'any', label: 'Any File' },
];
import { useCategories, usePublishedNodes } from '../../hooks/useLmsData';
import { MediaPickerButton } from '../media/MediaPickerModal';
import { Button } from '../ui/Primitives';

const EXTRA_BLOCK_TYPES: Array<{
  type: CustomPageBlockType;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { type: 'graph', label: 'Graph Subset', icon: Network },
  { type: 'text', label: 'Text', icon: Type },
  { type: 'video_section', label: 'Video Section', icon: ListVideo },
  { type: 'video', label: 'Single Video', icon: Film },
  { type: 'pdf', label: 'PDF', icon: FileText },
  { type: 'image', label: 'Image', icon: ImageIcon },
  { type: 'links', label: 'Links', icon: Link2 },
  { type: 'callout', label: 'Callout', icon: AlertCircle },
  { type: 'stats', label: 'Stats', icon: BarChart3 },
];

const KIND_OPTIONS: Array<{ value: CustomPageAttachmentKind; label: string }> = [
  { value: 'video', label: 'Video' },
  { value: 'ppt', label: 'PPT / Slides' },
  { value: 'pdf', label: 'PDF' },
  { value: 'image', label: 'Image' },
  { value: 'doc', label: 'Document' },
  { value: 'link', label: 'Link' },
];

function mediaTypeToKind(mt: MediaItem['mediaType']): CustomPageAttachmentKind {
  if (mt === 'video') return 'video';
  if (mt === 'pdf') return 'pdf';
  if (mt === 'presentation') return 'ppt';
  if (mt === 'image') return 'image';
  return 'doc';
}

function createEmptyStructureItem(num = 1): CustomPageStructureItem {
  return {
    id: `it_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: `Item ${num}`,
    description: '',
    body: '',
    layout: 'split',
    mediaId: '',
    url: '',
    duration: '',
    attachments: [],
  };
}

function createEmptyAttachment(): CustomPageAttachment {
  return {
    id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    label: 'Resource',
    kind: 'pdf',
    mediaId: '',
    url: '',
  };
}

function createEmptyVideoItem(num = 1): CustomPageVideoItem {
  return {
    id: `vid_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: `Video ${num}`,
    description: '',
    transcript: '',
    mediaId: '',
    url: '',
    duration: '',
  };
}

function createEmptyBlock(type: CustomPageBlockType): CustomPageBlock {
  const id = `blk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  switch (type) {
    case 'structure':
      return {
        id,
        type,
        title: 'New Structure Section',
        body: '',
        items: [createEmptyStructureItem(1)],
      };
    case 'assignment':
      return {
        id,
        type,
        title: 'New Assignment',
        body: '',
        dueDate: '',
        maxPoints: 100,
        allowTextAnswer: true,
        allowedFileTypes: ['ppt', 'pdf', 'video', 'image', 'doc'],
      };
    case 'text':
      return { id, type, title: 'Section Heading', body: '' };
    case 'video_section':
      return {
        id,
        type,
        title: 'Video Section',
        body: '',
        videos: [createEmptyVideoItem(1)],
      };
    case 'video':
      return { id, type, title: 'Video Lesson', mediaId: '', url: '', caption: '' };
    case 'pdf':
      return { id, type, title: 'PDF Document', mediaId: '', url: '', caption: '' };
    case 'image':
      return { id, type, title: 'Image', mediaId: '', url: '', caption: '' };
    case 'graph':
      return { id, type, title: 'Knowledge Graph Subset', nodeIds: [], categoryId: '' };
    case 'links':
      return {
        id,
        type,
        title: 'Resources & Links',
        links: [{ id: `lk_${Date.now()}`, label: 'Open Resource', url: 'https://', description: '' }],
      };
    case 'callout':
      return { id, type, title: 'Notice', body: '', variant: 'info' };
    case 'stats':
      return {
        id,
        type,
        title: 'Key Metrics',
        stats: [{ id: `st_${Date.now()}`, label: 'Modules', value: '6' }],
      };
  }
}

export function CustomPageBlocksEditor({
  blocks,
  onChange,
}: {
  blocks: CustomPageBlock[];
  onChange: (next: CustomPageBlock[]) => void;
}) {
  const { nodes } = usePublishedNodes(true);
  const categories = useCategories();
  const [showMoreTypes, setShowMoreTypes] = useState(false);
  // Track which sections are expanded (all collapsed by default so pages stay clean & compact)
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const addBlock = (type: CustomPageBlockType) => {
    const nb = createEmptyBlock(type);
    onChange([...blocks, nb]);
    setExpandedIds((prev) => new Set(prev).add(nb.id));
  };

  const updateBlock = (idx: number, patch: Partial<CustomPageBlock>) => {
    onChange(blocks.map((b, i) => (i === idx ? { ...b, ...patch } : b)));
  };

  const moveBlock = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= blocks.length) return;
    const copy = [...blocks];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    onChange(copy);
  };

  const removeBlock = (idx: number) => {
    onChange(blocks.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-3 border-t border-white/10 pt-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#1CB5FF]">
          Page Structures ({blocks.length})
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {blocks.length > 0 && (
            <button
              type="button"
              onClick={() =>
                setExpandedIds(
                  expandedIds.size === blocks.length
                    ? new Set()
                    : new Set(blocks.map((b) => b.id))
                )
              }
              className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[11px] font-medium text-[#F1EEF8]/70 hover:bg-white/[0.08] cursor-pointer"
            >
              {expandedIds.size === blocks.length ? 'Collapse All' : 'Expand All'}
            </button>
          )}
          <Button
            type="button"
            variant="cyan"
            size="sm"
            onClick={() => addBlock('structure')}
          >
            <Plus className="h-3.5 w-3.5" /> Add Structure
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => addBlock('assignment')}
          >
            <ClipboardList className="h-3.5 w-3.5" /> Add Assignment
          </Button>
          <button
            type="button"
            onClick={() => setShowMoreTypes((v) => !v)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-medium text-[#F1EEF8]/80 hover:bg-white/[0.1]"
          >
            More blocks
            {showMoreTypes ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          </button>
        </div>
      </div>

      {showMoreTypes && (
        <div className="flex flex-wrap gap-1.5 rounded-xl border border-white/10 bg-black/30 p-2.5">
          {EXTRA_BLOCK_TYPES.map(({ type, label, icon: Icon }) => (
            <button
              key={type}
              type="button"
              onClick={() => addBlock(type)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-[#F1EEF8]/85 transition hover:border-[#1CB5FF]/50 hover:bg-[#1CB5FF]/15 hover:text-[#1CB5FF]"
            >
              <Plus className="h-3 w-3" />
              <Icon className="h-3 w-3" />
              {label}
            </button>
          ))}
        </div>
      )}

      {blocks.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/15 p-5 text-center text-xs text-[#F1EEF8]/55">
          Click <strong className="text-[#1CB5FF]">+ Add Structure Section</strong> to build rich sections containing videos, PPTs, PDFs, images, descriptions, transcripts, and linked attachments.
        </div>
      ) : (
        <div className="space-y-4">
          {blocks.map((block, idx) => {
            const extraMeta = EXTRA_BLOCK_TYPES.find((t) => t.type === block.type);
            const Icon =
              block.type === 'structure'
                ? Layers
                : block.type === 'assignment'
                  ? ClipboardList
                  : extraMeta?.icon || FileText;
            const blockLabel =
              block.type === 'structure'
                ? 'Structure'
                : block.type === 'assignment'
                  ? 'Assignment'
                  : extraMeta?.label || block.type;
            const isExpanded = expandedIds.has(block.id);

            return (
              <div
                key={block.id}
                className="rounded-2xl border border-[#7B42F6]/35 bg-[#080c1f]/80 text-xs shadow-lg overflow-hidden"
              >
                <div className="flex items-center justify-between gap-2 px-4 py-3 hover:bg-white/[0.03]">
                  <button
                    type="button"
                    onClick={() => toggleExpand(block.id)}
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                  >
                    {isExpanded ? (
                      <ChevronDown className="h-4 w-4 shrink-0 text-[#1CB5FF]" />
                    ) : (
                      <ChevronRight className="h-4 w-4 shrink-0 text-[#F1EEF8]/55" />
                    )}
                    <Icon className="h-4 w-4 shrink-0 text-[#1CB5FF]" />
                    <span className="truncate font-display text-xs font-bold text-[#F8F7FB]">
                      {block.title || `${blockLabel} #${idx + 1}`}
                    </span>
                    <span className="shrink-0 rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[10px] font-medium text-[#A98BFF]">
                      {blockLabel}
                      {block.type === 'structure' ? ` • ${(block.items || []).length} items` : ''}
                    </span>
                  </button>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveBlock(idx, -1)}
                      className="rounded p-1 text-[#F1EEF8]/60 hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                      title="Move Up"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === blocks.length - 1}
                      onClick={() => moveBlock(idx, 1)}
                      className="rounded p-1 text-[#F1EEF8]/60 hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                      title="Move Down"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeBlock(idx)}
                      className="rounded p-1 text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                      title="Remove Section"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="space-y-3 border-t border-white/10 p-4">
                <input
                  type="text"
                  value={block.title || ''}
                  onChange={(e) => updateBlock(idx, { title: e.target.value })}
                  placeholder="Section heading..."
                  className="gz-input w-full rounded-xl px-3 py-2 text-xs font-semibold"
                />

                {block.type === 'assignment' && (
                  <div className="space-y-3">
                    <textarea
                      rows={3}
                      value={block.body || ''}
                      onChange={(e) => updateBlock(idx, { body: e.target.value })}
                      placeholder="Assignment task instructions, requirements, and grading guidelines..."
                      className="gz-input w-full rounded-xl px-3 py-2 text-xs"
                    />
                    <div className="grid gap-2 sm:grid-cols-3">
                      <div>
                        <label className="mb-1 block text-[10px] text-[#F1EEF8]/60">Due Date (optional)</label>
                        <input
                          type="date"
                          value={block.dueDate || ''}
                          onChange={(e) => updateBlock(idx, { dueDate: e.target.value })}
                          className="gz-input w-full rounded-lg px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[10px] text-[#F1EEF8]/60">Max Score (points)</label>
                        <input
                          type="number"
                          min={0}
                          value={block.maxPoints ?? 100}
                          onChange={(e) => updateBlock(idx, { maxPoints: Number(e.target.value) })}
                          className="gz-input w-full rounded-lg px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <label className="mt-4 flex cursor-pointer items-center gap-2 text-xs text-[#F1EEF8]/85">
                        <input
                          type="checkbox"
                          checked={block.allowTextAnswer !== false}
                          onChange={(e) => updateBlock(idx, { allowTextAnswer: e.target.checked })}
                        />
                        Allow written answer
                      </label>
                    </div>
                    <div>
                      <label className="mb-1.5 block text-[10px] font-semibold uppercase tracking-wider text-[#A98BFF]">
                        Allowed Upload File Types
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {ASSIGNMENT_FILE_OPTIONS.map((opt) => {
                          const list = block.allowedFileTypes || ['ppt', 'pdf', 'video', 'image', 'doc'];
                          const checked = list.includes(opt.value);
                          return (
                            <label
                              key={opt.value}
                              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] transition ${
                                checked
                                  ? 'border-[#1CB5FF]/50 bg-[#1CB5FF]/15 text-[#1CB5FF]'
                                  : 'border-white/10 bg-white/[0.03] text-[#F1EEF8]/70'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => {
                                  const next = checked
                                    ? list.filter((x) => x !== opt.value)
                                    : [...list, opt.value];
                                  updateBlock(idx, { allowedFileTypes: next });
                                }}
                              />
                              <span>{opt.label}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* =================================================================
                    UNIFIED STRUCTURE SECTION (Videos, PPTs, PDFs, Images, Text, Links)
                   ================================================================= */}
                {block.type === 'structure' && (
                  <div className="space-y-3">
                    <textarea
                      rows={2}
                      value={block.body || ''}
                      onChange={(e) => updateBlock(idx, { body: e.target.value })}
                      placeholder="Optional intro text for this structure..."
                      className="gz-input w-full rounded-xl px-3 py-2 text-xs"
                    />

                    <div className="space-y-3">
                      {(block.items || []).map((item, iIdx) => {
                        const updateItem = (patch: Partial<CustomPageStructureItem>) => {
                          updateBlock(idx, {
                            items: (block.items || []).map((it, j) =>
                              j === iIdx ? { ...it, ...patch } : it
                            ),
                          });
                        };
                        const moveItem = (dir: -1 | 1) => {
                          const list = [...(block.items || [])];
                          const target = iIdx + dir;
                          if (target < 0 || target >= list.length) return;
                          [list[iIdx], list[target]] = [list[target], list[iIdx]];
                          updateBlock(idx, { items: list });
                        };
                        const attachments = item.attachments || [];

                        return (
                          <div
                            key={item.id}
                            className="space-y-3 rounded-xl border border-[#1CB5FF]/25 bg-black/45 p-3.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#1CB5FF]">
                                Item {iIdx + 1}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <select
                                  value={item.layout || 'split'}
                                  onChange={(e) =>
                                    updateItem({ layout: e.target.value as 'card' | 'split' | 'stacked' })
                                  }
                                  className="gz-input rounded-lg px-2 py-1 text-[10px]"
                                  title="Display layout"
                                >
                                  <option value="split">Layout: Side-by-Side</option>
                                  <option value="card">Layout: Card Grid</option>
                                  <option value="stacked">Layout: Full Stacked</option>
                                </select>
                                <button
                                  type="button"
                                  disabled={iIdx === 0}
                                  onClick={() => moveItem(-1)}
                                  className="rounded p-1 text-[#F1EEF8]/60 hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowUp className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  disabled={iIdx === (block.items || []).length - 1}
                                  onClick={() => moveItem(1)}
                                  className="rounded p-1 text-[#F1EEF8]/60 hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowDown className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateBlock(idx, {
                                      items: (block.items || []).filter((_, j) => j !== iIdx),
                                    })
                                  }
                                  className="rounded p-1 text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </div>
                            </div>

                            <div className="grid gap-2 sm:grid-cols-[2fr_1fr_1fr]">
                              <input
                                type="text"
                                value={item.title}
                                onChange={(e) => updateItem({ title: e.target.value })}
                                placeholder="Item title"
                                className="gz-input rounded-lg px-2.5 py-1.5 text-xs"
                              />
                              <select
                                value={item.mediaType || 'video'}
                                onChange={(e) =>
                                  updateItem({ mediaType: e.target.value as CustomPageAttachmentKind })
                                }
                                className="gz-input rounded-lg px-2.5 py-1.5 text-xs"
                              >
                                {KIND_OPTIONS.map((k) => (
                                  <option key={k.value} value={k.value}>
                                    {k.label}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="text"
                                value={item.duration || ''}
                                onChange={(e) => updateItem({ duration: e.target.value })}
                                placeholder="Duration (e.g. 12:30)"
                                className="gz-input rounded-lg px-2.5 py-1.5 text-xs"
                              />
                            </div>

                            {/* Primary Media via Pop-up Gallery Picker */}
                            <div className="grid gap-2 sm:grid-cols-2">
                              <div>
                                <label className="mb-1 block text-[10px] text-[#A98BFF]">
                                  Primary Media (Video, PPT, PDF, Image, Doc)
                                </label>
                                <MediaPickerButton
                                  mediaId={item.mediaId}
                                  initialType="all"
                                  label="Select Media from Gallery"
                                  onSelect={(m) =>
                                    updateItem({
                                      mediaId: m.id,
                                      mediaType: mediaTypeToKind(m.mediaType),
                                    })
                                  }
                                  onClear={() => updateItem({ mediaId: '' })}
                                />
                              </div>
                              <div>
                                <label className="mb-1 block text-[10px] text-[#F1EEF8]/55">
                                  Or Direct URL / Internal Link (optional)
                                </label>
                                <input
                                  type="text"
                                  value={item.url || item.linkTo || ''}
                                  onChange={(e) => updateItem({ url: e.target.value, linkTo: e.target.value })}
                                  placeholder="https://... or /node/abc"
                                  className="gz-input w-full rounded-xl px-3 py-2.5 text-xs"
                                />
                              </div>
                            </div>

                            <textarea
                              rows={2}
                              value={item.description}
                              onChange={(e) => updateItem({ description: e.target.value })}
                              placeholder="Short description shown beside the media..."
                              className="gz-input w-full rounded-lg px-2.5 py-1.5 text-xs"
                            />
                            <textarea
                              rows={3}
                              value={item.body || ''}
                              onChange={(e) => updateItem({ body: e.target.value })}
                              placeholder="Full notes / transcript / text output (shown inside the expanded viewer)..."
                              className="gz-input w-full rounded-lg px-2.5 py-1.5 text-xs"
                            />

                            {/* Attached PDFs / PPTs / Videos / Links */}
                            <div className="space-y-2 rounded-xl border border-white/10 bg-white/[0.02] p-2.5">
                              <div className="flex items-center justify-between">
                                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#A98BFF]">
                                  <Paperclip className="h-3 w-3" /> Attached PDFs, PPTs, Images &amp; Links ({attachments.length})
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateItem({ attachments: [...attachments, createEmptyAttachment()] })
                                  }
                                  className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#1CB5FF]/35 bg-[#1CB5FF]/10 px-2 py-0.5 text-[10px] font-semibold text-[#1CB5FF] hover:bg-[#1CB5FF]/20"
                                >
                                  <Plus className="h-3 w-3" /> Add Attachment
                                </button>
                              </div>

                              {attachments.map((att, aIdx) => {
                                const updateAtt = (patch: Partial<CustomPageAttachment>) => {
                                  updateItem({
                                    attachments: attachments.map((x, j) =>
                                      j === aIdx ? { ...x, ...patch } : x
                                    ),
                                  });
                                };
                                return (
                                  <div
                                    key={att.id}
                                    className="grid gap-2 rounded-lg border border-white/10 bg-black/40 p-2 sm:grid-cols-[100px_1fr_1.4fr_1fr_auto]"
                                  >
                                    <select
                                      value={att.kind}
                                      onChange={(e) =>
                                        updateAtt({ kind: e.target.value as CustomPageAttachmentKind })
                                      }
                                      className="gz-input rounded-lg px-2 py-1 text-[11px]"
                                    >
                                      {KIND_OPTIONS.map((k) => (
                                        <option key={k.value} value={k.value}>
                                          {k.label}
                                        </option>
                                      ))}
                                    </select>
                                    <input
                                      type="text"
                                      value={att.label}
                                      onChange={(e) => updateAtt({ label: e.target.value })}
                                      placeholder="Label (e.g. Slide Deck)"
                                      className="gz-input rounded-lg px-2 py-1 text-[11px]"
                                    />
                                    <MediaPickerButton
                                      compact
                                      mediaId={att.mediaId}
                                      initialType={
                                        att.kind === 'ppt'
                                          ? 'presentation'
                                          : att.kind === 'pdf'
                                            ? 'pdf'
                                            : att.kind === 'video'
                                              ? 'video'
                                              : att.kind === 'image'
                                                ? 'image'
                                                : 'all'
                                      }
                                      label="Pick File"
                                      onSelect={(m) =>
                                        updateAtt({
                                          mediaId: m.id,
                                          kind: mediaTypeToKind(m.mediaType),
                                          label: att.label === 'Resource' ? m.fileName : att.label,
                                        })
                                      }
                                      onClear={() => updateAtt({ mediaId: '' })}
                                    />
                                    <input
                                      type="text"
                                      value={att.url || ''}
                                      onChange={(e) => updateAtt({ url: e.target.value })}
                                      placeholder="Or URL..."
                                      className="gz-input rounded-lg px-2 py-1 text-[11px]"
                                    />
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateItem({
                                          attachments: attachments.filter((_, j) => j !== aIdx),
                                        })
                                      }
                                      className="rounded px-1.5 text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        updateBlock(idx, {
                          items: [
                            ...(block.items || []),
                            createEmptyStructureItem((block.items || []).length + 1),
                          ],
                        })
                      }
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Item to Structure
                    </Button>
                  </div>
                )}

                {(block.type === 'text' || block.type === 'callout') && (
                  <>
                    {block.type === 'callout' && (
                      <select
                        value={block.variant || 'info'}
                        onChange={(e) =>
                          updateBlock(idx, { variant: e.target.value as 'info' | 'warning' | 'success' })
                        }
                        className="gz-input rounded-lg px-2.5 py-1.5 text-xs"
                      >
                        <option value="info">Info (Cyan)</option>
                        <option value="warning">Warning (Amber)</option>
                        <option value="success">Success (Emerald)</option>
                      </select>
                    )}
                    <textarea
                      rows={3}
                      value={block.body || ''}
                      onChange={(e) => updateBlock(idx, { body: e.target.value })}
                      placeholder="Write text content for this section..."
                      className="gz-input w-full rounded-lg px-2.5 py-1.5 text-xs"
                    />
                  </>
                )}

                {block.type === 'video_section' && (
                  <div className="space-y-3">
                    <textarea
                      rows={2}
                      value={block.body || ''}
                      onChange={(e) => updateBlock(idx, { body: e.target.value })}
                      placeholder="Optional section description..."
                      className="gz-input w-full rounded-lg px-2.5 py-1.5 text-xs"
                    />
                    {(block.videos || []).map((vid, vIdx) => {
                      const updateVideo = (patch: Partial<CustomPageVideoItem>) => {
                        updateBlock(idx, {
                          videos: (block.videos || []).map((item, j) =>
                            j === vIdx ? { ...item, ...patch } : item
                          ),
                        });
                      };
                      return (
                        <div key={vid.id} className="space-y-2 rounded-xl border border-[#1CB5FF]/25 bg-black/40 p-3">
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-[10px] font-bold uppercase text-[#1CB5FF]">
                              Video {vIdx + 1}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateBlock(idx, {
                                  videos: (block.videos || []).filter((_, j) => j !== vIdx),
                                })
                              }
                              className="text-rose-400 hover:bg-rose-500/15 rounded p-1 cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                          <div className="grid gap-2 sm:grid-cols-[2fr_1fr]">
                            <input
                              type="text"
                              value={vid.title}
                              onChange={(e) => updateVideo({ title: e.target.value })}
                              placeholder="Video title"
                              className="gz-input rounded-lg px-2.5 py-1.5 text-xs"
                            />
                            <input
                              type="text"
                              value={vid.duration || ''}
                              onChange={(e) => updateVideo({ duration: e.target.value })}
                              placeholder="Duration (e.g. 12:40)"
                              className="gz-input rounded-lg px-2.5 py-1.5 text-xs"
                            />
                          </div>
                          <div className="grid gap-2 sm:grid-cols-2">
                            <MediaPickerButton
                              mediaId={vid.mediaId}
                              initialType="video"
                              label="Pick Video from Gallery"
                              onSelect={(m) => updateVideo({ mediaId: m.id })}
                              onClear={() => updateVideo({ mediaId: '' })}
                            />
                            <input
                              type="url"
                              value={vid.url || ''}
                              onChange={(e) => updateVideo({ url: e.target.value })}
                              placeholder="Or direct video URL"
                              className="gz-input rounded-xl px-2.5 py-2 text-xs"
                            />
                          </div>
                          <textarea
                            rows={2}
                            value={vid.description || ''}
                            onChange={(e) => updateVideo({ description: e.target.value })}
                            placeholder="Video description..."
                            className="gz-input w-full rounded-lg px-2.5 py-1.5 text-xs"
                          />
                          <textarea
                            rows={2}
                            value={vid.transcript || ''}
                            onChange={(e) => updateVideo({ transcript: e.target.value })}
                            placeholder="Transcript..."
                            className="gz-input w-full rounded-lg px-2.5 py-1.5 text-xs"
                          />
                        </div>
                      );
                    })}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        updateBlock(idx, {
                          videos: [
                            ...(block.videos || []),
                            createEmptyVideoItem((block.videos || []).length + 1),
                          ],
                        })
                      }
                    >
                      <Plus className="h-3 w-3" /> Add Video
                    </Button>
                  </div>
                )}

                {(block.type === 'video' || block.type === 'pdf' || block.type === 'image') && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    <MediaPickerButton
                      mediaId={block.mediaId}
                      initialType={block.type}
                      label={`Pick ${block.type.toUpperCase()} from Gallery`}
                      onSelect={(m) => updateBlock(idx, { mediaId: m.id })}
                      onClear={() => updateBlock(idx, { mediaId: '' })}
                    />
                    <input
                      type="url"
                      value={block.url || ''}
                      onChange={(e) => updateBlock(idx, { url: e.target.value })}
                      placeholder="Or direct URL (optional fallback)"
                      className="gz-input w-full rounded-xl px-2.5 py-2 text-xs"
                    />
                    <input
                      type="text"
                      value={block.caption || ''}
                      onChange={(e) => updateBlock(idx, { caption: e.target.value })}
                      placeholder="Caption (optional)"
                      className="gz-input rounded-lg px-2.5 py-1.5 text-xs sm:col-span-2"
                    />
                  </div>
                )}

                {block.type === 'graph' && (
                  <div className="space-y-2">
                    <select
                      value={block.categoryId || ''}
                      onChange={(e) => updateBlock(idx, { categoryId: e.target.value })}
                      className="gz-input w-full rounded-lg px-2.5 py-1.5 text-xs"
                    >
                      <option value="">All Categories (or choose nodes below)</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <select
                      multiple
                      value={block.nodeIds || []}
                      onChange={(e) =>
                        updateBlock(idx, {
                          nodeIds: Array.from(e.target.selectedOptions).map((o) => o.value),
                        })
                      }
                      className="gz-input h-24 w-full rounded-lg px-2.5 py-1.5 text-xs"
                    >
                      {nodes.map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.title}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {block.type === 'links' && (
                  <div className="space-y-2">
                    {(block.links || []).map((lk, lIdx) => (
                      <div key={lk.id} className="grid gap-2 sm:grid-cols-[1fr_1.5fr_auto]">
                        <input
                          type="text"
                          value={lk.label}
                          onChange={(e) =>
                            updateBlock(idx, {
                              links: (block.links || []).map((x, j) =>
                                j === lIdx ? { ...x, label: e.target.value } : x
                              ),
                            })
                          }
                          placeholder="Button label"
                          className="gz-input rounded-lg px-2 py-1 text-xs"
                        />
                        <input
                          type="text"
                          value={lk.url}
                          onChange={(e) =>
                            updateBlock(idx, {
                              links: (block.links || []).map((x, j) =>
                                j === lIdx ? { ...x, url: e.target.value } : x
                              ),
                            })
                          }
                          placeholder="https://... or /courses"
                          className="gz-input rounded-lg px-2 py-1 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateBlock(idx, {
                              links: (block.links || []).filter((_, j) => j !== lIdx),
                            })
                          }
                          className="text-rose-400 hover:bg-rose-500/15 rounded px-1.5 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        updateBlock(idx, {
                          links: [
                            ...(block.links || []),
                            { id: `lk_${Date.now()}`, label: 'New Link', url: 'https://' },
                          ],
                        })
                      }
                    >
                      <Plus className="h-3 w-3" /> Add Link
                    </Button>
                  </div>
                )}

                {block.type === 'stats' && (
                  <div className="space-y-2">
                    {(block.stats || []).map((st, sIdx) => (
                      <div key={st.id} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                        <input
                          type="text"
                          value={st.label}
                          onChange={(e) =>
                            updateBlock(idx, {
                              stats: (block.stats || []).map((x, j) =>
                                j === sIdx ? { ...x, label: e.target.value } : x
                              ),
                            })
                          }
                          placeholder="Metric label"
                          className="gz-input rounded-lg px-2 py-1 text-xs"
                        />
                        <input
                          type="text"
                          value={st.value}
                          onChange={(e) =>
                            updateBlock(idx, {
                              stats: (block.stats || []).map((x, j) =>
                                j === sIdx ? { ...x, value: e.target.value } : x
                              ),
                            })
                          }
                          placeholder="Value (e.g. 95%)"
                          className="gz-input rounded-lg px-2 py-1 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateBlock(idx, {
                              stats: (block.stats || []).filter((_, j) => j !== sIdx),
                            })
                          }
                          className="text-rose-400 hover:bg-rose-500/15 rounded px-1.5 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        updateBlock(idx, {
                          stats: [
                            ...(block.stats || []),
                            { id: `st_${Date.now()}`, label: 'Label', value: '0' },
                          ],
                        })
                      }
                    >
                      <Plus className="h-3 w-3" /> Add Metric
                    </Button>
                  </div>
                )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
