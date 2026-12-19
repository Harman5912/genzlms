import { useEffect, useState } from 'react';
import {
  Query,
  collection,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  Announcement,
  Bookmark,
  Category,
  Course,
  CourseApplication,
  LearningNode,
  LearningPath,
  LearningProgress,
  MediaItem,
  NodeRelationship,
} from '@genz-lms/shared';
import { useAuth } from '../contexts/AuthContext';
import { db } from '../lib/firebase';

/**
 * Lightweight ref-counted shared Firestore listener registry.
 * Multiple components/modals reading the same collection share ONE live
 * onSnapshot listener and receive cached data instantaneously on mount.
 */
interface SharedEntry<T> {
  data: T[];
  loading: boolean;
  refCount: number;
  unsub?: () => void;
  cleanupTimer?: number;
  listeners: Set<(data: T[], loading: boolean) => void>;
}

const registry = new Map<string, SharedEntry<unknown>>();
const IDLE_CLEANUP_MS = 30_000;

function useSharedCollection<T>(
  key: string | null,
  makeQuery: () => Query,
  transform?: (docs: T[]) => T[]
): { data: T[]; loading: boolean } {
  const initialEntry = key ? (registry.get(key) as SharedEntry<T> | undefined) : undefined;
  const [state, setState] = useState<{ data: T[]; loading: boolean }>({
    data: initialEntry ? initialEntry.data : [],
    loading: key ? (initialEntry ? initialEntry.loading : true) : false,
  });

  useEffect(() => {
    if (!key) {
      setState({ data: [], loading: false });
      return;
    }

    let entry = registry.get(key) as SharedEntry<T> | undefined;
    if (!entry) {
      entry = {
        data: [],
        loading: true,
        refCount: 0,
        listeners: new Set(),
      };
      registry.set(key, entry as SharedEntry<unknown>);
    }

    if (entry.cleanupTimer) {
      window.clearTimeout(entry.cleanupTimer);
      entry.cleanupTimer = undefined;
    }

    const notify = (data: T[], loading: boolean) => setState({ data, loading });
    entry.refCount += 1;
    entry.listeners.add(notify);

    // Push latest cached snapshot immediately (zero flash on navigation)
    setState({ data: entry.data, loading: entry.loading });

    if (!entry.unsub) {
      const targetEntry = entry;
      targetEntry.unsub = onSnapshot(
        makeQuery(),
        (snap) => {
          const raw = snap.docs.map((d) => d.data() as T);
          const next = transform ? transform(raw) : raw;
          targetEntry.data = next;
          targetEntry.loading = false;
          targetEntry.listeners.forEach((fn) => fn(next, false));
        },
        (err) => {
          console.error(`Firestore listener error (${key}):`, err);
          targetEntry.loading = false;
          targetEntry.listeners.forEach((fn) => fn(targetEntry.data, false));
        }
      );
    }

    return () => {
      const current = registry.get(key) as SharedEntry<T> | undefined;
      if (!current) return;
      current.listeners.delete(notify);
      current.refCount = Math.max(0, current.refCount - 1);
      if (current.refCount === 0 && !current.cleanupTimer) {
        current.cleanupTimer = window.setTimeout(() => {
          if (current.refCount === 0) {
            current.unsub?.();
            registry.delete(key);
          }
        }, IDLE_CLEANUP_MS);
      }
    };
  }, [key]);

  return state;
}

export function usePublishedNodes(includeAllForStaff = false) {
  const { can } = useAuth();
  const staffMode = includeAllForStaff && can('content:edit');
  const { data, loading } = useSharedCollection<LearningNode>(
    staffMode ? 'nodes:all' : 'nodes:published',
    () =>
      staffMode
        ? query(collection(db, 'nodes'))
        : query(collection(db, 'nodes'), where('status', '==', 'published')),
    (items) =>
      items.sort((a, b) =>
        staffMode
          ? (b.updatedAt || '').localeCompare(a.updatedAt || '')
          : (b.publishedAt || b.updatedAt || '').localeCompare(a.publishedAt || a.updatedAt || '')
      )
  );
  return { nodes: data, loading };
}

