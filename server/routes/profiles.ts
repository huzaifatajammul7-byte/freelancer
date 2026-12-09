import express from 'express';
import { db } from '../db/database.ts';
import {
  requireAuth,
  requireRole,
  sanitizeSafeUrl,
  assertPlainString,
  type AuthenticatedRequest,
} from '../middleware/security.ts';
import { requireCompletedOnboarding } from '../middleware/gates.ts';

import type { FreelancerProfile } from '../types.ts';

const router = express.Router();

function serializeFreelancerProfile(profile: FreelancerProfile) {
  return {
    ...profile,
    aiAssessmentScore: profile.aiAssessmentScore ?? null,
    interviewScore: profile.interviewScore ?? profile.interviewAssessment?.score ?? null,
  };
}

router.get('/freelancers', (req, res) => {
  const skill = typeof req.query.skill === 'string' ? req.query.skill.trim().toLowerCase() : '';
  const verification = typeof req.query.verification === 'string' ? req.query.verification.trim() : '';
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const sort = typeof req.query.sort === 'string' ? req.query.sort : 'rating';
  const minRating = Number(req.query.minRating);
  const maxRate = Number(req.query.maxRate);
  const minRate = Number(req.query.minRate);

  const activeUsers = new Set(
    db.state.users.filter((u) => u.status === 'active' && u.accountType === 'freelancer').map((u) => u.id)
  );

  let profiles = db.state.freelancerProfiles.filter((p) => activeUsers.has(p.userId));

  if (skill) {
    profiles = profiles.filter((p) => p.skills.some((s) => s.toLowerCase().includes(skill)));
  }
  if (verification && verification !== 'All') {
    profiles = profiles.filter((p) => p.verificationStatus === verification);
  }
  if (q) {
    profiles = profiles.filter(
      (p) =>
        p.fullName.toLowerCase().includes(q) ||
        p.title.toLowerCase().includes(q) ||
        p.skills.some((s) => s.toLowerCase().includes(q))
    );
  }

  let enriched = profiles.map((p) => {
    const reviews = db.state.reviews.filter((r) => r.freelancerId === p.userId);
    const portfolioCount = db.state.portfolio.filter((item) => item.userId === p.userId).length;
    const averageRating =
      reviews.length > 0
        ? Math.round((reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length) * 10) / 10
        : null;
    return {
      ...serializeFreelancerProfile(p),
      reviewCount: reviews.length,
      portfolioCount,
      averageRating,
    };
  });

  if (Number.isFinite(minRating) && minRating > 0) {
    enriched = enriched.filter((p) => (p.averageRating ?? 0) >= minRating);
  }
  if (Number.isFinite(maxRate) && maxRate > 0) {
    enriched = enriched.filter((p) => p.hourlyRate <= maxRate);
  }
  if (Number.isFinite(minRate) && minRate > 0) {
    enriched = enriched.filter((p) => p.hourlyRate >= minRate);
  }

  if (sort === 'rate_low') {
    enriched.sort((a, b) => a.hourlyRate - b.hourlyRate);
  } else if (sort === 'rate_high') {
    enriched.sort((a, b) => b.hourlyRate - a.hourlyRate);
  } else if (sort === 'experience') {
    enriched.sort(
      (a, b) =>
        (b.completedProjectsCount ?? 0) - (a.completedProjectsCount ?? 0) ||
        b.reviewCount - a.reviewCount
    );
  } else if (sort === 'newest') {
    enriched.sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  } else {
    enriched.sort(
      (a, b) =>
        (b.averageRating ?? 0) - (a.averageRating ?? 0) || b.reviewCount - a.reviewCount
    );
  }

  res.json({ freelancers: enriched });
});

router.get('/freelancers/:id', (req, res) => {
  const id = req.params.id;
  const profile = db.state.freelancerProfiles.find((p) => p.userId === id || p.id === id);
  if (!profile) {
    res.status(404).json({ error: 'Freelancer profile not found.' });
    return;
  }

  const portfolio = db.state.portfolio.filter((item) => item.userId === profile.userId);
  const reviews = db.state.reviews.filter((rev) => rev.freelancerId === profile.userId);
  const assessmentResults = db.state.assessmentResults.filter((ar) => ar.userId === profile.userId);

  res.json({
    profile: serializeFreelancerProfile(profile),
    portfolio,
    reviews,
    assessmentResults,
  });
});

