import type { IncomingMessage, ServerResponse } from 'node:http';
import { db } from '../server/db/database.ts';
import { createApp, attachErrorHandler } from '../server/app.ts';

const app = createApp();
attachErrorHandler(app);

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  await db.initMongoIfConfigured();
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
