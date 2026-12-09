import type { OnboardingState, User } from '../types';

/**
 * Where a freshly authenticated user should land: verify the email first, then
 * finish the onboarding chain, and only then reach the workspace dashboard.
 */
export function entryPath(user: User, onboarding: OnboardingState | null): string {
  if (user.accountType === 'admin') return '/admin';
  if (!user.emailVerified) return '/verify-email';
  if (user.accountType === 'freelancer' && onboarding && !onboarding.complete) {
    return '/onboarding';
  }
  return user.accountType === 'client' ? '/client/dashboard' : '/freelancer/dashboard';
}

export const ONBOARDING_STEP_LABELS: Record<OnboardingState['nextStep'], string> = {
  verify_email: 'Verify your email',
  assessment: 'Pass a skill assessment',
  interview: 'Complete the AI interview',
  profile: 'Finish your profile',
  done: 'All steps complete',
};
