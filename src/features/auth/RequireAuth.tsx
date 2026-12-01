import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from './authContext'
import AuthPageLayout from '../../components/pages/AuthPageLayout'
import Button from '../../components/ui/Button'
// verified: also send learners who haven't confirmed their email to the app, which asks them to verify
export default function RequireAuth({ role = 'learner', verified }: { role?: 'learner'; verified?: boolean }) {
  const { user, loading, error, refresh, logout } = useAuth()
  const location = useLocation()
  if (loading || error) return <AuthPageLayout><section className="auth-panel auth-status"><h1>{loading ? 'Loading your account…' : 'Unable to load your account'}</h1>{error && <><p className="auth-description">{error}</p><Button className="auth-submit" onClick={() => void refresh()}>Try again</Button><button className="auth-back" onClick={logout}>Back to log in</button></>}</section></AuthPageLayout>
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  if (user.role !== role) return <AuthPageLayout><section className="auth-panel auth-status"><h1>A learner account is needed</h1><p className="auth-description">Sign in with a learner account to use SkillCred’s learner workspace.</p><button className="auth-back" onClick={logout}>Sign out</button></section></AuthPageLayout>
  if (verified && !user.emailVerified) return <Navigate to="/app/dashboard" replace />
  return <Outlet />
}
