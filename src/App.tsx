import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { HomePage } from './pages/HomePage';
import { AboutPage } from './pages/AboutPage';
import { LoginPage, SignupPage } from './pages/AuthPages';
import { FreelancerDashboard } from './pages/FreelancerDashboard';
import { ClientDashboard } from './pages/ClientDashboard';
import { FreelancerProfilePage } from './pages/FreelancerProfilePage';
import { EditProfilePage } from './pages/EditProfilePage';
import { PortfolioPage } from './pages/PortfolioPage';
import { SkillsAssessmentPage } from './pages/SkillsAssessmentPage';
import { AIInterviewPage } from './pages/AIInterviewPage';
import { BrowseProjectsPage } from './pages/BrowseProjectsPage';
import { TalentPage } from './pages/TalentPage';
import { ProjectDetailPage } from './pages/ProjectDetailPage';
import { SubmitProposalPage } from './pages/SubmitProposalPage';
import { MyProjectsPage } from './pages/MyProjectsPage';
import { MessagesPage } from './pages/MessagesPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { SettingsPage } from './pages/SettingsPage';
import { SupportPage } from './pages/SupportPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { Spinner } from './components/LoadingState';
import { SiteIntro } from './components/SiteIntro';
import { VerifyEmailPage } from './pages/VerifyEmailPage';
import { OnboardingPage } from './pages/OnboardingPage';
import type { AccountType } from './types';

function ProtectedRoute({
  roles,
  allowUnverified = false,
  children,
}: {
  roles?: AccountType[];
  allowUnverified?: boolean;
  children: React.ReactNode;
}) {
  const { user, initializing } = useAuth();
  if (initializing) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <Spinner label="Restoring session..." />
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (!allowUnverified && !user.emailVerified && user.accountType !== 'admin') {
    return <Navigate to="/verify-email" replace />;
  }
  if (roles && !roles.includes(user.accountType)) {
    if (user.accountType === 'client') return <Navigate to="/client/dashboard" replace />;
    if (user.accountType === 'freelancer') return <Navigate to="/freelancer/dashboard" replace />;
    return <Navigate to="/admin" replace />;
  }
  return <>{children}</>;
}

function OnboardingRequired({ children }: { children: React.ReactNode }) {
  const { user, onboarding } = useAuth();
  if (
    user?.accountType === 'freelancer' &&
    onboarding &&
    (!onboarding.assessmentPassed || !onboarding.interviewPassed)
  ) {
    return <Navigate to="/onboarding" replace />;
  }
  return <>{children}</>;
}

function SiteIntroGate() {
  const location = useLocation();
  if (location.pathname !== '/') return null;
  return <SiteIntro />;
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <BrowserRouter>
        <SiteIntroGate />
        <Routes>
          {/* Public Pages */}
          <Route path="/" element={<HomePage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route
            path="/verify-email"
            element={
              <ProtectedRoute allowUnverified>
                <VerifyEmailPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/onboarding"
            element={
              <ProtectedRoute roles={['freelancer', 'client']}>
                <OnboardingPage />
              </ProtectedRoute>
            }
          />
          <Route path="/projects" element={<BrowseProjectsPage />} />
          <Route path="/freelancers" element={<TalentPage />} />
          <Route path="/projects/:id" element={<ProjectDetailPage />} />
          <Route path="/projects/:id/propose" element={<SubmitProposalPage />} />
          <Route path="/freelancers/:id" element={<FreelancerProfilePage />} />
          <Route path="/profile" element={<FreelancerProfilePage />} />
          <Route path="/assessments" element={<SkillsAssessmentPage />} />
          <Route path="/ai-interview" element={<AIInterviewPage />} />
          <Route path="/support" element={<SupportPage />} />

          {/* Freelancer Protected Pages */}
          <Route
            path="/freelancer/dashboard"
            element={
              <ProtectedRoute roles={['freelancer']}>
                <FreelancerDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile/edit"
            element={
              <ProtectedRoute roles={['freelancer']}>
                <OnboardingRequired>
                  <EditProfilePage />
                </OnboardingRequired>
              </ProtectedRoute>
            }
          />
          <Route
            path="/portfolio"
            element={
              <ProtectedRoute roles={['freelancer']}>
                <OnboardingRequired>
                  <PortfolioPage />
                </OnboardingRequired>
              </ProtectedRoute>
            }
          />

          {/* Client Protected Pages */}
          <Route
            path="/client/dashboard"
            element={
              <ProtectedRoute roles={['client']}>
                <ClientDashboard />
              </ProtectedRoute>
            }
          />

          {/* Shared Authenticated Pages */}
          <Route
            path="/my-projects"
            element={
              <ProtectedRoute roles={['freelancer', 'client']}>
                <MyProjectsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/messages"
            element={
              <ProtectedRoute roles={['freelancer', 'client']}>
                <MessagesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/notifications"
            element={
              <ProtectedRoute roles={['freelancer', 'client']}>
                <NotificationsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings"
            element={
              <ProtectedRoute roles={['freelancer', 'client']}>
                <SettingsPage />
              </ProtectedRoute>
            }
          />

          {/* Admin Portal (handles first-run claim or passcode login directly) */}
          <Route path="/admin" element={<AdminDashboardPage />} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </BrowserRouter>
      </AuthProvider>
    </MotionConfig>
  );
}
