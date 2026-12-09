import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { PublicLayout } from '../components/Layout';
import { FormField, inputClassName, textareaClassName } from '../components/FormField';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import type { Project } from '../types';

export function SubmitProposalPage() {
  const { id } = useParams<{ id: string }>();
  const { user, token } = useAuth();
  const navigate = useNavigate();

  const [project, setProject] = useState<Project | null>(null);
  const [coverLetter, setCoverLetter] = useState('');
  const [proposedBudget, setProposedBudget] = useState('');
  const [estimatedDays, setEstimatedDays] = useState('14');
  const [portfolioHighlight, setPortfolioHighlight] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!id) return;
    apiFetch<{ project: Project }>(`/api/projects/${id}`, { token })
      .then((d) => {
        setProject(d.project);
        setProposedBudget(String(d.project.budgetMin));
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Project unavailable.'));
  }, [id, token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !project) return;
    setError('');
    setSubmitting(true);
    try {
      await apiFetch(`/api/projects/${project.id}/proposals`, {
        method: 'POST',
        token,
        body: {
          coverLetter,
          proposedBudget: Number(proposedBudget),
          estimatedDays: Number(estimatedDays),
          portfolioHighlight,
        },
      });
      navigate(`/projects/${project.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit proposal.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <div className="max-w-2xl mx-auto px-6 py-12">
        <Link to={id ? `/projects/${id}` : '/projects'} className="text-xs font-semibold text-purple-700 hover:underline">
          ← Back to Project Details
        </Link>

        <div className="mt-4 p-8 bg-white border border-neutral-200 rounded-xl fh-animate-fade-up">
          <h1 className="font-display text-2xl font-bold text-neutral-900">Submit Proposal</h1>
          {project && (
            <p className="mt-1 text-sm text-neutral-600">
              Applying for <span className="font-semibold text-neutral-900">{project.title}</span> · Client range{' '}
              <span className="font-mono tabular-nums">
                ${project.budgetMin.toLocaleString()}–${project.budgetMax.toLocaleString()}
              </span>
            </p>
          )}

          {!user || user.accountType !== 'freelancer' ? (
            <div className="mt-6 p-4 bg-purple-50 border border-purple-200 rounded-lg text-sm text-purple-900">
              Please sign in with a Freelancer account to submit proposals.{' '}
              <Link to="/login" className="font-semibold underline">
                Log In
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-5">
              {error && (
                <div className="p-3.5 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg fh-animate-fade-in">
                  {error}
                </div>
              )}

              <FormField
                label="Cover Letter & Technical Approach"
                htmlFor="prop-cover"
                required
                hint="Describe how you will deliver the required scope and reference relevant skills or assessments."
              >
                <textarea
                  id="prop-cover"
                  rows={5}
                  value={coverLetter}
                  onChange={(e) => setCoverLetter(e.target.value)}
                  placeholder="Outline your plan, milestones, and why your verified skills match this project..."
                  className={textareaClassName}
                />
              </FormField>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Proposed Budget (USD)" htmlFor="prop-budget" required>
                  <input
                    id="prop-budget"
                    type="number"
                    min={50}
                    value={proposedBudget}
                    onChange={(e) => setProposedBudget(e.target.value)}
                    className={inputClassName}
                  />
                </FormField>
                <FormField label="Estimated Delivery (Days)" htmlFor="prop-days" required>
                  <input
                    id="prop-days"
                    type="number"
                    min={1}
                    max={365}
                    value={estimatedDays}
                    onChange={(e) => setEstimatedDays(e.target.value)}
                    className={inputClassName}
                  />
                </FormField>
              </div>

              <FormField label="Relevant Portfolio Sample Title" htmlFor="prop-highlight">
                <input
                  id="prop-highlight"
                  type="text"
                  value={portfolioHighlight}
                  onChange={(e) => setPortfolioHighlight(e.target.value)}
                  placeholder="e.g., Treasury Analytics & Settlement Portal"
                  className={inputClassName}
                />
              </FormField>

              <button
                type="submit"
                disabled={submitting}
                className="fh-btn w-full h-11 text-sm font-semibold text-white bg-purple-700 rounded-lg hover:bg-purple-800 disabled:opacity-60"
              >
                {submitting ? 'Submitting Proposal...' : 'Submit Proposal'}
              </button>
            </form>
          )}
        </div>
      </div>
    </PublicLayout>
  );
}
