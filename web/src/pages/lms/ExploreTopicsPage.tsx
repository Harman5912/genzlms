import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Compass, Filter, Search } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useSettings } from '../../contexts/SettingsContext';
import {
  useAnnouncements,
  useCategories,
  useCourses,
  useLearningPaths,
  useMediaLibrary,
  usePublishedNodes,
  useUserBookmarks,
  useUserProgress,
} from '../../hooks/useLmsData';
import { toggleBookmark } from '../../lib/learnerActions';
import { NodeCard } from '../../components/knowledge/NodeCard';
import { ScrollReveal } from '../../components/effects/ScrollReveal';
import { Badge, Card, EmptyState, PageHeader, SkeletonCard } from '../../components/ui/Primitives';

export function ExploreTopicsPage() {
  const { profile } = useAuth();
  const { siteContent } = useSettings();
  const copy = siteContent.pages.explore;
  const [searchParams, setSearchParams] = useSearchParams();
  const [queryText, setQueryText] = useState(searchParams.get('q') || '');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [difficultyFilter, setDifficultyFilter] = useState('all');
  const [durationFilter, setDurationFilter] = useState('all');

  const { nodes, loading } = usePublishedNodes(false);
  const { courses } = useCourses(false);
  const { paths } = useLearningPaths(false);
  const { media } = useMediaLibrary(false);
  const categories = useCategories();
  const announcements = useAnnouncements(false);
  const { progress } = useUserProgress();
  const bookmarks = useUserBookmarks();

  const mediaMap = useMemo(() => new Map(media.map((m) => [m.id, m])), [media]);
  const progressMap = useMemo(() => new Map(progress.map((p) => [p.nodeId, p])), [progress]);
  const bookmarkedIds = useMemo(
    () => new Set(bookmarks.filter((b) => b.resourceType === 'node').map((b) => b.resourceId)),
    [bookmarks]
  );

  const qLower = queryText.trim().toLowerCase();

  const filteredNodes = useMemo(() => {
    return nodes.filter((n) => {
      if (categoryFilter !== 'all' && n.categoryId !== categoryFilter) return false;
      if (typeFilter !== 'all' && n.contentType !== typeFilter) return false;
      if (difficultyFilter !== 'all' && n.difficulty !== difficultyFilter) return false;
      if (durationFilter === 'short' && n.estimatedMinutes > 15) return false;
      if (durationFilter === 'medium' && (n.estimatedMinutes <= 15 || n.estimatedMinutes > 45))
        return false;
      if (durationFilter === 'long' && n.estimatedMinutes <= 45) return false;

      if (qLower) {
        const hay = `${n.title} ${n.shortDescription} ${n.fullDescription} ${n.categoryName || ''} ${n.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(qLower)) return false;
      }
      return true;
    });
  }, [nodes, categoryFilter, typeFilter, difficultyFilter, durationFilter, qLower]);

  const matchingCourses = useMemo(() => {
    if (!qLower) return [];
    return courses.filter(
      (c) =>
        c.title.toLowerCase().includes(qLower) ||
        c.shortDescription.toLowerCase().includes(qLower)
    );
  }, [courses, qLower]);

  const matchingPaths = useMemo(() => {
    if (!qLower) return [];
    return paths.filter(
      (p) =>
        p.title.toLowerCase().includes(qLower) ||
        p.description.toLowerCase().includes(qLower)
    );
  }, [paths, qLower]);

  const matchingMedia = useMemo(() => {
    if (!qLower) return [];
    return media.filter(
      (m) =>
        m.fileName.toLowerCase().includes(qLower) ||
        m.description.toLowerCase().includes(qLower) ||
        m.tags.some((t) => t.toLowerCase().includes(qLower))
    );
  }, [media, qLower]);

  const matchingAnnouncements = useMemo(() => {
    if (!qLower) return [];
    return announcements.filter(
      (a) => a.title.toLowerCase().includes(qLower) || a.body.toLowerCase().includes(qLower)
    );
  }, [announcements, qLower]);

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
    <div className="space-y-6">
      <PageHeader
        eyebrow={copy.eyebrow}
        title={copy.title}
        description={copy.description}
      />

      {/* Search + Filters */}
      <ScrollReveal initialVisible>
        <Card className="space-y-4 p-4 sm:p-5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A98BFF]" />
            <input
              type="search"
              value={queryText}
              onChange={(e) => {
                setQueryText(e.target.value);
                setSearchParams(e.target.value ? { q: e.target.value } : {});
              }}
              placeholder={copy.searchPlaceholder || 'Search by topic, title, keyword, or tag...'}
              className="gz-input w-full rounded-xl py-2.5 pl-10 pr-4 text-sm"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="gz-input rounded-xl px-3 py-2 text-xs"
            >
              <option value="all">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="gz-input rounded-xl px-3 py-2 text-xs"
            >
              <option value="all">All Resource Types</option>
              <option value="topic">Topic</option>
              <option value="lesson">Lesson</option>
              <option value="video">Video</option>
              <option value="article">Article</option>
              <option value="document">Document</option>
              <option value="tutorial">Tutorial</option>
              <option value="assignment">Assignment</option>
              <option value="quiz">Quiz</option>
              <option value="exercise">Practical Exercise</option>
              <option value="external_link">External Link</option>
            </select>

            <select
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value)}
              className="gz-input rounded-xl px-3 py-2 text-xs"
            >
              <option value="all">All Difficulty Levels</option>
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>

            <select
              value={durationFilter}
              onChange={(e) => setDurationFilter(e.target.value)}
              className="gz-input rounded-xl px-3 py-2 text-xs"
            >
              <option value="all">Any Duration</option>
              <option value="short">Quick (&le; 15 min)</option>
              <option value="medium">Standard (16–45 min)</option>
              <option value="long">Deep Dive (&gt; 45 min)</option>
            </select>
          </div>
        </Card>
      </ScrollReveal>

      {/* Unified Cross-Entity Search Results */}
      {qLower &&
        (matchingCourses.length > 0 ||
          matchingPaths.length > 0 ||
          matchingMedia.length > 0 ||
          matchingAnnouncements.length > 0) && (
          <Card className="space-y-4 p-5">
            <h2 className="flex items-center gap-2 font-display text-sm font-bold text-[#F8F7FB]">
              <Filter className="h-4 w-4 text-[#1CB5FF]" /> Matching Courses, Paths, Media &amp; Announcements
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {matchingCourses.slice(0, 4).map((c) => (
                <Link
                  key={c.id}
                  to={`/courses/${c.id}`}
                  className="rounded-xl border border-white/10 bg-white/[0.04] p-3 transition hover:border-[#1CB5FF]/50 hover:bg-white/[0.08]"
                >
                  <Badge variant="primary">Course</Badge>
                  <p className="mt-1.5 text-xs font-semibold text-[#F8F7FB]">{c.title}</p>
                </Link>
              ))}
              {matchingPaths.slice(0, 4).map((p) => (
                <Link
                  key={p.id}
                  to={`/learning-paths/${p.id}`}
                  className="rounded-xl border border-white/10 bg-white/[0.04] p-3 transition hover:border-[#1CB5FF]/50 hover:bg-white/[0.08]"
                >
                  <Badge variant="success">Learning Path</Badge>
                  <p className="mt-1.5 text-xs font-semibold text-[#F8F7FB]">{p.title}</p>
                </Link>
              ))}
              {matchingMedia.slice(0, 4).map((m) => (
                <Link
                  key={m.id}
                  to={`/gallery?q=${encodeURIComponent(m.fileName)}`}
                  className="rounded-xl border border-white/10 bg-white/[0.04] p-3 transition hover:border-[#1CB5FF]/50 hover:bg-white/[0.08]"
                >
                  <Badge variant="neutral">Media ({m.mediaType})</Badge>
                  <p className="mt-1.5 truncate text-xs font-semibold text-[#F8F7FB]">{m.fileName}</p>
                </Link>
              ))}
              {matchingAnnouncements.slice(0, 4).map((a) => (
                <Link
                  key={a.id}
                  to="/announcements"
                  className="rounded-xl border border-white/10 bg-white/[0.04] p-3 transition hover:border-[#1CB5FF]/50 hover:bg-white/[0.08]"
                >
                  <Badge variant="warning">Announcement</Badge>
                  <p className="mt-1.5 truncate text-xs font-semibold text-[#F8F7FB]">{a.title}</p>
                </Link>
              ))}
            </div>
          </Card>
        )}

      {/* Learning Nodes Results */}
      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : filteredNodes.length === 0 ? (
        <EmptyState
          icon={<Compass className="h-6 w-6" />}
          title={copy.emptyTitle || 'No matching learning topics'}
          description={copy.emptyDescription || 'Try adjusting your search keywords or clearing filters.'}
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredNodes.map((node) => (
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
    </div>
  );
}
