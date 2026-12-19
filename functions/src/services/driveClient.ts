import { DriveFolderNode, RECOMMENDED_DRIVE_STRUCTURE } from '@genz-lms/shared';
import { getEnvConfig } from '../config/env';
import { HttpError } from './auth';
import { getDriveAccessToken } from './driveOAuth';

export interface DriveApiFile {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  parents?: string[];
  createdTime?: string;
  modifiedTime?: string;
  trashed?: boolean;
  md5Checksum?: string;
  thumbnailLink?: string;
  hasThumbnail?: boolean;
  videoMediaMetadata?: {
    durationMillis?: string;
  };
}

export interface DiscoveredDriveFile {
  file: DriveApiFile;
  folderId: string;
  folderPath: string;
}

const FOLDER_MIME = 'application/vnd.google-apps.folder';

async function driveJsonFetch<T>(pathAndQuery: string, init?: RequestInit): Promise<T> {
  const { driveApiBaseUrl } = getEnvConfig();
  const token = await getDriveAccessToken();
  const url = `${driveApiBaseUrl}${pathAndQuery}`;

  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });

  if (!res.ok) {
    const bodyText = await res.text().catch(() => '');
    if (res.status === 404) {
      throw new HttpError(404, 'DRIVE_FILE_NOT_FOUND', 'Requested Google Drive file or folder was not found.');
    }
    if (res.status === 401 || res.status === 403) {
      throw new HttpError(503, 'DRIVE_PERMISSION_ERROR', `Google Drive access denied (${res.status}): ${bodyText}`);
    }
    throw new HttpError(502, 'DRIVE_API_ERROR', `Google Drive API error (${res.status}): ${bodyText}`);
  }

  return (await res.json()) as T;
}

export async function getDriveFileMetadata(fileId: string): Promise<DriveApiFile> {
  const fields =
    'id,name,mimeType,size,parents,createdTime,modifiedTime,trashed,md5Checksum,thumbnailLink,hasThumbnail,videoMediaMetadata';
  return driveJsonFetch<DriveApiFile>(
    `/drive/v3/files/${encodeURIComponent(fileId)}?fields=${encodeURIComponent(fields)}&supportsAllDrives=true`
  );
}

export async function listDriveFolders(parentId = 'root'): Promise<DriveApiFile[]> {
  const q = `'${parentId.replace(/'/g, "\\'")}' in parents and mimeType = '${FOLDER_MIME}' and trashed = false`;
  const files: DriveApiFile[] = [];
  let pageToken: string | undefined;

  do {
    const params = new URLSearchParams({
      q,
      fields: 'nextPageToken,files(id,name,mimeType,parents,modifiedTime)',
      pageSize: '200',
      orderBy: 'name',
      supportsAllDrives: 'true',
      includeItemsFromAllDrives: 'true',
    });
    if (pageToken) params.set('pageToken', pageToken);

    const data = await driveJsonFetch<{ nextPageToken?: string; files?: DriveApiFile[] }>(
      `/drive/v3/files?${params.toString()}`
    );
    files.push(...(data.files || []));
    pageToken = data.nextPageToken;
  } while (pageToken);

  return files;
}

export async function createDriveFolder(name: string, parentId: string): Promise<DriveApiFile> {
  return driveJsonFetch<DriveApiFile>('/drive/v3/files?supportsAllDrives=true&fields=id,name,mimeType,parents', {
    method: 'POST',
    body: JSON.stringify({
      name,
      mimeType: FOLDER_MIME,
      parents: [parentId],
    }),
  });
}

