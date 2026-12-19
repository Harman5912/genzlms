import React from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  BarChart3,
  FileText,
  Film,
  Image as ImageIcon,
  Layers,
  Link2,
  ListVideo,
  Network,
  Plus,
  Trash2,
  Type,
} from 'lucide-react';
import {
  CustomPageBlock,
  CustomPageBlockType,
  CustomPageVideoItem,
} from '@genz-lms/shared';
import { useCategories, useMediaLibrary, usePublishedNodes } from '../../hooks/useLmsData';
import { Button } from '../ui/Primitives';

const BLOCK_TYPES: Array<{
  type: CustomPageBlockType;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { type: 'text', label: 'Text', icon: Type },
  { type: 'video_section', label: 'Video Section', icon: ListVideo },
  { type: 'video', label: 'Single Video', icon: Film },
  { type: 'pdf', label: 'PDF', icon: FileText },
  { type: 'image', label: 'Image', icon: ImageIcon },
  { type: 'graph', label: 'Graph Subset', icon: Network },
  { type: 'structure', label: 'Structure', icon: Layers },
  { type: 'links', label: 'Links', icon: Link2 },
  { type: 'callout', label: 'Callout', icon: AlertCircle },
  { type: 'stats', label: 'Stats', icon: BarChart3 },
];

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
    case 'text':
      return { id, type, title: 'Section Heading', body: '' };
    case 'video_section':
      return {
        id,
        type,
        title: 'Section 1: Videos',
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
    case 'structure':
      return {
        id,
        type,
        title: 'Structured Overview',
        items: [{ id: `it_${Date.now()}`, title: 'Step 1', description: '', linkTo: '' }],
      };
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
  const { media } = useMediaLibrary(true);
  const { nodes } = usePublishedNodes(true);
  const categories = useCategories();

  const videoMedia = media.filter((m) => m.mediaType === 'video');
  const pdfMedia = media.filter((m) => m.mediaType === 'pdf');
  const imageMedia = media.filter((m) => m.mediaType === 'image');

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
          Page Builder Blocks ({blocks.length})
        </span>
      </div>

      {/* Add Block Palette */}
      <div className="flex flex-wrap gap-1.5">
        {BLOCK_TYPES.map(({ type, label, icon: Icon }) => (
          <button
            key={type}
            type="button"
            onClick={() => onChange([...blocks, createEmptyBlock(type)])}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-[#F1EEF8]/85 transition hover:border-[#1CB5FF]/50 hover:bg-[#1CB5FF]/15 hover:text-[#1CB5FF]"
          >
            <Plus className="h-3 w-3" />
            <Icon className="h-3 w-3" />
            {label}
          </button>
        ))}
      </div>

      {/* Existing Blocks */}
      {blocks.length === 0 ? (
        <p className="rounded-xl border border-dashed border-white/15 p-4 text-center text-[11px] text-[#F1EEF8]/50">
          No blocks added yet. Click any block type above (Text, Video, PDF, Image, Graph Subset, Structure, Links, Callout, or Stats) to design this page.
        </p>
      ) : (
        <div className="space-y-3">
          {blocks.map((block, idx) => {
            const meta = BLOCK_TYPES.find((t) => t.type === block.type);
            const Icon = meta?.icon || FileText;
            return (
              <div
                key={block.id}
                className="space-y-2.5 rounded-xl border border-[#7B42F6]/30 bg-[#080c1f]/75 p-3.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#A98BFF]">
                    <Icon className="h-3.5 w-3.5" />
                    {meta?.label || block.type} Block
                  </span>
                  <div className="flex items-center gap-1">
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
                      title="Remove Block"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  value={block.title || ''}
                  onChange={(e) => updateBlock(idx, { title: e.target.value })}
                  placeholder="Block title (optional)"
                  className="gz-input w-full rounded-lg px-2.5 py-1.5 text-xs"
                />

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

                    <div className="space-y-2.5">
                      {(block.videos || []).map((vid, vIdx) => {
                        const updateVideo = (patch: Partial<CustomPageVideoItem>) => {
                          updateBlock(idx, {
                            videos: (block.videos || []).map((item, j) =>
                              j === vIdx ? { ...item, ...patch } : item
                            ),
                          });
                        };
                        const moveVideo = (dir: -1 | 1) => {
                          const list = [...(block.videos || [])];
                          const target = vIdx + dir;
                          if (target < 0 || target >= list.length) return;
                          [list[vIdx], list[target]] = [list[target], list[vIdx]];
                          updateBlock(idx, { videos: list });
                        };
                        return (
                          <div
                            key={vid.id}
                            className="space-y-2 rounded-xl border border-[#1CB5FF]/25 bg-black/40 p-3"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#1CB5FF]">
                                Video {vIdx + 1}
                              </span>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={vIdx === 0}
                                  onClick={() => moveVideo(-1)}
                                  className="rounded p-1 text-[#F1EEF8]/60 hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                                  title="Move video up"
                                >
                                  <ArrowUp className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  disabled={vIdx === (block.videos || []).length - 1}
                                  onClick={() => moveVideo(1)}
                                  className="rounded p-1 text-[#F1EEF8]/60 hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                                  title="Move video down"
                                >
                                  <ArrowDown className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateBlock(idx, {
                                      videos: (block.videos || []).filter((_, j) => j !== vIdx),
                                    })
                                  }
                                  className="rounded p-1 text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                                  title="Remove video"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </div>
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
                              <select
                                value={vid.mediaId || ''}
                                onChange={(e) => updateVideo({ mediaId: e.target.value })}
                                className="gz-input w-full rounded-lg px-2.5 py-1.5 text-xs"
                              >
                                <option value="">-- Choose video from Media Library --</option>
                                {videoMedia.map((m) => (
                                  <option key={m.id} value={m.id}>
                                    {m.fileName}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="url"
                                value={vid.url || ''}
                                onChange={(e) => updateVideo({ url: e.target.value })}
                                placeholder="Or direct video URL (fallback)"
                                className="gz-input w-full rounded-lg px-2.5 py-1.5 text-xs"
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
                              rows={3}
                              value={vid.transcript || ''}
                              onChange={(e) => updateVideo({ transcript: e.target.value })}
                              placeholder="Video transcript (shown when learner opens the video)..."
                              className="gz-input w-full rounded-lg px-2.5 py-1.5 text-xs"
                            />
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
                          videos: [
                            ...(block.videos || []),
                            createEmptyVideoItem((block.videos || []).length + 1),
                          ],
                        })
                      }
                    >
                      <Plus className="h-3 w-3" /> Add Video to Section
                    </Button>
                  </div>
                )}

                {(block.type === 'video' || block.type === 'pdf' || block.type === 'image') && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[10px] text-[#F1EEF8]/60">
                        Select from Media Library
                      </label>
                      <select
                        value={block.mediaId || ''}
                        onChange={(e) => updateBlock(idx, { mediaId: e.target.value })}
                        className="gz-input w-full rounded-lg px-2.5 py-1.5 text-xs"
                      >
                        <option value="">-- Choose uploaded {block.type} --</option>
                        {(block.type === 'video'
                          ? videoMedia
                          : block.type === 'pdf'
                            ? pdfMedia
                            : imageMedia
                        ).map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.fileName}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-[10px] text-[#F1EEF8]/60">
                        Or Direct URL (optional fallback)
                      </label>
                      <input
                        type="url"
                        value={block.url || ''}
                        onChange={(e) => updateBlock(idx, { url: e.target.value })}
                        placeholder="https://..."
                        className="gz-input w-full rounded-lg px-2.5 py-1.5 text-xs"
                      />
                    </div>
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
                    <div>
                      <label className="mb-1 block text-[10px] text-[#F1EEF8]/60">
                        Filter Graph by Category (optional)
                      </label>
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
                    </div>
                    <div>
                      <label className="mb-1 block text-[10px] text-[#F1EEF8]/60">
                        Specific Nodes in This Graph Subset (hold Ctrl/Cmd for multiple)
                      </label>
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
                  </div>
                )}

                {block.type === 'structure' && (
                  <div className="space-y-2">
                    {(block.items || []).map((item, iIdx) => (
                      <div key={item.id} className="grid gap-2 rounded-lg border border-white/10 bg-black/30 p-2 sm:grid-cols-[1fr_1.5fr_1fr_auto]">
                        <input
                          type="text"
                          value={item.title}
                          onChange={(e) =>
                            updateBlock(idx, {
                              items: (block.items || []).map((it, j) =>
                                j === iIdx ? { ...it, title: e.target.value } : it
                              ),
                            })
                          }
                          placeholder="Card / Step title"
                          className="gz-input rounded-lg px-2 py-1 text-xs"
                        />
                        <input
                          type="text"
                          value={item.description}
                          onChange={(e) =>
                            updateBlock(idx, {
                              items: (block.items || []).map((it, j) =>
                                j === iIdx ? { ...it, description: e.target.value } : it
                              ),
                            })
                          }
                          placeholder="Description"
                          className="gz-input rounded-lg px-2 py-1 text-xs"
                        />
                        <input
                          type="text"
                          value={item.linkTo || ''}
                          onChange={(e) =>
                            updateBlock(idx, {
                              items: (block.items || []).map((it, j) =>
                                j === iIdx ? { ...it, linkTo: e.target.value } : it
                              ),
                            })
                          }
                          placeholder="Link (e.g. /node/abc)"
                          className="gz-input rounded-lg px-2 py-1 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateBlock(idx, {
                              items: (block.items || []).filter((_, j) => j !== iIdx),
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
                          items: [
                            ...(block.items || []),
                            { id: `it_${Date.now()}`, title: 'New Item', description: '', linkTo: '' },
                          ],
                        })
                      }
                    >
                      <Plus className="h-3 w-3" /> Add Item
                    </Button>
                  </div>
                )}

                {block.type === 'links' && (
                  <div className="space-y-2">
                    {(block.links || []).map((lk, lIdx) => (
                      <div key={lk.id} className="grid gap-2 rounded-lg border border-white/10 bg-black/30 p-2 sm:grid-cols-[1fr_1.5fr_auto]">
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
                      <div key={st.id} className="grid gap-2 rounded-lg border border-white/10 bg-black/30 p-2 sm:grid-cols-[1fr_1fr_auto]">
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
            );
          })}
        </div>
      )}
    </div>
  );
}
