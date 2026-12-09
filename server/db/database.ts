import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { get as getBlob, put as putBlob } from '@vercel/blob';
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

// Serverless hosts give every instance its own /tmp, so when MongoDB credentials are
// unavailable the app falls back to a private Vercel Blob store that all instances share.
const BLOB_SNAPSHOT_PATH = 'freelancehub/snapshot.json';
const BLOB_UPLOAD_PREFIX = 'freelancehub/uploads';

function isBlobConfigured(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
}

const snapshotSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    data: { type: mongoose.Schema.Types.Mixed, required: true },
    updatedAt: { type: Date, default: Date.now },
  },
  { collection: 'freelancehub_snapshots', versionKey: false }
);

const uploadSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    mimeType: { type: String, required: true },
    data: { type: Buffer, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { collection: 'freelancehub_uploads', versionKey: false }
);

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

const SnapshotModel =
  mongoose.models.AppSnapshot || mongoose.model('AppSnapshot', snapshotSchema);
const UploadModel =
  mongoose.models.AppUpload || mongoose.model('AppUpload', uploadSchema);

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
    adminCredential: null,
  };
}

class DatabaseManager {
  private data: DatabaseSnapshot;
  private mongoConnected = false;
  private mongoInitPromise: Promise<void> | null = null;
  private mongoWriteQueue: Promise<void> = Promise.resolve();
  private blobConnected = false;
  private blobInitPromise: Promise<void> | null = null;
  private blobWriteQueue: Promise<void> = Promise.resolve();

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
      // Ignore disk write failures when backed by MongoDB or read-only storage
    }
  }

  async initMongoIfConfigured(): Promise<void> {
    if (this.mongoConnected) return;
    if (this.mongoInitPromise) return this.mongoInitPromise;

    const uri = process.env.MONGODB_URI?.trim();
    if (!uri) return;

    this.mongoInitPromise = (async () => {
      try {
        await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
        const existing = await SnapshotModel.findById('freelancehub_main').lean<{
          data?: Partial<DatabaseSnapshot>;
        } | null>();

        if (existing?.data && typeof existing.data === 'object') {
          this.data = this.normalizeSnapshot(existing.data);
          this.purgeDemoRecords();
          this.writeLocalFile();
        } else {
          const initialSnapshot = JSON.parse(JSON.stringify(this.data)) as DatabaseSnapshot;
          await SnapshotModel.findByIdAndUpdate(
            'freelancehub_main',
            { $set: { data: initialSnapshot, updatedAt: new Date() } },
            { upsert: true }
          ).exec();
        }

        this.mongoConnected = true;
        console.log('Connected to MongoDB via MONGODB_URI.');
      } catch (err) {
        this.mongoInitPromise = null;
        console.error('MongoDB connection failed, continuing with local persistent store:', err);
      }
    })();

    return this.mongoInitPromise;
  }

  /**
   * Serverless hosts run several instances in parallel and each one caches the snapshot it
   * read at cold start. Re-reading the committed snapshot at the start of every request keeps
   * those instances from overwriting rows (new users, admin setup, projects) created elsewhere,
   * which otherwise made accounts and admin sessions appear to vanish after a reload.
   */
  async refreshFromMongo(): Promise<void> {
    if (!this.mongoConnected) return;
    try {
      const existing = await SnapshotModel.findById('freelancehub_main').lean<{
        data?: Partial<DatabaseSnapshot>;
      } | null>();
      if (existing?.data && typeof existing.data === 'object') {
        this.data = this.normalizeSnapshot(existing.data);
      }
    } catch (err) {
      console.error('MongoDB snapshot refresh failed, using cached snapshot:', err);
    }
  }

  isMongoConnected(): boolean {
    return this.mongoConnected;
  }

  /**
   * Shares one JSON snapshot through a private Vercel Blob store. Used when MongoDB
   * credentials are missing or rejected, so signups and admin changes survive reloads
   * instead of disappearing with the instance that created them.
   */
  async initBlobIfConfigured(): Promise<void> {
    if (this.blobConnected) return;
    if (this.blobInitPromise) return this.blobInitPromise;
    if (!isBlobConfigured()) return;

    this.blobInitPromise = (async () => {
      try {
        const existing = await this.readSnapshotFromBlob();
        if (existing) {
          this.data = existing;
          this.purgeDemoRecords();
          this.writeLocalFile();
        } else {
          await this.writeSnapshotToBlob(this.data);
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
    const result = await getBlob(BLOB_SNAPSHOT_PATH, {
      access: 'private',
      // Always read the committed snapshot, never a CDN-cached earlier copy.
      useCache: false,
    });
    if (!result || result.statusCode !== 200 || !result.stream) return null;
    const text = await new Response(result.stream).text();
    if (!text.trim()) return null;
    return this.normalizeSnapshot(JSON.parse(text) as Partial<DatabaseSnapshot>);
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

  async refreshFromBlob(): Promise<void> {
    if (!this.blobConnected) return;
    try {
      const existing = await this.readSnapshotFromBlob();
      if (existing) {
        this.data = existing;
      }
    } catch (err) {
      console.error('Vercel Blob snapshot refresh failed, using cached snapshot:', err);
    }
  }

  /** Mongo when available, otherwise the shared Blob snapshot, otherwise this instance. */
  async refreshFromStore(): Promise<void> {
    if (this.mongoConnected) {
      await this.refreshFromMongo();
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

    if (this.mongoConnected) {
      const snapshotClone = JSON.parse(JSON.stringify(this.data)) as DatabaseSnapshot;
      this.mongoWriteQueue = this.mongoWriteQueue
        .then(async () => {
          await SnapshotModel.findByIdAndUpdate(
            'freelancehub_main',
            { $set: { data: snapshotClone, updatedAt: new Date() } },
            { upsert: true }
          ).exec();
        })
        .catch((err) => {
          console.error('MongoDB snapshot persist failed:', err);
        });
      return;
    }

    if (this.blobConnected) {
      const snapshotClone = JSON.parse(JSON.stringify(this.data)) as DatabaseSnapshot;
      this.blobWriteQueue = this.blobWriteQueue
        .then(async () => {
          await this.writeSnapshotToBlob(snapshotClone);
        })
        .catch((err) => {
          console.error('Vercel Blob snapshot persist failed:', err);
        });
    }
  }

  async flush(): Promise<void> {
    await this.mongoWriteQueue;
    await this.blobWriteQueue;
  }

  async saveUploadedFile(storedName: string, mimeType: string, buffer: Buffer): Promise<void> {
    if (this.mongoConnected) {
      await UploadModel.findByIdAndUpdate(
        storedName,
        { $set: { mimeType, data: buffer, createdAt: new Date() } },
        { upsert: true }
      ).exec();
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
    if (!this.mongoConnected) {
      if (!this.blobConnected) return null;
      const blob = await getBlob(`${BLOB_UPLOAD_PREFIX}/${storedName}`, { access: 'private' });
      if (!blob || blob.statusCode !== 200 || !blob.stream) return null;
      const bytes = Buffer.from(await new Response(blob.stream).arrayBuffer());
      return {
        mimeType: blob.blob.contentType || 'application/octet-stream',
        data: bytes,
      };
    }

    const doc = await UploadModel.findById(storedName).lean<{
      mimeType?: string;
      data?: Buffer | { buffer?: ArrayBuffer | Uint8Array };
    } | null>();
    if (!doc || !doc.data) return null;

    let buf: Buffer;
    if (Buffer.isBuffer(doc.data)) {
      buf = doc.data;
    } else if (doc.data instanceof Uint8Array) {
      buf = Buffer.from(doc.data);
    } else if (doc.data.buffer) {
      buf = Buffer.from(doc.data.buffer as Uint8Array);
    } else {
      return null;
    }

    return {
      mimeType: doc.mimeType || 'application/octet-stream',
      data: buf,
    };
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
