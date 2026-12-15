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
import { Badge, Button } from '../ui/Primitives';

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

  // Admin editor controls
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

    // Group by category for clean cluster constellation layout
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
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 shadow-lg">
          {/* Graph Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/90 px-4 py-3">
            <div className="relative flex-1 min-w-[180px] max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={graphSearch}
                onChange={(e) => setGraphSearch(e.target.value)}
                placeholder="Highlight node in graph..."
                className="w-full rounded-lg border border-slate-700 bg-slate-800 py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setFocusNeighborhood((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                  focusNeighborhood
                    ? 'border-indigo-400 bg-indigo-600 text-white'
                    : 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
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
                className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-200 hover:bg-slate-700"
                title="Zoom in"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}
                className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-200 hover:bg-slate-700"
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
                className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-200 hover:bg-slate-700"
                title="Reset view"
              >
                <Expand className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Interactive SVG Canvas */}
          <div
            className="relative h-[500px] w-full cursor-grab active:cursor-grabbing select-none overflow-hidden"
            onMouseDown={(e) => setDragging({ startX: e.clientX - pan.x, startY: e.clientY - pan.y })}
            onMouseMove={(e) => {
              if (!dragging) return;
              setPan({ x: e.clientX - dragging.startX, y: e.clientY - dragging.startY });
            }}
            onMouseUp={() => setDragging(null)}
            onMouseLeave={() => setDragging(null)}
          >
            <svg viewBox={`0 0 ${layout.width} ${layout.height}`} className="h-full w-full">
              <defs>
                <marker
                  id="arrow-default"
                  viewBox="0 0 10 10"
                  refX="22"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748B" />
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
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#818CF8" />
                </marker>
              </defs>

              <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
                {/* Edges */}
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
                        stroke={isHighlighted ? '#818CF8' : '#334155'}
                        strokeWidth={isHighlighted ? 2.2 : 1.2}
                        strokeDasharray={isPrereq ? '5,4' : undefined}
                        markerEnd={isPrereq ? 'url(#arrow-prereq)' : 'url(#arrow-default)'}
                        opacity={selectedNodeId && !isHighlighted ? 0.35 : 0.9}
                      />
                      {isHighlighted && (
                        <text
                          x={(src.x + tgt.x) / 2}
                          y={(src.y + tgt.y) / 2 - 6}
                          textAnchor="middle"
                          className="fill-indigo-300 text-[9px] font-mono"
                        >
                          {RELATIONSHIP_LABELS[rel.relationshipType]}
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* Nodes */}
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
                    ? '#6366F1'
                    : '#475569';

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
                          r={24}
                          fill="none"
                          stroke={matchesSearch ? '#FACC15' : '#818CF8'}
                          strokeWidth={2}
                          opacity={0.75}
                        />
                      )}
                      <circle
                        r={16}
                        fill={isSelected ? '#3B49DF' : '#0F172A'}
                        stroke={ringColor}
                        strokeWidth={3}
                      />
                      <text
                        y={3}
                        textAnchor="middle"
                        className="fill-white text-[9px] font-mono font-semibold"
                      >
                        {node.contentType.slice(0, 3).toUpperCase()}
                      </text>
                      <text
                        y={31}
                        textAnchor="middle"
                        className="fill-slate-200 text-[11px] font-medium"
                      >
                        {node.title.length > 22 ? `${node.title.slice(0, 20)}…` : node.title}
                      </text>
                    </g>
                  );
                })}
              </g>
            </svg>

            {/* Legend */}
            <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap gap-3 rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-1.5 text-[11px] text-slate-300">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Completed
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> In Progress
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-indigo-500" /> Selected
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Inspector / Relationship Editor Sidebar */}
      <div className="lg:col-span-4 space-y-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          {selectedNode ? (
            <>
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="primary">{selectedNode.contentType}</Badge>
                  <Badge variant="neutral">{selectedNode.difficulty}</Badge>
                </div>
                {progressMap?.get(selectedNode.id)?.completed && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600">
                    <CheckCircle2 className="h-4 w-4" /> Completed
                  </span>
                )}
              </div>

              <h3 className="mt-3 text-lg font-bold text-slate-900">{selectedNode.title}</h3>
              <p className="mt-1.5 text-sm text-slate-600">{selectedNode.shortDescription}</p>

              <div className="mt-4 flex flex-wrap gap-2">
                <Link
                  to={`/node/${selectedNode.id}`}
                  className="inline-flex items-center justify-center rounded-xl bg-brand-primary px-4 py-2 text-xs font-semibold text-white hover:opacity-95"
                >
                  Open Lesson / Topic →
                </Link>
              </div>

              <div className="mt-5 border-t border-slate-200 pt-4">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Connected Nodes ({relatedEdges.length})
                </h4>
                <div className="mt-2 space-y-2 max-h-56 overflow-y-auto">
                  {relatedEdges.length === 0 ? (
                    <p className="text-xs text-slate-500">No relationships linked to this node yet.</p>
                  ) : (
                    relatedEdges.map((rel) => {
                      const isOutgoing = rel.sourceNodeId === selectedNode.id;
                      const otherId = isOutgoing ? rel.targetNodeId : rel.sourceNodeId;
                      const otherNode = nodes.find((n) => n.id === otherId);
                      return (
                        <div
                          key={rel.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedNodeId(otherId)}
                            className="min-w-0 text-left hover:text-indigo-600"
                          >
                            <p className="font-mono text-[10px] text-indigo-600">
                              {isOutgoing ? '→ ' : '← '}
                              {RELATIONSHIP_LABELS[rel.relationshipType]}
                            </p>
                            <p className="truncate font-medium text-slate-800">
                              {otherNode?.title || otherId}
                            </p>
                          </button>
                          {editorMode && onDeleteRelationship && (
                            <button
                              type="button"
                              onClick={() => onDeleteRelationship(rel.id)}
                              className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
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
                  className="mt-5 space-y-3 border-t border-slate-200 pt-4"
                >
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Connect Selected Node
                  </h4>
                  <select
                    value={connectType}
                    onChange={(e) => setConnectType(e.target.value as RelationshipType)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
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
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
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
            <p className="text-sm text-slate-500">
              Select a node on the Knowledge Graph to inspect its details and learning connections.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
