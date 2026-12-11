import { ApiError, apiClient } from './apiClient'

export type SkillStatus = 'added' | 'in-progress' | 'passed' | 'failed'

export type SkillMine = {
  status: SkillStatus
  bestPercent: number | null
  bestScore: number | null
  credentialUrl: string | null
  attempts: number
  passedAt: string | null
}

export type Skill = {
  id: string
  name: string
  category: string
  description: string
  provider: string
  canTakeTest: boolean
  mine: SkillMine | null
      lastAttempt: { id: string; passed: boolean } | null
}

export type Area = { name: string; percent: number; rating: 'strong' | 'needs_work' }
export type FocusArea = { name: string; tip: string }

export type SkillResult = {
  id: string
  skillId: string
  status: string
  provider: string
  passed: boolean
  timedOut: boolean
  score: number | null
  passingScore: number | null
  percent: number | null
  credentialUrl: string | null
  timeTakenSeconds: number | null
  areas: Area[]
  feedback: { summary: string; focusAreas: FocusArea[] } | null
}

export type AttemptSummary = { id: string; status: string; percent: number | null; passed: boolean; submittedAt: string }

export type SkillsSummary = { added: number; passed: number; failed: number; inProgress: number; notTaken: number }

/* ---------- Normalisers: the only place that knows the backend's field names ---------- */

type Raw = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

const items = (data: unknown): Raw[] => {
  const list = (data as Raw | null)?.items
  return Array.isArray(list) ? (list as Raw[]) : []
}

function normaliseMine(m: Raw | null): SkillMine | null {
  if (!m) return null
  return {
    status: (m.status as SkillStatus) ?? 'added',
    bestPercent: m.bestPercent ?? null,
    bestScore: m.bestScore ?? null,
    credentialUrl: m.credentialUrl ?? null,
    attempts: m.attempts ?? 0,
    passedAt: m.passedAt ?? null,
  }
}

function normaliseSkill(r: Raw): Skill {
  // The catalogue and /api/skills/:id carry a `mine` block. GET /api/skills lists the same fields flat.
  const source: Raw | null = r.mine ?? (r.status ? r : null)
  return {
    id: String(r.id ?? ''),
    name: r.name ?? '',
    category: r.category ?? '',
    description: r.description ?? '',
    provider: r.provider ?? '',
    canTakeTest: r.canTakeTest !== false,
    mine: normaliseMine(source),
        lastAttempt: r.lastAttempt?.id ? { id: String(r.lastAttempt.id), passed: Boolean(r.lastAttempt.passed) } : null,
  }
}

function normaliseResult(r: Raw): SkillResult {
  return {
    id: String(r.id ?? ''),
    skillId: String(r.skillId ?? ''),
    status: r.status ?? '',
    provider: r.provider ?? '',
    passed: Boolean(r.passed),
    timedOut: Boolean(r.timedOut) || r.status === 'timed-out',
    score: r.score ?? null,
    passingScore: r.passingScore ?? null,
    percent: r.percent ?? null,
    credentialUrl: r.credentialUrl ?? null,
    timeTakenSeconds: r.timeTakenSeconds ?? null,
    areas: (r.areas ?? []).map((a: Raw) => ({
      name: a.name ?? '',
      percent: a.percent ?? 0,
      rating: a.rating === 'needs_work' ? 'needs_work' : 'strong',
    })),
    feedback: r.feedback
      ? {
          summary: r.feedback.summary ?? '',
          focusAreas: (r.feedback.focusAreas ?? []).map((f: Raw) => ({ name: f.name ?? '', tip: f.tip ?? '' })),
        }
      : null,
  }
}

/* ---------- Calls ---------- */

export async function getMySkills(): Promise<Skill[]> {
  return items(await apiClient<unknown>('/api/skills')).map(normaliseSkill)
}

export async function getCatalogue(q: string): Promise<Skill[]> {
  const query = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''
  return items(await apiClient<unknown>(`/api/skills/catalogue${query}`)).map(normaliseSkill)
}

export const getSkillsSummary = () => apiClient<SkillsSummary>('/api/skills/summary')

export const addSkill = (skillId: string) =>
  apiClient<unknown>('/api/skills', { method: 'POST', body: JSON.stringify({ skillId }) })

export async function getSkill(id: string): Promise<Skill> {
  const data = await apiClient<Raw>(`/api/skills/${encodeURIComponent(id)}`)
  return normaliseSkill(data.skill ?? data)
}

