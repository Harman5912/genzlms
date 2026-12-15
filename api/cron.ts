import type { IncomingMessage, ServerResponse } from 'node:http';
import { getDriveIntegrationStatus } from '../functions/src/services/driveOAuth';
import { syncDriveRepository } from '../functions/src/services/driveSync';
import { runScheduledPublishing } from '../functions/src/services/publishing';

export default async function handler(
  req: IncomingMessage & { headers: Record<string, string | string[] | undefined> },
  res: ServerResponse & { statusCode: number; end: (body?: string) => void; setHeader: (k: string, v: string) => void }
) {
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const authHeader = req.headers.authorization;
    if (authHeader !== `Bearer ${cronSecret}`) {
      res.statusCode = 401;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: 'Unauthorized cron invocation' }));
      return;
    }
  }

  try {
    const publishCounts = await runScheduledPublishing();
    let syncSummary: unknown = null;

    const status = await getDriveIntegrationStatus();
    if (status.connected && status.rootFolderId) {
      syncSummary = await syncDriveRepository({
        actorUid: 'system',
        actorRole: 'system',
        fullRescan: false,
      });
    }

    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ ok: true, publishCounts, syncSummary }));
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Cron job failed';
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ ok: false, error: message }));
  }
}
