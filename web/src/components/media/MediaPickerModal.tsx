import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronRight,
  Folder,
  FolderOpen,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { MediaCategoryType, MediaItem } from '@genz-lms/shared';
import {
  buildBreadcrumbsForPath,
  findFolderNodeByPath,
  useDriveFolderTree,
} from '../../hooks/useDriveFolderTree';
import { useMediaLibrary } from '../../hooks/useLmsData';
import { formatBytes } from '../../lib/format';
import { Badge, Button, Modal } from '../ui/Primitives';
import { MediaTypeIcon, SecureThumbnail } from './SecureMedia';

const TYPE_FILTERS: Array<{ value: 'all' | MediaCategoryType; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'video', label: 'Videos' },
  { value: 'presentation', label: 'PPT / Slides' },
  { value: 'pdf', label: 'PDFs' },
  { value: 'image', label: 'Images' },
  { value: 'document', label: 'Docs' },
  { value: 'spreadsheet', label: 'Sheets' },
  { value: 'audio', label: 'Audio' },
];

function normalizePath(p?: string) {
  if (!p || p === '/') return '/';
  const withSlash = p.startsWith('/') ? p : `/${p}`;
  return withSlash.replace(/\/+$/, '') || '/';
}

export function MediaPickerModal({
  open,
  onClose,
  onSelect,
  selectedMediaId,
  initialType = 'all',
  title = 'Select from Media Gallery',
}: {
  open: boolean;
  onClose: () => void;
  onSelect: (media: MediaItem) => void;
  selectedMediaId?: string;
  initialType?: 'all' | MediaCategoryType;
  title?: string;
}) {
  const { media, loading } = useMediaLibrary(true);
  const { folderTree, loading: foldersLoading, refresh: refreshFolders } = useDriveFolderTree();

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | MediaCategoryType>(initialType);
  const [currentPath, setCurrentPath] = useState('/');
  const [browseAllFlat, setBrowseAllFlat] = useState(true);

  const currentFolderNode = useMemo(
    () => findFolderNodeByPath(folderTree, currentPath),
    [folderTree, currentPath]
  );
  const breadcrumbs = useMemo(
    () => buildBreadcrumbsForPath(currentPath, folderTree?.name || 'LMS Root'),
    [currentPath, folderTree?.name]
  );
  const subfolders = !browseAllFlat && !search.trim() ? currentFolderNode?.children || [] : [];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const normCurrent = normalizePath(currentPath);
    return media.filter((m) => {
      if (m.status === 'deleted') return false;
      if (typeFilter !== 'all' && m.mediaType !== typeFilter) return false;
      if (!browseAllFlat && !q) {
        const matchId = Boolean(currentFolderNode?.id && m.driveFolderId === currentFolderNode.id);
        const matchPath = normalizePath(m.folderPath) === normCurrent;
        if (!matchId && !matchPath) return false;
      }
      if (q) {
        const hay = `${m.fileName} ${m.description} ${m.folderPath} ${(m.tags || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [media, typeFilter, browseAllFlat, currentPath, currentFolderNode?.id, search]);

  const countInFolder = (fp: string, folderId?: string) => {
    const normFp = normalizePath(fp);
    return media.filter((m) => {
      if (m.status === 'deleted') return false;
      if (folderId && m.driveFolderId === folderId) return true;
      const mp = normalizePath(m.folderPath);
      return mp === normFp || (normFp === '/' ? true : mp.startsWith(`${normFp}/`));
    }).length;
  };

  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-5xl">
      <div className="space-y-4">
        {/* Search & Toolbar */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A98BFF]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search videos, PPTs, PDFs, images, or folders..."
              className="gz-input w-full rounded-xl py-2 pl-9 pr-3 text-xs"
            />
          </div>
          <Button
            type="button"
            size="sm"
            variant={browseAllFlat ? 'cyan' : 'outline'}
            onClick={() => setBrowseAllFlat((v) => !v)}
          >
            <FolderOpen className="h-3.5 w-3.5" />
            {browseAllFlat ? 'Browse Folders' : 'All Files'}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            loading={foldersLoading}
            onClick={() => refreshFolders()}
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
        </div>

        {/* Type Pills */}
        <div className="flex flex-wrap gap-1.5">
          {TYPE_FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => setTypeFilter(f.value)}
              className={`rounded-full px-3 py-1 text-[11px] font-medium transition cursor-pointer ${
                typeFilter === f.value
                  ? 'bg-[#1CB5FF] text-black font-semibold shadow-[0_0_16px_rgba(28,181,255,0.45)]'
                  : 'border border-white/15 bg-white/[0.04] text-[#F1EEF8]/75 hover:bg-white/[0.1]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Folder Breadcrumbs */}
        {!browseAllFlat && !search.trim() && (
          <nav className="flex flex-wrap items-center gap-1 text-xs">
            {breadcrumbs.map((crumb, idx) => (
              <React.Fragment key={crumb.path}>
                {idx > 0 && <ChevronRight className="h-3.5 w-3.5 text-[#F1EEF8]/40" />}
                <button
                  type="button"
                  onClick={() => setCurrentPath(crumb.path)}
                  className={`rounded-lg px-2 py-1 font-medium cursor-pointer ${
                    idx === breadcrumbs.length - 1
                      ? 'bg-[#1CB5FF]/15 text-[#1CB5FF]'
                      : 'text-[#F1EEF8]/70 hover:bg-white/[0.06]'
                  }`}
                >
                  {crumb.name}
                </button>
              </React.Fragment>
            ))}
          </nav>
        )}

        {/* Subfolders */}
        {subfolders.length > 0 && (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {subfolders.map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => setCurrentPath(sub.path)}
                className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-left transition hover:border-[#1CB5FF]/45 hover:bg-white/[0.07] cursor-pointer"
              >
                <Folder className="h-4 w-4 shrink-0 text-amber-400" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-[#F8F7FB]">{sub.name}</p>
                  <p className="text-[10px] text-[#F1EEF8]/50">
                    {countInFolder(sub.path, sub.id)} files
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}

        {/* Visual Media Grid */}
        <div className="max-h-[420px] overflow-y-auto pr-1">
          {loading ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-40 animate-pulse rounded-2xl bg-white/[0.05]" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-xs text-[#F1EEF8]/55">
              No matching files found. Try changing the filter, switching to &ldquo;All Files&rdquo;, or syncing Google Drive.
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((item) => {
                const isSelected = selectedMediaId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelect(item);
                      onClose();
                    }}
                    className={`group relative overflow-hidden rounded-2xl border text-left transition cursor-pointer ${
                      isSelected
                        ? 'border-[#1CB5FF] bg-[#1CB5FF]/15 ring-2 ring-[#1CB5FF]/50'
                        : 'border-white/10 bg-[#080c1f]/80 hover:border-[#1CB5FF]/50 hover:bg-white/[0.07]'
                    }`}
                  >
                    <div className="relative h-28 w-full overflow-hidden bg-black/70">
                      <SecureThumbnail
                        media={item}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                      {isSelected && (
                        <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-[#1CB5FF] text-black shadow">
                          <Check className="h-3.5 w-3.5 stroke-[3]" />
                        </span>
                      )}
                    </div>
                    <div className="p-3">
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="primary">{item.mediaType}</Badge>
                        <span className="font-mono text-[10px] text-[#1CB5FF]">
                          {formatBytes(item.sizeBytes)}
                        </span>
                      </div>
                      <p className="mt-1.5 truncate text-xs font-bold text-[#F8F7FB]">
                        {item.fileName}
                      </p>
                      <p className="mt-0.5 truncate font-mono text-[10px] text-[#F1EEF8]/50">
                        {item.folderPath}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

/**
 * Compact trigger button displaying the currently selected media item thumbnail & name,
 * opening the pop-up Media Gallery Picker on click.
 */
export function MediaPickerButton({
  mediaId,
  onSelect,
  onClear,
  initialType = 'all',
  label = 'Pick from Media Gallery',
  compact = false,
}: {
  mediaId?: string;
  onSelect: (media: MediaItem) => void;
  onClear?: () => void;
  initialType?: 'all' | MediaCategoryType;
  label?: string;
  compact?: boolean;
}) {
  const { media } = useMediaLibrary(true);
  const [open, setOpen] = useState(false);

  const selected = useMemo(
    () => (mediaId ? media.find((m) => m.id === mediaId) : undefined),
    [media, mediaId]
  );

  return (
    <>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={`flex flex-1 items-center gap-2.5 rounded-xl border text-left transition cursor-pointer ${
            selected
              ? 'border-[#1CB5FF]/45 bg-[#1CB5FF]/10 hover:bg-[#1CB5FF]/15'
              : 'border-white/15 bg-white/[0.04] hover:border-[#1CB5FF]/45 hover:bg-white/[0.08]'
          } ${compact ? 'px-2.5 py-1.5 text-[11px]' : 'px-3 py-2 text-xs'}`}
        >
          {selected ? (
            <>
              <div className="h-8 w-10 shrink-0 overflow-hidden rounded-lg bg-black/60">
                <SecureThumbnail media={selected} className="h-full w-full object-cover" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-[#F8F7FB]">{selected.fileName}</p>
                <p className="text-[10px] uppercase text-[#1CB5FF]">
                  {selected.mediaType} • {formatBytes(selected.sizeBytes)}
                </p>
              </div>
            </>
          ) : (
            <>
              <MediaTypeIcon
                type={initialType === 'all' ? 'other' : initialType}
                className="h-4 w-4 shrink-0 text-[#A98BFF]"
              />
              <span className="truncate text-[#F1EEF8]/80">{label}</span>
            </>
          )}
        </button>
        {selected && onClear && (
          <button
            type="button"
            onClick={onClear}
            title="Remove selected media"
            className="rounded-lg border border-white/10 bg-white/[0.04] p-2 text-[#F1EEF8]/60 hover:bg-rose-500/20 hover:text-rose-300 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {open && (
        <MediaPickerModal
          open={open}
          onClose={() => setOpen(false)}
          onSelect={onSelect}
          selectedMediaId={mediaId}
          initialType={initialType}
          title={label}
        />
      )}
    </>
  );
}
