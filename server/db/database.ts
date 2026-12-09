import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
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

const SnapshotModel =
  mongoose.models.AppSnapshot || mongoose.model('AppSnapshot', snapshotSchema);
const UploadModel =
  mongoose.models.AppUpload || mongoose.model('AppUpload', uploadSchema);

function createSeedData(): DatabaseSnapshot {
  const now = new Date().toISOString();
  const demoFreelancerPass = hashPassword('FreelanceDemo123!');
  const demoClientPass = hashPassword('ClientDemo123!');

  return {
    users: [
      {
        id: 'usr-maya',
        fullName: 'Maya Patel',
        email: 'maya@freelancehub.demo',
        passwordHash: demoFreelancerPass,
        accountType: 'freelancer',
        emailVerified: true,
        verificationToken: null,
        status: 'active',
        notificationPrefs: {
          emailProposals: true,
          emailMessages: true,
          emailProjectUpdates: true,
          inAppAlerts: true,
        },
        createdAt: '2026-08-14T10:00:00.000Z',
      },
      {
        id: 'usr-daniel',
        fullName: 'Daniel Okafor',
        email: 'daniel@freelancehub.demo',
        passwordHash: demoFreelancerPass,
        accountType: 'freelancer',
        emailVerified: true,
        verificationToken: null,
        status: 'active',
        notificationPrefs: {
          emailProposals: true,
          emailMessages: true,
          emailProjectUpdates: true,
          inAppAlerts: true,
        },
        createdAt: '2026-08-22T14:20:00.000Z',
      },
      {
        id: 'usr-elena',
        fullName: 'Elena Lindqvist',
        email: 'elena@freelancehub.demo',
        passwordHash: demoFreelancerPass,
        accountType: 'freelancer',
        emailVerified: true,
        verificationToken: null,
        status: 'active',
        notificationPrefs: {
          emailProposals: true,
          emailMessages: true,
          emailProjectUpdates: true,
          inAppAlerts: true,
        },
        createdAt: '2026-09-05T09:15:00.000Z',
      },
      {
        id: 'usr-liam',
        fullName: 'Liam Morales',
        email: 'liam@freelancehub.demo',
        passwordHash: demoFreelancerPass,
        accountType: 'freelancer',
        emailVerified: true,
        verificationToken: null,
        status: 'active',
        notificationPrefs: {
          emailProposals: true,
          emailMessages: true,
          emailProjectUpdates: true,
          inAppAlerts: true,
        },
        createdAt: '2026-11-10T11:30:00.000Z',
      },
      {
        id: 'usr-client-northstar',
        fullName: 'Claire Bennett',
        email: 'client@northstar.demo',
        passwordHash: demoClientPass,
        accountType: 'client',
        emailVerified: true,
        verificationToken: null,
        status: 'active',
        notificationPrefs: {
          emailProposals: true,
          emailMessages: true,
          emailProjectUpdates: true,
          inAppAlerts: true,
        },
        createdAt: '2026-08-10T08:00:00.000Z',
      },
      {
        id: 'usr-client-veridian',
        fullName: 'Marcus Vance',
        email: 'marcus@veridian.demo',
        passwordHash: demoClientPass,
        accountType: 'client',
        emailVerified: true,
        verificationToken: null,
        status: 'active',
        notificationPrefs: {
          emailProposals: true,
          emailMessages: true,
          emailProjectUpdates: true,
          inAppAlerts: true,
        },
        createdAt: '2026-09-01T12:00:00.000Z',
      },
    ],
    freelancerProfiles: [
      {
        id: 'fp-maya',
        userId: 'usr-maya',
        fullName: 'Maya Patel',
        avatarUrl: '/src/assets/images/avatar_freelancer_maya_1795678191245.jpg',
        title: 'Full-Stack React & Node.js Architect',
        about:
          'I design and build resilient web applications, REST/GraphQL backends, and accessible React interfaces with measurable performance budgets and automated test suites.',
        hourlyRate: 85,
        location: 'Toronto, Canada',
        skills: ['React', 'Node.js', 'Express.js', 'MongoDB', 'TypeScript', 'API Security'],
        education: [
          {
            id: 'edu-1',
            institution: 'University of Waterloo',
            degree: 'B.Sc. in Computer Science',
            year: '2019',
          },
        ],
        experience: [
          {
            id: 'exp-1',
            role: 'Senior Full-Stack Engineer',
            company: 'Beacon Ledger Systems',
            period: '2022 – 2025',
            summary: 'Led architecture for merchant onboarding portals and real-time settlement APIs handling 120k daily requests.',
          },
          {
            id: 'exp-2',
            role: 'Frontend Developer',
            company: 'Harbor Studio',
            period: '2019 – 2022',
            summary: 'Built accessible component libraries and checkout workflows for B2B SaaS clients.',
          },
        ],
        cvFile: null,
        verificationStatus: 'Human Reviewed',
        aiAssessmentScore: 94,
        interviewScore: 92,
        interviewAssessment: {
          track: 'Full-Stack Web Engineering',
          score: 92,
          summary:
            'Demonstrated clear command of stateless auth boundaries, MongoDB indexing trade-offs, and React render optimization.',
          strengths: ['API security & input validation', 'Clean modular architecture', 'Pragmatic database schema design'],
          growthAreas: ['Zero-downtime queue partitioning at extreme scale'],
          evaluatedAt: '2026-10-18T16:00:00.000Z',
        },
        completedProjectsCount: 2,
        profileVisibility: 'public',
        shortlistedByClientIds: [],
        updatedAt: now,
      },
      {
        id: 'fp-daniel',
        userId: 'usr-daniel',
        fullName: 'Daniel Okafor',
        avatarUrl: '/src/assets/images/avatar_freelancer_daniel_1795678190980.jpg',
        title: 'Product Designer & UI/UX Systems Specialist',
        about:
          'Focused on crisp SaaS workflows, accessible form architecture, and multi-device design systems that translate directly into clean React and CSS.',
        hourlyRate: 72,
        location: 'London, UK',
        skills: ['UI/UX Design', 'Design Systems', 'React', 'CSS3', 'Accessibility', 'Prototyping'],
        education: [
          {
            id: 'edu-2',
            institution: 'Royal College of Art',
            degree: 'M.A. Service & Interaction Design',
            year: '2021',
          },
        ],
        experience: [
          {
            id: 'exp-3',
            role: 'Lead Product Designer',
            company: 'Fieldwork Digital',
            period: '2021 – 2025',
            summary: 'Created design tokens, WCAG AA form standards, and responsive dashboards for enterprise clients.',
          },
        ],
        cvFile: null,
        verificationStatus: 'Evidence Checked',
        aiAssessmentScore: 91,
        interviewScore: 89,
        interviewAssessment: {
          track: 'UI/UX Systems & Frontend Architecture',
          score: 89,
          summary:
            'Strong grasp of visual hierarchy, mobile-first layout constraints, and component API ergonomics.',
          strengths: ['Accessible form layout rigor', 'Design token architecture', 'Clear client communication'],
          growthAreas: ['Advanced SVG canvas animation optimization'],
          evaluatedAt: '2026-10-25T11:30:00.000Z',
        },
        completedProjectsCount: 1,
        profileVisibility: 'public',
        shortlistedByClientIds: [],
        updatedAt: now,
      },
      {
        id: 'fp-elena',
        userId: 'usr-elena',
        fullName: 'Elena Lindqvist',
        avatarUrl: '/src/assets/images/avatar_freelancer_elena_1795678191327.jpg',
        title: 'MongoDB Data Engineer & Backend Specialist',
        about:
          'Specialized in MongoDB aggregation pipelines, Express.js microservices, and automated ETL tooling with transparent reliability guarantees.',
        hourlyRate: 78,
        location: 'Stockholm, Sweden',
        skills: ['MongoDB', 'Node.js', 'Express.js', 'Python', 'Data Modeling', 'API Security'],
        education: [
          {
            id: 'edu-3',
            institution: 'KTH Royal Institute of Technology',
            degree: 'M.Sc. Software Engineering',
            year: '2020',
          },
        ],
        experience: [
          {
            id: 'exp-4',
            role: 'Backend & Data Engineer',
            company: 'Nordic Telemetry AB',
            period: '2020 – 2025',
            summary: 'Designed high-throughput MongoDB collections and ingestion APIs with schema validation.',
          },
        ],
        cvFile: null,
        verificationStatus: 'AI Assessed',
        aiAssessmentScore: 88,
        interviewScore: 86,
        interviewAssessment: {
          track: 'Database & Backend Engineering',
          score: 86,
          summary:
            'Solid mastery of MongoDB schema normalization vs embedding trade-offs and rate-limited API patterns.',
          strengths: ['Index optimization', 'Validation discipline', 'Error resilience'],
          growthAreas: ['Frontend state management patterns'],
          evaluatedAt: '2026-11-02T14:00:00.000Z',
        },
        completedProjectsCount: 1,
        profileVisibility: 'public',
        shortlistedByClientIds: [],
        updatedAt: now,
      },
      {
        id: 'fp-liam',
        userId: 'usr-liam',
        fullName: 'Liam Morales',
        avatarUrl: '',
        title: 'Junior React & CSS3 Frontend Developer',
        about:
          'Self-taught frontend engineer entering the marketplace with verified React, CSS3, and accessibility skill assessments. Ready to deliver clean, responsive pages and components on tight deadlines.',
        hourlyRate: 35,
        location: 'Austin, USA',
        skills: ['React', 'CSS3', 'JavaScript', 'UI/UX Design', 'Accessibility'],
        education: [
          {
            id: 'edu-4',
            institution: 'Austin Community College',
            degree: 'A.A.S. Web Programming',
            year: '2026',
          },
        ],
        experience: [],
        cvFile: null,
        verificationStatus: 'AI Assessed',
        aiAssessmentScore: 87,
        interviewScore: 84,
        interviewAssessment: {
          track: 'Frontend Engineering Foundations',
          score: 84,
          summary:
            'New to client freelancing, yet scored in the top quartile on semantic HTML, React state lifting, and responsive CSS layout tasks.',
          strengths: ['Clean CSS Grid & Flexbox structure', 'Accessible form labels', 'Fast debugging accuracy'],
          growthAreas: ['Production backend authentication workflows'],
          evaluatedAt: '2026-11-12T10:45:00.000Z',
        },
        completedProjectsCount: 0,
        profileVisibility: 'public',
        shortlistedByClientIds: [],
        updatedAt: now,
      },
    ],
    clientProfiles: [
      {
        id: 'cp-northstar',
        userId: 'usr-client-northstar',
        fullName: 'Claire Bennett',
        avatarUrl: '/src/assets/images/avatar_freelancer_elena_1795678191327.jpg',
        companyName: 'Northstar Logistics',
        contactEmail: 'client@northstar.demo',
        phoneNumber: '+1 (312) 555-0184',
        country: 'United States',
        industry: 'Supply Chain & Operations',
        location: 'Chicago, USA',
        about: 'Building transparent freight tracking and vendor onboarding portals for regional carriers.',
        hiringRequirements: 'Full-Stack Web Engineering, React Dashboards, MongoDB APIs',
        verifiedPaymentSandbox: true,
        profileCompleted: true,
        updatedAt: now,
      },
      {
        id: 'cp-veridian',
        userId: 'usr-client-veridian',
        fullName: 'Marcus Vance',
        avatarUrl: '/src/assets/images/avatar_freelancer_daniel_1795678190980.jpg',
        companyName: 'Veridian Health',
        contactEmail: 'marcus@veridian.demo',
        phoneNumber: '+1 (617) 555-0149',
        country: 'United States',
        industry: 'Digital Healthcare',
        location: 'Boston, USA',
        about: 'Patient scheduling and clinical analytics products focused on clarity and privacy.',
        hiringRequirements: 'UI/UX Design Systems, Accessible Frontend React Engineering',
        verifiedPaymentSandbox: true,
        profileCompleted: true,
        updatedAt: now,
      },
    ],
    portfolio: [
      {
        id: 'port-1',
        userId: 'usr-maya',
        title: 'Treasury Analytics & Settlement Portal',
        category: 'Full-Stack Web App',
        description:
          'Built a multi-role treasury reporting dashboard with React, Express, and MongoDB aggregation pipelines. Reduced monthly reconciliation turnaround from 3 days to 45 minutes.',
        deliverables: 'React dashboard, REST API, MongoDB indexes, automated integration tests',
        liveUrl: 'https://example.com/treasury-case-study',
        repoUrl: 'https://github.com/example/treasury-portal',
        imageUrl: '/src/assets/images/portfolio_fintech_system_1795678192265.jpg',
        createdAt: '2026-09-18T10:00:00.000Z',
      },
      {
        id: 'port-2',
        userId: 'usr-daniel',
        title: 'Clinical Intake Design System',
        category: 'UI/UX & Design System',
        description:
          'Designed 42 accessible form and table primitives with strict label-above-input ergonomics and WCAG AA contrast compliance across desktop and tablet.',
        deliverables: 'Token spec, accessible React components, documentation portal',
        liveUrl: 'https://example.com/clinical-design-system',
        repoUrl: '',
        imageUrl: '/src/assets/images/portfolio_fintech_system_1795678192265.jpg',
        createdAt: '2026-10-04T15:30:00.000Z',
      },
      {
        id: 'port-3',
        userId: 'usr-liam',
        title: 'Accessible Invoice Generator UI',
        category: 'Frontend Application',
        description:
          'Responsive React + CSS3 invoice editor with tabular numeral alignment, client-side validation, and print-ready layouts.',
        deliverables: 'React SPA, CSS3 responsive layout, keyboard-navigable form controls',
        liveUrl: 'https://example.com/invoice-ui',
        repoUrl: 'https://github.com/example/invoice-ui',
        imageUrl: '/src/assets/images/portfolio_fintech_system_1795678192265.jpg',
        createdAt: '2026-11-11T09:00:00.000Z',
      },
    ],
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
    assessmentResults: [
      {
        id: 'ar-1',
        userId: 'usr-maya',
        skill: 'React',
        score: 94,
        level: 'Expert',
        totalQuestions: 4,
        correctCount: 4,
        breakdown: [
          { questionId: 'q-react-1', type: 'mcq', passed: true, feedback: 'Correct functional state updater.' },
          { questionId: 'q-react-2', type: 'coding', passed: true, feedback: 'Pure non-mutating filter implementation.' },
          { questionId: 'q-react-3', type: 'practical', passed: true, feedback: 'Identified nested component re-creation.' },
          { questionId: 'q-react-4', type: 'problem_solving', passed: true, feedback: 'Clear client + server boundary reasoning.' },
        ],
        takenAt: '2026-10-16T12:00:00.000Z',
      },
      {
        id: 'ar-2',
        userId: 'usr-liam',
        skill: 'React',
        score: 87,
        level: 'Advanced',
        totalQuestions: 4,
        correctCount: 3,
        breakdown: [
          { questionId: 'q-react-1', type: 'mcq', passed: true, feedback: 'Correct functional state updater.' },
          { questionId: 'q-react-2', type: 'coding', passed: true, feedback: 'Clean case-insensitive filter logic.' },
          { questionId: 'q-react-3', type: 'practical', passed: true, feedback: 'Correctly diagnosed focus loss.' },
          { questionId: 'q-react-4', type: 'problem_solving', passed: false, feedback: 'Covered client guard; expand on server token checks.' },
        ],
        takenAt: '2026-11-11T15:20:00.000Z',
      },
    ],
    interviewSessions: [],
    projects: [
      {
        id: 'proj-101',
        clientId: 'usr-client-northstar',
        clientName: 'Claire Bennett',
        clientCompany: 'Northstar Logistics',
        title: 'Carrier Onboarding & Document Portal',
        description:
          'Build a responsive React and Express portal where freight carriers submit compliance documents, track verification status, and message dispatchers.',
        requiredSkills: ['React', 'Node.js', 'MongoDB', 'API Security'],
        budgetMin: 2400,
        budgetMax: 3600,
        deadline: '2026-12-20',
        deliverables: [
          'Responsive multi-step carrier registration form',
          'Secure PDF upload endpoint with validation',
          'Admin approval queue and status notifications',
        ],
        status: 'approved',
        createdAt: '2026-11-18T09:00:00.000Z',
      },
      {
        id: 'proj-102',
        clientId: 'usr-client-veridian',
        clientName: 'Marcus Vance',
        clientCompany: 'Veridian Health',
        title: 'Accessible Patient Scheduling Component Library',
        description:
          'Redesign and implement a clean, WCAG AA compliant scheduling and intake form library in React + CSS3 for clinic staff and patients.',
        requiredSkills: ['React', 'CSS3', 'UI/UX Design', 'Accessibility'],
        budgetMin: 1200,
        budgetMax: 1850,
        deadline: '2026-12-12',
        deliverables: [
          'Label-above-input form primitives with validation states',
          'Mobile-responsive appointment calendar grid',
          'Interactive documentation page',
        ],
        status: 'approved',
        createdAt: '2026-11-19T14:30:00.000Z',
      },
      {
        id: 'proj-103',
        clientId: 'usr-client-northstar',
        clientName: 'Claire Bennett',
        clientCompany: 'Northstar Logistics',
        title: 'MongoDB Shipment Telemetry Aggregation Service',
        description:
          'Optimize existing MongoDB collections and build fast Express endpoints for daily route delay summaries and CSV export.',
        requiredSkills: ['MongoDB', 'Node.js', 'Express.js'],
        budgetMin: 1600,
        budgetMax: 2300,
        deadline: '2026-12-28',
        deliverables: [
          'Indexed aggregation pipelines for route metrics',
          'Rate-limited Express export endpoints',
          'Benchmark report before and after indexing',
        ],
        status: 'approved',
        createdAt: '2026-11-21T11:15:00.000Z',
      },
      {
        id: 'proj-104',
        clientId: 'usr-client-veridian',
        clientName: 'Marcus Vance',
        clientCompany: 'Veridian Health',
        title: 'Clinic Billing Audit Dashboard (Pending Review)',
        description:
          'Internal billing reconciliation interface showing claim status, rejection reasons, and monthly totals with role-based access.',
        requiredSkills: ['React', 'Node.js', 'MongoDB'],
        budgetMin: 2800,
        budgetMax: 4200,
        deadline: '2027-01-15',
        deliverables: ['Role-restricted audit log table', 'CSV reconciliation exporter', 'Unit test coverage'],
        status: 'pending_approval',
        createdAt: '2026-11-25T16:00:00.000Z',
      },
      {
        id: 'proj-090',
        clientId: 'usr-client-northstar',
        clientName: 'Claire Bennett',
        clientCompany: 'Northstar Logistics',
        title: 'Freight Rate Estimator Web Module',
        description: 'Interactive rate estimator integrated with Northstar REST API.',
        requiredSkills: ['React', 'Node.js', 'TypeScript'],
        budgetMin: 2000,
        budgetMax: 2500,
        deadline: '2026-10-15',
        deliverables: ['Estimator UI', 'Validation API', 'Deployment guide'],
        status: 'completed',
        awardedProposalId: 'prop-090',
        awardedFreelancerId: 'usr-maya',
        createdAt: '2026-09-10T10:00:00.000Z',
        completedAt: '2026-10-12T17:00:00.000Z',
      },
      {
        id: 'proj-091',
        clientId: 'usr-client-veridian',
        clientName: 'Marcus Vance',
        clientCompany: 'Veridian Health',
        title: 'Patient Portal Auth & API Hardening',
        description: 'Implemented scrypt authentication and role guards for Veridian portal.',
        requiredSkills: ['Node.js', 'Express.js', 'API Security'],
        budgetMin: 1900,
        budgetMax: 2200,
        deadline: '2026-11-05',
        deliverables: ['Auth middleware', 'Password reset flow', 'Security test suite'],
        status: 'completed',
        awardedProposalId: 'prop-091',
        awardedFreelancerId: 'usr-maya',
        createdAt: '2026-10-05T10:00:00.000Z',
        completedAt: '2026-11-01T14:00:00.000Z',
      },
      {
        id: 'proj-092',
        clientId: 'usr-client-veridian',
        clientName: 'Marcus Vance',
        clientCompany: 'Veridian Health',
        title: 'Clinic Form System & UI Kit',
        description: 'Unified accessible CSS3 and React component kit for patient intake.',
        requiredSkills: ['UI/UX Design', 'CSS3', 'React'],
        budgetMin: 1500,
        budgetMax: 1900,
        deadline: '2026-10-30',
        deliverables: ['Component library', 'Typography tokens', 'Usage specs'],
        status: 'completed',
        awardedProposalId: 'prop-092',
        awardedFreelancerId: 'usr-daniel',
        createdAt: '2026-09-25T10:00:00.000Z',
        completedAt: '2026-10-28T16:00:00.000Z',
      },
      {
        id: 'proj-093',
        clientId: 'usr-client-northstar',
        clientName: 'Claire Bennett',
        clientCompany: 'Northstar Logistics',
        title: 'Warehouse Telemetry Schema Redesign',
        description: 'Restructured MongoDB collections and compound indexes for shipment scans.',
        requiredSkills: ['MongoDB', 'Data Modeling'],
        budgetMin: 1700,
        budgetMax: 2100,
        deadline: '2026-11-10',
        deliverables: ['Schema migrations', 'Index audit', 'Query benchmarks'],
        status: 'completed',
        awardedProposalId: 'prop-093',
        awardedFreelancerId: 'usr-elena',
        createdAt: '2026-10-14T10:00:00.000Z',
        completedAt: '2026-11-08T12:00:00.000Z',
      },
    ],
    proposals: [
      {
        id: 'prop-090',
        projectId: 'proj-090',
        freelancerId: 'usr-maya',
        freelancerName: 'Maya Patel',
        coverLetter: 'Delivered full estimator with strict server validation and automated tests.',
        proposedBudget: 2300,
        estimatedDays: 21,
        portfolioHighlight: 'Treasury Analytics & Settlement Portal',
        status: 'awarded',
        createdAt: '2026-09-12T10:00:00.000Z',
      },
      {
        id: 'prop-091',
        projectId: 'proj-091',
        freelancerId: 'usr-maya',
        freelancerName: 'Maya Patel',
        coverLetter: 'Complete auth hardening with scrypt hashing and rate limits.',
        proposedBudget: 2100,
        estimatedDays: 18,
        portfolioHighlight: 'Treasury Analytics & Settlement Portal',
        status: 'awarded',
        createdAt: '2026-10-06T11:00:00.000Z',
      },
      {
        id: 'prop-092',
        projectId: 'proj-092',
        freelancerId: 'usr-daniel',
        freelancerName: 'Daniel Okafor',
        coverLetter: 'WCAG AA compliant component system tailored for clinical staff.',
        proposedBudget: 1750,
        estimatedDays: 20,
        portfolioHighlight: 'Clinical Intake Design System',
        status: 'awarded',
        createdAt: '2026-09-26T14:00:00.000Z',
      },
      {
        id: 'prop-093',
        projectId: 'proj-093',
        freelancerId: 'usr-elena',
        freelancerName: 'Elena Lindqvist',
        coverLetter: 'Schema modeling and compound indexing for sub-30ms telemetry reads.',
        proposedBudget: 1950,
        estimatedDays: 16,
        portfolioHighlight: 'Warehouse MongoDB Benchmark',
        status: 'awarded',
        createdAt: '2026-10-15T09:00:00.000Z',
      },
      {
        id: 'prop-101',
        projectId: 'proj-102',
        freelancerId: 'usr-liam',
        freelancerName: 'Liam Morales',
        coverLetter:
          'I recently passed the FreelanceHub React & UI/UX Assessments with an 87 score and built a responsive invoice UI using label-above-input standards. I can deliver clean, accessible components within your timeline.',
        proposedBudget: 1400,
        estimatedDays: 14,
        portfolioHighlight: 'Accessible Invoice Generator UI',
        status: 'pending',
        createdAt: '2026-11-22T10:00:00.000Z',
      },
      {
        id: 'prop-102',
        projectId: 'proj-102',
        freelancerId: 'usr-daniel',
        freelancerName: 'Daniel Okafor',
        coverLetter:
          'Having previously completed Veridian Health’s Clinic Form System, I can extend your existing token architecture directly into the new scheduling grid.',
        proposedBudget: 1800,
        estimatedDays: 12,
        portfolioHighlight: 'Clinical Intake Design System',
        status: 'shortlisted',
        createdAt: '2026-11-22T13:15:00.000Z',
      },
    ],
    reviews: [
      {
        id: 'rev-1',
        projectId: 'proj-090',
        projectTitle: 'Freight Rate Estimator Web Module',
        clientId: 'usr-client-northstar',
        clientName: 'Claire Bennett (Northstar Logistics)',
        freelancerId: 'usr-maya',
        rating: 5,
        comment:
          'Maya delivered clean, well-documented code ahead of schedule and caught edge cases in our tariff API before launch.',
        createdAt: '2026-10-13T10:00:00.000Z',
      },
      {
        id: 'rev-2',
        projectId: 'proj-091',
        projectTitle: 'Patient Portal Auth & API Hardening',
        clientId: 'usr-client-veridian',
        clientName: 'Marcus Vance (Veridian Health)',
        freelancerId: 'usr-maya',
        rating: 5,
        comment:
          'Thorough security implementation and transparent communication at every milestone.',
        createdAt: '2026-11-02T09:30:00.000Z',
      },
      {
        id: 'rev-3',
        projectId: 'proj-092',
        projectTitle: 'Clinic Form System & UI Kit',
        clientId: 'usr-client-veridian',
        clientName: 'Marcus Vance (Veridian Health)',
        freelancerId: 'usr-daniel',
        rating: 5,
        comment:
          'Our intake error rate dropped significantly after adopting Daniel’s accessible form layouts.',
        createdAt: '2026-10-29T16:15:00.000Z',
      },
      {
        id: 'rev-4',
        projectId: 'proj-093',
        projectTitle: 'Warehouse Telemetry Schema Redesign',
        clientId: 'usr-client-northstar',
        clientName: 'Claire Bennett (Northstar Logistics)',
        freelancerId: 'usr-elena',
        rating: 5,
        comment:
          'Elena cut our dashboard aggregation query latency by more than 70% with zero downtime.',
        createdAt: '2026-11-09T11:00:00.000Z',
      },
    ],
    messages: [
      {
        id: 'msg-1',
        threadId: 'thr-veridian-liam',
        senderId: 'usr-client-veridian',
        senderName: 'Marcus Vance',
        recipientId: 'usr-liam',
        recipientName: 'Liam Morales',
        projectId: 'proj-102',
        body: 'Hi Liam, we noticed your React assessment score and Invoice UI sample. Can you share how you handle keyboard focus on custom calendar grids?',
        attachment: null,
        read: false,
        createdAt: '2026-11-23T14:20:00.000Z',
      },
      {
        id: 'msg-2',
        threadId: 'thr-veridian-liam',
        senderId: 'usr-liam',
        senderName: 'Liam Morales',
        recipientId: 'usr-client-veridian',
        recipientName: 'Marcus Vance',
        projectId: 'proj-102',
        body: 'Hi Marcus! I use roving tabindex with arrow-key navigation and clear focus-visible outlines so keyboard users can move between dates without tabbing through every cell.',
        attachment: null,
        read: true,
        createdAt: '2026-11-23T15:05:00.000Z',
      },
    ],
    notifications: [
      {
        id: 'notif-1',
        userId: 'usr-liam',
        type: 'message',
        title: 'New message from Veridian Health',
        message: 'Marcus Vance asked about keyboard focus handling on your proposal.',
        link: '/messages',
        read: false,
        createdAt: '2026-11-23T14:20:00.000Z',
      },
      {
        id: 'notif-2',
        userId: 'usr-client-veridian',
        type: 'proposal',
        title: 'New proposal received',
        message: 'Liam Morales submitted a proposal for Accessible Patient Scheduling Component Library.',
        link: '/projects/proj-102',
        read: false,
        createdAt: '2026-11-22T10:00:00.000Z',
      },
    ],
    reports: [
      {
        id: 'rep-1',
        reporterId: 'usr-liam',
        reporterName: 'Liam Morales',
        reporterEmail: 'liam@freelancehub.demo',
        targetType: 'support',
        subject: 'Verification evidence review inquiry',
        details: 'I completed the React AI skill assessment and uploaded a portfolio project. When is Human Reviewed status unlocked?',
        status: 'open',
        createdAt: '2026-11-24T09:10:00.000Z',
      },
    ],
    auditLogs: [
      {
        id: 'aud-1',
        actorId: 'system',
        actorEmail: 'system@freelancehub',
        action: 'PLATFORM_SEEDED',
        targetType: 'database',
        targetId: 'initial',
        details: 'Initialized FreelanceHub marketplace collections and verified assessment bank.',
        createdAt: now,
      },
    ],
    adminCredential: null,
  };
}

class DatabaseManager {
  private data: DatabaseSnapshot;
  private mongoConnected = false;
  private mongoInitPromise: Promise<void> | null = null;
  private mongoWriteQueue: Promise<void> = Promise.resolve();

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
      } catch {
        this.data = createSeedData();
        this.writeLocalFile();
      }
    } else {
      this.data = createSeedData();
      this.writeLocalFile();
    }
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

  isMongoConnected(): boolean {
    return this.mongoConnected;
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
    }
  }

  async flush(): Promise<void> {
    await this.mongoWriteQueue;
  }

  async saveUploadedFile(storedName: string, mimeType: string, buffer: Buffer): Promise<void> {
    if (!this.mongoConnected) return;
    await UploadModel.findByIdAndUpdate(
      storedName,
      { $set: { mimeType, data: buffer, createdAt: new Date() } },
      { upsert: true }
    ).exec();
  }

  async readUploadedFile(storedName: string): Promise<{ mimeType: string; data: Buffer } | null> {
    if (!this.mongoConnected) return null;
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
