import express from 'express';
import { db } from '../db/database.ts';
import {
  requireAuth,
  requireRole,
  assertPlainString,
  type AuthenticatedRequest,
} from '../middleware/security.ts';
import type { VerificationStatus } from '../types.ts';

const router = express.Router();

router.use(requireAuth, requireRole('admin'));

router.get('/overview', (_req, res) => {
  const users = db.state.users.map((u) => {
    const fp = db.state.freelancerProfiles.find((p) => p.userId === u.id);
    return {
      id: u.id,
      fullName: u.fullName,
      email: u.email,
      accountType: u.accountType,
      emailVerified: u.emailVerified,
      status: u.status,
      createdAt: u.createdAt,
      verificationStatus: fp?.verificationStatus ?? null,
      aiAssessmentScore: fp?.aiAssessmentScore ?? null,
      interviewScore: fp?.interviewScore ?? fp?.interviewAssessment?.score ?? null,
      completedProjectsCount: fp?.completedProjectsCount ?? null,
    };
  });

  const stats = {
    totalUsers: db.state.users.length,
    freelancers: db.state.users.filter((u) => u.accountType === 'freelancer').length,
    clients: db.state.users.filter((u) => u.accountType === 'client').length,
    pendingProjects: db.state.projects.filter((p) => p.status === 'pending_approval').length,
    approvedProjects: db.state.projects.filter((p) => p.status === 'approved').length,
    completedProjects: db.state.projects.filter((p) => p.status === 'completed').length,
    openReports: db.state.reports.filter((r) => r.status !== 'resolved').length,
    assessmentsTaken: db.state.assessmentResults.length,
  };

  res.json({
    stats,
    users,
    projects: db.state.projects,
    reports: db.state.reports,
    assessments: db.state.assessments,
    auditLogs: db.state.auditLogs.slice(0, 60),
  });
});

router.post('/projects/:id/review', (req: AuthenticatedRequest, res) => {
  const project = db.state.projects.find((p) => p.id === req.params.id);
  if (!project) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }

  const decision = req.body?.decision;
  const reason = assertPlainString(req.body?.reason, 500);

  if (decision !== 'approved' && decision !== 'rejected' && decision !== 'unapproved') {
    res.status(400).json({ error: 'Decision must be "approved", "unapproved" or "rejected".' });
    return;
  }

  if (project.status === 'awarded' || project.status === 'completed') {
    res.status(400).json({ error: 'An awarded or completed project can no longer be moderated.' });
    return;
  }

  if (decision === 'approved') {
    project.status = 'approved';
    delete project.rejectionReason;
  } else if (decision === 'unapproved') {
    project.status = 'pending_approval';
    delete project.rejectionReason;
  } else {
    project.status = 'rejected';
    project.rejectionReason = reason || 'Does not meet marketplace project guidelines.';
  }

  const title =
    decision === 'approved'
      ? 'Project approved and live'
      : decision === 'unapproved'
        ? 'Project taken offline'
        : 'Project requires changes';
  const message =
    decision === 'approved'
      ? `"${project.title}" has been approved and is now visible to freelancers.`
      : decision === 'unapproved'
        ? `"${project.title}" was taken off the marketplace by an administrator and is back in review.`
        : `"${project.title}" was not approved: ${project.rejectionReason}`;

  db.addNotification(project.clientId, 'project', title, message, `/projects/${project.id}`);
  db.addAuditLog(
    req.auth!.userId,
    req.auth!.email,
    decision === 'approved'
      ? 'PROJECT_APPROVED'
      : decision === 'unapproved'
        ? 'PROJECT_UNAPPROVED'
        : 'PROJECT_REJECTED',
    'project',
    project.id,
    `${decision} project "${project.title}"`
  );
  db.persist();

  res.json({ project });
});

router.patch('/users/:id/status', (req: AuthenticatedRequest, res) => {
  const user = db.state.users.find((u) => u.id === req.params.id);
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  const status = req.body?.status;
  if (status !== 'active' && status !== 'suspended') {
    res.status(400).json({ error: 'Invalid status.' });
    return;
  }
  user.status = status;
  db.addAuditLog(
    req.auth!.userId,
    req.auth!.email,
    status === 'suspended' ? 'USER_SUSPENDED' : 'USER_REACTIVATED',
    'user',
    user.id,
    `Set user ${user.email} status to ${status}`
  );
  db.persist();
  res.json({ user: { id: user.id, status: user.status } });
});

const ALLOWED_VERIFICATIONS: VerificationStatus[] = [
  'AI Assessed',
  'Evidence Checked',
  'Human Reviewed',
  'Not Verified',
];

