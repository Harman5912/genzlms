import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { doc, updateDoc } from 'firebase/firestore';
import { Bell, Bookmark, CheckCircle2, GraduationCap, User } from 'lucide-react';
import { ROLE_LABELS } from '@genz-lms/shared';
import { useAuth } from '../../contexts/AuthContext';
import { useSettings } from '../../contexts/SettingsContext';
import { useToast } from '../../contexts/ToastContext';
import {
  useAnnouncements,
  useCategories,
  useCourses,
  usePublishedNodes,
  useUserBookmarks,
  useUserProgress,
} from '../../hooks/useLmsData';
import { db } from '../../lib/firebase';
import { formatDate, formatDateTime, formatVideoTime } from '../../lib/format';
import { toggleBookmark } from '../../lib/learnerActions';
import { AnimatedStatValue } from '../../components/effects/AnimatedStatValue';
import { Badge, Button, Card, EmptyState, PageHeader } from '../../components/ui/Primitives';

export function MyLearningPage() {
  const { siteContent } = useSettings();
  const copy = siteContent.pages.myLearning;
  const { progress, loading } = useUserProgress();
  const { nodes } = usePublishedNodes(false);
  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);

  const completed = progress.filter((p) => p.completed);
  const inProgress = progress.filter((p) => !p.completed);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={copy.eyebrow}
        title={copy.title}
        description={copy.description}
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-xs text-[#F1EEF8]/65">Topics Started</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#F8F7FB]">
            <AnimatedStatValue value={progress.length} />
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs text-[#F1EEF8]/65">In Progress</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#1CB5FF]">
            <AnimatedStatValue value={inProgress.length} />
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs text-[#F1EEF8]/65">Completed</p>
          <p className="mt-1 font-mono text-2xl font-bold text-emerald-300">
            <AnimatedStatValue value={completed.length} />
          </p>
        </Card>
      </div>

      {loading ? (
        <div className="gz-glow-card h-40 animate-pulse rounded-2xl" />
      ) : progress.length === 0 ? (
        <EmptyState
          icon={<GraduationCap className="h-6 w-6" />}
          title={copy.emptyTitle || 'No learning activity recorded yet'}
          description={
            copy.emptyDescription ||
            'Open any topic or video lesson to automatically track your learning progress.'
          }
          action={
            <Link to="/explore" className="text-sm font-semibold text-[#1CB5FF] hover:underline">
              Explore Topics →
            </Link>
          }
        />
      ) : (
        <Card className="divide-y divide-white/10">
          {progress.map((p) => {
            const node = nodeMap.get(p.nodeId);
            return (
              <Link
                key={p.id}
                to={`/node/${p.nodeId}`}
                className="flex flex-wrap items-center justify-between gap-4 p-4 transition hover:bg-white/[0.04]"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-sm font-bold text-[#F8F7FB]">
                    {node?.title || p.nodeId}
                  </p>
                  <p className="mt-0.5 text-xs text-[#F1EEF8]/60">
                    Last accessed {formatDateTime(p.lastAccessedAt)}
                    {p.videoPositionSeconds > 0 &&
                      ` • Video position ${formatVideoTime(p.videoPositionSeconds)}`}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs font-semibold text-[#1CB5FF]">
                    {p.progressPercent}%
                  </span>
                  {p.completed ? (
                    <Badge variant="success">
                      <CheckCircle2 className="h-3 w-3" /> Completed
                    </Badge>
                  ) : (
                    <Badge variant="primary">In Progress</Badge>
                  )}
                </div>
              </Link>
            );
          })}
        </Card>
      )}
    </div>
  );
}

export function BookmarksPage() {
  const { profile } = useAuth();
  const { siteContent } = useSettings();
  const copy = siteContent.pages.bookmarks;
  const bookmarks = useUserBookmarks();
  const { nodes } = usePublishedNodes(false);
  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={copy.eyebrow}
        title={copy.title}
        description={copy.description}
      />

      {bookmarks.length === 0 ? (
        <EmptyState
          icon={<Bookmark className="h-6 w-6" />}
          title={copy.emptyTitle || 'No bookmarks yet'}
          description={
            copy.emptyDescription ||
            'Click the bookmark icon on any topic card or lesson page to save it here.'
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {bookmarks.map((b) => {
            const node = nodeMap.get(b.resourceId);
            return (
              <Card key={b.id} className="flex flex-col justify-between p-5">
                <div>
                  <Badge variant="primary">{b.resourceType}</Badge>
                  <Link
                    to={`/node/${b.resourceId}`}
                    className="mt-2 block font-display text-base font-bold text-[#F8F7FB] hover:text-[#1CB5FF]"
                  >
                    {node?.title || b.resourceId}
                  </Link>
                  {node && (
                    <p className="mt-1 line-clamp-2 text-xs text-[#F1EEF8]/70">
                      {node.shortDescription}
                    </p>
                  )}
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-xs text-[#F1EEF8]/55">
                  <span>Saved {formatDate(b.createdAt)}</span>
                  <button
                    type="button"
                    onClick={() =>
                      profile &&
                      toggleBookmark({
                        uid: profile.uid,
                        resourceType: b.resourceType,
                        resourceId: b.resourceId,
                        isCurrentlyBookmarked: true,
                      })
                    }
                    className="font-medium text-rose-300 hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function AnnouncementsPage() {
  const { profile, can } = useAuth();
  const { siteContent } = useSettings();
  const copy = siteContent.pages.announcements;
  const allAnnouncements = useAnnouncements(false);
  const { courses } = useCourses(false);

  const isStaff = can('admin:access');
  const enrolledSet = useMemo(
    () => new Set(profile?.enrolledCourseIds || []),
    [profile?.enrolledCourseIds]
  );
  const courseMap = useMemo(() => new Map(courses.map((c) => [c.id, c.title])), [courses]);

  const announcements = useMemo(() => {
    if (isStaff) return allAnnouncements;
    return allAnnouncements.filter((a) => {
      if (!Array.isArray(a.courseIds) || a.courseIds.length === 0) return true;
      return a.courseIds.some((cid) => enrolledSet.has(cid));
    });
  }, [allAnnouncements, enrolledSet, isStaff]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={copy.eyebrow}
        title={copy.title}
        description={copy.description}
      />

      {announcements.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-6 w-6" />}
          title={copy.emptyTitle || 'No announcements yet'}
          description={copy.emptyDescription || 'Announcements for your enrolled courses will appear here.'}
        />
      ) : (
        <div className="space-y-4">
          {announcements.map((a) => (
            <Card key={a.id} className="p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant={
                      a.priority === 'urgent'
                        ? 'danger'
                        : a.priority === 'important'
                          ? 'warning'
                          : 'neutral'
                    }
                  >
                    {a.priority}
                  </Badge>
                  {Array.isArray(a.courseIds) && a.courseIds.length > 0 ? (
                    a.courseIds.map((cid) => (
                      <Badge key={cid} variant="primary">
                        {courseMap.get(cid) || 'Course'}
                      </Badge>
                    ))
                  ) : (
                    <Badge variant="neutral">All Courses</Badge>
                  )}
                </div>
                <span className="text-xs text-[#F1EEF8]/55">
                  {formatDateTime(a.publishedAt || a.createdAt)}
                </span>
              </div>
              <h2 className="mt-3 font-display text-lg font-bold text-[#F8F7FB]">{a.title}</h2>
              <p className="mt-2 whitespace-pre-line text-sm text-[#F1EEF8]/80">{a.body}</p>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export function ProfilePage() {
  const { profile } = useAuth();
  const { siteContent } = useSettings();
  const copy = siteContent.pages.profile;
  const categories = useCategories();
  const { pushToast } = useToast();

  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [department, setDepartment] = useState(profile?.department || '');
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(
    profile?.learningPreferences?.dailyGoalMinutes || 30
  );
  const [interested, setInterested] = useState<string[]>(
    profile?.learningPreferences?.interestedCategories || []
  );
  const [saving, setSaving] = useState(false);

  if (!profile) return null;

  const toggleInterest = (id: string) => {
    setInterested((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateDoc(doc(db, 'users', profile.uid), {
        displayName: displayName.trim(),
        bio: bio.trim(),
        department: department.trim(),
        learningPreferences: {
          interestedCategories: interested,
          dailyGoalMinutes: Number(dailyGoalMinutes) || 30,
        },
        updatedAt: new Date().toISOString(),
      });
      pushToast({ type: 'success', title: 'Profile updated' });
    } catch (err: unknown) {
      pushToast({
        type: 'error',
        title: 'Update failed',
        description: err instanceof Error ? err.message : 'Unable to save profile.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={copy.eyebrow}
        title={copy.title}
        description={copy.description}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#1CB5FF]/35 bg-[#1CB5FF]/15 text-[#1CB5FF]">
              <User className="h-6 w-6" />
            </div>
            <div>
              <h2 className="font-display font-bold text-[#F8F7FB]">{profile.displayName}</h2>
              <p className="text-xs text-[#F1EEF8]/60">{profile.email}</p>
            </div>
          </div>
          <div className="mt-5 space-y-2 border-t border-white/10 pt-4 text-xs">
            <div className="flex justify-between">
              <span className="text-[#F1EEF8]/60">Assigned Role</span>
              <Badge variant="primary">{ROLE_LABELS[profile.role]}</Badge>
            </div>
            <div className="flex justify-between">
              <span className="text-[#F1EEF8]/60">Account Status</span>
              <Badge variant="success">{profile.status}</Badge>
            </div>
            <div className="flex justify-between">
              <span className="text-[#F1EEF8]/60">Member Since</span>
              <span className="font-medium text-[#F8F7FB]">{formatDate(profile.createdAt)}</span>
            </div>
          </div>
        </Card>

        <Card className="p-6 lg:col-span-2">
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#F1EEF8]/80">Display Name</label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="gz-input mt-1 w-full rounded-xl px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#F1EEF8]/80">
                  Track / Department
                </label>
                <input
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="e.g., AI TechPro Cohort"
                  className="gz-input mt-1 w-full rounded-xl px-3.5 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#F1EEF8]/80">Bio</label>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="gz-input mt-1 w-full rounded-xl px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#F1EEF8]/80">
                Daily Learning Goal (minutes)
              </label>
              <input
                type="number"
                min={5}
                max={480}
                value={dailyGoalMinutes}
                onChange={(e) => setDailyGoalMinutes(Number(e.target.value))}
                className="gz-input mt-1 w-32 rounded-xl px-3.5 py-2 text-sm"
              />
            </div>

            {categories.length > 0 && (
              <div>
                <label className="block text-xs font-medium text-[#F1EEF8]/80">
                  Interested Topics
                </label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {categories.map((c) => {
                    const active = interested.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => toggleInterest(c.id)}
                        className={`rounded-full border px-3 py-1 text-xs font-medium transition cursor-pointer ${
                          active
                            ? 'border-[#1CB5FF] bg-[#1CB5FF]/20 text-[#1CB5FF]'
                            : 'border-white/15 bg-white/[0.04] text-[#F1EEF8]/75 hover:bg-white/[0.08]'
                        }`}
                      >
                        {c.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="pt-2">
              <Button type="submit" variant="cyan" loading={saving}>
                Save Preferences
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
