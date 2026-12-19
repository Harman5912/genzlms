import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Flame, PlayCircle, Sparkles } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useSettings } from '../../contexts/SettingsContext';
import {
  useAnnouncements,
  useMediaLibrary,
  usePublishedNodes,
  useUserBookmarks,
  useUserProgress,
} from '../../hooks/useLmsData';
import { toggleBookmark } from '../../lib/learnerActions';
import { NodeCard } from '../../components/knowledge/NodeCard';
import { ScrollReveal } from '../../components/effects/ScrollReveal';
import { Badge, Card, EmptyState, PageHeader, SkeletonCard } from '../../components/ui/Primitives';

export function DailyLearningPage() {
  const { profile } = useAuth();
  const { settings, siteContent } = useSettings();
  const copy = siteContent.pages.dailyLearning;
  const { nodes, loading } = usePublishedNodes(false);
  const { media } = useMediaLibrary(false);
  const { progress } = useUserProgress();
  const bookmarks = useUserBookmarks();
  const announcements = useAnnouncements(false);

  const mediaMap = useMemo(() => new Map(media.map((m) => [m.id, m])), [media]);
  const progressMap = useMemo(() => new Map(progress.map((p) => [p.nodeId, p])), [progress]);
  const bookmarkedIds = useMemo(
    () => new Set(bookmarks.filter((b) => b.resourceType === 'node').map((b) => b.resourceId)),
    [bookmarks]
  );

  const todaysFeatured = useMemo(() => {
    if (settings.dailyFeaturedNodeId) {
      const match = nodes.find((n) => n.id === settings.dailyFeaturedNodeId);
      if (match) return match;
    }
    return nodes.find((n) => n.isFeatured) || nodes[0] || null;
  }, [nodes, settings.dailyFeaturedNodeId]);

  const newVideos = useMemo(
    () => nodes.filter((n) => n.contentType === 'video' || Boolean(n.primaryVideoMediaId)).slice(0, 6),
    [nodes]
  );

  const trending = useMemo(
    () => [...nodes].sort((a, b) => (b.viewCount || 0) - (a.viewCount || 0)).slice(0, 6),
    [nodes]
  );

  const recentlyUpdated = useMemo(
    () => [...nodes].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 6),
    [nodes]
  );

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
      <PageHeader
        eyebrow={copy.eyebrow}
        title={copy.title}
        description={copy.description}
      />

      {todaysFeatured && (
        <ScrollReveal initialVisible>
          <Card className="gz-beam-card overflow-hidden p-6 sm:p-8">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="warning">
                <Sparkles className="h-3 w-3" /> {copy.featuredBadge}
              </Badge>
              <Badge variant="primary">{todaysFeatured.difficulty}</Badge>
            </div>
            <h2 className="mt-3 font-display text-2xl font-bold text-[#F8F7FB]">
              {todaysFeatured.title}
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-[#F1EEF8]/75">
              {todaysFeatured.shortDescription}
            </p>
            <div className="mt-5">
              <Link
                to={`/node/${todaysFeatured.id}`}
                className="gz-cyan-cta gz-shimmer-sweep inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs"
              >
                {copy.featuredCtaLabel}
              </Link>
            </div>
          </Card>
        </ScrollReveal>
      )}

      {announcements.filter((a) => a.isFeatured).length > 0 && (
        <ScrollReveal>
          <section className="grid gap-4 sm:grid-cols-2">
            {announcements
              .filter((a) => a.isFeatured)
              .slice(0, 2)
              .map((a) => (
                <Card key={a.id} className="border-amber-400/35 bg-amber-500/10 p-5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-amber-200">
                    <Bell className="h-4 w-4 text-amber-400" /> Featured Announcement
                  </div>
                  <h3 className="mt-1.5 font-display text-base font-bold text-[#F8F7FB]">{a.title}</h3>
                  <p className="mt-1 text-xs text-[#F1EEF8]/75">{a.body}</p>
                </Card>
              ))}
          </section>
        </ScrollReveal>
      )}

      <ScrollReveal>
        <section>
          <h2 className="mb-4 flex items-center gap-2 font-display text-lg font-bold text-[#F8F7FB]">
            <PlayCircle className="h-5 w-5 text-[#1CB5FF]" /> {copy.newVideosHeading}
          </h2>
          {loading ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <SkeletonCard key={i} />
              ))}
            </div>
          ) : newVideos.length === 0 ? (
            <EmptyState
              icon={<PlayCircle className="h-6 w-6" />}
              title={copy.emptyTitle || 'No video lessons yet'}
              description={copy.emptyDescription || 'Published video nodes will appear here.'}
            />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {newVideos.map((node) => (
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

      <ScrollReveal>
        <section>
          <h2 className="mb-4 flex items-center gap-2 font-display text-lg font-bold text-[#F8F7FB]">
            <Flame className="h-5 w-5 text-[#D938E8]" /> {copy.trendingHeading}
          </h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {trending.map((node) => (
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
        </section>
      </ScrollReveal>

      <ScrollReveal>
        <section>
          <h2 className="mb-4 font-display text-lg font-bold text-[#F8F7FB]">
            {copy.recentlyUpdatedHeading}
          </h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {recentlyUpdated.map((node) => (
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
        </section>
      </ScrollReveal>
    </div>
  );
}
