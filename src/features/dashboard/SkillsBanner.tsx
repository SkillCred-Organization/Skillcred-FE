import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'
import { getSkillsSummary } from '../../lib/skills'
import type { SkillsSummary } from '../../lib/skills'

export default function SkillsBanner() {
  const [s, setS] = useState<SkillsSummary | null>(null)

  useEffect(() => {
    let cancelled = false
    getSkillsSummary()
      .then((r) => {
        if (!cancelled) setS(r)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  if (!s) return null
  const percent = s.added > 0 ? Math.round((s.passed / s.added) * 100) : 0

  return (
    <section className="flex flex-col gap-4 rounded-xl border border-verified-text/20 bg-verified-bg/50 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-verified-text text-white">
          <ShieldCheck className="size-5" />
        </span>
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-ink">
            {s.added === 0 ? 'No skills yet' : `${s.passed} of ${s.added} skills verified`}
          </h2>
          <p className="text-sm text-ink-muted">
            {s.added === 0
              ? 'Add a skill and take its practical test to get it verified.'
              : `${s.inProgress} in progress · ${s.notTaken} not tested · ${s.failed} not passed`}
          </p>
          {s.added > 0 && (
            <div className="mt-2 h-1.5 w-56 max-w-full overflow-hidden rounded-full bg-white">
              <div className="h-full rounded-full bg-verified-text" style={{ width: `${percent}%` }} />
            </div>
          )}
        </div>
      </div>
      <Link
        to="/app/skills"
        className="inline-flex h-10 shrink-0 items-center justify-center rounded-full bg-verified-text px-5 text-sm font-medium text-white"
      >
        {s.added === 0 ? 'Add a skill' : 'View skills'}
      </Link>
    </section>
  )
}