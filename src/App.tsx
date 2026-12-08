import { Navigate, Route, Routes } from "react-router-dom";
import LandingPage from "./components/pages/LandingPage";
import LoginPage from "./components/pages/LoginPage";
import SignupPage from "./components/pages/SignupPage";
import AppLayout from "./components/layout/AppLayout";
import DashboardPage from "./features/dashboard/DashboardPage";
import ForgotPasswordPage from "./components/pages/ForgotPasswordPage";
import ResetCheckEmailPage from "./components/pages/ResetCheckEmailPage";
import NewPasswordPage from "./components/pages/NewPasswordPage";
import PasswordUpdatedPage from "./components/pages/PasswordUpdatedPage";
import VerificationPage from "./components/pages/VerificationPage";
import AccountStatusPage from "./components/pages/AccountStatusPage";
import LegalPage from "./components/pages/LegalPage";
import RequireAuth from "./features/auth/RequireAuth";
import ProjectsPage from "./features/projects/ProjectsPage";
import OnboardingPage from "./features/onboarding/OnboardingPage";
import ProfilePage from "./features/profile/ProfilePage";
import SettingsPage from "./features/settings/SettingsPage";
import TeammateConfirmationPage from "./components/pages/TeammateConfirmationPage";
import ProjectDetailPage from "./features/projects/ProjectDetailPage";
import NotFoundPage from "./components/pages/NotFoundPage";
import SharePage from "./features/share/SharePage";
import PublicProfilePage from "./features/public/PublicProfilePage";
import SkillsPage from "./features/skills/SkillsPage";
import CertificationsPage from "./features/items/CertificationsPage";
import AchievementsPage from "./features/items/AchievementsPage";
import PlanPage from "./features/billing/PlanPage";
import BillingSuccessPage from "./features/billing/BillingSuccessPage";
import NotificationsPage from "./features/notifications/NotificationsPage";
import AuthPageLayout from "./components/pages/AuthPageLayout";
import AccountDeletedPage from "./components/pages/AccountDeletedPage";
import SkillDetailPage from "./features/skills/SkillDetailPage";
import SkillResultPage from "./features/skills/SkillResultPage";
import PortfolioSettingsPage from "./features/portfolio/PortfolioSettingsPage";


export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route
        path="/signup/learner"
        element={<Navigate to="/signup" replace />}
      />
      <Route path="/user-type" element={<Navigate to="/signup" replace />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset/check-email" element={<ResetCheckEmailPage />} />
      <Route path="/reset-password" element={<NewPasswordPage />} />
      <Route path="/password-updated" element={<PasswordUpdatedPage />} />
      <Route path="/verify-email" element={<VerificationPage />} />
      <Route path="/account-status" element={<AccountStatusPage />} />
      <Route path="/account-deleted" element={<AccountDeletedPage />} />
      <Route path="/terms" element={<LegalPage />} />
      <Route path="/privacy" element={<LegalPage privacy />} />
      <Route path="/confirm-teammate" element={<TeammateConfirmationPage />} />
      <Route
        path="/verification"
        element={<Navigate to="/app/skills" replace />}
      />
      <Route element={<RequireAuth role="learner" verified />}>
        <Route path="/onboarding" element={<OnboardingPage />} />
      </Route>
      <Route element={<RequireAuth role="learner" />}>
        <Route
          path="/billing/success"
          element={
            <AuthPageLayout>
              <BillingSuccessPage />
            </AuthPageLayout>
          }
        />
        <Route element={<AppLayout />}></Route>
        <Route path="/skills/result" element={<SkillResultPage />} />
        <Route path="/app" element={<AppLayout />}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="projects" element={<ProjectsPage />} />
          <Route path="projects/:id" element={<ProjectDetailPage />} />
          <Route path="certifications" element={<CertificationsPage />} />
          <Route path="skills" element={<SkillsPage />} />
          <Route path="skills/:id" element={<SkillDetailPage />} />
          <Route path="results/:id" element={<SkillResultPage />} />
          <Route path="achievements" element={<AchievementsPage />} />
          <Route
            path="verification"
            element={<Navigate to="/app/skills" replace />}
          />
          <Route path="share" element={<SharePage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="billing" element={<PlanPage />} />
                    <Route path="portfolio" element={<PortfolioSettingsPage />} />
        </Route>
      </Route>
      <Route path="*" element={<NotFoundPage />} />
      <Route path="/u/:handle" element={<PublicProfilePage />} />
      <Route path="/p/:handle" element={<PublicProfilePage portfolio />} />
      <Route
        path="/p/:handle/projects/:projectId"
        element={<PublicProfilePage portfolio />}
      />
    </Routes>
  );
}
