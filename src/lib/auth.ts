import { apiClient, ApiError, AUTH_USER_KEY, tokenStore } from './apiClient.ts'

export type AuthUser = {
  id: string
  fullName: string
  email: string
  // Keep the server role so unsupported accounts can be denied without treating them as learners.
  role: string
  emailVerified: boolean
}
export type AuthResponse = { token: string; user: AuthUser }
export type LearnerRegistration = { fullName: string; email: string; password: string; acceptedTerms: boolean }
// Allow a sleeping host time to start; never automatically repeat account mutations.
const AUTH_TIMEOUT_MS = 90000
const post = <T>(endpoint: string, body: unknown, auth = false) =>
  apiClient<T>(endpoint, { method: 'POST', body: JSON.stringify(body), auth, timeoutMs: AUTH_TIMEOUT_MS })

export const authApi = {
  login: (values: { email: string; password: string }) => post<AuthResponse>('/api/auth/login', values),
  registerLearner: (values: LearnerRegistration) => post<AuthResponse>('/api/auth/register/learner', values),
  google: (values: { credential: string; role?: 'learner'; acceptedTerms?: boolean }) => post<AuthResponse>('/api/auth/google', values),
  me: (signal?: AbortSignal) => apiClient<{ user: AuthUser }>('/api/auth/me', { signal, timeoutMs: AUTH_TIMEOUT_MS }),
  verifyEmail: (token: string) => apiClient<{ message: string }>(`/api/auth/verify-email?token=${encodeURIComponent(token)}`, { auth: false, timeoutMs: AUTH_TIMEOUT_MS }),
  resendVerification: (email: string) => post<{ message: string }>('/api/auth/resend-verification', { email }, true),
  forgotPassword: (email: string) => post<{ message: string }>('/api/auth/forgot-password', { email }),
  resetPassword: (token: string, password: string) => post<{ message: string }>('/api/auth/reset-password', { token, password }),
}

function isAuthUser(value: unknown): value is AuthUser {
  if (!value || typeof value !== 'object') return false
  const user = value as Partial<AuthUser>
  return typeof user.id === 'string' && typeof user.fullName === 'string'
    && typeof user.email === 'string' && typeof user.role === 'string' && user.role.trim().length > 0
}

export function saveUser(user: AuthUser) {
  if (!isAuthUser(user)) throw new ApiError(200, 'The server did not return a valid account. Please try again.')
  localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user))
  return user
}

export function readStoredUser(): AuthUser | null {
  if (!tokenStore.get()) return null
  try {
    const user: unknown = JSON.parse(localStorage.getItem(AUTH_USER_KEY) || 'null')
    return isAuthUser(user) ? user : null
  } catch { return null }
}

export function saveSession({ token, user }: AuthResponse) {
  if (typeof token !== 'string' || !token || !isAuthUser(user)) throw new ApiError(200, 'The server did not return a valid session. Please try again.')
  tokenStore.set(token)
  try { return saveUser(user) }
  catch (error) { tokenStore.clear(); throw error }
}

export function authDestination(user: AuthUser, flow: 'login' | 'signup' = 'login', returnTo?: unknown) {
  if (user.role !== 'learner') return '/account-status'
  if (flow === 'signup' && !user.emailVerified) return '/verify-email' // learners can still log in and look around
  // Only resume an internal protected page that belongs to this account's role.
  // New registrations still follow onboarding instead of resuming a payment.
  if (flow === 'login' && typeof returnTo === 'string' && returnTo.startsWith('/')
    && !returnTo.startsWith('//') && !/[\\\s]/.test(returnTo)) {
    try {
      const url = new URL(returnTo, 'https://return.invalid')
      const allowed = /^\/app(?:\/|$)/.test(url.pathname) || ['/billing/success', '/onboarding'].includes(url.pathname)
      if (url.origin === 'https://return.invalid' && allowed) return url.pathname + url.search + url.hash
    } catch { /* Fall back to the normal account destination. */ }
  }
  if (flow === 'login') return '/app/dashboard'
  return '/onboarding'
}
