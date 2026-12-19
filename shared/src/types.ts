export type UserRole =
  | 'owner'
  | 'admin'
  | 'content_manager'
  | 'media_contributor'
  | 'learner';

export type UserStatus =
  | 'pending_verification'
  | 'pending_approval'
  | 'active'
  | 'suspended'
  | 'deactivated';

export type NodeContentType =
  | 'topic'
  | 'lesson'
  | 'video'
  | 'article'
  | 'document'
  | 'tutorial'
  | 'external_link'
  | 'assignment'
  | 'quiz'
  | 'exercise'
  | 'resource'
  | 'announcement'
  | 'learning_path';

export type PublicationStatus =
  | 'draft'
  | 'scheduled'
  | 'published'
  | 'archived'
  | 'hidden'
  | 'restricted';

export type DifficultyLevel = 'beginner' | 'intermediate' | 'advanced';

export type VisibilityScope = 'all_members' | 'role_restricted' | 'admins_only';

export type RelationshipType =
  | 'related_to'
  | 'prerequisite_of'
  | 'part_of'
  | 'continues_with'
  | 'references'
  | 'alternative_resource'
  | 'recommended_after'
  | 'advanced_version_of'
  | 'practical_application_of';

export type MediaAvailabilityStatus =
  | 'pending'
  | 'uploading'
  | 'uploaded'
  | 'indexed'
  | 'available'
  | 'failed'
  | 'unavailable'
  | 'archived'
  | 'deleted';

export type MediaCategoryType =
  | 'video'
  | 'image'
  | 'pdf'
  | 'presentation'
  | 'document'
  | 'spreadsheet'
  | 'audio'
  | 'other';

export interface ExternalReference {
  id: string;
  title: string;
  url: string;
  description?: string;
}

export interface LearningPreferences {
  interestedCategories: string[];
  dailyGoalMinutes: number;
  preferredDifficulty?: DifficultyLevel;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: UserRole;
  status: UserStatus;
  emailVerified: boolean;
  bio?: string;
  department?: string;
  learningPreferences: LearningPreferences;
  enrolledCourseIds?: string[];
  invitedBy?: string;
  invitationId?: string;
  approvedBy?: string;
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string;
}

export interface Invitation {
  id: string;
  email: string;
  role: UserRole;
  enrolledCourseIds?: string[];
  status: 'pending' | 'accepted' | 'revoked' | 'expired';
  tokenHash?: string;
  invitedBy: string;
  invitedByName?: string;
  expiresAt: string;
  acceptedAt?: string;
  createdAt: string;
}

export interface LearningNode {
  id: string;
  title: string;
  slug: string;
  shortDescription: string;
  fullDescription: string;
  contentType: NodeContentType;
  categoryId: string;
  categoryName?: string;
  subcategory?: string;
  tags: string[];
  difficulty: DifficultyLevel;
  featuredImageMediaId?: string;
  associatedMediaIds: string[];
  primaryVideoMediaId?: string;
  externalReferences: ExternalReference[];
  learningNotes?: string;
  authorUid: string;
  authorName?: string;
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
  scheduledPublishAt?: string;
  status: PublicationStatus;
  visibility: VisibilityScope;
  allowedRoles?: UserRole[];
  targetAudience?: string;
  estimatedMinutes: number;
  isFeatured: boolean;
  featuredDate?: string;
  relatedNodeIds: string[];
  prerequisiteNodeIds: string[];
  nextRecommendedNodeIds: string[];
  displayOrder: number;
  viewCount: number;
  completionCount: number;
  revision: number;
}

export interface NodeRevision {
  id: string;
  nodeId: string;
  revision: number;
  snapshot: Partial<LearningNode>;
  editedBy: string;
  editedByName?: string;
  summary: string;
  createdAt: string;
}

export interface NodeRelationship {
  id: string;
  sourceNodeId: string;
  targetNodeId: string;
  relationshipType: RelationshipType;
  description?: string;
  weight?: number;
  createdBy: string;
  createdAt: string;
}

