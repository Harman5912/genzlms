import { createApiApp } from './app';
import { getDriveIntegrationStatus } from './services/driveOAuth';
import { syncDriveRepository } from './services/driveSync';
import { runScheduledPublishing } from './services/publishing';

// Standalone Express server for Firebase Spark (Free Plan) deployments
// hosted on any free Node.js host (Render, Koyeb, Railway, Fly.io, or self-hosted).
process.env.STANDALONE_SERVER = process.env.STANDALONE_SERVER || 'true';

const app = createApiApp();
const port = Number(process.env.PORT || 8080);

app.listen(port, '0.0.0.0', () => {
  console.log(`Gen Z School LMS standalone API listening on port ${port}`);
});

// Background scheduled content publishing (every 2 minutes)
setInterval(() => {
  runScheduledPublishing().catch((err) => {
    console.error('Scheduled publishing job error:', err);
  });
}, 2 * 60 * 1000);

// Background Drive reconciliation (every 15 minutes)
setInterval(async () => {
  try {
    const status = await getDriveIntegrationStatus();
    if (status.connected && status.rootFolderId) {
      await syncDriveRepository({
        actorUid: 'system',
        actorRole: 'system',
        fullRescan: false,
      });
    }
  } catch (err) {
    console.error('Scheduled Drive sync error:', err);
  }
}, 15 * 60 * 1000);
