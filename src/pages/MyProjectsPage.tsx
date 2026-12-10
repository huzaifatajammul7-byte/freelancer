import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { WorkspaceLayout } from '../components/Layout';
import { FormField, inputClassName, textareaClassName } from '../components/FormField';
import { SkeletonRows } from '../components/LoadingState';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import type { Project, Proposal, Skill } from '../types';

export function MyProjectsPage() {
  const { user, token } = useAuth();
  const [clientProjects, setClientProjects] = useState<Project[]>([]);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [awardedProjects, setAwardedProjects] = useState<Project[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [loading, setLoading] = useState(true);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editSkills, setEditSkills] = useState<string[]>([]);
  const [editBudgetMin, setEditBudgetMin] = useState('');
  const [editBudgetMax, setEditBudgetMax] = useState('');
  const [editDeadline, setEditDeadline] = useState('');
  const [editDeliverables, setEditDeliverables] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const loadMine = async () => {
    if (!token) {
      setLoading(false);
      return;
    }
    const d = await apiFetch<{
      projects?: Project[];
      proposals?: Proposal[];
      awardedProjects?: Project[];
    }>('/api/projects/mine', { token });
    if (d.projects) setClientProjects(d.projects);
    if (d.proposals) setProposals(d.proposals);
    if (d.awardedProjects) setAwardedProjects(d.awardedProjects);
    setLoading(false);
  };

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    loadMine().catch(() => setLoading(false));
    apiFetch<{ skills: Skill[] }>('/api/skills')
      .then((d) => setSkills(d.skills))
      .catch(() => {});
  }, [token]);

  const toggleEditSkill = (name: string) => {
    setEditSkills((prev) => (prev.includes(name) ? prev.filter((s) => s !== name) : [...prev, name]));
  };

  const startEdit = (project: Project) => {
    setEditingId(project.id);
    setEditTitle(project.title);
    setEditDescription(project.description);
    setEditSkills(project.requiredSkills);
    setEditBudgetMin(String(project.budgetMin));
    setEditBudgetMax(String(project.budgetMax));
    setEditDeadline(project.deadline.slice(0, 10));
    setEditDeliverables(project.deliverables.join('\n'));
    setNotice('');
    setError('');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setError('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !editingId) return;
    setError('');
    setNotice('');
    setSaving(true);
    try {
      const deliverables = editDeliverables
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
      const res = await apiFetch<{ message: string }>(`/api/projects/${editingId}`, {
        method: 'PATCH',
        token,
        body: {
          title: editTitle,
          description: editDescription,
          requiredSkills: editSkills,
          budgetMin: Number(editBudgetMin),
          budgetMax: Number(editBudgetMax),
          deadline: editDeadline,
          deliverables,
        },
      });
      setNotice(res.message);
      setEditingId(null);
      await loadMine();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update project.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (project: Project) => {
    if (!token) return;
    const ok = window.confirm(
      `Delete "${project.title}"? This removes the project and all proposals on it. This cannot be undone.`
    );
    if (!ok) return;
    setError('');
    setNotice('');
    try {
      await apiFetch(`/api/projects/${project.id}`, { method: 'DELETE', token });
      setNotice('Project deleted.');
      if (editingId === project.id) setEditingId(null);
      await loadMine();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete project.');
    }
  };

  const editable = (project: Project) => project.status !== 'awarded' && project.status !== 'completed';

  return (
    <WorkspaceLayout title="My Projects" breadcrumb="Workspace / My Projects">
      {loading ? (
        <SkeletonRows count={3} />
      ) : user?.accountType === 'client' ? (
        <div className="bg-white border border-neutral-200 rounded-xl p-6 fh-animate-fade-up">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-display text-lg font-bold text-neutral-900">
              Posted Projects ({clientProjects.length})
            </h2>
            <Link
              to="/client/dashboard"
              className="fh-btn px-4 py-2 text-xs font-semibold text-white bg-purple-700 rounded-lg hover:bg-purple-800 whitespace-nowrap"
            >
              Post New Project
            </Link>
          </div>

          {notice && (
            <div className="mb-4 p-3 text-sm text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg fh-animate-fade-in">
              {notice}
            </div>
          )}
          {error && (
            <div className="mb-4 p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg fh-animate-fade-in">
              {error}
            </div>
          )}

          {editingId && (
            <form
              onSubmit={handleSave}
              className="mb-6 p-5 border border-purple-200 bg-purple-50/40 rounded-xl space-y-4 fh-animate-fade-in"
            >
              <h3 className="font-display text-base font-bold text-neutral-900">Edit Project</h3>
              <p className="text-xs text-neutral-600">
                Saved changes send the project back to admin approval before it goes live again.
              </p>

              <FormField label="Project Title" htmlFor="edit-title" required>
                <input
                  id="edit-title"
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className={inputClassName}
                />
              </FormField>

              <FormField label="Project Description" htmlFor="edit-desc" required>
                <textarea
                  id="edit-desc"
                  rows={4}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className={textareaClassName}
                />
              </FormField>

              <div className="flex flex-col gap-2">
                <span className="text-sm font-semibold text-neutral-900">
                  Required Skills <span className="text-purple-700">*</span>
                </span>
                <div className="flex flex-wrap gap-2">
                  {skills.map((sk) => {
                    const active = editSkills.includes(sk.name);
                    return (
                      <button
                        key={sk.id}
                        type="button"
                        onClick={() => toggleEditSkill(sk.name)}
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
                <FormField label="Minimum Budget (USD)" htmlFor="edit-min" required>
                  <input
                    id="edit-min"
                    type="number"
                    min={50}
                    value={editBudgetMin}
                    onChange={(e) => setEditBudgetMin(e.target.value)}
                    className={inputClassName}
                  />
                </FormField>
                <FormField label="Maximum Budget (USD)" htmlFor="edit-max" required>
                  <input
                    id="edit-max"
                    type="number"
                    min={50}
                    value={editBudgetMax}
                    onChange={(e) => setEditBudgetMax(e.target.value)}
                    className={inputClassName}
                  />
                </FormField>
                <FormField label="Target Deadline" htmlFor="edit-deadline" required>
                  <input
                    id="edit-deadline"
                    type="date"
                    value={editDeadline}
                    onChange={(e) => setEditDeadline(e.target.value)}
                    className={inputClassName}
                  />
                </FormField>
              </div>

              <FormField label="Key Deliverables (one per line)" htmlFor="edit-deliverables">
                <textarea
                  id="edit-deliverables"
                  rows={3}
                  value={editDeliverables}
                  onChange={(e) => setEditDeliverables(e.target.value)}
                  className={textareaClassName}
                />
              </FormField>

              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="fh-btn px-4 py-2 text-xs font-semibold text-white bg-purple-700 rounded-lg hover:bg-purple-800 disabled:opacity-60"
                >
                  {saving ? 'Saving…' : 'Save & Resubmit'}
                </button>
                <button
                  type="button"
                  onClick={cancelEdit}
                  className="fh-btn px-4 py-2 text-xs font-semibold text-neutral-700 border border-neutral-300 rounded-lg hover:bg-white"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {clientProjects.length === 0 ? (
            <p className="text-sm text-neutral-600 py-6">No projects posted yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-neutral-200 text-xs text-neutral-500">
                    <th className="py-3 pr-4 font-semibold">Project Title</th>
                    <th className="py-3 pr-4 font-semibold">Status</th>
                    <th className="py-3 pr-4 font-semibold">Budget</th>
                    <th className="py-3 pr-4 font-semibold">Proposals</th>
                    <th className="py-3 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {clientProjects.map((p) => (
                    <tr key={p.id} className="hover:bg-neutral-50 transition-colors">
                      <td className="py-3.5 pr-4 font-semibold text-neutral-900">{p.title}</td>
                      <td className="py-3.5 pr-4 text-xs font-semibold uppercase text-purple-700">
                        {p.status.replace('_', ' ')}
                      </td>
                      <td className="py-3.5 pr-4 font-mono text-xs tabular-nums">
                        ${p.budgetMin.toLocaleString()}–${p.budgetMax.toLocaleString()}
                      </td>
                      <td className="py-3.5 pr-4 font-mono text-xs tabular-nums">
                        {p.proposals?.length ?? 0}
                      </td>
                      <td className="py-3.5 text-right">
                        <div className="flex items-center justify-end gap-3 flex-wrap">
                          <Link
                            to={`/projects/${p.id}`}
                            className="text-xs font-semibold text-purple-700 hover:underline whitespace-nowrap"
                          >
                            Open Project →
                          </Link>
                          {editable(p) ? (
                            <>
                              <button
                                type="button"
                                onClick={() => startEdit(p)}
                                className="text-xs font-semibold text-neutral-700 hover:underline whitespace-nowrap"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(p)}
                                className="text-xs font-semibold text-red-700 hover:underline whitespace-nowrap"
                              >
                                Delete
                              </button>
                            </>
                          ) : (
                            <span className="text-xs text-neutral-400 whitespace-nowrap">Locked</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-8 fh-animate-fade-up">
          <div className="bg-white border border-neutral-200 rounded-xl p-6">
            <h2 className="font-display text-lg font-bold text-neutral-900 mb-4">
              Awarded & Completed Contracts ({awardedProjects.length})
            </h2>
            {awardedProjects.length === 0 ? (
              <p className="text-sm text-neutral-600">No awarded contracts yet.</p>
            ) : (
              <div className="divide-y divide-neutral-100">
                {awardedProjects.map((p) => (
                  <div key={p.id} className="py-4 flex items-center justify-between gap-4">
                    <div>
                      <Link to={`/projects/${p.id}`} className="font-semibold text-neutral-900 hover:text-purple-700">
                        {p.title}
                      </Link>
                      <p className="text-xs text-neutral-500 mt-0.5">
                        {p.clientCompany || p.clientName} · Due {p.deadline}
                      </p>
                    </div>
                    <span className="text-xs font-semibold uppercase text-emerald-700">{p.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-neutral-200 rounded-xl p-6">
            <h2 className="font-display text-lg font-bold text-neutral-900 mb-4">
              Submitted Proposals ({proposals.length})
            </h2>
            {proposals.length === 0 ? (
              <p className="text-sm text-neutral-600">
                You have not submitted any proposals yet.{' '}
                <Link to="/projects" className="font-semibold text-purple-700 hover:underline">
                  Browse Open Projects
                </Link>
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-neutral-200 text-xs text-neutral-500">
                      <th className="py-3 pr-4 font-semibold">Project</th>
                      <th className="py-3 pr-4 font-semibold">Your Bid</th>
                      <th className="py-3 pr-4 font-semibold">Timeline</th>
                      <th className="py-3 pr-4 font-semibold">Proposal Status</th>
                      <th className="py-3 font-semibold text-right">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {proposals.map((pr) => (
                      <tr key={pr.id} className="hover:bg-neutral-50 transition-colors">
                        <td className="py-3.5 pr-4 font-semibold text-neutral-900">
                          {pr.project?.title || pr.projectId}
                        </td>
                        <td className="py-3.5 pr-4 font-mono text-xs tabular-nums">
                          ${pr.proposedBudget.toLocaleString()}
                        </td>
                        <td className="py-3.5 pr-4 font-mono text-xs tabular-nums">{pr.estimatedDays} days</td>
                        <td className="py-3.5 pr-4 text-xs font-semibold uppercase text-purple-700">
                          {pr.status}
                        </td>
                        <td className="py-3.5 text-right">
                          <Link to={`/projects/${pr.projectId}`} className="text-xs font-semibold text-purple-700 hover:underline">
                            View →
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </WorkspaceLayout>
  );
}
