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
import { useCourseApplications, useCourses } from '../../hooks/useLmsData';
import { apiRequest } from '../../lib/api';
import { formatDate, formatDateTime } from '../../lib/format';
import { Badge, Button, Card, Modal, PageHeader } from '../../components/ui/Primitives';

export function UserManagementPage() {
  const { profile: actor, can } = useAuth();
  const { pushToast } = useToast();
  const { courses } = useCourses(true);
  const { applications } = useCourseApplications(true);

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<UserRole>('learner');
  const [inviteCourseIds, setInviteCourseIds] = useState<string[]>([]);
  const [createdInviteUrl, setCreatedInviteUrl] = useState('');
  const [progressModalUser, setProgressModalUser] = useState<UserProfile | null>(null);
  const [userProgress, setUserProgress] = useState<LearningProgress[]>([]);
  const [coursesModalUser, setCoursesModalUser] = useState<UserProfile | null>(null);
  const [editingCourseIds, setEditingCourseIds] = useState<string[]>([]);
  const [savingCourses, setSavingCourses] = useState(false);
  const [pendingCourseSelections, setPendingCourseSelections] = useState<Record<string, string[]>>({});

  const courseNameMap = new Map(courses.map((c) => [c.id, c.title]));
  const pendingApplications = applications.filter((a) => a.status === 'pending');

  const toggleId = (list: string[], id: string) =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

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
        body: { email: inviteEmail, role: inviteRole, enrolledCourseIds: inviteCourseIds },
      });
      setCreatedInviteUrl(res.inviteUrl);
      setInviteEmail('');
      setInviteCourseIds([]);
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
      body: { role, enrolledCourseIds: pendingCourseSelections[uid] || [] },
    });
    pushToast({ type: 'success', title: 'User approved' });
    await loadData();
  };

  const openEditCourses = (u: UserProfile) => {
    setCoursesModalUser(u);
    setEditingCourseIds(u.enrolledCourseIds || []);
  };

  const saveUserCourses = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!coursesModalUser) return;
    setSavingCourses(true);
    try {
      await apiRequest(`/users/${encodeURIComponent(coursesModalUser.uid)}/courses`, {
        method: 'PATCH',
        body: { enrolledCourseIds: editingCourseIds },
      });
      pushToast({ type: 'success', title: 'Courses updated' });
      setCoursesModalUser(null);
      await loadData();
    } catch (err: unknown) {
      pushToast({
        type: 'error',
        title: 'Failed to update courses',
        description: err instanceof Error ? err.message : 'Error.',
      });
    } finally {
      setSavingCourses(false);
    }
  };

  const handleCourseApp = async (appId: string, action: 'approve' | 'reject') => {
    try {
      await apiRequest(`/content/course-applications/${encodeURIComponent(appId)}/${action}`, {
        method: 'POST',
      });
      pushToast({
        type: action === 'approve' ? 'success' : 'info',
        title: action === 'approve' ? 'Application approved' : 'Application rejected',
      });
      await loadData();
    } catch (err: unknown) {
      pushToast({
        type: 'error',
        title: 'Action failed',
        description: err instanceof Error ? err.message : 'Error.',
      });
    }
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

  const assignableRoles = (
    ['learner', 'media_contributor', 'content_manager', 'admin', 'owner'] as UserRole[]
  ).filter((r) => actor && canAssignRole(actor.role, r));

  const pendingApprovals = users.filter((u) => u.status === 'pending_approval');

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Access Control"
        title="User Management"
        description="Invite members, approve registration requests, manage roles, suspend accounts, and review learning activity."
        actions={
          can('users:invite') && (
            <Button
              variant="cyan"
              onClick={() => {
                setCreatedInviteUrl('');
                setInviteOpen(true);
              }}
            >
              <MailPlus className="h-4 w-4" /> Invite User
            </Button>
          )
        }
      />

      {pendingApprovals.length > 0 && (
        <Card className="space-y-3 border-amber-400/35 bg-amber-500/10 p-5">
          <h2 className="flex items-center gap-2 font-display text-sm font-bold text-amber-200">
            <ShieldAlert className="h-4 w-4 text-amber-400" /> Pending Registration Approvals (
            {pendingApprovals.length})
          </h2>
          <div className="space-y-2">
            {pendingApprovals.map((u) => {
              const selected = pendingCourseSelections[u.uid] || [];
              return (
                <div
                  key={u.uid}
                  className="space-y-2.5 rounded-xl border border-amber-400/25 bg-black/40 px-4 py-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-[#F8F7FB]">{u.displayName}</p>
                      <p className="text-[#F1EEF8]/65">
                        {u.email} • Requested {formatDateTime(u.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button size="sm" variant="cyan" onClick={() => handleApprove(u.uid, 'learner')}>
                        <UserCheck className="h-3.5 w-3.5" /> Approve as Learner
                      </Button>
                      <Button size="sm" variant="danger" onClick={() => handleReject(u.uid)}>
                        <UserX className="h-3.5 w-3.5" /> Reject
                      </Button>
                    </div>
                  </div>
                  {courses.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-2">
                      <span className="text-[11px] text-[#A98BFF]">Assign courses:</span>
                      {courses.map((c) => {
                        const checked = selected.includes(c.id);
                        return (
                          <label
                            key={c.id}
                            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] ${
                              checked
                                ? 'border-[#1CB5FF]/50 bg-[#1CB5FF]/15 text-[#1CB5FF]'
                                : 'border-white/15 bg-white/[0.03] text-[#F1EEF8]/70'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setPendingCourseSelections((prev) => ({
                                  ...prev,
                                  [u.uid]: toggleId(prev[u.uid] || [], c.id),
                                }))
                              }
                            />
                            <span>{c.title}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {pendingApplications.length > 0 && (
        <Card className="space-y-3 border-[#1CB5FF]/35 bg-[#1CB5FF]/10 p-5">
          <h2 className="font-display text-sm font-bold text-[#1CB5FF]">
            Pending Course Applications ({pendingApplications.length})
          </h2>
          <div className="space-y-2">
            {pendingApplications.map((app) => (
              <div
                key={app.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1CB5FF]/25 bg-black/40 px-4 py-3 text-xs"
              >
                <div>
                  <p className="font-bold text-[#F8F7FB]">
                    {app.userDisplayName}{' '}
                    <span className="font-normal text-[#F1EEF8]/60">({app.userEmail})</span>
                  </p>
                  <p className="text-[#1CB5FF]">Course: {app.courseTitle}</p>
                  {app.message && (
                    <p className="mt-0.5 text-[#F1EEF8]/70">&ldquo;{app.message}&rdquo;</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="cyan" onClick={() => handleCourseApp(app.id, 'approve')}>
                    Approve
                  </Button>
                  <Button size="sm" variant="danger" onClick={() => handleCourseApp(app.id, 'reject')}>
                    Reject
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Card className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-white/10 bg-white/[0.04] text-[#A98BFF]">
            <tr>
              <th className="px-4 py-3 font-semibold">User</th>
              <th className="px-4 py-3 font-semibold">Role</th>
              <th className="px-4 py-3 font-semibold">Courses</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold">Verified</th>
              <th className="px-4 py-3 font-semibold">Joined</th>
              <th className="px-4 py-3 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-[#F1EEF8]/60">
                  Loading users...
                </td>
              </tr>
            ) : (
              users.map((u) => (
                <tr key={u.uid} className="hover:bg-white/[0.04]">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#F8F7FB]">{u.displayName}</p>
                    <p className="text-[11px] text-[#F1EEF8]/55">{u.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    {actor &&
                    can('users:assign_non_owner_roles') &&
                    (u.role !== 'owner' || actor.role === 'owner') ? (
                      <select
                        value={u.role}
                        onChange={(e) => handleRoleChange(u.uid, e.target.value as UserRole)}
                        className="gz-input rounded-lg px-2 py-1 text-xs"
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
                    <div className="flex flex-wrap items-center gap-1">
                      {(u.enrolledCourseIds || []).length === 0 ? (
                        <span className="text-[11px] text-[#F1EEF8]/45">None</span>
                      ) : (
                        (u.enrolledCourseIds || []).map((cid) => (
                          <Badge key={cid} variant="neutral">
                            {courseNameMap.get(cid) || cid}
                          </Badge>
                        ))
                      )}
                    </div>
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
                  <td className="px-4 py-3 text-[#F1EEF8]/80">{u.emailVerified ? 'Yes' : 'No'}</td>
                  <td className="px-4 py-3 text-[#F1EEF8]/60">{formatDate(u.createdAt)}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {can('users:approve') && (
                        <Button size="sm" variant="ghost" onClick={() => openEditCourses(u)}>
                          Courses
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" onClick={() => openProgress(u)}>
                        Progress
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleResetLink(u)}
                        title="Password Reset Link"
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                      </Button>
                      {u.uid !== actor?.uid &&
                        can('users:manage_status') &&
                        (u.status === 'active' ? (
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
                        ))}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </Card>

      {invitations.length > 0 && (
        <Card className="p-5">
          <h2 className="mb-3 font-display text-sm font-bold text-[#F8F7FB]">Invitations</h2>
          <div className="divide-y divide-white/10 text-xs">
            {invitations.map((inv) => (
              <div key={inv.id} className="flex items-center justify-between py-2.5">
                <div>
                  <span className="font-semibold text-[#F8F7FB]">{inv.email}</span>
                  <span className="ml-2 text-[#F1EEF8]/60">
                    ({ROLE_LABELS[inv.role]}) • Expires {formatDate(inv.expiresAt)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    variant={
                      inv.status === 'accepted'
                        ? 'success'
                        : inv.status === 'pending'
                          ? 'primary'
                          : 'neutral'
                    }
                  >
                    {inv.status}
                  </Badge>
                  {inv.status === 'pending' && (
                    <button
                      type="button"
                      onClick={async () => {
                        await apiRequest(`/users/invitations/${inv.id}/revoke`, { method: 'POST' });
                        loadData();
                      }}
                      className="text-rose-400 hover:underline cursor-pointer"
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

      <Modal open={inviteOpen} onClose={() => setInviteOpen(false)} title="Invite New Member">
        <form onSubmit={handleInvite} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#F1EEF8]/80">Email Address</label>
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="member@genzschool.in"
              className="gz-input mt-1 w-full rounded-xl px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#F1EEF8]/80">Assigned Role</label>
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as UserRole)}
              className="gz-input mt-1 w-full rounded-xl px-3.5 py-2 text-sm"
            >
              {assignableRoles.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          </div>
          {courses.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-[#F1EEF8]/80">
                Assign Courses (optional, select one or more)
              </label>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {courses.map((c) => {
                  const checked = inviteCourseIds.includes(c.id);
                  return (
                    <label
                      key={c.id}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs ${
                        checked
                          ? 'border-[#1CB5FF]/50 bg-[#1CB5FF]/15 text-[#1CB5FF]'
                          : 'border-white/15 bg-white/[0.03] text-[#F1EEF8]/75'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => setInviteCourseIds((prev) => toggleId(prev, c.id))}
                      />
                      <span>{c.title}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
          <Button type="submit" variant="cyan" className="w-full">
            Generate Invitation Link
          </Button>
        </form>

        {createdInviteUrl && (
          <div className="mt-4 rounded-xl border border-emerald-400/35 bg-emerald-500/15 p-3 text-xs">
            <p className="flex items-center gap-1 font-semibold text-emerald-200">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Share this private invitation URL:
            </p>
            <div className="mt-2 flex items-center gap-2">
              <input
                readOnly
                value={createdInviteUrl}
                className="gz-input flex-1 rounded-lg px-2.5 py-1.5 font-mono text-[11px]"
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

      <Modal
        open={Boolean(coursesModalUser)}
        onClose={() => setCoursesModalUser(null)}
        title={`Manage Courses — ${coursesModalUser?.displayName || ''}`}
      >
        <form onSubmit={saveUserCourses} className="space-y-4">
          <p className="text-xs text-[#F1EEF8]/70">
            Select all courses this member belongs to. Their accessible pages and announcements update automatically based on their enrolled courses.
          </p>
          {courses.length === 0 ? (
            <p className="text-xs text-[#F1EEF8]/55">No courses created yet.</p>
          ) : (
            <div className="space-y-2">
              {courses.map((c) => {
                const checked = editingCourseIds.includes(c.id);
                return (
                  <label
                    key={c.id}
                    className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 text-xs transition ${
                      checked
                        ? 'border-[#1CB5FF]/50 bg-[#1CB5FF]/15 text-[#F8F7FB]'
                        : 'border-white/10 bg-white/[0.03] text-[#F1EEF8]/70'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => setEditingCourseIds((prev) => toggleId(prev, c.id))}
                    />
                    <span className="font-semibold">{c.title}</span>
                  </label>
                );
              })}
            </div>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setCoursesModalUser(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="cyan" size="sm" loading={savingCourses}>
              Save Courses
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(progressModalUser)}
        onClose={() => setProgressModalUser(null)}
        title={`Learning Progress — ${progressModalUser?.displayName || ''}`}
      >
        {userProgress.length === 0 ? (
          <p className="text-xs text-[#F1EEF8]/60">
            No learning activity recorded for this user yet.
          </p>
        ) : (
          <div className="divide-y divide-white/10 text-xs">
            {userProgress.map((p) => (
              <div key={p.id} className="flex items-center justify-between py-2.5">
                <span className="font-mono text-[#F8F7FB]">{p.nodeId}</span>
                <div className="flex items-center gap-2">
                  <span className="text-[#1CB5FF]">{p.progressPercent}%</span>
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