export function useRelationships() {
  const { data, loading } = useSharedCollection<NodeRelationship>(
    'relationships:all',
    () => query(collection(db, 'relationships'))
  );
  return { relationships: data, loading };
}

export function useCategories() {
  const { data } = useSharedCollection<Category>(
    'categories:all',
    () => query(collection(db, 'categories')),
    (items) => items.sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
  );
  return data;
}

export function useCourses(includeAllForStaff = false) {
  const { can } = useAuth();
  const staffMode = includeAllForStaff && can('courses:manage');
  const { data, loading } = useSharedCollection<Course>(
    staffMode ? 'courses:all' : 'courses:published',
    () =>
      staffMode
        ? query(collection(db, 'courses'))
        : query(collection(db, 'courses'), where('status', '==', 'published')),
    (items) => items.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))
  );
  return { courses: data, loading };
}

export function useLearningPaths(includeAllForStaff = false) {
  const { can } = useAuth();
  const staffMode = includeAllForStaff && can('courses:manage');
  const { data, loading } = useSharedCollection<LearningPath>(
    staffMode ? 'learningPaths:all' : 'learningPaths:published',
    () =>
      staffMode
        ? query(collection(db, 'learningPaths'))
        : query(collection(db, 'learningPaths'), where('status', '==', 'published')),
    (items) => items.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))
  );
  return { paths: data, loading };
}

export function useMediaLibrary(includeAllForStaff = false) {
  const { can } = useAuth();
  const staffMode = includeAllForStaff && can('media:upload');
  const { data, loading } = useSharedCollection<MediaItem>(
    staffMode ? 'media:all' : 'media:available',
    () =>
      staffMode
        ? query(collection(db, 'media'))
        : query(collection(db, 'media'), where('status', '==', 'available')),
    (items) => items.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))
  );
  return { media: data, loading };
}

export function useUserProgress() {
  const { profile } = useAuth();
  const uid = profile?.uid;
  const { data, loading } = useSharedCollection<LearningProgress>(
    uid ? `progress:${uid}` : null,
    () => query(collection(db, 'progress'), where('uid', '==', uid || '')),
    (items) => items.sort((a, b) => (b.lastAccessedAt || '').localeCompare(a.lastAccessedAt || ''))
  );
  return { progress: data, loading };
}

export function useUserBookmarks() {
  const { profile } = useAuth();
  const uid = profile?.uid;
  const { data } = useSharedCollection<Bookmark>(
    uid ? `bookmarks:${uid}` : null,
    () => query(collection(db, 'bookmarks'), where('uid', '==', uid || '')),
    (items) => items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
  );
  return data;
}

export function useAnnouncements(includeAllForStaff = false) {
  const { can } = useAuth();
  const staffMode = includeAllForStaff && can('announcements:manage');
  const { data } = useSharedCollection<Announcement>(
    staffMode ? 'announcements:all' : 'announcements:published',
    () =>
      staffMode
        ? query(collection(db, 'announcements'))
        : query(collection(db, 'announcements'), where('status', '==', 'published')),
    (items) =>
      items.sort((a, b) =>
        (b.publishedAt || b.createdAt || '').localeCompare(a.publishedAt || a.createdAt || '')
      )
  );
  return data;
}

export function useCourseApplications(includeAllForStaff = false) {
  const { profile, can } = useAuth();
  const uid = profile?.uid;
  const staffMode = includeAllForStaff && (can('courses:manage') || can('users:approve'));
  const key = !uid ? null : staffMode ? 'courseApplications:all' : `courseApplications:${uid}`;
  const { data, loading } = useSharedCollection<CourseApplication>(
    key,
    () =>
      staffMode
        ? query(collection(db, 'courseApplications'))
        : query(collection(db, 'courseApplications'), where('uid', '==', uid || '')),
    (items) => items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
  );
  return { applications: data, loading };
}
