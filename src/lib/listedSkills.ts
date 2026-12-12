import { ApiError, apiClient } from './apiClient'
import type { SkillStatus } from './skills'

export type ListedSkill = {
  name: string
  verified: boolean
  status: SkillStatus | null
  testSkillId: string | null
  credentialUrl: string | null
}
type ListedResponse = { items: ListedSkill[] }
export const getListedSkills = () => apiClient<ListedResponse>('/api/skills/listed')
export const listSkill = (name: string) => apiClient<ListedResponse>('/api/skills/listed', {
  method: 'POST', body: JSON.stringify({ name: name.trim().replace(/\s+/g, ' ') }),
})
export const removeListedSkill = (name: string) => apiClient<ListedResponse>(`/api/skills/listed?name=${encodeURIComponent(name)}`, { method: 'DELETE' })

// Preserve existing skills and allow a partially successful onboarding save to be retried.
export async function saveListedSkills(names: string[]) {
  if (!names.length) return
  const { items } = await getListedSkills()
  const existing = new Set(items.map(skill => skill.name.toLowerCase()))
  const missing = names.filter(name => !existing.has(name.toLowerCase()))
  if (existing.size + missing.length > 20) throw new Error('You can list up to 20 skills. Remove a skill from your Skills page first.')
  for (const name of missing) {
    try { await listSkill(name) }
    catch (error) {
      if (!(error instanceof ApiError && error.code === 'SKILL_ALREADY_LISTED')) throw error
    }
  }
}
