import express from 'express';
import { GoogleGenAI, Type } from '@google/genai';
import { db } from '../db/database.ts';
import {
  requireAuth,
  requireRole,
  assertPlainString,
  type AuthenticatedRequest,
} from '../middleware/security.ts';
import type { AssessmentLevel, AssessmentQuestion, InterviewSession } from '../types.ts';

const router = express.Router();

function levelFromScore(score: number): AssessmentLevel {
  if (score >= 90) return 'Expert';
  if (score >= 75) return 'Advanced';
  if (score >= 55) return 'Intermediate';
  return 'Foundational';
}

const RUBRIC_KEYWORDS = [
  'because',
  'trade-off',
  'tradeoff',
  'security',
  'token',
  'test',
  'index',
  'query',
  'performance',
  'scale',
  'cache',
  'error',
  'api',
  'component',
  'state',
  'schema',
  'validate',
  'deploy',
  'accessib',
  'latency',
  'database',
  'edge case',
];

/**
 * Deterministic, on-platform evaluation used when the live AI model is not
 * configured or the AI call fails. Scores answer depth and technical coverage
 * so that onboarding never becomes permanently blocked by a missing API key.
 */
function evaluateInterviewLocally(
  responses: unknown[],
  track: string
): { score: number; summary: string; strengths: string[]; growthAreas: string[] } {
  const answers = responses
    .slice(0, 5)
    .map((item) => {
      const record =
        typeof item === 'object' && item !== null ? (item as Record<string, unknown>) : {};
      return assertPlainString(record.answer, 2500);
    })
    .filter((answer) => answer.length > 0);

  if (answers.length === 0) {
    return {
      score: 0,
      summary: 'No interview answers were submitted, so no evaluation could be produced.',
      strengths: [],
      growthAreas: ['Answer each interview question with concrete written reasoning.'],
    };
  }

  const combined = answers.join(' ').toLowerCase();
  const totalChars = answers.reduce((sum, answer) => sum + answer.length, 0);
  const averageLength = totalChars / answers.length;
  const matchedKeywords = RUBRIC_KEYWORDS.filter((keyword) => combined.includes(keyword));

  const depthPoints = Math.min(35, Math.round((averageLength / 320) * 35));
  const coveragePoints = Math.min(25, matchedKeywords.length * 3);
  const structurePoints = Math.min(15, answers.filter((answer) => answer.length >= 80).length * 4);
  const score = Math.max(0, Math.min(100, 40 + depthPoints + coveragePoints + structurePoints));

  return {
    score,
    summary: `Rubric-based evaluation of ${answers.length} ${track} answer(s), measuring explanation depth and technical coverage. Live AI scoring was unavailable for this submission.`,
    strengths: [
      `Answered ${answers.length} of the interview prompts with written reasoning.`,
      averageLength >= 200
        ? 'Detailed, implementation-level explanations.'
        : 'Direct, focused answers.',
      matchedKeywords.length > 0
        ? `Covered core concepts: ${matchedKeywords.slice(0, 3).join(', ')}.`
        : 'Showed willingness to reason through unfamiliar problems.',
    ],
    growthAreas: [
      matchedKeywords.length >= 4
        ? 'Add measurable outcomes and explicit trade-off comparisons.'
        : 'Reference concrete tools, trade-offs, and metrics in each answer.',
      'Close every answer with how you would validate the solution.',
    ],
  };
}

function sanitizeQuestionForClient(q: AssessmentQuestion) {
  return {
    id: q.id,
    skill: q.skill,
    type: q.type,
    difficulty: q.difficulty,
    prompt: q.prompt,
    options: q.options ?? null,
    starterCode: q.starterCode ?? null,
    rubricNotes: q.rubricNotes,
  };
}

router.get('/skills', (_req, res) => {
  res.json({ skills: db.state.skills });
});

router.get('/assessments', (req, res) => {
  const skill = typeof req.query.skill === 'string' ? req.query.skill.trim().toLowerCase() : '';
  const list = skill
    ? db.state.assessments.filter((q) => q.skill.toLowerCase() === skill)
    : db.state.assessments;
  res.json({ questions: list.map(sanitizeQuestionForClient) });
});

