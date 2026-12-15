import {
  MediaItem,
  SystemSettings,
  UploadJob,
  UserProfile,
  extractFileExtension,
  hasPermission,
  inferMediaTypeFromMime,
  isStaffRole,
  validateUploadMetadata,
} from '@genz-lms/shared';
import { Router } from 'express';
import { Readable } from 'node:stream';
import type { ReadableStream as NodeWebReadableStream } from 'node:stream/web';
import { z } from 'zod';
import { db } from '../config/firebase';
import { recordAuditLog } from '../services/audit';
import { HttpError, authenticateRequest, handleRouteError } from '../services/auth';
import {
  createResumableUploadSession,
  fetchDriveMediaStream,
  fetchDriveThumbnail,
  getDriveFileMetadata,
  trashDriveFile,
  uploadChunkToDriveSession,
} from '../services/driveClient';
import { getDriveIntegrationStatus } from '../services/driveOAuth';
import { createMediaTicket, verifyMediaTicket } from '../services/mediaTicket';
import { enforceRateLimit } from '../services/rateLimit';

export const mediaRouter = Router();
export const uploadsRouter = Router();

async function authorizeMediaAccess(
  req: import('express').Request,
  mediaId: string,
  expectedMode: 'stream' | 'thumbnail' | 'download'
): Promise<{ uid: string; profile: UserProfile; media: MediaItem }> {
  let uid: string;
  let profile: UserProfile;

  const ticketParam = typeof req.query.ticket === 'string' ? req.query.ticket : '';
  if (ticketParam) {
    const ticket = await verifyMediaTicket(ticketParam);
    if (!ticket || ticket.mediaId !== mediaId || (ticket.mode !== expectedMode && ticket.mode !== 'stream')) {
      throw new HttpError(401, 'INVALID_MEDIA_TICKET', 'Invalid or expired media access ticket.');
    }
    const userSnap = await db.collection('users').doc(ticket.uid).get();
    if (!userSnap.exists) {
      throw new HttpError(403, 'USER_NOT_FOUND', 'Account no longer exists.');
    }
    const loaded = userSnap.data() as UserProfile;
    if (loaded.status !== 'active' || !loaded.emailVerified) {
      throw new HttpError(403, 'ACCOUNT_BLOCKED', 'Account is not active or verified.');
    }
    uid = ticket.uid;
    profile = loaded;
  } else {
    const ctx = await authenticateRequest(req, { requiredPermission: 'lms:read_published' });
    uid = ctx.uid;
    profile = ctx.profile!;
  }

  const mediaSnap = await db.collection('media').doc(mediaId).get();
  if (!mediaSnap.exists) {
    throw new HttpError(404, 'MEDIA_NOT_FOUND', 'Media record was not found.');
  }
  const media = mediaSnap.data() as MediaItem;

  if (media.status === 'deleted' || media.status === 'unavailable') {
    throw new HttpError(410, 'MEDIA_UNAVAILABLE', 'This media resource is currently unavailable or deleted.');
  }

  if (media.status !== 'available' && !isStaffRole(profile.role)) {
    throw new HttpError(403, 'MEDIA_RESTRICTED', 'This media file is not published for learners.');
  }

  return { uid, profile, media };
}

mediaRouter.post('/:mediaId/ticket', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, { requiredPermission: 'lms:read_published' });
    const modeSchema = z.enum(['stream', 'thumbnail', 'download']).default('stream');
    const mode = modeSchema.parse(req.body?.mode || 'stream');

    const mediaSnap = await db.collection('media').doc(req.params.mediaId).get();
    if (!mediaSnap.exists) {
      throw new HttpError(404, 'MEDIA_NOT_FOUND', 'Media item not found.');
    }
    const media = mediaSnap.data() as MediaItem;
    if (media.status === 'deleted' || media.status === 'unavailable') {
      throw new HttpError(410, 'MEDIA_UNAVAILABLE', 'Media item is unavailable.');
    }
    if (media.status !== 'available' && !isStaffRole(actor.profile!.role)) {
      throw new HttpError(403, 'FORBIDDEN', 'You do not have access to this media item.');
    }

    const { ticket, expiresAt } = await createMediaTicket({
      uid: actor.uid,
      mediaId: req.params.mediaId,
      mode,
    });

    res.json({
      ticket,
      expiresAt,
      streamUrl: `/api/media/${encodeURIComponent(req.params.mediaId)}/${mode}?ticket=${encodeURIComponent(ticket)}`,
    });
  } catch (err) {
    handleRouteError(res, err);
  }
});

