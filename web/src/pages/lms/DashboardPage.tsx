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
import { AnimatedStatValue } from '../../components/effects/AnimatedStatValue';
import { ScrollReveal } from '../../components/effects/ScrollReveal';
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
      <ScrollReveal initialVisible>
        <section className="grid gap-6 lg:grid-cols-12">
          <div className="gz-glow-card gz-beam-card relative flex flex-col justify-between overflow-hidden rounded-3xl p-6 sm:p-8 lg:col-span-7">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-gradient-to-br from-[#1CB5FF]/25 via-[#7B42F6]/20 to-transparent blur-2xl"
            />
            <div className="relative z-10">
              <span className="gz-glow-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[11px] uppercase tracking-widest text-[#1CB5FF]">
                <Sparkles className="h-3 w-3" />
                Welcome back, {profile?.displayName}
              </span>
              <h1 className="mt-3 font-display text-2xl font-bold leading-tight text-[#F8F7FB] sm:text-3xl">
                {featuredNode ? (
                  featuredNode.title
                ) : (
                  <>
                    Your <span className="gz-text-gradient">{settings.branding.schoolName}</span> Workspace
                  </>
                )}
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#F1EEF8]/75">
                {featuredNode
                  ? featuredNode.shortDescription
                  : 'Explore interconnected AI topics, curated courses, and private high-definition learning resources — build proof, not just certificates.'}
              </p>
            </div>

            <div className="relative z-10 mt-6 flex flex-wrap items-center gap-3">
              {featuredNode ? (
                <Link
                  to={`/node/${featuredNode.id}`}
                  className="gz-cyan-cta gz-shimmer-sweep inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm"
                >
                  <Sparkles className="h-4 w-4" /> Open Today&apos;s Featured
                </Link>
              ) : (
                <Link
                  to="/explore"
                  className="gz-cyan-cta gz-shimmer-sweep inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm"
                >
                  <Compass className="h-4 w-4" /> Explore Topics
                </Link>
              )}
              <Link
                to="/knowledge-graph"
                className="inline-flex items-center gap-2 rounded-xl border border-[#A98BFF]/35 bg-white/[0.06] px-4 py-2.5 text-sm font-semibold text-[#F8F7FB] transition hover:border-[#1CB5FF]/60 hover:bg-white/[0.12]"
              >
                Open Knowledge Graph
              </Link>
            </div>
          </div>

          {/* Learning Progress Snapshot */}
          <Card className="flex flex-col justify-between p-6 lg:col-span-5">
            <div>
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-[#F8F7FB]">
                  Your Learning Snapshot
                </h2>
                <Link to="/my-learning" className="text-xs font-semibold text-[#1CB5FF] hover:underline">
                  View all →
                </Link>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-3">
                <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/10 p-3">
                  <p className="font-mono text-xl font-bold text-emerald-300">
                    <AnimatedStatValue value={completedCount} />
                  </p>
                  <p className="text-[11px] text-[#F1EEF8]/70">Completed</p>
                </div>
                <div className="rounded-xl border border-[#1CB5FF]/25 bg-[#1CB5FF]/10 p-3">
                  <p className="font-mono text-xl font-bold text-[#1CB5FF]">
                    <AnimatedStatValue value={continueLearning.length} />
                  </p>
                  <p className="text-[11px] text-[#F1EEF8]/70">In Progress</p>
                </div>
                <div className="rounded-xl border border-[#7B42F6]/30 bg-[#7B42F6]/15 p-3">
                  <p className="font-mono text-xl font-bold text-[#A98BFF]">
                    <AnimatedStatValue value={bookmarks.length} />
                  </p>
                  <p className="text-[11px] text-[#F1EEF8]/70">Bookmarked</p>
                </div>
              </div>
            </div>

            {announcements.length > 0 && (
              <div className="mt-5 border-t border-white/10 pt-4">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-amber-200">
                    <Bell className="h-3.5 w-3.5 text-amber-400" /> Latest Announcement
                  </span>
                  <Link to="/announcements" className="text-[11px] text-[#1CB5FF] hover:underline">
                    All updates
                  </Link>
                </div>
                <p className="mt-1.5 text-sm font-semibold text-[#F8F7FB]">{announcements[0].title}</p>
                <p className="mt-0.5 line-clamp-2 text-xs text-[#F1EEF8]/70">{announcements[0].body}</p>
              </div>
            )}
          </Card>
        </section>
      </ScrollReveal>

      {/* Continue Learning */}
      {continueLearning.length > 0 && (
        <ScrollReveal delayMs={60}>
          <section>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#F8F7FB]">Continue Learning</h2>
              <Link to="/my-learning" className="text-xs font-semibold text-[#1CB5FF] hover:underline">
                Resume history →
              </Link>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {continueLearning.map(({ node, progress: p }) => (
                <Link
                  key={node.id}
                  to={`/node/${node.id}`}
                  className="gz-glow-card gz-program-hover-cyan rounded-2xl p-4"
                >
                  <div className="flex items-center justify-between text-xs text-[#F1EEF8]/65">
                    <Badge variant="primary">{node.contentType}</Badge>
                    <span className="font-mono text-[#1CB5FF]">{p.progressPercent}%</span>
                  </div>
                  <h3 className="mt-2.5 line-clamp-2 font-display text-sm font-bold text-[#F8F7FB]">
                    {node.title}
                  </h3>
                  <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#1CB5FF] to-[#7B42F6]"
                      style={{ width: `${p.progressPercent}%` }}
                    />
                  </div>
                </Link>
              ))}
            </div>
          </section>
        </ScrollReveal>
      )}

      {/* Recently Published / Recommended */}
      <ScrollReveal delayMs={90}>
        <section>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-[#F8F7FB]">
                Recently Published &amp; Recommended
              </h2>
              <p className="text-xs text-[#F1EEF8]/65">
                Automatically synced from the GenZSchool curriculum library
              </p>
            </div>
            <Link to="/explore" className="text-xs font-semibold text-[#1CB5FF] hover:underline">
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
      </ScrollReveal>

      {/* Suggested Learning Paths & Recently Watched & Bookmarks */}
      <ScrollReveal delayMs={120}>
        <section className="grid gap-6 lg:grid-cols-3">
          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[#F8F7FB]">
                <Route className="h-4 w-4 text-[#A98BFF]" /> Suggested Learning Paths
              </h3>
              <Link to="/learning-paths" className="text-xs font-semibold text-[#1CB5FF] hover:underline">
                All
              </Link>
            </div>
            <div className="space-y-2.5">
              {paths.length === 0 ? (
                <p className="text-xs text-[#F1EEF8]/55">No learning paths published yet.</p>
              ) : (
                paths.slice(0, 3).map((path) => (
                  <Link
                    key={path.id}
                    to={`/learning-paths/${path.id}`}
                    className="block rounded-xl border border-white/10 bg-white/[0.04] p-3 transition hover:border-[#1CB5FF]/45 hover:bg-white/[0.08]"
                  >
                    <p className="text-sm font-semibold text-[#F8F7FB]">{path.title}</p>
                    <p className="mt-0.5 text-[11px] text-[#A98BFF]">
                      {path.orderedNodeIds.length} steps • {formatDurationMinutes(path.estimatedMinutes)}
                    </p>
                  </Link>
                ))
              )}
            </div>
          </Card>

          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[#F8F7FB]">
                <PlayCircle className="h-4 w-4 text-emerald-400" /> Recently Watched Videos
              </h3>
            </div>
            <div className="space-y-2.5">
              {recentlyWatchedVideos.length === 0 ? (
                <p className="text-xs text-[#F1EEF8]/55">Videos you watch will appear here.</p>
              ) : (
                recentlyWatchedVideos.map(({ p, node }) => (
                  <Link
                    key={p.id}
                    to={`/node/${node!.id}`}
                    className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] p-3 transition hover:border-[#1CB5FF]/45 hover:bg-white/[0.08]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[#F8F7FB]">{node!.title}</p>
                      <p className="text-[11px] text-[#F1EEF8]/55">{formatDate(p.lastAccessedAt)}</p>
                    </div>
                    {p.completed ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                    ) : (
                      <ArrowRight className="h-4 w-4 shrink-0 text-[#1CB5FF]" />
                    )}
                  </Link>
                ))
              )}
            </div>
          </Card>

          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[#F8F7FB]">
                <BookmarkIcon className="h-4 w-4 text-[#1CB5FF]" /> Bookmarked Items
              </h3>
              <Link to="/bookmarks" className="text-xs font-semibold text-[#1CB5FF] hover:underline">
                All
              </Link>
            </div>
            <div className="space-y-2.5">
              {bookmarks.length === 0 ? (
                <p className="text-xs text-[#F1EEF8]/55">Bookmark lessons for quick revision.</p>
              ) : (
                bookmarks.slice(0, 4).map((b) => {
                  const n = nodeMap.get(b.resourceId);
                  return (
                    <Link
                      key={b.id}
                      to={b.resourceType === 'node' ? `/node/${b.resourceId}` : '/bookmarks'}
                      className="block rounded-xl border border-white/10 bg-white/[0.04] p-3 transition hover:border-[#1CB5FF]/45 hover:bg-white/[0.08]"
                    >
                      <p className="truncate text-xs font-semibold text-[#F8F7FB]">
                        {n?.title || b.resourceId}
                      </p>
                      <p className="text-[11px] text-[#F1EEF8]/55">Saved {formatDate(b.createdAt)}</p>
                    </Link>
                  );
                })
              )}
            </div>
          </Card>
        </section>
      </ScrollReveal>
    </div>
  );
}
