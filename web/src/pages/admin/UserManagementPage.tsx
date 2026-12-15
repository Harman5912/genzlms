import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  KeyRound,
  MailPlus,
  ShieldAlert,
  UserCheck,
  UserX,
} from 'lucide-react';
import {
  Invitation,
  LearningProgress,
  ROLE_LABELS,
  UserProfile,
  UserRole,
  canAssignRole,
} from '@genz-lms/shared';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { apiRequest } from '../../lib/api';
import { formatDate, formatDateTime } from '../../lib/format';
import { Badge, Button, Card, Modal, PageHeader } from '../../components/ui/Primitives';

export function UserManagementPage() {
  const { profile: actor, can } = useAuth();
  const { pushToast } = useToast();

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<UserRole>('learner');
  const [createdInviteUrl, setCreatedInviteUrl] = useState('');
  const [progressModalUser, setProgressModalUser] = useState<UserProfile | null>(null);
  const [userProgress, setUserProgress] = useState<LearningProgress[]>([]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [uRes, iRes] = await Promise.all([
        apiRequest<{ users: UserProfile[] }>('/users'),
        can('users:invite')
          ? apiRequest<{ invitations: Invitation[] }>('/users/invitations')
          : Promise.resolve({ invitations: [] }),
      ]);
      setUsers(uRes.users);
      setInvitations(iRes.invitations);
    } catch (err: unknown) {
      pushToast({
        type: 'error',
        title: 'Failed to load users',
        description: err instanceof Error ? err.message : 'Error.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ inviteUrl: string }>('/users/invite', {
        method: 'POST',
        body: { email: inviteEmail, role: inviteRole },
      });
      setCreatedInviteUrl(res.inviteUrl);
      setInviteEmail('');
      pushToast({ type: 'success', title: 'Invitation created' });
      await loadData();
    } catch (err: unknown) {
      pushToast({
        type: 'error',
        title: 'Invitation failed',
        description: err instanceof Error ? err.message : 'Error.',
      });
    }
  };

  const handleApprove = async (uid: string, role: UserRole) => {
    await apiRequest(`/users/${encodeURIComponent(uid)}/approve`, {
      method: 'POST',
      body: { role },
    });
    pushToast({ type: 'success', title: 'User approved' });
    await loadData();
  };

  const handleReject = async (uid: string) => {
    await apiRequest(`/users/${encodeURIComponent(uid)}/reject`, { method: 'POST' });
    pushToast({ type: 'info', title: 'Registration rejected' });
    await loadData();
  };

  const handleStatusChange = async (uid: string, status: 'active' | 'suspended' | 'deactivated') => {
    try {
      await apiRequest(`/users/${encodeURIComponent(uid)}/status`, {
        method: 'PATCH',
        body: { status },
      });
      pushToast({ type: 'success', title: `Account status updated to ${status}` });
      await loadData();
    } catch (err: unknown) {
      pushToast({
        type: 'error',
        title: 'Status update failed',
        description: err instanceof Error ? err.message : 'Error.',
      });
    }
  };

  const handleRoleChange = async (uid: string, role: UserRole) => {
    try {
      await apiRequest(`/users/${encodeURIComponent(uid)}/role`, {
        method: 'PATCH',
        body: { role },
      });
      pushToast({ type: 'success', title: `Role updated to ${ROLE_LABELS[role]}` });
      await loadData();
    } catch (err: unknown) {
      pushToast({
        type: 'error',
        title: 'Role update failed',
        description: err instanceof Error ? err.message : 'Error.',
      });
    }
  };

  const handleResetLink = async (u: UserProfile) => {
    const res = await apiRequest<{ resetLink: string }>(
      `/users/${encodeURIComponent(u.uid)}/reset-link`,
      { method: 'POST' }
    );
    await navigator.clipboard?.writeText(res.resetLink).catch(() => undefined);
    pushToast({
      type: 'success',
      title: 'Password reset link generated',
      description: 'Copied to clipboard for secure delivery to the user.',
    });
  };

  const openProgress = async (u: UserProfile) => {
    setProgressModalUser(u);
    const res = await apiRequest<{ progress: LearningProgress[] }>(
      `/users/${encodeURIComponent(u.uid)}/progress`
    );
    setUserProgress(res.progress);
  };

  const assignableRoles = (['learner', 'media_contributor', 'content_manager', 'admin', 'owner'] as UserRole[]).filter(
    (r) => actor && canAssignRole(actor.role, r)
  );

  const pendingApprovals = users.filter((u) => u.status === 'pending_approval');

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Access Control"
        title="User Management"
        description="Invite members, approve registration requests, manage roles, suspend accounts, and review learning activity."
        actions={
          can('users:invite') && (
            <Button onClick={() => { setCreatedInviteUrl(''); setInviteOpen(true); }}>
              <MailPlus className="h-4 w-4" /> Invite User
            </Button>
          )
        }
      />

      {pendingApprovals.length > 0 && (
        <Card className="border-amber-200 bg-amber-50/50 p-5 space-y-3">
          <h2 className="flex items-center gap-2 text-sm font-bold text-amber-950">
            <ShieldAlert className="h-4 w-4 text-amber-600" /> Pending Registration Approvals ({pendingApprovals.length})
          </h2>
          <div className="space-y-2">
            {pendingApprovals.map((u) => (
              <div
                key={u.uid}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-white px-4 py-3 text-xs"
              >
                <div>
                  <p className="font-bold text-slate-900">{u.displayName}</p>
                  <p className="text-slate-500">{u.email} • Requested {formatDateTime(u.createdAt)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Button size="sm" onClick={() => handleApprove(u.uid, 'learner')}>
                    <UserCheck className="h-3.5 w-3.5" /> Approve as Learner
                  </Button>
                  <Button size="sm" variant="danger" onClick={() => handleReject(u.uid)}>
                    <UserX className="h-3.5 w-3.5" /> Reject
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Users Table */}
      <Card className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3 font-semibold">User</th>
              <th className="px-4 py-3 font-semibold">Role</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold">Verified</th>
              <th className="px-4 py-3 font-semibold">Joined</th>
              <th className="px-4 py-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  Loading users...
                </td>
              </tr>
            ) : (
              users.map((u) => (
                <tr key={u.uid} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{u.displayName}</p>
                    <p className="text-[11px] text-slate-500">{u.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    {actor && can('users:assign_non_owner_roles') && (u.role !== 'owner' || actor.role === 'owner') ? (
                      <select
                        value={u.role}
                        onChange={(e) => handleRoleChange(u.uid, e.target.value as UserRole)}
                        className="rounded-lg border border-slate-300 px-2 py-1 text-xs"
                      >
                        {assignableRoles.map((r) => (
                          <option key={r} value={r}>
                            {ROLE_LABELS[r]}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <Badge variant="primary">{ROLE_LABELS[u.role]}</Badge>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      variant={
                        u.status === 'active'
                          ? 'success'
                          : u.status === 'suspended' || u.status === 'deactivated'
                          ? 'danger'
                          : 'warning'
                      }
                    >
                      {u.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">{u.emailVerified ? 'Yes' : 'No'}</td>
                  <td className="px-4 py-3 text-slate-500">{formatDate(u.createdAt)}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <Button size="sm" variant="ghost" onClick={() => openProgress(u)}>
                        Progress
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => handleResetLink(u)} title="Password Reset Link">
                        <KeyRound className="h-3.5 w-3.5" />
                      </Button>
                      {u.uid !== actor?.uid && can('users:manage_status') && (
                        u.status === 'active' ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleStatusChange(u.uid, 'suspended')}
                          >
                            Suspend
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleStatusChange(u.uid, 'active')}
                          >
                            Activate
                          </Button>
                        )
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </Card>

      {/* Active Invitations */}
      {invitations.length > 0 && (
        <Card className="p-5">
          <h2 className="mb-3 text-sm font-bold text-slate-900">Invitations</h2>
          <div className="divide-y divide-slate-100 text-xs">
            {invitations.map((inv) => (
              <div key={inv.id} className="flex items-center justify-between py-2.5">
                <div>
                  <span className="font-semibold text-slate-900">{inv.email}</span>
                  <span className="ml-2 text-slate-500">
                    ({ROLE_LABELS[inv.role]}) • Expires {formatDate(inv.expiresAt)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={inv.status === 'accepted' ? 'success' : inv.status === 'pending' ? 'primary' : 'neutral'}>
                    {inv.status}
                  </Badge>
                  {inv.status === 'pending' && (
                    <button
                      type="button"
                      onClick={async () => {
                        await apiRequest(`/users/invitations/${inv.id}/revoke`, { method: 'POST' });
                        loadData();
                      }}
                      className="text-red-600 hover:underline"
                    >
                      Revoke
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Invite Modal */}
      <Modal open={inviteOpen} onClose={() => setInviteOpen(false)} title="Invite New Member">
        <form onSubmit={handleInvite} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700">Email Address</label>
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="member@genzschool.edu"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Assigned Role</label>
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as UserRole)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            >
              {assignableRoles.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          </div>
          <Button type="submit" className="w-full">
            Generate Invitation Link
          </Button>
        </form>

        {createdInviteUrl && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs">
            <p className="flex items-center gap-1 font-semibold text-emerald-900">
              <CheckCircle2 className="h-4 w-4" /> Share this private invitation URL:
            </p>
            <div className="mt-2 flex items-center gap-2">
              <input
                readOnly
                value={createdInviteUrl}
                className="flex-1 rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 font-mono text-[11px]"
              />
              <Button
                size="sm"
                variant="outline"
                onClick={() => navigator.clipboard?.writeText(createdInviteUrl)}
              >
                <Copy className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* User Progress Modal */}
      <Modal
        open={Boolean(progressModalUser)}
        onClose={() => setProgressModalUser(null)}
        title={`Learning Progress — ${progressModalUser?.displayName || ''}`}
      >
        {userProgress.length === 0 ? (
          <p className="text-xs text-slate-500">No learning activity recorded for this user yet.</p>
        ) : (
          <div className="divide-y divide-slate-100 text-xs">
            {userProgress.map((p) => (
              <div key={p.id} className="flex items-center justify-between py-2.5">
                <span className="font-mono">{p.nodeId}</span>
                <div className="flex items-center gap-2">
                  <span>{p.progressPercent}%</span>
                  <Badge variant={p.completed ? 'success' : 'neutral'}>
                    {p.completed ? 'Completed' : 'In Progress'}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
