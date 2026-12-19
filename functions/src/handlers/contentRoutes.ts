import {
  Announcement,
  AssignmentSubmission,
  Category,
  Course,
  CourseApplication,
  LearningNode,
  LearningPath,
  NodePayloadSchema,
  RelationshipPayloadSchema,
} from '@genz-lms/shared';
import { FieldValue } from 'firebase-admin/firestore';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../config/firebase';
import { recordAuditLog } from '../services/audit';
import { HttpError, authenticateRequest, handleRouteError } from '../services/auth';
import { runScheduledPublishing } from '../services/publishing';

export const contentRouter = Router();

function slugify(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
}

async function upsertTags(tagNames: string[]): Promise<void> {
  const nowIso = new Date().toISOString();
  for (const raw of tagNames) {
    const clean = raw.trim();
    if (!clean) continue;
    const slug = slugify(clean);
    if (!slug) continue;
    const ref = db.collection('tags').doc(slug);
    const snap = await ref.get();
    if (!snap.exists) {
      await ref.set({
        id: slug,
        name: clean,
        slug,
        usageCount: 1,
        createdAt: nowIso,
      });
    } else {
      await ref.update({
        usageCount: ((snap.data()?.usageCount as number) || 0) + 1,
      });
    }
  }
}

// -----------------------------------------------------------------------------
// Learning Nodes
// -----------------------------------------------------------------------------

contentRouter.post('/nodes', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, { requiredPermission: 'content:create' });
    const parsed = NodePayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid node payload');
    }

    const data = parsed.data;
    if (data.status === 'published' && !['owner', 'admin', 'content_manager'].includes(actor.profile!.role)) {
      throw new HttpError(403, 'FORBIDDEN', 'You do not have permission to publish.');
    }
    if (data.status === 'scheduled' && !data.scheduledPublishAt) {
      throw new HttpError(400, 'MISSING_SCHEDULE_DATE', 'Scheduled content requires scheduledPublishAt.');
    }

    const catSnap = await db.collection('categories').doc(data.categoryId).get();
    const categoryName = catSnap.exists ? (catSnap.data()?.name as string) : undefined;

    const nowIso = new Date().toISOString();
    const ref = db.collection('nodes').doc();

    const node: LearningNode = {
      id: ref.id,
      title: data.title,
      slug: slugify(data.title) || ref.id,
      shortDescription: data.shortDescription,
      fullDescription: data.fullDescription,
      contentType: data.contentType,
      categoryId: data.categoryId,
      categoryName,
      subcategory: data.subcategory,
      tags: data.tags,
      difficulty: data.difficulty,
      featuredImageMediaId: data.featuredImageMediaId,
      associatedMediaIds: data.associatedMediaIds,
      primaryVideoMediaId: data.primaryVideoMediaId,
      externalReferences: data.externalReferences,
      learningNotes: data.learningNotes,
      authorUid: actor.uid,
      authorName: actor.profile!.displayName,
      createdAt: nowIso,
      updatedAt: nowIso,
      publishedAt: data.status === 'published' ? nowIso : undefined,
      scheduledPublishAt: data.scheduledPublishAt || undefined,
      status: data.status,
      visibility: data.visibility,
      allowedRoles: data.allowedRoles,
      targetAudience: data.targetAudience,
      estimatedMinutes: data.estimatedMinutes,
      isFeatured: data.isFeatured,
      featuredDate: data.isFeatured ? nowIso.slice(0, 10) : undefined,
      relatedNodeIds: data.relatedNodeIds,
      prerequisiteNodeIds: data.prerequisiteNodeIds,
      nextRecommendedNodeIds: data.nextRecommendedNodeIds,
      displayOrder: data.displayOrder,
      viewCount: 0,
      completionCount: 0,
      revision: 1,
    };

    await ref.set(node);
    await ref.collection('revisions').doc('rev_1').set({
      id: 'rev_1',
      nodeId: ref.id,
      revision: 1,
      snapshot: node,
      editedBy: actor.uid,
      editedByName: actor.profile!.displayName,
      summary: 'Initial creation',
      createdAt: nowIso,
    });

    await upsertTags(data.tags);

    // Sync associatedNodeIds on referenced media items
    for (const mediaId of data.associatedMediaIds) {
      const mRef = db.collection('media').doc(mediaId);
      const mSnap = await mRef.get();
      if (mSnap.exists) {
        const existingNodes = (mSnap.data()?.associatedNodeIds as string[]) || [];
        if (!existingNodes.includes(ref.id)) {
          await mRef.update({ associatedNodeIds: [...existingNodes, ref.id], updatedAt: nowIso });
        }
      }
    }

    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.profile!.role,
      action: data.status === 'published' ? 'node.created_and_published' : 'node.created',
      targetType: 'node',
      targetId: ref.id,
      metadata: { title: node.title, status: node.status },
    });

    res.status(201).json({ node });
  } catch (err) {
    handleRouteError(res, err);
  }
});

