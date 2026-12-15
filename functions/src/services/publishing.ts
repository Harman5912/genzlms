import { db } from '../config/firebase';
import { recordAuditLog } from './audit';

let lastAutoCheckMs = 0;

export async function maybeRunScheduledPublishing(): Promise<void> {
  const now = Date.now();
  if (now - lastAutoCheckMs < 60_000) return;
  lastAutoCheckMs = now;
  await runScheduledPublishing(new Date(now).toISOString()).catch(() => undefined);
}

export async function runScheduledPublishing(nowIso = new Date().toISOString()): Promise<{
  publishedNodes: number;
  publishedCourses: number;
  publishedAnnouncements: number;
}> {
  const collections: Array<{ name: 'nodes' | 'courses' | 'announcements'; key: string }> = [
    { name: 'nodes', key: 'publishedNodes' },
    { name: 'courses', key: 'publishedCourses' },
    { name: 'announcements', key: 'publishedAnnouncements' },
  ];

  const counts = {
    publishedNodes: 0,
    publishedCourses: 0,
    publishedAnnouncements: 0,
  };

  for (const col of collections) {
    const snap = await db
      .collection(col.name)
      .where('status', '==', 'scheduled')
      .where('scheduledPublishAt', '<=', nowIso)
      .get();

    if (snap.empty) continue;

    const batch = db.batch();
    for (const doc of snap.docs) {
      batch.update(doc.ref, {
        status: 'published',
        publishedAt: nowIso,
        updatedAt: nowIso,
      });

      if (col.name === 'nodes') counts.publishedNodes += 1;
      if (col.name === 'courses') counts.publishedCourses += 1;
      if (col.name === 'announcements') counts.publishedAnnouncements += 1;
    }

    await batch.commit();

    for (const doc of snap.docs) {
      await recordAuditLog({
        actorUid: 'system',
        actorRole: 'system',
        action: `${col.name}.scheduled_published`,
        targetType: col.name,
        targetId: doc.id,
        metadata: { publishedAt: nowIso },
      });
    }
  }

  return counts;
}
