import { UserRole, UserStatus } from './types';

export type Permission =
  | 'lms:read_published'
  | 'lms:track_progress'
  | 'lms:bookmark'
  | 'lms:view_gallery'
  | 'lms:view_analytics_self'
  | 'admin:access'
  | 'content:create'
  | 'content:edit'
  | 'content:publish'
  | 'content:delete'
  | 'content:manage_relationships'
  | 'courses:manage'
  | 'categories:manage'
  | 'announcements:manage'
  | 'media:upload'
  | 'media:edit_metadata'
  | 'media:delete'
  | 'media:sync'
  | 'users:view'
  | 'users:invite'
  | 'users:approve'
  | 'users:manage_status'
  | 'users:assign_non_owner_roles'
  | 'users:assign_owner_role'
  | 'analytics:view_platform'
  | 'audit:view'
  | 'settings:manage'
  | 'drive:connect'
  | 'drive:configure_folders';

export const ROLE_HIERARCHY: Record<UserRole, number> = {
  learner: 10,
  media_contributor: 20,
  content_manager: 30,
  admin: 40,
  owner: 50,
};

export const ROLE_LABELS: Record<UserRole, string> = {
  owner: 'Owner',
  admin: 'Administrator',
  content_manager: 'Content Manager / Instructor',
  media_contributor: 'Media Contributor',
  learner: 'Learner / Member',
};

export const ROLE_PERMISSIONS: Record<UserRole, ReadonlySet<Permission>> = {
  owner: new Set<Permission>([
    'lms:read_published',
    'lms:track_progress',
    'lms:bookmark',
    'lms:view_gallery',
    'lms:view_analytics_self',
    'admin:access',
    'content:create',
    'content:edit',
    'content:publish',
    'content:delete',
    'content:manage_relationships',
    'courses:manage',
    'categories:manage',
    'announcements:manage',
    'media:upload',
    'media:edit_metadata',
    'media:delete',
    'media:sync',
    'users:view',
    'users:invite',
    'users:approve',
    'users:manage_status',
    'users:assign_non_owner_roles',
    'users:assign_owner_role',
    'analytics:view_platform',
    'audit:view',
    'settings:manage',
    'drive:connect',
    'drive:configure_folders',
  ]),
  admin: new Set<Permission>([
    'lms:read_published',
    'lms:track_progress',
    'lms:bookmark',
    'lms:view_gallery',
    'lms:view_analytics_self',
    'admin:access',
    'content:create',
    'content:edit',
    'content:publish',
    'content:delete',
    'content:manage_relationships',
    'courses:manage',
    'categories:manage',
    'announcements:manage',
    'media:upload',
    'media:edit_metadata',
    'media:delete',
    'media:sync',
    'users:view',
    'users:invite',
    'users:approve',
    'users:manage_status',
    'users:assign_non_owner_roles',
    'analytics:view_platform',
    'audit:view',
  ]),
  content_manager: new Set<Permission>([
    'lms:read_published',
    'lms:track_progress',
    'lms:bookmark',
    'lms:view_gallery',
    'lms:view_analytics_self',
    'admin:access',
    'content:create',
    'content:edit',
    'content:publish',
    'content:manage_relationships',
    'courses:manage',
    'media:upload',
    'media:edit_metadata',
  ]),
  media_contributor: new Set<Permission>([
    'lms:read_published',
    'lms:track_progress',
    'lms:bookmark',
    'lms:view_gallery',
    'lms:view_analytics_self',
    'admin:access',
    'media:upload',
    'media:edit_metadata',
  ]),
  learner: new Set<Permission>([
    'lms:read_published',
    'lms:track_progress',
    'lms:bookmark',
    'lms:view_gallery',
    'lms:view_analytics_self',
  ]),
};

export function hasPermission(role: UserRole | undefined | null, permission: Permission): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role]?.has(permission) ?? false;
}

export function isStaffRole(role: UserRole | undefined | null): boolean {
  return hasPermission(role, 'admin:access');
}

export function isActiveAccount(status: UserStatus | undefined | null, emailVerified: boolean): boolean {
  return status === 'active' && emailVerified === true;
}

export function canAssignRole(actorRole: UserRole, targetRole: UserRole): boolean {
  if (actorRole === 'owner') return true;
  if (actorRole === 'admin') {
    return targetRole !== 'owner' && targetRole !== 'admin';
  }
  return false;
}