contentRouter.patch('/nodes/:id', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, { requiredPermission: 'content:edit' });
    const parsed = NodePayloadSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid update');
    }

    const ref = db.collection('nodes').doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists) {
      throw new HttpError(404, 'NOT_FOUND', 'Learning node not found.');
    }

    const existing = snap.data() as LearningNode;
    const data = parsed.data;
    const nowIso = new Date().toISOString();
    const nextRevision = (existing.revision || 1) + 1;

    let categoryName = existing.categoryName;
    if (data.categoryId && data.categoryId !== existing.categoryId) {
      const catSnap = await db.collection('categories').doc(data.categoryId).get();
      categoryName = catSnap.exists ? (catSnap.data()?.name as string) : undefined;
    }

    const nextStatus = data.status ?? existing.status;
    const publishedAt =
      nextStatus === 'published' && !existing.publishedAt ? nowIso : existing.publishedAt;

    const updated: LearningNode = {
      ...existing,
      ...data,
      scheduledPublishAt:
        data.scheduledPublishAt === null
          ? undefined
          : data.scheduledPublishAt ?? existing.scheduledPublishAt,
      slug: data.title ? slugify(data.title) || existing.slug : existing.slug,
      categoryName,
      publishedAt,
      featuredDate:
        data.isFeatured === true && !existing.featuredDate
          ? nowIso.slice(0, 10)
          : existing.featuredDate,
      updatedAt: nowIso,
      revision: nextRevision,
    };

    await ref.set(updated);
    await ref.collection('revisions').doc(`rev_${nextRevision}`).set({
      id: `rev_${nextRevision}`,
      nodeId: ref.id,
      revision: nextRevision,
      snapshot: updated,
      editedBy: actor.uid,
      editedByName: actor.profile!.displayName,
      summary: typeof req.body?.revisionSummary === 'string' ? req.body.revisionSummary : 'Updated node',
      createdAt: nowIso,
    });

    if (data.tags) {
      await upsertTags(data.tags);
    }

    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.profile!.role,
      action: 'node.edited',
      targetType: 'node',
      targetId: ref.id,
      metadata: { title: updated.title, status: updated.status, revision: nextRevision },
    });

    res.json({ node: updated });
  } catch (err) {
    handleRouteError(res, err);
  }
});

contentRouter.post('/nodes/:id/publish', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, { requiredPermission: 'content:publish' });
    const ref = db.collection('nodes').doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists) throw new HttpError(404, 'NOT_FOUND', 'Learning node not found.');

    const nowIso = new Date().toISOString();
    await ref.update({
      status: 'published',
      publishedAt: nowIso,
      updatedAt: nowIso,
    });

    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.profile!.role,
      action: 'node.published',
      targetType: 'node',
      targetId: req.params.id,
    });

    res.json({ ok: true, status: 'published', publishedAt: nowIso });
  } catch (err) {
    handleRouteError(res, err);
  }
});

