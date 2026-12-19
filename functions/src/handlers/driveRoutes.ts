import { Router } from 'express';
import { z } from 'zod';
import { db } from '../config/firebase';
import { recordAuditLog } from '../services/audit';
import { HttpError, authenticateRequest, handleRouteError } from '../services/auth';
import {
  buildDriveFolderTree,
  createDriveFolder,
  ensureDefaultRootAndTopFolders,
  ensureRecommendedDriveFolders,
  getDriveFileMetadata,
  listDriveFolders,
} from '../services/driveClient';
import {
  completeDriveOAuthCallback,
  disconnectDriveIntegration,
  getDriveIntegrationStatus,
  startDriveOAuthFlow,
} from '../services/driveOAuth';
import { syncDriveRepository } from '../services/driveSync';
import { enforceRateLimit } from '../services/rateLimit';

export const driveRouter = Router();

driveRouter.get('/status', async (req, res) => {
  try {
    await authenticateRequest(req, { requiredPermission: 'media:upload' });
    const status = await getDriveIntegrationStatus();
    res.json({ status });
  } catch (err) {
    handleRouteError(res, err);
  }
});

driveRouter.post('/oauth/start', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, { requiredPermission: 'drive:connect' });
    const rl = await enforceRateLimit({
      key: `drive_oauth_${actor.uid}`,
      maxRequests: 10,
      windowMs: 60_000,
    });
    if (!rl.allowed) {
      throw new HttpError(429, 'RATE_LIMITED', 'Too many OAuth attempts. Please wait.');
    }

    const returnOrigin =
      typeof req.body?.returnOrigin === 'string' ? req.body.returnOrigin : undefined;
    const { authUrl } = await startDriveOAuthFlow({
      actorUid: actor.uid,
      actorEmail: actor.email,
      returnOrigin,
    });
    res.json({ authUrl });
  } catch (err) {
    handleRouteError(res, err);
  }
});

driveRouter.get('/oauth/callback', async (req, res) => {
  try {
    const errorParam = typeof req.query.error === 'string' ? req.query.error : '';
    if (errorParam) {
      res.status(400).send(`Google OAuth declined: ${errorParam}`);
      return;
    }

    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const state = typeof req.query.state === 'string' ? req.query.state : '';
    if (!code || !state) {
      throw new HttpError(400, 'MISSING_OAUTH_PARAMS', 'Missing code or state parameter.');
    }

    const { returnOrigin } = await completeDriveOAuthCallback({ code, state });
    const redirectTarget = `${returnOrigin.replace(/\/$/, '')}/#/admin/drive?connected=1`;
    res.redirect(302, redirectTarget);
  } catch (err) {
    handleRouteError(res, err);
  }
});

driveRouter.post('/disconnect', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, { requiredPermission: 'drive:connect' });
    await disconnectDriveIntegration({ actorUid: actor.uid, actorEmail: actor.email });
    res.json({ ok: true });
  } catch (err) {
    handleRouteError(res, err);
  }
});

driveRouter.post('/test', async (req, res) => {
  try {
    await authenticateRequest(req, { requiredPermission: 'drive:configure_folders' });
    const status = await getDriveIntegrationStatus();
    if (!status.connected) {
      throw new HttpError(400, 'DRIVE_NOT_CONNECTED', 'Google Drive is not connected.');
    }

    const targetId = status.rootFolderId || 'root';
    const meta = await getDriveFileMetadata(targetId);
    res.json({
      ok: true,
      testedFolderId: meta.id,
      testedFolderName: meta.name,
      connectedEmail: status.connectedEmail,
    });
  } catch (err) {
    handleRouteError(res, err);
  }
});

driveRouter.get('/folders', async (req, res) => {
  try {
    await authenticateRequest(req, { requiredPermission: 'media:upload' });
    const parentId = typeof req.query.parentId === 'string' && req.query.parentId ? req.query.parentId : 'root';
    const folders = await listDriveFolders(parentId);
    res.json({ folders });
  } catch (err) {
    handleRouteError(res, err);
  }
});

driveRouter.get('/folder-tree', async (req, res) => {
  try {
    await authenticateRequest(req, { requiredPermission: 'lms:view_gallery' });
    const status = await getDriveIntegrationStatus();
    if (!status.connected || !status.rootFolderId) {
      res.json({ folderTree: null });
      return;
    }
    const tree = await buildDriveFolderTree(
      status.rootFolderId,
      status.rootFolderName || 'LMS Root',
      '/'
    );
    res.json({ folderTree: tree });
  } catch (err) {
    handleRouteError(res, err);
  }
});

