import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Download,
  FileUp,
  Send,
  Trash2,
  Users,
} from 'lucide-react';
import {
  AssignmentFileType,
  AssignmentSubmission,
  AssignmentSubmissionFile,
  CustomPageBlock,
} from '@genz-lms/shared';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { apiRequest } from '../../lib/api';
import { formatBytes, formatDateTime } from '../../lib/format';
import { Badge, Button, Modal } from '../ui/Primitives';

const ACCEPT_MAP: Record<AssignmentFileType, string> = {
  ppt: '.ppt,.pptx,.ppsx',
  pdf: '.pdf',
  video: 'video/*',
  image: 'image/*',
  doc: '.doc,.docx,.xls,.xlsx,.csv,.txt,.md',
  any: '*/*',
};

const TYPE_LABEL: Record<AssignmentFileType, string> = {
  ppt: 'PPT / Slides',
  pdf: 'PDF',
  video: 'Video',
  image: 'Screenshots / Images',
  doc: 'Docs / Sheets',
  any: 'Any File',
};

function buildAcceptString(types?: AssignmentFileType[]): string {
  if (!types || types.length === 0 || types.includes('any')) return '*/*';
  return types.map((t) => ACCEPT_MAP[t]).join(',');
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export function AssignmentBlock({
  block,
  pageSlug,
}: {
  block: CustomPageBlock;
  pageSlug: string;
}) {
  const { profile, can } = useAuth();
  const { pushToast } = useToast();
  const isStaff = can('courses:manage');

  const allowedTypes: AssignmentFileType[] =
    block.allowedFileTypes && block.allowedFileTypes.length > 0
      ? block.allowedFileTypes
      : ['ppt', 'pdf', 'video', 'image', 'doc'];

  const [mySubmission, setMySubmission] = useState<AssignmentSubmission | null>(null);
  const [textAnswer, setTextAnswer] = useState('');
  const [files, setFiles] = useState<AssignmentSubmissionFile[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const [reviewOpen, setReviewOpen] = useState(false);
  const [allSubmissions, setAllSubmissions] = useState<AssignmentSubmission[]>([]);
  const [loadingSubs, setLoadingSubs] = useState(false);
  const [gradeDraft, setGradeDraft] = useState<Record<string, { grade: string; feedback: string; status: AssignmentSubmission['status'] }>>({});

  useEffect(() => {
    let cancelled = false;
    apiRequest<{ submissions: AssignmentSubmission[] }>(
      `/content/assignments/${encodeURIComponent(block.id)}/submissions`
    )
      .then((res) => {
        if (cancelled) return;
        const mine = res.submissions.find((s) => s.uid === profile?.uid) || null;
        setMySubmission(mine);
        if (mine) {
          setTextAnswer(mine.textAnswer || '');
          setFiles(mine.files || []);
        }
        if (isStaff) setAllSubmissions(res.submissions);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [block.id, profile?.uid, isStaff]);

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files || []);
    if (picked.length === 0) return;

    const added: AssignmentSubmissionFile[] = [];
    for (const file of picked) {
      let dataUrl: string | undefined;
      if (file.size <= 1_000_000) {
        dataUrl = await fileToDataUrl(file).catch(() => undefined);
      } else {
        pushToast({
          type: 'info',
          title: `Attached "${file.name}" metadata`,
          description: 'Files over 1 MB store metadata only here. Keep screenshots/PDFs/PPTs under 1 MB for inline preview, or paste a Drive share link in your written answer.',
        });
      }
      added.push({
        id: `f_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        ...(dataUrl ? { dataUrl } : {}),
      });
    }
    setFiles((prev) => [...prev, ...added]);
    e.target.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!textAnswer.trim() && files.length === 0) {
      pushToast({
        type: 'error',
        title: 'Nothing to submit',
        description: 'Write an answer or attach at least one file.',
      });
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiRequest<{ submission: AssignmentSubmission }>(
        `/content/assignments/${encodeURIComponent(block.id)}/submit`,
        {
          method: 'POST',
          body: {
            assignmentTitle: block.title || 'Assignment',
            pageSlug,
            textAnswer: textAnswer.trim() || undefined,
            files,
          },
        }
      );
      setMySubmission(res.submission);
      pushToast({ type: 'success', title: 'Assignment submitted!' });
    } catch (err: unknown) {
      pushToast({
        type: 'error',
        title: 'Submission failed',
        description: err instanceof Error ? err.message : 'Unable to submit assignment.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const openReview = async () => {
    setReviewOpen(true);
    setLoadingSubs(true);
    try {
      const res = await apiRequest<{ submissions: AssignmentSubmission[] }>(
        `/content/assignments/${encodeURIComponent(block.id)}/submissions`
      );
      setAllSubmissions(res.submissions);
      const drafts: typeof gradeDraft = {};
      res.submissions.forEach((s) => {
        drafts[s.id] = {
          grade: s.grade !== undefined ? String(s.grade) : '',
          feedback: s.feedback || '',
          status: s.status,
        };
      });
      setGradeDraft(drafts);
    } finally {
      setLoadingSubs(false);
    }
  };

  const saveReview = async (subId: string) => {
    const d = gradeDraft[subId];
    if (!d) return;
    await apiRequest(`/content/assignment-submissions/${encodeURIComponent(subId)}/review`, {
      method: 'PATCH',
      body: {
        status: d.status,
        grade: d.grade.trim() ? Number(d.grade) : undefined,
        feedback: d.feedback,
      },
    });
    pushToast({ type: 'success', title: 'Review saved' });
    setAllSubmissions((prev) =>
      prev.map((s) =>
        s.id === subId
          ? {
              ...s,
              status: d.status,
              grade: d.grade.trim() ? Number(d.grade) : undefined,
              feedback: d.feedback,
            }
          : s
      )
    );
  };

  return (
    <div className="space-y-4">
      {/* Meta Badges */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {block.dueDate && <Badge variant="warning">Due: {block.dueDate}</Badge>}
          {block.maxPoints !== undefined && (
            <Badge variant="neutral">Max Score: {block.maxPoints} pts</Badge>
          )}
          {mySubmission && (
            <Badge
              variant={
                mySubmission.status === 'graded'
                  ? 'success'
                  : mySubmission.status === 'needs_revision'
                    ? 'danger'
                    : 'primary'
              }
            >
              <CheckCircle2 className="mr-1 h-3 w-3" />
              {mySubmission.status === 'graded'
                ? `Graded${mySubmission.grade !== undefined ? `: ${mySubmission.grade}` : ''}`
                : mySubmission.status === 'needs_revision'
                  ? 'Needs Revision'
                  : 'Submitted'}
            </Badge>
          )}
        </div>
        {isStaff && (
          <Button type="button" size="sm" variant="outline" onClick={openReview}>
            <Users className="h-3.5 w-3.5" /> View Submissions ({allSubmissions.length})
          </Button>
        )}
      </div>

      {/* Task Prompt */}
      {block.body && (
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
          <h4 className="mb-1 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#A98BFF]">
            <ClipboardList className="h-3.5 w-3.5" /> Task Instructions
          </h4>
          <p className="whitespace-pre-line text-sm text-[#F1EEF8]/85">{block.body}</p>
        </div>
      )}

      {/* Allowed Upload Types */}
      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
        <span className="text-[#F1EEF8]/55">Allowed uploads:</span>
        {allowedTypes.map((t) => (
          <Badge key={t} variant="neutral">
            {TYPE_LABEL[t]}
          </Badge>
        ))}
      </div>

      {/* Instructor Feedback */}
      {mySubmission?.feedback && (
        <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-100">
          <strong className="block text-[10px] uppercase tracking-wider text-emerald-300">
            Instructor Feedback
          </strong>
          <p className="mt-1 whitespace-pre-line">{mySubmission.feedback}</p>
        </div>
      )}

      {/* Submission Form */}
      <form onSubmit={handleSubmit} className="space-y-3 rounded-xl border border-[#1CB5FF]/25 bg-black/40 p-4">
        {block.allowTextAnswer !== false && (
          <div>
            <label className="mb-1 block text-xs font-medium text-[#F1EEF8]/80">
              Your Answer / Links
            </label>
            <textarea
              rows={3}
              value={textAnswer}
              onChange={(e) => setTextAnswer(e.target.value)}
              placeholder="Write your answer, summary, or paste a Google Drive / GitHub link..."
              className="gz-input w-full rounded-xl px-3 py-2 text-xs"
            />
          </div>
        )}

        <div>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[#1CB5FF]/45 bg-[#1CB5FF]/10 px-4 py-2.5 text-xs font-semibold text-[#1CB5FF] transition hover:bg-[#1CB5FF]/20">
            <FileUp className="h-4 w-4" />
            Upload Files (PPT, PDF, Video, Screenshots, Docs...)
            <input
              type="file"
              multiple
              accept={buildAcceptString(allowedTypes)}
              onChange={handleFilesSelected}
              className="hidden"
            />
          </label>
        </div>

        {files.length > 0 && (
          <div className="space-y-1.5">
            {files.map((f) => (
              <div
                key={f.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-[#F8F7FB]">{f.fileName}</p>
                  <p className="text-[10px] text-[#F1EEF8]/50">
                    {formatBytes(f.sizeBytes)} • {f.mimeType}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {f.dataUrl && (
                    <a
                      href={f.dataUrl}
                      download={f.fileName}
                      className="text-[#1CB5FF] hover:underline"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setFiles((prev) => prev.filter((x) => x.id !== f.id))}
                    className="text-rose-400 hover:bg-rose-500/15 rounded p-1 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex justify-end">
          <Button type="submit" size="sm" variant="cyan" loading={submitting}>
            <Send className="h-3.5 w-3.5" />
            {mySubmission ? 'Update Submission' : 'Submit Assignment'}
          </Button>
        </div>
      </form>

      {/* Admin Submissions Review Modal */}
      <Modal
        open={reviewOpen}
        onClose={() => setReviewOpen(false)}
        title={`Submissions — ${block.title || 'Assignment'}`}
        maxWidth="max-w-4xl"
      >
        {loadingSubs ? (
          <p className="p-6 text-center text-xs text-[#A98BFF]">Loading submissions...</p>
        ) : allSubmissions.length === 0 ? (
          <p className="p-6 text-center text-xs text-[#F1EEF8]/55">No submissions received yet.</p>
        ) : (
          <div className="space-y-4">
            {allSubmissions.map((s) => {
              const draft = gradeDraft[s.id] || { grade: '', feedback: '', status: s.status };
              return (
                <div key={s.id} className="space-y-3 rounded-xl border border-white/10 bg-white/[0.03] p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-[#F8F7FB]">{s.userDisplayName}</p>
                      <p className="text-[11px] text-[#F1EEF8]/55">
                        {s.userEmail} • {formatDateTime(s.updatedAt)}
                      </p>
                    </div>
                    <Badge variant={s.status === 'graded' ? 'success' : s.status === 'needs_revision' ? 'danger' : 'primary'}>
                      {s.status}
                    </Badge>
                  </div>

                  {s.textAnswer && (
                    <p className="whitespace-pre-line rounded-lg bg-black/40 p-3 text-[#F1EEF8]/85">
                      {s.textAnswer}
                    </p>
                  )}

                  {s.files.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {s.files.map((f) =>
                        f.dataUrl ? (
                          <a
                            key={f.id}
                            href={f.dataUrl}
                            download={f.fileName}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#1CB5FF]/35 bg-[#1CB5FF]/10 px-2.5 py-1 text-[11px] font-medium text-[#1CB5FF] hover:bg-[#1CB5FF]/20"
                          >
                            <Download className="h-3 w-3" /> {f.fileName} ({formatBytes(f.sizeBytes)})
                          </a>
                        ) : (
                          <span
                            key={f.id}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.05] px-2.5 py-1 text-[11px] text-[#F1EEF8]/75"
                          >
                            {f.fileName} ({formatBytes(f.sizeBytes)})
                          </span>
                        )
                      )}
                    </div>
                  )}

                  <div className="grid gap-2 border-t border-white/10 pt-3 sm:grid-cols-[120px_140px_1fr_auto]">
                    <input
                      type="number"
                      placeholder="Score"
                      value={draft.grade}
                      onChange={(e) =>
                        setGradeDraft((prev) => ({ ...prev, [s.id]: { ...draft, grade: e.target.value } }))
                      }
                      className="gz-input rounded-lg px-2.5 py-1.5 text-xs"
                    />
                    <select
                      value={draft.status}
                      onChange={(e) =>
                        setGradeDraft((prev) => ({
                          ...prev,
                          [s.id]: { ...draft, status: e.target.value as AssignmentSubmission['status'] },
                        }))
                      }
                      className="gz-input rounded-lg px-2 py-1.5 text-xs"
                    >
                      <option value="submitted">Submitted</option>
                      <option value="graded">Graded</option>
                      <option value="needs_revision">Needs Revision</option>
                    </select>
                    <input
                      type="text"
                      placeholder="Feedback..."
                      value={draft.feedback}
                      onChange={(e) =>
                        setGradeDraft((prev) => ({ ...prev, [s.id]: { ...draft, feedback: e.target.value } }))
                      }
                      className="gz-input rounded-lg px-2.5 py-1.5 text-xs"
                    />
                    <Button type="button" size="sm" variant="cyan" onClick={() => saveReview(s.id)}>
                      Save
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Modal>
    </div>
  );
}