contentRouter.post('/nodes/:id/archive', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, { requiredPermission: 'content:publish' });
    const ref = db.collection('nodes').doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists) throw new HttpError(404, 'NOT_FOUND', 'Learning node not found.');

    const nowIso = new Date().toISOString();
    await ref.update({ status: 'archived', updatedAt: nowIso });

    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.profile!.role,
      action: 'node.archived',
      targetType: 'node',
      targetId: req.params.id,
    });

    res.json({ ok: true, status: 'archived' });
  } catch (err) {
    handleRouteError(res, err);
  }
});

contentRouter.post('/nodes/:id/duplicate', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, { requiredPermission: 'content:create' });
    const snap = await db.collection('nodes').doc(req.params.id).get();
    if (!snap.exists) throw new HttpError(404, 'NOT_FOUND', 'Learning node not found.');

    const orig = snap.data() as LearningNode;
    const nowIso = new Date().toISOString();
    const copyRef = db.collection('nodes').doc();
    const copy: LearningNode = {
      ...orig,
      id: copyRef.id,
      title: `${orig.title} (Copy)`,
      slug: `${orig.slug}-copy`,
      status: 'draft',
      publishedAt: undefined,
      scheduledPublishAt: undefined,
      isFeatured: false,
      viewCount: 0,
      completionCount: 0,
      authorUid: actor.uid,
      authorName: actor.profile!.displayName,
      createdAt: nowIso,
      updatedAt: nowIso,
      revision: 1,
    };

    await copyRef.set(copy);
    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.profile!.role,
      action: 'node.duplicated',
      targetType: 'node',
      targetId: copyRef.id,
      metadata: { sourceNodeId: req.params.id },
    });

    res.status(201).json({ node: copy });
  } catch (err) {
    handleRouteError(res, err);
  }
});

contentRouter.delete('/nodes/:id', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, { requiredPermission: 'content:delete' });
    const ref = db.collection('nodes').doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists) throw new HttpError(404, 'NOT_FOUND', 'Learning node not found.');

    // Delete associated relationships referencing this node
    const [srcRels, tgtRels] = await Promise.all([
      db.collection('relationships').where('sourceNodeId', '==', req.params.id).get(),
      db.collection('relationships').where('targetNodeId', '==', req.params.id).get(),
    ]);
    const batch = db.batch();
    srcRels.docs.forEach((d) => batch.delete(d.ref));
    tgtRels.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(ref);
    await batch.commit();

    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.profile!.role,
      action: 'node.deleted',
      targetType: 'node',
      targetId: req.params.id,
    });

    res.json({ ok: true });
  } catch (err) {
    handleRouteError(res, err);
  }
});

contentRouter.get('/nodes/:id/revisions', async (req, res) => {
  try {
    await authenticateRequest(req, { requiredPermission: 'content:edit' });
    const snap = await db
      .collection('nodes')
      .doc(req.params.id)
      .collection('revisions')
      .orderBy('revision', 'desc')
      .limit(50)
      .get();
    res.json({ revisions: snap.docs.map((d) => d.data()) });
  } catch (err) {
    handleRouteError(res, err);
  }
});

contentRouter.post('/nodes/:id/view', async (req, res) => {
  try {
    await authenticateRequest(req, { requiredPermission: 'lms:read_published' });
    const ref = db.collection('nodes').doc(req.params.id);
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) return;
      const count = (snap.data()?.viewCount as number) || 0;
      tx.update(ref, { viewCount: count + 1 });
    });
    res.json({ ok: true });
  } catch (err) {
    handleRouteError(res, err);
  }
});

// -----------------------------------------------------------------------------
// Relationships (Knowledge Graph)
// -----------------------------------------------------------------------------

