import { z } from 'zod';
import { MediaCategoryType } from './types';

export const ALLOWED_MIME_TYPES: Record<string, { ext: string[]; mediaType: MediaCategoryType }> = {
  'video/mp4': { ext: ['mp4'], mediaType: 'video' },
  'video/webm': { ext: ['webm'], mediaType: 'video' },
  'video/quicktime': { ext: ['mov'], mediaType: 'video' },
  'video/x-matroska': { ext: ['mkv'], mediaType: 'video' },
  'image/jpeg': { ext: ['jpg', 'jpeg'], mediaType: 'image' },
  'image/png': { ext: ['png'], mediaType: 'image' },
  'image/webp': { ext: ['webp'], mediaType: 'image' },
  'image/gif': { ext: ['gif'], mediaType: 'image' },
  'application/pdf': { ext: ['pdf'], mediaType: 'pdf' },
  'application/vnd.ms-powerpoint': { ext: ['ppt'], mediaType: 'presentation' },
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': {
    ext: ['pptx'],
    mediaType: 'presentation',
  },
  'application/msword': { ext: ['doc'], mediaType: 'document' },
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': {
    ext: ['docx'],
    mediaType: 'document',
  },
  'application/vnd.ms-excel': { ext: ['xls'], mediaType: 'spreadsheet' },
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': {
    ext: ['xlsx'],
    mediaType: 'spreadsheet',
  },
  'text/csv': { ext: ['csv'], mediaType: 'spreadsheet' },
  'text/plain': { ext: ['txt', 'md'], mediaType: 'document' },
  'audio/mpeg': { ext: ['mp3'], mediaType: 'audio' },
  'audio/mp4': { ext: ['m4a'], mediaType: 'audio' },
  'audio/wav': { ext: ['wav'], mediaType: 'audio' },
  'audio/ogg': { ext: ['ogg'], mediaType: 'audio' },
  'audio/webm': { ext: ['weba'], mediaType: 'audio' },
};

export const DEFAULT_MAX_UPLOAD_BYTES = 2 * 1024 * 1024 * 1024; // 2 GB

export function sanitizeFileName(raw: string): string {
  const base = raw.split(/[\\/]/).pop() || 'untitled';
  return base.replace(/[^\w.\- ()]/g, '_').slice(0, 180);
}

export function extractFileExtension(fileName: string): string {
  const parts = fileName.toLowerCase().split('.');
  return parts.length > 1 ? parts.pop() || '' : '';
}

export function validateUploadMetadata(input: {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  maxSizeBytes?: number;
}): { ok: true; mediaType: MediaCategoryType; extension: string; sanitizedName: string } | { ok: false; error: string } {
  const sanitizedName = sanitizeFileName(input.fileName);
  const extension = extractFileExtension(sanitizedName);
  const maxBytes = input.maxSizeBytes ?? DEFAULT_MAX_UPLOAD_BYTES;

  if (!sanitizedName || !extension) {
    return { ok: false, error: 'File name must include a valid file extension.' };
  }
  if (input.sizeBytes <= 0) {
    return { ok: false, error: 'File size must be greater than 0 bytes.' };
  }
  if (input.sizeBytes > maxBytes) {
    return {
      ok: false,
      error: `File exceeds maximum allowed size of ${Math.round(maxBytes / (1024 * 1024))} MB.`,
    };
  }

  const normalizedMime = input.mimeType.toLowerCase().split(';')[0].trim();
  const mimeRule = ALLOWED_MIME_TYPES[normalizedMime];
  if (!mimeRule) {
    return { ok: false, error: `Unsupported MIME type: ${input.mimeType}` };
  }

  if (!mimeRule.ext.includes(extension)) {
    return {
      ok: false,
      error: `File extension ".${extension}" does not match MIME type "${normalizedMime}".`,
    };
  }

  return {
    ok: true,
    mediaType: mimeRule.mediaType,
    extension,
    sanitizedName,
  };
}

