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
  await new Promise<void>((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      db.flush().finally(resolve);
    };
    res.once('finish', done);
    res.once('close', done);
    try {
      (app as unknown as (req: IncomingMessage, res: ServerResponse) => void)(req, res);
    } catch {
      done();
    }
  });
}
