import type { FreelancerProfile, User } from '../types.ts';

export type OnboardingStep = 'verify_email' | 'assessment' | 'interview' | 'profile' | 'done';

export interface OnboardingState {
  emailVerified: boolean;
  assessmentPassed: boolean;
  interviewPassed: boolean;
  profileCompleted: boolean;
  complete: boolean;
  nextStep: OnboardingStep;
}

export function isFreelancerProfileComplete(
  profile: FreelancerProfile | null | undefined
): boolean {
  if (!profile) return false;
  return (
    profile.title.trim().length >= 3 &&
    profile.about.trim().length >= 30 &&
    profile.skills.length > 0 &&
    profile.hourlyRate > 0
  );
}

export function getOnboardingState(
  user: User | null | undefined,
  profile: FreelancerProfile | null | undefined,
  skillResultCount: number
): OnboardingState {
  if (!user) {
    return {
      emailVerified: false,
      assessmentPassed: false,
      interviewPassed: false,
      profileCompleted: false,
      complete: false,
      nextStep: 'verify_email',
    };
  }

  const emailVerified = Boolean(user.emailVerified);

  if (user.accountType !== 'freelancer') {
    return {
      emailVerified,
      assessmentPassed: true,
      interviewPassed: true,
      profileCompleted: true,
      complete: emailVerified,
      nextStep: emailVerified ? 'done' : 'verify_email',
    };
  }

  const assessmentPassed = skillResultCount > 0;
  const interviewPassed = Boolean(
    profile && (profile.interviewAssessment || typeof profile.interviewScore === 'number')
  );
  const profileCompleted = isFreelancerProfileComplete(profile);

  const nextStep: OnboardingStep = !emailVerified
    ? 'verify_email'
    : !assessmentPassed
      ? 'assessment'
      : !interviewPassed
        ? 'interview'
        : !profileCompleted
          ? 'profile'
          : 'done';

  return {
    emailVerified,
    assessmentPassed,
    interviewPassed,
    profileCompleted,
    complete: nextStep === 'done',
    nextStep,
  };
}