router.patch('/freelancers/:id/verification', (req: AuthenticatedRequest, res) => {
  const fp = db.state.freelancerProfiles.find((p) => p.userId === req.params.id || p.id === req.params.id);
  if (!fp) {
    res.status(404).json({ error: 'Freelancer profile not found.' });
    return;
  }
  const verificationStatus = req.body?.verificationStatus as VerificationStatus;
  if (!ALLOWED_VERIFICATIONS.includes(verificationStatus)) {
    res.status(400).json({ error: 'Invalid verification status label.' });
    return;
  }
  fp.verificationStatus = verificationStatus;
  fp.updatedAt = new Date().toISOString();

  db.addNotification(
    fp.userId,
    'system',
    `Verification updated: ${verificationStatus}`,
    `An administrator updated your profile verification status to ${verificationStatus}.`,
    `/freelancers/${fp.userId}`
  );
  db.addAuditLog(
    req.auth!.userId,
    req.auth!.email,
    'VERIFICATION_UPDATED',
    'freelancer_profile',
    fp.userId,
    `Updated ${fp.fullName} verification to ${verificationStatus}`
  );
  db.persist();
  res.json({ profile: fp });
});

router.post('/assessments', (req: AuthenticatedRequest, res) => {
  const skill = assertPlainString(req.body?.skill, 60);
  const type = req.body?.type;
  const difficulty = req.body?.difficulty;
  const prompt = assertPlainString(req.body?.prompt, 1200);
  const rubricNotes = assertPlainString(req.body?.rubricNotes, 500);
  const options = Array.isArray(req.body?.options)
    ? req.body.options.map((o: unknown) => assertPlainString(o, 250)).filter(Boolean)
    : undefined;
  const correctOptionIndex =
    typeof req.body?.correctOptionIndex === 'number' ? req.body.correctOptionIndex : undefined;
  const expectedKeywords = Array.isArray(req.body?.expectedKeywords)
    ? req.body.expectedKeywords.map((k: unknown) => assertPlainString(k, 40)).filter(Boolean)
    : undefined;

  if (!skill || !prompt || !rubricNotes) {
    res.status(400).json({ error: 'Skill, question prompt, and rubric notes are required.' });
    return;
  }
  if (!['mcq', 'practical', 'coding', 'problem_solving'].includes(type)) {
    res.status(400).json({ error: 'Invalid question type.' });
    return;
  }
  if (!['Beginner', 'Intermediate', 'Advanced'].includes(difficulty)) {
    res.status(400).json({ error: 'Invalid difficulty level.' });
    return;
  }

  const question = {
    id: db.newId('q'),
    skill,
    type,
    difficulty,
    prompt,
    options,
    correctOptionIndex,
    expectedKeywords,
    rubricNotes,
  };

  db.state.assessments.push(question);
  if (!db.state.skills.some((s) => s.name.toLowerCase() === skill.toLowerCase())) {
    db.state.skills.push({
      id: db.newId('sk'),
      name: skill,
      category: 'General',
      description: `Skill assessment track for ${skill}.`,
    });
  }
  db.addAuditLog(req.auth!.userId, req.auth!.email, 'ASSESSMENT_QUESTION_CREATED', 'assessment', question.id, `Added ${skill} (${type}) question`);
  db.persist();
  res.status(201).json({ question });
});

router.delete('/assessments/:id', (req: AuthenticatedRequest, res) => {
  const idx = db.state.assessments.findIndex((q) => q.id === req.params.id);
  if (idx < 0) {
    res.status(404).json({ error: 'Question not found.' });
    return;
  }
  const removed = db.state.assessments.splice(idx, 1)[0];
  db.recordDeletion(removed.id);
  db.addAuditLog(req.auth!.userId, req.auth!.email, 'ASSESSMENT_QUESTION_DELETED', 'assessment', removed.id, `Removed ${removed.skill} question`);
  db.persist();
  res.json({ message: 'Assessment question deleted.' });
});

router.patch('/reports/:id', (req: AuthenticatedRequest, res) => {
  const report = db.state.reports.find((r) => r.id === req.params.id);
  if (!report) {
    res.status(404).json({ error: 'Report not found.' });
    return;
  }
  const status = req.body?.status;
  if (status !== 'open' && status !== 'reviewing' && status !== 'resolved') {
    res.status(400).json({ error: 'Invalid report status.' });
    return;
  }
  report.status = status;
  if (typeof req.body?.adminNotes === 'string') {
    report.adminNotes = assertPlainString(req.body.adminNotes, 1000);
  }
  db.addAuditLog(req.auth!.userId, req.auth!.email, 'REPORT_UPDATED', 'report', report.id, `Updated report status to ${status}`);
  db.persist();
  res.json({ report });
});

export default router;