export async function getSkillAttempts(id: string): Promise<AttemptSummary[]> {
  const data = await apiClient<unknown>(`/api/skills/${encodeURIComponent(id)}/attempts`)
  return items(data).map((a) => ({
    id: String(a.id ?? ''),
    status: a.status ?? '',
    percent: a.percent ?? null,
    passed: Boolean(a.passed),
    submittedAt: a.submittedAt ?? '',
  }))
}

// { attempt } while Vera's result has not reached us, { result } when it has
export async function getAttemptByRef(ref: string): Promise<SkillResult | null> {
  const data = await apiClient<Raw>(`/api/attempts/by-ref/${encodeURIComponent(ref)}`)
  return data.result ? normaliseResult(data.result) : null
}

export async function getAttemptById(id: string): Promise<SkillResult | null> {
  const data = await apiClient<Raw>(`/api/attempts/${encodeURIComponent(id)}`)
  const r = data.result ?? (data.id ? data : null)
  return r ? normaliseResult(r) : null
}

// Gets a fresh one-time link and sends the browser to Vera. The link is never stored or shown.
export async function startTest(skillId: string): Promise<void> {
  const data = await apiClient<{ url: string }>(`/api/skills/${encodeURIComponent(skillId)}/take-test`, {
    method: 'POST',
  })
  if (typeof data.url !== 'string' || !/^https:\/\//i.test(data.url)) {
    throw new Error('The test address was not valid.')
  }
  window.location.assign(data.url)
}

export async function addSkills(ids: string[]): Promise<number> {
  let failed = 0
  for (const id of ids) {
    try {
      await addSkill(id)
    } catch {
      failed += 1
    }
  }
  return failed
}

/* ---------- Helpers ---------- */

export function testErrorText(err: unknown) {
  const code = err instanceof ApiError ? err.code : undefined
  switch (code) {
    case 'EMAIL_NOT_VERIFIED':
      return 'Verify your email first, then take the test.'
    case 'SKILL_NOT_ADDED':
      return 'Add this skill first, then take the test.'
    case 'VERA_TEST_UNKNOWN':
      return 'This test is not available yet.'
    case 'VERA_UNAVAILABLE':
      return 'Vera could not be reached. Please try again.'
    case 'VERA_NOT_CONFIGURED':
      return 'Tests are not switched on right now.'
    case 'RATE_LIMITED':
      return 'Try again later.'
    default:
      return err instanceof ApiError && err.message ? err.message : 'Something went wrong, please try again.'
  }
}

export const isTestUnavailable = (err: unknown) => err instanceof ApiError && err.code === 'VERA_NOT_CONFIGURED'

export const statusLabel: Record<SkillStatus, string> = {
  added: 'Not tested',
  'in-progress': 'In progress',
  passed: 'Verified',
  failed: 'Not passed',
}

export const statusStyle: Record<SkillStatus, string> = {
  added: 'bg-sand text-ink-muted',
  'in-progress': 'bg-pending-bg text-pending-text',
  passed: 'bg-verified-bg text-verified-text',
  failed: 'bg-changes-bg text-changes-text',
}

// Vera scores run 100 to 1000, shown as "score / 1000". Built-in tests use percent.
export function scoreText(mine: SkillMine | null) {
  if (!mine) return ''
  if (mine.bestScore !== null) return `${mine.bestScore} / 1000`
  if (mine.bestPercent !== null) return `${mine.bestPercent}%`
  return ''
}

export type ListedSkill = {
  name: string
  verified: boolean
  status: SkillStatus | null
  testSkillId: string | null
  credentialUrl: string | null
}

const toListed = (r: Raw): ListedSkill => ({
  name: r.name ?? '',
  verified: Boolean(r.verified),
  status: r.status ?? null,
  testSkillId: r.testSkillId ? String(r.testSkillId) : null,
  credentialUrl: r.credentialUrl ?? null,
})

export async function getListedSkills(): Promise<ListedSkill[]> {
  return items(await apiClient<unknown>('/api/skills/listed')).map(toListed)
}

export const listSkill = (name: string) =>
  apiClient<unknown>('/api/skills/listed', { method: 'POST', body: JSON.stringify({ name }) })

export const unlistSkill = (name: string) =>
  apiClient<unknown>(`/api/skills/listed?name=${encodeURIComponent(name)}`, { method: 'DELETE' })

export function listErrorText(err: unknown) {
  const code = err instanceof ApiError ? err.code : undefined
  if (code === 'SKILL_ALREADY_LISTED') return 'You already listed that skill.'
  if (code === 'SKILL_LIMIT') return 'You can list up to 20 skills. Remove one first.'
  if (code === 'EMAIL_NOT_VERIFIED') return 'Verify your email first.'
  return err instanceof ApiError && err.message ? err.message : "Couldn't update your skills. Please try again."
}