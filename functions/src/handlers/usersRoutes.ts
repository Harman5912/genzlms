import {
  Invitation,
  InvitationCreateSchema,
  UserProfile,
  UserRole,
  UserStatus,
  canAssignRole,
} from '@genz-lms/shared';
import * as crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { getEnvConfig } from '../config/env';
import { adminAuth, db } from '../config/firebase';
import { recordAuditLog } from '../services/audit';
import {
  HttpError,
  authenticateRequest,
  handleRouteError,
  syncCustomClaims,
} from '../services/auth';
import { enforceRateLimit } from '../services/rateLimit';

export const usersRouter = Router();

usersRouter.get('/', async (req, res) => {
  try {
    await authenticateRequest(req, { requiredPermission: 'users:view' });
    const snap = await db.collection('users').orderBy('createdAt', 'desc').limit(300).get();
    res.json({ users: snap.docs.map((d) => d.data()) });
  } catch (err) {
    handleRouteError(res, err);
  }
});

usersRouter.get('/invitations', async (req, res) => {
  try {
    await authenticateRequest(req, { requiredPermission: 'users:invite' });
    const snap = await db.collection('invitations').orderBy('createdAt', 'desc').limit(200).get();
    const invitations = snap.docs.map((d) => {
      const data = d.data() as Invitation;
      // Never leak tokenHash to clients
      const { tokenHash: _hidden, ...safe } = data;
      return safe;
    });
    res.json({ invitations });
  } catch (err) {
    handleRouteError(res, err);
  }
});

usersRouter.post('/invite', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, { requiredPermission: 'users:invite' });

    const rl = await enforceRateLimit({
      key: `invite_${actor.uid}`,
      maxRequests: 30,
      windowMs: 60_000,
    });
    if (!rl.allowed) {
      throw new HttpError(429, 'RATE_LIMITED', 'Rate limit exceeded for invitations.');
    }

    const parsed = InvitationCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid input');
    }

    const email = parsed.data.email.toLowerCase().trim();
    const targetRole = parsed.data.role;

    if (!canAssignRole(actor.profile!.role, targetRole)) {
      throw new HttpError(
        403,
        'ROLE_ESCALATION_DENIED',
        `Your role (${actor.profile!.role}) cannot invite users with role "${targetRole}".`
      );
    }

    const rawToken = crypto.randomBytes(24).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const now = new Date();
    const expiresAt = new Date(now.getTime() + parsed.data.expiresInDays * 86_400_000).toISOString();

    const ref = db.collection('invitations').doc();
    const enrolledCourseIds = Array.from(new Set(parsed.data.enrolledCourseIds || []));
    const record: Invitation = {
      id: ref.id,
      email,
      role: targetRole,
      enrolledCourseIds,
      status: 'pending',
      tokenHash,
      invitedBy: actor.uid,
      invitedByName: actor.profile!.displayName,
      expiresAt,
      createdAt: now.toISOString(),
    };

    await ref.set(record);

    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.profile!.role,
      action: 'user.invited',
      targetType: 'invitation',
      targetId: ref.id,
      metadata: { email, role: targetRole, enrolledCourseIds, expiresAt },
    });

    const { appOrigin } = getEnvConfig();
    const inviteUrl = `${appOrigin.replace(/\/$/, '')}/#/register?invite=${rawToken}&email=${encodeURIComponent(email)}`;

    const { tokenHash: _hidden, ...safeInvite } = record;
    res.status(201).json({
      invitation: safeInvite,
      inviteToken: rawToken,
      inviteUrl,
    });
  } catch (err) {
    handleRouteError(res, err);
  }
});

usersRouter.post('/invitations/:id/revoke', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, { requiredPermission: 'users:invite' });
    const ref = db.collection('invitations').doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists) {
      throw new HttpError(404, 'NOT_FOUND', 'Invitation not found.');
    }

    await ref.update({ status: 'revoked' });

    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.profile!.role,
      action: 'invitation.revoked',
      targetType: 'invitation',
      targetId: req.params.id,
    });

    res.json({ ok: true });
  } catch (err) {
    handleRouteError(res, err);
  }
});

