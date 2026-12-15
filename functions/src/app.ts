import cors from 'cors';
import express from 'express';
import { getEnvConfig } from './config/env';
import { adminRouter } from './handlers/adminRoutes';
import { authRouter } from './handlers/authRoutes';
import { contentRouter } from './handlers/contentRoutes';
import { driveRouter } from './handlers/driveRoutes';
import { mediaRouter, uploadsRouter } from './handlers/mediaRoutes';
import { usersRouter } from './handlers/usersRoutes';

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
    res.json({ status: 'ok', service: 'genz-school-lms-api', timestamp: new Date().toISOString() });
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
