import { useCallback, useEffect, useState } from 'react';
import { DriveFolderNode } from '@genz-lms/shared';
import { apiRequest } from '../lib/api';

export function useDriveFolderTree() {
  const [folderTree, setFolderTree] = useState<DriveFolderNode | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ folderTree: DriveFolderNode | null }>('/drive/folder-tree');
      setFolderTree(res.folderTree);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load Drive folders');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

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

export function buildBreadcrumbsForPath(path: string, rootName = 'LMS Root'): Array<{ path: string; name: string }> {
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
