import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ChevronLeft, TriangleAlert } from 'lucide-react'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import InlineAlert from '../../components/ui/InlineAlert'
import Skeleton from '../../components/ui/Skeleton'
import { formatDate } from '../../lib/format'
import {
  getSkill,
  getSkillAttempts,
  isTestUnavailable,
  scoreText,
  startTest,
  statusLabel,
  statusStyle,
  testErrorText,
} from '../../lib/skills'
import type { AttemptSummary, Skill} from '../../lib/skills'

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

      const pastScore = (a: AttemptSummary) =>
    a.percent === null ? 'No score' : skill?.provider === 'vera' ? `${a.percent * 10} / 1000` : `${a.percent}%`

  return (
    <div className="mx-auto max-w-2xl">
      <Link to="/app/skills" className="mb-4 inline-flex items-center gap-1 text-sm text-ink-muted hover:text-ink">
        <ChevronLeft className="size-4" />
        Skills
      </Link>

      {state === 'loading' ? (
        <div role="status" aria-label="Loading skill" className="space-y-4">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-40 w-full" />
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
        <div className="space-y-4">
          <section className="rounded-xl border border-line bg-white p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h1 className="text-2xl font-semibold text-ink">{skill.name}</h1>
                {skill.category && <p className="text-sm text-ink-muted">{skill.category}</p>}
              </div>
              <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${statusStyle[status]}`}>
                {statusLabel[status]}
              </span>
            </div>

            {skill.mine && (
              <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                {scoreText(skill.mine) && (
                  <div>
                    <dt className="text-xs text-ink-muted">Best score</dt>
                    <dd className="text-ink">{scoreText(skill.mine)}</dd>
                  </div>
                )}
                <div>
                  <dt className="text-xs text-ink-muted">Attempts</dt>
                  <dd className="text-ink">{skill.mine.attempts}</dd>
                </div>
                {skill.mine.passedAt && (
                  <div>
                    <dt className="text-xs text-ink-muted">Passed on</dt>
                    <dd className="text-ink">{formatDate(skill.mine.passedAt)}</dd>
                  </div>
                )}
              </dl>
            )}

            {testError && (
              <div className="mt-4">
                <InlineAlert variant="error" title={testError} />
              </div>
            )}

            <div className="mt-5 flex flex-wrap items-center gap-3">
              {!hideTest && (
                <Button loading={starting} onClick={take}>
                  {status === 'failed' ? 'Retake test' : status === 'passed' ? 'Take test again' : 'Take test'}
                </Button>
              )}
              {skill.mine?.credentialUrl && (
                <a
                  href={skill.mine.credentialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-medium text-brand underline"
                >
                  View credential
                </a>
              )}
            </div>
                          {!hideTest && skill.canTakeTest && (
                <Button loading={starting} onClick={take}>
                  {status === 'failed' ? 'Retake test' : status === 'passed' ? 'Take test again' : status === 'in-progress' ? 'Continue test' : 'Take test'}
                </Button>
              )}
          </section>

          {attempts.length > 0 && (
            <section className="rounded-xl border border-line bg-white p-5">
              <h2 className="text-base font-semibold text-ink">Past results</h2>
              <ul className="mt-3 divide-y divide-line">
                {attempts.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                                       <span className="text-ink">{pastScore(a)}</span>
                    <span className="text-ink-muted">{formatDate(a.submittedAt)}</span>
                    <span className={a.passed ? 'text-verified-text' : 'text-changes-text'}>
                      {a.passed ? 'Passed' : 'Not passed'}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  )
}