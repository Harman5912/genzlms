import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  Bookmark as BookmarkIcon,
  CheckCircle2,
  Compass,
  PlayCircle,
  Route,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useSettings } from '../../contexts/SettingsContext';
import {
  useAnnouncements,
  useLearningPaths,
  useMediaLibrary,
  usePublishedNodes,
  useUserBookmarks,
  useUserProgress,
} from '../../hooks/useLmsData';
import { toggleBookmark } from '../../lib/learnerActions';
import { formatDate, formatDurationMinutes } from '../../lib/format';
import { NodeCard } from '../../components/knowledge/NodeCard';
import { Badge, Card, EmptyState, SkeletonCard } from '../../components/ui/Primitives';

export function DashboardPage() {
  const { profile } = useAuth();
  const { settings } = useSettings();
  const { nodes, loading: loadingNodes } = usePublishedNodes(false);
  const { paths } = useLearningPaths(false);
  const { media } = useMediaLibrary(false);
  const { progress } = useUserProgress();
  const bookmarks = useUserBookmarks();
  const announcements = useAnnouncements(false);

  const mediaMap = useMemo(() => new Map(media.map((m) => [m.id, m])), [media]);
  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const progressMap = useMemo(() => new Map(progress.map((p) => [p.nodeId, p])), [progress]);
  const bookmarkedIds = useMemo(
    () => new Set(bookmarks.filter((b) => b.resourceType === 'node').map((b) => b.resourceId)),
    [bookmarks]
  );

  const featuredNode = useMemo(() => {
    if (settings.dailyFeaturedNodeId && nodeMap.has(settings.dailyFeaturedNodeId)) {
      return nodeMap.get(settings.dailyFeaturedNodeId)!;
    }
    return nodes.find((n) => n.isFeatured) || nodes[0] || null;
  }, [nodes, nodeMap, settings.dailyFeaturedNodeId]);

  const continueLearning = useMemo(
    () =>
      progress
        .filter((p) => !p.completed && nodeMap.has(p.nodeId))
        .slice(0, 4)
        .map((p) => ({ progress: p, node: nodeMap.get(p.nodeId)! })),
    [progress, nodeMap]
  );

  const recentlyWatchedVideos = useMemo(
    () =>
      progress
        .map((p) => ({ p, node: nodeMap.get(p.nodeId) }))
        .filter((x) => x.node && (x.node.contentType === 'video' || x.node.primaryVideoMediaId))
        .slice(0, 4),
    [progress, nodeMap]
  );

  const recommendedNodes = useMemo(() => {
    const preferredCats = new Set(profile?.learningPreferences?.interestedCategories || []);
    const matched = nodes.filter(
      (n) => !progressMap.get(n.id)?.completed && (preferredCats.size === 0 || preferredCats.has(n.categoryId))
    );
    return (matched.length > 0 ? matched : nodes).slice(0, 6);
  }, [nodes, profile, progressMap]);

  const completedCount = progress.filter((p) => p.completed).length;

  const handleBookmark = async (nodeId: string) => {
    if (!profile) return;
    await toggleBookmark({
      uid: profile.uid,
      resourceType: 'node',
      resourceId: nodeId,
      isCurrentlyBookmarked: bookmarkedIds.has(nodeId),
    });
  };

  return (
    <div className="space-y-8">
      {/* Welcome Banner + Daily Featured Hero */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="flex flex-col justify-between rounded-3xl bg-slate-950 p-6 text-white shadow-xl sm:p-8 lg:col-span-7">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-indigo-400">
              Welcome back, {profile?.displayName}
            </p>
            <h1 className="mt-2 text-2xl font-bold leading-tight sm:text-3xl">
              {featuredNode ? featuredNode.title : `Your ${settings.branding.schoolName} Workspace`}
            </h1>
            <p className="mt-3 max-w-xl text-sm text-slate-300">
              {featuredNode
                ? featuredNode.shortDescription
                : 'Explore interconnected topics, curated courses, and private high-definition learning resources.'}
            </p>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {featuredNode ? (
              <Link
                to={`/node/${featuredNode.id}`}
                className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white shadow hover:opacity-95"
              >
                <Sparkles className="h-4 w-4" /> Open Today&apos;s Featured
              </Link>
            ) : (
              <Link
                to="/explore"
                className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white"
              >
                <Compass className="h-4 w-4" /> Explore Topics
              </Link>
            )}
            <Link
              to="/knowledge-graph"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800"
            >
              Open Knowledge Graph
            </Link>
          </div>
        </div>

        {/* Learning Progress Snapshot */}
        <Card className="flex flex-col justify-between p-6 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Your Learning Snapshot</h2>
              <Link to="/my-learning" className="text-xs font-semibold text-indigo-600 hover:underline">
                View all →
              </Link>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-3">
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="font-mono text-xl font-bold text-slate-900">{completedCount}</p>
                <p className="text-[11px] text-slate-500">Completed</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="font-mono text-xl font-bold text-indigo-600">
                  {continueLearning.length}
                </p>
                <p className="text-[11px] text-slate-500">In Progress</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="font-mono text-xl font-bold text-emerald-600">{bookmarks.length}</p>
                <p className="text-[11px] text-slate-500">Bookmarked</p>
              </div>
            </div>
          </div>

          {announcements.length > 0 && (
            <div className="mt-5 border-t border-slate-100 pt-4">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <Bell className="h-3.5 w-3.5 text-amber-600" /> Latest Announcement
                </span>
                <Link to="/announcements" className="text-[11px] text-indigo-600 hover:underline">
                  All updates
                </Link>
              </div>
              <p className="mt-1.5 text-sm font-semibold text-slate-900">{announcements[0].title}</p>
              <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">{announcements[0].body}</p>
            </div>
          )}
        </Card>
      </section>

      {/* Continue Learning */}
      {continueLearning.length > 0 && (
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">Continue Learning</h2>
            <Link to="/my-learning" className="text-xs font-semibold text-indigo-600 hover:underline">
              Resume history →
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {continueLearning.map(({ node, progress: p }) => (
              <Link
                key={node.id}
                to={`/node/${node.id}`}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-indigo-200 hover:shadow"
              >
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <Badge variant="primary">{node.contentType}</Badge>
                  <span className="font-mono">{p.progressPercent}%</span>
                </div>
                <h3 className="mt-2.5 line-clamp-2 text-sm font-bold text-slate-900">
                  {node.title}
                </h3>
                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-indigo-600"
                    style={{ width: `${p.progressPercent}%` }}
                  />
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Recently Published / Recommended */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Recently Published &amp; Recommended</h2>
            <p className="text-xs text-slate-500">
              Automatically synced from the Gen Z School curriculum library
            </p>
          </div>
          <Link to="/explore" className="text-xs font-semibold text-indigo-600 hover:underline">
            Explore all topics →
          </Link>
        </div>

        {loadingNodes ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : recommendedNodes.length === 0 ? (
          <EmptyState
            icon={<Compass className="h-6 w-6" />}
            title="No published topics yet"
            description="Once administrators publish learning nodes, they will appear here automatically."
          />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {recommendedNodes.map((node) => (
              <NodeCard
                key={node.id}
                node={node}
                featuredMedia={node.featuredImageMediaId ? mediaMap.get(node.featuredImageMediaId) : undefined}
                progress={progressMap.get(node.id)}
                isBookmarked={bookmarkedIds.has(node.id)}
                onToggleBookmark={handleBookmark}
              />
            ))}
          </div>
        )}
      </section>

      {/* Suggested Learning Paths & Recently Watched & Bookmarks */}
      <section className="grid gap-6 lg:grid-cols-3">
        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Route className="h-4 w-4 text-indigo-600" /> Suggested Learning Paths
            </h3>
            <Link to="/learning-paths" className="text-xs text-indigo-600 hover:underline">
              All
            </Link>
          </div>
          <div className="space-y-2.5">
            {paths.length === 0 ? (
              <p className="text-xs text-slate-500">No learning paths published yet.</p>
            ) : (
              paths.slice(0, 3).map((path) => (
                <Link
                  key={path.id}
                  to={`/learning-paths/${path.id}`}
                  className="block rounded-xl border border-slate-100 bg-slate-50 p-3 hover:border-indigo-200 hover:bg-indigo-50/40"
                >
                  <p className="text-sm font-semibold text-slate-900">{path.title}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {path.orderedNodeIds.length} steps • {formatDurationMinutes(path.estimatedMinutes)}
                  </p>
                </Link>
              ))
            )}
          </div>
        </Card>

        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <PlayCircle className="h-4 w-4 text-emerald-600" /> Recently Watched Videos
            </h3>
          </div>
          <div className="space-y-2.5">
            {recentlyWatchedVideos.length === 0 ? (
              <p className="text-xs text-slate-500">Videos you watch will appear here.</p>
            ) : (
              recentlyWatchedVideos.map(({ p, node }) => (
                <Link
                  key={p.id}
                  to={`/node/${node!.id}`}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 p-3 hover:border-indigo-200"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-900">{node!.title}</p>
                    <p className="text-[11px] text-slate-500">{formatDate(p.lastAccessedAt)}</p>
                  </div>
                  {p.completed ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
                  )}
                </Link>
              ))
            )}
          </div>
        </Card>

        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <BookmarkIcon className="h-4 w-4 text-amber-600" /> Bookmarked Items
            </h3>
            <Link to="/bookmarks" className="text-xs text-indigo-600 hover:underline">
              All
            </Link>
          </div>
          <div className="space-y-2.5">
            {bookmarks.length === 0 ? (
              <p className="text-xs text-slate-500">Bookmark lessons for quick revision.</p>
            ) : (
              bookmarks.slice(0, 4).map((b) => {
                const n = nodeMap.get(b.resourceId);
                return (
                  <Link
                    key={b.id}
                    to={b.resourceType === 'node' ? `/node/${b.resourceId}` : '/bookmarks'}
                    className="block rounded-xl border border-slate-100 bg-slate-50 p-3 hover:border-indigo-200"
                  >
                    <p className="truncate text-xs font-semibold text-slate-900">
                      {n?.title || b.resourceId}
                    </p>
                    <p className="text-[11px] text-slate-500">Saved {formatDate(b.createdAt)}</p>
                  </Link>
                );
              })
            )}
          </div>
        </Card>
      </section>
    </div>
  );
}
