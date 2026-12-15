import React, { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BookOpen, CheckCircle2, Clock, Route } from 'lucide-react';
import {
  useCourses,
  useLearningPaths,
  useMediaLibrary,
  usePublishedNodes,
  useUserProgress,
} from '../../hooks/useLmsData';
import { formatDurationMinutes } from '../../lib/format';
import { SecureThumbnail } from '../../components/media/SecureMedia';
import { Badge, Card, EmptyState, PageHeader, SkeletonCard } from '../../components/ui/Primitives';

export function CoursesPage() {
  const { courses, loading } = useCourses(false);
  const { media } = useMediaLibrary(false);
  const { progress } = useUserProgress();

  const mediaMap = useMemo(() => new Map(media.map((m) => [m.id, m])), [media]);
  const completedIds = useMemo(
    () => new Set(progress.filter((p) => p.completed).map((p) => p.nodeId)),
    [progress]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Structured Curriculum"
        title="Courses"
        description="Multi-module courses organized from connected Gen Z School learning nodes."
      />

      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : courses.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-6 w-6" />}
          title="No published courses yet"
          description="Courses created and published in the Admin Control Panel will appear here."
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((c) => {
            const doneCount = c.nodeIds.filter((id) => completedIds.has(id)).length;
            const pct = c.nodeIds.length > 0 ? Math.round((doneCount / c.nodeIds.length) * 100) : 0;
            return (
              <Link
                key={c.id}
                to={`/courses/${c.id}`}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md"
              >
                <SecureThumbnail
                  media={c.thumbnailMediaId ? mediaMap.get(c.thumbnailMediaId) : undefined}
                  className="h-40 w-full object-cover"
                />
                <div className="p-5">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <Badge variant="primary">{c.difficulty}</Badge>
                    <span>{c.modules.length} modules • {formatDurationMinutes(c.estimatedMinutes)}</span>
                  </div>
                  <h3 className="mt-2.5 text-base font-bold text-slate-900">{c.title}</h3>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-600">{c.shortDescription}</p>
                  <div className="mt-4">
                    <div className="flex justify-between text-[11px] text-slate-500">
                      <span>Progress</span>
                      <span className="font-mono">{pct}%</span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-emerald-500" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function CourseDetailPage() {
  const { courseId } = useParams<{ courseId: string }>();
  const { courses } = useCourses(false);
  const { nodes } = usePublishedNodes(false);
  const { progress } = useUserProgress();

  const course = courses.find((c) => c.id === courseId);
  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const completedIds = useMemo(
    () => new Set(progress.filter((p) => p.completed).map((p) => p.nodeId)),
    [progress]
  );

  if (!course) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm text-slate-600">Course not found or not published.</p>
        <Link to="/courses" className="mt-3 inline-block text-xs font-semibold text-indigo-600">
          ← Back to Courses
        </Link>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Link to="/courses" className="text-xs font-medium text-slate-600 hover:text-slate-900">
        ← All Courses
      </Link>

      <Card className="p-6 sm:p-8">
        <Badge variant="primary">{course.difficulty}</Badge>
        <h1 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">{course.title}</h1>
        <p className="mt-2 text-sm text-slate-600">{course.fullDescription}</p>
        <p className="mt-3 text-xs text-slate-500">
          Instructor: {course.instructorName || 'Faculty'} • {formatDurationMinutes(course.estimatedMinutes)}
        </p>
      </Card>

      <div className="space-y-4">
        {course.modules
          .slice()
          .sort((a, b) => a.order - b.order)
          .map((mod, idx) => (
            <Card key={mod.id} className="p-5">
              <h2 className="text-base font-bold text-slate-900">
                Module {idx + 1}: {mod.title}
              </h2>
              {mod.description && <p className="mt-1 text-xs text-slate-600">{mod.description}</p>}
              <div className="mt-4 space-y-2">
                {mod.nodeIds.map((nid) => {
                  const n = nodeMap.get(nid);
                  const done = completedIds.has(nid);
                  return (
                    <Link
                      key={nid}
                      to={`/node/${nid}`}
                      className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3 hover:border-indigo-300"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{n?.title || nid}</p>
                        {n && (
                          <p className="text-xs text-slate-500">
                            {n.contentType} • {formatDurationMinutes(n.estimatedMinutes)}
                          </p>
                        )}
                      </div>
                      {done && <CheckCircle2 className="h-5 w-5 text-emerald-600" />}
                    </Link>
                  );
                })}
              </div>
            </Card>
          ))}
      </div>
    </div>
  );
}

export function LearningPathsPage() {
  const { paths, loading } = useLearningPaths(false);
  const { progress } = useUserProgress();

  const completedIds = useMemo(
    () => new Set(progress.filter((p) => p.completed).map((p) => p.nodeId)),
    [progress]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Guided Journeys"
        title="Learning Paths"
        description="Step-by-step sequences designed to take you from foundations to mastery."
      />

      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2">
          {[1, 2].map((i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : paths.length === 0 ? (
        <EmptyState
          icon={<Route className="h-6 w-6" />}
          title="No learning paths published yet"
          description="Administrators can compose ordered learning paths in the Admin Panel."
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2">
          {paths.map((p) => {
            const done = p.orderedNodeIds.filter((id) => completedIds.has(id)).length;
            const pct =
              p.orderedNodeIds.length > 0 ? Math.round((done / p.orderedNodeIds.length) * 100) : 0;
            return (
              <Link
                key={p.id}
                to={`/learning-paths/${p.id}`}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-indigo-300 hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <Badge variant="success">{p.difficulty}</Badge>
                  <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                    <Clock className="h-3.5 w-3.5" /> {formatDurationMinutes(p.estimatedMinutes)}
                  </span>
                </div>
                <h3 className="mt-3 text-lg font-bold text-slate-900">{p.title}</h3>
                <p className="mt-1.5 text-xs text-slate-600">{p.description}</p>
                <div className="mt-4">
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span>{done} of {p.orderedNodeIds.length} steps completed</span>
                    <span className="font-mono">{pct}%</span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-indigo-600" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function LearningPathDetailPage() {
  const { pathId } = useParams<{ pathId: string }>();
  const { paths } = useLearningPaths(false);
  const { nodes } = usePublishedNodes(false);
  const { progress } = useUserProgress();

  const path = paths.find((p) => p.id === pathId);
  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const completedIds = useMemo(
    () => new Set(progress.filter((p) => p.completed).map((p) => p.nodeId)),
    [progress]
  );

  if (!path) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm text-slate-600">Learning path not found.</p>
        <Link to="/learning-paths" className="mt-3 inline-block text-xs font-semibold text-indigo-600">
          ← All Learning Paths
        </Link>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Link to="/learning-paths" className="text-xs font-medium text-slate-600 hover:text-slate-900">
        ← All Learning Paths
      </Link>

      <Card className="p-6 sm:p-8">
        <Badge variant="success">{path.targetAudience}</Badge>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">{path.title}</h1>
        <p className="mt-2 text-sm text-slate-600">{path.description}</p>
      </Card>

      <div className="space-y-3">
        {path.orderedNodeIds.map((nid, idx) => {
          const n = nodeMap.get(nid);
          const done = completedIds.has(nid);
          return (
            <Link
              key={nid}
              to={`/node/${nid}`}
              className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm hover:border-indigo-300"
            >
              <div className="flex items-center gap-4">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold ${
                    done ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {idx + 1}
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900">{n?.title || nid}</p>
                  {n && (
                    <p className="text-xs text-slate-500">
                      {n.contentType} • {formatDurationMinutes(n.estimatedMinutes)}
                    </p>
                  )}
                </div>
              </div>
              {done && <CheckCircle2 className="h-5 w-5 text-emerald-600" />}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
