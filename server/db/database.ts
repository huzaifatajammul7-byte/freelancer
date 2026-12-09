import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { del as delBlob, get as getBlob, list as listBlobs, put as putBlob } from '@vercel/blob';
import {
  isPostgresConfigured,
  mergePostgresSnapshot,
  readPostgresSnapshot,
  readPostgresUpload,
  savePostgresUpload,
  writePostgresSnapshot,
} from './postgres.ts';
import type { DatabaseSnapshot } from '../types.ts';
import { hashPassword } from '../middleware/security.ts';

function resolveDataDir(): string {
  if (process.env.VERCEL === '1' || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    return path.join(os.tmpdir(), 'freelancehub-data');
  }
  const localDir = path.resolve(process.cwd(), '.data');
  try {
    if (!fs.existsSync(localDir)) {
      fs.mkdirSync(localDir, { recursive: true });
    }
    fs.accessSync(localDir, fs.constants.W_OK);
    return localDir;
  } catch {
    return path.join(os.tmpdir(), 'freelancehub-data');
  }
}

const DATA_DIR = resolveDataDir();
const DB_FILE = path.join(DATA_DIR, 'freelancehub.json');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

// Serverless hosts give every instance its own /tmp, so when PostgreSQL credentials are
// unavailable the app falls back to a private Vercel Blob store that all instances share.
const BLOB_SNAPSHOT_PATH = 'freelancehub/snapshot.json';
const BLOB_UPLOAD_PREFIX = 'freelancehub/uploads';
// Blob storage has no compare-and-swap, so parallel instances used to overwrite each other's
// snapshot and silently drop the users they had just saved. A short lease on this path
// serialises the read-merge-write step across instances.
const BLOB_LOCK_PATH = 'freelancehub/write.lock';
const BLOB_LOCK_TTL_MS = 20_000;
const BLOB_LOCK_WAIT_MS = 40_000;

function isBlobConfigured(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
}

type CollectionKey =
  | 'users'
  | 'freelancerProfiles'
  | 'clientProfiles'
  | 'portfolio'
  | 'skills'
  | 'assessments'
  | 'assessmentResults'
  | 'interviewSessions'
  | 'projects'
  | 'proposals'
  | 'reviews'
  | 'messages'
  | 'notifications'
  | 'reports'
  | 'auditLogs';

const SNAPSHOT_COLLECTIONS: CollectionKey[] = [
  'users',
  'freelancerProfiles',
  'clientProfiles',
  'portfolio',
  'skills',
  'assessments',
  'assessmentResults',
  'interviewSessions',
  'projects',
  'proposals',
  'reviews',
  'messages',
  'notifications',
  'reports',
  'auditLogs',
];

function cloneSnapshot(snapshot: DatabaseSnapshot): DatabaseSnapshot {
  return JSON.parse(JSON.stringify(snapshot)) as DatabaseSnapshot;
}

function recordKey(item: unknown): string {
  if (item && typeof item === 'object') {
    const id = (item as { id?: unknown }).id;
    if (typeof id === 'string' && id) return `id:${id}`;
  }
  return `value:${JSON.stringify(item)}`;
}

function sameRecord(a: unknown, b: unknown): boolean {
  if (a === undefined || b === undefined) return a === b;
  return JSON.stringify(a) === JSON.stringify(b);
}

function recordId(item: unknown): string | undefined {
  if (item && typeof item === 'object') {
    const id = (item as { id?: unknown }).id;
    if (typeof id === 'string' && id) return id;
  }
  return undefined;
}

/**
 * Three-way merge of one collection: `base` is the snapshot this instance last read from the
 * store, `local` holds this instance's changes, `remote` is what is committed right now.
 *
 * Rows are only ever dropped through an explicit tombstone, never because one side happened
 * to be holding an older snapshot, so a saved user cannot be erased by another instance.
 * When both sides changed the same row, this instance's version wins.
 */
function mergeCollection<T>(base: T[], local: T[], remote: T[], deleted: Set<string>): T[] {
  const baseMap = new Map(base.map((item) => [recordKey(item), item]));
  const localMap = new Map(local.map((item) => [recordKey(item), item]));
  const remoteMap = new Map(remote.map((item) => [recordKey(item), item]));

  const resolve = (key: string): T | undefined => {
    const b = baseMap.get(key);
    const l = localMap.get(key);
    const r = remoteMap.get(key);

    if (l === undefined) return r;
    if (r === undefined) return l;
    return sameRecord(l, b) ? r : l;
  };

  const merged: T[] = [];
  const seen = new Set<string>();
  const push = (value: T | undefined) => {
    if (value === undefined) return;
    const id = recordId(value);
    if (id !== undefined && deleted.has(id)) return;
    merged.push(value);
  };

  for (const key of remoteMap.keys()) {
    push(resolve(key));
    seen.add(key);
  }
  for (const key of localMap.keys()) {
    if (seen.has(key)) continue;
    push(resolve(key));
  }
  return merged;
}

