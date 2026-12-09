import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { WorkspaceLayout } from '../components/Layout';
import { SkeletonRows } from '../components/LoadingState';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import type { Project, Proposal } from '../types';

export function MyProjectsPage() {
  const { user, token } = useAuth();
  const [clientProjects, setClientProjects] = useState<Project[]>([]);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [awardedProjects, setAwardedProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    apiFetch<{
      projects?: Project[];
      proposals?: Proposal[];
      awardedProjects?: Project[];
    }>('/api/projects/mine', { token })
      .then((d) => {
        if (d.projects) setClientProjects(d.projects);
        if (d.proposals) setProposals(d.proposals);
        if (d.awardedProjects) setAwardedProjects(d.awardedProjects);
      })
      .finally(() => setLoading(false));
  }, [token]);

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
                        <Link
                          to={`/projects/${p.id}`}
                          className="text-xs font-semibold text-purple-700 hover:underline whitespace-nowrap"
                        >
                          Open Project →
                        </Link>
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
