import { UserProfile, UserRole, UserStatus } from '@genz-lms/shared';
import * as crypto from 'node:crypto';
import { Router } from 'express';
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
import { maybeRunScheduledPublishing } from '../services/publishing';

export const authRouter = Router();

authRouter.post('/bootstrap', async (req, res) => {
  try {
    maybeRunScheduledPublishing().catch(() => undefined);
    const ctx = await authenticateRequest(req, {
      allowUnverified: true,
      allowInactive: true,
      allowMissingProfile: true,
    });

    const rl = await enforceRateLimit({
      key: `auth_bootstrap_${ctx.uid}`,
      maxRequests: 20,
      windowMs: 60_000,
    });
    if (!rl.allowed) {
      throw new HttpError(429, 'RATE_LIMITED', 'Too many requests. Please wait a moment.');
    }

    const inviteToken =
      typeof req.body?.inviteToken === 'string' ? req.body.inviteToken.trim() : '';
    const displayNameInput =
      typeof req.body?.displayName === 'string' ? req.body.displayName.trim() : '';

    const nowIso = new Date().toISOString();
    const userRef = db.collection('users').doc(ctx.uid);
    const existingSnap = await userRef.get();

    if (existingSnap.exists) {
      const existing = existingSnap.data() as UserProfile;
      const updates: Partial<UserProfile> = {
        lastLoginAt: nowIso,
        updatedAt: nowIso,
      };

      // If user verified their email after initial sign-up and had pending_verification, promote if invited/approved
      if (ctx.emailVerified && !existing.emailVerified) {
        updates.emailVerified = true;
        if (existing.status === 'pending_verification') {
          updates.status = existing.invitedBy || existing.approvedBy || existing.role === 'owner'
            ? 'active'
            : 'pending_approval';
        }
      }

      const nextStatus = updates.status ?? existing.status;
      await userRef.set(updates, { merge: true });
      await syncCustomClaims(ctx.uid, existing.role, nextStatus);

      res.json({
        profile: { ...existing, ...updates },
      });
      return;
    }

    // New user onboarding — strictly invitation-based, approval-based, or bootstrap owner
    const authUser = await adminAuth.getUser(ctx.uid);
    const email = (authUser.email || ctx.email).toLowerCase();
    const displayName =
      displayNameInput || authUser.displayName || email.split('@')[0] || 'Member';

    // Check matching pending invitation (by token hash or email)
    let matchedInviteDoc: FirebaseFirestore.QueryDocumentSnapshot | null = null;

    if (inviteToken) {
      const tokenHash = crypto.createHash('sha256').update(inviteToken).digest('hex');
      const byToken = await db
        .collection('invitations')
        .where('tokenHash', '==', tokenHash)
        .where('status', '==', 'pending')
        .limit(1)
        .get();
      if (!byToken.empty) {
        matchedInviteDoc = byToken.docs[0];
      }
    }

    if (!matchedInviteDoc && email) {
      const byEmail = await db
        .collection('invitations')
        .where('email', '==', email)
        .where('status', '==', 'pending')
        .limit(1)
        .get();
      if (!byEmail.empty) {
        matchedInviteDoc = byEmail.docs[0];
      }
    }

    let role: UserRole = 'learner';
    let status: UserStatus = 'pending_approval';
    let invitedBy: string | undefined;
    let invitationId: string | undefined;
    let enrolledCourseIds: string[] = [];

    if (matchedInviteDoc) {
      const invite = matchedInviteDoc.data() as {
        email: string;
        role: UserRole;
        enrolledCourseIds?: string[];
        expiresAt: string;
        invitedBy: string;
      };
      if (invite.email.toLowerCase() !== email) {
        throw new HttpError(
          403,
          'INVITATION_EMAIL_MISMATCH',
          'This invitation belongs to a different email address.'
        );
      }
      if (new Date(invite.expiresAt).getTime() < Date.now()) {
        await matchedInviteDoc.ref.update({ status: 'expired' });
        throw new HttpError(400, 'INVITATION_EXPIRED', 'This invitation has expired.');
      }

      role = invite.role;
      status = ctx.emailVerified ? 'active' : 'pending_verification';
      invitedBy = invite.invitedBy;
      invitationId = matchedInviteDoc.id;
      enrolledCourseIds = Array.isArray(invite.enrolledCourseIds) ? invite.enrolledCourseIds : [];

      await matchedInviteDoc.ref.update({
        status: 'accepted',
        acceptedAt: nowIso,
      });
    } else {
      // Check bootstrap owner eligibility (only if configured AND zero active owners exist)
      const { bootstrapOwnerEmail } = getEnvConfig();
      if (bootstrapOwnerEmail && email === bootstrapOwnerEmail) {
        const ownersSnap = await db
          .collection('users')
          .where('role', '==', 'owner')
          .limit(1)
          .get();
        if (ownersSnap.empty) {
          role = 'owner';
          status = ctx.emailVerified ? 'active' : 'pending_verification';
        }
      } else {
        // Uninvited user enters pending_approval — blocked from protected LMS resources until approved
        status = ctx.emailVerified ? 'pending_approval' : 'pending_verification';
      }
    }

    const newProfile: UserProfile = {
      uid: ctx.uid,
      email,
      displayName,
      photoURL: authUser.photoURL || undefined,
      role,
      status,
      emailVerified: ctx.emailVerified,
      learningPreferences: {
        interestedCategories: [],
        dailyGoalMinutes: 30,
      },
      enrolledCourseIds,
      ...(invitedBy ? { invitedBy } : {}),
      ...(invitationId ? { invitationId } : {}),
      createdAt: nowIso,
      updatedAt: nowIso,
      lastLoginAt: nowIso,
    };

    await userRef.set(newProfile);
    await syncCustomClaims(ctx.uid, role, status);

    await recordAuditLog({
      actorUid: ctx.uid,
      actorEmail: email,
      actorRole: role,
      action: matchedInviteDoc ? 'user.registered_via_invitation' : 'user.registration_requested',
      targetType: 'user',
      targetId: ctx.uid,
      metadata: { role, status, invitationId: invitationId || null },
    });

    res.status(201).json({ profile: newProfile });
  } catch (err) {
    handleRouteError(res, err);
  }
});

authRouter.get('/me', async (req, res) => {
  try {
    const ctx = await authenticateRequest(req, {
      allowUnverified: true,
      allowInactive: true,
      allowMissingProfile: true,
    });
    res.json({
      uid: ctx.uid,
      email: ctx.email,
      emailVerified: ctx.emailVerified,
      profile: ctx.profile,
    });
  } catch (err) {
    handleRouteError(res, err);
  }
});
