import React from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './lib/auth';
import { I18nProvider } from './lib/i18n';
import { ToastProvider } from './lib/toast';
import { AppShell } from './components/layout/AppShell';
import { LandingPage } from './pages/public/LandingPage';
import { LoginPage } from './pages/public/LoginPage';
import { SignupPage } from './pages/public/SignupPage';
import { ForgotPasswordPage } from './pages/public/ForgotPasswordPage';
import { OnboardingFlow } from './pages/onboarding/OnboardingFlow';
import { HomePage } from './pages/app/HomePage';
import { ExplorePage } from './pages/app/ExplorePage';
import { IdeasPage } from './pages/app/IdeasPage';
import { IdeaDetailPage } from './pages/app/IdeaDetailPage';
import { ScriptsPage } from './pages/app/ScriptsPage';
import { ProjectsPage } from './pages/app/ProjectsPage';
import { VideoToTextPage } from './pages/app/VideoToTextPage';
import { TextToVideoPage } from './pages/app/TextToVideoPage';
import { VideoStudioPage } from './pages/app/VideoStudioPage';
import { MultiPlatformHubPage } from './pages/app/MultiPlatformHubPage';
import { VideoPipelinePage } from './pages/app/VideoPipelinePage';
import { PrototypePage } from './pages/app/PrototypePage';
import { SetupGuidePage } from './pages/app/SetupGuidePage';
import { SettingsPage } from './pages/app/SettingsPage';
import {
  AnalyticsPage,
  BrandStudioPage,
  CalendarPage,
  MentorPage,
  SocialAccountsPage,
} from './pages/app/WorkspacePages';

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center text-sm text-ink-secondary">
        Loading CreatorPilot AI…
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }
  return <>{children}</>;
}

export function App() {
  return (
    <I18nProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              {/* Public routes */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/prototype" element={<PrototypePage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<SignupPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />

              {/* Onboarding routes (protected) */}
              <Route
                path="/onboarding"
                element={
                  <RequireAuth>
                    <Navigate to="/onboarding/interests" replace />
                  </RequireAuth>
                }
              />
              <Route
                path="/onboarding/:step"
                element={
                  <RequireAuth>
                    <OnboardingFlow />
                  </RequireAuth>
                }
              />

              {/* Workspace routes (protected) */}
              <Route
                path="/app"
                element={
                  <RequireAuth>
                    <AppShell />
                  </RequireAuth>
                }
              >
                <Route index element={<Navigate to="/app/home" replace />} />
                <Route path="home" element={<HomePage />} />
                <Route path="prototype" element={<PrototypePage embedded />} />
                <Route path="explore" element={<ExplorePage />} />
                <Route path="ideas" element={<IdeasPage />} />
                <Route path="ideas/:id" element={<IdeaDetailPage />} />
                <Route path="scripts" element={<ScriptsPage />} />
                <Route path="video-studio" element={<VideoStudioPage />} />
                <Route path="video-to-text" element={<VideoToTextPage />} />
                <Route path="text-to-video" element={<TextToVideoPage />} />
                <Route path="projects" element={<ProjectsPage />} />
                <Route path="publish-hub" element={<MultiPlatformHubPage />} />
                <Route path="video-pipeline" element={<VideoPipelinePage />} />
                <Route path="setup-guide" element={<SetupGuidePage />} />
                <Route path="brand-studio" element={<BrandStudioPage />} />
                <Route path="calendar" element={<CalendarPage />} />
                <Route path="analytics" element={<AnalyticsPage />} />
                <Route path="mentor" element={<MentorPage />} />
                <Route path="social-accounts" element={<SocialAccountsPage />} />
                <Route path="settings" element={<SettingsPage />} />
              </Route>

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </I18nProvider>
  );
}

export default App;
