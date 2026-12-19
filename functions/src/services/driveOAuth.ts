import { DriveIntegrationStatus } from '@genz-lms/shared';
import * as crypto from 'node:crypto';
import { google } from 'googleapis';
import { getEnvConfig } from '../config/env';
import { db } from '../config/firebase';
import { recordAuditLog } from './audit';
import { HttpError } from './auth';
import { ensureDefaultRootAndTopFolders } from './driveClient';
import {
  clearOAuthRefreshToken,
  getOAuthClientSecret,
  getOAuthRefreshToken,
  setOAuthRefreshToken,
} from './secretManager';

export const DRIVE_OAUTH_SCOPES = [
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/userinfo.profile',
];

const INTEGRATION_DOC = 'integrations/google_drive';

export async function createOAuth2Client() {
  const { googleOAuthClientId, googleOAuthRedirectUri } = getEnvConfig();
  const clientSecret = await getOAuthClientSecret();

  if (!googleOAuthClientId || !clientSecret) {
    throw new HttpError(
      503,
      'DRIVE_OAUTH_NOT_CONFIGURED',
      'Google OAuth Client ID and Client Secret are not configured on the server.'
    );
  }

  return new google.auth.OAuth2(
    googleOAuthClientId,
    clientSecret,
    googleOAuthRedirectUri
  );
}

export async function startDriveOAuthFlow(params: {
  actorUid: string;
  actorEmail?: string;
  returnOrigin?: string;
}): Promise<{ authUrl: string }> {
  const oauth2Client = await createOAuth2Client();
  const stateId = crypto.randomBytes(24).toString('hex');
  const now = Date.now();

  await db
    .collection('privateSecrets')
    .doc(`oauthState_${stateId}`)
    .set({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail || null,
      returnOrigin: params.returnOrigin || getEnvConfig().appOrigin,
      createdAt: new Date(now).toISOString(),
      expiresAtMs: now + 10 * 60 * 1000,
    });

  const authUrl = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    scope: DRIVE_OAUTH_SCOPES,
    state: stateId,
    include_granted_scopes: true,
    ...(params.actorEmail ? { login_hint: params.actorEmail } : {}),
  });

  return { authUrl };
}

