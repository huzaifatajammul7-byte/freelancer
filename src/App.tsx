import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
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
import { ProjectDetailPage } from './pages/ProjectDetailPage';
import { SubmitProposalPage } from './pages/SubmitProposalPage';
import { MyProjectsPage } from './pages/MyProjectsPage';
import { MessagesPage } from './pages/MessagesPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { SettingsPage } from './pages/SettingsPage';
import { SupportPage } from './pages/SupportPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { Spinner } from './components/LoadingState';
import type { AccountType } from './types';

function ProtectedRoute({
  roles,
  children,
}: {
  roles?: AccountType[];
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
  if (roles && !roles.includes(user.accountType)) {
    if (user.accountType === 'client') return <Navigate to="/client/dashboard" replace />;
    if (user.accountType === 'freelancer') return <Navigate to="/freelancer/dashboard" replace />;
    return <Navigate to="/admin" replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <BrowserRouter>
        <Routes>
          {/* Public Pages */}
          <Route path="/" element={<HomePage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/projects" element={<BrowseProjectsPage />} />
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
                <EditProfilePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/portfolio"
            element={
              <ProtectedRoute roles={['freelancer']}>
                <PortfolioPage />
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
