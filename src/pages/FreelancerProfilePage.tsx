import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Share2, Bookmark, MessageSquare, FileText, ExternalLink, Flag } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { PublicLayout } from '../components/Layout';
import { VerificationLabel } from '../components/VerificationLabel';
import { FormField, inputClassName, textareaClassName } from '../components/FormField';
import { Spinner } from '../components/LoadingState';
import { FadeInView, StaggerGrid, StaggerCard, AnimatedProgressBar } from '../components/MotionPrimitives';
import { useAuth } from '../context/AuthContext';
import { apiFetch, resolveApiUrl } from '../lib/api';
import type { FreelancerProfile, PortfolioItem, Review, AssessmentResult } from '../types';

export function FreelancerProfilePage() {
  const { id } = useParams<{ id: string }>();
  const { user, token } = useAuth();
  const targetId = id || user?.id || '';

  const [profile, setProfile] = useState<FreelancerProfile | null>(null);
  const [portfolio, setPortfolio] = useState<PortfolioItem[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [assessments, setAssessments] = useState<AssessmentResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const [showReport, setShowReport] = useState(false);
  const [reportSubject, setReportSubject] = useState('');
  const [reportDetails, setReportDetails] = useState('');
  const [reportNotice, setReportNotice] = useState('');

  useEffect(() => {
    if (!targetId) {
      setLoading(false);
      setError('Freelancer not found.');
      return;
    }
    setLoading(true);
    apiFetch<{
      profile: FreelancerProfile;
      portfolio: PortfolioItem[];
      reviews: Review[];
      assessmentResults: AssessmentResult[];
    }>(`/api/freelancers/${targetId}`)
      .then((d) => {
        setProfile(d.profile);
        setPortfolio(d.portfolio);
        setReviews(d.reviews);
        setAssessments(d.assessmentResults);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Profile not found.'))
      .finally(() => setLoading(false));
  }, [targetId]);

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleShortlist = async () => {
    if (!token || !profile) return;
    const res = await apiFetch<{ shortlistedByClientIds: string[] }>(
      `/api/freelancers/${profile.userId}/shortlist`,
      { method: 'POST', token }
    );
    setProfile({ ...profile, shortlistedByClientIds: res.shortlistedByClientIds });
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    try {
      const res = await apiFetch<{ message: string }>('/api/reports', {
        method: 'POST',
        token,
        body: {
          reporterName: user?.fullName || 'Guest Visitor',
          reporterEmail: user?.email || 'visitor@freelancehub.local',
          targetType: 'user',
          targetId: profile.userId,
          subject: reportSubject,
          details: reportDetails,
        },
      });
      setReportNotice(res.message);
      setReportSubject('');
      setReportDetails('');
    } catch (err) {
      setReportNotice(err instanceof Error ? err.message : 'Failed to submit report.');
    }
  };

  const isOwnProfile = user?.id === profile?.userId;
  const isShortlisted = Boolean(user && profile?.shortlistedByClientIds.includes(user.id));
  const aiTestScore =
    profile?.aiAssessmentScore !== null && profile?.aiAssessmentScore !== undefined
      ? profile.aiAssessmentScore
      : null;
  const interviewScore =
    profile?.interviewScore !== null && profile?.interviewScore !== undefined
      ? profile.interviewScore
      : profile?.interviewAssessment?.score ?? null;
  const reviewCount = reviews.length;
  const averageRating =
    reviewCount > 0 ? reviews.reduce((sum, rev) => sum + rev.rating, 0) / reviewCount : null;

  return (
    <PublicLayout>
      <div className="max-w-6xl mx-auto px-6 py-12">
        {loading ? (
          <div className="py-10">
            <Spinner label="Loading freelancer profile..." />
          </div>
        ) : error || !profile ? (
          <div className="p-8 border border-neutral-200 rounded-xl bg-white text-center fh-animate-fade-in">
            <p className="text-sm text-red-700">{error || 'Freelancer profile unavailable.'}</p>
            <Link to="/" className="mt-4 inline-block text-sm font-semibold text-purple-700 hover:underline">
              Return Home
            </Link>
          </div>
        ) : (
          <div className="space-y-8 fh-animate-fade-up">
            {/* Header Card */}
            <div className="p-8 bg-white border border-neutral-200 rounded-xl flex flex-col md:flex-row md:items-start justify-between gap-6">
              <div className="flex items-start gap-5">
                {profile.avatarUrl ? (
                  <img
                    src={resolveApiUrl(profile.avatarUrl)}
                    alt={profile.fullName}
                    referrerPolicy="no-referrer"
                    className="w-20 h-20 rounded-xl object-cover border border-neutral-200 shrink-0"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-xl bg-purple-100 text-purple-800 font-display text-2xl font-bold flex items-center justify-center shrink-0">
                    {profile.fullName.split(' ').map((n) => n[0]).join('').slice(0, 2)}
                  </div>
                )}
                <div>
                  <div className="flex flex-wrap items-center gap-3">
                    <h1 className="font-display text-2xl font-bold text-neutral-900">{profile.fullName}</h1>
                    <VerificationLabel status={profile.verificationStatus} />
                  </div>
                  <p className="text-base text-neutral-700 mt-1">{profile.title || 'Independent Specialist'}</p>
                  <p className="text-xs text-neutral-500 mt-1.5">
                    {profile.location || 'Remote'} · <span className="font-mono font-semibold text-neutral-800 tabular-nums">${profile.hourlyRate}/hr</span> ·{' '}
                    <span className="font-mono tabular-nums">{profile.completedProjectsCount}</span> completed projects
                    {averageRating !== null && (
                      <>
                        {' '}·{' '}
                        <span className="font-semibold text-neutral-800">★ {averageRating.toFixed(1)}</span>{' '}
                        from {reviewCount} client review{reviewCount === 1 ? '' : 's'}
                      </>
                    )}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyShareLink}
                  className="fh-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-neutral-300 rounded-lg hover:bg-neutral-50 whitespace-nowrap"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>{copied ? 'Link Copied' : 'Share Profile'}</span>
                </button>
                {user?.accountType === 'client' && (
                  <button
                    type="button"
                    onClick={handleShortlist}
                    className={`fh-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border rounded-lg whitespace-nowrap ${
                      isShortlisted
                        ? 'bg-purple-700 text-white border-purple-700'
                        : 'border-neutral-300 text-neutral-800 hover:border-purple-400'
                    }`}
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                    <span>{isShortlisted ? 'Shortlisted' : 'Shortlist'}</span>
                  </button>
                )}
                {user && !isOwnProfile && (
                  <Link
                    to={`/messages?to=${profile.userId}`}
                    className="fh-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-purple-700 rounded-lg hover:bg-purple-800 whitespace-nowrap"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Message</span>
                  </Link>
                )}
                {isOwnProfile && (
                  <Link
                    to="/profile/edit"
                    className="fh-btn px-4 py-2 text-xs font-semibold text-white bg-purple-700 rounded-lg hover:bg-purple-800 whitespace-nowrap"
                  >
                    Edit Profile
                  </Link>
                )}
              </div>
            </div>

            {/* Verified AI Assessment/Test Score & Interview Score */}
            <FadeInView onMount className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <section className="p-6 bg-white border border-neutral-200 rounded-xl flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold text-purple-700">Practical Skill Verification</p>
                      <h2 className="font-display text-lg font-bold text-neutral-900 mt-0.5">
                        AI Assessment/Test Score
                      </h2>
                    </div>
                    <span
                      className={`font-mono text-2xl font-bold tabular-nums shrink-0 ${
                        aiTestScore !== null ? 'text-purple-700' : 'text-neutral-500 text-base'
                      }`}
                    >
                      {aiTestScore !== null ? `${aiTestScore}/100` : 'Not Completed'}
                    </span>
                  </div>

                  <div className="mt-4">
                    {aiTestScore !== null ? (
                      <AnimatedProgressBar
                        percent={aiTestScore}
                        heightClass="h-2.5"
                        label={`AI Assessment/Test Score ${aiTestScore} out of 100`}
                      />
                    ) : (
                      <div className="h-2.5 w-full bg-neutral-100 rounded-full overflow-hidden border border-neutral-200" />
                    )}
                  </div>
                </div>

                {assessments.length > 0 ? (
                  <ul className="space-y-2 border-t border-neutral-100 pt-3">
                    {assessments.slice(0, 3).map((ar) => (
                      <li key={ar.id} className="flex items-center justify-between text-xs">
                        <span className="text-neutral-700 font-medium">
                          {ar.skill} · {ar.level}
                        </span>
                        <span className="font-mono font-semibold text-neutral-900 tabular-nums">{ar.score}%</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="border-t border-neutral-100 pt-3 flex items-center justify-between gap-2 text-xs text-neutral-600">
                    <span>
                      {aiTestScore !== null
                        ? 'Composite score saved from verified skill assessments.'
                        : 'No AI skill assessment completed yet.'}
                    </span>
                    {isOwnProfile && aiTestScore === null && (
                      <Link to="/assessments" className="font-semibold text-purple-700 hover:underline whitespace-nowrap">
                        Take Assessment →
                      </Link>
                    )}
                  </div>
                )}
              </section>

              <section className="p-6 bg-white border border-neutral-200 rounded-xl flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold text-emerald-700">Technical Reasoning Verification</p>
                      <h2 className="font-display text-lg font-bold text-neutral-900 mt-0.5">
                        Interview Score
                      </h2>
                    </div>
                    <span
                      className={`font-mono text-2xl font-bold tabular-nums shrink-0 ${
                        interviewScore !== null ? 'text-emerald-700' : 'text-neutral-500 text-base'
                      }`}
                    >
                      {interviewScore !== null ? `${interviewScore}/100` : 'Not Completed'}
                    </span>
                  </div>

                  <div className="mt-4">
                    {interviewScore !== null ? (
                      <AnimatedProgressBar
                        percent={interviewScore}
                        tone="emerald"
                        heightClass="h-2.5"
                        label={`Interview Score ${interviewScore} out of 100`}
                      />
                    ) : (
                      <div className="h-2.5 w-full bg-neutral-100 rounded-full overflow-hidden border border-neutral-200" />
                    )}
                  </div>
                </div>

                {profile.interviewAssessment && interviewScore !== null ? (
                  <div className="space-y-2 border-t border-neutral-100 pt-3 text-xs">
                    <p className="font-semibold text-neutral-800">{profile.interviewAssessment.track}</p>
                    <p className="text-neutral-600 leading-relaxed">{profile.interviewAssessment.summary}</p>
                  </div>
                ) : (
                  <div className="border-t border-neutral-100 pt-3 flex items-center justify-between gap-2 text-xs text-neutral-600">
                    <span>No AI interview evaluation completed yet.</span>
                    {isOwnProfile && (
                      <Link to="/ai-interview" className="font-semibold text-purple-700 hover:underline whitespace-nowrap">
                        Start Interview →
                      </Link>
                    )}
                  </div>
                )}
              </section>
            </FadeInView>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Left 2 Columns */}
              <div className="lg:col-span-2 space-y-8">
                <section className="p-7 bg-white border border-neutral-200 rounded-xl">
                  <h2 className="font-display text-lg font-bold text-neutral-900 mb-3">About</h2>
                  <p className="text-sm text-neutral-700 leading-relaxed whitespace-pre-line">
                    {profile.about || 'No bio written yet.'}
                  </p>

                  <h3 className="font-display text-sm font-bold text-neutral-900 mt-6 mb-2.5">Skills</h3>
                  {profile.skills.length === 0 ? (
                    <p className="text-xs text-neutral-500">No skills listed yet.</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {profile.skills.map((s) => (
                        <span
                          key={s}
                          className="fh-skill-tag px-3 py-1 text-xs font-medium text-neutral-800 bg-neutral-100 border border-neutral-200 rounded-md"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  )}
                </section>

                {/* Portfolio */}
                <section className="p-7 bg-white border border-neutral-200 rounded-xl">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="font-display text-lg font-bold text-neutral-900">Portfolio & Work Samples</h2>
                    {isOwnProfile && (
                      <Link to="/portfolio" className="text-xs font-semibold text-purple-700 hover:underline">
                        Manage Portfolio →
                      </Link>
                    )}
                  </div>
                  {portfolio.length === 0 ? (
                    <p className="text-sm text-neutral-600">No portfolio samples added yet.</p>
                  ) : (
                    <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                      {portfolio.map((item) => (
                        <StaggerCard
                          key={item.id}
                          hoverLift
                          className="group fh-card-hover border border-neutral-200 rounded-xl overflow-hidden flex flex-col bg-white"
                        >
                          <div className="aspect-[4/3] bg-neutral-100 border-b border-neutral-200 overflow-hidden">
                            <img
                              src={resolveApiUrl(item.imageUrl || '/src/assets/images/portfolio_fintech_system_1795678192265.jpg')}
                              alt={item.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover fh-img-zoom"
                            />
                          </div>
                          <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                            <div>
                              <p className="text-xs text-purple-700 font-semibold">{item.category}</p>
                              <h3 className="font-display text-base font-bold text-neutral-900 mt-0.5">{item.title}</h3>
                              <p className="text-xs text-neutral-600 mt-1.5 leading-relaxed">{item.description}</p>
                            </div>
                            <div className="flex items-center gap-3 text-xs font-semibold">
                              {item.liveUrl && (
                                <a
                                  href={item.liveUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-purple-700 hover:underline"
                                >
                                  <span>Live Demo</span>
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                              {item.repoUrl && (
                                <a
                                  href={item.repoUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-neutral-700 hover:underline"
                                >
                                  <span>Repository</span>
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                            </div>
                          </div>
                        </StaggerCard>
                      ))}
                    </StaggerGrid>
                  )}
                </section>

                {/* Experience & Education */}
                <section className="p-7 bg-white border border-neutral-200 rounded-xl grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <h2 className="font-display text-lg font-bold text-neutral-900 mb-3">Work Experience</h2>
                    {profile.experience.length === 0 ? (
                      <p className="text-sm text-neutral-600">
                        No formal client work history yet—evaluated via verified skill assessments and portfolio samples.
                      </p>
                    ) : (
                      <ul className="space-y-4">
                        {profile.experience.map((ex) => (
                          <li key={ex.id} className="pb-3 border-b border-neutral-100 last:border-b-0">
                            <p className="text-sm font-semibold text-neutral-900">{ex.role}</p>
                            <p className="text-xs text-neutral-500">{ex.company} · {ex.period}</p>
                            <p className="text-xs text-neutral-600 mt-1 leading-relaxed">{ex.summary}</p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div>
                    <h2 className="font-display text-lg font-bold text-neutral-900 mb-3">Education</h2>
                    {profile.education.length === 0 ? (
                      <p className="text-sm text-neutral-600">No education entries listed.</p>
                    ) : (
                      <ul className="space-y-4">
                        {profile.education.map((ed) => (
                          <li key={ed.id} className="pb-3 border-b border-neutral-100 last:border-b-0">
                            <p className="text-sm font-semibold text-neutral-900">{ed.degree}</p>
                            <p className="text-xs text-neutral-500">{ed.institution} · {ed.year}</p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </section>

                {/* Client Reviews */}
                <section className="p-7 bg-white border border-neutral-200 rounded-xl">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <h2 className="font-display text-lg font-bold text-neutral-900">Client Reviews</h2>
                    {averageRating !== null && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-neutral-800 bg-neutral-100 border border-neutral-200 rounded-md">
                        <span className="text-amber-500">★</span>
                        <span className="font-mono tabular-nums">{averageRating.toFixed(1)} / 5</span>
                        <span className="font-normal text-neutral-500">
                          ({reviewCount} review{reviewCount === 1 ? '' : 's'})
                        </span>
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-neutral-500 mb-4">
                    Ratings come only from clients whose contract with this freelancer was marked
                    completed, and each contract can be reviewed once.
                  </p>
                  {reviews.length === 0 ? (
                    <p className="text-sm text-neutral-600">No reviews yet.</p>
                  ) : (
                    <div className="space-y-4">
                      {reviews.map((rev) => (
                        <div key={rev.id} className="p-4 border border-neutral-200 rounded-lg bg-neutral-50">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-neutral-900">{rev.projectTitle}</span>
                            <span className="font-semibold text-purple-700 tabular-nums">
                              <span className="text-amber-500 tracking-tight">
                                {'★'.repeat(rev.rating)}
                                {'☆'.repeat(Math.max(0, 5 - rev.rating))}
                              </span>{' '}
                              <span className="font-mono text-xs">{rev.rating}.0 / 5.0</span>
                            </span>
                          </div>
                          <p className="text-sm text-neutral-700 mt-2 leading-relaxed">{rev.comment}</p>
                          <p className="text-xs text-neutral-500 mt-2">
                            {rev.clientName} · {new Date(rev.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>

              {/* Right Column: Verification Highlights & CV */}
              <div className="space-y-6">
                {profile.interviewAssessment && profile.interviewAssessment.strengths.length > 0 && (
                  <FadeInView>
                    <section className="p-6 bg-white border border-neutral-200 rounded-xl">
                      <h2 className="font-display text-base font-bold text-neutral-900 mb-3">
                        Interview Strengths
                      </h2>
                      <p className="text-xs text-neutral-500 mb-3">
                        Evaluated on {new Date(profile.interviewAssessment.evaluatedAt).toLocaleDateString()}
                      </p>
                      <ul className="list-disc pl-4 space-y-1.5 text-xs text-neutral-700">
                        {profile.interviewAssessment.strengths.map((st) => (
                          <li key={st}>{st}</li>
                        ))}
                      </ul>
                    </section>
                  </FadeInView>
                )}

                <FadeInView delay={0.1}>
                  <section className="p-6 bg-white border border-neutral-200 rounded-xl">
                    <h2 className="font-display text-base font-bold text-neutral-900 mb-3">Curriculum Vitae (CV)</h2>
                    {profile.cvFile ? (
                      <a
                        href={resolveApiUrl(profile.cvFile.url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 text-xs font-semibold text-purple-700 hover:underline"
                      >
                        <FileText className="w-4 h-4" />
                        <span>Download {profile.cvFile.name}</span>
                      </a>
                    ) : (
                      <p className="text-xs text-neutral-600">No CV uploaded yet.</p>
                    )}
                  </section>
                </FadeInView>

                {!isOwnProfile && (
                  <section className="p-6 bg-white border border-neutral-200 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setShowReport((v) => !v)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-600 hover:text-red-700 transition-colors"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      <span>Report Suspicious Profile</span>
                    </button>
                    <AnimatePresence>
                      {showReport && (
                        <motion.form
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.2 }}
                          onSubmit={handleReportSubmit}
                          className="mt-4 space-y-3 overflow-hidden"
                        >
                          {reportNotice && (
                            <p className="text-xs text-purple-700 font-medium fh-animate-fade-in">{reportNotice}</p>
                          )}
                          <FormField label="Reason" htmlFor="rep-subject" required>
                            <input
                              id="rep-subject"
                              type="text"
                              value={reportSubject}
                              onChange={(e) => setReportSubject(e.target.value)}
                              placeholder="Brief summary"
                              className={inputClassName}
                            />
                          </FormField>
                          <FormField label="Details" htmlFor="rep-details" required>
                            <textarea
                              id="rep-details"
                              rows={3}
                              value={reportDetails}
                              onChange={(e) => setReportDetails(e.target.value)}
                              placeholder="Describe the concern..."
                              className={textareaClassName}
                            />
                          </FormField>
                          <button
                            type="submit"
                            className="fh-btn w-full h-10 text-xs font-semibold text-white bg-neutral-900 rounded-lg hover:bg-neutral-800"
                          >
                            Submit Report
                          </button>
                        </motion.form>
                      )}
                    </AnimatePresence>
                  </section>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
