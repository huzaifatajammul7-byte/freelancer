import type { ServerResponse } from 'node:http';
import { db } from '../db/database.ts';

const FLUSH_TIMEOUT_MS = 12_000;

/**
 * Serverless hosts freeze the function as soon as the response is sent. The snapshot write is
 * queued in the background, so a frozen instance could drop it and a saved user vanished.
 * Holding `res.end` until the write finishes makes every change reach the shared store before
 * the client gets its answer. The timeout keeps a slow store from hanging a request.
 */
export function attachFlushGate(res: ServerResponse): void {
  const tagged = res as ServerResponse & { __flushGateAttached?: boolean };
  if (tagged.__flushGateAttached) return;
  tagged.__flushGateAttached = true;

  const originalEnd = res.end.bind(res) as (...args: unknown[]) => ServerResponse;
  let waiting = false;
  let sent = false;

  const sendNow = (args: unknown[]) => {
    if (sent) return;
    sent = true;
    (originalEnd as (...a: unknown[]) => void)(...args);
  };

  (res as unknown as { end: (...args: unknown[]) => ServerResponse }).end = (
    ...args: unknown[]
  ) => {
    if (sent || waiting) return res;
    waiting = true;

    let timer: ReturnType<typeof setTimeout> | undefined;
    const timedOut = new Promise<void>((resolve) => {
      timer = setTimeout(resolve, FLUSH_TIMEOUT_MS);
    });

    void Promise.race([db.flush().catch(() => undefined), timedOut]).finally(() => {
      if (timer) clearTimeout(timer);
      sendNow(args);
    });

    return res;
  };
}
