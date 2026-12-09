import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Monitor, MonitorCheck, AlertTriangle, ShieldAlert, XCircle, Clock } from 'lucide-react';
import { WorkspaceLayout, PublicLayout } from '../components/Layout';
import { FormField, selectClassName, textareaClassName } from '../components/FormField';
import { AnimatedProgressBar } from '../components/MotionPrimitives';
import { useAuth } from '../context/AuthContext';
import { apiFetch, resolveApiUrl } from '../lib/api';
import type { InterviewAssessmentSummary, InterviewSession } from '../types';

const INTERVIEW_TRACKS: Record<string, string[]> = {
  'Full-Stack Web Engineering': [
    'How do you design an authentication and role-based authorization boundary between a React SPA and an Express + MongoDB backend?',
    'Describe how you diagnose and resolve slow database queries in an application experiencing sudden growth.',
    'Explain a technical trade-off you would make when shipping a client MVP under a tight two-week deadline without compromising security.',
  ],
  'Frontend React & UI/UX Systems': [
    'How do you keep complex multi-step forms accessible, keyboard-navigable, and free of focus-loss bugs in React?',
    'How do you structure CSS layouts and typography so dashboards remain clear at both 1440px desktop and 375px mobile widths?',
    'When reviewing a slow React page, what profiling steps and optimizations do you prioritize first?',
  ],
  'Backend Node.js & MongoDB Architecture': [
    'When designing MongoDB schemas for projects and proposals, how do you decide between embedding documents versus referencing separate collections?',
    'What safeguards do you implement on file upload and user-input API endpoints to prevent injection and path traversal?',
    'How do you structure rate limiting, error handling, and audit logging in a production Express API?',
  ],
};

type InterviewPhase = 'setup' | 'active' | 'terminating';

