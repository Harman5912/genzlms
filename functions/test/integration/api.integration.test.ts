import * as assert from 'node:assert/strict';
import * as http from 'node:http';
import test, { after, before } from 'node:test';

// Configure Emulator + Test Drive Protocol Server BEFORE importing app
process.env.FUNCTIONS_EMULATOR = 'true';
process.env.GOOGLE_CLOUD_PROJECT = 'genz-school-lms-demo';
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
process.env.MEDIA_TICKET_SECRET = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
process.env.BOOTSTRAP_OWNER_EMAIL = 'owner@genzschool.edu';
process.env.DRIVE_TEST_ACCESS_TOKEN = 'test-drive-access-token';

interface FakeDriveFile {
  id: string;
  name: string;
  mimeType: string;
  parents: string[];
  size: string;
  createdTime: string;
  modifiedTime: string;
  trashed: boolean;
  content?: Buffer;
}

const driveFiles = new Map<string, FakeDriveFile>();
const uploadSessions = new Map<string, { name: string; mimeType: string; parents: string[]; chunks: Buffer[] }>();
let driveServer: http.Server;
let apiServer: http.Server;
let apiBaseUrl = '';
let drivePort = 0;

function startDriveProtocolServer(): Promise<number> {
  const now = new Date().toISOString();
  driveFiles.set('root', {
    id: 'root',
    name: 'My Drive',
    mimeType: 'application/vnd.google-apps.folder',
    parents: [],
    size: '0',
    createdTime: now,
    modifiedTime: now,
    trashed: false,
  });
  driveFiles.set('lms-root-folder', {
    id: 'lms-root-folder',
    name: 'GEN Z SCHOOL LMS',
    mimeType: 'application/vnd.google-apps.folder',
    parents: ['root'],
    size: '0',
    createdTime: now,
    modifiedTime: now,
    trashed: false,
  });
  driveFiles.set('direct-subfolder', {
    id: 'direct-subfolder',
    name: 'Direct Drive Lectures',
    mimeType: 'application/vnd.google-apps.folder',
    parents: ['lms-root-folder'],
    size: '0',
    createdTime: now,
    modifiedTime: now,
    trashed: false,
  });
  const directVideoBytes = Buffer.from('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz');
  driveFiles.set('direct-video-1', {
    id: 'direct-video-1',
    name: 'Direct_AI_Overview.mp4',
    mimeType: 'video/mp4',
    parents: ['direct-subfolder'],
    size: String(directVideoBytes.length),
    createdTime: now,
    modifiedTime: now,
    trashed: false,
    content: directVideoBytes,
  });

  return new Promise((resolve) => {
    driveServer = http.createServer(async (req, res) => {
      const url = new URL(req.url || '/', `http://127.0.0.1:${drivePort}`);
      const chunks: Buffer[] = [];
      for await (const c of req) chunks.push(Buffer.from(c));
      const bodyBuf = Buffer.concat(chunks);

      // Resumable upload init
      if (req.method === 'POST' && url.pathname === '/upload/drive/v3/files') {
        const meta = JSON.parse(bodyBuf.toString('utf8'));
        const sessionId = `sess_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        uploadSessions.set(sessionId, {
          name: meta.name,
          mimeType: req.headers['x-upload-content-type'] as string || 'application/octet-stream',
          parents: meta.parents || ['lms-root-folder'],
          chunks: [],
        });
        res.statusCode = 200;
        res.setHeader('Location', `http://127.0.0.1:${drivePort}/upload-session/${sessionId}`);
        res.end();
        return;
      }

      // Resumable upload chunk PUT
      if (req.method === 'PUT' && url.pathname.startsWith('/upload-session/')) {
        const sessionId = url.pathname.split('/').pop()!;
        const sess = uploadSessions.get(sessionId);
        if (!sess) {
          res.statusCode = 404;
          res.end('Missing session');
          return;
        }
        sess.chunks.push(bodyBuf);
        const rangeHeader = String(req.headers['content-range'] || '');
        const m = rangeHeader.match(/bytes \d+-(\d+)\/(\d+)/);
        const end = m ? Number(m[1]) : 0;
        const total = m ? Number(m[2]) : 0;

        if (end + 1 < total) {
          res.statusCode = 308;
          res.setHeader('Range', `bytes=0-${end}`);
          res.end();
          return;
        }

        const fullBuf = Buffer.concat(sess.chunks);
        const fileId = `uploaded_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const created: FakeDriveFile = {
          id: fileId,
          name: sess.name,
          mimeType: sess.mimeType,
          parents: sess.parents,
          size: String(fullBuf.length),
          createdTime: new Date().toISOString(),
          modifiedTime: new Date().toISOString(),
          trashed: false,
          content: fullBuf,
        };
        driveFiles.set(fileId, created);
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(created));
        return;
      }

      // Changes start token
      if (req.method === 'GET' && url.pathname === '/drive/v3/changes/startPageToken') {
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ startPageToken: 'token-1' }));
        return;
      }

      // File list / create folder
      if (url.pathname === '/drive/v3/files') {
        if (req.method === 'POST') {
          const meta = JSON.parse(bodyBuf.toString('utf8'));
          const id = `folder_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
          const f: FakeDriveFile = {
            id,
            name: meta.name,
            mimeType: meta.mimeType,
            parents: meta.parents || ['lms-root-folder'],
            size: '0',
            createdTime: new Date().toISOString(),
            modifiedTime: new Date().toISOString(),
            trashed: false,
          };
          driveFiles.set(id, f);
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(f));
          return;
        }

        const q = url.searchParams.get('q') || '';
        const parentMatch = q.match(/'([^']+)' in parents/);
        const parentId = parentMatch ? parentMatch[1] : '';
        const onlyFolders = q.includes('vnd.google-apps.folder');

        const matched = Array.from(driveFiles.values()).filter((f) => {
          if (f.trashed) return false;
          if (parentId && !f.parents.includes(parentId)) return false;
          if (onlyFolders && f.mimeType !== 'application/vnd.google-apps.folder') return false;
          return true;
        });

        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ files: matched }));
        return;
      }

      // Single file metadata or alt=media stream (with HTTP Range!)
      if (url.pathname.startsWith('/drive/v3/files/')) {
        const fileId = decodeURIComponent(url.pathname.split('/').pop()!);
        const file = driveFiles.get(fileId);
        if (!file || file.trashed) {
          res.statusCode = 404;
          res.end('Not found');
          return;
        }

        if (req.method === 'PATCH') {
          const patch = JSON.parse(bodyBuf.toString('utf8'));
          Object.assign(file, patch);
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(file));
          return;
        }

        if (url.searchParams.get('alt') === 'media') {
          const buf = file.content || Buffer.alloc(0);
          const range = req.headers.range;
          if (range) {
            const match = range.match(/bytes=(\d+)-(\d*)/);
            const start = match ? Number(match[1]) : 0;
            const end = match && match[2] ? Math.min(Number(match[2]), buf.length - 1) : buf.length - 1;
            const slice = buf.subarray(start, end + 1);
            res.statusCode = 206;
            res.setHeader('Content-Type', file.mimeType);
            res.setHeader('Content-Range', `bytes ${start}-${end}/${buf.length}`);
            res.setHeader('Content-Length', String(slice.length));
            res.setHeader('Accept-Ranges', 'bytes');
            res.end(slice);
            return;
          }
          res.statusCode = 200;
          res.setHeader('Content-Type', file.mimeType);
          res.setHeader('Content-Length', String(buf.length));
          res.end(buf);
          return;
        }

        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(file));
        return;
      }

      res.statusCode = 404;
      res.end('Unhandled mock Drive endpoint');
    });

    driveServer.listen(0, '127.0.0.1', () => {
      const addr = driveServer.address() as { port: number };
      drivePort = addr.port;
      process.env.DRIVE_API_BASE_URL = `http://127.0.0.1:${drivePort}`;
      resolve(drivePort);
    });
  });
}

