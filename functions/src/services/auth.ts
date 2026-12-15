import {
  Permission,
  UserProfile,
  UserRole,
  UserStatus,
  hasPermission,
} from '@genz-lms/shared';
import { Request, Response } from 'express';
import { getEnvConfig } from '../config/env';
import { adminAppCheck, adminAuth, db } from '../config/firebase';

export interface AuthenticatedContext {
  uid: string;
  email: string;
  emailVerified: boolean;
  profile: UserProfile | null;
}

export class HttpError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export async function verifyAppCheckIfRequired(req: Request): Promise<void> {
  const { enforceAppCheck } = getEnvConfig();
  if (!enforceAppCheck) return;

  const appCheckToken = req.header('X-Firebase-AppCheck');
  if (!appCheckToken) {
    throw new HttpError(401, 'APP_CHECK_MISSING', 'Missing Firebase App Check token.');
  }
  try {
    await adminAppCheck.verifyToken(appCheckToken);
  } catch {
    throw new HttpError(401, 'APP_CHECK_INVALID', 'Invalid Firebase App Check token.');
  }
}

export async function authenticateRequest(
  req: Request,
  options?: {
    allowUnverified?: boolean;
    allowInactive?: boolean;
    allowMissingProfile?: boolean;
    requiredPermission?: Permission;
    requiredRoles?: UserRole[];
  }
): Promise<AuthenticatedContext> {
  await verifyAppCheckIfRequired(req);

  const authHeader = req.header('Authorization') || '';
  if (!authHeader.startsWith('Bearer ')) {
    throw new HttpError(401, 'UNAUTHENTICATED', 'Missing Bearer authorization token.');
  }

  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) {
    throw new HttpError(401, 'UNAUTHENTICATED', 'Empty Bearer authorization token.');
  }

  let decoded;
  try {
    decoded = await adminAuth.verifyIdToken(idToken, true);
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || 'AUTH_INVALID';
    throw new HttpError(401, code, 'Invalid, expired, or revoked authentication token.');
  }

  const emailVerified = Boolean(decoded.email_verified);
  if (!options?.allowUnverified && !emailVerified) {
    throw new HttpError(
      403,
      'EMAIL_NOT_VERIFIED',
      'Your email address must be verified before accessing this resource.'
    );
  }

  const userSnap = await db.collection('users').doc(decoded.uid).get();
  const profile = userSnap.exists ? (userSnap.data() as UserProfile) : null;

  if (!options?.allowMissingProfile && !profile) {
    throw new HttpError(
      403,
      'PROFILE_NOT_FOUND',
      'No authorized LMS profile exists for this account. An invitation or approval is required.'
    );
  }

  if (profile && !options?.allowInactive) {
    if (profile.status === 'suspended') {
      throw new HttpError(403, 'ACCOUNT_SUSPENDED', 'Your account has been suspended.');
    }
    if (profile.status === 'deactivated') {
      throw new HttpError(403, 'ACCOUNT_DEACTIVATED', 'Your account has been deactivated.');
    }
    if (profile.status !== 'active') {
      throw new HttpError(
        403,
        'ACCOUNT_NOT_ACTIVE',
        `Account is currently "${profile.status}" and awaiting activation.`
      );
    }
  }

  if (options?.requiredRoles && options.requiredRoles.length > 0) {
    if (!profile || !options.requiredRoles.includes(profile.role)) {
      throw new HttpError(403, 'FORBIDDEN', 'Insufficient role privileges.');
    }
  }

  if (options?.requiredPermission) {
    if (!profile || !hasPermission(profile.role, options.requiredPermission)) {
      throw new HttpError(
        403,
        'FORBIDDEN',
        `Missing required permission: ${options.requiredPermission}`
      );
    }
  }

  return {
    uid: decoded.uid,
    email: (decoded.email || '').toLowerCase(),
    emailVerified,
    profile,
  };
}

export async function syncCustomClaims(
  uid: string,
  role: UserRole,
  status: UserStatus
): Promise<void> {
  await adminAuth.setCustomUserClaims(uid, { role, status });
}

export function handleRouteError(res: Response, err: unknown): void {
  if (err instanceof HttpError) {
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
      },
    });
    return;
  }

  console.error('Unhandled API error:', err);
  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected server error occurred.',
    },
  });
}
