import { Link } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'

export default function SkillsBanner({ total, verified }: { total: number; verified: number }) {
  const percent = total > 0 ? Math.round((verified / total) * 100) : 0
  return (
    <section className="flex flex-col gap-4 rounded-xl border border-verified-text/20 bg-verified-bg/50 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-verified-text text-white">
          <ShieldCheck className="size-5" />
        </span>
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-ink">
            {total === 0 ? 'No skills yet' : `${verified} of ${total} skills verified`}
          </h2>
          <p className="text-sm text-ink-muted">
            {total === 0
              ? 'List your skills, then take a test for the ones that have one.'
              : `${total - verified} not verified yet`}
          </p>
          {total > 0 && (
            <div className="mt-2 h-1.5 w-56 max-w-full overflow-hidden rounded-full bg-white">
              <div className="h-full rounded-full bg-verified-text" style={{ width: `${percent}%` }} />
            </div>
          )}
        </div>
      </div>
      <Link to="/app/skills" className="inline-flex h-10 shrink-0 items-center justify-center rounded-full bg-verified-text px-5 text-sm font-medium text-white">
        {total === 0 ? 'Add a skill' : 'View skills'}
      </Link>
    </section>
  )
}