import express from 'express';
import { db } from '../db/database.ts';
import {
  optionalAuth,
  requireAuth,
  requireRole,
  assertPlainString,
  type AuthenticatedRequest,
} from '../middleware/security.ts';
import { requireCompletedOnboarding } from '../middleware/gates.ts';

const router = express.Router();

router.get('/projects', optionalAuth, (req: AuthenticatedRequest, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const skill = typeof req.query.skill === 'string' ? req.query.skill.trim().toLowerCase() : '';
  const minBudget = req.query.minBudget ? Number(req.query.minBudget) : 0;
  const maxBudget = req.query.maxBudget ? Number(req.query.maxBudget) : Number.MAX_SAFE_INTEGER;

  let projects = db.state.projects.filter((p) => p.status === 'approved');

  if (q) {
    projects = projects.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.requiredSkills.some((s) => s.toLowerCase().includes(q))
    );
  }
  if (skill && skill !== 'all') {
    projects = projects.filter((p) => p.requiredSkills.some((s) => s.toLowerCase() === skill));
  }
  if (Number.isFinite(minBudget) && minBudget > 0) {
    projects = projects.filter((p) => p.budgetMax >= minBudget);
  }
  if (Number.isFinite(maxBudget) && maxBudget < Number.MAX_SAFE_INTEGER) {
    projects = projects.filter((p) => p.budgetMin <= maxBudget);
  }

  const freelancerProfile =
    req.auth?.accountType === 'freelancer'
      ? db.state.freelancerProfiles.find((fp) => fp.userId === req.auth?.userId)
      : null;

  const sort = typeof req.query.sort === 'string' ? req.query.sort : 'newest';

  const enriched = projects.map((project) => {
    const proposalCount = db.state.proposals.filter((prop) => prop.projectId === project.id).length;
    let skillMatchPercent: number | null = null;
    if (freelancerProfile && project.requiredSkills.length > 0) {
      const fSkills = new Set(freelancerProfile.skills.map((s) => s.toLowerCase()));
      const matched = project.requiredSkills.filter((rs) => fSkills.has(rs.toLowerCase())).length;
      skillMatchPercent = Math.round((matched / project.requiredSkills.length) * 100);
    }
    return {
      ...project,
      proposalCount,
      skillMatchPercent,
    };
  });

  const byNewest = (a: { createdAt: string }, b: { createdAt: string }) =>
    new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();

  if (sort === 'budget_high') {
    enriched.sort((a, b) => b.budgetMax - a.budgetMax || byNewest(a, b));
  } else if (sort === 'budget_low') {
    enriched.sort((a, b) => a.budgetMin - b.budgetMin || byNewest(a, b));
  } else if (sort === 'deadline') {
    enriched.sort((a, b) => a.deadline.localeCompare(b.deadline) || byNewest(a, b));
  } else if (sort === 'match') {
    enriched.sort(
      (a, b) => (b.skillMatchPercent ?? -1) - (a.skillMatchPercent ?? -1) || byNewest(a, b)
    );
  } else {
    enriched.sort(byNewest);
  }

  res.json({ projects: enriched });
});

router.get('/projects/mine', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.auth!.userId;
  const role = req.auth!.accountType;

  if (role === 'client') {
    const projects = db.state.projects
      .filter((p) => p.clientId === userId)
      .map((p) => ({
        ...p,
        proposals: db.state.proposals.filter((pr) => pr.projectId === p.id),
      }));
    res.json({ projects });
    return;
  }

  if (role === 'freelancer') {
    const proposals = db.state.proposals
      .filter((pr) => pr.freelancerId === userId)
      .map((pr) => ({
        ...pr,
        project: db.state.projects.find((p) => p.id === pr.projectId) ?? null,
      }));
    const awardedProjects = db.state.projects.filter(
      (p) => p.awardedFreelancerId === userId && (p.status === 'awarded' || p.status === 'completed')
    );
    res.json({ proposals, awardedProjects });
    return;
  }

  res.json({ projects: db.state.projects });
});