contentRouter.post('/relationships', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, {
      requiredPermission: 'content:manage_relationships',
    });
    const parsed = RelationshipPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid relationship');
    }

    const { sourceNodeId, targetNodeId, relationshipType, description } = parsed.data;
    if (sourceNodeId === targetNodeId) {
      throw new HttpError(400, 'SELF_RELATIONSHIP', 'A node cannot link to itself.');
    }

    const relId = `${sourceNodeId}__${relationshipType}__${targetNodeId}`;
    const rel = {
      id: relId,
      sourceNodeId,
      targetNodeId,
      relationshipType,
      description: description || '',
      createdBy: actor.uid,
      createdAt: new Date().toISOString(),
    };

    await db.collection('relationships').doc(relId).set(rel);

    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.profile!.role,
      action: 'relationship.created',
      targetType: 'relationship',
      targetId: relId,
      metadata: { sourceNodeId, targetNodeId, relationshipType },
    });

    res.status(201).json({ relationship: rel });
  } catch (err) {
    handleRouteError(res, err);
  }
});

contentRouter.delete('/relationships/:id', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, {
      requiredPermission: 'content:manage_relationships',
    });
    await db.collection('relationships').doc(req.params.id).delete();

    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.profile!.role,
      action: 'relationship.deleted',
      targetType: 'relationship',
      targetId: req.params.id,
    });

    res.json({ ok: true });
  } catch (err) {
    handleRouteError(res, err);
  }
});

// -----------------------------------------------------------------------------
// Courses & Learning Paths
// -----------------------------------------------------------------------------

const CourseSchema = z.object({
  title: z.string().min(2).max(200),
  shortDescription: z.string().min(5).max(500),
  fullDescription: z.string().min(1).max(20000),
  categoryId: z.string().min(1),
  tags: z.array(z.string()).default([]),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']),
  thumbnailMediaId: z.string().optional(),
  modules: z
    .array(
      z.object({
        id: z.string().min(1),
        title: z.string().min(1),
        description: z.string().optional(),
        order: z.number().int(),
        nodeIds: z.array(z.string()),
      })
    )
    .default([]),
  allowedPages: z.array(z.string().max(100)).max(50).optional(),
  landingPage: z.string().max(200).optional(),
  status: z.enum(['draft', 'scheduled', 'published', 'archived', 'hidden', 'restricted']),
  scheduledPublishAt: z.string().datetime().optional().nullable(),
  estimatedMinutes: z.number().int().min(1).default(60),
  isFeatured: z.boolean().default(false),
});

contentRouter.post('/courses', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, { requiredPermission: 'courses:manage' });
    const parsed = CourseSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid course');
    }

    const d = parsed.data;
    const nowIso = new Date().toISOString();
    const ref = db.collection('courses').doc();
    const nodeIds = Array.from(new Set(d.modules.flatMap((m) => m.nodeIds)));

    const course: Course = {
      id: ref.id,
      ...d,
      scheduledPublishAt: d.scheduledPublishAt || undefined,
      publishedAt: d.status === 'published' ? nowIso : undefined,
      nodeIds,
      instructorUid: actor.uid,
      instructorName: actor.profile!.displayName,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await ref.set(course);
    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.profile!.role,
      action: 'course.created',
      targetType: 'course',
      targetId: ref.id,
      metadata: { title: course.title, status: course.status },
    });
    res.status(201).json({ course });
  } catch (err) {
    handleRouteError(res, err);
  }
});

contentRouter.patch('/courses/:id', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, { requiredPermission: 'courses:manage' });
    const parsed = CourseSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid course');
    }
    const ref = db.collection('courses').doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists) throw new HttpError(404, 'NOT_FOUND', 'Course not found.');
    const existing = snap.data() as Course;
    const nowIso = new Date().toISOString();
    const modules = parsed.data.modules ?? existing.modules;
    const nextStatus = parsed.data.status ?? existing.status;

    const updated: Course = {
      ...existing,
      ...parsed.data,
      scheduledPublishAt:
        parsed.data.scheduledPublishAt === null
          ? undefined
          : parsed.data.scheduledPublishAt ?? existing.scheduledPublishAt,
      modules,
      nodeIds: Array.from(new Set(modules.flatMap((m) => m.nodeIds))),
      publishedAt: nextStatus === 'published' && !existing.publishedAt ? nowIso : existing.publishedAt,
      updatedAt: nowIso,
    };
    await ref.set(updated);
    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.profile!.role,
      action: 'course.updated',
      targetType: 'course',
      targetId: ref.id,
    });
    res.json({ course: updated });
  } catch (err) {
    handleRouteError(res, err);
  }
});