router.get('/assessments/history', requireAuth, (req: AuthenticatedRequest, res) => {
  const results = db.state.assessmentResults.filter((r) => r.userId === req.auth!.userId);
  res.json({ results });
});

router.post('/assessments/submit', requireAuth, requireRole('freelancer'), (req: AuthenticatedRequest, res) => {
  const skill = assertPlainString(req.body?.skill, 60);
  const answers = req.body?.answers && typeof req.body.answers === 'object' ? (req.body.answers as Record<string, unknown>) : null;

  if (!skill || !answers) {
    res.status(400).json({ error: 'Skill name and answers are required.' });
    return;
  }

  const questions = db.state.assessments.filter((q) => q.skill.toLowerCase() === skill.toLowerCase());
  if (questions.length === 0) {
    res.status(404).json({ error: 'No assessment questions found for the selected skill.' });
    return;
  }

  let earnedPoints = 0;
  let correctCount = 0;
  const breakdown = questions.map((q) => {
    const rawAns = answers[q.id];
    if (q.type === 'mcq') {
      const selectedIdx = typeof rawAns === 'number' ? rawAns : Number(rawAns);
      const passed = Number.isFinite(selectedIdx) && selectedIdx === q.correctOptionIndex;
      if (passed) {
        earnedPoints += 1;
        correctCount += 1;
      }
      return {
        questionId: q.id,
        type: q.type,
        passed,
        feedback: passed ? 'Correct answer.' : `Expected: ${q.options?.[q.correctOptionIndex ?? 0] ?? q.rubricNotes}`,
      };
    }

    const textAns = typeof rawAns === 'string' ? rawAns.trim() : '';
    const lower = textAns.toLowerCase();
    const keywords = q.expectedKeywords ?? [];
    const matchedKeywords = keywords.filter((kw) => lower.includes(kw.toLowerCase()));
    const hasSubstantialResponse = textAns.length >= 25;
    const minKeywordHits = Math.max(1, Math.ceil(keywords.length * 0.4));
    const passed = hasSubstantialResponse && (keywords.length === 0 || matchedKeywords.length >= minKeywordHits);

    if (passed) {
      earnedPoints += 1;
      correctCount += 1;
    } else if (hasSubstantialResponse && matchedKeywords.length > 0) {
      earnedPoints += 0.5;
    }

    return {
      questionId: q.id,
      type: q.type,
      passed,
      feedback: passed
        ? `Meets rubric criteria (${q.rubricNotes})`
        : `Needs stronger technical detail. Rubric: ${q.rubricNotes}`,
    };
  });

  const score = Math.round((earnedPoints / questions.length) * 100);
  const level = levelFromScore(score);

  const result = {
    id: db.newId('ar'),
    userId: req.auth!.userId,
    skill: questions[0].skill,
    score,
    level,
    totalQuestions: questions.length,
    correctCount,
    breakdown,
    takenAt: new Date().toISOString(),
  };

  db.state.assessmentResults.unshift(result);

  const profile = db.state.freelancerProfiles.find((p) => p.userId === req.auth!.userId);
  if (profile) {
    const userResults = db.state.assessmentResults.filter((r) => r.userId === req.auth!.userId);
    const bestBySkill = new Map<string, number>();
    for (const r of userResults) {
      const prev = bestBySkill.get(r.skill) ?? 0;
      if (r.score > prev) bestBySkill.set(r.skill, r.score);
    }
    const avgBest = Math.round(
      Array.from(bestBySkill.values()).reduce((sum, v) => sum + v, 0) / Math.max(1, bestBySkill.size)
    );
    profile.aiAssessmentScore = avgBest;
    if (profile.verificationStatus === 'Not Verified' && score >= 60) {
      profile.verificationStatus = 'AI Assessed';
    }
    if (!profile.skills.some((s) => s.toLowerCase() === questions[0].skill.toLowerCase())) {
      profile.skills.push(questions[0].skill);
    }
    profile.updatedAt = new Date().toISOString();
  }

  db.addNotification(
    req.auth!.userId,
    'assessment',
    `${questions[0].skill} assessment scored ${score}%`,
    `Level achieved: ${level}. Your profile assessment summary has been updated.`,
    '/assessments'
  );
  db.persist();

  res.status(201).json({ result });
});

