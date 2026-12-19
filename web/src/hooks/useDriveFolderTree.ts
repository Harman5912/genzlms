import { useCallback, useEffect, useState } from 'react';
import { DriveFolderNode } from '@genz-lms/shared';
import { apiRequest } from '../lib/api';

const CACHE_TTL_MS = 60_000;
let cachedTree: DriveFolderNode | null | undefined = undefined;
let cacheExpiresAt = 0;
let inFlightFetch: Promise<DriveFolderNode | null> | null = null;

async function fetchFolderTree(force = false): Promise<DriveFolderNode | null> {
  if (!force && cachedTree !== undefined && cacheExpiresAt > Date.now()) {
    return cachedTree;
  }
  if (!force && inFlightFetch) {
    return inFlightFetch;
  }
  const req = apiRequest<{ folderTree: DriveFolderNode | null }>('/drive/folder-tree')
    .then((res) => {
      cachedTree = res.folderTree;
      cacheExpiresAt = Date.now() + CACHE_TTL_MS;
      return res.folderTree;
    })
    .finally(() => {
      inFlightFetch = null;
    });
  inFlightFetch = req;
  return req;
}

export function useDriveFolderTree() {
  const [folderTree, setFolderTree] = useState<DriveFolderNode | null>(
    cachedTree !== undefined ? cachedTree : null
  );
  const [loading, setLoading] = useState(cachedTree === undefined);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (force: boolean) => {
    setLoading(true);
    setError(null);
    try {
      const tree = await fetchFolderTree(force);
      setFolderTree(tree);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load Drive folders');
    } finally {
      setLoading(false);
    }
  }, []);

  const refresh = useCallback(() => load(true), [load]);

  useEffect(() => {
    if (cachedTree !== undefined && cacheExpiresAt > Date.now()) {
      setFolderTree(cachedTree);
      setLoading(false);
      return;
    }
    load(false);
  }, [load]);

  return { folderTree, loading, error, refresh };
}

export function findFolderNodeByPath(
  root: DriveFolderNode | null,
  targetPath: string
): DriveFolderNode | null {
  if (!root) return null;
  if (root.path === targetPath) return root;
  for (const child of root.children || []) {
    const found = findFolderNodeByPath(child, targetPath);
    if (found) return found;
  }
  return null;
}

export function flattenFolderPaths(root: DriveFolderNode | null): string[] {
  if (!root) return [];
  const result: string[] = [root.path];
  for (const child of root.children || []) {
    result.push(...flattenFolderPaths(child));
  }
  return result;
}

export function buildBreadcrumbsForPath(
  path: string,
  rootName = 'LMS Root'
): Array<{ path: string; name: string }> {
  const crumbs: Array<{ path: string; name: string }> = [{ path: '/', name: rootName }];
  if (!path || path === '/') return crumbs;
  const parts = path.split('/').filter(Boolean);
  let acc = '';
  for (const part of parts) {
    acc = `${acc}/${part}`;
    crumbs.push({ path: acc, name: part });
  }
  return crumbs;
}
