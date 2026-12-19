import React, { useMemo } from 'react';
import { Network } from 'lucide-react';
import { useSettings } from '../../contexts/SettingsContext';
import { usePublishedNodes, useRelationships, useUserProgress } from '../../hooks/useLmsData';
import { KnowledgeGraphCanvas } from '../../components/knowledge/KnowledgeGraphCanvas';
import { EmptyState, PageHeader } from '../../components/ui/Primitives';

export function KnowledgeGraphPage() {
  const { siteContent } = useSettings();
  const copy = siteContent.pages.knowledgeGraph;
  const { nodes, loading } = usePublishedNodes(false);
  const { relationships } = useRelationships();
  const { progress } = useUserProgress();

  const progressMap = useMemo(() => new Map(progress.map((p) => [p.nodeId, p])), [progress]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={copy.eyebrow}
        title={copy.title}
        description={copy.description}
      />

      {loading ? (
        <div className="gz-glow-card h-[520px] animate-pulse rounded-2xl" />
      ) : nodes.length === 0 ? (
        <EmptyState
          icon={<Network className="h-6 w-6" />}
          title={copy.emptyTitle || 'Knowledge Graph is empty'}
          description={
            copy.emptyDescription ||
            'Published learning nodes and their Firestore relationships will render dynamically here.'
          }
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