router.get('/ai-interview/sessions', requireAuth, requireRole('freelancer'), (req: AuthenticatedRequest, res) => {
  const sessions = db.state.interviewSessions
    .filter((s) => s.userId === req.auth!.userId)
    .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime())
    .slice(0, 20);
  res.json({ sessions });
});

router.post('/ai-interview/sessions/start', requireAuth, requireRole('freelancer'), (req: AuthenticatedRequest, res) => {
  const track = assertPlainString(req.body?.track, 100);
  const screenSharingActive = req.body?.screenSharingActive === true;

  if (!track) {
    res.status(400).json({ error: 'Interview track is required.' });
    return;
  }
  if (!screenSharingActive) {
    res.status(400).json({
      error: 'Screen sharing permission must be active before starting the AI interview.',
    });
    return;
  }

  const now = new Date().toISOString();
  for (const prev of db.state.interviewSessions) {
    if (prev.userId === req.auth!.userId && prev.status === 'active') {
      prev.status = 'terminated';
      prev.screenSharingActive = false;
      prev.endedAt = now;
      prev.interruptionReason = 'Superseded by a new authorized interview session';
      prev.updatedAt = now;
    }
  }

  const session: InterviewSession = {
    id: db.newId('ivs'),
    userId: req.auth!.userId,
    track,
    status: 'active',
    screenSharingActive: true,
    startedAt: now,
    endedAt: null,
    interruptionReason: null,
    score: null,
    createdAt: now,
    updatedAt: now,
  };

  db.state.interviewSessions.unshift(session);
  db.addAuditLog(
    req.auth!.userId,
    req.auth!.email,
    'INTERVIEW_SESSION_STARTED',
    'interview_session',
    session.id,
    `Started authorized AI interview session for "${track}" with screen sharing enabled`
  );
  db.persist();

  res.status(201).json({ session });
});

router.post('/ai-interview/sessions/:id/interrupt', requireAuth, requireRole('freelancer'), (req: AuthenticatedRequest, res) => {
  const session = db.state.interviewSessions.find(
    (s) => s.id === req.params.id && s.userId === req.auth!.userId
  );
  if (!session) {
    res.status(404).json({ error: 'Interview session not found.' });
    return;
  }

  if (session.status === 'completed') {
    res.json({ session });
    return;
  }

  const now = new Date().toISOString();
  const status = req.body?.status === 'terminated' ? 'terminated' : 'interrupted';
  const reason =
    assertPlainString(req.body?.reason, 200) ||
    'Interview session terminated due to leaving or stopping screen sharing';

  session.status = status;
  session.screenSharingActive = false;
  session.endedAt = now;
  session.interruptionReason = reason;
  session.updatedAt = now;

  db.addNotification(
    req.auth!.userId,
    'assessment',
    'AI Interview session terminated',
    `Your ${session.track} interview was marked ${status}: ${reason}. Start a new authorized session to try again.`,
    '/ai-interview'
  );
  db.addAuditLog(
    req.auth!.userId,
    req.auth!.email,
    'INTERVIEW_SESSION_INTERRUPTED',
    'interview_session',
    session.id,
    `Session ${status}: ${reason}`
  );
  db.persist();

  res.json({ session });
});

