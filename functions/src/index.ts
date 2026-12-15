import { onRequest } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { createApiApp } from './app';
import { getDriveIntegrationStatus } from './services/driveOAuth';
import { syncDriveRepository } from './services/driveSync';
import { runScheduledPublishing } from './services/publishing';

const app = createApiApp();

export const api = onRequest(
  {
    region: 'us-central1',
    timeoutSeconds: 300,
    memory: '512MiB',
    maxInstances: 20,
  },
  app
);

export const scheduledContentPublisher = onSchedule(
  {
    region: 'us-central1',
    schedule: 'every 2 minutes',
    timeoutSeconds: 120,
  },
  async () => {
    const counts = await runScheduledPublishing();
    console.log('Scheduled publishing run:', counts);
  }
);

export const scheduledDriveReconciliation = onSchedule(
  {
    region: 'us-central1',
    schedule: 'every 15 minutes',
    timeoutSeconds: 300,
    memory: '512MiB',
  },
  async () => {
    const status = await getDriveIntegrationStatus();
    if (!status.connected || !status.rootFolderId) {
      return;
    }
    const summary = await syncDriveRepository({
      actorUid: 'system',
      actorRole: 'system',
      fullRescan: false,
    });
    console.log('Scheduled Drive sync completed:', summary);
  }
);
