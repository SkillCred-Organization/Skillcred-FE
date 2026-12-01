import { Navigate } from 'react-router-dom'
import AuthPageLayout from './AuthPageLayout'
import { useAuth } from '../../features/auth/authContext'

export default function AccountStatusPage() {
  const { user, logout } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  if (user.role === 'learner') return <Navigate to="/app/dashboard" replace />
  return <AuthPageLayout><section className="auth-panel auth-status">
    <h1>A learner account is needed</h1>
    <p className="auth-description">Sign in with a learner account to use SkillCred’s learner workspace.</p>
    <button className="auth-submit inline-flex items-center justify-center rounded-full bg-brand text-white" onClick={logout}>Sign out</button>
  </section></AuthPageLayout>
}
