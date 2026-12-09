export type AccountType = 'freelancer' | 'client' | 'admin';

export type OnboardingStep = 'verify_email' | 'assessment' | 'interview' | 'profile' | 'done';

export interface OnboardingState {
  emailVerified: boolean;
  assessmentPassed: boolean;
  interviewPassed: boolean;
  profileCompleted: boolean;
  complete: boolean;
  nextStep: OnboardingStep;
}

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

export interface NotificationPrefs {
  emailProposals: boolean;
  emailMessages: boolean;
  emailProjectUpdates: boolean;
  inAppAlerts: boolean;
}

export interface User {
  id: string;
  fullName: string;
  email: string;
  accountType: AccountType;
  emailVerified: boolean;
  status: 'active' | 'suspended';
  notificationPrefs: NotificationPrefs;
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
  cvFile: { name: string; url: string; uploadedAt: string } | null;
  verificationStatus: VerificationStatus;
  aiAssessmentScore: number | null;
  interviewScore?: number | null;
  interviewAssessment: InterviewAssessmentSummary | null;
  completedProjectsCount: number;
  profileVisibility: 'public' | 'clients_only';
  shortlistedByClientIds: string[];
  updatedAt: string;
  reviewCount?: number;
  portfolioCount?: number;
}

export interface ClientProfile {
  id: string;
  userId: string;
  companyName: string;
  industry: string;
  location: string;
  about: string;
  verifiedPaymentSandbox: boolean;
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
  proposalCount?: number;
  skillMatchPercent?: number | null;
  proposals?: Proposal[];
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
  status: 'pending' | 'shortlisted' | 'awarded' | 'rejected';
  createdAt: string;
  project?: Project | null;
  freelancerProfile?: FreelancerProfile | null;
  portfolioCount?: number;
  reviewCount?: number;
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

export interface Skill {
  id: string;
  name: string;
  category: string;
  description: string;
}

export interface AssessmentQuestion {
  id: string;
  skill: string;
  type: 'mcq' | 'practical' | 'coding' | 'problem_solving';
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  prompt: string;
  options: string[] | null;
  starterCode: string | null;
  rubricNotes: string;
}

export interface AssessmentResult {
  id: string;
  userId: string;
  skill: string;
  score: number;
  level: 'Foundational' | 'Intermediate' | 'Advanced' | 'Expert';
  totalQuestions: number;
  correctCount: number;
  breakdown: Array<{
    questionId: string;
    type: string;
    passed: boolean;
    feedback: string;
  }>;
  takenAt: string;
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
  attachment: { name: string; url: string } | null;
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

export interface InterviewSession {
  id: string;
  userId: string;
  track: string;
  status: 'active' | 'completed' | 'interrupted' | 'terminated';
  screenSharingActive: boolean;
  startedAt: string;
  endedAt: string | null;
  interruptionReason: string | null;
  score: number | null;
  createdAt: string;
  updatedAt: string;
}
