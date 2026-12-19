import { DEFAULT_SITE_CONTENT, SystemSettings, mergeSiteContent } from '@genz-lms/shared';
import cors from 'cors';
import express from 'express';
import { getEnvConfig } from './config/env';
import { db, firebaseInitError } from './config/firebase';
import { adminRouter } from './handlers/adminRoutes';
import { authRouter } from './handlers/authRoutes';
import { contentRouter } from './handlers/contentRoutes';
import { driveRouter } from './handlers/driveRoutes';
import { mediaRouter, uploadsRouter } from './handlers/mediaRoutes';
import { usersRouter } from './handlers/usersRoutes';
import { getDriveIntegrationStatus } from './services/driveOAuth';
import { syncDriveRepository } from './services/driveSync';
import { runScheduledPublishing } from './services/publishing';

export function createApiApp(): express.Express {
  const app = express();
  const { allowedOrigins } = getEnvConfig();

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        if (allowedOrigins.includes(origin)) return callback(null, true);
        return callback(new Error(`CORS policy blocked origin: ${origin}`));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Firebase-AppCheck', 'Content-Range', 'Range'],
      exposedHeaders: ['Content-Range', 'Accept-Ranges', 'Content-Length', 'Content-Type'],
    })
  );

  // Raw binary streaming parser for resumable upload chunks (never buffered in memory across whole file)
  app.use('/api/uploads/:jobId/chunk', express.raw({ type: '*/*', limit: '16mb' }));
  app.use('/uploads/:jobId/chunk', express.raw({ type: '*/*', limit: '16mb' }));

  app.use(express.json({ limit: '2mb' }));

  // Healthcheck
  app.get(['/api/health', '/health'], (_req, res) => {
    res.status(firebaseInitError ? 503 : 200).json({
      status: firebaseInitError ? 'degraded' : 'ok',
      service: 'genz-school-lms-api',
      firebaseConfigured: !firebaseInitError && Boolean(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || process.env.FIREBASE_PRIVATE_KEY || process.env.FUNCTIONS_EMULATOR),
      ...(firebaseInitError ? { firebaseInitError } : {}),
      timestamp: new Date().toISOString(),
    });
  });

  // Fail cleanly with JSON 503 if Firebase Admin credentials failed to initialize
  app.use(['/api', '/'], (req, res, next) => {
    if (firebaseInitError && !req.path.endsWith('/health')) {
      res.status(503).json({
        error: {
          code: 'FIREBASE_ADMIN_CONFIG_ERROR',
          message: `Firebase Admin SDK configuration error: ${firebaseInitError}`,
        },
      });
      return;
    }
    next();
  });

  // Daily Vercel Cron handler (secured by CRON_SECRET when configured)
  app.all(['/api/cron', '/cron'], async (req, res) => {
    const cronSecret = process.env.CRON_SECRET;
    if (cronSecret && req.header('Authorization') !== `Bearer ${cronSecret}`) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Unauthorized cron invocation' } });
      return;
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
      res.json({ ok: true, publishCounts, syncSummary });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Cron job failed';
      res.status(500).json({ ok: false, error: message });
    }
  });

  // Public non-secret site branding & editable content config (for login/public pages)
  app.get(['/api/public/site-config', '/public/site-config'], async (_req, res) => {
    try {
      const snap = await db.doc('settings/global').get();
      if (!snap.exists) {
        res.json({ branding: null, siteContent: DEFAULT_SITE_CONTENT });
        return;
      }
      const data = snap.data() as SystemSettings;
      res.json({
        branding: data.branding || null,
        siteContent: mergeSiteContent(data.siteContent),
      });
    } catch {
      res.json({ branding: null, siteContent: DEFAULT_SITE_CONTENT });
    }
  });

  // Mount under both /api/* (Firebase Hosting rewrite) and /* (direct Function URL)
  const apiRouter = express.Router();
  apiRouter.use('/auth', authRouter);
  apiRouter.use('/users', usersRouter);
  apiRouter.use('/content', contentRouter);
  apiRouter.use('/drive', driveRouter);
  apiRouter.use('/media', mediaRouter);
  apiRouter.use('/uploads', uploadsRouter);
  apiRouter.use('/admin', adminRouter);

  app.use('/api', apiRouter);
  app.use('/', apiRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'API route not found.' } });
  });

  return app;
}
