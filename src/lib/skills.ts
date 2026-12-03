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

export type Skill = { id: string; name: string; category: string; mine: SkillMine | null }

export type Area = { name: string; percent: number; rating: 'strong' | 'needs_work' }

export type SkillResult = {
  id: string
  skillId: string
  status: string
  provider: string
  passed: boolean
  score: number | null
  passingScore: number | null
  percent: number | null
  credentialUrl: string | null
  timeTakenSeconds: number | null
  areas: Area[]
  feedback: { summary: string; focusAreas: string[] } | null
  createdAt: string
}

/* ---------- Normalisers: the ONLY place that knows the backend's field names ---------- */

type Raw = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

const list = (data: unknown, ...keys: string[]): Raw[] => {
  if (Array.isArray(data)) return data as Raw[]
  const obj = (data ?? {}) as Raw
  for (const k of keys) if (Array.isArray(obj[k])) return obj[k] as Raw[]
  return []
}

function normaliseMine(m: Raw | null | undefined): SkillMine | null {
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
  return {
    id: String(r.id ?? r._id ?? r.skillId ?? ''),
    name: r.name ?? '',
    category: r.category ?? '',
    mine: normaliseMine(r.mine),
  }
}

function normaliseResult(r: Raw): SkillResult {
  return {
    id: String(r.id ?? r._id ?? ''),
    skillId: String(r.skillId ?? r.skill?.id ?? r.skill?._id ?? ''),
    status: r.status ?? '',
    provider: r.provider ?? '',
    passed: Boolean(r.passed),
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
      ? { summary: r.feedback.summary ?? '', focusAreas: r.feedback.focusAreas ?? [] }
      : null,
    createdAt: r.createdAt ?? r.completedAt ?? '',
  }
}

/* ---------- Calls ---------- */

export async function getMySkills(): Promise<Skill[]> {
  return list(await apiClient<unknown>('/api/skills'), 'skills', 'items').map(normaliseSkill)
}

export async function getCatalogue(q: string): Promise<Skill[]> {
  const query = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''
  return list(await apiClient<unknown>(`/api/skills/catalogue${query}`), 'skills', 'catalogue', 'items').map(normaliseSkill)
}

export async function addSkill(skillId: string) {
  return apiClient<unknown>('/api/skills', { method: 'POST', body: JSON.stringify({ skillId }) })
}

export async function getSkill(id: string): Promise<Skill> {
  const data = await apiClient<Raw>(`/api/skills/${encodeURIComponent(id)}`)
  return normaliseSkill(data.skill ?? data)
}

export async function getSkillAttempts(id: string): Promise<SkillResult[]> {
  const data = await apiClient<unknown>(`/api/skills/${encodeURIComponent(id)}/attempts`)
  return list(data, 'attempts', 'results').map(normaliseResult)
}

// { result } when marked, { attempt } while Vera's result has not reached us yet
export async function getAttemptByRef(ref: string): Promise<{ result: SkillResult | null }> {
  const data = await apiClient<Raw>(`/api/attempts/by-ref/${encodeURIComponent(ref)}`)
  return { result: data.result ? normaliseResult(data.result) : null }
}

// Gets a fresh one-time link and sends the browser to Vera. Never store or show the link.
export async function startTest(skillId: string): Promise<void> {
  const data = await apiClient<{ url: string; ref: string; attemptId: string }>(
    `/api/skills/${encodeURIComponent(skillId)}/take-test`,
    { method: 'POST', body: JSON.stringify({}) },
  )
  if (typeof data.url !== 'string' || !/^https:\/\//i.test(data.url)) {
    throw new Error('The test address was not valid.')
  }
  try {
    sessionStorage.setItem(`skill-ref:${data.ref}`, skillId) // so the result page can offer Retake
  } catch {
    /* storage unavailable */
  }
  window.location.assign(data.url)
}

/* ---------- Helpers ---------- */

export function testErrorText(err: unknown) {
  const code = err instanceof ApiError ? err.code : undefined
  switch (code) {
    case 'SKILL_NOT_ADDED':
      return 'Add this skill first, then take the test.'
    case 'VERA_TEST_UNKNOWN':
      return 'This test is not available yet.'
    case 'VERA_UNAVAILABLE':
      return 'Something went wrong, please try again.'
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