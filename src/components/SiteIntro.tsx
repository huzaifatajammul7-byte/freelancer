import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  BadgeCheck,
  Briefcase,
  FileText,
  Gauge,
  MessageSquare,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

const INTRO_SECONDS = 20;

const highlights = [
  {
    icon: Gauge,
    title: 'Verified Skill Assessments',
    body: 'Freelancers take skill-specific tests with multiple-choice fundamentals, debugging scenarios and coding prompts, then receive rubric feedback and a transparent 0–100 score.',
  },
  {
    icon: Sparkles,
    title: 'Structured AI Interview',
    body: 'A guided interview evaluates communication and reasoning, producing an interview score that sits next to assessment results on every profile.',
  },
  {
    icon: BadgeCheck,
    title: 'Clear Verification Labels',
    body: 'Profiles show the exact trust state — AI Assessed, Evidence Checked, Human Reviewed or Not Verified — so clients know precisely what has been checked.',
  },
  {
    icon: FileText,
    title: 'Portfolio & Real Work Samples',
    body: 'Freelancers publish portfolio projects, CV details, skills, hourly rates and availability, giving beginners a fair way to stand out beyond review counts.',
  },
  {
    icon: Briefcase,
    title: 'Moderated Projects & Comparison',
    body: 'Every client brief passes admin moderation before going live, and applicants are compared side by side by score, portfolio, proposal and pricing.',
  },
  {
    icon: ShieldCheck,
    title: 'Contracts, Reviews & Zero Fakes',
    body: 'Proposals move through a real awarded contract before completion. Completed project counts and reviews unlock only after delivery is confirmed.',
  },
  {
    icon: MessageSquare,
    title: 'Messaging & Notifications',
    body: 'Clients and freelancers coordinate inside the workspace with direct messages, notifications and support, without sharing personal contact details.',
  },
  {
    icon: Briefcase,
    title: 'One Workspace, Two Roles',
    body: 'Freelancers manage profile, portfolio, assessments and proposals. Clients post projects, review applicants, award work and track delivery from a single dashboard.',
  },
];

export function SiteIntro() {
  const [secondsLeft, setSecondsLeft] = useState(INTRO_SECONDS);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSecondsLeft((s) => (s <= 1 ? 0 : s - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (secondsLeft > 0) return;
    setVisible(false);
  }, [secondsLeft]);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  const progress = ((INTRO_SECONDS - secondsLeft) / INTRO_SECONDS) * 100;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="site-intro"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-[100] overflow-y-auto bg-purple-950 text-white"
          role="dialog"
          aria-modal="true"
          aria-label="FreelanceHub introduction"
        >
          <div className="min-h-full w-full bg-[radial-gradient(circle_at_20%_0%,rgba(139,92,246,0.35),transparent_55%),radial-gradient(circle_at_85%_100%,rgba(76,29,149,0.6),transparent_50%)]">
            <div className="max-w-6xl mx-auto px-6 py-10 lg:py-14 flex flex-col gap-10">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-lg bg-white text-purple-950 font-display font-bold flex items-center justify-center">
                    FH
                  </span>
                  <span className="font-display text-xl font-bold">FreelanceHub</span>
                </div>
                <p className="font-mono text-xs uppercase tracking-[0.2em] text-purple-300">
                  Merit-Based Freelancing Marketplace
                </p>
              </div>

              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                className="max-w-3xl"
              >
                <h1 className="font-display text-[clamp(1.9rem,4vw,3.25rem)] font-bold leading-[1.1]">
                  Welcome to FreelanceHub — where skill is proven, not guessed.
                </h1>
                <p className="mt-4 text-sm md:text-base text-purple-200 leading-relaxed">
                  FreelanceHub is a freelancing marketplace built on verifiable merit. Independent
                  specialists are evaluated through practical skill tests, portfolio evidence,
                  structured AI interviews and moderated project delivery, so clients compare real
                  capability instead of star averages, while new freelancers get a fair start.
                  Here is everything the platform covers before you step in.
                </p>
              </motion.div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {highlights.map((item, index) => {
                  const Icon = item.icon;
                  return (
                    <motion.div
                      key={item.title}
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1], delay: 0.08 + index * 0.05 }}
                      className="p-5 rounded-xl border border-purple-400/25 bg-white/5 backdrop-blur-sm"
                    >
                      <Icon className="w-5 h-5 text-purple-200" />
                      <h2 className="mt-3 font-display text-sm font-bold text-white leading-snug">
                        {item.title}
                      </h2>
                      <p className="mt-1.5 text-xs text-purple-200/90 leading-relaxed">{item.body}</p>
                    </motion.div>
                  );
                })}
              </div>

              <div className="mt-auto pt-2 border-t border-purple-400/25">
                <div className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between text-xs text-purple-200 mb-2">
                      <span className="font-semibold uppercase tracking-wide">Entering the platform</span>
                      <span className="font-mono tabular-nums">
                        {secondsLeft > 0 ? `${secondsLeft}s remaining` : 'Loading…'}
                      </span>
                    </div>
                    <div
                      className="h-1.5 w-full rounded-full bg-white/15 overflow-hidden"
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={INTRO_SECONDS}
                      aria-valuenow={INTRO_SECONDS - secondsLeft}
                      aria-label="Intro countdown"
                    >
                      <div
                        className="h-full bg-purple-300 transition-[width] duration-1000 ease-linear"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setVisible(false)}
                    className="fh-btn inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-purple-950 bg-white rounded-lg hover:bg-purple-100 whitespace-nowrap shrink-0"
                  >
                    <span>Skip intro & enter site</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
