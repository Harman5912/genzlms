import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Network,
  PlayCircle,
} from 'lucide-react';
import { LearningNode, MediaItem } from '@genz-lms/shared';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import {
  useMediaLibrary,
  usePublishedNodes,
  useRelationships,
  useUserBookmarks,
  useUserProgress,
} from '../../hooks/useLmsData';
import { apiRequest } from '../../lib/api';
import { db } from '../../lib/firebase';
import { RELATIONSHIP_LABELS, formatDate, formatDurationMinutes } from '../../lib/format';
import { saveNodeProgress, toggleBookmark } from '../../lib/learnerActions';
import { SecureDocumentViewer, SecureVideoPlayer } from '../../components/media/SecureMedia';
import { Badge, Button, Card } from '../../components/ui/Primitives';

export function NodeDetailPage() {
  const { nodeId } = useParams<{ nodeId: string }>();
  const { profile, can } = useAuth();
  const { pushToast } = useToast();
  const { nodes } = usePublishedNodes(can('content:edit'));
  const { relationships } = useRelationships();
  const { media } = useMediaLibrary(can('media:upload'));
  const { progress } = useUserProgress();
  const bookmarks = useUserBookmarks();

  const [fetchedNode, setFetchedNode] = useState<LearningNode | null>(null);
  const [loading, setLoading] = useState(true);

  const node = useMemo(
    () => nodes.find((n) => n.id === nodeId) || fetchedNode,
    [nodes, fetchedNode, nodeId]
  );

  useEffect(() => {
    if (!nodeId) return;
    setLoading(true);
    getDoc(doc(db, 'nodes', nodeId))
      .then((snap) => {
        if (snap.exists()) setFetchedNode(snap.data() as LearningNode);
        setLoading(false);
      })
      .catch(() => setLoading(false));

    apiRequest(`/content/nodes/${encodeURIComponent(nodeId)}/view`, { method: 'POST' }).catch(
      () => undefined
    );
  }, [nodeId]);

  const mediaMap = useMemo(() => new Map(media.map((m) => [m.id, m])), [media]);
  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const currentProgress = useMemo(
    () => progress.find((p) => p.nodeId === nodeId),
    [progress, nodeId]
  );
  const isBookmarked = useMemo(
    () => bookmarks.some((b) => b.resourceType === 'node' && b.resourceId === nodeId),
    [bookmarks, nodeId]
  );

  const attachedMedia = useMemo(() => {
    if (!node) return [];
    const list: MediaItem[] = [];
    for (const mid of node.associatedMediaIds || []) {
      const m = mediaMap.get(mid);
      if (m) list.push(m);
    }
    return list;
  }, [node, mediaMap]);

  const primaryVideo = useMemo(() => {
    if (!node) return null;
    if (node.primaryVideoMediaId && mediaMap.has(node.primaryVideoMediaId)) {
      return mediaMap.get(node.primaryVideoMediaId)!;
    }
    return attachedMedia.find((m) => m.mediaType === 'video') || null;
  }, [node, mediaMap, attachedMedia]);

  const otherAttachments = useMemo(
    () => attachedMedia.filter((m) => m.id !== primaryVideo?.id),
    [attachedMedia, primaryVideo]
  );

  const connectedItems = useMemo(() => {
    if (!node) return [];
    return relationships
      .filter((r) => r.sourceNodeId === node.id || r.targetNodeId === node.id)
      .map((r) => {
        const isOutgoing = r.sourceNodeId === node.id;
        const otherId = isOutgoing ? r.targetNodeId : r.sourceNodeId;
        return {
          rel: r,
          isOutgoing,
          otherNode: nodeMap.get(otherId),
          otherId,
        };
      })
      .filter((item) => Boolean(item.otherNode));
  }, [node, relationships, nodeMap]);

  const relatedVideos = useMemo(() => {
    if (!node) return [];
    const connectedIds = new Set(connectedItems.map((c) => c.otherId));
    return nodes
      .filter(
        (n) =>
          n.id !== node.id &&
          (n.contentType === 'video' || Boolean(n.primaryVideoMediaId)) &&
          (connectedIds.has(n.id) || n.categoryId === node.categoryId)
      )
      .slice(0, 4);
  }, [node, nodes, connectedItems]);

  const prevNode = useMemo(() => {
    if (!node) return null;
    const pid = node.prerequisiteNodeIds?.[0];
    return pid ? nodeMap.get(pid) || null : null;
  }, [node, nodeMap]);

  const nextNode = useMemo(() => {
    if (!node) return null;
    const nid = node.nextRecommendedNodeIds?.[0];
    return nid ? nodeMap.get(nid) || null : null;
  }, [node, nodeMap]);

  if (loading && !node) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-64 animate-pulse rounded-lg bg-slate-200" />
        <div className="aspect-video w-full animate-pulse rounded-2xl bg-slate-200" />
      </div>
    );
  }

  if (!node) {
    return (
      <Card className="p-8 text-center">
        <h2 className="text-lg font-bold text-slate-900">Learning Resource Not Found</h2>
        <p className="mt-1 text-sm text-slate-600">
          This resource may have been archived or you may not have permission to view it.
        </p>
        <Link to="/explore" className="mt-4 inline-block text-sm font-semibold text-indigo-600">
          ← Browse Explore Topics
        </Link>
      </Card>
    );
  }

  const handleBookmark = async () => {
    if (!profile) return;
    const added = await toggleBookmark({
      uid: profile.uid,
      resourceType: 'node',
      resourceId: node.id,
      isCurrentlyBookmarked: isBookmarked,
    });
    pushToast({ type: 'info', title: added ? 'Bookmarked lesson' : 'Bookmark removed' });
  };

  const handleMarkCompleted = async () => {
    if (!profile) return;
    const nextCompleted = !currentProgress?.completed;
    await saveNodeProgress({
      uid: profile.uid,
      nodeId: node.id,
      completed: nextCompleted,
      progressPercent: nextCompleted ? 100 : 50,
      existing: currentProgress,
    });
    pushToast({
      type: 'success',
      title: nextCompleted ? 'Marked as completed' : 'Marked as in progress',
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/explore"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Explore
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleBookmark}>
            <Bookmark className={`h-3.5 w-3.5 ${isBookmarked ? 'fill-indigo-600 text-indigo-600' : ''}`} />
            {isBookmarked ? 'Bookmarked' : 'Bookmark'}
          </Button>
          <Button
            variant={currentProgress?.completed ? 'secondary' : 'primary'}
            size="sm"
            onClick={handleMarkCompleted}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {currentProgress?.completed ? 'Completed' : 'Mark as Completed'}
          </Button>
        </div>
      </div>

      {/* Studio Video Player */}
      {primaryVideo && (
        <SecureVideoPlayer
          media={primaryVideo}
          initialTimeSeconds={currentProgress?.videoPositionSeconds || 0}
          onProgressUpdate={(pos, dur) => {
            if (!profile) return;
            const pct = dur > 0 ? Math.round((pos / dur) * 100) : 0;
            saveNodeProgress({
              uid: profile.uid,
              nodeId: node.id,
              videoPositionSeconds: pos,
              videoDurationSeconds: dur,
              progressPercent: pct,
              existing: currentProgress,
            }).catch(() => undefined);
          }}
          onCompleted={() => {
            if (!profile) return;
            saveNodeProgress({
              uid: profile.uid,
              nodeId: node.id,
              completed: true,
              progressPercent: 100,
              existing: currentProgress,
            }).catch(() => undefined);
          }}
        />
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Main Lesson Column */}
        <div className="space-y-6 lg:col-span-8">
          <Card className="p-6">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="primary">{node.contentType.replace('_', ' ')}</Badge>
              <Badge variant="neutral">{node.difficulty}</Badge>
              {node.categoryName && <Badge variant="success">{node.categoryName}</Badge>}
              <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                <Clock className="h-3.5 w-3.5" /> {formatDurationMinutes(node.estimatedMinutes)}
              </span>
            </div>

            <h1 className="mt-3 text-2xl font-bold text-slate-900 sm:text-3xl">{node.title}</h1>
            <p className="mt-2 text-sm text-slate-600">{node.shortDescription}</p>

            <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-500">
              <span>By {node.authorName || 'Gen Z School Faculty'}</span>
              <span>•</span>
              <span>Published {formatDate(node.publishedAt || node.createdAt)}</span>
            </div>

            <div className="mt-6 whitespace-pre-line border-t border-slate-100 pt-5 text-sm leading-relaxed text-slate-800">
              {node.fullDescription}
            </div>

            {node.learningNotes && (
              <div className="mt-6 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-5">
                <h2 className="flex items-center gap-2 text-sm font-bold text-indigo-950">
                  <FileText className="h-4 w-4 text-indigo-600" /> Associated Learning Notes
                </h2>
                <div className="mt-2 whitespace-pre-line text-sm text-indigo-900">
                  {node.learningNotes}
                </div>
              </div>
            )}

            {node.tags.length > 0 && (
              <div className="mt-5 flex flex-wrap gap-1.5">
                {node.tags.map((tag) => (
                  <Link
                    key={tag}
                    to={`/explore?q=${encodeURIComponent(tag)}`}
                    className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs text-slate-700 hover:bg-indigo-50 hover:text-indigo-700"
                  >
                    #{tag}
                  </Link>
                ))}
              </div>
            )}
          </Card>

          {/* Attached Documents & Media */}
          {otherAttachments.length > 0 && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-slate-900">
                Attached Materials &amp; Documents ({otherAttachments.length})
              </h2>
              {otherAttachments.map((m) => (
                <SecureDocumentViewer key={m.id} media={m} />
              ))}
            </div>
          )}

          {/* External References */}
          {node.externalReferences && node.externalReferences.length > 0 && (
            <Card className="p-6">
              <h2 className="text-base font-bold text-slate-900">External Reference Links</h2>
              <div className="mt-3 space-y-2.5">
                {node.externalReferences.map((ref) => (
                  <a
                    key={ref.id}
                    href={ref.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 p-3.5 transition hover:border-indigo-300 hover:bg-indigo-50/30"
                  >
                    <div>
                      <p className="text-sm font-semibold text-indigo-700">{ref.title}</p>
                      {ref.description && (
                        <p className="mt-0.5 text-xs text-slate-600">{ref.description}</p>
                      )}
                      <p className="mt-1 font-mono text-[11px] text-slate-400">{ref.url}</p>
                    </div>
                    <ExternalLink className="mt-1 h-4 w-4 shrink-0 text-slate-400" />
                  </a>
                ))}
              </div>
            </Card>
          )}

          {/* Previous / Next Navigation */}
          {(prevNode || nextNode) && (
            <div className="grid gap-4 sm:grid-cols-2">
              {prevNode ? (
                <Link
                  to={`/node/${prevNode.id}`}
                  className="rounded-2xl border border-slate-200 bg-white p-4 hover:border-indigo-300"
                >
                  <p className="flex items-center gap-1 text-xs font-medium text-slate-500">
                    <ArrowLeft className="h-3.5 w-3.5" /> Previous / Prerequisite
                  </p>
                  <p className="mt-1 text-sm font-bold text-slate-900">{prevNode.title}</p>
                </Link>
              ) : (
                <div />
              )}
              {nextNode && (
                <Link
                  to={`/node/${nextNode.id}`}
                  className="rounded-2xl border border-slate-200 bg-white p-4 text-right hover:border-indigo-300"
                >
                  <p className="flex items-center justify-end gap-1 text-xs font-medium text-indigo-600">
                    Next Recommended <ArrowRight className="h-3.5 w-3.5" />
                  </p>
                  <p className="mt-1 text-sm font-bold text-slate-900">{nextNode.title}</p>
                </Link>
              )}
            </div>
          )}
        </div>

        {/* Sidebar: Related Topics & Videos */}
        <div className="space-y-6 lg:col-span-4">
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Network className="h-4 w-4 text-indigo-600" /> Connected Knowledge Nodes
              </h2>
              <Link to="/knowledge-graph" className="text-xs text-indigo-600 hover:underline">
                Graph
              </Link>
            </div>
            <div className="mt-3 space-y-2.5">
              {connectedItems.length === 0 ? (
                <p className="text-xs text-slate-500">No connected topics linked yet.</p>
              ) : (
                connectedItems.map(({ rel, isOutgoing, otherNode }) => (
                  <Link
                    key={rel.id}
                    to={`/node/${otherNode!.id}`}
                    className="block rounded-xl border border-slate-200 bg-slate-50 p-3 hover:border-indigo-300"
                  >
                    <p className="font-mono text-[10px] uppercase text-indigo-600">
                      {isOutgoing ? '→ ' : '← '}
                      {RELATIONSHIP_LABELS[rel.relationshipType]}
                    </p>
                    <p className="mt-0.5 text-xs font-semibold text-slate-900">
                      {otherNode!.title}
                    </p>
                  </Link>
                ))
              )}
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <PlayCircle className="h-4 w-4 text-emerald-600" /> Related Videos
            </h2>
            <div className="mt-3 space-y-2.5">
              {relatedVideos.length === 0 ? (
                <p className="text-xs text-slate-500">No related videos available yet.</p>
              ) : (
                relatedVideos.map((v) => (
                  <Link
                    key={v.id}
                    to={`/node/${v.id}`}
                    className="block rounded-xl border border-slate-200 p-3 hover:border-indigo-300"
                  >
                    <p className="text-xs font-semibold text-slate-900">{v.title}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {formatDurationMinutes(v.estimatedMinutes)} • {v.difficulty}
                    </p>
                  </Link>
                ))
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