router.get('/projects/:id', optionalAuth, (req: AuthenticatedRequest, res) => {
  const project = db.state.projects.find((p) => p.id === req.params.id);
  if (!project) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }

  const isOwner = req.auth?.userId === project.clientId;
  const isAdmin = req.auth?.accountType === 'admin';
  const isAwardedFreelancer = req.auth?.userId === project.awardedFreelancerId;

  if (
    (project.status === 'pending_approval' || project.status === 'rejected') &&
    !isOwner &&
    !isAdmin
  ) {
    res.status(403).json({ error: 'This project is pending admin review and is not publicly visible.' });
    return;
  }

  const rawProposals = db.state.proposals.filter((pr) => pr.projectId === project.id);
  const myProposal =
    req.auth?.accountType === 'freelancer'
      ? rawProposals.find((pr) => pr.freelancerId === req.auth?.userId) ?? null
      : null;

  const proposalsWithProfiles =
    isOwner || isAdmin
      ? rawProposals.map((pr) => {
          const rawProfile = db.state.freelancerProfiles.find((fp) => fp.userId === pr.freelancerId) ?? null;
          const profile = rawProfile
            ? {
                ...rawProfile,
                aiAssessmentScore: rawProfile.aiAssessmentScore ?? null,
                interviewScore: rawProfile.interviewScore ?? rawProfile.interviewAssessment?.score ?? null,
              }
            : null;
          const portfolioCount = db.state.portfolio.filter((item) => item.userId === pr.freelancerId).length;
          const reviewCount = db.state.reviews.filter((r) => r.freelancerId === pr.freelancerId).length;
          return {
            ...pr,
            freelancerProfile: profile,
            portfolioCount,
            reviewCount,
          };
        })
      : [];

  const review = db.state.reviews.find((r) => r.projectId === project.id) ?? null;

  res.json({
    project,
    proposalCount: rawProposals.length,
    myProposal,
    proposals: proposalsWithProfiles,
    review,
    isOwner,
    isAwardedFreelancer,
  });
});

router.post('/projects', requireAuth, requireRole('client'), (req: AuthenticatedRequest, res) => {
  const user = db.state.users.find((u) => u.id === req.auth!.userId);
  const clientProfile = db.state.clientProfiles.find((cp) => cp.userId === req.auth!.userId);
  if (!user) {
    res.status(404).json({ error: 'Client account not found.' });
    return;
  }

  const title = assertPlainString(req.body?.title, 160);
  const description = assertPlainString(req.body?.description, 4000);
  const budgetMin = Number(req.body?.budgetMin);
  const budgetMax = Number(req.body?.budgetMax);
  const deadline = assertPlainString(req.body?.deadline, 32);
  const requiredSkills = Array.isArray(req.body?.requiredSkills)
    ? req.body.requiredSkills
        .filter((s: unknown): s is string => typeof s === 'string' && s.trim().length > 0)
        .map((s: string) => s.trim().slice(0, 48))
        .slice(0, 12)
    : [];
  const deliverables = Array.isArray(req.body?.deliverables)
    ? req.body.deliverables
        .filter((d: unknown): d is string => typeof d === 'string' && d.trim().length > 0)
        .map((d: string) => d.trim().slice(0, 200))
        .slice(0, 12)
    : [];

  if (title.length < 5) {
    res.status(400).json({ error: 'Project title must be at least 5 characters.' });
    return;
  }
  if (description.length < 30) {
    res.status(400).json({ error: 'Project description must be at least 30 characters.' });
    return;
  }
  if (requiredSkills.length === 0) {
    res.status(400).json({ error: 'Select at least one required skill.' });
    return;
  }
  if (!Number.isFinite(budgetMin) || !Number.isFinite(budgetMax) || budgetMin < 50 || budgetMax < budgetMin) {
    res.status(400).json({ error: 'Please specify a valid budget range (minimum $50).' });
    return;
  }
  if (!deadline) {
    res.status(400).json({ error: 'Please provide a target deadline.' });
    return;
  }

  const project = {
    id: db.newId('proj'),
    clientId: user.id,
    clientName: user.fullName,
    clientCompany: clientProfile?.companyName || user.fullName,
    title,
    description,
    requiredSkills,
    budgetMin: Math.round(budgetMin),
    budgetMax: Math.round(budgetMax),
    deadline,
    deliverables: deliverables.length > 0 ? deliverables : ['Final source deliverables and handoff documentation'],
    status: 'pending_approval' as const,
    createdAt: new Date().toISOString(),
  };

  db.state.projects.unshift(project);
  db.addNotification(
    user.id,
    'project',
    'Project submitted for review',
    `"${project.title}" has been queued for admin approval before becoming public.`,
    `/projects/${project.id}`
  );
  db.addAuditLog(user.id, user.email, 'PROJECT_SUBMITTED', 'project', project.id, `Submitted "${project.title}" for approval`);
  db.persist();

  res.status(201).json({
    project,
    message: 'Project submitted. An administrator will review and approve it before it goes live.',
  });
});

