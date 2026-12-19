import { getToken } from 'firebase/app-check';
import { MediaItem, UploadJob } from '@genz-lms/shared';
import { appCheck, auth } from './firebase';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  const user = auth.currentUser;
  if (user) {
    const idToken = await user.getIdToken();
    headers.Authorization = `Bearer ${idToken}`;
  }
  if (appCheck) {
    try {
      const tokenRes = await getToken(appCheck, false);
      if (tokenRes?.token) {
        headers['X-Firebase-AppCheck'] = tokenRes.token;
      }
    } catch {
      // Allow non-blocking App Check token fetch if optional
    }
  }
  return headers;
}

export async function apiRequest<T>(
  path: string,
  options?: {
    method?: string;
    body?: unknown;
    signal?: AbortSignal;
    timeoutMs?: number;
  }
): Promise<T> {
  const method = (options?.method || 'GET').toUpperCase();
  const timeoutMs = options?.timeoutMs ?? 25_000;
  const maxAttempts = method === 'GET' ? 2 : 1;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const authHeaders = await getAuthHeaders();
    const headers: Record<string, string> = {
      ...authHeaders,
    };
    let body: BodyInit | undefined;
    if (options?.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(options.body);
    }

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);
    const onExternalAbort = () => controller.abort();
    options?.signal?.addEventListener('abort', onExternalAbort, { once: true });

    try {
      const res = await fetch(`${API_BASE}${path}`, {
        method,
        headers,
        body,
        signal: controller.signal,
      });

      if (!res.ok) {
        if (attempt < maxAttempts && [502, 503, 504].includes(res.status)) {
          await new Promise((r) => setTimeout(r, 400 * attempt));
          continue;
        }
        let code = 'API_ERROR';
        let message = `Request failed (${res.status})`;
        try {
          const errJson = (await res.json()) as { error?: { code?: string; message?: string } };
          if (errJson?.error?.code) code = errJson.error.code;
          if (errJson?.error?.message) message = errJson.error.message;
        } catch {
          // Ignore JSON parse errors on non-JSON responses
        }
        throw new ApiError(res.status, code, message);
      }

      return (await res.json()) as T;
    } catch (err) {
      if (err instanceof ApiError) throw err;
      const isTimeout = err instanceof DOMException && err.name === 'AbortError';
      if (attempt < maxAttempts && !options?.signal?.aborted) {
        await new Promise((r) => setTimeout(r, 400 * attempt));
        continue;
      }
      if (isTimeout) {
        throw new ApiError(408, 'REQUEST_TIMEOUT', 'Request timed out. Please check your connection and retry.');
      }
      throw err;
    } finally {
      window.clearTimeout(timeoutId);
      options?.signal?.removeEventListener('abort', onExternalAbort);
    }
  }

  throw new ApiError(500, 'API_ERROR', 'Request failed after retries.');
}

const thumbnailUrlCache = new Map<string, { url: string; expiresAt: number }>();
const thumbnailInFlight = new Map<string, Promise<string>>();

export async function getSecureMediaUrl(
  mediaId: string,
  mode: 'stream' | 'thumbnail' | 'download' = 'stream'
): Promise<string> {
  // Cache short-lived thumbnail ticket URLs and deduplicate concurrent fetches
  // so grids, cards, and pop-up pickers render thumbnails instantaneously.
  if (mode === 'thumbnail') {
    const cached = thumbnailUrlCache.get(mediaId);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.url;
    }
    const existing = thumbnailInFlight.get(mediaId);
    if (existing) return existing;
  }

  const fetchPromise = (async () => {
    const res = await apiRequest<{ streamUrl: string }>(`/media/${encodeURIComponent(mediaId)}/ticket`, {
      method: 'POST',
      body: { mode },
    });
    const baseOrigin = API_BASE.endsWith('/api') ? API_BASE.slice(0, -4) : API_BASE;
    const url = res.streamUrl.startsWith('/') && baseOrigin ? `${baseOrigin}${res.streamUrl}` : res.streamUrl;
    if (mode === 'thumbnail') {
      thumbnailUrlCache.set(mediaId, { url, expiresAt: Date.now() + 2 * 60_000 });
    }
    return url;
  })();

  if (mode === 'thumbnail') {
    thumbnailInFlight.set(mediaId, fetchPromise);
    try {
      return await fetchPromise;
    } finally {
      thumbnailInFlight.delete(mediaId);
    }
  }

  return fetchPromise;
}

export async function uploadFileResumable(params: {
  file: File;
  destinationFolderId: string;
  destinationFolderPath: string;
  description?: string;
  categoryId?: string;
  tags?: string[];
  associatedNodeIds?: string[];
  allowDuplicate?: boolean;
  signal?: AbortSignal;
  onJobCreated?: (job: UploadJob) => void;
  onProgress?: (bytesUploaded: number, totalBytes: number) => void;
}): Promise<MediaItem> {
  const initRes = await apiRequest<{ job: UploadJob; recommendedChunkBytes: number }>(
    '/uploads/init',
    {
      method: 'POST',
      body: {
        fileName: params.file.name,
        mimeType: params.file.type || 'application/octet-stream',
        sizeBytes: params.file.size,
        destinationFolderId: params.destinationFolderId,
        destinationFolderPath: params.destinationFolderPath,
        description: params.description || '',
        categoryId: params.categoryId,
        tags: params.tags || [],
        associatedNodeIds: params.associatedNodeIds || [],
        allowDuplicate: params.allowDuplicate || false,
      },
      signal: params.signal,
    }
  );

  const job = initRes.job;
  params.onJobCreated?.(job);

  const chunkSize = initRes.recommendedChunkBytes || 4 * 1024 * 1024;
  const totalBytes = params.file.size;
  let offset = 0;

  while (offset < totalBytes) {
    if (params.signal?.aborted) {
      throw new DOMException('Upload cancelled', 'AbortError');
    }

    const end = Math.min(offset + chunkSize, totalBytes);
    const slice = params.file.slice(offset, end);
    const buffer = await slice.arrayBuffer();
    const authHeaders = await getAuthHeaders();

    const chunkRes = await fetch(`${API_BASE}/uploads/${encodeURIComponent(job.id)}/chunk`, {
      method: 'PUT',
      headers: {
        ...authHeaders,
        'Content-Type': params.file.type || 'application/octet-stream',
        'Content-Range': `bytes ${offset}-${end - 1}/${totalBytes}`,
      },
      body: buffer,
      signal: params.signal,
    });

    if (!chunkRes.ok) {
      let message = `Chunk upload failed (${chunkRes.status})`;
      let code = 'UPLOAD_FAILED';
      try {
        const err = (await chunkRes.json()) as { error?: { code?: string; message?: string } };
        if (err?.error?.message) message = err.error.message;
        if (err?.error?.code) code = err.error.code;
      } catch {
        // ignore
      }
      throw new ApiError(chunkRes.status, code, message);
    }

    const data = (await chunkRes.json()) as {
      completed: boolean;
      bytesUploaded: number;
      media?: MediaItem;
    };

    offset = end;
    params.onProgress?.(data.bytesUploaded ?? offset, totalBytes);

    if (data.completed && data.media) {
      return data.media;
    }
  }

  throw new Error('Upload completed without finalized media record.');
}
