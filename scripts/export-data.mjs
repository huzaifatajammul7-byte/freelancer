#!/usr/bin/env node
/**
 * Exports platform data to CSV + JSON without opening the admin dashboard.
 *
 * Usage:
 *   npm run export
 *   npm run export -- --out ./my-exports
 *   npm run export -- --data ./.data/freelancehub.json --out ./my-exports
 *
 * Sensitive fields (password hashes, verification tokens) are stripped from the
 * JSON backup; CSVs only include reporting columns.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--data' || token === '--out') {
      const value = argv[i + 1];
      if (!value) throw new Error(`Missing value for ${token}`);
      args[token.slice(2)] = value;
      i += 1;
    }
  }
  return args;
}

function resolveDataFile(explicit) {
  if (explicit) return path.resolve(process.cwd(), explicit);
  const candidates = [
    path.resolve(process.cwd(), '.data', 'freelancehub.json'),
    path.join(os.tmpdir(), 'freelancehub-data', 'freelancehub.json'),
  ];
  const found = candidates.find((p) => fs.existsSync(p));
  if (!found) {
    throw new Error(
      `No data file found. Looked in:\n${candidates.map((c) => `  - ${c}`).join('\n')}\n` +
        'Pass a path with --data <file>.'
    );
  }
  return found;
}

function csvCell(value) {
  if (value === null || value === undefined) return '';
  const text = String(value).replace(/\r?\n/g, ' ');
  return /[",;]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function toCsv(columns, rows) {
  const header = columns.map((c) => csvCell(c.label)).join(',');
  const body = rows.map((row) => columns.map((c) => csvCell(c.value(row))).join(','));
  return `${[header, ...body].join('\n')}\n`;
}

function dateStamp() {
  return new Date().toISOString().slice(0, 10);
}

function sanitizeSnapshot(data) {
  const clone = JSON.parse(JSON.stringify(data));
  clone.users = (clone.users || []).map((user) => {
    const { passwordHash, verificationToken, ...rest } = user;
    void passwordHash;
    void verificationToken;
    return rest;
  });
  if (clone.adminCredential) {
    clone.adminCredential = { ...clone.adminCredential, passwordHash: '[redacted]' };
  }
  return clone;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const dataFile = resolveDataFile(args.data);
  const outDir = path.resolve(process.cwd(), args.out || path.join('.data', 'exports'));
  const data = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
  fs.mkdirSync(outDir, { recursive: true });

  const users = data.users || [];
  const freelancerProfiles = data.freelancerProfiles || [];

  const userRows = users.map((user) => {
    const fp = freelancerProfiles.find((p) => p.userId === user.id);
    return { user, fp };
  });

  const files = [
    {
      name: 'users.csv',
      content: toCsv(
        [
          { label: 'id', value: ({ user }) => user.id },
          { label: 'full_name', value: ({ user }) => user.fullName },
          { label: 'email', value: ({ user }) => user.email },
          { label: 'account_type', value: ({ user }) => user.accountType },
          { label: 'email_verified', value: ({ user }) => (user.emailVerified ? 'yes' : 'no') },
          { label: 'status', value: ({ user }) => user.status },
          { label: 'created_at', value: ({ user }) => user.createdAt },
          { label: 'verification_status', value: ({ fp }) => fp?.verificationStatus ?? '' },
          { label: 'assessment_score', value: ({ fp }) => fp?.aiAssessmentScore ?? '' },
          {
            label: 'interview_score',
            value: ({ fp }) => fp?.interviewScore ?? fp?.interviewAssessment?.score ?? '',
          },
          { label: 'completed_projects', value: ({ fp }) => fp?.completedProjectsCount ?? '' },
        ],
        userRows
      ),
    },
    {
      name: 'projects.csv',
      content: toCsv(
        [
          { label: 'id', value: (p) => p.id },
          { label: 'title', value: (p) => p.title },
          { label: 'client_name', value: (p) => p.clientName },
          { label: 'client_company', value: (p) => p.clientCompany },
          { label: 'status', value: (p) => p.status },
          { label: 'budget_min', value: (p) => p.budgetMin },
          { label: 'budget_max', value: (p) => p.budgetMax },
          { label: 'deadline', value: (p) => p.deadline },
          { label: 'required_skills', value: (p) => (p.requiredSkills || []).join('; ') },
          { label: 'created_at', value: (p) => p.createdAt },
        ],
        data.projects || []
      ),
    },
    {
      name: 'reports.csv',
      content: toCsv(
        [
          { label: 'id', value: (r) => r.id },
          { label: 'target_type', value: (r) => r.targetType },
          { label: 'subject', value: (r) => r.subject },
          { label: 'details', value: (r) => r.details },
          { label: 'reporter_name', value: (r) => r.reporterName },
          { label: 'reporter_email', value: (r) => r.reporterEmail },
          { label: 'status', value: (r) => r.status },
          { label: 'created_at', value: (r) => r.createdAt },
        ],
        data.reports || []
      ),
    },
    {
      name: 'audit-logs.csv',
      content: toCsv(
        [
          { label: 'created_at', value: (l) => l.createdAt },
          { label: 'actor_email', value: (l) => l.actorEmail },
          { label: 'action', value: (l) => l.action },
          { label: 'target_type', value: (l) => l.targetType },
          { label: 'target_id', value: (l) => l.targetId },
          { label: 'details', value: (l) => l.details },
        ],
        data.auditLogs || []
      ),
    },
    {
      name: `freelancehub-backup-${dateStamp()}.json`,
      content: `${JSON.stringify(sanitizeSnapshot(data), null, 2)}\n`,
    },
  ];

  for (const file of files) {
    fs.writeFileSync(path.join(outDir, file.name), file.content, 'utf8');
  }

  console.log(`Exported from ${dataFile}`);
  console.log(`Output folder: ${outDir}`);
  for (const file of files) {
    console.log(`  - ${file.name}`);
  }
  console.log(
    `Totals: ${users.length} users, ${(data.projects || []).length} projects, ` +
      `${(data.reports || []).length} reports, ${(data.auditLogs || []).length} audit entries.`
  );
}

main();