contentRouter.delete('/courses/:id', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, { requiredPermission: 'courses:manage' });
    await db.collection('courses').doc(req.params.id).delete();
    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.profile!.role,
      action: 'course.deleted',
      targetType: 'course',
      targetId: req.params.id,
    });
    res.json({ ok: true });
  } catch (err) {
    handleRouteError(res, err);
  }
});

// -----------------------------------------------------------------------------
// Course Applications (Multi-course self-application + Admin approval)
// -----------------------------------------------------------------------------

contentRouter.post('/courses/:id/apply', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, { requiredPermission: 'lms:read_published' });
    const courseId = req.params.id;
    const courseSnap = await db.collection('courses').doc(courseId).get();
    if (!courseSnap.exists) {
      throw new HttpError(404, 'NOT_FOUND', 'Course not found.');
    }
    const course = courseSnap.data() as Course;
    if (course.status !== 'published') {
      throw new HttpError(400, 'COURSE_UNAVAILABLE', 'This course is not open for applications.');
    }

    const enrolled = actor.profile?.enrolledCourseIds || [];
    if (enrolled.includes(courseId)) {
      throw new HttpError(409, 'ALREADY_ENROLLED', 'You are already enrolled in this course.');
    }

    const existingPending = await db
      .collection('courseApplications')
      .where('uid', '==', actor.uid)
      .where('courseId', '==', courseId)
      .where('status', '==', 'pending')
      .limit(1)
      .get();
    if (!existingPending.empty) {
      throw new HttpError(409, 'APPLICATION_PENDING', 'You already have a pending application for this course.');
    }

    const msgSchema = z.object({ message: z.string().max(500).optional() });
    const parsed = msgSchema.safeParse(req.body || {});
    const message = parsed.success ? parsed.data.message?.trim() : undefined;

    const nowIso = new Date().toISOString();
    const ref = db.collection('courseApplications').doc();
    const application: CourseApplication = {
      id: ref.id,
      uid: actor.uid,
      userEmail: actor.email,
      userDisplayName: actor.profile?.displayName || actor.email,
      courseId,
      courseTitle: course.title,
      ...(message ? { message } : {}),
      status: 'pending',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await ref.set(application);

    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.profile!.role,
      action: 'course.application_submitted',
      targetType: 'courseApplication',
      targetId: ref.id,
      metadata: { courseId, courseTitle: course.title },
    });

    res.status(201).json({ application });
  } catch (err) {
    handleRouteError(res, err);
  }
});

contentRouter.get('/course-applications', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, { requiredPermission: 'lms:read_published' });
    const isManager = ['owner', 'admin', 'content_manager'].includes(actor.profile!.role);
    const snap = isManager
      ? await db.collection('courseApplications').orderBy('createdAt', 'desc').limit(300).get()
      : await db
          .collection('courseApplications')
          .where('uid', '==', actor.uid)
          .orderBy('createdAt', 'desc')
          .limit(100)
          .get();
    res.json({ applications: snap.docs.map((d) => d.data()) });
  } catch (err) {
    handleRouteError(res, err);
  }
});

contentRouter.post('/course-applications/:id/approve', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, { requiredPermission: 'courses:manage' });
    const appRef = db.collection('courseApplications').doc(req.params.id);
    const appSnap = await appRef.get();
    if (!appSnap.exists) {
      throw new HttpError(404, 'NOT_FOUND', 'Course application not found.');
    }

    const appData = appSnap.data() as CourseApplication;
    const nowIso = new Date().toISOString();
    const userRef = db.collection('users').doc(appData.uid);

    await Promise.all([
      appRef.update({
        status: 'approved',
        reviewedBy: actor.uid,
        reviewedByName: actor.profile!.displayName,
        updatedAt: nowIso,
      }),
      userRef.update({
        enrolledCourseIds: FieldValue.arrayUnion(appData.courseId),
        updatedAt: nowIso,
      }),
    ]);

    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.profile!.role,
      action: 'course.application_approved',
      targetType: 'courseApplication',
      targetId: req.params.id,
      metadata: { uid: appData.uid, courseId: appData.courseId, courseTitle: appData.courseTitle },
    });

    res.json({ ok: true, status: 'approved' });
  } catch (err) {
    handleRouteError(res, err);
  }
});