export function AIInterviewPage() {
  const { user, token, freelancerProfile, refreshMe, logout } = useAuth();
  const navigate = useNavigate();
  const trackNames = Object.keys(INTERVIEW_TRACKS);

  const [track, setTrack] = useState(trackNames[0]);
  const [answers, setAnswers] = useState<string[]>(['', '', '']);
  const [phase, setPhase] = useState<InterviewPhase>('setup');
  const [startingSession, setStartingSession] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [screenSharingActive, setScreenSharingActive] = useState(false);
  const [activeSession, setActiveSession] = useState<InterviewSession | null>(null);
  const [sessionsHistory, setSessionsHistory] = useState<InterviewSession[]>([]);
  const [error, setError] = useState('');
  const [warningBanner, setWarningBanner] = useState('');
  const [evaluation, setEvaluation] = useState<InterviewAssessmentSummary | null>(
    freelancerProfile?.interviewAssessment ?? null
  );

  const streamRef = useRef<MediaStream | null>(null);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const activeSessionRef = useRef<InterviewSession | null>(null);
  const tokenRef = useRef<string | null>(token);
  const sessionAuthTokenRef = useRef<string | null>(null);
  const terminatingRef = useRef(false);
  const trackEndedHandlerRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    tokenRef.current = token;
  }, [token]);

  useEffect(() => {
    if (freelancerProfile?.interviewAssessment) {
      setEvaluation(freelancerProfile.interviewAssessment);
    }
  }, [freelancerProfile?.interviewAssessment]);

  const loadSessionHistory = useCallback(async () => {
    if (!token || user?.accountType !== 'freelancer') return;
    try {
      const res = await apiFetch<{ sessions: InterviewSession[] }>('/api/ai-interview/sessions', {
        token,
      });
      setSessionsHistory(res.sessions);
    } catch {
      // Non-blocking history load
    }
  }, [token, user?.accountType]);

  useEffect(() => {
    loadSessionHistory();
  }, [loadSessionHistory]);

  const stopMediaStream = useCallback(() => {
    const stream = streamRef.current;
    if (stream) {
      for (const mediaTrack of stream.getTracks()) {
        if (trackEndedHandlerRef.current) {
          mediaTrack.removeEventListener('ended', trackEndedHandlerRef.current);
        }
        try {
          mediaTrack.stop();
        } catch {
          // Ignore track stop errors
        }
      }
      streamRef.current = null;
    }
    trackEndedHandlerRef.current = null;
    if (previewVideoRef.current) {
      previewVideoRef.current.srcObject = null;
    }
    setScreenSharingActive(false);
  }, []);

  const sendInterruptKeepalive = useCallback(
    (sessionId: string, authToken: string, status: 'interrupted' | 'terminated', reason: string) => {
      return fetch(resolveApiUrl(`/api/ai-interview/sessions/${sessionId}/interrupt`), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ status, reason }),
        keepalive: true,
      }).catch(() => undefined);
    },
    []
  );

  const interruptAndRedirect = useCallback(
    async (
      status: 'interrupted' | 'terminated',
      reason: string,
      userMessage: string,
      delayMs = 900
    ) => {
      if (terminatingRef.current) return;
      const session = activeSessionRef.current;
      const activeToken = sessionAuthTokenRef.current ?? tokenRef.current;
      if (!session) return;

      terminatingRef.current = true;
      activeSessionRef.current = null;
      sessionAuthTokenRef.current = null;

      stopMediaStream();
      setActiveSession(null);
      setPhase('terminating');
      setWarningBanner(userMessage);

      try {
        window.sessionStorage.setItem('fh_interview_notice', userMessage);
      } catch {
        // Ignore storage errors
      }

      if (activeToken) {
        await Promise.race([
          sendInterruptKeepalive(session.id, activeToken, status, reason),
          new Promise((resolve) => setTimeout(resolve, 1400)),
        ]);
      }

      logout();

      setTimeout(() => {
        navigate('/login', {
          replace: true,
          state: { interviewNotice: userMessage },
        });
      }, delayMs);
    },
    [logout, navigate, sendInterruptKeepalive, stopMediaStream]
  );

  // Bind MediaStream to live preview video when session becomes active
  useEffect(() => {
    if (phase === 'active' && previewVideoRef.current && streamRef.current) {
      previewVideoRef.current.srcObject = streamRef.current;
      previewVideoRef.current.play().catch(() => {});
    }
  }, [phase]);

  // Monitor active interview session for screen share stop, navigation away, tab close, or unmount
  useEffect(() => {
    if (phase !== 'active') return;

    const intervalId = window.setInterval(() => {
      if (terminatingRef.current || !activeSessionRef.current) return;
      const stream = streamRef.current;
      const hasLiveVideo = Boolean(
        stream &&
          stream.active &&
          stream.getVideoTracks().some((vt) => vt.readyState === 'live')
      );
      if (!hasLiveVideo) {
        void interruptAndRedirect(
          'interrupted',
          'Screen sharing stopped',
          'Screen sharing stopped during your AI interview. The session was interrupted and you must log in again to start a new session.'
        );
      }
    }, 1000);

    const handleDocumentClickCapture = (e: MouseEvent) => {
      if (terminatingRef.current || !activeSessionRef.current) return;
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;
      const href = anchor.getAttribute('href');
      if (!href || href.startsWith('#')) return;

      e.preventDefault();
      e.stopPropagation();
      void interruptAndRedirect(
        'interrupted',
        'Page exited',
        'You navigated away from the active AI interview. The session was terminated and you must log in again.',
        250
      );
    };

    const handlePopState = () => {
      if (terminatingRef.current || !activeSessionRef.current) return;
      void interruptAndRedirect(
        'interrupted',
        'Page exited',
        'You left the active AI interview page. The session was terminated and you must log in again.',
        250
      );
    };

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!activeSessionRef.current || terminatingRef.current) return;
      e.preventDefault();
      e.returnValue = '';
    };

    const handlePageHide = () => {
      const session = activeSessionRef.current;
      const activeToken = sessionAuthTokenRef.current ?? tokenRef.current;
      if (!session || terminatingRef.current) return;

      terminatingRef.current = true;
      activeSessionRef.current = null;
      sessionAuthTokenRef.current = null;
      const notice =
        'Your AI interview session ended because the interview page was closed. Please log in again to continue.';
      try {
        window.sessionStorage.setItem('fh_interview_notice', notice);
      } catch {
        // Ignore storage errors
      }
      if (activeToken) {
        void sendInterruptKeepalive(session.id, activeToken, 'interrupted', 'Page exited');
      }
      stopMediaStream();
      logout();
    };

    document.addEventListener('click', handleDocumentClickCapture, true);
    window.addEventListener('popstate', handlePopState);
    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('click', handleDocumentClickCapture, true);
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [phase, interruptAndRedirect, logout, sendInterruptKeepalive, stopMediaStream]);

  // Safety cleanup if component unmounts unexpectedly while an interview session is active
  useEffect(() => {
    return () => {
      const session = activeSessionRef.current;
      const activeToken = sessionAuthTokenRef.current ?? tokenRef.current;
      if (session && !terminatingRef.current) {
        terminatingRef.current = true;
        activeSessionRef.current = null;
        sessionAuthTokenRef.current = null;
        const notice =
          'Your AI interview session was terminated because you left the interview page. Please log in again to continue.';
        try {
          window.sessionStorage.setItem('fh_interview_notice', notice);
        } catch {
          // Ignore storage errors
        }
        if (activeToken) {
          void sendInterruptKeepalive(session.id, activeToken, 'interrupted', 'Page exited');
        }
        stopMediaStream();
        logout();
      } else {
        stopMediaStream();
      }
    };
  }, [logout, sendInterruptKeepalive, stopMediaStream]);

  const handleEnableScreenShareAndStart = async () => {
    if (!token || user?.accountType !== 'freelancer') {
      setError('Please log in as a Freelancer to start an authorized AI Interview session.');
      return;
    }

    setError('');
    setWarningBanner('');
    setStartingSession(true);
    terminatingRef.current = false;

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getDisplayMedia !== 'function'
    ) {
      setError(
        'Screen sharing is required for the AI Interview, but your current browser does not support screen capture.'
      );
      setStartingSession(false);
      return;
    }

    let stream: MediaStream | null = null;
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          frameRate: { ideal: 15, max: 30 },
        },
        audio: false,
      });

      const videoTrack = stream.getVideoTracks()[0];
      if (!videoTrack || videoTrack.readyState !== 'live') {
        for (const t of stream.getTracks()) t.stop();
        setError('Screen sharing did not start. Please share a screen or window to begin the interview.');
        setStartingSession(false);
        return;
      }

      const startRes = await apiFetch<{ session: InterviewSession }>('/api/ai-interview/sessions/start', {
        method: 'POST',
        token,
        body: {
          track,
          screenSharingActive: true,
        },
      });

      const onEnded = () => {
        void interruptAndRedirect(
          'interrupted',
          'Screen sharing stopped',
          'Screen sharing stopped during your AI interview. The session was interrupted and you must log in again to start a new session.'
        );
      };

      trackEndedHandlerRef.current = onEnded;
      videoTrack.addEventListener('ended', onEnded);

      streamRef.current = stream;
      activeSessionRef.current = startRes.session;
      sessionAuthTokenRef.current = token;
      setActiveSession(startRes.session);
      setScreenSharingActive(true);
      setAnswers(['', '', '']);
      setPhase('active');
      await loadSessionHistory();
    } catch (err) {
      if (stream) {
        for (const t of stream.getTracks()) {
          try {
            t.stop();
          } catch {
            // Ignore cleanup errors
          }
        }
      }
      const message =
        err instanceof DOMException && (err.name === 'NotAllowedError' || err.name === 'AbortError')
          ? 'Screen sharing permission was denied or cancelled. Screen sharing is mandatory before starting the AI interview.'
          : err instanceof Error
            ? err.message
            : 'Unable to enable screen sharing. Please grant permission to start the interview.';
      setError(message);
    } finally {
      setStartingSession(false);
    }
  };

  const handleCancelInterview = () => {
    void interruptAndRedirect(
      'terminated',
      'Interview cancelled',
      'Your AI interview session was cancelled. Please log in again before starting a new authorized session.',
      300
    );
  };

  const questions = INTERVIEW_TRACKS[track] ?? [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !activeSession) {
      setError('An active authorized interview session is required.');
      return;
    }

    const hasLiveShare = Boolean(
      streamRef.current &&
        streamRef.current.active &&
        streamRef.current.getVideoTracks().some((vt) => vt.readyState === 'live')
    );

    if (!hasLiveShare || !screenSharingActive) {
      await interruptAndRedirect(
        'interrupted',
        'Screen sharing stopped',
        'Screen sharing stopped before submission. Your interview was interrupted and you must log in again.'
      );
      return;
    }

    if (answers.some((a) => a.trim().length < 20)) {
      setError('Please write thoughtful responses (at least 20 characters) for all 3 interview questions.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const res = await apiFetch<{
        evaluation: InterviewAssessmentSummary;
        session: InterviewSession;
      }>('/api/ai-interview/evaluate', {
        method: 'POST',
        token,
        body: {
          sessionId: activeSession.id,
          track,
          screenSharingActive: true,
          responses: questions.map((question, idx) => ({
            question,
            answer: answers[idx],
          })),
        },
      });

      activeSessionRef.current = null;
      sessionAuthTokenRef.current = null;
      stopMediaStream();
      setActiveSession(null);
      setEvaluation(res.evaluation);
      setPhase('setup');
      await refreshMe();
      await loadSessionHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete AI interview evaluation.');
    } finally {
      setSubmitting(false);
    }
  };

  const content = (
    <div className="max-w-4xl space-y-8">
      <div>
        <p className="text-sm font-semibold text-purple-700 mb-1">Proctored Technical Evaluation</p>
        <h2 className="font-display text-2xl font-bold text-neutral-900">AI Interview Assessment</h2>
        <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
          Answer three structured engineering or design prompts for your chosen specialty while sharing your screen. Evaluated scores are saved directly to your verified freelancer profile for clients.
        </p>
      </div>

      <AnimatePresence>
        {warningBanner && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="p-5 bg-red-50 border border-red-300 rounded-xl flex items-start gap-3 text-red-900"
            role="alert"
          >
            <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-sm font-bold">Interview Session Terminated</p>
              <p className="text-sm leading-relaxed">{warningBanner}</p>
              <p className="text-xs text-red-700 font-medium">Redirecting to Login page...</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {evaluation && phase === 'setup' && (
          <motion.div
            key={evaluation.evaluatedAt}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="p-6 bg-white border border-purple-200 rounded-xl space-y-4"
          >
            <div className="space-y-3 pb-4 border-b border-neutral-100">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-purple-700">Saved Interview Score</p>
                  <h3 className="font-display text-lg font-bold text-neutral-900">{evaluation.track}</h3>
                </div>
                <span className="font-mono text-2xl font-bold text-purple-700 tabular-nums">
                  {evaluation.score}/100
                </span>
              </div>
              <AnimatedProgressBar
                percent={evaluation.score}
                tone={evaluation.score >= 75 ? 'emerald' : 'purple'}
                label={`Interview score ${evaluation.score}%`}
              />
            </div>
            <p className="text-sm text-neutral-700 leading-relaxed">{evaluation.summary}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <p className="font-semibold text-neutral-900 mb-1.5">Demonstrated Strengths</p>
                <ul className="list-disc pl-4 space-y-1 text-neutral-700">
                  {evaluation.strengths.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="font-semibold text-neutral-900 mb-1.5">Recommended Growth Areas</p>
                <ul className="list-disc pl-4 space-y-1 text-neutral-700">
                  {evaluation.growthAreas.map((g) => (
                    <li key={g}>{g}</li>
                  ))}
                </ul>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {!user ? (
        <div className="p-6 bg-white border border-neutral-200 rounded-xl text-sm text-neutral-700 flex items-center justify-between gap-4">
          <span>Sign in as a Freelancer to authorize and complete your AI Interview evaluation.</span>
          <Link to="/login" className="fh-btn px-4 py-2 text-xs font-semibold text-white bg-purple-700 rounded-lg hover:bg-purple-800 whitespace-nowrap">
            Log In
          </Link>
        </div>
      ) : user.accountType !== 'freelancer' ? (
        <div className="p-6 bg-white border border-neutral-200 rounded-xl text-sm text-neutral-700">
          AI Interviews are available for Freelancer accounts. Switch to a freelancer account to take an interview.
        </div>
      ) : phase === 'terminating' ? (
        <div className="p-7 bg-white border border-red-200 rounded-xl text-sm text-neutral-700">
          Closing interview session and returning to login...
        </div>
      ) : phase === 'setup' ? (
        <div className="p-7 bg-white border border-neutral-200 rounded-xl space-y-6 fh-animate-fade-up">
          {error && (
            <div className="p-4 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg fh-animate-fade-in" role="alert">
              {error}
            </div>
          )}

          <FormField label="Select Interview Track" htmlFor="iv-track">
            <select
              id="iv-track"
              value={track}
              onChange={(e) => {
                setTrack(e.target.value);
                setAnswers(['', '', '']);
              }}
              className={selectClassName}
            >
              {trackNames.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </FormField>

          {/* Screen-Sharing Permission Gate */}
          <div className="p-5 bg-neutral-50 border border-neutral-200 rounded-xl space-y-4">
            <div className="flex items-start gap-3">
              <Monitor className="w-5 h-5 text-purple-700 shrink-0 mt-0.5" />
              <div className="space-y-1.5">
                <h3 className="font-display text-base font-bold text-neutral-900">
                  Mandatory Screen Sharing Required
                </h3>
                <p className="text-xs text-neutral-600 leading-relaxed">
                  To protect assessment integrity, you must enable live screen sharing before the interview questions unlock. Your session is tracked on the server from start to completion.
                </p>
              </div>
            </div>

            <div className="p-4 bg-white border border-neutral-200 rounded-lg space-y-2 text-xs text-neutral-700">
              <p className="font-semibold text-neutral-900 flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
                <span>Session Rules Before You Begin</span>
              </p>
              <ul className="list-disc pl-5 space-y-1">
                <li>Screen sharing must remain active until you submit all interview answers.</li>
                <li>Stopping screen sharing, cancelling, closing the tab, or navigating to another page immediately terminates the interview.</li>
                <li>Any interrupted session is saved in the database and signs you out to the Login page.</li>
              </ul>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleEnableScreenShareAndStart}
                disabled={startingSession}
                className="fh-btn inline-flex items-center gap-2 px-5 h-11 text-sm font-semibold text-white bg-purple-700 rounded-lg hover:bg-purple-800 disabled:opacity-60 whitespace-nowrap"
              >
                <MonitorCheck className="w-4 h-4" />
                <span>
                  {startingSession ? 'Requesting Screen Share...' : 'Enable Screen Sharing & Start Interview'}
                </span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Active Screen-Sharing Status Bar */}
          <div className="p-5 bg-white border border-emerald-300 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-24 h-16 rounded-lg overflow-hidden border border-neutral-200 bg-neutral-900 shrink-0">
                <video
                  ref={previewVideoRef}
                  muted
                  autoPlay
                  playsInline
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                  <MonitorCheck className="w-4 h-4 text-emerald-700" />
                  <span>Screen Sharing Active</span>
                </div>
                <p className="text-sm font-bold text-neutral-900">{track}</p>
                <p className="text-xs text-neutral-500">
                  Started {activeSession ? new Date(activeSession.startedAt).toLocaleTimeString() : 'now'} · Stay on this page until submitted
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleCancelInterview}
              disabled={submitting}
              className="fh-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-red-700 border border-red-300 rounded-lg hover:bg-red-50 whitespace-nowrap shrink-0 self-start sm:self-center"
            >
              <XCircle className="w-4 h-4" />
              <span>Cancel & Exit Interview</span>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-7 bg-white border border-neutral-200 rounded-xl space-y-6 fh-animate-fade-up">
            {error && (
              <div className="p-4 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg fh-animate-fade-in" role="alert">
                {error}
              </div>
            )}

            {questions.map((question, idx) => (
              <FormField
                key={question}
                label={`Question ${idx + 1}: ${question}`}
                htmlFor={`iv-q-${idx}`}
                required
              >
                <textarea
                  id={`iv-q-${idx}`}
                  rows={4}
                  value={answers[idx] ?? ''}
                  onChange={(e) => {
                    const next = [...answers];
                    next[idx] = e.target.value;
                    setAnswers(next);
                  }}
                  placeholder="Explain your approach clearly with concrete technical reasoning..."
                  className={textareaClassName}
                />
              </FormField>
            ))}

            <button
              type="submit"
              disabled={submitting || !screenSharingActive}
              className="fh-btn px-6 h-11 text-sm font-semibold text-white bg-purple-700 rounded-lg hover:bg-purple-800 disabled:opacity-60"
            >
              {submitting ? 'Evaluating Interview...' : 'Submit Interview for Evaluation'}
            </button>
          </form>
        </div>
      )}

      {/* Recorded Interview Sessions Log */}
      {user?.accountType === 'freelancer' && phase === 'setup' && (
        <div className="p-6 bg-white border border-neutral-200 rounded-xl space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-neutral-900">
              Interview Session History
            </h3>
            <span className="text-xs text-neutral-500 font-mono tabular-nums">
              {sessionsHistory.length} recorded
            </span>
          </div>
          {sessionsHistory.length === 0 ? (
            <p className="text-xs text-neutral-600">No interview sessions started yet.</p>
          ) : (
            <div className="divide-y divide-neutral-100">
              {sessionsHistory.slice(0, 6).map((s) => (
                <div key={s.id} className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div className="space-y-0.5">
                    <p className="font-semibold text-neutral-900">{s.track}</p>
                    <p className="text-neutral-500 inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      <span>
                        {new Date(s.startedAt).toLocaleString()}
                        {s.interruptionReason ? ` · Reason: ${s.interruptionReason}` : ''}
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`font-semibold capitalize ${
                        s.status === 'completed'
                          ? 'text-emerald-700'
                          : s.status === 'interrupted' || s.status === 'terminated'
                            ? 'text-red-700'
                            : 'text-purple-700'
                      }`}
                    >
                      {s.status}
                    </span>
                    {s.score !== null && (
                      <span className="font-mono font-bold text-neutral-900 tabular-nums">
                        {s.score}/100
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );

  if (user) {
    return (
      <WorkspaceLayout title="AI Interview" breadcrumb="Freelancer / Interview Assessment">
        {content}
      </WorkspaceLayout>
    );
  }

  return (
    <PublicLayout>
      <div className="max-w-5xl mx-auto px-6 py-12">{content}</div>
    </PublicLayout>
  );
}
