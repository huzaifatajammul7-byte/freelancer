import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Star, MapPin, Briefcase } from 'lucide-react';
import { PublicLayout } from '../components/Layout';
import { FormField, inputClassName, selectClassName } from '../components/FormField';
import { VerificationLabel } from '../components/VerificationLabel';
import { SkeletonCardGrid } from '../components/LoadingState';
import { apiFetch, resolveApiUrl } from '../lib/api';
import type { FreelancerProfile, Skill } from '../types';

type TalentProfile = FreelancerProfile & {
  reviewCount?: number;
  portfolioCount?: number;
  averageRating?: number | null;
};

const SORT_OPTIONS = [
  { value: 'rating', label: 'Top rated' },
  { value: 'experience', label: 'Most completed projects' },
  { value: 'rate_low', label: 'Rate: low to high' },
  { value: 'rate_high', label: 'Rate: high to low' },
  { value: 'newest', label: 'Recently updated' },
];

export function TalentPage() {
  const [talent, setTalent] = useState<TalentProfile[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [q, setQ] = useState('');
  const [skill, setSkill] = useState('all');
  const [verification, setVerification] = useState('All');
  const [minRating, setMinRating] = useState('0');
  const [sort, setSort] = useState('rating');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch<{ skills: Skill[] }>('/api/skills')
      .then((d) => setSkills(d.skills))
      .catch(() => {});
  }, []);

  const loadTalent = async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (skill !== 'all') params.set('skill', skill);
      if (verification !== 'All') params.set('verification', verification);
      if (minRating !== '0') params.set('minRating', minRating);
      params.set('sort', sort);
      const res = await apiFetch<{ freelancers: TalentProfile[] }>(
        `/api/freelancers?${params.toString()}`
      );
      setTalent(res.freelancers);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load freelancers.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTalent().catch(() => {});
  }, [skill, verification, minRating, sort]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadTalent().catch(() => {});
  };

  const resetFilters = () => {
    setQ('');
    setSkill('all');
    setVerification('All');
    setMinRating('0');
    setSort('rating');
  };

  return (
    <PublicLayout>
      <div className="max-w-7xl mx-auto px-6 py-12">
        <div className="mb-8">
          <h1 className="font-display text-3xl font-bold text-neutral-900">Find Verified Talent</h1>
          <p className="mt-2 text-sm text-neutral-600 max-w-3xl">
            Every freelancer here is ranked by skill assessments, AI interview results and delivered
            work — not by advertising spend. Filter by skill, verification level and rating.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-6 bg-white border border-neutral-200 rounded-xl mb-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end"
        >
          <div className="lg:col-span-2">
            <FormField label="Search Talent" htmlFor="talent-q">
              <input
                id="talent-q"
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Name, title or skill"
                className={inputClassName}
              />
            </FormField>
          </div>

          <FormField label="Skill" htmlFor="talent-skill">
            <select
              id="talent-skill"
              value={skill}
              onChange={(e) => setSkill(e.target.value)}
              className={selectClassName}
            >
              <option value="all">All Skills</option>
              {skills.map((sk) => (
                <option key={sk.id} value={sk.name}>
                  {sk.name}
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Verification" htmlFor="talent-verification">
            <select
              id="talent-verification"
              value={verification}
              onChange={(e) => setVerification(e.target.value)}
              className={selectClassName}
            >
              <option value="All">Any status</option>
              <option value="AI Assessed">AI Assessed</option>
              <option value="Evidence Checked">Evidence Checked</option>
              <option value="Human Reviewed">Human Reviewed</option>
            </select>
          </FormField>

          <div className="flex items-end gap-2">
            <FormField label="Minimum Rating" htmlFor="talent-rating">
              <select
                id="talent-rating"
                value={minRating}
                onChange={(e) => setMinRating(e.target.value)}
                className={selectClassName}
              >
                <option value="0">Any rating</option>
                <option value="3">3★ &amp; up</option>
                <option value="4">4★ &amp; up</option>
                <option value="4.5">4.5★ &amp; up</option>
              </select>
            </FormField>
            <button
              type="submit"
              className="fh-btn h-11 px-4 text-sm font-semibold text-white bg-purple-700 rounded-lg hover:bg-purple-800 shrink-0"
            >
              Search
            </button>
          </div>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <p className="text-xs text-neutral-600">
            {loading ? 'Loading talent...' : `${talent.length} freelancer${talent.length === 1 ? '' : 's'} found`}
          </p>
          <div className="flex items-center gap-2">
            <label htmlFor="talent-sort" className="text-xs font-medium text-neutral-600 whitespace-nowrap">
              Sort by
            </label>
            <select
              id="talent-sort"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="h-9 px-2.5 border border-neutral-300 rounded-lg bg-white text-xs"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && (
          <div className="mb-6 p-3.5 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg" role="alert">
            {error}
          </div>
        )}

        {loading ? (
          <SkeletonCardGrid count={4} />
        ) : talent.length === 0 ? (
          <div className="p-10 bg-white border border-neutral-200 rounded-xl text-center">
            <p className="text-sm text-neutral-700">No freelancers matched your filters.</p>
            <button
              type="button"
              onClick={resetFilters}
              className="fh-btn mt-4 px-4 py-2 text-xs font-semibold text-purple-700 border border-purple-300 rounded-lg hover:bg-purple-50"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {talent.map((p) => (
              <div
                key={p.userId}
                className="p-6 bg-white border border-neutral-200 rounded-xl hover:border-purple-400 hover:shadow-md transition-all flex flex-col gap-4"
              >
                <div className="flex items-start gap-3">
                  {p.avatarUrl ? (
                    <img
                      src={resolveApiUrl(p.avatarUrl)}
                      alt={p.fullName}
                      className="w-12 h-12 rounded-full object-cover border border-neutral-200"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-purple-50 border border-purple-200 text-purple-700 font-semibold flex items-center justify-center">
                      {p.fullName
                        .split(' ')
                        .map((part) => part[0])
                        .slice(0, 2)
                        .join('')}
                    </div>
                  )}
                  <div className="min-w-0">
                    <Link
                      to={`/freelancers/${p.userId}`}
                      className="font-display text-lg font-bold text-neutral-900 hover:text-purple-700 transition-colors block truncate"
                    >
                      {p.fullName}
                    </Link>
                    <p className="text-xs text-neutral-600 line-clamp-2">{p.title}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-600">
                  <VerificationLabel status={p.verificationStatus} />
                  {p.averageRating ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                      <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                      {p.averageRating}
                      <span className="font-normal text-neutral-500">({p.reviewCount ?? 0})</span>
                    </span>
                  ) : (
                    <span className="text-neutral-500">No reviews yet</span>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {p.skills.slice(0, 5).map((s) => (
                    <span
                      key={s}
                      className="px-2.5 py-0.5 text-xs font-medium text-neutral-700 bg-neutral-50 border border-neutral-200 rounded"
                    >
                      {s}
                    </span>
                  ))}
                </div>

                <div className="mt-auto flex items-center justify-between gap-3 pt-3 border-t border-neutral-100 text-xs text-neutral-600">
                  <span className="inline-flex items-center gap-1">
                    <Briefcase className="w-3.5 h-3.5" />
                    {p.completedProjectsCount ?? 0} projects
                  </span>
                  {p.location && (
                    <span className="inline-flex items-center gap-1 truncate">
                      <MapPin className="w-3.5 h-3.5" />
                      {p.location}
                    </span>
                  )}
                  <span className="font-mono font-bold text-neutral-900">${p.hourlyRate}/hr</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