router.patch('/projects/:id', requireAuth, requireRole('client'), (req: AuthenticatedRequest, res) => {
  const project = db.state.projects.find((p) => p.id === req.params.id);
  if (!project) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }
  if (project.clientId !== req.auth!.userId) {
    res.status(403).json({ error: 'Only the project owner can edit this project.' });
    return;
  }
  if (project.status === 'awarded' || project.status === 'completed') {
    res.status(400).json({ error: 'An awarded or completed project can no longer be edited.' });
    return;
  }

  const title = assertPlainString(req.body?.title, 160);
  const description = assertPlainString(req.body?.description, 4000);
  const budgetMin = Number(req.body?.budgetMin);
  const budgetMax = Number(req.body?.budgetMax);
  const deadline = assertPlainString(req.body?.deadline, 32);
  const requiredSkills = Array.isArray(req.body?.requiredSkills)
    ? req.body.requiredSkills
        .filter((s: unknown): s is string => typeof s === 'string' && s.trim().length > 0)
        .map((s: string) => s.trim().slice(0, 48))
        .slice(0, 12)
    : [];
  const deliverables = Array.isArray(req.body?.deliverables)
    ? req.body.deliverables
        .filter((d: unknown): d is string => typeof d === 'string' && d.trim().length > 0)
        .map((d: string) => d.trim().slice(0, 200))
        .slice(0, 12)
    : [];

  if (title.length < 5) {
    res.status(400).json({ error: 'Project title must be at least 5 characters.' });
    return;
  }
  if (description.length < 30) {
    res.status(400).json({ error: 'Project description must be at least 30 characters.' });
    return;
  }
  if (requiredSkills.length === 0) {
    res.status(400).json({ error: 'Select at least one required skill.' });
    return;
  }
  if (!Number.isFinite(budgetMin) || !Number.isFinite(budgetMax) || budgetMin < 50 || budgetMax < budgetMin) {
    res.status(400).json({ error: 'Please specify a valid budget range (minimum $50).' });
    return;
  }
  if (!deadline) {
    res.status(400).json({ error: 'Please provide a target deadline.' });
    return;
  }

  project.title = title;
  project.description = description;
  project.requiredSkills = requiredSkills;
  project.budgetMin = Math.round(budgetMin);
  project.budgetMax = Math.round(budgetMax);
  project.deadline = deadline;
  if (deliverables.length > 0) project.deliverables = deliverables;
  project.status = 'pending_approval';
  delete project.rejectionReason;

  db.addNotification(
    project.clientId,
    'project',
    'Project updated and resubmitted',
    `"${project.title}" was updated and is waiting for admin approval again.`,
    `/projects/${project.id}`
  );
  db.addAuditLog(
    req.auth!.userId,
    req.auth!.email,
    'PROJECT_UPDATED',
    'project',
    project.id,
    `Updated "${project.title}" and resubmitted for approval`
  );
  db.persist();

  res.json({
    project,
    message: 'Project updated and sent for admin approval again.',
  });
});

router.delete('/projects/:id', requireAuth, requireRole('client'), (req: AuthenticatedRequest, res) => {
  const project = db.state.projects.find((p) => p.id === req.params.id);
  if (!project) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }
  if (project.clientId !== req.auth!.userId) {
    res.status(403).json({ error: 'Only the project owner can delete this project.' });
    return;
  }
  if (project.status === 'awarded' || project.status === 'completed') {
    res.status(400).json({ error: 'An awarded or completed project can no longer be deleted.' });
    return;
  }

  const projectProposals = db.state.proposals.filter((pr) => pr.projectId === project.id);
  const proposerIds = projectProposals.map((pr) => pr.freelancerId);

  for (let i = db.state.proposals.length - 1; i >= 0; i -= 1) {
    if (db.state.proposals[i].projectId === project.id) {
      const [removed] = db.state.proposals.splice(i, 1);
      db.recordDeletion(removed.id);
    }
  }
  for (let i = db.state.reviews.length - 1; i >= 0; i -= 1) {
    if (db.state.reviews[i].projectId === project.id) {
      const [removed] = db.state.reviews.splice(i, 1);
      db.recordDeletion(removed.id);
    }
  }

  const idx = db.state.projects.findIndex((p) => p.id === project.id);
  if (idx >= 0) db.state.projects.splice(idx, 1);
  db.recordDeletion(project.id);

  proposerIds.forEach((freelancerId) => {
    db.addNotification(
      freelancerId,
      'project',
      'Project removed',
      `"${project.title}" was removed by the client. Your proposal for it was closed.`,
      '/projects'
    );
  });
  db.addAuditLog(
    req.auth!.userId,
    req.auth!.email,
    'PROJECT_DELETED',
    'project',
    project.id,
    `Deleted "${project.title}"`
  );
  db.persist();

  res.json({ message: 'Project deleted.' });
});

