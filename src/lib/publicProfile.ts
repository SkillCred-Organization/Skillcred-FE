import { apiClient, ApiError } from './apiClient'
import { formatMonth } from './format'
import type { PublicItem, PublicProfile } from '../types'

const record = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
const text = (value: unknown) => typeof value === 'string' ? value : ''
const list = (value: unknown): unknown[] => Array.isArray(value) ? value : []
const words = (value: unknown) => Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : text(value).split(',').map(item => item.trim()).filter(Boolean)

function publicItem(value: unknown, index: number): PublicItem {
  const item = record(value), details = record(item.details)
  return {
    id: text(item.id) || text(item._id) || String(index),
    title: text(item.title) || text(item.name) || 'Untitled',
    summary: text(item.summary) || text(item.description),
    status: item.status === 'draft' ? 'draft' : 'self-reported',
    role: text(item.role),
    timeline: [formatMonth(text(item.startDate)), formatMonth(text(item.endDate))].filter(Boolean).join(' – '),
    tools: words(details.techStack ?? details.tools),
    proofLink: text(item.proofLink), coverUrl: text(item.coverUrl),
    problem: text(details.problem) || text(details.question) || text(details.research),
    built: text(details.whatYouBuilt) || text(item.description), results: text(details.outcome) || text(details.keyInsight),
    screenshots: list(item.screenshots).map(text).filter(Boolean),
    evidence: list(item.evidence).map(record).map(link => ({ label: text(link.label), url: text(link.url) })),
    teammates: list(item.teammates).map(record).map(person => ({ name: text(person.name), role: text(person.role) })).filter(person => person.name),
    featured: item.featured === true,
  }
}

// The free profile and Premium portfolio have separate public endpoints.
// Never use a signed-in visitor's private profile to fill another learner's page.
export function normalizePublicProfile(value: unknown, handle: string): PublicProfile {
  const p = record(value)
  return {
    fullName: text(p.fullName), handle: text(p.handle) || handle,
    headline: text(p.headline), location: text(p.location), bio: text(p.bio), email: text(p.email),
    avatarUrl: text(p.avatarUrl) || null, plan: 'free',
    joinedAt: text(p.createdAt), openToWork: p.openToWork === true, cvUrl: text(p.cvUrl), contactEnabled: p.contactEnabled === true,
    links: list(p.links).map(record).map(link => ({ label: text(link.label), url: text(link.url) })).filter(link => link.label && link.url),
    projects: list(p.projects).map(publicItem).filter(item => item.status !== 'draft'),
    certifications: list(p.certifications).map(publicItem).filter(item => item.status !== 'draft'),
    achievements: list(p.achievements).map(publicItem).filter(item => item.status !== 'draft'),
    skills: list(p.skills).map(skill => typeof skill === 'string' ? { name: skill, verified: false } : { name: text(record(skill).name), verified: record(skill).verified === true }).filter(skill => skill.name),
    stats: { verified: Number(record(p.stats).verifiedSkills) || 0, total: Number(record(p.stats).totalItems) || 0 },
  }
}

export function normalizePublicPortfolio(value: unknown, handle: string): PublicProfile {
  const p = record(value)
  const profile = normalizePublicProfile(p, handle)
  return {
    ...profile,
    plan: 'premium',
    tagline: text(p.tagline),
    bio: text(p.about),
    projects: [...profile.projects].sort((a, b) => Number(b.featured) - Number(a.featured)),
    skills: list(p.skills).map(record).map(skill => ({
      name: text(skill.name),
      verified: skill.verified === true,
      tested: skill.tested === 'Vera' || skill.tested === 'SkillCred' ? skill.tested : undefined,
      score: typeof skill.score === 'number' && Number.isFinite(skill.score) ? skill.score : undefined,
      percent: typeof skill.percent === 'number' && Number.isFinite(skill.percent) ? skill.percent : undefined,
      credentialUrl: text(skill.credentialUrl),
    })).filter(skill => skill.name),
  }
}

export async function getPublicProfile(handle: string): Promise<PublicProfile> {
  const data = await apiClient<{ profile: unknown }>(
    `/api/public/profiles/${encodeURIComponent(handle)}`, { auth: false },
  )
  if (!data.profile) throw new ApiError(404, 'This profile is not available.')
  return normalizePublicProfile(data.profile, handle)
}

export async function getPublicPortfolio(handle: string): Promise<PublicProfile> {
  const data = await apiClient<{ portfolio: unknown }>(
    `/api/public/portfolios/${encodeURIComponent(handle)}`, { auth: false, cache: 'no-store' },
  )
  if (!data.portfolio) throw new ApiError(404, 'This portfolio isn’t available.', 'PROFILE_UNAVAILABLE')
  return normalizePublicPortfolio(data.portfolio, handle)
}
