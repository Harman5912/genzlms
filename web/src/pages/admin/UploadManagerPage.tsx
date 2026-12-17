import React, { useEffect, useMemo, useRef, useState } from 'react';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import {
  CheckCircle2,
  RefreshCw,
  UploadCloud,
  XCircle,
} from 'lucide-react';
import { DriveFolderNode, UploadJob } from '@genz-lms/shared';
import { useCategories, usePublishedNodes } from '../../hooks/useLmsData';
import { useToast } from '../../contexts/ToastContext';
import { apiRequest, uploadFileResumable } from '../../lib/api';
import { db } from '../../lib/firebase';
import { formatBytes, formatDateTime } from '../../lib/format';
import { Badge, Button, Card, PageHeader } from '../../components/ui/Primitives';

interface QueuedUpload {
  localId: string;
  file: File;
  progressBytes: number;
  status: 'queued' | 'uploading' | 'completed' | 'failed' | 'cancelled';
  error?: string;
  abortController?: AbortController;
}

function flattenFolders(node: DriveFolderNode | null): Array<{ id: string; path: string }> {
  if (!node) return [];
  const res: Array<{ id: string; path: string }> = [{ id: node.id, path: node.path }];
  for (const c of node.children || []) {
    res.push(...flattenFolders(c));
  }
  return res;
}

