import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { WorkspaceLayout } from '../components/Layout';
import { FormField, inputClassName, textareaClassName } from '../components/FormField';
import { AnimatedNumber } from '../components/AnimatedStat';
import { SkeletonRows } from '../components/LoadingState';
import { StaggerGrid, StaggerCard, AnimatedProgressBar } from '../components/MotionPrimitives';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import type { Project, Skill } from '../types';

export function ClientDashboard() {
  const { user, token, clientProfile } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateForm, setShowCreateForm] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [budgetMin, setBudgetMin] = useState('1000');
  const [budgetMax, setBudgetMax] = useState('2500');
  const [deadline, setDeadline] = useState('2026-12-30');
  const [deliverablesText, setDeliverablesText] = useState('');
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadMyProjects = async () => {
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const data = await apiFetch<{ projects: Project[] }>('/api/projects/mine', { token });
      setProjects(data.projects);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    loadMyProjects().catch(() => {});
    apiFetch<{ skills: Skill[] }>('/api/skills')
      .then((d) => setSkills(d.skills))
      .catch(() => {});
  }, [token]);

  const toggleSkill = (name: string) => {
    setSelectedSkills((prev) =>
      prev.includes(name) ? prev.filter((s) => s !== name) : [...prev, name]
    );
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');
    setSubmitting(true);
    try {
      const deliverables = deliverablesText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
      const res = await apiFetch<{ message: string }>('/api/projects', {
        method: 'POST',
        token,
        body: {
          title,
          description,
          requiredSkills: selectedSkills,
          budgetMin: Number(budgetMin),
          budgetMax: Number(budgetMax),
          deadline,
          deliverables,
        },
      });
      setFormSuccess(res.message);
      setTitle('');
      setDescription('');
      setSelectedSkills([]);
      setDeliverablesText('');
      setShowCreateForm(false);
      await loadMyProjects();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to create project.');
    } finally {
      setSubmitting(false);
    }
  };

  const totalProposals = projects.reduce((sum, p) => sum + (p.proposals?.length ?? 0), 0);
  const pendingCount = projects.filter((p) => p.status === 'pending_approval').length;
  const completedCount = projects.filter((p) => p.status === 'completed').length;

  return (
    <WorkspaceLayout
      title="Client Dashboard"
      breadcrumb={`Client Workspace / ${clientProfile?.companyName || user?.fullName || 'Client'}`}
      action={
        <button
          type="button"
          onClick={() => setShowCreateForm((v) => !v)}
          className="fh-btn px-4 py-2 text-sm font-semibold text-white bg-purple-700 rounded-lg hover:bg-purple-800 whitespace-nowrap"
        >
          {showCreateForm ? 'Close Project Form' : 'Post New Project'}
        </button>
      }
    >
      <StaggerGrid onMount className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StaggerCard className="p-5 bg-white border border-neutral-200 rounded-xl">
          <p className="text-xs text-neutral-500">Total Posted Projects</p>
          <p className="mt-1 font-mono text-2xl font-bold text-neutral-900 tabular-nums">
            <AnimatedNumber value={projects.length} />
          </p>
        </StaggerCard>
        <StaggerCard className="p-5 bg-white border border-neutral-200 rounded-xl">
          <p className="text-xs text-neutral-500">Pending Admin Approval</p>
          <p className="mt-1 font-mono text-2xl font-bold text-amber-700 tabular-nums">
            <AnimatedNumber value={pendingCount} />
          </p>
        </StaggerCard>
        <StaggerCard className="p-5 bg-white border border-neutral-200 rounded-xl">
          <p className="text-xs text-neutral-500">Incoming Proposals</p>
          <p className="mt-1 font-mono text-2xl font-bold text-neutral-900 tabular-nums">
            <AnimatedNumber value={totalProposals} />
          </p>
        </StaggerCard>
        <StaggerCard className="p-5 bg-white border border-neutral-200 rounded-xl">
          <p className="text-xs text-neutral-500">Completed Contracts</p>
          <p className="mt-1 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
            <AnimatedNumber value={completedCount} />
          </p>
        </StaggerCard>
      </StaggerGrid>

      <AnimatePresence>
        {formSuccess && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22 }}
            className="mb-6 p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-sm text-emerald-900"
          >
            {formSuccess}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showCreateForm && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden mb-8"
          >
            <div className="p-7 bg-white border border-neutral-200 rounded-xl">
              <h2 className="font-display text-xl font-bold text-neutral-900">Create a Project Brief</h2>
              <p className="text-xs text-neutral-600 mt-1">
                All new projects pass through Admin approval before becoming visible to freelancers.
              </p>

              {formError && (
                <div className="mt-4 p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg fh-animate-fade-in">
                  {formError}
                </div>
              )}

          <form onSubmit={handleCreateProject} className="mt-6 space-y-5">
            <FormField label="Project Title" htmlFor="proj-title" required>
              <input
                id="proj-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Customer Order Tracking Dashboard in React & Express"
                className={inputClassName}
              />
            </FormField>

            <FormField label="Project Description" htmlFor="proj-desc" required>
              <textarea
                id="proj-desc"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe goals, technical context, and scope expectations..."
                className={textareaClassName}
              />
            </FormField>

            <div className="flex flex-col gap-2">
              <span className="text-sm font-semibold text-neutral-900">
                Required Skills <span className="text-purple-700">*</span>
              </span>
              <div className="flex flex-wrap gap-2">
                {skills.map((sk) => {
                  const active = selectedSkills.includes(sk.name);
                  return (
                    <button
                      key={sk.id}
                      type="button"
                      onClick={() => toggleSkill(sk.name)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                        active
                          ? 'bg-purple-700 text-white border-purple-700'
                          : 'bg-white text-neutral-700 border-neutral-300 hover:border-purple-400'
                      }`}
                    >
                      {sk.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <FormField label="Minimum Budget (USD)" htmlFor="proj-min" required>
                <input
                  id="proj-min"
                  type="number"
                  min={50}
                  value={budgetMin}
                  onChange={(e) => setBudgetMin(e.target.value)}
                  className={inputClassName}
                />
              </FormField>
              <FormField label="Maximum Budget (USD)" htmlFor="proj-max" required>
                <input
                  id="proj-max"
                  type="number"
                  min={50}
                  value={budgetMax}
                  onChange={(e) => setBudgetMax(e.target.value)}
                  className={inputClassName}
                />
              </FormField>
              <FormField label="Target Deadline" htmlFor="proj-deadline" required>
                <input
                  id="proj-deadline"
                  type="date"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  className={inputClassName}
                />
              </FormField>
            </div>

            <FormField
              label="Key Deliverables (one per line)"
              htmlFor="proj-deliverables"
              hint="Clear deliverables help freelancers submit accurate estimates."
            >
              <textarea
                id="proj-deliverables"
                rows={3}
                value={deliverablesText}
                onChange={(e) => setDeliverablesText(e.target.value)}
                placeholder={'Responsive UI components\nAuthenticated Express REST endpoints\nSetup & test documentation'}
                className={textareaClassName}
              />
            </FormField>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="fh-btn px-4 h-11 text-sm font-medium text-neutral-700 border border-neutral-300 rounded-lg hover:bg-neutral-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="fh-btn px-5 h-11 text-sm font-semibold text-white bg-purple-700 rounded-lg hover:bg-purple-800 disabled:opacity-60"
              >
                {submitting ? 'Submitting...' : 'Submit Project for Approval'}
              </button>
            </div>
          </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Client Projects & Applicant Overview */}
      <div className="bg-white border border-neutral-200 rounded-xl p-6">
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-display text-lg font-bold text-neutral-900">Your Projects & Applicant Pipelines</h2>
          <Link to="/my-projects" className="text-xs font-semibold text-purple-700 hover:underline">
            Full Project Table →
          </Link>
        </div>

        {loading ? (
          <SkeletonRows count={2} />
        ) : projects.length === 0 ? (
          <p className="text-sm text-neutral-600 py-8 text-center">
            You have not posted any projects yet. Click &ldquo;Post New Project&rdquo; above to get started.
          </p>
        ) : (
          <div className="divide-y divide-neutral-200">
            {projects.map((p) => {
              const stagePercent =
                p.status === 'completed'
                  ? 100
                  : p.status === 'awarded'
                    ? 75
                    : p.status === 'approved'
                      ? 50
                      : 25;
              return (
                <div key={p.id} className="py-5 first:pt-0 last:pb-0 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold uppercase tracking-wide text-purple-700">
                        {p.status.replace('_', ' ')}
                      </span>
                      <span className="text-neutral-300">·</span>
                      <span className="font-mono text-neutral-600 tabular-nums">
                        ${p.budgetMin.toLocaleString()}–${p.budgetMax.toLocaleString()}
                      </span>
                      <span className="text-neutral-300">·</span>
                      <span className="text-neutral-600">Due {p.deadline}</span>
                    </div>
                    <Link
                      to={`/projects/${p.id}`}
                      className="font-display text-base font-bold text-neutral-900 hover:text-purple-700 transition-colors mt-1 block"
                    >
                      {p.title}
                    </Link>
                    <div className="mt-2 max-w-xs">
                      <AnimatedProgressBar
                        percent={stagePercent}
                        tone={p.status === 'completed' ? 'emerald' : 'purple'}
                        heightClass="h-1.5"
                        label={`${p.title} lifecycle progress`}
                      />
                    </div>
                    {p.rejectionReason && (
                      <p className="text-xs text-red-700 mt-1.5">Admin feedback: {p.rejectionReason}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono text-xs text-neutral-700 tabular-nums">
                      {p.proposals?.length ?? 0} proposals
                    </span>
                    <Link
                      to={`/projects/${p.id}`}
                      className="fh-btn px-4 py-2 text-xs font-semibold text-neutral-900 border border-neutral-300 rounded-lg hover:border-purple-500 hover:text-purple-700 whitespace-nowrap"
                    >
                      Manage & Compare Applicants
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </WorkspaceLayout>
  );
}