router.post('/ai-interview/evaluate', requireAuth, requireRole('freelancer'), async (req: AuthenticatedRequest, res) => {
  const sessionId = assertPlainString(req.body?.sessionId, 80);
  const track = assertPlainString(req.body?.track, 100);
  const screenSharingActive = req.body?.screenSharingActive === true;
  const responses = Array.isArray(req.body?.responses) ? req.body.responses : [];

  if (!sessionId) {
    res.status(400).json({ error: 'An active authorized interview session is required.' });
    return;
  }

  const session = db.state.interviewSessions.find(
    (s) => s.id === sessionId && s.userId === req.auth!.userId
  );
  if (!session) {
    res.status(404).json({ error: 'Interview session not found. Please start a new authorized session.' });
    return;
  }

  if (session.status !== 'active') {
    res.status(403).json({
      error: `This interview session was ${session.status} (${session.interruptionReason || 'session ended'}) and cannot be resumed. Please start a new authorized session.`,
    });
    return;
  }

  if (!screenSharingActive) {
    const now = new Date().toISOString();
    session.status = 'interrupted';
    session.screenSharingActive = false;
    session.endedAt = now;
    session.interruptionReason = 'Screen sharing stopped before submission';
    session.updatedAt = now;
    db.addAuditLog(
      req.auth!.userId,
      req.auth!.email,
      'INTERVIEW_SESSION_INTERRUPTED',
      'interview_session',
      session.id,
      'Submission rejected: screen sharing was inactive'
    );
    db.persist();
    res.status(403).json({
      error: 'Screen sharing is no longer active. Your interview session has been interrupted.',
    });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (!track || responses.length === 0) {
    res.status(400).json({ error: 'Interview track and answers are required.' });
    return;
  }

  const formattedQA = responses
    .slice(0, 5)
    .map((item: Record<string, unknown>, idx: number) => {
      const q = assertPlainString(item.question, 500);
      const a = assertPlainString(item.answer, 2500);
      return `Q${idx + 1}: ${q}\nCandidate Answer: ${a || '(No answer provided)'}`;
    })
    .join('\n\n');

  let parsed: { score: number; summary: string; strengths: string[]; growthAreas: string[] };
  let evaluatedBy: 'ai' | 'rubric' = 'rubric';

  if (!apiKey) {
    parsed = evaluateInterviewLocally(responses, track);
  } else {
    try {
      const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Evaluate this freelancer's technical interview responses for the "${track}" track on FreelanceHub.\n\n${formattedQA}`,
      config: {
        systemInstruction:
          'You are a fair, rigorous technical interviewer on FreelanceHub. Evaluate candidates strictly on accuracy, clarity, practical engineering trade-offs, and problem-solving—never penalizing beginners who reason clearly. Keep summary under 60 words and provide 2-3 concise strengths and 1-2 concrete growth areas.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            score: { type: Type.INTEGER, description: 'Score from 0 to 100 based strictly on answer quality.' },
            summary: { type: Type.STRING, description: 'Objective 2-sentence evaluation summary.' },
            strengths: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2 to 3 demonstrated strengths.',
            },
            growthAreas: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '1 to 2 actionable areas to improve.',
            },
          },
          required: ['score', 'summary', 'strengths', 'growthAreas'],
        },
      },
    });

      parsed = JSON.parse((response.text ?? '{}').trim()) as typeof parsed;
      evaluatedBy = 'ai';
    } catch (err) {
      console.error('AI interview evaluation failed, using rubric fallback:', err);
      parsed = evaluateInterviewLocally(responses, track);
    }
  }

  try {
    const now = new Date().toISOString();
    const clampedScore = Math.max(0, Math.min(100, Math.round(Number(parsed.score) || 0)));
    const interviewSummary = {
      track,
      score: clampedScore,
      summary: parsed.summary || 'Interview evaluation completed.',
      strengths: Array.isArray(parsed.strengths) ? parsed.strengths.slice(0, 4) : [],
      growthAreas: Array.isArray(parsed.growthAreas) ? parsed.growthAreas.slice(0, 3) : [],
      evaluatedAt: now,
    };

    session.status = 'completed';
    session.screenSharingActive = false;
    session.endedAt = now;
    session.score = clampedScore;
    session.interruptionReason = null;
    session.updatedAt = now;

    const profile = db.state.freelancerProfiles.find((p) => p.userId === req.auth!.userId);
    if (profile) {
      profile.interviewAssessment = interviewSummary;
      profile.interviewScore = clampedScore;
      if (profile.verificationStatus === 'Not Verified' && clampedScore >= 60) {
        profile.verificationStatus = 'AI Assessed';
      }
      profile.updatedAt = now;
    }

    db.addNotification(
      req.auth!.userId,
      'assessment',
      `AI Interview evaluated (${clampedScore}/100)`,
      `Your ${track} interview evaluation has been saved to your freelancer profile.`,
      '/ai-interview'
    );
    db.addAuditLog(
      req.auth!.userId,
      req.auth!.email,
      'INTERVIEW_COMPLETED',
      'interview_session',
      session.id,
      `Completed "${track}" AI interview with score ${clampedScore}/100`
    );
    db.persist();

    res.json({ evaluation: interviewSummary, session, evaluatedBy });
  } catch (err) {
    console.error('AI interview evaluation error:', err);
    res.status(502).json({ error: 'Unable to complete AI interview evaluation right now. Please try again.' });
  }
});

export default router;
