import mongoose from 'mongoose';

const { Schema } = mongoose;

const UserSchema = new Schema({
  id: { type: String, required: true, unique: true, index: true },
  fullName: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  accountType: { type: String, enum: ['freelancer', 'client', 'admin'], required: true },
  emailVerified: { type: Boolean, default: false },
  verificationToken: { type: String, default: null },
  status: { type: String, enum: ['active', 'suspended'], default: 'active' },
  notificationPrefs: {
    emailProposals: { type: Boolean, default: true },
    emailMessages: { type: Boolean, default: true },
    emailProjectUpdates: { type: Boolean, default: true },
    inAppAlerts: { type: Boolean, default: true },
  },
  createdAt: { type: String, required: true },
});

const FreelancerProfileSchema = new Schema({
  id: { type: String, required: true, unique: true },
  userId: { type: String, required: true, unique: true, index: true },
  fullName: { type: String, required: true },
  avatarUrl: { type: String, default: '' },
  title: { type: String, default: '' },
  about: { type: String, default: '' },
  hourlyRate: { type: Number, default: 45 },
  location: { type: String, default: '' },
  skills: [{ type: String }],
  education: [
    {
      id: String,
      institution: String,
      degree: String,
      year: String,
    },
  ],
  experience: [
    {
      id: String,
      role: String,
      company: String,
      period: String,
      summary: String,
    },
  ],
  cvFile: {
    type: {
      name: String,
      url: String,
      uploadedAt: String,
    },
    default: null,
  },
  verificationStatus: {
    type: String,
    enum: ['AI Assessed', 'Evidence Checked', 'Human Reviewed', 'Not Verified'],
    default: 'Not Verified',
  },
  aiAssessmentScore: { type: Number, default: null },
  interviewAssessment: {
    type: {
      track: String,
      score: Number,
      summary: String,
      strengths: [String],
      growthAreas: [String],
      evaluatedAt: String,
    },
    default: null,
  },
  completedProjectsCount: { type: Number, default: 0 },
  profileVisibility: { type: String, enum: ['public', 'clients_only'], default: 'public' },
  shortlistedByClientIds: [{ type: String }],
  updatedAt: { type: String, required: true },
});

const ClientProfileSchema = new Schema({
  id: { type: String, required: true, unique: true },
  userId: { type: String, required: true, unique: true, index: true },
  companyName: { type: String, default: '' },
  industry: { type: String, default: '' },
  location: { type: String, default: '' },
  about: { type: String, default: '' },
  verifiedPaymentSandbox: { type: Boolean, default: false },
  updatedAt: { type: String, required: true },
});

const ProjectSchema = new Schema({
  id: { type: String, required: true, unique: true, index: true },
  clientId: { type: String, required: true, index: true },
  clientName: { type: String, required: true },
  clientCompany: { type: String, default: '' },
  title: { type: String, required: true },
  description: { type: String, required: true },
  requiredSkills: [{ type: String }],
  budgetMin: { type: Number, required: true },
  budgetMax: { type: Number, required: true },
  deadline: { type: String, required: true },
  deliverables: [{ type: String }],
  status: {
    type: String,
    enum: ['pending_approval', 'approved', 'rejected', 'awarded', 'completed'],
    default: 'pending_approval',
  },
  rejectionReason: { type: String },
  awardedProposalId: { type: String },
  awardedFreelancerId: { type: String },
  createdAt: { type: String, required: true },
  completedAt: { type: String },
});

const ProposalSchema = new Schema({
  id: { type: String, required: true, unique: true },
  projectId: { type: String, required: true, index: true },
  freelancerId: { type: String, required: true, index: true },
  freelancerName: { type: String, required: true },
  coverLetter: { type: String, required: true },
  proposedBudget: { type: Number, required: true },
  estimatedDays: { type: Number, required: true },
  portfolioHighlight: { type: String, default: '' },
  status: { type: String, enum: ['pending', 'shortlisted', 'awarded', 'rejected'], default: 'pending' },
  createdAt: { type: String, required: true },
});

const SkillSchema = new Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true, unique: true },
  category: { type: String, required: true },
  description: { type: String, required: true },
});

const AssessmentQuestionSchema = new Schema({
  id: { type: String, required: true, unique: true },
  skill: { type: String, required: true, index: true },
  type: { type: String, enum: ['mcq', 'practical', 'coding', 'problem_solving'], required: true },
  difficulty: { type: String, enum: ['Beginner', 'Intermediate', 'Advanced'], required: true },
  prompt: { type: String, required: true },
  options: [{ type: String }],
  correctOptionIndex: { type: Number },
  starterCode: { type: String },
  expectedKeywords: [{ type: String }],
  rubricNotes: { type: String, required: true },
});

