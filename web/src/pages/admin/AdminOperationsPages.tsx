import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import {
  CalendarClock,
  ChevronRight,
  Copy,
  Edit3,
  Folder,
  FolderPlus,
  HardDrive,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {
  AuditLog,
  BUILTIN_LEARNER_PAGES,
  BackgroundAnimationType,
  Course,
  DriveIntegrationStatus,
  LearningNode,
  MediaItem,
  RelationshipType,
  SystemSettings,
  UploadJob,
} from '@genz-lms/shared';
import { useSettings } from '../../contexts/SettingsContext';
import { useToast } from '../../contexts/ToastContext';
import {
  buildBreadcrumbsForPath,
  findFolderNodeByPath,
  useDriveFolderTree,
} from '../../hooks/useDriveFolderTree';
import {
  useAnnouncements,
  useCategories,
  useCourseApplications,
  useCourses,
  useLearningPaths,
  useMediaLibrary,
  usePublishedNodes,
  useRelationships,
} from '../../hooks/useLmsData';
import { apiRequest } from '../../lib/api';
import { db } from '../../lib/firebase';
import { formatBytes, formatDateTime } from '../../lib/format';
import { BrandLogo } from '../../components/brand/BrandLogo';
import { AnimatedStatValue } from '../../components/effects/AnimatedStatValue';
import { KnowledgeGraphCanvas } from '../../components/knowledge/KnowledgeGraphCanvas';
import { Badge, Button, Card, ConfirmDialog, Modal, PageHeader } from '../../components/ui/Primitives';

const ANIMATION_OPTIONS: Array<{ value: BackgroundAnimationType; label: string }> = [
  { value: 'dot-matrix', label: 'Interactive Dot Matrix (Default)' },
  { value: 'constellation', label: 'Knowledge Constellation' },
  { value: 'aurora-waves', label: 'Aurora Waves' },
  { value: 'circuit-pulses', label: 'AI Circuit Pulses' },
  { value: 'cyber-ripples', label: 'Cyber Ripples' },
  { value: 'starfield', label: 'Warp Starfield' },
  { value: 'floating-orbs', label: 'Floating Aurora Orbs' },
  { value: 'dna-helix', label: 'DNA Helix' },
  { value: 'solar-vortex', label: 'Solar Vortex' },
  { value: 'hex-grid', label: 'Hex Grid' },
  { value: 'neon-rain', label: 'Neon Rain' },
  { value: 'plasma-lava', label: 'Plasma Lava' },
  { value: 'laser-grid', label: 'Laser Horizon Grid' },
  { value: 'shooting-meteors', label: 'Shooting Meteors' },
  { value: 'audio-bars', label: 'Audio Spectrum Bars' },
  { value: 'static-mesh', label: 'Static Aurora Mesh' },
];

// =============================================================================
// 1. Admin Overview
// =============================================================================
export function AdminOverviewPage() {
  const { nodes } = usePublishedNodes(true);
  const { media } = useMediaLibrary(true);
  const { courses } = useCourses(true);
  const [driveStatus, setDriveStatus] = useState<DriveIntegrationStatus | null>(null);

  useEffect(() => {
    apiRequest<{ status: DriveIntegrationStatus }>('/drive/status')
      .then((res) => setDriveStatus(res.status))
      .catch(() => undefined);
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Platform Overview"
        description="Manage learning nodes, Google Drive media synchronization, users, and publishing workflows."
        actions={
          <>
            <Link
              to="/admin/nodes/new"
              className="gz-cyan-cta inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs"
            >
              <Plus className="h-4 w-4" /> New Learning Node
            </Link>
            <Link
              to="/admin/uploads"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#A98BFF]/35 bg-white/[0.06] px-4 py-2 text-xs font-semibold text-[#F8F7FB] hover:bg-white/[0.12]"
            >
              Upload Media
            </Link>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <p className="text-xs text-[#F1EEF8]/65">Total Learning Nodes</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#F8F7FB]">
            <AnimatedStatValue value={nodes.length} />
          </p>
          <p className="mt-1 text-[11px] text-emerald-300">
            {nodes.filter((n) => n.status === 'published').length} published
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs text-[#F1EEF8]/65">Drive Media Assets</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#1CB5FF]">
            <AnimatedStatValue value={media.filter((m) => m.status === 'available').length} />
          </p>
          <p className="mt-1 text-[11px] text-[#F1EEF8]/60">Private authenticated delivery</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs text-[#F1EEF8]/65">Courses</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#A98BFF]">
            <AnimatedStatValue value={courses.length} />
          </p>
        </Card>
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[#F1EEF8]/65">Google Drive</p>
            <HardDrive className="h-4 w-4 text-[#1CB5FF]" />
          </div>
          <p className="mt-1 text-sm font-bold text-[#F8F7FB]">
            {driveStatus?.connected ? 'Connected' : 'Not Connected'}
          </p>
          <Link to="/admin/drive" className="mt-1 inline-block text-[11px] font-medium text-[#1CB5FF] hover:underline">
            Configure Drive →
          </Link>
        </Card>
      </div>
    </div>
  );
}

// =============================================================================
// 2. Content Management
// =============================================================================
export function ContentManagementPage() {
  const { nodes } = usePublishedNodes(true);
  const { pushToast } = useToast();
  const [statusFilter, setStatusFilter] = useState('all');
  const [deleteTarget, setDeleteTarget] = useState<LearningNode | null>(null);

  const filtered = nodes.filter((n) => statusFilter === 'all' || n.status === statusFilter);

  const handlePublish = async (id: string) => {
    await apiRequest(`/content/nodes/${encodeURIComponent(id)}/publish`, { method: 'POST' });
    pushToast({ type: 'success', title: 'Node published' });
  };

  const handleArchive = async (id: string) => {
    await apiRequest(`/content/nodes/${encodeURIComponent(id)}/archive`, { method: 'POST' });
    pushToast({ type: 'info', title: 'Node archived' });
  };

  const handleDuplicate = async (id: string) => {
    await apiRequest(`/content/nodes/${encodeURIComponent(id)}/duplicate`, { method: 'POST' });
    pushToast({ type: 'success', title: 'Node duplicated as draft' });
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await apiRequest(`/content/nodes/${encodeURIComponent(deleteTarget.id)}`, {
      method: 'DELETE',
    });
    pushToast({ type: 'info', title: 'Node deleted' });
    setDeleteTarget(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Curriculum CMS"
        title="Content Management"
        description="Create, edit, duplicate, publish, archive, or remove learning nodes across the platform."
        actions={
          <Link
            to="/admin/nodes/new"
            className="gz-cyan-cta inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs"
          >
            <Plus className="h-4 w-4" /> Create Node
          </Link>
        }
      />

      <div className="flex flex-wrap gap-2">
        {['all', 'published', 'draft', 'scheduled', 'archived', 'hidden'].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`rounded-full px-3 py-1 text-xs font-medium capitalize cursor-pointer transition ${
              statusFilter === st
                ? 'gz-cyan-cta'
                : 'border border-white/15 bg-white/[0.05] text-[#F1EEF8]/80 hover:bg-white/[0.1]'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      <Card className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-white/10 bg-white/[0.04] text-[#A98BFF]">
            <tr>
              <th className="px-4 py-3 font-semibold">Title</th>
              <th className="px-4 py-3 font-semibold">Type</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold">Updated</th>
              <th className="px-4 py-3 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {filtered.map((n) => (
              <tr key={n.id} className="hover:bg-white/[0.04]">
                <td className="px-4 py-3">
                  <Link to={`/admin/nodes/${n.id}`} className="font-semibold text-[#F8F7FB] hover:text-[#1CB5FF]">
                    {n.title}
                  </Link>
                </td>
                <td className="px-4 py-3 capitalize text-[#F1EEF8]/80">{n.contentType}</td>
                <td className="px-4 py-3">
                  <Badge
                    variant={
                      n.status === 'published'
                        ? 'success'
                        : n.status === 'scheduled'
                          ? 'warning'
                          : 'neutral'
                    }
                  >
                    {n.status}
                  </Badge>
                </td>
                <td className="px-4 py-3 text-[#F1EEF8]/60">{formatDateTime(n.updatedAt)}</td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex items-center gap-1.5">
                    <Link
                      to={`/admin/nodes/${n.id}`}
                      className="rounded-lg p-1.5 text-[#F1EEF8]/60 hover:bg-white/[0.08] hover:text-[#1CB5FF]"
                      title="Edit"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDuplicate(n.id)}
                      className="rounded-lg p-1.5 text-[#F1EEF8]/60 hover:bg-white/[0.08] hover:text-white cursor-pointer"
                      title="Duplicate"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    {n.status !== 'published' ? (
                      <Button size="sm" variant="outline" onClick={() => handlePublish(n.id)}>
                        Publish
                      </Button>
                    ) : (
                      <Button size="sm" variant="ghost" onClick={() => handleArchive(n.id)}>
                        Archive
                      </Button>
                    )}
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(n)}
                      className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                      title="Delete"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Learning Node?"
        message={`This permanently removes "${deleteTarget?.title}" and its graph relationships.`}
        confirmLabel="Delete Node"
        danger
      />
    </div>
  );
}

// =============================================================================
// 3. Knowledge Graph Editor
// =============================================================================
export function KnowledgeGraphEditorPage() {
  const { nodes } = usePublishedNodes(true);
  const { relationships } = useRelationships();
  const { pushToast } = useToast();

  const handleCreate = async (input: {
    sourceNodeId: string;
    targetNodeId: string;
    relationshipType: RelationshipType;
  }) => {
    await apiRequest('/content/relationships', { method: 'POST', body: input });
    pushToast({ type: 'success', title: 'Relationship connected' });
  };

  const handleDelete = async (relId: string) => {
    await apiRequest(`/content/relationships/${encodeURIComponent(relId)}`, { method: 'DELETE' });
    pushToast({ type: 'info', title: 'Relationship removed' });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Knowledge Architecture"
        title="Knowledge Graph Editor"
        description="Visually inspect all learning nodes and create or remove Firestore-backed topic relationships."
      />
      <KnowledgeGraphCanvas
        nodes={nodes}
        relationships={relationships}
        editorMode
        onCreateRelationship={handleCreate}
        onDeleteRelationship={handleDelete}
      />
    </div>
  );
}

// =============================================================================
// 4. Courses & Learning Paths Manager
// =============================================================================
export function CoursesAndPathsManagerPage() {
  const { siteContent } = useSettings();
  const { courses } = useCourses(true);
  const { applications } = useCourseApplications(true);
  const { paths } = useLearningPaths(true);
  const { nodes } = usePublishedNodes(true);
  const categories = useCategories();
  const { pushToast } = useToast();

  const assignablePages = [
    ...BUILTIN_LEARNER_PAGES.filter((p) => siteContent.navigation.enabledPages[p.key]).map((p) => ({
      key: p.key,
      path: p.path,
      label: siteContent.navigation.labels[p.key] || p.defaultLabel,
      locked: Boolean(p.alwaysAccessible),
    })),
    ...(siteContent.navigation.customPages || [])
      .filter((p) => p.enabled)
      .map((p) => ({
        key: `custom:${p.id}`,
        path: `/page/${p.slug}`,
        label: `${p.label} (Custom)`,
        locked: false,
      })),
  ];

  const defaultAllowedPages = assignablePages.map((p) => p.key);

  const [editingCourseId, setEditingCourseId] = useState<string | null>(null);
  const [courseTitle, setCourseTitle] = useState('');
  const [courseDesc, setCourseDesc] = useState('');
  const [courseDifficulty, setCourseDifficulty] = useState<'beginner' | 'intermediate' | 'advanced'>('beginner');
  const [courseMinutes, setCourseMinutes] = useState(90);
  const [courseStatus, setCourseStatus] = useState<'published' | 'draft'>('published');
  const [courseNodes, setCourseNodes] = useState<string[]>([]);
  const [courseAllowedPages, setCourseAllowedPages] = useState<string[]>(defaultAllowedPages);
  const [courseLandingPage, setCourseLandingPage] = useState('');
  const [savingCourse, setSavingCourse] = useState(false);

  const [pathTitle, setPathTitle] = useState('');
  const [pathDesc, setPathDesc] = useState('');
  const [pathNodes, setPathNodes] = useState<string[]>([]);

  const showPathsManager = siteContent.navigation.enabledPages.learningPaths || paths.length > 0;
  const pendingApplications = applications.filter((a) => a.status === 'pending');

  const resetCourseForm = () => {
    setEditingCourseId(null);
    setCourseTitle('');
    setCourseDesc('');
    setCourseDifficulty('beginner');
    setCourseMinutes(90);
    setCourseStatus('published');
    setCourseNodes([]);
    setCourseAllowedPages(defaultAllowedPages);
    setCourseLandingPage('');
  };

  const startEditCourse = (c: Course) => {
    setEditingCourseId(c.id);
    setCourseTitle(c.title);
    setCourseDesc(c.shortDescription || c.fullDescription || '');
    setCourseDifficulty(c.difficulty);
    setCourseMinutes(c.estimatedMinutes || 90);
    setCourseStatus(c.status === 'published' ? 'published' : 'draft');
    setCourseNodes(c.nodeIds || []);
    setCourseAllowedPages(
      Array.isArray(c.allowedPages) ? c.allowedPages : defaultAllowedPages
    );
    setCourseLandingPage(c.landingPage || '');
  };

  const toggleAllowedPage = (pageKey: string, locked: boolean) => {
    if (locked) return;
    setCourseAllowedPages((prev) =>
      prev.includes(pageKey) ? prev.filter((k) => k !== pageKey) : [...prev, pageKey]
    );
  };

  const saveCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCourse(true);
    try {
      const allowedPages = Array.from(new Set([...courseAllowedPages, 'courses', 'profile']));
      const payload = {
        title: courseTitle.trim(),
        shortDescription: courseDesc.trim(),
        fullDescription: courseDesc.trim(),
        categoryId: categories[0]?.id || 'general',
        difficulty: courseDifficulty,
        status: courseStatus,
        modules: [{ id: 'mod_1', title: 'Core Curriculum', order: 1, nodeIds: courseNodes }],
        allowedPages,
        landingPage: courseLandingPage || '',
        estimatedMinutes: Number(courseMinutes) || 90,
      };
      if (editingCourseId) {
        await apiRequest(`/content/courses/${encodeURIComponent(editingCourseId)}`, {
          method: 'PATCH',
          body: payload,
        });
        pushToast({ type: 'success', title: 'Course updated' });
      } else {
        await apiRequest('/content/courses', {
          method: 'POST',
          body: payload,
        });
        pushToast({ type: 'success', title: 'Course created' });
      }
      resetCourseForm();
    } catch (err: unknown) {
      pushToast({
        type: 'error',
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Unable to save course.',
      });
    } finally {
      setSavingCourse(false);
    }
  };

  const createPath = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/content/learning-paths', {
      method: 'POST',
      body: {
        title: pathTitle,
        description: pathDesc,
        categoryId: categories[0]?.id || 'general',
        difficulty: 'beginner',
        orderedNodeIds: pathNodes,
        targetAudience: 'All Members',
        status: 'published',
        estimatedMinutes: 120,
      },
    });
    setPathTitle('');
    setPathDesc('');
    setPathNodes([]);
    pushToast({ type: 'success', title: 'Learning path created & published' });
  };

  const handleApplicationAction = async (appId: string, action: 'approve' | 'reject') => {
    try {
      await apiRequest(`/content/course-applications/${encodeURIComponent(appId)}/${action}`, {
        method: 'POST',
      });
      pushToast({
        type: action === 'approve' ? 'success' : 'info',
        title: action === 'approve' ? 'Application approved' : 'Application rejected',
      });
    } catch (err: unknown) {
      pushToast({
        type: 'error',
        title: 'Action failed',
        description: err instanceof Error ? err.message : 'Error.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Curriculum Assembly"
        title="Courses & Page Access"
        description="Create and manage courses, configure which pages each course grants access to, and approve learner course applications."
      />

      {pendingApplications.length > 0 && (
        <Card className="space-y-3 border-amber-400/35 bg-amber-500/10 p-5">
          <h2 className="font-display text-sm font-bold text-amber-200">
            Pending Course Applications ({pendingApplications.length})
          </h2>
          <div className="space-y-2">
            {pendingApplications.map((app) => (
              <div
                key={app.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/25 bg-black/40 px-4 py-3 text-xs"
              >
                <div>
                  <p className="font-bold text-[#F8F7FB]">
                    {app.userDisplayName}{' '}
                    <span className="font-normal text-[#F1EEF8]/60">({app.userEmail})</span>
                  </p>
                  <p className="text-[#1CB5FF]">Applying for: {app.courseTitle}</p>
                  {app.message && (
                    <p className="mt-0.5 text-[#F1EEF8]/70">&ldquo;{app.message}&rdquo;</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="cyan" onClick={() => handleApplicationAction(app.id, 'approve')}>
                    Approve
                  </Button>
                  <Button size="sm" variant="danger" onClick={() => handleApplicationAction(app.id, 'reject')}>
                    Reject
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className={`grid gap-6 ${showPathsManager ? 'lg:grid-cols-2' : 'lg:grid-cols-[1.2fr_1fr]'}`}>
        <Card className="space-y-4 p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#F8F7FB]">
              {editingCourseId ? 'Edit Course' : 'Create Course'}
            </h2>
            {editingCourseId && (
              <button
                type="button"
                onClick={resetCourseForm}
                className="text-xs font-medium text-[#A98BFF] hover:underline cursor-pointer"
              >
                Cancel Edit
              </button>
            )}
          </div>
          <form onSubmit={saveCourse} className="space-y-3">
            <input
              type="text"
              required
              value={courseTitle}
              onChange={(e) => setCourseTitle(e.target.value)}
              placeholder="Course title"
              className="gz-input w-full rounded-xl px-3 py-2 text-xs"
            />
            <textarea
              rows={2}
              required
              value={courseDesc}
              onChange={(e) => setCourseDesc(e.target.value)}
              placeholder="Course description"
              className="gz-input w-full rounded-xl px-3 py-2 text-xs"
            />
            <div className="grid grid-cols-3 gap-2">
              <select
                value={courseDifficulty}
                onChange={(e) => setCourseDifficulty(e.target.value as 'beginner' | 'intermediate' | 'advanced')}
                className="gz-input rounded-xl px-2.5 py-2 text-xs"
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
              <input
                type="number"
                min={5}
                value={courseMinutes}
                onChange={(e) => setCourseMinutes(Number(e.target.value))}
                placeholder="Minutes"
                className="gz-input rounded-xl px-2.5 py-2 text-xs"
              />
              <select
                value={courseStatus}
                onChange={(e) => setCourseStatus(e.target.value as 'published' | 'draft')}
                className="gz-input rounded-xl px-2.5 py-2 text-xs"
              >
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#1CB5FF]">
                Redirect Page After Approval (opens when enrolled learners click this course)
              </label>
              <select
                value={courseLandingPage}
                onChange={(e) => setCourseLandingPage(e.target.value)}
                className="gz-input w-full rounded-xl px-3 py-2 text-xs"
              >
                <option value="">Default — Course Detail Page</option>
                {assignablePages
                  .filter((p) => p.key !== 'courses')
                  .map((p) => (
                    <option key={p.path} value={p.path}>
                      {p.label} ({p.path})
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#A98BFF]">
                Pages Accessible to This Course
              </label>
              <div className="grid gap-2 sm:grid-cols-2">
                {assignablePages.map((p) => {
                  const checked = p.locked || courseAllowedPages.includes(p.key);
                  return (
                    <label
                      key={p.key}
                      className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition ${
                        checked
                          ? 'border-[#1CB5FF]/40 bg-[#1CB5FF]/10 text-[#F8F7FB]'
                          : 'border-white/10 bg-white/[0.03] text-[#F1EEF8]/65'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={p.locked}
                        onChange={() => toggleAllowedPage(p.key, p.locked)}
                      />
                      <span className="truncate">{p.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#F1EEF8]/75">
                Included Learning Nodes (hold Ctrl/Cmd to select multiple)
              </label>
              <select
                multiple
                value={courseNodes}
                onChange={(e) =>
                  setCourseNodes(Array.from(e.target.selectedOptions).map((o) => o.value))
                }
                className="gz-input h-28 w-full rounded-xl px-3 py-2 text-xs"
              >
                {nodes.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.title}
                  </option>
                ))}
              </select>
            </div>

            <Button type="submit" variant="cyan" size="sm" loading={savingCourse}>
              {editingCourseId ? 'Save Course Changes' : 'Create Course'}
            </Button>
          </form>
        </Card>

        <Card className="space-y-3 p-6">
          <h2 className="font-display text-base font-bold text-[#F8F7FB]">
            Existing Courses ({courses.length})
          </h2>
          {courses.length === 0 ? (
            <p className="text-xs text-[#F1EEF8]/55">No courses created yet.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {courses.map((c: Course) => (
                <div
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-semibold text-[#F8F7FB]">{c.title}</span>
                      <Badge variant={c.status === 'published' ? 'success' : 'neutral'}>
                        {c.status}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#F1EEF8]/60">
                      {c.nodeIds?.length || 0} nodes •{' '}
                      {Array.isArray(c.allowedPages)
                        ? `${c.allowedPages.length} pages`
                        : 'All enabled pages'}
                      {c.landingPage ? ` • Opens: ${c.landingPage}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => startEditCourse(c)}
                      className="text-[#1CB5FF] hover:underline cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => apiRequest(`/content/courses/${c.id}`, { method: 'DELETE' })}
                      className="text-rose-400 hover:underline cursor-pointer"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {showPathsManager && (
          <Card className="space-y-4 p-6 lg:col-span-2">
            <h2 className="font-display text-base font-bold text-[#F8F7FB]">
              Learning Paths {siteContent.navigation.enabledPages.learningPaths ? '' : '(Hidden from Sidebar)'}
            </h2>
            <form onSubmit={createPath} className="space-y-3">
              <input
                type="text"
                required
                value={pathTitle}
                onChange={(e) => setPathTitle(e.target.value)}
                placeholder="Learning path title"
                className="gz-input w-full rounded-xl px-3 py-2 text-xs"
              />
              <textarea
                rows={2}
                required
                value={pathDesc}
                onChange={(e) => setPathDesc(e.target.value)}
                placeholder="Learning path description"
                className="gz-input w-full rounded-xl px-3 py-2 text-xs"
              />
              <select
                multiple
                value={pathNodes}
                onChange={(e) =>
                  setPathNodes(Array.from(e.target.selectedOptions).map((o) => o.value))
                }
                className="gz-input h-28 w-full rounded-xl px-3 py-2 text-xs"
              >
                {nodes.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.title}
                  </option>
                ))}
              </select>
              <Button type="submit" variant="cyan" size="sm">Create &amp; Publish Path</Button>
            </form>

            <div className="space-y-2 border-t border-white/10 pt-3 text-xs">
              {paths.map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2">
                  <span className="font-semibold text-[#F8F7FB]">{p.title}</span>
                  <button
                    type="button"
                    onClick={() => apiRequest(`/content/learning-paths/${p.id}`, { method: 'DELETE' })}
                    className="text-rose-400 hover:underline cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}

// =============================================================================
// 5. Admin Media Gallery Management
// =============================================================================
export function AdminMediaGalleryPage() {
  const { media } = useMediaLibrary(true);
  const { folderTree, loading: foldersLoading, refresh: refreshFolders } = useDriveFolderTree();
  const { pushToast } = useToast();
  const [currentPath, setCurrentPath] = useState('/');
  const [showAllFlat, setShowAllFlat] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [editing, setEditing] = useState<MediaItem | null>(null);
  const [desc, setDesc] = useState('');
  const [tagsText, setTagsText] = useState('');

  const currentFolderNode = findFolderNodeByPath(folderTree, currentPath);
  const breadcrumbs = buildBreadcrumbsForPath(currentPath, folderTree?.name || 'LMS Root');
  const subfolders = currentFolderNode?.children || [];

  const normalizePath = (p?: string) => {
    if (!p || p === '/') return '/';
    const withSlash = p.startsWith('/') ? p : `/${p}`;
    return withSlash.replace(/\/+$/, '') || '/';
  };

  const visibleMedia = showAllFlat
    ? media
    : media.filter((m) => {
        if (currentFolderNode?.id && m.driveFolderId === currentFolderNode.id) return true;
        return normalizePath(m.folderPath) === normalizePath(currentPath);
      });

  const countInFolder = (fp: string, folderId?: string) => {
    const normFp = normalizePath(fp);
    return media.filter((m) => {
      if (folderId && m.driveFolderId === folderId) return true;
      const mp = normalizePath(m.folderPath);
      return mp === normFp || (normFp === '/' ? true : mp.startsWith(`${normFp}/`));
    }).length;
  };

  const handleSync = async () => {
    setSyncing(true);
    try {
      const res = await apiRequest<{
        summary: { discovered: number; added: number; updated: number; markedUnavailable: number };
      }>('/drive/sync', { method: 'POST', body: { fullRescan: true } });
      await refreshFolders();
      pushToast({
        type: 'success',
        title: 'Synced with Google Drive',
        description: `Found ${res.summary.discovered} files (+${res.summary.added} added, ${res.summary.updated} updated, ${res.summary.markedUnavailable} unavailable).`,
      });
    } catch (err: unknown) {
      pushToast({
        type: 'error',
        title: 'Sync failed',
        description: err instanceof Error ? err.message : 'Unable to sync Drive.',
      });
    } finally {
      setSyncing(false);
    }
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    const parentId = currentFolderNode?.id;
    if (!parentId || !newFolderName.trim()) return;
    setCreatingFolder(true);
    try {
      await apiRequest('/drive/create-folder', {
        method: 'POST',
        body: { name: newFolderName.trim(), parentId },
      });
      setNewFolderName('');
      await refreshFolders();
      pushToast({ type: 'success', title: 'Folder created in Drive' });
    } catch (err: unknown) {
      pushToast({
        type: 'error',
        title: 'Failed to create folder',
        description: err instanceof Error ? err.message : 'Error.',
      });
    } finally {
      setCreatingFolder(false);
    }
  };

  const openEdit = (m: MediaItem) => {
    setEditing(m);
    setDesc(m.description || '');
    setTagsText((m.tags || []).join(', '));
  };

  const saveMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    await apiRequest(`/media/${encodeURIComponent(editing.id)}`, {
      method: 'PATCH',
      body: {
        description: desc,
        tags: tagsText.split(',').map((s) => s.trim()).filter(Boolean),
      },
    });
    pushToast({ type: 'success', title: 'Media metadata updated' });
    setEditing(null);
  };

  const handleDelete = async (m: MediaItem) => {
    await apiRequest(`/media/${encodeURIComponent(m.id)}?trashInDrive=true`, {
      method: 'DELETE',
    });
    pushToast({ type: 'info', title: 'Media removed and trashed in Drive' });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Drive Inventory"
        title="Admin Media Gallery"
        description="Browse Google Drive folders and files live, create subfolders, sync changes made in Drive, edit metadata, or remove assets."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => refreshFolders()} loading={foldersLoading}>
              <RefreshCw className="h-3.5 w-3.5" /> Refresh Folders
            </Button>
            <Button size="sm" variant="cyan" onClick={handleSync} loading={syncing}>
              <RefreshCw className="h-3.5 w-3.5" /> Sync from Drive
            </Button>
          </div>
        }
      />

      <Card className="space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <nav className="flex flex-wrap items-center gap-1 text-xs" aria-label="Admin folder breadcrumbs">
            {breadcrumbs.map((crumb, idx) => (
              <React.Fragment key={crumb.path}>
                {idx > 0 && <ChevronRight className="h-3.5 w-3.5 text-[#F1EEF8]/40" />}
                <button
                  type="button"
                  onClick={() => {
                    setShowAllFlat(false);
                    setCurrentPath(crumb.path);
                  }}
                  className={`rounded-lg px-2 py-1 font-medium transition cursor-pointer ${
                    !showAllFlat && idx === breadcrumbs.length - 1
                      ? 'bg-[#1CB5FF]/15 text-[#1CB5FF]'
                      : 'text-[#F1EEF8]/70 hover:bg-white/[0.06] hover:text-white'
                  }`}
                >
                  {crumb.name}
                </button>
              </React.Fragment>
            ))}
          </nav>
          <button
            type="button"
            onClick={() => setShowAllFlat((v) => !v)}
            className="text-xs font-medium text-[#A98BFF] hover:underline cursor-pointer"
          >
            {showAllFlat ? 'Browse by folder' : `Show all files (${media.length})`}
          </button>
        </div>

        {!showAllFlat && (
          <>
            {subfolders.length > 0 && (
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {subfolders.map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setCurrentPath(sub.path)}
                    className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 text-left transition hover:border-[#1CB5FF]/45 hover:bg-white/[0.07] cursor-pointer"
                  >
                    <Folder className="h-4 w-4 shrink-0 text-amber-400" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[#F8F7FB]">{sub.name}</p>
                      <p className="text-[10px] text-[#F1EEF8]/50">
                        {(sub.children?.length || 0) > 0 ? `${sub.children?.length} folders • ` : ''}
                        {countInFolder(sub.path, sub.id)} files
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {currentFolderNode && (
              <form onSubmit={handleCreateFolder} className="flex flex-wrap gap-2 border-t border-white/10 pt-3">
                <input
                  type="text"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder={`New subfolder inside "${currentFolderNode.name}"...`}
                  className="gz-input flex-1 rounded-xl px-3 py-1.5 text-xs"
                />
                <Button type="submit" size="sm" variant="outline" loading={creatingFolder}>
                  <FolderPlus className="h-3.5 w-3.5" /> Create Folder
                </Button>
              </form>
            )}
          </>
        )}
      </Card>

      <Card className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-white/10 bg-white/[0.04] text-[#A98BFF]">
            <tr>
              <th className="px-4 py-3 font-semibold">File Name</th>
              <th className="px-4 py-3 font-semibold">Drive ID</th>
              <th className="px-4 py-3 font-semibold">Folder</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold">Size</th>
              <th className="px-4 py-3 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {visibleMedia.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-[#F1EEF8]/55">
                  No files directly in this folder. Upload files or click <strong>Sync from Drive</strong> to pull updates.
                </td>
              </tr>
            ) : (
              visibleMedia.map((m) => (
                <tr key={m.id} className="hover:bg-white/[0.04]">
                  <td className="px-4 py-3 font-semibold text-[#F8F7FB]">{m.fileName}</td>
                  <td className="px-4 py-3 font-mono text-[11px] text-[#F1EEF8]/55">{m.driveFileId}</td>
                  <td className="px-4 py-3 font-mono text-[11px] text-[#F1EEF8]/70">{m.folderPath}</td>
                  <td className="px-4 py-3">
                    <Badge variant={m.status === 'available' ? 'success' : 'danger'}>{m.status}</Badge>
                  </td>
                  <td className="px-4 py-3 font-mono text-[#1CB5FF]">{formatBytes(m.sizeBytes)}</td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => openEdit(m)}
                      className="text-[#1CB5FF] hover:underline cursor-pointer"
                    >
                      Edit Metadata
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(m)}
                      className="text-rose-400 hover:underline cursor-pointer"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </Card>

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title="Edit Media Metadata">
        <form onSubmit={saveMeta} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#F1EEF8]/80">Description</label>
            <textarea
              rows={3}
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              className="gz-input mt-1 w-full rounded-xl px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#F1EEF8]/80">Tags (comma separated)</label>
            <input
              type="text"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              className="gz-input mt-1 w-full rounded-xl px-3 py-2 text-xs"
            />
          </div>
          <Button type="submit" variant="cyan">Save Metadata</Button>
        </form>
      </Modal>
    </div>
  );
}

// =============================================================================
// 6. Categories & Tags
// =============================================================================
export function CategoriesTagsPage() {
  const categories = useCategories();
  const { pushToast } = useToast();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/content/categories', {
      method: 'POST',
      body: { name, description, displayOrder: categories.length + 1 },
    });
    setName('');
    setDescription('');
    pushToast({ type: 'success', title: 'Category added' });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Taxonomy"
        title="Categories & Tags"
        description="Organize learning nodes and media items into structured academic domains."
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="mb-3 font-display text-base font-bold text-[#F8F7FB]">Add Category</h2>
          <form onSubmit={handleAdd} className="space-y-3">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Category name (e.g., Artificial Intelligence)"
              className="gz-input w-full rounded-xl px-3.5 py-2 text-xs"
            />
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short description"
              className="gz-input w-full rounded-xl px-3.5 py-2 text-xs"
            />
            <Button type="submit" variant="cyan" size="sm">Add Category</Button>
          </form>
        </Card>

        <Card className="p-6">
          <h2 className="mb-3 font-display text-base font-bold text-[#F8F7FB]">Existing Categories</h2>
          <div className="divide-y divide-white/10 text-xs">
            {categories.map((c) => (
              <div key={c.id} className="flex items-center justify-between py-2.5">
                <div>
                  <p className="font-semibold text-[#F8F7FB]">{c.name}</p>
                  {c.description && <p className="text-[#F1EEF8]/60">{c.description}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => apiRequest(`/content/categories/${c.id}`, { method: 'DELETE' })}
                  className="text-rose-400 hover:underline cursor-pointer"
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

// =============================================================================
// 7. Announcements Manager
// =============================================================================
export function AnnouncementsManagerPage() {
  const announcements = useAnnouncements(true);
  const { courses } = useCourses(true);
  const { pushToast } = useToast();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [priority, setPriority] = useState<'normal' | 'important' | 'urgent'>('normal');
  const [courseIds, setCourseIds] = useState<string[]>([]);
  const [isFeatured, setIsFeatured] = useState(false);

  const courseNameMap = new Map(courses.map((c) => [c.id, c.title]));

  const toggleCourse = (id: string) => {
    setCourseIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/content/announcements', {
      method: 'POST',
      body: { title, body, priority, courseIds, isFeatured, status: 'published' },
    });
    setTitle('');
    setBody('');
    setCourseIds([]);
    pushToast({ type: 'success', title: 'Announcement published' });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Communications"
        title="Announcements"
        description="Broadcast updates to specific courses (learners only see announcements for courses they are enrolled in) or leave unchecked for all members."
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="mb-3 font-display text-base font-bold text-[#F8F7FB]">Publish Announcement</h2>
          <form onSubmit={handleCreate} className="space-y-3">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Announcement headline"
              className="gz-input w-full rounded-xl px-3.5 py-2 text-xs"
            />
            <textarea
              rows={4}
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Announcement details..."
              className="gz-input w-full rounded-xl px-3.5 py-2 text-xs"
            />
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#A98BFF]">
                Target Courses (leave all unchecked for Global / All Members)
              </label>
              {courses.length === 0 ? (
                <p className="text-[11px] text-[#F1EEF8]/50">No courses created yet — announcement will be visible to all.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {courses.map((c) => {
                    const checked = courseIds.includes(c.id);
                    return (
                      <label
                        key={c.id}
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs transition ${
                          checked
                            ? 'border-[#1CB5FF]/50 bg-[#1CB5FF]/15 text-[#1CB5FF]'
                            : 'border-white/10 bg-white/[0.03] text-[#F1EEF8]/70'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCourse(c.id)}
                        />
                        <span>{c.title}</span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
            <div className="flex items-center gap-4">
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as 'normal' | 'important' | 'urgent')}
                className="gz-input rounded-xl px-3 py-2 text-xs"
              >
                <option value="normal">Normal</option>
                <option value="important">Important</option>
                <option value="urgent">Urgent</option>
              </select>
              <label className="flex items-center gap-2 text-xs text-[#F1EEF8]/85">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                />
                Featured on Daily Learning
              </label>
            </div>
            <Button type="submit" variant="cyan" size="sm">Publish Announcement</Button>
          </form>
        </Card>

        <Card className="space-y-3 p-6">
          <h2 className="font-display text-base font-bold text-[#F8F7FB]">Published Announcements</h2>
          {announcements.map((a) => (
            <div key={a.id} className="rounded-xl border border-white/10 bg-white/[0.04] p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[#F8F7FB]">{a.title}</span>
                <button
                  type="button"
                  onClick={() => apiRequest(`/content/announcements/${a.id}`, { method: 'DELETE' })}
                  className="text-rose-400 hover:underline cursor-pointer"
                >
                  Delete
                </button>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {Array.isArray(a.courseIds) && a.courseIds.length > 0 ? (
                  a.courseIds.map((cid) => (
                    <Badge key={cid} variant="primary">
                      {courseNameMap.get(cid) || cid}
                    </Badge>
                  ))
                ) : (
                  <Badge variant="neutral">All Courses</Badge>
                )}
              </div>
              <p className="mt-1.5 text-[#F1EEF8]/70">{a.body}</p>
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}

// =============================================================================
// 8. Scheduled Publishing
// =============================================================================
export function ScheduledPublishingPage() {
  const { nodes } = usePublishedNodes(true);
  const { pushToast } = useToast();
  const [running, setRunning] = useState(false);

  const scheduledNodes = nodes.filter((n) => n.status === 'scheduled');

  const triggerNow = async () => {
    setRunning(true);
    try {
      const res = await apiRequest<{
        publishedNodes: number;
        publishedCourses: number;
        publishedAnnouncements: number;
      }>('/content/publishing/run', { method: 'POST' });
      pushToast({
        type: 'success',
        title: 'Scheduled publisher executed',
        description: `Published ${res.publishedNodes} nodes, ${res.publishedCourses} courses, ${res.publishedAnnouncements} announcements.`,
      });
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Server-Controlled Releases"
        title="Scheduled Publishing"
        description="Scheduled content stays invisible to learners until its scheduled timestamp is reached on the server."
        actions={
          <Button variant="cyan" onClick={triggerNow} loading={running}>
            <RefreshCw className="h-4 w-4" /> Run Publisher Check Now
          </Button>
        }
      />

      <Card className="p-6">
        {scheduledNodes.length === 0 ? (
          <div className="py-8 text-center text-xs text-[#F1EEF8]/60">
            <CalendarClock className="mx-auto mb-2 h-7 w-7 text-[#A98BFF]" />
            No learning nodes currently awaiting scheduled publication.
          </div>
        ) : (
          <div className="divide-y divide-white/10 text-xs">
            {scheduledNodes.map((n) => (
              <div key={n.id} className="flex items-center justify-between py-3">
                <div>
                  <Link to={`/admin/nodes/${n.id}`} className="font-bold text-[#F8F7FB] hover:text-[#1CB5FF]">
                    {n.title}
                  </Link>
                  <p className="text-[#F1EEF8]/60">
                    Scheduled for: {formatDateTime(n.scheduledPublishAt)}
                  </p>
                </div>
                <Badge variant="warning">Scheduled</Badge>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

// =============================================================================
// 9. Learning Analytics
// =============================================================================
export function LearningAnalyticsPage() {
  const [data, setData] = useState<{
    totals: Record<string, number>;
    popularNodes: Array<{
      id: string;
      title: string;
      contentType: string;
      viewCount: number;
      completionCount: number;
    }>;
    recentUploads: UploadJob[];
    driveStatus: DriveIntegrationStatus;
  } | null>(null);

  useEffect(() => {
    apiRequest<typeof data>('/admin/analytics')
      .then((res) => setData(res))
      .catch(() => undefined);
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Platform Telemetry"
        title="Learning Analytics"
        description="Platform-wide engagement, user growth, popular learning nodes, and Drive synchronization metrics."
      />

      {!data ? (
        <div className="gz-glow-card h-48 animate-pulse rounded-2xl" />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="p-5">
              <p className="text-xs text-[#F1EEF8]/65">Registered Accounts</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#F8F7FB]">
                <AnimatedStatValue value={data.totals.totalUsers} />
              </p>
              <p className="text-[11px] text-emerald-300">
                {data.totals.activeUsers} active • {data.totals.newUsersLast7Days} new (7d)
              </p>
            </Card>
            <Card className="p-5">
              <p className="text-xs text-[#F1EEF8]/65">Published Learning Nodes</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#1CB5FF]">
                <AnimatedStatValue value={data.totals.publishedNodes} />
              </p>
              <p className="text-[11px] text-[#F1EEF8]/60">
                {data.totals.scheduledNodes} scheduled
              </p>
            </Card>
            <Card className="p-5">
              <p className="text-xs text-[#F1EEF8]/65">Indexed Drive Media</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#A98BFF]">
                <AnimatedStatValue value={data.totals.totalMedia} />
              </p>
              <p className="text-[11px] text-[#F1EEF8]/60">
                {formatBytes(data.totals.totalMediaBytes)} total
              </p>
            </Card>
            <Card className="p-5">
              <p className="text-xs text-[#F1EEF8]/65">Completed Resources</p>
              <p className="mt-1 font-mono text-2xl font-bold text-emerald-300">
                <AnimatedStatValue value={data.totals.completedResourcesCount} />
              </p>
              <p className="text-[11px] text-[#F1EEF8]/60">
                across {data.totals.totalProgressRecords} learner sessions
              </p>
            </Card>
          </div>

          <Card className="p-6">
            <h2 className="mb-3 font-display text-base font-bold text-[#F8F7FB]">
              Most Popular Learning Nodes
            </h2>
            <div className="divide-y divide-white/10 text-xs">
              {data.popularNodes.map((n) => (
                <div key={n.id} className="flex items-center justify-between py-2.5">
                  <span className="font-semibold text-[#F8F7FB]">{n.title}</span>
                  <span className="font-mono text-[#1CB5FF]">{n.viewCount} views</span>
                </div>
              ))}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}

// =============================================================================
// 10. Audit Logs
// =============================================================================
export function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);

  useEffect(() => {
    const q = query(collection(db, 'auditLogs'), orderBy('timestamp', 'desc'));
    const unsub = onSnapshot(q, (snap) => {
      setLogs(snap.docs.slice(0, 100).map((d) => d.data() as AuditLog));
    });
    return () => unsub();
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Security & Governance"
        title="Audit Logs"
        description="Immutable server-recorded log of administrative, security, publishing, and Drive actions."
      />
      <Card className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-white/10 bg-white/[0.04] text-[#A98BFF]">
            <tr>
              <th className="px-4 py-3 font-semibold">Timestamp</th>
              <th className="px-4 py-3 font-semibold">Actor</th>
              <th className="px-4 py-3 font-semibold">Role</th>
              <th className="px-4 py-3 font-semibold">Action</th>
              <th className="px-4 py-3 font-semibold">Target</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {logs.map((l) => (
              <tr key={l.id} className="hover:bg-white/[0.04]">
                <td className="px-4 py-3 font-mono text-[11px] text-[#F1EEF8]/55">
                  {formatDateTime(l.timestamp)}
                </td>
                <td className="px-4 py-3 text-[#F8F7FB]">{l.actorEmail || l.actorUid}</td>
                <td className="px-4 py-3">
                  <Badge variant="neutral">{l.actorRole}</Badge>
                </td>
                <td className="px-4 py-3 font-mono font-semibold text-[#1CB5FF]">{l.action}</td>
                <td className="px-4 py-3 font-mono text-[11px] text-[#F1EEF8]/70">
                  {l.targetType}:{l.targetId}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

// =============================================================================
// 11. System Settings (Owner Only)
// =============================================================================
export function SystemSettingsPage() {
  const { settings } = useSettings();
  const { nodes } = usePublishedNodes(false);
  const { pushToast } = useToast();

  const [schoolName, setSchoolName] = useState(settings.branding.schoolName);
  const [tagline, setTagline] = useState(settings.branding.tagline);
  const [primaryColor, setPrimaryColor] = useState(settings.branding.primaryColor);
  const [accentColor, setAccentColor] = useState(settings.branding.accentColor);
  const [secondaryColor, setSecondaryColor] = useState(
    settings.branding.secondaryColor || '#D938E8'
  );
  const [logoUrl, setLogoUrl] = useState(settings.branding.logoUrl || '');
  const [backgroundAnimation, setBackgroundAnimation] = useState<BackgroundAnimationType>(
    settings.branding.backgroundAnimation || 'dot-matrix'
  );
  const [backgroundSpeed, setBackgroundSpeed] = useState<'slow' | 'normal' | 'fast'>(
    settings.branding.backgroundSpeed || 'normal'
  );
  const [glowIntensity, setGlowIntensity] = useState<'subtle' | 'vibrant' | 'maximum'>(
    settings.branding.glowIntensity || 'maximum'
  );
  const [allowLearnerUploads, setAllowLearnerUploads] = useState(
    settings.uploadRestrictions.allowLearnerUploads
  );
  const [dailyFeaturedNodeId, setDailyFeaturedNodeId] = useState(
    settings.dailyFeaturedNodeId || ''
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setSchoolName(settings.branding.schoolName);
    setTagline(settings.branding.tagline);
    setPrimaryColor(settings.branding.primaryColor);
    setAccentColor(settings.branding.accentColor);
    setSecondaryColor(settings.branding.secondaryColor || '#D938E8');
    setLogoUrl(settings.branding.logoUrl || '');
    setBackgroundAnimation(settings.branding.backgroundAnimation || 'dot-matrix');
    setBackgroundSpeed(settings.branding.backgroundSpeed || 'normal');
    setGlowIntensity(settings.branding.glowIntensity || 'maximum');
    setAllowLearnerUploads(settings.uploadRestrictions.allowLearnerUploads);
    setDailyFeaturedNodeId(settings.dailyFeaturedNodeId || '');
  }, [settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest<{ settings: SystemSettings }>('/admin/settings', {
        method: 'PATCH',
        body: {
          branding: {
            schoolName,
            tagline,
            primaryColor,
            accentColor,
            secondaryColor,
            logoUrl: logoUrl || undefined,
            backgroundAnimation,
            backgroundSpeed,
            glowIntensity,
          },
          uploadRestrictions: {
            ...settings.uploadRestrictions,
            allowLearnerUploads,
          },
          dailyFeaturedNodeId: dailyFeaturedNodeId || null,
        },
      });
      pushToast({ type: 'success', title: 'System settings saved' });
    } catch (err: unknown) {
      pushToast({
        type: 'error',
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Error.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Owner Configuration"
        title="System Settings & Brand Studio"
        description="Customize GenZSchool branding, logo mark, aurora color tokens, canvas background animations, and learner permissions."
      />
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="p-6 lg:col-span-7">
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#F1EEF8]/80">School Name</label>
                <input
                  type="text"
                  required
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  className="gz-input mt-1 w-full rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#F1EEF8]/80">Tagline</label>
                <input
                  type="text"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  className="gz-input mt-1 w-full rounded-xl px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-[#F1EEF8]/80">Signal Cyan</label>
                <input
                  type="color"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  className="mt-1 h-10 w-24 cursor-pointer rounded-lg border border-white/15 bg-transparent"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#F1EEF8]/80">Build Violet</label>
                <input
                  type="color"
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="mt-1 h-10 w-24 cursor-pointer rounded-lg border border-white/15 bg-transparent"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#F1EEF8]/80">Aurora Magenta</label>
                <input
                  type="color"
                  value={secondaryColor}
                  onChange={(e) => setSecondaryColor(e.target.value)}
                  className="mt-1 h-10 w-24 cursor-pointer rounded-lg border border-white/15 bg-transparent"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-[#F1EEF8]/80">
                  Background Animation
                </label>
                <select
                  value={backgroundAnimation}
                  onChange={(e) =>
                    setBackgroundAnimation(e.target.value as BackgroundAnimationType)
                  }
                  className="gz-input mt-1 w-full rounded-xl px-3 py-2 text-xs"
                >
                  {ANIMATION_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#F1EEF8]/80">Speed</label>
                <select
                  value={backgroundSpeed}
                  onChange={(e) =>
                    setBackgroundSpeed(e.target.value as 'slow' | 'normal' | 'fast')
                  }
                  className="gz-input mt-1 w-full rounded-xl px-3 py-2 text-xs"
                >
                  <option value="slow">Slow</option>
                  <option value="normal">Normal</option>
                  <option value="fast">Fast</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#F1EEF8]/80">Glow Intensity</label>
                <select
                  value={glowIntensity}
                  onChange={(e) =>
                    setGlowIntensity(e.target.value as 'subtle' | 'vibrant' | 'maximum')
                  }
                  className="gz-input mt-1 w-full rounded-xl px-3 py-2 text-xs"
                >
                  <option value="subtle">Subtle</option>
                  <option value="vibrant">Vibrant</option>
                  <option value="maximum">Maximum</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#F1EEF8]/80">
                Custom Logo Image URL (optional — defaults to GenZSchool logo)
              </label>
              <input
                type="url"
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
                className="gz-input mt-1 w-full rounded-xl px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#F1EEF8]/80">
                Today&apos;s Featured Topic Override
              </label>
              <select
                value={dailyFeaturedNodeId}
                onChange={(e) => setDailyFeaturedNodeId(e.target.value)}
                className="gz-input mt-1 w-full rounded-xl px-3 py-2 text-xs"
              >
                <option value="">Auto-select featured / latest published node</option>
                {nodes.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.title}
                  </option>
                ))}
              </select>
            </div>

            <label className="flex items-center gap-2 text-xs font-medium text-[#F1EEF8]/85">
              <input
                type="checkbox"
                checked={allowLearnerUploads}
                onChange={(e) => setAllowLearnerUploads(e.target.checked)}
              />
              Allow Learners to upload assignments into designated Drive folder
            </label>

            <Button type="submit" variant="cyan" loading={saving}>
              Save System Settings
            </Button>
          </form>
        </Card>

        {/* Live Brand Preview */}
        <Card className="space-y-5 p-6 lg:col-span-5">
          <h2 className="font-display text-base font-bold text-[#F8F7FB]">Live Brand Preview</h2>
          <div className="rounded-2xl border border-white/10 bg-[#040610] p-5">
            <BrandLogo
              variant="lockup"
              size="lg"
              showTagline
              tagline={tagline}
              schoolName={schoolName}
              customLogoUrl={logoUrl || undefined}
            />
          </div>
          <div className="grid grid-cols-3 gap-3 text-center text-[11px]">
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
              <img
                src="/logo.jpeg"
                alt="GenZSchool Icon Mark"
                className="mx-auto h-10 w-10 rounded-xl object-cover drop-shadow-[0_0_12px_rgba(28,181,255,0.45)]"
              />
              <p className="mt-2 text-[#F1EEF8]/70">Icon Mark (logo.jpeg)</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
              <img
                src="/logo.png"
                alt="GenZSchool Transparent Wordmark"
                className="mx-auto h-10 w-auto object-contain drop-shadow-[0_0_12px_rgba(28,181,255,0.45)]"
              />
              <p className="mt-2 text-[#F1EEF8]/70">Wordmark (logo.png)</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#05050B] p-3">
              <img
                src="/mainLogo.jpeg"
                alt="GenZSchool Full Banner Logo"
                className="mx-auto h-10 w-auto rounded-lg object-contain"
              />
              <p className="mt-2 text-[#F1EEF8]/70">Main Banner</p>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
