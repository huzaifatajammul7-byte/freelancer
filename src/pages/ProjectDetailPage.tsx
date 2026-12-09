import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { PublicLayout } from '../components/Layout';
import { VerificationLabel } from '../components/VerificationLabel';
import { FormField, selectClassName, textareaClassName } from '../components/FormField';
import { Spinner } from '../components/LoadingState';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import type { Project, Proposal, Review } from '../types';

export function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user, token } = useAuth();

  const [project, setProject] = useState<Project | null>(null);
  const [proposalCount, setProposalCount] = useState(0);
  const [myProposal, setMyProposal] = useState<Proposal | null>(null);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [review, setReview] = useState<Review | null>(null);
  const [isOwner, setIsOwner] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionNotice, setActionNotice] = useState('');

  const [rating, setRating] = useState('5');
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadProject = async () => {
    if (!id) return;
    setLoading(true);
    try {
      const data = await apiFetch<{
        project: Project;
        proposalCount: number;
        myProposal: Proposal | null;
        proposals: Proposal[];
        review: Review | null;
        isOwner: boolean;
      }>(`/api/projects/${id}`, { token });
      setProject(data.project);
      setProposalCount(data.proposalCount);
      setMyProposal(data.myProposal);
      setProposals(data.proposals);
      setReview(data.review);
      setIsOwner(data.isOwner);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load project.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProject().catch(() => {});
  }, [id, token]);

  const handleProposalStatus = async (proposalId: string, status: 'shortlisted' | 'rejected') => {
    if (!token) return;
    await apiFetch(`/api/proposals/${proposalId}/status`, {
      method: 'PATCH',
      token,
      body: { status },
    });
    setActionNotice(`Proposal marked as ${status}.`);
    await loadProject();
  };

  const handleAward = async (proposalId: string) => {
    if (!token || !project) return;
    const res = await apiFetch<{ message: string }>(`/api/projects/${project.id}/award`, {
      method: 'POST',
      token,
      body: { proposalId },
    });
    setActionNotice(res.message);
    await loadProject();
  };

  const handleMarkComplete = async () => {
    if (!token || !project) return;
    const res = await apiFetch<{ message: string }>(`/api/projects/${project.id}/complete`, {
      method: 'POST',
      token,
    });
    setActionNotice(res.message);
    await loadProject();
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !project) return;
    setSubmittingReview(true);
    try {
      const res = await apiFetch<{ message: string }>(`/api/projects/${project.id}/review`, {
        method: 'POST',
        token,
        body: { rating: Number(rating), comment },
      });
      setActionNotice(res.message);
      await loadProject();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit review.');
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <PublicLayout>
      <div className="max-w-6xl mx-auto px-6 py-12">
        {loading ? (
          <div className="py-10">
            <Spinner label="Loading project details..." />
          </div>
        ) : error || !project ? (
          <div className="p-8 bg-white border border-neutral-200 rounded-xl text-center fh-animate-fade-in">
            <p className="text-sm text-red-700">{error || 'Project not found.'}</p>
            <Link to="/projects" className="mt-4 inline-block text-sm font-semibold text-purple-700 hover:underline">
              Back to Projects
            </Link>
          </div>
        ) : (
          <div className="space-y-8 fh-animate-fade-up">
            {actionNotice && (
              <div className="p-4 text-sm text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-xl fh-animate-fade-in">
                {actionNotice}
              </div>
            )}

            {/* Project Header */}
            <div className="p-8 bg-white border border-neutral-200 rounded-xl flex flex-col md:flex-row md:items-start justify-between gap-6">
              <div className="space-y-3 max-w-3xl">
                <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
                  <span className="font-semibold text-purple-700 uppercase">
                    {project.status.replace('_', ' ')}
                  </span>
                  <span>·</span>
                  <span>{project.clientCompany || project.clientName}</span>
                  <span>·</span>
                  <span>Deadline: {project.deadline}</span>
                  <span>·</span>
                  <span className="font-mono tabular-nums">{proposalCount} proposals</span>
                </div>
                <h1 className="font-display text-3xl font-bold text-neutral-900">{project.title}</h1>
                <p className="text-sm text-neutral-700 leading-relaxed whitespace-pre-line">{project.description}</p>
              </div>

              <div className="p-5 bg-neutral-50 border border-neutral-200 rounded-xl shrink-0 min-w-[230px] space-y-4">
                <div>
                  <p className="text-xs text-neutral-500">Budget Range</p>
                  <p className="font-mono text-xl font-bold text-neutral-900 tabular-nums">
                    ${project.budgetMin.toLocaleString()} – ${project.budgetMax.toLocaleString()}
                  </p>
                </div>

                {user?.accountType === 'freelancer' && project.status === 'approved' && (
                  myProposal ? (
                    <div className="text-xs p-3 bg-purple-50 border border-purple-200 rounded-lg text-purple-900">
                      Proposal submitted (${myProposal.proposedBudget}) · Status:{' '}
                      <span className="font-semibold capitalize">{myProposal.status}</span>
                    </div>
                  ) : (
                    <Link
                      to={`/projects/${project.id}/propose`}
                      className="fh-btn block w-full text-center px-4 py-2.5 text-sm font-semibold text-white bg-purple-700 rounded-lg hover:bg-purple-800"
                    >
                      Submit Proposal
                    </Link>
                  )
                )}

                {!user && project.status === 'approved' && (
                  <Link
                    to="/login"
                    className="fh-btn block w-full text-center px-4 py-2.5 text-sm font-semibold text-white bg-purple-700 rounded-lg hover:bg-purple-800"
                  >
                    Log In to Propose
                  </Link>
                )}

                {isOwner && project.status === 'awarded' && (
                  <button
                    type="button"
                    onClick={handleMarkComplete}
                    className="fh-btn w-full px-4 py-2.5 text-sm font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800"
                  >
                    Mark Project Completed
                  </button>
                )}
              </div>
            </div>

            {/* Deliverables & Skills */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="p-6 bg-white border border-neutral-200 rounded-xl">
                <h2 className="font-display text-lg font-bold text-neutral-900 mb-3">Expected Deliverables</h2>
                <ul className="list-disc pl-5 space-y-1.5 text-sm text-neutral-700">
                  {project.deliverables.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              </div>
              <div className="p-6 bg-white border border-neutral-200 rounded-xl">
                <h2 className="font-display text-lg font-bold text-neutral-900 mb-3">Required Skills</h2>
                <div className="flex flex-wrap gap-2">
                  {project.requiredSkills.map((sk) => (
                    <span
                      key={sk}
                      className="fh-skill-tag px-3 py-1 text-xs font-medium text-neutral-800 bg-neutral-100 border border-neutral-200 rounded-md"
                    >
                      {sk}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Client Applicant Comparison Table */}
            {isOwner && (
              <div className="p-7 bg-white border border-neutral-200 rounded-xl space-y-5">
                <div>
                  <h2 className="font-display text-xl font-bold text-neutral-900">
                    Applicant Comparison & Proposal Review ({proposals.length})
                  </h2>
                  <p className="text-xs text-neutral-600 mt-1">
                    Compare applicants side-by-side by AI assessment scores, verification labels, portfolio samples, and proposed pricing.
                  </p>
                </div>

                {proposals.length === 0 ? (
                  <p className="text-sm text-neutral-600 py-4">No freelancer proposals submitted yet.</p>
                ) : (
                  <div className="space-y-4">
                    {proposals.map((pr) => (
                      <div key={pr.id} className="fh-card-hover p-5 border border-neutral-200 rounded-xl space-y-4 bg-white">
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                          <div>
                            <div className="flex flex-wrap items-center gap-3">
                              <Link
                                to={`/freelancers/${pr.freelancerId}`}
                                className="font-display text-lg font-bold text-purple-700 hover:underline"
                              >
                                {pr.freelancerName}
                              </Link>
                              {pr.freelancerProfile && (
                                <VerificationLabel status={pr.freelancerProfile.verificationStatus} />
                              )}
                              <span className="text-xs font-semibold uppercase text-neutral-600">
                                Proposal: {pr.status}
                              </span>
                            </div>
                            <p className="text-xs text-neutral-600 mt-1">
                              {pr.freelancerProfile?.title || 'Freelancer'} · AI Test Score:{' '}
                              <span className="font-mono font-semibold text-neutral-900 tabular-nums">
                                {pr.freelancerProfile?.aiAssessmentScore !== null &&
                                pr.freelancerProfile?.aiAssessmentScore !== undefined
                                  ? `${pr.freelancerProfile.aiAssessmentScore}/100`
                                  : 'Not Completed'}
                              </span>{' '}
                              · Interview Score:{' '}
                              <span className="font-mono font-semibold text-neutral-900 tabular-nums">
                                {(pr.freelancerProfile?.interviewScore ??
                                  pr.freelancerProfile?.interviewAssessment?.score ??
                                  null) !== null
                                  ? `${pr.freelancerProfile?.interviewScore ?? pr.freelancerProfile?.interviewAssessment?.score}/100`
                                  : 'Not Completed'}
                              </span>{' '}
                              · Portfolio Samples:{' '}
                              <span className="font-mono font-semibold tabular-nums">{pr.portfolioCount ?? 0}</span> ·
                              Completed:{' '}
                              <span className="font-mono font-semibold tabular-nums">
                                {pr.freelancerProfile?.completedProjectsCount ?? 0}
                              </span>
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-4 shrink-0">
                            <div className="text-left lg:text-right">
                              <p className="font-mono text-base font-bold text-neutral-900 tabular-nums">
                                ${pr.proposedBudget.toLocaleString()}
                              </p>
                              <p className="text-xs text-neutral-500">{pr.estimatedDays} days</p>
                            </div>

                            {project.status === 'approved' && (
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleProposalStatus(pr.id, 'shortlisted')}
                                  className="fh-btn px-3 py-1.5 text-xs font-semibold border border-neutral-300 rounded-lg hover:border-purple-400"
                                >
                                  Shortlist
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleProposalStatus(pr.id, 'rejected')}
                                  className="fh-btn px-3 py-1.5 text-xs font-semibold text-red-700 border border-red-200 rounded-lg hover:bg-red-50"
                                >
                                  Reject
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleAward(pr.id)}
                                  className="fh-btn px-3.5 py-1.5 text-xs font-semibold text-white bg-purple-700 rounded-lg hover:bg-purple-800"
                                >
                                  Award Project
                                </button>
                              </div>
                            )}
                          </div>
                        </div>

                        <p className="text-sm text-neutral-700 leading-relaxed bg-neutral-50 p-4 rounded-lg border border-neutral-100">
                          {pr.coverLetter}
                        </p>
                        {pr.portfolioHighlight && (
                          <p className="text-xs text-neutral-600">
                            Highlighted Sample: <span className="font-semibold text-neutral-900">{pr.portfolioHighlight}</span>
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Review Section after Completion */}
            {project.status === 'completed' && (
              <div className="p-7 bg-white border border-neutral-200 rounded-xl">
                <h2 className="font-display text-xl font-bold text-neutral-900 mb-3">Contract Feedback</h2>
                {review ? (
                  <div className="p-4 bg-neutral-50 border border-neutral-200 rounded-lg">
                    <p className="text-xs font-mono font-semibold text-purple-700">
                      Rating: {review.rating}.0 / 5.0
                    </p>
                    <p className="text-sm text-neutral-800 mt-2">{review.comment}</p>
                    <p className="text-xs text-neutral-500 mt-2">— {review.clientName}</p>
                  </div>
                ) : isOwner ? (
                  <form onSubmit={handleReviewSubmit} className="space-y-4 max-w-xl">
                    <FormField label="Rating (1 to 5)" htmlFor="rev-rating" required>
                      <select
                        id="rev-rating"
                        value={rating}
                        onChange={(e) => setRating(e.target.value)}
                        className={selectClassName}
                      >
                        <option value="5">5 — Exceptional Delivery</option>
                        <option value="4">4 — Strong Execution</option>
                        <option value="3">3 — Met Expectations</option>
                        <option value="2">2 — Needs Improvement</option>
                        <option value="1">1 — Unsatisfactory</option>
                      </select>
                    </FormField>
                    <FormField label="Written Feedback" htmlFor="rev-comment" required>
                      <textarea
                        id="rev-comment"
                        rows={3}
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                        placeholder="Share constructive feedback on quality, communication, and deliverables..."
                        className={textareaClassName}
                      />
                    </FormField>
                    <button
                      type="submit"
                      disabled={submittingReview}
                      className="fh-btn px-5 h-11 text-sm font-semibold text-white bg-purple-700 rounded-lg hover:bg-purple-800 disabled:opacity-60"
                    >
                      {submittingReview ? 'Submitting...' : 'Submit Client Review'}
                    </button>
                  </form>
                ) : (
                  <p className="text-sm text-neutral-600">Project completed. Awaiting client feedback.</p>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