router.put(
  '/freelancers/me',
  requireAuth,
  requireRole('freelancer'),
  requireCompletedOnboarding,
  (req: AuthenticatedRequest, res) => {
  const profile = db.state.freelancerProfiles.find((p) => p.userId === req.auth?.userId);
  const user = db.state.users.find((u) => u.id === req.auth?.userId);
  if (!profile || !user) {
    res.status(404).json({ error: 'Freelancer profile not found.' });
    return;
  }

  const body = req.body ?? {};
  if (typeof body.fullName === 'string' && body.fullName.trim().length >= 2) {
    profile.fullName = assertPlainString(body.fullName, 120);
    user.fullName = profile.fullName;
  }
  if (typeof body.title === 'string') profile.title = assertPlainString(body.title, 140);
  if (typeof body.about === 'string') profile.about = assertPlainString(body.about, 2500);
  if (typeof body.location === 'string') profile.location = assertPlainString(body.location, 120);
  if (typeof body.hourlyRate === 'number' && Number.isFinite(body.hourlyRate) && body.hourlyRate >= 5 && body.hourlyRate <= 1000) {
    profile.hourlyRate = Math.round(body.hourlyRate);
  }
  if (Array.isArray(body.skills)) {
    profile.skills = body.skills
      .filter((s: unknown): s is string => typeof s === 'string' && s.trim().length > 0)
      .map((s: string) => s.trim().slice(0, 48))
      .slice(0, 20);
  }
  if (Array.isArray(body.education)) {
    profile.education = body.education.slice(0, 10).map((ed: Record<string, unknown>) => ({
      id: typeof ed.id === 'string' ? ed.id : db.newId('edu'),
      institution: assertPlainString(ed.institution, 120),
      degree: assertPlainString(ed.degree, 120),
      year: assertPlainString(ed.year, 16),
    }));
  }
  if (Array.isArray(body.experience)) {
    profile.experience = body.experience.slice(0, 10).map((ex: Record<string, unknown>) => ({
      id: typeof ex.id === 'string' ? ex.id : db.newId('exp'),
      role: assertPlainString(ex.role, 120),
      company: assertPlainString(ex.company, 120),
      period: assertPlainString(ex.period, 48),
      summary: assertPlainString(ex.summary, 600),
    }));
  }
  if (typeof body.avatarUrl === 'string') {
    profile.avatarUrl = sanitizeSafeUrl(body.avatarUrl);
  }
  if (body.cvFile === null) {
    profile.cvFile = null;
  } else if (body.cvFile && typeof body.cvFile === 'object') {
    const cv = body.cvFile as Record<string, unknown>;
    const safeUrl = sanitizeSafeUrl(cv.url);
    if (safeUrl) {
      profile.cvFile = {
        name: assertPlainString(cv.name, 140) || 'curriculum-vitae.pdf',
        url: safeUrl,
        uploadedAt: new Date().toISOString(),
      };
    }
  }
  if (body.profileVisibility === 'public' || body.profileVisibility === 'clients_only') {
    profile.profileVisibility = body.profileVisibility;
  }

  profile.updatedAt = new Date().toISOString();
  db.persist();
  res.json({ profile: serializeFreelancerProfile(profile), message: 'Profile updated successfully.' });
  }
);

router.post('/freelancers/:id/shortlist', requireAuth, requireRole('client'), (req: AuthenticatedRequest, res) => {
  const clientId = req.auth!.userId;
  const profile = db.state.freelancerProfiles.find((p) => p.userId === req.params.id || p.id === req.params.id);
  if (!profile) {
    res.status(404).json({ error: 'Freelancer not found.' });
    return;
  }

  const idx = profile.shortlistedByClientIds.indexOf(clientId);
  let shortlisted = false;
  if (idx >= 0) {
    profile.shortlistedByClientIds.splice(idx, 1);
    shortlisted = false;
  } else {
    profile.shortlistedByClientIds.push(clientId);
    shortlisted = true;
  }

  db.persist();
  res.json({ shortlisted, shortlistedByClientIds: profile.shortlistedByClientIds });
});

router.get('/portfolio', requireAuth, (req: AuthenticatedRequest, res) => {
  const targetUserId = typeof req.query.userId === 'string' ? req.query.userId : req.auth!.userId;
  const items = db.state.portfolio.filter((i) => i.userId === targetUserId);
  res.json({ items });
});

router.post('/portfolio', requireAuth, requireRole('freelancer'), (req: AuthenticatedRequest, res) => {
  const title = assertPlainString(req.body?.title, 120);
  const category = assertPlainString(req.body?.category, 80);
  const description = assertPlainString(req.body?.description, 2000);
  const deliverables = assertPlainString(req.body?.deliverables, 400);
  const liveUrl = sanitizeSafeUrl(req.body?.liveUrl);
  const repoUrl = sanitizeSafeUrl(req.body?.repoUrl);
  const imageUrl = sanitizeSafeUrl(req.body?.imageUrl) || '/src/assets/images/portfolio_fintech_system_1795678192265.jpg';

  if (title.length < 3 || description.length < 15) {
    res.status(400).json({ error: 'Please provide a portfolio project title and description (min 15 characters).' });
    return;
  }

  const item = {
    id: db.newId('port'),
    userId: req.auth!.userId,
    title,
    category: category || 'Web Application',
    description,
    deliverables,
    liveUrl,
    repoUrl,
    imageUrl,
    createdAt: new Date().toISOString(),
  };

  db.state.portfolio.unshift(item);
  db.persist();
  res.status(201).json({ item, message: 'Portfolio project added.' });
});

router.delete('/portfolio/:id', requireAuth, requireRole('freelancer'), (req: AuthenticatedRequest, res) => {
  const idx = db.state.portfolio.findIndex((i) => i.id === req.params.id && i.userId === req.auth!.userId);
  if (idx < 0) {
    res.status(404).json({ error: 'Portfolio item not found.' });
    return;
  }
  const [removed] = db.state.portfolio.splice(idx, 1);
  if (removed) db.recordDeletion(removed.id);
  db.persist();
  res.json({ message: 'Portfolio item deleted.' });
});

export default router;