export interface CourseModule {
  id: string;
  title: string;
  description?: string;
  order: number;
  nodeIds: string[];
}

export interface Course {
  id: string;
  title: string;
  shortDescription: string;
  fullDescription: string;
  categoryId: string;
  tags: string[];
  difficulty: DifficultyLevel;
  thumbnailMediaId?: string;
  modules: CourseModule[];
  nodeIds: string[];
  allowedPages?: string[];
  landingPage?: string;
  instructorUid: string;
  instructorName?: string;
  status: PublicationStatus;
  scheduledPublishAt?: string;
  publishedAt?: string;
  estimatedMinutes: number;
  isFeatured: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CourseApplication {
  id: string;
  uid: string;
  userEmail: string;
  userDisplayName: string;
  courseId: string;
  courseTitle: string;
  message?: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedBy?: string;
  reviewedByName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AssignmentSubmissionFile {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  dataUrl?: string;
  driveFileId?: string;
  mediaId?: string;
}

export interface AssignmentSubmission {
  id: string;
  assignmentId: string;
  assignmentTitle: string;
  pageSlug: string;
  uid: string;
  userDisplayName: string;
  userEmail: string;
  textAnswer?: string;
  files: AssignmentSubmissionFile[];
  status: 'submitted' | 'graded' | 'needs_revision';
  grade?: number;
  feedback?: string;
  submittedAt: string;
  updatedAt: string;
}

export interface LearningPath {
  id: string;
  title: string;
  description: string;
  categoryId: string;
  tags: string[];
  difficulty: DifficultyLevel;
  thumbnailMediaId?: string;
  orderedNodeIds: string[];
  targetAudience: string;
  visibility: VisibilityScope;
  status: PublicationStatus;
  estimatedMinutes: number;
  isFeatured: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface MediaItem {
  id: string; // Google Drive File ID (stable external identifier)
  driveFileId: string;
  driveFolderId: string;
  folderPath: string;
  fileName: string;
  mimeType: string;
  mediaType: MediaCategoryType;
  fileExtension: string;
  sizeBytes: number;
  description: string;
  categoryId?: string;
  tags: string[];
  associatedNodeIds: string[];
  uploadedByUid?: string;
  uploadedByName?: string;
  source: 'lms_upload' | 'drive_sync';
  status: MediaAvailabilityStatus;
  hasThumbnail: boolean;
  driveCreatedTime?: string;
  driveModifiedTime?: string;
  md5Checksum?: string;
  durationSeconds?: number;
  createdAt: string;
  updatedAt: string;
  lastSyncedAt?: string;
  deletedAt?: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  parentId?: string;
  displayOrder: number;
  color?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Tag {
  id: string;
  name: string;
  slug: string;
  usageCount: number;
  createdAt: string;
}

export interface LearningProgress {
  id: string; // `${uid}_${nodeId}`
  uid: string;
  nodeId: string;
  courseId?: string;
  learningPathId?: string;
  videoPositionSeconds: number;
  videoDurationSeconds?: number;
  progressPercent: number;
  completed: boolean;
  completedAt?: string;
  lastAccessedAt: string;
  totalTimeSpentSeconds: number;
}

export interface Bookmark {
  id: string; // `${uid}_${resourceType}_${resourceId}`
  uid: string;
  resourceType: 'node' | 'course' | 'learning_path' | 'media';
  resourceId: string;
  createdAt: string;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  audience: 'all' | 'learners' | 'staff';
  courseIds?: string[];
  priority: 'normal' | 'important' | 'urgent';
  isFeatured: boolean;
  status: PublicationStatus;
  publishedAt?: string;
  scheduledPublishAt?: string;
  expiresAt?: string;
  authorUid: string;
  authorName?: string;
  createdAt: string;
  updatedAt: string;
}

export type BackgroundAnimationType =
  | 'dot-matrix'
  | 'aurora-waves'
  | 'starfield'
  | 'constellation'
  | 'floating-orbs'
  | 'cyber-ripples'
  | 'neon-rain'
  | 'dna-helix'
  | 'solar-vortex'
  | 'hex-grid'
  | 'audio-bars'
  | 'plasma-lava'
  | 'laser-grid'
  | 'shooting-meteors'
  | 'circuit-pulses'
  | 'static-mesh';

export interface BrandingSettings {
  schoolName: string;
  tagline: string;
  primaryColor: string;
  accentColor: string;
  secondaryColor?: string;
  logoMediaId?: string;
  logoUrl?: string;
  backgroundAnimation?: BackgroundAnimationType;
  backgroundSpeed?: 'slow' | 'normal' | 'fast';
  glowIntensity?: 'subtle' | 'vibrant' | 'maximum';
}

export interface UploadRestrictionsSettings {
  maxFileSizeBytes: number;
  allowLearnerUploads: boolean;
  learnerUploadFolderId?: string;
  allowedMimePrefixes: string[];
}

import type { SiteContentSettings } from './siteContent';

export interface SystemSettings {
  id: string; // 'global'
  branding: BrandingSettings;
  uploadRestrictions: UploadRestrictionsSettings;
  siteContent?: SiteContentSettings;
  requireEmailVerification: boolean;
  requireAdminApproval: boolean;
  dailyFeaturedNodeId?: string;
  updatedAt: string;
  updatedBy?: string;
}

export interface DriveFolderNode {
  id: string;
  name: string;
  path: string;
  parentId?: string;
  children?: DriveFolderNode[];
}

export interface DriveIntegrationStatus {
  id: string; // 'google_drive'
  connected: boolean;
  connectionState: 'disconnected' | 'connected' | 'expired' | 'error';
  connectedEmail?: string;
  connectedAccountName?: string;
  rootFolderId?: string;
  rootFolderName?: string;
  recursiveSyncEnabled: boolean;
  oauthScope: string;
  lastSyncAt?: string;
  lastSyncStatus?: 'success' | 'partial' | 'failed';
  lastSyncSummary?: {
    discovered: number;
    added: number;
    updated: number;
    markedUnavailable: number;
  };
  lastError?: string;
  changesPageToken?: string;
  updatedAt: string;
  updatedBy?: string;
}

export interface UploadJob {
  id: string;
  uid: string;
  uploaderName?: string;
  fileName: string;
  mimeType: string;
  fileExtension: string;
  sizeBytes: number;
  bytesUploaded: number;
  destinationFolderId: string;
  destinationFolderPath?: string;
  description?: string;
  categoryId?: string;
  tags: string[];
  associatedNodeIds: string[];
  driveFileId?: string;
  driveSessionUriPresent?: boolean;
  status: MediaAvailabilityStatus;
  errorMessage?: string;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorEmail?: string;
  actorRole: UserRole | 'system';
  action: string;
  targetType: string;
  targetId: string;
  timestamp: string;
  metadata?: Record<string, unknown>;
}

export interface SuggestedFolderTemplate {
  name: string;
  children?: string[];
}

export const RECOMMENDED_DRIVE_STRUCTURE: SuggestedFolderTemplate = {
  name: 'GEN Z SCHOOL LMS',
  children: [
    'Videos/Artificial Intelligence',
    'Videos/Web Development',
    'Videos/Data Analytics',
    'Videos/Programming',
    'Videos/Business and Management',
    'Videos/Career Development',
    'Images/Course Images',
    'Images/Topic Images',
    'Images/Infographics',
    'Images/Thumbnails',
    'Documents/Study Materials',
    'Documents/Notes',
    'Documents/Research',
    'Documents/Reference Documents',
    'Presentations/Workshops',
    'Presentations/Training Sessions',
    'Presentations/Lectures',
    'Audio/Podcasts',
    'Audio/Audio Lessons',
    'Assignments',
    'Certificates',
    'Miscellaneous',
  ],
};
