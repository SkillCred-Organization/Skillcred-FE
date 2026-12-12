import type { Page } from '@playwright/test'

export async function mockBackend(page: Page, options: { role?: string; verified?: boolean; signedIn?: boolean } = {}) {
  const user = { id: 'learner-1', fullName: 'Munachi David', email: 'learner@example.test', role: options.role || 'learner', emailVerified: options.verified !== false }
  const writes: { path: string; body: Record<string, unknown>; authorization: string | undefined }[] = []
  let profile = { headline: 'Backend Engineer', location: 'Lagos, Nigeria', handle: 'munachi-david', skills: [] as string[] }
  const listed: { name: string; verified: boolean; status: null; testSkillId: null; credentialUrl: null }[] = []
  let token = 'test-only-session'
  if (options.signedIn !== false) await page.addInitScript(({ user, token }) => { localStorage.setItem('auth_token', token); localStorage.setItem('auth_user', JSON.stringify(user)) }, { user, token })
  await page.route(/https:\/\/.*(?:googletagmanager\.com|clarity\.ms)\//, route => route.abort())
  await page.route('**/api/**', async route => {
    const request = route.request(), path = new URL(request.url()).pathname, method = request.method()
    const body = request.postDataJSON() || {}
    const json = (value: unknown, status = 200) => route.fulfill({ status, json: value, headers: { 'Access-Control-Allow-Origin': '*' } })
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' } })
    if (method !== 'GET') writes.push({ path, body, authorization: request.headers().authorization })
    if (path === '/api/auth/login') return json({ token, user })
    if (path === '/api/auth/me') return json({ user })
    if (!request.headers().authorization?.startsWith('Bearer ')) return json({ message: 'Please log in.' }, 401)
    if (path === '/api/skills/listed') {
      if (method === 'POST') listed.push({ name: String(body.name), verified: false, status: null, testSkillId: null, credentialUrl: null })
      return json({ items: listed })
    }
    if (path === '/api/skills/summary') return json({ added: listed.length, passed: 0, failed: 0, inProgress: 0, notTaken: listed.length })
    if (path === '/api/learner/profile') { if (method === 'PATCH') profile = { ...profile, ...body }; return json({ profile }) }
    if (path === '/api/learner/dashboard') return json({ stats: {}, banner: {}, recentActivity: [] })
    if (path === '/api/billing/me') return json({ billingEnabled: true, plan: 'free', projects: { used: 0, limit: 2 }, canUpgrade: true })
    if (path === '/api/notifications/unread-count') return json({ unreadCount: 0 })
    if (path === '/api/auth/change-password') { token = 'test-only-rotated-session'; return json({ token, message: 'Password changed' }) }
    if (path === '/api/learner/export') return json({ user, profile, claims: [] })
    return json({ message: 'Unmocked endpoint: ' + method + ' ' + path }, 404)
  })
  return { writes, user }
}