async function createEmulatorUserAndToken(email: string, password: string, emailVerified: boolean) {
  const { adminAuth } = await import('../../src/config/firebase.ts');
  const user = await adminAuth.createUser({ email, password, emailVerified, displayName: email.split('@')[0] });
  const signInRes = await fetch(
    `http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake-api-key`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    }
  );
  const data = (await signInRes.json()) as { idToken: string };
  return { uid: user.uid, idToken: data.idToken };
}

before(async () => {
  // Clear Firestore and Auth emulators so test runs are isolated and repeatable
  await fetch(
    'http://127.0.0.1:8080/emulator/v1/projects/genz-school-lms-demo/databases/(default)/documents',
    { method: 'DELETE' }
  );
  await fetch(
    'http://127.0.0.1:9099/emulator/v1/projects/genz-school-lms-demo/accounts',
    { method: 'DELETE' }
  );
  await startDriveProtocolServer();
  const { createApiApp } = await import('../../src/app.ts');
  const app = createApiApp();
  await new Promise<void>((resolve) => {
    apiServer = app.listen(0, '127.0.0.1', () => {
      const addr = apiServer.address() as { port: number };
      apiBaseUrl = `http://127.0.0.1:${addr.port}/api`;
      resolve();
    });
  });
});

after(async () => {
  apiServer?.close();
  driveServer?.close();
});

