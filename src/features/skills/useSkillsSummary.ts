import { useEffect, useState } from 'react'
import { getSkillsSummary } from '../../lib/skills'
import type { SkillsSummary } from '../../lib/skills'

export function useSkillsSummary() {
  const [summary, setSummary] = useState<SkillsSummary | null>(null)

  useEffect(() => {
    let cancelled = false
    getSkillsSummary()
      .then((r) => {
        if (!cancelled) setSummary(r)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  return summary
}