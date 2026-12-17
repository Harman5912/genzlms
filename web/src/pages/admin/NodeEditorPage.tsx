import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { Eye, Plus, Save, Trash2 } from 'lucide-react';
import {
  DifficultyLevel,
  ExternalReference,
  LearningNode,
  NodeContentType,
  NodeRevision,
  PublicationStatus,
} from '@genz-lms/shared';
import { useCategories, useMediaLibrary, usePublishedNodes } from '../../hooks/useLmsData';
import { useToast } from '../../contexts/ToastContext';
import { apiRequest } from '../../lib/api';
import { db } from '../../lib/firebase';
import { formatDateTime } from '../../lib/format';
import { Badge, Button, Card, Modal, PageHeader } from '../../components/ui/Primitives';

export function NodeEditorPage() {
  const { nodeId } = useParams<{ nodeId: string }>();
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const categories = useCategories();
  const { media } = useMediaLibrary(true);
  const { nodes } = usePublishedNodes(true);

  const isEditing = Boolean(nodeId && nodeId !== 'new');

  const [title, setTitle] = useState('');
  const [shortDescription, setShortDescription] = useState('');
  const [fullDescription, setFullDescription] = useState('');
  const [contentType, setContentType] = useState<NodeContentType>('topic');
  const [categoryId, setCategoryId] = useState('');
  const [subcategory, setSubcategory] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('beginner');
  const [estimatedMinutes, setEstimatedMinutes] = useState(20);
  const [status, setStatus] = useState<PublicationStatus>('draft');
  const [scheduledPublishAt, setScheduledPublishAt] = useState('');
  const [isFeatured, setIsFeatured] = useState(false);
  const [learningNotes, setLearningNotes] = useState('');

  const [featuredImageMediaId, setFeaturedImageMediaId] = useState('');
  const [primaryVideoMediaId, setPrimaryVideoMediaId] = useState('');
  const [associatedMediaIds, setAssociatedMediaIds] = useState<string[]>([]);
  const [externalReferences, setExternalReferences] = useState<ExternalReference[]>([]);
  const [relatedNodeIds, setRelatedNodeIds] = useState<string[]>([]);
  const [prerequisiteNodeIds, setPrerequisiteNodeIds] = useState<string[]>([]);
  const [nextRecommendedNodeIds, setNextRecommendedNodeIds] = useState<string[]>([]);

  const [revisions, setRevisions] = useState<NodeRevision[]>([]);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!categoryId && categories.length > 0) {
      setCategoryId(categories[0].id);
    }
  }, [categories, categoryId]);

  useEffect(() => {
    if (!isEditing || !nodeId) return;
    getDoc(doc(db, 'nodes', nodeId)).then((snap) => {
      if (!snap.exists()) return;
      const n = snap.data() as LearningNode;
      setTitle(n.title);
      setShortDescription(n.shortDescription);
      setFullDescription(n.fullDescription);
      setContentType(n.contentType);
      setCategoryId(n.categoryId);
      setSubcategory(n.subcategory || '');
      setTagsInput((n.tags || []).join(', '));
      setDifficulty(n.difficulty);
      setEstimatedMinutes(n.estimatedMinutes || 20);
      setStatus(n.status);
      setScheduledPublishAt(n.scheduledPublishAt ? n.scheduledPublishAt.slice(0, 16) : '');
      setIsFeatured(Boolean(n.isFeatured));
      setLearningNotes(n.learningNotes || '');
      setFeaturedImageMediaId(n.featuredImageMediaId || '');
      setPrimaryVideoMediaId(n.primaryVideoMediaId || '');
      setAssociatedMediaIds(n.associatedMediaIds || []);
      setExternalReferences(n.externalReferences || []);
      setRelatedNodeIds(n.relatedNodeIds || []);
      setPrerequisiteNodeIds(n.prerequisiteNodeIds || []);
      setNextRecommendedNodeIds(n.nextRecommendedNodeIds || []);
    });

    apiRequest<{ revisions: NodeRevision[] }>(`/content/nodes/${encodeURIComponent(nodeId)}/revisions`)
      .then((res) => setRevisions(res.revisions))
      .catch(() => undefined);
  }, [isEditing, nodeId]);

  const toggleMediaAttachment = (id: string) => {
    setAssociatedMediaIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const addExternalRef = () => {
    setExternalReferences((prev) => [
      ...prev,
      { id: `ref_${Date.now()}`, title: '', url: 'https://', description: '' },
    ]);
  };

  const handleSave = async (overrideStatus?: PublicationStatus) => {
    setSaving(true);
    try {
      const targetStatus = overrideStatus || status;
      const allMedia = new Set(associatedMediaIds);
      if (primaryVideoMediaId) allMedia.add(primaryVideoMediaId);
      if (featuredImageMediaId) allMedia.add(featuredImageMediaId);

      const payload = {
        title: title.trim(),
        shortDescription: shortDescription.trim(),
        fullDescription: fullDescription.trim(),
        contentType,
        categoryId: categoryId || 'general',
        subcategory: subcategory.trim() || undefined,
        tags: tagsInput
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        difficulty,
        estimatedMinutes: Number(estimatedMinutes) || 15,
        status: targetStatus,
        scheduledPublishAt:
          targetStatus === 'scheduled' && scheduledPublishAt
            ? new Date(scheduledPublishAt).toISOString()
            : null,
        isFeatured,
        learningNotes: learningNotes.trim() || undefined,
        featuredImageMediaId: featuredImageMediaId || undefined,
        primaryVideoMediaId: primaryVideoMediaId || undefined,
        associatedMediaIds: Array.from(allMedia),
        externalReferences: externalReferences.filter((r) => r.title && r.url),
        relatedNodeIds,
        prerequisiteNodeIds,
        nextRecommendedNodeIds,
      };

      if (isEditing && nodeId) {
        await apiRequest(`/content/nodes/${encodeURIComponent(nodeId)}`, {
          method: 'PATCH',
          body: payload,
        });
        pushToast({ type: 'success', title: 'Learning node updated' });
      } else {
        const res = await apiRequest<{ node: LearningNode }>('/content/nodes', {
          method: 'POST',
          body: payload,
        });
        pushToast({ type: 'success', title: 'Learning node created' });
        navigate(`/admin/nodes/${res.node.id}`, { replace: true });
      }
    } catch (err: unknown) {
      pushToast({
        type: 'error',
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Check required fields.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Content Authoring"
        title={isEditing ? 'Edit Learning Node' : 'Create Learning Node'}
        description="Assemble topics, videos, PDFs, notes, external links, and Knowledge Graph connections."
        actions={
          <>
            <Button variant="outline" onClick={() => setPreviewOpen(true)}>
              <Eye className="h-4 w-4" /> Preview
            </Button>
            <Button variant="outline" onClick={() => handleSave('draft')} loading={saving}>
              Save Draft
            </Button>
            <Button
              variant="cyan"
              onClick={() => handleSave(status === 'scheduled' ? 'scheduled' : 'published')}
              loading={saving}
            >
              <Save className="h-4 w-4" />
              {status === 'scheduled' ? 'Schedule Publication' : 'Publish Now'}
            </Button>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <Card className="space-y-4 p-6">
            <h2 className="font-display text-base font-bold text-[#F8F7FB]">
              Core Curriculum Details
            </h2>
            <div>
              <label className="block text-xs font-medium text-[#F1EEF8]/80">Title *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Building a RAG Chatbot with Hugging Face"
                className="gz-input mt-1 w-full rounded-xl px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#F1EEF8]/80">Short Summary *</label>
              <input
                type="text"
                required
                value={shortDescription}
                onChange={(e) => setShortDescription(e.target.value)}
                placeholder="Concise 1-2 sentence overview for cards and search results"
                className="gz-input mt-1 w-full rounded-xl px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#F1EEF8]/80">Full Lesson Body *</label>
              <textarea
                rows={7}
                required
                value={fullDescription}
                onChange={(e) => setFullDescription(e.target.value)}
                className="gz-input mt-1 w-full rounded-xl px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#F1EEF8]/80">
                Associated Learning Notes
              </label>
              <textarea
                rows={3}
                value={learningNotes}
                onChange={(e) => setLearningNotes(e.target.value)}
                placeholder="Key takeaways, assignments, or study prompts..."
                className="gz-input mt-1 w-full rounded-xl px-3.5 py-2 text-sm"
              />
            </div>
          </Card>

          <Card className="space-y-4 p-6">
            <h2 className="font-display text-base font-bold text-[#F8F7FB]">
              Attach Google Drive Media
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#F1EEF8]/80">
                  Primary Lesson Video
                </label>
                <select
                  value={primaryVideoMediaId}
                  onChange={(e) => setPrimaryVideoMediaId(e.target.value)}
                  className="gz-input mt-1 w-full rounded-xl px-3 py-2 text-xs"
                >
                  <option value="">None</option>
                  {media
                    .filter((m) => m.mediaType === 'video' && m.status === 'available')
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.fileName} ({m.folderPath})
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#F1EEF8]/80">
                  Featured Thumbnail Image
                </label>
                <select
                  value={featuredImageMediaId}
                  onChange={(e) => setFeaturedImageMediaId(e.target.value)}
                  className="gz-input mt-1 w-full rounded-xl px-3 py-2 text-xs"
                >
                  <option value="">None</option>
                  {media
                    .filter((m) => m.mediaType === 'image' && m.status === 'available')
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.fileName} ({m.folderPath})
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-2 block text-xs font-medium text-[#F1EEF8]/80">
                Attached Documents, Slides, Audio &amp; Extra Images ({associatedMediaIds.length} selected)
              </label>
              <div className="max-h-48 divide-y divide-white/10 overflow-y-auto rounded-xl border border-white/10">
                {media
                  .filter((m) => m.status === 'available')
                  .map((m) => (
                    <label
                      key={m.id}
                      className="flex cursor-pointer items-center justify-between px-3 py-2 text-xs hover:bg-white/[0.04]"
                    >
                      <span className="flex items-center gap-2 truncate">
                        <input
                          type="checkbox"
                          checked={associatedMediaIds.includes(m.id)}
                          onChange={() => toggleMediaAttachment(m.id)}
                        />
                        <span className="font-medium text-[#F8F7FB]">{m.fileName}</span>
                      </span>
                      <Badge variant="neutral">{m.mediaType}</Badge>
                    </label>
                  ))}
              </div>
            </div>
          </Card>

          <Card className="space-y-3 p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#F8F7FB]">
                External Reference Links
              </h2>
              <Button size="sm" variant="outline" onClick={addExternalRef}>
                <Plus className="h-3.5 w-3.5" /> Add Link
              </Button>
            </div>
            {externalReferences.map((ref, idx) => (
              <div
                key={ref.id}
                className="grid gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-3 sm:grid-cols-12"
              >
                <input
                  type="text"
                  value={ref.title}
                  onChange={(e) => {
                    const next = [...externalReferences];
                    next[idx] = { ...ref, title: e.target.value };
                    setExternalReferences(next);
                  }}
                  placeholder="Reference Title"
                  className="gz-input rounded-lg px-2.5 py-1.5 text-xs sm:col-span-4"
                />
                <input
                  type="url"
                  value={ref.url}
                  onChange={(e) => {
                    const next = [...externalReferences];
                    next[idx] = { ...ref, url: e.target.value };
                    setExternalReferences(next);
                  }}
                  placeholder="https://..."
                  className="gz-input rounded-lg px-2.5 py-1.5 text-xs sm:col-span-7"
                />
                <button
                  type="button"
                  onClick={() =>
                    setExternalReferences((prev) => prev.filter((_, i) => i !== idx))
                  }
                  className="flex items-center justify-center rounded-lg text-rose-400 hover:bg-rose-500/15 sm:col-span-1 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </Card>
        </div>

        <div className="space-y-6 lg:col-span-4">
          <Card className="space-y-4 p-5">
            <h2 className="font-display text-sm font-bold text-[#F8F7FB]">
              Classification &amp; Publishing
            </h2>

            <div>
              <label className="block text-xs font-medium text-[#F1EEF8]/80">Content Type</label>
              <select
                value={contentType}
                onChange={(e) => setContentType(e.target.value as NodeContentType)}
                className="gz-input mt-1 w-full rounded-xl px-3 py-2 text-xs"
              >
                <option value="topic">Topic</option>
                <option value="lesson">Lesson</option>
                <option value="video">Video</option>
                <option value="article">Article</option>
                <option value="document">Document</option>
                <option value="tutorial">Tutorial</option>
                <option value="assignment">Assignment</option>
                <option value="quiz">Quiz</option>
                <option value="exercise">Practical Exercise</option>
                <option value="resource">Learning Resource</option>
                <option value="external_link">External Link</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#F1EEF8]/80">Category</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="gz-input mt-1 w-full rounded-xl px-3 py-2 text-xs"
              >
                <option value="general">General</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#F1EEF8]/80">Difficulty</label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
                className="gz-input mt-1 w-full rounded-xl px-3 py-2 text-xs"
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#F1EEF8]/80">Estimated Minutes</label>
              <input
                type="number"
                min={1}
                value={estimatedMinutes}
                onChange={(e) => setEstimatedMinutes(Number(e.target.value))}
                className="gz-input mt-1 w-full rounded-xl px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#F1EEF8]/80">
                Tags (comma separated)
              </label>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                className="gz-input mt-1 w-full rounded-xl px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#F1EEF8]/80">Publication Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as PublicationStatus)}
                className="gz-input mt-1 w-full rounded-xl px-3 py-2 text-xs"
              >
                <option value="draft">Draft</option>
                <option value="scheduled">Scheduled</option>
                <option value="published">Published</option>
                <option value="hidden">Hidden</option>
                <option value="restricted">Restricted</option>
                <option value="archived">Archived</option>
              </select>
            </div>

            {status === 'scheduled' && (
              <div>
                <label className="block text-xs font-medium text-[#F1EEF8]/80">
                  Scheduled Publish Time
                </label>
                <input
                  type="datetime-local"
                  value={scheduledPublishAt}
                  onChange={(e) => setScheduledPublishAt(e.target.value)}
                  className="gz-input mt-1 w-full rounded-xl px-3 py-2 text-xs"
                />
              </div>
            )}

            <label className="flex items-center gap-2 text-xs font-medium text-[#F1EEF8]/85">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
              />
              Mark as Featured Topic
            </label>
          </Card>

          <Card className="space-y-3 p-5">
            <h2 className="font-display text-sm font-bold text-[#F8F7FB]">Sequence Connections</h2>
            <div>
              <label className="block text-xs font-medium text-[#F1EEF8]/80">Prerequisites</label>
              <select
                multiple
                value={prerequisiteNodeIds}
                onChange={(e) =>
                  setPrerequisiteNodeIds(Array.from(e.target.selectedOptions).map((o) => o.value))
                }
                className="gz-input mt-1 h-24 w-full rounded-xl px-2.5 py-1.5 text-xs"
              >
                {nodes
                  .filter((n) => n.id !== nodeId)
                  .map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.title}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#F1EEF8]/80">Next Recommended</label>
              <select
                multiple
                value={nextRecommendedNodeIds}
                onChange={(e) =>
                  setNextRecommendedNodeIds(Array.from(e.target.selectedOptions).map((o) => o.value))
                }
                className="gz-input mt-1 h-24 w-full rounded-xl px-2.5 py-1.5 text-xs"
              >
                {nodes
                  .filter((n) => n.id !== nodeId)
                  .map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.title}
                    </option>
                  ))}
              </select>
            </div>
          </Card>

          {revisions.length > 0 && (
            <Card className="p-5">
              <h2 className="mb-2 font-display text-sm font-bold text-[#F8F7FB]">
                Modification History
              </h2>
              <div className="max-h-48 space-y-2 overflow-y-auto text-xs">
                {revisions.map((r) => (
                  <div key={r.id} className="rounded-lg border border-white/10 bg-white/[0.04] p-2.5">
                    <p className="font-semibold text-[#F8F7FB]">
                      Rev {r.revision} — {r.summary}
                    </p>
                    <p className="text-[11px] text-[#F1EEF8]/55">
                      {r.editedByName} • {formatDateTime(r.createdAt)}
                    </p>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>

      <Modal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title="Pre-Publication Preview"
      >
        <div className="space-y-3">
          <div className="flex gap-2">
            <Badge variant="primary">{contentType}</Badge>
            <Badge variant="neutral">{difficulty}</Badge>
          </div>
          <h2 className="font-display text-xl font-bold text-[#F8F7FB]">
            {title || 'Untitled Node'}
          </h2>
          <p className="text-sm text-[#F1EEF8]/75">{shortDescription}</p>
          <div className="whitespace-pre-line rounded-xl border border-white/10 bg-white/[0.04] p-4 text-sm text-[#F8F7FB]/90">
            {fullDescription}
          </div>
        </div>
      </Modal>
    </div>
  );
}