mediaRouter.get('/:mediaId/stream', async (req, res) => {
  try {
    const { media } = await authorizeMediaAccess(req, req.params.mediaId, 'stream');
    let rangeHeader = req.header('Range');

    // On Vercel Hobby, cap open-ended or un-ranged video streams to 2 MiB chunks so
    // responses stay well under the serverless payload limit while HTML5 <video> seeks seamlessly.
    if (process.env.VERCEL === '1' && media.mediaType === 'video' && media.sizeBytes > 2 * 1024 * 1024) {
      const maxChunk = 2 * 1024 * 1024;
      if (!rangeHeader) {
        rangeHeader = `bytes=0-${Math.min(media.sizeBytes - 1, maxChunk - 1)}`;
      } else {
        const openMatch = rangeHeader.match(/^bytes=(\d+)-$/);
        if (openMatch) {
          const start = Number(openMatch[1]);
          const end = Math.min(media.sizeBytes - 1, start + maxChunk - 1);
          rangeHeader = `bytes=${start}-${end}`;
        }
      }
    }

    const driveRes = await fetchDriveMediaStream(media.driveFileId, rangeHeader);

    res.status(driveRes.status);
    res.setHeader('Content-Type', driveRes.headers.get('content-type') || media.mimeType);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    const contentLength = driveRes.headers.get('content-length');
    if (contentLength) res.setHeader('Content-Length', contentLength);

    const contentRange = driveRes.headers.get('content-range');
    if (contentRange) res.setHeader('Content-Range', contentRange);

    if (!driveRes.body) {
      res.end();
      return;
    }

    const nodeStream = Readable.fromWeb(driveRes.body as unknown as NodeWebReadableStream);
    nodeStream.on('error', () => {
      if (!res.headersSent) res.status(502).end();
      else res.end();
    });
    nodeStream.pipe(res);
  } catch (err) {
    handleRouteError(res, err);
  }
});

mediaRouter.get('/:mediaId/thumbnail', async (req, res) => {
  try {
    const { media } = await authorizeMediaAccess(req, req.params.mediaId, 'thumbnail');
    const thumb = await fetchDriveThumbnail(media.driveFileId);
    if (!thumb) {
      throw new HttpError(404, 'THUMBNAIL_NOT_FOUND', 'No thumbnail is available for this media item.');
    }
    res.setHeader('Content-Type', thumb.contentType);
    res.setHeader('Cache-Control', 'private, max-age=600');
    res.send(thumb.buffer);
  } catch (err) {
    handleRouteError(res, err);
  }
});

