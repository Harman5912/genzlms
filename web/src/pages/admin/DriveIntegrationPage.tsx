import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Folder,
  FolderPlus,
  HardDrive,
  Link2,
  RefreshCw,
  ShieldCheck,
  Unplug,
} from 'lucide-react';
import { DriveFolderNode, DriveIntegrationStatus } from '@genz-lms/shared';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { apiRequest } from '../../lib/api';
import { formatDateTime } from '../../lib/format';
import { Badge, Button, Card, ConfirmDialog, Modal, PageHeader } from '../../components/ui/Primitives';

interface DriveFolderItem {
  id: string;
  name: string;
}

function FolderTreePreview({ node, depth = 0 }: { node: DriveFolderNode; depth?: number }) {
  return (
    <div style={{ paddingLeft: `${depth * 14}px` }} className="py-1 text-xs">
      <div className="flex items-center gap-1.5 text-[#F8F7FB]/85">
        <Folder className="h-3.5 w-3.5 text-amber-400" />
        <span className="font-medium">{node.name}</span>
        <span className="font-mono text-[10px] text-[#F1EEF8]/45">({node.id})</span>
      </div>
      {node.children?.map((c) => (
        <FolderTreePreview key={c.id} node={c} depth={depth + 1} />
      ))}
    </div>
  );
}

