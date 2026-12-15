import { UserRole } from '@genz-lms/shared';
import { db } from '../config/firebase';

export interface AuditInput {
  actorUid: string;
  actorEmail?: string;
  actorRole: UserRole | 'system';
  action: string;
  targetType: string;
  targetId: string;
  metadata?: Record<string, unknown>;
}

export async function recordAuditLog(input: AuditInput): Promise<string> {
  const ref = db.collection('auditLogs').doc();
  await ref.set({
    id: ref.id,
    actorUid: input.actorUid,
    actorEmail: input.actorEmail || null,
    actorRole: input.actorRole,
    action: input.action,
    targetType: input.targetType,
    targetId: input.targetId,
    timestamp: new Date().toISOString(),
    metadata: input.metadata || {},
  });
  return ref.id;
}
