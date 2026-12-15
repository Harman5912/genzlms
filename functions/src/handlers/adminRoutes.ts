import { LearningNode, MediaItem, SystemSettings, UserProfile } from '@genz-lms/shared';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../config/firebase';
import { recordAuditLog } from '../services/audit';
import { HttpError, authenticateRequest, handleRouteError } from '../services/auth';
import { getDriveIntegrationStatus } from '../services/driveOAuth';

export const adminRouter = Router();

adminRouter.get('/analytics', async (req, res) => {
  try {
    await authenticateRequest(req, { requiredPermission: 'analytics:view_platform' });

    const [usersSnap, nodesSnap, mediaSnap, coursesSnap, pathsSnap, progressSnap, uploadsSnap, driveStatus] =
      await Promise.all([
        db.collection('users').get(),
        db.collection('nodes').get(),
        db.collection('media').get(),
        db.collection('courses').get(),
        db.collection('learningPaths').get(),
        db.collection('progress').get(),
        db.collection('uploadJobs').orderBy('createdAt', 'desc').limit(20).get(),
        getDriveIntegrationStatus(),
      ]);

    const users = usersSnap.docs.map((d) => d.data() as UserProfile);
    const nodes = nodesSnap.docs.map((d) => d.data() as LearningNode);
    const media = mediaSnap.docs.map((d) => d.data() as MediaItem);

    const sevenDaysAgo = new Date(Date.now() - 7 * 86_400_000).toISOString();

    const activeUsers = users.filter((u) => u.status === 'active').length;
    const pendingUsers = users.filter(
      (u) => u.status === 'pending_approval' || u.status === 'pending_verification'
    ).length;
    const newUsersLast7Days = users.filter((u) => u.createdAt >= sevenDaysAgo).length;

    const publishedNodes = nodes.filter((n) => n.status === 'published');
    const scheduledNodes = nodes.filter((n) => n.status === 'scheduled');
    const availableMedia = media.filter((m) => m.status === 'available');

    const popularNodes = [...publishedNodes]
      .sort((a, b) => (b.viewCount || 0) - (a.viewCount || 0))
      .slice(0, 8)
      .map((n) => ({
        id: n.id,
        title: n.title,
        contentType: n.contentType,
        viewCount: n.viewCount || 0,
        completionCount: n.completionCount || 0,
      }));

    const completedProgressCount = progressSnap.docs.filter((d) => d.data()?.completed === true).length;

    res.json({
      totals: {
        totalUsers: users.length,
        activeUsers,
        pendingUsers,
        newUsersLast7Days,
        totalNodes: nodes.length,
        publishedNodes: publishedNodes.length,
        scheduledNodes: scheduledNodes.length,
        totalMedia: availableMedia.length,
        totalMediaBytes: availableMedia.reduce((sum, m) => sum + (m.sizeBytes || 0), 0),
        totalCourses: coursesSnap.size,
        totalLearningPaths: pathsSnap.size,
        totalProgressRecords: progressSnap.size,
        completedResourcesCount: completedProgressCount,
      },
      popularNodes,
      recentUploads: uploadsSnap.docs.map((d) => d.data()),
      driveStatus,
    });
  } catch (err) {
    handleRouteError(res, err);
  }
});

adminRouter.patch('/settings', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, { requiredPermission: 'settings:manage' });
    const schema = z.object({
      branding: z
        .object({
          schoolName: z.string().min(2).max(120),
          tagline: z.string().max(240),
          primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
          accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
          logoMediaId: z.string().optional(),
          logoUrl: z.string().optional(),
        })
        .optional(),
      uploadRestrictions: z
        .object({
          maxFileSizeBytes: z.number().int().min(1024 * 1024).max(5 * 1024 * 1024 * 1024),
          allowLearnerUploads: z.boolean(),
          learnerUploadFolderId: z.string().optional(),
          allowedMimePrefixes: z.array(z.string()).default(['video/', 'image/', 'application/', 'audio/', 'text/']),
        })
        .optional(),
      requireEmailVerification: z.boolean().optional(),
      requireAdminApproval: z.boolean().optional(),
      dailyFeaturedNodeId: z.string().optional().nullable(),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid settings');
    }

    const ref = db.doc('settings/global');
    const snap = await ref.get();
    const existing = snap.exists
      ? (snap.data() as SystemSettings)
      : {
          id: 'global',
          branding: {
            schoolName: 'Gen Z School',
            tagline: 'Centralized Learning & Knowledge Ecosystem',
            primaryColor: '#3B49DF',
            accentColor: '#059669',
          },
          uploadRestrictions: {
            maxFileSizeBytes: 2 * 1024 * 1024 * 1024,
            allowLearnerUploads: false,
            allowedMimePrefixes: ['video/', 'image/', 'application/', 'audio/', 'text/'],
          },
          requireEmailVerification: true,
          requireAdminApproval: true,
          updatedAt: new Date().toISOString(),
        };

    const next: SystemSettings = {
      ...existing,
      ...parsed.data,
      branding: parsed.data.branding ?? existing.branding,
      uploadRestrictions: parsed.data.uploadRestrictions ?? existing.uploadRestrictions,
      dailyFeaturedNodeId:
        parsed.data.dailyFeaturedNodeId === null
          ? undefined
          : parsed.data.dailyFeaturedNodeId ?? existing.dailyFeaturedNodeId,
      updatedAt: new Date().toISOString(),
      updatedBy: actor.uid,
    };

    await ref.set(next);

    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.profile!.role,
      action: 'settings.updated',
      targetType: 'settings',
      targetId: 'global',
    });

    res.json({ settings: next });
  } catch (err) {
    handleRouteError(res, err);
  }
});