export function DriveIntegrationPage() {
  const { can } = useAuth();
  const { pushToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [status, setStatus] = useState<DriveIntegrationStatus | null>(null);
  const [folderTree, setFolderTree] = useState<DriveFolderNode | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [disconnectOpen, setDisconnectOpen] = useState(false);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [browseParentId, setBrowseParentId] = useState('root');
  const [breadcrumbs, setBreadcrumbs] = useState<Array<{ id: string; name: string }>>([
    { id: 'root', name: 'My Drive' },
  ]);
  const [folders, setFolders] = useState<DriveFolderItem[]>([]);
  const [manualFolderId, setManualFolderId] = useState('');
  const [recursiveSync, setRecursiveSync] = useState(true);

  const [newSubfolderName, setNewSubfolderName] = useState('');

  const loadStatus = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ status: DriveIntegrationStatus }>('/drive/status');
      setStatus(res.status);
      setRecursiveSync(res.status.recursiveSyncEnabled ?? true);
      if (res.status.connected && res.status.rootFolderId) {
        const treeRes = await apiRequest<{ folderTree: DriveFolderNode | null }>(
          '/drive/folder-tree'
        ).catch(() => ({ folderTree: null }));
        setFolderTree(treeRes.folderTree);
      } else {
        setFolderTree(null);
      }
    } catch (err: unknown) {
      pushToast({
        type: 'error',
        title: 'Failed to load Drive status',
        description: err instanceof Error ? err.message : 'Unable to reach backend.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStatus();
    if (searchParams.get('connected') === '1') {
      pushToast({
        type: 'success',
        title: 'Google Drive connected',
        description: 'Select or verify your institutional LMS root folder below.',
      });
      searchParams.delete('connected');
      setSearchParams(searchParams, { replace: true });
    }
  }, []);

  const handleConnectOAuth = async () => {
    setBusyAction('oauth');
    try {
      const res = await apiRequest<{ authUrl: string }>('/drive/oauth/start', {
        method: 'POST',
        body: { returnOrigin: window.location.origin },
      });
      window.location.href = res.authUrl;
    } catch (err: unknown) {
      pushToast({
        type: 'error',
        title: 'OAuth initiation failed',
        description: err instanceof Error ? err.message : 'Verify server OAuth credentials.',
      });
      setBusyAction(null);
    }
  };

  const handleTestConnection = async () => {
    setBusyAction('test');
    try {
      const res = await apiRequest<{ testedFolderName: string; connectedEmail: string }>(
        '/drive/test',
        { method: 'POST' }
      );
      pushToast({
        type: 'success',
        title: 'Drive connection verified',
        description: `Verified access to "${res.testedFolderName}" as ${res.connectedEmail || 'connected account'}.`,
      });
      await loadStatus();
    } catch (err: unknown) {
      pushToast({
        type: 'error',
        title: 'Connection test failed',
        description: err instanceof Error ? err.message : 'Unable to access Drive.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSync = async (fullRescan: boolean) => {
    setBusyAction(fullRescan ? 'full_sync' : 'sync');
    try {
      const res = await apiRequest<{
        summary: { discovered: number; added: number; updated: number; markedUnavailable: number };
      }>('/drive/sync', {
        method: 'POST',
        body: { fullRescan },
      });
      pushToast({
        type: 'success',
        title: 'Drive synchronization complete',
        description: `Discovered ${res.summary.discovered} files • Added ${res.summary.added} • Updated ${res.summary.updated} • Unavailable ${res.summary.markedUnavailable}`,
      });
      await loadStatus();
    } catch (err: unknown) {
      pushToast({
        type: 'error',
        title: 'Synchronization failed',
        description: err instanceof Error ? err.message : 'Sync error.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleDisconnect = async () => {
    setBusyAction('disconnect');
    try {
      await apiRequest('/drive/disconnect', { method: 'POST' });
      pushToast({ type: 'info', title: 'Google Drive disconnected' });
      setDisconnectOpen(false);
      await loadStatus();
    } catch (err: unknown) {
      pushToast({
        type: 'error',
        title: 'Disconnect failed',
        description: err instanceof Error ? err.message : 'Error disconnecting.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const openFolderPicker = async (parentId = 'root') => {
    setPickerOpen(true);
    setBrowseParentId(parentId);
    const res = await apiRequest<{ folders: DriveFolderItem[] }>(
      `/drive/folders?parentId=${encodeURIComponent(parentId)}`
    ).catch(() => ({ folders: [] }));
    setFolders(res.folders);
  };

  const selectRootFolder = async (folderId: string) => {
    if (!folderId.trim()) return;
    setBusyAction('root');
    try {
      const res = await apiRequest<{ rootFolderName: string }>('/drive/root-folder', {
        method: 'POST',
        body: { rootFolderId: folderId.trim(), recursiveSyncEnabled: recursiveSync },
      });
      pushToast({
        type: 'success',
        title: 'LMS Root Folder configured',
        description: `Folder: ${res.rootFolderName}`,
      });
      setPickerOpen(false);
      await loadStatus();
    } catch (err: unknown) {
      pushToast({
        type: 'error',
        title: 'Invalid Drive folder',
        description: err instanceof Error ? err.message : 'Could not set root folder.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleAutoSetup = async () => {
    setBusyAction('autosetup');
    try {
      const res = await apiRequest<{ rootFolderName: string; createdFolders: string[] }>(
        '/drive/auto-setup',
        { method: 'POST' }
      );
      pushToast({
        type: 'success',
        title: `Configured "${res.rootFolderName}"`,
        description: `Created ${res.createdFolders.length} folder(s) inside Google Drive.`,
      });
      await loadStatus();
    } catch (err: unknown) {
      pushToast({
        type: 'error',
        title: 'Auto-setup failed',
        description: err instanceof Error ? err.message : 'Unable to create default Drive folder.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateRecommended = async () => {
    setBusyAction('recommended');
    try {
      const res = await apiRequest<{ created: string[]; existing: string[] }>(
        '/drive/create-recommended-folders',
        { method: 'POST' }
      );
      pushToast({
        type: 'success',
        title: 'Recommended folder structure ready',
        description: `Created ${res.created.length} new folders (${res.existing.length} already existed).`,
      });
      await loadStatus();
    } catch (err: unknown) {
      pushToast({
        type: 'error',
        title: 'Failed to create folder structure',
        description: err instanceof Error ? err.message : 'Error creating folders.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateCustomSubfolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!status?.rootFolderId || !newSubfolderName.trim()) return;
    setBusyAction('subfolder');
    try {
      await apiRequest('/drive/create-folder', {
        method: 'POST',
        body: { name: newSubfolderName.trim(), parentId: status.rootFolderId },
      });
      setNewSubfolderName('');
      pushToast({ type: 'success', title: 'Custom folder created in Drive' });
      await loadStatus();
    } catch (err: unknown) {
      pushToast({
        type: 'error',
        title: 'Folder creation failed',
        description: err instanceof Error ? err.message : 'Error.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const isOwner = can('drive:connect');

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Centralized Media Origin"
        title="Google Drive Integration"
        description="Connect GenZSchool's private institutional Google Drive account, configure the designated LMS root folder, and synchronize media securely."
      />

      {loading ? (
        <div className="gz-glow-card h-48 animate-pulse rounded-2xl" />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="space-y-5 p-6 lg:col-span-7">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#1CB5FF]/35 bg-[#1CB5FF]/15 text-[#1CB5FF]">
                  <HardDrive className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="font-display text-base font-bold text-[#F8F7FB]">
                    Institutional Drive Connection
                  </h2>
                  <p className="text-xs text-[#F1EEF8]/65">
                    OAuth 2.0 server-side offline integration • Tokens stored in Secret Manager
                  </p>
                </div>
              </div>

              {status?.connected && status.connectionState === 'connected' ? (
                <Badge variant="success">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Connected
                </Badge>
              ) : status?.connectionState === 'expired' ? (
                <Badge variant="warning">
                  <AlertTriangle className="h-3.5 w-3.5" /> Reauthorization Required
                </Badge>
              ) : (
                <Badge variant="neutral">Disconnected</Badge>
              )}
            </div>

            {status?.lastError && (
              <div className="rounded-xl border border-rose-400/35 bg-rose-500/15 p-3.5 text-xs text-rose-200">
                <strong>Integration Error:</strong> {status.lastError}
              </div>
            )}

            <div className="grid gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-4 text-xs sm:grid-cols-2">
              <div>
                <span className="text-[#F1EEF8]/55">Connected Google Account</span>
                <p className="mt-0.5 font-semibold text-[#F8F7FB]">
                  {status?.connectedEmail || 'Not connected'}
                </p>
              </div>
              <div>
                <span className="text-[#F1EEF8]/55">Designated Root Folder</span>
                <p className="mt-0.5 font-semibold text-[#F8F7FB]">
                  {status?.rootFolderName || 'Not selected'}
                </p>
              </div>
              <div>
                <span className="text-[#F1EEF8]/55">Root Folder ID</span>
                <p className="mt-0.5 font-mono text-[11px] text-[#1CB5FF]">
                  {status?.rootFolderId || '—'}
                </p>
              </div>
              <div>
                <span className="text-[#F1EEF8]/55">Last Synchronization</span>
                <p className="mt-0.5 font-medium text-[#F8F7FB]">
                  {formatDateTime(status?.lastSyncAt)}
                </p>
              </div>
            </div>

            {status?.lastSyncSummary && (
              <div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-xs text-[#F1EEF8]/75">
                Last sync ({status.lastSyncStatus}): Discovered{' '}
                <strong className="text-white">{status.lastSyncSummary.discovered}</strong> files • Added{' '}
                <strong className="text-emerald-300">{status.lastSyncSummary.added}</strong> • Updated{' '}
                <strong className="text-[#1CB5FF]">{status.lastSyncSummary.updated}</strong> • Marked unavailable{' '}
                <strong className="text-amber-300">{status.lastSyncSummary.markedUnavailable}</strong>
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-2">
              {isOwner && (
                <Button variant="cyan" onClick={handleConnectOAuth} loading={busyAction === 'oauth'}>
                  <Link2 className="h-4 w-4" />
                  {status?.connected ? 'Reauthorize Google Account' : 'Connect Institutional Google Account'}
                </Button>
              )}

              {status?.connected && (
                <>
                  <Button variant="outline" onClick={handleTestConnection} loading={busyAction === 'test'}>
                    <ShieldCheck className="h-4 w-4" /> Test Connection
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => handleSync(false)}
                    loading={busyAction === 'sync'}
                    disabled={!status.rootFolderId}
                  >
                    <RefreshCw className="h-4 w-4" /> Sync Now
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => handleSync(true)}
                    loading={busyAction === 'full_sync'}
                    disabled={!status.rootFolderId}
                  >
                    Full Reconciliation Scan
                  </Button>
                  {isOwner && (
                    <Button variant="danger" onClick={() => setDisconnectOpen(true)}>
                      <Unplug className="h-4 w-4" /> Disconnect
                    </Button>
                  )}
                </>
              )}
            </div>
          </Card>

          <Card className="space-y-4 p-6 lg:col-span-5">
            <h2 className="font-display text-base font-bold text-[#F8F7FB]">Folder Configuration</h2>
            <p className="text-xs text-[#F1EEF8]/70">
              Select one existing Google Drive folder as the official private LMS root folder. Files remain private and are streamed exclusively through authenticated backend endpoints.
            </p>

            <div className="flex items-center gap-2">
              <input
                id="recursive-sync"
                type="checkbox"
                checked={recursiveSync}
                onChange={(e) => setRecursiveSync(e.target.checked)}
                className="rounded border-white/20"
              />
              <label htmlFor="recursive-sync" className="text-xs font-medium text-[#F1EEF8]/85">
                Enable recursive subfolder discovery
              </label>
            </div>

            <div className="flex flex-wrap gap-2">
              {status?.connected && !status.rootFolderId && can('drive:configure_folders') && (
                <Button size="sm" variant="cyan" loading={busyAction === 'autosetup'} onClick={handleAutoSetup}>
                  <FolderPlus className="h-4 w-4" /> Auto-Create &amp; Select LMS Folder
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                disabled={!status?.connected || !can('drive:configure_folders')}
                onClick={() => openFolderPicker('root')}
              >
                <Folder className="h-4 w-4" /> Browse &amp; Select Root Folder
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={!status?.rootFolderId || !can('drive:configure_folders')}
                loading={busyAction === 'recommended'}
                onClick={handleCreateRecommended}
              >
                <FolderPlus className="h-4 w-4" /> Create Recommended Structure
              </Button>
            </div>

            {status?.rootFolderId && can('drive:configure_folders') && (
              <form onSubmit={handleCreateCustomSubfolder} className="flex gap-2 pt-2">
                <input
                  type="text"
                  value={newSubfolderName}
                  onChange={(e) => setNewSubfolderName(e.target.value)}
                  placeholder="New custom subfolder name..."
                  className="gz-input flex-1 rounded-xl px-3 py-1.5 text-xs"
                />
                <Button type="submit" variant="cyan" size="sm" loading={busyAction === 'subfolder'}>
                  Create
                </Button>
              </form>
            )}

            {folderTree && (
              <div className="max-h-64 overflow-y-auto rounded-xl border border-white/10 bg-white/[0.03] p-3">
                <p className="mb-1.5 font-mono text-[10px] uppercase text-[#A98BFF]">
                  Configured Folder Hierarchy
                </p>
                <FolderTreePreview node={folderTree} />
              </div>
            )}
          </Card>
        </div>
      )}

      <Modal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Select Institutional LMS Root Folder"
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-1 text-xs">
            {breadcrumbs.map((b, idx) => (
              <React.Fragment key={b.id}>
                {idx > 0 && <span className="text-[#F1EEF8]/40">/</span>}
                <button
                  type="button"
                  onClick={() => {
                    setBreadcrumbs((prev) => prev.slice(0, idx + 1));
                    openFolderPicker(b.id);
                  }}
                  className="font-medium text-[#1CB5FF] hover:underline cursor-pointer"
                >
                  {b.name}
                </button>
              </React.Fragment>
            ))}
          </div>

          <div className="max-h-60 divide-y divide-white/10 overflow-y-auto rounded-xl border border-white/10">
            {folders.length === 0 ? (
              <p className="p-4 text-center text-xs text-[#F1EEF8]/55">No subfolders here.</p>
            ) : (
              folders.map((f) => (
                <div key={f.id} className="flex items-center justify-between px-4 py-2.5 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setBreadcrumbs((prev) => [...prev, { id: f.id, name: f.name }]);
                      openFolderPicker(f.id);
                    }}
                    className="flex items-center gap-2 font-medium text-[#F8F7FB] hover:text-[#1CB5FF] cursor-pointer"
                  >
                    <Folder className="h-4 w-4 text-amber-400" />
                    {f.name}
                  </button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => selectRootFolder(f.id)}
                    loading={busyAction === 'root'}
                  >
                    Select as Root
                  </Button>
                </div>
              ))
            )}
          </div>

          <div className="border-t border-white/10 pt-3">
            <label className="block text-xs font-medium text-[#F1EEF8]/80">
              Or paste a Google Drive Folder ID directly (including Shared Drive folders):
            </label>
            <div className="mt-1.5 flex gap-2">
              <input
                type="text"
                value={manualFolderId}
                onChange={(e) => setManualFolderId(e.target.value)}
                placeholder="e.g., 1AbCdEfGhIjKlMnOpQrStUvWxYz"
                className="gz-input flex-1 rounded-xl px-3 py-2 font-mono text-xs"
              />
              <Button onClick={() => selectRootFolder(manualFolderId)} loading={busyAction === 'root'}>
                Use Folder ID
              </Button>
            </div>
            {browseParentId !== 'root' && (
              <Button
                variant="ghost"
                size="sm"
                className="mt-2"
                onClick={() => selectRootFolder(browseParentId)}
              >
                Use Current Folder ({breadcrumbs[breadcrumbs.length - 1]?.name})
              </Button>
            )}
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={disconnectOpen}
        onClose={() => setDisconnectOpen(false)}
        onConfirm={handleDisconnect}
        title="Disconnect Google Drive?"
        message="Disconnecting revokes the stored institutional OAuth refresh token. Private media playback and uploads will stop until reconnected."
        confirmLabel="Disconnect Drive"
        danger
        loading={busyAction === 'disconnect'}
      />
    </div>
  );
}