contentRouter.post('/course-applications/:id/reject', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, { requiredPermission: 'courses:manage' });
    const appRef = db.collection('courseApplications').doc(req.params.id);
    const appSnap = await appRef.get();
    if (!appSnap.exists) {
      throw new HttpError(404, 'NOT_FOUND', 'Course application not found.');
    }

    const appData = appSnap.data() as CourseApplication;
    const nowIso = new Date().toISOString();
    await appRef.update({
      status: 'rejected',
      reviewedBy: actor.uid,
      reviewedByName: actor.profile!.displayName,
      updatedAt: nowIso,
    });

    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.profile!.role,
      action: 'course.application_rejected',
      targetType: 'courseApplication',
      targetId: req.params.id,
      metadata: { uid: appData.uid, courseId: appData.courseId },
    });

    res.json({ ok: true, status: 'rejected' });
  } catch (err) {
    handleRouteError(res, err);
  }
});

// -----------------------------------------------------------------------------
// Assignments (Tasks with file uploads: PPT, PDF, Video, Screenshots, Docs)
// -----------------------------------------------------------------------------

const AssignmentSubmitSchema = z.object({
  assignmentTitle: z.string().min(1).max(200),
  pageSlug: z.string().max(120).default(''),
  textAnswer: z.string().max(20000).optional(),
  files: z
    .array(
      z.object({
        id: z.string().min(1).max(100),
        fileName: z.string().min(1).max(240),
        mimeType: z.string().max(150).default('application/octet-stream'),
        sizeBytes: z.number().int().min(0).max(2 * 1024 * 1024 * 1024),
        dataUrl: z.string().max(1_500_000).optional(), // inline storage for small files/screenshots/PDFs/PPTs
        driveFileId: z.string().max(200).optional(),
        mediaId: z.string().max(200).optional(),
      })
    )
    .max(20)
    .default([]),
});

contentRouter.post('/assignments/:assignmentId/submit', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, { requiredPermission: 'lms:read_published' });
    const parsed = AssignmentSubmitSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid submission');
    }

    const { assignmentTitle, pageSlug, textAnswer, files } = parsed.data;
    if (!textAnswer?.trim() && files.length === 0) {
      throw new HttpError(400, 'EMPTY_SUBMISSION', 'Please provide a written answer or attach at least one file.');
    }

    const docId = `${req.params.assignmentId}__${actor.uid}`;
    const ref = db.collection('assignmentSubmissions').doc(docId);
    const existingSnap = await ref.get();
    const nowIso = new Date().toISOString();

    const submission: AssignmentSubmission = {
      id: docId,
      assignmentId: req.params.assignmentId,
      assignmentTitle,
      pageSlug,
      uid: actor.uid,
      userDisplayName: actor.profile?.displayName || actor.email,
      userEmail: actor.email,
      ...(textAnswer?.trim() ? { textAnswer: textAnswer.trim() } : {}),
      files,
      status: 'submitted',
      submittedAt: existingSnap.exists
        ? (existingSnap.data()?.submittedAt as string) || nowIso
        : nowIso,
      updatedAt: nowIso,
    };

    await ref.set(submission);

    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.profile!.role,
      action: 'assignment.submitted',
      targetType: 'assignmentSubmission',
      targetId: docId,
      metadata: {
        assignmentId: req.params.assignmentId,
        assignmentTitle,
        fileCount: files.length,
      },
    });

    res.status(201).json({ submission });
  } catch (err) {
    handleRouteError(res, err);
  }
});