router.post(
  '/projects/:id/proposals',
  requireAuth,
  requireRole('freelancer'),
  requireCompletedOnboarding,
  (req: AuthenticatedRequest, res) => {
  const project = db.state.projects.find((p) => p.id === req.params.id);
  if (!project) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }
  if (project.status !== 'approved') {
    res.status(400).json({ error: 'Proposals can only be submitted to approved open projects.' });
    return;
  }

  const user = db.state.users.find((u) => u.id === req.auth!.userId);
  if (!user) {
    res.status(404).json({ error: 'Freelancer account not found.' });
    return;
  }

  const existing = db.state.proposals.find(
    (pr) => pr.projectId === project.id && pr.freelancerId === user.id
  );
  if (existing) {
    res.status(409).json({ error: 'You have already submitted a proposal for this project.' });
    return;
  }

  const coverLetter = assertPlainString(req.body?.coverLetter, 3000);
  const proposedBudget = Number(req.body?.proposedBudget);
  const estimatedDays = Number(req.body?.estimatedDays);
  const portfolioHighlight = assertPlainString(req.body?.portfolioHighlight, 200);

  if (coverLetter.length < 30) {
    res.status(400).json({ error: 'Cover letter must be at least 30 characters explaining your approach.' });
    return;
  }
  if (!Number.isFinite(proposedBudget) || proposedBudget < 50) {
    res.status(400).json({ error: 'Proposed budget must be at least $50.' });
    return;
  }
  if (!Number.isFinite(estimatedDays) || estimatedDays < 1 || estimatedDays > 365) {
    res.status(400).json({ error: 'Estimated timeline must be between 1 and 365 days.' });
    return;
  }

  const proposal = {
    id: db.newId('prop'),
    projectId: project.id,
    freelancerId: user.id,
    freelancerName: user.fullName,
    coverLetter,
    proposedBudget: Math.round(proposedBudget),
    estimatedDays: Math.round(estimatedDays),
    portfolioHighlight,
    status: 'pending' as const,
    createdAt: new Date().toISOString(),
  };

  db.state.proposals.unshift(proposal);
  db.addNotification(
    project.clientId,
    'proposal',
    'New proposal received',
    `${user.fullName} submitted a proposal ($${proposal.proposedBudget}) for "${project.title}".`,
    `/projects/${project.id}`
  );
  db.addAuditLog(user.id, user.email, 'PROPOSAL_SUBMITTED', 'proposal', proposal.id, `Proposed on project ${project.id}`);
  db.persist();

  res.status(201).json({ proposal, message: 'Proposal submitted successfully.' });
  }
);

router.patch('/proposals/:id/status', requireAuth, requireRole('client'), (req: AuthenticatedRequest, res) => {
  const proposal = db.state.proposals.find((pr) => pr.id === req.params.id);
  if (!proposal) {
    res.status(404).json({ error: 'Proposal not found.' });
    return;
  }
  const project = db.state.projects.find((p) => p.id === proposal.projectId);
  if (!project || project.clientId !== req.auth!.userId) {
    res.status(403).json({ error: 'Only the project owner can update proposal status.' });
    return;
  }
  const status = req.body?.status;
  if (status !== 'shortlisted' && status !== 'rejected' && status !== 'pending') {
    res.status(400).json({ error: 'Invalid proposal status update.' });
    return;
  }

  proposal.status = status;
  if (status === 'shortlisted') {
    db.addNotification(
      proposal.freelancerId,
      'proposal',
      'Proposal shortlisted',
      `Your proposal for "${project.title}" was shortlisted by ${project.clientCompany || project.clientName}.`,
      `/projects/${project.id}`
    );
  }
  db.persist();
  res.json({ proposal });
});