export function UploadManagerPage() {
  const { pushToast } = useToast();
  const categories = useCategories();
  const { nodes } = usePublishedNodes(true);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [folderOptions, setFolderOptions] = useState<Array<{ id: string; path: string }>>([]);
  const [selectedFolderId, setSelectedFolderId] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [selectedNodeIds, setSelectedNodeIds] = useState<string[]>([]);
  const [queue, setQueue] = useState<QueuedUpload[]>([]);
  const [serverJobs, setServerJobs] = useState<UploadJob[]>([]);

  useEffect(() => {
    apiRequest<{ folderTree: DriveFolderNode | null }>('/drive/folder-tree')
      .then((res) => {
        const flat = flattenFolders(res.folderTree);
        setFolderOptions(flat);
        if (flat.length > 0 && !selectedFolderId) {
          setSelectedFolderId(flat[0].id);
        }
      })
      .catch(() => undefined);

    const q = query(collection(db, 'uploadJobs'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, (snap) => {
      setServerJobs(snap.docs.map((d) => d.data() as UploadJob));
    });
    return () => unsub();
  }, []);

  const selectedFolderPath = useMemo(
    () => folderOptions.find((f) => f.id === selectedFolderId)?.path || '/',
    [folderOptions, selectedFolderId]
  );

  const enqueueFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const items: QueuedUpload[] = Array.from(files).map((file) => ({
      localId: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      file,
      progressBytes: 0,
      status: 'queued',
    }));
    setQueue((prev) => [...items, ...prev]);
  };

  const runSingleUpload = async (item: QueuedUpload) => {
    if (!selectedFolderId) {
      pushToast({
        type: 'error',
        title: 'Destination folder required',
        description: 'Connect Google Drive and select a root folder first.',
      });
      return;
    }

    const controller = new AbortController();
    setQueue((prev) =>
      prev.map((q) =>
        q.localId === item.localId
          ? { ...q, status: 'uploading', error: undefined, abortController: controller }
          : q
      )
    );

    const tags = tagsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      await uploadFileResumable({
        file: item.file,
        destinationFolderId: selectedFolderId,
        destinationFolderPath: selectedFolderPath,
        description,
        categoryId: categoryId || undefined,
        tags,
        associatedNodeIds: selectedNodeIds,
        signal: controller.signal,
        onProgress: (bytesUploaded) => {
          setQueue((prev) =>
            prev.map((q) =>
              q.localId === item.localId ? { ...q, progressBytes: bytesUploaded } : q
            )
          );
        },
      });

      setQueue((prev) =>
        prev.map((q) =>
          q.localId === item.localId
            ? { ...q, status: 'completed', progressBytes: item.file.size }
            : q
        )
      );
      pushToast({ type: 'success', title: `Uploaded ${item.file.name} to Drive` });
    } catch (err: unknown) {
      const aborted = err instanceof DOMException && err.name === 'AbortError';
      const message = err instanceof Error ? err.message : 'Upload failed';
      setQueue((prev) =>
        prev.map((q) =>
          q.localId === item.localId
            ? { ...q, status: aborted ? 'cancelled' : 'failed', error: aborted ? 'Cancelled' : message }
            : q
        )
      );
      if (!aborted) {
        pushToast({ type: 'error', title: `Upload failed: ${item.file.name}`, description: message });
      }
    }
  };

  const startAllQueued = async () => {
    const pending = queue.filter((q) => q.status === 'queued' || q.status === 'failed');
    for (const item of pending) {
      await runSingleUpload(item);
    }
  };

  const handleReconcile = async (jobId: string) => {
    try {
      await apiRequest(`/uploads/${encodeURIComponent(jobId)}/reconcile`, { method: 'POST' });
      pushToast({ type: 'success', title: 'Upload reconciled with Drive' });
    } catch (err: unknown) {
      pushToast({
        type: 'error',
        title: 'Reconciliation failed',
        description: err instanceof Error ? err.message : 'Retry upload.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Resumable Drive Relay"
        title="Upload Manager"
        description="Upload videos, images, PDFs, presentations, and audio directly into your private Google Drive folders with automatic Firestore indexing."
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="space-y-4 p-6 lg:col-span-5">
          <h2 className="font-display text-base font-bold text-[#F8F7FB]">
            1. Configure Destination &amp; Metadata
          </h2>

          <div>
            <label className="block text-xs font-medium text-[#F1EEF8]/80">
              Destination Drive Folder
            </label>
            <select
              value={selectedFolderId}
              onChange={(e) => setSelectedFolderId(e.target.value)}
              className="gz-input mt-1 w-full rounded-xl px-3 py-2 text-xs"
            >
              {folderOptions.length === 0 ? (
                <option value="">No Drive folders configured</option>
              ) : (
                folderOptions.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.path}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#F1EEF8]/80">Category</label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="gz-input mt-1 w-full rounded-xl px-3 py-2 text-xs"
            >
              <option value="">Optional category...</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#F1EEF8]/80">Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief overview of this media resource..."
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
              placeholder="ai, lecture-1, fundamentals"
              className="gz-input mt-1 w-full rounded-xl px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#F1EEF8]/80">
              Associate with Learning Nodes
            </label>
            <select
              multiple
              value={selectedNodeIds}
              onChange={(e) =>
                setSelectedNodeIds(Array.from(e.target.selectedOptions).map((o) => o.value))
              }
              className="gz-input mt-1 h-24 w-full rounded-xl px-3 py-2 text-xs"
            >
              {nodes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.title}
                </option>
              ))}
            </select>
          </div>

          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              enqueueFiles(e.dataTransfer.files);
            }}
            onClick={() => fileInputRef.current?.click()}
            className="cursor-pointer rounded-2xl border-2 border-dashed border-[#1CB5FF]/40 bg-[#1CB5FF]/[0.06] p-6 text-center transition hover:border-[#1CB5FF] hover:bg-[#1CB5FF]/[0.12]"
          >
            <UploadCloud className="mx-auto h-8 w-8 text-[#1CB5FF]" />
            <p className="mt-2 text-xs font-semibold text-[#F8F7FB]">
              Click or drag files here to queue
            </p>
            <p className="mt-0.5 text-[11px] text-[#F1EEF8]/60">
              Supports MP4, WebM, JPG, PNG, PDF, PPTX, DOCX, XLSX, MP3
            </p>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              onChange={(e) => enqueueFiles(e.target.files)}
              className="hidden"
            />
          </div>
        </Card>

        <div className="space-y-6 lg:col-span-7">
          <Card className="p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#F8F7FB]">
                2. Active Upload Queue ({queue.length})
              </h2>
              <Button
                size="sm"
                variant="cyan"
                onClick={startAllQueued}
                disabled={!queue.some((q) => q.status === 'queued' || q.status === 'failed')}
              >
                Start Uploads
              </Button>
            </div>

            {queue.length === 0 ? (
              <p className="text-xs text-[#F1EEF8]/55">
                Queue files on the left to begin resumable Drive uploads.
              </p>
            ) : (
              <div className="space-y-3">
                {queue.map((q) => {
                  const pct =
                    q.file.size > 0 ? Math.round((q.progressBytes / q.file.size) * 100) : 0;
                  return (
                    <div
                      key={q.localId}
                      className="rounded-xl border border-white/10 bg-white/[0.04] p-3.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-semibold text-[#F8F7FB]">{q.file.name}</span>
                        <div className="flex items-center gap-2">
                          <Badge
                            variant={
                              q.status === 'completed'
                                ? 'success'
                                : q.status === 'failed'
                                  ? 'danger'
                                  : q.status === 'uploading'
                                    ? 'primary'
                                    : 'neutral'
                            }
                          >
                            {q.status}
                          </Badge>
                          {q.status === 'uploading' && q.abortController && (
                            <button
                              type="button"
                              onClick={() => q.abortController?.abort()}
                              className="text-rose-400 hover:underline cursor-pointer"
                            >
                              Cancel
                            </button>
                          )}
                          {q.status === 'failed' && (
                            <button
                              type="button"
                              onClick={() => runSingleUpload(q)}
                              className="inline-flex items-center gap-1 font-medium text-[#1CB5FF] hover:underline cursor-pointer"
                            >
                              <RefreshCw className="h-3 w-3" /> Retry
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                        <div
                          className={`h-full rounded-full ${
                            q.status === 'failed'
                              ? 'bg-rose-500'
                              : q.status === 'completed'
                                ? 'bg-emerald-400'
                                : 'bg-gradient-to-r from-[#1CB5FF] to-[#7B42F6]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="mt-1 flex justify-between text-[11px] text-[#F1EEF8]/55">
                        <span>
                          {formatBytes(q.progressBytes)} / {formatBytes(q.file.size)}
                        </span>
                        <span className="font-mono text-[#1CB5FF]">{pct}%</span>
                      </div>
                      {q.error && <p className="mt-1 text-[11px] text-rose-300">{q.error}</p>}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          <Card className="p-6">
            <h2 className="mb-3 font-display text-base font-bold text-[#F8F7FB]">
              Server Upload History
            </h2>
            <div className="max-h-80 divide-y divide-white/10 overflow-y-auto">
              {serverJobs.slice(0, 25).map((job) => (
                <div key={job.id} className="flex items-center justify-between gap-3 py-3 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#F8F7FB]">{job.fileName}</p>
                    <p className="text-[11px] text-[#F1EEF8]/55">
                      {job.uploaderName} • {job.destinationFolderPath} • {formatBytes(job.sizeBytes)} •{' '}
                      {formatDateTime(job.createdAt)}
                    </p>
                    {job.errorMessage && (
                      <p className="text-[11px] text-rose-300">{job.errorMessage}</p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {job.status === 'available' ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    ) : job.status === 'failed' ? (
                      <XCircle className="h-4 w-4 text-rose-400" />
                    ) : null}
                    <Badge
                      variant={
                        job.status === 'available'
                          ? 'success'
                          : job.status === 'failed'
                            ? 'danger'
                            : 'primary'
                      }
                    >
                      {job.status}
                    </Badge>
                    {job.driveFileId && job.status !== 'available' && (
                      <Button size="sm" variant="outline" onClick={() => handleReconcile(job.id)}>
                        Reconcile
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
