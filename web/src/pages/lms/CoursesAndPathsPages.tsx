import React, { useMemo, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowRight, BookOpen, CheckCircle2, Clock, Lock, Route, Send } from 'lucide-react';
import { Course } from '@genz-lms/shared';
import { useAuth } from '../../contexts/AuthContext';
import { useSettings } from '../../contexts/SettingsContext';
import { useToast } from '../../contexts/ToastContext';
import {
  useCourseApplications,
  useCourses,
  useLearningPaths,
  useMediaLibrary,
  usePublishedNodes,
  useUserProgress,
} from '../../hooks/useLmsData';
import { apiRequest } from '../../lib/api';
import { formatDurationMinutes } from '../../lib/format';
import { SecureThumbnail } from '../../components/media/SecureMedia';
import { ScrollReveal } from '../../components/effects/ScrollReveal';
import { Badge, Button, Card, EmptyState, Modal, PageHeader, SkeletonCard } from '../../components/ui/Primitives';

export function CoursesPage() {
  const { profile, can } = useAuth();
  const { siteContent } = useSettings();
  const { pushToast } = useToast();
  const copy = siteContent.pages.courses;
  const { courses, loading } = useCourses(false);
  const { applications } = useCourseApplications(false);
  const { media } = useMediaLibrary(false);
  const { progress } = useUserProgress();

  const [applyTarget, setApplyTarget] = useState<Course | null>(null);
  const [applyMessage, setApplyMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isStaff = can('admin:access');
  const enrolledIds = useMemo(() => new Set(profile?.enrolledCourseIds || []), [profile?.enrolledCourseIds]);
  const pendingCourseIds = useMemo(
    () => new Set(applications.filter((a) => a.status === 'pending').map((a) => a.courseId)),
    [applications]
  );

  const mediaMap = useMemo(() => new Map(media.map((m) => [m.id, m])), [media]);
  const completedIds = useMemo(
    () => new Set(progress.filter((p) => p.completed).map((p) => p.nodeId)),
    [progress]
  );

  const submitApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applyTarget) return;
    setSubmitting(true);
    try {
      await apiRequest(`/content/courses/${encodeURIComponent(applyTarget.id)}/apply`, {
        method: 'POST',
        body: { message: applyMessage.trim() || undefined },
      });
      pushToast({
        type: 'success',
        title: 'Application submitted',
        description: `Your request to join "${applyTarget.title}" is pending admin approval.`,
      });
      setApplyTarget(null);
      setApplyMessage('');
    } catch (err: unknown) {
      pushToast({
        type: 'error',
        title: 'Application failed',
        description: err instanceof Error ? err.message : 'Unable to apply.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={copy.eyebrow}
        title={copy.title}
        description={copy.description}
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
          title={copy.emptyTitle || 'No published courses yet'}
          description={
            copy.emptyDescription ||
            'Courses created and published in the Admin Control Panel will appear here.'
          }
        />
      ) : (
        <ScrollReveal initialVisible>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {courses.map((c) => {
              const isEnrolled = isStaff || enrolledIds.has(c.id);
              const isPending = pendingCourseIds.has(c.id);
              const courseTarget =
                isEnrolled && c.landingPage && c.landingPage.startsWith('/')
                  ? c.landingPage
                  : `/courses/${c.id}`;
              const doneCount = c.nodeIds.filter((id) => completedIds.has(id)).length;
              const pct = c.nodeIds.length > 0 ? Math.round((doneCount / c.nodeIds.length) * 100) : 0;
              return (
                <div
                  key={c.id}
                  className="gz-glow-card gz-program-hover flex flex-col overflow-hidden rounded-2xl"
                >
                  <Link to={courseTarget}>
                    <SecureThumbnail
                      media={c.thumbnailMediaId ? mediaMap.get(c.thumbnailMediaId) : undefined}
                      className="h-40 w-full object-cover"
                    />
                  </Link>
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#F1EEF8]/65">
                      <div className="flex items-center gap-1.5">
                        <Badge variant="primary">{c.difficulty}</Badge>
                        {isEnrolled ? (
                          <Badge variant="success">Enrolled</Badge>
                        ) : isPending ? (
                          <Badge variant="warning">Pending</Badge>
                        ) : null}
                      </div>
                      <span>
                        {c.modules.length} modules • {formatDurationMinutes(c.estimatedMinutes)}
                      </span>
                    </div>
                    <Link to={courseTarget}>
                      <h3 className="mt-2.5 font-display text-base font-bold text-[#F8F7FB] hover:text-[#1CB5FF]">
                        {c.title}
                      </h3>
                    </Link>
                    <p className="mt-1 line-clamp-2 flex-1 text-xs text-[#F1EEF8]/70">
                      {c.shortDescription}
                    </p>
                    {isEnrolled ? (
                      <div className="mt-4 space-y-2.5">
                        <div>
                          <div className="flex justify-between text-[11px] text-[#F1EEF8]/60">
                            <span>Progress</span>
                            <span className="font-mono text-[#1CB5FF]">{pct}%</span>
                          </div>
                          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#1CB5FF] via-[#7B42F6] to-[#D938E8]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                        <Link
                          to={courseTarget}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#1CB5FF] hover:underline"
                        >
                          Open Course <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    ) : (
                      <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/10 pt-3">
                        {isPending ? (
                          <span className="text-xs font-medium text-amber-300">
                            Application under review
                          </span>
                        ) : (
                          <Button
                            size="sm"
                            variant="cyan"
                            onClick={() => {
                              setApplyMessage('');
                              setApplyTarget(c);
                            }}
                          >
                            <Send className="h-3.5 w-3.5" /> Apply for Course
                          </Button>
                        )}
                        <Link
                          to={`/courses/${c.id}`}
                          className="text-xs font-medium text-[#A98BFF] hover:text-[#1CB5FF]"
                        >
                          Preview →
                        </Link>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </ScrollReveal>
      )}

      <Modal
        open={Boolean(applyTarget)}
        onClose={() => setApplyTarget(null)}
        title={`Apply for ${applyTarget?.title || 'Course'}`}
      >
        <form onSubmit={submitApplication} className="space-y-4">
          <p className="text-xs text-[#F1EEF8]/75">
            Submit a request to join this course. Once approved by an administrator, you will unlock its modules, announcements, and course pages.
          </p>
          <div>
            <label className="block text-xs font-medium text-[#F1EEF8]/80">
              Note to Admin (optional)
            </label>
            <textarea
              rows={3}
              maxLength={500}
              value={applyMessage}
              onChange={(e) => setApplyMessage(e.target.value)}
              placeholder="Why would you like to join this course?"
              className="gz-input mt-1 w-full rounded-xl px-3.5 py-2 text-xs"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setApplyTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="cyan" size="sm" loading={submitting}>
              Submit Application
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function CourseDetailPage() {
  const { courseId } = useParams<{ courseId: string }>();
  const { profile, can } = useAuth();
  const { pushToast } = useToast();
  const { courses } = useCourses(false);
  const { applications } = useCourseApplications(false);
  const { nodes } = usePublishedNodes(false);
  const { progress } = useUserProgress();

  const [applying, setApplying] = useState(false);

  const course = courses.find((c) => c.id === courseId);
  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const completedIds = useMemo(
    () => new Set(progress.filter((p) => p.completed).map((p) => p.nodeId)),
    [progress]
  );

  const isStaff = can('admin:access');
  const isEnrolled = Boolean(course && (isStaff || (profile?.enrolledCourseIds || []).includes(course.id)));
  const isPending = Boolean(
    course && applications.some((a) => a.courseId === course.id && a.status === 'pending')
  );

  const handleApply = async () => {
    if (!course) return;
    setApplying(true);
    try {
      await apiRequest(`/content/courses/${encodeURIComponent(course.id)}/apply`, {
        method: 'POST',
        body: {},
      });
      pushToast({
        type: 'success',
        title: 'Application submitted',
        description: 'An administrator will review your request shortly.',
      });
    } catch (err: unknown) {
      pushToast({
        type: 'error',
        title: 'Application failed',
        description: err instanceof Error ? err.message : 'Unable to apply.',
      });
    } finally {
      setApplying(false);
    }
  };

  if (!course) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm text-[#F1EEF8]/70">Course not found or not published.</p>
        <Link to="/courses" className="mt-3 inline-block text-xs font-semibold text-[#1CB5FF]">
          ← Back to Courses
        </Link>
      </Card>
    );
  }

  // Redirect enrolled (non-staff) learners straight to the admin-configured course page
  if (
    isEnrolled &&
    !isStaff &&
    course.landingPage &&
    course.landingPage.startsWith('/') &&
    course.landingPage !== `/courses/${course.id}`
  ) {
    return <Navigate to={course.landingPage} replace />;
  }

  return (
    <div className="space-y-6">
      <Link to="/courses" className="text-xs font-medium text-[#A98BFF] hover:text-[#1CB5FF]">
        ← All Courses
      </Link>

      <Card className="gz-beam-card p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="primary">{course.difficulty}</Badge>
          {isEnrolled ? (
            <Badge variant="success">Enrolled</Badge>
          ) : isPending ? (
            <Badge variant="warning">Application Pending</Badge>
          ) : (
            <Badge variant="neutral">Not Enrolled</Badge>
          )}
        </div>
        <h1 className="mt-2 font-display text-2xl font-bold text-[#F8F7FB] sm:text-3xl">
          {course.title}
        </h1>
        <p className="mt-2 text-sm text-[#F1EEF8]/75">{course.fullDescription}</p>
        <p className="mt-3 text-xs text-[#A98BFF]">
          Instructor: {course.instructorName || 'Faculty'} • {formatDurationMinutes(course.estimatedMinutes)}
        </p>

        {isStaff && course.landingPage && course.landingPage.startsWith('/') && (
          <div className="mt-4">
            <Link
              to={course.landingPage}
              className="gz-cyan-cta inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
            >
              Open Configured Course Page ({course.landingPage}) <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}

        {!isEnrolled && (
          <div className="mt-5 flex flex-wrap items-center gap-3 rounded-xl border border-[#1CB5FF]/30 bg-[#1CB5FF]/10 p-4">
            <Lock className="h-5 w-5 shrink-0 text-[#1CB5FF]" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[#F8F7FB]">
                {isPending
                  ? 'Your application for this course is pending approval.'
                  : 'Apply to unlock full course access, announcements, and assigned pages.'}
              </p>
            </div>
            {!isPending && (
              <Button size="sm" variant="cyan" onClick={handleApply} loading={applying}>
                <Send className="h-3.5 w-3.5" /> Apply for Course
              </Button>
            )}
          </div>
        )}
      </Card>

      {isEnrolled && (
        <div className="space-y-4">
          {course.modules
            .slice()
            .sort((a, b) => a.order - b.order)
            .map((mod, idx) => (
              <Card key={mod.id} className="p-5">
                <h2 className="font-display text-base font-bold text-[#F8F7FB]">
                  Module {idx + 1}: {mod.title}
                </h2>
                {mod.description && <p className="mt-1 text-xs text-[#F1EEF8]/70">{mod.description}</p>}
                <div className="mt-4 space-y-2">
                  {mod.nodeIds.map((nid) => {
                    const n = nodeMap.get(nid);
                    const done = completedIds.has(nid);
                    return (
                      <Link
                        key={nid}
                        to={`/node/${nid}`}
                        className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 transition hover:border-[#1CB5FF]/50 hover:bg-white/[0.08]"
                      >
                        <div>
                          <p className="text-sm font-semibold text-[#F8F7FB]">{n?.title || nid}</p>
                          {n && (
                            <p className="text-xs text-[#F1EEF8]/60">
                              {n.contentType} • {formatDurationMinutes(n.estimatedMinutes)}
                            </p>
                          )}
                        </div>
                        {done && <CheckCircle2 className="h-5 w-5 text-emerald-400" />}
                      </Link>
                    );
                  })}
                </div>
              </Card>
            ))}
        </div>
      )}
    </div>
  );
}

export function LearningPathsPage() {
  const { siteContent } = useSettings();
  const copy = siteContent.pages.learningPaths;
  const { paths, loading } = useLearningPaths(false);
  const { progress } = useUserProgress();

  const completedIds = useMemo(
    () => new Set(progress.filter((p) => p.completed).map((p) => p.nodeId)),
    [progress]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={copy.eyebrow}
        title={copy.title}
        description={copy.description}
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
          title={copy.emptyTitle || 'No learning paths published yet'}
          description={
            copy.emptyDescription ||
            'Administrators can compose ordered learning paths in the Admin Panel.'
          }
        />
      ) : (
        <ScrollReveal initialVisible>
          <div className="grid gap-5 sm:grid-cols-2">
            {paths.map((p) => {
              const done = p.orderedNodeIds.filter((id) => completedIds.has(id)).length;
              const pct =
                p.orderedNodeIds.length > 0 ? Math.round((done / p.orderedNodeIds.length) * 100) : 0;
              return (
                <Link
                  key={p.id}
                  to={`/learning-paths/${p.id}`}
                  className="gz-glow-card gz-program-hover-cyan rounded-2xl p-6"
                >
                  <div className="flex items-center justify-between">
                    <Badge variant="success">{p.difficulty}</Badge>
                    <span className="inline-flex items-center gap-1 text-xs text-[#F1EEF8]/65">
                      <Clock className="h-3.5 w-3.5 text-[#1CB5FF]" />{' '}
                      {formatDurationMinutes(p.estimatedMinutes)}
                    </span>
                  </div>
                  <h3 className="mt-3 font-display text-lg font-bold text-[#F8F7FB]">{p.title}</h3>
                  <p className="mt-1.5 text-xs text-[#F1EEF8]/70">{p.description}</p>
                  <div className="mt-4">
                    <div className="flex justify-between text-[11px] text-[#F1EEF8]/60">
                      <span>
                        {done} of {p.orderedNodeIds.length} steps completed
                      </span>
                      <span className="font-mono text-[#1CB5FF]">{pct}%</span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#1CB5FF] to-[#7B42F6]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </ScrollReveal>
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
        <p className="text-sm text-[#F1EEF8]/70">Learning path not found.</p>
        <Link to="/learning-paths" className="mt-3 inline-block text-xs font-semibold text-[#1CB5FF]">
          ← All Learning Paths
        </Link>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Link to="/learning-paths" className="text-xs font-medium text-[#A98BFF] hover:text-[#1CB5FF]">
        ← All Learning Paths
      </Link>

      <Card className="gz-beam-card p-6 sm:p-8">
        <Badge variant="success">{path.targetAudience}</Badge>
        <h1 className="mt-2 font-display text-2xl font-bold text-[#F8F7FB]">{path.title}</h1>
        <p className="mt-2 text-sm text-[#F1EEF8]/75">{path.description}</p>
      </Card>

      <div className="space-y-3">
        {path.orderedNodeIds.map((nid, idx) => {
          const n = nodeMap.get(nid);
          const done = completedIds.has(nid);
          return (
            <Link
              key={nid}
              to={`/node/${nid}`}
              className="gz-glow-card flex items-center justify-between rounded-2xl p-4"
            >
              <div className="flex items-center gap-4">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold ${
                    done
                      ? 'bg-emerald-500 text-black'
                      : 'border border-[#1CB5FF]/40 bg-[#1CB5FF]/15 text-[#1CB5FF]'
                  }`}
                >
                  {idx + 1}
                </div>
                <div>
                  <p className="text-sm font-bold text-[#F8F7FB]">{n?.title || nid}</p>
                  {n && (
                    <p className="text-xs text-[#F1EEF8]/60">
                      {n.contentType} • {formatDurationMinutes(n.estimatedMinutes)}
                    </p>
                  )}
                </div>
              </div>
              {done && <CheckCircle2 className="h-5 w-5 text-emerald-400" />}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