test('End-to-end LMS workflow: Auth, RBAC, Drive Sync, Resumable Upload, Range Video Streaming, Content & Scheduled Publishing', async () => {
  const { db } = await import('../../src/config/firebase.ts');
  const { runScheduledPublishing } = await import('../../src/services/publishing.ts');

  // 1. Bootstrap Owner
  const owner = await createEmulatorUserAndToken('owner@genzschool.edu', 'Pass1234!', true);
  const ownerBoot = await fetch(`${apiBaseUrl}/auth/bootstrap`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${owner.idToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ displayName: 'School Owner' }),
  });
  assert.equal(ownerBoot.status, 201);
  const ownerData = (await ownerBoot.json()) as { profile: { role: string; status: string } };
  assert.equal(ownerData.profile.role, 'owner');
  assert.equal(ownerData.profile.status, 'active');

  // 2. Uninvited user cannot gain protected access (lands in pending_approval)
  const uninvited = await createEmulatorUserAndToken('stranger@example.com', 'Pass1234!', true);
  const uninvBoot = await fetch(`${apiBaseUrl}/auth/bootstrap`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${uninvited.idToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
  assert.equal(uninvBoot.status, 201);
  const uninvProfile = (await uninvBoot.json()) as { profile: { status: string } };
  assert.equal(uninvProfile.profile.status, 'pending_approval');

  const uninvAnalytics = await fetch(`${apiBaseUrl}/admin/analytics`, {
    headers: { Authorization: `Bearer ${uninvited.idToken}` },
  });
  assert.equal(uninvAnalytics.status, 403);

  // 3. Owner invites a Learner, Learner registers & activates
  const inviteRes = await fetch(`${apiBaseUrl}/users/invite`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${owner.idToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'student@genzschool.edu', role: 'learner' }),
  });
  assert.equal(inviteRes.status, 201);
  const { inviteToken } = (await inviteRes.json()) as { inviteToken: string };

  const learner = await createEmulatorUserAndToken('student@genzschool.edu', 'Pass1234!', true);
  const learnerBoot = await fetch(`${apiBaseUrl}/auth/bootstrap`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${learner.idToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ inviteToken }),
  });
  assert.equal(learnerBoot.status, 201);
  const learnerBootData = (await learnerBoot.json()) as { profile: { role: string; status: string } };
  assert.equal(learnerBootData.profile.role, 'learner');
  assert.equal(learnerBootData.profile.status, 'active');

  // Learner cannot call admin endpoints or upload endpoints
  const learnerAdminCall = await fetch(`${apiBaseUrl}/users`, {
    headers: { Authorization: `Bearer ${learner.idToken}` },
  });
  assert.equal(learnerAdminCall.status, 403);

  // 4. Mark Drive connected and configure root folder + recommended subfolders + sync direct Drive files
  await db.doc('integrations/google_drive').set({
    id: 'google_drive',
    connected: true,
    connectionState: 'connected',
    connectedEmail: 'drive@genzschool.edu',
    recursiveSyncEnabled: true,
    oauthScope: 'https://www.googleapis.com/auth/drive',
    updatedAt: new Date().toISOString(),
  });

  const setRootRes = await fetch(`${apiBaseUrl}/drive/root-folder`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${owner.idToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ rootFolderId: 'lms-root-folder', recursiveSyncEnabled: true }),
  });
  assert.equal(setRootRes.status, 200);

  const recRes = await fetch(`${apiBaseUrl}/drive/create-recommended-folders`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${owner.idToken}`, 'Content-Type': 'application/json' },
  });
  assert.equal(recRes.status, 200);
  const recJson = (await recRes.json()) as { created: string[] };
  assert.ok(recJson.created.length > 5);

  const syncRes = await fetch(`${apiBaseUrl}/drive/sync`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${owner.idToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ fullRescan: true }),
  });
  assert.equal(syncRes.status, 200);
  const syncJson = (await syncRes.json()) as { summary: { discovered: number; added: number } };
  assert.equal(syncJson.summary.discovered, 1);
  assert.equal(syncJson.summary.added, 1);

  // Verify direct Drive file was indexed into Firestore and preserve custom metadata across re-sync
  await fetch(`${apiBaseUrl}/media/direct-video-1`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${owner.idToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ description: 'Manually curated AI lecture', tags: ['ai', 'intro'] }),
  });
  await fetch(`${apiBaseUrl}/drive/sync`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${owner.idToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ fullRescan: true }),
  });
  const mediaDoc = await db.collection('media').doc('direct-video-1').get();
  assert.equal(mediaDoc.data()?.description, 'Manually curated AI lecture');

  // 5. Two-way Resumable Chunked Upload through LMS -> Drive -> Firestore
  const payloadBytes = Buffer.from('ChunkOneContent--ChunkTwoContent!');
  const initUploadRes = await fetch(`${apiBaseUrl}/uploads/init`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${owner.idToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fileName: 'AI_Lesson_Uploaded.mp4',
      mimeType: 'video/mp4',
      sizeBytes: payloadBytes.length,
      destinationFolderId: 'lms-root-folder',
      destinationFolderPath: '/',
      description: 'Uploaded via LMS',
      tags: ['uploaded'],
    }),
  });
  assert.equal(initUploadRes.status, 201);
  const { job } = (await initUploadRes.json()) as { job: { id: string } };

  // Chunk 1 (bytes 0-15) -> 308 intermediate
  const chunk1Res = await fetch(`${apiBaseUrl}/uploads/${job.id}/chunk`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${owner.idToken}`,
      'Content-Type': 'video/mp4',
      'Content-Range': `bytes 0-15/${payloadBytes.length}`,
    },
    body: payloadBytes.subarray(0, 16),
  });
  assert.equal(chunk1Res.status, 200);
  const c1Json = (await chunk1Res.json()) as { completed: boolean };
  assert.equal(c1Json.completed, false);

  // Chunk 2 (bytes 16-end) -> completed & indexed
  const chunk2Res = await fetch(`${apiBaseUrl}/uploads/${job.id}/chunk`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${owner.idToken}`,
      'Content-Type': 'video/mp4',
      'Content-Range': `bytes 16-${payloadBytes.length - 1}/${payloadBytes.length}`,
    },
    body: payloadBytes.subarray(16),
  });
  assert.equal(chunk2Res.status, 200);
  const c2Json = (await chunk2Res.json()) as { completed: boolean; media: { id: string } };
  assert.equal(c2Json.completed, true);
  const uploadedMediaId = c2Json.media.id;

  // Duplicate upload rejected
  const dupRes = await fetch(`${apiBaseUrl}/uploads/init`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${owner.idToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fileName: 'AI_Lesson_Uploaded.mp4',
      mimeType: 'video/mp4',
      sizeBytes: payloadBytes.length,
      destinationFolderId: 'lms-root-folder',
    }),
  });
  assert.equal(dupRes.status, 409);

  // 6. Protected Media Ticket & HTTP Range Seeking Video Streaming
  const ticketRes = await fetch(`${apiBaseUrl}/media/${uploadedMediaId}/ticket`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${learner.idToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode: 'stream' }),
  });
  assert.equal(ticketRes.status, 200);
  const { streamUrl } = (await ticketRes.json()) as { streamUrl: string };

  const streamFullUrl = `${apiBaseUrl.replace('/api', '')}${streamUrl}`;
  const rangeStreamRes = await fetch(streamFullUrl, {
    headers: { Range: 'bytes=5-14' },
  });
  assert.equal(rangeStreamRes.status, 206);
  assert.equal(rangeStreamRes.headers.get('content-range'), `bytes 5-14/${payloadBytes.length}`);
  const streamedSlice = Buffer.from(await rangeStreamRes.arrayBuffer());
  assert.equal(streamedSlice.toString('utf8'), payloadBytes.subarray(5, 15).toString('utf8'));

  // Unauthenticated stream request without ticket must fail
  const unauthStream = await fetch(`${apiBaseUrl}/media/${uploadedMediaId}/stream`);
  assert.equal(unauthStream.status, 401);

  // Suspending learner immediately blocks existing playback ticket!
  await fetch(`${apiBaseUrl}/users/${learner.uid}/status`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${owner.idToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'suspended' }),
  });
  const suspendedStream = await fetch(streamFullUrl);
  assert.equal(suspendedStream.status, 403);

  // 7. Learning Node Creation, Relationship Linking, and Scheduled Publishing
  const node1Res = await fetch(`${apiBaseUrl}/content/nodes`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${owner.idToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: 'Introduction to Artificial Intelligence',
      shortDescription: 'Core concepts of AI and intelligent agents.',
      fullDescription: 'Full lesson covering search, ML, and neural architectures.',
      contentType: 'video',
      categoryId: 'ai',
      tags: ['ai', 'ml'],
      difficulty: 'beginner',
      primaryVideoMediaId: uploadedMediaId,
      associatedMediaIds: [uploadedMediaId],
      status: 'published',
      estimatedMinutes: 25,
    }),
  });
  assert.equal(node1Res.status, 201);
  const { node: node1 } = (await node1Res.json()) as { node: { id: string } };

  const pastScheduledIso = new Date(Date.now() - 60_000).toISOString();
  const node2Res = await fetch(`${apiBaseUrl}/content/nodes`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${owner.idToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: 'Machine Learning Foundations',
      shortDescription: 'Supervised and unsupervised learning.',
      fullDescription: 'Detailed guide to ML pipelines.',
      contentType: 'topic',
      categoryId: 'ai',
      tags: ['ml'],
      difficulty: 'intermediate',
      status: 'scheduled',
      scheduledPublishAt: pastScheduledIso,
      estimatedMinutes: 35,
    }),
  });
  assert.equal(node2Res.status, 201);
  const { node: node2 } = (await node2Res.json()) as { node: { id: string; status: string } };
  assert.equal(node2.status, 'scheduled');

  const relRes = await fetch(`${apiBaseUrl}/content/relationships`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${owner.idToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sourceNodeId: node1.id,
      targetNodeId: node2.id,
      relationshipType: 'prerequisite_of',
    }),
  });
  assert.equal(relRes.status, 201);

  const pubCounts = await runScheduledPublishing();
  assert.equal(pubCounts.publishedNodes, 1);

  const publishedNode2Snap = await db.collection('nodes').doc(node2.id).get();
  assert.equal(publishedNode2Snap.data()?.status, 'published');

  // 8. Deleted Drive file detection during sync
  driveFiles.get('direct-video-1')!.trashed = true;
  const syncAfterDel = await fetch(`${apiBaseUrl}/drive/sync`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${owner.idToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ fullRescan: true }),
  });
  assert.equal(syncAfterDel.status, 200);
  const deletedMediaDoc = await db.collection('media').doc('direct-video-1').get();
  assert.equal(deletedMediaDoc.data()?.status, 'unavailable');
});