const AssessmentResultSchema = new Schema({
  id: { type: String, required: true, unique: true },
  userId: { type: String, required: true, index: true },
  skill: { type: String, required: true },
  score: { type: Number, required: true },
  level: { type: String, enum: ['Foundational', 'Intermediate', 'Advanced', 'Expert'], required: true },
  totalQuestions: { type: Number, required: true },
  correctCount: { type: Number, required: true },
  breakdown: [{ questionId: String, type: String, passed: Boolean, feedback: String }],
  takenAt: { type: String, required: true },
});

const PortfolioSchema = new Schema({
  id: { type: String, required: true, unique: true },
  userId: { type: String, required: true, index: true },
  title: { type: String, required: true },
  category: { type: String, required: true },
  description: { type: String, required: true },
  deliverables: { type: String, default: '' },
  liveUrl: { type: String, default: '' },
  repoUrl: { type: String, default: '' },
  imageUrl: { type: String, default: '' },
  createdAt: { type: String, required: true },
});

const ReviewSchema = new Schema({
  id: { type: String, required: true, unique: true },
  projectId: { type: String, required: true },
  projectTitle: { type: String, required: true },
  clientId: { type: String, required: true },
  clientName: { type: String, required: true },
  freelancerId: { type: String, required: true, index: true },
  rating: { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, required: true },
  createdAt: { type: String, required: true },
});

const MessageSchema = new Schema({
  id: { type: String, required: true, unique: true },
  threadId: { type: String, required: true, index: true },
  senderId: { type: String, required: true },
  senderName: { type: String, required: true },
  recipientId: { type: String, required: true },
  recipientName: { type: String, required: true },
  projectId: { type: String },
  body: { type: String, required: true },
  attachment: { type: { name: String, url: String }, default: null },
  read: { type: Boolean, default: false },
  createdAt: { type: String, required: true },
});

const NotificationSchema = new Schema({
  id: { type: String, required: true, unique: true },
  userId: { type: String, required: true, index: true },
  type: { type: String, enum: ['proposal', 'project', 'message', 'assessment', 'review', 'system'], required: true },
  title: { type: String, required: true },
  message: { type: String, required: true },
  link: { type: String, default: '/' },
  read: { type: Boolean, default: false },
  createdAt: { type: String, required: true },
});

const ReportSchema = new Schema({
  id: { type: String, required: true, unique: true },
  reporterId: { type: String, default: null },
  reporterName: { type: String, required: true },
  reporterEmail: { type: String, required: true },
  targetType: { type: String, enum: ['user', 'project', 'support'], required: true },
  targetId: { type: String },
  subject: { type: String, required: true },
  details: { type: String, required: true },
  status: { type: String, enum: ['open', 'reviewing', 'resolved'], default: 'open' },
  adminNotes: { type: String },
  createdAt: { type: String, required: true },
});

const AuditLogSchema = new Schema({
  id: { type: String, required: true, unique: true },
  actorId: { type: String, required: true },
  actorEmail: { type: String, required: true },
  action: { type: String, required: true },
  targetType: { type: String, required: true },
  targetId: { type: String, required: true },
  details: { type: String, required: true },
  createdAt: { type: String, required: true },
});

export const MongoModels = {
  User: mongoose.models.User || mongoose.model('User', UserSchema),
  FreelancerProfile: mongoose.models.FreelancerProfile || mongoose.model('FreelancerProfile', FreelancerProfileSchema),
  ClientProfile: mongoose.models.ClientProfile || mongoose.model('ClientProfile', ClientProfileSchema),
  Project: mongoose.models.Project || mongoose.model('Project', ProjectSchema),
  Proposal: mongoose.models.Proposal || mongoose.model('Proposal', ProposalSchema),
  Skill: mongoose.models.Skill || mongoose.model('Skill', SkillSchema),
  AssessmentQuestion: mongoose.models.AssessmentQuestion || mongoose.model('AssessmentQuestion', AssessmentQuestionSchema),
  AssessmentResult: mongoose.models.AssessmentResult || mongoose.model('AssessmentResult', AssessmentResultSchema),
  Portfolio: mongoose.models.Portfolio || mongoose.model('Portfolio', PortfolioSchema),
  Review: mongoose.models.Review || mongoose.model('Review', ReviewSchema),
  Message: mongoose.models.Message || mongoose.model('Message', MessageSchema),
  Notification: mongoose.models.Notification || mongoose.model('Notification', NotificationSchema),
  Report: mongoose.models.Report || mongoose.model('Report', ReportSchema),
  AuditLog: mongoose.models.AuditLog || mongoose.model('AuditLog', AuditLogSchema),
};
