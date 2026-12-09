import type { IncomingMessage, ServerResponse } from 'node:http';
import { db } from './db/database.ts';
import { createApp, attachErrorHandler } from './app.ts';

const app = createApp();
attachErrorHandler(app);

/**
 * Vercel/serverless entry. The same Express app is used locally, so API
 * behaviour is identical in `bun run dev` and on Vercel.
 */
export default async function handler(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  await db.initPostgresIfConfigured();
  await db.initBlobIfConfigured();
  await db.refreshFromStore();
  // The app holds the response until queued snapshot writes finish (see flushGate), so the
  // answer never reaches the browser before the save is in the shared store.
  await new Promise<void>((resolve) => {
    res.once('finish', resolve);
    res.once('close', resolve);
    try {
      (app as unknown as (req: IncomingMessage, res: ServerResponse) => void)(req, res);
    } catch {
      resolve();
    }
  });
}