mediaRouter.get('/:mediaId/download', async (req, res) => {
  try {
    const { media } = await authorizeMediaAccess(req, req.params.mediaId, 'download');
    const driveRes = await fetchDriveMediaStream(media.driveFileId);

    const safeName = media.fileName.replace(/["\r\n]/g, '_');
    res.status(200);
    res.setHeader('Content-Type', media.mimeType || 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
    res.setHeader('Cache-Control', 'private, no-store');

    const contentLength = driveRes.headers.get('content-length');
    if (contentLength) res.setHeader('Content-Length', contentLength);

    if (!driveRes.body) {
      res.end();
      return;
    }
    const nodeStream = Readable.fromWeb(driveRes.body as unknown as NodeWebReadableStream);
    nodeStream.pipe(res);
  } catch (err) {
    handleRouteError(res, err);
  }
});

mediaRouter.patch('/:mediaId', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, { requiredPermission: 'media:edit_metadata' });
    const schema = z.object({
      description: z.string().max(4000).optional(),
      categoryId: z.string().max(120).optional().nullable(),
      tags: z.array(z.string().max(60)).max(30).optional(),
      associatedNodeIds: z.array(z.string().max(128)).max(50).optional(),
      status: z.enum(['available', 'archived']).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid metadata');
    }

    const ref = db.collection('media').doc(req.params.mediaId);
    const snap = await ref.get();
    if (!snap.exists) {
      throw new HttpError(404, 'MEDIA_NOT_FOUND', 'Media record not found.');
    }

    const updates: Record<string, unknown> = {
      ...parsed.data,
      updatedAt: new Date().toISOString(),
    };
    if (parsed.data.categoryId === null) {
      updates.categoryId = '';
    }

    await ref.set(updates, { merge: true });

    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.profile!.role,
      action: 'media.metadata_updated',
      targetType: 'media',
      targetId: req.params.mediaId,
    });

    res.json({ ok: true });
  } catch (err) {
    handleRouteError(res, err);
  }
});

mediaRouter.delete('/:mediaId', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, { requiredPermission: 'media:delete' });
    const ref = db.collection('media').doc(req.params.mediaId);
    const snap = await ref.get();
    if (!snap.exists) {
      throw new HttpError(404, 'MEDIA_NOT_FOUND', 'Media record not found.');
    }

    const media = snap.data() as MediaItem;
    const trashInDrive = req.query.trashInDrive === 'true';
    if (trashInDrive) {
      await trashDriveFile(media.driveFileId);
    }

    const nowIso = new Date().toISOString();
    await ref.update({
      status: 'deleted',
      deletedAt: nowIso,
      updatedAt: nowIso,
    });

    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.profile!.role,
      action: 'media.deleted',
      targetType: 'media',
      targetId: req.params.mediaId,
      metadata: { trashInDrive, fileName: media.fileName },
    });

    res.json({ ok: true });
  } catch (err) {
    handleRouteError(res, err);
  }
});

// =============================================================================
// Two-Way Media Upload Manager (Resumable Drive Upload Relay)
// =============================================================================

async function authorizeUploader(req: import('express').Request, destinationFolderId: string) {
  const ctx = await authenticateRequest(req);
  const role = ctx.profile!.role;

  if (hasPermission(role, 'media:upload')) {
    return ctx;
  }

  // Allow learners ONLY if Owner explicitly enabled learner uploads to configured folder
  const settingsSnap = await db.doc('settings/global').get();
  const settings = settingsSnap.exists ? (settingsSnap.data() as SystemSettings) : null;
  if (
    role === 'learner' &&
    settings?.uploadRestrictions?.allowLearnerUploads &&
    (!settings.uploadRestrictions.learnerUploadFolderId ||
      settings.uploadRestrictions.learnerUploadFolderId === destinationFolderId)
  ) {
    return ctx;
  }

  throw new HttpError(403, 'UPLOAD_FORBIDDEN', 'You do not have permission to upload media.');
}