export function mergeSnapshots(
  base: DatabaseSnapshot,
  local: DatabaseSnapshot,
  remote: DatabaseSnapshot
): DatabaseSnapshot {
  const merged = { ...remote };
  const deleted = new Set<string>([
    ...(base.deletions ?? []),
    ...(local.deletions ?? []),
    ...(remote.deletions ?? []),
  ]);
  const target = merged as unknown as Record<CollectionKey, unknown[]>;
  for (const key of SNAPSHOT_COLLECTIONS) {
    target[key] = mergeCollection(
      (base[key] ?? []) as unknown[],
      (local[key] ?? []) as unknown[],
      (remote[key] ?? []) as unknown[],
      deleted
    );
  }
  merged.deletions = [...deleted];
  merged.adminCredential = sameRecord(local.adminCredential, base.adminCredential)
    ? remote.adminCredential
    : local.adminCredential;
  return merged;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** True when every row of `want` is present in `have`. */
function snapshotContains(have: DatabaseSnapshot, want: DatabaseSnapshot): boolean {
  for (const key of SNAPSHOT_COLLECTIONS) {
    const haveKeys = new Set(((have[key] ?? []) as unknown[]).map(recordKey));
    for (const item of (want[key] ?? []) as unknown[]) {
      if (!haveKeys.has(recordKey(item))) return false;
    }
  }
  return true;
}

/**
 * Writes a snapshot into the live object instead of swapping the object: requests that are
 * mid-flight hold references to these arrays, and replacing them dropped their new rows.
 */
function applySnapshotInPlace(target: DatabaseSnapshot, source: DatabaseSnapshot): void {
  const targetRecord = target as unknown as Record<string, unknown[]>;
  const sourceRecord = source as unknown as Record<string, unknown[]>;
  for (const key of SNAPSHOT_COLLECTIONS) {
    const incoming = sourceRecord[key] ?? [];
    const current = targetRecord[key];
    if (!Array.isArray(current)) {
      targetRecord[key] = [...incoming];
      continue;
    }
    if (current === incoming) continue;
    current.length = 0;
    for (const item of incoming) current.push(item);
  }
  target.deletions = [...(source.deletions ?? [])];
  target.adminCredential = source.adminCredential;
}

function isBlobPreconditionError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const candidate = err as { name?: string; code?: string; message?: string };
  return (
    candidate.name === 'BlobPreconditionFailedError' ||
    candidate.code === 'precondition_failed' ||
    /precondition/i.test(candidate.message ?? '')
  );
}

// Demo accounts shipped with early builds. They must never appear in the admin console,
// so any snapshot that still contains them is cleaned on load.
const DEMO_ACCOUNT_EMAILS = new Set([
  'maya@freelancehub.demo',
  'daniel@freelancehub.demo',
  'elena@freelancehub.demo',
  'liam@freelancehub.demo',
  'client@northstar.demo',
  'marcus@veridian.demo',
]);

