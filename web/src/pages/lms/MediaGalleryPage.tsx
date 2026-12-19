import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronRight,
  Download,
  Folder,
  FolderKanban,
  Grid3X3,
  List,
  RefreshCw,
  Search,
} from 'lucide-react';
import { MediaItem } from '@genz-lms/shared';
import { useAuth } from '../../contexts/AuthContext';
import { useSettings } from '../../contexts/SettingsContext';
import { useToast } from '../../contexts/ToastContext';
import {
  buildBreadcrumbsForPath,
  findFolderNodeByPath,
  flattenFolderPaths,
  useDriveFolderTree,
} from '../../hooks/useDriveFolderTree';
import { useCategories, useMediaLibrary, usePublishedNodes } from '../../hooks/useLmsData';
import { apiRequest, getSecureMediaUrl } from '../../lib/api';
import { formatBytes, formatDate } from '../../lib/format';
import {
  MediaTypeIcon,
  SecureDocumentViewer,
  SecureThumbnail,
  SecureVideoPlayer,
} from '../../components/media/SecureMedia';
import { ScrollReveal } from '../../components/effects/ScrollReveal';
import { Badge, Button, Card, EmptyState, Modal, PageHeader } from '../../components/ui/Primitives';

export function MediaGalleryPage() {
  const { can } = useAuth();
  const { siteContent } = useSettings();
  const { pushToast } = useToast();
  const copy = siteContent.pages.gallery;
  const { media, loading } = useMediaLibrary(false);
  const { folderTree, loading: foldersLoading, refresh: refreshFolders } = useDriveFolderTree();
  const { nodes } = usePublishedNodes(false);
  const categories = useCategories();

  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [folderFilter, setFolderFilter] = useState('/');
  const [showAllFolders, setShowAllFolders] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [sortBy, setSortBy] = useState<'modified' | 'created' | 'name'>('modified');
  const [pageSize, setPageSize] = useState(18);
  const [selectedMedia, setSelectedMedia] = useState<MediaItem | null>(null);

  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);

  const folderPaths = useMemo(() => {
    const set = new Set<string>(flattenFolderPaths(folderTree));
    media.forEach((m) => {
      if (m.folderPath) set.add(m.folderPath);
    });
    return Array.from(set).sort();
  }, [media, folderTree]);

  const currentFolderNode = useMemo(
    () => findFolderNodeByPath(folderTree, folderFilter),
    [folderTree, folderFilter]
  );

  const visibleSubfolders = useMemo(() => {
    if (showAllFolders || search.trim()) return [];
    if (currentFolderNode?.children?.length) {
      return currentFolderNode.children;
    }
    return [];
  }, [currentFolderNode, showAllFolders, search]);

  const breadcrumbs = useMemo(
    () => buildBreadcrumbsForPath(folderFilter, folderTree?.name || 'LMS Root'),
    [folderFilter, folderTree?.name]
  );

  const normalizePath = (p?: string) => {
    if (!p || p === '/') return '/';
    const withSlash = p.startsWith('/') ? p : `/${p}`;
    return withSlash.replace(/\/+$/, '') || '/';
  };

  const countItemsInFolder = (fp: string, folderId?: string) => {
    const normFp = normalizePath(fp);
    return media.filter((m) => {
      if (folderId && m.driveFolderId === folderId) return true;
      const mp = normalizePath(m.folderPath);
      return mp === normFp || (normFp === '/' ? true : mp.startsWith(`${normFp}/`));
    }).length;
  };

  const handleSyncDrive = async () => {
    setSyncing(true);
    try {
      const res = await apiRequest<{
        summary: { discovered: number; added: number; updated: number; markedUnavailable: number };
      }>('/drive/sync', { method: 'POST', body: { fullRescan: true } });
      await refreshFolders();
      pushToast({
        type: 'success',
        title: 'Synced with Google Drive',
        description: `Found ${res.summary.discovered} files (+${res.summary.added} added, ${res.summary.updated} updated).`,
      });
    } catch (err: unknown) {
      pushToast({
        type: 'error',
        title: 'Sync failed',
        description: err instanceof Error ? err.message : 'Unable to sync Drive.',
      });
    } finally {
      setSyncing(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const normFilter = normalizePath(folderFilter);
    const list = media.filter((m) => {
      if (typeFilter !== 'all' && m.mediaType !== typeFilter) return false;
      if (categoryFilter !== 'all' && m.categoryId !== categoryFilter) return false;
      if (!showAllFolders && !q) {
        const matchesId = Boolean(currentFolderNode?.id && m.driveFolderId === currentFolderNode.id);
        const matchesPath = normalizePath(m.folderPath) === normFilter;
        if (!matchesId && !matchesPath) return false;
      }
      if (q) {
        const hay = `${m.fileName} ${m.description} ${m.folderPath} ${m.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      if (sortBy === 'name') return a.fileName.localeCompare(b.fileName);
      if (sortBy === 'created') return b.createdAt.localeCompare(a.createdAt);
      return (b.driveModifiedTime || b.updatedAt).localeCompare(a.driveModifiedTime || a.updatedAt);
    });
  }, [media, typeFilter, categoryFilter, folderFilter, currentFolderNode?.id, showAllFolders, search, sortBy]);

  const visibleItems = filtered.slice(0, pageSize);

  const handleDownload = async (item: MediaItem) => {
    const url = await getSecureMediaUrl(item.id, 'download');
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={copy.eyebrow}
        title={copy.title}
        description={copy.description}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => refreshFolders()}
              loading={foldersLoading}
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh Folders
            </Button>
            {can('media:sync') && (
              <Button size="sm" variant="cyan" onClick={handleSyncDrive} loading={syncing}>
                <RefreshCw className="h-3.5 w-3.5" /> Sync from Drive
              </Button>
            )}
            <div className="flex items-center rounded-xl border border-white/15 bg-[#080c1f]/80 p-1">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`rounded-lg p-1.5 cursor-pointer ${
                  viewMode === 'grid' ? 'bg-[#1CB5FF]/20 text-[#1CB5FF]' : 'text-[#F1EEF8]/60 hover:text-white'
                }`}
                aria-label="Grid view"
              >
                <Grid3X3 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`rounded-lg p-1.5 cursor-pointer ${
                  viewMode === 'list' ? 'bg-[#1CB5FF]/20 text-[#1CB5FF]' : 'text-[#F1EEF8]/60 hover:text-white'
                }`}
                aria-label="List view"
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>
        }
      />

      <Card className="space-y-3 p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A98BFF]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={copy.searchPlaceholder || 'Search files, descriptions, tags...'}
              className="gz-input w-full rounded-xl py-2 pl-9 pr-3 text-xs"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="gz-input rounded-xl px-3 py-2 text-xs"
          >
            <option value="all">All File Types</option>
            <option value="video">Videos</option>
            <option value="image">Images</option>
            <option value="pdf">PDF Documents</option>
            <option value="presentation">Presentations</option>
            <option value="document">Word / Text Docs</option>
            <option value="spreadsheet">Spreadsheets</option>
            <option value="audio">Audio</option>
          </select>

          <select
            value={showAllFolders ? '__ALL__' : folderFilter}
            onChange={(e) => {
              if (e.target.value === '__ALL__') {
                setShowAllFolders(true);
              } else {
                setShowAllFolders(false);
                setFolderFilter(e.target.value);
              }
            }}
            className="gz-input rounded-xl px-3 py-2 text-xs"
          >
            <option value="__ALL__">All Files (Flatten Folders)</option>
            {folderPaths.map((fp) => (
              <option key={fp} value={fp}>
                {fp}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'modified' | 'created' | 'name')}
            className="gz-input rounded-xl px-3 py-2 text-xs"
          >
            <option value="modified">Sort: Last Modified</option>
            <option value="created">Sort: Upload Date</option>
            <option value="name">Sort: File Name</option>
          </select>
        </div>

        {categories.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className={`rounded-full px-3 py-1 text-xs font-medium cursor-pointer transition ${
                categoryFilter === 'all'
                  ? 'gz-cyan-cta'
                  : 'border border-white/15 bg-white/[0.05] text-[#F1EEF8]/75 hover:bg-white/[0.1]'
              }`}
            >
              All Categories
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategoryFilter(c.id)}
                className={`rounded-full px-3 py-1 text-xs font-medium cursor-pointer transition ${
                  categoryFilter === c.id
                    ? 'bg-[#7B42F6] text-white shadow-[0_0_16px_rgba(123,66,246,0.5)]'
                    : 'border border-white/15 bg-white/[0.05] text-[#F1EEF8]/75 hover:bg-white/[0.1]'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
        )}
      </Card>

      {/* Live Drive Folder Navigation */}
      {!showAllFolders && !search.trim() && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <nav className="flex flex-wrap items-center gap-1 text-xs" aria-label="Folder breadcrumbs">
              {breadcrumbs.map((crumb, idx) => (
                <React.Fragment key={crumb.path}>
                  {idx > 0 && <ChevronRight className="h-3.5 w-3.5 text-[#F1EEF8]/40" />}
                  <button
                    type="button"
                    onClick={() => setFolderFilter(crumb.path)}
                    className={`rounded-lg px-2 py-1 font-medium transition cursor-pointer ${
                      idx === breadcrumbs.length - 1
                        ? 'bg-[#1CB5FF]/15 text-[#1CB5FF]'
                        : 'text-[#F1EEF8]/70 hover:bg-white/[0.06] hover:text-white'
                    }`}
                  >
                    {crumb.name}
                  </button>
                </React.Fragment>
              ))}
            </nav>
            <button
              type="button"
              onClick={() => setShowAllFolders(true)}
              className="text-[11px] font-medium text-[#A98BFF] hover:underline cursor-pointer"
            >
              Show all files flat
            </button>
          </div>

          {visibleSubfolders.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {visibleSubfolders.map((sub) => {
                const count = countItemsInFolder(sub.path, sub.id);
                const subCount = sub.children?.length || 0;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setFolderFilter(sub.path)}
                    className="gz-glow-card flex items-center gap-3 rounded-2xl p-4 text-left transition hover:border-[#1CB5FF]/45 hover:bg-white/[0.07] cursor-pointer"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-500/15 text-amber-300">
                      <Folder className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-display text-sm font-bold text-[#F8F7FB]">
                        {sub.name}
                      </p>
                      <p className="text-[11px] text-[#F1EEF8]/55">
                        {subCount > 0 ? `${subCount} folder${subCount === 1 ? '' : 's'} • ` : ''}
                        {count} file{count === 1 ? '' : 's'}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="gz-glow-card h-56 animate-pulse rounded-2xl" />
          ))}
        </div>
      ) : visibleItems.length === 0 ? (
        visibleSubfolders.length === 0 ? (
          <EmptyState
            icon={<FolderKanban className="h-6 w-6" />}
            title={copy.emptyTitle || 'No media items in this folder'}
            description={
              copy.emptyDescription ||
              'Upload files to this folder or click Sync from Drive to pull updates made directly in Google Drive.'
            }
          />
        ) : (
          <p className="rounded-xl border border-dashed border-white/10 p-4 text-center text-xs text-[#F1EEF8]/50">
            No files directly in this folder — open any subfolder above to view its content.
          </p>
        )
      ) : viewMode === 'grid' ? (
        <ScrollReveal initialVisible>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visibleItems.map((item) => (
              <div
                key={item.id}
                onClick={() => setSelectedMedia(item)}
                className="gz-glow-card gz-collage-tile gz-anim-lift gz-anim-sweep cursor-pointer overflow-hidden rounded-2xl"
              >
                <SecureThumbnail media={item} className="h-40 w-full object-cover" />
                <div className="p-4">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="primary">{item.mediaType}</Badge>
                    <span className="font-mono text-[11px] text-[#1CB5FF]">
                      {formatBytes(item.sizeBytes)}
                    </span>
                  </div>
                  <h3 className="mt-2 truncate font-display text-sm font-bold text-[#F8F7FB]">
                    {item.fileName}
                  </h3>
                  <p className="mt-1 flex items-center gap-1 truncate font-mono text-[11px] text-[#F1EEF8]/55">
                    <Folder className="h-3 w-3 shrink-0 text-[#A98BFF]" /> {item.folderPath}
                  </p>
                  {item.description && (
                    <p className="mt-1.5 line-clamp-2 text-xs text-[#F1EEF8]/70">{item.description}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </ScrollReveal>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 bg-white/[0.04] text-[#A98BFF]">
              <tr>
                <th className="px-4 py-3 font-semibold">File Name</th>
                <th className="px-4 py-3 font-semibold">Type</th>
                <th className="px-4 py-3 font-semibold">Folder</th>
                <th className="px-4 py-3 font-semibold">Size</th>
                <th className="px-4 py-3 font-semibold">Modified</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {visibleItems.map((item) => (
                <tr key={item.id} className="hover:bg-white/[0.04]">
                  <td className="px-4 py-3 font-medium text-[#F8F7FB]">
                    <button
                      type="button"
                      onClick={() => setSelectedMedia(item)}
                      className="flex items-center gap-2 text-left hover:text-[#1CB5FF] cursor-pointer"
                    >
                      <MediaTypeIcon type={item.mediaType} className="h-4 w-4 text-[#A98BFF]" />
                      <span>{item.fileName}</span>
                    </button>
                  </td>
                  <td className="px-4 py-3 capitalize text-[#F1EEF8]/80">{item.mediaType}</td>
                  <td className="px-4 py-3 font-mono text-[11px] text-[#F1EEF8]/55">
                    {item.folderPath}
                  </td>
                  <td className="px-4 py-3 font-mono text-[#1CB5FF]">{formatBytes(item.sizeBytes)}</td>
                  <td className="px-4 py-3 text-[#F1EEF8]/60">
                    {formatDate(item.driveModifiedTime || item.updatedAt)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button size="sm" variant="ghost" onClick={() => setSelectedMedia(item)}>
                      Preview
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {filtered.length > visibleItems.length && (
        <div className="flex justify-center">
          <Button variant="outline" onClick={() => setPageSize((p) => p + 18)}>
            Load more ({filtered.length - visibleItems.length} remaining)
          </Button>
        </div>
      )}

      <Modal
        open={Boolean(selectedMedia)}
        onClose={() => setSelectedMedia(null)}
        title={selectedMedia?.fileName || 'Media Preview'}
        maxWidth="max-w-4xl"
      >
        {selectedMedia && (
          <div className="space-y-5">
            {selectedMedia.mediaType === 'video' ? (
              <SecureVideoPlayer media={selectedMedia} />
            ) : (
              <SecureDocumentViewer media={selectedMedia} />
            )}

            <div className="grid gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-4 text-xs sm:grid-cols-2">
              <div>
                <span className="text-[#F1EEF8]/55">Folder Path:</span>{' '}
                <span className="font-mono font-medium text-[#F8F7FB]">{selectedMedia.folderPath}</span>
              </div>
              <div>
                <span className="text-[#F1EEF8]/55">Size:</span>{' '}
                <span className="font-mono font-medium text-[#1CB5FF]">
                  {formatBytes(selectedMedia.sizeBytes)}
                </span>
              </div>
              <div>
                <span className="text-[#F1EEF8]/55">Uploaded:</span>{' '}
                <span className="font-medium text-[#F8F7FB]">{formatDate(selectedMedia.createdAt)}</span>
              </div>
              <div>
                <span className="text-[#F1EEF8]/55">Uploaded By:</span>{' '}
                <span className="font-medium text-[#F8F7FB]">
                  {selectedMedia.uploadedByName || 'Drive Sync'}
                </span>
              </div>
              {selectedMedia.description && (
                <div className="sm:col-span-2">
                  <span className="text-[#F1EEF8]/55">Description:</span>{' '}
                  <p className="mt-1 text-[#F8F7FB]/85">{selectedMedia.description}</p>
                </div>
              )}
              {selectedMedia.associatedNodeIds.length > 0 && (
                <div className="sm:col-span-2">
                  <span className="text-[#F1EEF8]/55">Associated Learning Topics:</span>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {selectedMedia.associatedNodeIds.map((nid) => (
                      <Link
                        key={nid}
                        to={`/node/${nid}`}
                        onClick={() => setSelectedMedia(null)}
                        className="rounded-lg border border-[#1CB5FF]/35 bg-[#1CB5FF]/15 px-2.5 py-1 font-medium text-[#1CB5FF] hover:bg-[#1CB5FF]/25"
                      >
                        {nodeMap.get(nid)?.title || nid}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end">
              <Button variant="outline" onClick={() => handleDownload(selectedMedia)}>
                <Download className="h-4 w-4" /> Secure Download
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
