import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { PublicLayout } from '../components/Layout';
import { FormField, textareaClassName } from '../components/FormField';
import { Spinner } from '../components/LoadingState';
import { AnimatedProgressBar } from '../components/MotionPrimitives';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import type { Skill, AssessmentQuestion, AssessmentResult } from '../types';

export function SkillsAssessmentPage() {
  const { user, token, refreshMe } = useAuth();
  const [skills, setSkills] = useState<Skill[]>([]);
  const [selectedSkill, setSelectedSkill] = useState('React');
  const [questions, setQuestions] = useState<AssessmentQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string | number>>({});
  const [history, setHistory] = useState<AssessmentResult[]>([]);
  const [latestResult, setLatestResult] = useState<AssessmentResult | null>(null);
  const [loadingQuestions, setLoadingQuestions] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch<{ skills: Skill[] }>('/api/skills')
      .then((d) => {
        setSkills(d.skills);
        if (d.skills.length > 0) setSelectedSkill(d.skills[0].name);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedSkill) return;
    setLoadingQuestions(true);
    apiFetch<{ questions: AssessmentQuestion[] }>(
      `/api/assessments?skill=${encodeURIComponent(selectedSkill)}`
    )
      .then((d) => {
        setQuestions(d.questions);
        setAnswers({});
        setLatestResult(null);
        setError('');
      })
      .catch(() => {})
      .finally(() => setLoadingQuestions(false));
  }, [selectedSkill]);

  useEffect(() => {
    if (!token) return;
    apiFetch<{ results: AssessmentResult[] }>('/api/assessments/history', { token })
      .then((d) => setHistory(d.results))
      .catch(() => {});
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      setError('Please sign in with a Freelancer account to submit and save assessment scores.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await apiFetch<{ result: AssessmentResult }>('/api/assessments/submit', {
        method: 'POST',
        token,
        body: { skill: selectedSkill, answers },
      });
      setLatestResult(res.result);
      setHistory((prev) => [res.result, ...prev]);
      await refreshMe();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to grade assessment.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetake = () => {
    setLatestResult(null);
    setAnswers({});
    setError('');
  };

  return (
    <PublicLayout>
      <div className="max-w-6xl mx-auto px-6 py-12">
        <div className="max-w-3xl mb-8">
          <p className="text-sm font-semibold text-purple-700 mb-2">Skill Verification Center</p>
          <h1 className="font-display text-3xl font-bold text-neutral-900">
            Practical & AI Skill Assessments
          </h1>
          <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
            Demonstrate real technical competence through multiple-choice concepts, coding prompts, practical debugging, and problem-solving scenarios. Assessment scores support your profile alongside portfolio evidence and completed contracts.
          </p>
        </div>

        {/* Skill Selector Tabs */}
        <div className="flex flex-wrap gap-2 mb-8">
          {skills.map((sk) => (
            <button
              key={sk.id}
              type="button"
              onClick={() => setSelectedSkill(sk.name)}
              className={`fh-btn px-4 py-2 text-sm font-medium rounded-lg border whitespace-nowrap ${
                selectedSkill === sk.name
                  ? 'bg-purple-700 text-white border-purple-700'
                  : 'bg-white text-neutral-700 border-neutral-300 hover:border-purple-400'
              }`}
            >
              {sk.name}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8">
            <AnimatePresence mode="wait">
              {latestResult ? (
                <motion.div
                  key={`result-${latestResult.id}`}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25 }}
                  className="p-7 bg-white border border-neutral-200 rounded-xl space-y-6"
                >
                  <div className="space-y-3 pb-5 border-b border-neutral-200">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <p className="text-xs font-semibold text-purple-700">Assessment Results · {latestResult.skill}</p>
                        <h2 className="font-display text-2xl font-bold text-neutral-900 mt-1">
                          Level: {latestResult.level}
                        </h2>
                      </div>
                      <div className="text-right">
                        <span className="font-mono text-3xl font-bold text-purple-700 tabular-nums">
                          {latestResult.score}%
                        </span>
                        <p className="text-xs text-neutral-500">
                          {latestResult.correctCount} / {latestResult.totalQuestions} passed
                        </p>
                      </div>
                    </div>
                    <AnimatedProgressBar
                      percent={latestResult.score}
                      tone={latestResult.score >= 75 ? 'emerald' : 'purple'}
                      label={`${latestResult.skill} assessment score ${latestResult.score}%`}
                    />
                  </div>

                  <div className="space-y-4">
                    {latestResult.breakdown.map((b, idx) => (
                      <div
                        key={b.questionId}
                        className={`p-4 rounded-lg border ${
                          b.passed ? 'bg-emerald-50 border-emerald-200' : 'bg-amber-50 border-amber-200'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span>Question {idx + 1} · {b.type.replace('_', ' ').toUpperCase()}</span>
                          <span>{b.passed ? 'Passed' : 'Needs Review'}</span>
                        </div>
                        <p className="text-xs text-neutral-800 mt-1.5">{b.feedback}</p>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={handleRetake}
                      className="fh-btn px-4 py-2.5 text-sm font-semibold text-white bg-purple-700 rounded-lg hover:bg-purple-800"
                    >
                      Retake {latestResult.skill} Assessment
                    </button>
                    {user && (
                      <Link
                        to={`/freelancers/${user.id}`}
                        className="fh-btn px-4 py-2.5 text-sm font-semibold text-neutral-900 border border-neutral-300 rounded-lg hover:bg-neutral-50"
                      >
                        View Updated Profile
                      </Link>
                    )}
                  </div>
                </motion.div>
              ) : loadingQuestions ? (
              <div className="p-8 bg-white border border-neutral-200 rounded-xl">
                <Spinner label={`Loading ${selectedSkill} assessment...`} />
              </div>
            ) : questions.length === 0 ? (
              <div className="p-8 bg-white border border-neutral-200 rounded-xl text-sm text-neutral-600 fh-animate-fade-in">
                No assessment questions are currently available for {selectedSkill}. Please choose another skill track above.
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-6">
                {error && (
                  <div className="p-4 text-sm text-red-800 bg-red-50 border border-red-200 rounded-xl fh-animate-fade-in">
                    {error}
                  </div>
                )}
                {!user && (
                  <div className="p-4 text-xs text-purple-900 bg-purple-50 border border-purple-200 rounded-xl flex items-center justify-between gap-4">
                    <span>Sign in as a Freelancer to submit answers and record your verified score.</span>
                    <Link to="/login" className="font-semibold text-purple-700 underline whitespace-nowrap">
                      Log In →
                    </Link>
                  </div>
                )}

                {questions.map((q, idx) => (
                  <div
                    key={q.id}
                    className="p-6 bg-white border border-neutral-200 rounded-xl space-y-4 fh-animate-fade-up"
                    style={{ '--fh-delay': `${Math.min(idx, 5) * 50}ms` } as React.CSSProperties}
                  >
                    <div className="flex items-center justify-between text-xs text-neutral-500">
                      <span className="font-semibold text-purple-700">
                        Question {idx + 1} · {q.type.replace('_', ' ')}
                      </span>
                      <span>Difficulty: {q.difficulty}</span>
                    </div>
                    <p className="text-sm font-semibold text-neutral-900 leading-relaxed">{q.prompt}</p>

                    {q.type === 'mcq' && q.options ? (
                      <div className="space-y-2.5">
                        {q.options.map((opt, oIdx) => (
                          <label
                            key={opt}
                            className={`flex items-start gap-3 p-3.5 border rounded-lg cursor-pointer transition-colors ${
                              answers[q.id] === oIdx
                                ? 'border-purple-700 bg-purple-50'
                                : 'border-neutral-200 hover:border-neutral-300'
                            }`}
                          >
                            <input
                              type="radio"
                              name={q.id}
                              checked={answers[q.id] === oIdx}
                              onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: oIdx }))}
                              className="mt-0.5 accent-purple-700"
                            />
                            <span className="text-sm text-neutral-800">{opt}</span>
                          </label>
                        ))}
                      </div>
                    ) : (
                      <FormField
                        label={q.type === 'coding' ? 'Code Solution' : 'Your Written Response'}
                        htmlFor={`ans-${q.id}`}
                        hint={`Evaluated on: ${q.rubricNotes}`}
                      >
                        <textarea
                          id={`ans-${q.id}`}
                          rows={q.type === 'coding' ? 6 : 4}
                          value={
                            typeof answers[q.id] === 'string'
                              ? (answers[q.id] as string)
                              : q.starterCode || ''
                          }
                          onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                          placeholder="Write your detailed technical answer..."
                          className={`${textareaClassName} ${q.type === 'coding' ? 'font-mono text-xs' : ''}`}
                        />
                      </FormField>
                    )}
                  </div>
                ))}

                <button
                  type="submit"
                  disabled={submitting || user?.accountType !== 'freelancer'}
                  className="fh-btn px-6 h-11 text-sm font-semibold text-white bg-purple-700 rounded-lg hover:bg-purple-800 disabled:opacity-50"
                >
                  {submitting ? 'Evaluating Assessment...' : `Submit ${selectedSkill} Assessment`}
                </button>
              </form>
            )}
            </AnimatePresence>
          </div>

          {/* Assessment History */}
          <div className="lg:col-span-4 space-y-6">
            <div className="p-6 bg-white border border-neutral-200 rounded-xl">
              <h2 className="font-display text-base font-bold text-neutral-900 mb-3">
                Assessment History
              </h2>
              {!user ? (
                <p className="text-xs text-neutral-600">Log in as a freelancer to view past attempts.</p>
              ) : history.length === 0 ? (
                <p className="text-xs text-neutral-600">No assessments submitted yet.</p>
              ) : (
                <ul className="divide-y divide-neutral-100">
                  {history.map((item) => (
                    <li key={item.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-semibold text-neutral-900">{item.skill}</p>
                        <p className="text-neutral-500">
                          {item.level} · {new Date(item.takenAt).toLocaleDateString()}
                        </p>
                      </div>
                      <span className="font-mono text-sm font-bold text-purple-700 tabular-nums">
                        {item.score}%
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="p-6 bg-neutral-50 border border-neutral-200 rounded-xl text-xs text-neutral-600 space-y-2">
              <p className="font-semibold text-neutral-900">Next Step: AI Interview</p>
              <p className="leading-relaxed">
                Pair your skill test with a structured AI Interview evaluation to explain your architecture choices in your own words.
              </p>
              <Link to="/ai-interview" className="inline-block font-semibold text-purple-700 hover:underline pt-1">
                Go to AI Interview →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