export async function ensureRecommendedDriveFolders(
  rootFolderId: string
): Promise<{ created: string[]; existing: string[]; folderTree: DriveFolderNode }> {
  const created: string[] = [];
  const existing: string[] = [];

  const rootMeta = await getDriveFileMetadata(rootFolderId);

  // Build unique folder paths grouped by depth so we list each parent once and create siblings in parallel.
  const allPathsSet = new Set<string>();
  for (const relPath of RECOMMENDED_DRIVE_STRUCTURE.children || []) {
    const segments = relPath.split('/').filter(Boolean);
    let current = '';
    for (const seg of segments) {
      current = current ? `${current}/${seg}` : seg;
      allPathsSet.add(current);
    }
  }

  const byDepth = new Map<number, string[]>();
  for (const p of allPathsSet) {
    const depth = p.split('/').length;
    const list = byDepth.get(depth) || [];
    list.push(p);
    byDepth.set(depth, list);
  }

  const pathToId = new Map<string, string>();
  pathToId.set('', rootFolderId);

  const childrenCache = new Map<string, DriveApiFile[]>();
  async function getCachedChildren(parentId: string): Promise<DriveApiFile[]> {
    const cached = childrenCache.get(parentId);
    if (cached) return cached;
    const list = await listDriveFolders(parentId);
    childrenCache.set(parentId, list);
    return list;
  }

  const maxDepth = Math.max(0, ...Array.from(byDepth.keys()));
  for (let depth = 1; depth <= maxDepth; depth++) {
    const pathsAtDepth = byDepth.get(depth) || [];
    // Group by parent path so each parent's children are listed only once
    const uniqueParentIds = Array.from(
      new Set(
        pathsAtDepth.map((p) => {
          const parentPath = p.split('/').slice(0, -1).join('/');
          return pathToId.get(parentPath)!;
        })
      )
    );
    await Promise.all(uniqueParentIds.map((pid) => getCachedChildren(pid)));

    await Promise.all(
      pathsAtDepth.map(async (relPath) => {
        const parts = relPath.split('/');
        const folderName = parts[parts.length - 1];
        const parentPath = parts.slice(0, -1).join('/');
        const parentId = pathToId.get(parentPath)!;
        const siblings = childrenCache.get(parentId) || [];
        const match = siblings.find((f) => f.name.toLowerCase() === folderName.toLowerCase());
        if (match) {
          existing.push(relPath);
          pathToId.set(relPath, match.id);
        } else {
          const createdFolder = await createDriveFolder(folderName, parentId);
          created.push(relPath);
          pathToId.set(relPath, createdFolder.id);
          siblings.push(createdFolder);
        }
      })
    );
  }

  const folderTree = await buildDriveFolderTree(rootFolderId, rootMeta.name, '/');
  return { created, existing, folderTree };
}

export async function ensureDefaultRootAndTopFolders(): Promise<{
  rootFolderId: string;
  rootFolderName: string;
  createdFolders: string[];
}> {
  const rootName = RECOMMENDED_DRIVE_STRUCTURE.name;
  const myDriveFolders = await listDriveFolders('root');
  let rootFolder = myDriveFolders.find((f) => f.name.toLowerCase() === rootName.toLowerCase());
  const createdFolders: string[] = [];

  if (!rootFolder) {
    rootFolder = await createDriveFolder(rootName, 'root');
    createdFolders.push(rootName);
  }

  // Extract unique top-level folders from RECOMMENDED_DRIVE_STRUCTURE (parallel for speed)
  const topLevelNames = Array.from(
    new Set(
      (RECOMMENDED_DRIVE_STRUCTURE.children || [])
        .map((p) => p.split('/')[0])
        .filter(Boolean)
    )
  );

  const existingChildren = await listDriveFolders(rootFolder.id);
  const existingSet = new Set(existingChildren.map((f) => f.name.toLowerCase()));

  const missingTop = topLevelNames.filter((name) => !existingSet.has(name.toLowerCase()));
  if (missingTop.length > 0) {
    await Promise.all(
      missingTop.map(async (name) => {
        await createDriveFolder(name, rootFolder!.id);
        createdFolders.push(name);
      })
    );
  }

  return {
    rootFolderId: rootFolder.id,
    rootFolderName: rootFolder.name,
    createdFolders,
  };
}

export async function buildDriveFolderTree(
  folderId: string,
  folderName: string,
  currentPath: string,
  depth = 0
): Promise<DriveFolderNode> {
  const node: DriveFolderNode = {
    id: folderId,
    name: folderName,
    path: currentPath,
    children: [],
  };

  if (depth >= 4) return node;

  const subfolders = await listDriveFolders(folderId);
  const childNodes = await Promise.all(
    subfolders.map(async (sub) => {
      const childPath = currentPath === '/' ? `/${sub.name}` : `${currentPath}/${sub.name}`;
      const childNode = await buildDriveFolderTree(sub.id, sub.name, childPath, depth + 1);
      childNode.parentId = folderId;
      return childNode;
    })
  );
  node.children = childNodes;
  return node;
}