export function inferMediaTypeFromMime(mimeType: string): MediaCategoryType {
  const normalized = mimeType.toLowerCase().split(';')[0].trim();
  if (ALLOWED_MIME_TYPES[normalized]) {
    return ALLOWED_MIME_TYPES[normalized].mediaType;
  }
  if (normalized.startsWith('video/')) return 'video';
  if (normalized.startsWith('image/')) return 'image';
  if (normalized.startsWith('audio/')) return 'audio';
  if (normalized === 'application/pdf') return 'pdf';
  if (normalized.includes('presentation') || normalized.includes('powerpoint')) return 'presentation';
  if (normalized.includes('spreadsheet') || normalized.includes('excel')) return 'spreadsheet';
  if (normalized.includes('document') || normalized.includes('word') || normalized.startsWith('text/')) {
    return 'document';
  }
  return 'other';
}

export function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const SafeExternalReferenceSchema = z.object({
  id: z.string().min(1).max(64),
  title: z.string().min(1).max(160),
  url: z.string().url().refine(isSafeHttpUrl, 'Only http/https URLs are permitted'),
  description: z.string().max(500).optional(),
});

export const NodePayloadSchema = z.object({
  title: z.string().min(2).max(200),
  shortDescription: z.string().min(5).max(500),
  fullDescription: z.string().min(1).max(40000),
  contentType: z.enum([
    'topic',
    'lesson',
    'video',
    'article',
    'document',
    'tutorial',
    'external_link',
    'assignment',
    'quiz',
    'exercise',
    'resource',
    'announcement',
    'learning_path',
  ]),
  categoryId: z.string().min(1).max(100),
  subcategory: z.string().max(100).optional(),
  tags: z.array(z.string().min(1).max(60)).max(30).default([]),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']),
  featuredImageMediaId: z.string().max(128).optional(),
  associatedMediaIds: z.array(z.string().min(1).max(128)).max(50).default([]),
  primaryVideoMediaId: z.string().max(128).optional(),
  externalReferences: z.array(SafeExternalReferenceSchema).max(30).default([]),
  learningNotes: z.string().max(20000).optional(),
  status: z.enum(['draft', 'scheduled', 'published', 'archived', 'hidden', 'restricted']),
  visibility: z.enum(['all_members', 'role_restricted', 'admins_only']).default('all_members'),
  allowedRoles: z
    .array(z.enum(['owner', 'admin', 'content_manager', 'media_contributor', 'learner']))
    .optional(),
  targetAudience: z.string().max(200).optional(),
  estimatedMinutes: z.number().int().min(1).max(2000).default(15),
  isFeatured: z.boolean().default(false),
  scheduledPublishAt: z.string().datetime().optional().nullable(),
  relatedNodeIds: z.array(z.string().max(128)).max(50).default([]),
  prerequisiteNodeIds: z.array(z.string().max(128)).max(50).default([]),
  nextRecommendedNodeIds: z.array(z.string().max(128)).max(50).default([]),
  displayOrder: z.number().int().min(0).max(10000).default(0),
});

export const RelationshipPayloadSchema = z.object({
  sourceNodeId: z.string().min(1).max(128),
  targetNodeId: z.string().min(1).max(128),
  relationshipType: z.enum([
    'related_to',
    'prerequisite_of',
    'part_of',
    'continues_with',
    'references',
    'alternative_resource',
    'recommended_after',
    'advanced_version_of',
    'practical_application_of',
  ]),
  description: z.string().max(400).optional(),
});

export const InvitationCreateSchema = z.object({
  email: z.string().email().max(200),
  role: z.enum(['owner', 'admin', 'content_manager', 'media_contributor', 'learner']),
  enrolledCourseIds: z.array(z.string().max(128)).max(50).optional().default([]),
  expiresInDays: z.number().int().min(1).max(90).default(14),
});
