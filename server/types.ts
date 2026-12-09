export type AccountType = 'freelancer' | 'client' | 'admin';

export type VerificationStatus =
  | 'AI Assessed'
  | 'Evidence Checked'
  | 'Human Reviewed'
  | 'Not Verified';

export type ProjectStatus =
  | 'pending_approval'
  | 'approved'
  | 'rejected'
  | 'awarded'
  | 'completed';

export type ProposalStatus = 'pending' | 'shortlisted' | 'awarded' | 'rejected';

export type AssessmentQuestionType = 'mcq' | 'practical' | 'coding' | 'problem_solving';

export type AssessmentLevel = 'Foundational' | 'Intermediate' | 'Advanced' | 'Expert';

export interface NotificationPreferences {
  emailProposals: boolean;
  emailMessages: boolean;
  emailProjectUpdates: boolean;
  inAppAlerts: boolean;
}

export interface User {
  id: string;
  fullName: string;
  email: string;
  passwordHash: string;
  accountType: AccountType;
  emailVerified: boolean;
  verificationToken: string | null;
  verificationTokenExpiresAt?: string | null;
  passwordResetToken?: string | null;
  passwordResetTokenExpiresAt?: string | null;
  status: 'active' | 'suspended';
  notificationPrefs: NotificationPreferences;
  createdAt: string;
}

export interface EducationEntry {
  id: string;
  institution: string;
  degree: string;
  year: string;
}

export interface ExperienceEntry {
  id: string;
  role: string;
  company: string;
  period: string;
  summary: string;
}

export interface InterviewAssessmentSummary {
  track: string;
  score: number;
  summary: string;
  strengths: string[];
  growthAreas: string[];
  evaluatedAt: string;
}

export interface FreelancerProfile {
  id: string;
  userId: string;
  fullName: string;
  avatarUrl: string;
  title: string;
  about: string;
  hourlyRate: number;
  location: string;
  skills: string[];
  education: EducationEntry[];
  experience: ExperienceEntry[];
  cvFile: {
    name: string;
    url: string;
    uploadedAt: string;
  } | null;
  verificationStatus: VerificationStatus;
  aiAssessmentScore: number | null;
  interviewScore: number | null;
  interviewAssessment: InterviewAssessmentSummary | null;
  completedProjectsCount: number;
  profileVisibility: 'public' | 'clients_only';
  shortlistedByClientIds: string[];
  updatedAt: string;
}

export interface ClientProfile {
  id: string;
  userId: string;
  fullName: string;
  avatarUrl: string;
  companyName: string;
  contactEmail: string;
  phoneNumber: string;
  country: string;
  industry: string;
  location: string;
  about: string;
  hiringRequirements: string;
  verifiedPaymentSandbox: boolean;
  profileCompleted: boolean;
  updatedAt: string;
}

export interface PortfolioItem {
  id: string;
  userId: string;
  title: string;
  category: string;
  description: string;
  deliverables: string;
  liveUrl: string;
  repoUrl: string;
  imageUrl: string;
  createdAt: string;
}

export interface Skill {
  id: string;
  name: string;
  category: string;
  description: string;
}

export interface AssessmentQuestion {
  id: string;
  skill: string;
  type: AssessmentQuestionType;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  prompt: string;
  options?: string[];
  correctOptionIndex?: number;
  starterCode?: string;
  expectedKeywords?: string[];
  rubricNotes: string;
}

export interface AssessmentResult {
  id: string;
  userId: string;
  skill: string;
  score: number;
  level: AssessmentLevel;
  totalQuestions: number;
  correctCount: number;
  breakdown: Array<{
    questionId: string;
    type: AssessmentQuestionType;
    passed: boolean;
    feedback: string;
  }>;
  takenAt: string;
}

export interface Project {
  id: string;
  clientId: string;
  clientName: string;
  clientCompany: string;
  title: string;
  description: string;
  requiredSkills: string[];
  budgetMin: number;
  budgetMax: number;
  deadline: string;
  deliverables: string[];
  status: ProjectStatus;
  rejectionReason?: string;
  awardedProposalId?: string;
  awardedFreelancerId?: string;
  createdAt: string;
  completedAt?: string;
}

export interface Proposal {
  id: string;
  projectId: string;
  freelancerId: string;
  freelancerName: string;
  coverLetter: string;
  proposedBudget: number;
  estimatedDays: number;
  portfolioHighlight: string;
  status: ProposalStatus;
  createdAt: string;
}

export interface Review {
  id: string;
  projectId: string;
  projectTitle: string;
  clientId: string;
  clientName: string;
  freelancerId: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface Message {
  id: string;
  threadId: string;
  senderId: string;
  senderName: string;
  recipientId: string;
  recipientName: string;
  projectId?: string;
  body: string;
  attachment: {
    name: string;
    url: string;
  } | null;
  read: boolean;
  createdAt: string;
}

export interface Notification {
  id: string;
  userId: string;
  type: 'proposal' | 'project' | 'message' | 'assessment' | 'review' | 'system';
  title: string;
  message: string;
  link: string;
  read: boolean;
  createdAt: string;
}

export interface Report {
  id: string;
  reporterId: string | null;
  reporterName: string;
  reporterEmail: string;
  targetType: 'user' | 'project' | 'support';
  targetId?: string;
  subject: string;
  details: string;
  status: 'open' | 'reviewing' | 'resolved';
  adminNotes?: string;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actorId: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  createdAt: string;
}

export type InterviewSessionStatus =
  | 'active'
  | 'completed'
  | 'interrupted'
  | 'terminated';

export interface InterviewSession {
  id: string;
  userId: string;
  track: string;
  status: InterviewSessionStatus;
  cameraActive: boolean;
  startedAt: string;
  endedAt: string | null;
  interruptionReason: string | null;
  score: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface DatabaseSnapshot {
  users: User[];
  freelancerProfiles: FreelancerProfile[];
  clientProfiles: ClientProfile[];
  portfolio: PortfolioItem[];
  skills: Skill[];
  assessments: AssessmentQuestion[];
  assessmentResults: AssessmentResult[];
  interviewSessions: InterviewSession[];
  projects: Project[];
  proposals: Proposal[];
  reviews: Review[];
  messages: Message[];
  notifications: Notification[];
  reports: Report[];
  auditLogs: AuditLog[];
  /** Ids of rows deleted on purpose, so a snapshot merge never resurrects them. */
  deletions?: string[];
  adminCredential: {
    passwordHash: string;
    claimedAt: string;
  } | null;
}