export async function listFolderFilesRecursive(
  rootFolderId: string,
  recursive = true
): Promise<{
  files: DiscoveredDriveFile[];
  folderIds: Set<string>;
  folderPaths: Map<string, string>;
}> {
  const files: DiscoveredDriveFile[] = [];
  const folderIds = new Set<string>([rootFolderId]);
  const folderPaths = new Map<string, string>([[rootFolderId, '/']]);

  const queue: Array<{ folderId: string; path: string }> = [{ folderId: rootFolderId, path: '/' }];

  while (queue.length > 0) {
    const current = queue.shift()!;
    let pageToken: string | undefined;

    do {
      const q = `'${current.folderId.replace(/'/g, "\\'")}' in parents and trashed = false`;
      const params = new URLSearchParams({
        q,
        fields:
          'nextPageToken,files(id,name,mimeType,size,parents,createdTime,modifiedTime,trashed,md5Checksum,hasThumbnail,videoMediaMetadata)',
        pageSize: '200',
        supportsAllDrives: 'true',
        includeItemsFromAllDrives: 'true',
      });
      if (pageToken) params.set('pageToken', pageToken);

      const res = await driveJsonFetch<{ nextPageToken?: string; files?: DriveApiFile[] }>(
        `/drive/v3/files?${params.toString()}`
      );

      for (const item of res.files || []) {
        if (item.mimeType === FOLDER_MIME) {
          if (recursive && !folderIds.has(item.id)) {
            const subPath = current.path === '/' ? `/${item.name}` : `${current.path}/${item.name}`;
            folderIds.add(item.id);
            folderPaths.set(item.id, subPath);
            queue.push({ folderId: item.id, path: subPath });
          }
        } else {
          files.push({
            file: item,
            folderId: current.folderId,
            folderPath: current.path,
          });
        }
      }

      pageToken = res.nextPageToken;
    } while (pageToken);
  }

  return { files, folderIds, folderPaths };
}

export async function getDriveChangesStartToken(): Promise<string> {
  const data = await driveJsonFetch<{ startPageToken: string }>(
    '/drive/v3/changes/startPageToken?supportsAllDrives=true'
  );
  return data.startPageToken;
}

export async function listDriveChanges(pageToken: string): Promise<{
  changes: Array<{ fileId: string; removed?: boolean; file?: DriveApiFile }>;
  newStartPageToken?: string;
}> {
  const changes: Array<{ fileId: string; removed?: boolean; file?: DriveApiFile }> = [];
  let cursor: string | undefined = pageToken;
  let newStartPageToken: string | undefined;

  while (cursor) {
    const searchParams = new URLSearchParams({
      pageToken: cursor,
      fields:
        'nextPageToken,newStartPageToken,changes(fileId,removed,file(id,name,mimeType,size,parents,createdTime,modifiedTime,trashed,md5Checksum,hasThumbnail,videoMediaMetadata))',
      pageSize: '200',
      supportsAllDrives: 'true',
      includeItemsFromAllDrives: 'true',
    });

    const data: {
      nextPageToken?: string;
      newStartPageToken?: string;
      changes?: Array<{ fileId: string; removed?: boolean; file?: DriveApiFile }>;
    } = await driveJsonFetch(`/drive/v3/changes?${searchParams.toString()}`);

    changes.push(...(data.changes || []));
    cursor = data.nextPageToken;
    if (data.newStartPageToken) {
      newStartPageToken = data.newStartPageToken;
    }
  }

  return { changes, newStartPageToken };
}

