import React, { useEffect, useState } from 'react';
import { PublicLayout, WorkspaceLayout } from '../components/Layout';
import { FormField, inputClassName, selectClassName, textareaClassName } from '../components/FormField';
import { PasswordInput } from '../components/PasswordInput';
import { Spinner } from '../components/LoadingState';
import { AnimatedNumber } from '../components/AnimatedStat';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import type { Project, Report, AssessmentQuestion, AuditLog, VerificationStatus, User } from '../types';

interface AdminOverview {
  stats: {
    totalUsers: number;
    freelancers: number;
    clients: number;
    pendingProjects: number;
    approvedProjects: number;
    completedProjects: number;
    openReports: number;
    assessmentsTaken: number;
  };
  users: Array<{
    id: string;
    fullName: string;
    email: string;
    accountType: string;
    emailVerified: boolean;
    status: 'active' | 'suspended';
    verificationStatus: VerificationStatus | null;
    aiAssessmentScore: number | null;
    interviewScore: number | null;
    completedProjectsCount: number | null;
  }>;
  projects: Project[];
  reports: Report[];
  assessments: AssessmentQuestion[];
  auditLogs: AuditLog[];
}

export function AdminDashboardPage() {
  const { user, token, setSession } = useAuth();
  const [adminStatus, setAdminStatus] = useState<{ envConfigured: boolean; claimed: boolean } | null>(null);
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [authError, setAuthError] = useState('');

  const [tab, setTab] = useState<'overview' | 'projects' | 'users' | 'assessments' | 'reports' | 'audit'>('overview');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [actionNotice, setActionNotice] = useState('');

  // New Assessment Question form
  const [qSkill, setQSkill] = useState('React');
  const [qType, setQType] = useState<'mcq' | 'practical' | 'coding' | 'problem_solving'>('mcq');
  const [qDifficulty, setQDifficulty] = useState<'Beginner' | 'Intermediate' | 'Advanced'>('Intermediate');
  const [qPrompt, setQPrompt] = useState('');
  const [qOptionsText, setQOptionsText] = useState('');
  const [qCorrectIdx, setQCorrectIdx] = useState('0');
  const [qRubric, setQRubric] = useState('');

  useEffect(() => {
    apiFetch<{ envConfigured: boolean; claimed: boolean }>('/api/auth/admin-status')
      .then(setAdminStatus)
      .catch(() => {});
  }, []);

  const loadAdminOverview = async (activeToken = token) => {
    if (!activeToken) return;
    const data = await apiFetch<AdminOverview>('/api/admin/overview', { token: activeToken });
    setOverview(data);
  };

  useEffect(() => {
    if (user?.accountType === 'admin' && token) {
      loadAdminOverview(token).catch(() => {});
    }
  }, [user, token]);

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      const res = await apiFetch<{ token: string; user: User }>('/api/auth/admin-claim', {
        method: 'POST',
        body: { passcode, confirmPasscode },
      });
      await setSession(res.token, res.user);
      setPasscode('');
      setConfirmPasscode('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to initialize admin passcode.');
    }
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      const res = await apiFetch<{ token: string; user: User }>('/api/auth/admin-login', {
        method: 'POST',
        body: { passcode },
      });
      await setSession(res.token, res.user);
      setPasscode('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Invalid admin passcode.');
    }
  };

  if (user?.accountType !== 'admin') {
    const needsFirstRunClaim = adminStatus && !adminStatus.envConfigured && !adminStatus.claimed;
    return (
      <PublicLayout>
        <div className="max-w-md mx-auto px-6 py-16">
          <div className="p-8 bg-white border border-neutral-200 rounded-xl fh-animate-fade-up">
            <p className="text-xs font-semibold text-purple-700 mb-1">Admin Governance</p>
            <h1 className="font-display text-2xl font-bold text-neutral-900">
              {needsFirstRunClaim ? 'Initialize Admin Access' : 'Admin Dashboard Sign-In'}
            </h1>
            <p className="mt-2 text-xs text-neutral-600 leading-relaxed">
              {needsFirstRunClaim
                ? 'Choose an administrator passcode (minimum 8 characters) to initialize platform administration. First-run setup locks immediately after claiming.'
                : 'Enter the administrator passcode to manage project approvals, verifications, assessments, and audit logs.'}
            </p>

            {authError && (
              <div className="mt-4 p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg fh-animate-fade-in">
                {authError}
              </div>
            )}

            <form
              onSubmit={needsFirstRunClaim ? handleClaimAdmin : handleAdminLogin}
              className="mt-6 space-y-4"
            >
              <FormField label="Admin Passcode" htmlFor="adm-pass" required>
                <PasswordInput
                  id="adm-pass"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Enter administrator passcode"
                  autoComplete="current-password"
                />
              </FormField>

              {needsFirstRunClaim && (
                <FormField label="Confirm Admin Passcode" htmlFor="adm-confirm" required>
                  <PasswordInput
                    id="adm-confirm"
                    value={confirmPasscode}
                    onChange={(e) => setConfirmPasscode(e.target.value)}
                    placeholder="Confirm administrator passcode"
                    autoComplete="new-password"
                  />
                </FormField>
              )}

              <button
                type="submit"
                className="fh-btn w-full h-11 text-sm font-semibold text-white bg-purple-700 rounded-lg hover:bg-purple-800"
              >
                {needsFirstRunClaim ? 'Claim & Open Admin Dashboard' : 'Sign In to Admin Dashboard'}
              </button>
            </form>
          </div>
        </div>
      </PublicLayout>
    );
  }

  const handleProjectDecision = async (
    projectId: string,
    decision: 'approved' | 'rejected' | 'unapproved'
  ) => {
    if (!token) return;
    const reason = decision === 'rejected' ? 'Scope or budget clarity insufficient.' : undefined;
    await apiFetch(`/api/admin/projects/${projectId}/review`, {
      method: 'POST',
      token,
      body: { decision, reason },
    });
    setActionNotice(
      decision === 'unapproved' ? 'Project taken off the marketplace.' : `Project ${decision}.`
    );
    await loadAdminOverview();
  };

  const handleUserStatus = async (userId: string, status: 'active' | 'suspended') => {
    if (!token) return;
    await apiFetch(`/api/admin/users/${userId}/status`, {
      method: 'PATCH',
      token,
      body: { status },
    });
    setActionNotice(`User account updated to ${status}.`);
    await loadAdminOverview();
  };

  const handleVerificationChange = async (userId: string, verificationStatus: VerificationStatus) => {
    if (!token) return;
    await apiFetch(`/api/admin/freelancers/${userId}/verification`, {
      method: 'PATCH',
      token,
      body: { verificationStatus },
    });
    setActionNotice(`Verification updated to ${verificationStatus}.`);
    await loadAdminOverview();
  };

  const handleCreateQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    const options = qType === 'mcq'
      ? qOptionsText.split('\n').map((s) => s.trim()).filter(Boolean)
      : undefined;
    await apiFetch('/api/admin/assessments', {
      method: 'POST',
      token,
      body: {
        skill: qSkill,
        type: qType,
        difficulty: qDifficulty,
        prompt: qPrompt,
        options,
        correctOptionIndex: qType === 'mcq' ? Number(qCorrectIdx) : undefined,
        rubricNotes: qRubric,
      },
    });
    setQPrompt('');
    setQOptionsText('');
    setQRubric('');
    setActionNotice('Assessment question added.');
    await loadAdminOverview();
  };

  const handleDeleteQuestion = async (id: string) => {
    if (!token) return;
    await apiFetch(`/api/admin/assessments/${id}`, { method: 'DELETE', token });
    await loadAdminOverview();
  };

  const handleReportStatus = async (id: string, status: 'open' | 'reviewing' | 'resolved') => {
    if (!token) return;
    await apiFetch(`/api/admin/reports/${id}`, {
      method: 'PATCH',
      token,
      body: { status },
    });
    await loadAdminOverview();
  };

  return (
    <WorkspaceLayout title="Admin Dashboard" breadcrumb="Governance / Platform Control">
      {actionNotice && (
        <div className="mb-5 p-3.5 text-sm text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-xl fh-animate-fade-in">
          {actionNotice}
        </div>
      )}

      {/* Segmented Navigation Tabs */}
      <div className="flex flex-wrap gap-2 mb-6">
        {(
          [
            ['overview', 'Overview & Stats'],
            ['projects', 'Project Approvals'],
            ['users', 'Users & Verification'],
            ['assessments', 'Assessment Questions'],
            ['reports', 'Reports & Support'],
            ['audit', 'Audit Log'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`fh-btn px-4 py-2 text-xs font-semibold rounded-lg border whitespace-nowrap ${
              tab === key
                ? 'bg-purple-700 text-white border-purple-700'
                : 'bg-white text-neutral-700 border-neutral-300 hover:border-purple-400'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {!overview ? (
        <div className="py-10">
          <Spinner label="Loading admin console..." />
        </div>
      ) : (
        <>
          {tab === 'overview' && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-5 bg-white border border-neutral-200 rounded-xl fh-animate-fade-up" style={{ '--fh-delay': '0ms' } as React.CSSProperties}>
                <p className="text-xs text-neutral-500">Total Users</p>
                <p className="font-mono text-2xl font-bold text-neutral-900 tabular-nums mt-1">
                  <AnimatedNumber value={overview.stats.totalUsers} />
                </p>
              </div>
              <div className="p-5 bg-white border border-neutral-200 rounded-xl fh-animate-fade-up" style={{ '--fh-delay': '50ms' } as React.CSSProperties}>
                <p className="text-xs text-neutral-500">Pending Project Approvals</p>
                <p className="font-mono text-2xl font-bold text-amber-700 tabular-nums mt-1">
                  <AnimatedNumber value={overview.stats.pendingProjects} />
                </p>
              </div>
              <div className="p-5 bg-white border border-neutral-200 rounded-xl fh-animate-fade-up" style={{ '--fh-delay': '100ms' } as React.CSSProperties}>
                <p className="text-xs text-neutral-500">Open Support Reports</p>
                <p className="font-mono text-2xl font-bold text-red-700 tabular-nums mt-1">
                  <AnimatedNumber value={overview.stats.openReports} />
                </p>
              </div>
              <div className="p-5 bg-white border border-neutral-200 rounded-xl fh-animate-fade-up" style={{ '--fh-delay': '150ms' } as React.CSSProperties}>
                <p className="text-xs text-neutral-500">Assessments Completed</p>
                <p className="font-mono text-2xl font-bold text-purple-700 tabular-nums mt-1">
                  <AnimatedNumber value={overview.stats.assessmentsTaken} />
                </p>
              </div>
            </div>
          )}

          {tab === 'projects' && (
            <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-4 fh-animate-fade-in">
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="font-display text-lg font-bold text-neutral-900">Project Moderation Queue</h2>
                <span className="text-xs text-neutral-500">
                  {overview.stats.pendingProjects} awaiting review
                </span>
              </div>
              {overview.projects.length === 0 && (
                <p className="text-sm text-neutral-600 py-6 text-center">
                  No projects have been submitted. Submitted projects appear here for approval.
                </p>
              )}
              {[...overview.projects]
                .sort(
                  (a, b) =>
                    Number(b.status === 'pending_approval') - Number(a.status === 'pending_approval')
                )
                .map((p) => (
                <div key={p.id} className="p-4 border border-neutral-200 rounded-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase text-purple-700">
                      {p.status.replace('_', ' ')} · {p.clientCompany || p.clientName}
                    </p>
                    <p className="font-bold text-neutral-900 mt-0.5">{p.title}</p>
                    <p className="text-xs text-neutral-600 mt-1">{p.description}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {p.status === 'pending_approval' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleProjectDecision(p.id, 'approved')}
                          className="fh-btn px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleProjectDecision(p.id, 'rejected')}
                          className="fh-btn px-3.5 py-2 text-xs font-semibold text-red-700 border border-red-200 rounded-lg hover:bg-red-50"
                        >
                          Reject
                        </button>
                      </>
                    ) : p.status === 'approved' ? (
                      <>
                        <span className="text-xs font-semibold text-neutral-500 whitespace-nowrap">
                          Live on marketplace
                        </span>
                        <button
                          type="button"
                          onClick={() => handleProjectDecision(p.id, 'unapproved')}
                          className="fh-btn px-3.5 py-2 text-xs font-semibold text-amber-800 border border-amber-300 rounded-lg hover:bg-amber-50"
                        >
                          Unapprove
                        </button>
                      </>
                    ) : p.status === 'rejected' ? (
                      <>
                        <span className="text-xs font-semibold text-neutral-500 whitespace-nowrap">
                          Decision recorded
                        </span>
                        <button
                          type="button"
                          onClick={() => handleProjectDecision(p.id, 'approved')}
                          className="fh-btn px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800"
                        >
                          Approve
                        </button>
                      </>
                    ) : (
                      <span className="text-xs font-semibold text-neutral-500">
                        Decision recorded
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'users' && (
            <div className="bg-white border border-neutral-200 rounded-xl p-6 overflow-x-auto fh-animate-fade-in">
              <h2 className="font-display text-lg font-bold text-neutral-900 mb-4">Users & Freelancer Verification</h2>
              {overview.users.length === 0 ? (
                <p className="text-sm text-neutral-600 py-6 text-center">
                  No registered users yet. New signups appear here automatically.
                </p>
              ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-neutral-200 text-neutral-500">
                    <th className="py-2.5 pr-4">Name & Email</th>
                    <th className="py-2.5 pr-4">Role</th>
                    <th className="py-2.5 pr-4">Account Status</th>
                    <th className="py-2.5 pr-4">Email</th>
                    <th className="py-2.5 pr-4">Verification Label</th>
                    <th className="py-2.5 text-right">Moderation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {overview.users.map((u) => (
                    <tr key={u.id} className="hover:bg-neutral-50 transition-colors">
                      <td className="py-3 pr-4">
                        <p className="font-semibold text-neutral-900">{u.fullName}</p>
                        <p className="text-neutral-500">{u.email}</p>
                      </td>
                      <td className="py-3 pr-4">{u.accountType === 'admin' ? 'Admin' : u.accountType === 'freelancer' ? 'Freelancer' : 'Client'}</td>
                      <td className="py-3 pr-4 font-semibold uppercase">{u.status}</td>
                      <td className="py-3 pr-4">
                        <span
                          className={`font-semibold ${u.emailVerified ? 'text-emerald-700' : 'text-amber-700'}`}
                        >
                          {u.emailVerified ? 'Verified' : 'Pending'}
                        </span>
                      </td>
                      <td className="py-3 pr-4">
                        {u.accountType === 'freelancer' ? (
                          <select
                            aria-label={`Verification for ${u.fullName}`}
                            value={u.verificationStatus || 'Not Verified'}
                            onChange={(e) => handleVerificationChange(u.id, e.target.value as VerificationStatus)}
                            className="h-9 px-2.5 border border-neutral-300 rounded-lg bg-white text-xs"
                          >
                            <option value="Not Verified">Not Verified</option>
                            <option value="AI Assessed">AI Assessed</option>
                            <option value="Evidence Checked">Evidence Checked</option>
                            <option value="Human Reviewed">Human Reviewed</option>
                          </select>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleUserStatus(u.id, u.status === 'active' ? 'suspended' : 'active')}
                          className="fh-btn px-3 py-1.5 border border-neutral-300 rounded-lg font-semibold hover:bg-neutral-50"
                        >
                          {u.status === 'active' ? 'Suspend' : 'Reactivate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              )}
            </div>
          )}

          {tab === 'assessments' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 fh-animate-fade-in">
              <form onSubmit={handleCreateQuestion} className="lg:col-span-5 p-6 bg-white border border-neutral-200 rounded-xl space-y-4 h-fit">
                <h2 className="font-display text-lg font-bold text-neutral-900">Add Assessment Question</h2>
                <FormField label="Skill Track" htmlFor="aq-skill" required>
                  <input id="aq-skill" type="text" value={qSkill} onChange={(e) => setQSkill(e.target.value)} className={inputClassName} />
                </FormField>
                <div className="grid grid-cols-2 gap-3">
                  <FormField label="Question Type" htmlFor="aq-type" required>
                    <select id="aq-type" value={qType} onChange={(e) => setQType(e.target.value as typeof qType)} className={selectClassName}>
                      <option value="mcq">Multiple Choice</option>
                      <option value="practical">Practical Task</option>
                      <option value="coding">Coding Challenge</option>
                      <option value="problem_solving">Problem Solving</option>
                    </select>
                  </FormField>
                  <FormField label="Difficulty" htmlFor="aq-diff" required>
                    <select id="aq-diff" value={qDifficulty} onChange={(e) => setQDifficulty(e.target.value as typeof qDifficulty)} className={selectClassName}>
                      <option value="Beginner">Beginner</option>
                      <option value="Intermediate">Intermediate</option>
                      <option value="Advanced">Advanced</option>
                    </select>
                  </FormField>
                </div>
                <FormField label="Question Prompt" htmlFor="aq-prompt" required>
                  <textarea id="aq-prompt" rows={3} value={qPrompt} onChange={(e) => setQPrompt(e.target.value)} className={textareaClassName} />
                </FormField>
                {qType === 'mcq' && (
                  <>
                    <FormField label="Answer Options (one per line)" htmlFor="aq-opts" required>
                      <textarea id="aq-opts" rows={3} value={qOptionsText} onChange={(e) => setQOptionsText(e.target.value)} className={textareaClassName} />
                    </FormField>
                    <FormField label="Correct Option Index (0-based)" htmlFor="aq-idx" required>
                      <input id="aq-idx" type="number" min={0} value={qCorrectIdx} onChange={(e) => setQCorrectIdx(e.target.value)} className={inputClassName} />
                    </FormField>
                  </>
                )}
                <FormField label="Grading Rubric Notes" htmlFor="aq-rubric" required>
                  <input id="aq-rubric" type="text" value={qRubric} onChange={(e) => setQRubric(e.target.value)} className={inputClassName} />
                </FormField>
                <button type="submit" className="fh-btn w-full h-11 text-sm font-semibold text-white bg-purple-700 rounded-lg hover:bg-purple-800">
                  Save Assessment Question
                </button>
              </form>

              <div className="lg:col-span-7 bg-white border border-neutral-200 rounded-xl p-6 space-y-3">
                <h2 className="font-display text-lg font-bold text-neutral-900">Question Bank ({overview.assessments.length})</h2>
                {overview.assessments.length === 0 && (
                  <p className="text-sm text-neutral-600 py-6 text-center">
                    No assessment questions yet. Add the first one to enable skill tests.
                  </p>
                )}
                {overview.assessments.map((q) => (
                  <div key={q.id} className="p-4 border border-neutral-200 rounded-lg flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold text-purple-700">{q.skill} · {q.type} · {q.difficulty}</p>
                      <p className="text-sm text-neutral-900 mt-1">{q.prompt}</p>
                    </div>
                    <button type="button" onClick={() => handleDeleteQuestion(q.id)} className="text-xs font-semibold text-red-700 hover:underline shrink-0">
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'reports' && (
            <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-4 fh-animate-fade-in">
              <h2 className="font-display text-lg font-bold text-neutral-900">Reports & Support Queue</h2>
              {overview.reports.length === 0 && (
                <p className="text-sm text-neutral-600 py-6 text-center">
                  No reports filed. User reports and support requests appear here.
                </p>
              )}
              {overview.reports.map((r) => (
                <div key={r.id} className="p-4 border border-neutral-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase text-purple-700">
                      {r.targetType} · Status: {r.status}
                    </p>
                    <p className="text-sm font-bold text-neutral-900 mt-0.5">{r.subject}</p>
                    <p className="text-xs text-neutral-600 mt-1">{r.details}</p>
                    <p className="text-[11px] text-neutral-500 mt-1">From: {r.reporterName} ({r.reporterEmail})</p>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleReportStatus(r.id, 'reviewing')}
                      className="fh-btn px-3 py-1.5 text-xs font-semibold border border-neutral-300 rounded-lg hover:bg-neutral-50"
                    >
                      Reviewing
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReportStatus(r.id, 'resolved')}
                      className="fh-btn px-3 py-1.5 text-xs font-semibold text-white bg-purple-700 rounded-lg hover:bg-purple-800"
                    >
                      Resolve
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'audit' && (
            <div className="bg-white border border-neutral-200 rounded-xl p-6 overflow-x-auto fh-animate-fade-in">
              <h2 className="font-display text-lg font-bold text-neutral-900 mb-4">Platform Audit Log</h2>
              {overview.auditLogs.length === 0 ? (
                <p className="text-sm text-neutral-600 py-6 text-center">
                  No activity recorded yet. Admin actions are logged here.
                </p>
              ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-neutral-200 text-neutral-500">
                    <th className="py-2 pr-4">Timestamp</th>
                    <th className="py-2 pr-4">Actor</th>
                    <th className="py-2 pr-4">Action</th>
                    <th className="py-2">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {overview.auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-2.5 pr-4 font-mono text-neutral-500 tabular-nums whitespace-nowrap">
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                      <td className="py-2.5 pr-4">{log.actorEmail}</td>
                      <td className="py-2.5 pr-4 font-mono font-semibold text-purple-700">{log.action}</td>
                      <td className="py-2.5 text-neutral-700">{log.details}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              )}
            </div>
          )}
        </>
      )}
    </WorkspaceLayout>
  );
}