uploadsRouter.post('/init', async (req, res) => {
  try {
    const schema = z.object({
      fileName: z.string().min(1).max(255),
      mimeType: z.string().min(3).max(160),
      sizeBytes: z.number().int().positive(),
      destinationFolderId: z.string().min(1).max(200),
      destinationFolderPath: z.string().max(400).optional(),
      description: z.string().max(2000).optional(),
      categoryId: z.string().max(120).optional(),
      tags: z.array(z.string().max(60)).max(30).default([]),
      associatedNodeIds: z.array(z.string().max(128)).max(30).default([]),
      allowDuplicate: z.boolean().default(false),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid upload metadata');
    }

    const d = parsed.data;
    const actor = await authorizeUploader(req, d.destinationFolderId);

    const rl = await enforceRateLimit({
      key: `upload_init_${actor.uid}`,
      maxRequests: 40,
      windowMs: 60_000,
    });
    if (!rl.allowed) {
      throw new HttpError(429, 'RATE_LIMITED', 'Too many uploads initiated. Please wait.');
    }

    const settingsSnap = await db.doc('settings/global').get();
    const settings = settingsSnap.exists ? (settingsSnap.data() as SystemSettings) : null;
    const maxBytes = settings?.uploadRestrictions?.maxFileSizeBytes;

    const validation = validateUploadMetadata({
      fileName: d.fileName,
      mimeType: d.mimeType,
      sizeBytes: d.sizeBytes,
      maxSizeBytes: maxBytes,
    });

    if (!validation.ok) {
      throw new HttpError(400, 'UPLOAD_VALIDATION_FAILED', validation.error);
    }

    const driveStatus = await getDriveIntegrationStatus();
    if (!driveStatus.connected || !driveStatus.rootFolderId) {
      throw new HttpError(
        503,
        'DRIVE_NOT_CONFIGURED',
        'Google Drive must be connected and have a root folder configured before uploading.'
      );
    }

    // Duplicate check in target folder by sanitized filename and size
    if (!d.allowDuplicate) {
      const dupSnap = await db
        .collection('media')
        .where('driveFolderId', '==', d.destinationFolderId)
        .where('fileName', '==', validation.sanitizedName)
        .where('status', '==', 'available')
        .limit(1)
        .get();
      if (!dupSnap.empty) {
        const dup = dupSnap.docs[0].data() as MediaItem;
        if (dup.sizeBytes === d.sizeBytes) {
          throw new HttpError(
            409,
            'DUPLICATE_UPLOAD',
            `A file named "${validation.sanitizedName}" with the same size already exists in this folder.`
          );
        }
      }
    }

    const nowIso = new Date().toISOString();
    const jobRef = db.collection('uploadJobs').doc();

    const job: UploadJob = {
      id: jobRef.id,
      uid: actor.uid,
      uploaderName: actor.profile!.displayName,
      fileName: validation.sanitizedName,
      mimeType: d.mimeType,
      fileExtension: validation.extension,
      sizeBytes: d.sizeBytes,
      bytesUploaded: 0,
      destinationFolderId: d.destinationFolderId,
      destinationFolderPath: d.destinationFolderPath || '/',
      description: d.description || '',
      categoryId: d.categoryId,
      tags: d.tags,
      associatedNodeIds: d.associatedNodeIds,
      driveSessionUriPresent: false,
      status: 'pending',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await jobRef.set(job);

    try {
      const sessionUri = await createResumableUploadSession({
        fileName: validation.sanitizedName,
        mimeType: d.mimeType,
        folderId: d.destinationFolderId,
        sizeBytes: d.sizeBytes,
        description: d.description,
      });

      await db.collection('privateSecrets').doc(`uploadSession_${jobRef.id}`).set({
        sessionUri,
        uid: actor.uid,
        createdAt: nowIso,
      });

      await jobRef.update({
        status: 'uploading',
        driveSessionUriPresent: true,
        updatedAt: new Date().toISOString(),
      });

      res.status(201).json({
        job: { ...job, status: 'uploading', driveSessionUriPresent: true },
        recommendedChunkBytes: 2 * 1024 * 1024, // 2 MiB chunks (multiple of 256 KiB; safe for Vercel 4.5 MB limit)
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to create Drive upload session';
      await jobRef.update({
        status: 'failed',
        errorMessage: msg,
        updatedAt: new Date().toISOString(),
      });
      throw err;
    }
  } catch (err) {
    handleRouteError(res, err);
  }
});

uploadsRouter.put('/:jobId/chunk', async (req, res) => {
  try {
    const actor = await authenticateRequest(req);
    const jobRef = db.collection('uploadJobs').doc(req.params.jobId);
    const jobSnap = await jobRef.get();
    if (!jobSnap.exists) {
      throw new HttpError(404, 'UPLOAD_JOB_NOT_FOUND', 'Upload job not found.');
    }

    const job = jobSnap.data() as UploadJob;
    if (job.uid !== actor.uid && !isStaffRole(actor.profile!.role)) {
      throw new HttpError(403, 'FORBIDDEN', 'You cannot upload chunks for another user job.');
    }
    if (job.status === 'available' || job.status === 'deleted') {
      throw new HttpError(400, 'JOB_ALREADY_COMPLETED', 'This upload job has already finished.');
    }

    const sessionSnap = await db.collection('privateSecrets').doc(`uploadSession_${job.id}`).get();
    const sessionUri = sessionSnap.data()?.sessionUri as string | undefined;
    if (!sessionUri) {
      throw new HttpError(410, 'SESSION_EXPIRED', 'Drive upload session is missing or expired. Retry upload.');
    }

    const rangeHeader = req.header('Content-Range') || '';
    const match = rangeHeader.match(/^bytes (\d+)-(\d+)\/(\d+)$/);
    if (!match) {
      throw new HttpError(400, 'INVALID_CONTENT_RANGE', 'Content-Range header must be "bytes start-end/total".');
    }

    const startByte = Number(match[1]);
    const endByte = Number(match[2]);
    const totalBytes = Number(match[3]);

    if (totalBytes !== job.sizeBytes || endByte < startByte || endByte >= totalBytes) {
      throw new HttpError(400, 'RANGE_MISMATCH', 'Chunk byte range does not match upload job size.');
    }

    const chunk = Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body || '');
    if (chunk.length !== endByte - startByte + 1) {
      throw new HttpError(400, 'CHUNK_LENGTH_MISMATCH', 'Request body length does not match Content-Range.');
    }

    const result = await uploadChunkToDriveSession({
      sessionUri,
      chunk,
      startByte,
      endByte,
      totalBytes,
      mimeType: job.mimeType,
    });

    const nowIso = new Date().toISOString();

    if (!result.completed) {
      await jobRef.update({
        bytesUploaded: (result.rangeEnd ?? endByte) + 1,
        status: 'uploading',
        updatedAt: nowIso,
      });
      res.json({
        completed: false,
        bytesUploaded: (result.rangeEnd ?? endByte) + 1,
      });
      return;
    }

    // Drive upload completed — record 'uploaded' first, then atomically index media!
    const driveFile = result.file!;
    await jobRef.update({
      bytesUploaded: totalBytes,
      driveFileId: driveFile.id,
      status: 'uploaded',
      updatedAt: nowIso,
    });

    const fullMeta = await getDriveFileMetadata(driveFile.id).catch(() => driveFile);
    const durationMillis = Number(fullMeta.videoMediaMetadata?.durationMillis || 0);

    const mediaItem: MediaItem = {
      id: driveFile.id,
      driveFileId: driveFile.id,
      driveFolderId: job.destinationFolderId,
      folderPath: job.destinationFolderPath || '/',
      fileName: fullMeta.name || job.fileName,
      mimeType: fullMeta.mimeType || job.mimeType,
      mediaType: inferMediaTypeFromMime(fullMeta.mimeType || job.mimeType),
      fileExtension: extractFileExtension(fullMeta.name || job.fileName),
      sizeBytes: Number(fullMeta.size || job.sizeBytes),
      description: job.description || '',
      categoryId: job.categoryId,
      tags: job.tags || [],
      associatedNodeIds: job.associatedNodeIds || [],
      uploadedByUid: job.uid,
      uploadedByName: job.uploaderName,
      source: 'lms_upload',
      status: 'available',
      hasThumbnail: Boolean(fullMeta.hasThumbnail || job.mimeType.startsWith('image/')),
      driveCreatedTime: fullMeta.createdTime || nowIso,
      driveModifiedTime: fullMeta.modifiedTime || nowIso,
      md5Checksum: fullMeta.md5Checksum,
      durationSeconds: durationMillis > 0 ? Math.round(durationMillis / 1000) : undefined,
      createdAt: nowIso,
      updatedAt: nowIso,
      lastSyncedAt: nowIso,
    };

    const batch = db.batch();
    batch.set(db.collection('media').doc(driveFile.id), mediaItem, { merge: true });
    batch.update(jobRef, {
      status: 'available',
      completedAt: nowIso,
      updatedAt: nowIso,
    });
    await batch.commit();

    // Clean up private session URI
    await db.collection('privateSecrets').doc(`uploadSession_${job.id}`).delete().catch(() => undefined);

    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.profile!.role,
      action: 'media.uploaded',
      targetType: 'media',
      targetId: driveFile.id,
      metadata: {
        fileName: mediaItem.fileName,
        sizeBytes: mediaItem.sizeBytes,
        folderId: job.destinationFolderId,
      },
    });

    res.json({
      completed: true,
      bytesUploaded: totalBytes,
      media: mediaItem,
    });
  } catch (err) {
    // Mark failed cleanly on error so failed uploads are never falsely marked completed
    const msg = err instanceof Error ? err.message : 'Chunk upload failed';
    await db
      .collection('uploadJobs')
      .doc(req.params.jobId)
      .update({
        status: 'failed',
        errorMessage: msg,
        updatedAt: new Date().toISOString(),
      })
      .catch(() => undefined);
    handleRouteError(res, err);
  }
});

uploadsRouter.post('/:jobId/reconcile', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, { requiredPermission: 'media:upload' });
    const jobRef = db.collection('uploadJobs').doc(req.params.jobId);
    const snap = await jobRef.get();
    if (!snap.exists) throw new HttpError(404, 'UPLOAD_JOB_NOT_FOUND', 'Upload job not found.');

    const job = snap.data() as UploadJob;
    if (!job.driveFileId) {
      throw new HttpError(
        400,
        'NO_DRIVE_FILE_TO_RECONCILE',
        'Upload did not finish on Google Drive yet; please restart the upload.'
      );
    }

    const fullMeta = await getDriveFileMetadata(job.driveFileId);
    const nowIso = new Date().toISOString();
    const mediaItem: MediaItem = {
      id: fullMeta.id,
      driveFileId: fullMeta.id,
      driveFolderId: job.destinationFolderId,
      folderPath: job.destinationFolderPath || '/',
      fileName: fullMeta.name || job.fileName,
      mimeType: fullMeta.mimeType || job.mimeType,
      mediaType: inferMediaTypeFromMime(fullMeta.mimeType || job.mimeType),
      fileExtension: extractFileExtension(fullMeta.name || job.fileName),
      sizeBytes: Number(fullMeta.size || job.sizeBytes),
      description: job.description || '',
      categoryId: job.categoryId,
      tags: job.tags || [],
      associatedNodeIds: job.associatedNodeIds || [],
      uploadedByUid: job.uid,
      uploadedByName: job.uploaderName,
      source: 'lms_upload',
      status: 'available',
      hasThumbnail: Boolean(fullMeta.hasThumbnail || job.mimeType.startsWith('image/')),
      driveCreatedTime: fullMeta.createdTime || nowIso,
      driveModifiedTime: fullMeta.modifiedTime || nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
      lastSyncedAt: nowIso,
    };

    await db.collection('media').doc(fullMeta.id).set(mediaItem, { merge: true });
    await jobRef.update({
      status: 'available',
      completedAt: nowIso,
      updatedAt: nowIso,
      errorMessage: '',
    });

    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.profile!.role,
      action: 'upload.reconciled',
      targetType: 'media',
      targetId: fullMeta.id,
    });

    res.json({ ok: true, media: mediaItem });
  } catch (err) {
    handleRouteError(res, err);
  }
});