function createSeedData(): DatabaseSnapshot {
  return {
    users: [],
    freelancerProfiles: [],
    clientProfiles: [],
    portfolio: [],
    skills: [
      { id: 'sk-1', name: 'React', category: 'Frontend', description: 'Component architecture, hooks, routing, and accessible state management.' },
      { id: 'sk-2', name: 'Node.js', category: 'Backend', description: 'Express APIs, async workflows, authentication, and server security.' },
      { id: 'sk-3', name: 'MongoDB', category: 'Database', description: 'Document modeling, indexing, aggregation pipelines, and validation.' },
      { id: 'sk-4', name: 'UI/UX Design', category: 'Design', description: 'Information hierarchy, form ergonomics, responsive layouts, and WCAG contrast.' },
      { id: 'sk-5', name: 'CSS3', category: 'Frontend', description: 'Grid, Flexbox, custom properties, and responsive layout systems.' },
      { id: 'sk-6', name: 'API Security', category: 'Security', description: 'Password hashing, JWT/Bearer verification, RBAC, and input validation.' },
    ],
    assessments: [
      {
        id: 'q-react-1',
        skill: 'React',
        type: 'mcq',
        difficulty: 'Intermediate',
        prompt: 'Which pattern prevents stale closures when updating React state based on its previous value inside an asynchronous handler?',
        options: [
          'Pass a functional updater callback `setState(prev => ...)`',
          'Mutate the state array directly before calling `setState`',
          'Wrap `setState` inside `useMemo`',
          'Call `forceUpdate()` after every render',
        ],
        correctOptionIndex: 0,
        rubricNotes: 'Functional state updates always receive the latest committed state.',
      },
      {
        id: 'q-react-2',
        skill: 'React',
        type: 'coding',
        difficulty: 'Intermediate',
        prompt: 'Write a React hook or helper function `filterProjectsBySkill(projects, selectedSkill)` that safely returns matching projects case-insensitively without mutating the input array.',
        starterCode: 'function filterProjectsBySkill(projects, selectedSkill) {\n  // return filtered projects without mutating\n}',
        expectedKeywords: ['filter', 'toLowerCase', 'some', 'includes'],
        rubricNotes: 'Checks non-mutating `.filter()` usage, case normalization, and empty-filter handling.',
      },
      {
        id: 'q-react-3',
        skill: 'React',
        type: 'practical',
        difficulty: 'Beginner',
        prompt: 'A form input keeps losing focus on every keystroke inside a React component. Explain the most likely root cause and how you fix it.',
        expectedKeywords: ['component', 'defined', 'inside', 'key', 'render'],
        rubricNotes: 'Must identify inline component definition inside parent render or unstable `key` prop.',
      },
      {
        id: 'q-react-4',
        skill: 'React',
        type: 'problem_solving',
        difficulty: 'Advanced',
        prompt: 'How do you structure protected routes in React Router so client-side navigation enforces roles while preventing unauthorized API data exposure?',
        expectedKeywords: ['server', 'token', 'role', 'route', 'guard'],
        rubricNotes: 'Client route guards improve UX, while server API routes enforce real role authorization.',
      },
      {
        id: 'q-node-1',
        skill: 'Node.js',
        type: 'mcq',
        difficulty: 'Intermediate',
        prompt: 'Why should password verification use `crypto.timingSafeEqual` after `scrypt` instead of `===`?',
        options: [
          'It prevents timing side-channel attacks that leak hash prefix matches',
          'It automatically encrypts the database connection',
          'It compresses the password before hashing',
          'It bypasses salt generation',
        ],
        correctOptionIndex: 0,
        rubricNotes: 'Constant-time comparison eliminates timing side-channel leaks.',
      },
      {
        id: 'q-node-2',
        skill: 'Node.js',
        type: 'coding',
        difficulty: 'Intermediate',
        prompt: 'Write an Express middleware `requireRole(role)` that checks `req.auth?.accountType` and returns HTTP 401 or 403 appropriately.',
        starterCode: 'function requireRole(role) {\n  return (req, res, next) => {\n    // validate auth and role\n  };\n}',
        expectedKeywords: ['401', '403', 'next', 'status', 'auth'],
        rubricNotes: 'Distinguishes unauthenticated (401) from unauthorized role (403) and calls `next()`.',
      },
      {
        id: 'q-node-3',
        skill: 'Node.js',
        type: 'practical',
        difficulty: 'Intermediate',
        prompt: 'A user uploads a CV PDF via an Express endpoint. List three essential security validations before saving it to disk.',
        expectedKeywords: ['mime', 'size', 'path', 'extension', 'uuid'],
        rubricNotes: 'Checks MIME/extension allowlist, max file size, randomized filename, and path confinement.',
      },
      {
        id: 'q-mongo-1',
        skill: 'MongoDB',
        type: 'mcq',
        difficulty: 'Intermediate',
        prompt: 'How do you prevent NoSQL operator injection (e.g. `{"$gt": ""}`) when querying MongoDB from Express request bodies?',
        options: [
          'Validate and coerce input fields to strict expected primitive types like `string` before querying',
          'Store all passwords in plaintext',
          'Disable indexes on the collection',
          'Use `JSON.parse` twice on `req.body`',
        ],
        correctOptionIndex: 0,
        rubricNotes: 'Strict type validation blocks object operator payloads.',
      },
      {
        id: 'q-mongo-2',
        skill: 'MongoDB',
        type: 'problem_solving',
        difficulty: 'Advanced',
        prompt: 'In FreelanceHub, should `Proposals` be embedded inside `Projects` or stored in their own collection? Justify your choice.',
        expectedKeywords: ['collection', 'index', 'growth', 'query', 'freelancer'],
        rubricNotes: 'Separate collection avoids 16MB document bloat and allows querying proposals directly by `freelancerId` and `projectId`.',
      },
      {
        id: 'q-uiux-1',
        skill: 'UI/UX Design',
        type: 'mcq',
        difficulty: 'Beginner',
        prompt: 'Why is placing form labels directly above input fields preferred over inline placeholder-only inputs?',
        options: [
          'Labels remain visible while typing, improve screen reader clarity, and speed up vertical visual scanning',
          'Placeholders cannot accept CSS colors',
          'Labels disable browser autocomplete',
          'It reduces HTML file size by half',
        ],
        correctOptionIndex: 0,
        rubricNotes: 'Persistent top-aligned labels improve usability, accessibility, and completion speed.',
      },
      {
        id: 'q-uiux-2',
        skill: 'UI/UX Design',
        type: 'practical',
        difficulty: 'Intermediate',
        prompt: 'How would you design a Freelancer Comparison view so a beginner with high assessment scores is evaluated fairly alongside a senior freelancer with 20 reviews?',
        expectedKeywords: ['assessment', 'portfolio', 'verified', 'evidence', 'metric'],
        rubricNotes: 'Highlights verified assessment scores, portfolio evidence, and explicit "No reviews yet" rather than hiding newcomers.',
      },
    ],
    assessmentResults: [],
    interviewSessions: [],
    projects: [],
    proposals: [],
    reviews: [],
    messages: [],
    notifications: [],
    reports: [],
    auditLogs: [],
    deletions: [],
    adminCredential: null,
  };
}

