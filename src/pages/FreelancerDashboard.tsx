import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { WorkspaceLayout } from '../components/Layout';
import { VerificationLabel } from '../components/VerificationLabel';
import { AnimatedNumber } from '../components/AnimatedStat';
import { Spinner } from '../components/LoadingState';
import {
  StaggerGrid,
  StaggerCard,
  AnimatedProgressBar,
  FadeInView,
} from '../components/MotionPrimitives';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import type { Project, Proposal, Notification, AssessmentResult } from '../types';

export function FreelancerDashboard() {
  const { user, token, freelancerProfile, refreshMe } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [awardedProjects, setAwardedProjects] = useState<Project[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [assessmentHistory, setAssessmentHistory] = useState<AssessmentResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [verifyingEmail, setVerifyingEmail] = useState(false);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    Promise.all([
      apiFetch<{ projects: Project[] }>('/api/projects', { token })
        .then((d) => setProjects(d.projects))
        .catch(() => {}),
      apiFetch<{ proposals: Proposal[]; awardedProjects: Project[] }>('/api/projects/mine', { token })
        .then((d) => {
          setProposals(d.proposals);
          setAwardedProjects(d.awardedProjects);
        })
        .catch(() => {}),
      apiFetch<{ notifications: Notification[] }>('/api/notifications', { token })
        .then((d) => setNotifications(d.notifications.slice(0, 4)))
        .catch(() => {}),
      apiFetch<{ results: AssessmentResult[] }>('/api/assessments/history', { token })
        .then((d) => setAssessmentHistory(d.results))
        .catch(() => {}),
    ]).finally(() => setLoading(false));
  }, [token]);

  const handleVerifyEmail = async () => {
    if (!token) return;
    setVerifyingEmail(true);
    try {
      await apiFetch('/api/auth/verify-email', { method: 'POST', token });
      await refreshMe();
    } finally {
      setVerifyingEmail(false);
    }
  };

  const matchedProjects = [...projects].sort(
    (a, b) => (b.skillMatchPercent ?? 0) - (a.skillMatchPercent ?? 0)
  );

  // Real profile & merit readiness calculated strictly from verified profile fields
  const meritChecks = [
    Boolean(user?.emailVerified),
    Boolean(freelancerProfile?.about && freelancerProfile.about.trim().length > 0),
    (freelancerProfile?.skills.length ?? 0) > 0,
    Boolean(freelancerProfile?.cvFile),
    freelancerProfile?.aiAssessmentScore !== null && freelancerProfile?.aiAssessmentScore !== undefined,
    Boolean(freelancerProfile?.interviewAssessment),
  ];
  const completedSignals = meritChecks.filter(Boolean).length;
  const readinessPercent = Math.round((completedSignals / meritChecks.length) * 100);

  return (
    <WorkspaceLayout
      title="Freelancer Dashboard"
      breadcrumb={`Workspace / ${user?.fullName ?? 'Freelancer'}`}
      action={
        <Link
          to="/projects"
          className="fh-btn px-4 py-2 text-sm font-semibold text-white bg-purple-700 rounded-lg hover:bg-purple-800 whitespace-nowrap"
        >
          Browse Projects
        </Link>
      }
    >
      {user && !user.emailVerified && (
        <FadeInView onMount className="mb-6 p-4 bg-purple-50 border border-purple-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-purple-950">Verify your email address</p>
            <p className="text-xs text-purple-800 mt-0.5">
              Confirm your email address ({user.email}) to unlock full client trust signals.
            </p>
          </div>
          <button
            type="button"
            onClick={handleVerifyEmail}
            disabled={verifyingEmail}
            className="fh-btn px-4 py-2 text-xs font-semibold text-white bg-purple-700 rounded-lg hover:bg-purple-800 whitespace-nowrap shrink-0"
          >
            {verifyingEmail ? 'Verifying...' : 'Confirm Email Now'}
          </button>
        </FadeInView>
      )}

      {/* Summary Stats with staggered fade-up, animated numbers, and score progress bars */}
      <StaggerGrid onMount className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        <StaggerCard className="p-5 bg-white border border-neutral-200 rounded-xl">
          <p className="text-xs text-neutral-500">Verification Status</p>
          <div className="mt-2">
            <VerificationLabel status={freelancerProfile?.verificationStatus ?? 'Not Verified'} />
          </div>
        </StaggerCard>
        <StaggerCard className="p-5 bg-white border border-neutral-200 rounded-xl">
          <p className="text-xs text-neutral-500">AI Assessment/Test Score</p>
          <p className="mt-1 font-mono text-2xl font-bold text-neutral-900 tabular-nums">
            {freelancerProfile?.aiAssessmentScore !== null && freelancerProfile?.aiAssessmentScore !== undefined ? (
              <AnimatedNumber value={freelancerProfile.aiAssessmentScore} suffix="/100" />
            ) : (
              <span className="text-base font-semibold text-neutral-500">Not Completed</span>
            )}
          </p>
          {freelancerProfile?.aiAssessmentScore !== null && freelancerProfile?.aiAssessmentScore !== undefined && (
            <div className="mt-2.5">
              <AnimatedProgressBar
                percent={freelancerProfile.aiAssessmentScore}
                heightClass="h-1.5"
                label="AI Assessment Score"
              />
            </div>
          )}
        </StaggerCard>
        <StaggerCard className="p-5 bg-white border border-neutral-200 rounded-xl">
          <p className="text-xs text-neutral-500">Interview Score</p>
          {(() => {
            const ivScore =
              freelancerProfile?.interviewScore !== null && freelancerProfile?.interviewScore !== undefined
                ? freelancerProfile.interviewScore
                : freelancerProfile?.interviewAssessment?.score ?? null;
            return (
              <>
                <p className="mt-1 font-mono text-2xl font-bold text-neutral-900 tabular-nums">
                  {ivScore !== null ? (
                    <AnimatedNumber value={ivScore} suffix="/100" />
                  ) : (
                    <span className="text-base font-semibold text-neutral-500">Not Completed</span>
                  )}
                </p>
                {ivScore !== null && (
                  <div className="mt-2.5">
                    <AnimatedProgressBar
                      percent={ivScore}
                      tone="emerald"
                      heightClass="h-1.5"
                      label="Interview Score"
                    />
                  </div>
                )}
              </>
            );
          })()}
        </StaggerCard>
        <StaggerCard className="p-5 bg-white border border-neutral-200 rounded-xl">
          <p className="text-xs text-neutral-500">Submitted Proposals</p>
          <p className="mt-1 font-mono text-2xl font-bold text-neutral-900 tabular-nums">
            <AnimatedNumber value={proposals.length} />
          </p>
        </StaggerCard>
        <StaggerCard className="p-5 bg-white border border-neutral-200 rounded-xl">
          <p className="text-xs text-neutral-500">Completed Projects</p>
          <p className="mt-1 font-mono text-2xl font-bold text-neutral-900 tabular-nums">
            <AnimatedNumber value={freelancerProfile?.completedProjectsCount ?? 0} />
          </p>
        </StaggerCard>
      </StaggerGrid>

      {/* Merit & Profile Readiness Progress Bar */}
      <FadeInView onMount delay={0.12} className="mb-8 p-5 bg-white border border-neutral-200 rounded-xl">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div>
            <p className="text-sm font-semibold text-neutral-900">Profile & Merit Verification Progress</p>
            <p className="text-xs text-neutral-500">
              {completedSignals} of {meritChecks.length} signals completed (email verification, bio, skills, CV, skill test, AI interview)
            </p>
          </div>
          <span className="font-mono text-sm font-bold text-purple-700 tabular-nums">
            <AnimatedNumber value={readinessPercent} suffix="%" />
          </span>
        </div>
        <AnimatedProgressBar
          percent={readinessPercent}
          tone={readinessPercent === 100 ? 'emerald' : 'purple'}
          heightClass="h-2.5"
          label="Profile verification readiness"
        />
      </FadeInView>

      {/* Quick Actions */}
      <StaggerGrid onMount className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {[
          { to: '/profile/edit', title: 'Edit Profile & Upload CV', desc: 'Update skills, education, experience, and resume.' },
          { to: '/portfolio', title: 'Add Portfolio Work', desc: 'Showcase real deliverables, live demos, and repos.' },
          { to: '/assessments', title: 'Take Skill Assessment', desc: `${assessmentHistory.length} completed · Earn verified skill levels.` },
          { to: '/ai-interview', title: 'AI Interview Evaluation', desc: 'Demonstrate technical reasoning to clients.' },
        ].map((card) => (
          <StaggerCard key={card.to} hoverLift>
            <Link
              to={card.to}
              className="block p-5 bg-white border border-neutral-200 rounded-xl hover:border-purple-400 hover:shadow-md transition-all h-full"
            >
              <p className="text-sm font-semibold text-neutral-900">{card.title}</p>
              <p className="text-xs text-neutral-600 mt-1">{card.desc}</p>
            </Link>
          </StaggerCard>
        ))}
      </StaggerGrid>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-neutral-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-bold text-neutral-900">Recommended Open Projects</h2>
            <Link to="/projects" className="text-xs font-semibold text-purple-700 hover:underline">
              Search All →
            </Link>
          </div>
          {loading ? (
            <div className="py-8">
              <Spinner label="Loading matched projects..." />
            </div>
          ) : matchedProjects.length === 0 ? (
            <p className="text-sm text-neutral-600 py-6">No approved projects are open right now.</p>
          ) : (
            <div className="divide-y divide-neutral-100">
              {matchedProjects.slice(0, 4).map((project) => (
                <div key={project.id} className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
                      <span>{project.clientCompany || project.clientName}</span>
                      <span>·</span>
                      <span className="font-mono tabular-nums">
                        ${project.budgetMin.toLocaleString()}–${project.budgetMax.toLocaleString()}
                      </span>
                      {project.skillMatchPercent !== null && project.skillMatchPercent !== undefined && (
                        <>
                          <span>·</span>
                          <span className="font-semibold text-purple-700">
                            {project.skillMatchPercent}% skill match
                          </span>
                        </>
                      )}
                    </div>
                    <Link
                      to={`/projects/${project.id}`}
                      className="font-display text-base font-bold text-neutral-900 hover:text-purple-700 transition-colors mt-1 block"
                    >
                      {project.title}
                    </Link>
                    <p className="text-xs text-neutral-600 mt-1">
                      Skills: {project.requiredSkills.join(' · ')}
                    </p>
                    {project.skillMatchPercent !== null && project.skillMatchPercent !== undefined && (
                      <div className="mt-2 max-w-xs">
                        <AnimatedProgressBar
                          percent={project.skillMatchPercent}
                          heightClass="h-1.5"
                          label={`${project.title} skill match`}
                        />
                      </div>
                    )}
                  </div>
                  <Link
                    to={`/projects/${project.id}/propose`}
                    className="fh-btn px-3.5 py-2 text-xs font-semibold text-purple-700 border border-purple-300 rounded-lg hover:bg-purple-50 whitespace-nowrap shrink-0 self-start sm:self-center"
                  >
                    Submit Proposal
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="bg-white border border-neutral-200 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-bold text-neutral-900">Awarded & Active</h2>
              <Link to="/my-projects" className="text-xs font-semibold text-purple-700 hover:underline">
                View All →
              </Link>
            </div>
            {awardedProjects.length === 0 ? (
              <p className="text-sm text-neutral-600">
                No awarded projects yet. Submit proposals on open briefs to start building verified history.
              </p>
            ) : (
              <ul className="space-y-3">
                {awardedProjects.map((p) => (
                  <li key={p.id} className="pb-3 border-b border-neutral-100 last:border-b-0 last:pb-0">
                    <Link to={`/projects/${p.id}`} className="text-sm font-semibold text-neutral-900 hover:text-purple-700 transition-colors">
                      {p.title}
                    </Link>
                    <p className="text-xs text-neutral-500 mt-0.5 capitalize">Status: {p.status}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="bg-white border border-neutral-200 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-bold text-neutral-900">Recent Notifications</h2>
              <Link to="/notifications" className="text-xs font-semibold text-purple-700 hover:underline">
                All Alerts →
              </Link>
            </div>
            {notifications.length === 0 ? (
              <p className="text-sm text-neutral-600">No new notifications.</p>
            ) : (
              <ul className="space-y-3">
                {notifications.map((n, idx) => (
                  <li
                    key={n.id}
                    className="text-xs pb-3 border-b border-neutral-100 last:border-b-0 last:pb-0 fh-animate-fade-up"
                    style={{ '--fh-delay': `${idx * 50}ms` } as React.CSSProperties}
                  >
                    <p className="font-semibold text-neutral-900">{n.title}</p>
                    <p className="text-neutral-600 mt-0.5">{n.message}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </WorkspaceLayout>
  );
}