driveRouter.post('/root-folder', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, { requiredPermission: 'drive:configure_folders' });
    const schema = z.object({
      rootFolderId: z.string().min(1).max(200),
      recursiveSyncEnabled: z.boolean().default(true),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid folder configuration.');
    }

    const folderMeta = await getDriveFileMetadata(parsed.data.rootFolderId);
    if (folderMeta.mimeType !== 'application/vnd.google-apps.folder') {
      throw new HttpError(400, 'NOT_A_FOLDER', 'Selected Drive ID is not a folder.');
    }

    const nowIso = new Date().toISOString();
    await db.doc('integrations/google_drive').set(
      {
        rootFolderId: folderMeta.id,
        rootFolderName: folderMeta.name,
        recursiveSyncEnabled: parsed.data.recursiveSyncEnabled,
        changesPageToken: '',
        updatedAt: nowIso,
        updatedBy: actor.uid,
      },
      { merge: true }
    );

    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.profile!.role,
      action: 'drive.root_folder_configured',
      targetType: 'integration',
      targetId: 'google_drive',
      metadata: { rootFolderId: folderMeta.id, rootFolderName: folderMeta.name },
    });

    res.json({
      ok: true,
      rootFolderId: folderMeta.id,
      rootFolderName: folderMeta.name,
    });
  } catch (err) {
    handleRouteError(res, err);
  }
});

driveRouter.post('/auto-setup', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, { requiredPermission: 'drive:configure_folders' });
    const provisioned = await ensureDefaultRootAndTopFolders();

    await db.doc('integrations/google_drive').set(
      {
        rootFolderId: provisioned.rootFolderId,
        rootFolderName: provisioned.rootFolderName,
        recursiveSyncEnabled: true,
        updatedAt: new Date().toISOString(),
        updatedBy: actor.uid,
      },
      { merge: true }
    );

    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.profile!.role,
      action: 'drive.root_folder_auto_configured',
      targetType: 'integration',
      targetId: 'google_drive',
      metadata: provisioned,
    });

    res.json({ ok: true, ...provisioned });
  } catch (err) {
    handleRouteError(res, err);
  }
});

driveRouter.post('/create-recommended-folders', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, { requiredPermission: 'drive:configure_folders' });
    const status = await getDriveIntegrationStatus();
    let rootFolderId = status.rootFolderId;

    // Verify existing rootFolderId belongs to / is accessible by the currently connected Drive account.
    if (rootFolderId) {
      try {
        await getDriveFileMetadata(rootFolderId);
      } catch {
        rootFolderId = '';
      }
    }

    // If missing or stale (from a previous Google account), auto-create & select default root folder.
    if (!rootFolderId) {
      const provisioned = await ensureDefaultRootAndTopFolders();
      rootFolderId = provisioned.rootFolderId;
      await db.doc('integrations/google_drive').set(
        {
          rootFolderId: provisioned.rootFolderId,
          rootFolderName: provisioned.rootFolderName,
          recursiveSyncEnabled: true,
          lastError: '',
          updatedAt: new Date().toISOString(),
          updatedBy: actor.uid,
        },
        { merge: true }
      );
    }

    const result = await ensureRecommendedDriveFolders(rootFolderId);

    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.profile!.role,
      action: 'drive.recommended_folders_initialized',
      targetType: 'integration',
      targetId: 'google_drive',
      metadata: { rootFolderId, createdCount: result.created.length },
    });

    res.json(result);
  } catch (err) {
    handleRouteError(res, err);
  }
});

driveRouter.post('/create-folder', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, { requiredPermission: 'drive:configure_folders' });
    const schema = z.object({
      name: z.string().min(1).max(120),
      parentId: z.string().min(1).max(200),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid folder name or parentId.');
    }

    const folder = await createDriveFolder(parsed.data.name, parsed.data.parentId);

    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.profile!.role,
      action: 'drive.folder_created',
      targetType: 'drive_folder',
      targetId: folder.id,
      metadata: { name: folder.name, parentId: parsed.data.parentId },
    });

    res.status(201).json({ folder });
  } catch (err) {
    handleRouteError(res, err);
  }
});

driveRouter.post('/sync', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, { requiredPermission: 'media:sync' });
    const rl = await enforceRateLimit({
      key: `drive_sync_${actor.uid}`,
      maxRequests: 10,
      windowMs: 60_000,
    });
    if (!rl.allowed) {
      throw new HttpError(429, 'RATE_LIMITED', 'Sync requested too frequently. Please wait.');
    }

    const fullRescan = Boolean(req.body?.fullRescan);
    const summary = await syncDriveRepository({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.profile!.role,
      fullRescan,
    });

    res.json({ summary });
  } catch (err) {
    handleRouteError(res, err);
  }
});