usersRouter.post('/:uid/approve', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, { requiredPermission: 'users:approve' });
    const roleSchema = z.enum(['owner', 'admin', 'content_manager', 'media_contributor', 'learner']);
    const roleParsed = roleSchema.safeParse(req.body?.role || 'learner');
    if (!roleParsed.success) {
      throw new HttpError(400, 'INVALID_ROLE', 'Invalid role specified.');
    }
    const assignedRole = roleParsed.data;

    if (!canAssignRole(actor.profile!.role, assignedRole)) {
      throw new HttpError(403, 'ROLE_ESCALATION_DENIED', 'Cannot assign this role.');
    }

    const targetRef = db.collection('users').doc(req.params.uid);
    const targetSnap = await targetRef.get();
    if (!targetSnap.exists) {
      throw new HttpError(404, 'USER_NOT_FOUND', 'User profile not found.');
    }

    const target = targetSnap.data() as UserProfile;
    const nextStatus: UserStatus = target.emailVerified ? 'active' : 'pending_verification';
    const nowIso = new Date().toISOString();
    const coursesSchema = z.array(z.string().max(128)).max(50).optional();
    const coursesParsed = coursesSchema.safeParse(req.body?.enrolledCourseIds);
    const enrolledCourseIds = coursesParsed.success && coursesParsed.data
      ? Array.from(new Set(coursesParsed.data))
      : target.enrolledCourseIds || [];

    await targetRef.update({
      role: assignedRole,
      status: nextStatus,
      enrolledCourseIds,
      approvedBy: actor.uid,
      updatedAt: nowIso,
    });

    await syncCustomClaims(req.params.uid, assignedRole, nextStatus);

    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.profile!.role,
      action: 'user.approved',
      targetType: 'user',
      targetId: req.params.uid,
      metadata: { assignedRole, nextStatus, enrolledCourseIds },
    });

    res.json({ ok: true, role: assignedRole, status: nextStatus, enrolledCourseIds });
  } catch (err) {
    handleRouteError(res, err);
  }
});

usersRouter.post('/:uid/reject', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, { requiredPermission: 'users:approve' });
    const targetRef = db.collection('users').doc(req.params.uid);
    const targetSnap = await targetRef.get();
    if (!targetSnap.exists) {
      throw new HttpError(404, 'USER_NOT_FOUND', 'User profile not found.');
    }
    const target = targetSnap.data() as UserProfile;
    if (target.role === 'owner' && actor.profile!.role !== 'owner') {
      throw new HttpError(403, 'FORBIDDEN', 'Only an Owner can modify another Owner.');
    }

    await targetRef.update({
      status: 'deactivated',
      updatedAt: new Date().toISOString(),
    });
    await syncCustomClaims(req.params.uid, target.role, 'deactivated');

    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.profile!.role,
      action: 'user.rejected',
      targetType: 'user',
      targetId: req.params.uid,
    });

    res.json({ ok: true });
  } catch (err) {
    handleRouteError(res, err);
  }
});

usersRouter.patch('/:uid/status', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, { requiredPermission: 'users:manage_status' });
    const statusSchema = z.enum(['active', 'suspended', 'deactivated']);
    const parsed = statusSchema.safeParse(req.body?.status);
    if (!parsed.success) {
      throw new HttpError(400, 'INVALID_STATUS', 'Status must be active, suspended, or deactivated.');
    }
    const newStatus = parsed.data;

    const targetRef = db.collection('users').doc(req.params.uid);
    const targetSnap = await targetRef.get();
    if (!targetSnap.exists) {
      throw new HttpError(404, 'USER_NOT_FOUND', 'User not found.');
    }
    const target = targetSnap.data() as UserProfile;

    if (target.role === 'owner' && actor.profile!.role !== 'owner') {
      throw new HttpError(403, 'FORBIDDEN', 'Only an Owner can change an Owner status.');
    }
    if (req.params.uid === actor.uid && newStatus !== 'active') {
      throw new HttpError(400, 'SELF_LOCKOUT', 'You cannot suspend or deactivate your own account.');
    }

    await targetRef.update({
      status: newStatus,
      updatedAt: new Date().toISOString(),
    });
    await syncCustomClaims(req.params.uid, target.role, newStatus);
    if (newStatus !== 'active') {
      await adminAuth.revokeRefreshTokens(req.params.uid).catch(() => undefined);
    }

    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.profile!.role,
      action: 'user.status_changed',
      targetType: 'user',
      targetId: req.params.uid,
      metadata: { previousStatus: target.status, newStatus },
    });

    res.json({ ok: true, status: newStatus });
  } catch (err) {
    handleRouteError(res, err);
  }
});