contentRouter.get('/assignments/:assignmentId/submissions', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, { requiredPermission: 'lms:read_published' });
    const isManager = ['owner', 'admin', 'content_manager'].includes(actor.profile!.role);
    const snap = isManager
      ? await db
          .collection('assignmentSubmissions')
          .where('assignmentId', '==', req.params.assignmentId)
          .get()
      : await db
          .collection('assignmentSubmissions')
          .where('assignmentId', '==', req.params.assignmentId)
          .where('uid', '==', actor.uid)
          .get();

    const submissions = snap.docs
      .map((d) => d.data() as AssignmentSubmission)
      .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));

    res.json({ submissions });
  } catch (err) {
    handleRouteError(res, err);
  }
});

contentRouter.patch('/assignment-submissions/:id/review', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, { requiredPermission: 'courses:manage' });
    const schema = z.object({
      status: z.enum(['submitted', 'graded', 'needs_revision']),
      grade: z.number().min(0).max(10000).optional(),
      feedback: z.string().max(4000).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid review');
    }

    const ref = db.collection('assignmentSubmissions').doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists) {
      throw new HttpError(404, 'NOT_FOUND', 'Submission not found.');
    }

    const nowIso = new Date().toISOString();
    const updates: Partial<AssignmentSubmission> = {
      status: parsed.data.status,
      ...(parsed.data.grade !== undefined ? { grade: parsed.data.grade } : {}),
      ...(parsed.data.feedback !== undefined ? { feedback: parsed.data.feedback } : {}),
      updatedAt: nowIso,
    };
    await ref.update(updates);

    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.profile!.role,
      action: 'assignment.reviewed',
      targetType: 'assignmentSubmission',
      targetId: req.params.id,
      metadata: { status: parsed.data.status, grade: parsed.data.grade ?? null },
    });

    res.json({ ok: true, ...updates });
  } catch (err) {
    handleRouteError(res, err);
  }
});

const LearningPathSchema = z.object({
  title: z.string().min(2).max(200),
  description: z.string().min(5).max(5000),
  categoryId: z.string().min(1),
  tags: z.array(z.string()).default([]),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']),
  thumbnailMediaId: z.string().optional(),
  orderedNodeIds: z.array(z.string()).default([]),
  targetAudience: z.string().default('All Learners'),
  visibility: z.enum(['all_members', 'role_restricted', 'admins_only']).default('all_members'),
  status: z.enum(['draft', 'scheduled', 'published', 'archived', 'hidden', 'restricted']),
  estimatedMinutes: z.number().int().min(1).default(120),
  isFeatured: z.boolean().default(false),
});

contentRouter.post('/learning-paths', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, { requiredPermission: 'courses:manage' });
    const parsed = LearningPathSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid learning path');
    }
    const nowIso = new Date().toISOString();
    const ref = db.collection('learningPaths').doc();
    const path: LearningPath = {
      id: ref.id,
      ...parsed.data,
      createdBy: actor.uid,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    await ref.set(path);
    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.profile!.role,
      action: 'learning_path.created',
      targetType: 'learningPath',
      targetId: ref.id,
    });
    res.status(201).json({ learningPath: path });
  } catch (err) {
    handleRouteError(res, err);
  }
});

contentRouter.patch('/learning-paths/:id', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, { requiredPermission: 'courses:manage' });
    const parsed = LearningPathSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid update');
    }
    const ref = db.collection('learningPaths').doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists) throw new HttpError(404, 'NOT_FOUND', 'Learning path not found.');
    const updated = {
      ...(snap.data() as LearningPath),
      ...parsed.data,
      updatedAt: new Date().toISOString(),
    };
    await ref.set(updated);
    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.profile!.role,
      action: 'learning_path.updated',
      targetType: 'learningPath',
      targetId: ref.id,
    });
    res.json({ learningPath: updated });
  } catch (err) {
    handleRouteError(res, err);
  }
});

