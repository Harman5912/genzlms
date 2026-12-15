import { deleteDoc, doc, setDoc } from 'firebase/firestore';
import { Bookmark, LearningProgress } from '@genz-lms/shared';
import { db } from './firebase';

export async function toggleBookmark(params: {
  uid: string;
  resourceType: Bookmark['resourceType'];
  resourceId: string;
  isCurrentlyBookmarked: boolean;
}): Promise<boolean> {
  const id = `${params.uid}_${params.resourceType}_${params.resourceId}`;
  const ref = doc(db, 'bookmarks', id);

  if (params.isCurrentlyBookmarked) {
    await deleteDoc(ref);
    return false;
  }

  const bookmark: Bookmark = {
    id,
    uid: params.uid,
    resourceType: params.resourceType,
    resourceId: params.resourceId,
    createdAt: new Date().toISOString(),
  };
  await setDoc(ref, bookmark);
  return true;
}

export async function saveNodeProgress(params: {
  uid: string;
  nodeId: string;
  videoPositionSeconds?: number;
  videoDurationSeconds?: number;
  progressPercent?: number;
  completed?: boolean;
  existing?: LearningProgress;
  courseId?: string;
  learningPathId?: string;
}): Promise<void> {
  const id = `${params.uid}_${params.nodeId}`;
  const ref = doc(db, 'progress', id);
  const nowIso = new Date().toISOString();

  const completed = params.completed ?? params.existing?.completed ?? false;
  const pct = completed
    ? 100
    : Math.max(
        params.existing?.progressPercent ?? 0,
        params.progressPercent ?? 0
      );

  const payload: LearningProgress = {
    id,
    uid: params.uid,
    nodeId: params.nodeId,
    ...(params.courseId ? { courseId: params.courseId } : params.existing?.courseId ? { courseId: params.existing.courseId } : {}),
    ...(params.learningPathId ? { learningPathId: params.learningPathId } : params.existing?.learningPathId ? { learningPathId: params.existing.learningPathId } : {}),
    videoPositionSeconds: params.videoPositionSeconds ?? params.existing?.videoPositionSeconds ?? 0,
    videoDurationSeconds: params.videoDurationSeconds ?? params.existing?.videoDurationSeconds ?? 0,
    progressPercent: Math.min(100, Math.round(pct)),
    completed,
    ...(completed ? { completedAt: params.existing?.completedAt ?? nowIso } : {}),
    lastAccessedAt: nowIso,
    totalTimeSpentSeconds: (params.existing?.totalTimeSpentSeconds ?? 0) + 5,
  };

  await setDoc(ref, payload, { merge: true });
}
