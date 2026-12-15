import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import {
  CalendarClock,
  Copy,
  Edit3,
  HardDrive,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {
  AuditLog,
  Course,
  DriveIntegrationStatus,
  LearningNode,
  MediaItem,
  RelationshipType,
  SystemSettings,
  UploadJob,
} from '@genz-lms/shared';
import { useAuth } from '../../contexts/AuthContext';
import { useSettings } from '../../contexts/SettingsContext';
import { useToast } from '../../contexts/ToastContext';
import {
  useAnnouncements,
  useCategories,
  useCourses,
  useLearningPaths,
  useMediaLibrary,
  usePublishedNodes,
  useRelationships,
} from '../../hooks/useLmsData';
import { apiRequest } from '../../lib/api';
import { db } from '../../lib/firebase';
import { formatBytes, formatDateTime } from '../../lib/format';
import { KnowledgeGraphCanvas } from '../../components/knowledge/KnowledgeGraphCanvas';
import { Badge, Button, Card, ConfirmDialog, Modal, PageHeader } from '../../components/ui/Primitives';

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
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-4 py-2 text-xs font-semibold text-white"
            >
              <Plus className="h-4 w-4" /> New Learning Node
            </Link>
            <Link
              to="/admin/uploads"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Upload Media
            </Link>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <p className="text-xs text-slate-500">Total Learning Nodes</p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900">{nodes.length}</p>
          <p className="mt-1 text-[11px] text-emerald-600">
            {nodes.filter((n) => n.status === 'published').length} published
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs text-slate-500">Drive Media Assets</p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900">
            {media.filter((m) => m.status === 'available').length}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Private authenticated delivery</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs text-slate-500">Courses</p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900">{courses.length}</p>
        </Card>
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500">Google Drive</p>
            <HardDrive className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-1 text-sm font-bold text-slate-900">
            {driveStatus?.connected ? 'Connected' : 'Not Connected'}
          </p>
          <Link to="/admin/drive" className="mt-1 inline-block text-[11px] font-medium text-indigo-600 hover:underline">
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
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-4 py-2 text-xs font-semibold text-white"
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
            className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${
              statusFilter === st ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      <Card className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3 font-semibold">Title</th>
              <th className="px-4 py-3 font-semibold">Type</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold">Updated</th>
              <th className="px-4 py-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((n) => (
              <tr key={n.id} className="hover:bg-slate-50">
                <td className="px-4 py-3">
                  <Link to={`/admin/nodes/${n.id}`} className="font-semibold text-slate-900 hover:text-indigo-600">
                    {n.title}
                  </Link>
                </td>
                <td className="px-4 py-3 capitalize">{n.contentType}</td>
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
                <td className="px-4 py-3 text-slate-500">{formatDateTime(n.updatedAt)}</td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex items-center gap-1.5">
                    <Link
                      to={`/admin/nodes/${n.id}`}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600"
                      title="Edit"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDuplicate(n.id)}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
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
                      className="rounded-lg p-1.5 text-red-500 hover:bg-red-50"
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
  const { courses } = useCourses(true);
  const { paths } = useLearningPaths(true);
  const { nodes } = usePublishedNodes(true);
  const categories = useCategories();
  const { pushToast } = useToast();

  const [courseTitle, setCourseTitle] = useState('');
  const [courseDesc, setCourseDesc] = useState('');
  const [courseNodes, setCourseNodes] = useState<string[]>([]);

  const [pathTitle, setPathTitle] = useState('');
  const [pathDesc, setPathDesc] = useState('');
  const [pathNodes, setPathNodes] = useState<string[]>([]);

  const createCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/content/courses', {
      method: 'POST',
      body: {
        title: courseTitle,
        shortDescription: courseDesc,
        fullDescription: courseDesc,
        categoryId: categories[0]?.id || 'general',
        difficulty: 'beginner',
        status: 'published',
        modules: [{ id: 'mod_1', title: 'Core Curriculum', order: 1, nodeIds: courseNodes }],
        estimatedMinutes: 90,
      },
    });
    setCourseTitle('');
    setCourseDesc('');
    setCourseNodes([]);
    pushToast({ type: 'success', title: 'Course created & published' });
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

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Curriculum Assembly"
        title="Courses & Learning Paths"
        description="Assemble published learning nodes into structured courses and ordered learning paths."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900">Create Course</h2>
          <form onSubmit={createCourse} className="space-y-3">
            <input
              type="text"
              required
              value={courseTitle}
              onChange={(e) => setCourseTitle(e.target.value)}
              placeholder="Course title"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <textarea
              rows={2}
              required
              value={courseDesc}
              onChange={(e) => setCourseDesc(e.target.value)}
              placeholder="Course description"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <select
              multiple
              value={courseNodes}
              onChange={(e) =>
                setCourseNodes(Array.from(e.target.selectedOptions).map((o) => o.value))
              }
              className="h-28 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            >
              {nodes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.title}
                </option>
              ))}
            </select>
            <Button type="submit" size="sm">Create &amp; Publish Course</Button>
          </form>

          <div className="border-t border-slate-100 pt-3 space-y-2 text-xs">
            {courses.map((c: Course) => (
              <div key={c.id} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
                <span className="font-semibold text-slate-800">{c.title}</span>
                <button
                  type="button"
                  onClick={() => apiRequest(`/content/courses/${c.id}`, { method: 'DELETE' })}
                  className="text-red-600 hover:underline"
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900">Create Learning Path</h2>
          <form onSubmit={createPath} className="space-y-3">
            <input
              type="text"
              required
              value={pathTitle}
              onChange={(e) => setPathTitle(e.target.value)}
              placeholder="Learning path title"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <textarea
              rows={2}
              required
              value={pathDesc}
              onChange={(e) => setPathDesc(e.target.value)}
              placeholder="Learning path description"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <select
              multiple
              value={pathNodes}
              onChange={(e) =>
                setPathNodes(Array.from(e.target.selectedOptions).map((o) => o.value))
              }
              className="h-28 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            >
              {nodes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.title}
                </option>
              ))}
            </select>
            <Button type="submit" size="sm">Create &amp; Publish Path</Button>
          </form>

          <div className="border-t border-slate-100 pt-3 space-y-2 text-xs">
            {paths.map((p) => (
              <div key={p.id} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
                <span className="font-semibold text-slate-800">{p.title}</span>
                <button
                  type="button"
                  onClick={() => apiRequest(`/content/learning-paths/${p.id}`, { method: 'DELETE' })}
                  className="text-red-600 hover:underline"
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
// 5. Admin Media Gallery Management
// =============================================================================
export function AdminMediaGalleryPage() {
  const { media } = useMediaLibrary(true);
  const { pushToast } = useToast();
  const [editing, setEditing] = useState<MediaItem | null>(null);
  const [desc, setDesc] = useState('');
  const [tagsText, setTagsText] = useState('');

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
        description="Inspect indexed Google Drive files, edit LMS metadata, or remove unavailable/deleted assets."
      />

      <Card className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3 font-semibold">File Name</th>
              <th className="px-4 py-3 font-semibold">Drive ID</th>
              <th className="px-4 py-3 font-semibold">Folder</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold">Size</th>
              <th className="px-4 py-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {media.map((m) => (
              <tr key={m.id} className="hover:bg-slate-50">
                <td className="px-4 py-3 font-semibold text-slate-900">{m.fileName}</td>
                <td className="px-4 py-3 font-mono text-[11px] text-slate-500">{m.driveFileId}</td>
                <td className="px-4 py-3 font-mono text-[11px]">{m.folderPath}</td>
                <td className="px-4 py-3">
                  <Badge variant={m.status === 'available' ? 'success' : 'danger'}>{m.status}</Badge>
                </td>
                <td className="px-4 py-3 font-mono">{formatBytes(m.sizeBytes)}</td>
                <td className="px-4 py-3 text-right space-x-2">
                  <button
                    type="button"
                    onClick={() => openEdit(m)}
                    className="text-indigo-600 hover:underline"
                  >
                    Edit Metadata
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(m)}
                    className="text-red-600 hover:underline"
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title="Edit Media Metadata">
        <form onSubmit={saveMeta} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700">Description</label>
            <textarea
              rows={3}
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Tags (comma separated)</label>
            <input
              type="text"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <Button type="submit">Save Metadata</Button>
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
          <h2 className="mb-3 text-base font-bold text-slate-900">Add Category</h2>
          <form onSubmit={handleAdd} className="space-y-3">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Category name (e.g., Artificial Intelligence)"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-xs"
            />
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short description"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-xs"
            />
            <Button type="submit" size="sm">Add Category</Button>
          </form>
        </Card>

        <Card className="p-6">
          <h2 className="mb-3 text-base font-bold text-slate-900">Existing Categories</h2>
          <div className="divide-y divide-slate-100 text-xs">
            {categories.map((c) => (
              <div key={c.id} className="flex items-center justify-between py-2.5">
                <div>
                  <p className="font-semibold text-slate-900">{c.name}</p>
                  {c.description && <p className="text-slate-500">{c.description}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => apiRequest(`/content/categories/${c.id}`, { method: 'DELETE' })}
                  className="text-red-600 hover:underline"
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
  const { pushToast } = useToast();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [priority, setPriority] = useState<'normal' | 'important' | 'urgent'>('normal');
  const [isFeatured, setIsFeatured] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/content/announcements', {
      method: 'POST',
      body: { title, body, priority, isFeatured, status: 'published' },
    });
    setTitle('');
    setBody('');
    pushToast({ type: 'success', title: 'Announcement published' });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Communications"
        title="Announcements"
        description="Broadcast campus updates and featured notices to learners and staff."
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="mb-3 text-base font-bold text-slate-900">Publish Announcement</h2>
          <form onSubmit={handleCreate} className="space-y-3">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Announcement headline"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-xs"
            />
            <textarea
              rows={4}
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Announcement details..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-xs"
            />
            <div className="flex items-center gap-4">
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as 'normal' | 'important' | 'urgent')}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
              >
                <option value="normal">Normal</option>
                <option value="important">Important</option>
                <option value="urgent">Urgent</option>
              </select>
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                />
                Featured on Daily Learning
              </label>
            </div>
            <Button type="submit" size="sm">Publish Announcement</Button>
          </form>
        </Card>

        <Card className="p-6 space-y-3">
          <h2 className="text-base font-bold text-slate-900">Published Announcements</h2>
          {announcements.map((a) => (
            <div key={a.id} className="rounded-xl border border-slate-200 p-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900">{a.title}</span>
                <button
                  type="button"
                  onClick={() => apiRequest(`/content/announcements/${a.id}`, { method: 'DELETE' })}
                  className="text-red-600 hover:underline"
                >
                  Delete
                </button>
              </div>
              <p className="mt-1 text-slate-600">{a.body}</p>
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
          <Button onClick={triggerNow} loading={running}>
            <RefreshCw className="h-4 w-4" /> Run Publisher Check Now
          </Button>
        }
      />

      <Card className="p-6">
        {scheduledNodes.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500">
            <CalendarClock className="mx-auto mb-2 h-7 w-7 text-slate-400" />
            No learning nodes currently awaiting scheduled publication.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 text-xs">
            {scheduledNodes.map((n) => (
              <div key={n.id} className="flex items-center justify-between py-3">
                <div>
                  <Link to={`/admin/nodes/${n.id}`} className="font-bold text-slate-900 hover:text-indigo-600">
                    {n.title}
                  </Link>
                  <p className="text-slate-500">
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
        <div className="h-48 animate-pulse rounded-2xl bg-slate-200" />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="p-5">
              <p className="text-xs text-slate-500">Registered Accounts</p>
              <p className="mt-1 font-mono text-2xl font-bold">{data.totals.totalUsers}</p>
              <p className="text-[11px] text-emerald-600">
                {data.totals.activeUsers} active • {data.totals.newUsersLast7Days} new (7d)
              </p>
            </Card>
            <Card className="p-5">
              <p className="text-xs text-slate-500">Published Learning Nodes</p>
              <p className="mt-1 font-mono text-2xl font-bold">{data.totals.publishedNodes}</p>
              <p className="text-[11px] text-slate-500">
                {data.totals.scheduledNodes} scheduled
              </p>
            </Card>
            <Card className="p-5">
              <p className="text-xs text-slate-500">Indexed Drive Media</p>
              <p className="mt-1 font-mono text-2xl font-bold">{data.totals.totalMedia}</p>
              <p className="text-[11px] text-slate-500">
                {formatBytes(data.totals.totalMediaBytes)} total
              </p>
            </Card>
            <Card className="p-5">
              <p className="text-xs text-slate-500">Completed Resources</p>
              <p className="mt-1 font-mono text-2xl font-bold text-emerald-600">
                {data.totals.completedResourcesCount}
              </p>
              <p className="text-[11px] text-slate-500">
                across {data.totals.totalProgressRecords} learner sessions
              </p>
            </Card>
          </div>

          <Card className="p-6">
            <h2 className="mb-3 text-base font-bold text-slate-900">Most Popular Learning Nodes</h2>
            <div className="divide-y divide-slate-100 text-xs">
              {data.popularNodes.map((n) => (
                <div key={n.id} className="flex items-center justify-between py-2.5">
                  <span className="font-semibold text-slate-900">{n.title}</span>
                  <span className="font-mono text-slate-600">{n.viewCount} views</span>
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
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3 font-semibold">Timestamp</th>
              <th className="px-4 py-3 font-semibold">Actor</th>
              <th className="px-4 py-3 font-semibold">Role</th>
              <th className="px-4 py-3 font-semibold">Action</th>
              <th className="px-4 py-3 font-semibold">Target</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="px-4 py-3 font-mono text-[11px] text-slate-500">
                  {formatDateTime(l.timestamp)}
                </td>
                <td className="px-4 py-3">{l.actorEmail || l.actorUid}</td>
                <td className="px-4 py-3">
                  <Badge variant="neutral">{l.actorRole}</Badge>
                </td>
                <td className="px-4 py-3 font-mono font-semibold text-indigo-700">{l.action}</td>
                <td className="px-4 py-3 font-mono text-[11px]">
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
  const [logoUrl, setLogoUrl] = useState(settings.branding.logoUrl || '');
  const [allowLearnerUploads, setAllowLearnerUploads] = useState(
    settings.uploadRestrictions.allowLearnerUploads
  );
  const [dailyFeaturedNodeId, setDailyFeaturedNodeId] = useState(
    settings.dailyFeaturedNodeId || ''
  );
  const [saving, setSaving] = useState(false);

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
            logoUrl: logoUrl || undefined,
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
        title="System Settings"
        description="Customize branding, learner upload permissions, and daily featured content."
      />
      <Card className="max-w-2xl p-6">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">School Name</label>
              <input
                type="text"
                required
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Tagline</label>
              <input
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Primary Brand Color</label>
              <input
                type="color"
                value={primaryColor}
                onChange={(e) => setPrimaryColor(e.target.value)}
                className="mt-1 h-10 w-24 rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Accent Color</label>
              <input
                type="color"
                value={accentColor}
                onChange={(e) => setAccentColor(e.target.value)}
                className="mt-1 h-10 w-24 rounded-lg border border-slate-300"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Logo Image URL (optional)</label>
            <input
              type="url"
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Today&apos;s Featured Topic Override
            </label>
            <select
              value={dailyFeaturedNodeId}
              onChange={(e) => setDailyFeaturedNodeId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            >
              <option value="">Auto-select featured / latest published node</option>
              {nodes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.title}
                </option>
              ))}
            </select>
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={allowLearnerUploads}
              onChange={(e) => setAllowLearnerUploads(e.target.checked)}
            />
            Allow Learners to upload assignments into designated Drive folder
          </label>

          <Button type="submit" loading={saving}>Save System Settings</Button>
        </form>
      </Card>
    </div>
  );
}
