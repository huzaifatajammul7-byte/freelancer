import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BadgeCheck,
  Bot,
  CheckCircle2,
  ChevronRight,
  Circle,
  MailCheck,
  UserCog,
} from 'lucide-react';
import { WorkspaceLayout } from '../components/Layout';
import { Spinner } from '../components/LoadingState';
import { useAuth } from '../context/AuthContext';

const STEPS = [
  {
    key: 'email',
    title: 'Verify your email address',
    description: 'Confirm ownership of your account email. Nothing works until this is done.',
    link: '/verify-email',
    action: 'Verify email',
    icon: MailCheck,
  },
  {
    key: 'assessment',
    title: 'Pass a skill assessment',
    description: 'Complete a practical, rubric-scored assessment so your skills are evidence-based.',
    link: '/assessments',
    action: 'Take assessment',
    icon: BadgeCheck,
  },
  {
    key: 'interview',
    title: 'Complete the AI interview',
    description: 'Answer the structured technical interview. Screen sharing stays active for integrity.',
    link: '/ai-interview',
    action: 'Start interview',
    icon: Bot,
  },
  {
    key: 'profile',
    title: 'Finish your profile',
    description: 'Add your title, bio, skills and rate. Profile editing unlocks after the previous steps.',
    link: '/profile/edit',
    action: 'Edit profile',
    icon: UserCog,
  },
] as const;

export function OnboardingPage() {
  const { user, onboarding, refreshMe } = useAuth();
  const navigate = useNavigate();
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (user && !user.emailVerified) {
      navigate('/verify-email', { replace: true });
    }
  }, [user, navigate]);

  if (!user) return null;

  const state = onboarding;
  const doneFor = (key: (typeof STEPS)[number]['key']) => {
    if (!state) return false;
    if (key === 'email') return state.emailVerified;
    if (key === 'assessment') return state.assessmentPassed;
    if (key === 'interview') return state.interviewPassed;
    return state.profileCompleted;
  };

  const nextStepKey = state?.nextStep;
  const isClient = user.accountType === 'client';

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshMe();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <WorkspaceLayout title="Verification & Onboarding" breadcrumb="Workspace / Onboarding">
      <div className="max-w-3xl space-y-6">
        <div className="p-7 bg-white border border-neutral-200 rounded-xl">
          <h2 className="font-display text-xl font-bold text-neutral-900">
            {state?.complete ? 'Verification complete' : 'Unlock your FreelanceHub account'}
          </h2>
          <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
            {state?.complete
              ? isClient
                ? 'Your email is verified. You can now post projects and hire verified talent.'
                : 'Your email is verified, your assessment and AI interview are on file, and your profile is published.'
              : 'Every account must prove email ownership before doing anything, then pass a skill test and the AI interview before editing the public profile.'}
          </p>

          {state?.complete && (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <BadgeCheck className="w-5 h-5 text-emerald-600" />
              <Link
                to={isClient ? '/client/dashboard' : '/freelancer/dashboard'}
                className="fh-btn px-4 py-2 text-sm font-semibold text-white bg-purple-700 rounded-lg hover:bg-purple-800"
              >
                Open dashboard
              </Link>
            </div>
          )}

          <div className="mt-4 flex items-center gap-3 text-xs text-neutral-600">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="font-semibold text-purple-700 hover:underline disabled:opacity-60"
            >
              {refreshing ? 'Refreshing status...' : 'Refresh verification status'}
            </button>
            <span className="text-neutral-300">|</span>
            <span>Status updates automatically after each step.</span>
          </div>
        </div>

        {!state ? (
          <div className="p-6 bg-white border border-neutral-200 rounded-xl">
            <Spinner label="Loading verification status..." />
          </div>
        ) : (
          <ol className="space-y-3">
            {STEPS.map((step, index) => {
              const done = doneFor(step.key);
              const isNext = nextStepKey === step.key;
              const locked =
                step.key === 'profile' && (!state.assessmentPassed || !state.interviewPassed);
              const Icon = step.icon;
              return (
                <li
                  key={step.key}
                  className={`p-5 bg-white border rounded-xl flex items-start gap-4 ${
                    isNext ? 'border-purple-300 ring-1 ring-purple-100' : 'border-neutral-200'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${
                      done
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        : isNext
                          ? 'bg-purple-50 border-purple-200 text-purple-700'
                          : 'bg-neutral-50 border-neutral-200 text-neutral-500'
                    }`}
                  >
                    {done ? <CheckCircle2 className="w-5 h-5" /> : <Icon className="w-5 h-5" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-neutral-900">
                        Step {index + 1}: {step.title}
                      </p>
                      {done && (
                        <span className="text-[11px] font-semibold uppercase text-emerald-700">
                          Complete
                        </span>
                      )}
                      {isNext && !done && (
                        <span className="text-[11px] font-semibold uppercase text-purple-700">
                          Next step
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-neutral-600 leading-relaxed">
                      {step.description}
                    </p>
                    {!done && (
                      <Link
                        to={locked ? '/onboarding' : step.link}
                        aria-disabled={locked}
                        className={`mt-3 inline-flex items-center gap-1 text-xs font-semibold ${
                          locked
                            ? 'text-neutral-400 cursor-not-allowed'
                            : 'text-purple-700 hover:underline'
                        }`}
                      >
                        {step.action}
                        {!locked && <ChevronRight className="w-3.5 h-3.5" />}
                      </Link>
                    )}
                    {locked && (
                      <p className="mt-2 text-[11px] text-neutral-500 flex items-center gap-1">
                        <Circle className="w-2 h-2" /> Unlocks after the skill assessment and AI
                        interview.
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </WorkspaceLayout>
  );
}
