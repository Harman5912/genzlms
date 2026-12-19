import {
  MediaItem,
  UserRole,
  extractFileExtension,
  inferMediaTypeFromMime,
} from '@genz-lms/shared';
import { db } from '../config/firebase';
import { recordAuditLog } from './audit';
import { HttpError } from './auth';
import {
  DriveApiFile,
  getDriveChangesStartToken,
  listDriveChanges,
  listFolderFilesRecursive,
} from './driveClient';
import { getDriveIntegrationStatus } from './driveOAuth';

const INTEGRATION_DOC = 'integrations/google_drive';

export interface SyncResultSummary {
  discovered: number;
  added: number;
  updated: number;
  markedUnavailable: number;
  mode: 'full_scan' | 'incremental_changes';
}

function buildMediaUpsertPayload(params: {
  file: DriveApiFile;
  folderId: string;
  folderPath: string;
  existing?: MediaItem;
  nowIso: string;
}): MediaItem {
  const { file, folderId, folderPath, existing, nowIso } = params;
  const durationMillis = Number(file.videoMediaMetadata?.durationMillis || 0);

  return {
    id: file.id,
    driveFileId: file.id,
    driveFolderId: folderId,
    folderPath,
    fileName: file.name,
    mimeType: file.mimeType,
    mediaType: inferMediaTypeFromMime(file.mimeType),
    fileExtension: extractFileExtension(file.name),
    sizeBytes: Number(file.size || 0),
    // Preserve LMS-managed metadata when Drive file updates or renames
    description: existing?.description ?? '',
    categoryId: existing?.categoryId,
    tags: existing?.tags ?? [],
    associatedNodeIds: existing?.associatedNodeIds ?? [],
    uploadedByUid: existing?.uploadedByUid,
    uploadedByName: existing?.uploadedByName,
    source: existing?.source ?? 'drive_sync',
    status: existing?.status === 'archived' ? 'archived' : 'available',
    hasThumbnail: Boolean(file.hasThumbnail || file.mimeType.startsWith('image/')),
    driveCreatedTime: file.createdTime,
    driveModifiedTime: file.modifiedTime,
    md5Checksum: file.md5Checksum,
    durationSeconds: durationMillis > 0 ? Math.round(durationMillis / 1000) : existing?.durationSeconds,
    createdAt: existing?.createdAt ?? nowIso,
    updatedAt: nowIso,
    lastSyncedAt: nowIso,
  };
}