contentRouter.delete('/learning-paths/:id', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, { requiredPermission: 'courses:manage' });
    await db.collection('learningPaths').doc(req.params.id).delete();
    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.profile!.role,
      action: 'learning_path.deleted',
      targetType: 'learningPath',
      targetId: req.params.id,
    });
    res.json({ ok: true });
  } catch (err) {
    handleRouteError(res, err);
  }
});

// -----------------------------------------------------------------------------
// Categories & Announcements
// -----------------------------------------------------------------------------

contentRouter.post('/categories', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, { requiredPermission: 'categories:manage' });
    const schema = z.object({
      name: z.string().min(2).max(100),
      description: z.string().max(400).optional(),
      parentId: z.string().optional(),
      displayOrder: z.number().int().default(0),
      color: z.string().max(30).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid category');
    }
    const nowIso = new Date().toISOString();
    const slug = slugify(parsed.data.name) || db.collection('categories').doc().id;
    const category: Category = {
      id: slug,
      name: parsed.data.name,
      slug,
      description: parsed.data.description,
      parentId: parsed.data.parentId,
      displayOrder: parsed.data.displayOrder,
      color: parsed.data.color,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    await db.collection('categories').doc(slug).set(category);
    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.profile!.role,
      action: 'category.created',
      targetType: 'category',
      targetId: slug,
    });
    res.status(201).json({ category });
  } catch (err) {
    handleRouteError(res, err);
  }
});

contentRouter.delete('/categories/:id', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, { requiredPermission: 'categories:manage' });
    await db.collection('categories').doc(req.params.id).delete();
    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.profile!.role,
      action: 'category.deleted',
      targetType: 'category',
      targetId: req.params.id,
    });
    res.json({ ok: true });
  } catch (err) {
    handleRouteError(res, err);
  }
});

contentRouter.post('/announcements', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, { requiredPermission: 'announcements:manage' });
    const schema = z.object({
      title: z.string().min(2).max(200),
      body: z.string().min(2).max(10000),
      audience: z.enum(['all', 'learners', 'staff']).default('all'),
      courseIds: z.array(z.string().max(128)).max(50).optional().default([]),
      priority: z.enum(['normal', 'important', 'urgent']).default('normal'),
      isFeatured: z.boolean().default(false),
      status: z.enum(['draft', 'scheduled', 'published', 'archived']).default('published'),
      scheduledPublishAt: z.string().datetime().optional().nullable(),
      expiresAt: z.string().datetime().optional().nullable(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid announcement');
    }

    const nowIso = new Date().toISOString();
    const ref = db.collection('announcements').doc();
    const announcement: Announcement = {
      id: ref.id,
      title: parsed.data.title,
      body: parsed.data.body,
      audience: parsed.data.audience,
      courseIds: Array.from(new Set(parsed.data.courseIds || [])),
      priority: parsed.data.priority,
      isFeatured: parsed.data.isFeatured,
      status: parsed.data.status,
      publishedAt: parsed.data.status === 'published' ? nowIso : undefined,
      scheduledPublishAt: parsed.data.scheduledPublishAt || undefined,
      expiresAt: parsed.data.expiresAt || undefined,
      authorUid: actor.uid,
      authorName: actor.profile!.displayName,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await ref.set(announcement);
    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.profile!.role,
      action: 'announcement.created',
      targetType: 'announcement',
      targetId: ref.id,
    });
    res.status(201).json({ announcement });
  } catch (err) {
    handleRouteError(res, err);
  }
});

contentRouter.delete('/announcements/:id', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, { requiredPermission: 'announcements:manage' });
    await db.collection('announcements').doc(req.params.id).delete();
    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.profile!.role,
      action: 'announcement.deleted',
      targetType: 'announcement',
      targetId: req.params.id,
    });
    res.json({ ok: true });
  } catch (err) {
    handleRouteError(res, err);
  }
});

contentRouter.post('/publishing/run', async (req, res) => {
  try {
    await authenticateRequest(req, { requiredPermission: 'content:publish' });
    const counts = await runScheduledPublishing();
    res.json(counts);
  } catch (err) {
    handleRouteError(res, err);
  }
});
