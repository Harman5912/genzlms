import React, { useMemo } from 'react';
import { Network } from 'lucide-react';
import { usePublishedNodes, useRelationships, useUserProgress } from '../../hooks/useLmsData';
import { KnowledgeGraphCanvas } from '../../components/knowledge/KnowledgeGraphCanvas';
import { EmptyState, PageHeader } from '../../components/ui/Primitives';

export function KnowledgeGraphPage() {
  const { nodes, loading } = usePublishedNodes(false);
  const { relationships } = useRelationships();
  const { progress } = useUserProgress();

  const progressMap = useMemo(() => new Map(progress.map((p) => [p.nodeId, p])), [progress]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Interconnected Ecosystem"
        title="Knowledge Graph"
        description="Explore how topics, prerequisites, and practical lessons connect across Gen Z School. Click any node to inspect or jump directly into its lesson."
      />

      {loading ? (
        <div className="h-[520px] animate-pulse rounded-2xl bg-slate-200" />
      ) : nodes.length === 0 ? (
        <EmptyState
          icon={<Network className="h-6 w-6" />}
          title="Knowledge Graph is empty"
          description="Published learning nodes and their Firestore relationships will render dynamically here."
        />
      ) : (
        <KnowledgeGraphCanvas
          nodes={nodes}
          relationships={relationships}
          progressMap={progressMap}
        />
      )}
    </div>
  );
}