router.post('/projects/:id/award', requireAuth, requireRole('client'), (req: AuthenticatedRequest, res) => {
  const project = db.state.projects.find((p) => p.id === req.params.id);
  if (!project) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }
  if (project.clientId !== req.auth!.userId) {
    res.status(403).json({ error: 'Only the project owner can award this project.' });
    return;
  }
  if (project.status !== 'approved') {
    res.status(400).json({ error: 'Only approved open projects can be awarded.' });
    return;
  }

  const proposalId = typeof req.body?.proposalId === 'string' ? req.body.proposalId : '';
  const winningProposal = db.state.proposals.find(
    (pr) => pr.id === proposalId && pr.projectId === project.id
  );
  if (!winningProposal) {
    res.status(404).json({ error: 'Selected proposal not found for this project.' });
    return;
  }

  project.status = 'awarded';
  project.awardedProposalId = winningProposal.id;
  project.awardedFreelancerId = winningProposal.freelancerId;

  db.state.proposals.forEach((pr) => {
    if (pr.projectId === project.id) {
      pr.status = pr.id === winningProposal.id ? 'awarded' : 'rejected';
    }
  });

  db.addNotification(
    winningProposal.freelancerId,
    'project',
    'Project awarded to you',
    `You were awarded "${project.title}" by ${project.clientCompany || project.clientName}.`,
    `/projects/${project.id}`
  );
  db.addAuditLog(req.auth!.userId, req.auth!.email, 'PROJECT_AWARDED', 'project', project.id, `Awarded to ${winningProposal.freelancerName}`);
  db.persist();

  res.json({ project, message: `Project awarded to ${winningProposal.freelancerName}.` });
});

router.post('/projects/:id/complete', requireAuth, requireRole('client'), (req: AuthenticatedRequest, res) => {
  const project = db.state.projects.find((p) => p.id === req.params.id);
  if (!project) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }
  if (project.clientId !== req.auth!.userId) {
    res.status(403).json({ error: 'Only the project owner can mark this project completed.' });
    return;
  }
  if (project.status !== 'awarded' || !project.awardedFreelancerId) {
    res.status(400).json({ error: 'Only an awarded project can be marked as completed.' });
    return;
  }

  project.status = 'completed';
  project.completedAt = new Date().toISOString();

  const fp = db.state.freelancerProfiles.find((p) => p.userId === project.awardedFreelancerId);
  if (fp) {
    fp.completedProjectsCount = db.state.projects.filter(
      (p) => p.awardedFreelancerId === fp.userId && p.status === 'completed'
    ).length;
    fp.updatedAt = new Date().toISOString();
  }

  db.addNotification(
    project.awardedFreelancerId,
    'project',
    'Project marked completed',
    `"${project.title}" has been marked completed and added to your verified project history.`,
    `/projects/${project.id}`
  );
  db.addAuditLog(req.auth!.userId, req.auth!.email, 'PROJECT_COMPLETED', 'project', project.id, 'Marked awarded project completed');
  db.persist();

  res.json({ project, message: 'Project marked as completed. You can now leave feedback for the freelancer.' });
});

router.post('/projects/:id/review', requireAuth, requireRole('client'), (req: AuthenticatedRequest, res) => {
  const project = db.state.projects.find((p) => p.id === req.params.id);
  if (!project) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }
  if (project.clientId !== req.auth!.userId) {
    res.status(403).json({ error: 'Only the project owner can submit a review.' });
    return;
  }
  if (project.status !== 'completed' || !project.awardedFreelancerId) {
    res.status(400).json({ error: 'Reviews can only be submitted after a project is marked completed.' });
    return;
  }
  const existing = db.state.reviews.find((r) => r.projectId === project.id);
  if (existing) {
    res.status(409).json({ error: 'A review has already been submitted for this project.' });
    return;
  }

  const rating = Number(req.body?.rating);
  const comment = assertPlainString(req.body?.comment, 1500);
  if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
    res.status(400).json({ error: 'Rating must be between 1 and 5.' });
    return;
  }
  if (comment.length < 10) {
    res.status(400).json({ error: 'Please write at least 10 characters of constructive feedback.' });
    return;
  }

  const review = {
    id: db.newId('rev'),
    projectId: project.id,
    projectTitle: project.title,
    clientId: project.clientId,
    clientName: `${project.clientName} (${project.clientCompany || 'Client'})`,
    freelancerId: project.awardedFreelancerId,
    rating: Math.round(rating),
    comment,
    createdAt: new Date().toISOString(),
  };

  db.state.reviews.unshift(review);
  db.addNotification(
    project.awardedFreelancerId,
    'review',
    'New client feedback received',
    `${project.clientName} left a ${review.rating}/5 review for "${project.title}".`,
    `/freelancers/${project.awardedFreelancerId}`
  );
  db.addAuditLog(
    req.auth!.userId,
    req.auth!.email,
    'REVIEW_SUBMITTED',
    'review',
    review.id,
    `Rated ${review.rating}/5 on completed project ${project.id}`
  );
  db.persist();

  res.status(201).json({ review, message: 'Feedback published to freelancer profile.' });
});

export default router;