export async function completeDriveOAuthCallback(params: {
  code: string;
  state: string;
}): Promise<{ returnOrigin: string; connectedEmail: string }> {
  const stateRef = db.collection('privateSecrets').doc(`oauthState_${params.state}`);
  const stateSnap = await stateRef.get();
  if (!stateSnap.exists) {
    throw new HttpError(400, 'INVALID_OAUTH_STATE', 'OAuth state is invalid or expired.');
  }

  const stateData = stateSnap.data() as {
    actorUid: string;
    actorEmail?: string;
    returnOrigin?: string;
    expiresAtMs: number;
  };
  await stateRef.delete();

  if (Date.now() > stateData.expiresAtMs) {
    throw new HttpError(400, 'EXPIRED_OAUTH_STATE', 'OAuth authorization session expired. Please try again.');
  }

  const oauth2Client = await createOAuth2Client();
  const { tokens } = await oauth2Client.getToken(params.code);
  oauth2Client.setCredentials(tokens);

  let refreshToken = tokens.refresh_token || '';
  if (!refreshToken) {
    refreshToken = await getOAuthRefreshToken();
  }
  if (!refreshToken) {
    throw new HttpError(
      400,
      'MISSING_REFRESH_TOKEN',
      'Google did not return a refresh token. Please revoke previous app access in your Google Account and reconnect with consent.'
    );
  }

  await setOAuthRefreshToken(refreshToken);

  const oauth2 = google.oauth2({ version: 'v2', auth: oauth2Client });
  const userInfoRes = await oauth2.userinfo.get();
  const connectedEmail = userInfoRes.data.email || '';
  const connectedAccountName = userInfoRes.data.name || connectedEmail;

  const existingSnap = await db.doc(INTEGRATION_DOC).get();
  const existing = existingSnap.exists ? (existingSnap.data() as DriveIntegrationStatus) : null;
  const accountChanged = Boolean(
    existing?.connectedEmail &&
      connectedEmail &&
      existing.connectedEmail.toLowerCase() !== connectedEmail.toLowerCase()
  );

  const nowIso = new Date().toISOString();
  const statusPayload: DriveIntegrationStatus = {
    id: 'google_drive',
    connected: true,
    connectionState: 'connected',
    connectedEmail,
    connectedAccountName,
    rootFolderId: accountChanged ? '' : existing?.rootFolderId,
    rootFolderName: accountChanged ? '' : existing?.rootFolderName,
    recursiveSyncEnabled: existing?.recursiveSyncEnabled ?? true,
    oauthScope: DRIVE_OAUTH_SCOPES.join(' '),
    lastSyncAt: accountChanged ? undefined : existing?.lastSyncAt,
    lastSyncStatus: accountChanged ? undefined : existing?.lastSyncStatus,
    lastSyncSummary: accountChanged ? undefined : existing?.lastSyncSummary,
    lastError: '',
    changesPageToken: accountChanged ? '' : existing?.changesPageToken,
    updatedAt: nowIso,
    updatedBy: stateData.actorUid,
  };

  await db.doc(INTEGRATION_DOC).set(statusPayload, { merge: true });

  // Automatically create/select the default "GEN Z SCHOOL LMS" folder + top-level media folders
  // on first connection OR when switching to a different Google account.
  if (!statusPayload.rootFolderId) {
    try {
      const provisioned = await ensureDefaultRootAndTopFolders();
      await db.doc(INTEGRATION_DOC).set(
        {
          rootFolderId: provisioned.rootFolderId,
          rootFolderName: provisioned.rootFolderName,
          lastError: '',
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      await recordAuditLog({
        actorUid: stateData.actorUid,
        actorEmail: stateData.actorEmail,
        actorRole: 'owner',
        action: 'drive.root_folder_auto_configured',
        targetType: 'integration',
        targetId: 'google_drive',
        metadata: provisioned,
      });
    } catch (autoErr) {
      const errMsg = autoErr instanceof Error ? autoErr.message : 'Auto-provisioning failed';
      console.error('Auto-provisioning default Drive folder failed (can configure manually):', autoErr);
      await db.doc(INTEGRATION_DOC).set(
        {
          lastError: `Connected, but auto-creating root folder failed: ${errMsg}`,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
    }
  }

  await recordAuditLog({
    actorUid: stateData.actorUid,
    actorEmail: stateData.actorEmail,
    actorRole: 'owner',
    action: 'drive.oauth_connected',
    targetType: 'integration',
    targetId: 'google_drive',
    metadata: { connectedEmail },
  });

  return {
    returnOrigin: stateData.returnOrigin || getEnvConfig().appOrigin,
    connectedEmail,
  };
}

export async function getDriveAccessToken(): Promise<string> {
  // Support direct access token override ONLY when running against a test server in unit/integration tests
  if (process.env.DRIVE_TEST_ACCESS_TOKEN && process.env.DRIVE_API_BASE_URL) {
    return process.env.DRIVE_TEST_ACCESS_TOKEN;
  }

  const refreshToken = await getOAuthRefreshToken();
  if (!refreshToken) {
    throw new HttpError(
      503,
      'DRIVE_NOT_CONNECTED',
      'Google Drive is not connected. An Owner must connect the institutional Google account first.'
    );
  }

  const oauth2Client = await createOAuth2Client();
  oauth2Client.setCredentials({ refresh_token: refreshToken });

  try {
    const tokenResponse = await oauth2Client.getAccessToken();
    const accessToken = tokenResponse?.token;
    if (!accessToken) {
      throw new Error('Empty access token returned by Google OAuth.');
    }
    return accessToken;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'OAuth refresh failed';
    const isRevoked =
      msg.includes('invalid_grant') || msg.includes('Token has been expired or revoked');

    await db.doc(INTEGRATION_DOC).set(
      {
        connected: false,
        connectionState: isRevoked ? 'expired' : 'error',
        lastError: msg,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );

    throw new HttpError(
      503,
      isRevoked ? 'DRIVE_AUTH_EXPIRED' : 'DRIVE_TOKEN_ERROR',
      isRevoked
        ? 'Google Drive authorization expired or was revoked. An Owner must reauthorize the connection.'
        : `Failed to refresh Google Drive access token: ${msg}`
    );
  }
}

export async function disconnectDriveIntegration(params: {
  actorUid: string;
  actorEmail?: string;
}): Promise<void> {
  try {
    const refreshToken = await getOAuthRefreshToken();
    if (refreshToken) {
      const oauth2Client = await createOAuth2Client();
      await oauth2Client.revokeToken(refreshToken).catch(() => undefined);
    }
  } catch {
    // Ignore revoke errors if client secret isn't set or token already revoked
  }

  await clearOAuthRefreshToken();

  await db.doc(INTEGRATION_DOC).set(
    {
      id: 'google_drive',
      connected: false,
      connectionState: 'disconnected',
      connectedEmail: '',
      connectedAccountName: '',
      rootFolderId: '',
      rootFolderName: '',
      lastError: '',
      changesPageToken: '',
      updatedAt: new Date().toISOString(),
      updatedBy: params.actorUid,
    },
    { merge: true }
  );

  await recordAuditLog({
    actorUid: params.actorUid,
    actorEmail: params.actorEmail,
    actorRole: 'owner',
    action: 'drive.disconnected',
    targetType: 'integration',
    targetId: 'google_drive',
  });
}

export async function getDriveIntegrationStatus(): Promise<DriveIntegrationStatus> {
  const snap = await db.doc(INTEGRATION_DOC).get();
  if (!snap.exists) {
    return {
      id: 'google_drive',
      connected: false,
      connectionState: 'disconnected',
      recursiveSyncEnabled: true,
      oauthScope: DRIVE_OAUTH_SCOPES.join(' '),
      updatedAt: new Date().toISOString(),
    };
  }
  return snap.data() as DriveIntegrationStatus;
}