class DatabaseManager {
  private data: DatabaseSnapshot;
  private postgresConnected = false;
  private postgresInitPromise: Promise<void> | null = null;
  private postgresWriteQueue: Promise<void> = Promise.resolve();
  private blobConnected = false;
  private blobInitPromise: Promise<void> | null = null;
  private blobWriteQueue: Promise<void> = Promise.resolve();
  // Last snapshot this instance read from (or wrote to) the shared store, used as the merge base.
  private lastSyncedSnapshot: DatabaseSnapshot | null = null;

  constructor() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (!fs.existsSync(UPLOADS_DIR)) {
        fs.mkdirSync(UPLOADS_DIR, { recursive: true });
      }
    } catch {
      // Continue cleanly if running on a read-only filesystem
    }

    if (fs.existsSync(DB_FILE)) {
      try {
        const raw = fs.readFileSync(DB_FILE, 'utf8');
        this.data = this.normalizeSnapshot(JSON.parse(raw) as Partial<DatabaseSnapshot>);
        if (this.purgeDemoRecords()) {
          this.writeLocalFile();
        }
      } catch {
        this.data = createSeedData();
        this.writeLocalFile();
      }
    } else {
      this.data = createSeedData();
      this.writeLocalFile();
    }
  }

  /**
   * Removes leftover demo records and everything that belongs to them.
   * Returns true when the snapshot changed so the caller can persist it.
   */
  private purgeDemoRecords(): boolean {
    const demoUserIds = new Set(
      this.data.users
        .filter((u) => DEMO_ACCOUNT_EMAILS.has((u.email || '').trim().toLowerCase()))
        .map((u) => u.id)
    );
    if (demoUserIds.size === 0) return false;

    const before = JSON.stringify(this.data);
    const keep = (id: string | null | undefined) => !id || !demoUserIds.has(id);

    this.data.users = this.data.users.filter((u) => !demoUserIds.has(u.id));
    this.data.freelancerProfiles = this.data.freelancerProfiles.filter((p) => keep(p.userId));
    this.data.clientProfiles = this.data.clientProfiles.filter((p) => keep(p.userId));
    this.data.portfolio = this.data.portfolio.filter((p) => keep(p.userId));
    this.data.assessmentResults = this.data.assessmentResults.filter((r) => keep(r.userId));
    this.data.interviewSessions = this.data.interviewSessions.filter((s) => keep(s.userId));
    this.data.notifications = this.data.notifications.filter((n) => keep(n.userId));
    this.data.reports = this.data.reports.filter((r) => keep(r.reporterId));
    this.data.messages = this.data.messages.filter(
      (m) => keep(m.senderId) && keep(m.recipientId)
    );
    this.data.projects = this.data.projects.filter((p) => keep(p.clientId));

    const projectIds = new Set(this.data.projects.map((p) => p.id));
    this.data.proposals = this.data.proposals.filter(
      (p) => keep(p.freelancerId) && projectIds.has(p.projectId)
    );
    this.data.reviews = this.data.reviews.filter(
      (r) => keep(r.clientId) && keep(r.freelancerId) && projectIds.has(r.projectId)
    );
    this.data.auditLogs = this.data.auditLogs.filter((l) => l.action !== 'PLATFORM_SEEDED');

    return JSON.stringify(this.data) !== before;
  }

  private normalizeSnapshot(raw: Partial<DatabaseSnapshot>): DatabaseSnapshot {
    const fallback = createSeedData();
    return {
      ...fallback,
      ...raw,
      users: Array.isArray(raw.users) ? raw.users : fallback.users,
      freelancerProfiles: Array.isArray(raw.freelancerProfiles)
        ? raw.freelancerProfiles.map((fp) => ({
            ...fp,
            interviewScore:
              typeof fp.interviewScore === 'number'
                ? fp.interviewScore
                : fp.interviewAssessment?.score ?? null,
          }))
        : fallback.freelancerProfiles,
      clientProfiles: Array.isArray(raw.clientProfiles)
        ? raw.clientProfiles.map((cp) => {
            const seedMatch = fallback.clientProfiles.find((s) => s.userId === cp.userId);
            const userMatch = Array.isArray(raw.users)
              ? raw.users.find((u) => u.id === cp.userId)
              : undefined;
            return {
              ...cp,
              fullName: cp.fullName || seedMatch?.fullName || userMatch?.fullName || '',
              avatarUrl: cp.avatarUrl || seedMatch?.avatarUrl || '',
              companyName: cp.companyName ?? seedMatch?.companyName ?? '',
              contactEmail: cp.contactEmail || seedMatch?.contactEmail || userMatch?.email || '',
              phoneNumber: cp.phoneNumber || seedMatch?.phoneNumber || '',
              country: cp.country || seedMatch?.country || '',
              hiringRequirements: cp.hiringRequirements || seedMatch?.hiringRequirements || '',
              profileCompleted:
                typeof cp.profileCompleted === 'boolean'
                  ? cp.profileCompleted
                  : Boolean(seedMatch?.profileCompleted),
            };
          })
        : fallback.clientProfiles,
      portfolio: Array.isArray(raw.portfolio) ? raw.portfolio : fallback.portfolio,
      skills: Array.isArray(raw.skills) ? raw.skills : fallback.skills,
      assessments: Array.isArray(raw.assessments) ? raw.assessments : fallback.assessments,
      assessmentResults: Array.isArray(raw.assessmentResults)
        ? raw.assessmentResults
        : fallback.assessmentResults,
      interviewSessions: Array.isArray(raw.interviewSessions)
        ? raw.interviewSessions
        : fallback.interviewSessions,
      projects: Array.isArray(raw.projects) ? raw.projects : fallback.projects,
      proposals: Array.isArray(raw.proposals) ? raw.proposals : fallback.proposals,
      reviews: Array.isArray(raw.reviews) ? raw.reviews : fallback.reviews,
      messages: Array.isArray(raw.messages) ? raw.messages : fallback.messages,
      notifications: Array.isArray(raw.notifications)
        ? raw.notifications
        : fallback.notifications,
      reports: Array.isArray(raw.reports) ? raw.reports : fallback.reports,
      auditLogs: Array.isArray(raw.auditLogs) ? raw.auditLogs : fallback.auditLogs,
      deletions: Array.isArray(raw.deletions) ? raw.deletions : fallback.deletions,
      adminCredential:
        raw.adminCredential !== undefined ? raw.adminCredential : fallback.adminCredential,
    };
  }

  private writeLocalFile(): void {
    try {
      const tmpFile = `${DB_FILE}.${crypto.randomBytes(4).toString('hex')}.tmp`;
      fs.writeFileSync(tmpFile, JSON.stringify(this.data, null, 2), 'utf8');
      fs.renameSync(tmpFile, DB_FILE);
    } catch {
      // Ignore disk write failures when backed by PostgreSQL or read-only storage
    }
  }

  async initPostgresIfConfigured(): Promise<void> {
    if (this.postgresConnected) return;
    if (this.postgresInitPromise) return this.postgresInitPromise;
    if (!isPostgresConfigured()) return;

    this.postgresInitPromise = (async () => {
      try {
        const existing = await readPostgresSnapshot();

        if (existing && typeof existing === 'object') {
          this.data = this.normalizeSnapshot(existing as Partial<DatabaseSnapshot>);
          this.purgeDemoRecords();
          this.writeLocalFile();
        } else {
          // First run on Postgres: import the snapshot this deployment already had, so an
          // existing Blob-backed site keeps its users and projects after the switch.
          let initialSnapshot = JSON.parse(JSON.stringify(this.data)) as DatabaseSnapshot;
          if (isBlobConfigured()) {
            try {
              const blobSnapshot = await this.readSnapshotFromBlob();
              if (blobSnapshot) {
                initialSnapshot = blobSnapshot;
                this.data = blobSnapshot;
                this.writeLocalFile();
              }
            } catch (err) {
              console.error('Snapshot import from Vercel Blob skipped:', err);
            }
          }
          await writePostgresSnapshot(initialSnapshot);
        }

        this.postgresConnected = true;
        console.log('Connected to PostgreSQL snapshot store.');
      } catch (err) {
        this.postgresInitPromise = null;
        console.error('PostgreSQL connection failed, continuing with local persistent store:', err);
      }
    })();

    return this.postgresInitPromise;
  }

  /**
   * Serverless hosts run several instances in parallel and each one caches the snapshot it
   * read at cold start. Re-reading the committed snapshot at the start of every request keeps
   * those instances from overwriting rows (new users, admin setup, projects) created elsewhere,
   * which otherwise made accounts and admin sessions appear to vanish after a reload.
   */
  async refreshFromPostgres(): Promise<void> {
    if (!this.postgresConnected) return;
    try {
      const existing = await readPostgresSnapshot();
      if (existing && typeof existing === 'object') {
        this.data = this.normalizeSnapshot(existing as Partial<DatabaseSnapshot>);
      }
    } catch (err) {
      console.error('PostgreSQL snapshot refresh failed, using cached snapshot:', err);
    }
  }

  isPostgresConnected(): boolean {
    return this.postgresConnected;
  }

  /**
   * Shares one JSON snapshot through a private Vercel Blob store. Used when PostgreSQL
   * credentials are missing or rejected, so signups and admin changes survive reloads
   * instead of disappearing with the instance that created them.
   */
  async initBlobIfConfigured(): Promise<void> {
    if (this.blobConnected) return;
    if (this.blobInitPromise) return this.blobInitPromise;
    // PostgreSQL is the primary store; the Blob snapshot must not overwrite newer data.
    if (this.postgresConnected) return;
    if (!isBlobConfigured()) return;

    this.blobInitPromise = (async () => {
      try {
        const existing = await this.readSnapshotFromBlob();
        if (existing) {
          this.data = existing;
          this.purgeDemoRecords();
          this.lastSyncedSnapshot = cloneSnapshot(this.data);
          this.writeLocalFile();
        } else {
          // A failed or empty read must never seed the store with this instance's cold-start
          // data: that would delete every user another instance already saved. Commit through
          // the merge, which keeps whatever is really in the store.
          await this.commitSnapshotToBlob(cloneSnapshot(this.data));
          this.lastSyncedSnapshot = cloneSnapshot(this.data);
        }
        this.blobConnected = true;
        console.log('Connected to the Vercel Blob snapshot store.');
      } catch (err) {
        this.blobInitPromise = null;
        console.error('Vercel Blob init failed, continuing with local persistent store:', err);
      }
    })();

    return this.blobInitPromise;
  }

  private async readSnapshotFromBlob(): Promise<DatabaseSnapshot | null> {
    const result = await this.readSnapshotFromBlobWithEtag();
    return result ? result.snapshot : null;
  }

  /**
   * Reads the committed snapshot together with its live ETag. `get` can answer from the CDN
   * cache with an old ETag, and every conditional write then failed against the real one, which
   * silently dropped saves. `list` is never cached, so its ETag is the live one, and fetching the
   * blob URL with that ETag in the query string bypasses the cached body as well.
   */
  private async readSnapshotFromBlobWithEtag(): Promise<{
    snapshot: DatabaseSnapshot;
    etag: string;
  } | null> {
    const token = process.env.BLOB_READ_WRITE_TOKEN?.trim();
    const listed = await listBlobs({ prefix: BLOB_SNAPSHOT_PATH, limit: 10 });
    const entry = listed.blobs.find((blob) => blob.pathname === BLOB_SNAPSHOT_PATH);
    if (!entry) return null;

    if (!token) return null;

    // Never fall back to the cached SDK read here: a stale body would be merged back into the
    // snapshot and could drop the rows another instance just saved.
    let text = '';
    for (let attempt = 0; attempt < 3 && !text.trim(); attempt += 1) {
      try {
        const response = await fetch(
          `${entry.url}?v=${encodeURIComponent(entry.etag || String(Date.now()))}`,
          { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' }
        );
        if (response.ok) text = await response.text();
      } catch {
        await delay(60 + Math.random() * 120);
      }
    }
    if (!text.trim()) return null;

    return {
      snapshot: this.normalizeSnapshot(JSON.parse(text) as Partial<DatabaseSnapshot>),
      etag: entry.etag ?? '',
    };
  }

  private async writeSnapshotToBlob(snapshot: DatabaseSnapshot): Promise<void> {
    await putBlob(BLOB_SNAPSHOT_PATH, JSON.stringify(snapshot), {
      access: 'private',
      allowOverwrite: true,
      addRandomSuffix: false,
      contentType: 'application/json',
      cacheControlMaxAge: 60,
    });
  }

  /**
   * Commits this instance's snapshot without losing rows written by other instances.
   * The committed snapshot is re-read, merged with the local changes (three-way merge
   * against the last version this instance synced) and written back with an ETag guard.
   * If another instance wrote in between, the ETag no longer matches, so the merge is
   * retried on top of its snapshot instead of overwriting it.
   */
  /** Creates the lock blob atomically (create-only) and steals it once its lease expired. */
  private async acquireBlobLock(): Promise<string | null> {
    const id = crypto.randomUUID();
    const deadline = Date.now() + BLOB_LOCK_WAIT_MS;

    while (Date.now() < deadline) {
      try {
        await putBlob(BLOB_LOCK_PATH, JSON.stringify({ id, expiresAt: Date.now() + BLOB_LOCK_TTL_MS }), {
          access: 'private',
          allowOverwrite: false,
          addRandomSuffix: false,
          contentType: 'application/json',
          cacheControlMaxAge: 60,
        });
        return id;
      } catch {
        // The lease is held. Remove it only when its holder stopped refreshing it.
        try {
          const holder = await getBlob(BLOB_LOCK_PATH, { access: 'private', useCache: false });
          if (holder && holder.statusCode === 200 && holder.stream) {
            const text = await new Response(holder.stream).text();
            const lease = JSON.parse(text || '{}') as { expiresAt?: number };
            if (!lease.expiresAt || lease.expiresAt < Date.now()) {
              await delBlob(BLOB_LOCK_PATH);
            }
          }
        } catch {
          // Ignore a lease read failure and try again below.
        }
        await delay(60 + Math.random() * 140);
      }
    }

    return null;
  }

  private async releaseBlobLock(id: string): Promise<void> {
    try {
      const holder = await getBlob(BLOB_LOCK_PATH, { access: 'private', useCache: false });
      if (holder && holder.stream) {
        const text = await new Response(holder.stream).text();
        const lease = JSON.parse(text || '{}') as { id?: string };
        if (lease.id === id) await delBlob(BLOB_LOCK_PATH);
      }
    } catch {
      // The lease expires on its own, so a failed release is not fatal.
    }
  }

  private async commitSnapshotToBlob(local: DatabaseSnapshot): Promise<void> {
    const lockId = await this.acquireBlobLock();
    if (!lockId) {
      // Committing without the lease can overwrite another instance, so it is a red flag.
      console.warn('Blob snapshot lock stayed busy; committing without the lease.');
    }

    try {
      await this.commitSnapshotUnlocked(local);
    } finally {
      if (lockId) await this.releaseBlobLock(lockId);
    }
  }

  private async commitSnapshotUnlocked(local: DatabaseSnapshot): Promise<void> {
    let candidate = local;

    for (let attempt = 0; attempt < 8; attempt += 1) {
      const remote = await this.readSnapshotFromBlobWithEtag();

      if (!remote) {
        await this.writeSnapshotToBlob(candidate);
        this.adoptCommittedSnapshot(candidate);
        return;
      }

      const base = this.lastSyncedSnapshot ?? remote.snapshot;
      const merged = mergeSnapshots(base, candidate, remote.snapshot);

      try {
        await putBlob(BLOB_SNAPSHOT_PATH, JSON.stringify(merged), {
          access: 'private',
          allowOverwrite: true,
          addRandomSuffix: false,
          contentType: 'application/json',
          cacheControlMaxAge: 60,
          ...(remote.etag ? { ifMatch: remote.etag } : {}),
        });
      } catch (err) {
        if (!isBlobPreconditionError(err)) throw err;
        // Another instance committed first: retry on top of what it saved.
        console.warn(`Snapshot write conflicted, retrying (attempt ${attempt + 1}).`);
        candidate = merged;
        await delay(40 + Math.random() * 160);
        continue;
      }

      // The lease plus the ETag guard make this write authoritative: the body was read fresh
      // and nobody else can write while the lease is held, so no read-back is needed. Reading
      // back used to see stale content and then merge that stale copy over good rows.
      this.adoptCommittedSnapshot(merged);
      console.log(`Snapshot committed (users: ${merged.users.length}).`);
      return;
    }

    throw new Error('Vercel Blob snapshot write kept conflicting with other instances.');
  }

  private adoptCommittedSnapshot(committed: DatabaseSnapshot): void {
    // Rows this instance added while the write was in flight must survive the handover.
    applySnapshotInPlace(
      this.data,
      mergeSnapshots(this.lastSyncedSnapshot ?? committed, this.data, committed)
    );
    // The merge base must be a copy: later route mutations must not rewrite it.
    this.lastSyncedSnapshot = cloneSnapshot(committed);
    this.writeLocalFile();
  }

  async refreshFromBlob(): Promise<void> {
    if (!this.blobConnected) return;
    try {
      const existing = await this.readSnapshotFromBlob();
      if (existing) {
        // Merge in place: another request on this instance may be holding rows that are
        // not committed yet, and dropping them here is how they used to vanish.
        applySnapshotInPlace(
          this.data,
          mergeSnapshots(this.lastSyncedSnapshot ?? existing, this.data, existing)
        );
        this.lastSyncedSnapshot = cloneSnapshot(existing);
      }
    } catch (err) {
      console.error('Vercel Blob snapshot refresh failed, using cached snapshot:', err);
    }
  }

  /** Postgres when available, otherwise the shared Blob snapshot, otherwise this instance. */
  async refreshFromStore(): Promise<void> {
    if (this.postgresConnected) {
      await this.refreshFromPostgres();
      return;
    }
    await this.refreshFromBlob();
  }

  isBlobConnected(): boolean {
    return this.blobConnected;
  }

  get state(): DatabaseSnapshot {
    return this.data;
  }

  persist(): void {
    this.writeLocalFile();

    if (this.postgresConnected) {
      this.postgresWriteQueue = this.postgresWriteQueue
        .then(async () => {
          const local = cloneSnapshot(this.data);
          const base = this.lastSyncedSnapshot;
          // The transaction locks the snapshot row, so the merge below always runs on the
          // newest committed data and no concurrent request can overwrite a saved row.
          const committed = await mergePostgresSnapshot((current) => {
            const remote =
              current && typeof current === 'object'
                ? this.normalizeSnapshot(current as Partial<DatabaseSnapshot>)
                : local;
            return mergeSnapshots(base ?? remote, local, remote);
          });
          this.adoptCommittedSnapshot(
            this.normalizeSnapshot(committed as Partial<DatabaseSnapshot>)
          );
        })
        .catch((err) => {
          console.error('PostgreSQL snapshot persist failed:', err);
        });
      return;
    }

    if (this.blobConnected) {
      const snapshotClone = cloneSnapshot(this.data);
      this.blobWriteQueue = this.blobWriteQueue
        .then(async () => {
          await this.commitSnapshotToBlob(snapshotClone);
        })
        .catch((err) => {
          console.error('Vercel Blob snapshot persist failed:', err);
        });
    }
  }

  async flush(): Promise<void> {
    await this.postgresWriteQueue;
    await this.blobWriteQueue;
  }

  async saveUploadedFile(storedName: string, mimeType: string, buffer: Buffer): Promise<void> {
    if (this.postgresConnected) {
      await savePostgresUpload(storedName, mimeType, buffer);
      return;
    }

    if (!this.blobConnected) return;
    await putBlob(`${BLOB_UPLOAD_PREFIX}/${storedName}`, buffer, {
      access: 'private',
      allowOverwrite: true,
      addRandomSuffix: false,
      contentType: mimeType,
      cacheControlMaxAge: 60 * 60 * 24 * 30,
    });
  }

  async readUploadedFile(storedName: string): Promise<{ mimeType: string; data: Buffer } | null> {
    if (this.postgresConnected) {
      return readPostgresUpload(storedName);
    }

    if (!this.blobConnected) return null;
    const blob = await getBlob(`${BLOB_UPLOAD_PREFIX}/${storedName}`, { access: 'private' });
    if (!blob || blob.statusCode !== 200 || !blob.stream) return null;
    const bytes = Buffer.from(await new Response(blob.stream).arrayBuffer());
    return {
      mimeType: blob.blob.contentType || 'application/octet-stream',
      data: bytes,
    };
  }

  /** Records an intentional delete so merging snapshots can never bring the row back. */
  recordDeletion(id: string): void {
    const deletions = this.data.deletions ?? (this.data.deletions = []);
    if (!deletions.includes(id)) deletions.push(id);
  }

  newId(prefix: string): string {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }

  addNotification(
    userId: string,
    type: DatabaseSnapshot['notifications'][number]['type'],
    title: string,
    message: string,
    link: string
  ): void {
    this.data.notifications.unshift({
      id: this.newId('notif'),
      userId,
      type,
      title,
      message,
      link,
      read: false,
      createdAt: new Date().toISOString(),
    });
  }

  addAuditLog(actorId: string, actorEmail: string, action: string, targetType: string, targetId: string, details: string): void {
    this.data.auditLogs.unshift({
      id: this.newId('aud'),
      actorId,
      actorEmail,
      action,
      targetType,
      targetId,
      details,
      createdAt: new Date().toISOString(),
    });
  }
}

export const db = new DatabaseManager();
