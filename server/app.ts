import express from 'express';
import { db } from './db/database.ts';
import { apiLimiter } from './middleware/security.ts';
import { emailVerificationGate } from './middleware/gates.ts';
import { attachFlushGate } from './middleware/flushGate.ts';
import authRoutes from './routes/auth.ts';
import profileRoutes from './routes/profiles.ts';
import projectRoutes from './routes/projects.ts';
import assessmentRoutes from './routes/assessments.ts';
import messageRoutes from './routes/messages.ts';
import uploadRoutes from './routes/uploads.ts';
import adminRoutes from './routes/admin.ts';

function createCorsMiddleware(): express.RequestHandler {
  const raw = process.env.CORS_ORIGIN?.trim() || '';
  const allowedOrigins = raw
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  return (req, res, next) => {
    const requestOrigin = req.headers.origin?.replace(/\/+$/, '');
    if (allowedOrigins.length > 0 && requestOrigin) {
      if (allowedOrigins.includes('*')) {
        res.setHeader('Access-Control-Allow-Origin', '*');
      } else if (allowedOrigins.includes(requestOrigin)) {
        res.setHeader('Access-Control-Allow-Origin', requestOrigin);
        res.setHeader('Vary', 'Origin');
      }
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
    }

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }

    next();
  };
}

export function createApp(): express.Express {
  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Every response waits for queued snapshot writes, so a serverless instance that is frozen
  // right after responding cannot lose the change it just accepted.
  app.use((_req, res, next) => {
    attachFlushGate(res);
    next();
  });

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(createCorsMiddleware());
  app.use(express.json({ limit: '8mb' }));
  app.use('/api', apiLimiter);
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      database: db.isPostgresConnected()
        ? 'postgresql'
        : db.isBlobConnected()
          ? 'vercel-blob'
          : 'local-persistent',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  // Nothing below this line is reachable until the account email is verified.
  app.use('/api', emailVerificationGate);
  app.use('/api', profileRoutes);
  app.use('/api', projectRoutes);
  app.use('/api', assessmentRoutes);
  app.use('/api', messageRoutes);
  app.use('/api', uploadRoutes);
  app.use('/api/admin', adminRoutes);

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  return app;
}

export function attachErrorHandler(app: express.Express): void {
  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('Unhandled server error:', err);
    res.status(500).json({ error: 'An unexpected server error occurred.' });
  });
}
