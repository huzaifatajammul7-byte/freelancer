import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Briefcase, Search } from 'lucide-react';
import { motion } from 'motion/react';
import { PublicLayout } from '../components/Layout';
import { VerificationLabel } from '../components/VerificationLabel';
import { SkeletonCardGrid } from '../components/LoadingState';
import {
  FadeInView,
  StaggerGrid,
  StaggerCard,
  AnimatedProgressBar,
} from '../components/MotionPrimitives';
import { apiFetch, resolveApiUrl } from '../lib/api';
import type { FreelancerProfile, Project } from '../types';

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

export function HomePage() {
  const navigate = useNavigate();
  const [freelancers, setFreelancers] = useState<FreelancerProfile[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loadingTalent, setLoadingTalent] = useState(true);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    apiFetch<{ freelancers: FreelancerProfile[] }>('/api/freelancers')
      .then((d) => setFreelancers(d.freelancers.slice(0, 4)))
      .catch(() => {})
      .finally(() => setLoadingTalent(false));

    apiFetch<{ projects: Project[] }>('/api/projects')
      .then((d) => setProjects(d.projects.slice(0, 3)))
      .catch(() => {})
      .finally(() => setLoadingProjects(false));
  }, []);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    navigate(trimmed ? `/projects?q=${encodeURIComponent(trimmed)}` : '/projects');
  };

  return (
    <PublicLayout>
      {/* Hero Section */}
      <section className="border-b border-neutral-200 bg-white overflow-hidden">
        <div className="max-w-7xl mx-auto px-6 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.38, ease: EASE_OUT }}
              className="text-sm font-semibold text-purple-700 mb-3"
            >
              Merit-Based Freelancing Marketplace
            </motion.p>
            <motion.h1
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.44, ease: EASE_OUT, delay: 0.06 }}
              className="font-display text-[clamp(2.25rem,4vw,3.5rem)] font-bold leading-[1.1] text-neutral-900"
            >
              Hire proven skill, not just past review counts.
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.44, ease: EASE_OUT, delay: 0.12 }}
              className="mt-5 text-base text-neutral-600 leading-relaxed max-w-xl"
            >
              FreelanceHub evaluates both emerging and seasoned independent specialists through practical skill tests, portfolio evidence, structured AI interviews, and verified project delivery—so talent wins work on real capability.
            </motion.p>

            {/* Quick Project Search Bar with focus elevation */}
            <motion.form
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, ease: EASE_OUT, delay: 0.18 }}
              onSubmit={handleHeroSearch}
              className="mt-6 max-w-xl"
            >
              <label htmlFor="hero-search" className="block text-xs font-semibold text-neutral-700 mb-1.5">
                Search Open Projects by Skill or Keyword
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="hero-search"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Try React, Node.js, MongoDB, or UI/UX..."
                    className="w-full h-11 pl-10 pr-3.5 text-sm text-neutral-900 bg-white border border-neutral-300 rounded-lg placeholder:text-neutral-400 transition-all duration-150 focus:border-purple-700 focus:ring-3 focus:ring-purple-700/15 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="fh-btn h-11 px-4 text-sm font-semibold text-neutral-900 bg-neutral-100 border border-neutral-300 rounded-lg hover:bg-neutral-200 whitespace-nowrap shrink-0"
                >
                  Search
                </button>
              </div>
            </motion.form>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, ease: EASE_OUT, delay: 0.24 }}
              className="mt-6 flex flex-wrap items-center gap-4"
            >
              <Link
                to="/projects"
                className="fh-btn inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-purple-700 rounded-lg hover:bg-purple-800 whitespace-nowrap"
              >
                <span>Browse Open Projects</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/signup"
                className="fh-btn inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-neutral-900 bg-white border border-neutral-300 rounded-lg hover:bg-neutral-50 whitespace-nowrap"
              >
                <span>Create Freelancer or Client Account</span>
              </Link>
            </motion.div>
          </div>

          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE_OUT, delay: 0.14 }}
            className="lg:col-span-6 flex items-stretch"
          >
            <div className="group w-full rounded-xl overflow-hidden border border-neutral-200 bg-neutral-100 aspect-video lg:aspect-auto lg:min-h-[380px] shadow-sm">
              {!heroImgFailed ? (
                <img
                  src="/src/assets/images/hero_freelancehub_workspace_1795678192335.jpg"
                  alt="Independent designers and engineers collaborating at FreelanceHub workspace"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover fh-img-zoom"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-purple-50 to-neutral-100">
                  <Briefcase className="w-10 h-10 text-purple-700 mb-3" />
                  <p className="font-display font-semibold text-neutral-900">FreelanceHub Merit Workspace</p>
                </div>
              )}
            </div>
          </motion.div>
        </div>

        {/* Full-Width 4-Column Proof Strip */}
        <div className="border-t border-neutral-200 bg-neutral-50">
          <StaggerGrid onMount className="max-w-7xl mx-auto px-6 py-6 grid grid-cols-2 lg:grid-cols-4 gap-6">
            <StaggerCard>
              <p className="font-mono text-2xl font-semibold text-neutral-900 tabular-nums">7 Signals</p>
              <p className="text-xs text-neutral-600 mt-1">Skill tests, interviews, portfolios, and delivery</p>
            </StaggerCard>
            <StaggerCard>
              <p className="font-mono text-2xl font-semibold text-neutral-900 tabular-nums">100% Reviewed</p>
              <p className="text-xs text-neutral-600 mt-1">Every project passes admin check before going live</p>
            </StaggerCard>
            <StaggerCard>
              <p className="font-mono text-2xl font-semibold text-neutral-900 tabular-nums">Zero Fake Reviews</p>
              <p className="text-xs text-neutral-600 mt-1">Reviews lock strictly to completed client contracts</p>
            </StaggerCard>
            <StaggerCard>
              <p className="font-mono text-2xl font-semibold text-neutral-900 tabular-nums">Fair Discovery</p>
              <p className="text-xs text-neutral-600 mt-1">Beginners rank by verified test scores & samples</p>
            </StaggerCard>
          </StaggerGrid>
        </div>
      </section>

      {/* Evaluation Pillars / Categories */}
      <section className="max-w-7xl mx-auto px-6 py-16">
        <FadeInView className="max-w-2xl mb-10">
          <h2 className="font-display text-3xl font-bold text-neutral-900">
            How FreelanceHub evaluates talent fairly
          </h2>
          <p className="mt-3 text-base text-neutral-600">
            Instead of burying skilled newcomers behind five-star tenure walls, clients compare applicants across transparent, verifiable evidence.
          </p>
        </FadeInView>

        <StaggerGrid className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <StaggerCard
            hoverLift
            className="md:col-span-2 p-7 border border-neutral-200 rounded-xl bg-white hover:border-purple-300 hover:shadow-md transition-colors"
          >
            <p className="text-sm font-semibold text-purple-700 mb-2">01. Practical & AI Skill Assessments</p>
            <h3 className="font-display text-xl font-bold text-neutral-900">
              Verified coding, problem-solving, and practical tasks
            </h3>
            <p className="mt-2.5 text-sm text-neutral-600 leading-relaxed max-w-2xl">
              Freelancers take skill-specific evaluations combining multiple-choice fundamentals, debugging scenarios, coding prompts, and structured AI interviews. Results include transparent rubric feedback and proficiency levels without replacing human review.
            </p>
            <div className="mt-5">
              <Link to="/assessments" className="inline-flex items-center gap-1.5 text-sm font-semibold text-purple-700 hover:text-purple-900 transition-colors">
                <span>Explore Skill Assessments</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </StaggerCard>

          <StaggerCard
            hoverLift
            className="p-7 border border-neutral-200 rounded-xl bg-white hover:border-purple-300 hover:shadow-md transition-colors"
          >
            <p className="text-sm font-semibold text-purple-700 mb-2">02. Multi-Tier Verification</p>
            <h3 className="font-display text-xl font-bold text-neutral-900">
              Clear trust labels on every profile
            </h3>
            <p className="mt-2.5 text-sm text-neutral-600 leading-relaxed">
              Profiles display exact verification states—AI Assessed, Evidence Checked, Human Reviewed, or Not Verified—so clients know what has been checked.
            </p>
          </StaggerCard>

          <StaggerCard
            hoverLift
            className="p-7 border border-neutral-200 rounded-xl bg-white hover:border-purple-300 hover:shadow-md transition-colors"
          >
            <p className="text-sm font-semibold text-purple-700 mb-2">03. Side-by-Side Applicant Comparison</p>
            <h3 className="font-display text-xl font-bold text-neutral-900">
              Compare merit, not just star averages
            </h3>
            <p className="mt-2.5 text-sm text-neutral-600 leading-relaxed">
              Clients evaluate proposal budgets alongside assessment scores, portfolio projects, CV credentials, and completed contract counts.
            </p>
          </StaggerCard>

          <StaggerCard
            hoverLift
            className="md:col-span-2 p-7 border border-neutral-200 rounded-xl bg-white hover:border-purple-300 hover:shadow-md transition-colors"
          >
            <p className="text-sm font-semibold text-purple-700 mb-2">04. Moderated Project Lifecycle</p>
            <h3 className="font-display text-xl font-bold text-neutral-900">
              From admin-approved briefs to verified completion
            </h3>
            <p className="mt-2.5 text-sm text-neutral-600 leading-relaxed max-w-2xl">
              Every project brief passes admin moderation before going public. Completed project counts and client reviews only unlock after a real awarded contract is formally marked complete.
            </p>
          </StaggerCard>
        </StaggerGrid>
      </section>

      {/* Featured Talent */}
      <section className="border-t border-neutral-200 bg-neutral-50">
        <div className="max-w-7xl mx-auto px-6 py-16">
          <FadeInView className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <h2 className="font-display text-3xl font-bold text-neutral-900">
                Verified specialists & assessment-backed newcomers
              </h2>
              <p className="mt-2 text-sm text-neutral-600">
                Both seasoned architects and first-time freelancers with verified test scores stand out clearly.
              </p>
            </div>
            <Link to="/signup" className="text-sm font-semibold text-purple-700 hover:text-purple-900 whitespace-nowrap transition-colors">
              Build Your Profile →
            </Link>
          </FadeInView>

          {loadingTalent ? (
            <SkeletonCardGrid count={2} />
          ) : (
            <StaggerGrid className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {freelancers.map((f) => (
                <StaggerCard key={f.userId} hoverLift>
                  <Link
                    to={`/freelancers/${f.userId}`}
                    className="group p-6 bg-white border border-neutral-200 rounded-xl hover:border-purple-400 hover:shadow-md transition-all flex flex-col justify-between gap-5 h-full"
                  >
                    <div className="flex items-start gap-4">
                      {f.avatarUrl ? (
                        <div className="w-14 h-14 rounded-lg overflow-hidden border border-neutral-200 shrink-0">
                          <img
                            src={resolveApiUrl(f.avatarUrl)}
                            alt={f.fullName}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover fh-img-zoom"
                          />
                        </div>
                      ) : (
                        <div className="w-14 h-14 rounded-lg bg-purple-100 text-purple-800 font-display font-bold flex items-center justify-center shrink-0">
                          {f.fullName.split(' ').map((n) => n[0]).join('').slice(0, 2)}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="font-display text-lg font-bold text-neutral-900 truncate group-hover:text-purple-700 transition-colors">
                            {f.fullName}
                          </h3>
                          <VerificationLabel status={f.verificationStatus} />
                        </div>
                        <p className="text-sm text-neutral-700 mt-0.5">{f.title}</p>
                        <p className="text-xs text-neutral-500 mt-1">
                          {f.location || 'Remote'} · <span className="font-mono tabular-nums">${f.hourlyRate}/hr</span>
                        </p>
                      </div>
                    </div>

                    <div className="text-xs text-neutral-600 flex flex-wrap items-center gap-2">
                      {f.skills.slice(0, 4).map((skill) => (
                        <span
                          key={skill}
                          className="fh-skill-tag px-2.5 py-0.5 bg-neutral-50 border border-neutral-200 rounded"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>

                    <div className="pt-4 border-t border-neutral-100 grid grid-cols-3 gap-3 text-xs">
                      <div className="space-y-1.5">
                        <span className="text-neutral-500 block">AI Test Score</span>
                        <span className="font-mono font-semibold text-neutral-900 tabular-nums block">
                          {f.aiAssessmentScore !== null ? `${f.aiAssessmentScore}/100` : 'Not Completed'}
                        </span>
                        {f.aiAssessmentScore !== null && (
                          <AnimatedProgressBar
                            percent={f.aiAssessmentScore}
                            heightClass="h-1.5"
                            label={`${f.fullName} AI assessment score`}
                          />
                        )}
                      </div>
                      <div className="space-y-1.5">
                        <span className="text-neutral-500 block">Interview Score</span>
                        {(() => {
                          const ivScore = f.interviewScore ?? f.interviewAssessment?.score ?? null;
                          return (
                            <>
                              <span className="font-mono font-semibold text-neutral-900 tabular-nums block">
                                {ivScore !== null ? `${ivScore}/100` : 'Not Completed'}
                              </span>
                              {ivScore !== null && (
                                <AnimatedProgressBar
                                  percent={ivScore}
                                  tone="emerald"
                                  heightClass="h-1.5"
                                  label={`${f.fullName} interview score`}
                                />
                              )}
                            </>
                          );
                        })()}
                      </div>
                      <div>
                        <span className="text-neutral-500 block">Completed</span>
                        <span className="font-mono font-semibold text-neutral-900 tabular-nums mt-1.5 block">
                          {f.completedProjectsCount} projects
                        </span>
                      </div>
                    </div>
                  </Link>
                </StaggerCard>
              ))}
            </StaggerGrid>
          )}
        </div>
      </section>

      {/* Open Approved Projects */}
      <section className="max-w-7xl mx-auto px-6 py-16">
        <FadeInView className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-display text-3xl font-bold text-neutral-900">Open approved projects</h2>
            <p className="mt-2 text-sm text-neutral-600">
              Every brief below has been reviewed for scope clarity, budget transparency, and deliverables.
            </p>
          </div>
          <Link to="/projects" className="text-sm font-semibold text-purple-700 hover:text-purple-900 whitespace-nowrap transition-colors">
            View All Projects →
          </Link>
        </FadeInView>

        {loadingProjects ? (
          <SkeletonCardGrid count={3} />
        ) : (
          <StaggerGrid className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {projects.map((project) => (
              <StaggerCard key={project.id} hoverLift>
                <Link
                  to={`/projects/${project.id}`}
                  className="group p-6 border border-neutral-200 rounded-xl bg-white hover:border-purple-400 hover:shadow-md transition-all flex flex-col justify-between gap-4 h-full"
                >
                  <div>
                    <p className="text-xs text-neutral-500 mb-2">
                      {project.clientCompany || project.clientName} · Due {project.deadline}
                    </p>
                    <h3 className="font-display text-lg font-bold text-neutral-900 leading-snug group-hover:text-purple-700 transition-colors">
                      {project.title}
                    </h3>
                    <p className="mt-2 text-sm text-neutral-600 line-clamp-3 leading-relaxed">
                      {project.description}
                    </p>
                  </div>
                  <div className="pt-4 border-t border-neutral-100 flex items-center justify-between text-xs">
                    <span className="font-mono font-semibold text-neutral-900 tabular-nums">
                      ${project.budgetMin.toLocaleString()} – ${project.budgetMax.toLocaleString()}
                    </span>
                    <span className="text-purple-700 font-semibold group-hover:translate-x-0.5 transition-transform">
                      {project.proposalCount ?? 0} proposals →
                    </span>
                  </div>
                </Link>
              </StaggerCard>
            ))}
          </StaggerGrid>
        )}
      </section>

      {/* Final CTA */}
      <section className="border-t border-neutral-200 bg-purple-950 text-white">
        <FadeInView className="max-w-7xl mx-auto px-6 py-16 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          <div className="max-w-xl">
            <h2 className="font-display text-3xl font-bold">Ready to prove your craft or hire with confidence?</h2>
            <p className="mt-3 text-sm text-purple-200 leading-relaxed">
              Join FreelanceHub to take verified skill assessments, showcase real portfolio evidence, or post a moderated project brief.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              to="/signup"
              className="fh-btn px-5 py-3 text-sm font-semibold bg-white text-purple-950 rounded-lg hover:bg-purple-50 whitespace-nowrap"
            >
              Create Free Account
            </Link>
            <Link
              to="/projects"
              className="fh-btn px-5 py-3 text-sm font-semibold border border-purple-400 text-white rounded-lg hover:bg-purple-900 whitespace-nowrap"
            >
              Explore Projects
            </Link>
          </div>
        </FadeInView>
      </section>
    </PublicLayout>
  );
}
