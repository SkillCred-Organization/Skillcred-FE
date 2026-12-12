type AnalyticsEvent = 'login' | 'sign_up' | 'account_updated' | 'password_changed' | 'data_exported'
type AnalyticsParameters = { method?: 'password' | 'google'; account_type?: 'learner'; claim_type?: string }

declare global {
  interface Window { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void }
}

// Never send names, email addresses, passwords, claim IDs, evidence links or URL query tokens.
export function trackEvent(event: AnalyticsEvent, parameters: AnalyticsParameters = {}) {
  if (typeof window !== 'undefined' && import.meta.env?.PROD) window.gtag?.('event', event, parameters)
}

export function analyticsPagePath(pathname: string) {
  const path = pathname.split(/[?#]/)[0]
  if (/^\/u\/[^/]+\/?$/.test(path)) return '/u/:profile'
  const known = ['/', '/login', '/signup', '/signup/learner', '/user-type', '/forgot-password', '/reset/check-email', '/reset-password', '/password-updated', '/verify-email', '/account-status', '/terms', '/privacy', '/onboarding', '/app/dashboard', '/app/projects', '/app/certifications', '/app/skills', '/app/achievements', '/app/verification', '/app/share', '/app/profile', '/app/settings', '/confirm-teammate']
  return known.includes(path) ? path : '/other'
}
