import pg from 'pg';

/**
 * PostgreSQL backing store for the shared JSON snapshot and uploaded files.
 *
 * The platform keeps its documents in memory and persists whole snapshots, so the
 * database only needs two tables: one jsonb row for the snapshot and one bytea row
 * per uploaded file. Everything is created on first connect, so a fresh database
 * (Neon, Supabase, Railway, Render, local Postgres) works without a migration step.
 */

const SNAPSHOT_ID = 'freelancehub_main';

const SNAPSHOT_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS freelancehub_snapshots (
    id text PRIMARY KEY,
    data jsonb NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT now()
  )
`;

const UPLOAD_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS freelancehub_uploads (
    name text PRIMARY KEY,
    mime_type text NOT NULL,
    data bytea NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  )
`;

let pool: pg.Pool | null = null;
let schemaPromise: Promise<void> | null = null;

/** Accepts `POSTGRES_URL` or the common `DATABASE_URL` alias. */
export function postgresConnectionString(): string {
  return process.env.POSTGRES_URL?.trim() || process.env.DATABASE_URL?.trim() || '';
}

export function isPostgresConfigured(): boolean {
  return postgresConnectionString().length > 0;
}

function isLocalConnection(connectionString: string): boolean {
  return /@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(connectionString) || connectionString.includes('host=/');
}

function getPool(): pg.Pool {
  if (pool) return pool;

  const connectionString = postgresConnectionString();
  const sslDisabled = process.env.POSTGRES_SSL?.trim().toLowerCase() === 'disable' || /[?&]sslmode=disable/.test(connectionString);
  const useSsl = !sslDisabled && !isLocalConnection(connectionString);

  pool = new pg.Pool({
    connectionString,
    ssl: useSsl ? { rejectUnauthorized: false } : undefined,
    // Serverless functions are short-lived; keep a single connection per instance.
    max: Number(process.env.POSTGRES_POOL_MAX) || 1,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 8_000,
  });

  pool.on('error', (err) => {
    console.error('PostgreSQL idle client error:', err);
  });

  return pool;
}

async function ensureSchema(): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      const client = await getPool().connect();
      try {
        await client.query(SNAPSHOT_TABLE_SQL);
        await client.query(UPLOAD_TABLE_SQL);
      } finally {
        client.release();
      }
    })().catch((err) => {
      schemaPromise = null;
      throw err;
    });
  }
  return schemaPromise;
}

async function query<T extends pg.QueryResultRow>(text: string, values: unknown[] = []): Promise<pg.QueryResult<T>> {
  await ensureSchema();
  return getPool().query<T>(text, values);
}

export async function readPostgresSnapshot(): Promise<Record<string, unknown> | null> {
  const result = await query<{ data: Record<string, unknown> }>(
    'SELECT data FROM freelancehub_snapshots WHERE id = $1',
    [SNAPSHOT_ID]
  );
  const row = result.rows[0];
  if (!row || !row.data || typeof row.data !== 'object') return null;
  return row.data;
}

export async function writePostgresSnapshot(snapshot: unknown): Promise<void> {
  await query(
    `INSERT INTO freelancehub_snapshots (id, data, updated_at)
     VALUES ($1, $2::jsonb, now())
     ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`,
    [SNAPSHOT_ID, JSON.stringify(snapshot)]
  );
}

/**
 * Runs the merge callback inside a transaction that locks the snapshot row, so two requests
 * can never read the same version and overwrite each other's saved rows.
 */
export async function mergePostgresSnapshot(
  merge: (current: Record<string, unknown> | null) => unknown
): Promise<Record<string, unknown>> {
  await ensureSchema();
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await client.query<{ data: Record<string, unknown> }>(
      'SELECT data FROM freelancehub_snapshots WHERE id = $1 FOR UPDATE',
      [SNAPSHOT_ID]
    );
    const current = result.rows[0]?.data ?? null;
    const next = merge(current) as Record<string, unknown>;
    await client.query(
      `INSERT INTO freelancehub_snapshots (id, data, updated_at)
       VALUES ($1, $2::jsonb, now())
       ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`,
      [SNAPSHOT_ID, JSON.stringify(next)]
    );
    await client.query('COMMIT');
    return next;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

export async function savePostgresUpload(name: string, mimeType: string, buffer: Buffer): Promise<void> {
  await query(
    `INSERT INTO freelancehub_uploads (name, mime_type, data, created_at)
     VALUES ($1, $2, $3, now())
     ON CONFLICT (name) DO UPDATE SET mime_type = EXCLUDED.mime_type, data = EXCLUDED.data`,
    [name, mimeType, buffer]
  );
}

export async function readPostgresUpload(name: string): Promise<{ mimeType: string; data: Buffer } | null> {
  const result = await query<{ mime_type: string; data: Buffer }>(
    'SELECT mime_type, data FROM freelancehub_uploads WHERE name = $1',
    [name]
  );
  const row = result.rows[0];
  if (!row || !row.data) return null;
  const data = Buffer.isBuffer(row.data) ? row.data : Buffer.from(row.data as unknown as Uint8Array);
  return { mimeType: row.mime_type || 'application/octet-stream', data };
}