usersRouter.patch('/:uid/role', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, {
      requiredPermission: 'users:assign_non_owner_roles',
    });
    const roleSchema = z.enum(['owner', 'admin', 'content_manager', 'media_contributor', 'learner']);
    const parsed = roleSchema.safeParse(req.body?.role);
    if (!parsed.success) {
      throw new HttpError(400, 'INVALID_ROLE', 'Invalid role.');
    }
    const newRole: UserRole = parsed.data;

    const targetRef = db.collection('users').doc(req.params.uid);
    const targetSnap = await targetRef.get();
    if (!targetSnap.exists) {
      throw new HttpError(404, 'USER_NOT_FOUND', 'User not found.');
    }
    const target = targetSnap.data() as UserProfile;

    if (target.role === 'owner' && actor.profile!.role !== 'owner') {
      throw new HttpError(403, 'FORBIDDEN', 'Only an Owner can modify an Owner account.');
    }
    if (!canAssignRole(actor.profile!.role, newRole)) {
      throw new HttpError(
        403,
        'ROLE_ESCALATION_DENIED',
        `Your role cannot assign "${newRole}".`
      );
    }

    if (target.role === 'owner' && newRole !== 'owner') {
      const owners = await db
        .collection('users')
        .where('role', '==', 'owner')
        .where('status', '==', 'active')
        .get();
      if (owners.size <= 1) {
        throw new HttpError(400, 'LAST_OWNER', 'Cannot demote the last active Owner.');
      }
    }

    await targetRef.update({
      role: newRole,
      updatedAt: new Date().toISOString(),
    });
    await syncCustomClaims(req.params.uid, newRole, target.status);

    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.profile!.role,
      action: 'user.role_changed',
      targetType: 'user',
      targetId: req.params.uid,
      metadata: { previousRole: target.role, newRole },
    });

    res.json({ ok: true, role: newRole });
  } catch (err) {
    handleRouteError(res, err);
  }
});

usersRouter.patch('/:uid/courses', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, { requiredPermission: 'users:approve' });
    const schema = z.object({
      enrolledCourseIds: z.array(z.string().max(128)).max(100),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid course list.');
    }

    const targetRef = db.collection('users').doc(req.params.uid);
    const targetSnap = await targetRef.get();
    if (!targetSnap.exists) {
      throw new HttpError(404, 'USER_NOT_FOUND', 'User not found.');
    }

    const target = targetSnap.data() as UserProfile;
    const enrolledCourseIds = Array.from(new Set(parsed.data.enrolledCourseIds));

    await targetRef.update({
      enrolledCourseIds,
      updatedAt: new Date().toISOString(),
    });

    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.profile!.role,
      action: 'user.courses_updated',
      targetType: 'user',
      targetId: req.params.uid,
      metadata: {
        previousCourseIds: target.enrolledCourseIds || [],
        enrolledCourseIds,
      },
    });

    res.json({ ok: true, enrolledCourseIds });
  } catch (err) {
    handleRouteError(res, err);
  }
});

usersRouter.post('/:uid/reset-link', async (req, res) => {
  try {
    const actor = await authenticateRequest(req, { requiredPermission: 'users:manage_status' });
    const targetSnap = await db.collection('users').doc(req.params.uid).get();
    if (!targetSnap.exists) {
      throw new HttpError(404, 'USER_NOT_FOUND', 'User not found.');
    }
    const target = targetSnap.data() as UserProfile;
    const resetLink = await adminAuth.generatePasswordResetLink(target.email);

    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.profile!.role,
      action: 'user.password_reset_generated',
      targetType: 'user',
      targetId: req.params.uid,
    });

    res.json({ resetLink });
  } catch (err) {
    handleRouteError(res, err);
  }
});

usersRouter.get('/:uid/progress', async (req, res) => {
  try {
    await authenticateRequest(req, { requiredPermission: 'users:view' });
    const snap = await db
      .collection('progress')
      .where('uid', '==', req.params.uid)
      .orderBy('lastAccessedAt', 'desc')
      .limit(200)
      .get();
    res.json({ progress: snap.docs.map((d) => d.data()) });
  } catch (err) {
    handleRouteError(res, err);
  }
});