export async function createResumableUploadSession(params: {
  fileName: string;
  mimeType: string;
  folderId: string;
  sizeBytes: number;
  description?: string;
}): Promise<string> {
  const { driveApiBaseUrl } = getEnvConfig();
  const token = await getDriveAccessToken();

  const res = await fetch(
    `${driveApiBaseUrl}/upload/drive/v3/files?uploadType=resumable&supportsAllDrives=true`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Type': params.mimeType,
        'X-Upload-Content-Length': String(params.sizeBytes),
      },
      body: JSON.stringify({
        name: params.fileName,
        parents: [params.folderId],
        description: params.description || '',
      }),
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new HttpError(
      502,
      'DRIVE_UPLOAD_INIT_FAILED',
      `Failed to initiate Google Drive resumable upload (${res.status}): ${errText}`
    );
  }

  const sessionUri = res.headers.get('location');
  if (!sessionUri) {
    throw new HttpError(502, 'DRIVE_MISSING_SESSION_URI', 'Drive did not return a resumable upload URI.');
  }
  return sessionUri;
}

export async function uploadChunkToDriveSession(params: {
  sessionUri: string;
  chunk: Buffer;
  startByte: number;
  endByte: number;
  totalBytes: number;
  mimeType: string;
}): Promise<{ completed: boolean; rangeEnd?: number; file?: DriveApiFile }> {
  const res = await fetch(params.sessionUri, {
    method: 'PUT',
    headers: {
      'Content-Type': params.mimeType,
      'Content-Length': String(params.chunk.length),
      'Content-Range': `bytes ${params.startByte}-${params.endByte}/${params.totalBytes}`,
    },
    body: new Uint8Array(params.chunk),
  });

  if (res.status === 308) {
    const rangeHeader = res.headers.get('range') || '';
    const match = rangeHeader.match(/bytes=0-(\d+)/);
    return {
      completed: false,
      rangeEnd: match ? Number(match[1]) : params.endByte,
    };
  }

  if (res.status === 200 || res.status === 201) {
    const file = (await res.json()) as DriveApiFile;
    return { completed: true, file };
  }

  const errText = await res.text().catch(() => '');
  throw new HttpError(
    502,
    'DRIVE_UPLOAD_CHUNK_FAILED',
    `Drive upload chunk failed (${res.status}): ${errText}`
  );
}

export async function fetchDriveMediaStream(
  fileId: string,
  rangeHeader?: string
): Promise<globalThis.Response> {
  const { driveApiBaseUrl } = getEnvConfig();
  const token = await getDriveAccessToken();

  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
  };
  if (rangeHeader) {
    headers.Range = rangeHeader;
  }

  const res = await fetch(
    `${driveApiBaseUrl}/drive/v3/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`,
    { method: 'GET', headers }
  );

  if (res.status === 404) {
    throw new HttpError(404, 'MEDIA_MISSING_IN_DRIVE', 'The underlying media file no longer exists in Google Drive.');
  }
  if (!res.ok && res.status !== 206) {
    const body = await res.text().catch(() => '');
    throw new HttpError(502, 'DRIVE_STREAM_ERROR', `Failed to stream media from Google Drive (${res.status}): ${body}`);
  }

  return res;
}

export async function fetchDriveThumbnail(fileId: string): Promise<{ buffer: Buffer; contentType: string } | null> {
  const meta = await getDriveFileMetadata(fileId);
  if (meta.mimeType.startsWith('image/')) {
    const imgRes = await fetchDriveMediaStream(fileId);
    const arrayBuf = await imgRes.arrayBuffer();
    return {
      buffer: Buffer.from(arrayBuf),
      contentType: imgRes.headers.get('content-type') || meta.mimeType,
    };
  }

  if (!meta.thumbnailLink) {
    return null;
  }

  const token = await getDriveAccessToken();
  const thumbRes = await fetch(meta.thumbnailLink, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!thumbRes.ok) return null;

  const arrayBuf = await thumbRes.arrayBuffer();
  return {
    buffer: Buffer.from(arrayBuf),
    contentType: thumbRes.headers.get('content-type') || 'image/jpeg',
  };
}

export async function trashDriveFile(fileId: string): Promise<void> {
  await driveJsonFetch<DriveApiFile>(
    `/drive/v3/files/${encodeURIComponent(fileId)}?supportsAllDrives=true`,
    {
      method: 'PATCH',
      body: JSON.stringify({ trashed: true }),
    }
  );
}