export async function syncDriveRepository(params: {
  actorUid: string;
  actorEmail?: string;
  actorRole: UserRole | 'system';
  fullRescan?: boolean;
}): Promise<SyncResultSummary> {
  const status = await getDriveIntegrationStatus();
  if (!status.connected || status.connectionState !== 'connected') {
    throw new HttpError(
      503,
      'DRIVE_NOT_CONNECTED',
      'Google Drive is not connected. Connect the institutional account first.'
    );
  }
  if (!status.rootFolderId) {
    throw new HttpError(
      400,
      'DRIVE_ROOT_NOT_CONFIGURED',
      'No designated root Google Drive folder has been selected.'
    );
  }

  const nowIso = new Date().toISOString();
  let added = 0;
  let updated = 0;
  let markedUnavailable = 0;
  let discovered = 0;
  let mode: 'full_scan' | 'incremental_changes' = 'full_scan';

  try {
    // Load existing media records keyed by driveFileId
    const existingSnap = await db.collection('media').get();
    const existingById = new Map<string, MediaItem>();
    for (const doc of existingSnap.docs) {
      existingById.set(doc.id, doc.data() as MediaItem);
    }

    const useIncremental = Boolean(!params.fullRescan && status.changesPageToken);

    if (useIncremental && status.changesPageToken) {
      mode = 'incremental_changes';
      const { folderIds, folderPaths } = await listFolderFilesRecursive(
        status.rootFolderId,
        status.recursiveSyncEnabled
      );

      const { changes, newStartPageToken } = await listDriveChanges(status.changesPageToken);
      const batch = db.batch();
      let ops = 0;

      for (const ch of changes) {
        discovered += 1;
        const existing = existingById.get(ch.fileId);

        if (ch.removed || ch.file?.trashed) {
          if (existing && existing.status !== 'deleted') {
            batch.set(
              db.collection('media').doc(ch.fileId),
              {
                status: 'deleted',
                deletedAt: nowIso,
                updatedAt: nowIso,
                lastSyncedAt: nowIso,
              },
              { merge: true }
            );
            markedUnavailable += 1;
            ops += 1;
          }
          continue;
        }

        const f = ch.file;
        if (!f || f.mimeType === 'application/vnd.google-apps.folder') continue;

        const parentId = (f.parents || [])[0] || '';
        const insideRoot = folderIds.has(parentId);

        if (!insideRoot) {
          if (existing && existing.status === 'available') {
            batch.set(
              db.collection('media').doc(ch.fileId),
              {
                status: 'unavailable',
                updatedAt: nowIso,
                lastSyncedAt: nowIso,
              },
              { merge: true }
            );
            markedUnavailable += 1;
            ops += 1;
          }
          continue;
        }

        const record = buildMediaUpsertPayload({
          file: f,
          folderId: parentId,
          folderPath: folderPaths.get(parentId) || '/',
          existing,
          nowIso,
        });

        batch.set(db.collection('media').doc(f.id), record, { merge: true });
        if (existing) updated += 1;
        else added += 1;
        ops += 1;
      }

      if (ops > 0) await batch.commit();

      await db.doc(INTEGRATION_DOC).set(
        {
          changesPageToken: newStartPageToken || status.changesPageToken,
          lastSyncAt: nowIso,
          lastSyncStatus: 'success',
          lastSyncSummary: { discovered, added, updated, markedUnavailable },
          lastError: '',
          updatedAt: nowIso,
        },
        { merge: true }
      );
    } else {
      mode = 'full_scan';
      const { files } = await listFolderFilesRecursive(
        status.rootFolderId,
        status.recursiveSyncEnabled
      );
      discovered = files.length;

      const discoveredIds = new Set<string>();
      const writes: Array<{ id: string; data: Record<string, unknown> }> = [];

      for (const item of files) {
        discoveredIds.add(item.file.id);
        const existing = existingById.get(item.file.id);

        const record = buildMediaUpsertPayload({
          file: item.file,
          folderId: item.folderId,
          folderPath: item.folderPath,
          existing,
          nowIso,
        });

        if (!existing) {
          added += 1;
          writes.push({ id: item.file.id, data: record as unknown as Record<string, unknown> });
        } else if (
          existing.fileName !== record.fileName ||
          existing.driveFolderId !== record.driveFolderId ||
          existing.folderPath !== record.folderPath ||
          existing.driveModifiedTime !== record.driveModifiedTime ||
          existing.status === 'unavailable' ||
          existing.status === 'deleted'
        ) {
          updated += 1;
          writes.push({ id: item.file.id, data: record as unknown as Record<string, unknown> });
        } else {
          // Touch lastSyncedAt only if needed; avoid unnecessary writes for unchanged files
        }
      }

      // Detect missing/deleted files that were previously available/indexed
      for (const [id, existing] of existingById.entries()) {
        if (
          !discoveredIds.has(id) &&
          (existing.status === 'available' || existing.status === 'indexed' || existing.status === 'uploaded')
        ) {
          markedUnavailable += 1;
          writes.push({
            id,
            data: {
              status: 'unavailable',
              updatedAt: nowIso,
              lastSyncedAt: nowIso,
            },
          });
        }
      }

      // Commit in Firestore batches of 400
      for (let i = 0; i < writes.length; i += 400) {
        const batch = db.batch();
        const slice = writes.slice(i, i + 400);
        for (const w of slice) {
          batch.set(db.collection('media').doc(w.id), w.data, { merge: true });
        }
        await batch.commit();
      }

      const startToken = await getDriveChangesStartToken().catch(() => '');

      await db.doc(INTEGRATION_DOC).set(
        {
          changesPageToken: startToken || status.changesPageToken || '',
          lastSyncAt: nowIso,
          lastSyncStatus: 'success',
          lastSyncSummary: { discovered, added, updated, markedUnavailable },
          lastError: '',
          updatedAt: nowIso,
        },
        { merge: true }
      );
    }

    await recordAuditLog({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      actorRole: params.actorRole,
      action: 'drive.sync_completed',
      targetType: 'integration',
      targetId: 'google_drive',
      metadata: { mode, discovered, added, updated, markedUnavailable },
    });

    return { discovered, added, updated, markedUnavailable, mode };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Sync failed';
    await db.doc(INTEGRATION_DOC).set(
      {
        lastSyncAt: nowIso,
        lastSyncStatus: 'failed',
        lastError: msg,
        updatedAt: nowIso,
      },
      { merge: true }
    );
    throw err;
  }
}
