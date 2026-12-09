import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { PublicLayout } from '../components/Layout';
import { FormField, inputClassName, selectClassName } from '../components/FormField';
import { SkeletonRows } from '../components/LoadingState';
import { AnimatedProgressBar } from '../components/MotionPrimitives';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import type { Project, Skill } from '../types';

export function BrowseProjectsPage() {
  const { token } = useAuth();
  const [searchParams] = useSearchParams();
  const initialQ = searchParams.get('q') || '';

  const [projects, setProjects] = useState<Project[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [q, setQ] = useState(initialQ);
  const [skill, setSkill] = useState('all');
  const [minBudget, setMinBudget] = useState('');
  const [maxBudget, setMaxBudget] = useState('');
  const [sort, setSort] = useState('newest');
  const [loading, setLoading] = useState(true);

  const loadProjects = async (overrideQ?: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      const queryText = overrideQ !== undefined ? overrideQ : q;
      if (queryText.trim()) params.set('q', queryText.trim());
      if (skill !== 'all') params.set('skill', skill);
      if (minBudget) params.set('minBudget', minBudget);
      if (maxBudget) params.set('maxBudget', maxBudget);
      if (sort) params.set('sort', sort);
      const res = await apiFetch<{ projects: Project[] }>(`/api/projects?${params.toString()}`, { token });
      setProjects(res.projects);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    apiFetch<{ skills: Skill[] }>('/api/skills')
      .then((d) => setSkills(d.skills))
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadProjects().catch(() => {});
  }, [skill, sort, token]);

  const handleFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadProjects().catch(() => {});
  };

  return (
    <PublicLayout>
      <div className="max-w-7xl mx-auto px-6 py-12">
        <div className="mb-8">
          <h1 className="font-display text-3xl font-bold text-neutral-900">Browse Approved Projects</h1>
          <p className="mt-2 text-sm text-neutral-600">
            Every open project has been reviewed by FreelanceHub administrators for clear deliverables and realistic budgets.
          </p>
        </div>

        {/* Filter Bar with strict label-above-input layout and smooth focus ring */}
        <form
          onSubmit={handleFilterSubmit}
          className="p-6 bg-white border border-neutral-200 rounded-xl mb-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end transition-shadow focus-within:shadow-sm"
        >
          <div className="lg:col-span-2">
            <FormField label="Search Keywords" htmlFor="bp-search">
              <input
                id="bp-search"
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search title, tech stack, or deliverable"
                className={inputClassName}
              />
            </FormField>
          </div>

          <FormField label="Required Skill" htmlFor="bp-skill">
            <select
              id="bp-skill"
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

          <FormField label="Min Budget ($)" htmlFor="bp-min">
            <input
              id="bp-min"
              type="number"
              min={0}
              value={minBudget}
              onChange={(e) => setMinBudget(e.target.value)}
              placeholder="e.g., 500"
              className={inputClassName}
            />
          </FormField>

          <div className="flex items-end gap-2">
            <FormField label="Max Budget ($)" htmlFor="bp-max">
              <input
                id="bp-max"
                type="number"
                min={0}
                value={maxBudget}
                onChange={(e) => setMaxBudget(e.target.value)}
                placeholder="e.g., 5000"
                className={inputClassName}
              />
            </FormField>
            <button
              type="submit"
              className="fh-btn h-11 px-4 text-sm font-semibold text-white bg-purple-700 rounded-lg hover:bg-purple-800 shrink-0"
            >
              Filter
            </button>
          </div>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-3 -mt-4 mb-6">
          <p className="text-xs text-neutral-600">
            {loading ? 'Loading projects...' : `${projects.length} open project${projects.length === 1 ? '' : 's'}`}
          </p>
          <div className="flex items-center gap-2">
            <label htmlFor="bp-sort" className="text-xs font-medium text-neutral-600 whitespace-nowrap">
              Sort by
            </label>
            <select
              id="bp-sort"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="h-9 px-2.5 border border-neutral-300 rounded-lg bg-white text-xs"
            >
              <option value="newest">Newest first</option>
              <option value="budget_high">Budget: high to low</option>
              <option value="budget_low">Budget: low to high</option>
              <option value="deadline">Deadline: soonest</option>
              <option value="match">Best skill match</option>
            </select>
          </div>
        </div>

        {loading ? (
          <SkeletonRows count={3} />
        ) : projects.length === 0 ? (
          <div className="p-10 bg-white border border-neutral-200 rounded-xl text-center fh-animate-fade-in">
            <p className="text-sm text-neutral-700">No approved projects matched your current filters.</p>
            <button
              type="button"
              onClick={() => {
                setQ('');
                setSkill('all');
                setMinBudget('');
                setMaxBudget('');
                setSort('newest');
                loadProjects('').catch(() => {});
              }}
              className="fh-btn mt-4 px-4 py-2 text-xs font-semibold text-purple-700 border border-purple-300 rounded-lg hover:bg-purple-50"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <motion.div layout className="space-y-4">
            <AnimatePresence mode="popLayout">
              {projects.map((p, idx) => (
                <motion.div
                  layout
                  key={p.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  whileHover={{ y: -3 }}
                  transition={{ duration: 0.24, delay: Math.min(idx, 5) * 0.04, ease: [0.16, 1, 0.3, 1] }}
                  className="group p-6 bg-white border border-neutral-200 rounded-xl hover:border-purple-400 hover:shadow-md transition-colors flex flex-col md:flex-row md:items-center justify-between gap-6"
                >
                  <div className="space-y-2 max-w-3xl">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
                      <span className="font-semibold text-neutral-800">{p.clientCompany || p.clientName}</span>
                      <span>·</span>
                      <span>Deadline: {p.deadline}</span>
                      <span>·</span>
                      <span className="font-mono tabular-nums">{p.proposalCount ?? 0} proposals</span>
                      {p.skillMatchPercent !== null && p.skillMatchPercent !== undefined && (
                        <>
                          <span>·</span>
                          <span className="font-semibold text-purple-700">{p.skillMatchPercent}% skill match</span>
                        </>
                      )}
                    </div>
                    <Link
                      to={`/projects/${p.id}`}
                      className="font-display text-xl font-bold text-neutral-900 group-hover:text-purple-700 transition-colors block"
                    >
                      {p.title}
                    </Link>
                    <p className="text-sm text-neutral-600 leading-relaxed">{p.description}</p>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {p.requiredSkills.map((sk) => (
                        <span
                          key={sk}
                          className="fh-skill-tag px-2.5 py-0.5 text-xs font-medium text-neutral-700 bg-neutral-50 border border-neutral-200 rounded"
                        >
                          {sk}
                        </span>
                      ))}
                    </div>
                    {p.skillMatchPercent !== null && p.skillMatchPercent !== undefined && (
                      <div className="pt-1 max-w-xs">
                        <AnimatedProgressBar
                          percent={p.skillMatchPercent}
                          heightClass="h-1.5"
                          label={`${p.title} skill match`}
                        />
                      </div>
                    )}
                  </div>

                <div className="flex flex-col sm:flex-row md:flex-col items-start sm:items-center md:items-end justify-between gap-3 shrink-0">
                  <div className="md:text-right">
                    <p className="text-xs text-neutral-500">Budget Range</p>
                    <p className="font-mono text-lg font-bold text-neutral-900 tabular-nums">
                      ${p.budgetMin.toLocaleString()} – ${p.budgetMax.toLocaleString()}
                    </p>
                  </div>
                  <Link
                    to={`/projects/${p.id}`}
                    className="fh-btn px-4 py-2 text-xs font-semibold text-white bg-purple-700 rounded-lg hover:bg-purple-800 whitespace-nowrap"
                  >
                    View Project & Apply
                  </Link>
                </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>
        )}
      </div>
    </PublicLayout>
  );
}
