import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ChevronLeft, Info, TriangleAlert } from 'lucide-react'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import InlineAlert from '../../components/ui/InlineAlert'
import Skeleton from '../../components/ui/Skeleton'
import { formatDate } from '../../lib/format'
import { getSkill, getSkillAttempts, isTestUnavailable, scoreText, startTest, statusLabel, statusStyle, testErrorText } from '../../lib/skills'
import type { AttemptSummary, Skill } from '../../lib/skills'

export default function SkillDetailPage() {
  const { id = '' } = useParams()
  const [skill, setSkill] = useState<Skill | null>(null)
  const [attempts, setAttempts] = useState<AttemptSummary[]>([])
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [starting, setStarting] = useState(false)
  const [testError, setTestError] = useState('')
  const [hideTest, setHideTest] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    Promise.all([getSkill(id), getSkillAttempts(id).catch(() => [] as AttemptSummary[])])
      .then(([s, a]) => {
        if (cancelled) return
        setSkill(s)
        setAttempts(a)
        setState('ready')
      })
      .catch(() => {
        if (!cancelled) setState('error')
      })
    return () => {
      cancelled = true
    }
  }, [id, attempt])

  async function take() {
    setStarting(true)
    setTestError('')
    try {
      await startTest(id) // leaves the app for Vera
    } catch (err) {
      setStarting(false)
      if (isTestUnavailable(err)) setHideTest(true)
      else setTestError(testErrorText(err))
    }
  }

  const status = skill?.mine?.status ?? 'added'
  const startLabel = status === 'failed' ? 'Retake test' : status === 'passed' ? 'Take test again' : status === 'in-progress' ? 'Continue test' : 'Take test'
  const pastScore = (a: AttemptSummary) =>
    a.percent === null ? 'No score' : skill?.provider === 'vera' ? `${a.percent * 10} / 1000` : `${a.percent}%`

  return (
    <div className="mx-auto max-w-4xl">
      <Link to="/app/skills" className="mb-4 inline-flex items-center gap-1 text-sm text-ink-muted hover:text-ink">
        <ChevronLeft className="size-4" />
        Skills
      </Link>

      {state === 'loading' ? (
        <div role="status" aria-label="Loading skill" className="space-y-4">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-56 w-full" />
        </div>
      ) : state === 'error' || !skill ? (
        <EmptyState
          icon={TriangleAlert}
          title="Something went wrong"
          message="It's on our side. Please try again in a moment."
          action={
            <Button
              variant="outline"
              onClick={() => {
                setState('loading')
                setAttempt((a) => a + 1)
              }}
            >
              Retry
            </Button>
          }
        />
      ) : (
        <>
          <header className="mb-5">
            <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusStyle[status]}`}>{statusLabel[status]}</span>
            <h1 className="mt-2 text-2xl font-semibold text-ink">{skill.name}</h1>
            {skill.description && <p className="text-sm text-ink-muted">{skill.description}</p>}
          </header>

          <div className="grid gap-4 lg:grid-cols-[1fr_20rem] lg:items-start">
            <div className="space-y-4">
              <section className="rounded-xl border border-line bg-white p-5">
                <h2 className="text-base font-semibold text-ink">Your results</h2>
                <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-xs text-ink-muted">Best score</dt>
                    <dd className="text-ink">{scoreText(skill.mine) || 'Not taken yet'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-muted">Attempts</dt>
                    <dd className="text-ink">{skill.mine?.attempts ?? 0}</dd>
                  </div>
                  {skill.mine?.passedAt && (
                    <div>
                      <dt className="text-xs text-ink-muted">Passed on</dt>
                      <dd className="text-ink">{formatDate(skill.mine.passedAt)}</dd>
                    </div>
                  )}
                </dl>
                {skill.lastAttempt && (
                  <Link to={`/app/results/${skill.lastAttempt.id}`} className="mt-4 inline-block text-sm font-medium text-brand underline">
                    {skill.lastAttempt.passed ? 'View result' : 'View feedback'}
                  </Link>
                )}
              </section>

              {attempts.length > 0 && (
                <section className="rounded-xl border border-line bg-white p-5">
                  <h2 className="text-base font-semibold text-ink">Past results</h2>
                  <ul className="mt-3 divide-y divide-line">
                    {attempts.map((a) => (
                      <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                        <span className="text-ink">{pastScore(a)}</span>
                        <span className="text-ink-muted">{formatDate(a.submittedAt)}</span>
                        <span className={a.passed ? 'text-verified-text' : 'text-changes-text'}>{a.passed ? 'Passed' : 'Not passed'}</span>
                        <Link to={`/app/results/${a.id}`} className="font-medium text-brand underline">
                          {a.passed ? 'View result' : 'View feedback'}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>

            <div className="space-y-4">
              <section className="rounded-xl border border-line bg-white p-5">
                <h2 className="text-base font-semibold text-ink">{status === 'passed' ? 'Want a better score?' : 'Ready when you are'}</h2>
                <p className="mt-1 text-sm text-ink-muted">The test opens on Vera, and you come back here with your result.</p>
                {testError && (
                  <div className="mt-3">
                    <InlineAlert variant="error" title={testError} />
                  </div>
                )}
                <div className="mt-4 space-y-2">
                  {!hideTest && skill.canTakeTest && (
                    <Button className="w-full" loading={starting} onClick={take}>
                      {startLabel}
                    </Button>
                  )}
                  {hideTest && <p className="text-sm text-ink-muted">Tests aren&apos;t available right now.</p>}
                  {skill.mine?.credentialUrl && (
                    <a href={skill.mine.credentialUrl} target="_blank" rel="noopener noreferrer" className="block py-2 text-center text-sm font-medium text-brand underline">
                      View credential
                    </a>
                  )}
                  <Link to="/app/skills" className="block py-2 text-center text-sm font-medium text-brand">
                    Back to skills
                  </Link>
                </div>
              </section>
              <div className="flex items-start gap-2 rounded-xl bg-pending-bg p-4 text-sm text-ink">
                <Info className="mt-0.5 size-4 shrink-0 text-pending-text" />
                <p>Free on every plan. Premium never changes a test result.</p>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}