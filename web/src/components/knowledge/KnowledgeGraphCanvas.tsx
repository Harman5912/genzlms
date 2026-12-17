import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Expand,
  Maximize2,
  Minimize2,
  Plus,
  Search,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  LearningNode,
  LearningProgress,
  NodeRelationship,
  RelationshipType,
} from '@genz-lms/shared';
import { RELATIONSHIP_LABELS } from '../../lib/format';
import { Badge, Button, Card } from '../ui/Primitives';

interface PositionedNode {
  node: LearningNode;
  x: number;
  y: number;
}

export function KnowledgeGraphCanvas({
  nodes,
  relationships,
  progressMap,
  editorMode = false,
  onCreateRelationship,
  onDeleteRelationship,
}: {
  nodes: LearningNode[];
  relationships: NodeRelationship[];
  progressMap?: Map<string, LearningProgress>;
  editorMode?: boolean;
  onCreateRelationship?: (input: {
    sourceNodeId: string;
    targetNodeId: string;
    relationshipType: RelationshipType;
  }) => Promise<void>;
  onDeleteRelationship?: (relId: string) => Promise<void>;
}) {
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(nodes[0]?.id || null);
  const [focusNeighborhood, setFocusNeighborhood] = useState(false);
  const [graphSearch, setGraphSearch] = useState('');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState<{ startX: number; startY: number } | null>(null);

  const [connectTargetId, setConnectTargetId] = useState('');
  const [connectType, setConnectType] = useState<RelationshipType>('related_to');
  const [savingRel, setSavingRel] = useState(false);

  const visibleData = useMemo(() => {
    if (!focusNeighborhood || !selectedNodeId) {
      return { visibleNodes: nodes, visibleRels: relationships };
    }
    const neighborIds = new Set<string>([selectedNodeId]);
    const rels = relationships.filter((r) => {
      if (r.sourceNodeId === selectedNodeId || r.targetNodeId === selectedNodeId) {
        neighborIds.add(r.sourceNodeId);
        neighborIds.add(r.targetNodeId);
        return true;
      }
      return false;
    });
    return {
      visibleNodes: nodes.filter((n) => neighborIds.has(n.id)),
      visibleRels: rels,
    };
  }, [nodes, relationships, focusNeighborhood, selectedNodeId]);

  const layout = useMemo(() => {
    const count = visibleData.visibleNodes.length;
    const width = 960;
    const height = 580;
    const cx = width / 2;
    const cy = height / 2;

    const byCat = new Map<string, LearningNode[]>();
    for (const n of visibleData.visibleNodes) {
      const key = n.categoryId || 'general';
      const arr = byCat.get(key) || [];
      arr.push(n);
      byCat.set(key, arr);
    }

    const categories = Array.from(byCat.keys());
    const positioned = new Map<string, PositionedNode>();

    if (count === 1) {
      const only = visibleData.visibleNodes[0];
      positioned.set(only.id, { node: only, x: cx, y: cy });
    } else {
      let globalIdx = 0;
      categories.forEach((cat, catIdx) => {
        const list = byCat.get(cat) || [];
        const clusterAngle = (catIdx / Math.max(1, categories.length)) * Math.PI * 2;
        const clusterDist = categories.length > 1 ? 155 : 0;
        const clusterX = cx + Math.cos(clusterAngle) * clusterDist;
        const clusterY = cy + Math.sin(clusterAngle) * clusterDist * 0.78;

        list.forEach((node, i) => {
          const localAngle =
            (i / Math.max(1, list.length)) * Math.PI * 2 + globalIdx * 0.25;
          const localR = list.length === 1 ? 0 : Math.min(130, 55 + list.length * 14);
          const x = Math.max(90, Math.min(width - 90, clusterX + Math.cos(localAngle) * localR));
          const y = Math.max(70, Math.min(height - 70, clusterY + Math.sin(localAngle) * localR));
          positioned.set(node.id, { node, x, y });
          globalIdx += 1;
        });
      });
    }

    return { width, height, positioned };
  }, [visibleData.visibleNodes]);

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) || null;
  const searchLower = graphSearch.trim().toLowerCase();

  const relatedEdges = useMemo(() => {
    if (!selectedNodeId) return [];
    return relationships.filter(
      (r) => r.sourceNodeId === selectedNodeId || r.targetNodeId === selectedNodeId
    );
  }, [relationships, selectedNodeId]);

  const handleAddRel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedNodeId || !connectTargetId || !onCreateRelationship) return;
    setSavingRel(true);
    try {
      await onCreateRelationship({
        sourceNodeId: selectedNodeId,
        targetNodeId: connectTargetId,
        relationshipType: connectType,
      });
      setConnectTargetId('');
    } finally {
      setSavingRel(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="lg:col-span-8">
        <div className="gz-glow-card overflow-hidden rounded-2xl">
          {/* Graph Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#080c1f]/90 px-4 py-3">
            <div className="relative flex-1 min-w-[180px] max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#A98BFF]" />
              <input
                type="search"
                value={graphSearch}
                onChange={(e) => setGraphSearch(e.target.value)}
                placeholder="Highlight node in graph..."
                className="gz-input w-full rounded-lg py-1.5 pl-8 pr-3 text-xs"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setFocusNeighborhood((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition cursor-pointer ${
                  focusNeighborhood
                    ? 'border-[#1CB5FF]/60 bg-[#1CB5FF]/20 text-[#1CB5FF]'
                    : 'border-white/15 bg-white/[0.06] text-[#F1EEF8]/85 hover:bg-white/[0.12]'
                }`}
              >
                {focusNeighborhood ? (
                  <>
                    <Maximize2 className="h-3.5 w-3.5" /> Show All
                  </>
                ) : (
                  <>
                    <Minimize2 className="h-3.5 w-3.5" /> Focus Selected
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2, Number((z + 0.15).toFixed(2))))}
                className="rounded-lg border border-white/15 bg-white/[0.06] p-1.5 text-[#F1EEF8]/85 hover:bg-white/[0.12] cursor-pointer"
                title="Zoom in"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}
                className="rounded-lg border border-white/15 bg-white/[0.06] p-1.5 text-[#F1EEF8]/85 hover:bg-white/[0.12] cursor-pointer"
                title="Zoom out"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setPan({ x: 0, y: 0 });
                }}
                className="rounded-lg border border-white/15 bg-white/[0.06] p-1.5 text-[#F1EEF8]/85 hover:bg-white/[0.12] cursor-pointer"
                title="Reset view"
              >
                <Expand className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Interactive SVG Canvas */}
          <div
            className="relative h-[500px] w-full cursor-grab active:cursor-grabbing select-none overflow-hidden bg-[#040610]/90"
            onMouseDown={(e) => setDragging({ startX: e.clientX - pan.x, startY: e.clientY - pan.y })}
            onMouseMove={(e) => {
              if (!dragging) return;
              setPan({ x: e.clientX - dragging.startX, y: e.clientY - dragging.startY });
            }}
            onMouseUp={() => setDragging(null)}
            onMouseLeave={() => setDragging(null)}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(circle at 50% 48%, rgba(123, 66, 246, 0.16) 0%, rgba(28, 181, 255, 0.08) 40%, transparent 72%)',
              }}
            />

            <svg viewBox={`0 0 ${layout.width} ${layout.height}`} className="relative z-10 h-full w-full">
              <defs>
                <linearGradient id="gz-edge-glow" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#1CB5FF" />
                  <stop offset="100%" stopColor="#D938E8" />
                </linearGradient>
                <marker
                  id="arrow-default"
                  viewBox="0 0 10 10"
                  refX="22"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#7B42F6" />
                </marker>
                <marker
                  id="arrow-prereq"
                  viewBox="0 0 10 10"
                  refX="22"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#1CB5FF" />
                </marker>
              </defs>

              <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
                {visibleData.visibleRels.map((rel) => {
                  const src = layout.positioned.get(rel.sourceNodeId);
                  const tgt = layout.positioned.get(rel.targetNodeId);
                  if (!src || !tgt) return null;

                  const isHighlighted =
                    rel.sourceNodeId === selectedNodeId || rel.targetNodeId === selectedNodeId;
                  const isPrereq = rel.relationshipType === 'prerequisite_of';

                  return (
                    <g key={rel.id}>
                      <line
                        x1={src.x}
                        y1={src.y}
                        x2={tgt.x}
                        y2={tgt.y}
                        stroke={isHighlighted ? '#1CB5FF' : 'rgba(123, 66, 246, 0.42)'}
                        strokeWidth={isHighlighted ? 2.4 : 1.3}
                        strokeDasharray={isPrereq ? '5,4' : undefined}
                        markerEnd={isPrereq ? 'url(#arrow-prereq)' : 'url(#arrow-default)'}
                        opacity={selectedNodeId && !isHighlighted ? 0.32 : 0.92}
                      />
                      {isHighlighted && (
                        <text
                          x={(src.x + tgt.x) / 2}
                          y={(src.y + tgt.y) / 2 - 6}
                          textAnchor="middle"
                          className="fill-[#1CB5FF] text-[9px] font-mono"
                        >
                          {RELATIONSHIP_LABELS[rel.relationshipType]}
                        </text>
                      )}
                    </g>
                  );
                })}

                {Array.from(layout.positioned.values()).map(({ node, x, y }) => {
                  const isSelected = node.id === selectedNodeId;
                  const prog = progressMap?.get(node.id);
                  const isCompleted = prog?.completed;
                  const isStarted = !isCompleted && (prog?.progressPercent || 0) > 0;
                  const matchesSearch =
                    searchLower.length > 0 &&
                    (node.title.toLowerCase().includes(searchLower) ||
                      node.tags.some((t) => t.toLowerCase().includes(searchLower)));

                  const ringColor = isCompleted
                    ? '#10B981'
                    : isStarted
                      ? '#F59E0B'
                      : isSelected
                        ? '#1CB5FF'
                        : '#7B42F6';

                  return (
                    <g
                      key={node.id}
                      transform={`translate(${x}, ${y})`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedNodeId(node.id);
                      }}
                      className="cursor-pointer"
                    >
                      {(isSelected || matchesSearch) && (
                        <circle
                          r={25}
                          fill="none"
                          stroke={matchesSearch ? '#FACC15' : '#1CB5FF'}
                          strokeWidth={2}
                          opacity={0.78}
                        />
                      )}
                      <circle
                        r={16}
                        fill={isSelected ? '#7B42F6' : '#0A0E22'}
                        stroke={ringColor}
                        strokeWidth={2.8}
                      />
                      <text
                        y={3}
                        textAnchor="middle"
                        className="fill-white text-[9px] font-mono font-semibold"
                      >
                        {node.contentType.slice(0, 3).toUpperCase()}
                      </text>
                      <text
                        y={32}
                        textAnchor="middle"
                        className="fill-[#F8F7FB] text-[11px] font-medium"
                      >
                        {node.title.length > 22 ? `${node.title.slice(0, 20)}…` : node.title}
                      </text>
                    </g>
                  );
                })}
              </g>
            </svg>

            {/* Legend */}
            <div className="pointer-events-none absolute bottom-3 left-3 z-20 flex flex-wrap gap-3 rounded-xl border border-white/15 bg-[#080c1f]/90 px-3 py-1.5 text-[11px] text-[#F1EEF8]/80 backdrop-blur-md">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" /> Completed
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400" /> In Progress
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#1CB5FF]" /> Selected
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Inspector / Relationship Editor Sidebar */}
      <div className="space-y-4 lg:col-span-4">
        <Card className="p-5">
          {selectedNode ? (
            <>
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="primary">{selectedNode.contentType}</Badge>
                  <Badge variant="neutral">{selectedNode.difficulty}</Badge>
                </div>
                {progressMap?.get(selectedNode.id)?.completed && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-300">
                    <CheckCircle2 className="h-4 w-4" /> Completed
                  </span>
                )}
              </div>

              <h3 className="mt-3 font-display text-lg font-bold text-[#F8F7FB]">
                {selectedNode.title}
              </h3>
              <p className="mt-1.5 text-sm text-[#F1EEF8]/75">{selectedNode.shortDescription}</p>

              <div className="mt-4 flex flex-wrap gap-2">
                <Link
                  to={`/node/${selectedNode.id}`}
                  className="gz-cyan-cta inline-flex items-center justify-center rounded-xl px-4 py-2 text-xs"
                >
                  Open Lesson / Topic →
                </Link>
              </div>

              <div className="mt-5 border-t border-white/10 pt-4">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#A98BFF]">
                  Connected Nodes ({relatedEdges.length})
                </h4>
                <div className="mt-2 max-h-56 space-y-2 overflow-y-auto">
                  {relatedEdges.length === 0 ? (
                    <p className="text-xs text-[#F1EEF8]/55">No relationships linked to this node yet.</p>
                  ) : (
                    relatedEdges.map((rel) => {
                      const isOutgoing = rel.sourceNodeId === selectedNode.id;
                      const otherId = isOutgoing ? rel.targetNodeId : rel.sourceNodeId;
                      const otherNode = nodes.find((n) => n.id === otherId);
                      return (
                        <div
                          key={rel.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs"
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedNodeId(otherId)}
                            className="min-w-0 text-left hover:text-[#1CB5FF] cursor-pointer"
                          >
                            <p className="font-mono text-[10px] text-[#1CB5FF]">
                              {isOutgoing ? '→ ' : '← '}
                              {RELATIONSHIP_LABELS[rel.relationshipType]}
                            </p>
                            <p className="truncate font-medium text-[#F8F7FB]">
                              {otherNode?.title || otherId}
                            </p>
                          </button>
                          {editorMode && onDeleteRelationship && (
                            <button
                              type="button"
                              onClick={() => onDeleteRelationship(rel.id)}
                              className="rounded p-1 text-[#F1EEF8]/50 hover:bg-rose-500/20 hover:text-rose-300 cursor-pointer"
                              title="Remove connection"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {editorMode && onCreateRelationship && (
                <form
                  onSubmit={handleAddRel}
                  className="mt-5 space-y-3 border-t border-white/10 pt-4"
                >
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#A98BFF]">
                    Connect Selected Node
                  </h4>
                  <select
                    value={connectType}
                    onChange={(e) => setConnectType(e.target.value as RelationshipType)}
                    className="gz-input w-full rounded-xl px-3 py-2 text-xs"
                  >
                    {Object.entries(RELATIONSHIP_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <select
                    required
                    value={connectTargetId}
                    onChange={(e) => setConnectTargetId(e.target.value)}
                    className="gz-input w-full rounded-xl px-3 py-2 text-xs"
                  >
                    <option value="">Select target learning node...</option>
                    {nodes
                      .filter((n) => n.id !== selectedNode.id)
                      .map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.title} ({n.contentType})
                        </option>
                      ))}
                  </select>
                  <Button type="submit" size="sm" loading={savingRel} className="w-full">
                    <Plus className="h-3.5 w-3.5" /> Add Connection
                  </Button>
                </form>
              )}
            </>
          ) : (
            <p className="text-sm text-[#F1EEF8]/65">
              Select a node on the Knowledge Graph to inspect its details and learning connections.
            </p>
          )}
        </Card>
      </div>
    </div>
  );
}
