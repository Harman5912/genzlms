import { useEffect, useState } from 'react';
import {
  collection,
  onSnapshot,
  orderBy,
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

export function usePublishedNodes(includeAllForStaff = false) {
  const { can } = useAuth();
  const [nodes, setNodes] = useState<LearningNode[]>([]);
  const [loading, setLoading] = useState(true);
  const staffMode = includeAllForStaff && can('content:edit');

  useEffect(() => {
    const q = staffMode
      ? query(collection(db, 'nodes'), orderBy('updatedAt', 'desc'))
      : query(
          collection(db, 'nodes'),
          where('status', '==', 'published'),
          orderBy('publishedAt', 'desc')
        );

    const unsub = onSnapshot(
      q,
      (snap) => {
        setNodes(snap.docs.map((d) => d.data() as LearningNode));
        setLoading(false);
      },
      () => setLoading(false)
    );
    return () => unsub();
  }, [staffMode]);

  return { nodes, loading };
}

export function useRelationships() {
  const [relationships, setRelationships] = useState<NodeRelationship[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'relationships'),
      (snap) => {
        setRelationships(snap.docs.map((d) => d.data() as NodeRelationship));
        setLoading(false);
      },
      () => setLoading(false)
    );
    return () => unsub();
  }, []);

  return { relationships, loading };
}

export function useCategories() {
  const [categories, setCategories] = useState<Category[]>([]);
  useEffect(() => {
    const unsub = onSnapshot(
      query(collection(db, 'categories'), orderBy('displayOrder', 'asc')),
      (snap) => setCategories(snap.docs.map((d) => d.data() as Category)),
      () => undefined
    );
    return () => unsub();
  }, []);
  return categories;
}

export function useCourses(includeAllForStaff = false) {
  const { can } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const staffMode = includeAllForStaff && can('courses:manage');

  useEffect(() => {
    const q = staffMode
      ? query(collection(db, 'courses'), orderBy('updatedAt', 'desc'))
      : query(collection(db, 'courses'), where('status', '==', 'published'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setCourses(snap.docs.map((d) => d.data() as Course));
        setLoading(false);
      },
      () => setLoading(false)
    );
    return () => unsub();
  }, [staffMode]);

  return { courses, loading };
}

export function useLearningPaths(includeAllForStaff = false) {
  const { can } = useAuth();
  const [paths, setPaths] = useState<LearningPath[]>([]);
  const [loading, setLoading] = useState(true);
  const staffMode = includeAllForStaff && can('courses:manage');

  useEffect(() => {
    const q = staffMode
      ? query(collection(db, 'learningPaths'), orderBy('updatedAt', 'desc'))
      : query(collection(db, 'learningPaths'), where('status', '==', 'published'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setPaths(snap.docs.map((d) => d.data() as LearningPath));
        setLoading(false);
      },
      () => setLoading(false)
    );
    return () => unsub();
  }, [staffMode]);

  return { paths, loading };
}

export function useMediaLibrary(includeAllForStaff = false) {
  const { can } = useAuth();
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const staffMode = includeAllForStaff && can('media:upload');

  useEffect(() => {
    // Avoid composite index requirement by filtering/sorting in memory so media
    // always displays even if Firestore composite indexes haven't been deployed yet.
    const q = staffMode
      ? query(collection(db, 'media'))
      : query(collection(db, 'media'), where('status', '==', 'available'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const items = snap.docs
          .map((d) => d.data() as MediaItem)
          .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
        setMedia(items);
        setLoading(false);
      },
      (err) => {
        console.error('Failed to load media library:', err);
        setLoading(false);
      }
    );
    return () => unsub();
  }, [staffMode]);

  return { media, loading };
}

export function useUserProgress() {
  const { profile } = useAuth();
  const [progress, setProgress] = useState<LearningProgress[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile?.uid) {
      setProgress([]);
      setLoading(false);
      return;
    }
    const q = query(
      collection(db, 'progress'),
      where('uid', '==', profile.uid),
      orderBy('lastAccessedAt', 'desc')
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setProgress(snap.docs.map((d) => d.data() as LearningProgress));
        setLoading(false);
      },
      () => setLoading(false)
    );
    return () => unsub();
  }, [profile?.uid]);

  return { progress, loading };
}

export function useUserBookmarks() {
  const { profile } = useAuth();
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);

  useEffect(() => {
    if (!profile?.uid) {
      setBookmarks([]);
      return;
    }
    const q = query(
      collection(db, 'bookmarks'),
      where('uid', '==', profile.uid),
      orderBy('createdAt', 'desc')
    );
    const unsub = onSnapshot(
      q,
      (snap) => setBookmarks(snap.docs.map((d) => d.data() as Bookmark)),
      () => undefined
    );
    return () => unsub();
  }, [profile?.uid]);

  return bookmarks;
}

export function useAnnouncements(includeAllForStaff = false) {
  const { can } = useAuth();
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const staffMode = includeAllForStaff && can('announcements:manage');

  useEffect(() => {
    const q = staffMode
      ? query(collection(db, 'announcements'), orderBy('createdAt', 'desc'))
      : query(
          collection(db, 'announcements'),
          where('status', '==', 'published'),
          orderBy('publishedAt', 'desc')
        );
    const unsub = onSnapshot(
      q,
      (snap) => setAnnouncements(snap.docs.map((d) => d.data() as Announcement)),
      () => undefined
    );
    return () => unsub();
  }, [staffMode]);

  return announcements;
}

export function useCourseApplications(includeAllForStaff = false) {
  const { profile, can } = useAuth();
  const [applications, setApplications] = useState<CourseApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const staffMode = includeAllForStaff && (can('courses:manage') || can('users:approve'));

  useEffect(() => {
    if (!profile?.uid) {
      setApplications([]);
      setLoading(false);
      return;
    }
    const q = staffMode
      ? query(collection(db, 'courseApplications'))
      : query(collection(db, 'courseApplications'), where('uid', '==', profile.uid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as CourseApplication)
          .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        setApplications(list);
        setLoading(false);
      },
      (err) => {
        console.error('Failed to load course applications:', err);
        setLoading(false);
      }
    );
    return () => unsub();
  }, [profile?.uid, staffMode]);

  return { applications, loading };
}
