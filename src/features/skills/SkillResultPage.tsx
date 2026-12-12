import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Check, Clock, TriangleAlert } from 'lucide-react'
import Button from '../../components/ui/Button'
import { ApiError } from '../../lib/apiClient'
import { getAttemptById, getAttemptByRef, startTest, testErrorText } from '../../lib/skills'
import type { SkillResult } from '../../lib/skills'

type Phase = 'marking' | 'done' | 'slow' | 'missing' | 'error'

const linkButton =
  'inline-flex h-11 items-center justify-center rounded-full bg-brand px-6 text-sm font-medium text-white hover:bg-brand-dark'

export default function SkillResultPage() {
  const [params] = useSearchParams()
  const { id = '' } = useParams()
  const ref = params.get('ref') ?? ''
  const [phase, setPhase] = useState<Phase>('marking')
  const [result, setResult] = useState<SkillResult | null>(null)
  const [retrying, setRetrying] = useState(false)
  const [retryError, setRetryError] = useState('')

  // Coming back from Vera: poll by ref until the result arrives
  useEffect(() => {
    if (!ref) return
    let cancelled = false
    let tries = 0
    let timer: ReturnType<typeof setTimeout> | undefined

    async function check() {
      try {
        const res = await getAttemptByRef(ref)
        if (cancelled) return
        if (res) {
          setResult(res)
          setPhase('done')
          return
        }
        tries += 1
        if (tries >= 24) {
          setPhase('slow') // about a minute
          return
        }
        timer = setTimeout(check, 2500)
      } catch (err) {
        if (cancelled) return
        setPhase(err instanceof ApiError && err.status === 404 ? 'missing' : 'error')
      }
    }

    void check()
    return () => {
      cancelled = true
      if (timer) clearTimeout(timer)
    }
  }, [ref])

  // Opening an old result by its id (View result / View feedback)
  useEffect(() => {
    if (ref || !id) return
    let cancelled = false
    getAttemptById(id)
      .then((r) => {
        if (cancelled) return
        if (r) {
          setResult(r)
          setPhase('done')
        } else {
          setPhase('missing')
        }
      })
      .catch((err) => {
        if (!cancelled) setPhase(err instanceof ApiError && err.status === 404 ? 'missing' : 'error')
      })
    return () => {
      cancelled = true
    }
  }, [ref, id])

  const current: Phase = ref || id ? phase : 'missing'
  const backTo = result?.skillId ? `/app/skills/${result.skillId}` : '/app/skills'

  async function retake() {
    if (!result?.skillId) return
    setRetrying(true)
    setRetryError('')
    try {
      await startTest(result.skillId)
    } catch (err) {
      setRetrying(false)
      setRetryError(testErrorText(err))
    }
  }

  if (current !== 'done' || !result) {
    const info = {
      marking: { icon: Clock, title: 'Marking your test…', text: 'This usually takes a few seconds. Please keep this page open.' },
      slow: {
        icon: Clock,
        title: 'Your result is taking longer than usual',
        text: "It'll show in your skills and you'll get a notification.",
      },
      missing: { icon: TriangleAlert, title: "We couldn't find that result", text: 'The link is missing or does not belong to your account.' },
      error: { icon: TriangleAlert, title: "We couldn't check your result", text: 'Please try again in a moment.' },
      done: { icon: Clock, title: '', text: '' },
    }[current]
    const Icon = info.icon
    return (
      <div className="mx-auto w-full max-w-xl">
        <div role="status" className="rounded-2xl border border-line bg-white p-5 sm:p-8">
          <span className="mb-4 flex size-14 items-center justify-center rounded-xl bg-pending-bg text-pending-text">
            <Icon className="size-6" />
          </span>
          <h1 className="text-2xl font-semibold text-ink">{info.title}</h1>
          <p className="mt-2 text-sm text-ink-muted">{info.text}</p>
          {current !== 'marking' && (
            <div className="mt-6">
              <Link to="/app/skills" className={linkButton}>
                Back to skills
              </Link>
            </div>
          )}
        </div>
      </div>
    )
  }

  const scoreLine =
    result.score !== null
      ? `${result.score} / 1000${result.passingScore !== null ? ` · pass mark ${result.passingScore}` : ''}`
      : result.provider !== 'vera' && result.percent !== null
        ? `${result.percent}%`
        : ''

  const title = result.timedOut
    ? "This test wasn't finished in time"
    : result.passed
      ? 'You passed. This skill is now Verified'
      : "You didn't pass this time"

  return (
    <div className="mx-auto w-full max-w-xl space-y-4">
      <section role="status" className="rounded-2xl border border-line bg-white p-5 sm:p-8">
        <span
          className={`mb-4 flex size-14 items-center justify-center rounded-xl ${
            result.passed ? 'bg-verified-bg text-verified-text' : 'bg-changes-bg text-changes-text'
          }`}
        >
          {result.passed ? <Check className="size-6" /> : <TriangleAlert className="size-6" />}
        </span>
        <h1 className="text-2xl font-semibold text-ink">{title}</h1>
        {scoreLine && <p className="mt-2 text-sm text-ink">{scoreLine}</p>}
        {result.timeTakenSeconds !== null && (
          <p className="text-xs text-ink-muted">Time taken: {Math.max(1, Math.round(result.timeTakenSeconds / 60))} min</p>
        )}
        {result.timedOut && <p className="mt-2 text-sm text-ink-muted">You can start again whenever you are ready.</p>}

        {result.areas.length > 0 && (
          <div className="mt-5">
            <h2 className="text-sm font-semibold text-ink">Topic breakdown</h2>
            <ul className="mt-3 space-y-3">
              {result.areas.map((a) => (
                <li key={a.name}>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-ink">{a.name}</span>
                    <span className={a.rating === 'needs_work' ? 'text-changes-text' : 'text-ink-muted'}>
                      {a.rating === 'needs_work' ? 'Needs work · ' : ''}
                      {a.percent}%
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-sand">
                    <div
                      className={`h-full rounded-full ${a.rating === 'needs_work' ? 'bg-error' : 'bg-accent'}`}
                      style={{ width: `${Math.min(100, Math.max(0, a.percent))}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {!result.passed && result.feedback && (
          <div className="mt-5 rounded-xl bg-pending-bg p-4 text-sm text-ink">
            {result.feedback.summary && <p>{result.feedback.summary}</p>}
            {result.feedback.focusAreas.length > 0 && (
              <>
                <p className="mt-3 font-medium">Focus on</p>
                <ul className="mt-1 space-y-1.5">
                  {result.feedback.focusAreas.map((f) => (
                    <li key={f.name}>
                      <span className="font-medium">{f.name}.</span> {f.tip}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}

        {retryError && <p className="mt-4 text-sm text-error">{retryError}</p>}

        <div className="mt-6 flex flex-wrap items-center gap-3">
          {!result.passed && result.skillId && (
            <Button loading={retrying} onClick={retake}>
              Retake test
            </Button>
          )}
          {result.passed && result.credentialUrl && (
            <a href={result.credentialUrl} target="_blank" rel="noopener noreferrer" className={linkButton}>
              View credential
            </a>
          )}
          <Link to={backTo} className="text-sm font-medium text-brand">
            Back to skill
          </Link>
        </div>
      </section>
    </div>
  )
}