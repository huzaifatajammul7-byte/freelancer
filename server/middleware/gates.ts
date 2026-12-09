import type { Response, NextFunction } from 'express';
import { db } from '../db/database.ts';
import {
  extractBearerToken,
  verifyToken,
  type AuthenticatedRequest,
} from './security.ts';
import { getOnboardingState } from '../utils/onboarding.ts';

/**
 * Blocks every authenticated API request from an account whose email address has
 * not been confirmed yet. Auth routes are mounted before this gate so a user can
 * still check their session, verify the email, or log out.
 */
export function emailVerificationGate(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const token = extractBearerToken(req);
  if (!token) {
    next();
    return;
  }

  const payload = verifyToken(token);
  if (!payload || payload.accountType === 'admin') {
    next();
    return;
  }

  const user = db.state.users.find((u) => u.id === payload.userId);
  if (!user || user.emailVerified) {
    next();
    return;
  }

  res.status(403).json({
    error: 'Please verify your email address before using FreelanceHub.',
    code: 'EMAIL_NOT_VERIFIED',
  });
}

/**
 * Freelancers must finish a skill assessment and the AI interview before they
 * can publish profile changes or submit proposals. Email verification is
 * already enforced by `emailVerificationGate`.
 */
export function requireCompletedOnboarding(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.auth || req.auth.accountType !== 'freelancer') {
    next();
    return;
  }

  const userId = req.auth.userId;
  const user = db.state.users.find((u) => u.id === userId);
  const profile = db.state.freelancerProfiles.find((p) => p.userId === userId) ?? null;
  const skillResultCount = db.state.assessmentResults.filter((r) => r.userId === userId).length;

  const onboarding = getOnboardingState(user, profile, skillResultCount);

  if (!onboarding.emailVerified || !onboarding.assessmentPassed || !onboarding.interviewPassed) {
    res.status(403).json({
      error: onboarding.emailVerified
        ? 'Complete your skill assessment and the AI interview before continuing.'
        : 'Please verify your email address before using FreelanceHub.',
      code: onboarding.emailVerified ? 'ONBOARDING_INCOMPLETE' : 'EMAIL_NOT_VERIFIED',
      onboarding,
    });
    return;
  }

  next();
}
